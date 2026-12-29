'use strict';

/**
 * 19/12/2026 (BOB, Daniel : « il faut des protections contre ce genre de personnes, on ne peut pas surveiller toute la
 * journée ») — note de risque d'un PROPRIÉTAIRE d'après ses messages. Fonctions PURES.
 *
 * Cas réels : Kate, gabby varella, rose, gabby white. Toujours le même procédé : un compte sans demande écrit la même
 * chose à plusieurs gardiens, puis réclame leur numéro pour continuer hors de l'app (faux chèque ensuite).
 *
 *   contournement du masquage (« envoie ton numéro en lettres »)                3
 *   passer sur Telegram, WhatsApp… ou payer par Zelle, carte cadeau, chèque…    2
 *   même texte à 3 / 5 personnes                                                1 / 3   (avant le 29/12 : 3 / 5 / 10 → 1 / 2 / 3)
 *   numéro réclamé à 2 / 4 personnes (ou à 1, avec une autre messagerie)        1 / 2
 *   a déjà publié une demande ou payé une réservation                          −2 (et l'envoi en masse ne compte pas)
 * À PAUSE_AT ou plus : ses messages sont mis en pause, Daniel décide.
 *
 * 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, durcis ») — 3e compte « Gabby » (28/12) : mêmes phrases que les deux
 * premiers, MAIS plus aucune demande de numéro dans les premiers messages, et une demande publiée à la seconde de
 * l'inscription (l'app fait « publier d'abord » depuis le build 649). Le même texte est parti à 11 gardiens et
 * promeneurs de trois États en 6 h 30, sans aucune alerte : avoir une demande publiée suffisait pour être « connu »,
 * et l'envoi en masse d'un « connu » ne comptait pas. Presque tout nouveau propriétaire a désormais une demande.
 * Désormais :
 *   - « connu » = il a PAYÉ une réservation (services/chatPause1912.knownOwners) ; une demande publiée, une
 *     candidature reçue ou une réservation jamais payée ne suffisent plus ;
 *   - le même texte envoyé à MASS_PAUSE personnes (5) suffit pour la pause ;
 *   - ne comptent dans « le même texte » que les personnes qui n'ont PAS candidaté chez lui (`solicited` posé par
 *     l'appelant) : répondre la même phrase à ses candidats est normal.
 * Contrepartie acceptée par Daniel : un vrai propriétaire qui écrit la même phrase à 5 gardiens qui ne lui ont rien
 * proposé est mis en pause aussi (Daniel reçoit l'e-mail et décide ; une fois débloqué il n'est plus jamais repris).
 * Réglage sans republier : CHAT_MASS_PAUSE_2912=<nombre> (5 par défaut ; 10 = l'ancien seuil, exactement).
 */
const { detectSuspect, normalizeMass } = require('./suspectMessages1711');

const PAUSE_AT = 3;
/**
 * 29/12/2026, 2e retouche (ordre de Daniel : « fais-le de suite ») — un prénom glissé en tête (« Hello Sarah, do you
 * have… ») suffisait à échapper au « même texte » : la salutation est retirée par normalizeMass, mais « sarah do you
 * have… » et « victoria do you have… » restaient deux textes différents (relevé du contrôle de ZOE).
 * Clés de comparaison d'un message : son texte normalisé, puis ce même texte privé de son 1er mot, puis de ses 2
 * premiers mots, tant que ce qui reste est encore une vraie phrase (4 mots et 20 caractères au moins : « how are you »
 * ne se compare pas sans son début). Deux messages sont « le même texte » dès qu'ils partagent une clé : la version
 * avec prénom rejoint ainsi la version sans prénom. Retour à l'ancienne lecture : CHAT_MASS_PREFIX_2912=off.
 */
const prefixOn = () => String(process.env.CHAT_MASS_PREFIX_2912 || '').trim().toLowerCase() !== 'off';
function massKeys(text) {
  const n = normalizeMass(text);
  if (n.length < 12) return [];
  const keys = [n];
  if (!prefixOn()) return keys;
  const words = n.split(' ');
  for (const drop of [1, 2]) {
    const rest = words.slice(drop);
    const tail = rest.join(' ');
    if (rest.length >= 4 && tail.length >= 20) keys.push(tail);
  }
  return keys;
}

/** Nombre de personnes recevant le même texte qui suffit, seul, pour la pause. Lu à chaque appel. */
const massPauseAt = () => { const n = parseInt(process.env.CHAT_MASS_PAUSE_2912, 10); return Number.isInteger(n) && n >= 3 ? n : 5; };
const WINDOW_DAYS = 14;
// PayPal, virement et espèces sont des questions normales d'un vrai client : seuls les moyens d'arnaque comptent.
const SCAM_PAYMENTS = new Set(['Zelle', 'Cash App', 'Venmo', 'Western Union / MoneyGram', 'Carte cadeau', 'Crypto', 'Chèque']);

const flat = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'").toLowerCase();

const NUM = "(?:numbers?|digits|phone|cell|#|numeros?|telefono|numero|nummer|telefon\\w*|telephone)";
const IN_WORDS = '(?:in (?:words?|letters?|text)\\b|en (?:toutes )?lettres\\b|en (?:letras|palabras)\\b|in (?:lettere|parole)\\b|in (?:worten|buchstaben)\\b|por extenso\\b|em (?:letras|palavras)\\b)';
const DODGE = [
  new RegExp(`${NUM}.{0,30}${IN_WORDS}`),
  new RegExp(`\\b(?:write|type|send|put|ecris|envoie|escribe|manda|scrivi|schreib)\\b.{0,30}${IN_WORDS}.{0,30}${NUM}`),
  new RegExp(`\\bspell(?:ing)? (?:out )?(?:your |the |ur )?(?:phone )?${NUM}`),
  new RegExp(`\\b(?:space|spaces|dots|dashes) between (?:the |each )?(?:numbers?|digits)\\b`),
];
const ASKS_NUMBER = [
  /\bwhat(?:'?s| is) (?:your|ur) (?:(?:phone|cell|mobile) )?(?:number|#)/,
  /\bhave (?:a|an|your|any) (?:(?:phone|cell|mobile|whatsapp) )?(?:number|#)/,
  /\b(?:send|give|share|drop|get|text|need|have)\b.{0,15}\b(?:your|ur) (?:your )?(?:(?:phone|cell|mobile|contact) )?(?:number|#|digits|contact\b)(?! of)/,
  /(?:number|#) (?:we|i|you) can (?:talk|text|call|reach|contact)/,
  /\b(?:ton|votre) (?:num\b|numero|tel\b|telephone)/,
  /\b(?:tu|su) (?:numero|telefono|whatsapp)\b/,
  /\b(?:il tuo|tuo) (?:numero|telefono)\b/,
  /\bdeine (?:handy|telefon)?nummer\b/,
];

/** Signaux d'UN message. */
function signalsOf(text) {
  const t = flat(text);
  const s = detectSuspect(text, 'owner');
  return {
    dodge: DODGE.some((re) => re.test(t)),
    asksNumber: ASKS_NUMBER.some((re) => re.test(t)),
    offApp: !!s && (s.apps.length > 0 || s.payments.some((p) => SCAM_PAYMENTS.has(p))),
  };
}

/**
 * @param {Array<{conversationId, body, solicited?}>} messages ses messages des WINDOW_DAYS derniers jours, le nouveau
 *        compris ; `solicited: true` = conversation avec quelqu'un qui a candidaté chez lui (hors « même texte »)
 * @param {boolean} known il a payé une réservation
 * @returns {{score:number, pause:boolean, reasons:string[]}}
 */
function riskOf(messages, known = false) {
  const asked = new Set(); const offApp = new Set(); let dodge = false; const texts = new Map();
  for (const m of messages || []) {
    const conv = String(m.conversationId); const s = signalsOf(m.body);
    if (s.dodge) dodge = true;
    if (s.asksNumber || s.dodge) asked.add(conv);
    if (s.offApp) offApp.add(conv);
    if (m.solicited !== true) { for (const k of massKeys(m.body)) { if (!texts.has(k)) texts.set(k, new Set()); texts.get(k).add(conv); } }
  }
  const same = known ? 0 : Math.max(0, ...[...texts.values()].map((x) => x.size));
  let score = 0; const reasons = [];
  const add = (n, why) => { score += n; reasons.push(why); };
  if (dodge) add(3, 'demande d\'écrire le numéro en lettres pour contourner le masquage');
  if (offApp.size) add(2, 'demande de passer sur une autre messagerie ou de payer hors de l\'app');
  if (same >= 3) add(same >= massPauseAt() ? 3 : (same >= 5 ? 2 : 1), `même texte envoyé à ${same} personnes`);
  if (asked.size >= 2 || (asked.size && offApp.size)) add(asked.size >= 4 ? 2 : 1, `numéro réclamé à ${asked.size} personne${asked.size > 1 ? 's' : ''}`);
  if (known) score = Math.max(0, score - 2);
  else if (score) reasons.push('aucune réservation payée');
  return { score, pause: score >= PAUSE_AT, reasons };
}

module.exports = { signalsOf, riskOf, PAUSE_AT, WINDOW_DAYS, massPauseAt, massKeys };
