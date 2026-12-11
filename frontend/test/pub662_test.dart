// 662 (PAM) — GARDE-FOU « ZÉRO GRIS » du périmètre « Publier ma demande ».
// Daniel (11/12/2026) : « la page publier demande : améliorer, là il y a du gris aussi » ·
// « c'est toute l'app sans gris, la couleur gris est interdite ». NORME_DESIGN : « Zéro gris ».
//
// Échoue si un fichier du périmètre contient :
//   · Colors.grey*, Colors.black12/26/38/45/54, Colors.white70/60/54/38/24/12 ;
//   · un hexadécimal de gris neutre (R, V, B à ± 6 l'un de l'autre), hors blanc / noir purs ;
//   · un jeton neutre (gris chaud / sable) d'un autre kit : U661.soft / muted / line / quiet / ink,
//     AppColors.grey* / textSecondary* / inputFill / divider / card / textTertiary, les styles T661.*
//     (couleurs neutres par défaut) et les widgets 661 à neutre intégré (AmountRow661, Divider661,
//     Fact661, Pill661, Choice661, Secondary661, Link661, Card661u).
// Contrôle aussi chaque ton du kit `pub662_kit.dart` : écart max − min des canaux RVB ≥ 14 pour un
// fond clair / sombre, ≥ 24 pour puces, filets, contours, textes et icônes atténués.
//
// EXCEPTIONS (une par une, justifiées) :
//   1. `Colors.white` / `Colors.black` purs ne sont pas visés : blanc = texte et icônes posés SUR une
//      couleur pleine (bouton orange, tuile bleue / verte, pastille) ; aucun noir n'est utilisé.
//   2. `U661.bg(...)` et `Backdrop661` sont permis : c'est le fond à motifs de pattes demandé par
//      Daniel (« garde les mêmes motifs »), teinté du profil ; ses tons appartiennent au kit commun
//      que l'autre PAM re-sature (hors de ce périmètre).
//   3. `CityLocationPicker(kit661: true)` (ville, affichée seulement si elle manque) et
//      `PostCandidatesBanner` (bandeau des candidats) sont des widgets partagés hors périmètre : leurs
//      couleurs viennent du kit commun 661 (re-saturé par l'autre PAM). Signalé dans le rapport.
//   4. `Primary661` est permis : bouton plein à la couleur du profil, désactivé = orange pâle.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/pub662_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';

const List<String> kScope662 = <String>[
  'lib/views/pet_owner/reservation_request/publish_reservation_request_screen.dart',
  'lib/views/pet_owner/reservation_request/widgets/dates620_widgets.dart',
  'lib/views/pet_owner/reservation_request/widgets/pub662_kit.dart',
  'lib/views/profile/widgets/contact_info_gate.dart',
  'lib/views/guest/published649_screen.dart',
  'lib/views/pet_owner/posts/my_posts_screen.dart',
];

final RegExp _forbiddenColors = RegExp(
    r'Colors\.grey\w*|Colors\.black(12|26|38|45|54)\b|Colors\.white(70|60|54|38|24|12)\b');
final RegExp _forbiddenTokens = RegExp(
    r'U661\.(soft|muted|line|quiet|ink|surface)\(|AppColors\.(grey\w*|textSecondary\w*|inputFill|divider|card|textTertiary|textPrimary|scaffold|appBar)\b|T661\.\w+|\b(AmountRow661|Divider661|Fact661|Pill661|Choice661|Secondary661|Link661|Card661u)\b');
final RegExp _hex = RegExp(r'0x([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})\b');

/// Retire les commentaires (// …) pour ne juger que le code.
String _code(String src) =>
    src.split('\n').map((String l) {
      final int i = l.indexOf('//');
      return i < 0 ? l : l.substring(0, i);
    }).join('\n');

int _spread(Color c) {
  final List<int> v = <int>[(c.r * 255).round(), (c.g * 255).round(), (c.b * 255).round()];
  v.sort();
  return v.last - v.first;
}

void main() {
  group('zéro gris — fichiers du périmètre', () {
    for (final String path in kScope662) {
      test(path, () {
        final File f = File(path);
        expect(f.existsSync(), isTrue, reason: path);
        final List<String> lines = _code(f.readAsStringSync()).split('\n');
        final List<String> bad = <String>[];
        for (int i = 0; i < lines.length; i++) {
          final String l = lines[i];
          for (final Match m in _forbiddenColors.allMatches(l)) {
            bad.add('${i + 1}: ${m.group(0)}');
          }
          for (final Match m in _forbiddenTokens.allMatches(l)) {
            bad.add('${i + 1}: ${m.group(0)}');
          }
          for (final Match m in _hex.allMatches(l)) {
            final int r = int.parse(m.group(2)!, radix: 16);
            final int g = int.parse(m.group(3)!, radix: 16);
            final int b = int.parse(m.group(4)!, radix: 16);
            final int mx = <int>[r, g, b].reduce((int a, int c) => a > c ? a : c);
            final int mn = <int>[r, g, b].reduce((int a, int c) => a < c ? a : c);
            final bool pure = (r == 255 && g == 255 && b == 255) || (r == 0 && g == 0 && b == 0);
            if (mx - mn <= 6 && !pure) bad.add('${i + 1}: gris neutre ${m.group(0)}');
          }
        }
        expect(bad, isEmpty, reason: '$path :\n${bad.join('\n')}');
      });
    }
  });

  test('textes 662 : 9 langues, mêmes clés, aucune vide, {price}/{total} gardés, paquet branché', () {
    const List<String> langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
    expect(pub662I18n.keys.toSet(), langs.toSet());
    final Set<String> keys = pub662I18n['fr']!.keys.toSet();
    for (final String l in langs) {
      final Map<String, String> m = pub662I18n[l]!;
      expect(m.keys.toSet(), keys, reason: l);
      for (final String k in keys) {
        expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
        for (final String ph in <String>['{price}', '{total}']) {
          if (pub662I18n['fr']![k]!.contains(ph)) expect(m[k], contains(ph), reason: '$l $k');
        }
        expect(v565For(l)[k], m[k], reason: 'paquet branché ($l $k)');
      }
    }
  });

  test('tons du kit : écart RVB ≥ 14 (fonds) / ≥ 24 (puces, filets, textes, icônes)', () {
    const Map<String, Color> fonds = <String, Color>{
      'surfaceL': P662.surfaceL, 'fieldL': P662.fieldL, 'surfaceD': P662.surfaceD, 'fieldD': P662.fieldD,
    };
    const Map<String, Color> autres = <String, Color>{
      'lineL': P662.lineL, 'fieldLineL': P662.fieldLineL, 'inkL': P662.inkL, 'softL': P662.softL,
      'mutedL': P662.mutedL, 'chipBgL': P662.chipBgL, 'chipFgL': P662.chipFgL,
      'lineD': P662.lineD, 'fieldLineD': P662.fieldLineD, 'inkD': P662.inkD, 'softD': P662.softD,
      'mutedD': P662.mutedD, 'chipBgD': P662.chipBgD, 'chipFgD': P662.chipFgD, 'ownerOnDark': P662.ownerOnDark,
    };
    fonds.forEach((String k, Color c) => expect(_spread(c), greaterThanOrEqualTo(14), reason: k));
    autres.forEach((String k, Color c) => expect(_spread(c), greaterThanOrEqualTo(24), reason: k));
  });

  for (final Brightness b in Brightness.values) {
    testWidgets('teintes calculées ($b) : pâles et contours des 3 couleurs de rôle jamais grises', (WidgetTester t) async {
      late BuildContext ctx;
      await t.pumpWidget(MaterialApp(
        theme: ThemeData(brightness: b),
        home: Builder(builder: (BuildContext c) {
          ctx = c;
          return const SizedBox();
        }),
      ));
      for (final Color role in <Color>[P662.owner, P662.sitter, P662.walker]) {
        expect(_spread(P662.pale(ctx, role)), greaterThanOrEqualTo(14), reason: 'pale $role');
        expect(_spread(P662.paleLine(ctx, role)), greaterThanOrEqualTo(24), reason: 'paleLine $role');
      }
      expect(_spread(P662.disabledBg(ctx)), greaterThanOrEqualTo(24));
      expect(_spread(P662.accentText(ctx)), greaterThanOrEqualTo(24));
    });
  }
}
