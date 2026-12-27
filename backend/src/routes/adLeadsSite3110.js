/**
 * 31/10/2026 (LEO, feu vert BOB 14 h 20 — territoire BOB délégué) — DEMANDE PUBLIÉE EN 1 ÉTAPE
 * DEPUIS LE SITE, sans compte ni mot de passe : POST /ad-leads/site.
 *
 * Même parcours que la pub à formulaire (adLeads2210 : contact → compte propriétaire NON vérifié
 * → demande publiée par createPost → gardiens prévenus), mais le contact vient de la page d'arrivée
 * (Paris FR / New York EN) : `source: 'site'` + `campaign` pour que le suivi de la pub (leads_suivi.py,
 * stats admin) ne le compte jamais dans la dépense pub.
 *
 * Entrée : { email, firstName, service: garde|promenade|visites, animal: chien|chat|autre,
 *            postalCode, city?, country: FR|US|…, lang: fr|en, startDate, endDate (AAAA-MM-JJ, OBLIGATOIRES
 *            depuis le 06/11 — NEO, ordre de Daniel : 400 DATES_REQUIRED / DATES_INVALID ; coupe-circuit
 *            SITE_DATES_REQUIRED_0611=off → « dates à prévoir » comme avant), visitsPerDay?, lieu?: at_owner|at_sitter, (1011 : service « journee », postalCode OBLIGATOIRE, timeFrom?, timeTo?, noCar?, budget? ; 639 : foodProvided?: true|false, breed?: race libre ≤ 60 car.) campaign?, page?,
 *            website (champ piège : doit rester vide) }
 * Garde-fous : limiteur par IP (sensitiveLimiter, monté sur /ad-leads) + par e-mail (3 / 10 min),
 * champ piège, e-mail valide, jamais +test / staff, dédoublonnage par e-mail (contact déjà publié et
 * demande encore ouverte → même demande, même session, pas de 2e compte), position par code postal
 * (Nominatim, comme leads_suivi.py, règle du 23/10 ; repli : centre de la ville connue), e-mail
 * « ta demande est en ligne » UNE fois, avec le lien d'ouverture de session de la pub
 * (/posts/confirmer?l=…&next=/posts : sans mot de passe ; les e-mails « candidats » qui suivent
 * portent le lien signé &k=).
 * Sortie : { id, postId, notified?, existing, token + user } — jeton SEULEMENT si le compte vient d'être créé par
 * cet appel ; compte déjà existant (ou contact déjà publié) → { session: 'email' } : la session ne s'ouvre que par
 * le lien de l'e-mail ou la connexion normale (ZOE 31/10 : une adresse e-mail seule ne prouve rien).
 */
const crypto = require('crypto');
const express = require('express');
const logger = require('../utils/logger');
const AdLead = require('../models/AdLead2210');
const Owner = require('../models/Owner');

const router = express.Router();
// 0811 (NEO, ordre de Daniel 08/11) — code reçu par e-mail tapé sur la page /demande : POST /ad-leads/code/send|check.
router.use('/code', require('./demandeCode0811'));
// 1011 (BOB) — accord SMS facultatif de la page de demande (jeton obligatoire, coupe-circuit DEMANDE_SMS_1011=off).
router.use('/sms-consent', require('./demandeSms1011'));
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TEST_RE = /\+test|^hopetsit@|^dadaciao84@|^probe-|@invalid\.example$|staff@hopetsit/i;
const CITY_ANCHORS = {
  FR: { city: 'Paris', lat: 48.8566, lng: 2.3522, lang: 'fr' },
  US: { city: 'New York', lat: 40.7128, lng: -74.006, lang: 'en' },
};
/** a.b+alias@gmail.com → a.b@gmail.com (même boîte) ; sert au limiteur et au dédoublonnage, jamais au compte. */
function canonicalEmail(email) {
  const [local, domain] = String(email || '').toLowerCase().split('@');
  if (!domain) return String(email || '').toLowerCase();
  return `${local.split('+')[0]}@${domain}`;
}
const PER_EMAIL_MAX = 3;
const PER_EMAIL_WINDOW_MS = 10 * 60 * 1000;
const recent = new Map(); // e-mail → [timestamps]

// 30/11/2026 (ZOE, contrôle du build 650) — boîte PROUVÉE (code, Google, Apple) : 12 essais / 10 min au lieu de 3. Vu à
// l'écran : « C'est bien là ? » (409) et « code postal introuvable » (400) comptaient chacun pour un essai ; après 3
// corrections du code postal, la personne lisait « Trop d'essais » au moment de publier. Sans preuve : 3, inchangé (la
// limite protège une boîte contre les e-mails « confirme » envoyés par un inconnu ; avec preuve, aucun e-mail ne part).
const PER_EMAIL_MAX_PROVEN_650 = 12;
function emailAllowed(email, now = Date.now(), max = PER_EMAIL_MAX) {
  const list = (recent.get(email) || []).filter((t) => now - t < PER_EMAIL_WINDOW_MS);
  if (list.length >= max) { recent.set(email, list); return false; }
  list.push(now);
  recent.set(email, list);
  if (recent.size > 5000) for (const k of recent.keys()) { if (recent.size <= 4000) break; recent.delete(k); }
  return true;
}

/** Position au code postal (Nominatim, 2,5 s), cache mémoire ; null si inconnu ou réseau coupé. */
const geoCache = new Map();
// 30/11 (ZOE) — mémoire bornée : la route répond sans preuve, des codes au hasard ne doivent pas la faire grossir sans fin.
const geoRemember = (key, out) => { if (geoCache.size >= 5000) { let n = 0; for (const k of geoCache.keys()) { geoCache.delete(k); n += 1; if (n >= 1000) break; } } geoCache.set(key, out); };
async function geocodePostal(code, country, info) {
  // 29/11 (ZOE, contrôle final 649) — `info.failed = true` quand Nominatim n'a PAS répondu (HTTP 429 / 5xx, délai, réseau) :
  // ce n'est pas « code postal inconnu », et ce résultat n'est JAMAIS gardé en mémoire (avant : un seul 429 sur « 75011 »
  // rendait ce code « introuvable » jusqu'au prochain redémarrage du serveur).
  const key = `${country}:${code}`;
  if (geoCache.has(key)) return geoCache.get(key);
  if (String(process.env.POSTAL_GEOCODE || '').toLowerCase() === 'off' || typeof fetch !== 'function') return null;
  try {
    const q = new URLSearchParams({ postalcode: code, country: country.toLowerCase(), format: 'json', limit: '1', addressdetails: '1' });
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { 'User-Agent': 'HoPetSit/1.0 (contact@hopetsit.com)' }, signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) { if (info) info.failed = true; return null; }
    const arr = await r.json();
    const a = Array.isArray(arr) && arr[0];
    const ad = (a && a.address) || {};
    const city = String(ad.city || ad.town || ad.village || ad.municipality || ad.county || '').trim().slice(0, 80);
    let out = a && a.lat && city ? { city, lat: Number(a.lat), lng: Number(a.lon) } : null;
    // 30/11/2026 (ZOE, contrôle du build 650) — CANADA : mesuré sur le vrai Nominatim, un code postal complet sur deux
    // lui est inconnu (« M5V 2T6 », « K1A 0B1 » : rien ; « H2X 1Y4 », « V6B 1A1 » : trouvés). Un téléphone canadien
    // restait bloqué sur « On ne trouve pas ce code postal », sans autre issue. Repli : les 3 premiers caractères (la
    // région de tri d'acheminement, « M5V » = centre de Toronto) en recherche libre, limitée au Canada. Un appel de plus,
    // seulement pour un code de forme canadienne resté introuvable.
    const compact = String(code || '').toUpperCase().replace(/[\s-]/g, '');
    if (!out && String(country).toUpperCase() === 'CA' && /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(compact)) {
      const q2 = new URLSearchParams({ q: compact.slice(0, 3), countrycodes: 'ca', format: 'json', limit: '1', addressdetails: '1' });
      const ctl2 = new AbortController();
      const t2 = setTimeout(() => ctl2.abort(), 2500);
      const r2 = await fetch(`https://nominatim.openstreetmap.org/search?${q2}`, { headers: { 'User-Agent': 'HoPetSit/1.0 (contact@hopetsit.com)' }, signal: ctl2.signal });
      clearTimeout(t2);
      if (!r2.ok) { if (info) info.failed = true; return null; }
      const arr2 = await r2.json();
      const b = Array.isArray(arr2) && arr2[0];
      const ad2 = (b && b.address) || {};
      const city2 = String(ad2.city || ad2.town || ad2.village || ad2.municipality || ad2.county || '').trim().slice(0, 80);
      const pc2 = String(ad2.postcode || '').toUpperCase().replace(/[\s-]/g, '');
      if (b && b.lat && city2 && String(ad2.country_code || '').toLowerCase() === 'ca' && pc2.startsWith(compact.slice(0, 3))) out = { city: city2, lat: Number(b.lat), lng: Number(b.lon) };
    }
    geoRemember(key, out);
    return out;
  } catch (_) {
    if (info) info.failed = true;
    return null;
  }
}

// 29/11/2026 (BOB, build 649, demande de Daniel) — un téléphone réglé France utilisé à Seattle envoie country FR : son code
// postal américain était refusé. Quand le code n'existe PAS dans le pays du téléphone, on le cherche en UN appel dans les
// pays où l'app est proposée ; trouvé → la demande est placée là, avec ce pays. Le pays du téléphone garde la priorité
// (75011 existe à Paris et près de Dallas : un téléphone français reste à Paris).
const APP_LOCALES_649 = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
const ABROAD_COUNTRIES_649 = ['US', 'FR', 'CA', 'GB', 'DE', 'ES', 'IT', 'NL', 'BE', 'CH', 'PT', 'PL', 'KR', 'JP'];
// 30/11/2026 (ZOE, 3e contrôle du build 649) — MESURÉ sur le vrai Nominatim : un code postal français MAL TAPÉ existe
// presque toujours ailleurs (75025 → Plano, 75211 → Dallas, 76011 → Arlington, 75111 → Pologne, 57011 → Corée…). La
// recherche « autres pays » plaçait donc la demande d'un Parisien au Texas (pays US, devise USD, « Demande publiée »),
// et « tu as déjà une demande en ligne » l'empêchait de recommencer. Règle : on ne cherche ailleurs QUE si le code ne
// PEUT PAS être un code du pays du téléphone (forme, et pour la France / l'Espagne le département). Téléphone France +
// 98101 (aucun département 98) → Seattle ; téléphone France + 75025 → refus « on ne trouve pas ce code postal ».
// APP_POSTAL_ABROAD_649=wide remet la recherche large d'origine (BOB) ; =off coupe toute recherche à l'étranger.
const HOME_POSTAL_649 = {
  FR: /^(0[1-9]|[1-8]\d|9[0-5]|97)\d{3}$/, ES: /^(0[1-9]|[1-4]\d|5[0-2])\d{3}$/,
  US: /^\d{5}(\d{4})?$/, DE: /^\d{5}$/, IT: /^\d{5}$/, KR: /^\d{5}$/, PL: /^\d{5}$/,
  BE: /^\d{4}$/, CH: /^\d{4}$/, PT: /^\d{4}(\d{3})?$/, NL: /^\d{4}[A-Z]{2}$/, JP: /^\d{7}$/,
  CA: /^[A-Z]\d[A-Z]\d[A-Z]\d$/, GB: /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/,
};
// 02/12/2026 — question « USA ou France ? » déjà posée pour cet e-mail + ce code (30 min) : la réponse ne reboucle pas.
const usFrAsks652 = new Map();
const USFR_TTL_652 = 30 * 60 * 1000;
function usFrAsked652(key, now = Date.now()) { const t = usFrAsks652.get(key); return !!t && now - t < USFR_TTL_652; }
function usFrRemember652(key, now = Date.now()) {
  if (usFrAsks652.size >= 5000) for (const [k, t] of usFrAsks652) { if (now - t >= USFR_TTL_652 || usFrAsks652.size >= 4000) usFrAsks652.delete(k); }
  usFrAsks652.set(key, now);
}
/** 653 — lieu choisi envoyé par l'app ou le site : { city, country, lat, lng, postalCode? } lisible et plausible, sinon null. Pure. */
function readPlace653(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const city = String(raw.city || '').trim().slice(0, 80);
  const country = String(raw.country || '').trim().toUpperCase();
  const lat = Number(raw.lat); const lng = Number(raw.lng);
  if (!city || !/^[A-Z]{2}$/.test(country)) return null;
  if (raw.lat === null || raw.lng === null || raw.lat === '' || raw.lng === '' || raw.lat === undefined || raw.lng === undefined) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01)) return null;
  const pc = String(raw.postalCode || '').trim().toUpperCase().replace(/[^0-9A-Z \-]/g, '').slice(0, 12);
  return { city, country, lat, lng, ...(pc.replace(/[^0-9A-Z]/g, '').length >= 3 ? { postalCode: pc } : {}) };
}
/** Faut-il chercher ce code dans les autres pays ? Non s'il a la forme d'un code du pays du téléphone (= faute de frappe). */
function abroadAllowed649(code, country, env = process.env) {
  const mode = String(env.APP_POSTAL_ABROAD_649 || '').trim().toLowerCase();
  if (mode === 'off') return false;
  if (mode === 'wide') return true;
  const re = HOME_POSTAL_649[country];
  return !(re && re.test(String(code || '').toUpperCase().replace(/[\s-]/g, '')));
}
async function geocodePostalAbroad649(code, exceptCountry, info) {
  const key = `*:${exceptCountry}:${code}`;
  if (geoCache.has(key)) return geoCache.get(key);
  try {
    const list = ABROAD_COUNTRIES_649.filter((c) => c !== exceptCountry).map((c) => c.toLowerCase()).join(',');
    // 30/11 (BOB, build 650) — plusieurs réponses demandées, et on garde celle du pays le plus haut dans la liste (États-Unis,
    // France, Canada…) : avec une seule réponse, le gagnant était imprévisible (ZOE : 75011 hors France → Italie).
    const q = new URLSearchParams({ postalcode: code, countrycodes: list, format: 'json', limit: '10', addressdetails: '1' });
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { 'User-Agent': 'HoPetSit/1.0 (contact@hopetsit.com)' }, signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) { if (info) info.failed = true; return null; }
    const arr = await r.json();
    const cands = (Array.isArray(arr) ? arr : []).map((a) => {
      const ad = (a && a.address) || {};
      const city = String(ad.city || ad.town || ad.village || ad.municipality || ad.county || '').trim().slice(0, 80); // ZOE 30/11 — bornée
      const cc = String(ad.country_code || '').toUpperCase();
      return a && a.lat && city && ABROAD_COUNTRIES_649.includes(cc) ? { city, lat: Number(a.lat), lng: Number(a.lon), country: cc } : null;
    }).filter(Boolean).sort((x, y) => ABROAD_COUNTRIES_649.indexOf(x.country) - ABROAD_COUNTRIES_649.indexOf(y.country));
    // 30/11 (ZOE) — `others` : les autres PAYS où ce code existe aussi (« 1000 » = Bruxelles, Lausanne, Lisbonne).
    const seen = new Set();
    const uniq = cands.filter((c) => (seen.has(c.country) ? false : (seen.add(c.country), true)));
    const out = uniq[0] ? { ...uniq[0], others: uniq.slice(1, 5).map((c) => ({ city: c.city, country: c.country })) } : null;
    geoRemember(key, out);
    return out;
  } catch (_) {
    if (info) info.failed = true;
    return null;
  }
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** « 2026-11-20 » est-il un vrai jour du calendrier ? */
function isRealDay(d) {
  if (!DAY_RE.test(String(d || ''))) return false;
  const [y, m, dd] = String(d).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, dd));
  return !Number.isNaN(dt.getTime()) && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === dd;
}
/**
 * 06/11/2026 (NEO, ordre de Daniel « dates obligatoires ») — mesure de FLO (14 j) : 19 demandes sur 45 avec
 * candidats étaient « dates à prévoir » → aucun prix total, jamais de bouton « Payer » (409 DATES_REQUIRED),
 * 0 paiement. Toute NOUVELLE demande du site porte des dates : début et fin (AAAA-MM-JJ, fin = début si absente),
 * jamais avant hier (fuseaux), début ≤ fin. Renvoie null si tout va bien, sinon { status, body } (message traduit).
 * Coupe-circuit : SITE_DATES_REQUIRED_0611=off remet le comportement d'avant (« à prévoir »).
 */
const DATES_MSG = {
  required: { fr: 'Indique les dates de début et de fin : les gardiens en ont besoin pour répondre.', en: 'Enter the start and end dates: sitters need them to reply.' },
  order: { fr: 'La fin doit être après le début.', en: 'The end must be after the start.' },
};
// 1011 (BOB) — message du code postal obligatoire (le site l'affiche tel quel).
const POSTAL_MSG = {
  fr: 'Indique ton code postal : il sert à te proposer les gardiens les plus proches de chez toi.',
  en: 'Enter your ZIP / postal code: we use it to show you the sitters closest to you.',
};
function datesRequired0611(b, lang) {
  if (String(process.env.SITE_DATES_REQUIRED_0611 || '').toLowerCase() === 'off') return null;
  const start = String(b.startDate || '').trim();
  const end = String(b.endDate || start).trim();
  const l = lang === 'en' ? 'en' : 'fr';
  if (!isRealDay(start) || !isRealDay(end)) return { status: 400, body: { error: DATES_MSG.required[l], code: 'DATES_REQUIRED' } };
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);
  if (start < yesterday || end < start) return { status: 400, body: { error: DATES_MSG.order[l], code: 'DATES_INVALID' } };
  return null;
}
/**
 * 663 (NEO, G5 du contrôle de ZOE) — `slot663` envoyé par l'app sans compte pour une PROMENADE avec heure : les champs
 * « créneau » du formulaire connecté { startDate, endDate (instants ISO), dayOnly: false, startDay, endDay
 * (« AAAA-MM-JJ » du lieu), walkDurationMinutes }. Rendu propre, ou null si absent / illisible / incohérent (la demande
 * suit alors les règles d'avant : jour + `timeFrom`). Contrôles : promenade seulement, `dayOnly` faux, durée valide
 * (15 à 300 min par pas de 15), fin = début + durée, jours à un jour au plus du jour UTC de chaque instant (fuseaux),
 * jour de départ = `startDate` du formulaire. Pur.
 */
function readSlot663(b, service) {
  const s = b && b.slot663;
  if (service !== 'promenade' || !s || typeof s !== 'object' || s.dayOnly !== false) return null;
  const start = new Date(s.startDate); const end = new Date(s.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const dur = Number(s.walkDurationMinutes);
  if (!require('../utils/walkDuration').isValidWalkDuration(dur)) return null;
  if (end.getTime() - start.getTime() !== dur * 60000) return null;
  const startDay = String(s.startDay || ''); const endDay = String(s.endDay || '');
  if (!isRealDay(startDay) || !isRealDay(endDay)) return null;
  const near = (day, inst) => Math.abs(Date.parse(`${day}T00:00:00.000Z`) - Date.parse(`${inst.toISOString().slice(0, 10)}T00:00:00.000Z`)) <= 24 * 3600 * 1000;
  if (!near(startDay, start) || !near(endDay, end) || endDay < startDay) return null;
  if (String(b.startDate || '').trim() !== startDay) return null;
  return { startDate: start, endDate: end, startDay, endDay, walkDurationMinutes: dur };
}
function textDate(d, lang) {
  // adLeadDates2310 lit startText/endText écrits « à la main » : on lui donne un format sûr (JJ/MM/AAAA ou MM/DD/YYYY).
  if (!DAY_RE.test(String(d || ''))) return '';
  const [y, m, dd] = String(d).split('-');
  return lang === 'en' ? `${m}/${dd}/${y}` : `${dd}/${m}/${y}`;
}

router.post('/site', async (req, res) => {
  try {
    const b = req.body || {};
    // Champ piège : un robot le remplit, une personne ne le voit pas.
    if (String(b.website || '').trim()) return res.status(400).json({ error: 'ROBOT', code: 'ROBOT' });
    const email = String(b.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ error: 'EMAIL_INVALID', code: 'EMAIL_INVALID' });
    if (TEST_RE.test(email)) return res.status(403).json({ error: 'TEST_ACCOUNT', code: 'TEST_ACCOUNT' });
    // 31/10 (BOB, point 1) — e-mail CANONIQUE : alias « +xxx » retiré (a+1@ = a+2@ = a@) pour le limiteur et le
    // dédoublonnage ; le +test reste refusé au-dessus. Le compte, lui, garde l'adresse telle quelle.
    const canonical = canonicalEmail(email);
    // 1711 (NEO, ordre de Daniel « e-mail d'abord ») — `emailProof` (POST /auth/email-first/check) : la personne a DÉJÀ
    // tapé le bon code pour cette adresse, avant tout envoi du formulaire. Rien n'a été créé jusqu'ici ; avec la preuve,
    // le compte naît vérifié et la demande est PUBLIÉE tout de suite (plus bas). Preuve fausse ou expirée → 400.
    const proofOk = require('../utils/emailProof1711').verifyEmailProof(b.emailProof, email);
    if (b.emailProof && !proofOk) return res.status(400).json({ error: 'EMAIL_PROOF_INVALID', code: 'EMAIL_PROOF_INVALID' });
    const service = AdLead.SERVICES.includes(b.service) ? b.service : '';
    if (!service) return res.status(400).json({ error: 'SERVICE_REQUIRED', code: 'SERVICE_REQUIRED' });
    let country = String(b.country || 'FR').trim().toUpperCase().slice(0, 2);
    const lang = b.lang === 'en' ? 'en' : 'fr';
    // 649 — vraie langue de l'app (9 langues), gardée sur le contact puis sur le compte créé. Inconnue → vide (= `lang`).
    const appLocale649 = (() => { const l = String(b.appLocale || '').trim().toLowerCase().slice(0, 2); return APP_LOCALES_649.includes(l) ? l : ''; })();
    // 0811 (NEO, ordre de Daniel 08/11) — page /demande : la preuve de la boîte est un CODE tapé sur la page même
    // (e-mail « ton code » avec, en filet, le même bouton « Confirmer et publier » qu'aujourd'hui).
    const codeFlow = b.codeFlow === true || b.codeFlow === 'true';
    // 0611 (NEO, ordre de Daniel) — DATES OBLIGATOIRES avant tout le reste (rien créé, aucun e-mail).
    const datesErr = datesRequired0611(b, lang);
    if (datesErr) return res.status(datesErr.status).json(datesErr.body);
    // 653 (04/12/2026, ordre de Daniel « faut repenser ce truc code postal ville pays ») — le LIEU CHOISI par la personne
    // (pays choisi + ville vue à l'écran, GET /geo/place) part avec la demande : `place653 { city, country, lat, lng,
    // postalCode? }`. Il est revérifié plus bas auprès de la même source ; accepté, il fait foi (pays compris) et plus
    // aucune devinette n'est faite (ni « ailleurs », ni 409). Illisible ou non retrouvé → ignoré, règles d'avant.
    // Coupe-circuit : GEO_PLACE_653=off.
    // ZOE 04/12 — pays hors des 18 proposés à l'écran : lieu ignoré (aucune recherche lancée pour un pays quelconque).
    const p653raw = String(process.env.GEO_PLACE_653 || '').trim().toLowerCase() === 'off' ? null : readPlace653(b.place653);
    const p653 = p653raw && require('./geoPlace653').COUNTRIES_653.includes(p653raw.country) ? p653raw : null;
    const postalCode = String((p653 && p653.postalCode) || b.postalCode || '').trim().slice(0, 12);
    let cityIn = String(b.city || '').trim().slice(0, 80);
    if (!postalCode && !cityIn && !p653) return res.status(400).json({ error: 'PLACE_REQUIRED', code: 'PLACE_REQUIRED' });
    // 1011 (BOB, accord de Daniel) — CODE POSTAL OBLIGATOIRE : 43 demandes sur 46 n'en avaient pas, et une ville choisie
    // dans la liste place la demande au centre-ville (gardiens proposés à 8-10 km). Coupe-circuit : SITE_POSTAL_REQUIRED_1011=off.
    if (!postalCode && !p653 && String(process.env.SITE_POSTAL_REQUIRED_1011 || '').toLowerCase() !== 'off') {
      return res.status(400).json({ error: POSTAL_MSG[lang === 'en' ? 'en' : 'fr'], code: 'POSTAL_REQUIRED' });
    }
    if (!emailAllowed(canonical, Date.now(), proofOk ? PER_EMAIL_MAX_PROVEN_650 : PER_EMAIL_MAX)) return res.status(429).json({ error: 'TOO_MANY', code: 'TOO_MANY' });

    const lieu = b.lieu === 'at_sitter' ? 'at_sitter' : 'at_owner';
    // 1011 — précisions facultatives du formulaire (« ＋ Préciser ») : jamais une erreur, l'illisible est ignoré.
    const { cleanTime, toBool } = require('../utils/postExtras1011');
    const budgetN = Number(String(b.budget == null ? '' : b.budget).replace(/\s/g, '').replace(',', '.'));
    const extras1011 = {
      lieu,
      lieuGiven: b.lieu === 'at_sitter' || b.lieu === 'at_owner', // 667 — vraie réponse, pas la valeur par défaut
      timeFrom: cleanTime(b.timeFrom) || '',
      timeTo: cleanTime(b.timeTo) || '',
      noCar: toBool(b.noCar) === true,
      // 639 — facultatifs : « Je fournis la nourriture » (true / false, sinon non précisé) et race (nettoyée, ≤ 60 car.).
      ...(toBool(b.foodProvided) === null ? {} : { foodProvided: toBool(b.foodProvided) }),
      ...(() => { const r = require('../utils/postPet612').cleanBreed(b.breed); return r ? { breed: r } : {}; })(),
      ...(Number.isFinite(budgetN) && budgetN > 0 ? { budget: Math.round(Math.min(budgetN, 100000) * 100) / 100 } : {}),
      // 661 — « Prix de la prestation » du site (montant > 0 seulement) : suivra la demande (adLeads2210.postInputFor).
      ...(Number.isFinite(budgetN) && budgetN > 0 && toBool(b.ownerPriceFixed) === true ? { ownerPriceFixed: true } : {}),
      // 663 (NEO, G5) — promenade avec heure de l'app sans compte : créneau du formulaire connecté (validé).
      ...(() => { const s = readSlot663(b, service); return s ? { slot663: s } : {}; })(),
    };
    const Post = require('../models/Post');
    // 3110 — plus aucun jeton de session renvoyé par cette route : la session s'ouvre par le lien de l'e-mail.

    // Dédoublonnage par e-mail CANONIQUE : un contact déjà publié dont la demande est encore ouverte → la même.
    const [cLocal, cDomain] = canonical.split('@');
    const sameBox = { email: new RegExp(`^${cLocal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\+[^@]*)?@${cDomain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
    const prev = await AdLead.findOne({ ...sameBox, postId: { $ne: null } }).sort({ createdAt: -1 });
    if (prev && prev.ownerId) {
      const post = await Post.findById(prev.postId).select('status hidden hiddenWhy2712 bannedAt').lean();
      const owner = post && post.status !== 'closed' ? await Owner.findById(prev.ownerId) : null;
      // 31/10 16 h 40 (ZOE) — JAMAIS de jeton de session pour un compte qui existe déjà : la seule
      // donnée fournie ici est une adresse e-mail (connue de tous), elle ne prouve rien. La session ne
      // s'ouvre que par le lien reçu dans la boîte (/posts/confirmer?l=…) ou par la connexion normale.
      // 1711 — boîte PROUVÉE par le code : la session peut s'ouvrir ici (même réponse que POST /code/check).
      if (owner && proofOk) {
        const out = await require('./demandeCode0811').publishProven(prev, req, lieu, 'email_first');
        // 650 — la ville et le pays de la demande déjà en ligne (l'app affiche « Placée à <ville> »).
        if (out.status === 200) return res.status(200).json({ id: prev._id, existing: true, city: prev.city || '', country: prev.country || '', ...out.body });
      }
      // 30/11 (ZOE) — jamais `_id` (secret du lien de l'e-mail) à qui n'a pas prouvé la boîte : `publicId`.
      // 27/12 (ZOE) — la demande déjà enregistrée attend encore l'app : le site le dit (« Dernière étape : ouvre l'app »)
      // au lieu d'écrire « en ligne ». Pas de lien secret ici : la boîte n'est pas prouvée.
      if (owner) return res.status(200).json({ id: await AdLead.pageIdOf(prev), postId: String(prev.postId), existing: true, session: 'email', ...(require('../utils/appOnly2712').isWaiting(post) ? { appRequired: true } : {}) });
    }

    // 3110 (ADA, ordre de Daniel) — un brouillon encore en attente de confirmation pour la même boîte (< 24 h) :
    // même brouillon, pas de 2e compte, pas de 2e e-mail (le rappel +24 h s'en charge).
    // 1711 — avec la preuve : les anciens brouillons de cette boîte sont clos (plus de rappel), c'est la demande
    // que la personne vient de remplir qui est publiée.
    if (proofOk) await AdLead.updateMany({ ...sameBox, pendingConfirm: true, postId: null }, { $set: { pendingConfirm: false } });
    const pendingDraft = proofOk ? null : await AdLead.findOne({ ...sameBox, pendingConfirm: true, postId: null, createdAt: { $gte: new Date(Date.now() - 24 * 3600 * 1000) } }).sort({ createdAt: -1 }).lean();
    if (pendingDraft) return res.status(202).json({ id: await AdLead.pageIdOf(pendingDraft), pending: true, existing: true, session: 'email' });

    // Position (demande de Daniel, 31/10 : « sélectionnée par carte pour être précis ») :
    //   1. lat/lng choisis sur la carte par le propriétaire, s'ils sont plausibles (plages valides, pas 0/0) ;
    //      une position hors plage est REFUSÉE (400 POSITION_INVALID) plutôt que corrigée en silence ;
    //   2. sinon code postal → ville + lat/lng (Nominatim) ; 3. sinon ville saisie ; 4. sinon centre de la ville du pays.
    // C'est cette position qui décide des gardiens prévenus et de la distance montrée aux candidats.
    let place653 = null;
    if (p653) {
      try {
        const look = await require('./geoPlace653').lookupPlace653(
          { kind: p653.postalCode ? 'postal' : 'city', q: p653.postalCode || p653.city, country: p653.country }, { withElsewhere: false });
        const same = (x, y) => String(x || '').trim().toLowerCase() === String(y || '').trim().toLowerCase();
        // ZOE 04/12 (contrôle 653) — plusieurs villes du MÊME nom dans le pays (Springfield dans l'Illinois, le Missouri…,
        // Saint-Denis en métropole et à La Réunion) : on garde celle de la SOURCE la plus proche du point vu à l'écran, pas
        // la première de la liste (la demande partait dans le mauvais État). La position retenue reste celle de la source.
        const near = (x) => (x.lat - p653.lat) ** 2 + (x.lng - p653.lng) ** 2;
        const m = look.places.filter((x) => same(x.city, p653.city) && Number.isFinite(x.lat) && Number.isFinite(x.lng))
          .sort((x, y) => near(x) - near(y))[0];
        // retrouvé → la position est celle de la source (jamais celle envoyée) ; source en panne → celle vue à l'écran.
        if (m) place653 = { city: m.city, lat: m.lat, lng: m.lng, country: p653.country };
        else if (look.failed) place653 = { city: p653.city, lat: p653.lat, lng: p653.lng, country: p653.country };
      } catch (_) { place653 = { city: p653.city, lat: p653.lat, lng: p653.lng, country: p653.country }; }
      if (place653) { country = place653.country; cityIn = place653.city; }
      else if (!postalCode && String(process.env.SITE_POSTAL_REQUIRED_1011 || '').toLowerCase() !== 'off') {
        return res.status(400).json({ error: POSTAL_MSG[lang === 'en' ? 'en' : 'fr'], code: 'POSTAL_REQUIRED' });
      }
    }
    const anchor = CITY_ANCHORS[country] || null;
    const hasLat = b.lat !== undefined && b.lat !== null && b.lat !== '';
    const hasLng = b.lng !== undefined && b.lng !== null && b.lng !== '';
    const lat = Number(b.lat); const lng = Number(b.lng);
    let picked = null;
    if (hasLat || hasLng) {
      const ok = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01);
      if (!ok) return res.status(400).json({ error: 'POSITION_INVALID', code: 'POSITION_INVALID' });
      picked = { lat, lng, source: 'map' };
    }
    if (!picked && place653) picked = { lat: place653.lat, lng: place653.lng, source: 'place653' };
    const geoInfo649 = {};
    let geo = !picked && postalCode ? await geocodePostal(postalCode, country, geoInfo649) : null;
    // 29/11/2026 (BOB, contrôle ZOE du build 649) — demande venue de l'APP (page 'app') : elle n'envoie ni ville ni position.
    // Un code postal introuvable plaçait la demande au centre de Paris (ou de New York pour un téléphone réglé États-Unis,
    // alors que la pub tourne sur Seattle et Dallas) et prévenait les mauvais gardiens. On réessaie une fois (Nominatim
    // coupe à 2,5 s), puis on REFUSE avec le même code que « lieu manquant », que l'app sait déjà afficher sur le champ.
    // Le site n'est pas concerné. Coupe-circuit : APP_POSTAL_STRICT_649=off.
    const fromApp649 = String(b.page || '').trim() === 'app';
    // Si la recherche de code postal est elle-même coupée (POSTAL_GEOCODE=off), on ne peut rien vérifier : pas de refus.
    const geocodeOn649 = String(process.env.POSTAL_GEOCODE || '').toLowerCase() !== 'off' && typeof fetch === 'function';
    if (fromApp649 && geocodeOn649 && !picked && !cityIn && postalCode && String(process.env.APP_POSTAL_STRICT_649 || '').toLowerCase() !== 'off') {
      // ZOE 29/11 — on ne REFUSE que si Nominatim a répondu « rien à ce code ». S'il est en panne (429, 5xx, délai),
      // un 2e essai, puis on laisse passer comme avant (ville d'ancrage) : une panne d'OpenStreetMap ne doit jamais
      // empêcher toute l'app de publier.
      if (!geo && geoInfo649.failed) { geoInfo649.failed = false; geo = await geocodePostal(postalCode, country, geoInfo649); }
      // 22/12/2026 (SAM) — cas réel du 16/12 : 76051 (Grapevine, près de Dallas), 2 essais en panne → demande et compte
      // placés à New York, gardiens de Dallas jamais prévenus. Avant de se rabattre sur la ville d'ancrage, une dernière
      // recherche par la source de GET /geo/postal (France : geo.api.gouv.fr ; ailleurs : 5 s au lieu de 2,5 s, et sa
      // mémoire de 12 h, souvent déjà remplie quand l'app a affiché la ville sous le champ). Rien trouvé → comme avant.
      // Coupe-circuit : POSTAL_RESCUE_2212=off.
      if (!geo && geoInfo649.failed && String(process.env.POSTAL_RESCUE_2212 || '').trim().toLowerCase() !== 'off') {
        try {
          const { places } = await require('../utils/geocodePostal2310').postalPlaces(postalCode, country);
          const m = places.find((x) => x.country === country && Number.isFinite(x.lat) && Number.isFinite(x.lng));
          if (m) { geo = { city: m.city, lat: m.lat, lng: m.lng }; geoInfo649.failed = false; }
        } catch (_) { /* jamais bloquant : la demande passe comme avant */ }
      }
      if (!geo && !geoInfo649.failed) {
        // Inconnu dans le pays du téléphone : cherché dans les autres pays (un appel). Trouvé → placé là, pays corrigé.
        const abroadInfo = {};
        const canConfirm650 = b.canConfirmPlace === true || b.canConfirmPlace === 'true';
        const abroad = abroadAllowed649(postalCode, country) ? await geocodePostalAbroad649(postalCode, country, abroadInfo) : null;
        // 30/11/2026 (ZOE, contrôle du build 650) — le code existe dans PLUSIEURS pays (mesuré : téléphone France + « 1000 »
        // → placé d'office à Bruxelles, alors que c'est aussi Lausanne et Lisbonne) : on ne tranche pas seul quand l'app
        // sait poser la question. `alternatives` = les autres pays possibles (pour un prochain build : « non, ailleurs »).
        // Et même quand il n'existe que dans UN autre pays : vu à l'écran, téléphone France + « 99999 » (code tapé au hasard)
        // → placé d'office à « Muskingum County » (Ohio), compte créé en dollars, « tu as déjà une demande en ligne »
        // ensuite. Dès que l'app sait poser la question, AUCUNE demande n'est placée hors du pays du téléphone sans un
        // « Oui, c'est là ». APP_POSTAL_ASK_650=off : placement direct quand un seul pays est possible (réglage du 29/11).
        const askAlways650 = String(process.env.APP_POSTAL_ASK_650 || '').trim().toLowerCase() !== 'off';
        if (abroad && canConfirm650 && (askAlways650 || (abroad.others && abroad.others.length))) {
          return res.status(409).json({ error: 'POSTAL_ELSEWHERE', code: 'POSTAL_ELSEWHERE', suggestion: { city: abroad.city, country: abroad.country, postalCode }, ...(abroad.others && abroad.others.length ? { alternatives: abroad.others } : {}) });
        }
        if (abroad) { geo = { city: abroad.city, lat: abroad.lat, lng: abroad.lng }; country = abroad.country; }
        // 30/11/2026 (BOB, build 650, demande de Daniel) — le code A la forme d'un code du pays du téléphone mais n'y existe
        // pas (faute de frappe… ou téléphone réglé France utilisé à Dallas, 75201). On ne tranche plus seul : si l'app sait
        // poser la question (`canConfirmPlace`, build ≥ 650), on cherche ailleurs et on lui PROPOSE le lieu, sans rien créer.
        // « Oui, c'est là » = la même demande renvoyée avec `country` = le pays proposé ; la preuve e-mail reste valable.
        if (!geo && !abroadAllowed649(postalCode, country) && canConfirm650
          && String(process.env.APP_POSTAL_ABROAD_649 || '').trim().toLowerCase() !== 'off') {
          const sug = await geocodePostalAbroad649(postalCode, country, {});
          if (sug) return res.status(409).json({ error: 'POSTAL_ELSEWHERE', code: 'POSTAL_ELSEWHERE', suggestion: { city: sug.city, country: sug.country, postalCode }, ...(sug.others && sug.others.length ? { alternatives: sug.others } : {}) });
        }
        // Recherche à l'étranger en panne : on ne peut pas trancher → refus comme avant (le code est inconnu chez lui).
        if (!geo) return res.status(400).json({ error: 'PLACE_REQUIRED', code: 'PLACE_REQUIRED', reason: 'POSTAL_UNKNOWN' });
      }
      if (!geo) logger.warn(`[adLeadsSite3110] recherche du code postal en panne (${country}) : demande de l'app acceptée sans vérification`);
    }
    // 02/12/2026 (BOB, question de Daniel « pourquoi USA alors que c'est Paris ? ») — téléphone réglé anglais / États-Unis
    // utilisé en France : le code 92390 (Villeneuve-la-Garenne) existe AUSSI en Californie → demande publiée à Temecula,
    // compte en dollars, aucun gardien parisien prévenu (cas réel, Maria). Le réglage US d'un téléphone ne dit pas où vit
    // la personne. Quand l'app sait poser la question et que le code existe aussi en France, on demande : proposition =
    // le lieu américain, « Non, ailleurs » = le lieu français. Une seule fois par e-mail + code (30 min) : la réponse
    // « oui, aux USA » repart avec country US et ne doit pas reboucler. Recherche française en panne → rien ne change.
    // Coupe-circuit : APP_POSTAL_US_FR_652=off.
    // 652 (PAM, 02/12) — ville CHOISIE par la personne dans l'app, parmi celles que GET /geo/postal a renvoyées pour ce
    // code (« 📍 Ville, Pays » sous le champ). `placePicked` = touchée dans une liste de plusieurs villes. Jamais une
    // position : seulement un nom, accepté plus bas s'il fait partie des villes connues de ce code. APP_PLACE_CITY_652=off.
    const placeCityOn652 = String(process.env.APP_PLACE_CITY_652 || '').trim().toLowerCase() !== 'off';
    const placeCity652 = placeCityOn652 ? String(b.placeCity || '').trim().slice(0, 80) : '';
    const samePlace652 = (a, z) => String(a || '').trim().toLowerCase() === String(z || '').trim().toLowerCase();
    const placePicked652 = !!placeCity652 && (b.placePicked === true || b.placePicked === 'true');
    if (fromApp649 && geocodeOn649 && geo && country === 'US' && !picked && !cityIn && postalCode
      && (b.canConfirmPlace === true || b.canConfirmPlace === 'true')
      && !(placePicked652 && geo && samePlace652(placeCity652, geo.city))
      && String(process.env.APP_POSTAL_US_FR_652 || '').trim().toLowerCase() !== 'off'
      && HOME_POSTAL_649.FR.test(postalCode.replace(/[\s-]/g, ''))
      && !usFrAsked652(`${canonical}|${postalCode}`)) {
      const fr = await geocodePostal(postalCode, 'FR', {});
      if (fr) {
        usFrRemember652(`${canonical}|${postalCode}`);
        return res.status(409).json({ error: 'POSTAL_ELSEWHERE', code: 'POSTAL_ELSEWHERE', suggestion: { city: geo.city, country: 'US', postalCode }, alternatives: [{ city: fr.city, country: 'FR' }] });
      }
    }
    let place = (picked ? { city: cityIn || (geo && geo.city) || (anchor ? anchor.city : ''), lat: picked.lat, lng: picked.lng } : null)
      || geo
      || (cityIn ? { city: cityIn, ...(anchor ? { lat: anchor.lat, lng: anchor.lng } : {}) } : null)
      || (anchor ? { city: anchor.city, lat: anchor.lat, lng: anchor.lng } : null);
    if (!place || !place.city) return res.status(400).json({ error: 'PLACE_REQUIRED', code: 'PLACE_REQUIRED' });
    // 652 — la ville choisie remplace celle de Nominatim si elle fait partie des villes de CE code dans CE pays (même
    // source que GET /geo/postal, en cache) ; sa position aussi quand la source la donne. Sinon : rien ne change.
    if (placeCity652 && geo && place === geo && postalCode && !samePlace652(placeCity652, geo.city)) {
      try {
        const { places } = await require('../utils/geocodePostal2310').postalPlaces(postalCode, country);
        const m = places.find((x) => x.country === country && samePlace652(x.city, placeCity652));
        if (m) place = { city: m.city, lat: Number.isFinite(m.lat) ? m.lat : geo.lat, lng: Number.isFinite(m.lng) ? m.lng : geo.lng };
      } catch (_) { /* jamais bloquant : la ville de Nominatim reste */ }
    }

    const campaign = String(b.campaign || '').trim().slice(0, 40) || (country === 'US' ? 'nyc_owners' : 'paris_owners');
    // 31/10 (BOB, point 1 — SÉCURITÉ) — COMPTE DÉJÀ EXISTANT : un inconnu qui connaît l'adresse ne doit pas pouvoir
    // publier une demande au nom de ce compte ni faire prévenir les gardiens. La demande est donc gardée en
    // BROUILLON (contact enregistré, rien publié, aucun gardien prévenu) et un e-mail « confirme ta demande » part
    // vers la boîte : le clic (/posts/confirmer?l=…, route /ad-leads/:id/confirm) publie ET ouvre la session.
    const existingOwner = await Owner.findOne({ email }).select('_id name status').lean();
    // 30/11 (ZOE, contrôle du build 650) — compte suspendu ou banni : la preuve de la boîte (code, Google, Apple) ne lui
    // fait rien publier (avant : demande créée et gardiens prévenus ; seule la session était refusée ensuite).
    if (existingOwner && ['suspended', 'banned'].includes(existingOwner.status)) return res.status(403).json({ error: 'ACCOUNT_BLOCKED', code: 'ACCOUNT_BLOCKED' });
    if (proofOk) {
      // 1711 — « E-MAIL D'ABORD » : boîte déjà prouvée → contact créé, compte propriétaire créé (ou repris) et
      // marqué vérifié, demande publiée et gardiens prévenus dans la même requête. Même réponse que /code/check.
      const lead = await AdLead.create({
        metaLeadId: `site:${crypto.randomBytes(12).toString('hex')}`,
        source: 'site', campaign, page: String(b.page || '').trim().slice(0, 120), postalCode,
        positionSource: picked ? (picked.source === 'place653' ? 'place' : 'map') : geo ? 'postal' : cityIn ? 'city' : 'anchor',
        ...extras1011,
        email, firstName: String(b.firstName || '').trim().slice(0, 60) || String((existingOwner && existingOwner.name) || '').split(' ')[0] || '',
        city: place.city, ...(Number.isFinite(place.lat) && Number.isFinite(place.lng) ? { lat: place.lat, lng: place.lng } : {}),
        country, lang, appLocale: appLocale649, service, animal: AdLead.ANIMALS.includes(b.animal) ? b.animal : 'autre', quand: 'plus_tard',
        startText: textDate(b.startDate, lang), endText: textDate(b.endDate || b.startDate, lang),
        ...([1, 2].includes(Number(b.visitsPerDay)) ? { visitsPerDay: Number(b.visitsPerDay) } : {}),
        ...(() => { const tp = b.targetProvider && typeof b.targetProvider === 'object' ? b.targetProvider : null; const role = tp && String(tp.role || '').toLowerCase(); const id = tp && String(tp.id || ''); return role && ['sitter', 'walker'].includes(role) && /^[a-f0-9]{24}$/i.test(id) ? { targetRole: role, targetId: id } : {}; })(),
      });
      const out = await require('./demandeCode0811').publishProven(lead, req, lieu, 'email_first');
      if (out.status !== 200) {
        // createPost a refusé : pas de contact fantôme, et le compte éventuellement créé n'est jamais laissé
        // « non vérifié » (la boîte EST prouvée).
        await AdLead.deleteOne({ _id: lead._id });
        try { await require('../controllers/authController').markVerifiedAcrossRoles(email, 'email_first'); } catch (_) { /* jamais bloquant */ }
        return res.status(out.status).json(out.body);
      }
      return res.status(200).json({ id: lead._id, existing: false, pending: false, accountCreated: !existingOwner, country, city: place.city, ...out.body });
    }
    if (existingOwner) {
      const draft = await AdLead.create({
        metaLeadId: `site:${crypto.randomBytes(12).toString('hex')}`,
        source: 'site', campaign, page: String(b.page || '').trim().slice(0, 120), postalCode,
        positionSource: picked ? (picked.source === 'place653' ? 'place' : 'map') : geo ? 'postal' : cityIn ? 'city' : 'anchor',
        pendingConfirm: true,
        ...extras1011,
        email, firstName: String(b.firstName || '').trim().slice(0, 60) || String(existingOwner.name || '').split(' ')[0] || '',
        city: place.city, ...(Number.isFinite(place.lat) && Number.isFinite(place.lng) ? { lat: place.lat, lng: place.lng } : {}),
        country, lang, appLocale: appLocale649, service, animal: AdLead.ANIMALS.includes(b.animal) ? b.animal : 'autre', quand: 'plus_tard',
        startText: textDate(b.startDate, lang), endText: textDate(b.endDate || b.startDate, lang),
        ...([1, 2].includes(Number(b.visitsPerDay)) ? { visitsPerDay: Number(b.visitsPerDay) } : {}),
        ...(() => { const tp = b.targetProvider && typeof b.targetProvider === 'object' ? b.targetProvider : null; const role = tp && String(tp.role || '').toLowerCase(); const id = tp && String(tp.id || ''); return role && ['sitter', 'walker'].includes(role) && /^[a-f0-9]{24}$/i.test(id) ? { targetRole: role, targetId: id } : {}; })(),
      });
      if (codeFlow) {
        // 0811 — compte déjà existant : même brouillon, mais l'e-mail porte le code (+ le bouton en filet).
        const { startCodeFlow } = require('./demandeCode0811');
        const c = await startCodeFlow(draft);
        if (c.emailSent) { draft.siteEmailAt = new Date(); await draft.save(); }
        return res.status(202).json({ id: await AdLead.pageIdOf(draft), pending: true, existing: false, session: 'email', code: c.emailSent });
      }
      // 3110 (ADA) — texte « Quelqu'un vient de préparer… » (LEO) servi par le helper commun de adLeads2210.
      try {
        const { sendConfirmEmail } = require('./adLeads2210');
        await sendConfirmEmail(draft, 'existing');
        draft.siteEmailAt = new Date();
        await draft.save();
      } catch (e) {
        logger.warn(`[adLeadsSite3110] e-mail « confirme » non envoyé : ${e && e.message}`);
      }
      return res.status(202).json({ id: await AdLead.pageIdOf(draft), pending: true, existing: false, session: 'email' });
    }

    const lead = await AdLead.create({
      metaLeadId: `site:${crypto.randomBytes(12).toString('hex')}`,
      source: 'site',
      campaign,
      page: String(b.page || '').trim().slice(0, 120),
      postalCode,
      positionSource: picked ? (picked.source === 'place653' ? 'place' : 'map') : geo ? 'postal' : cityIn ? 'city' : 'anchor',
      email,
      firstName: String(b.firstName || '').trim().slice(0, 60),
      city: place.city,
      ...(Number.isFinite(place.lat) && Number.isFinite(place.lng) ? { lat: place.lat, lng: place.lng } : {}),
      country,
      lang,
      appLocale: appLocale649,
      service,
      ...extras1011,
      animal: AdLead.ANIMALS.includes(b.animal) ? b.animal : 'autre',
      quand: 'plus_tard',
      startText: textDate(b.startDate, lang),
      endText: textDate(b.endDate || b.startDate, lang),
      ...([1, 2].includes(Number(b.visitsPerDay)) ? { visitsPerDay: Number(b.visitsPerDay) } : {}),
      // Cible facultative { role, id } (profil public / épingle) : validée plus loin par createPost.
      ...(() => { const tp = b.targetProvider && typeof b.targetProvider === 'object' ? b.targetProvider : null; const role = tp && String(tp.role || '').toLowerCase(); const id = tp && String(tp.id || ''); return role && ['sitter', 'walker'].includes(role) && /^[a-f0-9]{24}$/i.test(id) ? { targetRole: role, targetId: id } : {}; })(),
    });

    // 3110 (ADA, ORDRE DE DANIEL 31/10 : « au moins l'e-mail vérifié, pour de vraies demandes suivies ») —
    // NOUVEAU compte : plus de publication immédiate. Compte propriétaire NON vérifié + brouillon + e-mail
    // « un clic pour publier ta demande » ; le clic (/ad-leads/:id/confirm) vérifie l'e-mail, publie et
    // prévient les gardiens. Réponse 202 { pending } : le site affiche « vérifie ta boîte mail ».
    if (codeFlow) {
      // 0811 — NOUVEAU compte (NON vérifié) + brouillon + e-mail « ton code » (code + bouton) ; rien publié avant le code.
      const { startCodeFlow } = require('./demandeCode0811');
      const c = await startCodeFlow(lead);
      if (c.emailSent) { lead.siteEmailAt = new Date(); await lead.save(); }
      return res.status(202).json({ id: await AdLead.pageIdOf(lead), pending: true, existing: false, session: 'email', code: c.emailSent });
    }
    const { draftLead } = require('./adLeads2210');
    const d = await draftLead(lead, { variant: 'new' });
    if (d.emailSent) { lead.siteEmailAt = new Date(); await lead.save(); }
    return res.status(202).json({ id: await AdLead.pageIdOf(lead), pending: true, existing: false, session: 'email' });
  } catch (e) {
    logger.error('[adLeadsSite3110] failed', e);
    return res.status(500).json({ error: 'Unable to publish.' });
  }
});

module.exports = router;
module.exports._resetForTest = () => { recent.clear(); geoCache.clear(); usFrAsks652.clear(); };
module.exports._abroadAllowed649 = abroadAllowed649;
module.exports._readPlace653 = readPlace653;
module.exports.datesRequired0611 = datesRequired0611; // 0611 — testable à part
module.exports._readSlot663 = readSlot663; // 663 — testable à part
