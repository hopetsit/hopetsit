// 04/12/2026 — analyse des paiements : corrections A5, A6, A7, A8, A9 (routes).
//   A9 : journal des refus de paiement (create-payment-intent, e-mail non vérifié, choix refusé, confirmation)
//        + lecture admin GET /admin/payment-attempts-0412 ;
//   A7 : devise d'un compte Google / Apple déduite du pays, comparaison symétrique des devises ;
//   A8 : PayPal ne plante plus pour un promeneur ;
//   A6 : pays de la page de paiement déduit de la devise ;
//   A5 : GET /bookings/:id/payment-status dit `paid` / `settling`.
// VRAIE application Express, VRAIE base Mongo en mémoire, vrais jetons. Airwallex, PayPal, Firebase, e-mails simulés.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.APPLY_CURRENCY_CHECK;

const mockPi = { status: 'REQUIRES_PAYMENT_METHOD' };
const mockPaypal = { calls: [] };
jest.mock('../src/services/airwallexService', () => {
  const actual = jest.requireActual('../src/services/airwallexService');
  return {
    ...actual,
    retrievePaymentIntent: jest.fn(async (id) => ({ id, status: mockPi.status, amount: 12, currency: 'EUR', metadata: {} })),
  };
});
jest.mock('../src/services/paypalService', () => {
  const actual = jest.requireActual('../src/services/paypalService');
  return {
    ...actual,
    createPaypalOrder: jest.fn(async (p) => { mockPaypal.calls.push(p); return { id: 'ORDER-0412', status: 'CREATED', links: [{ rel: 'approve', href: 'https://paypal.example/approve' }] }; }),
    getPaypalOrder: jest.fn(async (id) => ({ id, status: 'CREATED', links: [] })),
  };
});
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const NYC = { lat: 40.7128, lng: -74.006 };
const BRONX = [-73.9097, 40.8361];
let mongo; let app; let Owner; let Sitter; let Walker; let Post; let Pet; let Application; let Booking; let Attempt;
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const ADMIN = tok(new mongoose.Types.ObjectId(), 'admin');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Le journal s'écrit en arrière-plan : on attend la ligne (2 s au plus). */
const attempts = async (filter, n = 1) => {
  for (let i = 0; i < 40; i += 1) {
    const rows = await Attempt.find(filter).lean();
    if (rows.length >= n) return rows;
    await wait(50);
  }
  return Attempt.find(filter).lean();
};
const mkOwner = async (name, extra = {}) => (await Owner.collection.insertOne({
  name, email: `${name.toLowerCase()}-0412@example.test`, status: 'active', verified: true, currency: 'USD', country: 'US', city: 'New York', appLocale: 'en', createdAt: new Date(), ...extra,
})).insertedId;
const mkSitter = async (name, currency, extra = {}) => (await Sitter.collection.insertOne({
  name, email: `${name.toLowerCase()}-0412@example.test`, status: 'active', verified: true, currency, country: 'US',
  dailyRate: 40, location: { type: 'Point', coordinates: BRONX, city: 'New York' }, ...extra,
})).insertedId;
const mkPost = async (owner, pet) => String((await Post.collection.insertOne({
  ownerId: owner, postType: 'request', status: 'open', hidden: false, body: 'Garde de 3 semaines', serviceTypes: ['pet_sitting'], petIds: [pet],
  location: { city: 'New York', ...NYC }, startDate: new Date(Date.now() + 20 * 86400000), endDate: new Date(Date.now() + 44 * 86400000),
  reservedBy: { bookingId: null }, createdAt: new Date(),
})).insertedId);
const applyTo = (owner, pet, postId, sitterId) => {
  const start = new Date(Date.now() + 20 * 86400000).toISOString(); const end = new Date(Date.now() + 44 * 86400000).toISOString();
  return request(app).post(`/api/v1/applications?ownerId=${owner}`).set('Authorization', tok(sitterId, 'sitter'))
    .send({ petIds: [String(pet)], serviceType: 'pet_sitting', serviceDate: start, startDate: start, endDate: end, timeSlot: '15:00', basePrice: 40, duration: 24, postId });
};
const respond = (owner, appId, action) => request(app).post(`/api/v1/applications/${appId}/respond`).set('Authorization', tok(owner, 'owner')).send({ action });
const mkBooking = async (extra = {}) => Booking.collection.insertOne({
  date: '2027-01-10', startDate: '2027-01-10', timeSlot: 'morning', serviceType: 'home_visit', status: 'agreed', paymentStatus: 'pending',
  pricing: { basePrice: 10, totalPrice: 12, commission: 2, netPayout: 10, commissionRate: 0.2, currency: 'USD' },
  createdAt: new Date(), updatedAt: new Date(), ...extra,
}).then((r) => r.insertedId);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
  Post = require('../src/models/Post'); Pet = require('../src/models/Pet'); Application = require('../src/models/Application');
  Booking = require('../src/models/Booking'); Attempt = require('../src/models/PaymentAttempt0412');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => { await Attempt.deleteMany({}); mockPi.status = 'REQUIRES_PAYMENT_METHOD'; mockPaypal.calls.length = 0; });
afterEach(() => {
  ['PAYMENT_ATTEMPTS_0412', 'OWNER_CURRENCY_INFER_0412', 'SOCIAL_SIGNUP_CURRENCY_0412', 'BRIDGE_COUNTRY_FROM_CURRENCY_0412'].forEach((k) => { delete process.env[k]; });
});

describe('A9 — journal des refus de paiement', () => {
  test('e-mail non vérifié sur create-payment-intent : 403 EMAIL_NOT_VERIFIED inchangé + une ligne (réservation, montant, devise, canal web)', async () => {
    const owner = await mkOwner('Unverified', { verified: false });
    const sitter = await mkSitter('SitA9a', 'USD');
    const b = await mkBooking({ ownerId: owner, sitterId: sitter });
    const r = await request(app).post(`/api/v1/bookings/${b}/create-payment-intent`).set('Authorization', tok(owner, 'owner')).set('X-App-Version', 'web').send({});
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('EMAIL_NOT_VERIFIED'); // la règle n'est pas touchée
    const rows = await attempts({ step: 'create-payment-intent' });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ code: 'EMAIL_NOT_VERIFIED', httpStatus: 403, currency: 'USD', amount: 12, channel: 'web' });
    expect(String(rows[0].bookingId)).toBe(String(b));
    expect(String(rows[0].ownerId)).toBe(String(owner));
    expect(JSON.stringify(rows[0])).not.toMatch(/@example\.test/); // jamais d'adresse e-mail dans le journal
  });

  test('refus du contrôleur (réservation déjà annulée) : ligne HTTP_400, canal iOS lu sur X-App-Platform', async () => {
    const owner = await mkOwner('OwnA9b');
    const sitter = await mkSitter('SitA9b', 'USD');
    const b = await mkBooking({ ownerId: owner, sitterId: sitter, status: 'cancelled' });
    const r = await request(app).post(`/api/v1/bookings/${b}/create-payment-intent`).set('Authorization', tok(owner, 'owner')).set('X-App-Platform', 'ios').send({});
    expect(r.status).toBe(400);
    const rows = await attempts({ step: 'create-payment-intent' });
    expect(rows[0]).toMatchObject({ code: 'HTTP_400', httpStatus: 400, channel: 'ios' });
    expect(rows[0].message).toMatch(/agreed or accepted/);
  });

  test('confirmation refusée (réservation introuvable) : ligne à l\'étape « confirm » avec l\'intention', async () => {
    const owner = await mkOwner('OwnA9c');
    const ghost = new mongoose.Types.ObjectId();
    const r = await request(app).post(`/api/v1/bookings/${ghost}/confirm-payment/int_0412_x`).set('Authorization', tok(owner, 'owner')).send({});
    expect(r.status).toBe(404);
    const rows = await attempts({ step: 'confirm' });
    expect(rows[0]).toMatchObject({ code: 'HTTP_404', paymentIntentId: 'int_0412_x' });
  });

  test('choix refusé (devise) : ligne « respond » CURRENCY_MISMATCH ; un REFUS de candidature n\'est pas journalisé', async () => {
    const owner = await mkOwner('OwnA9d');
    const pet = (await Pet.collection.insertOne({ ownerId: owner, petName: 'Milo', category: 'cat' })).insertedId;
    const sitter = await mkSitter('Yuju0412', 'KRW', { country: 'KR', dailyRate: 80000 });
    const pid = await mkPost(owner, pet);
    const mkApp = async () => String((await Application.collection.insertOne({
      postId: new mongoose.Types.ObjectId(pid), ownerId: owner, sitterId: sitter, walkerId: null, status: 'pending', petIds: [pet],
      serviceDate: new Date(Date.now() + 20 * 86400000), startDate: new Date(Date.now() + 20 * 86400000), endDate: new Date(Date.now() + 44 * 86400000),
      timeSlot: '15:00', serviceType: 'pet_sitting', duration: 24, description: 'Garde',
      pricing: { basePrice: 1542857, pricingTier: 'daily', appliedRate: 80000, totalDays: 24, totalPrice: 1851428, commission: 308571, netPayout: 1542857, commissionRate: 0.2, currency: 'USD', addOns: [], addOnsTotal: 0 },
      createdAt: new Date(), updatedAt: new Date(),
    })).insertedId);
    const appId = await mkApp();
    const r = await respond(owner, appId, 'accept');
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('CURRENCY_MISMATCH');
    const rows = await attempts({ step: 'respond' });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ code: 'CURRENCY_MISMATCH', httpStatus: 409 });
    expect(String(rows[0].applicationId)).toBe(appId);
    // un refus (« reject ») sur une candidature déjà refusée → 409, mais ce n'est pas un choix : rien au journal
    await Attempt.deleteMany({});
    expect((await respond(owner, appId, 'reject')).status).toBe(200);
    expect((await respond(owner, appId, 'reject')).status).toBe(409);
    await wait(200);
    expect(await Attempt.countDocuments({})).toBe(0);
  });

  test('PAYMENT_ATTEMPTS_0412=off : la réponse est la même, rien n\'est écrit', async () => {
    process.env.PAYMENT_ATTEMPTS_0412 = 'off';
    const owner = await mkOwner('OwnA9e', { verified: false });
    const b = await mkBooking({ ownerId: owner, sitterId: await mkSitter('SitA9e', 'USD') });
    const r = await request(app).post(`/api/v1/bookings/${b}/create-payment-intent`).set('Authorization', tok(owner, 'owner')).send({});
    expect(r.status).toBe(403);
    await wait(200);
    expect(await Attempt.countDocuments({})).toBe(0);
  });

  test('admin : GET /admin/payment-attempts-0412 → compteurs par code + dernières lignes ; refusé sans le rôle admin', async () => {
    const owner = await mkOwner('OwnA9f', { verified: false });
    const b = await mkBooking({ ownerId: owner, sitterId: await mkSitter('SitA9f', 'USD') });
    for (let i = 0; i < 2; i += 1) {
      await request(app).post(`/api/v1/bookings/${b}/create-payment-intent`).set('Authorization', tok(owner, 'owner')).send({});
    }
    await attempts({ step: 'create-payment-intent' }, 2);
    // une ligne ancienne (40 jours) ne compte pas sur 30 jours
    await Attempt.collection.insertOne({ step: 'webhook', code: 'INTENT_FAILED', createdAt: new Date(Date.now() - 40 * 86400000) });
    const forbidden = await request(app).get('/api/v1/admin/payment-attempts-0412?days=30').set('Authorization', tok(owner, 'owner'));
    expect(forbidden.status).toBe(403);
    const r = await request(app).get('/api/v1/admin/payment-attempts-0412?days=30').set('Authorization', ADMIN);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ days: 30, total: 2, owners: 1, recording: true, byStep: { 'create-payment-intent': 2 } });
    expect(r.body.byCode).toEqual([expect.objectContaining({ step: 'create-payment-intent', code: 'EMAIL_NOT_VERIFIED', count: 2 })]);
    expect(r.body.rows).toHaveLength(2);
    expect(r.body.rows[0]).toMatchObject({ code: 'EMAIL_NOT_VERIFIED', bookingId: String(b), ownerId: String(owner), currency: 'USD', amount: 12 });
    const wide = await request(app).get('/api/v1/admin/payment-attempts-0412?days=60').set('Authorization', ADMIN);
    expect(wide.body.total).toBe(3);
  });

  test('le journal s\'efface seul : index TTL de 90 jours', () => {
    const ttl = Attempt.schema.path('createdAt').options.expires;
    expect(ttl).toBe(90 * 24 * 3600);
  });
});

describe('A7 — devise du pays', () => {
  const cc = require('../src/utils/countryCurrency');
  const cur = require('../src/utils/applicationCurrency1610');

  test('inscription Google / Apple : devise du pays (ou de l\'indicatif), EUR sans pays connu', () => {
    expect(cc.socialSignupCurrency({ country: 'US' }, 'EUR')).toBe('USD');
    expect(cc.socialSignupCurrency({ country: 'gb' }, 'EUR')).toBe('GBP');
    expect(cc.socialSignupCurrency({ country: '', countryCode: '+1' }, 'EUR')).toBe('USD');
    expect(cc.socialSignupCurrency({ country: 'FR' }, 'EUR')).toBe('EUR');
    expect(cc.socialSignupCurrency({}, 'EUR')).toBe('EUR');
    expect(cc.socialSignupCurrency(undefined, 'EUR')).toBe('EUR');
    process.env.SOCIAL_SIGNUP_CURRENCY_0412 = 'off';
    expect(cc.socialSignupCurrency({ country: 'US' }, 'EUR')).toBe('EUR');
  });

  test('le contrôleur d\'inscription Google ET Apple utilise bien cette déduction', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../src/controllers/authController.js'), 'utf8');
    expect(src.match(/let baseCurrency = socialSignupCurrency\(user, DEFAULT_CURRENCY\);/g)).toHaveLength(2);
    expect(src).not.toMatch(/let baseCurrency = DEFAULT_CURRENCY;/);
  });

  test('comparaison symétrique : propriétaire resté en EUR aux États-Unis + gardien en USD → accepté, en USD', async () => {
    const r = await cur.checkCurrencies({ currency: 'EUR', country: 'US' }, { currency: 'USD' });
    expect(r).toMatchObject({ ok: true, ownerCurrency: 'USD', ownerStored: 'EUR', ownerInferred: true, providerCurrency: 'USD' });
    // indicatif seul
    expect(await cur.checkCurrencies({ currency: 'EUR', countryCode: '+1' }, { currency: 'USD' })).toMatchObject({ ok: true, ownerInferred: true });
  });
  test('rien de ce qui passait avant n\'est refusé : la devise STOCKÉE garde la priorité', async () => {
    // propriétaire EUR (pays US) + gardien réellement en EUR (France) : passait avant, passe toujours, en EUR
    expect(await cur.checkCurrencies({ currency: 'EUR', country: 'US' }, { currency: 'EUR', country: 'FR' }))
      .toMatchObject({ ok: true, ownerCurrency: 'EUR', ownerInferred: false, reason: 'same' });
    // devise explicite du propriétaire (USD en France) : jamais « corrigée »
    expect(await cur.checkCurrencies({ currency: 'USD', country: 'FR' }, { currency: 'EUR', country: 'FR' }))
      .toMatchObject({ ok: false, ownerCurrency: 'USD', ownerInferred: false });
    // toujours refusé : wons contre dollars
    expect(await cur.checkCurrencies({ currency: 'EUR', country: 'US' }, { currency: 'KRW' })).toMatchObject({ ok: false, providerCurrency: 'KRW' });
  });
  test('OWNER_CURRENCY_INFER_0412=off : retour au contrôle d\'avant', async () => {
    process.env.OWNER_CURRENCY_INFER_0412 = 'off';
    expect(await cur.checkCurrencies({ currency: 'EUR', country: 'US' }, { currency: 'USD' })).toMatchObject({ ok: false, ownerCurrency: 'EUR', providerCurrency: 'USD' });
  });

  test('bout en bout : candidature chiffrée en USD, choix accepté, réservation en USD ; le compte n\'est pas modifié', async () => {
    const owner = await mkOwner('Googleowner', { currency: 'EUR', country: 'US' });
    const pet = (await Pet.collection.insertOne({ ownerId: owner, petName: 'Rex', category: 'dog' })).insertedId;
    const sitter = await mkSitter('SitA7', 'USD');
    const a = await applyTo(owner, pet, await mkPost(owner, pet), sitter);
    expect(a.status).toBe(201);
    expect(a.body.application.pricing.currency).toBe('USD');
    const r = await respond(owner, a.body.application.id || a.body.application._id, 'accept');
    expect(r.status).toBe(200);
    const bk = await Booking.findOne({ ownerId: owner }).lean();
    expect(bk.pricing.currency).toBe('USD');
    expect((await Owner.findById(owner).lean()).currency).toBe('EUR'); // aucune donnée existante modifiée
  });

  test('ancienne candidature chiffrée en EUR pour un gardien en USD : le choix reste refusé (pas de prix faux)', async () => {
    const owner = await mkOwner('Googleowner2', { currency: 'EUR', country: 'US' });
    const pet = (await Pet.collection.insertOne({ ownerId: owner, petName: 'Rex', category: 'dog' })).insertedId;
    const sitter = await mkSitter('SitA7b', 'USD');
    const pid = await mkPost(owner, pet);
    const appId = String((await Application.collection.insertOne({
      postId: new mongoose.Types.ObjectId(pid), ownerId: owner, sitterId: sitter, walkerId: null, status: 'pending', petIds: [pet],
      serviceDate: new Date(Date.now() + 20 * 86400000), startDate: new Date(Date.now() + 20 * 86400000), endDate: new Date(Date.now() + 44 * 86400000),
      timeSlot: '15:00', serviceType: 'pet_sitting', duration: 24, description: 'Garde',
      pricing: { basePrice: 960, pricingTier: 'daily', appliedRate: 40, totalDays: 24, totalPrice: 1152, commission: 192, netPayout: 960, commissionRate: 0.2, currency: 'EUR', addOns: [], addOnsTotal: 0 },
      createdAt: new Date(), updatedAt: new Date(),
    })).insertedId);
    const r = await respond(owner, appId, 'accept');
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ code: 'CURRENCY_MISMATCH', ownerCurrency: 'EUR', providerCurrency: 'USD' });
    expect(await Booking.countDocuments({ ownerId: owner })).toBe(0);
  });
});

describe('A8 — PayPal pour un promeneur', () => {
  test('réservation de promenade (walkerId, pas de sitterId) : 200 au lieu de 500, le promeneur est transmis', async () => {
    const owner = await mkOwner('OwnA8');
    const walker = (await Walker.collection.insertOne({ name: 'Paul', email: 'paul-0412@example.test', status: 'active', verified: true, currency: 'USD' })).insertedId;
    const b = await mkBooking({ ownerId: owner, walkerId: walker, sitterId: null, serviceType: 'dog_walking' });
    const r = await request(app).post(`/api/v1/bookings/${b}/paypal/create-order`).set('Authorization', tok(owner, 'owner')).send({});
    expect(r.status).toBe(200);
    expect(r.body.orderId).toBe('ORDER-0412');
    expect(mockPaypal.calls).toHaveLength(1);
    expect(mockPaypal.calls[0].sitterId).toBe(String(walker));
    expect((await Booking.findById(b).lean()).paypalOrderId).toBe('ORDER-0412');
  });
  test('réservation de garde : inchangé', async () => {
    const owner = await mkOwner('OwnA8b');
    const sitter = await mkSitter('SitA8b', 'USD');
    const b = await mkBooking({ ownerId: owner, sitterId: sitter });
    const r = await request(app).post(`/api/v1/bookings/${b}/paypal/create-order`).set('Authorization', tok(owner, 'owner')).send({});
    expect(r.status).toBe(200);
    expect(mockPaypal.calls[0].sitterId).toBe(String(sitter));
  });
});

describe('A6 — pays de la page de paiement', () => {
  const bridge = require('../src/routes/airwallexBridgeRoutes');
  const countryIn = (html) => (html.match(/var COUNTRY\s*=\s*"([A-Z]{2})"/) || [])[1];

  test('déduction pure : USD → US, GBP → GB, CHF → CH, EUR → FR ; un pays fourni reste prioritaire', () => {
    expect(bridge.bridgeCountry0412('', 'USD')).toBe('US');
    expect(bridge.bridgeCountry0412(undefined, 'gbp')).toBe('GB');
    expect(bridge.bridgeCountry0412(undefined, 'CHF')).toBe('CH');
    expect(bridge.bridgeCountry0412(undefined, 'EUR')).toBe('FR');
    expect(bridge.bridgeCountry0412(undefined, 'XXX')).toBe('FR');
    expect(bridge.bridgeCountry0412('de', 'USD')).toBe('DE');
  });
  test('page servie : devise USD sans pays → US (avant : FR)', async () => {
    const r = await request(app).get('/api/v1/airwallex/checkout?intent=int_a6&secret=s3cret&currency=USD');
    expect(r.status).toBe(200);
    expect(countryIn(r.text)).toBe('US');
  });
  test('ni devise ni pays dans l\'URL : devise lue sur la réservation de l\'intention', async () => {
    const owner = await mkOwner('OwnA6');
    await mkBooking({ ownerId: owner, sitterId: await mkSitter('SitA6', 'USD'), airwallexPaymentIntentId: 'int_a6_booking' });
    const r = await request(app).get('/api/v1/airwallex/checkout?intent=int_a6_booking&secret=s3cret');
    expect(countryIn(r.text)).toBe('US');
    const unknown = await request(app).get('/api/v1/airwallex/checkout?intent=int_a6_inconnue&secret=s3cret');
    expect(countryIn(unknown.text)).toBe('FR');
  });
  test('pays fourni par le client : respecté ; coupe-circuit : FR comme avant', async () => {
    const r = await request(app).get('/api/v1/airwallex/checkout?intent=int_a6&secret=s3cret&currency=USD&country=CA');
    expect(countryIn(r.text)).toBe('CA');
    process.env.BRIDGE_COUNTRY_FROM_CURRENCY_0412 = 'off';
    const off = await request(app).get('/api/v1/airwallex/checkout?intent=int_a6&secret=s3cret&currency=USD');
    expect(countryIn(off.text)).toBe('FR');
  });
});

describe('A5 — état réel du paiement', () => {
  test('GET /bookings/:id/payment-status : paid=false puis settling=true (Airwallex dit réussi) puis paid=true', async () => {
    const owner = await mkOwner('OwnA5');
    const sitter = await mkSitter('SitA5', 'USD');
    const b = await mkBooking({ ownerId: owner, sitterId: sitter, airwallexPaymentIntentId: 'int_a5' });
    const get = () => request(app).get(`/api/v1/bookings/${b}/payment-status`).set('Authorization', tok(owner, 'owner'));
    let r = await get();
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ paid: false, settling: false, paymentStatus: 'pending', status: 'agreed' });
    mockPi.status = 'SUCCEEDED'; // le prestataire de paiement a encaissé, le serveur n'a pas encore marqué la réservation
    r = await get();
    expect(r.body).toMatchObject({ paid: false, settling: true });
    await Booking.updateOne({ _id: b }, { $set: { status: 'paid', paymentStatus: 'paid', paidAt: new Date() } }); // webhook OU confirmation
    r = await get();
    expect(r.body).toMatchObject({ paid: true, settling: false, paymentStatus: 'paid', status: 'paid' });
    // le prestataire choisi peut lire, un inconnu non
    expect((await request(app).get(`/api/v1/bookings/${b}/payment-status`).set('Authorization', tok(sitter, 'sitter'))).status).toBe(200);
    expect((await request(app).get(`/api/v1/bookings/${b}/payment-status`).set('Authorization', tok(await mkOwner('Autre'), 'owner'))).status).toBe(403);
  });
});
