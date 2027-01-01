// 676 (point 36, lot N3) — la conversation « HoPetSit », côté app. Serveur simulé d'après `contrat_equipe.md`. Aucune date en dur.
// PREMIER essai : tout éteint (ou serveur plus ancien, ou réseau) → l'app ne montre RIEN de ce lot.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/localization/v565/equipe676_i18n.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/foreground_alert664.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/chat_shared/chat_avatar.dart';
import 'package:hopetsit/views/chat_shared/chat_list667.dart' show RoseBadge667;
import 'package:hopetsit/views/notifications/notifications_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/team_chat676/team_chat_screen676.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/views/team_chat676/team_row676.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'lotd_harness.dart';

const Map<String, String> _langs = <String, String>{'fr': 'FR', 'en': 'US', 'es': 'ES', 'de': 'DE', 'it': 'IT', 'pt': 'PT', 'ko': 'KR', 'ja': 'JP', 'pl': 'PL'};
const List<String> _roles = <String>['owner', 'sitter', 'walker'];

/// `on` | `off` | `404` | `net`.
String mode = 'on';
bool canWrite = true;
int unread = 1, conversations = 1;
bool hasMore = false;
List<Map<String, dynamic>> thread = <Map<String, dynamic>>[];
Map<String, dynamic> Function(Map<String, dynamic> body)? onPost;

Map<String, dynamic> msg(String id, String from, String text, {int min = 5}) =>
    <String, dynamic>{'id': id, 'from': from, 'text': text, 'createdAt': DateTime.now().toUtc().subtract(Duration(minutes: min)).toIso8601String()};

Map<String, dynamic> _answer(http.Request r) {
  final String p = r.url.path;
  if (p.endsWith('/team-chat') && r.method == 'GET') {
    if (mode == 'net') throw http.ClientException('hors ligne');
    if (mode == '404') return <String, dynamic>{'__status': 404, 'error': 'Not found'};
    if (mode == 'off') return <String, dynamic>{'enabled': false};
    final bool any = thread.isNotEmpty;
    final String? before = r.url.queryParameters['before'];
    return <String, dynamic>{
      'enabled': true, 'canWrite': canWrite, 'hasMessages': any, 'unread': unread, 'maxLength': 1000, 'hasMore': before == null && hasMore,
      'lastFrom': any ? thread.last['from'] : null, 'lastText': any ? thread.last['text'] : null, 'lastAt': any ? thread.last['createdAt'] : null,
      if (r.url.queryParameters['resume'] != '1') 'messages': before != null ? <dynamic>[msg('m0', 'team', 'Tout premier message', min: 60 * 24 * 3)] : thread,
    };
  }
  if (p.endsWith('/team-chat') && r.method == 'POST') return onPost?.call(lotdRequests.last.body!) ?? <String, dynamic>{'__status': 201, 'message': msg('s${lotdRequests.length}', 'user', '${lotdRequests.last.body!['text']}', min: 0), 'duplicate': false};
  if (p.endsWith('/team-chat/read')) return <String, dynamic>{'ok': true, 'unread': 0};
  if (p.endsWith('/conversations/list')) {
    return <String, dynamic>{'conversations': <dynamic>[
      for (int i = 0; i < conversations; i++)
        <String, dynamic>{'id': 'c$i', 'lastMessage': 'Coucou $i', 'unreadCount': 2, 'otherParty': <String, dynamic>{'id': 'p$i', 'name': 'Alex $i', 'role': 'owner'}},
    ]};
  }
  if (p.endsWith('/notifications/my') || p.endsWith('/notifications')) return <String, dynamic>{'notifications': <dynamic>[]};
  return <String, dynamic>{};
}

Future<void> boot(String role) async {
  await lotdSetUp(role: role);
  TeamChat676.reset();
  mode = 'on';
  canWrite = true;
  unread = 1;
  conversations = 1;
  hasMore = false;
  onPost = null;
  thread = <Map<String, dynamic>>[msg('m1', 'team', 'Ton virement est parti ce matin.')];
  lotdResponder = _answer;
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(const MethodChannel('com.llfbandit.record/messages'), (MethodCall c) async => null);
}

/// BOB branche le paquet à l'assemblage : d'ici là, l'essai le pose lui-même.
class _Texts extends StatelessWidget {
  const _Texts(this.child);
  final Widget child;
  @override
  Widget build(BuildContext context) {
    Get.appendTranslations(<String, Map<String, String>>{for (final MapEntry<String, String> e in _langs.entries) '${e.key}_${e.value}': equipe676I18n[e.key]!});
    return child;
  }
}

Future<void> run(WidgetTester t, [int n = 8]) async {
  for (int i = 0; i < n; i++) {
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 12)));
    await t.pump(const Duration(milliseconds: 100));
  }
}

Future<void> show(WidgetTester t, Widget home, {Size size = const Size(375, 812), String lang = 'fr', double zoom = 1, Brightness b = Brightness.light}) async {
  t.view.physicalSize = size;
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
  await t.pumpWidget(lotdApp(
    _Texts(Builder(builder: (BuildContext c) => MediaQuery(data: MediaQuery.of(c).copyWith(textScaler: TextScaler.linear(zoom)), child: home))),
    locale: Locale(lang, _langs[lang]), brightness: b));
  await run(t);
}

Widget list(String role) {
  if (role == 'owner') return const ChatScreen();
  if (!Get.isRegistered<SitterChatController>()) Get.put<SitterChatController>(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
  return const SitterChatScreen();
}

Future<void> end(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 30));
}

final Finder row = find.byKey(const ValueKey<String>('team676_row'));
final Finder start = find.byKey(const ValueKey<String>('team676_start'));
final Finder field = find.byKey(const ValueKey<String>('team676_input'));
Iterable<LotdRequest> posts() => lotdRequests.where((LotdRequest r) => r.method == 'POST' && r.path.endsWith('/team-chat'));
int reads() => lotdRequests.where((LotdRequest r) => r.path.endsWith('/team-chat/read')).length;
NotificationsController bell() => Get.put<NotificationsController>(NotificationsController());
Future<void> openScreen(WidgetTester t, {String role = 'owner'}) async {
  await show(t, const Scaffold(body: SizedBox.shrink()));
  expect(await t.runAsync(openTeamChat676), isTrue);
  await run(t);
  expect(find.byType(TeamChatScreen676), findsOneWidget);
}

void main() {
  setUpAll(() async {
    for (final String l in _langs.keys) {
      await initializeDateFormatting(l);
    }
  });
  tearDown(() async {
    TeamChat676.reset();
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('1er essai : rien de ce lot', () {
    for (final String role in _roles) {
      for (final String off in <String>['off', '404', 'net']) {
        testWidgets('$role, $off : liste, pastille, notification comme aujourd\'hui', (WidgetTester t) async {
          for (final int n in <int>[0, 2]) {
            await t.runAsync(() => boot(role));
            mode = off;
            conversations = n;
            await show(t, list(role));
            expect(row, findsNothing);
            expect(start, findsNothing);
            expect(find.byType(TeamLogo676), findsNothing);
            expect(find.textContaining('HoPetSit'), findsNothing);
            if (n > 0) expect(t.widget<ListView>(find.byType(ListView).first).childrenDelegate.estimatedChildCount, 2 * (n + 2) - 1, reason: 'filtres, carte, et les conversations : rien de plus');
            await t.runAsync(() async {
              final NotificationsController nc = bell();
              await nc.syncChatBadgeFromServer();
              expect(nc.unreadChat.value, 2 * n);
            });
            // La notification du fil mène à la cloche.
            navWrapperMounted.value = true;
            await t.runAsync(() => DeepLinkService.instance.openRoute(DeepLinkService.routeForNotification('admin_private_2712', <String, dynamic>{'teamChat': '1'})));
            await run(t);
            expect(find.byType(TeamChatScreen676), findsNothing);
            expect(find.byType(NotificationsScreen), findsOneWidget);
            navWrapperMounted.value = false;
            expect(reads(), 0);
            await end(t);
          }
        });
      }
    }
    test('un serveur plus ancien n\'est pas redemandé à chaque lecture ; une panne de réseau, si', () async {
      await boot('owner');
      int asked() => lotdRequests.where((LotdRequest r) => r.path.endsWith('/team-chat')).length;
      mode = '404';
      await TeamChat676.resume();
      await TeamChat676.resume();
      expect(asked(), 1);
      TeamChat676.reset();
      lotdRequests.clear();
      mode = 'net';
      await TeamChat676.resume();
      mode = 'on';
      expect(await TeamChat676.resume(), 1);
      expect(TeamChat676.pinned, isTrue);
    });
  });

  group('liste des messages', () {
    for (final String role in _roles) {
      testWidgets('$role : ligne épinglée au-dessus des conversations, sans effacer ni fiche ; elle ouvre le fil', (WidgetTester t) async {
        await t.runAsync(() => boot(role));
        conversations = 2;
        await show(t, list(role));
        expect(row, findsOneWidget);
        expect(start, findsNothing);
        expect(t.getTopLeft(row).dy, lessThan(t.getTopLeft(find.text('Alex 0')).dy));
        expect(find.descendant(of: row, matching: find.text('Ton virement est parti ce matin.')), findsOneWidget);
        expect(find.descendant(of: row, matching: find.byType(RoseBadge667)), findsOneWidget);
        expect(find.descendant(of: row, matching: find.byType(ChatAvatar)), findsNothing, reason: 'logo, pas un portrait');
        expect(find.ancestor(of: row, matching: find.byType(Dismissible)), findsNothing);
        await t.tap(row);
        await run(t, 12);
        expect(find.byType(TeamChatScreen676), findsOneWidget);
        expect(reads(), greaterThan(0));
        expect(TeamChat676.unread.value, 0);
        await end(t);
      });
      testWidgets('$role : pas de message : « Écrire à HoPetSit » en bas, ou rien ; liste vide comprise', (WidgetTester t) async {
        for (final (bool, int) v in const <(bool, int)>[(true, 2), (true, 0), (false, 2), (false, 0)]) {
          await t.runAsync(() => boot(role));
          thread = <Map<String, dynamic>>[];
          unread = 0;
          canWrite = v.$1;
          conversations = v.$2;
          await show(t, list(role));
          expect(row, findsNothing);
          expect(start, v.$1 ? findsOneWidget : findsNothing, reason: '$v');
          if (v.$1 && v.$2 > 0) expect(t.getTopLeft(start).dy, greaterThan(t.getTopLeft(find.text('Alex 1')).dy));
          await end(t);
        }
      });
    }
    testWidgets('liste vide : la ligne est là, avec l\'invitation à démarrer', (WidgetTester t) async {
      await t.runAsync(() => boot('owner'));
      conversations = 0;
      await show(t, list('owner'), size: const Size(320, 640));
      expect(row, findsOneWidget);
      expect(t.takeException(), isNull);
      await end(t);
    });
  });

  group('le fil', () {
    for (final String role in _roles) {
      testWidgets('$role : prudence, messages, champ ; rien d\'une conversation entre membres', (WidgetTester t) async {
        await t.runAsync(() => boot(role));
        thread = <Map<String, dynamic>>[msg('m1', 'team', 'Bonjour <b>toi</b> https://hopetsit.com'), msg('m2', 'user', 'Merci !', min: 1)];
        await openScreen(t);
        expect(find.text(equipe676I18n['fr']!['team676_safe']!), findsOneWidget);
        expect(find.text('Bonjour <b>toi</b> https://hopetsit.com'), findsOneWidget, reason: 'du texte, jamais du HTML');
        expect(t.getCenter(find.text('Merci\u00a0!')).dx, greaterThan(t.getCenter(find.textContaining('Bonjour')).dx));
        expect(find.byKey(const ValueKey<String>('team676_soon')), findsOneWidget);
        expect(field, findsOneWidget);
        for (final IconData i in const <IconData>[Icons.mic_rounded, Icons.add_rounded, Icons.photo_camera_outlined, Icons.more_horiz_rounded, Icons.block_rounded, Icons.phone_rounded, Icons.delete_outline_rounded, Icons.reply_rounded]) {
          expect(find.byIcon(i), findsNothing, reason: '$i');
        }
        expect(find.byType(ChatAvatar), findsNothing);
        await end(t);
      });
    }
    testWidgets('l\'équipe a écrit la dernière : pas de « dès que possible » ; sans droit d\'écrire : pas de champ, la prudence reste', (WidgetTester t) async {
      await t.runAsync(() => boot('owner'));
      canWrite = false;
      await openScreen(t);
      expect(find.byKey(const ValueKey<String>('team676_soon')), findsNothing);
      expect(field, findsNothing);
      expect(find.byKey(const ValueKey<String>('team676_safe')), findsOneWidget);
      await end(t);
    });
    test('page d\'avant : avant les autres, sans double', () async {
      await boot('owner');
      hasMore = true;
      expect(await TeamChat676.load(), isTrue);
      await TeamChat676.older();
      expect(TeamChat676.messages.map((TeamMessage676 m) => m.id), <String>['m0', 'm1']);
      expect(lotdRequests.last.query['before'], 'm1');
      await TeamChat676.older();
      expect(TeamChat676.messages, hasLength(2));
    });
  });

  group('écrire', () {
    testWidgets('part une fois, avec sa clé ; « dès que possible » s\'affiche', (WidgetTester t) async {
      await t.runAsync(() => boot('sitter'));
      await openScreen(t);
      await t.enterText(field, '  Merci !  ');
      await t.tap(find.byKey(const ValueKey<String>('team676_send')));
      await t.tap(find.byKey(const ValueKey<String>('team676_send')));
      await run(t);
      expect(posts(), hasLength(1));
      expect(posts().single.body!['text'], 'Merci !');
      expect('${posts().single.body!['key']}', matches(RegExp(r'^[A-Za-z0-9_-]{8,80}$')));
      expect(posts().single.body!.keys.toSet(), <String>{'text', 'key'}, reason: 'rien qui dise qui écrit');
      expect(find.text('Merci\u00a0!'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('team676_soon')), findsOneWidget);
      expect(t.widget<TextField>(field).controller!.text, isEmpty);
      await end(t);
    });
    testWidgets('pas parti : la bulle le dit, l\'appui renvoie la MÊME clé ; réponse « déjà reçu » : un seul message', (WidgetTester t) async {
      await t.runAsync(() => boot('owner'));
      onPost = (_) => <String, dynamic>{'__status': 500, 'error': 'x'};
      await openScreen(t);
      await t.enterText(field, 'Bonjour');
      await t.tap(find.byKey(const ValueKey<String>('team676_send')));
      await run(t);
      expect(find.text(equipe676I18n['fr']!['team676_error']!), findsOneWidget);
      final String key = '${posts().single.body!['key']}';
      onPost = (Map<String, dynamic> b) => <String, dynamic>{'__status': 200, 'message': msg('m9', 'user', '${b['text']}', min: 0), 'duplicate': true};
      await t.tap(find.byKey(ValueKey<String>('team676_retry_$key')));
      await run(t);
      expect(posts().map((LotdRequest r) => r.body!['key']), <String>[key, key]);
      expect(find.text('Bonjour'), findsOneWidget);
      expect(find.text(equipe676I18n['fr']!['team676_error']!), findsNothing);
      await end(t);
    });
    for (final (String code, int status, String why) in const <(String, int, String)>[('TEAM_CHAT_LIMIT', 429, 'team676_limit'), ('TEAM_CHAT_TOO_LONG', 400, 'team676_too_long')]) {
      testWidgets('$code : la raison, et le texte revient dans le champ', (WidgetTester t) async {
        await t.runAsync(() => boot('walker'));
        onPost = (_) => <String, dynamic>{'__status': status, 'error': 'x', 'code': code, 'retryAfter': 60};
        await openScreen(t);
        await t.enterText(field, 'Encore moi');
        await t.tap(find.byKey(const ValueKey<String>('team676_send')));
        await run(t);
        expect(find.text(equipe676I18n['fr']![why]!), findsOneWidget);
        expect(t.widget<TextField>(field).controller!.text, 'Encore moi');
        expect(TeamChat676.messages, hasLength(1));
        await end(t);
      });
    }
    testWidgets('trop long : dit avant d\'envoyer, rien ne part', (WidgetTester t) async {
      await t.runAsync(() => boot('owner'));
      await openScreen(t);
      await t.enterText(field, 'a' * 1001);
      await t.tap(find.byKey(const ValueKey<String>('team676_send')));
      await run(t);
      expect(posts(), isEmpty);
      expect(find.text(equipe676I18n['fr']!['team676_too_long']!), findsOneWidget);
      await end(t);
    });
    testWidgets('TEAM_CHAT_CANNOT_WRITE : le champ disparaît ; TEAM_CHAT_OFF : le fil se ferme, la ligne aussi', (WidgetTester t) async {
      await t.runAsync(() => boot('owner'));
      onPost = (_) => <String, dynamic>{'__status': 403, 'error': 'x', 'code': 'TEAM_CHAT_CANNOT_WRITE'};
      await openScreen(t);
      await t.enterText(field, 'Hello');
      await t.tap(find.byKey(const ValueKey<String>('team676_send')));
      await run(t);
      expect(field, findsNothing);
      await end(t);
      await t.runAsync(() => boot('owner'));
      onPost = (_) => <String, dynamic>{'__status': 403, 'error': 'x', 'code': 'TEAM_CHAT_OFF'};
      await openScreen(t);
      await t.enterText(field, 'Hello');
      await t.tap(find.byKey(const ValueKey<String>('team676_send')));
      await run(t, 14);
      expect(find.byType(TeamChatScreen676), findsNothing);
      expect(TeamChat676.pinned || TeamChat676.invite, isFalse);
      await end(t);
    });
    test('TEAM_CHAT_KEY : une autre clé, une seule fois ; TEAM_CHAT_EMPTY : rien à montrer', () async {
      await boot('owner');
      await TeamChat676.load();
      onPost = (_) => <String, dynamic>{'__status': 400, 'error': 'x', 'code': 'TEAM_CHAT_KEY'};
      expect(await TeamChat676.send('Salut'), TeamSend676.failed);
      expect(posts().map((LotdRequest r) => r.body!['key']).toSet(), hasLength(2));
      expect(posts(), hasLength(2));
      onPost = (_) => <String, dynamic>{'__status': 400, 'error': 'x', 'code': 'TEAM_CHAT_EMPTY'};
      await TeamChat676.send('?');
      expect(TeamChat676.messages.where((TeamMessage676 m) => m.text == '?'), isEmpty);
    });
  });

  group('direct et pastille', () {
    test('pastille = conversations + ce fil ; message reçu, lu ailleurs', () async {
      await boot('owner');
      final NotificationsController nc = bell();
      await nc.syncChatBadgeFromServer();
      expect(nc.unreadChat.value, 3);
      TeamChat676.onTeamMessage(<String, dynamic>{'message': msg('m2', 'team', 'Encore nous', min: 0), 'unread': 2, 'canWrite': true});
      expect(nc.unreadChat.value, 4);
      expect(TeamChat676.lastText.value, 'Encore nous');
      TeamChat676.onTeamRead(<String, dynamic>{'at': DateTime.now().toIso8601String()});
      expect(nc.unreadChat.value, 2);
      expect(reads(), 0, reason: 'fil fermé : rien n\'est marqué lu');
    });
    testWidgets('fil à l\'écran : le message s\'ajoute une fois, et il est lu ; app en arrière-plan : pas lu', (WidgetTester t) async {
      await t.runAsync(() => boot('owner'));
      await openScreen(t);
      final int before = reads();
      final Map<String, dynamic> ev = <String, dynamic>{'message': msg('m2', 'team', 'Une question ?', min: 0), 'unread': 1, 'canWrite': true};
      TeamChat676.onTeamMessage(ev);
      TeamChat676.onTeamMessage(ev);
      await run(t);
      expect(find.textContaining('Une question'), findsOneWidget);
      expect(reads(), before + 1);
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      TeamChat676.onTeamMessage(<String, dynamic>{'message': msg('m3', 'team', 'Tu es là', min: 0), 'unread': 1, 'canWrite': true});
      await run(t, 2);
      expect(reads(), before + 1);
      expect(TeamChat676.unread.value, 1);
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await run(t);
      expect(reads(), before + 2, reason: 'de retour : lu');
      await end(t);
    });
    test('mon message revenu par la prise avant la réponse : une seule bulle', () async {
      await boot('owner');
      await TeamChat676.load();
      final Map<String, dynamic> mine = msg('m7', 'user', 'Coucou', min: 0);
      onPost = (_) {
        TeamChat676.onTeamMessage(<String, dynamic>{'message': mine, 'unread': 0, 'canWrite': true});
        return <String, dynamic>{'__status': 201, 'message': mine, 'duplicate': false};
      };
      expect(await TeamChat676.send('Coucou'), TeamSend676.sent);
      expect(TeamChat676.messages.map((TeamMessage676 m) => m.id), <String>['m1', 'm7']);
    });
    test('autre compte sur le même téléphone : rien de l\'ancien, même si sa réponse arrive après', () async {
      await boot('owner');
      await TeamChat676.load();
      final Future<bool> late = TeamChat676.load();
      await Get.find<GetStorage>().write(StorageKeys.userProfile, <String, dynamic>{'id': 'autre'});
      expect(await late, isFalse);
      mode = 'off';
      await TeamChat676.resume();
      expect(TeamChat676.messages, isEmpty);
      expect(TeamChat676.pinned, isFalse);
      expect(TeamChat676.lastText.value, isEmpty);
    });
  });

  group('notification', () {
    test('avec `teamChat` : le fil ; sans (anciens messages privés) : la cloche', () {
      for (final String role in _roles) {
        expect(DeepLinkService.routeForNotification('admin_private_2712', <String, dynamic>{'text': 'x', 'teamChat': '1'}, role: role), '/team-chat');
        expect(DeepLinkService.resolvePushRoute('admin_private_2712', <String, dynamic>{'teamChat': '1', 'route': '/notifications'}, role: role), '/team-chat');
        expect(DeepLinkService.routeForNotification('admin_private_2712', <String, dynamic>{'text': 'x'}, role: role), '/notifications?private=1');
      }
    });
    testWidgets('elle ouvre le fil sans changer de profil, et jamais deux fois', (WidgetTester t) async {
      await t.runAsync(() => boot('sitter'));
      navWrapperMounted.value = true;
      addTearDown(() => navWrapperMounted.value = false);
      await show(t, const Scaffold(body: SizedBox.shrink()));
      for (int i = 0; i < 2; i++) {
        await t.runAsync(() => DeepLinkService.instance.openRoute('/team-chat', recipientRole: 'owner'));
        await run(t);
        expect(find.byType(TeamChatScreen676, skipOffstage: false), findsOneWidget);
      }
      expect(Get.find<GetStorage>().read<String>(StorageKeys.userRole), 'sitter');
      expect(lotdRequests.where((LotdRequest r) => r.path.contains('switch-role')), isEmpty);
      await end(t);
    });
    testWidgets('bannière : muette fil à l\'écran (et lu) ; fil fermé, ou ancien message privé : comme aujourd\'hui', (WidgetTester t) async {
      await t.runAsync(() => boot('owner'));
      AlertOutcome664 alert(String id, {bool team = true}) => ForegroundAlert664.show(
          payload: <String, dynamic>{'type': 'admin_private_2712', 'notificationId': id, if (team) 'teamChat': '1', 'sound': 'silent'}, title: 'HoPetSit', body: 'Bonjour', sound: 'silent');
      await show(t, const Scaffold(body: SizedBox.shrink()));
      expect(alert('a'), isNot(AlertOutcome664.muted), reason: 'fil pas à l\'écran');
      await t.runAsync(openTeamChat676);
      await run(t);
      final int before = reads();
      expect(alert('b'), AlertOutcome664.muted);
      expect(alert('b'), AlertOutcome664.muted);
      await run(t, 10);
      expect(reads(), before + 1, reason: 'lu, une fois');
      expect(alert('c', team: false), isNot(AlertOutcome664.muted), reason: 'ancien message privé, même fil ouvert');
      await end(t);
    });
  });

  group('tailles', () {
    for (final String lang in _langs.keys) {
      testWidgets('$lang : 320 et 375 px, texte ×1 et ×1,5, clair et sombre', (WidgetTester t) async {
        final Map<String, String> w = equipe676I18n[lang]!;
        for (final double width in <double>[320, 375]) {
          for (final double zoom in <double>[1, 1.5]) {
            for (final Brightness b in Brightness.values) {
              final String why = '$lang $width ×$zoom ${b.name}';
              await t.runAsync(() => boot('owner'));
              thread = <Map<String, dynamic>>[msg('m1', 'team', w['team676_safe']!), msg('m2', 'user', w['team676_limit']!, min: 1)];
              await show(t, const TeamChatScreen676(), size: Size(width, 640), lang: lang, zoom: zoom, b: b);
              await t.runAsync(TeamChat676.load);
              await run(t, 3);
              expect(t.takeException(), isNull, reason: why);
              expect(field, findsOneWidget, reason: why);
              expect(t.getSize(find.byKey(const ValueKey<String>('team676_send'))).shortestSide, greaterThanOrEqualTo(48));
              expect(find.textContaining('team676_'), findsNothing, reason: why);
              for (final bool any in <bool>[true, false]) {
                await t.runAsync(() => boot('owner'));
                if (!any) thread = <Map<String, dynamic>>[];
                await show(t, list('owner'), size: Size(width, 640), lang: lang, zoom: zoom, b: b);
                expect(t.takeException(), isNull, reason: 'liste $why');
                expect(any ? row : start, findsOneWidget, reason: why);
                if (any && zoom == 1) {
                  final RenderParagraph name = t.renderObject(find.descendant(of: find.descendant(of: row, matching: find.text('HoPetSit')), matching: find.byType(RichText)));
                  expect(name.didExceedMaxLines, isFalse, reason: 'le nom en entier $why');
                }
                await t.pumpWidget(const SizedBox.shrink());
              }
            }
          }
        }
        await end(t);
      });
    }
  });

  test('textes : 9 langues, les 9 clés du contrat, aucune vide', () {
    expect(equipe676I18n.keys.toSet(), _langs.keys.toSet());
    for (final Map<String, String> m in equipe676I18n.values) {
      expect(m.keys.toSet(), <String>{for (final String k in <String>['name', 'sub', 'safe', 'soon', 'start', 'hint', 'limit', 'too_long', 'error']) 'team676_$k'});
      expect(m.values.every((String v) => v.trim().isNotEmpty), isTrue);
    }
  });
}
