// v573 — FICHE GARDIEN vue par un propriétaire (depuis une annonce, l'accueil,
// la PawMap, une notification ou la liste d'amis).
//
// Daniel, capture à l'appui : « c'est la vieille page, le design d'avant, pas
// possible ». Refonte de RENDU uniquement — contrôleur, appels réseau,
// navigation et conditions d'affichage sont strictement identiques.
//
// Ce qui change :
//   · plus AUCUNE image de couverture en pleine largeur : le visuel marketing
//     qui servait de repli quand le gardien n'a pas de photo a disparu, l'en-tête
//     est un bandeau dégradé bleu gardien + un avatar cerclé de blanc (initiale
//     si pas de photo) ;
//   · la carte « Détails de la réservation » ne s'affiche PLUS quand il n'y a
//     pas de réservation liée (avant : une ligne vide, puis « Statut actuel :
//     DISPONIBLE » ET « Statut de la demande : Disponible » — deux pastilles de
//     styles différents pour la même information). Une seule pastille de statut
//     est visible à la fois : la disponibilité dans l'en-tête sans réservation,
//     la pastille `BookingStatusChip` dans la carte avec réservation ;
//   · toutes les sections sont des cartes (coins 20) avec une icône Material
//     ronde teintée ; les sections vides affichent une ligne discrète DANS la
//     carte au lieu de trois gros blocs de vide ;
//   · « Démarrer le chat » devient l'action principale d'une barre collante en
//     bas (dégagement `appBottomInset`, barre Samsung) au lieu d'un gros bouton
//     au milieu de la page ; partage et signalement restent en haut à droite,
//     en boutons ronds translucides sur le bandeau.
import 'dart:async';
import 'package:hopetsit/utils/ask_provider671.dart';
import 'package:hopetsit/utils/dates620.dart' show TargetProvider620;
import 'package:hopetsit/views/service_provider/widgets/profile_kit670.dart';
import 'package:hopetsit/views/profile/widgets/profile_about_fields.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';
import 'package:hopetsit/widgets/video655_owner.dart';

import 'package:hopetsit/utils/unique_labels656.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/sitter_detail_controller.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:hopetsit/views/service_provider/send_request_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/provider_action_bar.dart';
import 'package:hopetsit/views/service_provider/widgets/cand_profile_bar655.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C
import 'package:hopetsit/services/self_profiles_service.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/service_type_translator.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/service_provider/widgets/public_profile_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/report_dialog.dart';
import 'package:share_plus/share_plus.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/utils/owner_fee655.dart';

class Review {
  final String reviewerName;
  final String reviewerImage;
  final double rating;
  final String reviewText;

  Review({
    required this.reviewerName,
    required this.reviewerImage,
    required this.rating,
    required this.reviewText,
  });
}

class ServiceProviderDetailScreen extends StatelessWidget {
  final String sitterId;
  final String status;
  final BookingModel? booking;

  static const Set<String> _states671 = <String>{
    'pending', 'accepted', 'agreed', 'rejected', 'paid', 'payment_pending', 'payment_failed', 'failed', 'in_progress', 'started',
    'completed', 'cancelled', 'canceled', 'refunded', 'disputed',
  };

  /// Une réservation ou une candidature est-elle liée à cette fiche ? Pure, testée.
  static bool hasBooking671(String status, BookingModel? booking) => booking != null || _states671.contains(status.trim().toLowerCase());

  const ServiceProviderDetailScreen({
    super.key,
    required this.sitterId,
    required this.status,
    this.booking,
  });

  @override
  Widget build(BuildContext context) {
    final controller = Get.put(SitterDetailController(sitterId: sitterId));
    // v586 (point 8) — ids de mes profils (reconnaître ma propre fiche).
    SelfProfiles.refresh();

    return _ServiceProviderDetailContent(
      controller: controller,
      sitterId: sitterId,
      status: status,
      booking: booking,
    );
  }
}

class _ServiceProviderDetailContent extends StatelessWidget {
  final SitterDetailController controller;
  final String sitterId;
  final String status;
  final BookingModel? booking;

  const _ServiceProviderDetailContent({
    required this.controller,
    required this.sitterId,
    required this.status,
    this.booking,
  });

  static const PublicProfilePalette _palette = kSitterProfilePalette;

  /// Condition INCHANGÉE : une réservation / candidature est liée dès que le
  /// statut n'est pas un simple état de présence du gardien.
  bool get _hasBooking {
    // 655 — depuis un candidat, pas de carte « Détails de la réservation » :
    // la feuille porte déjà le prix et les dates, la barre « Choisir ».
    if (CandProfileCtx655.forProvider(sitterId) != null) return false;
    // 671 (ZOE) — l'accueil passe « Disponible », traduit : la carte s'affichait sans réservation. On ne reconnaît que les vrais
    // états d'une candidature ou d'une réservation.
    return ServiceProviderDetailScreen.hasBooking671(status, booking);
  }

  @override
  Widget build(BuildContext context) => Obx(() {
        final SitterModel? sitter = controller.sitter.value;
        return controller.isLoading.value || sitter == null
            ? _waiting(context)
            : Scaffold(backgroundColor: AppColors.scaffold(context), body: _content(context, sitter)); // 670
      });

  Widget _content(BuildContext context, SitterModel sitter) {
    final CandProfileCtx655? cand = CandProfileCtx655.forProvider(sitterId) ?? CandProfileCtx655.forProvider(sitter.id);
    final String first = sitter.name.split(' ').first;
    return Obx(() => Profile670(
          role: 'sitter',
          name: sitter.name,
          photo: sitter.avatar.url,
          title: cand != null ? candProfileTitle655() : const SizedBox.shrink(),
          location: sitter.displayCity,
          verified: sitter.identityVerified,
          // Une SEULE pastille de statut (voir _hasBooking) ; pas de « En attente » devant un candidat.
          available671: _hasBooking || cand != null || !_availableNow ? '' : 'status_available_label'.tr,
          pioneerId671: sitter.id,
          rating: sitter.rating,
          reviewsCount: sitter.reviewsCount,
          done: sitter.completedServicesCount,
          doneLabel: 'profiles573_stat_services'.tr,
          actions: _topActions(context),
          heart: ProfileRet655(
            providerId: sitter.id,
            role: 'sitter',
            name: first,
            applicationId: CandProfileCtx655.current?.providerId == sitter.id ? CandProfileCtx655.current?.applicationId : null,
            round670: true,
          ),
          top: <Widget>[
            ProfileVideo655(video: sitter.presentationVideo655, name: first, role: 'sitter', providerId: sitter.id),
          ],
          booking: _hasBooking ? _buildBookingCard(context) : null,
          rates: _shownRates(sitter),
          noRates: PublicProfileEmptyLine(icon: Icons.payments_outlined, text: 'profiles573_no_rates'.tr),
          total: cand?.total ?? '',
          onMeet: meetAction670(context, cand, role: 'sitter', name: sitter.name, avatar: sitter.avatar.url),
          bio: (sitter.bio ?? '').trim(),
          emptyBio: 'sitter_detail_no_bio'.tr,
          language: ProfileLanguageField.nameOf670(sitter.language),
          sections: <Widget>[_buildSkillsCard(context, sitter)],
          services: _buildServices(context, sitter),
          reviews: <Widget>[for (final dynamic r in sitter.reviews) _buildReviewItem(context, r)],
          bottomBar: Obx(() {
                if (SelfProfiles.isMe(sitterId) || SelfProfiles.isMe(sitter.id)) {
                  return const SizedBox.shrink(key: ValueKey<String>('provider_self_no_actions'));
                }
                // 655 (ZOE P1 n°3) — ouvert depuis « Tes candidats » :
                // « Choisir {prénom} · total », « Lui parler », « ← Mes candidats ».
                final CandProfileCtx655? cand655 =
                    CandProfileCtx655.forProvider(sitterId) ?? CandProfileCtx655.forProvider(sitter.id);
                if (cand655 != null) return CandProfileBar655(ctx: cand655, role: 'sitter');
                // 08/12 (ZOE, lot C, §3) — plus de verrou « après paiement »
                // côté app : le serveur ouvre le chat dès qu'une demande lie
                // les deux personnes (candidature OU réservation) et, sinon,
                // dit l'étape qui manque. « Écrire à [prénom] » sous Réserver.
                return ProviderActionBar(
                  role: 'sitter',
                  rates: _shownRates(sitter),
                  onAsk671: () => askProvider671(context, target: TargetProvider620(id: sitter.id, role: 'sitter', name: sitter.name, currency: sitter.currency.isEmpty ? 'EUR' : sitter.currency, rateVisit: sitter.visitRate > 0 ? sitter.visitRate : null, visitDurationMinutes: sitter.visitDurationMinutes)),
                  noRate668: sitter.hourlyRate <= 0 && sitter.dailyRate <= 0 && sitter.weeklyRate <= 0 && sitter.monthlyRate <= 0,
                  messageName: sitter.name,
                  messageLoading: controller.isStartingChat.value,
                  onBook: () => _book(context, sitter),
                  onMessage: () => _message(context, controller, sitter),
                );
              }),
        ));
  }

  /// Partager, signaler : dans la barre du haut, comme avant.
  List<Widget> _topActions(BuildContext context) => <Widget>[
          // v531 — retour testeur US : « I can't find a way to share or
          // forward to friends ». Partage du profil prestataire via la
          // feuille native (WhatsApp, Instagram, SMS, email…).
          PublicProfileBannerAction(
            color: Tone670.sitter.deep,
            icon: Icons.ios_share_rounded,
            tooltip: 'post_action_share'.tr,
            onTap: () {
              try {
                final name = controller.sitter.value?.name ?? '';
                final safeName = name.isEmpty ? 'HoPetSit' : name;
                SharePlus.instance.share(ShareParams(
                  text: 'share_profile_body'.trParams({
                    'name': safeName,
                    'link': 'https://hopetsit.com/download',
                  }),
                  subject:
                      'share_profile_subject'.trParams({'name': safeName}),
                ));
              } catch (_) {
                // Un échec de partage ne doit jamais faire planter l'écran.
              }
            },
          ),
          PublicProfileBannerAction(
            color: Tone670.sitter.deep,
            icon: Icons.flag_outlined,
            tooltip: 'report_dialog_title'.tr,
            onTap: () {
              ReportDialog.show(
                context: context,
                targetType: 'profile',
                targetId: sitterId,
                snapshot: controller.sitter.value?.name ?? '',
              );
            },
          ),
        ];

  Widget _waiting(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      appBar: publicProfileAppBar(
        palette: _palette,
        title: CandProfileCtx655.forProvider(sitterId) != null
            ? candProfileTitle655()
            : Obx(
          () => OneLine657(child: PoppinsText(
            text: controller.sitter.value?.name ??
                'sitter_detail_loading_name'.tr,
            fontSize: 17,
            fontWeight: FontWeight.w700,
            color: Colors.white,
            maxLines: 1,
          )),
        ),
        actions: _topActions(context),
      ),
      body: PawPatternBackground(
          color: AppColors.activeRoleAccent(),
          child: SafeArea(
        bottom: false,
        child: Obx(() {
          if (controller.isLoading.value) {
            return const PublicProfileSkeleton(palette: _palette);
          }

          final SitterModel? sitter = controller.sitter.value;
          if (sitter == null) {
            return PublicProfileErrorView(
              accent: _palette.accent,
              message: controller.errorMessage.value ??
                  'sitter_detail_load_error'.tr,
            );
          }

          return const SizedBox.shrink();
        }),
      ),
        ),
    );
  }

/// 671 (ZOE) — l'accueil passe « Disponible » dans la langue de la personne : même sens que « available ».
  bool get _availableNow {
    final String v = status.trim().toLowerCase();
    return v == 'available' || v == 'online' || v == 'status_available'.tr.toLowerCase();
  }

  // ───────────────────────────── Sections ─────────────────────────────

  /// Carte « Détails de la réservation » — affichée UNIQUEMENT quand une
  /// réservation / candidature est liée, avec UNE seule pastille de statut.
  Widget _buildBookingCard(BuildContext context) {
    return ProfileCard670(
      role: 'sitter',
      icon: Icons.event_note_rounded,
      title: 'sitter_detail_booking_details_title'.tr,
      child: Row(
        children: <Widget>[
          Expanded(
            child: InterText(
              text: 'sitter_detail_application_status_label'.tr,
              fontSize: 13,
              fontWeight: FontWeight.w500,
              color: AppColors.textSecondaryStrong(context),
            ),
          ),
          SizedBox(width: 10.w),
          Flexible(
            child: BookingStatusChip(
              status: status,
              paymentStatus: booking?.paymentStatus,
              accent: _palette.accent,
            ),
          ),
        ],
      ),
    );
  }

  /// v584 (25/09, point 8) — tarifs COMPLETS dans SA devise (heure / jour /
  /// semaine / mois + animal supplémentaire), lignes vides jamais affichées.
  PawProviderRates _ratesOf(SitterModel sitter) => PawProviderRates(
        currency: sitter.currency.isEmpty ? 'EUR' : sitter.currency,
        role: 'sitter',
        hourly: sitter.hourlyRate > 0 ? sitter.hourlyRate : null,
        daily: sitter.dailyRate > 0 ? sitter.dailyRate : null,
        weekly: sitter.weeklyRate > 0 ? sitter.weeklyRate : null,
        monthly: sitter.monthlyRate > 0 ? sitter.monthlyRate : null,
        extraPet: sitter.extraPetRate > 0 ? sitter.extraPetRate : null,
        // 667 — visible seulement sur la PawMap jusqu'ici, et pourtant facturé.
        visit: sitter.visitRate > 0 ? sitter.visitRate : null,
        visitDurationMinutes: sitter.visitDurationMinutes,
      );

  /// 655 (audit 12) — tarifs AFFICHÉS : ce que paie celui qui réserve, frais
  /// compris (taux du serveur, sinon la règle Top 15 % / 20 %). Sa propre
  /// fiche n'a ni barre ni frais. À lire dans un Obx (taux chargé après coup).
  PawProviderRates _shownRates(SitterModel sitter) {
    final PawProviderRates raw = _ratesOf(sitter);
    if (SelfProfiles.isMe(sitterId) || SelfProfiles.isMe(sitter.id)) return raw;
    if (!viewerPays655(viewerRoleNow())) return raw;
    unawaited(loadOwnerFee655(sitter.id, 'sitter'));
    return raw.withOwnerFee(ownerFeeFor655(sitter.id, isTop: sitter.isTopSitter));
  }

  /// v586 (point 8) — Message : propriétaire → conversation directe (inchangé) ;
  /// gardien / promeneur → avec son profil propriétaire (le serveur réserve
  /// `/conversations/start` aux propriétaires).
  void _message(BuildContext context, SitterDetailController controller, SitterModel sitter) {
    if ((SecureTokenStore.currentToken() ?? '').isEmpty) {
      SignupWallSheet.show(trigger: 'booking', name: sitter.name, recommendedRole: 'pet_owner');
      return;
    }
    final String role = viewerRoleNow();
    if (role.isEmpty || role == 'owner') {
      _handleStartChat(controller, sitter.id, sitter.name, sitter.avatar.url);
      return;
    }
    runAsOwner(
      context,
      providerName: sitter.name,
      forMessage: true,
      then: () => openOwnerChatWithProvider(
        providerId: sitter.id,
        providerRole: 'sitter',
        providerName: sitter.name,
        providerAvatar: sitter.avatar.url,
      ),
    );
  }

  void _book(BuildContext context, SitterModel sitter) {
    if ((SecureTokenStore.currentToken() ?? '').isEmpty) {
      SignupWallSheet.show(trigger: 'booking', name: sitter.name, recommendedRole: 'pet_owner');
      return;
    }
    final r = _ratesOf(sitter);
    // v586 (point 8) — gardien / promeneur : bascule vers le profil
    // propriétaire d'abord (dialogue maison), puis MÊME écran pré-rempli.
    runAsOwner(context, providerName: sitter.name, forMessage: false, then: () => Get.to(() => SendRequestScreen(
          serviceProviderName: sitter.name,
          serviceProviderId: sitter.id,
          serviceProviderRole: 'sitter',
          sitterDailyRate: r.daily,
          sitterWeeklyRate: r.weekly,
          sitterMonthlyRate: r.monthly,
          currencyCode: r.currency,
          initialServiceType: 'pet_sitting',
          preselectFirstPet: true,
        )));
  }

  Widget _buildSkillsCard(BuildContext context, SitterModel sitter) {
    final List<String> skills = sitter.skillsList
        .where((String s) => s.trim().isNotEmpty)
        .toList();
    return ProfileCard670(
      role: 'sitter',
      icon: Icons.workspace_premium_rounded,
      title: 'sitter_detail_skills_title'.tr,
      child: skills.isEmpty
          ? PublicProfileEmptyLine(
              icon: Icons.school_outlined,
              text: 'sitter_detail_no_skills'.tr,
            )
          : Wrap(
              spacing: 8.w,
              runSpacing: 8.h,
              children: skills
                  .map<Widget>((String s) =>
                      PublicProfileTag(label: s, accent: _palette.accent))
                  .toList(),
            ),
    );
  }

  /// v23.1 — services proposés + animaux acceptés. Condition INCHANGÉE : la
  /// section entière disparaît quand les deux listes sont vides.
  Widget? _buildServices(BuildContext context, SitterModel sitter) {
    final List<String> services =
        sitter.service.where((String s) => s.trim().isNotEmpty).toList();
    final List<String> petTypes =
        sitter.acceptedPetTypes.where((String p) => p.trim().isNotEmpty).toList();
    if (services.isEmpty && petTypes.isEmpty) return null;

    return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            if (services.isNotEmpty)
              Wrap(
                spacing: 8.w,
                runSpacing: 8.h,
                // 656 — « Garde à domicile » une seule fois (pet_sitting et
                // house_sitting portent le même nom).
                children: uniqueLabels656(services.map(translateServiceType))
                    .map<Widget>((String label) => PublicProfileTag(
                          label: label,
                          accent: _palette.accent,
                        ))
                    .toList(),
              ),
            if (petTypes.isNotEmpty) ...<Widget>[
              if (services.isNotEmpty) SizedBox(height: 14.h),
              InterText(
                text: 'signup_animals_accepted'.tr,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondary(context),
              ),
              SizedBox(height: 8.h),
              Wrap(
                spacing: 8.w,
                runSpacing: 8.h,
                children: petTypes
                    .map<Widget>((String p) => PublicProfileTag(
                          label: _petTypeLabel(p),
                          accent: _palette.accent,
                        ))
                    .toList(),
              ),
            ],
          ],
        );
  }

  // Mappe un code espèce (dog/cat/small/nac/bird) vers son libellé i18n, avec
  // repli humanisé si le code est inconnu (jamais de clé brute à l'écran).
  String _petTypeLabel(String code) {
    final normalized = code.trim().toLowerCase();
    final key = 'pet_type_$normalized';
    final translated = key.tr;
    if (translated != key) return translated;
    if (normalized.isEmpty) return code;
    return normalized[0].toUpperCase() + normalized.substring(1);
  }

  Widget _buildReviewItem(BuildContext context, dynamic review) {
    String asStr(dynamic v) => v == null ? '' : v.toString();
    final Map<dynamic, dynamic> map =
        review is Map ? review : const <dynamic, dynamic>{};
    final Map<dynamic, dynamic> reviewer = map['reviewer'] is Map
        ? map['reviewer'] as Map<dynamic, dynamic>
        : const <dynamic, dynamic>{};
    final String name = asStr(reviewer['name']).trim().isNotEmpty
        ? asStr(reviewer['name']).trim()
        : 'sitter_detail_anonymous_reviewer'.tr;
    final String image = asStr(map['reviewerImage']).trim().isNotEmpty
        ? asStr(map['reviewerImage']).trim()
        : asStr(reviewer['avatar']).trim();
    final double rating = (map['rating'] as num?)?.toDouble() ?? 0.0;

    return PublicProfileReviewCard(
      name: name,
      imageUrl: image,
      rating: rating,
      comment: asStr(map['comment']),
      date: _reviewDate(context, map['createdAt']),
      raw667: map,
      accent: _palette.accent,
    );
  }

  /// Date d'un avis, formatée par les localisations Material (jamais de table
  /// de mois codée en dur). Null si la date est absente ou illisible.
  String? _reviewDate(BuildContext context, dynamic raw) {
    final String s = (raw ?? '').toString().trim();
    if (s.isEmpty) return null;
    final DateTime? d = DateTime.tryParse(s);
    if (d == null) return null;
    return MaterialLocalizations.of(context).formatShortDate(d.toLocal());
  }

  // ───────────────────────── Barre d'action ──────────────────────────

  Future<void> _handleStartChat(
    SitterDetailController controller,
    String sitterId,
    String sitterName,
    String sitterImage,
  ) async {
    // 08/12 (ZOE, lot C) — chemin unique : fil existant retrouvé, double
    // appui sans 2e écran, étape manquante expliquée (402) avec l'action
    // « Envoyer une demande » au lieu d'un message d'erreur brut.
    if (controller.isStartingChat.value) return;
    controller.isStartingChat.value = true;
    try {
      await ChatOpen0812.open(
        peerId: sitterId,
        peerRole: 'sitter',
        peerName: sitterName,
        peerAvatar: sitterImage,
        viewerRole: 'owner',
        onSendRequest: () {
          final ctx = Get.context;
          final s = controller.sitter.value;
          if (ctx != null && s != null) _book(ctx, s);
        },
      );
    } finally {
      controller.isStartingChat.value = false;
    }
  }

}
