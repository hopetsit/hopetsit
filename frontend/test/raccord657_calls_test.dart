// Raccord 657 (2) — appels en double « contrôleur + écran » et minuteries des
// réservations, mesurés sur le VRAI menu des 3 rôles (Accueil, Chat,
// Réservations, Profil ; la PawMap est un écran vide), le vrai `ApiClient`
// et un faux client HTTP lent (300 ms ; 2,5 s pour `/bookings/my`).
//
// Différence avec `perf657_startup_test.dart` : l'horloge de `Perf657` suit
// le TEMPS SIMULÉ du test (`tester.binding.clock`). Sans cela, 120 s simulées
// durent ~1 s réelle et toute lecture « vient de finir » : les fenêtres de
// 2 s / 20 s / 25 s du lot vitesse effaceraient des appels qui partiraient
// sur un vrai téléphone.
//
// Scénarios (chaque fois PERF657=off — comportement 656 — puis on) :
//   · démarrage : 25 s après le montage du menu, sur l'Accueil ;
//   · repos : 120 s de plus, Accueil affiché ;
//   · onglet caché : 120 s sur l'onglet Chat ;
//   · arrière-plan : 60 s en arrière-plan, puis 25 s après le retour.
// Et les garde-fous : une notification relit les réservations même onglet
// caché ; une relecture sautée en arrière-plan est rattrapée au retour ;
// l'onglet Réservations relit toujours à l'arrivée.
import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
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

List<Widget> _screens(String role) => switch (role) {
      'owner' => const <Widget>[
          HomeScreen(),
          ChatScreen(),
          SizedBox.expand(),
          OwnerBookingsScreen(),
          ProfileScreen(),
        ],
      'sitter' => const <Widget>[
          SitterHomescreen(),
          SitterChatScreen(),
          SizedBox.expand(),
          SitterBookingsScreen(),
          SitterProfileScreen(),
        ],
      _ => const <Widget>[
          SitterHomescreen(),
          SitterChatScreen(),
          SizedBox.expand(),
          WalkerBookingsScreen(),
          WalkerProfileScreen(),
        ],
    };

/// Laisse passer [d] en temps simulé, par pas de 100 ms.
Future<void> _run(WidgetTester tester, Duration d) async {
  final steps = d.inMilliseconds ~/ 100;
  for (var i = 0; i < steps; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

Future<void> _mount(WidgetTester tester, String role) async {
  // L'horloge de Perf657 = le temps simulé du test.
  Perf657.clock = () => tester.binding.clock.now();
  lotdPhone(tester);
  _registerLikeWrapper(role);
  await tester.pumpWidget(lotdApp(StackedNavigationWrapper(screens: _screens(role))));
  if (role == 'owner' && !Get.isRegistered<HomeController>()) {
    Get.put(HomeController(), permanent: true);
  }
}

Map<String, int> _byRoute(Iterable<String> sent) {
  final by = <String, int>{};
  for (final r in sent) {
    final key = r.split('?').first;
    by[key] = (by[key] ?? 0) + 1;
  }
  return by;
}

String _fmt(Map<String, int> by) => (by.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value)))
    .map((e) => '${e.key.replaceFirst('GET ', '')} ×${e.value}')
    .join(', ');

/// Lectures IDENTIQUES (même chemin, mêmes paramètres) parties 2 fois ou plus.
List<String> _exactDoubles(Iterable<String> sent) {
  final exact = <String, int>{};
  for (final r in sent.where((r) => r.startsWith('GET '))) {
    exact[r] = (exact[r] ?? 0) + 1;
  }
  return exact.entries
      .where((e) => e.value > 1)
      .map((e) => '${e.key} ×${e.value}')
      .toList();
}

Future<void> _unmount(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox.shrink());
  await tester.pump(const Duration(milliseconds: 50));
  try {
    await Get.deleteAll(force: true);
  } catch (_) {}
  await tester.pump(const Duration(seconds: 40));
  tester.takeException();
}

/// Passage en arrière-plan / retour, avec les étapes intermédiaires réelles
/// (un `AppLifecycleListener` refuse un saut direct paused → resumed).
void _toBackground(WidgetTester tester) {
  for (final s in const <AppLifecycleState>[
    AppLifecycleState.inactive,
    AppLifecycleState.hidden,
    AppLifecycleState.paused,
  ]) {
    tester.binding.handleAppLifecycleStateChanged(s);
  }
}

void _toForeground(WidgetTester tester) {
  for (final s in const <AppLifecycleState>[
    AppLifecycleState.hidden,
    AppLifecycleState.inactive,
    AppLifecycleState.resumed,
  ]) {
    tester.binding.handleAppLifecycleStateChanged(s);
  }
}

int _bookingsReads(Iterable<String> sent) =>
    sent.where((r) => r.startsWith('GET /bookings/my')).length;

void main() {
  final results = <String, Map<String, int>>{};

  tearDown(Perf657.debugReset);

  for (final role in <String>['owner', 'sitter', 'walker']) {
    for (final on in <bool>[false, true]) {
      final tag = on ? 'on' : 'off';
      group('$role — PERF657=$tag', () {
        setUp(() async {
          Perf657.debugReset();
          Perf657.debugEnabled = on;
          await _wire(role);
        });

        testWidgets('démarrage 25 s, repos 120 s, onglet caché 120 s, '
            'arrière-plan 60 s + retour 25 s', (tester) async {
          await _mount(tester, role);
          await _run(tester, const Duration(seconds: 25));
          final start = List<String>.of(_sent);
          _sent.clear();

          await _run(tester, const Duration(seconds: 120));
          final idle = List<String>.of(_sent);
          _sent.clear();

          // Onglet Chat (les relectures propres à l'arrivée ne comptent pas).
          requestedTab.value = 1;
          await _run(tester, const Duration(seconds: 5));
          _sent.clear();
          await _run(tester, const Duration(seconds: 120));
          final hidden = List<String>.of(_sent);
          _sent.clear();

          // Retour sur l'Accueil puis arrière-plan.
          requestedTab.value = 0;
          await _run(tester, const Duration(seconds: 5));
          _toBackground(tester);
          _sent.clear();
          await _run(tester, const Duration(seconds: 60));
          final away = List<String>.of(_sent);
          _sent.clear();
          _toForeground(tester);
          await _run(tester, const Duration(seconds: 25));
          final back = List<String>.of(_sent);
          tester.takeException();

          final r = results['$role $tag'] = <String, int>{
            'start': start.length,
            'idle': idle.length,
            'hidden': hidden.length,
            'away': away.length,
            'back': back.length,
            'startBookings': _bookingsReads(start),
            'idleBookings': _bookingsReads(idle),
            'hiddenBookings': _bookingsReads(hidden),
            'backBookings': _bookingsReads(back),
          };
          // ignore: avoid_print
          print('[R657-2] $role PERF657=$tag — démarrage 25 s : '
              '${start.length} (${_fmt(_byRoute(start))})');
          // ignore: avoid_print
          print('[R657-2] $role PERF657=$tag — doubles exacts au démarrage : '
              '${_exactDoubles(start)}');
          // ignore: avoid_print
          print('[R657-2] $role PERF657=$tag — repos Accueil 120 s : '
              '${idle.length} (${_fmt(_byRoute(idle))})');
          // ignore: avoid_print
          print('[R657-2] $role PERF657=$tag — onglet Chat 120 s : '
              '${hidden.length} (${_fmt(_byRoute(hidden))})');
          // ignore: avoid_print
          print('[R657-2] $role PERF657=$tag — arrière-plan 60 s : '
              '${away.length} (${_fmt(_byRoute(away))}) ; retour 25 s : ${back.length} '
              '(${_fmt(_byRoute(back))})');

          // Garde-fous valables avant ET après.
          expect(r['backBookings']! >= 1, isTrue,
              reason: 'les réservations sont relues au retour');
          expect(r['hiddenBookings']! >= 1, isTrue,
              reason: 'onglet caché : la pastille du menu reste à jour');
          if (on) {
            expect(r['away'], 0, reason: 'aucun appel en arrière-plan : $away');
            // Accueil affiché : une relecture des réservations par tranche
            // de 30 s, pas deux.
            expect(r['idleBookings']!, lessThanOrEqualTo(4),
                reason: 'repos 120 s : $idle');
            // Onglet caché : au plus une relecture toutes les 2 minutes.
            expect(r['hiddenBookings']!, lessThanOrEqualTo(1),
                reason: 'onglet caché 120 s : $hidden');
            // Au retour : une seule relecture des réservations.
            expect(r['backBookings']!, 1, reason: 'retour : $back');
            expect(_exactDoubles(start), isEmpty,
                reason: 'démarrage : lectures identiques en double');
          }
          await _unmount(tester);
        });

        testWidgets('une notification relit les réservations, onglet caché',
            (tester) async {
          await _mount(tester, role);
          await _run(tester, const Duration(seconds: 25));
          requestedTab.value = 1; // Chat
          await _run(tester, const Duration(seconds: 5));
          _sent.clear();
          // Une notification arrive : comme le vrai chemin (prise temps réel
          // ou push), elle avance le compteur « quelque chose a changé », puis
          // le compteur des non-lus monte.
          Perf657.touch();
          Get.find<NotificationsController>().unreadCount.value += 1;
          await _run(tester, const Duration(seconds: 4));
          expect(_bookingsReads(_sent), greaterThanOrEqualTo(1),
              reason: 'notification : la liste « à payer » est relue');
          await _unmount(tester);
        });

        testWidgets('onglet Réservations : relu à l\'arrivée', (tester) async {
          await _mount(tester, role);
          await _run(tester, const Duration(seconds: 25));
          requestedTab.value = 1; // Chat, 60 s
          await _run(tester, const Duration(seconds: 60));
          _sent.clear();
          requestedTab.value = 3;
          await _run(tester, const Duration(seconds: 4));
          expect(_bookingsReads(_sent), 1, reason: '$_sent');
          await _unmount(tester);
        });

        // 657 (raccord 11, ZOE) — un onglet caché n'anime plus rien (avant :
        // l'accueil redessinait ~60 images/s sous la PawMap ou le chat).
        testWidgets('onglet caché : ses animations sont suspendues', (tester) async {
          await _mount(tester, role);
          await _run(tester, const Duration(seconds: 3));
          final Type home = role == 'owner' ? HomeScreen : SitterHomescreen;
          final Type chat = role == 'owner' ? ChatScreen : SitterChatScreen;
          bool ticks(Type t) =>
              TickerMode.of(tester.element(find.byType(t, skipOffstage: false)));
          expect(ticks(home), isTrue, reason: 'accueil affiché');
          requestedTab.value = 1; // Chat
          await _run(tester, const Duration(seconds: 2));
          expect(ticks(chat), isTrue, reason: 'chat affiché');
          expect(ticks(home), on ? isFalse : isTrue,
              reason: on ? 'accueil caché : animations suspendues' : 'PERF657=off : comme 656');
          requestedTab.value = 0;
          await _run(tester, const Duration(seconds: 2));
          expect(ticks(home), isTrue, reason: 'accueil de retour : elles reprennent');
          await _unmount(tester);
        });

        // Carte du Profil (Fidélité chez le propriétaire, Top Sitter / Top
        // Walker chez les prestataires) : filet de 60 s sur l'onglet affiché,
        // relue au retour au premier plan, rattrapée en arrivant sur l'onglet.
        final cardRoute = switch (role) {
          'owner' => 'GET /users/me/loyalty',
          'sitter' => 'GET /sitters/u-test',
          _ => 'GET /walkers/u-test',
        };
        int cardReads() => _sent.where((r) => r.startsWith(cardRoute)).length;

        testWidgets('Profil : carte relue sur l\'onglet, au retour, à l\'arrivée',
            (tester) async {
          // 667 (maquette « profil ») — la carte n'est plus sur la page Profil
          // mais sur SA page (« Paiements et fidélité » / « Mon activité ») :
          // on l'ouvre, puis les mêmes règles s'appliquent.
          Future<void> openCard() async {
            final Finder row = find.byKey(ValueKey<String>(
                role == 'owner' ? 'profile667_p_pay_owner' : 'profile667_p_activity'));
            await tester.ensureVisible(row);
            await tester.tap(row);
            await _run(tester, const Duration(seconds: 2));
          }

          await _mount(tester, role);
          await _run(tester, const Duration(seconds: 25));
          requestedTab.value = 4;
          await _run(tester, const Duration(seconds: 2));
          await openCard();
          _sent.clear();
          await _run(tester, const Duration(seconds: 125));
          expect(cardReads(), greaterThanOrEqualTo(2),
              reason: 'onglet Profil affiché : filet de 60 s ($_sent)');

          // Retour au premier plan, onglet Profil affiché : relue tout de suite.
          _toBackground(tester);
          await _run(tester, const Duration(seconds: 30));
          _sent.clear();
          _toForeground(tester);
          await _run(tester, const Duration(seconds: 2));
          expect(cardReads(), greaterThanOrEqualTo(1),
              reason: 'retour sur l\'onglet Profil : $_sent');

          if (on) {
            // Retour au premier plan sur l'Accueil : rien tant que le Profil
            // n'est pas affiché, puis rattrapage à l'arrivée sur l'onglet.
            Get.back<void>();
            requestedTab.value = 0;
            await _run(tester, const Duration(seconds: 2));
            _toBackground(tester);
            await _run(tester, const Duration(seconds: 10));
            _toForeground(tester);
            _sent.clear();
            await _run(tester, const Duration(seconds: 5));
            expect(cardReads(), 0, reason: 'Profil caché : $_sent');
            requestedTab.value = 4;
            await _run(tester, const Duration(seconds: 2));
            await openCard();
            expect(cardReads(), 1, reason: 'rattrapage à l\'arrivée : $_sent');
          }
          await _unmount(tester);
        });

        if (on) {
          // Démarrage avec une écriture au lancement (la langue envoyée au
          // serveur, la position du domicile…) : elle avance le compteur
          // « quelque chose a changé », et le client réseau ne réutilise
          // plus une lecture déjà faite. Tout double qui reste à la source
          // part alors vraiment : on n'en veut aucun.
          testWidgets('démarrage avec une écriture : aucun double à la source',
              (tester) async {
            await _mount(tester, role);
            await tester.pump(const Duration(milliseconds: 150));
            Perf657.touch();
            await _run(tester, const Duration(seconds: 25));
            final doubles = _exactDoubles(_sent);
            // ignore: avoid_print
            print('[R657-2] $role — démarrage + écriture : ${_sent.length} '
                'appels ; doubles exacts : $doubles');
            expect(doubles, isEmpty, reason: '${_fmt(_byRoute(_sent))}');
            await _unmount(tester);
          });

          testWidgets('arrière-plan : la minuterie des réservations est arrêtée',
              (tester) async {
            await _mount(tester, role);
            await _run(tester, const Duration(seconds: 5));
            final r = switch (role) {
              'owner' => Get.find<BookingsController>().refresh657,
              'sitter' => Get.find<SitterBookingsController>().refresh657,
              _ => Get.find<WalkerBookingsController>().refresh657,
            };
            expect(r.timerRunning, isTrue);
            _toBackground(tester);
            await _run(tester, const Duration(seconds: 1));
            expect(r.timerRunning, isFalse);
            _toForeground(tester);
            await _run(tester, const Duration(seconds: 1));
            expect(r.timerRunning, isTrue);
            await _unmount(tester);
          });
        }

        if (role == 'owner') {
          testWidgets('candidatures rattrapées en revenant sur l\'Accueil',
              (tester) async {
            await _mount(tester, role);
            await _run(tester, const Duration(seconds: 25));
            requestedTab.value = 1;
            await _run(tester, const Duration(seconds: 120));
            _sent.clear();
            requestedTab.value = 0;
            // Avec PERF657=on : tout de suite ; 656 : à la minuterie suivante.
            await _run(tester, Duration(seconds: on ? 2 : 31));
            expect(
                _sent.where((s) => s.startsWith('GET /applications/my')).length,
                greaterThanOrEqualTo(1),
                reason: '$_sent');
            await _unmount(tester);
          });
        }
      });
    }
  }

  test('bilan avant / après', () {
    for (final role in <String>['owner', 'sitter', 'walker']) {
      final off = results['$role off'];
      final on = results['$role on'];
      if (off == null || on == null) continue;
      // ignore: avoid_print
      print('[R657-2] BILAN $role : démarrage 25 s ${off['start']} → ${on['start']} ; '
          'repos 120 s ${off['idle']} → ${on['idle']} '
          '(réservations ${off['idleBookings']} → ${on['idleBookings']}) ; '
          'onglet caché 120 s ${off['hidden']} → ${on['hidden']} '
          '(réservations ${off['hiddenBookings']} → ${on['hiddenBookings']}) ; '
          'retour d\'arrière-plan ${off['back']} → ${on['back']} '
          '(réservations ${off['backBookings']} → ${on['backBookings']})');
      expect(on['start']!, lessThanOrEqualTo(off['start']!));
      expect(on['idle']!, lessThanOrEqualTo(off['idle']!));
      expect(on['back']!, lessThanOrEqualTo(off['back']!));
    }
  });
}
