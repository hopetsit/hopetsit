// 01/01/2027 (ZOE, contrôle P1 du build 676) — LA CONVERSATION UNIQUE, ALLUMÉE, attaquée : « lu » ne touche jamais le compteur
// de l'autre, supprimer chez soi ne change rien chez l'autre (deux fils par sens + un fil ami), un tiers n'obtient rien même en
// mêlant ses propres fils aux nôtres, le verrou « payer d'abord » tient fil par fil, un profil fermé n'agit pas.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => { (global.PUSH676 = global.PUSH676 || []).push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; } }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => ({ ...require('./helpers667/simulations').emitter(), emitChatMessage: jest.fn(), emitToConversation: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({ url: 'https://res.cloudinary.com/x/y.jpg', publicId: 'y' }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(240000);
afterAll(bank.stop, 60000);
const sid = (v) => String(v && (v._id || v));
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ 'X-App-Version': '23.1.636+676', ...(who ? { Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}` } : {}) });
  return method === 'get' ? r : r.send(body || {});
};
const ok = (r, code = 200) => { if (r.status !== code) throw new Error(`${r.request.method} ${r.request.url} → ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`); return r.body; };
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const mk = async (role, name, email, extra = {}) => ({ role, doc: await B.M[MODEL[role]].create({ name, email, password: 'MotDePasse676!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', mobile: '0612345678', countryCode: '+33', ...extra }) });
let C; let Msg; let F; let emitter; let n = 0;
beforeAll(async () => {
  await bank.start(); C = require('../src/models/Conversation'); Msg = require('../src/models/Message'); F = require('../src/models/Friendship'); await C.init(); emitter = require('../src/sockets/emitter');
}, 180000);
beforeEach(() => { process.env.CHAT_PERSONNE_676 = 'on'; emitter.emitChatMessage.mockClear(); emitter.emitToConversation.mockClear(); });
afterEach(() => { for (const k of ['CHAT_PERSONNE_676', 'CHAT_FREE_UNTIL_USERS', 'CHAT_PAUSE_1912']) delete process.env[k]; });
const PAR = '?par=personne';
const T0 = Date.now() - 9 * 86400000; const at = (h) => new Date(T0 + h * 3600e3);
const thread = async (k, fields, msgs) => {
  const c = await C.create({ lastMessage: msgs[msgs.length - 1][1], lastMessageAt: at(k * 10 + msgs.length), ...fields });
  await Msg.collection.insertMany(msgs.map(([from, body], i) => ({ conversationId: c._id, senderRole: from.role, senderId: from.doc._id, body, attachments: [], type: 'text', deliveredAt: null, readAt: null, deletedAt: null, createdAt: at(k * 10 + i), updatedAt: at(k * 10 + i) })));
  return c;
};
/** Daniel et John, trois profils chacun ; deux fils par sens (gardien, promeneur) et un fil ami. Non-lus des deux côtés. */
async function world() {
  n += 1; const d = `zd${n}@example.org`; const j = `zj${n}@example.org`;
  const w = {};
  for (const r of ['owner', 'sitter', 'walker']) { w[`d${r[0]}`] = await mk(r, 'Daniel Roux', d); w[`j${r[0]}`] = await mk(r, 'John Doe', j); }
  w.A = await thread(1, { ownerId: w.jo.doc._id, sitterId: w.ds.doc._id, ownerUnreadCount: 3, sitterUnreadCount: 1 }, [[w.jo, 'a1'], [w.ds, 'a2'], [w.ds, 'a3'], [w.ds, 'a4']]);
  w.B = await thread(2, { ownerId: w.do.doc._id, sitterId: w.js.doc._id, ownerUnreadCount: 2, sitterUnreadCount: 4 }, [[w.js, 'b1'], [w.js, 'b2'], [w.do, 'b3']]);
  await F.create({ requesterId: w.do.doc._id, requesterModel: 'Owner', addresseeId: w.jo.doc._id, addresseeModel: 'Owner', status: 'accepted' });
  w.me = [w.do, w.ds, w.dw]; w.him = [w.jo, w.js, w.jw];
  return w;
}
const addMore = async (w) => {
  w.AW = await thread(3, { ownerId: w.jo.doc._id, walkerId: w.dw.doc._id, ownerUnreadCount: 5, sitterUnreadCount: 1 }, [[w.jo, 'aw1'], [w.dw, 'aw2']]);
  w.BW = await thread(4, { ownerId: w.do.doc._id, walkerId: w.jw.doc._id, ownerUnreadCount: 1, sitterUnreadCount: 2 }, [[w.jw, 'bw1'], [w.do, 'bw2']]);
  w.F = await thread(5, { friendChat: true, participants: [{ userId: w.do.doc._id, userModel: 'Owner', unreadCount: 2 }, { userId: w.jo.doc._id, userModel: 'Owner', unreadCount: 7 }] }, [[w.jo, 'f1'], [w.do, 'f2']]);
};
const photo = (url, who) => request(B.app).post(`/api/v1${url}`).set({ Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}`, 'X-App-Version': '23.1.636+676' })
  .attach('files', Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), { filename: 'p.png', contentType: 'image/png' });
/** Tout ce que l'AUTRE voit : sa liste (sans par et avec), ses non-lus, et l'état « lu » de ses messages à lui. */
const seenBy = async (people) => {
  const out = [];
  for (const p of people) for (const q of ['', PAR]) {
    const b = ok(await call('get', `/conversations/list${q}`, p));
    // Sans par, la liste est triée par dernière modification (d'où un ordre qui bouge quand l'autre lit : ancien, pas ce build).
    out.push(b.conversations.map((c) => [c.id, c.unreadCount, c.lastMessage, c.threadIds || []]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))));
  }
  return out;
};
const totalOf = async (p) => ok(await call('get', '/conversations/list', p)).conversations.reduce((s, c) => s + c.unreadCount, 0);

describe('« lu » : jamais le compteur de l\'autre', () => {
  for (const how of ['ouvrir (GET messages)', 'POST read', 'sans par, fil par fil']) {
    test(`${how}, depuis chacun de mes 3 profils`, async () => {
      const w = await world();
      await seenBy([...w.him, ...w.me]); // les fusions anciennes se font ici, pas pendant la mesure
      const ref = await seenBy(w.him); expect(await totalOf(w.jo)).toBe(7);
      for (const who of w.me) {
        for (const c of [w.A, w.B]) {
          if (how.startsWith('ouvrir')) ok(await call('get', `/conversations/${sid(c)}/messages${PAR}`, who));
          else if (how.startsWith('POST')) ok(await call('post', `/conversations/${sid(c)}/read${PAR}`, who));
          else { ok(await call('post', `/conversations/${sid(c)}/read`, who)); ok(await call('get', `/conversations/${sid(c)}/messages`, who)); }
        }
        expect(await seenBy(w.him)).toEqual(ref);
      }
      expect(await totalOf(w.do)).toBe(0);
      const raw = await C.find({ _id: { $in: [w.A, w.B] } }).sort({ _id: 1 }).lean();
      expect(raw.map((c) => [c.ownerUnreadCount, c.sitterUnreadCount])).toEqual([[3, 0], [0, 4]]);
      // Aucun de MES messages n'est marqué lu à la place de John.
      expect(await Msg.countDocuments({ conversationId: { $in: [w.A, w.B] }, senderId: { $in: w.me.map((x) => x.doc._id) }, readAt: { $ne: null } })).toBe(0);
      // Puis John lit : mes compteurs à moi ne bougent pas, et les siens tombent.
      await C.updateOne({ _id: w.A._id }, { $set: { sitterUnreadCount: 6 } });
      ok(await call('get', `/conversations/${sid(w.B)}/messages${PAR}`, w.jw));
      expect([await totalOf(w.jo), await totalOf(w.dw)]).toEqual([0, 6]);
    });
  }
  test('deux fils par sens + un fil ami : pareil, le fil ami compris', async () => {
    const w = await world(); await addMore(w);
    await seenBy([...w.him, ...w.me]); const ref = await seenBy(w.him); const tot = await totalOf(w.jo);
    expect(tot).toBeGreaterThan(0);
    for (const who of w.me) for (const c of [w.A, w.B, w.AW, w.BW, w.F]) {
      ok(await call('get', `/conversations/${sid(c)}/messages${PAR}`, who)); ok(await call('post', `/conversations/${sid(c)}/read${PAR}`, who));
    }
    expect(await seenBy(w.him)).toEqual(ref);
    expect(await totalOf(w.do)).toBe(0);
  });
});

describe('supprimer chez soi', () => {
  test('deux fils par sens + un fil ami : plus rien chez moi, tout intact chez l\'autre, messages compris ; puis son message me revient', async () => {
    const w = await world(); await addMore(w); await seenBy([...w.him, ...w.me]);
    const ref = await seenBy(w.him);
    const texts = async (p, q) => { const out = []; for (const c of [w.A, w.B, w.AW, w.BW, w.F]) out.push(ok(await call('get', `/conversations/${sid(c)}/messages${q}`, p)).messages.map((m) => m.body)); return out; };
    const r = ok(await call('delete', `/conversations/${sid(w.BW)}${PAR}`, w.dw));
    expect(r.failedThreadIds).toEqual([]); expect(r.threadIds.length).toBeGreaterThan(1);
    for (const who of w.me) for (const q of ['', PAR]) expect(ok(await call('get', `/conversations/list${q}`, who)).conversations).toEqual([]);
    expect(await seenBy(w.him)).toEqual(ref);
    expect((await texts(w.jo, PAR)).every((t) => t.length === 13)).toBe(true);
    expect(await Msg.countDocuments({ conversationId: { $in: [w.A, w.B, w.AW, w.BW, w.F] } })).toBe(13);
    // Redire la même demande : sans danger, rien n'est effacé pour de bon.
    await call('delete', `/conversations/${sid(w.BW)}${PAR}`, w.dw);
    expect(await seenBy(w.him).then((x) => x[0].map((c) => c[0]))).toEqual(ref[0].map((c) => c[0]));
    ok(await call('post', `/conversations/${sid(w.A)}/messages${PAR}`, w.jo, { body: 'tu es là ?' }), 201);
    const back = ok(await call('get', `/conversations/list${PAR}`, w.do)).conversations;
    expect(back).toHaveLength(1); expect(back[0].threadIds).toHaveLength(1); expect(back[0].lastMessage).toBe('tu es là ?');
  });
});

describe('un tiers', () => {
  const routes = [['get', '/messages'], ['get', '/context0812'], ['post', '/messages', { body: 'x' }], ['post', '/messages/attachments', { body: 'x' }], ['post', '/share-phone'], ['post', '/share-address', { address: 'x' }], ['post', '/read'], ['post', '/delivered'], ['delete', '']];
  const snap = async () => JSON.stringify([await C.find().sort({ _id: 1 }).lean(), await Msg.find().sort({ _id: 1 }).lean()]);
  test('étranger complet : refusé sur chaque route et chaque fil, avec et sans par, rien ne bouge', async () => {
    const w = await world(); await addMore(w); await seenBy([...w.him, ...w.me]);
    const x = await mk('sitter', 'Xavier', `zx${n}@example.org`); const xo = await mk('owner', 'Xavier', `zx${n}@example.org`);
    const before = await snap(); const bad = [];
    for (const who of [x, xo]) for (const c of [w.A, w.B, w.AW, w.BW, w.F]) for (const q of ['', PAR, '?par=personne&userId=' + sid(w.do.doc)]) for (const [m, u, body] of routes) {
      const url = `/conversations/${sid(c)}${u}${q}`;
      const r = u.endsWith('attachments') ? await photo(url, who) : await call(m, url, who, { ...body, senderId: sid(w.do.doc), senderRole: 'owner', userId: sid(w.do.doc), role: 'owner' });
      if (u === '/delivered' && r.status === 200 && r.body.count === 0) continue; // répond « rien de remis », sans rien écrire
      if (![403, 404].includes(r.status) || /a1|b1|aw1|bw1|f1/.test(JSON.stringify(r.body))) bad.push([m, u, q, r.status, r.body]);
    }
    expect(bad).toEqual([]); expect(await snap()).toBe(before);
  });
  test('il a SON fil avec John : il ne cite ni n\'efface un message de NOS fils à travers le sien, et ne voit que le sien', async () => {
    const w = await world();
    const x = await mk('sitter', 'Xavier', `zy${n}@example.org`);
    const X = await thread(6, { ownerId: w.jo.doc._id, sitterId: x.doc._id }, [[w.jo, 'x1']]);
    const secret = await Msg.findOne({ conversationId: w.A._id, body: 'a1' }).lean(); const mineOfDaniel = await Msg.findOne({ conversationId: w.A._id, body: 'a2' }).lean();
    for (const q of ['', PAR]) {
      const r = await call('post', `/conversations/${sid(X)}/messages${q}`, x, { body: 'je cite', replyTo: { messageId: sid(secret) } });
      expect(r.status).toBe(404); expect(JSON.stringify(r.body)).not.toContain('a1');
      for (const m of [secret, mineOfDaniel]) expect([403, 404]).toContain((await call('delete', `/conversations/${sid(X)}/messages/${sid(m)}${q}`, x)).status);
    }
    expect(await Msg.countDocuments({ _id: { $in: [secret._id, mineOfDaniel._id] }, deletedAt: null })).toBe(2);
    const g = ok(await call('get', `/conversations/${sid(X)}/messages${PAR}`, x));
    expect([g.threadIds, g.messages.map((m) => m.body)]).toEqual([[sid(X)], ['x1']]);
    const l = ok(await call('get', `/conversations/list${PAR}`, x)); expect(l.conversations.map((c) => c.threadIds)).toEqual([[sid(X)]]);
  });
});

test('verrou « payer d\'abord » : lire, lu, écrire, partager, répondre, fil par fil ; le fil fermé ne montre aucun message', async () => {
  const w = await world(); await seenBy([...w.him, ...w.me]);
  const spy = jest.spyOn(require('../src/services/chatAccessService'), 'isLaunchPhase').mockResolvedValue(false);
  await F.deleteMany({}); // une amitié ouvre le chat : on l'ôte pour voir le verrou
  try {
  await B.M.Booking.collection.insertOne({ ownerId: w.jo.doc._id, sitterId: w.ds.doc._id, petIds: [], status: 'paid', paymentStatus: 'paid', createdAt: new Date(), updatedAt: new Date() });
  const g = ok(await call('get', `/conversations/${sid(w.A)}/messages${PAR}`, w.do));
  expect(g.lockedThreadIds).toEqual([sid(w.B)]); expect(g.threadIds).toEqual([sid(w.A)]);
  expect(JSON.stringify(g)).not.toMatch(/"b[123]"/);
  const ctx = ok(await call('get', `/conversations/${sid(w.A)}/context0812${PAR}`, w.do)); expect(ctx.threadIds).toEqual([sid(w.A)]);
  const rd = ok(await call('post', `/conversations/${sid(w.A)}/read${PAR}`, w.do)); expect(rd.threadIds).toEqual([sid(w.A)]);
  const first = await Msg.findOne({ conversationId: w.B._id, body: 'b1' }).lean();
  for (const who of [w.do]) for (const [m, u, b] of [['get', '/messages'], ['post', '/messages', { body: 'x' }], ['post', '/messages', { body: 'x', replyTo: { messageId: sid(first) } }], ['post', '/messages/attachments', { body: 'x' }]]) {
    const r = await call(m, `/conversations/${sid(w.B)}${u}${PAR}`, who, b); expect([m, u, r.status]).toEqual([m, u, 403]);
  }
  expect((await call('post', `/conversations/${sid(w.A)}/messages${PAR}`, w.do, { body: 'x', replyTo: { messageId: sid(first) } })).status).toBe(404);
  } finally { spy.mockRestore(); }
});

describe('profil fermé de la même personne', () => {
  for (const status of ['suspended', 'banned']) {
    test(`gardien ${status} : depuis le propriétaire, aucun geste dans SON fil (écrire, photo, numéro, adresse, effacer) ; connecté lui-même : 401`, async () => {
      const w = await world(); const mineMsg = await Msg.findOne({ conversationId: w.A._id, body: 'a2' }).lean();
      await B.M.Sitter.updateOne({ _id: w.ds.doc._id }, { $set: { status } });
      const before = await Msg.countDocuments({ conversationId: w.A._id, deletedAt: null });
      for (const who of [w.do, w.dw]) for (const [m, u, b] of [['post', '/messages', { body: 'x' }], ['post', '/messages/attachments', { body: 'x' }], ['post', '/share-phone'], ['post', '/share-address', { address: '1 rue' }], ['delete', `/messages/${sid(mineMsg)}`]]) {
        const r = await call(m, `/conversations/${sid(w.A)}${u}${PAR}`, who, b); expect([who.role, m, u, r.status, r.body.code]).toEqual([who.role, m, u, 403, 'PROFILE_NOT_ACTIVE']);
      }
      expect(await Msg.countDocuments({ conversationId: w.A._id, deletedAt: null })).toBe(before);
      expect((await call('get', `/conversations/list${PAR}`, w.ds)).status).toBe(401);
      ok(await call('post', `/conversations/${sid(w.B)}/messages${PAR}`, w.do, { body: 'mon profil propriétaire est en règle' }), 201);
    });
  }
});

// ANCIEN (avant le 676) et endormi tant que le chat est gratuit (moins de CHAT_FREE_UNTIL_USERS comptes) : connecté en gardien, on
// passe le verrou d'un fil où c'est mon profil PROPRIÉTAIRE qui écrit. Cause : middleware/chatAccess.js, contrôle « même famille » :
// `otherId` = ownerId = moi-même sous un autre profil, donc « même famille ». Essai ROUGE exprès tant que ce n'est pas réparé.
const attendu = process.env.ZOE_ROUGES ? test : test.failing;
attendu('verrou « payer d\'abord » : le même fil fermé, quel que soit le profil connecté', async () => {
  const w = await world(); await F.deleteMany({});
  const spy = jest.spyOn(require('../src/services/chatAccessService'), 'isLaunchPhase').mockResolvedValue(false);
  try {
    const st = []; for (const who of [w.do, w.ds, w.dw]) st.push((await call('get', `/conversations/${sid(w.B)}/messages`, who)).status);
    expect(st).toEqual([403, 403, 403]);
  } finally { spy.mockRestore(); }
});
