'use strict';
/**
 * 669 — pour que le cas d'Alex ne revienne plus :
 *   · askCode  : le prestataire touche « Demander le code » → le propriétaire reçoit son code (push + e-mail) ;
 *   · alertAdmin : garde payée toujours pas démarrée 3 h après l'heure prévue → un e-mail à Daniel, une seule fois.
 */
const logger = require('../utils/logger');
const { HttpError } = require('../utils/errors');

const GAP_MS = 10 * 60 * 1000;
const ALERT_AFTER_MS = 3 * 60 * 60 * 1000;
const ALERT_MAX_AGE_MS = 48 * 60 * 60 * 1000;
const err = (status, code, text) => Object.assign(new HttpError(status, text), { code });

async function askCode({ bookingId, userId, userRole, now = new Date() }) {
  const Booking = require('../models/Booking');
  if (!/^[a-f0-9]{24}$/i.test(String(bookingId))) throw err(400, 'BAD_ID', 'Invalid booking.');
  const b = await Booking.findById(bookingId).lean();
  if (!b) throw err(404, 'NOT_FOUND', 'Booking not found.');
  const provider = b.walkerId ? ['walker', b.walkerId] : ['sitter', b.sitterId];
  if (userRole !== provider[0] || String(provider[1]) !== String(userId)) throw err(403, 'FORBIDDEN', 'Only the assigned provider can ask for the code.');
  if (b.paymentStatus !== 'paid' || b.confirmationStatus !== 'awaiting_start') throw err(409, 'CODE_NOT_NEEDED', 'The code is not needed now.');
  const claimed = await Booking.findOneAndUpdate(
    { _id: b._id, confirmationStatus: 'awaiting_start', $or: [{ 'handover.codeAskedAt669': null }, { 'handover.codeAskedAt669': { $lte: new Date(now.getTime() - GAP_MS) } }] },
    { $set: { 'handover.codeAskedAt669': now } },
  );
  if (!claimed) return { ok: true, already: true };
  await sendCode(b, provider);
  return { ok: true, already: false };
}

async function sendCode(b, provider) {
  const { sendNotification } = require('./notificationSender');
  const { buildEmailLink } = require('../utils/emailLinkBuilder');
  const doc = await require(`../models/${provider[0] === 'walker' ? 'Walker' : 'Sitter'}`).findById(provider[1]).select('name').lean();
  const otherName = require('../utils/chatHelpText669').plain(doc && doc.name).trim().split(/\s+/)[0] || 'HoPetSit';
  return sendNotification({
    userId: String(b.ownerId), role: 'owner', type: 'handover_code_669',
    data: { bookingId: String(b._id), otherName, emailLink: buildEmailLink('booking', { bookingId: String(b._id) }) },
    actor: { role: provider[0], id: String(provider[1]) },
  });
}

/** Faut-il prévenir Daniel ? `start` : début prévu (ms). Pure. */
const alertDue = (start, now) => now - start >= ALERT_AFTER_MS && now - start <= ALERT_MAX_AGE_MS;

async function alertAdmin(b) {
  const { isInternalDoc } = require('../utils/userCounts');
  const { plain } = require('../utils/chatHelpText669');
  const load = (m, id) => require(`../models/${m}`).findById(id).select('name email isStaff').lean();
  const [owner, prov] = await Promise.all([load('Owner', b.ownerId), load(b.walkerId ? 'Walker' : 'Sitter', b.walkerId || b.sitterId)]);
  if ([owner, prov].some((d) => d && isInternalDoc(d, plain(d.email)))) return false;
  const conv = await require('../models/Conversation').findOne({ ownerId: b.ownerId, ...(b.walkerId ? { walkerId: b.walkerId } : { sitterId: b.sitterId }) }).select('_id').lean();
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const link = `https://hopetsit-backend.onrender.com/admin${conv ? `#chat-${conv._id}` : ''}`;
  const who = `${plain(prov && prov.name) || 'Le prestataire'} pour ${plain(owner && owner.name) || 'le propriétaire'}`;
  const lines = [`Réservation payée, mais la remise n'est toujours pas validée 3 h après l'heure prévue : ${who}.`,
    'Le code n\'est peut-être pas arrivé. Écris-leur dans le chat : ils le verront tous les deux.'];
  await require('./emailService').sendEmail(String(process.env.PAYMENT_ALERT_EMAIL || 'contact@hopetsit.com').trim(),
    `⏰ Garde payée pas démarrée : ${who}`, [...lines, link].join('\n\n'),
    `${lines.map((l) => `<p style="font-size:16px;line-height:1.5">${esc(l)}</p>`).join('')}<p><a href="${link}" style="font-size:16px">Ouvrir leur chat</a></p>`);
  logger.info(`[handover669] garde pas démarrée, admin prévenu : ${b._id}`);
  return true;
}
module.exports = { askCode, sendCode, alertDue, alertAdmin, GAP_MS, ALERT_AFTER_MS };
