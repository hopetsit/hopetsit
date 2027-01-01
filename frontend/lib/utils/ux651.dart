// 651 (PAM, 01/12/2026 — ordre de Daniel « build 651 ») — logique PURE des 6
// défauts trouvés par ZOE le 30/11 (échanges propriétaire / gardien /
// promeneur), séparée des écrans pour être prouvée par des tests :
//   1-2. « Mes candidatures » du gardien / promeneur, avec la proposition de
//        prix du propriétaire en attente (lue dans `priceOffer2211.offers`,
//        que GET /applications/my renvoie déjà au prestataire) ;
//   3.   la demande concernée, écrite dans la cloche du propriétaire ;
//   4.   « Tu as choisi … ! » quand c'est le propriétaire qui a choisi ;
//   5.   « Traduire » masqué sous un message déjà dans la langue de l'app ;
//   6.   titre du bandeau de l'accueil prestataire selon la liste.
import 'package:hopetsit/utils/slot663.dart' show noBreak663;
import 'package:get/get.dart';
import 'package:hopetsit/utils/provider_distance655.dart' show serverKm655;
import 'package:intl/intl.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/service_day650.dart';

double? _num651(dynamic v) {
  if (v is num) return v.isFinite ? v.toDouble() : null;
  if (v is String) return double.tryParse(v.trim());
  return null;
}

String _str651(dynamic v) => v == null ? '' : v.toString().trim();

/// Libellé traduit d'un service (`dog_walking`, `pet_sitting`…), '' si inconnu.
String serviceLabel651(String? raw) {
  final s = (raw ?? '').toLowerCase().trim();
  if (s.isEmpty) return '';
  if (s.contains('walking')) return 'service_dog_walking'.tr;
  if (s.contains('day_care')) return 'service_day_care'.tr;
  if (s.contains('boarding') || s.contains('overnight')) {
    return 'service_overnight_stay'.tr;
  }
  if (s.contains('visit')) return 'service_home_visit'.tr;
  if (s.contains('sitting')) return 'service_pet_sitting'.tr;
  return '';
}

/// Plage de dates d'une demande, la plus courte possible (651b, ZOE) :
///   · même mois, année en cours : « 21 → 23 déc. » (« Dec 21 → 23 ») ;
///   · mois différents, année en cours : « 28 déc. → 2 janv. » ;
///   · une autre année, la même pour les deux jours : l'année UNE fois,
///     « 25 → 28 déc. 2026 », « 28 nov. → 2 déc. 2026 » (676) ;
///   · deux années différentes : « 15 déc. 2027 → 18 janv. 2028 » (écrites) ;
///   · un seul jour : « 15 déc. 2026 » (comme avant).
///
/// 677 (Daniel : plus aucune date coupée) — le texte rendu est INSÉCABLE (`noBreak663`) : la ligne passe avant ou après la
/// plage, jamais dedans. Pour comparer ou envoyer du texte : `slotPlain663`.
/// [weekday] : la forme longue, avec le jour de la semaine (« dim. 3 janv. → mar. 5 janv. »).
String dateRange651({
  String? startDate,
  String? serviceDate,
  String? serviceDay,
  String? endDate,
  String? endDay,
  bool? dayOnly,
  DateTime? now,
  bool weekday = false,
}) =>
    noBreak663(_dateRange651(
      startDate: startDate,
      serviceDate: serviceDate,
      serviceDay: serviceDay,
      endDate: endDate,
      endDay: endDay,
      dayOnly: dayOnly,
      now: now,
      weekday: weekday,
    ));

String _dateRange651({
  String? startDate,
  String? serviceDate,
  String? serviceDay,
  String? endDate,
  String? endDay,
  bool? dayOnly,
  DateTime? now,
  required bool weekday,
}) {
  final s = BookingDateFormat.serviceDayDate(
      _nullIfEmpty(startDate), serviceDate, serviceDay, dayOnly);
  final e = BookingDateFormat.serviceDayDate(
      _nullIfEmpty(endDate), null, endDay, dayOnly);
  final full = BookingDateFormat.serviceDay;
  if (s == null) {
    return e == null ? '' : full(null, null, _ymd651(e), null);
  }
  final lang = Get.locale?.languageCode ?? 'fr';
  String fmt(DateFormat Function(String) f, DateTime d) {
    try {
      return f(lang).format(d);
    } catch (_) {
      return f('en').format(d);
    }
  }

  final year = (now ?? DateTime.now()).year;
  // Deux années différentes : les années prennent la place des jours de la semaine (« 30 déc. 2027 → 2 janv. 2028 »).
  if (weekday && (e == null || s.year == e.year || !e.isAfter(s))) {
    String short(DateTime d) => fmt(DateFormat.MMMEd, d);
    String long(DateTime d) => fmt(DateFormat.yMMMEd, d);
    if (e == null || !e.isAfter(s)) return s.year == year ? short(s) : long(s);
    if (s.year == year && e.year == year) return '${short(s)} → ${short(e)}';
    // Même autre année : écrite une fois, en tête (ko, ja) ou en queue.
    return long(s).endsWith(short(s)) ? '${long(s)} → ${short(e)}' : '${short(s)} → ${long(e)}';
  }
  if (e == null || !e.isAfter(s)) {
    // ZOE P3 (06/12) — un seul jour : MÊME format qu'une plage (« 28 déc. »
    // l'année en cours, l'année seulement pour une autre année). Avant, la
    // promenade portait l'année (« 2026年12月28日 ») et la garde non.
    return s.year == year ? fmt(DateFormat.MMMd, s) : full(null, null, _ymd651(s), null);
  }
  if (s.year != year || e.year != year) {
    final startFull = full(null, null, _ymd651(s), null);
    final endFull = full(null, null, _ymd651(e), null);
    // 676 (BOB, 01/01/2027 — Daniel : « Oui, ajoute-le ») — les deux jours
    // dans la MÊME autre année : l'année est écrite UNE fois (« 25 → 28 déc.
    // 2026 », « Dec 25 → 28, 2026 », « 2026년 12월 25일 → 28일 »). Vu le 1er
    // janvier : « 25 déc. 2026 → 28 déc. 2026 » poussait le bouton de la carte
    // d'accueil sous l'écran d'un petit téléphone et coupait l'en-tête de
    // conversation en coréen. Deux années différentes : rien ne change.
    if (s.year == e.year) {
      final short = _sameOtherYear676(
        startMd: fmt(DateFormat.MMMd, s),
        startFull: startFull,
        startD: fmt(DateFormat.d, s),
        endMd: fmt(DateFormat.MMMd, e),
        endFull: endFull,
        endD: fmt(DateFormat.d, e),
        sameMonth: s.month == e.month,
      );
      if (short != null) return short;
    }
    return '$startFull → $endFull';
  }
  final endMd = fmt(DateFormat.MMMd, e);
  if (s.month == e.month) {
    // Jour en tête (fr, de, es, it, pt, pl) : « 21 → 23 déc. » ;
    // mois en tête (en, ko, ja) : « Dec 21 → 23 », « 12月21日 → 23日 ».
    // ZOE 01/12 — on teste si la date commence par le JOUR, pas par un
    // chiffre : en coréen et en japonais le MOIS est un chiffre (« 12월 18일 »),
    // l'ancien test donnait « 15일 → 12월 18일 » (mois après la fin).
    if (endMd.startsWith(fmt(DateFormat.d, e))) {
      return '${_startDay676(fmt(DateFormat.d, s), fmt(DateFormat.d, e), endMd)} → $endMd';
    }
    return '${fmt(DateFormat.MMMd, s)} → ${fmt(DateFormat.d, e)}';
  }
  return '${fmt(DateFormat.MMMd, s)} → $endMd';
}

/// 676 — plage dont les deux jours sont dans la même année, qui n'est pas
/// l'année en cours : la forme la plus courte avec l'année écrite UNE fois.
/// Logique pure (les textes sont déjà formatés dans la langue), `null` quand
/// la forme de la langue n'est pas reconnue : l'appelant garde alors la forme
/// longue d'avant, jamais un texte faux.
///   · année en tête (ko, ja) : elle reste sur le DÉBUT ;
///   · année en queue (fr, de, es, it, pt, pl, en) : elle reste sur la FIN.
String? _sameOtherYear676({
  required String startMd,
  required String startFull,
  required String startD,
  required String endMd,
  required String endFull,
  required String endD,
  required bool sameMonth,
}) {
  if (startMd.isEmpty || endMd.isEmpty || startD.isEmpty || endD.isEmpty) {
    return null;
  }
  // Année en tête : « 2026년 12월 25일 » finit par « 12월 25일 ».
  if (startFull != startMd &&
      startFull.endsWith(startMd) &&
      endFull.endsWith(endMd)) {
    return sameMonth ? '$startFull → $endD' : '$startFull → $endMd';
  }
  // Année en queue : « 28 déc. 2026 », « Dec 28, 2026 » commencent par le
  // jour et le mois.
  if (endFull == endMd || !endFull.startsWith(endMd)) return null;
  if (!sameMonth) return '$startMd → $endFull';
  // Jour en tête : « 25 → 28 déc. 2026 » (« 25. → 28. Dez. 2026 »).
  if (endFull.startsWith(endD) && startMd.startsWith(startD)) {
    return '${_startDay676(startD, endD, endFull)} → $endFull';
  }
  // Mois en tête : « Dec 25 → 28, 2026 ».
  return '$startMd → $endD${endFull.substring(endMd.length)}';
}

/// 676 (BOB, relevé de ZOE) — le jour de DÉBUT prend la même marque que le jour
/// de fin : en allemand le jour s'écrit « 28. », donc « 25. → 28. Dez. » et non
/// « 25 → 28. Dez. ». Les langues sans point (fr, es, it, pt, pl) ne changent pas.
/// [endText] commence par [endD] (« 28. Dez. », « 28 déc. 2026 »). Pure.
String _startDay676(String startD, String endD, String endText) =>
    endText.startsWith('$endD.') && !startD.endsWith('.') ? '$startD.' : startD;

String _ymd651(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

String? _nullIfEmpty(String? s) => (s ?? '').trim().isEmpty ? null : s;

/// Proposition de prix du propriétaire EN ATTENTE de réponse.
class PendingOffer651 {
  const PendingOffer651({
    required this.amount,
    required this.currency,
    this.expiresAt,
  });

  /// Total proposé (commission comprise), devise de la candidature.
  final double amount;
  final String currency;
  final DateTime? expiresAt;

  /// Ce que le prestataire toucherait : même formule que le serveur
  /// (`priceOffer2211.negotiatedPricing` : brut = total ÷ (1 + taux)).
  double netFor(double commissionRate) {
    final r = commissionRate >= 0 && commissionRate <= 1 ? commissionRate : 0.2;
    return (amount / (1 + r) * 100).roundToDouble() / 100;
  }

  /// Dernière proposition en attente et non échue, sinon null.
  static PendingOffer651? fromRaw(dynamic block, {DateTime? now}) {
    if (block is! Map) return null;
    final offers = block['offers'];
    if (offers is! List || offers.isEmpty) return null;
    final at = now ?? DateTime.now();
    for (var i = offers.length - 1; i >= 0; i--) {
      final o = offers[i];
      if (o is! Map) continue;
      if (_str651(o['status']).toLowerCase() != 'pending') continue;
      final exp = DateTime.tryParse(_str651(o['expiresAt']));
      if (exp != null && !exp.isAfter(at)) return null; // échue
      final amount = _num651(o['amount']);
      if (amount == null || amount <= 0) return null;
      return PendingOffer651(
        amount: amount,
        currency: _str651(o['currency']).toUpperCase().isEmpty
            ? 'EUR'
            : _str651(o['currency']).toUpperCase(),
        expiresAt: exp,
      );
    }
    return null;
  }
}

/// Une candidature envoyée par le gardien / promeneur (GET /applications/my).
class MyApplication651 {
  const MyApplication651({
    required this.id,
    required this.ownerName,
    required this.petName,
    required this.serviceType,
    required this.status,
    required this.dates,
    this.serviceLocation = '',
    this.placeChosen667 = false,
    this.ownerAvatarUrl = '',
    this.ownerId = '',
    this.postId = '',
    this.total,
    this.net,
    this.commissionRate = 0.2,
    this.currency = 'EUR',
    this.offer,
    this.distanceKm655,
    this.otherChosen655 = false,
    this.bookingId = '',
    this.bookingStatus = '',
    this.bookingPaymentStatus = '',
    this.lastOfferStatus = '',
    this.negotiated = false,
    this.minePrice665 = false,
    this.canPropose665 = false,
    this.minNet665,
    this.maxNet665,
    this.currentNet665,
  });

  /// 665 — « Proposer mon prix » (`providerPrice665View` du serveur) : le prix
  /// actuel vient de moi, je peux (re)proposer, et entre quelles bornes.
  final bool minePrice665;
  final bool canPropose665;
  final double? minNet665;
  final double? maxNet665;
  final double? currentNet665;

  /// 661 (suivi prestataire) — réservation créée quand le propriétaire l'a
  /// choisi(e) ('' sinon) et son état brut (repli quand la liste des
  /// réservations n'est pas encore chargée).
  final String bookingId;
  final String bookingStatus;
  final String bookingPaymentStatus;

  /// 661 — état de la DERNIÈRE proposition de prix (pending | accepted |
  /// declined | expired | cancelled | ''), et prix négocié en vigueur.
  final String lastOfferStatus;
  final bool negotiated;

  final String id;
  /// Lot 9 (BOB B) — distance PUBLIQUE demande ↔ mon profil (serveur), la
  /// même que voit le propriétaire sur ma carte de candidat ; null si absente.
  final double? distanceKm655;
  /// BOB 06/12 (serveur 655e) — le propriétaire a retenu une autre
  /// candidature, ni payée ni annulée : la mienne reste ouverte.
  final bool otherChosen655;
  final String ownerName;
  final String ownerAvatarUrl;
  /// 655 (audit P3-30) — pour « Voir la demande » et « Écrire à Camille ».
  final String ownerId;
  final String postId;
  final String petName;
  final String serviceType;

  /// 677 — lieu de la garde, et « vraiment choisi » (absent du serveur = pas choisi).
  final String serviceLocation;
  final bool placeChosen667;

  /// pending | accepted | rejected.
  final String status;
  final String dates;
  final double? total;
  final double? net;
  final double commissionRate;
  final String currency;
  final PendingOffer651? offer;

  String get ownerFirstName {
    final n = ownerName.trim();
    if (n.isEmpty) return '';
    return n.split(RegExp(r'\s+')).first;
  }

  /// 663 (consolidation) — une proposition reçue APRÈS le choix (paiement pas encore fait) est aussi à traiter :
  /// elle doit remonter en tête de « Mes candidatures » (avant : seulement les candidatures en attente).
  bool get hasPendingOffer =>
      offer != null &&
      (status == 'pending' ||
          (status == 'accepted' && bookingPaymentStatus != 'paid'));

  factory MyApplication651.fromJson(Map<String, dynamic> j, {DateTime? now}) {
    final owner = j['owner'] is Map ? j['owner'] as Map : const {};
    final avatar = owner['avatar'];
    final avatarUrl = avatar is Map
        ? _str651(avatar['url'])
        : _str651(avatar ?? owner['profilePicture']);
    var pet = _str651(j['petName']);
    if (pet.isEmpty && j['pets'] is List && (j['pets'] as List).isNotEmpty) {
      final p = (j['pets'] as List).first;
      if (p is Map) pet = _str651(p['petName']);
    }
    final pricing = j['pricing'] is Map ? j['pricing'] as Map : const {};
    final mine665 = j['providerPrice665View'] is Map ? j['providerPrice665View'] as Map : const {};
    final rate = _num651(pricing['commissionRate']);
    final cur = _str651(pricing['currency']).toUpperCase();
    return MyApplication651(
      id: _str651(j['id'] ?? j['_id']),
      ownerName: _str651(owner['name']),
      ownerAvatarUrl: avatarUrl,
      ownerId: _str651(owner['id'] ?? owner['_id'] ?? j['ownerId']),
      postId: _str651(j['postId'] is Map ? (j['postId']['_id'] ?? j['postId']['id']) : j['postId']),
      petName: pet,
      serviceType: _str651(j['serviceType']),
      serviceLocation: _str651(j['serviceLocation']),
      placeChosen667: j['placeChosen667'] == true,
      status: _str651(j['status']).toLowerCase(),
      dates: dateRange651(
        startDate: _str651(j['startDate']),
        serviceDate: _str651(j['serviceDate']),
        serviceDay: ServiceDay650.clean(j['serviceDay']),
        endDate: _str651(j['endDate']),
        endDay: ServiceDay650.clean(j['endDay']),
        dayOnly: ServiceDay650.flag(j['dayOnly']),
        now: now,
      ),
      total: _num651(pricing['totalPrice']),
      net: _num651(pricing['netPayout'] ?? pricing['netAmount']),
      commissionRate: rate ?? 0.2,
      currency: cur.isEmpty ? 'EUR' : cur,
      offer: PendingOffer651.fromRaw(j['priceOffer2211'], now: now),
      otherChosen655: j['otherChosen655'] == true,
      bookingId: _bookingField651(j['bookingId'], 'id'),
      bookingStatus: _bookingField651(j['bookingId'], 'status').toLowerCase(),
      bookingPaymentStatus:
          _bookingField651(j['bookingId'], 'paymentStatus').toLowerCase(),
      lastOfferStatus: _lastOfferStatus651(j['priceOffer2211']),
      // 665 — « prix convenu » : pas un prix que je suis seul(e) à proposer.
      negotiated: pricing['negotiated2211'] == true && !(mine665['mine'] == true),
      minePrice665: mine665['mine'] == true,
      canPropose665: mine665['canPropose'] == true,
      minNet665: _num651(mine665['minNet']),
      maxNet665: _num651(mine665['maxNet']),
      currentNet665: _num651(mine665['currentNet']),
      distanceKm655: serverKm655(j['distanceKm655'] ??
          (j['postId'] is Map ? (j['postId'] as Map)['distanceKm655'] : null)),
    );
  }
}

/// 661 — champ de la réservation liée : `bookingId` est soit un identifiant,
/// soit la réservation peuplée par le serveur (`_id` / `id`, `status`…).
String _bookingField651(dynamic raw, String field) {
  if (raw == null) return '';
  if (raw is Map) {
    if (field == 'id') return _str651(raw['id'] ?? raw['_id']);
    return _str651(raw[field]);
  }
  return field == 'id' ? _str651(raw) : '';
}

/// 661 — état de la dernière proposition de prix ('' sans proposition).
String _lastOfferStatus651(dynamic block) {
  if (block is! Map) return '';
  final offers = block['offers'];
  if (offers is! List || offers.isEmpty) return '';
  final o = offers.last;
  return o is Map ? _str651(o['status']).toLowerCase() : '';
}

/// Liste triée : propositions de prix à traiter d'abord, puis en attente,
/// puis le reste (ordre du serveur conservé dans chaque groupe).
List<MyApplication651> sortMyApplications651(List<MyApplication651> list) {
  int rank(MyApplication651 a) {
    if (a.hasPendingOffer) return 0;
    if (a.status == 'pending') return 1;
    if (a.status == 'accepted') return 2;
    return 3;
  }

  final indexed = list.asMap().entries.toList()
    ..sort((x, y) {
      final r = rank(x.value).compareTo(rank(y.value));
      return r != 0 ? r : x.key.compareTo(y.key);
    });
  return indexed.map((e) => e.value).toList();
}

/// Clé de libellé du statut d'une candidature.
String statusKey651(String status) {
  switch (status) {
    case 'accepted':
      return 'ux651_status_accepted';
    case 'rejected':
      return 'ux651_status_rejected';
    default:
      return 'ux651_status_pending';
  }
}

// ───────────── 3. cloche du propriétaire : de quelle demande ? ─────────────

/// Ligne « Garde · Rex · 15 déc. 2026 → 18 janv. 2027 » pour une
/// notification qui porte `applicationId` (ou `postId`) d'une candidature
/// reçue. '' quand on ne sait pas (la carte reste comme avant).
String requestLine651(
  Map<String, dynamic> data,
  Iterable<ApplicationModel> applications,
) {
  final appId = _str651(data['applicationId']);
  final postId = _str651(data['postId']);
  if (appId.isEmpty && postId.isEmpty) return '';
  ApplicationModel? hit;
  for (final a in applications) {
    if (appId.isNotEmpty && a.id == appId) {
      hit = a;
      break;
    }
  }
  if (hit == null && postId.isNotEmpty) {
    for (final a in applications) {
      if ((a.postId ?? '') == postId) {
        hit = a;
        break;
      }
    }
  }
  if (hit == null) return '';
  final when = dateRange651(
    startDate: hit.startDate,
    serviceDate: hit.serviceDate,
    serviceDay: hit.serviceDay,
    endDate: hit.endDate,
    endDay: hit.endDay,
    dayOnly: hit.dayOnly,
  );
  final parts = <String>[
    serviceLabel651(hit.serviceType),
    hit.petName.trim(),
    when,
  ].where((s) => s.isNotEmpty).toList();
  if (parts.isEmpty) return '';
  return 'ux651_notif_about'.tr.replaceAll('{what}', parts.join(' · '));
}

/// Les notifications du propriétaire qui parlent d'une candidature reçue.
bool isOwnerApplicationNotif651(String type, String recipientRole) {
  final t = type.toLowerCase();
  final r = recipientRole.toLowerCase();
  if (r != 'owner') return false;
  return t == 'application_new' ||
      t == 'request_expiry_617' ||
      t == 'application_pricing_updated';
}

// ───────────── 4. bandeau du propriétaire : qui a fait l'action ? ─────────────

/// La réservation [bookingId] vient-elle d'une candidature que le PROPRIÉTAIRE
/// a choisie (le serveur crée alors la réservation « agreed » depuis la
/// candidature, sans acceptation du prestataire) ?
bool ownerChoseBooking651(
  String bookingId,
  Iterable<ApplicationModel> applications,
) {
  if (bookingId.isEmpty) return false;
  for (final a in applications) {
    if ((a.bookingId ?? '') == bookingId) return true;
  }
  return false;
}

/// Titre du bandeau « à payer » : « Tu as choisi Léa ! » si le propriétaire a
/// choisi la candidature, sinon null (le titre « Léa a accepté ! » reste juste :
/// c'est le prestataire qui a accepté une demande envoyée).
String? ownerPayTitle651({
  required String bookingId,
  required String providerName,
  required int extraCount,
  required Iterable<ApplicationModel> applications,
}) {
  if (!ownerChoseBooking651(bookingId, applications)) return null;
  if (extraCount > 0) {
    return 'ux651_owner_chose_title_extra'
        .tr
        .replaceAll('{name}', providerName)
        .replaceAll('{count}', '$extraCount');
  }
  return 'ux651_owner_chose_title'.tr.replaceAll('{name}', providerName);
}

// ───────────── 5. « Traduire » sous un message déjà dans ma langue ─────────────

// 667 (ZOE, vu par PAM : « Translate » sous un message déjà en anglais) —
// listes élargies aux mots d'une conversation (« Perfect, see you soon! »
// n'avait AUCUN mot reconnu : le bouton restait). Seuls les mots PROPRES à une
// langue comptent (« de », « no », « i », « to »… sont dans plusieurs listes et
// ne départagent rien), plus les lettres propres à une langue (ñ ¿ ¡, ß, ą ł…).
const Map<String, List<String>> _stop651 = <String, List<String>>{
  'fr': [
    'le', 'la', 'les', 'de', 'des', 'du', 'et', 'est', 'un', 'une', 'je',
    'tu', 'il', 'nous', 'vous', 'pour', 'pas', 'que', 'qui', 'avec', 'mon',
    'ton', 'ma', 'ta', 'mes', 'tes', 'bonjour', 'merci', 'oui', 'chien',
    'chat', 'demain', 'ce', 'sur', 'dans', 'au', 'aux', 'suis', 'es', 'sont',
    "c'est", "j'ai", 'ne', 'peux', 'veux', 'salut', 'disponible', 'garde',
    'parfait', 'génial', "d'accord", 'ça', 'bien', 'très', 'bientôt',
    "aujourd'hui", 'soir', 'matin', 'balade', 'balades', 'promenade',
    'croquettes', "j'habite", 'adore', 'aime', 'aussi', 'mais', 'où', 'fait',
    'faire', 'être', 'avoir', 'ai', 'vais', 'peut', 'quand', 'plus', 'tout',
    'tous', 'chez', 'notre', 'votre', 'cette', 'ces', 'déjà', 'encore',
    'beaucoup', 'noté', 'jour', 'jours', 'semaine', 'heure', 'deux', 'lui',
    'elle', 'moi', 'toi', 'ici', 'là', 'après', 'avant', 'voilà', 'coucou',
    'rassure', "t'envoie", 'laisse', 'souci', 'habitude', 'gamelle', 'eau',
    'libre',
  ],
  'en': [
    'the', 'and', 'is', 'are', 'you', 'your', "i'm", 'my', 'of', 'for',
    'with', 'not', 'it', "it's", 'this', 'that', 'hello', 'hi', 'hey',
    'thanks', 'thank', 'yes', 'dog', 'cat', 'tomorrow', 'today', 'tonight',
    'can', 'would', 'could', 'should', 'be', 'have', 'has', 'had', 'what',
    'when', 'where', 'how', 'available', 'walk', 'walks', 'please', 'at',
    'see', 'soon', 'great', 'perfect', 'awesome', 'good', 'sure', 'okay',
    'sounds', 'love', 'he', 'she', "he's", "she's", 'we', 'they', 'just',
    'really', 'right', 'got', 'get', "let's", "i'll", "i've", "don't",
    "can't", 'worries', 'from', 'about', 'time', 'day', 'week', 'morning',
    'evening', 'food', 'there', 'here', 'very', 'much', 'free', 'need',
    'needs', 'going', 'him', 'her', 'our', 'us', 'were', 'did', 'does',
    'if', 'but', 'or', 'back', 'leash', 'bring', 'every', 'nice', 'sorry',
    'welcome', 'bye', 'work', 'works', 'live', 'by', 'meet', 'which',
    // Mots partagés avec une autre langue : listés pour ne départager rien.
    'i', 'to', 'no', 'am',
  ],
  'es': [
    'el', 'la', 'los', 'las', 'de', 'y', 'es', 'un', 'una', 'yo', 'tu', 'que',
    'con', 'por', 'para', 'no', 'mi', 'hola', 'gracias', 'sí', 'si', 'perro',
    'gato', 'mañana', 'estoy', 'puedo', 'del', 'en', 'muy', 'está', 'estás',
    'pero', 'también', 'bien', 'vale', 'genial', 'perfecto', 'claro',
    'hasta', 'luego', 'vemos', 'paseo', 'paseos', 'al', 'lo', 'cuando',
    'dónde', 'cómo', 'qué', 'día', 'días', 'semana', 'hoy', 'noche', 'aquí',
    'gusta', 'encanta', 'tiene', 'tengo', 'necesita', 'voy', 'vamos', 'nada',
    'mucho', 'muchas', 'pienso', 'quedamos', 'estupendo', 'anotado', 'mando',
    'correa', 'cuenco', 'llevaré', 'acostumbrado', 'pasa', 'libre',
    'problema', 'ha',
  ],
  'de': [
    'der', 'die', 'das', 'und', 'ist', 'ich', 'du', 'nicht', 'mit', 'für',
    'ein', 'eine', 'mein', 'dein', 'hallo', 'danke', 'ja', 'hund', 'katze',
    'morgen', 'bin', 'kann', 'auf', 'zu', 'es', 'wir', 'sie', 'gerne', 'gern',
    'perfekt', 'toll', 'prima', 'klar', 'bis', 'dann', 'heute', 'abend',
    'uhr', 'gassi', 'spaziergang', 'hat', 'haben', 'habe', 'wird', 'sind',
    'auch', 'aber', 'oder', 'wenn', 'wie', 'wo', 'schon', 'noch', 'sehr',
    'viel', 'vielen', 'dank', 'gut', 'kein', 'keine', 'mir', 'dir', 'uns',
    'im', 'am', 'zum', 'zur', 'einen', 'nach', 'bei', 'freue', 'freuen',
    'tschüss', 'passt', 'schicke', 'jeden', 'tag', 'zeit', 'wasser', 'napf',
  ],
  'it': [
    'il', 'lo', 'la', 'gli', 'le', 'di', 'e', 'è', 'un', 'una', 'io', 'tu',
    'che', 'con', 'per', 'non', 'mio', 'ciao', 'grazie', 'sì', 'cane',
    'gatto', 'domani', 'sono', 'posso', 'del', 'della', 'molto', 'perfetto',
    'ottimo', 'bene', 'anche', 'ma', 'quando', 'dove', 'come', 'oggi', 'sera',
    'mattina', 'passeggiata', 'passeggiate', 'ci', 'vediamo', 'ti', 'ho',
    'hai', 'ha', 'abbiamo', 'sei', 'nel', 'nella', 'alle', 'dal', 'tutto',
    'tutti', 'giorno', 'giorni', 'lui', 'lei', 'noi', 'voi', 'cosa', 'bello',
    'crocchette', 'guinzaglio', 'mille', 'presto', 'prego', 'mando',
    'libera', 'tranquilla', 'tranquillo', 'ciotola', 'acqua', 'problema',
    'si', 'da', 'mi', 'al', 'no',
  ],
  'pt': [
    'os', 'as', 'de', 'e', 'é', 'um', 'uma', 'eu', 'tu', 'você',
    'que', 'com', 'por', 'para', 'não', 'meu', 'olá', 'obrigado', 'obrigada',
    'sim', 'cão', 'gato', 'amanhã', 'estou', 'posso', 'do', 'da', 'muito',
    'também', 'bem', 'ótimo', 'perfeito', 'até', 'logo', 'passeio',
    'passeios', 'hoje', 'noite', 'manhã', 'aqui', 'ele', 'ela', 'nós', 'tem',
    'tenho', 'precisa', 'vou', 'em', 'na', 'pelo', 'pela', 'mas', 'onde',
    'ração', 'trela', 'dá', 'jeito', 'combinado', 'fixe', 'adorar', 'moro',
    'dois', 'passos', 'fico', 'descansada', 'descansado', 'faz', 'mal',
    'no', 'problema', 'sei', 'sem', 'às', 'segunda', 'anotado', 'envio',
    'dias', 'deixo',
  ],
  'pl': [
    'i', 'w', 'na', 'z', 'jest', 'nie', 'to', 'się', 'że', 'ja', 'ty', 'mój',
    'dzień', 'dobry', 'cześć', 'dziękuję', 'dzięki', 'tak', 'pies', 'kot',
    'jutro', 'jestem', 'mogę', 'do', 'od', 'bardzo', 'świetnie', 'dobrze',
    'będzie', 'będę', 'mam', 'masz', 'jak', 'kiedy', 'gdzie', 'co', 'czy',
    'ale', 'też', 'już', 'jeszcze', 'dziś', 'dzisiaj', 'wieczorem', 'rano',
    'spacer', 'spaceru', 'zdjęcia', 'zdjęcie', 'wyślę', 'smycz', 'karma',
    'pozdrawiam', 'proszę', 'pewno', 'potem', 'mnie', 'ciebie', 'wolny',
  ],
};

/// 667 — lettres propres à une langue (chacune compte une fois).
const Map<String, String> _letters667 = <String, String>{
  'es': 'ñ¿¡',
  'pt': 'ãõ',
  'de': 'ßäöü',
  'pl': 'ąćęłńśźż',
  'fr': 'çœêûëïîâ',
  'it': 'ìò',
};

/// Mot → langues qui le contiennent (calculé une fois).
final Map<String, Set<String>> _owners667 = () {
  final Map<String, Set<String>> m = <String, Set<String>>{};
  _stop651.forEach((String lang, List<String> words) {
    for (final String w in words) {
      (m[w] ??= <String>{}).add(lang);
    }
  });
  return m;
}();

/// `true` seulement quand on est SÛR que [text] est déjà dans la langue
/// [lang] de l'app : même écriture (coréen, japonais), ou, pour les langues à
/// alphabet latin, des mots et des lettres PROPRES à [lang] nettement plus
/// nombreux que ceux de toute autre langue. Dans le doute : `false` (le bouton
/// reste).
bool sameLanguage651(String text, String lang) {
  final t = text.trim();
  final l = lang.toLowerCase().split(RegExp('[-_]')).first;
  if (t.isEmpty) return false;
  final hangul = RegExp(r'[가-힯]').hasMatch(t);
  final kana = RegExp(r'[぀-ヿ]').hasMatch(t);
  final cjk = RegExp(r'[一-鿿]').hasMatch(t);
  if (l == 'ko') return hangul;
  if (l == 'ja') return kana || (cjk && !hangul);
  if (hangul || kana || cjk) return false;
  if (!_stop651.containsKey(l)) return false;
  final String lower = t.toLowerCase().replaceAll('’', "'");
  final words = lower
      .split(RegExp(r"[^a-zà-ÿąćęłńóśźżß']+"))
      .map((String w) => w.replaceAll(RegExp(r"^'+|'+$"), ''))
      .where((w) => w.isNotEmpty)
      .toList();
  if (words.isEmpty) return false;
  int score(String code) {
    var n = 0;
    for (final String w in words) {
      final Set<String>? owners = _owners667[w];
      if (owners != null && owners.length == 1 && owners.first == code) n++;
    }
    final String letters = _letters667[code] ?? '';
    for (final int r in letters.runes) {
      if (lower.contains(String.fromCharCode(r))) n++;
    }
    return n;
  }

  final mine = score(l);
  if (mine == 0) return false;
  for (final code in _stop651.keys) {
    if (code == l) continue;
    if (score(code) >= mine) return false;
  }
  return true;
}

// ───────────── 6. accueil prestataire : titre du bandeau ─────────────

/// Titre / sous-titre du bandeau d'état : « Pas de demande en attente » SEULEMENT
/// quand la liste « Autour de moi » est vide.
({String title, String subtitle})? heroStatusForCount651(int count) {
  if (count <= 0) return null;
  return (
    title: count == 1
        ? 'ux651_hero_found_one'.tr
        : 'ux651_hero_found_n'.tr.replaceAll('{n}', '$count'),
    subtitle: 'ux651_hero_found_sub'.tr,
  );
}

/// 651b (ZOE, 01/12) — bandeau selon les demandes du fil où il n'a PAS encore
/// postulé ([open]) parmi toutes celles affichées ([total]) :
///   · fil vide → null (« Pas de demande en attente », comme avant) ;
///   · aucune postulée → « 3 demandes près de chez toi · propose tes services » ;
///   · une partie postulée → « Encore 1 demande pour toi · propose… » ;
///   · toutes postulées → « Tu as postulé · on te prévient dès que le
///     propriétaire choisit » (plus d'invitation sur une demande déjà faite).
({String title, String subtitle})? heroStatusForFeed651({
  required int total,
  required int open,
}) {
  if (total <= 0) return null;
  final o = open.clamp(0, total);
  if (o == 0) {
    return (
      title: 'ux651_hero_applied_title'.tr,
      subtitle: 'ux651_hero_applied_sub'.tr,
    );
  }
  if (o == total) return heroStatusForCount651(total);
  return (
    title: o == 1
        ? 'ux651_hero_open_one'.tr
        : 'ux651_hero_open_n'.tr.replaceAll('{n}', '$o'),
    subtitle: 'ux651_hero_found_sub'.tr,
  );
}

// ───────────── 651b · proposition de prix ouverte depuis un autre profil ─────────────

/// Profil prestataire où ouvrir « Mes candidatures » (null → liste des
/// notifications). [wanted] = rôle destinataire de la notification
/// (`role=` de la route), [available] = profils du compte (`availableRoles`).
///   · profil actif = rôle voulu → lui ;
///   · le compte a le rôle voulu → bascule sur lui ;
///   · rôle inconnu : profil actif prestataire → lui ; sinon l'unique profil
///     prestataire du compte ; deux (ou aucun) → null (on ne devine pas).
String? myApplicationsRole651({
  required String current,
  String? wanted,
  required Iterable<String> available,
}) {
  bool provider(String r) => r == 'sitter' || r == 'walker';
  final cur = current.toLowerCase().trim();
  final w = (wanted ?? '').toLowerCase().trim();
  final have = available.map((r) => r.toLowerCase().trim()).toSet();
  if (provider(w)) {
    if (cur == w || have.contains(w)) return w;
    return null;
  }
  if (provider(cur)) return cur;
  final providers = have.where(provider).toList();
  return providers.length == 1 ? providers.first : null;
}

// ───────────── 651b · carte « Mes candidatures » toujours à jour ─────────────

/// Incrémenté quand une notification de candidature / proposition de prix
/// arrive (socket ou push au premier plan) : la carte de l'accueil se recharge.
final RxInt myApplicationsPing651 = 0.obs;

/// Types qui changent « Mes candidatures » du prestataire.
bool touchesMyApplications651(String type) {
  final t = type.toLowerCase().trim();
  return t.startsWith('application_') ||
      t.startsWith('price_offer') ||
      t.startsWith('pay_later') ||
      t.startsWith('booking_'); // 664 — payée, annulée… : la page ouverte se met à jour elle aussi
}

/// P3 (ZOE 06/12) — incrémenté dès que le prestataire répond à une
/// proposition de prix (Accepter / Garder mon prix) : l'accueil recharge ses
/// cartes tout de suite, sans attendre le tirer-pour-rafraîchir, le retour au
/// premier plan ou la notification.
final RxInt priceOfferAnswered655 = 0.obs;

void pingMyApplications651(String type) {
  if (touchesMyApplications651(type)) myApplicationsPing651.value++;
}
