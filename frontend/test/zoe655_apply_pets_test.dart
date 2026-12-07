// ZOE 655 (06/12) — la candidature porte tous les animaux de la demande.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/apply_pets655.dart';

void main() {
  test('tous les animaux, dans l\'ordre, sans doublon ni vide', () {
    expect(applyPetIds655(<String>['mia', 'lou', 'mia', ' ', 'lou ']), <String>['mia', 'lou']);
  });
  test('repli sur l\'animal unique quand la liste est vide', () {
    expect(applyPetIds655(const <String>[], fallback: 'rex'), <String>['rex']);
    expect(applyPetIds655(<String>['mia'], fallback: 'rex'), <String>['mia']);
    expect(applyPetIds655(const <String>[]), isEmpty);
  });
  test('les 3 chemins de candidature n\'envoient plus le seul premier animal', () {
    for (final f in <String>[
      'lib/views/pet_sitter/home/sitter_homescreen.dart',
      'lib/views/map/paw_map_screen.dart',
      'lib/services/propose_services_service.dart',
    ]) {
      final src = File(f).readAsStringSync();
      expect(src.contains('petIds: [r.petIds.first]'), isFalse, reason: f);
      expect(src.contains('petIds: [petId],'), isFalse, reason: f);
      expect(src.contains('applyPetIds655('), isTrue, reason: f);
    }
  });
}
