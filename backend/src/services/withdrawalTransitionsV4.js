'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4 — « Traiter les notifications authentifiées en dédoublonnant les événements et
 * les transitions hors ordre ») — CHANGEMENTS D'ÉTAT d'un retrait prestataire, dans l'ordre seulement, chacun fait
 * UNE fois (mise à jour conditionnelle atomique). Utilisé par le webhook Airwallex et la synchronisation du
 * planificateur quand FINANCE_V4=on.
 *
 *   pending / processing → completed      (virement confirmé)
 *   pending / processing → failed          (rejeté) : portefeuille RECRÉDITÉ une seule fois (journal + meta)
 *   completed            → failed          (retour bancaire après virement) : idem, recrédité une seule fois
 *   failed               → completed       REFUSÉ (hors ordre : l'argent a déjà été rendu au portefeuille) → anomalie
 *                                           journalisée « À vérifier », aucun changement
 *   même état rejoué                        → aucun effet, aucune notification
 * Renvoie { changed, from, to, doc, anomaly }.
 */

const { journal } = require('./financeJournalV4');

const roleModel = (role) => (role === 'walker' ? require('../models/Walker') : require('../models/Sitter'));

async function markCompleted(filter, { source = 'sync', proof = '', now = new Date() } = {}) {
  const WalletTransaction = require('../models/WalletTransaction');
  const base = { ...filter, type: 'debit_withdrawal' };
  const doc = await WalletTransaction.findOneAndUpdate(
    { ...base, status: { $in: ['pending', 'processing'] } },
    { $set: { status: 'completed', completedAt: now, failureReason: '', awaitingSettlement: false, expectedSettlementAt: null, lastProof: proof, lastProofAt: now } },
    { new: true },
  );
  if (doc) {
    await journal({ scope: 'provider', actor: source, action: 'transition', decision: 'completed', currency: doc.currency, ref: String(doc._id), proof });
    return { changed: true, to: 'completed', doc };
  }
  const cur = await WalletTransaction.findOne(base).lean();
  if (cur && cur.status === 'failed') {
    await journal({ scope: 'provider', actor: source, action: 'transition', decision: 'out_of_order:failed_then_completed', currency: cur.currency, ref: String(cur._id), proof, detail: { note: 'Confirmation reçue APRÈS un rejet déjà recrédité : à vérifier chez Airwallex (risque de double paiement).' } });
    await WalletTransaction.updateOne({ _id: cur._id }, { $set: { 'meta.outOfOrderCompletedAt': now, 'meta.toVerify': true } });
    return { changed: false, from: 'failed', doc: cur, anomaly: 'failed_then_completed' };
  }
  return { changed: false, from: cur ? cur.status : null, doc: cur };
}

async function markFailed(filter, { source = 'sync', reason = '', proof = '', now = new Date() } = {}) {
  const WalletTransaction = require('../models/WalletTransaction');
  const base = { ...filter, type: 'debit_withdrawal' };
  const cur = await WalletTransaction.findOne(base).lean();
  if (!cur) return { changed: false, from: null, doc: null };
  if (!['pending', 'processing', 'completed'].includes(cur.status) || (cur.meta && cur.meta.recreditedV4)) {
    return { changed: false, from: cur.status, doc: cur };
  }
  const doc = await WalletTransaction.findOneAndUpdate(
    { _id: cur._id, status: cur.status, 'meta.recreditedV4': { $ne: true } },
    { $set: {
      status: 'failed', failureReason: String(reason || '').slice(0, 400), lastProof: proof, lastProofAt: now,
      'meta.recreditedV4': true, ...(cur.status === 'completed' ? { 'meta.returnedAfterCompletion': true } : {}),
    } },
    { new: true },
  );
  if (!doc) return { changed: false, from: cur.status, doc: cur }; // un autre passage l'a fait
  const amount = Math.abs(Number(doc.amount) || 0);
  const Model = roleModel(doc.userRole);
  const upd = await Model.findByIdAndUpdate(doc.userId, { $inc: { walletBalance: amount } }, { new: true }).select('walletBalance');
  // Pas de ligne 'refund' : le retrait passé en 'failed' ne compte plus comme débit (moneyAudit2112 R3), le recrédit
  // est donc déjà « expliqué » ; une ligne de plus doublerait le solde recalculé. Trace : meta + journal.
  await WalletTransaction.updateOne({ _id: doc._id }, { $set: { 'meta.recreditedAt': now, 'meta.balanceAfterRecredit': upd ? upd.walletBalance : null } });
  await journal({ scope: 'provider', actor: source, action: 'transition', decision: `failed_from_${cur.status}_recredited`, currency: doc.currency, ref: String(doc._id), proof, detail: { reason: String(reason).slice(0, 200) } });
  return { changed: true, from: cur.status, to: 'failed', doc };
}

module.exports = { markCompleted, markFailed };
