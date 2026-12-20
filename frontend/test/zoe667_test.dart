// 667 (ZOE, 15/12/2026) — défauts relevés par PAM sur les captures de la
// série 667, corrigés pour le build du jeudi 17/12. Un groupe par défaut.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/utils/slot663.dart' show hoursText671;
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/map/paw_map_screen.dart'
    show pawMapTopIsDark667, pawMapTopVeil667;
import 'package:hopetsit/views/pet_owner/pet_profile/pet_profile_screen.dart';

import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/map/widgets/pawmap_friends610.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/views/map/widgets/pawmap_sheets.dart';
import 'package:hopetsit/widgets/quick_walk_button_3110.dart' show kQuickWalkCanvas0311, kQuickWalkSize3110;
import 'package:flutter/rendering.dart' show RenderParagraph;

import 'gris667_rendu.dart';
import 'lotd_harness.dart';

Widget _themed(Widget home, {bool dark = false, String lang = 'fr'}) {
  return ScreenUtilInit(
    designSize: const Size(393, 852),
    builder: (_, __) => GetMaterialApp(
      debugShowCheckedModeBanner: false,
      translations: AppTranslations(),
      locale: Locale(lang),
      fallbackLocale: const Locale('en'),
      theme: AppTheme662.light(fonts: false),
      darkTheme: AppTheme662.dark(fonts: false),
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      home: home,
    ),
  );
}

void _phone(WidgetTester tester, {double width = 393, double height = 852}) {
  tester.view.physicalSize = Size(width, height);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

PetModel _pet(String category) => PetModel.fromJson(<String, dynamic>{
      '_id': 'pet_$category',
      'petName': 'Rex',
      'breed': 'Croisé',
      'category': category,
      'gender': 'male',
      'age': 3,
      'weight': '12',
      'height': '50',
      'vaccinationStatus': 'up_to_date',
      'bio': 'Rex adore les longues promenades au parc et les câlins.',
      'currentTreatments': 'Aucun traitement en cours.',
      'medicationAllergies': 'Allergie au poulet.',
      'foodRestrictions': 'Croquettes sans céréales.',
      'characterTraits': <String>['playful', 'calm'],
      'particularities': <String>['Peur de l\'orage'],
      'habits': <String, dynamic>{'likes': 'Les balles', 'dislikes': 'Les chats'},
      'avatar': <String, dynamic>{'url': ''},
    });

// Messages de conversation réels (série de captures 667 de PAM) et réponses
// courtes : « Translate » ne doit JAMAIS apparaître sous un message déjà dans
// la langue de l'app, et doit rester sous un message d'une autre langue.
const Map<String, List<String>> _chat667 = <String, List<String>>{
  'fr': <String>[
    'Bonjour Camille ! Rex a l\'air adorable. Je suis libre du 26 au 29 décembre.',
    'Bonjour Inès, super ! Il a besoin de deux balades par jour, ça te va ?',
    'Parfait, j\'habite à deux pas du bois de Boulogne. Il va adorer !',
    'Génial. Il mange à 8 h et à 19 h, je te laisse ses croquettes.',
    'Noté ! Je t\'envoie des photos tous les jours.',
    'Merci Inès, ça me rassure beaucoup.',
    'Bonjour Camille ! Lundi à 10 h, ça te convient pour la promenade de Rex ?',
    'Bonjour Paul, parfait ! Rendez-vous à l\'entrée du jardin du Ranelagh.',
    'Il tire un peu au début, puis il se calme.',
    'Pas de souci, j\'ai l\'habitude. Je prends de l\'eau et une gamelle.',
    'Super. Je t\'envoie une photo pendant la balade.',
    'Merci beaucoup, à lundi !',
    'Parfait, à demain !',
    'Super, merci beaucoup !',
    'Génial, je suis libre samedi',
    'D\'accord, ça marche',
    'Pas de souci, j\'arrive à 10 h',
  ],
  'en': <String>[
    'Hi Emily! Cooper looks adorable. I\'m free from December 26 to 29.',
    'Hi Olivia, great! He needs two walks a day, does that work for you?',
    'Perfect, I live right by Bicentennial Park. He\'s going to love it!',
    'Awesome. He eats at 8 am and 7 pm, I\'ll leave his food with you.',
    'Got it! I\'ll send you photos every day.',
    'Thanks Olivia, that really puts my mind at ease.',
    'Hi Emily! Does Monday at 10 am work for Cooper\'s walk?',
    'Hi Jake, perfect! Let\'s meet at the Bicentennial Park main entrance.',
    'Just so you know, he pulls on the leash for the first few minutes.',
    'No worries, I\'m used to it. I\'ll bring water and a bowl.',
    'Great. I\'ll send you a photo during the walk.',
    'Thanks so much, see you Monday!',
    'Perfect, see you soon!',
    'Sounds good to me',
    'Great, thanks so much!',
    'No worries, I\'ll be there at 10',
    'Perfect, I live right by the park. He\'s going to love it!',
    'Awesome, see you Monday',
    'Got it!',
    'Sure, works for me',
  ],
  'es': <String>[
    '¡Hola Camille! Rex parece adorable. Estoy libre del 26 al 29 de diciembre.',
    'Hola Inès, ¡genial! Necesita dos paseos al día, ¿te va bien?',
    'Perfecto, vivo muy cerca del Bois de Boulogne y el paseo le va a encantar.',
    'Estupendo. Come a las 8 y a las 19 h, te dejo su pienso.',
    '¡Anotado! Te mando fotos todos los días.',
    'Gracias Inès, qué tranquilidad.',
    '¡Hola Camille! ¿Te va bien el lunes a las 10 para el paseo de Rex?',
    'Hola Paul, ¡perfecto! Quedamos en la entrada del jardín del Ranelagh.',
    'Al principio tira un poco de la correa, pero se calma muy rápido.',
    'No pasa nada, estoy acostumbrado. Llevaré agua y un cuenco.',
    'Genial. Te mando una foto durante el paseo.',
    'Muchas gracias, ¡hasta el lunes!',
    '¡Perfecto, hasta mañana!',
    'Vale, nos vemos el lunes',
    'Genial, muchas gracias',
    'Sin problema, llego a las 10',
  ],
  'de': <String>[
    'Hallo Camille! Rex ist so süß. Ich habe vom 26. bis 29. Dezember Zeit.',
    'Hallo Inès, super! Er braucht zwei Gassirunden am Tag, passt das?',
    'Perfekt, ich wohne nah am Bois de Boulogne. Das ist sein Paradies!',
    'Toll. Er frisst um 8 und um 19 Uhr, ich gebe dir sein Futter mit.',
    'Notiert! Ich schicke dir jeden Tag Fotos.',
    'Danke Inès, das beruhigt mich.',
    'Hallo Camille! Passt dir Montag um 10 Uhr für den Spaziergang mit Rex?',
    'Hallo Paul, perfekt! Treffpunkt am Eingang zum Jardin du Ranelagh.',
    'Am Anfang zieht er ein bisschen, dann wird er ruhig.',
    'Kein Problem, das kenne ich. Ich nehme Wasser und einen Napf mit.',
    'Super. Ich schicke dir unterwegs ein Foto.',
    'Vielen Dank, wir freuen uns auf Montag!',
    'Perfekt, bis morgen!',
    'Alles klar, danke dir',
    'Super, ich freue mich',
    'Kein Problem, ich bin um 10 Uhr da',
  ],
  'it': <String>[
    'Ciao Camille! Rex sembra adorabile. Sono libera dal 26 al 29 dicembre.',
    'Ciao Inès, che bello! Servono due passeggiate al giorno, va bene?',
    'Perfetto, abito vicino al Bois de Boulogne. È il posto per lui!',
    'Ottimo. Mangia alle 8 e alle 19, ti lascio le sue crocchette.',
    'Segnato! Ti mando le foto e le notizie ogni giorno.',
    'Grazie Inès, sono più tranquilla.',
    'Ciao Camille! Lunedì alle 10 ti va bene per la passeggiata di Rex?',
    'Ciao Paul, perfetto! Ci vediamo all\'ingresso del giardino del Ranelagh.',
    'All\'inizio tira un po\' il guinzaglio, poi è molto tranquillo.',
    'Nessun problema, lo conosco bene. Vengo con acqua e una ciotola.',
    'Ottimo. Ti mando una foto durante la passeggiata.',
    'Grazie mille, a lunedì! Il cane ti aspetta.',
    'Perfetto, a domani!',
    'Va bene, grazie mille',
    'Ottimo, ci vediamo lunedì',
    'Nessun problema, arrivo alle 10',
  ],
  'pt': <String>[
    'Olá Camille! O Rex parece adorável. Estou livre de 26 a 29 de dezembro.',
    'Olá Inès, que bom! Ele precisa de dois passeios por dia, pode ser?',
    'Perfeito, moro a dois passos do Bois de Boulogne. Ele vai adorar!',
    'Ótimo. Ele come às 8 h e às 19 h, deixo-te a ração dele.',
    'Anotado! Envio-te fotos todos os dias.',
    'Obrigada Inès, fico descansada.',
    'Olá Camille! Segunda às 10 h dá-te jeito para o passeio do Rex?',
    'Olá Paul, perfeito! Encontramo-nos à entrada do jardim do Ranelagh.',
    'No início ele puxa a trela, mas depois fica muito calmo.',
    'Não faz mal, estou habituado. Levo água e uma taça.',
    'Ótimo. Envio-te uma foto durante o passeio.',
    'Muito obrigada, até segunda!',
    'Perfeito, até amanhã!',
    'Combinado, obrigada',
    'Ótimo, até segunda',
    'Sem problema, chego às 10',
  ],
  'pl': <String>[
    'Świetnie, do jutra!',
    'Dzięki, do zobaczenia',
    'Super, dziękuję bardzo',
    'Nie ma problemu, będę o 10',
  ],
};

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    Get.testMode = true;
    for (final String l in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      await initializeDateFormatting(l);
    }
    // Vraies polices de l'app (mesures de largeur réalistes : pilule, en-tête).
    const Map<String, String> weights = <String, String>{
      'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
    };
    for (final String fam in <String>['Inter', 'Poppins']) {
      for (final String face in weights.keys) {
        final File f = File('assets/fonts/$fam-$face.ttf');
        if (!f.existsSync()) continue;
        final Uint8List bytes = f.readAsBytesSync();
        for (final String n in <String>['${fam}_${weights[face]}', fam]) {
          await (FontLoader(n)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
        }
      }
    }
  });

  // ───────────────────────── 1 · heure du téléphone ─────────────────────────
  group('1 · heure lisible (iOS ET Android, une seule règle)', () {
    test('fond clair → heure foncée ; fond coloré ou sombre → heure blanche', () {
      const List<Color> pale = <Color>[
        Color(0xFFFFFAF1), // crème de la carte
        Color(0xFFFFF4EE), // fond propriétaire
        Color(0xFFEFF5FF), // carte gardien
        Color(0xFFF1FFF7), // carte promeneur
      ];
      const List<Color> colored = <Color>[
        Color(0xFFE53715), Color(0xFFF5551A), Color(0xFFFD6D1C), // orange
        Color(0xFF2B6AFD), Color(0xFF2563EB), // bleu
        Color(0xFF078A3C), Color(0xFF16A34A), // vert
        Color(0xFF210702), Color(0xFF0B1222), // fonds sombres
      ];
      for (final Color c in pale) {
        final SystemUiOverlayStyle s = StatusBar667.forBackground(c);
        expect(s.statusBarIconBrightness, Brightness.dark, reason: '$c');
        expect(s.statusBarBrightness, Brightness.light, reason: '$c (iOS)');
      }
      for (final Color c in colored) {
        final SystemUiOverlayStyle s = StatusBar667.forBackground(c);
        expect(s.statusBarIconBrightness, Brightness.light, reason: '$c');
        expect(s.statusBarBrightness, Brightness.dark, reason: '$c (iOS)');
      }
      expect(StatusBar667.colored().statusBarBrightness, Brightness.dark);
    });

    testWidgets('page ordinaire : suit le thème clair / sombre', (tester) async {
      for (final bool dark in <bool>[false, true]) {
        late SystemUiOverlayStyle got;
        await tester.pumpWidget(_themed(Builder(builder: (c) {
          got = StatusBar667.page(c);
          return const SizedBox();
        }), dark: dark));
        await tester.pumpAndSettle(); // le thème passe en fondu (AnimatedTheme)
        expect(got.statusBarIconBrightness, dark ? Brightness.light : Brightness.dark);
        expect(got.statusBarBrightness, dark ? Brightness.dark : Brightness.light);
      }
    });

    test('PawMap : carte de nuit ou satellite → heure blanche, voile assorti', () {
      expect(pawMapTopIsDark667(night: false, satellite: false), isFalse);
      expect(pawMapTopIsDark667(night: true, satellite: false), isTrue);
      expect(pawMapTopIsDark667(night: false, satellite: true), isTrue);
      expect(StatusBar667.isPale(pawMapTopVeil667(false)), isTrue);
      expect(StatusBar667.isPale(pawMapTopVeil667(true)), isFalse);
    });

    test('garde-fou : tout style de barre d\'état écrit dans lib/ pose iOS ET Android', () {
      final List<String> bad = <String>[];
      for (final FileSystemEntity e in Directory('lib').listSync(recursive: true)) {
        if (e is! File || !e.path.endsWith('.dart')) continue;
        final String src = e.readAsStringSync();
        for (final Match m in RegExp(r'SystemUiOverlayStyle\(').allMatches(src)) {
          // Contenu de l'appel (parenthèses équilibrées).
          int depth = 0, i = m.end - 1;
          for (; i < src.length; i++) {
            if (src[i] == '(') depth++;
            if (src[i] == ')' && --depth == 0) break;
          }
          final String body = src.substring(m.end, i);
          final bool android = body.contains('statusBarIconBrightness');
          final bool ios = body.contains('statusBarBrightness');
          if (android != ios) {
            final int line = '\n'.allMatches(src.substring(0, m.start)).length + 1;
            bad.add('${e.path}:$line');
          }
        }
      }
      expect(bad, isEmpty, reason: 'un seul des deux champs posé :\n${bad.join('\n')}');
    });
  });

  // ─────────────────────── 4 · gris de la fiche animal ───────────────────────
  group('4 · fiche animal sans gris (écran RENDU, 3 profils, clair / sombre)', () {
    tearDown(() => AppColors.activeRoleOverride = null);

    for (final String role in <String>['owner', 'sitter', 'walker']) {
      for (final bool dark in <bool>[false, true]) {
        testWidgets('$role ${dark ? 'sombre' : 'clair'} : aucun aplat terne', (tester) async {
          _phone(tester, height: 2400);
          AppColors.activeRoleOverride = role;
          final List<String> found = <String>[];
          for (final String cat in <String>['Dog', 'Cat', 'Bird', 'Rabbit', 'Horse', 'Reptile']) {
            // Une clé par animal : sinon l'état (et l'espèce) de l'écran précédent est gardé.
            await tester.pumpWidget(_themed(PetProfileScreen(key: ValueKey<String>('$role$dark$cat'), pet: _pet(cat)), dark: dark));
            await tester.pump(const Duration(milliseconds: 80));
            for (final String tab in <String>['about', 'health', 'habits']) {
              final Finder t = find.byKey(ValueKey<String>('booking_tab_$tab'));
              if (t.evaluate().isNotEmpty) {
                await tester.tap(t);
                await tester.pump(const Duration(milliseconds: 300));
              }
              final Color base = dark ? AppColors.scaffoldDarkForRole() : AppColors.scaffoldLightForRole();
              for (final AplatTerne667 a in aplatsTernes667(tester, base: base)) {
                found.add('$cat/$tab : $a');
              }
            }
          }
          expect(tester.takeException(), isNull);
          expect(found, isEmpty, reason: found.toSet().join('\n'));
        });
      }
    }
  });

  // ──────────────── 5 · anglais américain, guillemets, « Translate » ─────────
  group('5 · « Translate » seulement quand le message est dans une autre langue', () {
    test('message dans ma langue : pas de bouton (9 langues, phrases courtes)', () {
      final List<String> wrong = <String>[];
      _chat667.forEach((String lang, List<String> msgs) {
        for (final String m in msgs) {
          if (!sameLanguage651(m, lang)) wrong.add('$lang : $m');
        }
      });
      expect(sameLanguage651('안녕하세요, 내일 가능합니다', 'ko'), isTrue);
      expect(sameLanguage651('こんにちは、明日大丈夫です', 'ja'), isTrue);
      expect(wrong, isEmpty, reason: wrong.join('\n'));
    });

    test('message d\'une autre langue : le bouton reste', () {
      final List<String> wrong = <String>[];
      _chat667.forEach((String lang, List<String> msgs) {
        for (final String app in _chat667.keys) {
          if (app == lang) continue;
          for (final String m in msgs) {
            if (sameLanguage651(m, app)) wrong.add('$lang lu dans l\'app $app : $m');
          }
        }
        for (final String m in msgs) {
          expect(sameLanguage651(m, 'ko'), isFalse);
          expect(sameLanguage651(m, 'ja'), isFalse);
        }
      });
      expect(wrong, isEmpty, reason: wrong.join('\n'));
      expect(sameLanguage651('OK 👍', 'fr'), isFalse); // rien pour décider
    });
  });

  group('5 · guillemets de la langue', () {
    test('quote667 : « » en français seulement', () {
      expect(quote667('Salut', 'fr'), '«\u00A0Salut\u00A0»');
      expect(quote667('Hi', 'en'), '“Hi”');
      expect(quote667('Hallo', 'de'), '„Hallo“');
      expect(quote667('Cześć', 'pl'), '„Cześć”');
      expect(quote667('こんにちは', 'ja'), '「こんにちは」');
      expect(quote667('안녕', 'ko'), '“안녕”');
      for (final String l in <String>['es', 'it', 'pt']) {
        expect(quote667('Hola', l), '«Hola»');
      }
    });

    test('traductions : pas de « » hors fr/es/it/pt, sans espaces en es/it/pt', () {
      final Map<String, Map<String, String>> k = AppTranslations().keys;
      final List<String> bad = <String>[];
      for (final String loc in <String>['en_US', 'de_DE', 'pl_PL', 'ko_KR', 'ja_JP']) {
        k[loc]!.forEach((String key, String v) {
          if (v.contains('«') || v.contains('»')) bad.add('$loc $key');
        });
      }
      for (final String loc in <String>['es_ES', 'it_IT', 'pt_PT']) {
        k[loc]!.forEach((String key, String v) {
          if (RegExp('«[ \u00a0\u202f]|[ \u00a0\u202f]»').hasMatch(v)) bad.add('$loc $key');
        });
      }
      expect(bad, isEmpty, reason: bad.join('\n'));
    });

    test('anglais : orthographe américaine', () {
      final RegExp brit = RegExp(
          r'\b(neighbours?|neighbourhoods?|colours?|favourites?|centres?|customis\w*|authoris\w*|honour|metres?|cancell(ed|ing)|e-mails?|postcode|Tick the)\b',
          caseSensitive: false);
      final List<String> bad = <String>[];
      AppTranslations().keys['en_US']!.forEach((String key, String v) {
        final Match? m = brit.firstMatch(v);
        if (m != null) bad.add('$key : ${m.group(0)}');
      });
      expect(bad, isEmpty, reason: bad.join('\n'));
    });
  });

  // ────────────── 6 · « Ma position » alignée sur les lignes d'amis ──────────────
  group('6 · feuille « En direct maintenant » : « Ma position » alignée', () {
    for (final double w in <double>[320, 393]) {
      for (final String? following in <String?>[null, 'a']) {
        testWidgets('$w px, ${following == null ? 'personne suivi' : 'Kathy suivie'}', (t) async {
          lotdPhone(t, width: w, height: 520);
          await t.pumpWidget(lotdApp(Scaffold(body: Padding(
            padding: const EdgeInsets.all(12),
            child: PawLiveNowSheet610(
              now: DateTime(2026, 12, 14, 15),
              entries: <PawLiveNowEntry610>[
                PawLiveNowEntry610(id: 'a', name: 'Kathy', role: 'owner', since: DateTime(2026, 12, 14, 14, 48)),
              ],
              followingId: following,
              onPick: (_) {},
              onMe: () {},
            ),
          ))));
          await lotdSettle(t);
          expect(t.takeException(), isNull);
          final Rect friend = t.getRect(find.byKey(const ValueKey<String>('pm610_live_a')));
          final Rect me = t.getRect(find.byKey(const ValueKey<String>('live667_me')));
          expect(me.left, friend.left);
          expect(me.width, friend.width);
          expect(me.height, closeTo(friend.height, 0.01));
          // Le nom commence au même x, le rond a la même taille et le même centre.
          final Rect kathy = t.getRect(find.text('Kathy'));
          final Rect mine = t.getRect(find.descendant(
              of: find.byKey(const ValueKey<String>('live667_me')), matching: find.text('live667_me'.tr)));
          expect(mine.left, kathy.left);
          final Rect dot = t.getRect(find.byKey(const ValueKey<String>('live667_me_dot')));
          expect(dot.size, const Size(36, 36));
          expect(dot.left - me.left, closeTo(4, 0.01));
          expect(dot.center.dy - me.top, closeTo(me.height / 2, 0.5));
        });
      }
    }
  });

  // ───────── 7 · pilule de l'ami suivi : ne touche aucun bouton ─────────
  group('7 · pilule de l\'ami suivi : jamais sur un rond « Balade »', () {
    const Map<String, Locale> locs = <String, Locale>{
      'fr': Locale('fr', 'FR'), 'en': Locale('en', 'US'), 'es': Locale('es', 'ES'),
      'de': Locale('de', 'DE'), 'it': Locale('it', 'IT'), 'pt': Locale('pt', 'PT'),
      'ko': Locale('ko', 'KR'), 'ja': Locale('ja', 'JP'), 'pl': Locale('pl', 'PL'),
    };

    test('bornes : à 8 px au moins du cadre de chaque rond', () {
      const double w = 320;
      final Rect right = Rect.fromCenter(center: const Offset(w - 15 - 31, 0), width: kQuickWalkCanvas0311, height: kQuickWalkCanvas0311);
      final Rect left = Rect.fromCenter(center: const Offset(15 + 31, 0), width: kQuickWalkCanvas0311, height: kQuickWalkCanvas0311);
      final sides = pawFollowPillSides667(screenWidth: w, baseLeft: 58, baseRight: 50, obstacles: <Rect>[left, right]);
      expect(sides.left, closeTo(left.right + 8, 0.001));
      expect(w - sides.right, closeTo(right.left - 8, 0.001));
      final none = pawFollowPillSides667(screenWidth: w, baseLeft: 58, baseRight: 50);
      expect(none.left, 58);
      expect(none.right, 50);
    });

    for (final double w in <double>[320, 393]) {
      for (final bool both in <bool>[false, true]) {
        for (final String lang in locs.keys) {
          testWidgets('$lang à $w px, ${both ? 'deux ronds' : 'un rond'} : texte entier, aucun contact', (t) async {
            const double h = 700;
            lotdPhone(t, width: w, height: h);
            final double k = w / 393;
            // Même géométrie que la PawMap (mesures du 15/12) : rond centré sous
            // sa barre (46 de large), cadre complet ; barres au-dessus des ronds.
            const double barW = 46, qwBottom = 100;
            final double inset = (12 * k + (barW - kQuickWalkSize3110) / 2).clamp(4, 99).toDouble();
            final double walksTop = qwBottom + kQuickWalkSize3110 + (kQuickWalkCanvas0311 - kQuickWalkSize3110) / 2;
            final double cy = h - qwBottom - kQuickWalkSize3110 / 2;
            final List<Rect> walks = <Rect>[
              if (both) Rect.fromCenter(center: Offset(inset + kQuickWalkSize3110 / 2, cy), width: kQuickWalkCanvas0311, height: kQuickWalkCanvas0311),
              Rect.fromCenter(center: Offset(w - inset - kQuickWalkSize3110 / 2, cy), width: kQuickWalkCanvas0311, height: kQuickWalkCanvas0311),
            ];
            final List<Rect> bars = <Rect>[
              Rect.fromLTWH(12 * k, h - walksTop - 6 - 320, barW, 320),
              Rect.fromLTWH(w - 12 * k - barW, h - walksTop - 6 - 320, barW, 320),
            ];
            final place = pawFollowPillPlace667(
              screenWidth: w, baseLeft: 72 * k, baseRight: 62 * k,
              bottom: qwBottom + 22, walks: walks, walksTop: walksTop, bars: bars);
            await t.pumpWidget(lotdApp(Scaffold(
              body: Stack(children: <Widget>[
                Positioned(
                  left: place.left,
                  right: place.right,
                  bottom: place.bottom,
                  child: Center(
                    child: Builder(builder: (_) => PawMapFollowPill(
                      name: 'Paul Mercier',
                      avatar: '',
                      role: 'walker',
                      state: PawFollowState.live,
                      agoLabel: 'pawmap_time_just_now'.tr,
                      onTap: () {},
                    )),
                  ),
                ),
              ]),
            ), locale: locs[lang]!));
            await lotdSettle(t);
            expect(t.takeException(), isNull);
            final Rect pill = t.getRect(find.byKey(const ValueKey<String>('pawmap_follow_pill')));
            for (final Rect r in <Rect>[...walks, ...bars]) {
              expect(pill.overlaps(r.inflate(7.9)), isFalse, reason: '$pill touche $r');
            }
            // L'état et « à l'instant » sont affichés en entier (pas de « … »).
            for (final RenderParagraph p in t.renderObjectList<RenderParagraph>(find.descendant(
                of: find.byKey(const ValueKey<String>('pawmap_follow_pill')), matching: find.byType(RichText)))) {
              final String text = p.text.toPlainText();
              if (text == 'Paul Mercier') continue;
              expect(p.didExceedMaxLines, isFalse, reason: '$lang : « $text » coupé');
            }
          });
        }
      }
    }
  });

  // ─────────── 2 · en-tête de conversation : jamais coupé net ───────────
  group('2 · en-tête de conversation (animal · service · créneau)', () {
    const Map<String, Locale> locs = <String, Locale>{
      'fr': Locale('fr', 'FR'), 'en': Locale('en', 'US'), 'es': Locale('es', 'ES'),
      'de': Locale('de', 'DE'), 'it': Locale('it', 'IT'), 'pt': Locale('pt', 'PT'),
      'ko': Locale('ko', 'KR'), 'ja': Locale('ja', 'JP'), 'pl': Locale('pl', 'PL'),
    };
    Map<String, dynamic> ctx() => <String, dynamic>{
          'conversationId': 'c1',
          'context': <String, dynamic>{
            'applicationId': 'a1',
            'postId': 'p1',
            'providerRole': 'sitter',
            'serviceType': 'pet_sitting',
            'slot': <String, dynamic>{
              'startDay': '2026-12-26', 'endDay': '2026-12-29',
              'timeFrom': '10:00', 'timeTo': '18:30', 'timeSlot': '', 'tbd': false,
            },
            'applicationStatus': 'pending',
            'price': <String, dynamic>{'amount': 120, 'currency': 'EUR', 'feesIncluded': true},
            'offer': null,
            'state': 'application_waiting_owner',
            'awaiting': 'owner',
            'viewerSide': 'provider',
            'petNames': <String>['Hélios', 'Mia'],
            'petPhoto': '',
            'others': 0,
          },
        };
    for (final double w in <double>[320, 393]) {
      for (final String lang in locs.keys) {
        testWidgets('$lang à $w px', (t) async {
          lotdPhone(t, width: w, height: 700);
          await t.pumpWidget(lotdApp(Scaffold(
            body: ChatContextBar0812(
              conversationId: 'c1',
              peerName: 'Inès Durand',
              accent: const Color(0xFF2563EB),
              fetcher: (_) async => ctx(),
            ),
          ), locale: locs[lang]!));
          await t.pump();
          await t.pump(const Duration(milliseconds: 50));
          expect(t.takeException(), isNull);
          expect(find.byKey(const Key('chat0812_context_bar')), findsOneWidget);
          final List<String> shown = <String>[];
          for (final String key in <String>['chat0812_summary', 'chat667_summary_slot']) {
            final Finder f = find.byKey(Key(key));
            if (f.evaluate().isEmpty) continue;
            for (final RenderParagraph p in t.renderObjectList<RenderParagraph>(
                find.descendant(of: f, matching: find.byType(RichText)))) {
              final String text = p.text.toPlainText();
              shown.add(text);
              expect(p.didExceedMaxLines, isFalse, reason: '$lang : « $text » coupé');
              expect(text.trim().endsWith('·'), isFalse, reason: '$lang : « $text »');
            }
          }
          // Le créneau est visible en entier, quelle que soit la langue.
          expect(shown.join(' '), contains(hoursText671('10:00', '18:30', lang))); // 671 — heures dans la forme de la langue
          await t.pump(const Duration(seconds: 5));
        });
      }
    }
  });

  // ─────────── 9 · « Request failed (500) » jamais à l'écran ───────────
  group('9 · erreurs du serveur : phrase simple et traduite', () {
    test('textes techniques reconnus, messages lisibles laissés tels quels', () {
      expect(rawErrorKey667('Request failed (500)'), 'fixes576_err_server');
      expect(rawErrorKey667('Request failed (502)'), 'fixes576_err_server');
      expect(rawErrorKey667('Request failed (404)'), 'fixes576_err_not_found');
      expect(rawErrorKey667('Exception: Request failed (503)'), 'fixes576_err_server');
      expect(rawErrorKey667('ApiException(statusCode: 500, message: Request failed (500), details: null)'),
          'fixes576_err_server');
      expect(rawErrorKey667('ApiException(statusCode: 409, message: Conflict, details: {code: X})'),
          'fixes576_err_conflict');
      expect(rawErrorKey667('<!DOCTYPE html><html><body>Bad Gateway</body></html>'), 'fixes576_err_server');
      expect(rawErrorKey667('SocketException: Failed host lookup: api.hopetsit.com'), 'fixes576_err_network');
      expect(rawErrorKey667('NetworkUnreachableException(no route)'), 'fixes576_err_network');
      expect(rawErrorKey667('TimeoutException after 0:00:30.000000: Future not completed'), 'fixes576_err_timeout');
      expect(rawErrorKey667("type 'Null' is not a subtype of type 'String'"), 'fixes576_err_generic');
      for (final String ok in <String>['', 'Ta carte a été refusée.', 'common_error', 'Request failed', 'Erreur']) {
        expect(rawErrorKey667(ok), isNull, reason: ok);
      }
    });

    for (final String lang in <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      testWidgets('$lang : bandeau et écran d\'erreur traduits', (t) async {
        await t.pumpWidget(_themed(const Scaffold(body: SizedBox()), lang: lang));
        await t.pump();
        final String expected = AppTranslations().keys.entries
            .firstWhere((e) => e.key.startsWith(lang))
            .value['fixes576_err_server']!;
        CustomSnackbar.debugResetBannerDedupe();
        CustomSnackbar.showError(title: 'common_error'.tr, message: 'Request failed (500)');
        await t.pump();
        await t.pump(const Duration(milliseconds: 400));
        expect(find.text('Request failed (500)'), findsNothing);
        expect(find.text(expected), findsOneWidget);
        // 670 — un échec reste affiché : la croix le ferme.
        await t.pump(const Duration(milliseconds: 400));
        await t.tap(find.byKey(const ValueKey<String>('banner670_close')));
        await t.pump();
        await t.pump(const Duration(milliseconds: 600));
        await t.pumpWidget(_themed(Scaffold(body: BookingErrorState(
          message: 'ApiException(statusCode: 500, message: Request failed (500), details: null)',
          onRetry: () {},
        )), lang: lang));
        await t.pump();
        expect(find.textContaining('ApiException'), findsNothing);
        expect(find.text(expected), findsOneWidget);
      });
    }
  });

  // ─────────── 3 · unités américaines (livres, pouces, miles) ───────────
  group('3 · unités : livres et pouces pour un compte US en anglais', () {
    tearDown(() => Units657.imperialForTests = null);
    test('fiche d\'un animal', () {
      Units657.imperialForTests = true;
      expect(Units657.petSize('12', '50'), '26 lb, 20 in');
      expect(Units657.petSize('12 kg', '50 cm'), '26 lb, 20 in'); // unité déjà saisie
      expect(Units657.petSize('', '50'), '20 in');
      expect(Units657.height('20'), '7.9 in');
      Units657.imperialForTests = false;
      expect(Units657.petSize('12', '50'), '12 kg, 50 cm');
      expect(Units657.petSize('12,5', ''), '12,5 kg');
      expect(Units657.petSize('12 kg', '50 cm'), '12 kg, 50 cm'); // jamais « kg kg »
    });

    test('plus aucun « kg » / « cm » / « km » écrit en dur hors outil d\'unités (accueils exceptés)', () {
      final RegExp raw = RegExp(r'''(\} kg['"]|\} cm['"]|\} km['"])''');
      final List<String> bad = <String>[];
      for (final FileSystemEntity e in Directory('lib').listSync(recursive: true)) {
        if (e is! File || !e.path.endsWith('.dart')) continue;
        final String p = e.path;
        if (p.contains('/localization/') || p.contains('/home/') || p.endsWith('home0812_kit.dart') ||
            p.endsWith('units657.dart') || p.endsWith('km655.dart')) {
          continue;
        }
        final List<String> lines = e.readAsLinesSync();
        for (int i = 0; i < lines.length; i++) {
          final String l = lines[i];
          if (!raw.hasMatch(l)) continue;
          // Déjà converti par l'appelant (Units657.text / pawDistance657…).
          final String ctx = lines.sublist(i > 4 ? i - 4 : 0, i + 4 < lines.length ? i + 4 : lines.length).join(' ');
          if (RegExp(r'Units657\.|pawDistance657|pawUnitsText657|_u657').hasMatch(ctx)) continue;
          bad.add('$p:${i + 1}  ${l.trim()}');
        }
      }
      expect(bad, isEmpty, reason: bad.join('\n'));
    });
  });

  // ─────────── 8 · accents oubliés (textes français) ───────────
  group('8 · français : participes accentués', () {
    test('« bloqué », « copié », « trouvé », « tombé », « gagné »', () {
      final Map<String, String> fr = AppTranslations().keys.entries.firstWhere((e) => e.key.startsWith('fr')).value;
      expect(fr['block_user_success'], 'Utilisateur bloqué avec succès.');
      expect(fr['snackbar_text_sitter_blocked_successfully'], 'Gardien bloqué avec succès !');
      expect(fr['handover_owner_code_copied'], 'Code copié');
      expect(fr['pawspot_share_copied'], 'Lien copié');
      expect(fr['report_cat_found_pet'], 'Animal trouvé');
      expect(fr['report_cat_fallen_tree'], 'Arbre tombé');
      expect(fr['earnings_total_earned'], 'Total gagné');
      final List<String> bad = <String>[];
      final RegExp wrong = RegExp(r"\b(bloque|copie|trouve|tombe|cree|envoye|supprime|modifie|enregistre) avec succès|^(Code|Lien|Texte) copie$|J'ai trouve");
      fr.forEach((String k, String v) {
        if (wrong.hasMatch(v)) bad.add('$k : $v');
      });
      expect(bad, isEmpty, reason: bad.join('\n'));
    });
  });
}
