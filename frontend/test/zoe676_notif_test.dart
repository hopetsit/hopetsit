// ZOE (01/01/2027, contrôle du build 676) — deux situations réelles des notifications sur iPhone :
//   A. iOS 27 : la fenêtre du téléphone ne met plus l'app « en retrait » ; la carte « Active les notifications » n'est
//      relue qu'au retour au premier plan. Que voit, et qu'obtient, quelqu'un qui vient d'accepter par un AUTRE chemin ?
//   B. iPhone en notifications discrètes, compte déconnecté, app relancée : la vraie fenêtre s'ouvre-t-elle toute seule ?
// Réparé le 01/01/2027 (requestFromNudge622, init, permissionAnswered676).
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';
import 'package:hopetsit/widgets/notif_nudge622.dart';
import 'package:hopetsit/widgets/notif_nudge654.dart';

import 'lotd_harness.dart';

class _Msg implements FirebaseMessaging {
  _Msg(this.status);
  AuthorizationStatus status;
  final List<bool> asked = <bool>[]; // false = la VRAIE fenêtre du téléphone
  NotificationSettings _s() => NotificationSettings(
        alert: AppleNotificationSetting.enabled,
        announcement: AppleNotificationSetting.notSupported,
        authorizationStatus: status,
        badge: AppleNotificationSetting.enabled,
        carPlay: AppleNotificationSetting.notSupported,
        lockScreen: AppleNotificationSetting.enabled,
        notificationCenter: AppleNotificationSetting.enabled,
        showPreviews: AppleShowPreviewSetting.always,
        timeSensitive: AppleNotificationSetting.notSupported,
        criticalAlert: AppleNotificationSetting.notSupported,
        sound: AppleNotificationSetting.enabled,
        providesAppNotificationSettings: AppleNotificationSetting.notSupported,
      );
  @override
  Future<NotificationSettings> getNotificationSettings() async => _s();
  @override
  Future<NotificationSettings> requestPermission(
      {bool alert = true,
      bool announcement = false,
      bool badge = true,
      bool carPlay = false,
      bool criticalAlert = false,
      bool provisional = false,
      bool sound = true,
      bool providesAppNotificationSettings = false}) async {
    asked.add(provisional);
    status = provisional ? AuthorizationStatus.provisional : AuthorizationStatus.authorized;
    return _s();
  }

  @override
  Stream<String> get onTokenRefresh => const Stream<String>.empty();
  @override
  Future<String?> getToken({String? vapidKey, String? serviceWorkerScriptPath}) async => null;
  @override
  Future<String?> getAPNSToken() async => null;
  @override
  Future<RemoteMessage?> getInitialMessage() async => null;
  @override
  dynamic noSuchMethod(Invocation i) => throw UnimplementedError('${i.memberName}');
}

class _Local implements FlutterLocalNotificationsPlugin {
  @override
  dynamic noSuchMethod(Invocation i) => throw UnimplementedError('${i.memberName}');
}

void main() {
  const MethodChannel handler = MethodChannel('flutter.baseflow.com/permissions/methods');
  const MethodChannel secure = MethodChannel('plugins.it_nomads.com/flutter_secure_storage');
  final List<String> settings = <String>[];

  Future<_Msg> start(WidgetTester t, AuthorizationStatus st, {String role = 'owner'}) async {
    settings.clear();
    final m = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    m.setMockMethodCallHandler(secure, (MethodCall c) async => null);
    m.setMockMethodCallHandler(handler, (MethodCall c) async {
      if (c.method == 'openAppSettings') settings.add(c.method);
      return true;
    });
    await lotdSetUp(role: role);
    final msg = _Msg(st);
    await Get.delete<PushNotificationService>(force: true);
    Get.put<PushNotificationService>(PushNotificationService(messaging: msg, localNotifications: _Local()), permanent: true);
    return msg;
  }

  for (final (String role, Widget Function() card, Key key, Key on) in <(String, Widget Function(), Key, Key)>[
    ('owner', () => const NotifNudge654(surface: 'accueil'), const ValueKey<String>('notif_nudge_654'), const ValueKey<String>('notif_nudge_654_on')),
    ('sitter', () => const NotifNudge622(role: 'sitter'), const ValueKey<String>('notif_nudge_622'), const ValueKey<String>('notif_nudge_622_on')),
    ('walker', () => const NotifNudge622(role: 'walker'), const ValueKey<String>('notif_nudge_622'), const ValueKey<String>('notif_nudge_622_on')),
  ]) {
    testWidgets('A · $role : autorisé par la question de l\'entrée, sans retour au premier plan (iOS 27)', (t) async {
      final msg = (await t.runAsync(() => start(t, AuthorizationStatus.notDetermined, role: role)))!;
      lotdPhone(t, height: 900);
      await t.pumpWidget(lotdApp(Scaffold(body: SingleChildScrollView(child: card()))));
      await lotdSettle(t);
      expect(find.byKey(key), findsOneWidget);
      msg.status = AuthorizationStatus.authorized; // la personne vient d'accepter, l'app n'a jamais quitté l'écran
      await lotdSettle(t);
      final bool resteFausse = find.byKey(key).evaluate().isNotEmpty;
      await t.tap(find.byKey(on));
      await lotdSettle(t);
      // ignore: avoid_print
      print('CONSTAT A $role : carte encore là = $resteFausse ; « Activer » ouvre les Réglages = ${settings.isNotEmpty}');
      expect(settings, isEmpty, reason: 'déjà autorisé : « Activer » ne doit pas envoyer dans les Réglages du téléphone');
      expect(find.byKey(key), findsNothing, reason: 'déjà autorisé : la carte part au plus tard à l\'appui');
      for (int i = 0; i < 6; i++) {
        await t.pump(const Duration(seconds: 65)); // nouveaux essais du jeton (faux service sans jeton)
      }
    });
  }

  for (final st in <AuthorizationStatus>[AuthorizationStatus.notDetermined, AuthorizationStatus.provisional]) {
    testWidgets('B · lancement SANS compte, état ${st.name}', (t) async {
      final msg = (await t.runAsync(() => start(t, st)))!;
      await t.runAsync(() => SecureTokenStore.instance.clear());
      // ignore: avoid_print
      print('session = ${(Get.find<ApiClient>().authToken ?? '').isNotEmpty}');
      await t.runAsync(() => Get.find<PushNotificationService>().init().timeout(const Duration(seconds: 8), onTimeout: () => Get.find<PushNotificationService>()));
      // ignore: avoid_print
      print('CONSTAT B ${st.name} : vraie fenêtre ouverte au lancement, sans compte = ${msg.asked.contains(false)}');
      expect(msg.asked, isEmpty, reason: 'sans compte, aucune fenêtre du téléphone au lancement (règle v583)');
    });
  }

  // iOS 27 : la réponse est donnée à la question du service lui-même ; la carte part sans appui ni retour dans l'app.
  for (final (String role, Widget Function() card, Key key) in <(String, Widget Function(), Key)>[
    ('owner', () => const NotifNudge654(surface: 'accueil'), const ValueKey<String>('notif_nudge_654')),
    ('sitter', () => const NotifNudge622(role: 'sitter'), const ValueKey<String>('notif_nudge_622')),
    ('walker', () => const NotifNudge622(role: 'walker'), const ValueKey<String>('notif_nudge_622')),
  ]) {
    testWidgets('C · $role : question de l\'entrée acceptée → la carte part toute seule', (t) async {
      final msg = (await t.runAsync(() => start(t, AuthorizationStatus.notDetermined, role: role)))!;
      lotdPhone(t, height: 900);
      await t.pumpWidget(lotdApp(Scaffold(body: SingleChildScrollView(child: card()))));
      await lotdSettle(t);
      expect(find.byKey(key), findsOneWidget);
      final Future<void> ask = Get.find<PushNotificationService>().askAfterEntryIfUndecided(role: role);
      await t.pump(const Duration(milliseconds: 1900));
      await lotdSettle(t);
      expect(msg.asked, isEmpty);
      await t.tap(find.descendant(of: find.byType(CustomConfirmationDialog), matching: find.text('neo583_notif_allow'.tr)));
      await lotdSettle(t, frames: 8);
      await ask;
      await lotdSettle(t);
      expect(msg.asked, <bool>[false], reason: 'la vraie fenêtre, une fois');
      expect(find.byKey(key), findsNothing);
      expect(settings, isEmpty);
      await t.pump(const Duration(seconds: 130));
    });
  }

  testWidgets('refusé : « Activer » ouvre toujours les Réglages', (t) async {
    final msg = (await t.runAsync(() => start(t, AuthorizationStatus.denied, role: 'sitter')))!;
    lotdPhone(t, height: 900);
    await t.pumpWidget(lotdApp(const Scaffold(body: SingleChildScrollView(child: NotifNudge622(role: 'sitter')))));
    await lotdSettle(t);
    await t.tap(find.byKey(const ValueKey<String>('notif_nudge_622_on')));
    await lotdSettle(t);
    expect(msg.asked, isEmpty);
    expect(settings, isNotEmpty);
    await t.pump(const Duration(seconds: 35));
  });

  test('Android inchangé : « peut-on encore demander » = « jamais répondu », pour tous les états', () {
    for (final AuthorizationStatus st in AuthorizationStatus.values) {
      for (final bool asked in <bool>[false, true]) {
        expect(PushNotificationService.canStillAsk676(st, isAndroid: true, askedBefore: asked),
            PushNotificationService.isUndecided(st, isAndroid: true, askedBefore: asked), reason: '$st $asked');
      }
    }
  });
}
