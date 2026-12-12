// 663 (lot FORMULAIRE, essai de Daniel du 12/12/2026) — promenade Jour / Heure de départ / Durée, créneau partagé
// (utils/slot663.dart), départ passé refusé avec correction, saisie gardée après une erreur, lieu = position du
// téléphone (jamais la vieille position du profil quand elles diffèrent), pas de 2e annonce après une coupure.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/localization/v565/form663_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'lotd_harness.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const Map<String, Locale> _locales = <String, Locale>{
  'fr': Locale('fr', 'FR'), 'en': Locale('en', 'US'), 'es': Locale('es', 'ES'),
  'de': Locale('de', 'DE'), 'it': Locale('it', 'IT'), 'pt': Locale('pt', 'PT'),
  'ko': Locale('ko', 'KR'), 'ja': Locale('ja', 'JP'), 'pl': Locale('pl', 'PL'),
};

Finder _k(String k) => find.byKey(Key(k), skipOffstage: false);
Object? _result;

/// 663 (D11) — les heures et les durées sont insécables (espaces insécables, gluon invisible autour du tiret) :
/// les textes se comparent dans leur forme simple.
String _p(String s) => slotPlain663(s);

/// Un `Text` dont la forme simple est [plain].
Finder _txt(String plain) =>
    find.byWidgetPredicate((w) => w is Text && w.data != null && slotPlain663(w.data!) == plain);

class _Home extends StatelessWidget {
  const _Home();
  @override
  Widget build(BuildContext context) => Scaffold(
        body: Center(
          child: TextButton(
            key: const Key('home_publish'),
            onPressed: () async {
              _result = await Get.to(() => const PublishReservationRequestScreen());
            },
            child: const Text('Publier une demande'),
          ),
        ),
      );
}

Future<void> _tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await lotdSettle(t, frames: 1);
  await t.tap(f);
  await lotdSettle(t, frames: 2);
}

/// Profil : ville « Zone test » AVEC une position enregistrée (le cas de Daniel : Alhama de Murcia du 09/12).
Future<void> _profile() async {
  await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test', '_id': 'u-test', 'name': 'Camille Essai', 'email': 'camille@example.test',
    'role': 'owner', 'city': 'Zone test', 'currency': 'EUR',
    'location': <String, dynamic>{'type': 'Point', 'coordinates': <double>[-30.0, -35.0], 'city': 'Zone test'},
  });
}

int _posts = 0;

/// Faux serveur : animaux (Rex), POST /posts → 201, sauf [fail] (renvoie / lève ce qu'on veut).
void _serve({Map<String, dynamic>? Function(int n)? fail}) {
  _posts = 0;
  lotdResponder = (req) {
    if (req.method == 'GET' && req.url.path.contains('/pets')) {
      return <String, dynamic>{
        'pets': <Map<String, dynamic>>[
          <String, dynamic>{'id': 'pet1', '_id': 'pet1', 'petName': 'Rex', 'category': 'dog'},
        ],
      };
    }
    if (req.method == 'POST' && req.url.path.endsWith('/posts')) {
      _posts++;
      final f = fail?.call(_posts);
      if (f != null) return f;
      return <String, dynamic>{'post': <String, dynamic>{'id': 'p-new', 'postType': 'request'}, 'notified': 3};
    }
    return const <String, dynamic>{};
  };
}

Future<void> _open(WidgetTester t, {Locale locale = const Locale('fr', 'FR')}) async {
  lotdPhone(t);
  await t.pumpWidget(lotdApp(const _Home(), locale: locale));
  await lotdSettle(t, frames: 1);
  await _tap(t, find.byKey(const Key('home_publish')));
  await lotdSettle(t, frames: 4);
}

PublishReservationRequestController get _c => Get.find<PublishReservationRequestController>();

/// Rex coché d'office, promenade, prix 12 €.
Future<void> _walk(WidgetTester t) async {
  await _tap(t, _k('dates620_service_dog_walking'));
  _c.budgetController.text = '12';
  _c.onBudgetChanged('12');
  await lotdSettle(t, frames: 2);
}

Map<String, dynamic> _sent() =>
    lotdRequests.lastWhere((r) => r.method == 'POST' && r.path.endsWith('/posts')).body!;

DateTime _today(int h, int m, [int s = 0]) {
  final n = DateTime.now();
  return DateTime(n.year, n.month, n.day, h, m, s);
}

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  // ── Le texte du créneau (fonctions pures) ───────────────────────────────────────────────────────────────
  group('slot663 — texte du créneau', () {
    final now = DateTime(2026, 12, 12, 14, 53, 3); // samedi, l'essai de Daniel

    test('aujourd\'hui + « Dans 30 min » + 1 h', () {
      final s = in30Start663(now);
      expect(s, DateTime(2026, 12, 12, 15, 25));
      expect(_p(slotText663(start: s, durationMinutes: 60, now: now, lang: 'fr')),
          "Aujourd'hui, samedi 12 décembre · 15 h 25–16 h 25 · 1 h");
      expect(_p(leadText663(s, now, 'fr')), 'Départ dans 32 min');
    });

    test('demain + une autre durée (exemple du cahier de Daniel, puis 30 min)', () {
      expect(_p(slotText663(start: DateTime(2026, 12, 13, 10, 30), durationMinutes: 60, now: now, lang: 'fr')),
          'Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h');
      expect(_p(slotText663(start: DateTime(2026, 12, 13, 10, 30), durationMinutes: 30, now: now, lang: 'fr')),
          'Demain, dimanche 13 décembre · 10 h 30–11 h · 30 min');
    });

    test('date future du calendrier (1 h 30)', () {
      expect(_p(slotText663(start: DateTime(2026, 12, 15, 9, 0), durationMinutes: 90, now: now, lang: 'fr')),
          'Mardi 15 décembre · 9 h–10 h 30 · 1 h 30');
    });

    test('départ qui franchit minuit : le bon jour', () {
      final late = DateTime(2026, 12, 12, 23, 50);
      final asap = asapStart663(late);
      expect(asap, DateTime(2026, 12, 13, 0, 5));
      expect(_p(slotText663(start: asap, durationMinutes: 60, now: late, lang: 'fr')),
          'Demain, dimanche 13 décembre · 0 h 05–1 h 05 · 1 h');
      expect(_p(slotText663(start: DateTime(2026, 12, 12, 23, 30), durationMinutes: 60, now: late, lang: 'fr')),
          "Aujourd'hui, samedi 12 décembre · 23 h 30–0 h 30 (dim. 13 déc.) · 1 h");
    });

    test('anglais', () {
      expect(_p(slotText663(start: DateTime(2026, 12, 13, 10, 30), durationMinutes: 60, now: now, lang: 'en')),
          'Tomorrow, Sunday, December 13 · 10:30 AM–11:30 AM · 1 h');
      expect(_p(slotText663(start: DateTime(2026, 12, 15, 9, 0), durationMinutes: 90, now: now, lang: 'en')),
          'Tuesday, December 15 · 9:00 AM–10:30 AM · 1 h 30 min');
    });

    test('« Dès que possible » = maintenant + 15 min arrondi aux 5 min (règle du serveur)', () {
      expect(asapStart663(now), DateTime(2026, 12, 12, 15, 10));
      expect(roundUp5_663(DateTime(2026, 12, 12, 15, 25)), DateTime(2026, 12, 12, 15, 25));
    });

    test('créneau d\'une demande (autres écrans) : heure du LIEU, jour seul', () {
      // Pego (UTC+1 en décembre) : 09:30 UTC = 10 h 30 sur place, quel que soit le fuseau du téléphone.
      expect(
        _p(slotOfPost663(
          startDate: DateTime.utc(2026, 12, 13, 9, 30),
          endDate: DateTime.utc(2026, 12, 13, 10, 30),
          walkDurationMinutes: 60,
          dayOnly: false,
          placeOffset: const Duration(hours: 1),
          now: DateTime.utc(2026, 12, 12, 13, 53),
          lang: 'fr',
        )),
        'Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h',
      );
      expect(
        slotOfPost663(
          startDate: DateTime.utc(2026, 12, 15),
          dayOnly: true,
          startDay: '2026-12-15',
          now: DateTime.utc(2026, 12, 12, 13, 53),
          placeOffset: const Duration(hours: 1),
          lang: 'fr',
        ),
        'Mardi 15 décembre · dans la journée',
      );
      expect(slotOfPost663(startDate: null, lang: 'fr'), '');
    });

    test('instant RÉEL affiché à l\'heure du LIEU, téléphone dans un autre fuseau, passage de minuit', () {
      // 22:45 UTC : 23 h 45 à Pego (UTC+1), 16 h 45 à Dallas (UTC−6) — le fuseau du téléphone n'entre pas en jeu.
      final start = DateTime.utc(2026, 12, 12, 22, 45);
      final now = DateTime.utc(2026, 12, 12, 21, 0);
      expect(
        _p(slotOfPost663(startDate: start, walkDurationMinutes: 60, dayOnly: false,
            placeOffset: const Duration(hours: 1), now: now, lang: 'fr')),
        "Aujourd'hui, samedi 12 décembre · 23 h 45–0 h 45 (dim. 13 déc.) · 1 h",
      );
      expect(
        _p(slotOfPost663(startDate: start, walkDurationMinutes: 60, dayOnly: false,
            placeOffset: const Duration(hours: -6), now: now, lang: 'en')),
        'Today, Saturday, December 12 · 4:45 PM–5:45 PM · 1 h',
      );
      // 23:10 UTC = 0 h 10 le 13 à Pego : « Aujourd'hui » = le jour DU LIEU (le 13), pas le 12 UTC.
      expect(
        _p(slotOfPost663(startDate: DateTime.utc(2026, 12, 12, 23, 30), walkDurationMinutes: 30, dayOnly: false,
            placeOffset: const Duration(hours: 1), now: DateTime.utc(2026, 12, 12, 23, 10), lang: 'fr')),
        "Aujourd'hui, dimanche 13 décembre · 0 h 30–1 h · 30 min",
      );
    });

    // ── D1 (ZOE) — « Dans 30 min » : arrondi aux 5 minutes LES PLUS PROCHES ─────────────────────────────────
    test('D1 — « Dans 30 min » : 28 à 32 min à l\'écran, à chaque seconde d\'une heure ; jamais passé', () {
      final shown = <int>{};
      // Chaque seconde d'une heure, au début, au milieu et tout à la fin de la seconde (à la microseconde).
      for (var sec = 0; sec < 3600; sec++) {
        for (final us in <int>[0, 1, 500000, 999999]) {
          final n = DateTime(2026, 12, 12, 19, 0).add(Duration(seconds: sec, microseconds: us));
          final s = in30Start663(n);
          expect(s.minute % 5, 0, reason: '$n → $s : un multiple de 5 min');
          expect(s.second + s.millisecond + s.microsecond, 0);
          expect(s.isAfter(n), isTrue, reason: 'jamais dans le passé');
          final lead = s.difference(n);
          expect(lead >= const Duration(minutes: 27, seconds: 1) && lead < const Duration(minutes: 32, seconds: 1),
              isTrue, reason: '$n → $s ($lead)');
          // « le plus proche » : jamais à plus de 3 min de « maintenant + 30 min ».
          expect((lead - const Duration(minutes: 30)).abs() < const Duration(minutes: 3), isTrue, reason: '$n');
          final txt = _p(leadText663(s, n, 'fr'));
          final m = RegExp(r'^Départ dans (\d+) min$').firstMatch(txt);
          expect(m, isNotNull, reason: txt);
          shown.add(int.parse(m!.group(1)!));
        }
      }
      expect(shown, <int>{28, 29, 30, 31, 32}, reason: '« Départ dans 28 … 32 min », plus jamais 33 à 35');
    });

    test('D1 — exemples : 19:10 → 19 h 40 (« Départ dans 30 min »), 19:12 → 19 h 40, 19:13 → 19 h 45 ; minuit', () {
      expect(in30Start663(DateTime(2026, 12, 12, 19, 10, 40)), DateTime(2026, 12, 12, 19, 40));
      expect(_p(leadText663(DateTime(2026, 12, 12, 19, 40), DateTime(2026, 12, 12, 19, 10, 40), 'fr')),
          'Départ dans 30 min');
      expect(in30Start663(DateTime(2026, 12, 12, 19, 12, 59)), DateTime(2026, 12, 12, 19, 40));
      expect(in30Start663(DateTime(2026, 12, 12, 19, 13)), DateTime(2026, 12, 12, 19, 45));
      expect(in30Start663(DateTime(2026, 12, 12, 23, 44)), DateTime(2026, 12, 13, 0, 15));
      expect(in30Start663(DateTime(2026, 12, 31, 23, 58)), DateTime(2027, 1, 1, 0, 30));
      // Heure « au mur » d'un autre fuseau (DateTime UTC dont seuls les champs comptent) : mêmes champs.
      final wall = in30Start663(DateTime.utc(2026, 12, 12, 19, 10, 40));
      expect(<int>[wall.hour, wall.minute], <int>[19, 40]);
    });

    test('D1 — « Dès que possible » reste ce qu\'il est : + 15 min, arrondi aux 5 min suivantes', () {
      expect(asapStart663(DateTime(2026, 12, 12, 19, 10, 40)), DateTime(2026, 12, 12, 19, 30));
      expect(asapStart663(DateTime(2026, 12, 12, 19, 10)), DateTime(2026, 12, 12, 19, 25));
      for (var sec = 0; sec < 3600; sec += 7) {
        final n = DateTime(2026, 12, 12, 8, 0).add(Duration(seconds: sec));
        final lead = asapStart663(n).difference(n);
        expect(lead >= const Duration(minutes: 15) && lead < const Duration(minutes: 20), isTrue, reason: '$n');
      }
    });

    // ── D11 (ZOE) — « 19 h 45–20 h / 45 » : une heure ne se coupe jamais ────────────────────────────────────
    test('D11 — heures, durées et jour de fin insécables ; plage : coupure avant le tiret seulement ; 9 langues', () {
      for (final l in _langs) {
        for (final t in <DateTime>[DateTime(2026, 12, 12, 19, 45), DateTime(2026, 12, 12, 7, 5), DateTime(2026, 12, 12, 0, 0)]) {
          final c = clockText663(t, l);
          expect(c, isNot(contains(' ')), reason: '$l : aucune espace ordinaire dans « ${_p(c)} »');
        }
        for (final d in <int>[30, 60, 90, 300]) {
          expect(durationText663(d, l), isNot(contains(' ')), reason: '$l $d');
        }
        final txt = slotText663(start: DateTime(2026, 12, 12, 23, 30), durationMinutes: 90, now: now, lang: l);
        final from = clockText663(DateTime(2026, 12, 12, 23, 30), l);
        final to = clockText663(DateTime(2026, 12, 13, 1, 0), l);
        expect(txt, contains('$from$kBreak663–$kJoin663$to'),
            reason: '$l : coupure permise avant le tiret seulement, gluon derrière');
        // Le jour de fin entre parenthèses : aucune espace ordinaire dedans.
        final par = RegExp(r'\(([^)]*)\)').firstMatch(txt);
        expect(par, isNotNull, reason: '$l : le jour de fin est écrit');
        expect(par!.group(1), isNot(contains(' ')), reason: l);
      }
      expect(clockText663(DateTime(2026, 12, 12, 19, 45), 'fr'), '19${kNbsp663}h${kNbsp663}45');
      expect(clockText663(DateTime(2026, 12, 12, 19, 45), 'en'), '7:45${kNbsp663}PM');
      // Japonais et coréen : la ligne peut se couper entre deux signes → un gluon entre eux.
      expect(clockText663(DateTime(2026, 12, 12, 10, 30), 'ja'), '10$kJoin663時${kJoin663}30$kJoin663分');
      expect(_p(clockText663(DateTime(2026, 12, 12, 10, 30), 'ja')), '10時30分');
      expect(_p(clockText663(DateTime(2026, 12, 12, 10, 30), 'ko')), '오전 10시 30분');
      expect(noBreak663(noBreak663('오전 10시 30분')), noBreak663('오전 10시 30분'), reason: 'sans effet la 2e fois');
      // La forme simple redonne exactement le texte d'avant.
      expect(_p(slotShort663(startDate: DateTime(2026, 12, 12, 18, 25).toUtc(), walkDurationMinutes: 60,
              dayOnly: false, now: DateTime(2026, 12, 12, 17, 0), lang: 'fr')),
          "Aujourd'hui · 18 h 25–19 h 25");
    });

    test('règles pures partagées (formulaire connecté et parcours sans compte)', () {
      final n = DateTime(2026, 12, 12, 14, 53, 3);
      expect(walkDayKindOf663(null, n), '');
      expect(walkDayKindOf663(DateTime(2026, 12, 12), n), 'today');
      expect(walkDayKindOf663(DateTime(2026, 12, 13), n), 'tomorrow');
      expect(walkDayKindOf663(DateTime(2026, 12, 20), n), 'other');
      expect(walkStartOf663(mode: 'asap', now: n), DateTime(2026, 12, 12, 15, 10));
      expect(walkStartOf663(mode: 'in30', now: n), DateTime(2026, 12, 12, 15, 25));
      expect(walkStartOf663(mode: 'at', day: DateTime(2026, 12, 13), hour: 10, minute: 30, now: n),
          DateTime(2026, 12, 13, 10, 30));
      expect(walkStartOf663(mode: 'at', day: DateTime(2026, 12, 13), now: n), isNull);
      expect(walkStartOf663(mode: '', now: n), isNull);
      expect(walkPast663(DateTime(2026, 12, 12, 14, 53), n), isTrue);
      expect(walkPast663(DateTime(2026, 12, 12, 14, 54), n), isFalse);
      expect(walkPast663(null, n), isFalse);
      // Passage de minuit : le jour LOCAL de la fin suit.
      final w = walkSlotWire663(start: DateTime(2026, 12, 12, 23, 30), minutes: 60);
      expect(w['startDay'], '2026-12-12');
      expect(w['endDay'], '2026-12-13');
      expect(w['dayOnly'], isFalse);
      expect(w['walkDurationMinutes'], 60);
      expect(DateTime.parse(w['startDate'] as String), DateTime(2026, 12, 12, 23, 30).toUtc());
      expect(DateTime.parse(w['endDate'] as String), DateTime(2026, 12, 13, 0, 30).toUtc());
      expect((w['startDate'] as String).endsWith('Z'), isTrue, reason: 'instant réel, en UTC');
    });

    test('9 langues : mêmes clés, aucune vide, placeholders gardés, paquet branché, aucun texte brut', () {
      expect(form663I18n.keys.toSet(), _langs.toSet());
      final keys = form663I18n['fr']!.keys.toSet();
      for (final l in _langs) {
        final m = form663I18n[l]!;
        expect(m.keys.toSet(), keys, reason: l);
        for (final k in keys) {
          expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
          for (final ph in <String>['{time}', '{lead}', '{d}', '{rel}', '{date}', '{m}', '{h}']) {
            if (form663I18n['fr']![k]!.contains(ph)) expect(m[k], contains(ph), reason: '$l $k $ph');
          }
          expect(v565For(l)[k], m[k], reason: 'paquet branché ($l $k)');
        }
        final txt = slotText663(start: DateTime(2026, 12, 13, 10, 30), durationMinutes: 90, now: now, lang: l);
        expect(txt, isNot(contains('form663_')), reason: l);
        expect(txt, isNot(contains('{')), reason: l);
      }
    });
  });

  // ── Le formulaire ───────────────────────────────────────────────────────────────────────────────────────
  group('formulaire promenade 663', () {
    setUp(() async {
      await lotdSetUp(role: 'owner');
      resetSupplyCache600();
      clearPublishDraft600();
      await _profile();
      _result = null;
      PublishReservationRequestController.direct661 = true;
      PublishReservationRequestController.contactAfterPublish661 = () async {};
      PublishReservationRequestController.freshFix663 = (_) async => null; // pas de GPS, sauf test dédié
      PublishReservationRequestController.clock663 = () => _today(14, 53, 3);
    });
    tearDown(() async {
      PublishReservationRequestController.freshFix663 = null;
      PublishReservationRequestController.clock663 = DateTime.now;
      await Get.deleteAll(force: true);
      Get.reset();
    });

    testWidgets('trois blocs Jour / Heure de départ / Durée ; aujourd\'hui + « Dans 30 min » + 1 h', (t) async {
      _serve();
      await _open(t);
      await _walk(t);
      expect(_k('form663_block_day'), findsOneWidget);
      expect(_k('form663_block_start'), findsOneWidget);
      expect(_k('form663_block_duration'), findsOneWidget);
      expect(_k('form663_asap'), findsNothing, reason: 'les choix d\'heure viennent après le jour');
      expect(_c.missingAll661, isNot(contains('walkTime')), reason: 'sans jour, c\'est le jour qui manque');
      await _tap(t, _k('form663_today'));
      expect(_c.missingAll661, contains('walkTime'), reason: 'l\'heure de départ est demandée');
      expect(find.text("Aujourd'hui, ${longDate663(_today(0, 0), 'fr')}"), findsOneWidget,
          reason: 'la date complète est visible sur le formulaire');
      expect(_txt('Dans 30 min · 15 h 25'), findsOneWidget, reason: 'l\'heure obtenue est affichée');
      await _tap(t, _k('form663_in30'));
      expect(_k('form663_lead'), findsOneWidget, reason: 'délai avant le départ, distinct de la durée');
      expect(_c.selectedDuration.value, '60');
      expect(_c.firstMissingField, isNull);
      final recap = find.byKey(const Key('pub662_recap'));
      expect(recap, findsOneWidget);
      final txt = (t.widget<Text>(find.descendant(of: recap, matching: find.byType(Text))).data)!;
      expect(_p(txt), contains('15 h 25–16 h 25 · 1 h'), reason: 'créneau exact au-dessus du bouton');
      expect(txt, contains('12'), reason: 'et le prix');
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      final s = _sent();
      expect(DateTime.parse(s['startDate'] as String), _today(15, 25).toUtc());
      expect(DateTime.parse(s['endDate'] as String), _today(16, 25).toUtc());
      expect(s['dayOnly'], isFalse);
      expect(s['walkDurationMinutes'], 60);
      // 663 (G5) — la référence du parcours sans compte : `walkSlotWire663` EST ce que ce formulaire envoie.
      final wire = walkSlotWire663(start: _today(15, 25), minutes: 60);
      expect(<String, dynamic>{for (final k in wire.keys) k: s[k]}, wire);
      expect(_result, PublishReservationRequestController.kPublishedResult600);
    });

    testWidgets('demain + 30 min, heure choisie ; date future du calendrier (1 h 30)', (t) async {
      _serve();
      await _open(t);
      await _walk(t);
      await _tap(t, _k('form663_tomorrow'));
      expect(_k('form663_asap'), findsNothing, reason: 'demain : on choisit une heure');
      expect(_k('form663_pick_time'), findsOneWidget);
      _c.setWalkTime663(const TimeOfDay(hour: 10, minute: 30));
      await _tap(t, _k('dem661_walk_30'));
      final tomorrow = _today(10, 30).add(const Duration(days: 1));
      expect(_p(_c.slotSummary663('fr')), '${dayText663(tomorrow, _c.now663, 'fr')} · 10 h 30–11 h · 30 min');
      // Calendrier : il s'ouvre, « OK » garde le jour proposé.
      await _tap(t, _k('dem661_day_start'));
      expect(find.byType(DatePickerDialog), findsOneWidget);
      await t.tap(find.text('OK'));
      await lotdSettle(t, frames: 4);
      final future = _today(0, 0).add(const Duration(days: 6));
      _c.setWalkDate663(future);
      _c.selectDuration('90');
      await lotdSettle(t, frames: 2);
      expect(_c.walkDayKind663, 'other');
      expect(find.text(dayText663(future, _c.now663, 'fr')), findsOneWidget);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      final s = _sent();
      expect(DateTime.parse(s['startDate'] as String),
          DateTime(future.year, future.month, future.day, 10, 30).toUtc());
      expect(s['walkDurationMinutes'], 90);
      expect(s['startDay'], '${future.year}-${future.month.toString().padLeft(2, '0')}-${future.day.toString().padLeft(2, '0')}');
      final wire = walkSlotWire663(start: DateTime(future.year, future.month, future.day, 10, 30), minutes: 90);
      expect(<String, dynamic>{for (final k in wire.keys) k: s[k]}, wire);
    });

    testWidgets('« Dès que possible » à 23 h 50 : départ le lendemain 0 h 05, le résumé dit « Demain »', (t) async {
      PublishReservationRequestController.clock663 = () => _today(23, 50);
      _serve();
      await _open(t);
      await _walk(t);
      await _tap(t, _k('form663_today'));
      await _tap(t, _k('form663_asap'));
      final next = _today(0, 5).add(const Duration(days: 1));
      expect(_c.startDate.value, DateTime(next.year, next.month, next.day));
      expect(_c.slotSummary663('fr'), startsWith('Demain, '));
      expect(_p(_c.slotSummary663('fr')), endsWith('0 h 05–1 h 05 · 1 h'));
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      expect(DateTime.parse(_sent()['startDate'] as String), next.toUtc());
      final wire = walkSlotWire663(start: next, minutes: 60);
      expect(<String, dynamic>{for (final k in wire.keys) k: _sent()[k]}, wire);
    });

    testWidgets('départ déjà passé : rien ne part, correction en un appui, puis publication', (t) async {
      _serve();
      await _open(t);
      await _walk(t);
      await _tap(t, _k('form663_today'));
      _c.setWalkTime663(const TimeOfDay(hour: 14, minute: 52)); // le cas du 12/12
      await lotdSettle(t, frames: 2);
      expect(_c.missingAll661, contains('walkPast'));
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 4);
      expect(_posts, 0, reason: 'un départ passé ne part jamais');
      expect(_c.pastError663.value, isTrue);
      expect(_k('form663_past'), findsOneWidget);
      expect(_txt('Dès que possible · 15 h 10'), findsOneWidget);
      await _tap(t, _k('form663_past_asap'));
      expect(_c.walkStart663.value, 'asap');
      expect(_c.firstMissingField, isNull);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      expect(_posts, 1);
      expect(DateTime.parse(_sent()['startDate'] as String), _today(15, 10).toUtc());
    });

    testWidgets('refus du serveur START_IN_PAST : saisie gardée, correction affichée, l\'écran reste', (t) async {
      _serve(fail: (n) => n == 1
          ? <String, dynamic>{
              '__status': 400,
              'code': 'START_IN_PAST',
              'error': "L'heure de départ est déjà passée. Choisis « Dès que possible » ou une heure à venir.",
            }
          : null);
      await _open(t);
      await _walk(t);
      await _tap(t, _k('form663_tomorrow'));
      _c.setWalkTime663(const TimeOfDay(hour: 9, minute: 0));
      await lotdSettle(t, frames: 2);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      expect(_posts, 1);
      expect(find.byType(PublishReservationRequestScreen), findsOneWidget, reason: 'on reste sur le formulaire');
      expect(_c.pastError663.value, isTrue);
      // Saisie conservée.
      expect(_c.selectedPetIds, <String>['pet1']);
      expect(_c.selectedServiceType.value, 'dog_walking');
      expect(_c.budgetAmount, 12);
      expect(_c.selectedDuration.value, '60');
      expect(_c.startTime.value, const TimeOfDay(hour: 9, minute: 0));
      expect(readPublishDraft600(), isNotNull, reason: 'brouillon gardé (retour arrière)');
    });

    testWidgets('coupure avant confirmation puis renvoi : le 409 « déjà publiée » = en ligne, pas de 2e annonce',
        (t) async {
      _serve(fail: (n) {
        if (n == 1) throw const SocketException('coupure');
        return <String, dynamic>{'__status': 409, 'code': 'DUPLICATE_REQUEST', 'existingPostId': 'p-first',
          'error': 'Tu as déjà publié cette demande.'};
      });
      await _open(t);
      await _walk(t);
      await _tap(t, _k('form663_tomorrow'));
      _c.setWalkTime663(const TimeOfDay(hour: 9, minute: 0));
      await lotdSettle(t, frames: 2);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      expect(_c.netUncertain663, isTrue);
      expect(find.byType(PublishReservationRequestScreen), findsOneWidget, reason: 'saisie gardée');
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      expect(_posts, 2);
      expect(find.byType(PublishReservationRequestScreen), findsNothing, reason: 'déjà en ligne : retour à l\'accueil');
      expect(_result, PublishReservationRequestController.kPublishedResult600);
      expect(readPublishDraft600(), isNull);
    });

    testWidgets('lieu : la position du TÉLÉPHONE remplace la vieille position du profil, affichée en clair',
        (t) async {
      PublishReservationRequestController.freshFix663 = (_) async => <String, dynamic>{
            'latitude': 38.8429, 'longitude': -0.0585, 'city': 'Pego', 'postalCode': '03780',
          };
      _serve();
      await _open(t);
      expect(_c.cityController.text, 'Pego');
      expect(_c.userLat.value, 38.8429);
      expect(_c.placeSource663.value, 'gps');
      expect(find.textContaining('Pego · 03780'), findsOneWidget);
      expect(find.textContaining('ta position actuelle'), findsOneWidget);
      await _walk(t);
      await _tap(t, _k('form663_tomorrow'));
      _c.setWalkTime663(const TimeOfDay(hour: 10, minute: 0));
      await lotdSettle(t, frames: 2);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      final s = _sent();
      expect((s['location'] as Map)['lat'], 38.8429,
          reason: 'jamais Zone test (-35) du profil');
      expect('${s['postalCode'] ?? ''}', isEmpty);
    });

    testWidgets('lieu : sans GPS, la ville du profil est affichée « ville de ton profil » (jamais en silence)',
        (t) async {
      _serve();
      await _open(t);
      expect(_c.placeSource663.value, 'profile');
      expect(find.textContaining('ville de ton profil'), findsOneWidget);
    });

    testWidgets('position tardive après un choix à la main : ignorée', (t) async {
      PublishReservationRequestController.freshFix663 = (LocationService _) {
        return Future<Map<String, dynamic>?>(() async {
          await Future<void>.delayed(const Duration(milliseconds: 50));
          return <String, dynamic>{'latitude': 38.84, 'longitude': -0.05, 'city': 'Pego', 'postalCode': '03780'};
        });
      };
      _serve();
      lotdPhone(t);
      await t.pumpWidget(lotdApp(const _Home()));
      await lotdSettle(t, frames: 1);
      await t.tap(find.byKey(const Key('home_publish')));
      await t.pump();
      await t.pump();
      // Choisi à la main AVANT l'arrivée de la position.
      _c.markPlaceChosen663();
      _c.cityController.text = 'Valencia';
      await t.pump(const Duration(milliseconds: 100));
      await lotdSettle(t, frames: 4);
      expect(_c.cityController.text, 'Valencia');
      expect(_c.placeSource663.value, 'manual');
    });

    testWidgets('garde (plusieurs jours) inchangée : jour seul, sans heure', (t) async {
      _serve();
      await _open(t);
      await _tap(t, _k('dates620_service_pet_sitting'));
      expect(_k('form663_walk_when'), findsNothing);
      _c.startDate.value = _today(0, 0).add(const Duration(days: 2));
      _c.onDatesChanged();
      _c.budgetController.text = '40';
      _c.onBudgetChanged('40');
      await lotdSettle(t, frames: 2);
      expect(_c.firstMissingField, isNull);
      await _tap(t, _k('dem661_publish'));
      await lotdSettle(t, frames: 6);
      expect(_sent()['dayOnly'], isTrue);
    });

    testWidgets('coupe-circuit WALK_SLOT_663 : le bloc 661 revient', (t) async {
      PublishReservationRequestController.walkSlot663 = false;
      addTearDown(() => PublishReservationRequestController.walkSlot663 = true);
      _serve();
      await _open(t);
      await _walk(t);
      expect(_k('form663_walk_when'), findsNothing);
      expect(_k('dem661_anytime'), findsOneWidget);
    });

    for (final l in _langs) {
      testWidgets('$l : 320 px, texte ×1,5 — aucun débordement, aucune clé brute', (t) async {
        t.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        _serve();
        lotdPhone(t, width: 320, height: 568);
        await t.pumpWidget(lotdApp(const _Home(), locale: _locales[l]!));
        await lotdSettle(t, frames: 1);
        await _tap(t, find.byKey(const Key('home_publish')));
        await lotdSettle(t, frames: 4);
        await _walk(t);
        await _tap(t, _k('form663_today'));
        _c.setWalkTime663(const TimeOfDay(hour: 14, minute: 0)); // passé : la correction s'affiche
        await _tap(t, _k('dem661_publish'));
        await lotdSettle(t, frames: 4);
        await t.ensureVisible(_k('form663_past'));
        await lotdSettle(t, frames: 2);
        expect(t.takeException(), isNull, reason: 'aucun débordement ($l)');
        final raw = <String>[];
        for (final e in find.byType(Text, skipOffstage: false).evaluate()) {
          final w = e.widget as Text;
          final v = (w.data ?? w.textSpan?.toPlainText() ?? '').trim();
          if (v.contains('form663_')) raw.add(v);
        }
        expect(raw, isEmpty, reason: 'clé brute ($l)');
      });
    }
  });
}
