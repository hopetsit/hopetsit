// v573 — FICHE PROMENEUR vue par un propriétaire.
//
// Même refonte de RENDU que la fiche gardien (`public_profile_kit.dart`) :
// bandeau dégradé vert promeneur + avatar cerclé de blanc (initiale sans
// photo, jamais d'image de catalogue), rangée de 3 tuiles, sections en cartes
// coins 20 avec icône Material dans un rond teinté, sections vides réduites à
// une ligne discrète DANS la carte, fond à petites pattes.
//
// Chargement, repository, conditions d'affichage et données : INCHANGÉS.
// Seuls changements hors rendu pur, tous sans risque :
//   · le titre de la barre affichait « Promeneur » en FRANÇAIS EN DUR → clé
//     existante `role_walker` (l'écran l'utilisait déjà plus bas) ;
//   · la ville / l'adresse (même expression qu'avant) remonte dans l'en-tête
//     au lieu d'une carte à elle seule — rien n'est perdu.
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
import 'package:hopetsit/utils/owner_fee655.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/models/walker_model.dart';
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:hopetsit/views/service_provider/send_request_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/provider_action_bar.dart';
import 'package:hopetsit/views/service_provider/widgets/cand_profile_bar655.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C
import 'package:hopetsit/services/self_profiles_service.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/service_type_translator.dart';
import 'package:hopetsit/views/service_provider/widgets/public_profile_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';

/// v23.1 part 37 — WalkerDetailScreen équivalent de ServiceProviderDetailScreen
/// pour les walkers. Affiche le profil public complet (avatar, nom, rating,
/// bio, skills, ville, langue, tarifs walking 30/60min, badge vérifié).
///
/// Utilisé quand owner clique "Voir profil promeneur" sur une candidature
/// walker dans home_quick_action_bar.
class WalkerDetailScreen extends StatefulWidget {
  final String walkerId;

  const WalkerDetailScreen({super.key, required this.walkerId});

  @override
  State<WalkerDetailScreen> createState() => _WalkerDetailScreenState();
}

class _WalkerDetailScreenState extends State<WalkerDetailScreen> {
  static const PublicProfilePalette _palette = kWalkerProfilePalette;

  WalkerModel? _walker;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadWalker();
    // v586 (point 8) — ids de mes profils (reconnaître ma propre fiche).
    SelfProfiles.refresh();
  }

  Future<void> _loadWalker() async {
    // 613 §9 (ZOE, émulateur Android) — « Réessayer » restait sur l'écran
    // d'erreur même quand le 2e chargement réussissait : l'ancienne erreur
    // n'était jamais effacée et passait avant la fiche chargée.
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repo = Get.find<WalkerRepository>();
      final walker = await repo.getWalkerProfile(widget.walkerId);
      if (mounted) {
        setState(() {
          _walker = walker;
          _loading = false;
        });
      }
    } catch (e) {
      AppLogger.logError('walker.getProfile failed', error: e);
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!_loading && _error == null && _walker != null) {
      return Scaffold(backgroundColor: AppColors.scaffold(context), body: _buildContent(context, _walker!)); // 670
    }
    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      appBar: publicProfileAppBar(
        palette: _palette,
        title: CandProfileCtx655.forProvider(widget.walkerId) != null
            ? candProfileTitle655()
            : OneLine657(child: PoppinsText(
          text: _walker?.name ?? 'role_walker'.tr,
          fontSize: 17,
          fontWeight: FontWeight.w700,
          color: Colors.white,
          maxLines: 1,
        )),
      ),
      body: PawPatternBackground(
          color: AppColors.activeRoleAccent(),
          child: SafeArea(
        bottom: false,
        child: _loading
            ? const PublicProfileSkeleton(palette: _palette)
            : _error != null
                ? PublicProfileErrorView(
                    accent: _palette.accent,
                    message: 'walker_load_error'.tr,
                    actionLabel: 'common_retry'.tr,
                    onRetry: _loadWalker,
                  )
                : _walker == null
                    ? PublicProfileErrorView(
                        accent: _palette.accent,
                        icon: Icons.person_off_rounded,
                        message: 'walker_not_found'.tr,
                      )
                    : _buildContent(context, _walker!),
      ),
        ),
    );
  }

  Widget _buildContent(BuildContext context, WalkerModel w) {
    final String language = ProfileLanguageField.nameOf670(w.language); // 670 — « fr » → « Français »
    final List<String> services =
        w.service.where((String s) => s.trim().isNotEmpty).toList();
    // v584 (25/09, point 8) — tarifs HAUT placés (sous l'en-tête, avant la
    // bio), dans SA devise, et barre du bas Réserver · dès X + Message.
    // 655 (audit 12) — tarifs affichés frais compris (sauf sa propre fiche).
    final bool self655 = SelfProfiles.isMe(widget.walkerId) ||
        SelfProfiles.isMe(w.id) ||
        !viewerPays655(viewerRoleNow());
    if (!self655) {
      unawaited(loadOwnerFee655(w.id, 'walker').then((bool fresh) {
        if (fresh && mounted) setState(() {});
      }));
    }
    final PawProviderRates providerRates = self655
        ? _ratesOf(w)
        : _ratesOf(w).withOwnerFee(ownerFeeFor655(w.id, isTop: w.isTopWalker));
    final CandProfileCtx655? cand = CandProfileCtx655.forProvider(widget.walkerId) ?? CandProfileCtx655.forProvider(w.id);
    final String city = (w.city ?? '').trim();
    final String first = w.name.split(' ').first;
    return Profile670(
      role: 'walker',
      name: w.name,
      photo: w.avatar.url,
      title: cand != null ? candProfileTitle655() : const SizedBox.shrink(),
      location: city.isNotEmpty ? city : w.address.trim(),
      verified: w.identityVerified,
      rating: w.rating,
      reviewsCount: w.reviewsCount,
      done: w.completedWalksCount,
      doneLabel: 'profiles573_stat_walks'.tr,
      heart: ProfileRet655(
        providerId: w.id,
        role: 'walker',
        name: first,
        applicationId: CandProfileCtx655.current?.providerId == w.id ? CandProfileCtx655.current?.applicationId : null,
        round670: true,
      ),
      top: <Widget>[
        ProfileVideo655(video: w.presentationVideo655, name: first, role: 'walker', providerId: w.id),
      ],
      rates: providerRates,
      total: cand?.total ?? '',
      onMeet: meetAction670(context, cand, role: 'walker', name: w.name, avatar: w.avatar.url),
      pioneerId671: w.id,
      bio: (w.bio ?? '').trim(),
      emptyBio: 'sitter_detail_no_bio'.tr,
      language: language,
      services: services.isEmpty
          ? null
          : Wrap(
              spacing: 8,
              runSpacing: 8,
              // 656 — même libellé affiché une seule fois.
              children: uniqueLabels656(services.map(translateServiceType))
                  .map<Widget>((String label) => PublicProfileTag(label: label, accent: _palette.accent))
                  .toList(),
            ),
      reviews: <Widget>[for (final dynamic r in w.reviews) _buildReviewItem(context, r)],
      // v586 (point 8, Daniel) — Réserver pour TOUS les spectateurs ; seule exception : sa propre fiche, sans barre.
      bottomBar: Obx(() => SelfProfiles.isMe(widget.walkerId) || SelfProfiles.isMe(w.id)
            ? const SizedBox.shrink(key: ValueKey<String>('provider_self_no_actions'))
            : (CandProfileCtx655.forProvider(widget.walkerId) ?? CandProfileCtx655.forProvider(w.id)) != null
                ? CandProfileBar655(
                    role: 'walker',
                    // 655 (ZOE P1 n°3) — ouvert depuis « Tes candidats ».
                    ctx: (CandProfileCtx655.forProvider(widget.walkerId) ??
                        CandProfileCtx655.forProvider(w.id))!)
                : ProviderActionBar(
                role: 'walker',
                rates: providerRates,
                onAsk671: () => askProvider671(context, target: TargetProvider620(id: w.id, role: 'walker', name: w.name, currency: w.currency.isEmpty ? 'EUR' : w.currency)),
                noRate668: !w.walkRates.any((r) => r.enabled && r.basePrice > 0),
                messageLoading: _startingChat,
                messageName: w.name, // 08/12 lot C — « Écrire à [prénom] »
                onBook: () => _book(w),
                onMessage: () => _message(w),
              )),
    );
  }

  /// v584 (25/09, point 8) — tarifs 30 min / 1 h / 2 h dans SA devise.
  PawProviderRates _ratesOf(WalkerModel w) {
    double? half, hour, two;
    for (final r in w.walkRates) {
      if (!r.enabled || r.basePrice <= 0) continue;
      if (r.durationMinutes == 30) half = r.basePrice;
      if (r.durationMinutes == 60) hour = r.basePrice;
      if (r.durationMinutes == 120) two = r.basePrice;
    }
    return PawProviderRates(
      currency: w.currency.isEmpty ? 'EUR' : w.currency,
      role: 'walker',
      halfHour: half,
      hourly: hour,
      twoHours: two,
      // 667 — facturé en réservation directe : montré sur la fiche aussi.
      extraPet: w.extraPetRate > 0 ? w.extraPetRate : null,
    );
  }

  void _book(WalkerModel w) {
    if ((SecureTokenStore.currentToken() ?? '').isEmpty) {
      SignupWallSheet.show(trigger: 'booking', name: w.name, recommendedRole: 'pet_owner');
      return;
    }
    final r = _ratesOf(w);
    // v586 (point 8) — gardien / promeneur : bascule vers le profil
    // propriétaire d'abord (dialogue maison), puis MÊME écran pré-rempli.
    runAsOwner(context, providerName: w.name, forMessage: false, then: () => Get.to(() => SendRequestScreen(
          serviceProviderName: w.name,
          serviceProviderId: widget.walkerId,
          serviceProviderRole: 'walker',
          walkerHalfHourRate: r.halfHour,
          walkerHourlyRate: r.hourly,
          currencyCode: r.currency,
          initialServiceType: 'dog_walking',
          preselectFirstPet: true,
        )));
  }

  bool _startingChat = false;

  /// Message au promeneur (propriétaire) : même route que depuis la carte.
  Future<void> _message(WalkerModel w) async {
    if ((SecureTokenStore.currentToken() ?? '').isEmpty) {
      SignupWallSheet.show(trigger: 'booking', name: w.name, recommendedRole: 'pet_owner');
      return;
    }
    if (_startingChat) return;
    // v586 (point 8) — gardien / promeneur : avec son profil propriétaire.
    final String role = viewerRoleNow();
    if (role.isNotEmpty && role != 'owner') {
      await runAsOwner(
        context,
        providerName: w.name,
        forMessage: true,
        then: () => openOwnerChatWithProvider(
          providerId: widget.walkerId,
          providerRole: 'walker',
          providerName: w.name,
          providerAvatar: w.avatar.url,
        ),
      );
      return;
    }
    setState(() => _startingChat = true);
    try {
      // 08/12 (ZOE, lot C) — chemin unique (fil existant, double appui, étape
      // manquante expliquée avec « Envoyer une demande »).
      await ChatOpen0812.open(
        context: context,
        peerId: widget.walkerId,
        peerRole: 'walker',
        peerName: w.name,
        peerAvatar: w.avatar.url,
        viewerRole: 'owner',
        onSendRequest: () => _book(w),
      );
    } finally {
      if (mounted) setState(() => _startingChat = false);
    }
  }

  Widget _buildReviewItem(BuildContext context, dynamic review) {
    String asStr(dynamic v) => v == null ? '' : v.toString();
    final Map<dynamic, dynamic> reviewMap =
        review is Map ? review : const <dynamic, dynamic>{};
    final Map<dynamic, dynamic> reviewerMap = reviewMap['reviewer'] is Map
        ? reviewMap['reviewer'] as Map<dynamic, dynamic>
        : const <dynamic, dynamic>{};
    final String reviewerName = asStr(reviewMap['reviewerName']).isNotEmpty
        ? asStr(reviewMap['reviewerName'])
        : asStr(reviewerMap['name']);
    final String reviewerImage = asStr(reviewMap['reviewerImage']).isNotEmpty
        ? asStr(reviewMap['reviewerImage'])
        : asStr(reviewerMap['avatar']);
    final double rating = (reviewMap['rating'] as num?)?.toDouble() ?? 0.0;
    final String displayName = reviewerName.trim().isNotEmpty
        ? reviewerName.trim()
        : 'sitter_detail_anonymous_reviewer'.tr;

    return PublicProfileReviewCard(
      name: displayName,
      imageUrl: reviewerImage,
      rating: rating,
      comment: asStr(reviewMap['comment']),
      date: _reviewDate(context, reviewMap['createdAt']),
      raw667: reviewMap,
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

  // v472 — Daniel : nouveaux paliers walking « 30 min / 1h / 2h » (fini le
  // 60/90/120). Libellé court et NEUTRE (h/min universels, pas besoin d'i18n)
  // au lieu de « Promenade X min » en dur FR.
}
