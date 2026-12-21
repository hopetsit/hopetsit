// 08/12 (lot B) — argent lisible : logique PURE (testée par test/money0812_test.dart).
//
// Aucun calcul de prix ici : on relit ce que le serveur a enregistré
// (booking.pricing, GET /bookings/:id/price-summary, statut du paiement, statut
// du versement, retraits du portefeuille) et on en tire UN statut lisible.
// Aucun argent ne bouge.

import 'package:hopetsit/utils/extra_pets667.dart';
import 'package:hopetsit/models/booking_model.dart';

double? _d(dynamic v) {
  if (v is num) return v.toDouble();
  if (v is String) return double.tryParse(v.trim());
  return null;
}

String _s(dynamic v) => (v ?? '').toString().trim();

double _round2(double v) => (v * 100).roundToDouble() / 100;

/// Deux montants différents d'au moins un demi-centime.
bool totalsDiffer0812(double a, double b) => (a - b).abs() > 0.005;

/// Détail du prix affiché avant « Payer » et dans « Paiements et reçus ».
class PriceRecap0812 {
  const PriceRecap0812({
    required this.agreed,
    required this.fee,
    required this.total,
    required this.currency,
    this.pct,
    this.budget,
    this.budgetCurrency = '',
    this.budgetGap,
    this.extraPets,
  });

  /// 667 — supplément « animal en plus » (réservation directe), compris dans
  /// [agreed]. Null = aucune ligne.
  final ExtraPets667? extraPets;

  /// Prix du service seul.
  double get service => extraPets == null ? agreed : _round2(agreed - extraPets!.total);

  /// Prix convenu avec le prestataire (ce qu'il touche).
  final double agreed;

  /// Frais de service HoPetSit, payés EN PLUS par le propriétaire.
  final double fee;

  /// Total payé par le propriétaire.
  final double total;
  final String currency;

  /// Pourcentage des frais sur le PRIX CONVENU (20 %, 15 % pour un Top).
  final int? pct;

  /// Budget INDICATIF de la demande (null s'il n'y en a pas).
  final double? budget;
  final String budgetCurrency;

  /// Prix convenu − budget (même devise seulement), sinon null.
  final double? budgetGap;

  /// Lecture de `GET /bookings/:id/price-summary`. Null si le serveur n'a pas
  /// un détail complet (jamais de chiffre inventé).
  static PriceRecap0812? fromSummary(Map<String, dynamic>? m) {
    if (m == null) return null;
    final total = _d(m['total']);
    final fee = _d(m['commission']);
    double? agreed = _d(m['agreed']);
    if (total == null || fee == null || agreed == null) return null;
    if (!(total > 0) || fee < 0 || !(agreed > 0)) return null;
    // 667 — le serveur peut donner le prix avec ou sans le supplément.
    ExtraPets667? extra = ExtraPets667.tryParse(m['extraPets']);
    if (extra != null) {
      if (serviceOnly667(total: total, fee: fee, base: agreed, extra: extra) == null) {
        extra = null;
      } else {
        agreed = _round2(total - fee);
      }
    }
    if ((agreed + fee - total).abs() > 0.011) return null;
    final budget = _d(m['budget']);
    final cur = _s(m['currency']).isEmpty ? 'EUR' : _s(m['currency']).toUpperCase();
    return PriceRecap0812(
      agreed: agreed,
      fee: fee,
      total: total,
      currency: cur,
      pct: (m['commissionPct'] is num) ? (m['commissionPct'] as num).toInt() : (fee > 0 ? (fee / agreed * 100).round() : null),
      budget: budget != null && budget > 0 ? budget : null,
      budgetCurrency: _s(m['budgetCurrency']).toUpperCase(),
      budgetGap: _d(m['budgetGap']),
      extraPets: extra,
    );
  }

  /// Repli sans le serveur (ancien serveur) : le prix porté par la réservation.
  static PriceRecap0812? fromPricing(BookingPricing? p, double total, String currency) {
    if (p == null || !(total > 0)) return null;
    final fee = p.platformFee;
    if (fee == null || fee < 0) return null;
    final agreed = _round2(total - fee);
    if (!(agreed > 0)) return null;
    final base = p.basePrice;
    // Le prix convenu enregistré doit retomber sur total − frais, sinon on n'affiche rien.
    final ExtraPets667? extra = p.extraPets == null || serviceOnly667(total: total, fee: fee, base: base, extra: p.extraPets!) == null ? null : p.extraPets;
    if (extra == null && base != null && (base - agreed).abs() > 0.011) return null;
    return PriceRecap0812(
      agreed: agreed,
      fee: fee,
      total: total,
      currency: currency,
      pct: fee > 0 ? (fee / agreed * 100).round() : null,
      extraPets: extra,
    );
  }
}

/// Montant RÉEL de l'intention de paiement renvoyée par
/// `POST /bookings/:id/create-payment-intent` (champ `amount` en centimes).
double? intentTotal0812(Map<String, dynamic>? response) {
  if (response == null) return null;
  final a = response['amount'];
  if (a is num && a > 0) return a.toDouble() / 100;
  return null;
}

/// Changement de total détecté au moment de créer le paiement.
class IntentTotalChange0812 {
  const IntentTotalChange0812({
    required this.previous,
    required this.next,
    required this.currency,
    this.loyaltyDiscount,
  });
  final double previous;
  final double next;
  final String currency;

  /// Crédit fidélité appliqué par le serveur (seule cause connue d'un total
  /// plus bas), null sinon.
  final double? loyaltyDiscount;

  static IntentTotalChange0812? detect(
    Map<String, dynamic>? response, {
    required double shownTotal,
    required String shownCurrency,
  }) {
    final next = intentTotal0812(response);
    if (next == null) return null;
    final cur = _s(response?['currency']).toUpperCase();
    final sameCurrency = cur.isEmpty || cur == shownCurrency.toUpperCase();
    if (sameCurrency && !totalsDiffer0812(next, shownTotal)) return null;
    final loyalty = response?['loyaltyDiscountApplied'];
    final disc = loyalty is Map ? _d(loyalty['amount']) : null;
    return IntentTotalChange0812(
      previous: shownTotal,
      next: next,
      currency: cur.isEmpty ? shownCurrency.toUpperCase() : cur,
      loyaltyDiscount: disc != null && disc > 0 ? disc : null,
    );
  }
}

// ── Propriétaire : statut du débit ─────────────────────────────────────────

enum OwnerCharge0812 { toPay, paid, failed, refunded, refundProcessing }

/// Statut du débit d'une réservation vu par le propriétaire. Null = la
/// réservation n'a pas (encore) d'enjeu d'argent (demande en attente, refusée,
/// annulée sans paiement) : elle n'apparaît pas dans « Paiements et reçus ».
OwnerCharge0812? ownerChargeOf0812(Map<String, dynamic> b) {
  final status = _s(b['status']).toLowerCase();
  final pay = _s(b['paymentStatus']).toLowerCase();
  if (pay == 'refunded' || status == 'refunded') return OwnerCharge0812.refunded;
  if (pay == 'refund') return OwnerCharge0812.refundProcessing;
  if (pay == 'paid' || status == 'paid' || status == 'completed') return OwnerCharge0812.paid;
  if (status == 'cancelled' || status == 'rejected' || status == 'pending') return null;
  if (pay == 'failed' || status == 'payment_failed') return OwnerCharge0812.failed;
  if (status == 'agreed' || status == 'accepted') return OwnerCharge0812.toPay;
  return null;
}

// ── Prestataire : statut du gain ───────────────────────────────────────────

enum Earning0812 {
  /// Choisi, pas encore payé par le propriétaire.
  estimated,

  /// Payé, en séquestre jusqu'au retour confirmé (ou à la libération auto).
  awaitingEnd,

  /// Libération en cours de traitement.
  inProgress,

  /// Crédité sur le portefeuille.
  credited,

  /// Gain retenu faute d'IBAN : action du prestataire.
  actionIban,

  /// Versement en échec : vérifié par l'équipe.
  issue,

  /// Réservation annulée / remboursée après paiement : pas de gain.
  cancelled,
}

/// Statut du gain d'une réservation pour le prestataire. Null = rien à
/// montrer (demande, refus, annulation avant tout paiement).
Earning0812? earningOf0812(Map<String, dynamic> b) {
  final status = _s(b['status']).toLowerCase();
  final pay = _s(b['paymentStatus']).toLowerCase();
  final payout = _s(b['payoutStatus']).toLowerCase();
  final wasPaid = pay == 'paid' || pay == 'refund' || pay == 'refunded' || _s(b['paidAt']).isNotEmpty;
  if (status == 'cancelled' || status == 'refunded' || pay == 'refunded' || pay == 'refund' || payout == 'cancelled' || payout == 'refunded') {
    return wasPaid ? Earning0812.cancelled : null;
  }
  final paid = pay == 'paid' || status == 'paid' || status == 'completed';
  if (!paid) {
    if (status == 'agreed' || status == 'accepted') return Earning0812.estimated;
    return null;
  }
  switch (payout) {
    case 'completed':
      return Earning0812.credited;
    case 'held':
      return Earning0812.actionIban;
    case 'failed':
      return Earning0812.issue;
    case 'processing':
    case 'pending_manual_transfer':
      return Earning0812.inProgress;
    default:
      return Earning0812.awaitingEnd;
  }
}

/// Date à afficher sous un gain versé : `payoutCompletedAt`, sinon `payoutAt`.
DateTime? creditedAt0812(Map<String, dynamic> b) {
  for (final k in const ['payoutCompletedAt', 'payoutAt']) {
    final t = DateTime.tryParse(_s(b[k]));
    if (t != null) return t.toLocal();
  }
  return null;
}

// ── Retraits du portefeuille ───────────────────────────────────────────────

enum Withdrawal0812 { inProgress, done, failed }

Withdrawal0812? withdrawalOf0812(Map<String, dynamic> tx) {
  if (_s(tx['type']) != 'debit_withdrawal') return null;
  switch (_s(tx['status']).toLowerCase()) {
    case 'completed':
      return Withdrawal0812.done;
    case 'failed':
    case 'cancelled':
      return Withdrawal0812.failed;
    default:
      return Withdrawal0812.inProgress;
  }
}

/// Action requise d'un retrait : seulement quand l'IBAN manque ou doit être
/// ressaisi (`issue == 'iban_missing'`, posé par le serveur).
/// 21/12 (FLO) — retrait qui ATTEND LE RÈGLEMENT Airwallex (les paiements du propriétaire ne sont pas encore réglés) :
/// date prévue du virement (`expectedAt` du serveur), sinon null. Ce n'est pas un échec : le virement part tout seul.
DateTime? plannedTransferAt2112(Map<String, dynamic> tx) {
  if (withdrawalOf0812(tx) != Withdrawal0812.inProgress) return null;
  if (_s(tx['issue']) != 'awaiting_settlement') return null;
  return DateTime.tryParse(_s(tx['expectedAt']))?.toLocal();
}

bool withdrawalNeedsIban0812(Map<String, dynamic> tx) =>
    _s(tx['issue']) == 'iban_missing' && withdrawalOf0812(tx) != Withdrawal0812.done;

/// État de l'IBAN lu sur `GET /sitter/iban` : null = inconnu (erreur réseau).
enum Iban0812 { missing, checking, ok }

Iban0812? ibanStateOf0812(Map<String, dynamic>? r) {
  if (r == null) return null;
  final masked = _s(r['ibanNumberMasked']);
  if (masked.isEmpty) return Iban0812.missing;
  return r['ibanVerified'] == true ? Iban0812.ok : Iban0812.checking;
}
