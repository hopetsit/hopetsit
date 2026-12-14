// 14/12/2026 (BOB) — retrait de 10 € refusé : province absente de l'adresse (Espagne, Italie) ; et blocages du chat
// comptés comme des bugs dans le Journal de l'app. Réponses Nominatim relevées le 14/12.
process.env.NODE_ENV = 'test';
process.env.AIRWALLEX_CLIENT_ID = 'x'; process.env.AIRWALLEX_API_KEY = 'y';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const pa = require('../src/utils/payoutAddress1412');

const row = (country_code, postcode, l6, l4) => ({ address: { country_code, postcode, 'ISO3166-2-lvl6': l6, 'ISO3166-2-lvl4': l4 } });
// Codes acceptés par Airwallex pour l'Espagne (schéma relu en production le 14/12).
const AWX_ES = 'A|AB|AL|AV|B|BA|BI|BU|C|CA|CC|CE|CO|CR|CS|CU|GC|GI|GR|GU|H|HU|J|L|LE|LO|LU|M|MA|ML|MU|NA|O|OR|P|PM|PO|S|SA|SE|SG|SO|SS|T|TE|TF|TO|V|VA|VI|Z|ZA'.split('|');

describe('province du titulaire', () => {
  let calls;
  const net = (fn) => { calls = []; pa._test.setFetch(async (u) => { calls.push(u); return fn(u); }); };
  afterEach(() => pa._test.setFetch(null));

  test('les 52 préfixes espagnols donnent un code accepté, sans doublon', () => {
    const got = Array.from({ length: 52 }, (_, i) => pa.esProvince(`${String(i + 1).padStart(2, '0')}001`).slice(3));
    expect([...got].sort()).toEqual([...AWX_ES].sort());
  });
  test('code postal saisi : province directe, aucun appel réseau', async () => {
    net(() => null);
    expect(await pa.resolvePayoutAddress({ countryCode: 'ES', postalCode: '03780' })).toMatchObject({ countryCode: 'ES', postalCode: '03780', state: 'ES-A' });
    expect(calls).toEqual([]);
  });
  test('Pego sans code postal (le vrai cas) : 03780 / ES-A, jamais Madrid ; position arrondie', async () => {
    net((u) => (u.includes('/search') ? [row('es', '03780', 'ES-A', 'ES-VC')] : row('es', '03769', 'ES-A', 'ES-VC')));
    expect(await pa.resolvePayoutAddress({ countryCode: 'ES', city: 'Pego', coordinates: [-0.0584209, 38.8428083], residenceCountry: 'ES' })).toMatchObject({ postalCode: '03780', state: 'ES-A' });
    expect(calls.join(' ')).not.toContain('38.8428');
  });
  test('deux villes du même nom : la position tranche', async () => {
    net((u) => (u.includes('/search') ? [row('es', '28001', 'ES-M')] : row('es', '03769', 'ES-A')));
    expect((await pa.resolvePayoutAddress({ countryCode: 'ES', city: 'X', coordinates: [-0.05, 38.84] })).state).toBe('ES-A');
  });
  test('Italie : Milan IT-MI ; Vallée d\'Aoste IT-23 (pas de province)', async () => {
    net((u) => [u.includes('11100') ? row('it', '11100', undefined, 'IT-23') : row('it', '20121', 'IT-MI', 'IT-25')]);
    expect((await pa.resolvePayoutAddress({ countryCode: 'IT', postalCode: '20121' })).state).toBe('IT-MI');
    expect((await pa.resolvePayoutAddress({ countryCode: 'IT', postalCode: '11100' })).state).toBe('IT-23');
  });
  test('introuvable : erreur claire, rien d\'inventé', async () => {
    net(() => null);
    await expect(pa.resolvePayoutAddress({ countryCode: 'ES', city: 'Pego' })).rejects.toMatchObject({ code: 'PAYOUT_ADDRESS_INCOMPLETE' });
  });
  test('France : rien ne change, aucun appel', async () => {
    net(() => null);
    expect(await pa.resolvePayoutAddress({ countryCode: 'FR', city: 'Paris', postalCode: '75017' })).toMatchObject({ countryCode: 'FR', postalCode: '75017', state: '', exact: false });
    expect(calls).toEqual([]);
  });
  test('banque ailleurs (règle de Daniel) : c\'est l\'adresse du domicile qui part, avec son pays', async () => {
    net(() => null);
    expect(await pa.resolvePayoutAddress({ countryCode: 'ES', postalCode: '33000', city: 'Bordeaux', residenceCountry: 'FR' })).toEqual({ countryCode: 'FR', postalCode: '33000', state: '', exact: true });
    expect(await pa.resolvePayoutAddress({ countryCode: 'FR', postalCode: '03780', residenceCountry: 'ES' })).toEqual({ countryCode: 'ES', postalCode: '03780', state: 'ES-A', exact: true });
    net((u) => (u.includes('/reverse') ? row('gb', 'SW1A 1AA', undefined, 'GB-ENG') : null));
    expect(await pa.resolvePayoutAddress({ countryCode: 'IT', city: 'London', coordinates: [-0.14, 51.5], residenceCountry: 'UK' })).toEqual({ countryCode: 'GB', postalCode: 'SW1A 1AA', state: '', exact: true });
    net(() => [row('us', '75205', 'US-TX-113', 'US-TX')]);
    expect(await pa.resolvePayoutAddress({ countryCode: 'ES', postalCode: '75205', residenceCountry: 'US' })).toEqual({ countryCode: 'US', postalCode: '75205', state: 'US-TX', exact: true });
  });
  test('corps envoyé à Airwallex : ES-A, 03780, rue d\'au moins 5 caractères ; France sans « state »', async () => {
    net((u) => (u.includes('/search') ? [row('es', '03780', 'ES-A')] : row('es', '03769', 'ES-A')));
    const sent = []; const old = global.fetch;
    global.fetch = async (u, o) => {
      if (String(u).includes('authentication')) return { ok: true, status: 201, text: async () => '{"token":"t","expires_at":"2099-01-01T00:00:00Z"}', json: async () => ({ token: 't', expires_at: '2099-01-01T00:00:00Z' }) };
      sent.push(JSON.parse(o.body)); return { ok: true, status: 201, text: async () => '{"id":"ben_1"}' };
    };
    try {
      const awx = require('../src/services/airwallexService');
      await awx.createBeneficiary({ providerId: 'p', holderName: 'A B', iban: 'ES9121000418450200051332', addressLine: 'Pego', addressCity: 'Pego', addressCountryCode: 'ES', addressCoordinates: [-0.058, 38.842], residenceCountry: 'ES' });
      await awx.createBeneficiary({ providerId: 'p', holderName: 'A B', iban: 'FR7630006000011234567890189', addressLine: '1 rue X', addressCity: 'Paris', addressCountryCode: 'FR', postalCode: '75017' });
      await awx.createBeneficiary({ providerId: 'p', holderName: 'A B', iban: 'ES9121000418450200051332', addressLine: '3 rue Y', addressCity: 'Bordeaux', addressCountryCode: 'ES', postalCode: '33000', residenceCountry: 'FR' });
    } finally { global.fetch = old; }
    expect(sent[2].beneficiary.address).toEqual({ street_address: '3 rue Y', city: 'Bordeaux', country_code: 'FR', postcode: '33000' });
    expect(sent[2].beneficiary.bank_details.bank_country_code).toBe('ES');
    expect(sent[0].beneficiary.address).toEqual({ street_address: 'Pego, 03780 Pego', city: 'Pego', country_code: 'ES', postcode: '03780', state: 'ES-A' });
    expect(sent[1].beneficiary.address).toEqual({ street_address: '1 rue X', city: 'Paris', country_code: 'FR', postcode: '75017' });
  });
});

describe('journal : un blocage n\'est pas un bug', () => {
  let mongo; let AppLog655; let Block; let log;
  const oid = (n) => new mongoose.Types.ObjectId(n.toString(16).padStart(24, '0'));
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri());
    ({ AppLog655 } = require('../src/models/AppLog655')); Block = require('../src/models/Block'); log = require('../src/services/appLog655');
  }, 120000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
  const at = new Date(Date.now() - 5 * 60000);
  const doc = (fp, n, message) => ({ fp, who: `u:${oid(n)}`, userId: String(oid(n)), userRole: 'walker', level: 'warn', code: 'ERROR_SHOWN', screen: 'chat', route: '', build: 663, platform: 'ios', message, createdAt: at, at });
  test('blocage → excusé ; même texte sans blocage, ou blocage APRÈS → reste à traiter', async () => {
    const F = 'cs_send_failed_title / texte';
    await AppLog655.insertMany([1, 2, 3].flatMap(() => [
      doc('cle', 1, 'common_error / c0812_blocked_user'), doc('envoi', 1, F), doc('panne', 2, F), doc('apres', 3, F)]));
    const b = (a, c, ms) => ({ blockerId: oid(a), blockerModel: 'Owner', blockedId: oid(c), blockedModel: 'Walker', createdAt: new Date(ms) });
    await Block.collection.insertMany([b(50, 1, at.getTime() - 4 * 60000), b(51, 3, at.getTime() + 4 * 60000)]);
    const by = Object.fromEntries((await log.adminList({ days: 7 })).items.map((r) => [r.fingerprint, r]));
    expect([by.cle.toTreat, by.envoi.toTreat, by.panne.toTreat, by.apres.toTreat]).toEqual([false, false, true, true]);
    expect(by.envoi.kind).toBe('expected');
  });
});
