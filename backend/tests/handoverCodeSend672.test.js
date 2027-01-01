/**
 * 672 — « Envoyer mon code à <prénom> » : le propriétaire envoie son code de remise dans le chat.
 * Aucune base, aucun réseau : les modèles sont des doubles en mémoire passés à `sendCode(…, over)`.
 */
process.env.NODE_ENV = 'test';
const fs = require('fs');
const path = require('path');
const svc = require('../src/services/handoverCodeSend672');

const OWNER = '64b000000000000000000001';
const SITTER = '64b000000000000000000002';
const WALKER = '64b000000000000000000003';
const BK = '64b0000000000000000000b1';

function world({ booking }) {
  const messages = [];
  const convs = [];
  const notifs = [];
  const emits = [];
  let n = 0;
  const match = (m, q) => Object.entries(q).every(([k, v]) => {
    if (k === '_id' && v && v.$in) return v.$in.map(String).includes(String(m._id));
    const val = k.split('.').reduce((o, p) => (o == null ? undefined : o[p]), m);
    if (v && typeof v === 'object' && v.$gte) return val >= v.$gte;
    if (v && typeof v === 'object' && v.$ne !== undefined) return val !== v.$ne;
    return String(val) === String(v);
  });
  const chain = (r) => ({ lean: async () => r, select() { return this; }, sort() { return this; }, then: (a, b) => Promise.resolve(r).then(a, b) });
  const Message = {
    findOne: (q) => chain(messages.find((m) => match(m, q)) || null),
    find: (q) => chain(messages.filter((m) => match(m, q))),
    findById: (id) => chain(messages.find((m) => String(m._id) === String(id)) || null),
    create: async (doc) => {
      const m = { _id: `m${++n}`, createdAt: new Date(), ...JSON.parse(JSON.stringify(doc)) };
      messages.push(m);
      return m;
    },
    updateMany: async (q, upd) => {
      for (const m of messages.filter((x) => match(x, q))) {
        for (const [k, v] of Object.entries(upd.$set)) {
          const ks = k.split('.');
          let o = m;
          while (ks.length > 1) o = o[ks.shift()];
          o[ks[0]] = v;
        }
      }
    },
  };
  const Conversation = {
    findOne: (q) => chain(convs.find((c) => match(c, q)) || null),
    findById: (id) => chain(convs.find((c) => String(c._id) === String(id)) || null),
    create: async (doc) => { const c = { _id: `c${convs.length + 1}`, ...doc }; convs.push(c); return c; },
    updateOne: async (q, upd) => { const c = convs.find((x) => String(x._id) === String(q._id)); Object.assign(c, upd.$set); c.inc = upd.$inc; },
  };
  const over = {
    Booking: { findById: () => chain(booking) },
    Conversation,
    Message,
    emitter: { emitChatMessage: (conv, ev, payload) => emits.push({ ev, payload }) },
    sendNotification: async (p) => { notifs.push(p); return {}; },
    firstName: async (role) => ({ name: role === 'owner' ? 'Camille' : 'Paul', lang: role === 'owner' ? 'fr' : 'en' }),
  };
  return { over, messages, convs, notifs, emits };
}

const paid = (extra = {}) => ({
  _id: BK, ownerId: OWNER, sitterId: SITTER, walkerId: null, status: 'paid', paymentStatus: 'paid',
  handoverCode: '5228', confirmationStatus: 'awaiting_start', handover: {}, petName: 'Rex', ...extra,
});

describe('672 — envoyer mon code', () => {
  afterEach(() => { delete process.env.HANDOVER_CODE_SEND_672; });

  test('étape : remise avant la récupération, retour après, rien sinon', () => {
    expect(svc.stepOf(paid())).toBe('pickup');
    expect(svc.stepOf(paid({ confirmationStatus: 'in_progress', handover: { pickupProviderAt: new Date() } }))).toBe('return');
    expect(svc.stepOf(paid({ confirmationStatus: 'awaiting_confirmation', handover: { pickupProviderAt: 1, returnProviderAt: 1 } }))).toBe('');
    expect(svc.stepOf(paid({ paymentStatus: 'pending' }))).toBe('');
    expect(svc.stepOf(paid({ status: 'cancelled' }))).toBe('');
    expect(svc.stepOf(paid({ handoverCode: null }))).toBe('');
    expect(svc.stepOf(paid({ confirmationStatus: 'confirmed' }))).toBe('');
  });

  test('le propriétaire envoie : une carte dans le fil, code SEULEMENT dans metadata, notification sans code', async () => {
    const w = world({ booking: paid() });
    const r = await svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, w.over);
    expect(r).toMatchObject({ ok: true, already: false, step: 'pickup' });
    expect(JSON.stringify(r)).not.toContain('5228'); // jamais dans la réponse
    expect(w.messages).toHaveLength(1);
    const m = w.messages[0];
    expect(m.type).toBe('handover_code');
    expect(m.body).toBe('🔑 Handover code sent'); // phrase dans la langue du prestataire (ici « en »), jamais le code
    expect(m.body).not.toMatch(/\d{4}/);
    expect(m.metadata).toMatchObject({ code: '5228', step: 'pickup', status: 'active', bookingId: BK, providerRole: 'sitter' });
    // Aperçu de la liste des chats : jamais le code.
    expect(w.convs[0].lastMessage).toBe('🔑 Code de remise envoyé');
    expect(w.convs[0].lastMessageKind).toBe('handover_code');
    expect(w.convs[0].inc).toEqual({ sitterUnreadCount: 1 });
    // Notification au prestataire : bon destinataire, AUCUN code nulle part.
    expect(w.notifs).toHaveLength(1);
    expect(w.notifs[0]).toMatchObject({ userId: SITTER, role: 'sitter', type: 'handover_code_sent_672' });
    expect(JSON.stringify(w.notifs[0])).not.toContain('5228');
    expect(w.emits.map((e) => e.ev)).toEqual(['message:new']);
  });

  test('promeneur : le fil propriétaire ↔ promeneur, notification au promeneur', async () => {
    const w = world({ booking: paid({ sitterId: null, walkerId: WALKER }) });
    await svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, w.over);
    expect(w.convs[0].walkerId).toBe(WALKER);
    expect(w.notifs[0]).toMatchObject({ userId: WALKER, role: 'walker' });
    expect(w.messages[0].metadata.providerRole).toBe('walker');
  });

  test('refusé au prestataire, à un autre propriétaire, et quand le code ne sert pas', async () => {
    const w = world({ booking: paid() });
    await expect(svc.sendCode({ bookingId: BK, userId: SITTER, userRole: 'sitter' }, w.over)).rejects.toMatchObject({ status: 403 });
    await expect(svc.sendCode({ bookingId: BK, userId: '64b0000000000000000000ff', userRole: 'owner' }, w.over)).rejects.toMatchObject({ status: 403 });
    const done = world({ booking: paid({ confirmationStatus: 'awaiting_confirmation', handover: { pickupProviderAt: 1, returnProviderAt: 1 } }) });
    await expect(svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, done.over)).rejects.toMatchObject({ status: 409, code: 'CODE_NOT_NEEDED' });
    await expect(svc.sendCode({ bookingId: 'x', userId: OWNER, userRole: 'owner' }, w.over)).rejects.toMatchObject({ status: 400 });
    expect(w.messages).toHaveLength(0);
    expect(w.notifs).toHaveLength(0);
  });

  test('double appui : la même carte ; plus tard : une seule carte active par étape', async () => {
    const w = world({ booking: paid() });
    const a = await svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, w.over);
    const b = await svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, w.over);
    expect(b).toMatchObject({ already: true, messageId: a.messageId });
    expect(w.messages).toHaveLength(1);
    // 5 min plus tard : nouvelle carte, l'ancienne « replaced ».
    const later = new Date(Date.now() + 5 * 60 * 1000);
    await svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner', now: later }, w.over);
    expect(w.messages.map((m) => m.metadata.status)).toEqual(['replaced', 'active']);
    expect(w.emits.some((e) => e.ev === 'message:updated')).toBe(true);
  });

  test('retour : carte distincte de la remise ; validation de l\'étape → « used »', async () => {
    const booking = paid();
    const w = world({ booking });
    await svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, w.over);
    expect(await svc.markUsed(BK, 'pickup', w.over)).toBe(1);
    expect(w.messages[0].metadata.status).toBe('used');
    Object.assign(booking, { confirmationStatus: 'in_progress', handover: { pickupProviderAt: new Date() } });
    const r = await svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, w.over);
    expect(r.step).toBe('return');
    expect(w.messages.map((m) => [m.metadata.step, m.metadata.status])).toEqual([['pickup', 'used'], ['return', 'active']]);
  });

  test('coupe-circuit HANDOVER_CODE_SEND_672=off', async () => {
    process.env.HANDOVER_CODE_SEND_672 = 'off';
    const w = world({ booking: paid() });
    await expect(svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, w.over)).rejects.toMatchObject({ status: 409, code: 'FEATURE_OFF' });
  });

  test('notification : 9 langues, sans {{code}}, jamais d\'e-mail, ouvre la conversation', () => {
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      const j = JSON.parse(fs.readFileSync(path.join(__dirname, `../src/locales/${l}/notifications.json`), 'utf8'));
      const t = j.handover_code_sent_672;
      expect(t && t.title && t.body).toBeTruthy();
      expect(JSON.stringify(t)).not.toMatch(/code\}\}|emailSubject|emailBody/);
      expect(svc.previewFor(l)).toMatch(/^🔑 /);
    }
    const src = fs.readFileSync(path.join(__dirname, '../src/services/notificationSender.js'), 'utf8');
    expect(src).toMatch(/NO_EMAIL_TYPES = new Set\(\[[^\]]*'handover_code_sent_672'/);
    const { buildAppRoute } = require('../src/utils/emailLinkBuilder');
    expect(buildAppRoute('handover_code_sent_672', { conversationId: '64b0000000000000000000c1', bookingId: BK })).toBe('/chat/64b0000000000000000000c1');
  });
});

// 676 (BOB, 01/01/2027) — LE NOM DE L'ANIMAL SUR LA CARTE. Le schéma Booking n'a que `petIds` : le double `paid()` plus
// haut porte un `petName` qu'une vraie réservation n'a pas, et la carte écrivait « ton animal » chez tout le monde.
// Ici les réservations ont la forme des vraies : des `petIds`, pas de `petName`.
describe('676 — la carte du code nomme l\'animal de la réservation', () => {
  const P1 = '64b0000000000000000000e1';
  const P2 = '64b0000000000000000000e2';
  const P3 = '64b0000000000000000000e3';
  const real = (petIds, extra = {}) => { const b = paid({ petIds, ...extra }); delete b.petName; return b; };
  const pets = (rows, seen = []) => ({
    find: (q) => { seen.push(q); return { select() { return this; }, lean: async () => rows }; },
  });
  const card = async (booking, Pet) => {
    const w = world({ booking });
    const r = await svc.sendCode({ bookingId: BK, userId: OWNER, userRole: 'owner' }, { ...w.over, Pet });
    return { r, m: w.messages[0], w };
  };

  test('un animal : son nom, lu dans sa fiche', async () => {
    const seen = [];
    const { m, r } = await card(real([P1]), pets([{ _id: P1, petName: '  Rex ' }], seen));
    expect(r).toMatchObject({ ok: true, step: 'pickup' });
    expect(m.metadata.petName).toBe('Rex');
    expect(seen).toHaveLength(1);
    expect(seen[0]._id.$in.map(String)).toEqual([P1]);
  });

  test('deux ou trois animaux : « Rex & Mia », dans l\'ordre de la réservation, jamais plus de trois', async () => {
    // La base rend les fiches dans un autre ordre : c'est celui de la réservation qui compte.
    const two = await card(real([P1, P2]), pets([{ _id: P2, petName: 'Mia' }, { _id: P1, petName: 'Rex' }]));
    expect(two.m.metadata.petName).toBe('Rex & Mia');
    const three = await card(real([P1, P2, P3]), pets([{ _id: P3, petName: 'Tom' }, { _id: P1, petName: 'Rex' }, { _id: P2, petName: 'Mia' }]));
    expect(three.m.metadata.petName).toBe('Rex, Mia & Tom');
    const seen = [];
    await card(real([P1, P2, P3, '64b0000000000000000000e4']), pets([{ _id: P1, petName: 'Rex' }], seen));
    expect(seen[0]._id.$in).toHaveLength(3);
  });

  test('aucun animal, fiche effacée ou sans nom : champ vide (phrase générale), et la carte part quand même', async () => {
    const seen = [];
    const none = await card(real([]), pets([], seen));
    expect(none.m.metadata.petName).toBe('');
    expect(seen).toHaveLength(0); // rien à chercher : la base n'est pas lue
    const gone = await card(real([P1]), pets([]));
    expect(gone.m.metadata).toMatchObject({ petName: '', code: '5228', status: 'active' });
    const blank = await card(real([P1, P2]), pets([{ _id: P1, petName: '   ' }, { _id: P2, petName: 'Mia' }]));
    expect(blank.m.metadata.petName).toBe('Mia');
  });

  test('la fiche est illisible (base en panne) : le code part quand même, sans nom', async () => {
    const broken = { find: () => ({ select() { return this; }, lean: async () => { throw new Error('boom'); } }) };
    const { r, m } = await card(real([P1]), broken);
    expect(r).toMatchObject({ ok: true, already: false, step: 'pickup' });
    expect(m.metadata).toMatchObject({ petName: '', code: '5228' });
  });

  test('une ancienne réservation qui porte encore `petName` : il est gardé, la base n\'est pas lue', async () => {
    const seen = [];
    const { m } = await card(paid({ petIds: [P1] }), pets([{ _id: P1, petName: 'Autre' }], seen));
    expect(m.metadata.petName).toBe('Rex');
    expect(seen).toHaveLength(0);
  });

  test('jamais plus de 40 caractères, et des ids peuplés ({ _id }) sont compris', async () => {
    const long = await card(real([P1]), pets([{ _id: P1, petName: 'A'.repeat(90) }]));
    expect(long.m.metadata.petName).toHaveLength(40);
    const populated = await card(real([{ _id: P1 }, { _id: P2 }]), pets([{ _id: P1, petName: 'Rex' }, { _id: P2, petName: 'Mia' }]));
    expect(populated.m.metadata.petName).toBe('Rex & Mia');
  });

  test('le nom ne sort ni dans la réponse, ni dans l\'aperçu, ni dans la notification : seulement sur la carte', async () => {
    const { r, m, w } = await card(real([P1]), pets([{ _id: P1, petName: 'Rex' }]));
    expect(JSON.stringify(r)).not.toContain('Rex');
    expect(m.body).not.toContain('Rex');
    expect(w.convs[0].lastMessage).not.toContain('Rex');
    expect(JSON.stringify(w.notifs)).not.toContain('Rex');
  });
});
