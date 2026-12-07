// Lot 8 — contrôle ZOE phase 1 : textes (P1 n°3, P2 n°5, P3 n°12-13).
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/localization/v565/pawmap590_i18n.dart';

void main() {
  test('polonais : aucune forme « (a) » / « (-ęła) », jamais « Złożyłeś »', () {
    for (final e in cand655I18n['pl']!.entries) {
      expect(e.value, isNot(matches(RegExp(r'\((-?[a-ząęółśżźćń]+)\)'))), reason: e.key);
      expect(e.value, isNot(contains('Złożyłeś')), reason: e.key);
      expect(e.value, isNot(contains('spacerowicz')), reason: e.key);
    }
  });

  test('candidature retenue : formulations sans accord de genre', () {
    final fr = cand655I18n['fr']!;
    expect(fr['post655_chosen_title'], '{name} a retenu ta candidature !');
    expect(fr['post655_next'], contains('dès que ta candidature est retenue'));
    expect(fr['post655_chosen_sub'], isNot(contains('prévenu')));
    expect(fr['cand655_oe_max'], contains('retenir sa candidature'));
    expect(fr['ux655_offer_title_net'], '{name} te propose {amount}');
    expect(cand655I18n['es']!['cand655_oe_max'], isNot(contains('elegirle')));
    expect(cand655I18n['it']!['cand655_oe_max'], isNot(contains('sceglierlo')));
    expect(cand655I18n['it']!['cand655_talk'], isNot(contains('Parlagli')));
    expect(cand655I18n['pt']!['post655_next'], isNot(contains('escolhido')));
    expect(cand655I18n['de']!['cand655_oe_max_noprice'], contains('Bewerbung von {name}'));
    expect(cand655I18n['pt']!['cand655_oe_max'], contains('candidatura de {name}'));
    expect(cand655I18n['en']!['pawmap655_requests_one'], '1 request nearby');
  });

  test('japonais : 応募者, plus 候補者 ; plus d\'émoji 🔔 / 👋 ; « Direct coupé »', () {
    for (final f in Directory('lib/localization/v565').listSync().whereType<File>()) {
      final s = f.readAsStringSync();
      // cand644 reprend le site mot pour mot (website/src/lib/i18n/cand3110.ts) :
      // le site doit passer à 応募者 d'abord (LEO).
      if (!f.path.endsWith('cand644_i18n.dart')) expect(s.contains('候補者'), isFalse, reason: f.path);
      expect(s.contains('🔔') || s.contains('👋'), isFalse, reason: f.path);
    }
    final fr = pawmap590I18n.entries.firstWhere((e) => e.key.startsWith('fr')).value;
    expect(fr['pawmap590_direct_off'], 'Direct coupé');
  });
}
