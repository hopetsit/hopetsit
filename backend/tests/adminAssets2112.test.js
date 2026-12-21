// 21/12/2026 (ADA, refonte admin V4) — /admin-assets : polices et images de l'admin, liste fermée.
const express = require('express');
const request = require('supertest');

const app = express();
app.use('/admin-assets', require('../src/routes/adminAssets2112'));

describe('/admin-assets', () => {
  test.each(['Poppins_400Regular.ttf', 'Poppins_700Bold.ttf', 'logo.png', 'rex.png', 'OFL.txt'])('%s est servi', async (f) => {
    const r = await request(app).get('/admin-assets/' + f);
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toMatch(/max-age/);
  });
  test('une police a le bon type', async () => {
    const r = await request(app).get('/admin-assets/Poppins_700Bold.ttf');
    expect(r.headers['content-type']).toMatch(/font|octet/);
  });
  test.each(['app.js', '..%2Fbackend%2Fpackage.json', '%2E%2E%2Fadmin_dashboard.html', 'admin_dashboard.html', '.env'])('%s est refusé', async (f) => {
    const r = await request(app).get('/admin-assets/' + f);
    expect(r.status).toBe(404);
  });
});
