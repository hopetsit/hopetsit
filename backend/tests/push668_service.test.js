// 668 (ZOE, lot C) — notifications du SERVICE jouées avec une horloge simulée : J−3, 30 min avant, début, retard, code,
// balade, fin, retour, versement 48 h. Paris, Dallas, Séoul ; passage de minuit ; changement d'heure. Vraie base en
// mémoire, vrais planificateurs, vrai envoi ; Firebase et e-mails captés : rien ne sort.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mockPushes = []; const mockMails = [];
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToWalk: jest.fn(), emitChatMessage: jest.fn(), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => { mockPushes.push({ at: new Date(), m }); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }) }),
}));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async (to, s) => { mockMails.push([to, s]); return {}; }) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);
const MIN = 60000; const HOUR = 60 * MIN; const DAY = 24 * HOUR;
const DATE_ONLY = { doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'] };
const PLACES = {
  paris: { tz: 'Europe/Paris', lat: 48.8566, lng: 2.3522, country: 'FR', lang: 'fr', cur: 'EUR' },
  dallas: { tz: 'America/Chicago', lat: 32.7767, lng: -96.797, country: 'US', lang: 'en', cur: 'USD' },
  seoul: { tz: 'Asia/Seoul', lat: 37.5665, lng: 126.978, country: 'KR', lang: 'ko', cur: 'KRW' },
};
let mongo; let ctrl; let sched; const M = {}; let n = 0;
const ins = async (Model, d) => (await Model.collection.insertOne({ createdAt: new Date(), updatedAt: new Date(), ...d })).insertedId;
const wall = (day, hm, tz) => require('../src/services/applicationReminder615').wallToInstant(new Date(`${day}T${hm}:00Z`), tz);
const local = (d, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d).replace(',', '');

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  for (const m of ['Owner', 'Sitter', 'Walker', 'Booking', 'Pet', 'Conversation', 'Notification', 'Application', 'Post']) M[m] = require(`../src/models/${m}`);
  ctrl = require('../src/controllers/bookingController');
  sched = require('../src/services/handoverScheduler');
}, 120000);
afterAll(async () => { jest.useRealTimers(); await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { mockPushes.length = 0; mockMails.length = 0; await M.Booking.collection.deleteMany({}); await M.Notification.collection.deleteMany({}); });
afterEach(() => jest.useRealTimers());

/** Une réservation payée telle que la crée le choix d'un candidat (dates = instants ISO, créneau = heure du lieu). */
async function world(place, { day, from, to, endDay = day, service = 'dog_walking', dayOnly = false, paidAt, extra = {} }) {
  const p = PLACES[place]; n += 1; const walk = service === 'dog_walking';
  const loc = { type: 'Point', coordinates: [p.lng, p.lat], lat: p.lat, lng: p.lng };
  const owner = await ins(M.Owner, { name: 'Camille Durand', email: `o${n}@example.test`, country: p.country, appLocale: p.lang, location: loc, fcmTokens: [`owner${n}`], fcmDevices: [{ token: `owner${n}`, platform: 'ios', appBuild: 667 }] });
  const prov = await ins(walk ? M.Walker : M.Sitter, { name: 'Inès Martin', email: `p${n}@example.test`, country: p.country, appLocale: p.lang, location: loc, fcmTokens: [`prov${n}`], fcmDevices: [{ token: `prov${n}`, platform: 'android', appBuild: 667 }] });
  const pet = await ins(M.Pet, { ownerId: owner, petName: 'Milo' });
  const start = dayOnly ? new Date(`${day}T00:00:00.000Z`) : wall(day, from, p.tz);
  const end = dayOnly ? new Date(`${endDay}T00:00:00.000Z`) : wall(endDay, to, p.tz);
  const b = await ins(M.Booking, {
    ownerId: owner, walkerId: walk ? prov : null, sitterId: walk ? null : prov, petIds: [pet], serviceType: service, timeSlot: dayOnly ? 'All Day' : from,
    date: start.toISOString(), startDate: start.toISOString(), endDate: end.toISOString(), serviceDay: day, endDay, dayOnly,
    status: 'paid', paymentStatus: 'paid', confirmationStatus: 'awaiting_start', serviceStartedAt: null, handoverCode: '1234', paidAt: paidAt || new Date(start - 5 * DAY),
    pricing: { basePrice: 10, totalPrice: 12, commission: 2, netPayout: 10, currency: p.cur }, payoutStatus: 'scheduled', handover: {}, ...extra,
  });
  return { p, owner, prov, b, start, end, tz: p.tz };
}
/** Un passage des planificateurs à l'instant donné (deux serveurs à la fois : `twice`). */
async function tick(at, twice = false) {
  jest.useFakeTimers(DATE_ONLY); jest.setSystemTime(new Date(at));
  const one = async () => { await sched.processHandoverMilestones(); await ctrl.processServiceStartReminders(); await ctrl.processServiceStartT72hReminders(); await ctrl.processServiceEndReminders(); };
  await (twice ? Promise.all([one(), one()]) : one());
  jest.useRealTimers();
}
async function play(from, to, step = 5 * MIN) { for (let t = +from; t <= +to; t += step) await tick(t); } // eslint-disable-line no-await-in-loop
const log = (w) => mockPushes.map(({ at, m }) => `${local(at, w.tz)} ${m.data.type} ${m.tokens[0].startsWith('owner') ? 'P' : 'G'}`).sort(); // deux destinataires au même instant : ordre d'arrivée sans importance
/** Attend que plus aucun envoi n'arrive (les annonces de fin partent sans être attendues) : 1 s de calme, 15 s au plus. */
async function settled() { let last = -1; let calm = 0; for (let i = 0; i < 75 && calm < 5; i += 1) { await new Promise((r) => setTimeout(r, 200)); calm = mockPushes.length === last ? calm + 1 : 0; last = mockPushes.length; } } // eslint-disable-line no-await-in-loop
const types = () => mockPushes.map((x) => x.m.data.type);
const title = (x) => (x.m.notification ? x.m.notification.title : x.m.data.title);
const body = (x) => (x.m.notification ? x.m.notification.body : x.m.data.body);
const hourOf = (d, tz) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(d));

describe.each(Object.keys(PLACES))('balade de 17 h à 18 h — %s', (place) => {
  test('chaque moment, une seule fois, à l\'heure du lieu, dans la langue du destinataire, vers la réservation', async () => {
    const w = await world(place, { day: '2026-12-22', from: '17:00', to: '18:00' });
    await tick(+w.start - 72 * HOUR - 5 * MIN); expect(types()).toEqual([]);
    await tick(+w.start - 72 * HOUR + MIN, true);
    await play(+w.start - 40 * MIN, +w.start);
    // Remise faite à 17 h 02 (code saisi) : plus de « en retard ».
    await M.Booking.updateOne({ _id: w.b }, { $set: { confirmationStatus: 'in_progress', serviceStartedAt: new Date(+w.start + 2 * MIN), 'handover.pickupProviderAt': new Date(+w.start + 2 * MIN), 'handover.pickupOwnerConfirmedAt': new Date(+w.start + 3 * MIN) } });
    await play(+w.start + 5 * MIN, +w.end + 2 * HOUR);
    expect(log(w)).toEqual([
      '19 17:01 service_start_t72h G',
      '22 16:30 handover_pickup_soon G', '22 16:30 handover_pickup_soon P',
      '22 17:00 service_start_due G',
      '22 17:30 handover_return_soon G', '22 17:30 handover_return_soon P',
      '22 17:55 service_end_soon G',
    ].map((x) => expect.stringMatching(new RegExp(`^${x}$`))));
    const soon = mockPushes.filter((x) => x.m.data.type === 'handover_pickup_soon');
    const words = { paris: 'Milo sort dans 30 min', dallas: "Milo's walk is in 30 min", seoul: '30' }[place];
    soon.forEach((x) => expect(title(x)).toContain(words));
    const at17 = { paris: '17 h', dallas: '5:00', seoul: '5:00' }[place];
    soon.forEach((x) => expect(body(x).replace(/\s/g, ' ')).toContain(at17));
    mockPushes.forEach((x) => expect(x.m.data.route).toBe(`/bookings/${w.b}`));
  });
});

test('image et boutons : iPhone par l\'extension, Android par l\'app ; le rappel expire au départ', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '17:00', to: '18:00' });
  await ins(M.Conversation, { ownerId: w.owner, walkerId: w.prov });
  await tick(+w.start - 30 * MIN);
  const ios = mockPushes.find((x) => x.m.tokens[0].startsWith('owner')).m; const droid = mockPushes.find((x) => x.m.tokens[0].startsWith('prov')).m;
  expect(ios.apns.payload.aps).toMatchObject({ 'mutable-content': 1, 'interruption-level': 'time-sensitive', sound: 'chime.caf' });
  expect(ios.data).toMatchObject({ open667: 'Voir la balade', write667: 'Écrire à Inès' });
  expect(ios.apns.headers['apns-expiration']).toBeTruthy();
  expect(droid.notification).toBeUndefined();
  expect(droid.data).toMatchObject({ title: 'Milo sort dans 30 min', open667: 'Voir la balade', write667: 'Écrire à Camille', sound: 'default' });
  expect(droid.android.ttl).toBe(30 * MIN);
});

test('code jamais saisi : « remise non validée » une seule fois, une heure après, aux deux', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '14:00', to: '15:00' });
  await play(+w.start, +w.start + 3 * HOUR);
  expect(log(w).filter((x) => x.includes('overdue'))).toEqual(['22 15:00 handover_pickup_overdue G', '22 15:00 handover_pickup_overdue P']);
});

test('passage de minuit : balade 23 h 30 → 0 h 30 à Paris, un seul rendez-vous, retour annoncé à 0 h', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '23:30', to: '00:30', endDay: '2026-12-23' });
  await play(+w.start - 35 * MIN, +w.start);
  await M.Booking.updateOne({ _id: w.b }, { $set: { confirmationStatus: 'in_progress', serviceStartedAt: w.start } });
  await play(+w.start + 5 * MIN, +w.end);
  expect(log(w)).toEqual(expect.arrayContaining(['22 23:00 handover_pickup_soon P', '22 23:30 service_start_due G', '23 00:00 handover_return_soon P', '23 00:25 service_end_soon G']));
  expect(new Set(log(w)).size).toBe(log(w).length);
});

test('changement d\'heure (28 mars 2027 à Paris, 14 mars à Dallas) : 10 h reste 10 h, garde de plusieurs jours comprise', async () => {
  const a = await world('paris', { day: '2027-03-28', from: '10:00', to: '11:00' });
  expect(a.start.toISOString()).toBe('2027-03-28T08:00:00.000Z');
  await play(+a.start - 35 * MIN, +a.start);
  expect(log(a)).toEqual(expect.arrayContaining(['28 09:30 handover_pickup_soon P', '28 10:00 service_start_due G']));
  expect(body(mockPushes.find((x) => x.m.data.type === 'handover_pickup_soon')).replace(/\s/g, ' ')).toContain('10 h');
  mockPushes.length = 0; await M.Booking.collection.deleteMany({});
  const c = await world('dallas', { day: '2027-03-13', from: '09:00', to: '18:00', endDay: '2027-03-15', service: 'pet_sitting', extra: { confirmationStatus: 'in_progress', serviceStartedAt: new Date('2027-03-13T15:00:00Z') } });
  await play(+c.end - 35 * MIN, +c.end);
  expect(log(c)).toEqual(expect.arrayContaining(['15 17:30 handover_return_soon P', '15 17:55 service_end_soon G']));
});

test('jour sans heure : rien la veille, rien la nuit, 8 h et 21 h à l\'heure du lieu', async () => {
  for (const place of Object.keys(PLACES)) {
    mockPushes.length = 0; await M.Booking.collection.deleteMany({}); // eslint-disable-line no-await-in-loop
    const w = await world(place, { day: '2026-12-22', dayOnly: true, service: 'pet_sitting' }); // eslint-disable-line no-await-in-loop
    const midnight = wall('2026-12-22', '00:00', w.tz);
    await play(+midnight - 6 * HOUR, +midnight + 24 * HOUR, 15 * MIN); // eslint-disable-line no-await-in-loop
    expect(log(w)).toEqual(['22 08:00 handover_code_669 P', '22 08:00 service_start_due G', '22 21:00 handover_pickup_overdue G', '22 21:00 handover_pickup_overdue P']);
  }
});

test('retour confirmé seul 48 h après le « rendu » : les deux prévenus une fois, argent annoncé au gardien', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '14:00', to: '15:00', service: 'pet_sitting' });
  const rendered = new Date(+w.end);
  await M.Booking.updateOne({ _id: w.b }, { $set: { confirmationStatus: 'awaiting_confirmation', serviceStartedAt: w.start, serviceEndedAt: rendered, 'handover.pickupProviderAt': w.start, 'handover.pickupOwnerConfirmedAt': w.start, 'handover.returnProviderAt': rendered, autoReleaseAt: new Date(+rendered + 48 * HOUR), scheduledPayoutAt: new Date(+rendered + 48 * HOUR) } });
  const pass = async (t) => { jest.useFakeTimers(DATE_ONLY); jest.setSystemTime(new Date(t)); await ctrl.processScheduledSitterPayouts(); await sched.processHandoverMilestones(); await settled(); jest.useRealTimers(); };
  await pass(+rendered + 48 * HOUR - 5 * MIN);
  expect(types()).toEqual([]);
  await pass(+rendered + 48 * HOUR + MIN); await pass(+rendered + 48 * HOUR + 6 * MIN);
  const t = types();
  expect(t.filter((x) => x === 'handover_return_auto')).toHaveLength(2);
  expect(t.filter((x) => x === 'wallet_credited')).toHaveLength(1);
  expect(t.filter((x) => x === 'BOOKING_COMPLETED')).toHaveLength(2);
  expect(t.filter((x) => x === 'review_request_617')).toHaveLength(1);
});

// ─────────────── défauts constatés le 18/12 puis corrigés (échouaient avant la correction) ───────────────
test('réservation payée plus de 60 jours avant : le rappel « dans 30 min » part quand même', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '17:00', to: '18:00', paidAt: new Date('2026-10-10T10:00:00Z') });
  await tick(+w.start - 30 * MIN);
  expect(types().filter((x) => x === 'handover_pickup_soon')).toHaveLength(2);
});

test('réservé et payé 2 h avant : pas de « Service dans 72h »', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '17:00', to: '18:00', paidAt: new Date('2026-12-22T14:00:00Z') });
  await tick(+w.start - 2 * HOUR);
  expect(mockPushes.map(title)).not.toContain('Service dans 72h 🐾');
});

test('code saisi en retard, balade déjà finie : pas de « Retour dans 30 min » ni « se termine dans 5 minutes »', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '17:00', to: '18:00' });
  const late = +w.end + 2 * HOUR;
  await M.Booking.updateOne({ _id: w.b }, { $set: { confirmationStatus: 'in_progress', serviceStartedAt: new Date(late), 'handover.pickupReminderAt': w.start } });
  await tick(late + MIN);
  expect(mockPushes.map(title)).toEqual([]);
});

test('J−3 d\'une balade à 6 h 30 : jamais la nuit', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '06:30', to: '07:30' });
  await play(+w.start - 72 * HOUR - 5 * MIN, +w.start - 69 * HOUR);
  expect(types()).toEqual(['service_start_t72h']);
  expect(hourOf(mockPushes[0].at, w.tz)).toBeGreaterThanOrEqual(8);
});

test('remise confirmée d\'office (récupéré à 22 h 15) : jamais la nuit', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '22:00', to: '12:00', endDay: '2026-12-24', service: 'pet_sitting' });
  const got = new Date(+w.start + 15 * MIN);
  await M.Booking.updateOne({ _id: w.b }, { $set: { confirmationStatus: 'in_progress', serviceStartedAt: got, 'handover.pickupProviderAt': got } });
  await play(+got + 2 * HOUR, +got + 12 * HOUR, 10 * MIN);
  expect(types()).toEqual(['handover_pickup_auto', 'handover_pickup_auto']);
  mockPushes.forEach((x) => { const h = hourOf(x.at, w.tz); expect(h >= 8 && h < 22).toBe(true); });
});

// ─────────────── non-régression des corrections ───────────────
const book = (w, set) => M.Booking.updateOne({ _id: w.b }, { $set: set });

test('remise et retour confirmés d\'office la nuit : la confirmation garde son heure, l\'annonce part à 8 h une seule fois (deux serveurs), à Paris et Séoul', async () => {
  for (const place of ['paris', 'seoul']) for (const kind of ['pickup', 'return']) { // eslint-disable-line no-await-in-loop
    mockPushes.length = 0; await M.Booking.collection.deleteMany({}); // eslint-disable-line no-await-in-loop
    const w = await world(place, { day: '2026-12-22', from: '22:00', to: '12:00', endDay: '2026-12-26', service: 'pet_sitting' }); // eslint-disable-line no-await-in-loop
    const got = new Date(+w.start + 90 * MIN); // 23 h 30
    const back = { confirmationStatus: 'confirmed', 'handover.pickupOwnerConfirmedAt': got, 'handover.returnProviderAt': new Date(+got - 48 * HOUR) };
    await book(w, { serviceStartedAt: got, 'handover.returnReminderAt': got, ...(kind === 'pickup' ? { confirmationStatus: 'in_progress', 'handover.pickupProviderAt': new Date(+got - 2 * HOUR) } : back) }); // eslint-disable-line no-await-in-loop
    await tick(got, true); // eslint-disable-line no-await-in-loop
    const b = await M.Booking.findById(w.b).lean(); // eslint-disable-line no-await-in-loop
    expect(+b.handover[`${kind}AutoConfirmedAt`]).toBe(+got); expect(types()).toEqual([]);
    for (let t = +got + 10 * MIN; t < +got + 14 * HOUR; t += 10 * MIN) await tick(t, true); // eslint-disable-line no-await-in-loop
    expect(log(w)).toEqual([`23 08:00 handover_${kind}_auto G`, `23 08:00 handover_${kind}_auto P`]);
  }
});

test('annonce gardée pour le matin, serveur arrêté deux jours : effacée sans bruit', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '20:00', to: '12:00', endDay: '2026-12-29', service: 'pet_sitting' });
  await book(w, { confirmationStatus: 'in_progress', serviceStartedAt: w.start, 'handover.pickupProviderAt': w.start });
  await tick(+w.start + 2 * HOUR + MIN); await tick(+w.start + 3 * DAY); await tick(+w.start + 3 * DAY + 5 * MIN);
  expect(types()).toEqual([]);
});

test('1er passage après la mise en ligne : 40 anciennes réservations payées il y a plus de 60 jours, aucun rattrapage', async () => {
  const now = wall('2026-12-22', '12:00', 'Europe/Paris'); const paidAt = new Date(+now - 90 * DAY);
  for (let i = 1; i <= 40; i += 1) {
    const day = new Date(+now - i * DAY).toISOString().slice(0, 10); const s = wall(day, '04:00', 'Europe/Paris'); // retards de plus de 6 h
    const st = ['awaiting_start', 'in_progress', 'confirmed', 'awaiting_confirmation'][i % 4]; const h = st === 'awaiting_start' ? {} : { 'handover.pickupProviderAt': s, ...(st === 'in_progress' ? {} : { 'handover.returnProviderAt': s }) };
    const w = await world('paris', { day, from: '04:00', to: '05:00', paidAt, extra: { confirmationStatus: st, serviceStartReminderSentAt: s, serviceEndReminderSentAt: s } }); // eslint-disable-line no-await-in-loop
    if (Object.keys(h).length) await book(w, h); // eslint-disable-line no-await-in-loop
  }
  await tick(now, true); await tick(+now + MIN); await tick(+now + 20 * HOUR);
  expect(types()).toEqual([]);
});

test('payée 70 jours avant : le parcours entier est annoncé comme les autres, une seule fois', async () => {
  const w = await world('dallas', { day: '2026-12-22', from: '17:00', to: '18:00', paidAt: new Date('2026-10-10T10:00:00Z') });
  await play(+w.start - 35 * MIN, +w.start); await play(+w.start + 5 * MIN, +w.start + 65 * MIN);
  expect(log(w)).toEqual(['22 16:30 handover_pickup_soon G', '22 16:30 handover_pickup_soon P', '22 17:00 service_start_due G', '22 18:00 handover_pickup_overdue G', '22 18:00 handover_pickup_overdue P']);
});

test('« Service dans 72h » : encore envoyé à 30 h du début, plus à 23 h ; une seule fois, de jour à Séoul', async () => {
  const a = await world('paris', { day: '2026-12-22', from: '17:00', to: '18:00' });
  await tick(+a.start - 30 * HOUR, true); await tick(+a.start - 29 * HOUR); expect(types()).toEqual(['service_start_t72h']);
  mockPushes.length = 0; await M.Booking.collection.deleteMany({});
  const b = await world('paris', { day: '2026-12-22', from: '17:00', to: '18:00' });
  await tick(+b.start - 23 * HOUR); expect(types()).toEqual([]);
  await M.Booking.collection.deleteMany({});
  const c = await world('seoul', { day: '2026-12-22', from: '05:00', to: '06:00' });
  await play(+c.start - 72 * HOUR, +c.start - 60 * HOUR); expect(log(c)).toEqual(['19 08:00 service_start_t72h G']);
});

test('fin de service : annoncée même si le passage tombe juste après la fin (moins de 5 min)', async () => {
  const w = await world('paris', { day: '2026-12-22', from: '17:00', to: '18:00' });
  await book(w, { confirmationStatus: 'in_progress', serviceStartedAt: w.start, 'handover.returnReminderAt': w.start });
  await tick(+w.end + 2 * MIN); expect(types()).toEqual(['service_end_soon']);
});

test('argent : la table de fuseaux corrigée ne déplace ni le début, ni la fin, ni le versement d\'une réservation (Séoul sans position)', async () => {
  const w = await world('seoul', { day: '2026-12-22', from: '17:00', to: '18:00' });
  await M.Owner.collection.updateOne({ _id: w.owner }, { $unset: { location: 1 } });
  await book(w, { payoutStatus: 'pending', confirmationStatus: 'none' });
  const b = await M.Booking.findById(w.b).populate('ownerId');
  jest.useFakeTimers(DATE_ONLY); jest.setSystemTime(new Date(+w.start - 5 * DAY)); await ctrl.schedulePayoutForBooking(b); jest.useRealTimers();
  expect(+(await M.Booking.findById(w.b).lean()).scheduledPayoutAt).toBe(+w.end + 48 * HOUR);
});
