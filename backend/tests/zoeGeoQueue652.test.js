// ZOE 02/12/2026 (contrôle indépendant du lot 652) — GET /geo/postal ne doit pas pouvoir allonger sans fin la file
// Nominatim « 1 à la fois », partagée avec la publication classique (locationFromPostal) et l'inscription.
process.env.NODE_ENV = 'test';
const express = require('express');
const request = require('supertest');

const vraiFetch = global.fetch;
let appels = 0;
let app;
beforeAll(() => {
  process.env.GEO_POSTAL_MAX_652 = '1000';
  global.fetch = async (u) => {
    const url = new URL(String(u));
    if (!url.host.includes('nominatim')) throw new Error('réseau interdit');
    appels += 1;
    await new Promise((r) => setTimeout(r, 150)); // Nominatim lent
    return { ok: true, status: 200, json: async () => [{ lat: '32.78', lon: '-96.79', address: { city: 'Dallas', country_code: 'us' } }] };
  };
  app = express(); app.use('/geo/postal', require('../src/routes/geoPostal652'));
});
afterAll(() => { global.fetch = vraiFetch; delete process.env.GEO_POSTAL_MAX_652; delete process.env.GEO_POSTAL_QUEUE_652; });
beforeEach(() => { require('../src/utils/geocodePostal2310')._resetForTest(); appels = 0; });

test('rafale de 8 codes différents : 3 en file au plus, les autres 503 UNAVAILABLE (jamais « inconnu »)', async () => {
  const codes = ['75201', '75202', '75203', '75204', '75205', '75206', '75207', '75208'];
  const rs = await Promise.all(codes.map((code) => request(app).get('/geo/postal').query({ code, country: 'US' })));
  const st = rs.map((r) => r.status);
  expect(st.filter((s) => s === 200).length).toBe(3);
  expect(st.filter((s) => s === 503).length).toBe(5);
  expect(rs.filter((r) => r.status === 503).every((r) => r.body.reason === 'UNAVAILABLE')).toBe(true);
  // 3 codes servis × (US + France : les ZIP 752xx ont aussi la forme d'un code français, cas Maria)
  expect(appels).toBe(6);
});

test('file vidée : les recherches suivantes repartent normalement', async () => {
  await Promise.all(['75201', '75202', '75203', '75204'].map((code) => request(app).get('/geo/postal').query({ code, country: 'US' })));
  const r = await request(app).get('/geo/postal').query({ code: '75209', country: 'US' }).expect(200);
  expect(r.body.places[0].city).toBe('Dallas');
});

test('la publication (locationFromPostal) passe même quand la file des villes est pleine', async () => {
  const gp = require('../src/utils/geocodePostal2310');
  const rafale = ['75211', '75212', '75213', '75214', '75215'].map((code) => request(app).get('/geo/postal').query({ code, country: 'US' }));
  const t = Date.now();
  const loc = await gp.locationFromPostal('75220', { country: 'us' });
  await Promise.all(rafale);
  expect(loc && loc.city).toBe('Dallas');
  // 3 recherches de villes au plus devant elle (≈ 3 × (150 ms + 0 s de pause en test)), pas 5
  expect(Date.now() - t).toBeLessThan(5000);
});
