// 667 (essai iPhone, simulateur) — « Se déconnecter » : si le trousseau
// refuse d'effacer le jeton, la déconnexion continue quand même.
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/utils/storage_keys.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const MethodChannel secure = MethodChannel('plugins.it_nomads.com/flutter_secure_storage');
  int deletes = 0;

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/path_provider'), (MethodCall c) async => Directory.systemTemp.createTempSync('logout667').path);
    await GetStorage.init();
  });

  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(secure, null);
  });

  test('trousseau en panne : clear() ne lève pas, le jeton est oublié partout', () async {
    deletes = 0;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(secure, (MethodCall c) async {
      if (c.method == 'write') return null;
      if (c.method == 'delete') {
        deletes++;
        throw PlatformException(code: '-25300', message: 'keychain');
      }
      return null;
    });
    await SecureTokenStore.instance.writeToken('jeton-de-test');
    await GetStorage().write(StorageKeys.authToken, 'ancien');
    expect(SecureTokenStore.instance.tokenSync, 'jeton-de-test');
    await expectLater(SecureTokenStore.instance.clear(), completes);
    expect(deletes, 1);
    expect(SecureTokenStore.instance.tokenSync, isNull);
    expect(SecureTokenStore.currentToken(), isNull);
  });

  test('trousseau normal : effacé aussi', () async {
    deletes = 0;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(secure, (MethodCall c) async {
      if (c.method == 'delete') deletes++;
      return null;
    });
    await SecureTokenStore.instance.writeToken('jeton-de-test');
    await SecureTokenStore.instance.clear();
    expect(deletes, 1);
    expect(SecureTokenStore.currentToken(), isNull);
  });
}
