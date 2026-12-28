// 28/12/2026 (BOB) — les rapports d'erreur envoyés à Sentry n'emportent plus aucun secret.
//
// Constat (vu le 23/12, mesuré le 28/12 en faisant tourner le vrai SDK, rapports interceptés avant leur départ) :
// quand une requête finit en erreur, le SDK joint au rapport la requête entière — l'en-tête « Authorization » (le
// jeton de connexion de la personne), les cookies, l'adresse avec ses paramètres et ses liens signés, la page
// d'origine, et le CORPS de la requête (donc un mot de passe, un code reçu par e-mail, un IBAN, un message privé…).
// Le nom de la transaction et notre propre fiche « details » (app.js) recopient aussi le chemin, liens signés compris.
//
// Ce fichier nettoie le rapport juste avant son départ. Il est branché dans utils/sentry.js (options `beforeSend`
// et `beforeSendTransaction` du SDK, crochets `createDsc` et `beforeEnvelope` pour ce qui voyage AUTOUR du
// rapport). Les règles sont celles du journal du serveur (utils/logRedact2312.js) : mêmes en-têtes, mêmes
// paramètres d'adresse, mêmes liens signés — une règle ajoutée là-bas vaut donc ici aussi.
//
// Ce qui est couvert : les rapports d'erreur et les transactions, seuls envois que le serveur fait aujourd'hui.
// Si on allume un jour les journaux Sentry (`enableLogs`), le profilage ou les étapes envoyées une à une, leur
// nettoyage est à ajouter ICI avant de les allumer : le test lit tout ce qui part et le montrerait.
//
// Ce qui part toujours : l'erreur (type, message, pile), la méthode, l'adresse masquée, les en-têtes sans secret
// (appareil, langue, version de l'app…), notre fiche « details », l'environnement.
// Ce qui ne part plus : la valeur des en-têtes secrets, les cookies, le corps de la requête, les secrets portés
// par une adresse (dans la requête, le nom de la transaction, les miettes, les fiches, les messages d'erreur).
//
// Dans une fiche libre (contexts, extra, tags, user, miettes, étapes), tout champ dont le NOM dit porter un secret
// est masqué, y compris « code » et « key » (règle des adresses : dans le doute, on masque). Un code d'erreur à
// suivre dans Sentry se range donc sous un autre nom (« errorCode », « reason »…). Même prudence pour le nom d'une
// route à lien signé : « /sitter-free/:token » part sous la forme « /sitter-free/[Redacted] » (nom stable, Sentry
// regroupe pareil).
//
// Règle de ce fichier : nettoyer un rapport ne fait JAMAIS échouer une requête. Tout est sous try/catch. Le rapport
// n'est modifié qu'une fois TOUT le nettoyage réussi ; s'il casse, le rapport part réduit au type de l'erreur et à
// sa pile (ni requête, ni miettes, ni fiches, ni texte libre) ; en tout dernier recours il ne part pas du tout,
// plutôt que de partir sale. Aucune expression ci-dessous ne peut s'emballer sur un texte très long.
// Test : tests/sentryScrub2812.test.js.

const {
  CENSOR, SECRET_REQUEST_HEADERS, SECRET_RESPONSE_HEADERS, URL_HEADERS, isSecretParam, maskUrl, maskQuery, maskError,
} = require('./logRedact2312');

// ───────────────────────────── noms ─────────────────────────────
// Les en-têtes que le serveur lit (liste du journal) …
const SECRET_HEADERS = new Set([...SECRET_REQUEST_HEADERS, ...SECRET_RESPONSE_HEADERS]);
// … et tout nom qui DIT porter un secret, même si le serveur ne le lit pas (en-tête d'un autre service, champ
// d'une fiche libre) : « x-csrf-token », « sessionId », « client_secret », « apiKey »…
const SECRET_NAME_LIKE = /auth|token|secret|signature|cookie|passw|session|credential|jwt|bearer|api[-_]?key|private[-_]?key/i;
// Un en-tête dont le nom finit par « key » est une clé d'accès (« x-admin-key », « x-functions-key »).
const KEY_HEADER = /(?:^|-)key$/;
// Les étapes d'une transaction rangent les en-têtes sous « http.request.header.<nom> » (tirets devenus « _ »).
const HEADER_ATTRIBUTE = /^http\.(?:request|response)\.header\.(.+)$/i;
// En-têtes et champs qui portent une ADRESSE : on y masque les paramètres secrets et les liens signés.
const URL_HEADER_SET = new Set([...URL_HEADERS, 'location', 'content-location']);
const URL_KEY = /url|uri|href|path|target|referr?er|query|route|location|link/i;
const QUERY_KEY = /query/i;
// Dans une fiche, les paramètres d'une adresse sont parfois rangés à part (« http.query ») : le chemin, qui dit
// si « t » ou « code » sont secrets, se lit alors chez un voisin.
const PATH_HINT_KEYS = ['http.target', 'url.path', 'http.url', 'url.full', 'url', 'http.route', 'path'];
// « Bearer <jeton> » recopié dans un texte (message d'erreur, ligne de console).
const BEARER_IN_TEXT = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{16,}/g;
const MAX_DEPTH = 8;

/** Cet en-tête porte-t-il un secret ? */
function isSecretHeader(name) {
  const lower = String(name).toLowerCase().replace(/_/g, '-');
  return SECRET_HEADERS.has(lower) || SECRET_NAME_LIKE.test(lower) || KEY_HEADER.test(lower);
}

/** Ce champ d'une fiche libre porte-t-il un secret, d'après son nom ? */
function isSecretName(name) {
  const n = String(name);
  const attribute = HEADER_ATTRIBUTE.exec(n);
  if (attribute) return isSecretHeader(attribute[1].split('.')[0]);
  const lower = n.toLowerCase();
  return SECRET_HEADERS.has(lower) || SECRET_NAME_LIKE.test(lower) || isSecretParam(lower, '');
}

// Vide, absent, vrai / faux : rien à cacher (et « passwordSet: true » reste lisible).
const isBlank = (value) => value === '' || value === null || value === undefined || typeof value === 'boolean';
const isPlainObject = (value) => Object.prototype.toString.call(value) === '[object Object]';
const pathOf = (url) => {
  const cut = url.indexOf('?');
  return cut === -1 ? url : url.slice(0, cut);
};

// ───────────────────────────── textes et adresses ─────────────────────────────
/** Un texte libre (message d'erreur, ligne de console) : formes de jeton, liens signés, « ?token=… », « Bearer … ». */
function maskText(text) {
  if (typeof text !== 'string' || text === '') return text;
  const card = maskError({ message: text }); // « Failed to decode param '…' » + jetons reconnus à leur forme
  return maskUrl(String(card.message)).replace(BEARER_IN_TEXT, `$1 ${CENSOR}`);
}

/** Les paramètres d'une adresse rangés seuls (« a=1&token=… », avec ou sans « ? » devant). `path` = le chemin appelé. */
function maskBareQuery(query, path) {
  if (typeof query !== 'string' || query === '') return query;
  const lead = query.charAt(0) === '?' ? '?' : '';
  const masked = maskUrl(`${pathOf(path)}?${lead ? query.slice(1) : query}`);
  const at = masked.indexOf('?');
  return at === -1 ? CENSOR : lead + masked.slice(at + 1);
}

/** Le chemin que décrit une fiche (« http.target », « url »…), pour lire ses paramètres rangés à part. */
function pathHint(card) {
  for (const key of PATH_HINT_KEYS) {
    const value = card[key];
    if (typeof value === 'string' && value !== '') return pathOf(value);
  }
  return '';
}

/**
 * Copie nettoyée d'une valeur libre (fiche, miette, attributs) : sous un nom secret tout devient « [Redacted] » ;
 * sous un nom d'adresse on masque l'adresse ; ailleurs on masque ce qu'un texte peut recopier. L'original n'est
 * jamais modifié (une miette sert à plusieurs rapports).
 */
function maskLoose(value, key, depth, path) {
  const named = key !== undefined;
  if (named && !isBlank(value) && isSecretName(key)) return CENSOR;
  if (typeof value === 'string') {
    if (!named || !URL_KEY.test(String(key))) return maskText(value);
    return QUERY_KEY.test(String(key)) ? maskBareQuery(value, path || '') : maskUrl(value);
  }
  if (value === null || typeof value !== 'object') return value;
  if (depth > MAX_DEPTH) return CENSOR;
  if (Array.isArray(value)) return value.map((item) => maskLoose(item, key, depth + 1, path));
  if (!isPlainObject(value)) return value; // date, tampon… : le SDK les a déjà mis à plat avant d'arriver ici
  const hint = pathHint(value);
  const out = {};
  for (const name of Object.keys(value)) {
    if (name === '__proto__') continue;
    out[name] = maskLoose(value[name], name, depth + 1, hint);
  }
  return out;
}

// ───────────────────────────── la requête jointe au rapport ─────────────────────────────
function maskHeaders(headers) {
  if (headers === null || headers === undefined) return headers;
  if (!isPlainObject(headers)) return CENSOR;
  const out = {};
  for (const name of Object.keys(headers)) {
    if (name === '__proto__') continue;
    const value = headers[name];
    if (isSecretHeader(name)) out[name] = isBlank(value) ? value : CENSOR;
    else if (URL_HEADER_SET.has(name.toLowerCase()) && typeof value === 'string') out[name] = maskUrl(value);
    else out[name] = maskLoose(value, undefined, 1, '');
  }
  return out;
}

/** Les cookies : on garde leurs noms (utile pour comprendre), jamais leurs valeurs. */
function maskCookies(cookies) {
  if (cookies === null || cookies === undefined) return cookies;
  if (!isPlainObject(cookies)) return CENSOR;
  const out = {};
  for (const name of Object.keys(cookies)) {
    if (name !== '__proto__') out[name] = CENSOR;
  }
  return out;
}

/** Les paramètres de l'adresse, tels que le SDK les range : texte « a=1&b=2 », objet, ou liste de paires. */
function maskQueryString(query, url) {
  if (typeof query === 'string') return maskBareQuery(query, url);
  if (Array.isArray(query)) {
    const path = pathOf(url);
    return query.map((pair) => {
      if (!Array.isArray(pair) || pair.length < 2) return maskLoose(pair, undefined, 1, path);
      const secret = !isBlank(pair[1]) && isSecretParam(String(pair[0]), path);
      return [pair[0], secret ? CENSOR : maskLoose(pair[1], undefined, 1, path), ...pair.slice(2).map(() => CENSOR)];
    });
  }
  if (query && typeof query === 'object') return maskQuery(query, url);
  return query;
}

function scrubRequest(request) {
  if (!request || typeof request !== 'object') return request;
  const out = { ...request };
  const url = typeof request.url === 'string' ? request.url : '';
  if (url) out.url = maskUrl(url);
  else if (!isBlank(request.url)) out.url = CENSOR;
  if (request.query_string !== undefined) out.query_string = maskQueryString(request.query_string, url);
  if (request.headers !== undefined) out.headers = maskHeaders(request.headers);
  if (request.cookies !== undefined) out.cookies = maskCookies(request.cookies);
  // Le corps : mot de passe, code, IBAN, message privé… Rien de tout cela n'a à sortir du serveur.
  if (!isBlank(request.data)) out.data = CENSOR;
  if (typeof request.fragment === 'string') out.fragment = maskText(request.fragment);
  if (request.env !== undefined) out.env = maskLoose(request.env, undefined, 0, '');
  return out;
}

// ───────────────────────────── le reste du rapport ─────────────────────────────
function scrubException(exception) {
  if (!exception || typeof exception !== 'object' || !Array.isArray(exception.values)) return exception;
  return {
    ...exception,
    values: exception.values.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const out = { ...item };
      if (typeof item.value === 'string') out.value = maskText(item.value);
      if (item.mechanism && typeof item.mechanism === 'object' && item.mechanism.data !== undefined) {
        out.mechanism = { ...item.mechanism, data: maskLoose(item.mechanism.data, undefined, 0, '') };
      }
      // Variables locales : seulement si l'option « includeLocalVariables » du SDK est allumée un jour.
      const frames = item.stacktrace && item.stacktrace.frames;
      if (Array.isArray(frames) && frames.some((frame) => frame && frame.vars !== undefined)) {
        out.stacktrace = {
          ...item.stacktrace,
          frames: frames.map((frame) => (frame && frame.vars !== undefined
            ? { ...frame, vars: maskLoose(frame.vars, undefined, 0, '') }
            : frame)),
        };
      }
      return out;
    }),
  };
}

/** Miettes (lignes de console, appels sortants) et étapes d'une transaction : même traitement. */
function scrubItems(items, textField) {
  if (items && !Array.isArray(items) && Array.isArray(items.values)) {
    return { ...items, values: scrubItems(items.values, textField) };
  }
  if (!Array.isArray(items)) return maskLoose(items, undefined, 0, '');
  return items.map((item) => {
    if (!item || typeof item !== 'object') return maskLoose(item, undefined, 1, '');
    const out = { ...item };
    if (item[textField] !== undefined) out[textField] = maskLoose(item[textField], undefined, 1, '');
    if (item.data !== undefined) out.data = maskLoose(item.data, undefined, 0, '');
    return out;
  });
}

// Ce qu'un rapport réduit garde : de quoi le reconnaître et le ranger, rien qui vienne de la requête.
const BARE_FIELDS = [
  'event_id', 'timestamp', 'start_timestamp', 'platform', 'level', 'type', 'environment', 'release', 'dist',
  'server_name', 'sdk',
];
const BARE_TRACE_FIELDS = ['trace_id', 'span_id', 'parent_span_id', 'op', 'status', 'origin'];
const BARE_FRAME_FIELDS = ['filename', 'function', 'module', 'lineno', 'colno', 'in_app'];
const pick = (source, fields) => {
  const out = {};
  for (const field of fields) {
    if (source[field] !== undefined) out[field] = source[field];
  }
  return out;
};

/** Dernier recours si le nettoyage casse : un rapport NEUF — type de l'erreur et pile, sans aucun texte libre. */
function bareEvent(event) {
  try {
    const out = pick(event, BARE_FIELDS);
    const values = event.exception && event.exception.values;
    if (Array.isArray(values)) {
      out.exception = {
        values: values.filter((item) => item && typeof item === 'object').map((item) => {
          const bare = { type: typeof item.type === 'string' ? item.type : 'Error', value: CENSOR };
          const frames = item.stacktrace && item.stacktrace.frames;
          if (Array.isArray(frames)) {
            bare.stacktrace = {
              frames: frames.filter((frame) => frame && typeof frame === 'object')
                .map((frame) => pick(frame, BARE_FRAME_FIELDS)),
            };
          }
          return bare;
        }),
      };
    }
    const trace = event.contexts && event.contexts.trace;
    if (trace && typeof trace === 'object') out.contexts = { trace: pick(trace, BARE_TRACE_FIELDS) };
    return out;
  } catch (_) {
    return null; // aucun rapport, plutôt qu'un rapport non nettoyé
  }
}

/**
 * Options `beforeSend` et `beforeSendTransaction` du SDK Sentry : reçoit le rapport prêt à partir et le rend nettoyé
 * (le même objet). Un rapport sans secret ressort identique.
 */
function scrubEvent(event) {
  if (!event || typeof event !== 'object') return event;
  try {
    const clean = {};
    if (event.request !== undefined) clean.request = scrubRequest(event.request);
    if (typeof event.transaction === 'string') clean.transaction = maskUrl(event.transaction);
    if (typeof event.message === 'string') clean.message = maskText(event.message);
    else if (event.message && typeof event.message === 'object') clean.message = maskLoose(event.message, undefined, 0, '');
    if (event.logentry !== undefined) clean.logentry = maskLoose(event.logentry, undefined, 0, '');
    if (event.exception !== undefined) clean.exception = scrubException(event.exception);
    if (event.breadcrumbs !== undefined) clean.breadcrumbs = scrubItems(event.breadcrumbs, 'message');
    if (event.spans !== undefined) clean.spans = scrubItems(event.spans, 'description');
    if (event.contexts !== undefined) clean.contexts = maskLoose(event.contexts, undefined, 0, '');
    if (event.extra !== undefined) clean.extra = maskLoose(event.extra, undefined, 0, '');
    if (event.tags !== undefined) clean.tags = maskLoose(event.tags, undefined, 0, '');
    if (event.user !== undefined) clean.user = maskLoose(event.user, undefined, 0, '');
    return Object.assign(event, clean);
  } catch (_) {
    return bareEvent(event);
  }
}

// ───────────────────────────── autour du rapport ─────────────────────────────
/**
 * La « fiche de suivi » d'une trace (crochet `createDsc` du SDK). Elle voyage à deux endroits que le nettoyage du
 * rapport ne voit pas : l'en-tête de chaque envoi à Sentry, et l'en-tête « baggage » que le SDK ajoute aux appels
 * SORTANTS du serveur (vers Airwallex, Google…). Elle peut porter le nom de la transaction, qui est tiré de
 * l'adresse appelée quand aucune route ne correspond (lien signé abîmé, adresse inconnue) : on le masque comme
 * partout ailleurs. Le reste de la fiche (trace, environnement, taux) ne change pas.
 */
function scrubDsc(dsc) {
  try {
    if (dsc && typeof dsc === 'object' && typeof dsc.transaction === 'string') {
      dsc.transaction = maskUrl(dsc.transaction);
    }
  } catch (_) {
    try { delete dsc.transaction; } catch (__) { /* fiche non modifiable : scrubEnvelope repasse derrière */ }
  }
}

/**
 * Dernier passage avant le réseau (crochet `beforeEnvelope` du SDK) : le nom de transaction de l'en-tête de
 * l'envoi est masqué lui aussi, même si la fiche de suivi a été créée ailleurs (trace continuée, fiche figée).
 */
function scrubEnvelope(envelope) {
  try {
    const header = Array.isArray(envelope) ? envelope[0] : null;
    const trace = header && typeof header === 'object' ? header.trace : null;
    if (trace && typeof trace === 'object' && typeof trace.transaction === 'string') {
      const masked = maskUrl(trace.transaction);
      if (masked !== trace.transaction) header.trace = { ...trace, transaction: masked };
    }
  } catch (_) { /* un crochet ne fait jamais échouer un envoi */ }
}

module.exports = {
  scrubEvent,
  scrubDsc,
  scrubEnvelope,
  scrubRequest,
  maskText,
  maskLoose,
  isSecretHeader,
  isSecretName,
};
