// 664 (Daniel, 13/12 — cahier §4) — Réservations, 3 rôles : UN seul accès à
// l'argent, « Paiements et factures », en haut à droite et visible depuis les
// trois vues ; il ouvre une feuille à deux lignes (wallet / reçus + factures).
// Plus aucun raccourci répété sous les listes. Chaque ligne ouvre l'écran
// d'argent existant du rôle (lecture seule, sans réseau : faux serveur du
// harnais).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/views/payment/payments_receipts_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';

import 'lotd_harness.dart';

class _Case {
  const _Case(this.role, this.screen, this.walletTarget, this.walletSub);
  final String role;
  final Widget screen;
  final Type walletTarget;
  final String walletSub;
}

const List<_Case> _cases = <_Case>[
  _Case('owner', OwnerBookingsScreen(), PaymentsReceiptsScreen, 'Tes paiements, remboursements et reçus'),
  _Case('sitter', SitterBookingsScreen(), WalletScreen, 'Tes gains, tes retraits et ton compte bancaire'),
  _Case('walker', WalkerBookingsScreen(), WalletScreen, 'Tes gains, tes retraits et ton compte bancaire'),
];

const _header = ValueKey<String>('m0912_header_money');
const _sheet = ValueKey<String>('resa664_money_sheet');
const _wallet = ValueKey<String>('resa664_money_wallet');
const _invoices = ValueKey<String>('resa664_money_invoices');

void main() {
  setUpAll(() => initializeDateFormatting('fr_FR'));

  for (final c in _cases) {
    group('Réservations — ${c.role}', () {
      setUp(() async {
        await lotdSetUp(role: c.role);
        lotdResponder = (req) => req.url.path.endsWith('/bookings/my')
            ? <String, dynamic>{'bookings': <Map<String, dynamic>>[]}
            : <String, dynamic>{};
      });

      Future<void> open(WidgetTester tester, {double w = 393, double h = 852, double scale = 1}) async {
        lotdPhone(tester, width: w, height: h);
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await tester.pumpWidget(lotdApp(c.screen));
        await lotdSettle(tester, frames: 8);
      }

      testWidgets('393 pt : un seul accès libellé, dans les trois vues, rien sous les listes', (tester) async {
        await open(tester);
        expect(tester.takeException(), isNull);
        for (final v in <String>['meetings', 'requests', 'history']) {
          await tester.tap(find.byKey(ValueKey<String>('booking_tab_$v')));
          await lotdSettle(tester);
          // 671 — une ou deux lignes choisies par l'en-tête.
          expect(find.descendant(of: find.byKey(_header), matching: find.byWidgetPredicate((w) => w is Text && (w.data ?? '').replaceAll('\n', ' ') == 'Paiements et factures')),
              findsOneWidget, reason: v);
          expect(find.text('Mon wallet'), findsNothing, reason: v);
          expect(find.text('Mes factures'), findsNothing, reason: v);
        }
        // Aucun glissement horizontal possible dans l'écran.
        for (final s in tester.widgetList<Scrollable>(find.byType(Scrollable))) {
          expect(s.axisDirection == AxisDirection.left || s.axisDirection == AxisDirection.right, isFalse);
        }
        expect(tester.takeException(), isNull);
      });

      testWidgets('320 × 640 + texte ×2 : accès entier, feuille sans débordement', (tester) async {
        await open(tester, w: 320, h: 640, scale: 2.0);
        expect(tester.takeException(), isNull);
        final head = tester.getRect(find.byKey(_header));
        expect(head.right, lessThanOrEqualTo(320));
        expect(head.height, greaterThanOrEqualTo(44));
        await tester.tap(find.byKey(_header));
        await lotdSettle(tester, frames: 6);
        final sheet = tester.getRect(find.byKey(_sheet));
        expect(sheet.top, greaterThan(0));
        expect(sheet.bottom, lessThanOrEqualTo(640.5));
        final a = tester.getRect(find.byKey(_wallet));
        final b = tester.getRect(find.byKey(_invoices));
        expect(a.bottom, lessThanOrEqualTo(b.top), reason: 'empilés');
        expect(a.left, greaterThanOrEqualTo(0));
        expect(b.right, lessThanOrEqualTo(320));
        expect(tester.takeException(), isNull);
      });

      testWidgets('la feuille ouvre l’écran d’argent du rôle, puis les factures', (tester) async {
        await open(tester);
        await tester.tap(find.byKey(_header));
        await lotdSettle(tester, frames: 6);
        expect(find.text(c.walletSub), findsOneWidget);
        await tester.tap(find.byKey(_wallet));
        await lotdSettle(tester, frames: 6);
        expect(find.byType(c.walletTarget), findsOneWidget);
        expect(find.byKey(_sheet), findsNothing);
        Navigator.of(tester.element(find.byType(c.walletTarget))).pop();
        await lotdSettle(tester, frames: 4);
        await tester.tap(find.byKey(_header));
        await lotdSettle(tester, frames: 6);
        await tester.tap(find.byKey(_invoices));
        await lotdSettle(tester, frames: 6);
        expect(find.byType(InvoicesScreen), findsOneWidget);
        await tester.pumpWidget(const SizedBox.shrink());
        await tester.pump(const Duration(seconds: 7));
      });
    });
  }
}
