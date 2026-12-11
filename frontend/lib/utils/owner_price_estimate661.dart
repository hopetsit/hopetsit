// 661 (Daniel, 09/12 — « 2 ter » + §5) — côté gardien et promeneur : quand la
// demande porte `ownerPriceFixed: true` (posé par le serveur, voir
// backend/src/utils/postBudget587.publicBudget), le prix annoncé par le
// propriétaire EST ce que touche le prestataire. Le tarif de son profil n'entre
// jamais dans ce chiffre. Aucun calcul nouveau : OwnerPrice661 (même règle que
// le serveur, estimatePricing620 → unitTotal = budget).
import 'package:get/get.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/owner_price661.dart';
import 'package:hopetsit/utils/post_price_estimator.dart';

/// Estimation « prix fixé par le propriétaire » de [post], ou null (pas de
/// marqueur, budget vide) → l'écran garde son comportement d'avant.
///   net  = le prix du propriétaire (ce que touche le prestataire) ;
///   brut = ce prix + frais (20 % ; un prestataire Top est à 15 %, le total
///          réel du propriétaire est alors un peu plus bas — le net, lui, ne
///          change pas).
PostPriceEstimate? ownerFixedEstimate661(PostModel post) {
  if (!post.ownerPriceFixed) return null;
  final String cur = post.budgetCurrency.trim().isNotEmpty
      ? post.budgetCurrency.trim().toUpperCase()
      : 'EUR';
  final OwnerPrice661? p = OwnerPrice661.of(post.budget, cur);
  if (p == null) return null;
  return PostPriceEstimate(
    brut: p.total,
    net: p.price,
    commission: p.fee,
    currency: cur,
    breakdown: 'apply661_owner_price'.tr,
    unit: 'owner_price',
  );
}
