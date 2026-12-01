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
import 'package:get/get.dart';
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

/// « 15 déc. 2026 → 18 janv. 2027 » (un seul jour : « 15 déc. 2026 »).
String dateRange651({
  String? startDate,
  String? serviceDate,
  String? serviceDay,
  String? endDate,
  String? endDay,
  bool? dayOnly,
}) {
  final start = BookingDateFormat.serviceDay(
      _nullIfEmpty(startDate), serviceDate, serviceDay, dayOnly);
  final end = BookingDateFormat.serviceDay(
      _nullIfEmpty(endDate), null, endDay, dayOnly);
  if (start.isEmpty) return end;
  if (end.isEmpty || end == start) return start;
  return '$start → $end';
}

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
    this.ownerAvatarUrl = '',
    this.total,
    this.net,
    this.commissionRate = 0.2,
    this.currency = 'EUR',
    this.offer,
  });

  final String id;
  final String ownerName;
  final String ownerAvatarUrl;
  final String petName;
  final String serviceType;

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

  bool get hasPendingOffer => offer != null && status == 'pending';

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
    final rate = _num651(pricing['commissionRate']);
    final cur = _str651(pricing['currency']).toUpperCase();
    return MyApplication651(
      id: _str651(j['id'] ?? j['_id']),
      ownerName: _str651(owner['name']),
      ownerAvatarUrl: avatarUrl,
      petName: pet,
      serviceType: _str651(j['serviceType']),
      status: _str651(j['status']).toLowerCase(),
      dates: dateRange651(
        startDate: _str651(j['startDate']),
        serviceDate: _str651(j['serviceDate']),
        serviceDay: ServiceDay650.clean(j['serviceDay']),
        endDate: _str651(j['endDate']),
        endDay: ServiceDay650.clean(j['endDay']),
        dayOnly: ServiceDay650.flag(j['dayOnly']),
      ),
      total: _num651(pricing['totalPrice']),
      net: _num651(pricing['netPayout'] ?? pricing['netAmount']),
      commissionRate: rate ?? 0.2,
      currency: cur.isEmpty ? 'EUR' : cur,
      offer: PendingOffer651.fromRaw(j['priceOffer2211'], now: now),
    );
  }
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

/// Ligne « Garde à domicile · Rex · 15 déc. 2026 → 18 janv. 2027 » pour une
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

const Map<String, List<String>> _stop651 = <String, List<String>>{
  'fr': [
    'le', 'la', 'les', 'de', 'des', 'du', 'et', 'est', 'un', 'une', 'je',
    'tu', 'il', 'nous', 'vous', 'pour', 'pas', 'que', 'qui', 'avec', 'mon',
    'ton', 'ma', 'ta', 'mes', 'tes', 'bonjour', 'merci', 'oui', 'chien',
    'chat', 'demain', 'ce', 'sur', 'dans', 'au', 'aux', 'suis', 'es', 'sont',
    "c'est", "j'ai", 'ne', 'peux', 'veux', 'salut', 'disponible', 'garde',
  ],
  'en': [
    'the', 'and', 'is', 'are', 'you', 'your', 'i', 'my', 'to', 'of', 'for',
    'with', 'not', 'it', 'this', 'that', 'hello', 'hi', 'thanks', 'thank',
    'yes', 'dog', 'cat', 'tomorrow', 'can', 'will', 'be', 'have', "i'm",
    'what', 'when', 'available', 'walk', 'please', 'on', 'in', 'at',
  ],
  'es': [
    'el', 'la', 'los', 'las', 'de', 'y', 'es', 'un', 'una', 'yo', 'tu', 'que',
    'con', 'por', 'para', 'no', 'mi', 'hola', 'gracias', 'sí', 'si', 'perro',
    'gato', 'mañana', 'estoy', 'puedo', 'del', 'en', 'muy', 'está',
  ],
  'de': [
    'der', 'die', 'das', 'und', 'ist', 'ich', 'du', 'nicht', 'mit', 'für',
    'ein', 'eine', 'mein', 'dein', 'hallo', 'danke', 'ja', 'hund', 'katze',
    'morgen', 'bin', 'kann', 'auf', 'zu', 'es', 'wir', 'sie', 'gerne',
  ],
  'it': [
    'il', 'lo', 'la', 'gli', 'le', 'di', 'e', 'è', 'un', 'una', 'io', 'tu',
    'che', 'con', 'per', 'non', 'mio', 'ciao', 'grazie', 'sì', 'cane',
    'gatto', 'domani', 'sono', 'posso', 'del', 'della', 'molto',
  ],
  'pt': [
    'o', 'a', 'os', 'as', 'de', 'e', 'é', 'um', 'uma', 'eu', 'tu', 'você',
    'que', 'com', 'por', 'para', 'não', 'meu', 'olá', 'obrigado', 'obrigada',
    'sim', 'cão', 'gato', 'amanhã', 'estou', 'posso', 'do', 'da', 'muito',
  ],
  'pl': [
    'i', 'w', 'na', 'z', 'jest', 'nie', 'to', 'się', 'że', 'ja', 'ty', 'mój',
    'dzień', 'dobry', 'cześć', 'dziękuję', 'tak', 'pies', 'kot', 'jutro',
    'jestem', 'mogę', 'do', 'od', 'bardzo',
  ],
};

/// `true` seulement quand on est SÛR que [text] est déjà dans la langue
/// [lang] de l'app : même écriture (coréen, japonais), ou, pour les langues à
/// alphabet latin, des mots courants de [lang] nettement plus nombreux que
/// ceux de toute autre langue. Dans le doute : `false` (le bouton reste).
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
  final words = t
      .toLowerCase()
      .replaceAll('’', "'")
      .split(RegExp(r"[^a-zà-ÿąćęłńóśźżß']+"))
      .where((w) => w.isNotEmpty)
      .toList();
  if (words.isEmpty) return false;
  int score(String code) {
    final set = _stop651[code]!.toSet();
    return words.where(set.contains).length;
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
