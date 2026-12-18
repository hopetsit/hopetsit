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
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/ui661.dart';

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

const Color kStatusPink0912 = Color(0xFFC42259);
const Color kStatusYellow0912 = Color(0xFFBA3408);
const Color kStatusRed0912 = Color(0xFFC22323);
const Color kStatusNeutral0912 = Color(0xFF6A3825); // 09/12 intégration : brun de la marque (garde « pas de gris »)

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
          ? const StatusColors0912(Color(0xFF300F06), Color(0xFFFFB2C8), kStatusPink0912)
          : const StatusColors0912(Color(0xFFFFE9EF), Color(0xFFA61B4C), kStatusPink0912);
    case StatusTone0912.yellow:
      return dark
          ? const StatusColors0912(Color(0xFF3A2C0B), Color(0xFFFFB83F), kStatusYellow0912)
          : const StatusColors0912(Color(0xFFFFE9C1), Color(0xFF842404), kStatusYellow0912);
    case StatusTone0912.red:
      return dark
          ? const StatusColors0912(Color(0xFF3B1515), Color(0xFFFFC7A4), kStatusRed0912)
          : const StatusColors0912(Color(0xFFFFEBDE), Color(0xFFAD1E1E), kStatusRed0912);
    case StatusTone0912.neutral:
      // 662 (Daniel 11/12 : « la règle de aucun gris n'est pas respectée ») —
      // le statut neutre prend la couleur du profil actif, très pâle, texte
      // foncé du profil (plus de beige-gris).
      final Color a = AppColors.activeRoleAccent();
      return StatusColors0912(
        dark ? G662.toneAt(a, 0.40, 0.17) : G662.toneAt(a, 0.75, 0.92),
        dark ? G662.toneAt(a, 0.62, 0.80) : G662.toneAt(a, 0.70, 0.24),
        G662.toneAt(a, 0.62, 0.30),
      );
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

/// 667 — l'animal a été remis (ou rendu) : « Réservation confirmée » n'a plus
/// lieu d'être, les étapes suivantes ont leurs propres cartes.
const Set<String> kPickedUpStates667 = <String>{
  'in_progress', 'awaiting_confirmation', 'confirmed', 'disputed', 'refunded',
};

/// Réservations payées à montrer sur l'accueil : celles dont le code est
/// disponible maintenant (en premier, même au-delà de 24 h), puis celles
/// payées depuis moins de [maxAgeMs]. Fermer la carte du code n'efface pas
/// celle du paiement et inversement (`code_<id>` / `<id>`).
///
/// 667 (Daniel, 14/12 : « réservation confirmée, je la reçois à la fin de
/// tout ») — la carte s'arrête dès que l'animal est remis : le statut principal
/// reste « payée » jusqu'au bout, c'est `confirmationStatus` qui dit l'étape.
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
    if (kPickedUpStates667.contains(b.confirmationStatus.toLowerCase())) continue;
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


// ═══════════════════════════════════════════════════════════════════════════
// 662 (Daniel 11/12, build 661 sur Samsung : « la règle de aucun gris n'est
// pas respectée ») — tons TEINTÉS du profil pour l'accueil prestataire,
// Réservations, la fiche « Mon rendez-vous », les candidats, le récapitulatif
// de paiement et « Mes candidatures ». Le kit `ui661.dart` (commun, en cours
// de reprise ailleurs) garde ses neutres chauds ; ces écrans-ci n'en lisent
// plus aucun : fond = pâle du profil + motif de pattes, surfaces crème,
// filets / pastilles / textes secondaires dans la teinte du profil.
// Garde-fou : test/gris662_test.dart.
// ═══════════════════════════════════════════════════════════════════════════

/// Palette 662 : tout neutre devient un ton du profil. Exigence (Daniel
/// 11/12 : « la couleur gris est interdite ») : écart max-min des canaux RVB
/// ≥ 14 pour les fonds clairs, ≥ 24 pour pastilles, filets, textes et
/// icônes atténués — contrôlé par test/gris662_test.dart.
class G662 {
  G662._();

  static bool _d(BuildContext c) => Theme.of(c).brightness == Brightness.dark;
  static Color _a(Color? a) => a ?? AppColors.activeRoleAccent();

  /// Ton de la teinte de [accent] à la saturation [s] et la luminosité [l].
  static Color toneAt(Color accent, double s, double l) =>
      HSLColor.fromAHSL(1, HSLColor.fromColor(accent).hue, s, l).toColor();

  /// Fond de page : pâle du profil (vert / bleu / orangé), jamais beige-gris.
  static Color bg(BuildContext c, {Color? accent}) => Scope667.on(c)
      ? D667.page(c) // 667 — crème sur les accueils et le récapitulatif
      : _d(c) ? toneAt(_a(accent), 0.45, 0.08) : AppColors.pageFor(_a(accent));

  /// Surface d'une carte / feuille : le plus pâle du profil (clair), foncé
  /// teinté (sombre). Écart des canaux ≥ 14 : jamais un blanc ni un beige.
  static Color surface(BuildContext c, {Color? accent}) => Scope667.on(c)
      ? D667.card(c)
      : _d(c) ? toneAt(_a(accent), 0.40, 0.12) : AppColors.cardFor(_a(accent));

  /// Filet 1 px, séparateurs.
  static Color line(BuildContext c, {Color? accent}) => Scope667.on(c)
      ? D667.line(c, _a(accent))
      : _d(c) ? toneAt(_a(accent), 0.30, 0.25) : AppColors.wash(_a(accent), 0.26);

  /// Fond d'une pastille / puce au repos.
  static Color quiet(BuildContext c, {Color? accent}) => Scope667.on(c)
      ? D667.tint(c, _a(accent))
      : _d(c) ? toneAt(_a(accent), 0.40, 0.17) : AppColors.wash(_a(accent), 0.15);

  /// Texte secondaire : encre teintée du profil.
  static Color soft(BuildContext c, {Color? accent}) => Scope667.on(c)
      ? D667.soft(c)
      : _d(c) ? toneAt(_a(accent), 0.30, 0.76) : toneAt(_a(accent), 0.30, 0.32);

  /// Légendes, icônes discrètes.
  static Color muted(BuildContext c, {Color? accent}) => Scope667.on(c)
      ? D667.soft(c)
      : _d(c) ? toneAt(_a(accent), 0.28, 0.64) : toneAt(_a(accent), 0.28, 0.44);

  /// Texte foncé du profil (pastilles, liens forts).
  static Color deep(BuildContext c, {Color? accent}) => Scope667.on(c)
      ? D667.onTint(c, _a(accent))
      : _d(c) ? toneAt(_a(accent), 0.62, 0.80) : toneAt(_a(accent), 0.70, 0.24);

  /// Contour d'un bouton secondaire : la couleur du profil.
  static Color outline(BuildContext c, {Color? accent}) =>
      _d(c) ? Color.lerp(_a(accent), Colors.white, 0.30)! : _a(accent);

  /// Légende (Inter 13) teintée.
  static TextStyle caption(BuildContext c, {Color? accent}) =>
      T661.caption(c, color: soft(c, accent: accent));

  /// Corps secondaire (Inter 14) teinté.
  static TextStyle secondary(BuildContext c, {Color? accent}) =>
      T661.secondary(c).copyWith(color: soft(c, accent: accent));
}

/// Fond d'écran 662 : pâle du profil + le motif de pattes habituel.
class Backdrop662 extends StatelessWidget {
  const Backdrop662({super.key, required this.child, this.accent});
  final Widget child;
  final Color? accent;

  @override
  Widget build(BuildContext context) {
    final Color a = accent ?? AppColors.activeRoleAccent();
    return ColoredBox(
      color: G662.bg(context, accent: a),
      child: PawPatternBackground(
        color: a,
        paintBase: false,
        opacity: U661.patternOpacity(context),
        child: child,
      ),
    );
  }
}

/// Carte 662 : surface crème, filet teinté.
class Card662 extends StatelessWidget {
  const Card662({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(U661.s2),
    this.color,
    this.borderColor,
    this.accent,
  });
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;
  final Color? accent;

  @override
  Widget build(BuildContext context) => Card661u(
        onTap: onTap,
        padding: padding,
        color: color ?? G662.surface(context, accent: accent),
        borderColor: borderColor, // 667 — plus de contour : ombre douce du kit
        accent: accent,
        child: child,
      );
}

/// Séparateur 662 (1 px teinté).
class Divider662 extends StatelessWidget {
  const Divider662({super.key, this.vertical = U661.s1, this.indent = 0, this.accent});
  final double vertical;
  final double indent;
  final Color? accent;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.symmetric(vertical: vertical),
        child: Container(
          height: 1,
          margin: EdgeInsetsDirectional.only(start: indent),
          color: G662.line(context, accent: accent),
        ),
      );
}

/// Bouton secondaire 662 : surface crème, CONTOUR de la couleur du profil,
/// texte foncé du profil, 48 px. Le libellé n'est jamais coupé.
class Secondary662 extends StatelessWidget {
  const Secondary662({
    super.key,
    required this.label,
    required this.onTap,
    this.icon,
    this.height = U661.hSecondary,
    this.color,
    this.accent,
    this.loading = false,
  });
  final String label;
  final VoidCallback? onTap;
  final IconData? icon;
  final double height;
  final Color? color;
  final Color? accent;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final Color a = accent ?? AppColors.activeRoleAccent();
    final Color fg = color ?? G662.deep(context, accent: a);
    final BorderRadius r = BorderRadius.circular(U661.rButton);
    return Semantics(
      button: true,
      enabled: onTap != null,
      label: label,
      excludeSemantics: true,
      child: Material(
        color: G662.surface(context, accent: a),
        borderRadius: r,
        child: InkWell(
          borderRadius: r,
          onTap: onTap,
          splashColor: AppColors.paleTint(a).withValues(alpha: 0.12),
          highlightColor: AppColors.paleTint(a).withValues(alpha: 0.08),
          child: Container(
            constraints: BoxConstraints(minHeight: height, minWidth: double.infinity),
            padding: const EdgeInsets.symmetric(horizontal: U661.s2, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: r,
              border: Border.all(color: G662.outline(context, accent: a), width: 1.5),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                if (loading) ...<Widget>[
                  SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2, color: fg),
                  ),
                  const SizedBox(width: 8),
                ] else if (icon != null) ...<Widget>[
                  Icon(icon, size: 18, color: fg),
                  const SizedBox(width: 8),
                ],
                Flexible(
                  child: Text(
                    label,
                    textAlign: TextAlign.center,
                    style: T661.button(fg).copyWith(fontSize: 15),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Lien 662 : texte foncé du profil par défaut.
class Link662 extends StatelessWidget {
  const Link662({
    super.key,
    required this.label,
    required this.onTap,
    this.color,
    this.icon,
    this.align = TextAlign.center,
    this.accent,
  });
  final String label;
  final VoidCallback? onTap;
  final Color? color;
  final IconData? icon;
  final TextAlign align;
  final Color? accent;

  @override
  Widget build(BuildContext context) => Link661(
        label: label,
        onTap: onTap,
        icon: icon,
        align: align,
        color: color ?? G662.soft(context, accent: accent),
      );
}

/// Pastille 662 : « À faire » jaune doux ; le neutre = pâle du profil +
/// texte foncé du profil ; l'accent = teinte de l'accent donné.
class Pill662 extends StatelessWidget {
  const Pill662({
    super.key,
    required this.label,
    this.tone = Pill661Tone.neutral,
    this.icon,
    this.accent,
  });
  final String label;
  final Pill661Tone tone;
  final IconData? icon;
  final Color? accent;

  @override
  Widget build(BuildContext context) {
    if (tone == Pill661Tone.todo) {
      return Pill661(label: label, tone: tone, icon: icon);
    }
    final bool d = U661.dark(context);
    final Color a = accent ?? AppColors.activeRoleAccent();
    final Color bg = G662.quiet(context, accent: a);
    final Color fg = G662.deep(context, accent: a);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: d ? null : Border.all(color: G662.line(context, accent: a)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (icon != null) ...<Widget>[
            Icon(icon, size: 13, color: fg),
            const SizedBox(width: 5),
          ],
          Flexible(
            child: Text(
              label,
              style: GoogleFonts.inter(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                height: 1.25,
                color: fg,
              ).copyWith(fontFamilyFallback: cjkFontFallback),
            ),
          ),
        ],
      ),
    );
  }
}

/// Ligne d'information 662 : icône teintée du profil.
class Fact662 extends StatelessWidget {
  const Fact662({super.key, required this.icon, required this.text, this.label, this.strong = true});
  final IconData icon;
  final String text;
  final String? label;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(icon, size: 18, color: G662.muted(context)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: label == null
                ? Text(text, style: strong ? T661.bodyStrong(context) : T661.body(context))
                : Text.rich(
                    TextSpan(children: <InlineSpan>[
                      TextSpan(text: '$label  ', style: T661.body(context, color: G662.soft(context))),
                      TextSpan(text: text, style: T661.bodyStrong(context)),
                    ]),
                  ),
          ),
        ],
      ),
    );
  }
}

/// Ligne de montant 662 : libellé en encre teintée.
class AmountRow662 extends StatelessWidget {
  const AmountRow662({
    super.key,
    required this.label,
    required this.value,
    this.total = false,
    this.hint,
  });
  final String label;
  final String value;
  final bool total;
  final String? hint;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.symmetric(vertical: total ? 5 : 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  label,
                  style: total ? T661.bodyStrong(context) : T661.body(context, color: G662.soft(context)),
                ),
                if (hint != null && hint!.isNotEmpty) Text(hint!, style: G662.caption(context)),
              ],
            ),
          ),
          const SizedBox(width: U661.s2),
          Text(value, style: T661.amount(context, total: total)),
        ],
      ),
    );
  }
}

/// Avatar 662 : initiale sur pâle du profil, filet teinté.
class Avatar662 extends StatelessWidget {
  const Avatar662({
    super.key,
    required this.initial,
    required this.accent,
    this.image,
    this.size = 48,
    this.onImageError,
  });
  final String initial;
  final Color accent;
  final ImageProvider? image;
  final double size;
  final ImageErrorListener? onImageError;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: G662.quiet(context, accent: accent),
        border: Border.all(color: G662.line(context, accent: accent)),
        image: image == null
            ? null
            : DecorationImage(image: image!, fit: BoxFit.cover, onError: onImageError),
      ),
      alignment: Alignment.center,
      child: image != null
          ? null
          : Text(
              initial,
              style: GoogleFonts.poppins(
                fontSize: size * 0.40,
                fontWeight: FontWeight.w600,
                color: G662.deep(context, accent: accent),
                height: 1,
              ),
            ),
    );
  }
}

/// 662 — la phrase de détail sans le mot déjà écrit dans la pastille :
/// (« Terminée · gains en route », « Terminée ») → « Gains en route » ;
/// (« En cours », « En cours ») → « ». Pure.
String statusDetail662(String text, String pill) {
  final t = text.trim();
  final p = pill.trim();
  if (p.isEmpty) return t;
  if (t.toLowerCase() == p.toLowerCase()) return '';
  if (!t.toLowerCase().startsWith(p.toLowerCase())) return t;
  var rest = t.substring(p.length);
  final m = RegExp(r'^[\s·:,.\-–—]+').firstMatch(rest);
  if (m == null) return t; // « En cours de… » : un autre mot, on garde tout.
  rest = rest.substring(m.end).trim();
  if (rest.isEmpty) return '';
  return rest[0].toUpperCase() + rest.substring(1);
}
