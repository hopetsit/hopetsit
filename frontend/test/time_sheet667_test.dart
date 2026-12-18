// 667 (18/12/2026) — CHOIX DE L'HEURE (`showTimeSheet667`) : la feuille qui remplace l'horloge ronde de Material
// aux 9 endroits de l'app. Contrat : l'heure validée, `null` si on ferme. Format 12 h seulement en anglais.
// Rendu : 320 × 568, gros texte 1,3, sombre, allemand, 9 langues, 3 couleurs de rôle ; aucun débordement,
// aucun gris, textes lisibles (4,5), aucune clé brute.
//   D667=<dossier> enregistre les images (planche).
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show SemanticsNode;
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/time_sheet667.dart';

import 'design667_harness.dart';
import 'design667_regles.dart';
import 'gris667_rendu.dart';
import 'time_sheet667_kit.dart';

String get _out => Platform.environment['D667'] ?? '';

/// Résultat du dernier choix ; `_done` passe à vrai quand la feuille est refermée.
TimeOfDay? _got;
bool _done = false;

Widget _host({required TimeOfDay initial, Color? accent, int step = 5}) => Scaffold(
      body: Builder(
        builder: (BuildContext c) => Center(
          child: TextButton(
            key: const ValueKey<String>('open'),
            onPressed: () async {
              _done = false;
              _got = await showTimeSheet667(c, initial: initial, accent: accent, minuteStep: step);
              _done = true;
            },
            child: const Text('ouvrir'),
          ),
        ),
      ),
    );

Future<void> _open(
  WidgetTester t, {
  TimeOfDay initial = const TimeOfDay(hour: 10, minute: 0),
  Locale locale = const Locale('fr', 'FR'),
  String role = 'owner',
  bool dark = false,
  Size size = const Size(393, 852),
  double scale = 1,
  Color? accent,
  int step = 5,
}) async {
  _got = null;
  _done = false;
  await Banc667(
    role: role,
    dark: dark,
    size: size,
    top: size.height < 700 ? 20 : 47,
    bottom: size.height < 700 ? 0 : 34,
    locale: locale,
    textScale: scale,
  ).pump(t, () => _host(initial: initial, accent: accent, step: step), rounds: 3);
  await t.tap(find.byKey(const ValueKey<String>('open')));
  await Banc667.settle(t, rounds: 4);
  expect(find.byKey(const ValueKey<String>('time667_sheet')), findsOneWidget);
}

String _big(WidgetTester t) {
  final Text txt = t.widget<Text>(find.descendant(
    of: find.byKey(const ValueKey<String>('time667_big')),
    matching: find.byType(Text),
  ));
  return txt.data!;
}

void main() {
  group('contrat : l\'heure rendue', () {
    testWidgets('24 h (fr) : roues → 14 h 35, gros chiffre à jour, Valider rend 14:35', (t) async {
      await _open(t);
      expect(find.byKey(const ValueKey<String>('time667_ampm')), findsNothing, reason: '24 h : pas de roue AM/PM');
      expect(_big(t), '10 h');
      await pickTimeSheet667(t, 14, 35);
      expect(_big(t), '14 h 35');
      await tapTimeSheetOk667(t);
      expect(_done, isTrue);
      expect(_got, const TimeOfDay(hour: 14, minute: 35));
      await Banc667.close(t);
    });

    testWidgets('« Valider » sans toucher rend exactement l\'heure d\'origine, même hors du pas (10 h 23)', (t) async {
      await _open(t, initial: const TimeOfDay(hour: 10, minute: 23));
      expect(_big(t), '10 h 23');
      await tapTimeSheetOk667(t);
      expect(_got, const TimeOfDay(hour: 10, minute: 23));
      await Banc667.close(t);
    });

    testWidgets('12 h (en) : roue AM/PM, 6:30 PM → 18:30 ; minuit 12:00 AM → 0:00 ; midi 12:00 PM → 12:00', (t) async {
      await _open(t, locale: const Locale('en', 'US'), initial: const TimeOfDay(hour: 9, minute: 0));
      expect(find.byKey(const ValueKey<String>('time667_ampm')), findsOneWidget);
      expect(_big(t), '9:00 AM');
      await pickTimeSheet667(t, 18, 30);
      expect(_big(t), '6:30 PM');
      await tapTimeSheetOk667(t);
      expect(_got, const TimeOfDay(hour: 18, minute: 30));
      await Banc667.close(t);

      await _open(t, locale: const Locale('en', 'US'), initial: const TimeOfDay(hour: 15, minute: 0));
      await pickTimeSheet667(t, 0, 0);
      expect(_big(t), '12:00 AM');
      await tapTimeSheetOk667(t);
      expect(_got, const TimeOfDay(hour: 0, minute: 0));
      await Banc667.close(t);

      await _open(t, locale: const Locale('en', 'US'), initial: const TimeOfDay(hour: 1, minute: 0));
      await pickTimeSheet667(t, 12, 0);
      expect(_big(t), '12:00 PM');
      await tapTimeSheetOk667(t);
      expect(_got, const TimeOfDay(hour: 12, minute: 0));
      await Banc667.close(t);
    });

    testWidgets('minuit, midi et 23 h 55 en 24 h', (t) async {
      for (final TimeOfDay want in const <TimeOfDay>[
        TimeOfDay(hour: 0, minute: 0),
        TimeOfDay(hour: 12, minute: 0),
        TimeOfDay(hour: 23, minute: 55),
      ]) {
        await _open(t, initial: const TimeOfDay(hour: 7, minute: 10));
        await pickTimeSheet667(t, want.hour, want.minute);
        await tapTimeSheetOk667(t);
        expect(_got, want);
        await Banc667.close(t);
      }
    });

    testWidgets('en faisant tourner les roues au doigt (glisser), l\'heure suit', (t) async {
      await _open(t, initial: const TimeOfDay(hour: 10, minute: 0));
      final ListWheelScrollView hours = t.widget<ListWheelScrollView>(find.byKey(const ValueKey<String>('time667_hours')));
      await t.drag(find.byKey(const ValueKey<String>('time667_hours')), Offset(0, -hours.itemExtent * 2));
      await Banc667.settle(t, rounds: 6);
      final ListWheelScrollView mins = t.widget<ListWheelScrollView>(find.byKey(const ValueKey<String>('time667_minutes')));
      await t.drag(find.byKey(const ValueKey<String>('time667_minutes')), Offset(0, -mins.itemExtent * 3));
      await Banc667.settle(t, rounds: 6);
      expect(_big(t), '12 h 15');
      await tapTimeSheetOk667(t);
      expect(_got, const TimeOfDay(hour: 12, minute: 15));
      await Banc667.close(t);
    });

    testWidgets('pastilles rapides : Matin 9 h, Midi 12 h, Après-midi 15 h, Soir 18 h ; les roues suivent', (t) async {
      await _open(t, initial: const TimeOfDay(hour: 22, minute: 40));
      for (final int h in <int>[9, 12, 15, 18]) {
        await t.tap(find.byKey(ValueKey<String>('time667_quick_$h')));
        await Banc667.settle(t, rounds: 3);
        expect(_big(t), '$h h');
        final ListWheelScrollView hours = t.widget<ListWheelScrollView>(find.byKey(const ValueKey<String>('time667_hours')));
        expect((hours.controller! as FixedExtentScrollController).selectedItem % 24, h, reason: 'la roue des heures est sur $h');
        final ListWheelScrollView mins = t.widget<ListWheelScrollView>(find.byKey(const ValueKey<String>('time667_minutes')));
        expect((mins.controller! as FixedExtentScrollController).selectedItem % 12, 0, reason: 'minutes à 00');
      }
      expect(find.text('Matin'), findsOneWidget);
      expect(find.text('Soir'), findsOneWidget);
      await tapTimeSheetOk667(t);
      expect(_got, const TimeOfDay(hour: 18, minute: 0));
      await Banc667.close(t);
    });

    testWidgets('annuler = null : la croix, puis tirer vers le bas, puis le voile', (t) async {
      await _open(t, initial: const TimeOfDay(hour: 8, minute: 0));
      await pickTimeSheet667(t, 16, 45);
      await t.tap(find.byKey(const ValueKey<String>('time667_close')));
      await Banc667.settle(t, rounds: 4);
      expect(_done, isTrue);
      expect(_got, isNull);
      expect(find.byKey(const ValueKey<String>('time667_sheet')), findsNothing);
      await Banc667.close(t);

      await _open(t);
      await t.drag(find.text('À quelle heure ?'), const Offset(0, 500));
      await Banc667.settle(t, rounds: 4);
      expect(_done, isTrue);
      expect(_got, isNull);
      await Banc667.close(t);

      await _open(t);
      await t.tapAt(const Offset(200, 60));
      await Banc667.settle(t, rounds: 4);
      expect(_done, isTrue);
      expect(_got, isNull);
      await Banc667.close(t);
    });

    testWidgets('pas de minutes respecté : 5 par défaut (12 crans), 15 sur demande (4 crans)', (t) async {
      expect(timeSheetMinutes667(5, 0), <int>[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
      expect(timeSheetMinutes667(15, 0), <int>[0, 15, 30, 45]);
      expect(timeSheetMinutes667(15, 20), <int>[0, 15, 20, 30, 45], reason: 'heure d\'origine gardée');
      await _open(t, step: 15, initial: const TimeOfDay(hour: 9, minute: 0));
      expect(find.byKey(const ValueKey<String>('time667_minutes_15')), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('time667_minutes_05')), findsNothing);
      await pickTimeSheet667(t, 9, 45);
      await tapTimeSheetOk667(t);
      expect(_got, const TimeOfDay(hour: 9, minute: 45));
      await Banc667.close(t);
    });

    testWidgets('lecteur d\'écran : la feuille annonce l\'heure choisie, les roues ont un libellé', (t) async {
      final SemanticsHandle h = t.ensureSemantics();
      await _open(t, initial: const TimeOfDay(hour: 18, minute: 30));
      expect(find.bySemanticsLabel('Heure choisie : 18 h 30'), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp('^Heures')), findsWidgets);
      expect(find.bySemanticsLabel(RegExp('^Minutes')), findsWidgets);
      expect(find.bySemanticsLabel('Valider · 18 h 30'), findsOneWidget);
      final SemanticsNode hn = t.getSemantics(find.byKey(const ValueKey<String>('time667_hours')));
      expect(hn.label, 'Heures');
      expect(hn.value, '18');
      expect(hn.increasedValue, '19');
      final SemanticsNode mn = t.getSemantics(find.byKey(const ValueKey<String>('time667_minutes')));
      expect(mn.label, 'Minutes');
      expect(mn.value, '30');
      await Banc667.close(t);
      h.dispose();
    });
  });

  group('rendu', () {
    // (nom, langue, sombre, taille, texte, rôle, heure)
    final List<(String, Locale, bool, Size, double, String, TimeOfDay)> cas = <(String, Locale, bool, Size, double, String, TimeOfDay)>[
      ('clair_fr_owner', const Locale('fr', 'FR'), false, const Size(393, 852), 1, 'owner', const TimeOfDay(hour: 18, minute: 30)),
      ('sombre_fr_owner', const Locale('fr', 'FR'), true, const Size(393, 852), 1, 'owner', const TimeOfDay(hour: 18, minute: 30)),
      ('clair_fr_sitter', const Locale('fr', 'FR'), false, const Size(393, 852), 1, 'sitter', const TimeOfDay(hour: 9, minute: 0)),
      ('clair_fr_walker', const Locale('fr', 'FR'), false, const Size(393, 852), 1, 'walker', const TimeOfDay(hour: 15, minute: 0)),
      ('sombre_fr_walker', const Locale('fr', 'FR'), true, const Size(393, 852), 1, 'walker', const TimeOfDay(hour: 7, minute: 25)),
      ('320_sombre_de', const Locale('de', 'DE'), true, const Size(320, 568), 1, 'owner', const TimeOfDay(hour: 15, minute: 0)),
      ('320_clair_de_gros', const Locale('de', 'DE'), false, const Size(320, 568), 1.3, 'sitter', const TimeOfDay(hour: 12, minute: 0)),
      ('320_clair_fr_gros', const Locale('fr', 'FR'), false, const Size(320, 568), 1.3, 'owner', const TimeOfDay(hour: 18, minute: 30)),
      ('en_us_12h', const Locale('en', 'US'), false, const Size(393, 852), 1, 'owner', const TimeOfDay(hour: 18, minute: 30)),
      ('320_en_us_12h_gros', const Locale('en', 'US'), true, const Size(320, 568), 1.3, 'walker', const TimeOfDay(hour: 6, minute: 30)),
      for (final (String l, String c) in const <(String, String)>[('es', 'ES'), ('it', 'IT'), ('pt', 'PT'), ('pl', 'PL'), ('ko', 'KR'), ('ja', 'JP')])
        ('langue_$l', Locale(l, c), false, const Size(320, 568), 1, 'owner', const TimeOfDay(hour: 15, minute: 0)),
    ];
    for (final (String name, Locale loc, bool dark, Size size, double scale, String role, TimeOfDay at) in cas) {
      testWidgets('$name : rien ne déborde, aucun gris, lisible, aucune clé, bouton visible', (t) async {
        await _open(t, locale: loc, dark: dark, size: size, scale: scale, role: role, initial: at);
        expect(t.takeException(), isNull, reason: 'débordement');
        final Color base = dark ? D667.pageDark : D667.cream;
        expect(aplatsTernes667(t, base: base).map((g) => '$g').toSet(), isEmpty, reason: 'aplats gris');
        expect(textesPeuLisibles667(t, base: base), isEmpty, reason: 'contraste < 4,5');
        expect(motsCoupes667(t), isEmpty, reason: 'mot coupé');
        // Aucune clé brute.
        for (final Element e in find.byType(Text).evaluate()) {
          final String s = (e.widget as Text).data ?? '';
          expect(s.contains('dz667_'), isFalse, reason: 'clé visible : $s');
        }
        // « Valider » entièrement à l'écran, au-dessus de la marge du bas.
        final Rect ok = t.getRect(find.byKey(const ValueKey<String>('time667_ok')));
        expect(ok.bottom, lessThanOrEqualTo(size.height - (size.height < 700 ? 0 : 34) + 0.5), reason: 'bouton sous la barre');
        expect(ok.top, greaterThan(0));
        if (_out.isNotEmpty) await Banc667.shot(t, '$_out/heure_$name.png');
        await Banc667.close(t);
      });
    }
  });

  test('9 langues : toutes les clés du choix de l\'heure sont traduites, sans @ oublié', () {
    final Map<String, Map<String, String>> keys = AppTranslations().keys;
    const List<String> k = <String>[
      'tm_title', 'tm_morning', 'tm_noon', 'tm_after', 'tm_evening', 'tm_ok', 'tm_close', 'tm_hours', 'tm_minutes',
      'tm_ampm', 'tm_chosen',
    ];
    for (final String lang in const <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      final Map<String, String> m = keys.entries.firstWhere((MapEntry<String, Map<String, String>> e) => e.key.startsWith(lang)).value;
      for (final String key in k) {
        final String? v = m['dz667_$key'];
        expect(v, isNotNull, reason: '$lang/$key');
        expect(v!.trim(), isNotEmpty, reason: '$lang/$key');
      }
      expect(m['dz667_tm_chosen'], contains('@time'), reason: lang);
    }
    expect(keys.entries.firstWhere((e) => e.key.startsWith('fr')).value['dz667_tm_title'], 'À quelle heure ?');
  });
}
