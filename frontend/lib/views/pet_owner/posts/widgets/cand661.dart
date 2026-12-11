// 661 (PAM, 10/12/2026) — « Candidatures beaucoup plus lisibles » (Daniel, 09/12).
//
// Mesuré : 108 candidatures en 7 jours, 0 choisie. La ligne repliée de la 655
// montrait le prix et la distance mais cachait la présentation et les deux
// gestes qui comptent ; il fallait « déplier » pour pouvoir choisir.
//
// Ici, UNE carte par candidat, comprise en un coup d'œil :
//   photo · prénom · distance · avis (ou « Nouveau ») · identité vérifiée
//   PRIX TOTAL que le propriétaire paiera (celui du serveur, jamais recalculé)
//   une phrase de présentation (message de candidature, sinon la bio du
//   profil, sinon une invitation courte à lui écrire — jamais un trou)
//   [ Choisir ]  [ Écrire ]
// Tous les candidats restent visibles (aucun « recommandé »). Le haut de la
// carte (clé `cand655_row_<id>`) déplie toujours la fiche complète d'avant
// (vidéo, proposer un prix, payer plus tard, refuser).
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand645.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/video655_owner.dart';
import 'package:hopetsit/widgets/status0912.dart';

/// `--dart-define=CAND_CARD_661=false` rend la ligne repliée de la 655.
const bool kCandCard661 = bool.fromEnvironment(
  'CAND_CARD_661',
  defaultValue: true,
);

/// Réglage effectif (les tests peuvent le forcer).
class Cand661Flags {
  Cand661Flags._();
  static bool on = kCandCard661;
  static void reset() => on = kCandCard661;
}

/// Phrase de présentation d'un candidat. Ordre : son message pour CETTE
/// demande, sinon la bio de son profil (le serveur la donne avec le profil),
/// sinon une invitation courte (`invite` vrai). Pure (hors `.tr`).
({String text, bool invite}) candPitch661(ApplicationModel a, String first) {
  String clean(String s) => s.replaceAll(RegExp(r'\s+'), ' ').trim();
  final String msg = clean(a.description);
  if (msg.isNotEmpty) return (text: msg, invite: false);
  final String bio = clean(a.sitter.bio ?? '');
  if (bio.isNotEmpty) return (text: bio, invite: false);
  return (
    text: 'cand661_no_pitch'.tr.replaceAll('{name}', first),
    invite: true,
  );
}

/// Prix affiché sur la carte : le TOTAL du serveur (frais compris), « Tarif à
/// venir » s'il est périmé, '' s'il n'y en a pas encore (demande sans dates).
String candPrice661(ApplicationModel a) {
  if (applicationIsStale620(a)) return 'cand2610_stale_short'.tr;
  final double? t = candidateTotalValue644(a);
  if (t == null || applicationIsIndicative620(a)) return '';
  return CurrencyHelper.format(candidateCurrency644(a), t);
}

/// « à 2 km · ★ 4,9 (12) » ou « à 2 km · Nouveau ». Pure (hors `.tr`).
String candMeta661(ApplicationModel a, int? km) {
  final String dist = km != null
      ? Units657.text('cand2610_c1610_km_about'.tr.replaceAll('{km}', '$km'))
      : '';
  final String rating = a.sitter.rating > 0
      ? '★ ${a.sitter.rating.toStringAsFixed(1)}'
            '${a.sitter.reviewsCount > 0 ? ' (${a.sitter.reviewsCount})' : ''}'
      : 'ret655_row_new'.tr;
  return dist.isEmpty ? rating : '$dist  ·  $rating';
}

class CandCard661 extends StatelessWidget {
  const CandCard661({
    super.key,
    required this.app,
    required this.km,
    required this.highlighted,
    required this.selected,
    required this.busy,
    required this.writing,
    required this.onOpen,
    required this.onChoose,
    required this.onWrite,
    this.closest = false,
    this.cheapest = false,
  });

  final ApplicationModel app;
  final int? km;
  final bool highlighted;

  /// Pastille touchée sur la carte : liseré de la couleur du rôle.
  final bool selected;

  /// Un choix est en cours sur la feuille / une conversation s'ouvre.
  final RxBool busy;
  final RxString writing;

  /// Déplie la fiche complète (vidéo, autre prix, payer plus tard, refuser).
  final VoidCallback onOpen;
  final VoidCallback onChoose;
  final VoidCallback onWrite;
  final bool closest;
  final bool cheapest;

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, finition) — carte blanche à filet fin ; UNE couleur d'accent
    // (propriétaire) réservée à « Choisir » et au liseré de la carte mise en
    // avant. Le prix est anthracite (le rouge se lisait comme une erreur).
    final bool isWalker = app.providerRole == 'walker';
    final Color role = isWalker ? PawMapLegend.walker : PawMapLegend.sitter;
    const Color owner = AppColors.primaryColor;
    final String name = app.sitter.name.isNotEmpty
        ? app.sitter.name
        : 'provider_unknown'.tr;
    final String first = name.split(' ').first;
    final String avatarUrl = app.sitter.avatar.url;
    final bool stale = applicationIsStale620(app);
    final String price = candPrice661(app);
    final pitch = candPitch661(app, first);
    final String offer = candOfferLine0812(app, first);
    final Widget? badge = closest
        ? CandBadge645.closest(key: Key('cand645_closest_${app.id}'))
        : (cheapest
              ? CandBadge645.cheapest(key: Key('cand645_cheapest_${app.id}'))
              : null);

    final Widget header = Semantics(
      button: true,
      label: 'cand655_open'.tr.replaceAll('{name}', first),
      child: InkWell(
        key: Key('cand655_row_${app.id}'),
        borderRadius: const BorderRadius.vertical(
          top: Radius.circular(U661.rCard),
        ),
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 4, 2),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              VideoAvatarPlay655(
                video: app.sitter.presentationVideo655,
                name: first,
                size: 11,
                color: role,
                onPlay: () => showVideoSheet655(
                  context,
                  video: app.sitter.presentationVideo655!,
                  name: first,
                  role: isWalker ? 'walker' : 'sitter',
                  providerId: app.sitter.id,
                ),
                child: Avatar662(
                  initial: first.isNotEmpty
                      ? first.characters.first.toUpperCase()
                      : '?',
                  accent: role,
                  size: 46,
                  image: avatarUrl.isNotEmpty
                      ? CachedNetworkImageProvider(avatarUrl, maxWidth: 150)
                      : null,
                  onImageError: avatarUrl.isNotEmpty
                      ? netImageOnError620
                      : null,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            first,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: T661.cardTitle(context),
                          ),
                        ),
                        if (app.sitter.identityVerified) ...[
                          const SizedBox(width: 5),
                          Tooltip(
                            message: 'identity_badge_verified'.tr,
                            child: Icon(
                              Icons.verified_rounded,
                              key: Key('cand655_verified_${app.id}'),
                              size: 16,
                              color: AppColors.accentOn(
                                context,
                                const Color(0xFF15803D),
                              ),
                              semanticLabel: 'identity_badge_verified'.tr,
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text.rich(
                      TextSpan(text: candMeta661(app, km)),
                      key: Key('cand655_km_${app.id}'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: G662.caption(context),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 4),
              FavHeart655(
                providerId: app.sitter.id,
                providerRole: isWalker ? 'walker' : 'sitter',
                name: first,
                size: 20,
              ),
            ],
          ),
        ),
      ),
    );

    final bool marked = selected || highlighted;
    return Material(
      key: Key('cand661_card_${app.id}'),
      color: G662.surface(context),
      borderRadius: BorderRadius.circular(U661.rCard),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(U661.rCard),
          border: Border.all(
            color: marked
                ? U661.accentLine(context, owner)
                : G662.line(context),
            width: marked ? 1.5 : 1,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            header,
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 4, 14, 14),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Un repère de comparaison au plus (le plus proche / le
                  // moins cher), jamais un « recommandé » : sur la ligne du
                  // prix, plus bas.
                  KeyedSubtree(
                    key: Key('cand661_pitch_${app.id}'),
                    child: Text(
                      pitch.invite ? pitch.text : '« ${pitch.text} »',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: pitch.invite
                          ? T661
                                .secondary(context)
                                .copyWith(fontStyle: FontStyle.italic)
                          : T661.body(context).copyWith(fontSize: 14.5),
                    ),
                  ),
                  if (offer.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    KeyedSubtree(
                      key: Key('cand0812_offer_${app.id}'),
                      child: Text(
                        offer,
                        maxLines: 2,
                        style: T661
                            .caption(
                              context,
                              color: app.priceOffer?.status == 'pending'
                                  ? U661.ink(context)
                                  : G662.soft(context),
                            )
                            .copyWith(fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                  // Prix total (frais compris) et repère de comparaison sur
                  // la même ligne : on compare d'un coup d'œil.
                  if (price.isNotEmpty || badge != null) ...[
                    const SizedBox(height: 10),
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: U661.s1,
                      runSpacing: 6,
                      children: [
                        if (price.isNotEmpty)
                          KeyedSubtree(
                            key: Key('cand655_price_${app.id}'),
                            child: Text(
                              price,
                              maxLines: 1,
                              style: stale
                                  ? G662.caption(context)
                                  : T661.amount(context, total: true).copyWith(fontSize: 18),
                            ),
                          ),
                        if (price.isNotEmpty && !stale)
                          KeyedSubtree(
                            key: Key('cand661_total_label_${app.id}'),
                            child: Text(
                              'cand661_total_all_in'.tr,
                              style: G662.caption(context).copyWith(fontSize: 12),
                            ),
                          ),
                        if (badge != null) badge,
                      ],
                    ),
                  ],
                  const SizedBox(height: 12),
                  Row(
                    key: Key('cand661_actions_${app.id}'),
                    children: [
                      Expanded(
                        child: Obx(
                          () => Opacity(
                            opacity: stale ? 0.55 : 1,
                            child: Primary661(
                              key: Key('cand661_choose_${app.id}'),
                              label: 'candidates_choose_button'.tr,
                              accent: owner,
                              height: U661.hTap,
                              loading: busy.value,
                              onTap: busy.value ? null : onChoose,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Obx(
                          () => Secondary662(
                            key: Key('cand661_write_${app.id}'),
                            label: 'cand661_write'.tr,
                            loading: writing.value == app.id,
                            icon: Icons.chat_bubble_outline_rounded,
                            height: U661.hTap,
                            onTap: writing.value == app.id ? null : onWrite,
                          ),
                        ),
                      ),
                      // 661 (compacité) — « Plus de détails » en bouton
                      // carré discret au bout de la rangée.
                      const SizedBox(width: U661.s1),
                      Semantics(
                        button: true,
                        label: 'cand661_more'.tr,
                        excludeSemantics: true,
                        child: Material(
                          color: G662.quiet(context),
                          borderRadius: BorderRadius.circular(14),
                          child: InkWell(
                            key: Key('cand661_more_${app.id}'),
                            onTap: onOpen,
                            borderRadius: BorderRadius.circular(14),
                            child: SizedBox(
                              width: 44,
                              height: 44,
                              child: Icon(
                                Icons.expand_more_rounded,
                                size: 24,
                                color: G662.soft(context),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
