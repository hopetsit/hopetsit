// 676 (lot L, PAM, 01/01/2027) — images des écrans « Publier une demande » et
// « Paiement » à côté des maquettes de Daniel (point 35).
//   MEET667=<dossier> flutter test test/maquette676l_captures_test.dart
// Sans la variable : rien n'est écrit, mais chaque écran est construit et
// contrôlé (aucune erreur, aucune clé brute, aucun aplat gris mesuré).
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/airwallex_payment_controller.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';

import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'meet667_bench.dart';

const List<Fmt> _fmts = <Fmt>[
  Fmt('375_clair', w: 375, h: 812),
  Fmt('375_sombre', w: 375, h: 812, dark: true),
  Fmt('320_clair', w: 320, h: 640),
  Fmt('320_sombre', w: 320, h: 640, dark: true),
  Fmt('320_texte150', w: 320, h: 640, text: 1.5),
  Fmt('375_de', w: 375, h: 812, lang: 'de'),
  Fmt('320_pl', w: 320, h: 640, lang: 'pl'),
];

class _Muet extends OwnerRepository {
  _Muet(super.api);
  @override
  Future<List<Map<String, dynamic>>> getOwnerPaymentMethods() => Completer<List<Map<String, dynamic>>>().future;
}

/// La même page en entier : fenêtre haute.
Fmt _tall(Fmt f, double h) => Fmt(f.name, lang: f.lang, w: f.w, h: h * f.text, dark: f.dark, text: f.text);

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 7));
}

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

  for (final Fmt f in _fmts) {
    group(f.name, () {
      testWidgets('publier, à l\'ouverture', (t) async {
        await bPumpPushed(t, const PublishReservationRequestScreen(), f);
        await bShot(t, 'publier_1_ouverture_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('publier, promenade, il reste le prix (la maquette)', (t) async {
        await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'dog_walking'), _tall(f, 1950));
        await lFillWalk(t);
        await lTop(t);
        await bShot(t, 'publier_2_promenade_entier_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('publier, garde, prêt', (t) async {
        await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'), _tall(f, 1950));
        await lFillSitting(t);
        expect(Get.find<PublishReservationRequestController>().firstMissingField, isNull);
        await lTop(t);
        await bShot(t, 'publier_3_garde_prete_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('publier, promenade, à l\'écran', (t) async {
        await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'dog_walking'), f);
        await lFillWalk(t);
        await bShot(t, 'publier_4_promenade_ecran_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('paiement, récapitulatif', (t) async {
        await bPumpPushed(
            t, AirwallexPaymentScreen(booking: lBooking(), totalAmount: 30, currency: 'EUR', providerType: 'walker'), f);
        await bShot(t, 'paiement_1_recap_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('paiement, récapitulatif entier, garde, budget indiqué', (t) async {
        lotdResponder = (r) => lServe(r, budget: 25);
        GooglePayTab665.walletForTests667 = 'google';
        await bPumpPushed(
            t,
            AirwallexPaymentScreen(
                booking: lBooking(service: 'pet_sitting'), totalAmount: 30, currency: 'EUR', providerType: 'sitter'),
            _tall(f, 1300));
        await bShot(t, 'paiement_2_garde_entier_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('paiement, ouverture de la page carte', (t) async {
        await bPumpPushed(t,
            AirwallexPaymentScreen(booking: lBooking(), totalAmount: 30, currency: 'EUR', providerType: 'walker'), f);
        Get.find<AirwallexPaymentController>(tag: 'airwallex_payment_$lBookingId').isProcessing.value = true;
        await bSettle(t, frames: 3);
        await bShot(t, 'paiement_3_ouverture_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('paiement, lancement direct', (t) async {
        // Les cartes ne répondent jamais : l'écran reste sur « Connexion… », rien n'est lancé.
        Get.replace<OwnerRepository>(_Muet(Get.find<ApiClient>()));
        await bPump(
            t,
            AirwallexPaymentScreen(
                booking: lBooking(), totalAmount: 30, currency: 'EUR', providerType: 'walker', autoPayTotal661: 30),
            f,
            frames: 1);
        expect(find.byKey(const Key('pay661_auto')), findsOneWidget);
        await bShot(t, 'paiement_5_direct_${f.name}', f: f);
        await bSettle(t, frames: 10);
        await _close(t);
      });

      testWidgets('paiement, e-mail à confirmer', (t) async {
        await bPumpPushed(t,
            AirwallexPaymentScreen(booking: lBooking(), totalAmount: 30, currency: 'EUR', providerType: 'walker'),
            f);
        Get.find<AirwallexPaymentController>(tag: 'airwallex_payment_$lBookingId').emailNeeded.value = true;
        await bSettle(t, frames: 3);
        await bShot(t, 'paiement_4_email_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('résultat : payé', (t) async {
        await bPumpPushed(
            t,
            PaymentResultScreen(
                isSuccess: true, amount: 30, currency: 'EUR', transactionId: 'int_hkdm8f2x', booking: lBooking()),
            _tall(f, 1250));
        await bShot(t, 'resultat_1_paye_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('résultat : on vérifie', (t) async {
        await bPumpPushed(
            t,
            Builder(
                builder: (_) => PaymentResultScreen(
                    isSuccess: false, pending654: true, checking667: true, onRecheck654: () async => false,
                    message: 'pay667_check_body'.tr, booking: lBooking())),
            f);
        await bShot(t, 'resultat_2_verification_${f.name}', f: f);
        await _close(t);
      });

      testWidgets('résultat : refusé', (t) async {
        await bPumpPushed(t, PaymentResultScreen(isSuccess: false, booking: lBooking()), f);
        await bShot(t, 'resultat_3_refuse_${f.name}', f: f);
        await _close(t);
      });
    });
  }
}
