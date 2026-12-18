// 668 (lot B, 18/12/2026) — chat : photo refusée par le serveur (coordonnées
// visibles) et rappel « les mêmes photos à tout le monde ». Vrais contrôleurs
// et vraies fenêtres, serveur fictif (aucun réseau).
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/chat668_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/chat_shared/chat_refusal668.dart';
import 'package:hopetsit/views/chat_shared/photo_spam668.dart';

import 'lotd_harness.dart';

const String _refused = 'Photo non envoyée : on y voit un téléphone, un e-mail ou un réseau social. Cache-le et renvoie la photo.';
const String _blocked = 'Compte bloqué : partager un téléphone, un e-mail ou un réseau social dans une photo est interdit sur HoPetSit.';

/// Réponses du serveur aux envois, dans l'ordre (la dernière se répète).
List<(int, Map<String, dynamic>)> _answers = <(int, Map<String, dynamic>)>[];
int _uploads = 0;

(int, Map<String, dynamic>) _ok() => (
      201,
      <String, dynamic>{
        'message': <String, dynamic>{
          'id': 'srv-$_uploads', 'senderId': 'u-test', 'senderRole': 'sitter', 'body': '', 'type': 'text',
          'createdAt': '2026-12-18T10:00:00.000Z',
          'attachments': <Map<String, dynamic>>[<String, dynamic>{'url': 'https://x.test/a.jpg', 'resourceType': 'image'}],
        },
      },
    );

http.Client _server() => MockClient((http.Request r) async {
      final (int, Map<String, dynamic>) a = _answers.isEmpty ? _ok() : _answers[_uploads.clamp(0, _answers.length - 1)];
      _uploads++;
      return http.Response.bytes(
        utf8.encode(jsonEncode(a.$2)),
        a.$1,
        headers: <String, String>{'content-type': 'application/json; charset=utf-8'}, // comme Express
      );
    });

class _FakeAuth extends GetxController implements AuthController {
  int logouts = 0;
  @override
  Future<void> logout() async {
    logouts++;
    // Un appel en vol répond « banni » pendant la sortie (cas réel).
    ApiClient.onAccountBlocked664?.call('banned');
  }

  @override
  dynamic noSuchMethod(Invocation i) => null;
}

late Directory _dir;

List<File> _photos(int n) => <File>[
      for (int i = 0; i < n; i++) File('${_dir.path}/p$i.jpg')..writeAsBytesSync(<int>[1, 2, 3]),
    ];

/// Laisse passer les vrais fichiers et les images de l'écran.
Future<void> _run(WidgetTester t, {int turns = 12}) async {
  for (int i = 0; i < turns; i++) {
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 15)));
    await t.pump(const Duration(milliseconds: 100));
  }
}

SitterChatConversation _conv(String owner, {bool mine = true, String role = 'owner'}) => SitterChatConversation(
      id: 'c-$owner', contactName: owner, contactImage: '', lastMessage: 'avant', lastMessageTime: DateTime(2026, 12, 18),
      isOnline: false, unreadCount: 0, contactId: owner, contactRole: role, lastMessageMine: mine,
    );

Future<SitterChatController> _sitter(WidgetTester t, {String role = 'sitter', double width = 375, Brightness b = Brightness.light}) async {
  t.view.physicalSize = Size(width, 800);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
  await t.runAsync(() => lotdSetUp(role: role));
  final SitterChatController c = SitterChatController(Get.find<ChatRepository>());
  Get.put<SitterChatController>(c);
  await t.pumpWidget(lotdApp(const Scaffold(body: SizedBox()), brightness: b));
  await _run(t, turns: 3);
  c.conversations.assignAll(<SitterChatConversation>[for (final String o in <String>['o1', 'o2', 'o3', 'o4']) _conv(o)]);
  c.isMessagesLoading.value = false;
  return c;
}

Future<void> _open(SitterChatController c, String owner) async {
  c.currentChatMessages.clear();
  c.currentChatId.value = 'c-$owner';
}

/// Lance l'envoi sans l'attendre (une fenêtre peut s'ouvrir au milieu).
Future<void> _send(WidgetTester t, dynamic c, int photos) async {
  await t.runAsync(() async {
    unawaited(http.runWithClient(() => c.sendMediaFiles(_photos(photos)) as Future<void>, _server));
  });
  await _run(t);
}

Finder get _warning => find.text(chat668I18n['fr']!['chat668_spam_b']!);

void main() {
  setUpAll(() => _dir = Directory.systemTemp.createTempSync('chat668'));
  tearDownAll(() => _dir.deleteSync(recursive: true));
  setUp(() {
    _answers = <(int, Map<String, dynamic>)>[];
    _uploads = 0;
    PhotoSpam668.now = DateTime.now;
  });
  tearDown(() async {
    ApiClient.onAccountBlocked664 = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  test('lecture du refus : statut ET code', () {
    ApiException e(int s, String c) => ApiException('x', statusCode: s, details: <String, dynamic>{'code': c});
    expect(chatRefusalOf668(e(422, 'CONTACT_IN_IMAGE')), ChatRefusal668.photoRefused);
    expect(chatRefusalOf668(e(403, 'ACCOUNT_BLOCKED_CONTACT_IMAGE')), ChatRefusal668.accountBlocked);
    expect(chatRefusalOf668(e(422, 'CONTENT_REJECTED')), isNull);
    expect(chatRefusalOf668(e(403, 'FEATURE_DISABLED')), isNull);
    expect(chatRefusalOf668(Exception('réseau')), isNull);
  });

  test('9 langues, mêmes clés, aucun texte vide', () {
    expect(chat668I18n.keys.toSet(), <String>{'fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'});
    for (final Map<String, String> m in chat668I18n.values) {
      expect(m.keys.toSet(), chat668I18n['fr']!.keys.toSet());
      expect(m.values.every((String v) => v.trim().isNotEmpty), isTrue);
    }
  });

  for (final String role in <String>['sitter', 'walker', 'owner']) {
    testWidgets('$role : 422 → texte du serveur, aucune bulle, aucun renvoi', (t) async {
      final SitterChatController s = await _sitter(t, role: role);
      _answers = <(int, Map<String, dynamic>)>[(422, <String, dynamic>{'error': _refused, 'code': 'CONTACT_IN_IMAGE'})];
      if (role == 'owner') {
        final ChatController c = ChatController(Get.find<ChatRepository>());
        Get.put<ChatController>(c);
        await _run(t, turns: 3);
        c.currentChatId.value = 'c-x';
        await _send(t, c, 1);
        expect(c.currentChatMessages, isEmpty);
      } else {
        await _open(s, 'o1');
        await _send(t, s, 1);
        expect(s.currentChatMessages, isEmpty);
        expect(s.conversations.first.lastMessage, 'avant', reason: 'la liste ne dit pas « Photo »');
        expect(PhotoSpam668.sent(), isEmpty, reason: 'une photo refusée ne compte pas');
      }
      expect(find.text(_refused), findsOneWidget);
      expect(t.takeException(), isNull);
      await t.tap(find.text('common_ok'.tr));
      await _run(t);
      expect(find.text(_refused), findsNothing);
      expect(_uploads, 1);
    });
  }

  testWidgets('2 photos, la 1re refusée : la 2e part quand même', (t) async {
    final SitterChatController c = await _sitter(t);
    _answers = <(int, Map<String, dynamic>)>[(422, <String, dynamic>{'error': _refused, 'code': 'CONTACT_IN_IMAGE'}), _ok()];
    await _open(c, 'o1');
    await _send(t, c, 2);
    await t.tap(find.text('common_ok'.tr));
    await _run(t);
    expect(_uploads, 2);
    expect(c.currentChatMessages.length, 1);
    expect(c.currentChatMessages.single.isPending, isFalse);
  });

  testWidgets('403 : envoi arrêté, déconnexion, texte du serveur une seule fois', (t) async {
    final SitterChatController c = await _sitter(t);
    await Get.delete<AuthController>(force: true);
    final _FakeAuth auth = _FakeAuth();
    Get.put<AuthController>(auth);
    int general = 0;
    void hook(String _) => general++;
    ApiClient.onAccountBlocked664 = hook;
    _answers = <(int, Map<String, dynamic>)>[(403, <String, dynamic>{'error': _blocked, 'code': 'ACCOUNT_BLOCKED_CONTACT_IMAGE'})];
    await _open(c, 'o1');
    await _send(t, c, 3);
    await _run(t, turns: 45); // la fenêtre attend l’écran de connexion (0,5 s réelle)
    expect(_uploads, 1, reason: 'les 2 autres photos ne partent pas');
    expect(c.currentChatMessages, isEmpty);
    expect(auth.logouts, 1);
    expect(find.text(_blocked), findsOneWidget);
    expect(general, 0, reason: 'pas de 2e fenêtre « compte suspendu »');
    await t.tap(find.text('common_ok'.tr));
    await _run(t);
    expect(ApiClient.onAccountBlocked664, same(hook), reason: 'remis en place');
  });

  testWidgets('une autre erreur garde « réessayer »', (t) async {
    final SitterChatController c = await _sitter(t);
    _answers = <(int, Map<String, dynamic>)>[(500, <String, dynamic>{'error': 'panne'})];
    await _open(c, 'o1');
    await _send(t, c, 1);
    expect(c.currentChatMessages.single.isFailed, isTrue);
    await t.pump(const Duration(seconds: 10));
  });

  testWidgets('rappel au 3e propriétaire, AVANT l’envoi ; Annuler, puis plus rien du jour', (t) async {
    final SitterChatController c = await _sitter(t);
    for (final String o in <String>['o1', 'o2']) {
      await _open(c, o);
      await _send(t, c, 3);
      expect(_warning, findsNothing);
    }
    expect(PhotoSpam668.sent(), <String, int>{'o1': 3, 'o2': 3});
    await _open(c, 'o3');
    await _send(t, c, 3);
    expect(_warning, findsOneWidget);
    expect(_uploads, 6, reason: 'rien n’est parti');
    expect(c.currentChatMessages, isEmpty);
    await t.tap(find.text('Annuler'));
    await _run(t);
    expect(_uploads, 6);
    // Même jour : plus de rappel. Le lendemain : de nouveau.
    await _send(t, c, 3);
    expect(_warning, findsNothing);
    expect(_uploads, 9);
    PhotoSpam668.now = () => DateTime.now().add(const Duration(days: 1));
    await _open(c, 'o4');
    await _send(t, c, 3);
    expect(_warning, findsOneWidget);
    await t.tap(find.text('Envoyer quand même'));
    await _run(t);
    expect(_uploads, 12);
  });

  Future<void> seed(WidgetTester t) => t.runAsync(() async {
        for (final String o in <String>['o1', 'o2']) {
          for (int i = 0; i < 3; i++) {
            await PhotoSpam668.recordSent(o);
          }
        }
      });

  testWidgets('photos une par une : rappel à la 3e', (t) async {
    final SitterChatController c = await _sitter(t);
    await seed(t);
    await _open(c, 'o3');
    await _send(t, c, 1);
    await _send(t, c, 1);
    expect(_warning, findsNothing);
    await _send(t, c, 1);
    expect(_warning, findsOneWidget);
  });

  testWidgets('pas de rappel : il a répondu, un autre a répondu, réservation payée', (t) async {
    final SitterChatController c = await _sitter(t);
    await seed(t);
    // Celui-ci a écrit.
    await _open(c, 'o3');
    c.currentChatMessages.add(c.mapServerMessage(<String, dynamic>{
      'id': 'm1', 'senderId': 'o3', 'senderRole': 'owner', 'body': 'Bonjour', 'createdAt': '2026-12-18T09:00:00.000Z',
    }));
    await _send(t, c, 3);
    expect(_warning, findsNothing);
    // Un des deux autres a répondu (dernier message de la liste).
    c.conversations[0] = _conv('o1', mine: false);
    await _open(c, 'o4');
    await _send(t, c, 3);
    expect(_warning, findsNothing);
    // Réservation payée avec ce propriétaire.
    c.conversations[0] = _conv('o1');
    await t.runAsync(() => PhotoSpam668.forget('o4'));
    final SitterBookingsController b = Get.put(SitterBookingsController());
    await _run(t, turns: 3);
    b.bookings.assignAll(<BookingModel>[
      BookingModel.fromJson(<String, dynamic>{
        'id': 'b1', 'status': 'paid', 'paymentStatus': 'paid', 'owner': <String, dynamic>{'id': 'o4', 'name': 'o4'},
      }),
    ]);
    await _send(t, c, 3);
    expect(_warning, findsNothing);
  });

  testWidgets('jamais pour un propriétaire ; compteur séparé par compte', (t) async {
    await _sitter(t);
    await seed(t);
    await t.runAsync(() => GetStorage().write(StorageKeys.userProfile, <String, dynamic>{'id': 'autre', 'email': 'autre@example.test'}));
    expect(PhotoSpam668.sent(), isEmpty);
    await t.runAsync(() => GetStorage().write(StorageKeys.userProfile, <String, dynamic>{'id': 'u-test', 'email': 'camille@example.test'}));
    expect(PhotoSpam668.sent().length, 2);
    await t.runAsync(() => GetStorage().write(StorageKeys.userRole, 'owner'));
    final ChatController o = ChatController(Get.find<ChatRepository>());
    Get.put<ChatController>(o);
    await _run(t, turns: 3);
    o.currentChatId.value = 'c-o3';
    await _send(t, o, 3);
    expect(_warning, findsNothing);
    expect(_uploads, 3);
  });

  for (final double w in <double>[320, 375, 430]) {
    for (final Brightness b in Brightness.values) {
      testWidgets('rappel sans débordement, 9 langues, $w px ${b.name}', (t) async {
        final SitterChatController c = await _sitter(t, width: w, b: b);
        await seed(t);
        for (final String l in chat668I18n.keys) {
          Get.locale = Locale(l);
          await t.runAsync(() => GetStorage().remove('photos668_camille@example.test'));
          await seed(t);
          await _open(c, 'o3');
          await _send(t, c, 3);
          expect(find.text(chat668I18n[l]!['chat668_spam_b']!), findsOneWidget, reason: l);
          expect(t.takeException(), isNull, reason: l);
          await t.tap(find.text(chat668I18n[l]!['chat668_spam_cancel']!));
          await _run(t, turns: 5);
        }
        expect(_uploads, 0);
      });
    }
  }
}
