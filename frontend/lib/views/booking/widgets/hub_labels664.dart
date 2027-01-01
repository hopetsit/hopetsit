// 664 (Daniel, 13/12 — cahier §4 et §5) — les TEXTES d'une carte de
// Réservations, dans l'ordre où l'œil les cherche : la date, le statut, qui,
// l'argent, l'action. Fonctions pures (hors `.tr`), partagées par la carte,
// l'accès « Action requise » et les tests.
//
//   · date : « Demain, lundi 14 décembre » puis « 10 h 30–11 h 30 · 1 h » ou
//     « Toute la journée » — aujourd'hui / demain au LIEU de la prestation ;
//   · statut : UN mot par étape, jamais répété dans la phrase. Trois états de
//     l'argent bien séparés : « Prix accepté » (rien n'est payé), « Confirmée »
//     + « Paiement confirmé », « Terminée » ;
//   · argent : le total côté propriétaire, le gain net côté prestataire ;
//   · action : un verbe concret (« Payer pour confirmer », « Répondre à la
//     demande », « Saisir le code »…).
// Les situations viennent toutes de `classifyHub0812`.
import 'package:get/get.dart';
import 'package:intl/intl.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart'
    show hubStatusText0812;
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/utils/de_nom667.dart';

String _lang664() => Get.locale?.languageCode ?? 'fr';

String _cap664(String s) => s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);

/// « Aujourd'hui » / « Demain » au lieu de la prestation, '' sinon.
String hubRelDay664(BookingModel b, {DateTime? now}) {
  switch (hubDaysAway664(b, now: now)) {
    case 0:
      return 'form663_s_today'.tr;
    case 1:
      return 'form663_s_tomorrow'.tr;
    default:
      return '';
  }
}

String _dayWithYear664(DateTime d) {
  final l = _lang664();
  try {
    return _cap664(DateFormat.yMMMEd(l).format(d));
  } catch (_) {
    return DateFormat.yMMMEd('en').format(d);
  }
}

/// Le jour (en grand) et l'heure (dessous) d'une carte. [withYear] : onglet
/// Historique, la date entière avec l'année au lieu de « demain ».
({String day, String time}) hubWhenLines664(
  BookingModel b, {
  DateTime? now,
  bool withYear = false,
}) {
  final String lang = _lang664();
  final DateTime? day = hubServiceDay664(b);
  if (day == null) return (day: 'resa664_no_date'.tr, time: '');
  final DateTime n = hubPlaceNow664(b, now: now);
  String dayLine(DateTime d) => withYear ? _dayWithYear664(d) : dayText663(d, n, lang);

  // Promenade à heure précise : « 10 h 30–11 h 30 · 1 h ».
  final span = walkSpanOfBooking663(b);
  if (span != null) {
    final DateTime start = hubStart664(b) ?? span.start;
    final String full = slotText663(start: start, durationMinutes: span.minutes, now: n, lang: lang);
    final int i = full.indexOf(' · ');
    return (day: dayLine(start), time: i < 0 ? '' : full.substring(i + 3));
  }

  // Garde de plusieurs jours : « Demain · 14 → 17 déc. » puis « 4 jours ».
  if (bookingMultiDay655(b)) {
    final String when = bookingWhen655(b);
    final int i = when.lastIndexOf(' · ');
    // 677 — la même flèche que partout (« 9 → 12 janv. ») ; la police des titres n'en a pas, la carte la prend dans Inter
    // (`hubDayStyle677`).
    final String range = i < 0 ? when : when.substring(0, i);
    final String days = i < 0 ? '' : when.substring(i + 3);
    final String rel = withYear ? '' : hubRelDay664(b, now: now);
    return (
      day: rel.isEmpty ? range : '$rel · $range',
      time: <String>[days, if (b.isDayOnly661) hubAllDayText664(b)].where((x) => x.isNotEmpty).join(' · '),
    );
  }

  // Un seul jour.
  String time = _cap664(hubDayTime664(b));
  final int? minutes = b.duration;
  if (hubIsWalk664(b) && minutes != null && minutes > 0 && minutes < 12 * 60) {
    time = <String>[time, durationText663(minutes, lang)].where((x) => x.isNotEmpty).join(' · ');
  }
  return (day: dayLine(day), time: time);
}

/// La pastille de statut d'une carte : une seule, un mot ou deux.
StatusLabel0912 hubCardStatus664(Hub0812State s, {required bool isOwner}) {
  switch (s.situation) {
    case Hub0812Situation.toPay:
      return isOwner
          ? StatusLabel0912(StatusKind0912.toPay, 'resa664_st_to_pay'.tr)
          : StatusLabel0912(StatusKind0912.accepted, 'resa664_st_price_ok'.tr);
    case Hub0812Situation.paymentFailed:
      return isOwner
          ? hubStatusLabels0912(s.situation, isOwner: true).first
          : StatusLabel0912(StatusKind0912.accepted, 'resa664_st_price_ok'.tr);
    case Hub0812Situation.refunded:
    case Hub0812Situation.refundPending:
      // Le remboursement concerne le propriétaire ; pour l'autre, c'est annulé.
      return hubStatusLabels0912(isOwner ? s.situation : Hub0812Situation.cancelled,
              isOwner: isOwner)
          .first;
    case Hub0812Situation.confirmed:
      return s.section == Hub0812Section.history
          ? StatusLabel0912(StatusKind0912.refused, 'resa664_st_past'.tr)
          : StatusLabel0912(StatusKind0912.paid, 'resa664_st_confirmed'.tr);
    default:
      return hubStatusLabels0912(s.situation, isOwner: isOwner).first;
  }
}

/// La phrase sous la pastille : qui doit agir et ce qui est attendu. '' quand
/// la pastille et le bouton disent déjà tout.
String hubCardPhrase664(BookingModel b, Hub0812State s, {required bool isOwner}) {
  final String other = hubFirstName0812(isOwner ? b.sitter.name : b.owner.name);
  String r(String k) => k.tr.nom667('{name}', other);
  switch (s.situation) {
    case Hub0812Situation.toPay:
      return isOwner ? '' : r('resa664_wait_pay');
    case Hub0812Situation.paymentFailed:
      return isOwner ? '' : r('resa664_wait_pay_again');
    case Hub0812Situation.requestPending:
      // Prestataire : « Nouvelle demande » + « Répondre à la demande » suffisent.
      return isOwner ? r('bh0812_o_request') : '';
    case Hub0812Situation.confirmed:
      return s.section == Hub0812Section.history ? 'resa664_past_sub'.tr : '';
    default:
      return statusDetail662(
        hubStatusText0812(b, s, isOwner: isOwner),
        hubCardStatus664(s, isOwner: isOwner).label,
      );
  }
}

/// La ligne d'argent : total du propriétaire, gain NET du prestataire, et si
/// c'est payé. '' quand le montant est inconnu ou ne sert plus (refusée,
/// expirée, annulée).
String hubMoneyLine664(BookingModel b, Hub0812State s, {required bool isOwner}) {
  final String currency = b.pricing?.currency ?? b.sitter.currency;
  String key;
  switch (s.situation) {
    case Hub0812Situation.cancelled:
    case Hub0812Situation.rejected:
    case Hub0812Situation.expired:
      return '';
    case Hub0812Situation.refunded:
    case Hub0812Situation.refundPending:
      if (!isOwner) return '';
      key = 'resa664_total';
    case Hub0812Situation.requestPending:
    case Hub0812Situation.toPay:
    case Hub0812Situation.paymentFailed:
      key = isOwner ? 'resa664_total' : 'resa664_net';
    case Hub0812Situation.done:
      key = isOwner ? 'resa664_total_paid' : 'resa664_net';
    default:
      key = isOwner ? 'resa664_paid_total' : 'resa664_paid_net';
  }
  double v;
  if (isOwner) {
    // Pas encore payé : le montant que le bouton « Payer » débite. Payé : le
    // total du dossier.
    final double due = BookingActions0812.payAmount(b);
    final double known = b.totalAmount ?? 0;
    v = key == 'resa664_total' ? (due > 0 ? due : known) : (known > 0 ? known : due);
  } else {
    final double total = b.totalAmount ?? b.pricing?.totalPrice ?? 0.0;
    v = b.pricing?.netAmount ?? b.pricing?.basePrice ?? (total > 0 ? total / 1.20 : 0.0);
  }
  if (v <= 0) return '';
  return key.tr.replaceAll('{amount}', CurrencyHelper.format(currency, v));
}

/// Le verbe concret de ce que la personne doit faire sur ce dossier ; ''
/// quand elle n'a rien à faire.
String hubActionLabel664(BookingModel b, Hub0812State s, {required bool isOwner}) {
  if (!s.needsAction) return '';
  switch (s.situation) {
    case Hub0812Situation.toPay:
      return 'resa664_a_pay'.tr;
    case Hub0812Situation.paymentFailed:
      return 'bh0812_a_retry_pay'.tr;
    case Hub0812Situation.requestPending:
      return 'resa664_a_answer_request'.tr;
    case Hub0812Situation.handoverDue:
      return (isOwner ? 'bh0812_a_show_code' : 'bh0812_a_enter_code').tr;
    case Hub0812Situation.pickupToConfirm:
      return 'v565_ho_btn_confirm_pickup'.tr;
    case Hub0812Situation.returnToConfirm:
      return 'bh0812_a_confirm_return'.tr;
    case Hub0812Situation.inProgress:
      return rdvReturnedLabel661(b);
    default:
      return '';
  }
}
