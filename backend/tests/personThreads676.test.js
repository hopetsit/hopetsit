// 01/01/2027 (NEO, build 676, lot K) — UNE SEULE CONVERSATION ENTRE DEUX PERSONNES, côté serveur (`par=personne`).
// VRAIE base Mongo en mémoire, VRAIE application Express, VRAIS jetons et vrai contrôle d'accès (requireAuth).
// Simulés : les envois (push, e-mail), les limites d'appels, le direct (voir personThreadsSocket676.test.js).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => ({ ...require('./helpers667/simulations').emitter(), emitChatMessage: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(120000);
let Conversation; let Message; let pause; let emitter;
const ENV = { ...process.env };
beforeAll(async () => {
  await bank.start();
  Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  await Conversation.init();
  pause = require('../src/services/chatPause1912');
  emitter = require('../src/sockets/emitter');
}, 180000);
afterAll(bank.stop, 60000);
beforeEach(() => { process.env.CHAT_PERSONNE_676 = 'on'; emitter.emitChatMessage.mockClear(); });
afterEach(() => {
  for (const k of ['CHAT_PERSONNE_676', 'CHAT_FREE_UNTIL_USERS', 'CHAT_VERIFIED_676', 'CHAT_PAUSE_1912']) { if (ENV[k] === undefined) delete process.env[k]; else process.env[k] = ENV[k]; }
});

let n = 0;
const sid = (v) => String(v._id || v);
const tokenOf = (who) => jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET);
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ Authorization: `Bearer ${tokenOf(who)}`, 'X-App-Version': '23.1.700+676' });
  return method === 'get' ? r : r.send(body || {});
};
const PAR = '?par=personne';
const ok = (r, code = 200) => { if (r.status !== code) throw new Error(`${r.request.method} ${r.request.url} → ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`); return r.body; };
const mk = async (role, name, email, extra = {}) => {
  const M = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' }[role];
  return { role, doc: await B.M[M].create({ name, email, password: 'MotDePasse676!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', mobile: '0612345678', countryCode: '+33', ...extra }) };
};
/** Daniel (propriétaire, gardien, promeneur) et John (propriétaire, gardien), chacun son adresse. */
const people = async () => {
  n += 1;
  const d = `daniel676.${n}@example.org`; const j = `john676.${n}@example.org`;
  return {
    dO: await mk('owner', 'Daniel', d), dS: await mk('sitter', 'Daniel', d), dW: await mk('walker', 'Daniel', d),
    jO: await mk('owner', 'John', j), jS: await mk('sitter', 'John', j), d, j,
  };
};
const T0 = Date.now() - 10 * 86400000;
const at = (h) => new Date(T0 + h * 3600e3);
const thread = async (fields, msgs) => {
  const last = msgs[msgs.length - 1];
  const c = await Conversation.create({ lastMessage: last.body, lastMessageAt: last.at, ...fields });
  await Message.collection.insertMany(msgs.map((m) => ({ conversationId: c._id, senderRole: m.from.role, senderId: m.from.doc._id, body: m.body, attachments: [], type: 'text', deliveredAt: null, readAt: null, deletedAt: null, createdAt: m.at, updatedAt: m.at })));
  return c;
};
/** A : John propriétaire ↔ Daniel gardien (le plus récent). B : Daniel propriétaire ↔ John gardien. Messages croisés. */
const world = async () => {
  const p = await people();
  p.A = await thread({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id, sitterUnreadCount: 2, ownerUnreadCount: 1 }, [
    { from: p.jO, body: 'a1', at: at(2) }, { from: p.dS, body: 'a2', at: at(4) }, { from: p.jO, body: 'a3', at: at(6) }]);
  p.B = await thread({ ownerId: p.dO.doc._id, sitterId: p.jS.doc._id, ownerUnreadCount: 1, sitterUnreadCount: 0 }, [
    { from: p.dO, body: 'b1', at: at(1) }, { from: p.jS, body: 'b2', at: at(3) }, { from: p.dO, body: 'b3', at: at(5) }]);
  return p;
};
const clean = (v) => JSON.parse(JSON.stringify(v, (k, x) => (['updatedAt', 'isOnline', 'readAt', 'deliveredAt', 'lastReadAt', 'ownerLastReadAt', 'sitterLastReadAt'].includes(k) ? undefined : x)));
const snapshot = async () => clean(await Promise.all([Conversation.find().sort({ _id: 1 }).lean(), Message.find().sort({ _id: 1 }).lean()]));
const rowWith = (body, c) => body.conversations.find((r) => (r.threadIds || [r.id]).includes(sid(c)));

describe('sans `par=personne`, ou interrupteur éteint : rien ne change', () => {
  test('liste, messages, contexte : mêmes réponses allumé sans paramètre, et éteint avec paramètre ; aucun champ nouveau', async () => {
    const p = await world();
    const get = async (sw, q) => {
      if (sw) process.env.CHAT_PERSONNE_676 = sw; else delete process.env.CHAT_PERSONNE_676;
      const list = ok(await call('get', `/conversations/list${q}`, p.dO));
      const ctx = ok(await call('get', `/conversations/${sid(p.A)}/context0812${q}`, p.dO));
      return clean({ list, ctx });
    };
    await get('', ''); await bank.wait(200); // la 1re lecture marque les messages « remis », après sa réponse
    const ref = await get('', '');
    expect(ref.list.conversations).toHaveLength(2);
    expect(Object.keys(ref.list).sort()).toEqual(['conversations', 'count']);
    expect(ref.list.conversations[0]).not.toHaveProperty('threadIds');
    expect(Object.keys(ref.ctx).sort()).toEqual(['context', 'conversationId', 'safeNotice669']);
    expect(await get('on', '')).toEqual(ref);
    expect(await get('', PAR)).toEqual(ref);
    expect(await get('off', PAR)).toEqual(ref);
    expect(await get('on', '?par=autre')).toEqual(ref);
    delete process.env.CHAT_PERSONNE_676;
    const m = ok(await call('get', `/conversations/${sid(p.A)}/messages${PAR}`, p.dO));
    expect(Object.keys(m).sort()).toEqual(['conversationId', 'messages']);
    expect(m.messages.map((x) => x.body)).toEqual(['a1', 'a2', 'a3']);
    expect(m.messages[0]).not.toHaveProperty('viewerSide');
    expect(Object.keys(ok(await call('post', `/conversations/${sid(p.B)}/read${PAR}`, p.dO))).sort()).toEqual(['conversation', 'readAt', 'readCount', 'updated']);
    expect(ok(await call('delete', `/conversations/${sid(p.A)}${PAR}`, p.dO))).toEqual({ deleted: true, conversationId: sid(p.A) });
    expect((await Conversation.findById(p.B._id).lean()).clearedFor).toEqual([]);
  });
});

describe('une ligne par personne', () => {
  test('deux sens : UNE ligne, non-lus additionnés, aucun e-mail ; une autre personne garde la sienne', async () => {
    const p = await world();
    const lea = await mk('sitter', 'Léa', `lea676.${n}@example.org`);
    const L = await thread({ ownerId: p.dO.doc._id, sitterId: lea.doc._id }, [{ from: lea, body: 'bonjour', at: at(1) }]);
    const before = await snapshot();
    const body = ok(await call('get', `/conversations/list${PAR}`, p.dO));
    expect(await snapshot()).toEqual(before); // aucune écriture, aucun message déplacé
    expect(body.par).toBe('personne');
    expect(body.count).toBe(2);
    const row = rowWith(body, p.A);
    expect(row.threadIds).toEqual([sid(p.A), sid(p.B)]);
    expect(row).toMatchObject({ id: sid(p.A), lastMessage: 'a3', unreadCount: 3 });
    expect(row.threads).toEqual([
      { conversationId: sid(p.A), kind: 'booking', viewerSide: 'provider', viewerRole: 'sitter', viewerProfileId: sid(p.dS.doc), otherRole: 'owner', otherId: sid(p.jO.doc), unreadCount: 2, lastMessageAt: at(6).toISOString(), aliases: [] },
      { conversationId: sid(p.B), kind: 'booking', viewerSide: 'owner', viewerRole: 'owner', viewerProfileId: sid(p.dO.doc), otherRole: 'sitter', otherId: sid(p.jS.doc), unreadCount: 1, lastMessageAt: at(5).toISOString(), aliases: [] },
    ]);
    expect(rowWith(body, L).threadIds).toEqual([sid(L)]);
    expect(body.myIds.sort()).toEqual([p.dO, p.dS, p.dW].map((x) => sid(x.doc)).sort());
    expect(JSON.stringify(body)).not.toMatch(/@example\.org|"(e|p|i|t):/);
    // Même chose depuis ses trois profils ; même total qu'une app d'aujourd'hui.
    for (const who of [p.dS, p.dW]) expect(rowWith(ok(await call('get', `/conversations/list${PAR}`, who)), p.A).threadIds).toEqual(row.threadIds); // eslint-disable-line no-await-in-loop
    const old = ok(await call('get', '/conversations/list', p.dO));
    const sum = (b) => b.conversations.reduce((t, r) => t + r.unreadCount, 0);
    expect(old.count).toBe(3);
    expect(sum(body)).toBe(sum(old));
  });

  test('fil ami + gardien + promeneur + sens opposé : une ligne, tous les messages, dans l\'ordre, sans double ; anciens identifiants acceptés', async () => {
    const p = await world();
    const W = await thread({ ownerId: p.jO.doc._id, walkerId: p.dW.doc._id, sitterUnreadCount: 1 }, [{ from: p.jO, body: 'w1', at: at(0.5) }]);
    const F = await thread({ friendChat: true, participants: [{ userId: p.dO.doc._id, userModel: 'Owner', unreadCount: 4 }, { userId: p.jO.doc._id, userModel: 'Owner', unreadCount: 0 }] }, [{ from: p.jO, body: 'f1', at: at(0.2) }]);
    // Avant toute lecture de liste : quatre fils vivants, lus ensemble sans rien déplacer.
    const direct = ok(await call('get', `/conversations/${sid(W)}/messages${PAR}`, p.dO));
    expect(direct.threadIds).toEqual([sid(p.A), sid(p.B), sid(W), sid(F)]);
    expect(direct.messages.map((m) => m.body)).toEqual(['f1', 'w1', 'b1', 'a1', 'b2', 'a2', 'b3', 'a3']);
    expect(direct.threads.find((t) => t.conversationId === sid(F))).toMatchObject({ kind: 'friend', viewerSide: 'participant', viewerRole: 'owner' });
    const row = rowWith(ok(await call('get', `/conversations/list${PAR}`, p.dO)), p.A); // la liste fusionne W et F dans A, comme aujourd'hui
    expect(row.threadIds).toEqual([sid(p.A), sid(p.B)]);
    expect(row.threads[0].aliases.sort()).toEqual([sid(W), sid(F)].sort());
    const again = ok(await call('get', `/conversations/${sid(F)}/messages${PAR}`, p.dO));
    expect(again.conversationId).toBe(sid(p.A));
    expect(again.messages.map((m) => m.body)).toEqual(['f1', 'w1', 'b1', 'a1', 'b2', 'a2', 'b3', 'a3']);
    // Une carte écrite dans un ancien fil est visible tout de suite, rangée dans le bon.
    await Message.create({ conversationId: W._id, senderRole: 'owner', senderId: p.jO.doc._id, body: 'code' });
    const late = ok(await call('get', `/conversations/${sid(p.B)}/messages${PAR}`, p.dS));
    expect(late.messages.pop()).toMatchObject({ body: 'code', conversationId: sid(p.A), viewerSide: 'provider', authorSide: 'owner', mine: false });
  });

  test('messages : mon côté dans CHAQUE fil, auteur juste, non-lus remis à zéro partout', async () => {
    const p = await world();
    const m = ok(await call('get', `/conversations/${sid(p.B)}/messages${PAR}`, p.dO));
    expect(m).toMatchObject({ conversationId: sid(p.B), mainThreadId: sid(p.A), lockedThreadIds: [] });
    expect(m.messages.map((x) => [x.body, x.conversationId === sid(p.A) ? 'A' : 'B', x.viewerSide, x.authorSide, x.mine])).toEqual([
      ['b1', 'B', 'owner', 'owner', true], ['a1', 'A', 'provider', 'owner', false], ['b2', 'B', 'owner', 'provider', false],
      ['a2', 'A', 'provider', 'provider', true], ['b3', 'B', 'owner', 'owner', true], ['a3', 'A', 'provider', 'owner', false]]);
    const [a, b] = await Promise.all([Conversation.findById(p.A._id).lean(), Conversation.findById(p.B._id).lean()]);
    expect([a.sitterUnreadCount, a.ownerUnreadCount, b.ownerUnreadCount]).toEqual([0, 1, 0]); // celui de John reste
  });

  test('« lu » en un appel : les deux fils, tous les messages de l\'autre', async () => {
    const p = await world();
    const r = ok(await call('post', `/conversations/${sid(p.A)}/read${PAR}`, p.dW));
    expect(r).toMatchObject({ par: 'personne', updated: true, readCount: 3, threadIds: [sid(p.A), sid(p.B)] });
    expect(r.threads.map((t) => t.readCount)).toEqual([2, 1]);
    expect(await Message.countDocuments({ conversationId: { $in: [p.A._id, p.B._id] }, readAt: null })).toBe(3); // les miens
    expect(ok(await call('post', `/conversations/${sid(p.B)}/read${PAR}`, p.dO))).toMatchObject({ updated: false, readCount: 0 });
  });

  test('supprimer pour soi : tout disparaît chez moi, rien chez l\'autre ; seul le fil qui reçoit un message revient', async () => {
    const p = await world();
    expect(ok(await call('delete', `/conversations/${sid(p.B)}${PAR}`, p.dO))).toEqual({ par: 'personne', deleted: true, conversationId: sid(p.B), threadIds: [sid(p.A), sid(p.B)], failedThreadIds: [] });
    expect(ok(await call('get', `/conversations/list${PAR}`, p.dS)).count).toBe(0);
    expect(ok(await call('get', `/conversations/list${PAR}`, p.jO)).conversations[0].threadIds).toHaveLength(2);
    ok(await call('post', `/conversations/${sid(p.B)}/messages${PAR}`, p.jS, { body: 'coucou' }), 201);
    const back = ok(await call('get', `/conversations/list${PAR}`, p.dO));
    expect(back.conversations.map((c) => c.threadIds)).toEqual([[sid(p.B)]]);
    expect(ok(await call('get', `/conversations/${sid(p.B)}/messages${PAR}`, p.dO)).threadIds).toEqual([sid(p.B)]);
    expect(ok(await call('delete', `/conversations/${sid(p.B)}${PAR}`, p.jO)).hardDeleted).toBe(true); // A effacé par les deux
  });
});

describe('contexte : dans quel fil écrire', () => {
  const booking = (owner, sitter, status, paymentStatus, d) => B.M.Booking.collection.insertOne({
    ownerId: owner.doc._id, sitterId: sitter.doc._id, petIds: [], status, paymentStatus, serviceType: 'house_sitting',
    startDate: new Date(bank.day(d)), endDate: new Date(bank.day(d + 2)), serviceDay: bank.dayStr(d), endDay: bank.dayStr(d + 2),
    pricing: { totalPrice: 60, netPayout: 50, currency: 'EUR' }, createdAt: new Date(), updatedAt: new Date() });
  test('le fil de la réservation affichée, et un sujet par fil ; numéro masqué dans un sens seulement', async () => {
    const p = await world();
    const b = await booking(p.dO, p.jS, 'pending', 'pending', 9);
    const a = await booking(p.jO, p.dS, 'paid', 'paid', 4);
    for (const asked of [p.A, p.B]) {
      // eslint-disable-next-line no-await-in-loop
      const c = ok(await call('get', `/conversations/${sid(asked)}/context0812${PAR}`, p.dO));
      expect(c).toMatchObject({ par: 'personne', conversationId: sid(asked), writeThreadId: sid(p.B), writeThreadExact: true, safeNotice669: true });
      expect(c.context).toMatchObject({ bookingId: String(b.insertedId), viewerSide: 'owner', others: 1 });
      expect(c.threads.map((t) => [t.conversationId, t.safeNotice669, t.subject.bookingId, t.subject.viewerSide])).toEqual([
        [sid(p.A), false, String(a.insertedId), 'provider'], [sid(p.B), true, String(b.insertedId), 'owner']]);
      const plain = ok(await call('get', `/conversations/${sid(asked)}/context0812`, p.dO)); // eslint-disable-line no-await-in-loop
      expect(c.context).toEqual(plain.context); // la carte du haut ne change pas
    }
    expect(JSON.stringify(ok(await call('get', `/conversations/${sid(p.A)}/context0812${PAR}`, p.dO)))).not.toMatch(/@example|providerId|"pair"/);
  });
  test('réservation au sens qui n\'a pas encore de fil : le plus récent, dit « pas exact » ; rien entre eux : pareil', async () => {
    const p = await people();
    const A = await thread({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id }, [{ from: p.jO, body: 'x', at: at(1) }]);
    expect(ok(await call('get', `/conversations/${sid(A)}/context0812${PAR}`, p.dO))).toMatchObject({ context: null, writeThreadId: sid(A), writeThreadExact: false });
    await booking(p.dO, p.jS, 'pending', 'pending', 9);
    const c = ok(await call('get', `/conversations/${sid(A)}/context0812${PAR}`, p.dO));
    expect(c).toMatchObject({ writeThreadId: sid(A), writeThreadExact: false });
    expect(c.threads[0].subject).toBeNull();
  });
});

describe('écrire au nom de mon profil dans le fil', () => {
  test('connecté en propriétaire, il écrit en gardien dans le fil où il est gardien ; réponse « à moi » ; 675 : rôle juste', async () => {
    const p = await world();
    const r = ok(await call('post', `/conversations/${sid(p.A)}/messages${PAR}`, p.dO, { body: 'oui' }), 201);
    expect(r.message).toMatchObject({ body: 'oui', mine: true, senderId: sid(p.dO.doc), senderRole: 'sitter' });
    const m = await Message.findOne({ conversationId: p.A._id, body: 'oui' }).lean();
    expect([m.senderRole, sid(m.senderId)]).toEqual(['sitter', sid(p.dS.doc)]);
    expect(emitter.emitChatMessage.mock.calls[0][2].triggeredBy).toEqual({ role: 'sitter', userId: sid(p.dS.doc) });
    expect((await Conversation.findById(p.A._id).lean()).ownerUnreadCount).toBe(2);
    const john = ok(await call('get', `/conversations/${sid(p.A)}/messages`, p.jO)); // app 675
    expect(john.messages.pop()).toMatchObject({ body: 'oui', mine: false, senderRole: 'sitter', senderId: sid(p.dS.doc) });
    // Sans le paramètre : comme aujourd'hui, le profil connecté.
    ok(await call('post', `/conversations/${sid(p.A)}/messages`, p.dO, { body: 'ancien' }), 201);
    expect(sid((await Message.findOne({ body: 'ancien', conversationId: p.A._id }).lean()).senderId)).toBe(sid(p.dO.doc));
  });
  test('répondre et effacer : avec le fil DU MESSAGE ; jamais le message de l\'autre', async () => {
    const p = await world();
    const of = async (c, body) => sid(await Message.findOne({ conversationId: c._id, body }).lean());
    const q = ok(await call('post', `/conversations/${sid(p.A)}/messages${PAR}`, p.dO, { body: 'rép', replyTo: { messageId: await of(p.A, 'a1') } }), 201);
    expect(q.message.replyTo.body).toBe('a1');
    expect((await call('post', `/conversations/${sid(p.B)}/messages${PAR}`, p.dO, { body: 'rép', replyTo: { messageId: await of(p.A, 'a1') } })).status).toBe(404);
    const mine = await of(p.A, 'a2');
    expect((await call('delete', `/conversations/${sid(p.A)}/messages/${mine}`, p.dO)).status).toBe(403); // comme aujourd'hui
    ok(await call('delete', `/conversations/${sid(p.A)}/messages/${mine}${PAR}`, p.dO));
    expect((await Message.findById(mine).lean()).deletedBy).toBe('sender');
    expect((await call('delete', `/conversations/${sid(p.A)}/messages/${await of(p.A, 'a1')}${PAR}`, p.dO)).status).toBe(403);
  });
  test('partager son numéro : au nom du profil du fil', async () => {
    const p = await world();
    expect((await call('post', `/conversations/${sid(p.A)}/share-phone`, p.dO)).status).toBe(403);
    expect(ok(await call('post', `/conversations/${sid(p.A)}/share-phone${PAR}`, p.dO), 201).message).toMatchObject({ mine: true, type: 'phone_share' });
    expect(await Message.findOne({ conversationId: p.A._id, type: 'phone_share' }).lean()).toMatchObject({ senderRole: 'sitter', senderId: p.dS.doc._id });
  });
});

describe('sécurité', () => {
  test('un tiers : 403 partout, rien de lu, rien d\'écrit, rien de caché', async () => {
    const p = await world();
    const x = await mk('owner', 'Xavier', `tiers676.${n}@example.org`);
    const before = await snapshot();
    for (const c of [p.A, p.B]) {
      const id = sid(c);
      for (const [m, u, b] of [['get', 'messages'], ['get', 'context0812'], ['post', 'read'], ['post', 'messages', { body: 'x' }], ['post', 'share-phone']]) {
        const r = await call(m, `/conversations/${id}/${u}${PAR}`, x, b); // eslint-disable-line no-await-in-loop
        expect([u, r.status]).toEqual([u, 403]);
        expect(JSON.stringify(r.body)).not.toMatch(new RegExp(`${sid(p.A)}|${sid(p.B)}|a1|b1`));
      }
      expect((await call('delete', `/conversations/${id}${PAR}`, x)).status).toBe(403); // eslint-disable-line no-await-in-loop
    }
    expect(ok(await call('get', `/conversations/list${PAR}`, x))).toMatchObject({ count: 0, myIds: [sid(x.doc)] });
    expect(await snapshot()).toEqual(before);
    expect((await call('get', `/conversations/${new mongoose.Types.ObjectId()}/messages${PAR}`, x)).status).toBe(404);
    expect((await call('get', `/conversations/nimporte/messages${PAR}`, x)).status).toBeGreaterThanOrEqual(400);
  });

  test('le tiers qui partage UN fil avec John n\'obtient que le sien', async () => {
    const p = await world();
    const x = await mk('sitter', 'Xavier', `tiers676b.${n}@example.org`);
    const X = await thread({ ownerId: p.jO.doc._id, sitterId: x.doc._id }, [{ from: x, body: 'x1', at: at(1) }]);
    const m = ok(await call('get', `/conversations/${sid(X)}/messages${PAR}`, x));
    expect(m.threadIds).toEqual([sid(X)]);
    expect(m.messages.map((y) => y.body)).toEqual(['x1']);
  });

  for (const par of ['', PAR]) {
    test(`profil créé avec l'adresse de Daniel, jamais confirmée (${par || 'sans par'}) : ne lit rien, n'écrit rien, ne regroupe rien`, async () => {
      const p = await people();
      await B.M.Walker.deleteOne({ _id: p.dW.doc._id });
      const faux = await mk('walker', 'Faux', p.d, { verified: false });
      p.A = await thread({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id, sitterUnreadCount: 1 }, [{ from: p.jO, body: 'secret', at: at(6) }]);
      const Z = await thread({ ownerId: p.jO.doc._id, walkerId: faux.doc._id, sitterUnreadCount: 1 }, [{ from: p.jO, body: 'au faux', at: at(7) }]);
      const before = await snapshot();
      const list = ok(await call('get', `/conversations/list${par}`, faux));
      expect(list.conversations.map((c) => c.id)).toEqual([sid(Z)]);
      for (const [m, u, b] of [['get', 'messages'], ['get', 'context0812'], ['post', 'read'], ['post', 'messages', { body: 'x' }], ['post', 'share-phone'], ['get', 'pawfollow-state']]) {
        expect([u, (await call(m, `/conversations/${sid(p.A)}/${u}${par}`, faux, b)).status]).toEqual([u, 403]); // eslint-disable-line no-await-in-loop
      }
      expect((await call('delete', `/conversations/${sid(p.A)}${par}`, faux)).status).toBe(403);
      // John et le vrai Daniel lisent leur liste : le fil du faux profil n'est jamais fondu dans celui de Daniel.
      const john = ok(await call('get', `/conversations/list${par}`, p.jO));
      expect(john.conversations.map((c) => c.id).sort()).toEqual([sid(p.A), sid(Z)].sort());
      expect(ok(await call('get', `/conversations/list${par}`, p.dS)).conversations.map((c) => c.id)).toEqual([sid(p.A)]);
      expect((await call('get', `/conversations/${sid(Z)}/messages${par}`, p.dS)).status).toBe(403);
      expect(await snapshot()).toEqual(before);
    });
  }

  test('le verrou « payer d\'abord » est posé fil par fil', async () => {
    const p = await world();
    const gate = require('../src/services/chatAccessService');
    const spy = jest.spyOn(gate, 'isLaunchPhase').mockResolvedValue(false);
    try {
      await B.M.Booking.collection.insertOne({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id, petIds: [], status: 'paid', paymentStatus: 'paid', createdAt: new Date(), updatedAt: new Date() });
      const m = ok(await call('get', `/conversations/${sid(p.A)}/messages${PAR}`, p.dO));
      expect([m.threadIds, m.lockedThreadIds]).toEqual([[sid(p.A)], [sid(p.B)]]);
      expect(m.messages.map((x) => x.body)).toEqual(['a1', 'a2', 'a3']);
      expect((await Conversation.findById(p.B._id).lean()).ownerUnreadCount).toBe(1); // pas lu en douce
      expect((await call('get', `/conversations/${sid(p.B)}/messages${PAR}`, p.dO)).body.code).toBe('PAYMENT_REQUIRED');
    } finally { spy.mockRestore(); }
  });

  test('blocage posé depuis un autre profil : refus dans les deux fils', async () => {
    const p = await world();
    await B.M.Block.collection.insertOne({ blockerId: p.jS.doc._id, blockerModel: 'Sitter', blockedId: p.dW.doc._id, blockedModel: 'Walker', createdAt: new Date() });
    require('../src/utils/personScope').resetPersonCache();
    for (const c of [p.A, p.B]) expect((await call('post', `/conversations/${sid(c)}/messages${PAR}`, p.dO, { body: 'x' })).status).toBe(403); // eslint-disable-line no-await-in-loop
  });

  test('numéro et lien : masqués dans chaque sens avant paiement ; le sens payé laisse passer le numéro', async () => {
    const p = await world();
    await B.M.Booking.collection.insertOne({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id, petIds: [], status: 'paid', paymentStatus: 'paid', createdAt: new Date(), updatedAt: new Date() });
    const say = async (c, who) => ok(await call('post', `/conversations/${sid(c)}/messages${PAR}`, who, { body: 'mon numéro 06 12 34 56 78 et https://exemple-externe.com/x' }), 201).message.body;
    const paid = await say(p.A, p.dO); const unpaid = await say(p.B, p.dO);
    expect(paid).toContain('06 12 34 56 78');
    expect(unpaid).not.toContain('06 12 34 56 78');
    for (const b of [paid, unpaid]) expect(b).not.toContain('exemple-externe.com');
  });
});

describe('une sanction ne se contourne pas par le profil frère', () => {
  const setStatus = (who, status) => B.M[{ owner: 'Owner', sitter: 'Sitter' }[who.role]].updateOne({ _id: who.doc._id }, { $set: { status } });
  for (const status of ['suspended', 'banned']) {
    test(`gardien ${status}, connecté en propriétaire : n'écrit pas dans le fil où il est gardien ; l'inverse aussi`, async () => {
      const p = await world();
      await setStatus(p.dS, status);
      for (const [u, b] of [['messages', { body: 'x' }], ['share-phone'], ['share-address']]) {
        const r = await call('post', `/conversations/${sid(p.A)}/${u}${PAR}`, p.dO, b); // eslint-disable-line no-await-in-loop
        expect([r.status, r.body.code]).toEqual([403, 'PROFILE_NOT_ACTIVE']);
      }
      expect((await call('post', `/conversations/${sid(p.B)}/messages${PAR}`, p.dS, { body: 'x' })).status).toBe(401); // profil connecté sanctionné
      await setStatus(p.dS, 'active'); await setStatus(p.dO, status);
      expect((await call('post', `/conversations/${sid(p.B)}/messages${PAR}`, p.dS, { body: 'x' })).body.code).toBe('PROFILE_NOT_ACTIVE');
      expect((await call('post', `/conversations/${sid(p.A)}/messages${PAR}`, p.dO, { body: 'x' })).status).toBe(401);
      expect(await Message.countDocuments({ conversationId: { $in: [p.A._id, p.B._id] } })).toBe(6);
    });
  }
  test('en pause de messages (rangée sur UN seul profil) : n\'écrit dans aucun fil, depuis aucun profil ; il peut encore lire', async () => {
    const Pause = require('../src/models/ChatPause1912');
    for (const key of ['dO', 'dS']) {
      const p = await world(); // eslint-disable-line no-await-in-loop
      const row = await Pause.create({ senderId: p[key].doc._id, profileIds: [], conversationId: p.A._id }); // eslint-disable-line no-await-in-loop
      // 676 (BOB) — `refresh()` seul : `start()` posait en plus une minuterie de 60 s qui se réveillait après la fin de
      // ce fichier (« import after the Jest environment has been torn down », code de sortie 1 alors que tout est vert).
      await pause.refresh(); // eslint-disable-line no-await-in-loop
      const other = key === 'dO' ? p.dS : p.dO;
      const tries = [[p[key], p.A], [p[key], p.B], [other, key === 'dO' ? p.B : p.A]];
      for (const [who, c] of tries) {
        const r = await call('post', `/conversations/${sid(c)}/messages${PAR}`, who, { body: 'x' }); // eslint-disable-line no-await-in-loop
        expect([r.status, r.body.code]).toEqual([403, 'CHAT_PAUSED_1912']);
      }
      expect((await call('get', `/conversations/${sid(p.A)}/messages${PAR}`, p[key])).status).toBe(200); // eslint-disable-line no-await-in-loop
      await Pause.deleteOne({ _id: row._id }); await pause.refresh(); // eslint-disable-line no-await-in-loop
    }
  });
});

describe('l\'anti-spam suit la personne', () => {
  const Pause = () => require('../src/models/ChatPause1912');
  const PHRASE = 'Bonjour, je cherche quelqu\'un de confiance pour mon chien ce week-end, vous êtes disponible ?';
  /** Un propriétaire inconnu écrit la même phrase à des gardiens qui n'ont rien demandé ; renvoie le rang de la pause. */
  const run = async (pick) => {
    n += 1;
    const mail = `masse676.${n}@gmail-test.org`;
    const me = { owner: await mk('owner', 'Masse', mail), sitter: await mk('sitter', 'Masse', mail) };
    for (let i = 1; i <= 7; i += 1) {
      const g = await mk('sitter', `G${i}`, `g676.${n}.${i}@example.org`); // eslint-disable-line no-await-in-loop
      const c = await Conversation.create({ ownerId: me.owner.doc._id, sitterId: g.doc._id }); // eslint-disable-line no-await-in-loop
      const [who, q] = pick(me, i);
      const r = await call('post', `/conversations/${sid(c)}/messages${q}`, who, { body: PHRASE }); // eslint-disable-line no-await-in-loop
      if (r.status === 403) return { at: i, code: r.body.code };
      ok(r, 201);
      await bank.wait(150); // eslint-disable-line no-await-in-loop — le contrôle passe juste après l'envoi
    }
    return { at: null };
  };
  test('la même phrase, en alternant les profils : arrêtée au même message qu\'aujourd\'hui', async () => {
    process.env.CHAT_PAUSE_1912 = 'on';
    const today = await run((me) => [me.owner, '']);
    expect(today).toEqual({ at: 6, code: 'CHAT_PAUSED_1912' });
    expect(await run((me, i) => [i % 2 ? me.owner : me.sitter, PAR])).toEqual(today);
    expect(await run((me) => [me.sitter, PAR])).toEqual(today);
    await Pause().deleteMany({}); await pause.refresh();
  });
  test('connecté en propriétaire, il écrit « au nom de » son gardien : le message suspect est encore compté sur le propriétaire', async () => {
    process.env.CHAT_PAUSE_1912 = 'on';
    const p = await world();
    const spy = jest.spyOn(pause, 'guardBefore');
    try {
      ok(await call('post', `/conversations/${sid(p.A)}/messages${PAR}`, p.dO, { body: 'écris-moi sur whatsapp' }), 201);
      const roles = spy.mock.calls.map(([r]) => [r.senderRole, String(r.senderId)]);
      expect(roles).toContainEqual(['owner', sid(p.dO.doc)]);
      expect(roles).toContainEqual(['sitter', sid(p.dS.doc)]);
    } finally { spy.mockRestore(); }
  });
});

// PAM, points 5 et 22 : deux champs AJOUTÉS au résumé, avec ou sans `par=personne`. L'état ne change jamais.
describe('serviceDone676 et requestOffline676', () => {
  const ctx = async (c, who, q = '') => ok(await call('get', `/conversations/${sid(c)}/context0812${q}`, who)).context;
  test('retour confirmé sur une réservation payée : serviceDone676, tout le reste identique ; absent à chaque autre étape', async () => {
    const p = await people();
    const A = await thread({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id }, [{ from: p.jO, body: 'x', at: at(1) }]);
    const { insertedId } = await B.M.Booking.collection.insertOne({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id, petIds: [], status: 'paid', paymentStatus: 'paid', confirmationStatus: 'awaiting_start', serviceType: 'house_sitting', startDate: new Date(bank.day(-1)), endDate: new Date(bank.day(0)), pricing: { totalPrice: 60, netPayout: 50, currency: 'EUR' }, createdAt: new Date(), updatedAt: new Date() });
    const set = (x) => B.M.Booking.collection.updateOne({ _id: insertedId }, { $set: x });
    for (const who of [p.jO, p.dS]) {
      for (const q of ['', PAR]) {
        await set({ status: 'paid', paymentStatus: 'paid', confirmationStatus: 'awaiting_start' }); // eslint-disable-line no-await-in-loop
        const before = await ctx(A, who, q); // eslint-disable-line no-await-in-loop
        expect(before.state).toBe('booking_paid');
        for (const confirmationStatus of ['none', 'in_progress', 'awaiting_confirmation', 'disputed']) {
          await set({ confirmationStatus }); // eslint-disable-line no-await-in-loop
          expect(await ctx(A, who, q)).toEqual(before); // eslint-disable-line no-await-in-loop
        }
        await set({ confirmationStatus: 'confirmed' }); // eslint-disable-line no-await-in-loop
        expect(await ctx(A, who, q)).toEqual({ ...before, serviceDone676: true }); // eslint-disable-line no-await-in-loop
        await set({ status: 'refunded', paymentStatus: 'refunded' }); // eslint-disable-line no-await-in-loop
        expect(await ctx(A, who, q)).not.toHaveProperty('serviceDone676'); // eslint-disable-line no-await-in-loop
      }
    }
  });
  test('demande masquée pendant qu\'un prix attend le gardien : requestOffline676 au propriétaire seulement, tout le reste identique', async () => {
    const p = await people();
    const A = await thread({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id }, [{ from: p.jO, body: 'x', at: at(1) }]);
    const post = await B.M.Post.collection.insertOne({ ownerId: p.jO.doc._id, postType: 'request', status: 'open', serviceTypes: ['house_sitting'], startDate: new Date(bank.day(5)), endDate: new Date(bank.day(6)), petIds: [], hidden: false, createdAt: new Date(), updatedAt: new Date() });
    const app = await B.M.Application.collection.insertOne({ ownerId: p.jO.doc._id, sitterId: p.dS.doc._id, postId: post.insertedId, petIds: [], status: 'pending', archivedAt: null, serviceType: 'house_sitting', pricing: { totalPrice: 60, netPayout: 50, currency: 'EUR', commissionRate: 0.2 }, priceOffer2211: { offers: [{ amount: 50, currency: 'EUR', status: 'pending', expiresAt: new Date(Date.now() + 86400000) }] }, createdAt: new Date(), updatedAt: new Date() });
    const hide = (hidden) => B.M.Post.collection.updateOne({ _id: post.insertedId }, { $set: { hidden } });
    for (const q of ['', PAR]) {
      await hide(false); // eslint-disable-line no-await-in-loop
      const before = await ctx(A, p.jO, q); // eslint-disable-line no-await-in-loop
      expect(before).toMatchObject({ state: 'offer_waiting_provider', nextAction: null });
      expect(before).not.toHaveProperty('requestOffline676');
      expect(await ctx(A, p.dS, q)).not.toHaveProperty('requestOffline676'); // eslint-disable-line no-await-in-loop
      await hide(true); // eslint-disable-line no-await-in-loop
      expect(await ctx(A, p.jO, q)).toEqual({ ...before, requestOffline676: true }); // eslint-disable-line no-await-in-loop
      expect(await ctx(A, p.dS, q)).toBeNull(); // le gardien ne lit plus cette demande, comme aujourd'hui // eslint-disable-line no-await-in-loop
    }
    await B.M.Application.collection.updateOne({ _id: app.insertedId }, { $set: { 'priceOffer2211.offers.0.status': 'declined' } });
    expect(await ctx(A, p.jO)).not.toHaveProperty('requestOffline676'); // aucun prix n'attend : nextAction null suffit déjà
    // Demande CLOSE (version 1.2) : le choix est refusé aussi, avec ou sans prix en attente ; rien d'autre ne change.
    const close = (status) => B.M.Post.collection.updateOne({ _id: post.insertedId }, { $set: { hidden: false, status } });
    for (const offer of ['pending', 'declined']) {
      await B.M.Application.collection.updateOne({ _id: app.insertedId }, { $set: { 'priceOffer2211.offers.0.status': offer } }); // eslint-disable-line no-await-in-loop
      for (const q of ['', PAR]) {
        await close('open'); // eslint-disable-line no-await-in-loop
        const [o, g] = [await ctx(A, p.jO, q), await ctx(A, p.dS, q)]; // eslint-disable-line no-await-in-loop
        expect(o).not.toHaveProperty('requestOffline676');
        await close('closed'); // eslint-disable-line no-await-in-loop
        expect(await ctx(A, p.jO, q)).toEqual({ ...o, requestOffline676: true }); // eslint-disable-line no-await-in-loop
        expect(await ctx(A, p.dS, q)).toEqual(g); // le gardien : rien de nouveau // eslint-disable-line no-await-in-loop
      }
    }
  });
});
