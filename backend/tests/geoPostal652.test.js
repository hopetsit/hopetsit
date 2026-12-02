// 652 (PAM, 02/12/2026) — GET /geo/postal : code postal → ville(s). Aucun réseau : geo.api.gouv.fr et Nominatim simulés.
process.env.NODE_ENV = 'test';
const express = require('express');
const request = require('supertest');

let GOUV = {}; let NOMI = {}; let calls = [];
const vraiFetch = global.fetch;
const nomi = (city, cc, lat = '1', lon = '2', key = 'city') => ({ lat, lon, address: { [key]: city, country_code: cc } });

function fakeFetch(u) {
  const url = new URL(String(u));
  if (url.host === 'geo.api.gouv.fr') {
    const code = url.searchParams.get('codePostal');
    calls.push(`gouv:${code}`);
    const hit = GOUV[code];
    if (hit === 'PANNE') return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => (hit || []) };
  }
  if (url.host.includes('nominatim')) {
    const code = url.searchParams.get('postalcode'); const cc = url.searchParams.get('countrycodes') || '';
    const key = cc.includes(',') ? `*:${code}` : `${cc.toUpperCase()}:${code}`;
    calls.push(`nomi:${key}`);
    const hit = NOMI[key];
    if (hit === 'PANNE') return { ok: false, status: 503, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => (hit || []) };
  }
  throw new Error(`réseau interdit dans ce test : ${url.host}`);
}

function makeApp() {
  const app = express();
  app.use('/geo/postal', require('../src/routes/geoPostal652'));
  return app;
}
let app;
const get = (q) => request(app).get('/geo/postal').query(q);

beforeAll(() => { global.fetch = fakeFetch; process.env.GEO_POSTAL_MAX_652 = '1000'; app = makeApp(); });
afterAll(() => { global.fetch = vraiFetch; delete process.env.GEO_POSTAL_MAX_652; });
beforeEach(() => {
  require('../src/utils/geocodePostal2310')._resetForTest();
  GOUV = {}; NOMI = {}; calls = [];
  delete process.env.GEO_POSTAL_652; delete process.env.APP_POSTAL_US_FR_652;
});

describe('paramètres', () => {
  test.each([
    [{}], [{ code: '75011' }], [{ country: 'FR' }], [{ code: '75011', country: 'FRA' }], [{ code: '7', country: 'FR' }],
    [{ code: '00000', country: 'FR' }], [{ code: '75011<script>', country: 'FR' }], [{ code: '12345678901', country: 'FR' }],
  ])('%j → 400 INVALID, aucun appel extérieur', async (q) => {
    const r = await get(q).expect(400);
    expect(r.body).toEqual({ ok: false, reason: 'INVALID' });
    expect(calls).toEqual([]);
  });
});

describe('France', () => {
  test('plusieurs communes pour un code : toutes, triées, avec leur position (geo.api.gouv.fr)', async () => {
    GOUV['95000'] = [
      { nom: 'Neuville-sur-Oise', centre: { type: 'Point', coordinates: [2.06, 49.01] } },
      { nom: 'Cergy', centre: { type: 'Point', coordinates: [2.04, 49.04] } },
      { nom: 'Boisemont', centre: { type: 'Point', coordinates: [2.0, 49.02] } },
    ];
    const r = await get({ code: '95000', country: 'fr' }).expect(200);
    expect(r.body).toEqual({
      ok: true, code: '95000', country: 'FR',
      places: [
        { city: 'Boisemont', country: 'FR', lat: 49.02, lng: 2.0 },
        { city: 'Cergy', country: 'FR', lat: 49.04, lng: 2.04 },
        { city: 'Neuville-sur-Oise', country: 'FR', lat: 49.01, lng: 2.06 },
      ],
    });
    expect(calls).toEqual(['gouv:95000']);
    // 2e appel : mémoire, aucun appel extérieur.
    await get({ code: '95 000', country: 'FR' }).expect(200);
    expect(calls).toEqual(['gouv:95000']);
  });

  test('geo.api.gouv.fr en panne : Nominatim en secours', async () => {
    GOUV['06700'] = 'PANNE';
    NOMI['FR:06700'] = [nomi('Saint-Laurent-du-Var', 'fr', '43.67', '7.19', 'town')];
    const r = await get({ code: '06700', country: 'FR' }).expect(200);
    expect(r.body.places).toEqual([{ city: 'Saint-Laurent-du-Var', country: 'FR', lat: 43.67, lng: 7.19 }]);
  });

  test('code de forme française introuvable (75025) : UNKNOWN, jamais cherché aux USA', async () => {
    const r = await get({ code: '75025', country: 'FR' }).expect(200);
    expect(r.body).toEqual({ ok: false, reason: 'UNKNOWN' });
    expect(calls.some((c) => c.startsWith('nomi:*'))).toBe(false);
  });

  test('téléphone France + 98101 (aucun département 98) : trouvé ailleurs, Seattle (US)', async () => {
    NOMI['*:98101'] = [nomi('Seattle', 'us', '47.61', '-122.33')];
    const r = await get({ code: '98101', country: 'FR' }).expect(200);
    expect(r.body.ok).toBe(true);
    expect(r.body.places).toEqual([{ city: 'Seattle', country: 'US', lat: 47.61, lng: -122.33 }]);
  });

  test('toutes les sources en panne : 503 UNAVAILABLE (jamais « inconnu »)', async () => {
    GOUV['75011'] = 'PANNE'; NOMI['FR:75011'] = 'PANNE';
    const r = await get({ code: '75011', country: 'FR' }).expect(503);
    expect(r.body).toEqual({ ok: false, reason: 'UNAVAILABLE' });
    // la panne n'est pas gardée en mémoire : la source revient → trouvé.
    GOUV['75011'] = [{ nom: 'Paris', centre: { coordinates: [2.38, 48.86] } }];
    const ok = await get({ code: '75011', country: 'FR' }).expect(200);
    expect(ok.body.places[0].city).toBe('Paris');
  });
});

describe('États-Unis', () => {
  test('92390 sur un téléphone US : Temecula ET les villes françaises du code', async () => {
    NOMI['US:92390'] = [nomi('Temecula', 'us', '33.49', '-117.15')];
    GOUV['92390'] = [{ nom: 'Villeneuve-la-Garenne', centre: { coordinates: [2.3268, 48.927] } }];
    const r = await get({ code: '92390', country: 'US' }).expect(200);
    expect(r.body.places.map((p) => `${p.city}|${p.country}`)).toEqual(['Temecula|US', 'Villeneuve-la-Garenne|FR']);
    process.env.APP_POSTAL_US_FR_652 = 'off';
    require('../src/utils/geocodePostal2310')._resetForTest();
    const r2 = await get({ code: '92390', country: 'US' }).expect(200);
    expect(r2.body.places.map((p) => p.country)).toEqual(['US']);
  });

  test('ZIP inconnu de forme américaine : UNKNOWN sans recherche à l\'étranger', async () => {
    const r = await get({ code: '00501', country: 'US' }).expect(200);
    expect(r.body).toEqual({ ok: false, reason: 'UNKNOWN' });
    expect(calls).toEqual(['nomi:US:00501']);
  });
});

describe('garde-fous', () => {
  test('coupe-circuit GEO_POSTAL_652=off : 503, aucun appel', async () => {
    process.env.GEO_POSTAL_652 = 'off';
    const r = await get({ code: '75011', country: 'FR' }).expect(503);
    expect(r.body.reason).toBe('UNAVAILABLE');
    expect(calls).toEqual([]);
  });

  test('réponse sans aucune donnée personnelle : seulement ok, code, country, places', async () => {
    GOUV['78370'] = [{ nom: 'Plaisir', centre: { coordinates: [1.95, 48.81] }, code: '78490', population: 31000 }];
    const r = await get({ code: '78370', country: 'FR' }).expect(200);
    expect(Object.keys(r.body).sort()).toEqual(['code', 'country', 'ok', 'places']);
    expect(Object.keys(r.body.places[0]).sort()).toEqual(['city', 'country', 'lat', 'lng']);
  });

  test('limite par IP : au-delà de GEO_POSTAL_MAX_652 appels en 10 min → 429 TOO_MANY', async () => {
    process.env.GEO_POSTAL_MAX_652 = '3';
    let fresh;
    jest.isolateModules(() => { const a = express(); a.use('/geo/postal', require('../src/routes/geoPostal652')); fresh = a; });
    GOUV['75011'] = [{ nom: 'Paris', centre: { coordinates: [2.38, 48.86] } }];
    for (let i = 0; i < 3; i += 1) await request(fresh).get('/geo/postal').query({ code: '75011', country: 'FR' }).expect(200);
    const r = await request(fresh).get('/geo/postal').query({ code: '75011', country: 'FR' }).expect(429);
    expect(r.body).toEqual({ ok: false, reason: 'TOO_MANY' });
    // les paramètres invalides comptent aussi (pas de contournement par des appels faux)
    process.env.GEO_POSTAL_MAX_652 = '1000';
  });
});
