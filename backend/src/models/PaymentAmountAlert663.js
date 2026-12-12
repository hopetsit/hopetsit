/**
 * 663 (consolidation, alerte de FLO) — ÉCART DE MONTANT À L'ENCAISSEMENT d'une réservation : le montant réellement
 * débité (Airwallex) ne correspond pas au total de la réservation (au-delà de la seule réduction fidélité possible).
 * La réservation reste marquée payée comme avant (aucun client bloqué) : cette ligne sert à l'admin pour regarder.
 * Une ligne par (réservation, intention). Lecture : GET /api/v1/admin/amount-alerts-663.
 */
const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, index: true },
    intentId: { type: String, default: '' },
    source: { type: String, default: '' }, // 'webhook' | 'confirm'
    chargedCents: { type: Number, default: null },
    chargedCurrency: { type: String, default: '' },
    expectedCents: { type: Number, default: null },
    minExpectedCents: { type: Number, default: null },
    bookingCurrency: { type: String, default: '' },
    reason: { type: String, default: '' }, // 'amount_high' | 'amount_low' | 'currency' | 'unreadable'
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
schema.index({ bookingId: 1, intentId: 1 }, { unique: true });

module.exports = mongoose.models.PaymentAmountAlert663 || mongoose.model('PaymentAmountAlert663', schema);
