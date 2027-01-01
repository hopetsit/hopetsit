// v586 (point 9) — demande ACTIVE d'un propriétaire, lue par un gardien /
// promeneur connecté (`GET /posts/requests/by-owner/:ownerId`). Ville seule,
// distance arrondie au km : jamais d'adresse ni de coordonnées.
import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/service_day650.dart';

class OwnerActiveRequestPet {
  final String id;
  final String name;
  final String category;
  const OwnerActiveRequestPet({required this.id, required this.name, this.category = ''});
}

class OwnerActiveRequest {
  final String id;
  final String ownerId;
  final List<String> serviceTypes;
  /// 677 — lieu de la garde, et « vraiment choisi par le propriétaire » (absent du serveur = pas choisi).
  final String serviceLocation;
  final bool placeChosen667;
  final DateTime? startDate;
  final DateTime? endDate;
  final String city;
  final int? distanceKm;
  final double budget;
  final String currency;
  /// 1011 — horaires souhaités (« HH:MM », '' = aucun) et « sans voiture ».
  final String timeFrom;
  final String timeTo;
  final bool ownerNoCar;
  /// 639 — nourriture fournie : true / false, ou null = non précisé.
  final bool? foodProvided;
  final List<String> petIds;
  final List<OwnerActiveRequestPet> pets;
  /// 650f — jour seul (true) / vraie heure (false) / inconnu (null), et jours
  /// du calendrier « AAAA-MM-JJ » au lieu de la garde ('' = inconnu).
  final bool? dayOnly;
  final String startDay;
  final String endDay;

  /// Statut de MA candidature : null (aucune) | pending | accepted | rejected.
  final String? myApplication;

  const OwnerActiveRequest({
    required this.id,
    required this.ownerId,
    this.serviceTypes = const <String>[],
    this.serviceLocation = '',
    this.placeChosen667 = false,
    this.startDate,
    this.endDate,
    this.city = '',
    this.distanceKm,
    this.budget = 0,
    this.currency = 'EUR',
    this.timeFrom = '',
    this.timeTo = '',
    this.ownerNoCar = false,
    this.foodProvided,
    this.petIds = const <String>[],
    this.pets = const <OwnerActiveRequestPet>[],
    this.myApplication,
    this.dayOnly,
    this.startDay = '',
    this.endDay = '',
  });

  String get budgetLabel => budget > 0 ? CurrencyHelper.formatCompact(currency, budget) : '';

  /// 1011 — « 09:00 – 18:00 » ou vide sans horaire.
  String get hoursLabel => hoursLabel1011(timeFrom, timeTo);

  factory OwnerActiveRequest.fromJson(Map<String, dynamic> j) {
    DateTime? d(dynamic v) => v == null ? null : DateTime.tryParse(v.toString());
    final pets = ((j['pets'] as List?) ?? const [])
        .whereType<Map>()
        .map((p) => OwnerActiveRequestPet(
              id: (p['id'] ?? '').toString(),
              name: (p['name'] ?? '').toString(),
              category: (p['category'] ?? '').toString(),
            ))
        .toList();
    final String? app = j['myApplication']?.toString();
    return OwnerActiveRequest(
      id: (j['id'] ?? j['_id'] ?? '').toString(),
      ownerId: (j['ownerId'] ?? '').toString(),
      serviceTypes: ((j['serviceTypes'] as List?) ?? const []).map((e) => e.toString()).toList(),
      serviceLocation: (j['serviceLocation'] ?? '').toString(),
      placeChosen667: j['placeChosen667'] == true,
      startDate: d(j['startDate']),
      endDate: d(j['endDate']),
      city: (j['city'] ?? '').toString(),
      distanceKm: (j['distanceKm'] as num?)?.round(),
      budget: (j['budget'] as num?)?.toDouble() ?? 0,
      // v587 — devise du budget saisi (sinon celle du propriétaire).
      currency: ((j['budgetCurrency'] ?? '').toString().isNotEmpty
              ? j['budgetCurrency']
              : (j['currency'] ?? 'EUR'))
          .toString(),
      dayOnly: ServiceDay650.flag(j['dayOnly']),
      startDay: ServiceDay650.clean(j['startDay']),
      endDay: ServiceDay650.clean(j['endDay']),
      timeFrom: cleanHm1011(j['timeFrom']),
      timeTo: cleanHm1011(j['timeTo']),
      ownerNoCar: parseBool1011(j['ownerNoCar']),
      foodProvided: parseTriBool1011(j['foodProvided']),
      petIds: ((j['petIds'] as List?) ?? const []).map((e) => e.toString()).where((e) => e.isNotEmpty).toList(),
      pets: pets,
      myApplication: (app == null || app.isEmpty) ? null : app,
    );
  }
}
