// 657 — LOT « vitesse, réseau, connexion » : COMPTE des appels du démarrage,
// par rôle, avant (PERF657=off, comportement 656) et après.
//
// Ce que ce test monte VRAIMENT : le vrai menu (`StackedNavigationWrapper`),
// les vrais écrans Accueil, Chat, Réservations et Profil du rôle, les vrais
// contrôleurs et services que le menu du rôle enregistre (mêmes lignes que
// `BottomNavWrapper` / `SitterNavWrapper` / `WalkerNavWrapper`), le vrai
// `ApiClient`, branché sur un faux client HTTP qui répond avec un délai
// (300 ms ; 2,5 s pour `/bookings/my`, mesuré le 07/12).
//
// Ce qui est REMPLACÉ : l'écran PawMap (une vue Google Maps ne se monte pas
// dans un test). `_MapStandIn` rejoue la suite d'appels de son `initState` et
// de son `_bootstrap`, recopiée du code, avec les MÊMES fonctions de décision
// (`pawMapStartsNow657`, `pawMapSecondReload657`) et les vrais contrôleurs
// (lieux, signalements, amis). Hypothèse : utilisateur qui revient, position
// trouvée au même endroit que la dernière carte (cas courant).
//
// Le socket n'est pas connecté (pas de serveur) : les relectures déclenchées
// par sa connexion ne sont pas comptées, ni avant ni après.
import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/controllers/map_report_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/paw_map_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/repositories/favorites_repository.dart';
import 'package:hopetsit/repositories/invoice_repository.dart';
import 'package:hopetsit/repositories/kyc_repository.dart';
import 'package:hopetsit/repositories/notifications_repository.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/repositories/promo_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/user_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/map/pawmap_start657.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_sitter/profile/sitter_profile_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/profile/walker_profile_screen.dart';
import 'package:hopetsit/views/profile/profile_screen.dart';
import 'package:hopetsit/widgets/stacked_navigation_wrapper.dart';

import 'lotd_harness.dart';

/// Requêtes réellement parties (méthode + chemin + paramètres).
final List<String> _sent = <String>[];

Duration _latency(String path) => path.endsWith('/bookings/my')
    ? const Duration(milliseconds: 2500)
    : const Duration(milliseconds: 300);

/// Réponse « compte vide mais valide » : chaque dépôt y trouve sa liste
/// (vide) — sinon les chemins d'erreur lancent des appels de secours
/// (`/friends/diagnose`…) qui gonfleraient le compte « avant ».
const Map<String, dynamic> _emptyBody = <String, dynamic>{
  'success': true,
  'bookings': <dynamic>[],
  'applications': <dynamic>[],
  'posts': <dynamic>[],
  'conversations': <dynamic>[],
  'blocks': <dynamic>[],
  'friends': <dynamic>[],
  'requests': <dynamic>[],
  'notifications': <dynamic>[],
  'pets': <dynamic>[],
  'sitters': <dynamic>[],
  'walkers': <dynamic>[],
  'members': <dynamic>[],
  'pois': <dynamic>[],
  'reports': <dynamic>[],
  'invitations': <dynamic>[],
  'favorites': <dynamic>[],
  'count': 0,
  'unreadCount': 0,
};

http.Client _slowFake() => MockClient((http.Request req) async {
      final q = req.url.query.isEmpty ? '' : '?${req.url.query}';
      _sent.add('${req.method} ${req.url.path.replaceFirst('/api/v1', '')}$q');
      await Future<void>.delayed(_latency(req.url.path));
      return http.Response(jsonEncode(_emptyBody), 200,
          headers: <String, String>{'content-type': 'application/json'});
    });

/// Rebranche tous les dépôts sur un `ApiClient` au faux client LENT.
Future<void> _wire(String role) async {
  await lotdSetUp(role: role);
  _sent.clear();
  final storage = Get.find<GetStorage>();
  final api = ApiClient(httpClient: _slowFake(), storage: storage);
  void swap<T>(T v) {
    Get.delete<T>(force: true);
    Get.put<T>(v, permanent: true);
  }

  swap<ApiClient>(api);
  swap<AuthRepository>(AuthRepository(api));
  swap<ChatRepository>(ChatRepository(api));
  swap<FavoritesRepository>(FavoritesRepository(api));
  swap<InvoiceRepository>(InvoiceRepository(api));
  swap<KycRepository>(KycRepository(api));
  swap<NotificationsRepository>(NotificationsRepository(api));
  swap<OwnerRepository>(OwnerRepository(api));
  swap<PetRepository>(PetRepository(api));
  swap<PostRepository>(PostRepository(api));
  swap<PromoRepository>(PromoRepository(api));
  swap<SitterRepository>(SitterRepository(api));
  swap<UserRepository>(UserRepository(api));
  swap<WalkerRepository>(WalkerRepository(api));
  swap<AuthController>(AuthController(
      Get.find<AuthRepository>(), storage, Get.find<UserRepository>()));
  navWrapperMounted.value = false;
  currentMainTab.value = 0;
  requestedTab.value = -1;
  pawMapOpenOnMount = false;
  pawMapExplicitOpenAt = null;
}

/// Ce que le menu du rôle enregistre dans son `initState` (mêmes lignes).
void _registerLikeWrapper(String role) {
  final storage = Get.find<GetStorage>();
  Get.put(NotificationsController(), permanent: true);
  if (role == 'owner') {
    Get.put(BookingsController(), permanent: true);
  } else if (role == 'sitter') {
    Get.put(SitterBookingsController(), permanent: true);
  } else {
    Get.put(WalkerBookingsController(), permanent: true);
  }
  Get.put(LiveMapService(), permanent: true);
  if (role == 'owner') {
    Get.put(ChatController(Get.find<ChatRepository>(), storage: storage),
        permanent: true);
  } else {
    Get.put(SitterChatController(Get.find<ChatRepository>(), storage: storage),
        permanent: true);
  }
  Get.put(FriendController(), permanent: true);
}

/// Faux : la PawMap est remplacée par un écran vide (mesure « hors PawMap »,
/// 100 % vrais écrans et contrôleurs).
bool _withMap = true;

List<Widget> _screens(String role) => _withMap
    ? _screensWithMap(role)
    : <Widget>[
        for (final (i, w) in _screensWithMap(role).indexed)
          i == kPawMapTabIndex ? const SizedBox.expand() : w,
      ];

List<Widget> _screensWithMap(String role) => switch (role) {
      'owner' => const <Widget>[
          HomeScreen(),
          ChatScreen(),
          _MapStandIn(role: 'owner'),
          OwnerBookingsScreen(),
          ProfileScreen(),
        ],
      'sitter' => const <Widget>[
          SitterHomescreen(),
          SitterChatScreen(),
          _MapStandIn(role: 'sitter'),
          SitterBookingsScreen(),
          SitterProfileScreen(),
        ],
      _ => const <Widget>[
          SitterHomescreen(),
          SitterChatScreen(),
          _MapStandIn(role: 'walker'),
          WalkerBookingsScreen(),
          WalkerProfileScreen(),
        ],
    };

/// La suite d'appels de l'écran PawMap à son montage (recopiée de
/// `paw_map_screen.dart` : `initState`, `_ensureStarted657`, `_bootstrap`).
class _MapStandIn extends StatefulWidget {
  const _MapStandIn({required this.role});
  final String role;
  @override
  State<_MapStandIn> createState() => _MapStandInState();
}

class _MapStandInState extends State<_MapStandIn> {
  static const LatLng _center = LatLng(48.8566, 2.3522);
  bool _started = true;
  LatLng? _loadedCenter;
  late final PawMapController _poi;
  late final MapReportController _reports;
  late final FriendController _friends;
  ApiClient get _api => Get.find<ApiClient>();

  void _get(String path, [Map<String, dynamic>? q]) {
    unawaited(_api
        .get(path, queryParameters: q, requiresAuth: true)
        .then<void>((_) {}, onError: (Object _) {}));
  }

  @override
  void initState() {
    super.initState();
    _poi = Get.isRegistered<PawMapController>()
        ? Get.find<PawMapController>()
        : Get.put(PawMapController());
    _reports = Get.isRegistered<MapReportController>()
        ? Get.find<MapReportController>()
        : Get.put(MapReportController());
    _friends = Get.isRegistered<FriendController>()
        ? Get.find<FriendController>()
        : Get.put(FriendController());
    _started = pawMapStartsNow657(
      perfOn: Perf657.on,
      tabVisible: TickerMode.getValuesNotifier(context).value.enabled,
      requested: requestedTab.value == kPawMapTabIndex || pawMapOpenOnMount,
      walkOn: false,
    );
    final eager = _started;
    if (eager) {
      WidgetsBinding.instance
          .addPostFrameCallback((_) => unawaited(_friends.refresh()));
      _friends.loadFamily();
      _get('/users/me/benefits'); // PawSpotController.refreshBenefits
    }
    // Préférences de la carte : relues du compte dans tous les cas.
    WidgetsBinding.instance
        .addPostFrameCallback((_) => _get('/users/me/map-prefs'));
    unawaited(_bootstrap(withData: eager));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (TickerMode.valuesOf(context).enabled) _ensureStarted();
  }

  void _ensureStarted() {
    if (_started) return;
    _started = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(_friends.refresh());
      _friends.loadFamily();
      _get('/users/me/benefits');
      _startData();
    });
  }

  void _startData() {
    _loadedCenter = _center;
    _reloadAtCenter();
  }

  /// Le lot de lectures de la carte (`_reloadAtCenter`).
  void _reloadAtCenter() {
    unawaited(_poi.loadNearby(_center));
    unawaited(_reports.loadNearby(_center));
    if (widget.role == 'owner') {
      _get('/posts/my');
    } else {
      _get('/posts/requests/nearby', <String, dynamic>{
        'lat': _center.latitude,
        'lng': _center.longitude,
      });
    }
    _get('/friends/members/nearby', <String, dynamic>{
      'lat': _center.latitude.toString(),
      'lng': _center.longitude.toString(),
      'radiusInMeters': '25000',
    });
    _get('/friends/members/world');
  }

  Future<void> _bootstrap({required bool withData}) async {
    if (withData) _startData();
    // Position trouvée après 1 s, au même endroit que la dernière carte.
    await Future<void>.delayed(const Duration(seconds: 1));
    if (!mounted) return;
    unawaited(_api
        .post('/users/me/home-position',
            body: <String, dynamic>{
              'lat': _center.latitude,
              'lng': _center.longitude,
            },
            requiresAuth: true)
        .then<void>((_) {}, onError: (Object _) {}));
    final loaded = _loadedCenter;
    if (_started &&
        (loaded == null ||
            pawMapSecondReload657(perfOn: Perf657.on, movedMeters: 0))) {
      _loadedCenter = _center;
      _reloadAtCenter();
    }
  }

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

class _Count {
  _Count(this.total, this.byRoute);
  final int total;
  final Map<String, int> byRoute;
  String doubles() => (byRoute.entries.where((e) => e.value > 1).toList()
        ..sort((a, b) => b.value.compareTo(a.value)))
      .map((e) => '${e.key} ×${e.value}')
      .join(', ');
}

/// Monte le menu du rôle, laisse passer [window] (temps simulé), compte.
Future<_Count> _startup(WidgetTester tester, String role,
    {Duration window = const Duration(seconds: 8),
    bool openMapAfter = false}) async {
  lotdPhone(tester);
  _registerLikeWrapper(role);
  await tester.pumpWidget(lotdApp(StackedNavigationWrapper(screens: _screens(role))));
  // Le menu du propriétaire crée HomeController après la 1re image.
  if (role == 'owner' && !Get.isRegistered<HomeController>()) {
    Get.put(HomeController(), permanent: true);
  }
  final steps = window.inMilliseconds ~/ 100;
  for (var i = 0; i < steps; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
  if (openMapAfter) {
    requestedTab.value = kPawMapTabIndex;
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }
  tester.takeException(); // débordements d'écrans vides : hors sujet ici
  final by = <String, int>{};
  for (final r in _sent) {
    final key = r.split('?').first;
    by[key] = (by[key] ?? 0) + 1;
  }
  return _Count(_sent.length, by);
}

Future<void> _unmount(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox.shrink());
  await tester.pump(const Duration(milliseconds: 50));
  try {
    await Get.deleteAll(force: true);
  } catch (_) {}
  // Laisse finir les réponses lentes et les minuteries d'une image.
  await tester.pump(const Duration(seconds: 40));
  tester.takeException();
}

void main() {
  final results = <String, Map<String, int>>{};

  tearDown(Perf657.debugReset);

  for (final role in <String>['owner', 'sitter', 'walker']) {
    for (final on in <bool>[false, true]) {
      group('démarrage $role — PERF657=${on ? 'on' : 'off'}', () {
        setUp(() async {
          Perf657.debugReset();
          Perf657.debugEnabled = on;
          await _wire(role);
        });

        testWidgets('compte des appels en 8 s', (tester) async {
          final c = await _startup(tester, role);
          (results[role] ??= <String, int>{})[on ? 'on' : 'off'] = c.total;
          // ignore: avoid_print
          print('[PERF657] démarrage $role PERF657=${on ? 'on ' : 'off'} : '
              '${c.total} appels en 8 s — doublons : ${c.doubles()}');
          if (on) {
            // Plus aucune lecture identique en double dans la rafale.
            final gets = c.byRoute.entries
                .where((e) => e.key.startsWith('GET ') && e.value > 1)
                .map((e) => '${e.key} ×${e.value}')
                .toList();
            // Les recherches « près de moi » et les lieux portent des
            // paramètres différents (rayon, rôle) : comparées avec eux.
            final exact = <String, int>{};
            for (final r in _sent.where((r) => r.startsWith('GET '))) {
              exact[r] = (exact[r] ?? 0) + 1;
            }
            final dup = exact.entries
                .where((e) => e.value > 1)
                .map((e) => '${e.key} ×${e.value}')
                .toList();
            expect(dup, isEmpty,
                reason: 'lectures identiques parties deux fois : $dup '
                    '(par route : $gets)');
            // La carte n'a rien chargé : elle n'a jamais été ouverte.
            expect(c.byRoute['GET /map-pois/nearby'] ?? 0, 0);
            expect(c.byRoute['GET /friends/members/world'] ?? 0, 0);
            // Mais la position du profil est bien partie.
            expect(c.byRoute['POST /users/me/home-position'], 1);
          }
          await _unmount(tester);
        });
      });
    }
  }

  // Même mesure sans rien de recopié : la PawMap est un écran vide, tout le
  // reste est le vrai code. C'est le plancher sûr du gain.
  for (final role in <String>['owner', 'sitter', 'walker']) {
    for (final on in <bool>[false, true]) {
      group('démarrage $role hors PawMap — PERF657=${on ? 'on' : 'off'}', () {
        setUp(() async {
          Perf657.debugReset();
          Perf657.debugEnabled = on;
          _withMap = false;
          await _wire(role);
        });
        tearDown(() => _withMap = true);
        testWidgets('compte des appels en 8 s', (tester) async {
          final c = await _startup(tester, role);
          (results['$role hors PawMap'] ??= <String, int>{})[on ? 'on' : 'off'] =
              c.total;
          // ignore: avoid_print
          print('[PERF657] démarrage $role HORS PawMap PERF657=${on ? 'on ' : 'off'} : '
              '${c.total} appels en 8 s — doublons : ${c.doubles()}');
          await _unmount(tester);
        });
      });
    }
  }

  group('après', () {
    setUp(() async {
      Perf657.debugReset();
      Perf657.debugEnabled = true;
      await _wire('owner');
    });

    testWidgets('PawMap ouverte par un lien : ses lectures partent, une fois',
        (tester) async {
      final c = await _startup(tester, 'owner', openMapAfter: true);
      // ignore: avoid_print
      print('[PERF657] carte ouverte par un lien : '
          '${_sent.where((r) => r.contains('/map-') || r.contains('/members/')).toList()}');
      expect(c.byRoute['GET /map-pois/nearby'], 1);
      expect(c.byRoute['GET /map-reports/nearby'], 1);
      expect(c.byRoute['GET /friends/members/nearby'], 1);
      expect(c.byRoute['GET /friends/members/world'], 1);
      expect(c.byRoute['GET /posts/requests/nearby'] ?? 0, 0,
          reason: 'couche des demandes : gardien et promeneur seulement');
      expect(currentMainTab.value, kPawMapTabIndex);
      await _unmount(tester);
    });
  });

  test('bilan avant / après', () {
    for (final role in <String>[
      'owner',
      'sitter',
      'walker',
      'owner hors PawMap',
      'sitter hors PawMap',
      'walker hors PawMap',
    ]) {
      final r = results[role];
      if (r == null || r['off'] == null || r['on'] == null) continue;
      // ignore: avoid_print
      print('[PERF657] BILAN $role : ${r['off']} appels (656) → ${r['on']} '
          'appels (657)');
      expect(r['on']!, lessThan(r['off']!));
    }
  });
}
