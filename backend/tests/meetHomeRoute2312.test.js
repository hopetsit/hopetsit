// ZOE (23/12/2026) — RENCONTRE « CHEZ MOI » JOUÉE PAR LES VRAIES ROUTES : application Express complète, base en mémoire,
// deux comptes connectés par jeton (propriétaire + gardien). Aucun appel direct au service. Les corps envoyés sont ceux du
// site (website/src/components/Meet667.tsx, `send`). Complète meetHome2312.test.js (service seul).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'z');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.PRE_MEET_667 = 'on';
process.env.READ_LIMIT_657_MAX = '100000';
delete process.env.MEET_HOME_2312;

const mockSent = []; const mockLive = [];
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async () => ({ messageId: 'capté' })) }));
jest.mock('../src/services/notificationSender', () => ({
  ...jest.requireActual('../src/services/notificationSender'),
  sendNotification: jest.fn(async (p) => { mockSent.push(p); return { bell: true }; }),
  resolveRecipientLocale: jest.fn(async () => 'fr'),
}));
jest.mock('../src/sockets/emitter', () => ({ ...jest.requireActual('../src/sockets/emitter'), emitChatMessage: jest.fn((c, e, p) => mockLive.push([e, p])) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);

const DAY = 86400000;
const ADDR = '12 rue Jean Robert, 75018 Paris';
const SECRET = 'Jean Robert'; // ne doit apparaître nulle part avant l'accord des deux
const CHEZ = 'Chez Max'; const OUVERT = `${CHEZ} · ${ADDR}`;
let mongo; let app; let n = 0;
const db = () => mongoose.connection.db;
const dayIn = (d) => new Date(Date.now() + d * DAY).toISOString().slice(0, 10);
const home = (o = {}) => ({ day: dayIn(3), time: '18:00', durationMin: 30, placeKind: 'home', homeAddress: ADDR, ...o });
const park = (o = {}) => ({ day: dayIn(3), time: '18:00', durationMin: 30, placeLabel: 'Parc à chiens', lat: 48.89, lng: 2.34, ...o });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  // Un seul serveur, sur 127.0.0.1 : aucun autre programme du Mac ne peut répondre à sa place (voir zoe657Serveur.test.js).
  app = await new Promise((yes, ko) => { const s = require('http').createServer(require('../src/app')).listen(0, '127.0.0.1', () => yes(s)); s.once('error', ko); });
}, 120000);
afterAll(async () => { if (app) await new Promise((r) => { app.close(r); app.closeAllConnections(); }); await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { mockSent.length = 0; mockLive.length = 0; });
afterEach(() => { delete process.env.MEET_HOME_2312; });

const as = (id, role) => {
  const auth = `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
  return {
    get: (p) => request(app).get(`/api/v1/pre-meet667${p}`).set('Authorization', auth),
    post: (p, body = {}) => request(app).post(`/api/v1/pre-meet667${p}`).set('Authorization', auth).send(body),
  };
};
/** Le cas du 22/12 : un propriétaire de Paris, une gardienne, une demande ouverte, une candidature, un fil. */
async function world() {
  n += 1;
  const ins = async (c, d) => (await db().collection(c).insertOne({ createdAt: new Date(), updatedAt: new Date(), ...d })).insertedId;
  const loc = { type: 'Point', coordinates: [2.34, 48.89], city: 'Paris', lat: 48.89, lng: 2.34 };
  const person = (name, k) => ({ name, email: `${k}${n}@meethome.test`, status: 'active', verified: true, country: 'FR', currency: 'EUR', location: loc });
  const ownerId = await ins('owners', person('Max Dupont', 'o')); const sitterId = await ins('sitters', person('Déborah Martin', 's'));
  const petId = await ins('pets', { petName: 'Minou', category: 'cat', ownerId });
  const conv = await ins('conversations', { ownerId, sitterId, walkerId: null, ownerUnreadCount: 0, sitterUnreadCount: 0, clearedFor: [], mergedInto: null });
  const start = new Date(Date.now() + 20 * DAY);
  const postId = await ins('posts', { ownerId, postType: 'request', status: 'open', petIds: [petId], serviceTypes: ['pet_sitting'], startDate: start, endDate: new Date(+start + 3 * DAY), location: loc });
  await ins('applications', { ownerId, sitterId, postId, petIds: [petId], status: 'pending', archivedAt: null, pricing: { totalPrice: 48, netPayout: 40, basePrice: 40, commission: 8, commissionRate: 0.2, currency: 'EUR' } });
  const c = String(conv);
  return { c, owner: as(ownerId, 'owner'), sitter: as(sitterId, 'sitter'), url: `/conversation/${c}` };
}
const ok = (r) => { expect({ status: r.status, code: r.body.code }).toEqual({ status: 200, code: undefined }); return r.body; };
const refused = (r, code) => expect({ status: r.status, code: r.body.code }).toEqual({ status: 400, code });
const card = async (w) => { const l = await db().collection('messages').find({ conversationId: new mongoose.Types.ObjectId(w.c) }).toArray(); expect(l).toHaveLength(1); return l[0]; };
const conv = (w) => db().collection('conversations').findOne({ _id: new mongoose.Types.ObjectId(w.c) });
const read = async (w, who) => ok(await w[who].get(w.url)).meet;
const mine = async (w, who) => ok(await w[who].get('/mine')).items;
/** Rien de ce que le gardien peut recevoir ne porte l'adresse : vue, « mes rencontres », carte, aperçu du fil, temps réel, notification. */
async function hiddenFromSitter(w) {
  const r = await w.sitter.get(w.url); ok(r);
  const all = { vue: r.text, mine: await mine(w, 'sitter'), carte: await card(w), fil: await conv(w), direct: mockLive, notif: mockSent };
  for (const [k, v] of Object.entries(all)) expect([k, (typeof v === 'string' ? v : JSON.stringify(v)).includes(SECRET)]).toEqual([k, false]);
  expect(r.body.meet.homeAddress).toBe('');
  return r.body.meet;
}

test('sans jeton : 401 ; un tiers connecté : 403, sans adresse', async () => {
  const w = await world(); ok(await w.owner.post(w.url, home()));
  expect((await request(app).get(`/api/v1/pre-meet667${w.url}`)).status).toBe(401);
  const r = await (await world()).sitter.get(w.url);
  expect(r.status).toBe(403); expect(r.text).not.toContain(SECRET);
});

test('1 — le propriétaire propose « chez moi » : il lit son adresse, le gardien lit « Chez Max » et rien d\'autre', async () => {
  const w = await world();
  const { meet } = ok(await w.owner.post(w.url, home()));
  expect(meet).toMatchObject({ side: 'owner', status: 'PENDING', turn: 'provider', placeKind: 'home', placeLabel: CHEZ, homeAddress: ADDR, lat: null, lng: null });
  expect(await read(w, 'owner')).toMatchObject({ homeAddress: ADDR, placeLabel: CHEZ });
  expect(await hiddenFromSitter(w)).toMatchObject({ side: 'provider', placeKind: 'home', placeLabel: CHEZ, lat: null, lng: null, can: { accept: true, reschedule: true } });
  expect((await card(w)).body).toContain(CHEZ);
  expect(mockSent.map((x) => x.type)).toEqual(['pre_meet_proposed']);
});

test('2 et 3 — le gardien accepte : adresse des deux côtés et dans la carte ; le propriétaire annule : elle disparaît partout', async () => {
  const w = await world();
  const { meet: { id } } = ok(await w.owner.post(w.url, home()));
  expect(ok(await w.sitter.post(`/${id}/accept`)).meet).toMatchObject({ status: 'ACCEPTED', homeAddress: ADDR, placeLabel: OUVERT });
  for (const who of ['owner', 'sitter']) {
    expect(await read(w, who)).toMatchObject({ status: 'ACCEPTED', homeAddress: ADDR, placeLabel: OUVERT }); // eslint-disable-line no-await-in-loop
    const l = await mine(w, who); // eslint-disable-line no-await-in-loop
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ id, status: 'ACCEPTED', side: who === 'owner' ? 'owner' : 'provider', homeAddress: ADDR, placeLabel: OUVERT });
  }
  const c = await card(w);
  expect(c.metadata).toMatchObject({ status: 'ACCEPTED', placeKind: 'home', placeLabel: OUVERT }); expect(c.body).toContain(ADDR);
  expect(JSON.stringify(mockSent)).not.toContain(SECRET); // jamais dans une notification, même acceptée

  mockLive.length = 0; // les envois en direct d'avant l'annulation portaient l'adresse, à raison
  ok(await w.owner.post(`/${id}/cancel`));
  expect(await hiddenFromSitter(w)).toMatchObject({ status: 'CANCELLED', placeLabel: CHEZ });
  expect((await card(w)).metadata.placeLabel).toBe(CHEZ);
  for (const who of ['owner', 'sitter']) expect(await mine(w, who)).toEqual([]); // eslint-disable-line no-await-in-loop
});

test('4 — un gardien ne choisit jamais le domicile ; un propriétaire sans adresse est refusé ; rien n\'est créé', async () => {
  const w = await world();
  refused(await w.sitter.post(w.url, home()), 'MEET_PLACE_REQUIRED');
  for (const homeAddress of [undefined, '', '   ', '12']) refused(await w.owner.post(w.url, home({ homeAddress })), 'MEET_ADDRESS_REQUIRED'); // eslint-disable-line no-await-in-loop
  expect(await read(w, 'owner')).toBeNull();
  const { meet: { id } } = ok(await w.owner.post(w.url, park()));
  refused(await w.sitter.post(`/${id}/reschedule`, home()), 'MEET_PLACE_REQUIRED');
  expect(await read(w, 'sitter')).toMatchObject({ status: 'PENDING', placeKind: '', placeLabel: 'Parc à chiens' });
});

test('5 — le cas du 22/12 : la gardienne propose le parc, le propriétaire répond « chez moi », elle accepte', async () => {
  const w = await world();
  const { meet: { id } } = ok(await w.sitter.post(w.url, park()));
  expect(ok(await w.owner.post(`/${id}/reschedule`, home({ time: '19:00' }))).meet).toMatchObject({ status: 'RESCHEDULE_PROPOSED', turn: 'provider', placeKind: 'home', placeLabel: CHEZ, homeAddress: ADDR, lat: null, lng: null });
  const seen = await hiddenFromSitter(w);
  expect(seen).toMatchObject({ placeLabel: CHEZ, can: { accept: true } });
  expect(seen.history.map((h) => [h.placeLabel, h.by])).toEqual([['Parc à chiens', 'provider'], [CHEZ, 'owner']]);
  expect(ok(await w.sitter.post(`/${id}/accept`)).meet).toMatchObject({ status: 'ACCEPTED', homeAddress: ADDR, placeLabel: OUVERT });
  expect((await card(w)).metadata.placeLabel).toBe(OUVERT);
});

test('6 — le gardien ne déplace que l\'heure, en renvoyant le lieu affiché (avant ou après l\'accord) : toujours « chez moi »', async () => {
  for (const accepted of [false, true]) {
    /* eslint-disable no-await-in-loop */
    const w = await world();
    const { meet: { id } } = ok(await w.owner.post(w.url, home()));
    if (accepted) ok(await w.sitter.post(`/${id}/accept`));
    const shown = (await read(w, 'sitter')).placeLabel;
    expect(shown).toBe(accepted ? OUVERT : CHEZ);
    mockLive.length = 0;
    const r = ok(await w.sitter.post(`/${id}/reschedule`, { day: dayIn(4), time: '10:30', durationMin: 30, placeLabel: shown, lat: null, lng: null }));
    expect(r.meet).toMatchObject({ status: 'RESCHEDULE_PROPOSED', turn: 'owner', placeKind: 'home', placeLabel: CHEZ, homeAddress: '' });
    await hiddenFromSitter(w); // l'adresse se recache tant que le propriétaire n'a pas redit oui
    expect(await read(w, 'owner')).toMatchObject({ homeAddress: ADDR, can: { accept: true } });
    ok(await w.owner.post(`/${id}/accept`));
    expect(await read(w, 'sitter')).toMatchObject({ status: 'ACCEPTED', homeAddress: ADDR, placeLabel: OUVERT });
    /* eslint-enable no-await-in-loop */
  }
});

test('7 — MEET_HOME_2312=off : « chez moi » refusé (proposer et déplacer), lieu public accepté comme avant', async () => {
  process.env.MEET_HOME_2312 = 'off';
  const w = await world();
  refused(await w.owner.post(w.url, home()), 'MEET_PLACE_REQUIRED');
  const { meet } = ok(await w.owner.post(w.url, park()));
  expect(meet).toMatchObject({ status: 'PENDING', placeKind: '', placeLabel: 'Parc à chiens', homeAddress: '', lat: 48.89 });
  refused(await w.owner.post(`/${meet.id}/reschedule`, home()), 'MEET_PLACE_REQUIRED');
  expect(ok(await w.sitter.post(`/${meet.id}/accept`)).meet).toMatchObject({ status: 'ACCEPTED', placeLabel: 'Parc à chiens' });
});
