/**
 * 663 (consolidation, alerte de FLO) — GARDE-FOU MONTANT à l'encaissement d'une réservation.
 * Quand le montant réellement débité diffère du total de la réservation, on écrit une alerte admin
 * (models/PaymentAmountAlert663) et une ligne de journal en erreur. RIEN d'autre : la réservation reste marquée payée
 * comme aujourd'hui (aucun client bloqué), aucun remboursement, aucun mouvement d'argent.
 * Tolérance : la seule réduction possible est la remise fidélité, plafonnée à la commission → un débit entre
 * (total − commission) et total, dans la devise de la réservation, est normal.
 * Coupe-circuit : AMOUNT_GUARD_663=off.
 */
const logger = require('../utils/logger');

const enabled = () => String(process.env.AMOUNT_GUARD_663 || '').trim().toLowerCase() !== 'off';

/** Verdict pur : null si le montant est normal, sinon { reason, chargedCents, expectedCents, minExpectedCents }. */
const verdict663 = (booking, amount, currency) => {
  const p = (booking && booking.pricing) || {};
  const { bookingChargeCents0912 } = require('../utils/intentReuse0912');
  const expected = bookingChargeCents0912(booking);
  if (expected == null) return null; // réservation sans total : rien à comparer
  const commission = Number(p.commission);
  const minExpected = Number.isFinite(commission) && commission > 0
    ? bookingChargeCents0912(booking, commission) : expected;
  const major = Number(amount);
  const want = String(p.currency || 'EUR').trim().toUpperCase();
  const cur = String(currency || '').trim().toUpperCase();
  const base = { expectedCents: expected, minExpectedCents: minExpected, chargedCurrency: cur, bookingCurrency: want };
  if (!Number.isFinite(major) || major <= 0) return { reason: 'unreadable', chargedCents: null, ...base };
  const cents = Math.round(major * 100);
  if (cur && cur !== want) return { reason: 'currency', chargedCents: cents, ...base };
  if (cents > expected) return { reason: 'amount_high', chargedCents: cents, ...base };
  if (cents < minExpected) return { reason: 'amount_low', chargedCents: cents, ...base };
  return null;
};

/** Contrôle et alerte (jamais d'exception, jamais d'attente imposée à l'appelant). */
const checkCharged663 = (booking, { amount, currency, source = '', intentId = '' } = {}) => {
  try {
    if (!enabled() || !booking || !booking._id) return Promise.resolve(null);
    const v = verdict663(booking, amount, currency);
    if (!v) return Promise.resolve(null);
    logger.error(`[amount663] écart de montant réservation ${booking._id} (${source}) : débité ${v.chargedCents} ${v.chargedCurrency || '?'} ≠ attendu ${v.minExpectedCents}–${v.expectedCents} ${v.bookingCurrency} (${v.reason}) — réservation laissée payée`);
    let ready = false;
    try { ready = require('mongoose').connection.readyState === 1; } catch (_) { ready = false; }
    if (!ready) return Promise.resolve(v);
    const Alert = require('../models/PaymentAmountAlert663');
    return Alert.updateOne(
      { bookingId: String(booking._id), intentId: String(intentId || '') },
      { $setOnInsert: { bookingId: String(booking._id), intentId: String(intentId || ''), source: String(source), ...v, createdAt: new Date() } },
      { upsert: true },
    ).then(() => v).catch((e) => { logger.warn(`[amount663] alerte non écrite : ${e && e.message ? e.message : e}`); return v; });
  } catch (_) {
    return Promise.resolve(null);
  }
};

module.exports = { verdict663, checkCharged663 };
