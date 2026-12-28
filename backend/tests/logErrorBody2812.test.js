// 28/12/2026 (BOB) — le journal du serveur n'écrit plus ce qu'une personne a envoyé dans une requête illisible.
//
// Constat (trouvé en vérifiant les corrections Sentry sur la vraie application) : quand le JSON d'une requête est
// illisible, Express range le texte ENTIER reçu dans son erreur (champ « body »), et le journal recopiait tous les
// champs de l'erreur dans la ligne « Unhandled Express error » — donc, pour une connexion mal formée, le mot de
// passe. Le message de Node en cite en plus un extrait (jusqu'à 21 caractères : tout le texte s'il est court).
//
// Ce test PROUVE, sur la vraie application (vraies routes, base Mongo en mémoire), que plus rien de ce texte n'est
// écrit, que la réponse faite à l'appelant n'a pas changé, et que le reste de la fiche d'erreur est intact.
// Le vrai logger garde SA configuration ; seule sa sortie est remplacée par une liste en mémoire (mockLines).
//
// Aucun vrai secret ici : les valeurs factices sont fabriquées par morceaux. En cas d'échec, les contrôles ne
// recopient que des comptes, jamais une valeur.
process.env.LOG_LEVEL = 'info'; // tests/setup-env.js met « silent » : ici on veut lire ce que le serveur écrit

const mockLines = [];
jest.mock('pino', () => {
  const real = jest.requireActual('pino');
  const mockPino = (options = {}) => {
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
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { CENSOR, maskError } = require('../src/utils/logRedact2312');

jest.setTimeout(30000);

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const parsed = () => mockLines.map((l) => JSON.parse(l));
/** Nombre de lignes du journal qui contiennent cette valeur (0 = elle n'a été écrite nulle part). */
const written = (value) => mockLines.filter((l) => l.includes(value)).length;
/** La ligne de fin de la requête dont l'adresse contient `mark` (on attend qu'elle soit écrite). */
const requestLine = async (mark) => {
  for (let i = 0; i < 250; i += 1) {
    const hit = parsed().find((l) => l.req && l.res && String(l.req.url).includes(mark));
    if (hit) return hit;
    await sleep(20); // eslint-disable-line no-await-in-loop
  }
  throw new Error(`pas de ligne de requête pour « ${mark} »`);
};
/** Le message que Node donne, tel quel, pour ce texte JSON illisible (sans passer par le serveur). */
const messageBrut = (texte) => {
  try { JSON.parse(texte); } catch (err) { return String(err.message); }
  throw new Error('ce texte est du JSON valide : le cas ne teste rien');
};
// Valeurs factices, reconnaissables à leur début (« zq7Kx2812 », « zw5Ht2812 »…), qui ne ressemblent à aucune clé.
const SECRET = ['zq7Kx2812', 'mot-de-passe-factice', 'jamais-ecrit'].join('-');
const CODE = ['zw5Ht2812', 'code'].join('-'); // court : Node cite alors le texte ENTIER dans son message
const FICHE = ['type', 'message', 'stack', 'expose', 'statusCode', 'status', 'body'];

// ═════════════════════════════════ la vraie application ═════════════════════════════════
describe('requête au JSON illisible sur la vraie application', () => {
  let mongo; let app;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    app = require('../src/app');
  }, 120000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
  beforeEach(() => { mockLines.length = 0; });

  const envoyer = (adresse, corps) => request(app).post(adresse)
    .set('content-type', 'application/json')
    .set('x-app-version', '675')
    .send(corps);
  const erreurEcrite = () => parsed().filter((l) => l.msg === 'Unhandled Express error');

  test('connexion mal formée : le mot de passe envoyé n’est écrit nulle part, la fiche d’erreur garde le reste', async () => {
    const corps = `{"email":"journal2812@example.test","password":"${SECRET}",`; // JSON coupé avant la fin
    const brut = messageBrut(corps);
    const reponse = await envoyer('/api/v1/auth/login?m=json-coupe', corps);
    expect(reponse.status).toBe(400);
    expect(reponse.body.error).toBe(brut); // la réponse à l'appelant est celle d'avant

    const lignes = erreurEcrite();
    expect(lignes).toHaveLength(1);
    const { err } = lignes[0];
    expect(lignes[0].level).toBe(50);
    expect(Object.keys(err)).toEqual(FICHE); // mêmes champs, même ordre
    expect(err.body).toBe(CENSOR);
    expect(err.type).toBe('SyntaxError');
    expect(err.message).toBe(brut); // ce message-là ne cite rien : il est écrit tel quel
    expect(err.stack.startsWith(`SyntaxError: ${brut}\n    at `)).toBe(true);
    expect([err.expose, err.statusCode, err.status]).toEqual([true, 400, 400]);

    // (une requête refusée à la lecture n'a pas de ligne au journal des requêtes : il est branché après le lecteur)
    expect(parsed().filter((l) => l.req)).toHaveLength(0);
    expect(written(SECRET)).toBe(0);
    expect(written(SECRET.slice(0, 9))).toBe(0);
  });

  test('valeur sans guillemets : l’extrait que Node cite dans son message est masqué lui aussi', async () => {
    const corps = `{"email":"journal2812@example.test","password": ${SECRET}, "x":1}`;
    const brut = messageBrut(corps);
    expect(brut).toContain(SECRET.slice(0, 9)); // sur ce Node, le message cite bien le début de la valeur
    const reponse = await envoyer('/api/v1/auth/login?m=sans-guillemets', corps);
    expect(reponse.status).toBe(400);
    expect(reponse.body.error).toBe(brut);

    const lignes = erreurEcrite();
    expect(lignes).toHaveLength(1);
    const attendu = brut.replace(/"[\s\S]*"/, `"${CENSOR}"`); // tout ce que Node met entre guillemets
    expect(lignes[0].err.message).toBe(attendu);
    expect(lignes[0].err.stack.startsWith(`SyntaxError: ${attendu}\n    at `)).toBe(true);
    expect(lignes[0].err.body).toBe(CENSOR);
    expect(written(SECRET.slice(0, 9))).toBe(0);
    expect(written(SECRET.slice(-12))).toBe(0);
  });

  test('texte court (un code) : Node le cite EN ENTIER dans son message — il n’est plus écrit', async () => {
    const corps = `{"c":${CODE}}`;
    expect(corps.length).toBeLessThanOrEqual(21);
    const brut = messageBrut(corps);
    expect(brut).toContain(corps); // sur ce Node, tout le texte est dans le message
    const reponse = await envoyer('/api/v1/auth/login?m=texte-court', corps);
    expect(reponse.status).toBe(400);
    expect(reponse.body.error).toBe(brut);

    const lignes = erreurEcrite();
    expect(lignes).toHaveLength(1);
    expect(lignes[0].err.message).toBe(brut.replace(corps, CENSOR));
    expect(lignes[0].err.body).toBe(CENSOR);
    expect(written(CODE)).toBe(0);
    expect(written(CODE.slice(0, 9))).toBe(0);
  });

  test('formulaire envoyé comme du JSON, ou simple texte entre guillemets : même protection', async () => {
    const formulaire = `email=journal2812%40example.test&password=${SECRET}`;
    expect((await envoyer('/api/v1/auth/login?m=formulaire', formulaire)).status).toBe(400);
    const seul = JSON.stringify(SECRET); // du JSON valide, mais pas un objet : Express le refuse aussi
    expect((await envoyer('/api/v1/auth/login?m=texte-seul', seul)).status).toBe(400);

    const lignes = erreurEcrite();
    expect(lignes).toHaveLength(2);
    expect(lignes.map((l) => l.err.body)).toEqual([CENSOR, CENSOR]);
    expect(lignes.map((l) => Object.keys(l.err))).toEqual([FICHE, FICHE]);
    expect(written(SECRET)).toBe(0);
    expect(written(SECRET.slice(0, 9))).toBe(0);
  });

  test('une requête lisible n’écrit aucune erreur, et le serveur lit toujours ce qu’on lui envoie', async () => {
    const reponse = await envoyer('/api/v1/auth/login?m=lisible', JSON.stringify({ email: 'inconnu2812@example.test', password: SECRET }));
    expect(reponse.status).toBeGreaterThanOrEqual(400);
    expect(reponse.status).toBeLessThan(500); // identifiants inconnus : refus ordinaire, pas une erreur du serveur
    await requestLine('m=lisible');
    expect(erreurEcrite()).toHaveLength(0);
    expect(written(SECRET)).toBe(0);
  });
});

// ═════════════════════════════════ la fiche d'erreur, cas par cas ═════════════════════════════════
describe('fiche d’erreur du journal', () => {
  const logger = require('../src/utils/logger');
  beforeEach(() => { mockLines.length = 0; });
  const fiche = (err) => { logger.error({ err }, 'essai'); return parsed().pop().err; };
  const erreurExpress = (message, body) => Object.assign(new SyntaxError(message), {
    expose: true, statusCode: 400, status: 400, body, type: 'entity.parse.failed',
  });

  test('l’erreur d’origine n’est jamais modifiée : seule la copie écrite au journal est masquée', () => {
    const texte = `{"password":"${SECRET}"`;
    const message = `Unexpected token 'z', "{"c":${CODE}}" is not valid JSON`;
    const err = erreurExpress(message, texte);
    const ecrit = fiche(err);
    expect(ecrit.body).toBe(CENSOR);
    expect(ecrit.message).toBe(`Unexpected token 'z', "${CENSOR}" is not valid JSON`);
    expect(err.body).toBe(texte);
    expect(err.message).toBe(message);
    expect(err.stack).toContain(CODE);
    expect(written(SECRET) + written(CODE)).toBe(0);
  });

  test.each([
    ['un texte', `{"password":"${SECRET}"}`],
    ['des octets', Buffer.from(SECRET)],
    ['un objet déjà lu', { password: SECRET, nested: { token: SECRET } }],
    ['une liste', [SECRET]],
    ['un nombre', 123456],
  ])('corps joint à l’erreur — %s : « [Redacted] »', (_nom, body) => {
    expect(fiche(erreurExpress('Corps refusé par le serveur', body)).body).toBe(CENSOR);
    expect(written(SECRET)).toBe(0);
  });

  test('corps vide ou absent : la fiche est celle d’avant', () => {
    expect(fiche(erreurExpress('Corps refusé par le serveur', '')).body).toBe('');
    expect(fiche(erreurExpress('Corps refusé par le serveur', null)).body).toBeNull();
    expect(fiche(erreurExpress('Corps refusé par le serveur', false)).body).toBe(false);
    const sans = fiche(Object.assign(new Error('Fichier trop lourd, sans corps joint'), { status: 413, limit: 100, length: 250 }));
    expect(Object.keys(sans)).toEqual(['type', 'message', 'stack', 'status', 'limit', 'length']);
    expect(sans).toMatchObject({ type: 'Error', message: 'Fichier trop lourd, sans corps joint', status: 413, limit: 100, length: 250 });
  });

  test.each([
    // les quatre formes du message de Node (texte court, début, milieu, fin), plus les cas tordus
    [`Unexpected token 'z', "{"c":${CODE}}" is not valid JSON`, `Unexpected token 'z', "${CENSOR}" is not valid JSON`],
    ['Unexpected token \'e\', "email=jour"... is not valid JSON', `Unexpected token 'e', "${CENSOR}"... is not valid JSON`],
    [`Unexpected token 'z', ..."ssword": ${CODE.slice(0, 10)}"... is not valid JSON`, `Unexpected token 'z', ..."${CENSOR}"... is not valid JSON`],
    [`Unexpected token '}', ..."${CODE}}" is not valid JSON`, `Unexpected token '}', ..."${CENSOR}" is not valid JSON`],
    [`Unexpected token '"', ""${CODE.slice(0, 9)}"... is not valid JSON`, `Unexpected token '"', "${CENSOR}"... is not valid JSON`],
    [`Unexpected token ',', "[1,2,,"${CODE}"]" is not valid JSON`, `Unexpected token ',', "${CENSOR}" is not valid JSON`],
    [`Unexpected token 'z', "ligne 1\nligne ${CODE}" is not valid JSON`, `Unexpected token 'z', "${CENSOR}" is not valid JSON`],
  ])('message de Node qui cite le texte fautif : %j', (message, attendu) => {
    expect(maskError({ message }).message).toBe(attendu);
    const pile = `SyntaxError: ${message}\n    at JSON.parse (<anonymous>)\n    at parse (/srv/node_modules/body-parser/lib/types/json.js:92:19)`;
    expect(maskError({ stack: pile }).stack).toBe(`SyntaxError: ${attendu}\n    at JSON.parse (<anonymous>)\n    at parse (/srv/node_modules/body-parser/lib/types/json.js:92:19)`);
    expect(maskError({ message: maskError({ message }).message }).message).toBe(attendu); // deux passages = un passage
  });

  test.each([
    'Unterminated string in JSON at position 54 (line 1 column 55)',
    'Expected double-quoted property name in JSON at position 28 (line 1 column 29)',
    'Unexpected end of JSON input',
    '"undefined" is not valid JSON', // valeurs fixes de Node, sans rien d'envoyé : utiles pour comprendre un bug
    '"[object Object]" is not valid JSON',
    'Réservation "65a1b2c3d4e5f60718293a4b", "payée" : déjà traitée',
    'Le paiement, "en attente", est introuvable pour cette réservation',
    'court, "x" is',
  ])('messages qui ne citent rien d’envoyé : inchangés — %j', (message) => {
    expect(maskError({ message }).message).toBe(message);
    expect(maskError({ stack: `Error: ${message}\n    at x (y.js:1:1)` }).stack).toBe(`Error: ${message}\n    at x (y.js:1:1)`);
  });

  test('ne casse jamais, et reste immédiat sur un texte énorme ou piégé', () => {
    for (const valeur of [null, undefined, 'texte', 7, true]) expect(maskError(valeur)).toBe(valeur);
    const figee = Object.freeze({ message: `Unexpected token 'z', "${CODE}" is not valid JSON`, body: SECRET });
    expect(() => maskError(figee)).not.toThrow();
    const piege = `${', "'.repeat(60000)}${'a'.repeat(300)} is not valid JSON${', "'.repeat(60000)}`;
    const debut = Date.now();
    expect(typeof maskError({ message: piege, stack: piege }).message).toBe('string');
    expect(Date.now() - debut).toBeLessThan(2000);
  });
});

test('garde-fou sur le code : l’application écrit bien l’erreur sous la clé « err », celle que le logger nettoie', () => {
  const serveur = fs.readFileSync(path.join(__dirname, '..', 'src', 'app.js'), 'utf8');
  expect(serveur).toMatch(/logger\.error\(\{ err \}, 'Unhandled Express error'\);/);
  const journal = fs.readFileSync(path.join(__dirname, '..', 'src', 'utils', 'logger.js'), 'utf8');
  expect(journal).toMatch(/maskError\(card\)/);
  expect(journal).toMatch(/serializers: \{[^}]*err: errorCard[^}]*\}/);
});
