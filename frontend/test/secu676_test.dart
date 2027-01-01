// 676 (NEO, lot A « sécurité des comptes ») — côté app :
//   · dernière étape du mot de passe oublié : le code part avec ;
//   · changer son mot de passe : l'accès neuf rendu par le serveur est
//     enregistré, ce téléphone reste connecté ;
//   · accès coupé (401 SESSION_REVOKED) : retour à la connexion avec un
//     message clair, une seule fois, et SEULEMENT pour ce refus-là.
import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/change_password_controller.dart';
import 'package:hopetsit/controllers/forgot_password_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/user_repository.dart';
import 'package:hopetsit/routes/app_routes.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/profile/change_password_screen.dart';

import 'lotd_harness.dart';

const String kOld = 'test-token-lotd';
const Map<String, dynamic> kRevoked = <String, dynamic>{
  '__status': 401,
  'error': 'Invalid or expired authorization token.',
  'code': 'SESSION_REVOKED',
};

/// Téléphone sans Firebase : le VRAI service de notifications, faux plugins.
class _NoFcm implements FirebaseMessaging {
  @override
  dynamic noSuchMethod(Invocation i) => throw UnimplementedError('${i.memberName}');
}

class _NoLocal implements FlutterLocalNotificationsPlugin {
  @override
  dynamic noSuchMethod(Invocation i) => throw UnimplementedError('${i.memberName}');
}

String bearer(http.Request r) => (r.headers['Authorization'] ?? r.headers['authorization'] ?? '');
http.Request _copy(http.Request q) => http.Request(q.method, q.url)
  ..headers.addAll(q.headers)
  ..bodyBytes = q.bodyBytes;
Future<void> ping() async {
  try {
    await Get.find<ApiClient>().get('/essai676', requiresAuth: true);
  } catch (_) {}
}

void main() {
  const MethodChannel secure = MethodChannel('plugins.it_nomads.com/flutter_secure_storage');

  Future<void> start(String role) async {
    TestWidgetsFlutterBinding.ensureInitialized();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(secure, (MethodCall c) async => null);
    ApiClient.resetRevoked676();
    await lotdSetUp(role: role);
    await SecureTokenStore.instance.writeToken(kOld);
    await GetStorage().write(StorageKeys.authToken, kOld);
    // Le faux client du banc oublie la requête d'origine dans sa réponse ; le
    // vrai la garde toujours (prouvé plus bas). On le branche à l'identique.
    final GetStorage box = GetStorage();
    final http.Client inner = lotdFakeHttp();
    final ApiClient api = ApiClient(
        httpClient: MockClient((http.Request q) async {
          final http.Response a = await http.Response.fromStream(await inner.send(_copy(q)));
          return http.Response.bytes(a.bodyBytes, a.statusCode, headers: a.headers, request: q);
        }),
        storage: box);
    await Get.delete<AuthController>(force: true);
    await Get.delete<ApiClient>(force: true);
    await Get.delete<AuthRepository>(force: true);
    await Get.delete<SitterRepository>(force: true);
    await Get.delete<UserRepository>(force: true);
    Get.put<ApiClient>(api, permanent: true);
    Get.put<AuthRepository>(AuthRepository(api), permanent: true);
    Get.put<SitterRepository>(SitterRepository(api), permanent: true);
    Get.put<UserRepository>(UserRepository(api), permanent: true);
    Get.put<AuthController>(AuthController(Get.find<AuthRepository>(), box, Get.find<UserRepository>()), permanent: true);
    // Les lectures du démarrage finissent avant l'essai.
    await Future<void>.delayed(const Duration(milliseconds: 120));
  }

  tearDown(() async {
    ApiClient.resetRevoked676();
    await SecureTokenStore.instance.clear();
  });

  group('quand le client HTTP prévient', () {
    late int calls;
    setUp(() async {
      await start('owner');
      calls = 0;
      ApiClient.onSessionRevoked676 = () => calls++;
    });

    test('SESSION_REVOKED sur le jeton en main → oui', () async {
      lotdResponder = (_) => kRevoked;
      await ping();
      expect(calls, 1);
    });
    test('401 sans ce code (jeton périmé, compte effacé) → jamais', () async {
      for (final Map<String, dynamic> r in <Map<String, dynamic>>[
        <String, dynamic>{'__status': 401, 'error': 'Invalid or expired authorization token.'},
        <String, dynamic>{'__status': 401, 'error': 'x', 'code': 'ACCOUNT_DELETED'},
        <String, dynamic>{'__status': 403, 'code': 'SESSION_REVOKED'},
      ]) {
        lotdResponder = (_) => r;
        await ping();
      }
      expect(calls, 0);
    });
    test('requête sans jeton (échange d\'un lien périmé) → jamais', () async {
      lotdResponder = (_) => kRevoked;
      try {
        await Get.find<ApiClient>().post('/auth/exchange', body: <String, dynamic>{});
      } catch (_) {}
      expect(calls, 0);
    });
    test('réponse tardive à un ANCIEN jeton → jamais', () async {
      lotdResponder = (_) {
        SecureTokenStore.instance.writeToken('jeton-neuf');
        return kRevoked;
      };
      await ping();
      expect(calls, 0);
    });
    test('pendant un changement d\'accès : mis de côté, compte seulement si rien n\'a été enregistré', () async {
      lotdResponder = (_) => kRevoked;
      await ApiClient.duringSessionSwap676(() async {
        await ping();
        expect(calls, 0);
        await SecureTokenStore.instance.writeToken('jeton-neuf');
      });
      expect(calls, 0);
      await ApiClient.duringSessionSwap676(ping);
      expect(calls, 1);
    });
  });

  test('le VRAI client HTTP garde la requête (donc son jeton) dans la réponse', () async {
    final HttpOverrides? before = HttpOverrides.current;
    HttpOverrides.global = null;
    final HttpServer srv = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    srv.listen((HttpRequest q) {
      q.response.statusCode = 401;
      q.response.close();
    });
    final http.Response a = await http.Client().get(Uri.parse('http://127.0.0.1:${srv.port}/'), headers: <String, String>{'Authorization': 'Bearer $kOld'});
    await srv.close(force: true);
    HttpOverrides.global = before;
    expect(a.statusCode, 401);
    expect(a.request?.headers['Authorization'], 'Bearer $kOld');
  });

  testWidgets('« Session expirée » : tu juste après un changement d\'accès, toujours dit pour un vrai jeton périmé', (WidgetTester t) async {
    lotdPhone(t);
    await t.runAsync(() => start('owner'));
    await t.pumpWidget(lotdApp(const Scaffold(body: Text('accueil'))));
    await lotdSettle(t);
    await ApiClient.duringSessionSwap676(() async => AuthController.handleLoginRequiredError());
    await AuthController.handleLoginRequiredError();
    await lotdSettle(t);
    expect(find.text('Session expirée'), findsNothing);
    ApiClient.resetRevoked676(); // les 10 secondes sont passées
    await AuthController.handleLoginRequiredError();
    await lotdSettle(t);
    expect(find.text('Session expirée'), findsOneWidget);
    await t.pump(const Duration(seconds: 31));
  });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    testWidgets('$role : accès coupé → connexion + message clair, une fois', (WidgetTester t) async {
      lotdPhone(t);
      await t.runAsync(() => start(role));
      await t.pumpWidget(lotdApp(const Scaffold(body: Text('accueil'))));
      await lotdSettle(t);
      expect(find.text('accueil'), findsOneWidget);
      lotdResponder = (http.Request r) => bearer(r) == 'Bearer $kOld' ? kRevoked : <String, dynamic>{};
      await t.runAsync(() async {
        // Plusieurs écrans refusés en même temps, dont un qui disait « Session expirée ».
        await Future.wait(<Future<void>>[ping(), ping(), ping()]);
        await AuthController.handleLoginRequiredError();
        await Future<void>.delayed(const Duration(milliseconds: 300));
      });
      for (int i = 0; i < 12; i++) {
        await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
        await t.pump(const Duration(milliseconds: 250));
      }
      expect(find.byType(LoginScreen), findsOneWidget);
      expect(find.text('accueil'), findsNothing);
      expect(find.text('Cet appareil a été déconnecté'), findsOneWidget);
      expect(find.textContaining('« Mot de passe oublié ? »'), findsOneWidget);
      expect(find.textContaining('{forgot}'), findsNothing);
      expect(find.text('Session expirée'), findsNothing);
      expect(SecureTokenStore.currentToken() ?? '', isEmpty);
      expect(GetStorage().read(StorageKeys.userRole), isNull);
      await t.tap(find.text('OK'));
      await lotdSettle(t, frames: 6);
      expect(find.text('Cet appareil a été déconnecté'), findsNothing);
      expect(find.byType(LoginScreen), findsOneWidget);
      await t.pump(const Duration(seconds: 12));
    });
  }

  testWidgets('accès coupé pendant l\'écran de démarrage : on attend qu\'il ait fini, la connexion reste dessus', (WidgetTester t) async {
    lotdPhone(t);
    await t.runAsync(() => start('owner'));
    await t.pumpWidget(lotdApp(const Scaffold(body: Text('x'))));
    await lotdSettle(t);
    Get.to<void>(() => const Scaffold(body: Text('démarrage')), routeName: AppRoutes.splash);
    await lotdSettle(t);
    expect(Get.currentRoute, AppRoutes.splash);
    lotdResponder = (http.Request r) => bearer(r) == 'Bearer $kOld' ? kRevoked : <String, dynamic>{};
    await t.runAsync(ping);
    // Assez de temps réel pour qu'une déconnexion lancée trop tôt aboutisse.
    for (int i = 0; i < 10; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 30)));
      await t.pump(const Duration(milliseconds: 100));
    }
    expect(find.text('démarrage'), findsOneWidget);
    expect(find.byType(LoginScreen), findsNothing);
    Get.offAll<void>(() => const Scaffold(body: Text('accueil vide')));
    for (int i = 0; i < 14; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
      await t.pump(const Duration(milliseconds: 250));
    }
    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.text('accueil vide'), findsNothing);
    await t.pump(const Duration(seconds: 12));
  });

  const Map<String, String> users = <String, String>{'owner': 'pet_owner', 'sitter': 'pet_sitter', 'walker': 'pet_walker'};
  users.forEach((String role, String userType) {
    testWidgets('$role : mot de passe changé → accès neuf gardé, toujours connecté', (WidgetTester t) async {
      lotdPhone(t);
      await t.runAsync(() => start(role));
      await t.pumpWidget(lotdApp(ChangePasswordScreen(userType: userType)));
      await lotdSettle(t);
      bool cut = false;
      // Le téléphone avait déjà donné son jeton de notification au serveur.
      final PushNotificationService push = Get.put(PushNotificationService(messaging: _NoFcm(), localNotifications: _NoLocal()));
      push.fcmToken.value = 'tel-en-main';
      await t.runAsync(push.reRegisterAfterLogin);
      expect(push.registeredOk654, isTrue);
      final List<String> registered = <String>[];
      lotdResponder = (http.Request r) {
        if (r.url.path.endsWith('/users/fcm-token') && r.method == 'POST') {
          registered.add('${bearer(r)} ${r.body.contains('tel-en-main')}');
        }
        if (r.url.path.endsWith('/auth/change-password')) {
          cut = true;
          return <String, dynamic>{'message': 'ok', 'token': 'jeton-neuf', 'role': role, 'otherSessionsClosed': true};
        }
        return cut && bearer(r) == 'Bearer $kOld' ? kRevoked : <String, dynamic>{};
      };
      final ChangePasswordController c = Get.find<ChangePasswordController>();
      c.newPasswordController.text = 'Nouveau-Passe-2';
      c.confirmPasswordController.text = 'Nouveau-Passe-2';
      await t.pump();
      await t.runAsync(() async {
        await c.savePassword();
        await ping();
        await Future<void>.delayed(const Duration(milliseconds: 100));
      });
      await lotdSettle(t, frames: 2);
      expect(SecureTokenStore.currentToken(), 'jeton-neuf');
      // Le serveur a oublié tous les jetons de notification : celui-ci est
      // renvoyé tout de suite, une fois, avec l'accès neuf.
      expect(registered, <String>['Bearer jeton-neuf true']);
      expect(push.registeredOk654, isTrue);
      expect(find.text('Mot de passe changé. Tes autres appareils ont été déconnectés.'), findsOneWidget);
      expect(find.text('Session expirée'), findsNothing);
      expect(find.byType(LoginScreen), findsNothing);
      await t.pump(const Duration(seconds: 12));
    });
  });

  testWidgets('serveur pas encore à jour (aucun accès neuf) : message d\'avant, jeton gardé', (WidgetTester t) async {
    lotdPhone(t);
    await t.runAsync(() => start('owner'));
    await t.pumpWidget(lotdApp(const ChangePasswordScreen()));
    await lotdSettle(t);
    lotdResponder = (_) => <String, dynamic>{'message': 'Password updated successfully.'};
    final ChangePasswordController c = Get.find<ChangePasswordController>();
    c.newPasswordController.text = 'Nouveau-Passe-2';
    c.confirmPasswordController.text = 'Nouveau-Passe-2';
    await t.runAsync(c.savePassword);
    await lotdSettle(t, frames: 2);
    expect(SecureTokenStore.currentToken(), kOld);
    expect(find.textContaining('autres appareils'), findsNothing);
    await t.pump(const Duration(seconds: 12));
  });

  testWidgets('mot de passe oublié : le code part à la dernière étape', (WidgetTester t) async {
    lotdPhone(t);
    await t.runAsync(() => start('owner'));
    final ForgotPasswordController c = ForgotPasswordController(Get.find<AuthRepository>());
    final GlobalKey<FormState> k = GlobalKey<FormState>();
    await t.pumpWidget(lotdApp(Scaffold(body: Form(key: k, child: const SizedBox()))));
    await lotdSettle(t);
    c.currentEmail.value = 'camille@example.test';
    c.otpController.text = '123456';
    c.newPasswordController.text = 'Nouveau-Passe-2';
    c.confirmPasswordController.text = 'Nouveau-Passe-2';
    await t.runAsync(() => c.resetPassword(formKey: k));
    final LotdRequest r = lotdRequests.lastWhere((LotdRequest x) => x.path.endsWith('/auth/reset-password'));
    expect(r.body, <String, dynamic>{'email': 'camille@example.test', 'code': '123456', 'newPassword': 'Nouveau-Passe-2'});
    await t.pump(const Duration(seconds: 12));
  });

  test('9 langues : les 3 textes, tous différents, et le bouton cité', () {
    final Map<String, Map<String, String>> all = AppTranslations().keys;
    for (final String key in <String>['secu676_revoked_title', 'secu676_revoked_body', 'secu676_changed_others']) {
      final Set<String> seen = <String>{};
      for (final String l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
        final Map<String, String> m = all.entries.firstWhere((e) => e.key.startsWith(l)).value;
        expect(m[key], isNotNull, reason: '$l $key');
        if (key == 'secu676_revoked_body') expect(m[key], contains('{forgot}'));
        seen.add(m[key]!);
      }
      expect(seen.length, 9);
    }
  });
}
