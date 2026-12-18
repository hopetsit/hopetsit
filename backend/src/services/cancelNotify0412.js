'use strict';

/**
 * 04/12/2026 (analyse des paiements, défaut B2) — ANNULATIONS SILENCIEUSES.
 *
 * Avant, quatre annulations ne prévenaient personne :
 *   · cancelBooking                  (le propriétaire annule une réservation NON payée)      → le prestataire choisi ;
 *   · cancelOwnerSentBookingRequest  (le propriétaire retire une demande envoyée)            → le prestataire ;
 *   · requestCancellation            (annulation d'un commun accord, avec remboursement)     → les deux parties ;
 *   · selfCancelWithRefund           (le remboursement automatique échoue)                   → le propriétaire.
 *
 * Les TYPES existants sont réutilisés (`booking_cancelled_by_owner`, `booking_refunded`,
 * `booking_cancelled_by_provider`) : les apps déjà installées savent les ouvrir. Seul le GABARIT change
 * (`templateType`), parce que les textes d'origine parlent de « plus de 72 h » ou de « litige », ce qui serait faux ici.
 *
 * Une notification par (réservation, évènement) : marque atomique `Booking.notified0412`, posée AVANT l'envoi
 * et retirée si rien n'est parti. Jamais bloquant : aucune de ces fonctions ne lève.
 * Coupe-circuit : CANCEL_NOTIFY_0412=off.
 */
const logger = require('../utils/logger');

const TEMPLATES = {
  unpaidProvider: 'booking_cancelled_unpaid_0412',
  requestProvider: 'booking_request_cancelled_0412',
  mutualOwner: 'booking_cancelled_mutual_owner_0412',
  mutualOwnerNoAmount: 'booking_cancelled_mutual_owner_noamount_0412',
  mutualProvider: 'booking_cancelled_mutual_provider_0412',
  mutualNoRefund: 'booking_cancelled_mutual_norefund_0412',
  refundManual: 'refund_manual_0412',
};

const enabled = () => String(process.env.CANCEL_NOTIFY_0412 || '').trim().toLowerCase() !== 'off';
const idOf = (v) => (v && typeof v === 'object' && v._id ? String(v._id) : (v ? String(v) : ''));
const partiesOf = (booking) => {
  const walkerId = idOf(booking && booking.walkerId);
  const sitterId = idOf(booking && booking.sitterId);
  return {
    ownerId: idOf(booking && booking.ownerId),
    providerId: walkerId || sitterId,
    providerRole: walkerId ? 'walker' : 'sitter',
  };
};

/** « 45,00 EUR » — vide si le montant n'est pas connu (on n'invente rien). */
const formatAmount = (amount, currency) => {
  const n = Number(amount);
  if (amount === null || amount === undefined || amount === '' || !Number.isFinite(n) || n <= 0) return '';
  const digits = require('../utils/currency').isZeroDecimal(currency) ? 0 : 2; // 667 — won et yen : jamais de décimale
  return `${n.toFixed(digits)} ${String(currency || '').toUpperCase()}`.trim();
};

/** Prend la marque (true = à nous d'envoyer). */
const claim = async (bookingId, key) => {
  const Booking = require('../models/Booking');
  const r = await Booking.updateOne({ _id: bookingId, notified0412: { $ne: key } }, { $addToSet: { notified0412: key } });
  return !!(r && r.modifiedCount > 0);
};
const release = async (bookingId, key) => {
  try { await require('../models/Booking').updateOne({ _id: bookingId }, { $pull: { notified0412: key } }); } catch (_) { /* tant pis */ }
};

const sendOnce = async (booking, key, params, deps = {}) => {
  if (!enabled()) return { sent: false, why: 'off' };
  if (!booking || !booking._id || !params.userId) return { sent: false, why: 'no_recipient' };
  try {
    if (!(await claim(booking._id, key))) return { sent: false, why: 'already' };
    const send = deps.send || require('./notificationSender').sendNotification;
    let out = null;
    try { out = await send(params); } catch (e) { logger.warn(`[annulation0412] ${key} réservation ${booking._id} : ${e?.message || e}`); }
    if (!out) { await release(booking._id, key); return { sent: false, why: 'not_sent' }; }
    return { sent: true, why: 'sent', out };
  } catch (e) {
    logger.warn(`[annulation0412] ${key} réservation ${booking && booking._id} : ${e?.message || e}`);
    return { sent: false, why: 'error' };
  }
};

/**
 * Le propriétaire a annulé une réservation NON payée, ou retiré sa demande → le prestataire.
 * @param {'unpaid'|'request'} kind  'unpaid' = il avait été choisi / avait accepté ; 'request' = demande jamais acceptée
 */
const notifyOwnerCancelledUnpaid = async (booking, kind = 'unpaid', deps = {}) => {
  const { ownerId, providerId, providerRole } = partiesOf(booking);
  return sendOnce(booking, `cancel_unpaid:${providerRole}`, {
    userId: providerId,
    role: providerRole,
    type: 'booking_cancelled_by_owner',
    templateType: kind === 'request' ? TEMPLATES.requestProvider : TEMPLATES.unpaidProvider,
    data: { bookingId: String(booking._id), cancelledBy: 'owner', paid: false },
    actor: { role: 'owner', id: ownerId || null },
  }, deps);
};

/**
 * Annulation d'un commun accord, confirmée par les deux parties → les deux.
 * @param {{refunded:boolean, amount?:number|string|null, currency?:string}} info
 */
const notifyMutualCancellation = async (booking, info = {}, deps = {}) => {
  const { ownerId, providerId, providerRole } = partiesOf(booking);
  const refundAmount = info.refunded ? formatAmount(info.amount, info.currency || (booking.pricing && booking.pricing.currency)) : '';
  const data = { bookingId: String(booking._id), cancelledBy: 'mutual', refunded: !!info.refunded, ...(refundAmount ? { refundAmount } : {}) };
  const [owner, provider] = await Promise.all([
    sendOnce(booking, 'cancel_mutual:owner', {
      userId: ownerId,
      role: 'owner',
      type: 'booking_refunded',
      templateType: info.refunded ? (refundAmount ? TEMPLATES.mutualOwner : TEMPLATES.mutualOwnerNoAmount) : TEMPLATES.mutualNoRefund,
      data,
      actor: { role: providerRole, id: providerId || null },
    }, deps),
    sendOnce(booking, `cancel_mutual:${providerRole}`, {
      userId: providerId,
      role: providerRole,
      type: 'booking_cancelled_by_owner',
      templateType: info.refunded ? TEMPLATES.mutualProvider : TEMPLATES.mutualNoRefund,
      data: { bookingId: String(booking._id), cancelledBy: 'mutual', refunded: !!info.refunded },
      actor: { role: 'owner', id: ownerId || null },
    }, deps),
  ]);
  return { owner, provider };
};

/**
 * Le remboursement automatique a échoué → le propriétaire : « le remboursement est traité à la main ».
 * @param {'owner'|'sitter'|'walker'} cancelledBy
 */
const notifyRefundManual = async (booking, cancelledBy = 'owner', deps = {}) => {
  const { ownerId, providerId, providerRole } = partiesOf(booking);
  const byProvider = cancelledBy === 'sitter' || cancelledBy === 'walker';
  return sendOnce(booking, 'refund_manual:owner', {
    userId: ownerId,
    role: 'owner',
    type: byProvider ? 'booking_cancelled_by_provider' : 'booking_refunded',
    templateType: TEMPLATES.refundManual,
    data: { bookingId: String(booking._id), cancelledBy, refundPending: true, ...(byProvider ? { providerType: cancelledBy } : {}) },
    actor: byProvider ? { role: providerRole, id: providerId || null } : { role: 'system', id: null },
  }, deps);
};

module.exports = { TEMPLATES, enabled, formatAmount, notifyOwnerCancelledUnpaid, notifyMutualCancellation, notifyRefundManual };
