// 655 (PAM) — outils de test de la feuille « Tes candidats » : faux moteur de
// carte (pas de vue native Google Maps en test) et dépliage des lignes.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';

import 'lotd_harness.dart';

/// Dernière carte dessinée par le faux moteur.
CandMapSpec655? lastCandMapSpec655;

/// Remplace la carte Google par des boutons `cand655_pin_<id>` (même rappel).
void installFakeCandMap655() {
  lastCandMapSpec655 = null;
  candMapEngine655 = (spec) {
    lastCandMapSpec655 = spec;
    return Container(
      key: const Key('cand655_fake_map'),
      color: const Color(0xFFE8F0FE),
      child: Wrap(
        children: [
          for (final p in spec.pins)
            GestureDetector(
              key: Key('cand655_pin_${p.id}'),
              onTap: () => spec.onPin(p.id),
              child: Padding(padding: const EdgeInsets.all(4), child: Text(p.label)),
            ),
        ],
      ),
    );
  };
}

/// Déplie toutes les lignes repliées (les tests d'avant visent la carte complète).
Future<void> expandAllCand655(WidgetTester tester) async {
  for (var guard = 0; guard < 30; guard++) {
    final rows = find.byWidgetPredicate(
        (w) => w.key is ValueKey<String> &&
            (w.key as ValueKey<String>).value.startsWith('cand655_row_'),
        skipOffstage: false);
    if (rows.evaluate().isEmpty) return;
    // Appel direct du rappel : déterministe quelle que soit la taille d'écran
    // (le vrai toucher est vérifié par test/cand655_test.dart).
    tester.widget<InkWell>(rows.first).onTap!();
    await lotdSettle(tester, frames: 2);
  }
}
