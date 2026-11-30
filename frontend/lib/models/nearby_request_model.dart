/// Lightweight model for the `/posts/requests/nearby` endpoint — used by the
/// PawMap "Demandes" layer (sitter / walker view) to drop markers for owner
/// reservation requests within a given radius.
///
/// Intentionally minimal: the backend returns a stripped-down payload (no
/// pets details, no photos) so the map stays fast. When the user taps a
/// marker we navigate to the full request detail screen which will load the
/// richer PostModel separately.
import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/service_day650.dart';

class NearbyRequestPost {
  final String id;
  final String ownerId;
  final String ownerName;
  final String ownerAvatar;
  final String body;
  final List<String> serviceTypes;
  final String serviceLocation;
  /// v587 (point 8) — point de rendez-vous d'une promenade ('' sinon).
  final String meetingPoint;
  final DateTime? startDate;
  final DateTime? endDate;
  final String city;
  final double lat;
  final double lng;
  final double distanceKm;
  final DateTime? createdAt;
  /// v584 — budget annoncé par le propriétaire (0 = non renseigné : la bulle
  /// n'affiche alors que l'icône du service) et sa devise.
  final double budget;
  final String currency;
  /// 1011 — horaires souhaités (« HH:MM », '' = aucun) et « sans voiture ».
  final String timeFrom;
  final String timeTo;
  final bool ownerNoCar;
  /// 639 — nourriture fournie : true / false, ou null = non précisé.
  final bool? foodProvided;
  /// 622 — vrai quand le serveur a donné une devise (budget ou propriétaire).
  /// Faux : `currency` vaut 'EUR' par défaut (mesuré le 25/10 : aucune des 22
  /// demandes ouvertes n'en porte) — l'estimation publique ne doit pas alors
  /// chercher des gardiens new-yorkais en euros.
  final bool currencyKnown;
  /// v584 — animaux de l'annonce (nécessaires pour « Proposer mes services »
  /// en un appui : une candidature porte toujours au moins un animal).
  final List<String> petIds;
  /// v584 — position approximative (~1 km) renvoyée par le serveur.
  final bool approx;
  /// 621 — mode de dates de la demande (`exact` | `approx` | `tbd`) et visites
  /// par jour (visite à domicile) : « Dates à prévoir » sur la bulle et
  /// « à partir de » calculé par le serveur pour « Ma demande ».
  final String dateMode;
  final int? visitsPerDay;
  /// 650f — jour seul (true) / vraie heure (false) / inconnu (null), et jours
  /// du calendrier « AAAA-MM-JJ » au lieu de la garde ('' = inconnu).
  final bool? dayOnly;
  final String startDay;
  final String endDay;

  const NearbyRequestPost({
    required this.id,
    required this.ownerId,
    required this.ownerName,
    required this.ownerAvatar,
    required this.body,
    required this.serviceTypes,
    required this.serviceLocation,
    this.meetingPoint = '',
    required this.startDate,
    required this.endDate,
    required this.city,
    required this.lat,
    required this.lng,
    required this.distanceKm,
    required this.createdAt,
    this.budget = 0,
    this.currency = 'EUR',
    this.currencyKnown = false,
    this.timeFrom = '',
    this.timeTo = '',
    this.ownerNoCar = false,
    this.foodProvided,
    this.petIds = const <String>[],
    this.approx = false,
    this.dateMode = '',
    this.visitsPerDay,
    this.dayOnly,
    this.startDay = '',
    this.endDay = '',
  });

  /// 621 — « dates à prévoir » : aucune date, candidatures indicatives.
  bool get isDatesTbd => dateMode == 'tbd' || (startDate == null && endDate == null && dateMode.isEmpty);

  /// « 25 € » (ou « $25 » en anglais) ou vide sans budget — lot D : même
  /// helper que partout ailleurs (`CurrencyHelper.formatCompact`).
  String get budgetLabel {
    if (budget <= 0) return '';
    return CurrencyHelper.formatCompact(currency, budget);
  }

  /// 1011 — « 09:00 – 18:00 » ou vide sans horaire.
  String get hoursLabel => hoursLabel1011(timeFrom, timeTo);

  factory NearbyRequestPost.fromJson(Map<String, dynamic> j) {
    DateTime? parseDate(dynamic v) {
      if (v == null) return null;
      return DateTime.tryParse(v.toString());
    }

    final loc = (j['location'] as Map?) ?? const {};
    final services = (j['serviceTypes'] as List?) ?? const [];

    return NearbyRequestPost(
      id: (j['id'] ?? j['_id'] ?? '').toString(),
      ownerId: (j['ownerId'] ?? '').toString(),
      ownerName: (j['ownerName'] ?? '').toString(),
      ownerAvatar: (j['ownerAvatar'] ?? '').toString(),
      body: (j['body'] ?? '').toString(),
      serviceTypes: services.map((s) => s.toString()).toList(),
      serviceLocation: (j['serviceLocation'] ?? '').toString(),
      meetingPoint: (j['meetingPoint'] ?? '').toString(),
      startDate: parseDate(j['startDate']),
      endDate: parseDate(j['endDate']),
      city: (loc['city'] ?? '').toString(),
      lat: (loc['lat'] as num?)?.toDouble() ?? 0.0,
      lng: (loc['lng'] as num?)?.toDouble() ?? 0.0,
      distanceKm: (j['distanceKm'] as num?)?.toDouble() ?? 0.0,
      createdAt: parseDate(j['createdAt']),
      budget: (j['budget'] as num?)?.toDouble() ?? 0.0,
      // v587 — devise du budget saisi (sinon celle du propriétaire).
      currency: ((j['budgetCurrency'] ?? '').toString().isNotEmpty
              ? j['budgetCurrency']
              : (j['currency'] ?? 'EUR'))
          .toString(),
      currencyKnown: (j['budgetCurrency'] ?? '').toString().isNotEmpty ||
          (j['currency'] ?? '').toString().isNotEmpty,
      dayOnly: ServiceDay650.flag(j['dayOnly']),
      startDay: ServiceDay650.clean(j['startDay']),
      endDay: ServiceDay650.clean(j['endDay']),
      timeFrom: cleanHm1011(j['timeFrom']),
      timeTo: cleanHm1011(j['timeTo']),
      ownerNoCar: parseBool1011(j['ownerNoCar']),
      foodProvided: parseTriBool1011(j['foodProvided']),
      petIds: ((j['petIds'] as List?) ?? const [])
          .map((e) => e is Map ? (e['_id'] ?? e['id'] ?? '').toString() : e.toString())
          .where((e) => e.isNotEmpty)
          .toList(),
      approx: j['approx'] == true || loc['approx'] == true,
      dateMode: (j['dateMode'] ?? '').toString(),
      visitsPerDay: (j['visitsPerDay'] as num?)?.toInt(),
    );
  }
}
