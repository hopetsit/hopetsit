// 667 — paquet « HoPetSit-Push » de Daniel (14/12/2026) : l'animal et le prénom dans les notifications de rendez-vous,
// grande image et deux boutons pour les balades. Vraie base en mémoire, vrai envoi ; Firebase et e-mails simulés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
const mockPushes = [];
jest.mock('../src/sockets/emitter', () => ({ emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false) }));
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => { mockPushes.push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; }) }),
}));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async () => ({})) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const p667 = require('../src/utils/rdvPush667');

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const M = {}; let mongo; let sender; let owner; let walker; let sitter; let pet; let conv;
const raw = (Model, doc) => Model.collection.insertOne({ createdAt: new Date(), updatedAt: new Date(), ...doc }).then((r) => r.insertedId);
const dev = (token, platform, appBuild) => ({ token, platform, appBuild, at: new Date() });
const START = new Date('2026-12-19T09:00:00.000Z'); // 10 h à Paris
const walk = (o = {}) => raw(M.Booking, { ownerId: owner, walkerId: walker, sitterId: null, petIds: [pet], serviceType: 'dog_walking', status: 'paid', paymentStatus: 'paid', startDate: START.toISOString(), timeSlot: '10:00 AM', timeZone661: 'Europe/Paris', pricing: { currency: 'EUR' }, ...o });
const care = (o = {}) => walk({ walkerId: null, sitterId: sitter, serviceType: 'pet_sitting', endDate: '2026-12-19T17:00:00.000Z', timeSlot: '10:00 AM - 6:00 PM', ...o });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
  for (const m of ['Owner', 'Sitter', 'Walker', 'Booking', 'Pet', 'Conversation', 'Notification']) M[m] = require(`../src/models/${m}`);
  sender = require('../src/services/notificationSender');
}, 60000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
beforeEach(async () => {
  mockPushes.length = 0; delete process.env.PUSH_NAMES_667; delete process.env.PUSH_RICH_667;
  await Promise.all(Object.values(M).map((m) => m.collection.deleteMany({})));
  owner = await raw(M.Owner, {
    name: 'Camille Durand', email: 'camille@example.test', appLocale: 'fr',
    fcmTokens: ['a667', 'a666', 'i667', 'i666', 'vieux'],
    fcmDevices: [dev('a667', 'android', 667), dev('a666', 'android', 666), dev('i667', 'ios', 667), dev('i666', 'ios', 666)],
  });
  walker = await raw(M.Walker, { name: 'Inès Martin', email: 'ines@example.test', appLocale: 'fr' });
  sitter = await raw(M.Sitter, { name: 'Inès Martin', email: 'ines@example.test', appLocale: 'fr' });
  pet = await raw(M.Pet, { ownerId: owner, petName: 'Milo' });
  conv = await raw(M.Conversation, { ownerId: owner, walkerId: walker });
});
const send = (type, bookingId, o = {}) => sender.sendNotification({ userId: String(owner), role: 'owner', type, data: { bookingId: String(bookingId) }, ...o });
const to = (t) => mockPushes.find((m) => m.tokens.includes(t));

test('garde payée : « Garde de Milo confirmée · Inès gardera Milo… », et la cloche relit les mêmes mots', async () => {
  await send('booking_paid_owner', await care());
  const n = to('i666').notification;
  expect(n.title).toBe('Garde de Milo confirmée');
  expect(n.body.replace(/\s/g, ' ')).toBe('Inès gardera Milo : samedi 19 décembre, 10 h – 18 h.');
  const bell = await M.Notification.findOne({ type: 'booking_paid_owner' }).lean();
  expect(sender.renderNotificationContent('booking_paid_owner', bell.data, 'fr')).toEqual({ title: n.title, body: n.body });
  expect(sender.renderNotificationContent('booking_paid_owner', bell.data, 'en').title).toBe("Milo's pet sitting is confirmed");
  expect(mockPushes.every((m) => !m.android.notification.imageUrl && !m.data.rich667)).toBe(true); // image : balades seulement
});

test('le prestataire lit le prénom du propriétaire et garde la consigne du code', async () => {
  const d = await p667.build667({ type: 'booking_paid', role: 'walker', data: { bookingId: String(await walk()) } });
  const r = p667.render667(d, 'fr');
  expect(r.title).toBe('Balade de Milo confirmée');
  expect(r.body).toContain('Camille a payé'); expect(r.body).toContain('« Saisir le code »');
});

test('rappel de balade : minutes réelles, image et boutons selon ce que le téléphone sait afficher', async () => {
  const at = new Date(Date.now() + 29.6 * 60000);
  const b = await walk({ startDate: at.toISOString() });
  await send('handover_pickup_soon', b);
  const android = to('a667'); // l'app pose l'image et les boutons : pas de bloc « notification »
  expect(android.notification).toBeUndefined(); expect(android.android.notification).toBeUndefined();
  expect(android.data).toMatchObject({ title: 'Milo sort dans 30 min', type: 'handover_pickup_soon', rich667: 'walk', open667: 'Voir la balade', write667: 'Écrire à Inès', chat667: `/chat/${conv}` });
  expect(android.data.body).toMatch(/^Rendez-vous avec Inès à \d{1,2} h( \d{2})?\.$/);
  expect(android.android).toMatchObject({ priority: 'high', ttl: 30 * 60000 });
  expect(to('a666').notification.title).toBe('Milo sort dans 30 min');
  expect(to('a666').android.notification.imageUrl).toBe(p667.IMAGE_URL_667);
  expect(to('i667').notification.title).toBe('Milo sort dans 30 min');
  expect(to('i667').apns.payload.aps['mutable-content']).toBe(1);
  expect(to('i667').data.write667).toBe('Écrire à Inès');
  for (const t of ['i666', 'vieux']) { expect(to(t).notification.title).toBe('Milo sort dans 30 min'); expect(to(t).data.rich667).toBeUndefined(); }
  expect(mockPushes.flatMap((m) => m.tokens).sort()).toEqual(['a666', 'a667', 'i666', 'i667', 'vieux']); // une fois chacun
});

test('sans conversation : un seul bouton', async () => {
  await M.Conversation.collection.deleteMany({});
  await send('walk_started', await walk());
  expect(to('a667').data).toMatchObject({ title: 'Milo est en balade', open667: 'Voir la balade' });
  expect(to('a667').data.chat667).toBeUndefined();
});

test('animal inconnu, deux animaux, jour sans heure ou coupe-circuit : le texte d\'avant, jamais un trou', async () => {
  const two = await walk({ petIds: [pet, await raw(M.Pet, { ownerId: owner, petName: 'Rex' })] });
  for (const b of [two, await walk({ petIds: [] }), await walk({ walkerId: new mongoose.Types.ObjectId() })]) {
    mockPushes.length = 0; await send('booking_paid_owner', b);
    expect(mockPushes[0].notification.title).toBe('Paiement confirmé');
  }
  process.env.PUSH_NAMES_667 = 'off'; mockPushes.length = 0;
  await send('handover_pickup_soon', await walk({ startDate: new Date(Date.now() + 1800000).toISOString() }));
  expect(mockPushes[0].notification.title).toBe('Remise dans 30 min 🐾');
  expect(mockPushes.every((m) => m.notification)).toBe(true);
});

test('9 langues : tout est rempli, « d\'Oscar » en français, dates de plusieurs jours', async () => {
  const keys = Object.keys(p667.T.fr).sort();
  for (const l of LANGS) {
    expect(Object.keys(p667.T[l]).sort()).toEqual(keys);
    for (const k of ['soon', 'paidOwner', 'paidProvider', 'walkStarted']) {
      for (const s of ['walk', 'care']) {
        const r = p667.render667({ k, s, pet: 'Oscar', other: 'Inès', a: +START, z: +START + 8 * 3600000, d: 0, tz: 'Europe/Paris', m: 30 }, l);
        for (const x of [r.title, r.body]) { expect(x).not.toMatch(/[{}]|undefined|NaN/); expect(x).toMatch(/Oscar|Inès/); }
        expect(r.title.length).toBeLessThanOrEqual(48);
      }
    }
  }
  expect(p667.render667({ k: 'paidOwner', s: 'care', pet: 'Oscar', other: 'Inès', a: +START, z: +START, d: 0, tz: 'Europe/Paris' }, 'fr').title).toBe("Garde d'Oscar confirmée");
  expect(p667.render667({ k: 'paidOwner', s: 'care', pet: 'Milo', other: 'Inès', a: +START, z: +START + 2 * 86400000, d: 1, tz: 'Europe/Paris' }, 'fr').body.replace(/\s/g, ' ')).toBe('Inès gardera Milo : 19–21 décembre.');
});

test('base lente : le paiement est annoncé quand même, avec le texte d\'avant', async () => {
  const b = await walk();
  const spy = jest.spyOn(M.Pet, 'findById').mockReturnValue({ select: () => ({ lean: () => new Promise(() => {}) }) });
  const t0 = Date.now();
  await send('booking_paid_owner', b);
  expect(Date.now() - t0).toBeLessThan(4000);
  expect(mockPushes[0].notification.title).toBe('Paiement confirmé');
  spy.mockRestore();
});
