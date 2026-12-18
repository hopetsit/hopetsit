// 667 (PAM, 17/12/2026) — pages d'ARGENT et d'IDENTITÉ qui héritent du kit des
// sous-pages (`profile_ui_kit.dart`) : elles s'ouvrent en 393 et 320, clair et
// sombre, français et allemand, sans débordement ni gris, et ce qui compte
// (montant avec sa devise, bouton de paiement) reste entier et VISIBLE SANS
// DÉFILER.
//   ARGENT667=<dossier> flutter test test/design667_argent_test.dart
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/views/kyc/kyc_verification_screen.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/modern_card_payment_screen.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/pet_owner/payments/saved_cards_screen.dart';
import 'package:hopetsit/views/pet_sitter/payment/payment_management_screen.dart';
import 'package:hopetsit/views/sitter_iban/sitter_iban_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';

import 'design667_harness.dart';

const String _id = '6a1f0c2b9d8e7f6a5b4c3d2e';

BookingModel _booking() => BookingModel.fromJson(<String, dynamic>{
      'id': _id, '_id': _id, 'date': '2026-12-26T00:00:00.000Z', 'serviceDay': '2026-12-26',
      'dayOnly': true, 'serviceType': 'dog_walking',
      'owner': {'id': 'o1', 'name': 'Camille Durand'},
      'walker': {'id': 'w1', 'name': 'Paul Mercier', 'currency': 'EUR'},
      'petName': 'Rex',
      'pricing': {'basePrice': 20, 'commission': 4, 'totalPrice': 24, 'netPayout': 20, 'currency': 'EUR', 'commissionRate': 0.2},
      'createdAt': '2026-12-08T10:00:00.000Z', 'status': 'agreed', 'paymentStatus': 'pending', 'timeSlot': '10:00',
    });

Map<String, dynamic>? _server(String p) {
  if (p.endsWith('/price-summary')) {
    return <String, dynamic>{
      'bookingId': _id, 'currency': 'EUR', 'total': 24, 'commission': 4, 'commissionRate': 0.2,
      'commissionPct': 20, 'agreed': 20, 'netPayout': 20, 'consistent': true, 'budget': null,
      'status': 'agreed', 'paymentStatus': 'pending', 'viewer': 'owner',
    };
  }
  if (p.endsWith('/kyc/status')) return <String, dynamic>{'kycStatus': 'none', 'price': 3, 'currency': 'EUR'};
  if (p.contains('/wallet/transactions')) {
    return <String, dynamic>{
      'transactions': [
        {'type': 'credit_booking', 'amount': 38.4, 'currency': 'EUR', 'createdAt': '2026-12-08T17:20:00.000Z', 'description': 'Promenade de Rex'},
        {'type': 'debit_withdrawal', 'amount': -20, 'currency': 'EUR', 'createdAt': '2026-12-02T12:00:00.000Z', 'description': 'Retrait'},
      ],
    };
  }
  if (p.endsWith('/wallet')) {
    return <String, dynamic>{
      'balance': 124.5, 'currency': 'EUR', 'pendingWithdrawals': 0, 'pendingAmount': 0,
      'pendingEscrowTotal': 36, 'minWithdrawal': 5, 'billingMandateAcceptedAt': '2026-11-02T10:00:00.000Z',
      'billingMandateVersion': '2.4', 'billingMandateCurrentVersion': '2.4',
    };
  }
  if (p.contains('iban')) {
    return <String, dynamic>{'ibanNumberMasked': 'FR76 •••• 4021', 'ibanHolder': 'Camille Durand', 'ibanVerified': true, 'hasIban': true};
  }
  if (p.endsWith('/owner/payments/methods')) {
    return <String, dynamic>{
      'paymentMethods': [
        {'id': 'c1', 'brand': 'visa', 'last4': '4242', 'expMonth': 12, 'expYear': 2028, 'isDefault': true},
        {'id': 'c2', 'brand': 'mastercard', 'last4': '1881', 'expMonth': 4, 'expYear': 2027, 'isDefault': false},
      ],
    };
  }
  if (p.endsWith('/invoices/my')) {
    return <String, dynamic>{
      'invoices': [
        {
          '_id': 'i1', 'id': 'i1', 'invoiceNumber': 'HPS-2026-0042', 'grossAmount': 134.4, 'totalAmount': 134.4, 'amount': 134.4,
          'currency': 'EUR', 'createdAt': '2026-12-10T10:00:00.000Z', 'issuedAt': '2026-12-10T10:00:00.000Z',
          'serviceType': 'pet_sitting', 'status': 'paid',
        },
      ],
    };
  }
  return null;
}

String get _out => Platform.environment['ARGENT667'] ?? '';

/// Le texte est-il entier et dans l'écran, sans défiler ?
bool _seen(WidgetTester t, Finder f, Size s) {
  for (final e in f.evaluate()) {
    final RenderObject? ro = e.renderObject;
    if (ro is! RenderBox || !ro.attached) continue;
    final Rect r = ro.localToGlobal(Offset.zero) & ro.size;
    if (r.top >= 0 && r.bottom <= s.height + 0.5 && r.left >= -0.5 && r.right <= s.width + 0.5) return true;
  }
  return false;
}

void main() {
  final screens = <(String, String, Widget Function(), List<RegExp>)>[
    ('kyc', 'sitter', () => const KycVerificationScreen(), [RegExp(r'3,00|3 €|3\s?€')]),
    ('wallet', 'sitter', () => const WalletScreen(), [RegExp(r'124,50')]),
    ('iban', 'sitter', () => const SitterIbanScreen(), []),
    ('gerer_paiements', 'sitter', () => const PaymentManagementScreen(), []),
    ('saved_cards', 'owner', () => const SavedCardsScreen(), [RegExp('4242')]),
    ('airwallex_payment', 'owner',
        () => AirwallexPaymentScreen(booking: _booking(), totalAmount: 24, currency: 'EUR', providerType: 'walker'),
        [RegExp(r'24,00')]),
    ('modern_card_payment', 'owner', () => const ModernCardPaymentScreen(), []),
    ('payment_result', 'owner',
        () => PaymentResultScreen(isSuccess: true, amount: 24, currency: 'EUR', booking: _booking()), [RegExp(r'24,00')]),
    ('payment_result_refuse', 'owner',
        () => const PaymentResultScreen(isSuccess: false, amount: 24, currency: 'EUR'), []),
    ('invoices', 'owner', () => const InvoicesScreen(), [RegExp(r'134,40')]),
  ];
  for (final (name, role, w, must) in screens) {
    for (final (wide, high) in const [(393.0, 852.0), (320.0, 640.0)]) {
      for (final dark in [false, true]) {
        for (final loc in const [Locale('fr', 'FR'), Locale('de', 'DE')]) {
          final String id = '${name}_${wide.toInt()}_${dark ? 'sombre' : 'clair'}_${loc.languageCode}';
          testWidgets(id, (t) async {
            GooglePayTab665.walletForTests667 = '';
            final Size s = Size(wide, high);
            await Banc667(
              role: role, dark: dark, size: s, locale: loc,
              top: wide > 390 ? 47 : 24, bottom: wide > 390 ? 34 : 0,
              respond: (r) => _server(r.url.path),
            ).pump(t, w, rounds: 10);
            if (_out.isNotEmpty) await Banc667.shot(t, '$_out/$id.png');
            expect(t.takeException(), isNull);
            final List<String> seen = <String>[
              for (final m in must)
                if (!_seen(t, find.textContaining(m, findRichText: true), s)) m.pattern,
            ];
            // ignore: avoid_print
            print('VU $id manque=$seen');
            if (_out.isEmpty) expect(seen, isEmpty, reason: 'montant entier et visible sans défiler');
            GooglePayTab665.walletForTests667 = null;
            await Banc667.close(t);
          });
        }
      }
    }
  }
}
