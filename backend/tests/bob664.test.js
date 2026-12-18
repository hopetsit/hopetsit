// 664 (BOB, essai de Daniel du 13/12/2026) — les 3 lignes « à traiter » de l'admin, la liste qui ne les montrait pas,
// et le niveau « time-sensitive » des push iPhone.
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { apsUrgency664, URGENT_TYPES_664 } = require('../src/utils/pushUrgency664');

describe('664 — push iPhone « time-sensitive »', () => {
  afterEach(() => { delete process.env.PUSH_URGENCY_664; });
  test.each(['application_new', 'price_offer_2211', 'application_accepted', 'BOOKING_MUTUALLY_ACCEPTED', 'booking_paid', 'handover_pickup_soon'])(
    '%s : quelqu\'un attend → passe le mode de concentration', (t) => {
      expect(apsUrgency664(t)).toEqual({ 'interruption-level': 'time-sensitive' });
    });
  test.each(['new_request_nearby', 'sitter_invite_1610', 'post_published_617', 'NEW_MESSAGE', 'review_request_617', 'live_still_active', 'friend_request_received', '', undefined])(
    '%s : annonce, relance, message → notification ordinaire', (t) => {
      expect(apsUrgency664(t)).toEqual({});
    });
  test('chaque type urgent existe vraiment dans les textes envoyés (ou est émis en dur)', () => {
    const keys = new Set(Object.keys({ ...require('../src/locales/fr/notifications.json'), ...require('../src/utils/preMeetText667').catalogFor('fr') }).map((k) => k.toLowerCase()));
    const missing = [...URGENT_TYPES_664].filter((t) => !keys.has(t) && !['price_offer_2211', 'payment_failed'].includes(t));
    expect(missing).toEqual([]);
  });
  test('coupe-circuit PUSH_URGENCY_664=off', () => {
    process.env.PUSH_URGENCY_664 = 'off';
    expect(apsUrgency664('booking_paid')).toEqual({});
  });
});

describe('664 — base en mémoire', () => {
  let mongo; let AppLog655; let Owner; let Sitter; let Walker; let log;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    ({ AppLog655 } = require('../src/models/AppLog655'));
    Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Walker = require('../src/models/Walker');
    log = require('../src/services/appLog655');
  }, 120000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
  beforeEach(async () => { await Promise.all([AppLog655.deleteMany({}), Owner.deleteMany({}), Sitter.deleteMany({}), Walker.deleteMany({})]); });

  const at = new Date(Date.now() - 5 * 60000);
  const id = (n) => n.toString(16).padStart(24, '0');
  const doc = (fp, uid, o = {}) => ({ fp, who: `u:${uid}`, userId: uid, userRole: 'owner', level: 'warn', code: 'LOAD_FAILED', screen: 'paiement', route: '', build: 663, platform: 'ios', message: 'ApiException(404)', createdAt: at, ...o });

  test('« 3 à traiter » annoncées = 3 lignes montrées, en tête, même derrière 400 lignes plus fréquentes', async () => {
    const rows = [];
    for (let i = 0; i < 400; i += 1) {
      for (const n of [1, 2]) rows.push(doc(`bruit${i}`, id(n), { code: 'TIMEOUT', route: `/r${i}`, message: 'GET → TIMEOUT', screen: 'profil' }));
    }
    rows.push(doc('a-traiter-1', id(9)), doc('a-traiter-2', id(9), { route: '/wallet/withdraw', status: 400 }), doc('a-traiter-3', id(9), { route: '/posts', status: 500, code: 'API_500' }));
    await AppLog655.insertMany(rows);
    const out = await log.adminList({ days: 7 });
    const shown = out.items.filter((r) => r.toTreat);
    expect(out.toTreat).toBeGreaterThan(0);
    expect(shown.length).toBe(out.toTreat);
    expect(out.items.slice(0, shown.length).every((r) => r.toTreat)).toBe(true);
  });

  test('compte suspendu qui reçoit 401 : refus voulu, plus « à traiter » ; le même 401 chez un compte actif reste à traiter', async () => {
    await Owner.collection.insertMany([
      { _id: new mongoose.Types.ObjectId(id(21)), status: 'suspended', email: 'a@x.test' },
      { _id: new mongoose.Types.ObjectId(id(22)), status: 'active', email: 'b@x.test' },
    ]);
    const o = { message: 'ApiException(401)' };
    await AppLog655.insertMany([
      doc('suspendu', id(21), o), doc('suspendu', id(21), o), doc('suspendu', id(21), o),
      doc('actif', id(22), o), doc('actif', id(22), o), doc('actif', id(22), o),
      doc('melange', id(21), o), doc('melange', id(22), o), doc('melange', id(22), o),
    ]);
    const by = Object.fromEntries((await log.adminList({ days: 7 })).items.map((r) => [r.fingerprint, r]));
    expect(by.suspendu.toTreat).toBe(false);
    expect(by.suspendu.blocked664).toBe(true);
    expect(by.actif.toTreat).toBe(true);
    expect(by.melange.toTreat).toBe(true);
  });

  test('16/12 — bandeau « chargement impossible » d\'un compte suspendu : plus « à traiter » ; chez un compte actif, si', async () => {
    await Owner.collection.insertMany([
      { _id: new mongoose.Types.ObjectId(id(51)), status: 'suspended', email: 'c@x.test' },
      { _id: new mongoose.Types.ObjectId(id(52)), status: 'active', email: 'd@x.test' },
    ]);
    const o = { level: 'error', code: 'ERROR_SHOWN', screen: 'accueil_proprietaire', message: 'common_error / my_pets_load_error' };
    await AppLog655.insertMany([
      doc('b-suspendu', id(51), o), doc('b-suspendu', id(51), o), doc('b-suspendu', id(51), o),
      doc('b-actif', id(52), o), doc('b-actif', id(52), o), doc('b-actif', id(52), o),
    ]);
    const by = Object.fromEntries((await log.adminList({ days: 7 })).items.map((r) => [r.fingerprint, r]));
    expect(by['b-suspendu'].toTreat).toBe(false);
    expect(by['b-actif'].toTreat).toBe(true);
  });

  test('16/12 — paiement d\'identité quitté : 9 comptes = étape normale, 10 = à traiter ; carte refusée = à traiter', async () => {
    const o = (m) => ({ level: 'error', code: 'ERROR_SHOWN', screen: 'kyc_verification', message: m });
    const left = o('kyc_payment_canceled_title / kyc_payment_canceled_retry');
    const n = (fp, k, x) => Array.from({ length: k }, (_, i) => doc(fp, id(100 + i), x));
    await AppLog655.insertMany([...n('neuf', 9, left), ...n('dix', 10, left), ...n('refus', 3, o('aff663_bk_payment_failed / kyc_payment_canceled_retry'))]);
    const by = Object.fromEntries((await log.adminList({ days: 7 })).items.map((r) => [r.fingerprint, r]));
    expect(by.neuf).toMatchObject({ toTreat: false, kind: 'expected' });
    expect(by.dix.toTreat).toBe(true);
    expect(by.refus.toTreat).toBe(true);
  });

  test('taux de commission : fiche ouverte avec l\'id de l\'AUTRE profil → 200 avec le vrai taux ; inconnu → 404', async () => {
    const { getProviderCommissionRate } = require('../src/controllers/pricingController');
    await Walker.collection.insertOne({ _id: new mongoose.Types.ObjectId(id(31)), isTopWalker: true });
    const call = async (query) => {
      const res = { statusCode: 200 };
      res.status = (c) => { res.statusCode = c; return res; };
      res.json = (b) => { res.body = b; return res; };
      await getProviderCommissionRate({ query }, res);
      return res;
    };
    const r = await call({ providerId: id(31), role: 'sitter' });
    expect(r.statusCode).toBe(200);
    expect(r.body).toEqual({ providerId: id(31), role: 'walker', isTopProvider: true, commissionRate: 0.15 });
    expect((await call({ providerId: id(99), role: 'sitter' })).statusCode).toBe(404);
  });
});
