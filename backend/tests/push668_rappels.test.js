// 668 (ZOE, lot C) — RAPPELS autour d'une demande (candidats, expiration, paiement, « regardé ta proposition ») avec une
// horloge simulée : dates envoyées par l'app (instants réels), Paris, Dallas, Seattle, Séoul. Vrais services, vrai envoi.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mockPushes = []; const mockMails = [];
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitChatMessage: jest.fn(), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => { mockPushes.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }) }),
}));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async (to, s) => { mockMails.push([to, s]); return {}; }) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);
const MIN = 60000; const HOUR = 60 * MIN; const DAY = 24 * HOUR;
const PLACES = {
  paris: { tz: 'Europe/Paris', lat: 48.8566, lng: 2.3522, country: 'FR', lang: 'fr', cur: 'EUR' },
  dallas: { tz: 'America/Chicago', lat: 32.7767, lng: -96.797, country: 'US', lang: 'en', cur: 'USD' },
  seattle: { tz: 'America/Los_Angeles', lat: 47.6062, lng: -122.3321, country: 'US', lang: 'en', cur: 'USD' },
  seoul: { tz: 'Asia/Seoul', lat: 37.5665, lng: 126.978, country: 'KR', lang: 'ko', cur: 'KRW' },
};
let mongo; let n = 0; let r615; let r617; let pay; let viewed;
const C = (m) => require(`../src/models/${m}`);
const ins = async (m, d) => (await C(m).collection.insertOne({ createdAt: new Date(), updatedAt: new Date(), ...d })).insertedId;
const wall = (day, hm, tz) => r615.wallToInstant(new Date(`${day}T${hm}:00Z`), tz);
const hourOf = (d, tz) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(d));
const NAMES = ['Owner', 'Sitter', 'Walker', 'Booking', 'Pet', 'Conversation', 'Message', 'Notification', 'Application', 'Post', 'ApplicationReminder615', 'ApplicationReminder617', 'CandidatesView2610', 'OwnerViewedNudge2411', 'Block', 'RequestAlert612'];
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  NAMES.forEach(C); for (const m of ['ApplicationReminder615', 'ApplicationReminder617', 'OwnerViewedNudge2411', 'RequestAlert612']) await C(m).init(); // eslint-disable-line no-await-in-loop
  r615 = require('../src/services/applicationReminder615'); r617 = require('../src/services/applicationReminder617');
  pay = require('../src/services/paymentReminder2910'); viewed = require('../src/services/ownerViewedNudge2411');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { mockPushes.length = 0; mockMails.length = 0; await Promise.all(NAMES.map((m) => C(m).collection.deleteMany({}))); });

/** Une balade demandée par l'app (instants réels, dayOnly false) avec une candidature en attente. */
async function world(place, { day = '2026-12-22', time = '19:00', appliedAt, geo = true } = {}) {
  const p = PLACES[place]; n += 1;
  const loc = { location: { type: 'Point', coordinates: [p.lng, p.lat], lat: p.lat, lng: p.lng, city: place } };
  const dev = (t) => ({ status: 'active', country: p.country, appLocale: p.lang, fcmTokens: [t], fcmDevices: [{ token: t, platform: 'ios', appBuild: 667 }], ...(geo ? loc : {}) });
  const ownerId = await ins('Owner', { name: 'Camille Durand', email: `ro${n}@example.test`, ...dev(`P${n}`) });
  const walkerId = await ins('Walker', { name: 'Inès Martin', email: `rp${n}@example.test`, ...dev(`G${n}`) });
  const start = wall(day, time, p.tz);
  const postId = await ins('Post', { ownerId, postType: 'request', status: 'open', hidden: false, serviceTypes: ['dog_walking'], startDate: start, endDate: new Date(+start + HOUR), startDay: day, endDay: day, dayOnly: false, reservedBy: { bookingId: null }, createdAt: new Date(+appliedAt - HOUR), ...(geo ? loc : {}) });
  const applicationId = await ins('Application', { ownerId, walkerId, postId, status: 'pending', createdAt: appliedAt, updatedAt: appliedAt });
  return { p, tz: p.tz, ownerId, walkerId, postId, applicationId, start };
}
const text = () => mockPushes.map((m) => `${m.notification.title} | ${m.notification.body}`.replace(/\s/g, ' '));

test('rappel « tu as 1 candidat » : 2 h après, une fois, ouvre la candidature, rien la nuit (Séoul compris)', async () => {
  for (const place of ['paris', 'dallas', 'seoul']) {
    const w = await world(place, { appliedAt: wall('2026-12-21', '21:00', PLACES[place].tz) }); // eslint-disable-line no-await-in-loop
    for (let t = +wall('2026-12-21', '21:00', w.tz); t < +w.start; t += 10 * MIN) { // eslint-disable-line no-await-in-loop
      const before = mockPushes.length; await r615.runApplicationReminders({ now: new Date(t) }); // eslint-disable-line no-await-in-loop
      if (mockPushes.length > before) { const h = hourOf(new Date(t), w.tz); expect(h >= 8 && h < 22).toBe(true); }
    }
    expect(mockPushes).toHaveLength(2); // r1 au matin, r2 deux heures avant
    expect(mockPushes[0].data.route).toBe(`/application/${w.applicationId}`);
    expect(mockMails).toEqual([]);
    mockPushes.length = 0; await C('Application').collection.deleteMany({}); // eslint-disable-line no-await-in-loop
  }
});

test('gardien sans réponse depuis 24 h : une fois, à l\'heure de SA ville, ouvre la demande', async () => {
  const w = await world('dallas', { day: '2026-12-30', appliedAt: wall('2026-12-20', '23:00', 'America/Chicago') });
  const at = async (d, h) => { const b = mockPushes.length; await r617.runReminders617({ now: wall(d, h, w.tz) }); return mockPushes.length - b; };
  expect(await at('2026-12-21', '23:30')).toBe(0); expect(await at('2026-12-22', '07:50')).toBe(0);
  expect(await at('2026-12-22', '08:10')).toBe(1); expect(await at('2026-12-22', '08:20')).toBe(0);
  expect(mockPushes[0].tokens[0]).toMatch(/^G/); expect(mockPushes[0].data.postId).toBe(String(w.postId));
});

// À TRANCHER par Daniel : l'alerte « nouvelle demande » part tout de suite, même la nuit (aucune heure calme dans
// postController.notifyNearbyProviders). Ce test fige le comportement d'aujourd'hui.
test('nouvelle demande publiée à 3 h du matin à Paris : les promeneurs proches sont prévenus à 3 h, une fois', async () => {
  const at = wall('2026-12-22', '03:00', 'Europe/Paris');
  const w = await world('paris', { day: '2026-12-23', appliedAt: at });
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'] }); jest.setSystemTime(at);
  const post = await C('Post').findById(w.postId).lean(); const owner = await C('Owner').findById(w.ownerId).lean();
  const go = () => new Promise((resolve) => { require('../src/controllers/postController').notifyNearbyProviders({ newPost: post, postPayload: { location: { lat: w.p.lat, lng: w.p.lng, city: 'Paris' } }, normalizedServices: ['dog_walking'], owner, ownerId: String(w.ownerId), opts: { onDone: resolve } }); });
  await go(); await go(); jest.useRealTimers();
  const mine = mockPushes.filter((m) => m.data.type === 'new_request_nearby');
  expect(mine).toHaveLength(1);
  expect(mine[0].notification.body).toContain('Demain à 19 h'); expect(mine[0].data.route).toBe(`/post/${w.postId}`);
});

// ─────────────── défauts constatés le 18/12 puis corrigés (échouaient avant la correction) ───────────────
test('rappel candidats : l\'heure écrite est celle du lieu (balade à 19 h à Paris)', async () => {
  const w = await world('paris', { appliedAt: wall('2026-12-22', '09:00', 'Europe/Paris') });
  await r615.runApplicationReminders({ now: wall('2026-12-22', '11:05', w.tz) });
  expect(text()).toEqual([expect.stringContaining('ta balade de 19 h')]);
});
test('rappel candidats : l\'heure écrite est celle du lieu (balade à 7 pm à Dallas)', async () => {
  const w = await world('dallas', { appliedAt: wall('2026-12-22', '09:00', 'America/Chicago') });
  await r615.runApplicationReminders({ now: wall('2026-12-22', '11:05', w.tz) });
  expect(text()).toEqual([expect.stringContaining('7:00 PM')]);
});

test('demande publiée pour le soir même : pas de « Ta demande expire dans 2 jours » dix minutes après le 1er candidat', async () => {
  const w = await world('paris', { appliedAt: wall('2026-12-22', '09:00', 'Europe/Paris') });
  await r617.runReminders617({ now: wall('2026-12-22', '09:10', w.tz) });
  expect(text()).toEqual([]);
});

async function unpaid(place, chosenAt) {
  const p = PLACES[place]; n += 1;
  const ownerId = await ins('Owner', { name: 'Camille', email: `pay${n}@example.test`, status: 'active', country: p.country, appLocale: p.lang, fcmTokens: [`P${n}`], location: { type: 'Point', coordinates: [p.lng, p.lat] } });
  await ins('Booking', { ownerId, walkerId: new mongoose.Types.ObjectId(), petIds: [], date: 'x', timeSlot: '17:00', startDate: new Date(+chosenAt + 10 * DAY).toISOString(), status: 'agreed', paymentStatus: 'pending', agreedAt: chosenAt, createdAt: chosenAt, pricing: { totalPrice: 12, currency: p.cur } });
  return { ownerId, tz: p.tz };
}
test('relance de paiement à Paris : +1 h, +24 h, deux au plus, de jour, ouvre le paiement', async () => {
  const w = await unpaid('paris', wall('2026-12-21', '20:30', 'Europe/Paris')); const hours = [];
  for (let t = +wall('2026-12-21', '20:30', w.tz); t < +wall('2026-12-25', '12:00', w.tz); t += 30 * MIN) { // eslint-disable-line no-await-in-loop
    const b = mockPushes.length; await pay.runPaymentReminders({ now: new Date(t) }); if (mockPushes.length > b) hours.push(hourOf(new Date(t), w.tz)); // eslint-disable-line no-await-in-loop
  }
  expect(hours).toEqual([9, 9]); expect(mockPushes[0].data.route).toMatch(/^\/pay\?bookingId=/);
});
for (const place of ['seoul', 'seattle']) {
  test(`relance de paiement : jamais la nuit à l'heure du propriétaire (${place})`, async () => { // eslint-disable-line no-loop-func
    const w = await unpaid(place, wall('2026-12-21', '22:00', PLACES[place].tz)); const hours = [];
    for (let t = +wall('2026-12-21', '22:00', w.tz); t < +wall('2026-12-24', '12:00', w.tz); t += 30 * MIN) { // eslint-disable-line no-await-in-loop
      const b = mockPushes.length; await pay.runPaymentReminders({ now: new Date(t) }); if (mockPushes.length > b) hours.push(hourOf(new Date(t), w.tz)); // eslint-disable-line no-await-in-loop
    }
    expect(hours.filter((h) => h >= 22 || h < 8)).toEqual([]);
  });
}

test('« X a regardé ta proposition » : jamais la nuit à l\'heure du gardien (Dallas)', async () => {
  const w = await world('dallas', { day: '2026-12-30', appliedAt: wall('2026-12-20', '12:00', 'America/Chicago') });
  const seen = wall('2026-12-22', '01:30', w.tz); // 8 h 30 à Paris
  await ins('CandidatesView2610', { postId: String(w.postId), ownerId: String(w.ownerId), at: seen, origin: 'app' });
  const r = await viewed.runOnce({ now: +seen + 25 * MIN });
  expect(r.sent).toBe(0);
});

// ─────────────── non-régression des corrections ───────────────
test('rappel candidats : même heure juste le jour du changement d\'heure et à Séoul ; minuit passé en UTC, le jour reste celui du lieu', async () => {
  const a = await world('paris', { day: '2027-03-28', time: '19:00', appliedAt: wall('2027-03-28', '09:00', 'Europe/Paris') });
  await r615.runApplicationReminders({ now: wall('2027-03-28', '11:05', a.tz) });
  expect(text()).toEqual([expect.stringContaining('ta balade de 19 h')]);
  mockPushes.length = 0; await C('Application').collection.deleteMany({});
  const b = await world('dallas', { day: '2026-12-24', time: '19:00', appliedAt: wall('2026-12-22', '09:00', 'America/Chicago') });
  await r615.runApplicationReminders({ now: wall('2026-12-22', '11:05', b.tz) });
  expect(text()).toEqual([expect.stringContaining('December 24 at 7:00 PM')]);
  mockPushes.length = 0; await C('Application').collection.deleteMany({});
  const c = await world('seoul', { time: '19:00', appliedAt: wall('2026-12-22', '09:00', 'Asia/Seoul') });
  await r615.runApplicationReminders({ now: wall('2026-12-22', '11:05', c.tz) });
  expect(text()).toEqual([expect.stringContaining('7:00')]); expect(text()[0]).toMatch(/오후|PM/);
});

test('« Ta demande expire dans 2 jours » : une fois, entre 48 h et 24 h avant, jamais dans les 2 h du 1er candidat, deux serveurs', async () => {
  const w = await world('paris', { day: '2026-12-24', time: '19:00', appliedAt: wall('2026-12-22', '19:30', 'Europe/Paris') });
  const at = async (d, h) => { const b = mockPushes.length; const now = wall(d, h, w.tz); await Promise.all([r617.runReminders617({ now }), r617.runReminders617({ now })]); return mockPushes.slice(b).map((m) => m.notification.title); };
  expect(await at('2026-12-22', '20:40')).toEqual([]); expect(await at('2026-12-22', '21:35')).toEqual(['Ta demande expire dans 2 jours']);
  expect(await at('2026-12-22', '21:45')).toEqual([]);
  mockPushes.length = 0; await C('Application').collection.deleteMany({});
  const v = await world('paris', { day: '2026-12-24', time: '19:00', appliedAt: wall('2026-12-23', '09:00', 'Europe/Paris') });
  await r617.runReminders617({ now: wall('2026-12-23', '20:30', v.tz) }); expect(text()).toEqual([]); // 23 h 30 avant : trop tard
});

test('relance de paiement : sans position, le pays puis la devise ; le suivi de l\'admin annonce la même nuit que l\'envoi', () => {
  expect(pay.ownerZone668({ country: 'KR' }, 'KRW')).toBe('Asia/Seoul'); expect(pay.ownerZone668({ location: { coordinates: [-122.33, 47.6] } }, 'USD')).toBe('America/Los_Angeles');
  expect(pay.ownerZone668({ location: { coordinates: [0, 0] } }, 'USD')).toBe('USD'); expect(pay.ownerZone668(null, 'EUR')).toBe('EUR');
  const { buildSuivi } = require('../src/services/suivi1712'); const chosen = new Date('2026-12-21T12:00:00Z'); // 21 h à Séoul
  const r = buildSuivi([{ _id: 'a', status: 'agreed', paymentStatus: 'pending', agreedAt: chosen, pricing: { currency: 'KRW' }, ownerId: { location: { coordinates: [126.978, 37.5665] } } }], { now: +chosen });
  expect(JSON.stringify(r.to_pay[0])).toContain('"night":true');
});

test('« X a regardé ta proposition » : retenu la nuit, envoyé à 8 h chez le gardien, une seule fois', async () => {
  const w = await world('dallas', { day: '2026-12-30', appliedAt: wall('2026-12-20', '12:00', 'America/Chicago') });
  await ins('CandidatesView2610', { postId: String(w.postId), ownerId: String(w.ownerId), at: wall('2026-12-22', '01:30', w.tz), origin: 'app' });
  const hours = [];
  for (let t = +wall('2026-12-22', '01:50', w.tz); t < +wall('2026-12-22', '12:00', w.tz); t += 10 * MIN) { const r = await viewed.runOnce({ now: t }); if (r.sent) hours.push(hourOf(new Date(t), w.tz)); } // eslint-disable-line no-await-in-loop
  expect(hours).toEqual([8]);
});
