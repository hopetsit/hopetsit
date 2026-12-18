// 667 — journal de l'app du 17/12 : à l'ouverture, réseau lent, trois gardiens voyaient « Erreur » sur un profil déjà
// affiché. Désormais : deux réessais silencieux (3 s, 10 s) ; bandeau seulement si l'écran est resté vide.
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/controllers/sitter_profile_controller.dart';

void main() {
  test('réessais : 3 s puis 10 s, identiques pour les deux contrôleurs', () {
    const want = [Duration(seconds: 3), Duration(seconds: 10)];
    expect(SitterProfileController.quietRetries667, want);
    expect(ProfileController.quietRetries667, want);
  });
  test('aucun bandeau de chargement sans passer par le garde silencieux', () {
    for (final f in ['sitter_profile_controller', 'profile_controller']) {
      final s = File('lib/controllers/$f.dart').readAsStringSync();
      final body = s.substring(s.indexOf('loadMyProfile('));
      var at = 0; var n = 0;
      while ((at = body.indexOf("'profile_load_error'.tr", at)) >= 0) {
        final before = body.substring(at - 400 < 0 ? 0 : at - 400, at);
        expect(before, contains('_quietFailure667(error, attempt667)) return;'), reason: '$f, bandeau n° ${n + 1}');
        at += 10; n++;
      }
      expect(n, greaterThan(0));
      expect(s, contains('_retry667?.cancel();\n    super.onClose();'));
    }
  });
}
