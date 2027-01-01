// 667 (BOB, 18/12) — l'itinéraire vers le lieu de SA rencontre gratuite est gratuit ; rien d'autre ne s'ouvre.
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let PreMeet; let allowed;
const oid = () => new mongoose.Types.ObjectId();
const NOW = Date.parse('2026-12-18T10:00:00Z');
const H = 3600 * 1000;
const PARC = { lat: 48.8796, lng: 2.3090 };
const mk = (extra = {}) => PreMeet.create({ conversationId: oid(), ownerId: oid(), providerId: oid(), providerRole: 'sitter', proposedBy: 'owner',
  status: 'ACCEPTED', startAt: new Date(NOW + 24 * H), durationMin: 30, placeLabel: 'Parc Monceau', ...PARC, ...extra });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  PreMeet = require('../src/models/PreMeet667');
  ({ meetRouteAllowed: allowed } = require('../src/utils/meetRoute667'));
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
afterEach(() => { delete process.env.MEET_ROUTE_667; });

test('propriétaire et prestataire de la rencontre : oui ; un tiers : non', async () => {
  const m = await mk();
  expect(await allowed({ userId: m.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(true);
  expect(await allowed({ userId: m.providerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(true);
  expect(await allowed({ userId: oid(), toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(false);
});
test('seulement vers le lieu de la rencontre (80 m), pas ailleurs', async () => {
  const m = await mk();
  expect(await allowed({ userId: m.ownerId, toLat: PARC.lat + 0.0005, toLng: PARC.lng, now: NOW })).toBe(true); // ~55 m
  expect(await allowed({ userId: m.ownerId, toLat: PARC.lat + 0.01, toLng: PARC.lng, now: NOW })).toBe(false); // ~1,1 km
  expect(await allowed({ userId: m.ownerId, toLat: NaN, toLng: PARC.lng, now: NOW })).toBe(false);
});
test('proposée : oui ; annulée, refusée, expirée : non', async () => {
  for (const [status, ok] of [['PENDING', true], ['RESCHEDULE_PROPOSED', true], ['CANCELLED', false], ['DECLINED', false], ['EXPIRED', false], ['COMPLETED', false]]) {
    const m = await mk({ status });
    expect([status, await allowed({ userId: m.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })]).toEqual([status, ok]);
  }
});
test('jusqu’à 3 heures après la fin, plus ensuite', async () => {
  const m = await mk({ startAt: new Date(NOW - 2 * H) });
  expect(await allowed({ userId: m.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(true);
  const old = await mk({ startAt: new Date(NOW - 5 * H) });
  expect(await allowed({ userId: old.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(false);
});
test('lieu écrit à la main (sans position) : jamais ; coupe-circuit : non', async () => {
  const soon = await mk({ lat: null, lng: null, startAt: new Date(NOW + 2 * H) });
  expect(await allowed({ userId: soon.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(false);
  const n = await mk(); process.env.MEET_ROUTE_667 = 'off';
  expect(await allowed({ userId: n.ownerId, toLat: PARC.lat, toLng: PARC.lng, now: NOW })).toBe(false);
});

describe('676 — rencontre « chez moi » : gratuit vers ce domicile seulement, une fois acceptée', () => {
  const R = require('../src/utils/meetRoute667');
  const ADDR = '12 rue Jean Robert, 75018 Paris'; const HOME = { lat: 48.8871, lng: 2.3572 };
  const now = Date.now();
  let asked; let logs; let spy;
  const mkHome = (extra = {}) => mk({ placeKind: 'home', homeAddress: ADDR, placeLabel: 'Chez Max', lat: null, lng: null, startAt: new Date(now + 24 * H), ...extra });
  const go = (userId, at = HOME, when = now) => allowed({ userId, toLat: at.lat, toLng: at.lng, now: when });
  beforeEach(() => {
    asked = []; logs = [];
    R._test676.reset();
    R._test676.setFetch(async (url) => { asked.push(url); return [{ lat: '40.0', lon: '-3.0', address: { city: 'Ailleurs' } }, { lat: String(HOME.lat), lon: String(HOME.lng), address: { road: 'Rue Jean Robert', house_number: '12' } }]; });
    spy = jest.spyOn(require('../src/utils/logger'), 'warn').mockImplementation((m) => logs.push(String(m)));
  });
  afterEach(() => { spy.mockRestore(); R._test676.reset(); });

  test('acceptée : les deux participants, oui ; un tiers, non', async () => {
    const m = await mkHome();
    expect(await go(m.providerId)).toBe(true);
    expect(await go(m.ownerId)).toBe(true);
    expect(await go(oid())).toBe(false);
    expect(asked.length).toBe(1); // une seule recherche, gardée en mémoire
  });
  test('quelques dizaines de mètres : oui ; une autre destination : non', async () => {
    const m = await mkHome();
    expect(await go(m.providerId, { lat: HOME.lat + 0.0005, lng: HOME.lng })).toBe(true);
    expect(await go(m.providerId, { lat: HOME.lat + 0.002, lng: HOME.lng })).toBe(false);
    expect(await go(m.providerId, PARC)).toBe(false);
  });
  test('en attente, refusée, annulée, expirée, terminée, remplacée : non, et rien n’est cherché', async () => {
    for (const x of [{ status: 'PENDING' }, { status: 'RESCHEDULE_PROPOSED' }, { status: 'DECLINED' }, { status: 'CANCELLED' }, { status: 'EXPIRED' }, { status: 'COMPLETED' }, { status: 'NO_SHOW' }, { active: false }]) {
      const m = await mkHome(x);
      expect([x, await go(m.providerId)]).toEqual([x, false]);
    }
    expect(asked).toEqual([]);
  });
  test('pendant la rencontre : oui ; passée : non', async () => {
    const m = await mkHome({ startAt: new Date(now - 20 * 60000) });
    expect(await go(m.providerId)).toBe(true);
    expect(await go(m.providerId, HOME, now + 11 * 60000)).toBe(false);
  });
  test('adresse introuvable, ville seule ou panne : non, et l’adresse n’est jamais au journal', async () => {
    const m = await mkHome();
    R._test676.setFetch(async () => [{ lat: String(HOME.lat), lon: String(HOME.lng), address: { city: 'Paris' } }]);
    expect(await go(m.providerId)).toBe(false);
    R._test676.reset(); R._test676.setFetch(async (url) => { throw new Error(`échec ${url}`); });
    expect(await go(m.providerId)).toBe(false);
    expect(logs.length).toBe(1);
    expect(logs.join(' ')).not.toMatch(/Jean|75018|rue/i);
  });
  test('coupe-circuit : non', async () => {
    const m = await mkHome(); process.env.MEET_ROUTE_667 = 'off';
    expect(await go(m.providerId)).toBe(false);
  });
  test('deux adresses possibles : la plus proche du propriétaire', async () => {
    const o = await require('../src/models/Owner').collection.insertOne({ name: 'Max', location: { type: 'Point', coordinates: [HOME.lng, HOME.lat] } });
    R._test676.setFetch(async () => [{ lat: '43.3', lon: '5.4', address: { road: 'Rue Jean Robert' } }, { lat: String(HOME.lat), lon: String(HOME.lng), address: { road: 'Rue Jean Robert' } }]);
    const m = await mkHome({ ownerId: o.insertedId });
    expect(await go(m.providerId)).toBe(true);
  });
  test('étage, appartement et code de porte ne sortent pas du serveur', () => {
    expect(R.streetOnly676('12 rue Jean Robert, bât B2, 3e étage, code 45A12, 75018 Paris')).toBe('12 rue Jean Robert, 75018 Paris');
    expect(R.streetOnly676('4200 Main St Apt 4B, Dallas, TX 75201')).toBe('4200 Main St, Dallas, TX 75201');
    expect(R.streetOnly676('4200 Main St #12, Dallas')).toBe('4200 Main St, Dallas');
    for (const a of [ADDR, '10 Floor St, Dallas', 'Calle Mayor 5, 28013 Madrid', '3 rue du Code Civil, Paris']) expect(R.streetOnly676(a)).toBe(a);
  });
});
