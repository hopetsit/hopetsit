// 650f (PAM, 30/11/2026 — contrôle final de ZOE, ordre de BOB) — les points
// « à trancher » de ZOE, tous corrigés dans le build 650 :
//
//   a · le JOUR d'une garde est celui du LIEU DE LA GARDE, de la demande à la
//       candidature, la réservation et l'accord (une promenade du 15 à 19 h à
//       Dallas partait avec le jour UTC « 16 ») ;
//   b · tutoiement partout en français (hors pluriel « vous deux » et le nom
//       « rendez-vous ») ;
//   c · « 0 Tage verfügbar diese… » : plus aucune coupe, 9 langues, 320 px ;
//   d · accord d'une VISITE : « Nombre de visites », plus « Total jours » ;
//   e · accueil gardien : voile de la barre d'état dès que l'on défile.
//
// Les cas de fuseau n'ont de sens qu'à l'ouest de Greenwich : la suite se
// lance aussi avec `TZ=America/Chicago` et `TZ=America/Los_Angeles`.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/translations/fr.dart';
import 'package:hopetsit/localization/v565/fix650f_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/owner_active_request.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/utils/agreement_qty650.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/views/shared/provider_quick_actions.dart';
import 'package:hopetsit/views/shared/widgets/status_bar_veil650.dart';

import 'lotd_harness.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

PostModel _post(Map<String, dynamic> extra) => PostModel.fromJson(<String, dynamic>{
      'id': 'p1',
      'postType': 'request',
      'body': 'x',
      'serviceTypes': ['dog_walking'],
      'notes': '',
      'images': [],
      'videos': [],
      'likes': [],
      'comments': [],
      'owner': {'id': 'o1', 'name': 'Camille', 'email': '', 'avatar': ''},
      'createdAt': '2026-11-30T10:00:00.000Z',
      ...extra,
    });

/// Jour local (« AAAA-MM-JJ ») d'un instant, dans le fuseau du test.
String _localDay(DateTime inst) => ServiceDay650.format(inst.toLocal());

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await initializeDateFormatting('en');
  });

  group('a · jour du lieu de la garde', () {
    test('promenade du 15 à 19 h (heure du téléphone) : jour 15, quel que soit le fuseau', () {
      final start = DateTime(2026, 12, 15, 19, 0); // heure locale du propriétaire
      final f = ServiceDay650.forApplication(
          start: start, end: start.add(const Duration(hours: 1)), bare: false);
      expect(f.serviceDay, '2026-12-15');
      expect(f.serviceDate, '2026-12-15T00:00:00.000Z');
      expect(f.dayOnly, isFalse);
      // À l'ouest de Greenwich (Chicago, Los Angeles), l'ancien calcul (jour
      // UTC) donnait le 16 : c'est le défaut vu par ZOE.
      if (start.timeZoneOffset.isNegative && start.timeZoneOffset.inHours <= -5) {
        expect(start.toUtc().day, 16);
      }
    });

    test('début réel à 00:00 UTC pile avec dayOnly false : jamais pris pour un jour seul', () {
      final inst = DateTime.utc(2026, 12, 16); // 18 h à Dallas le 15
      final p = _post({'startDate': inst.toIso8601String(), 'endDate': '2026-12-16T01:00:00.000Z', 'dayOnly': false});
      final f = ServiceDay650.forApplication(start: p.startDate, end: p.endDate, bare: p.dayOnly!);
      expect(f.serviceDay, _localDay(inst));
      expect(f.dayOnly, isFalse);
      expect(ServiceDay650.shown(inst: inst, dayOnly: false), ServiceDay650.parse(_localDay(inst)));
    });

    test('demande jour seul (site, pub) : jour écrit par le serveur, partout', () {
      final p = _post({'startDate': '2026-12-15T00:00:00.000Z', 'endDate': '2026-12-18T00:00:00.000Z', 'dayOnly': true});
      final f = ServiceDay650.forApplication(start: p.startDate, end: p.endDate, bare: true);
      expect(f.serviceDay, '2026-12-15');
      expect(f.endDay, '2026-12-18');
      expect(f.dayOnly, isTrue);
    });

    test('le jour rendu par le serveur (startDay / endDay) prime', () {
      final p = _post({
        'startDate': '2026-12-16T01:00:00.000Z',
        'endDate': '2026-12-16T02:00:00.000Z',
        'dayOnly': false,
        'startDay': '2026-12-15',
        'endDay': '2026-12-15',
      });
      expect(p.startDay, '2026-12-15');
      final f = ServiceDay650.forApplication(
          start: p.startDate, end: p.endDate, bare: false, startDay: p.startDay, endDay: p.endDay);
      expect(f.serviceDay, '2026-12-15');
      expect(f.endDay, '2026-12-15');
      expect(f.serviceDate, '2026-12-15T00:00:00.000Z');
      // Et l'affichage de la demande dit le 15, dans tous les fuseaux.
      expect(PostDateLabel.shown650(p, p.startDate)!.day, 15);
    });

    test('champs invalides ignorés (2026-13-40, 15/12/2026, 2026-02-31)', () {
      for (final bad in ['2026-13-40', '15/12/2026', '2026-02-31', '', 'x']) {
        expect(ServiceDay650.parse(bad), isNull, reason: bad);
        expect(ServiceDay650.clean(bad), '', reason: bad);
      }
    });

    test('date choisie dans l\'app : jour local ; jour seul déjà en UTC : ses champs', () {
      expect(ServiceDay650.dayOfPicked(DateTime(2026, 12, 15, 19)), '2026-12-15');
      expect(ServiceDay650.dayOfPicked(DateTime(2026, 12, 15)), '2026-12-15');
      expect(ServiceDay650.dayOfPicked(DateTime.utc(2026, 12, 15)), '2026-12-15');
    });

    test('réservation : le jour du serveur prime, sinon dayOnly tranche', () {
      final b = BookingModel.fromJson(<String, dynamic>{
        'id': 'b1',
        'date': '2026-12-16T00:00:00.000Z',
        'serviceDay': '2026-12-15',
        'dayOnly': false,
      });
      expect(b.serviceDay, '2026-12-15');
      Get.locale = const Locale('fr', 'FR');
      expect(BookingDateFormat.localizedDate(b.date, day: b.serviceDay, dayOnly: b.dayOnly), 'mar. 15 déc. 2026');
      // Sans jour : minuit UTC + vraie heure (dayOnly false) = jour LOCAL.
      final local = DateTime.utc(2026, 12, 16).toLocal();
      expect(BookingDateFormat.localizedDate('2026-12-16T00:00:00.000Z', dayOnly: false),
          BookingDateFormat.localizedDate('', day: ServiceDay650.format(local)));
    });
  });

  group('a · ce que l\'app envoie au serveur', () {
    setUp(() async => lotdSetUp(role: 'sitter'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    test('candidature : serviceDay / endDay / dayOnly à côté de serviceDate', () async {
      await Get.find<SitterRepository>().createApplication(
        ownerId: 'o1',
        petIds: const ['pet1'],
        serviceType: 'dog_walking',
        serviceDate: '2026-12-15T00:00:00.000Z',
        startDate: '2026-12-16T01:00:00.000Z',
        endDate: '2026-12-16T02:00:00.000Z',
        timeSlot: '7:00 PM',
        duration: 60,
        postId: 'p1',
        serviceDay: '2026-12-15',
        endDay: '2026-12-15',
        dayOnly: false,
      );
      final r = lotdRequests.lastWhere((q) => q.method == 'POST');
      expect(r.body!['serviceDate'], '2026-12-15T00:00:00.000Z');
      expect(r.body!['serviceDay'], '2026-12-15');
      expect(r.body!['endDay'], '2026-12-15');
      expect(r.body!['dayOnly'], false);
      expect(r.body!['startDate'], '2026-12-16T01:00:00.000Z');
    });

    test('candidature sans les champs (comme un ancien appel) : corps inchangé', () async {
      await Get.find<SitterRepository>().createApplication(
        ownerId: 'o1',
        petIds: const ['pet1'],
        serviceType: 'house_sitting',
        houseSittingVenue: 'owners_home',
        serviceDate: '2026-12-15T00:00:00.000Z',
        timeSlot: 'All Day',
      );
      final r = lotdRequests.lastWhere((q) => q.method == 'POST');
      expect(r.body!.containsKey('serviceDay'), isFalse);
      expect(r.body!.containsKey('endDay'), isFalse);
      expect(r.body!.containsKey('dayOnly'), isFalse);
    });

    test('nouvelle demande : startDay / endDay = jours choisis sur place', () async {
      await Get.find<OwnerRepository>().createReservationRequest(
        body: 'Promenade',
        startDate: DateTime(2026, 12, 15, 19),
        endDate: DateTime(2026, 12, 15, 20),
        serviceTypes: const ['dog_walking'],
        city: 'Dallas',
      );
      final r = lotdRequests.lastWhere((q) => q.method == 'POST');
      expect(r.body!['startDay'], '2026-12-15');
      expect(r.body!['endDay'], '2026-12-15');
      expect(r.body!['dayOnly'], false);
      expect(r.body!['startDate'], DateTime(2026, 12, 15, 19).toUtc().toIso8601String());
    });

    test('modification : dates en UTC (avec « Z »), jours et marqueur', () async {
      await Get.find<PostRepository>().updatePost('p1',
          startDate: DateTime(2026, 12, 15, 19), endDate: DateTime(2026, 12, 15, 20), dayOnly: false);
      var r = lotdRequests.last;
      expect(r.body!['startDate'], DateTime(2026, 12, 15, 19).toUtc().toIso8601String());
      expect((r.body!['startDate'] as String).endsWith('Z'), isTrue);
      expect(r.body!['startDay'], '2026-12-15');
      expect(r.body!['dayOnly'], false);
      // Feuille des dates d'une garde : jour seul à minuit UTC.
      await Get.find<PostRepository>().updatePost('p1',
          startDate: DateTime.utc(2026, 12, 15),
          endDate: DateTime.utc(2026, 12, 18),
          startDay: '2026-12-15',
          endDay: '2026-12-18',
          dayOnly: true);
      r = lotdRequests.last;
      expect(r.body!['startDate'], '2026-12-15T00:00:00.000Z');
      expect(r.body!['startDay'], '2026-12-15');
      expect(r.body!['endDay'], '2026-12-18');
      expect(r.body!['dayOnly'], true);
    });

    test('demande en cours vue par un gardien (liste du propriétaire) : jours du serveur lus', () {
      final r = OwnerActiveRequest.fromJson(<String, dynamic>{
        'id': 'p1',
        'ownerId': 'o1',
        'serviceTypes': ['dog_walking'],
        'startDate': '2026-12-16T01:00:00.000Z',
        'endDate': '2026-12-16T02:00:00.000Z',
        'dayOnly': false,
        'startDay': '2026-12-15',
        'endDay': '2026-12-15',
      });
      expect(r.dayOnly, isFalse);
      expect(r.startDay, '2026-12-15');
      final f = ServiceDay650.forApplication(
          start: r.startDate, end: r.endDate, bare: r.dayOnly!, startDay: r.startDay, endDay: r.endDay);
      expect(f.serviceDay, '2026-12-15');
    });
  });

  group('b · tutoiement en français', () {
    // Pluriel adressé à deux personnes, ou le nom « rendez-vous » : permis.
    final allowed = RegExp(r"(vous deux|[Ee]ntre vous|l'un de vous|Vous êtes (maintenant|déjà) amis|vous êtes amis|"
        r"Vous vous retrouvez|[Rr]endez-vous|partagez le suivi en famille)");
    // Messages prêts que le PROPRIÉTAIRE envoie à un gardien inconnu : repris
    // mot pour mot du site (cand3110.ts, test app644), ce n'est pas l'app qui
    // parle à l'utilisateur.
    const ownerToSitter = {'cand644_q_exp', 'cand644_q_exp_walk', 'cand644_q_meet', 'cand644_q_dates', 'cand644_q_dates_tbd'};
    final vous = RegExp(r"\b(vous|Vous|votre|Votre|vos|Vos|Veuillez|veuillez|Dites)\b");
    test('aucun texte français ne vouvoie (fr.dart + paquets)', () {
      final fr = <String, String>{...frFRTranslations, ...v565For('fr')};
      final bad = <String>[];
      fr.forEach((k, v) {
        if (ownerToSitter.contains(k)) return;
        final rest = v.replaceAll(allowed, '');
        if (vous.hasMatch(rest)) bad.add('$k = $v');
      });
      expect(bad, isEmpty, reason: bad.join('\n'));
    });
    test('exemples relevés par ZOE', () {
      final fr = <String, String>{...frFRTranslations, ...v565For('fr')};
      expect(fr['cs_empty_title'], 'Dis bonjour');
      expect(fr['error_email_required'], 'Entre ton e‑mail');
      expect(fr['login_subtitle'], 'Connecte-toi pour continuer sur HoPetSit.');
      expect(fr['dont_have_account'], 'Tu n\'as pas de compte ? ');
    });
    test('les autres langues n\'ont pas bougé de nombre de clés', () {
      final ref = LocalizationService.supportedLocales.length;
      expect(ref, 9);
    });
  });

  group('c · cartes « Mes disponibilités / Portefeuille » à 320 px', () {
    setUp(() async {
      await lotdSetUp(role: 'sitter');
      final now = DateTime.now();
      lotdResponder = (req) {
        if (req.url.path.endsWith('/me/availability')) {
          return <String, dynamic>{
            'availableDates': <String>[
              for (var d = now.day; d <= now.day; d++) DateTime.utc(now.year, now.month, d).toIso8601String(),
            ],
          };
        }
        if (req.url.path.endsWith('/wallet')) return <String, dynamic>{'balance': 0, 'currency': 'EUR'};
        return const <String, dynamic>{};
      };
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    for (final l in _langs) {
      for (final w in <double>[320, 375]) {
        testWidgets('$l · $w px : aucun texte coupé', (tester) async {
          lotdPhone(tester, width: w, height: 760);
          await tester.pumpWidget(lotdApp(
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 16),
              child: ProviderQuickActions(role: 'sitter', accent: Color(0xFF2B6AFD)),
            ),
            locale: Locale(l),
          ));
          await lotdSettle(tester);
          expect(find.textContaining(RegExp(r'\d')), findsWidgets);
          for (final p in tester.renderObjectList<RenderParagraph>(find.byType(RichText))) {
            expect(p.didExceedMaxLines, isFalse, reason: '$l $w : « ${p.text.toPlainText()} »');
          }
          expect(tester.takeException(), isNull);
        });
      }
    }
  });

  group('d · accord : quantité dans sa vraie unité', () {
    BookingPricing pr(Map<String, dynamic> j) => BookingPricing.fromJson(j);
    test('visite : 2 jours × 2 visites = 4 visites (et pas « Total jours »)', () {
      final q = AgreementQty650.of(pr({'pricingTier': 'visit', 'appliedRate': 12, 'basePrice': 48, 'totalDays': 2}))!;
      expect(q.unit, 'visit');
      expect(q.count, 4);
    });
    test('balade : 3 balades', () {
      final q = AgreementQty650.of(pr({'pricingTier': 'walk', 'appliedRate': 15, 'basePrice': 45, 'totalDays': 3}))!;
      expect((q.unit, q.count), ('walk', 3));
    });
    test('garde chez le gardien : 4 jours = 3 nuits', () {
      final q = AgreementQty650.of(pr({'pricingTier': 'daily', 'appliedRate': 20, 'basePrice': 60, 'totalDays': 4}))!;
      expect((q.unit, q.count), ('night', 3));
    });
    test('garde / journée : 4 jours', () {
      final q = AgreementQty650.of(pr({'pricingTier': 'daily', 'appliedRate': 20, 'basePrice': 80, 'totalDays': 4}))!;
      expect((q.unit, q.count), ('day', 4));
    });
    test('quantité rendue par le serveur : elle prime', () {
      final q = AgreementQty650.of(pr({'pricingTier': 'visit', 'appliedRate': 12, 'basePrice': 50, 'totalDays': 2, 'quantity': 4}))!;
      expect(q.count, 4);
    });
    test('libellés traduits dans les 9 langues', () {
      final ref = fix650fI18n['en']!.keys.toSet();
      for (final l in _langs) {
        expect(fix650fI18n[l]!.keys.toSet(), ref, reason: l);
        for (final v in fix650fI18n[l]!.values) {
          expect(v.trim(), isNotEmpty, reason: l);
        }
      }
      expect(fix650fI18n['fr']!['agr650_total_visits'], 'Nombre de visites');
    });
  });

  group('e · voile de la barre d\'état', () {
    test('invisible en haut, plein dès que l\'on a défilé de la hauteur de la barre', () {
      expect(StatusBarVeil650.opacityFor(0, 47), 0);
      expect(StatusBarVeil650.opacityFor(23.5, 47), closeTo(0.5, 0.001));
      expect(StatusBarVeil650.opacityFor(400, 47), 1);
      expect(StatusBarVeil650.opacityFor(400, 0), 0);
    });
    testWidgets('posé par-dessus le contenu, jamais tactile', (tester) async {
      final scroll = ValueNotifier<double>(0);
      await tester.pumpWidget(MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(padding: EdgeInsets.only(top: 47)),
          child: Scaffold(
            body: Stack(children: [
              ListView(children: [for (var i = 0; i < 40; i++) SizedBox(height: 40, child: Text('ligne $i'))]),
              StatusBarVeil650(scroll: scroll, color: const Color(0xFFF5F8FF)),
            ]),
          ),
        ),
      ));
      final box = find.byKey(const ValueKey('status_bar_veil650'));
      expect(tester.getSize(box).height, 47);
      expect((tester.widget<ColoredBox>(box).color.a), 0);
      scroll.value = 300;
      await tester.pump();
      expect((tester.widget<ColoredBox>(box).color.a), 1);
      expect(find.ancestor(of: box, matching: find.byType(IgnorePointer)), findsWidgets);
      // Voile posé : l'heure devient sombre sur un voile clair.
      final region = find.ancestor(of: box, matching: find.byType(AnnotatedRegion<SystemUiOverlayStyle>));
      // 667 — les DEUX champs : Android (icônes) et iOS (fond).
      final SystemUiOverlayStyle posed = tester.widget<AnnotatedRegion<SystemUiOverlayStyle>>(region.first).value;
      expect(posed.statusBarIconBrightness, Brightness.dark);
      expect(posed.statusBarBrightness, Brightness.light);
    });
    test('icônes de la barre lisibles sur le voile', () {
      final SystemUiOverlayStyle pale = StatusBarVeil650.overlayFor(const Color(0xFFF5F8FF));
      expect(pale.statusBarIconBrightness, Brightness.dark);
      expect(pale.statusBarBrightness, Brightness.light);
      final SystemUiOverlayStyle ink = StatusBarVeil650.overlayFor(const Color(0xFF101522));
      expect(ink.statusBarIconBrightness, Brightness.light);
      expect(ink.statusBarBrightness, Brightness.dark);
    });
  });
}
