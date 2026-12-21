/**
 * 21/12/2026 (FLO) — totaux « crédité / retiré » de l'admin (GET /admin/wallets).
 * Une réservation payée laisse DEUX lignes credit_booking : une ligne d'HISTORIQUE au paiement
 * (meta.withdrawable: false, le solde ne bouge pas) puis le vrai crédit à la fin du service
 * (withdrawable: true). L'admin additionnait les deux : Alex affichait « crédité 320 » pour 160 € gagnés.
 * Seul le vrai crédit compte désormais. Lecture seule.
 */
function walletMovesPipeline() {
  return [
    { $group: {
      _id: { u: '$userId', r: '$userRole' },
      credited: { $sum: { $cond: [
        { $and: [{ $eq: ['$type', 'credit_booking'] }, { $ne: ['$meta.withdrawable', false] }] },
        { $abs: '$amount' }, 0,
      ] } },
      withdrawn: { $sum: { $cond: [{ $and: [{ $eq: ['$type', 'debit_withdrawal'] }, { $in: ['$status', ['pending', 'processing', 'completed']] }] }, { $abs: '$amount' }, 0] } },
      lastWithdrawalAt: { $max: { $cond: [{ $eq: ['$type', 'debit_withdrawal'] }, '$createdAt', null] } },
    } },
  ];
}

module.exports = { walletMovesPipeline };
