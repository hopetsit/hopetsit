'use strict';

/**
 * 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, ferme-les » ; trouvé par ZOE le même jour) — LES CODES À 6 CHIFFRES
 * N'AVAIENT PAS DE LIMITE D'ESSAIS PAR BOÎTE.
 *
 * POST /auth/verify (code de vérification, valable 24 h) et POST /auth/verify-password-reset-otp (mot de passe oublié)
 * acceptaient autant de codes faux qu'on voulait : seule la limite par adresse internet (12 ou 30 demandes par minute)
 * freinait, et elle ne gêne pas quelqu'un qui change d'adresse. Mesure de ZOE : 25 codes faux sans blocage, puis le bon
 * code rend la session du compte.
 *
 * Ici : un compteur d'essais FAUX par boîte e-mail et par usage, quel que soit l'appareil ou l'adresse internet :
 *   - 5 essais faux par heure, 15 par 24 heures ; au-delà la boîte attend (429 TOO_MANY_TRIES). Pas de palier de
 *     24 heures pour le mot de passe oublié (contrôle de ZOE : un tiers aurait empêché quelqu'un de refaire son mot de
 *     passe indéfiniment avec 15 essais par jour) : une heure d'attente au plus ;
 *   - le code n'est PAS effacé quand la limite tombe : la boîte attend, le même code reste bon après l'attente ;
 *   - l'essai est COMPTÉ AVANT la lecture en base (`take`), et rendu seulement s'il s'avère bon (`giveBack`) ou sans
 *     objet : dix essais envoyés en même temps ne passent plus tous (la rafale contournait le compteur
 *     « e-mail d'abord », routes/emailFirst1711).
 * En mémoire (une seule instance du serveur) : un redémarrage remet les compteurs à zéro, comme ceux d'« e-mail d'abord ».
 * Coupe-circuit sans republier : CODE_TRIES_2912=off.
 */

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MAX_HOUR = 5;
const MAX_DAY = 15;
const MAX_KEYS = 20000;
const NO_DAY_CAP = new Set(['password_reset', 'reset_probe']);

const tries = new Map(); // « usage:boîte » → [horodatages des essais faux, ou réservés]

const on = () => String(process.env.CODE_TRIES_2912 || '').trim().toLowerCase() !== 'off';

/** a.b+alias@gmail.com → a.b@gmail.com : la même boîte, le même compteur. */
function keyOf(purpose, email) {
  const [local, domain] = String(email || '').trim().toLowerCase().split('@');
  return `${String(purpose || '')}:${domain ? `${local.split('+')[0]}@${domain}` : local}`;
}

function listOf(key, now) {
  const list = (tries.get(key) || []).filter((t) => now - t < DAY_MS);
  if (list.length) tries.set(key, list); else tries.delete(key);
  if (tries.size > MAX_KEYS) { for (const k of tries.keys()) { if (tries.size <= MAX_KEYS * 0.8) break; tries.delete(k); } }
  return list;
}

/** Secondes à attendre avant le prochain essai (0 = on peut essayer). Ne compte rien. */
function waitFor(purpose, email, now = Date.now()) {
  if (!on()) return 0;
  const list = listOf(keyOf(purpose, email), now);
  const inHour = list.filter((t) => now - t < HOUR_MS);
  let until = 0;
  if (!NO_DAY_CAP.has(String(purpose)) && list.length >= MAX_DAY) until = Math.max(until, list[list.length - MAX_DAY] + DAY_MS);
  if (inHour.length >= MAX_HOUR) until = Math.max(until, inHour[inHour.length - MAX_HOUR] + HOUR_MS);
  return until > now ? Math.ceil((until - now) / 1000) : 0;
}

/**
 * Réserve UN essai, tout de suite (aucune attente entre le contrôle et le compte).
 * @returns {{ok: true, ticket: number} | {ok: false, retryAfter: number}}
 */
function take(purpose, email, now = Date.now()) {
  if (!on()) return { ok: true, ticket: 0 };
  const retryAfter = waitFor(purpose, email, now);
  if (retryAfter > 0) return { ok: false, retryAfter };
  const key = keyOf(purpose, email);
  const list = listOf(key, now);
  // Deux essais dans la même milliseconde gardent chacun leur ticket.
  let ticket = now;
  while (list.includes(ticket)) ticket += 0.001;
  list.push(ticket);
  tries.set(key, list);
  return { ok: true, ticket };
}

/** Rend l'essai réservé : le code était bon, ou il n'y avait rien à essayer (pas de code, code expiré). */
function giveBack(purpose, email, ticket) {
  if (!ticket) return;
  const key = keyOf(purpose, email);
  const list = tries.get(key);
  if (!list) return;
  const i = list.indexOf(ticket);
  if (i >= 0) list.splice(i, 1);
  if (!list.length) tries.delete(key);
}

/** Essais faux encore possibles dans l'heure (pour le message). */
function left(purpose, email, now = Date.now()) {
  if (!on()) return MAX_HOUR;
  const list = listOf(keyOf(purpose, email), now);
  const hour = MAX_HOUR - list.filter((t) => now - t < HOUR_MS).length;
  return Math.max(0, NO_DAY_CAP.has(String(purpose)) ? hour : Math.min(hour, MAX_DAY - list.length));
}

/** Bon code : la boîte repart de zéro. */
function clear(purpose, email) { tries.delete(keyOf(purpose, email)); }

/** Tests seulement. */
function resetAll() { tries.clear(); }

const refusal = (retryAfter) => ({
  status: 429,
  body: { error: 'Too many wrong codes. Please wait before trying again.', code: 'TOO_MANY_TRIES', retryAfter },
});

module.exports = { on, take, giveBack, waitFor, left, clear, refusal, resetAll, keyOf, MAX_HOUR, MAX_DAY };
