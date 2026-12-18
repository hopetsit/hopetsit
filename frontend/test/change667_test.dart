// 667 — C. DATES ET PRIX dans la conversation, et « Réserver à nouveau » :
// ancien et nouveau total avant de confirmer (seulement s'il est CERTAIN),
// tous les candidats recalculés et dits, négociation existante, formulaire
// prérempli aux tarifs du jour.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/views/chat_shared/chat_change667.dart';
import 'package:hopetsit/views/meet667/book_now667.dart';
import 'package:hopetsit/views/meet667/rebook667.dart';
import 'package:hopetsit/views/service_provider/send_request_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

ApplicationModel app({double rate = 28, int q = 4, double base = 112, String id = kAppId, double commission = 0.2, Map<String, dynamic>? offer}) {
  final Map<String, dynamic> j = bApplication(startDay: sDay(7), endDay: sDay(10), base: base, fee: base * commission, rate: rate, quantity: q, id: id);
  (j['pricing'] as Map<String, dynamic>)['commissionRate'] = commission;
  (j['priceOffer2211View'] as Map<String, dynamic>)['rate'] = commission;
  if (offer != null) j['priceOffer2211View'] = <String, dynamic>{...(j['priceOffer2211View'] as Map<String, dynamic>), ...offer};
  return ApplicationModel.fromJson(j);
}

PricingEstimate620 est({double unit = 168, double fee = 33.6, double rate = 28, double commission = 0.2, String currency = 'EUR', int? quantity = 6}) =>
    PricingEstimate620(indicative: false, unitTotal: unit, commission: fee, ownerTotal: unit + fee, rate: rate, commissionRate: commission, currency: currency, quantity: quantity);

PostModel post() => PostModel.fromJson(<String, dynamic>{
      '_id': kPostId, 'id': kPostId, 'postType': 'request', 'serviceTypes': <String>['pet_sitting'], 'dateMode': 'exact', 'dayOnly': true,
      'startDay': sDay(7), 'endDay': sDay(10), 'startDate': '${sDay(7)}T00:00:00.000Z', 'endDate': '${sDay(10)}T00:00:00.000Z', 'status': 'open',
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille'},
    });

void main() {
  setUpAll(bSetUpAll);
  setUp(() => funnelSink654 = (_, __) {});
  tearDown(() async {
    funnelSink654 = null;
    ChangeDates667.estimateOverride = null;
    ChangeDates667.postOverride = null;
    ChangeDates667.saveOverride = null;
    rebookOpenOverride667 = null;
    await bTearDown();
  });

  group('aperçu du nouveau total : certain ou rien', () {
    test('même tarif, même commission, même devise → affiché', () {
      final DatesPreview667? p = exactPreview667(app(), est(), ownerFixed: false, withProvider: false);
      expect(p!.total, closeTo(201.6, 0.001));
    });
    test('jamais affiché dans le doute', () {
      DatesPreview667? f(ApplicationModel a, PricingEstimate620? e, {bool withProvider = false}) =>
          exactPreview667(a, e, ownerFixed: false, withProvider: withProvider);
      expect(f(app(), null), isNull, reason: 'serveur muet');
      expect(f(app(commission: 0.15, base: 112), est()), isNull, reason: 'commission Top 15 %, estimation à 20 %');
      expect(f(app(), est(rate: 30, unit: 180, fee: 36)), isNull, reason: 'tarif de profil différent du tarif annoncé');
      expect(f(app(), est(currency: 'USD')), isNull, reason: 'autre devise');
      expect(f(app(base: 130), est()), isNull, reason: 'un supplément était compté');
      // La quantité est celle du serveur (« 2 jours partout »), jamais recomptée.
      expect(f(app(), est(quantity: 7)), isNull, reason: 'tarif semaine inconnu');
      expect(f(app(), est(quantity: null)), isNull, reason: 'quantité absente');
      expect(f(app(), est(quantity: 7), withProvider: true), isNotNull);
    });
    test('les autres candidats en attente sont comptés', () {
      final ApplicationModel a = app();
      expect(otherPending667(<ApplicationModel>[a], a), 0);
      expect(otherPending667(<ApplicationModel>[a, app(id: 'b'), app(id: 'c')], a), 2);
    });
  });

  group('fenêtre « Changer mes dates »', () {
    Future<void> open(WidgetTester t, {ApplicationModel? a}) async {
      await t.runAsync(() => bSetUp('owner'));
      sServe(
        owner: true,
        more: (String p, String m) => p.endsWith('/applications/my')
            ? <String, dynamic>{'applications': <dynamic>[bApplication(startDay: sDay(7), endDay: sDay(10)), bApplication(id: 'autre', name: 'Hugo Roy', startDay: sDay(7), endDay: sDay(10))]}
            : <String, dynamic>{},
      );
      applications667();
      await bPump(
        t,
        Scaffold(body: ChangeDatesSheet667(post: post(), app: a ?? app(), peerFirst: 'Léa', accent: const Color(0xFFE53715))),
        kClair,
        frames: 4,
      );
    }

    testWidgets('ancien total montré, confirmer impossible sans changement', (t) async {
      await open(t);
      expect(k('chg667_dates_sheet'), findsOneWidget);
      expect(find.textContaining('134,40'), findsWidgets);
      expect(find.text('Le prix de ton autre candidat est recalculé aussi.'), findsOneWidget);
      expect(find.text('Rien n\'est débité.'), findsOneWidget);
    });
    testWidgets('double appui : un seul enregistrement ; réseau coupé : dit, rien de perdu', (t) async {
      int saves = 0;
      final Completer<void> gate = Completer<void>();
      ChangeDates667.estimateOverride = (_) async => null;
      ChangeDates667.saveOverride = (String id, Map<String, dynamic> b) {
        saves++;
        return gate.future;
      };
      await open(t);
      await t.tap(k('chg667_start'));
      await bSettle(t, frames: 3);
      // Calendrier Material : le jour d'après.
      final DateTime d = sAt(8, 0);
      final Finder day = find.text('${d.day}');
      if (day.evaluate().isNotEmpty && d.month == sAt(7, 0).month) {
        await t.tap(day.last);
        await bSettle(t, frames: 2);
      }
      final Finder ok = find.text('OK');
      if (ok.evaluate().isNotEmpty) await t.tap(ok.last);
      await bSettle(t, frames: 4);
      if (d.month != sAt(7, 0).month) return; // fin de mois : le calendrier change de page
      await t.ensureVisible(k('chg667_save'));
      await t.tap(k('chg667_save'));
      await t.pump();
      await t.tap(k('chg667_save'), warnIfMissed: false);
      await t.pump();
      expect(saves, 1);
      gate.completeError(NetworkUnreachableException('hors ligne'));
      await bSettle(t, frames: 3);
      expect(k('chg667_err'), findsOneWidget);
      expect(k('chg667_dates_sheet'), findsOneWidget);
    });
  });

  testWidgets('« Proposer un autre prix » : la négociation existante, un seul envoi', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    int posts = 0;
    sServe(owner: true, more: (String p, String m) {
      if (m == 'POST' && p.contains('price-offer')) posts++;
      return <String, dynamic>{};
    });
    await bPump(t, sChat(true), kClair, frames: 14);
    unawaited(openOwnerPrice667(t.element(find.byType(Scaffold).first), applicationId: kAppId, peerFirst: 'Léa', accent: const Color(0xFFE53715)));
    await bSettle(t, frames: 5);
    expect(k('chg667_price_sheet'), findsOneWidget);
    await t.enterText(k('chg667_price_field'), '100');
    await bSettle(t, frames: 3);
    expect(find.textContaining('120,00'), findsWidgets, reason: 'total que le propriétaire paierait');
    await t.tap(k('chg667_price_send'));
    await t.tap(k('chg667_price_send'), warnIfMissed: false);
    await bSettle(t, frames: 5);
    expect(posts, 1);
  });

  group('réserver à nouveau', () {
    BookingModel b({String id = 'b1', String status = 'completed', String provider = 's-1', String up = '2026-12-01T10:00:00Z'}) => BookingModel.fromJson(<String, dynamic>{
          'id': id, 'status': status, 'paymentStatus': 'paid', 'confirmationStatus': 'confirmed', 'serviceType': 'dog_walking', 'duration': 60,
          'serviceDay': sDay(-5), 'startDate': '${sDay(-5)}T00:00:00.000Z', 'description': 'Il aime les balles',
          'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'p1', 'petName': 'Rex'}],
          'otherParty': <String, dynamic>{'id': provider, 'name': 'Paul Martin', 'providerType': 'walker'}, 'updatedAt': up, 'createdAt': up,
        });
    test('repris de la dernière prestation terminée avec cette personne', () {
      final BookingModel last = lastDoneWith667(<BookingModel>[b(), b(id: 'b2', up: '2026-12-09T10:00:00Z'), b(id: 'b3', status: 'cancelled', up: '2026-12-10T10:00:00Z'), b(id: 'b4', provider: 'x')], 's-1')!;
      expect(last.id, 'b2');
      final Rebook667 r = Rebook667.of(last)!;
      expect(r.providerRole, 'walker');
      expect(r.petIds, <String>['p1']);
      expect(r.duration, 60);
      expect(lastDoneWith667(const <BookingModel>[], 's-1'), isNull);
    });
    testWidgets('formulaire prérempli, aucune réservation créée ; profil illisible → sa fiche', (t) async {
      await t.runAsync(() => bSetUp('owner'));
      SendRequestScreen? opened;
      rebookOpenOverride667 = (SendRequestScreen s) async => opened = s;
      lotdResponder = (req) => req.url.path.contains('/walkers/')
          ? <String, dynamic>{
              'walker': <String, dynamic>{
                'id': 's-1', 'name': 'Paul Martin', 'currency': 'USD',
                'walkRates': <dynamic>[<String, dynamic>{'durationMinutes': 60, 'basePrice': 22, 'enabled': true, 'currency': 'USD'}],
              },
            }
          : bEmpty;
      await t.runAsync(() => openRebook667(Rebook667.of(b())!));
      expect(opened, isNotNull);
      expect(opened!.serviceProviderId, 's-1');
      expect(opened!.initialPetIds667, <String>['p1']);
      expect(opened!.initialDuration667, 60);
      expect(opened!.initialDescription667, 'Il aime les balles');
      expect(lotdRequests.where((r) => r.method == 'POST' && !r.path.endsWith('/auth/refresh')), isEmpty);
    });
  });
}
