import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/utils/json_safe655.dart';

class SitterModel {
  final String id;
  final String name;
  final String email;
  final String mobile;
  final String language;
  final String address;
  final String? city; // City from location object
  final String? rate;
  final dynamic skills; // Can be String or List<String>
  final String? bio;
  final bool acceptedTerms;
  final List<String> service;
  final bool verified;
  final double rating;
  final int reviewsCount;
  final List<dynamic> feedback;
  final List<dynamic> reviews; // Reviews array from detail endpoint
  final double hourlyRate;
  final double dailyRate;
  final double weeklyRate;
  final double monthlyRate;

  /// Premium card — surcharge per extra pet (0 = not configured / hidden).
  final double extraPetRate;

  /// 667 — tarif par VISITE à domicile et sa durée (30 ou 60 min) : facturé en
  /// réservation directe, donc montré sur la fiche. 0 = pas de tarif.
  final double visitRate;
  final int visitDurationMinutes;

  /// Premium card — typical reply time in minutes (0 = unknown / hidden).
  final int responseTimeMinutes;

  /// Preferred unit to display in the UI: 'hour' | 'day' | 'week' | 'month'.
  final String defaultRateType;

  /// Sprint 5 step 6 — availability calendar.
  final List<DateTime> availableDates;
  final List<DateTime> unavailableDates;

  /// v440 — espèces gardées (chien/chat/…), pour les petites pastilles
  /// animaux sur la carte de recherche owner + le filtre type d'animal.
  final List<String> acceptedPetTypes;

  /// v440 — créneaux hebdomadaires récurrents. Sert, avec availableDates, à
  /// décider si la carte doit afficher « Indisponible » (aucune dispo).
  final List<dynamic> availableTimeSlots;

  /// Sprint 5 step 7 — identity verification flag exposed publicly.
  final bool identityVerified;

  /// 655 — présentation vidéo (null : aucune, masquée ou fonction coupée).
  final PresentationVideo655? presentationVideo655;

  /// 1011 — « J'ai un véhicule » : true / false, ou null si jamais renseigné.
  final bool? hasVehicle;

  /// Sprint 7 step 2 — Top Sitter program.
  final bool isTopSitter;
  final int completedServicesCount;
  final double averageRating;

  /// Coin Boost — profile boosting.
  final bool isBoosted;
  final String? boostTier;

  /// Currency code for hourly rate (e.g. USD, EUR). Defaults to EUR.
  final String currency;
  final String createdAt;
  final String updatedAt;
  final SitterAvatar avatar;

  /// From nearby API: location coordinates (GeoJSON [lng, lat]) and distance.
  final double? latitude;
  final double? longitude;
  final double? distanceKm;

  /// Returns city if available, otherwise returns empty string (for display purposes)
  String get displayCity => (city != null && city!.isNotEmpty) ? city! : '';

  /// True if the sitter has at least one positive rate (hourly, weekly, or monthly).
  bool get hasConfiguredRates =>
      hourlyRate > 0 || dailyRate > 0 || weeklyRate > 0 || monthlyRate > 0;

  /// Get skills as List`<String>`
  List<String> get skillsList {
    if (skills is List) {
      return (skills as List).map((e) => e.toString()).toList();
    } else if (skills is String) {
      return [skills as String];
    }
    return [];
  }

  SitterModel({
    required this.id,
    required this.name,
    required this.email,
    required this.mobile,
    required this.language,
    required this.address,
    this.city,
    this.rate,
    required this.skills,
    this.bio,
    required this.acceptedTerms,
    required this.service,
    required this.verified,
    required this.rating,
    required this.reviewsCount,
    required this.feedback,
    required this.reviews,
    required this.hourlyRate,
    this.dailyRate = 0.0,
    this.weeklyRate = 0.0,
    this.monthlyRate = 0.0,
    this.extraPetRate = 0.0,
    this.visitRate = 0.0,
    this.visitDurationMinutes = 30,
    this.responseTimeMinutes = 0,
    this.defaultRateType = 'hour',
    this.availableDates = const <DateTime>[],
    this.unavailableDates = const <DateTime>[],
    this.acceptedPetTypes = const <String>[],
    this.availableTimeSlots = const <dynamic>[],
    this.identityVerified = false,
    this.presentationVideo655,
    this.hasVehicle,
    this.isTopSitter = false,
    this.completedServicesCount = 0,
    this.averageRating = 0.0,
    this.isBoosted = false,
    this.boostTier,
    this.currency = 'EUR',
    required this.createdAt,
    required this.updatedAt,
    required this.avatar,
    this.latitude,
    this.longitude,
    this.distanceKm,
  });

  static String _parseCurrency(dynamic value) {
    if (value == null) return 'EUR';
    final s = value.toString().trim().toUpperCase();
    if (s == 'EUR') return 'EUR';
    return s.isNotEmpty ? s : 'EUR';
  }

  factory SitterModel.fromJson(Map<String, dynamic> json) {
    double? lat;
    double? lng;
    double? distKm;
    String? cityName;
    final loc = json['location'];
    if (loc is Map) {
      final coords = loc['coordinates'] as List<dynamic>?;
      if (coords != null && coords.length >= 2) {
        lng = (coords[0] as num?)?.toDouble();
        lat = (coords[1] as num?)?.toDouble();
      }
      // Extract city from location object
      cityName = jStrN655(loc['city']);
      if (cityName != null && cityName.isEmpty) {
        cityName = null; // Treat empty string as null
      }
    }
    final distStr = json['distance'];
    if (distStr != null) {
      distKm = double.tryParse(distStr.toString());
    }
    if (distKm == null) {
      final meters = json['distanceInMeters'] as num?;
      if (meters != null) distKm = meters.toDouble() / 1000;
    }
    return SitterModel(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      email: json['email'] as String? ?? '',
      mobile: json['mobile'] as String? ?? '',
      language: json['language'] as String? ?? '',
      address: jStr655(json['address']),
      city: cityName,
      rate: json['rate'] as String?,
      skills: json['skills'], // Can be String or List<String>
      bio: json['bio'] as String?,
      acceptedTerms: json['acceptedTerms'] as bool? ?? false,
      service: json['service'] is List
          ? (json['service'] as List).map((e) => e.toString()).toList()
          : (json['service'] is String && (json['service'] as String).isNotEmpty
                ? [(json['service'] as String)]
                : []),
      verified: json['verified'] as bool? ?? false,
      rating: (json['rating'] as num?)?.toDouble() ?? 0.0,
      reviewsCount: json['reviewsCount'] as int? ?? 0,
      feedback: json['feedback'] as List<dynamic>? ?? [],
      reviews: json['reviews'] as List<dynamic>? ?? [],
      hourlyRate: (json['hourlyRate'] as num?)?.toDouble() ?? 0.0,
      dailyRate: (json['dailyRate'] as num?)?.toDouble() ?? 0.0,
      weeklyRate: (json['weeklyRate'] as num?)?.toDouble() ?? 0.0,
      monthlyRate: (json['monthlyRate'] as num?)?.toDouble() ?? 0.0,
      extraPetRate: (json['extraPetRate'] as num?)?.toDouble() ?? 0.0,
      visitRate: (json['visitRate'] as num?)?.toDouble() ?? 0.0,
      visitDurationMinutes: (json['visitDurationMinutes'] as num?)?.toInt() ?? 30,
      responseTimeMinutes: (json['responseTimeMinutes'] as num?)?.toInt() ?? 0,
      defaultRateType: (json['defaultRateType'] as String?) ?? 'hour',
      availableDates: ((json['availableDates'] as List?) ?? const [])
          .map((e) => DateTime.tryParse(e.toString()))
          .whereType<DateTime>()
          .toList(),
      unavailableDates: ((json['unavailableDates'] as List?) ?? const [])
          .map((e) => DateTime.tryParse(e.toString()))
          .whereType<DateTime>()
          .toList(),
      acceptedPetTypes: json['acceptedPetTypes'] is List
          ? (json['acceptedPetTypes'] as List).map((e) => e.toString()).toList()
          : <String>[],
      availableTimeSlots: json['availableTimeSlots'] is List
          ? (json['availableTimeSlots'] as List)
          : const <dynamic>[],
      identityVerified: json['identityVerified'] == true,
      presentationVideo655: PresentationVideo655.tryParse(json['presentationVideo655']),
      hasVehicle: parseTriBool1011(json['hasVehicle']),
      isTopSitter: json['isTopSitter'] == true,
      isBoosted: json['isBoosted'] == true,
      boostTier: json['boostTier'] as String?,
      completedServicesCount: (json['completedServicesCount'] as num?)?.toInt() ?? 0,
      averageRating: (json['averageRating'] as num?)?.toDouble() ?? 0.0,
      currency: _parseCurrency(json['currency'] ?? json['hourlyRateCurrency']),
      createdAt: json['createdAt'] as String? ?? '',
      updatedAt: json['updatedAt'] as String? ?? '',
      avatar: SitterAvatar.fromJson(
        json['avatar'] as Map<String, dynamic>? ?? {},
      ),
      latitude: lat,
      longitude: lng,
      distanceKm: distKm,
    );
  }
}

class SitterAvatar {
  final String url;
  final String publicId;

  SitterAvatar({required this.url, required this.publicId});

  factory SitterAvatar.fromJson(Map<String, dynamic> json) {
    return SitterAvatar(
      url: json['url'] as String? ?? '',
      publicId: json['publicId'] as String? ?? '',
    );
  }
}
