// 667 (paquet « HoPetSit-Push » de Daniel, 14/12/2026) — notification de balade : grande image et deux boutons.
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/push_notification_service.dart';

const Map<String, dynamic> _data = <String, dynamic>{
  'type': 'handover_pickup_soon', 'title': 'Milo sort dans 30 min', 'body': 'Rendez-vous avec Inès à 17 h.',
  'rich667': 'walk', 'open667': 'Voir la balade', 'write667': 'Écrire à Inès',
  'chat667': '/chat/0123456789abcdef01234567', 'sound': 'frog', 'notificationId': 'abc',
};

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('« Écrire à Inès » ouvre la conversation, « Voir la balade » suit la route normale', () {
    expect(PushNotificationService.routeForAction667('write667', _data), _data['chat667']);
    for (final a in <String?>[null, '', 'open667', 'com.apple.UNNotificationDefaultActionIdentifier']) {
      expect(PushNotificationService.routeForAction667(a, _data), isNull);
    }
    expect(PushNotificationService.routeForAction667('write667', <String, dynamic>{..._data, 'chat667': 'https://x'}), isNull);
  });

  test('boutons : pas de conversation = un seul bouton', () {
    expect(PushNotificationService.actions667(_data).map((a) => a.label), <String>['Voir la balade', 'Écrire à Inès']);
    expect(PushNotificationService.actions667(<String, dynamic>{..._data}..remove('chat667')).map((a) => a.id), <String>['open667']);
    expect(PushNotificationService.isRich667(<String, dynamic>{'type': 'new_message'}), isFalse);
  });

  test('Android : image, icône du chiot, rouge officiel, canal du son choisi', () async {
    final calls = <MethodCall>[];
    const channel = MethodChannel('dexterous.com/flutter/local_notifications');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(channel, (c) async {
      calls.add(c);
      return c.method == 'initialize' ? true : null;
    });
    AndroidFlutterLocalNotificationsPlugin.registerWith();
    await PushNotificationService.showRichAndroid667(_data, _AndroidPlugin());
    final show = calls.singleWhere((c) => c.method == 'show').arguments as Map<dynamic, dynamic>;
    expect(show['title'], 'Milo sort dans 30 min');
    final a = show['platformSpecifics'] as Map<dynamic, dynamic>;
    expect(a['channelId'], 'hopetsit_frog_v2');
    expect(a['icon'], 'ic_notification');
    expect((a['colorRed'], a['colorGreen'], a['colorBlue']), (0xE5, 0x37, 0x15));
    expect((a['styleInformation'] as Map<dynamic, dynamic>)['bigPicture'], 'push_balade');
    expect((a['actions'] as List<dynamic>).map((x) => (x as Map<dynamic, dynamic>)['title']), <String>['Voir la balade', 'Écrire à Inès']);
    expect(show['payload'], contains('/chat/0123456789abcdef01234567'));
  });

  test('l\'image est dans l\'app (Android) et protégée du réducteur de ressources', () {
    expect(File('android/app/src/main/res/drawable-nodpi/push_balade.jpg').lengthSync(), greaterThan(50000));
    expect(File('android/app/src/main/res/raw/keep.xml').readAsStringSync(), contains('@drawable/push_balade'));
  });
}

/// Le plugin choisit la plateforme de la machine de test : on vise Android directement.
class _AndroidPlugin implements FlutterLocalNotificationsPlugin {
  @override
  Future<void> show(int id, String? title, String? body, NotificationDetails? d, {String? payload}) =>
      AndroidFlutterLocalNotificationsPlugin().show(id, title, body, notificationDetails: d?.android, payload: payload);

  @override
  dynamic noSuchMethod(Invocation i) => super.noSuchMethod(i);
}
