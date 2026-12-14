// PAM 14/12/2026 — trois fonds de la PawMap étaient un voile d'encre à 4-5 %
// (donc gris, #F4F3F2 mesuré au simulateur) : bouton « Annuler » du placement,
// villes récentes, boutons masqués du rail. Ils passent par AppColors.softTint.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/app_colors.dart';

void main() {
  test('tons pâles des 3 profils : teintés et opaques, jamais gris', () {
    for (final role in <String>['owner', 'sitter', 'walker']) {
      for (final t in <double>[0.08, 0.12]) {
        final int v = AppColors.softTint(AppColors.roleAccent(role), t).toARGB32();
        final ch = <int>[(v >> 16) & 255, (v >> 8) & 255, v & 255]..sort();
        expect(v >> 24, 255, reason: '$role $t opaque');
        expect(ch.last - ch.first, greaterThanOrEqualTo(14), reason: '$role $t : ${v.toRadixString(16)}');
      }
    }
  });

  test('plus de voile d\'encre à 4-5 % sur la carte', () {
    for (final f in <String>['lib/views/map/paw_map_screen.dart', 'lib/views/map/widgets/pawmap_rail.dart']) {
      expect(File(f).readAsStringSync(), isNot(contains(RegExp(r'veilOn\(\s*context,\s*0\.0'))), reason: f);
    }
  });
}
