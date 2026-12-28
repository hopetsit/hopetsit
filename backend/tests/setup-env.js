process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.ENCRYPTION_KEY =
  'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
// 17/11/2026 (BOB) — en PRODUCTION, « compte du contact pub créé seulement au clic » est allumé par défaut
// (AD_LEAD_ACCOUNT_AT_CLICK_1711). Les suites écrites avant le 17/11 décrivent l'ancien comportement (compte créé
// dès le brouillon) : elles tournent éteintes. Le mode allumé et la valeur par défaut sont testés dans emailFirst1711.
if (process.env.AD_LEAD_ACCOUNT_AT_CLICK_1711 === undefined) process.env.AD_LEAD_ACCOUNT_AT_CLICK_1711 = 'off';
// 27/12/2026 (SAM, ordre de Daniel « app obligatoire ») — en PRODUCTION, une demande créée depuis le site attend
// l'ouverture de l'app (APP_ONLY_PUBLISH_2712, allumé par défaut). Les suites écrites avant le 27/12 décrivent l'ancien
// comportement (un clic dans le navigateur publie tout de suite) : elles tournent éteintes. La règle allumée et sa
// valeur par défaut sont testées dans appOnly2712.test.js (qui efface cette variable avant chaque test).
if (process.env.APP_ONLY_PUBLISH_2712 === undefined) process.env.APP_ONLY_PUBLISH_2712 = 'off';
// 28/12/2026 (BOB, ordre de Daniel) — en PRODUCTION, le jeton d'un compte qui n'existe plus est refusé (401
// ACCOUNT_DELETED, middleware/auth.js, allumé par défaut). Beaucoup de suites écrites avant le 28/12 signent un jeton
// pour un identifiant inventé, sans créer le compte : elles tournent éteintes. La règle allumée et sa valeur par
// défaut sont testées dans accountGone2812.test.js (qui efface cette variable avant chaque test).
if (process.env.ACCOUNT_GONE_2812 === undefined) process.env.ACCOUNT_GONE_2812 = 'off';

// 23/12/2026 (ZOE) — une écoute « port libre au hasard, sans adresse » (celle de request(app) et du choix de port de la base en
// mémoire) écoute sur 127.0.0.1 PRÉCISÉMENT. Sur « toutes les adresses », macOS peut donner un port déjà tenu sur 127.0.0.1 par
// un autre programme du Mac, et c'est LUI qui répondait au test (vu sur zoe657Serveur : 404 sans JSON). Une adresse ou un port
// précisés ne sont pas touchés. On passe par _listen2 car listen(0, '127.0.0.1') ne donne pas son port tout de suite, or
// supertest le lit aussitôt. Gardé par tests/portTests2312.test.js.
const { Server } = require('net');
const SEUL_127 = Symbol.for('hps.tests.ecoute127');
if (typeof Server.prototype._listen2 === 'function' && !Server.prototype[SEUL_127]) {
  const listen2 = Server.prototype._listen2;
  Server.prototype[SEUL_127] = true;
  Server.prototype._listen2 = function ecoute127(address, port, type, backlog, fd, ...reste) {
    const libre = !this._handle && !address && port === 0 && typeof fd !== 'number';
    return listen2.call(this, libre ? '127.0.0.1' : address, port, libre ? 4 : type, backlog, fd, ...reste);
  };
}
