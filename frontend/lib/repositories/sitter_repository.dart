import 'package:hopetsit/utils/pay_state667.dart' show waitWhileBusy667; // double appui (ACTION_BUSY) : on attend
import 'package:hopetsit/views/shared/my_price665.dart' show ApplyPrice665;
import 'package:hopetsit/models/owner_active_request.dart';
import 'dart:io';
import 'package:hopetsit/utils/session_id667.dart' show sessionRole669;
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/logger.dart';

/// Handles sitter-related API interactions.
class SitterRepository {
  SitterRepository(this._apiClient);

  final ApiClient _apiClient;

  static String? _normalizeApplicationServiceType(String raw) {
    final value = raw
        .trim()
        .toLowerCase()
        .replaceAll('-', '_')
        .replaceAll(' ', '_');
    switch (value) {
      case 'home_visit':
      case 'dog_walking':
      case 'overnight_stay':
      case 'long_stay':
      case 'boarding':
      case 'pet_sitting':
      case 'house_sitting':
      case 'day_care':
        return value;
      // Common aliases from posts/legacy values
      case 'house_sit':
      case 'overnight':
        return 'overnight_stay';
      case 'long_term_care':
        return 'long_stay';
      case 'daycare':
        return 'day_care';
      default:
        return null;
    }
  }

  /// Updates sitter PayPal payout email (Sitter only).
  /// PUT /sitters/paypal-email
  /// Body: { "paypalEmail": "sitter-payments@example.com" }
  Future<Map<String, dynamic>> updatePayPalPayoutEmail({
    required String paypalEmail,
  }) async {
    AppLogger.logInfo(
      'Updating sitter PayPal payout email',
      data: {'paypalEmail': paypalEmail},
    );

    try {
      final response = await _apiClient.put(
        ApiEndpoints.sittersPayPalEmail,
        body: {'paypalEmail': paypalEmail},
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        return response;
      }
      if (response is Map) {
        return Map<String, dynamic>.from(response);
      }

      throw ApiException(
        'Unexpected update PayPal payout email response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to update PayPal payout email', error: e);
      rethrow;
    }
  }

  /// Fetches sitter PayPal payout email (Sitter only).
  /// GET /sitters/paypal-email
  Future<Map<String, dynamic>> getPayPalPayoutEmail() async {
    AppLogger.logInfo('Fetching sitter PayPal payout email');

    try {
      final response = await _apiClient.get(
        ApiEndpoints.sittersPayPalEmail,
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        return response;
      }
      if (response is Map) {
        return Map<String, dynamic>.from(response);
      }

      throw ApiException(
        'Unexpected get PayPal payout email response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError('Failed to fetch PayPal payout email', error: e);
      rethrow;
    }
  }

  /// Fetches list of bookings for a specific sitter.
  /// [sitterId] - Optional, if not provided, will fetch for current user
  /// [status] - Optional status filter (e.g., 'agreed', 'pending', 'paid', etc.)
  Future<List<BookingModel>> getMyBookings({
    String? sitterId,
    String? status,
  }) async {
    final queryParams = <String, dynamic>{};
    if (sitterId != null && sitterId.isNotEmpty) {
      queryParams['sitterId'] = sitterId;
    }
    if (status != null && status.isNotEmpty) {
      queryParams['status'] = status;
    }

    final response = await _apiClient.get(
      ApiEndpoints.myBookings,
      queryParameters: queryParams.isNotEmpty ? queryParams : null,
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

  /// Changes the sitter's password.
  Future<Map<String, dynamic>> changePassword({
    required String newPassword,
    required String confirmPassword,
  }) async {
    final response = await _apiClient.put(
      ApiEndpoints.authChangePassword,
      body: {'newPassword': newPassword, 'confirmPassword': confirmPassword},
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected change password response.',
      details: response,
    );
  }

  /// Deletes the current sitter's account.
  ///
  /// v567 — voir `UserRepository.deleteAccount` : raisons (max 3) et
  /// commentaire facultatif envoyés dans le corps, raisons doublées en query
  /// string au cas où le corps du DELETE serait perdu en route.
  Future<Map<String, dynamic>> deleteAccount({
    List<String> reasons = const <String>[],
    String comment = '',
  }) async {
    final response = await _apiClient.delete(
      ApiEndpoints.deleteAccount,
      requiresAuth: true,
      body: (reasons.isEmpty && comment.isEmpty)
          ? null
          : <String, dynamic>{'reasons': reasons, 'comment': comment},
      queryParameters: reasons.isEmpty
          ? null
          : <String, dynamic>{'reasons': reasons.join(',')},
    ) as Map?;

    if (response is! Map<String, dynamic>) {
      throw ApiException(
        'Unexpected response type when deleting account.',
        details: response,
      );
    }

    return response;
  }

  /// Agrees to a booking (accepts the booking request).
  Future<Map<String, dynamic>> agreeToBooking({
    required String bookingId,
  }) async {
    final response = await _apiClient.put(
      '${ApiEndpoints.bookings}/$bookingId/agree',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected agree to booking response.',
      details: response,
    );
  }

  /// Responds to a booking request with accept/reject.
  /// POST /bookings/{bookingId}/respond
  Future<Map<String, dynamic>> respondToBooking({
    required String bookingId,
    required String action, // 'accept' or 'reject'
  }) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.bookings}/$bookingId/respond',
      body: {'action': action},
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected respond to booking response.',
      details: response,
    );
  }

  /// v23.1.170 — POST /bookings/:id/follow-request
  /// Bouton "Suis-moi" côté sitter/walker. Envoie une notif push au owner
  /// pour proposer le suivi live. Si lat/lng fournis, le backend persiste
  /// la position dans Walker.location / Sitter.location pour que l'owner
  /// puisse la récupérer via /provider-location dès le clic Suivre.
  /// Retourne { success, bookingId, ownerNotified }.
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
      '${ApiEndpoints.bookings}/$bookingId/follow-request',
      body: body,
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException(
      'Unexpected follow-request response.',
      details: response,
    );
  }

  /// v23.1.182 — POST /conversations/:id/follow-request
  /// Conversation-based : pas besoin de booking. Crée la carte
  /// pawfollow_request dans le chat et notifie l'owner.
  Future<Map<String, dynamic>> requestLiveTrackingByConversation({
    required String conversationId,
    double? lat,
    double? lng,
  }) async {
    final response = await _apiClient.post(
      '/conversations/$conversationId/follow-request',
      body: <String, dynamic>{
        if (lat != null && lng != null) 'lat': lat,
        if (lat != null && lng != null) 'lng': lng,
      },
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException(
      'Unexpected follow-request response.',
      details: response,
    );
  }

  /// v594 — profil PUBLIC d'un propriétaire (bio, ville, animaux) pour la
  /// page ouverte depuis la PawMap. null si introuvable.
  Future<Map<String, dynamic>?> getOwnerPublicProfile(String ownerId) async {
    try {
      final r = await _apiClient.get(
        '/users/owners/$ownerId/public',
        requiresAuth: true,
      );
      if (r is Map && r['owner'] is Map) {
        return Map<String, dynamic>.from(r['owner'] as Map);
      }
      return null;
    } on ApiException catch (e) {
      if (e.statusCode == 404) return null;
      rethrow;
    }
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

  /// v23.1.259 — Confirmation de service (côté provider). Démarrer = "J'ai
  /// récupéré l'animal" ; terminer = "J'ai rendu l'animal".
  /// v532 — preuve de remise : [photo] de l'animal et [code] à 4 chiffres
  /// affiché dans l'app du propriétaire. Les deux sont facultatifs côté
  /// transport (le serveur accepte une requête sans fichier), ce qui garde la
  /// compatibilité avec les anciennes versions publiées.
  Future<Map<String, dynamic>> startService({
    required String bookingId,
    File? photo,
    String? code,
    double? lat,
    double? lng,
  }) async {
    // v565 (contrat §7) — position GPS horodatée envoyée avec la preuve
    // (`lat`/`lng`), en multipart comme en JSON.
    final text = <String, String>{
      if (code != null && code.isNotEmpty) 'code': code,
      if (lat != null) 'lat': lat.toString(),
      if (lng != null) 'lng': lng.toString(),
    };
    final r = (photo != null || (code != null && code.isNotEmpty))
        ? await _apiClient.postMultipartWithFields(
            endpoint: '/bookings/$bookingId/service/start',
            fileFields: photo != null ? {'photo': photo} : const {},
            textFields: text.isEmpty ? null : text,
            requiresAuth: true,
          )
        : await _apiClient.post(
            '/bookings/$bookingId/service/start',
            body: <String, dynamic>{
              if (lat != null) 'lat': lat,
              if (lng != null) 'lng': lng,
            },
            requiresAuth: true,
          );
    if (r is Map<String, dynamic>) return r;
    if (r is Map) return Map<String, dynamic>.from(r);
    throw ApiException('Unexpected start-service response.', details: r);
  }

  Future<Map<String, dynamic>> completeService({
    required String bookingId,
    File? photo,

    /// 667 — code du propriétaire au retour (facultatif, 4 chiffres).
    String? code,
    double? lat,
    double? lng,
  }) async {
    final text = <String, String>{
      if ((code ?? '').isNotEmpty) 'code': code!,
      if (lat != null) 'lat': lat.toString(),
      if (lng != null) 'lng': lng.toString(),
    };
    final r = photo != null
        ? await _apiClient.postMultipartWithFields(
            endpoint: '/bookings/$bookingId/service/complete',
            fileFields: {'photo': photo},
            textFields: text.isEmpty ? null : text,
            requiresAuth: true,
          )
        : await _apiClient.post(
            '/bookings/$bookingId/service/complete',
            body: <String, dynamic>{
              if ((code ?? '').isNotEmpty) 'code': code,
              if (lat != null) 'lat': lat,
              if (lng != null) 'lng': lng,
            },
            requiresAuth: true,
          );
    if (r is Map<String, dynamic>) return r;
    if (r is Map) return Map<String, dynamic>.from(r);
    throw ApiException('Unexpected complete-service response.', details: r);
  }

  /// v23.1.176 — POST /bookings/pawfollow-request/:messageId/respond
  /// body: { action: 'accept' | 'refuse' }
  Future<Map<String, dynamic>> respondPawfollowRequest({
    required String messageId,
    required String action,
  }) async {
    final response = await _apiClient.post(
      '/bookings/pawfollow-request/$messageId/respond',
      body: {'action': action},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException(
      'Unexpected pawfollow-respond response.',
      details: response,
    );
  }

  /// Requests cancellation for a booking (rejects the booking request).
  Future<Map<String, dynamic>> requestBookingCancellation({
    required String bookingId,
  }) async {
    AppLogger.logInfo(
      'Sitter requesting booking cancellation',
      data: {'bookingId': bookingId},
    );

    try {
      final response = await _apiClient.post(
        '${ApiEndpoints.bookings}/$bookingId${ApiEndpoints.requestCancellation}',
        requiresAuth: true,
      );

      if (response is Map<String, dynamic>) {
        AppLogger.logSuccess(
          'Sitter booking cancellation requested successfully',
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
          'Sitter booking cancellation requested successfully',
          data: {
            'bookingId': bookingId,
            'status': responseMap['status'],
            'message': responseMap['message'],
          },
        );
        return responseMap;
      }

      throw ApiException(
        'Unexpected request booking cancellation response.',
        details: response,
      );
    } catch (e) {
      AppLogger.logError(
        'Failed to request booking cancellation (sitter)',
        error: e,
      );
      rethrow;
    }
  }

  /// Self-cancel a paid booking (72h free cancellation window).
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

  /// Creates an application (sends request to owner).
  /// POST /applications?ownerId={ownerId}
  /// 612 — durée d'une balade lue dans les dates de l'annonce : multiple de
  /// 15 min entre 15 et 300 (règle des tarifs promeneur), sinon 60.
  static int walkDurationFromDates612(String? startDate, String? endDate) {
    final s = DateTime.tryParse((startDate ?? '').trim());
    final e = DateTime.tryParse((endDate ?? '').trim());
    if (s == null || e == null) return 60;
    final m = e.difference(s).inMinutes;
    if (m < 15 || m > 300 || m % 15 != 0) return 60;
    return m;
  }

  Future<Map<String, dynamic>> createApplication({
    required String ownerId,
    required List<String> petIds,
    required String serviceType,
    required String serviceDate,
    required String timeSlot,
    double basePrice = 1.0,
    int? duration,
    String? startDate,
    String? endDate,
    String? houseSittingVenue,
    // Session v17.1 — stable back-reference to the owner's Post the sitter
    // is applying to. Lets the sitter home screen resolve "is this post
    // already applied to?" by Post id instead of a fragile fingerprint.
    String? postId,
    // 650f (30/11/2026) — jour du calendrier du début / de la fin AU LIEU DE
    // LA GARDE (« AAAA-MM-JJ ») et marqueur « jour seul » ; facultatifs (un
    // serveur plus ancien les ignore), voir ServiceDay650.forApplication.
    String? serviceDay,
    String? endDay,
    bool? dayOnly,
  }) async {
    if (petIds.isEmpty) {
      throw ApiException(
        'petIds must not be empty for createApplication.',
        details: {'ownerId': ownerId},
      );
    }

    final normalizedServiceType = _normalizeApplicationServiceType(serviceType);
    if (normalizedServiceType == null) {
      throw ApiException(
        'serviceType is required. Valid types: home_visit, dog_walking, overnight_stay, long_stay',
        details: {'ownerId': ownerId, 'serviceType': serviceType},
      );
    }
    if (timeSlot.trim().isEmpty) {
      throw ApiException(
        'timeSlot is required.',
        details: {'ownerId': ownerId},
      );
    }
    if (serviceDate.trim().isEmpty) {
      throw ApiException(
        'serviceDate is required.',
        details: {'ownerId': ownerId},
      );
    }
    if (basePrice <= 0) {
      throw ApiException(
        'basePrice must be a positive number.',
        details: {'ownerId': ownerId, 'basePrice': basePrice},
      );
    }
    // v575 — audit P0-1 : ce garde-fou refusait CÔTÉ APP les durées 90 et 120
    // min que l'app propose pourtant elle-même, et toutes celles que le
    // promeneur peut tarifer (multiples de 15 de 15 à 300 min). Le serveur
    // valide désormais la même règle que `walkRateEntrySchema` ; on ne garde
    // ici que le contrôle « durée présente ».
    // 612 §8 (ZOE) — MESURÉ au simulateur : « Proposer mes services » depuis la
    // PawMap et depuis le profil du propriétaire n'envoyaient NI durée NI lieu
    // de garde → refus ICI, avant même d'appeler le serveur : un promeneur ne
    // pouvait jamais postuler à une balade par ces deux portes (seule la carte
    // de l'accueil marchait). La durée se déduit de l'annonce (fin − début,
    // c'est ainsi que le formulaire la pose), sinon 60 min ; le lieu de garde
    // retombe sur « chez le propriétaire », comme sur la carte de l'accueil.
    if (normalizedServiceType == 'dog_walking' &&
        (duration == null || duration <= 0)) {
      duration = walkDurationFromDates612(startDate, endDate);
    }
    if (normalizedServiceType == 'house_sitting') {
      final v = houseSittingVenue?.trim();
      if (v != 'owners_home' && v != 'sitters_home') {
        houseSittingVenue = 'owners_home';
      }
    }
    if (normalizedServiceType == 'dog_walking' &&
        (duration == null || duration <= 0)) {
      throw ApiException(
        'duration is required for dog_walking.',
        details: {
          'ownerId': ownerId,
          'serviceType': normalizedServiceType,
          'duration': duration,
        },
      );
    }
    if (normalizedServiceType == 'house_sitting') {
      final venue = houseSittingVenue?.trim();
      if (venue != 'owners_home' && venue != 'sitters_home') {
        throw ApiException(
          'houseSittingVenue is required for house_sitting and must be owners_home or sitters_home.',
          details: {
            'ownerId': ownerId,
            'serviceType': normalizedServiceType,
            'houseSittingVenue': houseSittingVenue,
          },
        );
      }
    }
    final double? proposed665 = ApplyPrice665.take(postId);
    final response = await waitWhileBusy667(() => _apiClient.post(
      ApiEndpoints.applications,
      queryParameters: {'ownerId': ownerId},
      body: {
        'petIds': petIds,
        'serviceType': normalizedServiceType,
        if (normalizedServiceType == 'house_sitting')
          'houseSittingVenue': houseSittingVenue,
        'serviceDate': serviceDate,
        if ((serviceDay ?? '').trim().isNotEmpty) 'serviceDay': serviceDay!.trim(), // 650f
        if ((endDay ?? '').trim().isNotEmpty) 'endDay': endDay!.trim(), // 650f
        if (dayOnly != null) 'dayOnly': dayOnly, // 650f
        if (startDate != null && startDate.trim().isNotEmpty)
          'startDate': startDate,
        if (endDate != null && endDate.trim().isNotEmpty) 'endDate': endDate,
        'timeSlot': timeSlot,
        'basePrice': basePrice,
        if (duration != null) 'duration': duration,
        if (postId != null && postId.trim().isNotEmpty) 'postId': postId,
        // 665 — « Proposer un autre prix » : ce que je veux toucher.
        if (proposed665 != null) 'proposedNet': proposed665,
      },
      requiresAuth: true,
    ));

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected create application response.',
      details: response,
    );
  }

  /// Cancels sitter's own pending application request.
  /// POST /applications/{id}/cancel-request
  Future<Map<String, dynamic>> cancelApplicationRequest({
    required String applicationId,
  }) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.applications}/$applicationId${ApiEndpoints.requestCancellation}',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected cancel application request response.',
      details: response,
    );
  }

  /// 665 — mon prix pour MA candidature (ce que je veux toucher).
  /// POST /applications/{id}/my-price { net }.
  Future<Map<String, dynamic>> proposeMyPrice665({
    required String applicationId,
    required double net,
  }) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.applications}/$applicationId/my-price',
      body: {'net': net},
      requiresAuth: true,
    );
    return response is Map ? Map<String, dynamic>.from(response) : <String, dynamic>{};
  }

  /// 651 (PAM, 01/12) — le gardien / promeneur répond DANS L'APP à la
  /// proposition de prix du propriétaire (avant : lien de l'e-mail seulement).
  /// POST /applications/{id}/price-offer/answer { answer: accept | decline }.
  /// Erreurs serveur : 410 OFFER_EXPIRED, 409 OFFER_ANSWERED / OFFER_GONE,
  /// 404 (ancien serveur sans la route, ou NO_OFFER).
  Future<Map<String, dynamic>> answerPriceOffer651({
    required String applicationId,
    required bool accept,
  }) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.applications}/$applicationId/price-offer/answer',
      body: {'answer': accept ? 'accept' : 'decline'},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected price offer answer response.',
        details: response);
  }

  /// Fetches sitter's own sent applications.
  /// GET /applications/my
  Future<List<Map<String, dynamic>>> getMyApplicationsRaw() async {
    final response = await _apiClient.get(
      ApiEndpoints.myApplications,
      requiresAuth: true,
    );

    List<dynamic>? applications;
    if (response is Map<String, dynamic>) {
      applications = response['applications'] as List<dynamic>?;
    } else if (response is Map) {
      applications = response['applications'] as List<dynamic>?;
    }

    if (applications == null) {
      throw ApiException(
        'Unexpected get my applications response.',
        details: response,
      );
    }

    return applications
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  /// Responds to an application (accept or reject).
  Future<Map<String, dynamic>> respondToApplication({
    required String applicationId,
    required String action, // 'accept' or 'reject'
  }) async {
    final response = await _apiClient.post(
      '${ApiEndpoints.applications}/$applicationId/respond',
      body: {'action': action},
      requiresAuth: true,
    );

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

  /// Fetches a sitter profile by sitter ID.
  Future<Map<String, dynamic>> getSitterProfile(String sitterId) async {
    final response =
        await _apiClient.get(
              '${ApiEndpoints.sitters}/$sitterId',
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
      'Unexpected response type when fetching sitter profile.',
      details: response,
    );
  }

  /// Fetches the current sitter's profile using GET /sitters/me/profile.
  Future<Map<String, dynamic>> getMySitterProfile() async {
    final response =
        await _apiClient.get(
              '${ApiEndpoints.sitters}/me/profile',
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
      'Unexpected response type when fetching my sitter profile.',
      details: response,
    );
  }

  /// Deprecated stub — Stripe Connect account creation moved to backend config.
  Future<Map<String, dynamic>> createStripeConnectAccount() async {
    return const {};
  }

  /// Deprecated stub — Stripe Connect account status check moved to backend.
  Future<Map<String, dynamic>> getStripeConnectAccountStatus() async {
    return const {};
  }

  /// Updates a sitter's profile.
  Future<Map<String, dynamic>> updateSitterProfile(
    String sitterId,
    Map<String, dynamic> payload,
  ) async {
    final response = await _apiClient.put(
      '${ApiEndpoints.sitters}/$sitterId',
      body: payload,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected update sitter profile response.',
      details: response,
    );
  }

  /// Uploads a profile image for the sitter.
  Future<Map<String, dynamic>> uploadSitterProfileImage(
    String sitterId,
    File imageFile,
  ) async {
    final response = await _apiClient.putMultipart(
      '${ApiEndpoints.sitters}/$sitterId/profile-picture',
      file: imageFile,
      fileFieldName: 'avatar',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected upload sitter profile image response.',
      details: response,
    );
  }

  /// Updates the current sitter's profile using PUT /sitters/me/profile.
  /// Fields: name, email, mobile, address, location, bio, skills, language
  Future<Map<String, dynamic>> updateSitterProfileMe({
    required String name,
    // v575 — prénom / nom (le serveur recalcule `name`, qui reste la source
    // d'affichage partout ailleurs). Optionnels : rétro-compatible.
    String? firstName,
    String? lastName,
    /// v575.1 — vide/nul = « ne touche pas à l'e-mail » (il se change par le
    /// flux dédié avec code de vérification). Envoyer une chaîne vide faisait
    /// refuser TOUT l'enregistrement par le serveur.
    String? email,
    required String mobile,
    String? countryCode,
    String? address,
    String? city,
    Map<String, dynamic>? location,
    String? bio,
    String? skills,
    String? language,
    double? hourlyRate,
    String? currency,
    // v426 — synchro inscription↔profil : champs additifs du wizard 5 étapes.
    String? dateOfBirth,
    List<String>? acceptedPetTypes,
    List<String>? experienceTags,
    List<String>? service,
    int? coverageRadiusKm,
    // 1011 — « J'ai un véhicule » ; null = on n'envoie rien.
    bool? hasVehicle,
  }) async {
    final payload = <String, dynamic>{
      'name': name,
      'mobile': mobile,
      'countryCode': countryCode,
      if (firstName != null) 'firstName': firstName,
      if (lastName != null) 'lastName': lastName,
      if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
    };

    if (address != null && address.isNotEmpty) {
      payload['address'] = address;
    }
    // v575 — ville PLATE : sans elle, une ville tapée sans GPS n'était jamais
    // enregistrée et l'élément « Ville » de la complétion restait rouge.
    if (city != null && city.isNotEmpty) {
      payload['city'] = city;
    }
    if (location != null) {
      payload['location'] = location;
    }
    if (bio != null && bio.isNotEmpty) {
      payload['bio'] = bio;
    }
    if (skills != null && skills.isNotEmpty) {
      payload['skills'] = skills;
    }
    if (language != null && language.isNotEmpty) {
      payload['language'] = language;
    }
    if (hourlyRate != null) {
      payload['hourlyRate'] = hourlyRate;
    }
    if (currency != null && currency.isNotEmpty) {
      payload['currency'] = currency;
    }
    if (countryCode != null && countryCode.isNotEmpty) {
      payload['countryCode'] = countryCode;
    }
    // v426 — synchro inscription↔profil. Le backend (PUT /sitters/me/profile)
    // whiteliste désormais ces champs ; envoyés seulement s'ils sont fournis.
    if (dateOfBirth != null) {
      payload['dateOfBirth'] = dateOfBirth;
    }
    if (acceptedPetTypes != null) {
      payload['acceptedPetTypes'] = acceptedPetTypes;
    }
    if (experienceTags != null) {
      payload['experienceTags'] = experienceTags;
    }
    if (service != null) {
      payload['service'] = service;
    }
    if (coverageRadiusKm != null) {
      payload['coverageRadiusKm'] = coverageRadiusKm;
    }
    if (hasVehicle != null) {
      payload['hasVehicle'] = hasVehicle;
    }

    final response = await _apiClient.put(
      '${ApiEndpoints.sitters}/me/profile',
      body: payload,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected update sitter profile response.',
      details: response,
    );
  }

  /// Lightweight profile update used by the sitter onboarding flow.
  /// Only sends the fields the onboarding actually collects so we never wipe
  /// name/email/mobile just because the user hasn't filled them yet.
  Future<Map<String, dynamic>> updateMyBioAndSkills({
    String? bio,
    String? skills,
    double? hourlyRate,
    String? currency,
  }) async {
    final payload = <String, dynamic>{};
    if (bio != null && bio.isNotEmpty) payload['bio'] = bio;
    if (skills != null && skills.isNotEmpty) payload['skills'] = skills;
    if (hourlyRate != null) payload['hourlyRate'] = hourlyRate;
    if (currency != null && currency.isNotEmpty) payload['currency'] = currency;

    if (payload.isEmpty) return <String, dynamic>{};

    final response = await _apiClient.put(
      '${ApiEndpoints.sitters}/me/profile',
      body: payload,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);

    throw ApiException(
      'Unexpected update sitter profile response.',
      details: response,
    );
  }

  /// Gets current sitter rates using GET /sitters/me/rates.
  Future<Map<String, dynamic>> getMyRates() async {
    // 669 — profil changé pendant le chargement : ces tarifs sont ceux du gardien, le serveur répondrait 403.
    final String? role = sessionRole669();
    if (role != null && role != 'sitter') return <String, dynamic>{};
    final response = await _apiClient.get(
      '${ApiEndpoints.sitters}/me/rates',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected get sitter rates response.',
      details: response,
    );
  }

  /// Sets current sitter rates using PUT /sitters/me/rates.
  /// [extraPetRate] = surcharge per extra animal (optional, additive).
  /// [responseTimeMinutes] = typical reply time in minutes (optional, additive).
  Future<Map<String, dynamic>> setMyRates({
    required double hourlyRate,
    required double dailyRate,
    required double weeklyRate,
    required double monthlyRate,
    double? extraPetRate,
    int? responseTimeMinutes,
    // 620 — visite à domicile : tarif par visite (0 = non proposé) + durée
    // (30 | 60 min). Un ancien serveur ignore ces champs sans erreur.
    double? visitRate,
    int? visitDurationMinutes,
  }) async {
    final response = await _apiClient.put(
      '${ApiEndpoints.sitters}/me/rates',
      body: {
        'hourlyRate': hourlyRate,
        'dailyRate': dailyRate,
        'weeklyRate': weeklyRate,
        'monthlyRate': monthlyRate,
        if (extraPetRate != null) 'extraPetRate': extraPetRate,
        if (responseTimeMinutes != null) 'responseTimeMinutes': responseTimeMinutes,
        if (visitRate != null) 'visitRate': visitRate,
        if (visitDurationMinutes != null) 'visitDurationMinutes': visitDurationMinutes,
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
      'Unexpected set sitter rates response.',
      details: response,
    );
  }

  /// Updates the current sitter's profile picture using PUT /sitters/me/profile-picture.
  Future<Map<String, dynamic>> updateSitterProfilePicture(
    File imageFile,
  ) async {
    final response = await _apiClient.putMultipart(
      '${ApiEndpoints.sitters}/me/avatar',
      file: imageFile,
      fileFieldName: 'avatar',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected update sitter profile picture response.',
      details: response,
    );
  }

  /// v586 (point 9) — demandes ACTIVES d'un propriétaire (et de ses autres
  /// profils), lues par un gardien / promeneur connecté. Lecture seule.
  /// GET /posts/requests/by-owner/:ownerId[?lat&lng]
  Future<List<OwnerActiveRequest>> getOwnerActiveRequests(
    String ownerId, {
    double? lat,
    double? lng,
  }) async {
    final response = await _apiClient.get(
      '/posts/requests/by-owner/$ownerId',
      queryParameters: (lat != null && lng != null)
          ? <String, dynamic>{'lat': lat.toString(), 'lng': lng.toString()}
          : null,
      requiresAuth: true,
    );
    final raw = response is Map ? response['posts'] : null;
    if (raw is! List) return const <OwnerActiveRequest>[];
    return raw
        .whereType<Map>()
        .map((m) => OwnerActiveRequest.fromJson(Map<String, dynamic>.from(m)))
        .where((r) => r.id.isNotEmpty)
        .toList();
  }

  /// Starts a new conversation with an owner (Sitter only).
  /// POST /conversations/start-by-sitter?ownerId={ownerId}
  Future<Map<String, dynamic>> startConversationBySitter({
    required String ownerId,
    String? message,
  }) async {
    // v18.9 — plus de message auto anglais.
    final response = await _apiClient.post(
      ApiEndpoints.conversationsStartBySitter,
      queryParameters: {'ownerId': ownerId},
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
      'Unexpected start conversation by sitter response.',
      details: response,
    );
  }
}
