// 08/12 (lot A, cahier « Opetit » §2, §3, §6) — rendu de la page
// « Réservations » commune aux 3 rôles.
//
//   · 4 onglets FIXES (BookingSegmentedTabs, pas de glissement — préférence de
//     Daniel) : À faire / En attente / À venir / Historique ;
//   · carte « En cours » épinglée en haut de l'onglet affiché (une seule fois) ;
//   · carte allégée : photo + prénom de l'animal, nom de l'autre personne,
//     date et heure (même format que la fiche), statut explicite selon le rôle,
//     UNE action principale ; le reste est dans la fiche ;
//   · accès secondaires discrets EN BAS de la liste (« Paiements et reçus »,
//     « Mes gains », « Mes candidatures ») au lieu du haut de l'écran.
// Rangement et textes : `booking_hub0812.dart` (pur) ; actions :
// `booking_actions0812.dart` (appels existants).
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/status0912.dart';
// 661 (suivi prestataire) — propositions de prix en attente dans « À faire ».
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/widgets/todo_card661.dart' show Todo661, TodoCard661;
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/pay_due655.dart';
// 661 (Daniel 11/12) — rendez-vous facile : vocabulaire unique, code « dès 7 h »,
// suivre en direct, fin du parcours (avis, reçu, versement).
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/payment/money_open0812.dart';

bool hubIsOwner0812(String role) => role != 'sitter' && role != 'walker';

bool _isWalkService(BookingModel b) {
  final s = (b.serviceType ?? '').toLowerCase();
  if (s.contains('walk')) return true;
  return (b.providerRole ?? '').toLowerCase() == 'walker';
}

/// Heure du créneau, au même format partout (liste, fiche, suivi) : le
/// créneau de 20 h reste 20 h (« 8:00 PM », « 20h00 », « 20 h » compris).
String hubSlotLabel0812(BookingModel b) {
  final raw = b.timeSlot.trim();
  if (raw.isEmpty) return '';
  final named = BookingDateFormat.namedSlot(raw);
  if (named != null) return named;
  final t = BookingModel.slotTime0812(raw);
  if (t != null) {
    final start = TimePhrase656.clock(t.$1, t.$2);
    final e = RegExp(r'[-–]').hasMatch(raw)
        ? BookingModel.slotTime0812(raw, occurrence: 1)
        : null;
    if (e == null) return start;
    return '$start – ${TimePhrase656.clock(e.$1, e.$2)}';
  }
  return BookingDateFormat.localizedTime(raw);
}

/// « 27 déc. 2026 · 20:00 » (date seule pour une garde de plusieurs jours).
String hubWhenLabel0812(BookingModel b) {
  // 663 (G2 + D2 du contrôle de ZOE) — une promenade à heure précise s'écrit partout pareil (accueil, Réservations,
  // fiche, paiement) : « Aujourd'hui · 19 h 45–20 h 45 », « Sam. 19 déc. · 9 h–10 h » ; passe minuit : « Aujourd'hui ·
  // 23 h–0 h (dim. 13 déc.) », plus « 12 → 13 déc. · 2 jours » ni « sam. 12 déc. 2026 · 19 h 45 ».
  final walk = walkSlotOfBooking663(b);
  if (walk.isNotEmpty) return walk;
  final day = bookingWhen655(b);
  // 661 — rendez-vous sans heure : « 17 déc. 2026 · dans la journée ».
  if (b.isDayOnly661 && !bookingMultiDay655(b) && !bookingShowsSlot655(b)) {
    return rdvWhenLine661(b);
  }
  if (!bookingShowsSlot655(b)) return day;
  final slot = hubSlotLabel0812(b);
  if (slot.isEmpty) return day;
  return day.isEmpty ? slot : '$day · $slot';
}

/// Texte du statut, propre au rôle (§3).
String hubStatusText0812(BookingModel b, Hub0812State s, {required bool isOwner}) {
  final other = hubFirstName0812(isOwner ? b.sitter.name : b.owner.name);
  final pet = hubPetName0812(b);
  String r(String key) => key.tr
      .replaceAll('{name}', other)
      .replaceAll('{pet}', pet.isNotEmpty ? pet : 'bh0812_pet_fallback'.tr);
  switch (s.situation) {
    case Hub0812Situation.requestPending:
      return r(isOwner ? 'bh0812_o_request' : 'bh0812_p_request');
    case Hub0812Situation.toPay:
      return r(isOwner ? 'bh0812_o_to_pay' : 'bh0812_p_to_pay');
    case Hub0812Situation.paymentFailed:
      return r(isOwner ? 'bh0812_o_pay_failed' : 'bh0812_p_pay_failed');
    case Hub0812Situation.confirmed:
      return r('bh0812_confirmed');
    case Hub0812Situation.handoverDue:
      return r(isOwner ? 'bh0812_o_handover' : 'bh0812_p_handover');
    case Hub0812Situation.pickupToConfirm:
      return r('bh0812_o_pickup_confirm');
    case Hub0812Situation.inProgress:
      if (isOwner) return r('bh0812_o_in_progress');
      return r(_isWalkService(b)
          ? 'bh0812_p_in_progress_walk'
          : 'bh0812_p_in_progress_sit');
    case Hub0812Situation.returnToConfirm:
      return r(isOwner ? 'bh0812_o_return_confirm' : 'bh0812_p_return_wait');
    case Hub0812Situation.disputed:
      return r('bh0812_disputed');
    case Hub0812Situation.done:
      return r(isOwner ? 'bh0812_done' : 'bh0812_p_done');
    case Hub0812Situation.cancelled:
      return r(isOwner ? 'bh0812_cancelled' : 'bh0812_p_cancelled');
    case Hub0812Situation.rejected:
      return r(isOwner ? 'bh0812_o_rejected' : 'bh0812_p_rejected');
    case Hub0812Situation.refunded:
      return r(isOwner ? 'bh0812_refunded' : 'bh0812_p_cancelled');
    case Hub0812Situation.refundPending:
      return r(isOwner ? 'bh0812_refund_pending' : 'bh0812_p_cancelled');
    case Hub0812Situation.expired:
      return r('bh0812_expired');
  }
}

/// Phrase d'explication de la fiche (sous-étape, « que se passe-t-il ? »).
String hubNextText0812(BookingModel b, Hub0812State s, {required bool isOwner}) {
  final other = hubFirstName0812(isOwner ? b.sitter.name : b.owner.name);
  final pet = hubPetName0812(b);
  String r(String key) => key.tr
      .replaceAll('{name}', other)
      .replaceAll('{pet}', pet.isNotEmpty ? pet : 'bh0812_pet_fallback'.tr);
  switch (s.situation) {
    case Hub0812Situation.requestPending:
      return r(isOwner ? 'bh0812_n_o_request' : 'bh0812_n_p_request');
    case Hub0812Situation.toPay:
      return r(isOwner ? 'bh0812_n_o_to_pay' : 'bh0812_n_p_to_pay');
    case Hub0812Situation.paymentFailed:
      return r(isOwner ? 'bh0812_n_o_pay_failed' : 'bh0812_n_p_to_pay');
    case Hub0812Situation.confirmed:
      // 661 — jamais « 2 h avant l'heure prévue » : l'heure réelle du code.
      final String opens = rdvCodeOpensText661(b);
      final String base = r(isOwner ? 'bh0812_n_o_confirmed' : 'bh0812_n_p_confirmed');
      return opens.isEmpty ? base : '$base $opens.';
    case Hub0812Situation.handoverDue:
      return r(isOwner ? 'bh0812_n_o_handover' : 'bh0812_n_p_handover');
    case Hub0812Situation.pickupToConfirm:
      return r('bh0812_n_o_pickup_confirm');
    case Hub0812Situation.inProgress:
      return r(isOwner ? 'bh0812_n_o_in_progress' : 'bh0812_n_p_in_progress');
    case Hub0812Situation.returnToConfirm:
      return r(isOwner ? 'bh0812_n_o_return' : 'bh0812_n_p_return');
    case Hub0812Situation.disputed:
      return r(isOwner ? 'bh0812_n_o_disputed' : 'bh0812_n_p_disputed');
    case Hub0812Situation.done:
      return r(isOwner ? 'bh0812_n_o_done' : 'bh0812_n_p_done');
    case Hub0812Situation.cancelled:
    case Hub0812Situation.rejected:
    case Hub0812Situation.expired:
      return r(isOwner ? 'bh0812_n_o_closed' : 'bh0812_n_p_closed');
    case Hub0812Situation.refunded:
      return r(isOwner ? 'bh0812_n_o_refunded' : 'bh0812_n_p_closed');
    case Hub0812Situation.refundPending:
      return r(isOwner ? 'bh0812_n_o_refund_pending' : 'bh0812_n_p_closed');
  }
}

/// Couleur du statut : l'orange-ambre est RÉSERVÉ à « à toi d'agir ».
Color hubStatusColor0812(Hub0812State s, Color accent) {
  switch (s.situation) {
    case Hub0812Situation.paymentFailed:
      return s.needsAction ? const Color(0xFFDC2626) : accent;
    case Hub0812Situation.done:
      return const Color(0xFF16A34A);
    case Hub0812Situation.refunded:
    case Hub0812Situation.refundPending:
      return const Color(0xFF2563EB);
    case Hub0812Situation.cancelled:
    case Hub0812Situation.rejected:
    case Hub0812Situation.expired:
      return G662.toneAt(accent, 0.45, 0.42);
    case Hub0812Situation.disputed:
      return const Color(0xFFDC2626);
    default:
      if (s.needsAction) return ActionTone.pending;
      return accent;
  }
}

IconData hubStatusIcon0812(Hub0812State s) {
  switch (s.situation) {
    case Hub0812Situation.requestPending:
      return Icons.mark_email_unread_rounded;
    case Hub0812Situation.toPay:
      return Icons.credit_card_rounded;
    case Hub0812Situation.paymentFailed:
      return Icons.error_rounded;
    case Hub0812Situation.confirmed:
      return Icons.event_available_rounded;
    case Hub0812Situation.handoverDue:
      return Icons.vpn_key_rounded;
    case Hub0812Situation.pickupToConfirm:
    case Hub0812Situation.inProgress:
      return Icons.pets_rounded;
    case Hub0812Situation.returnToConfirm:
      return Icons.home_rounded;
    case Hub0812Situation.disputed:
      return Icons.report_rounded;
    case Hub0812Situation.done:
      return Icons.verified_rounded;
    case Hub0812Situation.refunded:
    case Hub0812Situation.refundPending:
      return Icons.undo_rounded;
    case Hub0812Situation.cancelled:
    case Hub0812Situation.rejected:
      return Icons.cancel_rounded;
    case Hub0812Situation.expired:
      return Icons.history_toggle_off_rounded;
  }
}

/// Action principale d'une carte (au plus une).
class Hub0812Action {
  final String label;
  final IconData icon;
  final bool primary;
  final String keyPrefix;
  final Future<void> Function() run;
  const Hub0812Action(this.label, this.icon, this.run,
      {this.primary = true, this.keyPrefix = 'bh0812_action_'});
}

/// Action principale pour la personne connectée (tableau du §3).
Hub0812Action hubPrimaryAction0812(
  BuildContext context,
  BookingModel b,
  Hub0812State s, {
  required String role,
  required Color accent,
  required void Function(BookingModel) openDetail,
}) {
  final bool isOwner = hubIsOwner0812(role);
  Future<void> detail() async => openDetail(b);
  final see = Hub0812Action('bh0812_a_see'.tr, Icons.event_note_rounded, detail,
      primary: false, keyPrefix: 'bk655_details_');
  final details = Hub0812Action('bookings_action_view_details'.tr,
      Icons.receipt_long_outlined, detail,
      primary: false, keyPrefix: 'bk655_details_');
  if (isOwner) {
    switch (s.situation) {
      case Hub0812Situation.toPay:
        final total = BookingActions0812.payAmount(b);
        final cur = b.pricing?.currency ?? b.sitter.currency;
        return Hub0812Action(
          'bh0812_a_pay'.tr.replaceAll('{amount}', CurrencyHelper.format(cur, total)),
          Icons.credit_card_rounded,
          () => BookingActions0812.ownerPay(b),
        );
      case Hub0812Situation.paymentFailed:
        return Hub0812Action('bh0812_a_retry_pay'.tr, Icons.refresh_rounded,
            () => BookingActions0812.ownerPay(b));
      case Hub0812Situation.handoverDue:
        return Hub0812Action('bh0812_a_show_code'.tr, Icons.vpn_key_rounded,
            () => BookingActions0812.showHandoverCode(context, b, accent: accent));
      case Hub0812Situation.pickupToConfirm:
        return Hub0812Action('v565_ho_btn_confirm_pickup'.tr,
            Icons.check_circle_rounded, () async {
          await BookingActions0812.ownerConfirmPickup(b);
        });
      case Hub0812Situation.returnToConfirm:
        return Hub0812Action('bh0812_a_confirm_return'.tr,
            Icons.check_circle_rounded, () async {
          await BookingActions0812.ownerConfirmReturn(b);
        });
      case Hub0812Situation.done:
        return Hub0812Action('bh0812_a_review'.tr, Icons.star_rounded,
            () => BookingActions0812.openReview(b));
      case Hub0812Situation.inProgress:
        // 661 (Daniel 11/12) — suivre l'animal sans chercher la PawMap.
        return Hub0812Action(rdvFollowLabel661(b), Icons.podcasts_rounded,
            () => rdvFollowLive661(b),
            keyPrefix: 'rdv661_follow_');
      case Hub0812Situation.confirmed:
        return see;
      default:
        return details;
    }
  }
  switch (s.situation) {
    case Hub0812Situation.requestPending:
      return Hub0812Action('bh0812_a_answer'.tr, Icons.reply_rounded,
          () => BookingActions0812.providerAnswer(context, b, role: role));
    case Hub0812Situation.handoverDue:
      return Hub0812Action('bh0812_a_enter_code'.tr, Icons.pin_rounded,
          () async {
        await BookingActions0812.providerStart(b, role: role, accent: accent);
      });
    case Hub0812Situation.inProgress:
      // 661 — un seul vocabulaire : le prestataire SIGNALE le retour
      // (« J'ai rendu Rex ») ; « Confirmer le retour » est le geste du
      // propriétaire.
      return Hub0812Action(rdvReturnedLabel661(b), Icons.home_rounded,
          () async {
        await BookingActions0812.providerComplete(b, role: role, accent: accent);
      });
    case Hub0812Situation.confirmed:
      return see;
    case Hub0812Situation.done:
      // 661 — fin du parcours : le versement, sans chercher.
      return Hub0812Action('suivi661_btn_payout'.tr,
          Icons.account_balance_wallet_rounded, () => openMoneyForRole(role),
          keyPrefix: 'rdv661_payout_');
    default:
      return details;
  }
}

/// Montant lisible sur la carte : le propriétaire voit ce qu'il paie / a
/// payé, le prestataire ce qu'il reçoit (net). Vide si inconnu.
String hubAmountLine0812(BookingModel b, {required bool isOwner}) {
  final String currency = b.pricing?.currency ?? b.sitter.currency;
  if (isOwner) {
    final total = b.totalAmount ?? b.pricing?.totalPrice ?? b.basePrice;
    if (total == null || total <= 0) return '';
    final paid = (b.paymentStatus ?? '').toLowerCase() == 'paid';
    final f = CurrencyHelper.format(currency, total);
    return paid ? 'bookings_card_you_paid'.trParams({'amount': f}) : f;
  }
  final double total = b.totalAmount ?? b.pricing?.totalPrice ?? 0.0;
  final double net = b.pricing?.netAmount ??
      b.pricing?.basePrice ??
      (total > 0 ? total / 1.20 : 0.0);
  if (net <= 0) return '';
  return 'bookings_card_you_receive'
      .trParams({'amount': CurrencyHelper.format(currency, net)});
}

/// Carte allégée d'un dossier (§2, §6).
class BookingHubCard0812 extends StatelessWidget {
  final BookingModel booking;
  final String role;
  final Color accent;
  final bool pinned;
  final void Function(BookingModel) openDetail;
  final DateTime? now;

  const BookingHubCard0812({
    super.key,
    required this.booking,
    required this.role,
    required this.accent,
    required this.openDetail,
    this.pinned = false,
    this.now,
  });

  @override
  Widget build(BuildContext context) {
    final bool isOwner = hubIsOwner0812(role);
    final b = booking;
    final s = classifyHub0812(b, isOwner: isOwner, now: now);
    final labels = hubStatusLabels0912(s.situation, isOwner: isOwner);
    // 661 (PAM, 2e passe) — le bouton d'une étape prend la couleur du profil
    // (kit : une seule couleur d'accent) ; la pastille garde la grammaire.
    final pets = bookingPets655(b.pets);
    final petLine = hubPetLine0812(b);
    final otherName = (isOwner ? b.sitter.name : b.owner.name).trim();
    final service = _isWalkService(b)
        ? 'bh0812_step_walk'.tr
        : 'bh0812_step_sit'.tr;
    final action = hubPrimaryAction0812(context, b, s,
        role: role, accent: accent, openDetail: openDetail);
    final amount = s.situation == Hub0812Situation.toPay && isOwner
        ? '' // le montant est déjà dans « Payer … »
        : hubAmountLine0812(b, isOwner: isOwner);
    final bool showPayDue = s.situation == Hub0812Situation.toPay;

    return BookingCard(
      key: ValueKey<String>('bh0812_card_${b.id}'),
      accent: accent,
      margin: EdgeInsets.only(bottom: 14.h),
      padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 16.h),
      onTap: () => openDetail(b),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          if (pinned) ...<Widget>[
            Container(
              key: ValueKey<String>('bh0812_pinned_${b.id}'),
              padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 4.h),
              decoration: BoxDecoration(
                color: bookingToneSurface(context, accent),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Container(
                    width: 7.w,
                    height: 7.w,
                    decoration: BoxDecoration(
                      color: bookingToneForeground(context, accent),
                      shape: BoxShape.circle,
                    ),
                  ),
                  SizedBox(width: 6.w),
                  InterText(
                    text: 'bh0812_pinned'.tr,
                    fontSize: 11.sp,
                    fontWeight: FontWeight.w800,
                    color: bookingToneForeground(context, accent),
                  ),
                ],
              ),
            ),
            SizedBox(height: 10.h),
          ],
          Row(
            children: <Widget>[
              if (pets.isNotEmpty)
                PetThumbStack655(pets: pets, size: 48.w, color: accent)
              else
                PetSpeciesArt655(category: '', size: 48.w, color: accent),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      petLine.isNotEmpty ? petLine : 'bh0812_pet_fallback'.tr,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: T661.cardTitle(context),
                    ),
                    SizedBox(height: 2.h),
                    // Le nom seul dans son texte (jamais coupé par le service).
                    InterText(
                      text: otherName.isNotEmpty ? otherName : '—',
                      fontSize: 12.5.sp,
                      fontWeight: FontWeight.w600,
                      color: G662.soft(context),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 12.h),
          Row(
            children: <Widget>[
              Icon(Icons.calendar_today_rounded,
                  size: 15.sp, color: G662.muted(context)),
              SizedBox(width: 8.w),
              Expanded(
                child: InterText(
                  key: ValueKey<String>('bh0812_when_${b.id}'),
                  text: '$service · ${hubWhenLabel0812(b)}',
                  fontSize: 12.5.sp,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary(context),
                ),
              ),
            ],
          ),
          SizedBox(height: 10.h),
          // 09/12 (lot E) — grammaire de statut commune aux 3 profils :
          // pastille(s) courte(s) (couleur + icône + libellé), puis la phrase
          // de détail en gris.
          Container(
            key: ValueKey<String>('bh0812_status_${b.id}'),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                StatusChips0912(labels: labels),
                // 662 (ZOE 11/12) — « En cours » / « Terminée » écrits deux
                // fois : la phrase ne répète plus le mot de la pastille.
                if (statusDetail662(hubStatusText0812(b, s, isOwner: isOwner),
                        labels.first.label)
                    .isNotEmpty) ...<Widget>[
                  SizedBox(height: 6.h),
                  InterText(
                    text: statusDetail662(
                        hubStatusText0812(b, s, isOwner: isOwner),
                        labels.first.label),
                    fontSize: 12.5.sp,
                    fontWeight: FontWeight.w600,
                    color: G662.soft(context),
                  ),
                ],
              ],
            ),
          ),
          if (amount.isNotEmpty) ...<Widget>[
            SizedBox(height: 8.h),
            InterText(
              text: amount,
              fontSize: 12.5.sp,
              fontWeight: FontWeight.w700,
              color: G662.soft(context),
            ),
          ],
          if (showPayDue)
            PayDue655(
              key: ValueKey<String>('pay655_due_card_${b.id}'),
              payLater: b.payLater,
              provider: !isOwner,
              color: accent,
              padding: EdgeInsets.only(top: 8.h),
            ),
          // 661 — « Code disponible jeudi dès 7 h » au lieu d'un bouton grisé.
          if (s.situation == Hub0812Situation.confirmed &&
              rdvCodeOpensText661(b, now: now).isNotEmpty) ...<Widget>[
            SizedBox(height: 8.h),
            Row(
              key: ValueKey<String>('rdv661_card_code_${b.id}'),
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Icon(Icons.key_rounded, size: 15.sp, color: G662.muted(context)),
                SizedBox(width: 8.w),
                Expanded(
                  child: InterText(
                    text: rdvCodeOpensText661(b, now: now),
                    fontSize: 12.5.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(context),
                  ),
                ),
              ],
            ),
          ],
          SizedBox(height: 12.h),
          if (s.needsAction && action.primary)
            // Étape nouvelle : halo UNE fois, puis contour fixe.
            // 661 (PAM, 2e passe) — bouton plein À PLAT du kit, couleur du
            // profil (plus de dégradé orange à pastille d'icône).
            HaloOnce0912(
              haloKey: '${b.id}:${s.situation.name}:${isOwner ? 'o' : 'p'}',
              color: accent,
              child: ActionPillButton(
                key: ValueKey<String>('${action.keyPrefix}${b.id}'),
                label: action.label,
                icon: action.icon,
                tone: accent,
                kind: ActionPillKind.filled,
                expand: true,
                flat661: true,
                onPressed: action.run,
              ),
            )
          else
            ActionPillButton(
              key: ValueKey<String>('${action.keyPrefix}${b.id}'),
              label: action.label,
              icon: action.icon,
              tone: accent,
              kind: action.primary ? ActionPillKind.filled : ActionPillKind.outlined,
              expand: true,
              flat661: true,
              onPressed: action.run,
            ),
          // 661 — fin du parcours côté propriétaire : le reçu, à côté de l'avis.
          if (isOwner && s.situation == Hub0812Situation.done)
            Center(
              child: Link662(
                key: ValueKey<String>('rdv661_receipt_${b.id}'),
                label: 'rdv661_see_receipt'.tr,
                icon: Icons.receipt_long_rounded,
                color: U661.ink(context),
                onTap: () => openPaymentsAndReceipts(),
              ),
            ),
        ],
      ),
    );
  }
}

/// Lien secondaire discret en bas de la liste.
class Hub0812Link {
  final String keyName;
  final String label;
  final IconData icon;
  final VoidCallback onTap;
  const Hub0812Link(this.keyName, this.label, this.icon, this.onTap);
}

/// Page « Réservations » (corps) : onglets + liste. Le Scaffold et l'en-tête
/// restent dans l'écran de chaque rôle.
class BookingHubView0812 extends StatefulWidget {
  final String role;
  final Color accent;
  final RxList<BookingModel> bookings;
  final RxBool isLoading;
  final RxString lastError;
  final Future<void> Function() onRefresh;
  final void Function(BookingModel) openDetail;
  final List<Hub0812Link> links;

  /// 09/12 (lot F) — bloc fixe en bas du contenu (« Mon portefeuille » /
  /// « Mon wallet » + « Mes factures »), avant les liens discrets.
  final Widget? footer;

  const BookingHubView0812({
    super.key,
    required this.role,
    required this.accent,
    required this.bookings,
    required this.isLoading,
    required this.lastError,
    required this.onRefresh,
    required this.openDetail,
    this.links = const <Hub0812Link>[],
    this.footer,
  });

  @override
  State<BookingHubView0812> createState() => _BookingHubView0812State();
}

class _BookingHubView0812State extends State<BookingHubView0812> {
  /// null = pas encore choisi par la personne : on ouvre la première section
  /// qui contient quelque chose.
  Hub0812Section? _picked;

  static String _value(Hub0812Section s) => s.name;
  static Hub0812Section _section(String v) =>
      Hub0812Section.values.firstWhere((s) => s.name == v,
          orElse: () => Hub0812Section.todo);

  static String _label(String v) {
    switch (_section(v)) {
      case Hub0812Section.todo:
        return 'bh0812_tab_todo'.tr;
      case Hub0812Section.waiting:
        return 'bh0812_tab_waiting'.tr;
      case Hub0812Section.upcoming:
        return 'bh0812_tab_upcoming'.tr;
      case Hub0812Section.history:
        return 'bh0812_tab_history'.tr;
    }
  }

  static IconData _icon(String v) {
    switch (_section(v)) {
      case Hub0812Section.todo:
        return Icons.touch_app_rounded;
      case Hub0812Section.waiting:
        return Icons.hourglass_top_rounded;
      case Hub0812Section.upcoming:
        return Icons.event_available_rounded;
      case Hub0812Section.history:
        return Icons.history_rounded;
    }
  }

  bool get _isOwner => hubIsOwner0812(widget.role);

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      // Lecture directe des observables (règle GetX : jamais via un Builder).
      final List<BookingModel> all = widget.bookings.toList();
      final bool loading = widget.isLoading.value;
      final String error = widget.lastError.value;
      // 661 — prestataire : un prix proposé par le propriétaire attend SA
      // réponse = une action « À faire » (avant : « Rien à faire »).
      final List<MyApplication651> offers = _isOwner
          ? const <MyApplication651>[]
          : ProviderApps661.offersFor(widget.role);
      final g = groupHub0812(all, isOwner: _isOwner);
      final Hub0812Section sel = _picked ??
          (offers.isNotEmpty ? Hub0812Section.todo : hubDefaultSection0812(g));
      final counts = <String, int>{
        for (final s in Hub0812Section.values)
          _value(s): s == Hub0812Section.todo
              ? g.todoCount + offers.length
              : g.count(s),
      };
      return Column(
        children: <Widget>[
          BookingSegmentedTabs(
            values: Hub0812Section.values.map(_value).toList(),
            selected: _value(sel),
            label: _label,
            icon: _icon,
            accent: widget.accent,
            counts: counts,
            onSelected: (v) => setState(() => _picked = _section(v)),
          ),
          Expanded(
            child: _body(context, g, sel, all.isEmpty && offers.isEmpty,
                loading, error, offers),
          ),
        ],
      );
    });
  }

  Widget _body(BuildContext context, Hub0812Groups g, Hub0812Section sel,
      bool empty, bool loading, String error,
      [List<MyApplication651> offers = const <MyApplication651>[]]) {
    if (loading && empty) return BookingLoadingList(accent: widget.accent);
    if (error.isNotEmpty && empty) {
      return BookingErrorState(message: error, onRetry: () => _refresh661());
    }
    final list = g.sections[sel] ?? const <BookingModel>[];
    final List<MyApplication651> shownOffers =
        sel == Hub0812Section.todo ? offers : const <MyApplication651>[];
    final children = <Widget>[
      // 661 — « Camille te propose 6,67 € · Répondre au prix ».
      for (final a in shownOffers)
        Padding(
          key: ValueKey<String>('suivi661_hub_offer_${a.id}'),
          padding: EdgeInsets.only(bottom: 12.h),
          child: TodoCard661(todo: Todo661.offer(a), role: widget.role),
        ),
      for (final b in g.pinned)
        BookingHubCard0812(
          booking: b,
          role: widget.role,
          accent: widget.accent,
          pinned: true,
          openDetail: widget.openDetail,
        ),
      for (final b in list)
        BookingHubCard0812(
          booking: b,
          role: widget.role,
          accent: widget.accent,
          openDetail: widget.openDetail,
        ),
      // Une carte « En cours » est déjà là : pas d'état vide en dessous.
      if (list.isEmpty && g.pinned.isEmpty && shownOffers.isEmpty)
        BookingEmptyState(
          key: ValueKey<String>('bh0812_empty_${sel.name}'),
          embedded: true,
          icon: _icon(sel.name),
          accent: widget.accent,
          title: 'bh0812_empty_${sel.name}_t'.tr,
          subtitle: 'bh0812_empty_${sel.name}_s'.tr,
        ),
      if (widget.footer != null) widget.footer!,
      if (widget.links.isNotEmpty) _links(context),
    ];
    return RefreshIndicator(
      color: widget.accent,
      onRefresh: _refresh661,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        // La barre du bas (menu flottant) ne cache jamais le dernier bouton.
        padding: EdgeInsets.fromLTRB(
            20.w, 6.h, 20.w, 110.h + appBottomInset(context)),
        children: children,
      ),
    );
  }

  /// Tirer pour rafraîchir : les réservations ET (prestataire) les
  /// propositions de prix.
  Future<void> _refresh661() async {
    await Future.wait<void>(<Future<void>>[
      widget.onRefresh(),
      if (!_isOwner) ProviderApps661.refresh(widget.role),
    ]);
  }

  Widget _links(BuildContext context) {
    final fg = AppColors.accentOn(context, widget.accent);
    return Padding(
      padding: EdgeInsets.only(top: 6.h),
      child: Wrap(
        alignment: WrapAlignment.center,
        spacing: 8.w,
        runSpacing: 8.h,
        children: <Widget>[
          for (final l in widget.links)
            Material(
              color: widget.accent.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(999),
              child: InkWell(
                key: ValueKey<String>('bh0812_link_${l.keyName}'),
                borderRadius: BorderRadius.circular(999),
                onTap: l.onTap,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 44),
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 8.h),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        Icon(l.icon, size: 16.sp, color: fg),
                        SizedBox(width: 6.w),
                        Flexible(
                          child: InterText(
                            text: l.label,
                            fontSize: 12.5.sp,
                            fontWeight: FontWeight.w700,
                            color: fg,
                          ),
                        ),
                        SizedBox(width: 2.w),
                        Icon(Icons.chevron_right_rounded, size: 16.sp, color: fg),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Sous-titre de l'en-tête : « 2 choses à faire » / « Tout est à jour ».
String hubHeaderSubtitle0812(Iterable<BookingModel> list, {required String role}) {
  // 661 — prestataire : + les propositions de prix qui attendent sa réponse
  // (lu dans l'Obx de l'en-tête : RxList réelle).
  final bool owner = hubIsOwner0812(role);
  final n = owner
      ? hubTodoCount0812(list, isOwner: true)
      : providerTodoCount661(list, ProviderApps661.appsFor(role));
  if (n <= 0) return 'bh0812_sub_none'.tr;
  if (n == 1) return 'bh0812_sub_todo_one'.tr;
  return 'bh0812_sub_todo_many'.tr.replaceAll('{n}', '$n');
}

/// Progression courte « Demande → Réservation → Promenade → Terminée » (§3).
class BookingProgress0812 extends StatelessWidget {
  final Hub0812Stage stage;
  final bool walk;
  final bool closed;
  final Color accent;

  const BookingProgress0812({
    super.key,
    required this.stage,
    required this.walk,
    required this.accent,
    this.closed = false,
  });

  @override
  Widget build(BuildContext context) {
    final labels = <String>[
      'bh0812_step_request'.tr,
      'bh0812_step_booking'.tr,
      walk ? 'bh0812_step_walk'.tr : 'bh0812_step_sit'.tr,
      'bh0812_step_done'.tr,
    ];
    final int current = stage.index;
    // 661 (PAM, 2e passe) — frise sobre : filet de 2 px, petits points,
    // l'accent du profil seulement pour ce qui est fait ; libellés discrets,
    // l'étape en cours en anthracite.
    final Color on = closed ? G662.muted(context) : U661.accentText(context, accent);
    final Color off = G662.line(context);
    final bool allDone = stage == Hub0812Stage.done;
    return Row(
      key: const ValueKey<String>('bh0812_progress'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        for (int i = 0; i < labels.length; i++)
          Expanded(
            child: Column(
              children: <Widget>[
                SizedBox(
                  height: 16,
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Container(
                          height: 2,
                          color: i == 0 ? Colors.transparent : (i <= current ? on : off),
                        ),
                      ),
                      Container(
                        width: i == current && !allDone ? 14 : 10,
                        height: i == current && !allDone ? 14 : 10,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: i < current || (i == current && allDone)
                              ? on
                              : G662.surface(context),
                          border: Border.all(
                            color: i <= current ? on : off,
                            width: i == current && !allDone ? 3.5 : 2,
                          ),
                        ),
                      ),
                      Expanded(
                        child: Container(
                          height: 2,
                          color: i == labels.length - 1
                              ? Colors.transparent
                              : (i < current ? on : off),
                        ),
                      ),
                    ],
                  ),
                ),
                SizedBox(height: 8.h),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: 2.w),
                  // 662 — « Réservatio / n » : un mot n'est jamais coupé, il
                  // se réduit (FittedBox) dans sa colonne.
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                    labels[i],
                    maxLines: 1,
                    softWrap: false,
                    textAlign: TextAlign.center,
                    style: T661.caption(context,
                            color: i == current ? U661.ink(context) : G662.muted(context))
                        .copyWith(
                      fontSize: 12,
                      fontWeight: i == current ? FontWeight.w600 : FontWeight.w500,
                    ),
                  ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
