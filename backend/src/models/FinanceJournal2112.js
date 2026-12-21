/**
 * 21/12/2026 (FLO, refonte admin V4, 02-FINANCES.md « Journaliser acteur, date, preuve et décision avec données
 * masquées ») — JOURNAL des décisions d'argent : chaque demande de retrait (société ou prestataire), chaque refus,
 * réservation, envoi, réponse du fournisseur, transition et rapprochement. Jamais d'IBAN, d'e-mail ou de jeton en
 * clair : comptes masqués (4 derniers caractères). Append-only (aucune route ne modifie une ligne).
 */
const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now, index: true },
    scope: { type: String, enum: ['company', 'provider'], required: true, index: true },
    actor: { type: String, default: '' }, // admin:<id> | sitter:<id> | walker:<id> | scheduler | webhook | sync
    action: { type: String, required: true }, // request | refuse | reserve | send | sent | failed | uncertain | reconcile | transition | replay
    decision: { type: String, default: '' }, // ok | refused:<code> | replay | uncertain | ...
    currency: { type: String, default: '' },
    amountMinor: { type: Number, default: null },
    capMinor: { type: Number, default: null },
    ref: { type: String, default: '', index: true }, // id du retrait (CompanySweep / WalletTransaction)
    idempotencyKey: { type: String, default: '' },
    requestId: { type: String, default: '' }, // request_id Airwallex
    proof: { type: String, default: '' }, // id du virement, statut fournisseur, date de lecture
    accountMasked: { type: String, default: '' },
    detail: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { versionKey: false },
);

module.exports = mongoose.models.FinanceJournal2112 || mongoose.model('FinanceJournal2112', schema);
