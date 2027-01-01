// 01/01/2027 (ZOE, contrôle P1 du build 676) — RENCONTRE « CHEZ MOI » : l'adresse ET sa position ne sortent nulle part avant l'accord des
// deux, ni après une annulation ou un changement de créneau ; itinéraire gratuit au seul participant, acceptée, pas finie, à 80 m ; jamais
// de réseau ; jamais au journal.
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
const SECRET = 'Marqueur'; const ADDR = '12 rue Marqueur, apt 7, 75018 Paris, code 4589'; const LAT = 48.88991; const LNG = 2.34227;
const NET = []; const LOG = []; let R; let n = 0; let vrai;
beforeAll(async () => {
  process.env.PRE_MEET_667 = 'on'; await bank.start(); R = require('../src/utils/meetRoute667');
  const logger = require('../src/utils/logger'); for (const k of ['info', 'warn', 'error', 'debug']) if (typeof logger[k] === 'function') jest.spyOn(logger, k).mockImplementation((...a) => { LOG.push(a.map((x) => (x instanceof Error ? x.stack : (typeof x === 'string' ? x : (x && x.res ? '' : require('util').inspect(x, { depth: 2 }))))).join(' ')); });
  vrai = global.fetch; global.fetch = async (u) => { NET.push(String(u)); throw new Error('réseau interdit'); };
}, 180000);
afterAll(() => { global.fetch = vrai; });
beforeEach(() => { LOG.length = 0; NET.length = 0; R._test676.reset(); R._test676.setFetch(async (u) => { NET.push(`GEO ${decodeURIComponent(u)}`); return [{ lat: String(LAT), lon: String(LNG), address: { road: 'rue' } }]; }); });
const day = (k) => new Date(Date.now() + k * 86400000).toISOString().slice(0, 10);
const home = (o = {}) => ({ day: day(3), time: '18:00', durationMin: 30, placeKind: 'home', homeAddress: ADDR, ...o });
async function world() {
  n += 1; const loc = { type: 'Point', coordinates: [2.34, 48.89], city: 'Paris' };
  const o = await mk('owner', 'Max Dupont', `zmo${n}@example.org`, { location: loc }); const s = await mk('sitter', 'Déborah Martin', `zms${n}@example.org`, { location: loc }); const x = await mk('sitter', 'Xavier Noir', `zmx${n}@example.org`);
  const faux = await mk('walker', 'Faux Profil', `zmo${n}@example.org`, { verified: false });
  const ins = async (M, d) => (await M.collection.insertOne({ createdAt: new Date(), updatedAt: new Date(), ...d })).insertedId;
  const C = require('../src/models/Conversation'); const pet = await ins(B.M.Pet, { ownerId: o.doc._id, petName: 'Minou', petType: 'cat' });
  const post = await ins(B.M.Post, { ownerId: o.doc._id, postType: 'request', status: 'open', petIds: [pet], serviceTypes: ['pet_sitting'], startDate: new Date(Date.now() + 20 * 86400000), endDate: new Date(Date.now() + 23 * 86400000), location: loc });
  const ap = await ins(B.M.Application, { ownerId: o.doc._id, sitterId: s.doc._id, walkerId: null, postId: post, petIds: [pet], status: 'pending', archivedAt: null, pricing: { totalPrice: 48, currency: 'EUR' } });
  const c = await C.create({ ownerId: o.doc._id, sitterId: s.doc._id }); return { o, s, x, faux, c: sid(c), post: sid(post), ap: sid(ap) };
}
/** Tout ce que cette personne peut lire (17 lectures). */
const reads = async (who, w) => { const out = []; for (const u of [`/pre-meet667/conversation/${w.c}`, '/pre-meet667/mine', '/conversations/list', '/conversations/list?par=personne', `/conversations/${w.c}/messages`, `/conversations/${w.c}/messages?par=personne`, `/conversations/${w.c}/context0812`, `/conversations/${w.c}/context0812?par=personne`, '/notifications/my?scope=person&lang=fr', '/notifications/my', `/posts/by-id/${w.post}`, '/applications/my', '/home663/unread', '/bookings/my', `/users/owners/${sid(w.o.doc)}/public`]) out.push((await call('get', u, who)).text || ''); return out.join('\n'); };
const leak = (t) => [t.includes(SECRET), /homeLat676|homeLng676/.test(t), t.includes('48.8899'), t.includes('2.3422')];
const NOTHING = [false, false, false, false];
const way = (who, lat = LAT, lng = LNG) => call('get', `/pawspots/directions?fromLat=48.85&fromLng=2.35&toLat=${lat}&toLng=${lng}`, who);

test('proposée, puis acceptée, changée d\'heure par chacun, annulée : le gardien ne lit l\'adresse et la position QUE pendant l\'accord', async () => {
  process.env.CHAT_PERSONNE_676 = 'on'; const w = await world(); const live = require('../src/sockets/emitter').emitChatMessage;
  const id = ok(await call('post', `/pre-meet667/conversation/${w.c}`, w.o, home())).meet.id;
  const act = async (who, a, b) => ok(await call('post', `/pre-meet667/${id}/${a}`, who, b)); const seen = [];
  const look = async (etape) => seen.push([etape, leak(await reads(w.s, w))]);
  await look('proposée'); expect(leak(JSON.stringify(live.mock.calls.map((c) => c.slice(1))))).toEqual(NOTHING); expect(NET).toEqual([]);
  await act(w.s, 'accept'); await look('acceptée');
  live.mockClear(); await act(w.s, 'reschedule', { day: day(4), time: '10:00' }); await look('changée par le gardien'); expect(leak(JSON.stringify(live.mock.calls.map((c) => c.slice(1))))).toEqual(NOTHING);
  await act(w.o, 'accept'); await look('réacceptée');
  live.mockClear(); const r = await act(w.o, 'reschedule', { day: day(5), time: '11:00' }); await look('changée par le propriétaire'); expect(leak(JSON.stringify(live.mock.calls.map((c) => c.slice(1))))).toEqual(NOTHING); expect(r.meet.homeAddress).toBe(ADDR);
  expect(leak(JSON.stringify(r))[1]).toBe(false); // pas de position non plus tant que rien n'est accepté
  await act(w.s, 'accept'); live.mockClear(); await act(w.o, 'cancel'); await look('annulée'); expect(leak(JSON.stringify(live.mock.calls.map((c) => c.slice(1))))).toEqual(NOTHING);
  const YES = [true, true, true, true];
  expect(seen).toEqual([['proposée', NOTHING], ['acceptée', YES], ['changée par le gardien', NOTHING], ['réacceptée', YES], ['changée par le propriétaire', NOTHING], ['annulée', NOTHING]]);
  delete process.env.CHAT_PERSONNE_676;
});

test('pendant l\'accord : un étranger et un profil jamais confirmé de la même adresse ne lisent rien', async () => {
  const w = await world(); const id = ok(await call('post', `/pre-meet667/conversation/${w.c}`, w.o, home())).meet.id; ok(await call('post', `/pre-meet667/${id}/accept`, w.s)); await reads(w.s, w);
  expect(leak(await reads(w.x, w))).toEqual(NOTHING); expect(leak(await reads(w.faux, w))).toEqual(NOTHING);
  for (const who of [w.x, w.faux]) for (const a of ['accept', 'cancel', 'reschedule', 'outcome']) expect((await call('post', `/pre-meet667/${id}/${a}`, who, { day: day(4), time: '10:00', outcome: 'stop' })).status).toBe(403);
});

test('itinéraire : participant seulement, acceptée, pas finie, à 80 m ; jamais de réseau réel, rien au journal, adresse envoyée sans appartement ni code', async () => {
  const w = await world(); const id = ok(await call('post', `/pre-meet667/conversation/${w.c}`, w.o, home())).meet.id; const M = require('../src/models/PreMeet667');
  const st = async (who, ...a) => { const r = await way(who, ...a); return r.status === 402 ? 402 : 'ouvert'; };
  expect([await st(w.s), await st(w.o)]).toEqual([402, 402]); // proposée seulement
  ok(await call('post', `/pre-meet667/${id}/accept`, w.s));
  expect([await st(w.s), await st(w.o), await st(w.x)]).toEqual(['ouvert', 'ouvert', 402]);
  expect([await st(w.s, LAT + 0.0006), await st(w.s, LAT + 0.0009), await st(w.s, 48.85, 2.35)]).toEqual(['ouvert', 402, 402]); // 67 m, 100 m, ailleurs
  const keep = (await M.findById(id).lean()).startAt;
  await M.updateOne({ _id: id }, { $set: { startAt: new Date(Date.now() - 31 * 60000) } }); expect(await st(w.s)).toBe(402); // finie depuis 1 min
  await M.updateOne({ _id: id }, { $set: { startAt: new Date(Date.now() - 20 * 60000) } }); expect(await st(w.s)).toBe('ouvert'); // en cours
  await M.updateOne({ _id: id }, { $set: { startAt: keep } }); ok(await call('post', `/pre-meet667/${id}/cancel`, w.o)); expect(await st(w.s)).toBe(402);
  const geo = NET.filter((u) => u.startsWith('GEO')); expect(geo).toHaveLength(1); expect(geo[0]).not.toMatch(/apt|4589/); expect(geo[0]).toContain('Marqueur');
  expect(NET.filter((u) => /nominatim/.test(u) && !u.startsWith('GEO'))).toEqual([]);
  expect(LOG.filter((l) => /Marqueur|48\.8899|4589/.test(l))).toEqual([]);
});

test('adresse introuvable, recherche en panne : la rencontre se lit, aucune position, aucun itinéraire offert, pas d\'erreur', async () => {
  for (const f of [async () => [], async () => { throw new Error('panne'); }, async () => [{ lat: 'x', lon: 'y', address: { road: 'r' } }], async () => [{ lat: '48.85', lon: '2.35', address: { city: 'Paris' } }]]) {
    R._test676.reset(); R._test676.setFetch(f); const w = await world();
    const id = ok(await call('post', `/pre-meet667/conversation/${w.c}`, w.o, home())).meet.id; ok(await call('post', `/pre-meet667/${id}/accept`, w.s));
    const m = ok(await call('get', `/pre-meet667/conversation/${w.c}`, w.s)).meet; expect([m.homeAddress, 'homeLat676' in m]).toEqual([ADDR, false]); expect((await way(w.s, 48.85, 2.35)).status).toBe(402);
  }
});
