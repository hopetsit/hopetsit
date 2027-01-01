// 676 (lot L, PAM, 01/01/2027) — maquettes « Publier une demande » et « Paiement » : ce qui a changé à
// l'écran, et ce qui ne doit PAS avoir changé (champs envoyés, total, un seul appui, rien sans appui).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/localization/v565/maquette676l_i18n.dart';
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';
import 'package:hopetsit/widgets/maquette676l.dart';

import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'meet667_bench.dart';

const Fmt _f = Fmt('375', w: 375, h: 812);
const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 7));
}

Widget _pay({bool walk = true}) => AirwallexPaymentScreen(
    booking: lBooking(service: walk ? 'dog_walking' : 'pet_sitting'),
    totalAmount: 30,
    currency: 'EUR',
    providerType: walk ? 'walker' : 'sitter');

List<String> _rawKeys(WidgetTester t) => <String>[
      for (final RichText w in t.widgetList<RichText>(find.byType(RichText, skipOffstage: false)))
        if (RegExp(r'^[a-z][a-z0-9]*_[a-z0-9_]+$').hasMatch(w.text.toPlainText().trim())) w.text.toPlainText(),
    ];

bool _next(WidgetTester t, String key) =>
    t.widget<Step662>(find.descendant(of: lKey(key), matching: find.byType(Step662), matchRoot: true)).next;

void main() {
  setUpAll(bSetUpAll);
  setUp(() async {
    await bSetUp('owner');
    resetSupplyCache600();
    clearPublishDraft600();
    GooglePayTab665.walletForTests667 = '';
    lotdResponder = lServe;
  });
  tearDown(() async {
    GooglePayTab665.walletForTests667 = null;
    await bTearDown();
  });

  test('textes : 9 langues, mêmes clés, rien de vide, repères gardés, aucun mot interdit', () {
    expect(maquette676lI18n.keys.toSet(), _langs.toSet());
    final Map<String, String> fr = maquette676lI18n['fr']!;
    final RegExp forbidden = RegExp('séquestre|escrow|wallet|treuhand|depositat', caseSensitive: false);
    for (final String l in _langs) {
      final Map<String, String> m = maquette676lI18n[l]!;
      expect(m.keys.toSet(), fr.keys.toSet(), reason: l);
      m.forEach((String k, String v) {
        expect(v.trim(), isNotEmpty, reason: '$l $k');
        expect(forbidden.hasMatch(v), isFalse, reason: '$l $k');
        Set<String> marks(String s) => RegExp(r'\{[a-z]+\}').allMatches(s).map((m) => m.group(0)!).toSet();
        expect(marks(v), marks(fr[k]!), reason: '$l $k');
      });
    }
  });

  testWidgets('publier : le contour orange suit la prochaine chose à remplir, puis disparaît', (t) async {
    await bPumpPushed(t, const PublishReservationRequestScreen(), _f);
    expect(find.text('4 petites questions'), findsOneWidget);
    expect(_next(t, 'dem661_animal'), isTrue);
    expect(_next(t, 'dem661_service'), isFalse);
    await lTap(t, lKey('dem661_pet_pet1'));
    expect(_next(t, 'dem661_animal'), isFalse);
    expect(_next(t, 'dem661_service'), isTrue);
    await lTap(t, lKey('dates620_service_dog_walking'));
    expect(_next(t, 'dem661_when'), isTrue);
    expect(l676('l676_hero_walk').replaceAll('{pet}', 'Rex'), 'Quand sortir Rex ?');
    expect(find.text('Quand sortir Rex ?', skipOffstage: false), findsOneWidget);
    await lFillWalkDates(t);
    expect(_next(t, 'budget587_section'), isTrue);
    await lTap(t, lKey('pub662_price_15'));
    expect(lCtrl.firstMissingField, isNull);
    for (final String k in <String>['dem661_animal', 'dem661_service', 'dem661_when', 'budget587_section']) {
      expect(_next(t, k), isFalse, reason: k);
    }
    await _close(t);
  });

  testWidgets('publier : la ligne d\'un animal coche et décoche, comme la puce d\'avant', (t) async {
    await bPumpPushed(t, const PublishReservationRequestScreen(), _f);
    await lTap(t, lKey('dem661_pet_pet2'));
    expect(lCtrl.selectedPetIds, <String>['pet2']);
    await lTap(t, lKey('dem661_pet_pet1'));
    expect(lCtrl.selectedPetIds, <String>['pet2', 'pet1']);
    await lTap(t, lKey('dem661_pet_pet2'));
    expect(lCtrl.selectedPetIds, <String>['pet1']);
    expect(t.getSize(lKey('dem661_pet_pet1')).height, greaterThanOrEqualTo(48));
    await _close(t);
  });

  testWidgets('publier : la flèche dans son rond referme la page', (t) async {
    await bPumpPushed(t, const PublishReservationRequestScreen(), _f);
    await t.tap(find.byType(BackButton));
    await bSettle(t, frames: 4);
    expect(find.byType(PublishReservationRequestScreen), findsNothing);
    await _close(t);
  });

  testWidgets('paiement : bandeau, animal, montants du serveur, code annoncé ; rien ne part sans appui', (t) async {
    await bPumpPushed(t, _pay(), _f);
    expect(find.text('PROMENADE AVEC PAUL'), findsOneWidget);
    expect(find.text('1 h pour Rex'), findsOneWidget);
    expect(find.text('Paul Mercier'), findsOneWidget);
    expect(find.text('Ton paiement'), findsOneWidget);
    expect(find.textContaining(RegExp(r'^24,00\s€$'), skipOffstage: false), findsOneWidget);
    expect(find.textContaining(RegExp(r'^6,00\s€$'), skipOffstage: false), findsOneWidget);
    expect(find.textContaining(RegExp(r'^30,00\s€$'), skipOffstage: false), findsOneWidget);
    expect(find.textContaining('donne-le à Paul', skipOffstage: false), findsOneWidget);
    expect(lotdRequests.where((r) => r.path.endsWith('/create-payment-intent')), isEmpty);
    await _close(t);
  });

  for (final Fmt f in const <Fmt>[_f, Fmt('320', w: 320, h: 640), Fmt('360x740', w: 360, h: 740), Fmt('360x800', w: 360, h: 800)]) {
    testWidgets('paiement : le total se lit sans défiler, au-dessus de la barre « Payer » (${f.name})', (t) async {
      await bPumpPushed(t, _pay(), f);
      final Rect total = t.getRect(find.textContaining(RegExp(r'^30,00\s€$')));
      // 12 = marge haute de la barre, au-dessus du bouton.
      expect(total.bottom, lessThanOrEqualTo(t.getRect(find.byKey(const Key('m0812_pay_button'))).top - 12));
      await _close(t);
    });
  }

  testWidgets('paiement : total changé côté serveur → le nouveau montant partout, le même sur le bouton', (t) async {
    lotdResponder = (r) => lServe(r, total: 36);
    await bPumpPushed(t, _pay(), _f);
    expect(find.byKey(const Key('m0812_total_updated')), findsOneWidget);
    expect(find.textContaining(RegExp(r'^36,00\s€$'), skipOffstage: false), findsOneWidget);
    expect(find.textContaining(RegExp(r'^Payer 36,00')), findsOneWidget);
    await _close(t);
  });

  testWidgets('paiement : déjà payée → ni « Payer » ni annonce du code', (t) async {
    lotdResponder = (r) => lServe(r, paymentStatus: 'paid');
    await bPumpPushed(t, _pay(), _f);
    expect(find.byKey(const Key('m0812_already_paid')), findsOneWidget);
    expect(find.byKey(const Key('m0812_pay_button')), findsNothing);
    expect(find.byKey(const Key('l676_code'), skipOffstage: false), findsNothing);
    await _close(t);
  });

  for (final Fmt f in const <Fmt>[_f, Fmt('320', w: 320, h: 568), Fmt('320x15', w: 320, h: 640, text: 1.5)]) {
    testWidgets('paiement : « Confirmer mon e-mail » se montre tout seul, au-dessus de la barre (${f.name})', (t) async {
      await bPumpPushed(t, _pay(), f);
      Get.find<AirwallexPaymentController>(tag: 'airwallex_payment_$lBookingId').emailNeeded.value = true;
      await bSettle(t, frames: 4);
      final Rect cta = t.getRect(find.byKey(const Key('pay654_email_cta')));
      expect(cta.bottom, lessThanOrEqualTo(t.getRect(find.byKey(const Key('m0812_pay_button'))).top), reason: 'visible');
      expect(cta.top, greaterThan(0));
      await _close(t);
    });
  }

  for (final String l in _langs) {
    testWidgets('$l · 320 px · texte ×1,5 : rien ne déborde, aucune clé brute, « Payer » et « Publier » entiers', (t) async {
      final Fmt f = Fmt(l, lang: l, w: 320, h: 640, text: 1.5);
      await bPumpPushed(t, _pay(walk: false), f);
      expect(t.takeException(), isNull);
      expect(_rawKeys(t), isEmpty);
      expect(t.getRect(find.byKey(const Key('m0812_pay_button'))).bottom, lessThanOrEqualTo(640 - kBottom));
      await _close(t);
      await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'), f);
      await lFillSitting(t);
      expect(t.takeException(), isNull);
      expect(_rawKeys(t), isEmpty);
      expect(t.getRect(lKey('dem661_publish')).bottom, lessThanOrEqualTo(640 - kBottom));
      await _close(t);
    });
  }

  testWidgets('résultat : détail 24 + 6 = 30 inchangé, une seule carte', (t) async {
    await bPumpPushed(
        t,
        PaymentResultScreen(isSuccess: true, amount: 30, currency: 'EUR', transactionId: 'int_x', booking: lBooking()),
        const Fmt('haut', w: 375, h: 1300));
    expect(find.byKey(const Key('st0912_paid_recap')), findsOneWidget);
    expect(find.textContaining(RegExp(r'^24,00\s€$')), findsOneWidget);
    expect(find.textContaining(RegExp(r'^6,00\s€$')), findsOneWidget);
    expect(find.textContaining(RegExp(r'^30,00\s€$')), findsNWidgets(3), reason: 'en tête, montant payé, total payé');
    await _close(t);
  });
}
