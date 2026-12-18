// 662 (Daniel 11/12, build 661 sur son Samsung) :
//   « la règle de aucun gris n'est pas respectée »
//   « quand une action est finie elle reste affichée »
//   puis « c'est toute l'app sans gris, la couleur gris est interdite ».
//
// Garde-fou du périmètre de PAM (accueil gardien / promeneur, Réservations,
// fiche « Mon rendez-vous », feuille du code, candidats, récapitulatif de
// paiement, « Mes candidatures ») :
//   1. aucun gris écrit dans les sources (Colors.grey*, noir / blanc à faible
//      opacité, hexadécimal R=G=B à ±6) — exceptions listées une par une ;
//   2. les tons 662 : écart max-min des canaux RVB ≥ 14 (fonds clairs) et
//      ≥ 24 (pastilles, filets, textes et icônes atténués), 3 profils, clair
//      et sombre ;
//   3. une réservation terminée ne revient plus sur l'accueil prestataire ;
//   4. captures (GRIS662_SHOT=<dossier>) des écrans à 360 dp.
//
//   GRIS662_SHOT=~/hopetsit-social/captures_661/retour_daniel \
//     flutter test test/gris662_test.dart
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/services/my_link607.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/widgets/follow_card661.dart';
import 'package:hopetsit/widgets/status0912.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

/// Fichiers du périmètre (sources).
const List<String> kGris662Files = <String>[
  'lib/views/pet_sitter/home/sitter_homescreen.dart',
  'lib/views/shared/widgets/home0812_kit.dart',
  'lib/views/shared/provider_quick_actions.dart',
  'lib/views/shared/widgets/home_empty_kit.dart',
  'lib/widgets/provider_todo661.dart',
  'lib/widgets/follow_card661.dart',
  'lib/widgets/status0912.dart',
  'lib/views/booking/widgets/booking_hub0812.dart',
  'lib/views/booking/widgets/booking_hub_page0812.dart',
  'lib/views/booking/widgets/booking_hub_view0812.dart',
  'lib/views/booking/widgets/booking_tiles0812.dart',
  'lib/views/booking/widgets/booking_ui_kit.dart',
  'lib/views/booking/widgets/booking_when655.dart',
  'lib/views/booking/widgets/hub_money0912.dart',
  'lib/views/booking/widgets/rdv661.dart',
  'lib/views/booking/booking_agreement_screen.dart',
  'lib/views/booking/handover/handover_action_sheet.dart',
  'lib/views/pet_owner/posts/widgets/cand661.dart',
  'lib/views/pet_owner/posts/widgets/pay661.dart',
  'lib/views/pet_sitter/applications/my_applications651_screen.dart',
];

/// Exceptions justifiées, une par une (fichier → texte exact de la ligne).
const Map<String, String> kGris662Exceptions = <String, String>{
  // Card662 s'appuie sur la carte du kit en lui PASSANT ses tons teintés
  // (surface et filet du profil) : aucun neutre du kit n'est lu.
  'lib/widgets/status0912.dart#1': 'Widget build(BuildContext context) => Card661u(',
  // 664 — rien n'est peint : l'appel donne au kit la couleur du profil (sinon
  // vignettes et contours restaient rosés sur la page bleue ou verte).
  'lib/views/booking/widgets/booking_hub_page0812.dart#1': 'U661.bg(context, accent: accent);',
  // Pill662 renvoie la pastille du kit seulement pour le ton « À faire »
  // (jaune doux #FDF1D2 / brun #7A5200), jamais pour le neutre.
  'lib/widgets/status0912.dart#2': 'return Pill661(label: label, tone: tone, icon: icon);',
};

final RegExp _greyApi = RegExp(
    r'Colors\.grey\b|Colors\.grey\[|Colors\.blueGrey|Colors\.black(12|26|38|45|54)\b|'
    r'Colors\.white(70|60|54|38|24|12|10)\b|AppColors\.grey(Color|300Color|500Color|700Color|Text)\b|'
    r'U661\.(soft|muted|quiet|line|bg)\(|U661\.(lineDark|lineLight|quietLight|quietDark|ivory)\b|'
    r'\bBackdrop661\(|\bSecondary661\(|\bPill661\(|\bCard661u\(|\bDivider661\(|\bFact661\(|\bAmountRow661\(|\bAvatar661\(|'
    r'T661\.(caption|secondary)\(context\)');
final RegExp _hex = RegExp(r'0x([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})');

int _spread(Color c) {
  final r = (c.r * 255).round(), g = (c.g * 255).round(), b = (c.b * 255).round();
  final mx = [r, g, b].reduce((a, x) => a > x ? a : x);
  final mn = [r, g, b].reduce((a, x) => a < x ? a : x);
  return mx - mn;
}

String _iso(DateTime d) => d.toUtc().toIso8601String();
String _day(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

enum _St { toPay, confirmed, codeDue, done }

/// Réservation (format `GET /bookings/my`) : Rex, Camille propriétaire,
/// Paul promeneur (ou Léa gardienne).
Map<String, dynamic> _raw(String id, {_St st = _St.confirmed, String role = 'walker'}) {
  final t = DateTime.now();
  final DateTime start = switch (st) {
    _St.confirmed || _St.toPay => DateTime(t.year, t.month, t.day + 3, 14),
    _St.done => DateTime(t.year, t.month, t.day - 2, 13, 17),
    _St.codeDue => t.add(const Duration(minutes: 30)),
  };
  final bool walk = role == 'walker';
  final DateTime end = walk ? start.add(const Duration(hours: 1)) : start.add(const Duration(days: 2));
  return jsonDecode(jsonEncode(<String, dynamic>{
    'id': id,
    'status': switch (st) { _St.done => 'completed', _St.toPay => 'agreed', _ => 'paid' },
    'paymentStatus': st == _St.toPay ? 'pending' : 'paid',
    'confirmationStatus': st == _St.done ? 'confirmed' : 'awaiting_start',
    'date': _iso(start),
    'startDate': _iso(start),
    'endDate': _iso(end),
    'serviceDay': _day(start),
    'endDay': _day(end),
    'dayOnly': false,
    'handoverOpensAt661': _iso(start.subtract(const Duration(hours: 2))),
    'timeSlot': '${start.hour.toString().padLeft(2, '0')}:${start.minute.toString().padLeft(2, '0')}',
    'serviceType': walk ? 'dog_walking' : 'pet_sitting',
    'duration': 60,
    'handover': <String, dynamic>{
      if (st == _St.done) ...<String, dynamic>{
        'pickupProviderAt': _iso(start),
        'pickupOwnerConfirmedAt': _iso(start),
        'returnProviderAt': _iso(end),
        'returnOwnerConfirmedAt': _iso(end),
      },
    },
    if (st == _St.done) 'serviceStartedAt': _iso(start),
    if (st == _St.done) 'serviceEndedAt': _iso(end),
    'pets': <Map<String, dynamic>>[
      <String, dynamic>{'id': 'p1', 'petName': walk ? 'Iti' : 'Rex', 'category': 'dog', 'breed': 'Labrador'},
    ],
    'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand'},
    if (walk) 'walker': <String, dynamic>{'id': 'w-1', 'name': 'Paul Martin'},
    if (!walk) 'sitter': <String, dynamic>{'id': 's-1', 'name': 'Léa Bernard'},
    'pricing': <String, dynamic>{
      'basePrice': 10, 'totalPrice': 12, 'platformFee': 2, 'netPayout': 10, 'currency': 'EUR',
    },
    'totalAmount': 12,
    'createdAt': '2026-12-01T10:00:00Z',
    'updatedAt': _iso(t.subtract(const Duration(days: 1))),
    'meeting661': <String, dynamic>{
      'placeLabel': 'owner_home',
      'whose': 'owner',
      'address': '12 rue des Lilas, 75011 Paris',
      'lat': 48.8589,
      'lng': 2.3800,
      'ownerFirstName': 'Camille',
      'providerFirstName': walk ? 'Paul' : 'Léa',
    },
  })) as Map<String, dynamic>;
}

Map<String, dynamic> _post() {
  final d = DateTime.now().add(const Duration(days: 6));
  return <String, dynamic>{
    'id': 'p2', 'postType': 'text', 'body': 'Promenade de Rex',
    'startDate': '${_day(d)}T09:00:00.000Z', 'endDate': '${_day(d)}T10:00:00.000Z',
    'serviceTypes': <String>['dog_walking', 'pet_sitting'],
    'budget': 12, 'priceFixed': true,
    'location': <String, dynamic>{'city': 'Zone test', 'lat': -35.0, 'lng': -30.005},
    'createdAt': '2026-12-10T08:00:00.000Z',
    'owner': <String, dynamic>{'id': 'o-9', 'name': 'Camille Essai', 'email': '', 'avatar': ''},
    'pets': <Map<String, dynamic>>[
      <String, dynamic>{'id': 'pet1', 'petName': 'Rex', 'avatar': '', 'photos': <String>[], 'category': ''},
    ],
  };
}

const Map<String, dynamic> _empty = <String, dynamic>{
  'posts': <dynamic>[], 'bookings': <dynamic>[], 'notifications': <dynamic>[], 'blocks': <dynamic>[],
  'blockedUsers': <dynamic>[], 'applications': <dynamic>[], 'conversations': <dynamic>[],
  'pets': <dynamic>[], 'count': 0,
};

const Key _kShot = Key('gris662_shot');
const double _w = 360;

Future<void> _pump(WidgetTester t, Widget w, {Brightness b = Brightness.light, double h = 800}) async {
  lotdPhone(t, width: _w, height: h);
  await t.pumpWidget(RepaintBoundary(key: _kShot, child: lotdApp(w, brightness: b)));
  await lotdSettle(t, frames: 12);
  expect(t.takeException(), isNull);
}

Future<void> _shot(WidgetTester t, String name) async {
  final dir = Platform.environment['GRIS662_SHOT'] ?? '';
  if (dir.isEmpty) return;
  final RenderRepaintBoundary b = t.renderObject(find.byKey(_kShot)) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await t.pump();
  try {
    await t.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 3);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(dir).createSync(recursive: true);
      File('$dir/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await t.pump();
  }
}

Future<void> _provider(String role, List<Map<String, dynamic>> bookings) async {
  await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
    'id': role == 'walker' ? 'w-1' : 's-1',
    '_id': role == 'walker' ? 'w-1' : 's-1',
    'name': role == 'walker' ? 'Paul Martin' : 'Léa Bernard',
    'email': 'test@example.test', 'role': role, 'city': 'Zone test',
    'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': -35.0, 'lng': -30.0},
  });
  resetMyLinkCache607();
  lotdResponder = (req) {
    final p = req.url.path;
    if (p.endsWith('/posts/requests')) return <String, dynamic>{'posts': <dynamic>[_post()]};
    if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
    for (final b in bookings) {
      if (p.endsWith('/bookings/${b['id']}')) return <String, dynamic>{'booking': b};
    }
    return _empty;
  };
}

void main() {
  setUpAll(() async {
    for (final l in <String>['fr', 'fr_FR']) {
      await initializeDateFormatting(l);
    }
    await raffine661LoadFonts();
  });

  group('1. sources sans gris', () {
    for (final f in kGris662Files) {
      test(f, () {
        final lines = File(f).readAsLinesSync();
        final bad = <String>[];
        for (var i = 0; i < lines.length; i++) {
          final l = lines[i];
          if (l.trimLeft().startsWith('//')) continue;
          final where = '$f:${i + 1}';
          final bool excused = kGris662Exceptions.entries
              .any((e) => e.key.startsWith('$f#') && l.trim() == e.value);
          if (excused) continue;
          if (_greyApi.hasMatch(l)) bad.add('$where  ${l.trim()}');
          for (final m in _hex.allMatches(l)) {
            final r = int.parse(m.group(2)!, radix: 16);
            final g = int.parse(m.group(3)!, radix: 16);
            final b = int.parse(m.group(4)!, radix: 16);
            final mx = [r, g, b].reduce((a, x) => a > x ? a : x);
            final mn = [r, g, b].reduce((a, x) => a < x ? a : x);
            final pure = (r == 255 && g == 255 && b == 255) || (r == 0 && g == 0 && b == 0);
            if (!pure && mx - mn <= 6) bad.add('$where  gris ${m.group(0)}');
          }
        }
        expect(bad, isEmpty, reason: bad.join('\n'));
      });
    }
  });

  group('2. tons 662 : écart des canaux', () {
    for (final role in <String>['owner', 'sitter', 'walker']) {
      for (final b in Brightness.values) {
        testWidgets('$role ${b.name}', (t) async {
          final a = AppColors.roleAccent(role);
          late Map<String, Color> soft, light;
          await t.pumpWidget(MaterialApp(
            theme: ThemeData(brightness: b),
            home: Builder(builder: (c) {
              light = <String, Color>{
                'bg': G662.bg(c, accent: a),
                'surface': G662.surface(c, accent: a),
              };
              soft = <String, Color>{
                'line': G662.line(c, accent: a),
                'quiet': G662.quiet(c, accent: a),
                'soft': G662.soft(c, accent: a),
                'muted': G662.muted(c, accent: a),
                'deep': G662.deep(c, accent: a),
                'outline': G662.outline(c, accent: a),
              };
              return const SizedBox();
            }),
          ));
          final bad = <String>[];
          light.forEach((k, v) {
            if (_spread(v) < 14) bad.add('$k ${_spread(v)} $v');
          });
          soft.forEach((k, v) {
            // Le fond d'une pastille sombre (quiet) est un fond : seuil 14.
            final min = (b == Brightness.dark && k == 'quiet') ? 14 : 24;
            if (_spread(v) < min) bad.add('$k ${_spread(v)} $v');
          });
          expect(bad, isEmpty, reason: bad.join('\n'));
        });
      }
    }

    test('statut neutre : profil pâle, plus de beige ; contraste ≥ 4,5', () {
      for (final role in <String>['owner', 'sitter', 'walker']) {
        AppColors.activeRoleOverride = role;
        for (final dark in <bool>[false, true]) {
          final c = statusColorsFor0912(StatusTone0912.neutral, dark: dark);
          expect(_spread(c.bg), greaterThanOrEqualTo(dark ? 14 : 24), reason: '$role $dark fond');
          expect(_spread(c.fg), greaterThanOrEqualTo(24), reason: '$role $dark texte');
          expect(contrastRatio0912(c.fg, c.bg), greaterThanOrEqualTo(4.5));
          expect(contrastRatio0912(Colors.white, c.button), greaterThanOrEqualTo(4.5));
        }
      }
      AppColors.activeRoleOverride = null;
    });
  });

  group('3. action finie = plus sur l\'accueil', () {
    test('providerFollowBooking661 : terminée → rien ; à venir → la carte', () {
      final done = BookingModel.fromJson(_raw('d1', st: _St.done));
      final up = BookingModel.fromJson(_raw('u1'));
      expect(providerFollowBooking661(<BookingModel>[done]), isNull);
      expect(providerFollowBooking661(<BookingModel>[done, up]), same(up));
      // Le propriétaire garde sa fonction (lue par son accueil).
      expect(recentDoneBooking661(<BookingModel>[done], isOwner: false), isNotNull);
    });

    test('doublons pastille / phrase', () {
      expect(statusDetail662('Terminée · gains en route vers ton wallet', 'Terminée'),
          'Gains en route vers ton wallet');
      expect(statusDetail662('En cours', 'En cours'), '');
      expect(statusDetail662('Paiement reçu', 'Terminée'), 'Paiement reçu');
      expect(samePrefix662('Terminée · gains en route', 'Terminée'), isTrue);
      expect(samePrefix662('En cours', 'En cours'), isTrue);
      expect(samePrefix662('Réservation confirmée', 'Payée'), isFalse);
    });
  });

  group('4. écrans (captures 360 dp)', () {
    tearDown(() async {
      AppColors.activeRoleOverride = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    group('promeneur', () {
      setUp(() => lotdSetUp(role: 'walker'));

      testWidgets('10 accueil promeneur : la promenade terminée n\'y est plus', (t) async {
        await _provider('walker', <Map<String, dynamic>>[_raw('d1', st: _St.done)]);
        Get.put(WalkerBookingsController(), permanent: true);
        await _pump(t, const SitterHomescreen(), h: 1500);
        expect(Get.find<WalkerBookingsController>().bookings.length, 1);
        expect(find.byKey(const ValueKey<String>('suivi661_home_follow')), findsNothing);
        expect(find.byKey(const ValueKey<String>('rdv661_home_follow')), findsNothing);
        expect(find.textContaining('gains en route'), findsNothing);
        expect(find.text('Suivre mon versement'), findsNothing);
        // 667 — « portefeuille » en français (décision de Daniel du 15/12).
        expect(find.text('Mon portefeuille'), findsOneWidget);
        await _shot(t, '10_promeneur_accueil');
      });

      testWidgets('12 accueil promeneur : « À faire » saisir le code', (t) async {
        await _provider('walker', <Map<String, dynamic>>[_raw('c1', st: _St.codeDue)]);
        Get.put(WalkerBookingsController(), permanent: true);
        await _pump(t, const SitterHomescreen(), h: 1100);
        expect(find.byKey(const ValueKey<String>('suivi661_home_todo')), findsOneWidget);
        await _shot(t, '12_promeneur_a_faire_code');
      });

      testWidgets('14 Réservations promeneur, onglet Terminées : « Suivre mon versement »', (t) async {
        await _provider('walker', <Map<String, dynamic>>[_raw('d1', st: _St.done)]);
        await _pump(t, const WalkerBookingsScreen(), h: 900);
        await t.tap(find.byKey(const ValueKey<String>('booking_tab_history')));
        await lotdSettle(t, frames: 6);
        expect(find.byKey(const ValueKey<String>('bh0812_card_d1')), findsOneWidget);
        expect(find.text('Suivre mon versement'), findsOneWidget);
        // « Terminée » une seule fois sur la carte (pastille, pas la phrase).
        expect(
            find.descendant(
                of: find.byKey(const ValueKey<String>('bh0812_card_d1')), matching: find.text('Terminée')),
            findsOneWidget);
        await _shot(t, '14_reservations_promeneur_terminees');
      });

      testWidgets('15 Mon rendez-vous (promeneur, payé)', (t) async {
        final raw = _raw('r1');
        await _provider('walker', <Map<String, dynamic>>[raw]);
        final pc = Get.put(ProfileController());
        pc.profile.value = ProfileModel.fromJson(<String, dynamic>{
          'id': 'w-1', 'name': 'Paul Martin', 'email': 'test@example.test', 'city': 'Paris',
        });
        await _pump(t, BookingAgreementScreen(booking: BookingModel.fromJson(raw), viewerRole: 'walker'), h: 1300);
        expect(find.text('Mon rendez-vous'), findsOneWidget);
        await _shot(t, '15_mon_rendez_vous');
      });

      testWidgets('18 accueil promeneur, sombre', (t) async {
        await _provider('walker', <Map<String, dynamic>>[_raw('u1')]);
        Get.put(WalkerBookingsController(), permanent: true);
        await _pump(t, const SitterHomescreen(), b: Brightness.dark, h: 1500);
        await _shot(t, '18_promeneur_sombre');
      });
    });

    group('gardien', () {
      setUp(() => lotdSetUp(role: 'sitter'));

      testWidgets('11 accueil gardien : réservation à venir, aucune terminée', (t) async {
        await _provider('sitter', <Map<String, dynamic>>[
          _raw('s1', role: 'sitter'),
          _raw('s2', st: _St.done, role: 'sitter'),
        ]);
        Get.put(SitterBookingsController(), permanent: true);
        await _pump(t, const SitterHomescreen(), h: 1500);
        expect(find.textContaining('gains en route'), findsNothing);
        await _shot(t, '11_gardien_accueil');
      });
    });

    group('propriétaire', () {
      setUp(() => lotdSetUp(role: 'owner'));

      testWidgets('13 Réservations propriétaire', (t) async {
        final List<Map<String, dynamic>> list = <Map<String, dynamic>>[
          _raw('o1', st: _St.toPay),
          _raw('o2'),
        ];
        lotdResponder = (req) =>
            req.url.path.endsWith('/bookings/my') ? <String, dynamic>{'bookings': list} : _empty;
        await _pump(t, const OwnerBookingsScreen(), h: 900);
        await _shot(t, '13_reservations_proprietaire');
      });
    });
  });
}
