/**
 * 08/12 (lot B) — lecture seule : rendre lisibles le prix, le débit et le versement.
 *
 * Aucun calcul de prix ici, aucune écriture : on RELIT ce que le serveur a déjà
 * enregistré (booking.pricing, statut du paiement, statut du versement) et on le
 * met en forme pour l'app (« Paiements et reçus », « Mes gains », récapitulatif
 * avant « Payer »).
 *
 * Fonctions pures, testées par tests/money0812.test.js.
 */

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null));
const iso = (d) => {
  if (!d) return null;
  if (d instanceof Date) return Number.isNaN(d.getTime()) ? null : d.toISOString();
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
};

/**
 * Résumé du prix d'une réservation, tel qu'enregistré.
 *
 *   total      = ce que paie le propriétaire (pricing.totalPrice)
 *   commission = frais HoPetSit (pricing.commission)
 *   agreed     = prix convenu avec le prestataire = total − commission
 *   netPayout  = ce que touche le prestataire (pricing.netPayout)
 *   consistent = agreed == netPayout (modèle « frais en plus », v18.9.8)
 *
 * `budget` = budget INDICATIF saisi par le propriétaire dans sa demande (Post),
 * null s'il n'y en a pas.
 *
 * @param {object} booking document Booking (lean ou mongoose)
 * @param {object|null} post   document Post (budget, budgetCurrency) ou null
 */
function buildPriceSummary0812(booking, post = null) {
  const p = (booking && booking.pricing) || {};
  const currency = String(p.currency || 'EUR').toUpperCase();
  const total = num(p.totalPrice);
  const commission = num(p.commission);
  const netPayout = num(p.netPayout);
  const rate = num(p.commissionRate);
  const hasPrice = total !== null && total > 0 && commission !== null && commission >= 0;
  const agreed = hasPrice ? round2(total - commission) : null;
  const consistent = hasPrice && netPayout !== null && Math.abs(agreed - netPayout) <= 0.011;
  const budgetRaw = post ? num(post.budget) : null;
  const budget = budgetRaw !== null && budgetRaw > 0 ? round2(budgetRaw) : null;
  const budgetCurrency = budget !== null
    ? String((post && post.budgetCurrency) || currency).toUpperCase()
    : '';
  const paymentStatus = String((booking && booking.paymentStatus) || 'pending');
  return {
    bookingId: booking && booking._id ? String(booking._id) : (booking && booking.id ? String(booking.id) : ''),
    currency,
    total: hasPrice ? round2(total) : null,
    commission: hasPrice ? round2(commission) : null,
    commissionRate: rate !== null ? rate : null,
    // Pourcentage calculé sur le PRIX CONVENU (20 % en plus du prix du prestataire),
    // jamais sur le total (≈ 16,7 %).
    commissionPct: hasPrice && agreed > 0 ? Math.round((commission / agreed) * 100) : null,
    agreed,
    netPayout: netPayout !== null ? round2(netPayout) : null,
    addOnsTotal: num(p.addOnsTotal) !== null ? round2(p.addOnsTotal) : 0,
    // 667 — supplément par animal, compris dans `agreed` et `netPayout` ; null si aucun.
    extraPets: require('./directPrice667').extraPetsView(p),
    consistent,
    budget,
    budgetCurrency,
    // Écart budget → prix convenu, seulement dans la même devise (sinon rien : jamais de conversion inventée).
    budgetGap: budget !== null && agreed !== null && budgetCurrency === currency ? round2(agreed - budget) : null,
    status: String((booking && booking.status) || ''),
    paymentStatus,
    paidAt: iso(booking && booking.paidAt),
    refundedAt: iso(booking && booking.refundedAt),
    // 'refund' = remboursement demandé mais refusé par le prestataire de paiement : traité par le support.
    refundPending: paymentStatus === 'refund',
    payoutStatus: String((booking && booking.payoutStatus) || 'pending'),
    payoutAt: iso(booking && booking.payoutAt),
  };
}

/**
 * Cause lisible (code) d'un retrait en attente ou échoué, à partir de la
 * `failureReason` interne (texte technique horodaté, jamais montré tel quel).
 *   'iban_missing'    → l'utilisateur doit (re)saisir son IBAN : action requise
 *   'iban_unverified' → vérification de l'IBAN par HoPetSit : rien à faire
 *   'bank_rejected'   → virement rejeté par la banque
 *   null              → rien de connu
 */
function withdrawalIssue0812(failureReason) {
  const s = String(failureReason || '').toLowerCase();
  if (!s) return null;
  if (s.includes('non vérifié') || s.includes('non verifie')) return 'iban_unverified';
  if (s.includes('iban non configuré') || s.includes('titulaire iban manquant') || s.includes('iban illisible')
    || s.includes('iban non configure')) return 'iban_missing';
  if (s.includes('rejeté par la banque') || s.includes('rejete par la banque')) return 'bank_rejected';
  return null;
}

/**
 * Vue d'une transaction du portefeuille pour l'app (GET /wallet/transactions).
 * Reprend exactement les champs d'avant + `reference` et `issue` (08/12).
 */
function walletTransactionView0812(t) {
  return {
    id: t._id,
    type: t.type,
    amount: t.amount,
    currency: t.currency,
    status: t.status,
    balanceAfter: t.balanceAfter,
    bookingId: (t.bookingId && t.bookingId._id) || null,
    serviceType: (t.bookingId && t.bookingId.serviceType) || '',
    productType: t.productType || '',
    withdrawalMethod: t.withdrawalMethod || '',
    createdAt: t.createdAt,
    completedAt: t.completedAt,
    meta: t.meta || {},
    // 08/12 — référence du virement (identifiant du prestataire de paiement) et
    // cause lisible d'un retrait bloqué. La raison interne n'est jamais exposée.
    reference: t.type === 'debit_withdrawal' ? String(t.referenceId || '') : '',
    issue: withdrawalIssueView2112(t),
    // 21/12 (FLO) — retrait qui attend le règlement Airwallex : « Virement prévu vers le … » (ISO, sinon null).
    expectedAt: withdrawalIssueView2112(t) === 'awaiting_settlement' && t.expectedSettlementAt
      ? new Date(t.expectedSettlementAt).toISOString() : null,
  };
}

/**
 * 21/12 — cause affichée d'un retrait non terminé : une cause « à corriger » (IBAN, banque) reste prioritaire ;
 * sinon 'awaiting_settlement' quand le retrait attend le règlement Airwallex (rien à faire, virement prévu).
 */
function withdrawalIssueView2112(t) {
  if (!t || t.type !== 'debit_withdrawal' || t.status === 'completed') return null;
  const known = withdrawalIssue0812(t.failureReason);
  if (known) return known;
  if (t.status === 'pending' && t.awaitingSettlement === true) return 'awaiting_settlement';
  return null;
}

module.exports = { buildPriceSummary0812, withdrawalIssue0812, walletTransactionView0812, withdrawalIssueView2112 };
