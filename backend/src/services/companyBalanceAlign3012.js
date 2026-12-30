'use strict';

/**
 * 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, corrige ») — UN SEUL MONTANT RETIRABLE dans l'admin.
 *
 * Avant : la carte verte affichait le calcul companyBalance2112 (49,60 €) alors que le retrait applique le plafond V4
 * (financeLedgerV4, 0 € ce jour-là). Quand FINANCE_V4 est allumé, GET /admin/company-balance rend maintenant, dans
 * `withdrawable`, le plafond réellement appliqué ; l'ancien montant reste lisible dans `withdrawableOld`.
 * Plafond illisible ou « À vérifier » → 0 et `toVerify: true`, jamais un montant que le serveur refuserait.
 * FINANCE_V4 éteint : rien n'est changé. Fonction PURE sur l'objet reçu (aucune lecture, aucune écriture).
 */
function alignWithV4(out) {
  const v4 = out && out.v4;
  if (!v4 || !v4.active || !Array.isArray(out.currencies)) return out;
  const major = (minor, cur) => { const z = cur === 'JPY' || cur === 'KRW' ? 1 : 100; return Math.round(Number(minor) || 0) / z; };
  for (const c of out.currencies) {
    const v = (v4.currencies || []).find((x) => x.currency === c.currency);
    c.withdrawableOld = c.withdrawable;
    c.toVerify = !v || v.capMinor === null || v.capMinor === undefined;
    c.withdrawable = c.toVerify ? 0 : Number(v.cap);
    c.limitedByAvailable = !c.toVerify && v.limitedBy === 'tresorerie';
    if (!v) continue;
    const i = v.inputsMinor || {}; const d = v.detailMinor || {};
    c.swept = major((i.retire || 0) + (i.engage || 0), c.currency);
    // Le calcul, ligne par ligne, pour l'expliquer à l'écran.
    c.why = {
      earned: major((i.commissions || 0) + (i.identites || 0) + (i.boutique || 0), c.currency),
      cardFees: major(d.fees, c.currency),
      otherCorrections: major(d.negativeAdjustments, c.currency),
      returned: major(d.sweepsReturned, c.currency),
      returnedFees: major(d.sweepReturnFees, c.currency),
      withdrawn: c.swept,
      left: v.gainsMinor === null || v.gainsMinor === undefined ? null : major(v.gainsMinor, c.currency),
      free: v.freeMinor === null || v.freeMinor === undefined ? null : major(v.freeMinor, c.currency),
      ownTests: major(((v.unattributed || []).find((u) => u.kind === 'test_commission') || {}).amountMinor, c.currency),
    };
  }
  return out;
}

module.exports = { alignWithV4 };
