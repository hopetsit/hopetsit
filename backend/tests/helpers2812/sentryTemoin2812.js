// 28/12/2026 (BOB) — programme témoin de tests/sentryScrub2812.test.js. Ce n'est pas un test : il est lancé par lui,
// dans un processus À PART (le vrai SDK Sentry pose des écoutes globales sur le réseau et sur les erreurs du
// processus ; on ne les laisse pas dans celui des tests).
//
// Il fait ce que fait le serveur, dans le même ordre que src/app.js : express d'abord, puis utils/sentry.init(), puis
// tout le reste — des routes qui rechargent express, des appels sortants, et le même gestionnaire d'erreur
// (captureException(err, { path, method, userId })). Rien n'est simulé côté Sentry : le vrai SDK prépare ses rapports
// et les envoie à l'adresse de SENTRY_DSN_BACKEND — ici le faux « Sentry » que le test fait tourner sur ce Mac
// (127.0.0.1). Rien ne part sur Internet.
//
// Les requêtes arrivent de l'extérieur (du test), comme celles de l'app. Les appels sortants vont à un faux « autre
// service » tenu par le test (TEMOIN_TIERS), qui note ce qu'il reçoit. Les valeurs « secrètes » sont fabriquées par
// le test (TEMOIN_FAUX) : des phrases reconnaissables, jamais de vraie clé.
const express = require('express'); // src/app.js, ligne 1 : express AVANT Sentry
const sentry = require('../../src/utils/sentry');

const Sentry = sentry.init(); // src/app.js, lignes 7-8
// Comme src/app.js : tout le reste se charge APRÈS (ses fichiers de routes rechargent express, ses bibliothèques
// rechargent http). C'est à ce moment-là que le SDK s'accroche à express et aux appels sortants.
const http = require('http');
const routes = require('express').Router();

const faux = JSON.parse(process.env.TEMOIN_FAUX || '{}');
const tiers = new URL(process.env.TEMOIN_TIERS || 'http://127.0.0.1:9');
const attendre = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
/** Un appel sortant « à l'ancienne » (module http, comme axios). */
const appelHttp = (chemin) => new Promise((ok, ko) => {
  const requete = http.request({ host: tiers.hostname, port: tiers.port, method: 'GET', path: chemin }, (reponse) => {
    reponse.resume();
    reponse.on('end', () => ok(reponse.statusCode));
  });
  requete.on('error', ko);
  requete.end();
});

const main = async () => {
  if (!Sentry) throw new Error('Sentry ne s’est pas initialisé (SENTRY_DSN_BACKEND manquant ?)');

  const vues = []; // les vraies requêtes reçues : relues à la fin, pour prouver que le nettoyage ne les a pas touchées
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => { req.user = { id: 'u-temoin-2812' }; next(); });
  routes.post('/sitter-free/:token', async (req, res, next) => {
    vues.push(req);
    try {
      // eslint-disable-next-line no-console
      console.log(`Bearer ${faux.consoleBearer} refusé par https://tiers.example.invalid/v1/x?api_key=${faux.console}`);
      // deux appels sortants, avec la clé du serveur dans l'adresse et dans un en-tête (comme vers un prestataire)
      await fetch(`${tiers.origin}/v1/tiers-fetch?access_token=${faux.sortantFetch}&x=1`, {
        headers: { authorization: `Bearer ${faux.sortantEntete}` },
      });
      await appelHttp(`/v1/tiers-http?api_key=${faux.sortantHttp}&x=1`);
      next(new Error(`paiement impossible (jeton ${faux.messageJeton}) : https://api.example.invalid/pay?client_secret=${faux.message}`));
    } catch (e) {
      next(e);
    }
  });
  routes.get('/price-offer/:token', (req, res) => { res.json({ ok: true }); });
  app.use('/api/v1', routes);
  // Le même gestionnaire que src/app.js.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    sentry.captureException(err, { path: req.path, method: req.method, userId: req.user?.id });
    if (res.headersSent) return;
    res.status(err.status || 500).json({ error: 'Internal server error' });
  });
  const serveur = http.createServer(app);
  await new Promise((ok) => { serveur.listen(0, '127.0.0.1', ok); });

  // Un appel sortant fait HORS de toute requête (comme une tâche de fond) : il laisse une miette à tout le monde.
  await appelHttp(`/v1/tiers-fond?key=${faux.sortantFond}&x=1`);
  await attendre(50);

  // Prêt : le test envoie ses requêtes, puis écrit « fin » sur l'entrée de ce programme.
  process.stdout.write(`\nTEMOIN_PRET=${serveur.address().port}\n`);
  await new Promise((ok, ko) => {
    const garde = setTimeout(() => ko(new Error('aucun signal de fin reçu en 60 s')), 60000);
    process.stdin.on('data', (morceau) => { if (String(morceau).includes('fin')) { clearTimeout(garde); ok(); } });
    process.stdin.on('end', () => { clearTimeout(garde); ok(); });
  });

  await Sentry.flush(8000);

  // La vraie requête n'a pas été modifiée : le serveur lit toujours les vraies valeurs.
  const req = vues[0] || { headers: {}, body: {}, query: {} };
  const intacte = {
    authorization: req.headers.authorization === `Bearer ${faux.entete}`,
    cookie: req.headers.cookie === `sid=${faux.cookie}; theme=clair`,
    cle: req.headers['x-api-key'] === faux.cle,
    corps: !!req.body && req.body.password === faux.motDePasse && !!req.body.profil && req.body.profil.iban === faux.iban,
    adresse: typeof req.originalUrl === 'string' && req.originalUrl.includes(faux.lienSignature) && req.originalUrl.includes(faux.adresse),
    parametres: !!req.query && req.query.token === faux.adresse,
  };

  await Sentry.close(3000);
  await new Promise((ok) => { serveur.close(ok); serveur.closeAllConnections(); });
  process.stdout.write(`\nTEMOIN_RESULTAT=${JSON.stringify({ intacte, sdk: Sentry.SDK_VERSION })}\n`);
};

main().then(() => process.exit(0), (e) => {
  process.stdout.write(`\nTEMOIN_ECHEC=${JSON.stringify(String((e && e.message) || e))}\n`);
  process.exit(1);
});
