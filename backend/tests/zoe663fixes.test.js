// 663 (BOB, 12/12/2026) — corrections après le contrôle indépendant de ZOE (rapport_663.md) :
//   G1  deux promenades le même jour à des heures différentes ne sont plus un doublon, et la 2e prévient ;
//   G2  une promenade qui passe minuit (23 h → 0 h) reste UNE promenade (1 jour, 1 balade) ;
//   G6  vrai fuseau du lieu partout (Séoul, Tokyo, Canaries, ouest de l'Espagne) ;
//   D14 une demande « jour seul + heure » annonce son heure dans le push.
// Vrais gestionnaires createPost sur une base Mongo en mémoire, zone fictive (lat −35 / lng −30), aucun envoi réel.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/services/translationService', () => ({
  translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })),
}));
jest.mock('../src/services/notificationService', () => ({ createNotificationSafe: jest.fn(async () => null) }));
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: jest.fn(async () => null),
  resolveAppLocaleAcrossRoles: jest.fn(async () => 'fr'),
  resolveNotificationPrefsAcrossRoles: jest.fn(async () => ({ sound: 'default', categories: {} })),
  pushSoundConfig: jest.fn(() => ({ android: {}, apnsSound: null, dataSound: 'default' })),
}));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));
jest.mock('../src/utils/geocodeCity', () => ({
  baseCityName: (c) => String(c || '').replace(/\s*\d+\s*(er|e|eme|ème)?\s*$/i, '').trim(),
  geocodeCity: jest.fn(async () => null), peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {},
}));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const slot = require('../src/utils/slotWindow663');
const engine = require('../src/utils/pricingEngine620');
const alert612 = require('../src/services/requestAlert612');
const dup = require('../src/utils/duplicateRequest1617');
const { placeTimeZone } = require('../src/utils/placeTimeZone663');
const alertSlot = require('../src/utils/alertSlot663');

const ENV_KEYS = ['DUPLICATE_SLOT_663', 'DUPLICATE_SLOT_GAP_MIN', 'ALERT_SLOT_KEY_663', 'WALK_MIDNIGHT_663', 'PLACE_TZ_663'];
afterEach(() => { for (const k of ENV_KEYS) delete process.env[k]; });

describe('G1 — heure de départ dans les empreintes', () => {
  test('slotKey : instant réel, jour seul + heure, sans heure', () => {
    expect(slot.slotKey({ startDate: '2026-12-12T18:45:00.000Z', dayOnly: false })).toBe('18:45');
    expect(slot.slotKey({ startDate: '2026-12-12T00:00:00.000Z', dayOnly: true, timeFrom: '10:30' })).toBe('w10:30');
    expect(slot.slotKey({ startDate: '2026-12-12T00:00:00.000Z', dayOnly: true })).toBe('');
    expect(slot.slotKey({ startDate: '2026-12-12T00:00:00.000Z' })).toBe(''); // minuit UTC, « jour seul » inconnu
    expect(slot.slotKey({ startDate: '2026-12-12T09:00:00.000Z' })).toBe('09:00'); // heure réelle, « jour seul » inconnu
    expect(slot.slotKey({})).toBe('');
  });

  test('startGapMinutes : comparable seulement entre deux demandes de la même forme', () => {
    const a = { startDate: '2026-12-12T18:50:00.000Z', dayOnly: false };
    const b = { startDate: '2026-12-12T22:00:00.000Z', dayOnly: false };
    expect(slot.startGapMinutes(a, b)).toBe(190);
    expect(slot.startGapMinutes({ startDate: '2026-12-12T00:00:00Z', dayOnly: true, timeFrom: '10:30' },
      { startDate: '2026-12-12T00:00:00Z', dayOnly: true, timeFrom: '12:00' })).toBe(90);
    expect(slot.startGapMinutes(a, { startDate: '2026-12-12T00:00:00Z', dayOnly: true })).toBeNull();
    expect(slot.startGapMinutes(a, { startDate: '2026-12-12T00:00:00Z', dayOnly: true, timeFrom: '19:50' })).toBeNull();
  });

  test('differentSlot663 : 30 min par défaut, réglable, coupe-circuit', () => {
    const at = (h, m) => ({ startDate: `2026-12-12T${h}:${m}:00.000Z`, dayOnly: false });
    expect(dup.differentSlot663(at('18', '50'), at('22', '00'))).toBe(true);
    expect(dup.differentSlot663(at('18', '50'), at('19', '05'))).toBe(false); // 15 min : même besoin
    expect(dup.differentSlot663(at('18', '50'), at('19', '20'))).toBe(true); // 30 min pile : deux demandes
    process.env.DUPLICATE_SLOT_GAP_MIN = '60';
    expect(dup.differentSlot663(at('18', '50'), at('19', '20'))).toBe(false);
    delete process.env.DUPLICATE_SLOT_GAP_MIN;
    process.env.DUPLICATE_SLOT_663 = 'off';
    expect(dup.differentSlot663(at('18', '50'), at('22', '00'))).toBe(false);
  });

  test('alertKeyOf : une autre heure = une autre demande ; sans heure = empreinte d\'avant', () => {
    const base = { ownerKey: 'o1', services: ['dog_walking'], city: 'Pego', startDate: '2026-12-12T18:50:00Z', endDate: '2026-12-12T19:50:00Z' };
    const legacy = alert612.alertKeyOf(base);
    expect(alert612.alertKeyOf({ ...base, slot: '' })).toBe(legacy);
    const k1 = alert612.alertKeyOf({ ...base, slot: '18:50' });
    const k2 = alert612.alertKeyOf({ ...base, startDate: '2026-12-12T22:00:00Z', endDate: '2026-12-12T23:00:00Z', slot: '22:00' });
    expect(k1).not.toBe(legacy);
    expect(k1).not.toBe(k2);
    expect(alert612.alertKeyOf({ ...base, slot: '18:50' })).toBe(k1); // même créneau republié : même empreinte
    process.env.ALERT_SLOT_KEY_663 = 'off';
    expect(alert612.alertKeyOf({ ...base, slot: '18:50' })).toBe(legacy);
  });
});

describe('G2 — une promenade qui passe minuit reste une promenade', () => {
  const walk = (s, e, o = {}) => ({ serviceTypes: ['dog_walking'], startDate: s, endDate: e, dayOnly: false, ...o });
  test('23 h → 0 h à Paris (jours locaux 12 et 13) : 1 jour, 1 balade', () => {
    const p = walk('2026-12-12T22:00:00Z', '2026-12-12T23:00:00Z', { startDay: '2026-12-12', endDay: '2026-12-13' });
    expect(engine.dayCount(p)).toBe(1);
    expect(engine.quantityFor(p)).toEqual({ quantity: 1, unit: 'walk', days: 1 });
  });
  test('23 h 30 → 0 h 30 UTC (deux jours UTC) : 1', () => {
    expect(engine.dayCount(walk('2026-12-12T23:30:00Z', '2026-12-13T00:30:00Z'))).toBe(1);
  });
  test('promenades tous les jours du 20 au 27 : inchangé (8)', () => {
    expect(engine.dayCount(walk('2026-12-20T10:00:00Z', '2026-12-27T11:00:00Z'))).toBe(8);
  });
  test('promenade « jour seul » sur 2 jours : inchangé (2)', () => {
    expect(engine.dayCount({ serviceTypes: ['dog_walking'], startDate: '2026-12-12T00:00:00Z', endDate: '2026-12-13T00:00:00Z', dayOnly: true })).toBe(2);
  });
  test('garde de 23 h à 1 h : inchangé (2 jours)', () => {
    expect(engine.dayCount({ serviceTypes: ['pet_sitting'], startDate: '2026-12-12T22:00:00Z', endDate: '2026-12-13T00:00:00Z', dayOnly: false, startDay: '2026-12-12', endDay: '2026-12-13' })).toBe(2);
  });
  test('coupe-circuit WALK_MIDNIGHT_663=off : compte d\'avant (2)', () => {
    process.env.WALK_MIDNIGHT_663 = 'off';
    expect(engine.dayCount(walk('2026-12-12T22:00:00Z', '2026-12-12T23:00:00Z', { startDay: '2026-12-12', endDay: '2026-12-13' }))).toBe(2);
  });
});

describe('G6 — vrai fuseau du lieu', () => {
  test('Europe, Amérique, Asie, Canaries, ouest de l\'Espagne', () => {
    expect(placeTimeZone(38.8429, -0.0585)).toBe('Europe/Madrid'); // Pego
    expect(placeTimeZone(48.8566, 2.3522)).toBe('Europe/Paris');
    expect(placeTimeZone(37.389, -5.984)).toBe('Europe/Madrid'); // Séville (avant : Londres)
    expect(placeTimeZone(42.24, -8.72)).toBe('Europe/Madrid'); // Vigo (avant : Londres)
    expect(placeTimeZone(38.72, -9.14)).toBe('Europe/Lisbon');
    expect(placeTimeZone(28.12, -15.43)).toBe('Atlantic/Canary');
    expect(placeTimeZone(37.5665, 126.978)).toBe('Asia/Seoul');
    expect(placeTimeZone(35.6762, 139.6503)).toBe('Asia/Tokyo');
    expect(placeTimeZone(32.7767, -96.797)).toBe('America/Chicago');
    expect(placeTimeZone(40.7128, -74.006)).toBe('America/New_York');
  });
  test('coordonnées illisibles ou (0, 0) : null ; coupe-circuit : ancienne table', () => {
    expect(placeTimeZone('x', 2)).toBeNull();
    expect(placeTimeZone(0, 0)).toBeNull();
    expect(placeTimeZone(95, 2)).toBeNull();
    process.env.PLACE_TZ_663 = 'off';
    expect(placeTimeZone(48.8566, 2.3522)).toBe('Europe/Paris');
    expect(placeTimeZone(37.5665, 126.978)).toBeNull(); // l'ancienne table ne connaît pas Séoul
  });
  test('ownerTimeZone lit le fuseau réel du lieu de la demande', () => {
    const r615 = require('../src/services/applicationReminder615');
    expect(r615.ownerTimeZone({ location: { lat: 37.5665, lng: 126.978 } }, null)).toBe('Asia/Seoul');
    expect(r615.ownerTimeZone({ location: { coordinates: [139.6503, 35.6762] } }, null)).toBe('Asia/Tokyo');
  });
  test('push à Séoul : 10 h 30 reste 10 h 30', () => {
    const now = new Date('2026-12-12T09:00:00Z'); // 18 h à Séoul
    const when = alertSlot.slotWhen663({ startDate: '2026-12-13T01:30:00.000Z', startDay: '2026-12-13', dayOnly663: '0', tz663: placeTimeZone(37.5665, 126.978) }, 'fr', { now, relative: true });
    expect(when).toBe('Demain à 10 h 30');
  });
});

describe('D14 — « jour seul + heure » dans le push', () => {
  const now = new Date('2026-12-12T09:00:00Z'); // 10 h à Madrid
  const d = (tf) => ({ startDate: '2026-12-12T00:00:00.000Z', startDay: '2026-12-12', dayOnly663: '1', timeFrom663: tf, tz663: 'Europe/Madrid' });
  test('dans 30 min', () => { expect(alertSlot.slotWhen663(d('10:30'), 'fr', { now, relative: true })).toBe('Départ dans 30 min'); });
  test('plus tard dans la journée : jour et heure', () => { expect(alertSlot.slotWhen663(d('13:30'), 'fr', { now, relative: true })).toBe('Aujourd’hui à 13 h 30'); });
  test('sans heure : le jour seul, comme avant', () => { expect(alertSlot.slotWhen663(d(''), 'fr', { now, relative: true })).toBe('Aujourd’hui'); });
  test('cloche (sans « dans N min ») : heure absolue', () => { expect(alertSlot.slotWhen663(d('10:30'), 'fr', { now, relative: false })).toBe('Aujourd’hui à 10 h 30'); });
});

describe('G1 — createPost : deux promenades le même jour', () => {
  let mongo; let Post; let Owner; let postController; let ownerId;
  const mockRes = () => { const res = {}; res.status = jest.fn(() => res); res.json = jest.fn((b) => { res.body = b; return res; }); return res; };
  const dayAt = (plusDays, h, m) => {
    const n = new Date();
    return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + plusDays, h, m, 0, 0)).toISOString();
  };
  const publish = async (over = {}) => {
    const res = mockRes();
    await postController.createPost({
      user: { id: ownerId, role: 'owner' },
      headers: { 'x-app-version': '23.1.625+663' },
      get: () => '23.1.625+663',
      body: {
        body: 'Balade de Rex', serviceTypes: ['dog_walking'], startDate: dayAt(10, 18, 50), endDate: dayAt(10, 19, 50),
        dayOnly: false, walkDurationMinutes: 60,
        location: { city: 'Zone test', lat: -35, lng: -30 }, serviceLocation: 'pickup', ...over,
      },
    }, res);
    return res;
  };
  const statusOf = (res) => (res.status.mock.calls.length ? res.status.mock.calls[0][0] : 200);

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    Post = require('../src/models/Post');
    Owner = require('../src/models/Owner');
    postController = require('../src/controllers/postController');
    const o = await Owner.create({ name: 'Camille Essai', email: 'camille.g1@example.test', password: 'x'.repeat(12), verified: true, city: 'Zone test' });
    ownerId = String(o._id);
  }, 120000);
  afterAll(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });
  beforeEach(async () => { await Post.deleteMany({}); });

  test('18 h 50 en ligne, puis 22 h le même jour à un autre prix : publiée', async () => {
    const a = await publish();
    expect(statusOf(a)).toBe(201);
    const b = await publish({ startDate: dayAt(10, 22, 0), endDate: dayAt(10, 23, 0), budget: 10 });
    expect(statusOf(b)).toBe(201);
    expect(await Post.countDocuments({ ownerId })).toBe(2);
  });
  test('même créneau republié (double appui, même heure) : toujours refusé', async () => {
    expect(statusOf(await publish())).toBe(201);
    const b = await publish();
    expect(statusOf(b)).toBe(409);
    expect(b.body.code).toBe('DUPLICATE_REQUEST');
  });
  test('départ 15 min plus tard le même jour : même besoin, refusé', async () => {
    expect(statusOf(await publish())).toBe(201);
    const b = await publish({ startDate: dayAt(10, 19, 5), endDate: dayAt(10, 20, 5) });
    expect(statusOf(b)).toBe(409);
  });
  test('coupe-circuit DUPLICATE_SLOT_663=off : règle d\'avant (refus)', async () => {
    expect(statusOf(await publish())).toBe(201);
    process.env.DUPLICATE_SLOT_663 = 'off';
    const b = await publish({ startDate: dayAt(10, 22, 0), endDate: dayAt(10, 23, 0) });
    expect(statusOf(b)).toBe(409);
  });
});
