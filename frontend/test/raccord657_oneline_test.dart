// Raccord 657 — plancher de lisibilité de `OneLine657` / `FitText657`.
//
// 1. Le widget seul : tient → rendu d'avant ; sous 78 % → deux lignes si la
//    case le permet, sinon une ligne à 78 % arrêtée en fin de mot ; jamais de
//    « … » ; un mot seul n'est jamais tranché.
// 2. Les écrans les plus chargés, sur un téléphone de 320 pt de large, en
//    allemand, polonais et portugais, avec les polices et les traductions de
//    l'app : menu du bas, onglets Réservations (3 rôles), boutique, accueils
//    des 3 rôles (propriétaire : aussi avec une annonce publiée, cartes
//    compactes), « Mes candidatures », Profil des 3 rôles (dont les 4 cartes
//    de la boutique), Paiements / Portefeuille. Sur chacun :
//      · aucun débordement (une exception de mise en page ferait échouer) ;
//      · aucun texte de `OneLine657` arrêté avant sa fin, aucun « … » ;
//      · raccord 8 : aucun texte COUPÉ, quel que soit le widget (« … »,
//        lignes masquées, texte plus haut ou plus large que sa case) — hors
//        valeurs saisies par les comptes (noms, ville, animal) ;
//      · aucun texte affiché sous 78 % de sa taille (mesuré sur le rendu :
//        `OneLine657`, mais aussi tout `FittedBox` ou `Transform`).
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_main_card661.dart';
import 'package:hopetsit/views/pet_owner/home/widgets/owner_home3110.dart';
import 'package:hopetsit/views/pet_owner/payments/owner_payments_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_sitter/profile/sitter_profile_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/profile/walker_profile_screen.dart';
import 'package:hopetsit/views/profile/profile_screen.dart';
import 'package:hopetsit/views/shared/widgets/home640_kit.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/boost_profile_card.dart';
import 'package:hopetsit/widgets/fit_text657.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/paw_count_badge.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';

import 'lotd_harness.dart';

const double _floor = kOneLineMinScale657;

const List<Locale> _locales = <Locale>[
  Locale('de', 'DE'),
  Locale('pl', 'PL'),
  Locale('pt', 'PT'),
];

/// Le menu du bas est le même pour tous : contrôlé dans les 9 langues.
const List<Locale> _menuLocales = <Locale>[
  Locale('fr', 'FR'),
  Locale('en', 'US'),
  Locale('es', 'ES'),
  Locale('de', 'DE'),
  Locale('it', 'IT'),
  Locale('pt', 'PT'),
  Locale('pl', 'PL'),
  Locale('ko', 'KR'),
  Locale('ja', 'JP'),
];

// ── Montage ──────────────────────────────────────────────────────────────

/// iPhone SE (320 × 568 pt) : fenêtre HAUTE pour mettre tout l'écran en page,
/// hauteur de conception agrandie d'autant pour garder les échelles `.h` d'un
/// vrai 320 × 568 (même principe que `home640App`).
const double _kWidth = 320;
const double _kHeight = 1400;

void _phone(WidgetTester t, {double height = _kHeight}) {
  lotdPhone(t, width: _kWidth, height: height);
}

/// Même montage que `lotdApp`, avec le thème de texte de l'app (Inter) : un
/// `Text` sans police se mesure comme sur le téléphone.
Widget _app(Widget home, Locale locale, {double height = _kHeight}) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = locale;
  Get.fallbackLocale = const Locale('en', 'US');
  return ScreenUtilInit(
    // Fenêtre haute : hauteur de conception agrandie d'autant (échelles
    // `.h` d'un 320 × 568) ; fenêtre d'un vrai téléphone : conception 852.
    designSize: Size(393, height > 700 ? height * 852 / 568 : 852),
    builder: (_, __) => GetMaterialApp(
      debugShowCheckedModeBanner: false,
      translations: AppTranslations(),
      locale: locale,
      fallbackLocale: const Locale('en', 'US'),
      theme: ThemeData(
        brightness: Brightness.light,
        useMaterial3: true,
        textTheme: GoogleFonts.interTextTheme(),
      ),
      home: home,
    ),
  );
}

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await Get.deleteAll(force: true);
  Get.reset();
  await t.pump(const Duration(seconds: 35));
  t.takeException();
}

// ── Contrôle d'un écran ──────────────────────────────────────────────────

/// Pictogramme d'une police d'icônes (zone privée) ou texte vide.
bool _iconOnly(String s) {
  final String t = s.trim();
  if (t.isEmpty) return true;
  return t.runes.every((int r) => (r >= 0xE000 && r <= 0xF8FF) || r >= 0xF0000);
}

/// Un mot seul (aucune espace) : ni coupe ni retour à la ligne possibles.
bool _oneWord(String s) => !s.trim().contains(RegExp(r'\s'));

/// Un mot seul peut descendre sous le plancher, jamais sous 66 % ici.
const double _kWordFloor = 0.66;

/// Tuiles du haut de la boutique : `Tab(height: 150.h)` fait 100 px sur un
/// écran de 568 pt de haut, la description n'a plus qu'1 ou 2 px et s'arrête
/// (« lignes masquées »). Correctif dans `coin_shop_screen.dart` (hors de ce
/// raccord) : passer à `true` quand il est appliqué — le test exige alors les
/// 4 descriptions entières.
const bool _kShopTilesFixed = true;

/// Noms des peluches (boutique › PawSpot, widget de `pawmap_help_screen.dart`,
/// hors de ce raccord) : colonne de 58.w (47 px à 320 pt), une ligne avec
/// « … » — « Cachorrinho » (pt) coupé. Passer à `true` une fois corrigé.
const bool _kPlushNamesFixed = true;

/// Valeurs « saisies par les comptes » des données de démonstration : elles
/// gardent leur « … » (choix produit), leurs coupes sont seulement relevées.
const List<String> _kUserContent = <String>[
  'Maximilian Hohenberg',
  'Camille Durand',
  'Zone test',
  'Annonce p',
  'Labrador',
  'Rex',
  'example.test',
];

/// Facteur d'échelle du rendu (1.0 = taille demandée).
double _renderScale(RenderObject r) {
  final Matrix4 m = r.getTransformTo(null);
  return math.sqrt(m.entry(0, 0) * m.entry(0, 0) + m.entry(1, 0) * m.entry(1, 0));
}

RenderParagraph? _paragraphUnder(RenderObject root) {
  RenderParagraph? found;
  void visit(RenderObject o) {
    if (found != null) return;
    if (o is RenderParagraph) {
      found = o;
      return;
    }
    o.visitChildren(visit);
  }

  root.visitChildren(visit);
  return found;
}

class _Seen {
  int oneLines = 0;
  int reduced = 0;
  int twoLines = 0;
  int paragraphs = 0;
  double smallest = 1.0;
  String smallestText = '';
  final List<String> problems = <String>[];
  final List<String> notes = <String>[];

  /// Mots seuls affichés sous 78 % (jamais sous [_kWordFloor]).
  final Set<String> words = <String>{};
}

/// Relève tous les textes à l'écran. [skip] : clés de textes venus du compte
/// (longueur libre), contrôlés ailleurs.
_Seen _audit(WidgetTester t, String where) {
  final _Seen seen = _Seen();
  final Object? ex = t.takeException();
  if (ex != null) seen.problems.add('$where — exception de mise en page : $ex');

  for (final Element e in find.byType(OneLine657).evaluate()) {
    final RenderOneLine657 r = e.renderObject! as RenderOneLine657;
    final RenderParagraph? p = _paragraphUnder(r);
    if (p == null) continue;
    final String txt = p.text.toPlainText();
    if (_iconOnly(txt)) continue;
    seen.oneLines++;
    if (p.overflow == TextOverflow.ellipsis && p.didExceedMaxLines) {
      seen.problems.add('$where — « … » posé sur « $txt »');
    }
    if (r.truncated) {
      seen.problems.add('$where — arrêté avant la fin (${r.mode.name}, '
          '${(r.shownScale * 100).round()} %) : « $txt »');
    }
    if (r.shownScale < _floor - 0.005 && !_oneWord(txt)) {
      seen.problems.add('$where — sous le plancher '
          '(${(r.shownScale * 100).round()} %, ${r.mode.name}) : « $txt »');
    }
    if (r.shownScale < 0.999) seen.reduced++;
    if (r.mode == OneLineMode657.twoLines) {
      seen.twoLines++;
      seen.notes.add('2 lignes (${(r.shownScale * 100).round()} %) : « $txt »');
    }
  }

  for (final Element e in find.byType(RichText).evaluate()) {
    final RenderObject? ro = e.renderObject;
    if (ro is! RenderParagraph || !ro.attached || !ro.hasSize) continue;
    final String txt = ro.text.toPlainText();
    if (_iconOnly(txt)) continue;
    // Échelle nulle : texte non peint (carte d'un groupe replié, page
    // gardée en mémoire hors écran) — rien à l'écran, rien à juger.
    if (_renderScale(ro) < 0.01) continue;
    // Case de largeur ou de hauteur nulle : groupe replié, rien d'affiché.
    if (ro.size.width < 1 || ro.size.height < 1) {
      if (const bool.fromEnvironment('R657_DUMP')) {
        final List<String> chain = <String>[];
        RenderObject? a = ro.parent;
        while (a != null && chain.length < 60) {
          if (a is RenderBox && a.hasSize) {
            chain.add('${a.runtimeType}(${a.size.width.toStringAsFixed(0)}×'
                '${a.size.height.toStringAsFixed(0)})');
          }
          a = a.parent;
        }
        // ignore: avoid_print
        print('DUMPZERO $where « $txt » ${chain.join(' < ')}');
      }
      continue;
    }
    seen.paragraphs++;
    // Raccord 8 — texte COUPÉ, quel que soit le widget : « … » posé, lignes
    // masquées par un nombre de lignes maximal, ou texte plus haut / plus
    // large que la case qui le montre (rogné sans « … »). Seules exceptions :
    // les valeurs saisies par les comptes (noms, ville, animal), qui gardent
    // leur « … » par choix.
    final bool userContent = _kUserContent.any(txt.contains);
    final bool cutLines = ro.didExceedMaxLines;
    final bool cutHeight = ro.textSize.height > ro.size.height + 1.0;
    final bool cutWidth = ro.textSize.width > ro.size.width + 1.0;
    if (cutLines || cutHeight || cutWidth) {
      final String how = cutLines
          ? (ro.overflow == TextOverflow.ellipsis ? '« … » posé' : 'lignes masquées')
          : cutHeight
              ? 'rogné en hauteur (${ro.textSize.height.toStringAsFixed(1)} > '
                  '${ro.size.height.toStringAsFixed(1)})'
              : 'rogné en largeur (${ro.textSize.width.toStringAsFixed(1)} > '
                  '${ro.size.width.toStringAsFixed(1)})';
      if (userContent) {
        seen.notes.add('saisie du compte, $how : « $txt »');
      } else {
        seen.problems.add('$where — texte coupé, $how : « $txt » '
            '[case ${ro.size.width.toStringAsFixed(0)}×${ro.size.height.toStringAsFixed(0)}, '
            'maxLines ${ro.maxLines}]');
      }
    }
    final double s = _renderScale(ro);
    if (s < seen.smallest) {
      seen.smallest = s;
      seen.smallestText = txt;
    }
    if (s < _floor - 0.005) {
      if (_oneWord(txt) && s >= _kWordFloor) {
        // Règle 3 : un mot seul ne peut être ni coupé ni renvoyé à la ligne.
        seen.words.add('« $txt » ${(s * 100).round()} %');
      } else {
        seen.problems.add('$where — rendu à ${(s * 100).round()} % : « $txt »');
      }
    }
  }
  return seen;
}

void _report(String where, _Seen s) {
  // ignore: avoid_print
  print('R657 $where : ${s.paragraphs} textes, ${s.oneLines} OneLine657 '
      '(${s.reduced} réduits, ${s.twoLines} sur 2 lignes), plus petit rendu '
      '${(s.smallest * 100).round()} % « ${s.smallestText} »'
      '${s.notes.isEmpty ? '' : ' | ${s.notes.join(' ; ')}'}'
      '${s.words.isEmpty ? '' : ' | mots seuls sous 78 % : ${s.words.join(', ')}'}');
}

void _expectClean(String where, _Seen s) {
  _report(where, s);
  expect(s.problems, isEmpty, reason: s.problems.join('\n'));
}

// ── Données de démonstration (noms et valeurs de test) ───────────────────

Map<String, dynamic> _booking(String id, String status, String pay, String service) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'paymentStatus': pay,
      'serviceType': service,
      'petName': 'Rex',
      'date': '2026-12-28',
      'endDate': '2026-12-30',
      'timeSlot': '08:00',
      'totalAmount': 120,
      'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand'},
      'sitter': <String, dynamic>{'id': 'p-1', 'name': 'Maximilian Hohenberg'},
      'updatedAt': '2026-12-05T10:00:00Z',
      'createdAt': '2026-12-05T10:00:00Z',
    };

Map<String, dynamic> _application(String id, String status, String service,
        {bool offer = false}) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'serviceType': service,
      'petName': 'Rex',
      'startDate': '2026-12-15T09:00:00.000Z',
      'serviceDay': '2026-12-15',
      'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille Durand'},
      'pricing': <String, dynamic>{
        'totalPrice': 36.0,
        'netPayout': 30.0,
        'commissionRate': 0.2,
        'currency': 'EUR',
      },
      if (offer)
        'priceOffer2211': <String, dynamic>{
          'offers': <dynamic>[
            <String, dynamic>{
              'amount': 48,
              'currency': 'EUR',
              'status': 'pending',
              'expiresAt': DateTime.now()
                  .toUtc()
                  .add(const Duration(hours: 40))
                  .toIso8601String(),
            },
          ],
        },
    };

// Zone fictive (aucune adresse réelle), comme `lotd_radius_test`.
const double _kLat = -35.2;
const double _kLng = -30.4;

({double lat, double lng}) _eastKm(double km) =>
    (lat: _kLat, lng: _kLng + km / (111.32 * math.cos(_kLat * math.pi / 180)));

Map<String, dynamic> _post(String id, double km, String service, {String? ownerId}) {
  final ({double lat, double lng}) p = _eastKm(km);
  return <String, dynamic>{
    'id': id,
    'postType': 'request',
    'body': 'Annonce $id',
    'startDate': '2026-12-20T09:00:00.000Z',
    'endDate': '2026-12-22T18:00:00.000Z',
    'serviceTypes': <String>[service],
    'houseSittingVenue': 'owners_home',
    'location': <String, dynamic>{'city': 'Zone test', 'lat': p.lat, 'lng': p.lng},
    'createdAt': '2026-12-01T08:00:00.000Z',
    'updatedAt': '2026-12-01T08:00:00.000Z',
    'owner': <String, dynamic>{'id': ownerId ?? 'o-$id', 'name': 'Camille Durand', 'email': '', 'avatar': ''},
    'pets': <dynamic>[
      <String, dynamic>{'id': 'pet-$id', 'petName': 'Rex', 'avatar': '', 'photos': <String>[], 'breed': 'Labrador', 'age': 3, 'sex': 'male'},
    ],
  };
}

Map<String, dynamic> _provider(String id, double km) {
  final ({double lat, double lng}) p = _eastKm(km);
  return <String, dynamic>{
    'id': id,
    'name': 'Maximilian Hohenberg',
    'email': '$id@example.test',
    'city': 'Zone test',
    'location': <String, dynamic>{'type': 'Point', 'coordinates': <double>[p.lng, p.lat]},
    'distanceInMeters': (km * 1000).round(),
    'hourlyRate': 12,
    'dailyRate': 40,
    'currency': 'EUR',
    'rating': 4.8,
    'reviewsCount': 12,
    'identityVerified': true,
  };
}

/// Profil du compte de test posé au centre de la zone fictive, et GPS en
/// échec immédiat (sans plugin, il ne répondrait jamais sous le temps simulé).
Future<void> _profileAtCenter(String role) async {
  await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test',
    '_id': 'u-test',
    'name': 'Camille Durand',
    'email': 'camille@example.test',
    'role': role,
    'city': 'Zone test',
    'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': _kLat, 'lng': _kLng},
  });
  const MethodChannel geo = MethodChannel('flutter.baseflow.com/geolocator');
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(geo, (MethodCall c) async => throw MissingPluginException(c.method));
}

/// Réponses vides mais bien formées, plus des réservations, des candidatures,
/// des prestataires et des demandes de démonstration.
void _serve({bool withData = true, bool ownerPosts = false}) {
  lotdResponder = (dynamic req) {
    final String p = (req.url.path as String);
    // Propriétaire sans annonce : l'accueil ouvre l'onglet des gardiens.
    if (!ownerPosts && (p.endsWith('/posts') || p.endsWith('/posts/media'))) {
      return <String, dynamic>{'posts': <dynamic>[]};
    }
    if (p.contains('/bookings/my')) {
      return <String, dynamic>{
        'bookings': withData
            ? <dynamic>[
                _booking('b1', 'agreed', 'pending', 'house_sitting'),
                _booking('b2', 'agreed', 'paid', 'dog_walking'),
                _booking('b3', 'pending', 'pending', 'pet_sitting'),
                _booking('b4', 'cancelled', 'refunded', 'day_care'),
              ]
            : <dynamic>[],
      };
    }
    if (p.endsWith('/applications/my')) {
      return <String, dynamic>{
        'applications': withData
            ? <dynamic>[
                _application('a1aaaaaaaaaaaaaaaaaaaaaa', 'pending', 'dog_walking', offer: true),
                _application('a2aaaaaaaaaaaaaaaaaaaaaa', 'accepted', 'house_sitting'),
                _application('a3aaaaaaaaaaaaaaaaaaaaaa', 'rejected', 'pet_sitting'),
                _application('a4aaaaaaaaaaaaaaaaaaaaaa', 'pending', 'day_care'),
              ]
            : <dynamic>[],
      };
    }
    if (p.endsWith('/sitters/nearby')) {
      return <String, dynamic>{
        'sitters': withData
            ? <dynamic>[_provider('s1', 3), _provider('s2', 8), _provider('s3', 14)]
            : <dynamic>[],
      };
    }
    if (p.endsWith('/walkers/nearby')) {
      return <String, dynamic>{
        'walkers': withData ? <dynamic>[_provider('w1', 2), _provider('w2', 9)] : <dynamic>[],
      };
    }
    if (p.endsWith('/posts/requests') || p.endsWith('/posts') || p.endsWith('/posts/media')) {
      return <String, dynamic>{
        'posts': withData
            ? <dynamic>[
                // Avec `ownerPosts` : la 1re est au compte de test (« Mes annonces »).
                _post('p1', 2, 'pet_sitting', ownerId: ownerPosts ? 'u-test' : null),
                _post('p2', 5, 'dog_walking'),
                _post('p3', 9, 'house_sitting'),
              ]
            : <dynamic>[],
      };
    }
    return <String, dynamic>{
      'pets': <dynamic>[],
      'posts': <dynamic>[],
      'notifications': <dynamic>[],
      'blocks': <dynamic>[],
      'bookings': <dynamic>[],
      'applications': <dynamic>[],
      'conversations': <dynamic>[],
      'count': 0,
    };
  };
}

void _mutePlatform(WidgetTester t) {
  t.binding.defaultBinaryMessenger
      .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
  addTearDown(() => t.binding.defaultBinaryMessenger
      .setMockMethodCallHandler(SystemChannels.platform, null));
}

// ── 1. Le widget seul ────────────────────────────────────────────────────

Widget _bare(Widget child, {TextDirection dir = TextDirection.ltr}) => MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Directionality(
        textDirection: dir,
        child: Scaffold(body: Center(child: child)),
      ),
    );

RenderOneLine657 _one(WidgetTester t) =>
    t.renderObject<RenderOneLine657>(find.byType(OneLine657));

RenderParagraph _para(WidgetTester t) => _paragraphUnder(_one(t))!;

/// Nombre de lignes affichées par [p].
int _lineCount(RenderParagraph p) {
  final String all = p.text.toPlainText();
  final Set<int> tops = <int>{
    for (final TextBox b in p.getBoxesForSelection(TextSelection(baseOffset: 0, extentOffset: all.length)))
      b.top.round(),
  };
  return tops.length;
}

/// Texte réellement affiché sur la 1re ligne (jusqu'à l'arrêt).
String _firstLine(RenderParagraph p) {
  final String all = p.text.toPlainText();
  final List<TextBox> boxes =
      p.getBoxesForSelection(TextSelection(baseOffset: 0, extentOffset: all.length));
  if (boxes.isEmpty) return '';
  final double top = boxes.first.top;
  int end = 0;
  for (int i = 0; i < all.length; i++) {
    final List<TextBox> b =
        p.getBoxesForSelection(TextSelection(baseOffset: i, extentOffset: i + 1));
    if (b.isEmpty) continue;
    if ((b.first.top - top).abs() < 1) end = i + 1;
  }
  return all.substring(0, end);
}

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await initializeDateFormatting(); // dates en allemand, polonais, portugais
  });

  group('OneLine657 — plancher de lisibilité', () {
    final TextStyle style = GoogleFonts.inter(fontSize: 14, fontWeight: FontWeight.w600);

    testWidgets('tient à 78 % ou plus : rendu identique à FittedBox.scaleDown', (t) async {
      const String label = 'Verfügbarkeit ansehen';
      await t.pumpWidget(_bare(Column(mainAxisSize: MainAxisSize.min, children: <Widget>[
        SizedBox(
          width: 130,
          child: OneLine657(child: Text(label, maxLines: 1, style: style)),
        ),
        SizedBox(
          width: 130,
          child: FittedBox(
            key: const ValueKey<String>('ref'),
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: Text(label, maxLines: 1, style: style),
          ),
        ),
      ])));
      expect(t.takeException(), isNull);
      final RenderOneLine657 r = _one(t);
      expect(r.mode, OneLineMode657.fit);
      expect(r.truncated, isFalse);
      expect(r.shownScale, lessThan(1.0));
      expect(r.shownScale, greaterThanOrEqualTo(_floor));
      // Même taille de case et même échelle que le FittedBox d'avant.
      expect(t.getSize(find.byType(OneLine657)), t.getSize(find.byKey(const ValueKey<String>('ref'))));
      final List<RenderParagraph> ps = t
          .renderObjectList<RenderParagraph>(find.byType(RichText))
          .toList();
      expect(_renderScale(ps[0]), closeTo(_renderScale(ps[1]), 0.0001));
      expect(_para(t).maxLines, 1);
    });

    testWidgets('court : taille normale, aligné au début', (t) async {
      await t.pumpWidget(_bare(SizedBox(
        width: 200,
        child: OneLine657(child: Text('Nähe', maxLines: 1, style: style)),
      )));
      final RenderOneLine657 r = _one(t);
      expect(r.shownScale, 1.0);
      expect(r.mode, OneLineMode657.fit);
      expect(t.getTopLeft(find.byType(Text)).dx, t.getTopLeft(find.byType(OneLine657)).dx);
    });

    testWidgets('sous 78 %, hauteur libre : deux lignes, tout le texte, sans « … »', (t) async {
      const String label = 'Deine Anzeige und dein Profil kommen nach vorn';
      await t.pumpWidget(_bare(SizedBox(
        width: 170,
        child: OneLine657(
          child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: style),
        ),
      )));
      expect(t.takeException(), isNull);
      final RenderOneLine657 r = _one(t);
      final RenderParagraph p = _para(t);
      expect(r.mode, OneLineMode657.twoLines);
      expect(r.truncated, isFalse);
      expect(p.didExceedMaxLines, isFalse);
      expect(p.maxLines, 2);
      expect(p.overflow, TextOverflow.clip); // plus de « … »
      expect(r.shownScale, greaterThanOrEqualTo(_floor));
      expect(_renderScale(p), greaterThanOrEqualTo(_floor - 0.001));
      final Size box = t.getSize(find.byType(OneLine657));
      expect(box.width, lessThanOrEqualTo(170.01));
      // Deux lignes : plus haut qu'une ligne à la taille normale.
      expect(box.height, greaterThan(14 * 1.2));
      // Le widget Text, lui, n'a pas changé (une seule instance, sa clé reste).
      expect(find.text(label), findsOneWidget);
    });

    testWidgets('deux lignes : la plus grande taille qui tient (pas 78 % d\'office)', (t) async {
      // Deux moitiés égales : tient sur deux lignes à la taille normale.
      const String label = 'Montag bis Freitag Samstag und Sonntag';
      await t.pumpWidget(_bare(SizedBox(
        width: 150,
        child: OneLine657(child: Text(label, maxLines: 1, style: style)),
      )));
      final RenderOneLine657 r = _one(t);
      expect(r.mode, OneLineMode657.twoLines);
      expect(r.truncated, isFalse);
      expect(r.shownScale, greaterThan(0.9));
    });

    testWidgets('sous 78 %, case d\'une ligne : 78 %, arrêt en fin de mot, sans « … »', (t) async {
      const String label = 'Deine Anzeige und dein Profil kommen nach vorn';
      await t.pumpWidget(_bare(SizedBox(
        width: 170,
        height: 22, // une ligne, pas deux
        child: OneLine657(
          child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: style),
        ),
      )));
      expect(t.takeException(), isNull);
      final RenderOneLine657 r = _one(t);
      final RenderParagraph p = _para(t);
      expect(r.mode, OneLineMode657.cut);
      expect(r.truncated, isTrue);
      expect(r.shownScale, closeTo(_floor, 0.001));
      expect(_renderScale(p), closeTo(_floor, 0.01));
      expect(p.maxLines, 1);
      expect(p.overflow, TextOverflow.clip);
      expect(t.getSize(find.byType(OneLine657)).height, lessThanOrEqualTo(22.01));
      // La ligne affichée est faite de mots ENTIERS du texte.
      final String shown = _firstLine(p).trimRight();
      expect(shown, isNotEmpty);
      expect(shown.contains('…'), isFalse);
      expect(label.startsWith(shown), isTrue);
      final String next = label.substring(shown.length);
      expect(next.startsWith(' '), isTrue, reason: 'arrêt au milieu d\'un mot : « $shown|$next »');
      expect(shown.split(' ').length, greaterThanOrEqualTo(3));
    });

    testWidgets('allowTwoLines: false → jamais deux lignes, même hauteur libre', (t) async {
      const String label = 'Deine Anzeige und dein Profil kommen nach vorn';
      await t.pumpWidget(_bare(SizedBox(
        width: 170,
        child: OneLine657(
          allowTwoLines: false,
          child: Text(label, maxLines: 1, style: style),
        ),
      )));
      final RenderOneLine657 r = _one(t);
      expect(r.mode, OneLineMode657.cut);
      expect(r.shownScale, closeTo(_floor, 0.001));
      expect(_para(t).maxLines, 1);
      expect(t.getSize(find.byType(OneLine657)).height, lessThan(14 * 1.6));
    });

    testWidgets('un mot seul n\'est jamais tranché ni coupé : il se réduit', (t) async {
      const String word = 'Verfügbarkeitskalendereinstellungen';
      await t.pumpWidget(_bare(SizedBox(
        width: 120,
        child: OneLine657(child: Text(word, maxLines: 1, style: style)),
      )));
      expect(t.takeException(), isNull);
      final RenderOneLine657 r = _one(t);
      final RenderParagraph p = _para(t);
      expect(r.truncated, isFalse);
      expect(p.didExceedMaxLines, isFalse);
      expect(_firstLine(p), word); // tout le mot sur une ligne
      expect(r.shownScale, lessThan(_floor)); // seule exception au plancher
      expect(t.getSize(find.byType(OneLine657)).width, lessThanOrEqualTo(120.01));
      // Idem dans une case d'une ligne, et pour un compteur « 99+ ».
      await t.pumpWidget(_bare(SizedBox(
        width: 14,
        height: 14,
        child: OneLine657(
          alignment: Alignment.center,
          child: Text('99+', maxLines: 1, softWrap: false, style: style),
        ),
      )));
      expect(t.takeException(), isNull);
      expect(_one(t).truncated, isFalse);
      expect(_firstLine(_para(t)), '99+');
    });

    testWidgets('la case s\'élargit : retour à une ligne, taille normale', (t) async {
      const String label = 'Deine Anzeige und dein Profil kommen nach vorn';
      Widget at(double w) => _bare(SizedBox(
            width: w,
            child: OneLine657(child: Text(label, maxLines: 1, style: style)),
          ));
      await t.pumpWidget(at(170));
      expect(_one(t).mode, OneLineMode657.twoLines);
      expect(_para(t).maxLines, 2);
      await t.pumpWidget(at(600));
      expect(t.takeException(), isNull);
      expect(_one(t).mode, OneLineMode657.fit);
      expect(_one(t).shownScale, 1.0);
      expect(_para(t).maxLines, 1); // le texte a retrouvé son réglage
      await t.pumpWidget(at(170));
      expect(_one(t).mode, OneLineMode657.twoLines);
      expect(t.takeException(), isNull);
    });

    testWidgets('InterText / PoppinsText / FredokaText : même règle, jamais de « … »', (t) async {
      const String label = 'Deine Anzeige und dein Profil kommen nach vorn';
      lotdPhone(t); // échelle ScreenUtil 1 (taille de conception)
      for (final Widget child in <Widget>[
        const InterText(text: label, fontSize: 14, maxLines: 1),
        const PoppinsText(text: label, fontSize: 14, maxLines: 1),
        const FredokaText(text: label, fontSize: 14, maxLines: 1), // pose « … » de lui-même
      ]) {
        await t.pumpWidget(ScreenUtilInit(
          designSize: const Size(393, 852),
          builder: (_, __) => _bare(SizedBox(
            width: 150,
            height: 20,
            child: OneLine657(child: child),
          )),
        ));
        expect(t.takeException(), isNull, reason: '${child.runtimeType}');
        final RenderParagraph p = _para(t);
        expect(_one(t).mode, OneLineMode657.cut, reason: '${child.runtimeType}');
        expect(p.overflow, TextOverflow.clip, reason: '${child.runtimeType}');
        expect(_firstLine(p).contains('…'), isFalse);
        expect(_renderScale(p), greaterThanOrEqualTo(_floor - 0.01), reason: '${child.runtimeType}');
      }
    });

    testWidgets('sous IntrinsicHeight et dans une rangée alignée sur la ligne de base : aucune exception', (t) async {
      const String label = 'Deine Anzeige und dein Profil kommen nach vorn';
      await t.pumpWidget(_bare(SizedBox(
        width: 220,
        child: Column(mainAxisSize: MainAxisSize.min, children: <Widget>[
          IntrinsicHeight(
            child: Row(children: <Widget>[
              Expanded(child: OneLine657(child: Text(label, maxLines: 1, style: style))),
              const SizedBox(width: 8),
              Text('12 €', style: style),
            ]),
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: <Widget>[
              Expanded(child: OneLine657(child: Text(label, maxLines: 1, style: style))),
              Text('12 €', style: style),
            ],
          ),
        ]),
      )));
      await t.pump();
      expect(t.takeException(), isNull);
      for (final RenderOneLine657 r in t.renderObjectList<RenderOneLine657>(find.byType(OneLine657))) {
        expect(r.shownScale, greaterThanOrEqualTo(_floor - 0.001));
      }
    });

    // Raccord 8 — relecture du widget.
    testWidgets('texte redevenu court : ses trois réglages d\'origine lui sont rendus', (t) async {
      const String label = 'Deine Anzeige und dein Profil kommen nach vorn';
      // Le MÊME widget `Text` (const) : pas de reconstruction qui remettrait
      // ses réglages, seul OneLine657 peut les rendre.
      const Widget txt = Text(label,
          maxLines: 1, softWrap: false, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 14));
      await t.pumpWidget(_bare(const SizedBox(width: 90, child: OneLine657(child: txt))));
      expect(t.takeException(), isNull);
      RenderParagraph p = _para(t);
      expect(_one(t).mode, OneLineMode657.twoLines);
      expect(p.softWrap, isTrue);
      expect(p.overflow, TextOverflow.clip);
      await t.pumpWidget(_bare(const SizedBox(width: 600, child: OneLine657(child: txt))));
      expect(t.takeException(), isNull);
      p = _para(t);
      expect(_one(t).mode, OneLineMode657.fit);
      expect(p.maxLines, 1);
      expect(p.softWrap, isFalse);
      expect(p.overflow, TextOverflow.ellipsis);
    });

    testWidgets('autre réduction entre les deux (FittedBox) : comportement d\'avant, sans réglage', (t) async {
      const String label = 'Deine Anzeige und dein Profil kommen nach vorn';
      await t.pumpWidget(_bare(SizedBox(
        width: 90,
        child: OneLine657(child: FittedBox(child: Text(label, maxLines: 1, style: style))),
      )));
      expect(t.takeException(), isNull);
      final RenderParagraph p = _para(t);
      expect(p.maxLines, 1, reason: 'le texte sous un autre FittedBox n\'est pas réglé');
      expect(_one(t).mode, OneLineMode657.fit);
      expect(_one(t).truncated, isFalse);
    });
  });

  group('FitText657 — plancher de lisibilité', () {
    final TextStyle style = GoogleFonts.inter(fontSize: 9, fontWeight: FontWeight.w700, height: 1.25);

    test('le plancher est le même que OneLine657 : 78 %', () {
      expect(kFitTextMinScale657, 0.78);
      expect(kOneLineMinScale657, 0.78);
    });

    testWidgets('tuile de boutique, 9 langues, police de l\'app : tout tient à 78 % ou plus', (t) async {
      const Map<String, String> langs = <String, String>{
        'fr': 'FR', 'en': 'US', 'es': 'ES', 'de': 'DE', 'it': 'IT', 'pt': 'PT', 'ko': 'KR', 'ja': 'JP', 'pl': 'PL',
      };
      for (final MapEntry<String, String> l in langs.entries) {
        final Map<String, String> tr = AppTranslations().keys['${l.key}_${l.value}']!;
        for (final String k in <String>[
          'pawmap584_boost_card_sub',
        ]) {
          final String text = tr[k]!;
          await t.pumpWidget(_bare(SizedBox(
            width: 62,
            height: 58,
            child: FitText657(text, style: style, textAlign: TextAlign.center),
          )));
          expect(t.takeException(), isNull, reason: '${l.key} $k');
          final Text shown = t.widget<Text>(find.byType(Text));
          expect(shown.data, text);
          expect(shown.maxLines, isNull, reason: '${l.key} $k : « $text » ne tient pas');
          expect(shown.style!.fontSize!, greaterThanOrEqualTo(9 * _floor - 0.01), reason: '${l.key} $k');
          expect(t.getSize(find.byType(Text)).height, lessThanOrEqualTo(58.5), reason: '${l.key} $k');
        }
      }
    });

    testWidgets('mot seul plus large que la case : jamais tranché, il se réduit juste assez', (t) async {
      const String word = 'Haustierbetreuung';
      await t.pumpWidget(_bare(SizedBox(
        width: 62,
        height: 58,
        child: FitText657(word, style: style, textAlign: TextAlign.center),
      )));
      expect(t.takeException(), isNull);
      final Text shown = t.widget<Text>(find.byType(Text));
      final RenderParagraph p = t.renderObject<RenderParagraph>(find.byType(RichText));
      // Une seule ligne : le mot n'a pas été coupé en deux.
      expect(_lineCount(p), 1, reason: 'corps ${shown.style!.fontSize} texte ${p.textSize} case ${p.size} min ${p.getMinIntrinsicWidth(double.infinity)}');
      expect(p.textSize.width, lessThanOrEqualTo(62.5));
      expect(shown.style!.fontSize!, lessThan(9 * _floor));
      expect(shown.style!.fontSize!, greaterThanOrEqualTo(9 * 0.5));
      expect(p.didExceedMaxLines, isFalse);
    });

    testWidgets('trop long pour la case : 78 %, lignes entières seulement, sans « … »', (t) async {
      const String text =
          'Deine Anzeige und dein Profil kommen nach vorn und bleiben dort eine ganze Woche lang sichtbar für alle';
      await t.pumpWidget(_bare(SizedBox(
        width: 62,
        height: 40,
        child: FitText657(text, style: style),
      )));
      expect(t.takeException(), isNull);
      final Text shown = t.widget<Text>(find.byType(Text));
      expect(shown.style!.fontSize!, closeTo(9 * _floor, 0.001)); // jamais sous 78 %
      expect(shown.overflow, TextOverflow.clip);
      expect(shown.maxLines, isNotNull);
      final RenderParagraph p = t.renderObject<RenderParagraph>(find.byType(RichText));
      // Aucune demi-ligne : la hauteur affichée est un nombre entier de lignes.
      final double line = p.textSize.height / shown.maxLines!;
      expect(line, closeTo(9 * _floor * 1.25, 0.6));
      expect(p.textSize.height, lessThanOrEqualTo(40.5));
      // Une ligne de plus ne tiendrait pas : c'est bien la dernière entière.
      expect(p.textSize.height + line, greaterThan(40.5));
      expect(p.didExceedMaxLines, isTrue); // arrêt après la dernière ligne entière
      expect(p.text.toPlainText().contains('…'), isFalse);
    });
  });

  // ── 2. Les écrans chargés, 320 pt, allemand / polonais / portugais ─────

  group('menu du bas', () {
    Widget bar(String where, PawNavRole role, int i) => Builder(
          key: ValueKey<String>(where),
          builder: (BuildContext context) => Scaffold(
            extendBody: true,
            body: const SizedBox.expand(),
            bottomNavigationBar: PawTabBar(
              currentIndex: i,
              onTap: (_) {},
              role: role,
              liveFriends: 12,
              systemInset: 0,
              labels: <String>[
                'nav_home'.tr,
                'nav_chat'.tr,
                'nav_pawmap'.tr,
                'nav_bookings'.tr,
                'nav_profile'.tr,
              ],
              badges: <int, WidgetBuilder>{
                1: (_) => const PawCountBadge(count: 128),
                3: (_) => const PawCountBadge(count: 7),
              },
            ),
          ),
        );

    for (final Locale loc in _menuLocales) {
      final String lang = loc.languageCode;
      // Les trois langues du raccord : aucun libellé sous 78 %, sans
      // exception. Les autres : un mot seul peut passer dessous (relevé).
      final bool strict = _locales.contains(loc);

      testWidgets('320 pt $lang : 3 rôles × 5 onglets, pastilles comprises', (t) async {
        lotdPhone(t, width: 320, height: 568);
        final Set<String> words = <String>{};
        for (final PawNavRole role in PawNavRole.values) {
          for (int i = 0; i < 5; i++) {
            final String where = 'menu 320 pt $lang ${role.name} onglet $i';
            await t.pumpWidget(_app(bar(where, role, i), loc, height: 568));
            await t.pump(const Duration(milliseconds: 600));
            expect(Get.locale?.languageCode, lang);
            final _Seen s = _audit(t, where);
            if (i == 0 && role == PawNavRole.owner) _report(where, s);
            expect(s.problems, isEmpty, reason: s.problems.join('\n'));
            expect(s.paragraphs, greaterThanOrEqualTo(5), reason: where);
            words.addAll(s.words);
          }
        }
        if (strict) {
          expect(words, isEmpty, reason: 'libellé du menu sous 78 % en $lang : $words');
        }
      });

      testWidgets('360 pt $lang : aucun libellé sous 78 %', (t) async {
        lotdPhone(t, width: 360, height: 640);
        for (int i = 0; i < 5; i++) {
          final String where = 'menu 360 pt $lang onglet $i';
          await t.pumpWidget(_app(bar(where, PawNavRole.owner, i), loc, height: 640));
          await t.pump(const Duration(milliseconds: 600));
          final _Seen s = _audit(t, where);
          expect(s.problems, isEmpty, reason: s.problems.join('\n'));
          expect(s.words, isEmpty, reason: '$where : ${s.words}');
        }
      });
    }
  });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    group('écrans du rôle $role, 320 pt', () {
      setUp(() async {
        await lotdSetUp(role: role);
        await _profileAtCenter(role);
      });

      for (final Locale loc in _locales) {
        final String lang = loc.languageCode;

        testWidgets('Réservations $lang : onglets et cartes', (t) async {
          _mutePlatform(t);
          for (final bool data in <bool>[true, false]) {
            _serve(withData: data);
            _phone(t);
            final Widget screen = role == 'owner'
                ? const OwnerBookingsScreen()
                : role == 'sitter'
                    ? const SitterBookingsScreen()
                    : const WalkerBookingsScreen();
            await t.pumpWidget(_app(KeyedSubtree(key: ValueKey<bool>(data), child: screen), loc));
            await lotdSettle(t, frames: 8);
            final String where = 'Réservations $role $lang ${data ? 'avec' : 'sans'} réservation';
            _expectClean(where, _audit(t, where));
            await t.pumpWidget(const SizedBox.shrink());
            await Get.deleteAll(force: false);
          }
          await _close(t);
        });

        for (final bool data in <bool>[true, false]) {
          testWidgets('Accueil $lang ${data ? 'avec' : 'sans'} cartes', (t) async {
            _mutePlatform(t);
            _serve(withData: data);
            _phone(t);
            await t.pumpWidget(_app(
              role == 'owner' ? const HomeScreen() : const SitterHomescreen(),
              loc,
            ));
            await t.pump(const Duration(seconds: 7)); // délai GPS (sans plugin)
            await lotdSettle(t, frames: 8);
            final String where = 'Accueil $role $lang ${data ? 'avec' : 'sans'} cartes';
            if (const bool.fromEnvironment('R657_DUMP')) {
              for (final Element e in find.byType(RichText).evaluate()) {
                // ignore: avoid_print
                print('DUMP $where | ${(e.renderObject! as RenderParagraph).text.toPlainText()}');
              }
            }
            _expectClean(where, _audit(t, where));
            if (role != 'owner' && data) {
              // Les cartes d'annonce sont bien montées (et donc contrôlées).
              expect(find.textContaining('Rex · Labrador'), findsWidgets,
                  reason: '$where : aucune carte d\'annonce affichée');
            }
            if (role == 'owner' && data) {
              // Onglets « Gardiens » puis « Promeneurs » : les cartes de profil.
              for (final String tab in <String>['home_segment_sitters', 'home_segment_walkers']) {
                // 662 — l'onglet est cherché DANS la rangée d'onglets (plus
                // bas qu'avant sur l'accueil) : on l'amène d'abord à l'écran.
                await t.ensureVisible(find.byType(FilterChips3110, skipOffstage: false));
                await lotdSettle(t, frames: 2);
                final Finder label =
                    find.descendant(of: find.byType(FilterChips3110), matching: find.text(tab.tr));
                if (label.evaluate().isEmpty) {
                  // Rangée d'onglets défilante : le 3e est hors écran à 320 pt.
                  await t.dragUntilVisible(
                    label,
                    find.byType(FilterChips3110),
                    const Offset(-60, 0),
                  );
                  await lotdSettle(t, frames: 2);
                }
                expect(label, findsWidgets, reason: '$where : onglet $tab');
                await t.ensureVisible(label.first);
                await lotdSettle(t, frames: 2);
                await t.tap(label.first);
                await t.pump(const Duration(seconds: 7));
                await lotdSettle(t, frames: 6);
                // 662 — l'accueil est plus haut (« De quoi as-tu besoin ? »,
                // « Près de chez toi », « Mes préférés ») : on descend
                // jusqu'aux cartes de profils avant de les contrôler.
                for (int i = 0; i < 24 && find.text('Maximilian Hohenberg').evaluate().isEmpty; i++) {
                  await t.drag(find.byType(CustomScrollView).first, const Offset(0, -260));
                  await lotdSettle(t, frames: 2);
                }
                await lotdSettle(t, frames: 4);
                final _Seen s = _audit(t, '$where › ${tab.tr}');
                _expectClean('$where › ${tab.tr}', s);
                expect(find.text('Maximilian Hohenberg'), findsWidgets,
                    reason: '$where › ${tab.tr} : aucune carte de profil');
                if (tab == 'home_segment_walkers') {
                  expect(find.textContaining('card_walks_done'.tr), findsWidgets,
                      reason: '$where : les cartes des promeneurs ne sont pas affichées');
                }
              }
            }
            await _close(t);
          });
        }

        testWidgets('Profil $lang : en-tête, 4 cartes de la boutique, catégories', (t) async {
          _mutePlatform(t);
          _serve();
          _phone(t);
          final Widget screen = role == 'owner'
              ? const ProfileScreen()
              : role == 'sitter'
                  ? const SitterProfileScreen()
                  : const WalkerProfileScreen();
          await t.pumpWidget(_app(screen, loc));
          await lotdSettle(t, frames: 8);
          final String where = 'Profil $role $lang';
          _expectClean(where, _audit(t, where));
          // Les 4 cartes (ratio fixe 1/1,75) : description entière, ≥ 78 %.
          expect(find.byType(BoostProfileCard), findsOneWidget, reason: where);
          final List<PawShopCard> cards =
              t.widgetList<PawShopCard>(find.byType(PawShopCard)).toList();
          expect(cards, hasLength(4), reason: where);
          for (final PawShopCard c in cards) {
            final Finder sub = find.byKey(ValueKey<String>('paw_shop_card_sub_${c.title}'));
            expect(sub, findsOneWidget, reason: '$where : ${c.title}');
            final RenderParagraph p = t.renderObject<RenderParagraph>(
                find.descendant(of: sub, matching: find.byType(RichText)));
            final double fs = (p.text.style?.fontSize ??
                (p.text as TextSpan).style?.fontSize ??
                9);
            if (const bool.fromEnvironment('R657_DUMP')) {
              // ignore: avoid_print
              print('DUMPCARD $where ${c.title} fs=$fs case=${p.size} '
                  'texte=${p.textSize} carte=${t.getSize(find.byWidget(c))} '
                  'lignes>max=${p.didExceedMaxLines} maxLines=${p.maxLines}');
            }
            expect(p.didExceedMaxLines, isFalse,
                reason: '$where : « ${c.subtitle} » arrêté (${fs.toStringAsFixed(2)} pt)');
            expect(fs, greaterThanOrEqualTo(9 * _floor - 0.01),
                reason: '$where : « ${c.subtitle} » à ${fs.toStringAsFixed(2)} pt, '
                    'case ${p.size}, carte ${t.getSize(find.byWidget(c))}');
            expect(p.textSize.height, lessThanOrEqualTo(p.size.height + 1), reason: where);
            // ignore: avoid_print
            print('R657 $where carte ${c.title} : « ${c.subtitle} » à '
                '${(fs / 9 * 100).round()} %, ${t.getSize(find.byWidget(c)).height.toStringAsFixed(0)} px');
          }
          await _close(t);
        });

        testWidgets('Paiements $lang', (t) async {
          _mutePlatform(t);
          _serve();
          _phone(t);
          await t.pumpWidget(_app(
            role == 'owner' ? const OwnerPaymentsScreen() : const WalletScreen(),
            loc,
          ));
          await lotdSettle(t, frames: 8);
          final String where = 'Paiements $role $lang';
          final _Seen s = _audit(t, where);
          _expectClean(where, s);
          expect(s.paragraphs, greaterThan(3), reason: '$where : écran vide');
          await _close(t);
        });

        if (role == 'owner') {
          // 661 — les cartes Garde / Promenade ont quitté l'accueil : avec une
          // annonce (et ici un paiement en attente), UNE carte principale. On
          // garde l'audit « une ligne, rien de coupé » sur cet état.
          testWidgets('Accueil $lang avec une annonce : « À faire » en haut, 3 cartes au plus', (t) async {
            _mutePlatform(t);
            _serve(ownerPosts: true);
            _phone(t);
            await t.pumpWidget(_app(const HomeScreen(), loc));
            await t.pump(const Duration(seconds: 7));
            await lotdSettle(t, frames: 8);
            final String where = 'Accueil owner $lang avec annonce';
            // 662 — en haut : « À faire » (ou profil), puis « De quoi as-tu
            // besoin ? », puis la demande en ligne et le suivi : de 1 à 3
            // cartes, chacune une seule fois.
            final List<String> cards = find
                .byType(OwnerMainCard661, skipOffstage: false)
                .evaluate()
                .map((Element e) => (e.widget.key! as ValueKey<String>).value)
                .toList();
            expect(cards.length, inInclusiveRange(1, 3), reason: '$where : $cards');
            expect(cards.toSet().length, cards.length, reason: '$where : carte en double $cards');
            expect(find.byKey(const ValueKey<String>('home662_need_sitting')), findsOneWidget,
                reason: '$where : « De quoi as-tu besoin ? » absent');
            expect(find.byType(OwnerServiceCards640), findsNothing, reason: where);
            expect(find.byType(ServiceCards3110), findsNothing, reason: where);
            _expectClean(where, _audit(t, where));
            await _close(t);
          });

          // Les descriptions des 4 tuiles du haut (onglet de 150.h : 100 px
          // à 320 × 568) : contrôlées à part, voir [_kShopTilesFixed].
          List<String> splitTiles(_Seen s, List<String> tileCuts) {
            final List<String> subs = <String>[
              for (int i = 0; i < 4; i++)
                ...find
                    .descendant(
                        of: find.byKey(ValueKey<String>('shop657_tab_sub_$i')),
                        matching: find.byType(RichText))
                    .evaluate()
                    .map((Element e) => (e.renderObject! as RenderParagraph).text.toPlainText()),
            ];
            // Noms des peluches (onglet PawSpot) : widget partagé de
            // `pawmap_help_screen.dart`, voir [_kPlushNamesFixed].
            final List<String> plush = <String>[
              for (int i = 1; i <= 5; i++) 'help607_plush_names_$i'.tr,
              'help607_plush_gold'.tr,
            ];
            final List<String> rest = <String>[];
            for (final String pb in s.problems) {
              if (subs.any((String x) => pb.contains('« $x »'))) {
                tileCuts.add(pb);
              } else if (!_kPlushNamesFixed && plush.any((String x) => pb.contains('« $x »'))) {
                tileCuts.add('[pawmap_help_screen.dart] $pb');
              } else {
                rest.add(pb);
              }
            }
            return rest;
          }

          testWidgets('Boutique $lang', (t) async {
            _mutePlatform(t);
            _serve();
            _phone(t);
            await t.pumpWidget(_app(const CoinShopScreen(), loc));
            await lotdSettle(t, frames: 8);
            final String where = 'Boutique $lang';
            final List<String> tileCuts = <String>[];
            _Seen s = _audit(t, where);
            _report(where, s);
            expect(splitTiles(s, tileCuts), isEmpty);
            // Les 4 tuiles du haut ouvrent chacune leur page.
            for (int i = 0; i < 4; i++) {
              final Finder tile = find.byKey(ValueKey<String>('shop657_tab_sub_$i'));
              if (tile.evaluate().isEmpty) continue;
              await t.tap(tile, warnIfMissed: false);
              await lotdSettle(t, frames: 6);
              s = _audit(t, '$where tuile $i');
              _report('$where tuile $i', s);
              expect(splitTiles(s, tileCuts), isEmpty);
            }
            if (tileCuts.isNotEmpty) {
              // ignore: avoid_print
              print('R657 EN ATTENTE $where : ${tileCuts.toSet().join(' | ')}');
            }
            if (_kShopTilesFixed) {
              expect(tileCuts, isEmpty, reason: tileCuts.toSet().join('\n'));
            }
            await _close(t);
          });
        } else {
          testWidgets('Mes candidatures $lang', (t) async {
            _mutePlatform(t);
            _serve();
            _phone(t);
            await t.pumpWidget(_app(MyApplications651Screen(role: role), loc));
            await lotdSettle(t, frames: 8);
            final String where = 'Mes candidatures $role $lang';
            final _Seen s = _audit(t, where);
            _expectClean(where, s);
            expect(find.byKey(const ValueKey<String>('ux651_app_a1aaaaaaaaaaaaaaaaaaaaaa')), findsOneWidget);
            await _close(t);
          });
        }
      }
    });
  }
}
