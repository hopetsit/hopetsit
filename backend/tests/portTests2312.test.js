// 23/12/2026 (ZOE) — garde la protection posée dans tests/setup-env.js : un test ne reçoit jamais la réponse d'un autre programme du Mac.
const http = require('http');
const net = require('net');
const express = require('express');
const request = require('supertest');

const ecoute = (...args) => new Promise((ok, ko) => { const s = net.createServer(); s.once('error', ko); s.listen(...args, () => ok(s)); });
const ferme = (s) => new Promise((ok) => { s.close(ok); });

test('sans adresse : le port est connu tout de suite, et l’écoute est sur 127.0.0.1', async () => {
  const s = http.createServer().listen(0);
  expect(s.address()).toMatchObject({ address: '127.0.0.1', family: 'IPv4' });
  await ferme(s);
  for (const args of [[], [{ port: 0 }]]) { // eslint-disable-line no-await-in-loop
    const t = await ecoute(...args); // eslint-disable-line no-await-in-loop
    expect(t.address().address).toBe('127.0.0.1');
    await ferme(t); // eslint-disable-line no-await-in-loop
  }
});

test('une adresse ou un port précisés ne sont pas touchés', async () => {
  const toutes = await ecoute(0, '0.0.0.0');
  expect(toutes.address().address).toBe('0.0.0.0');
  const { port } = toutes.address();
  await ferme(toutes);
  const fixe = await ecoute(port);
  expect(fixe.address().port).toBe(port);
  expect(['::', '0.0.0.0']).toContain(fixe.address().address);
  await ferme(fixe);
});

test('request(app) répond toujours par l’application, même appelé 40 fois', async () => {
  const app = express();
  app.get('/qui', (req, res) => res.json({ qui: 'application' }));
  for (let i = 0; i < 40; i += 1) {
    const r = await request(app).get('/qui'); // eslint-disable-line no-await-in-loop
    expect(r.body).toEqual({ qui: 'application' });
  }
});
