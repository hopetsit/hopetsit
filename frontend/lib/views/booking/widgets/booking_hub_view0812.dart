// Réservations, page commune aux 3 rôles : les trois vues et leurs cartes.
//
// 664 (Daniel, 13/12 — cahier §4 et §5) :
//   · trois vues FIXES (BookingSegmentedTabs, pas de glissement — préférence
//     de Daniel) au lieu de quatre onglets : Rendez-vous (toujours ouverte en
//     premier), Demandes, Historique. Le chiffre d'un onglet = les gestes
//     attendus dans cette vue, jamais un total ;
//   · « Action requise » en haut de Rendez-vous, seulement s'il y a quelque
//     chose à faire ;
//   · Demandes : « À toi d'agir » d'abord, puis « En attente de l'autre
//     personne », puis l'accès « Mes candidatures » / « Mes demandes » ;
//   · carte : la date en premier, le statut, la personne et l'animal,
//     l'argent, UNE action ; le reste est dans la fiche ;
//   · chaque vue garde sa position de défilement ; un rafraîchissement ne
//     remet jamais le squelette de chargement à la place d'une page déjà lue.
// Rangement : `booking_hub0812.dart` (pur) ; textes : `hub_labels664.dart` ;
// candidats et candidatures : `hub_requests664.dart` ; gestes :
// `booking_actions0812.dart` (appels existants).
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:hopetsit/utils/care677.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/booking/handover/handover_kit667.dart' show hoName667, hoPet667, hoService677, hoWith667;
import 'package:hopetsit/views/booking/widgets/hub_change667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667;
import 'package:hopetsit/views/shared/availability_calendar_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart';
import 'package:hopetsit/views/booking/widgets/hub_requests664.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/views/payment/money_open0812.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart'
    show MyApplications651Screen;
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/widgets/code_soon672.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/cand_banner655.dart'
    show
        OwnerReach655,
        heroReachLine655,
        loadOwnerReach655,
        ownerReach655,
        ownerReachLoaded655,
        ownerReachSummary655;
import 'package:hopetsit/widgets/paw_tab_bar.dart' show pawTabBarTotalHeight;
import 'package:hopetsit/widgets/pay_due655.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/todo_card661.dart' show openOfferAnswer661, refreshTodo661;
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show openMainTab;
import 'package:hopetsit/views/meet667/meet_home667.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/views/meet667/rebook667.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/de_nom667.dart';

bool hubIsOwner0812(String role) => role != 'sitter' && role != 'walker';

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

/// La date d'un dossier sur UNE ligne (accueil, fiche, paiement) : « Demain ·
/// Toute la journée », « 27 déc. 2026 · 20 h », « Aujourd'hui · 19 h 45–20 h 45 ».
String hubWhenLabel0812(BookingModel b, {DateTime? now}) {
  // 663 (G2 + D2 du contrôle de ZOE) — une promenade à heure précise s'écrit partout pareil (accueil, Réservations,
  // fiche, paiement) : « Aujourd'hui · 19 h 45–20 h 45 », « Sam. 19 déc. · 9 h–10 h » ; passe minuit : « Aujourd'hui ·
  // 23 h–0 h (dim. 13 déc.) », plus « 12 → 13 déc. · 2 jours » ni « sam. 12 déc. 2026 · 19 h 45 ».
  // 664 — jour et « aujourd'hui / demain » au LIEU de la prestation.
  final walk = hubWalkSlot664(b, now: now);
  if (walk.isNotEmpty) return walk;
  final String rel = hubRelDay664(b, now: now);
  final bool multi = bookingMultiDay655(b);
  final String full = bookingWhen655(b);
  final String day = rel.isEmpty ? full : (multi ? '$rel · $full' : rel);
  if (multi) return day;
  final String slot = hubDayTime664(b);
  if (slot.isEmpty) return day;
  return day.isEmpty ? slot : '$day · $slot';
}

/// Texte du statut, propre au rôle (§3).
String hubStatusText0812(BookingModel b, Hub0812State s, {required bool isOwner}) {
  final other = hubFirstName0812(isOwner ? b.sitter.name : b.owner.name);
  final pet = hubPetName0812(b);
  String r(String key) => key.tr
      .nom667('{name}', other)
      .nom667('{pet}', pet.isNotEmpty ? pet : anyPet677(isOwner: isOwner));
  switch (s.situation) {
    case Hub0812Situation.requestPending:
      return r(isOwner ? 'bh0812_o_request' : 'bh0812_p_request');
    case Hub0812Situation.toPay:
      return r(isOwner ? 'bh0812_o_to_pay' : 'bh0812_p_to_pay');
    case Hub0812Situation.paymentFailed:
      return r(isOwner ? 'bh0812_o_pay_failed' : 'bh0812_p_pay_failed');
    case Hub0812Situation.confirmed:
      // 664 — ancien dossier rangé : la remise n'a jamais été enregistrée.
      return r(s.section == Hub0812Section.history ? 'resa664_past_sub' : 'bh0812_confirmed');
    case Hub0812Situation.handoverDue:
      if (isOwner) return r('bh0812_o_handover');
      // 664 — sans heure choisie, ce n'est pas « l'heure », c'est le jour.
      return r(b.isDayOnly661 ? 'resa664_p_handover_day' : 'bh0812_p_handover');
    case Hub0812Situation.pickupToConfirm:
      return r('bh0812_o_pickup_confirm');
    case Hub0812Situation.inProgress:
      if (isOwner) return r('bh0812_o_in_progress');
      return r(hubIsWalk664(b)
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
      return r(hubServiceDay664(b) == null ? 'resa664_expired_undated' : 'bh0812_expired');
  }
}

/// Phrase d'explication de la fiche (sous-étape, « que se passe-t-il ? »).
String hubNextText0812(BookingModel b, Hub0812State s, {required bool isOwner}) {
  final other = hubFirstName0812(isOwner ? b.sitter.name : b.owner.name);
  final pet = hubPetName0812(b);
  String r(String key) => key.tr
      .nom667('{name}', other)
      .nom667('{pet}', pet.isNotEmpty ? pet : anyPet677(isOwner: isOwner));
  switch (s.situation) {
    case Hub0812Situation.requestPending:
      return r(isOwner ? 'bh0812_n_o_request' : 'bh0812_n_p_request');
    case Hub0812Situation.toPay:
      return r(isOwner ? 'bh0812_n_o_to_pay' : 'bh0812_n_p_to_pay');
    case Hub0812Situation.paymentFailed:
      return r(isOwner ? 'bh0812_n_o_pay_failed' : 'bh0812_n_p_to_pay');
    case Hub0812Situation.confirmed:
      if (s.section == Hub0812Section.history) return r('resa664_past_next');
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
      return s.needsAction ? const Color(0xFFE63131) : accent;
    case Hub0812Situation.done:
      return const Color(0xFF078A3C);
    case Hub0812Situation.refunded:
    case Hub0812Situation.refundPending:
      return const Color(0xFF2B6AFD);
    case Hub0812Situation.cancelled:
    case Hub0812Situation.rejected:
    case Hub0812Situation.expired:
      return G662.toneAt(accent, 0.45, 0.42);
    case Hub0812Situation.disputed:
      return const Color(0xFFE63131);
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
          // 667 — la fenêtre « Retour de Rex » : la règle, puis le geste.
          await BookingActions0812.ownerReturn667(context, b, accent: accent);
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
    case Hub0812Situation.returnToConfirm:
      // 667 — « Attente » : où en est le retour, quand part le versement.
      return Hub0812Action('ho667_follow'.tr, Icons.account_balance_wallet_outlined,
          () => openReturnStatus667(b, role: role),
          primary: false, keyPrefix: 'ho667_status_');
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

/// 667 — la pose de Rex d'un dossier (une par carte, guide des maquettes) :
/// suivi en cours = GPS, terminé = patte levée, sinon la pose du profil. Pure.
RexPose667 hubRex667(Hub0812State s, String role) => switch (s.situation) {
      Hub0812Situation.inProgress || Hub0812Situation.pickupToConfirm => RexPose667.gps,
      Hub0812Situation.done || Hub0812Situation.returnToConfirm => RexPose667.happy,
      _ => rexOf667(role),
    };

/// Carte d'un dossier : la date, le statut, qui, l'argent, l'action.
class BookingHubCard0812 extends StatelessWidget {
  final BookingModel booking;
  final String role;
  final Color accent;
  final void Function(BookingModel) openDetail;
  final DateTime? now;

  const BookingHubCard0812({
    super.key,
    required this.booking,
    required this.role,
    required this.accent,
    required this.openDetail,
    this.now,
  });

  @override
  Widget build(BuildContext context) {
    final bool isOwner = hubIsOwner0812(role);
    final b = booking;
    final s = classifyHub0812(b, isOwner: isOwner, now: now);
    final Hub664View view = hubViewOf664(s);
    final when = hubWhenLines664(b, now: now, withYear: view == Hub664View.history);
    final StatusLabel0912 status = hubCardStatus664(s, isOwner: isOwner);
    final String phrase = hubCardPhrase664(b, s, isOwner: isOwner);
    final String money = hubMoneyLine664(b, s, isOwner: isOwner);
    final String code =
        s.situation == Hub0812Situation.confirmed ? rdvCodeOpensText661(b, now: now) : '';
    final pets = bookingPets655(b.pets);
    final String petLine = hubPetLine0812(b);
    final String otherName = (isOwner ? b.sitter.name : b.owner.name).trim();
    final String service = hoService677(b);
    // 677 — « Garde · chez le gardien ». La demande à laquelle répondre écrit déjà « Chez toi » sous l'animal : le nom seul.
    final String serviceAt = hubIsWalk664(b) ? service : careLabelOfBooking677(b, viewerIsOwner: isOwner);
    final action = hubPrimaryAction0812(context, b, s,
        role: role, accent: accent, openDetail: openDetail);
    final String concrete = hubActionLabel664(b, s, isOwner: isOwner);
    // Rien à faire sur un rendez-vous : toujours « Voir le rendez-vous ».
    final String actionLabel = concrete.isNotEmpty
        ? concrete
        : (view == Hub664View.meetings && !action.primary ? 'bh0812_a_see'.tr : action.label);

    final bool seeLink = view == Hub664View.meetings && action.primary;
    // 667 — maquette `Demandes` : ce qu'on attend de MOI se lit dans le panneau
    // (« 134,40 € à régler », « Garde · 4 jours »), la personne s'écrit d'ici.
    final bool ask = (isOwner && (s.situation == Hub0812Situation.toPay || s.situation == Hub0812Situation.paymentFailed)) ||
        (!isOwner && s.situation == Hub0812Situation.requestPending);
    final double due = ask && isOwner ? BookingActions0812.payAmount(b) : 0;
    final List<String> bits = when.time.split(' · ');
    final String length = bookingMultiDay655(b) || bits.length > 1 ? (bookingMultiDay655(b) ? bits.first : bits.last) : '';
    final String hours = hubIsWalk664(b) && bits.length > 1 ? bits.first : '';
    final String breed = pets.isEmpty ? '' : pets.first.breed.trim();
    final Widget askPanel = Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(14, 14, 10, 14),
      decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(22)),
      child: Row(
        children: <Widget>[
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                KeyedSubtree(
                  key: ValueKey<String>('bh0812_status_${b.id}'),
                  child: Text(
                    (s.situation == Hub0812Situation.toPay
                            ? 'dem667_accepted'.tr
                            : (isOwner ? status.label : 'dem667_new'.tr))
                        .toUpperCase(),
                    key: ValueKey<String>('st0912_chip_${status.kind.name}'),
                    style: pop667(size: 11.5, weight: FontWeight.w700, color: D667.onTint(context, accent), height: 1.3, letterSpacing: 0.1),
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  due > 0
                      ? 'dem667_to_pay'.tr.replaceAll('{amount}', CurrencyHelper.format(b.pricing?.currency ?? b.sitter.currency, due))
                      : (isOwner ? serviceAt : <String>[service, length].where((x) => x.isNotEmpty).join(' · ')),
                  key: ValueKey<String>('dem667_title_${b.id}'),
                  style: T661.title(context, 20),
                ),
                const SizedBox(height: 4),
                CareText677(
                  isOwner
                      ? (hubIsWalk664(b) ? 'dem667_confirm_walk' : 'dem667_confirm_sit').tr
                      : <String>[when.day, hours].where((x) => x.isNotEmpty).join(' · '),
                  style: T661.body(context, color: D667.onTint(context, accent)).copyWith(fontSize: 14.5, fontWeight: FontWeight.w600),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Rex667(hubRex667(s, role), size: 80),
        ],
      ),
    );
    final bool receiptLink = isOwner && s.situation == Hub0812Situation.done;
    final Rebook667? again = receiptLink ? Rebook667.of(b) : null;

    // 667 — petite case d'icône teintée du rôle devant le code et l'argent.
    Widget line(IconData icon, String text, {Key? key}) => Padding(
          key: key,
          padding: const EdgeInsets.only(top: 10),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Container(
                width: 30,
                height: 30,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: D667.tint(context, accent),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, size: 17, color: D667.onTint(context, accent)),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(top: 5),
                  child: Text(text, style: T661.bodyStrong(context).copyWith(fontSize: 14.5)),
                ),
              ),
            ],
          ),
        );

    // 667 — pilule du kit (dégradé du rôle / teinte pâle) ; même clé, même
    // libellé, même icône, même appel, même « en cours » qu'avant.
    final Widget button = ResaAction667(
      key: ValueKey<String>('${action.keyPrefix}${b.id}'),
      label: actionLabel,
      icon: action.icon,
      accent: accent,
      primary: action.primary,
      onPressed: action.run,
    );

    return BookingCard(
      key: ValueKey<String>('bh0812_card_${b.id}'),
      accent: accent,
      margin: const EdgeInsets.only(bottom: D667.gap),
      // Un lien (zone d'appui de 44) porte déjà son propre espace en bas.
      padding: EdgeInsets.fromLTRB(5, 5, 5, ask ? 8 : (seeLink || receiptLink ? 4 : D667.pad)),
      onTap: () => openDetail(b),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          // 672 (Daniel, 21/12) — « Code disponible demain dès 9 h » AU-DESSUS de la carte, au dégradé du rôle.
          if (code.isNotEmpty)
            CodeSoon672(
              key: ValueKey<String>('rdv661_card_code_${b.id}'),
              text: code,
              accent: accent,
              compact: true,
              margin: const EdgeInsets.only(bottom: 6),
            ),
          // 667 — maquettes : panneau teinté du profil, Rex à droite (une pose
          // par carte). La date et le statut ne changent ni de mots ni de clé.
          if (ask) askPanel else Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(14, 14, 10, 14),
            decoration: BoxDecoration(
              color: D667.tint(context, accent),
              borderRadius: BorderRadius.circular(22),
            ),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      // 1. La date, puis l'heure ou « Toute la journée ».
                      KeyedSubtree(
                        key: ValueKey<String>('bh0812_when_${b.id}'),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            CareText677(when.day, style: hubDayStyle677(T661.title(context, 18))),
                            if (when.time.isNotEmpty) ...<Widget>[
                              const SizedBox(height: 2),
                              Text(when.time,
                                  style: T661.body(context, color: D667.onTint(context, accent))
                                      .copyWith(fontSize: 14.5, fontWeight: FontWeight.w600)),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 10),
                      // 2. Le statut : un seul mot-clé.
                      KeyedSubtree(
                        key: ValueKey<String>('bh0812_status_${b.id}'),
                        child: HubStatusPill664(status: status),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Rex667(hubRex667(s, role), size: 80),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: D667.pad - 5),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
          if (phrase.isNotEmpty) ...<Widget>[
            const SizedBox(height: 12),
            Text(phrase, style: T661.bodyStrong(context).copyWith(fontSize: 14.5)),
          ],
          const SizedBox(height: 14),
          // 3. L'animal et l'autre personne.
          Row(
            children: <Widget>[
              if (pets.isNotEmpty)
                PetThumbStack655(pets: pets, size: 44, color: accent)
              else
                PetSpeciesArt655(category: '', size: 44, color: accent),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    CareText677(
                      ask
                          ? hoWith667(hoPet667(b, isOwner: isOwner), hoName667(b, isOwner: isOwner))
                          : (serviceAt != service ? serviceAt : <String>[service, petLine].where((x) => x.isNotEmpty).join(' · ')),
                      style: T661.bodyStrong(context).copyWith(fontSize: 15.5),
                    ),
                    // 677 — « Garde · chez le gardien » a sa ligne, l'animal la suivante (jamais « · Corgi » seul dessous).
                    if (!ask && serviceAt != service && petLine.isNotEmpty) ...<Widget>[
                      const SizedBox(height: 2),
                      Text(petLine, style: G662.secondary(context).copyWith(fontSize: 14.5)),
                    ],
                    if (ask) ...<Widget>[
                      const SizedBox(height: 2),
                      KeyedSubtree(
                        key: ValueKey<String>('bh0812_when_${b.id}'),
                        child: CareText677(
                          (isOwner
                                  ? <String>[when.day, bookingMultiDay655(b) ? length : when.time]
                                  : <String>[breed, rdvPlaceOf667(b)])
                              .where((x) => x.isNotEmpty)
                              .join(' · '),
                          style: G662.secondary(context).copyWith(fontSize: 14.5),
                        ),
                      ),
                    ] else if (otherName.isNotEmpty) ...<Widget>[
                      const SizedBox(height: 2),
                      Text('rdv661_with'.tr.nom667('{name}', otherName),
                          style: G662.secondary(context).copyWith(fontSize: 14.5)),
                    ],
                  ],
                ),
              ),
            ],
          ),
          // 4. Le code et l'argent.
          // 672 — le code : bandeau en tête de la carte (plus ici).
          // (Le total à régler est déjà le titre de la carte.)
          if (money.isNotEmpty && !(ask && due > 0))
            line(Icons.payments_rounded, money, key: ValueKey<String>('resa664_money_${b.id}')),
          if (s.situation == Hub0812Situation.toPay)
            PayDue655(
              key: ValueKey<String>('pay655_due_card_${b.id}'),
              payLater: b.payLater,
              provider: !isOwner,
              color: accent,
              padding: const EdgeInsets.only(top: 8),
            ),
          if (ask) ...<Widget>[
            const SizedBox(height: 12),
            Container(height: 1, color: D667.line(context, accent)),
            InkWell(
              key: ValueKey<String>('dem667_write_${b.id}'),
              borderRadius: BorderRadius.circular(14),
              onTap: () => unawaited(BookingActions0812.openChat(context, b, role: role)),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 52),
                child: Row(
                  children: <Widget>[
                    Icon(Icons.chat_bubble_outline_rounded, size: 22, color: D667.accent(context, accent)),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Text('c0812_write_to'.tr.nom667('{name}', hoName667(b, isOwner: isOwner)),
                          style: T661.bodyStrong(context).copyWith(fontSize: 15)),
                    ),
                    Icon(Icons.chevron_right_rounded, size: 22, color: D667.soft(context)),
                  ],
                ),
              ),
            ),
          ],
          SizedBox(height: ask ? 6 : 14),
          // 5. L'action. Étape nouvelle : halo UNE fois, puis contour fixe.
          if (s.needsAction && action.primary)
            HaloOnce0912(
              haloKey: '${b.id}:${s.situation.name}:${isOwner ? 'o' : 'p'}',
              color: accent,
              radius: U661.rButton,
              child: button,
            )
          else
            button,
          // Maquette : modifier les dates ou le prix (demande publiée, pas payée).
          if (ask && isOwner)
            Obx(() {
              ownerReachLoaded655.value; // 668 — toujours un observable lu, même sans candidatures
              final app = appOfBooking667(b.id);
              if (app == null || (app.postId ?? '').isEmpty) return const SizedBox.shrink();
              return Center(
                child: Link662(
                  key: ValueKey<String>('dem667_change_${b.id}'),
                  label: 'dem667_change'.tr,
                  color: G662.deep(context),
                  onTap: () => unawaited(openHubChange667(context, b, app, accent: accent)),
                ),
              );
            }),
          if (ask && !isOwner)
            Center(
              child: Link662(
                key: ValueKey<String>('dem667_availability_${b.id}'),
                label: 'act667_availability'.tr,
                color: G662.deep(context),
                onTap: () => unawaited(Get.to(() => const AvailabilityCalendarScreen())),
              ),
            ),
          // Le rendez-vous reste à un appui quand le bouton fait autre chose.
          if (seeLink)
            Center(
              child: Link662(
                key: ValueKey<String>('resa664_see_${b.id}'),
                label: 'bh0812_a_see'.tr,
                color: G662.deep(context),
                onTap: () => openDetail(b),
              ),
            ),
          // 667 — pendant la garde, le code du retour reste à un appui (jamais
          // écrit sur la carte).
          if (isOwner && s.situation == Hub0812Situation.inProgress && (b.handoverCode ?? '').isNotEmpty)
            Center(
              child: Link662(
                key: ValueKey<String>('ret667_code_${b.id}'),
                label: 'bh0812_a_show_code'.tr,
                icon: Icons.vpn_key_rounded,
                color: G662.deep(context),
                onTap: () => unawaited(BookingActions0812.showHandoverCode(context, b, accent: accent, isReturn: true)),
              ),
            ),
          // 661 — fin du parcours côté propriétaire : le reçu, à côté de l'avis.
          if (receiptLink)
            Wrap(
              alignment: WrapAlignment.center,
              runAlignment: WrapAlignment.center,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 14,
              children: <Widget>[
                Link662(
                  key: ValueKey<String>('rdv661_receipt_${b.id}'),
                  label: 'rdv661_see_receipt'.tr,
                  icon: Icons.receipt_long_rounded,
                  color: G662.deep(context),
                  onTap: () => openPaymentsAndReceipts(),
                ),
                // 667 — « Réserver à nouveau », prérempli, tarifs du jour.
                if (again != null)
                  Link662(
                    key: ValueKey<String>('rebook667_${b.id}'),
                    label: 'act667_rebook_short'.tr,
                    icon: Icons.replay_rounded,
                    color: G662.deep(context),
                    onTap: () => unawaited(openRebook667(again)),
                  ),
              ],
            ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Accès vers un autre écran (« Mes candidatures », « Paiements et factures »).
class Hub0812Link {
  final String keyName;
  final String label;
  final IconData icon;
  final VoidCallback onTap;
  const Hub0812Link(this.keyName, this.label, this.icon, this.onTap);
}

/// Page « Réservations » (corps) : les trois vues. Le Scaffold et l'en-tête
/// restent dans `booking_hub_page0812.dart`.
class BookingHubView0812 extends StatefulWidget {
  final String role;
  final Color accent;
  final RxList<BookingModel> bookings;
  final RxBool isLoading;
  final RxString lastError;
  final Future<void> Function() onRefresh;
  final void Function(BookingModel) openDetail;

  /// Accès en bas de « Demandes » : « Mes candidatures » (prestataire), « Mes
  /// demandes » (propriétaire). Nulle part ailleurs.
  final List<Hub0812Link> links;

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
  });

  @override
  State<BookingHubView0812> createState() => _BookingHubView0812State();
}

class _BookingHubView0812State extends State<BookingHubView0812> {
  Hub664View _view = Hub664View.meetings;

  /// Une lecture a déjà réussi : plus jamais le squelette à la place
  /// d'une page (il clignotait à chaque relecture d'un compte sans dossier).
  bool _ready = false;

  /// Combien de candidatures envoyées on montre avant « Mes candidatures ».
  static const int _kSentShown = 3;

  static const Map<Hub664View, IconData> _icons = <Hub664View, IconData>{
    Hub664View.meetings: Icons.event_available_rounded,
    Hub664View.requests: Icons.forum_rounded,
    Hub664View.history: Icons.history_rounded,
  };

  static Hub664View _viewOf(String v) =>
      Hub664View.values.firstWhere((x) => x.name == v, orElse: () => Hub664View.meetings);

  bool get _isOwner => hubIsOwner0812(widget.role);
  Worker? _asked;

  @override
  void dispose() {
    _asked?.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    unawaited(PreMeetStore667.loadMine()); // 667 — rencontres gratuites
    // 667 — « Voir l'historique » depuis l'écran du versement.
    void asked(String? v) {
      if (v == null || !mounted) return;
      hubViewRequest667.value = null;
      _show(_viewOf(v));
    }

    _asked = ever<String?>(hubViewRequest667, asked);
    if (hubViewRequest667.value != null) WidgetsBinding.instance.addPostFrameCallback((_) => asked(hubViewRequest667.value));
    if (_isOwner) {
      // Candidats reçus et demandes en ligne : d'ordinaire déjà lus par
      // l'accueil ; sinon (ouverture directe sur Réservations) on les lit ici.
      try {
        if (!Get.isRegistered<ApplicationsController>()) Get.put(ApplicationsController());
      } catch (_) {/* sans dépôt (test) : la page vit sans candidats */}
      if (!ownerReachLoaded655.value) unawaited(loadOwnerReach655());
    }
  }

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      // Lecture directe des observables (règle GetX : jamais via un Builder).
      final List<BookingModel> all = widget.bookings.toList();
      final bool loading = widget.isLoading.value;
      final String error = widget.lastError.value;
      final List<MyApplication651> apps = _isOwner
          ? const <MyApplication651>[]
          : ProviderApps661.appsFor(widget.role);
      final List<ApplicationModel> received =
          _isOwner && Get.isRegistered<ApplicationsController>()
              ? Get.find<ApplicationsController>().applications.toList()
              : const <ApplicationModel>[];
      final String? online = _isOwner
          ? heroReachLine655(Map<String, OwnerReach655>.of(ownerReach655),
              loaded: ownerReachLoaded655.value, summary: ownerReachSummary655.value)
          : null;
      if (!loading && error.isEmpty) _ready = true;

      final g = groupHub664(all, isOwner: _isOwner);
      final offers = pendingOffers661(apps);
      final cands = hubCandGroups664(received);
      final actions =
          hubActions664(isOwner: _isOwner, groups: g, offers: offers, candidates: cands);
      final data = _HubData664(
        groups: g,
        offers: offers,
        candidates: cands,
        sent: hubSentApps664(apps, all),
        online: online ?? '',
        actions: actions,
        meets: PreMeetStore667.enabled.value
            ? meetsForRole667(PreMeetStore667.mine.toList(), widget.role)
            : const <PreMeet667>[],
        meetOn: PreMeetStore667.enabled.value,
      );
      final bool empty = all.isEmpty && apps.isEmpty && received.isEmpty;

      return Column(
        children: <Widget>[
          // 667 — onglets FIXES à parts égales, pilule en dégradé du rôle.
          ResaTabs667(
            values: <String>[for (final v in Hub664View.values) v.name],
            selected: _view.name,
            label: (v) => 'resa664_tab_$v'.tr,
            icon: (v) => _icons[_viewOf(v)]!,
            accent: widget.accent,
            counts: <String, int>{
              for (final v in Hub664View.values)
                v.name: actions.where((a) => a.view == v).length +
                    // 667 — une rencontre à laquelle il faut répondre.
                    (v == Hub664View.meetings ? data.meets.where((m) => m.myTurn).length : 0),
            },
            onSelected: (v) => _show(_viewOf(v)),
          ),
          Expanded(
            child: loading && empty && !_ready
                ? ResaLoading667(accent: widget.accent)
                : error.isNotEmpty && empty
                    ? ResaError667(message: error, accent: widget.accent, onRetry: () => _refresh664())
                    : _list(context, data),
          ),
        ],
      );
    });
  }

  void _show(Hub664View v) {
    if (v != _view) setState(() => _view = v);
  }

  Widget _list(BuildContext context, _HubData664 d) {
    final List<Widget> children = switch (_view) {
      Hub664View.meetings => _meetings(context, d),
      Hub664View.requests => _requests(context, d),
      Hub664View.history => _history(context, d),
    };
    return RefreshIndicator(
      color: widget.accent,
      onRefresh: _refresh664,
      child: ListView(
        // Une position de défilement PAR vue, retrouvée au retour.
        key: PageStorageKey<String>('resa664_list_${_view.name}'),
        physics: const AlwaysScrollableScrollPhysics(),
        // Le menu flottant et sa patte, qui dépasse au milieu, ne couvrent
        // jamais le dernier bouton.
        padding: EdgeInsets.fromLTRB(
            D667.gutter, 8, D667.gutter, pawTabBarTotalHeight(appBottomInset(context)) + 12),
        children: children,
      ),
    );
  }

  Widget _card(BookingModel b) => BookingHubCard0812(
        booking: b,
        role: widget.role,
        accent: widget.accent,
        openDetail: widget.openDetail,
      );

  Widget _empty(Hub664View v, {String? ctaLabel, VoidCallback? onCta}) => ResaEmpty667(
        key: ValueKey<String>('resa664_empty_${v.name}'),
        embedded: true,
        icon: _icons[v]!,
        rex: rexOf667(widget.role),
        accent: widget.accent,
        title: 'resa664_empty_${v.name}_t'.tr,
        subtitle: (v == Hub664View.requests
                ? (_isOwner ? 'resa664_empty_requests_o' : 'resa664_empty_requests_p')
                : 'resa664_empty_${v.name}_s')
            .tr,
        ctaLabel: ctaLabel,
        onCta: onCta,
      );

  /// Rendez-vous : « Action requise », les missions en cours, puis la suite.
  List<Widget> _meetings(BuildContext context, _HubData664 d) {
    final g = d.groups;
    return <Widget>[
      if (d.actions.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: HubActionAccess664(
            key: const ValueKey<String>('resa664_action_access'),
            actions: d.actions,
            onTap: () => _openActions(context, d.actions),
          ),
        ),
      if (g.ongoing.isNotEmpty) ...<Widget>[
        HubSectionTitle664(text: 'bh0812_pinned'.tr, first: true),
        for (final b in g.ongoing) _card(b),
      ],
      // 667 — « Rencontres gratuites » : leur propre titre, sans montant ni code.
      if (d.meets.isNotEmpty) ...<Widget>[
        HubSectionTitle664(
          key: const ValueKey<String>('meet667_section'),
          text: 'meet667_section'.tr,
          first: g.ongoing.isEmpty,
        ),
        ...meetCards667(d.meets, widget.accent),
      ],
      if (g.upcoming.isNotEmpty) ...<Widget>[
        if (g.ongoing.isNotEmpty || d.meets.isNotEmpty) HubSectionTitle664(text: 'resa664_sec_upcoming'.tr),
        for (final b in g.upcoming) _card(b),
      ],
      if (g.noMeeting && d.meets.isEmpty)
        _empty(
          Hub664View.meetings,
          // 667 — toujours une sortie utile (maquette « Sans réservation »).
          ctaLabel: 'resa664_see_requests'.tr,
          onCta: () => _show(Hub664View.requests),
        ),
    ];
  }

  /// Demandes : à toi d'agir, puis ce qui attend l'autre personne (avec qui
  /// doit faire quoi), puis l'accès aux candidatures / demandes.
  List<Widget> _requests(BuildContext context, _HubData664 d) {
    final g = d.groups;
    final choose = d.candidates.where((c) => !c.waits).toList();
    final asked = d.candidates.where((c) => c.waits).toList();
    final sent = d.sent.take(_kSentShown).toList();
    final bool todo = g.requestsTodo.isNotEmpty || d.offers.isNotEmpty || choose.isNotEmpty;
    final bool waiting = g.requestsWaiting.isNotEmpty || asked.isNotEmpty || sent.isNotEmpty;
    Widget candCard(HubCandGroup664 c) => HubCandCard664(
          key: ValueKey<String>('resa664_cand_${c.target.postId}'),
          group: c,
          accent: widget.accent,
          onTap: () => _openCandidates(context, c),
        );
    return <Widget>[
      if (todo) ...<Widget>[
        HubSectionTitle664(text: 'resa664_sec_you'.tr, first: true),
        for (final b in g.requestsTodo) _card(b),
        // 661 — « Camille te propose 6,67 € » · « Répondre à l'offre ».
        for (final a in d.offers)
          HubOfferCard664(
            key: ValueKey<String>('suivi661_hub_offer_${a.id}'),
            app: a,
            accent: widget.accent,
            onTap: () => _openOffer(a),
          ),
        for (final c in choose) candCard(c),
      ],
      if (waiting) ...<Widget>[
        HubSectionTitle664(text: 'resa664_sec_other'.tr, first: !todo),
        for (final b in g.requestsWaiting) _card(b),
        for (final c in asked) candCard(c),
        for (final a in sent)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: HubSentApp664(
              key: ValueKey<String>('resa664_sent_${a.id}'),
              app: a,
              onTap: () => openOfferAnswer661(a, role: widget.role),
            ),
          ),
      ],
      if (!todo && !waiting) _empty(Hub664View.requests),
      // 667 — proposer une rencontre : on choisit la personne dans ses messages.
      if (d.meetOn && (todo || waiting))
        Padding(
          padding: const EdgeInsets.only(top: 4, bottom: 10),
          child: HubRow664(
            key: const ValueKey<String>('meet667_row'),
            icon: Icons.handshake_outlined,
            title: 'meet667_eyebrow'.tr,
            sub: 'meet667_row_sub'.tr,
            onTap: () => openMainTab(1),
          ),
        ),
      for (final l in widget.links)
        Padding(
          padding: const EdgeInsets.only(top: 4, bottom: 10),
          child: HubRow664(
            key: ValueKey<String>('bh0812_link_${l.keyName}'),
            icon: l.icon,
            title: l.label,
            sub: _isOwner
                ? d.online
                : (d.sent.length > _kSentShown
                    ? 'resa664_more_sent'.tr.replaceAll('{n}', '${d.sent.length}')
                    : ''),
            onTap: l.onTap,
          ),
        ),
    ];
  }

  /// Historique : un titre par mois, puis « Réserver à nouveau ».
  List<Widget> _history(BuildContext context, _HubData664 d) {
    final List<BookingModel> l = d.groups.history;
    if (l.isEmpty) {
      return <Widget>[
        _empty(
          Hub664View.history,
          ctaLabel: 'resa667_see_meetings'.tr,
          onCta: () => _show(Hub664View.meetings),
        ),
      ];
    }
    final List<Widget> out = <Widget>[];
    String month = '';
    for (int i = 0; i < l.length; i++) {
      final String m = hubMonth667(l[i]);
      if (m.isNotEmpty && m != month) out.add(HubSectionTitle664(text: m, first: i == 0));
      month = m;
      out.add(_card(l[i]));
    }
    // La dernière personne avec qui tout s'est bien terminé.
    final BookingModel? last = _isOwner
        ? l.firstWhereOrNull((b) =>
            classifyHub0812(b, isOwner: true).situation == Hub0812Situation.done && Rebook667.of(b) != null)
        : null;
    final Rebook667? again = last == null ? null : Rebook667.of(last);
    if (again != null && again.providerName.isNotEmpty) {
      out.add(Padding(
        padding: const EdgeInsets.only(top: 4, bottom: 14),
        child: RexCard667(
          key: const ValueKey<String>('rebook667_card'),
          accent: widget.accent,
          onTap: () => unawaited(openRebook667(again)),
          panel: RexPanel667(
            accent: widget.accent,
            eyebrow: '',
            title: 'act667_rebook'.tr.nom667('{name}', hubFirstName0812(again.providerName)),
            pose: RexPose667.happy,
            lines: <RexLine667>[
              RexLine667(<String>[
                hoService677(last!),
                hubPetLine0812(last),
              ].where((x) => x.isNotEmpty).join(' · ')),
            ],
          ),
        ),
      ));
    }
    return out;
  }

  /// « Action requise » : une seule → son dossier ; plusieurs → Demandes, où
  /// elles sont en tête. Plusieurs remises le même jour (toutes dans
  /// Rendez-vous, déjà sous les yeux) : la première.
  Future<void> _openActions(BuildContext context, List<HubAction664> actions) async {
    final bool inRequests = actions.any((a) => a.view == Hub664View.requests);
    if (actions.length > 1 && inRequests) {
      _show(Hub664View.requests);
      return;
    }
    final HubAction664 a = actions.first;
    switch (a.kind) {
      case HubActionKind664.booking:
        widget.openDetail(a.booking!);
      case HubActionKind664.offer:
        await _openOffer(a.offer!);
      case HubActionKind664.candidates:
        await _openCandidates(context, a.group!);
    }
  }

  /// « Mes candidatures », la candidature mise en avant, puis relecture : la
  /// carte s'efface dès que la réponse est donnée.
  Future<void> _openOffer(MyApplication651 a) async {
    await Get.to(() => MyApplications651Screen(role: widget.role, highlightId: a.id));
    await refreshTodo661(widget.role);
  }

  /// La feuille des candidats de CETTE demande, puis relecture.
  Future<void> _openCandidates(BuildContext context, HubCandGroup664 c) async {
    await PostCandidatesSheet.show(
      context: context,
      postId: c.target.postId,
      highlightApplicationId: c.target.highlightId,
    );
    await refreshTodo661(widget.role);
  }

  /// Tirer pour rafraîchir : les réservations, et ce qui nourrit Demandes
  /// (candidatures du prestataire ; candidats et demandes du propriétaire).
  Future<void> _refresh664() async {
    await Future.wait<void>(<Future<void>>[
      widget.onRefresh(),
      PreMeetStore667.loadMine(),
      if (!_isOwner) ProviderApps661.refresh(widget.role),
      if (_isOwner && Get.isRegistered<ApplicationsController>())
        Get.find<ApplicationsController>().loadApplications(),
      if (_isOwner) loadOwnerReach655(),
    ]);
  }
}

/// 677 — le style d'un titre qui porte une plage de dates : Poppins n'a pas de flèche, celle d'Inter la remplace (au lieu
/// de celle, imprévisible, du téléphone).
TextStyle hubDayStyle677(TextStyle s) => s.copyWith(fontFamilyFallback: <String>[
      if (GoogleFonts.inter(fontWeight: FontWeight.w700).fontFamily case final String inter) inter,
      ...?s.fontFamilyFallback,
    ]);

/// « Décembre 2026 », au jour de la prestation ('' sans date). Pure.
String hubMonth667(BookingModel b) {
  final DateTime? d = hubServiceDay664(b);
  if (d == null) return '';
  final String lang = (Get.locale ?? const Locale('fr')).languageCode;
  final String s = DateFormat.yMMMM(lang).format(d);
  return s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);
}

/// Tout ce que la page montre, déjà rangé.
class _HubData664 {
  final Hub664Groups groups;
  final List<MyApplication651> offers;
  final List<HubCandGroup664> candidates;
  final List<MyApplication651> sent;

  /// « 12 gardiens prévenus · 0 candidat » ('' = aucune demande en ligne).
  final String online;
  final List<HubAction664> actions;
  const _HubData664({
    required this.groups,
    required this.offers,
    required this.candidates,
    required this.sent,
    required this.online,
    required this.actions,
    this.meets = const <PreMeet667>[],
    this.meetOn = false,
  });

  /// 667 — rencontres gratuites (jamais mêlées aux prestations).
  final List<PreMeet667> meets;
  final bool meetOn;

  bool get hasRequests =>
      groups.requestsTodo.isNotEmpty ||
      groups.requestsWaiting.isNotEmpty ||
      offers.isNotEmpty ||
      candidates.isNotEmpty ||
      sent.isNotEmpty ||
      online.isNotEmpty;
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
