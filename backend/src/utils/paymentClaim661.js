'use strict';

/**
 * 661 (FLO, contrôle ZOE du 10/12/2026) — « le paiement déclenche parfois un push et un e-mail qui répètent ».
 *
 * 1. PRISE DE MAIN ATOMIQUE du passage « payée ».
 *    L'app (POST /bookings/:id/confirm-payment) et le webhook Airwallex (payment_intent.succeeded) arrivent
 *    souvent dans la même seconde. Chacun lisait « pas encore payée » sur un document chargé AVANT, puis
 *    enregistrait : les deux envoyaient e-mails, push, messages de chat et ligne d'historique du portefeuille.
 *    Désormais l'enregistrement porte une CONDITION (`paymentStatus != 'paid'`) : un seul des deux appels
 *    réussit l'écriture et lance les effets ; l'autre constate « déjà payée » et n'envoie rien.
 *
 * 2. VERROU DE CRÉATION D'INTENTION (double appui sur « Payer »).
 *    Deux créations simultanées produisaient deux intentions Airwallex ; si l'app payait celle du 2e appui,
 *    la confirmation répondait 400 « ne correspond pas ». Un verrou court posé de façon atomique sur la
 *    réservation fait attendre le 2e appui, qui réutilise ensuite l'intention créée par le 1er (même montant).
 *
 * 3. FORMAT DU WEBHOOK : l'intention peut être dans `event.data.object` (documentation Airwallex) ou
 *    directement dans `event.data` (format lu par le code depuis l'origine). Les deux sont acceptés.
 */

const crypto = require('crypto');
const Booking = require('../models/Booking');
const { bookingChargeCents0912 } = require('./intentReuse0912');

const LOCK_TTL_MS_661 = 60 * 1000; // un verrou plus vieux (serveur redémarré en pleine création) est repris
const LOCK_WAIT_MS_661 = 15 * 1000;
const LOCK_POLL_MS_661 = 150;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * 666 (14/12/2026) — moyen de paiement réellement utilisé : 'googlepay', 'applepay', 'card'… lu sur la dernière
 * tentative de l'intention Airwallex. '' si Airwallex ne le dit pas (jamais deviné). Aucune donnée de carte gardée.
 */
const payMethod666 = (pi) => {
  const a = (pi && (pi.latest_payment_attempt || pi.latestPaymentAttempt)) || {};
  const m = a.payment_method || a.paymentMethod || {};
  const t = String(m.type || a.payment_method_type || '').trim().toLowerCase().replace(/[^a-z_]/g, '').slice(0, 30);
  return t;
};

/**
 * Enregistre `booking` (déjà modifié en mémoire : status/paymentStatus = 'paid'…) SEULEMENT si la réservation
 * n'est pas déjà payée en base. Retourne true si CET appel a fait la transition, false si un autre l'a faite.
 * Toute autre erreur est relancée (le webhook répond alors 500 et Airwallex relivre).
 */
const claimPaidSave661 = async (booking, { source, intentId, pi } = {}) => {
  // 669 — le code de remise naît AVEC le paiement : il est déjà dans l'e-mail « paiement confirmé » du propriétaire.
  if (!booking.handoverCode) booking.handoverCode = String(require('crypto').randomInt(1000, 10000));
  booking.paidClaim661 = { source: String(source || ''), intentId: String(intentId || ''), at: new Date(), method: payMethod666(pi) };
  booking.$where = { paymentStatus: { $ne: 'paid' } };
  try {
    await booking.save();
    return true;
  } catch (err) {
    const name = err && err.name;
    if (name === 'DocumentNotFoundError' || name === 'VersionError') {
      const fresh = await Booking.findById(booking._id).select('paymentStatus').lean();
      if (fresh && fresh.paymentStatus === 'paid') return false;
    }
    throw err;
  } finally {
    booking.$where = undefined;
  }
};

/**
 * Verrou de création d'intention. Renvoie :
 *   - un jeton (verrou pris par cet appel) ;
 *   - null si un autre appel le tient encore après l'attente (→ 409 PAYMENT_INTENT_BUSY) ;
 *   - '' si le verrou n'a pas pu être posé (base momentanément indisponible) : la création continue SANS
 *     verrou, comme avant le 661 (au pire deux intentions ; jamais de débit en plus, ni de paiement bloqué).
 */
const acquireIntentLock661 = async (bookingId, { waitMs = LOCK_WAIT_MS_661 } = {}) => {
  const token = crypto.randomBytes(8).toString('hex');
  const deadline = Date.now() + waitMs;
  for (;;) {
    const staleBefore = new Date(Date.now() - LOCK_TTL_MS_661);
    let got;
    try {
      got = await Booking.updateOne(
        {
          _id: bookingId,
          $or: [
            { 'paymentIntentLock661.token': { $in: [null, ''] } },
            { 'paymentIntentLock661.at': { $lt: staleBefore } },
          ],
        },
        { $set: { paymentIntentLock661: { token, at: new Date() } } },
      );
    } catch (e) {
      try { require('./logger').warn(`[paymentClaim661] verrou d'intention non posé (${e && e.message}) → création sans verrou`); } catch (_) { /* */ }
      return '';
    }
    if (got && got.modifiedCount > 0) return token;
    if (Date.now() >= deadline) return null;
    await sleep(LOCK_POLL_MS_661);
  }
};

const releaseIntentLock661 = async (bookingId, token) => {
  if (!token) return;
  try {
    await Booking.updateOne(
      { _id: bookingId, 'paymentIntentLock661.token': token },
      { $set: { paymentIntentLock661: { token: null, at: null } } },
    );
  } catch (_) { /* le verrou expire seul après LOCK_TTL_MS_661 */ }
};

/**
 * Objet « intention » d'un événement webhook Airwallex, quel que soit le format :
 *   { name, data: { object: { id, amount, … } } }  (documentation Airwallex)
 *   { name, data: { id, amount, … } }              (format lu depuis l'origine)
 */
const webhookObjectEnabled661 = () => /^(on|1|true|yes)$/i.test(String(process.env.AIRWALLEX_WEBHOOK_OBJECT_661 || '').trim());
let warnedObject661 = false;
const webhookObject661 = (event) => {
  const data = event && typeof event === 'object' ? (event.data || event) : null;
  if (data && data.object && typeof data.object === 'object' && !Array.isArray(data.object)) {
    // 661 (session du 10/12) — INTERRUPTEUR AIRWALLEX_WEBHOOK_OBJECT_661=on, ÉTEINT par défaut. Personne n'a encore
    // établi le format réellement reçu en production : si c'est celui de la documentation, le webhook n'a jamais
    // rien traité, et le lire d'un coup activerait des effets jamais vus (dont le remboursement automatique des
    // vérifications de carte à 0,50 €). Éteint : comportement d'avant + UNE ligne de journal par démarrage, pour
    // trancher en lisant les journaux Render avant d'allumer.
    if (webhookObjectEnabled661()) return data.object;
    if (!warnedObject661) {
      warnedObject661 = true;
      try { require('./logger').warn(`[airwallex.webhook] événement « ${event && event.name} » reçu au format data.object : NON lu (AIRWALLEX_WEBHOOK_OBJECT_661 éteint)`); } catch (_) { /* jamais bloquant */ }
    }
  }
  return data;
};

/**
 * Une intention RÉUSSIE qui n'est pas celle enregistrée sur la réservation peut-elle la payer ?
 * Oui seulement si ses métadonnées désignent CETTE réservation et si son montant est le prix accepté
 * (ou le prix moins la réduction fidélité rattachée à cette réservation, plafonnée à la commission).
 *   → { ok: true } | { ok: false, code }
 */
const otherIntentAcceptable661 = (pi, booking, { discountMajor = 0 } = {}) => {
  const piBookingId = String((pi && pi.metadata && (pi.metadata.bookingId || pi.metadata.booking_id)) || '').trim();
  if (piBookingId !== String(booking._id)) return { ok: false, code: 'PAYMENT_INTENT_MISMATCH' };
  const major = Number(pi && pi.amount);
  if (!Number.isFinite(major) || major <= 0) return { ok: false, code: 'PAYMENT_INTENT_AMOUNT_MISMATCH' };
  const cents = Math.round(major * 100);
  const full = bookingChargeCents0912(booking);
  const discounted = discountMajor > 0 ? bookingChargeCents0912(booking, discountMajor) : null;
  if (cents !== full && cents !== discounted) return { ok: false, code: 'PAYMENT_INTENT_AMOUNT_MISMATCH' };
  const cur = String((pi && pi.currency) || '').trim().toUpperCase();
  const want = String((booking.pricing && booking.pricing.currency) || '').trim().toUpperCase();
  if (cur && want && cur !== want) return { ok: false, code: 'PAYMENT_INTENT_CURRENCY_MISMATCH' };
  return { ok: true };
};

function matchesBooking675(pi, booking, expectedId) {
  if (!pi || !expectedId || !booking?._id || (pi.id && String(pi.id) !== String(expectedId))) return false;
  const ids = [pi.metadata?.bookingId, pi.metadata?.booking_id].filter(v => v != null && String(v).trim());
  return ids.length ? ids.every(id => String(id).trim() === String(booking._id))
    : String(booking.airwallexPaymentIntentId || '') === String(expectedId);
}

module.exports = {
  matchesBooking675,
  claimPaidSave661,
  payMethod666,
  acquireIntentLock661,
  releaseIntentLock661,
  webhookObject661,
  otherIntentAcceptable661,
  LOCK_TTL_MS_661,
};
