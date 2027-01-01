// 01/01/2027 (ZOE, contrôle P1 du build 676) — LE JOUR DE LA SORTIE (CHAT_PERSONNE_676 éteint) : pour une personne à 1, 2
// et 3 profils, toutes les routes du chat répondent pareil avec et sans `par=personne`, et la base finit pareille.
// Le MÊME fichier, joué dans une copie du code d'avant le build (ZOE_SORTIE=<fichier>), sert à comparer ancien et nouveau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] }) }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => ({ ...require('./helpers667/simulations').emitter(), emitChatMessage: jest.fn(), emitToConversation: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({}) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const request = require('supertest');
const jwt = require('jsonwebtoken');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(240000);
let C; let Msg; let F; let emitter;
beforeAll(async () => {
  await bank.start();
  C = require('../src/models/Conversation'); Msg = require('../src/models/Message'); F = require('../src/models/Friendship');
  await C.init(); emitter = require('../src/sockets/emitter');
}, 180000);
afterAll(bank.stop, 60000);
afterEach(() => { delete process.env.CHAT_PERSONNE_676; });

const sid = (v) => String(v._id || v);
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}`, 'X-App-Version': '23.1.635+675' });
  return method === 'get' ? r : r.send(body || {});
};
let n = 0;
const mk = async (role, name, email) => ({ role, doc: await B.M[{ owner: 'Owner', sitter: 'Sitter', walker: 'Walker' }[role]].create({ name, email, password: 'MotDePasse676!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', mobile: '0612345678', countryCode: '+33', address: '1 rue X' }) });
const T0 = Date.now() - 10 * 86400000;
const thread = async (fields, msgs) => {
  const at = (i) => new Date(T0 + (fields.k * 10 + i) * 3600e3);
  const { k, ...f } = fields;
  const c = await C.create({ lastMessage: msgs[msgs.length - 1][1], lastMessageAt: at(msgs.length - 1), ...f });
  await Msg.collection.insertMany(msgs.map(([from, body], i) => ({ conversationId: c._id, senderRole: from.role, senderId: from.doc._id, body, attachments: [], type: 'text', deliveredAt: null, readAt: null, deletedAt: null, createdAt: at(i), updatedAt: at(i) })));
  return c;
};

/** Le même scénario, joué par une personne à `size` profils ; rend réponses, direct et base, identifiants neutralisés. */
async function play(size, { sw, q }) {
  n += 1;
  const d = `d${n}@example.org`; const j = `j${n}@example.org`;
  const me = { o: await mk('owner', 'Daniel Roux', d), s: size > 1 ? await mk('sitter', 'Daniel Roux', d) : null, w: size > 2 ? await mk('walker', 'Daniel Roux', d) : null };
  const jo = await mk('owner', 'John Doe', j); const js = await mk('sitter', 'John Doe', j); 
  // Promeneur et ami : d'AUTRES personnes. Avec ZOE_FUSION=1 c'est John : ses fils du même sens sont fusionnés par le serveur
  // (règle 599), et le nouveau code y reporte en plus le non-lu d'une carte (défaut corrigé exprès, lot K).
  const jw = process.env.ZOE_FUSION ? await mk('walker', 'John Doe', j) : await mk('walker', 'Léa Blanc', `l${n}@example.org`);
  const th = [await thread({ k: 1, ownerId: me.o.doc._id, sitterId: js.doc._id, ownerUnreadCount: 1, sitterUnreadCount: 2 }, [[js, 'b1'], [me.o, 'b2'], [me.o, 'b3']])];
  th.push(await thread({ k: 2, ownerId: me.o.doc._id, walkerId: jw.doc._id, ownerUnreadCount: 2, sitterUnreadCount: 1 }, [[jw, 'w1'], [me.o, 'w2'], [jw, 'w3']]));
  if (me.s) th.push(await thread({ k: 3, ownerId: jo.doc._id, sitterId: me.s.doc._id, sitterUnreadCount: 2, ownerUnreadCount: 1 }, [[jo, 'a1'], [me.s, 'a2'], [jo, 'a3']]));
  const ami = process.env.ZOE_FUSION ? jo : await mk('owner', 'Max Noir', `m${n}@example.org`);
  await F.create({ requesterId: me.o.doc._id, requesterModel: 'Owner', addresseeId: ami.doc._id, addresseeModel: 'Owner', status: 'accepted' });
  th.push(await thread({ k: 4, friendChat: true, participants: [{ userId: me.o.doc._id, userModel: 'Owner', unreadCount: 1 }, { userId: ami.doc._id, userModel: 'Owner', unreadCount: 2 }] }, [[ami, 'f1'], [me.o, 'f2']]));
  if (sw === undefined) delete process.env.CHAT_PERSONNE_676; else process.env.CHAT_PERSONNE_676 = sw;
  emitter.emitChatMessage.mockClear(); emitter.emitToConversation.mockClear(); emitter.emitToUsersAllRoles.mockClear();
  const out = [];
  const go = async (m, url, who, body) => { const r = await call(m, url, who, body); await bank.wait(25); out.push([m, url, r.status, r.body]); return r; };
  const mine = [me.o, me.s, me.w].filter(Boolean);
  for (const who of mine) {
    await go('get', `/conversations/list${q}`, who);
    for (const c of th) {
      await go('get', `/conversations/${sid(c)}/context0812${q}`, who);
      await go('post', `/conversations/${sid(c)}/read${q}`, who);
      const ms = await go('get', `/conversations/${sid(c)}/messages${q}`, who);
      const quoted = (ms.body.messages || [])[0];
      const sent = await go('post', `/conversations/${sid(c)}/messages${q}`, who, { body: `salut de ${who.role}`, ...(quoted ? { replyTo: { messageId: quoted.id || quoted._id } } : {}) });
      const id = sent.body && sent.body.message && (sent.body.message.id || sent.body.message._id);
      if (id) await go('delete', `/conversations/${sid(c)}/messages/${id}${q}`, who);
      if (quoted) await go('delete', `/conversations/${sid(c)}/messages/${quoted.id || quoted._id}${q}`, who);
      await go('post', `/conversations/${sid(c)}/share-phone${q}`, who);
      await go('post', `/conversations/${sid(c)}/share-address${q}`, who, { address: '1 rue X' });
    }
  }
  for (const who of [jo, js, jw]) await go('get', '/conversations/list', who);
  await go('delete', `/conversations/${sid(th[0])}${q}`, me.o);
  for (const who of [...mine, jo, js, jw]) await go('get', `/conversations/list${mine.includes(who) ? q : ''}`, who);
  for (const c of th) await go('delete', `/conversations/${sid(c)}${q}`, mine[mine.length - 1]);
  await bank.wait(300);
  const all = { out, chat: emitter.emitChatMessage.mock.calls.map((c) => [c[1], c[2]]), conv: emitter.emitToConversation.mock.calls, users: emitter.emitToUsersAllRoles.mock.calls,
    db: [await C.find({ _id: { $in: th } }).sort({ _id: 1 }).lean(), await Msg.find({ conversationId: { $in: th } }).sort({ _id: 1 }).lean()] };
  // Identifiants numérotés dans un ordre FIXE, et listes rangées par identifiant : l'ordre d'une liste dépend de l'instant où les
  // messages sont marqués « remis », juste après la réponse (il bougeait une fois sur beaucoup quand le Mac est chargé).
  for (const x of all.out) if (x[1].includes('/list') && x[3] && Array.isArray(x[3].conversations)) x[3].conversations.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const seen = new Map([me.o, me.s, me.w, jo, js, jw, ami].filter(Boolean).map((x) => x.doc).concat(th).map((x, i) => [sid(x), `id${i}`])); const esc = (q || '§').replace('?', '\\?');
  return JSON.parse(JSON.stringify(all, (k, x) => (['isOnline'].includes(k) ? undefined : x))
    .replace(new RegExp(esc, 'g'), '')
    .replace(/[a-f0-9]{24}/g, (x) => { if (!seen.has(x)) seen.set(x, `id${seen.size}`); return seen.get(x); })
    .replace(/"\d{4}-\d\d-\d\dT[\d:.]+Z"/g, '"date"').replace(/[djlm]\d+@example/g, '@example'));
}

for (const size of [1, 2, 3]) {
  test(`${size} profil(s) : éteint, avec et sans « par » ; allumé sans « par » : tout est identique`, async () => {
    const ref = await play(size, { q: '' });
    expect(ref.out.length).toBeGreaterThan(20 * size);
    expect(ref.out.filter((x) => x[2] === 201 && x[0] === 'post').length).toBeGreaterThan(2);
    if (process.env.ZOE_SORTIE) { const fs = require('fs'); fs.writeFileSync(`${process.env.ZOE_SORTIE}.${size}.json`, JSON.stringify(ref, null, 1)); return; }
    for (const o of [{ q: '?par=personne' }, { q: '?par=personne', sw: 'off' }, { q: '?par=personne', sw: '1' }, { q: '', sw: 'on' }]) expect(await play(size, o)).toEqual(ref);
  });
}
