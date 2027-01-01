// 01/01/2027 (NEO, build 676, lot K) — LA CLOCHE, le téléphone de « Demande publiée » et l'appareil déconnecté suivent la
// même règle que le chat : un profil jamais confirmé, créé à part avec l'adresse de quelqu'un d'autre, n'a rien à la vraie
// personne. Une personne en règle ne voit AUCUNE différence (ancien et nouveau code comparés).
// Et la fiche publique d'un propriétaire dit si son identité est vérifiée (oui ou non, rien d'autre).
// VRAIE base en mémoire, VRAIE application, VRAIS jetons. Envois simulés.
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
let N;
beforeAll(async () => {
  await bank.start();
  N = require('../src/models/Notification');
}, 180000);
afterAll(bank.stop, 60000);
afterEach(() => { delete process.env.CHAT_VERIFIED_676; });

let n = 0;
const sid = (v) => String(v._id || v);
const tokenOf = (who) => jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET);
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ Authorization: `Bearer ${tokenOf(who)}`, 'X-App-Version': '23.1.700+676' });
  return method === 'get' ? r : r.send(body || {});
};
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

const logger = { warn: () => {} };
const ROLE_BY_MODEL = { Owner: 'owner', Sitter: 'sitter', Walker: 'walker' };
const ROLES = ['owner', 'sitter', 'walker'];
async function profilesBefore(userId, role) {
  const me = { role: String(role || '').toLowerCase(), id: String(userId) };
  const out = ROLES.includes(me.role) ? [me] : [];
  try {
    const { identityGroup } = require('../src/utils/identityGroup');
    const g = await identityGroup(userId);
    for (const d of (g && g.docs) || []) {
      const r = ROLE_BY_MODEL[d.model];
      if (!r) continue;
      if (!out.some((p) => p.role === r && p.id === String(d.id))) out.push({ role: r, id: String(d.id) });
    }
  } catch (e) {
    logger.warn(`[notif.person] profils illisibles (${userId}) : ${e && e.message ? e.message : e}`);
  }
  return out;
}
async function tokensBefore(primary, userId) {
  const set = new Set((primary && primary.fcmTokens) || []);
  try {
    const or = [{ _id: userId }];
    if (primary && primary.email) or.push({ email: primary.email });
    if (primary && primary.oldId != null) or.push({ oldId: primary.oldId });
    const docs = await Promise.all(['Owner', 'Sitter', 'Walker'].map((m) => require(`../src/models/${m}`)
      .find({ $or: or }).select('fcmTokens').lean()));
    for (const d of docs.flat()) for (const t of d.fcmTokens || []) if (t) set.add(t);
  } catch (_) { /* jetons du doc principal seulement */ }
  return [...set].filter(Boolean);
}

const ring = (who, text) => N.create({ recipientRole: who.role, recipientId: who.doc._id, type: 'NEW_MESSAGE', title: 'x', body: text, data: { senderName: 'John', preview: text } });
const phones = (k) => ({ fcmTokens: [`${k}-1`, `${k}-2`] });

describe('une personne en règle : rien ne change', () => {
  let c = 0;
  const mail = () => { c += 1; return `cloche676.${c}@example.org`; };
  const cases = {
    'profil seul, confirmé': async () => [await mk('owner', 'A', mail(), phones('a'))],
    'profil seul, jamais confirmé': async () => [await mk('sitter', 'A', mail(), { verified: false, ...phones('a') })],
    'trois profils confirmés': async () => { const e = mail(); return [await mk('owner', 'A', e, phones('a')), await mk('sitter', 'A', e, phones('b')), await mk('walker', 'A', e, phones('c'))]; },
    'reliés par oldId, dont un jamais confirmé': async () => { const e = mail(); const o = await mk('owner', 'A', e, phones('a')); return [o, await mk('sitter', 'A', e, { verified: false, oldId: o.doc._id, ...phones('b') })]; },
    'adresse jamais confirmée nulle part': async () => { const e = mail(); return [await mk('owner', 'A', e, { verified: false, ...phones('a') }), await mk('walker', 'A', e, { verified: false, ...phones('b') })]; },
  };
  for (const [name, make] of Object.entries(cases)) {
    test(name, async () => {
      const list = await make();
      const { personProfiles } = require('../src/utils/notifPerson610');
      const { gatherForTest676 } = require('../src/utils/postPublished1617');
      for (const [i, w] of list.entries()) await ring(w, `avis ${i}`); // eslint-disable-line no-await-in-loop
      for (const w of list) {
        const id = sid(w.doc);
        const now = await personProfiles(id, w.role); // eslint-disable-line no-await-in-loop
        expect(now).toEqual(await profilesBefore(id, w.role)); // eslint-disable-line no-await-in-loop
        expect(now).toHaveLength(list.length);
        expect(await gatherForTest676(w.doc, id)).toEqual(await tokensBefore(w.doc, id)); // eslint-disable-line no-await-in-loop
        const bell = ok(await call('get', '/notifications/my?scope=person&lang=fr', w)); // eslint-disable-line no-await-in-loop
        expect(bell.count).toBe(list.length);
        expect(ok(await call('get', '/notifications/my/unread-count', w))).toMatchObject({ unreadCount: 1, totalUnreadCount: list.length }); // eslint-disable-line no-await-in-loop
      }
      // Lire tout depuis un profil vaut encore pour tous.
      ok(await call('patch', '/notifications/my/read-all?scope=person', list[0]));
      expect(ok(await call('get', '/notifications/my/unread-count', list[list.length - 1])).totalUnreadCount).toBe(0);
    });
  }
});

describe('profil jamais confirmé, créé à part avec l\'adresse d\'une vraie personne', () => {
  const world = async () => {
    n += 1; const e = `vrai676.${n}@example.org`;
    const w = { o: await mk('owner', 'Vrai', e, phones('vrai')), s: await mk('sitter', 'Vrai', e, phones('vraie')), faux: await mk('walker', 'Faux', e, { verified: false, ...phones('faux') }) };
    w.d = await ring(w.o, 'rendez-vous secret'); return w;
  };
  test('il ne lit, ne compte, ne marque lu ni n\'efface la cloche de la vraie personne', async () => {
    const w = await world(); const id = sid(w.d);
    const bell = ok(await call('get', '/notifications/my?scope=person&lang=fr', w.faux));
    expect([bell.count, JSON.stringify(bell).includes('secret')]).toEqual([0, false]);
    expect(ok(await call('get', '/notifications/my/unread-count?scope=person', w.faux))).toMatchObject({ unreadCount: 0, totalUnreadCount: 0 });
    await call('patch', `/notifications/my/${id}/read`, w.faux);
    await call('patch', '/notifications/my/read-batch', w.faux, { ids: [id] });
    await call('patch', '/notifications/my/read-all?scope=person', w.faux);
    expect((await N.findById(id).lean()).readAt).toBeNull();
    await call('delete', `/notifications/my/${id}`, w.faux);
    await call('post', '/notifications/my/delete-batch', w.faux, { ids: [id] });
    await call('delete', '/notifications/my/clear?scope=person', w.faux);
    expect(await N.findById(id).lean()).not.toBeNull();
    // La vraie personne, elle, garde tout, depuis son autre profil.
    expect(JSON.stringify(ok(await call('get', '/notifications/my?scope=person&lang=fr', w.s)))).toContain('secret');
    ok(await call('patch', `/notifications/my/${id}/read`, w.s));
    expect((await N.findById(id).lean()).readAt).not.toBeNull();
  });
  test('coupe-circuit CHAT_VERIFIED_676=off : comme avant', async () => {
    const w = await world(); process.env.CHAT_VERIFIED_676 = 'off';
    expect(ok(await call('get', '/notifications/my?scope=person', w.faux)).count).toBe(1);
  });
  test('« Demande publiée » ne part pas sur son téléphone ; son appareil déconnecté n\'est rangé que chez lui', async () => {
    const w = await world();
    const tokens = await require('../src/utils/postPublished1617').gatherForTest676(w.o.doc, sid(w.o.doc));
    expect(tokens).toEqual(['vrai-1', 'vrai-2', 'vraie-1', 'vraie-2']);
    const Gone = require('../src/models/SignedOutDevice663');
    const leave = async (who, token) => { const r = await call('delete', '/users/fcm-token', who, { token, keepSignedOut663: true }); if (r.status >= 300) throw new Error(`${r.status} ${JSON.stringify(r.body)}`); return (await Gone.findOne({ token }).lean()).ids.sort(); };
    expect(await leave(w.faux, 'faux-1')).toEqual([sid(w.faux.doc)]);
    expect(await leave(w.o, 'vrai-1')).toEqual([sid(w.o.doc), sid(w.s.doc)].sort());
  });
});

describe('fiche publique d\'un propriétaire : identityVerified', () => {
  const see = async (o) => { const x = await mk('sitter', 'Lecteur', `lecteur676.${n += 1}@example.org`); return ok(await call('get', `/users/owners/${sid(o.doc)}/public`, x)).owner; };
  test('même règle que les gardiens : identité vérifiée ou validée à la main ; jamais un simple e-mail confirmé', async () => {
    n += 1; const e = (k) => `id676.${n}.${k}@example.org`;
    const no = await mk('owner', 'Non Dupont', e(1));
    for (const x of [{ kycStatus: 'verified' }, { identityVerification: { status: 'verified' } }]) expect((await see(await mk('owner', 'Oui', e(Object.keys(x)[0]), x))).identityVerified).toBe(true); // eslint-disable-line no-await-in-loop
    for (const x of ['pending_payment', 'pending_verification', 'rejected']) expect((await see(await mk('owner', 'Non', e(x), { kycStatus: x }))).identityVerified).toBe(false); // eslint-disable-line no-await-in-loop
    const card = await see(no);
    expect(card.identityVerified).toBe(false);
    // Un seul champ de plus : ni date, ni document, ni statut détaillé.
    expect(Object.keys(card).sort()).toEqual(['avatar', 'bio', 'city', 'createdAt', 'id', 'identityVerified', 'name', 'pets']);
  });
});
