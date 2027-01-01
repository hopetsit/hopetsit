// 676 (point 8 de Daniel : « la photo ouvre le profil, partout, dans les 3 rôles ») — dans les messages, la PHOTO ou le NOM
// ouvre la FICHE de la personne, selon SON rôle, ami ou pas. Ce que faisait la 605 pour un ami (voir sa position sur la
// carte) garde son bouton, à un appui dans l'en-tête, avec les mêmes règles :
//   · ami EN DIRECT (même sous un autre de ses rôles) → onglet PawMap, la carte le suit ;
//   · ami PAS en direct → sa position de PROFIL floutée ;
//   · ami « Masqué » → « pas visible sur la carte », rien d'envoyé.
// Les VRAIS écrans de discussion (propriétaire, gardien, promeneur), la feuille « ••• » et la liste sont montés.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_map605.dart';
import 'package:hopetsit/views/map/widgets/pawmap_signal.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';

import 'lotd_harness.dart';

const _conv = 'conv-605';
const _notOnMapFr = "Cet ami n'est pas visible sur la carte";

Map<String, dynamic> _friendJson(String id, String name,
        {List<double>? at,
        String vis = 'all',
        String model = 'Walker',
        List<String>? personIds}) =>
    <String, dynamic>{
      'id': 'fs-$id',
      'status': 'accepted',
      'initiatedByMe': true,
      'mySharePosition': true,
      'theirSharePosition': true,
      'other': <String, dynamic>{
        'id': id,
        'model': model,
        'name': name,
        'avatar': '',
        'personIds': personIds ?? <String>[id],
        'mapVisibility': vis,
        'location': at == null ? null : <String, dynamic>{'coordinates': at},
        'approx': true,
        'approxKm': 1,
        'positionSource': at == null ? null : 'home',
      },
    };

FriendPosition _live(String id) => FriendPosition(
      userId: id,
      role: 'walker',
      latitude: 48.8606,
      longitude: 2.3376,
      at: DateTime.now(),
      lastSeenAt: DateTime.now(),
      sharing: true,
    );

void _resetMapState() {
  requestedTab.value = -1;
  pawMapPendingFriend.value = null;
  pawMapPendingIntent.value = null;
  navWrapperMounted.value = false;
  PawSignal.hide();
}

/// Réponses du faux serveur : la liste d'amis [friends] sur GET /friends.
void _serve(List<Map<String, dynamic>> friends) {
  lotdResponder = (http.Request req) {
    if (req.method == 'GET' && req.url.path.endsWith('/friends')) {
      return <String, dynamic>{'friends': friends};
    }
    return const <String, dynamic>{};
  };
}

enum _Screen { owner, sitter, walker }

Future<void> _pumpChat(WidgetTester tester, _Screen s,
    {required String peerId, required String peerRole}) async {
  lotdPhone(tester);
  if (s != _Screen.owner && !Get.isRegistered<SitterChatController>()) {
    // Posé par le menu du gardien / promeneur dans l'app (sitter_nav_wrapper).
    Get.put(SitterChatController(Get.find<ChatRepository>(),
        storage: Get.find<GetStorage>()));
  }
  final Widget screen = s == _Screen.owner
      ? const IndividualChatScreen(
          conversationId: _conv, contactName: 'Ana Lopez', contactImage: '')
      : const SitterIndividualChatScreen(
          conversationId: _conv, contactName: 'Ana Lopez', contactImage: '');
  await tester.pumpWidget(lotdApp(screen));
  await lotdSettle(tester, frames: 3);
  // Le correspondant de la conversation (comme la liste des conversations
  // du serveur le fournit : contactId + contactRole).
  if (s == _Screen.owner) {
    Get.find<ChatController>().conversations.assignAll(<ChatConversation>[
      ChatConversation(
        id: _conv,
        contactName: 'Ana Lopez',
        contactImage: '',
        lastMessage: '',
        lastMessageTime: DateTime.now(),
        isOnline: false,
        unreadCount: 0,
        contactId: peerId,
        contactRole: peerRole,
      ),
    ]);
  } else {
    Get.find<SitterChatController>().conversations.assignAll(<SitterChatConversation>[
      SitterChatConversation(
        id: _conv,
        contactName: 'Ana Lopez',
        contactImage: '',
        lastMessage: '',
        lastMessageTime: DateTime.now(),
        isOnline: false,
        unreadCount: 0,
        contactId: peerId,
        contactRole: peerRole,
      ),
    ]);
  }
  await tester.pump();
}

Finder _headerName() => find.descendant(
    of: find.byType(AppBar), matching: find.text('Ana Lopez'));

Finder _headerAvatar() => find.descendant(
    of: find.byType(AppBar), matching: find.byWidgetPredicate(
        (w) => w.runtimeType.toString() == 'ChatAvatar'));

final Finder _mapBtn = find.byKey(const ValueKey<String>('chat670_friend_friends'));

/// « Voir sur la carte » : dans l'en-tête. Chez un gardien ou un promeneur ami sans demande, « Partager ma position » y prend
/// déjà la place : le bouton est alors dans la feuille « ••• ».
Future<void> _seeOnMap(WidgetTester tester, _Screen s) async {
  if (s == _Screen.owner) return tester.tap(_mapBtn);
  expect(_mapBtn, findsNothing);
  await tester.tap(find.byKey(const ValueKey<String>('chat667_menu')));
  await lotdSettle(tester, frames: 4);
  await tester.ensureVisible(find.byKey(const ValueKey<String>('chat676_map')));
  await tester.tap(find.byKey(const ValueKey<String>('chat676_map')));
}

/// La fiche ouverte, selon le rôle de la personne.
Type _pageOf(String role) => switch (role) { 'walker' => WalkerDetailScreen, 'sitter' => ServiceProviderDetailScreen, _ => OwnerProfileViewScreen };

void main() {
  test('règle pure : ami accepté reconnu sous n\'importe lequel de ses rôles', () {
    final list = <Friendship>[
      Friendship.fromJson(_friendJson('w-ana', 'Ana',
          at: <double>[2.35, 48.85], personIds: <String>['w-ana', 'o-ana'])),
    ];
    expect(chatPeerFriend(list, 'w-ana')?.id, 'w-ana');
    expect(chatPeerFriend(list, 'O-ANA')?.id, 'w-ana'); // autre rôle, casse
    expect(chatPeerFriend(list, 's-bob'), isNull);
    expect(chatPeerFriend(list, ''), isNull);
    final pending = Friendship.fromJson(
        <String, dynamic>{..._friendJson('s-bob', 'Bob'), 'status': 'pending'});
    expect(chatPeerFriend(<Friendship>[pending], 's-bob'), isNull);
  });

  for (final s in _Screen.values) {
    final String role = s.name;
    group('discussion ($role)', () {
      setUp(() async {
        await lotdSetUp(role: role);
        _resetMapState();
        Get.put<LiveMapService>(LiveMapService());
      });
      tearDown(_resetMapState);

      testWidgets('bouton de l\'ami EN DIRECT → onglet PawMap, la carte le suit à sa position directe',
          (tester) async {
        navWrapperMounted.value = true;
        _serve(<Map<String, dynamic>>[
          _friendJson('w-ana', 'Ana', at: <double>[2.40, 48.84]),
        ]);
        await _pumpChat(tester, s, peerId: 'w-ana', peerRole: 'walker');
        Get.find<LiveMapService>().friendPositions['w-ana'] = _live('w-ana');
        await _seeOnMap(tester, s);
        await lotdSettle(tester, frames: 2);
        expect(requestedTab.value, kPawMapTabIndex);
        final f = pawMapPendingFriend.value;
        expect(f, isNotNull);
        expect(f!.userId, 'w-ana');
        expect(f.live, isTrue, reason: 'en direct → la carte le suit');
        expect(f.lat, 48.8606);
        expect(f.lng, 2.3376);
      });

      testWidgets('ami en direct sous un AUTRE de ses rôles → toujours suivi',
          (tester) async {
        navWrapperMounted.value = true;
        _serve(<Map<String, dynamic>>[
          _friendJson('w-ana', 'Ana',
              at: <double>[2.40, 48.84], personIds: <String>['w-ana', 'o-ana']),
        ]);
        // La conversation est avec son profil PROPRIÉTAIRE, elle diffuse en
        // tant que promeneuse.
        await _pumpChat(tester, s, peerId: 'o-ana', peerRole: 'owner');
        Get.find<LiveMapService>().friendPositions['w-ana'] = _live('w-ana');
        await _seeOnMap(tester, s);
        await lotdSettle(tester, frames: 2);
        expect(requestedTab.value, kPawMapTabIndex);
        expect(pawMapPendingFriend.value?.live, isTrue);
        expect(pawMapPendingFriend.value?.personIds, contains('o-ana'));
      });

      testWidgets('ami PAS en direct → centrée sur sa position de profil floutée, pas de suivi',
          (tester) async {
        navWrapperMounted.value = true;
        _serve(<Map<String, dynamic>>[
          _friendJson('w-ana', 'Ana', at: <double>[2.40, 48.84]),
        ]);
        await _pumpChat(tester, s, peerId: 'w-ana', peerRole: 'walker');
        await _seeOnMap(tester, s);
        await lotdSettle(tester, frames: 2);
        expect(requestedTab.value, kPawMapTabIndex);
        final f = pawMapPendingFriend.value!;
        expect(f.live, isFalse);
        expect(f.lat, 48.84);
        expect(f.lng, 2.40);
        expect(f.approxKm, 1, reason: 'position de profil = floutée (~1 km)');
      });

      testWidgets('ami « Masqué » hors direct → pastille, aucune demande à la carte',
          (tester) async {
        navWrapperMounted.value = true;
        _serve(<Map<String, dynamic>>[
          _friendJson('w-ana', 'Ana', at: <double>[2.40, 48.84], vis: 'hidden'),
        ]);
        await _pumpChat(tester, s, peerId: 'w-ana', peerRole: 'walker');
        await _seeOnMap(tester, s);
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.text(_notOnMapFr), findsOneWidget);
        expect(requestedTab.value, -1);
        expect(pawMapPendingFriend.value, isNull);
        await tester.pump(const Duration(seconds: 3));
        await tester.pumpAndSettle();
      });

      for (final String peer in <String>['owner', 'sitter', 'walker']) {
        for (final bool friend in <bool>[true, false]) {
          testWidgets('$peer, ${friend ? 'ami' : 'pas ami'} : la photo, le nom, et la feuille ouvrent SA fiche', (tester) async {
            navWrapperMounted.value = true;
            _serve(<Map<String, dynamic>>[if (friend) _friendJson('p-ana', 'Ana', at: <double>[2.40, 48.84])]);
            await _pumpChat(tester, s, peerId: 'p-ana', peerRole: peer);
            if (friend) Get.find<LiveMapService>().friendPositions['p-ana'] = _live('p-ana');
            for (final Finder what in <Finder>[_headerAvatar(), _headerName()]) {
              await tester.tap(what);
              await lotdSettle(tester, frames: 4);
              expect(find.byType(_pageOf(peer)), findsOneWidget);
              Get.back<void>();
              HpsBanner670.clear(); // le faux serveur ne connaît pas cette fiche : son message passe sur l'en-tête
              await lotdSettle(tester, frames: 4);
            }
            expect(requestedTab.value, -1, reason: 'même un ami en direct : pas la carte');
            expect(pawMapPendingFriend.value, isNull);
            // « ••• » : la feuille garde tout, et sa photo suit la même règle.
            for (final Key k in const <Key>[ValueKey<String>('chat676_sheet_person'), ValueKey<String>('chat671_profile')]) {
              await tester.tap(find.byKey(const ValueKey<String>('chat667_menu')));
              await lotdSettle(tester, frames: 4);
              expect(find.text('Bloquer'), findsWidgets);
              expect(find.byKey(const ValueKey<String>('chat676_map')), friend ? findsOneWidget : findsNothing);
              await tester.ensureVisible(find.byKey(k));
              await tester.tap(find.byKey(k));
              await lotdSettle(tester, frames: 4);
              expect(find.byType(_pageOf(peer)), findsOneWidget, reason: '$k');
              expect(find.byKey(const ValueKey<String>('chat676_sheet_person')), findsNothing, reason: 'la feuille est fermée');
              Get.back<void>();
              HpsBanner670.clear(); // le faux serveur ne connaît pas cette fiche : son message passe sur l'en-tête
              await lotdSettle(tester, frames: 4);
            }
            expect(_mapBtn, friend && s == _Screen.owner ? findsOneWidget : findsNothing);
            await tester.pumpWidget(const SizedBox.shrink());
            await tester.pump(const Duration(seconds: 5));
          });
        }
      }
    });
  }

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    testWidgets('liste des messages ($role) : la photo ouvre la fiche, le reste de la ligne la conversation', (tester) async {
      await tester.runAsync(() => lotdSetUp(role: role));
      _resetMapState();
      await tester.runAsync(() async => Get.put<LiveMapService>(LiveMapService()));
      lotdPhone(tester);
      lotdResponder = (http.Request req) => req.url.path.endsWith('/conversations/list')
          ? <String, dynamic>{'conversations': <dynamic>[<String, dynamic>{'id': _conv, 'lastMessage': 'Coucou', 'otherParty': <String, dynamic>{'id': 'o-ana', 'name': 'Ana Lopez', 'role': 'owner'}}]}
          : const <String, dynamic>{};
      if (role != 'owner') Get.put<SitterChatController>(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
      await tester.pumpWidget(lotdApp(role == 'owner' ? const ChatScreen() : const SitterChatScreen()));
      await lotdSettle(tester, frames: 6);
      await tester.tap(find.byKey(const ValueKey<String>('conv_photo676_$_conv')));
      await lotdSettle(tester, frames: 4);
      expect(find.byType(OwnerProfileViewScreen), findsOneWidget);
      Get.back<void>();
      HpsBanner670.clear();
      await lotdSettle(tester, frames: 4);
      await tester.tap(find.text('Ana Lopez').first);
      await lotdSettle(tester, frames: 4);
      expect(find.byType(role == 'owner' ? IndividualChatScreen : SitterIndividualChatScreen), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 20));
    });
  }
}
