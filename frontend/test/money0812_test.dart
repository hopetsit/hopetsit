// 08/12 (lot B, FLO) — logique « argent » de l'app : récapitulatif avant
// paiement, changement de total, statuts propriétaire / prestataire, retraits,
// IBAN, tri des listes, et complétude des 9 langues du paquet money0812.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/money0812_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/views/payment/payments_receipts_screen.dart';
import 'package:hopetsit/views/wallet/my_earnings_screen.dart';

Map<String, dynamic> _booking(String id, Map<String, dynamic> extra) => {
      'id': id,
      '_id': id,
      'date': '2026-12-10T09:00:00.000Z',
      'timeSlot': '09:00',
      'serviceType': 'dog_walking',
      'owner': {'id': 'o1', 'name': 'Daniel A'},
      'sitter': {'id': 's1', 'name': 'Marc B'},
      'pricing': {'basePrice': 15, 'commission': 3, 'totalPrice': 18, 'netPayout': 15, 'currency': 'EUR'},
      'createdAt': '2026-12-08T10:00:00.000Z',
      ...extra,
    };

void main() {
  group('récapitulatif (essai du 08/12 : budget 5 €, payé 18 €)', () {
    test('serveur : 15 € convenus + 3 € de frais (20 %) = 18 €, budget 5 € → écart +10 €', () {
      final r = PriceRecap0812.fromSummary({
        'total': 18,
        'commission': 3,
        'agreed': 15,
        'commissionPct': 20,
        'currency': 'eur',
        'budget': 5,
        'budgetCurrency': 'EUR',
        'budgetGap': 10,
      });
      expect(r, isNotNull);
      expect(r!.agreed, 15);
      expect(r.fee, 3);
      expect(r.total, 18);
      expect(r.pct, 20);
      expect(r.currency, 'EUR');
      expect(r.budget, 5);
      expect(r.budgetGap, 10);
    });
    test('serveur incohérent (convenu + frais ≠ total) → rien affiché', () {
      expect(PriceRecap0812.fromSummary({'total': 18, 'commission': 3, 'agreed': 14}), isNull);
      expect(PriceRecap0812.fromSummary({'total': 18}), isNull);
      expect(PriceRecap0812.fromSummary(null), isNull);
    });
    test('repli sur la réservation : 18 € total, 3 € de frais → 15 € convenus, 20 %', () {
      final p = BookingPricing.fromJson({'basePrice': 15, 'commission': 3, 'totalPrice': 18, 'currency': 'EUR'});
      final r = PriceRecap0812.fromPricing(p, 18, 'EUR');
      expect(r, isNotNull);
      expect(r!.agreed, 15);
      expect(r.pct, 20);
      expect(r.budget, isNull);
    });
    test('repli : prix enregistré incompatible avec le total → rien affiché', () {
      final p = BookingPricing.fromJson({'basePrice': 15, 'commission': 3, 'totalPrice': 18});
      expect(PriceRecap0812.fromPricing(p, 20, 'EUR'), isNull);
      expect(PriceRecap0812.fromPricing(null, 18, 'EUR'), isNull);
    });
    test('taux Top 15 % : 20 € + 3 € = 23 €', () {
      final r = PriceRecap0812.fromSummary({'total': 23, 'commission': 3, 'agreed': 20, 'commissionPct': 15});
      expect(r!.pct, 15);
    });
  });

  group('changement de total à la création du paiement', () {
    test('même montant (1800 centimes pour 18 €) → aucune question', () {
      expect(
        IntentTotalChange0812.detect({'amount': 1800, 'currency': 'eur'}, shownTotal: 18, shownCurrency: 'EUR'),
        isNull,
      );
    });
    test('montant différent → nouveau total à faire accepter', () {
      final c = IntentTotalChange0812.detect({'amount': 2400, 'currency': 'EUR'}, shownTotal: 18, shownCurrency: 'EUR');
      expect(c, isNotNull);
      expect(c!.previous, 18);
      expect(c.next, 24);
      expect(c.loyaltyDiscount, isNull);
    });
    test('crédit fidélité appliqué → total plus bas + montant de la remise', () {
      final c = IntentTotalChange0812.detect({
        'amount': 1500,
        'currency': 'EUR',
        'loyaltyDiscountApplied': {'amount': 3, 'creditId': 'x'},
      }, shownTotal: 18, shownCurrency: 'EUR');
      expect(c!.next, 15);
      expect(c.loyaltyDiscount, 3);
    });
    test('autre devise, même chiffre → question quand même', () {
      final c = IntentTotalChange0812.detect({'amount': 1800, 'currency': 'USD'}, shownTotal: 18, shownCurrency: 'EUR');
      expect(c, isNotNull);
      expect(c!.currency, 'USD');
    });
    test('réponse sans montant → pas de conclusion', () {
      expect(IntentTotalChange0812.detect({'clientSecret': 'x'}, shownTotal: 18, shownCurrency: 'EUR'), isNull);
      expect(intentTotal0812(null), isNull);
    });
  });

  group('statut du débit (propriétaire)', () {
    test('cas', () {
      expect(ownerChargeOf0812({'status': 'agreed', 'paymentStatus': 'pending'}), OwnerCharge0812.toPay);
      expect(ownerChargeOf0812({'status': 'paid', 'paymentStatus': 'paid'}), OwnerCharge0812.paid);
      expect(ownerChargeOf0812({'status': 'completed'}), OwnerCharge0812.paid);
      expect(ownerChargeOf0812({'status': 'payment_failed', 'paymentStatus': 'failed'}), OwnerCharge0812.failed);
      expect(ownerChargeOf0812({'status': 'cancelled', 'paymentStatus': 'refunded'}), OwnerCharge0812.refunded);
      expect(ownerChargeOf0812({'status': 'cancelled', 'paymentStatus': 'refund'}), OwnerCharge0812.refundProcessing);
      expect(ownerChargeOf0812({'status': 'pending'}), isNull);
      expect(ownerChargeOf0812({'status': 'cancelled', 'paymentStatus': 'cancelled'}), isNull);
      expect(ownerChargeOf0812({'status': 'rejected'}), isNull);
    });
  });

  group('statut du gain (prestataire)', () {
    test('cas', () {
      expect(earningOf0812({'status': 'agreed'}), Earning0812.estimated);
      expect(earningOf0812({'status': 'paid', 'paymentStatus': 'paid', 'payoutStatus': 'pending'}), Earning0812.awaitingEnd);
      expect(earningOf0812({'status': 'paid', 'paymentStatus': 'paid', 'payoutStatus': 'scheduled'}), Earning0812.awaitingEnd);
      expect(earningOf0812({'status': 'paid', 'paymentStatus': 'paid', 'payoutStatus': 'processing'}), Earning0812.inProgress);
      expect(earningOf0812({'status': 'completed', 'paymentStatus': 'paid', 'payoutStatus': 'completed'}), Earning0812.credited);
      expect(earningOf0812({'status': 'completed', 'paymentStatus': 'paid', 'payoutStatus': 'held'}), Earning0812.actionIban);
      expect(earningOf0812({'status': 'completed', 'paymentStatus': 'paid', 'payoutStatus': 'failed'}), Earning0812.issue);
      expect(earningOf0812({'status': 'cancelled', 'paymentStatus': 'refunded'}), Earning0812.cancelled);
      expect(earningOf0812({'status': 'cancelled', 'paymentStatus': 'pending'}), isNull);
      expect(earningOf0812({'status': 'pending'}), isNull);
    });
    test('date du versement : payoutCompletedAt puis payoutAt', () {
      expect(creditedAt0812({'payoutCompletedAt': '2026-12-11T10:00:00Z'})!.toUtc().day, 11);
      expect(creditedAt0812({'payoutAt': '2026-12-12T10:00:00Z'})!.toUtc().day, 12);
      expect(creditedAt0812({}), isNull);
    });
  });

  group('retraits et IBAN', () {
    test('retraits', () {
      expect(withdrawalOf0812({'type': 'credit_booking', 'status': 'completed'}), isNull);
      expect(withdrawalOf0812({'type': 'debit_withdrawal', 'status': 'pending'}), Withdrawal0812.inProgress);
      expect(withdrawalOf0812({'type': 'debit_withdrawal', 'status': 'processing'}), Withdrawal0812.inProgress);
      expect(withdrawalOf0812({'type': 'debit_withdrawal', 'status': 'completed'}), Withdrawal0812.done);
      expect(withdrawalOf0812({'type': 'debit_withdrawal', 'status': 'failed'}), Withdrawal0812.failed);
      expect(withdrawalNeedsIban0812({'type': 'debit_withdrawal', 'status': 'failed', 'issue': 'iban_missing'}), isTrue);
      expect(withdrawalNeedsIban0812({'type': 'debit_withdrawal', 'status': 'failed', 'issue': 'bank_rejected'}), isFalse);
    });
    test('IBAN', () {
      expect(ibanStateOf0812({'ibanNumberMasked': ''}), Iban0812.missing);
      expect(ibanStateOf0812({'ibanNumberMasked': 'FR76 •••• 1234', 'ibanVerified': false}), Iban0812.checking);
      expect(ibanStateOf0812({'ibanNumberMasked': 'FR76 •••• 1234', 'ibanVerified': true}), Iban0812.ok);
      expect(ibanStateOf0812(null), isNull);
    });
  });

  group('listes', () {
    test('« Paiements et reçus » : à payer / échoué d\'abord, demandes en attente exclues', () {
      final rows = ownerPaymentRows0812([
        _booking('a', {'status': 'paid', 'paymentStatus': 'paid', 'paidAt': '2026-12-09T10:00:00Z'}),
        _booking('b', {'status': 'agreed', 'paymentStatus': 'pending'}),
        _booking('c', {'status': 'pending'}),
        _booking('d', {'status': 'payment_failed', 'paymentStatus': 'failed'}),
      ]);
      expect(rows.map((r) => r.booking.id).toList()..sort(), ['a', 'b', 'd']);
      expect(rows.last.booking.id, 'a');
      expect({rows[0].charge, rows[1].charge}, {OwnerCharge0812.toPay, OwnerCharge0812.failed});
    });
    test('« Mes gains » : action requise d\'abord, gain net = prix du prestataire (15 € sur 18 €)', () {
      final rows = earningRows0812([
        _booking('x', {'status': 'completed', 'paymentStatus': 'paid', 'payoutStatus': 'completed', 'paidAt': '2026-12-10T10:00:00Z'}),
        _booking('y', {'status': 'completed', 'paymentStatus': 'paid', 'payoutStatus': 'held', 'paidAt': '2026-12-01T10:00:00Z'}),
        _booking('z', {'status': 'pending'}),
      ]);
      expect(rows.length, 2);
      expect(rows.first.booking.id, 'y');
      expect(rows.first.status, Earning0812.actionIban);
      expect(rows.last.net, 15);
    });
  });

  group('traductions money0812', () {
    const langs = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
    test('9 langues, mêmes clés, mêmes {placeholders}, aucune valeur vide', () {
      final ref = money0812I18n['fr']!;
      final ph = RegExp(r'\{\w+\}');
      for (final l in langs) {
        final m = money0812I18n[l];
        expect(m, isNotNull, reason: l);
        expect(m!.keys.toSet(), ref.keys.toSet(), reason: l);
        for (final k in ref.keys) {
          expect(m[k]!.trim(), isNotEmpty, reason: '$l $k');
          expect(ph.allMatches(m[k]!).map((x) => x[0]).toSet(), ph.allMatches(ref[k]!).map((x) => x[0]).toSet(),
              reason: '$l $k');
        }
      }
    });
    test('paquet branché dans v565Packs', () {
      expect(v565Packs.any((p) => identical(p, money0812I18n)), isTrue);
      expect(v565For('fr')['m0812_pay_cta'], 'Payer {amount}');
    });
    test('toute clé m0812_ utilisée avec .tr dans le code existe', () {
      final files = [
        'lib/views/payment/airwallex_payment_screen.dart',
        'lib/views/payment/payments_receipts_screen.dart',
        'lib/views/payment/money_open0812.dart',
        'lib/views/payment/widgets/price_recap0812.dart',
        'lib/views/payment/widgets/money_ui0812.dart',
        'lib/views/wallet/my_earnings_screen.dart',
      ];
      final re = RegExp(r"'(m0812_[a-z0-9_]+)'\s*\.tr");
      final used = <String>{};
      for (final f in files) {
        used.addAll(re.allMatches(File(f).readAsStringSync()).map((m) => m[1]!));
      }
      expect(used, isNotEmpty);
      for (final k in used) {
        expect(money0812I18n['fr']!.containsKey(k), isTrue, reason: k);
      }
    });
  });
}
