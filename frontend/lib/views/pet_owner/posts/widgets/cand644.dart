// 644 (BOB, 22/11/2026) — page des candidats du propriétaire : les quatre
// corrections publiées le 22/11 sur le site (`OwnerCandidatesPay3110.tsx`,
// `lib/cand3110.ts`) et le serveur (`priceOffer2211.js`, `payLater2211.js`),
// portées dans l'app :
//   · « Proposer mon prix » (si `priceOffer2211View.canOffer`) ;
//   · « Lui parler avant de réserver » + 4 messages prêts ;
//   · « Réserver <prénom>, payer plus tard » (si `payLater2211View.canReserve`) ;
//   · ordre « confiance d'abord » + « Plus loin de chez toi ».
// Ici : les coupe-circuits, la logique PURE (testée par test/app644_test.dart)
// et les blocs d'interface posés dans `post_candidates_sheet.dart`.
// Aucun prix n'est calculé dans l'app : tout vient du serveur.
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'dart:async';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show RenderAbstractViewport;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:intl/intl.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/utils/de_nom667.dart';

// ───────────────────────────── coupe-circuits ─────────────────────────────
// `flutter build … --dart-define=PRICE_OFFER_644=false` masque la nouveauté.
// OWNER_CANDIDATES_644=false coupe les quatre nouveautés propriétaire d'un coup.

/// Les nouveautés 644 de la page des candidats (interrupteur général).
const bool kOwnerCandidates644 = bool.fromEnvironment(
  'OWNER_CANDIDATES_644',
  defaultValue: true,
);

/// « Proposer mon prix ».
const bool kPriceOffer644 = bool.fromEnvironment(
  'PRICE_OFFER_644',
  defaultValue: true,
);

/// « Lui parler avant de réserver » + messages prêts (éteint : « Écrire à … » d'avant).
const bool kTalkBefore644 = bool.fromEnvironment(
  'TALK_BEFORE_644',
  defaultValue: true,
);

/// « Réserver (prénom), payer plus tard ».
const bool kPayLater644 = bool.fromEnvironment(
  'PAY_LATER_644',
  defaultValue: true,
);

/// Ordre « photo, identité, distance, prix » + « Plus loin de chez toi »
/// (éteint : ordre du build 628, PawBoost puis ordre du serveur).
const bool kCandOrder644 = bool.fromEnvironment(
  'CAND_ORDER_644',
  defaultValue: true,
);

/// 655 (PAM, 05/12) — petite carte des candidats en haut de la feuille
/// (`cand655.dart`). `--dart-define=CAND_MAP_655=false` la retire.
const bool kCandMap655 = bool.fromEnvironment(
  'CAND_MAP_655',
  defaultValue: true,
);

/// 655 — liste courte : une ligne repliée par candidat, dépliée en place.
/// `--dart-define=CAND_LIST_655=false` rend les cartes complètes d'avant.
const bool kCandList655 = bool.fromEnvironment(
  'CAND_LIST_655',
  defaultValue: true,
);

/// 655 — bandeau d'accueil « N gardiens ont répondu » (visages, bouton pleine
/// largeur) + portée `reach0512`. `--dart-define=CAND_BANNER_655=false` rend
/// le bandeau d'avant.
const bool kCandBanner655 = bool.fromEnvironment(
  'CAND_BANNER_655',
  defaultValue: true,
);

/// 663 (contrôle de ZOE, G7 — décision de BOB d'après le cahier de Daniel :
/// « La base reste le prix publié par le propriétaire… 6 € → 8 € ») — ce
/// que l'on tape dans « Propose ton prix » : `base` (défaut) = le prix POUR
/// LE PRESTATAIRE, comme à la publication ; l'app ajoute les frais de service
/// et envoie le TOTAL au serveur, qui ne change pas.
/// `--dart-define=OFFER_BASE_663=total` remet la saisie du total frais compris.
const String kOfferBase663 = String.fromEnvironment(
  'OFFER_BASE_663',
  defaultValue: 'base',
);
bool get _offerBaseDefault663 =>
    kOfferBase663.trim().toLowerCase() != 'total';

/// Réglages effectifs. Les tests peuvent en forcer un (`Flags644.priceOffer = false`).
class Flags644 {
  Flags644._();
  static bool priceOffer = kOwnerCandidates644 && kPriceOffer644;
  static bool talkBefore = kOwnerCandidates644 && kTalkBefore644;
  static bool payLater = kOwnerCandidates644 && kPayLater644;
  static bool order = kOwnerCandidates644 && kCandOrder644;
  static bool candMap = kOwnerCandidates644 && kCandMap655;
  static bool compactList = kOwnerCandidates644 && kCandList655;
  static bool homeBanner = kCandBanner655;

  /// 663 (G7) — le champ « Propose ton prix » demande le prix pour le
  /// prestataire (vrai), ou le total frais compris comme avant (faux).
  static bool offerBase = _offerBaseDefault663;

  static void reset() {
    priceOffer = kOwnerCandidates644 && kPriceOffer644;
    talkBefore = kOwnerCandidates644 && kTalkBefore644;
    payLater = kOwnerCandidates644 && kPayLater644;
    order = kOwnerCandidates644 && kCandOrder644;
    candMap = kOwnerCandidates644 && kCandMap655;
    compactList = kOwnerCandidates644 && kCandList655;
    homeBanner = kCandBanner655;
    offerBase = _offerBaseDefault663;
  }
}

// ───────────────────────────── logique pure ─────────────────────────────

/// Au-delà de cette distance, un candidat à une promenade ou à une visite
/// passe sous « Plus loin de chez toi » (site : `FAR_KM_2211`).
const int kFarKm644 = 10;
const Set<String> _nearServices644 = <String>{'dog_walking', 'home_visit'};

bool _pending644(ApplicationModel a) =>
    a.status.toLowerCase().trim() == 'pending';
bool _accepted644(ApplicationModel a) => const <String>[
  'accepted',
  'agreed',
].contains(a.status.toLowerCase().trim());

/// Total affichable (serveur), sinon null : jamais un total absent, nul,
/// indicatif, périmé ou inférieur au tarif unitaire (site : `totalOf3110`).
double? candidateTotalValue644(ApplicationModel a) {
  final p = a.pricing;
  if (p == null || p.stale || p.indicative) return null;
  final t = p.totalPrice;
  if (t == null || !(t > 0)) return null;
  final rate = p.appliedRate;
  if (rate != null && rate > 0 && t + 0.001 < rate) return null;
  return t;
}

/// Devise de la candidature (celle du prix du serveur, sinon celle du candidat).
String candidateCurrency644(ApplicationModel a) {
  final c = (a.pricing?.currency ?? '').trim();
  if (c.isNotEmpty) return c.toUpperCase();
  return a.sitter.currency.isNotEmpty ? a.sitter.currency.toUpperCase() : 'EUR';
}

/// Le candidat a-t-il une photo de profil ? (site : `hasPhoto2211`).
bool hasPhoto644(ApplicationModel a) => a.sitter.avatar.url.trim().isNotEmpty;

/// « Plus loin de chez toi » : seulement pour une promenade ou une visite à
/// domicile (service de la candidature, sinon ceux de la demande : tous de ce
/// type), à PLUS de 10 km. Distance inconnue = proche. Personne n'est masqué.
bool isFar644(ApplicationModel a, int? km, List<String>? postServices) {
  final services = a.serviceType.isNotEmpty
      ? <String>[a.serviceType]
      : (postServices ?? const <String>[]);
  if (services.isEmpty || !services.every(_nearServices644.contains))
    return false;
  return km != null && km > kFarKm644;
}

/// Réservé « payer plus tard », pas encore payé : `accepted` + échéance en cours.
bool isHeld644(ApplicationModel a) =>
    _accepted644(a) &&
    a.payLater?.status == 'waiting' &&
    a.payLater?.deadline != null;

/// Ordre de la page (site : `sortCandidates3110`, « confiance d'abord ») :
/// 1) le candidat de la notification ; 2) promenade / visite : les candidats à
/// plus de 10 km après tous les autres ; 3) PawBoost actif (règle de l'app,
/// build 628, gardée au-dessus du reste) ; 4) le plus proche (05/12, distance
/// inconnue en dernier) ; 5) photo ; 6) identité vérifiée ; 7) le moins cher (total
/// inconnu en dernier) ; 8) ordre du serveur (tri stable).
/// [kmOf] donne la distance arrondie d'un candidat (null = inconnue).
List<ApplicationModel> sortCandidates644(
  Iterable<ApplicationModel> items, {
  required int? Function(ApplicationModel a) kmOf,
  String? highlightId,
  List<String>? postServices,
}) {
  final list = items.toList();
  final idx = <String, int>{
    for (var i = 0; i < list.length; i++) list[i].id: i,
  };
  final km = <String, int?>{for (final a in list) a.id: kmOf(a)};
  final focus = (highlightId ?? '').isEmpty ? null : highlightId;
  int flag(bool first) => first ? 0 : 1;
  list.sort((x, y) {
    final fx = flag(focus != null && x.id == focus),
        fy = flag(focus != null && y.id == focus);
    if (fx != fy) return fx - fy;
    final dx = isFar644(x, km[x.id], postServices) ? 1 : 0;
    final dy = isFar644(y, km[y.id], postServices) ? 1 : 0;
    if (dx != dy) return dx - dy;
    final bx = flag(x.sitter.isBoosted), by = flag(y.sitter.isBoosted);
    if (bx != by) return bx - by;
    // 05/12 (BOB, ordre de Daniel : « classe-les par km, les plus près d'abord ») — la
    // distance avant la photo et l'identité vérifiée (même règle que le site).
    final kx = km[x.id], ky = km[y.id];
    if (kx != ky) {
      if (kx == null) return 1;
      if (ky == null) return -1;
      return kx - ky;
    }
    final px = flag(hasPhoto644(x)), py = flag(hasPhoto644(y));
    if (px != py) return px - py;
    final vx = flag(x.sitter.identityVerified),
        vy = flag(y.sitter.identityVerified);
    if (vx != vy) return vx - vy;
    final tx = candidateTotalValue644(x), ty = candidateTotalValue644(y);
    if (tx != ty) {
      if (tx == null) return 1;
      if (ty == null) return -1;
      return tx.compareTo(ty);
    }
    return (idx[x.id] ?? 0) - (idx[y.id] ?? 0);
  });
  return list;
}

/// Candidat AVANT lequel poser l'intertitre « Plus loin de chez toi » : le 1er
/// « plus loin » (hors candidat de la notification), seulement s'il reste au
/// moins un candidat proche. '' = pas d'intertitre.
String firstFarId644(
  List<ApplicationModel> sorted, {
  required int? Function(ApplicationModel a) kmOf,
  String? highlightId,
  List<String>? postServices,
}) {
  bool far(ApplicationModel a) => isFar644(a, kmOf(a), postServices);
  final f = sorted.firstWhereOrNull(
    (a) => a.id != (highlightId ?? '') && far(a),
  );
  if (f == null || !sorted.any((a) => !far(a))) return '';
  return f.id;
}

/// Montant saisi → nombre (virgule ou point), null si illisible ou ≤ 0.
double? parseAmount644(String raw) {
  final s = raw.trim().replaceAll(',', '.').replaceAll(RegExp(r'[^0-9.]'), '');
  if (s.isEmpty) return null;
  final v = double.tryParse(s);
  if (v == null || !v.isFinite || !(v > 0)) return null;
  return (v * 100).round() / 100;
}

String _money644(String currency, double v) =>
    CurrencyHelper.format(currency, v);

/// Message d'erreur de « Proposer mon prix » selon le code du serveur.
String offerErrorText644(
  String code, {
  double? min,
  double? max,
  required String currency,
  double? current,
}) {
  // 661 — hausse permise : deux refus de plus (même montant, au-dessus du plafond).
  if (code == 'OFFER_SAME') {
    return (current != null && current > 0)
        ? 'cand661_offer_err_same'.tr.replaceAll('{price}', _money644(currency, current))
        : 'cand661_offer_err_same_noprice'.tr;
  }
  if (code == 'OFFER_TOO_HIGH') {
    return max != null
        ? 'cand661_offer_err_too_high'.tr.replaceAll('{max}', _money644(currency, max))
        : 'cand644_offer_err'.tr;
  }
  final low = min != null
      ? 'cand644_offer_err_low'.tr.replaceAll('{min}', _money644(currency, min))
      : 'cand644_offer_err'.tr;
  final high = max != null
      ? 'cand644_offer_err_high'.tr.replaceAll(
          '{max}',
          _money644(currency, max),
        )
      : 'cand644_offer_err'.tr;
  switch (code) {
    case 'OFFER_TOO_LOW':
      return low;
    case 'OFFER_NOT_LOWER':
      return high;
    case 'OFFER_LIMIT':
      return 'cand644_offer_err_limit'.tr;
    default:
      return 'cand644_offer_err'.tr;
  }
}

/// 655 — table E de l'audit ZOE : un message par code ET raison du serveur,
/// avec le prénom, le prix actuel et l'échéance quand on les connaît.
String offerErrorText655(
  String code, {
  String reason = '',
  required String name,
  required String currency,
  double? min,
  double? max,
  double? price,
  DateTime? deadline,
}) {
  final String p = (price != null && price > 0)
      ? _money644(currency, price)
      : '';
  String t(String key) => key.tr
      .nom667('{name}', name)
      .replaceAll('{price}', p)
      .replaceAll('{date}', deadline != null ? heldDate644(deadline) : '')
      .replaceAll(
        '{example}',
        _money644(currency, (min != null && min > 0) ? min.ceilToDouble() : 20),
      );
  switch (code) {
    case 'OFFER_TOO_LOW':
    case 'OFFER_NOT_LOWER':
    case 'OFFER_SAME':
    case 'OFFER_TOO_HIGH':
      return offerErrorText644(code, min: min, max: max, currency: currency, current: price);
    case 'OFFER_INVALID':
      return t('cand655_oe_invalid');
    case 'OFFER_LIMIT':
      if (reason == 'pending') {
        return t(
          deadline != null ? 'cand655_oe_pending' : 'cand655_oe_pending_nodate',
        );
      }
      if (reason == 'negotiated') {
        return t(
          p.isNotEmpty
              ? 'cand655_oe_negotiated'
              : 'cand655_oe_negotiated_noprice',
        );
      }
      return t(p.isNotEmpty ? 'cand655_oe_max' : 'cand655_oe_max_noprice');
    case 'DATES_REQUIRED':
      return t('cand655_oe_dates');
    case 'OFFER_NO_PRICE':
      if (reason == 'no_dates') return t('cand655_oe_dates');
      return t(
        reason == 'price_outdated'
            ? 'cand655_oe_outdated'
            : 'cand655_oe_noprice',
      );
    case 'OFFER_REQUEST_CLOSED':
      // 663 — le serveur dit pourquoi : créneau terminé (« past » = ancien
      // nom), demande déjà payée avec quelqu'un d'autre ; sinon fermée.
      if (reason == 'slot_over' || reason == 'past') {
        return t('prix663_oe_slot_over');
      }
      if (reason == 'reserved') return t('prix663_oe_reserved');
      return t('cand655_oe_closed');
    case 'OFFER_ALREADY_PAID':
      return t('prix663_oe_paid');
    case 'OFFER_PAYMENT_IN_PROGRESS':
      return t('prix663_oe_paying');
    case 'OFFER_NOT_PENDING':
      return t('cand655_oe_notpending');
    case 'BLOCKED':
      return t('cand655_oe_blocked');
    case 'OFFER_DISABLED':
      return t('cand655_oe_disabled');
    case 'NOT_FOUND':
    case 'FORBIDDEN':
    case 'INVALID_ID':
      return t('cand655_oe_gone');
    default:
      // Réseau, 5xx, code inconnu : rien n'est parti.
      return t('cand655_oe_network');
  }
}

/// Contrôle local AVANT l'envoi (mêmes bornes que le serveur, qui tranche) :
/// renvoie le code d'erreur, ou '' si le montant peut partir.
///
/// 661 — `canRaise` (serveur) : la hausse est permise jusqu'à `max`
/// (= `maxAmount`), le montant doit seulement différer du total actuel
/// `current`. Sans `canRaise`, règle d'avant : strictement sous `max`.
String offerLocalCheck644(
  double? amount, {
  double? min,
  double? max,
  bool canRaise = false,
  double? current,
}) {
  if (amount == null) return 'OFFER_TOO_LOW';
  if (canRaise && max != null) {
    if (current != null && (amount - current).abs() < 0.005) return 'OFFER_SAME';
    if (amount > max + 0.0001) return 'OFFER_TOO_HIGH';
    if (min != null && amount < min) return 'OFFER_TOO_LOW';
    return '';
  }
  if (max != null && amount >= max) return 'OFFER_NOT_LOWER';
  if (min != null && amount < min) return 'OFFER_TOO_LOW';
  return '';
}

/// 661 — bornes de « Proposer un autre prix » lues dans la vue du serveur.
/// `raise` vrai : hausse ET baisse entre `min` et `max` ; sinon (ancien
/// serveur, ou `canRaise` faux) : baisse seule, `max` = total actuel. Pure.
({bool raise, double? min, double? max, double? current}) offerBounds661(
  ApplicationModel a,
) {
  final o = a.priceOffer;
  final double? current = o?.currentTotal ?? candidateTotalValue644(a);
  final bool raise = o != null && o.canRaise && o.maxAmount != null && o.maxAmount! > 0;
  return (
    raise: raise,
    min: o?.minAmount,
    max: raise ? o.maxAmount : current,
    current: current,
  );
}

/// 661 — ce que toucherait le prestataire pour un TOTAL proposé `amount`.
/// Même formule que le serveur (`negotiatedPricing`, priceOffer2211.js) :
/// net = total ÷ (1 + taux), taux de commission INCHANGÉ, lu sur le prix
/// actuel (total ÷ base − 1), sinon `platformFeePercentage`, sinon 20 %.
/// Won et yen arrondis à l'unité. Pure ; null si le montant est vide.
double? offerNet661(ApplicationModel a, double? amount) =>
    offerSplit663(a, amount)?.base;

// ───────────────────── 663 — proposer un autre prix ─────────────────────
// Cahier de Daniel du 12/12/2026 (section 4). Le serveur reçoit et garde le
// TOTAL à payer, frais compris. Depuis le contrôle de ZOE (G7), on TAPE le
// prix pour le prestataire (même base qu'à la publication) et l'app en tire
// le total ([offerTotalFromBase663]). Tout ce qui suit est PUR (testé par
// test/prix663_test.dart) et tolère un serveur plus ancien (vue sans `v663`).

/// 663 — le serveur parle le contrat 663 pour cette candidature.
bool isV663(ApplicationModel a) => a.priceOffer?.v663 == true;

/// 663 — candidat déjà CHOISI et pas encore payé (candidature acceptée, vue
/// `phase: 'chosen'`). Toujours faux avec un serveur plus ancien.
bool isChosen663(ApplicationModel a) =>
    _accepted644(a) && isV663(a) && a.priceOffer!.phase == 'chosen';

/// 663 — la candidature peut porter une proposition : en attente, ou déjà
/// choisie et pas encore payée.
bool offerable663(ApplicationModel a) => _pending644(a) || isChosen663(a);

/// 663 — « Proposer un autre prix » peut être montré pour ce candidat (avant
/// OU après le choix) : le serveur le permet et la candidature s'y prête.
bool canOffer663(ApplicationModel a, {bool tbd = false}) =>
    Flags644.priceOffer &&
    offerable663(a) &&
    !tbd &&
    candidateTotalValue644(a) != null &&
    a.priceOffer?.canOffer == true;

/// 663 — taux de commission d'une candidature : celui que dit le serveur
/// (`rate`), sinon lu sur le prix actuel (total ÷ base − 1), sinon
/// `platformFeePercentage`, sinon 20 %. Jamais modifié par une proposition.
double offerRate663(ApplicationModel a) {
  final double? r = a.priceOffer?.rate;
  if (r != null && r >= 0 && r <= 1) return r;
  final p = a.pricing;
  final double? t = p?.totalPrice, b = p?.basePrice;
  if (t != null && b != null && b > 0 && t >= b) return t / b - 1;
  final double? pct = p?.platformFeePercentage;
  if (pct != null && pct >= 0 && pct <= 100) return pct / 100;
  return 0.20;
}

/// 663 — décomposition d'un TOTAL proposé, identique au serveur
/// (`negotiatedPricing`) : prestation = arrondi(total ÷ (1 + taux)), frais =
/// total − prestation. Au centime ; à l'unité pour le won et le yen.
/// null si le montant est vide. « 6 € → 8 € » à 20 % : 6,67 + 1,33 = 8,00.
({double base, double fee, double total})? offerSplit663(
  ApplicationModel a,
  double? amount,
) {
  if (amount == null || !amount.isFinite || !(amount > 0)) return null;
  final String cur = candidateCurrency644(a);
  final bool unit = cur == 'KRW' || cur == 'JPY';
  double rd(double v) =>
      unit ? v.roundToDouble() : (v * 100 + 1e-9).round() / 100;
  final double total = rd(amount);
  final double base = rd(total / (1 + offerRate663(a)));
  return (base: base, fee: rd(total - base), total: total);
}

// ── 663 (G7) — on tape le prix POUR LE PRESTATAIRE ──

/// Le champ « Propose ton prix » demande-t-il le prix pour le prestataire ?
/// Oui avec le serveur 663 (il donne le taux de commission), sauf
/// `OFFER_BASE_663=total`. Serveur plus ancien : le total, comme avant.
bool offerInBase663(ApplicationModel a) => Flags644.offerBase && isV663(a);

/// Devise sans centimes (won, yen) : tout se compte à l'unité.
bool offerUnitCurrency663(ApplicationModel a) {
  final String cur = candidateCurrency644(a);
  return cur == 'KRW' || cur == 'JPY';
}

double _round663(ApplicationModel a, double v) => offerUnitCurrency663(a)
    ? v.roundToDouble()
    : (v * 100 + 1e-9).round() / 100;

/// TOTAL (frais compris) à envoyer au serveur pour un prix de prestation
/// [base] : arrondi(base × (1 + taux)), au centime — à l'unité pour le won et
/// le yen. null si [base] est vide. « 8 € » à 20 % : 9,60 €.
///
/// Aller-retour garanti : le serveur redécoupe ce total en
/// arrondi(total ÷ (1 + taux)) = [base] exactement (l'écart avant arrondi ne
/// dépasse jamais 0,5 ÷ (1 + taux) < 0,5 centime).
double? offerTotalFromBase663(ApplicationModel a, double? base) {
  if (base == null || !base.isFinite || !(base > 0)) return null;
  final double b = _round663(a, base);
  if (!(b > 0)) return null;
  return _round663(a, b * (1 + offerRate663(a)));
}

/// Décomposition affichée AVANT l'envoi quand on tape le prix de la
/// prestation : exactement ce que le serveur enregistrera pour le total
/// envoyé ([offerSplit663] du total). « 8 » → 8,00 + 1,60 = 9,60.
({double base, double fee, double total})? offerSplitFromBase663(
  ApplicationModel a,
  double? base,
) => offerSplit663(a, offerTotalFromBase663(a, base));

/// TOTAL à envoyer pour le texte saisi : le texte est le prix de la
/// prestation ([offerInBase663]) ou, comme avant, le total lui-même.
double? offerTotalTyped663(ApplicationModel a, String text) {
  final double? v = parseAmount644(text);
  return offerInBase663(a) ? offerTotalFromBase663(a, v) : v;
}

/// Bornes de la saisie exprimées en PRIX DE PRESTATION : le plus petit et le
/// plus grand prix dont le total reste dans les bornes du serveur
/// (`minAmount` / `maxAmount`, qui sont des totaux), et la prestation
/// actuelle. « Entre 2,88 € et 21,60 € » (totaux) devient « entre 2,40 € et
/// 18,00 € ». Pure.
({bool raise, double? min, double? max, double? current}) offerBoundsBase663(
  ApplicationModel a,
) {
  final t = offerBounds661(a);
  final double step = offerUnitCurrency663(a) ? 1 : 0.01;
  final double k = 1 + offerRate663(a);
  double? total(double b) => offerTotalFromBase663(a, b);
  double? lowest(double? minTotal) {
    if (minTotal == null || !(minTotal > 0)) return null;
    double b = _round663(a, minTotal / k);
    for (var i = 0; i < 4 && (total(b) ?? 0) < minTotal - 1e-9; i++) {
      b = _round663(a, b + step);
    }
    for (var i = 0; i < 4 && b - step > 0; i++) {
      final double? t0 = total(_round663(a, b - step));
      if (t0 == null || t0 < minTotal - 1e-9) break;
      b = _round663(a, b - step);
    }
    return b;
  }

  double? highest(double? maxTotal) {
    if (maxTotal == null || !(maxTotal > 0)) return null;
    double b = _round663(a, maxTotal / k);
    for (var i = 0; i < 4 && b > step && (total(b) ?? 0) > maxTotal + 1e-9; i++) {
      b = _round663(a, b - step);
    }
    for (var i = 0; i < 4; i++) {
      final double? t1 = total(_round663(a, b + step));
      if (t1 == null || t1 > maxTotal + 1e-9) break;
      b = _round663(a, b + step);
    }
    return b;
  }

  // Prestation actuelle : celle du serveur, sinon la formule.
  final double? cb = a.priceOffer?.currentBase;
  final double? current = (cb != null && cb > 0)
      ? cb
      : offerSplit663(a, t.current)?.base;
  return (
    raise: t.raise,
    min: lowest(t.min),
    // Baisse seule : « moins de » la prestation actuelle.
    max: t.raise ? highest(t.max) : current,
    current: current,
  );
}

/// « 8,00 € (9,60 € frais compris) » : une proposition dite dans la base où
/// elle a été tapée, avec le total à côté. Serveur plus ancien ou
/// `OFFER_BASE_663=total` : le total seul, comme avant. '' sans montant.
String offerPriceLabel663(ApplicationModel a) {
  final o = a.priceOffer;
  if (o == null || o.amount == null || !(o.amount! > 0)) return '';
  final String cur = o.currency.isNotEmpty
      ? o.currency
      : candidateCurrency644(a);
  final String total = _money644(cur, o.amount!);
  if (!offerInBase663(a)) return total;
  final double? ob = o.offerBase;
  final double? base = (ob != null && ob > 0)
      ? ob
      : offerSplit663(a, o.amount)?.base;
  if (base == null) return total;
  return 'prix663_price_both'.tr
      .replaceAll('{price}', _money644(cur, base))
      .replaceAll('{total}', total);
}

/// 663 — libellé du bouton principal d'un candidat : « Choisir à 12,00 € »
/// (serveur 663, total connu), sinon le libellé d'avant. Pure (hors `.tr`).
String chooseLabel663(ApplicationModel a, String total) {
  if (isV663(a) && total.isNotEmpty) {
    return 'prix663_choose_at'.tr.replaceAll('{price}', total);
  }
  return 'candidates_choose_button'.tr;
}

/// 663 — état du paiement à DIRE sur la carte d'un candidat choisi :
/// 'paid' (déjà payé : le prix ne change plus), 'paying' (un paiement est en
/// cours de vérification — [paying] : le serveur vient de le répondre), ''.
String payState663(ApplicationModel a, {bool paying = false}) {
  final o = a.priceOffer;
  if (o != null && o.v663 && (o.phase == 'paid' || o.payment == 'paid' || o.blocked == 'paid')) {
    return 'paid';
  }
  return paying ? 'paying' : '';
}

/// 663 — réservation à ouvrir en paiement à la fermeture de la feuille :
/// comme [chosenBookingId644], SAUF si une proposition de prix attend la
/// réponse du candidat choisi (le propriétaire vient de proposer un autre
/// prix : on n'ouvre pas le paiement de l'ancien montant à sa place).
String? chosenBookingId663(
  Iterable<ApplicationModel> applications,
  String postId,
) {
  final re = RegExp(r'^[0-9a-fA-F]{24}$');
  for (final a in applications) {
    if (a.postId != postId || !_accepted644(a)) continue;
    if (Flags644.payLater && isHeld644(a)) continue;
    if (isChosen663(a) && a.priceOffer!.status == 'pending') continue;
    final b = a.bookingId ?? '';
    if (re.hasMatch(b)) return b;
  }
  return null;
}

/// 661 — ligne d'aide affichée DÈS la saisie : « Entre 2,40 € et 18,00 € »
/// en mode hausse, l'ancienne phrase sinon. Pure (hors `.tr`).
String offerHint661(ApplicationModel a, String name, String currency) {
  final b = offerBounds661(a);
  if (b.raise) {
    return 'cand661_offer_range'.tr
        .replaceAll('{min}', _money644(currency, b.min ?? 0))
        .replaceAll('{max}', _money644(currency, b.max!))
        .nom667('{name}', name);
  }
  // 663 (D7) — même phrase, sans « prévenu(e) ».
  return 'prix663_offer_hint_lower'.tr
      .nom667('{name}', name)
      .replaceAll('{min}', _money644(currency, b.min ?? 0))
      .replaceAll('{max}', _money644(currency, b.current ?? 0));
}

/// 663 (G7) — aide du champ : « Le prix pour Paul, entre 2,40 € et 18,00 €.
/// Les frais de service s'ajoutent : tu vois le total avant d'envoyer. »
/// (bornes en prix de prestation). Saisie du total : la phrase d'avant.
String offerHint663(ApplicationModel a, String name, String currency) {
  if (!offerInBase663(a)) return offerHint661(a, name, currency);
  final b = offerBoundsBase663(a);
  return (b.raise ? 'prix663_base_hint' : 'prix663_base_hint_lower').tr
      .nom667('{name}', name)
      .replaceAll('{min}', _money644(currency, b.min ?? 0))
      .replaceAll('{max}', _money644(currency, b.max ?? 0));
}

/// 663 (G7) — phrase sous le champ dès la saisie ('' si le montant peut
/// partir). Le contrôle porte sur le TOTAL qui sera envoyé (mêmes bornes que
/// le serveur) ; la phrase parle dans la base tapée (prix de prestation).
String offerLiveError663(ApplicationModel a, String text) {
  if (!offerInBase663(a)) return offerLiveError661(a, text);
  if (parseAmount644(text) == null) return '';
  final t = offerBounds661(a);
  final String code = offerLocalCheck644(offerTotalTyped663(a, text),
      min: t.min, max: t.max, canRaise: t.raise, current: t.current);
  if (code.isEmpty) return '';
  return offerBaseErrorText663(a, code);
}

/// 663 (G7) — refus d'un montant (trop bas, trop haut, identique) dit avec
/// les bornes en prix de prestation. Pure (hors `.tr`).
String offerBaseErrorText663(ApplicationModel a, String code) {
  final b = offerBoundsBase663(a);
  final String cur = candidateCurrency644(a);
  if (b.raise &&
      b.min != null &&
      b.max != null &&
      (code == 'OFFER_TOO_HIGH' || code == 'OFFER_TOO_LOW')) {
    return 'fix661_offer_between'.tr
        .replaceAll('{min}', _money644(cur, b.min!))
        .replaceAll('{max}', _money644(cur, b.max!));
  }
  return offerErrorText644(code,
      min: b.min, max: b.max, currency: cur, current: b.current);
}

/// 661 (ZOE, phase 3 n°4) — phrase affichée SOUS LE CHAMP dès la saisie, ''
/// si le montant peut partir. Hors limites (mode hausse) : « Choisis un
/// montant entre 2,40 € et 18,00 € » ; même montant : « C'est déjà le prix
/// actuel… ». Avant : bouton grisé et phrase sous la carte, hors de la vue.
/// Pure (hors `.tr`), testée.
String offerLiveError661(ApplicationModel a, String text) {
  final double? amount = parseAmount644(text);
  if (amount == null) return '';
  final b = offerBounds661(a);
  final String code = offerLocalCheck644(amount,
      min: b.min, max: b.max, canRaise: b.raise, current: b.current);
  if (code.isEmpty) return '';
  final String cur = candidateCurrency644(a);
  if (b.raise &&
      b.min != null &&
      b.max != null &&
      (code == 'OFFER_TOO_HIGH' || code == 'OFFER_TOO_LOW')) {
    return 'fix661_offer_between'.tr
        .replaceAll('{min}', _money644(cur, b.min!))
        .replaceAll('{max}', _money644(cur, b.max!));
  }
  return offerErrorText644(code,
      min: b.min, max: b.max, currency: cur, current: b.current);
}

/// Message d'erreur de « Réserver, payer plus tard » selon le code du serveur.
String laterErrorText644(String code) =>
    (code == 'PAY_LATER_TOO_LATE'
            ? 'cand644_later_err_late'
            : 'cand644_later_err')
        .tr;

/// État de la proposition de prix à afficher sous la carte : texte ('' = rien)
/// et ton (vrai = vert : en attente / acceptée ; faux = orange : refusée…).
({String text, bool good}) offerNote644(ApplicationModel a, String firstName) {
  final o = a.priceOffer;
  if (o == null || o.status.isEmpty || !offerable663(a))
    return (text: '', good: false);
  // 663 (G7) — « 8,00 € (9,60 € frais compris) » : la base tapée, puis le total.
  final price = offerPriceLabel663(a);
  String t(String key) =>
      key.tr.nom667('{name}', firstName).replaceAll('{price}', price);
  switch (o.status) {
    case 'pending':
      // 663 — « Proposition envoyée · En attente de réponse », puis le
      // montant et QUI doit agir (le prestataire).
      final String base = o.v663
          ? (price.isNotEmpty
                ? '${'prix663_wait_title'.tr}\n${t('prix663_wait_who')}'
                : 'prix663_wait_title'.tr)
          : t(
              price.isNotEmpty ? 'cand644_offer_pending' : 'cand644_offer_sent',
            );
      // 655 (ZOE P2 n°9) — l'échéance de la réponse (48 h) est dite.
      final DateTime? until = o.expiresAt;
      if (until == null) return (text: base, good: true);
      return (
        text:
            '$base\n${'cand655_offer_until'.tr.nom667('{name}', firstName).replaceAll('{date}', heldDate644(until))}',
        good: true,
      );
    case 'accepted':
      return (text: t('cand644_offer_accepted'), good: true);
    case 'declined':
      return (text: t('cand644_offer_declined'), good: false);
    case 'expired':
      return (text: t('cand644_offer_expired'), good: false);
    case 'cancelled':
      return (text: t('cand644_offer_cancelled'), good: false);
    default:
      return (text: '', good: false);
  }
}

/// Les 4 messages prêts (site : `questionsFor`) : se parler 10 minutes,
/// expérience avec mon animal (garde / promenade), le rencontrer, les dates.
List<String> questions644({
  required bool isWalker,
  required String animalKind,
  required bool tbd,
}) {
  final k = animalKind.toLowerCase().trim();
  final animalKey = (k.startsWith('dog') || k == 'chien')
      ? 'cand644_animal_dog'
      : (k.startsWith('cat') || k == 'chat')
      ? 'cand644_animal_cat'
      : 'cand644_animal_other';
  return <String>[
    'cand644_q_call'.tr,
    (isWalker ? 'cand644_q_exp_walk' : 'cand644_q_exp').tr.replaceAll(
      '{animal}',
      animalKey.tr,
    ),
    'cand644_q_meet'.tr,
    (tbd ? 'cand644_q_dates_tbd' : 'cand644_q_dates').tr,
  ];
}

/// « mar. 24 nov. à 14 h » à l'heure du téléphone, dans la langue de l'app
/// (657 : l'heure passe par TimePhrase656, comme partout).
String heldDate644(DateTime deadline, {String? locale}) {
  final d = deadline.toLocal();
  final lang = locale ?? Get.locale?.languageCode ?? 'fr';
  try {
    return '${DateFormat.MMMEd(lang).format(d)} ${TimePhrase656.atDate(d, lang)}';
  } catch (_) {
    String two(int n) => n.toString().padLeft(2, '0');
    return '${two(d.day)}/${two(d.month)} ${TimePhrase656.atDate(d, lang)}';
  }
}

/// 628 + 644 — réservation à ouvrir en paiement à la fermeture de la feuille :
/// comme `chosenBookingId628`, SAUF une réservation « payer plus tard » en
/// cours (le propriétaire a justement choisi de ne pas payer tout de suite ;
/// il paie par « Payer maintenant »).
String? chosenBookingId644(
  Iterable<ApplicationModel> applications,
  String postId,
) {
  final re = RegExp(r'^[0-9a-fA-F]{24}$');
  for (final a in applications) {
    if (a.postId != postId || !_accepted644(a)) continue;
    if (Flags644.payLater && isHeld644(a)) continue;
    final b = a.bookingId ?? '';
    if (re.hasMatch(b)) return b;
  }
  return null;
}

/// 644 (ZOE) — titre du bandeau d'accueil « à payer » quand la réservation est
/// un « payer plus tard » en cours : « Réservé jusqu'au (date heure) », au lieu
/// de « (prénom) a accepté ! » (faux ici : c'est le propriétaire qui a réservé,
/// et l'échéance n'apparaissait nulle part hors de la feuille). null = titre d'avant.
String? heldBannerTitle644(
  String bookingId,
  Iterable<ApplicationModel> applications,
) {
  if (!Flags644.payLater || bookingId.isEmpty) return null;
  for (final a in applications) {
    if ((a.bookingId ?? '') == bookingId && isHeld644(a)) {
      return 'cand644_later_held'.tr.replaceAll(
        '{date}',
        heldDate644(a.payLater!.deadline!),
      );
    }
  }
  return null;
}

// ───────────────────────────── interface ─────────────────────────────

const Color _green644 = Color(0xFF077A38);

Widget _note644(
  BuildContext context,
  String text, {
  required bool good,
  Key? key,
}) {
  // 661 (PAM, finition) — message sobre : encart crème, texte anthracite ;
  // seule l'icône garde la couleur (validé = vert, à revoir = propriétaire).
  final Color tone = good ? _green644 : AppColors.primaryColor;
  final Color on = AppColors.accentOn(context, tone);
  return Container(
    key: key,
    width: double.infinity,
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
    decoration: BoxDecoration(
      color: U661.quiet(context),
      borderRadius: BorderRadius.circular(12),
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 1),
          child: Icon(good ? Icons.check_circle_rounded : Icons.info_outline_rounded, size: 16, color: on),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(text, style: T661.caption(context, color: U661.ink(context)).copyWith(fontWeight: FontWeight.w500)),
        ),
      ],
    ),
  );
}

/// Lien texte (44 pt de haut au moins) — « Proposer mon prix », « Fermer ».
class _Link644 extends StatelessWidget {
  const _Link644({
    super.key,
    required this.label,
    required this.color,
    this.onTap,
  });
  final String label;
  final Color color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10.r),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 6.h),
            child: Center(
              widthFactor: 1,
              // 661 (PAM, finition) — lien discret du kit (sans soulignement).
              child: Text(
                label,
                textAlign: TextAlign.center,
                style: T661.bodyStrong(context, color: color).copyWith(fontSize: 14),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Encart « Réservé jusqu'au (date heure) » d'une réservation « payer plus tard ».
class HeldBox644 extends StatelessWidget {
  const HeldBox644({super.key, required this.app, required this.firstName});
  final ApplicationModel app;
  final String firstName;

  @override
  Widget build(BuildContext context) {
    final on = AppColors.accentOn(context, _green644);
    final String date = heldDate644(app.payLater!.deadline!);
    return Container(
      key: Key('cand644_held_${app.id}'),
      width: double.infinity,
      padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 9.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(_green644, 0.12),
        borderRadius: BorderRadius.circular(12.r),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.check_circle_rounded, size: 16.sp, color: on),
              SizedBox(width: 6.w),
              Expanded(
                child: InterText(
                  text: 'cand644_later_held'.tr.replaceAll('{date}', date),
                  fontSize: 13.sp,
                  fontWeight: FontWeight.w800,
                  height: 1.3,
                  color: on,
                ),
              ),
            ],
          ),
          SizedBox(height: 3.h),
          InterText(
            // 663 (D7) — « a reçu une notification » (plus de « prévenu(e) »).
            text: 'prix663_later_held_sub'.tr.nom667('{name}', firstName),
            fontSize: 11.5.sp,
            height: 1.35,
            color: AppColors.textSecondary(context),
          ),
        ],
      ),
    );
  }
}

/// 663 — AVANT l'envoi d'une proposition : prix de la prestation (ce que
/// reçoit le prestataire), frais de service, total que paie le propriétaire.
/// Même formule que le serveur ([offerSplit663]). Clés gardées de la 661 sur
/// la prestation (`cand661_offer_net_<id>`) et le total
/// (`cand661_offer_total_<id>`) ; les frais : `prix663_offer_fee_<id>`.
class OfferSplit663 extends StatelessWidget {
  const OfferSplit663({
    super.key,
    required this.app,
    required this.amount,
    required this.firstName,
  });
  final ApplicationModel app;
  final double amount;
  final String firstName;

  @override
  Widget build(BuildContext context) {
    final split = offerSplit663(app, amount);
    if (split == null) return const SizedBox.shrink();
    final String cur = candidateCurrency644(app);
    return Column(
      key: Key('prix663_split_${app.id}'),
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        AmountRow661(
          key: Key('cand661_offer_net_${app.id}'),
          label: 'prix663_row_base'.tr,
          hint: 'prix663_row_base_hint'.tr.nom667('{name}', firstName),
          value: _money644(cur, split.base),
        ),
        AmountRow661(
          key: Key('prix663_offer_fee_${app.id}'),
          label: 'prix663_row_fee'.tr,
          value: _money644(cur, split.fee),
        ),
        const Divider661(vertical: 4),
        AmountRow661(
          key: Key('cand661_offer_total_${app.id}'),
          label: 'prix663_row_total'.tr,
          value: _money644(cur, split.total),
          total: true,
        ),
      ],
    );
  }
}

/// 663 — APRÈS l'envoi (serveur 663) : « Proposition envoyée · En attente de
/// réponse », le montant proposé, QUI doit agir (le prestataire) et
/// l'échéance. Même clé d'encart que la note d'avant
/// (`cand644_offer_note_<id>`) ; le titre : `prix663_wait_<id>`.
class OfferWait663 extends StatelessWidget {
  const OfferWait663({super.key, required this.app, required this.firstName});
  final ApplicationModel app;
  final String firstName;

  @override
  Widget build(BuildContext context) {
    final o = app.priceOffer!;
    // 663 (G7) — « Tu as proposé 8,00 € (9,60 € frais compris) ».
    final String price = offerPriceLabel663(app);
    final DateTime? until = o.expiresAt;
    final Color on = AppColors.accentOn(context, _green644);
    return Container(
      key: Key('cand644_offer_note_${app.id}'),
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: U661.quiet(context),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(Icons.hourglass_top_rounded, size: 16, color: on),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                KeyedSubtree(
                  key: Key('prix663_wait_${app.id}'),
                  child: Text(
                    'prix663_wait_title'.tr,
                    style: T661.bodyStrong(context).copyWith(fontSize: 14),
                  ),
                ),
                if (price.isNotEmpty) ...<Widget>[
                  const SizedBox(height: 2),
                  KeyedSubtree(
                    key: Key('prix663_wait_who_${app.id}'),
                    child: Text(
                      'prix663_wait_who'.tr
                          .replaceAll('{price}', price)
                          .nom667('{name}', firstName),
                      style: T661.caption(context, color: U661.ink(context)),
                    ),
                  ),
                ],
                if (until != null) ...<Widget>[
                  const SizedBox(height: 2),
                  Text(
                    'cand655_offer_until'.tr
                        .nom667('{name}', firstName)
                        .replaceAll('{date}', heldDate644(until)),
                    style: T661.caption(context),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// 663 — état du paiement d'un candidat choisi : « Paiement en cours de
/// vérification » (le prix ne peut pas changer maintenant) ou « Déjà payé ».
/// [state] : 'paying' | 'paid' ([payState663]). Clé `prix663_state_<id>`.
class PayState663 extends StatelessWidget {
  const PayState663({super.key, required this.app, required this.state});
  final ApplicationModel app;
  final String state;

  @override
  Widget build(BuildContext context) {
    final bool paid = state == 'paid';
    final Color tone = paid ? _green644 : AppColors.primaryColor;
    final Color on = AppColors.accentOn(context, tone);
    return Container(
      key: Key('prix663_state_${app.id}'),
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: U661.quiet(context),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(
              paid ? Icons.check_circle_rounded : Icons.lock_clock_rounded,
              size: 16,
              color: on,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(
                  (paid ? 'prix663_state_paid' : 'prix663_state_paying').tr,
                  style: T661.bodyStrong(context).copyWith(fontSize: 14),
                ),
                const SizedBox(height: 2),
                Text(
                  (paid ? 'prix663_state_paid_hint' : 'prix663_state_paying_hint').tr,
                  style: T661.caption(context, color: U661.ink(context)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Sous le bouton « Choisir » d'un candidat EN ATTENTE : « Réserver (prénom),
/// payer plus tard » (confirmation en deux temps), l'état de la proposition de
/// prix, le champ « Proposer mon prix » et les messages d'erreur.
/// N'affiche RIEN si le serveur n'envoie ni vue « prix » ni vue « plus tard ».
class CandExtras644 extends StatefulWidget {
  const CandExtras644({
    super.key,
    required this.app,
    required this.firstName,
    required this.tbd,
    required this.roleColor,
    required this.busy,
    required this.onReserveLater,
    required this.onProposePrice,
    this.onActive,
    this.laterHere = true,
    this.offerToken = 0,
    this.payState = '',
  });

  /// 661 — faux : « Réserver, payer plus tard » n'est pas sur la carte (il
  /// est proposé en lien discret sur le récapitulatif « Payer »).
  final bool laterHere;

  /// 663 — le parent l'augmente pour OUVRIR la zone « Proposer un autre
  /// prix » (bouton de la carte repliée, lien du récapitulatif « Payer »).
  /// 0 = rien à ouvrir.
  final int offerToken;

  /// 663 — '' | 'paying' (paiement en cours de vérification) | 'paid' (déjà
  /// payé) : l'état est DIT et plus aucune proposition n'est possible.
  final String payState;

  final ApplicationModel app;
  final String firstName;

  /// 655 — prévenu quand une zone s'ouvre / se ferme ou qu'une erreur
  /// s'affiche (vrai) ou disparaît (faux) : la ligne reste alors dépliée.
  final ValueChanged<bool>? onActive;

  /// Demande « dates à prévoir » : ni prix proposé ni réservation (pas de total).
  final bool tbd;
  final Color roleColor;

  /// Un choix est en cours sur la feuille (les boutons attendent).
  final RxBool busy;
  final Future<Result644> Function() onReserveLater;
  final Future<Result644> Function(double amount) onProposePrice;

  @override
  State<CandExtras644> createState() => _CandExtras644State();
}

class _CandExtras644State extends State<CandExtras644>
    with WidgetsBindingObserver {
  /// '' | 'offer' | 'later' — une seule zone ouverte à la fois sur la carte.
  String _zone = '';
  bool _sending = false;
  String _error = '';
  final TextEditingController _amount = TextEditingController();
  final FocusNode _amountFocus = FocusNode();
  bool _reported = false;

  /// 663 — dernier jeton d'ouverture traité ([CandExtras644.offerToken]).
  int _seenToken663 = 0;

  /// 663 (contrôle de ZOE, clavier) — le bloc « champ + détail + Envoyer ma
  /// proposition » : c'est LUI qui doit rester visible clavier ouvert.
  final GlobalKey _formKey663 = GlobalKey();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _openFromToken663();
  }

  /// Le clavier s'ouvre, se ferme ou change de hauteur : la partie visible
  /// de la feuille change, le bloc de saisie est ramené dedans (le système
  /// prévient à chaque image de l'animation du clavier).
  @override
  void didChangeMetrics() => _reveal663();

  /// 663 (contrôle de ZOE : « Envoyer ma proposition » caché par le clavier,
  /// iPhone et Android) — amène le champ, le détail (prestation / frais /
  /// total) et le bouton d'envoi dans la partie visible de la liste, en
  /// entier, avec le moins de mouvement possible. SANS animation : la liste
  /// se cale dans l'image même où le détail apparaît, et les appuis ne sont
  /// jamais ignorés (une liste qui glisse n'en reçoit pas — « Envoyer »
  /// touché juste après le dernier chiffre doit partir).
  /// Le bloc ne tient pas (petit écran, très gros caractères) : clavier
  /// ouvert, le champ vient en haut de la partie visible, avec tout ce qui
  /// tient dessous ; sans clavier rien ne bouge.
  /// Ne fait rien si la zone est fermée.
  void _reveal663() {
    if (_zone != 'offer') return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _zone != 'offer') return;
      final BuildContext? form = _formKey663.currentContext;
      if (form == null) return;
      final ScrollableState? sc = Scrollable.maybeOf(form);
      final RenderObject? box = form.findRenderObject();
      if (sc == null || box is! RenderBox || !box.hasSize || !box.attached) {
        return;
      }
      final ScrollPosition pos = sc.position;
      if (!pos.hasContentDimensions || !pos.hasPixels) return;
      final RenderAbstractViewport viewport = RenderAbstractViewport.of(box);
      // Un peu d'air : 6 au-dessus du champ, 10 sous le bouton.
      final Rect rect = Rect.fromLTRB(0, -6, box.size.width, box.size.height + 10);
      final double atEnd = viewport.getOffsetToReveal(box, 1.0, rect: rect).offset;
      final double atStart = viewport.getOffsetToReveal(box, 0.0, rect: rect).offset;
      // Le bloc est plus haut que la partie visible : le champ d'abord.
      final bool fits = atEnd <= atStart;
      if (!fits && MediaQuery.viewInsetsOf(context).bottom <= 0) return;
      final double target = (fits ? pos.pixels.clamp(atEnd, atStart) : atStart)
          .clamp(pos.minScrollExtent, pos.maxScrollExtent)
          .toDouble();
      if ((target - pos.pixels).abs() < 0.5) return;
      pos.jumpTo(target);
    });
  }

  @override
  void didUpdateWidget(covariant CandExtras644 oldWidget) {
    super.didUpdateWidget(oldWidget);
    _openFromToken663();
  }

  /// 663 — ouvre la zone de proposition quand le parent le demande, une
  /// seule fois par jeton, et seulement si la proposition est possible.
  void _openFromToken663() {
    final int t = widget.offerToken;
    if (t <= 0 || t == _seenToken663) return;
    _seenToken663 = t;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _zone == 'offer') return;
      if (widget.payState.isNotEmpty || !canOffer663(widget.app, tbd: widget.tbd)) return;
      _open('offer');
    });
  }

  /// 655 — signale au parent (après l'image) une zone ouverte ou une erreur.
  void _report() {
    final bool active = _zone.isNotEmpty || _error.isNotEmpty || _sending;
    if (active == _reported || widget.onActive == null) return;
    _reported = active;
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => widget.onActive?.call(active),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _amount.dispose();
    _amountFocus.dispose();
    super.dispose();
  }

  void _open(String zone) {
    if (_sending || widget.busy.value) return;
    setState(() {
      _zone = zone;
      _error = '';
      if (zone == 'offer') _amount.clear();
    });
    if (zone == 'offer') {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _amountFocus.requestFocus();
      });
    }
    // 655 (passe PAM) — la zone ouverte (confirmation « payer plus tard »,
    // offre de prix) apparaissait sous le bord de la feuille : on l'amène
    // à l'écran pour que le bouton de confirmation soit visible sans défiler.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _zoneKey655.currentContext;
      if (!mounted || ctx == null) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOutCubic,
        alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
      );
    });
  }

  final GlobalKey _zoneKey655 = GlobalKey();

  void _close() {
    if (_sending) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _zone = '';
      _error = '';
    });
  }

  /// 661 — contrôle À LA SAISIE (mêmes bornes que l'envoi) : message, ou ''.
  /// 663 (G7) — le texte tapé est le prix de la prestation ([offerInBase663]).
  String _liveOfferError661(ApplicationModel a) => offerLiveError663(a, _amount.text);

  Future<void> _sendOffer() async {
    if (_sending || widget.busy.value) return;
    final a = widget.app;
    final cur = candidateCurrency644(a);
    final b = offerBounds661(a);
    final double? min = b.min;
    final double? max = b.max;
    // 663 (G7) — ce qui PART au serveur est toujours le total frais compris :
    // le prix de prestation tapé × (1 + taux), ou le total tapé comme avant.
    final bool inBase = offerInBase663(a);
    final double? amount = offerTotalTyped663(a, _amount.text);
    final String local = offerLocalCheck644(amount,
        min: min, max: max, canRaise: b.raise, current: b.current);
    if (local.isNotEmpty) {
      // 661 — même phrase que pendant la saisie (« Choisis un montant entre… »).
      final String live = offerLiveError663(a, _amount.text);
      setState(
        () => _error = live.isNotEmpty
            ? live
            : (inBase
                  ? offerBaseErrorText663(a, local)
                  : offerErrorText644(
                      local,
                      min: min,
                      max: max,
                      currency: cur,
                      current: b.current,
                    )),
      );
      _reveal663();
      return;
    }
    setState(() {
      _sending = true;
      _error = '';
    });
    final Result644 r = await widget.onProposePrice(amount!);
    if (!mounted) return;
    setState(() {
      _sending = false;
      if (r.ok) {
        _zone = '';
        _amount.clear();
      } else {
        // 663 (G7) — refus du montant : bornes dites en prix de prestation.
        const Set<String> amountCodes = <String>{
          'OFFER_TOO_LOW',
          'OFFER_NOT_LOWER',
          'OFFER_SAME',
          'OFFER_TOO_HIGH',
        };
        _error = (inBase && amountCodes.contains(r.code))
            ? offerBaseErrorText663(a, r.code)
            : offerErrorText655(
                r.code,
                reason: r.reason,
                name: widget.firstName,
                currency: cur,
                min: min,
                max: max,
                price: a.priceOffer?.currentTotal ?? candidateTotalValue644(a),
                deadline: a.priceOffer?.expiresAt,
              );
        // 655 — refus définitifs (limite, fermée, bloqué, coupée, plus dispo) :
        // le champ se referme, le lien disparaît (table E de l'audit ZOE).
        // 663 — paiement en cours de vérification : la zone se referme aussi,
        // l'état est dit à sa place (le prix ne peut pas changer maintenant).
        if (offerClosesLink655(r.code) || r.code == 'OFFER_PAYMENT_IN_PROGRESS') {
          _zone = '';
        }
      }
    });
    _reveal663();
  }

  Future<void> _confirmLater() async {
    if (_sending || widget.busy.value) return;
    setState(() {
      _sending = true;
      _error = '';
    });
    final Result644 r = await widget.onReserveLater();
    // 655 — la réservation apparaît tout de suite dans « Réservations »
    // (vu au simulateur : liste vide jusqu'au rafraîchissement manuel).
    if (r.ok && Get.isRegistered<BookingsController>()) {
      unawaited(Get.find<BookingsController>().loadBookings(silent: true));
    }
    if (!mounted) return;
    setState(() {
      _sending = false;
      if (r.ok) {
        _zone = '';
      } else if (r.code.startsWith('PAY_LATER_')) {
        _zone = '';
        _error = laterErrorText644(r.code);
      } else {
        _error = r.message ?? laterErrorText644(r.code);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    _report();
    final a = widget.app;
    final bool pending = _pending644(a);
    final double? total = candidateTotalValue644(a);
    final bool priced =
        !widget.tbd && total != null && a.pricing?.stale != true;
    final bool canLater =
        widget.laterHere &&
        Flags644.payLater &&
        pending &&
        priced &&
        a.payLater?.canReserve == true;
    // 663 — aussi pour un candidat déjà choisi et pas encore payé ; jamais
    // pendant la vérification d'un paiement ni une fois payé.
    final String pay = widget.payState;
    final bool v663 = isV663(a);
    final bool canOffer =
        pay.isEmpty && priced && canOffer663(a, tbd: widget.tbd);
    final bool released =
        Flags644.payLater && pending && a.payLater?.status == 'released';
    final note = Flags644.priceOffer
        ? offerNote644(a, widget.firstName)
        : (text: '', good: false);
    final String name = widget.firstName;
    final String cur = candidateCurrency644(a);
    final Color owner = AppColors.primaryColor;

    final children = <Widget>[
      if (canLater && _zone != 'later')
        ActionPillButton(
          key: Key('cand644_later_btn_${a.id}'),
          label: 'cand644_later_btn'.tr.nom667('{name}', name),
          icon: Icons.event_available_rounded,
          tone: owner,
          kind: ActionPillKind.ghost,
          expand: true,
          onPressed: () => _open('later'),
        ),
      if (canLater && _zone == 'later')
        KeyedSubtree(
          key: _zoneKey655,
          child: Container(
            key: Key('cand644_later_confirm_${a.id}'),
            width: double.infinity,
            padding: EdgeInsets.all(12.w),
            decoration: BoxDecoration(
              color: AppColors.softTint(owner, 0.08),
              borderRadius: BorderRadius.circular(12.r),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InterText(
                  text: 'cand644_later_text'.tr
                      .nom667('{name}', name)
                      .replaceAll('{hours}', '${a.payLater?.holdHours ?? 48}'),
                  fontSize: 13.sp,
                  fontWeight: FontWeight.w700,
                  height: 1.35,
                  color: AppColors.textPrimary(context),
                ),
                SizedBox(height: 8.h),
                ActionPillButton(
                  key: Key('cand644_later_ok_${a.id}'),
                  label:
                      (_sending
                              ? 'cand644_later_busy'
                              : 'cand644_later_confirm')
                          .tr,
                  icon: Icons.check_rounded,
                  tone: owner,
                  expand: true,
                  haptic: true,
                  busy: _sending,
                  onPressed: _confirmLater,
                ),
                Center(
                  child: _Link644(
                    key: Key('cand644_later_close_${a.id}'),
                    label: 'cand644_ask_close'.tr,
                    color: AppColors.textSecondary(context),
                    onTap: _close,
                  ),
                ),
              ],
            ),
          ),
        ),
      if (released)
        _note644(
          context,
          'cand644_later_released'.tr,
          good: false,
          key: Key('cand644_later_released_${a.id}'),
        ),
      if (pay.isNotEmpty) PayState663(app: a, state: pay),
      if (note.text.isNotEmpty)
        (v663 && a.priceOffer?.status == 'pending')
            ? OfferWait663(app: a, firstName: name)
            : _note644(
                context,
                note.text,
                good: note.good,
                key: Key('cand644_offer_note_${a.id}'),
              ),
      if (canOffer && _zone == 'offer')
        KeyedSubtree(
          key: _zoneKey655,
          child: Container(
            key: Key('cand644_offer_box_${a.id}'),
            width: double.infinity,
            // 661 (PAM, finition) — encart neutre (crème, filet fin) ; la
            // proposition vient du PROPRIÉTAIRE : son accent, plus le bleu.
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: U661.quiet(context),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'cand644_offer_title'.tr.nom667('{name}', name),
                  style: T661.cardTitle(context).copyWith(fontSize: 16),
                ),
                const SizedBox(height: 4),
                KeyedSubtree(
                  key: Key('cand644_offer_hint_${a.id}'),
                  // 663 (G7) — ce qu'on tape est dit : le prix pour le
                  // prestataire, les frais s'ajoutent, le total est montré.
                  child: Text(offerHint663(a, name, cur), style: T661.caption(context)),
                ),
                const SizedBox(height: 12),
                // 663 (clavier) — champ, détail et bouton d'envoi : un seul
                // bloc, gardé visible au-dessus du clavier ([_reveal663]).
                KeyedSubtree(
                  key: _formKey663,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                TextField(
                  key: Key('cand644_offer_input_${a.id}'),
                  controller: _amount,
                  focusNode: _amountFocus,
                  enabled: !_sending,
                  // 663 — won et yen : pas de centimes, chiffres seulement
                  // (« 8,000 » serait lu « 8 »).
                  keyboardType: TextInputType.numberWithOptions(
                    decimal: !offerUnitCurrency663(a),
                  ),
                  inputFormatters: <TextInputFormatter>[
                    offerUnitCurrency663(a)
                        ? FilteringTextInputFormatter.digitsOnly
                        : FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
                    LengthLimitingTextInputFormatter(9),
                  ],
                  textInputAction: TextInputAction.send,
                  onSubmitted: (_) => _sendOffer(),
                  // 661 — « Total que tu paieras » suit la saisie (mode hausse).
                  // 661 (ZOE, simulateur : 20 € au-dessus d'un plafond de 18 €
                  // affichait « Total que tu paieras : 20,00 € », bouton actif) :
                  // hors bornes ou même montant → le message tout de suite.
                  onChanged: (_) {
                    setState(() => _error = _liveOfferError661(a));
                    // 663 — le détail apparaît sous le champ : le bouton
                    // d'envoi reste au-dessus du clavier.
                    _reveal663();
                  },
                  // ZOE P3 (06/12, iPhone SE) — le pavé numérique iOS n'a pas
                  // de touche OK : le bouton d'envoi doit venir au-dessus du
                  // clavier, et toucher ailleurs le referme.
                  // 663 (contrôle de ZOE) — c'est [_reveal663] qui garde le
                  // champ, le détail ET le bouton visibles ; le champ ne
                  // demande plus que son curseur (avant : 150 pt sous le
                  // curseur, ce qui coupait « Envoyer ma proposition » dès
                  // que le détail s'affichait, et se battait avec le bloc).
                  scrollPadding: const EdgeInsets.only(bottom: 24),
                  onTapOutside: (_) => _amountFocus.unfocus(),
                  style: T661.amount(context, total: true).copyWith(fontSize: 18),
                  cursorColor: owner,
                  decoration: InputDecoration(
                    isDense: true,
                    filled: true,
                    fillColor: U661.surface(context),
                    // 663 (G7) — « Prix pour Paul » (plus « Ton prix total »).
                    hintText: offerInBase663(a)
                        ? 'prix663_base_label'.tr.nom667('{name}', name)
                        : 'cand644_offer_label'.tr,
                    hintStyle: T661.body(context, color: U661.muted(context)),
                    suffixText: cur,
                    suffixStyle: T661.bodyStrong(context, color: U661.soft(context)).copyWith(fontSize: 14),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(color: U661.line(context)),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(color: U661.line(context)),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(color: U661.accentLine(context, owner), width: 1.5),
                    ),
                  ),
                ),
                // 661 (ZOE n°4) — l'explication du bouton grisé, juste sous
                // le champ (visible au-dessus du clavier).
                if (_error.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  KeyedSubtree(
                    key: Key('cand644_error_${a.id}'),
                    child: Text(
                      displayError667(_error), // 667 — jamais un texte technique
                      style: T661.caption(context,
                          color: U661.accentText(context, owner)),
                    ),
                  ),
                ],
                // 663 — avant l'envoi : prix de la prestation (ce que touche
                // le prestataire), frais de service, total que le
                // propriétaire paiera. G7 : on tape la prestation, le total
                // affiché est celui qui part au serveur.
                if (offerTotalTyped663(a, _amount.text) != null &&
                    _liveOfferError661(a).isEmpty) ...[
                  const SizedBox(height: 10),
                  OfferSplit663(
                    app: a,
                    amount: offerTotalTyped663(a, _amount.text)!,
                    firstName: name,
                  ),
                ],
                const SizedBox(height: 12),
                Primary661(
                  key: Key('cand644_offer_send_${a.id}'),
                  label:
                      (_sending
                              ? 'cand644_offer_sending'
                              : 'cand644_offer_send')
                          .tr,
                  accent: owner,
                  loading: _sending,
                  // 661 — désactivé tant que le montant est vide, hors bornes
                  // ou identique au prix actuel.
                  onTap: offerTotalTyped663(a, _amount.text) != null &&
                          _liveOfferError661(a).isEmpty
                      ? _sendOffer
                      : null,
                ),
                    ],
                  ),
                ),
                Center(
                  child: _Link644(
                    key: Key('cand644_offer_close_${a.id}'),
                    label: 'cand644_ask_close'.tr,
                    color: U661.soft(context),
                    onTap: _close,
                  ),
                ),
              ],
            ),
          ),
        ),
      if (canOffer && _zone != 'offer')
        // 663 — serveur 663 : « Proposer un autre prix » est un vrai bouton
        // secondaire (Daniel : deux choix simples), plus un lien discret.
        v663
            ? Secondary661(
                key: Key('cand644_offer_btn_${a.id}'),
                label: 'prix663_offer_btn'.tr,
                accent: owner,
                height: U661.hTap,
                onTap: () => _open('offer'),
              )
            : Center(
                child: _Link644(
                  key: Key('cand644_offer_btn_${a.id}'),
                  label: 'cand644_offer_btn'.tr,
                  color: U661.ink(context),
                  onTap: () => _open('offer'),
                ),
              ),
      // 661 — zone « Proposer mon prix » ouverte : la phrase est déjà sous le champ.
      // 663 — état du paiement affiché : il dit déjà pourquoi.
      if (_error.isNotEmpty && pay.isEmpty && !(canOffer && _zone == 'offer'))
        _note644(
          context,
          displayError667(_error), // 667
          good: false,
          key: Key('cand644_error_${a.id}'),
        ),
    ];
    if (children.isEmpty) return const SizedBox.shrink();
    return Padding(
      key: Key('cand644_extras_${a.id}'),
      padding: EdgeInsets.only(top: 8.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (var i = 0; i < children.length; i++) ...[
            if (i > 0) SizedBox(height: 8.h),
            children[i],
          ],
        ],
      ),
    );
  }
}

/// Intertitre « Plus loin de chez toi · à plus de 10 km ».
class FarHeader644 extends StatelessWidget {
  const FarHeader644({super.key});

  @override
  Widget build(BuildContext context) {
    return Padding(
      key: const Key('cand644_far_header'),
      padding: EdgeInsets.only(top: 4.h),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.place_rounded,
            size: 16.sp,
            color: AppColors.textSecondary(context),
          ),
          SizedBox(width: 6.w),
          Expanded(
            child: InterText(
              text: Units657.text('cand644_far_title'.tr.replaceAll('{km}', '$kFarKm644')),
              fontSize: 13.sp,
              fontWeight: FontWeight.w800,
              color: AppColors.textSecondary(context),
            ),
          ),
        ],
      ),
    );
  }
}

/// « Lui parler avant de réserver » : feuille avec les 4 messages prêts. Un
/// toucher sur un message ouvre la conversation avec ce texte DANS le champ
/// (modifiable avant l'envoi) ; « Voir la conversation » l'ouvre sans texte.
/// Renvoie le texte choisi, '' pour la conversation seule, null si fermée.
Future<String?> showTalkSheet644(
  BuildContext context, {
  required String firstName,
  required List<String> questions,
  required Color roleColor,
}) {
  return showModalBottomSheet<String>(
    context: context,
    barrierColor: D667.veilOf(context), // 667 — voile brun
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      final Color roleOn = AppColors.accentOn(ctx, roleColor);
      return Container(
        key: const Key('cand644_talk_sheet'),
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(ctx).size.height * 0.86,
        ),
        decoration: BoxDecoration(
          color: AppColors.scaffold(ctx),
          borderRadius: BorderRadius.vertical(top: Radius.circular(20.r)),
        ),
        padding: EdgeInsets.fromLTRB(
          16.w,
          12.h,
          16.w,
          16.h + appBottomInset(ctx),
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 44.w,
                  height: 4.h,
                  margin: EdgeInsets.only(bottom: 10.h),
                  decoration: BoxDecoration(
                    color: AppColors.divider(ctx),
                    borderRadius: BorderRadius.circular(2.r),
                  ),
                ),
              ),
              PoppinsText(
                text: 'cand644_ask_title'.tr.nom667('{name}', firstName),
                fontSize: 16.sp,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimary(ctx),
              ),
              SizedBox(height: 3.h),
              InterText(
                // 663 (D7) — « tu reçois une notification » (plus de « prévenu(e) »).
                text: 'prix663_ask_hint'.tr.nom667('{name}', firstName),
                fontSize: 12.sp,
                height: 1.35,
                color: AppColors.textSecondary(ctx),
              ),
              SizedBox(height: 10.h),
              for (var i = 0; i < questions.length; i++)
                Padding(
                  padding: EdgeInsets.only(bottom: 8.h),
                  child: Semantics(
                    button: true,
                    child: Material(
                      color: AppColors.card(ctx),
                      borderRadius: BorderRadius.circular(14.r),
                      child: InkWell(
                        key: Key('cand644_q_$i'),
                        borderRadius: BorderRadius.circular(14.r),
                        onTap: () => Navigator.of(ctx).pop(questions[i]),
                        child: Container(
                          width: double.infinity,
                          constraints: const BoxConstraints(minHeight: 44),
                          padding: EdgeInsets.symmetric(
                            horizontal: 12.w,
                            vertical: 10.h,
                          ),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(14.r),
                            border: Border.all(color: roleColor),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: InterText(
                                  text: questions[i],
                                  fontSize: 13.sp,
                                  fontWeight: FontWeight.w700,
                                  height: 1.3,
                                  color: roleOn,
                                ),
                              ),
                              SizedBox(width: 6.w),
                              Icon(
                                Icons.chevron_right_rounded,
                                size: 18.sp,
                                color: roleOn,
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              SizedBox(height: 2.h),
              ActionPillButton(
                key: const Key('cand644_talk_open'),
                label: 'cand644_ask_see'.tr,
                icon: Icons.chat_bubble_rounded,
                tone: roleColor,
                expand: true,
                onPressed: () => Navigator.of(ctx).pop(''),
              ),
            ],
          ),
        ),
      );
    },
  );
}
