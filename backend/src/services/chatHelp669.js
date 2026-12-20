'use strict';

/**
 * 669 (19/12/2026, Daniel : « dans les messages un bouton aide admin, où je peux répondre et intervenir directement ») —
 * la personne touche « Aide » dans une conversation : une bulle HoPetSit l'annonce aux deux, l'équipe reçoit un e-mail et
 * la demande attend dans l'admin, page Chat. La première réponse de l'admin dans le chat la ferme.
 * La note écrite par la personne n'est JAMAIS montrée à l'autre (sinon : un moyen de passer un numéro).
 */
const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');
const { BODY, langOf, plain } = require('../utils/chatHelpText669');

const MAX_PER_DAY = 5;
const Help = () => require('../models/ChatHelp669');

const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
/** 670 — motifs de l'app, lus par l'équipe en français. */
const TOPIC_FR = { booking: 'Réservation', payment: 'Paiement ou remboursement', code: 'Code de remise ou de retour', walk: 'Suivi de la promenade', other: 'Autre problème' };
const ROLE_FR = { owner: 'propriétaire', sitter: 'gardien', walker: 'promeneur' };

async function person(role, id) {
  const doc = await require(`../models/${MODEL[role] || 'Owner'}`).findById(id).select('name email appLocale language country').lean();
  return { doc, first: plain(doc && doc.name).trim().split(/\s+/)[0] || '' };
}

async function ask({ conversationId, userId, note, topic }) {
  const Conversation = require('../models/Conversation');
  if (!/^[a-f0-9]{24}$/i.test(String(conversationId))) throw new HttpError(400, 'Invalid conversation.');
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw new HttpError(404, 'Conversation not found.');
  const me = await require('./conversationService').assertParticipantByIdentity(conv, userId);
  if (await Help().exists({ conversationId: conv._id, state: 'open' })) return { ok: true, already: true };
  const since = new Date(Date.now() - 864e5);
  if (await Help().countDocuments({ requesterId: { $in: [...me.mine].map(String) }, createdAt: { $gte: since } }) >= MAX_PER_DAY) {
    const e = new HttpError(429, 'Too many help requests today. Write to contact@hopetsit.com'); e.code = 'HELP_LIMIT'; throw e;
  }
  const mine = require('./adminChatMessage1912').peopleOf(conv).find(([, id]) => me.mine.has(String(id)));
  if (!mine) throw new HttpError(403, 'User is not part of this conversation.');
  const [role, myId] = mine;
  const { doc, first } = await person(role, myId);
  let row;
  try {
    row = await Help().create({ conversationId: conv._id, requesterId: String(userId), role, name: first, note: String(note || '').trim().slice(0, 500), topic: Object.hasOwn(TOPIC_FR, String(topic)) ? String(topic) : '' });
  } catch (e) { if (e && e.code === 11000) return { ok: true, already: true }; throw e; }

  // Tout ce qui suit est secondaire : la demande est enregistrée, l'équipe la verra dans l'admin.
  try { await bubble(conv, myId, first, langOf(doc)); } catch (e) { logger.warn(`[chatHelp669] bulle : ${e.message}`); }
  mail(conv, row, first).catch((e) => logger.warn(`[chatHelp669] e-mail : ${e.message}`));
  return { ok: true, already: false };
}

async function bubble(conv, myId, name, lang) {
  const Message = require('../models/Message');
  const mongoose = require('mongoose');
  const body = BODY[lang].replace('{name}', name || 'HoPetSit');
  const message = await Message.create({
    conversationId: conv._id, senderRole: 'system', senderId: new mongoose.Types.ObjectId(), body, type: 'text',
    metadata: { kind: 'help_asked_669', name },
  });
  // L'autre personne a une bulle non lue ; pas de notification : c'est la réponse de HoPetSit qui prévient.
  const last = { $set: { lastMessage: body, lastMessageAt: message.createdAt, lastMessageKind: '', clearedFor: [] } };
  if (conv.friendChat) {
    await require('../models/Conversation').updateOne({ _id: conv._id }, { ...last, $inc: { 'participants.$[o].unreadCount': 1 } }, { arrayFilters: [{ 'o.userId': { $ne: myId } }] });
  } else {
    await require('../models/Conversation').updateOne({ _id: conv._id }, { ...last, $inc: String(conv.ownerId) === String(myId) ? { sitterUnreadCount: 1 } : { ownerUnreadCount: 1 } });
  }
  require('../sockets/emitter').emitChatMessage(conv, 'message:new', { conversationId: String(conv._id), message: message.toObject() });
}

async function mail(conv, row, name) {
  if (process.env.NODE_ENV === 'test' && process.env.CHAT_HELP_MAIL_IN_TEST !== '1') return;
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const link = `https://hopetsit-backend.onrender.com/admin#chat-${conv._id}`;
  const lines = [`${name || 'Une personne'} (${ROLE_FR[row.role] || ''}) demande l'aide de HoPetSit dans un chat.`,
    ...(TOPIC_FR[row.topic] ? [`Motif : ${TOPIC_FR[row.topic]}`] : []),
    row.note ? `Son message : « ${row.note} »` : 'Pas de message joint.'];
  await require('./emailService').sendEmail(String(process.env.PAYMENT_ALERT_EMAIL || 'contact@hopetsit.com').trim(),
    `🛟 Aide demandée dans un chat : ${name || 'sans nom'}`, [...lines, `Répondre dans le chat : ${link}`].join('\n\n'),
    `${lines.map((l) => `<p style="font-size:16px;line-height:1.5">${esc(l)}</p>`).join('')}<p><a href="${link}" style="font-size:16px">Répondre dans le chat</a></p>`);
}

/** L'admin a répondu dans cette conversation (ou l'a classée). */
async function close(conversationId, by) {
  const r = await Help().updateMany({ conversationId, state: 'open' }, { $set: { state: 'closed', closedBy: by, closedAt: new Date() } });
  return r.modifiedCount || 0;
}
const listOpen = async () => (await Help().find({ state: 'open' }).sort({ createdAt: 1 }).limit(200).lean())
  .map((h) => ({ id: String(h._id), conversationId: String(h.conversationId), role: h.role, name: h.name, note: h.note, topic: TOPIC_FR[h.topic] || '', createdAt: h.createdAt }));

module.exports = { ask, close, listOpen, MAX_PER_DAY };
