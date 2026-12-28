// BOB (25/12/2026) — onglet admin « Performance & Conversion » : calculs purs, puis les vraies routes sur une base en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const P = require('../src/utils/perf2512');

const NOW = new Date('2026-12-25T11:00:00Z'); // midi à Paris
const DAY = 86400000;
const ago = (d, h = 0) => new Date(NOW.getTime() - d * DAY - h * 3600000);
const rateOf = (c) => ({ EUR: 1, USD: 1.25 }[c] || null);
const acc = (id, role, email, days, o = {}) => ({ id, role, email, name: 'Nom', createdAt: ago(days), lastSeenAt: null, verified: true, emailProvenAt: null, adLead: false, country: 'FR', city: 'Paris', postalCode: '75016', tokens: 0, devices: [], hasPhoto: true, bio: 'Bonjour', ...o });

/** 4 personnes : Ana (propriétaire + gardienne, a tout fait, 2 réservations payées), Bob (propriétaire, s'arrête à la demande),
 *  Cy (propriétaire inscrit il y a 100 jours, hors période), Dee (gardienne, prestataire des réservations). */
function ds() {
  return {
    accounts: [
      acc('a1', 'owner', 'ana@x.fr', 20, { emailProvenAt: ago(20, -1), devices: [{ platform: 'ios', appBuild: 675, permission: 'authorized', at: ago(19) }], tokens: 1 }),
      acc('a2', 'sitter', 'ANA@x.fr', 10),
      acc('b1', 'owner', 'bob@x.fr', 5, { verified: false, hasPhoto: false, country: 'US', city: 'Dallas', postalCode: '75205', adLead: true }),
      acc('c1', 'owner', 'cy@x.fr', 100, { lastSeenAt: ago(60) }),
      acc('d1', 'sitter', 'dee@x.fr', 40),
    ],
    pets: [{ ownerId: 'a1', createdAt: ago(19) }],
    posts: [{ ownerId: 'a1', createdAt: ago(18) }, { ownerId: 'b1', createdAt: ago(4) }],
    applications: [{ ownerId: 'a1', postId: 'p1', createdAt: ago(18, -2), bookingId: 'k1' }],
    views: [{ ownerId: 'a1', at: ago(17), origin: 'app' }, { ownerId: 'b1', at: ago(3), origin: 'script' }],
    ownerMessages: [{ senderId: 'a1', at: ago(17, -1) }],
    meets: [{ ownerId: 'a1', providerId: 'd1', createdAt: ago(16), startAt: ago(15), durationMin: 30, status: 'ACCEPTED', outcome: '' }],
    bookings: [
      { id: 'k1', ownerId: 'a1', providerId: 'd1', createdAt: ago(14), paidAt: ago(14, -1), status: 'paid', paymentStatus: 'paid', confirmationStatus: 'confirmed', ownerConfirmedAt: ago(10), intent: true, commission: 30, total: 180, currency: 'EUR' },
      { id: 'k2', ownerId: 'a1', providerId: 'd1', createdAt: ago(4), paidAt: ago(4), status: 'paid', paymentStatus: 'paid', confirmationStatus: 'none', intent: true, commission: 5, total: 30, currency: 'USD' },
      { id: 'k3', ownerId: 'b1', providerId: 'zz', createdAt: ago(2), paidAt: ago(2), status: 'paid', paymentStatus: 'paid', commission: 99, total: 500, currency: 'EUR' }, // prestataire interne : ignorée
    ],
    attempts: [],
    sessions: [{ userId: 'a1', at: ago(19), platform: 'ios', appVersion: '23.1.675+675', origin: 'app' }, { userId: 'a1', at: ago(0, 3), platform: 'ios', origin: 'app' }, { userId: 'a2', at: ago(0, 2), platform: 'web', origin: 'web' },
      { userId: 'b1', at: ago(5), platform: 'web', origin: 'web' }, { userId: 'b1', at: ago(1), platform: 'web', origin: 'script' }],
    deletions: [{ deletedAt: ago(3), source: 'user' }, { deletedAt: ago(200), source: 'admin' }],
    spend: [{ day: P.parisDay(ago(3)), amount: 50, currency: 'EUR', campaign: 'own_p16', country: 'FR', city: 'Paris', source: 'meta', installs: 10 }, { day: P.parisDay(ago(2)), amount: 25, currency: 'USD', campaign: 'sf', country: 'US', city: 'Dallas', source: 'meta', installs: null },
      { day: P.parisDay(ago(2)), amount: 9, currency: 'XXX', campaign: 'z', source: 'manuel' }, { day: P.parisDay(ago(200)), amount: 999, currency: 'EUR', campaign: 'vieux', source: 'meta' }],
  };
}
const run = (o = {}) => P.compute(ds(), { period: '30d', now: NOW, rateOf, ...o });

test('périodes à l\'heure de Paris, avec la période d\'avant', () => {
  const b = P.periodBounds('7d', NOW);
  expect([b.fromDay, b.toDay, b.days, b.prev.fromDay, b.prev.toDay]).toEqual(['2026-12-19', '2026-12-25', 7, '2026-12-12', '2026-12-18']);
  expect(new Date(b.to).toISOString()).toBe('2026-12-25T23:00:00.000Z'); // minuit à Paris, heure d'hiver
  expect(new Date(P.periodBounds('custom', NOW, '2026-07-01', '2026-07-02').from).toISOString()).toBe('2026-06-30T22:00:00.000Z'); // heure d'été
  expect(P.periodBounds('yesterday', NOW)).toMatchObject({ fromDay: '2026-12-24', toDay: '2026-12-24', days: 1 });
  expect(P.periodBounds('prevmonth', NOW)).toMatchObject({ fromDay: '2026-11-01', toDay: '2026-11-30', days: 30 });
  expect(P.periodBounds('all', NOW)).toMatchObject({ from: null, prev: null });
  expect(P.periodBounds('custom', NOW, '2026-13-01', 'x').key).toBe('30d'); // dates illisibles : 30 jours
});

test('bloc 2 : une personne à deux profils compte une fois', () => {
  const a = run().current.acquisition;
  expect([a.uniquePeople, a.profiles, a.newPeople, a.newProfiles]).toEqual([4, 5, 2, 3]);
  expect([a.owners.n, a.sitters.n, a.multiProfile.n]).toEqual([2, 1, 1]);
  expect([a.emailVerified.n, a.emailUnverified.n, a.emailVerified.pct]).toEqual([1, 1, 50]);
  expect([a.appOpened.n, a.webOnly.n, a.pushAllowed.n]).toEqual([1, 1, 1]);
  expect([a.profileComplete.n, a.profileIncomplete.n]).toEqual([1, 1]);
  expect([a.ownersWithPet.n, a.ownersWithoutPet.n, a.ownersWithPet.of]).toEqual([1, 1, 2]);
  expect(a.deletions).toEqual({ n: 1, byUser: 1, byAdmin: 0 });
});

test('bloc 3 : tunnel, abandons, délais médians, rencontre à part', () => {
  const f = run().current.funnel;
  const n = Object.fromEntries(f.steps.map((s) => [s.key, s.n]));
  expect(n).toEqual({ signup: 2, email: 1, app: 1, profile: 1, pet: 1, request: 2, application: 1, viewed: 1, chat: 1, meetProposed: 1, meetDone: 1, selected: 1, payStarted: 1, paid: 1, done: 1, paid2: 1 });
  const by = Object.fromEntries(f.steps.map((s) => [s.key, s]));
  expect(by.email).toMatchObject({ pctOfPrev: 50, lost: 1, lostPct: 50, from: 'signup', medianHours: 1, medianFrom: 1 });
  expect(by.selected.from).toBe('pet'); // étape principale : comparée à la précédente étape principale, pas à la rencontre
  expect(by.profile.medianHours).toBeNull(); // aucune date connue : inconnu, jamais 0
  expect(by.application).toMatchObject({ from: 'request', lost: 1 });
  expect(by.paid2.medianHours).toBe(144); // depuis « garde terminée », étape principale précédente
  expect(f.drops[0].lost).toBe(1);
  const sansPlateforme = P.compute({ ...ds(), accounts: ds().accounts.concat([{ id: 'w1', role: 'owner', email: 'web@x.fr', name: 'W', createdAt: ago(2), verified: true, city: 'Paris', country: 'FR', hasPhoto: true, devices: [] }]), sessions: [{ userId: 'w1', at: ago(1), platform: '', origin: 'web' }] }, { period: '7d', now: NOW, rateOf });
  expect(sansPlateforme.current.acquisition.webOnly.n).toBe(1); // session du site sans plateforme : comptée « seulement sur le site »
  expect(f.meeting).toMatchObject({ owners: 1, done: 1, paidAfterMeet: 1, paidRateWithMeet: 100, requestsWithoutMeet: 1, paidRateWithoutMeet: 0 });
});

test('bloc 4 : actifs, inactifs, retours et fidélité ; une session de nos outils ne compte pas', () => {
  const v = run().current.activity;
  expect([v.dau.all, v.dau.owner, v.dau.sitter, v.wau.all, v.mau.all]).toEqual([1, 1, 1, 2, 2]);
  expect([v.inactive7, v.inactive30]).toEqual([2, 2]); // Cy et Dee
  expect(v.neverBack).toEqual({ n: 1, of: 2 }); // Bob n'est jamais revenu (sa session du 2e jour est un script)
  expect(v.retention.find((r) => r.day === 7).all).toEqual({ eligible: 1, back: 1, pct: 100 });
  expect(v.retention.find((r) => r.day === 30).all).toEqual({ eligible: 0, back: 0, pct: null });
  expect(v.loyalty).toMatchObject({ ownersPaid: 1, ownersRepeat: 1, repeatRate: 100, meanDaysBetween: 9.96, sameProvider: 1 });
  expect(v.sessionsPerUser).toBe(2);
});

test('bloc 5 : dépenses converties en euros, devise inconnue signalée, coûts et recettes', () => {
  const m = run().current.money;
  expect([m.total, m.rows, m.installs, m.costPerInstall]).toEqual([70, 3, 10, 7]);
  expect(m.unknownCurrencies).toEqual({ XXX: 9 });
  expect([m.newPeople, m.costPerSignup, m.newOwners, m.costPerOwner, m.requests, m.costPerRequest]).toEqual([2, 35, 2, 35, 2, 35]);
  expect([m.paidBookings, m.revenue, m.costPerPaidBooking, m.roas, m.net]).toEqual([2, 34, 35, 0.49, -36]);
  expect(m.byCity.find((c) => c.city === 'Paris')).toMatchObject({ spend: 50, newOwners: 1, costPerOwner: 50 });
  const pays = P.compute({ ...ds(), spend: [{ day: P.parisDay(ago(3)), amount: 40, currency: 'EUR', country: 'US', city: '', source: 'meta' }] }, { period: '30d', now: NOW, rateOf }).current.money;
  expect(pays.byCity[0]).toMatchObject({ country: 'US', city: '', newOwners: 1, costPerOwner: 40 }); // dépense sans ville : propriétaires du pays
  expect(run({ filters: { campaign: 'sf' } }).current.money.total).toBe(20);
  const none = P.compute({ ...ds(), spend: [] }, { period: '30d', now: NOW, rateOf }).current.money;
  expect([none.hasSpend, none.total, none.roas, none.costPerOwner]).toEqual([false, null, null, null]); // jamais 0 sans donnée
});

test('filtres et comparaison avec la période d\'avant', () => {
  expect(run({ filters: { country: 'US' } }).current.acquisition.newPeople).toBe(1);
  expect(run({ filters: { platform: 'ios' } }).current.acquisition.newPeople).toBe(1);
  expect(run({ filters: { platform: 'web' } }).current.acquisition.newPeople).toBe(1);
  expect(run({ filters: { source: 'paid' } }).current.funnel.owners).toBe(1);
  expect(run({ filters: { path: 'new' } }).current.acquisition.newPeople).toBe(1);
  expect(run({ filters: { version: '675' } }).current.acquisition.newPeople).toBe(1);
  expect(run({ filters: { role: 'sitter', district: '75016' } }).current.acquisition.newPeople).toBe(1);
  const r = run({ period: '7d' });
  expect([r.current.acquisition.newPeople, r.previous.acquisition.newPeople]).toEqual([1, 0]);
  expect(run({ period: 'all' }).previous).toBeNull();
  expect(r.options).toMatchObject({ countries: ['FR', 'US'], campaigns: ['own_p16', 'sf', 'vieux', 'z'], versions: ['675'] });
});

describe('routes', () => {
  const request = require('supertest'); const jwt = require('jsonwebtoken'); const mongoose = require('mongoose');
  const { MongoMemoryServer } = require('mongodb-memory-server');
  let mongo; let app;
  const admin = `Bearer ${jwt.sign({ id: String(new mongoose.Types.ObjectId()), role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
  const owner = `Bearer ${jwt.sign({ id: String(new mongoose.Types.ObjectId()), role: 'owner' }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
  const call = (m, p, body, auth = admin) => { const r = request(app)[m](`/api/v1/admin/perf2512${p}`).set('Authorization', auth); return body ? r.send(body) : r; };
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
    await mongoose.connect(mongo.getUri());
    app = await new Promise((yes, ko) => { const s = require('http').createServer(require('../src/app')).listen(0, '127.0.0.1', () => yes(s)); s.once('error', ko); });
    const db = mongoose.connection.db; const id = () => new mongoose.Types.ObjectId(); const now = new Date();
    const o = id(); const s = id();
    await db.collection('owners').insertMany([{ _id: o, name: 'Max D', email: 'max@x.fr', verified: true, createdAt: now, city: 'Paris', country: 'FR', fcmTokens: ['t'] },
      { _id: id(), name: 'Essai', email: 'x+test@x.fr', verified: true, createdAt: now }, { _id: id(), name: 'Équipe', email: 'e@x.fr', isStaff: true, createdAt: now }]);
    await db.collection('sitters').insertOne({ _id: s, name: 'Dee', email: 'dee@x.fr', verified: true, createdAt: now });
    await db.collection('posts').insertOne({ ownerId: o, postType: 'request', createdAt: now });
    await db.collection('bookings').insertOne({ ownerId: o, sitterId: s, status: 'paid', paymentStatus: 'paid', paidAt: now, createdAt: now, pricing: { commission: 8, totalPrice: 48, currency: 'EUR' } });
  }, 120000);
  afterAll(async () => { if (app) await new Promise((r) => { app.close(r); app.closeAllConnections(); }); await mongoose.disconnect(); if (mongo) await mongo.stop(); });

  test('lecture réservée à l\'admin ; comptes de test et équipe exclus ; aucun nom ni e-mail dans la réponse', async () => {
    expect((await call('get', '?period=today', null, owner)).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/perf2512')).status).toBe(401);
    const r = await call('get', '?period=today&fresh=1&role=pirate');
    expect(r.status).toBe(200);
    expect(r.body.current.acquisition).toMatchObject({ uniquePeople: 2, newPeople: 2 });
    expect(r.body.current.funnel.steps.find((x) => x.key === 'paid').n).toBe(1);
    expect(r.body.current.money).toMatchObject({ revenue: 8, paidBookings: 1, total: null });
    expect(r.body.filters).toEqual({}); // filtre inconnu ignoré
    expect(r.text).not.toMatch(/max@x\.fr|Max D|dee@x\.fr/);
  });
  test('dépenses : saisie, refus clairs, import sans doublon, suppression', async () => {
    const day = P.parisDay(new Date());
    expect((await call('post', '/spend', { day: '25/12', amount: 5 })).status).toBe(400);
    expect((await call('post', '/spend', { day, amount: -1 })).status).toBe(400);
    expect((await call('post', '/spend', { day, amount: 5, currency: 'XXX' })).status).toBe(400);
    expect((await call('post', '/spend', { day, amount: 5 }, owner)).status).toBe(403);
    const one = await call('post', '/spend', { day, amount: '12.5', currency: 'eur', campaign: 'Paris 16e', country: 'fr', city: 'Paris' });
    expect(one.status).toBe(201); expect(one.body.item).toMatchObject({ amount: 12.5, currency: 'EUR', country: 'FR', source: 'manuel', imported: false });
    const rows = [{ day, amount: 10, campaign: 'a', importKey: 'meta:a:' + day, source: 'meta', installs: 3 }, { day, amount: 20, campaign: 'b', importKey: 'meta:b:' + day, source: 'meta' }];
    expect((await call('post', '/spend/import', { rows })).body).toEqual({ created: 2, updated: 0 });
    rows[0].amount = 11;
    expect((await call('post', '/spend/import', { rows })).body).toEqual({ created: 0, updated: 2 });
    const bad = await call('post', '/spend/import', { rows: [rows[0], { day: 'x', amount: 1 }] });
    expect(bad.status).toBe(400); expect(bad.body.lines).toEqual([{ line: 2, error: 'Date attendue : AAAA-MM-JJ.' }]);
    const list = await call('get', '/spend');
    expect(list.body.total).toBe(3);
    const m = (await call('get', '?period=today')).body.current.money;
    expect([m.total, m.installs, m.roas]).toEqual([43.5, 3, 0.18]);
    expect((await call('delete', `/spend/${one.body.item.id}`)).body).toEqual({ deleted: 1 });
    expect((await call('delete', '/spend/nimporte')).status).toBe(400);
    expect((await call('get', '?period=today')).body.current.money.total).toBe(31);
  });
});
