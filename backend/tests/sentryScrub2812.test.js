// 28/12/2026 (BOB) — les rapports d'erreur envoyés à Sentry n'emportent plus aucun secret.
//
// Constat : quand une requête finit en erreur, le SDK Sentry joignait au rapport la requête entière — le jeton de
// connexion (en-tête Authorization), les cookies, l'adresse avec ses jetons et ses liens signés, la page d'origine,
// le corps de la requête (mot de passe, code, IBAN…) et les clés que le serveur met dans l'adresse de ses propres
// appels sortants. Quand le suivi des performances est allumé, il recopiait en plus la signature d'un lien signé dans
// un en-tête (« baggage ») ajouté aux appels du serveur vers les AUTRES services.
//
// Ce test le PROUVE avec le VRAI SDK : il lance un programme à part (tests/helpers2812/sentryTemoin2812.js, branché
// comme src/app.js), lui envoie de vraies requêtes, et lit tout ce qui part — les rapports, reçus par un faux
// « Sentry » local, et les appels sortants, reçus par un faux « autre service » local. Plus rien de secret ne quitte
// le serveur, et le rapport reste utile (type d'erreur, pile, méthode, adresse masquée, en-têtes ordinaires, fiche
// « details », miettes).
//
// Rien ne part sur Internet : tout écoute sur 127.0.0.1. Aucun vrai secret ici : les valeurs sont des phrases
// fabriquées pendant le test (« faux-…-2812-ne-doit-pas-partir »). En cas d'échec, le test ne recopie que le NOM de
// la valeur qui a fui et l'endroit du rapport, jamais la valeur.
const mockClient = { on: jest.fn() };
const mockSdk = {
  init: jest.fn(() => mockClient), getClient: jest.fn(), setContext: jest.fn(), captureException: jest.fn(),
};
jest.mock('@sentry/node', () => mockSdk);
const mockJournal = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };
jest.mock('../src/utils/logger', () => mockJournal);

const fs = require('fs');
const http = require('http');
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');
const { CENSOR, SECRET_REQUEST_HEADERS } = require('../src/utils/logRedact2312');
const {
  scrubEvent, scrubDsc, scrubEnvelope, scrubRequest, maskText, maskLoose, isSecretHeader, isSecretName,
} = require('../src/utils/sentryScrub2812');

const SRC = path.join(__dirname, '..', 'src');
const TEMOIN = path.join(__dirname, 'helpers2812', 'sentryTemoin2812.js');

/** Une valeur factice, reconnaissable, qui ne doit jamais se retrouver dans un rapport. */
const F = (tag) => `faux-${tag}-2812-ne-doit-pas-partir`;
/** Un jeton de connexion factice : la FORME d'un vrai (trois morceaux), fabriqué ici, signé par personne. */
const fauxJeton = (tag) => [{ faux: tag }, { temoin: '2812', usage: 'test' }, { signature: 'aucune', tag }]
  .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.');
const copie = (value) => JSON.parse(JSON.stringify(value));
/** Où se trouve `needle` dans un rapport (chemins des champs), sans jamais recopier la valeur. */
const ou = (value, needle, chemin = '', out = []) => {
  if (typeof value === 'string') { if (value.includes(needle)) out.push(chemin || '(racine)'); return out; }
  if (value === null || typeof value !== 'object') return out;
  for (const key of Object.keys(value)) ou(value[key], needle, chemin ? `${chemin}.${key}` : key, out);
  return out;
};
/** Liste « nom de la valeur @ endroit » de tout ce qui a fui (vide = rien n'est parti). */
const fuites = (rapport, secrets) => Object.keys(secrets)
  .flatMap((tag) => ou(rapport, secrets[tag]).map((chemin) => `${tag} @ ${chemin}`));

// ═════════════════════════ le vrai SDK, dans un programme à part ═════════════════════════
describe('le vrai SDK Sentry, branché comme le serveur : ce qui part réellement', () => {
  // Ce qui doit disparaître des rapports…
  const SECRETS = {
    entete: F('entete'), cookie: F('cookie'), cle: F('cle'), cleAdmin: F('cle-admin'), signature: F('signature'),
    csrf: F('csrf'), adresse: F('adresse'), adresseCode: F('adresse-code'), lienSignature: F('lien-signature'),
    refererSignature: F('referer-signature'), abimeSignature: F('abime-signature'), motDePasse: F('mot-de-passe'),
    code: F('code'), iban: F('iban'), corpsJeton: F('corps-jeton'), sortantFetch: F('sortant-fetch'),
    sortantHttp: F('sortant-http'), sortantFond: F('sortant-fond'), sortantEntete: F('sortant-entete'),
    console: F('console'), consoleBearer: F('console-bearer'), message: F('message'),
    messageJeton: fauxJeton('message'),
  };
  // … et ce qui doit rester lisible : la partie « données » d'un lien signé (identifiants de la candidature).
  const GARDES = { lienDonnees: 'donnees2812lien', refererDonnees: 'donnees2812referer', abimeDonnees: 'donnees2812abime' };
  const LIEN = `/api/v1/sitter-free/${GARDES.lienDonnees}.${CENSOR}`; // l'adresse appelée, une fois masquée
  const PARAMETRES = `token=${CENSOR}&code=${CENSOR}&m=temoin`;
  const recus = {}; // enveloppes reçues par le faux « Sentry », rangées par numéro de projet
  let fauxSentry; let portSentry; let normal; let avecSuivi;

  const ecouter = (serveur) => new Promise((ok) => { serveur.listen(0, '127.0.0.1', () => ok(serveur.address().port)); });
  const fermer = (serveur) => new Promise((ok) => { serveur.close(ok); serveur.closeAllConnections(); });
  /** Une requête envoyée au programme témoin depuis ici, donc de l'extérieur, comme le fait l'app. */
  const appeler = (port, options, corps) => new Promise((ok, ko) => {
    const requete = http.request({ host: '127.0.0.1', port, ...options }, (reponse) => {
      reponse.resume();
      reponse.on('end', () => ok(reponse.statusCode));
    });
    requete.on('error', ko);
    requete.end(corps);
  });

  const lancer = async (projet, extra = {}) => {
    // Le faux « autre service » de cet essai : il note l'adresse et les en-têtes de chaque appel sortant du serveur.
    const tiersRecus = [];
    const tiers = http.createServer((req, res) => {
      tiersRecus.push({ url: req.url, headers: req.headers });
      req.resume();
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
    const portTiers = await ecouter(tiers);
    const enfant = spawn(process.execPath, [TEMOIN], {
      cwd: path.join(__dirname, '..'),
      // Environnement réduit : comme en production, sans rien hériter des tests (ni proxy, ni option de Node).
      env: {
        PATH: process.env.PATH || '',
        HOME: process.env.HOME || '',
        NODE_ENV: 'production',
        SENTRY_DSN_BACKEND: `http://cle@127.0.0.1:${portSentry}/${projet}`,
        TEMOIN_TIERS: `http://127.0.0.1:${portTiers}`,
        TEMOIN_FAUX: JSON.stringify({ ...SECRETS, ...GARDES }),
        ...extra,
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let sortie = ''; let erreurs = '';
    const garde = setTimeout(() => enfant.kill('SIGKILL'), 90000);
    const fini = new Promise((ok) => { enfant.on('close', (code) => { clearTimeout(garde); ok(code); }); });
    const pret = new Promise((ok) => {
      enfant.stdout.on('data', (d) => {
        sortie += d;
        const trouve = /TEMOIN_PRET=(\d+)/.exec(sortie);
        if (trouve) ok(Number(trouve[1]));
      });
      enfant.on('close', () => ok(null));
    });
    enfant.stderr.on('data', (d) => { erreurs += d; });
    enfant.stdin.on('error', () => { /* programme déjà arrêté : le code de sortie le dira */ });

    const statuts = [];
    const port = await pret;
    if (port) {
      try {
        // 1) une requête qui finit en erreur, avec un secret à chaque endroit où une vraie requête en porte
        const corps = JSON.stringify({
          email: 'temoin2812@example.invalid',
          password: SECRETS.motDePasse,
          code: SECRETS.code,
          profil: { iban: SECRETS.iban, token: SECRETS.corpsJeton },
        });
        statuts.push(await appeler(port, {
          method: 'POST',
          path: `/api/v1/sitter-free/${GARDES.lienDonnees}.${SECRETS.lienSignature}?token=${SECRETS.adresse}&code=${SECRETS.adresseCode}&m=temoin`,
          headers: {
            'content-type': 'application/json',
            'content-length': Buffer.byteLength(corps),
            authorization: `Bearer ${SECRETS.entete}`,
            cookie: `sid=${SECRETS.cookie}; theme=clair`,
            'x-api-key': SECRETS.cle,
            'x-admin-key': SECRETS.cleAdmin,
            'x-signature': SECRETS.signature,
            'x-csrf-token': SECRETS.csrf,
            'user-agent': 'temoin/2812',
            'x-app-version': '675',
            'accept-language': 'fr-FR',
            referer: `https://www.hopetsit.com/price-offer/${GARDES.refererDonnees}.${SECRETS.refererSignature}`,
          },
        }, corps));
        // 2) un lien signé abîmé : Express recopie le morceau d'adresse fautif dans le message de son erreur
        statuts.push(await appeler(port, {
          method: 'GET',
          path: `/api/v1/price-offer/${GARDES.abimeDonnees}%E0%A4%A.${SECRETS.abimeSignature}`,
          headers: { 'user-agent': 'temoin/2812' },
        }));
        // 3) une adresse inconnue qui porte un lien signé (aucun rapport n'en part : rien ne doit apparaître)
        statuts.push(await appeler(port, {
          method: 'GET',
          path: `/api/v1/inconnue/${GARDES.lienDonnees}.${SECRETS.lienSignature}?token=${SECRETS.adresse}`,
          headers: { 'user-agent': 'temoin/2812' },
        }));
      } catch (_) { /* requête impossible : la liste des statuts, incomplète, le dira */ }
      enfant.stdin.write('fin\n');
    }
    const code = await fini;
    await fermer(tiers);
    const ligne = (debut) => (sortie.split('\n').find((l) => l.startsWith(debut)) || '').slice(debut.length) || null;
    const resultat = ligne('TEMOIN_RESULTAT=');
    return {
      code, sortie, erreurs, statuts, tiers: tiersRecus, echec: ligne('TEMOIN_ECHEC='), resultat: resultat ? JSON.parse(resultat) : null,
    };
  };
  /** Les rapports d'un projet : chaque enveloppe = une ligne d'en-tête, puis des paires (type, contenu). */
  const rapports = (projet) => {
    const items = [];
    for (const texte of recus[projet] || []) {
      const lignes = texte.split('\n');
      for (let i = 1; i + 1 < lignes.length; i += 2) {
        try { items.push({ type: JSON.parse(lignes[i]).type, contenu: JSON.parse(lignes[i + 1]) }); } catch (_) { /* pas un rapport */ }
      }
    }
    return items;
  };
  const erreursDe = (projet) => rapports(projet).filter((r) => r.type === 'event').map((r) => r.contenu);
  const transactionsDe = (projet) => rapports(projet).filter((r) => r.type === 'transaction').map((r) => r.contenu);
  const typeDe = (rapport) => rapport.exception && rapport.exception.values && rapport.exception.values[0]
    && rapport.exception.values[0].type;
  const miettesDe = (rapport, morceau) => (rapport.breadcrumbs || []).filter((m) => JSON.stringify(m).includes(morceau));

  beforeAll(async () => {
    fauxSentry = http.createServer((req, res) => {
      const morceaux = [];
      req.on('data', (c) => morceaux.push(c));
      req.on('end', () => {
        let corps = Buffer.concat(morceaux);
        if (/gzip/i.test(String(req.headers['content-encoding'] || ''))) corps = zlib.gunzipSync(corps);
        const projet = (/^\/api\/(\d+)\/envelope\//.exec(req.url) || [])[1];
        if (projet) { recus[projet] = recus[projet] || []; recus[projet].push(corps.toString('utf8')); }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end('{}');
      });
    });
    portSentry = await ecouter(fauxSentry);
    // Projet 1 : le réglage du serveur par défaut (taux de suivi 0 : seules les erreurs partent).
    // Projet 2 : suivi des performances allumé (les transactions partent aussi).
    [normal, avecSuivi] = await Promise.all([lancer(1), lancer(2, { SENTRY_TRACES_SAMPLE_RATE: '1' })]);
  }, 150000);
  afterAll(async () => { if (fauxSentry) await fermer(fauxSentry); });

  test('le programme témoin a tourné jusqu’au bout, avec le vrai SDK initialisé par utils/sentry.init()', () => {
    for (const essai of [normal, avecSuivi]) {
      expect({ code: essai.code, echec: essai.echec, resultat: essai.resultat !== null })
        .toEqual({ code: 0, echec: null, resultat: true });
      expect(essai.sortie).toContain('[sentry] initialised'); // la ligne que le serveur écrit au démarrage
      expect(essai.sortie).not.toContain('crochets de nettoyage non branch');
      expect(essai.resultat.sdk).toMatch(/^\d+\.\d+\.\d+/); // le vrai SDK installé, pas une imitation
      expect(essai.statuts).toEqual([500, 400, 404]);
    }
    expect(erreursDe(1)).toHaveLength(2);
    expect(transactionsDe(1)).toHaveLength(0); // taux 0 : aucune transaction ne part
    expect(erreursDe(2)).toHaveLength(2);
    expect(transactionsDe(2).length).toBeGreaterThanOrEqual(2);
  });

  test('AUCUNE valeur secrète ne part à Sentry : ni dans les rapports d’erreur, ni dans les transactions', () => {
    for (const projet of [1, 2]) {
      const partis = rapports(projet).flatMap((r) => fuites(r.contenu, SECRETS).map((f) => `${r.type} : ${f}`));
      expect(partis).toEqual([]);
      // même contrôle sur le texte brut de tout ce qui est parti (en-têtes des envois compris)
      const brut = (recus[projet] || []).join('\n');
      expect(Object.keys(SECRETS).filter((tag) => brut.includes(SECRETS[tag]))).toEqual([]);
    }
  });

  test('la vraie requête n’est pas touchée : le serveur lit toujours les vraies valeurs', () => {
    for (const essai of [normal, avecSuivi]) {
      expect(essai.resultat.intacte).toEqual({
        authorization: true, cookie: true, cle: true, corps: true, adresse: true, parametres: true,
      });
    }
  });

  test('le rapport d’erreur reste utile : erreur, pile, méthode, adresse masquée, en-têtes ordinaires, fiche « details »', () => {
    for (const projet of [1, 2]) {
      const rapport = erreursDe(projet).find((r) => typeDe(r) === 'Error');
      expect(rapport).toBeDefined();
      const erreur = rapport.exception.values[0];
      expect(erreur.value).toBe(`paiement impossible (jeton ${CENSOR}) : https://api.example.invalid/pay?client_secret=${CENSOR}`);
      expect(erreur.stacktrace.frames.length).toBeGreaterThan(0);
      expect(erreur.stacktrace.frames.some((f) => String(f.filename).endsWith('sentryTemoin2812.js'))).toBe(true);

      expect(rapport.request.method).toBe('POST');
      expect(rapport.request.url.endsWith(`${LIEN}?${PARAMETRES}`)).toBe(true);
      expect(rapport.request.query_string).toBe(PARAMETRES);
      expect(rapport.request.data).toBe(CENSOR); // le corps (mot de passe, code, IBAN) ne part plus
      expect(rapport.request.cookies).toEqual({ sid: CENSOR, theme: CENSOR }); // les noms restent, pas les valeurs
      expect(rapport.request.headers).toMatchObject({
        authorization: CENSOR,
        cookie: CENSOR,
        'x-api-key': CENSOR,
        'x-admin-key': CENSOR,
        'x-signature': CENSOR,
        'x-csrf-token': CENSOR,
        referer: `https://www.hopetsit.com/price-offer/${GARDES.refererDonnees}.${CENSOR}`,
        // … et ce qui sert à comprendre une erreur reste lisible
        'user-agent': 'temoin/2812',
        'x-app-version': '675',
        'accept-language': 'fr-FR',
        'content-type': 'application/json',
      });
      // Le nom de la route d'Express : la place du jeton y est masquée d'office, même quand c'est « :token ».
      expect(rapport.transaction).toBe(`POST /api/v1/sitter-free/${CENSOR}`);
      expect(rapport.contexts.details).toEqual({ path: LIEN, method: 'POST', userId: 'u-temoin-2812' });
      expect(rapport.environment).toBe('production');
      expect(rapport.event_id).toMatch(/^[0-9a-f]{32}$/);
      expect(rapport.contexts.trace.trace_id).toMatch(/^[0-9a-f]{32}$/);
      expect(rapport.platform).toBe('node');
      expect(rapport.level).toBe('error');
    }
  });

  test('lien signé abîmé : Express recopie le morceau d’adresse dans son erreur, il est masqué aussi', () => {
    for (const projet of [1, 2]) {
      const rapport = erreursDe(projet).find((r) => typeDe(r) === 'URIError');
      expect(rapport).toBeDefined();
      const abime = `/api/v1/price-offer/${GARDES.abimeDonnees}%E0%A4%A.${CENSOR}`;
      expect(rapport.exception.values[0].value).toBe(`Failed to decode param '${CENSOR}'`);
      expect(rapport.request.url.endsWith(abime)).toBe(true);
      expect(rapport.request.method).toBe('GET');
      expect(rapport.transaction).toBe(`GET ${abime}`); // aucune route trouvée : le nom vient de l'adresse
      expect(rapport.contexts.details).toEqual({ path: abime, method: 'GET', userId: 'u-temoin-2812' });
    }
  });

  test('miettes : la ligne de console et les appels sortants gardent leur adresse, sans la clé', () => {
    for (const projet of [1, 2]) {
      const rapport = erreursDe(projet).find((r) => typeDe(r) === 'Error');
      const [console1] = miettesDe(rapport, 'tiers.example.invalid');
      expect(console1).toMatchObject({
        category: 'console',
        message: `Bearer ${CENSOR} refusé par https://tiers.example.invalid/v1/x?api_key=${CENSOR}`,
      });
      // l'appel fait hors de toute requête, puis les deux appels de la requête : notés, sans leur clé
      const attendus = [['/v1/tiers-fond', `?key=${CENSOR}&x=1`], ['/v1/tiers-fetch', `?access_token=${CENSOR}&x=1`],
        ['/v1/tiers-http', `?api_key=${CENSOR}&x=1`]];
      for (const [chemin, parametres] of attendus) {
        const [miette] = miettesDe(rapport, chemin);
        expect(miette).toBeDefined();
        expect(miette.category).toBe('http');
        expect(miette.data).toMatchObject({ 'http.method': 'GET', status_code: 200, 'http.query': parametres });
        expect(String(miette.data.url).endsWith(chemin)).toBe(true);
      }
      // la miette de l'appel de fond suit tous les rapports : elle est nettoyée dans chacun
      const [fond] = miettesDe(erreursDe(projet).find((r) => typeDe(r) === 'URIError'), '/v1/tiers-fond');
      expect(fond.data['http.query']).toBe(`?key=${CENSOR}&x=1`);
    }
  });

  test('transactions (suivi des performances allumé) : adresse, attributs et étapes masqués, le reste intact', () => {
    const transaction = transactionsDe(2).find((t) => String(t.transaction).startsWith('POST /api/v1/sitter-free/'));
    expect(transaction).toBeDefined();
    expect(transaction.transaction).toBe(`POST /api/v1/sitter-free/${CENSOR}`);
    expect(transaction.type).toBe('transaction');
    expect(transaction.contexts.trace.op).toBe('http.server');
    expect(transaction.contexts.trace.trace_id).toMatch(/^[0-9a-f]{32}$/);
    expect(typeof transaction.start_timestamp).toBe('number');
    expect(typeof transaction.timestamp).toBe('number');
    const attributs = transaction.contexts.trace.data;
    expect(attributs).toMatchObject({
      'http.target': `${LIEN}?${PARAMETRES}`,
      'http.query': PARAMETRES,
      'http.method': 'POST',
      'http.response.status_code': 500,
      'http.user_agent': 'temoin/2812',
      'http.request.header.authorization': CENSOR,
      'http.request.header.cookie.sid': CENSOR,
      'http.request.header.x_signature': CENSOR,
      'http.request.header.x_api_key': CENSOR,
      'http.request.header.content_type': 'application/json',
    });
    expect(String(attributs['http.url']).endsWith(`${LIEN}?${PARAMETRES}`)).toBe(true);
    expect(String(attributs['http.request.header.referer'])).toContain(`${GARDES.refererDonnees}.${CENSOR}`);
    expect(transaction.request.headers.authorization).toBe(CENSOR);
    expect(transaction.request.data).toBe(CENSOR);
    // les étapes : celles d'Express restent telles quelles, les deux appels sortants gardent l'adresse sans la clé
    const etapes = transaction.spans || [];
    expect(etapes.some((e) => e.op === 'middleware.express' && e.description === 'jsonParser')).toBe(true);
    const sortants = etapes.filter((e) => e.op === 'http.client');
    expect(sortants).toHaveLength(2);
    const fetch1 = sortants.find((e) => String(e.description).endsWith('/v1/tiers-fetch'));
    const http1 = sortants.find((e) => String(e.description).endsWith('/v1/tiers-http'));
    expect(String(fetch1.data['url.full']).endsWith(`/v1/tiers-fetch?access_token=${CENSOR}&x=1`)).toBe(true);
    expect(fetch1.data['url.query']).toBe(`?access_token=${CENSOR}&x=1`);
    expect(String(http1.data['http.url']).endsWith(`/v1/tiers-http?api_key=${CENSOR}&x=1`)).toBe(true);
    expect(http1.data['http.target']).toBe(`/v1/tiers-http?api_key=${CENSOR}&x=1`);
    // une transaction dont le nom ne porte rien de secret n'est pas touchée : Sentry sait toujours d'où il vient
    const autre = transactionsDe(2).find((t) => t.transaction === 'GET /api/v1');
    expect(autre).toBeDefined();
    expect(autre.transaction_info).toMatchObject({ source: 'route' });
    expect(autre.contexts.trace.data['http.target']).toBe(`/api/v1/price-offer/${GARDES.abimeDonnees}%E0%A4%A.${CENSOR}`);
  });

  test('les AUTRES services appelés par le serveur ne reçoivent rien de la requête du client', () => {
    // Le SDK ajoute deux en-têtes de suivi (« sentry-trace », « baggage ») à chaque appel sortant du serveur.
    const pourEux = ['sortantFetch', 'sortantHttp', 'sortantFond', 'sortantEntete']; // les clés destinées à ce service
    const autres = Object.keys(SECRETS).filter((tag) => !pourEux.includes(tag));
    for (const essai of [normal, avecSuivi]) {
      expect(essai.tiers.map((r) => r.url.split('?')[0])).toEqual(['/v1/tiers-fond', '/v1/tiers-fetch', '/v1/tiers-http']);
      // l'appel lui-même n'est pas modifié : le service reçoit bien SA clé, dans l'adresse et dans l'en-tête
      expect(essai.tiers.map((r) => r.url.split('?')[1])).toEqual([
        `key=${SECRETS.sortantFond}&x=1`, `access_token=${SECRETS.sortantFetch}&x=1`, `api_key=${SECRETS.sortantHttp}&x=1`,
      ]);
      expect(essai.tiers[1].headers.authorization).toBe(`Bearer ${SECRETS.sortantEntete}`);
      for (const appel of essai.tiers) {
        const entetes = `${JSON.stringify(appel.headers)}\n${decodeURIComponent(String(appel.headers.baggage || ''))}`;
        expect(autres.filter((tag) => entetes.includes(SECRETS[tag]))).toEqual([]);
        // le suivi de Sentry marche toujours
        expect(appel.headers['sentry-trace']).toMatch(/^[0-9a-f]{32}-[0-9a-f]{16}/);
        expect(String(appel.headers.baggage)).toContain('sentry-trace_id=');
      }
    }
    // Suivi allumé : le SDK met dans « baggage » le nom de la transaction, lu à ce moment-là sur l'adresse appelée.
    // Il part désormais masqué (avant : avec la signature du lien, envoyée à l'autre service).
    for (const appel of avecSuivi.tiers.slice(1)) {
      const nom = /sentry-transaction=([^,]+)/.exec(String(appel.headers.baggage));
      if (nom) expect(decodeURIComponent(nom[1])).toBe(`POST ${LIEN}`);
    }
  });
});

// ═════════════════════════ le nettoyage, cas par cas ═════════════════════════
describe('scrubEvent : un rapport, champ par champ', () => {
  const S = {
    entete: F('entete'), cookie: F('cookie'), lien: F('lien'), adresse: F('adresse'), corps: F('corps'),
    message: F('message'), fiche: F('fiche'), miette: F('miette'), etape: F('etape'), jeton: fauxJeton('unitaire'),
  };
  const exemple = () => ({
    event_id: 'a'.repeat(32),
    timestamp: 1798400000,
    platform: 'node',
    level: 'error',
    environment: 'production',
    server_name: 'srv-temoin',
    sdk: { name: 'sentry.javascript.node', version: '10.48.0' },
    transaction: `POST /api/v1/sitter-free/donnees.${S.lien}`,
    exception: {
      values: [{
        type: 'Error',
        value: `refus pour https://x.example.invalid/a?token=${S.message}`,
        stacktrace: { frames: [{ filename: 'app.js', function: 'route', lineno: 3, colno: 1, in_app: true }] },
        mechanism: { type: 'generic', handled: true },
      }],
    },
    request: {
      method: 'POST',
      url: `http://127.0.0.1:1/api/v1/sitter-free/donnees.${S.lien}?token=${S.adresse}&m=1`,
      query_string: `token=${S.adresse}&m=1`,
      headers: { authorization: `Bearer ${S.entete}`, cookie: `sid=${S.cookie}`, 'user-agent': 'app/675', host: '127.0.0.1:1' },
      cookies: { sid: S.cookie },
      data: JSON.stringify({ password: S.corps }),
    },
    contexts: {
      trace: { trace_id: 'b'.repeat(32), span_id: 'c'.repeat(16) },
      details: { path: `/api/v1/sitter-free/donnees.${S.lien}`, method: 'POST', userId: 'u1' },
      runtime: { name: 'node', version: 'v26.0.0' },
    },
    breadcrumbs: [
      { timestamp: 1, category: 'console', level: 'log', message: `Bearer ${S.miette} refusé`, data: { arguments: [`Bearer ${S.miette} refusé`], logger: 'console' } },
      { timestamp: 2, category: 'http', type: 'http', data: { url: 'https://api.example.invalid/v1/pay', 'http.method': 'GET', status_code: 200, 'http.query': `?access_token=${S.miette}&p=2` } },
    ],
  });

  test('toutes les valeurs secrètes disparaissent, et le rapport rendu est le MÊME objet', () => {
    const rapport = exemple();
    const rendu = scrubEvent(rapport);
    expect(rendu).toBe(rapport);
    expect(fuites(rendu, S)).toEqual([]);
    expect(rendu.request).toEqual({
      method: 'POST',
      url: `http://127.0.0.1:1/api/v1/sitter-free/donnees.${CENSOR}?token=${CENSOR}&m=1`,
      query_string: `token=${CENSOR}&m=1`,
      headers: { authorization: CENSOR, cookie: CENSOR, 'user-agent': 'app/675', host: '127.0.0.1:1' },
      cookies: { sid: CENSOR },
      data: CENSOR,
    });
    expect(rendu.transaction).toBe(`POST /api/v1/sitter-free/donnees.${CENSOR}`);
    expect(rendu.exception.values[0]).toEqual({
      type: 'Error',
      value: `refus pour https://x.example.invalid/a?token=${CENSOR}`,
      stacktrace: { frames: [{ filename: 'app.js', function: 'route', lineno: 3, colno: 1, in_app: true }] },
      mechanism: { type: 'generic', handled: true },
    });
    expect(rendu.contexts).toEqual({
      trace: { trace_id: 'b'.repeat(32), span_id: 'c'.repeat(16) },
      details: { path: `/api/v1/sitter-free/donnees.${CENSOR}`, method: 'POST', userId: 'u1' },
      runtime: { name: 'node', version: 'v26.0.0' },
    });
    expect(rendu.breadcrumbs).toEqual([
      { timestamp: 1, category: 'console', level: 'log', message: `Bearer ${CENSOR} refusé`, data: { arguments: [`Bearer ${CENSOR} refusé`], logger: 'console' } },
      { timestamp: 2, category: 'http', type: 'http', data: { url: 'https://api.example.invalid/v1/pay', 'http.method': 'GET', status_code: 200, 'http.query': `?access_token=${CENSOR}&p=2` } },
    ]);
    // ce que le nettoyage n'a pas à connaître n'est pas touché
    expect(rendu).toMatchObject({
      event_id: 'a'.repeat(32), timestamp: 1798400000, platform: 'node', level: 'error', environment: 'production',
      server_name: 'srv-temoin', sdk: { name: 'sentry.javascript.node', version: '10.48.0' },
    });
  });

  test('un rapport sans secret ressort identique, et nettoyer deux fois ne change plus rien', () => {
    const propre = {
      event_id: 'd'.repeat(32),
      level: 'error',
      transaction: 'GET /api/v1/sitters/nearby',
      exception: { values: [{ type: 'TypeError', value: 'Cannot read properties of undefined (reading \'city\')', stacktrace: { frames: [{ filename: 'a.js', lineno: 1 }] } }] },
      request: { method: 'GET', url: 'https://api.hopetsit.com/api/v1/sitters/nearby?lat=48.85&lng=2.35&radius=10', query_string: 'lat=48.85&lng=2.35&radius=10', headers: { 'user-agent': 'app/675', 'accept-language': 'fr-FR', 'x-app-version': '675' } },
      contexts: { trace: { trace_id: 'e'.repeat(32), span_id: 'f'.repeat(16) }, details: { path: '/sitters/nearby', method: 'GET' }, os: { name: 'Linux', kernel_version: '6.1' } },
      breadcrumbs: [{ category: 'http', data: { url: 'https://nominatim.example.invalid/reverse', 'http.method': 'GET', status_code: 200 } }],
      tags: { runtime: 'node' },
      extra: { essais: 2, note: 'rien de secret ici' },
    };
    const avant = copie(propre);
    expect(scrubEvent(propre)).toEqual(avant);
    const une = scrubEvent(exemple());
    expect(scrubEvent(copie(une))).toEqual(copie(une));
  });

  test('ce qu’on prête au nettoyage n’est jamais modifié (une miette sert à plusieurs rapports)', () => {
    const rapport = exemple();
    const pretes = {
      headers: rapport.request.headers, cookies: rapport.request.cookies, details: rapport.contexts.details,
      miette: rapport.breadcrumbs[0], donneesMiette: rapport.breadcrumbs[1].data, erreur: rapport.exception.values[0],
    };
    const avant = copie(pretes);
    scrubEvent(rapport);
    expect(pretes).toEqual(avant); // les objets d'origine portent toujours les vraies valeurs…
    expect(rapport.request.headers).not.toBe(pretes.headers); // … le rapport, lui, porte des copies nettoyées
    expect(rapport.breadcrumbs[0]).not.toBe(pretes.miette);
  });

  test('en-têtes : tout en-tête secret lu par le serveur est masqué, les autres restent', () => {
    const headers = { 'user-agent': 'app/675', 'x-forwarded-for': '203.0.113.7', accept: '*/*', 'x-timestamp': '1798400000' };
    for (const name of SECRET_REQUEST_HEADERS) headers[name] = F(`en-tete-${name}`);
    const rendu = scrubRequest({ headers }).headers;
    for (const name of SECRET_REQUEST_HEADERS) expect([name, rendu[name]]).toEqual([name, CENSOR]);
    expect(rendu).toMatchObject({ 'user-agent': 'app/675', 'x-forwarded-for': '203.0.113.7', accept: '*/*', 'x-timestamp': '1798400000' });
    // un en-tête vide ne devient pas « [Redacted] » (on voit qu'il était vide)
    expect(scrubRequest({ headers: { authorization: '' } }).headers).toEqual({ authorization: '' });
  });

  test.each([
    ['authorization', true], ['Authorization', true], ['proxy-authorization', true], ['cookie', true], ['set-cookie', true],
    ['x-api-key', true], ['x-admin-key', true], ['x_admin_key', true], ['x-goog-api-key', true], ['x-functions-key', true],
    ['x-csrf-token', true], ['x-xsrf-token', true], ['x-auth-token', true], ['x-amz-security-token', true],
    ['x-session-id', true], ['x-signature', true], ['x-hub-signature-256', true], ['persona-signature', true],
    ['x-swagger-auth', true], ['www-authenticate', true],
    ['user-agent', false], ['accept-language', false], ['content-type', false], ['content-length', false], ['host', false],
    ['x-app-version', false], ['x-app-platform', false], ['x-forwarded-for', false], ['x-request-id', false],
    ['x-timestamp', false], ['origin', false], ['if-none-match', false], ['referer', false],
  ])('en-tête « %s » : secret = %s', (name, attendu) => {
    expect(isSecretHeader(name)).toBe(attendu);
  });

  test.each([
    ['token', true], ['accessToken', true], ['refresh_token', true], ['client_secret', true], ['password', true],
    ['newPassword', true], ['apiKey', true], ['api_key', true], ['privateKey', true], ['sessionId', true],
    ['signature', true], ['cookie', true], ['credentials', true], ['jwt', true], ['otp', true], ['code', true],
    ['key', true], ['authorization', true], ['x-admin-key', true],
    ['http.request.header.authorization', true], ['http.request.header.cookie.sid', true],
    ['http.request.header.x_admin_key', true], ['http.request.header.x_api_key', true],
    ['http.response.header.set_cookie', true],
    ['http.request.header.user_agent', false], ['http.request.header.accept_language', false],
    ['http.request.header.referer', false], ['http.method', false], ['http.response.status_code', false],
    ['path', false], ['method', false], ['userId', false], ['status_code', false], ['trace_id', false],
    ['span_id', false], ['bookingId', false], ['errorCode', false], ['reason', false], ['url', false], ['t', false],
  ])('champ « %s » d’une fiche : secret = %s', (name, attendu) => {
    expect(isSecretName(name)).toBe(attendu);
  });

  test('paramètres de l’adresse : texte, objet ou liste de paires — et les règles par route du journal', () => {
    const jeton = F('param');
    // texte
    expect(scrubRequest({ url: '/api/v1/x', query_string: `a=1&token=${jeton}` }).query_string).toBe(`a=1&token=${CENSOR}`);
    expect(scrubRequest({ url: '/api/v1/x', query_string: `?a=1&token=${jeton}` }).query_string).toBe(`?a=1&token=${CENSOR}`);
    // objet
    expect(scrubRequest({ url: '/api/v1/x', query_string: { a: '1', token: jeton, vide: '' } }).query_string)
      .toEqual({ a: '1', token: CENSOR, vide: '' });
    // liste de paires
    expect(scrubRequest({ url: '/api/v1/x', query_string: [['a', '1'], ['token', jeton]] }).query_string)
      .toEqual([['a', '1'], ['token', CENSOR]]);
    // « t » n'est secret que sur les liens de désabonnement ; « code » partout sauf pour un code postal
    expect(scrubRequest({ url: '/api/v1/lifecycle/unsubscribe', query_string: `r=owner&t=${jeton}` }).query_string)
      .toBe(`r=owner&t=${CENSOR}`);
    expect(scrubRequest({ url: '/api/v1/posts', query_string: 't=tri' }).query_string).toBe('t=tri');
    expect(scrubRequest({ url: '/api/v1/auth/verify-link', query_string: `code=${jeton}` }).query_string).toBe(`code=${CENSOR}`);
    expect(scrubRequest({ url: '/api/v1/geo/postal', query_string: 'code=75011' }).query_string).toBe('code=75011');
    // une adresse sans secret ne change pas ; un contact pub garde ses 8 premiers caractères
    expect(scrubRequest({ url: '/api/v1/sitters/nearby?lat=48.85&lng=2.35' }).url).toBe('/api/v1/sitters/nearby?lat=48.85&lng=2.35');
    const contact = 'ab12cd34'.padEnd(32, 'e');
    expect(scrubRequest({ url: `/api/v1/ad-leads/${contact}/confirm` }).url).toBe(`/api/v1/ad-leads/ab12cd34${CENSOR}/confirm`);
  });

  test('corps de la requête : jamais envoyé, quelle que soit sa forme ; un corps vide reste vide', () => {
    for (const data of [`{"password":"${S.corps}"}`, { password: S.corps }, [S.corps], 123456]) {
      const rendu = scrubRequest({ data });
      expect(rendu.data).toBe(CENSOR);
      expect(fuites(rendu, S)).toEqual([]);
    }
    expect(scrubRequest({ data: '' }).data).toBe('');
    expect(scrubRequest({ method: 'GET' })).toEqual({ method: 'GET' });
  });

  test('fiches libres (contexts, extra, tags, user) : un nom secret masque tout ce qu’il range, à toute profondeur', () => {
    const rapport = scrubEvent({
      contexts: {
        details: { path: '/a', userId: 'u1', token: S.fiche, vide: '', actif: true, passwordSet: true },
        compte: { profil: { reglages: { apiKey: S.fiche, langue: 'fr' } }, session: { id: S.fiche } },
      },
      extra: { essais: 3, liste: [{ secret: S.fiche }, { note: 'ok' }], code: 123456, errorCode: 'E_PAIEMENT' },
      tags: { runtime: 'node', auth: S.fiche },
      user: { id: 'u1', email: 'quelquun@example.invalid', ip_address: '203.0.113.7', sessionToken: S.fiche },
    });
    expect(fuites(rapport, S)).toEqual([]);
    expect(rapport.user).toEqual({ id: 'u1', email: 'quelquun@example.invalid', ip_address: '203.0.113.7', sessionToken: CENSOR });
    expect(rapport.contexts.details).toEqual({ path: '/a', userId: 'u1', token: CENSOR, vide: '', actif: true, passwordSet: true });
    expect(rapport.contexts.compte).toEqual({ profil: { reglages: { apiKey: CENSOR, langue: 'fr' } }, session: CENSOR });
    expect(rapport.extra).toEqual({ essais: 3, liste: [{ secret: CENSOR }, { note: 'ok' }], code: CENSOR, errorCode: 'E_PAIEMENT' });
    expect(rapport.tags).toEqual({ runtime: 'node', auth: CENSOR });
  });

  test('attributs d’une transaction et de ses étapes : en-têtes, adresses, paramètres rangés à part', () => {
    const rapport = scrubEvent({
      type: 'transaction',
      transaction: `GET /api/v1/price-offer/donnees.${S.lien}`,
      contexts: {
        trace: {
          trace_id: 'b'.repeat(32),
          span_id: 'c'.repeat(16),
          op: 'http.server',
          data: {
            'http.target': `/api/v1/lifecycle/unsubscribe?r=owner&t=${S.adresse}`,
            'http.query': `r=owner&t=${S.adresse}`, // « t » : secret seulement sur cette route, lue chez le voisin
            'http.url': `http://127.0.0.1:1/api/v1/lifecycle/unsubscribe?r=owner&t=${S.adresse}`,
            url: 'http://127.0.0.1:1/api/v1/lifecycle/unsubscribe',
            'http.method': 'GET',
            'http.response.status_code': 200,
            'http.request.header.cookie.sid': S.cookie,
            'http.request.header.x_admin_key': S.entete,
            'http.request.header.referer': `https://www.hopetsit.com/sitter-free/donnees.${S.lien}`,
            'http.request.header.user_agent': 'app/675',
            'sentry.source': 'url',
          },
        },
      },
      spans: [
        { span_id: '1'.repeat(16), op: 'http.client', description: `GET https://api.example.invalid/v1/x?access_token=${S.etape}`, data: { url: 'https://api.example.invalid/v1/x', 'http.query': `access_token=${S.etape}`, 'http.method': 'GET' } },
        { span_id: '2'.repeat(16), op: 'db', description: 'owners.findOne', data: { 'db.system': 'mongodb', 'db.statement': '{"email":"?"}' } },
      ],
    });
    expect(fuites(rapport, S)).toEqual([]);
    expect(rapport.transaction).toBe(`GET /api/v1/price-offer/donnees.${CENSOR}`);
    expect(rapport.contexts.trace).toEqual({
      trace_id: 'b'.repeat(32),
      span_id: 'c'.repeat(16),
      op: 'http.server',
      data: {
        'http.target': `/api/v1/lifecycle/unsubscribe?r=owner&t=${CENSOR}`,
        'http.query': `r=owner&t=${CENSOR}`,
        'http.url': `http://127.0.0.1:1/api/v1/lifecycle/unsubscribe?r=owner&t=${CENSOR}`,
        url: 'http://127.0.0.1:1/api/v1/lifecycle/unsubscribe',
        'http.method': 'GET',
        'http.response.status_code': 200,
        'http.request.header.cookie.sid': CENSOR,
        'http.request.header.x_admin_key': CENSOR,
        'http.request.header.referer': `https://www.hopetsit.com/sitter-free/donnees.${CENSOR}`,
        'http.request.header.user_agent': 'app/675',
        'sentry.source': 'url',
      },
    });
    expect(rapport.spans).toEqual([
      { span_id: '1'.repeat(16), op: 'http.client', description: `GET https://api.example.invalid/v1/x?access_token=${CENSOR}`, data: { url: 'https://api.example.invalid/v1/x', 'http.query': `access_token=${CENSOR}`, 'http.method': 'GET' } },
      { span_id: '2'.repeat(16), op: 'db', description: 'owners.findOne', data: { 'db.system': 'mongodb', 'db.statement': '{"email":"?"}' } },
    ]);
  });

  test('textes libres : jeton reconnu à sa forme, « Bearer … », lien signé, adresse mal encodée', () => {
    expect(maskText(`jeton refusé : ${S.jeton}`)).toBe(`jeton refusé : ${CENSOR}`);
    expect(maskText(`en-tête reçu : Bearer ${S.entete}`)).toBe(`en-tête reçu : Bearer ${CENSOR}`);
    expect(maskText(`lien /sitter-free/donnees.${S.lien} expiré`)).toBe(`lien /sitter-free/donnees.${CENSOR}`);
    expect(maskText(`Failed to decode param 'donnees%E0%A4%A.${S.lien}'`)).toBe(`Failed to decode param '${CENSOR}'`);
    expect(maskText(`appel https://x.example.invalid/a?b=1&api_key=${S.adresse}`)).toBe(`appel https://x.example.invalid/a?b=1&api_key=${CENSOR}`);
    // un texte ordinaire ne change pas
    for (const texte of ['', 'Cast to ObjectId failed for value "abc" (type string) at path "_id" for model "Booking"',
      'E11000 duplicate key error collection: hopetsit.owners index: email_1', 'Basic authentication required',
      'Pourquoi ? Parce que la base ne répond pas.', 'ECONNRESET']) {
      expect(maskText(texte)).toBe(texte);
    }
    expect(maskText(42)).toBe(42);
    expect(maskText(null)).toBe(null);
  });

  test('JSON illisible : l’extrait du texte reçu que Node cite dans son message ne part pas non plus', () => {
    const court = ['zw5Ht2812', 'code'].join('-');
    expect(maskText(`Unexpected token 'z', "{"c":${court}}" is not valid JSON`)).toBe(`Unexpected token 'z', "${CENSOR}" is not valid JSON`);
    expect(maskText(`Unexpected token 'z', ..."ssword": ${court.slice(0, 10)}"... is not valid JSON`))
      .toBe(`Unexpected token 'z', ..."${CENSOR}"... is not valid JSON`);
    const rapport = scrubEvent({
      exception: { values: [{ type: 'SyntaxError', value: `Unexpected token 'z', "{"c":${court}}" is not valid JSON` }] },
      request: { method: 'POST', url: 'https://api.example.invalid/api/v1/auth/login', data: `{"c":${court}}` },
    });
    expect(JSON.stringify(rapport)).not.toContain(court.slice(0, 9));
    expect(rapport.exception.values[0]).toEqual({ type: 'SyntaxError', value: `Unexpected token 'z', "${CENSOR}" is not valid JSON` });
    expect(rapport.request.data).toBe(CENSOR);
    // les messages de Node qui ne citent rien d'envoyé restent tels quels
    for (const texte of ['Unexpected end of JSON input', '"[object Object]" is not valid JSON',
      'Unterminated string in JSON at position 54 (line 1 column 55)']) {
      expect(maskText(texte)).toBe(texte);
    }
  });

  test('message, entrée de journal et variables locales d’un rapport sont nettoyés aussi', () => {
    const rapport = scrubEvent({
      message: `échec avec Bearer ${S.entete}`,
      logentry: { message: 'appel %s', params: [`https://x.example.invalid/a?token=${S.adresse}`] },
      exception: {
        values: [{
          type: 'Error',
          value: 'boom',
          mechanism: { type: 'generic', data: { token: S.fiche, etape: 'paiement' } },
          stacktrace: { frames: [{ filename: 'a.js', lineno: 1, vars: { password: S.corps, essai: 2, url: `/sitter-free/donnees.${S.lien}` } }, { filename: 'b.js', lineno: 2 }] },
        }],
      },
    });
    expect(fuites(rapport, S)).toEqual([]);
    expect(rapport.message).toBe(`échec avec Bearer ${CENSOR}`);
    expect(rapport.logentry).toEqual({ message: 'appel %s', params: [`https://x.example.invalid/a?token=${CENSOR}`] });
    expect(rapport.exception.values[0].mechanism).toEqual({ type: 'generic', data: { token: CENSOR, etape: 'paiement' } });
    expect(rapport.exception.values[0].stacktrace.frames).toEqual([
      { filename: 'a.js', lineno: 1, vars: { password: CENSOR, essai: 2, url: `/sitter-free/donnees.${CENSOR}` } },
      { filename: 'b.js', lineno: 2 },
    ]);
  });

  test('ne lève JAMAIS d’erreur, quelle que soit la forme reçue', () => {
    const boucle = { nom: 'boucle', token: S.fiche };
    boucle.moi = boucle;
    const profond = {};
    let curseur = profond;
    for (let i = 0; i < 30; i += 1) { curseur.suite = { niveau: i, note: `Bearer ${S.entete}` }; curseur = curseur.suite; }
    const formes = [
      null, undefined, 0, 42, '', 'texte', true, [], {}, [1, 2],
      { request: 5 }, { request: null }, { request: 'texte' },
      { request: { headers: 'x', cookies: 7, query_string: 9, data: 0, url: 12 } },
      { request: { headers: ['a', 'b'], cookies: ['c'], query_string: [['a'], 'b', null, ['token', S.adresse, S.adresse]], data: null } },
      { exception: 'x' }, { exception: { values: 'x' } }, { exception: { values: [null, 3, {}, { value: 12, stacktrace: { frames: [null, 1] } }] } },
      { breadcrumbs: 'x' }, { breadcrumbs: [null, 'a', 3, { message: 5, data: 'x' }] }, { breadcrumbs: { values: [{ message: `Bearer ${S.entete}` }] } },
      { spans: {} }, { spans: [null, { description: { a: 1 } }] },
      { contexts: 'x' }, { contexts: null }, { contexts: { details: boucle } }, { extra: profond }, { tags: [S.fiche] },
      { transaction: 5 }, { message: { formatted: `Bearer ${S.entete}` } }, { logentry: 3 },
      { contexts: { quand: new Date(0), tampon: Buffer.from('abc') } },
      Object.freeze({ request: Object.freeze({ url: `/a?token=${S.adresse}` }) }),
    ];
    for (const forme of formes) {
      let rendu;
      expect(() => { rendu = scrubEvent(forme); }).not.toThrow();
      // un rapport reste un objet (ou null : il ne part pas) ; tout le reste ressort tel quel
      if (forme && typeof forme === 'object') expect(rendu === null || typeof rendu === 'object').toBe(true);
      else expect(rendu).toBe(forme);
    }
    // et dans ces formes tordues, ce qui portait un secret est masqué quand même
    expect(fuites(scrubEvent({ breadcrumbs: { values: [{ message: `Bearer ${S.entete}` }] } }), S)).toEqual([]);
    expect(fuites(scrubEvent({ request: { query_string: [['token', S.adresse, S.adresse]] } }), S)).toEqual([]);
    expect(fuites(scrubEvent({ tags: [`Bearer ${S.entete}`] }), S)).toEqual([]);
    expect(fuites(scrubEvent({ message: { formatted: `Bearer ${S.entete}` } }), S)).toEqual([]);
    expect(fuites(scrubEvent({ extra: profond }), S)).toEqual([]); // au-delà de 8 niveaux : « [Redacted] »
    const gele = scrubEvent(Object.freeze({ event_id: 'a'.repeat(32), request: Object.freeze({ url: `/a?token=${S.adresse}` }) }));
    expect(fuites(gele, S)).toEqual([]); // rapport non modifiable : il part réduit, sans la requête
    expect(gele).toEqual({ event_id: 'a'.repeat(32) });
  });

  test('si le nettoyage casse : le rapport part RÉDUIT (type de l’erreur et pile), sans rien de la requête', () => {
    const rapport = {
      event_id: 'a'.repeat(32),
      timestamp: 1798400000,
      platform: 'node',
      level: 'error',
      environment: 'production',
      transaction: `POST /a?token=${S.adresse}`,
      message: `Bearer ${S.entete}`,
      exception: { values: [{ type: 'TypeError', value: `boom ${S.message}`, stacktrace: { frames: [{ filename: 'a.js', function: 'f', lineno: 7, colno: 2, in_app: true, vars: { token: S.fiche } }] } }] },
      contexts: { trace: { trace_id: 'b'.repeat(32), span_id: 'c'.repeat(16), op: 'http.server', data: { url: `/a?token=${S.adresse}` } }, details: { token: S.fiche } },
      breadcrumbs: [{ message: S.miette }],
      extra: { note: S.fiche },
      user: { email: 'quelquun@example.invalid' },
    };
    Object.defineProperty(rapport, 'request', { enumerable: true, get() { throw new Error('lecture impossible'); } });
    let rendu;
    expect(() => { rendu = scrubEvent(rapport); }).not.toThrow();
    expect(rendu).not.toBe(rapport); // un rapport NEUF : rien de l'ancien n'est repris par défaut
    expect(rendu).toEqual({
      event_id: 'a'.repeat(32),
      timestamp: 1798400000,
      platform: 'node',
      level: 'error',
      environment: 'production',
      exception: { values: [{ type: 'TypeError', value: CENSOR, stacktrace: { frames: [{ filename: 'a.js', function: 'f', lineno: 7, colno: 2, in_app: true }] } }] },
      contexts: { trace: { trace_id: 'b'.repeat(32), span_id: 'c'.repeat(16), op: 'http.server' } },
    });
    expect(fuites(rendu, S)).toEqual([]);

    // et si même cela est impossible : aucun rapport ne part
    const illisible = {};
    Object.defineProperty(illisible, 'request', { enumerable: true, get() { throw new Error('non'); } });
    Object.defineProperty(illisible, 'exception', { enumerable: true, get() { throw new Error('non plus'); } });
    expect(scrubEvent(illisible)).toBeNull();
  });

  test('maskLoose ne touche ni aux nombres, ni aux dates, ni aux valeurs vides', () => {
    const quand = new Date(0);
    expect(maskLoose({ n: 3, vide: '', rien: null, non: false, quand }, undefined, 0, '')).toEqual({ n: 3, vide: '', rien: null, non: false, quand });
    expect(maskLoose('texte simple', undefined, 0, '')).toBe('texte simple');
    expect(maskLoose(7, 'essais', 0, '')).toBe(7);
  });

  test('fiche de suivi et en-tête d’envoi : le nom de la transaction y est masqué comme ailleurs', () => {
    const nom = `POST /api/v1/sitter-free/donnees.${S.lien}`;
    // la fiche de suivi (elle part dans l'en-tête « baggage » des appels sortants) : modifiée sur place
    const fiche = { trace_id: 'b'.repeat(32), environment: 'production', public_key: 'cle', sample_rate: '1', transaction: nom };
    expect(scrubDsc(fiche)).toBeUndefined();
    expect(fiche).toEqual({
      trace_id: 'b'.repeat(32), environment: 'production', public_key: 'cle', sample_rate: '1', transaction: `POST /api/v1/sitter-free/donnees.${CENSOR}`,
    });
    // un nom sans secret ne change pas ; une fiche sans nom non plus
    const calme = { trace_id: 'b'.repeat(32), transaction: 'GET /api/v1/sitters/nearby' };
    scrubDsc(calme);
    expect(calme).toEqual({ trace_id: 'b'.repeat(32), transaction: 'GET /api/v1/sitters/nearby' });
    const sansNom = { trace_id: 'b'.repeat(32) };
    scrubDsc(sansNom);
    expect(sansNom).toEqual({ trace_id: 'b'.repeat(32) });

    // l'en-tête d'un envoi : nom masqué, sans toucher à l'objet que le SDK garde pour lui
    const trace = { trace_id: 'b'.repeat(32), public_key: 'cle', transaction: nom };
    const enveloppe = [{ event_id: 'a'.repeat(32), sent_at: '2026-12-28T03:00:00.000Z', trace }, [[{ type: 'event' }, { event_id: 'a'.repeat(32) }]]];
    expect(scrubEnvelope(enveloppe)).toBeUndefined();
    expect(enveloppe[0]).toEqual({
      event_id: 'a'.repeat(32), sent_at: '2026-12-28T03:00:00.000Z', trace: { trace_id: 'b'.repeat(32), public_key: 'cle', transaction: `POST /api/v1/sitter-free/donnees.${CENSOR}` },
    });
    expect(trace.transaction).toBe(nom); // l'objet d'origine n'a pas bougé
    expect(enveloppe[1]).toEqual([[{ type: 'event' }, { event_id: 'a'.repeat(32) }]]);
    const calme2 = [{ event_id: 'e', trace: { trace_id: 't', transaction: 'GET /api/v1' } }, []];
    const traceCalme = calme2[0].trace;
    scrubEnvelope(calme2);
    expect(calme2[0].trace).toBe(traceCalme); // rien à masquer : rien n'est recopié

    // jamais d'erreur, quelle que soit la forme (un crochet qui lève ferait perdre le rapport)
    for (const forme of [null, undefined, 3, 'x', {}, [], [null], [{}], [{ trace: null }], [{ trace: 'x' }], [{ trace: { transaction: 5 } }],
      Object.freeze({ transaction: nom }), [Object.freeze({ trace: Object.freeze({ transaction: nom }) })]]) {
      expect(() => scrubDsc(forme)).not.toThrow();
      expect(() => scrubEnvelope(forme)).not.toThrow();
    }
  });
});

// ═════════════════════════ le branchement ═════════════════════════
describe('utils/sentry : le nettoyage est branché sur tout ce qui part', () => {
  const charger = () => {
    let module;
    jest.isolateModules(() => { module = require('../src/utils/sentry'); });
    return module;
  };
  const avant = { dsn: process.env.SENTRY_DSN_BACKEND, taux: process.env.SENTRY_TRACES_SAMPLE_RATE };
  const DSN = 'https://cle@example.invalid/1'; // adresse factice : le SDK est simulé dans ce bloc
  const NOM = `POST /api/v1/sitter-free/donnees.${F('crochet')}`;
  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.SENTRY_DSN_BACKEND;
    delete process.env.SENTRY_TRACES_SAMPLE_RATE;
  });
  afterAll(() => {
    if (avant.dsn === undefined) delete process.env.SENTRY_DSN_BACKEND; else process.env.SENTRY_DSN_BACKEND = avant.dsn;
    if (avant.taux === undefined) delete process.env.SENTRY_TRACES_SAMPLE_RATE; else process.env.SENTRY_TRACES_SAMPLE_RATE = avant.taux;
  });

  test('sans adresse Sentry : rien n’est initialisé, et signaler une erreur ne fait rien', () => {
    const sentry = charger();
    expect(sentry.init()).toBeNull();
    expect(mockSdk.init).not.toHaveBeenCalled();
    expect(mockClient.on).not.toHaveBeenCalled();
    expect(() => sentry.captureException(new Error('x'), { path: '/a' })).not.toThrow();
    expect(mockSdk.captureException).not.toHaveBeenCalled();
  });

  test('avec une adresse : le SDK reçoit le nettoyage pour les erreurs ET pour les transactions', () => {
    process.env.SENTRY_DSN_BACKEND = DSN;
    const sentry = charger();
    const { scrubEvent: nettoyage } = jest.requireActual('../src/utils/sentryScrub2812');
    expect(sentry.init()).toBe(mockSdk);
    expect(sentry.init()).toBe(mockSdk); // un second appel ne réinitialise pas
    expect(mockSdk.init).toHaveBeenCalledTimes(1);
    const options = mockSdk.init.mock.calls[0][0];
    // Liste complète des réglages : en ajouter un (ou allumer sendDefaultPii) se voit ici.
    expect(Object.keys(options).sort()).toEqual(['beforeSend', 'beforeSendTransaction', 'dsn', 'environment', 'sendDefaultPii', 'tracesSampleRate']);
    expect(options.dsn).toBe(DSN);
    expect(options.environment).toBe('test');
    expect(options.tracesSampleRate).toBe(0);
    expect(options.sendDefaultPii).toBe(false);
    // Le nettoyage branché est bien celui de utils/sentryScrub2812 : il se comporte comme lui.
    const rapport = () => ({ request: { headers: { authorization: `Bearer ${F('branchement')}` }, data: F('branchement') } });
    expect(options.beforeSend(rapport())).toEqual(nettoyage(rapport()));
    expect(options.beforeSendTransaction(rapport())).toEqual(nettoyage(rapport()));
    expect(JSON.stringify(options.beforeSend(rapport()))).not.toContain(F('branchement'));
    expect(JSON.stringify(options.beforeSendTransaction(rapport()))).not.toContain(F('branchement'));
    expect(options).toEqual(sentry.buildOptions(DSN)); // ce que init() envoie = ce que buildOptions() décrit
    expect(mockJournal.info).toHaveBeenCalledWith('[sentry] initialised');
    expect(mockJournal.warn).not.toHaveBeenCalled();
  });

  test('ce qui voyage autour du rapport : les deux crochets sont posés sur le client, une seule fois', () => {
    process.env.SENTRY_DSN_BACKEND = DSN;
    const sentry = charger();
    sentry.init();
    sentry.init();
    expect(mockClient.on.mock.calls.map((appel) => appel[0]).sort()).toEqual(['beforeEnvelope', 'createDsc']);
    const crochets = Object.fromEntries(mockClient.on.mock.calls);
    const fiche = { trace_id: 't', transaction: NOM };
    crochets.createDsc(fiche);
    expect(fiche).toEqual({ trace_id: 't', transaction: `POST /api/v1/sitter-free/donnees.${CENSOR}` });
    const enveloppe = [{ event_id: 'e', trace: { trace_id: 't', transaction: NOM } }, []];
    crochets.beforeEnvelope(enveloppe);
    expect(enveloppe[0].trace).toEqual({ trace_id: 't', transaction: `POST /api/v1/sitter-free/donnees.${CENSOR}` });
  });

  test('si init() ne rend pas le client, il est demandé au SDK ; introuvable : c’est écrit dans le journal', () => {
    process.env.SENTRY_DSN_BACKEND = DSN;
    mockSdk.init.mockImplementationOnce(() => undefined);
    mockSdk.getClient.mockReturnValueOnce(mockClient);
    expect(charger().init()).toBe(mockSdk);
    expect(mockClient.on.mock.calls.map((appel) => appel[0]).sort()).toEqual(['beforeEnvelope', 'createDsc']);
    expect(mockJournal.warn).not.toHaveBeenCalled();

    jest.clearAllMocks();
    mockSdk.init.mockImplementationOnce(() => undefined);
    expect(charger().init()).toBe(mockSdk); // les rapports restent nettoyés par beforeSend : Sentry reste allumé
    expect(mockClient.on).not.toHaveBeenCalled();
    expect(mockJournal.warn).toHaveBeenCalledTimes(1);
    expect(String(mockJournal.warn.mock.calls[0][0])).toContain('crochets de nettoyage non branch');
  });

  test('le taux de suivi des performances vient toujours du réglage du serveur', () => {
    process.env.SENTRY_DSN_BACKEND = DSN;
    process.env.SENTRY_TRACES_SAMPLE_RATE = '0.25';
    charger().init();
    expect(mockSdk.init.mock.calls[0][0].tracesSampleRate).toBe(0.25);
  });

  test('signaler une erreur : fiche « details » posée puis erreur transmise ; une panne du SDK ne remonte pas', () => {
    process.env.SENTRY_DSN_BACKEND = DSN;
    const sentry = charger();
    sentry.init();
    const erreur = new Error('boom');
    sentry.captureException(erreur, { path: '/a', method: 'GET', userId: 'u1' });
    expect(mockSdk.setContext).toHaveBeenCalledWith('details', { path: '/a', method: 'GET', userId: 'u1' });
    expect(mockSdk.captureException).toHaveBeenCalledWith(erreur);
    mockSdk.captureException.mockImplementationOnce(() => { throw new Error('SDK en panne'); });
    expect(() => sentry.captureException(erreur)).not.toThrow();
  });

  test('si le SDK refuse de démarrer, le serveur démarre quand même', () => {
    process.env.SENTRY_DSN_BACKEND = DSN;
    mockSdk.init.mockImplementationOnce(() => { throw new Error('adresse refusée'); });
    const sentry = charger();
    expect(sentry.init()).toBeNull();
    expect(mockJournal.warn).toHaveBeenCalled();
  });

  test('le serveur ne parle à Sentry que par utils/sentry (aucun autre fichier ne contourne le nettoyage)', () => {
    const fichiers = [];
    const parcourir = (dossier) => {
      for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
        const chemin = path.join(dossier, entree.name);
        if (entree.isDirectory()) parcourir(chemin);
        else if (entree.name.endsWith('.js')) fichiers.push(chemin);
      }
    };
    parcourir(SRC);
    expect(fichiers.length).toBeGreaterThan(200);
    const directs = fichiers.filter((f) => /require\(\s*['"]@sentry\//.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(SRC, f));
    expect(directs).toEqual([path.join('utils', 'sentry.js')]);
    // … et le programme témoin est branché comme src/app.js : express, puis init(), puis des routes qui rechargent
    // express, et le même signalement d'erreur.
    const app = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');
    expect(app).toMatch(/^const express = require\('express'\);/);
    expect(app).toMatch(/const sentry = require\('\.\/utils\/sentry'\);\s*sentry\.init\(\);/);
    expect(app.indexOf('sentry.init();')).toBeLessThan(app.indexOf("require('./routes/authRoutes')"));
    expect(fs.readFileSync(path.join(SRC, 'routes', 'authRoutes.js'), 'utf8')).toMatch(/require\('express'\)/);
    expect(app).toMatch(/sentry\.captureException\(err, \{\s*path: req\.path,\s*method: req\.method,\s*userId: req\.user\?\.id,\s*\}\);/);
    const temoin = fs.readFileSync(TEMOIN, 'utf8');
    expect(temoin).toMatch(/sentry\.captureException\(err, \{ path: req\.path, method: req\.method, userId: req\.user\?\.id \}\);/);
    expect(temoin.indexOf("require('express')")).toBeLessThan(temoin.indexOf("require('../../src/utils/sentry')"));
    expect(temoin.indexOf('sentry.init()')).toBeLessThan(temoin.indexOf("require('express').Router()"));
    expect(temoin.indexOf('sentry.init()')).toBeLessThan(temoin.indexOf("require('http')"));
  });
});
