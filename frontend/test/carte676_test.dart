// 676 (PAM, lot B, 01/01/2027) — PawMap et fin de réservation :
//   6. « Ma demande » quitte la carte quand elle est réservée, fermée ou passée ;
//   29. aucune étiquette de prix sur « Ma demande », les boutons, le bandeau, une voisine ;
//   9 / 28. « Retour à mes réservations » en un appui, fond à pattes ;
//   25. « Envoyer ton code à … ? » dit quelle réservation ;
//   26. « À faire » : un seul gros bouton, « Montrer mon code » en lien.
// Dates toujours relatives à aujourd'hui. Captures (CARTE676=<dossier>).
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart' show LatLng;
// ignore: depend_on_referenced_packages
import 'package:google_maps_flutter_platform_interface/google_maps_flutter_platform_interface.dart' show GoogleMapsFlutterPlatform;
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/carte676_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/booking/handover/send_code672.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/map/paw_map_screen.dart';
import 'package:hopetsit/views/map/widgets/pawmap_chrome667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_overlap607.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart' show PawMapPinPainter, ensurePawPinFonts, kPawPinPoppins, pawBubbleBodyW639;
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';
import 'package:hopetsit/widgets/todo_card661.dart';
import 'package:hopetsit/widgets/ui661.dart';

import 'lotd_harness.dart';
import 'pawmap667_harness.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
String get _out => Platform.environment['CARTE676'] ?? '';
Finder _k(String s) => find.byKey(ValueKey<String>(s));

Map<String, dynamic> _post(String id, {double dx = 0, double dy = 0, Map<String, dynamic> more = const <String, dynamic>{}}) {
  final p = benchAt667(dx, dy);
  final d = DateTime.now().add(const Duration(days: 5));
  return <String, dynamic>{
    'id': id,
    'postType': 'request',
    'status': 'open',
    'ownerId': 'u-test',
    'ownerName': 'Moi',
    'serviceTypes': ['pet_sitting'],
    'startDate': d.toIso8601String(),
    'endDate': d.add(const Duration(days: 2)).toIso8601String(),
    'location': {'city': 'Paris', 'lat': p.latitude, 'lng': p.longitude},
    'currency': 'EUR',
    'createdAt': DateTime.now().toIso8601String(),
    'reservedBy': null,
    ...more,
  };
}

const Map<String, dynamic> _reserved = <String, dynamic>{
  'bookingId': 'b1', 'providerRole': 'sitter', 'providerId': 's1', 'providerName': '', 'reservedAt': null,
};

Map<String, dynamic> _booking({String cs = 'awaiting_start', int days = 0, String service = 'dog_walking', String provider = 'Paul Martin', String pet = 'Rex', DateTime? start}) {
  final DateTime s = start ?? DateTime.now();
  final bool walk = service == 'dog_walking';
  return jsonDecode(jsonEncode(<String, dynamic>{
    'id': '64b0000000000000000000b1',
    'status': 'paid',
    'paymentStatus': 'paid',
    'confirmationStatus': cs,
    'date': s.toUtc().toIso8601String(),
    'startDate': s.toUtc().toIso8601String(),
    if (days > 0) 'endDate': s.add(Duration(days: days)).toUtc().toIso8601String(),
    'serviceType': service,
    'handoverCode': '5228',
    'handover': <String, dynamic>{},
    'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'p1', 'petName': pet, 'category': 'dog'}],
    'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand'},
    (walk ? 'walker' : 'sitter'): <String, dynamic>{'id': 'w-1', 'name': provider},
    'providerRole': walk ? 'walker' : 'sitter',
    'pricing': <String, dynamic>{'basePrice': 5, 'totalPrice': 6, 'currency': 'EUR'},
    'totalAmount': 6,
    'createdAt': DateTime.now().subtract(const Duration(days: 9)).toUtc().toIso8601String(),
    'meeting661': <String, dynamic>{'ownerFirstName': 'Camille', 'providerFirstName': provider.split(' ').first, 'placeLabel': 'owner_home'},
  })) as Map<String, dynamic>;
}

Future<void> _pump(WidgetTester t, Widget child, {String lang = 'fr', double width = 375, double height = 812, double scale = 1, Brightness brightness = Brightness.light}) async {
  Get.locale = Locale(lang);
  lotdPhone(t, width: width, height: height);
  await t.pumpWidget(RepaintBoundary(
    key: benchShot667,
    child: lotdApp(Builder(builder: (c) => MediaQuery(
          data: MediaQuery.of(c).copyWith(textScaler: TextScaler.linear(scale)),
          child: child,
        )), brightness: brightness),
  ));
  Get.updateLocale(Locale(lang));
  await lotdSettle(t, frames: 4);
}

/// Gris au sens du garde-fou : presque pas de couleur, ni noir ni blanc.
bool _grey(Color c) {
  if (c.a < 0.05) return false;
  final h = HSLColor.fromColor(c);
  return h.lightness > 0.14 && h.lightness < 0.965 && h.saturation < 0.12;
}

/// Couleurs des textes, icônes, fonds, contours et ombres affichés.
Set<Color> _colors(WidgetTester t) {
  final out = <Color>{};
  void deco(Decoration? d) {
    if (d is! BoxDecoration) return;
    if (d.color != null) out.add(d.color!);
    out.addAll(d.gradient?.colors ?? const <Color>[]);
    final b = d.border;
    if (b is Border) out.add(b.top.color);
  }

  for (final w in t.allWidgets) {
    if (w is RichText) {
      w.text.visitChildren((sp) {
        final c = sp.style?.color;
        if (c != null) out.add(c);
        return true;
      });
    } else if (w is DecoratedBox) {
      deco(w.decoration);
    } else if (w is ColoredBox) {
      out.add(w.color);
    } else if (w is Material && w.color != null) {
      out.add(w.color!);
    }
  }
  return out;
}

String _all(WidgetTester t) => t.widgetList<Text>(find.byType(Text)).map((w) => w.data ?? '').join('\n');

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  test('textes : 9 langues, mêmes clés, aucun vide', () {
    expect(carte676I18n.keys.toSet(), _langs.toSet());
    for (final e in carte676I18n.entries) {
      expect(e.value.keys.toSet(), carte676I18n['fr']!.keys.toSet(), reason: e.key);
      for (final v in e.value.values) {
        expect(v.trim(), isNotEmpty, reason: e.key);
      }
    }
  });

  group('6 — « Ma demande » attend-elle encore un gardien ?', () {
    final now = DateTime(2027, 1, 10, 15); // toujours passé à la fonction
    bool w(Map<String, dynamic> more) => pawMyRequestWaiting676(<String, dynamic>{
          'postType': 'request', 'status': 'open', 'startDay': '2027-01-12', 'endDay': '2027-01-14', ...more,
        }, now: now);
    test('ouverte oui ; réservée, fermée, passée, offre : non', () {
      expect(w({}), isTrue);
      expect(w({'reservedBy': _reserved}), isFalse);
      expect(w({'status': 'closed'}), isFalse);
      expect(w({'startDay': '2027-01-05', 'endDay': '2027-01-09'}), isFalse);
      expect(w({'postType': 'offer'}), isFalse);
    });
    test('annulée : réservation vidée par le serveur, elle revient', () {
      expect(w({'reservedBy': null}), isTrue);
      expect(w({'reservedBy': {'bookingId': null, 'providerName': ''}}), isTrue);
    });
    test('dans le doute elle reste : en cours, dernier jour, sans date, dates à prévoir', () {
      expect(w({'startDay': '2027-01-08', 'endDay': '2027-01-11'}), isTrue);
      expect(w({'startDay': '2027-01-08', 'endDay': '2027-01-10'}), isTrue);
      expect(w({'startDay': null, 'endDay': null}), isTrue);
      expect(w({'startDay': '2026-01-01', 'endDay': '2026-01-01', 'dateMode': 'tbd'}), isTrue);
    });
  });

  group('PawMap, vrai écran', () {
    Set<String> ids() => FakeMaps667.instance.objects.markers.map((m) => m.markerId.value).toSet();

    testWidgets('réservée ou passée : plus de « Ma demande » ; celle qui attend reste', (t) async {
      final old = DateTime.now().subtract(const Duration(days: 4)).toIso8601String();
      await Bench667(role: 'owner', respond: (p) => p.endsWith('/posts/my')
          ? <String, dynamic>{'posts': [
              _post('wait', dx: -60, dy: -60),
              _post('taken', dx: 70, dy: -90, more: {'reservedBy': _reserved}),
              _post('past', dx: 60, dy: 60, more: {'startDate': old, 'endDate': old}),
            ]}
          : null).pump(t);
      expect(ids(), contains('myreq_wait'));
      expect(ids().where((i) => i.contains('taken') || i.contains('past')), isEmpty);
      await Bench667.close(t);
    });

    testWidgets('payée pendant que je suis ailleurs : partie au retour sur la carte ; annulée : revenue', (t) async {
      bool taken = false;
      await Bench667(role: 'owner', respond: (p) => p.endsWith('/posts/my')
          ? <String, dynamic>{'posts': [_post('mine', dx: -60, dy: -60, more: {'reservedBy': taken ? _reserved : null})]}
          : null).pump(t);
      expect(ids(), contains('myreq_mine'));
      final st = t.state(find.byType(PawMapScreen));
      Future<void> back() async {
        // L'horloge de l'écran est la vraie : on attend les 10 s de repos.
        await t.runAsync(() => Future<void>.delayed(const Duration(seconds: 10, milliseconds: 200)));
        // ignore: invalid_use_of_protected_member
        st.didChangeDependencies();
        await Bench667.settle(t);
      }

      // Les lectures d'ouverture (et leur garde-fou) sont passées ; sans retour sur l'onglet, rien ne relit.
      await Bench667.settle(t, rounds: 60);
      taken = true;
      await Bench667.settle(t);
      expect(ids(), contains('myreq_mine'));
      await back();
      expect(ids().where((i) => i.startsWith('myreq_')), isEmpty);
      taken = false;
      await back();
      expect(ids(), contains('myreq_mine'));
      await Bench667.close(t);
    });

    // Gardiens semés partout, prix longs : aucune étiquette ne se pose sur quelque chose.
    for (final (String name, String cur, double price, Locale loc, Size size) in const [
      ('wons', 'KRW', 180000.0, Locale('ko', 'KR'), Size(393, 852)),
      ('yens', 'JPY', 18000.0, Locale('ja', 'JP'), Size(393, 852)),
      ('wons, petit téléphone', 'KRW', 180000.0, Locale('ko', 'KR'), Size(320, 568)),
      ('euros, allemand', 'EUR', 25.0, Locale('de', 'DE'), Size(393, 852)),
    ]) {
      testWidgets('29 — $name : rien sous une étiquette de prix', (t) async {
        final members = <Map<String, dynamic>>[
          for (var i = 0; i < 30; i++)
            benchMember667('m$i', i.isEven ? 'sitter' : 'walker', 'Nom$i',
                (i % 5 - 2) * 62.0 + ((i ~/ 5).isOdd ? 18 : 0), (i ~/ 5 - 2) * 74.0 + 20,
                price: price, more: {'currency': cur}),
        ];
        await Bench667(role: 'owner', locale: loc, size: size, members: members,
            respond: (p) => p.endsWith('/posts/my')
                ? <String, dynamic>{'posts': [_post('mine', dx: 20, dy: size.height > 700 ? 78 : -20)]}
                : null).pump(t);
        final live = Get.find<LiveMapService>();
        final LatLng f = benchAt667(-40, 130);
        live.friendPositions['f1'] = FriendPosition(
            userId: 'f1', role: 'walker', latitude: f.latitude, longitude: f.longitude,
            at: DateTime.now(), lastSeenAt: DateTime.now(), sharing: true, name: 'Léa', avatar: '');
        await Bench667.settle(t);
        if (_out.isNotEmpty) await Bench667.shot(t, '$_out/prix_${name.replaceAll(RegExp('[ ,]+'), '_')}.png');

        final Map<String, Rect> tags = PawMapScreen.debugTags676;
        expect(tags, isNotEmpty, reason: 'des prix sont bien affichés');
        // Point visé par la caméra, à l'écran (marge donnée à Google).
        final pad = FakeMaps667.instance.config.padding!;
        final eye = Offset((pad.left + size.width - pad.right) / 2, (pad.top + size.height - pad.bottom) / 2);
        final blocks = <String, Rect>{
          for (final k in ['pawmap_btn_locate', 'pawmap_spots_pill', 'pawmap_action_publish', 'pawmap_direct_bar'])
            k: t.getRect(_k(k)),
          'menu': t.getRect(find.byType(PawTabBar)),
          for (var i = 0; i < find.byType(PawMapSideBar667).evaluate().length; i++)
            'barre$i': t.getRect(find.byType(PawMapSideBar667).at(i)),
          for (final e in PawMapScreen.debugLayout622.entries)
            if (e.key.startsWith('myreq_')) e.key: e.value.shift(eye),
          'ami en direct': pawCircleRect(
              pawMercatorPx(f.latitude, f.longitude, kBenchZoom667) -
                  pawMercatorPx(kBenchCenter667.latitude, kBenchCenter667.longitude, kBenchZoom667) + eye, 20),
        };
        if (size.height > 700) expect(blocks.keys.where((k) => k.startsWith('myreq_')), isNotEmpty);
        for (final tag in tags.entries) {
          final r = tag.value.shift(eye);
          for (final b in blocks.entries) {
            expect(r.overlaps(b.value), isFalse, reason: 'prix ${tag.key} $r sur ${b.key} ${b.value}');
          }
          for (final o in tags.entries) {
            if (o.key != tag.key) expect(r.overlaps(o.value.shift(eye)), isFalse, reason: '${tag.key} / ${o.key}');
          }
          for (final o in PawMapScreen.debugLayout622.entries) {
            if (o.key == tag.key || o.key.startsWith('myreq_')) continue;
            expect(r.overlaps(pawCircleRect(o.value.shift(eye).center, 16)), isFalse,
                reason: 'prix ${tag.key} sur épingle ${o.key}');
          }
        }
        await Bench667.close(t);
      });
    }

    // Cas exacts de la capture du 23/12 : une épingle juste au-dessus de « Ma demande », une autre au-dessus de « Publier ».
    for (final Size size in const [Size(393, 852), Size(320, 640)]) {
      testWidgets('29 — ${size.width.toInt()} px : pas de prix sur « Ma demande » ni sur « Publier », le prix libre reste', (t) async {
        final double up = (size.height - 852) / 2; // écran plus court : tout se rapproche du centre
        Future<void> go(List<Map<String, dynamic>> m) => Bench667(role: 'owner', size: size, members: m,
            respond: (p) => p.endsWith('/posts/my') ? <String, dynamic>{'posts': [_post('mine', dx: -55, dy: -30)]} : null).pump(t);
        await go([
          benchMember667('dessus', 'sitter', 'Nora', -55, -110, price: 25),
          benchMember667('libre', 'sitter', 'Hugo', 45, 70 + up / 4, price: 25),
        ]);
        expect(ids(), containsAll(<String>['myreq_mine', 'nearby_dessus', 'nearby_libre']));
        expect(PawMapScreen.debugTags676.keys, <String>['nearby_libre']);
        // Une épingle juste au-dessus du bouton « Publier ».
        final pad = FakeMaps667.instance.config.padding!;
        final eye = Offset((pad.left + size.width - pad.right) / 2, (pad.top + size.height - pad.bottom) / 2);
        final Offset pub = t.getRect(_k('pawmap_action_publish')).topCenter - eye;
        await Bench667.close(t);
        await go([benchMember667('bas', 'sitter', 'Nora', pub.dx - 20, pub.dy - 30, price: 25)]);
        expect(ids(), contains('nearby_bas'));
        expect(PawMapScreen.debugTags676, isEmpty);
        await Bench667.close(t);
      });
    }

    testWidgets('29 — capture coréenne du 23/12 : pas de prix sur un PawSpot, un lieu, un ami en direct', (t) async {
      // Trois gardiens, chacun avec quelque chose juste dessous ; un quatrième, libre.
      final spot = benchAt667(-60, -40), place = benchAt667(60, -50), friend = benchAt667(-55, 110);
      await Bench667(role: 'owner', locale: const Locale('ko', 'KR'), prefs: const <String, dynamic>{},
          members: [
            benchMember667('spot', 'sitter', 'Nora', -60, -120, price: 16800, more: const {'currency': 'KRW'}),
            benchMember667('lieu', 'sitter', 'Hugo', 60, -120, price: 16800, more: const {'currency': 'KRW'}),
            benchMember667('ami', 'sitter', 'Zoe', -75, 65, price: 16800, more: const {'currency': 'KRW'}),
            benchMember667('libre', 'sitter', 'Ana', 60, 60, price: 16800, more: const {'currency': 'KRW'}),
          ],
          respond: (p) => p.contains('/pawspots/nearby')
              ? <String, dynamic>{'spots': [{'id': 'sp1', 'type': 'park', 'name': 'Parc', 'lat': spot.latitude, 'lng': spot.longitude}]}
              : p.contains('/map-pois/nearby')
                  ? <String, dynamic>{'pois': [{'id': 'v1', 'title': 'Clinique', 'category': 'vet', 'location': {'type': 'Point', 'coordinates': [place.longitude, place.latitude]}}]}
                  : null).pump(t);
      Get.find<LiveMapService>().friendPositions['f1'] = FriendPosition(
          userId: 'f1', role: 'walker', latitude: friend.latitude, longitude: friend.longitude,
          at: DateTime.now(), lastSeenAt: DateTime.now(), sharing: true, name: 'Léa', avatar: '');
      // Premier écran du fichier : les couches mettent plus de temps à arriver.
      for (var i = 0; i < 12 && !ids().containsAll(<String>['pawspot_sp1', 'poi_v1']); i++) {
        await Bench667.settle(t);
      }
      await Bench667.settle(t);
      if (_out.isNotEmpty) await Bench667.shot(t, '$_out/prix_spot_lieu_ami.png');
      expect(ids(), containsAll(<String>['pawspot_sp1', 'poi_v1', 'friend_f1', 'nearby_spot', 'nearby_lieu', 'nearby_ami']));
      expect(PawMapScreen.debugTags676.keys, <String>['nearby_libre']);
      await Bench667.close(t);
    });

    testWidgets('ami en direct près d\'un bouton : prénom au-dessus du rond ; ailleurs dessous ; suivi : toujours dessous', (t) async {
      await Bench667(role: 'owner').pump(t);
      final live = Get.find<LiveMapService>();
      final pad = FakeMaps667.instance.config.padding!;
      final eye = Offset((pad.left + 393 - pad.right) / 2, (pad.top + 852 - pad.bottom) / 2);
      final Rect pub = t.getRect(_k('pawmap_action_publish')).shift(-eye);
      Future<Offset> anchorAt(double dx, double dy) async {
        final p = benchAt667(dx, dy);
        live.friendPositions['f1'] = FriendPosition(userId: 'f1', role: 'walker', latitude: p.latitude, longitude: p.longitude,
            at: DateTime.now(), lastSeenAt: DateTime.now(), sharing: true, name: 'Léa', avatar: '');
        await Bench667.settle(t);
        return FakeMaps667.instance.objects.markers.firstWhere((m) => m.markerId.value == 'friend_f1').anchor;
      }

      final Offset free = await anchorAt(70, -70);
      final Offset near = await anchorAt(pub.center.dx, pub.top - 32);
      if (_out.isNotEmpty) await Bench667.shot(t, '$_out/ami_pres_bouton.png');
      // Prénom au-dessus : le centre du rond descend dans l'image. (Avant la correction : même ancre partout.)
      expect(near.dy, greaterThan(free.dy + 0.05));
      live.followingUserId.value = 'f1';
      // Même image violette, même ancre : loin du bouton comme tout près.
      final Offset followedFree = await anchorAt(70, -70);
      final Offset followed = await anchorAt(pub.center.dx, pub.top - 32);
      expect(followed.dy, closeTo(followedFree.dy, 0.001));
      live.followingUserId.value = null;
      await Bench667.close(t);
    });

    testWidgets('29 — petite carte : deux candidats proches, wons et yens, bulles entières et séparées', (t) async {
      await t.runAsync(benchFonts667);
      await t.runAsync(ensurePawPinFonts);
      for (final String label in <String>['₩180,000', '¥180,000', '₩1,800,000']) {
        final pins = <CandPin655>[
          for (final (i, d) in const [(0, 0.0), (1, 0.0006)]) CandPin655(id: 'c$i', lat: 37.5063 + d / 3, lng: 127.020 + d, label: label, role: i == 0 ? 'sitter' : 'walker'),
        ];
        final double real = pawBubbleBodyW639([(role: 'sitter', amount: label, unit: '')]);
        debugPrint('petite carte $label : bulle $real');
        const double hLat = 37.5, hLng = 127.02, h = 120, per = 6000;
        final double w = label.length > 8 ? 358 : 328; // Android de 360 pt compris
        final k = math.cos(hLat * math.pi / 180);
        final out = declutterPins655(pins, homeLat: hLat, homeLng: hLng, bubbleW: candBubbleW676(pins), view: (cLat: 37.503, cLng: hLng, sx: per, sy: per, w: w, h: h));
        double x(CandPin655 p) => (p.lng - hLng) * k * per;
        double y(CandPin655 p) => (p.lat - 37.503) * per;
        final a = out.first, b = out.last;
        expect((x(a) - x(b)).abs() >= real || (y(a) - y(b)).abs() >= 29.5, isTrue, reason: '$label ${x(a)},${y(a)} / ${x(b)},${y(b)}');
        for (final p in out) {
          // Ni sur la maison (84 × 50, « Ma demande » comprise), ni hors de la carte.
          final double dy = y(p) - (hLat - 37.503) * per;
          expect(x(p).abs() >= (84 + real) / 2 - 0.5 || dy >= 49.5 || -dy >= 29.5, isTrue, reason: 'maison $label');
          expect(x(p).abs() + real / 2, lessThanOrEqualTo(w / 2), reason: label);
        }
        // Cadrage : chaque bulle entière dans la largeur.
        final f = fitCandMap671(homeLat: hLat, homeLng: hLng, pins: [CandPin655(id: 'g', lat: hLat, lng: 126.9, label: label, role: 'sitter'), CandPin655(id: 'd', lat: hLat, lng: 127.14, label: label, role: 'sitter')], w: w, h: h);
        for (final lng in <double>[126.9, 127.14]) {
          expect(((lng - f.lng) / 360 * 256 * math.pow(2, f.zoom)).abs() + real / 2, lessThanOrEqualTo(w / 2), reason: 'cadre $label');
        }
      }
    });

    for (final String label in <String>['₩180,000', '¥180,000']) {
      testWidgets('29 — petite carte, VRAI widget : $label, deux candidats proches, bulles séparées', (t) async {
        await t.runAsync(benchFonts667);
        await t.runAsync(ensurePawPinFonts);
        await t.runAsync(() => lotdSetUp(role: 'owner'));
        FakeMaps667.instance = FakeMaps667();
        GoogleMapsFlutterPlatform.instance = FakeMaps667.instance;
        lotdPhone(t, width: 390, height: 844);
        final double real = pawBubbleBodyW639([(role: 'sitter', amount: label, unit: '')]);
        final spec = CandMapSpec655(homeLat: 37.5, homeLng: 127.02, walking: false, selectedId: null, onPin: (_) {}, pins: <CandPin655>[
          // 85 pt d'écart : assez pour les 78 pt supposés avant, trop peu pour ces prix.
          CandPin655(id: 'a', lat: 37.4893, lng: 127.02 - 42.5 / 358 * 0.04, label: label, role: 'sitter'),
          CandPin655(id: 'b', lat: 37.4893, lng: 127.02 + 42.5 / 358 * 0.04, label: label, role: 'walker'),
        ]);
        await t.pumpWidget(lotdApp(Scaffold(body: Center(child: SizedBox(width: 358, height: 120, child: candMapEngine655(spec))))));
        await Bench667.settle(t, rounds: 20);
        final m = {for (final x in FakeMaps667.instance.objects.markers) x.markerId.value: x.position};
        expect(m.keys, containsAll(<String>['cand655_home', 'cand655_pin_a', 'cand655_pin_b']));
        // Échelle de la fausse carte : 0,04° sur toute la largeur et toute la hauteur.
        Offset px(LatLng p) => Offset(p.longitude / 0.04 * 358, p.latitude / 0.04 * 120);
        final d = px(m['cand655_pin_a']!) - px(m['cand655_pin_b']!);
        expect(d.dx.abs() >= real || d.dy.abs() >= 29.4, isTrue, reason: 'écart $d, bulle $real');
      });
    }

    testWidgets('29 — la largeur comptée est celle du dessin (Poppins 11 gras + 17), plafonnée à 160', (t) async {
      await t.runAsync(benchFonts667);
      await t.runAsync(ensurePawPinFonts);
      for (final String x in <String>['₩180,000/일', '¥18,000/日', '30 €/Std.', '25 €/jour']) {
        final tp = TextPainter(
            textDirection: TextDirection.ltr,
            maxLines: 1,
            text: TextSpan(text: x, style: const TextStyle(fontFamily: kPawPinPoppins, fontFamilyFallback: ['Roboto'], fontSize: 11, fontWeight: FontWeight.w700, height: 1, letterSpacing: 0)))
          ..layout();
        debugPrint('29 $x : dessin ${tp.width + 17}, avant ${PawMapPinPainter.photoLabelWidth(x) - 8}');
        expect(pawPriceTagWidth676(x), closeTo(tp.width + 17, 1), reason: x);
      }
      expect(pawPriceTagWidth676('₩180,000/일'), greaterThan(pawPriceTagWidth676('25 €')));
      expect(pawPriceTagWidth676('₩' * 60), 160);
    });
  });

  group('fin de réservation', () {
    setUp(() => lotdSetUp(role: 'owner'));
    tearDown(() async {
      navWrapperMounted.value = false;
      requestedTab.value = -1;
      sendCodeForTest672 = null;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    for (final String role in <String>['owner', 'sitter', 'walker']) {
      for (final bool done in <bool>[true, false]) {
        testWidgets('9 / 28 — $role, ${done ? 'confirmé' : 'en attente'} : un appui → Réservations, deux pages plus bas ; fond à pattes', (t) async {
          AppColors.activeRoleOverride = role;
          navWrapperMounted.value = true;
          requestedTab.value = -1;
          await _pump(t, const Scaffold(body: Text('RACINE')));
          Get.to<void>(() => const Scaffold(body: Text('MON RDV')));
          await lotdSettle(t, frames: 6);
          Get.to<void>(() => ReturnStatus667Screen(
              booking: BookingModel.fromJson(_booking(cs: done ? 'confirmed' : 'awaiting_confirmation', service: role == 'sitter' ? 'pet_sitting' : 'dog_walking')),
              role: role, confirmed: done));
          await lotdSettle(t, frames: 6);
          expect(_k(done ? 'ho667_done' : 'ho667_wait'), findsOneWidget);
          expect(find.byType(PawPatternBackground), findsWidgets);
          expect(find.text('Retour à mes réservations'), findsOneWidget);
          if (_out.isNotEmpty) await Bench667.shot(t, '$_out/retour_${role}_${done ? 'ok' : 'attente'}.png');
          lotdRequests.clear();
          await t.tap(_k('back676_bookings'));
          await lotdSettle(t, frames: 8);
          expect(find.text('RACINE'), findsOneWidget);
          expect(find.text('MON RDV'), findsNothing);
          expect(requestedTab.value, 3);
          expect(lotdRequests.where((r) => r.method != 'GET'), isEmpty, reason: 'rien envoyé au serveur');
        });
      }
    }

    for (final String lang in _langs) {
      testWidgets('9 — $lang, 320 px, texte ×1,3 : page de fin et bloc du rendez-vous sans débordement', (t) async {
        AppColors.activeRoleOverride = 'owner';
        final b = BookingModel.fromJson(_booking());
        await _pump(t, ReturnStatus667Screen(booking: b, role: 'owner', confirmed: true), lang: lang, width: 320, height: 640, scale: 1.3);
        expect(t.takeException(), isNull);
        expect(find.text(carte676I18n[lang]!['back676_bookings']!), findsOneWidget);
        expect(t.getBottomLeft(_k('back676_bookings')).dy, lessThan(640));
        await _pump(t, Scaffold(body: SingleChildScrollView(child: RdvBlock661(booking: b, isOwner: true, accent: AppColors.ownerAccent, onWrite: () {}))),
            lang: lang, width: 320, height: 640, scale: 1.3);
        expect(t.takeException(), isNull);
        expect(_k('back676_bookings'), findsOneWidget);
      });
    }

    testWidgets('25 — la fenêtre dit l\'animal et les dates ; rien ne part avant « Envoyer »', (t) async {
      final List<String> sent = <String>[];
      sendCodeForTest672 = (id) async {
        sent.add(id);
        return <String, dynamic>{};
      };
      final b = BookingModel.fromJson(_booking(service: 'pet_sitting', days: 3));
      await _pump(t, Scaffold(body: SendCodeButton672(booking: b)));
      await t.tap(_k('send672_button'));
      await lotdSettle(t, frames: 6);
      final all = _all(t);
      expect(all, contains('Envoyer ton code à Paul ?'));
      expect(all, contains('Rex · ${hubWhenLines664(b).day}'));
      expect(all, contains('Envoie-le quand Rex est avec Paul.'));
      if (_out.isNotEmpty) await Bench667.shot(t, '$_out/envoyer_code.png');
      expect(sent, isEmpty);
      await t.tap(find.text('Envoyer').last);
      await lotdSettle(t, frames: 6);
      expect(sent, <String>['64b0000000000000000000b1']);
      await t.pump(const Duration(seconds: 6));
    });
    for (final String lang in <String>['de', 'ko', 'fr']) {
      testWidgets('25 — $lang, 320 px, garde à cheval sur deux années : entière, les deux années dites', (t) async {
        // Le prochain 30 décembre : toujours à cheval, quel que soit le jour où l'essai tourne.
        final int y = DateTime.now().year;
        final b = BookingModel.fromJson(_booking(service: 'pet_sitting', days: 4, start: DateTime(y, 12, 30, 10), provider: 'Maximiliane Weber', pet: 'Schneeflocke'));
        await _pump(t, Scaffold(body: SendCodeButton672(booking: b)), lang: lang, width: 320, height: 640);
        await t.tap(_k('send672_button'));
        await lotdSettle(t, frames: 6);
        expect(t.takeException(), isNull);
        final line = sendCodeWhen676(b);
        debugPrint('25 $lang : $line');
        expect(line, contains('30'));
        expect(line, contains('${y + 1}'));
        final f = find.textContaining(line);
        expect(f, findsOneWidget);
        expect(t.getRect(f).left, greaterThanOrEqualTo(0));
        expect(t.getRect(f).right, lessThanOrEqualTo(320));
        if (_out.isNotEmpty) await Bench667.shot(t, '$_out/envoyer_code_2ans_$lang.png');
      });
    }
    test('25 — promenade et garde, 9 langues : jamais vide, jamais de clé brute ; sans date : rien', () {
      Get.addTranslations(AppTranslations().keys);
      for (final l in _langs) {
        Get.locale = Locale(l);
        for (final s in <String>['dog_walking', 'pet_sitting']) {
          final w = sendCodeWhen676(BookingModel.fromJson(_booking(service: s, days: s == 'pet_sitting' ? 3 : 0)));
          expect(w, startsWith('Rex · '), reason: l);
          expect(w, isNot(matches(RegExp(r'[a-z]+\d{3}_'))), reason: l);
          expect(w.contains('→'), s == 'pet_sitting', reason: '$l : $w'); // 677 — la même flèche que partout
        }
      }
      Get.locale = const Locale('fr');
      final Map<String, dynamic> none = _booking()..remove('date')..remove('startDate');
      expect(sendCodeWhen676(BookingModel.fromJson(none)), isEmpty);
    });

    Widget card(Map<String, dynamic> raw, String role) {
      final b = BookingModel.fromJson(raw);
      return Scaffold(body: SingleChildScrollView(padding: const EdgeInsets.all(16), child: TodoCard661(
          todo: Todo661.booking(b, classifyHub0812(b, isOwner: role == 'owner')), role: role, onOpenDetail: (_) {})));
    }

    testWidgets('26 — propriétaire, remise : UN gros bouton « Envoyer mon code », « Montrer mon code » en lien dessous', (t) async {
      AppColors.activeRoleOverride = 'owner';
      await _pump(t, card(_booking(), 'owner'));
      expect(find.byType(Primary661), findsOneWidget);
      expect(find.descendant(of: find.byType(Primary661), matching: find.text('Envoyer mon code à Paul')), findsOneWidget);
      expect(find.descendant(of: find.byType(Link661), matching: find.text('Montrer mon code')), findsOneWidget);
      expect(find.text('Confie Rex, puis envoie ton code à Paul'), findsOneWidget);
      expect(find.textContaining('Montre ton code'), findsNothing);
      expect(t.getTopLeft(_k('todo676_show_code')).dy, greaterThanOrEqualTo(t.getBottomLeft(find.byType(Primary661)).dy));
      if (_out.isNotEmpty) await Bench667.shot(t, '$_out/a_faire.png');
      await t.tap(_k('todo676_show_code'));
      await lotdSettle(t, frames: 8);
      expect(_k('ho667_code_sheet'), findsOneWidget, reason: 'le lien montre toujours le code');
    });
    testWidgets('26 — sans code envoyable : « Montrer mon code » reste le bouton ; gardien et promeneur inchangés', (t) async {
      AppColors.activeRoleOverride = 'owner';
      await _pump(t, card(_booking()..['handoverCode'] = null, 'owner'));
      expect(_k('todo661_button'), findsOneWidget);
      expect(_k('todo676_show_code'), findsNothing);
      for (final role in <String>['sitter', 'walker']) {
        AppColors.activeRoleOverride = role;
        await _pump(t, card(_booking(service: role == 'sitter' ? 'pet_sitting' : 'dog_walking'), role));
        expect(_k('todo661_button'), findsOneWidget, reason: role);
        expect(find.byType(SendCodeButton672), findsNothing, reason: role);
      }
    });
    Future<void> fiche(WidgetTester t, Map<String, dynamic> raw, String role, {Brightness b = Brightness.light}) async {
      AppColors.activeRoleOverride = role;
      lotdResponder = (req) => req.url.path.endsWith('/bookings/${raw['id']}')
          ? <String, dynamic>{'booking': raw}
          : <String, dynamic>{for (final k in ['bookings', 'blocks', 'blockedUsers', 'notifications', 'conversations', 'applications', 'pets', 'posts']) k: <dynamic>[], 'count': 0};
      Get.put(ProfileController()).profile.value = ProfileModel.fromJson(<String, dynamic>{'id': role == 'owner' ? 'o-1' : 'w-1', 'name': 'Camille Durand', 'email': 'test@example.test', 'mobile': '+33600000000', 'address': '12 rue des Lilas', 'city': 'Paris'});
      await _pump(t, BookingAgreementScreen(booking: BookingModel.fromJson(raw), viewerRole: role == 'owner' ? null : role), brightness: b);
      await lotdSettle(t, frames: 10);
      expect(t.takeException(), isNull);
    }

    for (final role in <String>['owner', 'sitter', 'walker']) {
      testWidgets('9 — « Mon rendez-vous » terminé, $role : le bouton est là, une seule fois, et mène à Réservations ; annulé : absent', (t) async {
        final String svc = role == 'sitter' ? 'pet_sitting' : 'dog_walking';
        navWrapperMounted.value = true;
        requestedTab.value = -1;
        final raw = _booking(cs: 'confirmed', service: svc, start: DateTime.now().subtract(const Duration(days: 1)))..['serviceEndedAt'] = DateTime.now().toUtc().toIso8601String();
        await fiche(t, raw, role);
        expect(_k('rdv661_block'), findsNothing);
        await t.scrollUntilVisible(_k('back676_bookings'), 200, scrollable: find.byType(Scrollable).first);
        expect(_k('back676_bookings'), findsOneWidget);
        await t.ensureVisible(_k('back676_bookings'));
        await t.pump(const Duration(milliseconds: 300));
        if (_out.isNotEmpty) await Bench667.shot(t, '$_out/rdv_termine_$role.png');
        await t.tap(_k('back676_bookings'));
        await lotdSettle(t, frames: 4);
        expect(requestedTab.value, 3);
        await t.pumpWidget(const SizedBox.shrink());
        await fiche(t, _booking(service: svc)..['status'] = 'cancelled'..['paymentStatus'] = 'refunded', role);
        expect(find.byKey(const ValueKey<String>('back676_bookings'), skipOffstage: false), findsNothing);
      });
    }

    for (final b in Brightness.values) {
      testWidgets('thème ${b.name} : aucun gris sur les écrans modifiés', (t) async {
        for (final role in <String>['owner', 'sitter', 'walker']) {
          AppColors.activeRoleOverride = role;
          final String svc = role == 'sitter' ? 'pet_sitting' : 'dog_walking';
          for (final bool done in <bool>[true, false]) {
            await t.pumpWidget(const SizedBox.shrink()); // état neuf
            await _pump(t, ReturnStatus667Screen(booking: BookingModel.fromJson(_booking(cs: done ? 'confirmed' : 'awaiting_confirmation', service: svc)), role: role, confirmed: done), brightness: b);
            expect(_k(done ? 'ho667_done' : 'ho667_wait'), findsOneWidget);
            expect(_colors(t).where(_grey), isEmpty, reason: 'retour $role $done');
            if (_out.isNotEmpty) await Bench667.shot(t, '$_out/${b.name}_retour_${role}_$done.png');
          }
          await _pump(t, card(_booking(service: svc), role), brightness: b);
          expect(_colors(t).where(_grey), isEmpty, reason: 'à faire $role');
          if (_out.isNotEmpty) await Bench667.shot(t, '$_out/${b.name}_a_faire_$role.png');
          await _pump(t, Scaffold(body: SingleChildScrollView(child: RdvBlock661(booking: BookingModel.fromJson(_booking(service: svc)), isOwner: role == 'owner', accent: AppColors.roleAccent(role), onWrite: () {}))), brightness: b);
          expect(_colors(t).where(_grey), isEmpty, reason: 'bloc $role');
        }
        AppColors.activeRoleOverride = 'owner';
        await _pump(t, Scaffold(body: SendCodeButton672(booking: BookingModel.fromJson(_booking()))), brightness: b);
        await t.tap(_k('send672_button'));
        await lotdSettle(t, frames: 6);
        expect(_colors(t).where(_grey), isEmpty, reason: 'fenêtre');
        if (_out.isNotEmpty) await Bench667.shot(t, '$_out/${b.name}_envoyer_code.png');
      });
    }

    for (final String lang in _langs) {
      testWidgets('26 — $lang, prénom long, 320 px ×1,5 : rien ne déborde', (t) async {
        AppColors.activeRoleOverride = 'owner';
        await _pump(t, card(_booking(provider: 'Maximiliane-Charlotte Weber'), 'owner'), lang: lang, width: 320, scale: 1.5);
        expect(t.takeException(), isNull);
        expect(find.byType(Primary661), findsOneWidget);
      });
    }
  });
}
