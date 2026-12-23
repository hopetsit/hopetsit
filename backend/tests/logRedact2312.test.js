// 23/12/2026 (BOB) — plus aucun jeton dans le journal du serveur.
//
// Constat : le journal des requêtes écrivait l'en-tête « Authorization » de chaque requête (le jeton de connexion
// de chaque utilisateur et de l'admin), et l'adresse journalisée portait parfois un jeton elle aussi. Ce test PROUVE,
// sur la vraie application (vraies routes, base Mongo en mémoire), que ce qui est écrit ne contient plus aucun de
// ces secrets, que la requête elle-même n'est pas touchée (le serveur lit toujours le vrai jeton), et que rien
// d'autre n'a changé dans le journal.
//
// Comment on lit le journal : le vrai logger (src/utils/logger.js) garde SA configuration ; seule sa sortie est
// remplacée par une liste en mémoire (mockLines), une ligne JSON par élément — exactement ce que Render reçoit.
//
// Aucun vrai secret ici : les jetons sont fabriqués pendant le test avec la clé de tests/setup-env.js, et les
// valeurs factices sont des phrases (« faux-…-ne-doit-pas-etre-ecrit ») qui ne ressemblent à aucune vraie clé.
// Les contrôles sont écrits pour ne jamais recopier un jeton dans la sortie du test, même en cas d'échec.
process.env.LOG_LEVEL = 'info'; // tests/setup-env.js met « silent » : ici on veut lire ce que le serveur écrit

const mockLines = [];
const mockOptions = [];
jest.mock('pino', () => {
  const real = jest.requireActual('pino');
  const mockPino = (options = {}) => {
    mockOptions.push(options);
    // Pas de mise en forme pino-pretty (elle tourne dans un autre fil) : on garde TOUT le reste de la configuration.
    const { transport, ...kept } = options;
    return real(kept, { write: (line) => { mockLines.push(line); } });
  };
  Object.assign(mockPino, real);
  mockPino.default = mockPino;
  mockPino.pino = mockPino;
  return mockPino;
});
jest.mock('../src/config/firebaseAdmin', () => ({
  messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }),
}));
jest.mock('../src/services/emailService', () => {
  const actual = jest.requireActual('../src/services/emailService');
  return { ...actual, sendEmail: jest.fn(async () => ({ messageId: 'capté' })) };
});

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const pinoHttp = require('pino-http');
const { MongoMemoryServer } = require('mongodb-memory-server');
const {
  CENSOR, REDACT, SECRET_REQUEST_HEADERS, maskUrl, maskQuery, maskRequest, maskError,
} = require('../src/utils/logRedact2312');

jest.setTimeout(30000);

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const parsed = (lines = mockLines) => lines.map((l) => JSON.parse(l));
/** Nombre de lignes du journal qui contiennent cette valeur (0 = elle n'a été écrite nulle part). */
const written = (value, lines = mockLines) => lines.filter((l) => l.includes(value)).length;
/** La ligne de fin de la requête dont l'adresse contient `mark` (on attend qu'elle soit écrite). */
const requestLine = async (mark, lines = mockLines) => {
  for (let i = 0; i < 250; i += 1) {
    const hit = parsed(lines).find((l) => l.req && l.res && String(l.req.url).includes(mark));
    if (hit) return hit;
    await sleep(20); // eslint-disable-line no-await-in-loop
  }
  throw new Error(`pas de ligne de requête pour « ${mark} »`);
};
/** Une valeur factice, reconnaissable, qui ne doit jamais se retrouver dans le journal. */
const fake = (tag) => `faux-${tag}-2312-ne-doit-pas-etre-ecrit`;
const oid = () => new mongoose.Types.ObjectId().toString();
const KEYS_LINE = ['level', 'time', 'pid', 'hostname', 'req', 'res', 'responseTime', 'msg'];
const KEYS_REQ = ['id', 'method', 'url', 'query', 'params', 'headers', 'remoteAddress', 'remotePort'];

// ═════════════════════════════════ la vraie application ═════════════════════════════════
describe('journal des requêtes de la vraie application', () => {
  let mongo; let app; let ownerId; let jeton;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    app = require('../src/app');
    ownerId = (await require('../src/models/Owner').collection.insertOne({
      name: 'Journal', email: 'journal2312@example.test', status: 'active', verified: true,
    })).insertedId;
    jeton = jwt.sign({ id: String(ownerId), role: 'owner' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  }, 120000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
  beforeEach(() => { mockLines.length = 0; });

  test('en-tête Authorization : la requête aboutit avec le vrai jeton, et le jeton n’est écrit nulle part', async () => {
    const r = await request(app).get('/api/v1/users/me/roles?m=jeton-entete').set('Authorization', `Bearer ${jeton}`);
    expect(r.status).toBe(200); // le serveur a lu le VRAI jeton : seule la copie du journal est masquée
    expect(r.body.activeRole).toBe('owner');

    const line = await requestLine('m=jeton-entete');
    expect(line.req.headers.authorization).toBe(CENSOR);
    expect(/bearer/i.test(JSON.stringify(line))).toBe(false);
    const [, corps, signature] = jeton.split('.');
    expect(written(jeton)).toBe(0);
    expect(written(corps)).toBe(0);
    expect(written(signature)).toBe(0);
    // et la ligne dit toujours ce qu'il faut pour suivre la requête
    expect(line.req.method).toBe('GET');
    expect(line.req.url).toBe('/api/v1/users/me/roles?m=jeton-entete');
    expect(line.res.statusCode).toBe(200);
    expect(typeof line.responseTime).toBe('number');
    expect(typeof line.req.id).toBe('number');
  });

  test('les autres en-têtes secrets sont masqués, les en-têtes ordinaires restent lisibles', async () => {
    const prefixes = {
      authorization: 'Bearer ',
      'proxy-authorization': 'Basic ',
      cookie: 'session=',
      'x-api-key': '',
      'x-admin-key': '',
      'x-swagger-auth': '',
      'x-signature': '',
      'x-hub-signature': 'sha1=',
      'x-hub-signature-256': 'sha256=',
      'persona-signature': 't=1,v1=',
      'x-sha2-signature': '',
    };
    // Chaque en-tête que le module déclare secret est essayé ici ; le minimum demandé le 23/12 en fait partie.
    expect(Object.keys(prefixes).sort()).toEqual([...SECRET_REQUEST_HEADERS].sort());
    for (const h of ['authorization', 'cookie', 'x-api-key', 'x-signature']) expect(SECRET_REQUEST_HEADERS).toContain(h);
    const ordinaires = {
      'user-agent': 'journal2312/1.0', 'accept-language': 'fr-FR', 'x-app-version': '675', 'x-app-platform': 'ios', 'x-timestamp': '1798000000',
    };

    let req = request(app).get('/api/v1/route-inconnue-2312?m=autres-entetes');
    for (const [name, prefix] of Object.entries(prefixes)) req = req.set(name, `${prefix}${fake(name)}`);
    for (const [name, value] of Object.entries(ordinaires)) req = req.set(name, value);
    expect((await req).status).toBe(404);

    const line = await requestLine('m=autres-entetes');
    for (const name of Object.keys(prefixes)) {
      expect([name, line.req.headers[name]]).toEqual([name, CENSOR]);
      expect([name, written(fake(name))]).toEqual([name, 0]);
    }
    for (const [name, value] of Object.entries(ordinaires)) expect([name, line.req.headers[name]]).toEqual([name, value]);
  });

  test('le reste de la ligne est inchangé : méthode, adresse, statut, durée, identifiant de requête', async () => {
    const url = '/api/v1/route-inconnue-2312?page=2&limit=20&city=Paris&m=ligne-intacte';
    expect((await request(app).get(url).set('Authorization', `Bearer ${fake('ligne')}`)).status).toBe(404);

    const line = await requestLine('m=ligne-intacte');
    expect(Object.keys(line)).toEqual(KEYS_LINE);
    expect(Object.keys(line.req)).toEqual(KEYS_REQ);
    expect(Object.keys(line.res)).toEqual(['statusCode', 'headers']);
    expect(line.level).toBe(30);
    expect(line.msg).toBe('request completed');
    expect(line.req.method).toBe('GET');
    expect(line.req.url).toBe(url);
    expect(line.req.query).toEqual({ page: '2', limit: '20', city: 'Paris', m: 'ligne-intacte' });
    expect(line.req.params).toEqual({});
    expect(typeof line.req.id).toBe('number');
    expect(typeof line.req.remoteAddress).toBe('string');
    expect(typeof line.req.remotePort).toBe('number');
    expect(line.res.statusCode).toBe(404);
    expect(typeof line.responseTime).toBe('number');
    expect(String(line.res.headers['content-type'])).toMatch(/text\/html/);
  });

  test('/health reste hors du journal des requêtes, comme avant', async () => {
    expect((await request(app).get('/health')).status).toBe(200);
    await request(app).get('/api/v1/route-inconnue-2312?m=apres-health');
    await requestLine('m=apres-health');
    expect(parsed().filter((l) => l.req && l.res && l.req.url === '/health')).toEqual([]);
  });

  test('facture ouverte avec ?token= : le jeton de connexion n’est pas dans l’adresse journalisée', async () => {
    const r = await request(app).get(`/api/v1/invoices/${oid()}/html?token=${jeton}&lang=fr&m=facture`);
    expect(r.status).toBe(404); // jeton accepté depuis l'adresse (un jeton refusé donne 401, voir plus bas) : facture inconnue
    const line = await requestLine('m=facture');
    expect(line.req.url.endsWith(`/html?token=${CENSOR}&lang=fr&m=facture`)).toBe(true);
    expect(line.req.query).toEqual({ token: CENSOR, lang: 'fr', m: 'facture' });
    expect(written(jeton)).toBe(0);
    expect(written(jeton.split('.')[2])).toBe(0);

    const refus = await request(app).get(`/api/v1/invoices/${oid()}/html?token=${fake('jeton-refuse')}&m=facture-refus`);
    expect(refus.status).toBe(401);
    await requestLine('m=facture-refus');
    expect(written(fake('jeton-refuse'))).toBe(0);
  });

  test('lien de vérification d’e-mail : le code est masqué, dans la ligne de requête ET dans l’avertissement « ancienne adresse »', async () => {
    const code = fake('code');
    const ancienne = `/auth/verify-link?email=journal2312%40example.test&code=${code}&m=lien-mail`;
    expect((await request(app).get(ancienne)).status).not.toBe(404);
    const line = await requestLine('m=lien-mail');
    const ecrit = `/auth/verify-link?email=journal2312%40example.test&code=${CENSOR}&m=lien-mail`;
    expect(line.req.url).toBe(ecrit);
    expect(line.req.query).toEqual({ email: 'journal2312@example.test', code: CENSOR, m: 'lien-mail' });
    const avertissement = parsed().find((l) => /^Deprecated unversioned API path/.test(l.msg) && String(l.path).includes('m=lien-mail'));
    expect(avertissement.path).toBe(ecrit);

    expect((await request(app).get(`/api/v1/auth/verify-link?email=journal2312%40example.test&code=${code}&m=lien-mail-v1`)).status).not.toBe(404);
    expect((await requestLine('m=lien-mail-v1')).req.url).toBe(`/api/v1/auth/verify-link?email=journal2312%40example.test&code=${CENSOR}&m=lien-mail-v1`);
    expect(written(code)).toBe(0);
  });

  test('lien de désabonnement : la signature « t » est masquée, et le lien marche toujours', async () => {
    const { unsubscribeToken } = require('../src/services/lifecycleEmailScheduler');
    const t = unsubscribeToken('owner', String(ownerId));
    const r = await request(app).get(`/api/v1/lifecycle/unsubscribe?r=owner&u=${ownerId}&t=${t}&m=desabonnement`);
    expect(r.status).toBe(200);
    const moi = await require('../src/models/Owner').findById(ownerId).select('marketingOptOut').lean();
    expect(moi.marketingOptOut).toBe(true); // la VRAIE signature est bien arrivée à la route

    const line = await requestLine('m=desabonnement');
    expect(line.req.url).toBe(`/api/v1/lifecycle/unsubscribe?r=owner&u=${ownerId}&t=${CENSOR}&m=desabonnement`);
    expect(line.req.query).toEqual({ r: 'owner', u: String(ownerId), t: CENSOR, m: 'desabonnement' });
    expect(written(t)).toBe(0);
  });

  test('question « pourquoi ? » : la signature « t » est masquée', async () => {
    const { tagFor } = require('../src/routes/ownerWhy0511');
    const p = oid(); const t = tagFor(p);
    expect((await request(app).get(`/owner-why?p=${p}&t=${t}&lang=fr&m=pourquoi`)).status).toBe(200); // signature reconnue (sinon 404)
    const line = await requestLine('m=pourquoi');
    expect(line.req.url).toBe(`/owner-why?p=${p}&t=${CENSOR}&lang=fr&m=pourquoi`);
    expect(written(t)).toBe(0);
  });

  test('lien signé « toujours libre ? » : la signature est masquée dans l’adresse ET dans la page d’origine (Referer)', async () => {
    const svc = require('../src/services/sitterFree1011');
    const token = svc.signAnswerLink({ applicationId: oid(), providerId: oid(), answer: 'yes' });
    const [donnees, signature] = token.split('.');
    expect(signature.length).toBeGreaterThan(20);

    const r = await request(app).get(`/api/v1/sitter-free/${token}?m=toujours-libre`);
    expect(r.status).toBe(410); // signature reconnue (sinon 400) : la candidature n'existe pas, c'est tout
    expect((await requestLine('m=toujours-libre')).req.url).toBe(`/api/v1/sitter-free/${donnees}.${CENSOR}?m=toujours-libre`);

    // Le bouton de la page renvoie le formulaire au même serveur : le navigateur joint l'adresse de la page.
    const page = `https://hopetsit-backend.onrender.com/api/v1/sitter-free/${token}`;
    const envoi = await request(app).post(`/api/v1/sitter-free/${token}?m=toujours-libre-envoi`).set('Referer', page);
    expect(envoi.status).toBe(410);
    const line = await requestLine('m=toujours-libre-envoi');
    expect(line.req.headers.referer).toBe(`https://hopetsit-backend.onrender.com/api/v1/sitter-free/${donnees}.${CENSOR}`);

    expect(written(signature)).toBe(0);
    expect(written(token)).toBe(0);
  });

  test('lien signé « proposer mon prix » : la signature est masquée', async () => {
    const svc = require('../src/services/priceOffer2211');
    const token = svc.signOfferLink({ applicationId: oid(), providerId: oid(), index: 0, answer: 'accept' });
    const [donnees, signature] = token.split('.');
    const r = await request(app).get(`/api/v1/price-offer/${token}?m=mon-prix`);
    expect(r.status).not.toBe(400); // signature reconnue
    expect((await requestLine('m=mon-prix')).req.url).toBe(`/api/v1/price-offer/${donnees}.${CENSOR}?m=mon-prix`);
    expect(written(signature)).toBe(0);
  });

  test('lien signé abîmé (caractère en trop) : la signature ne sort ni dans l’adresse ni dans le message d’erreur', async () => {
    const svc = require('../src/services/sitterFree1011');
    const token = svc.signAnswerLink({ applicationId: oid(), providerId: oid(), answer: 'no' });
    const [donnees, signature] = token.split('.');
    // « % » seul : Express ne sait pas décoder l'adresse et recopie le morceau fautif dans son erreur.
    expect((await request(app).get(`/api/v1/sitter-free/${token}%?m=abime-pourcent`)).status).toBe(400);
    expect((await requestLine('m=abime-pourcent')).req.url).toBe(`/api/v1/sitter-free/${donnees}.${CENSOR}?m=abime-pourcent`);
    const erreur = parsed().find((l) => l.msg === 'Unhandled Express error');
    expect(erreur.err.type).toBe('URIError');
    expect(erreur.err.message).toBe(`Failed to decode param '${CENSOR}'`);
    expect(erreur.err.stack.startsWith(`URIError: Failed to decode param '${CENSOR}'\n    at `)).toBe(true);

    await request(app).get(`/api/v1/sitter-free/${token}.html?m=abime-html`);
    expect((await requestLine('m=abime-html')).req.url).toBe(`/api/v1/sitter-free/${donnees}.${CENSOR}?m=abime-html`);
    await request(app).get(`/api/v1/sitter-free/${token}%20?m=abime-espace`);
    expect((await requestLine('m=abime-espace')).req.url).toBe(`/api/v1/sitter-free/${donnees}.${CENSOR}?m=abime-espace`);

    expect(written(signature)).toBe(0);
  });

  test('contact pub : l’identifiant (il vaut un lien de connexion) est coupé après 8 caractères', async () => {
    const id = crypto.randomBytes(16).toString('hex');
    expect((await request(app).get(`/api/v1/ad-leads/${id}?m=contact-pub`)).status).toBe(404);
    expect((await requestLine('m=contact-pub')).req.url).toBe(`/api/v1/ad-leads/${id.slice(0, 8)}${CENSOR}?m=contact-pub`);

    await request(app).post(`/api/v1/ad-leads/${id}/confirm?m=contact-pub-confirme`);
    expect((await requestLine('m=contact-pub-confirme')).req.url).toBe(`/api/v1/ad-leads/${id.slice(0, 8)}${CENSOR}/confirm?m=contact-pub-confirme`);

    // lien mal collé : un caractère en trop après l'identifiant
    await request(app).get(`/api/v1/ad-leads/${id}%20?m=contact-pub-espace`);
    expect((await requestLine('m=contact-pub-espace')).req.url).toBe(`/api/v1/ad-leads/${id.slice(0, 8)}${CENSOR}%20?m=contact-pub-espace`);
    await request(app).get(`/api/v1/ad-leads/${id}%?m=contact-pub-pourcent`);
    await requestLine('m=contact-pub-pourcent');

    expect(written(id)).toBe(0);
    expect(written(id.slice(8))).toBe(0);
  });

  test('page de paiement : le secret du paiement est masqué dans le journal, la page le reçoit toujours', async () => {
    const secret = fake('secret-paiement');
    const r = await request(app).get(`/api/v1/airwallex/checkout?intent=int_journal2312&secret=${secret}&currency=EUR&country=FR&m=paiement`);
    expect(r.status).toBe(200);
    expect(r.text.includes(secret)).toBe(true); // la page a bien reçu le VRAI secret

    const line = await requestLine('m=paiement');
    expect(line.req.url).toBe(`/api/v1/airwallex/checkout?intent=int_journal2312&secret=${CENSOR}&currency=EUR&country=FR&m=paiement`);
    expect(line.req.query).toEqual({ intent: 'int_journal2312', secret: CENSOR, currency: 'EUR', country: 'FR', m: 'paiement' });
    expect(written(secret)).toBe(0);
  });

  test('un jeton de connexion collé ailleurs dans l’adresse est reconnu à sa forme', async () => {
    await request(app).get(`/api/v1/route-inconnue-2312/${jeton}?suite=Bearer%20${jeton}&m=jeton-ailleurs`);
    const line = await requestLine('m=jeton-ailleurs');
    expect(line.req.url).toBe(`/api/v1/route-inconnue-2312/${CENSOR}?suite=Bearer%20${CENSOR}&m=jeton-ailleurs`);
    expect(line.req.query).toEqual({ suite: `Bearer ${CENSOR}`, m: 'jeton-ailleurs' });
    expect(written(jeton)).toBe(0);
    expect(written(jeton.split('.')[2])).toBe(0);
  });
});

// ═════════════════════════════════ rien d'autre ne change ═════════════════════════════════
describe('rien d’autre ne change dans le journal', () => {
  const before = []; // ce qu'écrivait le serveur jusqu'au 23/12 : le même pino, sans aucun masque
  let mini; let oldLogger; let logger;
  /** Une ligne brute, heure et durée mises à zéro (les deux seules valeurs qui diffèrent d'un journal à l'autre). */
  const sansHorloge = (raw) => raw.replace(/"time":\d+/, '"time":0').replace(/"responseTime":[\d.]+/, '"responseTime":0');
  const rawLine = async (mark, lines) => {
    await requestLine(mark, lines);
    return lines.find((l) => { const o = JSON.parse(l); return o.req && o.res && String(o.req.url).includes(mark); });
  };

  beforeAll(() => {
    oldLogger = jest.requireActual('pino')({ level: 'info' }, { write: (line) => { before.push(line); } });
    logger = require('../src/utils/logger'); // le vrai logger, avec sa configuration ; il écrit dans mockLines
    const ignore = (req) => req.url === '/health';
    mini = express();
    mini.use(pinoHttp({ logger: oldLogger, autoLogging: { ignore } })); // la ligne d'app.js AVANT le 23/12
    mini.use(pinoHttp({ logger, serializers: { req: maskRequest }, autoLogging: { ignore } })); // la ligne d'app.js APRÈS
    mini.get('/simple', (req, res) => res.json({ ok: true }));
    mini.get('/echo', (req, res) => {
      res.setHeader('Set-Cookie', [`session=${fake('set-cookie')}; HttpOnly`, 'theme=clair']);
      res.json({ authorization: req.headers.authorization, referer: req.headers.referer, query: req.query });
    });
  });
  beforeEach(() => { mockLines.length = 0; before.length = 0; });

  test('requête sans secret : la ligne écrite est la même, caractère pour caractère', async () => {
    const r = await request(mini).get('/simple?page=2&city=Paris&t=1798000000&m=sans-secret')
      .set('User-Agent', 'journal2312/1.0').set('Accept-Language', 'fr-FR').set('X-App-Version', '675')
      .set('Referer', 'https://www.hopetsit.com/garde-animaux/paris');
    expect(r.status).toBe(200);
    const avant = await rawLine('m=sans-secret', before);
    const apres = await rawLine('m=sans-secret', mockLines);
    expect(sansHorloge(apres)).toBe(sansHorloge(avant));
    expect(Object.keys(JSON.parse(apres))).toEqual(KEYS_LINE);
  });

  test('requête avec secrets : seules les valeurs secrètes changent, et la route a lu les vraies', async () => {
    const referer = `https://exemple.test/api/v1/price-offer/donnees.${fake('referer')}`;
    const r = await request(mini).get(`/echo?token=${fake('token')}&page=2&m=avec-secrets`)
      .set('Authorization', `Bearer ${fake('authorization')}`).set('Cookie', `session=${fake('cookie')}`)
      .set('X-Api-Key', fake('api-key')).set('X-Signature', fake('signature'))
      .set('Referer', referer).set('User-Agent', 'journal2312/1.0');
    expect(r.status).toBe(200);
    // La requête n'a pas été modifiée, bien que les deux journaux soient passés avant la route.
    expect(r.body).toEqual({
      authorization: `Bearer ${fake('authorization')}`, referer, query: { token: fake('token'), page: '2', m: 'avec-secrets' },
    });

    const avant = JSON.parse(await rawLine('m=avec-secrets', before));
    const apres = JSON.parse(await rawLine('m=avec-secrets', mockLines));
    // L'ancien réglage écrivait tout en clair : c'est le constat du 23/12 (et la preuve que ce test verrait une fuite).
    expect(avant.req.headers.authorization).toBe(`Bearer ${fake('authorization')}`);
    for (const tag of ['authorization', 'cookie', 'api-key', 'signature', 'referer', 'token', 'set-cookie']) {
      expect([tag, written(fake(tag), before) > 0]).toEqual([tag, true]);
      expect([tag, written(fake(tag))]).toEqual([tag, 0]);
    }
    // Le nouveau écrit la même ligne, où seules ces huit valeurs sont remplacées.
    const attendu = JSON.parse(JSON.stringify(avant));
    attendu.req.url = `/echo?token=${CENSOR}&page=2&m=avec-secrets`;
    attendu.req.query.token = CENSOR;
    attendu.req.headers.authorization = CENSOR;
    attendu.req.headers.cookie = CENSOR;
    attendu.req.headers['x-api-key'] = CENSOR;
    attendu.req.headers['x-signature'] = CENSOR;
    attendu.req.headers.referer = `https://exemple.test/api/v1/price-offer/donnees.${CENSOR}`;
    attendu.res.headers['set-cookie'] = CENSOR;
    const { time: t1, responseTime: d1, ...resteApres } = apres;
    const { time: t2, responseTime: d2, ...resteAttendu } = attendu;
    expect(resteApres).toEqual(resteAttendu);
    expect(Object.keys(apres.req.headers)).toEqual(Object.keys(avant.req.headers)); // même ordre des en-têtes
    expect(Object.keys(apres.req)).toEqual(KEYS_REQ);
  });

  test('journaux ordinaires (texte, objets, erreurs) : identiques à avant', () => {
    class ErreurMetier extends Error { constructor(m) { super(m); this.name = 'ErreurMetier'; this.code = 'E2312'; this.status = 409; } }
    const erreur = new ErreurMetier('Réservation déjà payée');
    const avecCause = new Error('Envoi impossible', { cause: new TypeError('fetch failed') });
    const essais = [
      (l) => l.info('[auth] verify-link OK journal2312@example.test'),
      (l) => l.info({ userId: 'u1', role: 'owner', expiresIn: 60 }, '[one-time-token] issued'),
      (l) => l.warn({ code: 'LIMIT_FILE_SIZE', path: '/api/v1/users/me/photo', userId: 'u1' }, 'Upload refusé'),
      (l) => l.warn({ path: '/health' }, 'Deprecated unversioned API path — migrate callers to /api/v1/*'),
      (l) => l.warn({ path: '/api/v1/bookings/65a1b2c3d4e5f60718293a4b/pay?lang=fr', method: 'POST', userRole: 'sitter', allowedRoles: ['owner'] }, '[requireRole] 403 forbidden'),
      (l) => l.error({ err: erreur }, 'Unhandled Express error'),
      (l) => l.error({ err: avecCause }, '[notif] échec'),
      (l) => l.error(erreur),
      (l) => l.error({ err: 'pas une erreur' }, 'texte'),
      (l) => l.error({ err: { code: 7 } }, 'objet sans message'),
      (l) => l.info({ url: 'https://api.exemple.test/v1/charges?limit=3', status: 200, ms: 41 }, 'appel sortant'),
      // valeurs inattendues sous les clés que le masque regarde : rien ne casse, rien ne change
      (l) => l.info({ req: 'texte', res: 42 }, 'req et res qui ne sont pas des requêtes'),
      (l) => l.info({ req: null, res: undefined }, 'vides'),
      (l) => l.info({ req: { headers: 'texte' }, res: { headers: null } }, 'en-têtes qui n’en sont pas'),
      (l) => l.info({ req: { id: 3, headers: { host: 'h' } }, res: { statusCode: 200, headers: {} } }, 'sans en-tête secret'),
      (l) => l.info({ url: 12, path: null, originalUrl: { a: 1 } }, 'adresses qui n’en sont pas'),
      (l) => l.error({ err: null }, 'erreur vide'),
      (l) => l.debug('jamais écrit au niveau info'),
    ];
    for (const essai of essais) { essai(oldLogger); essai(logger); }
    expect(mockLines.length).toBe(essais.length - 1);
    expect(mockLines.map(sansHorloge)).toEqual(before.map(sansHorloge));
  });

  test('en-tête Set-Cookie d’une réponse : masqué', async () => {
    await request(mini).get('/echo?m=cookie-reponse');
    const line = await requestLine('m=cookie-reponse');
    expect(line.res.headers['set-cookie']).toBe(CENSOR);
    expect(written(fake('set-cookie'))).toBe(0);
    expect(written(fake('set-cookie'), before)).toBe(1);
  });

  test('les deux modes du logger (production et développement) portent les mêmes masques', () => {
    const optionsEn = (env) => {
      const saved = process.env.NODE_ENV;
      let options; let lines;
      jest.isolateModules(() => {
        process.env.NODE_ENV = env;
        const start = mockOptions.length;
        mockLines.length = 0;
        const l = require('../src/utils/logger');
        options = mockOptions[start];
        // Le logger de ce mode, tel que le serveur l'utilise : une ligne avec adresse, une avec en-têtes.
        l.info({ path: `/api/v1/invoices/x/html?token=${fake('mode')}` }, 'essai adresse');
        l.child({ req: { headers: { authorization: `Bearer ${fake('mode')}`, 'x-api-key': fake('mode'), host: 'h' } } }).info('essai en-têtes');
        lines = parsed();
      });
      process.env.NODE_ENV = saved;
      return { options, lines };
    };
    const prod = optionsEn('production');
    const dev = optionsEn('development');
    expect(prod.options.transport).toBeUndefined(); // production : JSON brut vers Render, comme avant
    expect(prod.options.level).toBe('info');
    expect(dev.options.transport).toEqual({ target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss.l', ignore: 'pid,hostname' } });
    for (const { options, lines } of [prod, dev]) {
      expect(options.redact).toEqual(REDACT); // même contenu (le module est rechargé à part pour chaque mode)
      expect(Object.keys(options.serializers).sort()).toEqual(['err', 'originalUrl', 'path', 'url']);
      expect(lines[0].path).toBe(`/api/v1/invoices/x/html?token=${CENSOR}`);
      expect(lines[1].req.headers).toEqual({ authorization: CENSOR, 'x-api-key': CENSOR, host: 'h' });
      expect(written(fake('mode'))).toBe(0);
    }
    // Le minimum demandé le 23/12, écrit en toutes lettres.
    for (const chemin of ['req.headers["authorization"]', 'req.headers["cookie"]', 'req.headers["x-api-key"]', 'req.headers["x-signature"]', 'res.headers["set-cookie"]']) {
      expect(REDACT.paths).toContain(chemin);
    }
    expect(REDACT.censor).toBe(CENSOR);
  });
});

// ═════════════════════════════════ adresse par adresse ═════════════════════════════════
describe('maskUrl : adresse par adresse', () => {
  const j = jwt.sign({ id: '0'.repeat(24), role: 'owner' }, 'cle-locale-de-ce-test', { expiresIn: '1h' });
  const hex32 = `a1b2c3d4${'e5f60718293a4b5c6d7e8f90'}`;
  const ID = '65a1b2c3d4e5f60718293a4b';

  test.each([
    ['facture, jeton en paramètre', `/api/v1/invoices/${ID}/html?token=${j}&lang=fr`, `/api/v1/invoices/${ID}/html?token=${CENSOR}&lang=fr`],
    ['vérification d’e-mail', '/auth/verify-link?email=a%40b.fr&code=482913', `/auth/verify-link?email=a%40b.fr&code=${CENSOR}`],
    ['vérification d’e-mail, /api/v1 et barre finale', '/api/v1/auth/verify-link/?code=482913&email=a%40b.fr', `/api/v1/auth/verify-link/?code=${CENSOR}&email=a%40b.fr`],
    ['« code » sur une route inconnue : masqué par prudence', '/api/v1/nouvelle-route?code=abc', `/api/v1/nouvelle-route?code=${CENSOR}`],
    ['désabonnement', `/api/v1/lifecycle/unsubscribe?r=owner&u=${ID}&t=0123456789abcdef0123456789abcdef`, `/api/v1/lifecycle/unsubscribe?r=owner&u=${ID}&t=${CENSOR}`],
    ['pourquoi ?', `/owner-why?p=${ID}&t=0123456789abcdef`, `/owner-why?p=${ID}&t=${CENSOR}`],
    ['pourquoi ? (réponse)', `/owner-why/answer?p=${ID}&t=0123456789abcdef&a=price&lang=fr`, `/owner-why/answer?p=${ID}&t=${CENSOR}&a=price&lang=fr`],
    ['toujours libre ?', '/api/v1/sitter-free/donnees.signature', `/api/v1/sitter-free/donnees.${CENSOR}`],
    ['toujours libre ?, ancienne adresse', '/sitter-free/donnees.signature?x=1', `/sitter-free/donnees.${CENSOR}?x=1`],
    ['proposer mon prix', '/api/v1/price-offer/donnees.signature', `/api/v1/price-offer/donnees.${CENSOR}`],
    ['lien signé sans point', '/api/v1/price-offer/sans-point', `/api/v1/price-offer/${CENSOR}`],
    ['lien signé suivi de .html', '/api/v1/sitter-free/donnees.signature.html', `/api/v1/sitter-free/donnees.${CENSOR}`],
    ['lien signé avec hôte', 'https://hote.example/api/v1/sitter-free/donnees.signature?x=1', `https://hote.example/api/v1/sitter-free/donnees.${CENSOR}?x=1`],
    ['contact pub', `/api/v1/ad-leads/${hex32}`, `/api/v1/ad-leads/a1b2c3d4${CENSOR}`],
    ['contact pub, confirmation', `/api/v1/ad-leads/${hex32}/confirm`, `/api/v1/ad-leads/a1b2c3d4${CENSOR}/confirm`],
    ['contact pub, admin', `/api/v1/admin/ad-leads/${hex32}/draft?x=1`, `/api/v1/admin/ad-leads/a1b2c3d4${CENSOR}/draft?x=1`],
    ['page de paiement', '/api/v1/airwallex/checkout?intent=int_1&secret=cs_1&customer=cus_1&currency=EUR', `/api/v1/airwallex/checkout?intent=int_1&secret=${CENSOR}&customer=cus_1&currency=EUR`],
    ['noms toujours secrets', '/x?access_token=a&client_secret=b&password=c&apiKey=d&api_key=e&signature=f&sig=g&key=h&otp=i&jwt=k&ott=l', `/x?access_token=${CENSOR}&client_secret=${CENSOR}&password=${CENSOR}&apiKey=${CENSOR}&api_key=${CENSOR}&signature=${CENSOR}&sig=${CENSOR}&key=${CENSOR}&otp=${CENSOR}&jwt=${CENSOR}&ott=${CENSOR}`],
    ['majuscules', '/x?Token=a&TOKEN=b', `/x?Token=${CENSOR}&TOKEN=${CENSOR}`],
    ['nom encodé', '/x?%74oken=a', `/x?%74oken=${CENSOR}`],
    ['crochets', '/x?token[]=a&token[0]=b&a[secret]=c&t[]=d&code[0]=e', `/x?token[]=${CENSOR}&token[0]=${CENSOR}&a[secret]=${CENSOR}&t[]=d&code[0]=${CENSOR}`],
    ['« ? » en trop', '/x?a=1?token=zzz&b=2', `/x?a=1?token=${CENSOR}&b=2`],
    ['jeton dans le chemin', `/x/${j}`, `/x/${CENSOR}`],
    ['jeton après un caractère encodé', `/x?next=Bearer%20${j}`, `/x?next=Bearer%20${CENSOR}`],
    ['jeton sans nom de paramètre', `/x?${j}`, `/x?${CENSOR}`],
  ])('%s', (cas, appele, ecrit) => {
    expect(maskUrl(appele) === ecrit).toBe(true);
  });

  test.each([
    ['code POSTAL : pas un secret', '/api/v1/geo/postal?code=75011&country=FR'],
    ['« t » ailleurs : un simple horodatage', '/api/v1/posts/requests?page=2&limit=20&t=1798000000'],
    ['identifiant de 24 caractères', `/api/v1/users/${ID}`],
    ['accord de réservation', `/api/v1/bookings/${ID}/agreement?lang=fr`],
    ['32 caractères ailleurs que chez les contacts pub', `/api/v1/media/${hex32}`],
    ['recherche autour de moi', '/api/v1/sitters/nearby?lat=48.85&lng=2.35&radius=10&service=pet_sitting'],
    ['filtres de l’admin', '/api/v1/admin/users?q=marie&status=active&state=held&keyword=chien&ref=A12'],
    ['e-mail en paramètre', '/api/v1/auth/resend-code?email=a%40b.fr'],
    ['valeurs vides', '/api/v1/x?token=&code=&vide='],
    ['santé', '/health'],
    ['racine', '/'],
    ['point d’interrogation seul', '/api/v1/x?'],
    ['fichier', '/tmp/uploads/photo.jpg'],
  ])('inchangée — %s', (cas, adresse) => {
    expect(maskUrl(adresse)).toBe(adresse);
  });

  test('ne casse jamais : ce qui n’est pas une adresse ressort tel quel', () => {
    const f = () => {}; const o = {}; const a = [];
    for (const v of [undefined, null, 0, 42, true, o, a, f]) expect(maskUrl(v)).toBe(v);
    expect(maskUrl('')).toBe('');
    expect(maskUrl('/x?%E0%A4%A=1&token=%zz&%=1')).toBe(`/x?%E0%A4%A=1&token=${CENSOR}&%=1`);
    for (const v of [undefined, null, 'texte', 42]) {
      expect(maskRequest(v)).toBe(v);
      expect(maskQuery(v, '/x')).toBe(v);
      expect(maskError(v)).toBe(v);
    }
  });

  test('adresse très longue ou piégée : réponse immédiate (pas d’emballement)', () => {
    const pieges = [
      `/x?${'eyJ'.repeat(20000)}`,
      `/x?${'%20eyJaaaaaaaaaa'.repeat(4000)}`,
      `/${'a'.repeat(60000)}?${'b'.repeat(60000)}`,
      `/x?${'&'.repeat(60000)}`,
      `/x?${'?'.repeat(60000)}`,
      `/api/v1/sitter-free/${'.'.repeat(60000)}`,
      `/api/v1/ad-leads/${'a'.repeat(60000)}`,
      `/x?a=${'eyJabcdefghij.'.repeat(4000)}`,
    ];
    const t0 = Date.now();
    for (const p of pieges) expect(typeof maskUrl(p)).toBe('string');
    expect(typeof maskError({ message: `Failed to decode param '${'x'.repeat(60000)}`, stack: "'".repeat(60000) }).message).toBe('string');
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  test('maskQuery et maskRequest travaillent sur des copies : la requête n’est jamais modifiée', () => {
    const query = { token: 'a', page: '2', liste: ['x', { secret: 'b' }], vide: '', code: 'c' };
    const copie = JSON.parse(JSON.stringify(query));
    expect(maskQuery(query, '/api/v1/x?token=a')).toEqual({ token: CENSOR, page: '2', liste: ['x', { secret: CENSOR }], vide: '', code: CENSOR });
    expect(maskQuery({ code: '75011', country: 'FR' }, '/api/v1/geo/postal?code=75011')).toEqual({ code: '75011', country: 'FR' });
    expect(query).toEqual(copie);

    const headers = { host: 'h', referer: 'https://exemple.test/api/v1/sitter-free/donnees.signature', authorization: 'Bearer x' };
    const out = maskRequest({ id: 1, method: 'GET', url: '/a?token=a', query, params: {}, headers });
    expect(out.url).toBe(`/a?token=${CENSOR}`);
    expect(out.headers).not.toBe(headers);
    expect(headers.referer).toBe('https://exemple.test/api/v1/sitter-free/donnees.signature');
    expect(out.headers.referer).toBe(`https://exemple.test/api/v1/sitter-free/donnees.${CENSOR}`);
    expect(out.headers.authorization).toBe('Bearer x'); // les en-têtes secrets : c'est `redact` qui les masque, juste après
    expect(query).toEqual(copie);
    // Rien à masquer dans les en-têtes : pas de copie, le même objet.
    const ordinaires = { host: 'h', referer: 'https://www.hopetsit.com/garde-animaux/paris' };
    expect(maskRequest({ url: '/a', headers: ordinaires }).headers).toBe(ordinaires);
  });

  test('message d’erreur qui recopie un morceau d’adresse : masqué, le reste du texte intact', () => {
    const card = maskError({
      type: 'URIError',
      message: "Failed to decode param 'donnees.signature%'",
      stack: "URIError: Failed to decode param 'donnees.signature%'\n    at decode_param (layer.js:172:11)",
    });
    expect(card).toEqual({
      type: 'URIError',
      message: `Failed to decode param '${CENSOR}'`,
      stack: `URIError: Failed to decode param '${CENSOR}'\n    at decode_param (layer.js:172:11)`,
    });
    const ordinaire = { type: 'Error', message: 'Réservation déjà payée (booking 65a1b2c3d4e5f60718293a4b)', stack: 'Error: Réservation déjà payée\n    at pay (bookingController.js:10:3)' };
    expect(maskError({ ...ordinaire })).toEqual(ordinaire);
    expect(maskError({ message: `jwt malformed: ${j}` }).message).toBe(`jwt malformed: ${CENSOR}`);
  });
});

// ═════════════════════════════════ garde-fous pour les prochains ═════════════════════════════════
describe('garde-fous : ce que le serveur lit', () => {
  const sources = [];
  beforeAll(() => {
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (full.endsWith('.js')) sources.push(fs.readFileSync(full, 'utf8'));
      }
    };
    walk(path.join(__dirname, '..', 'src'));
  });

  test('tout en-tête au nom de secret lu par le serveur est dans la liste masquée', () => {
    const lus = new Set();
    const LECTURE = /req\.(?:headers\[\s*['"]([^'"]+)['"]\s*\]|headers\.([A-Za-z_]+)|get\(\s*['"]([^'"]+)['"]\s*\)|header\(\s*['"]([^'"]+)['"]\s*\))/g;
    for (const src of sources) for (const m of src.matchAll(LECTURE)) lus.add((m[1] || m[2] || m[3] || m[4]).toLowerCase());
    expect(lus.has('authorization')).toBe(true); // le filet attrape bien les lectures
    const PAS_SECRETS = new Set(['idempotency-key']); // identifiant d'un envoi (anti double paiement), pas une clé d'accès
    const oublies = [...lus].filter((h) => /auth|token|secret|signature|password|cookie|key/.test(h) && !PAS_SECRETS.has(h) && !SECRET_REQUEST_HEADERS.includes(h));
    expect(oublies).toEqual([]);
  });

  test('tout paramètre d’adresse au nom de secret lu par le serveur est masqué', () => {
    const lus = new Set();
    for (const src of sources) {
      for (const m of src.matchAll(/req\.query\.([A-Za-z_][A-Za-z0-9_]*)/g)) lus.add(m[1]);
      for (const m of src.matchAll(/\{([^{}=]*)\}\s*=\s*req\.query\b/g)) {
        for (const nom of m[1].split(',')) { const n = nom.split(/[:=]/)[0].trim(); if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(n)) lus.add(n); }
      }
    }
    for (const attendu of ['token', 'secret', 'code']) expect([attendu, lus.has(attendu)]).toEqual([attendu, true]);
    const secrets = [...lus].filter((n) => /token|secret|sig|key|pass|otp|jwt|auth|^code$/i.test(n));
    const nonMasques = secrets.filter((n) => maskUrl(`/api/v1/route-inconnue?${n}=valeur`) !== `/api/v1/route-inconnue?${n}=${CENSOR}`);
    expect(nonMasques).toEqual([]);
  });
});
