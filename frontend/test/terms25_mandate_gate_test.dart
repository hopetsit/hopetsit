// CGU 2.5 (18/12/2026) — un prestataire qui a accepté le mandat en 2.4 ne doit
// rien revoir : pas de case, rappel avec SON numéro (v2.4), retrait actif,
// alors que la version courante annoncée par le serveur est 2.5.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/data/static/terms_of_service.dart';
import 'package:hopetsit/views/wallet/billing_mandate_consent.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'lotd_harness.dart';

void main() {
  setUp(() async {
    await lotdSetUp(role: 'sitter');
    await initializeDateFormatting('fr');
  });

  test('version courante des CGU = 2.5', () => expect(termsVersion, '2.5'));

  testWidgets('mandat accepté en 2.4, courant 2.5 : aucune case, retrait actif', (tester) async {
    lotdPhone(tester);
    final calls = <bool>[];
    await tester.pumpWidget(lotdApp(Scaffold(
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: BillingMandateWithdrawGate(
          acceptedAt: DateTime(2026, 11, 2, 10),
          acceptedVersion: '2.4',
          currentVersion: termsVersion,
          accent: const Color(0xFF2563EB),
          buttonLabel: 'Confirmer le retrait',
          onConfirm: ({required bool mandateJustChecked}) async => calls.add(mandateJustChecked),
        ),
      ),
    )));
    await lotdSettle(tester);
    expect(find.byKey(const Key('billing_mandate_checkbox')), findsNothing);
    expect(find.byKey(const Key('billing_mandate_reminder')), findsOneWidget);
    expect(find.textContaining('v2.4'), findsOneWidget);
    expect(find.textContaining('v2.5'), findsNothing);
    final paw = tester.widget<PawButton>(find.byType(PawButton));
    expect(paw.enabled, isTrue);
    await tester.tap(find.text('Confirmer le retrait'));
    await lotdSettle(tester);
    expect(calls, [false]);
    expect(tester.takeException(), isNull);
  });
}
