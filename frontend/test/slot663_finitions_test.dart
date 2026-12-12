// 663 (FINITIONS, vu par BOB sur de vrais essais) :
//  · une demande « jour seul » qui porte une heure (formulaire court du site : un jour + `timeFrom`) affiche CETTE
//    heure, plus « dans la journée » (slotOfPost663) ;
//  · la carte « À faire » de l'accueil, l'en-tête de la feuille des candidats et le détail du prestataire montrent le
//    créneau d'une demande d'un jour avec heure (« Rex · Aujourd'hui · 18 h 25–19 h 25 »), plus seulement le jour.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/nearby_request_model.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';

/// 663 (NEO, D11) — les heures sont insécables dans le texte du créneau (espaces insécables, signes invisibles
/// autour du tiret) : les textes se comparent dans leur forme simple.
String _p(String s) => slotPlain663(s);

void main() {
  setUpAll(() async {
    for (final l in kSlotLangs663) {
      await initializeDateFormatting(l);
    }
    Get.locale = const Locale('fr', 'FR');
  });

  final now = DateTime(2026, 12, 12, 17, 0); // samedi 12 décembre, 17 h (heure du téléphone)

  group('slotOfPost663 — jour seul + heure de départ', () {
    test('jour seul + 10:30, promenade 1 h → le créneau, plus « dans la journée »', () {
      final t = _p(slotOfPost663(
        startDate: DateTime.utc(2026, 12, 13), dayOnly: true, startDay: '2026-12-13',
        timeFrom: '10:30', walkDurationMinutes: 60, now: now, lang: 'fr',
      ));
      expect(t, startsWith('Demain'));
      expect(t, contains('10 h 30–11 h 30'));
      expect(t, endsWith('1 h'));
      expect(t, isNot(contains('dans la journée')));
    });
    test('jour seul + 9:00 → 18:30 (garde en journée, timeTo)', () {
      final t = _p(slotOfPost663(
        startDate: DateTime.utc(2026, 12, 15), dayOnly: true, startDay: '2026-12-15',
        timeFrom: '9:00', timeTo: '18:30', now: now, lang: 'fr',
      ));
      expect(t, contains('9 h–18 h 30'));
    });
    test('jour seul SANS heure → inchangé (« dans la journée »), heure illisible ignorée', () {
      expect(slotOfPost663(startDate: DateTime.utc(2026, 12, 15), dayOnly: true, startDay: '2026-12-15', now: now, lang: 'fr'),
          endsWith('dans la journée'));
      expect(slotOfPost663(startDate: DateTime.utc(2026, 12, 15), dayOnly: true, timeFrom: '25:99', now: now, lang: 'fr'),
          endsWith('dans la journée'));
    });
    test('9 langues : aucune variable nue', () {
      for (final l in kSlotLangs663) {
        final t = slotOfPost663(startDate: DateTime.utc(2026, 12, 13), dayOnly: true, startDay: '2026-12-13',
            timeFrom: '10:30', walkDurationMinutes: 30, now: now, lang: l);
        expect(t, isNot(contains('{')), reason: l);
        expect(t, isNot(contains('form663_')), reason: l);
      }
    });
    test('fiche PawMap (NearbyRequestPost) : même texte, et la ligne « horaires » ne fait plus doublon', () {
      final r = NearbyRequestPost.fromJson(<String, dynamic>{
        'id': 'p1', 'serviceTypes': <String>['dog_walking'], 'walkDurationMinutes': 60,
        'startDate': '2026-12-13T00:00:00.000Z', 'endDate': '2026-12-13T00:00:00.000Z',
        'dayOnly': true, 'startDay': '2026-12-13', 'endDay': '2026-12-13', 'timeFrom': '10:30',
      });
      expect(_p(r.slotLabel663('fr', now: now)), contains('10 h 30–11 h 30'));
      expect(r.slotHasHours663, isTrue);
    });
  });

  group('slotShort663 — créneau court des cartes', () {
    final start = DateTime(2026, 12, 12, 18, 25);
    test('aujourd\'hui avec heure : « Aujourd\'hui · 18 h 25–19 h 25 »', () {
      expect(_p(slotShort663(startDate: start.toUtc(), endDate: start.add(const Duration(hours: 1)).toUtc(), dayOnly: false, now: now, lang: 'fr')),
          'Aujourd’hui · 18 h 25–19 h 25'.replaceAll('’', "'"));
      expect(_p(slotShort663(startDate: start.toUtc(), walkDurationMinutes: 30, now: now, lang: 'fr')), "Aujourd'hui · 18 h 25–18 h 55");
    });
    test('demain, sans fin : « Demain · 10 h 30 » ; plus tard : jour abrégé', () {
      expect(_p(slotShort663(startDate: DateTime(2026, 12, 13, 10, 30).toUtc(), dayOnly: false, now: now, lang: 'fr')), 'Demain · 10 h 30');
      final t = _p(slotShort663(startDate: DateTime(2026, 12, 19, 9).toUtc(), endDate: DateTime(2026, 12, 19, 10).toUtc(), now: now, lang: 'fr'));
      expect(t, contains('19'));
      expect(t, endsWith('9 h–10 h'));
    });
    test('sans vraie heure, ou 24 h et plus : vide (l\'écran garde ses dates)', () {
      expect(slotShort663(startDate: DateTime.utc(2026, 12, 15), dayOnly: true, now: now, lang: 'fr'), '');
      expect(slotShort663(startDate: DateTime.utc(2026, 12, 15), endDate: DateTime.utc(2026, 12, 16), now: now, lang: 'fr'), '');
      expect(slotShort663(startDate: DateTime.parse('2026-12-25'), rawStart: '2026-12-25', now: now, lang: 'fr'), '');
      expect(slotShort663(startDate: DateTime(2026, 12, 15, 18).toUtc(), endDate: DateTime(2026, 12, 18, 18).toUtc(), dayOnly: false, now: now, lang: 'fr'), '');
    });
    test('jour seul + heure (site) : l\'heure choisie', () {
      expect(_p(slotShort663(startDate: DateTime.utc(2026, 12, 12), dayOnly: true, startDay: '2026-12-12', timeFrom: '18:25', walkDurationMinutes: 60, now: now, lang: 'fr')),
          "Aujourd'hui · 18 h 25–19 h 25");
    });
    test('9 langues : « Aujourd\'hui » traduit, aucune variable nue', () {
      for (final l in kSlotLangs663) {
        final t = slotShort663(startDate: start.toUtc(), walkDurationMinutes: 60, now: now, lang: l);
        expect(t, contains(' · '), reason: l);
        expect(t, isNot(contains('form663_')), reason: l);
      }
      expect(slotShort663(startDate: start.toUtc(), walkDurationMinutes: 60, now: now, lang: 'en'), startsWith('Today · '));
    });
  });

  group('carte « À faire » / bandeau des candidats (candBannerWhat655)', () {
    ApplicationModel app(Map<String, dynamic> extra) => ApplicationModel.fromJson(<String, dynamic>{
          'id': 'a1', 'postId': 'p1', 'status': 'pending', 'petName': 'Rex', 'description': '',
          'createdAt': '2026-12-12T16:00:00.000Z',
          'walker': <String, dynamic>{'id': 'w1', 'name': 'Paul Martin', 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
          ...extra,
        });
    test('promenade d\'aujourd\'hui à 18 h 25 : « Rex · Aujourd\'hui · 18 h 25–19 h 25 » (avant : « Rex · 12 déc. »)', () {
      final a = app(<String, dynamic>{
        'startDate': DateTime(2026, 12, 12, 18, 25).toUtc().toIso8601String(),
        'endDate': DateTime(2026, 12, 12, 19, 25).toUtc().toIso8601String(),
        'dayOnly': false,
      });
      expect(_p(candBannerWhat655(a, now: now)), "Rex · Aujourd'hui · 18 h 25–19 h 25");
    });
    test('garde de plusieurs jours / jour seul : les dates comme avant', () {
      final multi = app(<String, dynamic>{'startDate': '2026-12-25', 'endDate': '2026-12-28'});
      expect(candBannerWhat655(multi, now: now), startsWith('Rex · 25'));
      final bare = app(<String, dynamic>{'startDate': '2026-12-15T00:00:00.000Z', 'endDate': '2026-12-15T00:00:00.000Z', 'dayOnly': true, 'serviceDay': '2026-12-15'});
      expect(_p(candBannerWhat655(bare, now: now)), isNot(contains(' h ')));
    });
  });
}
