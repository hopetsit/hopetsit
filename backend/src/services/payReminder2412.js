'use strict';

/**
 * 24/12/2026 (BOB, accord de Daniel : « Oui, ajoute-le ») — rappel de HoPetSit dans la conversation quand quelqu'un demande
 * comment payer ou propose de payer hors de l'app : « Le paiement se fait dans l'app ».
 *
 *   · UNE fois par conversation, pour toujours : l'identifiant est calculé d'après elle, la base refuse le second ;
 *   · jamais entre amis, jamais si une réservation est déjà payée entre les deux ;
 *   · ni notification, ni e-mail, ni non-lu, et l'aperçu garde le message de la personne ;
 *   · n'attend, ne modifie et ne bloque jamais le message envoyé.
 * Coupe-circuit sans republier : PAY_REMINDER_2412=off.
 */
const crypto = require('crypto');
const mongoose = require('mongoose');
const logger = require('../utils/logger');
const { paymentTalk2412, bodyFor2412 } = require('../utils/payReminder2412');

const KIND = 'pay_reminder_2412';
const enabled = () => String(process.env.PAY_REMINDER_2412 || '').trim().toLowerCase() !== 'off';
const messageIdFor = (conversationId) => new mongoose.Types.ObjectId(crypto.createHash('sha1').update(`${KIND}:${String(conversationId)}`).digest('hex').slice(0, 24));
const idOf = (v) => (v && v._id ? v._id : v) || null;

async function post2412(conversation) {
  const Message = require('../models/Message');
  const _id = messageIdFor(conversation._id);
  if (await Message.exists({ _id })) return null;
  const ids = ['ownerId', 'sitterId', 'walkerId'].map((k) => { const v = idOf(conversation[k]); return v ? String(v) : null; });
  if (await require('./conversationService').hasValidPaidBooking(...ids)) return null;
  const { langOf } = require('./paymentChatMessages667');
  const read = (model, id) => require(`../models/${model}`).findById(id).select('appLocale language country').lean().catch(() => null);
  const walker = idOf(conversation.walkerId);
  const [owner, provider] = await Promise.all([
    read('Owner', idOf(conversation.ownerId)), walker ? read('Walker', walker) : read('Sitter', idOf(conversation.sitterId)),
  ]);
  let message;
  try {
    message = await Message.create({
      _id, conversationId: conversation._id, senderRole: 'system', senderId: new mongoose.Types.ObjectId(),
      body: bodyFor2412(langOf(owner), langOf(provider)), type: 'text', metadata: { kind: KIND },
    });
  } catch (e) { if (e && e.code === 11000) return null; throw e; }
  require('../sockets/emitter').emitChatMessage(conversation, 'message:new', { conversationId: String(conversation._id), message: message.toObject() });
  logger.info(`[payReminder2412] rappel posté dans ${conversation._id}`);
  return message;
}

/** Après l'enregistrement du message d'une personne, en arrière-plan. */
function lookAfter2412({ conversation, body, paid }) {
  if (!enabled() || paid || !conversation || conversation.friendChat || !idOf(conversation.ownerId) || !paymentTalk2412(body)) return;
  setImmediate(() => { post2412(conversation).catch((e) => logger.warn(`[payReminder2412] ${e && e.message}`)); });
}

module.exports = { lookAfter2412, post2412, messageIdFor, KIND };
