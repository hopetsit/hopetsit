// 09/12 (lot F, cahier « Opetit » §3) — Réservations, 3 rôles : bouton
// LIBELLÉ en haut à droite (« Mon portefeuille » / « Mon wallet ») et, en bas,
// deux boutons fixes (portefeuille/wallet + « Mes factures »), côte à côte à
// taille normale, empilés sur petit écran en grand texte. Aucun carrousel,
// glissement horizontal ni tiroir. Chaque bouton ouvre l'écran d'argent
// existant du rôle (lecture seule, sans réseau : faux serveur du harnais).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/views/booking/widgets/hub_money0912.dart';
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/views/payment/payments_receipts_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';

import 'lotd_harness.dart';

class _Case {
  const _Case(this.role, this.screen, this.walletLabel, this.walletTarget);
  final String role;
  final Widget screen;
  final String walletLabel;
  final Type walletTarget;
}

const List<_Case> _cases = <_Case>[
  // 661 (ZOE) — le libellé est devenu « Mon wallet » pour les 3 rôles.
  _Case('owner', OwnerBookingsScreen(), 'Mon wallet', PaymentsReceiptsScreen),
  _Case('sitter', SitterBookingsScreen(), 'Mon wallet', WalletScreen), // 662 : « Mon wallet »
  _Case('walker', WalkerBookingsScreen(), 'Mon wallet', WalletScreen),
];

const _header = ValueKey<String>('m0912_header_wallet');
const _wallet = ValueKey<String>('m0912_footer_wallet');
const _invoices = ValueKey<String>('m0912_footer_invoices');

void main() {
  setUpAll(() => initializeDateFormatting('fr_FR'));

  test('côte à côte seulement si la place le permet à la taille de texte choisie', () {
    expect(hubMoneySideBySide0912(353, 1.0), isTrue); // iPhone 393 pt
    expect(hubMoneySideBySide0912(280, 1.0), isFalse); // 320 pt
    expect(hubMoneySideBySide0912(353, 1.3), isFalse); // grand texte
    expect(hubMoneySideBySide0912(600, 1.8), isTrue); // tablette
  });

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

      Future<void> reachFooter(WidgetTester tester) async {
        await tester.scrollUntilVisible(find.byKey(_invoices), 200,
            scrollable: find.byType(Scrollable).first);
        await lotdSettle(tester);
      }

      testWidgets('393 pt : bouton libellé en haut, 2 boutons côte à côte en bas', (tester) async {
        await open(tester);
        expect(tester.takeException(), isNull);
        expect(find.byKey(_header), findsOneWidget);
        expect(find.descendant(of: find.byKey(_header), matching: find.text(c.walletLabel)), findsOneWidget);
        await reachFooter(tester);
        expect(find.byKey(_wallet), findsOneWidget);
        expect(find.text('Mes factures'), findsOneWidget);
        expect(find.byKey(const ValueKey<String>('m0912_money_row')), findsOneWidget);
        // Même ligne : mêmes ordonnées, l'un à gauche de l'autre.
        final a = tester.getRect(find.byKey(_wallet));
        final b = tester.getRect(find.byKey(_invoices));
        expect((a.top - b.top).abs(), lessThan(1));
        expect(a.right, lessThanOrEqualTo(b.left));
        // Aucun glissement horizontal possible dans l'écran.
        for (final s in tester.widgetList<Scrollable>(find.byType(Scrollable))) {
          expect(s.axisDirection == AxisDirection.left || s.axisDirection == AxisDirection.right, isFalse);
        }
        expect(tester.takeException(), isNull);
      });

      testWidgets('320 × 640 + texte ×2 : boutons empilés, visibles, sans débordement', (tester) async {
        await open(tester, w: 320, h: 640, scale: 2.0);
        expect(tester.takeException(), isNull);
        expect(find.byKey(_header), findsOneWidget);
        final head = tester.getRect(find.byKey(_header));
        expect(head.right, lessThanOrEqualTo(320));
        await reachFooter(tester);
        expect(find.byKey(const ValueKey<String>('m0912_money_column')), findsOneWidget);
        final a = tester.getRect(find.byKey(_wallet));
        final b = tester.getRect(find.byKey(_invoices));
        expect(a.bottom, lessThanOrEqualTo(b.top), reason: 'empilés');
        expect(a.left, greaterThanOrEqualTo(0));
        expect(b.right, lessThanOrEqualTo(320));
        expect(tester.takeException(), isNull);
      });

      testWidgets('en haut → écran d’argent du rôle ; « Mes factures » → factures', (tester) async {
        await open(tester);
        await tester.tap(find.byKey(_header));
        await lotdSettle(tester, frames: 6);
        expect(find.byType(c.walletTarget), findsOneWidget);
        Navigator.of(tester.element(find.byType(c.walletTarget))).pop();
        await lotdSettle(tester, frames: 4);
        await reachFooter(tester);
        await tester.tap(find.byKey(_invoices));
        await lotdSettle(tester, frames: 6);
        expect(find.byType(InvoicesScreen), findsOneWidget);
        Navigator.of(tester.element(find.byType(InvoicesScreen))).pop();
        await lotdSettle(tester, frames: 4);
        await tester.tap(find.byKey(_wallet));
        await lotdSettle(tester, frames: 6);
        expect(find.byType(c.walletTarget), findsOneWidget);
        await tester.pumpWidget(const SizedBox.shrink());
        await tester.pump(const Duration(seconds: 7));
      });
    });
  }
}
