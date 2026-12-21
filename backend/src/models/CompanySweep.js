/**
 * Company Sweep model — v23.1 part 86.
 *
 * Tracks every "Retirer mes bénéfices" action triggered from the admin
 * dashboard. One row per Airwallex Payout sent to the company beneficiary.
 *
 * Daniel : "controle des retrait pour ma societer". The admin page lists
 * the most recent sweeps so Daniel can see :
 *   - quand il a retiré
 *   - combien
 *   - vers quel beneficiary
 *   - quel statut côté Airwallex (initiated / completed / failed)
 */
const mongoose = require('mongoose');

const companySweepSchema = new mongoose.Schema(
  {
    triggeredBy: {
      type: String,
      default: 'admin', // 'admin' | 'cron' | 'api'
    },
    beneficiaryId: { type: String, required: true, trim: true },
    currency: { type: String, required: true, uppercase: true, trim: true },
    amount: { type: Number, required: true }, // major units (EUR not cents)
    requestedAmount: { type: Number, default: null }, // null = swept full available
    payoutId: { type: String, default: '', trim: true },
    status: {
      type: String,
      // 21/12/2026 (FLO, V4, FINANCE_V4=on) — 'reserved' = montant réservé sous verrou, pas encore envoyé ;
      // 'sending' = appel Airwallex en cours (sans réponse : statut INCERTAIN, interroger avant tout nouvel envoi).
      // Les deux comptent comme « engagé » dans le plafond (services/financeLedgerV4).
      enum: ['reserved', 'sending', 'initiated', 'completed', 'failed'],
      default: 'initiated',
      index: true,
    },
    failureReason: { type: String, default: '' },
    completedAt: { type: Date, default: null },
    // 21/12/2026 (FLO, V4) — montant exact en unités mineures, clé d'idempotence de la commande (une commande rejouée
    // = un seul effet), request_id envoyé à Airwallex (persisté AVANT l'appel), dernière preuve datée.
    amountMinor: { type: Number, default: null },
    idempotencyKey: { type: String, default: undefined },
    requestId: { type: String, default: '' },
    capMinorAtReservation: { type: Number, default: null },
    sendingAt: { type: Date, default: null },
    lastProof: { type: String, default: '' },
    lastProofAt: { type: Date, default: null },
    reservedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

companySweepSchema.index({ createdAt: -1 });
companySweepSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('CompanySweep', companySweepSchema);
