// 667 (17/12/2026) — LE PROPRIÉTAIRE CHANGE LE NOMBRE D'ANIMAUX : chaque candidat est prévenu, comme pour les dates.
// Même canal (cloche + téléphone, jamais d'e-mail), mêmes destinataires, un seul message quand dates ET nombre changent,
// aucun message si le nombre ne change pas, aucun pour une correction de l'admin. Le prix du candidat ne bouge jamais seul.
// Et GET /sitters/:id renvoie bien visitRate et visitDurationMinutes.
// Vraie application, vraie base en mémoire ; aucun argent, aucun réseau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.POSTAL_GEOCODE = 'off';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/middleware/auth', () => require('./helpers667/simulations').auth());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => require('./helpers667/simulations').emitter());
jest.mock('../src/services/translationService', () => ({ translateToAll: async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' }) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: async () => null }));
jest.mock('../src/services/metaCapi0611', () => ({ bookingPaid: async () => ({ sent: false }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());

const bank = require('./helpers667/banc');

const { B, api, must } = bank;

jest.setTimeout(120000);
beforeAll(bank.start, 180000);
afterAll(bank.stop, 60000);

const DAY = 86400000;
const J = bank.dayStr(40);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const days = (from, to) => ({ dateMode: 'exact', dayOnly: true, startDate: `${from}T00:00:00.000Z`, endDate: `${to}T00:00:00.000Z`, startDay: from, endDay: to });
const RATES = { dailyRate: 20, weeklyRate: 100 };

/** Notifications « la demande a changé » reçues par ce prestataire (attend l'envoi, qui part en tâche de fond). */
const notesOf = async (id, { min = 1, ms = 3000 } = {}) => {
  const q = { recipientId: id, type: 'application_pricing_updated', $or: [{ 'data.animalsChanged667': '1' }, { 'data.datesChanged667': '1' }] };
  let rows = [];
  for (let t = 0; ; t += 50) {
    rows = await B.M.Notification.find(q).lean(); // eslint-disable-line no-await-in-loop
    if (rows.length >= min || t >= ms) break;
    await bank.wait(50); // eslint-disable-line no-await-in-loop
  }
  return rows;
};
const setup = async (cur = 'EUR', provExtra = {}) => {
  const who = await bank.owner(cur);
  await B.M.Owner.updateOne({ _id: who._id }, { $set: { firstName: 'Camille' } });
  const postId = await bank.publish(who, { serviceTypes: ['house_sitting'], houseSittingVenue: 'owners_home', animalCount: 1, ...days(J, addDays(J, 2)) });
  const p = await bank.provider('sitter', cur, { ...RATES, ...provExtra });
  const appId = await bank.applied(who, postId, p);
  return { who, postId, p, appId };
};

describe('nombre d\'animaux changé', () => {
  test('1 → 2 : le candidat est prévenu (fr), une fois, sans e-mail ; son prix ne bouge pas', async () => {
    const { who, postId, p, appId } = await setup();
    const before = (await bank.freshApp(appId)).pricing;
    must(await api.patch(`/posts/${postId}`, who._id, 'owner', { animalCount: 2 }), 200);
    const rows = await notesOf(p._id);
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toBe('Camille a changé sa demande : 2 animaux au lieu de 1. Vérifie ton prix.');
    expect(rows[0].data.animalsChanged667).toBe('1');
    expect(rows[0].data.datesChanged667).toBeUndefined();
    await bank.wait(300);
    expect(await notesOf(p._id, { ms: 0 })).toHaveLength(1); // pas de doublon
    expect((await bank.freshApp(appId)).pricing.totalPrice).toBe(before.totalPrice);
    expect((await B.M.Post.findById(postId).lean()).animalCount).toBe(2);
  });

  test('ancienne demande sans nombre enregistré (0) : passer à 3 prévient quand même, « au lieu de 1 » (18/12, essai iPhone)', async () => {
    const { who, postId, p } = await setup();
    await B.M.Post.updateOne({ _id: postId }, { $set: { animalCount: 0 } });
    must(await api.patch(`/posts/${postId}`, who._id, 'owner', { animalCount: 3 }), 200);
    const rows = await notesOf(p._id);
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toBe('Camille a changé sa demande : 3 animaux au lieu de 1. Vérifie ton prix.');
  });
  test('ancienne demande sans nombre enregistré : choisir 1 (ce que l\'app affichait déjà) ne prévient personne', async () => {
    const { who, postId, p } = await setup();
    await B.M.Post.updateOne({ _id: postId }, { $set: { animalCount: 0 } });
    must(await api.patch(`/posts/${postId}`, who._id, 'owner', { animalCount: 1 }), 200);
    await bank.wait(400);
    expect(await notesOf(p._id, { ms: 0 })).toHaveLength(0);
  });

  test('candidat anglophone : texte en anglais', async () => {
    const { who, postId, p } = await setup('EUR', { appLocale: 'en' });
    must(await api.patch(`/posts/${postId}`, who._id, 'owner', { animalCount: 3 }), 200);
    const rows = await notesOf(p._id);
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toBe('Camille changed the request: 3 pets instead of 1. Check your price.');
  });

  test('dates ET nombre changés : UN seul message qui dit les deux', async () => {
    const { who, postId, p } = await setup();
    must(await api.patch(`/posts/${postId}`, who._id, 'owner', { animalCount: 2, ...days(J, addDays(J, 4)) }), 200);
    const rows = await notesOf(p._id);
    await bank.wait(300);
    const all = await notesOf(p._id, { ms: 0 });
    expect(all).toHaveLength(1);
    expect(rows[0].data.datesChanged667).toBe('1');
    expect(rows[0].data.animalsChanged667).toBe('1');
    expect(rows[0].body).toContain('2 animaux au lieu de 1');
    expect(rows[0].body).toContain('Vérifie ton prix.');
  });

  test('même nombre (1 → 1) ou autre champ : aucun message', async () => {
    const { who, postId, p } = await setup();
    must(await api.patch(`/posts/${postId}`, who._id, 'owner', { animalCount: 1, body: 'Texte changé.' }), 200);
    await bank.wait(500);
    expect(await notesOf(p._id, { ms: 0 })).toHaveLength(0);
  });

  test('candidat choisi, pas encore payé : prévenu aussi, prix de la réservation inchangé', async () => {
    const { who, postId, p, appId } = await setup();
    must(await bank.choose(who, appId), 200);
    const bk = await bank.bookingOfApp(appId);
    must(await api.patch(`/posts/${postId}`, who._id, 'owner', { animalCount: 2 }), 200);
    const rows = await notesOf(p._id);
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toContain('2 animaux au lieu de 1');
    expect((await bank.bookingOfApp(appId)).pricing.totalPrice).toBe(bk.pricing.totalPrice);
  });

  test('correction de l\'admin : comme pour les dates, personne n\'est prévenu', async () => {
    const { who, postId, p } = await setup();
    const fake = { code: 200, status(c) { this.code = c; return this; }, json(x) { this.out = x; return this; } };
    await require('../src/controllers/postController').updatePost({ params: { id: postId }, body: { animalCount: 2 }, query: {}, headers: {}, get: () => undefined, user: { id: String(who._id), role: 'owner' }, adminFix1612: true }, fake);
    expect(fake.code).toBe(200);
    await bank.wait(500);
    expect(await notesOf(p._id, { ms: 0 })).toHaveLength(0);
    expect((await B.M.Post.findById(postId).lean()).animalCount).toBe(2);
  });

  test('textes : 9 langues, singulier et pluriel', () => {
    const { animalsSentence } = require('../src/services/datesChanged667');
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      const s = animalsSentence(l, 'Camille', 2, 1);
      expect(s).toContain('Camille');
      expect(s).toContain('2');
      expect(s).toContain('1');
    }
    expect(animalsSentence('fr', 'Camille', 1, 3)).toBe('Camille a changé sa demande : 1 animal au lieu de 3. Vérifie ton prix.');
    expect(animalsSentence('pl', 'Ola', 5, 2)).toContain('5 zwierząt');
  });
});

describe('GET /sitters/:id', () => {
  test('renvoie visitRate et visitDurationMinutes', async () => {
    const s = await bank.provider('sitter', 'EUR', { visitRate: 15, visitDurationMinutes: 60 });
    const r = must(await api.get(`/sitters/${s._id}`, 'admin'), 200);
    expect(r.sitter.visitRate).toBe(15);
    expect(r.sitter.visitDurationMinutes).toBe(60);
    const d = await bank.provider('sitter', 'EUR');
    const r2 = must(await api.get(`/sitters/${d._id}`, 'admin'), 200);
    expect(r2.sitter.visitRate).toBe(0);
    expect(r2.sitter.visitDurationMinutes).toBe(30);
  });
});

describe('« Retirer ma proposition »', () => {
  const del = (url, who) => require('supertest')(B.app).delete(`${bank.API}${url}`).set(bank.hdr(who._id, who.role));
  const convo = (who, p) => B.M.Conversation.create({
    ownerId: who._id, sitterId: p._id,
    participants: [{ userId: who._id, userModel: 'Owner' }, { userId: p._id, userModel: 'Sitter' }],
  });
  const ownerNotes = async (id, ms = 3000) => {
    let rows = [];
    for (let t = 0; ; t += 50) {
      rows = await B.M.Notification.find({ recipientId: id, 'data.withdrawn667': '1' }).lean(); // eslint-disable-line no-await-in-loop
      if (rows.length || t >= ms) break;
      await bank.wait(50); // eslint-disable-line no-await-in-loop
    }
    return rows;
  };
  const sysMsgs = (c) => B.M.Message.find({ conversationId: c._id, 'metadata.kind': 'proposal_withdrawn_667' }).lean();
  beforeAll(() => { B.M.Conversation = require('../src/models/Conversation'); B.M.Message = require('../src/models/Message'); });

  test('seule proposition, conversation ouverte : ligne dans le fil (une fois) + notification qui ouvre la demande', async () => {
    const { who, postId, p, appId } = await setup();
    await B.M.Sitter.updateOne({ _id: p._id }, { $set: { firstName: 'Paul' } });
    const c = await convo(who, p);
    must(await api.post(`/applications/${appId}/cancel-request`, p._id, 'sitter'), 200);
    expect(await B.M.Application.findById(appId).lean()).toBeNull();
    const rows = await ownerNotes(who._id);
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toBe('Paul a retiré sa proposition. Ta demande reste en ligne.');
    expect(rows[0].type).toBe('application_pricing_updated');
    expect(rows[0].data.postId).toBe(postId);
    expect(rows[0].data.applicationId).toBeUndefined();
    const m = await sysMsgs(c);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ body: 'Paul a retiré sa proposition.', senderRole: 'system', type: 'text' });
    // un second appel ne repasse rien
    expect((await api.post(`/applications/${appId}/cancel-request`, p._id, 'sitter')).status).toBe(404);
    await bank.wait(300);
    expect(await sysMsgs(c)).toHaveLength(1);
    expect(await ownerNotes(who._id, 0)).toHaveLength(1);
    expect((await B.M.Post.findById(postId).lean())).not.toBeNull();
  });

  test('d\'autres propositions restent, pas de conversation : aucune notification, aucun message, route DELETE aussi', async () => {
    const { who, postId, p, appId } = await setup();
    const other = await bank.provider('sitter', 'EUR', RATES);
    await bank.applied(who, postId, other);
    must(await del(`/applications/${appId}`, p), 200);
    await bank.wait(500);
    expect(await ownerNotes(who._id, 0)).toHaveLength(0);
    expect(await B.M.Message.countDocuments({ 'metadata.kind': 'proposal_withdrawn_667', 'metadata.applicationId': appId })).toBe(0);
  });

  test('proposition choisie (réservation créée) ou payée : impossible à retirer par les deux routes (409), rien ne bouge', async () => {
    const { who, p, appId } = await setup();
    must(await bank.choose(who, appId), 200);
    const bk = await bank.bookingOfApp(appId);
    expect((await api.post(`/applications/${appId}/cancel-request`, p._id, 'sitter')).status).toBe(409);
    expect((await del(`/applications/${appId}`, p)).status).toBe(409);
    await B.M.Booking.updateOne({ _id: bk._id }, { $set: { paymentStatus: 'paid', paidAt: new Date(), status: 'paid' } });
    expect((await api.post(`/applications/${appId}/cancel-request`, p._id, 'sitter')).status).toBe(409);
    expect((await del(`/applications/${appId}`, p)).status).toBe(409);
    expect((await bank.freshApp(appId)).status).toBe('accepted');
    expect(String((await bank.freshApp(appId)).bookingId)).toBe(String(bk._id));
    expect(await ownerNotes(who._id, 0)).toHaveLength(0);
  });

  test('textes : 9 langues', () => {
    const { texts } = require('../src/services/withdrawn667');
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      const t = texts(l, 'Paul');
      expect(t.chat).toContain('Paul');
      expect(t.push).toContain('Paul');
      expect(t.title.length).toBeGreaterThan(3);
    }
    expect(texts('en', 'Paul').push).toBe('Paul withdrew their offer. Your request is still online.');
  });
});
