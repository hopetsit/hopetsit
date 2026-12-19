'use strict';

/**
 * 655 (06/12/2026, ordre de Daniel) — JOURNAL DE L'APP : réception, nettoyage, limite, lecture admin.
 * Contrat : ~/hopetsit-social/CONTRAT_JOURNAL_655.md.
 *
 * Réception (POST /api/v1/app-log, avec ou sans compte) — la route est publique, donc une cible :
 *   · corps ≤ 64 ko (ZOE 655, était 32 ko ; lu avant tout le reste, au-delà : rien n'est lu ni écrit), 20 événements au plus ;
 *   · 120 événements / heure par compte ET par adresse IP, compteurs EN MÉMOIRE ; l'IP n'est jamais écrite
 *     (seule son empreinte SHA-256 sert de clé au compteur) ; une requête refusée ne touche pas la base ;
 *   · chaque champ validé (type, longueur, liste de valeurs pour level / platform / role) ; un événement invalide
 *     est ignoré, les champs facultatifs invalides deviennent vides ;
 *   · message / detail / route / os nettoyés : e-mails, téléphones, jetons (JWT, « Bearer … », longues clés),
 *     identifiants Mongo (→ :id), adresses web (hôte seul : une adresse d'image signée ne sort jamais),
 *     coordonnées GPS à décimales ; « < » et « > » remplacés (rien d'exécutable ne peut atteindre l'admin) ;
 *   · réponse 204 TOUJOURS (l'app ne dépend jamais de ce journal). Interrupteur APP_LOG_655=off.
 */
const crypto = require('crypto');
const logger = require('../utils/logger');

// ZOE 655 : 32 ko ne suffisaient pas pour 20 événements au maximum permis (300 + 800 caractères, accents et
// émojis comptant 2 à 4 octets, échappements JSON) : un lot plein dépassait et était perdu EN ENTIER, sans trace.
// 64 ko couvrent ce pire cas ; le coût en base ne change pas (chaque champ est tronqué à l'écriture).
const MAX_BODY_BYTES = 64 * 1024;
const MAX_BODY = '64kb';
const MAX_EVENTS = 20;
const HOURLY_EVENTS = 120;
const LEVELS = ['error', 'warn'];
const PLATFORMS = ['ios', 'android', 'web'];
const ROLES = ['owner', 'sitter', 'walker'];

const enabled = () => String(process.env.APP_LOG_655 || '').trim().toLowerCase() !== 'off';

// ── Limite en mémoire : fenêtre fixe d'une heure, clés « u:<compte> » et « ip:<empreinte> » ──
const buckets = new Map();
const MAX_KEYS = 50000;
const hourWin = (now) => Math.floor(now / 3600000);
function remaining(key, now) {
  const b = buckets.get(key);
  if (!b || b.win !== hourWin(now)) return HOURLY_EVENTS;
  return Math.max(0, HOURLY_EVENTS - b.n);
}
function consume(key, n, now) {
  if (!key || n <= 0) return;
  const w = hourWin(now);
  const b = buckets.get(key);
  if (!b || b.win !== w) buckets.set(key, { win: w, n });
  else b.n += n;
  if (buckets.size > MAX_KEYS) {
    for (const [k, v] of buckets) if (v.win !== w) buckets.delete(k);
    // Encore trop (attaque par milliers d'adresses) : on garde les compteurs les plus chargés.
    if (buckets.size > MAX_KEYS) {
      const keep = [...buckets.entries()].sort((a, b2) => b2[1].n - a[1].n).slice(0, MAX_KEYS / 2);
      buckets.clear();
      for (const [k, v] of keep) buckets.set(k, v);
    }
  }
}
const ipKey = (ip) => `ip:${crypto.createHash('sha256').update(`applog655|${String(ip || '')}`).digest('hex').slice(0, 20)}`;

// ZOE 655 — PLAFOND GLOBAL. La limite par IP ne suffit pas : derrière beaucoup d'adresses (réseau de machines,
// ou en-tête X-Forwarded-For si le proxy ne l'écrase pas), 120 événements × N adresses / heure remplissaient la base
// sans fin (~3,5 ko au plus par événement, gardé 30 jours). Plafond pour tout le serveur : 600 / heure et 3 000 / jour
// (réglables par APP_LOG_655_GLOBAL_HOURLY / _DAILY). Pire cas : ~3 000 × 3,5 ko × 30 j ≈ 315 Mo, jamais au-delà.
// Atteint : rien n'est écrit, une ligne d'alerte part dans les journaux (une fois par heure) et l'admin l'affiche.
const envInt = (k, d) => { const n = parseInt(process.env[k], 10); return Number.isInteger(n) && n >= 0 ? n : d; };
const globalHourly = () => envInt('APP_LOG_655_GLOBAL_HOURLY', 600);
const globalDaily = () => envInt('APP_LOG_655_GLOBAL_DAILY', 3000);
const g = { hw: -1, hn: 0, dw: -1, dn: 0, capAt: null, warnedWin: -1 };
const dayWin = (now) => Math.floor(now / 86400000);
function globalRemaining(now) {
  const h = g.hw === hourWin(now) ? g.hn : 0;
  const d = g.dw === dayWin(now) ? g.dn : 0;
  return Math.max(0, Math.min(globalHourly() - h, globalDaily() - d));
}
function globalConsume(n, now) {
  if (g.hw !== hourWin(now)) { g.hw = hourWin(now); g.hn = 0; }
  if (g.dw !== dayWin(now)) { g.dw = dayWin(now); g.dn = 0; }
  g.hn += n; g.dn += n;
}
function noteGlobalCap(now) {
  g.capAt = new Date(now);
  if (g.warnedWin !== hourWin(now)) {
    g.warnedWin = hourWin(now);
    logger.warn('[appLog655] plafond global atteint : journal de l\'app saturé (attaque ou panne en série), rien n\'est écrit jusqu\'à l\'heure suivante');
  }
}
const resetLimits = () => { buckets.clear(); g.hw = -1; g.hn = 0; g.dw = -1; g.dn = 0; g.capAt = null; g.warnedWin = -1; }; // tests

// ── Nettoyage du texte ──
const RX = {
  ctrl: /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]/g,
  // ZOE 655 : caractères invisibles et de sens d'écriture (RTL) : un texte qui se lit autrement à l'écran de l'admin.
  invisible: /[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g,
  // ZOE 655 : IBAN (FR76 3000 6000 …, avec ou sans espaces) — passait tel quel.
  iban: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]){11,30}\b/g,
  jwt: /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g,
  bearer: /\b(bearer|basic)(\s*[:=]?\s+)[A-Za-z0-9._~+/=-]{6,}/gi,
  keyval: /\b(token|access_token|refresh_token|password|passwd|pwd|secret|api_?key|signature|sig)(["']?\s*[:=]\s*["']?)[^\s"'&,;]{3,}/gi,
  url: /\b(?:https?|wss?|ftp):\/\/([A-Za-z0-9.-]+)(?::\d+)?[^\s"'‹›<>)\]]*/gi,
  www: /\bwww\.[A-Za-z0-9.-]+\.[A-Za-z]{2,}[^\s"'‹›<>)\]]*/gi,
  email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g,
  mongo: /\b[0-9a-fA-F]{24}\b/g,
  longTok: /\b[A-Za-z0-9_-]{32,}\b/g,
  gps: /(?<![\d.])-?\d{1,3}\.\d{4,}(?![\d.])/g,
  phone: /(?<![\w+(])(?:\+|\()?\d[\d ().-]{7,}\d(?!\w)/g,
  // ZOE 655 : toute suite de 9 chiffres ou plus collée à des lettres (« user0612345678 », « FR76300… » sans IBAN valide).
  digits: /\d{9,}/g,
};
/**
 * 657 (07/12/2026) — une CLÉ DE TEXTE de l'app (« auth_apple_signin_failed_generic », 32 caractères) était prise pour
 * un jeton et remplacée par « [jeton] » : le journal ne disait plus quel message l'utilisateur avait vu.
 * Clé de texte = mots en minuscules séparés par des tirets bas. Garde-fous pour qu'un vrai secret ne passe pas :
 * aucune majuscule (donc ni base64 ni JWT), au moins un tiret bas, chaque mot ≤ 20 caractères, 4 chiffres au plus en
 * tout (« sk_live_<32 caractères> », un haché hexadécimal, un identifiant à tirets ou une clé d'API restent masqués).
 * Les mots peuvent aussi être reliés par un tiret : la cause d'un échec de connexion reprend le code de Firebase
 * (« firebase_account-exists-with-different-credential », 49 caractères) — complément de BOB du 07/12.
 * Coupe-circuit : APP_LOG_TEXT_KEYS_657=off (tout mot de 32 caractères ou plus redevient « [jeton] »).
 */
const TEXT_KEY_657 = /^[a-z]+(?:[_-][a-z0-9]+)+$/;
function isTextKey657(m) {
  if (String(process.env.APP_LOG_TEXT_KEYS_657 || '').toLowerCase() === 'off') return false;
  if (typeof m !== 'string' || m.length > 80 || !m.includes('_') || !TEXT_KEY_657.test(m)) return false;
  if ((m.match(/\d/g) || []).length > 4) return false;
  return m.split(/[_-]/).every((seg) => seg.length <= 20);
}
function scrub(input, max) {
  if (typeof input !== 'string' && typeof input !== 'number') return '';
  let s = String(input).slice(0, max * 4); // borne le travail des expressions
  s = s.replace(RX.ctrl, ' ').replace(RX.invisible, '');
  s = s.replace(/</g, '‹').replace(/>/g, '›'); // jamais de balise : l'admin n'affiche que du texte
  s = s.replace(RX.jwt, '[jeton]');
  s = s.replace(RX.bearer, (m, w, sep) => `${w}${sep}[jeton]`);
  s = s.replace(RX.keyval, (m, k, sep) => `${k}${sep}[masqué]`);
  s = s.replace(RX.url, (m, host) => `${m.split('//')[0]}//${String(host).toLowerCase()}/…`);
  s = s.replace(RX.www, (m) => `${m.split('/')[0].toLowerCase()}/…`);
  s = s.replace(RX.email, '[e-mail]');
  s = s.replace(RX.iban, '[iban]');
  s = s.replace(RX.mongo, ':id');
  s = s.replace(RX.longTok, (m) => (isTextKey657(m) ? m : '[jeton]'));
  s = s.replace(RX.gps, '[gps]');
  s = s.replace(RX.phone, (m) => {
    const digits = (m.match(/\d/g) || []).length;
    if (digits < 9) return m;
    if (/^\d{4}-\d{2}-\d{2}/.test(m) && digits <= 17) return m; // date ISO, pas un numéro
    // ZOE 655 : au-delà de 15 chiffres (carte bancaire « 4242 4242 4242 4242 », IBAN sans lettres) : masqué aussi.
    return digits > 15 ? '[numéro]' : '[tél]';
  });
  s = s.replace(RX.digits, '[numéro]');
  s = s.replace(/\s{3,}/g, '  ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
/** Chemin d'API gabarit : sans requête, sans identifiant, caractères sûrs, ≤ 120. */
function cleanRoute(input) {
  if (typeof input !== 'string') return '';
  let r = input.slice(0, 400).split(/[?#]/)[0].trim();
  // ZOE 655 : une adresse complète garde son chemin (« https://hote/api/v1/a/b » → « /a/b »), l'hôte part.
  r = r.replace(/^(?:https?|wss?):\/\/[^/]*/i, '').replace(/^\/?api\/v\d+/i, '');
  if (!r.startsWith('/')) r = `/${r}`;
  r = r.split('/').map((raw) => {
    if (!raw) return raw;
    let seg = raw;
    try { seg = decodeURIComponent(raw); } catch (_) { /* « %E0 » isolé : on garde le brut */ }
    if (/@/.test(seg)) return ':token';
    if (/^eyJ/.test(seg)) return ':token';
    seg = seg.replace(/[^A-Za-z0-9_:.-]/g, '');
    if (!seg) return seg;
    // ZOE 655 : identifiants, numéros (« +33612345678 », « 06.12.34.56.78 »), coordonnées (« 48.8566,2.3522 »),
    // jetons à points : passaient au journal (vérifié). Un segment d'API est un mot, pas une valeur.
    if (/^[0-9a-fA-F]{16,}$/.test(seg) && /\d/.test(seg)) return ':id';
    if (!/[A-Za-z]/.test(seg) && /\d/.test(seg)) return ':n';
    if (/\d{5,}/.test(seg)) return ':n';
    if ((seg.match(/\./g) || []).length >= 2 && seg.length >= 16) return ':token';
    if (seg.length >= 40) return ':token';
    if (seg.length >= 24 && /\d/.test(seg) && /[A-Za-z]/.test(seg) && !/^[a-z]+(?:-[a-z0-9]+)+$/.test(seg)) return ':token';
    return seg;
  }).join('/');
  r = r.replace(/\/{2,}/g, '/');
  return r.length > 120 ? r.slice(0, 120) : (r === '/' ? '' : r);
}

/** ZOE 655 : un code ou un nom d'écran n'est jamais un numéro ni un identifiant (« 0612345678 », id Mongo). */
const looksLikeValue = (v) => {
  if (/\d{5,}/.test(v)) return true;
  if ((v.match(/\d/g) || []).length >= 7) return true; // « 06.12.34.56.78 », « 415.555.2671 »
  if (scrub(v, 80) !== v) return true; // tout ce que le nettoyage masquerait (téléphone, jeton, e-mail…)
  const hex = v.match(/[0-9a-fA-F]{12,}/);
  return !!(hex && /\d/.test(hex[0]));
};
const intIn = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
const strMatch = (v, rx, max) => (typeof v === 'string' && v.length <= max && rx.test(v) ? v : '');

/** Un événement validé, ou null (ignoré). */
function cleanEvent(raw, now = new Date()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!LEVELS.includes(raw.level)) return null;
  if (!PLATFORMS.includes(raw.platform)) return null;
  if (typeof raw.code !== 'string' || !/^[A-Za-z0-9_.-]{1,40}$/.test(raw.code)) return null;
  const code = looksLikeValue(raw.code) ? 'CODE_MASQUE' : raw.code.toUpperCase();
  let screen = strMatch(raw.screen, /^[A-Za-z0-9_.:-]{1,60}$/, 60).toLowerCase();
  if (screen && looksLikeValue(screen)) screen = '';
  let at = null;
  if (typeof raw.at === 'string' && raw.at.length <= 40) {
    const t = Date.parse(raw.at);
    if (Number.isFinite(t) && t > now.getTime() - 7 * 86400000 && t < now.getTime() + 86400000) at = new Date(t);
  }
  return {
    level: raw.level,
    code,
    screen,
    message: scrub(raw.message, 300),
    detail: scrub(raw.detail, 800),
    route: cleanRoute(raw.route),
    status: intIn(raw.status, 0, 599),
    build: intIn(raw.build, 0, 100000),
    // ZOE 655 : « 23.1.619 », « 23.1.619+655 » — plus « +33612345678 » ni « 33612345678 » (vérifié : passaient).
    version: ((v) => (/\d{5,}/.test(v) || scrub(v, 40) !== v ? '' : v))(strMatch(raw.version, /^\d{1,4}(?:\.\d{1,4}){0,3}(?:[+-][0-9A-Za-z.]{1,12})?$/, 30)),
    platform: raw.platform,
    os: scrub(raw.os, 40),
    locale: strMatch(raw.locale, /^[a-z]{2}(?:[-_][A-Za-z]{2})?$/, 5),
    role: ROLES.includes(raw.role) ? raw.role : null,
    at,
    // 657 — cause courte d'un échec, envoyée par l'app 657 (« apple_1001 », « server_401 », « empty_token »…).
    // Facultative : absente des apps 654-656 → champ non écrit. Nettoyée comme le reste, 80 caractères au plus.
    cause: scrub(raw.cause, 80) || undefined,
  };
}

/**
 * 657 (07/12/2026) — partie STABLE du message d'un bandeau d'erreur : ses clés de texte (« posts_load_failed »),
 * dans l'ordre, sans doublon, 120 caractères au plus. Le message est déjà nettoyé (cleanEvent) : aucune donnée
 * personnelle ne peut s'y trouver, et un texte libre (sans clé) ne donne rien → l'empreinte reste celle d'avant.
 */
function messageKey657(message) {
  if (typeof message !== 'string' || !message) return '';
  const keys = [];
  for (const m of message.match(/[a-z][a-z0-9]*(?:_[a-z0-9]+)+/g) || []) {
    if (m.length <= 80 && !keys.includes(m)) keys.push(m);
    if (keys.length >= 4) break;
  }
  return keys.join('+').slice(0, 120);
}
/**
 * Empreinte = code | écran | route | statut | build | plate-forme.
 * 657 — pour ERROR_SHOWN (bandeau d'erreur, sans route) on ajoute les clés de texte du message : avant, tous les
 * bandeaux d'un écran tombaient sur UNE ligne, et « Traité » redevenait « à traiter » dès qu'un autre bandeau du même
 * écran apparaissait. Les lignes écrites avant ce changement gardent leur empreinte et restent lisibles ; un bandeau
 * dont le message n'a aucune clé garde l'ancienne empreinte. Coupe-circuit : APP_LOG_FP_MESSAGE_657=off.
 */
function fingerprintOf(e) {
  const parts = [e.code, e.screen, e.route, e.status == null ? '' : e.status, e.build == null ? '' : e.build, e.platform];
  const mk = lineKey657(e);
  if (mk) parts.push(mk);
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 16);
}
/**
 * Ce qui, en plus du code et de l'écran, sépare deux lignes du journal ('' : rien, empreinte de la 656) :
 *  - ERROR_SHOWN : les clés de texte du message ;
 *  - SIGNIN_APPLE_FAILED / SIGNIN_GOOGLE_FAILED (app 657, complément de BOB du 07/12) : la CAUSE (`cause`, sinon le
 *    message qui la répète) — une ligne par cause, « serveur en erreur » ne se mélange pas avec « fenêtre fermée ».
 */
function lineKey657(e) {
  if (!e || String(process.env.APP_LOG_FP_MESSAGE_657 || '').toLowerCase() === 'off') return '';
  const code = String(e.code || '').toUpperCase();
  if (code === 'ERROR_SHOWN') return messageKey657(e.message);
  if (SIGNIN_CODE_657.test(code)) return signinCause657(e);
  return '';
}

// ── 657 (complément de BOB, 07/12) — échec de connexion Apple / Google : la cause, rangée par famille ──
const SIGNIN_CODE_657 = /^SIGNIN_(APPLE|GOOGLE)_FAILED$/;
/** Cause d'un échec de connexion, telle que l'app l'envoie (« apple_auth_canceled », « server_401 »…), ou ''. */
function signinCause657(r) {
  if (!r || !SIGNIN_CODE_657.test(String(r.code || '').toUpperCase())) return '';
  for (const src of [r.cause, r.message, r.detail]) {
    const m = /[A-Za-z][A-Za-z0-9]*(?:[_-][A-Za-z0-9]+)+/.exec(String(src || ''));
    if (m && m[0].length <= 80) return m[0];
  }
  return '';
}
/**
 * Famille d'une cause (fonction pure) :
 *  - 'network'    : pas de réponse ou pas de réseau (`api_timeout`, `api_no_network`, et les deux codes « réseau »
 *                   des fournisseurs : `firebase_network-request-failed`, `google_auth_network_error`) ;
 *  - 'cancel'     : la personne a fermé la fenêtre, ou l'appareil n'a pas de compte Apple. Apple
 *                   (ASAuthorizationError) : canceled = 1001 ; unknown = 1000 est ce que renvoie un appareil sans
 *                   identifiant Apple connecté. Google : `google_no_account`, `google_auth_sign_in_canceled`.
 *                   notHandled (1003), notInteractive (1005), failed (1004), invalidResponse (1002) ne sont PAS une
 *                   annulation : la demande n'a pas pu être traitée → 'provider' ;
 *  - 'server'     : notre serveur a répondu une erreur ou n'a pas donné de jeton (`server_<statut>`, `server_no_token`) ;
 *  - 'empty_token': Apple / Google / Firebase n'a renvoyé aucune preuve d'identité (`*_token_empty`) ;
 *  - 'provider'   : autre erreur d'Apple, de Google ou de Firebase (`apple_auth_*`, `google_auth_*`, `firebase_*`) ;
 *  - 'app'        : `api_error` et toute cause inconnue.
 */
function signinFamily657(cause) {
  const c = String(cause || '').trim();
  const l = c.toLowerCase();
  if (!l) return 'app';
  if (l === 'api_timeout' || l === 'api_no_network' || l === 'firebase_network-request-failed' || l === 'google_auth_network_error') return 'network';
  if (l === 'google_no_account') return 'cancel';
  if (/^apple_auth_(cancell?ed|unknown|1000|1001)$/.test(l)) return 'cancel';
  if (/^google_auth_(sign_in_)?cancell?ed$/.test(l)) return 'cancel';
  if (/_token_empty$/.test(l)) return 'empty_token';
  if (/^server_/.test(l)) return 'server';
  if (/^(apple_auth|google_auth|firebase)_/.test(l)) return 'provider';
  return 'app';
}

/**
 * Budget restant pour cette requête (sans rien lire du corps) : 0 → la requête est refusée sans parser ni écrire.
 */
function budgetFor({ ip, userId }, now = Date.now()) {
  const a = remaining(ipKey(ip), now);
  const b = userId ? remaining(`u:${userId}`, now) : HOURLY_EVENTS;
  const c = globalRemaining(now);
  if (c <= 0 && a > 0 && b > 0) noteGlobalCap(now);
  return Math.min(a, b, c);
}

/**
 * Traite un corps déjà lu (Buffer / chaîne, ≤ 64 ko). Ne lance jamais d'erreur.
 * @returns {Promise<{accepted:number, rejected:number, reason?:string}>}
 */
async function ingest({ body, ip, user }, deps = {}) {
  const now = deps.now instanceof Date ? deps.now : new Date();
  try {
    if (!enabled()) return { accepted: 0, rejected: 0, reason: 'off' };
    let parsed = body;
    if (Buffer.isBuffer(body)) body = body.toString('utf8');
    if (typeof body === 'string') {
      try { parsed = JSON.parse(body); } catch (_) { return { accepted: 0, rejected: 0, reason: 'json' }; }
    }
    const list = parsed && typeof parsed === 'object' && Array.isArray(parsed.events) ? parsed.events : null;
    if (!list) return { accepted: 0, rejected: 0, reason: 'shape' };
    const capped = list.slice(0, MAX_EVENTS);
    const userId = user && typeof user.id === 'string' && /^[0-9a-fA-F]{24}$/.test(user.id) ? user.id : '';
    const userRole = userId && ROLES.concat('admin').includes(user.role) ? user.role : '';
    const budget = budgetFor({ ip, userId }, now.getTime());
    const clean = capped.map((r) => cleanEvent(r, now)).filter(Boolean).slice(0, budget);
    const rejected = list.length - clean.length;
    if (!clean.length) return { accepted: 0, rejected, reason: budget <= 0 ? 'limit' : 'invalid' };
    consume(ipKey(ip), clean.length, now.getTime());
    globalConsume(clean.length, now.getTime());
    if (userId) consume(`u:${userId}`, clean.length, now.getTime());
    let who = userId ? `u:${userId}` : '';
    if (!who && typeof parsed.device === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(parsed.device)) {
      who = `d:${crypto.createHash('sha256').update(`applog655d|${parsed.device}`).digest('hex').slice(0, 16)}`;
    }
    const blocked1912 = !userId && wasBlocked1912(ip, now.getTime());
    const docs = clean.map((e) => ({ ...e, fp: fingerprintOf(e), who, userId, userRole, createdAt: now, ...(blocked1912 ? { blocked1912 } : {}) }));
    const { AppLog655, AppLogFp655 } = require('../models/AppLog655');
    await AppLog655.insertMany(docs, { ordered: false });
    const byFp = new Map();
    for (const d of docs) if (!byFp.has(d.fp)) byFp.set(d.fp, d);
    await AppLogFp655.bulkWrite([...byFp.values()].map((d) => ({
      updateOne: {
        filter: { fp: d.fp },
        update: {
          $setOnInsert: { fp: d.fp, code: d.code, screen: d.screen, route: d.route, status: d.status, build: d.build, platform: d.platform, firstSeenAt: now,
            // 657 — clés de texte du bandeau (ERROR_SHOWN) ou cause de l'échec de connexion (SIGNIN_*) : dit de quoi
            // cette ligne est faite.
            messageKey: lineKey657(d) },
          $set: { lastSeenAt: now },
        },
        upsert: true,
      },
    })), { ordered: false });
    return { accepted: docs.length, rejected };
  } catch (e) {
    logger.warn(`[appLog655] écriture impossible : ${e && e.message ? e.message : e}`);
    return { accepted: 0, rejected: 0, reason: 'error' };
  }
}

// ── Lecture admin ──
function parisDayStart(now = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  const wallAsUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  const offset = wallAsUtc - Math.floor(now.getTime() / 60000) * 60000; // décalage de Paris (1 h ou 2 h)
  // ZOE 655 : le jour du changement d'heure, le décalage de minuit n'est pas celui de maintenant (vérifié : minuit
  // trouvé à 23 h la veille le 29/03). On corrige avec le décalage réel à minuit.
  let t = Date.UTC(+p.year, +p.month - 1, +p.day) - offset;
  const q = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  const wallMidnight = Date.UTC(+q.year, +q.month - 1, +q.day, +q.hour, +q.minute);
  t -= wallMidnight - Date.UTC(+p.year, +p.month - 1, +p.day);
  return new Date(t);
}

async function aggregate(since, filters = {}) {
  const { AppLog655 } = require('../models/AppLog655');
  const match = { createdAt: { $gte: since } }; // index TTL sur createdAt : seule la fenêtre est lue
  if (filters.build != null) match.build = filters.build;
  if (filters.platform) match.platform = filters.platform;
  if (filters.screen) match.screen = filters.screen;
  const rows = await AppLog655.aggregate([
    { $match: match },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: { fp: '$fp', day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Europe/Paris' } } },
        n: { $sum: 1 },
        who: { $addToSet: '$who' },
        first: { $min: '$createdAt' },
        last: { $max: '$createdAt' },
        builds: { $addToSet: '$build' },
        platforms: { $addToSet: '$platform' },
        level: { $last: '$level' },
        code: { $last: '$code' },
        screen: { $last: '$screen' },
        route: { $last: '$route' },
        status: { $last: '$status' },
        message: { $last: '$message' },
        detail: { $last: '$detail' },
        version: { $last: '$version' },
        cause: { $last: '$cause' },
      },
    },
    { $sort: { '_id.day': 1 } },
    {
      $group: {
        _id: '$_id.fp',
        count: { $sum: '$n' },
        whoSets: { $push: '$who' },
        first: { $min: '$first' },
        last: { $max: '$last' },
        builds: { $push: '$builds' },
        platforms: { $push: '$platforms' },
        byDay: { $push: { day: '$_id.day', count: '$n' } },
        level: { $last: '$level' },
        code: { $last: '$code' },
        screen: { $last: '$screen' },
        route: { $last: '$route' },
        status: { $last: '$status' },
        message: { $last: '$message' },
        detail: { $last: '$detail' },
        version: { $last: '$version' },
        cause: { $last: '$cause' },
      },
    },
    { $limit: 2000 },
  ]).allowDiskUse(true);
  return rows.map((r) => {
    const who = new Set([].concat(...r.whoSets));
    const anonymous = who.has('');
    who.delete('');
    const row = {
      fingerprint: r._id,
      level: r.level,
      code: r.code,
      screen: r.screen,
      route: r.route,
      status: r.status,
      count: r.count,
      accounts: who.size,
      userAccounts: [...who].filter((w) => w.startsWith('u:')).length, // 0812 — vrais comptes (sans les téléphones anonymes)
      anonymousEvents: anonymous,
      firstAt: r.first,
      lastAt: r.last,
      builds: [...new Set([].concat(...r.builds))].filter((b) => b != null).sort((a, b) => b - a),
      platforms: [...new Set([].concat(...r.platforms))].sort(),
      version: r.version,
      message: r.message,
      detail: r.detail,
      cause: r.cause || '', // 657 — cause de la dernière occurrence ('' : app ≤ 656 ou non renseignée)
      byDay: r.byDay,
    };
    // ZOE 06/12 — gardé hors JSON (non énumérable) : sert à compter les comptes distincts entre plusieurs lignes.
    Object.defineProperty(row, 'whoSet0612', { value: who, enumerable: false });
    return row;
  });
}

/**
 * 06/12 — nature d'une erreur, pour ne pas demander à Daniel de « traiter » ce qui n'est pas un défaut :
 *  - 'network'  : connexion coupée ou pas de réponse en 30 s. Le plus souvent le téléphone, MAIS l'app ne sait pas faire
 *                 la différence avec un serveur lent ou arrêté (TIMEOUT = 30 s sans réponse ; NO_NETWORK = aussi
 *                 « connexion refusée » et échec TLS). ZOE 06/12 : seuil ramené de 5 à 3 comptes en 24 h AU MÊME ENDROIT
 *                 (même seuil qu'un défaut — 5 comptes sur la même route + écran + build n'arrive jamais avec notre
 *                 trafic, une route lente serait restée cachée). Seul « nouveau aujourd'hui » ne compte plus.
 *                 `networkAccounts24h` (comptes distincts touchés, toutes routes) est renvoyé pour voir une panne.
 *  - 'expected' : étape normale du parcours (nouveau compte Google : le serveur demande de choisir un profil) ;
 *  - 'bug'      : tout le reste.
 * Coupe-circuit : APP_LOG_KIND_0612=off (tout redevient 'bug').
 */
/** 0612b — erreur de saisie (mauvais mot de passe) : à traiter à partir de ce nombre de comptes / téléphones en 24 h. */
const USER_ERROR_ACCOUNTS_0612 = 10;
/** 0712 — refus connus : code d'inscription redemandé trop vite / trop souvent, prestataire sans aucun tarif. */
const KNOWN_REFUSALS_0712 = /\((RESEND_TOO_SOON|TOO_MANY|NO_RATE)\)/;
/**
 * ZOE 0712 — la liste fermée ne suffit pas : le MÊME code sort ailleurs pour autre chose. `TOO_MANY` est aussi le refus
 * de `POST /ad-leads/site` (un propriétaire qui ne peut plus PUBLIER sa demande depuis l'app) : celui-là reste un défaut.
 * Donc code + statut + route : RESEND_TOO_SOON en 429 (toujours un renvoi de code), TOO_MANY seulement sur
 * /auth/email-first/send|social, NO_RATE seulement en 400 sur /applications.
 */
function knownRefusal0712(r) {
  if (!r) return false;
  const code = String(r.code || '').toUpperCase();
  const route = String(r.route || '');
  const msg = String(r.message || '');
  if (code === 'API_429' && /\(RESEND_TOO_SOON\)/.test(msg)) return true;
  if (code === 'API_429' && /^\/auth\/email-first\/(send|social)$/.test(route) && /\(TOO_MANY\)/.test(msg)) return true;
  if (code === 'API_400' && route === '/applications' && /\(NO_RATE\)/.test(msg)) return true;
  return false;
}
/** 0712 — téléchargement d'un fichier (photo de la carte…) : aucune route du serveur en cause, seuil plus haut. */
const NETWORK_NO_ROUTE_ACCOUNTS_0712 = 10;
/**
 * ZOE 0712 — « sans route » ne veut PAS dire « fichier » : `api.get(...).timeout(8 s)` (dates620, services620,
 * from_rate620, supply_city600, my_link607…) lève un TimeoutException SANS route alors que c'est bien le serveur
 * qui ne répond pas. Le seuil haut ne vaut donc que pour l'écran PawMap (photos de profil et fond de carte, tiers) ;
 * les appels au serveur de la carte passent par ApiClient et portent leur route. Partout ailleurs : 3, comme avant.
 */
/**
 * 0712b (BOB) — une vraie panne du serveur touche plusieurs comptes EN MÊME TEMPS. Trois téléphones qui perdent chacun
 * leur connexion à des heures différentes de la journée (réveil de l'app, métro…) ne sont pas une panne.
 * Renvoie le plus grand nombre de comptes distincts vus dans une même fenêtre glissante.
 */
const NETWORK_BURST_MS_0712 = 30 * 60 * 1000;
const NETWORK_ANYWAY_ACCOUNTS_0712 = 10;
/** ZOE 0712b — fenêtre « ensemble, toutes routes confondues » (panne courte du serveur) et voisinage « tout le téléphone ». */
const NETWORK_TOGETHER_MS_0712 = 15 * 60 * 1000;
const NETWORK_NEAR_MS_0712 = 5 * 60 * 1000;
const NETWORK_SCAN_LIMIT_0712 = 5000; // plafond global du journal : 3 000 lignes par jour
/**
 * ZOE 0712b — heure d'une occurrence = heure du TÉLÉPHONE (`at`), pas celle de la réception (`createdAt`). Un téléphone
 * coupé envoie son journal quand la connexion revient : mesuré en production le 07/12, médiane 80 s, jusqu'à 8 h 28 de
 * retard. Après une panne du serveur, chaque téléphone envoie à une heure différente : à l'heure de réception la panne
 * aurait l'air « étalée ». On ne garde `at` que s'il est plausible (pas après la réception, pas plus de 7 jours avant).
 */
function occTime0712(x) {
  if (x && Number.isFinite(x.t)) return x.t;
  const c = x && x.createdAt != null ? new Date(x.createdAt).getTime() : NaN;
  const a = x && x.at != null ? new Date(x.at).getTime() : NaN;
  if (Number.isFinite(a) && (!Number.isFinite(c) || (a <= c + 5 * 60000 && a >= c - 7 * 86400000))) return a;
  return c;
}
/** Fenêtre glissante qui contient le plus de comptes distincts : { n, from, to, whos }. */
function burstWindow0712(list, windowMs = NETWORK_BURST_MS_0712) {
  const rows = (Array.isArray(list) ? list : [])
    .map((x) => ({ t: occTime0712(x), who: String((x && x.who) || '') }))
    .filter((x) => Number.isFinite(x.t) && x.who)
    .sort((a, b) => a.t - b.t);
  let best = { n: 0, from: null, to: null, whos: new Set() };
  for (let i = 0; i < rows.length; i += 1) {
    const seen = new Set();
    let to = rows[i].t;
    for (let j = i; j < rows.length && rows[j].t - rows[i].t <= windowMs; j += 1) { seen.add(rows[j].who); to = rows[j].t; }
    if (seen.size > best.n) best = { n: seen.size, from: rows[i].t, to, whos: seen };
  }
  return best;
}
function maxBurst0712(list, windowMs = NETWORK_BURST_MS_0712) {
  return burstWindow0712(list, windowMs).n;
}
/**
 * ZOE 0712b — verdict sur les erreurs « connexion » des 24 h (fonction pure, testée). `docs` = occurrences
 * { fp, who, at, createdAt, code, screen, route, message }.
 *  - perFp.get(fp).burst : comptes distincts dans la même demi-heure sur CETTE ligne ;
 *  - perFp.get(fp).alone : comptes qui ont attendu CETTE route sans réponse (délai dépassé) alors qu'aucune autre route
 *    de leur téléphone n'échouait dans les 5 minutes → le téléphone marchait, c'est la route qui est lente. Sans ce
 *    compteur, une route trop lente pour 3 comptes à des heures différentes serait rangée « téléphones » ;
 *  - together : plus grand nombre de comptes sans réponse du SERVEUR dans le même quart d'heure, toutes routes et tous
 *    builds confondus (une ligne = route + écran + build + plate-forme : avec peu d'utilisateurs connectés, une panne
 *    de quelques minutes ne met jamais 3 comptes sur la même ligne).
 */
const SENDING_MS_1512 = 10 * 1000;
const SENDING_ROUTES_1512 = 3;
/**
 * 15/12/2026 (BOB, « Réservations » à tort « à traiter ») — l'app regroupe les échecs répétés d'une même page en UN
 * événement (« ×5 ») daté de son premier échec : son heure s'éloigne de celle des autres pages, et la page semblait
 * tombée seule. Dans le MÊME envoi, au moins 3 autres routes du même téléphone sans réponse = le téléphone était coupé.
 */
function sameSendingCut1512(o, mine) {
  if (!Number.isFinite(o.got)) return false;
  const routes = new Set();
  for (const x of mine) if (x.route !== o.route && Math.abs(x.got - o.got) <= SENDING_MS_1512) routes.add(x.route);
  return routes.size >= SENDING_ROUTES_1512;
}
function networkVerdict0712(docs) {
  const list = (Array.isArray(docs) ? docs : [])
    .filter((d) => d && d.who && kindOf0612(d) === 'network')
    .map((d) => ({
      fp: d.fp,
      who: String(d.who),
      t: occTime0712(d),
      got: d.createdAt != null ? new Date(d.createdAt).getTime() : NaN, // réception : un envoi = un même instant
      route: String(d.route || ''),
      slow: String(d.code || '').toUpperCase() === 'TIMEOUT' || /timeout/i.test(String(d.message || '')),
      server: networkThreshold0712(d) === 3,
    }))
    .filter((d) => Number.isFinite(d.t));
  const byWho = new Map(); const byFp = new Map();
  for (const o of list) {
    if (!byWho.has(o.who)) byWho.set(o.who, []);
    byWho.get(o.who).push(o);
    if (!byFp.has(o.fp)) byFp.set(o.fp, []);
    byFp.get(o.fp).push(o);
  }
  const perFp = new Map();
  for (const [fp, l] of byFp) {
    const alone = new Set();
    for (const o of l) {
      if (!o.slow || alone.has(o.who)) continue;
      const mine = byWho.get(o.who);
      if (mine.some((x) => x.route !== o.route && Math.abs(x.t - o.t) <= NETWORK_NEAR_MS_0712)) continue;
      if (sameSendingCut1512(o, mine)) continue;
      alone.add(o.who);
    }
    perFp.set(fp, { burst: burstWindow0712(l, NETWORK_BURST_MS_0712).n, alone: alone.size });
  }
  const g = burstWindow0712(list.filter((o) => o.server), NETWORK_TOGETHER_MS_0712);
  const fps = new Map(); // ligne → comptes de la fenêtre qui l'ont eue
  if (g.n) {
    for (const o of list) {
      if (!o.server || o.t < g.from || o.t > g.to) continue;
      if (!fps.has(o.fp)) fps.set(o.fp, new Set());
      fps.get(o.fp).add(o.who);
    }
  }
  // Seuil : 3 comptes, relevé quand beaucoup de comptes ont une coupure dans la journée (un quart d'entre eux) — sinon,
  // le trafic montant, trois téléphones coupés par hasard dans le même quart d'heure sonneraient tous les jours.
  const serverWho = new Set(list.filter((o) => o.server).map((o) => o.who));
  const need = Math.max(3, Math.ceil(serverWho.size / 4));
  return { perFp, together: { accounts: g.n, need, hit: g.n >= need, from: g.from, to: g.to, fps } };
}
/** Une PERSONNE = ses 3 profils (règle du 31/10) : 'u:<id>' → clé commune. Sans fiche trouvée : le compte lui-même. */
async function personWho0712(docs) {
  const entries = new Map();
  for (const d of docs) {
    const m = /^u:([0-9a-fA-F]{24})$/.exec(String(d.who || ''));
    const role = ['owner', 'sitter', 'walker'].includes(d.userRole) ? d.userRole : (['owner', 'sitter', 'walker'].includes(d.role) ? d.role : '');
    if (m && role && !entries.has(d.who)) entries.set(d.who, { role, id: m[1] });
  }
  const out = new Map();
  if (!entries.size) return out;
  const groups = await require('../utils/person3110').personGroups([...entries.values()]);
  for (const [who, e] of entries) {
    const g = groups.get(`${e.role}:${e.id}`);
    if (g && Array.isArray(g.allIds) && g.allIds.length > 1) out.set(who, `p:${[...g.allIds].sort()[0]}`);
  }
  return out;
}

/**
 * 0712c (BOB, revu ZOE) — un message d'erreur affiché (ERROR_SHOWN, sans route) pendant que TOUT le téléphone est coupé :
 * c'est le bandeau « pas de connexion », pas un défaut. Vrai seulement si CHAQUE occurrence de la ligne a, pour le même
 * compte, au moins 3 routes différentes sans réponse dans les 5 minutes autour (heure du téléphone).
 * ZOE : si, dans ces mêmes 5 minutes, le serveur a RÉPONDU à ce téléphone (une erreur avec un statut, API_4xx / 5xx),
 * le téléphone n'était pas coupé : l'occurrence n'est pas excusée.
 */
const OFFLINE_NEAR_MS_0712 = 5 * 60 * 1000;
const OFFLINE_BACK_DAYS_0712 = 7;
const OFFLINE_FP_LIMIT_0712 = 500;
const MONEY_SCREEN_0712 = /pay|stripe|checkout|paypal|iap|purchase|payout|wallet|virement|boutique|shop/i;
/** Par compte : routes sans réponse et réponses du serveur, à l'heure du téléphone. */
function offlineIndex0712(net) {
  const byWho = new Map();
  for (const d of (Array.isArray(net) ? net : [])) {
    if (!d || !d.who) continue;
    const t = occTime0712(d);
    if (!Number.isFinite(t)) continue;
    const answered = Number.isFinite(d.status) || /^API_/i.test(String(d.code || ''));
    const cut = !answered && kindOf0612(d) === 'network' && !!String(d.route || '').trim();
    if (!answered && !cut) continue;
    const w = String(d.who);
    if (!byWho.has(w)) byWho.set(w, []);
    byWho.get(w).push({ t, route: String(d.route || ''), answered });
  }
  return byWho;
}
/** Une occurrence du bandeau : affichée pendant une coupure complète de CE téléphone ? */
function offlineOcc0712(d, byWho) {
  const who = String((d && d.who) || '');
  const t = occTime0712(d);
  if (!who || !Number.isFinite(t)) return false;
  const near = (byWho.get(who) || []).filter((x) => Math.abs(x.t - t) <= OFFLINE_NEAR_MS_0712);
  if (near.some((x) => x.answered)) return false;
  return new Set(near.map((x) => x.route)).size >= 3;
}
function offlineBanner0712(shown, net) {
  const list = Array.isArray(shown) ? shown : [];
  if (!list.length) return false;
  const byWho = offlineIndex0712(net);
  return list.every((o) => offlineOcc0712(o, byWho));
}

function networkThreshold0712(r) {
  const noRoute = !String((r && r.route) || '').trim();
  const pawmapFile = noRoute && String((r && r.code) || '').toUpperCase() === 'LOAD_FAILED' && String((r && r.screen) || '').toLowerCase() === 'pawmap';
  return pawmapFile ? NETWORK_NO_ROUTE_ACCOUNTS_0712 : 3;
}

function kindOf0612(r) {
  if (String(process.env.APP_LOG_KIND_0612 || '').toLowerCase() === 'off' || !r) return 'bug';
  const code = String(r.code || '').toUpperCase();
  const msg = String(r.message || '');
  // ZOE 06/12 — pas de réponse sur une route d'argent : jamais rangé « connexion », même pour un seul compte.
  if (code === 'TIMEOUT' && /pay|stripe|checkout|paypal|iap|purchase|payout|wallet/i.test(String(r.route || ''))) return 'bug';
  if (code === 'NO_NETWORK' || code === 'TIMEOUT') return 'network';
  // 657 (complément de BOB) — échec de connexion Apple / Google, rangé par la cause que l'app envoie.
  if (SIGNIN_CODE_657.test(code)) {
    const fam = signinFamily657(signinCause657(r));
    if (fam === 'network') return 'network';
    if (fam === 'cancel') return 'expected'; // filet : à traiter si 10 comptes ou téléphones en 24 h
    return 'bug'; // serveur, fournisseur, preuve vide, cause inconnue : à traiter dès la première fois
  }
  // 09/12 — « OSError » nu (pile _NativeSocket._nativeSetOption) = socket coupé par un changement de
  // réseau sur iPhone (Wi-Fi ↔ 4G, veille) : même famille que SocketException. HandshakeException idem.
  if (code === 'LOAD_FAILED' && (/TimeoutException|NetworkUnreachable|SocketException|HandshakeException|No internet|Connection (closed|refused|reset)|Failed host lookup/i.test(msg) || /^OSError$/i.test(msg.trim()))) return 'network';
  if (code === 'API_400' && /^\/auth\/(google|apple)$/.test(String(r.route || '')) && /ROLE_REQUIRED/.test(msg)) return 'expected';
  // 0612b (BOB) — trois cas CONNUS qui revenaient « à traiter » toutes les heures après avoir été classés :
  //  - l'app demande les notifications alors que personne n'est connecté (rien ne s'affiche ; retiré dans la 656) ;
  //  - un prestataire sans tarif répond à une demande : refus voulu, l'app lui dit où ajouter son prix ;
  //  - mauvais e-mail ou mot de passe : erreur de saisie → 'user', à traiter seulement si BEAUCOUP de comptes
  //    l'ont le même jour (la connexion elle-même serait alors en panne).
  const screen = String(r.screen || '').toLowerCase();
  if (code === 'LOAD_FAILED' && screen === 'notifications' && /jeton manquant/i.test(msg)) return 'expected';
  if (code === 'API_400' && /^\/applications$/.test(String(r.route || '')) && /\((VISIT_RATE_REQUIRED|RATE_REQUIRED)\)/.test(msg)) return 'expected';
  if (code === 'ERROR_SHOWN' && screen === 'connexion' && /login_failed_title/.test(msg)) return 'user';
  // 0712 (BOB, Daniel : « pourquoi il y a toujours des erreurs à traiter ? ») — refus VOULUS par une règle, que l'app
  // explique à l'écran. Liste FERMÉE de codes connus : un refus inconnu reste « à traiter » (c'est ainsi que le 403 de la
  // déconnexion a été trouvé le 06/12). Comme RATE_REQUIRED : à traiter seulement si beaucoup de comptes le même jour.
  if (knownRefusal0712(r)) return 'expected';
  return 'bug';
}

// 0812 (BOB, Daniel : « les erreurs à traiter, ça devrait être juste les trucs majeurs, fais au mieux ») — dernier
// filtre sur les lignes 'bug' encore « à traiter ». Ne reste « à traiter » que ce qui est GRAVE :
//  - argent (écran ou route de paiement, portefeuille, boutique, abonnement) : dès la 1re fois ;
//  - erreur 500 du serveur (le serveur a planté) : dès la 1re fois ;
//  - la même erreur chez 3 vrais comptes ou plus en 24 h ;
//  - un vrai compte bloqué : la même erreur 3 fois ou plus en 24 h (ex. « Message » refusé 4 fois sur la PawMap) ;
//  - connexion Apple / Google en échec 3 fois ou plus en 24 h (avant la connexion, personne n'a de compte).
// Devient « mineur » (listé, plus compté) : une erreur isolée (1 compte, moins de 3 fois), sans compte (robots de test
// des stores, visiteur avant l'inscription), ou seulement sur une version d'au moins DEUX builds plus ancienne que celle
// publiée (Admin › Versions de l'app) — la mise à jour la corrige ou elle réapparaîtra sur la version récente.
// Les lignes marquées par les règles « panne du serveur » (0712b/0712c) ne sont jamais déclassées.
// Coupe-circuit sans redéploiement : APP_LOG_MAJOR_0812=off (retour à la règle d'avant).
const MONEY_ROUTE_0812 = /pay|checkout|stripe|airwallex|paypal|iap|purchase|payout|wallet|invoice|subscription|refund|iban/i;
// écrans de l'app nommés en français (« paiement », « portefeuille »…) : MONEY_SCREEN_0712 ne les voyait pas.
const MONEY_SCREEN_FR_0812 = /paiement|portefeuille|retrait|factur|abonnement|iban|invoice|airwallex/i; // ZOE 0812 : + écrans IBAN (iban_setup_screen, sitter_iban_screen) et factures (invoice_pdf_generator)
const ANON_PHONES_0812 = 5;
const majorOn0812 = () => String(process.env.APP_LOG_MAJOR_0812 || '').trim().toLowerCase() !== 'off';
/** '' = grave (reste « à traiter ») ; sinon la raison du déclassement. Pure. */
function minorReason0812(r, { latest = null } = {}) {
  if (!r || !majorOn0812()) return '';
  if (r.together0712 || r.afterOffline0712) return '';
  if (MONEY_SCREEN_0712.test(String(r.screen || '')) || MONEY_SCREEN_FR_0812.test(String(r.screen || '')) || MONEY_ROUTE_0812.test(String(r.route || ''))) return '';
  if (Number(r.status) === 500) return '';
  const builds = (Array.isArray(r.builds) ? r.builds : []).map(Number).filter(Number.isFinite);
  if (Number.isFinite(Number(latest)) && Number(latest) > 0 && builds.length && Math.max(...builds) <= Number(latest) - 2) return 'ancienne_version';
  const n24 = Number(r.count24h) || 0;
  const people24 = Number(r.accounts24h) || 0; // comptes + téléphones sans compte
  if (SIGNIN_CODE_657.test(String(r.code || '').toUpperCase())) return n24 >= 3 ? '' : 'isole';
  // Sans aucun vrai compte (robots de test des stores, visiteur avant l'inscription) : grave seulement si 5 téléphones
  // ou plus en 24 h — l'inscription serait alors en panne pour tout le monde.
  const users = r.userAccounts != null ? Number(r.userAccounts) || 0 : Number(r.accounts) || 0;
  if (users === 0) return people24 >= ANON_PHONES_0812 ? '' : 'sans_compte';
  if (people24 >= 3) return '';
  const users24 = r.userAccounts24h != null ? Number(r.userAccounts24h) || 0 : people24;
  if (n24 >= 3 && users24 >= 1) return '';
  return 'isole';
}

const minorOn1012 = () => String(process.env.APPLOG_MINOR_1012 || '').trim().toLowerCase() !== 'off';
const MINOR_ACCOUNTS_1012 = 10;
const OUTAGE_ACCOUNTS_1012 = 5;
/** 1012 — raison « mineure » d'une ligne (réseau du téléphone, image PawMap), ou '' si elle doit rester à traiter. */
function minorReason1012(r) {
  if (!r) return '';
  const people24 = Number(r.accounts24h) || 0;
  if (people24 >= MINOR_ACCOUNTS_1012) return '';
  if (MONEY_SCREEN_0712.test(String(r.screen || '')) || MONEY_SCREEN_FR_0812.test(String(r.screen || '')) || MONEY_ROUTE_0812.test(String(r.route || ''))) return '';
  if (Number(r.status) >= 500) return '';
  if (SIGNIN_CODE_657.test(String(r.code || '').toUpperCase())) return ''; // connexion Apple / Google : jamais mineure
  if (r.kind === 'network') {
    if (r.together0712 && Number(r.together0712.accounts) >= OUTAGE_ACCOUNTS_1012) return '';
    if (Number(r.alone24h) >= 3) return ''; // une route du serveur lente pour 3 comptes (le reste répond) : vrai défaut
    return 'reseau_telephone';
  }
  const noRoute = !String(r.route || '').trim();
  // 15/12 — demande faite SANS compte (mode invité, avant la connexion) : la personne ne voit rien, l'app s'est juste
  // abstenue. Jamais mineure si un vrai compte l'a eue (ce serait une session perdue), ni à partir de 10 téléphones.
  if (noRoute && r.kind === 'bug' && /jeton manquant\s*$/i.test(String(r.message || '')) && !(Number(r.userAccounts24h) > 0)) return 'sans_compte';
  if (noRoute && String(r.code || '').toUpperCase() === 'LOAD_FAILED' && String(r.screen || '').toLowerCase().startsWith('pawmap')) return 'image_pawmap';
  return '';
}

/** ZOE 0812 — { ios, android } : dernier build publié (> 0) de chaque plateforme, lu dans AppVersionConfig. */
function latestByPlatform0812(v) {
  const out = {};
  for (const p of ['ios', 'android']) {
    const n = Number(v && v[p] && v[p].latest);
    if (Number.isFinite(n) && n > 0) out[p] = n;
  }
  return out;
}
/** ZOE 0812 — version publiée à comparer pour une ligne : la PLUS BASSE de ses plateformes réglées (prudent), sinon null. */
function latestFor0812(r, cfg = {}) {
  const known = Object.keys(cfg || {});
  const mine = (Array.isArray(r && r.platforms) ? r.platforms : []).filter((p) => known.includes(p));
  return mine.length ? Math.min(...mine.map((p) => cfg[p])) : null; // plateforme sans version réglée : règle sautée
}

const sortRows = (a, b) => (b.accounts - a.accounts) || (b.count - a.count) || (new Date(b.lastAt) - new Date(a.lastAt));

/**
 * GET /admin/app-log-655?days=7[&build=&platform=&screen=][&summary=1]
 */
async function adminList({ days, build, platform, screen, summary } = {}, deps = {}) {
  const now = deps.now instanceof Date ? deps.now : new Date();
  const d = Math.min(30, Math.max(1, parseInt(days, 10) || 7));
  const filters = {};
  const b = parseInt(build, 10);
  if (Number.isInteger(b) && b >= 0 && b <= 100000) filters.build = b;
  if (PLATFORMS.includes(platform)) filters.platform = platform;
  if (typeof screen === 'string' && /^[A-Za-z0-9_.:-]{1,60}$/.test(screen)) filters.screen = screen.toLowerCase();
  const since = new Date(now.getTime() - d * 86400000);
  const rows = await aggregate(since, filters);
  const day0 = parisDayStart(now);
  const since24 = new Date(now.getTime() - 86400000);
  const rows24 = d === 1 ? rows : await aggregate(since24, filters);
  const acc24 = new Map(rows24.map((r) => [r.fingerprint, r.accounts]));
  const cnt24 = new Map(rows24.map((r) => [r.fingerprint, r.count])); // 0812
  const uacc24 = new Map(rows24.map((r) => [r.fingerprint, r.userAccounts])); // 0812
  const { AppLogFp655 } = require('../models/AppLog655');
  const meta = await AppLogFp655.find({ fp: { $in: rows.map((r) => r.fingerprint) } }).lean();
  const metaBy = new Map(meta.map((m) => [m.fp, m]));
  for (const r of rows) {
    const m = metaBy.get(r.fingerprint) || {};
    r.firstSeenAt = m.firstSeenAt || r.firstAt;
    r.newToday = new Date(r.firstSeenAt) >= day0;
    r.today = new Date(r.lastAt) >= day0;
    r.accounts24h = acc24.get(r.fingerprint) || 0;
    r.count24h = cnt24.get(r.fingerprint) || 0; // 0812
    r.userAccounts24h = uacc24.get(r.fingerprint) || 0; // 0812
    r.ackAt = m.ackAt || null;
    r.ackNote = m.ackNote || '';
    r.acked = !!(m.ackAt && new Date(m.ackAt) >= new Date(r.lastAt));
    // 06/12 (BOB) — Daniel voyait 23 « à traiter » dont 13 étaient la connexion du téléphone ou une étape normale.
    r.kind = kindOf0612(r);
    // 657 — échec de connexion Apple / Google : fournisseur, cause et famille, pour la phrase de l'admin.
    if (SIGNIN_CODE_657.test(String(r.code || '').toUpperCase())) {
      const cause657 = signinCause657(r);
      r.signin657 = { provider: /APPLE/i.test(String(r.code)) ? 'apple' : 'google', cause: cause657, family: signinFamily657(cause657) };
    }
    // 0712 — PawMap sans route (photo de profil ou fond de carte tiers trop lent) : le serveur n'est pas en cause, 10 comptes.
    if (r.kind === 'network') r.toTreat = !r.acked && r.accounts24h >= networkThreshold0712(r);
    // ZOE 0612b — filet : le refus « sans tarif » sort AUSSI quand le calcul du prix échoue (applicationController :
    // `!priced` → RATE_REQUIRED). Beaucoup de prestataires refusés le même jour = le calcul est peut-être cassé.
    else if (r.kind === 'expected') r.toTreat = !r.acked && (/RATE_REQUIRED\)/.test(String(r.message || '')) || KNOWN_REFUSALS_0712.test(String(r.message || '')) || SIGNIN_CODE_657.test(String(r.code || '').toUpperCase())) && r.accounts24h >= USER_ERROR_ACCOUNTS_0612;
    else if (r.kind === 'user') r.toTreat = !r.acked && r.accounts24h >= USER_ERROR_ACCOUNTS_0612;
    else r.toTreat = !r.acked && (r.newToday || r.accounts24h >= 3);
  }
  // 0712b (BOB, revu ZOE) — « connexion » sur une route du serveur. 3 comptes en 24 h ne suffisent plus : il faut
  //  - 3 comptes sur la ligne dans la même demi-heure (heure du téléphone), ou
  //  - 3 comptes qui ont attendu CETTE route seule (le reste de leur app répondait) : route trop lente, ou
  //  - 10 comptes en 24 h.
  // En plus : 3 comptes sans réponse du serveur dans le même quart d'heure, toutes lignes confondues → UNE ligne
  // (la plus touchée) passe « à traiter » : c'est ainsi qu'une panne de quelques minutes se voit avec peu d'utilisateurs.
  // Tout échec de lecture, ou journal trop gros pour être lu : rien n'est déclassé.
  const netWho = new Set();
  for (const r of rows24) if (kindOf0612(r) === 'network' && r.whoSet0612) for (const w of r.whoSet0612) netWho.add(w);
  let networkBurst = null;
  try {
    const cand = rows.filter((r) => r.kind === 'network' && r.toTreat && networkThreshold0712(r) === 3 && r.accounts24h < NETWORK_ANYWAY_ACCOUNTS_0712);
    const anyFilter = Object.keys(filters).length > 0;
    if (cand.length || netWho.size >= 3 || anyFilter) {
      const { AppLog655 } = require('../models/AppLog655');
      // Sans les filtres de l'écran : « le reste du téléphone était-il coupé ? » se juge sur toutes les lignes.
      // 657 — les échecs de connexion Apple / Google dont la cause est « réseau » suivent la même règle.
      const occ = await AppLog655.find({ createdAt: { $gte: since24 }, code: { $in: ['NO_NETWORK', 'TIMEOUT', 'LOAD_FAILED', 'SIGNIN_APPLE_FAILED', 'SIGNIN_GOOGLE_FAILED'] } })
        .select('fp who userRole role at createdAt code screen route message cause').limit(NETWORK_SCAN_LIMIT_0712 + 1).lean();
      if (occ.length <= NETWORK_SCAN_LIMIT_0712) {
        let v = networkVerdict0712(occ);
        const hot = v.together.hit || cand.some((r) => { const x = v.perFp.get(r.fingerprint); return x && (x.burst >= 3 || x.alone >= 3); });
        if (hot) {
          // Une même personne sur ses 3 profils ne fait pas 3 comptes (règle du 31/10). Échec de lecture : comptes bruts.
          try {
            const same = await personWho0712(occ);
            if (same.size) v = networkVerdict0712(occ.map((o) => (same.has(o.who) ? { ...o, who: same.get(o.who) } : o)));
          } catch (_) { /* comptes bruts */ }
        }
        for (const r of cand) {
          const x = v.perFp.get(r.fingerprint) || { burst: 0, alone: 0 };
          r.burst24h = x.burst;
          r.alone24h = x.alone;
          if (x.burst < 3 && x.alone < 3) { r.toTreat = false; r.spread0712 = true; }
        }
        const t = v.together;
        if (t.accounts) networkBurst = { accounts: t.accounts, need: t.need, at: new Date(t.from), minutes: NETWORK_TOGETHER_MS_0712 / 60000 };
        if (t.hit) {
          const touched = rows.filter((r) => r.kind === 'network' && t.fps.has(r.fingerprint));
          // « Traité » posé sur une des lignes après la coupure : la coupure est traitée, on n'en désigne pas une autre.
          const done = touched.some((r) => r.ackAt && new Date(r.ackAt).getTime() >= t.to);
          const pick = done ? null : touched.filter((r) => !r.acked)
            .sort((a, b) => (t.fps.get(b.fingerprint).size - t.fps.get(a.fingerprint).size) || (b.count - a.count) || (a.fingerprint < b.fingerprint ? -1 : 1))[0]; // toujours la même ligne d'un appel à l'autre
          if (pick) { pick.toTreat = true; pick.spread0712 = false; pick.together0712 = { accounts: t.accounts, at: new Date(t.from) }; }
        }
      }
    }
  } catch (_) { /* en cas d'échec de lecture : la ligne reste « à traiter » */ }
  // 0712c (BOB, revu ZOE) — bandeau d'erreur affiché pendant une coupure complète du téléphone : pas « à traiter ».
  // Jusqu'à la 656, une ligne = TOUS les messages d'un écran (l'empreinte ne contenait pas le message) ; depuis le 657 une
  // ligne = un message (clés de texte dans l'empreinte), sauf message sans clé. La règle reste écrite pour le cas large :
  //  - chaque occurrence est jugée seule ; la ligne n'est excusée que si TOUTES le sont ;
  //  - une ligne excusée hier puis touchée aujourd'hui par un bandeau HORS coupure passe « à traiter » (sinon, n'étant
  //    plus « nouvelle », elle ne sonnerait jamais) — tant que personne n'a cliqué « Traité » ;
  //  - jamais sur un écran d'argent ; 3 comptes ou plus en 24 h : rien n'est excusé.
  // Lecture ciblée (les lignes concernées, puis ces téléphones seulement), sans les filtres de l'écran.
  // Échec de lecture ou trop de lignes : rien n'est changé.
  try {
    const back = new Date(now.getTime() - OFFLINE_BACK_DAYS_0712 * 86400000);
    const shown = rows.filter((r) => r.kind === 'bug' && !r.acked && String(r.code || '').toUpperCase() === 'ERROR_SHOWN' && !String(r.route || '').trim()
      && !MONEY_SCREEN_0712.test(String(r.screen || '')) && r.accounts24h < 3
      && (r.toTreat || (!r.ackAt && r.today && new Date(r.firstSeenAt) >= back)));
    if (shown.length) {
      const { AppLog655 } = require('../models/AppLog655');
      const first = new Date(Math.max(back.getTime(), Math.min(...shown.map((r) => new Date(r.firstSeenAt).getTime())) - 60000));
      const mineAll = await AppLog655.find({ fp: { $in: shown.map((r) => r.fingerprint) }, createdAt: { $gte: first } })
        .select('fp who at createdAt').limit(OFFLINE_FP_LIMIT_0712 + 1).lean();
      const whos = [...new Set(mineAll.map((o) => String(o.who || '')).filter(Boolean))];
      if (mineAll.length && mineAll.length <= OFFLINE_FP_LIMIT_0712 && whos.length) {
        const t0 = Math.min(...mineAll.map((o) => occTime0712(o)).filter(Number.isFinite));
        // un journal arrive toujours APRÈS l'heure du téléphone : reçu depuis (plus ancienne occurrence − 10 min) suffit
        const around = await AppLog655.find({ who: { $in: whos }, createdAt: { $gte: new Date(t0 - 2 * OFFLINE_NEAR_MS_0712) } })
          .select('who at createdAt code screen route status message').limit(NETWORK_SCAN_LIMIT_0712 + 1).lean();
        if (around.length <= NETWORK_SCAN_LIMIT_0712) {
          const byWho = offlineIndex0712(around);
          for (const r of shown) {
            const mine = mineAll.filter((o) => o.fp === r.fingerprint);
            // toutes les occurrences de la ligne doivent avoir été lues (sinon on ne sait pas juger les autres)
            if (!mine.length || mine.length < r.count) continue;
            const real = mine.filter((o) => !offlineOcc0712(o, byWho));
            if (!real.length) { r.toTreat = false; r.kind = 'network'; r.offline0712 = true; }
            else if (!r.toTreat && real.length < mine.length && Math.min(...real.map((o) => new Date(o.createdAt).getTime())) >= day0.getTime()) { r.toTreat = true; r.afterOffline0712 = true; }
          }
        }
      }
    }
  } catch (_) { /* rien n'est changé */ }
  // 0812 — seulement le grave (voir minorReason0812). Version publiée lue dans Admin › Versions de l'app ; si elle ne
  // se lit pas, la règle « ancienne version » est simplement sautée.
  if (majorOn0812()) {
    // ZOE 0812 — version publiée PAR PLATEFORME (iOS a souvent 1-2 builds de retard sur Play : avec le max des deux, un
    // bug du dernier build iOS passait « ancienne version »). Lecture seule (getSingleton crée le document s'il manque).
    let cfg = {};
    try {
      const AppVersionConfig = require('../models/AppVersionConfig');
      cfg = latestByPlatform0812(deps.appVersion || await AppVersionConfig.findOne({ key: 'singleton' }).lean());
    } catch (_) { cfg = {}; }
    for (const r of rows) {
      if (!r.toTreat || r.kind !== 'bug') continue;
      const why = minorReason0812(r, { latest: latestFor0812(r, cfg) });
      if (why) { r.toTreat = false; r.minor0812 = why; }
    }
  }
  // 1012 (BOB, Daniel : « évite de mettre à traiter les erreurs mineures qui ne servent à rien ») — deux familles ne
  // passent plus « à traiter » sous 10 comptes en 24 h : (1) le réseau du téléphone (pas d'internet, délai dépassé),
  // sauf panne du serveur vue par 5 comptes ou plus dans le même quart d'heure ; (2) une image de la PawMap (vignette
  // de profil, fond de carte) qui ne charge pas. Elles restent dans la liste du journal, marquées « mineure ».
  // Coupe-circuit sans republier : APPLOG_MINOR_1012=off.
  if (minorOn1012()) {
    for (const r of rows) {
      const why = minorReason1012(r);
      if (r.toTreat && why) { r.toTreat = false; r.minor1012 = why; }
    }
  }
  // 664 — un compte SUSPENDU ou BANNI par l'admin reçoit 401 partout : c'est voulu, ce n'est pas un défaut de l'app
  // (13/12 : la ligne « accueil propriétaire, ApiException(401) » venait du compte suspendu l'après-midi même).
  excuseKycLeft1612(rows);
  try { await excuseBlockedAccounts664(rows, since24); } catch (_) { /* lecture impossible : la ligne reste « à traiter » */ }
  // 14/12 — l'un des deux a bloqué l'autre : le refus d'écrire est voulu, pas un défaut de l'app.
  try { await excuseBlockedPeers1412(rows, since24); } catch (_) { /* lecture impossible : la ligne reste « à traiter » */ }
  // 664 — les lignes « à traiter » d'abord. Avant, la liste (300 lignes au plus, triées par nombre de comptes) les
  // coupait : l'admin annonçait « 3 à traiter » et n'en montrait aucune sur 7 jours.
  rows.sort((a, b) => (Number(!!b.toTreat) - Number(!!a.toTreat)) || sortRows(a, b));
  const total = rows.reduce((s, r) => s + r.count, 0);
  const out = {
    enabled: enabled(),
    // ZOE 655 : dernière fois que le plafond global a bloqué des envois (sur cette instance du serveur), ou null.
    saturatedAt: g.capAt && now.getTime() - g.capAt.getTime() < 86400000 ? g.capAt : null,
    days: d,
    since,
    total,
    fingerprints: rows.length,
    newToday: rows.filter((r) => r.newToday).length,
    toTreat: rows.filter((r) => r.toTreat).length,
    networkAccounts24h: netWho.size,
    // ZOE 0712b — plus grand nombre de comptes sans réponse du serveur dans le même quart d'heure (24 h), ou null.
    networkBurst24h: networkBurst,
  };
  const brief = (r) => ({ fingerprint: r.fingerprint, code: r.code, screen: r.screen, route: r.route, status: r.status, platforms: r.platforms, builds: r.builds, count: r.count, accounts: r.accounts, newToday: r.newToday, lastAt: r.lastAt, message: r.message });
  // ZOE 0612b — la carte « À traiter » cite « la plus fréquente » : une erreur À TRAITER d'abord (sinon elle nommait
  // une erreur de saisie ou de connexion du téléphone, qui n'est pas comptée).
  const first = rows.filter((r) => r.toTreat);
  if (summary) return { ...out, top: first.concat(rows.filter((r) => !r.toTreat)).slice(0, 5).map(brief) };
  return { ...out, items: rows.slice(0, 300) };
}

const LOAD_BANNER_1612 = /(?:load_error|load_failed)$/;
/**
 * 16/12 — la personne a quitté la page de paiement de l'identité (3 €) : étape normale, pas une erreur. Reste comptée
 * dans le journal ; « à traiter » si 10 comptes en 24 h (là, la page de paiement elle-même est peut-être cassée).
 * Une carte REFUSÉE a son propre texte dès le build 667 et garde la règle normale.
 */
const KYC_LEFT_1612 = /^kyc_payment_canceled_title(?:\W|$)/;
function excuseKycLeft1612(rows) {
  for (const r of rows) {
    if (String(r.code || '') !== 'ERROR_SHOWN' || !KYC_LEFT_1612.test(String(r.message || '').trim())) continue;
    r.kind = 'expected';
    r.toTreat = !r.acked && r.accounts24h >= 10;
  }
}

/**
 * 19/12 (Daniel : « journal, 4 erreurs à traiter ») — le téléphone d'un compte BANNI ferme sa session avant d'envoyer son
 * journal : l'envoi arrive sans compte, et la règle 664 ne le reconnaissait pas. Le serveur retient donc, 10 minutes et en
 * mémoire seulement, l'empreinte de l'adresse à qui il vient de refuser un compte bloqué.
 */
const BLOCKED_MS_1912 = 10 * 60 * 1000;
const blockedIps1912 = new Map();
function noteBlocked1912(ip, now = Date.now()) {
  if (!ip) return;
  if (blockedIps1912.size >= 5000) blockedIps1912.clear();
  blockedIps1912.set(ipKey(ip), now);
}
function wasBlocked1912(ip, now = Date.now()) {
  const t = ip ? blockedIps1912.get(ipKey(ip)) : undefined;
  return t != null && now - t <= BLOCKED_MS_1912;
}

/** 664 — lignes 401 dont TOUS les comptes sont suspendus ou bannis : « refus voulu », plus « à traiter ». */
async function excuseBlockedAccounts664(rows, since) {
  // 16/12 — le BANDEAU qui suit ce refus (« chargement impossible ») est écrit sans statut : même cause, même règle
  // (cas réel : la ligne « my_pets_load_error » d'un compte suspendu la veille).
  const cand = rows.filter((r) => r.toTreat && (Number(r.status) === 401 || /ApiException\(401\)/.test(String(r.message || ''))
    || (String(r.code || '') === 'ERROR_SHOWN' && LOAD_BANNER_1612.test(String(r.message || '').trim()))));
  if (!cand.length) return;
  const { AppLog655 } = require('../models/AppLog655');
  const occ = await AppLog655.find({ fp: { $in: cand.map((r) => r.fingerprint) }, createdAt: { $gte: since } })
    .select('fp userId userRole who blocked1912').limit(500).lean();
  if (occ.length >= 500) return; // trop d'occurrences : ce n'est plus un compte isolé
  const ids = { owner: new Set(), sitter: new Set(), walker: new Set() };
  for (const o of occ) if (o.userId && ids[o.userRole]) ids[o.userRole].add(String(o.userId));
  const models = { owner: '../models/Owner', sitter: '../models/Sitter', walker: '../models/Walker' };
  const blocked = new Set();
  for (const role of Object.keys(models)) {
    if (!ids[role].size) continue;
    // eslint-disable-next-line no-await-in-loop
    const docs = await require(models[role]).find({ _id: { $in: [...ids[role]] }, status: { $in: ['suspended', 'banned'] } }).select('_id').lean();
    for (const d of docs) blocked.add(`${role}:${d._id}`);
  }
  for (const r of cand) {
    const mine = occ.filter((o) => o.fp === r.fingerprint);
    const others = mine.filter((o) => !(o.userId ? blocked.has(`${o.userRole}:${o.userId}`) : o.blocked1912 === true));
    if (mine.length && !others.length) {
      r.toTreat = false;
      r.kind = 'expected';
      r.blocked664 = true;
    } else if (others.length < mine.length) {
      // 19/12 — des comptes bloqués ET d'autres personnes : la ligne est rejugée sans les bloqués (ils faisaient le nombre).
      const whos = new Set(others.map((o) => String(o.who || '')).filter(Boolean));
      const users = [...whos].filter((w) => w.startsWith('u:')).length;
      const why = minorReason0812({ ...r, accounts: whos.size, accounts24h: whos.size, userAccounts: users, userAccounts24h: users, count24h: others.length, afterOffline0712: whos.size > 1 && r.afterOffline0712 });
      if (why) { r.toTreat = false; r.minor0812 = why; r.blocked664 = true; }
    }
  }
}

/**
 * 14/12 — messages refusés parce qu'une des deux personnes a bloqué l'autre. Le bandeau « l'un a bloqué l'autre » se
 * reconnaît à sa clé. « Non envoyé / texte » est ambigu (toute panne d'envoi donne ce texte jusqu'au build 666) :
 * excusé seulement si CHAQUE occurrence suit de moins de 24 h un vrai blocage concernant ce compte.
 */
const BLOCKED_KEY_1412 = /(^|\W)c0812_blocked_user$/;
const SEND_FAILED_1412 = /^cs_send_failed_title \/ texte$/;
async function excuseBlockedPeers1412(rows, since) {
  const bug = rows.filter((r) => r.toTreat && String(r.code || '') === 'ERROR_SHOWN');
  for (const r of bug) {
    if (BLOCKED_KEY_1412.test(String(r.message || '').trim())) { r.toTreat = false; r.kind = 'expected'; r.blockedPeer1412 = true; }
  }
  const cand = bug.filter((r) => r.toTreat && SEND_FAILED_1412.test(String(r.message || '').trim()));
  if (!cand.length) return;
  const { AppLog655 } = require('../models/AppLog655');
  const occ = await AppLog655.find({ fp: { $in: cand.map((r) => r.fingerprint) }, createdAt: { $gte: since } })
    .select('fp userId at createdAt').limit(500).lean();
  if (!occ.length || occ.length >= 500) return;
  const ids = [...new Set(occ.map((o) => o.userId).filter(Boolean).map(String))];
  const DAY = 24 * 3600 * 1000;
  const blocks = await require('../models/Block').find({
    $or: [{ blockerId: { $in: ids } }, { blockedId: { $in: ids } }],
    createdAt: { $gte: new Date(new Date(since).getTime() - DAY) },
  }).select('blockerId blockedId createdAt').lean();
  const explained = (o) => {
    if (!o.userId) return false;
    const t = occTime0712(o);
    return blocks.some((b) => [String(b.blockerId), String(b.blockedId)].includes(String(o.userId))
      && t >= new Date(b.createdAt).getTime() - 60000 && t - new Date(b.createdAt).getTime() <= DAY);
  };
  for (const r of cand) {
    const mine = occ.filter((o) => o.fp === r.fingerprint);
    if (mine.length && mine.every(explained)) { r.toTreat = false; r.kind = 'expected'; r.blockedPeer1412 = true; }
  }
}

/** GET /admin/app-log-655/:fingerprint — les 50 dernières occurrences. */
async function adminOccurrences(fp) {
  const { AppLog655, AppLogFp655 } = require('../models/AppLog655');
  const [list, meta] = await Promise.all([
    AppLog655.find({ fp }).sort({ createdAt: -1 }).limit(50).lean(),
    AppLogFp655.findOne({ fp }).lean(),
  ]);
  if (!meta && !list.length) return null;
  return {
    fingerprint: fp,
    meta: meta ? { code: meta.code, screen: meta.screen, route: meta.route, status: meta.status, build: meta.build, platform: meta.platform, messageKey: meta.messageKey || '', firstSeenAt: meta.firstSeenAt, lastSeenAt: meta.lastSeenAt, ackAt: meta.ackAt, ackNote: meta.ackNote } : null,
    items: list.map((e) => ({
      at: e.createdAt,
      phoneAt: e.at,
      level: e.level,
      code: e.code,
      screen: e.screen,
      route: e.route,
      status: e.status,
      build: e.build,
      version: e.version,
      platform: e.platform,
      os: e.os,
      locale: e.locale,
      role: e.role,
      message: e.message,
      detail: e.detail,
      cause: e.cause || '', // 657
      account: e.userId ? { id: e.userId, role: e.userRole || e.role || '' } : null,
      device: !e.userId && String(e.who || '').startsWith('d:') ? e.who.slice(2) : '',
    })),
  };
}

/** POST /admin/app-log-655/:fingerprint/ack — « vu / traité » + note courte. */
async function adminAck(fp, { note, by } = {}) {
  const { AppLogFp655 } = require('../models/AppLog655');
  const r = await AppLogFp655.findOneAndUpdate(
    { fp },
    { $set: { ackAt: new Date(), ackNote: scrub(typeof note === 'string' ? note : '', 200), ackBy: String(by || '') } },
    { new: true },
  ).lean();
  return r ? { fingerprint: fp, ackAt: r.ackAt, ackNote: r.ackNote } : null;
}

module.exports = {
  minorReason1012, noteBlocked1912, wasBlocked1912,
  MAX_BODY, MAX_BODY_BYTES, MAX_EVENTS, HOURLY_EVENTS, LEVELS, PLATFORMS,
  enabled, scrub, isTextKey657, messageKey657, lineKey657, signinCause657, signinFamily657, globalHourly, globalDaily, cleanRoute, cleanEvent, fingerprintOf, budgetFor, ingest, resetLimits, parisDayStart,
  adminList, adminOccurrences, adminAck, kindOf0612, knownRefusal0712, networkThreshold0712, maxBurst0712, offlineBanner0712, offlineOcc0712, offlineIndex0712, burstWindow0712, occTime0712, networkVerdict0712, minorReason0812, latestByPlatform0812, latestFor0812,
};
