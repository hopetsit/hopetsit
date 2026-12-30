// 30/12/2026 (BOB, ordre de Daniel : « Oui, règle-le ») — Sentry n'alerte plus que sur les vraies pannes.
// La VRAIE application (src/app.js) reçoit de vraies requêtes ; seul l'envoi à Sentry est remplacé par un témoin.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const mockCapture = jest.fn();
jest.mock('../src/utils/sentry', () => ({ init: jest.fn(), captureException: mockCapture }));

const http = require('http');
const net = require('net');
const request = require('supertest');
const logger = require('../src/utils/logger');
const { noiseKind, isKnownForeignOrigin } = require('../src/utils/sentryNoise3012');
const app = require('../src/app');

let journal;
beforeEach(() => { mockCapture.mockClear(); delete process.env.SENTRY_NOISE_3012; journal = jest.spyOn(logger, 'error').mockImplementation(() => {}); });
afterEach(() => { journal.mockRestore(); delete process.env.SENTRY_NOISE_3012; });
const lignesJournal = () => journal.mock.calls.filter((c) => c[1] === 'Unhandled Express error').length;
const depuis = (origin) => request(app).get('/api/v1/diagnostic/version').set('Origin', origin);
const jsonIllisible = (chemin) => request(app).post(chemin).set('Content-Type', 'application/json').send('{"a":Tout');

describe('origine refusée (CORS)', () => {
  test.each([
    'http://localhost:3113', 'http://127.0.0.1:3000', 'https://hopetsit-website-md0nh2l4b-hopetsits-projects.vercel.app',
    'https://www-hopetsit-com.translate.goog', 'https://hopetsit-com.translate.goog',
  ])('%s : refusée comme avant, écrite au journal, pas d\'alerte', async (origin) => {
    const res = await depuis(origin);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(lignesJournal()).toBe(1);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  test.each([
    'https://app.hopetsit.com', 'http://hopetsit.com', 'https://exemple.test', 'https://autre-site.vercel.app', 'https://hopetsit-faux.vercel.app',
    'https://localhost.exemple.test', 'https://hopetsit.vercel.app.exemple.test', 'https://exemple-com.translate.goog', 'null',
  ])('%s : alerte toujours', async (origin) => {
    const res = await depuis(origin);
    expect(res.status).toBe(500);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  test('le vrai site passe, sans erreur', async () => {
    for (const origin of ['https://hopetsit.com', 'https://www.hopetsit.com']) {
      const res = await depuis(origin);
      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
    }
    expect(mockCapture).not.toHaveBeenCalled();
  });
});

describe('corps de requête', () => {
  test('JSON illisible d\'un inconnu : 400 comme avant, au journal, pas d\'alerte', async () => {
    const res = await jsonIllisible('/api/v1/auth/login');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/is not valid JSON/);
    expect(lignesJournal()).toBe(1);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  test.each([
    ['notre site', 'Origin', 'https://www.hopetsit.com'], ['notre site sans www', 'Origin', 'https://hopetsit.com'],
    ['notre site, par la page d\'origine', 'Referer', 'https://www.hopetsit.com/connexion'],
    ['l\'app, par sa version', 'X-App-Version', '23.1.635+675'], ['l\'app, par son téléphone', 'X-App-Platform', 'ios'],
    ['l\'app, par son moteur', 'User-Agent', 'Dart/3.9 (dart:io)'],
  ])('JSON illisible envoyé par %s : vraie panne, alerte toujours', async (_nom, entete, valeur) => {
    const res = await jsonIllisible('/api/v1/auth/login').set(entete, valeur);
    expect(res.status).toBe(400);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  // Tests de ZOE : un élargissement du filtre (« tout 400 », « toute erreur typée »…) se verrait ici.
  test.each([
    ['charset inconnu', 'application/json; charset=koi9', '{}', 415],
    ['trop de champs', 'application/x-www-form-urlencoded', 'a=1&'.repeat(1100), 413],
    ['formulaire trop profond', 'application/x-www-form-urlencoded', `a${'[b]'.repeat(40)}=1`, 400],
  ])('%s : alerte toujours', async (_nom, type, corps, code) => {
    const res = await request(app).post('/api/v1/auth/login').set('Content-Type', type).send(corps);
    expect(res.status).toBe(code);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  test('webhook appelé avec une origine locale : alerte toujours', async () => {
    await request(app).post('/webhooks/airwallex').set('Content-Type', 'application/json').set('Origin', 'http://localhost:3113').send('{}');
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  test('JSON illisible sur un webhook : alerte toujours', async () => {
    const res = await jsonIllisible('/webhooks/meta-leadgen');
    expect(res.status).toBe(400);
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  /** Une vraie requête coupée : on annonce 500 octets, on en envoie 10, on ferme. */
  const couper = async (chemin) => {
    const serveur = http.createServer(app);
    await new Promise((ok) => { serveur.listen(0, '127.0.0.1', ok); });
    try {
      const vu = new Promise((ok) => { journal.mockImplementation((fiche, texte) => { if (texte === 'Unhandled Express error') ok(fiche.err); }); });
      const fil = net.connect(serveur.address().port, '127.0.0.1');
      fil.on('error', () => {});
      fil.write(`POST ${chemin} HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 500\r\n\r\n{"type":"p`);
      setTimeout(() => fil.destroy(), 150);
      const err = await vu;
      await new Promise((ok) => { setImmediate(ok); }); // la suite du gestionnaire, après la ligne du journal
      return err;
    } finally {
      serveur.closeAllConnections();
      await new Promise((ok) => { serveur.close(ok); });
    }
  };

  test('visite coupée pendant la mesure d\'audience (le cas du 30/12 à 15 h 46) : pas d\'alerte', async () => {
    const err = await couper('/api/v1/site-events');
    expect(err.message).toBe('request aborted');
    expect(mockCapture).not.toHaveBeenCalled();
  });

  test('requête coupée sur un webhook : alerte toujours', async () => {
    await couper('/webhooks/meta-leadgen');
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });
});

describe('le reste alerte toujours', () => {
  const req = { originalUrl: '/api/v1/bookings/my', headers: { origin: 'http://localhost:3113' } };
  test('une erreur de notre code, même si elle ressemble au bruit', () => {
    let analyse; try { JSON.parse('{x'); } catch (e) { analyse = e; }
    const sortant = Object.assign(new Error('request aborted'), { code: 'ECONNABORTED' }); // appel sortant coupé (banque…)
    for (const err of [new Error('panne'), new TypeError('x is not a function'), analyse, sortant, 'texte', { message: null }]) {
      expect(noiseKind(err, req)).toBeNull();
    }
  });

  test('entrées étranges : on alerte, sans jamais planter', () => {
    const piege = { get message() { throw new Error('piège'); } };
    expect(noiseKind(piege, req)).toBeNull();
    expect(noiseKind(null, req)).toBeNull();
    expect(noiseKind(new Error('CORS: origin x not allowed'), {})).toBeNull();
    expect(noiseKind(new Error('CORS: origin x not allowed'), undefined)).toBeNull();
    for (const o of [undefined, null, '', 'null', 'localhost', 42]) expect(isKnownForeignOrigin(o)).toBe(false);
  });

  test('coupe-circuit SENTRY_NOISE_3012=off : tout repart chez Sentry', async () => {
    process.env.SENTRY_NOISE_3012 = 'off';
    await depuis('http://localhost:3113');
    await jsonIllisible('/api/v1/auth/login');
    expect(mockCapture).toHaveBeenCalledTimes(2);
  });
});
