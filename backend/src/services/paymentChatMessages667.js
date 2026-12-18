/**
 * 667 (17/12/2026) — les deux messages automatiques du fil après un paiement : « Paiement confirmé » et
 * « Discutons ici ». Cas réel (Dallas, 16/12) : « Why is everything in French? ».
 *
 * Avant, DEUX endroits les écrivaient (confirmation immédiate et webhook), chacun avec son texte — toujours en
 * français pour le premier — et chacun avec « déjà posté ? » PUIS « je poste » : deux appels simultanés les
 * postaient deux fois (signalé par Daniel le 16/12). Désormais :
 *   · UN seul endroit écrit ces messages ;
 *   · leur identifiant est CALCULÉ à partir de la réservation : la base refuse le second (E11000), même au même
 *     instant. Les messages des gens ne passent jamais par ici ;
 *   · le texte enregistré suit la langue du propriétaire ; l'app et le site récents affichent de toute façon la
 *     traduction de CHAQUE lecteur d'après `metadata.kind`, y compris pour les anciens messages.
 */
const crypto = require('crypto');
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const BODY = {
  payment_confirmed: {
    fr: '✅ Paiement confirmé. La réservation est active, tu peux maintenant discuter ici.',
    en: '✅ Payment confirmed. Your booking is active. You can now chat here.',
    es: '✅ Pago confirmado. La reserva está activa y ya puedes hablar aquí.',
    de: '✅ Zahlung bestätigt. Die Buchung ist aktiv, du kannst jetzt hier chatten.',
    it: '✅ Pagamento confermato. La prenotazione è attiva, ora puoi scrivere qui.',
    pt: '✅ Pagamento confirmado. A reserva está ativa e já podes conversar aqui.',
    ko: '✅ 결제가 완료됐어요. 예약이 확정되어 여기서 채팅할 수 있어요.',
    ja: '✅ お支払いが完了しました。予約が有効になり、ここでチャットできます。',
    pl: '✅ Płatność potwierdzona. Rezerwacja jest aktywna, możesz teraz pisać tutaj.',
  },
  rendezvous_prompt: {
    fr: '👋 Bonjour ! Discutons ici pour convenir du lieu et de l\'heure de rencontre.',
    en: '👋 Hello! Let\'s chat here to agree on the meeting place and time.',
    es: '👋 ¡Hola! Hablemos aquí para acordar el lugar y la hora del encuentro.',
    de: '👋 Hallo! Lass uns hier den Treffpunkt und die Uhrzeit besprechen.',
    it: '👋 Ciao! Parliamo qui per concordare il luogo e l\'ora dell\'incontro.',
    pt: '👋 Olá! Vamos conversar aqui para combinar o local e a hora do encontro.',
    ko: '👋 안녕하세요! 여기서 만날 장소와 시간을 정해요.',
    ja: '👋 こんにちは！こちらで待ち合わせ場所と時間を決めましょう。',
    pl: '👋 Cześć! Porozmawiajmy tutaj, aby ustalić miejsce i godzinę spotkania.',
  },
};
const KINDS = ['payment_confirmed', 'rendezvous_prompt'];

// Langue inconnue : le pays, puis la devise de la réservation. Jamais « français par défaut » pour un Américain.
const COUNTRY_LANG = {
  FR: 'fr', BE: 'fr', LU: 'fr', MC: 'fr', CH: 'fr', ES: 'es', MX: 'es', DE: 'de', AT: 'de', IT: 'it', PT: 'pt', BR: 'pt',
  KR: 'ko', JP: 'ja', PL: 'pl', US: 'en', GB: 'en', IE: 'en', CA: 'en', AU: 'en', NZ: 'en',
};
const NAMES = {
  french: 'fr', 'français': 'fr', francais: 'fr', english: 'en', anglais: 'en', spanish: 'es', 'español': 'es', espanol: 'es', german: 'de', deutsch: 'de',
  italian: 'it', italiano: 'it', portuguese: 'pt', 'português': 'pt', portugues: 'pt', korean: 'ko', '한국어': 'ko', japanese: 'ja', '日本語': 'ja', polish: 'pl', polski: 'pl',
};
function langOf(user, currency) {
  const u = user || {};
  for (const v of [u.appLocale, u.language]) {
    const raw = String(v || '').toLowerCase().trim().split(/[,;/]/)[0].trim();
    const code = NAMES[raw] || raw.slice(0, 2);
    if (BODY.payment_confirmed[code]) return code;
  }
  const c = COUNTRY_LANG[String(u.country || '').toUpperCase()];
  if (c) return c;
  return ['USD', 'GBP', 'CAD', 'AUD'].includes(String(currency || '').toUpperCase()) ? 'en' : 'fr';
}

/** Identifiant fixe d'un message automatique : même réservation + même type = même identifiant. */
const messageIdFor = (bookingId, kind) => new mongoose.Types.ObjectId(
  crypto.createHash('sha1').update(`paychat667:${kind}:${String(bookingId)}`).digest('hex').slice(0, 24)
);

/**
 * Écrit les deux messages, une seule fois par réservation.
 * @returns {Promise<{created:boolean, messages:Array}>} created=false : déjà postés (rien à notifier).
 */
async function postPaymentMessages667({ conversation, booking, intentId, ownerId }) {
  const Message = require('../models/Message');
  const Owner = require('../models/Owner');
  const bookingId = String(booking._id);
  // Messages postés avant ce correctif (identifiant ordinaire).
  const old = await Message.findOne({
    conversationId: conversation._id,
    senderRole: 'system',
    $or: [{ 'metadata.bookingId': bookingId, 'metadata.kind': { $in: KINDS } }, { 'metadata.kind': 'payment_confirmed', 'metadata.intentId': intentId }],
  }).select('_id').lean();
  if (old) return { created: false, messages: [] };

  const owner = await Owner.findById(ownerId).select('appLocale language country').lean().catch(() => null);
  const lang = langOf(owner, booking.pricing && booking.pricing.currency);
  const slot = require('../utils/paymentBubble663').bubbleSlot663(booking);
  const messages = [];
  for (const kind of KINDS) {
    try {
      messages.push(await Message.create({
        _id: messageIdFor(bookingId, kind),
        conversationId: conversation._id,
        senderRole: 'system',
        senderId: ownerId, // requis par le schéma
        body: BODY[kind][lang],
        type: 'text',
        metadata: { kind, bookingId, intentId, ...slot },
      }));
    } catch (e) {
      if (!e || e.code !== 11000) throw e;
      // L'autre chemin (webhook ou confirmation) l'écrit au même moment : il s'occupe aussi des badges.
      if (kind === KINDS[0]) { logger.info(`[chat667] messages de paiement déjà écrits pour ${bookingId}`); return { created: false, messages: [] }; }
    }
  }
  return { created: messages.length > 0, messages };
}

module.exports = { postPaymentMessages667, messageIdFor, langOf, BODY, KINDS };
