import 'package:hopetsit/views/shared/my_price665.dart';
import 'package:hopetsit/widgets/todo_card661.dart' show TodoCard661;
import 'package:hopetsit/utils/apply_pets655.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'dart:async';
import '../../utils/provider_distance655.dart';
import '../../utils/apply_distance617.dart'; // 663 — limite de candidature donnée par le serveur, refus expliqué
import '../../services/home_position663.dart'; // 663 — position + commune envoyées au serveur, profil local à jour
import 'package:hopetsit/widgets/net_image620.dart';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform, TargetPlatform, kDebugMode;
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/paw_rank611.dart';
import 'package:hopetsit/widgets/paw_pins618.dart';
import 'package:hopetsit/views/map/widgets/walk_premium664.dart';
import 'package:hopetsit/views/map/widgets/pawmap_route611.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/rate646.dart';
import 'package:hopetsit/views/shared/rate_sheet646.dart';
import 'package:hopetsit/views/shared/photo_nudge644.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/map_report_controller.dart';
import 'package:hopetsit/controllers/paw_map_controller.dart';
import 'package:hopetsit/controllers/pawspot_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/map_poi_model.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/models/map_report_model.dart';
import 'package:hopetsit/models/nearby_request_model.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/opening_hours.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:url_launcher/url_launcher.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:share_plus/share_plus.dart';
import 'dart:io';
import 'package:image_picker/image_picker.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/pawmap_theme.dart';
import 'package:hopetsit/views/booking/bookings_history_screen.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/views/map/pawmap_start657.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/friends/people_live_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/video655.dart' show PresentationVideo655, kEvPawMapVideoPlayed655;
import 'package:hopetsit/widgets/video655_owner.dart' show showVideoSheet655;
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/map/pawmap_osm_tiles.dart';
import 'package:hopetsit/views/map/alerts_screen.dart';
import 'package:hopetsit/views/map/pawmap_camera_memory.dart';
import 'package:hopetsit/views/map/pawspot_sheets.dart';
import 'package:hopetsit/views/map/widgets/create_report_sheet.dart';
import 'package:hopetsit/views/map/widgets/paw_rail_button.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/map/widgets/pawmap_boost642.dart';
import 'package:hopetsit/views/map/widgets/pawmap_zoom616.dart';
import 'package:hopetsit/views/map/widgets/pawmap_placeholder.dart';
import 'package:hopetsit/views/map/pawmap_snapshot.dart';
import 'package:hopetsit/views/map/pawmap_help_screen.dart';
import 'package:hopetsit/views/map/pawmap_member_profile_route.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/utils/from_rate620.dart';
import 'package:hopetsit/utils/owner_fee655.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/map/widgets/pawmap_units657.dart';
import 'package:hopetsit/views/map/widgets/pawmap_hours657.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart' show isDefaultPostBody655;
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/utils/services620.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:hopetsit/views/map/widgets/pawmap_sheets.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/views/map/widgets/pawmap_rail.dart';
import 'package:hopetsit/views/map/widgets/pawmap_everyone607.dart';
import 'package:hopetsit/views/map/pawmap_probe607.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush607.dart';
import 'package:hopetsit/views/map/widgets/pawmap_catch613.dart'; // 613 — fête de la peluche
import 'package:hopetsit/views/map/widgets/pawmap_report_pin613.dart'; // 613 — jamais de rond vide
import 'package:hopetsit/views/map/widgets/pawmap_alerts613.dart'; // 613 — alertes 4b + 4c
import 'package:hopetsit/views/map/widgets/pawmap_walkcam610.dart';
import 'package:hopetsit/views/map/widgets/pawmap_spots610.dart';
import 'package:hopetsit/views/boost/pawspot_leaderboard_screen.dart' show PawspotLeaderboardScreen;
import 'package:hopetsit/views/map/widgets/pawmap_layout607.dart';
import 'package:hopetsit/views/map/widgets/pawmap_jewel.dart';
import 'package:hopetsit/views/map/widgets/pawmap_walk_jewel.dart';
import 'package:hopetsit/views/map/widgets/pawmap_walk_badge.dart';
import 'package:hopetsit/views/map/widgets/pawmap_focus_card.dart';
import 'package:hopetsit/views/map/widgets/pawmap_buttons.dart';
import 'package:hopetsit/views/map/widgets/pawmap_sheet.dart';
import 'package:hopetsit/views/map/widgets/pawmap_discreet.dart';
import 'package:hopetsit/views/map/widgets/pawmap_overlap607.dart';
import 'package:hopetsit/views/map/widgets/pawmap_layout622.dart';
import 'package:hopetsit/views/map/widgets/pawmap_anchor625.dart';
import 'package:hopetsit/views/map/widgets/pawmap_cluster626.dart';
import 'package:hopetsit/views/map/widgets/pawmap_ring2610.dart';
import 'package:hopetsit/views/map/widgets/pawmap_follow612.dart';
import 'package:hopetsit/views/map/widgets/pawmap_friends610.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart';
import 'package:hopetsit/services/map_prefs_service.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart' show pawTabBarTotalHeight, pawTabBarUsefulHeight, kPawTabBarSideMargin;
import 'package:hopetsit/views/map/pawmap_friend_focus.dart';
import 'package:hopetsit/views/map/pawmap_friends_layer.dart';
import 'package:hopetsit/views/map/pawmap_person.dart';
import 'package:hopetsit/views/map/widgets/pawmap_subscriptions_section.dart';
import 'package:hopetsit/widgets/active_benefits_row.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/pawmap_header_badge.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/quick_walk_button_3110.dart'; // 631 (PAM-C)
import 'package:hopetsit/services/open_on_prefs_3110.dart' show OpenOnPrefs3110, QuickWalkSide3110; // 631
import 'package:hopetsit/views/map/widgets/pawmap_signal.dart';
import 'package:hopetsit/views/map/widgets/pawmap_announcement.dart';
import 'package:hopetsit/views/map/pawmap_camera605.dart';
import 'package:hopetsit/views/map/widgets/pawmap_live_sheet.dart';
import 'package:hopetsit/views/map/pawmap_live_walk0912.dart'; // 09/12 (lot H)
import 'package:hopetsit/views/map/pawmap_signals0912.dart'; // 09/12 (PAM, lot G)
import 'package:hopetsit/utils/suivi661.dart' show ProviderApps661; // 663 (D3) — mes candidatures
import 'package:hopetsit/services/app_log655.dart';

/// 649 — le point bleu natif de Google : seulement tant que « Moi » n'est pas
/// posé (612), jamais dans les sondes (625), et jamais pendant l'écran
/// « Demande publiée » (il ouvre la fenêtre système « position », qui passait
/// devant la question des notifications).
bool pawNativeDotEnabled649({
  required bool hasMe,
  required bool debugOff,
  required bool deferred,
}) =>
    !hasMe && !debugOff && !deferred;

/// PawMap — Phase 2 Couche 1 (POIs) + Phase 3 Couche 2 (reports 48h).
///
/// - Chips at the top filter by layer (POIs / Reports / all) and by category.
/// - POI markers are static; Report markers carry a live TTL countdown.
/// - FAB "Signaler" is Premium-gated: tapping when free opens the upsell
///   snackbar, tapping when Premium opens the CreateReportSheet.
class PawMapScreen extends StatefulWidget {
  // v23.1 part 213 — Daniel : "si tu clic dessus sa te montre sur la map"
  // (alertes). On accepte un center initial pour atterrir centré sur un
  // report précis. Null → comportement par défaut (centrer sur le user).
  //
  // v23.1 part 240 — Daniel : "quand on met voir la carte pour quoi tu met
  // suivre balade une nouvelle map au lieu dutiliser la paw map et je vois
  // le halo vert si c un walker ou halo bleu si c un sitter". Ajout de
  // focusUserId/Role/Name : quand un chat ouvre la PawMap, on passe ces
  // params pour injecter une FriendPosition synthetique dans le service
  // LiveMapService → le halo vert/bleu se dessine automatiquement (cf
  // _buildHaloCircles plus bas qui lit _liveMap.friendPositions).
  //
  // v552 — Daniel : « quand on partage un lien, que ça tombe sur la chose
  // précise ». Un lien /spot/<id> ou /alert/<id> ouvre désormais la carte
  // CENTRÉE sur l'élément, avec sa fiche ouverte — au lieu d'atterrir sur
  // une carte générique.
  /// 616 — crochets de MESURE (tests d'intégration seulement, `kDebugMode`) :
  /// le contrôleur de la carte, chaque liste de marqueurs remise à Google
  /// Maps, et la durée de la dernière construction des marqueurs.
  static GoogleMapController? debugMapController616;
  /// 625 — (tests) position GPS connue, centre de la carte, couche Moi.
  static Map<String, Object?> Function()? debugState625;
  /// 625 — (tests) sans le point bleu natif de Google : sa fenêtre système
  /// « Autoriser la position ? » couvrirait la capture du cas « refusé ».
  static bool debugNoNativeDot625 = false;
  static void Function(Set<Marker> markers)? debugMarkersTap616;
  static int debugLastBuildUs616 = 0;
  /// 622 — ids des épingles qui portent un prix (bulle ou étiquette), et
  /// ouverture de la fiche courte (false) / feuille (true) de la 1re demande
  /// visible. Mesure seulement (`kDebugMode`).
  static final Set<String> debugPricedIds622 = <String>{};
  static Future<String?> Function(bool sheet)? debugRequestTap622;
  static LatLng? Function()? debugFirstRequestPos622;
  /// 622 — boîtes posées par la simulation (px relatifs au centre), par id.
  static final Map<String, Rect> debugLayout622 = <String, Rect>{};
  /// 623 — (tests) rôles de chaque rond posé, taille de chaque groupe, et
  /// segments de la bulle posée.
  static final Map<String, List<String>> debugRoles2610 = <String, List<String>>{};
  static final Map<String, int> debugCluster2610 = <String, int>{};
  /// 626 — dernier toucher de groupe (mesure : zoom de départ / d'arrivée).
  static Map<String, Object?>? debugTap626;
  static final Map<String, Set<String>> debugSigns2610 = <String, Set<String>>{};
  static List<String> debugBubble2610 = const <String>[];
  static void Function(bool night)? debugNight2610;
  /// 623 — (tests) nombre de reconstructions RÉELLES des marqueurs.
  static int debugBuilds2610 = 0;
  /// 625 — nombre de ronds / groupes masqués faute de place (≤ 12 pt).
  static int debugHidden625 = 0;
  /// 625 — (tests) écart (pt) entre position affichée et position réelle
  /// de chaque rond / groupe posé (id du marqueur).
  static final Map<String, double> debugGap625 = <String, double>{};
  /// 642 — (tests) décalage (px) posé sur chaque pastille PawBoost seule
  /// (id du profil) : simulation + placement « à côté du groupe ».
  static final Map<String, Offset> debugBoostShift642 = <String, Offset>{};

  const PawMapScreen({
    super.key,
    this.initialLat,
    this.initialLng,
    this.initialZoom,
    this.focusUserId,
    this.focusUserRole,
    this.focusUserName,
    this.focusUserAvatar,
    this.focusSpotId,
    this.focusReportId,
    this.routeToLat,
    this.routeToLng,
  });
  final double? initialLat;
  final double? initialLng;
  final double? initialZoom;
  final String? focusUserId;
  final String? focusUserRole; // 'walker' | 'sitter' | 'owner'
  final String? focusUserName;
  /// v599 — photo du contact suivi (le rond n'est jamais vide, même avant la
  /// première position reçue).
  final String? focusUserAvatar;
  /// Id d'un PawSpot partagé : la carte s'y centre et ouvre sa fiche.
  final String? focusSpotId;
  /// Id d'un signalement (ou SOS) partagé : même principe.
  final String? focusReportId;
  /// v559 — Daniel : « que les nouvelles fonctionnalités marchent aussi pour
  /// le suivi, les adresses… ». Un autre écran (ami en direct, balade suivie,
  /// adresse partagée dans le chat) ouvre la carte AVEC un itinéraire déjà
  /// lancé vers ce point (modes à pied / vélo / voiture + virages).
  final double? routeToLat;
  final double? routeToLng;

  @override
  State<PawMapScreen> createState() => _PawMapScreenState();
}

class _PawMapScreenState extends State<PawMapScreen>
    with WidgetsBindingObserver {
  /// v584 — LE contrôleur de LA carte (une seule GoogleMap depuis la fusion
  /// du lot C : plus de calque agrandi avec son propre contrôleur).
  final Completer<GoogleMapController> _mapCtl = Completer();
  // v603 — la photo PAR-DESSUS la carte au démarrage (plafond dur 800 ms).
  final PawMapLaunchCover _cover = PawMapLaunchCover();
  bool _firstIdleSeen = false;
  late final PawMapController _poiController;
  late final MapReportController _reportController;
  late final FriendController _friendController;
  late final LiveMapService _liveMap;
  // v23.1 part 249 — service marker custom avec photo profil + ring.
  /// v584 — cache des épingles de la légende (dessinées une fois) + photos.
  late final PawMapPinCache _pins;
  // Paris fallback by default — guarantees the GoogleMap widget always has
  // a camera position on the very first frame, even before geolocation
  // resolves. This fixes the "need to tap twice to see the map" bug caused
  // by IndexedStack keeping the screen built-but-hidden.
  /// v577 — Daniel : « des fois quand tu ouvres la carte ça te met à Paris
  /// avant ta position ». La carte partait TOUJOURS de Paris en dur, puis
  /// sautait sur la vraie position dès que le GPS répondait — plusieurs
  /// secondes sur un téléphone lent, et le saut se revoyait à chaque fois que
  /// l'écran était reconstruit. On repart maintenant du DERNIER endroit
  /// regardé, enregistré sur l'appareil ; Paris ne sert plus qu'au tout
  /// premier lancement, avant toute position connue.
  /// v584 (lot C, légende validée le 23/09) — le ZOOM est retenu avec le
  /// centre, et Paris n'est plus qu'un ultime repli : avant toute position
  /// connue, on part de la ville du profil (coordonnées enregistrées à
  /// l'inscription) — donc jamais « Paris » pour quelqu'un de Dallas.
  LatLng _currentCenter = _restoreLastCenter();

  /// 625 — vrai si la carte s'est ouverte sur un endroit réellement regardé
  /// (mémoire de l'appareil, hors repli Paris).
  bool _centerTrusted625 = _restoreHadMemory625();

  /// 625 — position du PROFIL, posée quand le GPS ne répond pas : le rond
  /// « Moi » y est dessiné (avant : aucun rond, captures de l'Oppo).
  /// Posée DÈS l'ouverture (avant même la réponse du GPS, qui peut prendre
  /// 23 s sur un téléphone qui ne répond pas) ; le GPS la remplace.
  LatLng? _meFallback625 = _profileCenter625();

  static bool _restoreHadMemory625() {
    try {
      return PawMapCameraMemory.savedCenter(GetStorage().read(_kLastCenterKey)) != null;
    } catch (_) {
      return false;
    }
  }

  static LatLng? _profileCenter625() {
    try {
      return PawMapCameraMemory.profileCenter(
          GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile));
    } catch (_) {
      return null;
    }
  }

  /// 625 — le GPS n'a rien donné : « Moi » sur la position du profil, et la
  /// carte y va si elle n'est pas déjà sur un endroit regardé (jamais Paris
  /// pour quelqu'un d'Espagne).
  void _onNoGps625({bool retry = true}) {
    if (kDebugMode) LocationService.debugTrace625.add('carte: aucun GPS -> repli profil');
    if (!mounted || _userPosition != null) return;
    final prof = _profileCenter625();
    if (prof == null) {
      // Profil pas encore en mémoire (inscription toute fraîche) : 1 essai de plus.
      if (retry) {
        Timer(const Duration(seconds: 6), () => _onNoGps625(retry: false));
      }
      return;
    }
    setState(() => _meFallback625 = prof);
    final bool focus = (widget.initialLat != null && widget.initialLng != null) ||
        _friendFocusRequested ||
        _explicitStart ||
        _userMovedMap ||
        _followUserId != null;
    if (focus) return;
    final target = PawMapCameraMemory.noGpsCenter(
        trustedMemory: _centerTrusted625, profile: prof);
    if (target == null) return;
    _currentCenter = target;
    _centerTrusted625 = true;
    _saveLastCamera(target, _zoomLevel);
    final double z = PawMapCameraMemory.launchZoom(_zoomLevel);
    unawaited(_activeMapCtl().then((ctl) async {
      try {
        await ctl?.moveCamera(CameraUpdate.newLatLngZoom(target, z));
      } catch (_) {/* carte pas prête : la position suivra au 1er arrêt */}
    }));
    unawaited(_reloadAtCenter());
  }

  static const String _kLastCenterKey = 'pawmap_last_center';

  /// Règles pures dans `PawMapCameraMemory` (testées) ; ici on ne fait que
  /// lire le stockage local.
  static LatLng _restoreLastCenter() {
    dynamic raw;
    Map<String, dynamic>? profile;
    try {
      raw = GetStorage().read(_kLastCenterKey);
      profile = GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile);
    } catch (_) {/* stockage indisponible : repli */}
    return PawMapCameraMemory.centerFrom(raw, profile);
  }

  static double _restoreLastZoom() {
    dynamic raw;
    try {
      raw = GetStorage().read(_kLastCenterKey);
    } catch (_) {/* stockage indisponible */}
    return PawMapCameraMemory.zoomFrom(raw);
  }

  // ─── v601 — photo de la carte (affichage instantané) ─────────────────────

  Widget _buildSnapshotLayer() => Obx(() {
        final bool shown = _snapshotShown.value;
        final PawMapSnapshotMeta? m = _snapshot;
        if (!shown || m == null) return const SizedBox.shrink();
        return IgnorePointer(
          child: Image.file(
            File(m.path),
            key: const ValueKey<String>('pawmap_snapshot_image'),
            fit: BoxFit.cover,
            gaplessPlayback: true,
            excludeFromSemantics: true,
            filterQuality: FilterQuality.medium,
            errorBuilder: (_, __, ___) => const SizedBox.shrink(),
          ),
        );
      });

  /// Photo de la dernière carte, choisie au lancement (null = pas de photo :
  /// le fond « Carte en préparation… » reste le repli).
  PawMapSnapshotMeta? _snapshot;
  final RxBool _snapshotShown = false.obs;
  DateTime? _lastSnapshotAt;
  Timer? _snapshotTimer;

  /// Ouverture demandée ailleurs (lien, ville, ami) : la caméra ne part pas
  /// de la photo.
  bool _explicitStart = false;

  static String _snapshotUid() {
    try {
      final p =
          GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile);
      return (p?['_id'] ?? p?['id'] ?? p?['userId'] ?? '').toString();
    } catch (_) {
      return '';
    }
  }

  static double _screenAspect() {
    try {
      final v = WidgetsBinding.instance.platformDispatcher.views.first;
      final s = v.physicalSize;
      return s.height > 0 ? s.width / s.height : 0;
    } catch (_) {
      return 0;
    }
  }

  void _initSnapshot() {
    final bool explicit = _explicitStart ||
        _friendFocusRequested ||
        (widget.initialLat != null && widget.initialLng != null) ||
        widget.initialZoom != null;
    if (explicit) return;
    final m = PawMapSnapshotStore.readSync();
    if (!PawMapSnapshotRules.usable(
      m,
      now: DateTime.now(),
      target: _currentCenter,
      night: _nightMode.value,
      satellite: _mapType != MapType.normal,
      uid: _snapshotUid(),
      aspect: _screenAspect(),
    )) {
      return;
    }
    // Caméra initiale = celle de la photo : les tuiles la recouvrent pile.
    _snapshot = m;
    _currentCenter = m!.center;
    _zoomLevel = m.zoom;
    _idleZoom = _zoomLevel;
    _snapshotShown.value = true;
    // v603 — la même photo aussi PAR-DESSUS (le gris opaque d'iOS).
    if (!pawMap603NoCover) _cover.show();
  }

  // ── 657 — la carte ne charge ses données et ne lance ses minuteries que
  // quand elle est demandée (onglet affiché, lien, notification, Balade).
  // Avant : montée 300 ms après l'accueil, elle lançait tout de suite ses
  // lectures (lieux, signalements, demandes, membres proches, membres du
  // monde, amis, famille, avantages, position…) et ses minuteries, même sous
  // l'écran « Demande publiée ». La VUE de la carte reste montée d'avance
  // (aucune attente à l'ouverture, v596/v603) : seules les données attendent.
  // `--dart-define=PERF657=off` : tout part au montage, comme en 656.
  bool _started657 = true;
  bool _startQueued657 = false;

  bool _tabVisibleAtInit657() {
    try {
      return TickerMode.getValuesNotifier(context).value.enabled;
    } catch (_) {
      return true;
    }
  }

  /// Un lien, une notification ou un autre écran attend déjà la carte.
  bool _requestedAtInit657() {
    final at = pawMapExplicitOpenAt;
    return pawMapOpenOnMount ||
        requestedTab.value == kPawMapTabIndex ||
        currentMainTab.value == kPawMapTabIndex ||
        pawMapPendingRoute.value != null ||
        pawMapPendingCenter.value != null ||
        pawMapPendingFriend.value != null ||
        pawMapPendingIntent.value != null ||
        pawMapLiveListRequest610.value > _liveListHandled610 ||
        widget.initialLat != null ||
        widget.routeToLat != null ||
        (widget.focusUserId ?? '').isNotEmpty ||
        (widget.focusSpotId ?? '').isNotEmpty ||
        (widget.focusReportId ?? '').isNotEmpty ||
        (at != null &&
            DateTime.now().difference(at) < const Duration(seconds: 10));
  }

  /// Lance (une seule fois) tout ce que le montage a laissé en attente.
  /// Toujours après l'image en cours : ces lectures écrivent des Rx lus par
  /// des Obx (jamais pendant une construction).
  void _ensureStarted657(String why) {
    if (_started657 || _startQueued657) return;
    _startQueued657 = true;
    pawMap603Log('657 carte demandée ($why) → données + minuteries');
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _startQueued657 = false;
      if (!mounted || _started657) return;
      _started657 = true;
      unawaited(_friendController.refresh());
      _friendController.loadFamily();
      _startPlushHint657();
      _startPawSpotBenefits657();
      _startHalo657();
      _startPresencePoll657();
      _startData657();
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  /// Centre du dernier lot de lectures lancé par le démarrage.
  LatLng? _loadedCenter657;

  /// Le lot de lectures de la carte + ce qui l'accompagne à l'ouverture.
  void _startData657() {
    _loadedCenter657 = _currentCenter;
    unawaited(_reloadAtCenter());
    // v585 (bug 11) — état PawBoost de MON rond, relu à chaque ouverture.
    unawaited(ActiveBenefitsRow.refreshBoostState());
    // v500 — watchdog TOUJOURS armé (voir _bootstrap).
    _scheduleFirstLoadWatchdog();
  }

  void _startPlushHint657() {
    _plushHintFirstTimer?.cancel();
    _plushHintTimer?.cancel();
    _plushHintFirstTimer = Timer(const Duration(seconds: 4), () {
      _plushHintTick(force: true);
      if (mounted && _viewerLoggedIn) unawaited(_plush.refreshTodayCount());
    });
    _plushHintTimer = Timer.periodic(const Duration(seconds: 60), (_) => _plushHintTick());
  }

  void _startHalo657() {
    _haloTimer?.cancel();
    _haloTimer = Timer.periodic(const Duration(milliseconds: 600), (_) {
      if (!mounted || _cameraMoving || !_haloTickDue()) return;
      _haloPhase.value = (_haloPhase.value + 1.0 / 8.0) % 1.0;
    });
  }

  void _startPresencePoll657() {
    _presencePoll616?.cancel();
    _presencePoll616 = Timer.periodic(const Duration(seconds: 30), (_) {
      unawaited(_pollPresence616());
      // 663 — demandes près de moi et signaux « Nouveau » relus (60 s au plus, onglet visible seulement).
      if (mounted && _pausedAt == null && !_cameraMoving && TickerMode.valuesOf(context).enabled) {
        unawaited(_refreshRequests663());
      }
    });
  }

  void _startPawSpotBenefits657() {
    unawaited(_pawSpotController.refreshBenefits().then((active) {
      if (!mounted || !active || _showPawSpots.value) return;
      // v552 — mode nuit de la carte mémorisé d'une session à l'autre.
      // 610 — seulement si le compte n'a rien dit : sinon ce vieux drapeau
      // de l'appareil écrasait le mode nuit choisi sur un autre appareil.
      if (_prefs.nightMode == null) {
        _nightMode.value = GetStorage().read('pawmap_night_mode') == true;
      }
      final stored = GetStorage().read('pawspot_layer_on');
      if (stored != false) {
        _showPawSpots.value = true;
        unawaited(_pawSpotController.loadNearby(_currentCenter, radiusM: _spotRadiusM));
      }
    }));
  }

  /// v603 — l'onglet de la carte devient visible / caché (le wrapper coupe
  /// les animations de l'onglet caché : TickerMode).
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (TickerMode.valuesOf(context).enabled) {
      _ensureStarted657('onglet visible');
      pawMap603Log('onglet PawMap visible');
      // 663 — retour sur la carte : les demandes près de moi sont relues (60 s au plus, après l'image).
      unawaited(Future<void>.microtask(_refreshRequests663));
      _cover.visible();
      // 612 — plafond dur du voile Android : 4 s après l'onglet visible.
      if (_veil612.value && _veilCap612 == null) {
        _veilCap612 = Timer(const Duration(seconds: 4), () {
          if (mounted) _veil612.value = false;
        });
      }
    } else {
      _cover.hidden();
    }
  }

  // ── 612 — voile Android jusqu'à la carte prête (voir le Stack) ──
  final ValueNotifier<bool> _veil612 =
      ValueNotifier<bool>(defaultTargetPlatform == TargetPlatform.android);
  bool _veilGone612 = defaultTargetPlatform != TargetPlatform.android;
  Timer? _veilCap612;
  void _dropVeil612([Duration after = Duration.zero]) {
    if (!_veil612.value) return;
    _veilCap612?.cancel();
    _veilCap612 = Timer(after, () {
      if (mounted) _veil612.value = false;
    });
  }

  Widget _veilPlaceholder612() => PawMapPlaceholder(
        night: _nightMode.value,
        roleColor: PawMapLegend.roleColor(_role.isEmpty ? 'owner' : _role),
      );

  Widget _buildLaunchCover() {
    final PawMapSnapshotMeta? m = _snapshot;
    if (m == null) return const SizedBox.shrink();
    return PawMapLaunchCoverView(
      cover: _cover,
      image: Image.file(
        File(m.path),
        key: const ValueKey<String>('pawmap_cover_image'),
        fit: BoxFit.cover,
        gaplessPlayback: true,
        excludeFromSemantics: true,
        filterQuality: FilterQuality.medium,
        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
      ),
    );
  }

  /// Caméra à l'arrêt : photo 1,5 s plus tard si rien n'a rebougé (les
  /// tuiles ont eu le temps d'arriver), au plus une fois par 10 s.
  void _scheduleSnapshot() {
    _snapshotTimer?.cancel();
    _snapshotTimer = Timer(const Duration(milliseconds: 1500), () {
      if (!mounted || _cameraMoving) return;
      unawaited(_takeSnapshot());
    });
  }

  Future<void> _takeSnapshot({bool force = false}) async {
    if (!mounted || !_mapCtl.isCompleted) return;
    final now = DateTime.now();
    final last = _lastSnapshotAt;
    if (force) {
      // Arrière-plan : pas deux photos dans la même seconde (inactive puis
      // hidden se suivent).
      if (last != null && now.difference(last) < const Duration(seconds: 2)) {
        return;
      }
    } else if (!PawMapSnapshotRules.due(last, now)) {
      return;
    }
    _lastSnapshotAt = now;
    // L'endroit et le zoom de la photo, lus AVANT la capture.
    final center = _currentCenter;
    final zoom = _zoomLevel;
    final night = _nightMode.value;
    final satellite = _mapType != MapType.normal;
    try {
      final ctl = await _mapCtl.future;
      final bytes = await ctl.takeSnapshot();
      debugPrint('[PawMap601] photo prise : ${bytes?.length ?? 0} octets');
      if (bytes == null || bytes.isEmpty) return;
      await PawMapSnapshotStore.save(
        bytes,
        center: center,
        zoom: zoom,
        night: night,
        satellite: satellite,
        uid: _snapshotUid(),
        aspect: _screenAspect(),
      );
    } catch (e) {
      debugPrint('[PawMap601] photo impossible : $e');
    }
  }

  /// Enregistre centre + zoom. Appelé quand la caméra S'ARRÊTE (jamais à
  /// chaque image d'un glissement : consigne du 23/09) et après le recentrage
  /// GPS du lancement.
  static void _saveLastCamera(LatLng c, double zoom) {
    // 625 — jamais le repli Paris (il se propageait au compte, voir
    // PawMapCameraMemory.isFallback).
    if (PawMapCameraMemory.isFallback(c)) return;
    try {
      GetStorage().write(_kLastCenterKey, PawMapCameraMemory.encode(c, zoom));
    } catch (_) {/* best effort */}
  }

  // v463 — Daniel : « agrandir la carte ». Mode carte agrandie = un CALQUE
  // plein écran posé PAR-DESSUS la PawMap normale (laquelle reste montée et
  // INTACTE en dessous : sa GoogleMap n'est JAMAIS redimensionnée ni détruite
  // → zéro risque de carte blanche au retour, contrairement aux tentatives
  // v451/v458 qui cachaient les panneaux et redimensionnaient la carte). Le
  // calque possède sa PROPRE GoogleMap plein écran (instance dédiée, créée à
  // la bonne taille comme l'écran plein écran v457 qui marchait). false par
  // défaut = comportement actuel inchangé.
  // v465 — réf. à l'état GLOBAL partagé : le wrapper de navigation l'observe
  // pour MASQUER le menu du bas en mode agrandi (sinon Signaler / Tag Spot /
  // bandeaux de validation restent cachés derrière le menu).


  /// v23.1.149 — Daniel : "paw map rien napparait le point de geolocolisation
  /// ou le halo nest pas la". `myLocationEnabled: true` du GoogleMap dépend
  /// d'une permission OS qui peut être refusée silencieusement → aucun point
  /// bleu visible. Pour garantir la visibilité, on superpose notre propre
  /// marker + halo dès que la géolocalisation a été résolue avec succès
  /// (LocationService.getCurrentLocation OK). Null = pas encore résolu, on
  /// n'affiche rien.
  LatLng? _userPosition;

  /// Layer toggles — by default all visible. The Demandes toggle is only
  /// rendered for sitter/walker roles (it stays true internally but the UI
  /// hides it for owners).
  final RxBool _showPois = true.obs;
  // v23.1.189 — Daniel : "sur map autour de vous quon puisse le fermer".
  // Bouton X qui hide la card "Autour de vous" pour cette session.
  // v23.1 part 251 — Daniel : "Autour de vous qd on ferme et on revien sur
  // la map reapparait". Root cause : _aroundYouVisible etait un champ
  // d'INSTANCE qui se reinitialisait a true a chaque remount du State
  // (quitter/revenir sur l'onglet map recree le State). On le backe par
  // un flag STATIC qui survit aux remounts pendant toute la session app :
  // une fois ferme, la card reste fermee meme apres navigation. Reset au
  // restart de l'app (nouvelle session, nouveaux signalements).
  // v488 — Daniel : « enlève le pop-up "Signaler autour de moi" à chaque
  // connexion ». La carte « Autour de vous » ne s'affiche plus
  // automatiquement (défaut masqué) ; l'accès aux signalements proches se
  // fera via le bouton rond « Voir signaux » (→ AlertsScreen).
  static bool _aroundYouDismissedSession = true;
  late final RxBool _aroundYouVisible =
      (!_aroundYouDismissedSession).obs;

  // v23.1.190 — Daniel : "pour les signalement au lieu de halo rouge
  // emoji du signalement". Cache BitmapDescriptor par type de report,
  // pre-calcule a partir des emojis (ReportTypes.emoji). _buildMarkers
  // consulte ce cache pour rendre des markers emoji ronds au lieu des
  // pins teardrop colorés.
  final Map<String, BitmapDescriptor> _reportEmojiMarkers = {};
  bool _emojiMarkersReady = false;
  // v584 — les lieux, spots, membres et groupes sont dessinés par
  // `PawMapPinPainter` (légende du 23/09) et gardés dans `_pins`.
  // Membre actuellement sélectionné (tap) → état « sélectionné ». null = aucun.
  String? _selectedNearbyId;
  /// v584 — mes propres demandes (propriétaire) : bulles « Ma demande ».
  final RxList<NearbyRequestPost> _myRequests = <NearbyRequestPost>[].obs;
  /// v586 — « qui me voit sur la carte » : UNE vérité à 3 états
  /// ('all' | 'friends' | 'hidden'), `MapPrefsService.mapVisibility`, la même
  /// que Profil › Préférences et le site. Plus de copie locale ici.
  String get _visibility => _prefs.mapVisibility.value;
  bool get _friendsOnly => _visibility != 'all';
  /// v584 — idée 4 : filtre « Disponible aujourd'hui ».
  final RxBool _availableTodayOnly = false.obs;
  /// 609 — filtre « Vérifiés seulement » (identité vérifiée).
  final RxBool _verifiedOnly = false.obs;
  // v591 — Daniel : « le pop-up Filtres actifs, qu'il disparaisse ». Visible
  // 5 s à l'ouverture et après chaque changement de filtre, puis replié en
  // pastille sur le bouton Réglages (« Tout afficher » reste dans le panneau).
  final RxBool _filtersBannerShown = true.obs;
  Timer? _filtersBannerTimer;
  Worker? _filtersBannerWorker;
  bool get _filtersHidePeople =>
      _memberRoles.length < 3 ||
      !_showFriends.value ||
      !_showProviders.value ||
      _availableTodayOnly.value ||
      _verifiedOnly.value;
  // v591 — rayon de chargement des PawSpots = zone visible (≈ 40 000 km / 2^zoom
  // de large → on prend les ¾ comme rayon), borné 25-300 km.
  double get _spotRadiusM =>
      (40000 / math.pow(2, _zoomLevel.clamp(1, 20)) * 0.75 * 1000)
          .clamp(25000, 300000)
          .toDouble();
  void _flashFiltersBanner() {
    _filtersBannerShown.value = true;
    _filtersBannerTimer?.cancel();
    _filtersBannerTimer = Timer(const Duration(seconds: 5), () {
      if (mounted) _filtersBannerShown.value = false;
    });
  }
  /// v584 — idée 8 : les membres à moins de 50 km (compteur cliquable).
  List<Map<String, dynamic>> _aroundMembers = const [];
  final RxBool _showReports = true.obs;
  final RxBool _showFriends = true.obs;
  final RxBool _showRequests = true.obs;
  // v23.1.285 — Daniel : "améliore le menu de la pawmap comme la photo".
  // Filtre catégories POI en CHECKLIST repliable (au lieu des puces qui
  // défilaient horizontalement). _showCatFilter = panneau ouvert/fermé.
  final RxBool _showCatFilter = false.obs;

  // v23.1.263 — Daniel : "le follow géolocalise mais ne suit pas à la trace".
  // Mode SUIVI LIVE : quand on tape un ami sur la carte (ou qu'on ouvre la map
  // en "voir la balade" depuis un chat), on zoome au plus près et la caméra
  // RECENTRE automatiquement à chaque nouvelle position socket
  // (map:friend-position). `_followUserId == null` ⇒ pas de suivi.
  // `_suppressFollowAutoStop` = true pendant NOS propres animations caméra,
  // pour ne pas confondre un recentrage auto avec un drag manuel de l'user.
  String? _followUserId;
  String _followName = '';
  Worker? _followWorker;
  Worker? _followEndWorker;
  Worker? _followSharedWorker; // v605
  // v23.1.294 — worker de suivi de MA position quand « Me suivre » est actif.
  Worker? _myFollowWorker;

  /// 607 (PAM) — mini-peluches : visibles pendant MA Balade seulement.
  final PawPlushLayer _plush = PawPlushLayer();
  Worker? _plushWalkWorker;
  // 610 (PAM, 04/10) — caméra de Balade « vue rue » (penchée, sens de la
  // marche, zoom de rue). Voir widgets/pawmap_walkcam610.dart.
  Worker? _walkCamWorker;
  LatLng? _walkLastPos;
  double _walkBearing = 0;
  bool _walkTilted = false;
  Worker? _confirmWorker; // 607
  Worker? _confirmedWorker;
  Timer? _confirmTimer;
  // 607 — mesuré au simulateur : immobile, aucune nouvelle position GPS
  // n'arrive et la 1re demande part AVANT que le serveur ait reçu la Balade
  // → aucune peluche, jamais. Relance 6 s après le départ puis toutes les
  // 30 s tant que la Balade dure.
  Timer? _plushTimer;
  // 607 (BOB/Daniel 02/10) — rappel « N peluches près de toi » hors Balade.
  final ValueNotifier<Rect?> _baladeRect607 = ValueNotifier<Rect?>(null);
  final RxBool _plushHintClosed607 = pawPlushHintClosedToday().obs;
  Timer? _plushHintTimer;
  Timer? _plushHintFirstTimer;
  void _plushHintTick({bool force = false}) {
    if (!mounted || !_viewerLoggedIn || _liveMap.broadcasting.value) return;
    if (!_plush.shown.value || _plushHintClosed607.value) return;
    final me = _userPosition ?? _liveMap.myLivePosition.value;
    if (me == null) return;
    unawaited(_plush.refreshHint(me, force: force));
  }
  // ── 613 §4c — alerte EN PASSANT pendant MA balade ──
  final PawPassingAlerts613 _passing613 = PawPassingAlerts613();
  final RxBool _passingOn613 = pawPassingEnabled613().obs;
  void _onPassingAlerts613(LatLng me) {
    if (!mounted || !_passingOn613.value || !_liveMap.broadcasting.value) return;
    final hit = _passing613.onPosition(me, [
      for (final r in _reportController.reports)
        if (!r.isExpired) PawAlertPoint613(r.id, r.type, LatLng(r.latitude, r.longitude)),
    ]);
    if (hit == null) return;
    PawPassingBanner613.show(context, hit,
        label: ReportTypes.labelFr(hit.type), icon: pawReportIcon657(hit.type));
  }

  /// 613 — parcours au simulateur : rejoue une position de MA balade.
  @visibleForTesting
  void debugPassing613(LatLng me) {
    final saved = _liveMap.broadcasting.value;
    if (!saved) {
      final hit = _passing613.onPosition(me, [
        for (final r in _reportController.reports)
          if (!r.isExpired) PawAlertPoint613(r.id, r.type, LatLng(r.latitude, r.longitude)),
      ]);
      if (hit != null) {
        PawPassingBanner613.show(context, hit,
            label: ReportTypes.labelFr(hit.type), icon: pawReportIcon657(hit.type));
      }
      return;
    }
    _onPassingAlerts613(me);
  }

  Timer? _plushFirstTimer;
  bool _plushLocating = false;
  final List<String> _plushTrace = <String>[]; // 607 — lu par les tests
  void _plushTick({bool force = false}) {
    final me = _liveMap.myLivePosition.value ?? _userPosition;
    if (_plushTrace.length < 40) _plushTrace.add('tick ${me != null}');
    if (me != null) {
      unawaited(_onPlushPosition(me, force: force || _plush.items.isEmpty));
      return;
    }
    // 607 — mesuré (test d'intégration, simulateur) : Balade lancée alors que
    // le 1er fix GPS n'était pas arrivé dans les 5 s → aucune position, ni
    // pour les peluches ni pour le direct (le service n'envoie rien tant que
    // _userPosition est nul). On redemande la position, sans limite de 5 s.
    if (_plushLocating) return;
    _plushLocating = true;
    unawaited(() async {
      try {
        final ls = LocationService();
        final loc = await ls
            .getCurrentLocation(openSettingsIfBlocked: false) // 625
            .timeout(const Duration(seconds: 15), onTimeout: () => null);
        if (_plushTrace.length < 40) _plushTrace.add('gps ${loc != null} ${ls.lastFailure}');
        if (loc != null && mounted) {
          _userPosition = LatLng(loc.latitude, loc.longitude);
          await _onPlushPosition(_userPosition!, force: true);
        }
      } catch (_) {
        // GPS indisponible : on réessaiera au prochain battement.
      } finally {
        _plushLocating = false;
      }
    }());
  }
  /// v584 — zoom de suivi « joli » (Daniel, 23/09) : rue lisible, 16-17.
  /// 612 — 16,5 → zoom « rue » 17,5 ; et partout où l'on vise / suit /
  /// recentre, [pawFollowZoom] GARDE un zoom déjà plus proche (avant : on
  /// redescendait à 16,5 → « au lieu de zoomer ça dézoome »).
  static const double _followZoom = kPawFollowStreetZoom;
  /// Suivi mis en PAUSE par un geste (le tracé continue) ; « Reprendre ».
  bool _followPaused = false;

  /// 610 (03/10) — Daniel : « même avec un doigt, il n'y a pas à mettre en
  /// pause ». Un geste ne met plus JAMAIS le suivi en pause : la caméra
  /// attend seulement que la carte soit lâchée (+ 3 s), puis recolle à l'ami.
  static const Duration _followHoldAfterLift = Duration(seconds: 3);
  DateTime? _followHoldUntil;
  /// 610 — recolle la caméra sur l'ami suivi SANS changer le zoom.
  void _recenterOnFollowedNow() {
    final uid = _followUserId;
    if (uid == null || _followPaused) return;
    final fp = _liveMap.friendPositions[uid];
    if (fp == null) return;
    // 612 — la cible est la position GLISSÉE (celle de la photo à l'écran).
    _animateFollowCamera(_glidePos612 ?? LatLng(fp.latitude, fp.longitude));
  }

  /// 612 — la personne suivie revient TOUJOURS au centre : à la fin d'une
  /// attente (zoom + / −, carte glissée puis lâchée), la caméra recolle
  /// d'elle-même, même si la personne ne bouge plus (avant : seulement à sa
  /// prochaine position → restée hors centre après un zoom).
  Timer? _recenterTimer612;
  void _armRecenter612(Duration after) {
    _recenterTimer612?.cancel();
    _recenterTimer612 = Timer(after + const Duration(milliseconds: 60), () {
      if (!mounted || _followUserId == null || _followCameraHeld()) return;
      _recenterOnFollowedNow();
    });
  }

  bool _followCameraHeld() =>
      _dragWatch.active ||
      (_followHoldUntil != null && DateTime.now().isBefore(_followHoldUntil!));
  /// Tracé violet PawFollow derrière la personne suivie.
  List<LatLng> _followTrail = const <LatLng>[];

  // v23.1.266 — Daniel : "un bouton discret pour une vue satellite". Type de
  // carte togglable normal ↔ hybride (satellite + rues/labels).
  MapType _mapType = MapType.normal;
  /// v552 — mode nuit de la CARTE (spec v3, dock bas). N'affecte que le style
  /// Google Maps, pas le thème de l'app (qui a son propre réglage).
  final RxBool _nightMode = false.obs;
  // v592 — fond de carte détaillé du site (OpenStreetMap) par-dessus Google.
  // Activé par défaut ; interrupteur dans « Calques ». Nuit et satellite
  // gardent Google (les tuiles OSM sont claires et sans vue aérienne).
  // v593 — Daniel : « ça charge horrible » (tuiles OSM posées sur Google,
  // demandées une par une par le SDK) → carte GOOGLE par défaut (vectorielle,
  // instantanée, nette) ; la carte détaillée reste au choix dans Calques en
  // attendant le chantier MapLibre (vectoriel OSM).
  final RxBool _osmBase =
      (GetStorage().read('pawmap_osm_base_v593') as bool? ?? false).obs;
  static final PawOsmTileProvider _osmTiles = PawOsmTileProvider();
  bool get _osmActive =>
      _osmBase.value && !_nightMode.value && _mapType == MapType.normal;

  /// Nearby reservation requests for the sitter/walker layer. Fetched in
  /// `_reloadAtCenter()` via `/posts/requests/nearby`. Empty for owner role.
  final RxList<NearbyRequestPost> _requests = <NearbyRequestPost>[].obs;

  /// v23.1 part 72 — Bug 10 : nearby walkers/sitters with their boost flag.
  /// Owners see them as map markers — boosted ones get a bigger gold pin
  /// (PawSpot) so paying actually translates to map visibility.
  final RxList<Map<String, dynamic>> _nearbyProviders = <Map<String, dynamic>>[].obs;
  // v548 — Daniel : « quand on dézoome, voir TOUS les utilisateurs sur la
  // carte mondiale ». Couche MONDE : tous les membres géolocalisés (position
  // approximative ~1 km, pas de statut en ligne), visible par tout membre
  // connecté, abonné ou non. Chargée une fois (cache serveur 5 min).
  final RxList<Map<String, dynamic>> _worldMembers = <Map<String, dynamic>>[].obs;
  bool _worldMembersLoaded = false;
  /// v550 — révision de la couche monde. La clé du cache markers ne
  /// contenait AUCUNE trace de `_worldMembers` : quand la liste arrivait
  /// (après le 1er build), le cache n'était pas invalidé → les membres roses
  /// n'apparaissaient jamais sur mobile alors qu'ils s'affichaient sur le web.
  int _worldRev = 0;
  /// v550 — vrai pendant un geste caméra (pan/zoom). On gèle le tick halo :
  /// plus aucun rebuild de la GoogleMap pendant que le doigt bouge la carte.
  bool _cameraMoving = false;
  /// v550 — zoom courant, utilisé pour plafonner le nombre de membres de la
  /// couche monde affichés (au dézoom mondial, on garde les plus proches du
  /// centre : des milliers de markers figent Google Maps sur mobile).
  double _zoomLevel = _restoreLastZoom();
  /// v550 — dernier centre réellement rechargé (voir `_scheduleReload`).
  LatLng? _lastReloadCenter;
  // v591 — rayon des PawSpots au dernier chargement (dézoom sans déplacement).
  double _lastSpotRadiusM = 25000;
  // v584 — la couleur du rôle s'affiche À TOUS LES ZOOMS (légende du 23/09 :
  // fini le rose fluo dézoomé). Plus de seuil `_roleColorZoom`.
  /// v551 — Daniel : « filtres par type, joli et minimaliste, pas de slide ».
  /// Rôles de membres affichés sur la carte (tous par défaut).
  final RxSet<String> _memberRoles = <String>{'sitter', 'walker', 'owner'}.obs;
  /// Nombre de membres réellement posés sur la carte au dernier rendu
  /// (alimente la ligne « N membres autour de toi »).
  final RxInt _membersShown = 0.obs;
  final RxBool _showProviders = true.obs;
  /// v607 (décision 4.4) — bouton rose « tout le monde » : afficher /
  /// masquer TOUS les membres (amis compris), comme le site. Retenu sur le
  /// compte (`pawMap.layers.everyone`).
  final RxBool _showEveryone = true.obs;

  /// v23.1.353 — refonte PawSpot : couche des spots communautaires 🐾.
  /// OFF par défaut ; le chip doré « PawSpot 🐾 » de la barre de filtres
  /// la toggle (gated par le flag benefits.pawspotActive).
  late final PawSpotController _pawSpotController;
  // 610 (PAM) — allumée par défaut pour tous (voir pawmap_spots610.dart).
  final RxBool _showPawSpots = pawSpotLayerInitial610().obs;

  /// v23.1.356 — maquette Daniel : switch « PawFollow » de la rangée de
  /// boutons rapides. ON par défaut ; OFF masque la couche LIVE (markers +
  /// halos amis/famille et mon marqueur/halo). POIs, signalements et
  /// prestataires ne sont pas affectés.
  final RxBool _showLiveLayer = true.obs;

  /// v448 — Daniel : « selon son abonnement, on peut couper l'affichage manuel
  /// on/off ». Couche Paw Premium = les halos OR des membres Paw Premium. ON
  /// par défaut quand l'abonnement Premium est actif ; le switch PawPremium de
  /// la rangée rapide la coupe/rallume manuellement (sans toucher à l'abo).
  final RxBool _showPremiumLayer = true.obs;

  /// v23.1.360 — mode VISEUR « Taguer un lieu » : pin rose fixe au centre,
  /// on déplace la carte dessous puis Valider → sheet de création à cette
  /// position exacte (Daniel : "je ne peux pas sélectionner l'endroit").
  final RxBool _pickingSpotPos = false.obs;

  /// v449 — Daniel : « mieux régler l'endroit du signalement, comme Taguer un
  /// lieu mais plus express ». Mode viseur SIGNALEMENT : pin déplaçable (tap sur
  /// la carte) + une seule action « Signaler ici » → ouvre la feuille au point
  /// choisi. Réutilise `_pickedSpotPos` pour stocker le point (un seul viseur
  /// actif à la fois).
  final RxBool _pickingReportPos = false.obs;

  /// v554 — Daniel : « le bouton Itinéraire sur la grande map n'est pas
  /// branché ». Il appelait bien le calcul d'itinéraire, mais vers le CENTRE
  /// de la carte : sans avoir déplacé la carte, départ = arrivée → « recherche
  /// échouée ». On reprend donc le viseur déjà utilisé pour PawSpot et les
  /// signalements : on vise la destination, puis on valide.
  final RxBool _pickingRoutePos = false.obs;

  /// v554 — Daniel : « le bouton à côté (mettre à jour), vérifie qu'il
  /// marche ». Il marchait, mais SANS le moindre signe visible : les couches
  /// se rechargeaient en silence. On montre maintenant un spinner à sa place
  /// pendant le rechargement, puis une confirmation courte.
  final RxBool _refreshing = false.obs;

  /// v23.1.363 — position choisie en TAPANT la carte pendant le mode viseur
  /// (marqueur réel ancré au sol — bien plus précis que le centre écran).
  LatLng? _pickedSpotPos;

  /// v23.1.353 — itinéraire "Y aller" (GET /pawspots/directions). La
  /// polyline orange est dessinée sur la carte ; le bandeau bas affiche la
  /// distance + un bouton pour l'effacer.
  Set<Polyline> _routePolylines = {};
  int? _routeDistanceMeters;
  bool _directionsLoading = false;

  // v559 — Daniel (retour testeur) : itinéraire à pied / vélo / voiture, une
  // couleur par mode, durée réelle, et « mini indications de virage ».
  String _routeMode =
      (GetStorage().read('pawmap_route_mode') as String?) ?? 'walk';
  LatLng? _routeDest;
  // 611 — itinéraire vers un ami EN DIRECT : la destination le suit.
  final PawRouteFollow611 _routeFollow = PawRouteFollow611();
  String _routeFollowName = '';
  String? _routeFriendId; // 611 — itinéraire vers un ami (gratuit)
  Worker? _routeFollowWorker;
  int? _routeDurationSeconds;
  List<PawSpotRouteStep> _routeSteps = const [];
  Set<Marker> _routeStepMarkers = {};
  final Map<String, BitmapDescriptor> _routeStepIcons = {};

  static const Map<String, Color> _routeColors = {
    'walk': Color(0xFFE53715), // orange marque (à pied)
    'bike': Color(0xFF078A3C), // vert (vélo)
    'car': Color(0xFF2B6AFD), // bleu (voiture)
  };
  Color get _routeColor => _routeColors[_routeMode] ?? _routeColors['walk']!;
  IconData get _routeIcon => _routeMode == 'car'
      ? Icons.directions_car_rounded
      : _routeMode == 'bike'
          ? Icons.directions_bike_rounded
          : Icons.directions_walk_rounded;

  /// Debounce the `onCameraIdle` callback so panning/zooming quickly doesn't
  /// fire 5+ POI/report requests in a row. 500 ms is short enough to feel
  /// instant but long enough to collapse a flick-zoom into one call.
  Timer? _reloadDebounce;

  /// v23.1 part 123 — Daniel : "PawSpot Platinum (30j) doit avoir un halo
  /// animé, là c'est juste un pin doré". Animated halo pulse around every
  /// Platinum-boosted provider. Cycles 0→1 every 2.4s (5 fps, 12 ticks).
  /// Drives Circle radius (50..160m) and opacity (0.45→0) so the marker
  /// looks like a beacon pulsing outward.
  Timer? _haloTimer;

  /// v594 — Oppo A40 (frère de Daniel) : chaque tick reconstruisait TOUTE la
  /// GoogleMap 1,7×/s, même sans rien d'animé. Le tick ne bat vite que si
  /// quelque chose respire (mon partage en direct, un PawBoost à l'écran, un
  /// suivi) ; sinon une fois toutes les 3 s, en filet de sécurité.
  int _idleTicks = 0;
  bool _haloTickDue() {
    final bool animating = _liveMap.broadcasting.value ||
        _anyBoosted ||
        _followUserId != null;
    if (animating) return true;
    _idleTicks = (_idleTicks + 1) % 5;
    return _idleTicks == 0;
  }

  /// v594 — la caméra s'arrête → les marqueurs se recalculent tout de suite
  /// (prix au zoom rue, étiquettes), sans attendre un tick.
  final RxInt _camIdleRev = 0.obs;
  /// v552 — workers qui forcent le recalcul de `canPop` (retour Android).
  List<Worker> _backGuardWorkers = const [];
  final RxDouble _haloPhase = 0.0.obs;

  // v584 — les halos or Premium / jaune PawSpot sont retirés (légende) : la
  // couronne suffit ; PawFollow = violet fixe ; PawBoost = lueur turquoise
  // dessinée dans l'épingle (PawMapPinPainter).

  /// v23.1 part 243 round 3 — perf : cache des markers (Daniel : "sur
  /// certain portable sa lague"). Le Obx GoogleMap rebuild a chaque tick
  /// halo (600ms), ce qui appelait _buildMarkers() qui re-itere TOUS les
  /// providers/POIs/reports et recree chaque Marker → garbage churn massif
  /// sur low-end. Maintenant on memoize avec une cle qui depend des inputs
  /// reels (lengths + show flags) : si la cle n'a pas change, on reutilise
  /// le Set cache. Le _buildMarkers ne tourne plus que quand la donnee
  /// change vraiment, pas a chaque tick visuel.
  String _cachedMarkersKey = '';

  /// v500 — Daniel (version Store, installation fraîche) : « les points ne
  /// s'affichent pas, je dois mettre Rien puis Tous ». Le watchdog v352 ne
  /// tournait PAS si la géoloc expirait (early return AVANT le watchdog) —
  /// exactement le cas d'une 1re installation : la boîte de permission +
  /// le 1er fix GPS dépassent les 8s → chargement initial raté et jamais
  /// relancé. Compteur des relances du watchdog (max 3).
  int _firstLoadRetries = 0;

  /// Cached role lookup — read once, used for layer gating and UI.
  String get _role {
    final auth = Get.isRegistered<AuthController>()
        ? Get.find<AuthController>()
        : null;
    return auth?.userRole.value ?? '';
  }

  bool get _isSitterOrWalker => _role == 'sitter' || _role == 'walker';

  /// Controller for the "Chercher une ville" search bar displayed at the
  /// top of the map. On submit, geocodes the city and recenters.
  final TextEditingController _cityCtrl = TextEditingController();

  @override
  void initState() {
    if (kDebugMode) {
      PawMapScreen.debugRequestTap622 = (sheet) async {
        if (!mounted) return null;
        final list = _isSitterOrWalker ? _requests : _myRequests;
        if (list.isEmpty) return null;
        // 622 — de préférence une demande dont le prix est connu.
        final req = list.firstWhereOrNull((r) =>
                _reqGroupPrice622([r], mine: !_isSitterOrWalker).isNotEmpty) ??
            list.first;
        if (sheet) {
          _clearFocus();
          _showRequestBottomSheet(req, mine: !_isSitterOrWalker);
        } else {
          _onRequestMarkerTap(req);
        }
        return req.ownerName;
      };
      PawMapScreen.debugFirstRequestPos622 = () {
        final list = _isSitterOrWalker ? _requests : _myRequests;
        if (list.isEmpty) return null;
        final r = list.firstWhereOrNull((r) =>
                _reqGroupPrice622([r], mine: !_isSitterOrWalker).isNotEmpty) ??
            list.first;
        return LatLng(r.lat, r.lng);
      };
      // 625 — (tests) état de la position : GPS, centre, rond « Moi ».
      PawMapScreen.debugState625 = () => <String, Object?>{
            'gps': _userPosition == null
                ? null
                : '${_userPosition!.latitude.toStringAsFixed(3)},${_userPosition!.longitude.toStringAsFixed(3)}',
            'center':
                '${_currentCenter.latitude.toStringAsFixed(3)},${_currentCenter.longitude.toStringAsFixed(3)}',
            'live': _showLiveLayer.value,
          };
    }
    super.initState();
    // 09/12 (PAM, lot G) — nouvelles annonces près de moi (bandeau, « Nouveau »).
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_viewerLoggedIn) return;
      _sig0912.attach();
      unawaited(_sig0912.refreshNew());
    });
    // 614 — la carte de fête « +N points » se pose SOUS l'en-tête et la
    // pilule « En balade », entre les rails (jamais par-dessus une info).
    PawCatchCelebration.freeZone614 = _catchFreeZone614;
    // v593 — carte détaillée : préchargement immédiat de la zone de départ
    // (dernière position connue), pour ne plus ouvrir sur un écran blanc.
    if (_osmBase.value && !_nightMode.value) {
      _osmTiles.prefetchAround(
          _currentCenter.latitude, _currentCenter.longitude, _zoomLevel);
    }
    // 611 — rang : relu à l'ouverture de la carte (là où l'on gagne des
    // PawPoints) ; le message « Tu passes Jeune chien ! » sort une fois.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _viewerLoggedIn) {
        unawaited(PawRankService611.instance.refresh());
      }
    });
    // v591 — bandeau « Filtres actifs » : 5 s puis pastille (voir _flashFiltersBanner).
    _filtersBannerTimer = Timer(const Duration(seconds: 5), () {
      if (mounted) _filtersBannerShown.value = false;
    });
    _filtersBannerWorker = everAll(
      [_availableTodayOnly, _verifiedOnly, _showFriends, _showProviders, _memberRoles],
      (_) => _flashFiltersBanner(),
    );
    // v465 — on entre toujours en mode NORMAL (jamais bloqué en agrandi).
    // v557 — écrire un Rx pendant initState déclenche « setState() called
    // during build » sur les Obx qui l'écoutent (vu en debug) → différé
    // après la 1re frame.
    if (pawMapExpanded.value) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        pawMapExpanded.value = false;
      });
    }
    // v23.1 part 243 round 3 — perf : pause _haloTimer quand l'app est
    // en background (Daniel : "sur certain portable sa lague"). Le timer
    // tickait toutes les 600ms meme avec l'app ecran eteint et forcait
    // GoogleMap a rebuild dans le vide. Sur Oppo low-end ca decharge
    // la batterie et fait sauter des frames quand le user revient.
    WidgetsBinding.instance.addObserver(this);
    _poiController = Get.isRegistered<PawMapController>()
        ? Get.find<PawMapController>()
        : Get.put(PawMapController());
    _reportController = Get.isRegistered<MapReportController>()
        ? Get.find<MapReportController>()
        : Get.put(MapReportController());
    _friendController = Get.isRegistered<FriendController>()
        ? Get.find<FriendController>()
        : Get.put(FriendController());
    // v23.1.258 — Daniel : "le badge 1 des demandes d'amis n'apparaît pas".
    // Si le FriendController existait déjà (onInit pas relancé), son
    // incomingRequests pouvait être périmé/vide → badge à 0. On force un
    // refresh à l'ouverture de la PawMap pour que le compteur (et donc le
    // badge sur le bouton "Famille & Amis") soit à jour.
    // ZOE 14/10/2026 — après la 1re image : refresh() passe isLoading à true
    // tout de suite, ce qui redessinait un Obx PENDANT la construction de la
    // carte (« setState() called during build », mesuré au simulateur).
    // 657 — carte montée sous l'accueil (onglet pas encore affiché) : ces
    // lectures attendent la première ouverture de la carte (_start657).
    _started657 = pawMapStartsNow657(
      perfOn: Perf657.on,
      tabVisible: _tabVisibleAtInit657(),
      requested: _requestedAtInit657(),
      walkOn: Get.isRegistered<LiveMapService>() &&
          Get.find<LiveMapService>().broadcasting.value,
    );
    final bool eager657 = _started657;
    if (eager657) {
      WidgetsBinding.instance.addPostFrameCallback(
          (_) => unawaited(_friendController.refresh()));
    }
    // v23.1 part 244d — Daniel : "jai ajouter un walker a ma famille son
    // halo ne cest pas changer". Root cause : la PawMap ne chargait pas
    // la liste famille au mount → familyMembers.isEmpty → isFamily=false
    // pour le walker → outline violet jamais ajoute. Maintenant on force
    // un loadFamily() async au mount. Le halo se redessine ensuite tout
    // seul (Obx + halo tick).
    if (eager657) _friendController.loadFamily();
    // v584 — cache des épingles (permanent : partagé entre les ouvertures de
    // la carte, une épingle n'est dessinée qu'une fois par session).
    _pins = Get.isRegistered<PawMapPinCache>()
        ? Get.find<PawMapPinCache>()
        : Get.put(PawMapPinCache(), permanent: true);
    _liveMap = Get.isRegistered<LiveMapService>()
        ? Get.find<LiveMapService>()
        : Get.put(LiveMapService(), permanent: true);
    _liveMap.attach();

    // v23.1 part 240 — si on ouvre la PawMap pour "suivre" un sitter/walker
    // depuis un chat, on injecte une FriendPosition synthetique pour que
    // le halo vert (walker) ou bleu (sitter) se dessine instantanement
    // autour de sa derniere position connue. Le halo sera ensuite
    // automatiquement rafraichi par les events socket map:friend-position
    // quand le peer bouge.
    if ((widget.focusUserId ?? '').isNotEmpty &&
        widget.initialLat != null &&
        widget.initialLng != null) {
      final role = (widget.focusUserRole ?? '').toLowerCase();
      final prev = _liveMap.friendPositions[widget.focusUserId!];
      _liveMap.friendPositions[widget.focusUserId!] = FriendPosition(
        userId: widget.focusUserId!,
        role: role,
        latitude: widget.initialLat!,
        longitude: widget.initialLng!,
        at: DateTime.now(),
        // v599 — nom + photo connus dès l'ouverture (chat → carte).
        name: widget.focusUserName ?? prev?.name ?? '',
        avatar: (widget.focusUserAvatar ?? '').isNotEmpty
            ? widget.focusUserAvatar!
            : (prev?.avatar ?? ''),
      );
    }

    // v23.1.263 — si on ouvre la PawMap pour "suivre" quelqu'un (focusUserId
    // passé depuis un chat / "voir la balade"), on entre directement en mode
    // suivi : la caméra restera collée à sa position.
    if ((widget.focusUserId ?? '').isNotEmpty) {
      _followUserId = widget.focusUserId;
      _followName = widget.focusUserName ?? '';
    }
    // v23.1.263 — Worker de SUIVI "à la trace". Dès qu'une nouvelle position
    // arrive pour l'ami suivi (socket map:friend-position → friendPositions),
    // on recentre la caméra dessus. C'est ce qui manquait : avant, le marker
    // (une fois le cache corrigé) bougeait, mais la caméra restait figée.
    _followWorker = ever<Map<String, FriendPosition>>(
      _liveMap.friendPositions,
      (positions) {
        final uid = _followUserId;
        if (uid == null) return;
        final fp = positions[uid];
        if (fp == null || fp.liveState == FriendLiveState.seen) {
          _endFollowIfGone();
          return;
        }
        final p = LatLng(fp.latitude, fp.longitude);
        // v584 — le tracé s'allonge (violet), même en pause.
        if (_followTrail.isEmpty ||
            _followTrail.last.latitude != p.latitude ||
            _followTrail.last.longitude != p.longitude) {
          _followTrail = <LatLng>[..._followTrail, p];
          if (_followTrail.length > 600) {
            _followTrail = _followTrail.sublist(_followTrail.length - 600);
          }
          if (mounted) setState(() {});
        }
        // 612 — la photo GLISSE vers le nouveau point (plus de saut) et la
        // caméra glisse avec elle, au même zoom : la personne reste au
        // centre. Doigt sur la carte (ou levé depuis < 3 s) / pause : seule
        // la photo glisse, la caméra attend (610).
        _glideFollowedTo612(p,
            moveCamera: !_followPaused && !_followCameraHeld());
      },
    );

    // v584 (25/09, règle c) — l'ami suivi coupe son partage (ou > 10 min
    // sans signal) : le suivi se termine de lui-même, à chaque tick de
    // fraîcheur (30 s) et à chaque changement de la liste.
    _followEndWorker = ever<int>(_liveMap.staleTick, (_) => _endFollowIfGone());

    // v605 — la vérité du suivi est `LiveMapService.followingUserId` : un
    // arrêt fait ailleurs (feuille « En direct », chat) lâche aussi la
    // caméra ici, sans renvoyer d'arrêt au serveur.
    _routeFollowWorker = ever(_liveMap.friendPositions, (_) => _onRouteFriendMoved611()); // 611
    _followSharedWorker = ever<String?>(_liveMap.followingUserId, (v) {
      if (!mounted) return;
      final cur = _followUserId;
      if (cur == null) return;
      if (v == cur) return;
      _stopFollowLocal();
    });

    // v23.1.294 — « Me suivre » : suit MA position à la trace. Quand je diffuse
    // (broadcasting), chaque mise à jour GPS recentre la caméra sur moi, comme
    // une appli de navigation. On ne vole pas la caméra si on suit déjà un ami.
    _myFollowWorker = ever<LatLng?>(
      _liveMap.myLivePosition,
      (pos) {
        if (pos == null) return;
        if (!_liveMap.broadcasting.value) return;
        _userPosition = pos;
        unawaited(_onPlushPosition(pos)); // 607 — peluche à portée ?
        _onPassingAlerts613(pos); // 613 §4c — alerte à ≤ 50 m ?
        // v605 — Daniel : « j'ai laissé la carte sur ton profil et ça m'est
        // revenu sur ma position ». Pendant MA balade, chaque point GPS
        // recollait la caméra sur moi, même si je regardais quelqu'un
        // d'autre. Seulement en mode « me suivre » (départ de la balade ou
        // bouton « Ma position »), jamais après un geste / une fiche.
        if (!pawMapMayRecenterOnMe(PawAutoRecenter.myLiveGps,
            cameraHeld: _userMovedMap,
            following: (_followUserId ?? '').isNotEmpty,
            focusOpen: _focusCard.value != null,
            routeActive: _routePolylines.isNotEmpty,
            meFollow: _meFollowCamera)) {
          return;
        }
        // 610 — vue rue : même zoom (celui choisi), penchée, sens de marche.
        unawaited(_animateWalkCamera(pos, keepZoom: true));
      },
    );

    // v23.1 part 240 — Daniel : "et tu sur que dans le chat qd je met voir
    // carte sa me met sur le map sur la geoloco du sitter ou walker ?".
    // PROBLEME TROUVE : meme en passant initialLat/Lng, le _bootstrap()
    // appelait ensuite getCurrentLocation() et REMPLACAIT _currentCenter
    // par MA position. Resultat : la map s'ouvrait centree sur le sitter
    // pour 1 frame puis se recentrait sur moi. FIX : on initialise
    // _currentCenter ICI a partir des params widget, AVANT que _bootstrap()
    // tourne. Et dans _bootstrap on detecte ce cas pour ne plus override.
    // 607 — Balade non confirmée par le serveur après 20 s : message clair
    // (le service réessaie tout seul toutes les 10 s).
    // Dès que le serveur confirme la Balade : les peluches tout de suite.
    _confirmedWorker = ever<bool>(_liveMap.serverConfirmed, (ok) {
      if (ok && _liveMap.broadcasting.value) _plushTick(force: true);
    });
    _confirmWorker = ever<bool>(_liveMap.broadcasting, (on) {
      _confirmTimer?.cancel();
      if (!on) return;
      _confirmTimer = Timer(const Duration(seconds: 20), () {
        if (!mounted || !_liveMap.broadcasting.value || _liveMap.serverConfirmed.value) return;
        PawSignal.show(context, PawSignalKind.error, 'live607_not_confirmed'.tr);
      });
    });
    // 607 — fin de MA Balade : les peluches s'en vont ; départ : on les charge.
    // 610 (PAM) — Daniel : « en balade, ça devrait auto-zoomer sur ton
    // profil ». Vaut pour TOUS les départs (bouton Balade, chat, reprise
    // après relance) et pour la carte ouverte pendant une Balade.
    _walkCamWorker = ever<bool>(_liveMap.broadcasting, (on) {
      if (on) {
        unawaited(_enterWalkCamera());
      } else {
        unawaited(_leaveWalkCamera());
      }
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _liveMap.broadcasting.value) unawaited(_enterWalkCamera());
    });
    _plushWalkWorker = ever<bool>(_liveMap.broadcasting, (on) {
      if (on) _ensureStarted657('balade'); // 657 — ma Balade : carte utile
      _plushTimer?.cancel();
      _plushFirstTimer?.cancel();
      if (!on) {
        _passing613.reset(); // 613 — nouvelle balade = alertes ré-annoncées
        _plush.clear();
        _plushHintTick(force: true); // 607 — le rappel peut revenir
        return;
      }
      _plushTick(force: true);
      _plushFirstTimer = Timer(const Duration(seconds: 6), () => _plushTick(force: true));
      _plushTimer = Timer.periodic(const Duration(seconds: 30), (_) => _plushTick());
    });
    // 607 — rappel « peluches » : 4 s après l'ouverture puis chaque minute
    // (le service limite à 1 appel / 5 min ou / km parcouru).
    if (eager657) _startPlushHint657();
    // Balade déjà en cours à l'ouverture de la carte (autre écran, relance).
    if (_liveMap.broadcasting.value) {
      _plushFirstTimer = Timer(const Duration(seconds: 3), () => _plushTick(force: true));
      _plushTimer = Timer.periodic(const Duration(seconds: 30), (_) => _plushTick());
    }
    if (widget.initialLat != null && widget.initialLng != null) {
      _currentCenter = LatLng(widget.initialLat!, widget.initialLng!);
    }
    if (widget.initialZoom != null) _zoomLevel = widget.initialZoom!;
    _idleZoom = _zoomLevel;
    // v552 — lien partagé vers un spot / un signalement précis : on va le
    // chercher, on centre la carte dessus et on ouvre sa fiche.
    if ((widget.focusSpotId ?? '').isNotEmpty ||
        (widget.focusReportId ?? '').isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _openSharedTarget(
          spotId: widget.focusSpotId, reportId: widget.focusReportId));
    }
    // v559 — itinéraire demandé par un autre écran : on attend que la carte
    // et MA position soient prêtes (jusqu'à ~10 s), puis on trace.
    if (widget.routeToLat != null && widget.routeToLng != null) {
      final dest = LatLng(widget.routeToLat!, widget.routeToLng!);
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_startPendingRoute(dest)));
    }
    // v559 — itinéraire confié par un autre écran via l'ONGLET (menu conservé).
    final pending = pawMapPendingRoute.value;
    if (pending != null) {
      pawMapPendingRoute.value = null;
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_startPendingRoute(pending)));
    }
    _pendingRouteWorker = ever<LatLng?>(pawMapPendingRoute, (v) {
      if (v == null || !mounted) return;
      _ensureStarted657('itinéraire');
      pawMapPendingRoute.value = null;
      unawaited(_startPendingRoute(v));
    });
    // v584 — lien partagé / page de ville : la carte se centre sur l'endroit
    // demandé (onglet conservé), au zoom demandé.
    final pendingCenter = pawMapPendingCenter.value;
    if (pendingCenter != null) {
      pawMapPendingCenter.value = null;
      _currentCenter = pendingCenter;
      _zoomLevel = pawMapPendingZoom.value;
      _idleZoom = _zoomLevel;
      _explicitStart = true;
    }
    _pendingCenterWorker = ever<LatLng?>(pawMapPendingCenter, (v) {
      if (v == null || !mounted) return;
      _ensureStarted657('centre demandé');
      pawMapPendingCenter.value = null;
      unawaited(_goToCity(v, zoom: pawMapPendingZoom.value));
    });
    // v588 — un ami touché dans la liste d'amis (photo ou ligne) : la carte
    // vole sur lui (zoom 16), ouvre sa fiche courte, le suit s'il est en
    // direct. Le bootstrap ne recentre alors plus sur MA position.
    final pendingFriend = pawMapPendingFriend.value;
    if (pendingFriend != null) {
      pawMapPendingFriend.value = null;
      _friendFocusRequested = true;
      _currentCenter = LatLng(pendingFriend.lat, pendingFriend.lng);
      _zoomLevel = kPawMapFriendFocusZoom;
      _idleZoom = _zoomLevel;
      WidgetsBinding.instance
          .addPostFrameCallback((_) => unawaited(_focusFriend(pendingFriend)));
    }
    _pendingFriendWorker = ever<PawMapFriendFocus?>(pawMapPendingFriend, (v) {
      if (v == null || !mounted) return;
      _ensureStarted657('ami');
      pawMapPendingFriend.value = null;
      _friendFocusRequested = true;
      WidgetsBinding.instance
          .addPostFrameCallback((_) => unawaited(_focusFriend(v)));
    });
    // v604 — Daniel : « Le menu ne doit JAMAIS disparaître ». Chat, lien,
    // notification : la carte n'est plus poussée en page, la demande arrive
    // ici (onglet du menu) et n'est consommée qu'une fois.
    final pendingIntent = pawMapPendingIntent.value;
    if (pendingIntent != null) {
      pawMapPendingIntent.value = null;
      _prepareIntentAtMount(pendingIntent);
      WidgetsBinding.instance.addPostFrameCallback(
          (_) => unawaited(_applyIntent(pendingIntent)));
    }
    _pendingIntentWorker = ever<PawMapIntent?>(pawMapPendingIntent, (v) {
      if (v == null || !mounted) return;
      _ensureStarted657('demande');
      pawMapPendingIntent.value = null;
      WidgetsBinding.instance
          .addPostFrameCallback((_) => unawaited(_applyIntent(v)));
    });
    // 610 — patte verte du menu : feuille « En direct maintenant ».
    if (pawMapLiveListRequest610.value > _liveListHandled610) {
      _liveListHandled610 = pawMapLiveListRequest610.value;
      WidgetsBinding.instance
          .addPostFrameCallback((_) => unawaited(_openLiveNowSheet610()));
    }
    _liveListWorker610 = ever<int>(pawMapLiveListRequest610, (v) {
      if (!mounted || v <= _liveListHandled610) return;
      _ensureStarted657('en direct');
      _liveListHandled610 = v;
      WidgetsBinding.instance
          .addPostFrameCallback((_) => unawaited(_openLiveNowSheet610()));
    });
    // 619 — « Modifier le profil » a enregistré un code postal : mon point a
    // bougé → la carte y va et recharge les membres autour, sans redémarrer.
    _profileMovedWorker619 = ever<int>(pawMapProfileMoved619, (_) {
      if (!mounted) return;
      if (!_started657) return; // 657 — carte jamais ouverte : lue à l'ouverture
      WidgetsBinding.instance
          .addPostFrameCallback((_) => unawaited(_onProfileMoved619()));
    });
    // v23.1.353 — refonte PawSpot : les anciens halos "map boost" (tier
    // bronze/silver/gold/platinum + self-halo) sont SUPPRIMÉS de la carte.
    // PawSpot = désormais les spots communautaires 🐾 (couche dédiée,
    // chip doré dans la barre de filtres). Le MapBoostController n'est
    // donc plus initialisé ici.
    _pawSpotController = Get.isRegistered<PawSpotController>()
        ? Get.find<PawSpotController>()
        : Get.put(PawSpotController());
    // Pré-charge le flag benefits.pawspotActive (gate du chip PawSpot).
    // v23.1.371 — Daniel : "laisse PawSpot en ON quand j'ai l'abonnement,
    // OFF seulement si je l'éteins manuellement". Abonné + pas d'OFF
    // mémorisé → la couche s'allume toute seule à chaque ouverture de la
    // carte ; le choix manuel (ON/OFF) est persisté dans GetStorage.
    if (eager657) _startPawSpotBenefits657();

    // v23.1 part 123 — halo pulse pour Platinum.
    // v23.1 part 231 — Daniel : "app lag sur Oppo / petits ecrans".
    // Reduce frequency 200ms → 600ms (5x/sec → ~1.7x/sec). Le halo
    // pulse reste visible mais le main thread est 3x moins solicite
    // par les rebuilds Google Maps Circle. Aussi : 12 → 8 steps pour
    // un cycle complet plus court (visuellement equivalent).
    if (eager657) _startHalo657();
    // 616 (PAM) — point en ligne / hors ligne À JOUR sans relancer l'app :
    // `presence:update` (socket) n'est envoyé qu'aux amis et aux
    // correspondants ; pour les autres membres affichés, l'app sonde toutes
    // les 30 s la route légère GET /friends/members/presence?ids=… (même
    // index que /members/nearby) — seulement carte visible et app au premier
    // plan. Jamais la lourde liste « proches » en boucle.
    if (eager657) _startPresencePoll657();

    // v552 — `canPop` du PopScope est calculé DANS build() : sans ce worker,
    // agrandir la carte ne le recalculait pas et le retour Android quittait
    // quand même l'app (bug n°1 de la spec v3).
    _backGuardWorkers = [

      ever<bool>(_pickingSpotPos, (_) {
        if (mounted) setState(() {});
      }),
      ever<bool>(_pickingReportPos, (_) {
        if (mounted) setState(() {});
      }),
      ever<bool>(_pickingRoutePos, (_) {
        if (mounted) setState(() {});
      }),
    ];

    // v584 — préférences de la carte : copie locale tout de suite, puis le
    // compte (rail, calques, mode nuit, « je cherche »…), et tout changement
    // repart vers le compte (MapPrefsService). Feuille glissante observée
    // pour retirer les rails quand elle monte.
    _applyPrefs(fromAccount: false);
    // v601 — la photo de la dernière carte, posée tout de suite sous la vue
    // Google (caméra initiale calée dessus).
    _initSnapshot();
    _watchPrefs();
    _sheetCtl.addListener(_onSheetMoved);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(_prefs.loadFromAccount().then((remoteNewer) {
        if (!mounted) return;
        if (remoteNewer) _applyPrefs(fromAccount: true);
        // v602 — migration « Voir signaux » enregistrée sur le compte une
        // fois le compte relu (plus jamais rejouée, sur aucun appareil).
        if (_capsuleMigrationPending) {
          _capsuleMigrationPending = false;
          _prefs.update({'capsule': capsuleOrderToSave(_capsuleOrder)});
        }
        if (mounted) setState(() {});
      }));
      _maybeStartCoach();
      _maybeAnnounce();
    });

    // Paris fallback is the initial value — the map renders immediately
    // and _bootstrap() upgrades to real location in the background.
    // 657 — carte en attente : la POSITION est quand même cherchée tout de
    // suite (elle met à jour la position du profil sur le serveur, et la
    // carte sera déjà centrée à l'ouverture) ; seules les lectures de la
    // carte attendent.
    _bootstrap(withData: eager657);
    LocationService.deferPrompt649Listenable.addListener(_onDeferPrompt649);

    // v23.1.190 — pre-warm le cache emoji markers en background. Quand
    // pret, setState force le rebuild des markers map.
    _prewarmEmojiMarkers();
  }

  /// v23.1.190 — Daniel : "pour les signalement au lieu de halo rouge
  /// emoji du signalement". Genere les BitmapDescriptors emoji pour les
  /// 9 types de report (free + premium). Le rendu en bitmap est async
  /// (Canvas → toImage → toByteData → fromBytes) donc on pre-warm le
  /// cache UNE FOIS au mount.
  Future<void> _prewarmEmojiMarkers() async {
    // v23.1.300 — Daniel : "quand je mets pipi / nourriture etc, c'est un halo
    // jaune au lieu de l'emoji". CAUSE : on ne pré-générait QUE 9 types ; tous
    // les autres (pee, food, trash, poison, construction, wildlife...) tombaient
    // sur le pin teardrop coloré par défaut. On pré-warme désormais TOUS les
    // types (ReportTypes.all) → chaque signalement affiche bien son emoji.
    for (final t in ReportTypes.all) {
      try {
        final k = _reportPinKey613(t, false);
        final bd = await _buildReportBitmap613(k);
        _reportEmojiMarkers[k] = bd;
      } catch (e) {
        debugPrint('[PawMap] emoji marker $t failed: $e');
      }
    }
    if (mounted) {
      setState(() => _emojiMarkersReady = true);
    }
  }

  /// v23.1.300 — filet de sécurité : génère à la volée l'emoji d'un type de
  /// report pas encore en cache (pré-warm en cours, ou type renvoyé par le
  /// serveur qui ne serait pas dans ReportTypes.all). Évite qu'un signalement
  /// reste affiché avec le pin coloré par défaut au lieu de son emoji.
  final Set<String> _emojiGenInProgress = {};
  void _ensureEmojiMarker(String type) {
    if (_reportEmojiMarkers.containsKey(type) ||
        _emojiGenInProgress.contains(type)) {
      return;
    }
    _emojiGenInProgress.add(type);
    _buildReportBitmap613(type).then((bd) {
      _reportEmojiMarkers[type] = bd;
      _emojiGenInProgress.remove(type);
      if (mounted) setState(() {});
    }).catchError((Object _) {
      _emojiGenInProgress.remove(type);
    });
  }

  // ─── v551 — REGROUPEMENT DES POINTS (clusters) ───────────────────────────
  // Daniel : « la carte est illisible quand tout se chevauche ». Les points
  // trop proches à l'écran fusionnent en UNE pastille avec le nombre ; un tap
  // zoome dessus et le groupe s'ouvre. Calcul en pixels Web Mercator au zoom
  // courant → le regroupement suit exactement ce que l'œil voit.
  static const double _clusterCellPx = 76;
  // 626 — `_memberClusterCellPx` (cases de 44 pt) remplacé par l'index
  // stable pawmap_cluster626 (56 pt, niveau entier).

  double _mercX(double lng) => (lng + 180.0) / 360.0 * 256.0;
  double _mercY(double lat) {
    final s = math.sin(lat * math.pi / 180.0).clamp(-0.9999, 0.9999);
    return (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * 256.0;
  }

  /// Regroupe [items] par cellule d'écran. Renvoie des groupes non vides.
  List<List<T>> _clusterize<T>(
    List<T> items,
    LatLng Function(T) posOf, {
    double cellPx = _clusterCellPx,
  }) {
    final scale = math.pow(2.0, _zoomLevel).toDouble();
    final cells = <String, List<T>>{};
    for (final it in items) {
      final p = posOf(it);
      final x = _mercX(p.longitude) * scale / cellPx;
      final y = _mercY(p.latitude) * scale / cellPx;
      final key = '${x.floor()}_${y.floor()}';
      (cells[key] ??= <T>[]).add(it);
    }
    return cells.values.toList();
  }

  /// 626 — index de regroupement hiérarchique STABLE, un par couche
  /// (membres, lieux, PawSpots), reconstruit seulement quand les données
  /// changent (empreinte ids + positions). Voir pawmap_cluster626.dart.
  final Map<String, Object> _idx626 = <String, Object>{};

  PawClusterIndex626<T> _index626<T>(
    String layer,
    List<T> items,
    String Function(T) idOf,
    LatLng Function(T) posOf, {
    double Function(int level)? radiusAt,
  }) {
    ({double lat, double lng}) p(T t) {
      final ll = posOf(t);
      return (lat: ll.latitude, lng: ll.longitude);
    }

    final sig = pawClusterSignature626<T>(items, idOf, p);
    final cur = _idx626[layer];
    if (cur is PawClusterIndex626<T> && cur.signature == sig) return cur;
    final idx = PawClusterIndex626<T>(items,
        idOf: idOf, posOf: p, radiusAt: radiusAt, signature: sig);
    _idx626[layer] = idx;
    return idx;
  }

  /// 626 — groupes STABLES de [items] au zoom courant (niveau = partie
  /// entière) : mêmes groupes à même zoom et même zone, quel que soit le
  /// chemin. Les éléments rendus sont ceux de [items] (données fraîches),
  /// retrouvés par identifiant.
  List<List<T>> _clusters626<T>(
    String layer,
    List<T> items,
    String Function(T) idOf,
    LatLng Function(T) posOf, {
    double Function(int level)? radiusAt,
  }) {
    if (items.isEmpty) return <List<T>>[];
    final idx = _index626<T>(layer, items, idOf, posOf, radiusAt: radiusAt);
    final byId = <String, List<T>>{};
    for (final it in items) {
      (byId[idOf(it)] ??= <T>[]).add(it);
    }
    final used = <String, int>{};
    final out = <List<T>>[];
    for (final c in idx.clustersAt(_zoomLevel)) {
      final g = <T>[];
      for (final id in c.ids) {
        final l = byId[id];
        if (l == null) continue;
        final k = used[id] ?? 0;
        if (k >= l.length) continue;
        used[id] = k + 1;
        g.add(l[k]);
      }
      if (g.isNotEmpty) out.add(g);
    }
    return out;
  }

  /// 626 — toucher un groupe : la carte ZOOME (animation) sur l'emprise
  /// réelle de ses membres, au moins jusqu'au niveau où il se divise.
  /// Points superposés ou zoom max : la liste du groupe (jamais d'anneau
  /// qui jette les gens à des centaines de km de leur vraie position).
  Future<void> _tapCluster626(
    String layer,
    List<LatLng> pts,
    List<String> ids, {
    List<Map<String, dynamic>> members = const [],
    List<MapPOI> places = const [],
    List<PawSpotModel> spots = const [],
  }) async {
    if (!mounted) return;
    final stacked = members.isNotEmpty &&
        places.isEmpty &&
        spots.isEmpty &&
        pawMapClusterIsStacked(pts, samePerson: pawMapSamePerson(members));
    final idx = _idx626[layer];
    final int? exp = idx is PawClusterIndex626
        ? idx.expansionLevel(ids, fromZoom: _zoomLevel)
        : null;
    final Size scr = MediaQuery.sizeOf(context);
    // Zone utile : sous l'en-tête (~134), au-dessus du menu (~116), entre
    // les rails (~72 de chaque côté), avec de l'air.
    final double w = math.max(120.0, scr.width - 2 * 72);
    final double h = math.max(160.0, scr.height - 134 - 116 - 60);
    final t = stacked
        ? null
        : pawClusterTapTarget626(
            pts: [for (final p in pts) pawMercatorPx(p.latitude, p.longitude, 0)],
            w: w,
            h: h,
            currentZoom: _zoomLevel,
            expansionLevel: exp,
          );
    if (kDebugMode) {
      PawMapScreen.debugTap626 = <String, Object?>{
        'layer': layer,
        'n': ids.length,
        'from': _zoomLevel,
        'exp': exp,
        'to': t?.zoom,
        'list': t == null,
      };
    }
    if (t == null) {
      _openClusterList(members: members, places: places, spots: spots);
      return;
    }
    final ctl = await _activeMapCtl();
    if (ctl == null) return;
    _fade.pulse();
    await ctl.animateCamera(CameraUpdate.newLatLngZoom(
        LatLng(t.center.lat, t.center.lng), t.zoom));
  }

  /// 625 — position où un groupe est posé : celle de son membre le plus
  /// central (médoïde en pixels Mercator), jamais la moyenne.
  LatLng _anchor625<T>(List<T> group, LatLng Function(T) posOf) {
    if (group.length == 1) return posOf(group.first);
    return posOf(pawAnchorOf625<T>(group, (t) {
      final p = posOf(t);
      return pawMercatorPx(p.latitude, p.longitude, 0);
    }));
  }

  // 626 — `_centroid` (moyenne = en mer entre deux côtes) et `_zoomToCluster`
  // remplacés par `_anchor625` et `_tapCluster626`.

  void _openClusterList({
    required List<Map<String, dynamic>> members,
    required List<MapPOI> places,
    required List<PawSpotModel> spots,
  }) {
    final items = <PawMapClusterItem>[];
    // v594 — Daniel (26/09) : « 2 membres ici » pour UNE personne gardienne +
    // promeneuse. Une ligne PAR PERSONNE (ses rôles en sous-titre) ; la
    // fiche s'ouvre avec un onglet par rôle.
    String roleLabel(String role) => role == 'walker'
        ? 'pawmap_legend_walker'.tr
        : (role == 'owner' ? 'pawmap_legend_owner'.tr : 'pawmap_legend_sitter'.tr);
    for (var i = 0; i < members.length; i++) {
      final p = members[i];
      final roles = pawMapPersonRoles(p);
      final first = roles.isNotEmpty
          ? roles.first
          : (p['_role'] ?? p['role'] ?? '').toString().toLowerCase();
      items.add(PawMapClusterItem(
        id: 'm:$i',
        title: (p['name'] ?? '').toString(),
        subtitle: () {
          final labels = roles.map(roleLabel).join(' · ');
          final ll = pawMapMemberLatLng(p);
          final d = _distanceLabelTo(ll?.latitude, ll?.longitude);
          return d.isEmpty ? labels : '$labels · $d';
        }(),
        color: PawMapLegend.roleColor(first),
        avatar: (p['avatar'] ?? '').toString(),
        icon: PawMapLegend.roleIcon(first),
      ));
    }
    for (final poi in places) {
      items.add(PawMapClusterItem(
        id: 'p:${poi.id}',
        title: poi.title,
        subtitle: PoiCategories.label(poi.category),
        color: PawMapLegend.placeColor(poi.category),
        icon: Icons.place_rounded,
      ));
    }
    for (final s in spots) {
      items.add(PawMapClusterItem(
        id: 's:${s.id}',
        title: s.name,
        subtitle: PawSpotTypes.label(s.type),
        color: s.isGolden ? PawMapLegend.gold : PawMapLegend.ink,
        icon: Icons.pets_rounded,
      ));
    }
    if (items.isEmpty) return;
    final n = items.length;
    showPawMapSheet<void>(
      context,
      PawMapClusterList(
        title: members.isNotEmpty
            ? 'pawmap_cluster_members_title'.trParams({'n': '$n'})
            : 'pawmap_cluster_places_title'.trParams({'n': '$n'}),
        items: items,
        onOpen: (it) {
          Navigator.of(context).pop();
          if (it.id.startsWith('m:')) {
            final idx = int.tryParse(it.id.substring(2)) ?? -1;
            if (idx < 0 || idx >= members.length) return;
            final person = members[idx];
            final entries = pawMapExpandRoles(person);
            final ll = pawMapMemberLatLng(person);
            final bool friend = person['isFriend'] == true ||
                _friendController.isFriendWithAny(pawMapPersonIds(person));
            if (entries.length > 1) {
              _tapMemberEntry(_defaultRoleEntry(entries),
                  roleEntries: entries,
                  fromMarker: false,
                  isFriend: friend,
                  lat: ll?.latitude,
                  lng: ll?.longitude);
              return;
            }
            final p = entries.first;
            final id = (p['id'] ?? p['_id'] ?? '').toString();
            final loc = p['location'] is Map ? p['location'] as Map : null;
            final c = loc != null && loc['coordinates'] is List ? loc['coordinates'] as List : null;
            _onNearbyTap(
              id: id,
              role: (p['_role'] ?? '').toString().toLowerCase(),
              name: (p['name'] ?? '').toString(),
              online: p['isOnline'] != false && p['online'] != false,
              premium: p['isPremium'] == true,
              lat: c != null && c.length >= 2 ? (c[1] as num).toDouble() : null,
              lng: c != null && c.length >= 2 ? (c[0] as num).toDouble() : null,
              avatar: (p['avatar'] ?? '').toString(),
              approx: p['approx'] == true,
              approxKm: (p['approxKm'] as num?)?.toDouble() ?? 1.0,
              rating: (p['rating'] as num?)?.toDouble() ?? 0,
              reviewsCount: (p['reviewsCount'] as num?)?.toInt() ?? 0,
              priceFrom: (p['priceFrom'] as num?)?.toDouble() ?? 0,
              priceAlt: p['priceAlt'] is Map ? p['priceAlt'] as Map : null,
              priceUnit: (p['priceUnit'] ?? '').toString(), // 620
              currency: (p['currency'] ?? 'EUR').toString(),
              verified: pawIdentityVerified(p),
              boosted: p['isBoosted'] == true,
              availableToday: p['availableToday'] == true,
              isFriend: friend,
              personIds: pawMapPersonIds(p),
            );
          } else if (it.id.startsWith('p:')) {
            final poi = places.firstWhereOrNull((x) => x.id == it.id.substring(2));
            if (poi != null) _showPoiBottomSheet(poi);
          } else {
            final s = spots.firstWhereOrNull((x) => x.id == it.id.substring(2));
            if (s != null) _showPawSpotDetail(s);
          }
        },
      ),
    );
  }

  /// v584 — fiche COURTE d'un membre (LEGENDE_PAWMAP.md, « Réserver en
  /// touchant un utilisateur ») : 1er appui = cette fiche (photo, prix,
  /// étoiles, « Identité vérifiée », dispo aujourd'hui) avec un gros bouton
  /// « Réserver » à sa couleur de rôle ; 2e appui = directement l'écran de
  /// réservation (pas le profil), animal et service pré-remplis. « Voir le
  /// profil » reste un lien. Propriétaire → « Proposer mes services » s'il a
  /// une demande, sinon « Ajouter en ami » / « Message ». Sans compte →
  /// inscription, puis retour.
  /// v565 — l'état de la demande d'ami est relu depuis le serveur à
  /// l'ouverture (jamais une liste périmée).
  bool _memberSheetRefreshed = false;

  bool get _viewerLoggedIn =>
      (SecureTokenStore.currentToken() ?? '').isNotEmpty;

  /// v585 — [serverFriend] : drapeau `isFriend` du serveur (calculé sur TOUS
  /// les profils des deux personnes), lu EN PREMIER ; [personIds] : tous les
  /// ids de rôle du membre (l'amitié a pu être nouée sous un autre rôle).
  /// 610 — une personne qui me suit : en direct → la carte la suit ; ami à
  /// position connue → la carte va sur lui ; sinon sa fiche.
  void _openFollower610(PawFollower610 f) {
    if (!mounted) return;
    FriendPosition? fp = _liveMap.friendPositions[f.id];
    if (fp == null) {
      for (final p in _liveMap.friendPositions.values) {
        if (p.allIds.contains(f.id.toLowerCase())) {
          fp = p;
          break;
        }
      }
    }
    if (fp != null && fp.liveState != FriendLiveState.seen) {
      unawaited(_focusFriend(PawMapFriendFocus(
        userId: fp.userId,
        role: fp.role.isEmpty ? f.role : fp.role,
        name: f.name,
        avatar: f.avatar,
        lat: fp.latitude,
        lng: fp.longitude,
        live: true,
        approxKm: 0,
        personIds: fp.personIds,
      )));
      return;
    }
    final friend = _friendController.friends
        .firstWhereOrNull((x) => x.other != null && x.other!.matchesId(f.id));
    final focus = friend == null ? null : pawMapFriendFocusFor(friend.other!);
    if (focus != null) {
      unawaited(_focusFriend(focus));
      return;
    }
    _onNearbyTap(
      id: f.id,
      role: f.role,
      name: f.name,
      avatar: f.avatar,
      online: true,
      premium: false,
      isFriend: f.isFriend,
    );
  }

  // ─── 610 — patte verte : « En direct maintenant » ─────────────────────────

  Worker? _liveListWorker610;
  static int _liveListHandled610 = 0;
  Worker? _profileMovedWorker619;

  /// 619 — nouvelle position du compte (code postal) : caméra dessus, puis
  /// rechargement des membres et des demandes autour.
  Future<void> _onProfileMoved619() async {
    final at = pawMapProfileMovedTo619.value;
    if (at == null || !mounted) return;
    _holdCamera();
    final ctl = await _activeMapCtl();
    await ctl?.animateCamera(CameraUpdate.newLatLngZoom(at, 14));
    if (!mounted) return;
    await _loadNearbyProviders();
  }
  bool _liveNowOpen610 = false;

  /// Liste des amis en direct ; un appui = la carte vole sur lui au zoom
  /// piéton et le SUIT (même chemin que le chat : `_focusFriend`).
  Future<void> _openLiveNowSheet610() async {
    if (!mounted || _liveNowOpen610) return;
    final lives = _liveMap.liveFriendList;
    if (lives.isEmpty) return;
    final friendsById = <String, Friendship>{
      for (final f in _friendController.friends)
        if (f.other != null) f.other!.id.trim().toLowerCase(): f,
    };
    String nameOf(FriendPosition p) {
      if (p.name.trim().isNotEmpty) return p.name.trim();
      for (final id in <String>[p.userId, ...p.personIds]) {
        final f = friendsById[id.trim().toLowerCase()];
        if (f != null) return f.other!.name;
      }
      return '';
    }
    String avatarOf(FriendPosition p) {
      if (p.avatar.trim().isNotEmpty) return p.avatar.trim();
      for (final id in <String>[p.userId, ...p.personIds]) {
        final f = friendsById[id.trim().toLowerCase()];
        if (f != null) return f.other!.avatar;
      }
      return '';
    }
    final entries = <PawLiveNowEntry610>[
      for (final p in lives)
        PawLiveNowEntry610(
          id: p.userId,
          name: nameOf(p),
          avatar: avatarOf(p),
          role: p.role,
          since: _liveMap.friendLiveSince[p.userId],
          lost: p.liveState == FriendLiveState.lost,
        ),
    ];
    _liveNowOpen610 = true;
    PawLiveNowEntry610? picked;
    try {
      await showModalBottomSheet<void>(
        context: context,
        backgroundColor: Colors.transparent,
        isScrollControlled: true,
        useSafeArea: true,
        builder: (ctx) => Padding(
          padding: EdgeInsets.fromLTRB(12.w, 0, 12.w, 12.h + appBottomInset(ctx)),
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.6),
            child: PawLiveNowSheet610(
              entries: entries,
              onPick: (e) {
                picked = e;
                Navigator.of(ctx).pop();
              },
            ),
          ),
        ),
      );
    } finally {
      _liveNowOpen610 = false;
    }
    final e = picked;
    if (e == null || !mounted) return;
    final fp = _liveMap.friendPositions[e.id];
    if (fp == null) {
      PawSignal.show(context, PawSignalKind.hidden, 'friends588_not_on_map'.tr);
      return;
    }
    await _focusFriend(PawMapFriendFocus(
      userId: fp.userId,
      role: fp.role.isEmpty ? 'owner' : fp.role,
      name: e.name,
      avatar: e.avatar,
      lat: fp.latitude,
      lng: fp.longitude,
      live: true,
      approxKm: 0,
      personIds: fp.personIds,
    ));
  }

  // ─── 610 — demandes d'amis sur la PawMap ─────────────────────────────────

  final RxInt _friendReqRev610 = 0.obs;

  /// Accepter = même appel que l'écran Amis (`POST /friends/:id/accept`) ;
  /// la pastille du menu, de l'écran Amis et de la barre suit la même liste.
  Future<void> _acceptFriendReq610(Friendship f) async {
    PawFriendReqSession610.handled.add(f.id);
    _friendReqRev610.value++;
    final ok = await _friendController.accept(f.id);
    if (!mounted) return;
    if (!ok) {
      PawFriendReqSession610.handled.remove(f.id);
      _friendReqRev610.value++;
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'common_try_again'.tr);
      return;
    }
    CustomSnackbar.showSuccess(
      title: 'pm610_req_badge'.tr,
      message: 'pm610_now_friends'.trParams(
          <String, String>{'name': pawFirstName610(f.other?.name ?? '')}),
    );
    if (mounted) setState(() {});
  }

  /// Refuser = `POST /friends/:id/decline` (écran Amis).
  Future<void> _declineFriendReq610(Friendship f) async {
    PawFriendReqSession610.handled.add(f.id);
    _friendReqRev610.value++;
    final ok = await _friendController.decline(f.id);
    if (!mounted) return;
    if (!ok) {
      PawFriendReqSession610.handled.remove(f.id);
      _friendReqRev610.value++;
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'common_try_again'.tr);
      return;
    }
    CustomSnackbar.showInfo(
        title: 'pm610_req_badge'.tr, message: 'pm610_declined'.tr);
    if (mounted) setState(() {});
  }

  /// 610 — un ami trouvé par la loupe : même chemin que le chat / la liste
  /// d'amis (vol doux, suivi s'il est en direct) ; masqué ou sans position →
  /// pastille « Cet ami n'est pas visible sur la carte », rien d'autre.
  void _showFriendFromSearch610(Friendship f) {
    final o = f.other;
    if (o == null) return;
    final focus = pawMapFriendFocusFor(o,
        live: pawMapLivePositionOf(o, _liveMap.friendPositions));
    if (focus == null) {
      PawSignal.show(context, PawSignalKind.hidden, 'friends588_not_on_map'.tr);
      return;
    }
    unawaited(_focusFriend(focus));
  }

  /// 610 — point de la couche monde (position FLOUTÉE, « visible par tous »)
  /// d'un membre trouvé par la loupe ; null s'il n'y est pas.
  Map<String, dynamic>? _worldPointOf610(Map<String, dynamic> m) {
    final id = (m['id'] ?? '').toString();
    if (id.isEmpty) return null;
    for (final w in _worldMembers) {
      if (pawMapPersonIds(w).contains(id)) return w;
    }
    return null;
  }

  LatLng? _latLngOf610(Map<String, dynamic>? w) {
    final c = (w?['location'] as Map?)?['coordinates'];
    if (c is List && c.length >= 2 && c[0] is num && c[1] is num) {
      return LatLng((c[1] as num).toDouble(), (c[0] as num).toDouble());
    }
    return null;
  }

  /// 610 — fiche du membre trouvé (« Ajouter en ami », Réserver…).
  void _openMemberFromSearch610(Map<String, dynamic> m) {
    final w = _worldPointOf610(m);
    final at = _latLngOf610(w);
    _onNearbyTap(
      id: (m['id'] ?? '').toString(),
      role: (m['role'] ?? 'owner').toString(),
      name: (m['name'] ?? '').toString(),
      avatar: (m['avatar'] ?? '').toString(),
      online: false,
      premium: w?['isPremium'] == true,
      lat: at?.latitude,
      lng: at?.longitude,
      approx: true,
      approxKm: (w?['approxKm'] as num?)?.toDouble() ?? 1,
      personIds: w == null ? const <String>[] : pawMapPersonIds(w),
    );
  }

  /// 610 — « Voir sur la carte » : la carte va sur la position floutée.
  Future<void> _seeMemberOnMap610(Map<String, dynamic> m) async {
    final at = _latLngOf610(_worldPointOf610(m));
    if (at == null) return;
    _holdCamera();
    final ctl = await _activeMapCtl();
    await ctl?.animateCamera(CameraUpdate.newLatLngZoom(at, 14));
  }

  /// Demande reçue (non traitée) de l'un de ces ids, ou null.
  Friendship? _incomingFrom610(Iterable<String> ids) {
    for (final x in ids) {
      final f = _friendController.incomingRequestFrom(x);
      if (f != null &&
          f.other != null &&
          !PawFriendReqSession610.handled.contains(f.id)) {
        return f;
      }
    }
    return null;
  }

  /// Fiche courte d'une demande reçue (appui sur la carte, sur le badge de
  /// l'épingle, ou « Demande reçue » dans la fiche du membre).
  void _openFriendReqSheet610(Friendship f) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(14.w, 0, 14.w, 14.h + appBottomInset(ctx)),
        child: PawFriendRequestCard610(
          request: f,
          onAccept: () async {
            Navigator.of(ctx).pop();
            await _acceptFriendReq610(f);
          },
          onDecline: () async {
            Navigator.of(ctx).pop();
            await _declineFriendReq610(f);
          },
          onClose: () => Navigator.of(ctx).pop(),
        ),
      ),
    );
  }

  PawFriendState _relationState(String uid,
      {bool serverFriend = false, List<String> personIds = const []}) {
    final ids = {uid, ...personIds}.where((x) => x.isNotEmpty).toList();
    return pawMapRelationState(
      serverFriend: serverFriend,
      isFriend: _friendController.isFriendWithAny(ids),
      sent: ids.any(_friendController.hasPendingRequestTo),
      incoming: ids.any((x) => _friendController.incomingRequestFrom(x) != null),
    );
  }

  /// 655 (lot 8) — distance annoncée au prestataire pour une demande : de SA
  /// position de profil au point affiché (même règle que l'accueil et que le
  /// serveur qui l'autorise à postuler) ; à défaut, celle du serveur.
  /// Lot 9 (BOB B) — `distanceKm655` du serveur d'abord (la même que chez le
  /// propriétaire), sinon le calcul ci-dessus.
  double _reqKm655(NearbyRequestPost r) => providerSortKm655(
      serverKm: r.distanceKm655,
      calcKm: providerKm655(myProfilePoint655(), r.lat, r.lng),
      fallback: r.distanceKm);

  /// « ~8 km » (serveur) ou « 3,8 km » (calcul) ; '' si inconnue.
  String _reqKmLabel655(NearbyRequestPost r) => providerKmLabel655(
      serverKm: r.distanceKm655,
      calcKm: providerKm655(myProfilePoint655(), r.lat, r.lng) ??
          (r.distanceKm > 0 ? r.distanceKm : null));

  String _distanceLabelTo(double? lat, double? lng) {
    final me = _userPosition;
    if (me == null || lat == null || lng == null) return '';
    return pawKm655(_distanceKm(me, LatLng(lat, lng)));
  }

  void _onNearbyTap({
    required String id,
    required String role,
    required String name,
    required bool online,
    required bool premium,
    double? lat,
    double? lng,
    String avatar = '',
    bool approx = false,
    double approxKm = 1,
    double rating = 0,
    int reviewsCount = 0,
    double priceFrom = 0,
    // v605 — tarif semaine / mois quand il n'y a pas de tarif jour.
    Map? priceAlt,
    // 620 — unité du tarif d'entrée (day | night | visit | walk | hour).
    String priceUnit = '',
    String currency = 'EUR',
    bool verified = false,
    bool boosted = false,
    bool availableToday = false,
    bool isFriend = false,
    // v585 — tous les ids de rôle de la personne (amitié nouée sous un autre).
    List<String> personIds = const [],
    // v584 (25/09) — ami en direct (`live` / `lost`) → « Suivre la balade ».
    PawFollowState? liveState,
    // Dernier signe de vie connu (ami sans partage) → « vu il y a X ».
    DateTime? lastSeenAt,
    // v589 — vrai quand l'appel vient d'un ROND de la carte (toucher en deux
    // temps) ; depuis une liste, la fiche s'ouvre tout de suite.
    bool fromMarker = false,
    // v594 — une personne à plusieurs rôles : une entrée par rôle (onglets
    // de la fiche, bouton « Profil » multicolore, bulle duo).
    List<Map<String, dynamic>> roleEntries = const [],
    // 655 (lot 8) — vidéo de présentation portée par la couche (nearby /
    // world, côté serveur) : bouton lecture dès la bulle du 1er appui.
    PresentationVideo655? video,
  }) {
    _holdCamera(); // v605 — un profil ouvert garde la caméra
    final PawRank611? rank611 = _personRank611(id, personIds, roleEntries);
    final PawPins618? pins618 = _personPins618(id, personIds, roleEntries); // 618
    final List<String> personRoleList = roleEntries.length > 1
        ? pawMapOrderedRoles(roleEntries
            .map((e) => (e['_role'] ?? e['role'] ?? '').toString()))
        : <String>[role];
    // v589 — Daniel : « quand je clique sur un ami ou un utilisateur, ça
    // zoome sur lui (pour le suivre par exemple), et si je retouche, voir le
    // profil sort ». 1er toucher = la carte vole sur lui (zoom rue) et le
    // sélectionne ; 2e toucher sur le MÊME rond (dans les 30 s) = sa fiche.
    final now = DateTime.now();
    final bool secondTap = _focusTapId == id &&
        _focusTapAt != null &&
        now.difference(_focusTapAt!) < const Duration(seconds: 30);
    // 623 (maquette 26/10) — toucher le MÊME profil : bulle masquée, caméra
    // remise comme avant (la fiche s'ouvre par « Profil › » de la carte focus).
    if (fromMarker && _focusTapId != null && _focusTapId == id) {
      _deselect2610();
      return;
    }
    if (fromMarker && !secondTap && lat != null && lng != null) {
      // v590 — handoff §2/§4 : zoom + CARTE FOCUS (Profil › / ✕).
      final String dist = approx ? '' : _distanceLabelTo(lat, lng);
      final duo = roleEntries.length > 1
          ? pawMapPersonPriceBubble(
              roleEntries,
              shows: (r) => pawMapShowsPriceBubble(_role, r),
              shownRoles: const <String>{},
              format: _payFmt655(id),
              unitSuffix: _priceUnitSuffix,
            )
          : null;
      final String price = duo != null
          ? duo.text.replaceAll('|', ' · ')
          : ((role == 'sitter' || role == 'walker') &&
                  pawMapShowsPriceBubble(_role, role)
              ? pawMapRolePriceText(
                  {'priceFrom': priceFrom, 'priceAlt': priceAlt, 'priceUnit': priceUnit, 'currency': currency},
                  format: _payFmt655(id),
                  unitSuffix: _priceUnitSuffix)
              : '');
      final bool walking = liveState == PawFollowState.live;
      final String info = [
        if (walking) 'pawmap590_focus_walking'.tr,
        if (price.isNotEmpty) price,
        if (dist.isNotEmpty) dist,
        if (!walking && price.isEmpty && dist.isEmpty)
          'pawmap590_role_$role'.tr,
      ].join(' · ');
      _selectedNearbyId = id;
      _focusFirstTap(
        LatLng(lat, lng),
        PawFocusInfo(
          key: id,
          name: name,
          role: role,
          info: info,
          avatar: avatar,
          live: walking,
          friend: isFriend,
          roles: personRoleList,
          verified: verified,
          rank: rank611, // 611
          pins: pins618, // 618
          video: (role == 'sitter' || role == 'walker') && _role == 'owner' ? video : null,
          onPlayVideo: video == null
              ? null
              : () {
                  track654(kEvPawMapVideoPlayed655, path: '/app/pawmap');
                  unawaited(showVideoSheet655(context,
                      video: video, name: name, role: role, providerId: id));
                },
          onOpen: () => _onNearbyTap(
            id: id,
            role: role,
            name: name,
            online: online,
            premium: premium,
            lat: lat,
            lng: lng,
            avatar: avatar,
            approx: approx,
            approxKm: approxKm,
            rating: rating,
            reviewsCount: reviewsCount,
            priceFrom: priceFrom,
            priceAlt: priceAlt,
            currency: currency,
            verified: verified,
            boosted: boosted,
            availableToday: availableToday,
            isFriend: isFriend,
            personIds: personIds,
            liveState: liveState,
            lastSeenAt: lastSeenAt,
            roleEntries: roleEntries,
          ),
        ),
      );
      // 623 — plus d'indice « touche encore pour le profil » : un 2e toucher
      // masque désormais la bulle (maquette 26/10).
      return;
    }
    _clearFocus();
    _focusTapId = null;
    _focusTapAt = null;
    _selectedNearbyId = id;
    _memberSheetRefreshed = false;
    if (mounted) setState(() {});
    final bool onlineNow = _liveMap.isOnline(id) ?? online;
    final bool friendNow = isFriend ||
        _friendController.isFriendWithAny({id, ...personIds});
    // Un ami qui partage en ce moment : même sans passer par son rond live.
    final livePos = _liveMap.friendPositions[id];
    final PawFollowState? liveNow = liveState ??
        (friendNow && livePos != null && livePos.liveState != FriendLiveState.seen
            ? (livePos.isLost ? PawFollowState.lost : PawFollowState.live)
            : null);
    final DateTime? seenAt = lastSeenAt ?? livePos?.seenAt;
    final String seenLabel = seenAt == null ? '' : _timeAgo(seenAt);
    var rates = <PawMapRateLine>[];
    PresentationVideo655? video655; // 655 (lot 7) — lue avec les tarifs
    final bool hasOpenRequest = role == 'owner' &&
        _requests.any((r) => r.ownerId == id);
    final member = PawMapMemberData(
      id: id,
      role: role,
      name: name,
      avatar: avatar,
      online: onlineNow,
      premium: premium,
      boosted: boosted,
      verified: verified,
      availableToday: availableToday,
      isFriend: friendNow,
      approx: approx,
      approxKm: approxKm,
      rating: rating,
      reviewsCount: reviewsCount,
      priceFrom: priceFrom,
      currency: currency,
      hasOpenRequest: hasOpenRequest,
      distanceLabel: approx ? '' : _distanceLabelTo(lat, lng),
      rank: rank611, // 611
      pins: pins618, // 618
    );
    // v605 — « dès 100 €/sem » quand seul un tarif semaine / mois existe.
    // 655 (audit 12) — frais compris pour celui qui paie, tarif brut sinon.
    final priceLabel = pawMapRolePriceText(
        {'priceFrom': priceFrom, 'priceAlt': priceAlt, 'priceUnit': priceUnit, 'currency': currency},
        format: viewerPays655(_role) && (role == 'sitter' || role == 'walker')
            ? _payFmt655(id)
            : CurrencyHelper.formatCompact,
        unitSuffix: _priceUnitSuffix);
    PawFriendState reqState =
        _relationState(id, serverFriend: friendNow, personIds: personIds);
    // 611 — destination d'un itinéraire vers cette personne.
    final Set<String> routeIds611 = <String>{id, ...personIds}
        .map((x) => x.trim().toLowerCase())
        .where((x) => x.isNotEmpty)
        .toSet();
    String? routeLiveKey611;
    LatLng? routeLive611;
    if (friendNow) {
      for (final e in _liveMap.friendPositions.entries) {
        final fp = e.value;
        if (fp.liveState == FriendLiveState.seen) continue;
        if (fp.allIds.any(routeIds611.contains)) {
          routeLiveKey611 = e.key;
          routeLive611 = LatLng(fp.latitude, fp.longitude);
          break;
        }
      }
    }
    final PawRouteTarget611? routeTarget611 = pawRouteTarget611(
      personIds: routeIds611.toList(),
      world: friendNow ? <Map<String, dynamic>>[..._worldMembers, ..._nearbyProviders] : const [],
      live: routeLive611,
      tapped: lat != null && lng != null ? LatLng(lat, lng) : null,
      tappedApprox: approx || !pawDirectionsAllowed611(approx: approx),
    );
    showPawMapSheet<void>(
      context,
      StatefulBuilder(
        builder: (ctx, setSheet) {
          if (!_memberSheetRefreshed) {
            _memberSheetRefreshed = true;
            unawaited(_friendController.loadRequests().then((_) {
              if (!ctx.mounted) return;
              if (reqState != PawFriendState.busy &&
                  reqState != PawFriendState.error) {
                setSheet(() => reqState = _relationState(id,
                    serverFriend: friendNow, personIds: personIds));
              }
            }));
            // v584 (25/09, point 8) — les tarifs du prestataire, dans SA
            // devise, avant « Réserver » (un appel léger).
            if (role == 'sitter' || role == 'walker') {
              unawaited(_loadProviderRates(id: id, role: role, currency: currency)
                  .then((r) async {
                // 655 (audit 12) — celui qui paie voit les tarifs frais
                // compris (taux du serveur pour CE prestataire).
                if (viewerPays655(_role)) {
                  await loadOwnerFee655(id, role);
                  r = r.withOwnerFee(ownerFeeFor655(id, isTop: false));
                }
                if (!ctx.mounted) return;
                setSheet(() {
                  rates = r.lines;
                  video655 = r.video;
                });
              }));
            }
          }
          final PresentationVideo655? v655 = video655;
          final sheet = PawMapMemberSheet(
            member: member,
            // 655 (lot 7) — le même petit bouton lecture que la liste des
            // candidats, sur la photo ; la vidéo se lit sans quitter la carte.
            video: v655,
            onPlayVideo: v655 == null
                ? null
                : () {
                    track654(kEvPawMapVideoPlayed655, path: '/app/pawmap');
                    unawaited(showVideoSheet655(ctx,
                        video: v655,
                        name: name,
                        role: role,
                        providerId: id));
                  },
            viewerRole: _role,
            viewerLoggedIn: _viewerLoggedIn,
            friendState: reqState,
            priceLabel: priceLabel,
            liveState: liveNow,
            seenLabel: seenLabel,
            rates: rates,
            onFollow: liveNow == null
                ? null
                : () {
                    Navigator.of(ctx).pop();
                    unawaited(_sheetTo(PawSheetStop.low));
                    final fp = _liveMap.friendPositions[id];
                    _startFollow(
                      id,
                      fp != null ? LatLng(fp.latitude, fp.longitude) : LatLng(lat ?? 0, lng ?? 0),
                      name,
                      avatar: avatar,
                      role: role,
                    );
                  },
            onSignup: () {
              Navigator.of(ctx).pop();
              SignupWallSheet.show(
                trigger: 'booking',
                name: name,
                recommendedRole: 'pet_owner',
              );
            },
            onBook: () {
              Navigator.of(ctx).pop();
              _bookMember(id: id, role: role, name: name, currency: currency);
            },
            onProfile: () {
              Navigator.of(ctx).pop();
              _openMemberProfile(id: id, role: role, name: name, avatar: avatar);
            },
            onMessage: () {
              Navigator.of(ctx).pop();
              unawaited(_openConversationWith(
                  id: id, role: role, name: name, avatar: avatar));
            },
            onPropose: () {
              Navigator.of(ctx).pop();
              final req = _requests.firstWhereOrNull((r) => r.ownerId == id);
              if (req != null) _showRequestBottomSheet(req);
            },
            // 611 — ami : vraie position (ou son direct, suivi) ; non-ami
            // flouté : pas d'itinéraire (un point faux trompe).
            onDirections: routeTarget611 == null
                ? null
                : () {
                    Navigator.of(ctx).pop();
                    _startDirections(routeTarget611.dest,
                        followFriendId: routeTarget611.followLive ? routeLiveKey611 : null,
                        followName: name,
                        friendId: friendNow ? id : null);
                  },
            onFriend: () async {
              if (reqState == PawFriendState.incoming) {
                Navigator.of(ctx).pop();
                // 610 — Accepter / Refuser ici, sans quitter la carte.
                final req = _incomingFrom610(<String>[id, ...personIds]);
                if (req != null && req.other != null) {
                  _openFriendReqSheet610(req);
                } else {
                  _openScreen(() => const FriendsScreen(initialIndex: 1));
                }
                return;
              }
              if (reqState == PawFriendState.friends ||
                  reqState == PawFriendState.sent) {
                return;
              }
              setSheet(() => reqState = PawFriendState.busy);
              // POST /friends/request (même route que l'onglet Amis).
              final err = await _friendController.sendRequest(id, role);
              if (!ctx.mounted) return;
              setSheet(() {
                if (err.isEmpty) {
                  reqState = PawFriendState.sent;
                } else if (err == 'ALREADY_ACCEPTED') {
                  reqState = PawFriendState.friends;
                } else if (err.startsWith('ALREADY')) {
                  reqState = PawFriendState.sent;
                } else {
                  reqState = PawFriendState.error;
                }
              });
              if (err.isNotEmpty && !err.startsWith('ALREADY')) {
                CustomSnackbar.showError(
                    title: 'common_error'.tr, message: err);
              }
            },
          );
          if (roleEntries.length < 2) return sheet;
          // v594 — un onglet par rôle : changer d'onglet rouvre la fiche du
          // rôle choisi (tarifs, réservation, profil de CE rôle).
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              PawRoleTabs(
                roles: personRoleList,
                selected: role,
                onSelect: (r) {
                  final e = roleEntries.firstWhereOrNull((x) =>
                      (x['_role'] ?? x['role'] ?? '').toString().toLowerCase() == r);
                  if (e == null) return;
                  Navigator.of(ctx).pop();
                  _tapMemberEntry(e,
                      roleEntries: roleEntries,
                      fromMarker: false,
                      isFriend: friendNow,
                      lat: lat,
                      lng: lng);
                },
              ),
              Flexible(child: sheet),
            ],
          );
        },
      ),
    ).whenComplete(() {
      _selectedNearbyId = null;
      if (mounted) setState(() {});
    });
  }

  /// « Voir le profil » (lien secondaire) : la fiche complète.
  /// v584 (25/09, point 19) — Daniel : « Voir le profil » d'un membre le
  /// renvoyait vers SA page « Mes amis » quand le membre était propriétaire.
  /// La fiche s'ouvre selon le rôle DU MEMBRE : gardien → fiche gardien,
  /// promeneur → fiche promeneur, propriétaire (ou rôle inconnu) → fiche
  /// propriétaire publique. Écran empilé : le retour ramène à la carte.
  void _openMemberProfile({
    required String id,
    required String role,
    String name = '',
    String avatar = '',
  }) {
    final page = pawMapMemberProfilePage(id: id, role: role, name: name, avatar: avatar);
    Get.to(() => page);
  }

  /// 2e appui = l'écran de réservation, DIRECTEMENT (pas le profil), avec le
  /// service par défaut (garde si gardien, promenade si promeneur) et mon
  /// premier animal déjà cochés. Restent à choisir : dates et paiement.
  /// Les tarifs viennent de la fiche du prestataire (un appel léger).
  Future<void> _bookMember({
    required String id,
    required String role,
    required String name,
    required String currency,
  }) async {
    if (!_viewerLoggedIn) {
      await SignupWallSheet.show(
          trigger: 'booking', name: name, recommendedRole: 'pet_owner');
      return;
    }
    // v586 (point 8, Daniel : « les 3 rôles doivent pouvoir réserver ») —
    // un gardien / promeneur réserve avec son PROFIL PROPRIÉTAIRE : même
    // dialogue et même bascule que la fiche complète (`runAsOwner`).
    final r = await _loadProviderRates(id: id, role: role, currency: currency);
    if (!mounted) return;
    // 620 (Daniel, 24/10 : « que ça marche en publication directe mais aussi
    // dans la PawMap ») — « Demander à … » passe par le MÊME formulaire que
    // « Publier ma demande » : 4 services (visite à domicile comprise),
    // 3 modes de dates, visites par jour, estimation avec SON tarif, demande
    // adressée (`targetProvider`) et synchronisée (PawMap, Mes annonces,
    // cloche). Un service sans tarif chez lui n'est pas proposé.
    final target = TargetProvider620(
      id: id,
      role: role == 'walker' ? 'walker' : 'sitter',
      name: name,
      currency: r.currency,
      rateDay: r.daily ?? r.hourly ?? r.weekly ?? r.monthly,
      rateVisit: r.visit,
      rateWalk: r.halfHour ?? r.hourly ?? r.twoHours,
      visitDurationMinutes: r.visitDurationMinutes,
    );
    final String initial = role == 'walker'
        ? 'dog_walking'
        : (target.offers('pet_sitting') ? 'pet_sitting' : 'home_visit');
    await runAsOwner(context,
        providerName: name,
        forMessage: false,
        then: () async {
          await Get.to(() => PublishReservationRequestScreen(
                targetProvider: target,
                initialServiceType: initial,
              ));
          // La demande partie depuis la carte apparaît tout de suite
          // (« Ma demande », épingle), comme depuis le rail.
          if (mounted) unawaited(_loadMyRequests());
        });
  }

  /// v584 (25/09, point 8) — tarifs COMPLETS d'un prestataire, dans SA
  /// devise : gardien = heure / jour / semaine / mois (+ animal
  /// supplémentaire) ; promeneur = 30 min / 1 h / 2 h. Les lignes non
  /// renseignées n'existent pas (jamais « 0 € »). Sert la fiche courte ET la
  /// réservation en 2 taps.
  Future<PawProviderRates> _loadProviderRates({
    required String id,
    required String role,
    required String currency,
  }) async {
    double? daily, weekly, monthly, hourly, halfHour, twoHours, extraPet, visit;
    int? visitMinutes;
    String cur = currency;
    PresentationVideo655? video; // 655 (lot 7)
    try {
      if (role == 'walker' && Get.isRegistered<WalkerRepository>()) {
        final w = await Get.find<WalkerRepository>().getWalkerProfile(id);
        if (w.currency.isNotEmpty) cur = w.currency;
        video = w.presentationVideo655;
        for (final r in w.walkRates) {
          if (!r.enabled || r.basePrice <= 0) continue;
          if (r.durationMinutes == 30) halfHour = r.basePrice;
          if (r.durationMinutes == 60) hourly = r.basePrice;
          if (r.durationMinutes == 120) twoHours = r.basePrice;
        }
      } else if (Get.isRegistered<SitterRepository>()) {
        final p = await Get.find<SitterRepository>().getSitterProfile(id);
        final data = (p['sitter'] as Map<String, dynamic>?) ??
            (p['profile'] as Map<String, dynamic>?) ??
            p;
        double? pos(dynamic v) {
          final d = (v as num?)?.toDouble();
          return d != null && d > 0 ? d : null;
        }
        video = PresentationVideo655.tryParse(data['presentationVideo655']);
        hourly = pos(data['hourlyRate']);
        daily = pos(data['dailyRate']);
        weekly = pos(data['weeklyRate']);
        monthly = pos(data['monthlyRate']);
        extraPet = pos(data['extraPetRate']);
        // 620 — visite à domicile : tarif par visite + durée.
        visit = pos(data['visitRate']);
        final vdm = (data['visitDurationMinutes'] as num?)?.toInt();
        if (vdm != null && vdm > 0) visitMinutes = vdm;
        final c = (data['currency'] ?? '').toString();
        if (c.isNotEmpty) cur = c;
      }
    } catch (e) {
      debugPrint('[PawMap] tarifs du prestataire indisponibles : $e');
    }
    return PawProviderRates(
      currency: cur,
      role: role,
      hourly: hourly,
      daily: daily,
      weekly: weekly,
      monthly: monthly,
      extraPet: extraPet,
      halfHour: halfHour,
      twoHours: twoHours,
      visit: visit,
      visitDurationMinutes: visitMinutes,
      video: video,
    );
  }

  /// « Message » depuis la fiche : ouvre (ou crée) la conversation, selon
  /// mon rôle, puis l'écran de discussion — même chemin que les fiches
  /// complètes.
  Future<void> _openConversationWith({
    required String id,
    required String role,
    required String name,
    required String avatar,
  }) async {
    // v586 (point 8) — gardien / promeneur → gardien / promeneur : aucune
    // route serveur ne l'ouvre (start-by-sitter|walker attend un
    // propriétaire) ; on écrit avec le PROFIL PROPRIÉTAIRE, comme la fiche.
    // Un AMI : la conversation entre amis existe pour tous les rôles.
    if (_friendController.isFriendWithAny([id])) {
      final convId = await _friendController.startFriendChat(
          targetUserId: id, targetUserRole: role);
      if (convId != null && mounted) {
        if (_role == 'sitter' || _role == 'walker') {
          Get.to(() => SitterIndividualChatScreen(
              conversationId: convId, contactName: name, contactImage: avatar));
        } else {
          Get.to(() => IndividualChatScreen(
              conversationId: convId, contactName: name, contactImage: avatar));
        }
        return;
      }
    }
    if ((_role == 'sitter' || _role == 'walker') &&
        (role == 'sitter' || role == 'walker')) {
      await runAsOwner(context,
          providerName: name,
          forMessage: true,
          then: () => unawaited(openOwnerChatWithProvider(
              providerId: id,
              providerRole: role,
              providerName: name,
              providerAvatar: avatar)));
      return;
    }
    // 658 — propriétaire → propriétaire NON ami : aucune route serveur ne
    // l'ouvre (/conversations/start attend un gardien ou un promeneur → 400,
    // journal 874c38a7 du 07/12 : un vrai propriétaire a essayé 4 fois et n'a
    // vu qu'« erreur »). On le dit et on propose la demande d'ami.
    if (!_isSitterOrWalker && role != 'sitter' && role != 'walker') {
      await _askFriendToChat658(
          id: id, role: role, name: name, avatar: avatar);
      return;
    }
    try {
      Map<String, dynamic> res;
      final viewer = _role;
      if (viewer == 'sitter' && Get.isRegistered<SitterRepository>()) {
        res = await Get.find<SitterRepository>()
            .startConversationBySitter(ownerId: id);
      } else if (viewer == 'walker' && Get.isRegistered<WalkerRepository>()) {
        res = await Get.find<WalkerRepository>()
            .startConversationByWalker(ownerId: id);
      } else if (Get.isRegistered<OwnerRepository>()) {
        res = await Get.find<OwnerRepository>().startConversation(
          sitterId: role == 'sitter' ? id : null,
          walkerId: role == 'walker' ? id : null,
        );
      } else {
        _openCircleChat();
        return;
      }
      final conv = res['conversation'] as Map<String, dynamic>?;
      final convId = (conv?['id'] ?? conv?['_id'] ?? '').toString();
      if (convId.isEmpty) throw Exception('conversation id missing');
      if (!mounted) return;
      if (viewer == 'sitter' || viewer == 'walker') {
        Get.to(() => SitterIndividualChatScreen(
              conversationId: convId,
              contactName: name,
              contactImage: avatar,
            ));
      } else {
        Get.to(() => IndividualChatScreen(
              conversationId: convId,
              contactName: name,
              contactImage: avatar,
            ));
      }
    } catch (e) {
      debugPrint('[PawMap] conversation impossible : $e');
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'sitter_detail_start_chat_failed'.tr,
      );
    }
  }

  /// 658 — « Message » vers un autre propriétaire pas encore ami : pas de
  /// cul-de-sac, la feuille explique et envoie la demande d'ami d'un tap.
  Future<void> _askFriendToChat658({
    required String id,
    required String role,
    required String name,
    required String avatar,
  }) async {
    if (!mounted) return;
    final who = name.trim().isEmpty ? 'common_user'.tr : name.trim();
    String err = '';
    final ok = await showAppConfirmDialog(
      context,
      title: 'chat658_owner_friend_title'.tr.replaceAll('{name}', who),
      message: 'chat658_owner_friend_body'.tr,
      confirmLabel: 'chat658_owner_friend_send'.tr,
      cancelLabel: 'common_cancel'.tr,
      icon: Icons.person_add_alt_1_rounded,
      accent: PawMapLegend.friend,
      onConfirm: () async {
        err = await _friendController.sendRequest(id, role);
      },
    );
    if (ok != true || !mounted) return;
    if (err.isEmpty) {
      CustomSnackbar.showSuccess(
        title: 'chat658_owner_friend_send'.tr,
        message: 'chat658_owner_friend_sent'.tr.replaceAll('{name}', who),
      );
    } else if (err == 'ALREADY_ACCEPTED') {
      // Déjà amis (la liste locale n'était pas à jour) : on ouvre la
      // discussion entre amis.
      final convId = await _friendController.startFriendChat(
          targetUserId: id, targetUserRole: role);
      if (!mounted) return;
      if (convId != null) {
        Get.to(() => IndividualChatScreen(
            conversationId: convId, contactName: who, contactImage: avatar));
      } else {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'sitter_detail_start_chat_failed'.tr,
        );
      }
    } else if (err.startsWith('ALREADY')) {
      CustomSnackbar.showInfo(
        title: 'chat658_owner_friend_send'.tr,
        message: 'chat658_owner_friend_pending'.tr.replaceAll('{name}', who),
      );
    } else {
      CustomSnackbar.showError(title: 'common_error'.tr, message: err);
    }
  }

  // ── MOI : mode « visible par mes amis seulement » ─────────────────────────

  bool _visibilitySaving = false;

  /// Tap sur MON rond → « Qui me voit sur la carte ? ».
  // v590 — handoff §2 : « Moi » suit la même logique (1er appui = zoom sur
  // moi / ma balade, 2e appui = ma fiche de visibilité, comme avant).
  void _onMeTap() {
    final me = _userPosition;
    if (me == null || _isSecondTap('me')) {
      _clearFocus();
      _openVisibilitySheet();
      return;
    }
    final live = _liveMap.broadcasting.value;
    final n = live ? _liveMap.myFollowers.value : 0;
    _focusFirstTap(
      me,
      PawFocusInfo(
        key: 'me',
        name: 'pawmap590_focus_me'.tr,
        role: _role.isEmpty ? 'owner' : _role,
        info: live
            ? [
                'pawmap590_focus_walking'.tr,
                if (n > 0) pawFollowersLabel(n),
              ].join(' · ')
            : 'pawmap590_direct_off'.tr,
        avatar: _myAvatarUrl(),
        live: live,
        onOpen: () {
          _clearFocus();
          _openVisibilitySheet();
        },
      ),
    );
  }

  void _openVisibilitySheet() {
    showPawMapSheet<void>(
      context,
      StatefulBuilder(
        builder: (ctx, setSheet) => PawMapVisibilitySheet(
          state: _visibility,
          saving: _visibilitySaving,
          onChanged: (v) async {
            if (v == _visibility) {
              Navigator.of(ctx).pop();
              return;
            }
            setSheet(() => _visibilitySaving = true);
            final ok = await _setVisibility(v);
            if (!ctx.mounted) return;
            setSheet(() => _visibilitySaving = false);
            if (ok) Navigator.of(ctx).pop();
          },
        ),
      ),
    );
  }

  /// v586 — bouton ŒIL de la capsule : un appui = état suivant (Tous → Amis
  /// seulement → Masqué → Tous), pastille 2 s qui dit le nouvel état.
  Future<void> _cycleVisibility() async {
    if (!_viewerLoggedIn) {
      SignupWallSheet.show(trigger: 'pawmap');
      return;
    }
    if (_visibilitySaving) return;
    _visibilitySaving = true;
    final next = MapPrefsService.nextVisibility(_visibility);
    await _setVisibility(next, snack: false);
    _visibilitySaving = false;
  }

  /// Enregistre l'état SUR LE COMPTE (même route que Préférences et le site,
  /// les 3 profils) ; en cas d'échec, rien ne change.
  Future<bool> _setVisibility(String v, {bool snack = true}) async {
    final ok = await _prefs.setMapVisibility(v);
    if (!ok) {
      if (mounted) {
        PawSignal.show(context, PawSignalKind.error, 'pawmap587_sig_vis_failed'.tr);
      }
      return false;
    }
    if (mounted) setState(() {});
    HapticFeedback.selectionClick();
    // v587 (point 9) — une seule pastille signature (verre chaud, maison à
    // la couleur de l'état, 2 s) au lieu du snackbar gris ; un appui dessus
    // rouvre « Qui me voit ? » quand on vient de l'œil.
    if (mounted) {
      PawSignal.visibility(context, _visibility,
          onTap: snack ? null : _openVisibilitySheet);
    }
    return true;
  }


  /// Bouton « ? » : la légende en images (9 langues).
  void _openLegend() {
    // v584 (Daniel, 25/09) : écran réutilisable, aussi depuis Profil › Aide.
    Get.to(() => const PawMapHelpScreen(fromMap: true));
  }

  /// v584 — idée 8 : « N membres autour de toi » → la liste (nom, rôle,
  /// distance, prix), triée du plus proche au plus loin ; tap = fiche.
  void _openAroundList() {
    final ref = _userPosition ?? _currentCenter;
    LatLng? posOf(Map<String, dynamic> p) {
      final loc = p['location'] is Map ? p['location'] as Map : null;
      final c = loc != null && loc['coordinates'] is List
          ? loc['coordinates'] as List
          : null;
      if (c == null || c.length < 2) return null;
      return LatLng((c[1] as num).toDouble(), (c[0] as num).toDouble());
    }

    final items = _aroundMembers
        .where((p) => posOf(p) != null)
        .map((p) => (p: p, d: _distanceKm(ref, posOf(p)!)))
        .toList()
      ..sort((a, b) => a.d.compareTo(b.d));
    // 609 (Daniel) — à prix égal, un membre à l'identité vérifiée passe avant.
    pawVerifiedFirstAtSamePrice(
      items,
      price: (it) => (it.p['priceFrom'] as num?)?.toDouble() ?? 0,
      km: (it) => it.d,
      verified: (it) => pawIdentityVerified(it.p),
    );
    showPawMapSheet<void>(
      context,
      PawMapAroundList(
        items: [
          for (final it in items)
            PawMapAroundItem(
              id: (it.p['id'] ?? it.p['_id'] ?? '').toString(),
              role: (it.p['_role'] ?? '').toString().toLowerCase(),
              name: (it.p['name'] ?? '').toString(),
              avatar: (it.p['avatar'] ?? '').toString(),
              // 657 (raccord 5) — miles / pieds pour un compte US.
              distanceLabel: pawDistance657(
                  it.d,
                  it.d < 1
                      ? '${(it.d * 1000).round()} m'
                      : '${it.d.toStringAsFixed(1)} km'),
              // v590 — handoff §1 : prix de l'autre côté du marché.
              priceLabel: pawMapShowsPriceBubble(
                      _role, (it.p['_role'] ?? '').toString())
                  ? _priceLabelFor(it.p)
                  : '',
              premium: it.p['isPremium'] == true,
              verified: pawIdentityVerified(it.p),
              availableToday: it.p['availableToday'] == true,
            ),
        ],
        onTap: (item) {
          final p = _aroundMembers.firstWhereOrNull(
              (m) => (m['id'] ?? m['_id'] ?? '').toString() == item.id);
          if (p == null) return;
          Navigator.of(context).pop();
          final pos = posOf(p);
          _onNearbyTap(
            id: item.id,
            role: item.role,
            name: item.name,
            online: p['isOnline'] != false && p['online'] != false,
            premium: item.premium,
            lat: pos?.latitude,
            lng: pos?.longitude,
            avatar: item.avatar,
            approx: p['approx'] == true,
            approxKm: (p['approxKm'] as num?)?.toDouble() ?? 1.0,
            rating: (p['rating'] as num?)?.toDouble() ?? 0,
            reviewsCount: (p['reviewsCount'] as num?)?.toInt() ?? 0,
            priceFrom: (p['priceFrom'] as num?)?.toDouble() ?? 0,
            priceAlt: p['priceAlt'] is Map ? p['priceAlt'] as Map : null,
            priceUnit: (p['priceUnit'] ?? '').toString(), // 620
            currency: (p['currency'] ?? 'EUR').toString(),
            verified: item.verified,
            boosted: p['isBoosted'] == true,
            availableToday: item.availableToday,
          );
        },
      ),
    );
  }
  /// 613 — épingle de signalement : emoji, ou icône de secours si l'emoji ne
  /// se dessine pas (rond blanc vide « danger » ⚠️, La Isla 06/10).
  final Map<String, bool> _reportPinFallback613 = <String, bool>{};
  static String _reportPinKey613(String type, bool fresh) => '$type|${fresh ? 1 : 0}';
  Future<BitmapDescriptor> _buildReportBitmap613(String key) async {
    final parts = key.split('|');
    final type = parts.first;
    final fresh = parts.length > 1 && parts[1] == '1';
    final pin = await pawBuildReportPin613(type, ReportTypes.emoji(type),
        ringColor: pawAlertColor613(pawAlertLevel613(type)), fresh: fresh);
    _reportPinFallback613[key] = pin.usedFallback;
    if (pin.usedFallback) debugPrint('[PawMap613] signalement $type : emoji vide → icône');
    return BitmapDescriptor.bytes(pin.png, width: 36);
  }

  @visibleForTesting
  Map<String, bool> reportPinFallbackForTest() => Map<String, bool>.of(_reportPinFallback613);

  /// 613 — parcours au simulateur : pose un itinéraire comme le ferait
  /// [_startDirections] (sans réseau), pour mesurer qu'il est VISIBLE.
  @visibleForTesting
  void debugSetRoute613(List<LatLng> pts, {int? z, LatLng? from, LatLng? to}) {
    if (!mounted) return;
    if (z != null) {
      // l'ancien rendu (612) : un seul trait, zIndex donné, sans liaisons
      setState(() => _routePolylines = {pawRoutePolyline613(pts, _routeColor).copyWith(zIndexParam: z)});
      return;
    }
    setState(() => _routePolylines = pawRoutePolylines613(pts, _routeColor, from: from, to: to));
  }

  /// 613 — parcours au simulateur : couche « direct » allumée comme pour un
  /// membre connecté (l'écartement « Moi » / personne suivie en dépend).
  @visibleForTesting
  void debugLiveLayer613() {
    _showLiveLayer.value = true;
    if (mounted) setState(() {});
  }

  @visibleForTesting
  Set<Polyline> debugPolylines613() => {..._routePolylines, ..._walkPolylines()};

  /// 614 — parcours au simulateur, SANS compte : l'en-tête d'une Balade en
  /// cours, comme sur la capture Android 613 (« En balade · 2 min » + pilule
  /// « 1,6 km · 1/2 attrapée »), pour mesurer où tombe la carte de fête.
  /// [on] = false : tout est remis comme avant (aucune écriture serveur).
  @visibleForTesting
  Future<void> debugWalkPills614(bool on) async {
    if (!mounted) return;
    if (!on) {
      _liveMap.broadcasting.value = false;
      _liveMap.serverConfirmed.value = false;
      _liveMap.sessionStartedAt.value = null;
      _plush.caughtTodayCount611.value = 0;
      _plush.dailyMax611 = 1;
      return;
    }
    await PawPlushLayer.preloadIcons(context);
    if (!mounted) return;
    final me = _userPosition ?? _currentCenter;
    _liveMap.sessionStartedAt.value = DateTime.now().subtract(const Duration(minutes: 2));
    _liveMap.serverConfirmed.value = true;
    _liveMap.broadcasting.value = true;
    _plush.dailyMax611 = 2;
    _plush.caughtTodayCount611.value = 1;
    _plush.items.value = <PawPlush>[
      PawPlush(id: 'p614', type: 'teddy', lat: me.latitude + 0.0144, lng: me.longitude),
    ];
  }

  // 613 — l'ancien `_buildEmojiBitmap` (emoji seul, rond vide possible) est
  // remplacé par [pawBuildReportPin613] (pawmap_report_pin613.dart).

  @override
  void dispose() {
    if (PawCatchCelebration.freeZone614 == _catchFreeZone614) {
      PawCatchCelebration.freeZone614 = null;
    }
    _pinZoomTimer?.cancel();
    _springTimer2610?.cancel(); // 623
    _liveTimer2610?.cancel(); // 623
    _filtersBannerTimer?.cancel();
    _filtersBannerWorker?.dispose();
    _sig0912.dispose(); // 09/12 (lot G)
    _presencePoll616?.cancel();
    // v589 — plus de signal « je suis ce direct » après la carte.
    _followPresenceTimer?.cancel();
    if (_followUserId != null) {
      unawaited(_liveMap.followPresence(_followUserId!, false));
    }
    LocationService.deferPrompt649Listenable.removeListener(_onDeferPrompt649);
    WidgetsBinding.instance.removeObserver(this);
    for (final w in _prefWorkers) {
      w.dispose();
    }
    _sheetCtl.removeListener(_onSheetMoved);
    _sheetCtl.dispose();
    _fade.dispose();
    unawaited(_prefs.flush());
    _pendingRouteWorker?.dispose();
    _pendingCenterWorker?.dispose();
    _pendingFriendWorker?.dispose();
    _pendingIntentWorker?.dispose();
    _liveListWorker610?.dispose();
    _profileMovedWorker619?.dispose();
    _reloadDebounce?.cancel();
    _snapshotTimer?.cancel();
    _cover.dispose();
    _recenterTimer612?.cancel();
    _glideTimer612?.cancel();
    _veilCap612?.cancel();
    _veil612.dispose();
    for (final w in _backGuardWorkers) {
      w.dispose();
    }
    _haloTimer?.cancel();
    _walkTimer?.cancel(); // v590
    _walkTimer = null;
    _followWorker?.dispose();
    _followEndWorker?.dispose();
    _followSharedWorker?.dispose();
    _routeFollowWorker?.dispose(); // 611
    _myFollowWorker?.dispose();
    _plushWalkWorker?.dispose(); // 607
    _walkCamWorker?.dispose(); // 610
    _confirmWorker?.dispose();
    _confirmedWorker?.dispose();
    _confirmTimer?.cancel();
    _plushRetryTimer632?.cancel(); // 632
    _plushTimer?.cancel();
    _plushHintTimer?.cancel();
    _plushHintFirstTimer?.cancel();
    _baladeRect607.dispose();
    _plushFirstTimer?.cancel();
    // v414 — Daniel : "qd l'app se ferme le direct s'éteint, je veux qu'il
    // reste allumé". On NE coupe PLUS le broadcast quand l'écran PawMap est
    // disposé (sortie d'écran / app en arrière-plan). LiveMapService est un
    // service PERMANENT et son foreground service Android (notif persistante)
    // garde le GPS + le socket vivants en arrière-plan. Le partage s'arrête
    // uniquement via : (1) le bouton « Stop » du bandeau Live actif, (2) le
    // cap de session 2 h, (3) l'auto-stop après 30 min d'immobilité.
    // _liveMap.stopBroadcasting();  // ← retiré volontairement (v414)
    _cityCtrl.dispose();
    super.dispose();
  }

  // v23.1 part 243 round 3 — pause / resume du halo selon le cycle de vie
  // de l'app. Quand on est paused/inactive (user a quitte vers home / locked),
  // on annule le timer. Quand on revient resumed, on relance avec la meme
  // periode. Gain perf : zero rebuild Google Map quand l'app est invisible.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    if (!mounted) return;
    if (state == AppLifecycleState.resumed) {
      unawaited(_resendPositionOnResume614()); // 614 — amis : vraie position
      // v561 — Daniel : « quand on ferme l'app et qu'on la rouvre, ça revient
      // à ma position actuelle ». Après ≥ 2 min en arrière-plan, on se
      // recentre sur le GPS (sauf itinéraire en cours, suivi d'un ami ou
      // placement en cours).
      final pausedAt = _pausedAt;
      _pausedAt = null;
      // v605 — plus jamais si la caméra est à l'utilisateur (geste, fiche,
      // ami montré) : Daniel regardait le profil de son frère.
      if (pausedAt != null &&
          DateTime.now().difference(pausedAt) >= const Duration(minutes: 2) &&
          pawMapMayRecenterOnMe(PawAutoRecenter.appResume,
              cameraHeld: _userMovedMap || _explicitStart || _friendFocusRequested,
              following: _followUserId != null,
              focusOpen: _focusCard.value != null,
              routeActive: _routePolylines.isNotEmpty,
              picking: _pickingSpotPos.value ||
                  _pickingReportPos.value ||
                  _pickingRoutePos.value)) {
        unawaited(_recenterOnUser());
      }
      if (_started657 && (_haloTimer == null || !(_haloTimer!.isActive))) {
        _haloTimer = Timer.periodic(const Duration(milliseconds: 600), (_) {
          if (!mounted || _cameraMoving || !_haloTickDue()) return;
          _haloPhase.value = (_haloPhase.value + 1.0 / 8.0) % 1.0;
        });
      }
    } else {
      if (state == AppLifecycleState.paused ||
          state == AppLifecycleState.hidden) {
        _pausedAt ??= DateTime.now();
      }
      // v601 — passage en arrière-plan : photo de la carte telle qu'elle
      // est (la vue est encore dessinée à « inactive »).
      if (state == AppLifecycleState.inactive ||
          state == AppLifecycleState.hidden) {
        _snapshotTimer?.cancel();
        unawaited(_takeSnapshot(force: true));
      }
      // paused / inactive / detached / hidden → coupe le timer.
      _haloTimer?.cancel();
      _haloTimer = null;
    }
  }

  /// v561 — instant du passage en arrière-plan (recentrage au retour).
  DateTime? _pausedAt;

  Future<void> _searchCity(String query) async {
    final trimmed = query.trim();
    if (trimmed.isEmpty) return;
    try {
      final pos = await LocationService().getCoordinatesFromCity(trimmed);
      if (pos == null) {
        CustomSnackbar.showWarning(
          title: 'pawmap_snack_city_not_found'.tr,
          message: 'pawmap_snack_city_not_found_msg'.trParams({'city': trimmed}),
        );
        return;
      }
      await _goToCity(LatLng(pos.latitude, pos.longitude));
    } catch (e) {
      debugPrint('[PawMap] city search failed: $e');
      CustomSnackbar.showError(
        title: 'pawmap_snack_search_failed'.tr,
        message: 'pawmap_snack_search_failed_msg'.tr,
      );
    }
  }

  /// v554 — recentrage sur une ville. v584 : une seule carte, un seul
  /// contrôleur (la v523 animait deux cartes, il n'y en a plus qu'une).
  Future<void> _goToCity(LatLng target, {double zoom = 13}) async {
    if (!mounted) return;
    _holdCamera(); // v605
    setState(() => _currentCenter = target);
    if (_mapCtl.isCompleted) {
      try {
        final ctl = await _mapCtl.future;
        await ctl.animateCamera(CameraUpdate.newLatLngZoom(target, zoom));
      } catch (_) {/* carte pas prête */}
    }
    await _reloadAtCenter();
  }

  /// v500 — Daniel : « quand je tape plusieurs fois voir amis puis la map,
  /// je dois faire plein de fois retour ». La boucle amis↔carte EMPILAIT une
  /// nouvelle copie à chaque aller-retour. Quand CETTE carte est déjà un
  /// écran empilé (ouverte depuis amis/alertes/en direct/chat), ouvrir un de
  /// ces écrans la REMPLACE (Get.off) au lieu de s'empiler par-dessus →
  /// UN SEUL retour ramène au menu du bas. Depuis l'onglet PawMap du menu
  /// (pas empilé), on garde l'empilement normal (Get.to).
  void _openScreen(Widget Function() page) {
    if (Navigator.of(context).canPop()) {
      Get.off(page);
    } else {
      Get.to(page);
    }
  }

  /// v591 — audit du 26/09 : après une annonce publiée depuis la PawMap,
  /// « Ma demande » n'apparaissait qu'après avoir déplacé la carte. On
  /// recharge au retour du formulaire.
  Future<void> _openPublishForm() async {
    if (Navigator.of(context).canPop()) {
      Get.off(() => const PublishReservationRequestScreen());
      return;
    }
    await Get.to(() => const PublishReservationRequestScreen());
    if (mounted) unawaited(_loadMyRequests());
  }

  /// 614 (PAM, 07/10) — retour de l'app au premier plan : position renvoyée
  /// (au plus une fois toutes les 10 min, un seul relevé GPS, jamais pendant
  /// une Balade qui envoie déjà la sienne) pour que les AMIS voient où l'on
  /// est vraiment. Le serveur ne la montre qu'aux amis (`lastGps`).
  DateTime? _lastPresence614;
  Future<void> _resendPositionOnResume614() async {
    if (!_viewerLoggedIn || _liveMap.broadcasting.value) return;
    if (!pawPresenceDue614(_lastPresence614, DateTime.now())) return;
    _lastPresence614 = DateTime.now();
    try {
      final loc = await LocationService()
          .getCurrentLocation(openSettingsIfBlocked: false) // 625
          .timeout(const Duration(seconds: 8), onTimeout: () => null);
      if (loc == null || !mounted) return;
      await _sendHomePosition(LatLng(loc.latitude, loc.longitude));
    } catch (_) {/* jamais bloquant */}
  }

  /// v590 — une fois par ouverture : voir `POST /users/me/home-position`.
  Future<void> _sendHomePosition(LatLng p) async {
    _lastPresence614 = DateTime.now(); // 614
    // 663 (PAM, essai de Daniel du 12/12 : « j'étais à Pego il me met Murcia ») — l'envoi porte désormais
    // le NOM de la commune, est retenté s'il rate, et met à jour le profil gardé sur l'appareil
    // (services/home_position663.dart). Interrupteur coupé : envoi de la 662 ci-dessous.
    if (HomePosition663.enabled) {
      await HomePosition663.sync(known: (lat: p.latitude, lng: p.longitude), force: true);
      return;
    }
    try {
      if (!Get.isRegistered<ApiClient>()) return;
      await Get.find<ApiClient>().post('/users/me/home-position',
          body: {'lat': p.latitude, 'lng': p.longitude}, requiresAuth: true);
    } catch (_) {/* jamais bloquant */}
  }

  /// 649 — le drapeau « pas de fenêtre position » change : la carte se
  /// reconstruit (point bleu natif éteint / rallumé). Quand il retombe et que
  /// ma position n'est toujours pas connue (elle a été refusée sans question
  /// pendant « Demande publiée »), on la redemande : c'est là, sur l'accueil,
  /// que la fenêtre système a le droit de se poser.
  /// Hors du cycle en cours : le drapeau retombe dans un `dispose`, moment où
  /// l'arbre est verrouillé (setState interdit).
  void _onDeferPrompt649() {
    final bool deferred = LocationService.deferPrompt649;
    Future<void>.microtask(() {
      if (!mounted) return;
      setState(() {});
      if (!deferred && !LocationService.deferPrompt649 && _userPosition == null) {
        _bootstrap(withData: _started657); // 657 — lectures : carte ouverte seulement
      }
    });
  }

  Future<void> _bootstrap({bool withData = true}) async {
    // v23.1.148 — Daniel : "fais que la paw map souvre sur notre geoloc pas a
    // paris". Avant : on attendait que `_mapCtl.isCompleted` soit true au
    // moment où la géoloc resolved, ce qui ratait souvent (la 1re frame du
    // GoogleMap n'a pas encore eu le temps de fire onMapCreated). Résultat :
    // la carte restait sur le fallback Paris. Maintenant : on attend
    // explicitement que le controller soit prêt avant d'animer, et on bump
    // le timeout géoloc à 8s (4s était trop court sur GPS lent / iOS au
    // démarrage).
    // 657 — [withData] faux : carte montée d'avance, pas encore ouverte →
    // on ne cherche que la position (voir _ensureStarted657 pour le reste).
    if (withData) _startData657();
    try {
      var loc = await LocationService()
          .getCurrentLocation(openSettingsIfBlocked: false) // 625
          .timeout(const Duration(seconds: 8), onTimeout: () => null);
      // v500 — installation fraîche : la permission vient d'être accordée
      // et le 1er fix GPS peut dépasser les 8s → on retente UNE fois plus
      // longtemps au lieu d'abandonner (la carte restait sur Paris).
      loc ??= await LocationService()
          .getCurrentLocation(openSettingsIfBlocked: false) // 625
          .timeout(const Duration(seconds: 15), onTimeout: () => null);
      if (loc == null) {
        _onNoGps625(); // 625 — Moi + centrage sur la position du profil
        return;
      }
      final myCenter = LatLng(loc.latitude, loc.longitude);
      if (!mounted) return;
      // v590 — « mon frère vit vers Murcia et ça le met vers Valencia » :
      // le serveur déplace la position de profil si le téléphone est à plus
      // de 50 km (déménagement) ; dans la même ville rien ne change.
      if (_viewerLoggedIn) unawaited(_sendHomePosition(myCenter));

      // v23.1 part 240 — Daniel : "et tu sur que dans le chat qd je met
      // voir carte sa me met sur le map sur la geoloco du sitter ou
      // walker ?". Avant : on remplacait toujours _currentCenter par MA
      // position GPS, meme si initialLat/Lng (position d'un sitter ou
      // d'un ami) avait ete passe → la map se centrait sur moi a la place.
      // FIX : si on a un initialLat/Lng on garde le centre demande
      // (sitter, walker, ami). On set juste _userPosition pour pouvoir
      // afficher MON point bleu en plus, dans un coin de la carte.
      // v605 — une demande d'un autre écran (lien, ville, chat) ou une
      // fiche ouverte pendant l'attente du GPS compte aussi comme un focus.
      final hasInitialFocus =
          (widget.initialLat != null && widget.initialLng != null) ||
              _friendFocusRequested ||
              _explicitStart;
      // 663 — première position du téléphone : « près de moi » part désormais de là.
      unawaited(Future<void>.microtask(() => _refreshRequests663(anchorMoved: true)));
      setState(() {
        // _userPosition reste toujours MA position (overlay perso).
        _userPosition = myCenter;
        // _currentCenter ne bouge que si on n'a pas de focus explicite.
        if (!hasInitialFocus && !_userMovedMap) {
          _currentCenter = myCenter;
          _saveLastCamera(myCenter, _zoomLevel);
        }
      });

      // Wait for the GoogleMap controller to be ready — _mapCtl resolves
      // when onMapCreated fires. Hard timeout to avoid hanging forever if
      // the map widget never builds (e.g. user switched tabs immediately).
      // v240 — on anime la camera vers MA position UNIQUEMENT si pas de
      // focus initial (sinon on reste sur le sitter/walker/ami).
      bool mayFly() => pawMapMayRecenterOnMe(PawAutoRecenter.gpsFirstFix,
          cameraHeld: hasInitialFocus || _userMovedMap || _friendFocusRequested,
          following: _followUserId != null,
          focusOpen: _focusCard.value != null,
          routeActive: _routePolylines.isNotEmpty,
          picking: _pickingSpotPos.value ||
              _pickingReportPos.value ||
              _pickingRoutePos.value);
      if (mayFly() && shouldAutoRecenter(myCenter)) {
        try {
          final ctl = await _mapCtl.future.timeout(
            const Duration(seconds: 6),
            onTimeout: () => throw TimeoutException('map controller not ready'),
          );
          // Geste (ou fiche, ami, suivi) pendant l'attente de la carte : on
          // ne vole plus.
          if (mounted && mayFly()) {
            _autoRecenterAt = DateTime.now();
            _autoRecenterTarget = myCenter;
            // v584 — ma position, au ZOOM retenu (plus un 13 en dur).
            await ctl.animateCamera(
                CameraUpdate.newLatLngZoom(
                    myCenter, PawMapCameraMemory.launchZoom(_zoomLevel)));
          }
        } catch (_) {
          // Controller never came up — _currentCenter is updated so the
          // next frame's initialCameraPosition is correct anyway.
        }
      } else if (hasInitialFocus) {
        // v594 — avant, ce bloc tournait AUSSI quand j'avais bougé la carte
        // (ou après un recentrage déjà fait) : la carte revolait sur le
        // centre courant au zoom 14. Réservé au focus demandé.
        // Focus mode : on anime vers la position du sitter/ami. v23.1.270 —
        // Daniel : "le suivi doit zoomer FORT sur la personne". En mode SUIVI
        // (_followUserId), on zoome à _followZoom (18) au lieu de 14 — avant,
        // ce 14 écrasait le zoom 18 posé par onMapCreated → zoom trop faible.
        try {
          final ctl = await _mapCtl.future.timeout(
            const Duration(seconds: 6),
            onTimeout: () => throw TimeoutException('map controller not ready'),
          );
          final z = _followUserId != null ? _followZoom : 14.0;
          await ctl.animateCamera(
            CameraUpdate.newLatLngZoom(_currentCenter, z),
          );
        } catch (_) {/* defensive */}
      }

      // 657 — le lot de lectures de la carte partait DEUX fois à chaque
      // ouverture (avant la position, puis après). La seconde ne repart que
      // si le centre a réellement bougé (position trouvée ailleurs que la
      // dernière carte) ; sinon la première suffit, et le filet des 4 s
      // (_scheduleFirstLoadWatchdog) relance toujours une carte restée vide.
      final LatLng? loaded657 = _loadedCenter657;
      if (_started657 &&
          (loaded657 == null ||
              pawMapSecondReload657(
                perfOn: Perf657.on,
                movedMeters: pawMapMeters657(
                  loaded657.latitude,
                  loaded657.longitude,
                  _currentCenter.latitude,
                  _currentCenter.longitude,
                ),
              ))) {
        _loadedCenter657 = _currentCenter;
        await _reloadAtCenter();
      }
    } catch (e) {
      debugPrint('[PawMap] bootstrap error: $e');
    }
  }

  /// v500 — remplace le watchdog v352 (un seul essai, et seulement si la
  /// géoloc avait réussi). Tant que les 3 couches sont vides, on relance le
  /// chargement toutes les 4s, jusqu'à 3 fois : couvre le token pas encore
  /// prêt au boot, le réseau lent, ET la permission GPS accordée en retard
  /// sur une installation fraîche (version Store).
  void _scheduleFirstLoadWatchdog() {
    Future.delayed(const Duration(seconds: 4), () {
      if (!mounted) return;
      final nothingLoaded = _poiController.pois.isEmpty &&
          _reportController.reports.isEmpty &&
          _nearbyProviders.isEmpty;
      if (nothingLoaded && _firstLoadRetries < 3) {
        _firstLoadRetries++;
        debugPrint(
            '[PawMap] first-load watchdog → retry $_firstLoadRetries/3');
        unawaited(_reloadAtCenter());
        _scheduleFirstLoadWatchdog();
      }
    });
  }

  /// v23.1.189 — Daniel : "faire bouton cherche une ville". Ouvre un
  /// dialog texte qui geocode la ville saisie et centre la map dessus +
  /// reload les POI / reports.
  Future<void> _onSearchCity() async {
    final ctrl = TextEditingController();
    final suggestions = <Map<String, dynamic>>[].obs;
    final loading = false.obs;
    final typed = ''.obs;
    Timer? debounce;

    List<Map<String, dynamic>> recents() {
      try {
        final raw = GetStorage().read('pawmap_recent_cities');
        if (raw is List) {
          return raw
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        }
      } catch (_) {/* stockage illisible */}
      return const [];
    }

    void remember(Map<String, dynamic> city) {
      try {
        final list = recents().toList()
          ..removeWhere((e) =>
              e['name'] == city['name'] && e['label'] == city['label']);
        list.insert(0, city);
        GetStorage().write('pawmap_recent_cities', list.take(5).toList());
      } catch (_) {/* sans importance */}
    }

    Future<void> lookup(String q) async {
      final query = q.trim();
      typed.value = query;
      if (query.length < 2) {
        suggestions.clear();
        loading.value = false;
        return;
      }
      loading.value = true;
      try {
        final api =
            Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
        if (api == null) return;
        final res = await api.get(
          '/geo/cities',
          queryParameters: {
            'q': query,
            'lang': Get.locale?.languageCode ?? 'fr',
            // Biais de proximité : « asnie » près de Paris doit sortir
            // Asnières-sur-Seine en premier, pas Asnières-en-Montagne.
            'lat': '${(_userPosition ?? _currentCenter).latitude}',
            'lng': '${(_userPosition ?? _currentCenter).longitude}',
          },
        );
        // Réponse périmée (l'utilisateur a continué à taper) : on l'ignore.
        if (typed.value != query) return;
        final list = res is List ? res : const [];
        suggestions.assignAll(
          list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)),
        );
      } catch (_) {
        // Suggestions indisponibles : la touche Entrée reste opérationnelle.
        suggestions.clear();
      } finally {
        if (typed.value == query) loading.value = false;
      }
    }

    Future<void> pick(Map<String, dynamic> city) async {
      final lat = (city['lat'] as num?)?.toDouble();
      final lng = (city['lng'] as num?)?.toDouble();
      if (lat == null || lng == null) return;
      remember(city);
      if (mounted) Navigator.of(context).pop();
      await _goToCity(LatLng(lat, lng));
    }

    Widget cityTile(Map<String, dynamic> city, {required bool recent}) {
      return InkWell(
        onTap: () => pick(city),
        borderRadius: BorderRadius.circular(14.r),
        child: Padding(
          padding: EdgeInsets.symmetric(vertical: 10.h, horizontal: 4.w),
          child: Row(
            children: [
              Container(
                width: 36.w,
                height: 36.w,
                decoration: BoxDecoration(
                  color: recent
                      ? AppColors.softTint(AppColors.activeRoleAccent(), 0.12) // PAM 14/12 : zéro gris
                      : (PawMapTheme.isDark(context)
                          ? PawMapTheme.accent.withValues(alpha: 0.18)
                          : PawMapTheme.pastelPeach),
                  borderRadius: BorderRadius.circular(12.r),
                ),
                child: Icon(
                  recent
                      ? Icons.history_rounded
                      : Icons.location_city_rounded,
                  size: 18.sp,
                  color: recent
                      ? PawMapTheme.subOn(context)
                      : PawMapTheme.toneOn(context, PawMapTheme.accent),
                ),
              ),
              SizedBox(width: 11.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      (city['name'] ?? '').toString(),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: PawMapTheme.fontOn(context,
                          size: 14.sp, weight: FontWeight.w700),
                    ),
                    if ((city['label'] ?? '').toString().isNotEmpty)
                      Text(
                        (city['label'] ?? '').toString(),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: PawMapTheme.fontOn(
                          context,
                          size: 11.sp,
                          weight: FontWeight.w500,
                          color: PawMapTheme.subOn(context),
                        ),
                      ),
                  ],
                ),
              ),
              Icon(Icons.north_east_rounded,
                  size: 16.sp, color: PawMapTheme.subOn(context)),
            ],
          ),
        ),
      );
    }

    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => Padding(
        // Le clavier pousse la feuille : la liste reste visible au-dessus.
        padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
        child: Container(
          decoration: BoxDecoration(
            color: PawMapTheme.bgOn(ctx),
            borderRadius: BorderRadius.vertical(top: Radius.circular(26.r)),
          ),
          padding: EdgeInsets.fromLTRB(
            18.w,
            12.h,
            18.w,
            16.h + appBottomInset(ctx),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 42.w,
                height: 4.h,
                decoration: BoxDecoration(
                  color: PawMapTheme.veilOn(ctx, 0.12, darkAlpha: 0.22),
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
              SizedBox(height: 14.h),
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  // 610 — la loupe cherche aussi les personnes.
                  'pm610_search_title'.tr,
                  style: PawMapTheme.fontOn(ctx,
                      size: 18.sp, weight: FontWeight.w800),
                ),
              ),
              SizedBox(height: 12.h),
              // Champ de saisie : pilule blanche, loupe à gauche, croix à
              // droite, spinner pendant que les suggestions arrivent.
              Container(
                decoration: BoxDecoration(
                  color: PawMapTheme.panelOn(ctx),
                  borderRadius: BorderRadius.circular(16.r),
                  border: Border.all(color: PawMapTheme.borderOn(ctx)),
                  boxShadow: PawMapTheme.pillShadow,
                ),
                padding: EdgeInsets.symmetric(horizontal: 12.w),
                child: Row(
                  children: [
                    Icon(Icons.search_rounded,
                        size: 19.sp, color: PawMapTheme.accent),
                    SizedBox(width: 9.w),
                    Expanded(
                      child: TextField(
                        controller: ctrl,
                        autofocus: true,
                        textInputAction: TextInputAction.search,
                        style: PawMapTheme.fontOn(ctx,
                            size: 14.sp, weight: FontWeight.w600),
                        decoration: InputDecoration(
                          hintText: 'pm610_search_hint'.tr,
                          hintStyle: PawMapTheme.font(
                            size: 13.sp,
                            weight: FontWeight.w500,
                            color: PawMapTheme.subOn(ctx),
                          ),
                          filled: false,
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          isDense: true,
                          contentPadding: EdgeInsets.symmetric(vertical: 14.h),
                        ),
                        onChanged: (v) {
                          debounce?.cancel();
                          debounce = Timer(
                              const Duration(milliseconds: 320), () => lookup(v));
                        },
                        onSubmitted: (v) async {
                          debounce?.cancel();
                          final q = v.trim();
                          if (q.isEmpty) return;
                          // Une suggestion déjà affichée ? on la prend, c'est
                          // plus fiable que le géocodage sur texte libre.
                          if (suggestions.isNotEmpty) {
                            await pick(suggestions.first);
                            return;
                          }
                          if (mounted) Navigator.of(ctx).pop();
                          await _searchCity(q);
                        },
                      ),
                    ),
                    Obx(() {
                      if (loading.value) {
                        return SizedBox(
                          width: 16.w,
                          height: 16.w,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: PawMapTheme.accent,
                          ),
                        );
                      }
                      if (typed.value.isEmpty) return SizedBox(width: 4.w);
                      return GestureDetector(
                        onTap: () {
                          ctrl.clear();
                          typed.value = '';
                          suggestions.clear();
                        },
                        child: Icon(Icons.close_rounded,
                            size: 18.sp, color: PawMapTheme.subOn(ctx)),
                      );
                    }),
                  ],
                ),
              ),
              SizedBox(height: 10.h),
              Obx(() {
                final query = typed.value;
                final items = suggestions.toList();
                final rec = recents();
                // 610 — demandes d'amis reçues (en tête, champ vide).
                final reqs = _friendController.incomingRequests
                    .where((f) =>
                        f.other != null &&
                        !PawFriendReqSession610.handled.contains(f.id))
                    .toList();
                _friendReqRev610.value;
                final friends = _friendController.friends.toList();
                // Champ vide → demandes d'amis puis villes récentes.
                if (query.length < 2) {
                  if (rec.isEmpty && reqs.isEmpty) return SizedBox(height: 8.h);
                  return ConstrainedBox(
                    constraints: BoxConstraints(maxHeight: 340.h),
                    child: ListView(
                      shrinkWrap: true,
                      padding: EdgeInsets.zero,
                      children: [
                        if (reqs.isNotEmpty && _viewerLoggedIn) ...[
                          PawSearchSectionTitle610('pm610_req_section'.tr,
                              key: const ValueKey<String>('pm610_sec_requests')),
                          for (final f in reqs)
                            Padding(
                              padding: EdgeInsets.only(bottom: 8.h),
                              child: PawFriendRequestCard610(
                                request: f,
                                onAccept: () => _acceptFriendReq610(f),
                                onDecline: () => _declineFriendReq610(f),
                              ),
                            ),
                        ],
                        if (rec.isNotEmpty) ...[
                          Align(
                            alignment: Alignment.centerLeft,
                            child: Padding(
                              padding: EdgeInsets.only(bottom: 4.h, left: 4.w),
                              child: Text(
                                'pawmap_search_recent'.tr,
                                style: PawMapTheme.font(
                                  size: 11.sp,
                                  weight: FontWeight.w700,
                                  color: PawMapTheme.subOn(ctx),
                                ),
                              ),
                            ),
                          ),
                          ...rec.map((c) => cityTile(c, recent: true)),
                        ],
                      ],
                    ),
                  );
                }
                return ConstrainedBox(
                  constraints: BoxConstraints(maxHeight: 380.h),
                  child: ListView(
                    shrinkWrap: true,
                    padding: EdgeInsets.zero,
                    children: [
                      // 610 — « Mes amis » (local) puis « Membres » (serveur).
                      if (_viewerLoggedIn)
                        PawPeopleSearch610(
                          query: query,
                          friends: friends,
                          searchMembers: _friendController.searchUsers,
                          onFriendTap: (f) {
                            Navigator.of(ctx).pop();
                            _showFriendFromSearch610(f);
                          },
                          onMemberTap: (m) {
                            Navigator.of(ctx).pop();
                            _openMemberFromSearch610(m);
                          },
                          memberOnMap: (m) => _worldPointOf610(m) != null,
                          onMemberSeeOnMap: (m) {
                            Navigator.of(ctx).pop();
                            _seeMemberOnMap610(m);
                          },
                        ),
                      PawSearchSectionTitle610('pm610_cities'.tr,
                          key: const ValueKey<String>('pm610_sec_cities')),
                      if (items.isEmpty)
                        Padding(
                          padding: EdgeInsets.symmetric(vertical: 10.h, horizontal: 4.w),
                          child: Text(
                            loading.value
                                ? 'directions_loading'.tr
                                : 'pawmap_snack_city_not_found'.tr,
                            style: PawMapTheme.font(
                              size: 12.5.sp,
                              weight: FontWeight.w600,
                              color: PawMapTheme.subOn(ctx),
                            ),
                          ),
                        )
                      else
                        ...items.map((c) => cityTile(c, recent: false)),
                    ],
                  ),
                );
              }),
            ],
          ),
        ),
      ),
    );
    debounce?.cancel();
    // v584 — la feuille joue encore son animation de fermeture après le
    // retour de showModalBottomSheet : le TextField serait reconstruit avec
    // un contrôleur mort (« used after being disposed », vu au parcours
    // simulateur). On libère après la fin de l'animation.
    Future<void>.delayed(const Duration(milliseconds: 700), ctrl.dispose);
  }

  /// v554 — rechargement DEMANDÉ par l'utilisateur (loupe ↻ de l'AppBar).
  /// Force aussi la couche monde à repartir du réseau : sans ça, le cache de
  /// 5 min du serveur + le cache local 24 h donnaient l'impression que le
  /// bouton ne faisait rien.
  Future<void> _manualRefresh() async {
    if (_refreshing.value) return;
    _refreshing.value = true;
    try {
      _worldMembersLoaded = false;
      await _reloadAtCenter();
      if (!mounted) return;
      CustomSnackbar.showSuccess(
        title: 'pawmap_refresh_done'.tr,
        message: 'pawmap_members_around'
            .trParams({'count': '${_membersShown.value}'}),
      );
    } finally {
      _refreshing.value = false;
    }
  }

  Future<void> _reloadAtCenter() async {
    final futures = <Future<void>>[
      _poiController.loadNearby(_currentCenter),
      _reportController.loadNearby(_currentCenter),
      // v23.1.353 — refonte PawSpot : recharge aussi les spots 🐾 quand la
      // couche est active (pan/zoom → nouveaux spots autour du centre).
      if (_showPawSpots.value) _pawSpotController.loadNearby(_currentCenter, radiusM: _spotRadiusM),
    ];
    // Demandes layer is sitter/walker only — don't waste a round-trip on
    // owner sessions.
    if (_isSitterOrWalker) {
      futures.add(_loadNearbyRequests());
    } else {
      // v584 — le propriétaire voit SES demandes (« Ma demande »).
      futures.add(_loadMyRequests());
    }
    // v497 — Daniel : « membres PawMap proches » (badge rose) doivent être vus
    // par TOUS les rôles (avant : owner uniquement). On charge la liste pour
    // tout le monde (endpoint /friends/members/nearby = membres abonnés proches).
    futures.add(_loadNearbyProviders());
    // v548 — couche monde (une fois).
    futures.add(_loadWorldMembers());
    await Future.wait(futures);
    // v521 — ceinture + bretelles pour le bug « points invisibles au 1er
    // chargement » : après CHAQUE rechargement de données on force une
    // reconstruction (la clé de cache ci-dessus fait le tri — no-op si le
    // contenu n'a réellement pas changé).
    if (mounted) setState(() {});
  }

  /// v23.1 part 72 — Bug 10 : fetch nearby walkers + sitters and merge
  /// into _nearbyProviders so the map can render them. Boosted ones
  /// (isMapBoosted=true) come back from the backend already enriched.
  Future<void> _loadNearbyProviders() async {
    try {
      final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
      if (api == null) return;
      final params = {
        'lat': _currentCenter.latitude.toString(),
        'lng': _currentCenter.longitude.toString(),
        'radiusInMeters': '25000',
      };
      // v497 — Daniel : « membres PawMap proches = TOUS les rôles (abonnés) ».
      // On remplace /walkers|sitters/nearby (providers only, vu par owner only)
      // par l'endpoint dédié /friends/members/nearby qui renvoie owners + sitters
      // + walkers ABONNÉS (PawSpot/Premium/PawFollow/staff), proches, hors moi.
      final res = await api
          .get('/friends/members/nearby',
              queryParameters: params, requiresAuth: true)
          .catchError((_) => <String, dynamic>{});
      // 607 (PAM) — Daniel : « que toutes les icônes des utilisateurs y
      // restent ». Une requête ratée (réseau, réveil du serveur) renvoyait
      // une liste VIDE ici : tous les ronds disparaissaient jusqu'au prochain
      // chargement. Sans réponse lisible, on garde les ronds affichés.
      if (res is! Map || res['members'] is! List) return;
      final list = res['members'] as List;
      final merged = <Map<String, dynamic>>[];
      for (final m in list) {
        if (m is Map) {
          merged.add({
            // v585 — on GARDE tous les champs du serveur (`isFriend`,
            // `roles`, `personIds`, `kycVerified`, `isBoosted`,
            // `availableToday`, `lastSeenAt`…) : la v584 les jetait ici, d'où
            // « Ajouter en ami » proposé pour un ami (bug 2).
            ...Map<String, dynamic>.from(m),
            'id': (m['id'] ?? '').toString(),
            '_role': (m['role'] ?? '').toString(),
            'name': (m['name'] ?? '').toString(),
            'avatar': m['avatar'] ?? '',
            'location': m['location'],
            // couronne 👑 = membre Premium/staff ; le badge/halo rose s'affiche
            // pour TOUS les membres. isMapBoosted laissé false (crown=isPremium).
            'isPremium': m['isPremium'] == true,
            'isPremiumOnly': m['isPremiumOnly'] == true,
            'hasPawFollow': m['hasPawFollow'] == true,
            'hasPawSpot': m['hasPawSpot'] == true || m['isPawSpot'] == true,
            'isMapBoosted': false,
            'isOnline': m['isOnline'] != false,
          });
        }
      }
      _nearbyProviders.assignAll(merged);
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pawmap', error: e, stack: st);
      /* keep last list */
    }
  }

  /// v548 — couche MONDE (voir `_worldMembers`). Une seule requête par
  /// ouverture de la carte ; le serveur renvoie des positions arrondies.
  /// v593 — Daniel : « mon frère est encore à Valencia » alors que le serveur
  /// l'avait déplacé à Murcia : la couche monde n'était chargée qu'UNE fois
  /// par session (onglet gardé en vie des heures). Rechargée dès 5 min.
  DateTime? _worldLoadedAt;

  Future<void> _loadWorldMembers() async {
    if (_worldMembersLoaded &&
        _worldLoadedAt != null &&
        DateTime.now().difference(_worldLoadedAt!) <
            const Duration(minutes: 5)) {
      return;
    }
    // v550 — carte « peuplée » dès la première frame : on réaffiche le dernier
    // instantané connu (24 h max) pendant que la requête part. Sans ça la
    // PawMap restait vide quelques secondes au lancement — l'impression de
    // lenteur venait de là, pas du rendu.
    if (_worldMembers.isEmpty) {
      try {
        final cached = GetStorage().read('pawmap_world_cache');
        final at = GetStorage().read('pawmap_world_cache_at');
        if (cached is List &&
            at is int &&
            DateTime.now().millisecondsSinceEpoch - at <
                const Duration(hours: 24).inMilliseconds) {
          _worldMembers.assignAll(
            cached.whereType<Map>().map((e) => Map<String, dynamic>.from(e)),
          );
          _worldRev += 1;
          if (mounted) setState(() {});
        }
      } catch (e, st) {
        AppLog655.warn('LOAD_FAILED', screen: 'pawmap', error: e, stack: st);
        /* cache illisible : on attend le réseau */
      }
    }
    try {
      final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
      if (api == null) return;
      final res = await api
          .get('/friends/members/world', requiresAuth: true)
          .catchError((_) => <String, dynamic>{});
      final list = ((res as Map?)?['members'] as List?) ?? const [];
      final out = <Map<String, dynamic>>[];
      for (final m in list) {
        if (m is Map) {
          out.add({
            // v585 — tous les champs du serveur (voir _loadNearbyProviders).
            ...Map<String, dynamic>.from(m),
            'id': (m['id'] ?? '').toString(),
            '_role': (m['role'] ?? '').toString(),
            'name': (m['name'] ?? '').toString(),
            'avatar': m['avatar'] ?? '',
            'location': m['location'],
            'isPremium': m['isPremium'] == true,
            'isMapBoosted': false,
            'isOnline': m['isOnline'] == true,
            'approx': true,
            'approxKm': (m['approxKm'] as num?)?.toDouble() ??
                (res?['approxKm'] as num?)?.toDouble() ??
                1.0,
          });
        }
      }
      if (out.isEmpty && _worldMembers.isNotEmpty) return; // garde le cache
      _worldMembers.assignAll(out);
      _worldRev += 1;
      _worldMembersLoaded = true;
      _worldLoadedAt = DateTime.now();
      try {
        GetStorage().write('pawmap_world_cache', out);
        GetStorage().write(
            'pawmap_world_cache_at', DateTime.now().millisecondsSinceEpoch);
      } catch (_) {/* stockage plein : sans importance */}
    } catch (_) {
      /* silencieux : la couche proche reste */
    }
  }

  /// Fetches owner reservation requests within ~25km of the current map
  /// center. Uses /posts/requests/nearby (added in the same session).
  Future<void> _loadNearbyRequests() async {
    try {
      final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
      if (api == null) return;
      // 663 (PAM, ordre de Daniel du 12/12 : « agrandir le rayon à 250 km ») — les demandes se cherchent
      // AUTOUR DE MOI (position du téléphone, sinon position de profil, sinon centre de la carte), jusqu'à
      // la limite de candidature donnée par le serveur (250 km par défaut). Avant : autour du CENTRE DE LA
      // CARTE, avec un rayon qui suivait le zoom (50 km carte zoomée) — une demande à 150 km ne se voyait
      // qu'en dézoomant, et la liste changeait en déplaçant la carte.
      final LatLng me663 = _requestsCenter663();
      _reqAnchor663 = me663;
      _reqLoadedAt663 = DateTime.now();
      final res = await api.get(
        '/posts/requests/nearby',
        queryParameters: {
          'lat': me663.latitude.toString(),
          'lng': me663.longitude.toString(),
          'maxDistance': applyMaxKm663().round().toString(),
        },
        requiresAuth: true,
      );
      // La limite en vigueur (APPLY_MAX_KM) : retenue pour l'accueil, la liste et le refus.
      if (res is Map) rememberApplyMaxKm663(res['applyMaxKm']);
      final list = (res['posts'] as List?) ?? const [];
      _requests.value = list
          .map((e) => NearbyRequestPost.fromJson(e as Map<String, dynamic>))
          .where((p) => p.lat != 0 || p.lng != 0)
          .toList();
    } catch (e) {
      debugPrint('[PawMap] loadNearbyRequests error: $e');
      AppLog655.warn('LOAD_FAILED', screen: 'pawmap', error: e);
      // 607 — erreur réseau : on garde les demandes affichées.
    }
  }

  // ── 663 — demandes « près de moi » : point de départ et relecture ─────────
  LatLng? _reqAnchor663;
  DateTime? _reqLoadedAt663;

  /// Point de départ de « près de moi » : le téléphone s'il est localisé, sinon
  /// la position de profil, sinon le centre de la carte (services/home_position663).
  LatLng _requestsCenter663() {
    final LatLng? gps = _userPosition;
    final a = nearMeAnchor663(
      phone: gps == null ? null : (lat: gps.latitude, lng: gps.longitude),
      profile: myProfilePoint655(),
    );
    return a == null ? _currentCenter : LatLng(a.lat, a.lng);
  }

  /// Relit les demandes et leurs signaux « Nouveau » (gardien / promeneur) : au plus toutes les 60 s
  /// (onglet visible, sondage de la carte), ou tout de suite quand mon point de départ a bougé de plus
  /// d'un kilomètre (position du téléphone enfin connue). Un compte qui ne reçoit pas la notification
  /// « nouvelle demande » voit quand même l'annonce arriver sur la carte.
  Future<void> _refreshRequests663({bool anchorMoved = false}) async {
    if (!mounted || !_started657 || !_isSitterOrWalker || !_viewerLoggedIn) return;
    final DateTime now = DateTime.now();
    final LatLng? was = _reqAnchor663;
    final LatLng next = _requestsCenter663();
    final bool moved = anchorMoved &&
        (was == null ||
            kmBetween663(was.latitude, was.longitude, next.latitude, next.longitude) > 1);
    final DateTime? at = _reqLoadedAt663;
    if (!moved && at != null && now.difference(at) < const Duration(seconds: 60)) return;
    await _loadNearbyRequests();
    if (mounted) await _sig0912.refreshNew();
  }

  /// v598 (28/09) — zoom vu par les ÉPINGLES. Pendant que la caméra bouge,
  /// c'est le zoom du dernier arrêt ; à l'arrêt, le zoom réel.
  /// Cause prouvée (simulateur iPhone, journal du SDK Google Maps : « Reached
  /// the max number of texture atlases » × 332 pendant une rafale de zooms) :
  /// à chaque passage du seuil 13 pendant un pincement rapide, les ~80 ronds
  /// changeaient d'image (prénom / prix / « Vu il y a ») et, sur iOS, chaque
  /// image renvoyée coûte une case de texture au SDK (flutter/flutter #193105) ;
  /// la réserve déborde et les ronds sortent ROGNÉS ou vides. Les épingles ne
  /// changent donc plus d'image qu'à l'arrêt de la caméra : une rafale = un
  /// seul renvoi.
  /// Et le zoom d'arrêt n'est adopté qu'après 450 ms d'immobilité : deux
  /// zooms enchaînés (avant / arrière) ne renvoient les images qu'UNE fois.
  double get _pinZoom => _idleZoom;
  double _idleZoom = _restoreLastZoom();
  Timer? _pinZoomTimer;
  DateTime? _lastMoveRecalc616;

  /// 616 — présence en direct de la PERSONNE (un de ses ids de rôle en
  /// ligne = en ligne ; tous connus hors ligne = hors ligne ; sinon null).
  bool? _presenceOf616(Iterable<String> ids) =>
      pawPersonPresence616(ids, _liveMap.isOnline);

  /// 657 — dit au cache des épingles où regarde la carte (vignettes des
  /// repères hors écran non téléchargées).
  void _tellViewport657(LatLng center, double zoom) {
    try {
      final v = WidgetsBinding.instance.platformDispatcher.views.first;
      final size = v.physicalSize / v.devicePixelRatio;
      if (size.isEmpty) return;
      _pins.setViewport657(
        lat: center.latitude,
        lng: center.longitude,
        zoom: zoom,
        widthPx: size.width,
        heightPx: size.height,
      );
    } catch (_) {/* taille inconnue : tout est tenu pour « à l'écran » */}
  }

  void _onCameraMove(CameraPosition pos) {
    _currentCenter = pos.target;
    _tellViewport657(pos.target, pos.zoom);
    // 611 — flèche vers la peluche juste quand la carte de Balade tourne.
    if ((pos.bearing - _mapBearing611.value).abs() > 2) {
      _mapBearing611.value = pos.bearing;
    }
    // v584 — plus d'écriture à chaque image : centre + zoom sont enregistrés
    // à l'arrêt de la caméra (`_scheduleReload`).
    // v550 — perf : tant que la caméra bouge, le halo ne pulse pas (sinon la
    // GoogleMap se reconstruit 1,7×/s pendant le pan → saccades sur mobile).
    _cameraMoving = true;
    _osmTiles.gestureActive = true; // 613 — pas de voisines pendant le geste
    _pinZoomTimer?.cancel(); // v598 — la caméra repart : pas de renvoi d'images.
    _zoomLevel = pos.zoom;
    // 616 (PAM, §6.2 + §7, captures Daniel 14-15/10) — zoom/dézoom RAPIDE :
    // les ronds de regroupement étaient calculés au zoom d'ARRÊT précédent
    // (`_idleZoom`, posé 450 ms APRÈS l'arrêt, v598) : pendant un pincement
    // ils restaient groupés comme à l'ancien zoom (ronds qui se recouvrent
    // en dézoomant, gros rond immobile en zoomant), puis tout sautait d'un
    // coup à l'arrêt, chaque rond étant DÉTRUIT et RECRÉÉ côté Google Maps
    // (son id portait position + effectif). Dès que le zoom s'écarte de
    // ≥ 0,5 niveau de celui des épingles posées, elles sont recalculées
    // PENDANT le geste (au plus toutes les 120 ms, `pawmap_zoom616.dart`) et
    // les ronds gardent un id stable (mis à jour en place).
    final now616 = DateTime.now();
    if (pawMapRecalcDuringMove616(
        zoom: pos.zoom,
        pinZoom: _idleZoom,
        lastAt: _lastMoveRecalc616,
        now: now616)) {
      _lastMoveRecalc616 = now616;
      _idleZoom = pos.zoom;
      _camIdleRev.value++;
    }
    _camBearing612 = pos.bearing;
    _camTilt612 = pos.tilt;
    _lastCam612 = pos;
    // v456 — viseur « point rouge au centre » : l'emplacement choisi SUIT le
    // centre de la carte que l'utilisateur déplace sous le repère rouge fixe
    // (placement précis, façon Uber). Plus de pin à faire glisser.
    if (_pickingSpotPos.value ||
        _pickingReportPos.value ||
        _pickingRoutePos.value) {
      _pickedSpotPos = pos.target;
    }
  }

  /// Debounced wrapper for `_reloadAtCenter()`. Cancels any pending reload
  /// and schedules a fresh one 500 ms later. Wired to `onCameraIdle` so the
  /// POI / report / request layers refresh after the user stops panning.
  void _scheduleReload() {
    _cameraMoving = false; // v550 — geste terminé : le halo repulse.
    _osmTiles.gestureActive = false; // 613
    // v601 — premier arrêt de la caméra : la photo de lancement s'en va ;
    // une nouvelle photo est prise quand la carte est stable.
    if (_snapshotShown.value) _snapshotShown.value = false;
    // v603 — premier arrêt de la caméra après la création : la carte est
    // prête, la photo du dessus s'en va (après le court délai de peinture).
    if (!_firstIdleSeen) {
      _firstIdleSeen = true;
      pawMap603Log('1er onCameraIdle');
      _cover.mapReady();
      _dropVeil612(const Duration(milliseconds: 250)); // 612
      // 607 — mesure de fluidité (build de mesure seulement).
      if (PawProbe607.instance.enabled) {
        unawaited(PawProbe607.instance.run(_activeMapCtl));
      }
      if (PawProbe607.instance.viewEnabled) {
        unawaited(PawProbe607.instance.runViews(_activeMapCtl));
      }
      if (kPawMap603Probe && pawMap603Int('HPS_BALADE607', 0) == 1) {
        unawaited(_probeBalade607());
      }
    }
    _scheduleSnapshot();
    _tellViewport657(_currentCenter, _zoomLevel); // 657
    _camIdleRev.value++;
    // v598 — les épingles adoptent le zoom d'arrêt après 450 ms de calme.
    _pinZoomTimer?.cancel();
    if (_idleZoom != _zoomLevel) {
      _pinZoomTimer = Timer(const Duration(milliseconds: 450), () {
        // La caméra est repartie entre-temps (pincements enchaînés) : on
        // attend le prochain arrêt, sans renvoyer les images.
        if (!mounted || _cameraMoving) return;
        _idleZoom = _zoomLevel;
        _camIdleRev.value++;
      });
    }
    // v593 — Daniel : « quand tu zoomes trop vite, on voit la carte d'en
    // dessous ». Les tuiles OSM du zoom voisin sont préchargées (zone
    // centrale, avec modération : règles d'usage d'OpenStreetMap).
    if (_osmActive) {
      final c = _currentCenter;
      _osmTiles.prefetchAround(c.latitude, c.longitude, _zoomLevel + 1,
          radiusX: 2, radiusY: 3);
      _osmTiles.prefetchAround(c.latitude, c.longitude, _zoomLevel - 1,
          radiusX: 2, radiusY: 3);
    }
    // v584 — la caméra s'arrête : on retient l'endroit ET le zoom, sur
    // l'appareil et sur le compte (« tout lié entre appareils »).
    _saveLastCamera(_currentCenter, _zoomLevel);
    if (!PawMapCameraMemory.isFallback(_currentCenter)) {
      _prefs.update({
        'camera': PawMapCameraMemory.encode(_currentCenter, _zoomLevel),
      });
    }
    // v555 — pendant un placement, on résout l'adresse du point visé dès que
    // la carte s'immobilise (affichée dans la carte de placement).
    if (_pickingSpotPos.value ||
        _pickingReportPos.value ||
        _pickingRoutePos.value) {
      unawaited(_refreshPickAddress());
    }
    _reloadDebounce?.cancel();
    _reloadDebounce = Timer(const Duration(milliseconds: 500), () {
      if (!mounted) return;
      // v550 — fluidité : chaque `onCameraIdle` déclenchait 5 requêtes (POI,
      // signalements, spots, demandes, membres). Un simple zoom ou un
      // micro-déplacement relançait tout le paquet et faisait saccader la
      // carte sur mobile. On ne recharge que si le centre a réellement bougé
      // (~1/4 de la largeur visible) — ou si on n'a encore jamais chargé.
      final last = _lastReloadCenter;
      if (last != null) {
        final cosC = math
            .cos(_currentCenter.latitude * math.pi / 180)
            .abs()
            .clamp(0.05, 1.0);
        final dKm = math.sqrt(
              math.pow(_currentCenter.latitude - last.latitude, 2) +
                  math.pow((_currentCenter.longitude - last.longitude) * cosC, 2),
            ) *
            111.32;
        // Rayon visible approximatif : ~40 000 km / 2^zoom.
        final visibleKm = 40000 / math.pow(2, _zoomLevel.clamp(1, 20));
        if (dKm < math.max(0.3, visibleKm * 0.25)) {
          // v591 — dézoom sur place : recharger les PawSpots sur la zone agrandie.
          if (_showPawSpots.value && _spotRadiusM > _lastSpotRadiusM * 1.4) {
            _lastSpotRadiusM = _spotRadiusM;
            unawaited(_pawSpotController.loadNearby(_currentCenter, radiusM: _spotRadiusM));
          }
          return;
        }
      }
      _lastReloadCenter = _currentCenter;
      _lastSpotRadiusM = _spotRadiusM;
      _reloadAtCenter();
    });
  }

  /// Toggles the "Suivre mon animal" broadcast — when on, friends see the
  /// user's pin moving on their PawMap. The user's own pin shows in rose
  /// (via `_hueForRole('owner')`) so it's easy to spot as "myself + pet".
  /// Session v3.2 — opened to ALL roles/tiers (was Premium-gated); Daniel
  /// wants every user to be able to share their pet's live position to help
  /// find lost animals and keep friends in the loop.
  void _toggleBroadcast() async {
    if (_liveMap.broadcasting.value) {
      _liveMap.stopBroadcasting();
      PawSignal.show(context, PawSignalKind.liveOff, 'pawmap587_sig_live_off'.tr);
      return;
    }

    // v565 — points 11 / 23 (contrat §8) : durée choisie au démarrage —
    // 1 h / 4 h / jusqu'à l'arrêt (défaut). Le partage ne s'arrête plus
    // qu'à l'échéance ou sur l'interrupteur (plus de cap 2 h ni d'arrêt
    // sur immobilité). Feuille fermée sans choix → on n'active rien.
    final chosen = await _pickLiveDuration();
    if (chosen == null || !mounted) return;
    await _startBroadcastWith(chosen);
  }

  /// Démarre le partage en direct pour [chosen] (GPS frais d'abord, puis
  /// zoom piéton) — chemin unique du bouton Direct et de la feuille.
  Future<void> _startBroadcastWith(LiveShareDuration chosen) async {
    // v605 — départ de MA balade : la caméra me suit (jusqu'au 1er geste),
    // SAUF si je suis quelqu'un : la caméra reste sur lui (suivi mutuel,
    // Daniel : « si l'un veut suivre l'autre ça coupe »).
    final bool keepOnFollowed = _followUserId != null;
    if (!keepOnFollowed) {
      _userMovedMap = false;
      _meFollowCamera = true;
    }
    // v19.1.5 — refresh GPS FIRST, then zoom. Before this fix we used the
    // stale `_currentCenter` which could be the last panned position on the
    // map (parfois "à côté" de l'utilisateur réel).
    // v23.1 part 237 — Daniel : "action rapide me suivre a regler".
    // Bug : _currentCenter etait mis a jour par le pan utilisateur (ligne
    // 602) → broadcast suivait la map center pas le GPS reel. Fix : on
    // met a jour _userPosition (cible immobile = vrai GPS) et le broadcast
    // closure lit _userPosition au lieu de _currentCenter.
    LatLng target = _userPosition ?? _currentCenter;
    try {
      final loc = await LocationService()
          .getCurrentLocation()
          .timeout(const Duration(seconds: 5), onTimeout: () => null);
      if (loc != null) {
        target = LatLng(loc.latitude, loc.longitude);
        if (mounted) {
          setState(() {
            if (!keepOnFollowed) _currentCenter = target;
            _userPosition = target; // v237 : ce que le broadcast doit suivre.
          });
        }
      }
    } catch (_) {
      // GPS indispo → on garde l'ancien _userPosition.
    }

    // v23.1 part 237 — broadcast suit _userPosition (GPS reel) au lieu de
    // _currentCenter (qui derive avec le pan). Les amis recoivent ainsi
    // VRAIMENT la position GPS de Daniel, pas son map center.
    // v587 (25/09) — Daniel : « mon frère est affiché dans l'eau ». Sans
    // fix GPS, le partage envoyait `_currentCenter` = le CENTRE DE LA CARTE
    // (qui suit le doigt : glisser la carte vers la mer y « déplaçait » le
    // direct). On n'envoie plus QUE de vraies positions GPS ; (0,0) = rien
    // (ignoré par le service), le flux GPS prend le relais dès son 1er fix.
    _liveMap.startBroadcasting(
      () => _userPosition ?? const LatLng(0, 0),
      duration: chosen,
    );
    if (mounted) {
      if (_userPosition == null) {
        PawSignal.show(context, PawSignalKind.noGps, 'pawmap587_sig_no_gps'.tr);
      } else if (_liveMap.serverConfirmed.value) {
        PawSignal.show(context, PawSignalKind.live, 'pawmap587_sig_live_on'.tr);
      } else {
        // 607 (PAM, vu au simulateur) — « Direct activé » s'affichait AVANT
        // que le serveur confirme. On l'annonce à la confirmation (sinon
        // le message d'échec part à 20 s, voir _confirmWorker).
        Worker? w;
        w = ever<bool>(_liveMap.serverConfirmed, (ok) {
          if (!ok) return;
          w?.dispose();
          if (mounted && _liveMap.broadcasting.value) {
            PawSignal.show(context, PawSignalKind.live, 'pawmap587_sig_live_on'.tr);
          }
        });
        Timer(const Duration(seconds: 25), () => w?.dispose());
      }
    }

    // Zoom "piéton" (street level ~17) centré sur la position GPS fraîche.
    // v605 — jamais pendant un suivi (la caméra reste sur la personne).
    if (keepOnFollowed || _followUserId != null) return;
    try {
      final ctl = await _mapCtl.future;
      // 610 — zoom de rue + vue penchée (voir _enterWalkCamera).
      _walkLastPos = target;
      _walkTilted = true;
      await ctl.animateCamera(
        CameraUpdate.newCameraPosition(
          pawWalkCamera(me: target, currentZoom: _zoomLevel, lastBearing: _walkBearing),
        ),
      );
    } catch (_) {}
  }

  /// 610 (PAM) — entrée en Balade, quel que soit le départ : la caméra vient
  /// sur MOI au zoom de rue, penchée, et me suit (sauf si je suis quelqu'un
  /// ou si j'ai déjà déplacé la carte à la main depuis le départ).
  Future<void> _enterWalkCamera() async {
    if (!mounted) return;
    // 612 (Daniel, vocal 21 h 02 : « moi j'ai la 3D et chez Cam pas ») —
    // Cam SUIVAIT john quand elle a lancé sa Balade : la vue rue penchée
    // était sautée. Même vue pour tous : penchée sur la personne suivie, au
    // même zoom (rue au minimum), sans tourner la carte.
    if ((_followUserId ?? '').isNotEmpty) {
      final uid = _followUserId!;
      final fp = _liveMap.friendPositions[uid];
      final LatLng? at = _glidePos612 ??
          (fp == null ? null : LatLng(fp.latitude, fp.longitude));
      if (at == null) return;
      final ctl = await _activeMapCtl();
      if (ctl == null) return;
      _walkTilted = true;
      try {
        await ctl.animateCamera(CameraUpdate.newCameraPosition(CameraPosition(
            target: at,
            zoom: pawFollowZoom(_zoomLevel),
            tilt: kPawWalkTilt,
            bearing: _camBearing612)));
      } catch (_) {/* carte pas prête */}
      return;
    }
    final me = _liveMap.myLivePosition.value ?? _userPosition;
    if (me == null) return;
    _meFollowCamera = true;
    await _animateWalkCamera(me, keepZoom: false);
  }

  /// 610 — fin de Balade : la carte se remet à plat (même centre, même zoom).
  Future<void> _leaveWalkCamera() async {
    _walkLastPos = null;
    if (!_walkTilted) return;
    _walkTilted = false;
    final ctl = await _activeMapCtl();
    if (ctl == null) return;
    try {
      // 612 — pendant un suivi, la remise à plat reste centrée sur la
      // personne suivie.
      final LatLng c = (_followUserId != null ? _glidePos612 : null) ?? _currentCenter;
      await ctl.animateCamera(
          CameraUpdate.newCameraPosition(pawWalkFlatCamera(c, _zoomLevel)));
    } catch (_) {/* carte pas prête */}
  }

  /// 610 — caméra de Balade sur [me]. [keepZoom] : suivi point à point, le
  /// zoom choisi par la personne est gardé ; sinon zoom de rue.
  Future<void> _animateWalkCamera(LatLng me, {required bool keepZoom}) async {
    final b = pawWalkBearing(_walkLastPos, me);
    if (b != null || _walkLastPos == null) _walkLastPos = me;
    if (b != null) _walkBearing = b;
    final ctl = await _activeMapCtl();
    if (ctl == null) return;
    final cam = pawWalkCamera(
      me: me,
      currentZoom: _zoomLevel,
      bearing: b,
      lastBearing: _walkBearing,
    );
    _walkTilted = true;
    try {
      await ctl.animateCamera(CameraUpdate.newCameraPosition(keepZoom
          ? CameraPosition(
              target: me, zoom: _zoomLevel, tilt: cam.tilt, bearing: cam.bearing)
          : cam));
    } catch (_) {/* carte pas prête */}
  }

  /// v565 — feuille « Combien de temps ? » du partage en direct.
  /// v565 (18/09) — Daniel : l'option SÉLECTIONNÉE est en VERT plein
  /// (#16A34A, coche blanche), les autres en contour gris. Rouverte pendant
  /// un partage, l'option en cours reste marquée (avec le temps restant si
  /// une durée est choisie) ; on peut changer de durée ou arrêter.
  Future<LiveShareDuration?> _pickLiveDuration() {
    const green = Color(0xFF078A3C);
    final bool sharing = _liveMap.broadcasting.value;
    final LiveShareDuration? current =
        sharing ? _liveMap.sessionDuration.value : null;

    String remainingLabel() {
      final rem = _liveMap.remaining;
      if (rem == null) return '';
      final h = rem.inHours;
      final m = rem.inMinutes % 60;
      return h > 0
          ? '${h}h${m.toString().padLeft(2, '0')}'
          : '${rem.inMinutes} min';
    }

    Widget option(BuildContext ctx, LiveShareDuration d, IconData icon,
        String title, String sub, bool isDefault) {
      final bool selected = current == d;
      final String subText = selected && d != LiveShareDuration.untilStop
          ? '${'v565_live_remaining'.tr} ${remainingLabel()}'
          : sub;
      return InkWell(
        borderRadius: BorderRadius.circular(16.r),
        onTap: () => Navigator.of(ctx).pop(d),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          margin: EdgeInsets.only(bottom: 8.h),
          padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
          decoration: BoxDecoration(
            color: selected ? green : Colors.transparent,
            borderRadius: BorderRadius.circular(16.r),
            border: Border.all(
              color: selected
                  ? green
                  : AppColors.textSecondary(ctx).withValues(alpha: 0.35),
              width: 1.4,
            ),
          ),
          child: Row(children: [
            Container(
              width: 38.w,
              height: 38.w,
              decoration: BoxDecoration(
                color: selected
                    ? Colors.white.withValues(alpha: 0.18)
                    : green.withValues(alpha: 0.10),
                borderRadius: BorderRadius.circular(12.r),
              ),
              child: Icon(icon,
                  color: selected ? Colors.white : green, size: 20.sp),
            ),
            SizedBox(width: 12.w),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  InterText(
                    text: title,
                    fontSize: 14.sp,
                    fontWeight: FontWeight.w800,
                    color: selected ? Colors.white : AppColors.textPrimary(ctx),
                    maxLines: 1,
                  ),
                  InterText(
                    text: subText,
                    fontSize: 11.5.sp,
                    color: selected
                        ? Colors.white.withValues(alpha: 0.9)
                        : AppColors.textSecondary(ctx),
                    maxLines: 2,
                  ),
                ],
              ),
            ),
            if (selected)
              Container(
                width: 24.w,
                height: 24.w,
                decoration: const BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                ),
                child: Icon(Icons.check_rounded, color: green, size: 17.sp),
              )
            else if (isDefault && !sharing)
              Container(
                padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
                decoration: BoxDecoration(
                  color: AppColors.softTint(green, 0.12),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: InterText(
                  text: 'v565_live_default'.tr,
                  fontSize: 9.5.sp,
                  fontWeight: FontWeight.w800,
                  color: green,
                ),
              ),
          ]),
        ),
      );
    }

    return showModalBottomSheet<LiveShareDuration>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: Container(
          margin: EdgeInsets.fromLTRB(12.w, 0, 12.w, 12.h),
          padding: EdgeInsets.fromLTRB(18.w, 14.h, 18.w, 14.h),
          decoration: BoxDecoration(
            color: AppColors.card(ctx),
            borderRadius: BorderRadius.circular(24.r),
            boxShadow: PawMapTheme.pillShadow,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 38.w,
                  height: 4.h,
                  margin: EdgeInsets.only(bottom: 12.h),
                  decoration: BoxDecoration(
                    color: AppColors.textSecondary(ctx).withValues(alpha: 0.35),
                    borderRadius: BorderRadius.circular(2.r),
                  ),
                ),
              ),
              Row(children: [
                Icon(Icons.podcasts_rounded, color: green, size: 22.sp),
                SizedBox(width: 8.w),
                Expanded(
                  child: InterText(
                    text: sharing
                        ? 'pawmap_live_banner_title'.tr
                        : 'v565_live_duration_title'.tr,
                    fontSize: 17.sp,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(ctx),
                    maxLines: 2,
                  ),
                ),
                if (sharing)
                  Container(
                    padding:
                        EdgeInsets.symmetric(horizontal: 9.w, vertical: 4.h),
                    decoration: BoxDecoration(
                      color: green,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      Container(
                        width: 7.w,
                        height: 7.w,
                        decoration: const BoxDecoration(
                            color: Colors.white, shape: BoxShape.circle),
                      ),
                      SizedBox(width: 5.w),
                      InterText(
                        text: 'v565_live_active'.tr,
                        fontSize: 10.sp,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                      ),
                    ]),
                  ),
              ]),
              SizedBox(height: 4.h),
              InterText(
                text: sharing
                    ? 'v565_live_change_sub'.tr
                    : 'v565_live_duration_sub'.tr,
                fontSize: 12.sp,
                color: AppColors.textSecondary(ctx),
                maxLines: 3,
              ),
              SizedBox(height: 14.h),
              option(ctx, LiveShareDuration.untilStop, Icons.all_inclusive_rounded,
                  'v565_live_until_stop'.tr, 'v565_live_until_stop_sub'.tr, true),
              option(ctx, LiveShareDuration.fourHours, Icons.timer_rounded,
                  'v565_live_4h'.tr, 'v565_live_4h_sub'.tr, false),
              option(ctx, LiveShareDuration.oneHour, Icons.timer_outlined,
                  'v565_live_1h'.tr, 'v565_live_1h_sub'.tr, false),
              SizedBox(height: 2.h),
              if (sharing)
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: PawMapTheme.danger,
                      side: BorderSide(color: PawMapTheme.danger, width: 1.4),
                      padding: EdgeInsets.symmetric(vertical: 12.h),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14.r),
                      ),
                    ),
                    onPressed: () {
                      Navigator.of(ctx).pop();
                      _liveMap.stopBroadcasting();
                      PawSignal.show(context, PawSignalKind.liveOff,
                          'pawmap587_sig_live_off'.tr);
                    },
                    icon: Icon(Icons.stop_circle_rounded, size: 18.sp),
                    label: Text('v565_live_stop'.tr,
                        style: TextStyle(
                            fontSize: 14.sp, fontWeight: FontWeight.w700)),
                  ),
                )
              else
                Center(
                  child: TextButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    child: InterText(
                      text: 'common_cancel'.tr,
                      fontSize: 13.sp,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textSecondary(ctx),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  /// v565 (18/09) — feuille rouverte PENDANT un partage (tap sur le bandeau) :
  /// l'option en cours est marquée ; en choisir une autre change la durée.
  Future<void> _openLiveDurationSheet() async {
    if (!_liveMap.broadcasting.value) {
      _toggleBroadcast();
      return;
    }
    final chosen = await _pickLiveDuration();
    if (chosen == null || !mounted) return;
    if (!_liveMap.broadcasting.value) return; // arrêté depuis la feuille
    if (chosen != _liveMap.sessionDuration.value) {
      _liveMap.changeDuration(chosen);
      PawSignal.show(context, PawSignalKind.live, 'pawmap587_sig_duration'.tr);
    }
  }

  /// v565 — point 3 : feuille « Amis en direct ». Liste tous ceux dont on a
  /// une position (amis, famille), avec photo, rôle et « vu il y a X » /
  /// « signal perdu ». Tap = suivre sur la carte (le panneau se replie, rien
  /// d'autre ne s'ouvre). Itinéraire et « tout voir » en bonus.
  Future<void> _openLiveFriendsSheet() async {
    // Rafraîchit l'état de session des amis (stale / lastSeenAt) en fond.
    unawaited(_liveMap.refreshFriendPositions());
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (sheetCtx) {
        final maxH = MediaQuery.of(sheetCtx).size.height * 0.72;
        return SafeArea(
          child: Container(
            constraints: BoxConstraints(maxHeight: maxH),
            margin: EdgeInsets.fromLTRB(12.w, 0, 12.w, 12.h),
            decoration: BoxDecoration(
              color: AppColors.card(sheetCtx),
              borderRadius: BorderRadius.circular(24.r),
              boxShadow: PawMapTheme.pillShadow,
            ),
            child: Obx(() {
              _liveMap.staleTick.value; // « vu il y a » se rafraîchit
              final positions = _liveMap.friendPositions.values.toList()
                ..sort((a, b) {
                  if (a.isStale != b.isStale) return a.isStale ? 1 : -1;
                  return b.seenAt.compareTo(a.seenAt);
                });
              final friendById = <String, Friendship>{
                for (final f in _friendController.friends)
                  if (f.other != null)
                    f.other!.id.trim().toLowerCase(): f,
              };
              final familyById = {
                for (final m in _friendController.familyMembers)
                  ((m['id'] ?? m['userId'] ?? '').toString())
                      .trim()
                      .toLowerCase(): m,
              };
              final liveCount = positions.where((p) => !p.isStale).length;
              return Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: EdgeInsets.fromLTRB(18.w, 12.h, 8.w, 6.h),
                    child: Row(children: [
                      Container(
                        width: 40.w,
                        height: 40.w,
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [Color(0xFFFE83A5), PawMapTheme.roseDark],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(14.r),
                        ),
                        child: Icon(Icons.people_alt_rounded,
                            color: Colors.white, size: 22.sp),
                      ),
                      SizedBox(width: 10.w),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            InterText(
                              text: 'v565_live_friends_title'.tr,
                              fontSize: 17.sp,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textPrimary(sheetCtx),
                              maxLines: 1,
                            ),
                            InterText(
                              text: 'v565_live_friends_count'
                                  .trParams({'n': '$liveCount'}),
                              fontSize: 12.sp,
                              color: AppColors.textSecondary(sheetCtx),
                              maxLines: 1,
                            ),
                          ],
                        ),
                      ),
                      if (positions.length > 1)
                        IconButton(
                          tooltip: 'v565_live_friends_fit'.tr,
                          icon: Icon(Icons.zoom_out_map_rounded,
                              color: PawMapTheme.roseDark),
                          onPressed: () {
                            Navigator.of(sheetCtx).pop();
                            unawaited(_fitAllFriends());
                          },
                        ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        onPressed: () => Navigator.of(sheetCtx).pop(),
                      ),
                    ]),
                  ),
                  Divider(height: 1, color: AppColors.divider(sheetCtx)),
                  Flexible(
                    child: positions.isEmpty
                        ? Padding(
                            padding: EdgeInsets.fromLTRB(24.w, 26.h, 24.w, 20.h),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.gps_off_rounded,
                                    size: 44.sp,
                                    color: AppColors.textSecondary(sheetCtx)),
                                SizedBox(height: 10.h),
                                InterText(
                                  text: 'friends_people_live_empty_title'.tr,
                                  fontSize: 15.sp,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.textPrimary(sheetCtx),
                                  textAlign: TextAlign.center,
                                ),
                                SizedBox(height: 4.h),
                                InterText(
                                  text: 'friends_people_live_empty_msg'.tr,
                                  fontSize: 12.sp,
                                  color: AppColors.textSecondary(sheetCtx),
                                  textAlign: TextAlign.center,
                                  maxLines: 4,
                                ),
                                SizedBox(height: 14.h),
                                ElevatedButton.icon(
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: PawMapTheme.roseDark,
                                    foregroundColor: Colors.white,
                                    elevation: 0,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(14.r),
                                    ),
                                  ),
                                  onPressed: () {
                                    Navigator.of(sheetCtx).pop();
                                    _openScreen(() => const FriendsScreen());
                                  },
                                  icon: Icon(Icons.person_add_alt_1_rounded,
                                      size: 18.sp),
                                  label: Text('v565_live_friends_invite'.tr),
                                ),
                              ],
                            ),
                          )
                        : ListView.separated(
                            shrinkWrap: true,
                            padding: EdgeInsets.fromLTRB(10.w, 8.h, 10.w, 10.h),
                            itemCount: positions.length,
                            separatorBuilder: (_, __) => SizedBox(height: 6.h),
                            itemBuilder: (_, i) {
                              final pos = positions[i];
                              final key = pos.userId.trim().toLowerCase();
                              final friend = friendById[key];
                              final fam = familyById[key];
                              final name = friend?.other?.name ??
                                  (fam?['name'] ?? '').toString();
                              // v599 — nom envoyé avec la position en repli.
                              final display = name.isNotEmpty
                                  ? name
                                  : pos.name.isNotEmpty
                                      ? pos.name
                                      : (widget.focusUserId == pos.userId
                                          ? (widget.focusUserName ?? '')
                                          : '');
                              final role = (friend?.other?.model ??
                                      (fam?['role'] ?? pos.role).toString())
                                  .toLowerCase();
                              final avatar0 = friend?.other?.avatar ??
                                  (fam?['avatar'] ?? '').toString();
                              // v599 — photo envoyée avec la position en repli.
                              final avatar =
                                  avatar0.isNotEmpty ? avatar0 : pos.avatar;
                              final roleColor = PawMapTheme.forRole(role);
                              final stale = pos.isStale;
                              return _liveFriendRow(
                                sheetCtx,
                                pos: pos,
                                name: display.isEmpty
                                    ? 'pawmap_following_default'.tr
                                    : display,
                                role: role,
                                avatar: avatar,
                                roleColor: roleColor,
                                stale: stale,
                                isFamily: fam != null,
                              );
                            },
                          ),
                  ),
                ],
              );
            }),
          ),
        );
      },
    );
  }

  Widget _liveFriendRow(
    BuildContext ctx, {
    required FriendPosition pos,
    required String name,
    required String role,
    required String avatar,
    required Color roleColor,
    required bool stale,
    required bool isFamily,
  }) {
    final roleLabel = role == 'walker'
        ? 'role_pet_walker'.tr
        : (role == 'owner' ? 'role_pet_owner'.tr : 'role_pet_sitter'.tr);
    final statusColor = stale ? const Color(0xFFE28800) : const Color(0xFF078A3C);
    final statusText = stale
        ? '${'v565_live_signal_lost'.tr} · ${'pawmap_seen_ago'.tr.replaceAll('{ago}', _timeAgo(pos.seenAt))}'
        : '${'v565_live_active'.tr} · ${_timeAgo(pos.seenAt)}';
    void follow() {
      Navigator.of(ctx).pop();
      // v588 — même geste que la liste d'amis : vol doux (zoom 16), fiche
      // courte, suivi s'il est en direct ; Masqué / sans position → pastille.
      final friend = _friendController.friends.firstWhereOrNull(
          (f) => f.other != null && f.other!.matchesId(pos.userId));
      final PawMapFriendFocus? focus = friend != null
          ? pawMapFriendFocusFor(friend.other!, live: pos)
          : (pos.liveState != FriendLiveState.seen
              ? PawMapFriendFocus(
                  userId: pos.userId,
                  role: role,
                  name: name,
                  avatar: avatar,
                  lat: pos.latitude,
                  lng: pos.longitude,
                  live: true,
                  approxKm: 0,
                )
              : null);
      if (focus == null) {
        PawSignal.show(context, PawSignalKind.hidden, 'friends588_not_on_map'.tr);
        return;
      }
      unawaited(_focusFriend(focus));
    }

    return Material(
      color: AppColors.scaffold(ctx),
      borderRadius: BorderRadius.circular(16.r),
      child: InkWell(
        borderRadius: BorderRadius.circular(16.r),
        onTap: follow,
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 8.h),
          child: Row(children: [
            Stack(children: [
              Container(
                width: 46.w,
                height: 46.w,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.softTint(roleColor, 0.15),
                  border: Border.all(
                    color: isFamily ? PawMapTheme.pawFollow : roleColor,
                    width: 2,
                  ),
                  image: avatar.startsWith('http')
                      ? DecorationImage(onError: netImageOnError620, 
                          image: NetworkImage(avatar), fit: BoxFit.cover)
                      : null,
                ),
                child: avatar.startsWith('http')
                    ? null
                    : Icon(Icons.pets, color: roleColor, size: 20.sp),
              ),
              Positioned(
                right: 0,
                bottom: 0,
                child: Container(
                  width: 13.w,
                  height: 13.w,
                  decoration: BoxDecoration(
                    color: statusColor,
                    shape: BoxShape.circle,
                    border: Border.all(color: AppColors.card(ctx), width: 2),
                  ),
                ),
              ),
            ]),
            SizedBox(width: 10.w),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  InterText(
                    text: name,
                    fontSize: 14.sp,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(ctx),
                    maxLines: 1,
                  ),
                  SizedBox(height: 2.h),
                  InterText(
                    text: '$roleLabel · $statusText',
                    fontSize: 11.sp,
                    color: stale ? statusColor : AppColors.textSecondary(ctx),
                    maxLines: 2,
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: 'pawmap_btn_directions'.tr,
              icon: Icon(Icons.directions_rounded,
                  color: const Color(0xFF078A3C), size: 22.sp),
              onPressed: () {
                Navigator.of(ctx).pop();
                unawaited(_startDirections(LatLng(pos.latitude, pos.longitude)));
              },
            ),
            Container(
              padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 6.h),
              decoration: BoxDecoration(
                color: PawMapTheme.roseDark,
                borderRadius: BorderRadius.circular(999),
              ),
              child: InterText(
                text: 'v565_live_friends_follow'.tr,
                fontSize: 11.sp,
                fontWeight: FontWeight.w800,
                color: Colors.white,
              ),
            ),
          ]),
        ),
      ),
    );
  }

  // ─── Halos (cercles en mètres) ───────────────────────────────────────────
  // v584 — légende validée le 23/09 : « les halos restent une lueur extérieure
  // autour du rond, jamais l'anneau », « un seul halo par rond : PawBoost
  // (turquoise, dessiné DANS l'épingle) > PawFollow (violet) », et « la seule
  // chose animée de la carte, c'est le boost (sauf Moi en suivi) ». Les halos
  // or Premium, jaune PawSpot et les anneaux « rose » qui respiraient autour
  // de chaque membre proche sont RETIRÉS : la couronne et la couleur du rôle
  // suffisent, et la carte respire mieux (moins de cercles à redessiner).
  // Restent : mon halo (couleur du rôle ; il ne pulse que quand je partage ma
  // position), le halo violet des amis en direct, et l'anneau de suivi.
  // 612 (Daniel, 05/10 : « les cercles violets ça sert à rien », captures
  // 9-12) — les 3 cercles EN MÈTRES (mon halo 25-100 m, halo violet 55 m de
  // chaque ami en direct, anneau de suivi 30-70 m) couvraient l'écran au
  // zoom rue et changeaient de taille par à-coups pendant un zoom. RETIRÉS :
  // le seul halo qui reste est la lueur DESSINÉE DANS la photo (violette qui
  // respire sur la personne suivie, turquoise PawBoost), de taille fixe.
  Set<Circle> _buildHaloCircles() => const <Circle>{};


  // ─── Marker building ─────────────────────────────────────────────────────
  // v23.1 part 243 round 3 — cache des marqueurs : `_buildMarkers` ne tourne
  // que quand la clé change (données, interrupteurs, zoom, épingles prêtes).
  /// Index de phase PawBoost (0..3) dérivé du tick halo. N'entre dans la clé
  /// que s'il y a au moins un membre boosté à l'écran.
  int get _boostPhaseIdx => ((_haloPhase.value * kBoostPhases).floor()) % kBoostPhases;
  bool _anyBoosted = false;

  /// « Réduire les animations » du téléphone → lueur PawBoost FIXE.
  bool get _reduceMotion =>
      MediaQuery.maybeOf(context)?.disableAnimations ?? false;

  Set<Marker> _getMarkersFromCache() {
    final key = [
      _focusTapId ?? '', // v589 — mini bulle « Voir le profil »
      // 623 — ressort, éclatement, pouls « en direct ».
      _springIdx2610,
      _spider2610?.key ?? '',
      // 639 — l'onde PawFollow a sa propre phase (voir `_markersByPhase`) :
      // elle ne vide plus le cache à chaque battement.
      kPawPins639 ? 0 : _livePhase2610,
      _reduceMotion ? 1 : 0, // 639 — onde et apparition de bulle coupées
      _rev2610.value,
      // Bulle affichée : centre de la caméra à 4 px près (bulle bornée juste).
      if (_focusTapId != null)
        () {
          final c = pawMercatorPx(_currentCenter.latitude, _currentCenter.longitude, _zoomLevel);
          return 'f${(c.dx / 4).round()},${(c.dy / 4).round()}';
        }(),
      _nearbyProviders.length,
      _poiController.visiblePois.length,
      // v521 — identité des POI (le backend plafonne à 200 → même longueur).
      _poiController.visiblePois.isNotEmpty
          ? '${_poiController.visiblePois.first.id}:${_poiController.visiblePois.last.id}'
          : '',
      _reportController.reports.length,
      _showProviders.value ? 1 : 0,
      _showPois.value ? 1 : 0,
      _showReports.value ? 1 : 0,
      _emojiMarkersReady ? 1 : 0,
      _reportEmojiMarkers.length,
      _showPawSpots.value ? 1 : 0,
      _showLiveLayer.value ? 1 : 0,
      _showPremiumLayer.value ? 1 : 0,
      Get.locale?.languageCode ?? '',
      _pickingSpotPos.value ? 1 : 0,
      _pickingReportPos.value ? 1 : 0,
      _pickingRoutePos.value ? 1 : 0,
      _pawSpotController.spots.length,
      _liveMap.friendPositions.length,
      // v23.1.263 — signature des positions amis (un ami qui bouge).
      _liveMap.friendPositions.values
          .map((p) =>
              '${p.latitude.toStringAsFixed(5)},${p.longitude.toStringAsFixed(5)},${p.isStale ? 1 : 0}')
          .join('|'),
      _requests.length,
      _myRequests.length,
      _sig0912.markerKey, // 09/12 (lot G) — « Nouveau » + candidats de mon annonce
      _showRequests.value ? 1 : 0,
      // 622 — prix des demandes arrivés ; centre de la caméra à 40 px près
      // (une bulle au bord est rentrée dans l'écran après chaque arrêt).
      _reqFromRev622,
      () {
        final c = pawMercatorPx(_currentCenter.latitude, _currentCenter.longitude, _pinZoom);
        return '${(c.dx / 40).round()},${(c.dy / 40).round()}';
      }(),
      _topChromeBottom.round(),
      '${_railRect622.top.round()},${_railRect622.width.round()},${_capsuleRect622.top.round()},${_capsuleRect622.width.round()}',
      _showFriends.value ? 1 : 0,
      _showEveryone.value ? 1 : 0, // v607
      // v584 — épingles / photos prêtes, mode amis seulement, ma photo.
      _pins.rev.value,
      _visibility,
      _friendController.familyMembers.length,
      _friendController.friends.length,
      // v587 (point 11) — position de profil des amis (/friends).
      _friendController.friends
          .map((f) =>
              '${f.other?.id}:${f.other?.mapLat?.toStringAsFixed(4)},${f.other?.mapLng?.toStringAsFixed(4)}')
          .join('|'),
      _showProviders.value ? 1 : 0,
      _pawSpotController.pawspotActive.value ? 1 : 0,
      _pawSpotController.premiumActive.value ? 1 : 0,
      // v585 (bug 11) — mon PawBoost : sans lui dans la clé, l'épingle ne se
      // redessinait pas après l'activation.
      ActiveBenefitsRow.profileBoostAccessor.value ? 1 : 0,
      _selectedNearbyId ?? '',
      _nearbyProviders
          .map((p) =>
              '${p['id'] ?? p['_id']}:${p['isPremium'] == true ? 1 : 0}:${p['isOnline'] != false && p['online'] != false ? 1 : 0}:${p['isBoosted'] == true ? 1 : 0}:${p['isFriend'] == true ? 1 : 0}:${(p['roles'] is List) ? (p['roles'] as List).length : 0}'
              // 639 — point vert « disponible aujourd'hui » et halo PawFollow.
              ':${p['availableDot'] == true ? 1 : 0}:${p['hasPawFollow'] == true ? 1 : 0}')
          .join('|'),
      _worldRev,
      _worldMembers.length,
      _memberRoles.join(','),
      _availableTodayOnly.value ? 1 : 0,
      _verifiedOnly.value ? 1 : 0, // 609
      // 610 — badge « demande d'ami » sur l'épingle de la personne.
      _friendController.incomingRequests
          .where((f) => !PawFriendReqSession610.handled.contains(f.id))
          .map((f) => f.other?.id ?? '')
          .join(','),
      // 616 — recalcul par DEMI-niveau de zoom (pincement rapide, voir
      // `_onCameraMove`) et présence en direct.
      (_pinZoom * 2).round(),
      _pinZoom >= _priceZoom ? 1 : 0,
      _liveMap.presence.entries.map((e) => '${e.key}:${e.value ? 1 : 0}').join(','),
      '${_currentCenter.latitude.toStringAsFixed(1)},'
          '${_currentCenter.longitude.toStringAsFixed(1)}',
      _userPosition == null
          ? ''
          : '${_userPosition!.latitude.toStringAsFixed(5)},${_userPosition!.longitude.toStringAsFixed(5)}',
      // 625 — « Moi » posé sur la position du profil (sans GPS) : DANS la clé,
      // sinon le rond n'apparaît qu'au prochain changement (mesuré : absent
      // 40 s sur l'émulateur, position approximative).
      _meFallback625 == null
          ? ''
          : 'mf${_meFallback625!.latitude.toStringAsFixed(4)},${_meFallback625!.longitude.toStringAsFixed(4)}',
      // Respiration PawBoost : seulement si un boost est visible.
    ].join('-');
    // v594 — fluidité (Daniel, 27/09) : avec un membre boosté à l'écran, la
    // respiration PawBoost reconstruisait TOUS les marqueurs 1,7×/s. Les
    // 4 images de la respiration sont maintenant gardées par phase tant que
    // rien d'autre ne change : après le 1er cycle, un tick ne recalcule
    // plus rien (Google Maps ne met à jour que les ronds boostés).
    if (_cachedMarkersKey != key) {
      _markersByPhase.clear();
      _cachedMarkersKey = key;
    }
    final int bphase = _anyBoosted && !_reduceMotion ? _boostPhaseIdx : -1;
    // 639 — une entrée par image de l'onde PawFollow : après un tour (6
    // images) plus rien n'est recalculé.
    final int wphase = kPawPins639 && _anyLive2610 && !_reduceMotion ? _livePhase2610 : -1;
    final int phase = (bphase + 1) * 8 + (wphase + 1);
    final cached = _markersByPhase[phase];
    if (cached != null) return cached;
    final sw = kDebugMode ? (Stopwatch()..start()) : null; // 616 — mesure
    // 09/12 (lot G) — candidats de MON annonce posés après la mise en page
    // (jamais retirés par une collision) ; filtre « Candidats (n) ».
    final built = _sig0912.decorate(_applyLayout607(_buildMarkers640()),
        zoom: _pinZoom, pins: _pins, onTap: (g) => _openCands0912(g));
    if (sw != null) PawMapScreen.debugLastBuildUs616 = sw.elapsedMicroseconds;
    return _markersByPhase[phase] = built;
  }

  /// 607 — passe de mise en page unique (pawmap_layout607.dart) : les lieux,
  /// PawSpots et signalements qui toucheraient une personne, une demande ou
  /// un marqueur plus prioritaire ne sont pas posés (on les retrouve en
  /// zoomant). Pixels écran au zoom des épingles.
  Set<Marker> _applyLayout607(Set<Marker> markers) {
    final z = _pinZoom;
    final placed = <PawPlaced>[];
    for (final m in markers) {
      final sz = PawMapPinCache.sizeOf(m.icon);
      if (sz == null) continue; // image pas prête (transparente) : ignorée
      placed.add(PawPlaced(
        id: m.markerId.value,
        at: pawMercatorPx(m.position.latitude, m.position.longitude, z),
        size: sz,
        anchor: m.anchor,
      ));
    }
    final hide = pawResolveCollisions(placed);
    // 607 — iOS : jamais plus d'aire d'images que la réserve du SDK.
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      final sc0 = pawPinRenderScale();
      // Zone que la caméra peut montrer avant le prochain recalcul : la
      // liste n'est refaite qu'au changement de case de 0,1° (clé du cache),
      // donc case entière + un écran de chaque côté.
      final cLat = (_currentCenter.latitude * 10).round() / 10;
      final cLng = (_currentCenter.longitude * 10).round() / 10;
      final a0 = pawMercatorPx(cLat - 0.05, cLng - 0.05, z);
      final a1 = pawMercatorPx(cLat + 0.05, cLng + 0.05, z);
      final scr = MediaQuery.maybeSizeOf(context) ?? const Size(440, 956);
      final keepArea = Rect.fromPoints(a0, a1).inflate(math.max(scr.width, scr.height));
      hide.addAll(pawTextureBudget(
        placed,
        budgetPx: kPawIosTextureBudgetPx,
        alreadyHidden: hide,
        keepArea: keepArea,
        areaOf: (p) {
          final double ls = p.layer == PawLayer.member ? pawMemberPinScale() : sc0;
          return p.size.width * p.size.height * ls * ls;
        },
      ));
    }
    if (kPawMap603Probe) {
      final sc = pawPinRenderScale();
      var area = 0.0;
      final byLayer = <String, double>{};
      final nBy = <String, int>{};
      for (final p in placed) {
        if (hide.contains(p.id)) continue;
        final double ls = p.layer == PawLayer.member ? pawMemberPinScale() : sc;
        final a = p.size.width * p.size.height * ls * ls;
        area += a;
        byLayer[p.layer.name] = (byLayer[p.layer.name] ?? 0) + a / 1e6;
        nBy[p.layer.name] = (nBy[p.layer.name] ?? 0) + 1;
      }
      pawMap603Log('L607c ${byLayer.map((k, v) => MapEntry(k, '${nBy[k]}:${v.toStringAsFixed(2)}'))}');
      pawMap603Log('L607 marqueurs=${markers.length} mesures=${placed.length} retires=${hide.length} '
          'z=${z.toStringAsFixed(1)} textureMpx=${(area / 1e6).toStringAsFixed(2)}');
    }
    if (kPawMap603Probe && pawMap603Int('HPS_DUMP607', 0) == 1) {
      final me = placed.where((p) => p.id == 'me').toList();
      final c = me.isEmpty ? null : me.first.at;
      if (c != null) {
        for (final m in markers) {
          final px = pawMercatorPx(m.position.latitude, m.position.longitude, z);
          if ((px - c).distance > 90) continue;
          final sz = PawMapPinCache.sizeOf(m.icon);
          pawMap603Log('D607 ${m.markerId.value} d=${(px - c).distance.toStringAsFixed(0)} '
              'dx=${(px - c).dx.toStringAsFixed(0)} dy=${(px - c).dy.toStringAsFixed(0)} '
              'taille=${sz?.width.toStringAsFixed(0)}x${sz?.height.toStringAsFixed(0)} '
              'ancre=${m.anchor.dx.toStringAsFixed(2)},${m.anchor.dy.toStringAsFixed(2)} z=${m.zIndexInt} '
              'cache=${hide.contains(m.markerId.value)}');
        }
      }
    }
    if (hide.isEmpty) return markers;
    return {
      for (final m in markers)
        if (!hide.contains(m.markerId.value)) m,
    };
  }

  final Map<int, Set<Marker>> _markersByPhase = <int, Set<Marker>>{};
  /// 607 — amis décalés en éventail autour de « Moi » (décalage écran) et
  /// les traits qui les relient à leur vraie position.
  final Map<String, Offset> _liveFan607 = <String, Offset>{};
  /// 612 — décalage (px d'écran) de « Moi » quand il couvrirait la personne
  /// que je suis ; cap et inclinaison de la caméra (lus à chaque mouvement).
  Offset _meShift612 = Offset.zero;
  Offset _meAnchor612 = const Offset(0.5, 0.5);
  double _meIconW612 = 0;
  double _meIconH612 = 0;
  double _camBearing612 = 0;
  double _camTilt612 = 0;
  /// 612 — dernière position de caméra (lue par les tests d'intégration).
  CameraPosition? _lastCam612;

  /// Zoom « rue » à partir duquel le prix s'affiche sous l'épingle (idée 2).
  // v591 — Daniel : « que la bulle prix s'affiche un peu avant de trop zoomer » (15 → 13).
  static const double _priceZoom = 13;

  /// 607 — zoom « ville » à partir duquel une épingle isolée montre déjà sa
  /// bulle de prix (Dallas–Fort Worth en entier ≈ 9,5).
  static const double _cityPriceZoom = 5; // 622 — « pas beaucoup les prix » : dès la vue France d'un téléphone (zoom ~5,3 ; site : 6 sur grand écran), si la place est libre

  // ── fabriques d'épingles (cache PawMapPinCache) ──────────────────────────



  BitmapDescriptor _photoIcon({
    required String keyPrefix,
    required String avatarUrl,
    required Color ring,
    required double size,
    String? label,
    Color? labelColor,
    bool crown = false,
    double crownSize = PawMapLegend.crownFriend,
    bool online = false,
    bool dashedRing = false,
    bool eyeOff = false,
    bool boosted = false,
    // 640 — halo PawBoost FIXE (ami en photo, voir kPawSmooth640).
    bool boostFixed = false,
    int followPhase = -1,
    bool dimmed = false,
    IconData fallbackIcon = Icons.pets_rounded,
    Color fallbackTint = PawMapLegend.owner,
    List<Color>? ringColors,
    // v590 — handoff §1 : bulle de prix AU-DESSUS du rond, couleur du service.
    String? priceBubble,
    String priceRole = 'sitter',
    // v598 — étiquette au-dessus du rond (ami collé à « Moi »).
    bool labelAbove = false,
    // 609 — coche « identité vérifiée » en bas à droite.
    bool verified = false,
    bool offlineDot = false, // 616
    int pin618 = 0, // 618 — pin du classement
    bool? me, // 642 — rond « Moi » (dit explicitement au peintre)
  }) {
    final avatar = _pins.avatarFor(avatarUrl);
    final bool withBubble = priceBubble != null && priceBubble.isNotEmpty;
    final ringsKey = (ringColors ?? const <Color>[])
        .map((c) => c.toARGB32())
        .join('-');
    final phase = boosted
        ? pawBoostPhase640(
            fixed: boostFixed, reduceMotion: _reduceMotion, running: _boostPhaseIdx)
        : -1;
    final withLabel = label != null && label.isNotEmpty;
    final key =
        '$keyPrefix:${avatar == null ? 0 : avatarUrl.hashCode}:${ring.toARGB32()}:$size:${label ?? ''}:${crown ? 1 : 0}:${online ? 1 : 0}:${dashedRing ? 1 : 0}:${eyeOff ? 1 : 0}:$phase:$followPhase:${dimmed ? 1 : 0}:${fallbackIcon.codePoint}:$ringsKey:${withBubble ? '$priceBubble/$priceRole' : ''}:${labelAbove && withLabel ? 'up' : ''}:${verified ? 'v' : ''}${offlineDot ? 'o' : ''}:p$pin618';
    // v594 — la bulle duo gardien/promeneur est plus large que le rond : le
    // bitmap s'élargit des deux côtés (le rond reste centré, ancre x = 0,5).
    // v594 — grande marge seulement pour les ronds à halo (voir photoMarginGlow).
    // 640 — photo d'ami (56) sans PawBoost ni suivi : marge 26 (image de
    // 108 pt, pas plus lourde que l'ami d'avant le 639).
    // 641 — ami ramené à 36 pt tout compris (rond 30) : marge 16, image de
    // 62 pt (voir kPawFriendSmall641).
    final double m = (kPawFriendPhoto640 &&
            ring == PawMapLegend.friend &&
            !boosted &&
            followPhase < 0)
        ? PawMapPinPainter.photoMarginFriend640
        : (boosted ||
            followPhase >= 0 ||
            ring == PawMapLegend.friend ||
            (ringColors ?? const <Color>[]).toSet().length > 1)
        ? PawMapPinPainter.photoMarginGlow
        // 607 — sans couronne ni œil barré : 11 (mesuré : la réserve de
        // textures iOS débordait encore, voir memberMarginFor).
        : ((crown || eyeOff) ? PawMapPinPainter.photoMarginTight : PawMapPinPainter.photoMarginBare);
    _lastPhotoMargin = m;
    final baseW = PawMapPinPainter.photoBitmapSize(size, margin: m);
    final double bubbleW = withBubble
        ? PawMapPinPainter.priceBubbleBitmapWidth(priceBubble)
        : 0;
    // v594 — l'étiquette (« Vu il y a 20 min ») ne doit plus être coupée.
    final double labelW = withLabel ? PawMapPinPainter.photoLabelWidth(label) : 0;
    final double w = math.max(baseW, math.max(bubbleW, labelW));
    final double dx = (w - baseW) / 2;
    final h = PawMapPinPainter.photoBitmapSize(size, withLabel: withLabel, margin: m) +
        (withBubble ? PawMapPinPainter.priceBubbleZone : 0);
    _lastIconW = w; // 612 — décalage par l'ancre
    _lastIconH = h;
    return _pins.getOrBuild(
          key,
          w,
          h,
          (c) {
            c.save();
            c.translate(dx, 0);
            PawMapPinPainter.paintPhotoDot(
            c,
            avatar: avatar,
            ringColor: ring,
            ringColors: ringColors,
            size: size,
            label: label,
            labelColor: labelColor,
            crown: crown,
            crownSize: crownSize,
            online: online,
            dashedRing: dashedRing,
            eyeOff: eyeOff,
            verified: verified,
            boostPhase: boosted ? phase / kBoostPhases : null,
            followPhase: followPhase >= 0 ? followPhase / kBoostPhases : null,
            dimmed: dimmed,
            fallbackIcon: fallbackIcon,
            fallbackTint: fallbackTint,
            priceBubble: withBubble ? priceBubble : null,
            priceRole: priceRole,
            margin: m,
            labelAbove: labelAbove && withLabel,
            offlineDot: offlineDot,
            pin618: pin618,
            me: me,
          );
            c.restore();
          },
          slot: keyPrefix,
          // 607 — ronds photo des MEMBRES à 2× sur iOS (Moi, amis : écran).
          scale: keyPrefix.startsWith('member:') ? pawMemberPinScale() : null,
        ) ??
        PawMapPinCache.transparent; // 607 — pas d'épingle Google qui clignote
  }

  /// Marge du DERNIER rond photo dessiné : chaque appel à [_photoAnchor]
  /// suit immédiatement le [_photoIcon] du même marqueur.
  double _lastPhotoMargin = PawMapPinPainter.photoMargin;
  /// 612 — taille (dp) de la DERNIÈRE image de rond construite
  /// ([_photoIcon] / [_memberIcon]) : sert à décaler l'image par l'ancre.
  double _lastIconW = 0;
  double _lastIconH = 0;

  /// 612 — décalage anti-chevauchement en PIXELS d'écran → ancre (la
  /// position du marqueur reste la vraie position : rien ne saute au zoom).
  Offset _anchorShift(Offset base, Offset shiftPx) =>
      pawShiftedAnchor612(base, shiftPx, width: _lastIconW, height: _lastIconH);

  // ── 639 — pastilles v2 (maquette « Bulles HD ») ──────────────────────────
  /// Battement de l'onde PawFollow : hors de la clé du cache des marqueurs.
  final RxInt _waveRev639 = 0.obs;

  bool _isFriend639(Map<String, dynamic> p) =>
      p['isFriend'] == true || _friendController.isFriendWithAny(pawMapPersonIds(p));

  bool _boosted639(Map<String, dynamic> p) =>
      p['isBoosted'] == true || pawMapPersonIds(p).any(_personBoosted);

  /// La pastille de [p] porte un halo (43 pt au lieu de 32 pt).
  bool _hasHalo639(Map<String, dynamic> p) =>
      pawHalo639(
          boosted: _boosted639(p),
          pawFollow: p['hasPawFollow'] == true,
          isFriend: _isFriend639(p) && kPawFriendPin639) !=
      PawHalo639.none;

  /// Note du rôle [role] de la personne — seulement avec de vrais avis.
  double _rating639(Map<String, dynamic> p, String role) {
    Map<String, dynamic> e = p;
    for (final x in pawMapExpandRoles(p)) {
      if ((x['_role'] ?? '').toString().toLowerCase() == role) {
        e = x;
        break;
      }
    }
    final double r = (e['rating'] as num?)?.toDouble() ?? 0;
    final int n = (e['reviewsCount'] as num?)?.toInt() ?? 0;
    return r > 0 && n > 0 ? r : 0;
  }

  /// État VISUEL d'une pastille. La logique ne change pas : un seul halo
  /// (PawBoost → PawFollow → Ami), couronne par-dessus, point vert seulement
  /// si le serveur envoie `availableDot == true`.
  PawPinSpec639 _spec639(Map<String, dynamic> p,
      {required bool boosted,
      required bool isFriend,
      required bool focused,
      String caption = '',
      bool captionAbove = false}) {
    final roles = pawMapPersonRoles(p);
    // 01/12 soir (Daniel : « ok, plutôt ça ») — photo seulement pour qui propose un service (gardien,
    // promeneur) ; un propriétaire garde l'icône (vie privée : la carte montre où il habite à 1 km près).
    final bool offersService = roles.any((r) => r.trim().toLowerCase() != 'owner');
    final String photoUrl = offersService ? pawPinPhotoUrl639(p['avatar']) : '';
    final halo = pawHalo639(
        boosted: boosted, pawFollow: p['hasPawFollow'] == true, isFriend: isFriend);
    final bool wantWave = halo == PawHalo639.follow && !_reduceMotion;
    if (wantWave) _waveWanted640++;
    // 640 — trop d'ondes à la fois : halo violet fixe (voir kPawSmooth640).
    final bool wave = wantWave && _waveOk640;
    if (wave) _anyLive2610 = true; // minuterie de l'onde
    return PawPinSpec639(
      roles: roles,
      halo: halo,
      premium: p['isPremium'] == true && _showPremiumLayer.value,
      available: pawAvailableDot639(p, roles),
      selected: focused,
      scale: focused ? _selScale2610 : 1,
      wave: wave ? _livePhase2610 : -1,
      caption: caption,
      captionAbove: captionAbove,
      // 01/12 (BOB, Daniel « site et app ») — photo dans la pastille quand le membre en a une ;
      // tant qu'elle se télécharge (ou si elle échoue) : l'icône du rôle.
      // 657 — la vignette d'un repère hors écran n'est pas téléchargée.
      photo: photoUrl.isEmpty
          ? null
          : _pins.avatarFor(photoUrl,
              lat: _latLngOf610(p)?.latitude,
              lng: _latLngOf610(p)?.longitude),
      photoKey: photoUrl,
    );
  }

  /// 640 — pastilles qui porteraient l'onde PawFollow (dernière passe) et
  /// décision : onde animée, ou halo fixe au-delà de [kPawWaveMax640].
  int _waveWanted640 = 0;
  bool _waveOk640 = true;

  /// 640 — une passe de marqueurs ; si le nombre d'ondes fait changer la
  /// décision (animée ↔ fixe), la passe est refaite UNE fois avec la bonne.
  Set<Marker> _buildMarkers640() {
    var m = _buildMarkers();
    if (_waveOk640 != pawWaveAnimated640(_waveWanted640)) {
      _waveOk640 = !_waveOk640;
      m = _buildMarkers();
    }
    return m;
  }

  BitmapDescriptor _pin639Icon(PawPinSpec639 spec, {String? slot}) {
    final sz = pawPinBitmap639(spec);
    _lastIconW = sz.width;
    _lastIconH = sz.height;
    return _pins.pin639(spec, slot: slot) ?? PawMapPinCache.transparent;
  }

  Offset _photoAnchor(double size,
      {bool withLabel = false, bool withBubble = false, bool labelAbove = false}) {
    final double m = _lastPhotoMargin;
    return Offset(
        0.5,
        PawMapPinPainter.photoAnchorY(size,
            withLabel: withLabel,
            withBubble: withBubble,
            margin: m,
            labelAbove: labelAbove));
  }




  // ── 623 — maquette 26/10 : rond « Anneau », groupe, bulle de prix ────────

  BitmapDescriptor _ringIcon2610({
    required List<String> roles,
    required bool premium,
    required bool live,
    bool boosted = false,
    bool verified = false,
    bool? status,
    int pin618 = 0,
    bool pawFollow = false,
    double scale = 1,
    String? slot,
  }) {
    final bool multi = roles.length > 1;
    final double s = (scale * 100).round() / 100;
    final int phase = live ? _livePhase2610 : -1;
    if (live) _anyLive2610 = true;
    final bool boost = boosted && kPawRingExtras2610;
    if (boost) _anyBoosted = true;
    final int bph = boost ? (_reduceMotion ? 0 : _boostPhaseIdx) : -1;
    final bool ver = verified && kPawRingExtras2610;
    final sz = pawRingBitmap2610(s, multi: multi);
    _lastIconW = sz.width;
    _lastIconH = sz.height;
    return _pins.getOrBuild(
          'ring2610:${roles.join(',')}:${premium ? 1 : 0}:$phase:$s:b$bph:${ver ? 'v' : ''}:st${status == null ? '-' : (status ? 1 : 0)}:p$pin618:${pawFollow ? 'f' : ''}',
          sz.width,
          sz.height,
          (c) => paintRingBitmap2610(c,
              roles: roles,
              premium: premium,
              livePhase: live ? phase / 6 : null,
              boostPhase: boost ? bph / kBoostPhases : null,
              verified: ver,
              status: status,
              pin618: pin618,
              pawFollow: pawFollow,
              s: s),
          slot: slot,
          scale: pawMemberPinScale(),
        ) ??
        PawMapPinCache.transparent;
  }

  BitmapDescriptor _cluster2610Icon(int count, Map<String, int> roleCounts,
      {String? labelPrefix, String? labelPrice, String labelRole = 'sitter'}) {
    final bool dark = _nightMode.value; // carte sombre (maquette « Sombre »)
    final sz = pawClusterBitmap2610(labelPrefix: labelPrefix, labelPrice: labelPrice);
    final sig = ['owner', 'sitter', 'walker']
        .map((k) => '${k[0]}${roleCounts[k] ?? 0}')
        .join();
    if (kPawPins639) {
      // 639 — groupe 32 pt, anneau partagé par rôle, à la densité des pastilles.
      final sz639 = pawClusterBitmap639(labelPrefix: labelPrefix, labelPrice: labelPrice);
      return _pins.getOrBuild(
            'cl639:${count > 99 ? 100 : count}:$sig:${dark ? 1 : 0}:${labelPrefix ?? ''}:${labelPrice ?? ''}:$labelRole',
            sz639.width,
            sz639.height,
            (c) => paintCluster639(c,
                count: count,
                counts: roleCounts,
                dark: dark,
                labelPrefix: labelPrefix,
                labelPrice: labelPrice,
                labelRole: labelRole),
            scale: pawMemberPinScale(),
          ) ??
          PawMapPinCache.transparent;
    }
    return _pins.getOrBuild(
          'cl2610:${count > 99 ? 100 : count}:$sig:${dark ? 1 : 0}:${labelPrefix ?? ''}:${labelPrice ?? ''}:$labelRole',
          sz.width,
          sz.height,
          (c) => paintCluster2610(c,
              count: count,
              counts: roleCounts,
              dark: dark,
              labelPrefix: labelPrefix,
              labelPrice: labelPrice,
              labelRole: labelRole),
        ) ??
        PawMapPinCache.transparent;
  }

  BitmapDescriptor _bubble2610Icon(List<PawPriceSeg2610> segs, double tailDx,
      {double lift = kBubbleLift2610}) {
    final sz = pawBubbleBitmap2610(segs, lift: lift);
    final t = (tailDx * 2).round() / 2;
    return _pins.getOrBuild(
          'bub2610:${segs.join('|')}:$t:$lift',
          sz.width,
          sz.height,
          (c) => paintBubble2610(c, segs, tailDx: t),
          slot: 'bub2610',
          scale: pawMemberPinScale(),
        ) ??
        PawMapPinCache.transparent;
  }

  /// 623 — segments de la bulle d'une personne selon `visiblePrices()` :
  /// propriétaire → gardien / promeneur ; gardien / promeneur → budget des
  /// demandes du propriétaire (jamais une estimation présentée en budget).
  List<PawPriceSeg2610> _prices2610(Map<String, dynamic> p) {
    final entries = pawMapExpandRoles(p);
    final ids = pawMapPersonIds(p).map((e) => e.toLowerCase()).toSet();
    return pawVisiblePrices2610(_role, pawMapPersonRoles(p), (role) {
      if (role == 'owner') {
        final all = _requests.where((r) => ids.contains(r.ownerId.toLowerCase())).toList();
        final reqs = all.where((r) => r.budget > 0).toList();
        if (reqs.isNotEmpty) {
          reqs.sort((a, b) => a.budget.compareTo(b.budget));
          return pawSplitPrice2610(reqs.first.budgetLabel);
        }
        // Sans budget : « dès X » (minimum du marché calculé par le serveur).
        for (final r in all) {
          final t = _reqFromText2610(r);
          if (t != null) return t;
        }
        return null;
      }
      // Le tarif DE CE RÔLE seulement (une entrée développée garde sinon le
      // tarif du rôle principal de la personne).
      Map? e;
      final raw = p['roles'];
      if (raw is List && raw.whereType<Map>().length > 1) {
        final r = raw.whereType<Map>().toList().firstWhereOrNull(
            (x) => (x['role'] ?? '').toString().toLowerCase() == role);
        if (r != null) e = {...r, 'currency': r['currency'] ?? p['currency']};
      } else {
        e = entries.firstWhereOrNull((x) =>
            (x['_role'] ?? x['role'] ?? '').toString().toLowerCase() == role);
      }
      if (e == null) return null;
      final t = pawMapRolePriceText(e,
          format: _payFmtOf655(p), unitSuffix: _priceUnitSuffix);
      return t.isEmpty ? null : pawSplitPrice2610(t);
    });
  }

  /// 655 (audit 19 de ZOE) — gardien / promeneur : les demandes ont un bouton
  /// NOMMÉ et visible, « Demandes près de moi (N) », qui ouvre leur liste
  /// (même action que le rond « Demandes » de la barre de droite). Rectangle
  /// arrondi (jamais rond sur la PawMap, préférence de Daniel).
  Widget _buildRequestsNear655() => Obx(() {
        final int n = _requests.length;
        if (!_providerGain655 || n == 0) return const SizedBox.shrink();
        final Color c = PawMapLegend.roleColor(_role);
        final String label = 'pawmap655_requests_near'.tr.replaceAll('{n}', '$n');
        return Padding(
          padding: EdgeInsets.only(left: 8.w),
          child: PawPressable(
            key: const ValueKey<String>('pawmap655_requests_near'),
            label: label,
            onTap: _openRequestsList,
            child: Container(
              height: 34.h,
              padding: EdgeInsets.symmetric(horizontal: 12.w),
              decoration: BoxDecoration(
                gradient: pawRoleGradient(c),
                borderRadius: BorderRadius.circular(12.r),
                border: Border.all(color: Colors.white, width: 1.5),
                boxShadow: [
                  BoxShadow(color: c.withValues(alpha: 0.30), blurRadius: 10, offset: const Offset(0, 3)),
                ],
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.assignment_rounded, size: 16.sp, color: Colors.white),
                  SizedBox(width: 6.w),
                  Text(
                    label,
                    maxLines: 1,
                    style: TextStyle(color: Colors.white, fontSize: 13.sp, fontWeight: FontWeight.w800),
                  ),
                ],
              ),
            ),
          ),
        );
      });

  /// 655 (audit 19) — gardien / promeneur connecté : ses épingles de demande
  /// disent ce qu'IL recevrait (« ~120 € »), sinon les dates — jamais le
  /// minimum du marché, qui n'est pas son prix.
  bool get _providerGain655 => _isSitterOrWalker && _viewerLoggedIn;

  String _providerPin655(NearbyRequestPost r) {
    final g = myGainPin655(MyGain655.peek(r.id));
    return g.isNotEmpty ? g : _requestDateLabel(r);
  }

  /// 623 — « dès 40 €/jour » d'une demande sans budget (estimation du
  /// serveur déjà en cache), découpé montant / unité ; null sinon.
  ({String amount, String unit})? _reqFromText2610(NearbyRequestPost r) {
    if (_providerGain655) {
      final t = _providerPin655(r);
      return t.isEmpty ? null : (amount: t, unit: '');
    }
    final e = _reqPinEstimate622(r, mine: false);
    final t = fromRatePinText622(e);
    if (t.isEmpty) return null;
    return pawSplitPrice2610(t);
  }

  /// 623 — « dès X » d'un groupe ouvert : (préfixe traduit, prix, rôle).
  ({String prefix, String price, String role})? _spiderLabel2610(
      List<Map<String, dynamic>> group) {
    final String tpl = 'pawmap622_from_pin'.tr;
    final int at = tpl.indexOf('@price');
    final String prefix = at > 0 ? tpl.substring(0, at).trim() : '';
    if (_isSitterOrWalker) {
      final ids = <String>{
        for (final m in group) ...pawMapPersonIds(m).map((e) => e.toLowerCase())
      };
      final reqs = _requests
          .where((r) => ids.contains(r.ownerId.toLowerCase()) && r.budget > 0)
          .toList();
      if (reqs.isEmpty || reqs.map((r) => r.currency).toSet().length != 1) return null;
      reqs.sort((a, b) => a.budget.compareTo(b.budget));
      return (prefix: prefix, price: reqs.first.budgetLabel, role: 'owner');
    }
    final r = pawMapClusterFromPrice622(
      group,
      shows: (role) => pawMapShowsPriceBubble(_role, role),
      shownRoles: _memberRoles.toSet(),
      // 655 (audit 12) — frais compris (règle 20 % : le groupe mêle plusieurs personnes).
      format: _payFmt655(''),
      unitSuffix: _priceUnitSuffix,
    );
    if (r == null) return null;
    return (prefix: prefix, price: r.price, role: r.role);
  }

  /// 623 — pose la bulle de prix de [p] (rond en [pos], à [screenDx] px du
  /// centre de l'écran en x, décalé de [shift]).
  void _addBubble2610(Set<Marker> markers, Map<String, dynamic> p, LatLng pos,
      Offset screenPx, Offset shift) {
    final id = (p['id'] ?? p['_id'] ?? '').toString();
    final segs = _prices2610(p);
    _placeBubble2610(markers, segs, pos, screenPx, shift,
        debugId: id,
        // 639 — étiquette de note : un seul prix, de vrais avis.
        rating: kPawPins639 && segs.length == 1 ? _rating639(p, segs.first.role) : 0);
  }

  /// 639 — bulle de prix CLAIRE de la maquette v2 (pilule 28 pt, pointe
  /// 11 pt, marge écran 12 pt). Même marqueur `bub2610`, même toucher.
  void _placeBubble639(Set<Marker> markers, List<PawPriceSeg2610> segs, LatLng pos,
      Offset screenPx, Offset shift,
      {required double lift, String debugId = '', VoidCallback? onTap, double rating = 0}) {
    final List<PawPriceSeg639> segs639 = [
      for (final x in segs) (role: x.role, amount: x.amount, unit: x.unit)
    ];
    final Size scr = MediaQuery.sizeOf(context);
    final double w = scr.width;
    final double y = scr.height / 2 + screenPx.dy;
    final Rect bub = Rect.fromLTRB(0, y - lift - 46, w, y - lift);
    final double? left = (_railRect622.width > 4 && _railRect622.overlaps(bub))
        ? _railRect622.right + 6
        : null;
    final double? right = (_capsuleRect622.width > 4 && _capsuleRect622.overlaps(bub))
        ? _capsuleRect622.left - 6
        : null;
    final double bw = pawBubbleBodyW639(segs639);
    // La pointe reste sous le corps arrondi de la bulle.
    final double maxTail = math.max(0.0, bw / 2 - 14);
    final double tail = pawBubbleTailDx2610(bw, w / 2 + screenPx.dx, w, left: left, right: right)
        .clamp(-maxTail, maxTail)
        .toDouble();
    final double t = (tail * 2).round() / 2;
    final bool dark = _nightMode.value;
    final sz = pawBubbleBitmap639(segs639, lift: lift);
    if (kDebugMode) {
      PawMapScreen.debugPricedIds622.add('bub2610_$debugId');
      PawMapScreen.debugBubble2610 = [for (final x in segs) x.toString()];
    }
    // Apparition : 280 ms, monte de 6 pt (coupée si « réduire les animations »).
    final double k = _reduceMotion
        ? 1.0
        : math.min(1.0, kPawSpringSteps2610[_springIdx2610] / 280);
    final double e = 1 - math.pow(1 - k, 3).toDouble();
    markers.add(Marker(
      markerId: const MarkerId('bub2610'),
      position: pos,
      icon: _pins.getOrBuild(
            'bub639:${segs.join('|')}:$t:$lift:${dark ? 1 : 0}:${rating.toStringAsFixed(1)}',
            sz.width,
            sz.height,
            (c) => paintBubble639(c, segs639, tailDx: t, lift: lift, dark: dark, rating: rating),
            slot: 'bub2610',
            scale: pawMemberPinScale(),
          ) ??
          PawMapPinCache.transparent,
      anchor: pawShiftedAnchor612(
          pawBubbleAnchor639(segs639, t, lift: lift), shift + Offset(0, 6 * (1 - e)),
          width: sz.width, height: sz.height),
      alpha: e,
      zIndexInt: 11,
      consumeTapEvents: true,
      onTap: onTap ?? _deselect2610,
    ));
  }

  /// 623 — pose UNE bulle de prix (pointe [lift] pt au-dessus de [pos]).
  void _placeBubble2610(Set<Marker> markers, List<PawPriceSeg2610> segs, LatLng pos,
      Offset screenPx, Offset shift,
      {double? lift, String debugId = '', VoidCallback? onTap, double rating = 0}) {
    if (segs.isEmpty) return;
    if (kPawPins639) {
      _placeBubble639(markers, segs, pos, screenPx, shift,
          lift: lift ?? kBubbleLift639, debugId: debugId, onTap: onTap, rating: rating);
      return;
    }
    final double lift0 = lift ?? kBubbleLift2610;
    final Size scr = MediaQuery.sizeOf(context);
    final double w = scr.width;
    // Hauteur de la bulle à l'écran : la barre de gauche et la capsule de
    // droite (UI fixe, par-dessus la carte) bornent la place utile.
    final double y = scr.height / 2 + screenPx.dy;
    final Rect bub = Rect.fromLTRB(0, y - lift0 - 28, w, y - lift0);
    final double? left = (_railRect622.width > 4 && _railRect622.overlaps(bub))
        ? _railRect622.right + 6
        : null;
    final double? right = (_capsuleRect622.width > 4 && _capsuleRect622.overlaps(bub))
        ? _capsuleRect622.left - 6
        : null;
    final double tail = pawBubbleTailDx2610(
        pawBubbleBodyW2610(segs), w / 2 + screenPx.dx, w, left: left, right: right);
    final sz = pawBubbleBitmap2610(segs, lift: lift0);
    if (kDebugMode) {
      PawMapScreen.debugPricedIds622.add('bub2610_$debugId');
      PawMapScreen.debugBubble2610 = [for (final x in segs) x.toString()];
    }
    markers.add(Marker(
      markerId: const MarkerId('bub2610'),
      position: pos,
      icon: _bubble2610Icon(segs, tail, lift: lift0),
      anchor: pawShiftedAnchor612(
          pawBubbleAnchor2610(segs, (tail * 2).round() / 2, lift: lift0), shift,
          width: sz.width, height: sz.height),
      zIndexInt: 11,
      consumeTapEvents: true,
      // Toucher la bulle = toucher le même profil : bulle masquée.
      onTap: onTap ?? _deselect2610,
    ));
  }

  /// 623 — pose le groupe éclaté : son rond au centre avec « dès X », et
  /// ses profils sur 72 pt (6 premiers) puis 132 pt, sans aucun trait.
  void _addSpider2610(Set<Marker> markers) {
    final sp = _spider2610;
    if (sp == null || !_showProviders.value) return;
    final counts = <String, int>{'owner': 0, 'sitter': 0, 'walker': 0};
    for (final m in sp.members) {
      final r = (m['_role'] ?? '').toString().toLowerCase();
      if (counts.containsKey(r)) counts[r] = counts[r]! + 1;
    }
    final lab = _spiderLabel2610(sp.members);
    final hubSz = kPawPins639
        ? pawClusterBitmap639(labelPrefix: lab?.prefix, labelPrice: lab?.price)
        : pawClusterBitmap2610(labelPrefix: lab?.prefix, labelPrice: lab?.price);
    markers.add(Marker(
      markerId: MarkerId(sp.key),
      position: sp.hub,
      icon: _cluster2610Icon(sp.members.length, counts,
          labelPrefix: lab?.prefix, labelPrice: lab?.price, labelRole: lab?.role ?? 'sitter'),
      anchor: kPawPins639
          ? pawClusterAnchor639(labelPrefix: lab?.prefix, labelPrice: lab?.price)
          : pawClusterAnchor2610(labelPrefix: lab?.prefix, labelPrice: lab?.price),
      // Au-dessus des profils éclatés : « dès X » reste lisible en entier.
      zIndexInt: 9,
      consumeTapEvents: true,
      onTap: () => _closeSpider2610(),
    ));
    if (hubSz.isEmpty) return;
    final cam = pawMercatorPx(_currentCenter.latitude, _currentCenter.longitude, _zoomLevel);
    final hubPx = pawScreenDelta(
        pawMercatorPx(sp.hub.latitude, sp.hub.longitude, _zoomLevel) - cam,
        bearingDeg: _camBearing612,
        tiltDeg: _camTilt612);
    final fan = pawSpiderfy2610(sp.members.length);
    for (var j = 0; j < sp.members.length; j++) {
      final p = sp.members[j];
      final id = (p['id'] ?? p['_id'] ?? '').toString();
      if (id.isEmpty) continue;
      final roles = pawMapPersonRoles(p);
      final bool focused = _focusTapId != null && pawMapPersonIds(p).contains(_focusTapId);
      final double sc = focused ? (_selScale2610 * 100).round() / 100 : 1;
      final bool approx = p['approx'] == true;
      final bool online = _presenceOf616(pawMapPersonIds(p)) ??
          (p['isOnline'] != false && p['online'] != false);
      // 639 — pastille v2 (même état que sur la carte).
      final PawPinSpec639? spec639 = kPawPins639
          ? _spec639(p,
              boosted: _boosted639(p),
              isFriend: _isFriend639(p) && kPawFriendPin639,
              focused: focused)
          : null;
      final icon = spec639 != null
          ? _pin639Icon(spec639, slot: 'spider_$id')
          : _ringIcon2610(
              roles: roles,
              premium: p['isPremium'] == true && _showPremiumLayer.value,
              live: false,
              boosted: p['isBoosted'] == true || pawMapPersonIds(p).any(_personBoosted),
              verified: pawIdentityVerified(p),
              status: approx ? null : online,
              pawFollow: p['hasPawFollow'] == true,
              pin618: PawPins618.bestOf([p['pins'], for (final e in pawMapExpandRoles(p)) e['pins']])?.mapCode ?? 0,
              scale: sc,
              slot: 'spider_$id',
            );
      final sz = spec639 != null
          ? pawPinBitmap639(spec639)
          : pawRingBitmap2610(sc, multi: roles.length > 1);
      if (kDebugMode) PawMapScreen.debugRoles2610['spider_$id'] = roles;
      final entries = pawMapExpandRoles(p);
      final bool friend = p['isFriend'] == true ||
          _friendController.isFriendWithAny(pawMapPersonIds(p));
      markers.add(Marker(
        markerId: MarkerId('spider_$id'),
        position: sp.hub,
        icon: icon,
        anchor: pawShiftedAnchor612(
            spec639 != null
                ? pawPinAnchor639(spec639)
                : pawRingAnchor2610(sc, multi: roles.length > 1),
            fan[j],
            width: sz.width,
            height: sz.height),
        alpha: (_focusTapId != null && !focused) ? 0.85 : 1,
        zIndexInt: focused ? 10 : 8,
        consumeTapEvents: true,
        onTap: () {
          if (entries.length > 1) {
            _tapMemberEntry(_defaultRoleEntry(entries),
                roleEntries: entries, fromMarker: true, isFriend: friend,
                lat: sp.hub.latitude, lng: sp.hub.longitude);
          } else {
            _tapMemberEntry(entries.first,
                roleEntries: entries, fromMarker: true, isFriend: friend,
                lat: sp.hub.latitude, lng: sp.hub.longitude);
          }
        },
      ));
      if (focused) _addBubble2610(markers, p, sp.hub, hubPx + fan[j], fan[j]);
    }
  }

  /// 623 — 2e toucher du même profil (ou de sa bulle) : bulle masquée et
  /// caméra remise comme avant ; dans un groupe éclaté, la caméra reste.
  void _deselect2610() {
    final keep = _spider2610 != null ? _focusSavedCam : null;
    _clearFocus(restore: _spider2610 == null);
    if (keep != null) _focusSavedCam = keep;
    _selectedNearbyId = null;
    _rev2610.value++;
  }

  BitmapDescriptor _placeIcon(String category) {
    final w = PawMapPinPainter.dropBitmapWidth(PawMapLegend.placeSize);
    final h = PawMapPinPainter.dropHeight(PawMapLegend.placeSize);
    return _pins.getOrBuild(
          'place:$category',
          w,
          h,
          (c) => PawMapPinPainter.paintPlaceDrop(c, category: category),
        ) ??
        PawMapPinCache.transparent; // 607 — pas d'épingle Google qui clignote
  }

  BitmapDescriptor _placeClusterIcon(int count, String? dominant) {
    final tone = PawMapLegend.placeColor(dominant ?? 'other');
    // 625 — plus de carré blanc : rond « Anneau » (paintPlaceCluster625).
    final bool dark = _nightMode.value;
    final sz = pawClusterBitmap2610();
    return _pins.getOrBuild(
          'pcluster625:${count > 99 ? 100 : count}:${dominant ?? ''}:${dark ? 1 : 0}',
          sz.width,
          sz.height,
          (c) => paintPlaceCluster625(c, count: count, tone: tone, dark: dark),
        ) ??
        PawMapPinCache.transparent; // 607 — pas d'épingle Google qui clignote
  }

  BitmapDescriptor _spotIcon(String type, bool golden, {String? label}) {
    final size = golden ? PawMapLegend.spotGoldSize : PawMapLegend.spotSize;
    final hasLabel = label != null && label.trim().isNotEmpty;
    final baseW = PawMapPinPainter.dropBitmapWidth(size);
    // v597 — nom du PawSpot sous la pointe (comme le site) : le bitmap
    // s'élargit des deux côtés et s'allonge, l'ancre suit (_spotAnchor).
    final w = hasLabel
        ? math.max(baseW, PawMapPinPainter.spotLabelWidth(label.trim()))
        : baseW;
    final dx = (w - baseW) / 2;
    final h = PawMapPinPainter.dropHeight(size) +
        (hasLabel ? PawMapPinPainter.spotLabelZone : 0);
    return _pins.getOrBuild(
          'spot:$type:${golden ? 1 : 0}:${hasLabel ? label.trim() : ''}',
          w,
          h,
          (c) {
            c.save();
            c.translate(dx, 0);
            PawMapPinPainter.paintPawSpotDrop(c, type: type, golden: golden);
            c.restore();
            if (hasLabel) {
              PawMapPinPainter.paintPawSpotLabel(c,
                  label: label.trim(),
                  cx: w / 2,
                  top: PawMapPinPainter.dropMargin + size * 1.32 + 2);
            }
          },
        ) ??
        PawMapPinCache.transparent; // 607 — pas d'épingle Google qui clignote
  }

  BitmapDescriptor _spotClusterIcon(int count) {
    final s = PawMapPinPainter.squareClusterBitmapSize();
    return _pins.getOrBuild(
          'scluster:${count > 99 ? 100 : count}',
          s,
          s,
          (c) => PawMapPinPainter.paintSquareCluster(c, count,
              tone: PawMapLegend.gold, black: true),
        ) ??
        PawMapPinCache.transparent; // 607 — pas d'épingle Google qui clignote
  }

  /// Ancre d'une goutte : la POINTE (bas du bitmap, hors marge).
  Offset _dropAnchor(double width) {
    final h = PawMapPinPainter.dropHeight(width);
    return Offset(0.5, (PawMapPinPainter.dropMargin + width * 1.32) / h);
  }

  /// v597 — ancre d'un PawSpot avec ou sans son nom dessous.
  Offset _spotAnchor(double width, {bool withLabel = false}) {
    final h = PawMapPinPainter.dropHeight(width) +
        (withLabel ? PawMapPinPainter.spotLabelZone : 0);
    return Offset(0.5, (PawMapPinPainter.dropMargin + width * 1.32) / h);
  }

  BitmapDescriptor _requestIcon({
    String? priceLabel,
    required bool walking,
    String? mineLabel,
    int count = 1,
  }) {
    final w = PawMapPinPainter.requestBubbleBitmapWidth(
        priceLabel: priceLabel, mineLabel: mineLabel);
    final h = PawMapPinPainter.requestBubbleBitmapHeight();
    return _pins.getOrBuild(
          'request:${priceLabel ?? ''}:${walking ? 1 : 0}:${mineLabel ?? ''}:$count',
          w,
          h,
          (c) => PawMapPinPainter.paintRequestBubble(c,
              priceLabel: priceLabel,
              walking: walking,
              mineLabel: mineLabel,
              count: count),
        ) ??
        PawMapPinCache.transparent; // 607 — pas d'épingle Google qui clignote
  }

  /// Ancre de la bulle : sa pointe (bas du corps + pointe, hors marge basse).
  Offset get _requestAnchor {
    final h = PawMapPinPainter.requestBubbleBitmapHeight();
    return Offset(0.5, (8 + PawMapLegend.requestBubbleHeight + 7) / h);
  }

  /// v590 — ma photo (profil en cache), pour la carte focus « Moi ».
  String _myAvatarUrl() {
    try {
      final profile =
          GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile);
      final raw = profile?['avatar'];
      return raw is Map ? (raw['url'] ?? '').toString() : (raw ?? '').toString();
    } catch (_) {
      return '';
    }
  }

  /// v594 — ouvre la personne à partir d'UNE de ses entrées de rôle
  /// (`pawMapExpandRoles`), avec toutes ses entrées pour les onglets.
  void _tapMemberEntry(
    Map<String, dynamic> e, {
    required List<Map<String, dynamic>> roleEntries,
    required bool fromMarker,
    required bool isFriend,
    double? lat,
    double? lng,
  }) {
    final role = (e['_role'] ?? e['role'] ?? '').toString().toLowerCase();
    final bool approx = e['approx'] == true;
    _onNearbyTap(
      fromMarker: fromMarker,
      id: (e['id'] ?? e['_id'] ?? '').toString(),
      role: role,
      name: (e['name'] ?? '').toString(),
      online: e['isOnline'] != false && e['online'] != false,
      premium: e['isPremium'] == true,
      lat: lat,
      lng: lng,
      avatar: (e['avatar'] ?? '').toString(),
      approx: approx,
      approxKm: (e['approxKm'] as num?)?.toDouble() ?? 1.0,
      rating: (e['rating'] as num?)?.toDouble() ?? 0,
      reviewsCount: (e['reviewsCount'] as num?)?.toInt() ?? 0,
      priceFrom: (e['priceFrom'] as num?)?.toDouble() ?? 0,
      priceAlt: e['priceAlt'] is Map ? e['priceAlt'] as Map : null,
      priceUnit: (e['priceUnit'] ?? '').toString(), // 620
      currency: (e['currency'] ?? 'EUR').toString(),
      verified: pawIdentityVerified(e),
      boosted: e['isBoosted'] == true,
      availableToday: e['availableToday'] == true,
      isFriend: isFriend,
      personIds: pawMapPersonIds(e),
      roleEntries: roleEntries,
      video: PresentationVideo655.tryParse(e['presentationVideo655']),
    );
  }

  /// Rôle ouvert d'abord : l'autre côté du marché (un propriétaire voit
  /// d'abord le gardien / promeneur, un prestataire le propriétaire).
  Map<String, dynamic> _defaultRoleEntry(List<Map<String, dynamic>> entries) {
    final bool viewerProvider = _role == 'sitter' || _role == 'walker';
    final pref = viewerProvider
        ? const ['owner', 'sitter', 'walker']
        : const ['sitter', 'walker', 'owner'];
    for (final r in pref) {
      final e = entries.firstWhereOrNull((x) =>
          (x['_role'] ?? x['role'] ?? '').toString().toLowerCase() == r);
      if (e != null) return e;
    }
    return entries.first;
  }


  /// 611 — rang (Chiot → Légende) de la personne [id], lu sur les couches
  /// membres déjà chargées (le serveur le calcule sur les PawPoints gagnés).
  PawRank611? _personRank611(String id, List<String> personIds,
      [List<Map<String, dynamic>> entries = const []]) {
    for (final e in entries) {
      final r = PawRank611.fromJson(e['rank']);
      if (r != null) return r;
    }
    final keys = <String>{id, ...personIds}
        .map((x) => x.trim().toLowerCase())
        .where((x) => x.isNotEmpty)
        .toSet();
    if (keys.isEmpty) return null;
    for (final list in [_worldMembers, _nearbyProviders, _aroundMembers]) {
      for (final p in list) {
        final ids = <String>{(p['id'] ?? p['_id'] ?? '').toString(), ...pawMapPersonIds(p)}
            .map((x) => x.trim().toLowerCase());
        if (ids.any(keys.contains)) {
          final r = PawRank611.fromJson(p['rank']);
          if (r != null) return r;
        }
      }
    }
    return null;
  }

  /// 618 — pins (podium / 1er Chef de meute) de la personne [id], lus sur
  /// les couches membres déjà chargées. null = rien à afficher.
  PawPins618? _personPins618(String id, List<String> personIds,
      [List<Map<String, dynamic>> entries = const []]) {
    final raws = <dynamic>[for (final e in entries) e['pins']];
    final keys = <String>{id, ...personIds}
        .map((x) => x.trim().toLowerCase())
        .where((x) => x.isNotEmpty)
        .toSet();
    if (keys.isNotEmpty) {
      for (final list in [_worldMembers, _nearbyProviders, _aroundMembers]) {
        for (final p in list) {
          final ids = <String>{(p['id'] ?? p['_id'] ?? '').toString(), ...pawMapPersonIds(p)}
              .map((x) => x.trim().toLowerCase());
          if (ids.any(keys.contains)) raws.add(p['pins']);
        }
      }
    }
    return PawPins618.bestOf(raws);
  }

  /// v594 — la personne portant l'id [id] (n'importe lequel de ses rôles)
  /// a-t-elle un PawBoost actif ? Lu sur les couches membres déjà chargées.
  bool _personBoosted(String id) {
    final k = id.trim().toLowerCase();
    if (k.isEmpty) return false;
    bool hit(Map p) =>
        p['isBoosted'] == true &&
        pawMapPersonIds(p).any((x) => x.trim().toLowerCase() == k);
    return _worldMembers.any(hit) || _nearbyProviders.any(hit);
  }

  String _priceLabelFor(Map<String, dynamic> p) => pawMapRolePriceText(p,
      format: _payFmtOf655(p), unitSuffix: _priceUnitSuffix);

  /// 655 (audit 12, « un seul prix partout ») — un tarif de gardien / promeneur
  /// n'est montré sur la carte qu'à celui qui PAIE (pawMapShowsPriceBubble) :
  /// il le voit frais compris, comme sur le profil, la feuille et le paiement.
  /// Taux du serveur si déjà lu pour cette personne, sinon la règle Top 15 % /
  /// 20 % (drapeau Top de la réponse quand il y est).
  String Function(String currency, double price) _payFmt655(String id, {bool isTop = false}) {
    final double fee = ownerFeeFor655(id, isTop: isTop);
    return (String cur, double v) =>
        CurrencyHelper.formatCompact(cur, ownerPays655(v, fee));
  }

  String Function(String currency, double price) _payFmtOf655(Map p) {
    final ids = pawMapPersonIds(p);
    final bool isTop = p['isTopSitter'] == true || p['isTopWalker'] == true || p['isTop'] == true;
    final double fee = ownerFeeFor655(ids.isEmpty ? '' : ids.first, isTop: isTop);
    // 655 — le prix du serveur (`ownerPriceFrom655`) tel quel quand il existe.
    return (String cur, double v) =>
        CurrencyHelper.formatCompact(cur, ownerPinPrice655(p, v, fee));
  }

  /// v605 — « /sem » / « /mois » (9 langues).
  /// 620 — suffixe de l'unité : semaine / mois (605) + jour / nuit / visite /
  /// balade / heure (contrat §C.4 : « à partir de X €/visite »).
  static String _priceUnitSuffix(String unit) {
    if (unit == 'month') return 'pm605_per_month'.tr;
    if (unit == 'week') return 'pm605_per_week'.tr;
    return priceUnitSuffix620(unit);
  }


  /// 607 — peluches posées PAR-DESSUS les marqueurs mémoïsés (la liste en
  /// cache n'est jamais recalculée pour elles).
  Set<Marker> _withPlush(Set<Marker> m) {
    // 607 — lus ICI (dans l'Obx de la carte) : visuels prêts + liste.
    final bool ready = PawPlushLayer.iconsReadyRx.value;
    final extra = _plush.markers(tr: (k) => k.tr);
    if (_plushDbg++ % 20 == 0) {
      debugPrint('[plush607] carte : peluches=${_plush.items.length} posees=${extra.length} '
          'visuels=$ready couche=${_plush.shown.value}');
    }
    if (extra.isEmpty || !ready) return m;
    // Une peluche est posée SUR un parc OSM (même point que l'épingle du
    // lieu) : à moins de 30 px d'une peluche, les lieux / spots / alertes
    // ne sont pas posés (vu au simulateur : la goutte du parc cachait la
    // peluche, puis passait sur « Moi »). Jamais une personne retirée.
    final z = _pinZoom;
    final pts = [for (final p in extra) pawMercatorPx(p.position.latitude, p.position.longitude, z)];
    final kept = <Marker>{};
    for (final mk in m) {
      if (pawLayerDroppable(pawLayerOf(mk.markerId.value))) {
        final at = pawMercatorPx(mk.position.latitude, mk.position.longitude, z);
        if (pts.any((q) => (q - at).distance < 30)) continue;
      }
      kept.add(mk);
    }
    // 607 (BOB : « jamais sous Moi ») — au zoom ville, une peluche à moins
    // de 50 px de « Moi » est DESSINÉE à côté (même point réel, l'image est
    // décalée par son ancre), jamais cachée sous mon rond.
    final me = _userPosition;
    if (me != null) {
      final mePx = pawMercatorPx(me.latitude, me.longitude, z);
      final shifted = <Marker>{};
      for (final e in extra) {
        final at = pawMercatorPx(e.position.latitude, e.position.longitude, z);
        final off = pawPlushOffsetFromMe(at - mePx);
        shifted.add(off == Offset.zero
            ? e
            : e.copyWith(anchorParam: Offset(0.5 - off.dx / 44, 0.5 - off.dy / 44)));
      }
      final shownPx = [
        for (final e in shifted)
          pawMercatorPx(e.position.latitude, e.position.longitude, z) +
              Offset((0.5 - e.anchor.dx) * 44, (0.5 - e.anchor.dy) * 44)
      ];
      kept.removeWhere((mk) {
        if (!pawLayerDroppable(pawLayerOf(mk.markerId.value))) return false;
        final at = pawMercatorPx(mk.position.latitude, mk.position.longitude, z);
        return shownPx.any((q) => (q - at).distance < 34);
      });
      return {...kept, ...shifted};
    }
    return {...kept, ...extra};
  }

  int _plushDbg = 0;
  final RxDouble _mapBearing611 = 0.0.obs; // 611 — orientation de la carte
  DateTime? _plushRefusalAt;

  /// 607 (BOB : « le renard était sous la barre de gauche ») — pastille
  /// « Peluche la plus proche · 350 m » pendant MA Balade : un appui cadre
  /// la carte sur moi ET la peluche.
  Widget _buildNearestPlushPill() {
    return Obx(() {
      final live = _liveMap.broadcasting.value;
      final n = _plush.items.length;
      final ready = PawPlushLayer.iconsReadyRx.value;
      final me = _liveMap.myLivePosition.value ?? _userPosition;
      final double mapBearing = _mapBearing611.value;
      // 611 — peluche du jour déjà attrapée : on le dit (plus d'appât muet).
      if (live && n == 0 && _plush.shown.value && _plush.caughtTodayRx611.value) {
        return Padding(
          padding: EdgeInsets.only(left: 6.w),
          child: const PawPlushDonePill(),
        );
      }
      if (!live || n == 0 || !ready || me == null || !_plush.shown.value) {
        return const SizedBox.shrink();
      }
      final near = _plush.nearest(me);
      if (near == null) return const SizedBox.shrink();
      final d = near.$2;
      final dist = pawDistance657(d / 1000,
          d < 1000 ? '${d.round()} m' : '${(d / 1000).toStringAsFixed(1).replaceAll('.', ',')} km');
      return Padding(
        padding: EdgeInsets.only(left: 6.w),
        child: PawNearestPlushPill(
          type: near.$1.type,
          golden: near.$1.golden,
          label: dist,
          // 611 — « on ne sait pas trop où aller » : flèche vers elle.
          arrowDeg: pawPlushArrowDeg(me, LatLng(near.$1.lat, near.$1.lng), mapBearing: mapBearing),
          // 611 — 2 par jour : « 1/2 attrapée » après la première.
          progress: _plush.caughtTodayCount611.value > 0 && _plush.dailyMax611 > 1
              ? '${_plush.caughtTodayCount611.value}/${_plush.dailyMax611}'
              : null,
          semantics: 'plush607_nearest'.trParams({'dist': dist}),
          onTap: () => unawaited(_frameOnPlush(me, near.$1)),
        ),
      );
    });
  }

  Future<void> _frameOnPlush(LatLng me, PawPlush p) async {
    final ctl = await _activeMapCtl();
    if (ctl == null || !mounted) return;
    // 607 — mesuré au simulateur : newLatLngBounds laissait « Moi » sous la
    // pilule du haut et la peluche sous la patte du menu. On calcule le
    // zoom pour que les deux tiennent dans la zone LIBRE de la carte
    // (≈ 45 % de la hauteur, 60 % de la largeur, entre les barres).
    final size = MediaQuery.sizeOf(context);
    final double availH = size.height * 0.42;
    final double availW = size.width * 0.55;
    final double midLat = (me.latitude + p.lat) / 2;
    final double cosLat = math.cos(midLat * math.pi / 180).abs().clamp(0.01, 1.0);
    final double dyM = (me.latitude - p.lat).abs() * 111320;
    final double dxM = (me.longitude - p.lng).abs() * 111320 * cosLat;
    final double mPerPx = math.max(math.max(dyM / availH, dxM / availW), 0.6);
    final double zoom = (math.log(156543.03 * cosLat / mPerPx) / math.ln2).clamp(3.0, 18.0);
    await ctl.animateCamera(CameraUpdate.newLatLngZoom(
        LatLng(midLat, (me.longitude + p.lng) / 2), zoom));
  }

  /// 607 — nouvelle position GPS pendant MA Balade : recharge les peluches
  /// (300 m / 60 s) et tente la capture d'une peluche à moins de 30 m. Le
  /// serveur juge ; la pastille confirme discrètement.
  Future<void> _onPlushPosition(LatLng pos, {bool force = false}) async {
    if (_plushTrace.length < 40) _plushTrace.add('pos login=$_viewerLoggedIn balade=${_liveMap.broadcasting.value}');
    if (!_viewerLoggedIn || !_liveMap.broadcasting.value) return;
    if (mounted && !PawPlushLayer.iconsReady) {
      unawaited(PawPlushLayer.preloadIcons(context));
    }
    await _plush.refresh(pos, force: force);
    final (res, pts) = await _plush.onPosition(pos,
        accuracy: _liveMap.myLiveAccuracy.value); // 611 — tolérance GPS
    if (!mounted) return;
    if (res == PawPlushCatch.caught) {
      // 613 — une vraie fête (confettis, son, vibration, « +N points ·
      // Chiot attrapé ! »), gardée si l'app est en arrière-plan (john,
      // Alhama 06/10 : capture enregistrée, rien vu).
      PawCatchCelebration.deliver(
          context, _plush.lastWin ?? PawPlushWin(points: pts));
    } else if (res == PawPlushCatch.dailyDone) {
      PawSignal.show(context, PawSignalKind.plush, 'plush607_daily_done'.tr);
    } else if (res == PawPlushCatch.taken) {
      // 611 — avant : la peluche disparaissait sans un mot.
      PawSignal.show(context, PawSignalKind.plush, 'plush611_taken'.tr);
    } else if (res == PawPlushCatch.refused) {
      // 607 (BOB : « 422 puis rien ») — on dit pourquoi, une fois par minute.
      final code = _plush.lastRefusal;
      final t = DateTime.now();
      if (_plushRefusalAt == null || t.difference(_plushRefusalAt!) > const Duration(minutes: 1)) {
        _plushRefusalAt = t;
        final String msg = switch (code) {
          'TOO_FAST' => 'plush607_too_fast'.tr,
          'TOO_FAR' => pawUnitsText657('plush607_too_far'.trParams({'m': '${_plush.lastRefusalMeters ?? 30}'})),
          'WALK_REQUIRED' => 'plush607_walk_required'.tr,
          _ => 'plush607_retry'.tr,
        };
        PawSignal.show(context, PawSignalKind.error, msg, visibleFor: const Duration(seconds: 4));
      }
      // 632 (Daniel, vidéo 2 : « on réessaie tout seul », jamais attrapée) —
      // échec passager : on réessaie VRAIMENT, sans attendre un nouveau point
      // GPS (immobile près de la peluche, le GPS n'en envoie plus).
      if (_plush.lastRefusalRetryable) {
        _plushRetryTimer632?.cancel();
        _plushRetryTimer632 = Timer(kPlushRetryAfter632 + const Duration(milliseconds: 300), () {
          if (!mounted || !_liveMap.broadcasting.value) return;
          final at = _liveMap.myLivePosition.value ?? pos;
          unawaited(_onPlushPosition(at));
        });
      }
    }
  }

  Timer? _plushRetryTimer632;

  /// 607 — PARCOURS DE MESURE (build HPS_PROBE603 seulement) : démarre MA
  /// Balade comme le bouton, journalise les peluches reçues, la capture, puis
  /// arrête la Balade au bout de HPS_BALADE607_S secondes. La position GPS est
  /// pilotée de l'extérieur (`xcrun simctl location`).
  Future<void> _probeBalade607() async {
    await Future<void>.delayed(const Duration(seconds: 4));
    if (!mounted) return;
    pawMap603Log('B607 depart Balade (connecte=$_viewerLoggedIn role=$_role)');
    await _startBroadcastWith(LiveShareDuration.untilStop);
    pawMap603Log('B607 Balade=${_liveMap.broadcasting.value}');
    final secs = pawMap603Int('HPS_BALADE607_S', 60);
    var cible = false;
    for (var i = 0; i < secs; i += 3) {
      await Future<void>.delayed(const Duration(seconds: 3));
      if (!mounted) return;
      final me = _liveMap.myLivePosition.value;
      pawMap603Log('B607 t=$i peluches=${_plush.items.length} '
          'visuels=${PawPlushLayer.iconsReady} dejaJour=${_plush.caughtToday} '
          'moi=${me?.latitude.toStringAsFixed(5)},${me?.longitude.toStringAsFixed(5)} '
          'gain=${_plush.lastWin?.points}');
      if (!cible && _plush.items.isNotEmpty) {
        cible = true;
        // la plus proche de moi
        final me0 = me ?? _currentCenter;
        final list = [..._plush.items]..sort((a, b) =>
            pawPlushMeters(me0.latitude, me0.longitude, a.lat, a.lng)
                .compareTo(pawPlushMeters(me0.latitude, me0.longitude, b.lat, b.lng)));
        final p = list.first;
        pawMap603Log('B607 CIBLE ${p.lat},${p.lng} ${p.type} dore=${p.golden}');
      }
    }
    if (_liveMap.broadcasting.value) _liveMap.stopBroadcasting();
    pawMap603Log('B607 fin Balade=${_liveMap.broadcasting.value} peluches=${_plush.items.length}');
  }

  /// 607 — la mesure de fluidité voit la liste remise à la carte.
  Set<Marker> _probeMarkers(Set<Marker> m) {
    if (kPawMap603Probe) PawProbe607.instance.onMarkers(m);
    if (kDebugMode) PawMapScreen.debugMarkersTap616?.call(m); // 616
    return m;
  }

  Set<Marker> _buildMarkers() {
    if (kPawMap603Probe) PawProbe607.instance.onBuildMarkers();
    final Set<Marker> markers = {};
    if (kDebugMode) PawMapScreen.debugPricedIds622.clear(); // 622
    // 622 — demandes regroupées AVANT les membres (même passe d'écartement).
    var reqGroups622 = _requestGroups622();
    Map<String, Offset>? reqShifts622;
    _anyBoosted = false;
    _anyLive2610 = false; // 623
    _waveWanted640 = 0; // 640
    if (kDebugMode) PawMapScreen.debugBuilds2610++;
    if (kDebugMode) PawMapScreen.debugHidden625 = 0; // 625
    if (kDebugMode) PawMapScreen.debugBubble2610 = const <String>[];
    _meShift612 = Offset.zero; // 612 — recalculé plus bas (membres)
    _liveFan607.clear();
    // ── MOI : ma photo 56 px, anneau à la couleur de mon rôle, « Moi »,
    // couronne si Premium ; mode « amis seulement » = anneau pointillé +
    // œil barré (seul moi le vois : mes amis me voient normalement).
    // 625 — sans GPS (refusé, ColorOS) : « Moi » sur la position du profil.
    final myPos = _userPosition ?? _meFallback625;
    // 631 (PAM, Daniel 31/10 : « ça m'enlève mon point, mon petit rond ») —
    // couper la couche PawFollow (amis en direct) ne retire plus JAMAIS mon
    // rond : « Moi » est toujours visible pour moi, seule la couche des
    // autres s'éteint. Qui me voit se règle avec l'œil (Tous / Amis / Masqué).
    if (myPos != null) {
      try {
        final profile =
            GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile);
        final rawAvatar = profile?['avatar'];
        final myAvatar = rawAvatar is Map
            ? (rawAvatar['url'] ?? '').toString()
            : (rawAvatar ?? '').toString();
        final roleColor = PawMapLegend.roleColor(_role);
        final bool myBoost = ActiveBenefitsRow.profileBoostAccessor.value;
        if (myBoost) _anyBoosted = true;
        markers.add(
          Marker(
            markerId: const MarkerId('me'),
            position: myPos,
            icon: _photoIcon(
              keyPrefix: 'me',
              avatarUrl: myAvatar,
              ring: roleColor,
              // 642 — « Moi » à la taille d'un ami (40 pt ; 56 si coupé).
              size: kPawMeSize642,
              me: true,
              label: 'pawmap_me_label'.tr,
              labelColor: PawMapLegend.darken(roleColor, 0.25),
              crown: _pawSpotController.premiumActive.value,
              crownSize: kPawMeCrown642,
              // v585 (bug 11) — PawBoost : lueur turquoise qui respire + fusée
              // sur MON rond aussi (prime sur la couleur du rôle ; Premium
              // garde sa couronne).
              boosted: myBoost,
              dashedRing: _friendsOnly,
              eyeOff: _friendsOnly,
              fallbackTint: roleColor,
            ),
            anchor: (() {
              _meIconW612 = _lastIconW;
              _meIconH612 = _lastIconH;
              return _meAnchor612 = _photoAnchor(kPawMeSize642, withLabel: true);
            })(),
            zIndexInt: 10,
            consumeTapEvents: true, // v590 — zoom géré par la carte focus
            onTap: _onMeTap,
          ),
        );
      } catch (_) {/* defensive — le halo rôle reste visible */}
    }

    // ── MEMBRES (proches exacts si abonné + couche monde ~1 km) ──
    // v586 (point 7) — un AMI dépend de la pastille « Amis » seulement ; les
    // autres membres de leur pastille de rôle. Couper les lieux ne touche
    // plus jamais aux personnes.
    // v607 (décision 4.4) — bouton rose éteint : aucun membre posé, et la
    // liste / le compteur « autour de toi » se vident (comme le site).
    if (!_showEveryone.value) {
      _aroundMembers = const [];
      if (_membersShown.value != 0) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _membersShown.value = 0;
        });
      }
    }
    if (pawMembersLayerOn(
        everyone: _showEveryone.value,
        roles: _showProviders.value,
        friends: _showFriends.value)) {
      // v587 — seuls les amis qui PARTAGENT en ce moment (direct ou signal
      // perdu < 10 min) ont un rond « direct » ; c'est lui qui prime.
      // v589 — tous les ids de la personne (pas seulement celui du direct).
      final friendLiveIds = _liveMap.friendPositions.values
          .where((p) => p.liveState != FriendLiveState.seen)
          .expand((p) => p.allIds)
          .toSet();
      bool isFriendMember(Map<String, dynamic> p) =>
          p['isFriend'] == true ||
          _friendController.isFriendWithAny(pawMapPersonIds(p));
      // v584 (25/09, point 1) — la couche « proches » (position exacte des
      // membres abonnés, amis en exact) n'était affichée QU'AUX abonnés : un
      // ami pouvait manquer pour un viewer sans abonnement. Le serveur décide
      // déjà de ce qu'il renvoie (règles de visibilité) : on affiche tout.
      // v587 (point 11) — la couche amis se place depuis GET /friends
      // (position de profil floutée ~1 km, absente si « Masqué ») ; elle
      // prime sur les couches proches / monde et ajoute les amis qu'elles
      // n'ont pas (au-delà du plafond, comptes de test).
      final placed = pawMapPlaceFriends(
        nearby: _nearbyProviders.toList(),
        world: _worldMembers.toList(),
        friendPoints: pawMapFriendPoints(_friendController.friends),
      );
      final nearbyIds = <String>{};
      final combined = <Map<String, dynamic>>[...placed.extra];
      for (final p in placed.extra) {
        nearbyIds.addAll(pawMapPersonIds(p));
      }
      final worldIdx = pawMapWorldIndex(placed.world);
      for (final p in placed.nearby) {
        // v585 — tous les ids de la personne : son point « monde » (posé
        // avec l'id d'un AUTRE de ses rôles) ne doit pas la dédoubler.
        nearbyIds.addAll(pawMapPersonIds(p));
        // v604 — tarifs par rôle repris de la couche monde s'ils manquent.
        combined.add(pawMapWithWorldPrices(p, worldIdx));
      }
      // v550 — plafond d'affichage de la couche monde (les plus proches).
      final worldPool = <Map<String, dynamic>>[];
      for (final p in placed.world) {
        final id = (p['id'] ?? '').toString();
        if (id.isEmpty || pawMapPersonIds(p).any(nearbyIds.contains)) continue;
        // v587 (point 2) — un AMI n'est jamais écarté par le plafond
        // d'affichage (les plus proches d'abord) : visible à tous les zooms.
        if (isFriendMember(p)) {
          combined.add(p);
          continue;
        }
        worldPool.add(p);
      }
      // 642 (Daniel, 11/11 : « ceux qui ont PawBoost doivent être visibles,
      // leur pastille, même en dézoomant ») — au plus 24 profils boostés (les
      // plus proches du centre de l'écran, ordre stable) gardent leur
      // pastille à tous les zooms : jamais dans un groupe, jamais écartés par
      // le plafond d'affichage. Les identifiants boostés sont relevés UNE
      // fois par passe (avant : chaque test reparcourait toute la couche).
      final Set<String> boostSolo642;
      if (kPawBoostSolo642) {
        final Set<String> boostedIds642 =
            pawBoostedIds642([_worldMembers, _nearbyProviders]);
        final double cosB = math
            .cos(_currentCenter.latitude * math.pi / 180)
            .abs()
            .clamp(0.05, 1.0);
        final cand = <({String id, double dist2})>[];
        final byId = <String, Map<String, dynamic>>{};
        if (boostedIds642.isNotEmpty) {
          for (final p in [...combined, ...worldPool]) {
            if (!pawIsBoosted642(p, boostedIds642) || isFriendMember(p)) continue;
            final id = (p['id'] ?? p['_id'] ?? '').toString();
            final ll = pawMapMemberLatLng(p);
            if (id.isEmpty || ll == null || byId.containsKey(id)) continue;
            final dLat = ll.latitude - _currentCenter.latitude;
            final dLng = (ll.longitude - _currentCenter.longitude) * cosB;
            byId[id] = p;
            cand.add((id: id, dist2: dLat * dLat + dLng * dLng));
          }
        }
        boostSolo642 = pawBoostSoloPick642(cand);
        if (boostSolo642.isNotEmpty) {
          // sortis du lot soumis au plafond → toujours affichés
          final moved = <Map<String, dynamic>>[];
          worldPool.removeWhere((p) {
            final hit =
                boostSolo642.contains((p['id'] ?? p['_id'] ?? '').toString());
            if (hit) moved.add(p);
            return hit;
          });
          combined.addAll(moved);
        }
      } else {
        boostSolo642 = const <String>{};
      }
      bool isBoostSolo642(Map<String, dynamic> p) =>
          boostSolo642.isNotEmpty &&
          boostSolo642.contains((p['id'] ?? p['_id'] ?? '').toString());
      final int worldCap =
          _pinZoom >= 11 ? 400 : (_pinZoom >= 6 ? 300 : 200);
      if (worldPool.length > worldCap) {
        final cosC =
            math.cos(_currentCenter.latitude * math.pi / 180).abs().clamp(0.05, 1.0);
        double dist2(Map<String, dynamic> p) {
          final loc = p['location'] is Map ? p['location'] as Map : null;
          final c = loc != null && loc['coordinates'] is List
              ? loc['coordinates'] as List
              : null;
          if (c == null || c.length < 2) return double.maxFinite;
          final dLat = (c[1] as num).toDouble() - _currentCenter.latitude;
          final dLng =
              ((c[0] as num).toDouble() - _currentCenter.longitude) * cosC;
          return dLat * dLat + dLng * dLng;
        }

        worldPool.sort((a, b) => dist2(a).compareTo(dist2(b)));
        combined.addAll(worldPool.take(worldCap));
      } else {
        combined.addAll(worldPool);
      }
      LatLng? posOfMember(Map<String, dynamic> p) {
        final loc = p['location'] is Map ? p['location'] as Map : null;
        final c = loc != null && loc['coordinates'] is List
            ? loc['coordinates'] as List
            : null;
        if (c == null || c.length < 2) return null;
        return LatLng((c[1] as num).toDouble(), (c[0] as num).toDouble());
      }

      bool roleOk(Map<String, dynamic> p) {
        if (!_showProviders.value) return false;
        final r = (p['_role'] ?? p['role'] ?? '').toString().toLowerCase();
        if (r.isEmpty || _memberRoles.contains(r)) return true;
        // Une personne à plusieurs rôles : visible si UN de ses rôles l'est.
        final roles = p['roles'];
        if (roles is List) {
          for (final e in roles) {
            final rr = (e is Map ? e['role'] : e)?.toString().toLowerCase();
            if (rr != null && _memberRoles.contains(rr)) return true;
          }
        }
        return false;
      }

      bool familyOk(Map<String, dynamic> p) {
        final friend = p['isFriend'] == true ||
            _friendController.isFriendWithAny(pawMapPersonIds(p));
        return friend ? _showFriends.value : roleOk(p);
      }

      // Idée 4 — filtre « Disponible aujourd'hui » (drapeau serveur).
      // v590 — Daniel : « ma mère ne voit aucun utilisateur ni ami ». Le
      // filtre « Disponible aujourd'hui » cachait TOUT le monde sans
      // disponibilité du jour, amis et propriétaires compris. Il ne vise
      // désormais que les gardiens et promeneurs qui ne sont pas des amis.
      bool availableOk(Map<String, dynamic> p) {
        if (!_availableTodayOnly.value || p['availableToday'] == true) return true;
        if (isFriendMember(p)) return true;
        final r = (p['_role'] ?? p['role'] ?? '').toString().toLowerCase();
        return r != 'sitter' && r != 'walker';
      }

      // 609 — « Vérifiés seulement » : même portée que « Disponible
      // aujourd'hui » (gardiens et promeneurs non amis ; amis et
      // propriétaires restent visibles).
      bool verifiedOk(Map<String, dynamic> p) => pawVerifiedFilterKeeps(
            p,
            on: _verifiedOnly.value,
            friend: isFriendMember(p),
          );

      // 623 — un groupe ÉCLATÉ : ses profils sortent du regroupement (ils
      // sont posés autour de son centre, plus bas).
      final Set<String> spiderIds2610 = <String>{
        for (final m in _spider2610?.members ?? const <Map<String, dynamic>>[])
          (m['id'] ?? m['_id'] ?? '').toString(),
      };
      final placeable = combined
          .where((p) =>
              posOfMember(p) != null && familyOk(p) && availableOk(p) && verifiedOk(p) &&
              !spiderIds2610.contains((p['id'] ?? p['_id'] ?? '').toString()))
          .toList();
      // Compteur « N membres autour de toi » (< 50 km de l'utilisateur).
      const double aroundKm = 50.0;
      final ref = _userPosition ?? _currentCenter;
      final cosRef =
          math.cos(ref.latitude * math.pi / 180).abs().clamp(0.05, 1.0);
      bool within(Map<String, dynamic> p) {
        final pos = posOfMember(p);
        if (pos == null) return false;
        final dLat = (pos.latitude - ref.latitude) * 111.32;
        final dLng = (pos.longitude - ref.longitude) * 111.32 * cosRef;
        return dLat * dLat + dLng * dLng <= aroundKm * aroundKm;
      }

      final countedIds = <String>{};
      var around = 0;
      final aroundList = <Map<String, dynamic>>[];
      for (final p in [..._nearbyProviders, ..._worldMembers]) {
        if (!roleOk(p) || !availableOk(p) || !within(p)) continue;
        final id = (p['id'] ?? p['_id'] ?? '').toString();
        if (id.isNotEmpty && !countedIds.add(id)) continue;
        around += 1;
        aroundList.add(p);
      }
      if (_membersShown.value != around) {
        final n = around;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _membersShown.value = n;
        });
      }
      _aroundMembers = aroundList;

      // v587 (point 2) — Daniel : « mes amis sont difficiles à trouver, il
      // faut surzoomer ». Un ami était absorbé dans un groupe « 12 » avec des
      // inconnus. Les amis ne sont plus JAMAIS regroupés : chacun garde son
      // rond photo + anneau rose, à tous les zooms, au-dessus des autres.
      // 642 (Daniel, 11/11 : « ceux qui ont PawBoost doivent être visibles,
      // leur pastille, même en dézoomant ») — un profil boosté non plus : il
      // garde sa pastille à tous les zooms (coupe-circuit kPawBoostSolo642).
      final groups0 = pawGroupKeepingFriends<Map<String, dynamic>>(
        placeable,
        (p) => isFriendMember(p) || isBoostSolo642(p),
        // 607 (PAM, captures de Daniel du 01/10) — les cases de 44 px
        // laissaient se chevaucher deux pastilles voisines (« 35 » sur « 5 »
        // sur « 4 ») : tout groupe à moins de 50 px d'un autre fusionne.
        // 625 (parité site, LEO c0fe532c) — fusion des groupes dont les
        // positions AFFICHÉES (membre le plus central) sont à < 56 pt, en
        // recommençant : on fusionne au lieu d'écarter.
        // 626 (bug de Daniel du 27/10) — regroupement HIÉRARCHIQUE et STABLE
        // (pawmap_cluster626) : niveau = partie entière du zoom, ordre fixe,
        // ancre = membre le plus central, ≥ 56 pt entre deux groupes.
        (others) => _clusters626<Map<String, dynamic>>(
          'members',
          others,
          (p) => (p['id'] ?? p['_id'] ?? '').toString(),
          (p) => posOfMember(p)!,
          // 639 — pastille 32 pt (rond 50 avant) : seuil réduit en proportion.
          radiusAt: kPawPins639 ? (_) => kPawMemberMergePx639 : null,
        ),
      );
      final showPrice = _pinZoom >= _priceZoom;
      // 622 (PAM, captures de Daniel du 25/10) — boîte VISIBLE d'un groupe
      // (rond 52 px ; personne seule : rond + couronne / halo + prénom +
      // bulle de prix ; ami : rond rose), partagée par la simulation et la
      // passe d'écartement.
      Rect boxForGroup622(List<Map<String, dynamic>> g, {bool compact = false}) {
        // 623 — boîtes de la maquette : groupe 48 (+ contour 3,5), rond 50
        // (+ couronne, + pastilles de rôles), sans prix par défaut.
        if (kPawPins639) {
          // 639 — groupe et pastille : 32 pt (+ filet) ; avec halo : 43 pt.
          if (g.length > 1) return pawPinBox639();
          final bool fr639 = isFriendMember(g.first);
          if (!fr639 || kPawFriendPin639) {
            return pawPinBox639(halo: fr639 || _hasHalo639(g.first));
          }
        }
        if (g.length > 1) return pawPinBox(27.5);
        if (!isFriendMember(g.first)) {
          return pawRingBox2610(
              multi: pawMapPersonRoles(g.first).length > 1,
              premium: g.first['isPremium'] == true && _showPremiumLayer.value);
        }
        if (g.length > 1) {
          final cp = compact ? null : _clusterPrice622(g);
          return pawPinBox(PawMapLegend.memberClusterHeight / 2 + 1,
              labelW: cp == null ? 0 : PawMapPinPainter.clusterPriceW622(cp.text),
              labelH: PawMapPinPainter.clusterPriceH622,
              labelGap: 1);
        }
        final p = g.first;
        if (isFriendMember(p)) return pawPinBox(kPawFriendBoxR640);
        final name = (p['name'] ?? '').toString();
        final bool crown622 = p['isPremium'] == true && _showPremiumLayer.value;
        final bool boost622 = p['isBoosted'] == true ||
            pawMapPersonIds(p).any(_personBoosted);
        final double extra622 = boost622 ? 7 : (crown622 ? 6 : 0);
        final first = pawMapShortName(name);
        final double lw = showPrice && first.isNotEmpty
            ? PawMapPinPainter.nameTagWidth(first)
            : 0;
        double bw = 0;
        if (!compact && (showPrice || _pinZoom >= _cityPriceZoom)) {
          final b = pawMapPersonPriceBubble(
            pawMapExpandRoles(p),
            shows: (r) => pawMapShowsPriceBubble(_role, r),
            shownRoles: _memberRoles.toSet(),
            format: _payFmtOf655(p),
            unitSuffix: _priceUnitSuffix,
          );
          if (b != null) bw = PawMapPinPainter.priceBubbleWidth(b.text) + 4;
        }
        return pawPinBox(PawMapLegend.memberSize / 2 + 1 + extra622,
            labelW: lw, bubbleW: bw);
      }
      // 622 — tant que deux bulles visibles se toucheraient (zone dense :
      // Benelux, Paris + demandes), on les FUSIONNE en un groupe et on
      // recommence ; Moi, les amis en direct et les demandes sont des
      // obstacles. Avant : la bulle restait posée sur sa voisine.
      // 622 — UNE simulation pour les membres ET les demandes : tant que deux
      // bulles visibles se toucheraient (zone dense : Benelux, Paris +
      // demandes) ou qu'une bulle ne tiendrait pas à l'écran, elle se FOND
      // avec sa voisine de même nature (le chiffre augmente). Moi, les amis
      // en direct et les deux barres sont des obstacles ; un ami ne bouge ni
      // ne se fond. Les décalages posés sont ceux de la simulation.
      final List<List<Map<String, dynamic>>> groups;
      final List<Offset> memberShift622;
      {
        final Offset cam622 = pawMercatorPx(
            _currentCenter.latitude, _currentCenter.longitude, _zoomLevel);
        Offset px622(LatLng p) => pawScreenDelta(
            pawMercatorPx(p.latitude, p.longitude, _zoomLevel) - cam622,
            bearingDeg: _camBearing612,
            tiltDeg: _camTilt612);
        final bool reqMine = reqGroups622.isNotEmpty && reqGroups622.first.mine;
        bool isReq(List<Object> g) => g.first is NearbyRequestPost;
        bool isFriendGroup(List<Object> g) =>
            !isReq(g) && g.length == 1 && isFriendMember(g.first as Map<String, dynamic>);
        final placement = pawPlace622<Object>(
          <List<Object>>[
            for (final g in groups0) <Object>[...g],
            for (final g in reqGroups622) <Object>[...g.reqs],
          ],
          (o) => o is NearbyRequestPost
              ? px622(LatLng(o.lat, o.lng))
              : px622(posOfMember(o as Map<String, dynamic>)!),
          boxOf: (g) => isReq(g)
              ? _reqGroupOf622(g.cast<NearbyRequestPost>(), mine: reqMine).box
              : boxForGroup622(g.cast<Map<String, dynamic>>()),
          // 622 (règle du site) — sans place : la bulle replie son prix
          // avant de se fondre dans un groupe.
          compactBoxOf: (g) => isReq(g)
              ? _reqGroupOf622(g.cast<NearbyRequestPost>(), mine: reqMine, compact: true).box
              : boxForGroup622(g.cast<Map<String, dynamic>>(), compact: true),
          fixed: <PawPlacedBox>[
            if (myPos != null)
              PawPlacedBox(px622(myPos), pawPinBox(kPawMeBoxR642)),
            for (final fp in _liveMap.friendPositions.values)
              if (fp.liveState != FriendLiveState.seen)
                PawPlacedBox(px622(LatLng(fp.latitude, fp.longitude)),
                    pawPinBox(kPawFriendBoxR640)),
            // 623 — l'éclatement occupe son cercle : rien ne s'y pose.
            if (_spider2610 != null)
              PawPlacedBox(px622(_spider2610!.hub),
                  pawPinBox(pawSpiderRadius2610(_spider2610!.members.length))),
            ..._railObstacles622(),
          ],
          movable: (g) => !isFriendGroup(g),
          // 626 — les groupes de membres viennent de l'index stable : la
          // passe ne les fond plus (seules les demandes se fondent entre elles).
          canMerge: (a, b) => isReq(a) && isReq(b),
          bounds: _viewBounds622(),
          screen: _screenRect622(),
          // 625 — ronds de personnes et groupes : ≤ 12 pt, sinon masqués ;
          // seules les demandes s'écartent plus loin.
          anchored: (g) => !isReq(g),
          // 626 — un rond ou un groupe de membres n'est jamais masqué.
          keepAnchored: true,
        );
        final mg = <List<Map<String, dynamic>>>[];
        final ms = <Offset>[];
        final rg = <_ReqGroup622>[];
        _compact622.clear();
        for (var i = 0; i < placement.groups.length; i++) {
          final g = placement.groups[i];
          // 625 — sans place à ≤ 12 pt de sa position : non dessiné.
          if (placement.isHidden(i)) {
            if (kDebugMode && !isReq(g)) PawMapScreen.debugHidden625++;
            continue;
          }
          if (isReq(g)) {
            rg.add(_reqGroupOf622(g.cast<NearbyRequestPost>(),
                mine: reqMine,
                shift: placement.shifts[i],
                compact: placement.isCompact(i)));
          } else {
            final mgi = g.cast<Map<String, dynamic>>();
            mg.add(mgi);
            ms.add(placement.shifts[i]);
            if (placement.isCompact(i)) {
              _compact622.add(mgi.length > 1
                  ? 'mcluster_${pawClusterKey616(mgi.map((m) => (m['id'] ?? m['_id'] ?? '').toString()))}'
                  : 'nearby_${mgi.first['id'] ?? mgi.first['_id'] ?? ''}');
            }
          }
        }
        if (kDebugMode) {
          PawMapScreen.debugLayout622.clear();
          PawMapScreen.debugGap625.clear();
          for (var i = 0; i < placement.groups.length; i++) {
            final g = placement.groups[i];
            if (placement.isHidden(i)) continue; // 625
            // 625 — posé sur son membre le plus central (médoïde).
            final c = pawAnchorPx625<Object>(
                    g,
                    (o) => o is NearbyRequestPost
                        ? px622(LatLng(o.lat, o.lng))
                        : px622(posOfMember(o as Map<String, dynamic>)!)) +
                placement.shifts[i];
            final String id = isReq(g)
                ? _reqGroupOf622(g.cast<NearbyRequestPost>(), mine: reqMine).key
                : (g.length > 1
                    ? 'mcluster_${pawClusterKey616(g.map((m) => ((m as Map)['id'] ?? m['_id'] ?? '').toString()))}'
                    : 'nearby_${((g.first as Map)['id'] ?? (g.first as Map)['_id'] ?? '')}');
            final b = isReq(g)
                ? _reqGroupOf622(g.cast<NearbyRequestPost>(),
                        mine: reqMine, compact: placement.isCompact(i))
                    .box
                : boxForGroup622(g.cast<Map<String, dynamic>>(),
                    compact: placement.isCompact(i));
            PawMapScreen.debugLayout622[id] = b.shift(c);
            // 625 — écart affiché / réel (pt) : glissement de la passe.
            if (!isReq(g)) PawMapScreen.debugGap625[id] = placement.shifts[i].distance;
          }
        }
        groups = mg;
        memberShift622 = ms;
        reqGroups622 = rg;
        reqShifts622 = <String, Offset>{for (final g in rg) g.key: g.shift};
      }
      // 607 — ce qui est posé à l'écran (px), pour que les pastilles s'écartent
      // de Moi / des amis et que les étiquettes « Vu il y a » ne se posent sur
      // rien. Rayons = ronds dessinés (+ anneau).
      // 612 — pixels d'ÉCRAN réels : carte tournée (cap de marche) et
      // penchée (vue rue). Avant : Mercator à plat → en Balade, deux photos
      // « séparées » se recouvraient encore à l'écran (captures 4, 6, 9).
      final Offset camPx = pawMercatorPx(
          _currentCenter.latitude, _currentCenter.longitude, _zoomLevel);
      Offset pxOf(LatLng p) => pawScreenDelta(
          pawMercatorPx(p.latitude, p.longitude, _zoomLevel) - camPx,
          bearingDeg: _camBearing612,
          tiltDeg: _camTilt612);
      final List<Offset> fixedPx = <Offset>[]; // Moi + amis (jamais regroupés)
      final List<double> fixedR = <double>[]; // 607 — leurs rayons dessinés
      final List<Rect> meRects = <Rect>[];
      if (myPos != null) {
        final c = pxOf(myPos);
        fixedPx.add(c);
        // 607 — + 6 : l'étiquette « Moi » dépasse sous la photo.
        fixedR.add(kPawMeBoxR642 + 6);
        meRects
          ..add(pawCircleRect(c, kPawMeBoxR642))
          ..add(pawLabelRect(c, kPawMeLabelR642,
              PawMapPinPainter.photoLabelWidth('pawmap_me_label'.tr) - 8,
              PawLabelSide.below,
              height: 16.3));
      }
      for (final fp in _liveMap.friendPositions.values) {
        if (fp.liveState == FriendLiveState.seen) continue;
        fixedPx.add(pxOf(LatLng(fp.latitude, fp.longitude)));
        fixedR.add(kPawFriendBoxR640);
      }
      final List<Offset> groupPx = <Offset>[];
      final List<double> groupR = <double>[];
      final List<bool> groupIsFriend = <bool>[];
      for (final g in groups) {
        // 625 — groupe posé sur son membre le plus central, jamais la moyenne.
        final c = pxOf(_anchor625<Map<String, dynamic>>(g, (p) => posOfMember(p)!));
        final bool fr = g.length == 1 && isFriendMember(g.first);
        // 639 — pastille v2 : 17 pt de rayon, 22 pt avec un halo.
        final bool v2r = kPawPins639 && (!fr || kPawFriendPin639);
        final double r639 =
            g.length == 1 && (fr || _hasHalo639(g.first)) ? kPawPinHaloR639 + 0.5 : 17;
        if (fr) {
          fixedPx.add(c);
          fixedR.add(v2r ? r639 : kPawFriendBoxR640);
        }
        groupPx.add(c);
        groupIsFriend.add(fr);
        groupR.add(v2r
            ? r639
            : (g.length > 1
                ? 24.5
                : (fr
                    ? kPawFriendBoxR640 - 0.5
                    // 607 — au zoom rue le prénom pend sous le rond : on le compte.
                    : PawMapLegend.memberSize / 2 + 1 + (showPrice ? 10 : 0))));
      }
      // 607 (02/10, retours LEO) — placement par BOÎTES RÉELLES
      // (pawmap_overlap607.dart) : rond + prénom mesuré + bulle de prix.
      //   A. les AMIS trop près de « Moi » sont décalés en éventail (un trait
      //      relie leur vraie position) — avant ils restaient cachés dessous ;
      //   B. pastilles et membres seuls (position floutée ~1 km) quittent
      //      « Moi », les amis et les ronds déjà posés.
      // Les ronds sont DÉPLACÉS (position), leur image ne change pas.
      final Offset? meAt = (myPos != null) ? pxOf(myPos) : null;
      final Rect meBox = pawPinBox(kPawMeBoxR642,
          labelW: PawMapPinPainter.photoLabelWidth('pawmap_me_label'.tr) - 8,
          labelH: 16.3,
          labelGap: 3);
      // 613 (captures 4-5 : la couronne de « Cam » touchait l'étiquette
      // « john ») — la boîte d'un ami comptait le rond SEUL, alors qu'au zoom
      // rue son étiquette est dessinée dessous : « Moi » se posait dessus.
      final bool friendLabels613 = _pinZoom >= _priceZoom;
      final Rect friendBox = pawFriendBox613(
        kPawFriendBoxR640,
        labelW: friendLabels613
            ? _liveMap.friendPositions.values
                .map((p) => PawMapPinPainter.photoLabelWidth(pawMapShortName(p.name)) - 8)
                .fold<double>(0, math.max)
            : 0,
      );
      final liveFriends = [
        for (final fp in _liveMap.friendPositions.values)
          if (fp.liveState != FriendLiveState.seen) fp
      ];
      // 612 (Daniel, captures 11-12) — la personne SUIVIE n'est JAMAIS
      // décalée : sa photo est sur sa vraie position, au bout de son tracé.
      // Ce sont les AUTRES photos qui s'écartent (et « Moi » s'il la couvre).
      final followedIdx = <int>[
        for (var k = 0; k < liveFriends.length; k++)
          if (_followedByMe(liveFriends[k])) k
      ];
      final friendIdx = <int>[
        for (var i = 0; i < groups.length; i++)
          if (groupIsFriend[i]) i
      ];
      final fanAt = <Offset>[
        for (final fp in liveFriends) pxOf(LatLng(fp.latitude, fp.longitude)),
        for (final i in friendIdx) groupPx[i],
      ];
      final fan = pawFan612(
        meAt: meAt,
        meBox: meBox,
        friendsAt: fanAt,
        friendBox: friendBox,
        followed: followedIdx.toSet(),
        // 625 — Moi et les amis : ≤ 12 pt de leur vraie position.
        maxShift: kPawAnchorMaxShift625,
        strict: true,
      );
      _meShift612 = fan.me;
      final fanShift = fan.friends;
      _liveFan607.clear();
      for (var k = 0; k < liveFriends.length; k++) {
        if (fanShift[k] != Offset.zero) _liveFan607[liveFriends[k].userId] = fanShift[k];
      }
      final List<Offset> groupShift = List<Offset>.filled(groups.length, Offset.zero);
      for (var k = 0; k < friendIdx.length; k++) {
        groupShift[friendIdx[k]] = fanShift[liveFriends.length + k];
      }
      final movable = [for (var i = 0; i < groups.length; i++) !groupIsFriend[i]];
      // 642 — un boosté ne se pose jamais SUR le rond d'un groupe ni sur une
      // autre pastille (à petit zoom il tombait sur le groupe de sa ville et
      // cachait son compteur) : décalé à côté, en px d'écran — même calcul
      // que le site (pawmap_boost642.dart). Obstacles : groupes, pastilles,
      // amis (profil et direct) et « Moi », à leur place affichée.
      final Map<int, Offset> boostShift642 = <int, Offset>{};
      if (boostSolo642.isNotEmpty) {
        final List<int> bIdx = <int>[
          for (var i = 0; i < groups.length; i++)
            if (groups[i].length == 1 &&
                !groupIsFriend[i] &&
                isBoostSolo642(groups[i].first))
              i
        ];
        if (bIdx.isNotEmpty) {
          final Set<int> bSet = bIdx.toSet();
          final off = pawBoostOffsets642(
            <PawBoosted642>[
              for (final i in bIdx)
                (
                  id: (groups[i].first['id'] ?? groups[i].first['_id'] ?? '')
                      .toString(),
                  // depuis sa VRAIE position : 60 pt au plus, tout compris
                  px: groupPx[i],
                ),
            ],
            <Offset>[
              for (var i = 0; i < groups.length; i++)
                if (!bSet.contains(i))
                  groupPx[i] +
                      (groupIsFriend[i] ? groupShift[i] : memberShift622[i]),
              for (var k = 0; k < liveFriends.length; k++)
                fanAt[k] + fanShift[k],
              if (meAt != null) meAt + fan.me,
            ],
            // jamais hors de la zone visible (bords, en-tête, menu) ni sur
            // le rail ou la capsule : sinon place suivante, ou vraie position
            allowed: pawBoostAllowed642(
                _viewBounds622(), _railObstacles622().map((o) => o.box.shift(o.at)).toList()),
          );
          for (final i in bIdx) {
            final o = off[(groups[i].first['id'] ?? groups[i].first['_id'] ?? '')
                .toString()];
            if (o != null) boostShift642[i] = o;
          }
          if (kDebugMode) {
            PawMapScreen.debugBoostShift642
              ..clear()
              ..addAll(<String, Offset>{
                for (final i in bIdx)
                  (groups[i].first['id'] ?? groups[i].first['_id'] ?? '')
                      .toString(): boostShift642[i] ?? memberShift622[i],
              });
          }
        } else if (kDebugMode) {
          PawMapScreen.debugBoostShift642.clear();
        }
      } else if (kDebugMode) {
        PawMapScreen.debugBoostShift642.clear();
      }
      // 622 — décalages de la simulation commune (membres + demandes).
      for (var i = 0; i < groups.length; i++) {
        if (movable[i]) groupShift[i] = boostShift642[i] ?? memberShift622[i];
        if (groupShift[i] != Offset.zero) groupPx[i] = groupPx[i] + groupShift[i];
      }
      // 612 — plus AUCUN trait rose « vraie position → rond décalé »
      // (Daniel : « moche, ça sert à quoi ») : le décalage est court et
      // un appui sur la photo recentre sur la vraie position.
      final List<Rect> placedLabels = <Rect>[];
      List<Rect> obstaclesBut(int self) => <Rect>[
            ...meRects,
            for (var j = 0; j < groupPx.length; j++)
              if (j != self) pawCircleRect(groupPx[j], groupR[j]),
            ...placedLabels,
          ];
      var groupIdx = -1;
      for (final group in groups) {
        groupIdx++;
        if (group.length > 1) {
          // 625 — vraie position (membre le plus central), jamais en mer.
          final target = _anchor625<Map<String, dynamic>>(
              group, (p) => posOfMember(p)!);
          final Offset sh = groupShift[groupIdx];
          final roleCounts = <String, int>{'owner': 0, 'sitter': 0, 'walker': 0};
          for (final m in group) {
            final rr = (m['_role'] ?? '').toString().toLowerCase();
            if (roleCounts.containsKey(rr)) roleCounts[rr] = roleCounts[rr]! + 1;
          }
          final String ck622 = 'mcluster_${pawClusterKey616(
              group.map((m) => (m['id'] ?? m['_id'] ?? '').toString()))}';
          // 623 (maquette 26/10) — rond 48, anneau segmenté, « dès X »
          // MASQUÉ par défaut (visible quand le groupe est ouvert).
          final sz2610 = kPawPins639 ? pawClusterBitmap639() : pawClusterBitmap2610();
          if (kDebugMode) PawMapScreen.debugCluster2610[ck622] = group.length;
          markers.add(
            Marker(
              // 616 — id STABLE (plus petit id du groupe) : à chaque
              // recalcul, Google Maps met le rond à jour en place au lieu de
              // le détruire et d'en recréer un (ronds qui « se dédoublent »).
              markerId: MarkerId(ck622),
              // 612 — décalé par l'ANCRE (px) : rien ne saute pendant un zoom.
              position: target,
              icon: _cluster2610Icon(group.length, roleCounts),
              anchor: pawShiftedAnchor612(
                  kPawPins639 ? pawClusterAnchor639() : pawClusterAnchor2610(), sh,
                  width: sz2610.width, height: sz2610.height),
              alpha: _focusTapId != null ? 0.85 : 1,
              zIndexInt: 7,
              consumeTapEvents: true,
              // 623 — toucher = zoom +1,5 et éclatement (≤ 45 profils, 3 cercles ;
              // au-delà, zoom qui sépare le groupe comme avant).
              // 626 — plus d'anneau à espacement fixe : la carte zoome sur
              // l'emprise réelle du groupe, qui se divise en ses membres.
              onTap: () => _tapCluster626(
                'members',
                [for (final m in group) if (pawMapMemberLatLng(m) != null) pawMapMemberLatLng(m)!],
                [for (final m in group) (m['id'] ?? m['_id'] ?? '').toString()],
                members: group,
              ),
            ),
          );
          continue;
        }
        final p = group.first;
        // v585 — une personne à plusieurs rôles (propriétaire + gardien…).
        final List<Map<String, dynamic>> personRoles = pawMapExpandRoles(p);
        final pos = posOfMember(p)!;
        final id = (p['id'] ?? p['_id'] ?? '').toString();
        if (id.isEmpty) continue;
        // Un membre qui est aussi un ami EN DIRECT garde son marqueur live.
        // v587 — comparé sur TOUS les ids de la personne : le direct est
        // rangé sous l'id de l'amitié (souvent un AUTRE de ses rôles), et le
        // rond de profil (position floutée ~1 km) restait affiché à côté du
        // rond direct — deux ronds pour la même personne, dont un « dans
        // l'eau ». Le direct prime et remplace l'autre.
        if (pawMapPersonIds(p)
            .any((x) => friendLiveIds.contains(x.trim().toLowerCase()))) {
          continue;
        }
        final role = (p['_role'] ?? '').toString().toLowerCase();
        final name = (p['name'] ?? '').toString();
        final bool premium = p['isPremium'] == true;
        // v597 — Daniel (27/09) : « son PawBoost a disparu ». Le boost est
        // porté par UN rôle (son promeneur) : le point retenu pour la personne
        // peut être un autre rôle, sans `isBoosted`. On regarde TOUS ses ids.
        final bool boosted = p['isBoosted'] == true ||
            pawMapPersonIds(p).any(_personBoosted);
        // 616 (PAM) — la présence reçue en direct (`presence:update`, tous
        // les ids de rôle de la personne) prime sur le champ chargé : le point
        // vert / orange change sans relancer l'app.
        final bool online = _presenceOf616(pawMapPersonIds(p)) ??
            (p['isOnline'] != false && p['online'] != false);
        final bool selected = _selectedNearbyId == id;
        final bool approx = p['approx'] == true;
        final double approxKm = (p['approxKm'] as num?)?.toDouble() ?? 1.0;
        final bool verified = pawIdentityVerified(p);
        final avatar = (p['avatar'] ?? '').toString();
        // Un AMI (liste d'amis) : sa photo + anneau rose, à tous les zooms.
        // v584 (25/09) — le serveur le dit (`isFriend`, tous rôles d'une même
        // personne), l'ancienne comparaison d'ids reste en secours.
        final bool isFriend = p['isFriend'] == true ||
            _friendController.isFriendWithAny(pawMapPersonIds(p));
        // 639 — pastille v2 : le halo PawBoost est FIXE (plus de battement).
        final bool v2 = kPawPins639 && (!isFriend || kPawFriendPin639);
        // 640 — ami en photo : halo PawBoost FIXE lui aussi (mesuré : sa
        // respiration renvoyait 1,7 image/s au moteur de la carte).
        if (boosted && !v2 && !(isFriend && kPawFriendBoostFixed640)) {
          _anyBoosted = true;
        }
        // v590 — handoff §1 : prix de l'autre côté du marché seulement.
        // v594 — gardien + promeneur : UNE bulle duo bleu/vert (Daniel 26/09).
        // 607 (PAM) — captures de Daniel à Dallas, zoom ville : aucune bulle
        // (seuil 13). Une épingle SEULE à l'écran porte maintenant sa bulle
        // dès le zoom ville (≥ [_cityPriceZoom]) si la place est libre
        // au-dessus d'elle ; le prénom reste réservé au zoom rue.
        // 623 (maquette 26/10) — AUCUN prix sur la carte par défaut : la
        // bulle n'apparaît qu'au toucher (marqueur `bub2610` ci-dessous).
        const ({String text, String role})? priceBub = null;
        final String priceLabel = priceBub == null
            ? ''
            : priceBub.text.replaceAll('|', ' · ');
        final String priceRole = priceBub?.role ?? role;
        // v594 — anneaux des rôles dans l'ordre fixe orange → bleu → vert.
        final List<Color> roleRings = [
          for (final r in pawMapPersonRoles(p)) PawMapLegend.roleColor(r)
        ];
        // v584 (25/09) — au zoom rue : « Prénom · 25 € » sous le rond.
        final String firstName = pawMapShortName(name);
        // v589 — rond touché une fois (zoom) : « Prénom · Voir le profil › »,
        // la mini bulle invite au 2e toucher.
        final bool focused = _focusTapId != null &&
            pawMapPersonIds(p).contains(_focusTapId);
        // v590 — la carte focus remplace l'étiquette « · Voir le profil ›»
        // qui débordait au zoom : le rond touché garde juste son prénom.
        final String streetLabel = focused
            ? (firstName.isEmpty ? name : firstName)
            : (!showPrice
                ? ''
                : (priceLabel.isEmpty ? firstName : '$firstName · $priceLabel'));
        // v590 — rond AVEC photo : le prix part dans la bulle colorée
        // au-dessus, l'étiquette ne garde que le prénom.
        final String? bubble = priceBub?.text;
        final String photoLabel = focused || !showPrice
            ? streetLabel
            : (firstName.isEmpty ? name : firstName);
        // 618 — pin du classement (podium / 1er Chef de meute) : le
        // meilleur porté par l'un des rôles de la personne.
        final int pin618 = PawPins618.bestOf([
              p['pins'],
              for (final e in personRoles) e['pins'],
            ])?.mapCode ??
            0;
        final BitmapDescriptor icon;
        final Offset anchor;
        if (isFriend && v2) {
          // 639 — un AMI (hors « en direct ») : pastille v2 + halo Ami + cœur.
          // Son étiquette (« Vu il y a 5 j » / prénom) garde les règles 607 :
          // dessous si la place est libre, sinon dessus, sinon nulle part.
          final String rawFriendLabel =
              photoLabel.isNotEmpty ? photoLabel : _friendSeenCaption(p);
          final bool multi639 = pawMapPersonRoles(p).length > 1;
          var side = PawLabelSide.none;
          if (rawFriendLabel.isNotEmpty) {
            final double lw =
                math.min(160.0, PawMapPinPainter.photoLabelWidth(rawFriendLabel) - 6);
            side = pawPickLabelSide(
              center: groupPx[groupIdx],
              radius: pawPinCaptionR639(multi639),
              width: lw,
              obstacles: obstaclesBut(groupIdx),
              allowAbove: !focused, // la bulle de prix prend la place du dessus
            );
            if (side != PawLabelSide.none) {
              placedLabels.add(pawLabelRect(
                  groupPx[groupIdx],
                  pawPinCaptionR639(multi639, above: side == PawLabelSide.above),
                  lw,
                  side));
            }
          }
          final spec = _spec639(p,
              boosted: boosted,
              isFriend: true,
              focused: focused,
              caption: side == PawLabelSide.none ? '' : rawFriendLabel,
              captionAbove: side == PawLabelSide.above);
          if (kDebugMode) {
            PawMapScreen.debugRoles2610['nearby_$id'] = pawMapPersonRoles(p);
          }
          icon = _pin639Icon(spec, slot: 'nearby_$id');
          anchor = pawPinAnchor639(spec);
        } else if (isFriend) {
          // v592 — Daniel : « comme le web, la petite bulle Vu il y a 5 j ».
          // Hors zoom rue, un ami porte sa dernière activité sous son rond.
          // v594 — « Vu il y a 1 j » chevauchait « Moi » quand l'ami est
          // juste à côté de moi : sous 70 px de mon rond, pas de légende.
          // v598 (28/09) — Daniel : la garder LISIBLE. Tout près de moi,
          // l'étiquette passe AU-DESSUS du rond quand l'ami est à ma
          // hauteur ou plus haut (elle ne touche ni mon rond ni « Moi ») ;
          // plus bas que moi, elle reste dessous (déjà à l'écart de « Moi »).
          // 607 (PAM, captures du 01/10) — « Vu il y a 23 h » se posait sur
          // « Moi » et sur les pastilles voisines. L'étiquette va DESSOUS si
          // la place est libre, sinon DESSUS (sans bulle de prix), sinon
          // nulle part : jamais sur un autre rond, une pastille, « Moi » ni
          // une autre étiquette (pawPickLabelSide, pixels d'écran réels).
          final String rawFriendLabel =
              photoLabel.isNotEmpty ? photoLabel : _friendSeenCaption(p);
          var side = PawLabelSide.none;
          if (rawFriendLabel.isNotEmpty) {
            final double lw = PawMapPinPainter.photoLabelWidth(rawFriendLabel) - 8;
            side = pawPickLabelSide(
              center: groupPx[groupIdx],
              radius: kPawFriendLabelR640,
              width: lw,
              obstacles: obstaclesBut(groupIdx),
              allowAbove: bubble == null,
            );
            if (side != PawLabelSide.none) {
              placedLabels.add(
                  pawLabelRect(groupPx[groupIdx], kPawFriendLabelR640, lw, side));
            }
          }
          final String friendLabel =
              side == PawLabelSide.none ? '' : rawFriendLabel;
          final bool friendLabelAbove = side == PawLabelSide.above;
          icon = _photoIcon(
            keyPrefix: 'friend:$id',
            avatarUrl: avatar,
            ring: PawMapLegend.friend,
            size: kPawFriendSize640,
            crownSize: kPawFriendCrown640,
            label: friendLabel.isEmpty ? null : friendLabel,
            // v592 — ami à plusieurs rôles : rose puis les anneaux de ses rôles (web).
            ringColors: roleRings.length > 1 ? roleRings : null,
            priceBubble: bubble,
            priceRole: priceRole,
            labelColor: PawMapLegend.darken(PawMapLegend.friend, 0.25),
            crown: premium && _showPremiumLayer.value,
            // 617 (BOB, reste du 616) — un AMI porte TOUJOURS son point de
            // statut (vert en ligne / orange plein hors ligne), photo ou pas,
            // position précise ou approximative : le point dit s'il est là,
            // pas où il est exactement.
            online: online,
            offlineDot: true, // 616 — orange plein hors ligne
            verified: verified, // 609
            boosted: boosted,
            boostFixed: kPawFriendBoostFixed640, // 640
            fallbackIcon: PawMapLegend.roleIcon(role),
            fallbackTint: PawMapLegend.roleColor(role),
            labelAbove: friendLabelAbove,
            pin618: pin618,
          );
          anchor = _photoAnchor(kPawFriendSize640,
              withLabel: friendLabel.isNotEmpty,
              withBubble: bubble != null,
              labelAbove: friendLabelAbove);
        } else {
          // 623 (maquette 26/10, style « A · Anneau ») — UN rond pour la
          // personne : anneau du rôle (découpé si multi-rôle), centre plein +
          // icône blanche, pastilles de rôles, couronne, point « en direct ».
          // Aucun prix par défaut : la bulle n'apparaît qu'au toucher.
          final bool sel2610 = focused;
          if (kDebugMode) {
            PawMapScreen.debugRoles2610['nearby_$id'] = pawMapPersonRoles(p);
            PawMapScreen.debugSigns2610['nearby_$id'] = <String>{
              if (premium && _showPremiumLayer.value) 'couronne',
              if (boosted) 'pawboost',
              if (verified) 'verifie',
              if (!approx && online) 'en_ligne',
              if (!approx && !online) 'hors_ligne',
              if (pin618 > 0) 'podium',
              if (p['hasPawFollow'] == true) 'pawfollow',
            };
          }
          if (kPawPins639) {
            // 639 — pastille v2 : pleine couleur du rôle, un seul halo,
            // couronne, point vert « disponible aujourd'hui » (serveur).
            final spec = _spec639(p, boosted: boosted, isFriend: false, focused: focused);
            if (kDebugMode && spec.available) {
              PawMapScreen.debugSigns2610['nearby_$id']?.add('disponible');
            }
            icon = _pin639Icon(spec, slot: 'nearby_$id');
            anchor = pawPinAnchor639(spec);
          } else {
            icon = _ringIcon2610(
              roles: pawMapPersonRoles(p),
              premium: premium && _showPremiumLayer.value,
              // « en direct » = partage en direct (couche des amis) : jamais
              // sur un rond de membre ; le point en ligne garde son sens.
              live: false,
              boosted: boosted,
              verified: verified,
              status: approx ? null : online,
              pin618: pin618,
              pawFollow: p['hasPawFollow'] == true,
              scale: sel2610 ? _selScale2610 : 1,
              slot: 'nearby_$id',
            );
            anchor = pawRingAnchor2610(sel2610 ? (_selScale2610 * 100).round() / 100 : 1,
                multi: pawMapPersonRoles(p).length > 1);
          }
        }
        final Offset singleShift = groupShift[groupIdx];
        if (kDebugMode && (bubble != null || priceLabel.isNotEmpty)) {
          PawMapScreen.debugPricedIds622.add('nearby_$id'); // 622
        }
        markers.add(
          Marker(
            markerId: MarkerId('nearby_$id'),
            // 607 — écarté de « Moi » ; 612 : par l'ANCRE (px d'écran), la
            // position reste la vraie : rien ne saute pendant un zoom.
            position: pos,
            icon: icon,
            anchor: _anchorShift(anchor, singleShift),
            // 623 — un profil sélectionné : les autres à 85 %.
            alpha: (_focusTapId != null && !focused) ? 0.85 : 1,
            // v584 — boosté = visible en premier (point 16).
            zIndexInt: focused ? 10 : (selected ? 9 : (isFriend ? 8 : (boosted ? 7 : 6))),
            // v590 — handoff §2 : on gère nous-mêmes le zoom (sinon Google
            // Maps recentre aussi la carte et les deux animations se battent).
            consumeTapEvents: true,
            onTap: () => personRoles.length > 1
                ? _tapMemberEntry(_defaultRoleEntry(personRoles),
                    roleEntries: personRoles,
                    fromMarker: true,
                    isFriend: isFriend,
                    lat: pos.latitude,
                    lng: pos.longitude)
                : _onNearbyTap(
              fromMarker: true,
              id: id,
              role: role,
              name: name,
              online: online,
              premium: premium,
              lat: pos.latitude,
              lng: pos.longitude,
              avatar: avatar,
              approx: approx,
              approxKm: approxKm,
              rating: (p['rating'] as num?)?.toDouble() ?? 0,
              reviewsCount: (p['reviewsCount'] as num?)?.toInt() ?? 0,
              priceFrom: (p['priceFrom'] as num?)?.toDouble() ?? 0,
              priceAlt: p['priceAlt'] is Map ? p['priceAlt'] as Map : null,
              priceUnit: (p['priceUnit'] ?? '').toString(), // 620
              currency: (p['currency'] ?? 'EUR').toString(),
              verified: verified,
              boosted: boosted,
              availableToday: p['availableToday'] == true,
              isFriend: isFriend,
              personIds: pawMapPersonIds(p),
              video: PresentationVideo655.tryParse(p['presentationVideo655']),
            ),
          ),
        );
        // 623 — bulle de prix du profil TOUCHÉ (règle visiblePrices), 31 pt
        // au-dessus du rond, gardée dans l'écran (la pointe reste sur lui).
        if (focused) {
          _addBubble2610(markers, p, pos, groupPx[groupIdx], singleShift);
        }
        // 610 — la personne m'a envoyé une demande d'ami : petit badge rose
        // à gauche de son rond ; l'appui ouvre Accepter / Refuser.
        final Friendship? incoming610 = _incomingFrom610(pawMapPersonIds(p));
        if (incoming610 != null && incoming610.other != null) {
          markers.add(Marker(
            markerId: MarkerId('freq610_$id'),
            position: pos,
            icon: _pins.getOrBuild('freq610', kPm610BadgeSize, kPm610BadgeSize,
                    (c) => paintFriendRequestBadge610(c)) ??
                PawMapPinCache.transparent,
            anchor: pawShiftedAnchor612(
                pawFriendBadgeAnchor610(v2
                    ? kPawPinHaloR639
                    : (isFriend ? kPawFriendLabelR640 : PawMapLegend.memberSize / 2)),
                singleShift,
                width: kPm610BadgeSize,
                height: kPm610BadgeSize),
            zIndexInt: 10,
            consumeTapEvents: true,
            onTap: () => _openFriendReqSheet610(incoming610),
          ));
        }
      }
    }

    // ── LIEUX : goutte à la couleur du type ; groupe = carré blanc ──
    if (_showPois.value) {
      // 626 — même regroupement stable que les membres (ancre = un vrai lieu).
      final poiGroups = _clusters626<MapPOI>(
        'places',
        _poiController.visiblePois.toList(),
        (poi) => poi.id.toString(),
        (poi) => LatLng(poi.latitude, poi.longitude),
      );
      for (final group in poiGroups) {
        if (group.length > 1) {
          final target = _anchor625<MapPOI>(
              group, (poi) => LatLng(poi.latitude, poi.longitude));
          // Type DOMINANT du groupe → couleur du bord et du nombre.
          final counts = <String, int>{};
          for (final p in group) {
            counts[p.category] = (counts[p.category] ?? 0) + 1;
          }
          final dominant = (counts.entries.toList()
                ..sort((a, b) => b.value.compareTo(a.value)))
              .first
              .key;
          markers.add(
            Marker(
              markerId: MarkerId('pcluster_${pawClusterKey616(group.map((p) => p.id.toString()))}'),
              position: target,
              icon: _placeClusterIcon(group.length, dominant),
              anchor: pawClusterAnchor2610(), // 625 — centre du rond
              zIndexInt: 4,
              consumeTapEvents: true,
              onTap: () => _tapCluster626(
                'places',
                [for (final p in group) LatLng(p.latitude, p.longitude)],
                [for (final p in group) p.id.toString()],
                places: group,
              ),
            ),
          );
          continue;
        }
        final poi = group.first;
        markers.add(
          Marker(
            markerId: MarkerId('poi_${poi.id}'),
            position: LatLng(poi.latitude, poi.longitude),
            icon: _placeIcon(poi.category),
            anchor: _dropAnchor(PawMapLegend.placeSize),
            zIndexInt: 3,
            onTap: () => _showPoiBottomSheet(poi),
          ),
        );
      }
    }

    // ── PAWSPOTS : goutte noire liserée du type, dorée si golden ; groupe =
    // carré noir chiffre or ──
    if (_showPawSpots.value) {
      // v592 — Daniel : « les PawSpots, surtout en groupe, je dois ultra
      // zoomer ». Cellule plus petite (44 px) et, dès le zoom quartier (13),
      // seuls les spots quasi superposés (18 px) restent groupés.
      // 626 — regroupement stable (44 pt, 18 pt dès le zoom quartier 13).
      final spotGroups = _clusters626<PawSpotModel>(
        'spots',
        _pawSpotController.spots.toList(),
        (s) => s.id.toString(),
        (s) => LatLng(s.lat, s.lng),
        radiusAt: (z) => z >= 13 ? 18 : 44,
      );
      // 610 (PAM, 04/10) — MESURÉ au simulateur : au zoom ville, un spot
      // (ou un groupe de spots) à quelques centaines de mètres de moi était
      // dessiné PILE sous « Moi » et donc invisible. Même règle que les
      // peluches 607 : à moins de 50 px de « Moi », il est dessiné sur le
      // CÔTÉ (même point réel, seule l'ancre change).
      // Même chose sous le rond d'un MEMBRE ou d'un groupe de membres (vu au
      // simulateur : un ami posé sur la zone cachait les 2 spots au zoom 11).
      final LatLng? meForSpots = _userPosition;
      final List<Offset> spotObstacles = <Offset>[
        if (meForSpots != null)
          pawMercatorPx(meForSpots.latitude, meForSpots.longitude, _pinZoom),
        for (final mk in markers)
          if (mk.markerId.value.startsWith('nearby_') ||
              mk.markerId.value.startsWith('mcluster_'))
            pawMercatorPx(mk.position.latitude, mk.position.longitude, _pinZoom),
        // Amis en direct / vus récemment (dessinés plus bas, même endroit).
        if (_showFriends.value && _showLiveLayer.value)
          for (final fp in _liveMap.friendPositions.values)
            pawMercatorPx(fp.latitude, fp.longitude, _pinZoom),
      ];
      Offset spotShift(LatLng at) => pawSpotShiftFromPeople610(
          pawMercatorPx(at.latitude, at.longitude, _pinZoom), spotObstacles);
      // 614 (PAM, 07/10) — Daniel : « j'appuie sur le PawSpot, ça me donne le
      // profil de Cam ». Le spot écarté d'une personne était décalé par son
      // ANCRE (jusqu'à 1,7 × sa largeur, hors de sa propre image) : le dessin
      // partait sur le côté, mais la zone d'appui gérée par Google Maps ne
      // suit pas forcément une ancre hors de l'image — elle pouvait rester
      // SOUS la photo de Cam (z 8 > 6). Désormais on déplace la POSITION du
      // marqueur (même décalage en pixels, ancre normale) : dessin et zone
      // d'appui coïncident toujours. La fiche garde la vraie position.
      LatLng spotDrawAt(LatLng at) =>
          pawSpotDisplayLatLng614(at, spotShift(at), _pinZoom);
      for (final group in spotGroups) {
        if (group.length > 1) {
          final target =
              _anchor625<PawSpotModel>(group, (s) => LatLng(s.lat, s.lng));
          markers.add(
            Marker(
              markerId: MarkerId('scluster_${pawClusterKey616(group.map((sp) => sp.id.toString()))}'),
              position: spotDrawAt(target), // 614 — dessin = zone d'appui
              icon: _spotClusterIcon(group.length),
              anchor: const Offset(0.5, 0.5),
              zIndexInt: 5,
              consumeTapEvents: true,
              onTap: () => _tapCluster626(
                'spots',
                [for (final sp in group) LatLng(sp.lat, sp.lng)],
                [for (final sp in group) sp.id.toString()],
                spots: group,
              ),
            ),
          );
          continue;
        }
        final spot = group.first;
        final size =
            spot.isGolden ? PawMapLegend.spotGoldSize : PawMapLegend.spotSize;
        final String? spotLabel =
            _pinZoom >= _priceZoom && spot.name.trim().isNotEmpty
                ? spot.name.trim()
                : null;
        markers.add(
          Marker(
            markerId: MarkerId('pawspot_${spot.id}'),
            // 614 — écarté des personnes par sa POSITION (dessin = zone d'appui).
            position: spotDrawAt(LatLng(spot.lat, spot.lng)),
            // v597 — le nom sous la goutte au zoom rue (même seuil que les
            // prix et le site : `showPrice ? spot.name : null`).
            anchor: _spotAnchor(size, withLabel: spotLabel != null),
            // v590 — handoff §6 : au-dessus des lieux et des signalements.
            zIndexInt: spot.isGolden ? 6 : 5,
            icon: _spotIcon(spot.type, spot.isGolden, label: spotLabel),
            // v592 — Daniel (capture) : la bulle Google « nom / type » restait
            // ouverte et cachait le PawSpot voisin ; la fiche s'ouvre déjà au
            // toucher, la bulle est retirée.
            onTap: () => _showPawSpotDetail(spot),
          ),
        );
      }
    }

    // ── SIGNALEMENTS (inchangés : emoji du type, 48 h) ──
    if (_showReports.value) {
      final now613 = DateTime.now();
      for (final r in _reportController.reports) {
        if (r.isExpired) continue;
        // 613 §4b — anneau de gravité, auréole si < 2 h, pâlit en vieillissant.
        final key613 = _reportPinKey613(r.type, pawAlertFresh613(r.createdAt, now613));
        final emojiIcon = _reportEmojiMarkers[key613];
        if (emojiIcon == null) _ensureEmojiMarker(key613);
        markers.add(
          Marker(
            markerId: MarkerId('report_${r.id}'),
            position: LatLng(r.latitude, r.longitude),
            icon: emojiIcon ?? PawMapPinCache.transparent, // 607
            alpha: pawAlertAlpha613(r.createdAt, now613),
            zIndexInt: pawAlertLevel613(r.type) == PawAlertLevel.danger ? 4 : 3,
            onTap: () => _showReportBottomSheet(r),
          ),
        );
      }
    }

    // 612 — « Moi » ne s'écarte que s'il recouvrait la personne que je suis
    // (calculé avec les membres, plus haut) : décalé par l'ANCRE.
    if (_meShift612 != Offset.zero) {
      final me = markers.where((m) => m.markerId.value == 'me').toList();
      if (me.isNotEmpty) {
        markers
          ..remove(me.first)
          ..add(me.first.copyWith(
              anchorParam: pawShiftedAnchor612(_meAnchor612, _meShift612,
                  width: _meIconW612, height: _meIconH612)));
      }
    }

    // ── AMIS EN DIRECT : leur photo, anneau rose, point vert ──
    if (_showFriends.value && _showLiveLayer.value) {
      final friendById = {
        for (final f in _friendController.friends)
          if (f.other != null) f.other!.id: f,
      };
      final familyById = {
        for (final m in _friendController.familyMembers)
          ((m['id'] ?? m['userId'] ?? '').toString()).trim().toLowerCase(): m,
      };
      final premiumMemberIds = !_showPremiumLayer.value
          ? <String>{}
          : (<String>{
              ..._friendController.familyMembers
                  .where((m) => m['isPremium'] == true)
                  .map((m) => ((m['id'] ?? m['userId'] ?? '')
                      .toString())
                      .trim()
                      .toLowerCase()),
              ..._friendController.friends
                  .where((f) => f.other?.isPremium == true)
                  .map((f) => (f.other?.id ?? '').trim().toLowerCase()),
            }..removeWhere((id) => id.isEmpty));
      for (final pos in _liveMap.friendPositions.values) {
        // v584 (25/09, Daniel) : « si quelqu'un se déplace, on ne peut pas
        // garder la vieille position ». Sans partage actif et récent, PAS de
        // rond « en direct » : il reste la position de profil (couche monde).
        if (pos.liveState == FriendLiveState.seen) continue;
        final friend = friendById[pos.userId];
        final famMember = friend == null
            ? familyById[pos.userId.trim().toLowerCase()]
            : null;
        final famName = (famMember?['name'] ?? '').toString();
        // v599 — repli sur le nom / la photo envoyés AVEC la position
        // (prestataire d'une réservation, contact du chat : pas dans mes amis).
        final displayName = friend?.other!.name ??
            (famName.isNotEmpty ? famName : null) ??
            (pos.name.isNotEmpty ? pos.name : null) ??
            (widget.focusUserId == pos.userId ? widget.focusUserName : null) ??
            '—';
        final famRole = (famMember?['role'] ?? '').toString();
        final role = (friend?.other?.model ??
                (famRole.isNotEmpty ? famRole : pos.role))
            .toLowerCase();
        final famAvatar = (famMember?['avatar'] ?? '').toString();
        final friendAvatar = friend?.other?.avatar ?? '';
        final avatarUrl = friendAvatar.isNotEmpty
            ? friendAvatar
            : (famAvatar.isNotEmpty ? famAvatar : pos.avatar);
        final normPosId = pos.userId.trim().toLowerCase();
        final isPremiumMember = premiumMemberIds.contains(normPosId);
        // v594 — Daniel : « en balade, mon halo PawBoost disparaît ». Le rond
        // « direct » ne savait pas que la personne est boostée.
        final bool liveBoosted = _personBoosted(pos.userId) ||
            (friend?.other?.personIds ?? const <String>[]).any(_personBoosted);
        // 640 — halo FIXE sur la photo d'un ami (voir kPawSmooth640).
        if (liveBoosted && !kPawFriendBoostFixed640) _anyBoosted = true;
        markers.add(
          Marker(
            markerId: MarkerId('friend_${pos.userId}'),
            // 607 — écarté de « Moi » ; 612 : par l'ANCRE (la position reste
            // la vraie) et JAMAIS pour la personne que je suis (sa photo est
            // au bout de son tracé). Sa position glisse : [_withFollowGlide612].
            position: LatLng(pos.latitude, pos.longitude),
            icon: _photoIcon(
              keyPrefix: 'live:${pos.userId}',
              avatarUrl: avatarUrl,
              ring: PawMapLegend.friend,
              size: kPawFriendSize640,
              crownSize: kPawFriendCrown640,
              crown: isPremiumMember,
              online: pos.isLive,
              // Signal perdu : rond « éteint » à la couleur du rôle, jamais gris.
              dimmed: pos.isLost,
              // v597 — le halo PawBoost reste visible en « signal perdu »
              // (Daniel : capture du 27/09, halo absent sur le rond éteint).
              boosted: liveBoosted,
              boostFixed: kPawFriendBoostFixed640, // 640
              // v584 — auréole violette qui respire sur la personne SUIVIE.
              // v605 — Daniel : « t'es pas violet ». La personne que JE
              // suis est violette même boostée (pickPhotoHalo), et « je la
              // suis » se lit aussi dans la vérité partagée du service.
              // 613 (captures 4-5 de Daniel, même minute : halo présent sur
              // l'une, absent sur l'autre) — l'auréole RESPIRAIT sur 4 phases
              // dont une quasi invisible (s = 0). Désormais FIXE, à son plein
              // (phase 1/4 → s = 1) : la personne suivie se voit toujours.
              followPhase: _followedByMe(pos) ? kPawFollowHaloPhase613 : -1,
              label: _focusTapId == pos.userId || _pinZoom >= _priceZoom
                  ? pawMapShortName(displayName)
                  : null,
              fallbackTint: PawMapLegend.roleColor(role),
            ),
            anchor: _anchorShift(
                _photoAnchor(kPawFriendSize640,
                    withLabel: _pinZoom >= _priceZoom || _focusTapId == pos.userId),
                _followedByMe(pos)
                    ? Offset.zero
                    : (_liveFan607[pos.userId] ?? Offset.zero)),
            // v587 — le direct au-dessus de tout (sauf Moi) ; 612 : la
            // personne SUIVIE passe au-dessus de « Moi ».
            zIndexInt: _followedByMe(pos) ? 11 : 9,
            consumeTapEvents: true, // v590 — zoom géré par la carte focus
            // v584 (25/09, point 14) — taper un ami ouvre SA FICHE, avec
            // « Suivre la balade · en direct » en bouton principal (plus de
            // suivi lancé à l'insu de l'utilisateur).
            onTap: () => _onNearbyTap(
              fromMarker: true,
              id: pos.userId,
              role: role,
              name: displayName,
              online: pos.isLive,
              premium: isPremiumMember,
              lat: pos.latitude,
              lng: pos.longitude,
              avatar: avatarUrl,
              isFriend: true,
              liveState: pos.isLost ? PawFollowState.lost : PawFollowState.live,
            ),
          ),
        );
      }
    }

    // ── 623 — GROUPE ÉCLATÉ : centre (« dès X ») + profils en cercle ──
    _addSpider2610(markers);

    // ── DEMANDES DES PROPRIÉTAIRES : bulle orange foncé, ~1 km ──
    // 622 (PAM, captures de Daniel du 25/10) — regroupées (une bulle + son
    // chiffre), écartées des membres et des bords, et leur PRIX dessus :
    // budget du propriétaire, sinon « dès 40 $ » (minimum du marché calculé
    // par le serveur, rien quand personne ne propose le service autour).
    if (reqGroups622.isNotEmpty) {
      // Couche des membres éteinte : décalages de la simulation des demandes.
      reqShifts622 ??= <String, Offset>{for (final g in reqGroups622) g.key: g.shift};
      final String mineLabel = 'pawmap_request_mine'.tr;
      for (final g in reqGroups622) {
        final Offset sh = reqShifts622[g.key] ?? Offset.zero;
        // 09/12 (lot G) — « Nouveau » : annonce dont le serveur vient de me prévenir.
        final String? nl = g.mine ? null : _sig0912.newLabelFor(g.reqs.map((r) => r.id));
        final String? ml = g.mine ? mineLabel : nl;
        final String? price = g.label.isEmpty ? null : g.label;
        markers.add(
          Marker(
            markerId: MarkerId(g.key),
            position: g.at,
            icon: nl != null
                ? (pawNewRequestIcon0912(_pins,
                        priceLabel: price,
                        walking: g.walking,
                        label: nl,
                        viewerRole: _role,
                        count: g.reqs.length) ??
                    PawMapPinCache.transparent)
                : _requestIcon(
                    priceLabel: price,
                    walking: g.walking,
                    mineLabel: ml,
                    count: g.reqs.length,
                  ),
            anchor: pawShiftedAnchor612(_requestAnchor, sh,
                width: PawMapPinPainter.requestBubbleBitmapWidth(
                    priceLabel: price, mineLabel: ml),
                height: PawMapPinPainter.requestBubbleBitmapHeight()),
            // 622 — parité site : les demandes sont posées SOUS les membres.
            zIndexInt: 5,
            // v590 — handoff : 1er appui = zoom + carte focus
            // (« 2 nuits · 30 € »), 2e appui = la fiche de la demande.
            consumeTapEvents: true,
            onTap: () {
              if (g.reqs.length > 1) {
                unawaited(_onRequestGroupTap622(g));
              } else if (g.mine) {
                _showRequestBottomSheet(g.reqs.first, mine: true);
              } else {
                _onRequestMarkerTap(g.reqs.first);
              }
            },
          ),
        );
        if (kDebugMode && g.label.isNotEmpty) {
          PawMapScreen.debugPricedIds622.add(g.key);
        }
        // 623 (LEO/BOB 26/10, règle visiblePrices) — gardien / promeneur qui
        // touche une demande : bulle du BUDGET au-dessus de sa bulle.
        if (g.reqs.length == 1 &&
            !g.mine &&
            _isSitterOrWalker &&
            _focusTapId == 'req:${g.reqs.first.id}') {
          final cam = pawMercatorPx(_currentCenter.latitude, _currentCenter.longitude, _zoomLevel);
          final px = pawScreenDelta(pawMercatorPx(g.at.latitude, g.at.longitude, _zoomLevel) - cam,
                  bearingDeg: _camBearing612, tiltDeg: _camTilt612) +
              sh;
          final b = g.reqs.first.budget > 0
              ? pawSplitPrice2610(g.reqs.first.budgetLabel)
              : _reqFromText2610(g.reqs.first);
          if (b != null) _placeBubble2610(markers, [PawPriceSeg2610('owner', b.amount, b.unit)], g.at, px, sh,
              // pointe de la demande (corps 26 + liseré 2 + pointe 7) + 6.
              lift: 35 + 6,
              debugId: g.key,
              onTap: () => _clearFocus(restore: true));
        }
      }
    }
    _syncLiveTimer2610(); // 623 — pouls seulement si un point « en direct »
    return markers;
  }

  void _onRequestMarkerTap(NearbyRequestPost req) {
    final key = 'req:${req.id}';
    if (_isSecondTap(key)) {
      _clearFocus();
      _showRequestBottomSheet(req);
      return;
    }
    final String dates = _requestDateLabel(req);
    // 622 (captures de Daniel : « Abraham · Demande », aucun prix) — budget
    // du propriétaire, sinon « à partir de 40 $/jour · estimation ~Y $ »
    // (serveur). Connu tout de suite s'il est en cache, sinon la carte se
    // complète dès la réponse.
    PawFocusInfo info(String price) => PawFocusInfo(
          key: key,
          name: '${pawMapShortName(req.ownerName)} · ${'pawmap590_request'.tr}',
          role: 'owner',
          info: [
            if (dates.isNotEmpty) dates,
            if (price.isNotEmpty) price,
          ].join(' · '),
          avatar: req.ownerAvatar,
          icon: PawSymbols.home,
          onOpen: () {
            _clearFocus();
            _showRequestBottomSheet(req);
          },
        );
    final String budget = req.budgetLabel.isNotEmpty
        ? 'pawmap622_budget'.tr.replaceAll('@price', req.budgetLabel)
        : '';
    _focusFirstTap(LatLng(req.lat, req.lng), info(budget));
    if (budget.isEmpty && _providerGain655) {
      // 655 (audit 19) — « 25 → 28 déc. · Tu reçois ~120 € ».
      final known = myGainText655(MyGain655.peek(req.id));
      if (known.isNotEmpty) _focusCard.value = info(known);
      unawaited(MyGain655.fetch(req.id).then((e) {
        final t = myGainText655(e);
        if (!mounted || t.isEmpty) return;
        if (_focusCard.value?.key != key) return;
        _focusCard.value = info(t);
      }));
    } else if (budget.isEmpty) {
      final pin = _reqPinEstimate622(req, mine: false);
      if (pin != null && pin.hasFromRate) {
        // Déjà connu par l'épingle : affiché tout de suite.
        _focusCard.value = info(fromRateText620(pin));
      }
      unawaited(FromRateCache620.forNearbyPublic(req, withDates: true).then((e) {
        final t = fromRateText620(e);
        if (!mounted || t.isEmpty) return;
        if (_focusCard.value?.key != key) return; // carte fermée / autre épingle
        _focusCard.value = info(t);
      }));
    }
  }

  /// 622 (parité site) — « dès X » sous un rond de groupe, dès le zoom
  /// France, selon la règle du marché (propriétaire : tarifs des gardiens /
  /// promeneurs ; gardien / promeneur : rien sur les autres prestataires).
  ({String text, String role})? _clusterPrice622(List<Map<String, dynamic>> group) {
    if (_pinZoom < _cityPriceZoom) return null;
    final r = pawMapClusterFromPrice622(
      group,
      shows: (role) => pawMapShowsPriceBubble(_role, role),
      shownRoles: _memberRoles.toSet(),
      // 655 (audit 12) — frais compris (règle 20 % : le groupe mêle plusieurs personnes).
      format: _payFmt655(''),
      unitSuffix: _priceUnitSuffix,
    );
    if (r == null) return null;
    return (text: 'pawmap622_from_pin'.tr.replaceAll('@price', r.price), role: r.role);
  }

  /// 622 — groupes de demandes posés sur la carte (une bulle + chiffre par
  /// groupe), au zoom courant. Les points à moins de 44 px fusionnent.
  List<_ReqGroup622> _requestGroups622() {
    if (!_showRequests.value) return const <_ReqGroup622>[];
    final bool mine = !_isSitterOrWalker;
    final List<NearbyRequestPost> list = (mine ? _myRequests : _requests)
        .where((r) => !(r.lat == 0 && r.lng == 0))
        .toList();
    if (list.isEmpty) return const <_ReqGroup622>[];
    _prefetchReqFrom622(list, mine: mine);
    Rect boxOf(List<NearbyRequestPost> g) => _reqGroupOf622(g, mine: mine).box;
    final Offset cam = pawMercatorPx(
        _currentCenter.latitude, _currentCenter.longitude, _zoomLevel);
    Offset px(NearbyRequestPost r) => pawScreenDelta(
        pawMercatorPx(r.lat, r.lng, _zoomLevel) - cam,
        bearingDeg: _camBearing612,
        tiltDeg: _camTilt612);
    final myPos = _userPosition ?? _meFallback625; // 625
    // Cases de 44 px + fusion < 44 px, puis fusion tant que deux bulles se
    // toucheraient encore à l'écran (pile de maisons au même endroit).
    final placement = pawPlace622<NearbyRequestPost>(
      // 625 — fusion ancrée (membre le plus central), comme les membres.
      pawMergeAnchored625<NearbyRequestPost>(
        _clusterize<NearbyRequestPost>(list, (r) => LatLng(r.lat, r.lng), cellPx: 44),
        (r) => pawMercatorPx(r.lat, r.lng, _zoomLevel),
        minPx: 44,
      ),
      px,
      boxOf: boxOf,
      fixed: <PawPlacedBox>[
        if (myPos != null)
          PawPlacedBox(
              pawScreenDelta(
                  pawMercatorPx(myPos.latitude, myPos.longitude, _zoomLevel) - cam,
                  bearingDeg: _camBearing612,
                  tiltDeg: _camTilt612),
              pawPinBox(kPawMeBoxR642)),
        ..._railObstacles622(),
      ],
      bounds: _viewBounds622(),
      screen: _screenRect622(),
    );
    return <_ReqGroup622>[
      for (var i = 0; i < placement.groups.length; i++)
        _reqGroupOf622(placement.groups[i], mine: mine, shift: placement.shifts[i]),
    ];
  }

  /// 622 — bulle d'un groupe de demandes (prix, boîte, clé stable).
  _ReqGroup622 _reqGroupOf622(List<NearbyRequestPost> g,
      {required bool mine, Offset shift = Offset.zero, bool compact = false}) {
    // 622 — `compact` : place trop juste, la bulle replie son prix (icône seule).
    // 623 (maquette 26/10) — AUCUN prix sur la carte par défaut, demandes
    // comprises : le budget se lit au toucher (carte focus, fiche).
    final String label = (compact || !kShowPinPrices2610) ? '' : _reqGroupPrice622(g, mine: mine);
    final double w = PawMapPinPainter.requestBubbleWidth(
        priceLabel: label.isEmpty ? null : label,
        mineLabel: mine ? 'pawmap_request_mine'.tr : null);
    final bool many = g.length > 1;
    return _ReqGroup622(
      reqs: g,
      mine: mine,
      at: many
          ? _anchor625<NearbyRequestPost>(g, (r) => LatLng(r.lat, r.lng)) // 625
          : LatLng(g.first.lat, g.first.lng),
      label: label,
      walking: g.every((r) => r.serviceTypes.contains('dog_walking')),
      key: '${mine ? 'myreq_' : 'req_'}${many ? 'g_${pawClusterKey616(g.map((r) => r.id))}' : g.first.id}',
      // Pointe = point d'ancrage : corps 26 + liseré 2 + pointe 7 au-dessus,
      // « Ma demande » 17 de plus, pastille du chiffre 8 en haut à droite.
      box: Rect.fromLTRB(-w / 2, -35 - (mine ? 17 : 0) - (many ? 8 : 0),
          w / 2 + (many ? 8 : 0), 1),
      shift: shift,
    );
  }

  /// 622 — prix d'une bulle de demande : budget, sinon « dès 40 $ » (minimum
  /// du marché). Groupe : le plus bas des prix connus s'ils sont dans la même
  /// devise, sinon rien (jamais de prix inventé).
  String _reqGroupPrice622(List<NearbyRequestPost> g, {required bool mine}) {
    if (g.length == 1) {
      final r = g.first;
      if (r.budgetLabel.isNotEmpty) return r.budgetLabel;
      if (!mine && _providerGain655) return _providerPin655(r); // 655 (audit 19)
      return fromRatePinText622(_reqPinEstimate622(r, mine: mine), owner: mine);
    }
    if (!mine && _providerGain655) return ''; // 655 — groupe : le nombre suffit
    String? cur;
    double? best;
    PricingEstimate620? bestEst;
    for (final r in g) {
      double? v;
      String c;
      PricingEstimate620? est;
      if (r.budget > 0) {
        v = r.budget;
        c = r.currency.toUpperCase();
      } else {
        est = _reqPinEstimate622(r, mine: mine);
        if (est == null || !est.hasFromRate) continue;
        v = est.fromRate;
        c = (est.currency.isNotEmpty ? est.currency : 'EUR').toUpperCase();
      }
      if (v == null || v <= 0) continue;
      if (cur != null && cur != c) return '';
      cur = c;
      if (best == null || v < best) {
        best = v;
        bestEst = est;
      }
    }
    if (cur == null || best == null) return '';
    // Le plus bas vient du marché : « dès 10 €/jour » (avec l'unité, comme
    // une demande seule) ; d'un budget : « dès 30 € ».
    if (bestEst != null) return fromRatePinText622(bestEst, owner: mine);
    return 'pawmap622_from_pin'.tr.replaceAll('@price', CurrencyHelper.formatCompact(cur, best));
  }

  /// 622 — estimation déjà connue (cache) pour l'épingle d'une demande.
  PricingEstimate620? _reqPinEstimate622(NearbyRequestPost r, {required bool mine}) {
    if (mine) {
      final body = fromRateBodyForNearby620(r);
      return body == null ? null : FromRateCache620.peek(fromRateKey620(r.id, body));
    }
    return FromRateCache620.peek(publicKey622(r));
  }

  /// 622 — va chercher les « à partir de » manquants (au plus 10 nouvelles
  /// zones par passage ; la route publique est limitée à 30 appels / min),
  /// puis repose les épingles quand une réponse arrive.
  final Set<String> _reqFromAsked622 = <String>{};
  int _reqFromRev622 = 0;
  void _prefetchReqFrom622(List<NearbyRequestPost> list, {required bool mine}) {
    var started = 0;
    // Les plus proches du centre de la carte d'abord (ce que l'œil regarde).
    final c = _currentCenter;
    final sorted = [...list]..sort((a, b) {
        double d(NearbyRequestPost r) =>
            (r.lat - c.latitude) * (r.lat - c.latitude) +
            (r.lng - c.longitude) * (r.lng - c.longitude);
        return d(a).compareTo(d(b));
      });
    for (final r in sorted) {
      if (r.budget > 0) continue;
      // 655 (audit 19) — prestataire : son gain, une requête par demande.
      if (!mine && _providerGain655) {
        if (MyGain655.asked(r.id)) continue;
        if (started >= 10) break;
        started++;
        unawaited(MyGain655.fetch(r.id).then((e) {
          if (!mounted || e == null) return;
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (!mounted) return;
            _reqFromRev622++;
            _camIdleRev.value++;
          });
        }));
        continue;
      }
      final String k;
      if (mine) {
        final body = fromRateBodyForNearby620(r);
        if (body == null) continue;
        k = fromRateKey620(r.id, body);
      } else {
        if (publicBodyForNearby622(r) == null) continue;
        k = publicKey622(r);
      }
      if (FromRateCache620.peek(k) != null || _reqFromAsked622.contains(k)) continue;
      if (started >= 10) break;
      started++;
      _reqFromAsked622.add(k);
      final Future<PricingEstimate620?> f =
          mine ? FromRateCache620.forNearby(r) : FromRateCache620.forNearbyPublic(r);
      unawaited(f.then((e) {
        // Réponse : redemandée après expiration du cache (5 min). Échec
        // (quota, réseau) : retentée 20 s plus tard.
        Future<void>.delayed(
            e == null ? const Duration(seconds: 20) : FromRateCache620.ttl,
            () => _reqFromAsked622.remove(k));
        if (e == null) {
          Future<void>.delayed(const Duration(seconds: 21), () {
            if (mounted) _camIdleRev.value++; // nouveau passage → réessai
          });
          return;
        }
        if (!mounted || !e.hasFromRate) return;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          _reqFromRev622++;
          _camIdleRev.value++;
        });
      }));
    }
  }

  /// 622 — appui sur un GROUPE de demandes : la carte cadre le groupe (un
  /// toucher suffit à le séparer) ; points superposés ou zoom max → la liste.
  Future<void> _onRequestGroupTap622(_ReqGroup622 g) async {
    final pts = [for (final r in g.reqs) LatLng(r.lat, r.lng)];
    double s0 = pts.first.latitude, n0 = s0, w0 = pts.first.longitude, e0 = w0;
    for (final p in pts) {
      s0 = math.min(s0, p.latitude);
      n0 = math.max(n0, p.latitude);
      w0 = math.min(w0, p.longitude);
      e0 = math.max(e0, p.longitude);
    }
    final bool stacked = (n0 - s0).abs() < 0.0003 && (e0 - w0).abs() < 0.0003;
    if (_zoomLevel < 17.5 && !stacked) {
      final ctl = await _activeMapCtl();
      if (ctl == null) return;
      try {
        await ctl.animateCamera(CameraUpdate.newLatLngBounds(
            LatLngBounds(southwest: LatLng(s0, w0), northeast: LatLng(n0, e0)), 90));
        return;
      } catch (_) {
        await ctl.animateCamera(
            CameraUpdate.newLatLngZoom(g.at, math.min(_zoomLevel + 2.2, 19.0)));
        return;
      }
    }
    if (!mounted) return;
    final items = <PawMapClusterItem>[
      for (final r in g.reqs)
        PawMapClusterItem(
          id: r.id,
          title: r.ownerName,
          subtitle: [
            _requestDateLabel(r),
            if (r.budgetLabel.isNotEmpty) r.budgetLabel
            else fromRatePinText622(_reqPinEstimate622(r, mine: g.mine), owner: g.mine),
          ].where((t) => t.isNotEmpty).join(' · '),
          color: PawMapLegend.owner,
          avatar: r.ownerAvatar,
          icon: r.serviceTypes.contains('dog_walking')
              ? Icons.directions_walk_rounded
              : Icons.home_rounded,
        ),
    ];
    showPawMapSheet<void>(
      context,
      PawMapClusterList(
        title: 'pawmap622_requests_here'.trParams({'n': '${g.reqs.length}'}),
        items: items,
        onOpen: (it) {
          Navigator.of(context).pop();
          final r = g.reqs.firstWhereOrNull((x) => x.id == it.id);
          if (r != null) _showRequestBottomSheet(r, mine: g.mine);
        },
      ),
    );
  }

  /// 622 — zone de l'écran où une bulle doit tenir ENTIÈRE (px relatifs au
  /// centre de la carte, comme `pawScreenDelta`) : sous l'en-tête + pilule
  /// Direct, au-dessus du menu, 6 px des bords.
  Rect? _viewBounds622() {
    final Size? size = MediaQuery.maybeSizeOf(context);
    if (size == null || size.isEmpty) return null;
    final mq = MediaQuery.of(context);
    final double top = _topChromeBottom > 0
        ? _topChromeBottom
        : math.max(mq.viewPadding.top, 28.0) + 48.h + _directPillH622();
    final double bottom = _menuInset(context);
    final r = Rect.fromLTRB(
      -size.width / 2 + 6,
      -size.height / 2 + top + 6,
      size.width / 2 - 6,
      size.height / 2 - bottom - 6,
    );
    return (r.width > 120 && r.height > 120) ? r : null;
  }

  /// 622 — bulles qui ont replié leur prix (ids de marqueurs), dernière passe.
  final Set<String> _compact622 = <String>{};
  final GlobalKey _railKey622 = GlobalKey();
  final GlobalKey _capsuleKey622 = GlobalKey();
  Rect _railRect622 = Rect.zero;
  Rect _capsuleRect622 = Rect.zero;

  Rect _globalRect622(GlobalKey k) {
    final ro = k.currentContext?.findRenderObject();
    if (ro is RenderBox && ro.attached && ro.hasSize) {
      return ro.localToGlobal(Offset.zero) & ro.size;
    }
    return Rect.zero;
  }

  /// 622 — rail et capsule en obstacles (px relatifs au centre de la carte).
  List<PawPlacedBox> _railObstacles622() {
    final Size? size = MediaQuery.maybeSizeOf(context);
    if (size == null || size.isEmpty) return const <PawPlacedBox>[];
    final half = Offset(size.width / 2, size.height / 2);
    return <PawPlacedBox>[
      for (final r in [_railRect622, _capsuleRect622])
        if (r.width > 4 && r.height > 4)
          PawPlacedBox(r.center - half,
              Rect.fromCenter(center: Offset.zero, width: r.width, height: r.height)),
    ];
  }

  /// 622 — hauteur de la pilule Direct (repli avant la 1re mesure).
  double _directPillH622() => pawMapShowsDirectPill(_role) ? 42.h : 0.0;

  /// 622 — l'écran entier (px relatifs au centre de la carte).
  Rect? _screenRect622() {
    final Size? size = MediaQuery.maybeSizeOf(context);
    if (size == null || size.isEmpty) return null;
    return Rect.fromCenter(center: Offset.zero, width: size.width, height: size.height);
  }

  /// Candidatures déjà envoyées depuis la carte (postId → état), pour ne pas
  /// proposer deux fois et afficher « Déjà proposé » au réouvrement.
  final Map<String, PawProposeState> _proposeStates = {};

  String _requestDateLabel(NearbyRequestPost r) {
    final locale = Get.locale?.toString();
    String fmt(DateTime d) => DateFormat.MMMd(locale).format(d.toLocal());
    final s = r.startDate;
    final e = r.endDate;
    // 621 — « Dates à prévoir » (demande sans dates, serveur 620).
    if (r.isDatesTbd) return 'dates620_tbd_badge'.tr;
    if (s == null && e == null) return '';
    if (s != null && e != null && !s.isAtSameMomentAs(e)) {
      final range = 'pawmap_request_dates'.trParams({'from': fmt(s), 'to': fmt(e)});
      return r.dateMode == 'approx'
          ? 'dates620_approx_range'.tr.replaceAll('@a', fmt(s)).replaceAll('@b', fmt(e))
          : range;
    }
    return fmt(s ?? e!);
  }

  /// 663 — créneau complet d'une demande d'UN jour (jour, heure de départ, durée), le même texte que
  /// le formulaire de publication et la réservation ; '' pour une garde de plusieurs jours ou sans date.
  String _requestSlotLabel663(NearbyRequestPost r) =>
      r.slotLabel663(Get.locale?.languageCode ?? 'fr');

  /// v584 — bulle orange d'une demande : « Proposer mes services » en UN
  /// appui (idée 3 validée) ; le propriétaire est notifié tout de suite
  /// (même route que l'accueil : POST /applications). [mine] = ma propre
  /// demande (« Ma demande ») → « Voir mes annonces ».
  void _showRequestBottomSheet(NearbyRequestPost r, {bool mine = false}) {
    // 09/12 (lot G) — annonce ouverte : plus de « Nouveau » ; ma demande :
    // ses candidats apparaissent autour d'elle sur la carte.
    if (mine) {
      unawaited(_sig0912.selectMyPost(r.id));
    } else {
      _sig0912.markOpened([r.id]);
    }
    // 655 (PAM, 05/12) — « Ma demande » avec au moins un candidat : la feuille
    // « Tes candidats » (carte + liste courte) au lieu de la fiche de la
    // demande. Sans candidat : la fiche, comme avant.
    if (mine && kCandFromPawMap655) {
      unawaited(_openMineOrCandidates655(r));
      return;
    }
    // 655 (PAM, 05/12, vu au simulateur) — un gardien qui a DÉJÀ postulé
    // voyait encore « Proposer mes services » sur la bulle : on lit d'abord
    // ses candidatures (1,5 s au plus, jamais bloquant) → « Déjà proposé ».
    if (!mine && _isSitterOrWalker && _viewerLoggedIn && _proposeStates[r.id] == null) {
      unawaited(_seedApplied655(r.id).whenComplete(() {
        if (mounted) _showRequestBottomSheetNow(r);
      }));
      return;
    }
    _showRequestBottomSheetNow(r, mine: mine);
  }

  Future<void> _seedApplied655(String postId) async {
    if (postId.isEmpty || !Get.isRegistered<SitterRepository>()) return;
    try {
      final apps = await Get.find<SitterRepository>()
          .getMyApplicationsRaw()
          .timeout(const Duration(milliseconds: 1500));
      for (final a in apps) {
        final st = (a['status']?.toString() ?? '').toLowerCase();
        if ((st == 'pending' || st == 'accepted') && a['postId']?.toString() == postId) {
          _proposeStates[postId] = PawProposeState.already;
          return;
        }
      }
    } catch (_) {
      // hors ligne / lent : la bulle s'ouvre comme avant (le serveur refuse le doublon).
    }
  }

  Future<void> _openMineOrCandidates655(NearbyRequestPost r) async {
    final int n = await pendingCandidatesCount655(r.id);
    if (!mounted) return;
    if (n > 0) {
      track654(kEvCandFromMap655);
      await PostCandidatesSheet.show(context: context, postId: r.id, source: 'direct');
      return;
    }
    _showRequestBottomSheetNow(r, mine: true);
  }

  // ── 09/12 (PAM, lot G) — signaux PawMap (views/map/pawmap_signals0912.dart) ──
  late final PawSignals0912 _sig0912 = PawSignals0912(
      role: () => _viewerLoggedIn ? _role : '',
      // 663 — « près de toi » se mesure depuis le téléphone quand il est localisé.
      position: () {
        final LatLng? gps = _userPosition;
        return gps == null ? null : (lat: gps.latitude, lng: gps.longitude);
      })
        ..onNewArrived = () {
          if (mounted) unawaited(_loadNearbyRequests());
        };

  /// Bandeau « Nouvelle promenade près de toi · Voir » : 1 annonce → la carte
  /// va sur sa bulle (carte focus, 2e appui = fiche) ; plusieurs → leur liste.
  Future<void> _openNew0912() async {
    final items = _sig0912.bannerItems;
    _sig0912.closeBanner();
    if (items.isEmpty || !mounted) return;
    List<NearbyRequestPost> known() => [
          for (final it in items)
            ...(_requests.where((x) => x.id == it.postId).take(1)),
        ];
    var list = known();
    if (list.length < items.length) {
      await _loadNearbyRequests();
      if (!mounted) return;
      list = known();
    }
    if (list.isEmpty) {
      CustomSnackbar.showInfo(title: 'ps0912_new_badge'.tr, message: 'ps0912_new_gone'.tr);
      return;
    }
    if (list.length == 1) {
      final r = list.first;
      final ctl = await _activeMapCtl();
      await ctl?.animateCamera(
          CameraUpdate.newLatLngZoom(LatLng(r.lat, r.lng), math.max(_zoomLevel, 14.0)));
      if (mounted) _onRequestMarkerTap(r);
      return;
    }
    showPawMapSheet<void>(
      context,
      PawMapClusterList(
        title: 'ps0912_new_list_title'.tr,
        items: [
          for (final r in list)
            PawMapClusterItem(
              id: r.id,
              title: r.ownerName,
              subtitle: [_requestDateLabel(r), r.budgetLabel, r.city]
                  .where((t) => t.isNotEmpty)
                  .join(' · '),
              color: PawMapLegend.owner,
              avatar: r.ownerAvatar,
              icon: r.serviceTypes.contains('dog_walking')
                  ? Icons.directions_walk_rounded
                  : Icons.home_rounded,
            ),
        ],
        onOpen: (it) {
          Navigator.of(context).pop();
          final r = list.firstWhereOrNull((x) => x.id == it.id);
          if (r != null) _showRequestBottomSheet(r);
        },
      ),
    );
  }

  /// Rond (ou groupe) de candidats → fiche compacte ; liste complète.
  void _openCands0912(List<PawCand0912> list, {String? title}) {
    final postId = _sig0912.selectedPostId.value;
    if (!mounted || list.isEmpty || postId == null) return;
    unawaited(showPawCandSheet0912(
      context,
      cands: list,
      approxKm: _sig0912.approxKm,
      title: title,
      onProfile: (c) => _openMemberProfile(
          id: c.providerId, role: c.role, name: c.name, avatar: c.avatar),
      onApplication: (c) => unawaited(PostCandidatesSheet.show(
          context: context,
          postId: postId,
          highlightApplicationId: c.applicationId,
          source: 'direct')),
    ));
  }

  void _showRequestBottomSheetNow(NearbyRequestPost r, {bool mine = false}) {
    final walking = r.serviceTypes.contains('dog_walking');
    showPawMapSheet<void>(
      context,
      StatefulBuilder(
        builder: (ctx, setSheet) => PawMapRequestSheet(
          ownerName: r.ownerName,
          ownerAvatar: r.ownerAvatar,
          // 1011 — heures de la garde en journée + « propriétaire sans voiture ».
          // 657 (raccord 3) — heures dans la forme de la langue.
          // 663 — quand le créneau (ligne des dates) porte déjà les heures, pas de doublon.
          hoursLabel: (_requestSlotLabel663(r).isNotEmpty && r.slotHasHours663)
              ? ''
              : pawHoursLabel657(r.timeFrom, r.timeTo),
          ownerNoCar: r.ownerNoCar,
          foodProvided: r.foodProvided, // 639 — nourriture fournie / à prévoir
          pets: r.pets, // lot 10 — l'animal d'abord (serveur 06/12)
          walking: walking,
          city: r.city,
          distanceLabel: mine
              ? ''
              : _reqKmLabel655(r),
          // 663 (Daniel : « la fiche de PawMap, le push et la réservation doivent présenter le même
          // créneau ») — créneau d'un jour écrit comme le formulaire (utils/slot663.dart) :
          // « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h » ; sinon le libellé de dates.
          dateLabel: _requestSlotLabel663(r).isNotEmpty
              ? _requestSlotLabel663(r)
              : _requestDateLabel(r),
          // v587 (point 8) — où se passe le service (chez moi, point de RDV…).
          locationLabel: serviceLocationDisplay(r.serviceLocation,
              meetingPoint: r.meetingPoint,
              meetingHidden: r.meetingPointHidden655),
          budgetLabel: r.budgetLabel,
          // 621 — « à partir de 12 €/visite · estimation ~86 € » sur MA
          // demande ouverte (serveur 620b) ; rien pour la demande d'un autre.
          // 622 — et pour la demande d'un AUTRE (gardien / promeneur) :
          // budget s'il existe (ligne du dessus), sinon « à partir de … »
          // du marché autour de la demande (route publique, comme le site).
          estimateLine: mine
              ? FromRateLine620(
                  future: FromRateCache620.forNearby(r),
                  tone: PawMapLegend.owner,
                  compact: true,
                  // 655 (audit 12) — MA demande : ce que je paierai, frais compris.
                  owner: true,
                )
              : (r.budgetLabel.isNotEmpty
                  ? null
                  // 655 (audit 19) — gardien / promeneur : ce qu'il reçoit.
                  : _providerGain655
                  // Lot 10 — couleur du rôle de celui qui reçoit (bleu /
                  // vert), plus le rouge propriétaire.
                  ? MyGainLine655(postId: r.id, tone: PawMapLegend.roleColor(_role))
                  : FromRateLine620(
                      // Avec les dates (estimation du total) ; à défaut, le
                      // « à partir de » déjà connu par l'épingle.
                      future: FromRateCache620.forNearbyPublic(r, withDates: true)
                          .then((e) => e ?? _reqPinEstimate622(r, mine: false)),
                      tone: PawMapLegend.roleColor(_role),
                      compact: true,
                    )),
          body: isDefaultPostBody655(r.body) ? '' : r.body, // 655 (P3-22)
          mine: mine,
          approx: r.approx,
          viewerRole: _role,
          proposeState: _proposeStates[r.id] ?? PawProposeState.idle,
          onOpenMine: () {
            Navigator.of(ctx).pop();
            openMainTab(0);
          },
          onOwnerProfile: () {
            Navigator.of(ctx).pop();
            _onNearbyTap(
              id: r.ownerId,
              role: 'owner',
              name: r.ownerName,
              online: false,
              premium: false,
              avatar: r.ownerAvatar,
              approx: true,
            );
          },
          // 665 — le gardien / promeneur propose SON prix, puis la candidature part.
          onProposePrice665: !_viewerLoggedIn || r.isDatesTbd
              ? null
              : () async {
                  final double? v = await showMyPriceSheet665(
                    ctx,
                    accent: PawMapLegend.roleColor(_role),
                    currency: r.currency,
                    currentNet: r.budget > 0 ? r.budget : null,
                    ownerFirst: r.ownerName.trim().split(RegExp(r'\s+')).first,
                    sendLabel: 'price665_send'.tr,
                  );
                  if (v == null || !ctx.mounted) return;
                  ApplyPrice665.put(r.id, v);
                  setSheet(() => _proposeStates[r.id] = PawProposeState.busy);
                  final state = await _proposeServices(r);
                  ApplyPrice665.put(r.id, null);
                  if (!ctx.mounted) return;
                  setSheet(() => _proposeStates[r.id] = state);
                },
          onPropose: () async {
            if (!_viewerLoggedIn) {
              Navigator.of(ctx).pop();
              await SignupWallSheet.show(
                  trigger: 'booking', recommendedRole: 'pet_sitter');
              return;
            }
            setSheet(() => _proposeStates[r.id] = PawProposeState.busy);
            final state = await _proposeServices(r);
            if (!ctx.mounted) return;
            setSheet(() => _proposeStates[r.id] = state);
          },
        ),
      ),
    );
  }

  /// Envoie la candidature (même contrat que le bouton de l'accueil
  /// gardien / promeneur) : animal de l'annonce, service, date, créneau,
  /// mon tarif de base ; `postId` pour retrouver la candidature.
  Future<PawProposeState> _proposeServices(NearbyRequestPost r) async {
    if (!Get.isRegistered<SitterRepository>()) return PawProposeState.idle;
    if (r.petIds.isEmpty) {
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'pawmap_request_no_pets'.tr);
      return PawProposeState.idle;
    }
    // 644 — « Ajoute ta photo » : une fois par demande, jamais bloquant.
    // 655 (audit 17) — la candidature part d'abord ; photo et coordonnées
    // sont demandées après (_afterApply655).
    if (!kApplyFirst655) await PhotoNudge644.maybeShow(r.id);
    try {
      final repo = Get.find<SitterRepository>();
      // 646 (PAM, 25/11/2026 — ordre de Daniel) : plus de blocage dans l'app
      // faute de tarif, le serveur décide (« tarif à venir » ou refus clair).
      // `basePrice` est un champ historique que le serveur ne lit pas.
      final resolvedBasePrice = await _myBasePrice(repo);
      final basePrice = resolvedBasePrice > 0 ? resolvedBasePrice : 1.0;
      final serviceType = r.serviceTypes.isNotEmpty
          ? r.serviceTypes.first
          : (_role == 'walker' ? 'dog_walking' : 'pet_sitting');
      // 650f (30/11/2026) — jour du LIEU DE LA GARDE, plus le jour UTC
      // (promenade du 15 à 19 h à Dallas : partait avec le 16).
      final days = ServiceDay650.forApplication(
        start: r.startDate,
        end: r.endDate,
        bare: r.dayOnly ??
            PostDateLabel.bareDays650(r.startDate, r.endDate, timeFrom: r.timeFrom, timeTo: r.timeTo),
        startDay: r.startDay,
        endDay: r.endDay,
      );
      final serviceDate = days.serviceDate;
      String timeSlot = 'All Day';
      // 650e (ZOE) — demande sans heure (jour seul) : pas de créneau inventé.
      final ls = (days.dayOnly ?? false)
          ? null
          : r.startDate?.toLocal();
      if (ls != null) {
        final h12 = ls.hour % 12 == 0 ? 12 : ls.hour % 12;
        timeSlot =
            '$h12:${ls.minute.toString().padLeft(2, '0')} ${ls.hour < 12 ? 'AM' : 'PM'}';
      }
      final res = await repo.createApplication(
        ownerId: r.ownerId,
        petIds: applyPetIds655(r.petIds),
        serviceType: serviceType,
        serviceDate: serviceDate,
        startDate: r.startDate?.toUtc().toIso8601String(),
        endDate: r.endDate?.toUtc().toIso8601String(),
        timeSlot: timeSlot,
        basePrice: basePrice,
        postId: r.id,
        serviceDay: days.serviceDay, // 650f
        endDay: days.endDay,
        dayOnly: days.dayOnly,
      );
      final dup = res['duplicatePrevented'] == true;
      if (!dup && isRateToCome646(res)) {
        // 646 — « Candidature envoyée 💶 — Il manque ton prix par jour… ».
        await RateSheet646.showSent(role: _role);
        await _afterApply655(r.id);
        return PawProposeState.sent;
      }
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: dup ? 'pawmap_request_already'.tr : 'request_send_success'.tr,
      );
      if (!dup) await _afterApply655(r.id);
      return dup ? PawProposeState.already : PawProposeState.sent;
    } catch (e) {
      // 646 — refus « il manque ton tarif » : la feuille qui dit quoi faire.
      if (await RateSheet646.handleApplyError(e, role: _role, service: r.serviceTypes.isNotEmpty ? r.serviceTypes.first : '')) {
        return PawProposeState.idle;
      }
      // 663 (essai de Daniel du 12/12 : trois bandeaux « Erreur ») — refus « trop loin » : écrit par
      // l'app, dans sa langue, avec la distance et la limite que le serveur vient de donner. La demande
      // sort de la carte (on ne propose pas ce qu'on refuse).
      final far663 = tooFarText663(e);
      if (far663 != null) {
        CustomSnackbar.showError(title: far663.title, message: far663.message, cause: 'TOO_FAR');
        unawaited(_loadNearbyRequests());
        return PawProposeState.idle;
      }
      final msg = e.toString();
      // 655 — refus expliqué par le serveur (trop loin, devise, sa propre
      // annonce…) : on montre SA phrase, déjà dans la langue du candidat.
      final details = e is ApiException ? e.details : null;
      final code = details is Map ? (details['code'] ?? '').toString() : '';
      final server = e is ApiException ? e.message.trim() : '';
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: msg.contains('ALREADY') || msg.contains('duplicate')
            ? 'pawmap_request_already'.tr
            : (code.isNotEmpty && server.isNotEmpty ? server : 'request_send_failed'.tr),
      );
      return msg.contains('ALREADY') || msg.contains('duplicate')
          ? PawProposeState.already
          : PawProposeState.idle;
    }
  }

  /// 655 (audit 17) — après l'envoi : coordonnées manquantes, puis photo.
  Future<void> _afterApply655(String postId) async {
    if (!kApplyFirst655 || !mounted) return;
    await contactAfterApply655(context, role: _role);
    if (!mounted) return;
    await PhotoNudge644.maybeShow(postId, context: context);
  }

  /// Mon tarif de base (même règle que l'accueil : promeneur = grille de
  /// promenades ramenée à l'heure ; gardien = horaire, sinon journalier…).
  Future<double> _myBasePrice(SitterRepository repo) async {
    try {
      final profile =
          GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile);
      final myId = (profile?['id'] ?? '').toString();
      if (myId.isEmpty) return 0;
      if (_role == 'walker' && Get.isRegistered<WalkerRepository>()) {
        final w = await Get.find<WalkerRepository>().getWalkerProfile(myId);
        double? rate(int min) {
          for (final r in w.walkRates) {
            if (r.durationMinutes == min && r.enabled && r.basePrice > 0) {
              return r.basePrice;
            }
          }
          return null;
        }

        return rate(60) ??
            (rate(30) != null ? rate(30)! * 2 : null) ??
            (rate(90) != null ? rate(90)! * (60 / 90) : null) ??
            (rate(120) != null ? rate(120)! / 2 : null) ??
            0;
      }
      final p = await repo.getSitterProfile(myId);
      final data = (p['sitter'] as Map<String, dynamic>?) ??
          (p['profile'] as Map<String, dynamic>?) ??
          p;
      for (final k in const ['hourlyRate', 'dailyRate', 'weeklyRate', 'monthlyRate', 'visitRate']) {
        final v = (data[k] as num?)?.toDouble();
        if (v != null && v > 0) return v;
      }
      final s = double.tryParse((data['rate'] ?? '').toString());
      if (s != null && s > 0) return s;
    } catch (e) {
      debugPrint('[PawMap] tarif de base : $e');
    }
    return 0;
  }

  /// v584 — mes propres demandes ouvertes (propriétaire) : bulles « Ma
  /// demande » à leur position (c'est moi, donc position exacte).
  Future<void> _loadMyRequests() async {
    try {
      final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
      if (api == null) return;
      final res = await api.get('/posts/my', requiresAuth: true);
      final list = ((res as Map?)?['posts'] as List?) ?? const [];
      final out = <NearbyRequestPost>[];
      for (final j in list) {
        if (j is! Map) continue;
        if ((j['postType'] ?? 'request').toString() != 'request') continue;
        if ((j['status'] ?? 'open').toString() == 'closed') continue;
        final p = NearbyRequestPost.fromJson(Map<String, dynamic>.from(j));
        if (p.lat != 0 || p.lng != 0) out.add(p);
      }
      _myRequests.assignAll(out);
    } catch (e) {
      debugPrint('[PawMap] mes demandes : $e');
      AppLog655.warn('LOAD_FAILED', screen: 'pawmap', error: e);
    }
  }
  /// v592 — « Vu il y a 5 j » sous le rond d'un ami (dernier signe de vie
  /// connu, `lastSeenAt` de la liste d'amis, tous ses profils). « En ligne »
  /// s'il a été vu il y a moins d'une minute. Vide si inconnu.
  String _friendSeenCaption(Map<String, dynamic> p) {
    final ids = pawMapPersonIds(p);
    DateTime? seen;
    for (final f in _friendController.friends) {
      final o = f.other;
      if (o == null || o.lastSeenAt == null) continue;
      if (!ids.any(o.matchesId)) continue;
      if (seen == null || o.lastSeenAt!.isAfter(seen)) seen = o.lastSeenAt;
    }
    if (seen == null) return '';
    if (DateTime.now().difference(seen).inMinutes < 1) {
      return 'pawmap_time_just_now'.tr;
    }
    return 'pawmap_seen_ago'.tr.replaceAll('{ago}', _timeAgo(seen));
  }

  String _timeAgo(DateTime at) {
    final diff = DateTime.now().difference(at);
    if (diff.inMinutes < 1) return 'pawmap_time_just_now'.tr;
    if (diff.inMinutes < 60) return 'pawmap_time_min_short'.trParams({'n': diff.inMinutes.toString()});
    if (diff.inHours < 24) return 'pawmap_time_hours_short'.trParams({'n': diff.inHours.toString()});
    return 'pawmap_time_days_short'.trParams({'n': diff.inDays.toString()});
  }

  // 607 — _hueForPoi / _hueForReport retirés : plus d'épingle Google de
  // repli (image transparente le temps du dessin, voir PawMapPinCache).

  @override
  Widget build(BuildContext context) {
    // v23.1.300 — Daniel : "quand je fais retour, ça m'ouvre la page amis en
    // direct au lieu de me remettre le menu". Quand on SUIT un ami à la trace
    // (PawMap empilée par-dessus people-live), le 1er retour SORT du suivi et
    // RESTE sur la carte (avec le menu) au lieu de dépiler vers l'écran
    // précédent. Un 2e retour dépile normalement.
    // v552 — Daniel (spec redesign v3, bug critique n°1) : « le bouton retour
    // d'Android ferme l'app quand la carte est en grand ». La carte agrandie
    // est un ÉTAT du même écran, pas une route : le retour tombait donc sur la
    // racine de l'onglet et quittait l'app. Ordre attendu :
    //   retour → sort d'un mode en cours (viseur, suivi)
    //          → sinon réduit la carte agrandie
    //          → sinon comportement système (quitter / dépiler).
    // v586 (précision de Daniel) — au repos, AUCUNE bande derrière la
    // poignée ni derrière le menu : la CARTE va jusqu'en bas de l'écran. Sur
    // l'onglet PawMap seulement, la barre système (3 boutons) devient
    // transparente, sans voile de contraste ; les autres onglets gardent la
    // barre teintée du rôle (v465/v469).
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness:
            _nightMode.value ? Brightness.light : Brightness.dark,
        systemNavigationBarColor: Colors.transparent,
        systemNavigationBarDividerColor: Colors.transparent,
        systemNavigationBarContrastEnforced: false,
        systemNavigationBarIconBrightness:
            _nightMode.value ? Brightness.light : Brightness.dark,
      ),
      child: PopScope(
      canPop: _followUserId == null &&
          _sheetIsLow &&
          !_pickingSpotPos.value &&
          !_pickingRoutePos.value &&
          !_pickingReportPos.value,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) return;
        // v586 — retour avec la feuille ouverte = la ranger.
        if (!_sheetIsLow) {
          unawaited(_sheetTo(PawSheetStop.low));
          return;
        }
        if (_pickingSpotPos.value ||
            _pickingReportPos.value ||
            _pickingRoutePos.value) {
          _pickingSpotPos.value = false;
          _pickingRoutePos.value = false;
          _pickingReportPos.value = false;
          _pickedSpotPos = null;
          if (mounted) setState(() {});
          return;
        }
        if (_followUserId != null) {
          // v604 — retour Android : la caméra lâche la personne et ne la
          // re-suit plus d'elle-même (la demande de suivi reste active).
          _liveMap.declineFollow(_followUserId!);
          _stopFollow();
          return;
        }
      },
      // v584 (lot C du chantier du 24/09) — UNE SEULE GoogleMap.
      //
      // Avant : deux cartes — la « normale » dans le corps du Scaffold et un
      // calque « agrandi » plein écran avec SA propre GoogleMap et SON propre
      // contrôleur (v463/v469). Chaque animation de caméra, chaque recherche
      // de ville, chaque itinéraire devait viser « la bonne » carte, et le
      // suivi d'un ami ne s'arrêtait pas au glissement sur la grande (pas de
      // `onCameraMoveStarted`). La fusion, validée par Daniel (« JE GARDE
      // TOUT ») : la carte occupe TOUT l'écran en permanence (le corps passe
      // derrière la barre d'état et, côté menu, le wrapper est déjà en
      // `extendBody`) ; « agrandir » ne change plus que les COMMANDES posées
      // par-dessus (en-tête, panneau, rails, dock, bouton retour) et masque le
      // menu du bas (`pawMapExpanded`, observé par le wrapper). La GoogleMap
      // n'est donc jamais redimensionnée ni recréée : zéro carte blanche.
      child: Scaffold(
        backgroundColor: AppColors.scaffold(context),
        extendBodyBehindAppBar: true,
        // ⚠️ Mesuré au simulateur (parcours integration_test, 24/09) : le
        // corps du Scaffold reçoit des contraintes LÂCHES ; une Stack qui
        // n'a que des enfants positionnés et des `SizedBox.shrink()` (les
        // Obx éteints) prenait la taille de son plus grand enfant NON
        // positionné : 0 × 0 → carte invisible. `SizedBox.expand` lui impose
        // la taille de l'écran (ce que faisait l'ancien `Expanded`).
        body: SizedBox.expand(
          // v586 — au PREMIER appui, où qu'il soit, les commandes effacées
          // pendant un geste reviennent tout de suite.
          child: Listener(
            onPointerDown: (_) {
              // v603 — premier geste, où qu'il soit : la photo s'en va.
              _cover.dismiss('geste');
              _dropVeil612(); // 612
              _restoreChrome();
            },
            behavior: HitTestBehavior.translucent,
            child: Stack(
          children: [
            // v599 — fond de remplacement SOUS la carte (Oppo A40 : 5 s de
            // zone vide avant les tuiles) : beige clair + pattes discrètes +
            // « Carte en préparation… ». Les tuiles le recouvrent
            // d'elles-mêmes ; aucun voile, aucune minuterie. La carte garde
            // sa clé : elle n'est jamais recréée.
            Positioned.fill(
              key: const ValueKey<String>('pawmap_placeholder'),
              child: Obx(() => PawMapPlaceholder(
                    night: _nightMode.value,
                    roleColor: PawMapLegend.roleColor(
                        _role.isEmpty ? 'owner' : _role),
                  )),
            ),
            // v601 — PHOTO de la dernière carte (enregistrée sur l'appareil),
            // SOUS la vue Google : visible tant que celle-ci n'a rien peint,
            // retirée au premier arrêt de la caméra ou au premier geste.
            // Jamais par-dessus, jamais de minuterie.
            Positioned.fill(
              key: const ValueKey<String>('pawmap_snapshot'),
              child: _buildSnapshotLayer(),
            ),
            // ── LA carte (unique) : toujours premier enfant, toujours à la
            // même place dans l'arbre, avec une clé → jamais recréée.
            // v586 — un vrai geste sur la carte (glisser, pincer) efface
            // les commandes à 35 % ; elles reviennent 1 s après le lâcher.
            Positioned.fill(
              key: const ValueKey<String>('pawmap_google_map'),
              child: Listener(
                onPointerDown: _onMapPointerDown,
                onPointerMove: _onMapPointerMove,
                onPointerUp: _onMapPointerEnd,
                onPointerCancel: _onMapPointerEnd,
                child: _buildGoogleMap(),
              ),
            ),
            // v603 — la photo PAR-DESSUS la carte, le temps que la vue
            // Google peigne ses tuiles (iPhone : fond gris opaque ~0,3 s).
            // Retirée à la carte prête, au 1er geste ou à 800 ms au plus.
            Positioned.fill(
              key: const ValueKey<String>('pawmap_cover_layer'),
              child: _buildLaunchCover(),
            ),
            // 612 (mesuré sur émulateur Android, APK release) — entre la
            // création de la carte et ses premières tuiles, la vue Google
            // est NOIRE (~0,75 s) puis grise (~1 s), bien plus sur un
            // téléphone lent. Android seulement : le fond « Carte en
            // préparation… » (ou la dernière photo) reste PAR-DESSUS jusqu'à
            // la carte prête, au 1er geste, ou 4 s au plus.
            Positioned.fill(
              key: const ValueKey<String>('pawmap_veil612_layer'),
              child: ValueListenableBuilder<bool>(
                valueListenable: _veil612,
                builder: (_, on, __) => IgnorePointer(
                  child: AnimatedOpacity(
                    opacity: on ? 1 : 0,
                    duration: const Duration(milliseconds: 180),
                    onEnd: () {
                      if (!_veil612.value && !_veilGone612 && mounted) {
                        setState(() => _veilGone612 = true);
                      }
                    },
                    child: _veilGone612
                        ? const SizedBox.shrink()
                        : (_snapshot != null
                            ? Image.file(File(_snapshot!.path),
                                fit: BoxFit.cover,
                                gaplessPlayback: true,
                                excludeFromSemantics: true,
                                errorBuilder: (_, __, ___) => _veilPlaceholder612())
                            : _veilPlaceholder612()),
                  ),
                ),
              ),
            ),
            // v596 — Daniel (27/09) : « je veux que ce soit sans attente, sur
            // tous les téléphones, c'est tout ». Le voile de chargement des
            // 594/595 est RETIRÉ : il attendait un « caméra à l'arrêt » que
            // Google n'envoie pas quand la carte ne bouge pas → 5 s d'attente
            // même sur Samsung. La carte s'affiche directement ; le moteur
            // Google reste préparé dès le lancement (main.dart).
            // v592 — mention légale d'OpenStreetMap (obligatoire) quand le
            // fond détaillé est affiché : discrète, au-dessus du logo Google.
            Positioned(
              // v593 — Daniel : « en plein milieu, ça gêne » : collée à droite
              // du logo Google (même ligne), en tout petit.
              // v593 — Daniel : « tout en bas à droite, sous le menu, que ça
              // ne gêne pas » : dans la fine bande entre le menu et la barre
              // du système.
              right: 10,
              bottom: _systemBottomInset(context) + 1,
              child: Obx(() => !_osmActive
                  ? const SizedBox.shrink()
                  : IgnorePointer(
                      child: Container(
                        padding: EdgeInsets.symmetric(horizontal: 5.w, vertical: 1.h),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.72),
                          borderRadius: BorderRadius.circular(4.r),
                        ),
                        child: Text('pawmap592_osm_credit'.tr,
                            style: TextStyle(
                                fontSize: 7.sp,
                                color: PawMapTheme.ink)),
                      ),
                    )),
            ),



            // v456 — POINT ROUGE FIXE au centre (placement précis), pour les
            // viseurs (Paw Spot, Signalement, Itinéraire). La carte bouge SOUS
            // le repère ; à Valider il disparaît et seul l'emoji reste.
            Obx(() => (_pickingSpotPos.value ||
                    _pickingReportPos.value ||
                    _pickingRoutePos.value)
                ? _buildCenterReticle()
                : const SizedBox.shrink()),
            Obx(() => _pickingRoutePos.value
                ? _buildRoutePickerOverlay()
                : const SizedBox.shrink()),
            Obx(() => _pickingSpotPos.value
                ? _buildSpotPickerOverlay()
                : const SizedBox.shrink()),
            Obx(() => _pickingReportPos.value
                ? _buildReportPickerOverlay()
                : const SizedBox.shrink()),

            // ── Rangée des rails (gauche : actions · droite : capsule) ──
            // Baseline FIXE (point 20, v565) : petite carte au-dessus du menu
            // flottant ; carte agrandie au-dessus du dock. Pendant un
            // placement le rail gauche s'efface (ses boutons sont l'action en
            // cours) et la rangée monte pour laisser respirer Annuler/Valider.
            // v584 (25/09) — Daniel : « on avait dit UNE carte, il y a
            // toujours les deux ». Le mode « Agrandir / Réduire » (rangée du
            // haut, dock, bouton Retour, rails décalés — là où les boutons
            // étaient COUPÉS sur son Samsung) est SUPPRIMÉ : une seule carte,
            // un seul rail, une seule feuille, une seule mise en page.
            Obx(() {
              final picking = _pickingSpotPos.value ||
                  _pickingReportPos.value ||
                  _pickingRoutePos.value;
              // v584 — la feuille glissante recouvre les rails dès qu'elle
              // dépasse sa position basse : ils s'effacent (elle porte les
              // mêmes actions), et reviennent quand elle redescend.
              final sheetUp = !picking && _sheetUp.value;
              if (sheetUp) return const SizedBox.shrink();
              return Positioned(
                // 643 — bord à bord : chaque barre porte sa marge de 12
                // (`edgeGap`), sa languette rangée reste touchable au bord.
                left: 0,
                right: 0,
                bottom: _railBottom(context, picking: picking),
                child: _fading(Row(
                  // v561 — Daniel : colonne de gauche alignée sur le BAS de la
                  // capsule de droite (jamais centrée).
                  crossAxisAlignment: CrossAxisAlignment.end,
                  // v587 (point 3) — chaque barre se range hors écran d'un
                  // appui sur sa flèche (languette au bord), état retenu sur
                  // le compte (`pawMap.railCollapsed` / `capsuleCollapsed`).
                  children: [
                    if (!picking)
                      Padding(
                       // 634 — barre ET sa flèche remontent au-dessus du rond.
                       padding: EdgeInsets.only(
                           bottom: _qwLift634(QuickWalkSide3110.left)),
                       child: PawCollapsibleBar(
                        key: _railKey622, // 622 — mesuré : les bulles l'évitent
                        left: true,
                        collapsed: _prefs.railCollapsed,
                        tint: PawMapLegend.roleColor(_role.isEmpty ? 'owner' : _role),
                        role: _role.isEmpty ? 'owner' : _role, // 607 — couleur du menu
                        edgeGap: 12.w,
                        tabBottom: 18.h,
                        onToggle: () => _prefs.update(
                            {'railCollapsed': !_prefs.railCollapsed}),
                        child: _railScroller(_buildMapActionsColumn()),
                      )),
                    const Spacer(),
                    Padding(
                     // 634 — Daniel : « au-dessus du menu, à droite, en dessous
                     // de la barre, que rien ne se touche » : barre + flèche
                     // remontent au-dessus du rond.
                     padding: EdgeInsets.only(
                         bottom: _qwLift634(QuickWalkSide3110.right)),
                     child: PawCollapsibleBar(
                      key: _capsuleKey622, // 622
                      left: false,
                      collapsed: _prefs.capsuleCollapsed,
                      tint: PawMapLegend.roleColor(_role.isEmpty ? 'owner' : _role),
                      role: _role.isEmpty ? 'owner' : _role, // 607 — couleur du menu
                      edgeGap: 12.w,
                      tabBottom: 18.h,
                      onToggle: () => _prefs.update(
                          {'capsuleCollapsed': !_prefs.capsuleCollapsed}),
                      child: _buildMapControlsStack(),
                    )),
                  ],
                )),
              );
            }),

            // ── 631 (PAM-C, monté par PAM-A) — BOUTON « BALADE RAPIDE » ──
            // Rond vert en bas, à portée du pouce, côté choisi dans
            // Profil › Préférences › Ouverture. Les deux barres occupent les
            // coins bas (alignées sur le menu, v589) : le bouton se pose À CÔTÉ
            // de la barre de son bord (largeur mesurée, 622), jamais dessus,
            // jamais sur « Publier » ; il s'efface comme les barres pendant
            // un placement ou quand la feuille est montée.
            Obx(() {
              final picking = _pickingSpotPos.value ||
                  _pickingReportPos.value ||
                  _pickingRoutePos.value;
              if (picking || _sheetUp.value) return const SizedBox.shrink();
              // 633 (Daniel 01/11) — « Les deux » (par défaut) : un rond à
              // gauche pour les gauchers, au-dessus du logo Google, et un à
              // droite À LA MÊME HAUTEUR (même `bottom`).
              final pref = OpenOnPrefs3110.quickWalkSide.value;
              return Positioned.fill(
                child: Stack(
                  children: [
                    for (final side in const [
                      QuickWalkSide3110.left,
                      QuickWalkSide3110.right,
                    ])
                      if (pref.shows(side))
                        QuickWalkButton3110.positioned(
                          context,
                          side: side,
                          // 634 — barre repliée : seule sa languette (≈ 24)
                          // reste à l'écran ; la mesure 622 gardait la largeur
                          // de la barre OUVERTE → les ronds se rejoignaient au
                          // milieu de la carte (capture Daniel 03/11).
                          // 634 — sous la barre de son bord, centré sur
                          // elle, à la hauteur où la barre s'arrêtait.
                          sideInset: _qwSideInset634(side),
                          bottomOverride: _qwBottom634(context),
                          // 632 — même geste que le bouton Balade de la barre.
                          onTap: _onBaladeTap,
                        ),
                  ],
                ),
              );
            }),

            // v589 — la poignée « Options » du bas est RETIRÉE (elle gênait
            // au milieu de la carte) : la roue orange de l'en-tête ouvre la
            // même feuille.

            // ── v584 — FEUILLE GLISSANTE ──
            // Trois positions : basse (poignée + bouton principal), moyenne
            // (« Je cherche », compteur, filtres), haute (actions, calques,
            // abonnements). Posée au-dessus du menu ; absente pendant un
            // placement.
            Obx(() {
              final picking = _pickingSpotPos.value ||
                  _pickingReportPos.value ||
                  _pickingRoutePos.value;
              if (picking) return const SizedBox.shrink();
              return Positioned(
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
                child: _buildSheet(),
              );
            }),

            // ── Zone entre les rails, au-dessus de la feuille ──
            // v584 (25/09) — par priorité : la PILULE DE SUIVI (quand je suis
            // quelqu'un en direct : photo, « en direct · 12 s », chevron →
            // feuille Suivre / Arrêter / Itinéraire / Message — plus aucune
            // barre violette en haut), sinon le bandeau d'itinéraire, sinon
            // la carte « Autour de vous ». Jamais pendant un placement.
            Obx(() {
              final picking = _pickingSpotPos.value ||
                  _pickingReportPos.value ||
                  _pickingRoutePos.value;
              if (picking) return const SizedBox.shrink();
              // v584 (25/09, vu au parcours Samsung) : la feuille montée
              // recouvrait le bandeau d'itinéraire (« 9,5 km · Étapes »
              // posé sur « Calques ») → cette zone s'efface avec les rails
              // dès que la feuille dépasse sa position basse.
              final sheetUp = _sheetUp.value;
              if (sheetUp) return const SizedBox.shrink();
              if (_followUserId != null) {
                return Positioned(
                  left: 72.w,
                  right: 62.w,
                  bottom: _menuInset(context) + _sheetPeekPx + 10.h,
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    // 613 — « Rejoindre john · 350 m · 4 min à pied »
                    if (_joining613 && _routePolylines.isNotEmpty) ...[
                      _buildJoinBanner613(),
                      SizedBox(height: 8.h),
                    ],
                    Center(child: _buildFollowPill()),
                  ]),
                );
              }
              if (_routePolylines.isEmpty) {
                return Positioned(
                  left: 72.w,
                  right: 62.w,
                  bottom: _menuInset(context) + _sheetPeekPx + 8.h,
                  child: _fading(_buildAroundYouCard()),
                );
              }
              // Bandeau d'itinéraire : entre les deux rails.
              return Positioned(
                left: 12.w,
                right: 12.w,
                bottom: _menuInset(context) + _sheetPeekPx + 16.h,
                child: Center(
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: 52.w),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: _buildDirectionsBanner(),
                    ),
                  ),
                ),
              );
            }),

            // v585 — voile blanc chaud (encre en sombre) derrière la barre
            // d'état : ses icônes ne se mélangent plus à la carte. Ne capte
            // aucun toucher.
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              height: math.max(MediaQuery.of(context).viewPadding.top, 28) + 18,
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        (PawMapTheme.isDark(context)
                                ? const Color(0xFF210702)
                                : const Color(0xFFFFFAF1))
                            .withValues(alpha: 0.82),
                        (PawMapTheme.isDark(context)
                                ? const Color(0xFF210702)
                                : const Color(0xFFFFFAF1))
                            .withValues(alpha: 0.0),
                      ],
                    ),
                  ),
                ),
              ),
            ),

            // 607 (BOB/Daniel 02/10) — rappel discret « N peluches près de
            // toi », posé à côté du bouton Balade, hors Balade seulement.
            ValueListenableBuilder<Rect?>(
              valueListenable: _baladeRect607,
              builder: (context, rect, _) => Obx(() {
                final show = pawPlushHintVisible(
                  loggedIn: _viewerLoggedIn,
                  walking: _liveMap.broadcasting.value,
                  layerShown: _plush.shown.value,
                  count: _plush.nearbyCount.value,
                  closedToday: _plushHintClosed607.value,
                );
                final picking = _pickingSpotPos.value ||
                    _pickingReportPos.value ||
                    _pickingRoutePos.value;
                final size = MediaQuery.sizeOf(context);
                // Bouton hors écran (barre repliée) : pas de rappel orphelin.
                if (!show ||
                    picking ||
                    rect == null ||
                    rect.left < 0 ||
                    rect.right > size.width ||
                    rect.top < 0 ||
                    rect.bottom > size.height) {
                  return const SizedBox.shrink();
                }
                final onRight = rect.center.dx > size.width / 2;
                const gap = 14.0;
                final maxW = math.min(
                    214.0,
                    (onRight ? rect.left : size.width - rect.right) - gap - 8);
                if (maxW < 120) return const SizedBox.shrink();
                return Positioned(
                  top: rect.center.dy - 24,
                  right: onRight ? size.width - rect.left + gap : null,
                  left: onRight ? null : rect.right + gap,
                  child: PawPlushHint(
                    count: _plush.nearbyCount.value,
                    accent: pawMenuPaletteFor(_role).top,
                    dark: PawMapTheme.isDark(context),
                    maxWidth: maxW,
                    onTap: () => unawaited(_openLiveSheet()),
                    onClose: () {
                      pawPlushHintClose();
                      _plushHintClosed607.value = true;
                    },
                  ),
                );
              }),
            ),

            // ── Haut de l'écran : l'en-tête flottant SEUL (logo, titre,
            // « ? », recherche, rafraîchir). Daniel (25/09, point 12) : plus
            // aucune pastille d'état posée sur les boutons — « visible par
            // tes amis seulement », le partage en direct et le suivi vivent
            // dans la feuille (ligne d'état) ou en pilule entre les rails.
            // Masqué pendant un placement (la bulle d'aide doit rester seule).
            Obx(() {
              final picking = _pickingSpotPos.value ||
                  _pickingReportPos.value ||
                  _pickingRoutePos.value;
              if (picking) return const SizedBox.shrink();
              return Positioned(
                top: 0,
                left: 0,
                right: 0,
                // v585 (Daniel, Samsung : « en haut à gauche c'est recouvert,
                // l'icône ») — jamais contre la barre d'état : au moins 28 dp
                // même si le téléphone annonce moins (voile : voir plus haut).
                child: SafeArea(
                  bottom: false,
                  minimum: const EdgeInsets.only(top: 28),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Column(
                        key: _topAreaKey,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          _fading(_buildFloatingHeader()),
                          // v587 (point 1a) — la pilule « ● Direct » sous le
                          // logo PawMap, pour les 3 profils.
                          // v604 — Daniel (30/09) : « remettre le bouton
                          // Direct qu'il y avait en haut à gauche ». Elle
                          // COEXISTE avec le drapeau Balade de la barre de
                          // droite (`PawWalkBadge`) : même vérité
                          // (`LiveMapService.broadcasting`).
                          if (pawMapShowsDirectPill(_role))
                            Align(
                              alignment: Alignment.centerLeft,
                              child: Padding(
                                padding: EdgeInsets.fromLTRB(12.w, 8.h, 12.w, 0),
                                child: Row(mainAxisSize: MainAxisSize.min, children: [
                                  _fading(Obx(() {
                                  final live = _liveMap.broadcasting.value;
                                  // 632 — horloge commune (pilule, barre, rond).
                                  final DateTime clock = _liveMap.liveNow.value;
                                  return PawMapDirectPill(
                                    now: () => clock,
                                    key: const ValueKey<String>('pawmap_direct_pill'),
                                    live: live,
                                    followers: live ? _liveMap.myFollowers.value : 0,
                                    elsewhere: !live && _liveMap.liveElsewhere.value,
                                    following:
                                        _liveMap.followingUserId.value != null,
                                    startedAt: _liveMap.sessionStartedAt.value,
                                    // 607 — tant que le serveur n'a pas confirmé.
                                    connecting: live && !_liveMap.serverConfirmed.value,
                                    noGps: live &&
                                        _liveMap.liveStatus.value ==
                                            LiveShareStatus.lost &&
                                        _liveMap.myLivePosition.value == null,
                                    onTap: () => unawaited(_onBaladeTap()),
                                    // 610 — « 1 te suit » → QUI me suit.
                                    onFollowersTap: () =>
                                        unawaited(_openLiveSheet(focusFollowers: true)),
                                    onLongPress: () => _showCapsuleHelp('direct'),
                                  );
                                })),
                                  // 607 — peluche la plus proche, sur la MÊME ligne
                                  // (ne pousse pas les barres vers le bas).
                                  // 614 — mesuré sur iPhone SE (375 dp) : « En balade
                                  // · 2 min » + « 1,6 km · 1/2 attrapée » débordait de
                                  // 19 dp (pilule rognée au bord). Elle se réduit
                                  // légèrement au lieu de sortir de l'écran.
                                  Flexible(
                                    child: FittedBox(
                                      fit: BoxFit.scaleDown,
                                      alignment: Alignment.centerLeft,
                                      child: _buildNearestPlushPill(),
                                    ),
                                  ),
                                  // 655 (audit 19) — « Demandes près de moi (N) »
                                  // sur la MÊME ligne que Direct (ne pousse ni
                                  // les barres ni la carte).
                                  Flexible(
                                    child: FittedBox(
                                      fit: BoxFit.scaleDown,
                                      alignment: Alignment.centerLeft,
                                      child: _fading(_buildRequestsNear655()),
                                    ),
                                  ),
                                ]),
                              ),
                            ),
                          // v590 — « ma mère ne voit personne » : des filtres
                          // enregistrés sur son compte cachaient les gens sans
                          // rien dire. Dès qu'un filtre cache des personnes :
                          // « Filtres actifs · Tout afficher », un appui remet tout.
                          Obx(() {
                            final hidden = _filtersHidePeople;
                            final shown = _filtersBannerShown.value;
                            if (!hidden || !shown || !_viewerLoggedIn) {
                              return const SizedBox.shrink();
                            }
                            return Align(
                              alignment: Alignment.centerLeft,
                              child: Padding(
                                padding: EdgeInsets.fromLTRB(12.w, 6.h, 12.w, 0),
                                child: _fading(PawPressable(
                                  key: const ValueKey<String>('pawmap_filters_active'),
                                  label: 'pawmap590_filters_active'.tr,
                                  onTap: () {
                                    _availableTodayOnly.value = false;
                                    _verifiedOnly.value = false; // 609
                                    _setAllSee(true);
                                  },
                                  child: Container(
                                    padding: EdgeInsets.fromLTRB(10.w, 6.h, 12.w, 6.h),
                                    decoration: BoxDecoration(
                                      color: PawMapTheme.panelOn(context),
                                      borderRadius: BorderRadius.circular(999),
                                      border: Border.all(color: PawMapTheme.accent, width: 1.4),
                                      boxShadow: [
                                        BoxShadow(
                                          color: PawMapTheme.accent.withValues(alpha: 0.22),
                                          blurRadius: 10,
                                          offset: const Offset(0, 3),
                                        ),
                                      ],
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.filter_alt_rounded,
                                            size: 15.sp, color: PawMapTheme.accent),
                                        SizedBox(width: 5.w),
                                        Text(
                                          'pawmap590_filters_active'.tr,
                                          style: PawMapTheme.fontOn(context,
                                              size: 11.5.sp, weight: FontWeight.w700),
                                        ),
                                        SizedBox(width: 6.w),
                                        Text(
                                          'pawmap590_show_all'.tr,
                                          style: PawMapTheme.font(
                                              size: 11.5.sp,
                                              weight: FontWeight.w800,
                                              color: PawMapTheme.accent),
                                        ),
                                      ],
                                    ),
                                  ),
                                )),
                              ),
                            );
                          }),
                          // 661 (Daniel 09/12, règle b) — carte « À faire »
                          // UNIQUE quand une action attend et que la personne
                          // a choisi elle-même d'ouvrir sur la PawMap. Dans la
                          // zone MESURÉE : les rails et la feuille se placent
                          // dessous, rien n'est masqué. Rien sinon (son propre
                          // Obx lit des observables réels).
                          TodoCard661.auto(
                            key: const ValueKey<String>('pawmap_todo661'),
                            role: _role.isEmpty ? 'owner' : _role,
                            dense: true,
                            padding: EdgeInsets.fromLTRB(12.w, 8.h, 12.w, 0),
                          ),
                        ],
                      ),
                      // v590 — handoff §4 : la CARTE FOCUS, fixe en haut entre
                      // les deux barres (hors de la zone mesurée : les barres
                      // ne rétrécissent pas quand elle apparaît).
                      Obx(() {
                        final f = _focusCard.value;
                        if (f == null) return const SizedBox.shrink();
                        return Padding(
                          padding: EdgeInsets.fromLTRB(66.w, 8.h, 66.w, 0),
                          child: _fading(PawFocusCard(
                            info: f,
                            onClose: () => _clearFocus(restore: true),
                          )),
                        );
                      }),
                      // 610 — « X veut être ton ami · Accepter · Refuser » :
                      // une demande à la fois, refermable, jamais rouverte
                      // dans la session ; hors placement et sans carte focus.
                      Obx(() {
                        _friendReqRev610.value;
                        final req = pawNextFriendRequest610(
                            _friendController.incomingRequests);
                        if (req == null ||
                            !_viewerLoggedIn ||
                            _focusCard.value != null) {
                          return const SizedBox.shrink();
                        }
                        return Padding(
                          padding: EdgeInsets.fromLTRB(66.w, 8.h, 66.w, 0),
                          child: _fading(PawFriendRequestCard610(
                            request: req,
                            onAccept: () => _acceptFriendReq610(req),
                            onDecline: () => _declineFriendReq610(req),
                            onOpen: () => _openFriendReqSheet610(req),
                            onClose: () {
                              PawFriendReqSession610.closed = true;
                              _friendReqRev610.value++;
                            },
                          )),
                        );
                      }),
                      // 09/12 (PAM, lot G) — « Nouvelle promenade près de toi · Voir »
                      // (gardien / promeneur) ; candidats de MON annonce
                      // sélectionnée : légende + filtre « Candidats (n) » + liste.
                      Obx(() {
                        _sig0912.rev.value;
                        final bool banner = _sig0912.bannerIds.isNotEmpty;
                        final bool cand = _sig0912.candActive;
                        if (!_viewerLoggedIn || (!banner && !cand)) {
                          return const SizedBox.shrink();
                        }
                        final cands = _sig0912.cands;
                        return Padding(
                          padding: EdgeInsets.fromLTRB(66.w, 8.h, 66.w, 0),
                          child: Column(mainAxisSize: MainAxisSize.min, children: [
                            if (banner)
                              PawNewReqBanner0912(
                                text: _sig0912.bannerText(),
                                role: _role,
                                walking: _sig0912.bannerWalking,
                                onOpen: () => unawaited(_openNew0912()),
                                onClose: _sig0912.closeBanner,
                              ),
                            if (banner && cand) SizedBox(height: 6.h),
                            if (cand)
                              _fading(PawCandBar0912(
                                count: cands.length,
                                withoutPos: cands.where((c) => !c.hasPos).length,
                                filterOn: _sig0912.candOnly.value,
                                loading: _sig0912.candLoading.value,
                                onFilter: _sig0912.toggleCandOnly,
                                onList: () => _openCands0912(cands.toList(),
                                    title: 'ps0912_cand_list_title'.tr),
                                onClose: _sig0912.clearSelection,
                              )),
                          ]),
                        );
                      }),
                      // 09/12 (lot H) — direct d'une PROMENADE réservée :
                      // « Lancer le direct » / « En direct » / « Voir le direct »
                      // (views/map/pawmap_live_walk0912.dart).
                      _fading(PawMapLiveWalk0912(
                          role: _viewerLoggedIn ? _role : '')),
                    ],
                  ),
                ),
              );
            }),

            // ── v584 — découverte guidée (3 bulles, 3 premiers lancements) ──
            // En DERNIER : la bulle passe au-dessus de l'en-tête et de la
            // rangée Partager/Agrandir (au parcours simulateur, la rangée la
            // recouvrait et cachait son texte).
            if (_coachStep >= 0)
              PawMapCoach(
                step: _coachStep,
                onNext: _coachNext,
                onDone: _coachDone,
              ),
          ],
          ),
          ),
        ),
      ),
      ),
    );
  }

  // ─── v586 — la carte s'efface quand on la manipule (point 5) ────────────

  // v590 — handoff §7 : retour 250 ms après la fin du geste.
  final PawChromeFade _fade =
      PawChromeFade(returnAfter: const Duration(milliseconds: 250));

  /// Jamais pendant un placement (viseur) ni un suivi.
  bool get _fadeAllowed =>
      !_pickingSpotPos.value &&
      !_pickingReportPos.value &&
      !_pickingRoutePos.value &&
      _followUserId == null;

  /// v587 — vrai geste sur la carte (glisser > 12 px, pincer).
  final PawMapDragWatch _dragWatch = PawMapDragWatch();

  /// v593 — Daniel : « quand je zoome et je cherche un point, ça me renvoie à
  /// ma position ». Le 1er fix GPS peut arriver jusqu'à ~23 s après
  /// l'ouverture (_bootstrap) et recentrait la carte même si l'utilisateur
  /// l'avait déjà déplacée ou zoomée. Dès le 1er geste, plus de recentrage
  /// automatique au démarrage.
  bool _userMovedMap = false;

  /// v605 — mode « me suivre » : la caméra suit MA position pendant ma
  /// balade. Allumé par le départ de la balade et le bouton « Ma position »,
  /// éteint par tout geste / fiche / ami montré ([_holdCamera]).
  bool _meFollowCamera = false;

  /// v605 — la caméra appartient désormais à l'utilisateur : aucun
  /// recentrage automatique sur « Moi » (voir pawmap_camera605.dart).
  void _holdCamera() {
    _userMovedMap = true;
    _lastGestureAt = DateTime.now();
    _meFollowCamera = false;
  }

  /// 610 (03/10) — un ZOOM (pincer, boutons + / −) n'est pas un déplacement :
  /// il compte comme geste pour le recentrage du démarrage, sans couper le
  /// suivi de la caméra (ami suivi ou ma Balade).
  void _markZoomGesture() {
    _userMovedMap = true;
    _lastGestureAt = DateTime.now();
    // 612 — pendant l'animation du zoom (+ / −), la caméra du suivi ne la
    // coupe pas : elle attend 700 ms (zoomer garde le centre = la personne).
    if (_followUserId != null) {
      final until = DateTime.now().add(const Duration(milliseconds: 700));
      if (_followHoldUntil == null || _followHoldUntil!.isBefore(until)) {
        _followHoldUntil = until;
      }
      _armRecenter612(const Duration(milliseconds: 700));
    }
  }

  /// v605 — bouton « Ma position » : la caméra revient à moi (et me suit
  /// pendant ma balade).
  Future<void> _onMyPositionButton() async {
    // 612 — critère 1 du §0 : pendant un SUIVI, le bouton de recentrage
    // revient sur la personne suivie, AU MÊME ZOOM (avant : sur moi, puis
    // le suivi tirait la caméra ailleurs).
    if (_followUserId != null) {
      _resumeFollow();
      return;
    }
    _userMovedMap = false;
    _friendFocusRequested = false;
    _explicitStart = false;
    _meFollowCamera = _liveMap.broadcasting.value;
    await _recenterOnUser();
  }

  /// v594 — Daniel : « au début, quand je me connecte, ça revient DEUX fois
  /// sur ma position si je ne touche pas l'écran 5 s ». Après la connexion,
  /// l'écran PawMap est reconstruit (nouvel état → 2e `_bootstrap`) : le
  /// drapeau `_userMovedMap` repartait à faux et la carte revolait sur moi.
  /// Mémoire de l'APPLI (pas de l'écran) : dernier recentrage automatique et
  /// dernier geste. Un recentrage automatique a lieu une fois ; on ne le
  /// refait que si je suis à plus de 300 m de là et sans geste depuis.
  static DateTime? _autoRecenterAt;
  static LatLng? _autoRecenterTarget;
  static DateTime? _lastGestureAt;

  static bool shouldAutoRecenter(LatLng target, {DateTime? now}) =>
      pawMapShouldAutoRecenterAgain(
        now: now ?? DateTime.now(),
        lastAutoAt: _autoRecenterAt,
        lastAutoKmFromTarget: _autoRecenterTarget == null
            ? null
            : pawMapDistanceKm(_autoRecenterTarget!, target),
        lastGestureAt: _lastGestureAt,
      );

  void _onMapPointerDown(PointerDownEvent e) {
    // v601 — premier geste : la photo de lancement s'en va.
    if (_snapshotShown.value) _snapshotShown.value = false;
    if (_dragWatch.down(e.position)) {
      _holdCamera();
      if (_focusCard.value != null) _clearFocus();
    }
    // 610 — pincer = zoomer : plus de recentrage automatique au démarrage,
    // mais ni le suivi d'un ami ni « me suivre » ne s'arrêtent.
    if (_dragWatch.pinching) _markZoomGesture();
    _fade.down(e.position, allowed: _fadeAllowed);
  }

  void _onMapPointerMove(PointerMoveEvent e) {
    if (_dragWatch.move(e.position)) {
      _holdCamera();
      // v590 — début de déplacement : le focus s'annule (handoff §2).
      if (_focusCard.value != null) _clearFocus();
    }
    _fade.move(e.position, allowed: _fadeAllowed);
  }

  void _onMapPointerEnd(PointerEvent e) {
    final wasPinch = _dragWatch.pinching;
    final moved = _dragWatch.moved;
    _dragWatch.end();
    if (!_dragWatch.active) {
      if (wasPinch || !moved) {
        // 610 — Daniel : « si je zoome, je veux suivre la personne dans le
        // zoom que je veux ». Après un ZOOM (ou un simple appui), aucune
        // attente : la caméra recolle tout de suite à l'ami, au nouveau zoom.
        _followHoldUntil = null;
        _recenterOnFollowedNow();
      } else {
        // Un doigt a fait GLISSER la carte : on la laisse 3 s, puis elle
        // recolle d'elle-même (le suivi ne se met jamais en pause).
        _followHoldUntil = DateTime.now().add(_followHoldAfterLift);
        _armRecenter612(_followHoldAfterLift); // 612
      }
    }
    _fade.end();
  }
  void _restoreChrome() => _fade.restore();

  /// Enveloppe d'une commande posée sur la carte : 35 % pendant un geste
  /// (fondu 150 ms), 100 % sinon. Reste touchable.
  // v590 — handoff §7 : opacité 0,2 pendant un geste, fondu 300 ms.
  Widget _fading(Widget child) => Obx(() => AnimatedOpacity(
        opacity: _fade.faded.value ? 0.2 : 1,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
        child: child,
      ));

  /// v584 — ligne de base (depuis le bas) de la rangée des rails : au-dessus
  /// de la feuille glissante en position basse ; 284 pendant un placement
  /// (au-dessus de la carte Annuler/Valider). Une seule mise en page (25/09).
  /// 634 — hauteur libérée sous une barre pour le rond « Balade » de ce bord
  /// (0 si le rond n'y est pas). Lu dans un Obx : suit les préférences.
  double _qwLift634(QuickWalkSide3110 side) {
    OpenOnPrefs3110.load();
    if (!OpenOnPrefs3110.quickWalkVisible.value) return 0;
    // 634b (Daniel 03/11 : « la barre de gauche et la flèche de gauche ne
    // sont pas en face ») — les DEUX barres remontent ensemble dès qu'un rond
    // est posé, quel que soit son côté : barres et flèches restent alignées.
    // 634 — Daniel : « que rien ne se touche » : la barre commence au-dessus
    // du rond ET de ses feuilles/pattes (halo), plus 6 d'air.
    final double top = _qwBottom634(context) +
        kQuickWalkSize3110 +
        kQuickWalkHalo0311 +
        6;
    return math.max(0.0, top - _railBottom(context, picking: false));
  }

  /// 634 — bas du rond : juste au-dessus de la pilule du menu, à la hauteur
  /// du logo Google (le rond de gauche se pose au-dessus de lui
  /// au-dessus du bord de la pilule, 40 : le logo fait ~18 pt). Hors onglets : au-dessus de la barre
  /// système, comme les barres.
  double _qwBottom634(BuildContext context) {
    final double sys = _systemBottomInset(context);
    if (_tabBarLift(context) > 0) return sys + 26;
    return pawTabBarUsefulHeight(sys) + 40;
  }

  /// 634 — distance au bord : le rond est centré sous sa barre (barre
  /// ouverte), sinon au bord comme les barres (12).
  double _qwSideInset634(QuickWalkSide3110 side) {
    final bool left = side == QuickWalkSide3110.left;
    final bool collapsed =
        left ? _prefs.railCollapsed : _prefs.capsuleCollapsed;
    final double w = left ? _railRect622.width : _capsuleRect622.width;
    final double edge = 12.w;
    if (collapsed || !(w > 4) || w > 120) return edge;
    return math.max(4.0, edge + (w - kQuickWalkSize3110) / 2);
  }

  double _railBottom(BuildContext context, {required bool picking}) {
    if (picking) {
      return 284.h - _tabBarLift(context) + _systemBottomInset(context);
    }
    // v589 — Daniel : « on regagne toute la bande du bas, baisse un peu les
    // barres ». La languette « Options » (qui réservait `_sheetPeekPx` au-dessus
    // du menu) est partie : les deux barres descendent juste au-dessus du menu.
    // Elles sont sur les bords, la patte du menu est au centre : aucun contact.
    return _menuInset(context) + 12.h;
  }

  /// v584 — en-tête flottant de la petite carte (remplace l'AppBar : la carte
  /// passe dessous, il ne la redimensionne jamais). Logo patte-épingle dans
  /// sa tuile (v573/v575), titre Poppins, recherche de ville, rafraîchir.
  Widget _buildFloatingHeader() {
    return Padding(
      padding: EdgeInsets.fromLTRB(12.w, 6.h, 12.w, 0),
      child: Row(
        children: [
          // v590 — handoff §3.5 : l'icône de l'app (et ses doigts animés)
          // dans une pastille de verre, « Paw » à la couleur du texte et
          // « Map » en dégradé rouge-orange.
          // 666 — écran étroit (320 pt) : la pastille se resserre au lieu de
          // pousser les quatre ronds hors de l'écran.
          Expanded(
            child: Align(
              alignment: Alignment.centerLeft,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Container(
            height: 50,
            padding: const EdgeInsets.fromLTRB(5, 5, 14, 5),
            decoration: BoxDecoration(
              color: PawMapTheme.isDark(context)
                  ? const Color(0xE0210702)
                  : const Color(0xE6FDF6EE),
              borderRadius: BorderRadius.circular(25),
              border: Border.all(
                color: PawMapTheme.isDark(context)
                    ? Colors.white.withValues(alpha: 0.08)
                    : const Color(0xFF942905).withValues(alpha: 0.08),
              ),
              boxShadow: [
                BoxShadow(
                  color: AppColors.shadow(0.30),
                  blurRadius: 22,
                  spreadRadius: -10,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const PawMapHeaderBadge(size: 40),
                const SizedBox(width: 8),
                Text(
                  'Paw',
                  style: GoogleFonts.poppins(
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.6,
                    color: PawMapTheme.isDark(context)
                        ? const Color(0xFFFFEDE1)
                        : const Color(0xFF210702),
                  ),
                ),
                ShaderMask(
                  blendMode: BlendMode.srcIn,
                  shaderCallback: (r) => const LinearGradient(
                    colors: [Color(0xFFFE8039), Color(0xFFD22828)],
                  ).createShader(r),
                  child: Text(
                    'Map',
                    style: GoogleFonts.poppins(
                      fontSize: 20,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.6,
                      color: Colors.white,
                    ),
                  ),
                ),
              ],
            ),
          ),
              ),
            ),
          ),
          // v23.1.189 — recherche de ville (loupe) + mettre à jour (v554 :
          // spinner à la place du bouton pendant le rechargement).
          // v584 — « ? » : la légende en images (Daniel : « que les gens
          // comprennent ce qu'ils font »).
          _headerRoundButton(
            key: const ValueKey<String>('pawmap_header_legend'),
            icon: PawSymbols.help,
            label: 'pawmap_legend_btn'.tr,
            onTap: _openLegend,
          ),
          const SizedBox(width: 1), // 623 — écart 7 entre les ronds (3 + 1 + 3)
          _headerRoundButton(
            key: const ValueKey<String>('pawmap_header_search'),
            icon: PawSymbols.search,
            label: 'pawmap_search_city'.tr,
            onTap: _onSearchCity,
          ),
          const SizedBox(width: 1),
          Obx(() => _refreshing.value
              ? PawRoleButton2610(
                  role: _role.isEmpty ? 'owner' : _role,
                  icon: PawSymbols.refresh,
                  label: 'pawmap_appbar_refresh'.tr,
                  busy: true,
                  onTap: () {},
                )
              : _headerRoundButton(
                  key: const ValueKey<String>('pawmap_header_refresh'),
                  icon: PawSymbols.refresh,
                  label: 'pawmap_appbar_refresh'.tr,
                  onTap: _manualRefresh,
                )),
          // v589 — Daniel : « le bouton flottant Options gêne quand on dézoome,
          // il est au milieu : le mettre en haut à droite, icône paramètres
          // style iPhone, même orange, à droite du bouton actualiser ».
          const SizedBox(width: 1),
          // v591 — pastille tant qu'un filtre cache des personnes.
          Obx(() => _headerRoundButton(
                key: const ValueKey<String>('pawmap_header_options'),
                icon: PawSymbols.settings,
                label: 'pawmap589_options'.tr,
                badge: _filtersHidePeople && _viewerLoggedIn
                    ? const PawJewelDot()
                    : null,
                onTap: () => unawaited(_sheetTo(PawSheetStop.high)),
              )),
        ],
      ),
    );
  }

  /// Bouton rond de l'en-tête flottant : verre blanc (anthracite en sombre),
  /// icône à l'orange de la marque, ombre douce.
  Widget _headerRoundButton({
    Key? key,
    required IconData icon,
    required String label,
    required VoidCallback onTap,
    Widget? badge,
  }) {
    // v590 — handoff §3.1/§3.2 : les 4 boutons du haut à droite sont des
    // « bijoux » rouges de 40 dp pour les 3 rôles (?, loupe, actualiser,
    // réglages), icônes Material Symbols pleines.
    // 623 (maquette 26/10, README §4) — 38 pt, fond PLEIN couleur du rôle
    // actif (#f23b16 / #1a6cff / #12b350), contour blanc 1,5, icône 19.
    return PawRoleButton2610(
      key: key,
      role: _role.isEmpty ? 'owner' : _role,
      icon: icon,
      label: label,
      badge: badge,
      onTap: onTap,
    );
  }

  /// v584 — LA GoogleMap unique (voir `build`). Un seul contrôleur
  /// (`_mapCtl`), un seul jeu de rappels, mêmes couches quel que soit le
  /// mode (normal / agrandi).
  Widget _buildGoogleMap() {
    return Obx(() {
      // Dépendances observées : la carte se reconstruit quand une couche
      // change vraiment (listes, interrupteurs, tick du halo, bitmaps prêts).
      _poiController.visiblePois.length;
      _reportController.reports.length;
      _showPois.value;
      _showReports.value;
      // v23.1 part 123 — tick halo (~1,7 fps) : la pulsation reste fluide.
      _haloPhase.value;
      _camIdleRev.value;
      _liveMap.presence.length; // 616 — point en ligne / hors ligne en direct
      // v23.1.163 — providers + interrupteur (sinon aucun halo à l'arrivée).
      _nearbyProviders.length;
      _showProviders.value;
      // v550 — couche MONDE ; v551 — filtre par type.
      _worldMembers.length;
      _memberRoles.length;
      // v23.1.353 — couche PawSpot.
      _showPawSpots.value;
      _pawSpotController.spots.length;
      // v23.1 part 248 — famille / amis (halo violet dès que la liste arrive).
      _friendController.familyMembers.length;
      _friendController.friends.length;
      // v584 — une épingle ou une photo finit de se dessiner → on la pose.
      _pins.rev.value;
      _myRequests.length;
      _availableTodayOnly.value;
      _verifiedOnly.value; // 609
      // 610 — demandes d'amis reçues (badge sur l'épingle).
      _friendController.incomingRequests.length;
      _friendReqRev610.value;
      // v590 — tracé de balade animé (focus + ma balade).
      _focusCard.value;
      _liveMap.myTrail.length;
      _liveMap.friendTrails.length;
      // 607 — mini-peluches (liste + réglage).
      _plush.items.length;
      _plush.shown.value;
      _glideTick612.value; // 612 — la photo suivie glisse
      _rev2610.value; // 623 — ressort / éclatement / pouls
      _sig0912.rev.value; // 09/12 (lot G) — « Nouveau », candidats
      _waveRev639.value; // 639 — onde PawFollow
      // v552 — mode nuit.
      final night = _nightMode.value;
      return GoogleMap(
        // v585 — jamais la barre native « ouvrir dans Google Maps » (Daniel :
        // « nos concurrents » ; Android : « Google Maps n'est pas installée »).
        mapToolbarEnabled: false,
        initialCameraPosition: CameraPosition(
          target: _currentCenter,
          zoom: _zoomLevel,
        ),
        onMapCreated: (c) {
          pawMap603Log('onMapCreated');
          if (!_mapCtl.isCompleted) _mapCtl.complete(c);
          if (kDebugMode) PawMapScreen.debugMapController616 = c; // 616
          if (kDebugMode) PawMapScreen.debugNight2610 = (v) => _nightMode.value = v; // 623
          // 616 — premier sondage de présence peu après l'arrivée des listes.
          Timer(const Duration(seconds: 8), () => unawaited(_pollPresence616()));
          // v23.1 part 213 — centre initial demandé (alerte, ami, lien) :
          // on y va tout de suite, avant le recentrage GPS.
          final lat = widget.initialLat;
          final lng = widget.initialLng;
          if (lat != null && lng != null) {
            // v23.1.263 — ouverture en mode suivi : zoom au plus près.
            final z = (widget.focusUserId ?? '').isNotEmpty
                ? _followZoom
                : 16.0;
            c.animateCamera(
              CameraUpdate.newCameraPosition(
                CameraPosition(target: LatLng(lat, lng), zoom: z),
              ),
            );
          }
        },
        // v23.1.363 — mode viseur : TAPER la carte place le pin exactement
        // là (spot, signalement, destination d'itinéraire).
        onTap: (latLng) {
          if (_pickingSpotPos.value ||
              _pickingReportPos.value ||
              _pickingRoutePos.value) {
            setState(() => _pickedSpotPos = latLng);
            return;
          }
          // 623 (maquette 26/10) — appui sur la carte vide : bulle masquée,
          // groupe refermé, caméra remise comme avant.
          if (_spider2610 != null) {
            _closeSpider2610();
          } else if (_focusCard.value != null || _focusTapId != null) {
            _clearFocus(restore: true);
            _selectedNearbyId = null;
            _rev2610.value++;
          }
        },
        onCameraMove: _onCameraMove,
        // v23.1.263 — un geste MANUEL coupe le suivi (sauf si c'est nous qui
        // recentrons : `_suppressFollowAutoStop`). Valait seulement sur la
        // petite carte avant la fusion ; vaut partout désormais.
        // v587 — plus rien ici : un recentrage de Google Maps (appui sur le
        // rond de l'ami, marge qui change) n'est pas un geste et mettait le
        // suivi « en pause » tout seul. La pause vient du VRAI geste (glisser
        // > 12 px ou pincer), lu par `_onMapPointer*` (PawMapDragWatch).
        onCameraIdle: _scheduleReload,
        // 612 — UNE position par personne : le point bleu natif de Google
        // doublait « Moi » (et restait seul quand « Moi » s'écarte de la
        // personne suivie). Gardé seulement tant que « Moi » n'est pas posé.
        // 649 — et jamais pendant l'écran « Demande publiée » : ce point
        // bleu ouvre la fenêtre système « position » avant les notifications.
        myLocationEnabled: pawNativeDotEnabled649(
            hasMe: _userPosition != null,
            debugOff: PawMapScreen.debugNoNativeDot625,
            deferred: LocationService.deferPrompt649),
        // v23.1 part 68 — nos propres commandes (capsule droite).
        myLocationButtonEnabled: false,
        zoomControlsEnabled: false,
        // v584 — le logo Google et les cibles de caméra évitent le menu du
        // bas ET la feuille en position basse (vu au parcours Samsung : le
        // logo passait sous la feuille) : la carte, elle, ne change pas de
        // taille.
        // v585 — et le logo Google (mention légale du SDK, à laisser
        // VISIBLE) sort de sous le rail gauche : décalé à sa droite.
        // v593 — Daniel : « le logo Google en bas à gauche, pas au milieu, et
        // qu'il ne touche ni la patte ni les boutons ni derrière le menu » :
        // posé dans l'espace libre sous la barre de gauche, juste au-dessus du
        // menu (la réserve `_sheetPeekPx` de l'ancienne languette ne sert plus).
        // (la barre de gauche descend jusqu'au menu : le logo se place juste
        // à sa droite, vérifié au banc d'essai.)
        // v594 — Daniel : « Google en bas à gauche, sous le menu ». Sous la
        // pilule il n'y a que 6 dp : le logo y serait caché (interdit par
        // Google, qui exige qu'il reste visible). Il se pose donc au plus
        // bas possible : juste au-dessus du BORD GAUCHE de la pilule (la
        // patte ne dépasse qu'au centre), sous la barre de gauche.
        padding: EdgeInsets.only(
            left: kPawTabBarSideMargin + 4,
            bottom: (_tabBarLift(context) > 0
                    ? _systemBottomInset(context)
                    : pawTabBarUsefulHeight(_systemBottomInset(context))) +
                4),
        mapType: _mapType,
        // v593 — sous les tuiles OSM, la carte Google dessinait ENCORE ses
        // noms, icônes de lieux et stations PAR-DESSUS (vu au banc d'essai) :
        // doublons illisibles. Fond détaillé actif → Google sans étiquettes.
        style: night
            ? _nightMapStyle
            : (_osmActive ? _osmUnderStyle : null),
        tileOverlays: _osmActive
            ? <TileOverlay>{
                TileOverlay(
                  tileOverlayId: const TileOverlayId('pawmap_osm'),
                  tileProvider: _osmTiles,
                  zIndex: 0,
                ),
              }
            : const <TileOverlay>{},
        // v23.1 part 243 round 3 — marqueurs mémoïsés (_getMarkersFromCache).
        markers: _probeMarkers(_withFollowGlide612(_withPlush(_routeStepMarkers.isEmpty
            ? _getMarkersFromCache()
            : {..._getMarkersFromCache(), ..._routeStepMarkers}))),
        circles: _buildHaloCircles(), // 612 — vide (voir la méthode)
        // v23.1.353 — polyline de l'itinéraire "Y aller" ; v584 — tracé
        // violet du suivi.
        // 612 — un seul tracé (balade suivie, ou la mienne) + l'itinéraire.
        polylines: {..._routePolylines, ..._walkPolylines()},
      );
    });
  }

  /// v23.1 part 68 — Daniel : "mettre bouton + - en haut a droit".
  /// Small white pill that wraps a zoom-in / zoom-out icon.
  /// v23.1.189 — Daniel : "geolocalicasation + et - paw follow et pawspot
  /// un design beaucoupl plus moderne et jolie". Pill vertical blanc qui
  /// regroupe zoom + / zoom - / geoloc cible dans une seule unite, style
  /// Google Maps moderne avec divider fin entre chaque action et ombre
  /// douce floue.
  Widget _buildMapControlsStack() {
    // v565 (18/09) — Daniel : « la barre de droite aussi, plus design ».
    // v601 — barre de droite PERSONNALISABLE comme la gauche : « ma
    // position », + et − sont FIXES et toujours en tête ; les autres
    // (satellite, voir tout le monde, Balade, l'œil…) suivent l'ordre choisi
    // par la personne (`_capsuleOrder`, retenu sur le compte) ; le petit
    // bouton « Modifier » ouvre le même écran de réglage que la gauche. Trop
    // de boutons pour la hauteur : seuls les personnalisables défilent.
    final Color roleTint =
        PawMapLegend.roleColor(_role.isEmpty ? 'owner' : _role);
    return PawGlassCapsule(
      // v590 — barres symétriques de 50 dp (handoff §3.3).
      width: 50,
      maxHeight: _railMaxHeight(),
      leading: [
        PawCapsuleButton(
          key: const ValueKey<String>('pawmap_btn_locate'), // 607 — tests
          icon: Icons.my_location_rounded,
          label: 'pawmap_quick_follow'.tr,
          // v585 (bug 8) — « ma position » à l'accent du rôle.
          tint: roleTint,
          onTap: () => unawaited(_onMyPositionButton()),
        ),
        // v598 — + / − à l'accent du rôle (jamais gris), comme « ma position ».
        PawCapsuleButton(
          key: const ValueKey<String>('pawmap_btn_zoom_in'),
          icon: Icons.add_rounded,
          label: '+',
          tint: roleTint,
          onTap: _zoomIn,
        ),
        PawCapsuleButton(
          key: const ValueKey<String>('pawmap_btn_zoom_out'),
          icon: Icons.remove_rounded,
          label: '−',
          tint: roleTint,
          onTap: _zoomOut,
        ),
      ],
      children: [
        for (final id in _capsuleOrder)
          if (_buildCapsuleSlot(id) case final Widget w) w,
        // v601 — Balade masquée de la barre mais en cours : le drapeau reste
        // visible (en tête des boutons personnalisables).
        if (_viewerLoggedIn && !_capsuleOrder.contains('balade'))
          Obx(() {
            final live = _liveMap.broadcasting.value;
            final elsewhere = !live && _liveMap.liveElsewhere.value;
            if (!live && !elsewhere) return const SizedBox.shrink();
            final DateTime clock = _liveMap.liveNow.value; // 632
            return PawWalkBadge(
              startedAt: _liveMap.sessionStartedAt.value,
              followers: live ? _liveMap.myFollowers.value : 0,
              elsewhere: elsewhere,
              now: () => clock,
            );
          }),
        Padding(
          padding: EdgeInsets.only(top: 2.h, bottom: 2.h),
          child: PawRailEditButton(
            pressKey: 'capsule_customize',
            labelKey: 'pawmap601_capsule_customize',
            onTap: _openCapsuleCustomize,
          ),
        ),
      ],
      // v586 — l'action du rôle, sous un trait : Publier (propriétaire) ou
      // Direct (gardien / promeneur, noir = arrêté, vert = en direct).
      // v587 (point 1a) — le Direct est monté en haut à gauche (pilule sous
      // le logo, 3 profils) : la capsule, identique pour tous (position, +,
      // −, satellite, membres, œil, flèche de repli), garde « Publier » en bas
      // pour le propriétaire.
      footer: !pawMapCapsuleHasPublish(_role)
          // v589 — gardien / promeneur : « Demandes » autour (nombre), la
          // liste triée par distance ; chaque demande ouvre sa fiche.
          ? (!_viewerLoggedIn
              ? null
              : Obx(() => PawCapsuleRoleAction(
                    kind: PawRoleActionKind.requests,
                    live: false,
                    showLabel: true,
                    count: _requests.length,
                    color: PawMapLegend.roleColor(_role),
                    onTap: _openRequestsList,
                    onLongPress: () => _showCapsuleHelp('requests'),
                  )))
          : PawCapsuleRoleAction(
              kind: PawRoleActionKind.publish,
              live: false,
              // v589 — « Publier » toujours écrit (plus seulement aux
              // 3 premiers lancements).
              showLabel: true,
              onTap: _onPublishAction,
              onLongPress: () => _showCapsuleHelp('publish'),
            ),
    );
  }


  /// v601 — boutons PERSONNALISABLES de la barre de droite, dans l'ordre
  /// choisi (réglage du compte, clé `capsule`). Null = jamais réglé.
  List<String> _capsuleOrder = kPawCapsuleDefaultOrder;
  bool _capsuleMigrationPending = false;

  /// Un bouton personnalisable de la barre de droite (mêmes actions
  /// qu'avant la v601, au pixel près). Null = id inconnu / non disponible.
  Widget? _buildCapsuleSlot(String id) {
    switch (id) {
      case 'satellite':
        // v23.1.266 — vue satellite (hybride) ; actif = teinté.
        return PawCapsuleButton(
          key: const ValueKey<String>('capsule_satellite'),
          icon: _mapType == MapType.normal
              ? Icons.satellite_alt_rounded
              : Icons.map_rounded,
          label: 'pawmap_dock_layers'.tr,
          secondary: true,
          active: _mapType != MapType.normal,
          tint: AppColors.primaryColor,
          onTap: _toggleMapType,
        );
      case 'everyone':
        // v607 (décision 4.4 de Daniel) — UN seul comportement partout :
        // afficher / masquer tous les membres (avant : dézoom sur les amis).
        // Rose (handoff §3.3), allumé = membres visibles.
        return Obx(() => PawEveryoneButton(
              shown: _showEveryone.value,
              onTap: () => _showEveryone.toggle(),
            ));
      case 'balade':
        // v590 — handoff §3.4 : bouton BALADE (3 rôles), noir à l'arrêt,
        // vert en direct. v601 — le drapeau « en balade » (durée +
        // suiveurs) est posé JUSTE AU-DESSUS, seulement pendant la balade
        // (il remplace la pilule du haut à gauche).
        if (!_viewerLoggedIn) return null;
        // 607 — position du bouton, pour poser le rappel « peluches » à côté.
        return _RectReporter607(
          onRect: (r) {
            if (_baladeRect607.value != r) _baladeRect607.value = r;
          },
          child: Obx(() {
          final live = _liveMap.broadcasting.value;
          final elsewhere = !live && _liveMap.liveElsewhere.value;
          final n = live ? _liveMap.myFollowers.value : 0;
          final startedAt = _liveMap.sessionStartedAt.value;
          // 632 — même horloge que la pilule et le bouton rond.
          final DateTime clock = _liveMap.liveNow.value;
          // v605 — le bouton Balade = tableau de bord du direct : noir,
          // vert (je partage), violet (je suis quelqu'un), vert + pastille
          // violette (les deux).
          final walkState = pawLiveButtonState(
              meLive: live || elsewhere,
              following: _liveMap.followingUserId.value != null ||
                  _followUserId != null);
          return Column(
            key: const ValueKey<String>('capsule_balade'),
            mainAxisSize: MainAxisSize.min,
            children: [
              // 607 — plus de ligne « 0 min » au-dessus (elle faisait déborder
              // la barre) : la durée s'écrit sous le bouton, à la place du
              // libellé, et les suiveurs restent en pastille sur le bouton.
              if (elsewhere)
                Padding(
                  padding: EdgeInsets.only(bottom: 3.h),
                  child: PawWalkBadge(
                    startedAt: startedAt,
                    followers: n,
                    elsewhere: elsewhere,
                    now: () => clock, // 632
                  ),
                ),
              Stack(
                clipBehavior: Clip.none,
                children: [
                  PawWalkJewel(
                    key: const ValueKey<String>('pawmap_walk_btn'),
                    // 639 — bouton « Balade en direct » redessiné (maquette de Daniel) :
                    // toujours vert, animé seulement pendant MON direct sur cet appareil.
                    live: live,
                    label: live
                        ? (_liveMap.serverConfirmed.value
                            ? 'pawmap590_walk_live'.tr
                            : 'live607_connecting'.tr)
                        : 'pawmap590_walk'.tr,
                    size: 38,
                    // 664 — la seconde qui avance sur le cadran doré (même horloge que la durée écrite dessous).
                    second: live && _liveMap.serverConfirmed.value && startedAt != null
                        ? (clock.isAfter(startedAt) ? clock.difference(startedAt).inSeconds % 60 : 0)
                        : null,
                    minutes: live && _liveMap.serverConfirmed.value && startedAt != null
                        ? (clock.isAfter(startedAt) ? clock.difference(startedAt).inMinutes : 0)
                        : null,
                    active: walkState != PawLiveButtonState.off,
                    badge: n > 0 ? PawFollowersBadge(count: n) : null,
                    onTap: () => unawaited(_onBaladeTap()),
                    onLongPress: () => _showCapsuleHelp('direct'),
                  ),
                  // 639 — le bouton est toujours vert : « je suis quelqu'un » se lit
                  // désormais à la pastille violette, seule ou avec mon direct.
                  if (walkState == PawLiveButtonState.both ||
                      walkState == PawLiveButtonState.following)
                    const Positioned(
                        left: -3, top: -3, child: PawFollowingDot()),
                ],
              ),
              if (WalkPremium664.enabled)
                // 664 — le chrono est dans le rond ; le statut se lit dessous, sans toucher le cadran.
                Padding(
                  padding: const EdgeInsets.only(top: 3),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: WalkStatusPill664(
                      key: const ValueKey<String>('pawmap_walk_status664'),
                      on: live,
                      text: live
                          ? (_liveMap.serverConfirmed.value
                              ? 'pawmap590_walk_live'.tr
                              : 'live607_connecting'.tr)
                          : 'pawmap590_walk'.tr,
                    ),
                  ),
                )
              else
              Transform.translate(
                offset: const Offset(0, -4),
                // v601 — « En direct » était coupé en « En » à 360 dp
                // (Android) : réduit doucement, jamais rogné.
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: live && _liveMap.serverConfirmed.value
                      ? PawWalkMinutesText(
                          startedAt: startedAt,
                          now: clock, // 632
                          style: GoogleFonts.poppins(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w700,
                    color: live
                        ? const Color(0xFF0A9A45)
                        : walkState == PawLiveButtonState.following
                        ? (PawMapTheme.isDark(context)
                            ? const Color(0xFFFFC2D3)
                            : const Color(0xFFC52259))
                        : (PawMapTheme.isDark(context)
                            ? const Color(0xFFFFEDE1)
                            : const Color(0xFF210702)),
                  ),
                        )
                      : Text(
                  live
                      ? 'live607_connecting'.tr
                      : (walkState == PawLiveButtonState.following
                          ? 'pm605_live_title'.tr
                          : 'pawmap590_walk'.tr),
                  maxLines: 1,
                  softWrap: false,
                  style: GoogleFonts.poppins(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w700,
                    color: live
                        ? const Color(0xFF0A9A45)
                        : walkState == PawLiveButtonState.following
                        ? (PawMapTheme.isDark(context)
                            ? const Color(0xFFFFC2D3)
                            : const Color(0xFFC52259))
                        : (PawMapTheme.isDark(context)
                            ? const Color(0xFFFFEDE1)
                            : const Color(0xFF210702)),
                  ),
                ),
                ),
              ),
            ],
          );
        }),
        );
      case 'feed':
        // v602 — « Voir signaux » (drapeau noir, point rouge), venu de la
        // barre de gauche : mêmes icône, point, action et explication.
        return PawJewel(
          key: const ValueKey<String>('capsule_feed'),
          palette: kJewelFeed,
          icon: PawSymbols.feed,
          label: kPawFeedSpec.label,
          size: 38,
          badge: const PawJewelDot(),
          onTap: () => _openScreen(() => const AlertsScreen()),
          onLongPress: () => _showRailHelp('feed'),
        );
      case 'eye':
        // v586 — l'ŒIL : qui me voit (Tous · Amis seulement · Masqué).
        return Obx(() => PawCapsuleEyeButton(
              key: const ValueKey<String>('capsule_eye'),
              state: _prefs.mapVisibility.value,
              onTap: () => unawaited(_cycleVisibility()),
              onLongPress: () => _showCapsuleHelp('eye'),
            ));
      default:
        return null;
    }
  }

  /// v601 — même écran de réglage que la barre de gauche, pour la droite :
  /// choisir, ordonner, masquer ; ma position, + et − restent (phrase en
  /// tête). Enregistré sur le compte (toutes les apps de la personne).
  Future<void> _openCapsuleCustomize() async {
    List<String>? chosen;
    await showPawMapSheet<void>(
      context,
      PawRailCustomizeSheet(
        order: _capsuleOrder,
        specs: kPawCapsuleSlotSpecs,
        titleKey: 'pawmap601_capsule_customize',
        fixedNoteKey: 'pawmap601_capsule_fixed',
        allowEmpty: true,
        onChanged: (order) => chosen = order,
      ),
    );
    final order = chosen;
    if (order == null || !mounted) return;
    setState(() => _capsuleOrder = order);
    _prefs.update({'capsule': capsuleOrderToSave(order)});
  }

  /// v589 — liste des demandes autour (gardien / promeneur), de la plus
  /// proche à la plus loin ; un appui ouvre la fiche de la demande.
  Future<void> _openRequestsList() async {
    final list = _requests.toList()
      ..sort((a, b) => _reqKm655(a).compareTo(_reqKm655(b)));
    if (list.isEmpty) {
      // 663 — dit jusqu'où on a cherché (limite donnée par le serveur, 250 km par défaut).
      CustomSnackbar.showInfo(
        title: 'pawmap589_requests'.tr,
        message: 'pm663_requests_none'.tr.replaceAll('{max}', '${applyMaxKm663().round()}'),
      );
      return;
    }
    final Color roleColor = PawMapLegend.roleColor(_role);
    // 663 (D3 du contrôle de ZOE) — demandes où j'ai déjà postulé (mes candidatures connues + ce que je viens
    // de faire sur la carte) : marquées « Candidature envoyée », plus jamais présentées comme neuves.
    if (_isSitterOrWalker && _viewerLoggedIn) {
      // Mes candidatures : relues (20 s au plus souvent). Jamais lues pour ce profil → on attend la réponse,
      // 1,5 s au plus (comme la bulle d'une demande), pour ne pas présenter comme neuve une demande déjà postulée.
      final bool known = ProviderApps661.role.value == _role;
      final Future<void> reading = ProviderApps661.refresh(_role, minGap: const Duration(seconds: 20));
      if (known) {
        unawaited(reading);
      } else {
        try {
          await reading.timeout(const Duration(milliseconds: 1500));
        } catch (_) {/* hors ligne ou lent : la liste s'ouvre quand même */}
        if (!mounted) return;
      }
    }
    final Set<String> applied663 = <String>{
      if (_isSitterOrWalker) ...pawAppliedPostIds663(ProviderApps661.appsFor(_role)),
      for (final MapEntry<String, PawProposeState> e in _proposeStates.entries)
        if (e.value == PawProposeState.already || e.value == PawProposeState.sent) e.key,
    };
    showPawMapSheet<void>(
      context,
      PawMapClusterList(
        title: list.length == 1
            ? 'pawmap655_requests_one'.tr
            : 'pawmap589_requests_title'.trParams({'n': '${list.length}'}),
        items: [
          for (final r in list)
            PawMapClusterItem(
              id: 'r:${r.id}',
              // Lot 10 — l'animal d'abord (« Rex · Corgi · 3 ans »), le
              // propriétaire en tête du sous-titre.
              title: petLine655(r.pets).isNotEmpty
                  ? petLine655(r.pets)
                  : (r.ownerName.isEmpty
                      ? 'pawmap589_requests'.tr
                      : r.ownerName),
              // 663 (D3) — le créneau sur sa ligne (promenade : « Lun. 14 déc. · 10 h–11 h » ; garde : ses dates).
              when: pawReqWhen663(r, fallback: _requestDateLabel(r)),
              subtitle: pawReqSubtitle663(
                owner: petLine655(r.pets).isNotEmpty ? r.ownerName : '',
                service: r.serviceTypes.contains('dog_walking')
                    ? 'pawmap589_req_walk'.tr
                    : 'pawmap589_req_sitting'.tr,
                km: _reqKmLabel655(r),
                // 655 (audit 19) — le prestataire lit ce qu'il reçoit ; sinon le budget du propriétaire.
                gain: _providerGain655
                    ? myGainPin655(MyGain655.peek(r.id))
                    : (r.budget > 0 ? '${r.budget.toStringAsFixed(0)} ${r.currency}' : ''),
              ),
              subtitleLines: 2,
              badge: applied663.contains(r.id) ? 'post655_applied'.tr : '',
              color: roleColor,
              avatar: r.pets
                      .expand(petPhotos655)
                      .firstOrNull ??
                  r.ownerAvatar,
              icon: Icons.assignment_rounded,
            ),
        ],
        onOpen: (it) {
          Navigator.of(context).pop();
          final id = it.id.substring(2);
          final r = list.firstWhereOrNull((x) => x.id == id);
          if (r != null) _showRequestBottomSheet(r);
        },
      ),
    );
  }

  /// Appui long sur un bouton de la capsule / la poignée → son explication.
  void _showCapsuleHelp(String id) {
    final spec = pawCapsuleSpecOf(id);
    if (spec == null) return;
    showPawMapSheet<void>(
      context,
      PawRailHelpSheet(
          title: spec.label, help: spec.help, color: spec.color, icon: spec.icon),
    );
  }

  /// v586 — rond « Publier » (propriétaire) : le même écran que le bouton
  /// principal d'avant.
  void _onPublishAction() {
    if (!_viewerLoggedIn) {
      SignupWallSheet.show(trigger: 'booking');
      return;
    }
    unawaited(_openPublishForm());
  }

  /// v586 — rond « Direct » (gardien / promeneur) : UN appui bascule le
  /// partage en direct. UNE vérité : `LiveMapService.broadcasting` (la même
  /// que la ligne « Partager ma balade » de la feuille et la puce d'état).
  /// Démarrage sans question (durée « jusqu'à l'arrêt », modifiable par la
  /// puce « En direct » de la feuille), sauf la toute première fois (une
  /// phrase d'explication) ; confirmation courte à l'ARRÊT seulement.
  /// v604 — un seul appui à la fois (Daniel : « même le bouton Balade
  /// bugue ») : pendant la feuille ou le GPS du départ, les autres appuis
  /// sont ignorés, et un appui < 1,5 s après un arrêt ne relance rien.
  bool _directBusy = false;

  /// v605 — appui sur Balade (ou la pilule Direct) : rien en cours →
  /// démarrer ma balade ; sinon la feuille unique « En direct ».
  Future<void> _onBaladeTap() async {
    if (!_viewerLoggedIn) {
      SignupWallSheet.show(trigger: 'pawmap');
      return;
    }
    final state = pawLiveButtonState(
        meLive: _liveMap.meLive.value,
        following: _liveMap.followingUserId.value != null || _followUserId != null);
    if (state == PawLiveButtonState.off) {
      await _toggleDirect();
      return;
    }
    await _openLiveSheet();
  }

  Future<void> _openLiveSheet({bool focusFollowers = false}) => showPawLiveSheet(
        context,
        focusFollowers: focusFollowers,
        onOpenFollower: _openFollower610,
        onStartWalk: _toggleDirect,
        onFollowFriend: (fp) {
          if (!mounted) return;
          unawaited(_focusFriend(PawMapFriendFocus(
            userId: fp.userId,
            role: fp.role.isEmpty ? 'owner' : fp.role,
            name: fp.name,
            avatar: fp.avatar,
            lat: fp.latitude,
            lng: fp.longitude,
            live: true,
            personIds: fp.personIds,
          )));
        },
      );

  Future<void> _toggleDirect() async {
    if (_directBusy) return;
    _directBusy = true;
    try {
      await _toggleDirectOnce();
    } finally {
      _directBusy = false;
    }
  }

  Future<void> _toggleDirectOnce() async {
    if (!_viewerLoggedIn) {
      SignupWallSheet.show(trigger: 'pawmap');
      return;
    }
    if (_liveMap.broadcasting.value) {
      // v587 (point 9) — petite feuille « Arrêter le direct ? » (verre
      // chaud, bouton signature) au lieu du dialogue gris.
      final ok = await showPawStopLiveSheet(context);
      if (ok && mounted && _liveMap.broadcasting.value) {
        _toggleBroadcast();
      }
      return;
    }
    // v589 — mon direct tourne sur mon AUTRE téléphone. 611 (Cam, 04/10 :
    // « je ne peux pas être en direct avec cet iPhone ») : la feuille
    // « En direct » propose « Passer en direct sur ce téléphone » ET
    // « Arrêter » (l'arrêt vaut toujours pour tous mes appareils).
    if (_liveMap.liveElsewhere.value) {
      await _openLiveSheet();
      return;
    }
    if (_liveMap.justStopped) return; // 2e appui d'un double-tap
    if (!await _liveFirstHintOk()) return;
    await _startBroadcastWith(LiveShareDuration.untilStop);
    if (_visibility == 'hidden' && mounted) {
      PawSignal.show(context, PawSignalKind.hidden, 'pawmap587_sig_live_hidden'.tr);
    }
  }

  /// Bascule normal ↔ satellite (hybride : imagerie + rues/labels).
  void _toggleMapType() {
    setState(() {
      _mapType =
          _mapType == MapType.normal ? MapType.hybrid : MapType.normal;
    });
  }

  /// v23.1.266 — Daniel : "un bouton pour dézoomer et voir tous mes amis dans
  /// un pays". Ajuste la caméra pour englober toutes les positions amis connues
  /// (+ la mienne).
  Future<void> _fitAllFriends() async {
    if (!_mapCtl.isCompleted) return;
    _holdCamera(); // v605
    final pts = _liveMap.friendPositions.values
        .where((p) => !(p.latitude == 0 && p.longitude == 0))
        .map((p) => LatLng(p.latitude, p.longitude))
        .toList();
    if (_userPosition != null) pts.add(_userPosition!);
    if (pts.isEmpty) {
      CustomSnackbar.showInfo(
        title: 'pawmap_fit_none_title'.tr,
        message: 'pawmap_fit_none_msg'.tr,
      );
      return;
    }
    // On arrête le suivi le temps de la vue d'ensemble.
    if (_followUserId != null) _stopFollow();
    final ctl = await _mapCtl.future;
    if (pts.length == 1) {
      await ctl.animateCamera(CameraUpdate.newLatLngZoom(pts.first, 13));
      return;
    }
    double minLat = pts.first.latitude, maxLat = pts.first.latitude;
    double minLng = pts.first.longitude, maxLng = pts.first.longitude;
    for (final p in pts) {
      if (p.latitude < minLat) minLat = p.latitude;
      if (p.latitude > maxLat) maxLat = p.latitude;
      if (p.longitude < minLng) minLng = p.longitude;
      if (p.longitude > maxLng) maxLng = p.longitude;
    }
    // Points quasi confondus → un simple zoom centré (évite un bounds dégénéré).
    if ((maxLat - minLat).abs() < 0.0005 && (maxLng - minLng).abs() < 0.0005) {
      await ctl.animateCamera(CameraUpdate.newLatLngZoom(
          LatLng((minLat + maxLat) / 2, (minLng + maxLng) / 2), 14));
      return;
    }
    final bounds = LatLngBounds(
      southwest: LatLng(minLat, minLng),
      northeast: LatLng(maxLat, maxLng),
    );
    await ctl.animateCamera(CameraUpdate.newLatLngBounds(bounds, 80));
  }


  // ─── Suivi live d'un ami (v23.1.263) ────────────────────────────────────
  /// Recentre la caméra sur [target] (v587 : un mouvement programmé ne met
  /// jamais le suivi en pause, seul un vrai geste le fait).
  Future<void> _animateFollowCamera(LatLng target, {double? zoom}) async {
    // v584 — une seule carte : on anime LE contrôleur.
    final ctl = await _activeMapCtl();
    if (ctl == null) return;
    try {
      if (zoom != null) {
        await ctl.animateCamera(CameraUpdate.newLatLngZoom(target, zoom));
      } else {
        // newLatLng conserve le zoom courant → suivi fluide sans re-zoomer.
        await ctl.animateCamera(CameraUpdate.newLatLng(target));
      }
    } catch (_) {/* map pas prête */}
  }

  /// Démarre le suivi d'un ami — zoom de suivi « joli » (Daniel, 23/09) : la
  /// caméra VOLE en douceur jusqu'au point et s'arrête à un zoom de rue
  /// lisible (16,5) ; ensuite elle suit le point sans re-zoomer (pas de
  /// recentrage brutal), et le tracé se dessine en violet PawFollow.
  void _startFollow(String userId, LatLng pos, String name,
      {String avatar = '', String role = '', double? zoom}) {
    // v584 (25/09, règle c) : on ne suit QUE quelqu'un qui partage sa
    // position en ce moment (en direct ou signal perdu < 10 min).
    final fp = _liveMap.friendPositions[userId];
    if (fp == null || fp.liveState == FriendLiveState.seen) {
      CustomSnackbar.showError(
        title: 'pawmap_member_seen_no_share'
            .trParams({'ago': fp == null ? '—' : _timeAgo(fp.seenAt)}),
        message: 'pawmap_member_seen_explain'.trParams({'name': name}),
      );
      return;
    }
    _holdCamera(); // v605 — le suivi garde la caméra sur la personne
    setState(() {
      _followUserId = userId;
      _followName = name;
      _followAvatar = avatar;
      _followRole = role;
      _followPaused = false;
      _followTrail = <LatLng>[pos];
    });
    _stopGlide612();
    _glidePos612 = pos; // 612 — la photo part de là, sans glisser
    _animateFollowCamera(pos, zoom: pawFollowZoom(math.max(zoom ?? 0, _zoomLevel)));
    // 612 — en Balade, la vue rue penchée vaut aussi pendant un suivi
    // (avant : à plat chez Cam qui suivait john, en 3D chez john).
    if (_liveMap.broadcasting.value) unawaited(_enterWalkCamera());
    // v604 — vérité partagée « je le suis » (chat, carte, feuilles).
    _liveMap.markFollowing(userId, name: name, avatar: avatar, role: role);
    // v589 — la personne suivie voit « un œil + le nombre » sur sa pilule.
    unawaited(_liveMap.followPresence(userId, true));
    _followPresenceTimer?.cancel();
    _followPresenceTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      final uid = _followUserId;
      if (uid != null) unawaited(_liveMap.followPresence(uid, true));
    });
  }

  Timer? _followPresenceTimer;
  Timer? _presencePoll616;

  /// 616 — relit l'état « en ligne » des membres affichés (position exacte)
  /// sur GET /friends/members/presence et met à jour la table de présence
  /// partagée ([LiveMapService.presence], déjà lue par les ronds et la
  /// fiche). Un changement redessine les ronds par la clé du cache.
  Future<void> _pollPresence616({bool force = false}) async {
    if (!mounted || _pausedAt != null || _cameraMoving) return;
    if (!force && !TickerMode.valuesOf(context).enabled) return; // onglet caché
    final ids = pawPresenceIdsToPoll616([
      ..._nearbyProviders,
      ..._worldMembers.where((m) => m['approx'] != true),
    ]);
    if (ids.isEmpty) return;
    try {
      final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
      if (api == null) return;
      final res = await api.get(
          '/friends/members/presence?ids=${Uri.encodeComponent(ids.join(','))}',
          requiresAuth: true);
      if (!mounted) return;
      final online = (res is Map) ? res['online'] : null;
      if (online is! Map) return;
      final changed = pawApplyPresence616(_liveMap.presence, online);
      if (changed > 0) _camIdleRev.value++;
      if (kPawMap603Probe) {
        pawMap603Log('P616 presence sondée=${ids.length} changées=$changed');
      }
    } catch (e) {
      debugPrint('[pawmap616] presence : $e');
    }
  }

  /// v605 — cette position est-elle celle de la personne que JE suis ?
  /// (suivi de la carte OU vérité partagée [LiveMapService.followingUserId],
  /// tous ses ids de profil).
  bool _followedByMe(FriendPosition pos) {
    final ids = <String>{
      for (final id in pos.allIds) id.trim().toLowerCase(),
    };
    for (final f in <String?>[_followUserId, _liveMap.followingUserId.value]) {
      final k = (f ?? '').trim().toLowerCase();
      if (k.isNotEmpty && ids.contains(k)) return true;
    }
    return false;
  }

  /// v588 — Daniel : « dans la liste d'amis, quand je clique sur sa photo, ça
  /// ne me renvoie pas vers lui sur la map ». Vol doux jusqu'à l'ami (zoom
  /// 16), sa fiche courte ouverte ; en direct, le suivi démarre.
  Future<void> _focusFriend(PawMapFriendFocus f) async {
    if (!mounted) return;
    _holdCamera(); // v605
    if (_followUserId != null &&
        !{f.userId, ...f.personIds}.contains(_followUserId)) {
      _stopFollow();
    }
    unawaited(_sheetTo(PawSheetStop.low));
    // En direct : la position la plus fraîche connue de la carte.
    final liveKey = [f.userId, ...f.personIds].firstWhere(
        (id) => _liveMap.friendPositions[id] != null,
        orElse: () => f.userId);
    final fp = _liveMap.friendPositions[liveKey];
    final bool liveNow = f.live && fp != null && fp.liveState != FriendLiveState.seen;
    final LatLng at = liveNow ? LatLng(fp.latitude, fp.longitude) : LatLng(f.lat, f.lng);
    _currentCenter = at;
    try {
      final ctl = await _mapCtl.future.timeout(const Duration(seconds: 8));
      if (!mounted) return;
      // 612 — en direct : zoom rue, jamais de dézoom.
      await ctl.animateCamera(CameraUpdate.newLatLngZoom(
          at, liveNow ? pawFollowZoom(_zoomLevel) : kPawMapFriendFocusZoom));
    } catch (_) {/* carte pas prête : initialCameraPosition fera foi */}
    if (!mounted) return;
    if (liveNow) {
      _startFollow(liveKey, at, f.name, avatar: f.avatar, role: f.role);
    }
    _onNearbyTap(
      id: f.userId,
      role: f.role,
      name: f.name,
      online: f.online,
      premium: f.premium,
      lat: at.latitude,
      lng: at.longitude,
      avatar: f.avatar,
      approx: !liveNow,
      approxKm: f.approxKm,
      isFriend: true,
      personIds: f.personIds,
    );
  }

  String _followAvatar = '';
  String _followRole = '';

  /// v584 (25/09) — la PILULE de suivi (entre les rails, au-dessus de la
  /// feuille) : photo, « Jose · en direct · 12 s », chevron → feuille.
  Widget _buildFollowPill() {
    return Obx(() {
      _liveMap.staleTick.value; // « il y a X » se rafraîchit
      final uid = _followUserId;
      if (uid == null) return const SizedBox.shrink();
      final fp = _liveMap.friendPositions[uid];
      final state = _followPaused
          ? PawFollowState.paused
          : (fp != null && fp.isLost ? PawFollowState.lost : PawFollowState.live);
      return PawMapFollowPill(
        name: _followName.trim().isEmpty
            ? 'pawmap_following_default'.tr
            : _followName.trim(),
        avatar: _followAvatar,
        role: _followRole.isEmpty ? (fp?.role ?? 'owner') : _followRole,
        state: state,
        agoLabel: fp == null ? '' : _timeAgo(fp.seenAt),
        onTap: _openFollowSheet,
      );
    });
  }

  /// Feuille du suivi : Reprendre / Recentrer · Arrêter · Itinéraire · Message.
  void _openFollowSheet() {
    final uid = _followUserId;
    if (uid == null) return;
    final fp = _liveMap.friendPositions[uid];
    final name = _followName.trim().isEmpty
        ? 'pawmap_following_default'.tr
        : _followName.trim();
    final role = _followRole.isEmpty ? (fp?.role ?? 'owner') : _followRole;
    showPawMapSheet<void>(
      context,
      PawMapFollowSheet(
        name: name,
        avatar: _followAvatar,
        role: role,
        state: _followPaused
            ? PawFollowState.paused
            : (fp != null && fp.isLost ? PawFollowState.lost : PawFollowState.live),
        agoLabel: fp == null ? '' : _timeAgo(fp.seenAt),
        onResume: () {
          Navigator.of(context).pop();
          _resumeFollow();
        },
        // v605 — arrêter passe par la feuille unique « En direct ».
        onStop: () {
          Navigator.of(context).pop();
          unawaited(_openLiveSheet());
        },
        onDirections: fp == null
            ? null
            : () {
                Navigator.of(context).pop();
                // 611 — l'itinéraire suit l'ami tant qu'il est en direct.
                _startDirections(LatLng(fp.latitude, fp.longitude),
                    followFriendId: fp.liveState == FriendLiveState.seen ? null : uid,
                    followName: name,
                    friendId: uid);
              },
        onMessage: () {
          Navigator.of(context).pop();
          unawaited(_openConversationWith(
              id: uid, role: role, name: name, avatar: _followAvatar));
        },
      ),
    );
  }

  /// v584 (25/09) — l'ami suivi a coupé son partage (ou plus de 10 min sans
  /// signal) : le suivi s'arrête de lui-même, et on le dit.
  void _endFollowIfGone() {
    final uid = _followUserId;
    if (uid == null) return;
    final fp = _liveMap.friendPositions[uid];
    if (fp != null && fp.liveState != FriendLiveState.seen) return;
    final name = _followName.trim().isEmpty
        ? 'pawmap_following_default'.tr
        : _followName.trim();
    _stopFollow();
    CustomSnackbar.showSuccess(
      title: 'pawmap_follow_pill_lost'.tr,
      message: 'pawmap_follow_ended'.trParams({'name': name}),
    );
  }

  /// 610 — un geste ne met plus le suivi en pause (voir [_followCameraHeld]) ;
  /// « Reprendre le suivi » reste pour un état en pause hérité.

  void _resumeFollow() {
    final uid = _followUserId;
    if (uid == null) return;
    final fp = _liveMap.friendPositions[uid];
    // Règle (c) : « Reprendre » n'existe que si le partage est encore actif.
    if (fp == null || fp.liveState == FriendLiveState.seen) {
      _endFollowIfGone();
      return;
    }
    setState(() => _followPaused = false);
    // 612 — « Recentrer sur Cam » : MÊME zoom (avant : 16,5 en dur = dézoom).
    _followHoldUntil = null;
    _animateFollowCamera(_glidePos612 ?? LatLng(fp.latitude, fp.longitude),
        zoom: pawFollowZoom(_zoomLevel));
  }

  /// Arrête le suivi (bouton Stop, retour Android).
  /// v604 — [byUser] : bouton « Arrêter de suivre » (Daniel : « Arrêter le
  /// suivre marche pas ») — la personne n'est plus re-suivie d'elle-même en
  /// revenant sur l'onglet, et le serveur termine la demande de suivi de CE
  /// sens seulement (son suivi à elle, si elle me suit, continue).
  void _stopFollow({bool byUser = false}) {
    if (_followUserId == null) return;
    final uid = _followUserId!;
    _stopFollowLocal();
    unawaited(_liveMap.stopFollowing(uid, byUser: byUser));
  }

  /// v605 — lâche la caméra et le tracé ICI seulement (l'arrêt côté service
  /// / serveur est fait par l'appelant).
  void _stopFollowLocal() {
    if (_followUserId == null) return;
    _followPresenceTimer?.cancel();
    _followPresenceTimer = null;
    setState(() {
      _followUserId = null;
      _followName = '';
      _followAvatar = '';
      _followRole = '';
      _followPaused = false;
      _followTrail = const <LatLng>[];
    });
    _stopGlide612();
  }

  /// Tracé violet PawFollow derrière la personne suivie.
  // ── v590 — handoff §5 : TRACÉ DE BALADE ANIMÉ ──
  // Trait blanc de 7 (halo) sous un trait couleur du rôle de 3,5, en
  // pointillés qui AVANCENT (décalage animé sur 1,6 s, en boucle). Affiché
  // pour la personne sur laquelle on a zoomé (carte focus) si elle est en
  // balade, et pour MA balade tant que je suis en direct. Le tracé suit la
  // carte (il zoome avec elle) ; le marqueur reste de taille constante.
  Timer? _walkTimer; // 612 — plus d'animation des pointillés (inutilisé)

  // ── 612 — la photo de la personne SUIVIE glisse (critère 3 du §0) ──
  LatLng? _glidePos612;
  LatLng? _glideFrom612;
  LatLng? _glideTo612;
  DateTime? _glideStart612;
  Timer? _glideTimer612;
  final RxInt _glideTick612 = 0.obs;
  static const Duration _glideDur612 = Duration(milliseconds: 900);

  void _glideFollowedTo612(LatLng to, {bool moveCamera = true}) {
    final from = _glidePos612 ?? to;
    _glideTimer612?.cancel();
    _glideFrom612 = from;
    _glideTo612 = to;
    _glideStart612 = DateTime.now();
    if (from == to || _reduceMotion) {
      _glidePos612 = to;
      _glideTick612.value++;
      if (moveCamera) unawaited(_moveFollowCam612(to));
      return;
    }
    _glideTimer612 = Timer.periodic(const Duration(milliseconds: 40), (t) {
      if (!mounted || _glideStart612 == null) {
        t.cancel();
        return;
      }
      final el = DateTime.now().difference(_glideStart612!).inMilliseconds /
          _glideDur612.inMilliseconds;
      final p = pawGlide612(_glideFrom612!, _glideTo612!, el);
      _glidePos612 = p;
      _glideTick612.value++;
      // 612 — l'attente est relue à CHAQUE pas (avant : figée au départ du
      // glissement → la caméra ne suivait plus du tout ce déplacement).
      if (!_followPaused && !_followCameraHeld()) {
        unawaited(_moveFollowCam612(p));
      }
      if (el >= 1) t.cancel();
    });
  }

  Future<void> _moveFollowCam612(LatLng p) async {
    final ctl = await _activeMapCtl();
    if (ctl == null) return;
    try {
      await ctl.moveCamera(CameraUpdate.newLatLng(p)); // garde zoom, cap, pente
    } catch (_) {/* carte pas prête */}
  }

  void _stopGlide612() {
    _glideTimer612?.cancel();
    _glideTimer612 = null;
    _glidePos612 = null;
    _glideStart612 = null;
  }

  /// 612 — le rond de la personne suivie est posé à sa position GLISSÉE
  /// (hors cache des marqueurs, qui ne connaît que les points reçus).
  Set<Marker> _withFollowGlide612(Set<Marker> m) {
    final g = _glidePos612;
    if (_followUserId == null || g == null) return m;
    String? key;
    for (final e in _liveMap.friendPositions.entries) {
      if (_followedByMe(e.value)) {
        key = e.key;
        break;
      }
    }
    if (key == null) return m;
    final id = 'friend_$key';
    // Critère 4 du §0 : les peluches ne passent JAMAIS devant le suivi —
    // sous les personnes, et retirées autour de la photo suivie (60 px).
    final gPx = pawMercatorPx(g.latitude, g.longitude, _zoomLevel);
    final out = <Marker>{};
    for (final mk in m) {
      final v = mk.markerId.value;
      if (v == id) {
        out.add(mk.copyWith(positionParam: g));
      } else if (v.startsWith('plush_')) {
        final at = pawMercatorPx(mk.position.latitude, mk.position.longitude, _zoomLevel);
        if (pawPlushHiddenNearFollowed612(at, gPx)) continue;
        out.add(mk.copyWith(zIndexIntParam: 4));
      } else {
        out.add(mk);
      }
    }
    return out;
  }

  /// Tracés à dessiner : (id, points, couleur du rôle).
  List<(String, List<LatLng>, Color)> _walkTrails() {
    // 612 (Daniel, captures 5, 10, 11) — UN SEUL tracé, net et lissé :
    //   · pendant un SUIVI : celui de la personne suivie (violet PawFollow,
    //     qui finit exactement sous sa photo), et rien d'autre ;
    //   · sinon : ma Balade, ou la personne dont la fiche est ouverte.
    // Les sauts GPS (étoile autour du Mercadona) sont retirés puis la ligne
    // est lissée ([pawCleanTrail612]).
    final out = <(String, List<LatLng>, Color)>[];
    final uid = _followUserId;
    if (uid != null) {
      final k = uid.trim().toLowerCase();
      List<LatLng> raw = const <LatLng>[];
      for (final e in _liveMap.friendTrails.entries) {
        final fp = _liveMap.friendPositions[e.key];
        if (e.key.trim().toLowerCase() == k ||
            (fp != null && fp.allIds.contains(k))) {
          raw = e.value;
          break;
        }
      }
      if (raw.length < 2) raw = _followTrail;
      final end = _glidePos612;
      final pts = <LatLng>[...raw, if (end != null) end];
      if (pts.length >= 2) {
        out.add(('follow', pawCleanTrail612(pts), PawMapLegend.pawFollow));
      }
      return out;
    }
    final focus = _focusCard.value;
    if (_liveMap.broadcasting.value && _liveMap.myTrail.length >= 2) {
      final mine = _liveMap.myTrail.toList();
      final meNow = _liveMap.myLivePosition.value ?? _userPosition;
      if (meNow != null) mine.add(meNow); // finit sous « Moi »
      // Une seule couleur pour toute traîne de direct : violet PawFollow
      // (c'est ce que dit l'aide « Comprendre la carte »).
      out.add(('me', pawCleanTrail612(mine), PawMapLegend.pawFollow));
      return out;
    }
    if (focus != null && focus.key != 'me') {
      final k = focus.key.trim().toLowerCase();
      for (final e in _liveMap.friendTrails.entries) {
        final fp = _liveMap.friendPositions[e.key];
        final match = e.key.trim().toLowerCase() == k ||
            (fp != null && fp.allIds.contains(k));
        if (match && e.value.length >= 2) {
          out.add(('f_${e.key}', pawCleanTrail612(e.value),
              pawRoleSolid(fp?.role ?? focus.role)));
          break;
        }
      }
    }
    return out;
  }



  Set<Polyline> _walkPolylines() {
    // 612 (Daniel, §7) — pendant le direct : une COURTE TRAÎNE derrière la
    // photo (≈ 200 m, 2-3 min), fine, lissée, qui s'estompe vers l'arrière et
    // finit sous la photo. Plus de tracé complet ni de pointillés animés. Le
    // serveur garde le trajet entier.
    final out = <Polyline>{};
    for (final t in _walkTrails()) {
      final tail = pawFadedTrail612(pawShortTrail612(t.$2));
      for (var k = 0; k < tail.length; k++) {
        out.add(Polyline(
          polylineId: PolylineId('walk_${t.$1}_$k'),
          points: tail[k].$1,
          color: t.$3.withValues(alpha: tail[k].$2),
          width: 3,
          zIndex: 2,
          startCap: k == 0 ? Cap.roundCap : Cap.buttCap,
          endCap: k == tail.length - 1 ? Cap.roundCap : Cap.buttCap,
          jointType: JointType.round,
        ));
      }
    }
    return out;
  }


  // 612 — retirés : le rond de départ du tracé (« petit rond rouge ») et le
  // trait violet plein du suivi (doublon du tracé de la balade suivie).


  // v23.1.316 — Daniel : "le zoom de la PawMap tu peux améliorer ?". Avant :
  // zoomIn()/zoomOut() sautaient d'UN niveau entier (×2 d'un coup) -> effet
  // brusque/saccadé. On passe à un pas plus doux de ±0.8 niveau (zoomBy) pour
  // un zoom progressif et fluide, toujours animé.
  /// v584 — LE contrôleur de la carte (null tant qu'elle n'est pas créée).
  /// Gardé sous ce nom : tous les gestes de caméra passent par ici.
  /// v584 (25/09) — pour le parcours `integration_test` (déplacer la caméra
  /// sur un ami en direct avant d'ouvrir sa fiche).
  @visibleForTesting
  Future<GoogleMapController?> activeMapCtlForTest() => _activeMapCtl();
  /// 612 — état de la caméra et du suivi, lu par le parcours au simulateur.
  @visibleForTesting
  Map<String, dynamic> p612DebugForTest() => <String, dynamic>{
        'zoom': _zoomLevel,
        'tilt': _lastCam612?.tilt ?? _camTilt612,
        'bearing': _lastCam612?.bearing ?? _camBearing612,
        'target': _lastCam612 == null
            ? null
            : [_lastCam612!.target.latitude, _lastCam612!.target.longitude],
        'follow': _followUserId,
        'glide': _glidePos612 == null
            ? null
            : [_glidePos612!.latitude, _glidePos612!.longitude],
        'meShift': [_meShift612.dx, _meShift612.dy],
        'fan': {for (final e in _liveFan607.entries) e.key: [e.value.dx, e.value.dy]},
        'focus': _focusCard.value?.key,
      };
  @visibleForTesting
  void p612MyPositionButtonForTest() => unawaited(_onMyPositionButton());
  /// 607 — état des peluches pour les tests d'intégration.
  String plushDebugForTest() =>
      'items=${_plush.items.length} visuels=${PawPlushLayer.iconsReady} '
      'reglage=${_plush.shown.value} dejaJour=${_plush.caughtToday} '
      'gps=${_liveMap.myLivePosition.value} user=$_userPosition balade=${_liveMap.broadcasting.value} '
      'serveurBalade=${_plush.lastWalkActive} erreur=${_plush.lastError} trace=${_plushTrace.join('|')}';

  /// v590 — sonde d'intégration : un 1er appui simulé (les marqueurs natifs
  /// de Google Maps ne se touchent pas depuis un test).
  @visibleForTesting
  void focusForTest(PawFocusInfo info, LatLng target) =>
      _focusFirstTap(target, info);

  Future<GoogleMapController?> _activeMapCtl() async {
    if (!_mapCtl.isCompleted) return null;
    return _mapCtl.future;
  }

  Future<void> _zoomIn() async {
    final ctl = await _activeMapCtl();
    if (ctl == null) return;
    _markZoomGesture(); // 610 — zoomer ne coupe aucun suivi
    // Zoomer ne coupe pas le suivi (seul un vrai geste le met en pause).
    _fade.pulse();
    await ctl.animateCamera(CameraUpdate.zoomBy(0.8));
  }

  Future<void> _zoomOut() async {
    final ctl = await _activeMapCtl();
    if (ctl == null) return;
    _markZoomGesture(); // 610 — zoomer ne coupe aucun suivi
    _fade.pulse();
    await ctl.animateCamera(CameraUpdate.zoomBy(-0.8));
  }

  /// Recenters the GoogleMap camera on the user's current GPS location.
  Future<void> _recenterOnUser() async {
    try {
      // v556 — Daniel : « à l'endroit parfait ». LocationService rend la
      // DERNIÈRE position connue si elle existe (cache OS, parfois vieille de
      // plusieurs minutes) → le point tombait à côté. Pour « ma position »,
      // on exige d'abord un fix GPS frais et précis ; le cache ne sert que
      // de secours si le GPS ne répond pas en 6 s.
      Position? loc;
      try {
        loc = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(
            accuracy: LocationAccuracy.best,
            timeLimit: Duration(seconds: 6),
          ),
        );
      } catch (_) {/* GPS lent ou refusé → secours ci-dessous */}
      loc ??= await LocationService()
          .getCurrentLocation()
          .timeout(const Duration(seconds: 4), onTimeout: () => null);
      if (loc == null) {
        CustomSnackbar.showWarning(
          title: 'pawmap_snack_no_loc_title'.tr,
          message: 'pawmap_snack_no_loc_msg'.tr,
        );
        return;
      }
      final center = LatLng(loc.latitude, loc.longitude);
      if (!mounted) return;
      // v23.1.149 — synchronise _userPosition pour le halo bleu custom.
      setState(() {
        _currentCenter = center;
        _userPosition = center;
      });
      final ctl = await _activeMapCtl();
      if (ctl != null) {
        // v550 — recentrage avec un zoom « quartier » si on est très dézoomé.
        // v556 — Daniel : « que ça zoome plus, à l'endroit parfait ». Le
        // bouton « ma position » zoome désormais au niveau RUE (17) dès qu'on
        // est en dessous — comme Google Maps — au lieu de s'arrêter à 14.
        await ctl.animateCamera(
          _zoomLevel < 17
              ? CameraUpdate.newLatLngZoom(center, 17)
              : CameraUpdate.newLatLng(center),
        );
      }
      await _reloadAtCenter();
    } catch (e) {
      debugPrint('[PawMap] recenter error: $e');
    }
  }

  /// Quick-signal row — surfaces the 3 free report types at the very top of
  /// the PawMap so free users can contribute immediately and paying users see
  /// the fastest path to create a common signal. Tap pushes a pre-selected
  /// CreateReportSheet.
  /// v23.1.187 — Daniel mockup : carte "Autour de vous" flottante en bas
  /// de la PawMap. Liste compacte des 3 signalements les plus proches
  /// du centre courant, avec un badge severite + un tap "Voir tout" qui
  /// ouvre AlertsScreen. Auto-cache si aucune alerte autour.
  /// v23.1.360 — overlay du mode viseur : pin rose centré (pointe sur le
  /// centre exact de la carte), bulle d'aide en haut, bandeau bas
  /// Valider (ouvre la sheet de création à _currentCenter) / Annuler.
  /// v554 — Daniel : « sur la petite map les boutons pour le spot sont
  /// gênés ; vérifie tout ou améliore le design des boutons quand ils
  /// s'ouvrent ». Les trois viseurs (PawSpot, Signalement, Itinéraire)
  /// avaient chacun leur bandeau, leur hauteur et leur style — d'où des
  /// chevauchements avec la barre d'onglets, le dock et les rails. Ils
  /// partagent désormais UN seul gabarit :
  ///   - bulle d'aide en haut (le panneau blanc est replié pendant le visée),
  ///   - barre Annuler / Valider en bas, calée au-dessus du menu (petite
  ///     carte) ou de la barre système (carte agrandie, dock masqué),
  ///   - rails et « Autour de vous » écartés le temps du placement.
  /// v555 — refonte du placement (Daniel : « améliore le système de
  /// signalement et de spot »).
  ///
  /// Ce qui n'allait pas, vu sur ses captures :
  ///  1. les boutons Valider/Annuler passaient SOUS la barre d'onglets et sous
  ///     la barre système — parce que les viseurs lisaient
  ///     `MediaQuery.viewPadding.bottom`, qui vaut **0** sur son Samsung
  ///     (l'app est en edge-to-edge). Tout le reste de la carte utilise
  ///     `_navInset()`, qui retombe sur 48 dans ce cas : d'où l'écart. Les
  ///     viseurs utilisent désormais `_navInset()` eux aussi ;
  ///  2. « Effacer l'itinéraire » flottait par-dessus les boutons ;
  ///  3. sur la carte agrandie, la bulle d'aide passait DERRIÈRE la bannière
  ///     « Partager ma position » et le bouton Réduire → illisible.
  ///
  /// Le placement prend maintenant l'écran pour lui : une carte blanche ancrée
  /// en bas (titre + adresse visée + Annuler/Valider), le repère au centre, et
  /// plus rien d'autre — seul le rail de zoom reste, posé au-dessus de la
  /// carte. L'adresse est résolue quand la caméra s'arrête : on sait ce qu'on
  /// vise au lieu de valider à l'aveugle.
  Widget _buildPickerOverlay({
    required String hint,
    required String title,
    required String confirmLabel,
    required Color confirmColor,
    required IconData icon,
    required VoidCallback onCancel,
    required VoidCallback onConfirm,
  }) {
    return Positioned.fill(
      child: Stack(
        children: [
          // Bulle d'aide, sous l'AppBar. Rien ne passe devant : la bannière du
          // haut et le panneau sont masqués pendant le placement.
          Positioned(
            // PAM 14/12 — la carte va jusqu'en haut de l'écran : sans la
            // hauteur de la barre d'état, l'aide passait SOUS l'heure.
            top: math.max(MediaQuery.of(context).viewPadding.top, 28.0) + 8.h,
            left: 14.w,
            right: 66.w, // la barre de boutons de droite reste dégagée
            child: IgnorePointer(
              child: Center(
                child: Container(
                  padding:
                      EdgeInsets.symmetric(horizontal: 14.w, vertical: 9.h),
                  decoration: BoxDecoration(
                    color: PawMapTheme.panelOn(context),
                    borderRadius: BorderRadius.circular(999),
                    boxShadow: PawMapTheme.pillShadow,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(icon, size: 16.sp, color: confirmColor),
                      SizedBox(width: 7.w),
                      Flexible(
                        child: Text(
                          hint,
                          textAlign: TextAlign.center,
                          style: PawMapTheme.fontOn(context,
                              size: 12.sp, weight: FontWeight.w700),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),

          // Carte de placement ancrée en bas. `_navInset` = la vraie hauteur de
          // la barre système (48 par défaut) ; on ajoute la barre d'onglets sur
          // la petite carte, rien sur la carte agrandie (le dock est masqué).
          Positioned(
            left: 12.w,
            right: 12.w,
            // Petite carte : la barre d'onglets pleine largeur monte jusqu'à
            // ~125 (mesuré sur les captures de Daniel : 122 = SOUS la barre).
            // Carte agrandie : juste au-dessus de la barre système.
            bottom: 140.h - _tabBarLift(context) + _systemBottomInset(context),
            child: Material(
              color: Colors.transparent,
              child: Container(
                padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 12.h),
                decoration: BoxDecoration(
                  color: PawMapTheme.panelOn(context),
                  borderRadius: BorderRadius.circular(20.r),
                  border: Border.all(color: PawMapTheme.borderOn(context)),
                  boxShadow: PawMapTheme.pillShadow,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 30.w,
                          height: 30.w,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: AppColors.softTint(confirmColor, 0.12),
                            borderRadius: BorderRadius.circular(10.r),
                          ),
                          child:
                              Icon(icon, size: 16.sp, color: confirmColor),
                        ),
                        SizedBox(width: 10.w),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: PawMapTheme.fontOn(context,
                                    size: 13.5.sp, weight: FontWeight.w800),
                              ),
                              SizedBox(height: 1.h),
                              // Adresse visée : mise à jour dès que la caméra
                              // s'arrête (voir _refreshPickAddress).
                              Obx(() => Text(
                                    _pickAddress.value.isEmpty
                                        ? 'pawmap_pick_locating'.tr
                                        : _pickAddress.value,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: PawMapTheme.fontOn(
                                      context,
                                      size: 11.sp,
                                      weight: FontWeight.w500,
                                      color: PawMapTheme.subOn(context),
                                    ),
                                  )),
                            ],
                          ),
                        ),
                      ],
                    ),
                    SizedBox(height: 12.h),
                    Row(
                      children: [
                        Expanded(
                          child: InkWell(
                            borderRadius: BorderRadius.circular(13.r),
                            onTap: onCancel,
                            child: Container(
                              padding: EdgeInsets.symmetric(vertical: 12.h),
                              decoration: BoxDecoration(
                                // PAM 14/12 — un voile d'encre à 5 % donnait un
                                // gris (#F4F3F2) : ton pâle du profil, opaque.
                                color: AppColors.softTint(
                                    AppColors.activeRoleAccent(), 0.12),
                                borderRadius: BorderRadius.circular(13.r),
                              ),
                              child: Center(
                                child: Text(
                                  'pawspot_pick_cancel'.tr,
                                  style: PawMapTheme.fontOn(context,
                                      size: 13.sp, weight: FontWeight.w800),
                                ),
                              ),
                            ),
                          ),
                        ),
                        SizedBox(width: 10.w),
                        Expanded(
                          flex: 2,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(13.r),
                            onTap: onConfirm,
                            child: Container(
                              padding: EdgeInsets.symmetric(vertical: 12.h),
                              decoration: BoxDecoration(
                                color: confirmColor,
                                borderRadius: BorderRadius.circular(13.r),
                                boxShadow: [
                                  BoxShadow(
                                    color:
                                        confirmColor.withValues(alpha: 0.35),
                                    blurRadius: 12,
                                    offset: const Offset(0, 4),
                                  ),
                                ],
                              ),
                              child: Center(
                                child: Text(
                                  confirmLabel,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: PawMapTheme.font(
                                    size: 13.sp,
                                    weight: FontWeight.w800,
                                    color: Colors.white,
                                  ),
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
            ),
          ),
        ],
      ),
    );
  }

  /// Adresse du point visé pendant un placement (« Los Guardianes, Murcie »).
  final RxString _pickAddress = ''.obs;
  int _pickAddressSeq = 0;

  /// Géocodage inverse du centre de la carte, appelé quand la caméra s'arrête.
  /// Un compteur de séquence évite qu'une réponse lente écrase une plus
  /// récente (l'utilisateur fait souvent glisser la carte plusieurs fois).
  Future<void> _refreshPickAddress() async {
    final at = _pickedSpotPos ?? _currentCenter;
    final seq = ++_pickAddressSeq;
    try {
      final a = await LocationService()
          .getAddressFromCoordinates(at.latitude, at.longitude)
          .timeout(const Duration(seconds: 4), onTimeout: () => null);
      if (seq != _pickAddressSeq || !mounted) return;
      if (a == null) {
        _pickAddress.value = '';
        return;
      }
      final parts = <String>[
        (a['street'] ?? '').toString(),
        (a['city'] ?? '').toString(),
        (a['country'] ?? '').toString(),
      ].where((e) => e.trim().isNotEmpty).toList();
      _pickAddress.value = parts.take(2).join(', ');
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pawmap', error: e, stack: st);
      if (seq == _pickAddressSeq) _pickAddress.value = '';
    }
  }

  Widget _buildSpotPickerOverlay() {
    return _buildPickerOverlay(
      hint: 'pawspot_pick_hint'.tr,
      title: 'pawmap_pick_title_spot'.tr,
      confirmLabel: 'pawspot_pick_confirm'.tr,
      confirmColor: const Color(0xFFE02F68),
      icon: Icons.pets_rounded,
      onCancel: () {
        _pickingSpotPos.value = false;
        if (mounted) setState(() {});
      },
      onConfirm: () {
        final at = _pickedSpotPos ?? _currentCenter;
        _pickingSpotPos.value = false;
        unawaited(_openPawSpotCreate(at: at));
      },
    );
  }

  Widget _buildAroundYouCard() {
    return Obx(() {
      // v23.1.189 — bouton X dans la card cache la card pour cette
      // session. _aroundYouVisible repasse a true au prochain mount.
      if (!_aroundYouVisible.value) return const SizedBox.shrink();
      final reports = _reportController.reports;
      if (reports.isEmpty) return const SizedBox.shrink();
      // Trie par distance approx au _currentCenter et garde les 3 premiers.
      final list = reports.toList()
        ..sort((a, b) {
          final da = _approxKm(a.latitude, a.longitude);
          final db = _approxKm(b.latitude, b.longitude);
          return da.compareTo(db);
        });
      // v470 — Daniel : « Autour de vous trop grand ». On réduit à 2 entrées
      // (au lieu de 3) + paddings resserrés pour une carte compacte.
      final top = list.take(2).toList();
      return Container(
        padding: EdgeInsets.fromLTRB(10.w, 8.h, 10.w, 8.h),
        decoration: BoxDecoration(
          color: AppColors.card(context),
          borderRadius: BorderRadius.circular(16.r),
          boxShadow: [
            BoxShadow(
              color: AppColors.shadow(0.10),
              blurRadius: 16,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: InterText(
                    text: 'pawmap_around_you'.tr,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(context),
                  ),
                ),
                GestureDetector(
                  onTap: () => _openScreen(() => const AlertsScreen()),
                  child: InterText(
                    text: 'pawmap_around_you_see_all'.tr,
                    fontSize: 11.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.ownerText,
                  ),
                ),
                SizedBox(width: 8.w),
                // v23.1.189 — bouton X pour cacher la card.
                GestureDetector(
                  onTap: () {
                    // v251 — persiste la fermeture pour toute la session.
                    _aroundYouVisible.value = false;
                    _aroundYouDismissedSession = true;
                  },
                  behavior: HitTestBehavior.opaque,
                  child: Container(
                    width: 24.w,
                    height: 24.w,
                    decoration: BoxDecoration(
                      color: AppColors.textSecondary(context)
                          .withValues(alpha: 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(Icons.close_rounded,
                        size: 14.sp, color: AppColors.textSecondary(context)),
                  ),
                ),
              ],
            ),
            SizedBox(height: 6.h),
            ...top.map((r) => Padding(
                  padding: EdgeInsets.symmetric(vertical: 3.h),
                  child: _buildAroundYouRow(r),
                )),
          ],
        ),
      );
    });
  }

  double _approxKm(double lat, double lng) {
    // Pythagore en degres convertis grossierement en km (~111 km/deg).
    final dLat = (lat - _currentCenter.latitude).abs();
    final dLng = (lng - _currentCenter.longitude).abs();
    return (dLat * dLat + dLng * dLng) * 111 * 111;
  }

  Widget _buildAroundYouRow(MapReport r) {
    Color sev;
    String sevLabel;
    switch (r.type) {
      case 'lost_pet':
      case 'aggressive_dog':
      case 'dead_animal':
        sev = const Color(0xFFE63131);
        sevLabel = 'alerts_severity_urgent'.tr;
        break;
      case 'hazard':
      case 'water_broken':
      case 'poop':
        sev = const Color(0xFFF09300);
        sevLabel = 'alerts_severity_medium'.tr;
        break;
      default:
        sev = const Color(0xFF078A3C);
        sevLabel = 'alerts_severity_info'.tr;
    }
    final key = 'map_report_label_${r.type}';
    final tr = key.tr;
    final typeLabel = tr == key ? r.type : tr;
    return Row(
      children: [
        Container(
          width: 32.w,
          height: 32.w,
          decoration: BoxDecoration(
            color: AppColors.softTint(sev, 0.12),
            borderRadius: BorderRadius.circular(8.r),
          ),
          // 657 — icône du type (plus d'émoji dans l'interface).
          child: Center(child: Icon(pawReportIcon657(r.type), size: 17.sp, color: sev)),
        ),
        SizedBox(width: 10.w),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InterText(
                text: typeLabel,
                fontSize: 12.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
                maxLines: 1,
              ),
              if (r.city.isNotEmpty)
                InterText(
                  text: r.city,
                  fontSize: 10.sp,
                  color: AppColors.textSecondary(context),
                  maxLines: 1,
                ),
            ],
          ),
        ),
        Container(
          padding: EdgeInsets.symmetric(horizontal: 6.w, vertical: 2.h),
          decoration: BoxDecoration(
            color: AppColors.softTint(sev, 0.15),
            borderRadius: BorderRadius.circular(8.r),
            border: Border.all(color: sev.withValues(alpha: 0.4)),
          ),
          child: InterText(
            text: sevLabel,
            fontSize: 9.sp,
            fontWeight: FontWeight.w800,
            color: sev,
          ),
        ),
      ],
    );
  }


  /// Les 4 raccourcis (puce 40×40 pastel + libellé 10px), badge compteur rose.
  Widget _buildPanelActions() {
    Widget action({
      required IconData icon,
      required Color pastel,
      required Color iconColor,
      required String label,
      required VoidCallback onTap,
      int badge = 0,
      Color badgeColor = PawMapTheme.rose,
    }) {
      return Expanded(
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16.r),
          child: Padding(
            padding: EdgeInsets.symmetric(vertical: 10.h, horizontal: 4.w),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Container(
                      width: 40.w,
                      height: 40.w,
                      decoration: BoxDecoration(
                        // v571 — en sombre, la pastille pastel devient la
                        // teinte de l'icône à 18 % (sinon 4 carrés très clairs
                        // sur un panneau anthracite). Clair inchangé.
                        color: PawMapTheme.isDark(context)
                            ? AppColors.softTint(iconColor, 0.18)
                            : pastel,
                        borderRadius: BorderRadius.circular(14.r),
                      ),
                      child: Icon(icon,
                          size: 19.sp,
                          color: PawMapTheme.toneOn(context, iconColor)),
                    ),
                    if (badge > 0)
                      Positioned(
                        top: -2.h,
                        right: -2.w,
                        child: Container(
                          width: 15.w,
                          height: 15.w,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: badgeColor,
                            shape: BoxShape.circle,
                            border: Border.all(
                                color: PawMapTheme.panelOn(context), width: 2),
                          ),
                          child: Text(
                            badge > 9 ? '9+' : '$badge',
                            style: PawMapTheme.font(
                              size: 7.5.sp,
                              weight: FontWeight.w800,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                SizedBox(height: 6.h),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: PawMapTheme.fontOn(
                    context,
                    size: 10.sp,
                    weight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Obx(() {
      final pending = _friendController.incomingRequests.length;
      final alerts =
          _reportController.reports.where((r) => !r.isExpired).length;
      final live = _liveMap.friendPositions.length;
      return Row(
        children: [
          action(
            icon: Icons.group_rounded,
            pastel: PawMapTheme.pastelBlue,
            iconColor: const Color(0xFF2B6AFD),
            label: 'pawmap_quick_family'.tr,
            badge: pending,
            onTap: () => _openScreen(() => const FriendsScreen()),
          ),
          action(
            icon: Icons.notifications_rounded,
            pastel: PawMapTheme.pastelPeach,
            iconColor: PawMapTheme.accent,
            label: 'pawmap_quick_alerts'.tr,
            badge: alerts,
            onTap: () => _openScreen(() => const AlertsScreen()),
          ),
          action(
            icon: Icons.my_location_rounded,
            pastel: PawMapTheme.pastelGreen,
            iconColor: PawMapTheme.ok,
            label: 'pawmap_quick_live'.tr,
            badge: live,
            badgeColor: PawMapTheme.ok,
            onTap: () => _openScreen(() => const PeopleLiveScreen()),
          ),
          action(
            icon: Icons.verified_user_rounded,
            pastel: PawMapTheme.pastelRed,
            iconColor: PawMapTheme.danger,
            label: 'pawmap_quick_my_reports'.tr,
            onTap: () => _openScreen(() => const AlertsScreen()),
          ),
        ],
      );
    });
  }

  // v586 (point 7) — les anciennes puces de filtre (menu « Lieux », Tous /
  // Rien) sont remplacées par « Ce que je veux voir » (`_buildSeeSection`).

  /// « N membres autour de toi » + accès à l'explication des ON/OFF.
  Widget _buildPanelCounterRow() {
    return Obx(() => Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Flexible(
              // v584 — idée 8 : le compteur est CLIQUABLE → liste.
              child: GestureDetector(
                key: const ValueKey<String>('pawmap_counter_tap'),
                behavior: HitTestBehavior.opaque,
                onTap: _openAroundList,
                child: Text(
                  _membersShown.value > 0
                      ? 'pawmap_members_around'
                          .trParams({'count': '${_membersShown.value}'})
                      : 'pawmap_quick_live_sub'.tr,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: PawMapTheme.fontOn(context,
                      size: 11.5.sp,
                      weight: FontWeight.w700,
                      color: AppColors.accentOn(context, PawMapTheme.accent)),
                ),
              ),
            ),
            GestureDetector(
              onTap: _showPawMapToggleInfo,
              behavior: HitTestBehavior.opaque,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.info_outline_rounded,
                      size: 12.sp, color: PawMapTheme.subOn(context)),
                  SizedBox(width: 4.w),
                  Text(
                    'pawmap_toggle_info_chip'.tr,
                    style: PawMapTheme.font(
                        size: 10.sp,
                        weight: FontWeight.w600,
                        color: PawMapTheme.subOn(context)),
                  ),
                ],
              ),
            ),
          ],
        ));
  }

  /// Les 3 abonnements en pilules égales. Le ON/OFF reflète l'ABONNEMENT RÉEL
  /// (PawSpotController lit /users/me/benefits) : sans abo, le toggle n'allume
  /// rien et route vers la boutique — logique inchangée depuis la v449.
  /// v585 (bug 15) — « Mes abonnements sur la carte » : PawFollow (mon
  /// cercle en direct), PawSpot (couche gratuite, interrupteur pour tous),
  /// Premium (couronne + les deux couches). Non possédé → « Découvrir »
  /// (boutique). L'état = les calques, enregistrés sur le compte.
  Widget _buildPanelModules() {
    return Obx(() {
      final followSub = _pawSpotController.followActive.value;
      final premiumOn = _pawSpotController.premiumActive.value;
      return PawMapSubscriptionsSection(lines: [
        PawMapSubscriptionLine(
          id: 'follow',
          name: 'PawFollow',
          subtitle: 'pawmap585_subs_follow_sub'.tr,
          icon: Icons.podcasts_rounded,
          color: PawMapTheme.pawFollow,
          owned: followSub,
          on: followSub && _showLiveLayer.value,
          onToggle: () => unawaited(_togglePawFollow()),
          onDiscover: () => unawaited(_promptSubscriptionRequired(1)),
        ),
        PawMapSubscriptionLine(
          id: 'spot',
          name: 'PawSpot',
          subtitle: 'pawmap585_subs_spot_sub'.tr,
          icon: Icons.stars_rounded,
          color: PawMapTheme.pawSpot,
          owned: true,
          on: _showPawSpots.value,
          onToggle: () => unawaited(_togglePawSpot()),
          onDiscover: () => unawaited(_togglePawSpot()),
        ),
        PawMapSubscriptionLine(
          id: 'premium',
          name: 'PawPremium',
          subtitle: 'pawmap585_subs_premium_sub'.tr,
          icon: Icons.workspace_premium_rounded,
          color: const Color(0xFFD57E00),
          owned: premiumOn,
          on: premiumOn && _showPremiumLayer.value,
          onToggle: () => unawaited(_togglePawPremium()),
          onDiscover: () => unawaited(_promptSubscriptionRequired(3)),
        ),
      ]);
    });
  }

  /// v585 — bouton « Mes abonnements » : la même section, en feuille.
  void _openSubscriptionsSheet() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (ctx) => Container(
        decoration: BoxDecoration(
          color: PawMapTheme.bgOn(ctx),
          borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
        ),
        padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 16.h + appBottomInset(ctx)),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 44.w,
                height: 5.h,
                decoration: BoxDecoration(
                  color: PawMapTheme.accent,
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
            ),
            SizedBox(height: 12.h),
            Text('pawmap585_subs_title'.tr,
                style: PawMapTheme.fontOn(ctx, size: 17.sp, weight: FontWeight.w800)),
            SizedBox(height: 12.h),
            _buildPanelModules(),
          ],
        ),
      ),
    );
  }

  Widget _buildCategoryChecklist(Set<String> selected) {
    final cats = PoiCategories.all;
    final allShown = selected.isEmpty;
    bool isChecked(String c) => allShown || selected.contains(c);
    return Container(
      margin: EdgeInsets.fromLTRB(12.w, 0, 12.w, 8.h),
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 8.h),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(16.r),
        boxShadow: AppColors.cardShadow(context),
        border: Border.all(
            color: AppColors.textSecondary(context).withValues(alpha: 0.12)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Grille 2 colonnes.
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            childAspectRatio: 4.6,
            mainAxisSpacing: 2.h,
            crossAxisSpacing: 6.w,
            children: cats.map((cat) {
              final checked = isChecked(cat);
              return InkWell(
                borderRadius: BorderRadius.circular(10.r),
                onTap: () {
                  // Cocher une catégorie réactive la couche POI (si on était
                  // en mode « Rien »).
                  _showPois.value = true;
                  _poiController.setCategoryShown(cat, !checked, cats);
                },
                child: Padding(
                  padding: EdgeInsets.symmetric(horizontal: 6.w, vertical: 2.h),
                  child: Row(
                    children: [
                      Icon(PawMapLegend.placeIcon(cat),
                          size: 16.sp, color: PawMapLegend.placeColor(cat)),
                      SizedBox(width: 7.w),
                      Expanded(
                        child: InterText(
                          text: PoiCategories.label(cat),
                          fontSize: 12.sp,
                          fontWeight: FontWeight.w600,
                          color: AppColors.textPrimary(context),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      // Case à cocher.
                      Container(
                        width: 20.w,
                        height: 20.w,
                        decoration: BoxDecoration(
                          color: checked
                              ? const Color(0xFFE53715)
                              : Colors.transparent,
                          borderRadius: BorderRadius.circular(6.r),
                          border: Border.all(
                            color: checked
                                ? const Color(0xFFE53715)
                                : AppColors.textSecondary(context)
                                    .withValues(alpha: 0.5),
                            width: 1.6,
                          ),
                        ),
                        child: checked
                            ? Icon(Icons.check_rounded,
                                size: 14.sp, color: Colors.white)
                            : null,
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
          SizedBox(height: 6.h),
          // Actions : Tous (tout afficher) / Appliquer.
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () {
                    _showPois.value = true;
                    _poiController.selectAllCategories();
                  },
                  style: OutlinedButton.styleFrom(
                    side: BorderSide(
                        color: AppColors.textSecondary(context)
                            .withValues(alpha: 0.4)),
                    padding: EdgeInsets.symmetric(vertical: 8.h),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12.r)),
                  ),
                  child: InterText(
                    text: 'paw_map_filter_all'.tr,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(context),
                  ),
                ),
              ),
              SizedBox(width: 8.w),
              Expanded(
                child: ElevatedButton(
                  onPressed: () => _showCatFilter.value = false,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFE53715),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: EdgeInsets.symmetric(vertical: 8.h),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12.r)),
                  ),
                  child: InterText(
                    text: 'pawmap_filter_apply'.tr,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  /// v584 — le rail gauche, construit depuis l'ORDRE choisi par l'utilisateur
  /// (`_railOrder`, enregistré sur le compte). Chaque id garde EXACTEMENT son
  /// action d'avant ; appui long = l'explication ; le petit bouton du bas =
  /// le menu de personnalisation (ordre et choix).
  List<String> _railOrder = kPawRailDefaultOrder;

  Widget _buildMapActionsColumn() {
    // 607 — Obx : la pastille du bouton PawPoints suit les captures.
    return Obx(() {
    final int caught = _plush.caughtTodayCount.value;
    // 610 — demandes d'amis reçues : pastille sur le bouton Amis (rose).
    final int friendReqs =
        pawPendingFriendRequests610(_friendController.incomingRequests);
    return PawMapRail(
      order: _railOrder,
      gap: _railGapFor(_railOrder.length),
      badges: <String, Widget>{
        if (caught > 0) 'pawpoints': PawPlushTodayBadge(count: caught),
        if (friendReqs > 0)
          'live_friends': PawFriendReqCountBadge610(count: friendReqs),
      },
      active: {
        if (_routePolylines.isNotEmpty) 'directions',
        if (_followUserId != null) 'live_friends',
        if (_showPawSpots.value) 'spots',
      },
      onTap: _onRailTap,
      onLongPress: _showRailHelp,
      onCustomize: _openRailCustomize,
    );
    });
  }

  /// Les actions du rail — inchangées depuis la v561/v565 (mêmes briques).
  void _onRailTap(String id) {
    // PAM 19/10 — mesuré au simulateur (invité, Paris) : « Chat » ouvrait la
    // liste des messages avec l'erreur brute « Missing auth token… », et
    // « Photo du spot » faisait prendre une photo dont l'envoi échouait.
    // Même porte d'entrée que PawPoints / Balade / Publier.
    if (!_viewerLoggedIn && (id == 'chat' || id == 'photo')) {
      SignupWallSheet.show(trigger: 'pawmap');
      return;
    }
    switch (id) {
      case 'around':
        unawaited(_openAroundMeSheet());
      case 'directions':
        _pickedSpotPos = _currentCenter;
        _pickAddress.value = '';
        _pickingRoutePos.value = true;
        unawaited(_refreshPickAddress());
      case 'live_friends':
        unawaited(_openLiveFriendsSheet());
      case 'chat':
        _openCircleChat();
      case 'photo':
        unawaited(_startSpotPhoto());
      case 'spots':
        unawaited(_openSpotsList());
      case 'tag':
        _startSpotPicking();
      case 'report':
        _startReportPicking();
      case 'feed':
        _openScreen(() => const AlertsScreen());
      case 'pawpoints':
        // 607 (idée de Daniel) — la page PawPoints, onglet Récompenses
        // (solde, collection de peluches, échanges). Page empilée avec son
        // retour, comme « Voir signaux » (ce n'est pas un onglet du menu).
        if (!_viewerLoggedIn) {
          SignupWallSheet.show(trigger: 'pawmap');
          return;
        }
        unawaited(() async {
          await Get.to(() => const PawspotLeaderboardScreen(initialTab: 3));
          if (mounted) unawaited(_plush.refreshTodayCount());
        }());
      default:
        debugPrint('[PawMap] bouton de rail inconnu : $id');
    }
  }

  /// Appui long sur un bouton du rail → sa bulle d'explication, avec
  /// « Essayer » (fait l'action) et « Personnaliser ».
  void _showRailHelp(String id) {
    // v602 — « Voir signaux » vit dans la barre de droite : sa bulle y
    // renvoie aussi (« Personnaliser » ouvre le réglage de droite).
    final bool right = pawRailSpecOf(id) == null;
    final spec = pawRailSpecOf(id) ?? pawCapsuleSlotOf(id);
    if (spec == null) return;
    showPawMapSheet<void>(
      context,
      Builder(
        builder: (ctx) => PawRailHelpSheet(
          title: spec.label,
          help: spec.help,
          color: spec.color,
          icon: spec.icon,
          onDo: () {
            Navigator.of(ctx).pop();
            _onRailTap(id);
          },
          onCustomize: () {
            Navigator.of(ctx).pop();
            if (right) {
              unawaited(_openCapsuleCustomize());
            } else {
              _openRailCustomize();
            }
          },
        ),
      ),
    );
  }

  /// Appui long sur une action du dock / de la feuille → son explication.
  void _showDockHelp(String id) {
    // UNE seule source (kPawDockSpecs) : la même que l'écran d'aide.
    final d = pawDockSpecOf(id);
    if (d == null) return;
    showPawMapSheet<void>(
      context,
      PawRailHelpSheet(title: d.label, help: d.help, color: d.color, icon: d.icon),
    );
  }

  /// Menu de personnalisation : ordre et choix, enregistrés sur le compte.
  /// v587 (point 5) — Daniel : « réordonner les boutons de gauche, sur
  /// certains Android c'est mou ». Chaque dépôt redessinait TOUT l'écran de
  /// la carte (setState + marqueurs) et réveillait tous ses observateurs
  /// (écriture des préférences) pendant que la liste bougeait encore. La
  /// liste vit désormais seule ; le rail et le compte sont mis à jour UNE
  /// fois, à la fermeture du menu.
  Future<void> _openRailCustomize() async {
    List<String>? chosen;
    await showPawMapSheet<void>(
      context,
      PawRailCustomizeSheet(
        order: _railOrder,
        onChanged: (order) => chosen = order,
      ),
    );
    final order = chosen;
    if (order == null || !mounted) return;
    setState(() => _railOrder = order);
    // 607 — + `no_pawpoints` si PawPoints a été masqué (même règle que le site).
    _prefs.update({'rail': railOrderToSave(order)});
  }

  // ─── v584 — FEUILLE GLISSANTE (3 positions) + bouton principal ───────────

  late final DraggableScrollableController _sheetCtl =
      DraggableScrollableController();

  /// Position courante de la feuille (fraction de la hauteur disponible) —
  /// les rails se retirent quand la feuille dépasse sa position basse.
  final RxDouble _sheetExtent = 0.0.obs;
  /// v587 — feuille ouverte au-delà de sa position rangée (seuil seulement).
  final RxBool _sheetUp = false.obs;

  /// v585 (Daniel, build 584 : puce « Amis seulement » coupée en bas de la
  /// feuille sur son Samsung) — la position basse montre TOUT l'en-tête
  /// (poignée + bouton principal + ligne d'état), mesuré, jamais moins de
  /// 100 dp.
  final GlobalKey _sheetHeaderKey = GlobalKey();
  double _sheetHeaderH = 0;
  /// v586 — au repos la feuille est RANGÉE : seule la poignée « Options »
  /// (pilule 32 + air) occupe le bas. Rails, pilule de suivi et logo Google
  /// se posent au-dessus d'elle.
  double get _sheetPeekPx => 50.h;

  void _measureSheetHeader() {
    final box =
        _sheetHeaderKey.currentContext?.findRenderObject() as RenderBox?;
    if (box == null || !box.hasSize) return;
    final h = box.size.height;
    if ((h - _sheetHeaderH).abs() > 0.5 && mounted) {
      final wasLow = _sheetIsLow;
      setState(() => _sheetHeaderH = h);
      if (wasLow) {
        WidgetsBinding.instance
            .addPostFrameCallback((_) => unawaited(_sheetTo(PawSheetStop.low)));
      }
    }
  }
  bool _sheetIsLow = true;


  /// Hauteur (px) du menu du bas sous la carte. Dans les onglets, la feuille
  /// doit rester AU-DESSUS de toute la barre « patte » (pilule + saillie de la
  /// patte, `pawTabBarTotalHeight`) : la zone tactile de la patte est
  /// centrée, exactement là où vivent la poignée et le bouton principal, et
  /// elle passe devant le corps (Daniel : « le menu ne doit gêner AUCUN
  /// bouton »). Empilée hors onglets, seule la barre système reste.
  double _menuInset(BuildContext context) {
    final double sys = _systemBottomInset(context);
    if (_tabBarLift(context) > 0) return sys;
    return pawTabBarTotalHeight(sys);
  }

  /// v585 — CAUSE du bug 1 de Daniel (puce « Amis seulement » sous le menu,
  /// patte posée sur le bouton principal), mesurée sur l'émulateur avec la
  /// barre à 3 boutons : la PawMap vit dans le `body` d'un Scaffold en
  /// `extendBody`, qui RETIRE le bas de `viewPadding` à ses enfants → ici
  /// `viewPadding.bottom` valait 0 alors que le menu (posé par le wrapper, qui
  /// lit la vraie valeur, 48) était remonté de 48 : la feuille était posée
  /// 48 dp TROP BAS, sous la pilule et la patte. On lit donc l'inset de la
  /// FENÊTRE, exactement comme le menu du bas.
  double _systemBottomInset(BuildContext context) =>
      windowBottomViewPadding(context);

  /// v585 (Daniel, émulateur : « tu vois, c'est coupé » — une bande de
  /// carte entre le bas de la feuille et la pilule du menu) — la feuille
  /// descend désormais JUSQU'AU BAS de l'écran, DERRIÈRE le menu (la zone
  /// transparente autour de la pilule montre la feuille, pas la carte) ; son
  /// contenu garde un air en bas = hauteur du menu + 16, pour que le dernier
  /// élément défile au-dessus de la pilule. La hauteur « basse » visible
  /// reste mesurée AU-DESSUS du menu (`_sheetLowPx`).
  double _sheetAvailableHeight(BuildContext context) {
    final mq = MediaQuery.of(context);
    return math.max(200.0, mq.size.height);
  }

  /// v586 — position basse de la feuille = 0 (rangée derrière la poignée).
  double get _sheetLowPx => 0;

  /// v584 — clé de mesure du haut de l'écran (en-tête + rangée Partager /
  /// Agrandir) : la feuille en position haute s'arrête DESSOUS, elle ne
  /// passe jamais sous ces commandes (vu au parcours simulateur).
  final GlobalKey _topAreaKey = GlobalKey();

  double _sheetHighFraction(BuildContext context) {
    final h = _sheetAvailableHeight(context);
    final mq = MediaQuery.of(context);
    final box = _topAreaKey.currentContext?.findRenderObject() as RenderBox?;
    final topArea = (box != null && box.hasSize)
        ? box.size.height
        : PawMapTheme.pillHeight.h + 56.h;
    final top = mq.viewPadding.top + topArea + 8.h;
    return ((h - top) / h).clamp(0.55, 0.9).toDouble();
  }

  Future<void> _sheetTo(PawSheetStop stop) async {
    if (!_sheetCtl.isAttached) return;
    final h = _sheetAvailableHeight(context);
    final size = switch (stop) {
      PawSheetStop.low => (_sheetLowPx / h).clamp(0.0, 0.6).toDouble(),
      PawSheetStop.mid => 0.46,
      PawSheetStop.high => _sheetHighFraction(context),
    };
    try {
      await _sheetCtl.animateTo(size,
          duration: const Duration(milliseconds: 320), curve: Curves.easeOutCubic);
    } catch (_) {/* feuille démontée */}
  }

  void _onSheetMoved() {
    // v584 — le DraggableScrollableController notifie aussi PENDANT la mise
    // en page (re-clamp de l'étendue) : écrire un Rx à ce moment-là lève
    // « setState() called during build » (vu au parcours simulateur). On
    // reporte alors la mise à jour à la fin de la frame.
    final phase = SchedulerBinding.instance.schedulerPhase;
    if (phase == SchedulerPhase.persistentCallbacks ||
        phase == SchedulerPhase.midFrameMicrotasks) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _applySheetMoved();
      });
      return;
    }
    _applySheetMoved();
  }

  void _applySheetMoved() {
    if (!_sheetCtl.isAttached) return;
    final size = _sheetCtl.size;
    _sheetExtent.value = size;
    // v587 (point 5) — les barres et la poignée n'écoutent plus que le
    // FRANCHISSEMENT du seuil (rangée / ouverte), pas chaque pixel du
    // glissement : avant, la rangée des rails se reconstruisait à chaque
    // image pendant que la feuille glissait (mou sur Android d'entrée de gamme).
    final up = size > 0.03;
    if (_sheetUp.value != up) _sheetUp.value = up;
    final h = _sheetAvailableHeight(context);
    final low = (_sheetLowPx / h).clamp(0.0, 0.6).toDouble();
    final isLow = size <= low + 0.03;
    if (isLow != _sheetIsLow) {
      _sheetIsLow = isLow;
      _prefs.update({'panelCollapsed': isLow});
      if (mounted) setState(() {});
    }
  }

  Widget _buildSheet() {
    WidgetsBinding.instance.addPostFrameCallback((_) => _measureSheetHeader());
    final Color roleColor =
        PawMapLegend.roleColor(_role.isEmpty ? 'owner' : _role);
    return PawMapSheet(
      controller: _sheetCtl,
      availableHeight: _sheetAvailableHeight(context),
      peekHeight: _sheetLowPx,
      bottomPadding: _menuInset(context) + 16.h,
      highFraction: _sheetHighFraction(context),
      // v586 — toucher la poignée de la feuille ouverte = la ranger.
      onGripTap: () => unawaited(_sheetTo(PawSheetStop.low)),
      header: NotificationListener<SizeChangedLayoutNotification>(
        onNotification: (_) {
          WidgetsBinding.instance
              .addPostFrameCallback((_) => _measureSheetHeader());
          return false;
        },
        child: SizeChangedLayoutNotifier(
          child: KeyedSubtree(
            key: _sheetHeaderKey,
            // v589 — Daniel : « le menu paramètre, plus beau, réorganisé ».
            // En-tête clair (roue + titre + croix), puis le bouton principal.
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _sheetTitleRow(),
                SizedBox(height: 10.h),
                _buildPrimaryAction(),
              ],
            ),
          ),
        ),
      ),
      children: [
        // ── Carte 1 : ce que je veux voir (familles + filtres) ──
        _sheetCard(
          key: const ValueKey<String>('sheet_card_see'),
          tone: roleColor,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // v586 (point 7) — une pastille INDÉPENDANTE par famille.
              _buildSeeSection(),
              Obx(() {
                // Idée 1 — carte vide = une action (au zoom quartier).
                final empty = _membersShown.value == 0 &&
                    _zoomLevel >= 12 &&
                    _worldMembers.isNotEmpty;
                if (!empty) return const SizedBox.shrink();
                return Padding(
                  padding: EdgeInsets.only(top: 10.h),
                  child: PawMapEmptyCard(
                    viewerRole: _role,
                    onAction: _onEmptyAction,
                  ),
                );
              }),
            ],
          ),
        ),
        SizedBox(height: 12.h),
        // ── Carte 2 : raccourcis (amis, abonnements, actions, outils) ──
        _sheetCard(
          key: const ValueKey<String>('sheet_card_shortcuts'),
          tone: PawMapTheme.accent,
          title: 'pawmap589_shortcuts'.tr,
          icon: Icons.bolt_rounded,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // v585 (bugs 14/15) — Amis et Mes abonnements, en deux tuiles.
              Row(
                children: [
                  Expanded(
                    child: _quickTile(
                      key: const ValueKey<String>('pawmap_btn_friends'),
                      icon: Icons.favorite_rounded,
                      label: 'pawmap585_btn_friends'.tr,
                      color: PawMapLegend.friend,
                      onTap: () => Get.to(() => const FriendsScreen()),
                    ),
                  ),
                  SizedBox(width: 8.w),
                  Expanded(
                    child: _quickTile(
                      key: const ValueKey<String>('pawmap_btn_subs'),
                      icon: Icons.workspace_premium_rounded,
                      label: 'pawmap585_btn_subs'.tr,
                      color: PawMapTheme.pawFollow,
                      onTap: _openSubscriptionsSheet,
                    ),
                  ),
                ],
              ),
              SizedBox(height: 6.h),
              _buildPanelActions(),
              Divider(
                height: 14.h,
                color: AppColors.softTint(PawMapTheme.accent, 0.12),
              ),
              Obx(() => PawMapDockRow(
                    grid: true,
                    nightMode: _nightMode.value,
                    onSos: _openSosAnimal,
                    onShare: _shareCurrentMap,
                    onLayers: _openLayersSheet,
                    onNight: _toggleNightMode,
                    onHistory: _openHistory,
                    onLongPress: _showDockHelp,
                  )),
            ],
          ),
        ),
        SizedBox(height: 12.h),
        // ── Carte 3 : mes abonnements sur la carte ──
        _sheetCard(
          key: const ValueKey<String>('sheet_card_subs'),
          tone: PawMapTheme.pawFollow,
          title: 'pawmap585_subs_title'.tr,
          icon: Icons.workspace_premium_rounded,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _buildPanelModules(),
              Align(
                alignment: Alignment.centerRight,
                child: GestureDetector(
                  onTap: _showPawMapToggleInfo,
                  behavior: HitTestBehavior.opaque,
                  child: Padding(
                    padding: EdgeInsets.only(top: 6.h),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.info_outline_rounded,
                            size: 13.sp, color: PawMapTheme.pawFollow),
                        SizedBox(width: 4.w),
                        Text(
                          'pawmap_toggle_info_chip'.tr,
                          style: PawMapTheme.font(
                              size: 11.sp,
                              weight: FontWeight.w700,
                              color: PawMapTheme.pawFollow),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  /// v589 — en-tête du panneau : roue orange, « Options de la carte », croix.
  Widget _sheetTitleRow() {
    return Row(
      key: const ValueKey<String>('sheet_title_row'),
      children: [
        Container(
          width: 34.w,
          height: 34.w,
          decoration: const BoxDecoration(
            shape: BoxShape.circle,
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0xFFF5551A), Color(0xFFE53715)],
            ),
          ),
          child: Icon(Icons.settings_rounded, size: 18.sp, color: Colors.white),
        ),
        SizedBox(width: 10.w),
        Expanded(
          child: Text(
            'pawmap589_options'.tr,
            style: PawMapTheme.fontOn(context, size: 17.sp, weight: FontWeight.w800),
          ),
        ),
        Semantics(
          button: true,
          label: 'pawmap_coach_close'.tr,
          child: GestureDetector(
            key: const ValueKey<String>('sheet_close'),
            behavior: HitTestBehavior.opaque,
            onTap: () => unawaited(_sheetTo(PawSheetStop.low)),
            child: Container(
              width: 34.w,
              height: 34.w,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: AppColors.softTint(PawMapTheme.accent, 0.10),
              ),
              child: Icon(Icons.close_rounded, size: 19.sp, color: PawMapTheme.accent),
            ),
          ),
        ),
      ],
    );
  }

  /// v589 — carte du panneau : fond du panneau, liseré et ombre teintés,
  /// titre facultatif avec son icône (jamais de gris).
  Widget _sheetCard({
    Key? key,
    required Color tone,
    required Widget child,
    String? title,
    IconData? icon,
  }) {
    final bool dark = PawMapTheme.isDark(context);
    return Container(
      key: key,
      padding: EdgeInsets.fromLTRB(12.w, 12.h, 12.w, 12.h),
      decoration: BoxDecoration(
        color: dark ? AppColors.softTint(tone, 0.10) : Colors.white,
        borderRadius: BorderRadius.circular(20.r),
        border: Border.all(color: tone.withValues(alpha: dark ? 0.35 : 0.18)),
        boxShadow: [
          BoxShadow(
            color: tone.withValues(alpha: 0.08),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null) ...[
            Row(
              children: [
                Container(
                  width: 26.w,
                  height: 26.w,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppColors.softTint(tone, 0.14),
                  ),
                  child: Icon(icon ?? Icons.circle, size: 15.sp,
                      color: PawMapTheme.toneOn(context, tone)),
                ),
                SizedBox(width: 8.w),
                Expanded(
                  child: Text(
                    title,
                    style: PawMapTheme.fontOn(context,
                        size: 14.sp, weight: FontWeight.w800),
                  ),
                ),
              ],
            ),
            SizedBox(height: 10.h),
          ],
          child,
        ],
      ),
    );
  }

  /// v589 — tuile compacte (Amis, Mes abonnements) : 46 dp, couleur de la
  /// fonction, icône dans un disque, texte sur une ligne.
  Widget _quickTile({
    Key? key,
    required IconData icon,
    required String label,
    required Color color,
    required VoidCallback onTap,
  }) {
    return PawPressable(
      key: key,
      label: label,
      onTap: onTap,
      child: Container(
        // v589 — Daniel : « que My subscriptions ne soit coupé sur aucun
        // bouton » : hauteur MINIMALE, le libellé passe sur 2 lignes si besoin.
        constraints: BoxConstraints(minHeight: 46.h),
        padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 6.h),
        decoration: BoxDecoration(
          color: AppColors.softTint(color, PawMapTheme.isDark(context) ? 0.18 : 0.08),
          borderRadius: BorderRadius.circular(14.r),
          border: Border.all(color: color.withValues(alpha: 0.35), width: 1.2),
        ),
        child: Row(
          children: [
            Container(
              width: 28.w,
              height: 28.w,
              decoration: BoxDecoration(shape: BoxShape.circle, color: color),
              child: Icon(icon, size: 15.sp, color: Colors.white),
            ),
            SizedBox(width: 8.w),
            Expanded(
              child: Text(
                label,
                maxLines: 2,
                softWrap: true,
                style: PawMapTheme.font(
                    size: 12.5.sp,
                    weight: FontWeight.w800,
                    height: 1.15,
                    color: PawMapTheme.toneOn(context, color)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// Historique (dock) : avantage PawFollow (option C) ; sinon la boutique.
  void _openHistory() {
    if (_pawSpotController.followActive.value) {
      _openScreen(() => const BookingsHistoryScreen());
    } else {
      unawaited(_promptSubscriptionRequired(1));
    }
  }

  /// UN bouton principal, CONTEXTUEL (Daniel : « il change selon la
  /// situation ») :
  ///   · suivi en pause → Reprendre le suivi ;
  ///   · sans compte → Crée ton compte ;
  ///   · propriétaire sans demande → Publier ma demande ;
  ///   · gardien / promeneur avec des demandes autour → Proposer mes services
  ///     (la plus proche) ;
  ///   · sinon → Partager ma position (ou la feuille de durée si déjà actif).
  Widget _buildPrimaryAction() {
    return Obx(() {
      _requests.length;
      _myRequests.length;
      _liveMap.staleTick.value;
      final live = _liveMap.broadcasting.value;
      final role = _role;
      final Color roleColor = PawMapLegend.roleColor(role.isEmpty ? 'owner' : role);
      final Widget button;
      if (_followUserId != null && _followPaused) {
        button = PawSignatureButton(
          key: const ValueKey<String>('pawmap_primary'),
          label: 'pawmap_primary_resume_follow'.tr,
          icon: Icons.play_arrow_rounded,
          color: PawMapLegend.pawFollow,
          onTap: _resumeFollow,
        );
      } else if (!_viewerLoggedIn) {
        button = PawSignatureButton(
          key: const ValueKey<String>('pawmap_primary'),
          label: 'pawmap_member_signup_to_book'.tr,
          icon: Icons.person_add_alt_1_rounded,
          color: roleColor,
          onTap: () => SignupWallSheet.show(trigger: 'booking'),
        );
      } else if (live) {
        // v584 (25/09, point 14) — je PARTAGE : le bouton le dit (violet
        // PawFollow), un appui ouvre durée / arrêter. Plus d'interrupteur
        // en haut : UNE action, UN libellé.
        button = PawSignatureButton(
          key: const ValueKey<String>('pawmap_primary'),
          label: _isSitterOrWalker
              ? 'pawmap_primary_live_on_walk'.tr
              : 'pawmap_primary_live_on'.tr,
          icon: Icons.podcasts_rounded,
          color: PawMapLegend.pawFollow,
          onTap: () => unawaited(_openLiveDurationSheet()),
        );
      } else if (role == 'owner' && _myRequests.isEmpty) {
        button = PawSignatureButton(
          key: const ValueKey<String>('pawmap_primary'),
          label: 'pawmap_primary_publish'.tr,
          icon: Icons.campaign_rounded,
          color: roleColor,
          onTap: () => unawaited(_openPublishForm()),
        );
      } else if (_isSitterOrWalker && _requests.isNotEmpty) {
        button = PawSignatureButton(
          key: const ValueKey<String>('pawmap_primary'),
          label: 'pawmap_primary_propose'.tr,
          icon: Icons.volunteer_activism_rounded,
          color: roleColor,
          onTap: () {
            final sorted = _requests.toList()
              ..sort((a, b) => _reqKm655(a).compareTo(_reqKm655(b)));
            _showRequestBottomSheet(sorted.first);
          },
        );
      } else {
        // Gardien / promeneur : « Partager ma balade en direct » (violet) ;
        // propriétaire : « Partager ma position » (couleur du rôle).
        button = PawSignatureButton(
          key: const ValueKey<String>('pawmap_primary'),
          label: _isSitterOrWalker
              ? 'pawmap_primary_share_walk'.tr
              : 'pawmap_primary_share_live'.tr,
          icon: Icons.share_location_rounded,
          color: _isSitterOrWalker ? PawMapLegend.pawFollow : roleColor,
          onTap: _startLiveShareFromPrimary,
        );
      }
      // v584 (25/09, point 3) — plus petit (52 dp) : Daniel le trouvait trop
      // gros ; et la ligne d'état (amis seulement, en direct) sous le bouton,
      // jamais posée sur les commandes de la carte (point 12).
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(height: 52.h, child: button),
          _buildSheetStatusRow(live: live),
        ],
      );
    });
  }

  /// v584 (25/09, point 12) — puces d'état SOUS le bouton principal :
  /// « Amis seulement » (→ feuille de visibilité) et « En direct · 3h58 »
  /// (→ durée / arrêter) quand le bouton principal dit autre chose.
  Widget _buildSheetStatusRow({required bool live}) {
    final chips = <Widget>[];
    if (_friendsOnly) {
      chips.add(PawMapStatusChip(
        key: const ValueKey<String>('pawmap_status_friends_only'),
        label: _visibility == 'hidden'
            ? 'pawmap586_vis_choice_hidden'.tr
            : 'pawmap_status_friends_only'.tr,
        icon: Icons.visibility_off_rounded,
        color: PawMapLegend.ink,
        onTap: _openVisibilitySheet,
      ));
    }
    if (live) {
      final rem = _liveMap.remaining;
      String label = 'pawmap_status_live'.tr;
      if (rem != null) {
        final h = rem.inHours;
        final m = rem.inMinutes % 60;
        label = '$label · ${h > 0 ? '${h}h${m.toString().padLeft(2, '0')}' : '${rem.inMinutes} min'}';
      }
      chips.add(PawMapStatusChip(
        key: const ValueKey<String>('pawmap_status_live'),
        label: label,
        icon: Icons.podcasts_rounded,
        color: _liveMap.liveStatus.value == LiveShareStatus.lost
            ? const Color(0xFFE28800)
            : PawMapLegend.pawFollow,
        breathing: _liveMap.liveStatus.value != LiveShareStatus.lost,
        onTap: () => unawaited(_openLiveDurationSheet()),
      ));
    }
    if (chips.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: EdgeInsets.only(top: 8.h),
      child: Wrap(spacing: 6.w, runSpacing: 6.h, children: chips),
    );
  }

  /// v584 (25/09, point 14) — premier usage : une phrase d'explication, puis
  /// la durée, puis le partage démarre (même chemin qu'avant : `_toggleBroadcast`).
  Future<void> _startLiveShareFromPrimary() async {
    if (!await _liveFirstHintOk()) return;
    _toggleBroadcast();
  }

  /// La toute première fois : une phrase d'explication du direct (vrai =
  /// on continue).
  Future<bool> _liveFirstHintOk() async {
    final seen = GetStorage().read('pawmap_live_hint_seen') == true;
    if (!seen) {
      try {
        GetStorage().write('pawmap_live_hint_seen', true);
      } catch (_) {/* stockage plein */}
      final ok = await showAppConfirmDialog(
        context,
        title: _isSitterOrWalker
            ? 'pawmap_primary_share_walk'.tr
            : 'pawmap_primary_share_live'.tr,
        message: 'pawmap_live_first_hint'.tr,
        confirmLabel: 'common_continue'.tr,
        cancelLabel: 'common_cancel'.tr,
        icon: Icons.share_location_rounded,
        accent: PawMapLegend.pawFollow,
        onConfirm: () async {},
      );
      if (ok != true || !mounted) return false;
    }
    return mounted;
  }

  /// Idée 1 — carte vide : le propriétaire publie, le prestataire complète
  /// son profil (onglet Profil).
  void _onEmptyAction() {
    if (_role == 'owner' || _role.isEmpty) {
      unawaited(_openPublishForm());
    } else {
      openMainTab(4);
    }
  }

  // ─── v586 (point 7) — « Ce que je veux voir » ────────────────────────────

  /// Familles affichées, dérivées des calques (une seule vérité : les
  /// calques enregistrés sur le compte, `pawMap.layers` + `memberRoles`).
  Set<String> _seeOn() => {
        if (_showFriends.value) 'friends',
        if (_showProviders.value && _memberRoles.contains('owner')) 'owners',
        if (_showProviders.value && _memberRoles.contains('sitter')) 'sitters',
        if (_showProviders.value && _memberRoles.contains('walker')) 'walkers',
        if (_showPois.value) 'places',
        if (_showPawSpots.value) 'pawspots',
        if (_showReports.value) 'reports',
        if (_showRequests.value) 'requests',
      };

  void _setRole(String role, bool on) {
    if (on) {
      _memberRoles.add(role);
      _showProviders.value = true;
    } else {
      _memberRoles.remove(role);
    }
    _memberRoles.refresh();
  }

  /// Une pastille = UNE famille, rien d'autre.
  void _toggleSee(String id) {
    final on = _seeOn().contains(id);
    switch (id) {
      case 'friends':
        _showFriends.value = !on;
      case 'owners':
        _setRole('owner', !on);
      case 'sitters':
        _setRole('sitter', !on);
      case 'walkers':
        _setRole('walker', !on);
      case 'places':
        _showPois.value = !on;
        if (!on && _poiController.enabledCategories.contains('__none__')) {
          _poiController.selectAllCategories();
        }
      case 'pawspots':
        unawaited(_togglePawSpot());
      case 'reports':
        _showReports.value = !on;
      case 'requests':
        _showRequests.value = !on;
    }
    if (mounted) setState(() {});
  }

  /// « Tout » / « Rien » : seulement les 8 familles de la section (jamais
  /// le direct PawFollow, Premium ni « Disponible aujourd'hui »).
  void _setAllSee(bool on) {
    _showFriends.value = on;
    if (on) {
      _memberRoles.addAll({'owner', 'sitter', 'walker'});
      _showProviders.value = true;
    } else {
      _memberRoles.clear();
    }
    _memberRoles.refresh();
    _showPois.value = on;
    if (on) _poiController.selectAllCategories();
    if (_showPawSpots.value != on) unawaited(_togglePawSpot());
    _showReports.value = on;
    _showRequests.value = on;
    if (mounted) setState(() {});
  }

  Widget _buildSeeSection() {
    return Obx(() {
      // Dépendances réactives de la section.
      _showFriends.value;
      _showProviders.value;
      _memberRoles.length;
      _showPois.value;
      _showPawSpots.value;
      _showReports.value;
      _showRequests.value;
      final avail = _availableTodayOnly.value;
      final verOnly = _verifiedOnly.value; // 609
      final catsOpen = _showCatFilter.value;
      Widget miniChip(String key, String label, IconData icon, bool active,
              Color tone, VoidCallback onTap) =>
          Semantics(
            button: true,
            selected: active,
            label: label,
            child: GestureDetector(
              key: ValueKey<String>(key),
              behavior: HitTestBehavior.opaque,
              onTap: onTap,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                constraints: BoxConstraints(minHeight: 34.h),
                padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 6.h),
                decoration: BoxDecoration(
                  color: tone.withValues(
                      alpha: active
                          ? (PawMapTheme.isDark(context) ? 0.30 : 0.16)
                          : (PawMapTheme.isDark(context) ? 0.12 : 0.05)),
                  borderRadius: BorderRadius.circular(12.r),
                  border: Border.all(
                      color: tone.withValues(alpha: active ? 0.7 : 0.3),
                      width: 1.2),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(icon, size: 15.sp, color: PawMapTheme.toneOn(context, tone)),
                    SizedBox(width: 5.w),
                    Flexible(
                      child: Text(label,
                          style: PawMapTheme.font(
                              size: 11.5.sp,
                              weight: FontWeight.w700,
                              color: PawMapTheme.toneOn(context, tone))),
                    ),
                  ],
                ),
              ),
            ),
          );
      return PawMapSeeSection(
        on: _seeOn(),
        onToggle: _toggleSee,
        onAll: () => _setAllSee(true),
        onNone: () => _setAllSee(false),
        counter: _buildPanelCounterRow(),
        footer: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Wrap(
              spacing: 8.w,
              runSpacing: 8.h,
              children: [
                // Idée 4 — « Disponible aujourd'hui » (filtre, pas une famille).
                miniChip(
                  'see_available_today',
                  'pawmap_sheet_available_today'.tr,
                  Icons.event_available_rounded,
                  avail,
                  PawMapTheme.walker,
                  () => _availableTodayOnly.value = !avail,
                ),
                // 609 — « Vérifiés seulement » (identité vérifiée).
                miniChip(
                  'see_verified_only',
                  'v609_filter_verified'.tr,
                  Icons.verified_rounded,
                  verOnly,
                  const Color(0xFF2B6AFD),
                  () => _verifiedOnly.value = !verOnly,
                ),
                // Types de lieux (vétos, parcs…) : le réglage fin d'avant.
                miniChip(
                  'see_place_types',
                  'pawmap586_see_place_types'.tr,
                  catsOpen
                      ? Icons.keyboard_arrow_up_rounded
                      : Icons.tune_rounded,
                  catsOpen,
                  const Color(0xFF123B9C),
                  () => _showCatFilter.value = !catsOpen,
                ),
              ],
            ),
            AnimatedSize(
              duration: const Duration(milliseconds: 200),
              curve: Curves.easeOut,
              child: catsOpen
                  ? Padding(
                      padding: EdgeInsets.only(top: 8.h),
                      child: _buildCategoryChecklist(_poiController
                          .enabledCategories
                          .where((c) => c != '__none__')
                          .toSet()),
                    )
                  : const SizedBox.shrink(),
            ),
          ],
        ),
      );
    });
  }

  // ─── v584 — préférences sur le COMPTE (MapPrefsService) ─────────────────

  late final MapPrefsService _prefs = MapPrefsService.instance;
  List<Worker> _prefWorkers = const [];

  /// Applique les préférences (copie locale d'abord, puis le compte si plus
  /// récent). [fromAccount] : la caméra du compte ne remplace la carte que si
  /// l'appareil n'a aucune mémoire locale (premier lancement ici).
  void _applyPrefs({required bool fromAccount}) {
    final p = _prefs;
    final rail = p.rail;
    if (rail != null) _railOrder = normalizeRailOrder(rail);
    // v601 — barre de droite (ordre et choix), même mécanisme.
    // v602 — « Voir signaux » passe de la gauche à la droite (au-dessus de
    // Balade) : migration des réglages enregistrés, rejouée une seule fois.
    final mig = migrateCapsuleFeed602(capsule: p.capsule, rail: p.rail);
    _capsuleOrder = mig.order;
    if (mig.changed) _capsuleMigrationPending = true;
    final layers = p.layers;
    if (layers.containsKey('places')) _showPois.value = layers['places']!;
    if (layers.containsKey('reports')) _showReports.value = layers['reports']!;
    if (layers.containsKey('members')) _showProviders.value = layers['members']!;
    if (layers.containsKey('pawspots')) _showPawSpots.value = layers['pawspots']!;
    if (layers.containsKey('live')) _showLiveLayer.value = layers['live']!;
    if (layers.containsKey('requests')) _showRequests.value = layers['requests']!;
    if (layers.containsKey('friends')) _showFriends.value = layers['friends']!;
    if (layers.containsKey('premium')) _showPremiumLayer.value = layers['premium']!;
    _showEveryone.value = pawEveryoneFromLayers(layers); // v607
    _plush.shown.value = pawPlushFromLayers(layers); // 607 — mini-peluches
    final roles = p.memberRoles;
    if (roles != null && roles.isNotEmpty) {
      _memberRoles
        ..clear()
        ..addAll(roles);
      _memberRoles.refresh();
    }
    final night = p.nightMode;
    if (night != null) _nightMode.value = night;
    // v590 — « Disponible aujourd'hui » n'est plus restauré d'une ouverture
    // à l'autre (un filtre oublié laissait la carte vide sans explication).
    
    final mode = p.routeMode;
    if (mode != null && _routeColors.containsKey(mode)) _routeMode = mode;
    final radius = p.aroundRadiusKm;
    if (radius != null) _aroundRadiusKm = radius;
    if (fromAccount) {
      final cam = p.camera;
      final lat = (cam?['lat'] as num?)?.toDouble();
      final lng = (cam?['lng'] as num?)?.toDouble();
      final zoom = (cam?['zoom'] as num?)?.toDouble();
      final localMemory = GetStorage().read(_kLastCenterKey);
      if (lat != null && lng != null && PawMapCameraMemory.savedCenter(localMemory) == null && _userPosition == null &&
          // 625 — la caméra du compte valant le repli Paris ne compte pas.
          !PawMapCameraMemory.isFallback(LatLng(lat, lng))) {
        _currentCenter = LatLng(lat, lng);
        if (zoom != null) _zoomLevel = _idleZoom = zoom;
        unawaited(_activeMapCtl().then((ctl) => ctl?.animateCamera(
            CameraUpdate.newLatLngZoom(_currentCenter, _zoomLevel))));
      }
    }
    if (mounted) setState(() {});
  }

  Map<String, bool> _layersSnapshot() => {
        'places': _showPois.value,
        'reports': _showReports.value,
        'members': _showProviders.value,
        'pawspots': _showPawSpots.value,
        'live': _showLiveLayer.value,
        'requests': _showRequests.value,
        'friends': _showFriends.value,
        'premium': _showPremiumLayer.value,
        kPawEveryoneLayerKey: _showEveryone.value, // v607
        kPawPlushLayerKey: _plush.shown.value, // 607 — mini-peluches
      };

  void _watchPrefs() {
    void pushLayers(dynamic _) => _prefs.update({'layers': _layersSnapshot()});
    _prefWorkers = [
      ever<bool>(_showPois, pushLayers),
      ever<bool>(_showReports, pushLayers),
      ever<bool>(_showProviders, pushLayers),
      ever<bool>(_showPawSpots, pushLayers),
      ever<bool>(_showLiveLayer, pushLayers),
      ever<bool>(_showRequests, pushLayers),
      ever<bool>(_showFriends, pushLayers),
      ever<bool>(_showPremiumLayer, pushLayers),
      ever<bool>(_showEveryone, pushLayers), // v607
      ever<bool>(_plush.shown, pushLayers), // 607 — mini-peluches
      ever<Set<String>>(_memberRoles,
          (r) => _prefs.update({'memberRoles': r.toList()})),
      ever<bool>(_nightMode, (v) => _prefs.update({'nightMode': v})),
      ever<bool>(_availableTodayOnly,
          (v) => _prefs.update({'availableTodayOnly': v})),
      ever<bool>(_verifiedOnly, (v) => _prefs.update({'verifiedOnly': v})), // 609
      // v586 — l'état de visibilité peut changer ailleurs (Préférences,
      // autre appareil relu) : la carte (rond « Moi », œil) suit.
      ever<String>(_prefs.mapVisibility, (_) {
        if (mounted) setState(() {});
      }),
    ];
  }

  // ─── v584 — découverte guidée (idée 7 : 3 bulles, 3 lancements max) ─────

  static bool _coachShownThisSession = false;

  /// v589 — toucher en deux temps (zoom puis fiche) : dernier rond touché.
  String? _focusTapId;

  // ── 623 (maquette 26/10) — sélection, ressort, éclatement, point en direct ──
  /// Incrémenté à chaque image du ressort / du pouls : la carte se redessine.
  final RxInt _rev2610 = 0.obs;
  /// Pas du ressort du rond sélectionné (index dans kPawSpringSteps2610).
  int _springIdx2610 = kPawSpringSteps2610.length - 1;
  Timer? _springTimer2610;
  /// Groupe ÉCLATÉ : clé, centre, membres (6 sur 72 pt, le reste sur 132).
  ({String key, LatLng hub, List<Map<String, dynamic>> members})? _spider2610;
  /// Pouls du point « en direct » (6 images sur 1,8 s), seulement s'il y en a un.
  int _livePhase2610 = 0;
  Timer? _liveTimer2610;
  bool _anyLive2610 = false;

  double get _selScale2610 =>
      pawSpringScale2610(kPawSpringSteps2610[_springIdx2610].toDouble());

  void _startSpring2610() {
    _springTimer2610?.cancel();
    _springIdx2610 = 0;
    _rev2610.value++;
    _springTimer2610 = Timer.periodic(const Duration(milliseconds: 40), (t) {
      if (!mounted) return t.cancel();
      // Pas suivant dont l'instant est atteint (pas de 40 ms, puis 60 ms).
      if (_springIdx2610 >= kPawSpringSteps2610.length - 1) {
        t.cancel();
        return;
      }
      final elapsed = (t.tick * 40);
      var i = _springIdx2610;
      while (i < kPawSpringSteps2610.length - 1 && kPawSpringSteps2610[i + 1] <= elapsed) {
        i++;
      }
      if (i != _springIdx2610) {
        _springIdx2610 = i;
        _rev2610.value++;
      }
    });
  }

  void _syncLiveTimer2610() {
    if (_anyLive2610 && !_reduceMotion) {
      _liveTimer2610 ??= Timer.periodic(const Duration(milliseconds: 300), (_) {
        if (!mounted || _cameraMoving) return;
        // 639 — onde PawFollow (1,8 s en 6 images) : compteur à part, le
        // cache des marqueurs n'est pas vidé.
        _livePhase2610 = (_livePhase2610 + 1) % (kPawPins639 ? kPawWaveSteps639 : 6);
        if (kPawPins639) {
          _waveRev639.value++;
        } else {
          _rev2610.value++;
        }
      });
    } else {
      _liveTimer2610?.cancel();
      _liveTimer2610 = null;
    }
  }

  /// Ferme l'éclatement d'un groupe (et remet la caméra si [restore]).
  void _closeSpider2610({bool restore = true}) {
    if (_spider2610 == null) return;
    _spider2610 = null;
    _clearFocus(restore: restore);
    _rev2610.value++;
    if (mounted) setState(() {});
  }

  // 626 — `_openSpider2610` supprimé : l'éclatement en anneaux fixes de
  // 72/132/192 pt jetait les membres en mer au dézoom (bug du 27/10).

  // v590 — handoff §2/§4 : la carte focus et le cadrage d'avant le zoom.
  final Rxn<PawFocusInfo> _focusCard = Rxn<PawFocusInfo>();
  CameraPosition? _focusSavedCam;

  /// 1er appui sur un marqueur : la carte vole dessus (marqueur ~60 px
  /// au-dessus du centre, +1,5 niveau de zoom), la carte focus apparaît.
  /// Le cadrage d'avant est retenu pour ✕.
  void _focusFirstTap(LatLng target, PawFocusInfo info) {
    _holdCamera(); // v605 — une fiche ouverte garde la caméra
    _focusSavedCam ??= CameraPosition(target: _currentCenter, zoom: _zoomLevel);
    _focusTapId = info.key;
    _focusTapAt = DateTime.now();
    _focusCard.value = info;
    _startSpring2610(); // 623 — rond sélectionné : ressort 1 → 1,18
    if (mounted) setState(() {});
    // 623 — dans un groupe éclaté, la caméra ne bouge pas (maquette).
    if (_spider2610 != null) return;
    _fade.pulse();
    unawaited(() async {
      final ctl = await _activeMapCtl();
      if (ctl == null) return;
      // 623 (maquette 26/10) — zoom +2 CENTRÉ sur le profil touché, pour
      // les 3 rôles (avant : +1,5, plafonné à 18, et rien au-delà de 18).
      final double z = math.min(_zoomLevel + 2, 20.0);
      await ctl.animateCamera(CameraUpdate.newLatLngZoom(target, z));
    }());
  }

  /// Ferme la carte focus ; [restore] = ✕ → retour au cadrage d'avant.
  void _clearFocus({bool restore = false}) {
    final saved = _focusSavedCam;
    final had = _focusCard.value != null || _focusTapId != null;
    _focusSavedCam = null;
    _focusTapId = null;
    _focusTapAt = null;
    _focusCard.value = null;
    if (restore && saved != null) {
      _fade.pulse();
      unawaited(() async {
        final ctl = await _activeMapCtl();
        await ctl?.animateCamera(CameraUpdate.newCameraPosition(saved));
      }());
    }
    if (had && mounted) setState(() {});
  }

  /// Vrai si [key] vient d'être touché une 1re fois (≤ 30 s) : 2e appui.
  bool _isSecondTap(String key) =>
      _focusTapId == key &&
      _focusTapAt != null &&
      DateTime.now().difference(_focusTapAt!) < const Duration(seconds: 30);
  DateTime? _focusTapAt;
  int _coachStep = -1;

  /// v584 (25/09, point 13) — PREMIER lancement seulement : mémorisé sur le
  /// compte (`coachShown`) ET l'appareil (`pawmap_intro_seen_count`), marqué
  /// dès l'affichage (jamais re-posé au retour d'un onglet, à la réouverture
  /// ni après une mise à jour). Reste consultable par « ? ».
  void _maybeStartCoach() {
    int deviceCount = 0;
    try {
      deviceCount = (GetStorage().read('pawmap_intro_seen_count') as num?)?.toInt() ?? 0;
    } catch (_) {/* stockage illisible : on ne re-montre pas pour autant */}
    if (!shouldShowPawMapCoach(
      accountCount: _prefs.coachShown,
      deviceCount: deviceCount,
      shownThisSession: _coachShownThisSession,
    )) {
      return;
    }
    _coachShownThisSession = true;
    _markCoachSeen();
    if (mounted) setState(() => _coachStep = 0);
  }

  void _markCoachSeen() {
    try {
      GetStorage().write('pawmap_intro_seen_count', 1);
    } catch (_) {/* stockage plein */}
    if (_prefs.coachShown < 1) _prefs.update({'coachShown': 1});
  }

  void _coachNext() {
    if (!mounted) return;
    setState(() => _coachStep += 1);
    if (_coachStep >= PawMapCoach.steps) _coachDone();
  }

  void _coachDone() {
    if (!mounted) return;
    setState(() => _coachStep = -1);
    _markCoachSeen();
    _maybeAnnounce();
  }

  /// v589 — fenêtre d'annonce (admin), une fois par appareil, jamais par-
  /// dessus la découverte guidée : elle attend la fin des bulles.
  void _maybeAnnounce() {
    if (_coachStep >= 0) return;
    Future<void>.delayed(const Duration(milliseconds: 900), () {
      if (!mounted || _coachStep >= 0) return;
      unawaited(maybeShowPawMapAnnouncement(context,
          canShow: () => mounted && _coachStep < 0));
    });
  }
  /// v552 — « Chat du cercle » : ouvre la messagerie du rôle courant.
  void _openCircleChat() {
    final role = (Get.isRegistered<AuthController>()
            ? (Get.find<AuthController>().userRole.value ?? '')
            : '')
        .toLowerCase();
    if (role == 'sitter' || role == 'walker') {
      _openScreen(() => const SitterChatScreen());
    } else {
      _openScreen(() => const ChatScreen());
    }
  }

  /// v552 — ouvre l'élément partagé par un lien (`/spot/:id`, `/alert/:id`).
  /// Daniel : « selon ce qu'on partage, que ça tombe sur la chose précise ».
  Future<void> _openSharedTarget({String? spotId, String? reportId}) async {
    _holdCamera(); // v605
    final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
    if (api == null) return;
    spotId ??= '';
    reportId ??= '';
    try {
      if (spotId.isNotEmpty) {
        final res = await api.get('/pawspots/$spotId', requiresAuth: true);
        final m = (res is Map ? (res['spot'] ?? res) : null) as Map?;
        final lat = (m?['lat'] as num?)?.toDouble();
        final lng = (m?['lng'] as num?)?.toDouble();
        if (lat != null && lng != null) {
          await _animateFollowCamera(LatLng(lat, lng), zoom: 16);
          _currentCenter = LatLng(lat, lng);
          await _pawSpotController.loadNearby(_currentCenter, radiusM: _spotRadiusM);
        }
        final spot = _pawSpotController.spots
            .firstWhereOrNull((s) => s.id == spotId);
        if (spot != null && mounted) _showPawSpotDetail(spot);
        return;
      }
      if (reportId.isNotEmpty) {
        final res = await api.get('/map-reports/$reportId', requiresAuth: true);
        final m = (res is Map ? (res['report'] ?? res) : null) as Map?;
        final coords = ((m?['location'] as Map?)?['coordinates'] as List?);
        if (coords != null && coords.length >= 2) {
          final lat = (coords[1] as num).toDouble();
          final lng = (coords[0] as num).toDouble();
          await _animateFollowCamera(LatLng(lat, lng), zoom: 16);
          _currentCenter = LatLng(lat, lng);
          _showReports.value = true;
          await _reportController.loadNearby(_currentCenter);
        }
        if (mounted) _openScreen(() => const AlertsScreen());
      }
    } catch (e) {
      debugPrint('[PawMap] lien partagé introuvable : $e');
    }
  }

  // ─── v552 — NOUVELLES ACTIONS DU DOCK ────────────────────────────────────

  /// Partage un lien qui rouvre la carte EXACTEMENT ici (position + zoom).
  /// Daniel : « quand on partage un lien, que ça tombe sur la chose précise ».
  /// Le site sait lire ?lat/?lng/?z et l'app capte le lien universel.
  /// v584 — acquisition : le lien porte aussi la VILLE (`city=`), pour
  /// que le site ouvre la bonne page de ville sans compte et que l'app
  /// retombe sur ses pieds même sans coordonnées.
  Future<void> _shareCurrentMap() async {
    final c = _currentCenter;
    String city = '';
    try {
      final a = await LocationService()
          .getAddressFromCoordinates(c.latitude, c.longitude)
          .timeout(const Duration(seconds: 3), onTimeout: () => null);
      city = (a?['city'] ?? '').toString().trim();
    } catch (_) {/* sans ville */}
    final url = 'https://www.hopetsit.com/map'
        '?lat=${c.latitude.toStringAsFixed(5)}'
        '&lng=${c.longitude.toStringAsFixed(5)}'
        '&z=${_zoomLevel.round()}'
        '${city.isEmpty ? '' : '&city=${Uri.encodeQueryComponent(city)}'}';
    await SharePlus.instance.share(
      ShareParams(
        text: '${'pawmap_share_map_text'.tr}\n$url',
        subject: 'PawMap — HoPetSit',
      ),
    );
  }

  /// SOS animal : signalement prioritaire + alerte aux membres dans 10 km.
  /// On demande confirmation (c'est une notification envoyée à de vraies
  /// personnes) puis on appelle POST /map-reports/sos.
  Future<void> _openSosAnimal() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.card(context),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22.r),
        ),
        title: Row(
          children: [
            Icon(Icons.sos_rounded, color: PawMapTheme.danger, size: 22.sp),
            SizedBox(width: 8.w),
            Expanded(
              child: Text(
                'pawmap_sos_title'.tr,
                style: PawMapTheme.font(
                    size: 17.sp,
                    weight: FontWeight.w800,
                    color: AppColors.textPrimary(context)),
              ),
            ),
          ],
        ),
        content: Text(
          Units657.text('pawmap_sos_body'.tr),
          style: PawMapTheme.font(
              size: 13.sp,
              weight: FontWeight.w500,
              color: AppColors.textSecondary(context)),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text('common_cancel'.tr),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: PawMapTheme.danger,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14.r),
              ),
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text('pawmap_sos_send'.tr),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
    if (api == null) return;
    final pos = _userPosition ?? _currentCenter;
    try {
      final res = await api.post(
        '/map-reports/sos',
        body: {
          'lat': pos.latitude,
          'lng': pos.longitude,
          'note': '',
        },
        requiresAuth: true,
      );
      final n = ((res as Map?)?['notified'] as num?)?.toInt() ?? 0;
      await _reloadAtCenter();
      CustomSnackbar.showSuccess(
        title: 'pawmap_sos_sent_title'.tr,
        message: 'pawmap_sos_sent_msg'.trParams({'count': '$n'}),
      );
    } catch (e) {
      final raw = e.toString();
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: raw.contains('SOS_COOLDOWN')
            ? 'pawmap_sos_cooldown'.tr
            : 'pawmap_sos_failed'.tr,
      );
    }
  }

  // ─── v552 — DOCK BAS DE LA CARTE AGRANDIE (spec redesign v3) ─────────────
  // Nouvelles actions demandées par la maquette. Chacune est branchée sur une
  // brique qui existe déjà dans l'app quand il y en a une (mode nuit = style
  // sombre de la carte, historique = suivi de balade, calques = les couches
  // déjà présentes) ; SOS animal est la seule vraie nouveauté produit.


  /// v565 — le rail gauche compte désormais 9 boutons : sur un petit écran il
  /// pourrait dépasser le haut de la carte. On le borne à la hauteur
  /// disponible et il défile (aligné en BAS, jamais collé au menu).
  /// v589 — bas réel (en px écran) de l'en-tête + pilule « Direct », mesuré
  /// après chaque image. Daniel : « la barre de gauche, quand il y a toutes
  /// les icônes, qu'elle ne touche pas le bouton Direct, iOS et Android ».
  /// Avant : on ne retirait que l'en-tête (≈ 72) et la marge système — la
  /// pilule Direct (≈ 42 de plus) et le minimum de 28 dp posé sur Samsung
  /// n'étaient pas comptés, d'où le chevauchement.
  double _topChromeBottom = 0;

  /// 614 — zone libre pour la carte de fête, en px écran : sous le bas
  /// MESURÉ de l'en-tête + pilule Direct/« En balade » + bandeau des filtres
  /// (`_topAreaKey`), entre les rails (mêmes marges que la pilule de suivi).
  Rect? _catchFreeZone614() {
    if (!mounted) return null;
    return pawCatchZoneFromTop614(
        _measureTopChromeBottom(), MediaQuery.sizeOf(context).width);
  }

  double _measureTopChromeBottom() {
    final box = _topAreaKey.currentContext?.findRenderObject() as RenderBox?;
    if (box == null || !box.hasSize || !box.attached) return 0;
    return box.localToGlobal(Offset(0, box.size.height)).dy;
  }

  /// 666 — base réelle des barres : au-dessus du menu ET du rond Balade quand
  /// il les remonte. La remontée n'était pas comptée : le haut de la barre de
  /// gauche passait sous la pilule « Direct ».
  double _railBase666() =>
      _railBottom(context, picking: false) +
      math.max(_qwLift634(QuickWalkSide3110.left),
          _qwLift634(QuickWalkSide3110.right));

  /// v589 — hauteur disponible pour la barre de gauche (sous la pilule
  /// Direct, au-dessus du menu), mesurée comme dans [_railScroller].
  double _railAvailableHeight() {
    final mq = MediaQuery.of(context);
    final double fallback = math.max(mq.viewPadding.top, 28.0) +
        48.h +
        // v604 — la pilule Direct est revenue en haut à gauche.
        (pawMapShowsDirectPill(_role) ? 42.h : 0);
    final double topBottom =
        _topChromeBottom > 0 ? _topChromeBottom : fallback;
    return mq.size.height - topBottom - 14.h - _railBase666();
  }

  /// v589 — écart entre les boutons : standard (10) si tout tient, sinon
  /// resserré jusqu'à 4 pour que la barre COMPLÈTE tienne sans défiler (un
  /// bouton coupé à moitié en haut, c'est laid). En dessous, elle défile.
  double _railGapFor(int buttons) {
    // v590 — bijoux de 38 dp dans une zone tactile de 44 dp (fixe), bouton
    // « Modifier » de 38×28 : écart standard 4 dp (≈ 10 dp visibles).
    const double size = 44;
    final double edit = 28.w;
    final double glass = 6.h + 4; // marge basse du verre + liseré
    final double std = 4.h;
    final double natural = buttons * (size + std) + edit + std + glass;
    final double avail = _railAvailableHeight();
    if (natural <= avail) return std;
    final double g = (avail - buttons * size - edit - glass) / (buttons + 1);
    return g.clamp(0.0, std).toDouble();
  }

  /// v601 — hauteur utile des barres (gauche ET droite) : de 14 dp sous
  /// l'en-tête jusqu'à leur base au-dessus du menu. Elles ne chevauchent
  /// jamais le menu ; au-delà, elles défilent.
  double _railMaxHeight() {
    final mq = MediaQuery.of(context);
    final double fallback = math.max(mq.viewPadding.top, 28.0) +
        48.h +
        (pawMapShowsDirectPill(_role) ? 42.h : 0); // v604 — pilule Direct
    final double topBottom =
        _topChromeBottom > 0 ? _topChromeBottom : fallback;
    final double maxH =
        mq.size.height - topBottom - 14.h - _railBase666();
    // 615 — clamp(120, h) plantait (« Invalid argument(s): 120.0 ») quand la
    // fenêtre mesure moins de 120 dp (premier cadre iOS, lancement en fond).
    return maxH.clamp(math.min(120.0, mq.size.height), mq.size.height).toDouble();
  }

  Widget _railScroller(Widget column) {
    final mq = MediaQuery.of(context);
    final h = mq.size.height;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final b = _measureTopChromeBottom();
      if (b > 0 && (b - _topChromeBottom).abs() > 1) {
        setState(() => _topChromeBottom = b);
      }
      // 622 — les deux barres (rail gauche, capsule droite) couvrent la
      // carte : une bulle posée dessous était « coupée ». Mesurées ici,
      // elles deviennent des obstacles du placement des bulles.
      // 643 — la boîte d'une barre inclut sa marge et la cible tactile de sa
      // flèche : on garde le rectangle VISIBLE, comme avant.
      final r = PawCollapsibleBar.visualRect(_globalRect622(_railKey622),
          left: true, edgeGap: 12.w);
      final c = PawCollapsibleBar.visualRect(_globalRect622(_capsuleKey622),
          left: false, edgeGap: 12.w);
      bool moved(Rect a, Rect b) =>
          (a.left - b.left).abs() > 2 || (a.top - b.top).abs() > 2 ||
          (a.width - b.width).abs() > 2 || (a.height - b.height).abs() > 2;
      if (moved(r, _railRect622) || moved(c, _capsuleRect622)) {
        setState(() {
          _railRect622 = r;
          _capsuleRect622 = c;
        });
      }
    });
    // Repli avant la 1re mesure : barre d'état (28 dp au moins) + en-tête
    // (≈ 48) + pilule Direct (≈ 42).
    final double fallback = math.max(mq.viewPadding.top, 28.0) +
        48.h +
        // v604 — la pilule Direct est revenue en haut à gauche.
        (pawMapShowsDirectPill(_role) ? 42.h : 0);
    final double topBottom =
        _topChromeBottom > 0 ? _topChromeBottom : fallback;
    // 14 dp d'air sous la pilule Direct, jamais moins.
    final double maxH =
        h - topBottom - 14.h - _railBase666();
    return ConstrainedBox(
      // 615 — borne basse jamais au-dessus de h (sinon ArgumentError au 1er cadre).
      constraints: BoxConstraints(maxHeight: maxH.clamp(math.min(120.0, h), h)),
      // 607 — rétrécit avant de défiler (jamais un bouton coupé à moitié).
      child: PawFitOrScroll(
        reverse: true,
        alignment: Alignment.bottomCenter,
        child: column,
      ),
    );
  }

  /// v552 — style sombre de la carte (mode nuit du dock). Palette calée sur
  /// les jetons de la maquette pour rester dans l'ambiance PawMap.
  static const String _nightMapStyle = '''
[
  {"elementType":"geometry","stylers":[{"color":"#1d1b18"}]},
  {"elementType":"labels.text.fill","stylers":[{"color":"#9c948a"}]},
  {"elementType":"labels.text.stroke","stylers":[{"color":"#1d1b18"}]},
  {"featureType":"poi","elementType":"geometry","stylers":[{"color":"#26231f"}]},
  {"featureType":"poi.park","elementType":"geometry","stylers":[{"color":"#232a24"}]},
  {"featureType":"road","elementType":"geometry","stylers":[{"color":"#2b2823"}]},
  {"featureType":"road.arterial","elementType":"geometry","stylers":[{"color":"#332f29"}]},
  {"featureType":"road.highway","elementType":"geometry","stylers":[{"color":"#3d3831"}]},
  {"featureType":"transit","elementType":"geometry","stylers":[{"color":"#262320"}]},
  {"featureType":"water","elementType":"geometry","stylers":[{"color":"#141d24"}]},
  {"featureType":"water","elementType":"labels.text.fill","stylers":[{"color":"#4a5b66"}]}
]
''';

  /// v593 — carte Google SOUS les tuiles OpenStreetMap : aucune étiquette,
  /// aucun lieu, aucun transport (les tuiles OSM portent déjà tout ça).
  static const String _osmUnderStyle = '''
[
  {"elementType":"labels","stylers":[{"visibility":"off"}]},
  {"featureType":"poi","elementType":"geometry","stylers":[{"color":"#f2efe9"}]},
  {"featureType":"poi.park","elementType":"geometry","stylers":[{"color":"#c8facc"}]},
  {"featureType":"poi","elementType":"labels","stylers":[{"visibility":"off"}]},
  {"featureType":"transit","stylers":[{"visibility":"off"}]},
  {"featureType":"administrative","elementType":"geometry","stylers":[{"visibility":"off"}]},
  {"featureType":"landscape","elementType":"geometry","stylers":[{"color":"#f2efe9"}]},
  {"featureType":"landscape.natural","elementType":"geometry","stylers":[{"color":"#e8f0d8"}]},
  {"featureType":"water","elementType":"geometry","stylers":[{"color":"#aad3df"}]},
  {"featureType":"road","elementType":"geometry.fill","stylers":[{"color":"#ffffff"}]},
  {"featureType":"road","elementType":"geometry.stroke","stylers":[{"color":"#d9d0c9"}]},
  {"featureType":"road.highway","elementType":"geometry.fill","stylers":[{"color":"#fcd6a4"}]},
  {"featureType":"road.arterial","elementType":"geometry.fill","stylers":[{"color":"#f7fabf"}]}
]
''';

  /// Mode nuit : style sombre appliqué à la carte (pas au reste de l'app).
  void _toggleNightMode() {
    _nightMode.value = !_nightMode.value;
    GetStorage().write('pawmap_night_mode', _nightMode.value);
    if (mounted) setState(() {});
  }

  /// Feuille « Calques » : toutes les couches de la carte au même endroit.
  void _openLayersSheet() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      // v554 — Daniel : « sur la grande map, quand on appuie sur Calques,
      // c'est coupé par le menu du bas ». La feuille n'avait NI useSafeArea NI
      // marge système : la dernière ligne (PawFollow) passait sous la barre
      // Samsung. On ajoute les deux + un défilement de sécurité pour les
      // petits écrans et les grandes tailles de police.
      useSafeArea: true,
      isScrollControlled: true,
      builder: (ctx) => Container(
        decoration: BoxDecoration(
          color: PawMapTheme.bgOn(ctx),
          borderRadius: BorderRadius.vertical(top: Radius.circular(26.r)),
        ),
        padding: EdgeInsets.fromLTRB(
          18.w,
          14.h,
          18.w,
          24.h + appBottomInset(ctx),
        ),
        child: Obx(() {
          Widget row(String label, bool value, VoidCallback onTap,
              IconData icon, Color color) {
            return ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Container(
                width: 38.w,
                height: 38.w,
                decoration: BoxDecoration(
                  color: AppColors.softTint(color, 0.12),
                  borderRadius: BorderRadius.circular(13.r),
                ),
                child: Icon(icon, size: 18.sp, color: color),
              ),
              title: Text(label,
                  style: PawMapTheme.fontOn(ctx,
                      size: 13.sp, weight: FontWeight.w700)),
              trailing: Switch.adaptive(
                value: value,
                activeThumbColor: PawMapTheme.ok,
                onChanged: (_) => onTap(),
              ),
            );
          }

          return SingleChildScrollView(
              child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 42.w,
                height: 4.h,
                decoration: BoxDecoration(
                  color: PawMapTheme.veilOn(ctx, 0.12, darkAlpha: 0.22),
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
              SizedBox(height: 12.h),
              Align(
                alignment: Alignment.centerLeft,
                child: Text('pawmap_dock_layers'.tr,
                    style: PawMapTheme.fontOn(ctx,
                        size: 18.sp, weight: FontWeight.w800)),
              ),
              SizedBox(height: 6.h),
              row('pawmap_filter_places'.tr, _showPois.value,
                  () => _showPois.value = !_showPois.value,
                  Icons.place_rounded, PawMapTheme.accent),
              row('pawmap_filter_reports'.tr, _showReports.value,
                  () => _showReports.value = !_showReports.value,
                  Icons.warning_amber_rounded, PawMapTheme.danger),
              row('pawmap_layer_members'.tr, _showProviders.value, () {
                _showProviders.value = !_showProviders.value;
                if (mounted) setState(() {});
              }, Icons.people_alt_rounded, PawMapTheme.rose),
              row('PawSpot', _showPawSpots.value, _togglePawSpot,
                  Icons.pets_rounded, PawMapTheme.pawSpot),
              row('PawFollow', _showLiveLayer.value, _togglePawFollow,
                  Icons.share_location_rounded, PawMapTheme.pawFollow),
              // 607 — mini-peluches (visibles pendant une Balade).
              row('plush607_layer'.tr, _plush.shown.value,
                  () => _plush.shown.toggle(),
                  Icons.toys_rounded, const Color(0xFFE02F68)),
              // 613 §4c — « ding » en passant près d'une alerte (balade).
              row('alert613_setting'.tr, _passingOn613.value, () {
                _passingOn613.toggle();
                try {
                  GetStorage().write(kPawPassingKey613, _passingOn613.value);
                } catch (_) {}
              }, Icons.notifications_active_rounded, const Color(0xFFE53715)),
              row('pawmap592_osm_base'.tr, _osmBase.value, () {
                _osmBase.value = !_osmBase.value;
                GetStorage().write('pawmap_osm_base_v593', _osmBase.value);
                if (mounted) setState(() {});
              }, Icons.map_rounded, PawMapTheme.accent),
            ],
          ));
        }),
      ),
    );
  }

  /// v552 (corrigé sur retour Daniel) — « les boutons avec titre au lieu de
  /// juste l'icône, et ce n'est pas aligné ». La maquette montre des BOUTONS
  /// RONDS blancs, icône seule, alignés verticalement : on revient à ça. Les

  // ─── v561 — « Autour de moi » : lieux par catégorie → itinéraire ─────────

  double _aroundRadiusKm =
      ((GetStorage().read('pawmap_around_radius') as num?)?.toDouble() ?? 5.0);

  static double _distanceKm(LatLng a, LatLng b) {
    const R = 6371.0;
    final dLat = (b.latitude - a.latitude) * math.pi / 180;
    final dLng = (b.longitude - a.longitude) * math.pi / 180;
    final la1 = a.latitude * math.pi / 180;
    final la2 = b.latitude * math.pi / 180;
    final h = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(la1) * math.cos(la2) * math.sin(dLng / 2) * math.sin(dLng / 2);
    return 2 * R * math.asin(math.sqrt(h.clamp(0.0, 1.0)));
  }

  Future<List<MapPOI>> _fetchAroundPois(String category, double radiusKm,
      LatLng origin) async {
    final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : null;
    if (api == null) return const [];
    final res = await api.get(
      '/map-pois/nearby',
      queryParameters: {
        'lat': origin.latitude.toString(),
        'lng': origin.longitude.toString(),
        'maxDistance': (radiusKm * 1000).round().toString(),
        'category': category,
      },
      requiresAuth: true,
    );
    final list = ((res as Map?)?['pois'] as List?) ?? const [];
    final out = <MapPOI>[];
    for (final j in list) {
      if (j is Map) {
        final poi = MapPOI.fromJson(Map<String, dynamic>.from(j));
        // v565 — point 7 : filtre côté app, on ne garde que les catégories
        // dédiées aux animaux (quoi que renvoie /map-pois/nearby).
        if (!PoiCategories.isPetFriendly(poi.category)) continue;
        if (poi.latitude != 0 || poi.longitude != 0) out.add(poi);
      }
    }
    out.sort((a, b) => _distanceKm(origin, LatLng(a.latitude, a.longitude))
        .compareTo(_distanceKm(origin, LatLng(b.latitude, b.longitude))));
    return out;
  }

  Future<void> _openAroundMeSheet() async {
    final origin = _userPosition ?? _currentCenter;
    String? category;
    List<MapPOI> results = const [];
    bool loading = false;
    bool failed = false;
    String mode = _routeMode;
    double radius = _aroundRadiusKm;
    const radii = <double>[1, 2, 5, 10];
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) => StatefulBuilder(builder: (ctx, setSheet) {
        Future<void> load(String cat) async {
          setSheet(() {
            category = cat;
            loading = true;
            failed = false;
            results = const [];
          });
          List<MapPOI> r = const [];
          bool ok = true;
          try {
            r = await _fetchAroundPois(cat, radius, origin);
          } catch (e, st) {
            AppLog655.warn('LOAD_FAILED', screen: 'pawmap', error: e, stack: st);
            ok = false; // v565 — état d'erreur + bouton Réessayer
          }
          if (!ctx.mounted) return;
          setSheet(() {
            results = r;
            failed = !ok;
            loading = false;
          });
        }

        Widget chip(String label, bool on, VoidCallback onTap,
            {Color color = PawMapTheme.pawFollow, IconData? icon}) {
          // v571 — lisibilité sombre : sur la feuille anthracite, la teinte
          // pleine (violet / vert) passe mal en TEXTE → variante éclaircie et
          // fond un peu plus dense. En clair, rien ne change.
          final bool isDark = PawMapTheme.isDark(ctx);
          final Color offFg = isDark ? PawMapTheme.lighten(color) : color;
          return GestureDetector(
            onTap: onTap,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 160),
              padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 7.h),
              decoration: BoxDecoration(
                color: on
                    ? color
                    : AppColors.softTint(color, isDark ? 0.18 : 0.10),
                borderRadius: BorderRadius.circular(20.r),
              ),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                if (icon != null) ...[
                  Icon(icon, size: 15.sp, color: on ? Colors.white : offFg),
                  SizedBox(width: 4.w),
                ],
                Text(label,
                    style: TextStyle(
                      fontSize: 12.5.sp,
                      fontWeight: FontWeight.w700,
                      color: on ? Colors.white : offFg,
                    )),
              ]),
            ),
          );
        }

        final maxH = MediaQuery.of(ctx).size.height * 0.80;
        return Container(
          constraints: BoxConstraints(maxHeight: maxH),
          margin: EdgeInsets.fromLTRB(10.w, 0, 10.w, 10.h + appBottomInset(ctx)),
          decoration: BoxDecoration(
            color: AppColors.card(ctx),
            borderRadius: BorderRadius.circular(26.r),
            boxShadow: PawMapTheme.pillShadow,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: EdgeInsets.fromLTRB(18.w, 14.h, 10.w, 4.h),
                child: Row(children: [
                  Container(
                    width: 40.w,
                    height: 40.w,
                    decoration: BoxDecoration(
                      color: AppColors.softTint(PawMapTheme.pawFollow, 0.12),
                      borderRadius: BorderRadius.circular(14.r),
                    ),
                    child: Icon(Icons.near_me_rounded,
                        color: PawMapTheme.pawFollow, size: 22.sp),
                  ),
                  SizedBox(width: 10.w),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('pawmap_around_title'.tr,
                            style: TextStyle(
                                fontSize: 17.sp, fontWeight: FontWeight.w800)),
                        Text(
                          category == null
                              ? 'pawmap_around_subtitle'.tr
                              : Units657.text('${PoiCategories.label(category!)} · ${'pawmap_around_km'.tr.replaceAll('{km}', radius.toStringAsFixed(radius == radius.roundToDouble() ? 0 : 1))}'),
                          style: TextStyle(
                              fontSize: 12.sp,
                              color: AppColors.textSecondary(ctx)),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  if (category != null)
                    IconButton(
                      tooltip: 'pawmap_around_back'.tr,
                      icon: const Icon(Icons.arrow_back_rounded),
                      onPressed: () => setSheet(() {
                        category = null;
                        results = const [];
                      }),
                    ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded),
                    onPressed: () => Navigator.of(sheetCtx).pop(),
                  ),
                ]),
              ),
              // Rayon + mode
              Padding(
                padding: EdgeInsets.fromLTRB(16.w, 6.h, 16.w, 8.h),
                child: Wrap(spacing: 6.w, runSpacing: 6.h, children: [
                  for (final r in radii)
                    chip(Units657.text('${r.toStringAsFixed(0)} km'), radius == r, () {
                      setSheet(() => radius = r);
                      _aroundRadiusKm = r;
                      try {
                        GetStorage().write('pawmap_around_radius', r);
                      } catch (_) {/* noop */}
                      _prefs.update({'aroundRadiusKm': r});
                      if (category != null) unawaited(load(category!));
                    }),
                  SizedBox(width: 6.w),
                  chip('route_mode_walk'.tr, mode == 'walk',
                      () => setSheet(() => mode = 'walk'),
                      color: _routeColors['walk']!,
                      icon: Icons.directions_walk_rounded),
                  chip('route_mode_bike'.tr, mode == 'bike',
                      () => setSheet(() => mode = 'bike'),
                      color: _routeColors['bike']!,
                      icon: Icons.directions_bike_rounded),
                  chip('route_mode_car'.tr, mode == 'car',
                      () => setSheet(() => mode = 'car'),
                      color: _routeColors['car']!,
                      icon: Icons.directions_car_rounded),
                ]),
              ),
              Divider(height: 1, color: AppColors.divider(ctx)),
              Flexible(
                child: category == null
                    ? GridView.count(
                        shrinkWrap: true,
                        padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 14.h),
                        crossAxisCount: 2,
                        mainAxisSpacing: 8.h,
                        crossAxisSpacing: 8.w,
                        childAspectRatio: 3.1,
                        children: [
                          // v565 — point 7 : UNIQUEMENT les lieux animaux /
                          // pet-friendly (vétos, animaleries, toiletteurs,
                          // parcs, plages, points d'eau, éducateurs, hôtels
                          // et restaurants pet-friendly) — jamais « autre ».
                          for (final c in PoiCategories.petFriendly)
                            GestureDetector(
                              onTap: () => unawaited(load(c)),
                              child: Container(
                                padding: EdgeInsets.symmetric(horizontal: 12.w),
                                decoration: BoxDecoration(
                                  color: AppColors.softTint(PawMapTheme.pawFollow, 0.07),
                                  borderRadius: BorderRadius.circular(16.r),
                                  border: Border.all(
                                      color: PawMapTheme.pawFollow.withValues(alpha: 0.18)),
                                ),
                                child: Row(children: [
                                  Icon(PawMapLegend.placeIcon(c),
                                      size: 19.sp, color: PawMapLegend.placeColor(c)),
                                  SizedBox(width: 8.w),
                                  Expanded(
                                    child: Text(
                                      PoiCategories.label(c),
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                          fontSize: 12.5.sp,
                                          fontWeight: FontWeight.w700),
                                    ),
                                  ),
                                ]),
                              ),
                            ),
                        ],
                      )
                    : loading
                        ? Padding(
                            padding: EdgeInsets.all(28.h),
                            child: const Center(
                                child: CircularProgressIndicator(strokeWidth: 3)),
                          )
                        : failed
                            ? Padding(
                                padding: EdgeInsets.all(24.h),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.wifi_off_rounded,
                                        size: 30.sp,
                                        color: AppColors.textSecondary(ctx)),
                                    SizedBox(height: 8.h),
                                    Text('v565_map_load_error'.tr,
                                        textAlign: TextAlign.center,
                                        style: TextStyle(
                                            color:
                                                AppColors.textSecondary(ctx))),
                                    SizedBox(height: 10.h),
                                    TextButton.icon(
                                      onPressed: () =>
                                          unawaited(load(category!)),
                                      icon: const Icon(Icons.refresh_rounded),
                                      label: Text('common_retry'.tr),
                                    ),
                                  ],
                                ),
                              )
                        : results.isEmpty
                            ? Padding(
                                padding: EdgeInsets.all(24.h),
                                child: Text('pawmap_around_none'.tr,
                                    textAlign: TextAlign.center,
                                    style: TextStyle(
                                        color: AppColors.textSecondary(ctx))),
                              )
                            : ListView.separated(
                                shrinkWrap: true,
                                padding: EdgeInsets.fromLTRB(8.w, 6.h, 8.w, 10.h),
                                itemCount: results.length,
                                separatorBuilder: (_, __) =>
                                    Divider(height: 1, color: AppColors.divider(ctx)),
                                itemBuilder: (_, i) {
                                  final poi = results[i];
                                  final d = _distanceKm(origin,
                                      LatLng(poi.latitude, poi.longitude));
                                  final dist = pawDistance657(
                                      d,
                                      d < 1
                                          ? '${(d * 1000).round()} m'
                                          : '${d.toStringAsFixed(1)} km');
                                  return ListTile(
                                    dense: true,
                                    contentPadding: EdgeInsets.symmetric(horizontal: 10.w),
                                    leading: Icon(PawMapLegend.placeIcon(poi.category),
                                        size: 22.sp,
                                        color: PawMapLegend.placeColor(poi.category)),
                                    title: Text(poi.title,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                            fontSize: 13.5.sp,
                                            fontWeight: FontWeight.w700)),
                                    subtitle: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        if (poi.address.isNotEmpty)
                                          Text(poi.address,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: TextStyle(fontSize: 11.5.sp)),
                                        if (poi.openingHours.isNotEmpty)
                                          _poiHoursLine(poi.openingHours),
                                      ],
                                    ),
                                    trailing: Column(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      crossAxisAlignment: CrossAxisAlignment.end,
                                      children: [
                                        Text(dist,
                                            style: TextStyle(
                                                fontSize: 12.sp,
                                                fontWeight: FontWeight.w800,
                                                color: PawMapTheme.pawFollow)),
                                        Icon(Icons.directions_rounded,
                                            size: 18.sp, color: _routeColors[mode]),
                                      ],
                                    ),
                                    onTap: () {
                                      Navigator.of(sheetCtx).pop();
                                      _setRouteMode(mode);
                                      unawaited(_startDirections(
                                          LatLng(poi.latitude, poi.longitude)));
                                    },
                                  );
                                },
                              ),
              ),
            ],
          ),
        );
      }),
    );
  }

  // ─── PawSpot — couche spots communautaires 🐾 (v23.1.353) ────────────────

  // v488 — _buildSpotLegend retiré de la carte : la légende des types de spots
  // est désormais affichée en bas de l'onglet PawSpot de la boutique.

  /// v23.1.360 — Daniel : "le tag ne marche pas, je ne peux pas sélectionner
  /// l'endroit". Mode VISEUR : un pin rose fixe au centre de la carte +
  /// bandeau Valider/Annuler — on déplace la CARTE sous le pin, puis on
  /// valide → la sheet de création s'ouvre avec cette position exacte.
  void _startSpotPicking() {
    // 610 — PawSpotActions610.tag (testée) : couche allumée + viseur.
    _spotActions.tag();
  }

  /// v449 — Daniel : viseur SIGNALEMENT express. Pin (rouge) déplaçable au
  /// centre, tap sur la carte pour ajuster ; bandeau « Signaler ici » → ouvre
  /// la feuille de signalement au point choisi. Plus rapide que Taguer un lieu
  /// (une seule action de validation).
  void _startReportPicking() {
    // v555 — le point de départ est le CENTRE de la carte (là où est le
    // repère rouge), plus la position GPS : sinon, sans bouger la carte, le
    // signalement partait à un endroit différent de celui affiché.
    _pickedSpotPos = _currentCenter;
    _pickAddress.value = '';
    _pickingReportPos.value = true;
    if (mounted) setState(() {});
    unawaited(_refreshPickAddress());
  }

  /// Bandeau bas du viseur signalement : hint + bouton « Signaler ici » + ✕.
  /// v554 — viseur « destination de l'itinéraire » (grande ou petite carte).
  /// Même geste que Taguer un lieu : la carte glisse sous le repère vert, on
  /// valide, l'itinéraire se trace et la caméra cadre le trajet.
  Widget _buildRoutePickerOverlay() {
    return _buildPickerOverlay(
      hint: 'pawmap_route_pick_hint'.tr,
      title: 'pawmap_pick_title_route'.tr,
      confirmLabel: 'pawmap_btn_directions'.tr,
      confirmColor: PawMapTheme.ok,
      icon: Icons.directions_rounded,
      onCancel: () {
        _pickingRoutePos.value = false;
        if (mounted) setState(() {});
      },
      onConfirm: () {
        final dest = _pickedSpotPos ?? _currentCenter;
        _pickingRoutePos.value = false;
        if (mounted) setState(() {});
        unawaited(_startDirections(dest));
      },
    );
  }

  Widget _buildReportPickerOverlay() {
    return _buildPickerOverlay(
      hint: 'pawmap_report_pick_hint'.tr,
      title: 'pawmap_pick_title_report'.tr,
      confirmLabel: 'pawmap_report_pick_confirm'.tr,
      confirmColor: const Color(0xFFE63131),
      icon: Icons.place_rounded,
      onCancel: () {
        _pickingReportPos.value = false;
        if (mounted) setState(() {});
      },
      onConfirm: () async {
        final at = _pickedSpotPos ?? _userPosition ?? _currentCenter;
        _pickingReportPos.value = false;
        if (mounted) setState(() {});
        final created = await CreateReportSheet.show(context, initialPoint: at);
        if (created) await _reloadAtCenter();
      },
    );
  }

  /// v456 — POINT ROUGE FIXE au centre de l'écran pour placer un Paw Spot ou
  /// un Signalement. L'utilisateur déplace la CARTE sous le repère ;
  /// l'emplacement choisi suit le centre (`_onCameraMove`). Purement visuel
  /// (`IgnorePointer`) : il n'apparaît jamais sur la carte une fois enregistré
  /// — à Valider, seul l'emoji définitif reste.
  Widget _buildCenterReticle() {
    // v465 — Daniel : « quand je tag un spot fais le point en ROSE pas rouge ».
    // Tag PawSpot → repère ROSE (#EC1E79) ; signalement → repère ROUGE.
    final reticleColor = _pickingSpotPos.value
        ? const Color(0xFFE02F68)
        : (_pickingRoutePos.value
            ? PawMapTheme.ok // vert : couleur du bouton Itinéraire
            : const Color(0xFFE63131));
    return IgnorePointer(
      child: Center(
        child: Padding(
          padding: EdgeInsets.only(bottom: 28.h),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 26.w,
                height: 26.w,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.softTint(reticleColor, 0.18),
                ),
                child: Center(
                  child: Container(
                    width: 16.w,
                    height: 16.w,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: reticleColor,
                      border: Border.all(color: Colors.white, width: 2.5),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.shadow(0.30),
                          blurRadius: 4,
                          offset: const Offset(0, 1),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Container(
                width: 2.2.w,
                height: 12.h,
                color: reticleColor,
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// v449 — Daniel : « si l'utilisateur n'a pas d'abonnement et clique sur ON,
  /// n'active PAS le toggle ; ouvre la page d'abonnement via une popup
  /// "Abonnement requis" → boutons "Voir les offres" + "Plus tard" ». Cette
  /// popup remplace l'ancien snackbar + navigation automatique. Retourne true
  /// si l'utilisateur a choisi de voir les offres (et est passé en boutique).
  Future<bool> _promptSubscriptionRequired(int shopTab) async {
    final go = await showDialog<bool>(
      context: context,
      builder: (dctx) => AlertDialog(
        backgroundColor: AppColors.card(dctx),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18.r),
        ),
        title: PoppinsText(
          text: 'pawmap_sub_required_title'.tr,
          fontSize: 16.sp,
          fontWeight: FontWeight.w800,
          color: AppColors.textPrimary(dctx),
        ),
        content: InterText(
          text: 'pawmap_sub_required_msg'.tr,
          fontSize: 13.sp,
          color: AppColors.textSecondary(dctx),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dctx).pop(false),
            child: InterText(
              text: 'pawmap_later'.tr,
              fontSize: 14.sp,
              fontWeight: FontWeight.w600,
              color: AppColors.textSecondary(dctx),
            ),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primaryColor,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12.r),
              ),
            ),
            onPressed: () => Navigator.of(dctx).pop(true),
            child: InterText(
              text: 'pawmap_see_offers'.tr,
              fontSize: 14.sp,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
        ],
      ),
    );
    if (go != true) return false;
    await Get.to(() => CoinShopScreen(initialTab: shopTab));
    await _pawSpotController.refreshBenefits();
    if (mounted) setState(() {});
    return true;
  }

  /// v449 — infobulle ℹ️ : « le bouton ON/OFF agit uniquement sur l'affichage
  /// de la carte ; l'abonnement reste actif même désactivé ».
  void _showPawMapToggleInfo() {
    showDialog(
      context: context,
      builder: (dctx) => AlertDialog(
        backgroundColor: AppColors.card(dctx),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18.r),
        ),
        title: Row(
          children: [
            Icon(Icons.info_outline_rounded,
                color: AppColors.primaryColor, size: 20.sp),
            SizedBox(width: 8.w),
            PoppinsText(
              text: 'pawmap_toggle_info_title'.tr,
              fontSize: 15.sp,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary(dctx),
            ),
          ],
        ),
        content: InterText(
          text: 'pawmap_toggle_info'.tr,
          fontSize: 13.sp,
          color: AppColors.textSecondary(dctx),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dctx).pop(),
            child: InterText(
              text: 'common_ok'.tr,
              fontSize: 14.sp,
              fontWeight: FontWeight.w700,
              color: AppColors.ownerText,
            ),
          ),
        ],
      ),
    );
  }

  /// v449 — toggle PawFollow. Le switch reflète l'ABONNEMENT réel
  /// (followActive = PawFollow/PawFamily/Premium). Déjà abonné → on/off de
  /// l'AFFICHAGE seulement (abo intact) ; pas abonné → popup « Abonnement
  /// requis » (jamais d'activation locale).
  Future<void> _togglePawFollow() async {
    if (_pawSpotController.followActive.value) {
      // v448 — Daniel : abonné, on/off MANUEL de la couche live (mon cercle +
      // halos amis/famille). Le switch suit désormais cet état. L'ABONNEMENT
      // n'est pas touché — c'est uniquement l'affichage carte.
      _showLiveLayer.value = !_showLiveLayer.value;
      if (mounted) setState(() {});
      return;
    }
    await _promptSubscriptionRequired(1);
  }

  /// v449 — toggle PawSpot. Le switch reflète l'ABONNEMENT réel
  /// (pawspotActive = PawSpot/Premium). Abonné → on s'assure que la couche
  /// spots est affichée + on rappelle « Voir les spots » ; pas abonné → on
  /// route vers la boutique PawSpot (jamais d'activation locale sans abo).
  Future<void> _togglePawSpot() async {
    // v556 — la couche PawSpot se voit gratuitement : l'interrupteur marche
    // pour tout le monde. 610 — logique dans PawSpotActions610 (testée).
    await _spotActions.toggle();
    if (mounted) setState(() {});
  }

  /// 610 — les 4 actions PawSpot, branchées sur les vrais outils de la carte.
  late final PawSpotActions610 _spotActions = PawSpotActions610(
    layerOn: () => _showPawSpots.value,
    saveLayer: (on) {
      _showPawSpots.value = on;
      // v23.1.371 — choix mémorisé (ON comme OFF manuel).
      GetStorage().write('pawspot_layer_on', on);
    },
    loadNearby: () =>
        _pawSpotController.loadNearby(_currentCenter, radiusM: _spotRadiusM),
    takePhoto: () async {
      final picked = await ImagePicker().pickImage(
        source: ImageSource.camera,
        maxWidth: 1280,
        imageQuality: 80,
      );
      return picked?.path;
    },
    uploadPhoto: (path) => _pawSpotController.uploadPhoto(File(path)),
    openCreate: (at, photoUrl) {
      if (!mounted) return Future<bool?>.value(false);
      return showPawSpotCreateSheet(
        context,
        controller: _pawSpotController,
        position: LatLng(at.lat, at.lng),
        initialPhotoUrl: photoUrl,
      );
    },
    openList: () async {
      if (!mounted) return;
      await showPawSpotListSheet(
        context,
        controller: _pawSpotController,
        onOpenSpot: (spot) async {
          if (_mapCtl.isCompleted) {
            final ctl = await _mapCtl.future;
            unawaited(ctl.animateCamera(
              CameraUpdate.newLatLngZoom(LatLng(spot.lat, spot.lng), 16),
            ));
          }
          _showPawSpotDetail(spot);
        },
      );
    },
    startPicking: () {
      // v23.1.363 — pin de départ au centre, puis TAP sur la carte pour le
      // déplacer (le marqueur est aussi draggable).
      _pickedSpotPos = _currentCenter;
      _pickAddress.value = '';
      _pickingSpotPos.value = true;
      if (mounted) setState(() {});
      unawaited(_refreshPickAddress());
    },
    mapCenter: () => (lat: _currentCenter.latitude, lng: _currentCenter.longitude),
    gps: () => _userPosition == null
        ? null
        : (lat: _userPosition!.latitude, lng: _userPosition!.longitude),
    afterCreated: (at) => _afterSpotCreated610(LatLng(at.lat, at.lng)),
    spotsLoaded: () => _pawSpotController.spots.length,
    onUploading: () => CustomSnackbar.showInfo(
      title: 'pawmap_btn_spot_photo'.tr,
      message: 'pawspot_photo_uploading'.tr,
    ),
    onUploadFailed: () => CustomSnackbar.showError(
      title: 'common_error'.tr,
      message: 'pawspot_add_photo'.tr,
    ),
  );

  /// v447 — toggle PawPremium de la rangée fonctionnalité. ON = abonnement
  /// Paw Premium activé. Comme il n'y a pas de mutation côté app, le passage
  /// OFF→ON quand on n'est pas abonné ouvre l'onglet Paw Premium de la
  /// boutique (CoinShop onglet 3) ; au retour on re-vérifie les benefits.
  Future<void> _togglePawPremium() async {
    if (_pawSpotController.premiumActive.value) {
      // v449 — Daniel : « PawPremium = PawFollow + PawSpot ». Le switch
      // PawPremium PILOTE les deux couches : ON → couche live (PawFollow) ET
      // couche spots (PawSpot) ON ; OFF → les deux OFF. (Plus juste les halos
      // OR.) Premium débloque déjà les deux abos, donc c'est cohérent.
      final on = !_showPremiumLayer.value;
      _showPremiumLayer.value = on;
      _showLiveLayer.value = on;
      if (on) {
        if (!_showPawSpots.value) {
          _showPawSpots.value = true;
          GetStorage().write('pawspot_layer_on', true);
          await _pawSpotController.loadNearby(_currentCenter, radiusM: _spotRadiusM);
        }
      } else {
        _showPawSpots.value = false;
        GetStorage().write('pawspot_layer_on', false);
      }
      if (mounted) setState(() {});
      return;
    }
    await _promptSubscriptionRequired(3);
  }

  // v488 — _quickActionChip retiré : les pilules « Taguer un lieu / Voir les
  // spots » sont remplacées par les boutons ronds gauche (_buildMapActionsColumn).

  /// « Voir les spots » : active la couche (même gating abo que le switch)
  /// puis ouvre la liste des spots à proximité avec mes PawPoints en tête.
  Future<void> _openSpotsList() async {
    // 610 — PawSpotActions610.spots (testée) : couche allumée puis liste.
    await _spotActions.spots();
  }

  /// Ouvre la sheet de création — position = pin du viseur (tap/drag) si
  /// fourni, sinon le centre de la carte.
  Future<void> _openPawSpotCreate({LatLng? at}) async {
    final pos = at ?? _currentCenter;
    await _spotActions.confirmTag((lat: pos.latitude, lng: pos.longitude));
  }

  /// 610 (PAM, 04/10) — après une création : couche allumée, carte posée sur
  /// le nouveau spot et couche rechargée AUTOUR DE LUI. Avant, la couche se
  /// rechargeait autour du centre de la carte : un spot « Photo du spot »
  /// (posé à ma position GPS) pouvait sortir du rayon et disparaître.
  Future<void> _afterSpotCreated610(LatLng pos) async {
    _showPawSpots.value = true;
    GetStorage().write('pawspot_layer_on', true);
    if (_mapCtl.isCompleted) {
      final ctl = await _mapCtl.future;
      final z = _zoomLevel < 16 ? 16.0 : _zoomLevel;
      unawaited(ctl.animateCamera(CameraUpdate.newLatLngZoom(pos, z)));
    }
    final keep = _pawSpotController.spots.toList();
    await _pawSpotController.loadNearby(pos, radiusM: _spotRadiusM);
    // Le spot créé reste dans la couche même si le rechargement a échoué.
    for (final s in keep) {
      if (!_pawSpotController.spots.any((x) => x.id == s.id) &&
          (s.lat - pos.latitude).abs() < 1e-6 &&
          (s.lng - pos.longitude).abs() < 1e-6) {
        _pawSpotController.spots.insert(0, s);
      }
    }
    if (mounted) setState(() {});
  }

  /// v555 — Daniel : « dans la grande map la photo ne marche pas, règle ou
  /// crée le système ». Le bouton « Photo du spot » appelait… le viseur de
  /// placement, exactement comme « Marquer un lieu » : aucune photo nulle
  /// part. Désormais : appareil photo → envoi → fiche de création déjà
  /// remplie avec la photo, à la position GPS (on photographie l'endroit où
  /// l'on EST — pas le centre de la carte).
  Future<void> _startSpotPhoto() async {
    // 610 — PawSpotActions610.photo (testée).
    try {
      await _spotActions.photo();
    } catch (e) {
      debugPrint('[PawMap] spot photo error: $e');
    }
  }

  /// Sheet détail d'un spot (photo, stats, like/valider/itinéraire,
  /// commentaires, actions créateur).
  void _showPawSpotDetail(PawSpotModel spot) {
    showPawSpotDetailSheet(
      context,
      spot: spot,
      controller: _pawSpotController,
      onDirections: (s) {
        // 👣 visite best-effort + même flux itinéraire que les POIs.
        unawaited(_pawSpotController.visit(s.id));
        _startDirections(LatLng(s.lat, s.lng));
      },
      onChanged: () =>
          unawaited(_pawSpotController.loadNearby(_currentCenter, radiusM: _spotRadiusM)),
    );
  }

  /// Itinéraire "Y aller" (POIs + spots PawSpot) : GET /pawspots/directions
  /// → polyline orange + caméra englobant le trajet + bandeau distance.
  /// 402 PAWFOLLOW_REQUIRED → upsell PawFollow (CoinShop onglet 1).
  Future<void> _startDirections(LatLng dest,
      {String? followFriendId, String followName = '', bool quiet = false, String? friendId}) async {
    // 611 — ami : itinéraire gratuit (le serveur vérifie l'amitié).
    if (!quiet) _routeFriendId = friendId ?? followFriendId;
    // 611 — vers un ami EN DIRECT : la destination le suivra ; tout autre
    // itinéraire arrête ce suivi. [quiet] = recalcul en marchant (ni caméra
    // recadrée, ni message d'erreur).
    if (!quiet) {
      if (followFriendId != null) {
        _routeFollow.start(followFriendId, dest, DateTime.now());
        _routeFollowName = followName;
        // 613 (BOB) — « Rejoindre john » : le message vient APRÈS le calcul,
        // avec la distance et le temps à pied (voir plus bas).
        _joining613 = followFriendId == _followUserId;
        if (mounted && !_joining613) {
          PawSignal.show(context, PawSignalKind.live,
              'pm611_route_follow'.trParams({'name': followName}));
        }
      } else {
        _routeFollow.stop();
        _joining613 = false; // 613 — itinéraire vers un lieu
      }
    }
    final from = _userPosition;
    if (from == null) {
      if (quiet) return;
      CustomSnackbar.showError(
        title: 'pawmap_snack_no_loc_title'.tr,
        message: 'pawmap_snack_no_loc_msg'.tr,
      );
      return;
    }
    if (_directionsLoading) return;
    _directionsLoading = true;
    _routeDest = dest;
    try {
      final route = await _pawSpotController.fetchDirections(
        from: from,
        to: dest,
        mode: _routeMode,
        friendId: _routeFriendId,
      );
      if (!mounted) return;
      if (route.points.length < 2) {
        if (quiet) return;
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'pawmap_snack_search_failed_msg'.tr,
        );
        return;
      }
      final stepMarkers = await _buildRouteStepMarkers(route.steps);
      if (!mounted) return;
      setState(() {
        _routePolylines = pawRoutePolylines613(route.points, _routeColor, from: from, to: dest);
        _routeDistanceMeters = route.distanceMeters;
        _routeDurationSeconds = route.durationSeconds;
        _routeSteps = route.steps;
        _routeStepMarkers = stepMarkers;
      });
      if (quiet) return; // 611 — en marchant : pas de saut de caméra
      // 613 (BOB) — « Rejoindre john » : le suivi ne recolle plus la caméra
      // sur john tant que l'itinéraire est affiché (Moi ET john à l'écran).
      if (_joining613) _followHoldUntil = DateTime.now().add(const Duration(hours: 4));
      try {
        // v554 — la carte RÉELLEMENT visible (petite / grande).
        final ctl = await _activeMapCtl();
        if (ctl == null || !mounted) return;
        // 613 (BOB) — cadrage dans la zone LIBRE : entre les rails, sous le
        // bandeau du haut, au-dessus de la pilule / fiche du bas ; Moi, john
        // et le trajet entiers (avant : newLatLngBounds 60 px sur tout
        // l'écran → Moi sous le rail, john sous le bandeau).
        final f = _freeMapRect613(context);
        final (c, z) = pawFrameInRect613([...route.points, from, dest], f.$1, f.$2);
        await ctl.animateCamera(CameraUpdate.newLatLngZoom(c, z));
      } catch (_) {/* map pas prête */}
      if (_joining613 && mounted) {
        PawSignal.show(context, PawSignalKind.live, _joinLine613(),
            visibleFor: const Duration(seconds: 3));
      }
    } catch (e) {
      if (quiet) return;
      if (PawSpotController.errorCode(e) == 'PAWFOLLOW_REQUIRED' ||
          PawSpotController.statusCode(e) == 402) {
        CustomSnackbar.showWarning(
          title: 'follow_pawfollow_required_title'.tr,
          message: 'directions_subscription_required'.tr,
        );
        Get.to(() => const CoinShopScreen(initialTab: 1));
      } else {
        debugPrint('[PawMap] directions error: $e');
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'pawmap_snack_search_failed_msg'.tr,
        );
      }
    } finally {
      _directionsLoading = false;
    }
  }

  /// Efface l'itinéraire en cours (bouton du bandeau).
  /// v559 — itinéraire demandé à l'ouverture (routeToLat/Lng) : on réessaie
  /// chaque seconde tant que MA position n'est pas connue (max ~10 s).
  Worker? _pendingRouteWorker;
  Worker? _pendingCenterWorker;
  Worker? _pendingFriendWorker;

  /// v588 — un ami a été demandé : le bootstrap garde la caméra sur lui.
  bool _friendFocusRequested = false;

  Worker? _pendingIntentWorker;

  /// v604 — centre / zoom de départ d'une demande arrivée avant le montage.
  void _prepareIntentAtMount(PawMapIntent i) {
    LatLng? at;
    if (i.hasCenter) {
      at = LatLng(i.lat!, i.lng!);
    } else if (i.hasRoute) {
      at = LatLng(i.routeToLat!, i.routeToLng!);
    }
    if (at == null) return;
    _currentCenter = at;
    _zoomLevel = i.zoom ?? (i.hasUser ? kPawMapFriendFocusZoom : 16.0);
    _idleZoom = _zoomLevel;
    _explicitStart = true;
    _friendFocusRequested = true; // le GPS ne recentre pas sur moi
  }

  /// v604 — applique une demande (chat, lien, notification) : personne à
  /// suivre, spot / signalement partagé, itinéraire, ou simple centre.
  Future<void> _applyIntent(PawMapIntent i) async {
    if (!mounted) return;
    _holdCamera(); // v605 — demande d'un autre écran : la caméra y reste
    if (i.hasUser) {
      final uid = i.focusUserId!;
      final role = (i.focusUserRole ?? '').toLowerCase();
      if (i.hasCenter) {
        // Position connue (chat : peer-position) → même chemin que « voir
        // cet ami sur la carte » : vol doux, fiche courte, suivi en direct.
        // Pas de position inventée : seul un partage réel (couche amis)
        // lance le suivi ; sinon vol doux + fiche courte.
        final prev = _liveMap.friendPositions[uid];
        final bool liveNow =
            prev != null && prev.liveState != FriendLiveState.seen;
        _friendFocusRequested = true;
        await _focusFriend(PawMapFriendFocus(
          userId: uid,
          role: role.isEmpty ? 'owner' : role,
          name: i.focusUserName ?? prev?.name ?? '',
          avatar: (i.focusUserAvatar ?? '').isNotEmpty
              ? i.focusUserAvatar!
              : (prev?.avatar ?? ''),
          lat: i.lat!,
          lng: i.lng!,
          live: liveNow,
        ));
        return;
      }
      // Sans position : on s'accroche à la personne, la caméra la rejoint
      // dès sa prochaine position (worker de suivi).
      setState(() {
        _followUserId = uid;
        _followName = i.focusUserName ?? '';
        _followAvatar = i.focusUserAvatar ?? '';
        _followRole = role;
        _followPaused = false;
      });
      // v605 — même vérité partagée que `_startFollow`.
      _liveMap.markFollowing(uid,
          name: i.focusUserName ?? '',
          avatar: i.focusUserAvatar ?? '',
          role: role);
      return;
    }
    if (i.hasShared) {
      await _openSharedTarget(spotId: i.focusSpotId, reportId: i.focusReportId);
      return;
    }
    if (i.hasRoute) {
      await _startPendingRoute(LatLng(i.routeToLat!, i.routeToLng!));
      return;
    }
    if (i.hasCenter) {
      await _goToCity(LatLng(i.lat!, i.lng!), zoom: i.zoom ?? 16);
    }
  }

  Future<void> _startPendingRoute(LatLng dest) async {
    for (int i = 0; i < 10; i++) {
      if (!mounted) return;
      if (_userPosition != null) {
        await _startDirections(dest);
        return;
      }
      await Future<void>.delayed(const Duration(seconds: 1));
    }
    if (mounted) await _startDirections(dest); // affichera « position inconnue »
  }

  /// v559 — PawMap poussée HORS des onglets (lien, app sans menu) : pas de
  /// barre d'onglets sous la carte → on retire la marge prévue pour elle
  /// (~100), sinon le bandeau d'itinéraire flotte « au milieu ».
  double _tabBarLift(BuildContext context) {
    bool standalone = false;
    try {
      // v585 — `Navigator.canPop()` disait « empilée » dès qu'une fenêtre
      // (dialogue des notifications, feuille…) s'ouvrait AU-DESSUS de
      // l'onglet : la feuille perdait alors le dégagement du menu et passait
      // dessous (vu sur iPhone). Seule compte la route de la PawMap elle-même.
      final route = ModalRoute.of(context);
      standalone = route != null && !route.isFirst;
    } catch (_) {/* pas de Navigator */}
    // v584 — sans AUCUN menu monté (écran hôte de test, lien profond avant
    // le montage), il n'y a pas de barre d'onglets à dégager non plus.
    if (!standalone && !navWrapperMounted.value) standalone = true;
    return standalone ? 100.h : 0;
  }

  void _clearRoute() {
    setState(() {
      _routePolylines = {};
      _routeDistanceMeters = null;
      _routeDurationSeconds = null;
      _routeSteps = const [];
      _routeStepMarkers = {};
      _routeDest = null;
    });
    _routeFollow.stop(); // 611
    _routeFriendId = null;
    if (_joining613) {
      _joining613 = false;
      _followHoldUntil = null; // 613 — le suivi reprend la caméra
    }
  }

  // ── 613 (BOB) — « Rejoindre john » ──
  bool _joining613 = false;

  /// « Rejoindre john · 350 m · 4 min à pied ».
  String _joinLine613() {
    final m = _routeDistanceMeters;
    final dist = m == null
        ? ''
        : pawDistance657(m / 1000, m >= 1000 ? '${(m / 1000).toStringAsFixed(1)} km' : '$m m');
    final dur = _formatDuration(_routeDurationSeconds);
    return pawJoinLine613(
      name: _routeFollowName,
      dist: dist,
      dur: dur.isEmpty ? '' : (_routeMode == 'walk' ? 'pm613_walk_time'.trParams({'t': dur}) : dur),
    );
  }

  /// Zone LIBRE de la carte (px logiques) : écran moins rails, bandeau du
  /// haut (en-tête + pastille de message) et pilule / bandeau du bas.
  (Size, Rect) _freeMapRect613(BuildContext ctx) {
    final mq = MediaQuery.of(ctx);
    final size = mq.size;
    final double top = mq.padding.top + 64.h + 58.h;
    final double bottom = _menuInset(ctx) + _sheetPeekPx + 10.h + 64.h + 60.h;
    final double left = 72.w, right = 62.w;
    return (size, Rect.fromLTRB(left, top, size.width - right, size.height - bottom));
  }

  @visibleForTesting
  (Size, Rect) freeMapRectForTest613() => _freeMapRect613(context);

  /// Bandeau « Rejoindre john · 350 m · 4 min à pied » posé AU-DESSUS de la
  /// pilule du suivi (jamais sur une personne : la caméra cadre au-dessus).
  Widget _buildJoinBanner613() {
    final color = AppColors.accentOn(context, _routeColor);
    return Container(
      key: const ValueKey<String>('join613_banner'),
      padding: EdgeInsets.fromLTRB(12.w, 8.h, 6.w, 8.h),
      decoration: BoxDecoration(
        color: PawMapTheme.panelOn(context),
        borderRadius: BorderRadius.circular(22.r),
        border: Border.all(color: color.withValues(alpha: 0.55), width: PawMapTheme.pillBorderWidth),
        boxShadow: PawMapTheme.pillShadowOn(context),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(_routeIcon, size: 18.sp, color: color),
        SizedBox(width: 8.w),
        Flexible(
          child: InterText(
            text: _joinLine613(),
            fontSize: 12.5,
            fontWeight: FontWeight.w800,
            color: PawMapTheme.inkOn(context),
            maxLines: 2,
          ),
        ),
        SizedBox(width: 4.w),
        Semantics(
          button: true,
          label: 'common_close'.tr,
          child: GestureDetector(
            key: const ValueKey<String>('join613_clear'),
            behavior: HitTestBehavior.opaque,
            onTap: _clearRoute,
            child: SizedBox(
              width: 36.w,
              height: 36.w,
              child: Icon(Icons.close_rounded, size: 18.sp, color: PawMapTheme.inkOn(context)),
            ),
          ),
        ),
      ]),
    );
  }

  /// 611 — l'ami vers qui va l'itinéraire a bougé, ou a coupé son direct.
  void _onRouteFriendMoved611() {
    final id = _routeFollow.friendId;
    if (id == null || !mounted || _routeDest == null) return;
    final key = id.trim().toLowerCase();
    FriendPosition? fp = _liveMap.friendPositions[id];
    if (fp == null) {
      for (final v in _liveMap.friendPositions.values) {
        if (v.allIds.contains(key)) {
          fp = v;
          break;
        }
      }
    }
    if (fp == null || fp.liveState == FriendLiveState.seen) {
      _routeFollow.stop();
      PawSignal.show(context, PawSignalKind.liveOff,
          'pm611_route_friend_stopped'.trParams({'name': _routeFollowName}));
      return;
    }
    final pos = LatLng(fp.latitude, fp.longitude);
    final now = DateTime.now();
    if (!_routeFollow.shouldRecompute(pos, now) || _directionsLoading) return;
    _routeFollow.mark(pos, now);
    unawaited(_startDirections(pos, quiet: true));
  }

  /// v559 — changement de mode : mémorisé, puis le trajet est recalculé
  /// vers la même destination (distance ET durée changent avec le mode).
  void _setRouteMode(String mode) {
    if (mode == _routeMode) return;
    setState(() => _routeMode = mode);
    try {
      GetStorage().write('pawmap_route_mode', mode);
    } catch (_) {/* sans importance */}
    _prefs.update({'routeMode': mode});
    final dest = _routeDest;
    if (dest != null) {
      _startDirections(dest,
          followFriendId: _routeFollow.friendId, followName: _routeFollowName,
          friendId: _routeFriendId);
    }
  }

  String _formatDuration(int? seconds) {
    if (seconds == null || seconds <= 0) return '';
    final min = (seconds / 60).round();
    if (min < 60) return 'route_duration_min'.tr.replaceAll('{min}', '${min < 1 ? 1 : min}');
    return 'route_duration_h'.tr
        .replaceAll('{h}', '${min ~/ 60}')
        .replaceAll('{min}', (min % 60).toString().padLeft(2, '0'));
  }

  /// v559 — mini-repères de virage : petit disque blanc cerclé de la couleur
  /// du mode avec une flèche (gauche / droite / tout droit / rond-point /
  /// drapeau d'arrivée). 22 px : visibles sans gêner le tracé. Le départ
  /// n'est pas marqué (c'est l'utilisateur).
  Future<Set<Marker>> _buildRouteStepMarkers(List<PawSpotRouteStep> steps) async {
    final out = <Marker>{};
    for (int i = 0; i < steps.length; i++) {
      final s = steps[i];
      if (s.isStart) continue;
      // 613 (BOB) — « Rejoindre john » : l'arrivée, c'est la photo de john ;
      // pas de drapeau posé dessus.
      if (s.isArrival && _joining613) continue;
      final glyph = s.isArrival
          ? 'flag'
          : s.isLeft
              ? 'left'
              : s.isRight
                  ? 'right'
                  : s.isUTurn
                      ? 'uturn'
                      : s.isRoundabout
                          ? 'round'
                          : 'straight';
      final key = '${_routeMode}_$glyph';
      final icon = _routeStepIcons[key] ??= await _drawStepIcon(glyph, _routeColor);
      out.add(Marker(
        markerId: MarkerId('route_step_$i'),
        position: s.position,
        icon: icon,
        anchor: const Offset(0.5, 0.5),
        zIndexInt: 40,
        infoWindow: InfoWindow(
          title: s.instruction,
          snippet: s.distanceMeters > 0
              ? pawDistance657(
                  s.distanceMeters / 1000,
                  s.distanceMeters >= 1000
                      ? '${(s.distanceMeters / 1000).toStringAsFixed(1)} km'
                      : '${s.distanceMeters} m')
              : null,
        ),
      ));
    }
    return out;
  }

  Future<BitmapDescriptor> _drawStepIcon(String glyph, Color color) async {
    const double size = 22;
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    canvas.scale(2, 2);
    const c = Offset(size / 2, size / 2);
    canvas.drawCircle(c, size / 2 - 0.5,
        Paint()..color = Colors.white..style = PaintingStyle.fill);
    canvas.drawCircle(c, size / 2 - 1.2,
        Paint()..color = color..style = PaintingStyle.stroke..strokeWidth = 2);
    final iconData = glyph == 'flag'
        ? Icons.flag_rounded
        : glyph == 'left'
            ? Icons.turn_left_rounded
            : glyph == 'right'
                ? Icons.turn_right_rounded
                : glyph == 'uturn'
                    ? Icons.u_turn_left_rounded
                    : glyph == 'round'
                        ? Icons.roundabout_left_rounded
                        : Icons.arrow_upward_rounded;
    final tp = TextPainter(
      text: TextSpan(
        text: String.fromCharCode(iconData.codePoint),
        style: TextStyle(
          fontSize: 13,
          fontFamily: iconData.fontFamily,
          package: iconData.fontPackage,
          color: color,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, Offset(c.dx - tp.width / 2, c.dy - tp.height / 2));
    final img = await recorder.endRecording().toImage((size * 2).toInt(), (size * 2).toInt());
    final bytes = await img.toByteData(format: ui.ImageByteFormat.png);
    return BitmapDescriptor.bytes(bytes!.buffer.asUint8List(), width: size);
  }

  /// v559 — liste « pas à pas » (feuille), ouverte depuis le bandeau.
  void _showRouteStepsSheet() {
    final color = _routeColor;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.card(context),
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetCtx) {
        return Padding(
          padding: EdgeInsets.fromLTRB(20.w, 16.h, 20.w, 16.h + appBottomInset(sheetCtx)),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(_routeIcon, color: color, size: 20.sp),
                  SizedBox(width: 8.w),
                  Expanded(
                    child: PoppinsText(
                      text: 'route_steps_title'.tr,
                      fontSize: 16.sp,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary(context),
                    ),
                  ),
                  InterText(
                    text: [
                      if (_routeDistanceMeters != null)
                        pawDistance657(
                            _routeDistanceMeters! / 1000,
                            _routeDistanceMeters! >= 1000
                                ? '${(_routeDistanceMeters! / 1000).toStringAsFixed(1)} km'
                                : '${_routeDistanceMeters!} m'),
                      if (_formatDuration(_routeDurationSeconds).isNotEmpty)
                        _formatDuration(_routeDurationSeconds),
                    ].join(' · '),
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w700,
                    color: color,
                  ),
                ],
              ),
              SizedBox(height: 10.h),
              Flexible(
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: _routeSteps.length,
                  separatorBuilder: (_, __) => Divider(
                      height: 1, color: AppColors.divider(sheetCtx)),
                  itemBuilder: (_, i) {
                    final s = _routeSteps[i];
                    final ic = s.isArrival
                        ? Icons.flag_rounded
                        : s.isStart
                            ? Icons.my_location_rounded
                            : s.isLeft
                                ? Icons.turn_left_rounded
                                : s.isRight
                                    ? Icons.turn_right_rounded
                                    : s.isUTurn
                                        ? Icons.u_turn_left_rounded
                                        : s.isRoundabout
                                            ? Icons.roundabout_left_rounded
                                            : Icons.arrow_upward_rounded;
                    return Padding(
                      padding: EdgeInsets.symmetric(vertical: 8.h),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            width: 28.w,
                            height: 28.w,
                            decoration: BoxDecoration(
                              color: AppColors.softTint(color, 0.12),
                              shape: BoxShape.circle,
                            ),
                            child: Icon(ic, size: 16.sp, color: color),
                          ),
                          SizedBox(width: 10.w),
                          Expanded(
                            child: InterText(
                              text: s.instruction,
                              fontSize: 13.sp,
                              color: AppColors.textPrimary(context),
                            ),
                          ),
                          if (s.distanceMeters > 0) ...[
                            SizedBox(width: 8.w),
                            InterText(
                              text: pawDistance657(
                                  s.distanceMeters / 1000,
                                  s.distanceMeters >= 1000
                                      ? '${(s.distanceMeters / 1000).toStringAsFixed(1)} km'
                                      : '${s.distanceMeters} m'),
                              fontSize: 11.sp,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textSecondary(context),
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  /// v573 — puce de mode du bandeau d'itinéraire : les trois ont exactement la
  /// même boîte et le même glyphe ; sélectionnée = pastille pleine à la
  /// couleur du mode, anneau blanc fin et ombre colorée (l'état se lit d'un
  /// coup d'œil) ; au repos = même pastille en voile de sa couleur, avec un
  /// filet. Appui = même langage que le rail (échelle + haptique).
  Widget _routeModeChip(String mode, IconData icon) {
    final selected = _routeMode == mode;
    final color = AppColors.accentOn(context, _routeColors[mode]!);
    final label = mode == 'car'
        ? 'route_mode_car'.tr
        : mode == 'bike'
            ? 'route_mode_bike'.tr
            : 'route_mode_walk'.tr;
    return Semantics(
      label: label,
      button: true,
      selected: selected,
      child: Tooltip(
        message: label,
        child: PawPressable(
          scale: 0.92,
          onTap: () => _setRouteMode(mode),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            curve: Curves.easeOut,
            width: 30.w,
            height: 30.w,
            decoration: BoxDecoration(
              color: selected ? color : AppColors.softTint(color, 0.10),
              shape: BoxShape.circle,
              border: Border.all(
                color: selected
                    ? Colors.white.withValues(alpha: 0.85)
                    : color.withValues(alpha: 0.28),
                width: selected ? 1.6 : 1,
              ),
              boxShadow: selected
                  ? [
                      BoxShadow(
                        color: color.withValues(alpha: 0.38),
                        blurRadius: 8,
                        offset: const Offset(0, 2),
                      ),
                    ]
                  : null,
            ),
            child:
                Icon(icon, size: 17.sp, color: selected ? Colors.white : color),
          ),
        ),
      ),
    );
  }

  /// Bandeau flottant : mode (3 pastilles colorées), distance + durée,
  /// « Étapes », « Effacer ».
  Widget _buildDirectionsBanner() {
    final meters = _routeDistanceMeters;
    final distanceLabel = meters == null
        ? '—'
        : pawDistance657(
            meters / 1000,
            meters >= 1000
                ? '${(meters / 1000).toStringAsFixed(1)} km'
                : '$meters m');
    final duration = _formatDuration(_routeDurationSeconds);
    // v573 — en sombre la couleur du mode (vert / bleu / orange pur) manquait
    // de contraste sur l'anthracite du panneau : on l'éclaircit comme ailleurs.
    final color = AppColors.accentOn(context, _routeColor);
    final Color danger = AppColors.accentOn(context, const Color(0xFFE53715));
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 7.h),
      decoration: BoxDecoration(
        color: PawMapTheme.panelOn(context),
        borderRadius: BorderRadius.circular(24.r),
        border: Border.all(
          color: color.withValues(alpha: 0.45),
          width: PawMapTheme.pillBorderWidth,
        ),
        boxShadow: PawMapTheme.pillShadowOn(context),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _routeModeChip('walk', Icons.directions_walk_rounded),
          SizedBox(width: 4.w),
          _routeModeChip('bike', Icons.directions_bike_rounded),
          SizedBox(width: 4.w),
          _routeModeChip('car', Icons.directions_car_rounded),
          SizedBox(width: 10.w),
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // v573 — la distance est LE chiffre du bandeau : Poppins gras,
              // comme les titres de l'app ; la durée reste en dessous, à la
              // couleur du mode.
              PoppinsText(
                text: distanceLabel,
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: PawMapTheme.inkOn(context),
                maxLines: 1,
                height: 1.05,
              ),
              if (duration.isNotEmpty)
                InterText(
                  text: duration,
                  fontSize: 10.5,
                  fontWeight: FontWeight.w700,
                  color: color,
                  maxLines: 1,
                  height: 1.05,
                ),
            ],
          ),
          if (_routeSteps.length > 1) ...[
            SizedBox(width: 10.w),
            // v573 — « Étapes » et la croix parlent la même langue que les
            // puces de mode : voile de la couleur, filet fin, appui animé.
            Semantics(
              label: 'route_steps_btn'.tr,
              button: true,
              child: PawPressable(
                onTap: _showRouteStepsSheet,
                child: Container(
                  height: 28.w,
                  padding: EdgeInsets.symmetric(horizontal: 9.w),
                  decoration: BoxDecoration(
                    color: AppColors.softTint(color, 0.12),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(
                      color: color.withValues(alpha: 0.28),
                      width: 1,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.format_list_bulleted_rounded,
                          size: 13.sp, color: color),
                      SizedBox(width: 3.w),
                      InterText(
                        text: 'route_steps_btn'.tr,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: color,
                        maxLines: 1,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
          SizedBox(width: 6.w),
          Semantics(
            label: 'directions_clear'.tr,
            button: true,
            child: Tooltip(
              message: 'directions_clear'.tr,
              child: PawPressable(
                scale: 0.92,
                onTap: _clearRoute,
                child: Container(
                  width: 28.w,
                  height: 28.w,
                  decoration: BoxDecoration(
                    color: AppColors.softTint(danger, 0.12),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: danger.withValues(alpha: 0.28),
                      width: 1,
                    ),
                  ),
                  child: Icon(Icons.close_rounded, size: 16.sp, color: danger),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ─── POI details sheet ───────────────────────────────────────────────────
  void _showPoiBottomSheet(MapPOI poi) {
    showModalBottomSheet(
      context: context,
      backgroundColor: AppColors.card(context),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      useSafeArea: true,
      builder: (sheetCtx) => Padding(
        // Respect the system nav bar / gesture area so the bottom of the
        // sheet is never hidden under Android's 3-button bar.
        padding: EdgeInsets.fromLTRB(
          20.w,
          20.h,
          20.w,
          20.h + MediaQuery.of(sheetCtx).viewPadding.bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 44.w,
                  height: 44.w,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppColors.softTint(PawMapLegend.placeColor(poi.category), 0.12),
                  ),
                  child: Icon(PawMapLegend.placeIcon(poi.category),
                      size: 24.sp, color: PawMapLegend.placeColor(poi.category)),
                ),
                SizedBox(width: 10.w),
                Expanded(
                  child: PoppinsText(
                    text: poi.title,
                    fontSize: 18.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(context),
                  ),
                ),
                Container(
                  padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
                  decoration: BoxDecoration(
                    color: AppColors.softTint(AppColors.primaryColor, 0.12),
                    borderRadius: BorderRadius.circular(8.r),
                  ),
                  child: InterText(
                    text: PoiCategories.label(poi.category),
                    fontSize: 11.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.ownerText,
                  ),
                ),
              ],
            ),
            if (poi.description.isNotEmpty) ...[
              SizedBox(height: 8.h),
              InterText(
                text: poi.description,
                fontSize: 13.sp,
                color: AppColors.textSecondary(context),
              ),
            ],
            if (poi.address.isNotEmpty)
              _iconLine(Icons.place_outlined, poi.address),
            // v559 — option A (Daniel) : « ouvert / fermé » calculé depuis les
            // horaires OpenStreetMap + téléphone en bouton d'appel. Aucun lien
            // vers le site du commerce (décision Daniel : pas de pub gratuite).
            if (poi.openingHours.isNotEmpty) _poiHoursLine(poi.openingHours),
            if (poi.phone.isNotEmpty) _poiPhoneLine(poi.phone),
            SizedBox(height: 16.h),
            // v23.1.353 — refonte PawSpot : bouton « Y aller » plein-largeur
            // (itinéraire piéton inclus dans PawFollow / PawFamily).
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFE02F68),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  padding: EdgeInsets.symmetric(vertical: 12.h),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12.r),
                  ),
                ),
                onPressed: () {
                  Navigator.of(sheetCtx).pop();
                  _startDirections(LatLng(poi.latitude, poi.longitude));
                },
                icon: Icon(Icons.directions_rounded,
                    color: Colors.white, size: 18.sp),
                label: InterText(
                  text: 'pawspot_go_btn'.tr,
                  fontSize: 13.sp,
                  fontWeight: FontWeight.w800,
                  color: Colors.white,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ─── Report details sheet ────────────────────────────────────────────────
  void _showReportBottomSheet(MapReport report) {
    // v456 — Daniel : « aider pour un animal perdu ». Pour un signalement
    // d'animal perdu, l'action principale devient « J'ai vu cet animal »
    // (gratuit pour tous) : ça prolonge l'alerte ET prévient le propriétaire.
    final bool isLost = report.type == ReportTypes.lostPet;
    showModalBottomSheet(
      context: context,
      backgroundColor: AppColors.card(context),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      useSafeArea: true,
      builder: (sheetContext) {
        return Padding(
          padding: EdgeInsets.fromLTRB(
            20.w,
            16.h,
            20.w,
            24.h + MediaQuery.of(sheetContext).viewPadding.bottom,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 44.w,
                    height: 44.w,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(
                      shape: BoxShape.circle,
                      color: Color(0x1FE53715),
                    ),
                    child: Icon(pawReportIcon657(report.type),
                        size: 24.sp, color: kPawReportFallbackInk613),
                  ),
                  SizedBox(width: 10.w),
                  Expanded(
                    child: PoppinsText(
                      text: ReportTypes.labelFr(report.type),
                      fontSize: 18.sp,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary(context),
                    ),
                  ),
                  // TTL countdown badge
                  _TtlBadge(expiresAt: report.expiresAt),
                ],
              ),
              SizedBox(height: 6.h),
              InterText(
                text: ReportTypes.hintFr(report.type),
                fontSize: 12.sp,
                color: AppColors.textSecondary(context),
              ),
              if (report.note.isNotEmpty) ...[
                SizedBox(height: 12.h),
                Container(
                  padding: EdgeInsets.all(10.w),
                  decoration: BoxDecoration(
                    color: AppColors.scaffold(context),
                    borderRadius: BorderRadius.circular(10.r),
                  ),
                  child: InterText(
                    text: report.note,
                    fontSize: 13.sp,
                    color: AppColors.textPrimary(context),
                  ),
                ),
              ],
              if (isLost) ...[
                SizedBox(height: 12.h),
                Container(
                  padding: EdgeInsets.all(10.w),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFC4076).withValues(alpha: 0.10),
                    borderRadius: BorderRadius.circular(10.r),
                    border: Border.all(
                        color: const Color(0xFFFC4076).withValues(alpha: 0.30)),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(Icons.pets_rounded,
                          size: 17.sp, color: const Color(0xFFFC4076)),
                      SizedBox(width: 8.w),
                      Expanded(
                        child: InterText(
                          text: 'pawmap_lost_help_hint'.tr,
                          fontSize: 12.sp,
                          color: AppColors.textPrimary(context),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              SizedBox(height: 12.h),
              Row(
                children: [
                  Icon(Icons.thumb_up_alt_outlined,
                      size: 14.sp, color: AppColors.textSecondary(context)),
                  SizedBox(width: 4.w),
                  InterText(
                    text: 'pawmap_confirmations_inline'.trParams({'count': report.confirmationsCount.toString()}),
                    fontSize: 11.sp,
                    color: AppColors.textSecondary(context),
                  ),
                ],
              ),
              SizedBox(height: 16.h),
              Row(
                children: [
                  Expanded(
                    // v456 — animal perdu : bouton plein « J'ai vu cet animal »
                    // (rose, action d'aide gratuite et prioritaire).
                    flex: isLost ? 2 : 1,
                    child: isLost
                        ? ElevatedButton.icon(
                            onPressed: () async {
                              final ok =
                                  await _reportController.confirm(report.id);
                              if (!mounted || !sheetContext.mounted) return;
                              Navigator.of(sheetContext).pop();
                              if (ok) {
                                CustomSnackbar.showSuccess(
                                  title: 'pawmap_snack_thanks_title'.tr,
                                  message: 'pawmap_lost_seen_thanks'.tr,
                                );
                              }
                            },
                            icon: Icon(Icons.pets, size: 16.sp),
                            label: InterText(
                              text: 'pawmap_lost_seen_btn'.tr,
                              fontSize: 12.sp,
                              fontWeight: FontWeight.w800,
                              color: Colors.white,
                            ),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFFFC4076),
                              foregroundColor: Colors.white,
                              padding: EdgeInsets.symmetric(vertical: 12.h),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12.r),
                              ),
                            ),
                          )
                        : OutlinedButton.icon(
                            onPressed: () async {
                              final ok =
                                  await _reportController.confirm(report.id);
                              if (!mounted || !sheetContext.mounted) return;
                              Navigator.of(sheetContext).pop();
                              if (ok) {
                                CustomSnackbar.showSuccess(
                                  title: 'pawmap_snack_thanks_title'.tr,
                                  message: 'pawmap_snack_extended_msg'.tr,
                                );
                              }
                            },
                            icon: Icon(Icons.check_circle_outline, size: 16.sp),
                            label: InterText(
                              text: 'pawmap_btn_confirm_extend'.tr,
                              fontSize: 12.sp,
                              fontWeight: FontWeight.w600,
                            ),
                            style: OutlinedButton.styleFrom(
                              padding: EdgeInsets.symmetric(vertical: 12.h),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12.r),
                              ),
                            ),
                          ),
                  ),
                  SizedBox(width: 10.w),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () async {
                        final ok = await _reportController.flag(report.id);
                        if (!mounted || !sheetContext.mounted) return;
                        Navigator.of(sheetContext).pop();
                        if (ok) {
                          CustomSnackbar.showSuccess(
                            title: 'pawmap_snack_reported_title'.tr,
                            message: 'pawmap_snack_reported_msg'.tr,
                          );
                        }
                      },
                      icon: Icon(Icons.flag_outlined,
                          size: 16.sp, color: AppColors.errorColor),
                      label: InterText(
                        text: 'pawmap_btn_report_abuse'.tr,
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w600,
                        color: AppColors.errorColor,
                      ),
                      style: OutlinedButton.styleFrom(
                        padding: EdgeInsets.symmetric(vertical: 12.h),
                        side: BorderSide(color: AppColors.errorColor),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12.r),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _iconLine(IconData icon, String text) {
    return Padding(
      padding: EdgeInsets.only(top: 6.h),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 16.sp, color: AppColors.textSecondary(context)),
          SizedBox(width: 6.w),
          Expanded(child: InterText(text: text, fontSize: 12.sp)),
        ],
      ),
    );
  }

  /// v559 — statut « ouvert / fermé » (vert / rouge) + horaires bruts en
  /// dessous. Syntaxe non comprise → seulement les horaires bruts.
  Widget _poiHoursLine(String raw) {
    final status = evaluateOpeningHours(raw, DateTime.now());
    String? label;
    Color color = AppColors.textSecondary(context);
    if (status != null) {
      final locale = Get.locale?.toString();
      // 657 — l'heure dans la forme de la langue (« 14 h », « 2:00 PM »),
      // comme partout depuis la 656. Raccord 3 : affichage seul, donc plus
      // lié à `PERF657` (l'interrupteur ne concerne que le réseau).
      String hm(DateTime d) => TimePhrase656.clock(d.hour, d.minute);
      if (status.always) {
        label = 'poi_open_247'.tr;
        color = const Color(0xFF078A3C);
      } else if (status.isOpen && status.closesAt != null) {
        label = 'poi_open_until'.tr.replaceAll('{time}', hm(status.closesAt!));
        color = const Color(0xFF078A3C);
      } else if (!status.isOpen) {
        color = const Color(0xFFE63131);
        final o = status.opensAt;
        if (o == null) {
          label = 'poi_closed_now'.tr;
        } else {
          final now = DateTime.now();
          final today = DateTime(now.year, now.month, now.day);
          final day = DateTime(o.year, o.month, o.day);
          final diff = day.difference(today).inDays;
          if (diff <= 0) {
            label = 'poi_closed_opens_today'.tr.replaceAll('{time}', hm(o));
          } else if (diff == 1) {
            label = 'poi_closed_opens_tomorrow'.tr.replaceAll('{time}', hm(o));
          } else {
            label = 'poi_closed_opens_day'.tr
                .replaceAll('{day}', DateFormat.EEEE(locale).format(o))
                .replaceAll('{time}', hm(o));
          }
        }
      }
    }
    return Padding(
      padding: EdgeInsets.only(top: 6.h),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.schedule_outlined, size: 16.sp, color: color),
          SizedBox(width: 6.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (label != null)
                  InterText(
                    text: label,
                    fontSize: 12.5.sp,
                    fontWeight: FontWeight.w800,
                    color: color,
                  ),
                InterText(
                  text: raw,
                  fontSize: 11.5.sp,
                  color: AppColors.textSecondary(context),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// v559 — téléphone : un appui ouvre le composeur.
  Widget _poiPhoneLine(String phone) {
    final tel = phone.replaceAll(RegExp(r'[^0-9+]'), '');
    return Padding(
      padding: EdgeInsets.only(top: 8.h),
      child: GestureDetector(
        onTap: tel.isEmpty
            ? null
            : () async {
                final uri = Uri(scheme: 'tel', path: tel);
                try {
                  await launchUrl(uri);
                } catch (_) {/* pas d'app téléphone (tablette) */}
              },
        child: Row(
          children: [
            Icon(Icons.phone_outlined, size: 16.sp, color: AppColors.primaryColor),
            SizedBox(width: 6.w),
            Expanded(
              child: InterText(
                text: phone,
                fontSize: 12.5.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
              ),
            ),
            if (tel.isNotEmpty)
              Container(
                padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 5.h),
                decoration: BoxDecoration(
                  color: AppColors.softTint(AppColors.primaryColor, 0.12),
                  borderRadius: BorderRadius.circular(14.r),
                ),
                child: InterText(
                  text: 'poi_call'.tr,
                  fontSize: 11.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.ownerText,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Helper widgets
// ════════════════════════════════════════════════════════════════════════════

// v447 — l'ancien _LayerToggle (chips de la rangée à scroll horizontal) a été
// remplacé par _compactFilterButton dans _PawMapScreenState : la rangée de
// filtres tient désormais sur une seule ligne (4 Expanded, sans slide).

/// TTL countdown badge that rebuilds itself every minute so the user can see
/// the "hours left" number actually tick down.
class _TtlBadge extends StatefulWidget {
  const _TtlBadge({required this.expiresAt});
  final DateTime expiresAt;

  @override
  State<_TtlBadge> createState() => _TtlBadgeState();
}

class _TtlBadgeState extends State<_TtlBadge> {
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 60), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final minutes = widget.expiresAt.difference(DateTime.now()).inMinutes;
    final bool urgent = minutes < 120; // < 2h left
    final Color color = urgent ? AppColors.errorColor : AppColors.primaryColor;

    return Container(
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 4.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(color, 0.15),
        borderRadius: BorderRadius.circular(8.r),
        border: Border.all(color: color, width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.access_time_rounded, size: 14.sp, color: color),
          SizedBox(width: 4.w),
          InterText(
            text: minutes < 60
                ? '${minutes}min'
                : '${minutes ~/ 60}h${(minutes % 60).toString().padLeft(2, '0')}',
            fontSize: 11.sp,
            fontWeight: FontWeight.w600,
            color: color,
          ),
        ],
      ),
    );
  }
}

/// 607 — rapporte la position à l'écran (repère global) de son enfant après
/// chaque image où elle change. Pas de GlobalKey : le bouton peut changer de
/// barre (rails personnalisables).
class _RectReporter607 extends StatefulWidget {
  const _RectReporter607({required this.onRect, required this.child});
  final ValueChanged<Rect> onRect;
  final Widget child;

  @override
  State<_RectReporter607> createState() => _RectReporter607State();
}

class _RectReporter607State extends State<_RectReporter607> {
  Rect? _last;
  Timer? _poll;

  // La barre peut glisser (repliée / dépliée) sans reconstruire ce bouton :
  // relecture légère toutes les 400 ms.
  @override
  void initState() {
    super.initState();
    _poll = Timer.periodic(const Duration(milliseconds: 400), (_) => _report());
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  void _report() {
    if (!mounted) return;
    final box = context.findRenderObject();
    if (box is! RenderBox || !box.hasSize || !box.attached) return;
    final r = box.localToGlobal(Offset.zero) & box.size;
    if (r != _last) {
      _last = r;
      widget.onRect(r);
    }
  }

  @override
  Widget build(BuildContext context) {
    WidgetsBinding.instance.addPostFrameCallback((_) => _report());
    return NotificationListener<SizeChangedLayoutNotification>(
      onNotification: (_) {
        WidgetsBinding.instance.addPostFrameCallback((_) => _report());
        return false;
      },
      child: SizeChangedLayoutNotifier(child: widget.child),
    );
  }
}

/// 607 — halo violet d'un ami : seulement quand son épingle est posée
/// (pastille Amis allumée, ami en direct ou « signal perdu », pas « vu il y a »).
/// 631 (PAM-A) — distance au bord du bouton « Balade rapide » : à côté de la
/// barre (rail gauche / capsule droite) qui occupe ce coin, 8 pt d'air, et la
/// marge de 16 quand la barre est repliée ou pas encore mesurée (largeur ≤ 4).
double pawQuickWalkSideInset631({
  required double railWidth,
  double margin = kQuickWalkSideMargin3110,
  double gap = 8,
  double screenWidth = double.infinity,
}) {
  if (!(railWidth > 4)) return margin;
  final double inset = margin + railWidth + gap;
  // Jamais au-delà du tiers de l'écran : la barre ne peut pas être si large.
  final double cap = screenWidth.isFinite ? screenWidth / 3 : inset;
  return inset > cap ? cap : inset;
}

bool pawFriendHaloShown({required bool showFriends, required FriendLiveState state}) =>
    showFriends && state != FriendLiveState.seen;

/// 607 — décalage (px écran) à appliquer à l'image d'une peluche pour
/// qu'elle ne passe jamais sous « Moi » : [rel] = peluche − Moi en px. Au-delà
/// de 50 px rien ; sinon l'image est repoussée à 50 px dans la même
/// direction (à droite si le point est confondu).
/// 610 — décalage d'un PawSpot posé à [at] (px) : à moins de 50 px d'un rond
/// de personne ([people], « Moi » en premier), il est dessiné sur le côté du
/// PLUS PROCHE ; sinon il ne bouge pas.
/// 88 px de côté : le rond ET son étiquette (« Vu il y a 3 min », ~100 px de
/// large) sont dégagés, sinon la passe 607 retire le spot (mesuré).
Offset pawSpotShiftFromPeople610(Offset at, List<Offset> people,
    {double minPx = 60, double sidePx = 88}) {
  Offset? best;
  for (final p in people) {
    final d = (at - p).distance;
    if (d < minPx && (best == null || d < (at - best).distance)) best = p;
  }
  if (best == null) return Offset.zero;
  final rel = at - best;
  final double side = rel.dx < 0 ? -1 : 1;
  return Offset(side * sidePx, rel.dy.clamp(-18.0, 18.0)) - rel;
}

/// 614 — faut-il renvoyer ma position au retour au premier plan ? Au plus
/// une fois toutes les 10 minutes (batterie : un seul relevé GPS).
bool pawPresenceDue614(DateTime? last, DateTime now,
        {Duration every = const Duration(minutes: 10)}) =>
    last == null || now.difference(last) >= every;

/// 614 — point (lat/lng) où DESSINER un PawSpot écarté de [off] px écran au
/// [zoom] donné : inverse de [pawMercatorPx]. Décaler la position (et non
/// l'ancre) garde la zone d'appui de Google Maps sous le dessin.
LatLng pawSpotDisplayLatLng614(LatLng at, Offset off, double zoom) {
  if (off == Offset.zero) return at;
  final p = pawMercatorPx(at.latitude, at.longitude, zoom) + off;
  final scale = 256.0 * math.pow(2.0, zoom).toDouble();
  final lng = p.dx / scale * 360.0 - 180.0;
  final n = math.pi - 2.0 * math.pi * p.dy / scale;
  final lat = 180.0 / math.pi * math.atan(0.5 * (math.exp(n) - math.exp(-n)));
  return LatLng(lat, lng);
}

/// 610 — ancre d'un PawSpot décalée de [off] px (dessiné à côté de « Moi »).
Offset pawSpotShiftedAnchor610(Offset anchor, Offset off,
    {required double width, required double height}) {
  if (off == Offset.zero || width <= 0 || height <= 0) return anchor;
  return Offset(anchor.dx - off.dx / width, anchor.dy - off.dy / height);
}

Offset pawPlushOffsetFromMe(Offset rel, {double minPx = 50}) {
  if (rel.distance >= minPx) return Offset.zero;
  // Sur le CÔTÉ de Moi (jamais dessous : l'étiquette « Moi » y est).
  final double side = rel.dx < 0 ? -1 : 1;
  final target = Offset(side * (minPx + 4), rel.dy.clamp(-18.0, 18.0));
  return target - rel;
}

/// 609 — « identité vérifiée » d'un membre de la carte : `identityVerified`
/// (serveur ≥ 609) ou l'ancien `kycVerified` (même règle KYC). Jamais un
/// simple e-mail vérifié.
bool pawIdentityVerified(Map p) =>
    p['identityVerified'] == true || p['kycVerified'] == true;

/// 609 — dans une liste DÉJÀ triée par distance : quand deux voisins ont le
/// MÊME prix (> 0) et sont à moins de [nearKm] l'un de l'autre, le membre
/// vérifié passe devant. Déterministe (passes d'échanges voisins), ne
/// bouleverse jamais l'ordre par distance au-delà de [nearKm].
void pawVerifiedFirstAtSamePrice<T>(
  List<T> items, {
  required double Function(T) price,
  required double Function(T) km,
  required bool Function(T) verified,
  double nearKm = 0.5,
}) {
  var swapped = true;
  var guard = 0;
  while (swapped && guard++ < items.length) {
    swapped = false;
    for (var i = 0; i + 1 < items.length; i++) {
      final a = items[i], b = items[i + 1];
      final pa = price(a), pb = price(b);
      if (pa > 0 && pa == pb && !verified(a) && verified(b) &&
          (km(b) - km(a)).abs() < nearKm) {
        items[i] = b;
        items[i + 1] = a;
        swapped = true;
      }
    }
  }
}

/// 609 — le filtre « Vérifiés seulement » garde-t-il ce membre ? Il ne
/// retire que les gardiens et promeneurs NON vérifiés qui ne sont pas des
/// amis (amis et propriétaires restent : jamais une carte vide sans raison).
bool pawVerifiedFilterKeeps(Map p, {required bool on, required bool friend}) {
  if (!on || pawIdentityVerified(p) || friend) return true;
  final r = (p['_role'] ?? p['role'] ?? '').toString().toLowerCase();
  return r != 'sitter' && r != 'walker';
}


/// 622 (PAM) — un groupe de demandes de propriétaires posé sur la carte.
class _ReqGroup622 {
  const _ReqGroup622({
    required this.reqs,
    required this.mine,
    required this.at,
    required this.label,
    required this.walking,
    required this.key,
    required this.box,
    this.shift = Offset.zero,
  });
  final List<NearbyRequestPost> reqs;
  final bool mine;
  final LatLng at;
  final String label;
  final bool walking;
  final String key;
  /// Boîte visible relative à la pointe (px).
  final Rect box;
  /// Décalage écran (px) vérifié par la simulation de placement.
  final Offset shift;
}
