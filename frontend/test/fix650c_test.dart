// 650c (ZOE, contrôle du 30/11/2026) — défauts vus à l'écran sur le chemin
// de la première vente, et leurs correctifs.
//
//   1 · chargeur du paiement : `showDialog` (Flutter) n'est PAS vu par
//       `Get.isDialogOpen` → jamais refermé ; `Get.dialog` l'est.
//   2 · réservation : `date` à minuit UTC = un JOUR, lu tel quel (à Dallas,
//       le 15 décembre s'affichait « 14 déc. »).
//   3 · demande : marqueur `dayOnly` du serveur (plus de devinette) ; date au
//       format du pays du téléphone (États-Unis : mois d'abord).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/post_date_label.dart';

PostModel _post(Map<String, dynamic> extra) => PostModel.fromJson(<String, dynamic>{
      'id': 'p1',
      'postType': 'request',
      'body': 'x',
      'serviceTypes': ['house_sitting'],
      'notes': '',
      'images': [],
      'videos': [],
      'likes': [],
      'comments': [],
      'owner': {'id': 'o1', 'name': 'Camille', 'email': '', 'avatar': ''},
      'createdAt': '2026-11-30T10:00:00.000Z',
      ...extra,
    });

void main() {
  group('1 · chargeur du paiement', () {
    testWidgets('showDialog de Flutter : Get.isDialogOpen reste faux (le chargeur n\'était jamais refermé)', (t) async {
      await t.pumpWidget(const GetMaterialApp(home: Scaffold(body: SizedBox())));
      // ignore: unawaited_futures
      showDialog<void>(context: Get.context!, barrierDismissible: false, builder: (_) => const Center(child: Text('rond')));
      await t.pump(const Duration(milliseconds: 300));
      expect(find.text('rond'), findsOneWidget);
      expect(Get.isDialogOpen == true, isFalse);
    });
    testWidgets('Get.dialog : vu par Get.isDialogOpen, refermé par Get.back()', (t) async {
      await t.pumpWidget(const GetMaterialApp(home: Scaffold(body: SizedBox())));
      // ignore: unawaited_futures
      Get.dialog<void>(const Center(child: Text('rond')), barrierDismissible: false);
      await t.pump(const Duration(milliseconds: 300));
      expect(find.text('rond'), findsOneWidget);
      expect(Get.isDialogOpen, isTrue);
      Get.back<void>();
      await t.pump(const Duration(milliseconds: 400));
      expect(find.text('rond'), findsNothing);
      expect(Get.isDialogOpen == true, isFalse);
    });
  });

  group('2 · jour d\'une réservation', () {
    test('minuit pile UTC = ce jour-là, quel que soit le fuseau', () {
      final d = BookingDateFormat.dayOrLocal650(DateTime.parse('2026-12-15T00:00:00.000Z'));
      expect([d.year, d.month, d.day, d.hour], [2026, 12, 15, 0]);
    });
    test('une vraie heure reste un instant, en heure locale', () {
      final inst = DateTime.parse('2026-12-15T14:30:00.000Z');
      expect(BookingDateFormat.dayOrLocal650(inst), inst.toLocal());
    });
  });

  group('3 · demande : marqueur du serveur et format du pays', () {
    final minuit = {'startDate': '2026-12-15T00:00:00.000Z', 'endDate': '2026-12-18T00:00:00.000Z'};
    const dallas = Duration(hours: -6);
    const paris = Duration(hours: 1);
    test('dayOnly true : jour seul partout, jamais de ligne « Heure »', () {
      final p = _post({...minuit, 'dayOnly': true});
      expect(PostDateLabel.utcDayOnly650(p, offset: dallas), isTrue);
      expect(PostDateLabel.utcDayOnly650(p, offset: paris), isTrue);
      expect(PostDateLabel.hasRealTime(p), isFalse);
    });
    test('dayOnly false : garde « 18 h → 18 h » à Dallas (minuit UTC) = vraie heure, jour LOCAL', () {
      final p = _post({...minuit, 'dayOnly': false});
      expect(PostDateLabel.utcDayOnly650(p, offset: dallas), isFalse);
    });
    test('dayOnly absent (ancien serveur) : déduction du build 650, inchangée', () {
      final p = _post(minuit);
      expect(p.dayOnly, isNull);
      expect(PostDateLabel.utcDayOnly650(p, offset: dallas), isTrue);
      expect(PostDateLabel.utcDayOnly650(p, offset: paris), isFalse);
    });
    test('format : mois d\'abord sur un téléphone réglé États-Unis, jour d\'abord ailleurs', () {
      final d = DateTime(2026, 12, 5);
      expect(PostDateLabel.dateFor(d, 'US'), '12/05/2026');
      expect(PostDateLabel.dateFor(d, 'FR'), '05/12/2026');
      expect(PostDateLabel.dateFor(d, 'GB'), '05/12/2026');
      expect(PostDateLabel.dateFor(d, null), '05/12/2026');
    });
    test('libellé complet : téléphone États-Unis, demande jour seul', () {
      PostDateLabel.countryForTests = 'US';
      addTearDown(() => PostDateLabel.countryForTests = 'FR');
      final p = _post({'startDate': '2026-12-05T00:00:00.000Z', 'endDate': '2026-12-08T00:00:00.000Z', 'dayOnly': true});
      expect(PostDateLabel.forPost(p), contains('12/05/2026'));
      expect(PostDateLabel.forPost(p), contains('12/08/2026'));
    });
  });
}
