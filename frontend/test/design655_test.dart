// 655 (PAM, lot 5) — passe design : bulles de la carte des candidats écartées,
// prix sans centimes sur les pastilles, prix « dès » du serveur sur la PawMap.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/views/map/pawmap_person.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';

/// Vérifie qu'aucune paire de bulles (ni la maison) ne se chevauche dans le
/// cadre de la carte, avec la même géométrie que declutterPins655.
void expectNoOverlap(List<CandPin655> pins, double hLat, double hLng) {
  final k = math.cos(hLat * math.pi / 180).abs();
  final xs = [hLng * k, ...pins.map((p) => p.lng * k)];
  final ys = [hLat, ...pins.map((p) => p.lat)];
  final spanX = math.max(xs.reduce(math.max) - xs.reduce(math.min), 1e-4);
  final spanY = math.max(ys.reduce(math.max) - ys.reduce(math.min), 1e-4);
  final s = math.min(262 / spanX, 92 / spanY);
  for (var i = 0; i < xs.length; i++) {
    for (var j = i + 1; j < xs.length; j++) {
      final ox = (xs[i] - xs[j]).abs() * s, oy = (ys[i] - ys[j]).abs() * s;
      expect(ox >= 78 - 0.5 || oy >= 30 - 0.5, isTrue, reason: 'bulles $i et $j : ${ox.toStringAsFixed(1)}×${oy.toStringAsFixed(1)} pt');
    }
  }
}

CandPin655 pin(String id, double lat, double lng) =>
    CandPin655(id: id, lat: lat, lng: lng, label: '120 €', role: 'sitter');

void main() {
  setUpAll(() {
    Get.testMode = true;
    Get.locale = const Locale('fr', 'FR');
  });

  group('bulles écartées', () {
    const h = (48.8566, 2.3522);
    test('6 candidats entassés (cas du banc) : plus aucun chevauchement', () {
      final pins = <CandPin655>[
        pin('a', 48.8600, 2.3500), pin('b', 48.8601, 2.3505), pin('c', 48.8570, 2.3530),
        pin('d', 48.8568, 2.3528), pin('e', 48.8590, 2.3540), pin('f', 48.8500, 2.3600),
      ];
      final out = declutterPins655(pins, homeLat: h.$1, homeLng: h.$2);
      expect(out.map((p) => p.id), pins.map((p) => p.id));
      expectNoOverlap(out, h.$1, h.$2);
    });
    test('vue réelle de la carte (cas du simulateur) : bulles et « Ma demande » dégagées, toutes dans la vue', () {
      // échelle mesurée au simulateur : la carte cadrée montre ~0,02° de large
      const w = 345.0, hh = 180.0;
      final k = math.cos(h.$1 * math.pi / 180);
      const lngSpan = 0.02, latSpan = 0.0068;
      final v = (cLat: h.$1, cLng: h.$2, sx: w / (lngSpan * k), sy: hh / latSpan, w: w, h: hh);
      final pins = <CandPin655>[
        pin('a', 48.8580, 2.3518), pin('b', 48.8575, 2.3519), pin('c', 48.8566, 2.3530),
        pin('d', 48.8570, 2.3580), pin('e', 48.8560, 2.3575), pin('f', 48.8555, 2.3520),
      ];
      final out = declutterPins655(pins, homeLat: h.$1, homeLng: h.$2, view: v);
      final xs = [0.0, ...out.map((p) => (p.lng - h.$2) * k * v.sx)];
      final ys = [0.0, ...out.map((p) => (p.lat - h.$1) * v.sy)];
      final ws = [84.0, ...out.map((_) => 78.0)];
      final hs = [50.0, ...out.map((_) => 30.0)];
      for (var i = 0; i < xs.length; i++) {
        if (i > 0) {
          expect(xs[i].abs() + 39, lessThanOrEqualTo(w / 2), reason: 'bulle $i coupée à droite/gauche');
          expect(ys[i] + 30, lessThanOrEqualTo(hh / 2), reason: 'bulle $i coupée en haut');
          expect(ys[i], greaterThanOrEqualTo(-hh / 2), reason: 'bulle $i coupée en bas');
        }
        for (var j = i + 1; j < xs.length; j++) {
          final dx = xs[j] - xs[i], dy = ys[j] - ys[i];
          final overlap = dx.abs() < (ws[i] + ws[j]) / 2 - 0.5 && dy < hs[i] - 0.5 && -dy < hs[j] - 0.5;
          expect(overlap, isFalse, reason: 'bulles $i et $j : dx ${dx.toStringAsFixed(1)} dy ${dy.toStringAsFixed(1)}');
        }
      }
    });
    test('même point exact pour deux candidats : séparés, déterministe', () {
      final pins = [pin('x', 48.86, 2.35), pin('y', 48.86, 2.35)];
      final a = declutterPins655(pins, homeLat: h.$1, homeLng: h.$2);
      final b = declutterPins655(pins, homeLat: h.$1, homeLng: h.$2);
      expectNoOverlap(a, h.$1, h.$2);
      expect(a.map((p) => '${p.lat},${p.lng}'), b.map((p) => '${p.lat},${p.lng}'));
    });
    test('bulles déjà lisibles : rien ne bouge', () {
      final pins = [pin('a', 48.90, 2.20), pin('b', 48.80, 2.50)];
      final out = declutterPins655(pins, homeLat: h.$1, homeLng: h.$2);
      for (var i = 0; i < 2; i++) {
        expect(out[i].lat, closeTo(pins[i].lat, 1e-9));
        expect(out[i].lng, closeTo(pins[i].lng, 1e-9));
      }
    });
    test('cœur et libellé gardés', () {
      final out = declutterPins655([
        const CandPin655(id: 'a', lat: 48.86, lng: 2.35, label: '84 €', role: 'walker', favorite: true),
      ], homeLat: h.$1, homeLng: h.$2);
      expect(out.single.favorite, isTrue);
      expect(out.single.role, 'walker');
      expect(out.single.text, '$kPinHeart655 84 €');
    });
  });

  test('pastille sans centimes : 134,40 € → « 134 € »', () {
    final a = ApplicationModel.fromJson(<String, dynamic>{
      'id': 'c1', 'postId': 'p1', 'status': 'pending', 'createdAt': '2026-11-20T10:00:00Z',
      'sitter': {'id': 's1', 'name': 'Hugo', 'currency': 'EUR'},
      'pricing': {'totalPrice': 134.4, 'appliedRate': 10, 'unit': 'day', 'currency': 'EUR'},
    });
    final l = candPinLabel655(a, 3);
    expect(l, contains('134'));
    expect(l, isNot(contains(',')));
  });

  group('PawMap : prix « dès » du serveur', () {
    test('ownerPriceFrom655 sur le même tarif : tel quel (au centime)', () {
      expect(ownerPinPrice655({'priceFrom': 18, 'ownerPriceFrom655': 21.6}, 18, 0.2), 21.6);
      // cas ZOE : Top 1,50 € → 1,73 payé (le calcul local donnait 1,72)
      expect(ownerPinPrice655({'priceFrom': 1.5, 'ownerPriceFrom655': 1.73}, 1.5, 0.15), 1.73);
    });
    test('sans champ serveur, ou autre tarif : calcul local', () {
      expect(ownerPinPrice655({'priceFrom': 18}, 18, 0.2), 21.6);
      expect(ownerPinPrice655({'priceFrom': 18, 'ownerPriceFrom655': 21.6}, 30, 0.2), 36);
      expect(ownerPinPrice655({'priceFrom': 18, 'ownerPriceFrom655': 0}, 18, 0.2), 21.6);
    });
  });
}
