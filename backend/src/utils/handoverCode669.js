'use strict';
/**
 * 669 (19/12/2026, cas réel d'Alex et Craig) — le propriétaire n'avait son code de remise NULLE PART dans nos e-mails, et pas
 * l'app : le gardien a attendu un jour. Le code est maintenant écrit dans ses e-mails et ses notifications :
 * paiement confirmé, remise dans 30 min, remise non validée, « {prénom} demande ton code ».
 *   · jamais envoyé au prestataire, jamais enregistré dans `data` ;
 *   · plus écrit une fois la garde démarrée. Coupe-circuit : HANDOVER_CODE_EMAIL_669=off.
 */
const logger = require('./logger');

const TYPES = new Set(['booking_paid_owner', 'handover_pickup_soon', 'handover_pickup_overdue', 'handover_code_669']);
const T = {
  fr: ['Ton code de remise', 'Donne-le à {name} seulement quand ton animal est avec {name}, sur place ou par message. Garde-le : c’est le même au retour.', 'Ton code : {code}'],
  en: ['Your handover code', 'Give it to {name} only once your pet is with {name}, in person or by message. Keep it: it’s the same code for the return.', 'Your code: {code}'],
  es: ['Tu código de entrega', 'Dáselo a {name} solo cuando tu mascota esté con {name}, en persona o por mensaje. Guárdalo: es el mismo para la vuelta.', 'Tu código: {code}'],
  de: ['Dein Übergabecode', 'Gib ihn {name} erst, wenn dein Tier bei {name} ist, vor Ort oder per Nachricht. Bewahre ihn auf: Er gilt auch für die Rückgabe.', 'Dein Code: {code}'],
  it: ['Il tuo codice di consegna', 'Dallo a {name} solo quando il tuo animale è con {name}, di persona o per messaggio. Conservalo: è lo stesso al ritorno.', 'Il tuo codice: {code}'],
  pt: ['O teu código de entrega', 'Dá-o a {name} só quando o teu animal estiver com {name}, em pessoa ou por mensagem. Guarda-o: é o mesmo no regresso.', 'O teu código: {code}'],
  ko: ['내 인계 코드', '반려동물이 {name}님과 함께 있을 때만 직접 또는 메시지로 알려 주세요. 돌아올 때도 같은 코드이니 보관해 주세요.', '내 코드: {code}'],
  ja: ['お預けコード', 'ペットが{name}さんのもとにいるときだけ、直接またはメッセージで伝えてください。お迎えのときも同じコードなので保管してください。', 'コード：{code}'],
  pl: ['Twój kod przekazania', 'Podaj go ({name}) dopiero, gdy zwierzak jest już pod opieką, osobiście lub w wiadomości. Zachowaj go: ten sam kod obowiązuje przy zwrocie.', 'Twój kod: {code}'],
};
const lang = (l) => { const k = String(l || '').slice(0, 2).toLowerCase(); return T[k] ? k : 'en'; };
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Le code du propriétaire pour cette notification, ou null. Ne fait jamais échouer l'envoi. */
async function readCode({ type, role, data, userId }) {
  try {
    if (role !== 'owner' || !TYPES.has(String(type)) || !data || !/^[a-f0-9]{24}$/i.test(String(data.bookingId || ''))) return null;
    if (String(process.env.HANDOVER_CODE_EMAIL_669 || '').trim().toLowerCase() === 'off') return null;
    const Booking = require('../models/Booking');
    const b = await Booking.findById(data.bookingId).select('handoverCode ownerId sitterId walkerId paymentStatus confirmationStatus').lean();
    if (!b || b.paymentStatus !== 'paid' || !/^\d{4}$/.test(String(b.handoverCode || ''))) return null;
    if (!['none', 'awaiting_start', '', null, undefined].includes(b.confirmationStatus)) return null;
    const mine = await require('./conversationIdentity599').identityIds(userId);
    if (![...mine].map(String).includes(String(b.ownerId))) return null;
    const doc = await require(`../models/${b.walkerId ? 'Walker' : 'Sitter'}`).findById(b.walkerId || b.sitterId).select('name').lean();
    return { code: String(b.handoverCode), name: require('./chatHelpText669').plain(doc && doc.name).trim().split(/\s+/)[0] || 'HoPetSit' };
  } catch (e) { logger.warn(`[handoverCode669] ${e.message}`); }
  return null;
}
/** Base lente : la notification part quand même à l'heure, sans le code (le rappel d'avant la garde le redonne). */
async function ownerCode669(args) {
  let timer;
  const late = new Promise((ok) => { timer = setTimeout(() => ok(null), 2000); });
  try { return await Promise.race([readCode(args), late]); } finally { clearTimeout(timer); }
}
function blockHtml669({ code, name }, locale) {
  const t = T[lang(locale)];
  return `<div style="margin:0 0 18px;padding:16px;border-radius:16px;background:#FCEBE5;text-align:center;color:#210702">`
    + `<p style="margin:0;font-size:15px;font-weight:700">${t[0]}</p>`
    + `<p style="margin:6px 0;font-size:34px;font-weight:800;letter-spacing:8px">${code}</p>`
    + `<p style="margin:0;font-size:14px;line-height:1.5">${esc(t[1].split('{name}').join(name))}</p></div>`;
}
const line669 = ({ code }, locale) => T[lang(locale)][2].replace('{code}', code);

module.exports = { ownerCode669, blockHtml669, line669, TYPES };
