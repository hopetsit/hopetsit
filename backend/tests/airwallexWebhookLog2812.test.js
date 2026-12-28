// 28/12/2026 (BOB) — le journal du serveur n'écrit plus aucun morceau du secret du webhook Airwallex.
//
// Constat (23/12) : quand la signature d'un appel reçu sur /webhooks/airwallex était refusée, la ligne écrite au
// journal portait les 6 premiers caractères du secret (« secret_starts »), sa longueur (« secret_len »), et — par le
// message d'erreur du service, recopié tel quel — les 16 premiers caractères de chaque signature ATTENDUE (une par
// format essayé). Or n'importe qui peut appeler cette adresse avec une fausse signature : ces morceaux s'écrivaient
// donc à la demande.
//
// Ce test fait tourner le VRAI contrôleur et la VRAIE vérification de signature, derrière la même route que
// src/app.js (corps brut), et lit ce que le serveur écrit : le vrai logger garde sa configuration, seule sa sortie
// est remplacée par une liste en mémoire (une ligne JSON par élément, comme sur Render). Aucune base de données :
// les événements envoyés ici n'ont pas d'identifiant et portent un nom inconnu, le serveur n'a rien à enregistrer.
//
// Aucun vrai secret ici : les deux secrets factices sont fabriqués par morceaux pendant le test. En cas d'échec, le
// test ne recopie que des comptes et des noms, jamais une valeur.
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

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const airwallex = require('../src/services/airwallexService');
const { handleAirwallexWebhook } = require('../src/controllers/airwallexWebhookController');

const SRC = path.join(__dirname, '..', 'src');
const CHEMIN = '/webhooks/airwallex';
const VARIABLES = ['AIRWALLEX_WEBHOOK_SECRET', 'AIRWALLEX_WEBHOOK_PERMISSIVE', 'WEBHOOK_REPLAY_0412'];
const avant = Object.fromEntries(VARIABLES.map((nom) => [nom, process.env[nom]]));

// Deux formes de secret factice : avec le préfixe habituel d'un secret de webhook, et sans (tout le début est
// alors secret). Fabriqués par morceaux, pour qu'aucun texte de ce fichier ne ressemble à une vraie clé.
const PREFIXE = ['wh', 'sec', '_'].join('');
const SECRETS = [
  ['avec le préfixe habituel', `${PREFIXE}${['faux2812', 'temoin', 'jamais', 'ecrit'].join('X')}`],
  ['sans préfixe', ['k9faux2812', 'temoin', 'jamais', 'ecrit'].join('-')],
];

// La même route que src/app.js : corps BRUT (c'est lui qui est signé), puis le vrai contrôleur.
const app = express();
app.post(CHEMIN, express.raw({ type: 'application/json' }), handleAirwallexWebhook);

const lignes = () => mockLines.map((l) => JSON.parse(l));
const duWebhook = (niveau) => lignes().filter((l) => l.level === niveau && String(l.msg).startsWith('[airwallex.webhook]'));
const signer = (cle, horodatage, corps, algo = 'sha256', sortie = 'hex') => crypto.createHmac(algo, cle)
  .update(`${horodatage}${corps}`).digest(sortie);
const evenement = () => JSON.stringify({ name: 'temoin.inconnu2812', data: { note: 'rien à traiter' } });
const envoyer = (corps, entetes = {}) => {
  const appel = request(app).post(CHEMIN).set('content-type', 'application/json');
  for (const [nom, valeur] of Object.entries(entetes)) appel.set(nom, valeur);
  return appel.send(corps);
};
/**
 * Les débuts de signature que le service calcule pour comparer (un par format essayé) : on les lui demande à lui,
 * sans rien réécrire ici. Rend { recue, attendues } — 16 caractères chacun, comme dans son message d'erreur.
 */
const debuts = (corps, horodatage, signature) => {
  let message = '';
  try {
    airwallex.constructWebhookEvent(Buffer.from(corps), { 'x-signature': signature, 'x-timestamp': horodatage });
  } catch (err) { message = String(err.message); }
  const [recue, ...attendues] = [...message.matchAll(/=([A-Za-z0-9+/]{16})\.\.\./g)].map((m) => m[1]);
  return { recue, attendues };
};
/** Combien de lignes du journal contiennent cette valeur (0 = elle n'a été écrite nulle part). */
const ecrit = (valeur) => mockLines.filter((l) => l.includes(valeur)).length;

beforeEach(() => {
  mockLines.length = 0;
  delete process.env.AIRWALLEX_WEBHOOK_PERMISSIVE;
  delete process.env.WEBHOOK_REPLAY_0412;
  delete process.env.AIRWALLEX_WEBHOOK_SECRET;
});
afterAll(() => {
  for (const nom of VARIABLES) {
    if (avant[nom] === undefined) delete process.env[nom]; else process.env[nom] = avant[nom];
  }
});

describe.each(SECRETS)('signature refusée, secret %s', (_forme, secret) => {
  const horodatage = '1798400000000';
  const corps = evenement();
  // Une signature de la bonne forme (64 caractères hexadécimaux) mais faite avec une AUTRE clé : celle d'un inconnu.
  const fausse = signer('la-cle-de-quelqu-un-d-autre', horodatage, corps);

  test('la ligne du journal garde la raison et de quoi diagnostiquer — rien du secret, rien des signatures attendues', async () => {
    process.env.AIRWALLEX_WEBHOOK_SECRET = secret;
    const { recue, attendues } = debuts(corps, horodatage, fausse);
    expect(recue).toBe(fausse.slice(0, 16)); // le service refuse bien cette signature…
    expect(attendues.length).toBeGreaterThanOrEqual(9); // … et calcule une signature attendue par format
    mockLines.length = 0;

    const reponse = await envoyer(corps, { 'x-timestamp': horodatage, 'x-signature': fausse });
    expect(reponse.status).toBe(400);
    expect(reponse.body).toEqual({ error: 'Invalid webhook signature' });

    const alertes = duWebhook(40);
    expect(alertes).toHaveLength(1);
    expect(alertes[0].msg).toBe(
      '[airwallex.webhook] signature failed : Webhook signature mismatch | secret_set=yes | '
      + `x-timestamp=${horodatage} | x-signature_len=64 | body_bytes=${Buffer.byteLength(corps)}`,
    );
    // Rien du secret, nulle part dans ce que le serveur a écrit pendant l'appel :
    expect(ecrit(secret)).toBe(0);
    expect(ecrit(secret.slice(0, 6))).toBe(0); // ses 6 premiers caractères (l'ancien « secret_starts »)
    expect(ecrit(secret.slice(-6))).toBe(0);
    expect(mockLines.filter((l) => /secret_starts|secret_len|candidates|received_sig/.test(l))).toHaveLength(0);
    // … ni le début d'une signature attendue (de quoi tester une clé devinée sans rien demander au serveur),
    // ni le début de la signature reçue :
    expect(attendues.filter((debut) => ecrit(debut) > 0)).toHaveLength(0);
    expect(ecrit(recue)).toBe(0);
    // La réponse à l'appelant ne dit rien de plus qu'avant.
    expect(JSON.stringify(reponse.body)).not.toContain(secret.slice(0, 6));
  });

  test('en-têtes de signature absents : « MISSING », longueur 0', async () => {
    process.env.AIRWALLEX_WEBHOOK_SECRET = secret;
    const reponse = await envoyer(corps);
    expect(reponse.status).toBe(400);
    expect(reponse.body).toEqual({ error: 'Invalid webhook signature' });
    const alertes = duWebhook(40);
    expect(alertes).toHaveLength(1);
    expect(alertes[0].msg).toBe(
      '[airwallex.webhook] signature failed : Missing webhook signature headers | secret_set=yes | '
      + `x-timestamp=MISSING | x-signature_len=0 | body_bytes=${Buffer.byteLength(corps)}`,
    );
    expect(ecrit(secret.slice(0, 6))).toBe(0);
  });

  test('signature juste mais corps illisible : refusé, la raison est écrite, toujours rien du secret', async () => {
    process.env.AIRWALLEX_WEBHOOK_SECRET = secret;
    const illisible = 'ceci n est pas du JSON {';
    const juste = signer(secret, horodatage, illisible);
    const reponse = await envoyer(illisible, { 'x-timestamp': horodatage, 'x-signature': juste });
    expect(reponse.status).toBe(400);
    expect(reponse.body).toEqual({ error: 'Invalid webhook signature' });
    const alertes = duWebhook(40);
    expect(alertes).toHaveLength(1);
    expect(alertes[0].msg).toBe(
      '[airwallex.webhook] signature failed : Webhook body is not valid JSON | secret_set=yes | '
      + `x-timestamp=${horodatage} | x-signature_len=64 | body_bytes=${Buffer.byteLength(illisible)}`,
    );
    expect(ecrit(secret.slice(0, 6))).toBe(0);
    expect(ecrit(juste.slice(0, 16))).toBe(0);
  });

  test('la vérification elle-même n’a pas changé : une signature juste est acceptée, une fausse ne l’est jamais', async () => {
    process.env.AIRWALLEX_WEBHOOK_SECRET = secret;
    const juste = signer(secret, horodatage, corps);
    const reponse = await envoyer(corps, { 'x-timestamp': horodatage, 'x-signature': juste });
    expect(reponse.status).toBe(200);
    expect(reponse.body).toEqual({ received: true });
    expect(duWebhook(40)).toHaveLength(0);
    expect(duWebhook(30).map((l) => l.msg)).toEqual([
      '[airwallex.webhook] signature ok via sha256_raw_hex',
      '[airwallex.webhook] unhandled event temoin.inconnu2812',
    ]);
    expect(ecrit(secret.slice(0, 6))).toBe(0);

    // la même signature sur un corps modifié d'un seul caractère, ou avec un autre horodatage : refusée
    mockLines.length = 0;
    const modifie = corps.replace('rien', 'bien');
    expect((await envoyer(modifie, { 'x-timestamp': horodatage, 'x-signature': juste })).status).toBe(400);
    expect((await envoyer(corps, { 'x-timestamp': '1798400000001', 'x-signature': juste })).status).toBe(400);
    expect(duWebhook(40)).toHaveLength(2);
    expect(duWebhook(30)).toHaveLength(0);
    expect(ecrit(secret.slice(0, 6))).toBe(0);
  });
});

test('secret avec préfixe : la signature faite sans le préfixe est toujours acceptée (format « stripped »)', async () => {
  const [, secret] = SECRETS[0];
  process.env.AIRWALLEX_WEBHOOK_SECRET = secret;
  const corps = evenement();
  const signature = signer(secret.slice(PREFIXE.length), '1798400000000', corps);
  const reponse = await envoyer(corps, { 'x-timestamp': '1798400000000', 'x-signature': signature });
  expect(reponse.status).toBe(200);
  expect(duWebhook(30)[0].msg).toBe('[airwallex.webhook] signature ok via sha256_stripped_hex');
  expect(ecrit(secret.slice(PREFIXE.length, PREFIXE.length + 6))).toBe(0);
});

test('secret non réglé sur le serveur : c’est écrit (« secret_set=NO »), et l’appel est refusé', async () => {
  const corps = evenement();
  const reponse = await envoyer(corps, { 'x-timestamp': '1798400000000', 'x-signature': 'a'.repeat(64) });
  expect(reponse.status).toBe(400);
  expect(reponse.body).toEqual({ error: 'Invalid webhook signature' });
  const alertes = duWebhook(40);
  expect(alertes).toHaveLength(1);
  expect(alertes[0].msg).toBe(
    '[airwallex.webhook] signature failed : AIRWALLEX_WEBHOOK_SECRET is not configured | secret_set=NO | '
    + `x-timestamp=1798400000000 | x-signature_len=64 | body_bytes=${Buffer.byteLength(corps)}`,
  );
});

test('garde-fous sur le code : le contrôleur ne lit le secret que pour dire s’il est réglé, et la route est celle du test', () => {
  const sansCommentaires = (texte) => texte.split('\n').filter((ligne) => !/^\s*(\/\/|\*|\/\*)/.test(ligne)).join('\n');
  const controleur = sansCommentaires(fs.readFileSync(path.join(SRC, 'controllers', 'airwallexWebhookController.js'), 'utf8'));
  // une seule lecture du secret, réduite à vrai / faux
  expect(controleur.match(/AIRWALLEX_WEBHOOK_SECRET/g)).toHaveLength(1);
  expect(controleur).toContain('const secretSet = !!process.env.AIRWALLEX_WEBHOOK_SECRET;');
  expect(controleur).not.toMatch(/secret_starts|secret_len|secretEnv/);
  // le message d'erreur du service (qui énumère les signatures attendues) n'est plus recopié tel quel
  expect(controleur).not.toMatch(/signature failed : \$\{err\.message\}/);
  expect(controleur).toMatch(/signature failed : \$\{reason\}/);
  expect(controleur).toMatch(/const reason\s*= String\(\(err && err\.message\) \|\| 'unknown error'\)\.split\(' \| '\)\[0\];/);
  // ailleurs dans le serveur, seul le service de paiement lit ce secret (pour vérifier la signature)
  const lecteurs = [];
  const parcourir = (dossier) => {
    for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(chemin);
      else if (entree.name.endsWith('.js') && /process\.env\.AIRWALLEX_WEBHOOK_SECRET/.test(fs.readFileSync(chemin, 'utf8'))) {
        lecteurs.push(path.relative(SRC, chemin));
      }
    }
  };
  parcourir(SRC);
  expect(lecteurs.sort()).toEqual([
    path.join('controllers', 'airwallexWebhookController.js'), path.join('services', 'airwallexService.js'),
  ]);
  // la route du serveur est bien celle que ce test monte : corps brut, puis le contrôleur
  const serveur = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');
  expect(serveur).toMatch(
    /app\.post\(\s*'\/webhooks\/airwallex',\s*express\.raw\(\{ type: 'application\/json' \}\),\s*handleAirwallexWebhook,?\s*\);/,
  );
});
