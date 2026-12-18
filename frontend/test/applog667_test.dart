// 667 (BOB, 15/12) — « 2 erreurs à traiter » : appels partis sans compte et essais du simulateur dans le vrai journal.
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/services/app_log655.dart';

void main() {
  test('simulateur d’iPhone reconnu ; jamais un vrai téléphone', () {
    expect(AppLog655.isSimulator667(ios: true, env: {'SIMULATOR_UDID': 'X'}), isTrue);
    expect(AppLog655.isSimulator667(ios: true, env: {'SIMULATOR_DEVICE_NAME': 'iPhone 17 Pro'}), isTrue);
    expect(AppLog655.isSimulator667(ios: true, env: {'HOME': '/var/mobile'}), isFalse);
    expect(AppLog655.isSimulator667(ios: false, env: {'SIMULATOR_UDID': 'X'}), isFalse);
  });

  test('carte et avantages : aucun appel « avec jeton » quand il n’y a pas de compte', () {
    final map = File('lib/views/map/paw_map_screen.dart').readAsStringSync();
    for (final f in const ['_loadNearbyRequests', '_loadMyRequests']) {
      final i = map.indexOf('Future<void> $f() async {');
      expect(i, greaterThan(0), reason: f);
      expect(map.substring(i, map.indexOf('try {', i)), contains('if (!_viewerLoggedIn) return;'), reason: f);
    }
    final ben = File('lib/widgets/active_benefits_row.dart').readAsStringSync();
    final j = ben.indexOf('Future<void> _doFetch()');
    expect(ben.substring(j, ben.indexOf("api.get('/users/me/benefits'", j)), contains("(_sessionNow() ?? '').isEmpty"));
  });
}
