// Raccords 657 — partie CARTE (raccords 3, 4 et 5) :
//   3 · heures affichées sur la PawMap et dans la publication d'une demande
//       dans la forme de la langue (`TimePhrase656`) ;
//   4 · plus d'émoji dans l'interface de la carte (icônes du kit), sauf les
//       pictogrammes DESSINÉS dans une épingle de carte (laissés exprès) ;
//   5 · distances affichées de la PawMap en miles / pieds pour un compte US,
//       texte d'avant partout ailleurs.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/pawspot_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/map_report_model.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/map/widgets/map_sheet_kit.dart';
import 'package:hopetsit/views/map/widgets/pawmap_alerts613.dart';
import 'package:hopetsit/views/map/widgets/pawmap_hours657.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/map/widgets/pawmap_report_pin613.dart';
import 'package:hopetsit/views/map/widgets/pawmap_units657.dart';

// Même détection que ~/hopetsit-social/outils_657/emo.py (le cœur ❤ en plus :
// suivi du sélecteur de variante, il s'affiche en émoji).
final RegExp _emoji = RegExp(
    '[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{231A}\u{231B}\u{23E9}-\u{23F3}\u{23F8}-\u{23FA}]',
    unicode: true);
const String _typo = '✓✔✕✖✗✘❯❮➜➔→✦✧★☆♥♡☎✉✎✏☐☑☒▶◀©®™➕➖✚';

/// Émojis d'une source, commentaires exclus (comme emo.py).
List<String> _emojiLines(String path) {
  final List<String> out = <String>[];
  final List<String> lines = File(path).readAsLinesSync();
  for (int i = 0; i < lines.length; i++) {
    final String l = lines[i];
    final String st = l.trim();
    if (st.startsWith('//') || st.startsWith('*')) continue;
    final RegExpMatch? c = RegExp(r'\s//\s').firstMatch(l);
    final String body = c == null ? l : l.substring(0, c.start);
    final Iterable<String> es = _emoji
        .allMatches(body)
        .map((RegExpMatch m) => m.group(0)!)
        .where((String e) => !_typo.contains(e));
    if (es.isNotEmpty) out.add('$path:${i + 1} ${es.join()}');
  }
  return out;
}

String _src(String path) => File(path).readAsStringSync();

void main() {
  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
  });
  tearDown(() => Units657.imperialForTests = null);

  group('raccord 5 — distances de la carte', () {
    test('hors impérial : le texte d\'avant, tel quel', () {
      expect(pawDistance657(0.35, '350 m', force: false), '350 m');
      expect(pawDistance657(1.2, '1,2 km', force: false), '1,2 km');
      expect(pawUnitsText657('40 m devant toi', force: false), '40 m devant toi');
    });

    test('impérial : pieds sous ~1 000 ft, miles au-delà', () {
      expect(pawImperialDistance657(0.040), '130 ft');
      expect(pawImperialDistance657(0.020), '65 ft');
      expect(pawImperialDistance657(0.001), '5 ft');
      expect(pawImperialDistance657(0.35), '0.2 mi');
      expect(pawImperialDistance657(1.2), '0.7 mi');
      expect(pawImperialDistance657(12), '7.5 mi');
      expect(pawDistance657(0.35, '350 m', force: true), '0.2 mi');
    });

    test('texte : mètres et kilomètres convertis, minutes intactes', () {
      expect(pawUnitsText657('40 m ahead of you', force: true), '130 ft ahead of you');
      expect(pawUnitsText657('get within 30 m (you\'re 120 m away)', force: true),
          'get within 100 ft (you\'re 390 ft away)');
      expect(pawUnitsText657('within 10 km', force: true), 'within 6.2 mi');
      expect(pawUnitsText657('4 min on foot', force: true), '4 min on foot');
      expect(pawUnitsText657('12 mi', force: true), '12 mi');
    });

    testWidgets('alerte en passant : « 130 ft ahead of you » pour un compte US',
        (WidgetTester t) async {
      PawPassingBanner613.silentForTests = true;
      Units657.imperialForTests = true;
      await t.pumpWidget(ScreenUtilInit(
        designSize: const Size(393, 852),
        builder: (_, __) => GetMaterialApp(
          translations: AppTranslations(),
          locale: const Locale('en', 'US'),
          home: Scaffold(
            body: PawPassingCard613(
              passing: const PawPassing613(id: 'r1', type: 'hazard', meters: 40, ahead: true),
              label: 'Hazard',
              icon: pawReportIcon657('hazard'),
              visibleFor: const Duration(milliseconds: 100),
            ),
          ),
        ),
      ));
      await t.pump(const Duration(milliseconds: 400));
      expect(find.text('130 ft ahead of you'), findsOneWidget);
      expect(find.byIcon(Icons.warning_rounded), findsOneWidget);
      await t.pump(const Duration(seconds: 1));
    });
  });

  group('raccord 4 — icônes du kit au lieu des émojis', () {
    test('une icône DIFFÉRENTE par type de signalement', () {
      final Map<IconData, String> seen = <IconData, String>{};
      for (final String type in ReportTypes.all) {
        if (type == ReportTypes.other) continue;
        final IconData i = pawReportIcon657(type);
        expect(i, isNot(Icons.place_rounded), reason: type);
        expect(seen.containsKey(i), isFalse, reason: '$type = ${seen[i]}');
        seen[i] = type;
      }
    });

    test('PawSpot : l\'icône d\'un type = celle de son épingle', () {
      for (final String t in <String>[...PawSpotTypes.all, 'inconnu']) {
        expect(PawSpotTypes.icon(t), PawMapLegend.spotIcon(t), reason: t);
      }
    });

    test('monnaie du premier écran : symbole, sans émoji', () {
      expect(moneySymbol650('US'), r'$');
      expect(moneySymbol650('FR'), '€');
      expect(moneySymbol650('KR'), '₩');
      expect(moneyKind650('GB'), 'pound');
    });

    testWidgets('titre de feuille et état vide : l\'ancien émoji devient une icône',
        (WidgetTester t) async {
      await t.pumpWidget(ScreenUtilInit(
        designSize: const Size(393, 852),
        builder: (_, __) => GetMaterialApp(
          home: Scaffold(
            body: Column(children: const <Widget>[
              MapSheetTitle(title: 'Titre', emoji: '\u{1F43E}'),
              MapEmptyBlock(
                  icon: Icons.shield_outlined, badge: Icons.pets_rounded, title: 'Vide'),
            ]),
          ),
        ),
      ));
      await t.pump(const Duration(milliseconds: 50));
      expect(t.takeException(), isNull);
      expect(find.byIcon(Icons.pets_rounded), findsNWidgets(2));
      expect(find.text('\u{1F43E}'), findsNothing);
    });

    test('aucun émoji dans les fichiers de la carte (épingles exceptées)', () {
      final List<String> files = <String>[
        ...Directory('lib/views/map')
            .listSync(recursive: true)
            .whereType<File>()
            .map((File f) => f.path)
            .where((String p) => p.endsWith('.dart')),
        'lib/controllers/quick_request649.dart',
        'lib/controllers/publish_reservation_request_controller.dart',
        'lib/controllers/pawspot_controller.dart',
        'lib/controllers/pets_map_controller.dart',
        'lib/controllers/choose_service_controller.dart',
        'lib/models/map_poi_model.dart',
      ];
      final List<String> found = <String>[
        for (final String f in files) ..._emojiLines(f),
      ];
      expect(found, isEmpty, reason: found.join('\n'));
    });

    test('épingles : les émojis restants ne servent qu\'au dessin de la carte', () {
      // Signalements : uniquement dans ReportTypes.emoji (épingle 613).
      final String model = _src('lib/models/map_report_model.dart');
      final int a = model.indexOf('static String emoji(String t)');
      final int b = model.indexOf('\n  }\n', a);
      expect(a, greaterThan(0));
      final String outside = model.substring(0, a) + model.substring(b);
      expect(_emoji.hasMatch(outside.split('\n').where((String l) => !l.trim().startsWith('//')).join('\n')),
          isFalse);
      // … et ReportTypes.emoji n'a plus qu'un appelant : l'épingle.
      final String screen = _src('lib/views/map/paw_map_screen.dart');
      expect('ReportTypes.emoji('.allMatches(screen).length, 1);
      expect(screen.contains('pawBuildReportPin613(type, ReportTypes.emoji(type)'), isTrue);
      // Marqueurs d'amis : seul le chien de secours (aucun chien dans le kit).
      expect(_emojiLines('lib/services/friend_marker_service.dart').length, 1);
    });
  });

  group('raccord 3 — heures affichées', () {
    test('heures d\'une demande sur la carte, forme de la langue', () {
      expect(pawHoursLabel657('08:00', '12:30', lang: 'fr'), '8 h – 12 h 30');
      expect(pawHoursLabel657('08:00', '12:30', lang: 'en'), '8:00 AM – 12:30 PM');
      expect(pawHoursLabel657('8h00', '14:00', lang: 'de'), '8:00 Uhr – 14:00 Uhr');
      expect(pawHoursLabel657('', '', lang: 'fr'), '');
      expect(pawHoursLabel657('nimporte', null, lang: 'fr'), '');
    });

    test('publication d\'une demande : l\'heure affichée passe par TimePhrase656', () {
      final String c = _src('lib/controllers/publish_reservation_request_controller.dart');
      expect(c.contains('String _formatTime(TimeOfDay t) => TimePhrase656.clock(t.hour, t.minute);'),
          isTrue);
      expect(c.contains("'h:mm a'"), isFalse);
      // Le brouillon garde son « HH:mm » (ce n'est pas un affichage).
      expect(c.contains("'\${t.hour.toString().padLeft(2, '0')}:"), isTrue);
    });

    test('fiche d\'un lieu et date d\'un signalement : plus d\'ancien format', () {
      final String sheet = _src('lib/views/map/widgets/create_report_sheet.dart');
      expect(sheet.contains("'dd/MM HH:mm'"), isFalse);
      expect(sheet.contains('TimePhrase656.atDate('), isTrue);
      final String screen = _src('lib/views/map/paw_map_screen.dart');
      expect(screen.contains('DateFormat.Hm('), isFalse);
      expect(screen.contains('String hm(DateTime d) => TimePhrase656.clock(d.hour, d.minute);'),
          isTrue);
      // Le créneau ENVOYÉ au serveur (« 8:00 AM ») n'est pas touché.
      expect(screen.contains("\${ls.hour < 12 ? 'AM' : 'PM'}"), isTrue);
    });
  });
}
