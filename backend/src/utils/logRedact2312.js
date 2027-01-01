// 23/12/2026 (BOB) — plus aucun jeton dans le journal du serveur.
//
// Constat du jour, en lisant le journal Render : le journal des requêtes (pino-http, app.js) écrivait l'en-tête
// « Authorization » de chaque requête, c'est-à-dire le jeton de connexion de chaque utilisateur et de l'admin. Et
// l'adresse appelée porte parfois, elle aussi, de quoi agir à la place de quelqu'un : la facture ouverte avec
// « ?token= » (le jeton de connexion entier), le code du lien de vérification d'e-mail, la signature des liens
// « toujours libre ? » et « proposer mon prix », l'identifiant d'un contact pub (il vaut un lien de connexion), le
// secret de la page de paiement.
//
// Ce fichier dit QUOI masquer. Il est branché à deux endroits :
//   - utils/logger.js : `redact` (en-têtes) et `serializers` (toute ligne qui écrit une adresse sous path / url /
//     originalUrl) — hérités par tous les journaux du serveur, y compris celui des requêtes ;
//   - app.js : `serializers.req` du journal des requêtes (adresse, paramètres et page d'origine de la requête).
//
// Ce qui ne change pas : les mêmes lignes, les mêmes clés, les mêmes valeurs (méthode, adresse, statut, durée,
// identifiant de requête…). Seule la valeur secrète devient « [Redacted] ». La requête elle-même n'est jamais
// modifiée : le serveur continue de lire le vrai jeton, on ne masque que la copie écrite dans le journal.
//
// Règle de ce fichier : une fonction de journal ne fait JAMAIS échouer une requête. Tout est sous try/catch ; dans
// le doute, la valeur entière devient « [Redacted] ». Aucune expression ci-dessous ne peut s'emballer sur une
// adresse très longue (pas de répétition imbriquée, découpage par split).
// Test : tests/logRedact2312.test.js.

const CENSOR = '[Redacted]';

// ───────────────────────────── en-têtes ─────────────────────────────
// Noms en minuscules : Node les normalise ainsi. Un nouvel en-tête secret lu par le serveur s'ajoute ICI (le test
// « tout en-tête secret lu par le serveur est masqué » échoue tant que ce n'est pas fait).
const SECRET_REQUEST_HEADERS = [
  'authorization', // jeton de connexion (app, site, admin)
  'proxy-authorization',
  'cookie',
  'x-api-key',
  'x-admin-key', // routes/lifecycleRoutes.js
  'x-swagger-auth', // app.js (documentation de l'API)
  'x-signature', // signatures des webhooks
  'x-hub-signature',
  'x-hub-signature-256',
  'persona-signature',
  'x-sha2-signature',
];
const SECRET_RESPONSE_HEADERS = ['set-cookie'];

/** Option `redact` de pino : chemins (sensibles à la casse) dans les lignes du journal des requêtes. */
const REDACT = {
  paths: [
    ...SECRET_REQUEST_HEADERS.map((h) => `req.headers["${h}"]`),
    ...SECRET_RESPONSE_HEADERS.map((h) => `res.headers["${h}"]`),
  ],
  censor: CENSOR,
};

// En-têtes qui portent une ADRESSE (donc parfois un jeton d'adresse). « Referer » surtout : les pages « toujours
// libre ? » et « proposer mon prix » renvoient leur formulaire au même serveur, le navigateur joint alors l'adresse
// de la page — avec sa signature.
const URL_HEADERS = ['referer', 'x-original-url', 'x-original-uri', 'x-forwarded-uri', 'x-rewrite-url'];

// ───────────────────────────── adresses ─────────────────────────────
// Paramètres toujours secrets, quelle que soit la route (le nom les contient / le nom est exactement celui-là).
const SECRET_PARAM_PART = /token|secret|passw(?:or)?d|signature|jwt|api[-_]?key/;
const SECRET_PARAM_EXACT = new Set(['sig', 'hmac', 'key', 'auth', 'authorization', 'otp', 'ott', 'pwd', 'pass',
  // 01/01/2027 (ZOE, N7) — itinéraire (/pawspots/directions) : d'où part la personne et où elle va, donc un domicile.
  'tolat', 'tolng', 'fromlat', 'fromlng']);
// « code » = code du lien de vérification d'e-mail (/auth/verify-link). Masqué partout, SAUF là où c'est un code
// postal (/geo/postal) : un futur « ?code= » secret est ainsi protégé sans qu'on ait à y penser.
const CODE_IS_PUBLIC = /\/geo\/+postal(?:[/?#]|$)/i;
// « t » = signature des liens de désabonnement et de la question « pourquoi ? ». Nom trop court pour être masqué
// partout : seulement sur ces routes.
const T_IS_SECRET = /\/(?:lifecycle\/+unsubscribe|owner-why)(?:[/?#]|$)/i;
// Liens signés dans le chemin : /sitter-free/<données>.<signature> et /price-offer/<données>.<signature>. Les données
// (identifiants de la candidature) restent lisibles ; la signature, elle, donne le droit de répondre.
const SIGNED_LINK = /(\/(?:sitter-free|price-offer)\/+)([^/?#]+)/gi;
// Contact pub : son identifiant (32 caractères au hasard) vaut un lien de connexion (POST /ad-leads/:id/confirm
// renvoie un jeton). On garde les 8 premiers caractères pour suivre une personne dans le journal. Toute suite de
// 32 caractères ou plus est coupée, même suivie d'un caractère en trop (lien mal collé : « …%20 », « …. »).
const AD_LEADS = /\/ad-leads(?:\/|$)/i;
const HEX32_RUN = /([a-f0-9]{8})[a-f0-9]{24,}/gi;
// Un jeton de connexion (JWT) reconnu à sa forme, où qu'il soit dans l'adresse. Il doit commencer un mot (début,
// séparateur, ou juste après un caractère encodé « %XX ») : la recherche reste rapide même sur une adresse piégée.
const JWT_LIKE = /(?:(?<![A-Za-z0-9_-])|(?<=%[0-9A-Fa-f]{2}))eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
// Un lien signé reconnu à sa forme (<données>.<signature>), s'il se trouve ailleurs que dans son chemin habituel.
const SIGNED_LIKE = /((?:(?<![A-Za-z0-9_-])|(?<=%[0-9A-Fa-f]{2}))eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{20,}/g;
// Express, quand une adresse est mal encodée, recopie le morceau d'adresse fautif dans son message d'erreur.
const DECODE_PARAM = /(Failed to decode param ').*(')/g;
// 28/12/2026 — Node, quand un texte JSON est illisible, recopie dans son message un extrait du texte fautif
// (« Unexpected token 'x', ..."…"... is not valid JSON ») : jusqu'à 21 caractères, donc le texte ENTIER s'il est
// court. Pour une requête au JSON illisible, ce texte est ce que la personne a envoyé (mot de passe, code…).
const JSON_EXCERPT = /(, (?:\.\.\.)?")[\s\S]{0,200}?("(?:\.\.\.)? is not valid JSON)/g;
const JSON_EXCERPT_HINT = ' is not valid JSON';

const maskFreeText = (text) => (text.length < 32
  ? text
  : text.replace(JWT_LIKE, CENSOR).replace(SIGNED_LIKE, `$1.${CENSOR}`));

const decodeName = (raw) => {
  try { return decodeURIComponent(raw.replace(/\+/g, ' ')); } catch (_) { return raw; }
};

/** Ce paramètre d'adresse porte-t-il un secret ? `path` = le chemin appelé (sans les paramètres). */
function isSecretParam(name, path) {
  const n = String(name).toLowerCase();
  if (SECRET_PARAM_PART.test(n)) return true;
  // « t[] », « t[0] », « a[code] » : le serveur range tout cela sous le même nom.
  for (const raw of n.split(/[[\]]+/)) {
    const part = raw.trim();
    if (!part) continue;
    if (SECRET_PARAM_EXACT.has(part)) return true;
    if (part === 'code' && !CODE_IS_PUBLIC.test(path)) return true;
    if (part === 't' && T_IS_SECRET.test(path)) return true;
  }
  return false;
}

function maskPath(path) {
  // Tout ce qui suit le PREMIER point est la signature (les données n'en contiennent pas) : un lien mal collé
  // (« ….html », « …%20 ») reste masqué.
  let out = path.replace(SIGNED_LINK, (whole, head, token) => {
    const dot = token.indexOf('.');
    return head + (dot > 0 ? token.slice(0, dot + 1) + CENSOR : CENSOR);
  });
  if (AD_LEADS.test(out)) out = out.replace(HEX32_RUN, `$1${CENSOR}`);
  return maskFreeText(out);
}

function maskPair(pair, path) {
  const eq = pair.indexOf('=');
  if (eq === -1) return maskFreeText(pair);
  const rawName = pair.slice(0, eq);
  const value = pair.slice(eq + 1);
  if (value !== '' && isSecretParam(decodeName(rawName), path)) return `${maskFreeText(rawName)}=${CENSOR}`;
  return `${maskFreeText(rawName)}=${maskFreeText(value)}`;
}

/**
 * Une adresse (chemin + paramètres, avec ou sans « https://hôte ») telle qu'on peut l'écrire dans le journal.
 * Tout ce qui n'est pas une chaîne est rendu tel quel ; une adresse sans secret ressort identique.
 */
function maskUrl(url) {
  if (typeof url !== 'string' || url === '') return url;
  try {
    const q = url.indexOf('?');
    if (q === -1) return maskPath(url);
    const path = url.slice(0, q);
    // Un « ? » de trop dans les paramètres (lien mal collé) sépare aussi : « ?a=1?token=… » est masqué quand même.
    const query = url.slice(q + 1).split('&')
      .map((part) => part.split('?').map((pair) => maskPair(pair, path)).join('?'))
      .join('&');
    return `${maskPath(path)}?${query}`;
  } catch (_) {
    return CENSOR;
  }
}

/** Copie masquée des paramètres déjà découpés (req.query). L'objet d'origine n'est jamais modifié. */
function maskQueryValue(value, path, depth) {
  if (typeof value === 'string') return maskFreeText(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth > 8) return CENSOR;
  if (Array.isArray(value)) return value.map((v) => maskQueryValue(v, path, depth + 1));
  const out = {};
  for (const key of Object.keys(value)) {
    if (key === '__proto__') continue;
    const v = value[key];
    out[key] = v !== '' && isSecretParam(key, path) ? CENSOR : maskQueryValue(v, path, depth + 1);
  }
  return out;
}

function maskQuery(query, url) {
  try {
    if (!query || typeof query !== 'object') return query;
    const u = typeof url === 'string' ? url : '';
    const q = u.indexOf('?');
    return maskQueryValue(query, q === -1 ? u : u.slice(0, q), 0);
  } catch (_) {
    return CENSOR;
  }
}

/**
 * Sérialiseur `req` du journal des requêtes (pino-http, option `serializers.req`). Il reçoit la fiche déjà préparée
 * par pino (id, méthode, adresse, paramètres, en-têtes, adresse IP) — un objet neuf à chaque requête, qu'on peut
 * donc corriger — et y masque l'adresse, les paramètres et la page d'origine. Les en-têtes secrets, eux, sont
 * masqués juste après par `redact`. Les en-têtes de la vraie requête ne sont jamais touchés : s'il faut en changer
 * un, on travaille sur une copie.
 */
function maskRequest(req) {
  try {
    if (!req || typeof req !== 'object') return req;
    const url = req.url;
    if (typeof url === 'string') req.url = maskUrl(url);
    if (req.query && typeof req.query === 'object') req.query = maskQuery(req.query, url);
    if (req.params && typeof req.params === 'object' && Object.keys(req.params).length) {
      req.params = maskQuery(req.params, '');
    }
    const headers = req.headers;
    if (headers && typeof headers === 'object') {
      let copy = null;
      for (const name of URL_HEADERS) {
        const value = headers[name];
        if (typeof value !== 'string' || value === '') continue;
        const masked = maskUrl(value);
        if (masked === value) continue;
        if (!copy) copy = { ...headers };
        copy[name] = masked;
      }
      if (copy) req.headers = copy;
    }
    return req;
  } catch (_) {
    // Ne doit pas arriver. On garde de quoi reconnaître la requête, sans rien qui puisse porter un secret.
    try { return { id: req.id, method: req.method, url: CENSOR }; } catch (__) { return { url: CENSOR }; }
  }
}

/**
 * Fiche d'erreur déjà préparée par pino (type, message, pile) : on y masque ce qu'une erreur peut recopier d'une
 * adresse — Express écrit le morceau d'adresse mal encodé dans « Failed to decode param '…' », donc le jeton d'un
 * lien signé abîmé — ou d'un texte JSON illisible (l'extrait que Node cite). Le reste du texte ne change pas.
 */
function maskErrorText(text) {
  if (typeof text !== 'string' || text.length < 20) return text;
  try {
    const decoded = text.replace(DECODE_PARAM, `$1${CENSOR}$2`);
    return maskFreeText(decoded.includes(JSON_EXCERPT_HINT) ? decoded.replace(JSON_EXCERPT, `$1${CENSOR}$2`) : decoded);
  } catch (_) { return CENSOR; }
}

// Vide, absent, vrai / faux : rien à cacher.
const isEmpty = (value) => value === undefined || value === null || value === '' || typeof value === 'boolean';

/**
 * 28/12/2026 — et le corps d'une requête joint à l'erreur : quand le JSON reçu est illisible, Express range le
 * texte ENTIER reçu sous « body », et la fiche de pino recopie tous les champs d'une erreur. Le journal écrivait
 * donc ce que la personne avait envoyé (une connexion mal formée = son mot de passe). Un corps n'a rien à faire au
 * journal : il devient « [Redacted] ». Les autres champs (status, expose, code…) ne changent pas.
 * Test : tests/logErrorBody2812.test.js.
 */
function maskError(err) {
  if (!err || typeof err !== 'object') return err;
  try { if (!isEmpty(err.body)) err.body = CENSOR; } catch (_) { /* fiche figée : on continue */ }
  try {
    if (typeof err.message === 'string') err.message = maskErrorText(err.message);
    if (typeof err.stack === 'string') err.stack = maskErrorText(err.stack);
  } catch (_) { /* la fiche est rendue telle quelle */ }
  return err;
}

module.exports = {
  CENSOR,
  REDACT,
  SECRET_REQUEST_HEADERS,
  SECRET_RESPONSE_HEADERS,
  URL_HEADERS,
  isSecretParam,
  maskUrl,
  maskQuery,
  maskRequest,
  maskError,
};
