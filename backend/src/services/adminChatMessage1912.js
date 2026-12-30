'use strict';

/**
 * 19/12/2026 (BOB, Daniel : « que j'écrive un message d'admin directement dans le chat ») — un message de l'équipe HoPetSit
 * dans une conversation. Les DEUX personnes le voient. Type « system » : toutes les apps déjà installées et le site
 * l'affichent au centre, jamais comme un message de l'autre personne. Le texte commence par « HoPetSit : ».
 * Double envoi impossible : l'identifiant du message est calculé à partir de la clé envoyée par la page.
 */
const crypto = require('crypto');
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const MAX = 2000;
const fail = (status, error) => Object.assign(new Error(error), { status });

/** Les personnes de la conversation : [rôle, identifiant]. */
function peopleOf(conv) {
  if (conv.friendChat) return (conv.participants || []).filter((p) => p.userId).map((p) => [String(p.userModel || 'Owner').toLowerCase(), p.userId]);
  return [['owner', conv.ownerId], [conv.walkerId ? 'walker' : 'sitter', conv.walkerId || conv.sitterId]].filter((x) => x[1]);
}

/** Pastille « non lu » : les deux personnes, ou seulement celles de `onlyTo` (le prestataire, gardien ou promeneur, a un seul compteur). */
function unreadInc3012(onlyTo) {
  if (!Array.isArray(onlyTo)) return { ownerUnreadCount: 1, sitterUnreadCount: 1 };
  const inc = {};
  if (onlyTo.some(([r]) => r === 'owner')) inc.ownerUnreadCount = 1;
  if (onlyTo.some(([r]) => r === 'sitter' || r === 'walker')) inc.sitterUnreadCount = 1;
  return Object.keys(inc).length ? inc : { ownerUnreadCount: 0 };
}

/**
 * `onlyTo` (30/12/2026, services/closedAccountNotice3012) : liste [rôle, identifiant] des SEULES personnes à prévenir
 * (pastille « non lu », notification, e-mail). Absent : les deux personnes, comme toujours. `meta` : champs ajoutés aux
 * métadonnées du message (le `kind` reste celui que l'app sait afficher).
 */
async function postAdminMessage({ conversationId, text, key, adminId, onlyTo = null, meta = null }) {
  const Conversation = require('../models/Conversation');
  const Message = require('../models/Message');
  const clean = String(text || '').trim();
  if (!mongoose.isValidObjectId(conversationId)) throw fail(400, 'Conversation invalide.');
  if (!clean) throw fail(400, 'Message vide.');
  if (clean.length > MAX) throw fail(400, `Message trop long (${MAX} caractères au plus).`);
  if (!/^[\w-]{8,80}$/.test(String(key || ''))) throw fail(400, 'Clé d\'envoi manquante.');
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw fail(404, 'Conversation introuvable.');
  const people = peopleOf(conv);
  if (people.length < 2) throw fail(409, 'Conversation incomplète : il manque une personne.');

  const body = `HoPetSit : ${clean}`;
  const _id = new mongoose.Types.ObjectId(crypto.createHash('sha1').update(`admin1912:${conversationId}:${key}`).digest('hex').slice(0, 24));
  let message;
  try {
    message = await Message.create({
      _id,
      conversationId: conv._id,
      senderRole: 'system',
      senderId: mongoose.isValidObjectId(adminId) ? adminId : new mongoose.Types.ObjectId(),
      body,
      type: 'text',
      metadata: { ...(meta && typeof meta === 'object' ? meta : {}), kind: 'admin_message_1912' },
    });
  } catch (e) {
    if (e && e.code === 11000) return { created: false, id: String(_id) };
    throw e;
  }
  await Conversation.updateOne({ _id: conv._id }, {
    // clearedFor vide : la conversation réapparaît chez qui l'avait effacée ; lastMessageKind vide : l'aperçu est ce texte.
    $set: { lastMessage: body, lastMessageAt: message.createdAt, lastMessageKind: '', clearedFor: [] },
    // sitterUnreadCount = compteur du prestataire, gardien comme promeneur ; entre amis, un compteur par personne.
    $inc: conv.friendChat ? { 'participants.$[].unreadCount': 1 } : unreadInc3012(onlyTo),
  });
  try {
    require('../sockets/emitter').emitChatMessage(conv, 'message:new', { conversationId: String(conv._id), message: message.toObject() });
  } catch (e) { logger.warn(`[adminChat1912] temps réel : ${e.message}`); }

  // 669 — répondre ferme la demande d'aide de cette conversation.
  // 30/12 (ZOE) — l'avis automatique « compte fermé » n'est PAS une réponse : il ne ferme pas la demande d'aide.
  if (!(meta && meta.notice3012)) await require('./chatHelp669').close(conv._id, 'reply').catch((e) => logger.warn(`[adminChat1912] aide : ${e.message}`));

  // 19/12 (Craig, réservation …05437) — le chat n'envoie qu'UN e-mail « message non lu » par conversation tant qu'elle n'est pas
  // lue : qui avait déjà reçu celui d'un autre message ne recevait rien pour le nôtre. On oublie l'e-mail DÉJÀ PARTI (jamais une
  // attente en cours) : un nouveau part 15 min après, toujours seulement si le message n'est pas lu.
  await require('../models/ChatUnreadEmail599').deleteMany({ conversationId: conv._id, sentAt: { $ne: null } })
    .catch((e) => logger.warn(`[adminChat1912] e-mail : ${e.message}`));

  const { sendNotification } = require('./notificationSender');
  const told = Array.isArray(onlyTo) && !conv.friendChat ? people.filter(([role, id]) => onlyTo.some(([r, i]) => r === role && String(i) === String(id))) : people;
  const done = await Promise.allSettled(told.map(([role, userId]) => sendNotification({
    userId: String(userId),
    role,
    type: 'NEW_MESSAGE',
    // unreadForRecipient : 1 → l'e-mail de 15 min est posé même si la personne a déjà d'autres messages non lus.
    data: { conversationId: String(conv._id), messageId: String(_id), senderName: 'HoPetSit', preview: clean.slice(0, 300), unreadForRecipient: 1 },
  })));
  done.forEach((r, i) => { if (r.status === 'rejected') logger.warn(`[adminChat1912] notification ${told[i][0]} : ${r.reason && r.reason.message}`); });
  return { created: true, id: String(_id) };
}

module.exports = { postAdminMessage, peopleOf, MAX };
