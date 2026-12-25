'use strict';

/**
 * 25/12/2026 (BOB, accord de Daniel : « Oui, bloque ») — passage obligé d'un texte écrit par une PERSONNE dans un chat :
 *   · lien extérieur → [MASQUÉ], le reste du message part (réservation, candidature ou amis, avant comme après paiement) ;
 *   · se faire passer pour HoPetSit → message refusé, e-mail à Daniel ; le compte n'est pas bloqué, c'est lui qui décide.
 * Équipe HoPetSit : pas de refus. Les messages de l'admin et les bulles automatiques ne passent pas ici.
 * Coupe-circuits : CHAT_LINKS_2512=off, CHAT_FAKE_2512=off.
 */
const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');
const { maskLinks2512, fakeHoPetSit2512 } = require('../utils/chatLinks2512');

const on = (k) => String(process.env[k] || '').trim().toLowerCase() !== 'off';
// Affiché tel quel par l'app et le site : 190 caractères au plus.
const TEXTS = {
  fr: 'Message non envoyé : seule l’équipe HoPetSit peut écrire en son nom. Reformule ton message avec tes mots. Une erreur ? contact@hopetsit.com',
  en: 'Message not sent: only the HoPetSit team can write in its name. Please rephrase in your own words. A mistake? contact@hopetsit.com',
  es: 'Mensaje no enviado: solo el equipo de HoPetSit puede escribir en su nombre. Escríbelo con tus palabras. ¿Un error? contact@hopetsit.com',
  de: 'Nachricht nicht gesendet: Nur das HoPetSit-Team darf in seinem Namen schreiben. Formuliere sie mit eigenen Worten. Ein Fehler? contact@hopetsit.com',
  it: 'Messaggio non inviato: solo il team HoPetSit può scrivere a suo nome. Riscrivilo con parole tue. Un errore? contact@hopetsit.com',
  pt: 'Mensagem não enviada: só a equipa HoPetSit pode escrever em seu nome. Escreve com as tuas palavras. Foi engano? contact@hopetsit.com',
  ko: '메시지를 보내지 못했습니다. HoPetSit 이름으로는 HoPetSit 팀만 쓸 수 있어요. 본인의 말로 다시 써 주세요. 오류라면 contact@hopetsit.com',
  ja: 'メッセージは送信されませんでした。HoPetSit を名乗れるのは運営チームだけです。ご自身の言葉で書き直してください。誤りの場合は contact@hopetsit.com',
  pl: 'Wiadomość nie została wysłana: w imieniu HoPetSit pisze tylko nasz zespół. Napisz ją własnymi słowami. Pomyłka? contact@hopetsit.com',
};
const told = new Map(); // un e-mail par personne et par jour

async function sender(id) {
  for (const M of ['Owner', 'Sitter', 'Walker']) {
    // eslint-disable-next-line no-await-in-loop
    const d = await require(`../models/${M}`).findById(id).select('name city isStaff appLocale').lean().catch(() => null);
    if (d) return { ...d, model: M };
  }
  return null;
}
async function tellDaniel(doc, id, body) {
  const now = Date.now();
  if (now - (told.get(id) || 0) < 864e5) return;
  if (told.size > 500) told.clear();
  told.set(id, now);
  if (process.env.NODE_ENV === 'test' && process.env.CHAT_GUARD_MAIL_IN_TEST !== '1') return;
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const role = { Owner: 'propriétaire', Sitter: 'gardien', Walker: 'promeneur' }[doc && doc.model] || '';
  const lines = [`${(doc && doc.name) || 'Sans nom'} (${[role, doc && doc.city].filter(Boolean).join(', ')}) a voulu écrire en se faisant passer pour HoPetSit.`,
    'Son message a été refusé : personne ne l\'a reçu. Le compte n\'est pas bloqué.', `Son message : « ${maskLinks2512(String(body)).replace(/\s+/g, ' ').trim().slice(0, 300)} »`,
    `À toi de décider dans l'admin de bloquer ou non ce compte (identifiant ${id}).`];
  await require('./emailService').sendEmail(String(process.env.PAYMENT_ALERT_EMAIL || 'contact@hopetsit.com').trim(),
    `🚨 Faux HoPetSit dans le chat : ${(doc && doc.name) || 'sans nom'}`, lines.join('\n\n'), lines.map((l) => `<p style="font-size:16px;line-height:1.5">${esc(l)}</p>`).join(''));
}

/** Rend le texte sans lien extérieur, ou refuse (403). Ne casse jamais un envoi normal. */
async function guardText2512({ body, senderId }) {
  if (typeof body !== 'string' || !body.trim()) return body;
  if (on('CHAT_FAKE_2512') && fakeHoPetSit2512(body)) {
    const id = String(senderId); const doc = await sender(id);
    if (!(doc && doc.isStaff === true)) {
      logger.warn(`[chatGuard2512] faux HoPetSit refusé, expéditeur ${id}`);
      tellDaniel(doc, id, body).catch((e) => logger.warn(`[chatGuard2512] e-mail non parti : ${e.message}`));
      const err = new HttpError(403, TEXTS[String((doc && doc.appLocale) || 'en').slice(0, 2).toLowerCase()] || TEXTS.en);
      err.code = 'CHAT_FAKE_HOPETSIT_2512';
      throw err;
    }
  }
  return on('CHAT_LINKS_2512') ? maskLinks2512(body) : body;
}

module.exports = { guardText2512, TEXTS };
