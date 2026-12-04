// 653 (04/12/2026) — GET /geo/place : pays CHOISI + code postal OU ville, recherche stricte dans ce pays.
// Aucun réseau : geo.api.gouv.fr et Nominatim simulés. Reproduit le défaut vu par Daniel (06700 → Espagne).
process.env.NODE_ENV = 'test';
const express = require('express');
const request = require('supertest');

let GOUV = {}; let GOUVNOM = {}; let NOMI = {}; let CITY = {}; let calls = [];
const vraiFetch = global.fetch;
const nomi = (city, cc, lat = '1', lon = '2', extra = {}) => ({ lat, lon, address: { city, country_code: cc, ...extra } });

function fakeFetch(u) {
  const url = new URL(String(u));
  if (url.host === 'geo.api.gouv.fr') {
    const nom = url.searchParams.get('nom');
    if (nom) { calls.push(`gouvnom:${nom}`); const h = GOUVNOM[nom.toLowerCase()]; if (h === 'PANNE') return { ok: false, status: 503, json: async () => ({}) }; return { ok: true, status: 200, json: async () => (h || []) }; }
    const code = url.searchParams.get('codePostal');
    calls.push(`gouv:${code}`);
    const hit = GOUV[code];
    if (hit === 'PANNE') return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => (hit || []) };
  }
  if (url.host.includes('nominatim')) {
    const cc = url.searchParams.get('countrycodes') || '';
    const city = url.searchParams.get('city');
    if (city) { calls.push(`city:${cc}:${city}`); const h = CITY[`${cc.toUpperCase()}:${city.toLowerCase()}`]; if (h === 'PANNE') return { ok: false, status: 503, json: async () => ({}) }; return { ok: true, status: 200, json: async () => (h || []) }; }
    const code = url.searchParams.get('postalcode');
    const key = cc.includes(',') ? `*:${code}` : `${cc.toUpperCase()}:${code}`;
    calls.push(`nomi:${key}`);
    const hit = NOMI[key];
    if (hit === 'PANNE') return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => (hit || []) };
  }
  throw new Error(`réseau interdit dans ce test : ${url.host}`);
}

let app;
const get = (q) => request(app).get('/geo/place').query(q);
const old = (q) => request(app).get('/geo/postal').query(q);
beforeAll(() => {
  global.fetch = fakeFetch; process.env.GEO_PLACE_MAX_653 = '1000'; process.env.GEO_POSTAL_MAX_652 = '1000';
  app = express();
  app.use('/geo/postal', require('../src/routes/geoPostal652'));
  app.use('/geo/place', require('../src/routes/geoPlace653'));
});
afterAll(() => { global.fetch = vraiFetch; delete process.env.GEO_PLACE_MAX_653; delete process.env.GEO_POSTAL_MAX_652; });
beforeEach(() => {
  require('../src/utils/geocodePostal2310')._resetForTest();
  GOUV = {}; GOUVNOM = {}; NOMI = {}; CITY = {}; calls = [];
  delete process.env.GEO_PLACE_653;
});

const SLV = [{ nom: 'Saint-Laurent-du-Var', centre: { coordinates: [7.1822, 43.6865] } }];
const VILLANUEVA = [nomi('Villanueva de la Serena', 'es', '38.9785', '-5.7971')];

describe('paramètres', () => {
  test.each([
    [{}], [{ q: '06700' }], [{ country: 'FR' }], [{ q: '06700', country: 'FRA' }], [{ q: '06700', country: 'ZZ' }], [{ q: '7', country: 'FR' }],
    [{ q: '00000', country: 'FR' }], [{ q: '75011<script>', country: 'FR' }], [{ q: 'P', country: 'FR' }], [{ q: 'Paris<b>', country: 'FR' }],
  ])('%j → 400 INVALID, aucun appel extérieur', async (q) => {
    const r = await get(q).expect(400);
    expect(r.body).toEqual({ ok: false, reason: 'INVALID' });
    expect(calls).toEqual([]);
  });
  test('coupe-circuit GEO_PLACE_653=off → 503', async () => {
    process.env.GEO_PLACE_653 = 'off';
    await get({ q: '06700', country: 'FR' }).expect(503);
    expect(calls).toEqual([]);
  });
});

describe('le défaut vu par Daniel le 03/12 : 06700', () => {
  test('REPRODUCTION (ancienne route, pays du téléphone = Espagne) : 06700 → Villanueva de la Serena, la France n\'est même pas proposée', async () => {
    NOMI['ES:06700'] = VILLANUEVA; GOUV['06700'] = SLV;
    const r = await old({ code: '06700', country: 'ES' }).expect(200);
    expect(r.body.places.map((p) => `${p.city}|${p.country}`)).toEqual(['Villanueva de la Serena|ES']);
  });
  test('653, pays choisi France : Saint-Laurent-du-Var, avec sa position et son code ; l\'Espagne à part', async () => {
    GOUV['06700'] = SLV; NOMI['*:06700'] = VILLANUEVA;
    const r = await get({ q: '06700', country: 'FR' }).expect(200);
    expect(r.body).toMatchObject({ ok: true, kind: 'postal', q: '06700', country: 'FR' });
    expect(r.body.places).toEqual([{ city: 'Saint-Laurent-du-Var', country: 'FR', lat: 43.6865, lng: 7.1822, postalCode: '06700' }]);
    expect(r.body.elsewhere.map((p) => `${p.city}|${p.country}`)).toEqual(['Villanueva de la Serena|ES']);
  });
  test('653, pays resté sur Espagne : Villanueva, ET la France proposée dans `elsewhere` (un geste pour corriger)', async () => {
    NOMI['ES:06700'] = VILLANUEVA; NOMI['*:06700'] = [nomi('Saint-Laurent-du-Var', 'fr', '43.68', '7.18')];
    const r = await get({ q: '06700', country: 'ES' }).expect(200);
    expect(r.body.places.map((p) => p.city)).toEqual(['Villanueva de la Serena']);
    expect(r.body.elsewhere).toEqual([{ city: 'Saint-Laurent-du-Var', country: 'FR', lat: 43.68, lng: 7.18, postalCode: '06700' }]);
  });
});

describe('recherche STRICTE dans le pays choisi', () => {
  test('France + 75201 (Dallas) : rien en France → places vide, Dallas proposé ailleurs ; jamais placé d\'office', async () => {
    NOMI['*:75201'] = [nomi('Dallas', 'us', '32.78', '-96.8')];
    const r = await get({ q: '75201', country: 'FR' }).expect(200);
    expect(r.body.places).toEqual([]);
    expect(r.body.elsewhere.map((p) => `${p.city}|${p.country}`)).toEqual(['Dallas|US']);
  });
  test('États-Unis + 92390 : Temecula ; Villeneuve-la-Garenne à part (cas de Maria)', async () => {
    NOMI['US:92390'] = [nomi('Temecula', 'us', '33.49', '-117.15')]; NOMI['*:92390'] = [nomi('Villeneuve-la-Garenne', 'fr', '48.93', '2.32')];
    const r = await get({ q: '92390', country: 'US' }).expect(200);
    expect(r.body.places.map((p) => p.city)).toEqual(['Temecula']);
    expect(r.body.elsewhere.map((p) => `${p.city}|${p.country}`)).toEqual(['Villeneuve-la-Garenne|FR']);
  });
  test('Monaco se choisit : 98000 + MC → Monaco (plus Nouméa)', async () => {
    NOMI['MC:98000'] = [nomi('Monaco', 'mc', '43.7363', '7.4231')];
    const r = await get({ q: '98000', country: 'MC' }).expect(200);
    expect(r.body.places).toEqual([{ city: 'Monaco', country: 'MC', lat: 43.7363, lng: 7.4231, postalCode: '98000' }]);
  });
  test('plusieurs communes pour un code français : toutes', async () => {
    GOUV['95000'] = [{ nom: 'Neuville-sur-Oise', centre: { coordinates: [2.06, 49.01] } }, { nom: 'Cergy', centre: { coordinates: [2.04, 49.04] } }];
    const r = await get({ q: '95000', country: 'FR' }).expect(200);
    expect(r.body.places.map((p) => p.city)).toEqual(['Cergy', 'Neuville-sur-Oise']);
  });
  test('code inconnu partout → UNKNOWN', async () => {
    const r = await get({ q: '99999', country: 'FR' }).expect(200);
    expect(r.body).toEqual({ ok: false, reason: 'UNKNOWN', kind: 'postal' });
  });
  test('sources en panne → 503 (jamais « inconnu »)', async () => {
    GOUV['06700'] = 'PANNE'; NOMI['FR:06700'] = 'PANNE'; NOMI['*:06700'] = 'PANNE';
    await get({ q: '06700', country: 'FR' }).expect(503);
  });
  test('la recherche « ailleurs » en panne n\'empêche pas la réponse du pays choisi', async () => {
    GOUV['06700'] = SLV; NOMI['*:06700'] = 'PANNE';
    const r = await get({ q: '06700', country: 'FR' }).expect(200);
    expect(r.body.places.map((p) => p.city)).toEqual(['Saint-Laurent-du-Var']);
    expect(r.body.elsewhere).toEqual([]);
  });
});

describe('nom de ville', () => {
  test('France : communes par nom, code postal unique rempli, plusieurs codes listés', async () => {
    GOUVNOM['saint-laurent'] = [
      { nom: 'Saint-Laurent-du-Var', centre: { coordinates: [7.18, 43.68] }, codesPostaux: ['06700'], departement: { nom: 'Alpes-Maritimes' } },
      { nom: 'Paris', centre: { coordinates: [2.35, 48.85] }, codesPostaux: ['75002', '75001'], departement: { nom: 'Paris' } },
    ];
    const r = await get({ q: 'Saint-Laurent', country: 'FR' }).expect(200);
    expect(r.body.kind).toBe('city');
    expect(r.body.places[0]).toEqual({ city: 'Saint-Laurent-du-Var', country: 'FR', lat: 43.68, lng: 7.18, postalCode: '06700', region: 'Alpes-Maritimes' });
    expect(r.body.places[1].postalCodes).toEqual(['75001', '75002']);
    expect(r.body.elsewhere).toEqual([]);
  });
  test('ailleurs : Nominatim, uniquement le pays choisi, avec la région', async () => {
    CITY['US:southlake'] = [nomi('Southlake', 'us', '32.94', '-97.13', { state: 'Texas' }), nomi('Southlake', 'ca', '50', '-100'), nomi('Hoover', 'us', '33.36', '-86.77', { state: 'Alabama' })];
    const r = await get({ q: 'Southlake', country: 'US' }).expect(200);
    expect(r.body.places).toEqual([{ city: 'Southlake', country: 'US', lat: 32.94, lng: -97.13, region: 'Texas' }]);
  });
  test('ville inconnue → UNKNOWN ; source en panne → 503', async () => {
    expect((await get({ q: 'Zzzzville', country: 'US' }).expect(200)).body).toEqual({ ok: false, reason: 'UNKNOWN', kind: 'city' });
    CITY['US:dallas'] = 'PANNE';
    await get({ q: 'Dallas', country: 'US' }).expect(503);
  });
});

describe('653 — pas de ville sans rapport proposée « ailleurs »', () => {
  test('France + 75201 : Dallas ET Koszalin existent → seule la piste États-Unis est gardée', async () => {
    NOMI['*:75201'] = [nomi('Dallas', 'us', '32.78', '-96.8'), nomi('Koszalin', 'pl', '54.19', '16.17')];
    const r = await get({ q: '75201', country: 'FR' }).expect(200);
    expect(r.body.elsewhere.map((p) => `${p.city}|${p.country}`)).toEqual(['Dallas|US']);
  });
  test('code qui n\'existe ni en France ni aux États-Unis : UNE seule piste, pas une liste', async () => {
    NOMI['*:00012'] = [nomi('Guidonia', 'it', '42.0', '12.72'), nomi('Warszawa', 'pl', '52.23', '21.01')];
    const r = await get({ q: '00012', country: 'FR' }).expect(200);
    expect(r.body.elsewhere).toHaveLength(1);
  });
});
