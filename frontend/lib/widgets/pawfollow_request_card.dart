// v23.1.176 — Daniel : "demande suivre votre animale ds le chat ya pas".
// v23.1.188 — Daniel : "aplique sa dans le chat" (mockup SUIVI EN DIRECT).
//
// Widget partagé pour la carte chat de type 'pawfollow_request' (utilisé
// dans individual_chat_screen côté owner ET sitter_individual_chat_screen
// côté walker/sitter).
//
// Design v188 (mockup Daniel) :
//   - En-tête : icône paw orange + titre + statut pill (En attente /
//     Accepté / Refusé)
//   - Description courte (qui propose à qui)
//   - 3 bullets avec checkmarks oranges (transparence, contrôle, off à
//     tout moment) — visibles uniquement pour le responder pour rassurer.
//   - 2 boutons côte à côte si responder + pending :
//       * gros bouton orange "Accepter" (avec ombre, icône check)
//       * outlined "Plus tard" / "Refuser"
//   - Footer "Transparence & confiance" (bandeau orange clair) qui apparait
//     quand status='accepted' pour rappeler la sécurité.

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/de_nom667.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_widgets.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:intl/intl.dart';

class PawfollowRequestCard extends StatelessWidget {
  const PawfollowRequestCard({
    super.key,
    required this.messageId,
    required this.requesterRole,
    required this.responderRole,
    required this.status,
    required this.myRole,
    required this.onAccept,
    required this.onRefuse,
    // v23.1 part 200 — snapshot booking pour le redesign mockup Daniel
    // (carte pet + dates orange + section GPS).
    this.petName,
    this.petPhoto,
    this.startAt,
    this.endAt,
    this.lastLat,
    this.lastLng,
    this.serviceType,
    // v23.1 part 206 — Daniel : "qd la demande accepte japuis sur le
    // bouton ds le chat et sa menvoi sur le map sur la geoloc du
    // walker/sitter". Callback déclenché par le bouton "Voir sur la
    // carte" affiché sur la carte quand status=='accepted' et que je
    // suis du côté receveur de la position (typiquement owner).
    this.onOpenMap,
    // v566 — état « envoi de la réponse » (boutons figés + roue) et
    // expiration de la demande.
    this.busy = false,
    this.expiresAt,
    // v599 — LA PERSONNE, PAS LE RÔLE (Daniel, 29/09 : demande du frère,
    // propriétaire, impossible à accepter). `isMine` = ce message est de moi.
    // Entre deux propriétaires amis, comparer les rôles faisait croire aux
    // deux qu'ils étaient l'expéditeur : « Demande envoyée · En attente »
    // des deux côtés, aucun bouton. Null = ancien calcul par rôle (tests).
    this.isMine,
    // v602 — MON direct, vu depuis la carte du chat : si c'est moi qui
    // partage (demande acceptée), l'état réel du partage (le même que le
    // bouton Balade de la PawMap) et de quoi le relancer d'un appui.
    this.iShare = false,
    this.liveNow = false,
    this.onStartLive,
    // v603 (ZOE) — direct de l'AUTRE personne (c'est elle qui partage) tel
    // que la PawMap le reçoit ; null = inconnu (rien ne m'arrive).
    this.peerLiveNow,
    // v604 (ZOE) — « Arrêter de suivre » (je suis l'autre : ne termine QUE ce
    // sens) / « Arrêter mon direct » (ma position part : coupe ma diffusion,
    // jamais mon suivi de l'autre).
    this.onStop,
    this.peerFirst671 = '',
  });

  /// 671 — prénom de l'autre personne, pour la phrase reçue (« Paul veut partager sa position avec toi »).
  final String peerFirst671;

  final VoidCallback? onStop;
  final bool? isMine;
  final bool iShare;
  final bool liveNow;
  final bool? peerLiveNow;
  final VoidCallback? onStartLive;

  final String messageId;
  final String requesterRole; // 'owner' | 'sitter' | 'walker'
  final String responderRole; // 'owner' | 'sitter' | 'walker'
  final String status; // 'pending' | 'accepted' | 'refused' | 'expired' | 'ended'
  final String myRole; // current user role
  final VoidCallback onAccept;
  final VoidCallback onRefuse;
  // v23.1 part 200 — données snapshot
  final String? petName;
  final String? petPhoto;
  final DateTime? startAt;
  final DateTime? endAt;
  final double? lastLat;
  final double? lastLng;
  final String? serviceType;
  // v23.1 part 206 — callback "Voir sur la carte" (cf. note plus haut)
  final VoidCallback? onOpenMap;
  // v566
  final bool busy;
  final DateTime? expiresAt;

  static const _green = Color(0xFF078A3C);

  static const _orangeBrand = Color(0xFFE53715);

  @override
  Widget build(BuildContext context) {
    final bool isRequester = isMine ?? (requesterRole == myRole);
    final bool isResponder =
        isMine != null ? !isMine! : (responderRole == myRole);

    // v23.1 part 240 — Daniel : "cotter sitter et walker quand jenvoi
    // partager ma position il devrai avoir un message partage de position
    // en attente que je sache". Quand un sitter/walker est requester ET
    // que la demande est encore pending, on affiche un header dedie
    // "Partage de position en attente" pour qu'il sache que sa demande
    // est partie et attend l'acceptation owner.
    String headerText;
    if (isRequester) {
      if ((requesterRole == 'sitter' || requesterRole == 'walker') &&
          status == 'pending') {
        headerText = 'pawfollow_share_position_pending'.tr;
      } else {
        headerText = 'pawfollow_request_sent_header'.tr;
      }
    } else if (isResponder) {
      headerText = requesterRole == 'owner'
          ? 'pawfollow_request_owner_wants_to_follow'.tr
          : (peerFirst671.trim().isEmpty ? 'pawfollow_request_provider_wants_to_share'.tr : 'c671_wants_share'.tr.nom667('{name}', peerFirst671.trim()));
    } else {
      headerText = 'pawfollow_request_generic'.tr;
    }

    // v566 — une demande restée sans réponse après `expiresAt` est EXPIRÉE :
    // état clair, plus de boutons (le serveur refuserait de toute façon).
    // v604 (ZOE) — 'ended' : le serveur a terminé ce sens (direct arrêté par
    // le partageur, fin de durée, ou « Arrêter de suivre »).
    final bool ended = status == 'ended' ||
        (status == 'accepted' &&
            endAt != null &&
            endAt!.isBefore(DateTime.now()));
    final bool expired = status == 'expired' ||
        (status == 'pending' &&
            expiresAt != null &&
            expiresAt!.isBefore(DateTime.now()));
    final bool canRespond = status == 'pending' && isResponder && !expired;
    final bool trackingActive = status == 'accepted' && !ended;
    // v603 (ZOE) — Daniel : « En direct · voir la carte » restait affiché
    // après l'arrêt du direct. Le point vert et « Suivi actif » ne suivent
    // plus la seule demande acceptée mais le partage RÉEL : le mien si c'est
    // ma position, sinon celui de l'autre.
    final bool reallyLive =
        trackingActive && (iShare ? liveNow : peerLiveNow == true);

    String statusBadge;
    Color statusColor;
    IconData statusIcon;
    if (expired) {
      statusBadge = 'cs_pf_status_expired'.tr;
      statusColor = D667.soft(context); // 667 — brun discret (jamais gris)
      statusIcon = Icons.timer_off_rounded;
    } else if (ended) {
      statusBadge = 'cs_pf_status_ended'.tr;
      statusColor = D667.soft(context); // 667 — brun discret (jamais gris)
      statusIcon = Icons.flag_rounded;
    } else if (status == 'accepted') {
      statusBadge = 'pawfollow_status_accepted'.tr;
      statusColor = const Color(0xFF078A3C);
      statusIcon = Icons.check_circle_rounded;
    } else if (status == 'refused') {
      statusBadge = 'pawfollow_status_refused'.tr;
      statusColor = AppColors.errorColor;
      statusIcon = Icons.cancel_rounded;
    } else {
      statusBadge = 'pawfollow_status_pending'.tr;
      statusColor = const Color(0xFFF09300);
      statusIcon = Icons.schedule_rounded;
    }

    return Padding(
      padding: EdgeInsets.symmetric(vertical: 8.h, horizontal: 14.w),
      child: Container(
        decoration: BoxDecoration(
          // v23.1.276 — Daniel : "en dark mode la police se lit mal" sur les
          // cartes partage de position. Fond adaptatif : le texte textPrimary
          // (blanc en dark) était invisible sur fond blanc hardcodé.
          // 667 — carte crème des maquettes : coins 22, sans contour, ombre
          // douce teintée.
          color: D667.card(context),
          borderRadius: BorderRadius.circular(D667.rTile - 6),
          boxShadow: D667.cardShadow(context, _orangeBrand),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // ── Header : icone paw + titre + badge statut ─────────────
            Padding(
              padding: EdgeInsets.fromLTRB(14.w, 14.h, 14.w, 10.h),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Container(
                    width: 38.w,
                    height: 38.w,
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [_orangeBrand, Color(0xFFFE8845)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(
                          color: _orangeBrand.withValues(alpha: 0.40),
                          blurRadius: 10,
                          offset: const Offset(0, 3),
                        ),
                      ],
                    ),
                    child: Icon(Icons.pets_rounded,
                        color: Colors.white, size: 20.sp),
                  ),
                  SizedBox(width: 10.w),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        OneLine657(child: InterText(
                          text: 'pawfollow_card_title'.tr,
                          fontSize: 14.sp,
                          fontWeight: FontWeight.w800,
                          color: AppColors.textPrimary(context),
                          maxLines: 1,
                        )),
                        SizedBox(height: 2.h),
                        InterText(
                          text: headerText,
                          fontSize: 11.sp,
                          color: D667.soft(context),
                          maxLines: 4, // 671 — jamais coupée
                        ),
                      ],
                    ),
                  ),
                  // Pill statut.
                  Container(
                    padding: EdgeInsets.symmetric(
                        horizontal: 8.w, vertical: 4.h),
                    decoration: BoxDecoration(
                      color: AppColors.softTint(statusColor, 0.12),
                      borderRadius: BorderRadius.circular(20.r),
                      border: Border.all(
                        color: statusColor.withValues(alpha: 0.40),
                        width: 1,
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(statusIcon, color: statusColor, size: 11.sp),
                        SizedBox(width: 3.w),
                        InterText(
                          text: statusBadge,
                          fontSize: 9.sp,
                          fontWeight: FontWeight.w800,
                          color: statusColor,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            // ── v23.1 part 200 — Pet card (mockup top) ─────────────────
            // Affichée si on a au moins le nom de l'animal. Tape du chat
            // typique : avatar circulaire + nom + service ("Walk" /
            // "Sitting" / etc.).
            if ((petName ?? '').isNotEmpty) ...[
              Divider(
                  height: 1,
                  thickness: 0.6,
                  // Audit mode sombre — filet clair en dur = trait lumineux
                  // sur la carte sombre.
                  color: Theme.of(context).brightness == Brightness.dark
                      ? AppColors.dividerDarkForRole()
                      : AppColors.softForRole()),
              Padding(
                padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 12.h),
                child: Row(
                  children: [
                    Container(
                      width: 44.w,
                      height: 44.w,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: AppColors.softTint(_orangeBrand, 0.12),
                        border: Border.all(color: _orangeBrand, width: 1.5),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: (petPhoto ?? '').startsWith('http')
                          ? CachedNetworkImage(
                              imageUrl: petPhoto!,
                              memCacheWidth: 200, // v235.5.
                              fit: BoxFit.cover,
                              errorWidget: (_, __, ___) => Icon(
                                Icons.pets_rounded,
                                size: 22.sp,
                                color: _orangeBrand,
                              ),
                            )
                          : Icon(Icons.pets_rounded,
                              size: 22.sp, color: _orangeBrand),
                    ),
                    SizedBox(width: 12.w),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          InterText(
                            text: petName!,
                            fontSize: 14.sp,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimary(context),
                          ),
                          if ((serviceType ?? '').isNotEmpty) ...[
                            SizedBox(height: 2.h),
                            InterText(
                              text: _serviceLabel(serviceType!),
                              fontSize: 11.sp,
                              color: D667.soft(context),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],

            // ── v23.1 part 200 — Dates orange (mockup) ─────────────────
            if (startAt != null || endAt != null) ...[
              Padding(
                padding: EdgeInsets.fromLTRB(14.w, 0, 14.w, 10.h),
                child: Container(
                  padding: EdgeInsets.symmetric(
                      horizontal: 12.w, vertical: 10.h),
                  decoration: BoxDecoration(
                    color: AppColors.softTint(_orangeBrand, 0.10),
                    borderRadius: BorderRadius.circular(12.r),
                    border: Border.all(
                      color: _orangeBrand.withValues(alpha: 0.25),
                      width: 1,
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.calendar_today_rounded,
                          color: _orangeBrand, size: 16.sp),
                      SizedBox(width: 10.w),
                      Expanded(
                        child: InterText(
                          text: _formatDateRange(),
                          fontSize: 12.sp,
                          fontWeight: FontWeight.w700,
                          color: _orangeBrand,
                          maxLines: 2,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],

            // ── v23.1 part 200 — Section GPS (mockup) ──────────────────
            if (lastLat != null && lastLng != null) ...[
              Padding(
                padding: EdgeInsets.fromLTRB(14.w, 0, 14.w, 12.h),
                child: Container(
                  padding: EdgeInsets.all(12.w),
                  decoration: BoxDecoration(
                    // v23.1.276 — gris clair fixe → teinte adaptative (le titre
                    // GPS textPrimary blanc était invisible sur gris clair en dark).
                    color: AppColors.softTint(_orangeBrand, 0.08),
                    borderRadius: BorderRadius.circular(12.r),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 36.w,
                        height: 36.w,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: AppColors.softTint(_orangeBrand, 0.12),
                        ),
                        child: Icon(Icons.gps_fixed_rounded,
                            color: _orangeBrand, size: 18.sp),
                      ),
                      SizedBox(width: 10.w),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            InterText(
                              text: 'pawfollow_gps_section_title'.tr,
                              fontSize: 11.sp,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textPrimary(context),
                            ),
                            SizedBox(height: 2.h),
                            InterText(
                              text: 'pawfollow_gps_section_subtitle'.tr,
                              fontSize: 10.sp,
                              color: D667.soft(context),
                              maxLines: 2,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],

            // ── Bullets de rassurance (mockup : 3 cases avec check) ───
            if (canRespond) ...[
              Divider(
                  height: 1,
                  thickness: 0.6,
                  // Audit mode sombre — filet clair en dur = trait lumineux
                  // sur la carte sombre.
                  color: Theme.of(context).brightness == Brightness.dark
                      ? AppColors.dividerDarkForRole()
                      : AppColors.softForRole()),
              Padding(
                padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 10.h),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // 671 — celui qui lit est le propriétaire : on lui parle à lui.
                    _bullet(context, (myRole == 'owner' && requesterRole != 'owner' ? 'c671_see_pet' : 'pawfollow_bullet_transparency').tr),
                    SizedBox(height: 6.h),
                    _bullet(context, 'pawfollow_bullet_control'.tr),
                    SizedBox(height: 6.h),
                    _bullet(context, 'pawfollow_bullet_anytime_off'.tr),
                  ],
                ),
              ),
            ],

            // ── Actions Accepter / Plus tard (mockup) ─────────────────
            if (canRespond) ...[
              Padding(
                padding: EdgeInsets.fromLTRB(14.w, 4.h, 14.w, 12.h),
                child: Column(
                  children: [
                    // Bouton plein orange "Accepter" (style mockup, pleine
                    // largeur, gradient + ombre).
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        icon: busy
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2.2,
                                  valueColor: AlwaysStoppedAnimation<Color>(
                                      Colors.white),
                                ),
                              )
                            : const Icon(Icons.check_circle_rounded,
                                color: Colors.white),
                        label: Padding(
                          padding: EdgeInsets.symmetric(vertical: 2.h),
                          child: InterText(
                            text: 'pawfollow_accept'.tr,
                            fontSize: 14.sp,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                          ),
                        ),
                        // v566 — Accepter = VERT, Refuser = gris (états clairs).
                        style: ElevatedButton.styleFrom(
                          backgroundColor: _green,
                          disabledBackgroundColor:
                              _green.withValues(alpha: 0.6),
                          foregroundColor: Colors.white,
                          padding: EdgeInsets.symmetric(vertical: 12.h),
                          elevation: 3,
                          shadowColor: _green.withValues(alpha: 0.45),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14.r),
                          ),
                        ),
                        onPressed: busy ? null : onAccept,
                      ),
                    ),
                    SizedBox(height: 8.h),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton(
                        style: OutlinedButton.styleFrom(
                          padding: EdgeInsets.symmetric(vertical: 12.h),
                          backgroundColor:
                              AppColors.greyColor.withValues(alpha: 0.10),
                          side: BorderSide(
                            color: AppColors.greyColor.withValues(alpha: 0.45),
                            width: 1.2,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14.r),
                          ),
                        ),
                        onPressed: busy ? null : onRefuse,
                        child: InterText(
                          text: 'cs_pf_refuse'.tr,
                          fontSize: 13.sp,
                          fontWeight: FontWeight.w700,
                          color: D667.soft(context),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],

            // v23.1 part 206 — CTA "Voir sur la carte" quand accepted.
            // Daniel : "qd la demande accepte japuis sur le bouton ds le
            // chat et sa menvoi sur la geoloc du walker/sitter sur mon
            // animal". Le bouton n'apparait que si l'écran parent a passé
            // un callback onOpenMap (typiquement le owner side qui sait
            // récupérer bookingId via metadata et naviguer vers
            // LiveWalkMapScreen).
            // v566 — « Suivi actif → Ouvrir la carte » : pilule violette
            // PawFollow avec point vert animé tant que le suivi est en cours.
            if (status == 'accepted' && onOpenMap != null) ...[
              Padding(
                padding: EdgeInsets.fromLTRB(14.w, 6.h, 14.w, 6.h),
                child: PawFollowPrimaryButton(
                  key: ValueKey<String>(
                      reallyLive ? 'pawfollow_open_map_live' : 'pawfollow_open_map'),
                  label: reallyLive
                      ? 'cs_pf_active_open_map'.tr
                      : 'pawfollow_open_map'.tr,
                  icon: Icons.map_rounded,
                  live: reallyLive,
                  onTap: onOpenMap,
                ),
              ),
            ],

            // v602 — c'est MA position qui est suivie : l'état réel de mon
            // direct (même vérité que la PawMap et la Balade).
            if (trackingActive && iShare) ...[
              Padding(
                padding: EdgeInsets.fromLTRB(14.w, 6.h, 14.w, 2.h),
                child: liveNow
                    ? Container(
                        key: const ValueKey<String>('pawfollow_my_live_on'),
                        padding: EdgeInsets.symmetric(
                            horizontal: 12.w, vertical: 10.h),
                        decoration: BoxDecoration(
                          color: AppColors.softTint(_green, 0.12),
                          borderRadius: BorderRadius.circular(14.r),
                          border: Border.all(
                              color: _green.withValues(alpha: 0.55),
                              width: 1.2),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 10,
                              height: 10,
                              decoration: BoxDecoration(
                                color: _green,
                                shape: BoxShape.circle,
                                border:
                                    Border.all(color: Colors.white, width: 1.5),
                              ),
                            ),
                            SizedBox(width: 8.w),
                            Expanded(
                              child: InterText(
                                text: 'pawmap602_card_live'.tr,
                                fontSize: 12.5.sp,
                                fontWeight: FontWeight.w800,
                                color: const Color(0xFF066B32),
                                maxLines: 2,
                              ),
                            ),
                          ],
                        ),
                      )
                    // Bouton du kit (norme boutons), vert du direct.
                    : KeyedSubtree(
                        key: const ValueKey<String>('pawfollow_my_live_start'),
                        child: PawButton(
                          label: 'pawmap602_card_start'.tr,
                          icon: Icons.my_location_rounded,
                          color: _green,
                          onTap: onStartLive,
                        ),
                      ),
              ),
            ],

            // v604 (ZOE) — suiveur : arrêter CE sens seulement (l'autre sens
            // d'un suivi mutuel n'est pas touché) ; partageur en direct :
            // arrêter mon direct.
            if (trackingActive && onStop != null && (!iShare || liveNow)) ...[
              Padding(
                padding: EdgeInsets.fromLTRB(14.w, 8.h, 14.w, 2.h),
                // Bouton du kit (norme boutons), secondaire : l'arrêt ne doit
                // pas voler la vedette au bouton « Ouvrir la carte ».
                child: KeyedSubtree(
                  key: ValueKey<String>(iShare
                      ? 'pawfollow_stop_my_live'
                      : 'pawfollow_stop_following'),
                  child: PawButton(
                    label: iShare
                        ? 'chat604_stop_my_live'.tr
                        : 'chat604_stop_following'.tr,
                    icon: iShare
                        ? Icons.location_disabled_rounded
                        : Icons.visibility_off_rounded,
                    kind: PawButtonKind.secondary,
                    compact: true,
                    color: kPawFollowPurple,
                    enabled: !busy,
                    onTap: onStop,
                  ),
                ),
              ),
            ],

            // ── Footer transparence (apparait quand accepted) ─────────
            if (status == 'accepted') ...[
              Container(
                margin: EdgeInsets.all(10.w),
                padding: EdgeInsets.all(10.w),
                decoration: BoxDecoration(
                  color: AppColors.softTint(_orangeBrand, 0.10),
                  borderRadius: BorderRadius.circular(12.r),
                ),
                child: Row(
                  children: [
                    Icon(Icons.shield_rounded,
                        color: _orangeBrand, size: 18.sp),
                    SizedBox(width: 8.w),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          InterText(
                            text: 'pawfollow_trust_title'.tr,
                            fontSize: 11.sp,
                            fontWeight: FontWeight.w800,
                            color: _orangeBrand,
                          ),
                          SizedBox(height: 2.h),
                          InterText(
                            text: 'pawfollow_trust_msg'.tr,
                            fontSize: 10.sp,
                            color: D667.soft(context),
                            maxLines: 2,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ] else
              SizedBox(height: canRespond ? 0 : 12.h),
          ],
        ),
      ),
    );
  }

  // v23.1 part 200 — i18n service label depuis le snapshot backend
  String _serviceLabel(String type) {
    switch (type.toLowerCase()) {
      case 'walk':
      case 'walking':
        return 'pawfollow_service_walk'.tr;
      case 'sit':
      case 'sitting':
        return 'pawfollow_service_sitting'.tr;
      default:
        return type;
    }
  }

  // v23.1 part 200 — formate startAt → endAt en localisant. Fallback
  // intelligent : si juste startAt, on n'affiche que la date de début.
  String _formatDateRange() {
    final locale = Get.locale?.languageCode ?? 'fr';
    // 657 — l'heure passe par TimePhrase656 (« 28 déc. · 14 h »).
    final day = DateFormat('d MMM', locale);
    String one(DateTime d) => '${day.format(d)} · ${TimePhrase656.ofDate(d, locale)}';
    if (startAt != null && endAt != null) {
      return '${one(startAt!)}  →  ${one(endAt!)}';
    }
    if (startAt != null) return one(startAt!);
    if (endAt != null) return one(endAt!);
    return '';
  }

  Widget _bullet(BuildContext context, String text) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.only(top: 1.h),
          child: Icon(Icons.check_rounded, color: _orangeBrand, size: 14.sp),
        ),
        SizedBox(width: 8.w),
        Expanded(
          child: InterText(
            text: text,
            fontSize: 11.sp,
            color: D667.soft(context),
            maxLines: 3,
          ),
        ),
      ],
    );
  }
}
