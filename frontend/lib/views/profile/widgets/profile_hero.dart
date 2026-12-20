// v565 — Daniel (18/09, captures des 3 en-têtes de profil) : « les trois
// cadres : modernise, garde les couleurs du service mais égalise, modernise et
// fais tout plus beau, même le compteur d'abonnement ».
//
// Un SEUL widget [ProfileHero] pour les 3 écrans de profil (owner / sitter /
// walker) : exactement la même structure, seule la couleur du dégradé change.
//   1. rangée du haut : chip de rôle en verre (logo + libellé), badge KYC
//      (prestataires), cloche en verre avec badge rouge (ProfileNotificationBell)
//   2. avatar rond 96 à anneau blanc + bouton caméra du rôle ; nom Poppins 26 ;
//      pilule « ● Disponible · service » (prestataires, point vert/gris selon
//      la dispo RÉELLE du jour) ou pilule animal principal (propriétaire,
//      tap → fiche animal, « + Ajouter un animal » s'il n'y en a pas)
//   3. badges d'abonnement redessinés (ActiveBenefitsRow en mode hero)
//   4. rangée de 3 statistiques en tuiles de verre, toutes cliquables.
import 'package:hopetsit/utils/note671.dart';
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/widgets/role_chip.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';

import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/my_pets_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/views/booking/bookings_history_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/utils/pet_species_color.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_profile_screen.dart';
import 'package:hopetsit/views/pet_sitter/profile/availability_calendar_screen.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/profile/widgets/profile_categories.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667;
import 'package:hopetsit/views/profile/widgets/my_profiles_card.dart';
import 'package:hopetsit/views/profile/widgets/profile_notification_bell.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart' show ProfileSheetHandle, showProfileSheet;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show RoundButton667;
import 'package:hopetsit/widgets/active_benefits_row.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/my_kyc_verified_badge.dart';
import 'package:hopetsit/widgets/paw_rank611.dart';
import 'package:hopetsit/services/app_log655.dart';


class ProfileHero extends StatelessWidget {
  const ProfileHero({
    super.key,
    required this.role,
    required this.userName,
    required this.profileImageUrl,
    required this.profile,
    required this.onCamera,
    this.isUploadingImage,
  });

  /// 'owner' | 'sitter' | 'walker'.
  final String role;
  final RxString userName;
  final RxString profileImageUrl;
  final Rxn<ProfileModel> profile;
  /// Caméra = changer la photo (fonction conservée telle quelle par écran).
  final VoidCallback onCamera;
  /// Spinner pendant l'envoi de la photo (le contrôleur sitter n'en a pas).
  final RxBool? isUploadingImage;

  // ── Palette par rôle (dégradés imposés) ────────────────────────────────
  Color get _accent => AppColors.roleAccent(role);

  // v576 — UNE seule source de libellé pour toute l'app (`roleLabelKey`),
  // 9 langues, sans franglais. Les anciennes clés `role_pet_*` divergeaient
  // de celles de la pastille `RoleChip` : deux mots pour le même rôle.
  String get _roleLabel => roleLabelKey(role).tr;

  @override
  Widget build(BuildContext context) {
    // 667 (ZOE) — l'en-tête passe sous l'heure du téléphone : dégradé du
    // profil → heure BLANCHE, iOS et Android (utils/status_bar667.dart). Le
    // voile posé au défilement (ScrollVeil656) reprend la main dès qu'il couvre.
    return StatusBar667.region(
      style: StatusBar667.colored(),
      child: _hero(context),
    );
  }

  /// 667 (maquette « profil », 16/12) — en-tête COURT : photo, nom, rôle (un
  /// appui = changer de profil), fusée (PawBoost) et cloche. Les chiffres, le
  /// rang et les accès sont dans « Compte et profils » ([ProfileStats667]).
  Widget _hero(BuildContext context) {
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        gradient: D667.of(_accent).gradient,
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(D667.rHero)),
      ),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 12, 18),
          child: Row(
            children: [
              _avatar(),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Obx(() => OneLine657(
                          child: Text(
                            userName.value.isEmpty ? _roleLabel : userName.value,
                            maxLines: 1,
                            style: pop667(size: 19, color: Colors.white),
                          ),
                        )),
                    const SizedBox(height: 5),
                    Semantics(
                      button: true,
                      label: 'dz667_switch'.tr,
                      child: GestureDetector(
                        key: const ValueKey<String>('hero667_switch'),
                        behavior: HitTestBehavior.opaque,
                        onTap: () => showMyProfiles667(context),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Flexible(child: _roleChip()),
                            const Icon(Icons.keyboard_arrow_down_rounded, size: 20, color: Colors.white),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 6),
              RoundButton667(
                key: const ValueKey<String>('hero667_boost'),
                icon: Icons.rocket_launch_rounded,
                label: 'dz667_boost'.tr,
                accent: _accent,
                size: 42,
                background: Colors.white.withValues(alpha: 0.20),
                foreground: Colors.white,
                onTap: () => Get.to(() => const CoinShopScreen()),
              ),
              const SizedBox(width: 4),
              ProfileNotificationBell(role: role),
            ],
          ),
        ),
      ),
    );
  }

  /// v576 — la pastille de rôle vient du widget PARTAGÉ (`RoleChip`), variante
  /// « verre » pour le bandeau en dégradé. Avant, l'en-tête redessinait sa
  /// propre pilule avec d'autres libellés.
  Widget _roleChip() =>
      RoleChip(role: role, variant: RoleChipVariant.glass);

  /// Avatar rond 96 à anneau blanc + bouton caméra du rôle.
  Widget _avatar() {
    const double size = 60;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Obx(() {
          final url = profileImageUrl.value;
          final uploading = isUploadingImage?.value ?? false;
          return Container(
            width: size,
            height: size,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: Colors.white.withValues(alpha: 0.22),
              border: Border.all(color: Colors.white, width: 2.5),
            ),
            child: ClipOval(
              child: uploading
                  ? Center(
                      child: SizedBox(
                        width: 22,
                        height: 22,
                        child: const CircularProgressIndicator(
                          strokeWidth: 2.5,
                          valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                        ),
                      ),
                    )
                  : url.isNotEmpty
                      // v592 — « ça clignote sur mon profil » : par défaut la
                      // photo arrive en fondu de 0,5 s pendant que l'icône
                      // s'efface en 1 s (deux images superposées qui
                      // « tremblent »), et un changement d'adresse repassait
                      // par l'icône. Fondu court, UNE fois ; l'ancienne photo
                      // reste affichée tant que la nouvelle n'est pas prête.
                      ? CachedNetworkImage(
                          imageUrl: url,
                          fit: BoxFit.cover,
                          memCacheWidth: 300,
                          fadeInDuration: const Duration(milliseconds: 180),
                          fadeOutDuration: Duration.zero,
                          placeholderFadeInDuration: Duration.zero,
                          useOldImageOnUrlChange: true,
                          placeholder: (_, __) => _avatarFallback(),
                          errorWidget: (_, __, ___) => _avatarFallback(),
                        )
                      : _avatarFallback(),
            ),
          );
        }),
        Positioned(
          bottom: -2,
          right: -2,
          child: GestureDetector(
            // 657 — clé stable pour le banc (aucun effet à l'écran).
            key: const ValueKey<String>('hero657_camera'),
            onTap: onCamera,
            behavior: HitTestBehavior.opaque,
            child: Container(
              width: 24,
              height: 24,
              decoration: BoxDecoration(
                color: _accent,
                shape: BoxShape.circle,
                border: Border.all(color: Colors.white, width: 2),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.shadow(0.22),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: const Icon(Icons.camera_alt_rounded, size: 12, color: Colors.white),
            ),
          ),
        ),
      ],
    );
  }

  Widget _avatarFallback() => Center(
        child: Icon(
          role == 'walker'
              ? Icons.directions_walk_rounded
              : Icons.person_rounded,
          size: 30,
          color: Colors.white.withValues(alpha: 0.92),
        ),
      );

  static BoxDecoration _glass({double radius = 16}) => BoxDecoration(
        color: Colors.white.withValues(alpha: 0.18),
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: Colors.white.withValues(alpha: 0.30)),
      );
}

/// 667 — MON PROFIL EN CHIFFRES (« Compte et profils ») : rang, identité
/// vérifiée, disponibilité ou animal, accès en cours et les 3 chiffres qui
/// étaient dans le grand en-tête. Rien n'a été retiré.
class ProfileStats667 extends StatelessWidget {
  const ProfileStats667({super.key, required this.role, required this.profile});
  final String role;
  final Rxn<ProfileModel> profile;

  bool get _isOwner => role == 'owner';
  Color get _accent => AppColors.roleAccent(role);

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        gradient: D667.of(_accent).gradient,
        borderRadius: BorderRadius.circular(D667.rCard),
      ),
      child: Stack(
        children: [
          _paw(right: -26.w, top: -24.h, size: 130.sp, angle: 0.31, alpha: 0.10),
          Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    _isOwner ? _OwnerPetPill(accent: _accent) : _AvailabilityPill(role: role, profile: profile),
                    if (!_isOwner) const MyKycVerifiedBadge(large: true),
                    // 611 — mon rang (Chiot → Légende), verre blanc.
                    const PawMyRankPill611(),
                  ],
                ),
                const SizedBox(height: 10),
                const ActiveBenefitsRow(hero: true),
                const SizedBox(height: 10),
                _isOwner ? _ownerStats() : _providerStats(),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ── Décor ────────────────────────────────────────────────────────────
  Widget _paw({
    double? left,
    double? right,
    double? top,
    double? bottom,
    required double size,
    required double angle,
    required double alpha,
  }) =>
      Positioned(
        left: left,
        right: right,
        top: top,
        bottom: bottom,
        child: IgnorePointer(
          child: Transform.rotate(
            angle: angle,
            child: PawIconWidget(
              PawIcon.paw,
              size: size,
              color: Colors.white.withValues(alpha: alpha),
              fill: Colors.white.withValues(alpha: alpha * 0.5),
            ),
          ),
        ),
      );

  // ── Statistiques ─────────────────────────────────────────────────────
  Widget _providerStats() {
    return Row(
      children: [
        // Jours actifs (depuis createdAt) → calendrier de disponibilités.
        Obx(() {
          final created = profile.value?.createdAt;
          final days = _daysActive(created);
          return _StatTile(
            label: 'hero_stat_days'.tr,
            value: days == null ? '—' : '$days',
            onTap: () => Get.to(() => AvailabilityCalendarScreen(
                  role: role == 'walker' ? 'walker' : null,
                )),
          );
        }),
        SizedBox(width: 8.w),
        // Note : étoiles + moyenne, « Nouveau » si aucun avis → Mes avis.
        Obx(() {
          final p = profile.value;
          final count = p?.reviewsCount ?? 0;
          double avg = p?.rating ?? 0;
          if (avg <= 0) avg = p?.averageRating ?? 0;
          final isNew = count <= 0 && avg <= 0;
          return _StatTile(
            label: 'hero_stat_rating'.tr,
            value: isNew ? 'hero_rating_new'.tr : note671(avg),
            leading: isNew ? null : _Stars(rating: avg),
            onTap: () => openMyReviews(role: role, accent: _accent),
          );
        }),
        SizedBox(width: 8.w),
        // Réservations terminées → onglet Réservations.
        _CompletedBookingsTile(role: role, profile: profile),
      ],
    );
  }

  Widget _ownerStats() {
    final petsCtl = Get.isRegistered<MyPetsController>()
        ? Get.find<MyPetsController>()
        : Get.put(MyPetsController());
    final friendsCtl = Get.isRegistered<FriendController>()
        ? Get.find<FriendController>()
        : Get.put(FriendController(), permanent: true);
    return Row(
      children: [
        // v592 — « — » tant que la 1re réponse n'est pas là (au lieu d'un
        // faux « 0 » qui saute ensuite à la vraie valeur).
        Obx(() {
          final waiting = _firstLoadPending(petsCtl.isLoading, petsCtl.pets.isEmpty);
          return _StatTile(
            label: 'hero_stat_pets'.tr,
            value: waiting ? '—' : '${petsCtl.pets.length}',
            onTap: () => Get.to(() => const MyPetsScreen()),
          );
        }),
        SizedBox(width: 8.w),
        _CompletedBookingsTile(role: role, profile: profile),
        SizedBox(width: 8.w),
        Obx(() {
          final waiting =
              _firstLoadPending(friendsCtl.isLoading, friendsCtl.friends.isEmpty);
          final n = friendsCtl.friends
              .where((f) => f.status.toLowerCase() == 'accepted')
              .length;
          return _StatTile(
            label: 'hero_stat_friends'.tr,
            value: waiting ? '—' : '$n',
            onTap: () => Get.to(() => const FriendsScreen()),
          );
        }),
      ],
    );
  }

}

/// Feuille « Changer de profil » : les trois profils du compte.
Future<void> showMyProfiles667(BuildContext context) => showProfileSheet<void>(
      context,
      builder: (_) => const SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [ProfileSheetHandle(), MyProfilesCard()],
        ),
      ),
    );

/// v592 — vrai tant que la PREMIÈRE réponse d'une liste n'est pas arrivée
/// (liste vide + chargement en cours). Une fois un chargement terminé, les
/// rechargements suivants ne repassent plus par l'attente : une liste
/// réellement vide ne clignote pas « — » / « 0 » à chaque rafraîchissement.
/// Lit toujours `loading.value` (abonnement de l'Obx appelant).
final Expando<bool> _loadedOnce = Expando<bool>('hero_loaded_once');
bool _firstLoadPending(RxBool loading, bool isEmpty) {
  final busy = loading.value;
  if (!busy) _loadedOnce[loading] = true;
  return busy && isEmpty && _loadedOnce[loading] != true;
}

/// Jours actifs réels depuis l'inscription ; `null` si la date est inconnue
/// (on affiche « — » plutôt qu'un faux 0).
int? _daysActive(String? createdAt) {
  if (createdAt == null || createdAt.trim().isEmpty) return null;
  final d = DateTime.tryParse(createdAt);
  if (d == null) return null;
  final n = DateTime.now().difference(d).inDays;
  return n < 0 ? 0 : n;
}

/// ZOE P3 — réservation comptée pour le propriétaire : toutes sauf celles
/// annulées, refusées, expirées ou remboursées. Pure.
bool ownerCountsBooking655(BookingModel b) {
  final s = b.status.toLowerCase();
  return !const <String>{'cancelled', 'canceled', 'rejected', 'expired', 'refunded', 'declined'}.contains(s);
}

bool _isCompleted(BookingModel b) {
  final s = b.status.toLowerCase();
  return s == 'completed' || b.confirmationStatus == 'confirmed';
}

/// Tuile « Réservations » (terminées) : lit le contrôleur de réservations du
/// rôle s'il est monté (il l'est en permanence dans les 3 barres de
/// navigation), sinon le compteur serveur du profil. Tap → onglet Réservations.
class _CompletedBookingsTile extends StatelessWidget {
  const _CompletedBookingsTile({required this.role, required this.profile});
  final String role;
  final Rxn<ProfileModel> profile;

  @override
  Widget build(BuildContext context) {
    RxList<BookingModel>? list;
    RxBool? loading;
    if (role == 'sitter' && Get.isRegistered<SitterBookingsController>()) {
      final c = Get.find<SitterBookingsController>();
      list = c.bookings;
      loading = c.isLoading;
    } else if (role == 'walker' && Get.isRegistered<WalkerBookingsController>()) {
      final c = Get.find<WalkerBookingsController>();
      list = c.bookings;
      loading = c.isLoading;
    } else if (role == 'owner' && Get.isRegistered<BookingsController>()) {
      final c = Get.find<BookingsController>();
      list = c.bookings;
      loading = c.isLoading;
    }
    return Obx(() {
      int? n;
      if (list != null) {
        // v592 — « — » pendant le 1er chargement de la liste plutôt qu'un
        // faux « 0 » qui saute ensuite à la vraie valeur.
        final waiting =
            loading != null && _firstLoadPending(loading, list.isEmpty);
        // ZOE P3 (06/12) — propriétaire : MÊME compte que son onglet
        // Réservations (en attente de paiement comprise), pas seulement les
        // terminées (« 0 réservation » alors que l'onglet en montre 1).
        if (!waiting) {
          n = role == 'owner'
              ? list.where(ownerCountsBooking655).length
              : list.where(_isCompleted).length;
        }
      } else {
        final p = profile.value;
        if (p != null) {
          n = role == 'owner' ? p.stats.bookingsCount : p.completedServicesCount;
        }
      }
      return _StatTile(
        label: 'hero_stat_bookings'.tr,
        value: n == null ? '—' : '$n',
        // Daniel (18/09) : « après Réservations, pas de retour vers mon
        // profil » → on POUSSE l'écran (flèche retour) au lieu de changer
        // d'onglet.
        onTap: () {
          if (role == 'sitter') {
            openMainTabOr(3, () => const SitterBookingsScreen());
          } else if (role == 'walker') {
            openMainTabOr(3, () => const WalkerBookingsScreen());
          } else {
            Get.to(() => const BookingsHistoryScreen());
          }
        },
      );
    });
  }
}

/// Tuile de verre : valeur (précédée d'un éventuel widget) + libellé.
class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.label,
    required this.value,
    required this.onTap,
    this.leading,
  });
  final String label;
  final String value;
  final Widget? leading;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: Container(
          padding: EdgeInsets.symmetric(vertical: 10.h, horizontal: 6.w),
          decoration: ProfileHero._glass(radius: 16.r),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(
                height: 24.h,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (leading != null) ...[
                        leading!,
                        SizedBox(width: 4.w),
                      ],
                      OneLine657(child: InterText(
                        text: value,
                        fontSize: 18.sp,
                        fontWeight: FontWeight.w900,
                        color: Colors.white,
                        maxLines: 1,
                      )),
                    ],
                  ),
                ),
              ),
              SizedBox(height: 3.h),
              OneLine657(alignment: Alignment.center, child: InterText(
                text: label,
                fontSize: 10.5.sp,
                fontWeight: FontWeight.w700,
                color: Colors.white.withValues(alpha: 0.80),
                maxLines: 1,
                textAlign: TextAlign.center,
              )),
            ],
          ),
        ),
      ),
    );
  }
}

/// 5 petites étoiles remplies selon la moyenne (demi-étoile gérée).
class _Stars extends StatelessWidget {
  const _Stars({required this.rating});
  final double rating;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: List.generate(5, (i) {
        final IconData icon = rating >= i + 1
            ? Icons.star_rounded
            : (rating >= i + 0.5 ? Icons.star_half_rounded : Icons.star_outline_rounded);
        return Icon(icon, size: 11.sp, color: const Color(0xFFFFAB28));
      }),
    );
  }
}

/// Pilule « ● Disponible · service » des prestataires. Le point est vert si
/// le prestataire est disponible AUJOURD'HUI : la date du jour n'est pas dans
/// `unavailableDates` (GET /sitters|walkers/me/availability, même route que le
/// calendrier) et, pour un promeneur avec des jours déclarés, le jour de la
/// semaine en fait partie. Gris sinon.
class _AvailabilityPill extends StatefulWidget {
  const _AvailabilityPill({required this.role, required this.profile});
  final String role;
  final Rxn<ProfileModel> profile;

  @override
  State<_AvailabilityPill> createState() => _AvailabilityPillState();
}

class _AvailabilityPillState extends State<_AvailabilityPill> {
  bool? _blockedToday; // null = inconnu (réseau) → on suppose disponible

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      if (!Get.isRegistered<ApiClient>()) return;
      final base = widget.role == 'walker' ? '/walkers' : '/sitters';
      final resp = await Get.find<ApiClient>()
          .get('$base/me/availability', requiresAuth: true);
      if (!mounted || resp is! Map) return;
      final now = DateTime.now();
      final today = DateTime.utc(now.year, now.month, now.day);
      final blocked = ((resp['unavailableDates'] as List?) ?? const [])
          .map((e) => DateTime.tryParse(e.toString()))
          .whereType<DateTime>()
          .any((d) => DateTime.utc(d.year, d.month, d.day) == today);
      setState(() => _blockedToday = blocked);
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'profile_hero', error: e, stack: st);
      // best-effort : on garde l'état « inconnu ».
    }
  }

  static const _dayKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

  @override
  Widget build(BuildContext context) {
    final service = widget.role == 'walker'
        ? 'hero_service_walk'.tr
        : 'hero_service_sit'.tr;
    return Obx(() {
      final days = widget.profile.value?.availableDays ?? const <String>[];
      final todayKey = _dayKeys[DateTime.now().weekday - 1];
      final dayOk = days.isEmpty ||
          days.any((d) => d.toLowerCase().startsWith(todayKey));
      final available = dayOk && _blockedToday != true;
      final label = available
          ? 'hero_status_available'.tr
          : 'hero_status_unavailable'.tr;
      return _HeroPill(
        leading: Container(
          width: 8.w,
          height: 8.w,
          decoration: BoxDecoration(
            color: available ? const Color(0xFF4BCF81) : const Color(0xFFB8CFFF),
            shape: BoxShape.circle,
            boxShadow: available
                ? [
                    BoxShadow(
                      color: const Color(0xFF4BCF81).withValues(alpha: 0.7),
                      blurRadius: 6,
                    )
                  ]
                : null,
          ),
        ),
        text: '$label · $service',
      );
    });
  }
}

/// Pilule animal principal du propriétaire : « 🐶 Rex · Golden Retriever »
/// (tap → fiche animal ; « +N » si d'autres animaux), ou « + Ajouter un animal ».
class _OwnerPetPill extends StatelessWidget {
  const _OwnerPetPill({required this.accent});
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final petsCtl = Get.isRegistered<MyPetsController>()
        ? Get.find<MyPetsController>()
        : Get.put(MyPetsController());
    return Obx(() {
      final pets = petsCtl.pets;
      // v592 — « Ajouter un animal » s'affichait le temps que la liste
      // arrive, puis laissait place à « Rex · Golden » : faux contenu + saut.
      // Pendant la 1re réponse, une pilule de verre VIDE de même hauteur.
      if (_firstLoadPending(petsCtl.isLoading, pets.isEmpty)) {
        return _HeroPill(
          leading: SizedBox(width: 14.sp, height: 14.sp),
          text: '            ',
        );
      }
      if (pets.isEmpty) {
        return _HeroPill(
          leading: Icon(Icons.add_rounded, size: 14.sp, color: Colors.white),
          text: 'hero_add_pet'.tr,
          onTap: () => Get.to(() => const MyPetsScreen()),
        );
      }
      final PetModel p = pets.first;
      final extra = pets.length > 1 ? '  +${pets.length - 1}' : '';
      final breed = p.breed.trim();
      final text = breed.isEmpty ? '${p.petName}$extra' : '${p.petName} · $breed$extra';
      return _HeroPill(
        leading: p.avatar.url.isNotEmpty
            ? CircleAvatar(
                onBackgroundImageError: netImageOnError620, // 620
                radius: 9.r,
                backgroundColor: const Color(0xFFFFE7D7),
                backgroundImage: CachedNetworkImageProvider(p.avatar.url),
              )
            : PawIconWidget(petSpeciesPawIcon(p.category), size: 14.sp, color: Colors.white, fill: Colors.white.withValues(alpha: 0.3)),
        text: text,
        onTap: () => Get.to(() => PetProfileScreen(
              pet: p,
              accent: petSpeciesColor(p.category),
            )),
      );
    });
  }
}

/// Pilule de verre commune (statut prestataire / animal propriétaire).
class _HeroPill extends StatelessWidget {
  const _HeroPill({required this.leading, required this.text, this.onTap});
  final Widget leading;
  final String text;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: EdgeInsets.fromLTRB(10.w, 5.h, 12.w, 5.h),
        decoration: ProfileHero._glass(radius: 999),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            leading,
            SizedBox(width: 7.w),
            Flexible(
              // 657 — « Mia · Europäisch Kurzh… » : le texte se réduit pour
              // tenir dans la pastille, il n'est plus coupé. (Une 2e ligne
              // ferait sauter la hauteur de l'en-tête à l'arrivée de l'animal.)
              child: OneLine657(child: InterText(
                key: const ValueKey<String>('hero657_pet_pill'),
                text: text,
                fontSize: 12.5.sp,
                fontWeight: FontWeight.w800,
                color: Colors.white,
                maxLines: 1,
              )),
            ),
            if (onTap != null) ...[
              SizedBox(width: 4.w),
              Icon(Icons.chevron_right_rounded,
                  size: 14.sp, color: Colors.white.withValues(alpha: 0.85)),
            ],
          ],
        ),
      ),
    );
  }
}
