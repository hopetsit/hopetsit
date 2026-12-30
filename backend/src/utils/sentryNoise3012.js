/**
 * 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, règle-le ») — SENTRY N'ALERTE PLUS QUE SUR LES VRAIES PANNES.
 *
 * Constat (Sentry lu le 30/12, 14 jours) : 5 lignes ouvertes, aucune panne. 943 refus d'origine venus de nos aperçus
 * (localhost, adresses d'essai Vercel) et de Google Traduction, des requêtes coupées par le visiteur avant la fin de
 * l'envoi, et des requêtes au JSON illisible. Une vraie alerte se noyait dedans.
 *
 * Ce fichier dit seulement si une erreur, arrivée au gestionnaire global (src/app.js), part chez Sentry. Il ne change
 * ni la réponse, ni le journal du serveur : la ligne « Unhandled Express error » est toujours écrite.
 *
 * Bruit, et rien d'autre :
 *   1. origine refusée (CORS) pour nos aperçus et Google Traduction. Toute AUTRE origine alerte encore, à commencer
 *      par hopetsit.com et ses sous-domaines : ce serait une vraie panne du site ;
 *   2. requête coupée par le client avant la fin (« request aborted », type donné par le lecteur de corps d'Express) ;
 *   3. corps de requête au JSON illisible (type « entity.parse.failed »), SAUF s'il vient de notre site ou de notre
 *      app : une version qui enverrait des données mal formées casserait la connexion ou le paiement pour tous, c'est
 *      une vraie panne (remarque de ZOE). Un JSON.parse raté dans NOTRE code n'a pas ce type : il alerte toujours.
 * Jamais filtré : tout ce qui arrive sur une adresse de webhook (paiements Airwallex, identité, Meta…).
 * Dans le doute (erreur étrange, calcul qui casse) : on alerte.
 * Coupe-circuit sans republier : SENTRY_NOISE_3012=off (tout repart chez Sentry comme avant).
 * Test : tests/sentryNoise3012.test.js.
 */
const enabled = () => String(process.env.SENTRY_NOISE_3012 || '').trim().toLowerCase() !== 'off';

const CORS_REFUSED = /^CORS: origin /; // le message écrit par le filtre d'origine de src/app.js
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
// Aperçus Vercel de NOTRE équipe : le nom seul ne suffit pas, n'importe qui peut créer « hopetsit-xxx.vercel.app » (ZOE).
const PREVIEW_HOST = /^hopetsit[a-z0-9-]*-hopetsits-projects\.vercel\.app$/;
const TRANSLATED_HOST = /^(?:www-)?hopetsit-com\.translate\.goog$/; // notre site lu dans Google Traduction
const OUR_SITE = /^(?:[a-z0-9-]+\.)*hopetsit\.com$/;
const OUR_APP_AGENT = /dart|hopetsitapp/i;
const WEBHOOK = /webhook/i;

const hostOf = (origin) => {
  try { return new URL(String(origin)).hostname.toLowerCase(); } catch (_) { return ''; }
};

/** Une origine qui n'est jamais le vrai site : aperçu sur un ordinateur, aperçu Vercel, Google Traduction. */
function isKnownForeignOrigin(origin) {
  const host = hostOf(origin);
  return LOCAL_HOSTS.has(host) || PREVIEW_HOST.test(host) || TRANSLATED_HOST.test(host);
}

/** La requête vient-elle de notre site ou de notre app ? L'app s'annonce par « X-App-Version » (api_client.dart). */
function isOurClient(req) {
  const h = req.headers || {};
  return OUR_SITE.test(hostOf(h.origin)) || OUR_SITE.test(hostOf(h.referer))
    || !!h['x-app-version'] || !!h['x-app-platform'] || OUR_APP_AGENT.test(String(h['user-agent'] || ''));
}

/** @returns {'cors' | 'aborted' | 'json' | null} la sorte de bruit ; null = à envoyer à Sentry. */
function noiseKind(err, req) {
  try {
    if (!enabled() || !err || !req) return null;
    if (WEBHOOK.test(String(req.originalUrl || req.url || ''))) return null;
    if (CORS_REFUSED.test(String(err.message || ''))) {
      return isKnownForeignOrigin(req.headers && req.headers.origin) ? 'cors' : null;
    }
    if (err.type === 'request.aborted') return 'aborted';
    if (err.type === 'entity.parse.failed') return isOurClient(req) ? null : 'json';
    return null;
  } catch (_) {
    return null;
  }
}

const isSentryNoise = (err, req) => noiseKind(err, req) !== null;

module.exports = { isSentryNoise, noiseKind, isKnownForeignOrigin, isOurClient, enabled };
