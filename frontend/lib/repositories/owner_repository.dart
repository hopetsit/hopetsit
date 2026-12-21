import 'package:hopetsit/utils/pay_state667.dart' show waitWhileBusy667; // double appui (ACTION_BUSY) : on attend
import 'package:hopetsit/utils/service_day650.dart';
import 'dart:convert';
import 'dart:io';

import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/block_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/models/task_model.dart';
import 'package:hopetsit/utils/commission_rate.dart';
import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/logger.dart';

/// Handles owner-related API interactions.
class OwnerRepository {
  OwnerRepository(this._apiClient);

  final ApiClient _apiClient;

  // Legacy direct post creation methods (replaced by structured reservation requests).
  //
  // Future<Map<String, dynamic>> createPost({required String body}) async { ... }
  //
  // Future<Map<String, dynamic>> createPostWithMedia({
  //   required String body,
  //   File? imageFile,
  //   List<File>? imageFiles,
  // }) async { ... }

  /// Creates a structured reservation request post (without media).
  /// Uses the existing /posts endpoint with an extended JSON body.
  /// v23.1 — accepts a list `petIds` for multi-pet bookings; falls back to
  /// the single `petId` arg if `petIds` is empty.
  Future<Map<String, dynamic>> createReservationRequest({
    required String body,
    // 620 — nulles quand `dateMode == 'tbd'` (dates à prévoir).
    DateTime? startDate,
    DateTime? endDate,
    required List<String> serviceTypes,
    // 620 — mode de dates, visites par jour (visite à domicile), prestataire
    // ciblé depuis la PawMap (`{role, id}`), durée d'une visite.
    String? dateMode,
    int? visitsPerDay,
    int? visitDurationMinutes,
    Map<String, String>? targetProvider,
    String? petId,
    List<String> petIds = const <String>[],
    required String city,
    double? lat,
    double? lng,
    String? placeId,
    // 619 — code postal + pays (sans GPS précis) : le serveur place la
    // demande au code postal (`POST /posts` accepte postalCode + country).
    String? postalCode,
    String? country,
    String? notes,
    String? houseSittingVenue,
    String? serviceLocation,
    // v587 (point 8) — adresse / quartier du point de rendez-vous (promenade).
    String? meetingPoint,
    bool showAnimalCharacter = true,
    // v575 — audit P1-7 : durée de promenade choisie par le propriétaire.
    int? walkDurationMinutes,
    // v587 — « Mon budget » facultatif (montant + devise du propriétaire).
    double? budget,
    String? budgetCurrency,
    // 1011 — horaires souhaités (« HH:MM », 24 h) et « je n'ai pas de voiture ».
    String? timeFrom,
    String? timeTo,
    bool? ownerNoCar,
    // 639 — « Je fournis la nourriture » (null = pas dit, rien n'est envoyé).
    bool? foodProvided,
    // v600 NEO — sans fiche animal : espèce(s) + nombre (clés du site).
    List<String> animalTypes = const <String>[],
    int? animalCount,
    // 661 (B) — « dans la journée » : dates = minuit UTC des jours choisis,
    // sans heure (`dayOnly: true`, forme du 650 déjà lue partout).
    bool dayOnly = false,
  }) async {
    final effectiveIds = petIds.isNotEmpty
        ? petIds
        : (petId != null && petId.isNotEmpty ? <String>[petId] : <String>[]);
    final requestBody = <String, dynamic>{
      if (animalTypes.isNotEmpty) 'animalTypes': animalTypes,
      if (animalCount != null && animalCount > 0) 'animalCount': animalCount,
      'body': body,
      if (startDate != null) 'startDate': startDate.toUtc().toIso8601String(),
      if (endDate != null) 'endDate': endDate.toUtc().toIso8601String(),
      // 650c — ces dates portent une VRAIE heure (formulaire complet) : le
      // serveur le note, l'affichage n'a plus à deviner (voir PostDateLabel).
      if (startDate != null || endDate != null) 'dayOnly': dayOnly, // 661 : vrai = jour seul
      // 650f (30/11/2026) — JOURS du calendrier choisis par le propriétaire,
      // sur place (« AAAA-MM-JJ », sans fuseau) : à Dallas, une garde du 15 à
      // 19 h reste « le 15 » même si l'instant UTC est déjà le 16.
      if (startDate != null) 'startDay': ServiceDay650.dayOfPicked(startDate),
      if (endDate != null) 'endDay': ServiceDay650.dayOfPicked(endDate),
      // 620 — mode de dates (`tbd` = sans dates) ; une ancienne app n'envoie
      // rien et le serveur déduit `exact`.
      if (dateMode != null && dateMode.isNotEmpty) 'dateMode': dateMode,
      if (visitsPerDay != null) 'visitsPerDay': visitsPerDay,
      if (visitDurationMinutes != null) 'visitDurationMinutes': visitDurationMinutes,
      if (targetProvider != null && (targetProvider['id'] ?? '').isNotEmpty)
        'targetProvider': targetProvider,
      'serviceTypes': serviceTypes,
      'petIds': effectiveIds,
      // v411 — toggle « Afficher le caractère des animaux » (maquette).
      'showAnimalCharacter': showAnimalCharacter,
      // Legacy field kept for backend backward-compat.
      if (effectiveIds.isNotEmpty) 'petId': effectiveIds.first,
      'location': {
        'city': city,
        if (lat != null) 'lat': lat,
        if (lng != null) 'lng': lng,
        // 04/10 (ZOE) — identifiant stable du lieu choisi dans la liste.
        if (placeId != null && placeId.isNotEmpty) 'placeId': placeId,
      },
      if (postalCode != null && postalCode.isNotEmpty) 'postalCode': postalCode, // 619
      if (postalCode != null && postalCode.isNotEmpty && country != null && country.isNotEmpty)
        'country': country,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
      if (houseSittingVenue != null && houseSittingVenue.isNotEmpty)
        'houseSittingVenue': houseSittingVenue,
      if (serviceLocation != null && serviceLocation.isNotEmpty)
        'serviceLocation': serviceLocation,
      if (meetingPoint != null && meetingPoint.trim().isNotEmpty)
        'meetingPoint': meetingPoint.trim(),
      // v575 — audit P1-7 : envoyée seulement quand elle existe (promenade).
      if (walkDurationMinutes != null)
        'walkDurationMinutes': walkDurationMinutes,
      if (budget != null && budget > 0) 'budget': budget,
      // 661 — ce montant est le PRIX FIXÉ par le propriétaire (il fait foi pour les candidatures).
      if (budget != null && budget > 0) 'ownerPriceFixed': true,
      if (budget != null && budget > 0 && (budgetCurrency ?? '').isNotEmpty)
        'budgetCurrency': budgetCurrency,
      ...requestExtras1011(
          timeFrom: timeFrom, timeTo: timeTo, ownerNoCar: ownerNoCar, foodProvided: foodProvided),
    };

    final response = await _apiClient.post(
      ApiEndpoints.posts,
      body: requestBody,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected create reservation request response.',
      details: response,
    );
  }

  /// Creates a structured reservation request post with media (images).
  /// v23.1 — accepts a list `petIds` for multi-pet bookings.
  Future<Map<String, dynamic>> createReservationRequestWithMedia({
    required String body,
    // 620 — nulles quand `dateMode == 'tbd'`.
    DateTime? startDate,
    DateTime? endDate,
    String? dateMode,
    int? visitsPerDay,
    int? visitDurationMinutes,
    Map<String, String>? targetProvider,
    required List<String> serviceTypes,
    String? petId,
    List<String> petIds = const <String>[],
    required String city,
    double? lat,
    double? lng,
    String? placeId,
    // 619 — code postal + pays (sans GPS précis) : le serveur place la
    // demande au code postal (`POST /posts` accepte postalCode + country).
    String? postalCode,
    String? country,
    String? notes,
    String? houseSittingVenue,
    String? serviceLocation,
    // v587 (point 8) — adresse / quartier du point de rendez-vous (promenade).
    String? meetingPoint,
    bool showAnimalCharacter = true,
    // v575 — audit P1-7 : durée de promenade choisie par le propriétaire.
    int? walkDurationMinutes,
    // v587 — « Mon budget » facultatif (montant + devise du propriétaire).
    double? budget,
    String? budgetCurrency,
    // 1011 — horaires souhaités (« HH:MM », 24 h) et « je n'ai pas de voiture ».
    String? timeFrom,
    String? timeTo,
    bool? ownerNoCar,
    // 639 — « Je fournis la nourriture » (null = pas dit, rien n'est envoyé).
    bool? foodProvided,
    required List<File> imageFiles,
    // v600 NEO — sans fiche animal : espèce(s) + nombre (multipart → texte,
    // le serveur relit le JSON et fait Number()).
    List<String> animalTypes = const <String>[],
    int? animalCount,
    bool dayOnly = false, // 661 (B) — voir createReservationRequest
  }) async {
    final effectiveIds = petIds.isNotEmpty
        ? petIds
        : (petId != null && petId.isNotEmpty ? <String>[petId] : <String>[]);
    final location = <String, dynamic>{
      'city': city,
      if (lat != null) 'lat': lat,
      if (lng != null) 'lng': lng,
      if (placeId != null && placeId.isNotEmpty) 'placeId': placeId,
    };

    final fields = <String, String>{
      if (animalTypes.isNotEmpty) 'animalTypes': jsonEncode(animalTypes),
      if (animalCount != null && animalCount > 0)
        'animalCount': animalCount.toString(),
      'body': body,
      if (startDate != null) 'startDate': startDate.toUtc().toIso8601String(),
      if (endDate != null) 'endDate': endDate.toUtc().toIso8601String(),
      if (startDate != null || endDate != null) 'dayOnly': dayOnly ? 'true' : 'false', // 650c / 661
      if (startDate != null) 'startDay': ServiceDay650.dayOfPicked(startDate), // 650f
      if (endDate != null) 'endDay': ServiceDay650.dayOfPicked(endDate), // 650f
      // 620 — multipart : chaînes (targetProvider en JSON, comme le site).
      if (dateMode != null && dateMode.isNotEmpty) 'dateMode': dateMode,
      if (visitsPerDay != null) 'visitsPerDay': '$visitsPerDay',
      if (visitDurationMinutes != null) 'visitDurationMinutes': '$visitDurationMinutes',
      if (targetProvider != null && (targetProvider['id'] ?? '').isNotEmpty)
        'targetProvider': jsonEncode(targetProvider),
      if (serviceTypes.isNotEmpty) 'serviceTypes': serviceTypes.first,
      // Multipart : petIds passed as a JSON-stringified array.
      'petIds': jsonEncode(effectiveIds),
      if (effectiveIds.isNotEmpty) 'petId': effectiveIds.first,
      // v411 — toggle « Afficher le caractère des animaux » (string multipart).
      'showAnimalCharacter': showAnimalCharacter.toString(),
      'location': jsonEncode(location),
      if (postalCode != null && postalCode.isNotEmpty) 'postalCode': postalCode, // 619
      if (postalCode != null && postalCode.isNotEmpty && country != null && country.isNotEmpty)
        'country': country,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
      if (houseSittingVenue != null && houseSittingVenue.isNotEmpty)
        'houseSittingVenue': houseSittingVenue,
      if (serviceLocation != null && serviceLocation.isNotEmpty)
        'serviceLocation': serviceLocation,
      if (meetingPoint != null && meetingPoint.trim().isNotEmpty)
        'meetingPoint': meetingPoint.trim(),
      // v575 — audit P1-7 : multipart → chaîne (le serveur fait Number()).
      if (walkDurationMinutes != null)
        'walkDurationMinutes': walkDurationMinutes.toString(),
      if (budget != null && budget > 0) 'budget': budget.toString(),
      if (budget != null && budget > 0) 'ownerPriceFixed': 'true', // 661
      if (budget != null && budget > 0 && (budgetCurrency ?? '').isNotEmpty)
        'budgetCurrency': budgetCurrency!,
      ...requestExtras1011(
              timeFrom: timeFrom, timeTo: timeTo, ownerNoCar: ownerNoCar, foodProvided: foodProvided)
          .map((k, v) => MapEntry(k, v.toString())),
    };

    final response = await _apiClient.postMultipart(
      ApiEndpoints.postsWithMedia,
      files: imageFiles,
      fileFieldName: 'image',
      fields: fields,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected create reservation request with media response.',
      details: response,
    );
  }

  /// Finds nearby sitters based on owner's location (GET /sitters/nearby).
  /// [lat] and [lng] are required; [radiusInMeters] is optional.
  Future<List<SitterModel>> getNearbySitters({
    required double lat,
    required double lng,
    int? radiusInMeters,
  }) async {
    final queryParams = <String, dynamic>{'lat': lat, 'lng': lng};
    if (radiusInMeters != null) {
      queryParams['radiusInMeters'] = radiusInMeters;
    }
    final response = await _apiClient.get(
      ApiEndpoints.sittersNearby,
      queryParameters: queryParams,
      requiresAuth: true,
    );

    // v23.1 part 227 — meme fix que getSitters : on retire le filtre
    // hasConfiguredRates qui masquait les sitters fraichement crees.
    List<SitterModel>? parseFrom(Map response) {
      final sittersList = response['sitters'] as List<dynamic>?;
      if (sittersList == null) return null;
      return sittersList
          .map((sitter) => SitterModel.fromJson(sitter as Map<String, dynamic>))
          .toList();
    }
    if (response is Map<String, dynamic>) {
      final parsed = parseFrom(response);
      if (parsed != null) return parsed;
    }
    if (response is Map) {
      final parsed = parseFrom(response);
      if (parsed != null) return parsed;
    }

    throw ApiException(
      'Unexpected get nearby sitters response.',
      details: response,
    );
  }

  /// Fetches list of available sitters.
  ///
  /// v23.1 part 227 — Daniel : "le petsitter cree dans la meme ville ne
  /// s'affiche pas". Root cause : le filtre `.where((s) => s.hasConfiguredRates)`
  /// excluait silencieusement tout sitter qui n'avait pas encore configure
  /// ses tarifs (hourlyRate/dailyRate/weeklyRate/monthlyRate tous a 0).
  /// Or un sitter fraichement cree n'a JAMAIS de tarifs → toujours invisible
  /// cote owner home. On retire ce filtre : l'UI sitter card affichera
  /// "Tarifs non configures" si besoin, mais le sitter est visible.
  Future<List<SitterModel>> getSitters() async {
    final response = await _apiClient.get(
      ApiEndpoints.sitters,
      requiresAuth: true,
    );

    List<SitterModel>? parseFrom(Map response) {
      final sittersList = response['sitters'] as List<dynamic>?;
      if (sittersList == null) return null;
      return sittersList
          .map((sitter) => SitterModel.fromJson(sitter as Map<String, dynamic>))
          .toList();
    }

    if (response is Map<String, dynamic>) {
      final parsed = parseFrom(response);
      if (parsed != null) return parsed;
    }

    if (response is Map) {
      final parsed = parseFrom(response);
      if (parsed != null) return parsed;
    }

    throw ApiException('Unexpected get sitters response.', details: response);
  }

  /// v613 — taux de commission RÉEL d'un prestataire, calculé par le serveur
  /// avec la même fonction que la réservation (15 % Top, 20 % sinon).
  /// Null si le serveur ne répond pas ou renvoie une valeur invalide.
  Future<double?> getProviderCommissionRate({
    required String providerId,
    required String role,
  }) async {
    final response = await _apiClient.get(
      ApiEndpoints.pricingCommissionRate,
      queryParameters: {
        'providerId': providerId,
        'role': role == 'walker' ? 'walker' : 'sitter',
      },
    );
    if (response is Map) return parseCommissionRate(response['commissionRate']);
    return null;
  }

  /// Fetches a single sitter's details by ID.
  Future<SitterModel> getSitterDetail(String sitterId) async {
    final response = await _apiClient.get(
      '${ApiEndpoints.sitters}/$sitterId',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      final sitterData = response['sitter'] as Map<String, dynamic>?;
      if (sitterData != null) {
        return SitterModel.fromJson(sitterData);
      }
    }

    if (response is Map) {
      final sitterData = response['sitter'] as Map<String, dynamic>?;
      if (sitterData != null) {
        return SitterModel.fromJson(sitterData);
      }
    }

    throw ApiException(
      'Unexpected get sitter detail response.',
      details: response,
    );
  }

  /// Fetches the current owner's profile using GET /users/me/profile.
  Future<Map<String, dynamic>> getMyUserProfile() async {
    final response =
        await _apiClient.get(
              '${ApiEndpoints.users}/me/profile',
              requiresAuth: true,
            )
            as dynamic;

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected response type when fetching my owner profile.',
      details: response,
    );
  }

  /// Creates a booking request for a sitter or a walker.
  /// [petIds] must contain at least one pet ID.
  ///
  /// Session v16-owner-walker — the [providerRole] decides which query
  /// parameter name the backend expects. 'walker' → ?walkerId=..., anything
  /// else → ?sitterId=... (kept as default for retrocompat with the dozens
  /// of existing callers that don't pass the new param).
  Future<Map<String, dynamic>> createBooking({
    required String sitterId,
    required List<String> petIds,
    required String description,
    required String serviceDate,
    required String timeSlot,
    required String serviceType,
    required double basePrice,
    String? duration,
    String? startDate,
    String? endDate,
    String? houseSittingVenue,
    String? serviceLocation,
    String providerRole = 'sitter',
    // 650f (30/11/2026) — jours au lieu de la garde + « jour seul ».
    String? serviceDay,
    String? endDay,
    bool? dayOnly,

    /// 667 — le propriétaire a VU la ligne « Animal supplémentaire ».
    bool extraPet667 = false,
  }) async {
    final body = <String, dynamic>{
      if (extraPet667) 'extraPet667': true,
      'petIds': petIds,
      'description': description,
      'serviceDate': serviceDate,
      if ((serviceDay ?? '').isNotEmpty) 'serviceDay': serviceDay,
      if ((endDay ?? '').isNotEmpty) 'endDay': endDay,
      if (dayOnly != null) 'dayOnly': dayOnly,
      'timeSlot': timeSlot,
      'serviceType': serviceType,
      'basePrice': basePrice,
    };

    if (startDate != null && startDate.trim().isNotEmpty) {
      body['startDate'] = startDate;
    }
    if (endDate != null && endDate.trim().isNotEmpty) {
      body['endDate'] = endDate;
    }
    if (houseSittingVenue != null && houseSittingVenue.trim().isNotEmpty) {
      body['houseSittingVenue'] = houseSittingVenue;
    }

    // Add duration only if provided (required for dog_walking)
    // v23.1 part 252 — crash audit : int.parse crashait (FormatException)
    // si duration n'etait pas purement numerique (ex. "30 min"). tryParse.
    if (duration != null && duration.trim().isNotEmpty) {
      final parsedDuration = int.tryParse(duration.trim());
      if (parsedDuration != null) {
        body['duration'] = parsedDuration;
      }
    }

    // Session v16-owner-walker — send the right query key. The backend
    // treats `walkerId` as the trigger to fetch the Walker collection
    // instead of Sitter and persists the booking on `walkerId` field.
    final queryParams = providerRole == 'walker'
        ? {'walkerId': sitterId}
        : {'sitterId': sitterId};

    final response = await waitWhileBusy667(() => _apiClient.post(
      ApiEndpoints.bookings,
      queryParameters: queryParams,
      body: body,
      requiresAuth: true,
    ));

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected create booking response.',
      details: response,
    );
  }

  /// Fetches list of bookings for the current owner.

  /// v23.1 — explicit cancel of an in-flight PaymentIntent. Called when the
  /// owner taps "Annuler" on the Payment screen. The backend cancels the
  /// Airwallex PI and marks paymentStatus='cancelled_by_user'. Idempotent.
  Future<Map<String, dynamic>> cancelPaymentIntent({required String bookingId}) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.bookings}/$bookingId/cancel-payment-intent',
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    return <String, dynamic>{};
  }

  Future<List<BookingModel>> getMyBookings({String? status}) async {
    final response = await _apiClient.get(
      ApiEndpoints.myBookings,
      queryParameters: status != null ? {'status': status} : null,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      final bookingsList = response['bookings'] as List<dynamic>?;
      if (bookingsList != null) {
        return bookingsList
            .map(
              (booking) =>
                  BookingModel.fromJson(booking as Map<String, dynamic>),
            )
            .toList();
      }
    }

    if (response is Map) {
      final bookingsList = response['bookings'] as List<dynamic>?;
      if (bookingsList != null) {
        return bookingsList
            .map(
              (booking) =>
                  BookingModel.fromJson(booking as Map<String, dynamic>),
            )
            .toList();
      }
    }

    throw ApiException('Unexpected get bookings response.', details: response);
  }

  /// Cancels a booking.
  /// v22.3 — Bug 17a : accepte sitterId OU walkerId (le backend exige
  /// l'un des deux). Si le caller passe un walkerId via le param sitterId
  /// (legacy), le backend rejetait. Maintenant on supporte les 2.
  Future<Map<String, dynamic>> cancelBooking({
    required String bookingId,
    String? sitterId,
    String? walkerId,
  }) async {
    final query = <String, String>{};
    if (sitterId != null && sitterId.isNotEmpty) {
      query['sitterId'] = sitterId;
    }
    if (walkerId != null && walkerId.isNotEmpty) {
      query['walkerId'] = walkerId;
    }
    if (query.isEmpty) {
      throw ApiException(
        'cancelBooking requires either sitterId or walkerId',
      );
    }
    final response = await _apiClient.delete(
      '${ApiEndpoints.bookings}/$bookingId/cancel',
      queryParameters: query,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected cancel booking response.',
      details: response,
    );
  }

  /// Self-cancel a paid booking (72h free cancellation window).
  /// Calls POST /bookings/:id/self-cancel
  Future<Map<String, dynamic>> selfCancelBooking({
    required String bookingId,
    String? reason,
  }) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.bookings}/$bookingId/self-cancel',
      body: reason != null ? {'reason': reason} : {},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected self-cancel response.', details: response);
  }

  /// Creates a Stripe payment intent for a booking.
  Future<Map<String, dynamic>> createPaymentIntent({
    required String bookingId,
    bool useLoyaltyCredit = false,
    bool saveCard = false,
    String? selectedConsentId,
  }) async {
    AppLogger.logInfo(
      'Creating payment intent for booking',
      data: {'bookingId': bookingId, 'saveCard': saveCard, 'selectedConsentId': selectedConsentId},
    );

    try {
      final body = <String, dynamic>{
        'useLoyaltyCredit': useLoyaltyCredit,
        'saveCard': saveCard,
      };
      // v23.1 part 40 — fix Daniel : si user a sélectionné une carte saved,
      // on passe son consent_id au backend → backend attache au PI →
      // Airwallex HPP utilise la carte direct sans re-saisie manuelle.
      if (selectedConsentId != null && selectedConsentId.isNotEmpty) {
        body['paymentConsentId'] = selectedConsentId;
      }
      final response = await _apiClient.post(
        '${ApiEndpoints.bookings}/$bookingId${ApiEndpoints.createPaymentIntent}',
        body: body,
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        AppLogger.logSuccess(
          'Payment intent created successfully',
          data: {
            'bookingId': bookingId,
            'paymentIntentId':
                response['paymentIntentId'] ?? response['payment_intent_id'],
            'hasClientSecret':
                response.containsKey('clientSecret') ||
                response.containsKey('client_secret'),
          },
        );
        return response;
      }

      if (response is Map) {
        final responseMap = Map<String, dynamic>.from(response);
        AppLogger.logSuccess(
          'Payment intent created successfully',
          data: {
            'bookingId': bookingId,
            'paymentIntentId':
                responseMap['paymentIntentId'] ??
                responseMap['payment_intent_id'],
            'hasClientSecret':
                responseMap.containsKey('clientSecret') ||
                responseMap.containsKey('client_secret'),
          },
        );
        return responseMap;
      }

      throw ApiException(
        'Unexpected create payment intent response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to create payment intent', error: e);
      rethrow;
    }
  }

  /// Session v16.3b — transition a booking from status `accepted` to `agreed`.
  ///
  /// Required before payment can be initiated (backend enforces this).
  /// When called by the owner, the backend also auto-creates a Stripe
  /// PaymentIntent and returns its `clientSecret` in the response, which
  /// the payment screen can reuse to skip a round-trip.
  Future<Map<String, dynamic>> agreeToBooking({
    required String bookingId,
  }) async {
    AppLogger.logInfo(
      'Agreeing to booking (status accepted -> agreed)',
      data: {'bookingId': bookingId},
    );
    try {
      final response = await _apiClient.put(
        '${ApiEndpoints.bookings}/$bookingId/agree',
        body: {},
        requiresAuth: true,
      );
      if (response is Map<String, dynamic>) {
        AppLogger.logSuccess('Booking agreed', data: {'bookingId': bookingId});
        return response;
      }
      if (response is Map) {
        return Map<String, dynamic>.from(response);
      }
      throw ApiException(
        'Unexpected agree to booking response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to agree to booking', error: e);
      rethrow;
    }
  }

  /// Gets the booking agreement/price details.
  Future<Map<String, dynamic>> getBookingAgreement({
    required String bookingId,
  }) async {
    AppLogger.logInfo(
      'Fetching booking agreement/price details',
      data: {'bookingId': bookingId},
    );

    try {
      final response = await _apiClient.get(
        '${ApiEndpoints.bookings}/$bookingId${ApiEndpoints.bookingAgreement}',
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        AppLogger.logSuccess(
          'Booking agreement fetched successfully',
          data: {
            'bookingId': bookingId,
            'hasTotalAmount':
                response.containsKey('totalAmount') ||
                response.containsKey('total_amount'),
            'hasBasePrice':
                response.containsKey('basePrice') ||
                response.containsKey('base_price'),
          },
        );
        return response;
      }

      if (response is Map) {
        final responseMap = Map<String, dynamic>.from(response);
        AppLogger.logSuccess(
          'Booking agreement fetched successfully',
          data: {
            'bookingId': bookingId,
            'hasTotalAmount':
                responseMap.containsKey('totalAmount') ||
                responseMap.containsKey('total_amount'),
            'hasBasePrice':
                responseMap.containsKey('basePrice') ||
                responseMap.containsKey('base_price'),
          },
        );
        return responseMap;
      }

      throw ApiException(
        'Unexpected get booking agreement response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to fetch booking agreement', error: e);
      rethrow;
    }
  }

  /// Requests cancellation for a booking.
  Future<Map<String, dynamic>> requestCancellation({
    required String bookingId,
  }) async {
    AppLogger.logInfo(
      'Requesting booking cancellation',
      data: {'bookingId': bookingId},
    );

    try {
      final response = await _apiClient.post(
        '${ApiEndpoints.bookings}/$bookingId${ApiEndpoints.requestCancellation}',
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        AppLogger.logSuccess(
          'Booking cancellation requested successfully',
          data: {
            'bookingId': bookingId,
            'status': response['status'],
            'message': response['message'],
          },
        );
        return response;
      }

      if (response is Map) {
        final responseMap = Map<String, dynamic>.from(response);
        AppLogger.logSuccess(
          'Booking cancellation requested successfully',
          data: {
            'bookingId': bookingId,
            'status': responseMap['status'],
            'message': responseMap['message'],
          },
        );
        return responseMap;
      }

      throw ApiException(
        'Unexpected request cancellation response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to request booking cancellation', error: e);
      rethrow;
    }
  }

  /// Gets the payment status for a booking.
  Future<Map<String, dynamic>> getPaymentStatus({
    required String bookingId,
  }) async {
    AppLogger.logInfo(
      'Fetching payment status for booking',
      data: {'bookingId': bookingId},
    );

    try {
      final response = await _apiClient.get(
        '${ApiEndpoints.bookings}/$bookingId${ApiEndpoints.paymentStatus}',
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        AppLogger.logSuccess(
          'Payment status fetched successfully',
          data: {
            'bookingId': bookingId,
            'paymentStatus':
                response['paymentStatus'] ??
                response['payment_status'] ??
                response['status'],
            'isPaid': response['isPaid'] ?? response['is_paid'] ?? false,
          },
        );
        return response;
      }

      if (response is Map) {
        final responseMap = Map<String, dynamic>.from(response);
        AppLogger.logSuccess(
          'Payment status fetched successfully',
          data: {
            'bookingId': bookingId,
            'paymentStatus':
                responseMap['paymentStatus'] ??
                responseMap['payment_status'] ??
                responseMap['status'],
            'isPaid': responseMap['isPaid'] ?? responseMap['is_paid'] ?? false,
          },
        );
        return responseMap;
      }

      throw ApiException(
        'Unexpected get payment status response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to fetch payment status', error: e);
      rethrow;
    }
  }

  /// Confirms payment for a booking.
  Future<Map<String, dynamic>> confirmPayment({
    required String bookingId,
    required String paymentIntentId,
  }) async {
    AppLogger.logInfo(
      'Confirming payment for booking',
      data: {'bookingId': bookingId, 'paymentIntentId': paymentIntentId},
    );

    try {
      final response = await _apiClient.post(
        '${ApiEndpoints.bookings}/$bookingId${ApiEndpoints.confirmPayment}/$paymentIntentId',
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        AppLogger.logSuccess(
          'Payment confirmed successfully',
          data: {
            'bookingId': bookingId,
            'paymentIntentId': paymentIntentId,
            'status': response['status'],
            'message': response['message'],
          },
        );
        return response;
      }

      if (response is Map) {
        final responseMap = Map<String, dynamic>.from(response);
        AppLogger.logSuccess(
          'Payment confirmed successfully',
          data: {
            'bookingId': bookingId,
            'paymentIntentId': paymentIntentId,
            'status': responseMap['status'],
            'message': responseMap['message'],
          },
        );
        return responseMap;
      }

      throw ApiException(
        'Unexpected confirm payment response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to confirm payment', error: e);
      rethrow;
    }
  }

  /// Creates (or returns existing) PayPal order for a booking (Owner only).
  /// POST /bookings/{id}/paypal/create-order
  Future<Map<String, dynamic>> createPayPalOrder({
    required String bookingId,
  }) async {
    AppLogger.logInfo(
      'Creating PayPal order for booking',
      data: {'bookingId': bookingId},
    );

    try {
      final response = await _apiClient.post(
        '${ApiEndpoints.bookings}/$bookingId${ApiEndpoints.paypalCreateOrder}',
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        return response;
      }

      if (response is Map) {
        return Map<String, dynamic>.from(response);
      }

      throw ApiException(
        'Unexpected create PayPal order response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to create PayPal order', error: e);
      rethrow;
    }
  }

  /// Captures an approved PayPal order for a booking (Owner only).
  /// POST /bookings/{id}/paypal/capture/{orderId}
  Future<Map<String, dynamic>> capturePayPalOrder({
    required String bookingId,
    required String orderId,
  }) async {
    AppLogger.logInfo(
      'Capturing PayPal order for booking',
      data: {'bookingId': bookingId, 'orderId': orderId},
    );

    try {
      final response = await _apiClient.post(
        '${ApiEndpoints.bookings}/$bookingId${ApiEndpoints.paypalCapture}/$orderId',
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        return response;
      }

      if (response is Map) {
        return Map<String, dynamic>.from(response);
      }

      throw ApiException(
        'Unexpected capture PayPal order response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to capture PayPal order', error: e);
      rethrow;
    }
  }

  /// Fetches list of applications for the current owner.
  Future<List<ApplicationModel>> getMyApplications() async {
    final response = await _apiClient.get(
      ApiEndpoints.myApplications,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      final applicationsList = response['applications'] as List<dynamic>?;
      if (applicationsList != null) {
        return applicationsList
            .map(
              (application) => ApplicationModel.fromJson(
                application as Map<String, dynamic>,
              ),
            )
            .toList();
      }
    }

    if (response is Map) {
      final applicationsList = response['applications'] as List<dynamic>?;
      if (applicationsList != null) {
        return applicationsList
            .map(
              (application) => ApplicationModel.fromJson(
                application as Map<String, dynamic>,
              ),
            )
            .toList();
      }
    }

    throw ApiException(
      'Unexpected get applications response.',
      details: response,
    );
  }

  /// Responds to an application (accept or reject).
  Future<Map<String, dynamic>> respondToApplication({
    required String applicationId,
    required String action, // 'accept' or 'reject'
    // 644 — « Réserver, payer plus tard » (serveur 22/11) : accepte sans
    // intention de paiement. Absent du corps quand il est faux (corps inchangé).
    bool payLater = false,
  }) async {
    final response = await waitWhileBusy667(() => _apiClient.post(
      '${ApiEndpoints.applications}/$applicationId/respond',
      body: {'action': action, if (payLater) 'payLater': true},
      requiresAuth: true,
    ));

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected respond to application response.',
      details: response,
    );
  }

  /// 644 — « Proposer mon prix » : `POST /applications/:id/price-offer`
  /// `{ amount }` (total payé, frais compris). Renvoie la réponse du serveur
  /// (`priceOffer2211View`).
  Future<Map<String, dynamic>> proposeApplicationPrice({
    required String applicationId,
    required double amount,
  }) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.applications}/$applicationId/price-offer',
      body: {'amount': amount},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    return <String, dynamic>{};
  }

  // ── Session v18.2 — Owner "Mes paiements" ────────────────────────────
  // DEPRECATED: Stripe payment methods endpoints have been removed.
  // All owner payments are now handled through Airwallex integration.

  /// v23.1 — saved cards via Airwallex payment_consents.
  /// Returns the list of saved cards for the current owner.
  Future<List<Map<String, dynamic>>> getOwnerPaymentMethods() async {
    final response = await _apiClient.get(
      ApiEndpoints.ownerPaymentMethods,
      requiresAuth: true,
    );
    if (response is Map) {
      final list = response['paymentMethods'];
      if (list is List) {
        return list
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
    }
    return const [];
  }

  /// Deprecated stub — setup intent flow moved to Airwallex (auto-save at first PI).
  Future<Map<String, dynamic>> createOwnerSetupIntent() async {
    return const {};
  }

  /// v23.1 — detach an Airwallex saved card (payment_consent).
  Future<void> deleteOwnerPaymentMethod(String paymentMethodId) async {
    await _apiClient.delete(
      '${ApiEndpoints.ownerPaymentMethods}/$paymentMethodId',
      requiresAuth: true,
    );
  }

  /// v568 — choisit la carte par défaut (celle proposée au paiement). Le
  /// choix est mémorisé sur les 3 profils de la personne.
  Future<void> setDefaultOwnerPaymentMethod(String paymentMethodId) async {
    await _apiClient.post(
      '${ApiEndpoints.ownerPaymentMethods}/$paymentMethodId/default',
      body: const {},
      requiresAuth: true,
    );
  }

  /// v23.1 — start a card-verification flow ("Add card without booking").
  /// Returns { paymentIntentId, clientSecret, amount, currency, customerId }.
  /// The frontend opens AirwallexPaymentService.confirmPaymentIntent with
  /// these values ; on success the card is saved as a payment_consent and
  /// the €0.50 charge is auto-refunded by the webhook.
  ///
  /// v568 — [replaceConsentId] : « modifier » une carte. Airwallex ne permet
  /// pas de changer le numéro d'une carte enregistrée ; remplacer = ajouter
  /// la nouvelle, la passer par défaut, supprimer l'ancienne.
  Future<Map<String, dynamic>> verifyCard({String? replaceConsentId}) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.ownerPaymentMethods}/verify-card',
      body: (replaceConsentId != null && replaceConsentId.isNotEmpty)
          ? {'replaceConsentId': replaceConsentId}
          : const {},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    return const {};
  }

  /// Returns empty list — payment history now Airwallex-based.
  Future<List<Map<String, dynamic>>> getOwnerPaymentHistory() async {
    final response = await _apiClient.get(
      ApiEndpoints.ownerPaymentsHistory,
      requiresAuth: true,
    );
    if (response is Map) {
      final list = response['history'];
      if (list is List) {
        return list
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
    }
    return const [];
  }

  /// Get tasks
  Future<List<TaskModel>> getTasks() async {
    final response = await _apiClient.get(
      ApiEndpoints.tasks,
      requiresAuth: true,
    );

    // Handle response with tasks array and count
    if (response is Map<String, dynamic>) {
      if (response.containsKey('tasks') && response['tasks'] is List) {
        return (response['tasks'] as List)
            .map((e) => TaskModel.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    }

    // Fallback: handle direct list response
    if (response is List) {
      return response
          .map((e) => TaskModel.fromJson(e as Map<String, dynamic>))
          .toList();
    }

    throw ApiException('Unexpected get tasks response.', details: response);
  }

  /// Creates a new task.
  Future<Map<String, dynamic>> createTask({
    required String title,
    required String description,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.tasks,
      body: {'title': title, 'description': description},
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected create task response.', details: response);
  }

  /// v23.1.147 — Delete a task by id. Backend route DELETE /tasks/:id
  /// (owner-only, restricted to own tasks).
  Future<void> deleteTask({required String taskId}) async {
    await _apiClient.delete(
      '${ApiEndpoints.tasks}/$taskId',
      requiresAuth: true,
    );
  }

  /// Blocks a sitter.
  Future<Map<String, dynamic>> blockSitter({required String sitterId}) async {
    final response = await _apiClient.post(
      ApiEndpoints.blocks,
      body: {'sitterId': sitterId},
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected block sitter response.', details: response);
  }

  /// Starts a new conversation with a provider (Owner only).
  /// POST /conversations/start?sitterId={sitterId}  (sitter path)
  /// POST /conversations/start?walkerId={walkerId}  (walker path, v18.8)
  ///
  /// Pass either `sitterId` OR `walkerId`. If `walkerId` is set the
  /// backend matches on Conversation.walkerId (XOR schema) instead of
  /// sitterId → plus de 404 "Sitter not found" quand le booking est avec
  /// un walker.
  Future<Map<String, dynamic>> startConversation({
    String? sitterId,
    String? walkerId,
    String? message,
  }) async {
    assert(
      (sitterId != null && sitterId.isNotEmpty) ||
          (walkerId != null && walkerId.isNotEmpty),
      'startConversation requires sitterId OR walkerId',
    );
    final queryParams = <String, String>{};
    if (walkerId != null && walkerId.isNotEmpty) {
      queryParams['walkerId'] = walkerId;
    } else if (sitterId != null && sitterId.isNotEmpty) {
      queryParams['sitterId'] = sitterId;
    }
    // v18.9 — plus de message auto "Hello, I'm interested in your
    // services!" envoyé à chaque ouverture de chat. Le user ne veut voir
    // que SON propre message quand il tape, pas un placeholder anglais
    // répété à chaque tap sur Discussion.
    final response = await _apiClient.post(
      ApiEndpoints.conversationsStart,
      queryParameters: queryParams,
      body: {
        if (message != null && message.trim().isNotEmpty) 'message': message.trim(),
      },
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected start conversation response.',
      details: response,
    );
  }

  /// Fetches list of blocked users.
  Future<List<BlockModel>> getBlockedUsers() async {
    final response = await _apiClient.get(
      ApiEndpoints.blocks,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      final blocksList = response['blocks'] as List<dynamic>?;
      if (blocksList != null) {
        return blocksList
            .map((block) => BlockModel.fromJson(block as Map<String, dynamic>))
            .toList();
      }
    }

    if (response is Map) {
      final blocksList = response['blocks'] as List<dynamic>?;
      if (blocksList != null) {
        return blocksList
            .map((block) => BlockModel.fromJson(block as Map<String, dynamic>))
            .toList();
      }
    }

    throw ApiException(
      'Unexpected get blocked users response.',
      details: response,
    );
  }

  /// Unblocks a sitter.
  Future<Map<String, dynamic>> unblockSitter({required String sitterId}) async {
    final response = await _apiClient.delete(
      ApiEndpoints.blocks,
      body: {'sitterId': sitterId},
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected unblock sitter response.',
      details: response,
    );
  }

  /// Submits a review for a service provider.
  /// v18.6 — bookingId + revieweeRole ajoutés. Sans eux le backend ne trouve
  /// pas la booking trust-chain et retourne 400 "completed booking required".
  Future<Map<String, dynamic>> submitReview({
    required String revieweeId,
    required double rating,
    required String comment,
    String? bookingId,
    String? revieweeRole, // 'sitter' | 'walker'
  }) async {
    AppLogger.logInfo(
      'Submitting review',
      data: {
        'revieweeId': revieweeId,
        'rating': rating,
        'bookingId': bookingId,
        'revieweeRole': revieweeRole,
      },
    );

    try {
      final body = <String, dynamic>{
        'revieweeId': revieweeId,
        'rating': rating,
        'comment': comment,
      };
      if (bookingId != null && bookingId.isNotEmpty) {
        body['bookingId'] = bookingId;
      }
      if (revieweeRole != null && revieweeRole.isNotEmpty) {
        body['revieweeRole'] = revieweeRole;
      }
      final response = await _apiClient.post(
        ApiEndpoints.reviews,
        body: body,
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        AppLogger.logSuccess(
          'Review submitted successfully',
          data: {
            'revieweeId': revieweeId,
            'rating': rating,
            'reviewId': response['reviewId'] ?? response['id'],
          },
        );
        return response;
      }

      if (response is Map) {
        final responseMap = Map<String, dynamic>.from(response);
        AppLogger.logSuccess(
          'Review submitted successfully',
          data: {
            'revieweeId': revieweeId,
            'rating': rating,
            'reviewId': responseMap['reviewId'] ?? responseMap['id'],
          },
        );
        return responseMap;
      }

      throw ApiException(
        'Unexpected submit review response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to submit review', error: e);
      rethrow;
    }
  }

  /// v23.1.290 — l'avis de l'utilisateur connecté pour un booking (ou null).
  /// Permet d'ouvrir l'écran d'avis en mode création OU édition.
  Future<Map<String, dynamic>?> getMyReview({String? bookingId}) async {
    try {
      final response = await _apiClient.get(
        '${ApiEndpoints.reviews}/mine',
        queryParameters: (bookingId != null && bookingId.isNotEmpty)
            ? {'bookingId': bookingId}
            : null,
        requiresAuth: true,
      );
      final map = response is Map ? Map<String, dynamic>.from(response) : null;
      final review = map?['review'];
      if (review is Map) return Map<String, dynamic>.from(review);
      return null;
    } catch (e) {
      AppLogger.logError('Failed to load my review', error: e);
      return null;
    }
  }

  /// v23.1.290 — modifier son propre avis (note + commentaire).
  Future<Map<String, dynamic>> updateReview({
    required String reviewId,
    required double rating,
    required String comment,
  }) async {
    final response = await _apiClient.put(
      '${ApiEndpoints.reviews}/$reviewId',
      body: {'rating': rating, 'comment': comment},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected update review response.', details: response);
  }

  /// v23.1.290 — supprimer son propre avis.
  Future<void> deleteReview({required String reviewId}) async {
    await _apiClient.delete(
      '${ApiEndpoints.reviews}/$reviewId',
      requiresAuth: true,
    );
  }

  /// v23.1.296 — récupère les avis reçus par un prestataire (sitter/walker) via
  /// l'endpoint public GET /reviews. Utilisé par l'écran « Mes avis » du profil
  /// walker (dont le own-profile ne porte pas la liste d'avis).
  Future<List<dynamic>> getProviderReviews({
    required String revieweeId,
    required String revieweeRole,
  }) async {
    try {
      final response = await _apiClient.get(
        ApiEndpoints.reviews,
        queryParameters: {
          'revieweeId': revieweeId,
          'revieweeRole': revieweeRole,
        },
        requiresAuth: true,
      );
      final map = response is Map ? Map<String, dynamic>.from(response) : null;
      return (map?['reviews'] as List<dynamic>?) ?? const [];
    } catch (e) {
      AppLogger.logError('Failed to load provider reviews', error: e);
      return const [];
    }
  }

  /// v23.1.294 — signaler un avis abusif/insultant. Le backend alerte l'admin
  /// par mail (dès le 1er signalement) et l'affiche dans l'onglet Signalés.
  Future<void> reportReview({required String reviewId, String? reason}) async {
    await _apiClient.post(
      '${ApiEndpoints.reviews}/$reviewId/report',
      body: {
        if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
      },
      requiresAuth: true,
    );
  }

  /// Blocks any user (owner or sitter) via the generic /blocks endpoint.
  Future<Map<String, dynamic>> blockAnyUser({
    required String targetUserId,
    String? targetRole,
  }) async {
    final body = <String, dynamic>{'targetUserId': targetUserId};
    if (targetRole != null && targetRole.isNotEmpty) {
      body['targetRole'] = targetRole;
    }
    final response = await _apiClient.post(
      ApiEndpoints.blocks,
      body: body,
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected block user response.', details: response);
  }

  Future<Map<String, dynamic>> unblockAnyUser({
    required String targetUserId,
    String? targetRole,
  }) async {
    final body = <String, dynamic>{'targetUserId': targetUserId};
    if (targetRole != null && targetRole.isNotEmpty) {
      body['targetRole'] = targetRole;
    }
    final response = await _apiClient.delete(
      ApiEndpoints.blocks,
      body: body,
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected unblock user response.', details: response);
  }

  /// v23.1 part 68 — PawFollow live-tracking: fetch the latest GeoJSON
  /// position of the provider for an active paid booking. Returns the
  /// raw response map ; the UI inspects status / code to react.
  ///
  /// Possible responses :
  ///   200 { providerRole, coordinates: {lat, lng}, ... }
  ///   402 { code: 'PAWFOLLOW_REQUIRED' } → owner needs to subscribe
  ///   204 { code: 'NO_LOCATION_YET' }    → provider hasn't shared yet
  ///   404 / 403 / 409                    → various error states
  ///
  /// v23.1 part 71 — Bug Suivre 402 : ApiClient throws on any non-2xx
  /// (including 402) which made the original handler see "API 402"
  /// without ever reading our { code: 'PAWFOLLOW_REQUIRED' } body.
  /// We now CATCH the exception and surface the body verbatim so the
  /// UI can branch on `code`. Real network errors still bubble up.
  Future<Map<String, dynamic>> getProviderLocationForBooking({
    required String bookingId,
  }) async {
    try {
      final response = await _apiClient.get(
        '/bookings/$bookingId/provider-location',
        requiresAuth: true,
      );
      if (response is Map<String, dynamic>) return response;
      if (response is Map) return Map<String, dynamic>.from(response);
      throw ApiException('Unexpected provider-location response.', details: response);
    } on ApiException catch (e) {
      // 402 / 404 / 409 carry a JSON body we want to read.
      final details = e.details;
      if (details is Map<String, dynamic>) return details;
      if (details is Map) return Map<String, dynamic>.from(details);
      // Fallback : synthesize a minimal map so the UI can still react.
      return {
        'code': e.statusCode == 402 ? 'PAWFOLLOW_REQUIRED'
              : e.statusCode == 404 ? 'NOT_FOUND'
              : e.statusCode == 409 ? 'NOT_PAID'
              : 'ERROR',
        'error': e.message,
      };
    }
  }

  /// v23.1.176 — POST /bookings/:id/follow-request avec lat/lng optionnel.
  /// Côté OWNER : envoie une demande au walker/sitter via message chat
  /// type 'pawfollow_request'. Retourne { success, chatMessageId, ... }.
  /// v23.1.182 — Daniel : "sa mouvre pas de balade en cour au lieu
  /// denvoyer linviutation". Endpoint conversation-based qui ne demande
  /// PAS de booking payé — pour Suivre dans un chat libre (PawMap,
  /// friend, etc.). Le backend crée un message pawfollow_request dans
  /// la conversation et notifie le destinataire (owner/walker/sitter).
  Future<Map<String, dynamic>> requestLiveTrackingByConversation({
    required String conversationId,
  }) async {
    final response = await _apiClient.post(
      '/conversations/$conversationId/follow-request',
      body: const <String, dynamic>{},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException(
      'Unexpected follow-request response.',
      details: response,
    );
  }

  /// v23.1.259 — Confirmation de service (côté owner). Confirmer = libère
  /// le paiement au prestataire ; litige = bloque le paiement.
  Future<Map<String, dynamic>> confirmService({required String bookingId}) async {
    final r = await _apiClient.post(
      '/bookings/$bookingId/service/confirm',
      body: const <String, dynamic>{},
      requiresAuth: true,
    );
    if (r is Map<String, dynamic>) return r;
    if (r is Map) return Map<String, dynamic>.from(r);
    throw ApiException('Unexpected confirm-service response.', details: r);
  }

  /// v565 (point 24) — `GET /bookings/:id` : même forme qu'un élément de la
  /// liste + `handover` + `timeline`. Renvoie null si le backend ne connaît
  /// pas encore la route (404) : l'écran garde alors la réservation reçue.
  Future<BookingModel?> getBookingDetail(String bookingId) async {
    try {
      final r = await _apiClient.get(
        '/bookings/$bookingId',
        requiresAuth: true,
      );
      if (r is Map) {
        final m = Map<String, dynamic>.from(r);
        final inner = m['booking'];
        return BookingModel.fromJson(
            inner is Map ? Map<String, dynamic>.from(inner) : m);
      }
      return null;
    } on ApiException catch (e) {
      if (e.statusCode == 404) return null;
      rethrow;
    }
  }

  /// v565 (point 24 / contrat §7) — le propriétaire confirme la RÉCUPÉRATION
  /// déclarée par le prestataire. `POST /bookings/:id/handover/confirm-pickup`.
  Future<Map<String, dynamic>> confirmPickup({required String bookingId}) async {
    final r = await _apiClient.post(
      '/bookings/$bookingId/handover/confirm-pickup',
      body: const <String, dynamic>{},
      requiresAuth: true,
    );
    if (r is Map<String, dynamic>) return r;
    if (r is Map) return Map<String, dynamic>.from(r);
    throw ApiException('Unexpected confirm-pickup response.', details: r);
  }

  /// v565 (point 24 / contrat §7) — le propriétaire confirme le RENDU :
  /// `POST /bookings/:id/handover/confirm-return` (identique à
  /// `/service/confirm` : libère le séquestre vers le wallet). Si le backend
  /// n'expose pas encore la route (404), on retombe sur `/service/confirm`.
  /// 672 — « Envoyer mon code à Paul » : le serveur pose la carte du code dans le chat de la réservation et
  /// prévient le prestataire. La réponse ne contient JAMAIS le code (`step`, `messageId`, `conversationId`).
  Future<Map<String, dynamic>> sendHandoverCode672({required String bookingId}) async {
    final r = await _apiClient.post(
      '/bookings/$bookingId/send-code672',
      body: const <String, dynamic>{},
      requiresAuth: true,
    );
    if (r is Map<String, dynamic>) return r;
    if (r is Map) return Map<String, dynamic>.from(r);
    return const <String, dynamic>{};
  }

  Future<Map<String, dynamic>> confirmReturn({required String bookingId}) async {
    try {
      final r = await _apiClient.post(
        '/bookings/$bookingId/handover/confirm-return',
        body: const <String, dynamic>{},
        requiresAuth: true,
      );
      if (r is Map<String, dynamic>) return r;
      if (r is Map) return Map<String, dynamic>.from(r);
      throw ApiException('Unexpected confirm-return response.', details: r);
    } on ApiException catch (e) {
      if (e.statusCode == 404) {
        return confirmService(bookingId: bookingId);
      }
      rethrow;
    }
  }

  Future<Map<String, dynamic>> disputeService({
    required String bookingId,
    String? reason,
  }) async {
    final r = await _apiClient.post(
      '/bookings/$bookingId/service/dispute',
      body: {if (reason != null && reason.isNotEmpty) 'reason': reason},
      requiresAuth: true,
    );
    if (r is Map<String, dynamic>) return r;
    if (r is Map) return Map<String, dynamic>.from(r);
    throw ApiException('Unexpected dispute-service response.', details: r);
  }

  Future<Map<String, dynamic>> requestLiveTracking({
    required String bookingId,
    double? lat,
    double? lng,
  }) async {
    final body = <String, dynamic>{};
    if (lat != null && lng != null) {
      body['lat'] = lat;
      body['lng'] = lng;
    }
    final response = await _apiClient.post(
      '/bookings/$bookingId/follow-request',
      body: body,
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected follow-request response.', details: response);
  }

  /// v23.1.176 — POST /bookings/pawfollow-request/:messageId/respond
  /// body: { action: 'accept' | 'refuse' }
  /// Utilisé par le bouton Accepter/Refuser sur la carte pawfollow_request.
  Future<Map<String, dynamic>> respondPawfollowRequest({
    required String messageId,
    required String action, // 'accept' | 'refuse'
  }) async {
    final response = await _apiClient.post(
      '/bookings/pawfollow-request/$messageId/respond',
      body: {'action': action},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected pawfollow-respond response.', details: response);
  }

}
