'use strict';

/**
 * 18/12/2026 (BOB, ordre de Daniel) — arrête une photo de chat qui contient des coordonnées, AVANT son envoi.
 * Règle : utils/imageContact1812.js. Lecture : services/imageTextReader1812.js.
 * Ne s'applique pas : comptes d'équipe, vidéos et vocaux, réservation déjà payée entre les deux personnes.
 * Coupe-circuit Render : IMAGE_CONTACT_1812=off (rien), =alerte (retient la photo, ne bloque aucun compte).
 * Une photo illisible ou une panne du lecteur ne bloque jamais l'envoi.
 */

const logger = require('../utils/logger');
const { decide } = require('../utils/imageContact1812');

const TEXTS = {
  bloquer: {
    fr: 'Compte bloqué : partager un téléphone, un e-mail ou un réseau social dans une photo est interdit sur HoPetSit. Une erreur ? Écris à contact@hopetsit.com.',
    en: 'Account blocked: sharing a phone number, email or social account in a photo is not allowed on HoPetSit. A mistake? Write to contact@hopetsit.com.',
    es: 'Cuenta bloqueada: compartir un teléfono, un correo o una red social en una foto está prohibido en HoPetSit. ¿Un error? Escribe a contact@hopetsit.com.',
    de: 'Konto gesperrt: Telefonnummer, E-Mail oder soziale Netzwerke in einem Foto zu teilen ist bei HoPetSit nicht erlaubt. Ein Fehler? Schreib an contact@hopetsit.com.',
    it: 'Account bloccato: condividere un telefono, un’e-mail o un social in una foto è vietato su HoPetSit. Un errore? Scrivi a contact@hopetsit.com.',
    pt: 'Conta bloqueada: partilhar um telefone, e-mail ou rede social numa foto é proibido no HoPetSit. Foi engano? Escreve para contact@hopetsit.com.',
    ko: '계정이 차단되었습니다. HoPetSit에서는 사진으로 전화번호, 이메일, SNS를 공유할 수 없습니다. 오류라면 contact@hopetsit.com으로 문의해 주세요.',
    ja: 'アカウントが停止されました。HoPetSitでは写真で電話番号、メール、SNSを共有することは禁止されています。誤りの場合は contact@hopetsit.com までご連絡ください。',
    pl: 'Konto zablokowane: udostępnianie telefonu, e-maila lub mediów społecznościowych na zdjęciu jest w HoPetSit zabronione. Pomyłka? Napisz na contact@hopetsit.com.',
  },
  retenir: {
    fr: 'Photo non envoyée : on y voit un téléphone, un e-mail, un lien ou un réseau social. Cache-le et renvoie la photo.',
    en: 'Photo not sent: it shows a phone number, email, link or social account. Hide it and send the photo again.',
    es: 'Foto no enviada: se ve un teléfono, un correo, un enlace o una red social. Ocúltalo y vuelve a enviarla.',
    de: 'Foto nicht gesendet: Darauf ist eine Telefonnummer, E-Mail, ein Link oder ein soziales Netzwerk zu sehen. Verdecke es und sende das Foto erneut.',
    it: 'Foto non inviata: si vede un telefono, un’e-mail, un link o un social. Nascondilo e invia di nuovo la foto.',
    pt: 'Foto não enviada: vê-se um telefone, e-mail, link ou rede social. Esconde-o e envia a foto de novo.',
    ko: '사진이 전송되지 않았습니다. 전화번호, 이메일, 링크 또는 SNS가 보입니다. 가린 후 다시 보내 주세요.',
    ja: '写真は送信されませんでした。電話番号、メール、リンク、またはSNSが写っています。隠してからもう一度送ってください。',
    pl: 'Zdjęcie nie zostało wysłane: widać na nim telefon, e-mail, link lub media społecznościowe. Zasłoń je i wyślij ponownie.',
  },
};

const mode = () => String(process.env.IMAGE_CONTACT_1812 || 'on').toLowerCase();
const isImage = (f) => /^image\//i.test(f.mimetype || '') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.originalname || '');
const MODEL_OF = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };

async function alreadyPaid(conversation) {
  const { ownerId, sitterId, walkerId } = conversation || {};
  if (!ownerId || !(sitterId || walkerId)) return false;
  const Booking = require('../models/Booking');
  return !!(await Booking.exists({ ownerId, paymentStatus: 'paid', ...(walkerId ? { walkerId } : { sitterId }) }));
}

const ROLE_FR = { sitter: 'gardien', walker: 'promeneur', owner: 'propriétaire' };
const CONTACT_FR = { telephone_ou_email: 'un téléphone ou un e-mail', reseau_social: 'un réseau social', qr_reseau_social: 'un QR code de réseau social',
  qr_contact: 'un QR code de contact', pseudo_probable: 'un pseudo probable', lien_qr: 'un QR code vers un autre site' };

/**
 * 22/12/2026 (BOB, accord de Daniel : « Oui, ajoute l'alerte ») — e-mail à Daniel à CHAQUE blocage automatique d'un compte.
 * Cas réel : une gardienne sérieuse bloquée en pleine discussion avec un propriétaire (capture d'écran où une notification
 * affichait un numéro) ; Daniel ne l'a su que par l'e-mail de la gardienne. Avant, seule une ligne existait dans l'admin.
 * Jamais bloquant : une panne d'e-mail ne change rien au blocage. Coupe-circuit Render : IMAGE_CONTACT_MAIL_2212=off.
 */
async function tellDaniel({ me, senderRole, contacts, excerpt }) {
  if (String(process.env.IMAGE_CONTACT_MAIL_2212 || 'on').toLowerCase() === 'off') return;
  if (process.env.NODE_ENV === 'test' && process.env.IMAGE_CONTACT_MAIL_IN_TEST !== '1') return;
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const name = String((me && me.name) || '').trim() || 'Sans nom';
  const who = `${name} (${ROLE_FR[senderRole] || senderRole}${me && me.city ? `, ${me.city}` : ''})`;
  const seen = (contacts || []).map((c) => CONTACT_FR[c] || c).join(', ') || 'des coordonnées';
  const lines = [`Le compte de ${who} vient d'être bloqué automatiquement.`,
    `Pourquoi : une photo envoyée dans le chat montrait ${seen}. La photo n'a pas été envoyée.`,
    `Ce que le système a lu sur la photo : « ${String(excerpt || '').slice(0, 220)} »`,
    'La personne a vu le message « Compte bloqué » et l\'adresse contact@hopetsit.com. Ses 3 profils sont bloqués.',
    'À toi de décider dans l\'admin : page Chat, « Messages suspects » pour voir la conversation, ou « Profils bloqués » pour débloquer.'];
  const to = String(process.env.PAYMENT_ALERT_EMAIL || 'contact@hopetsit.com').trim();
  await require('./emailService').sendEmail(to, `🚨 Compte bloqué automatiquement : ${name}`,
    lines.join('\n\n'), lines.map((l) => `<p style="font-size:16px;line-height:1.5">${esc(l)}</p>`).join(''));
}

/**
 * @returns {Promise<null | { status: number, code: string, error: string }>} null = la photo peut partir.
 */
async function checkImages({ files, conversation, senderRole, senderId }) {
  try {
    if (mode() === 'off' || !conversation || !MODEL_OF[senderRole]) return null;
    const images = (files || []).filter((f) => f && f.buffer && isImage(f));
    if (!images.length) return null;
    const me = await require(`../models/${MODEL_OF[senderRole]}`).findById(senderId).select('isStaff appLocale language name city').lean();
    if (!me || me.isStaff === true || await alreadyPaid(conversation)) return null;

    const { readImage } = require('./imageTextReader1812');
    let worst = null;
    for (const f of images) {
      // eslint-disable-next-line no-await-in-loop
      const seen = await readImage(f.buffer);
      if (!seen) continue;
      const d = decide({ ...seen, senderRole });
      if (d.action === 'ok') continue;
      if (!worst || d.action === 'bloquer') worst = { ...d, excerpt: `${seen.text} ${seen.qr}`.replace(/\s+/g, ' ').trim().slice(0, 220) };
      if (d.action === 'bloquer') break;
    }
    if (!worst) return null;
    let action = worst.action === 'bloquer' && mode() === 'alerte' ? 'retenir' : worst.action;
    if (action === 'bloquer') {
      const { setBlocked } = require('../utils/userBlock590');
      const r = await setBlocked(senderRole, String(senderId), true, 'Automatique : affiche avec coordonnées (téléphone, e-mail ou réseau social) envoyée en photo dans le chat')
        .catch((e) => ({ ok: false, error: e.message }));
      if (!r.ok) { logger.error(`[imageContact1812] blocage impossible : ${r.error}`); action = 'retenir'; }
      // 22/12 — Daniel : « elle a été suspendue, en plus je n'ai pas eu d'avertissement ». Un e-mail à chaque blocage automatique.
      else tellDaniel({ me, senderRole, contacts: worst.contacts, excerpt: worst.excerpt }).catch((e) => logger.warn(`[imageContact1812] e-mail d'alerte non parti : ${e.message}`));
    }
    await require('../models/ImageContactAlert1812').create({
      conversationId: conversation._id, senderRole, senderId, action, contacts: worst.contacts, excerpt: worst.excerpt,
    }).catch((e) => logger.warn(`[imageContact1812] alerte non enregistrée : ${e.message}`));
    logger.info(`[imageContact1812] ${action} ${senderRole} ${senderId} (${worst.contacts.join(', ')})`);
    const lang = String(me.appLocale || 'en').slice(0, 2).toLowerCase();
    const error = TEXTS[action][lang] || TEXTS[action].en;
    return action === 'bloquer'
      ? { status: 403, code: 'ACCOUNT_BLOCKED_CONTACT_IMAGE', error }
      : { status: 422, code: 'CONTACT_IN_IMAGE', error };
  } catch (e) {
    logger.warn(`[imageContact1812] contrôle sauté : ${e.message}`);
    return null;
  }
}

module.exports = { checkImages, TEXTS };
