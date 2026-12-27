// 27/12/2026 (BOB, ordre de Daniel « corrige que tout soit nickel ») — l'adresse du client vue par le serveur.
// Vraie application, Mongo en mémoire. La connexion de supertest vient de 127.0.0.1 (privée), comme le relais interne
// de l'hébergeur ; l'en-tête X-Forwarded-For joue la chaîne « client, relais ».
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const ipx = require('../src/utils/clientIp2712');

let mongo; let app;
const tok = (role) => `Bearer ${jwt.sign({ id: String(new mongoose.Types.ObjectId()), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const CLIENT = '203.0.113.50'; const RELAIS = '172.71.10.5'; const RELAIS6 = '2606:4700:10::6814:1';
const diag = (headers = {}, auth = tok('admin')) => { let r = request(app).get('/api/v1/admin/client-ip-2712'); if (auth) r = r.set('Authorization', auth); Object.entries(headers).forEach(([k, v]) => { r = r.set(k, v); }); return r; };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

describe('classer une adresse', () => {
  test.each([
    ['10.1.2.3', 'privée'], ['192.168.1.20', 'privée'], ['127.0.0.1', 'privée'], ['100.64.3.4', 'privée'], ['::1', 'privée'], ['fd00::1', 'privée'],
    ['172.71.10.5', 'relais'], ['162.158.90.1', 'relais'], ['104.27.255.255', 'relais'], ['::ffff:172.68.1.1', 'relais'], ['2606:4700::1', 'relais'], ['2a06:98c7::1', 'relais'],
    ['203.0.113.9', 'publique'], ['2001:db8::1', 'publique'], ['172.32.0.1', 'publique'], ['172.63.255.255', 'publique'], ['172.72.0.1', 'publique'], ['104.28.1.1', 'publique'],
    ['abc', 'illisible'], ['', 'illisible'], [null, 'illisible'], ['1.2.3.4, 5.6.7.8', 'illisible'], ['1.2.3.999', 'illisible'], ['x'.repeat(200), 'illisible'],
  ])('%s → %s', (ip, kind) => { expect(ipx.classify(ip)).toBe(kind); });
  test('les plages du relais sont celles publiées par Cloudflare (15 en IPv4, 7 en IPv6)', () => {
    expect(ipx.CLOUDFLARE_V4).toHaveLength(15); expect(ipx.CLOUDFLARE_V6).toHaveLength(7);
    expect(ipx.CLOUDFLARE_V4).toEqual(expect.arrayContaining(['172.64.0.0/13', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14']));
  });
});

describe('route de contrôle /admin/client-ip-2712', () => {
  test('réservée à l\'admin : 401 sans jeton, 403 pour un propriétaire, un gardien ou un promeneur', async () => {
    expect((await diag({}, null)).status).toBe(401);
    for (const role of ['owner', 'sitter', 'walker']) expect((await diag({}, tok(role))).status).toBe(403); // eslint-disable-line no-await-in-loop
  });
  test('décrit la demande : connexion, chaîne, en-têtes du relais — sans cache', async () => {
    const r = await diag({ 'X-Forwarded-For': `${CLIENT}, ${RELAIS}`, 'CF-Connecting-IP': CLIENT, 'CF-Ray': 'abc-LIS' });
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body.socket.kind).toBe('privée');
    expect(r.body.forwardedFor).toEqual([{ ip: CLIENT, kind: 'publique' }, { ip: RELAIS, kind: 'relais' }]);
    expect(r.body.cfConnectingIp).toEqual({ ip: CLIENT, kind: 'publique' });
    expect(r.body.trueClientIp).toBeNull();
    expect(r.body.cfRay).toBe(true);
    expect(r.body.retained).toEqual(expect.objectContaining({ ip: expect.any(String), kind: expect.any(String) }));
  });
  test('une chaîne démesurée ou illisible ne casse rien (12 entrées au plus, adresses tronquées)', async () => {
    const r = await diag({ 'X-Forwarded-For': Array.from({ length: 40 }, (_, i) => `198.51.100.${i}`).concat(['n\'importe quoi', RELAIS6]).join(', ') });
    expect(r.status).toBe(200);
    expect(r.body.forwardedFor).toHaveLength(12);
    expect(r.body.forwardedFor[11]).toEqual({ ip: RELAIS6, kind: 'relais' });
    expect(r.body.forwardedFor[10].kind).toBe('illisible');
  });
});
