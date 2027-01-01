// 677 — les vrais écrans lisent le lieu tel que le serveur le rend (`serviceLocation` + `placeChosen667`), et se taisent
// quand il ne le dit pas. Formes prises dans `GET /applications/my` et `GET /posts/requests/by-owner/:ownerId`.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/owner_active_request.dart';
import 'package:hopetsit/services/propose_services_service.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/owner_requests_card.dart';

import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

String _plain(String s) => s.replaceAll('\u00A0', ' ').replaceAll('\u2060', '');
List<String> _shown(WidgetTester t) => <String>[for (final RichText r in t.widgetList<RichText>(find.byType(RichText))) _plain(r.text.toPlainText())];

const List<(Map<String, dynamic>, String)> _cases = <(Map<String, dynamic>, String)>[
  (<String, dynamic>{'serviceLocation': 'at_sitter', 'placeChosen667': true}, 'chez toi'),
  (<String, dynamic>{'serviceLocation': 'at_sitter', 'placeChosen667': false}, 'chez toi'),
  (<String, dynamic>{'serviceLocation': 'at_owner', 'placeChosen667': true}, 'chez le propriétaire'),
  (<String, dynamic>{'serviceLocation': 'at_owner', 'placeChosen667': false}, ''),
  (<String, dynamic>{'serviceLocation': 'at_owner'}, ''), // serveur d'avant
  (<String, dynamic>{'serviceLocation': '', 'placeChosen667': false}, ''),
  (<String, dynamic>{}, ''), // réponse d'un envoi
];

void main() {
  setUpAll(bSetUpAll);

  testWidgets('« Mes candidatures » : le lieu du serveur, sinon « Garde » seul', (t) async {
    for (final (Map<String, dynamic> place, String want) in _cases) {
      await t.runAsync(() => bSetUp('sitter'));
      lotdResponder = (r) => r.url.path.endsWith('/applications/my')
          ? <String, dynamic>{'applications': <dynamic>[<String, dynamic>{...sProviderApps().first, ...place}]}
          : bEmpty;
      await bPumpPushed(t, const MyApplications651Screen(role: 'sitter'), const Fmt('x', w: 375, h: 900));
      final List<String> l = _shown(t);
      expect(l, contains('Camille · Garde'), reason: '$place');
      final List<String> places = l.where((String s) => s.startsWith('Chez ')).toList();
      expect(places, want.isEmpty ? isEmpty : <String>['C${want.substring(1)}'], reason: '$place');
      expect(t.takeException(), isNull);
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 31));
      await bTearDown();
    }
  });

  testWidgets('demandes sur la fiche d\'un propriétaire : même règle ; bouton « Postuler »', (t) async {
    await t.runAsync(() => bSetUp('sitter'));
    for (final (Map<String, dynamic> place, String want) in _cases) {
      final OwnerActiveRequest r = OwnerActiveRequest.fromJson(<String, dynamic>{
        'id': 'p1', 'ownerId': 'o1', 'serviceTypes': <String>['pet_sitting'], 'startDate': '${sDay(7)}T00:00:00.000Z', 'endDate': '${sDay(10)}T00:00:00.000Z',
        'dayOnly': true, 'startDay': sDay(7), 'endDay': sDay(10), 'city': 'Paris', 'distanceKm': 3, 'budget': 120, 'budgetCurrency': 'EUR', 'currency': 'EUR',
        'petIds': <String>['pet1'], 'pets': <dynamic>[<String, dynamic>{'id': 'pet1', 'name': 'Rex', 'category': 'dog'}], 'myApplication': null, ...place,
      });
      await bPump(
          t,
          Scaffold(body: SingleChildScrollView(child: OwnerRequestsCard(requests: <OwnerActiveRequest>[r], viewerRole: 'sitter', states: const <String, OwnerRequestApplyState>{}, onPropose: (_) {}))),
          const Fmt('x', w: 375, h: 700),
          frames: 2);
      final List<String> l = _shown(t);
      expect(l, contains(want.isEmpty ? 'Garde' : 'Garde · $want'), reason: '$place');
      expect(l, contains('Postuler'));
      expect(t.takeException(), isNull);
    }
    await t.pumpWidget(const SizedBox.shrink());
    await t.pump(const Duration(seconds: 31));
    await bTearDown();
  });

  for (final (String lang, double w) in <(String, double)>[('fr', 375), ('fr', 320), ('de', 320), ('it', 320)]) {
    testWidgets('récapitulatif avant de publier : « Service : Garde », « Lieu : Chez moi » ou « Chez le gardien » ($lang, ${w.toInt()})', (t) async {
      for (final (String place, String key) in <(String, String)>[('at_owner', 'svc677_at_mine'), ('at_sitter', 'svc677_at_sitter')]) {
        final String n = '12_recapitulatif_${place}_${lang}_${w.toInt()}';
        final Fmt f = Fmt(n, lang: lang, w: w, h: 1000);
        await t.runAsync(() => bSetUp('owner'));
        lotdResponder = (r) => lServe(r);
        await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'), f, frames: 10);
        await lFillSitting(t);
        lCtrl.selectServiceLocation(place);
        lCtrl.moreOpen661.value = true;
        await bSettle(t, frames: 3);
        await t.ensureVisible(find.text('svc587_field'.tr, skipOffstage: false).last);
        await bSettle(t, frames: 2);
        await bShot(t, n, f: f, checkGrey: false);
        final List<String> l = _shown(t);
        final String where = key.tr;
        expect(l, contains('svc677_care'.tr), reason: n);
        expect(l, contains('${where[0].toUpperCase()}${where.substring(1)}'), reason: n);
        await t.pumpWidget(const SizedBox.shrink());
        await t.pump(const Duration(seconds: 31));
        await bTearDown();
      }
    });
  }
}
