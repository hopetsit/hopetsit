// 27/12/2026 (BOB, ordre de Daniel « Oui, corrige ») — les LECTURES de l'admin ne mangent plus le quota des ACTIONS.
// Avant : 120 demandes par minute et par adresse pour TOUT /admin/* ; la page admin en envoie 61 à l'ouverture, 28 par
// minute ensuite, 25 par « Actualiser » → « Une partie de la page n'a pas pu être lue … Too many requests ».
// Vrai limiteur (express-rate-limit n'est PAS remplacé), vraie application, Mongo en mémoire. Le limiteur passe AVANT
// le contrôle du jeton : sans jeton, une demande comptée répond 401, une demande refusée par la limite répond 429.
// Chaque test prend sa propre adresse (X-Forwarded-For, lu par « trust proxy ») pour repartir d'un compteur neuf.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
delete process.env.ADMIN_READ_LIMIT_2712;
delete process.env.ADMIN_READ_LIMIT_2712_MAX;

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app;
let ipN = 10;
const newIp = () => { ipN += 1; return `198.51.100.${ipN}`; };
const get = (path, ip) => request(app).get(`/api/v1/admin${path}`).set('X-Forwarded-For', ip);
const write = (ip, method = 'post') => request(app)[method]('/api/v1/admin/private-message-2712').set('X-Forwarded-For', ip).send({});
const burst = async (n, fn) => { const out = []; for (let i = 0; i < n; i += 1) out.push((await fn(i)).status); return out; }; // eslint-disable-line no-await-in-loop
const count = (list, st) => list.filter((x) => x === st).length;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
}, 120000);
afterAll(async () => { delete process.env.ADMIN_READ_LIMIT_2712; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.ADMIN_READ_LIMIT_2712; });

describe('lectures de l\'admin : leur propre compteur', () => {
  test('ouvrir l\'admin, actualiser et changer de page dans la même minute : 200 lectures passent (avant : 429 à la 121e)', async () => {
    const ip = newIp();
    const st = await burst(200, () => get('/stats', ip));
    expect(count(st, 429)).toBe(0);
    expect(count(st, 401)).toBe(200); // comptées, puis refusées faute de jeton : le contrôle d'accès n'a pas bougé
  }, 60000);
  test('les lectures ne mangent pas le quota des actions : après 200 lectures, 120 actions passent encore', async () => {
    const ip = newIp();
    await burst(200, () => get('/requests613/board', ip));
    const w = await burst(120, () => write(ip));
    expect(count(w, 429)).toBe(0);
  }, 60000);
  test('la limite des lectures existe : 600 par minute et par adresse, 429 à la 601e, même réponse qu\'avant', async () => {
    const { ADMIN_READ_MAX_2712 } = require('../src/middleware/rateLimiters');
    expect(ADMIN_READ_MAX_2712).toBe(600);
    const ip = newIp();
    const st = await burst(600, () => get('/stats', ip));
    expect(count(st, 429)).toBe(0);
    const r = await get('/stats', ip);
    expect(r.status).toBe(429);
    expect(r.body).toMatchObject({ error: 'Too many requests', message: 'Too many admin requests. Slow down.' });
    // … et une autre adresse n'est pas touchée.
    expect((await get('/stats', newIp())).status).toBe(401);
  }, 120000);
  test('l\'en-tête annonce la bonne limite : 600 pour une lecture, 120 pour une action', async () => {
    const ip = newIp();
    expect((await get('/stats', ip)).headers['ratelimit-limit']).toBe('600');
    expect((await write(ip)).headers['ratelimit-limit']).toBe('120');
  }, 30000);
});

describe('actions de l\'admin : la protection d\'origine est intacte', () => {
  test.each(['post', 'put', 'patch', 'delete'])('%s : 120 par minute et par adresse, 429 à la 121e', async (method) => {
    const ip = newIp();
    const st = await burst(121, () => write(ip, method));
    expect(count(st.slice(0, 120), 429)).toBe(0);
    expect(st[120]).toBe(429);
  }, 60000);
  test('les actions ne mangent pas le quota des lectures : après 121 actions (la dernière refusée), la page se lit encore', async () => {
    const ip = newIp();
    await burst(121, () => write(ip));
    expect((await get('/stats', ip)).status).toBe(401);
  }, 60000);
});

describe('lectures qui RESTENT dans les 120 : coordonnées bancaires, exports, prestataire de paiement', () => {
  test.each(['/sitters/64f000000000000000000001/iban', '/walkers/64f000000000000000000001/iban', '/export/pawspots', '/platform-balance', '/finance-v4/list-beneficiaries'])('%s : 429 à la 121e', async (path) => {
    const ip = newIp();
    const st = await burst(121, () => get(path, ip));
    expect(count(st.slice(0, 120), 429)).toBe(0);
    expect(st[120]).toBe(429);
  }, 60000);
  test('elles partagent le compteur des actions (une rafale de lectures d\'IBAN bloque aussi les actions de cette adresse)', async () => {
    const ip = newIp();
    await burst(120, () => get('/sitters/64f000000000000000000001/iban', ip));
    expect((await write(ip)).status).toBe(429);
    expect((await get('/stats', ip)).status).toBe(401); // … sans toucher aux lectures ordinaires
  }, 60000);
});

describe('coupe-circuit', () => {
  test('ADMIN_READ_LIMIT_2712=off : tout repasse par les 120, comme avant', async () => {
    process.env.ADMIN_READ_LIMIT_2712 = 'off';
    const ip = newIp();
    const st = await burst(121, () => get('/stats', ip));
    expect(count(st.slice(0, 120), 429)).toBe(0);
    expect(st[120]).toBe(429);
  }, 60000);
});

// 29/12/2026 (BOB, ordre de Daniel : « enlève-moi ce truc ») — la limite de connexion a changé ce jour-là : seuls les
// mots de passe refusés comptent, 10 par 15 minutes et par adresse (détail : tests/adminLogin2912.test.js). Ce test
// garde ce qu'il prouvait le 27/12 : le chantier des lectures n'a PAS touché la limite de connexion, qui existe toujours.
describe('connexion de l\'admin : la limite existe toujours', () => {
  test('10 mots de passe refusés par 15 minutes et par adresse, 429 au 11e', async () => {
    const ip = newIp();
    const st = await burst(11, () => request(app).post('/api/v1/auth/admin/login').set('X-Forwarded-For', ip).send({ email: 'personne@limite2712.test', password: 'faux-mot-de-passe' }));
    expect(count(st.slice(0, 10), 429)).toBe(0);
    expect(st[10]).toBe(429);
  }, 30000);
});
