// ZOE 664 — deux défauts trouvés au contrôle avant publication, et leur garde :
//   1. deux messages de suite dans une conversation non lue (app ouverte) : le serveur réutilise la même
//      notification, le 2e message n'avait ni bannière ni son ;
//   2. retour dans l'app sans position autorisée : aucune fenêtre système (sinon boucle sur Android).
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/services/foreground_alert664.dart';
import 'package:hopetsit/services/notif_sound664.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/widgets/paw_banner664.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('deux messages de la même conversation : deux bannières, deux sons ; push + temps réel : un seul',
      (t) async {
    final sounds = <String>[];
    NotifSound664.debugPlay = (a, _) async => sounds.add(a);
    NotifSound664.debugVibrate = () {};
    ForegroundAlert664.resetForTests();
    SocketService.visibleConversationId = '';
    await t.pumpWidget(const GetMaterialApp(home: Scaffold(body: Text('accueil'))));
    Map<String, dynamic> push(String msg) => <String, dynamic>{
          'notificationId': 'n-conv',
          'type': 'NEW_MESSAGE',
          'conversationId': 'c9',
          'messageId': msg,
          'recipientRole': 'owner',
        };
    Map<String, dynamic> socket(String msg) => <String, dynamic>{
          'id': 'n-conv',
          'type': 'NEW_MESSAGE',
          'recipientRole': 'owner',
          'data': <String, dynamic>{'conversationId': 'c9', 'messageId': msg},
        };
    expect(ForegroundAlert664.show(payload: push('m1'), title: 'Kate', body: 'Bonjour', sound: 'meow'),
        AlertOutcome664.shown);
    expect(ForegroundAlert664.show(payload: socket('m1'), title: 'Kate', body: 'Bonjour'), AlertOutcome664.duplicate);
    expect(ForegroundAlert664.show(payload: push('m2'), title: 'Kate', body: 'Tu es là ?', sound: 'meow'),
        AlertOutcome664.shown);
    expect(ForegroundAlert664.show(payload: socket('m2'), title: 'Kate', body: 'Tu es là ?'),
        AlertOutcome664.duplicate);
    expect(sounds.length, 2);
    PawBanner664.dismiss();
    await t.pump(const Duration(seconds: 6));
  });

  test('retour dans l\'app, position non autorisée : jamais de fenêtre système', () async {
    const geo = MethodChannel('flutter.baseflow.com/geolocator');
    const geoAndroid = MethodChannel('flutter.baseflow.com/geolocator_android');
    const geoApple = MethodChannel('flutter.baseflow.com/geolocator_apple');
    final calls = <String>[];
    for (final ch in <MethodChannel>[geo, geoAndroid, geoApple]) {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(ch, (c) async {
        calls.add(c.method);
        switch (c.method) {
          case 'isLocationServiceEnabled':
            return true;
          case 'checkPermission':
            return 0; // denied (Android répond la même chose après « Ne plus demander »)
          case 'requestPermission':
            return 1; // deniedForever
        }
        return null;
      });
    }
    const path = MethodChannel('plugins.flutter.io/path_provider');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(path, (_) async => '.dart_tool/zoe664');
    await GetStorage.init();
    final api = ApiClient();
    final hc = HomeController(ownerRepository: OwnerRepository(api), walkerRepository: WalkerRepository(api));
    await hc.onAppResumed664();
    await hc.onAppResumed664();
    expect(calls.where((m) => m == 'checkPermission'), isNotEmpty, reason: 'le test atteint bien le module position');
    expect(calls, isNot(contains('requestPermission')));
  });
}
