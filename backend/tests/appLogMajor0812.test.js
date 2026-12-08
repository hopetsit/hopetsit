// 0812 (BOB, Daniel : « les erreurs à traiter, ça devrait être juste les trucs majeurs ») — filtre final du journal
// de l'app. Les cas viennent du VRAI journal des 07-08/12 (version publiée : 657).
const { minorReason0812 } = require('../src/services/appLog655');

const LATEST = 657;
const row = (o) => ({ kind: 'bug', accounts: 1, userAccounts: 1, accounts24h: 1, userAccounts24h: 1, count24h: 1, builds: [657], ...o });

describe('0812 — « à traiter » = seulement le grave', () => {
  let saved;
  beforeEach(() => { saved = process.env.APP_LOG_MAJOR_0812; delete process.env.APP_LOG_MAJOR_0812; });
  afterEach(() => { if (saved === undefined) delete process.env.APP_LOG_MAJOR_0812; else process.env.APP_LOG_MAJOR_0812 = saved; });

  test('vrai propriétaire bloqué : « Message » PawMap refusé 3 fois en 24 h (874c38a7) → grave', () => {
    expect(minorReason0812(row({ code: 'API_400', route: '/conversations/start', status: 400, screen: 'pawmap', count24h: 3, builds: [656] }), { latest: LATEST })).toBe('');
  });

  test('3 gardiens, version 655 seulement (deux builds de retard) → mineur « ancienne_version »', () => {
    expect(minorReason0812(row({ code: 'ERROR_SHOWN', screen: 'accueil_gardien', accounts: 3, accounts24h: 3, count24h: 7, builds: [655] }), { latest: LATEST })).toBe('ancienne_version');
  });

  test('la même erreur sur 655 ET 657 n\'est pas « ancienne »', () => {
    expect(minorReason0812(row({ code: 'ERROR_SHOWN', accounts: 3, accounts24h: 3, builds: [657, 655] }), { latest: LATEST })).toBe('');
  });

  test('robots de test des stores (sans compte) : adresse invalide ×12, connexion 504 → mineur « sans_compte »', () => {
    expect(minorReason0812(row({ code: 'API_400', route: '/geo/place', status: 400, accounts: 1, userAccounts: 0, accounts24h: 1, userAccounts24h: 0, count24h: 12 }), { latest: LATEST })).toBe('sans_compte');
    expect(minorReason0812(row({ code: 'API_504', route: '/auth/login', status: 504, accounts: 1, userAccounts: 0, accounts24h: 1, userAccounts24h: 0 }), { latest: LATEST })).toBe('sans_compte');
  });

  test('mauvais code à l\'inscription, une fois, sans compte → mineur', () => {
    expect(minorReason0812(row({ code: 'API_400', route: '/auth/email-first/check', status: 400, accounts: 1, userAccounts: 0, accounts24h: 1, userAccounts24h: 0 }), { latest: LATEST })).toBe('sans_compte');
  });

  test('connexion Google : 1 échec = mineur, 3 échecs en 24 h = grave', () => {
    expect(minorReason0812(row({ code: 'SIGNIN_GOOGLE_FAILED', accounts: 0, accounts24h: 0, count24h: 1 }), { latest: LATEST })).toBe('isole');
    expect(minorReason0812(row({ code: 'SIGNIN_GOOGLE_FAILED', accounts: 0, accounts24h: 0, count24h: 3 }), { latest: LATEST })).toBe('');
  });

  test('erreur isolée d\'un vrai compte (1 fois) → mineur « isole » ; 3 comptes → grave', () => {
    expect(minorReason0812(row({ code: 'ERROR_SHOWN', screen: 'profil' }), { latest: LATEST })).toBe('isole');
    expect(minorReason0812(row({ code: 'ERROR_SHOWN', screen: 'profil', accounts: 3, accounts24h: 3, count24h: 3 }), { latest: LATEST })).toBe('');
  });

  test('sans compte : 4 téléphones = mineur, 5 téléphones en 24 h = grave (inscription en panne)', () => {
    expect(minorReason0812(row({ code: 'API_400', route: '/auth/email-first/start', status: 400, accounts: 4, userAccounts: 0, accounts24h: 4, userAccounts24h: 0 }), { latest: LATEST })).toBe('sans_compte');
    expect(minorReason0812(row({ code: 'API_400', route: '/auth/email-first/start', status: 400, accounts: 5, userAccounts: 0, accounts24h: 5, userAccounts24h: 0 }), { latest: LATEST })).toBe('');
  });

  test('écran de connexion, 2 téléphones sans compte, 6 fois (be98d98a) → mineur', () => {
    expect(minorReason0812(row({ code: 'ERROR_SHOWN', screen: 'connexion', accounts: 4, userAccounts: 0, accounts24h: 2, userAccounts24h: 0, count24h: 6, builds: [656] }), { latest: LATEST })).toBe('sans_compte');
  });

  test('argent : dès la 1re fois, même sans compte ou sur une vieille version', () => {
    expect(minorReason0812(row({ code: 'API_400', route: '/bookings/abc/pay', status: 400, builds: [640] }), { latest: LATEST })).toBe('');
    expect(minorReason0812(row({ code: 'ERROR_SHOWN', screen: 'paiement_reservation', accounts: 0, accounts24h: 0 }), { latest: LATEST })).toBe('');
    expect(minorReason0812(row({ code: 'API_400', route: '/wallet/withdraw', status: 400 }), { latest: LATEST })).toBe('');
  });

  test('erreur 500 du serveur : dès la 1re fois', () => {
    expect(minorReason0812(row({ code: 'API_500', route: '/posts', status: 500, accounts: 0, accounts24h: 0, builds: [650] }), { latest: LATEST })).toBe('');
  });

  test('lignes marquées « panne du serveur » par les règles 0712 : jamais déclassées', () => {
    expect(minorReason0812(row({ code: 'API_504', status: 504, accounts: 0, together0712: { accounts: 3 } }), { latest: LATEST })).toBe('');
    expect(minorReason0812(row({ code: 'ERROR_SHOWN', afterOffline0712: true }), { latest: LATEST })).toBe('');
  });

  test('version publiée illisible : la règle « ancienne version » est sautée', () => {
    expect(minorReason0812(row({ accounts: 3, accounts24h: 3, builds: [600] }), { latest: null })).toBe('');
  });

  test('coupe-circuit APP_LOG_MAJOR_0812=off : retour à la règle d\'avant (rien n\'est déclassé)', () => {
    process.env.APP_LOG_MAJOR_0812 = 'off';
    expect(minorReason0812(row({ accounts: 0, accounts24h: 0 }), { latest: LATEST })).toBe('');
  });
});

// ZOE 0812 — contrôle indépendant : le filtre BRANCHÉ dans adminList (base en mémoire), carte « À traiter » comprise.
describe('0812 — adminList de bout en bout (filtre allumé)', () => {
  const mongoose = require('mongoose');
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const log = require('../src/services/appLog655');
  let mongo; let AppLog655; let AppVersionConfig;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    ({ AppLog655 } = require('../src/models/AppLog655'));
    AppVersionConfig = require('../src/models/AppVersionConfig');
  }, 120000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
  beforeEach(async () => { delete process.env.APP_LOG_MAJOR_0812; await AppLog655.deleteMany({}); await AppVersionConfig.deleteMany({}); });

  const at = new Date(Date.now() - 5 * 60000);
  const doc = (fp, who, o = {}) => ({ fp, who, level: 'error', code: 'API_400', screen: 'profil', route: '/users/me', status: 400, build: 657, platform: 'android', createdAt: at, ...o });
  const seed = () => AppLog655.insertMany([
    doc('isole', 'u:aaaaaaaaaaaaaaaaaaaaaaaa'), // 1 vrai compte, 1 fois → mineur
    doc('crash', 'd:0011223344556677', { route: '/posts', status: 500, code: 'API_500' }), // 500 sans compte → grave
    // bug du dernier build iOS (655) chez 3 comptes, alors que Play est à 657 → grave (pas « ancienne version »)
    ...['b', 'c', 'd'].map((x) => doc('ios655', `u:${x.repeat(24)}`, { platform: 'ios', build: 655, route: '/bookings', screen: 'reservations' })),
    // même chose sur Android 655 (Play à 657) → ancienne version
    ...['b', 'c', 'd'].map((x) => doc('and655', `u:${x.repeat(24)}`, { platform: 'android', build: 655, route: '/friends', screen: 'amis' })),
  ]);

  test('carte « À traiter » : seulement le grave, top[0] = une ligne à traiter, raisons posées', async () => {
    await seed();
    await AppVersionConfig.create({ key: 'singleton', android: { latest: 657 }, ios: { latest: 655 } });
    const s = await log.adminList({ days: 7, summary: 1 });
    expect(s.toTreat).toBe(2);
    expect(['crash', 'ios655']).toContain(s.top[0].fingerprint);
    const full = await log.adminList({ days: 7 });
    const by = Object.fromEntries(full.items.map((r) => [r.fingerprint, r]));
    expect(by.isole.toTreat).toBe(false); expect(by.isole.minor0812).toBe('isole');
    expect(by.crash.toTreat).toBe(true);
    expect(by.ios655.toTreat).toBe(true);
    expect(by.and655.minor0812).toBe('ancienne_version');
    expect(by.isole.count24h).toBe(1); expect(by.isole.userAccounts24h).toBe(1); expect(by.crash.userAccounts).toBe(0);
  });

  test('versions illisibles (erreur de lecture) : rien ne casse, la règle « ancienne version » est sautée', async () => {
    await seed();
    const boom = { get android() { throw new Error('lecture'); } };
    const s = await log.adminList({ days: 7, summary: 1 }, { appVersion: boom });
    expect(s.toTreat).toBe(3); // crash + ios655 + and655 (3 comptes)
  });

  test('aucun réglage de version en base : lecture seule (rien n\'est créé), règle sautée', async () => {
    await seed();
    const s = await log.adminList({ days: 7, summary: 1 });
    expect(s.toTreat).toBe(3);
    expect(await AppVersionConfig.countDocuments({})).toBe(0);
  });

  test('coupe-circuit APP_LOG_MAJOR_0812=off : 4 lignes à traiter comme avant', async () => {
    await seed();
    process.env.APP_LOG_MAJOR_0812 = 'off';
    const s = await log.adminList({ days: 7, summary: 1 });
    expect(s.toTreat).toBe(4);
  });
});

test('ZOE 0812 — écrans IBAN et factures = argent : grave dès la 1re fois', () => {
  const { minorReason0812: m } = require('../src/services/appLog655');
  for (const screen of ['iban_setup_screen', 'sitter_iban_screen', 'invoice_pdf_generator']) {
    expect(m({ kind: 'bug', code: 'LOAD_FAILED', screen, accounts: 1, userAccounts: 1, accounts24h: 1, userAccounts24h: 1, count24h: 1, builds: [657] }, { latest: 657 })).toBe('');
  }
});

test('ZOE 0812 — version par plateforme : la plus basse des plateformes de la ligne', () => {
  const { latestFor0812: f, latestByPlatform0812: g } = require('../src/services/appLog655');
  const cfg = g({ android: { latest: 657 }, ios: { latest: 655 } });
  expect(f({ platforms: ['ios'] }, cfg)).toBe(655);
  expect(f({ platforms: ['android'] }, cfg)).toBe(657);
  expect(f({ platforms: ['android', 'ios'] }, cfg)).toBe(655);
  expect(f({ platforms: ['web'] }, cfg)).toBe(null);
  expect(f({ platforms: ['ios'] }, g({ android: { latest: 657 }, ios: { latest: 0 } }))).toBe(null);
  expect(f({ platforms: ['ios'] }, g(null))).toBe(null);
});
