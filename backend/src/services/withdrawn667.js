'use strict';

/**
 * 667 (17/12/2026, BOB) — « RETIRER MA PROPOSITION » : le propriétaire l'apprend.
 *
 * Avant, la candidature était supprimée en silence. Maintenant, APRÈS la suppression :
 *   · si une conversation existe entre les deux : une ligne automatique dans le fil (« Paul a retiré sa proposition. »),
 *     même mécanisme que les messages de paiement (senderRole 'system', type 'text', identifiant calculé à partir de la
 *     candidature → la base refuse un second exemplaire). Les anciennes apps l'affichent comme tout message système ;
 *   · une notification au propriétaire SEULEMENT si elle évite une impasse : c'était la seule proposition de la demande
 *     (ou celle qu'il avait choisie sans payer — impossible aujourd'hui : la route refuse tout ce qui n'est pas « pending »).
 *     Type connu des anciennes apps (application_pricing_updated, gabarit application_reminder_615), jamais d'e-mail ;
 *     sans applicationId, elle ouvre la demande (/post/:id).
 * Jamais bloquant pour le retrait lui-même. Coupe-circuit : WITHDRAW_NOTIFY_667=off.
 */
const crypto = require('crypto');
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const T = {
  fr: { chat: (n) => `${n} a retiré sa proposition.`, title: 'Proposition retirée', push: (n) => `${n} a retiré sa proposition. Ta demande reste en ligne.`, who: 'Le prestataire' },
  en: { chat: (n) => `${n} withdrew their offer.`, title: 'Offer withdrawn', push: (n) => `${n} withdrew their offer. Your request is still online.`, who: 'The provider' },
  es: { chat: (n) => `${n} ha retirado su propuesta.`, title: 'Propuesta retirada', push: (n) => `${n} ha retirado su propuesta. Tu solicitud sigue publicada.`, who: 'El cuidador' },
  de: { chat: (n) => `${n} hat das Angebot zurückgezogen.`, title: 'Angebot zurückgezogen', push: (n) => `${n} hat das Angebot zurückgezogen. Deine Anfrage bleibt online.`, who: 'Der Betreuer' },
  it: { chat: (n) => `${n} ha ritirato la sua proposta.`, title: 'Proposta ritirata', push: (n) => `${n} ha ritirato la sua proposta. La tua richiesta resta online.`, who: 'Il pet sitter' },
  pt: { chat: (n) => `${n} retirou a proposta.`, title: 'Proposta retirada', push: (n) => `${n} retirou a proposta. O teu pedido continua online.`, who: 'O cuidador' },
  pl: { chat: (n) => `${n} – oferta wycofana.`, title: 'Oferta wycofana', push: (n) => `${n} – oferta wycofana. Twoje zapytanie jest nadal widoczne.`, who: 'Opiekun' },
  ko: { chat: (n) => `${n}님이 제안을 철회했어요.`, title: '제안이 철회되었어요', push: (n) => `${n}님이 제안을 철회했어요. 요청은 계속 게시되어 있어요.`, who: '돌보미' },
  ja: { chat: (n) => `${n}さんが提案を取り下げました。`, title: '提案が取り下げられました', push: (n) => `${n}さんが提案を取り下げました。リクエストは引き続き公開中です。`, who: 'シッター' },
};
const off = () => /^(off|0|false|no)$/i.test(String(process.env.WITHDRAW_NOTIFY_667 || '').trim());
const idOf = (v) => String(v && v._id ? v._id : v || '');
const firstNameOf = (p) => (p && (String(p.firstName || '').trim() || String(p.name || '').trim().split(/\s+/)[0])) || '';
const messageIdFor = (applicationId) => new mongoose.Types.ObjectId(
  crypto.createHash('sha1').update(`withdrawn667:${String(applicationId)}`).digest('hex').slice(0, 24)
);
const texts = (lang, name) => {
  const l = T[lang] ? lang : 'en';
  const n = String(name || '').trim() || T[l].who;
  return { chat: T[l].chat(n), title: T[l].title, push: T[l].push(n) };
};

/**
 * @param {object} app  la candidature (lean ou document), DÉJÀ supprimée
 * @returns {Promise<{chat:boolean, notified:boolean}>}
 */
async function onWithdrawn(app, { send } = {}) {
  const out = { chat: false, notified: false };
  if (off() || !app) return out;
  try {
    const role = app.walkerId ? 'walker' : 'sitter';
    const providerId = idOf(app.walkerId || app.sitterId);
    const ownerId = idOf(app.ownerId);
    const postId = app.postId ? idOf(app.postId) : '';
    const Provider = require(role === 'walker' ? '../models/Walker' : '../models/Sitter');
    const [provider, owner] = await Promise.all([
      Provider.findById(providerId).select('firstName name').lean().catch(() => null),
      require('../models/Owner').findById(ownerId).select('appLocale language country currency').lean().catch(() => null),
    ]);
    const lang = require('./paymentChatMessages667').langOf(owner, owner && owner.currency);
    const t = texts(lang, firstNameOf(provider));

    // 1. la ligne dans le fil, s'il existe
    const Conversation = require('../models/Conversation');
    const conversation = await Conversation.findOne({
      ownerId, [role === 'walker' ? 'walkerId' : 'sitterId']: providerId, friendChat: { $ne: true }, mergedInto: null,
    }).sort({ lastMessageAt: -1 });
    if (conversation) {
      try {
        const msg = await require('../models/Message').create({
          _id: messageIdFor(app._id), conversationId: conversation._id, senderRole: 'system', senderId: providerId,
          body: t.chat, type: 'text', metadata: { kind: 'proposal_withdrawn_667', applicationId: idOf(app._id), ...(postId ? { postId } : {}) },
        });
        conversation.lastMessage = t.chat;
        conversation.lastMessageAt = new Date();
        conversation.ownerUnreadCount = (conversation.ownerUnreadCount || 0) + 1;
        await conversation.save();
        out.chat = true;
        try {
          const { emitToUser } = require('../sockets/emitter');
          const payload = { conversationId: String(conversation._id), message: msg.toObject() };
          emitToUser('owner', ownerId, 'message:new', payload);
          emitToUser(role, providerId, 'message:new', payload);
        } catch (_) { /* socket non critique */ }
      } catch (e) {
        if (!e || e.code !== 11000) throw e; // déjà écrit : rien de plus
      }
    }

    // 2. la notification, seulement pour éviter une impasse : plus aucune proposition ouverte sur la demande
    if (postId) {
      const left = await require('../models/Application').countDocuments({ postId, status: { $in: ['pending', 'accepted'] }, archivedAt: null });
      if (left === 0) {
        await (send || require('./notificationSender').sendNotification)({
          userId: ownerId, role: 'owner', type: 'application_pricing_updated', templateType: 'application_reminder_615', channels: { email: false },
          data: { postId, withdrawn667: '1', reminderTitle: t.title, reminderBody: t.push },
        });
        out.notified = true;
      }
    }
  } catch (e) {
    logger.warn(`[withdrawn667] candidature ${app && app._id} : ${e && e.message ? e.message : e}`);
  }
  return out;
}

module.exports = { onWithdrawn, texts, messageIdFor };
