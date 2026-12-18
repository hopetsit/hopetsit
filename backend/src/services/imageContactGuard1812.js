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
    fr: 'Photo non envoyée : on y voit un téléphone, un e-mail ou un réseau social. Cache-le et renvoie la photo.',
    en: 'Photo not sent: it shows a phone number, email or social account. Hide it and send the photo again.',
    es: 'Foto no enviada: se ve un teléfono, un correo o una red social. Ocúltalo y vuelve a enviarla.',
    de: 'Foto nicht gesendet: Darauf ist eine Telefonnummer, E-Mail oder ein soziales Netzwerk zu sehen. Verdecke es und sende das Foto erneut.',
    it: 'Foto non inviata: si vede un telefono, un’e-mail o un social. Nascondilo e invia di nuovo la foto.',
    pt: 'Foto não enviada: vê-se um telefone, e-mail ou rede social. Esconde-o e envia a foto de novo.',
    ko: '사진이 전송되지 않았습니다. 전화번호, 이메일 또는 SNS가 보입니다. 가린 후 다시 보내 주세요.',
    ja: '写真は送信されませんでした。電話番号、メール、またはSNSが写っています。隠してからもう一度送ってください。',
    pl: 'Zdjęcie nie zostało wysłane: widać na nim telefon, e-mail lub media społecznościowe. Zasłoń je i wyślij ponownie.',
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

/**
 * @returns {Promise<null | { status: number, code: string, error: string }>} null = la photo peut partir.
 */
async function checkImages({ files, conversation, senderRole, senderId }) {
  try {
    if (mode() === 'off' || !conversation || !MODEL_OF[senderRole]) return null;
    const images = (files || []).filter((f) => f && f.buffer && isImage(f));
    if (!images.length) return null;
    const me = await require(`../models/${MODEL_OF[senderRole]}`).findById(senderId).select('isStaff appLocale language').lean();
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
