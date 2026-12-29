// 29/12/2026 (BOB, ordre de Daniel bloqué une 2e fois hors de son admin : « enlève-moi ce truc ») — la limite de
// POST /auth/admin/login ne compte plus que les mots de passe REFUSÉS (10 par 15 minutes et par adresse, au lieu de
// 3 connexions réussies ou non). Avant : Daniel, ses autres navigateurs et les scripts de son Mac partageaient
// 3 entrées par quart d'heure ; la 4e connexion, avec le bon mot de passe, attendait 15 minutes.
// Vrai limiteur (express-rate-limit n'est PAS remplacé), vraie application, base en mémoire.
// Chaque test prend sa propre adresse (X-Forwarded-For, lu par « trust proxy ») pour repartir d'un compteur neuf.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.ADMIN_LOGIN_2912;
delete process.env.ADMIN_LOGIN_2912_MAX;
delete process.env.ADMIN_ALLOWED_EMAIL;

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.setTimeout(120000);

const request = require('supertest');
const express = require('express');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const EMAIL = 'hopetsit@gmail.com';
const BON = 'Le-Bon-Mot-De-Passe-2912';
let mongo; let app;
let ipN = 0;
const newIp = () => { ipN += 1; return `203.0.113.${ipN}`; };
const tryLogin = (ip, password = BON, email = EMAIL) => request(app).post('/api/v1/auth/admin/login').set('X-Forwarded-For', ip).send({ email, password });
const series = async (k, fn) => { const out = []; for (let i = 0; i < k; i += 1) out.push(await fn(i)); return out; }; // eslint-disable-line no-await-in-loop
const statuses = (list) => list.map((r) => r.status);

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  const Admin = require('../src/models/Admin');
  await Admin.create({ email: EMAIL, name: 'Daniel', passwordHash: await Admin.hashPassword(BON) });
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

describe('connexion à l\'admin : seuls les mots de passe refusés comptent', () => {
  // NB : /auth/* garde aussi sa limite générale de 12 demandes par minute et par adresse (authLimiter, inchangée) :
  // les longues séries sont rejouées plus bas sur le limiteur seul.
  test('10 connexions réussies de suite depuis la même adresse : toutes acceptées (avant : refus à la 4e)', async () => {
    const ip = newIp();
    const r = await series(10, () => tryLogin(ip));
    expect(statuses(r)).toEqual(Array(10).fill(200));
    expect(r.every((x) => !!x.body.token)).toBe(true);
  });

  test('10 mots de passe faux : 10 refus « identifiants », puis 429 — et le bon mot de passe attend lui aussi', async () => {
    const ip = newIp();
    const faux = await series(10, (i) => tryLogin(ip, `faux-${i}`));
    expect(statuses(faux)).toEqual(Array(10).fill(401));
    const onzieme = await tryLogin(ip, 'faux-encore');
    expect(onzieme.status).toBe(429);
    expect(onzieme.body.message).toBe('Too many admin login attempts. Try again in 15 minutes.');
    expect(Number(onzieme.headers['retry-after'])).toBeGreaterThan(800);
    expect(Number(onzieme.headers['retry-after'])).toBeLessThanOrEqual(900);
    const bon = await tryLogin(ip);
    expect(bon.status).toBe(429); // la limite tient : sinon on pourrait continuer à essayer des mots de passe
    expect(bon.body.token).toBeUndefined();
  });

  test('les connexions réussies ne consomment rien : 3 faux mêlés à 8 bonnes, toutes les bonnes passent', async () => {
    const ip = newIp();
    for (let i = 0; i < 3; i += 1) {
      const f = await tryLogin(ip, `faux-${i}`); // eslint-disable-line no-await-in-loop
      expect(f.status).toBe(401);
      expect(f.headers['ratelimit-remaining']).toBe(String(9 - i));
      for (let k = 0; k < 2; k += 1) expect((await tryLogin(ip)).status).toBe(200); // eslint-disable-line no-await-in-loop
    }
    expect((await tryLogin(ip)).status).toBe(200);
    expect((await tryLogin(ip)).status).toBe(200);
  });

  test('« il te reste N essais » : le compteur affiché ne baisse que sur un refus', async () => {
    const ip = newIp();
    const a = await tryLogin(ip, 'faux');
    expect(a.status).toBe(401);
    expect(a.headers['ratelimit-limit']).toBe('10');
    expect(a.headers['ratelimit-remaining']).toBe('9');
    for (let k = 0; k < 5; k += 1) expect((await tryLogin(ip)).status).toBe(200); // eslint-disable-line no-await-in-loop
    const b = await tryLogin(ip, 'faux');
    expect(b.headers['ratelimit-remaining']).toBe('8');
  });

  test('une adresse e-mail qui n\'est pas celle de l\'admin compte comme un refus', async () => {
    const ip = newIp();
    const r = await series(10, () => tryLogin(ip, BON, 'quelquun@example.test'));
    expect(statuses(r)).toEqual(Array(10).fill(401));
    expect((await tryLogin(ip, BON, 'quelquun@example.test')).status).toBe(429);
  });

  test('champs vides (400) : ni connexion ni essai de mot de passe, rien n\'est compté', async () => {
    const ip = newIp();
    const r = await series(8, () => request(app).post('/api/v1/auth/admin/login').set('X-Forwarded-For', ip).send({}));
    expect(statuses(r)).toEqual(Array(8).fill(400));
    expect((await tryLogin(ip)).status).toBe(200);
  });

  test('chaque adresse a son compteur : une adresse bloquée ne bloque pas les autres', async () => {
    const bloquee = newIp(); const autre = newIp();
    await series(11, (i) => tryLogin(bloquee, `faux-${i}`));
    expect((await tryLogin(bloquee)).status).toBe(429);
    expect((await tryLogin(autre)).status).toBe(200);
  });
});

describe('réglages (lus au démarrage du serveur)', () => {
  const mini = (env) => {
    let limiter; let max;
    jest.isolateModules(() => {
      const saved = { a: process.env.ADMIN_LOGIN_2912, b: process.env.ADMIN_LOGIN_2912_MAX };
      Object.entries(env).forEach(([k, v]) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; });
      const rl = require('../src/middleware/rateLimiters'); // eslint-disable-line global-require
      limiter = rl.adminLoginLimiter; max = rl.ADMIN_LOGIN_MAX_2912;
      if (saved.a === undefined) delete process.env.ADMIN_LOGIN_2912; else process.env.ADMIN_LOGIN_2912 = saved.a;
      if (saved.b === undefined) delete process.env.ADMIN_LOGIN_2912_MAX; else process.env.ADMIN_LOGIN_2912_MAX = saved.b;
    });
    const a = express();
    a.use(express.json());
    a.post('/login', limiter, (req, res) => res.status((req.body && req.body.status) || (req.body && req.body.ok ? 200 : 401)).json({}));
    return { a, max };
  };
  const hit = (a, ok) => request(a).post('/login').send({ ok });

  test('longue série : 9 refus mêlés à 30 connexions réussies, toutes les réussies passent ; le 10e refus est le dernier', async () => {
    const { a } = mini({ ADMIN_LOGIN_2912: undefined, ADMIN_LOGIN_2912_MAX: undefined });
    for (let i = 0; i < 9; i += 1) {
      expect((await hit(a, false)).status).toBe(401); // eslint-disable-line no-await-in-loop
      expect(statuses(await series(3, () => hit(a, true)))).toEqual([200, 200, 200]); // eslint-disable-line no-await-in-loop
    }
    expect(statuses(await series(3, () => hit(a, true)))).toEqual([200, 200, 200]);
    expect((await hit(a, false)).status).toBe(401);
    expect((await hit(a, false)).status).toBe(429);
    expect((await hit(a, true)).status).toBe(429); // même le bon mot de passe attend la fin du quart d'heure
  });

  test('seul un refus d\'identifiants (401) compte : ni une demande incomplète (400), ni une panne du serveur (500)', async () => {
    const { a } = mini({ ADMIN_LOGIN_2912: undefined, ADMIN_LOGIN_2912_MAX: undefined });
    const other = (status) => request(a).post('/login').send({ status });
    expect(statuses(await series(15, () => other(400)))).toEqual(Array(15).fill(400));
    expect(statuses(await series(15, () => other(500)))).toEqual(Array(15).fill(500));
    expect(statuses(await series(11, () => hit(a, false)))).toEqual([...Array(10).fill(401), 429]);
  });

  test('par défaut : 10 refus par quart d\'heure, les succès ne comptent pas', async () => {
    const { a, max } = mini({ ADMIN_LOGIN_2912: undefined, ADMIN_LOGIN_2912_MAX: undefined });
    expect(max).toBe(10);
    expect(statuses(await series(20, () => hit(a, true)))).toEqual(Array(20).fill(200));
    expect(statuses(await series(11, () => hit(a, false)))).toEqual([...Array(10).fill(401), 429]);
  });

  test('ADMIN_LOGIN_2912=off : retour à l\'ancienne règle, 3 connexions par quart d\'heure, réussies ou non', async () => {
    const { a } = mini({ ADMIN_LOGIN_2912: ' OFF ', ADMIN_LOGIN_2912_MAX: undefined });
    expect(statuses(await series(4, () => hit(a, true)))).toEqual([200, 200, 200, 429]);
  });

  test.each([['4', 4], ['abc', 10], ['0', 10], ['-3', 10], ['', 10]])('ADMIN_LOGIN_2912_MAX=%p → %p refus avant l\'attente', async (v, expected) => {
    const { a, max } = mini({ ADMIN_LOGIN_2912: undefined, ADMIN_LOGIN_2912_MAX: v });
    expect(max).toBe(expected);
    expect(statuses(await series(expected + 1, () => hit(a, false)))).toEqual([...Array(expected).fill(401), 429]);
  });
});
