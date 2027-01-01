/// Lightweight model for the `/posts/requests/nearby` endpoint — used by the
/// PawMap "Demandes" layer (sitter / walker view) to drop markers for owner
/// reservation requests within a given radius.
///
/// Intentionally minimal: the backend returns a stripped-down payload (no
/// pets details, no photos) so the map stays fast. When the user taps a
/// marker we navigate to the full request detail screen which will load the
/// richer PostModel separately.
import 'package:hopetsit/models/post_model.dart' show PostPet, orderPets655;
import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/provider_distance655.dart' show serverKm655;
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/slot663.dart';

class NearbyRequestPost {
  final String id;
  final String ownerId;
  final String ownerName;
  final String ownerAvatar;
  final String body;
  final List<String> serviceTypes;
  final String serviceLocation;
  /// 677 — lieu vraiment choisi par le propriétaire (absent du serveur = pas choisi).
  final bool placeChosen667;
  /// v587 (point 8) — point de rendez-vous d'une promenade ('' sinon).
  final String meetingPoint;
  /// BOB 06/12 — lieu de RDV masqué par le serveur (promeneur sans réservation payée).
  final bool meetingPointHidden655;
  final DateTime? startDate;
  final DateTime? endDate;
  final String city;
  final double lat;
  final double lng;
  final double distanceKm;
  /// Lot 9 (BOB B) — distance PUBLIQUE demande ↔ mon profil, posée par le
  /// serveur (la même que chez le propriétaire) ; null si absente.
  final double? distanceKm655;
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

  /// Lot 10 (serveur 06/12) — animaux complets de la demande, quand le
  /// serveur les envoie (`pets[]`) : vignette + « Rex · Corgi · 3 ans » sur la
  /// bulle. Ancien serveur : vide → la bulle reste comme avant.
  final List<PostPet> pets;
  final List<String> animalTypes;
  final int animalCount;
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
  /// 663 — durée de la promenade voulue par le propriétaire (minutes), ou
  /// null : sert au texte du créneau (« 10 h 30–11 h 30 · 1 h »).
  final int? walkDurationMinutes;

  const NearbyRequestPost({
    required this.id,
    required this.ownerId,
    required this.ownerName,
    required this.ownerAvatar,
    required this.body,
    required this.serviceTypes,
    required this.serviceLocation,
    this.placeChosen667 = false,
    this.meetingPoint = '',
    this.meetingPointHidden655 = false,
    required this.startDate,
    required this.endDate,
    required this.city,
    required this.lat,
    required this.lng,
    required this.distanceKm,
    this.distanceKm655,
    required this.createdAt,
    this.budget = 0,
    this.currency = 'EUR',
    this.currencyKnown = false,
    this.timeFrom = '',
    this.timeTo = '',
    this.ownerNoCar = false,
    this.foodProvided,
    this.petIds = const <String>[],
    this.pets = const <PostPet>[],
    this.animalTypes = const <String>[],
    this.animalCount = 0,
    this.approx = false,
    this.dateMode = '',
    this.visitsPerDay,
    this.dayOnly,
    this.startDay = '',
    this.endDay = '',
    this.walkDurationMinutes,
  });

  /// 663 (Daniel, 12/12 : « la fiche de PawMap, le push et la réservation
  /// doivent présenter le même créneau ») — créneau d'UN jour écrit comme sur
  /// le formulaire et la réservation (utils/slot663.dart) :
  /// « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h ».
  /// '' quand ce texte ne convient pas, et la fiche garde alors son libellé de
  /// dates : sans date, dates « à prévoir » ou approximatives, ou garde de
  /// PLUSIEURS jours (« du 15 au 20 » ne tient pas dans un créneau).
  String slotLabel663(String lang, {DateTime? now}) {
    final DateTime? s = startDate;
    if (s == null || isDatesTbd || dateMode == 'approx') return '';
    final int? walk = (walkDurationMinutes != null && walkDurationMinutes! > 0) ? walkDurationMinutes : null;
    final DateTime? e = endDate;
    final bool bare = _bareDay663;
    if (walk == null && e != null) {
      if (bare) {
        // Jour seul : plusieurs jours du calendrier → libellé de dates.
        if (startDay.isNotEmpty && endDay.isNotEmpty) {
          if (endDay != startDay) return '';
        } else if (e.toUtc().difference(s.toUtc()).inHours >= 24) {
          return '';
        }
      } else if (e.difference(s).inHours >= 24) {
        return '';
      }
    }
    return slotOfPost663(
      startDate: s,
      endDate: e,
      walkDurationMinutes: walk,
      dayOnly: bare,
      startDay: startDay,
      timeFrom: timeFrom, // 663 (FINITIONS) — jour seul + heure de départ (site)
      timeTo: timeTo,
      now: now,
      lang: lang,
    );
  }

  /// Demande « jour seul » : marqueur du serveur, sinon la règle 650e (dates
  /// à minuit UTC pile et aucune heure précisée) — jamais une heure inventée.
  bool get _bareDay663 =>
      dayOnly ?? PostDateLabel.bareDays650(startDate, endDate, timeFrom: timeFrom, timeTo: timeTo);

  /// 663 — le créneau [slotLabel663] porte-t-il déjà les heures ? (la ligne
  /// « horaires » de la fiche ferait alors doublon.)
  bool get slotHasHours663 => !_bareDay663 || timeFrom.isNotEmpty; // 663 (FINITIONS) — jour seul + heure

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
      placeChosen667: j['placeChosen667'] == true,
      meetingPoint: (j['meetingPoint'] ?? '').toString(),
      meetingPointHidden655: j['meetingPointHidden655'] == true,
      startDate: parseDate(j['startDate']),
      endDate: parseDate(j['endDate']),
      city: (loc['city'] ?? '').toString(),
      lat: (loc['lat'] as num?)?.toDouble() ?? 0.0,
      lng: (loc['lng'] as num?)?.toDouble() ?? 0.0,
      distanceKm: (j['distanceKm'] as num?)?.toDouble() ?? 0.0,
      distanceKm655: serverKm655(j['distanceKm655']),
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
      pets: orderPets655(parsePets655(j['pets']), j['petIds']),
      animalTypes: (j['animalTypes'] is List)
          ? (j['animalTypes'] as List).map((e) => '$e'.trim()).where((e) => e.isNotEmpty).toList()
          : const <String>[],
      animalCount: j['animalCount'] is num
          ? (j['animalCount'] as num).toInt()
          : int.tryParse('${j['animalCount'] ?? ''}') ?? 0,
      approx: j['approx'] == true || loc['approx'] == true,
      dateMode: (j['dateMode'] ?? '').toString(),
      visitsPerDay: (j['visitsPerDay'] as num?)?.toInt(),
      walkDurationMinutes: j['walkDurationMinutes'] is num
          ? (j['walkDurationMinutes'] as num).toInt()
          : int.tryParse('${j['walkDurationMinutes'] ?? ''}'),
    );
  }
}

/// Lot 10 — liste d'animaux tolérante : un animal illisible est ignoré, il
/// ne fait jamais tomber toute la demande.
List<PostPet> parsePets655(dynamic raw) {
  if (raw is! List) return const <PostPet>[];
  final out = <PostPet>[];
  for (final e in raw) {
    if (e is! Map) continue;
    try {
      out.add(PostPet.fromJson(Map<String, dynamic>.from(e)));
    } catch (_) {}
  }
  return out;
}
