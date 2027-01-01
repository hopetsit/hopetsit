import 'package:hopetsit/utils/units657.dart';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:hopetsit/views/shared/widgets/bar667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart'
    show myApplicationPrices655, Apply661, ApplyBar661, ApplyBarState661, applyDuration661, showApplySheet661, priceCurrency665;
import 'package:hopetsit/utils/place667.dart';
import 'package:hopetsit/utils/owner_price_estimate661.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show openMainTabOr;
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/commission_rate.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/slot_display663.dart'; // 663 — créneau unique d'une promenade
import 'package:hopetsit/utils/post_price_estimator.dart';
import 'package:hopetsit/utils/rate646.dart';
import 'package:hopetsit/models/owner_active_request.dart';
import 'package:hopetsit/services/propose_services_service.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/views/shared/rate_sheet646.dart';
import 'package:hopetsit/utils/service_type_translator.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_detail_screen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/post_comment_sheet.dart';
import 'package:share_plus/share_plus.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/utils/from_rate620.dart';
import 'package:hopetsit/utils/de_nom667.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C

/// Shows a single post as the same [PetPostCard] used on the home feed (e.g. from a like notification).
class NotificationPostViewScreen extends StatefulWidget {
  const NotificationPostViewScreen({
    super.key,
    required this.post,
    this.openCommentsOnOpen = false,
  });

  final PostModel post;
  final bool openCommentsOnOpen;

  @override
  State<NotificationPostViewScreen> createState() =>
      _NotificationPostViewScreenState();
}

class _NotificationPostViewScreenState
    extends State<NotificationPostViewScreen> {
  // v442 — tarifs du prestataire qui consulte l'annonce (mêmes sources que le
  // feed sitter/walker) pour calculer « Votre gain estimé » via le MÊME helper
  // estimatePostPrice → synchronisé avec la charge réelle backend.
  double _providerHourlyRate = 0.0;
  double _providerDailyRate = 0.0;
  double _providerWeeklyRate = 0.0;
  double _providerMonthlyRate = 0.0;
  double _providerWalkRate30 = 0.0;
  double _providerWalkRate60 = 0.0;
  String _providerCurrency = 'EUR';
  // 613 §9 (ZOE) — taux réel du prestataire connecté (15 % Top, 20 % sinon).
  double? _providerCommissionRate613;
  // 646 (PAM, 25/11/2026) — tarif par visite, « tarifs chargés », et MA
  // candidature sur cette demande (bouton « Proposer mes services »).
  double _providerVisitRate = 0.0;
  bool _providerHasWalkRate = false;
  bool _providerRatesLoaded = false;
  String? _myApplicationId646;
  bool _myApplicationRateToCome646 = false;
  bool _applyBusy646 = false;

  @override
  void initState() {
    super.initState();
    _loadMyApplication646();
    if (widget.openCommentsOnOpen) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          PostCommentSheet.show(context, widget.post);
        }
      });
    }
    // v442 — si un prestataire ouvre l'annonce, on charge ses tarifs pour le
    // bloc « gain estimé » (silencieux pour un owner / visiteur).
    _loadProviderRates();
  }

  String get _viewerRole {
    final role = Get.isRegistered<AuthController>()
        ? (Get.find<AuthController>().userRole.value ?? '').toLowerCase()
        : (GetStorage().read(StorageKeys.userRole) ?? '')
            .toString()
            .toLowerCase();
    return role;
  }

  /// v442 — calque exact de sitter_homescreen._loadProviderRates (walker
  /// /walkers/me/rates ; sitter GET /sitters/:id). Aucune nouvelle source.
  Future<void> _loadProviderRates() async {
    unawaited(myProviderCommissionRate613(
      Get.isRegistered<AuthController>()
          ? (Get.find<AuthController>().userRole.value ?? '')
          : (GetStorage().read(StorageKeys.userRole) ?? '').toString(),
    ).then((rate) {
      if (rate != null && mounted && rate != _providerCommissionRate613) {
        setState(() => _providerCommissionRate613 = rate);
      }
    }));
    try {
      final role = _viewerRole;
      if (role == 'walker') {
        final walkerRepo = Get.isRegistered<WalkerRepository>()
            ? Get.find<WalkerRepository>()
            : null;
        if (walkerRepo == null) return;
        final rates = await walkerRepo.getMyWalkerRates();
        double hourly = 0.0;
        double halfHour = 0.0;
        for (final r in rates) {
          if (!r.enabled || r.basePrice <= 0) continue;
          if (r.durationMinutes == 60 && hourly == 0.0) hourly = r.basePrice;
          if (r.durationMinutes == 30 && halfHour == 0.0) halfHour = r.basePrice;
        }
        final derivedHourly = hourly > 0 ? hourly : halfHour * 2;
        if (!mounted) return;
        setState(() {
          _providerHourlyRate = derivedHourly;
          _providerWalkRate30 = halfHour;
          _providerWalkRate60 = hourly;
          _providerHasWalkRate =
              rates.any((r) => r.enabled && r.basePrice > 0); // 646
          _providerRatesLoaded = true; // 646
        });
      } else if (role == 'sitter') {
        final userProfile =
            GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile);
        final sitterId = userProfile?['id']?.toString();
        if (sitterId == null || sitterId.isEmpty) return;
        final sitterRepo = Get.isRegistered<SitterRepository>()
            ? Get.find<SitterRepository>()
            : null;
        if (sitterRepo == null) return;
        final profile = await sitterRepo.getSitterProfile(sitterId);
        final sitterPayload = (profile['sitter'] is Map)
            ? Map<String, dynamic>.from(profile['sitter'] as Map)
            : profile;
        double n(dynamic v) =>
            v is num ? v.toDouble() : double.tryParse(v?.toString() ?? '') ?? 0.0;
        // 646 (ZOE) — le profil public ne porte pas le tarif par visite.
        final double visit646 = await myVisitRate646(sitterRepo,
            fromProfile: n(sitterPayload['visitRate']));
        if (!mounted) return;
        setState(() {
          _providerHourlyRate = n(sitterPayload['hourlyRate']);
          _providerDailyRate = n(sitterPayload['dailyRate']);
          _providerWeeklyRate = n(sitterPayload['weeklyRate']);
          _providerMonthlyRate = n(sitterPayload['monthlyRate']);
          _providerVisitRate = visit646; // 646
          _providerRatesLoaded = true; // 646
          final cur = sitterPayload['currency']?.toString() ??
              sitterPayload['hourlyRateCurrency']?.toString();
          if (cur != null && cur.isNotEmpty) {
            _providerCurrency = cur.toUpperCase();
          }
        });
      }
    } catch (e) {
      AppLogger.logDebug('notif loadProviderRates failed: $e');
    }
  }

  /// v442 — même estimation que le feed (utils/post_price_estimator), donc le
  /// total client et le gain affichés == ce qui est réellement facturé.
  PostPriceEstimate? _estimateForPost(PostModel post) {
    try {
      final role = _viewerRole;
      if (role != 'sitter' && role != 'walker') return null;
      // 661 — prix FIXÉ par le propriétaire : c'est lui que je touche, jamais
      // le tarif de mon profil.
      final fixed661 = ownerFixedEstimate661(post);
      if (fixed661 != null) return fixed661;
      // 646 — l'estimateur décide seul (visite à domicile comprise) : sans
      // le bon tarif il rend null et la carte affiche une phrase à la place.
      if (!_providerRatesLoaded) return null;
      return estimatePostPrice(
        post: post,
        userRole: role,
        hourlyRate: _providerHourlyRate,
        dailyRate: _providerDailyRate,
        weeklyRate: _providerWeeklyRate,
        monthlyRate: _providerMonthlyRate,
        currency: _providerCurrency,
        walkRate30: _providerWalkRate30 > 0 ? _providerWalkRate30 : null,
        walkRate60: _providerWalkRate60 > 0 ? _providerWalkRate60 : null,
        visitRate: _providerVisitRate, // 646 — visite à domicile
        commissionRate: _providerCommissionRate613 ?? 0.20,
      );
    } catch (e) {
      AppLogger.logDebug('notif estimateForPost failed: $e');
      return null;
    }
  }

  /// 646 — tarif qui me MANQUE pour chiffrer cette demande (ou null).
  String? _missingRateFor(PostModel post) {
    final role = _viewerRole;
    if (!_providerRatesLoaded || (role != 'sitter' && role != 'walker')) {
      return null;
    }
    return missingRate646(
      post: post,
      userRole: role,
      dailyRate: _providerDailyRate,
      weeklyRate: _providerWeeklyRate,
      monthlyRate: _providerMonthlyRate,
      visitRate: _providerVisitRate,
      hasWalkRate: _providerHasWalkRate,
    );
  }

  /// ZOE P2 — prix de MA candidature sur cette demande (négocié si accepté).
  PostPriceEstimate? _myPrice655;

  /// 646 — ai-je déjà une candidature en attente sur cette demande ?
  Future<void> _loadMyApplication646() async {
    final role = _viewerRole;
    if (role != 'sitter' && role != 'walker') return;
    try {
      if (!Get.isRegistered<SitterRepository>()) return;
      final apps = await Get.find<SitterRepository>().getMyApplicationsRaw();
      String? id;
      bool toCome = false;
      for (final app in apps) {
        if ((app['status']?.toString() ?? '').toLowerCase() != 'pending') continue;
        if ((app['postId']?.toString() ?? '') != widget.post.id) continue;
        final appId = app['id']?.toString() ?? '';
        if (appId.isEmpty) continue;
        id = appId;
        toCome = isRateToCome646(app);
        break;
      }
      if (!mounted) return;
      setState(() {
        _myApplicationId646 = id;
        _myApplicationRateToCome646 = toCome;
        _myPrice655 = myApplicationPrices655(apps)[widget.post.id]; // ZOE P2
      });
    } catch (e) {
      AppLogger.logDebug('notif loadMyApplication failed: $e');
    }
  }

  static String? _petIdOf646(PostModel post) {
    if (post.pets.isNotEmpty && post.pets.first.id.trim().isNotEmpty) {
      return post.pets.first.id.trim();
    }
    if (post.petIds.isNotEmpty && post.petIds.first.trim().isNotEmpty) {
      return post.petIds.first.trim();
    }
    final single = post.petId?.trim() ?? '';
    return single.isNotEmpty ? single : null;
  }

  /// 646 (ZOE, 25/11 : « l'écran ouvert par la notification "Ouvre l'app pour
  /// postuler" n'a pas de bouton pour postuler ») — « Proposer mes services »
  /// ici aussi, même envoi que depuis le profil d'un propriétaire
  /// (`proposeMyServices`) ; « Annuler la demande » une fois envoyée.
  Future<void> _onSendOrCancel646(PostModel post) async {
    if (_applyBusy646) return;
    final role = _viewerRole;
    // 655 (audit 17) — la candidature part d'abord ; coordonnées après.
    if (!kApplyFirst655 && !await ensureContactInfo(context, role: role)) return;
    if (!mounted) return;
    final petId = _petIdOf646(post);
    if (post.owner.id.isEmpty || petId == null || post.serviceTypes.isEmpty) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'post_incomplete_for_request'.tr,
      );
      return;
    }
    setState(() => _applyBusy646 = true);
    try {
      final existing = _myApplicationId646;
      if (existing != null && existing.isNotEmpty) {
        await Get.find<SitterRepository>()
            .cancelApplicationRequest(applicationId: existing);
        if (!mounted) return;
        setState(() {
          _myApplicationId646 = null;
          _myApplicationRateToCome646 = false;
        });
        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: 'request_cancel_success'.tr,
        );
        return;
      }
      final state = await proposeMyServices(
        OwnerActiveRequest(
          id: post.id,
          ownerId: post.owner.id,
          serviceTypes: post.serviceTypes,
          startDate: post.startDate,
          endDate: post.endDate,
          petIds: <String>[petId],
        ),
        role: role,
      );
      if (state == OwnerRequestApplyState.sent ||
          state == OwnerRequestApplyState.already) {
        await _loadMyApplication646();
        if (state == OwnerRequestApplyState.sent && mounted) {
          await contactAfterApply655(context, role: role);
          if (mounted) await photoAfterApply665(context, post.id);
        }
      }
    } on ApiException catch (error) {
      AppLogger.logError('notif apply/cancel failed', error: error.message);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'request_cancel_error'.tr,
      );
    } catch (error) {
      AppLogger.logError('notif apply/cancel failed', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'apply671_send_failed'.tr,
      );
    } finally {
      if (mounted) setState(() => _applyBusy646 = false);
    }
  }

  // ─── 661 — lire une demande et postuler (barre fixe, feuille courte) ───

  /// « Tu touches » formaté ('' si inconnu) : ma candidature, sinon le prix
  /// fixé par le propriétaire, sinon l'estimation de l'écran.
  String _gain661(PostModel post) {
    final e = _myPrice655 ?? _estimateForPost(post);
    if (e == null || e.isZero || e.net <= 0) return '';
    return CurrencyHelper.formatCompact(e.currency, e.net);
  }

  String _gainNote661(PostModel post) =>
      _myPrice655 == null && post.ownerPriceFixed && ownerFixedEstimate661(post) != null
          ? 'apply661_owner_price_note'.tr
          : '';

  String _duration661(PostModel post) => applyDuration661(
        serviceType: post.serviceTypes.isNotEmpty ? post.serviceTypes.first : '',
        walkMinutes: _walkDurationMinutes(post),
        start: post.startDate,
        end: post.endDate,
        post: post,
      );

  String _where661(PostModel post) => <String>[
        (post.location?.city ?? '').trim(),
        // 667 — même écriture que partout (miles pour un compte US) : km655.
        // 671 (ZOE) — position floutée : « ~1 km » comme sur la carte de la demande, pas « 1,0 km ».
        (post.distanceKm655 != null && post.distanceKm655! > 0)
            ? Units657.text('cand2610_c1610_km_about'.tr.replaceAll('{km}', '${post.distanceKm655! < 1 ? 1 : post.distanceKm655!.round()}'))
            : '',
      ].where((x) => x.isNotEmpty).join(' · ');

  /// 667 — « Tu gardes son chien chez Corinne ».
  String _place667(PostModel post) => placeSentence667(
        serviceType: post.serviceTypes.isEmpty ? null : post.serviceTypes.first,
        serviceLocation: post.serviceLocation,
        chosen: post.placeChosen667,
        ownerFirst: post.owner.name.trim().split(RegExp(r'\s+')).first,
        petTypes: post.pets.map((p) => p.category).toList(),
        petCount: post.pets.isEmpty ? 1 : post.pets.length,
      );

  /// Feuille courte : true = envoyer.
  Future<bool> _confirmApply661(PostModel post) {
    final missing = _missingRateFor(post);
    final estimate665 = _estimateForPost(post);
    return showApplySheet661(
      context,
      accent: AppColors.activeRoleAccent(),
      pets: post.pets,
      service: _serviceTypesDisplay(post.serviceTypes),
      date: _postDateRangeLabel(post) ?? '',
      time: _postTimeLabel663(post),
      duration: _duration661(post),
      where: _where661(post),
      place: _place667(post),
      gain: _gain661(post),
      gainNote: _gainNote661(post),
      hint: missing == null ? '' : gainHintKey646(missing).tr,
      ownerFirst: post.owner.name.trim().split(RegExp(r'\s+')).first,
      // 665 — « Proposer un autre prix » (demande datée seulement).
      postId: post.isDatesTbd ? '' : post.id,
      net665: (estimate665 != null && estimate665.net > 0) ? estimate665.net : null,
      currency665: priceCurrency665(post, estimate665),
    );
  }

  /// Barre « Postuler » : feuille courte puis envoi (même chemin qu'avant).
  Future<void> _applyFromBar661(PostModel post) async {
    if (_applyBusy646 || (_myApplicationId646 ?? '').isNotEmpty) return;
    if (!await _confirmApply661(post)) return;
    if (!mounted) return;
    await _onSendOrCancel646(post);
  }

  /// « Suivre dans Réservations ».
  void _track661() {
    if (_viewerRole == 'walker') {
      openMainTabOr(3, () => const WalkerBookingsScreen());
    } else {
      openMainTabOr(3, () => const SitterBookingsScreen());
    }
  }

  Widget? _applyBar661(PostsController c) {
    final role = _viewerRole;
    if (!Apply661.on || (role != 'sitter' && role != 'walker')) return null;
    return Obx(() {
      c.posts;
      c.postsWithoutMedia;
      final post = _livePost(c);
      if (post.isReserved) return const SizedBox.shrink();
      final applied = (_myApplicationId646 ?? '').isNotEmpty;
      return Padding(
        padding: EdgeInsets.fromLTRB(12.w, 6.h, 12.w, 8.h + appBottomInset(context)),
        child: ApplyBar661(
          accent: AppColors.activeRoleAccent(),
          state: applied
              ? ApplyBarState661.sent
              : (_applyBusy646 ? ApplyBarState661.loading : ApplyBarState661.apply),
          gain: _gain661(post),
          title: _serviceTypesDisplay(post.serviceTypes),
          onApply: () => _applyFromBar661(post),
          onTrack: _track661,
        ),
      );
    });
  }

  /// v442 — libellé « Publié il y a … » dérivé de createdAt.
  String _publishedLabel(DateTime created) {
    final diff = DateTime.now().difference(created);
    if (diff.inMinutes < 1) return 'post_published_just_now'.tr;
    if (diff.inMinutes < 60) {
      return '${'post_published_prefix'.tr} ${diff.inMinutes} ${'post_time_minutes'.tr}';
    }
    if (diff.inHours < 24) {
      return '${'post_published_prefix'.tr} ${diff.inHours} ${diff.inHours == 1 ? 'post_time_hour'.tr : 'post_time_hours'.tr}';
    }
    final days = diff.inDays;
    return '${'post_published_prefix'.tr} $days ${days == 1 ? 'post_time_day'.tr : 'post_time_days'.tr}';
  }

  /// v442 — durée d'UNE sortie (minutes) pour la grille walker, dérivée de la
  /// fenêtre start/end de l'annonce (même base que l'estimateur de prix).
  int? _walkDurationMinutes(PostModel post) {
    final s = post.startDate;
    final e = post.endDate;
    if (s == null || e == null) return null;
    if (!e.isAfter(s)) return null;
    final sameDay = s.year == e.year && s.month == e.month && s.day == e.day;
    if (!sameDay) return null; // multi-jours : pas une durée « par sortie ».
    final m = e.difference(s).inMinutes;
    return m > 0 ? m : null;
  }

  // v443 — Daniel : la cellule « Dates » n'affiche plus que la DATE ; l'heure
  // part dans une horloge sous « Service » (cf serviceTime / PostDateLabel).
  // 663 (G2 + D2 du contrôle de ZOE) — promenade à heure précise : le créneau unique, écrit comme partout
  // (« Aujourd'hui · 19 h 45–20 h 45 », « Wed, Dec 16 · 9:30 AM–10:00 AM » en anglais — plus « 16/12/2026 »), heures
  // comprises ; passe minuit : UNE balade (« … 23 h–0 h (dim. 13 déc.) »), plus « 12 → 13 déc. · à 23 h ».
  static String? _postDateRangeLabel(PostModel post) =>
      postDatesOrWalk663(post, PostDateLabel.dateOnly(post));

  /// 663 — heure à côté de la date : vide quand le créneau la porte déjà.
  static String _postTimeLabel663(PostModel post) =>
      postTimeOrWalk663(post, PostDateLabel.timeLabel(post));

  static String _serviceTypesDisplay(List<String> types) {
    return translateServiceTypes(types);
  }

  /// #107 — ouvre le profil PROPRIÉTAIRE en lecture seule depuis l'en-tête de
  /// l'annonce (mêmes données que le feed : owner + pets du post).
  void _openOwnerProfile(PostModel post) {
    final rawCity = post.location?.city.trim();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => OwnerProfileViewScreen(
          ownerId: post.owner.id,
          ownerName: post.owner.name,
          ownerAvatar:
              post.owner.avatar.isNotEmpty ? post.owner.avatar : null,
          ownerBio: post.owner.bio,
          ownerCity: (rawCity != null && rawCity.isNotEmpty) ? rawCity : null,
          pets: post.pets,
        ),
      ),
    );
  }

  /// DEEP WORK — ouvre la fiche complète d'un animal de l'annonce (même chemin
  /// que sitter_homescreen._handleCardTap / OwnerProfileViewScreen :
  /// PetRepository.getPetById → PetDetailScreen).
  Future<void> _openPetDetails(String petId) async {
    if (petId.trim().isEmpty) return;
    showDialog(
      context: context,
      barrierDismissible: false,
      // v569 — même carte de chargement que le reste du lot (coins 18,
      // ombre douce, surface du thème).
      builder: (context) => Center(
        child: Container(
          padding: EdgeInsets.symmetric(horizontal: 24.w, vertical: 22.h),
          decoration: BoxDecoration(
            color: AppColors.card(context),
            borderRadius: BorderRadius.circular(18.r),
            boxShadow: AppColors.cardShadow(context),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(
                strokeWidth: 2.6,
                valueColor:
                    AlwaysStoppedAnimation<Color>(AppColors.primaryColor),
              ),
              SizedBox(height: 16.h),
              InterText(
                text: 'pet_detail_loading'.tr,
                fontSize: 13.sp,
                fontWeight: FontWeight.w600,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
        ),
      ),
    );

    try {
      final petRepository = Get.find<PetRepository>();
      final pet = await petRepository.getPetById(petId);

      if (mounted) Navigator.of(context).pop();

      final age = pet.age.isNotEmpty ? pet.age : 'label_not_available'.tr;
      final gender = 'pet_detail_gender_unknown'.tr;
      final weight = pet.weight.isNotEmpty
          ? Units657.weight(pet.weight) // 667 — livres pour un compte US
          : 'label_not_available'.tr;
      final height = pet.height.isNotEmpty
          ? Units657.height(pet.height) // 667 — pouces pour un compte US
          : 'label_not_available'.tr;
      final description =
          pet.bio.isNotEmpty ? pet.bio : 'pet_detail_no_description'.tr;

      final List<String> galleryImages = [];
      if (pet.photos.isNotEmpty) {
        for (var photo in pet.photos) {
          if (photo is Map<String, dynamic> && photo['url'] != null) {
            galleryImages.add(photo['url'].toString());
          } else if (photo is String) {
            galleryImages.add(photo);
          }
        }
      }

      // Lot 10 — rien de renseigné (ou masqué par le serveur) : section
      // cachée, jamais « Aucune vaccination » à la place de « non précisé ».
      final vaccinations = pet.vaccinations;

      final List<String> petImages = [];
      if (pet.avatar.url.isNotEmpty) {
        petImages.add(pet.avatar.url);
      }
      for (var galleryImage in galleryImages) {
        if (!petImages.contains(galleryImage)) {
          petImages.add(galleryImage);
        }
      }

      final passportNumber =
          pet.passportNumber.isNotEmpty ? pet.passportNumber : null;
      final chipNumber = pet.chipNumber.isNotEmpty ? pet.chipNumber : null;
      final medicationAllergies =
          pet.medicationAllergies.isNotEmpty ? pet.medicationAllergies : null;
      final dob = pet.dob.isNotEmpty ? pet.dob : null;
      final category = pet.category.isNotEmpty ? pet.category : null;

      if (mounted) {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => PetDetailScreen(
              petName: pet.petName,
              breed: pet.breed.isNotEmpty
                  ? pet.breed
                  : 'pet_detail_breed_unknown'.tr,
              age: age,
              gender: gender,
              weight: weight,
              height: height,
              description: description,
              vaccinations: vaccinations,
              galleryImages: galleryImages,
              petImages: petImages,
              ownerName: pet.owner?.name,
              ownerAvatar: pet.owner?.avatar,
              ownerCity: pet.owner?.city,
              ownerCreatedAt: pet.owner?.createdAt,
              ownerUpdatedAt: pet.owner?.updatedAt,
              passportNumber: passportNumber,
              chipNumber: chipNumber,
              medicationAllergies: medicationAllergies,
              dob: dob,
              category: category,
            ),
          ),
        );
      }
    } on ApiException catch (error) {
      if (mounted) Navigator.of(context).pop();
      AppLogger.logError('Failed to load pet details', error: error.message);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.message,
      );
    } catch (error) {
      if (mounted) Navigator.of(context).pop();
      AppLogger.logError('Failed to load pet details', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'pet_detail_load_error'.tr,
      );
    }
  }

  PostModel _livePost(PostsController c) {
    for (final p in c.posts) {
      if (p.id == widget.post.id) return p;
    }
    for (final p in c.postsWithoutMedia) {
      if (p.id == widget.post.id) return p;
    }
    return widget.post;
  }

  static String _title655(PostModel post) {
    final first = post.owner.name.trim().split(RegExp(r'\s+')).first;
    return first.isEmpty
        ? 'notifications_post_view_title'.tr
        : 'post655_request_of'.tr.nom667('{name}', first);
  }

  @override
  Widget build(BuildContext context) {
    final postsController = Get.isRegistered<PostsController>()
        ? Get.find<PostsController>()
        : Get.put(PostsController());

    // 661 (Daniel 11/12) — fond du kit : base chaude + motif de pattes,
    // en-tête de la teinte du fond (jamais blanc).
    return Scaffold(
      backgroundColor: U661.bg(context),
      // 667 (lot A) — barre du nouveau design : titre Poppins centré, flèche
      // à l'encre (même titre « Demande de Camille »).
      appBar: bar667(context, _title655(widget.post)),
      // 661 — « Postuler » toujours visible, hors défilement.
      bottomNavigationBar: _applyBar661(postsController),
      body: HomeBackdrop667(
          accent: AppColors.activeRoleAccent(),
          child: SafeArea(
        child: SingleChildScrollView(
          // v585 (lot D) — Samsung : SafeArea ne protège pas le bas → complément.
          padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 24.h + appBottomInsetInsideSafeArea(context)),
          child: Obx(() {
            postsController.posts;
            postsController.postsWithoutMedia;
            final post = _livePost(postsController);
            final imageUrls = post.images
                .map((img) => img.url)
                .where((url) => url.isNotEmpty)
                .toList();
            final petName = post.pets.isNotEmpty
                ? post.pets.first.petName
                : null;
            final rawCity = post.location?.city.trim();
            final locationLabel = (rawCity != null && rawCity.isNotEmpty)
                ? rawCity
                : null;
            final dateRangeLabel = _postDateRangeLabel(post);
            final serviceTypesLabel = _serviceTypesDisplay(post.serviceTypes);

            final viewerRole = _viewerRole;
            final isProvider = viewerRole == 'walker' || viewerRole == 'sitter';
            // 646 — gain réel, sinon la phrase « Ajoute ton prix… » ; jamais
            // de gain inventé. « Tarif à venir » si ma candidature est partie
            // sans prix.
            final estimate646 = isProvider ? (_myPrice655 ?? _estimateForPost(post)) : null;
            final missing646 =
                (isProvider && estimate646 == null) ? _missingRateFor(post) : null;
            final applied646 = (_myApplicationId646 ?? '').isNotEmpty;
            final toCome646 =
                missing646 != null && applied646 && _myApplicationRateToCome646;
            // 621 — « à partir de » (propriétaire, demande ouverte).
            return FromRate620Builder(
              future: isProvider
                  ? Future<PricingEstimate620?>.value(null)
                  : FromRateCache620.forPost(post),
              owner: !isProvider, // 655 (audit 12) — frais compris
              builder: (ctx, fromRate621) => PetPostCard(
              userName: post.owner.name,
              userEmail: '',
              userAvatar: post.owner.avatar.isNotEmpty
                  ? post.owner.avatar
                  : null,
              petImages: imageUrls,
              // v420 — maquette détail annonce : animaux + bio owner.
              pets: post.pets,
              ownerBio: post.owner.bio,
              serviceLocation: post.serviceLocation,
              placeChosen: post.placeChosen667,
              placeSentence: isProvider ? _place667(post) : '',
              meetingPoint: post.meetingPoint,
              meetingPointHidden: post.meetingPointHidden655,
              budgetLabel: post.budgetLabel,
              hoursLabel: post.hoursLabel, // 1011
              ownerNoCar: post.ownerNoCar, // 1011
              foodProvided: post.foodProvided, // 639
              // 621 — le propriétaire voit « à partir de … » sur SA demande
              // ouverte (jamais le prestataire : il a son propre gain estimé).
              fromRateLabel: isProvider ? '' : fromRate621,
              postBody: post.body,
              petName: petName,
              serviceTypes: serviceTypesLabel.isEmpty
                  ? null
                  : serviceTypesLabel,
              dateRange: dateRangeLabel,
              // v443 — heure → horloge sous « Service ».
              serviceTime: _postTimeLabel663(post),
              location: locationLabel,
              isNetworkImage: imageUrls.isNotEmpty,
              likeCount: post.likesCount,
              commentCount: post.commentsCount,
              // v442 — détail prestataire : couleur du rôle (vert walker /
              // bleu sitter), « Publié il y a … », durée de sortie, et
              // « Votre gain estimé » synchronisé au paiement réel.
              viewerRole: isProvider ? viewerRole : null,
              // #107 — prestataire : en-tête cliquable → profil propriétaire
              // (lecture seule) avec ses animaux. Owner/visiteur : inerte.
              onOwnerTap: (isProvider && post.owner.id.isNotEmpty)
                  ? () => _openOwnerProfile(post)
                  : null,
              // DEEP WORK — bande animaux cliquable → fiche de l'animal tapé.
              onPetTap: (id) => _openPetDetails(id),
              // 08/12 (ZOE, lot C) — « Écrire à [prénom] » : le même fil que
              // depuis son profil ; refus serveur = l'étape qui manque
              // (proposer ses services, bouton juste au-dessus).
              onMessageOwner: (isProvider && post.owner.id.isNotEmpty)
                  ? () => ChatOpen0812.open(
                        context: context,
                        peerId: post.owner.id,
                        peerRole: 'owner',
                        peerName: post.owner.name,
                        peerAvatar: post.owner.avatar,
                        viewerRole: viewerRole,
                      )
                  : null,
              priceEstimate: estimate646,
              priceHint: missing646 == null
                  ? null
                  : (toCome646
                      ? 'pam646_stale_card'.tr
                      : gainHintKey646(missing646).tr),
              priceHintTitle: toCome646 ? 'dates620_stale_label'.tr : null,
              onPriceHintTap: missing646 == null
                  ? null
                  : () => RateSheet646.openRates(viewerRole, missing646),
              // 646 — LE bouton du prestataire : « Proposer mes services »
              // (ou « Annuler la demande » une fois envoyée).
              onSendRequest:
                  isProvider ? () => _onSendOrCancel646(post) : null,
              requestButtonText: applied646
                  ? 'request_cancel_button'.tr
                  : 'apply661_apply'.tr,
              isCancelRequest: applied646,
              isRequestLoading: _applyBusy646,
              // 661 — résumé du haut, feuille courte, suivi.
              applyDuration661: isProvider ? _duration661(post) : '',
              applyGain661: isProvider ? _gain661(post) : '',
              applyGainNote661: isProvider ? _gainNote661(post) : '',
              // Même condition que _applyBar661 : la barre fixe est affichée.
              applyBarShown661: isProvider && Apply661.on && !post.isReserved,
              confirmApply661: isProvider ? () => _confirmApply661(post) : null,
              onTrackApplication661: isProvider ? _track661 : null,
              publishedLabel:
                  isProvider ? _publishedLabel(post.createdAt) : null,
              walkDurationMinutes:
                  isProvider ? _walkDurationMinutes(post) : null,
              isReserved: post.isReserved,
              reservedProviderRole: post.reservedBy?.providerRole,
              isOwnerBoosted: post.isOwnerBoosted,
              ownerBoostTier: post.ownerBoostTier,
              isLiked: postsController.isPostLiked(post.id),
              onLike: () => postsController.toggleLike(post.id),
              onComment: () => PostCommentSheet.show(context, post),
              // v23.1.168 — Daniel : "verifie le bouton partager qui bug".
              // Le bouton Compartir/Partager n'avait pas de callback câblé
              // sur l'écran ouvert depuis une notification → tap inerte.
              // On fait pareil que sitter_homescreen / my_posts : on partage
              // le titre + lien deep-link vers le post.
              onShare: () {
                // v23.1.175 — Daniel : 14 crashes _Uri.resolve.
                // Manquait try/catch ici. On wrap pour ne plus crasher.
                try {
                  final text = post.body.trim().isNotEmpty
                      ? post.body.trim()
                      : 'post_card_default_share_message'.tr;
                  final postId = post.id.trim();
                  if (postId.isEmpty) {
                    // Pas de post.id → on partage juste le texte.
                    SharePlus.instance.share(ShareParams(text: text));
                    return;
                  }
                  final url = 'https://hopetsit.com/post/$postId';
                  SharePlus.instance.share(
                    ShareParams(text: '$text\n\n$url'),
                  );
                } catch (e) {
                  // Silently ignore — share failures shouldn't crash the app.
                }
              },
            ));
          }),
        ),
      ),
        ),
    );
  }
}
