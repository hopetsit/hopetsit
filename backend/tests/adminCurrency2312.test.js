// 2312 (BOB, ordre de Daniel : bug de devise d'une gardienne de Paris inscrite par Apple, profil en USD) —
// POST /admin/currency2312/:role/:id : remettre la devise d'un profil. Simulation par défaut, refus dès qu'il existe
// de l'argent ou un engagement dans l'ancienne devise, ou quand le lieu de vie dit une autre devise.
// Vraie base Mongo en mémoire, vraie route ; seule l'authentification est simulée.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role)
    ? next() : res.status(403).json({ error: 'forbidden' })),
  optionalAuth: (req, res, next) => next(),
}));

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let Sitter; let Walker; let Owner; let Application; let Booking;
const ADMIN = { 'x-test-user': 'admin1', 'x-test-role': 'admin' };
const PARIS = { type: 'Point', coordinates: [2.3231, 48.8917], city: 'Paris' };
const NEW_YORK = { type: 'Point', coordinates: [-73.9857, 40.7484], city: 'New York' };
const call = (role, id, body, headers = ADMIN) => request(app).post(`/admin/currency2312/${role}/${id}`).set(headers).send(body);
let n = 0;
const mail = () => `devise2312_${++n}@example.org`;
// Le cas réel : gardienne de Paris, indicatif +33, portefeuille en euros, profil en dollars.
const parisienneEnDollars = (extra = {}) => Sitter.create({
  name: 'Rafaella', email: mail(), password: 'MotDePasse2312!', currency: 'USD', countryCode: '+33', city: 'Paris',
  walletCurrency: 'EUR', walletBalance: 0, dailyRate: 10, location: PARIS, ...extra,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Sitter = require('../src/models/Sitter');
  Walker = require('../src/models/Walker');
  Owner = require('../src/models/Owner');
  Application = require('../src/models/Application');
  Booking = require('../src/models/Booking');
  await Promise.all([Sitter.init(), Walker.init(), Owner.init()]);
  app = express();
  app.use(express.json());
  app.use('/admin/currency2312', require('../src/routes/adminCurrency2312'));
});
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });

test('sans dryRun: false, rien n’est écrit — la réponse dit ce qui changerait', async () => {
  const s = await parisienneEnDollars();
  const r = await call('sitter', s._id, { currency: 'EUR' });
  expect(r.status).toBe(200);
  expect(r.body).toMatchObject({ dryRun: true, changed: true, written: false });
  expect(r.body.before).toMatchObject({ currency: 'USD', effective: 'USD', walletCurrency: 'EUR', placeCurrency: 'EUR' });
  expect(r.body.after.set).toContain('currency');
  expect(r.body.rates).toEqual({ dailyRate: 10 });
  expect((await Sitter.findById(s._id).lean()).currency).toBe('USD');
});

test('dryRun: false : le profil passe en euros, les tarifs ne sont pas convertis', async () => {
  const s = await parisienneEnDollars();
  const r = await call('sitter', s._id, { currency: 'EUR', dryRun: false });
  expect(r.status).toBe(200);
  expect(r.body).toMatchObject({ dryRun: false, changed: true, written: true });
  const d = await Sitter.findById(s._id).lean();
  expect(d.currency).toBe('EUR');
  expect(d.dailyRate).toBe(10);
  expect(d.walletCurrency).toBe('EUR');
  // La devise que l'app affiche et que les candidatures comparent est maintenant l'euro.
  expect(require('../src/utils/serviceCurrency667').currencyOfProfile(d)).toBe('EUR');
  // Rejouer ne change plus rien.
  const again = await call('sitter', s._id, { currency: 'EUR', dryRun: false });
  expect(again.body).toMatchObject({ changed: false, written: false });
});

test('retour arrière : le même appel avec l’ancienne devise (force, car le lieu dit EUR)', async () => {
  const s = await parisienneEnDollars();
  await call('sitter', s._id, { currency: 'EUR', dryRun: false });
  const sans = await call('sitter', s._id, { currency: 'USD', dryRun: false });
  expect(sans.status).toBe(409);
  expect(sans.body.code).toBe('PLACE_MISMATCH');
  const avec = await call('sitter', s._id, { currency: 'USD', dryRun: false, force: true });
  expect(avec.status).toBe(200);
  expect((await Sitter.findById(s._id).lean()).currency).toBe('USD');
});

test('refus : le lieu de vie dit une autre devise (gardien de New York qu’on voudrait passer en euros)', async () => {
  const s = await Sitter.create({ name: 'Nieheem', email: mail(), password: 'MotDePasse2312!', currency: 'USD', countryCode: '+1', location: NEW_YORK });
  const r = await call('sitter', s._id, { currency: 'EUR', dryRun: false });
  expect(r.status).toBe(409);
  expect(r.body.code).toBe('PLACE_MISMATCH');
  expect((await Sitter.findById(s._id).lean()).currency).toBe('USD');
});

test('refus : portefeuille non vide dans l’ancienne devise', async () => {
  const s = await parisienneEnDollars({ walletCurrency: 'USD', walletBalance: 25 });
  const r = await call('sitter', s._id, { currency: 'EUR', dryRun: false });
  expect(r.status).toBe(409);
  expect(r.body.code).toBe('WALLET_NOT_EMPTY');
  const d = await Sitter.findById(s._id).lean();
  expect(d.currency).toBe('USD');
  expect(d.walletCurrency).toBe('USD');
});

test('refus : une candidature en attente existe déjà', async () => {
  const s = await parisienneEnDollars();
  const o = await Owner.create({ name: 'Camille', email: mail(), password: 'MotDePasse2312!' });
  await Application.collection.insertOne({ sitterId: s._id, walkerId: null, ownerId: o._id, status: 'pending', createdAt: new Date(), updatedAt: new Date() });
  const r = await call('sitter', s._id, { currency: 'EUR', dryRun: false });
  expect(r.status).toBe(409);
  expect(r.body.code).toBe('OPEN_APPLICATIONS');
  expect(r.body.facts.openApplications).toBe(1);
  expect((await Sitter.findById(s._id).lean()).currency).toBe('USD');
});

test('refus : une réservation en cours existe', async () => {
  const s = await parisienneEnDollars();
  const o = await Owner.create({ name: 'Camille', email: mail(), password: 'MotDePasse2312!' });
  await Booking.collection.insertOne({ sitterId: s._id, walkerId: null, ownerId: o._id, status: 'paid', createdAt: new Date(), updatedAt: new Date() });
  const r = await call('sitter', s._id, { currency: 'EUR', dryRun: false });
  expect(r.status).toBe(409);
  expect(r.body.code).toBe('OPEN_BOOKINGS');
  expect((await Sitter.findById(s._id).lean()).currency).toBe('USD');
});

test('promeneur : la devise du profil et celle de chaque tarif de balade changent ensemble', async () => {
  const w = await Walker.create({
    name: 'Paul', email: mail(), password: 'MotDePasse2312!', currency: 'USD', countryCode: '+33', location: PARIS,
    walkRates: [{ durationMinutes: 30, basePrice: 12, currency: 'USD', enabled: true }, { durationMinutes: 60, basePrice: 18, currency: 'USD', enabled: true }],
  });
  const r = await call('walker', w._id, { currency: 'EUR', dryRun: false });
  expect(r.status).toBe(200);
  const d = await Walker.findById(w._id).lean();
  expect(d.currency).toBe('EUR');
  expect(d.walkRates.map((x) => x.currency)).toEqual(['EUR', 'EUR']);
  expect(d.walkRates.map((x) => x.basePrice)).toEqual([12, 18]);
});

test('entrées refusées : devise inconnue, rôle inconnu, id invalide, compte introuvable, non-admin', async () => {
  const s = await parisienneEnDollars();
  expect((await call('sitter', s._id, { currency: 'PLN' })).status).toBe(400);
  expect((await call('sitter', s._id, {})).status).toBe(400);
  expect((await call('admin', s._id, { currency: 'EUR' })).status).toBe(400);
  expect((await call('sitter', 'abc', { currency: 'EUR' })).status).toBe(400);
  expect((await call('sitter', new mongoose.Types.ObjectId(), { currency: 'EUR' })).status).toBe(404);
  expect((await call('sitter', s._id, { currency: 'EUR', dryRun: false }, { 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
  expect((await call('sitter', s._id, { currency: 'EUR', dryRun: false }, {})).status).toBe(401);
  expect((await Sitter.findById(s._id).lean()).currency).toBe('USD');
});

// 23/12/2026 — POST /rule : lecture seule, sans aucun compte. Sert à vérifier en production que la règle « la monnaie
// suit le pays » (utils/homeCurrency2312) est en ligne et allumée, sans créer de compte de test.
test('POST /rule : ce que la règle répondrait pour ces valeurs (admin seulement, rien n’est écrit)', async () => {
  const rule = (body, headers = ADMIN) => request(app).post('/admin/currency2312/rule').set(headers).send(body);
  const s = await parisienneEnDollars();
  const a = await rule({ proposed: 'USD', lat: 48.8566, lng: 2.3522, country: '', countryCode: '+33', amounts: true });
  expect(a.status).toBe(200);
  expect(a.body.enabled).toBe(true);
  expect(a.body.home).toMatchObject({ currency: 'EUR', byPoint: 'EUR', byCountry: null, byDial: 'EUR' });
  expect(a.body.decision).toMatchObject({ currency: 'EUR', changed: true, reason: 'point' });
  const b = await rule({ proposed: 'USD', lat: 40.8518, lng: 14.2681, country: 'US', countryCode: '+1' });
  expect(b.body.decision).toMatchObject({ currency: 'USD', changed: false, reason: 'conflict_point_country' });
  const c = await rule({ proposed: 'KRW', lat: 48.8566, lng: 2.3522, country: 'FR', amounts: true });
  expect(c.body.decision).toMatchObject({ currency: 'KRW', changed: false, reason: 'amounts_not_comparable' });
  expect((await rule({})).body.decision).toMatchObject({ changed: false, reason: 'no_proposal' });
  expect((await rule({ proposed: 'USD' }, { 'x-test-user': 'u1', 'x-test-role': 'sitter' })).status).toBe(403);
  expect((await rule({ proposed: 'USD' }, {})).status).toBe(401);
  expect((await Sitter.findById(s._id).lean()).currency).toBe('USD'); // aucun compte touché
});

test('POST /rule : interrupteur coupé, la règle le dit', async () => {
  process.env.HOME_CURRENCY_2312 = 'off';
  try {
    const r = await request(app).post('/admin/currency2312/rule').set(ADMIN).send({ proposed: 'USD', lat: 48.8566, lng: 2.3522, country: 'FR' });
    expect(r.body.enabled).toBe(false);
    expect(r.body.decision).toMatchObject({ currency: 'USD', changed: false, reason: 'off' });
  } finally { delete process.env.HOME_CURRENCY_2312; }
});
