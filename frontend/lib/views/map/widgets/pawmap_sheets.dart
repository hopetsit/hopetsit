// v584 — lot C du chantier du 24/09 : les FEUILLES de la PawMap.
//
// Widgets PURS (données + rappels) : l'écran carte garde la logique (appels
// serveur, navigation), les tests de widgets appuient sur chaque bouton et
// vérifient le rappel déclenché. Tout suit LEGENDE_PAWMAP.md et
// NORME_DESIGN.md : couleurs de rôle fixes, zéro gris, zéro emoji, un seul
// bouton principal par feuille, libellés jamais coupés.
//
//   · [PawMapMemberSheet]     — fiche COURTE d'un membre : photo, prix, étoiles,
//     « Identité vérifiée », dispo aujourd'hui, et le gros bouton « Réserver »
//     à sa couleur de rôle (réserver en 2 appuis : épingle → Réserver).
//     Propriétaire → « Proposer mes services » s'il a une demande, sinon
//     « Ajouter en ami » / « Message ». Sans compte → inscription.
//   · [PawMapRequestSheet]    — bulle orange d'une demande : « Proposer mes
//     services » en UN appui (idée 3) ; « Ma demande » côté propriétaire.
//   · [PawMapVisibilitySheet] — « Qui me voit sur la carte ? » (tous / amis
//     seulement), avec confirmation.
//   · [PawMapLegendSheet]     — la légende en images (bouton « ? »).
//   · [PawMapFriendsOnlyPill] — pastille du haut « Visible par tes amis
//     seulement » (noir encre, chevron or) : un appui = redevenir visible.

import 'dart:typed_data';
import 'package:hopetsit/views/chat_shared/chat_card671.dart' show ChatTone671;
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/models/post_model.dart' show PostPet;
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/widgets/net_image620.dart';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/utils/note671.dart';

import '../../../utils/app_colors.dart';
import '../../../utils/bottom_inset.dart';
import '../../../utils/conclure1011.dart';
import '../../../utils/pawmap_theme.dart';
import 'pawmap_buttons.dart';
import 'pawmap_chrome667.dart';
import 'pawmap_jewel.dart';
import 'pawmap_line667.dart';
import 'pawmap_pins.dart';
import 'pawmap_ring2610.dart';
import '../../../widgets/paw_rank611.dart';
import '../../../widgets/paw_pins618.dart';
import '../../../utils/video655.dart' show PresentationVideo655;
import '../../../widgets/video655_owner.dart' show VideoAvatarPlay655;

/// 663 (D4) — fond d'une feuille de la PawMap, jamais blanc pur ni gris.
/// 667 — crème de jour, brun de nuit (pack « trois rôles »).
Color pawSheetFill663(BuildContext context) =>
    PawChrome667.paper(PawMapTheme.isDark(context));

/// Conteneur commun des feuilles de la carte.
///
/// 667 (PAM, pack « PawMap, trois rôles ») — posée au bas de l'écran, coins
/// hauts de 30, fond crème (brun de nuit), poignée douce, voile brun. Sur une
/// tablette elle reste centrée (640 au plus).
class PawMapSheetShell extends StatelessWidget {
  const PawMapSheetShell({
    super.key,
    required this.child,
    this.maxHeightFactor = 0.88,
  });

  final Widget child;
  final double maxHeightFactor;

  @override
  Widget build(BuildContext context) {
    final MediaQueryData mq = MediaQuery.of(context);
    final bool dark = PawMapTheme.isDark(context);
    return Container(
      constraints: BoxConstraints(maxHeight: mq.size.height * maxHeightFactor),
      decoration: BoxDecoration(
        color: PawChrome667.paper(dark),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(30)),
        boxShadow: const [
          BoxShadow(color: Color(0x254E180E), blurRadius: 45, offset: Offset(0, -8)),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: 10),
          Container(
            width: 40,
            height: 5,
            decoration: BoxDecoration(
              color: dark ? const Color(0xFF8A5F4A) : const Color(0xFFEBC5AE),
              borderRadius: BorderRadius.circular(999),
            ),
          ),
          const SizedBox(height: 4),
          Flexible(child: child),
          SizedBox(height: appBottomInset(context)),
        ],
      ),
    );
  }
}

/// Thème de nuit posé sur ce qui flotte au-dessus d'une carte de nuit.
ThemeData pawNightTheme667(BuildContext context) {
  final ThemeData t = Theme.of(context);
  return t.brightness == Brightness.dark ? t : t.copyWith(brightness: Brightness.dark);
}

Future<T?> showPawMapSheet<T>(
  BuildContext context,
  Widget child, {
  double maxHeightFactor = 0.88,
}) {
  final bool night = identical(context, PawMapTheme.nightContext);
  return showModalBottomSheet<T>(
    context: context,
    backgroundColor: Colors.transparent,
    elevation: 0, // l'ombre du thème dessinait un liseré coloré aux coins
    barrierColor: PawChrome667.veil,
    isScrollControlled: true,
    builder: (ctx) {
      final Widget shell = PawMapSheetShell(maxHeightFactor: maxHeightFactor, child: child);
      return night ? Theme(data: pawNightTheme667(ctx), child: shell) : shell;
    },
  );
}

/// v594 — Daniel (26/09) : une personne gardienne ET promeneuse apparaissait
/// en « 2 membres ici ». UNE fiche, avec un onglet par rôle (ordre fixe
/// orange → bleu → vert), le rôle affiché en dégradé plein.
class PawRoleTabs extends StatelessWidget {
  const PawRoleTabs({
    super.key,
    required this.roles,
    required this.selected,
    required this.onSelect,
  });

  final List<String> roles;
  final String selected;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    const order = <String>['owner', 'sitter', 'walker'];
    final set = roles.map((r) => r.toLowerCase()).toSet();
    final list = [
      for (final r in order)
        if (set.contains(r)) r,
    ];
    return Padding(
      padding: EdgeInsets.fromLTRB(16.w, 10.h, 16.w, 0),
      child: Row(
        children: [
          for (var i = 0; i < list.length; i++) ...[
            if (i > 0) SizedBox(width: 8.w),
            Expanded(child: _tab(context, list[i])),
          ],
        ],
      ),
    );
  }

  Widget _tab(BuildContext context, String role) {
    final pal = pawJewelForRole(role);
    final bool on = role == selected.toLowerCase();
    return Semantics(
      button: true,
      selected: on,
      label: 'pawmap590_role_$role'.tr,
      child: GestureDetector(
        key: ValueKey<String>('pawmap_role_tab_$role'),
        behavior: HitTestBehavior.opaque,
        onTap: on ? null : () => onSelect(role),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          height: 38.h,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            gradient: on ? pal.gradient : null,
            color: on ? null : pal.mid.withValues(alpha: 0.10),
            borderRadius: BorderRadius.circular(19.r),
            border: Border.all(
              color: on ? Colors.white.withValues(alpha: 0.6) : pal.mid,
              width: on ? 1 : 1.4,
            ),
            boxShadow: on
                ? [
                    BoxShadow(
                      color: pal.mid.withValues(alpha: 0.45),
                      blurRadius: 10,
                      spreadRadius: -4,
                      offset: const Offset(0, 4),
                    ),
                  ]
                : null,
          ),
          child: Text(
            'pawmap590_role_$role'.tr,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: PawMapTheme.fontOn(
              context,
              size: 13.sp,
              weight: FontWeight.w700,
            ).copyWith(color: on ? Colors.white : pal.dark),
          ),
        ),
      ),
    );
  }
}

// ── MEMBRE ─────────────────────────────────────────────────────────────────

/// État de la relation d'amitié avec le membre (calculé par l'écran).
enum PawFriendState { idle, busy, sent, friends, incoming, error }

class PawMapMemberData {
  const PawMapMemberData({
    required this.id,
    required this.role,
    required this.name,
    this.avatar = '',
    this.online = false,
    this.premium = false,
    this.boosted = false,
    this.verified = false,
    this.availableToday = false,
    this.isFriend = false,
    this.approx = false,
    this.approxKm = 1,
    this.rating = 0,
    this.reviewsCount = 0,
    this.priceFrom = 0,
    this.currency = 'EUR',
    this.hasOpenRequest = false,
    this.distanceLabel = '',
    this.rank,
    this.pins, // 618
  });

  /// 611 — rang (Chiot → Légende) sur les PawPoints gagnés ; null = inconnu.
  final PawRank611? rank;

  /// 618 — pins podium / 1er Chef de meute (null = rien).
  final PawPins618? pins;
  final String id;
  final String role; // owner | sitter | walker
  final String name;
  final String avatar;
  final bool online;
  final bool premium;
  final bool boosted;
  final bool verified;
  final bool availableToday;
  final bool isFriend;
  final bool approx;
  final double approxKm;
  final double rating;
  final int reviewsCount;
  final double priceFrom;
  final String currency;

  /// Propriétaire avec une demande en cours → « Proposer mes services ».
  final bool hasOpenRequest;
  final String distanceLabel;

  bool get isProvider => role == 'sitter' || role == 'walker';
}

class PawMapMemberSheet extends StatelessWidget {
  const PawMapMemberSheet({
    super.key,
    required this.member,
    required this.viewerRole,
    required this.viewerLoggedIn,
    required this.friendState,
    required this.priceLabel,
    required this.onBook,
    required this.onProfile,
    required this.onMessage,
    required this.onFriend,
    required this.onDirections,
    required this.onPropose,
    required this.onSignup,
    this.liveState,
    this.seenLabel = '',
    this.onFollow,
    this.rates = const <PawMapRateLine>[],
    this.video,
    this.onPlayVideo,
  });

  /// 655 (lot 7) — présentation vidéo du prestataire (null = rien affiché).
  final PresentationVideo655? video;
  final VoidCallback? onPlayVideo;

  final PawMapMemberData member;

  /// v584 (25/09) — ami : `live` / `lost` = « Suivre la balade » possible ;
  /// null = pas de partage en cours (« vu il y a X », explication).
  final PawFollowState? liveState;

  /// « 3 j », « 12 min » — dernier signe de vie connu (ami sans partage).
  final String seenLabel;
  final VoidCallback? onFollow;

  /// v584 (25/09, point 8) — les 2-3 tarifs principaux, avant « Réserver ».
  final List<PawMapRateLine> rates;
  final String viewerRole;
  final bool viewerLoggedIn;
  final PawFriendState friendState;

  /// « 25 € » (prix d'entrée formaté par l'écran) ou vide.
  final String priceLabel;
  final VoidCallback onBook;
  final VoidCallback onProfile;
  final VoidCallback onMessage;
  final VoidCallback onFriend;
  final VoidCallback? onDirections;
  final VoidCallback onPropose;
  final VoidCallback onSignup;

  String get _roleLabel => member.role == 'walker'
      ? 'pawmap_legend_walker'.tr
      : (member.role == 'owner'
            ? 'pawmap_legend_owner'.tr
            : 'pawmap_legend_sitter'.tr);

  String _friendLabel() {
    switch (friendState) {
      case PawFriendState.sent:
        return 'v565_member_request_pending'.tr;
      case PawFriendState.friends:
        return 'v565_member_already_friends'.tr;
      case PawFriendState.incoming:
        return 'v565_member_request_reply'.tr;
      case PawFriendState.error:
        return 'pawmap_member_request_failed'.tr;
      case PawFriendState.busy:
        return '…';
      case PawFriendState.idle:
        return 'pawmap_member_add_friend'.tr;
    }
  }

  @override
  Widget build(BuildContext context) {
    final Color roleColor = PawMapLegend.roleColor(member.role);
    final Color viewerColor = PawMapLegend.roleColor(viewerRole);
    final bool friendBusy =
        friendState == PawFriendState.busy ||
        friendState == PawFriendState.sent ||
        friendState == PawFriendState.friends;
    // Bouton PRINCIPAL contextuel (un seul par feuille) :
    //   prestataire → Réserver (· prix) ; sans compte → inscription ;
    //   propriétaire avec demande → Proposer mes services ;
    //   sinon → Ajouter en ami.
    final Widget primary;
    bool primaryIsMessage = false;
    final bool canFollow = liveState != null && onFollow != null;
    if (canFollow) {
      // v584 (25/09, point 14) — un ami qui partage sa balade : le bouton
      // principal est « Suivre la balade · en direct » (violet PawFollow).
      primary = PawSignatureButton(
        key: const ValueKey<String>('member_primary_follow'),
        label: liveState == PawFollowState.lost
            ? 'pawmap_member_follow_lost'.tr
            : 'pawmap_member_follow_walk'.tr,
        icon: Icons.directions_walk_rounded,
        color: PawMapLegend.pawFollow,
        onTap: onFollow,
      );
    } else if (member.isProvider) {
      primary = PawSignatureButton(
        key: const ValueKey<String>('member_primary_book'),
        label: viewerLoggedIn
            ? 'pawmap_member_book'.tr
            : 'pawmap_member_signup_to_book'.tr,
        price: viewerLoggedIn ? priceLabel : null,
        icon: Icons.event_available_rounded,
        color: roleColor,
        onTap: viewerLoggedIn ? onBook : onSignup,
      );
    } else if (member.hasOpenRequest && viewerRole != 'owner') {
      primary = PawSignatureButton(
        key: const ValueKey<String>('member_primary_propose'),
        label: 'apply661_apply'.tr,
        icon: Icons.volunteer_activism_rounded,
        color: viewerColor,
        onTap: viewerLoggedIn ? onPropose : onSignup,
      );
    } else if (viewerLoggedIn && friendState == PawFriendState.friends) {
      // v585 (25/09, Daniel : « où sont passés Ajouter en ami, Message ? ») —
      // un AMI : l'action utile est « Message », jamais « Ajouter en ami » ni
      // un gros bouton « Déjà amis » inutile.
      primaryIsMessage = true;
      primary = PawSignatureButton(
        key: const ValueKey<String>('member_primary_message'),
        label: 'pawmap_member_message'.tr,
        icon: Icons.chat_bubble_rounded,
        color: PawMapLegend.friend,
        onTap: onMessage,
      );
    } else {
      primary = PawSignatureButton(
        key: const ValueKey<String>('member_primary_friend'),
        label: viewerLoggedIn
            ? _friendLabel()
            : 'pawmap_member_signup_to_book'.tr,
        icon: friendState == PawFriendState.friends
            ? Icons.check_rounded
            : Icons.person_add_alt_1_rounded,
        color: PawMapLegend.friend,
        loading: friendState == PawFriendState.busy,
        enabled:
            !viewerLoggedIn ||
            !friendBusy ||
            friendState == PawFriendState.friends,
        onTap: viewerLoggedIn ? onFriend : onSignup,
      );
    }

    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 16.h),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // v589 (26/09, Daniel : « moderniser, que tout soit HD ») — en-tête
          // HD : grande photo nette à l'anneau du rôle (rose pour un ami),
          // couronne Premium, badge vérifié, nom, pastille du rôle, étoiles,
          // prix. Habillage seul : mêmes données, mêmes rappels.
          _MemberHeader(
            member: member,
            roleLabel: _roleLabel,
            priceLabel: priceLabel,
            video: member.isProvider ? video : null,
            onPlayVideo: onPlayVideo,
            onProfile: onProfile,
          ),
          if (member.rank != null ||
              member.pins != null ||
              member.verified ||
              member.availableToday ||
              member.boosted) ...[
            SizedBox(height: 10.h),
            Wrap(
              spacing: 6.w,
              runSpacing: 6.h,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                // 611 — rang façon Waze, en premier.
                if (member.rank != null)
                  PawRankPill611(
                    key: const ValueKey<String>('member_rank'),
                    rank: member.rank!,
                  ),
                // 618 — pins du classement juste après le rang.
                if (member.pins != null)
                  PawPinsRow618(
                    key: const ValueKey<String>('member_pins'),
                    pins: member.pins!,
                  ),
                if (member.verified)
                  PawInfoChip(
                    label: 'pawmap_member_verified'.tr,
                    color: PawMapLegend.sitter,
                    icon: Icons.verified_rounded,
                  ),
                if (member.availableToday)
                  PawInfoChip(
                    label: 'pawmap_member_available_today'.tr,
                    color: PawMapLegend.walker,
                    icon: Icons.today_rounded,
                  ),
                if (member.boosted)
                  PawInfoChip(
                    label: 'pawmap_member_boosted'.tr,
                    color: PawMapLegend.boost,
                    icon: Icons.rocket_launch_rounded,
                  ),
              ],
            ),
          ],
          if (member.isFriend && !canFollow && seenLabel.isNotEmpty) ...[
            SizedBox(height: 10.h),
            Container(
              key: const ValueKey<String>('member_seen_line'),
              padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 8.h),
              decoration: BoxDecoration(
                color: PawMapLegend.friend.withValues(
                  alpha: PawMapTheme.isDark(context) ? 0.16 : 0.08,
                ),
                borderRadius: BorderRadius.circular(14.r),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'pawmap_member_seen_no_share'.trParams({'ago': seenLabel}),
                    style: PawMapTheme.fontOn(
                      context,
                      size: 12.5.sp,
                      weight: FontWeight.w800,
                    ),
                  ),
                  SizedBox(height: 2.h),
                  Text(
                    'pawmap_member_seen_explain'.trParams({
                      'name': member.name,
                    }),
                    style: PawMapTheme.fontOn(
                      context,
                      size: 11.5.sp,
                      weight: FontWeight.w500,
                      color: PawMapTheme.subOn(context),
                      height: 1.3,
                    ),
                  ),
                ],
              ),
            ),
          ],
          if (rates.isNotEmpty) ...[
            SizedBox(height: 10.h),
            PawMapRatesBlock(rates: rates, color: roleColor),
          ],
          SizedBox(height: 14.h),
          primary,
          if (canFollow && member.isProvider) ...[
            SizedBox(height: 8.h),
            PawSignatureButton(
              key: const ValueKey<String>('member_book_secondary'),
              kind: PawButtonKind.secondary,
              label: 'pawmap_member_book'.tr,
              price: viewerLoggedIn ? priceLabel : null,
              icon: Icons.event_available_rounded,
              color: roleColor,
              onTap: viewerLoggedIn ? onBook : onSignup,
            ),
          ],
          // v585 — la rangée Ami / Message, sauf quand « Message » est déjà
          // le bouton principal (ami propriétaire).
          // v589 (26/09) — actions secondaires en PASTILLES (Ami · Message ·
          // Itinéraire) sous le bouton principal plein : même logique, mêmes
          // clés, mêmes rappels qu'avant. Les pastilles passent à la ligne
          // (Wrap) : aucun libellé coupé, même en allemand à 360 dp.
          if (!primaryIsMessage || onDirections != null) ...[
            SizedBox(height: 10.h),
            _ActionPillsWrap(
              children: [
                if (!primaryIsMessage &&
                    (member.isProvider || member.hasOpenRequest))
                  _ActionPill(
                    key: const ValueKey<String>('member_friend'),
                    label: _friendLabel(),
                    icon: friendState == PawFriendState.friends
                        ? Icons.check_rounded
                        : Icons.person_add_alt_1_rounded,
                    color: PawMapLegend.friend,
                    loading: friendState == PawFriendState.busy,
                    enabled:
                        !friendBusy || friendState == PawFriendState.friends,
                    onTap: viewerLoggedIn ? onFriend : onSignup,
                  ),
                if (!primaryIsMessage)
                  _ActionPill(
                    key: const ValueKey<String>('member_message'),
                    label: 'pawmap_member_message'.tr,
                    icon: Icons.chat_bubble_rounded,
                    color: viewerColor,
                    onTap: viewerLoggedIn ? onMessage : onSignup,
                  ),
                if (onDirections != null)
                  _ActionPill(
                    key: const ValueKey<String>('member_directions'),
                    label: 'pawmap_btn_directions'.tr,
                    icon: Icons.directions_rounded,
                    color: PawMapLegend.walker,
                    onTap: onDirections,
                  ),
              ],
            ),
          ],
          SizedBox(height: 6.h),
          Center(
            child: PawSignatureButton(
              key: const ValueKey<String>('member_profile'),
              kind: PawButtonKind.link,
              label: 'pawmap_member_view_profile'.tr,
              icon: Icons.person_rounded,
              color: roleColor,
              expand: false,
              onTap: onProfile,
            ),
          ),
        ],
      ),
    );
  }
}

/// Taille de décodage d'une photo ronde : DEUX fois la taille affichée en
/// pixels réels (la photo est recadrée en `cover` : même une photo paysage
/// 2:1 garde assez de pixels sur sa petite dimension), bornée 96–1600.
/// Jamais plus grand que l'original (`Image.network` n'agrandit pas).
int _photoDecodeWidth(BuildContext context, double logical) {
  final double dpr = MediaQuery.maybeDevicePixelRatioOf(context) ?? 3.0;
  return (logical * dpr * 2).round().clamp(96, 1600);
}

/// v589 (26/09) — en-tête HD de la fiche membre : carte teintée à la couleur
/// du rôle (rose pour un ami), grande photo nette, nom, pastilles (rôle,
/// Premium), état (distance · en ligne, ou position approximative), étoiles
/// et prix. Seuls rappels : la vidéo et la fiche (676).
class _MemberHeader extends StatelessWidget {
  const _MemberHeader({
    required this.member,
    required this.roleLabel,
    required this.priceLabel,
    required this.onProfile,
    this.video,
    this.onPlayVideo,
  });

  /// 676 (point 8) — la photo et le nom ouvrent la fiche ; le bouton lecture posé sur la photo garde la vidéo.
  final VoidCallback onProfile;

  Widget _open676(String key, Widget child) => Semantics(
        button: true,
        hint: 'pawmap_member_view_profile'.tr,
        child: GestureDetector(
          key: ValueKey<String>(key),
          behavior: HitTestBehavior.opaque,
          onTap: onProfile,
          child: child,
        ),
      );

  final PresentationVideo655? video;
  final VoidCallback? onPlayVideo;

  final PawMapMemberData member;
  final String roleLabel;
  final String priceLabel;

  // 670 — jamais « à moins de 0.0 km » : la position est floutée à ~1 km.
  String get _approxKm => member.approxKm < 1
      ? '1'
      : member.approxKm == member.approxKm.roundToDouble()
      ? member.approxKm.toStringAsFixed(0)
      : member.approxKm.toStringAsFixed(1);

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final Color roleColor = PawMapLegend.roleColor(member.role);
    final Color tone = member.isFriend ? PawMapLegend.friend : roleColor;
    final String name = member.name.isNotEmpty
        ? member.name
        : (member.role == 'walker'
              ? 'pawmap_default_walker'.tr
              : 'pawmap_default_sitter'.tr);
    final String status = member.approx
        ? Units657.text('pawmap_member_approx'.tr.replaceAll('{km}', _approxKm))
        : [
            if (member.distanceLabel.isNotEmpty) member.distanceLabel,
            member.online
                ? 'pawmap_member_online'.tr
                : 'pawmap_member_offline'.tr,
          ].join(' · ');
    final bool showRating = member.isProvider && member.rating > 0;
    final bool showNew = member.isProvider && member.rating <= 0;

    return Container(
      key: const ValueKey<String>('member_header'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(14.w, 14.h, 14.w, 14.h),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20.r),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          // 671 (ZOE) — teintes PLEINES : le bleu transparent posé sur la crème de la feuille virait au gris.
          colors: member.isFriend
              ? (dark ? const <Color>[Color(0xFF4E1732), Color(0xFF3A1226)] : const <Color>[Color(0xFFFFE1EC), Color(0xFFFFF0F5)])
              : (dark
                  ? <Color>[ChatTone671.of(member.role).night, ChatTone671.of(member.role).night]
                  : <Color>[ChatTone671.of(member.role).top, ChatTone671.of(member.role).low]),
        ),
        border: Border.all(color: tone.withValues(alpha: dark ? 0.40 : 0.24)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          VideoAvatarPlay655(
            key: const ValueKey<String>('member_video655'),
            video: onPlayVideo == null ? null : video,
            name: member.name,
            color: roleColor,
            size: 22,
            onPlay: onPlayVideo ?? () {},
            child: _open676('member676_face', _Avatar(
              url: member.avatar,
              ring: tone,
              icon: PawMapLegend.roleIcon(member.role),
              crown: member.premium,
              online: member.online && !member.approx,
              offlineDot: !member.approx, // 616
              verified: member.verified,
              size: 84,
            )),
          ),
          SizedBox(width: 14.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                _open676('member676_name', Text(
                  name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: PawMapTheme.fontOn(
                    context,
                    size: 19.sp,
                    weight: FontWeight.w800,
                    height: 1.15,
                  ),
                )),
                SizedBox(height: 6.h),
                Wrap(
                  spacing: 6.w,
                  runSpacing: 5.h,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    _TonePill(
                      label: roleLabel,
                      icon: PawMapLegend.roleIcon(member.role),
                      color: roleColor,
                      filled: true,
                    ),
                    if (member.isFriend)
                      _TonePill(
                        label: 'profile589_friend'.tr,
                        icon: Icons.favorite_rounded,
                        color: PawMapLegend.friend,
                      ),
                    if (member.premium)
                      _TonePill(
                        label: 'profile589_premium_member'.tr,
                        icon: Icons.workspace_premium_rounded,
                        color: PawMapLegend.gold,
                        gold: true,
                      ),
                  ],
                ),
                SizedBox(height: 6.h),
                Row(
                  children: [
                    if (!member.approx) ...[
                      Container(
                        width: 8.w,
                        height: 8.w,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          // 616 — hors ligne = orange foncé PLEIN (jamais
                          // une teinte délavée, jamais gris).
                          color: member.online
                              ? PawMapLegend.online
                              : PawMapLegend.offline,
                        ),
                      ),
                      SizedBox(width: 6.w),
                    ] else ...[
                      Icon(
                        Icons.blur_on_rounded,
                        size: 14.sp,
                        color: AppColors.accentOn(context, tone),
                      ),
                      SizedBox(width: 4.w),
                    ],
                    Expanded(
                      child: Text(
                        status,
                        maxLines: 2,
                        style: PawMapTheme.fontOn(
                          context,
                          size: 12.sp,
                          weight: FontWeight.w600,
                          color: PawMapTheme.subOn(context),
                        ),
                      ),
                    ),
                  ],
                ),
                if (showRating || showNew || priceLabel.isNotEmpty) ...[
                  SizedBox(height: 8.h),
                  Wrap(
                    spacing: 8.w,
                    runSpacing: 6.h,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      if (showRating)
                        _StarLine(
                          rating: member.rating,
                          reviews: member.reviewsCount,
                        ),
                      if (showNew)
                        _TonePill(
                          label: 'profile589_new_member'.tr,
                          icon: Icons.auto_awesome_rounded,
                          color: roleColor,
                        ),
                      if (member.isProvider && priceLabel.isNotEmpty)
                        _PricePill(
                          text: '${'pawmap_member_price_from'.tr} $priceLabel',
                          color: roleColor,
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Cinq étoiles or (demi-étoile comprise) + « 4,8 · 12 avis ».
class _StarLine extends StatelessWidget {
  const _StarLine({required this.rating, required this.reviews});
  final double rating;
  final int reviews;

  @override
  Widget build(BuildContext context) {
    final double r = rating.clamp(0, 5).toDouble();
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (int i = 0; i < 5; i++)
          Icon(
            i < r.floor()
                ? Icons.star_rounded
                : (i == r.floor() && r - r.floor() >= 0.25
                      ? Icons.star_half_rounded
                      : Icons.star_outline_rounded),
            size: 15.sp,
            color: PawMapLegend.gold,
          ),
        SizedBox(width: 5.w),
        Text(
          note671(r),
          style: PawMapTheme.fontOn(
            context,
            size: 12.5.sp,
            weight: FontWeight.w800,
          ),
        ),
        if (reviews > 0) ...[
          Flexible(
            child: Text(
              ' · ${'profile589_reviews'.trParams({'n': '$reviews'})}',
              style: PawMapTheme.fontOn(
                context,
                size: 12.sp,
                weight: FontWeight.w600,
                color: PawMapTheme.subOn(context),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// Petite pastille teintée (rôle, ami, Premium, nouveau).
class _TonePill extends StatelessWidget {
  const _TonePill({
    required this.label,
    required this.icon,
    required this.color,
    this.filled = false,
    this.gold = false,
  });
  final String label;
  final IconData icon;
  final Color color;
  final bool filled;
  final bool gold;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final Color bg;
    final Color fg;
    final Color border;
    if (gold) {
      // Premium : noir encre et or (jamais un or illisible sur blanc).
      bg = PawMapLegend.ink;
      fg = PawMapLegend.gold;
      border = PawMapLegend.gold.withValues(alpha: 0.85);
    } else if (filled) {
      bg = color;
      fg = Colors.white;
      border = color;
    } else {
      bg = dark ? color.withValues(alpha: 0.22) : Color.lerp(Colors.white, color, 0.12)!; // 671 — plein : jamais gris sur un fond teinté
      fg = AppColors.accentOn(
        context,
        dark ? color : Color.lerp(color, Colors.black, 0.18)!,
      );
      border = color.withValues(alpha: 0.45);
    }
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.5.h),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: border, width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12.sp, color: fg),
          SizedBox(width: 4.w),
          Flexible(
            child: Text(
              label,
              style: TextStyle(
                fontSize: 11.sp,
                fontWeight: FontWeight.w800,
                color: fg,
                height: 1.15,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Prix « dès 25 € » : pastille à la couleur du rôle, bien lisible.
class _PricePill extends StatelessWidget {
  const _PricePill({required this.text, required this.color});
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 9.w, vertical: 4.h),
      decoration: BoxDecoration(
        color: dark ? PawMapTheme.softOn(context, color, 0.24) : Colors.white,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.55), width: 1.2),
      ),
      child: Text(
        text,
        style: PawMapTheme.fontOn(
          context,
          size: 12.5.sp,
          weight: FontWeight.w800,
          color: AppColors.accentOn(context, color),
        ),
      ),
    );
  }
}

/// Rangée de pastilles d'action : elles se partagent la largeur quand elles
/// tiennent sur une ligne, sinon elles passent à la ligne (jamais coupées).
class _ActionPillsWrap extends StatelessWidget {
  const _ActionPillsWrap({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    if (children.isEmpty) return const SizedBox.shrink();
    return LayoutBuilder(
      builder: (context, constraints) {
        final double gap = 8.w;
        final double maxW = constraints.maxWidth;
        final double each =
            (maxW - gap * (children.length - 1)) / children.length;
        // Largeur minimale confortable d'une pastille : sous ce seuil (textes
        // longs, petit écran), on laisse le Wrap les placer sur 2 lignes.
        final bool oneRow = each >= 96.w;
        return Wrap(
          spacing: gap,
          runSpacing: gap,
          alignment: WrapAlignment.center,
          children: [
            for (final c in children)
              SizedBox(width: oneRow ? each : (maxW - gap) / 2, child: c),
          ],
        );
      },
    );
  }
}

/// Pastille d'action secondaire : icône dans un rond teinté + libellé sur une
/// ou deux lignes (jamais d'ellipse), fond teinté, liseré de la couleur.
class _ActionPill extends StatelessWidget {
  const _ActionPill({
    super.key,
    required this.label,
    required this.icon,
    required this.color,
    required this.onTap,
    this.loading = false,
    this.enabled = true,
  });
  final String label;
  final IconData icon;
  final Color color;
  final VoidCallback? onTap;
  final bool loading;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final bool active = enabled && !loading && onTap != null;
    final Color fg = AppColors.accentOn(
      context,
      dark ? color : Color.lerp(color, Colors.black, 0.20)!,
    );
    return Semantics(
      button: true,
      enabled: active,
      label: label,
      child: Opacity(
        opacity: enabled ? 1 : 0.6,
        child: Material(
          color: PawMapTheme.softOn(context, color, dark ? 0.20 : 0.09),
          borderRadius: BorderRadius.circular(18.r),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: active ? onTap : null,
            child: Container(
              constraints: BoxConstraints(minHeight: 64.h),
              padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 9.h),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(18.r),
                border: Border.all(
                  color: color.withValues(alpha: dark ? 0.55 : 0.40),
                  width: 1.2,
                ),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    width: 30.w,
                    height: 30.w,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [
                          PawMapLegend.lighten(color, 0.12),
                          PawMapLegend.darken(color, 0.12),
                        ],
                      ),
                    ),
                    child: Center(
                      child: loading
                          ? SizedBox(
                              width: 15.w,
                              height: 15.w,
                              child: const CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : Icon(icon, size: 16.sp, color: Colors.white),
                    ),
                  ),
                  SizedBox(height: 6.h),
                  Text(
                    label,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12.sp,
                      fontWeight: FontWeight.w800,
                      color: fg,
                      height: 1.2,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Photo ronde HD : anneau dégradé à la couleur [ring], liseré clair, photo
/// décodée à la bonne définition ; repli sur l'icône du rôle tant que la
/// photo n'est pas là (absente, en chargement ou en erreur).
class _Avatar extends StatelessWidget {
  const _Avatar({
    required this.url,
    required this.ring,
    required this.icon,
    required this.crown,
    required this.online,
    this.verified = false,
    this.size = 62,
    this.offlineDot = false,
  });

  final String url;
  final Color ring;
  final IconData icon;
  final bool crown;
  final bool online;
  final bool verified;

  /// 616 — point de statut aussi hors ligne (orange foncé plein).
  final bool offlineDot;

  /// Diamètre logique (dp avant `.w`).
  final double size;

  @override
  Widget build(BuildContext context) {
    final bool hasUrl = url.startsWith('http');
    final double d = size.w;
    final double ringW = (size >= 80 ? 3.5 : 3).w;
    final double gapW = 2.5.w;
    final double inner = d - 2 * (ringW + gapW);
    final double iconSize = inner * 0.44;
    final Widget fallback = Container(
      width: inner,
      height: inner,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            PawMapLegend.lighten(ring, 0.10),
            PawMapLegend.darken(ring, 0.14),
          ],
        ),
      ),
      child: Icon(icon, color: Colors.white, size: iconSize),
    );
    final double badge = (size * 0.30).clamp(16, 26).toDouble().w;
    return SizedBox(
      width: d + 4.w,
      height: d + 4.w,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned(
            left: 0,
            top: 2.w,
            child: Container(
              width: d,
              height: d,
              padding: EdgeInsets.all(ringW),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: SweepGradient(
                  colors: [
                    PawMapLegend.lighten(ring, 0.18),
                    ring,
                    PawMapLegend.darken(ring, 0.16),
                    ring,
                    PawMapLegend.lighten(ring, 0.18),
                  ],
                ),
                boxShadow: [
                  BoxShadow(
                    color: ring.withValues(
                      alpha: PawMapTheme.isDark(context) ? 0.40 : 0.32,
                    ),
                    blurRadius: 16,
                    spreadRadius: -2,
                    offset: const Offset(0, 6),
                  ),
                ],
              ),
              child: Container(
                padding: EdgeInsets.all(gapW),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: PawMapTheme.panelOn(context),
                ),
                // BOB 25/09 — une photo absente ou qui ne charge pas laissait
                // un disque de couleur vide (fiche « Rhoda Mia ») : l'icône
                // du rôle reste affichée tant que la photo n'est pas là.
                child: ClipOval(
                  child: hasUrl
                      ? Image.network(
                          url,
                          width: inner,
                          height: inner,
                          fit: BoxFit.cover,
                          cacheWidth: _photoDecodeWidth(context, inner),
                          filterQuality: FilterQuality.high,
                          gaplessPlayback: true,
                          errorBuilder: (_, __, ___) => fallback,
                          loadingBuilder: (_, child, progress) =>
                              progress == null ? child : fallback,
                        )
                      : fallback,
                ),
              ),
            ),
          ),
          if (online || offlineDot)
            Positioned(
              right: d * 0.04,
              bottom: d * 0.04,
              child: Container(
                width: badge * 0.72,
                height: badge * 0.72,
                decoration: BoxDecoration(
                  color: online ? PawMapLegend.online : PawMapLegend.offline,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: PawMapTheme.panelOn(context),
                    width: 2.5,
                  ),
                ),
              ),
            ),
          if (verified)
            Positioned(
              left: d * 0.02,
              bottom: d * 0.02,
              child: Container(
                key: const ValueKey<String>('member_avatar_verified'),
                width: badge,
                height: badge,
                decoration: BoxDecoration(
                  color: PawMapLegend.sitter,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: PawMapTheme.panelOn(context),
                    width: 2,
                  ),
                ),
                child: Icon(
                  Icons.check_rounded,
                  size: badge * 0.62,
                  color: Colors.white,
                ),
              ),
            ),
          if (crown)
            Positioned(
              right: -2.w,
              top: -2.w,
              child: Container(
                width: badge + 2.w,
                height: badge + 2.w,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      Color(0xFFFFCE78),
                      PawMapLegend.gold,
                      Color(0xFFF09300),
                    ],
                  ),
                  shape: BoxShape.circle,
                  border: Border.all(color: PawMapLegend.ink, width: 1.5),
                  boxShadow: [
                    BoxShadow(
                      color: PawMapLegend.gold.withValues(alpha: 0.45),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: Icon(
                  Icons.workspace_premium_rounded,
                  size: badge * 0.62,
                  color: PawMapLegend.ink,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

// ── DEMANDE D'UN PROPRIÉTAIRE ──────────────────────────────────────────────

enum PawProposeState { idle, busy, sent, already }

class PawMapRequestSheet extends StatelessWidget {
  const PawMapRequestSheet({
    super.key,
    required this.ownerName,
    required this.ownerAvatar,
    required this.walking,
    required this.city,
    required this.distanceLabel,
    required this.dateLabel,
    required this.budgetLabel,
    required this.body,
    required this.mine,
    required this.approx,
    required this.viewerRole,
    required this.proposeState,
    required this.onPropose,
    required this.onOpenMine,
    required this.onOwnerProfile,
    this.locationLabel = '',
    this.serviceLabel = '',
    this.estimateLine,
    this.hoursLabel = '',
    this.ownerNoCar = false,
    this.foodProvided,
    this.pets = const <PostPet>[],
    this.onProposePrice665,
  });

  /// 665 — « Proposer un autre prix » avant d'envoyer (null = pas proposé).
  final VoidCallback? onProposePrice665;

  /// 677 — le nom du service (« Garde », « Garde en journée ») ; '' = l'ancien choix promenade / garde.
  final String serviceLabel;

  /// Lot 10 — animaux de la demande (serveur 06/12, `pets[]` sur nearby) :
  /// vignette à la place du rond, « Rex · Corgi · 3 ans » en titre, puis la
  /// fiche de chaque animal. Vide (ancien serveur) → la bulle d'avant.
  final List<PostPet> pets;

  /// 639 — « Nourriture fournie » (true) / « Nourriture à prévoir » (false) ;
  /// null = non précisé, ligne masquée.
  final bool? foodProvided;

  /// 1011 — horaires souhaités (« 09:00 – 18:00 », '' = ligne masquée) et
  /// « le propriétaire n'a pas de voiture » (ligne masquée si faux).
  final String hoursLabel;
  final bool ownerNoCar;

  /// 621 — « à partir de 12 €/visite · estimation ~86 € » sous le budget
  /// de MA demande (serveur 620b) ; null = rien.
  final Widget? estimateLine;

  final String ownerName;
  final String ownerAvatar;
  final bool walking;
  final String city;
  final String distanceLabel;
  final String dateLabel;
  final String budgetLabel;
  final String body;
  final bool mine;
  final bool approx;
  final String viewerRole;
  final PawProposeState proposeState;
  final VoidCallback onPropose;
  final VoidCallback onOpenMine;
  final VoidCallback onOwnerProfile;

  /// v587 (point 8) — lieu du service : « Chez moi », « Point de rendez-vous ·
  /// Parc Monceau »… ('' = non renseigné, ligne masquée).
  final String locationLabel;

  @override
  Widget build(BuildContext context) {
    final Color viewerColor = PawMapLegend.roleColor(viewerRole);
    final String service = walking
        ? 'pawmap_request_walk'.tr
        : (serviceLabel.isNotEmpty ? serviceLabel : 'pawmap_request_care'.tr);
    final String proposeLabel = switch (proposeState) {
      PawProposeState.sent =>
        'post655_applied'.tr, // 655 — même mot que l'accueil, sans ✓ doublé
      PawProposeState.already => 'pawmap_request_already'.tr,
      _ => 'apply661_apply'.tr,
    };
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 16.h),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (petLine655(pets).isNotEmpty)
                PetThumbStack655(pets: pets, size: 52.w, color: mine ? kPetOwnerRed655 : viewerColor)
              else
                Container(
                  width: 44.w,
                  height: 44.w,
                  decoration: const BoxDecoration(
                    color: PawMapLegend.owner,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    walking
                        ? Icons.directions_walk_rounded
                        : Icons.home_rounded,
                    color: Colors.white,
                    size: 22.sp,
                  ),
                ),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      mine
                          ? 'pawmap_request_mine'.tr
                          : petLine655(pets).isNotEmpty
                          ? petLine655(pets)
                          : (ownerName.isNotEmpty
                                ? ownerName
                                : 'pawmap_request_default_title'.tr),
                      key: const ValueKey<String>('pawmap_req_title'),
                      maxLines: 2,
                      style: PawMapTheme.fontOn(
                        context,
                        size: 17.sp,
                        weight: FontWeight.w800,
                      ),
                    ),
                    SizedBox(height: 2.h),
                    Text(
                      [
                        if (!mine &&
                            petLine655(pets).isNotEmpty &&
                            ownerName.isNotEmpty)
                          ownerName,
                        service,
                        if (city.isNotEmpty) city,
                        if (distanceLabel.isNotEmpty) distanceLabel,
                      ].join(' · '),
                      maxLines: 2,
                      style: PawMapTheme.fontOn(
                        context,
                        size: 12.sp,
                        weight: FontWeight.w600,
                        color: PawMapTheme.subOn(context),
                      ),
                    ),
                  ],
                ),
              ),
              if (budgetLabel.isNotEmpty)
                Container(
                  padding: EdgeInsets.symmetric(
                    horizontal: 10.w,
                    vertical: 6.h,
                  ),
                  decoration: BoxDecoration(
                    color: PawMapLegend.owner,
                    borderRadius: BorderRadius.circular(12.r),
                  ),
                  child: Text(
                    budgetLabel,
                    style: TextStyle(
                      fontSize: 14.sp,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ),
                ),
            ],
          ),
          // 621 — « à partir de … » de MA demande ouverte (serveur 620b).
          if (estimateLine != null) estimateLine!,
          if (pets.isNotEmpty) ...[
            SizedBox(height: 12.h),
            PetSheets655(
              pets: pets,
              accent: mine ? kPetOwnerRed655 : viewerColor,
            ),
          ],
          if (dateLabel.isNotEmpty) ...[
            SizedBox(height: 10.h),
            Row(
              children: [
                Icon(
                  Icons.calendar_month_rounded,
                  size: 16.sp,
                  color: AppColors.accentOn(context, PawMapLegend.owner),
                ),
                SizedBox(width: 6.w),
                Expanded(
                  child: Text(
                    dateLabel,
                    maxLines: 2,
                    style: PawMapTheme.fontOn(
                      context,
                      size: 12.5.sp,
                      weight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ],
          if (hoursLabel.isNotEmpty) ...[
            SizedBox(height: 8.h),
            Row(
              key: const Key('pawmap_request_hours1011'),
              children: [
                Icon(
                  Icons.schedule_rounded,
                  size: 16.sp,
                  color: AppColors.accentOn(context, PawMapLegend.owner),
                ),
                SizedBox(width: 6.w),
                Expanded(
                  child: Text(
                    hoursLabel,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: PawMapTheme.fontOn(
                      context,
                      size: 12.5.sp,
                      weight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ],
          if (ownerNoCar) ...[
            SizedBox(height: 8.h),
            Row(
              key: const Key('pawmap_request_nocar1011'),
              children: [
                Icon(
                  Icons.directions_car_rounded,
                  size: 16.sp,
                  color: AppColors.accentOn(context, PawMapLegend.owner),
                ),
                SizedBox(width: 6.w),
                Expanded(
                  child: Text(
                    'c1011_owner_no_car'.tr,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: PawMapTheme.fontOn(
                      context,
                      size: 12.5.sp,
                      weight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ],
          if (foodProvided != null) ...[
            SizedBox(height: 8.h),
            Row(
              key: const Key('pawmap_request_food639'),
              children: [
                Icon(
                  Icons.restaurant_rounded,
                  size: 16.sp,
                  color: AppColors.accentOn(context, PawMapLegend.owner),
                ),
                SizedBox(width: 6.w),
                Expanded(
                  child: Text(
                    foodLabel639(foodProvided),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: PawMapTheme.fontOn(
                      context,
                      size: 12.5.sp,
                      weight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ],
          if (locationLabel.isNotEmpty) ...[
            SizedBox(height: 8.h),
            Row(
              key: const Key('pawmap_request_location'),
              children: [
                Icon(
                  Icons.place_rounded,
                  size: 16.sp,
                  color: AppColors.accentOn(context, PawMapLegend.owner),
                ),
                SizedBox(width: 6.w),
                Expanded(
                  child: Text(
                    locationLabel,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: PawMapTheme.fontOn(
                      context,
                      size: 12.5.sp,
                      weight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ],
          if (body.isNotEmpty) ...[
            SizedBox(height: 10.h),
            Text(
              body,
              maxLines: 6,
              overflow: TextOverflow.ellipsis,
              style: PawMapTheme.fontOn(
                context,
                size: 13.sp,
                weight: FontWeight.w500,
              ),
            ),
          ],
          SizedBox(height: 8.h),
          Row(
            children: [
              Icon(
                Icons.location_searching_rounded,
                size: 14.sp,
                color: PawMapTheme.subOn(context),
              ),
              SizedBox(width: 5.w),
              Expanded(
                child: Text(
                  mine
                      ? 'pawmap_request_mine_sub'.tr
                      : Units657.text('pawmap_request_approx'.tr),
                  maxLines: 2,
                  style: PawMapTheme.fontOn(
                    context,
                    size: 11.5.sp,
                    weight: FontWeight.w600,
                    color: PawMapTheme.subOn(context),
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: 14.h),
          if (mine)
            PawSignatureButton(
              key: const ValueKey<String>('request_open_mine'),
              label: 'pawmap_request_open_mine'.tr,
              icon: Icons.list_alt_rounded,
              color: PawMapLegend.owner,
              onTap: onOpenMine,
            )
          else ...[
            PawSignatureButton(
              key: const ValueKey<String>('request_propose'),
              label: proposeLabel,
              icon: proposeState == PawProposeState.sent
                  ? Icons.check_rounded
                  : Icons.volunteer_activism_rounded,
              color: viewerColor,
              loading: proposeState == PawProposeState.busy,
              enabled: proposeState == PawProposeState.idle,
              disabledReason: proposeState == PawProposeState.already
                  ? 'pawmap_request_already'.tr
                  : null,
              onTap: onPropose,
            ),
            if (onProposePrice665 != null && proposeState == PawProposeState.idle) ...[
              SizedBox(height: 8.h),
              SizedBox(
                width: double.infinity,
                child: Secondary661(
                  key: const ValueKey<String>('request_price665'),
                  label: 'price665_propose'.tr,
                  icon: Icons.edit_rounded,
                  accent: viewerColor,
                  onTap: onProposePrice665,
                ),
              ),
            ],
            SizedBox(height: 6.h),
            // 655 — « prévenu tout de suite » n'a de sens qu'avant l'envoi.
            if (proposeState == PawProposeState.idle ||
                proposeState == PawProposeState.busy)
              Center(
                child: Text(
                  'pawmap_request_propose_sub'.tr,
                  textAlign: TextAlign.center,
                  style: PawMapTheme.fontOn(
                    context,
                    size: 11.5.sp,
                    weight: FontWeight.w600,
                    color: PawMapTheme.subOn(context),
                  ),
                ),
              ),
            SizedBox(height: 4.h),
            Center(
              child: PawSignatureButton(
                key: const ValueKey<String>('request_owner_profile'),
                kind: PawButtonKind.link,
                label: 'pawmap_member_view_profile'.tr,
                icon: Icons.person_rounded,
                color: PawMapLegend.owner,
                expand: false,
                onTap: onOwnerProfile,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

// ── VISIBILITÉ (mode amis seulement) ───────────────────────────────────────

/// v586 — trois états (Tous · Amis seulement · Masqué), la même vérité que
/// le bouton œil de la capsule et Profil › Préférences.
class PawMapVisibilitySheet extends StatelessWidget {
  const PawMapVisibilitySheet({
    super.key,
    required this.state,
    required this.saving,
    required this.onChanged,
  });

  /// 'all' | 'friends' | 'hidden'.
  final String state;
  final bool saving;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    Widget option(String value, String icon, PawTone667 tone, String title, String sub) =>
        Padding(
          padding: const EdgeInsets.only(bottom: 9),
          child: PawRow667(
            key: ValueKey<String>('visibility_$value'),
            icon: icon,
            tone: tone,
            title: title,
            sub: sub,
            chosen: state == value,
            onTap: saving ? null : () => onChanged(value),
          ),
        );
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PawSheetHead667(title: 'pm667_hub_audience'.tr),
          const SizedBox(height: 8),
          option('all', PawLine667.eye, PawTone667.orange, 'vis587_all_t'.tr,
              Units657.text('vis587_all_d'.tr)),
          option('friends', PawLine667.heart, PawTone667.pink, 'vis587_friends_t'.tr,
              'vis587_friends_d'.tr),
          option('hidden', PawLine667.eyeOff, PawTone667.blue, 'vis587_hidden_t'.tr,
              'vis587_hidden_d'.tr),
          // v587 — Daniel : « ces options doivent être claires » : où on change
          // le réglage et ce que voient les amis en direct.
          Padding(
            padding: const EdgeInsets.only(top: 2, bottom: 4),
            child: Text(
              '${'vis587_live'.tr}\n${'vis587_where'.tr}',
              key: const ValueKey<String>('visibility_notes'),
              style: PawChrome667.text(dark, 12.5,
                  color: PawChrome667.sub(dark), height: 1.45),
            ),
          ),
          if (saving)
            const Center(
              child: Padding(
                padding: EdgeInsets.only(top: 4),
                child: SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: PawMapTheme.accent,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Pastille en haut de la carte quand je suis « visible par mes amis
/// seulement » : noir encre, chevron or. Un appui = redevenir visible.
class PawMapFriendsOnlyPill extends StatelessWidget {
  const PawMapFriendsOnlyPill({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'pawmap_visibility_pill'.tr,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Container(
          padding: EdgeInsets.fromLTRB(12.w, 8.h, 10.w, 8.h),
          decoration: BoxDecoration(
            color: PawMapLegend.ink,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: PawMapLegend.gold.withValues(alpha: 0.7)),
            boxShadow: PawMapTheme.pillShadow,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.visibility_off_rounded,
                size: 15.sp,
                color: PawMapLegend.gold,
              ),
              SizedBox(width: 7.w),
              Flexible(
                child: Text(
                  'pawmap_visibility_pill'.tr,
                  maxLines: 1,
                  overflow: TextOverflow.fade,
                  softWrap: false,
                  style: TextStyle(
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                  ),
                ),
              ),
              SizedBox(width: 6.w),
              Icon(
                Icons.chevron_right_rounded,
                size: 18.sp,
                color: PawMapLegend.gold,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── LÉGENDE « ? » ──────────────────────────────────────────────────────────

/// Une ligne de la légende : l'épingle (dessinée par le même peintre que la
/// carte) et son explication.
class PawLegendEntry {
  const PawLegendEntry({
    required this.key,
    required this.label,
    required this.width,
    required this.height,
    required this.paint,
  });

  final String key;
  final String label;
  final double width;
  final double height;
  final void Function(Canvas canvas) paint;
}

/// 639 — une pastille v2 (même peintre que la carte) pour la légende.
PawLegendEntry _legendPin639(String key, String label, PawPinSpec639 spec) {
  final sz = pawPinBitmap639(spec);
  return PawLegendEntry(
    key: key,
    label: label,
    width: sz.width,
    height: sz.height,
    paint: (c) => paintPin639(c, spec),
  );
}

/// 640 — marge de la ligne « ami » de la légende (celle de la carte).
const double _kFriendLegendMargin640 = kPawFriendPhoto640
    ? PawMapPinPainter.photoMarginFriend640
    : PawMapPinPainter.photoMargin;

/// Les entrées de la légende, dans l'ordre de LEGENDE_PAWMAP.md.
List<PawLegendEntry> pawLegendEntries() {
  return [
    PawLegendEntry(
      key: 'me',
      label: 'pawmap_legend_me'.tr,
      // 642 — « Moi » à la taille d'un ami (40 pt), comme sur la carte.
      width: PawMapPinPainter.photoBitmapSize(kPawMeSize642),
      height: PawMapPinPainter.photoBitmapSize(kPawMeSize642, withLabel: true),
      paint: (c) => PawMapPinPainter.paintPhotoDot(
        c,
        avatar: null,
        ringColor: PawMapLegend.owner,
        size: kPawMeSize642,
        me: true,
        label: 'pawmap_me_label'.tr,
        crownSize: kPawMeCrown642,
      ),
    ),
    // 640 — l'ami en PHOTO : halo rose net + cœur (même peintre que la
    // carte ; à false : le rond de 50 d'avant). 641 — 36 pt tout compris,
    // à peine plus qu'une pastille normale (voir kPawFriendSmall641).
    PawLegendEntry(
      key: 'friend',
      label:
          (kPawFriendPhoto640
                  ? 'pawmap640_legend_friend'
                  : 'pawmap_legend_friend')
              .tr,
      width: PawMapPinPainter.photoBitmapSize(
        kPawFriendSize640,
        margin: _kFriendLegendMargin640,
      ),
      height: PawMapPinPainter.photoBitmapSize(
        kPawFriendSize640,
        margin: _kFriendLegendMargin640,
      ),
      paint: (c) => PawMapPinPainter.paintPhotoDot(
        c,
        avatar: null,
        ringColor: PawMapLegend.friend,
        size: kPawFriendSize640,
        online: true,
        fallbackTint: PawMapLegend.friend,
        margin: _kFriendLegendMargin640,
      ),
    ),
    for (final role in const ['owner', 'sitter', 'walker'])
      if (kPawPins639)
        // 639 — pastille v2 : pleine couleur du rôle.
        _legendPin639(
          'member_$role',
          'pawmap_legend_$role'.tr,
          PawPinSpec639(roles: [role]),
        )
      else
        PawLegendEntry(
          key: 'member_$role',
          label: 'pawmap_legend_$role'.tr,
          // 623 — rond « Anneau » de la maquette du 26/10.
          width: pawRingBitmap2610(1, multi: false).width,
          height: pawRingBitmap2610(1, multi: false).height,
          paint: (c) => paintRingBitmap2610(c, roles: [role]),
        ),
    if (kPawPins639)
      PawLegendEntry(
        key: 'member_group',
        label: 'pawmap_legend_member_group'.tr,
        width: pawClusterBitmap639().width,
        height: pawClusterBitmap639().height,
        paint: (c) => paintCluster639(
          c,
          count: 12,
          counts: const {'owner': 5, 'sitter': 4, 'walker': 3},
        ),
      )
    else
      PawLegendEntry(
        key: 'member_group',
        label: 'pawmap_legend_member_group'.tr,
        width: pawClusterBitmap2610().width,
        height: pawClusterBitmap2610().height,
        paint: (c) => paintCluster2610(
          c,
          count: 12,
          counts: const {'owner': 5, 'sitter': 4, 'walker': 3},
        ),
      ),
    PawLegendEntry(
      key: 'place',
      label: 'pawmap_legend_place'.tr,
      width: PawMapPinPainter.dropBitmapWidth(PawMapLegend.placeSize),
      height: PawMapPinPainter.dropHeight(PawMapLegend.placeSize),
      paint: (c) => PawMapPinPainter.paintPlaceDrop(c, category: 'vet'),
    ),
    PawLegendEntry(
      key: 'place_group',
      label: 'pawmap_legend_place_group'.tr,
      // 625 — rond « Anneau » (plus de carré blanc).
      width: pawClusterBitmap2610().width,
      height: pawClusterBitmap2610().height,
      paint: (c) => paintPlaceCluster625(
        c,
        count: 8,
        tone: PawMapLegend.placeColor('park'),
      ),
    ),
    PawLegendEntry(
      key: 'spot',
      label: 'pawmap_legend_spot'.tr,
      width: PawMapPinPainter.dropBitmapWidth(PawMapLegend.spotSize),
      height: PawMapPinPainter.dropHeight(PawMapLegend.spotSize),
      paint: (c) => PawMapPinPainter.paintPawSpotDrop(c, type: 'path_walk'),
    ),
    PawLegendEntry(
      key: 'spot_gold',
      label: 'pawmap_legend_spot_gold'.tr,
      width: PawMapPinPainter.dropBitmapWidth(PawMapLegend.spotGoldSize),
      height: PawMapPinPainter.dropHeight(PawMapLegend.spotGoldSize),
      paint: (c) =>
          PawMapPinPainter.paintPawSpotDrop(c, type: 'path_walk', golden: true),
    ),
    PawLegendEntry(
      key: 'spot_group',
      label: 'pawmap_legend_spot_group'.tr,
      width: PawMapPinPainter.squareClusterBitmapSize(),
      height: PawMapPinPainter.squareClusterBitmapSize(),
      paint: (c) => PawMapPinPainter.paintSquareCluster(
        c,
        4,
        tone: PawMapLegend.gold,
        black: true,
      ),
    ),
    PawLegendEntry(
      key: 'request',
      label: 'pawmap_legend_request'.tr,
      // 623 — plus de prix posé par défaut : le budget se lit au toucher.
      width: PawMapPinPainter.requestBubbleBitmapWidth(),
      height: PawMapPinPainter.requestBubbleBitmapHeight(),
      paint: (c) => PawMapPinPainter.paintRequestBubble(c, walking: false),
    ),
    if (kPawPins639) ...[
      // 639 — couronne or et halo PawBoost turquoise de la pastille v2.
      _legendPin639(
        'premium',
        'pawmap_legend_premium'.tr,
        PawPinSpec639(roles: const ['sitter'], premium: true),
      ),
      _legendPin639(
        'boost',
        'pawmap_legend_boost'.tr,
        PawPinSpec639(roles: const ['walker'], halo: PawHalo639.boost),
      ),
    ] else ...[
      PawLegendEntry(
        key: 'premium',
        label: 'pawmap_legend_premium'.tr,
        width: pawRingBitmap2610(1, multi: false).width,
        height: pawRingBitmap2610(1, multi: false).height,
        paint: (c) =>
            paintRingBitmap2610(c, roles: const ['sitter'], premium: true),
      ),
      PawLegendEntry(
        key: 'boost',
        label: 'pawmap_legend_boost'.tr,
        width: pawRingBitmap2610(1, multi: false).width,
        height: pawRingBitmap2610(1, multi: false).height,
        paint: (c) =>
            paintRingBitmap2610(c, roles: const ['walker'], boostPhase: 0.25),
      ),
    ],
    if (kPawPins639 && kPawPinVerified639)
      _legendPin639(
        'verified',
        'pawmap_legend_verified'.tr,
        PawPinSpec639(roles: const ['sitter'], verified: true),
      )
    else
      PawLegendEntry(
        key: 'verified',
        label: 'pawmap_legend_verified'.tr,
        width: pawRingBitmap2610(1, multi: false).width,
        height: pawRingBitmap2610(1, multi: false).height,
        paint: (c) =>
            paintRingBitmap2610(c, roles: const ['sitter'], verified: true),
      ),
    // 639 — point vert « disponible aujourd'hui » (serveur : `availableDot`).
    if (kPawPins639)
      _legendPin639(
        'available',
        'pawmap639_legend_available'.tr,
        PawPinSpec639(roles: const ['sitter'], available: true),
      ),
    PawLegendEntry(
      key: 'friends_only',
      label: 'pawmap_legend_friends_only'.tr,
      width: PawMapPinPainter.photoBitmapSize(kPawMeSize642),
      height: PawMapPinPainter.photoBitmapSize(kPawMeSize642),
      paint: (c) => PawMapPinPainter.paintPhotoDot(
        c,
        avatar: null,
        ringColor: PawMapLegend.owner,
        size: kPawMeSize642,
        me: true,
        dashedRing: true,
        eyeOff: true,
      ),
    ),
  ];
}

/// Une ligne de légende : l'épingle dessinée à gauche, sa phrase à droite.
/// Utilisée par l'écran « Comprendre la PawMap » (`PawMapHelpScreen`).
class PawLegendRow extends StatelessWidget {
  const PawLegendRow({super.key, required this.label, required this.child});

  final String label;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    // v587 (point 10) — hauteur MINIMALE (plus de hauteur fixe ni de coupure
    // à 3 lignes) : à 320 dp ou en grande police, le texte passe à la ligne.
    return ConstrainedBox(
      constraints: BoxConstraints(minHeight: 76.h),
      child: Row(
        children: [
          SizedBox(
            width: 88.w,
            height: 76.h,
            child: Center(child: child),
          ),
          SizedBox(width: 8.w),
          Expanded(
            child: Text(
              label,
              style: PawMapTheme.fontOn(
                context,
                size: 13.sp,
                weight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Rendu d'une épingle de la légende (mêmes peintres que la carte).
class PawPinPreview extends StatefulWidget {
  const PawPinPreview({super.key, required this.entry});

  final PawLegendEntry entry;

  @override
  State<PawPinPreview> createState() => _PawPinPreviewState();
}

class _PawPinPreviewState extends State<PawPinPreview> {
  Uint8List? _png;

  @override
  void initState() {
    super.initState();
    renderPinPng(
      widget.entry.width,
      widget.entry.height,
      widget.entry.paint,
    ).then((b) {
      if (mounted) setState(() => _png = b);
    });
  }

  @override
  Widget build(BuildContext context) {
    final png = _png;
    if (png == null) {
      return SizedBox(width: widget.entry.width, height: widget.entry.height);
    }
    return Image.memory(
      png,
      width: widget.entry.width,
      height: widget.entry.height,
      filterQuality: FilterQuality.medium,
    );
  }
}

// ── LISTE « AUTOUR DE TOI » (idée 8 : compteur cliquable) ─────────────────

class PawMapAroundItem {
  const PawMapAroundItem({
    required this.id,
    required this.role,
    required this.name,
    required this.avatar,
    required this.distanceLabel,
    required this.priceLabel,
    this.premium = false,
    this.verified = false,
    this.availableToday = false,
  });

  final String id;
  final String role;
  final String name;
  final String avatar;
  final String distanceLabel;
  final String priceLabel;
  final bool premium;
  final bool verified;
  final bool availableToday;
}

class PawMapAroundList extends StatelessWidget {
  const PawMapAroundList({super.key, required this.items, required this.onTap});

  final List<PawMapAroundItem> items;
  final ValueChanged<PawMapAroundItem> onTap;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 6.h),
          child: Text(
            '${'pawmap_sheet_list_title'.tr} · ${items.length}',
            style: PawMapTheme.fontOn(
              context,
              size: 18.sp,
              weight: FontWeight.w800,
            ),
          ),
        ),
        Flexible(
          child: items.isEmpty
              ? Padding(
                  padding: EdgeInsets.fromLTRB(18.w, 10.h, 18.w, 22.h),
                  child: Text(
                    Units657.text('pawmap_sheet_list_empty'.tr),
                    style: PawMapTheme.fontOn(
                      context,
                      size: 13.sp,
                      weight: FontWeight.w600,
                      color: PawMapTheme.subOn(context),
                    ),
                  ),
                )
              : ListView.separated(
                  shrinkWrap: true,
                  padding: EdgeInsets.fromLTRB(10.w, 4.h, 10.w, 12.h),
                  itemCount: items.length,
                  separatorBuilder: (_, __) => SizedBox(height: 4.h),
                  itemBuilder: (_, i) {
                    final it = items[i];
                    final color = PawMapLegend.roleColor(it.role);
                    final roleLabel = it.role == 'walker'
                        ? 'pawmap_legend_walker'.tr
                        : it.role == 'owner'
                        ? 'pawmap_legend_owner'.tr
                        : 'pawmap_legend_sitter'.tr;
                    return Material(
                      color: Colors.transparent,
                      child: InkWell(
                        key: ValueKey<String>('around_${it.id}'),
                        borderRadius: BorderRadius.circular(14.r),
                        onTap: () => onTap(it),
                        child: Padding(
                          padding: EdgeInsets.symmetric(
                            horizontal: 8.w,
                            vertical: 8.h,
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 40.w,
                                height: 40.w,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: color,
                                  image: it.avatar.startsWith('http')
                                      ? DecorationImage(
                                          onError: netImageOnError620,
                                          image: NetworkImage(it.avatar),
                                          fit: BoxFit.cover,
                                        )
                                      : null,
                                ),
                                child: it.avatar.startsWith('http')
                                    ? null
                                    : Icon(
                                        PawMapLegend.roleIcon(it.role),
                                        color: Colors.white,
                                        size: 20.sp,
                                      ),
                              ),
                              SizedBox(width: 10.w),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Flexible(
                                          child: Text(
                                            it.name.isEmpty
                                                ? roleLabel
                                                : it.name,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: PawMapTheme.fontOn(
                                              context,
                                              size: 14.sp,
                                              weight: FontWeight.w800,
                                            ),
                                          ),
                                        ),
                                        if (it.premium) ...[
                                          SizedBox(width: 4.w),
                                          Icon(
                                            Icons.workspace_premium_rounded,
                                            size: 15.sp,
                                            color: PawMapLegend.gold,
                                          ),
                                        ],
                                        if (it.verified) ...[
                                          SizedBox(width: 2.w),
                                          Icon(
                                            Icons.verified_rounded,
                                            size: 15.sp,
                                            color: PawMapLegend.sitter,
                                          ),
                                        ],
                                      ],
                                    ),
                                    Text(
                                      [
                                        roleLabel,
                                        it.distanceLabel,
                                        if (it.availableToday)
                                          'pawmap_member_available_today'.tr,
                                      ].join(' · '),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: PawMapTheme.fontOn(
                                        context,
                                        size: 11.5.sp,
                                        weight: FontWeight.w600,
                                        color: PawMapTheme.subOn(context),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              if (it.priceLabel.isNotEmpty)
                                Text(
                                  it.priceLabel,
                                  style: PawMapTheme.fontOn(
                                    context,
                                    size: 13.sp,
                                    weight: FontWeight.w800,
                                    color: AppColors.accentOn(context, color),
                                  ),
                                ),
                              SizedBox(width: 4.w),
                              Icon(
                                Icons.chevron_right_rounded,
                                size: 20.sp,
                                color: PawMapTheme.subOn(context),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

// ── v584 (25/09) — SUIVI EN DIRECT REFAIT : pilule discrète + feuille ──────
// Daniel : « “arrêter de suivre en direct”, c'est nul, le système est moche,
// la barre violette ». Plus de bandeau plein en haut de la carte : quand je
// suis quelqu'un, une PETITE PILULE flottante entre les rails, au-dessus de
// la feuille (sa photo en rond, « Jose · en direct · 12 s », un chevron) ;
// un appui ouvre une feuille courte : Reprendre / Recentrer, Arrêter de
// suivre, Itinéraire, Message. Jamais un bouton « Arrêter » criard.

/// État d'un ami en direct, tel que la carte le montre (règle serveur v584).
enum PawFollowState { live, lost, paused }

class PawMapFollowPill extends StatelessWidget {
  const PawMapFollowPill({
    super.key,
    required this.name,
    required this.avatar,
    required this.role,
    required this.state,
    required this.agoLabel,
    required this.onTap,
  });

  final String name;
  final String avatar;
  final String role;
  final PawFollowState state;

  /// « 12 s », « 3 min » — âge du dernier signe de vie.
  final String agoLabel;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final Color tone = switch (state) {
      PawFollowState.live => PawMapLegend.pawFollow,
      PawFollowState.lost => const Color(0xFFE28800),
      PawFollowState.paused => PawMapLegend.ink,
    };
    final String stateLabel = switch (state) {
      PawFollowState.live => 'pawmap_follow_pill_live'.tr,
      PawFollowState.lost => 'pawmap_follow_pill_lost'.tr,
      PawFollowState.paused => 'pawmap_follow_pill_paused'.tr,
    };
    final bool hasUrl = avatar.startsWith('http');
    return Semantics(
      button: true,
      label: '$name · $stateLabel',
      child: GestureDetector(
        key: const ValueKey<String>('pawmap_follow_pill'),
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Container(
          constraints: BoxConstraints(minHeight: 44.h, maxWidth: 300.w),
          padding: EdgeInsets.fromLTRB(5.w, 4.h, 10.w, 4.h),
          decoration: BoxDecoration(
            color: PawMapTheme.panelOn(context),
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: tone.withValues(alpha: 0.55), width: 1.4),
            boxShadow: [
              BoxShadow(
                color: tone.withValues(alpha: 0.28),
                blurRadius: 16,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 36.w,
                height: 36.w,
                padding: EdgeInsets.all(2.w),
                decoration: BoxDecoration(shape: BoxShape.circle, color: tone),
                child: ClipOval(
                  child: hasUrl
                      ? Image.network(
                          avatar,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => _roleGlyph(role),
                        )
                      : _roleGlyph(role),
                ),
              ),
              SizedBox(width: 8.w),
              Flexible(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: PawMapTheme.fontOn(
                        context,
                        size: 12.5.sp,
                        weight: FontWeight.w800,
                      ),
                    ),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _LiveDot(
                          color: tone,
                          breathing: state == PawFollowState.live,
                        ),
                        SizedBox(width: 4.w),
                        // 667 (ZOE) — « en directo · ahora mismo » coupé à
                        // 320 px : sur deux lignes propres quand il le faut.
                        Flexible(
                          child: PawFollowStatus667(
                            state: stateLabel,
                            ago: agoLabel,
                            style: PawMapTheme.font(
                              size: 10.5.sp,
                              weight: FontWeight.w700,
                              color: AppColors.accentOn(context, tone),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              SizedBox(width: 4.w),
              Icon(
                Icons.expand_less_rounded,
                size: 20.sp,
                color: AppColors.accentOn(context, tone),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _roleGlyph(String role) => ColoredBox(
    color: PawMapLegend.roleColor(role),
    child: Icon(PawMapLegend.roleIcon(role), color: Colors.white, size: 18.sp),
  );
}

/// Point (rond) qui respire quand c'est en direct.
class _LiveDot extends StatefulWidget {
  const _LiveDot({required this.color, required this.breathing});
  final Color color;
  final bool breathing;
  @override
  State<_LiveDot> createState() => _LiveDotState();
}

class _LiveDotState extends State<_LiveDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  );

  @override
  void initState() {
    super.initState();
    if (widget.breathing) _c.repeat(reverse: true);
  }

  @override
  void didUpdateWidget(covariant _LiveDot old) {
    super.didUpdateWidget(old);
    if (widget.breathing && !_c.isAnimating) _c.repeat(reverse: true);
    if (!widget.breathing && _c.isAnimating) _c.stop();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bool reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    return AnimatedBuilder(
      animation: _c,
      builder: (_, __) {
        final t = reduce ? 0.5 : _c.value;
        return Container(
          width: 7.w,
          height: 7.w,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: widget.color,
            boxShadow: widget.breathing
                ? [
                    BoxShadow(
                      color: widget.color.withValues(alpha: 0.35 + 0.35 * t),
                      blurRadius: 4 + 5 * t,
                      spreadRadius: 1 + 1.5 * t,
                    ),
                  ]
                : null,
          ),
        );
      },
    );
  }
}

/// Feuille du suivi : Reprendre / Recentrer · Arrêter de suivre · Itinéraire ·
/// Message. Sobre, à la couleur PawFollow, jamais criarde.
class PawMapFollowSheet extends StatelessWidget {
  const PawMapFollowSheet({
    super.key,
    required this.name,
    required this.avatar,
    required this.role,
    required this.state,
    required this.agoLabel,
    required this.onResume,
    required this.onStop,
    required this.onDirections,
    required this.onMessage,
  });

  final String name;
  final String avatar;
  final String role;
  final PawFollowState state;
  final String agoLabel;
  final VoidCallback onResume;
  final VoidCallback onStop;
  final VoidCallback? onDirections;
  final VoidCallback onMessage;

  @override
  Widget build(BuildContext context) {
    final Color tone = state == PawFollowState.lost
        ? const Color(0xFFE28800)
        : PawMapLegend.pawFollow;
    final String stateLabel = switch (state) {
      PawFollowState.live => 'pawmap_follow_pill_live'.tr,
      PawFollowState.lost => 'pawmap_follow_pill_lost'.tr,
      PawFollowState.paused => 'pawmap_follow_pill_paused'.tr,
    };
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 16.h),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _Avatar(
                url: avatar,
                ring: PawMapLegend.friend,
                icon: PawMapLegend.roleIcon(role),
                crown: false,
                online: state == PawFollowState.live,
              ),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      maxLines: 2,
                      style: PawMapTheme.fontOn(
                        context,
                        size: 17.sp,
                        weight: FontWeight.w800,
                      ),
                    ),
                    SizedBox(height: 3.h),
                    Row(
                      children: [
                        _LiveDot(
                          color: tone,
                          breathing: state == PawFollowState.live,
                        ),
                        SizedBox(width: 6.w),
                        Flexible(
                          child: Text(
                            '$stateLabel · $agoLabel',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: PawMapTheme.font(
                              size: 12.5.sp,
                              weight: FontWeight.w700,
                              color: AppColors.accentOn(context, tone),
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
          SizedBox(height: 10.h),
          Text(
            'pawmap_follow_sheet_hint'.trParams({'name': name}),
            style: PawMapTheme.fontOn(
              context,
              size: 12.sp,
              weight: FontWeight.w500,
              color: PawMapTheme.subOn(context),
              height: 1.35,
            ),
          ),
          SizedBox(height: 14.h),
          PawSignatureButton(
            key: const ValueKey<String>('follow_sheet_resume'),
            label: state == PawFollowState.paused
                ? 'pawmap_follow_resume'.tr
                : 'pawmap_follow_sheet_recenter'.trParams({'name': name}),
            icon: state == PawFollowState.paused
                ? Icons.play_arrow_rounded
                : Icons.my_location_rounded,
            color: PawMapLegend.pawFollow,
            onTap: onResume,
          ),
          SizedBox(height: 8.h),
          Row(
            children: [
              if (onDirections != null) ...[
                Expanded(
                  child: PawSignatureButton(
                    key: const ValueKey<String>('follow_sheet_directions'),
                    kind: PawButtonKind.secondary,
                    // 613 (Daniel, 06/10) — pendant un suivi, « Itinéraire »
                    // devient « Rejoindre john » : même action (itinéraire
                    // vers sa position actuelle, qui suit son direct).
                    label: pawJoinLabel613(name),
                    icon: Icons.directions_rounded,
                    color: PawMapLegend.walker,
                    onTap: onDirections,
                  ),
                ),
                SizedBox(width: 8.w),
              ],
              Expanded(
                child: PawSignatureButton(
                  key: const ValueKey<String>('follow_sheet_message'),
                  kind: PawButtonKind.secondary,
                  label: 'pawmap_member_message'.tr,
                  icon: Icons.chat_bubble_rounded,
                  color: PawMapLegend.sitter,
                  onTap: onMessage,
                ),
              ),
            ],
          ),
          SizedBox(height: 6.h),
          Center(
            child: PawSignatureButton(
              key: const ValueKey<String>('follow_sheet_stop'),
              kind: PawButtonKind.link,
              label: 'pawmap_follow_sheet_stop'.tr,
              icon: Icons.stop_circle_outlined,
              color: PawMapLegend.ink,
              expand: false,
              onTap: onStop,
            ),
          ),
        ],
      ),
    );
  }
}

// ── v584 (25/09, point 12) — PUCES D'ÉTAT dans la feuille ─────────────────
// Plus rien n'est posé sur les boutons du haut : « visible par tes amis
// seulement » et « en direct » vivent ici, sous le bouton principal.
class PawMapStatusChip extends StatelessWidget {
  const PawMapStatusChip({
    super.key,
    required this.label,
    required this.icon,
    required this.color,
    required this.onTap,
    this.breathing = false,
  });

  final String label;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;
  final bool breathing;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Container(
          constraints: BoxConstraints(minHeight: 30.h),
          padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 5.h),
          decoration: BoxDecoration(
            color: color.withValues(
              alpha: PawMapTheme.isDark(context) ? 0.22 : 0.10,
            ),
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: color.withValues(alpha: 0.45)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (breathing)
                _LiveDot(color: color, breathing: true)
              else
                Icon(
                  icon,
                  size: 14.sp,
                  color: AppColors.accentOn(context, color),
                ),
              SizedBox(width: 6.w),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: PawMapTheme.font(
                    size: 11.sp,
                    weight: FontWeight.w800,
                    color: AppColors.accentOn(context, color),
                  ),
                ),
              ),
              SizedBox(width: 2.w),
              Icon(
                Icons.chevron_right_rounded,
                size: 16.sp,
                color: AppColors.accentOn(context, color),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── v584 (25/09, point 15) — LISTE D'UN GROUPE (membres ou lieux) ──────────
// Quand les épingles restent superposées au zoom max, le carré de groupe
// ouvre cette feuille : photo / icône, nom, rôle ou type, « Voir ».
class PawMapClusterItem {
  const PawMapClusterItem({
    required this.id,
    required this.title,
    required this.subtitle,
    required this.color,
    this.avatar = '',
    this.icon,
    this.when = '',
    this.badge = '',
    this.subtitleLines = 1,
  });

  /// 663 (D3) — créneau de la demande, sur sa propre ligne (jamais coupé) ; '' = pas de ligne.
  final String when;

  /// 663 (D3) — état court sous la ligne (« Candidature envoyée ») ; '' = rien.
  final String badge;

  /// 663 (D3) — lignes permises au sous-titre (1 par défaut : groupes de membres ou de lieux).
  final int subtitleLines;
  final String id;
  final String title;
  final String subtitle;
  final Color color;
  final String avatar;
  final IconData? icon;
}

class PawMapClusterList extends StatelessWidget {
  const PawMapClusterList({
    super.key,
    required this.title,
    required this.items,
    required this.onOpen,
  });
  final String title;
  final List<PawMapClusterItem> items;
  final ValueChanged<PawMapClusterItem> onOpen;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.fromLTRB(18.w, 12.h, 18.w, 6.h),
          child: Text(
            title,
            style: PawMapTheme.fontOn(
              context,
              size: 16.sp,
              weight: FontWeight.w800,
            ),
          ),
        ),
        Flexible(
          child: ListView.separated(
            shrinkWrap: true,
            padding: EdgeInsets.fromLTRB(12.w, 4.h, 12.w, 12.h),
            itemCount: items.length,
            separatorBuilder: (_, __) => SizedBox(height: 6.h),
            itemBuilder: (ctx, i) {
              final it = items[i];
              final bool hasUrl = it.avatar.startsWith('http');
              return Semantics(
                button: true,
                label: it.title,
                child: InkWell(
                  key: ValueKey<String>('cluster_item_${it.id}'),
                  borderRadius: BorderRadius.circular(16.r),
                  onTap: () => onOpen(it),
                  child: Container(
                    padding: EdgeInsets.symmetric(
                      horizontal: 10.w,
                      vertical: 8.h,
                    ),
                    decoration: BoxDecoration(
                      color: it.color.withValues(
                        alpha: PawMapTheme.isDark(ctx) ? 0.16 : 0.07,
                      ),
                      borderRadius: BorderRadius.circular(16.r),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 40.w,
                          height: 40.w,
                          padding: EdgeInsets.all(2.w),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: it.color,
                          ),
                          child: ClipOval(
                            child: hasUrl
                                ? Image.network(
                                    it.avatar,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => Icon(
                                      it.icon ?? Icons.place_rounded,
                                      color: Colors.white,
                                      size: 20.sp,
                                    ),
                                  )
                                : Icon(
                                    it.icon ?? Icons.place_rounded,
                                    color: Colors.white,
                                    size: 20.sp,
                                  ),
                          ),
                        ),
                        SizedBox(width: 10.w),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                it.title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: PawMapTheme.fontOn(
                                  ctx,
                                  size: 14.sp,
                                  weight: FontWeight.w800,
                                ),
                              ),
                              // 663 (D3 du contrôle de ZOE) — le créneau sur SA ligne, entier (il passe à la
                              // ligne plutôt que d'être coupé « … · D… »).
                              if (it.when.isNotEmpty)
                                Padding(
                                  padding: EdgeInsets.only(top: 1.h),
                                  child: Text(
                                    it.when,
                                    key: ValueKey<String>('cluster_when_${it.id}'),
                                    style: PawMapTheme.fontOn(
                                      ctx,
                                      size: 12.5.sp,
                                      weight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              Text(
                                it.subtitle,
                                key: ValueKey<String>('cluster_sub_${it.id}'),
                                maxLines: it.subtitleLines < 1 ? 1 : it.subtitleLines,
                                overflow: TextOverflow.ellipsis,
                                style: PawMapTheme.fontOn(
                                  ctx,
                                  size: 11.5.sp,
                                  weight: FontWeight.w600,
                                  color: PawMapTheme.subOn(ctx),
                                ),
                              ),
                              // 663 (D3) — « Candidature envoyée » : la demande reste ouvrable, mais on le dit.
                              if (it.badge.isNotEmpty)
                                Padding(
                                  padding: EdgeInsets.only(top: 4.h),
                                  child: Row(
                                    key: ValueKey<String>('cluster_badge_${it.id}'),
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(Icons.check_circle_rounded,
                                          size: 14.sp, color: AppColors.accentOn(ctx, it.color)),
                                      SizedBox(width: 4.w),
                                      Flexible(
                                        child: Text(
                                          it.badge,
                                          style: PawMapTheme.font(
                                            size: 11.5.sp,
                                            weight: FontWeight.w800,
                                            color: AppColors.accentOn(ctx, it.color),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                            ],
                          ),
                        ),
                        SizedBox(width: 8.w),
                        Text(
                          'pawmap_cluster_open'.tr,
                          style: PawMapTheme.font(
                            size: 12.sp,
                            weight: FontWeight.w800,
                            color: AppColors.accentOn(ctx, it.color),
                          ),
                        ),
                        Icon(
                          Icons.chevron_right_rounded,
                          size: 18.sp,
                          color: AppColors.accentOn(ctx, it.color),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

// ── v584 (25/09, point 8) — TARIFS sur la fiche courte ─────────────────────
/// Une ligne de tarif (« Prix / jour · 35 € ») déjà formatée par l'écran.
class PawMapRateLine {
  const PawMapRateLine({required this.label, required this.value});
  final String label;
  final String value;
}

class PawMapRatesBlock extends StatelessWidget {
  const PawMapRatesBlock({super.key, required this.rates, required this.color});
  final List<PawMapRateLine> rates;
  final Color color;

  @override
  Widget build(BuildContext context) {
    if (rates.isEmpty) return const SizedBox.shrink();
    return Container(
      key: const ValueKey<String>('member_rates'),
      padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 8.h),
      decoration: BoxDecoration(
        // 670 (ZOE) — teinte OPAQUE : du bleu à 7 % sur la crème donnait un gris (#F0EFF0).
        color: PawMapTheme.isDark(context) ? color.withValues(alpha: 0.16) : D667.of(color).tint,
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: color.withValues(alpha: 0.25)),
      ),
      child: Column(
        children: [
          for (final r in rates)
            Padding(
              padding: EdgeInsets.symmetric(vertical: 3.h),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      r.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: PawMapTheme.fontOn(
                        context,
                        size: 12.5.sp,
                        weight: FontWeight.w600,
                      ),
                    ),
                  ),
                  Text(
                    r.value,
                    style: PawMapTheme.font(
                      size: 13.5.sp,
                      weight: FontWeight.w800,
                      color: AppColors.accentOn(context, color),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// 613 — « Rejoindre john » (prénom seul ; « Rejoindre » sans nom connu).
String pawJoinLabel613(String fullName) {
  final first = fullName.trim().split(RegExp(r'\s+')).first;
  return first.isEmpty
      ? 'pm613_join_plain'.tr
      : 'pm613_join'.trParams({'name': first});
}

/// 613 — « Rejoindre john · 350 m · 4 min à pied » (morceaux vides omis).
String pawJoinLine613({
  required String name,
  String dist = '',
  String dur = '',
}) {
  final d = pawKeepNumberWithUnit613(dist), t = pawKeepNumberWithUnit613(dur);
  final parts = <String>[
    pawJoinLabel613(name),
    if (d.isNotEmpty) d,
    if (t.isNotEmpty) t,
  ];
  return parts.join(' · ');
}

/// 613 (BOB : « 4 » en fin de ligne, « min à pied » à la suivante) — toute
/// espace qui TOUCHE un chiffre devient insécable (U+00A0) : « 355 m »,
/// « 4 min », « 1 h 05 min », « 1 Std. 5 Min. », « 도보 4분 » ne se coupent
/// jamais ; « min à pied » peut, lui, passer à la ligne.
String pawKeepNumberWithUnit613(String s) => s
    .replaceAllMapped(RegExp(r'(\d)[ \t]+'), (m) => '${m[1]}\u00A0')
    .replaceAllMapped(RegExp(r'[ \t]+(\d)'), (m) => '\u00A0${m[1]}');

/// 667 (ZOE) — état de la pilule de suivi : « en direct · 12 s » sur UNE ligne
/// quand ça tient, sinon « en direct » puis « 12 s » sur deux lignes (jamais
/// un « · » en bout de ligne, jamais un mot coupé net).
class PawFollowStatus667 extends StatelessWidget {
  const PawFollowStatus667({
    super.key,
    required this.state,
    required this.ago,
    required this.style,
  });

  final String state;
  final String ago;
  final TextStyle style;

  @override
  Widget build(BuildContext context) {
    final String a = ago.trim();
    final String one = a.isEmpty ? state : '$state · $a';
    Text line(String t, String key) => Text(t,
        key: ValueKey<String>(key),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: style);
    if (a.isEmpty) return line(one, 'pawmap_follow_status');
    return LayoutBuilder(builder: (BuildContext c, BoxConstraints box) {
      bool fits = true;
      if (box.maxWidth.isFinite) {
        final TextPainter tp = TextPainter(
          // Même fusion que le `Text` affiché (style par défaut du thème).
          text: TextSpan(text: one, style: DefaultTextStyle.of(c).style.merge(style)),
          maxLines: 1,
          textDirection: Directionality.of(c),
          textScaler: MediaQuery.textScalerOf(c),
        )..layout(maxWidth: box.maxWidth);
        fits = !tp.didExceedMaxLines;
        tp.dispose();
      }
      if (fits) return line(one, 'pawmap_follow_status');
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          line(state, 'pawmap_follow_status'),
          line(a, 'pawmap_follow_status_ago'),
        ],
      );
    });
  }
}

/// 667 (ZOE, vu par PAM : la pilule de l'ami suivi touchait le rond
/// « Balade » en espagnol) — bords gauche / droit (distances aux bords de
/// l'écran) de la zone où la pilule se centre : entre les barres ([baseLeft],
/// [baseRight]) et jamais à moins de [gap] d'un bouton posé à sa hauteur
/// ([obstacles], rectangles en coordonnées écran : ronds « Balade » avec leurs
/// décorations). Pure.
({double left, double right}) pawFollowPillSides667({
  required double screenWidth,
  required double baseLeft,
  required double baseRight,
  List<Rect> obstacles = const <Rect>[],
  double gap = 8,
}) {
  double left = baseLeft, right = baseRight;
  for (final Rect r in obstacles) {
    if (r.width <= 0) continue;
    if (r.center.dx < screenWidth / 2) {
      if (r.right + gap > left) left = r.right + gap;
    } else {
      if (screenWidth - r.left + gap > right) right = screenWidth - r.left + gap;
    }
  }
  return (left: left, right: right);
}

/// 667 (ZOE) — place de la pilule de suivi. À sa hauteur habituelle (juste
/// au-dessus du menu), entre les ronds « Balade » ([walks], cadres complets)
/// quand il y reste au moins [minWidth] ; sinon (écran étroit, un rond de
/// chaque côté) elle monte au-dessus des ronds ([walksTop] = distance du bas
/// de l'écran au haut de leur cadre), entre les barres ([bars]). [gap] d'air
/// partout. Renvoie les distances aux bords gauche / droit et au bas. Pure.
({double left, double right, double bottom}) pawFollowPillPlace667({
  required double screenWidth,
  required double baseLeft,
  required double baseRight,
  required double bottom,
  List<Rect> walks = const <Rect>[],
  double walksTop = 0,
  List<Rect> bars = const <Rect>[],
  double minWidth = 220,
  double gap = 8,
}) {
  final at = pawFollowPillSides667(
      screenWidth: screenWidth, baseLeft: baseLeft, baseRight: baseRight,
      obstacles: walks, gap: gap);
  if (walks.isEmpty || screenWidth - at.left - at.right >= minWidth) {
    return (left: at.left, right: at.right, bottom: bottom);
  }
  final up = pawFollowPillSides667(
      screenWidth: screenWidth, baseLeft: baseLeft, baseRight: baseRight,
      obstacles: bars, gap: gap);
  final double b = walksTop + gap > bottom ? walksTop + gap : bottom;
  return (left: up.left, right: up.right, bottom: b);
}
