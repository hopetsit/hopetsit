// 667 (décision de Daniel, 17/12) — supplément « animal en plus » en
// réservation DIRECTE : une fois par animal au-delà du premier, pour toute la
// réservation. Le serveur compte ; l'app affiche, et n'autorise la facturation
// (`extraPet667: true`) que si la ligne était à l'écran.
//   MEET667=<dossier> flutter test test/extra_pet667_test.dart → planches.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/send_request_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/utils/agreement_qty650.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/extra_pets667.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/views/payment/widgets/price_recap0812.dart';
import 'package:hopetsit/views/profile/my_rates_screen.dart';
import 'package:hopetsit/views/service_provider/send_request_screen.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));
const String kProv = 'aaaaaaaaaaaaaaaaaaaaaa01';

void main() {
  setUpAll(bSetUpAll);
  setUp(() => funnelSink654 = (_, __) {});
  tearDown(() async {
    funnelSink654 = null;
    await bTearDown();
  });

  // Le serveur fictif d'ARGENT : 3 jours × 28 €, + [rate] par animal en plus.
  int asked = 0;
  bool direct = false;
  String role = '';
  int minutes = 0;
  final List<int> counts = <int>[]; // `petCount` de chaque aperçu
  void server({double rate = 5, String cur = 'EUR', bool down = false, bool walkDirect = false}) {
    asked = 0;
    counts.clear();
    lotdResponder = (req) {
      final String p = req.url.path;
      if (p.endsWith('/pricing/commission-rate')) return <String, dynamic>{'commissionRate': 0.2};
      if (p.endsWith('/pricing/estimate')) {
        asked++;
        if (down) return <String, dynamic>{'__status': 503};
        final Map<String, dynamic> b = jsonDecode(req.body) as Map<String, dynamic>;
        direct = b['direct'] == true;
        counts.add((b['petCount'] as num).toInt());
        role = '${b['providerRole']}';
        minutes = (b['walkDurationMinutes'] as num?)?.toInt() ?? (b['durationMinutes'] as num?)?.toInt() ?? 0;
        final bool walk = b['serviceType'] == 'dog_walking';
        final int extra = (b['petCount'] as num).toInt() - 1;
        final double service = walk ? 20 : 84, more = extra * rate;
        final double base = service + more;
        return <String, dynamic>{
          'indicative': false, 'quantity': walk ? 1 : 3, 'unit': walk ? 'walk' : 'day', 'unitRate': walk ? 20 : 28, 'unitTotal': service,
          // Contrat final : `unitTotal` = service seul, `providerTotal` = tout.
          'commission': base * 0.2, 'ownerTotal': base * 1.2, 'commissionRate': 0.2, 'currency': cur, 'providerTotal': base,
          if (!walk || walkDirect) 'rateSource': 'direct',
          'extraPets': extra > 0 && rate > 0 ? <String, dynamic>{'count': extra, 'rate': rate, 'total': more} : null,
        };
      }
      if (p.endsWith('/sitters/$kProv')) return <String, dynamic>{'sitter': <String, dynamic>{'id': kProv, 'name': 'Léa', 'dailyRate': 28, 'hourlyRate': 10, 'currency': cur}};
      if (p.endsWith('/bookings') && req.method == 'POST') return <String, dynamic>{'booking': <String, dynamic>{'id': 'b-new'}};
      return bEmpty;
    };
  }

  Future<SendRequestController> open(WidgetTester t, int pets, {Fmt f = kClair, String role = 'sitter'}) async {
    final served = lotdResponder; // la mise en place l'efface
    await t.runAsync(() => bSetUp('owner'));
    lotdResponder = served;
    await bPumpPushed(
      t,
      SendRequestScreen(
        serviceProviderName: role == 'walker' ? 'Paul' : 'Léa',
        serviceProviderId: kProv,
        serviceProviderRole: role,
        sitterDailyRate: role == 'sitter' ? 28 : null,
        walkerHourlyRate: role == 'walker' ? 20 : null,
        currencyCode: f.lang == 'en' ? 'USD' : 'EUR',
        initialServiceType: role == 'walker' ? 'dog_walking' : 'pet_sitting',
      ),
      f,
    );
    final SendRequestController c = Get.find<SendRequestController>(tag: 'send_request_$kProv');
    c.selectedPetIds.assignAll(<String>[for (int i = 1; i <= pets; i++) 'p$i']);
    final DateTime d = DateTime(sNow.year, sNow.month, sNow.day + 10);
    c.startDate.value = d;
    c.endDate.value = role == 'walker' ? d : DateTime(d.year, d.month, d.day + 3);
    c.startTime.value = const TimeOfDay(hour: 10, minute: 0);
    c.endTime.value = TimeOfDay(hour: role == 'walker' ? 11 : 10, minute: 0);
    if (role == 'walker') c.selectedDuration.value = '60';
    await bSettle(t, frames: 10);
    return c;
  }

  Future<Map<String, dynamic>> send(WidgetTester t, SendRequestController c) async {
    c.petNameController.text = 'Rex';
    c.descriptionController.text = 'Il aime les balles';
    c.selectedTimeSlot.value ??= '10:00 AM';
    await t.runAsync(() => c.sendRequest());
    await t.pump(const Duration(seconds: 6));
    await t.pumpWidget(const SizedBox.shrink());
    // L'envoi réussi ouvre l'accueil, qui démarre le service de la carte (une
    // horloge permanente de l'app, arrêtée dans son `onClose`).
    await Get.delete<LiveMapService>(force: true);
    for (int i = 0; i < 4; i++) {
      await t.pump(const Duration(seconds: 10)); // bandeaux et délais réseau
    }
    final List<LotdRequest> l = lotdRequests.where((r) => r.method == 'POST' && r.path.endsWith('/bookings')).toList();
    expect(l, hasLength(1));
    return l.single.body!;
  }

  String eur(double v) => CurrencyHelper.format('EUR', v);

  group('aperçu et envoi, chez un gardien', () {
    testWidgets('1 animal : aucune ligne, rien d\'autorisé', (t) async {
      server();
      final c = await open(t, 1);
      expect(k('xpet667_line'), findsNothing);
      expect(find.text(eur(100.8)), findsWidgets);
      expect(counts.last, 1);
      final Map<String, dynamic> b = await send(t, c);
      expect(b.containsKey('extraPet667'), isFalse);
      expect(b['petIds'], <String>['p1']);
    });
    testWidgets('2 animaux : « × 1   + 5 € », total du serveur, autorisé', (t) async {
      server();
      final c = await open(t, 2);
      expect(find.text('Animal supplémentaire × 1'), findsOneWidget);
      expect(find.text('+ ${eur(5)}'), findsOneWidget);
      expect(find.text(eur(84)), findsOneWidget, reason: 'le prix du service seul');
      expect(find.text(eur(89)), findsOneWidget, reason: 'le prestataire reçoit le supplément');
      expect(find.text(eur(106.8)), findsWidgets);
      expect(direct, isTrue);
      expect(counts.last, 2);
      final Map<String, dynamic> b = await send(t, c);
      expect(b['extraPet667'], true);
      expect(b['petIds'], <String>['p1', 'p2']);
    });
    testWidgets('3 animaux : deux suppléments, une seule fois chacun (3 jours)', (t) async {
      server();
      final c = await open(t, 3);
      expect(find.text('Animal supplémentaire × 2'), findsOneWidget);
      expect(find.text('+ ${eur(10)}'), findsOneWidget);
      expect(c.extraPets667!.total, 10);
      expect(counts.last, 3);
      expect((await send(t, c))['extraPet667'], true);
    });
    testWidgets('supplément à 0 : pas de ligne', (t) async {
      server(rate: 0);
      final c = await open(t, 3);
      expect(k('xpet667_line'), findsNothing);
      expect(find.text(eur(100.8)), findsWidgets);
      expect((await send(t, c)).containsKey('extraPet667'), isFalse);
    });
    testWidgets('aperçu en erreur : aucun montant inventé, rien d\'autorisé', (t) async {
      server(down: true);
      final c = await open(t, 2);
      expect(find.text('À confirmer'), findsOneWidget);
      expect(find.textContaining('€'), findsNothing);
      expect((await send(t, c)).containsKey('extraPet667'), isFalse);
    });
    testWidgets('le choix change : nouvel aperçu, l\'ancien montant disparaît aussitôt', (t) async {
      server();
      final c = await open(t, 2);
      final int before = asked;
      c.selectedPetIds.add('p3');
      await t.pump();
      expect(c.extraPets667, isNull);
      expect(find.text(eur(106.8)), findsNothing);
      await bSettle(t, frames: 8);
      expect(asked, before + 1);
      expect(find.text('Animal supplémentaire × 2'), findsOneWidget);
    });
  });

  testWidgets('écran fermé avant l\'aperçu : la minuterie est annulée, rien ne part', (t) async {
    server();
    final c = await open(t, 1);
    final int before = asked;
    c.selectedPetIds.add('p2');
    await Get.delete<SendRequestController>(tag: 'send_request_$kProv', force: true);
    await t.pump(const Duration(seconds: 2));
    expect(asked, before);
  });

  group('chez un promeneur', () {
    testWidgets('même règle quand le serveur répond pour une réservation directe', (t) async {
      server(walkDirect: true);
      final c = await open(t, 2, role: 'walker');
      expect(find.text('Animal supplémentaire × 1'), findsOneWidget);
      expect(find.text(eur(30)), findsWidgets);
      expect(c.extraPets667, isNotNull);
      expect(role, 'walker');
      expect(minutes, 60);
      expect(counts.last, 2);
    });
    testWidgets('aperçu en erreur : le prix de la balade, sans supplément ni autorisation', (t) async {
      server(down: true);
      final c = await open(t, 2, role: 'walker');
      expect(k('xpet667_line'), findsNothing);
      expect(c.extraPets667, isNull);
    });
  });

  group('après la réservation', () {
    Map<String, dynamic> booking(String role, {String cur = 'EUR'}) => <String, dynamic>{
          ...sBooking('b1', role: role, status: 'agreed', pay: 'pending', conf: 'none', day: 7, end: 10, net: 89, total: 106.8, cur: cur),
          'pricing': <String, dynamic>{
            'basePrice': 89, 'commission': 17.8, 'platformFee': 17.8, 'totalPrice': 106.8, 'netPayout': 89, 'currency': cur,
            'appliedRate': 28, 'quantity': 3, 'unit': 'day', 'totalDays': 3, 'pricingTier': 'daily',
            'extraPets': <String, dynamic>{'count': 1, 'rate': 5, 'total': 5},
          },
        };
    test('serveur avec ou sans le supplément dans le prix ; incohérent : pas de ligne', () {
      const ExtraPets667 x = ExtraPets667(count: 1, rate: 5, total: 5);
      expect(serviceOnly667(total: 106.8, fee: 17.8, base: 89, extra: x), 84);
      expect(serviceOnly667(total: 106.8, fee: 17.8, base: 84, extra: x), 84);
      expect(serviceOnly667(total: 106.8, fee: 17.8, base: 70, extra: x), isNull);
      expect(ExtraPets667.tryParse(null), isNull);
      expect(ExtraPets667.tryParse(<String, dynamic>{'count': 1, 'rate': 0, 'total': 0}), isNull);
      expect(ExtraPets667.tryParse(<String, dynamic>{'count': 0, 'rate': 5, 'total': 5}), isNull);
    });
    test('récapitulatif avant paiement : service + animal + frais = total', () {
      final PriceRecap0812 r = PriceRecap0812.fromSummary(<String, dynamic>{'total': 106.8, 'commission': 17.8, 'agreed': 89, 'currency': 'EUR', 'commissionPct': 20, 'extraPets': <String, dynamic>{'count': 1, 'rate': 5, 'total': 5}})!;
      expect(r.service, 84);
      expect(r.extraPets!.total, 5);
      expect(r.service + r.extraPets!.total + r.fee, closeTo(r.total, 0.001));
      final PriceRecap0812 p = PriceRecap0812.fromPricing(BookingModel.fromJson(booking('owner')).pricing, 106.8, 'EUR')!;
      expect(p.service, 84);
      final PriceRecap0812 none = PriceRecap0812.fromSummary(<String, dynamic>{'total': 100.8, 'commission': 16.8, 'agreed': 84, 'currency': 'EUR'})!;
      expect(none.extraPets, isNull);
      expect(none.service, 84);
    });
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      for (final Fmt f in <Fmt>[kClair, if (role == 'sitter') kSombre, if (role == 'owner') ...<Fmt>[kEn, kDe320]]) {
        testWidgets('fiche $role ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          final Map<String, dynamic> raw = booking(role, cur: f.lang == 'en' ? 'USD' : 'EUR');
          lotdResponder = (req) => req.url.path.endsWith('/bookings/b1') ? <String, dynamic>{'booking': raw} : bEmpty;
          await bPumpPushed(t, BookingAgreementScreen(booking: BookingModel.fromJson(raw), viewerRole: role == 'owner' ? null : role), f, frames: 12);
          await t.scrollUntilVisible(k('xpet667_row'), 250, scrollable: find.byType(Scrollable).first);
          await bSettle(t, frames: 3);
          expect(k('xpet667_row'), findsOneWidget);
          await bShot(t, 'H2_fiche_supplement_${role}_${f.name}', f: f);
        });
      }
    }
    for (final Fmt f in <Fmt>[kClair, kSombre, kFr320, kEn, kDe320]) {
      testWidgets('avant paiement ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        final String cur = f.lang == 'en' ? 'USD' : 'EUR';
        final PriceRecap0812 r = PriceRecap0812.fromPricing(BookingModel.fromJson(booking('owner', cur: cur)).pricing, 106.8, cur)!;
        await bPump(t, Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.all(16), child: PriceRecapCard0812(recap: r, providerFirstName: 'Léa', accent: const Color(0xFFE53715))))), f, frames: 3);
        expect(find.byKey(const Key('xpet667_row')), findsOneWidget);
        await bShot(t, 'H3_recap_supplement_${f.name}', f: f);
      });
      testWidgets('réservation directe ${f.name}', (t) async {
        server(cur: f.lang == 'en' ? 'USD' : 'EUR');
        await open(t, 2, f: f);
        await t.ensureVisible(k('xpet667_line'));
        await bSettle(t, frames: 4);
        await bShot(t, 'H1_direct_supplement_${f.name}', f: f);
      });
    }
  });

  group('tarifs affichés = tarifs facturés', () {
    double? rate(String tier, double? applied, int count, double service, {double fee = 0}) =>
        agreementRate667(tier: tier, applied: applied, count: count, service: service, fee: fee);
    test('semaine et mois : le tarif annoncé, jamais prix ÷ jours', () {
      expect(rate('weekly', 100, 7, 100), 100);
      expect(rate('weekly', 100, 14, 200), 100);
      expect(rate('weekly', 100, 10, 184), isNull, reason: 'une semaine + 3 jours : seulement le total');
      expect(rate('monthly', 350, 30, 350), 350);
      expect(rate('monthly', 350, 37, 450), isNull);
      expect(rate('weekly', null, 7, 100), isNull, reason: 'jamais « 14,29 € / semaine »');
    });
    test('jour, nuit, visite, promenade : seulement si la multiplication tombe juste', () {
      expect(rate('daily', 28, 3, 84), 28);
      expect(rate('daily', 28, 3, 80), isNull);
      expect(rate('visit', 12, 2, 24), 12);
      expect(rate('walk', 8, 1, 6.67, fee: 1.33), 6.67, reason: 'ancien tarif frais compris');
      expect(rate('daily', null, 3, 100), 33.33);
      expect(rate('daily', 28, 0, 84), isNull);
      expect(rate('daily', 28, 3, 0), isNull);
    });
    test('fiche d\'un gardien : visite, semaine et mois visibles', () {
      final SitterModel s = SitterModel.fromJson(<String, dynamic>{'id': 's', 'name': 'Léa', 'visitRate': 12, 'visitDurationMinutes': 30, 'weeklyRate': 100, 'monthlyRate': 350});
      expect(s.visitRate, 12);
      expect(s.visitDurationMinutes, 30);
      expect(SitterModel.fromJson(<String, dynamic>{'id': 's', 'name': 'Léa'}).visitRate, 0);
    });
    for (final Fmt f in <Fmt>[kClair, kSombre, kFr320, kEn]) {
      testWidgets('fiche du gardien ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        final String cur = f.lang == 'en' ? 'USD' : 'EUR';
        lotdResponder = (req) => req.url.path.endsWith('/sitters/$kProv')
            ? <String, dynamic>{'sitter': <String, dynamic>{'id': kProv, 'name': 'Léa Bernard', 'dailyRate': 28, 'weeklyRate': 150, 'monthlyRate': 500, 'visitRate': 12, 'visitDurationMinutes': 30, 'extraPetRate': 5, 'currency': cur, 'city': 'Paris'}}
            : bEmpty;
        await bPumpPushed(t, const ServiceProviderDetailScreen(sitterId: kProv, status: 'available'), f, frames: 14);
        final Finder visit = find.textContaining(f.lang == 'en' ? 'Home visit (30 min)' : 'Visite à domicile (30 min)');
        await t.scrollUntilVisible(visit, 300, scrollable: find.byType(Scrollable).first);
        await bSettle(t, frames: 3);
        expect(visit, findsWidgets);
        await bShot(t, 'H5_fiche_gardien_tarifs_${f.name}', f: f);
      });
    }
    for (final (String, Map<String, dynamic>, bool) x in <(String, Map<String, dynamic>, bool)>[
      ('semaine', <String, dynamic>{'pricingTier': 'weekly', 'appliedRate': 100, 'basePrice': 100, 'commission': 20, 'totalPrice': 120, 'netPayout': 100, 'totalDays': 7, 'currency': 'EUR'}, true),
      ('semaine_et_jours', <String, dynamic>{'pricingTier': 'weekly', 'appliedRate': 100, 'basePrice': 184, 'commission': 36.8, 'totalPrice': 220.8, 'netPayout': 184, 'totalDays': 10, 'currency': 'EUR'}, false),
    ]) {
      testWidgets('détail d\'une ${x.$1}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        final int days = (x.$2['totalDays'] as int);
        final Map<String, dynamic> raw = <String, dynamic>{...sBooking('b1', status: 'agreed', pay: 'pending', conf: 'none', day: 7, end: 7 + days), 'pricing': x.$2};
        lotdResponder = (req) => req.url.path.endsWith('/bookings/b1') ? <String, dynamic>{'booking': raw} : bEmpty;
        await bPumpPushed(t, BookingAgreementScreen(booking: BookingModel.fromJson(raw)), kClair, frames: 12);
        await t.scrollUntilVisible(find.text('Détail du prix'), 250, scrollable: find.byType(Scrollable).first);
        await t.ensureVisible(find.text('Tu paies'));
        await bSettle(t, frames: 3);
        expect(find.textContaining('14,29'), findsNothing);
        expect(find.text('agr569_per_week'.trParams(<String, String>{'rate': eur(100)})), x.$3 ? findsWidgets : findsNothing);
        expect(find.textContaining('26,29'), findsNothing);
        await bShot(t, 'H6_detail_${x.$1}_clair', f: kClair);
      });
    }
  });

  for (final String role in <String>['sitter', 'walker']) {
    testWidgets('« Mes tarifs » $role : l\'unité est dite sous le champ', (t) async {
      await t.runAsync(() => bSetUp(role));
      lotdResponder = (_) => bEmpty;
      await bPumpPushed(t, MyRatesScreen(role: role), kFr320, frames: 10);
      await t.scrollUntilVisible(k('xpet667_helper'), 250, scrollable: find.byType(Scrollable).first);
      expect(find.text('Une fois par réservation, pour chaque animal en plus.'), findsOneWidget);
      await bShot(t, 'H4_tarif_supplement_${role}_320', f: kFr320);
    });
  }

  testWidgets('fiche de la PawMap : « + »', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    await bPump(t, const SizedBox.shrink(), kClair, frames: 1);
    final lines = const PawProviderRates(currency: 'EUR', role: 'sitter', daily: 28, extraPet: 5).lines;
    expect(lines.last.value, startsWith('+ '));
    final walk = const PawProviderRates(currency: 'EUR', role: 'walker', hourly: 20, extraPet: 5).lines;
    expect(walk.last.value, startsWith('+ '));
  });
}
