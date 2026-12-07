// 655 (PAM, audit ZOE P1 n°1) — accueil gardien / promeneur : une annonce =
// une carte COURTE (service · animal, dates, « à 2 km », « Tu reçois 600 € »
// en gros, bouton « Voir ») ; la fiche complète s'ouvre au toucher, en place.
// Les annonces sont classées de la plus proche à la plus lointaine.
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/post_price_estimator.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';

/// `--dart-define=SHORT_POSTS_655=false` : les cartes complètes d'avant.
const bool kShortPosts655 = bool.fromEnvironment('SHORT_POSTS_655', defaultValue: true);

/// Réglage effectif (les tests peuvent le forcer).
class ShortPosts655 {
  ShortPosts655._();
  static bool on = kShortPosts655;
  static void reset() => on = kShortPosts655;
}

/// ZOE P2 (06/12) — le prix de MA candidature (négocié s'il a été accepté,
/// `pricing.negotiated2211`) remplace l'estimation calculée sur mes tarifs :
/// la carte et la fiche disent ce que la réservation dira (« Tu reçois
/// 16,67 € », pas 20 €). Candidatures en attente ou acceptées seulement.
/// postId → estimation. Pure.
Map<String, PostPriceEstimate> myApplicationPrices655(Iterable<Map<String, dynamic>> apps) {
  double? n(dynamic v) {
    if (v is num) return v.isFinite ? v.toDouble() : null;
    if (v is String) return double.tryParse(v.trim());
    return null;
  }

  final out = <String, PostPriceEstimate>{};
  for (final a in apps) {
    final st = (a['status']?.toString() ?? '').toLowerCase();
    if (st != 'pending' && st != 'accepted') continue;
    final pv = a['postId'];
    final postId = (pv is Map ? (pv['_id'] ?? pv['id']) : pv)?.toString() ?? '';
    if (postId.isEmpty || postId == 'null') continue;
    final pr = a['pricing'];
    if (pr is! Map) continue;
    final total = n(pr['totalPrice']);
    final net = n(pr['netPayout']) ?? n(pr['netAmount']);
    if (total == null || total <= 0 || net == null || net <= 0) continue;
    final cur = (pr['currency']?.toString() ?? '').trim().toUpperCase();
    out[postId] = PostPriceEstimate(
      brut: total,
      net: net,
      commission: (total - net) < 0 ? 0 : total - net,
      currency: cur.isEmpty ? 'EUR' : cur,
      breakdown: '',
      unit: '',
    );
  }
  return out;
}

/// 655 (audit ZOE n°16) — annonces où le propriétaire M'A CHOISI et n'a pas
/// encore payé : postId → prénom du propriétaire. Une candidature « accepted »
/// dont la réservation est payée, annulée ou refusée n'y est pas. Pure.
Map<String, String> chosenAwaitingPay655(Iterable<Map<String, dynamic>> apps) {
  final out = <String, String>{};
  for (final a in apps) {
    if ((a['status']?.toString() ?? '').toLowerCase() != 'accepted') continue;
    final postId = a['postId']?.toString() ?? '';
    if (postId.isEmpty || postId == 'null') continue;
    final b = a['bookingId'];
    if (b is Map) {
      final pay = (b['paymentStatus']?.toString() ?? '').toLowerCase();
      final st = (b['status']?.toString() ?? '').toLowerCase();
      if (pay == 'paid' || pay == 'refunded' || pay == 'refund') continue;
      if (const <String>{'cancelled', 'refunded', 'completed', 'rejected', 'expired'}.contains(st)) continue;
    }
    final o = a['owner'];
    String first = '';
    if (o is Map) {
      first = (o['firstName']?.toString() ?? '').trim();
      if (first.isEmpty) first = (o['name']?.toString() ?? '').trim().split(RegExp(r'\s+')).first;
    }
    out[postId] = first;
  }
  return out;
}

/// ZOE P3 (06/12) — demandes où MA candidature a été retenue (payée ou non,
/// hors annulée / refusée) : postId → prénom du propriétaire. Sur la fiche
/// complète, « Déjà réservé » (cadenas) devient « Camille a retenu ta
/// candidature » pour CE prestataire. Pure.
Map<String, String> chosenMine655(Iterable<Map<String, dynamic>> apps) {
  final out = <String, String>{};
  for (final a in apps) {
    if ((a['status']?.toString() ?? '').toLowerCase() != 'accepted') continue;
    final pv = a['postId'];
    final postId = (pv is Map ? (pv['_id'] ?? pv['id']) : pv)?.toString() ?? '';
    if (postId.isEmpty || postId == 'null') continue;
    final b = a['bookingId'];
    if (b is Map) {
      final st = (b['status']?.toString() ?? '').toLowerCase();
      if (const <String>{'cancelled', 'rejected', 'expired', 'refunded'}.contains(st)) continue;
    }
    final o = a['owner'];
    String first = '';
    if (o is Map) {
      first = (o['firstName']?.toString() ?? '').trim();
      if (first.isEmpty) first = (o['name']?.toString() ?? '').trim().split(RegExp(r'\s+')).first;
    }
    out[postId] = first;
  }
  return out;
}

/// BOB 06/12 — le propriétaire a retenu UNE AUTRE candidature de la même
/// demande sans payer : le serveur pose `otherChosen655: true` sur la mienne
/// (encore en attente). Absent (ancien serveur) → rien. Pure.
Set<String> otherChosen655(Iterable<Map<String, dynamic>> apps) {
  final out = <String>{};
  for (final a in apps) {
    if ((a['status']?.toString() ?? '').toLowerCase() != 'pending') continue;
    if (a['otherChosen655'] != true) continue;
    final pv = a['postId'];
    final postId = (pv is Map ? (pv['_id'] ?? pv['id']) : pv)?.toString() ?? '';
    if (postId.isEmpty || postId == 'null') continue;
    out.add(postId);
  }
  return out;
}

/// « Camille t'a choisi · paiement attendu » (prénom inconnu : « Le propriétaire »).
String chosenLine655(String first) =>
    'post655_chosen_line'.tr.replaceAll('{name}', first.isNotEmpty ? first : 'ux651_owner_fallback'.tr);

class ShortPostCard655 extends StatelessWidget {
  const ShortPostCard655({
    super.key,
    required this.postId,
    required this.accent,
    required this.title,
    required this.dates,
    required this.km,
    required this.city,
    required this.gain,
    required this.hint,
    required this.sent,
    required this.reserved,
    required this.boosted,
    required this.onOpen,
    this.chosenBy,
    this.kmExact,
    this.kmServer,
    this.pets = const <PostPet>[],
    this.keptBy,
    this.otherChosen = false,
  });

  /// ZOE P3 — ma candidature retenue (payée ou non) : prénom du propriétaire.
  final String? keptBy;
  /// BOB 06/12 — un autre profil est retenu, ma candidature reste ouverte.
  final bool otherChosen;

  final String postId;
  final Color accent;
  /// « Garde à domicile · Rex ».
  final String title;
  final String dates;
  final int? km;
  /// 655 (lot 8) — distance exacte (profil → point affiché) : écrite comme
  /// sur la PawMap (« 500 m », « 3.8 km ») ; prioritaire sur [km].
  final double? kmExact;

  /// Lot 9 (BOB B) — `distanceKm655` du serveur (« à ~8 km », la même que
  /// chez le propriétaire) : passe avant [kmExact] et [km].
  final double? kmServer;

  /// Lot 10 (Daniel : « l'animal est essentiel ») — vignette(s) à gauche et
  /// 1re ligne « Rex · Golden retriever · 3 ans » AVANT le service.
  final List<PostPet> pets;
  final String city;
  /// Montant net déjà formaté (« 600 € ») ; '' = inconnu.
  final String gain;
  /// Phrase à la place du gain quand le tarif manque.
  final String hint;
  final bool sent;
  final bool reserved;
  final bool boosted;
  final VoidCallback onOpen;

  /// 655 — prénom du propriétaire qui m'a choisi (paiement attendu) ; null sinon.
  final String? chosenBy;

  @override
  Widget build(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    final Color ink = AppColors.accentOn(context, accent);
    final String where = <String>[
      if (kmServer != null && approxKm655(kmServer!).isNotEmpty)
        'post655_dist'.tr.replaceAll('{d}', approxKm655(kmServer!))
      else if (kmExact != null && pawKm655(kmExact!).isNotEmpty)
        'post655_dist'.tr.replaceAll('{d}', pawKm655(kmExact!))
      else if (km != null)
        Units657.text('post655_km'.tr.replaceAll('{km}', '${km! < 1 ? 1 : km}')),
      if (city.isNotEmpty) city,
    ].join(' · ');
    Widget meta(IconData icon, String text) => Padding(
          padding: EdgeInsets.only(top: 4.h),
          child: Row(
            children: [
              Icon(icon, size: 14.sp, color: ink),
              SizedBox(width: 6.w),
              Expanded(
                child: InterText(
                  text: text,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                  color: AppColors.textSecondary(context),
                ),
              ),
            ],
          ),
        );
    final String status = chosenBy != null
        ? chosenLine655(chosenBy!)
        : keptBy != null
        // ZOE P3 — c'est MOI qui ai été retenu : jamais « Déjà réservé ».
        ? 'lot10_kept'.tr.replaceAll('{name}', keptBy!.isNotEmpty ? keptBy! : 'ux651_owner_fallback'.tr)
        : reserved
        ? 'post569_already_taken'.tr
        : (sent && otherChosen)
        ? 'lot10_other_line'.tr
        : (sent ? 'post655_applied'.tr : '');
    return Padding(
      padding: EdgeInsets.only(bottom: 12.h),
      child: Material(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(20.r),
        elevation: 0,
        child: InkWell(
          key: ValueKey<String>('short655_$postId'),
          borderRadius: BorderRadius.circular(20.r),
          onTap: onOpen,
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20.r),
              border: Border.all(color: accent.withValues(alpha: boosted ? 0.65 : 0.22), width: boosted ? 1.6 : 1),
              boxShadow: dark
                  ? const <BoxShadow>[]
                  : [BoxShadow(color: AppColors.shadow(0.06), blurRadius: 10, offset: const Offset(0, 3))],
            ),
            padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 12.h),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (pets.isNotEmpty) ...[
                      PetThumbStack655(pets: pets, size: 56.w, color: accent),
                      SizedBox(width: 12.w),
                    ],
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (petLine655(pets).isNotEmpty) ...[
                            PoppinsText(
                              key: ValueKey<String>('short655_pet_$postId'),
                              text: petLine655(pets),
                              fontSize: 15.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textPrimary(context),
                            ),
                            if (title.isNotEmpty)
                              OneLine657(child: InterText(
                                text: title,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: ink,
                                maxLines: 1,
                              )),
                          ] else
                            PoppinsText(
                              text: title,
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textPrimary(context),
                            ),
                          if (dates.isNotEmpty) meta(Icons.calendar_today_rounded, dates),
                          if (where.isNotEmpty) meta(Icons.place_rounded, where),
                        ],
                      ),
                    ),
                    SizedBox(width: 10.w),
                    ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: 120.w),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: gain.isNotEmpty
                            ? [
                                InterText(
                                  text: 'post_gain_you_get'.tr,
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.textSecondary(context),
                                ),
                                FittedBox(
                                  key: ValueKey<String>('short655_gain_$postId'),
                                  fit: BoxFit.scaleDown,
                                  child: PoppinsText(
                                    text: gain,
                                    fontSize: 24,
                                    fontWeight: FontWeight.w800,
                                    color: ink,
                                    maxLines: 1,
                                  ),
                                ),
                              ]
                            : [
                                InterText(
                                  text: hint,
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: ink,
                                  maxLines: 4,
                                  textAlign: TextAlign.end,
                                ),
                              ],
                      ),
                    ),
                  ],
                ),
                if (status.isNotEmpty) ...[
                  SizedBox(height: 8.h),
                  Row(
                    children: [
                      Icon(
                          (chosenBy != null || keptBy != null)
                              ? Icons.celebration_rounded
                              : reserved
                                  ? Icons.lock_rounded
                                  : (otherChosen ? Icons.hourglass_top_rounded : Icons.check_circle_rounded),
                          size: 14.sp,
                          color: ink),
                      SizedBox(width: 5.w),
                      Flexible(
                        child: InterText(
                          text: status,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: ink,
                        ),
                      ),
                    ],
                  ),
                ],
                SizedBox(height: 10.h),
                ActionPillButton(
                  key: ValueKey<String>('short655_open_$postId'),
                  label: 'post655_see'.tr,
                  icon: Icons.visibility_rounded,
                  tone: accent,
                  expand: true,
                  kind: sent || reserved ? ActionPillKind.outlined : ActionPillKind.filled,
                  onPressed: onOpen,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
