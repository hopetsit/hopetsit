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
 *   même texte à 3 / 5 / 10 personnes                                           1 / 2 / 3
 *   numéro réclamé à 2 / 4 personnes (ou à 1, avec une autre messagerie)        1 / 2
 *   a déjà une demande publiée, une candidature ou une réservation             −2 (et l'envoi en masse ne compte pas)
 * À PAUSE_AT ou plus : ses messages sont mis en pause, Daniel décide.
 */
const { detectSuspect, normalizeMass } = require('./suspectMessages1711');

const PAUSE_AT = 3;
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
 * @param {Array<{conversationId, body}>} messages ses messages des WINDOW_DAYS derniers jours, le nouveau compris
 * @param {boolean} known demande publiée, candidature reçue ou réservation
 * @returns {{score:number, pause:boolean, reasons:string[]}}
 */
function riskOf(messages, known = false) {
  const asked = new Set(); const offApp = new Set(); let dodge = false; const texts = new Map();
  for (const m of messages || []) {
    const conv = String(m.conversationId); const s = signalsOf(m.body);
    if (s.dodge) dodge = true;
    if (s.asksNumber || s.dodge) asked.add(conv);
    if (s.offApp) offApp.add(conv);
    const n = normalizeMass(m.body);
    if (n.length >= 12) { if (!texts.has(n)) texts.set(n, new Set()); texts.get(n).add(conv); }
  }
  const same = known ? 0 : Math.max(0, ...[...texts.values()].map((x) => x.size));
  let score = 0; const reasons = [];
  const add = (n, why) => { score += n; reasons.push(why); };
  if (dodge) add(3, 'demande d\'écrire le numéro en lettres pour contourner le masquage');
  if (offApp.size) add(2, 'demande de passer sur une autre messagerie ou de payer hors de l\'app');
  if (same >= 3) add(same >= 10 ? 3 : (same >= 5 ? 2 : 1), `même texte envoyé à ${same} personnes`);
  if (asked.size >= 2 || (asked.size && offApp.size)) add(asked.size >= 4 ? 2 : 1, `numéro réclamé à ${asked.size} personne${asked.size > 1 ? 's' : ''}`);
  if (known) score = Math.max(0, score - 2);
  else if (score) reasons.push('aucune demande publiée');
  return { score, pause: score >= PAUSE_AT, reasons };
}

module.exports = { signalsOf, riskOf, PAUSE_AT, WINDOW_DAYS };
