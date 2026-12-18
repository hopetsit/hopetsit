// 661 (Daniel, 10/12 — « demande → accord → paiement au plus simple », y
// compris côté GARDIEN et PROMENEUR ; défauts relevés par ZOE, phase 2) —
// SUIVI côté prestataire.
//
// Deux défauts réparés ici :
//   1. Une PROPOSITION DE PRIX du propriétaire qui attend la réponse du
//      prestataire n'était une action nulle part : « Réservations › À faire »
//      disait « Rien à faire · Tout est à jour », le badge de l'onglet restait
//      à 0 (donc l'ouverture « Automatique » allait sur la PawMap) et l'accueil
//      ne la signalait pas. Cause : la proposition vit sur la CANDIDATURE
//      (`GET /applications/my` → `priceOffer2211.offers`), alors que l'onglet,
//      le badge et la carte « À faire » ne lisaient que les RÉSERVATIONS
//      (`hubTodoCount0812`, `pickTodo661`). Elle compte désormais partout,
//      avec la même règle ([providerTodoCount661]).
//   2. Après « Accepter », la carte de « Mes candidatures » ne montrait plus
//      ni prix ni prochaine étape (« En attente » seul). Chaque état de la
//      candidature a maintenant : un statut, un prix (ce que la personne
//      TOUCHE), une prochaine étape, qui doit agir, et un bouton au plus
//      ([providerCandStep661]).
//
// Logique PURE (testée seule) + une petite réserve réactive
// ([ProviderApps661]) remplie par `GET /applications/my` (la même route que
// « Mes candidatures », aucune route nouvelle), relue au montage du menu, à
// l'arrivée sur l'onglet Réservations, à chaque notification de candidature
// ou de prix et après chaque réponse à un prix.
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/widgets/status0912.dart' show StatusKind0912;
import 'package:hopetsit/utils/de_nom667.dart';

// ───────────────────────────── états de la candidature ─────────────────────────────

/// Les étapes d'une candidature vues par le gardien / promeneur.
enum ProvStep661 {
  /// Envoyée, le propriétaire n'a encore rien fait.
  sent,

  /// Le propriétaire propose un autre prix : à TOI de répondre.
  offerReceived,

  /// Tu as accepté son prix : il peut te choisir et payer.
  offerAccepted,

  /// Tu as gardé ton prix : il peut te choisir à ton prix.
  offerDeclined,

  /// Il a retenu un autre profil (sans payer) : ta candidature reste ouverte.
  otherChosen,

  /// Pas retenue.
  rejected,

  /// Choisi(e) : le propriétaire doit payer.
  awaitingPayment,

  /// Payé : rendez-vous confirmé.
  confirmed,

  /// C'est l'heure : saisis le code.
  codeDue,

  /// L'animal est avec toi.
  inProgress,

  /// Retour signalé : le propriétaire doit confirmer.
  returnToConfirm,

  /// Terminée.
  done,

  /// Annulée / remboursée / expirée.
  cancelled,
}

/// Qui doit agir maintenant.
enum ProvWho661 { you, other, nobody }

/// Le bouton (au plus un) de la carte. [answer] = les DEUX boutons explicites
/// « Accepter » / « Refuser » de la proposition (c'est la réponse elle-même).
enum ProvAction661 { none, answer, openBooking, enterCode, payout }

/// Ce que montre une carte de candidature.
@immutable
class ProvCandView661 {
  const ProvCandView661({
    required this.step,
    required this.status,
    required this.price,
    required this.next,
    required this.who,
    required this.action,
    required this.actionLabel,
  });

  final ProvStep661 step;

  /// « Prix accepté : tu toucheras 6,67 € », « En attente de paiement »…
  final String status;

  /// « Tu toucheras 6,67 € » ('' quand il n'y a pas de prix à montrer).
  final String price;

  /// « Camille peut maintenant te choisir et payer. »
  final String next;
  final ProvWho661 who;
  final ProvAction661 action;

  /// Libellé du bouton ('' sans bouton ; pour [ProvAction661.answer] :
  /// « Répondre au prix », utilisé sur la carte « À faire »).
  final String actionLabel;

  /// « À toi d'agir » / « À Camille d'agir » / ''.
  String whoLabel(String name) {
    switch (who) {
      case ProvWho661.you:
        return 'suivi661_who_you'.tr;
      case ProvWho661.other:
        return 'suivi661_who_other'.tr.nom667('{name}', name);
      case ProvWho661.nobody:
        return '';
    }
  }
}

String _fmt661(String currency, double v) => CurrencyHelper.format(currency, v);

/// Montant net de la candidature (ce que le prestataire touche), '' inconnu.
String candNet661(MyApplication651 a) {
  if (a.net != null && a.net! > 0) return _fmt661(a.currency, a.net!);
  if (a.total != null && a.total! > 0) {
    final r = a.commissionRate >= 0 && a.commissionRate <= 1 ? a.commissionRate : 0.2;
    return _fmt661(a.currency, (a.total! / (1 + r) * 100).roundToDouble() / 100);
  }
  return '';
}

/// Prénom du propriétaire (repli traduit).
String candOwner661(MyApplication651 a) =>
    a.ownerFirstName.isNotEmpty ? a.ownerFirstName : 'ux651_owner_fallback'.tr;

/// La réservation liée à la candidature, lue dans la liste du contrôleur du
/// rôle (format complet de `/bookings/my`), sinon null.
BookingModel? bookingFor661(MyApplication651 a, Iterable<BookingModel> bookings) {
  if (a.bookingId.isEmpty) return null;
  for (final b in bookings) {
    if (b.id == a.bookingId) return b;
  }
  return null;
}

/// 663 (12/12/2026) — une proposition de prix du propriétaire attend la
/// réponse du prestataire : comme avant sur une candidature en attente, et
/// AUSSI sur une candidature déjà choisie tant que la réservation n'est pas
/// payée (le serveur 663 accepte la réponse et met la réservation au prix
/// accepté ; il refuse si un paiement est en cours ou fait). Pure.
bool offerToAnswer663(MyApplication651 a) {
  if (a.offer == null) return false;
  if (a.status == 'pending') return true;
  if (a.status != 'accepted') return false;
  final bp = a.bookingPaymentStatus;
  if (bp == 'paid' || bp == 'refunded' || bp == 'refund') return false;
  return !const <String>{
    'paid',
    'completed',
    'cancelled',
    'refunded',
    'rejected',
    'payment_failed',
  }.contains(a.bookingStatus);
}

/// Étape de la candidature. [booking] : la réservation liée si on l'a (les
/// étapes après le paiement en dépendent), sinon on lit le statut brut que la
/// candidature porte. Pure.
ProvStep661 provStep661(MyApplication651 a, {BookingModel? booking, DateTime? now}) {
  final ProvStep661 step = _provStepBase661(a, booking: booking, now: now);
  // 663 — déjà choisi(e), pas encore payé, et le propriétaire propose un
  // autre prix : c'est à TOI de répondre (avant, l'offre restait invisible).
  if (step == ProvStep661.awaitingPayment && offerToAnswer663(a)) {
    return ProvStep661.offerReceived;
  }
  return step;
}

ProvStep661 _provStepBase661(MyApplication651 a, {BookingModel? booking, DateTime? now}) {
  final st = a.status;
  if (st == 'rejected') return ProvStep661.rejected;
  if (st == 'accepted' || a.bookingId.isNotEmpty) {
    if (booking != null) {
      final s = classifyHub0812(booking, isOwner: false, now: now);
      switch (s.situation) {
        case Hub0812Situation.requestPending:
        case Hub0812Situation.toPay:
        case Hub0812Situation.paymentFailed:
          return ProvStep661.awaitingPayment;
        case Hub0812Situation.confirmed:
          return ProvStep661.confirmed;
        case Hub0812Situation.handoverDue:
          return ProvStep661.codeDue;
        case Hub0812Situation.pickupToConfirm:
        case Hub0812Situation.inProgress:
        case Hub0812Situation.disputed:
          return ProvStep661.inProgress;
        case Hub0812Situation.returnToConfirm:
          return ProvStep661.returnToConfirm;
        case Hub0812Situation.done:
          return ProvStep661.done;
        case Hub0812Situation.cancelled:
        case Hub0812Situation.rejected:
        case Hub0812Situation.refunded:
        case Hub0812Situation.refundPending:
        case Hub0812Situation.expired:
          return ProvStep661.cancelled;
      }
    }
    final bs = a.bookingStatus;
    final bp = a.bookingPaymentStatus;
    if (bs == 'cancelled' || bs == 'refunded' || bp == 'refunded' || bs == 'rejected') {
      return ProvStep661.cancelled;
    }
    if (bs == 'completed') return ProvStep661.done;
    if (bp == 'paid' || bs == 'paid') return ProvStep661.confirmed;
    return ProvStep661.awaitingPayment;
  }
  if (a.hasPendingOffer) return ProvStep661.offerReceived;
  if (a.otherChosen655) return ProvStep661.otherChosen;
  if (!a.minePrice665 && (a.lastOfferStatus == 'accepted' || a.negotiated)) return ProvStep661.offerAccepted;
  // 665 — répondre par mon prix refuse sa proposition : l'étape reste « envoyée, à mon prix ».
  if (a.minePrice665) return ProvStep661.sent;
  if (a.lastOfferStatus == 'declined') return ProvStep661.offerDeclined;
  return ProvStep661.sent;
}

/// Statut + prix + prochaine étape + qui agit + bouton. Pure (hors `.tr`).
ProvCandView661 providerCandStep661(
  MyApplication651 a, {
  BookingModel? booking,
  DateTime? now,
}) {
  final step = provStep661(a, booking: booking, now: now);
  final name = candOwner661(a);
  final net = candNet661(a);
  String r(String key) => key.tr.nom667('{name}', name).replaceAll('{amount}', net);
  final String price = net.isEmpty ? '' : r('suivi661_price_get');
  ProvCandView661 v(
    String status,
    String next,
    ProvWho661 who, {
    String price = '',
    ProvAction661 action = ProvAction661.none,
    String actionLabel = '',
  }) =>
      ProvCandView661(
        step: step,
        status: status,
        price: price,
        next: next,
        who: who,
        action: action,
        actionLabel: actionLabel,
      );

  switch (step) {
    case ProvStep661.sent:
      // 665 — c'est MON prix qui est proposé.
      if (a.minePrice665 && net.isNotEmpty) {
        return v(r('price665_st_mine'), r('price665_next_mine'), ProvWho661.other, price: price);
      }
      return v(r('suivi661_st_sent'), r('suivi661_next_sent'), ProvWho661.other, price: price);
    case ProvStep661.offerReceived:
      final o = a.offer!;
      final offerNet = _fmt661(o.currency, o.netFor(a.commissionRate));
      final until = o.expiresAt == null ? '' : _shortDate661(o.expiresAt!.toLocal());
      return v(
        'suivi661_st_offer'.tr.nom667('{name}', name),
        until.isEmpty
            ? 'suivi661_next_offer'.tr
            : _until661(until),
        ProvWho661.you,
        price: 'suivi661_price_offer'.tr.replaceAll('{amount}', offerNet),
        action: ProvAction661.answer,
        actionLabel: 'suivi661_answer_cta'.tr,
      );
    case ProvStep661.offerAccepted:
      // Le statut porte déjà le prix (« Prix accepté : tu toucheras 6,67 € »).
      return v(r('suivi661_st_price_ok'), r('suivi661_next_price_ok'), ProvWho661.other);
    case ProvStep661.offerDeclined:
      return v(r('suivi661_st_kept'), r('suivi661_next_kept'), ProvWho661.other, price: price);
    case ProvStep661.otherChosen:
      return v(r('suivi661_st_other'), r('suivi661_next_other'), ProvWho661.other, price: price);
    case ProvStep661.rejected:
      return v(r('suivi661_st_rejected'), r('suivi661_next_rejected'), ProvWho661.nobody);
    case ProvStep661.awaitingPayment:
      return v(r('suivi661_st_wait_pay'), r('suivi661_next_wait_pay'), ProvWho661.other,
          price: price);
    case ProvStep661.confirmed:
      return v(r('suivi661_st_confirmed'), r('suivi661_next_confirmed'), ProvWho661.nobody,
          price: price,
          action: ProvAction661.openBooking,
          actionLabel: 'suivi661_btn_rdv'.tr);
    case ProvStep661.codeDue:
      // 661 — même phrase que la carte de Réservations.
      return v(r('bh0812_p_handover'), r('suivi661_next_code'), ProvWho661.you,
          price: price,
          action: ProvAction661.enterCode,
          actionLabel: 'suivi661_btn_code'.tr);
    case ProvStep661.inProgress:
      return v(r('suivi661_st_in_progress'), r('suivi661_next_in_progress'), ProvWho661.you,
          price: price,
          action: ProvAction661.openBooking,
          actionLabel: 'suivi661_btn_rdv'.tr);
    case ProvStep661.returnToConfirm:
      // 661 — le prestataire a SIGNALÉ le retour ; c'est le propriétaire qui
      // confirme (avant : « Retour à confirmer », le mot du propriétaire).
      return v(r('bh0812_p_return_wait'), r('suivi661_next_return'), ProvWho661.other,
          price: price);
    case ProvStep661.done:
      return v(r('suivi661_st_done'), r('suivi661_next_done'), ProvWho661.nobody,
          price: net.isEmpty ? '' : r('suivi661_price_earned'),
          action: ProvAction661.payout,
          actionLabel: 'suivi661_btn_payout'.tr);
    case ProvStep661.cancelled:
      return v(r('suivi661_st_cancelled'), r('suivi661_next_cancelled'), ProvWho661.nobody);
  }
}

/// Pastille courte de l'étape : clé du mot + famille de couleur (grammaire
/// commune `status0912.dart` : jaune = à toi d'agir, rose = retenue / payée /
/// terminée, neutre = attente ou clos).
({String key, StatusKind0912 kind}) provPill661(ProvStep661 step) {
  switch (step) {
    case ProvStep661.sent:
    case ProvStep661.offerDeclined:
      return (key: 'suivi661_pill_sent', kind: StatusKind0912.sent);
    case ProvStep661.offerReceived:
      return (key: 'home661_todo_chip', kind: StatusKind0912.newRequest);
    case ProvStep661.offerAccepted:
      return (key: 'suivi661_pill_price_ok', kind: StatusKind0912.sent);
    case ProvStep661.otherChosen:
      return (key: 'suivi661_pill_wait', kind: StatusKind0912.sent);
    case ProvStep661.rejected:
      return (key: 'suivi661_pill_rejected', kind: StatusKind0912.refused);
    // 661 (Daniel 11/12) — après le choix, les MÊMES mots que Réservations
    // (grammaire `status0912`) : « Candidature acceptée », « Paiement
    // confirmé », « Code à saisir », « En cours », « Retour signalé », «
    // Terminée ».
    case ProvStep661.awaitingPayment:
      return (key: 'st0912_accepted', kind: StatusKind0912.awaitingPayment);
    case ProvStep661.confirmed:
      return (key: 'st0912_booking_paid', kind: StatusKind0912.paid);
    case ProvStep661.codeDue:
      // 661 (Daniel 11/12) — même mot que Réservations : « Code à saisir ».
      return (key: 'st0912_code_enter', kind: StatusKind0912.code);
    case ProvStep661.inProgress:
      return (key: 'st0912_in_progress', kind: StatusKind0912.info);
    case ProvStep661.returnToConfirm:
      return (key: 'st0912_return_wait', kind: StatusKind0912.sent);
    case ProvStep661.done:
      return (key: 'st0912_done', kind: StatusKind0912.done);
    case ProvStep661.cancelled:
      return (key: 'suivi661_pill_cancelled', kind: StatusKind0912.refused);
  }
}

/// « 12 déc. » (« Dec 12 », « 12월 12일 »…) dans la langue de l'app.
String _shortDate661(DateTime d) {
  final lang = Get.locale?.languageCode ?? 'fr';
  try {
    return DateFormat.MMMd(lang).format(d);
  } catch (_) {
    return DateFormat.MMMd('en').format(d);
  }
}

// ───────────────────────────── « À faire » + badge ─────────────────────────────

/// Les propositions de prix qui attendent la réponse du prestataire (la plus
/// proche de son échéance d'abord). Pure.
List<MyApplication651> pendingOffers661(Iterable<MyApplication651> apps) {
  // 663 — aussi sur une candidature déjà choisie et pas encore payée.
  final list = apps.where(offerToAnswer663).toList();
  list.sort((x, y) {
    final ex = x.offer!.expiresAt;
    final ey = y.offer!.expiresAt;
    if (ex == null && ey == null) return 0;
    if (ex == null) return 1;
    if (ey == null) return -1;
    return ex.compareTo(ey);
  });
  return list;
}

/// Badge de l'onglet Réservations côté prestataire : dossiers « À faire » +
/// propositions de prix en attente de SA réponse. Pure.
int providerTodoCount661(
  Iterable<BookingModel> bookings,
  Iterable<MyApplication651> apps, {
  DateTime? now,
}) =>
    hubTodoCount0812(bookings, isOwner: false, now: now) + pendingOffers661(apps).length;

/// Titre de la carte « À faire » d'une proposition : « Camille te propose
/// 6,67 € » (ce que le prestataire TOUCHERAIT). Pure (hors `.tr`).
String offerTodoTitle661(MyApplication651 a) {
  final o = a.offer!;
  return 'ux655_offer_title_net'
      .tr
      .nom667('{name}', candOwner661(a))
      .replaceAll('{amount}', _fmt661(o.currency, o.netFor(a.commissionRate)));
}

/// « Réponds avant le 12 déc. » (jamais « déc.. »).
String _until661(String date) =>
    'suivi661_next_offer_until'.tr.replaceAll('{date}', date).replaceAll('..', '.');

/// Sous-titre : « Au lieu de 5,00 € · Réponds avant le 12 déc ». Pure.
String offerTodoSub661(MyApplication651 a) {
  String bare(String x) {
    final t = x.trim();
    return t.endsWith('.') || t.endsWith('。') ? t.substring(0, t.length - 1) : t;
  }

  final parts = <String>[];
  final cur = candNet661(a);
  if (cur.isNotEmpty) parts.add(bare('ux655_offer_instead'.tr.replaceAll('{current}', cur)));
  final exp = a.offer!.expiresAt;
  if (exp != null) parts.add(bare(_until661(_shortDate661(exp.toLocal()))));
  return parts.join(' · ');
}

// ───────────────────────────── réserve réactive ─────────────────────────────

typedef ProviderAppsLoader661 = Future<List<Map<String, dynamic>>> Function();

/// Candidatures du prestataire connecté (rôle actif), pour l'onglet, le badge,
/// l'accueil et la PawMap. Lue par `GET /applications/my`.
class ProviderApps661 {
  ProviderApps661._();

  /// Liste du rôle [role] (vide tant que rien n'est chargé).
  static final RxList<MyApplication651> apps = <MyApplication651>[].obs;

  /// Rôle auquel [apps] appartient ('' = rien).
  static final RxString role = ''.obs;

  /// Tests : remplace l'appel serveur.
  static ProviderAppsLoader661? loaderForTest;

  static DateTime? _lastAt;
  static bool _busy = false;
  static bool _again = false;
  static final List<Worker> _workers = <Worker>[];

  static bool _isProvider(String r) => r == 'sitter' || r == 'walker';

  /// Propositions en attente pour [forRole] (vide si la réserve est à un
  /// autre rôle). À lire DANS un Obx : la lecture de [apps] et [role] est
  /// réactive.
  static List<MyApplication651> offersFor(String forRole) {
    final r = forRole.toLowerCase().trim();
    final cur = role.value;
    final list = apps.toList();
    if (!_isProvider(r) || cur != r) return const <MyApplication651>[];
    return pendingOffers661(list);
  }

  /// Toutes les candidatures de [forRole] (vide sinon). Réactif.
  static List<MyApplication651> appsFor(String forRole) {
    final r = forRole.toLowerCase().trim();
    final cur = role.value;
    final list = apps.toList();
    if (!_isProvider(r) || cur != r) return const <MyApplication651>[];
    return list;
  }

  /// Écrit une liste déjà lue (écran « Mes candidatures », carte de l'accueil) :
  /// pas de second appel serveur.
  static void put(String forRole, List<MyApplication651> list) {
    final r = forRole.toLowerCase().trim();
    if (!_isProvider(r)) return;
    role.value = r;
    apps.assignAll(list);
    _lastAt = DateTime.now();
  }

  /// Vide la réserve (connexion, changement de profil).
  static void reset() {
    apps.clear();
    role.value = '';
    _lastAt = null;
  }

  /// Relit `GET /applications/my` pour [forRole]. [minGap] : pas de relecture
  /// si la dernière a moins de cet âge. Jamais bloquant, jamais d'erreur
  /// affichée (l'écran « Mes candidatures » garde son message d'erreur).
  static Future<void> refresh(String forRole, {Duration minGap = Duration.zero}) async {
    final r = forRole.toLowerCase().trim();
    if (!_isProvider(r)) return;
    final last = _lastAt;
    if (minGap > Duration.zero &&
        last != null &&
        role.value == r &&
        DateTime.now().difference(last) < minGap) {
      return;
    }
    if (_busy) {
      _again = true;
      return;
    }
    _busy = true;
    try {
      final loader = loaderForTest ??
          (Get.isRegistered<SitterRepository>()
              ? Get.find<SitterRepository>().getMyApplicationsRaw
              : null);
      if (loader == null) return;
      final raw = await loader();
      put(r, raw.map((m) => MyApplication651.fromJson(m)).toList());
    } catch (e) {
      debugPrint('[SUIVI661] lecture des candidatures impossible : $e');
    } finally {
      _busy = false;
    }
    if (_again) {
      _again = false;
      await refresh(r);
    }
  }

  /// Relit à chaque notification de candidature / prix et après chaque
  /// réponse à un prix. [currentRole] donne le rôle actif au moment voulu.
  static void ensureWorkers(String Function() currentRole) {
    if (_workers.isNotEmpty) return;
    void again(_) => unawaited(refresh(currentRole()));
    _workers
      ..add(ever<int>(myApplicationsPing651, again))
      ..add(ever<int>(priceOfferAnswered655, again));
  }

  @visibleForTesting
  static void resetForTest() {
    reset();
    loaderForTest = null;
    _busy = false;
    _again = false;
    for (final w in _workers) {
      w.dispose();
    }
    _workers.clear();
  }
}
