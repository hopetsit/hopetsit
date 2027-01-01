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
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart' show openCandidateProfile628;
import 'package:hopetsit/utils/note671.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/nbsp655.dart';

import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand645.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand_msg676.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/video655_owner.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/utils/de_nom667.dart';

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
    text: 'cand661_no_pitch'.tr.nom667('{name}', first),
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
      ? '★ ${note671(a.sitter.rating)}'
            '${a.sitter.reviewsCount > 0 ? ' (${a.sitter.reviewsCount})' : ''}'
      : 'ret655_row_new'.tr;
  return dist.isEmpty ? rating : '$dist  ·  $rating';
}

/// 663 — « Proposer un autre prix » sur la carte : bouton secondaire aux tons
/// 662 du profil (surface pâle, contour et texte de la couleur du profil),
/// libellé sur UNE ligne, rétréci si besoin — jamais coupé, jamais gris.
class OfferButton663 extends StatelessWidget {
  const OfferButton663({
    super.key,
    required this.label,
    required this.accent,
    required this.onTap,
    this.height = U661.hTap,
  });
  final String label;
  final Color accent;
  final VoidCallback? onTap;
  final double height;

  @override
  Widget build(BuildContext context) {
    final Color fg = G662.deep(context, accent: accent);
    final BorderRadius r = BorderRadius.circular(U661.rButton);
    return Semantics(
      button: true,
      enabled: onTap != null,
      label: label,
      excludeSemantics: true,
      child: Material(
        color: G662.surface(context, accent: accent),
        borderRadius: r,
        child: InkWell(
          borderRadius: r,
          onTap: onTap,
          splashColor: AppColors.paleTint(accent).withValues(alpha: 0.12),
          highlightColor: AppColors.paleTint(accent).withValues(alpha: 0.08),
          child: Container(
            constraints: BoxConstraints(minHeight: height, minWidth: double.infinity),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: r,
              border: Border.all(color: G662.outline(context, accent: accent), width: 1.5),
            ),
            child: Center(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  label,
                  maxLines: 1,
                  softWrap: false,
                  textAlign: TextAlign.center,
                  style: T661.button(fg).copyWith(fontSize: 15),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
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
    this.onOffer,
    this.chosen = false,
    this.onPay,
    this.payState = '',
    this.actionsEndKey,
    this.onReply,
  });

  /// 676 — « Répondre » sous le message du candidat ; null = comme [onWrite].
  final VoidCallback? onReply;

  /// 663 (contrôle de ZOE, G4) — repère posé juste SOUS les deux choix de la
  /// carte (« Choisir à … » / « Payer … » et « Proposer un autre prix ») : la
  /// feuille s'en sert pour vérifier qu'ils sont visibles à l'ouverture.
  final Key? actionsEndKey;

  /// 663 — « Proposer un autre prix », visible SUR la carte. null = pas
  /// proposable (le serveur ne le permet pas, ou paiement en cours / payé).
  final VoidCallback? onOffer;

  /// 663 — candidat déjà choisi, pas encore payé : l'action prioritaire
  /// devient « Payer [total] » ([onPay]) ; « Choisir » n'a plus de sens.
  final bool chosen;
  final VoidCallback? onPay;

  /// 663 — '' | 'paying' | 'paid' : l'état du paiement est dit, sans bouton
  /// « Payer » ni proposition.
  final String payState;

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
    // 663 — proposition en attente (serveur 663) : « Proposition envoyée ·
    // En attente de réponse » + qui doit agir, à la place de la ligne courte.
    final po = app.priceOffer;
    final bool waiting663 = po != null &&
        po.v663 &&
        po.status == 'pending' &&
        offerable663(app) &&
        (po.expiresAt == null || po.expiresAt!.isAfter(DateTime.now().toUtc()));
    // 663 (G7) — « 8,00 € (9,60 € frais compris) » : la base tapée, puis le total.
    final String offerPrice663 = offerPriceLabel663(app);
    final bool canOffer663Here = onOffer != null && payState.isEmpty;
    final Widget? badge = closest
        ? CandBadge645.closest(key: Key('cand645_closest_${app.id}'))
        : (cheapest
              ? CandBadge645.cheapest(key: Key('cand645_cheapest_${app.id}'))
              : null);

    final Widget header = Semantics(
      button: true,
      label: 'cand655_open'.tr.nom667('{name}', first),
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
                // 676 (point 8) — la photo ouvre la fiche, carte repliée aussi ; le reste de la carte la déplie.
                child: GestureDetector(
                  key: Key('cand676_photo_${app.id}'),
                  behavior: HitTestBehavior.opaque,
                  onTap: () => openCandidateProfile628(app),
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
                                const Color(0xFF077A38),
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

    // 663 — les trois actions de la carte, posées selon ce qui est possible.
    final String total663 = stale ? '' : price;
    final bool priced663 = isV663(app) && total663.isNotEmpty;
    final Widget primary = chosen
        ? Obx(
            () => Primary661(
              key: Key('prix663_pay_${app.id}'),
              label: total663.isNotEmpty
                  ? 'pay661_pay'.tr.replaceAll('{amount}', total663)
                  : 'cand644_later_pay'.tr,
              accent: owner,
              height: U661.hTap,
              loading: busy.value,
              onTap: busy.value ? null : onPay,
            ),
          )
        : Obx(
            () => Opacity(
              opacity: stale ? 0.55 : 1,
              child: Primary661(
                key: Key('cand661_choose_${app.id}'),
                label: chooseLabel663(app, total663),
                accent: owner,
                height: U661.hTap,
                loading: busy.value,
                onTap: busy.value ? null : onChoose,
              ),
            ),
          );
    // 676 — petit écran (320 px) : « Schreiben » se cassait en trois lignes ;
    // sans l'icône et sur une ligne, rétréci si besoin.
    final bool tight676 = MediaQuery.sizeOf(context).width < 350;
    final Widget write = Obx(
      () => tight676
          ? OfferButton663(
              key: Key('cand661_write_${app.id}'),
              label: 'cand661_write'.tr,
              accent: owner,
              onTap: writing.value == app.id ? null : onWrite,
            )
          : Secondary662(
              key: Key('cand661_write_${app.id}'),
              label: 'cand661_write'.tr,
              loading: writing.value == app.id,
              icon: Icons.chat_bubble_outline_rounded,
              height: U661.hTap,
              onTap: writing.value == app.id ? null : onWrite,
            ),
    );
    // 661 (compacité) — « Plus de détails » en bouton carré discret.
    final Widget more = Semantics(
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
                  // 676 — il a écrit : plus de « … n'a pas encore écrit ».
                  if (!(pitch.invite && app.providerMessage != null))
                  KeyedSubtree(
                    key: Key('cand661_pitch_${app.id}'),
                    child: Text(
                      pitch.invite ? pitch.text : quote667(pitch.text, Get.locale?.languageCode), // 667 — guillemets de la langue
                      maxLines: pitch.invite ? 4 : 2, // 676 — notre phrase : jamais coupée (allemand, 320 px)
                      overflow: TextOverflow.ellipsis,
                      style: pitch.invite
                          ? T661
                                .secondary(context)
                                .copyWith(fontStyle: FontStyle.italic)
                          : T661.body(context).copyWith(fontSize: 14.5),
                    ),
                  ),
                  // 676 (point 13) — son dernier message, avec « Répondre ».
                  if (app.providerMessage != null) ...[
                    const SizedBox(height: 8),
                    CandMessage676(app: app, writing: writing, onReply: onReply ?? onWrite),
                  ],
                  // 663 (contrôle de ZOE, D6) — « Il reste à payer » seulement
                  // tant que c'est vrai : payé (ou paiement en cours de
                  // vérification), l'état du paiement le dit seul.
                  if (chosen && payState.isEmpty) ...[
                    const SizedBox(height: 6),
                    KeyedSubtree(
                      key: Key('prix663_chosen_${app.id}'),
                      child: Text(
                        'prix663_chosen_title'.tr.nom667('{name}', first),
                        maxLines: 2,
                        style: T661
                            .caption(context, color: U661.ink(context))
                            .copyWith(fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                  if (waiting663) ...[
                    const SizedBox(height: 6),
                    KeyedSubtree(
                      key: Key('prix663_wait_${app.id}'),
                      child: Text(
                        'prix663_wait_title'.tr,
                        style: T661
                            .caption(context, color: U661.ink(context))
                            .copyWith(fontWeight: FontWeight.w600),
                      ),
                    ),
                    if (offerPrice663.isNotEmpty)
                      KeyedSubtree(
                        key: Key('prix663_wait_who_${app.id}'),
                        child: Text(
                          'prix663_wait_who'.tr
                              .replaceAll('{price}', offerPrice663)
                              .nom667('{name}', first),
                          maxLines: 2,
                          style: G662.caption(context),
                        ),
                      ),
                  ] else if (offer.isNotEmpty) ...[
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
                    // 665 — ce prix vient du gardien / promeneur.
                    if (app.priceOffer?.providerNet665 != null && !stale) ...[
                      const SizedBox(height: 4),
                      KeyedSubtree(
                        key: Key('price665_owner_tag_${app.id}'),
                        child: Text(
                          'price665_owner_tag'.tr.nom667('{name}', first),
                          maxLines: 2,
                          style: T661.caption(context, color: U661.accentDeep(context, owner)).copyWith(fontWeight: FontWeight.w600),
                        ),
                      ),
                    ],
                  ],
                  if (payState.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    PayState663(app: app, state: payState),
                  ],
                  const SizedBox(height: 12),
                  // 663 — deux choix simples (Daniel, 12/12) : l'action
                  // prioritaire (« Choisir à 12,00 € », ou « Payer 12,00 € »
                  // pour un candidat déjà choisi) sur toute la largeur, puis
                  // « Proposer un autre prix » (s'il est possible) et « Écrire ».
                  // Serveur plus ancien : la rangée d'avant (Choisir · Écrire ·
                  // détails), inchangée.
                  if (canOffer663Here || chosen || priced663)
                    Column(
                      key: Key('cand661_actions_${app.id}'),
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          children: [
                            if (payState.isEmpty) ...[
                              Expanded(child: primary),
                              const SizedBox(width: U661.s1),
                            ] else
                              Expanded(child: write),
                            more,
                          ],
                        ),
                        if (canOffer663Here || payState.isEmpty) ...[
                          const SizedBox(height: U661.s1),
                          Row(
                            children: [
                              if (canOffer663Here)
                                Expanded(
                                  flex: 3,
                                  child: OfferButton663(
                                    key: Key('prix663_offer_${app.id}'),
                                    label: 'prix663_offer_btn'.tr,
                                    accent: owner,
                                    onTap: onOffer,
                                  ),
                                ),
                              if (canOffer663Here && payState.isEmpty)
                                const SizedBox(width: U661.s1),
                              if (payState.isEmpty)
                                Expanded(flex: 2, child: write),
                            ],
                          ),
                        ],
                        if (actionsEndKey != null)
                          SizedBox(key: actionsEndKey, width: double.infinity),
                      ],
                    )
                  else
                    Row(
                      key: Key('cand661_actions_${app.id}'),
                      children: [
                        Expanded(child: primary),
                        const SizedBox(width: 10),
                        Expanded(child: write),
                        const SizedBox(width: U661.s1),
                        more,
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
