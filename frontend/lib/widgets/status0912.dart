// 09/12 (lot E, cahier « Opetit » — objectif général, §1, §2) — UNE grammaire
// de statut pour les 3 profils, utilisée par l'Accueil, les Notifications et
// Réservations :
//
//   · neutre (horloge)  : candidature / demande envoyée, refus, annulation ;
//   · rose              : candidature acceptée, paiement confirmé, terminé,
//                         gains crédités ;
//   · jaune (clé…)      : une étape à faire — payer, montrer / saisir le
//                         code, confirmer la remise ou le retour ;
//   · rouge             : une erreur (paiement refusé, problème signalé).
//
// Le vert reste l'identité du promeneur, le bleu celle du gardien : jamais une
// couleur d'état. Contrastes vérifiés (≥ 4,5:1) en clair ET en sombre par
// test/statut0912_test.dart.
//
// Le bouton d'une étape qui vient d'apparaître pulse UNE fois (halo), puis
// garde un contour fixe ; un rafraîchissement ne rejoue jamais le halo, et
// « Réduire les animations » le supprime.
//
// Le code de remise n'apparaît jamais ici : ni dans une route, ni dans un
// journal (la route porte seulement l'id de la réservation et `panel=code`).
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/widgets/app_text.dart';

/// Famille de couleur d'un statut.
enum StatusTone0912 { neutral, pink, yellow, red }

/// Les statuts de la grammaire commune.
enum StatusKind0912 {
  /// Candidature / demande envoyée, rien à faire (neutre, horloge).
  sent,

  /// Le prestataire doit répondre à une demande (jaune).
  newRequest,

  /// Candidature retenue (rose, icône de sélection).
  accepted,

  /// Côté prestataire : le propriétaire n'a pas encore payé (jaune).
  awaitingPayment,

  /// Côté propriétaire : « Payer 6,00 € » (jaune).
  toPay,

  /// Paiement confirmé par le serveur (rose + coche).
  paid,

  /// Code de remise : « Voir mon code » / « Saisir le code » (jaune, clé).
  code,

  /// Remise ou retour à confirmer (jaune).
  confirm,

  /// En cours, rien à faire (neutre).
  info,

  /// Terminé (rose + coche).
  done,

  /// Refus, annulation, expiration, remboursement (neutre).
  refused,

  /// Erreur : paiement refusé, problème signalé (rouge).
  error,

  /// Gains : crédité sur le wallet, retrait en cours / envoyé (rose).
  earnings,
}

const Color kStatusPink0912 = Color(0xFFBE185D);
const Color kStatusYellow0912 = Color(0xFFB45309);
const Color kStatusRed0912 = Color(0xFFB91C1C);
const Color kStatusNeutral0912 = Color(0xFF6E4F48); // 09/12 intégration : brun de la marque (garde « pas de gris »)

StatusTone0912 statusTone0912(StatusKind0912 k) {
  switch (k) {
    case StatusKind0912.accepted:
    case StatusKind0912.paid:
    case StatusKind0912.done:
    case StatusKind0912.earnings:
      return StatusTone0912.pink;
    case StatusKind0912.newRequest:
    case StatusKind0912.awaitingPayment:
    case StatusKind0912.toPay:
    case StatusKind0912.code:
    case StatusKind0912.confirm:
      return StatusTone0912.yellow;
    case StatusKind0912.error:
      return StatusTone0912.red;
    case StatusKind0912.sent:
    case StatusKind0912.info:
    case StatusKind0912.refused:
      return StatusTone0912.neutral;
  }
}

IconData statusIcon0912(StatusKind0912 k) {
  switch (k) {
    case StatusKind0912.sent:
      return Icons.schedule_rounded;
    case StatusKind0912.newRequest:
      return Icons.mark_email_unread_rounded;
    case StatusKind0912.accepted:
      return Icons.how_to_reg_rounded;
    case StatusKind0912.awaitingPayment:
      return Icons.hourglass_top_rounded;
    case StatusKind0912.toPay:
      return Icons.credit_card_rounded;
    case StatusKind0912.paid:
      return Icons.check_circle_rounded;
    case StatusKind0912.code:
      return Icons.vpn_key_rounded;
    case StatusKind0912.confirm:
      return Icons.task_alt_rounded;
    case StatusKind0912.info:
      return Icons.pets_rounded;
    case StatusKind0912.done:
      return Icons.verified_rounded;
    case StatusKind0912.refused:
      return Icons.do_not_disturb_on_rounded;
    case StatusKind0912.error:
      return Icons.error_rounded;
    case StatusKind0912.earnings:
      return Icons.account_balance_wallet_rounded;
  }
}

/// Couleurs d'une pastille : fond, texte/icône, et ton plein d'un bouton
/// (texte blanc dessus).
class StatusColors0912 {
  final Color bg;
  final Color fg;
  final Color button;
  const StatusColors0912(this.bg, this.fg, this.button);
}

StatusColors0912 statusColorsFor0912(StatusTone0912 t, {required bool dark}) {
  switch (t) {
    case StatusTone0912.pink:
      return dark
          ? const StatusColors0912(Color(0xFF3B1A2B), Color(0xFFF9A8D4), kStatusPink0912)
          : const StatusColors0912(Color(0xFFFCE7F3), Color(0xFF9D174D), kStatusPink0912);
    case StatusTone0912.yellow:
      return dark
          ? const StatusColors0912(Color(0xFF3A2C0B), Color(0xFFFCD34D), kStatusYellow0912)
          : const StatusColors0912(Color(0xFFFEF3C7), Color(0xFF78350F), kStatusYellow0912);
    case StatusTone0912.red:
      return dark
          ? const StatusColors0912(Color(0xFF3B1515), Color(0xFFFCA5A5), kStatusRed0912)
          : const StatusColors0912(Color(0xFFFEE2E2), Color(0xFF991B1B), kStatusRed0912);
    case StatusTone0912.neutral:
      return dark
          ? const StatusColors0912(Color(0xFF2E2321), Color(0xFFEFE4E0), kStatusNeutral0912)
          : const StatusColors0912(Color(0xFFF5EFEC), Color(0xFF4A3530), kStatusNeutral0912);
  }
}

StatusColors0912 statusColors0912(BuildContext context, StatusKind0912 k) =>
    statusColorsFor0912(statusTone0912(k),
        dark: Theme.of(context).brightness == Brightness.dark);

/// Rapport de contraste WCAG entre deux couleurs opaques.
double contrastRatio0912(Color a, Color b) {
  final la = a.computeLuminance();
  final lb = b.computeLuminance();
  final hi = la > lb ? la : lb;
  final lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

/// Un statut affichable : sa famille + son libellé (déjà traduit).
class StatusLabel0912 {
  final StatusKind0912 kind;
  final String label;
  const StatusLabel0912(this.kind, this.label);
}

/// Statut(s) d'une réservation pour la personne connectée. Le 2e (optionnel)
/// précise une attente : « Candidature acceptée » + « En attente du paiement
/// du propriétaire ».
List<StatusLabel0912> hubStatusLabels0912(Hub0812Situation s, {required bool isOwner}) {
  StatusLabel0912 l(StatusKind0912 k, String key) => StatusLabel0912(k, key.tr);
  switch (s) {
    case Hub0812Situation.requestPending:
      return isOwner
          ? [l(StatusKind0912.sent, 'st0912_request_sent')]
          : [l(StatusKind0912.newRequest, 'st0912_new_request')];
    case Hub0812Situation.toPay:
      return isOwner
          ? [l(StatusKind0912.toPay, 'st0912_to_pay')]
          : [
              l(StatusKind0912.accepted, 'st0912_accepted'),
              l(StatusKind0912.awaitingPayment, 'st0912_await_pay'),
            ];
    case Hub0812Situation.paymentFailed:
      return isOwner
          ? [l(StatusKind0912.error, 'st0912_pay_failed')]
          : [
              l(StatusKind0912.accepted, 'st0912_accepted'),
              l(StatusKind0912.awaitingPayment, 'st0912_await_pay'),
            ];
    case Hub0812Situation.confirmed:
      return [l(StatusKind0912.paid, isOwner ? 'st0912_paid' : 'st0912_booking_paid')];
    case Hub0812Situation.handoverDue:
      return [l(StatusKind0912.code, isOwner ? 'st0912_code_ready' : 'st0912_code_enter')];
    case Hub0812Situation.pickupToConfirm:
      return isOwner
          ? [l(StatusKind0912.confirm, 'st0912_pickup_confirm')]
          : [l(StatusKind0912.info, 'st0912_in_progress')];
    case Hub0812Situation.inProgress:
      return [l(StatusKind0912.info, 'st0912_in_progress')];
    case Hub0812Situation.returnToConfirm:
      return isOwner
          ? [l(StatusKind0912.confirm, 'st0912_return_confirm')]
          : [l(StatusKind0912.info, 'st0912_return_wait')];
    case Hub0812Situation.disputed:
      return [l(StatusKind0912.error, 'st0912_disputed')];
    case Hub0812Situation.done:
      return [l(StatusKind0912.done, 'st0912_done')];
    case Hub0812Situation.cancelled:
      return [l(StatusKind0912.refused, 'st0912_cancelled')];
    case Hub0812Situation.rejected:
      return [l(StatusKind0912.refused, 'st0912_refused')];
    case Hub0812Situation.expired:
      return [l(StatusKind0912.refused, 'st0912_expired')];
    case Hub0812Situation.refunded:
      return [l(StatusKind0912.refused, 'st0912_refunded')];
    case Hub0812Situation.refundPending:
      return [l(StatusKind0912.refused, 'st0912_refund_pending')];
  }
}

/// Statut d'une annonce vue par le gardien / promeneur (candidature).
/// Retenue non payée → « Candidature acceptée » + « En attente du paiement du
/// propriétaire » ; retenue payée → « Réservation payée » ; jamais
/// « Candidature envoyée » à côté d'une candidature retenue.
List<StatusLabel0912> providerPostStatus0912({
  required bool chosenAwaitingPay,
  required bool kept,
  required bool reserved,
  required bool sent,
  required bool otherChosen,
}) {
  StatusLabel0912 l(StatusKind0912 k, String key) => StatusLabel0912(k, key.tr);
  if (chosenAwaitingPay) {
    return [
      l(StatusKind0912.accepted, 'st0912_accepted'),
      l(StatusKind0912.awaitingPayment, 'st0912_await_pay'),
    ];
  }
  if (kept) return [l(StatusKind0912.paid, 'st0912_booking_paid')];
  if (reserved) return [l(StatusKind0912.refused, 'post569_already_taken')];
  if (sent && otherChosen) return [l(StatusKind0912.sent, 'lot10_other_line')];
  if (sent) return [l(StatusKind0912.sent, 'st0912_sent')];
  return const <StatusLabel0912>[];
}

/// Statut d'une notification selon son type (null = pas de pastille).
StatusLabel0912? notificationStatus0912(String rawType) {
  final t = rawType.trim().toLowerCase();
  StatusLabel0912 l(StatusKind0912 k, String key) => StatusLabel0912(k, key.tr);
  if (t.startsWith('application_accepted')) return l(StatusKind0912.accepted, 'st0912_accepted');
  if (t == 'application_rejected' || t == 'application_rejected_other_accepted' ||
      t == 'booking_rejected') {
    return l(StatusKind0912.refused, 'st0912_refused');
  }
  if (t.startsWith('booking_cancelled')) return l(StatusKind0912.refused, 'st0912_cancelled');
  if (t == 'booking_refunded' || t.startsWith('refund_')) {
    return l(StatusKind0912.refused, 'st0912_refunded');
  }
  if (t == 'booking_accepted') return l(StatusKind0912.toPay, 'st0912_to_pay');
  if (t == 'booking_paid' || t == 'booking_paid_owner' || t == 'payment_success') {
    return l(StatusKind0912.paid, 'st0912_paid');
  }
  if (t == 'payment_failed') return l(StatusKind0912.error, 'st0912_pay_failed');
  if (t == 'service_disputed') return l(StatusKind0912.error, 'st0912_disputed');
  if (t == 'service_start_due') return l(StatusKind0912.code, 'st0912_code_enter');
  if (t == 'handover_picked_up') return l(StatusKind0912.confirm, 'st0912_pickup_confirm');
  if (t == 'handover_returned' || t == 'service_completion_request') {
    return l(StatusKind0912.confirm, 'st0912_return_confirm');
  }
  if (t == 'service_confirmed' || t == 'handover_return_confirmed' ||
      t == 'handover_return_auto') {
    return l(StatusKind0912.done, 'st0912_done');
  }
  if (t == 'wallet_credited') return l(StatusKind0912.earnings, 'st0912_credited');
  if (t == 'payout_initiated') return l(StatusKind0912.earnings, 'st0912_payout_sent');
  if (t == 'payout_failed') return l(StatusKind0912.error, 'st0912_payout_failed');
  if (t == 'booking_new' || t == 'direct_request') {
    return l(StatusKind0912.newRequest, 'st0912_new_request');
  }
  return null;
}

// ── Accueil : carte « Paiement confirmé » → le bon panneau ──────────────────

/// Panneau à ouvrir sur la fiche d'une réservation payée.
enum CodePanel0912 { showCode, enterCode, none }

/// Le code est-il actionnable MAINTENANT pour ce rôle ? (mêmes règles que
/// Réservations : fenêtre de 2 h, code reçu du serveur côté propriétaire).
CodePanel0912 codePanelFor0912(BookingModel b, {required bool isOwner, DateTime? now}) {
  final s = classifyHub0812(b, isOwner: isOwner, now: now);
  if (s.situation != Hub0812Situation.handoverDue) return CodePanel0912.none;
  return isOwner ? CodePanel0912.showCode : CodePanel0912.enterCode;
}

/// Libellé du bouton de la carte d'accueil « Paiement confirmé ».
String paidHomeCtaKey0912(BookingModel b, {required bool isOwner, DateTime? now}) {
  switch (codePanelFor0912(b, isOwner: isOwner, now: now)) {
    case CodePanel0912.showCode:
      return 'st0912_cta_see_code';
    case CodePanel0912.enterCode:
      return 'st0912_cta_enter_code';
    case CodePanel0912.none:
      return 'st0912_cta_see_booking';
  }
}

/// Réservations payées à montrer sur l'accueil : celles dont le code est
/// disponible maintenant (en premier, même au-delà de 24 h), puis celles
/// payées depuis moins de [maxAgeMs]. Fermer la carte du code n'efface pas
/// celle du paiement et inversement (`code_<id>` / `<id>`).
List<BookingModel> paidCards0912(
  Iterable<BookingModel> bookings, {
  required bool isOwner,
  required int nowMs,
  required int maxAgeMs,
  required Iterable<String> dismissed,
}) {
  final now = DateTime.fromMillisecondsSinceEpoch(nowMs);
  final codeFirst = <BookingModel>[];
  final recent = <BookingModel>[];
  for (final b in bookings) {
    final pay = (b.paymentStatus ?? '').toLowerCase();
    final st = b.status.toLowerCase();
    if (pay != 'paid' || st == 'completed') continue;
    if (codePanelFor0912(b, isOwner: isOwner, now: now) != CodePanel0912.none) {
      if (!dismissed.contains('code_${b.id}')) codeFirst.add(b);
      continue;
    }
    if (dismissed.contains(b.id)) continue;
    final paidAtMs = DateTime.tryParse(b.paidAt ?? '')?.millisecondsSinceEpoch ??
        DateTime.tryParse(b.updatedAt)?.millisecondsSinceEpoch;
    if (paidAtMs == null) continue;
    if (nowMs - paidAtMs <= maxAgeMs) recent.add(b);
  }
  return <BookingModel>[...codeFirst, ...recent];
}

/// Identifiants à mémoriser quand on ferme la carte (voir [paidCards0912]).
List<String> paidCardDismissIds0912(Iterable<BookingModel> shown, {required bool isOwner, DateTime? now}) {
  final out = <String>[];
  for (final b in shown) {
    if (codePanelFor0912(b, isOwner: isOwner, now: now) != CodePanel0912.none) out.add('code_${b.id}');
    out.add(b.id);
  }
  return out;
}

/// Route vers LA réservation, panneau du code demandé. Jamais le code
/// lui-même.
String bookingCodeRoute0912(String bookingId) => '/bookings/$bookingId?panel=code';

/// Ouverture des routes depuis l'accueil (remplaçable en test).
class StatusNav0912 {
  static Future<void> Function(String route)? opener;
}

// ── Notifications : un même événement = une seule notification ─────────────

/// Un même événement (même type, même réservation / candidature) reçu deux
/// fois sous deux notifications différentes en moins de [window] : la 2e est
/// un doublon. La même notification reçue par le push PUIS par le socket
/// (même id) n'est pas un doublon.
class StepDedup0912 {
  static const Duration window = Duration(minutes: 5);
  static DateTime Function() now = DateTime.now;
  static final Map<String, ({String id, DateTime at})> _seen =
      <String, ({String id, DateTime at})>{};

  static void resetForTests() => _seen.clear();

  static String _ref(Map<dynamic, dynamic> m) {
    String pick(Map<dynamic, dynamic> x) {
      for (final k in const <String>['bookingId', 'booking_id', 'applicationId', 'application_id']) {
        final v = x[k];
        if (v is Map) {
          final id = (v['_id'] ?? v['id'] ?? '').toString();
          if (id.isNotEmpty) return id;
        } else if (v != null && v.toString().isNotEmpty && v.toString() != 'null') {
          return v.toString();
        }
      }
      return '';
    }

    final top = pick(m);
    if (top.isNotEmpty) return top;
    final d = m['data'];
    return d is Map ? pick(d) : '';
  }

  /// true = doublon à ignorer (ni affichage, ni compteur, ni halo).
  static bool isDuplicate(Map<dynamic, dynamic> payload) {
    final type = (payload['type'] ?? payload['notificationType'] ?? '').toString().toLowerCase();
    if (type.isEmpty || notificationStatus0912(type) == null) return false;
    final ref = _ref(payload);
    if (ref.isEmpty) return false;
    final id = (payload['id'] ?? payload['_id'] ?? payload['notificationId'] ?? '').toString();
    final key = '$type|$ref';
    final t = now();
    final prev = _seen[key];
    if (prev != null && t.difference(prev.at) < window) {
      if (id.isNotEmpty && prev.id == id) return false; // même notification
      return true;
    }
    _seen[key] = (id: id, at: t);
    if (_seen.length > 200) _seen.remove(_seen.keys.first);
    return false;
  }
}

// ── Widgets ────────────────────────────────────────────────────────────────

/// Pastille de statut : fond pâle + icône + libellé, couleur de la grammaire.
class StatusChip0912 extends StatelessWidget {
  const StatusChip0912({
    super.key,
    required this.kind,
    required this.label,
    this.dense = false,
    this.expand = false,
  });

  final StatusKind0912 kind;
  final String label;
  final bool dense;

  /// Pleine largeur (carte de réservation) ou à la taille du texte.
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final c = statusColors0912(context, kind);
    final text = InterText(
      text: label,
      fontSize: dense ? 11.sp : 12.5.sp,
      fontWeight: FontWeight.w700,
      color: c.fg,
      maxLines: 2,
    );
    return Semantics(
      label: label,
      excludeSemantics: true,
      child: Container(
        padding: EdgeInsets.symmetric(
            horizontal: dense ? 8.w : 10.w, vertical: dense ? 4.h : 7.h),
        decoration: BoxDecoration(
          color: c.bg,
          borderRadius: BorderRadius.circular(dense ? 999 : 12.r),
        ),
        child: Row(
          mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
          children: <Widget>[
            Icon(statusIcon0912(kind), size: dense ? 13.sp : 15.sp, color: c.fg),
            SizedBox(width: dense ? 5.w : 8.w),
            if (expand) Expanded(child: text) else Flexible(child: text),
          ],
        ),
      ),
    );
  }
}

/// Plusieurs pastilles (au plus 2) l'une sous l'autre.
class StatusChips0912 extends StatelessWidget {
  const StatusChips0912({super.key, required this.labels, this.expand = true, this.dense = false});
  final List<StatusLabel0912> labels;
  final bool expand;
  final bool dense;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        for (var i = 0; i < labels.length; i++) ...<Widget>[
          if (i > 0) SizedBox(height: 6.h),
          StatusChip0912(
            key: ValueKey<String>('st0912_chip_${labels[i].kind.name}'),
            kind: labels[i].kind,
            label: labels[i].label,
            expand: expand,
            dense: dense,
          ),
        ],
      ],
    );
  }
}

/// Halo UNE fois sur le bouton d'une étape nouvelle, puis contour fixe.
/// [haloKey] identifie l'étape (`<id>:<étape>`) : une fois vue, plus jamais
/// de halo pour elle (mémoire de l'appareil, survit au rafraîchissement).
class HaloOnce0912 extends StatefulWidget {
  const HaloOnce0912({
    super.key,
    required this.haloKey,
    required this.color,
    required this.child,
    this.radius = 999,
  });

  final String haloKey;
  final Color color;
  final Widget child;
  final double radius;

  static const String storageKey = 'st0912_halo_seen';
  static const Duration duration = Duration(milliseconds: 1400);
  static final Set<String> _seenMemory = <String>{};
  static bool _loaded = false;

  static void resetForTests() {
    _seenMemory.clear();
    _loaded = false;
  }

  static Set<String> _seen() {
    if (!_loaded) {
      _loaded = true;
      try {
        final raw = GetStorage().read(storageKey);
        if (raw is List) _seenMemory.addAll(raw.map((e) => e.toString()));
      } catch (_) {/* stockage indisponible : mémoire seule */}
    }
    return _seenMemory;
  }

  /// true la toute première fois que [key] est montrée sur cet appareil.
  static bool markFirstView(String key) {
    final s = _seen();
    if (s.contains(key)) return false;
    s.add(key);
    try {
      final list = s.toList();
      final keep = list.length > 200 ? list.sublist(list.length - 200) : list;
      unawaited(GetStorage().write(storageKey, keep));
    } catch (_) {}
    return true;
  }

  @override
  State<HaloOnce0912> createState() => _HaloOnce0912State();
}

class _HaloOnce0912State extends State<HaloOnce0912> with SingleTickerProviderStateMixin {
  AnimationController? _ctl;
  bool _decided = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_decided) return;
    _decided = true;
    final first = HaloOnce0912.markFirstView(widget.haloKey);
    final reduce = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (first && !reduce) {
      _ctl = AnimationController(vsync: this, duration: HaloOnce0912.duration)..forward();
    }
  }

  @override
  void dispose() {
    _ctl?.dispose();
    super.dispose();
  }

  Widget _frame(double t) {
    // t : 0 → 1 pendant le halo ; contour fixe ensuite.
    final glow = _ctl == null || _ctl!.isCompleted ? 0.0 : (t < 0.5 ? t * 2 : (1 - t) * 2);
    return Container(
      key: const ValueKey<String>('st0912_halo'),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(widget.radius),
        boxShadow: glow <= 0
            ? null
            : <BoxShadow>[
                BoxShadow(
                  color: widget.color.withValues(alpha: 0.45 * glow),
                  blurRadius: 4 + 14 * glow,
                  spreadRadius: 5 * glow,
                ),
              ],
      ),
      foregroundDecoration: BoxDecoration(
        borderRadius: BorderRadius.circular(widget.radius),
        border: Border.all(color: widget.color.withValues(alpha: 0.65), width: 1.5),
      ),
      child: widget.child,
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = _ctl;
    if (c == null) return _frame(1);
    return AnimatedBuilder(animation: c, builder: (_, __) => _frame(c.value));
  }
}
