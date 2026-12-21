import 'package:hopetsit/widgets/feed_radius672.dart' show rememberFeedRadius672;
import 'package:hopetsit/utils/service_day650.dart';
import 'dart:io';

import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/apply_distance617.dart' show rememberApplyMaxKm663; // 663
import 'package:hopetsit/utils/conclure1011.dart';

/// Handles post-related API interactions.
class PostRepository {
  PostRepository(this._apiClient);

  final ApiClient _apiClient;

  /// v16.3h — fetch a single post by ID. Used by the notification handler
  /// when a like/comment notification references a post that is not in the
  /// current feed cache (e.g. a walker liked an owner's post; clicking the
  /// notification from another device with a cold cache).
  /// Returns null when the post does not exist or is hidden.
  Future<PostModel?> getPostById(String postId) async {
    try {
      final response =
          await _apiClient.get('/posts/by-id/$postId', requiresAuth: true);
      if (response is Map<String, dynamic>) {
        final raw = response['post'];
        if (raw is Map<String, dynamic>) {
          return PostModel.fromJson(raw);
        }
      }
      return null;
    } on ApiException {
      return null;
    } catch (_) {
      return null;
    }
  }

  /// Fetches media posts from the API.
  /// v23.1 part 138 — Phase 3 audit P3-28 a ajouté requireAuth sur cette
  /// route côté backend (v127) ; le client doit donc envoyer son JWT.
  /// Avant le fix : 401 silencieux → liste vide → 'rien ne charge'.
  Future<List<PostModel>> getMediaPosts() async {
    final response = await _apiClient.get('/posts/media', requiresAuth: true);

    // Handle response with posts array and count
    if (response is Map<String, dynamic>) {
      if (response.containsKey('posts') && response['posts'] is List) {
        return (response['posts'] as List)
            .map((e) => PostModel.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    }

    // Fallback: handle direct list response
    if (response is List) {
      return response
          .map((e) => PostModel.fromJson(e as Map<String, dynamic>))
          .toList();
    }

    throw ApiException(
      'Unexpected get media posts response.',
      details: response,
    );
  }

  /// Fetches all posts from the API (including posts without media).
  /// v23.1 part 138 — Phase 3 audit P3-28 a ajouté requireAuth sur /posts
  /// côté backend (v127) ; on bascule requiresAuth: true.
  Future<List<PostModel>> getAllPosts() async {
    final response = await _apiClient.get('/posts', requiresAuth: true);

    // Handle response with posts array and count
    if (response is Map<String, dynamic>) {
      if (response.containsKey('posts') && response['posts'] is List) {
        return (response['posts'] as List)
            .map((e) => PostModel.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    }

    // Fallback: handle direct list response
    if (response is List) {
      return response
          .map((e) => PostModel.fromJson(e as Map<String, dynamic>))
          .toList();
    }

    throw ApiException('Unexpected get all posts response.', details: response);
  }

  /// Session v15-6 — fetches owner reservation requests filtered by the
  /// caller's role, via `GET /posts/requests`. Requires auth so the backend
  /// can identify the viewer: walkers only get `dog_walking` posts, sitters
  /// only get garde/garderie posts (pet_sitting / house_sitting / day_care).
  /// Owners calling this with their own token get the unfiltered list.
  Future<List<PostModel>> getRequestPosts() async {
    final response =
        await _apiClient.get('/posts/requests', requiresAuth: true);

    if (response is Map<String, dynamic>) {
      // 663 (PAM) — limite de candidature en vigueur (250 km par défaut), donnée par le serveur avec la liste.
      rememberApplyMaxKm663(response['applyMaxKm']);
      rememberFeedRadius672(response['feedRadiusKm']); // 672 — distance choisie (absente → ligne masquée)
      if (response.containsKey('posts') && response['posts'] is List) {
        return (response['posts'] as List)
            .map((e) => PostModel.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    }

    if (response is List) {
      return response
          .map((e) => PostModel.fromJson(e as Map<String, dynamic>))
          .toList();
    }

    throw ApiException(
      'Unexpected get request posts response.',
      details: response,
    );
  }

  /// Adds a comment to a post.
  Future<Map<String, dynamic>> addComment({
    required String postId,
    required String body,
  }) async {
    final response = await _apiClient.post(
      '/posts/$postId/comments',
      body: {'body': body},
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected add comment response.', details: response);
  }

  /// Likes a post.
  Future<Map<String, dynamic>> likePost(String postId) async {
    final response = await _apiClient.post(
      '/posts/$postId/like',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected like post response.', details: response);
  }

  /// Dislikes (unlikes) a post.
  Future<Map<String, dynamic>> dislikePost(String postId) async {
    final response = await _apiClient.post(
      '/posts/$postId/dislike',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected dislike post response.', details: response);
  }

  /// Deletes a post by id.
  Future<Map<String, dynamic>> deletePost(String postId) async {
    final response = await _apiClient.delete(
      '/posts/$postId',
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected delete post response.', details: response);
  }

  /// Updates an existing post. Owner-only (enforced by the backend).
  ///
  /// PUT/PATCH /posts/:id — backend whitelists editable fields: body, startDate,
  /// endDate, serviceTypes, petId/petIds, location, notes, houseSittingVenue,
  /// serviceLocation, showAnimalCharacter. The backend refuses the update when
  /// the post's booking is already paid/confirmed (409 PAID_LOCKED).
  ///
  /// v441 — added petIds (multi-pet), serviceLocation and showAnimalCharacter
  /// so the owner "Modifier" full-edit form persists every field it captures.
  Future<Map<String, dynamic>> updatePost(
    String postId, {
    String? body,
    DateTime? startDate,
    DateTime? endDate,
    // 650f (30/11/2026) — jours du calendrier « AAAA-MM-JJ » au lieu de la
    // garde (null = déduits des dates, voir plus bas) et marqueur « jour
    // seul » (null = non envoyé).
    String? startDay,
    String? endDay,
    bool? dayOnly,
    List<String>? serviceTypes,
    String? petId,
    List<String>? petIds,
    Map<String, dynamic>? location,
    String? notes,
    String? houseSittingVenue,
    String? serviceLocation,
    // v587 (point 8) — point de rendez-vous d'une promenade.
    String? meetingPoint,
    bool? showAnimalCharacter,
    // v575 — audit P1-7 : durée de promenade éditable comme les autres champs.
    int? walkDurationMinutes,
    // v587 — budget : 0 = effacé, null = inchangé.
    double? budget,
    String? budgetCurrency,
    // 1011 — horaires (« HH:MM », '' = effacé, null = inchangé) et « sans
    // voiture » (null = inchangé).
    String? timeFrom,
    String? timeTo,
    bool? ownerNoCar,
    // 639 — « Je fournis la nourriture » (null = inchangé, rien n'est envoyé).
    bool? foodProvided,
    // v600 NEO — espèce(s) + nombre d'une demande sans fiche animal
    // (envoyés tels quels ; le serveur ne les relit pas encore en édition).
    List<String> animalTypes = const <String>[],
    int? animalCount,
    // 620 — mode de dates : `tbd` envoie des dates NULLES (le serveur les
    // interdit en « à prévoir »), `exact` / `approx` les deux dates.
    String? dateMode,
    int? visitsPerDay,
    int? visitDurationMinutes,
  }) async {
    final payload = <String, dynamic>{};
    if (dateMode != null && dateMode.isNotEmpty) {
      payload['dateMode'] = dateMode;
      if (dateMode == 'tbd') {
        payload['startDate'] = null;
        payload['endDate'] = null;
      }
    }
    if (visitsPerDay != null) payload['visitsPerDay'] = visitsPerDay;
    if (visitDurationMinutes != null) {
      payload['visitDurationMinutes'] = visitDurationMinutes;
    }
    if (animalTypes.isNotEmpty) payload['animalTypes'] = animalTypes;
    if (animalCount != null && animalCount > 0) {
      payload['animalCount'] = animalCount;
    }
    payload.addAll(requestExtras1011(
      timeFrom: timeFrom,
      timeTo: timeTo,
      ownerNoCar: ownerNoCar,
      foodProvided: foodProvided,
      forUpdate: true,
    ));
    if (budget != null) {
      payload['budget'] = budget > 0 ? budget : '';
      payload['ownerPriceFixed'] = budget > 0; // 661 — prix fixé par le propriétaire
      if (budget > 0 && (budgetCurrency ?? '').isNotEmpty) {
        payload['budgetCurrency'] = budgetCurrency;
      }
    }
    if (body != null) payload['body'] = body;
    // 650f (30/11/2026) — `toUtc()` : une date LOCALE partait sans « Z » et
    // le serveur (en UTC) la lisait comme une heure UTC (19 h à Dallas
    // enregistrée 13 h). Une date déjà en UTC est envoyée telle quelle.
    if (startDate != null) payload['startDate'] = startDate.toUtc().toIso8601String();
    if (endDate != null) payload['endDate'] = endDate.toUtc().toIso8601String();
    // 650f — jours du calendrier choisis sur place (voir
    // OwnerRepository.createPost) ; sans eux le serveur vide les anciens.
    final sDay = ServiceDay650.clean(startDay).isNotEmpty
        ? ServiceDay650.clean(startDay)
        : (startDate == null ? '' : ServiceDay650.dayOfPicked(startDate));
    final eDay = ServiceDay650.clean(endDay).isNotEmpty
        ? ServiceDay650.clean(endDay)
        : (endDate == null ? '' : ServiceDay650.dayOfPicked(endDate));
    if (sDay.isNotEmpty) payload['startDay'] = sDay;
    if (eDay.isNotEmpty) payload['endDay'] = eDay;
    if (dayOnly != null && (startDate != null || endDate != null)) {
      payload['dayOnly'] = dayOnly;
    }
    if (serviceTypes != null) payload['serviceTypes'] = serviceTypes;
    if (petIds != null) payload['petIds'] = petIds;
    if (petId != null) payload['petId'] = petId;
    if (location != null) payload['location'] = location;
    if (notes != null) payload['notes'] = notes;
    if (houseSittingVenue != null) {
      payload['houseSittingVenue'] = houseSittingVenue;
    }
    if (serviceLocation != null) payload['serviceLocation'] = serviceLocation;
    if (meetingPoint != null) payload['meetingPoint'] = meetingPoint;
    if (showAnimalCharacter != null) {
      payload['showAnimalCharacter'] = showAnimalCharacter;
    }
    if (walkDurationMinutes != null) {
      payload['walkDurationMinutes'] = walkDurationMinutes;
    }

    final response = await _apiClient.patch(
      '/posts/$postId',
      body: payload,
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }
    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected update post response.', details: response);
  }

  /// v449 — Daniel : « modifier l'annonce MÊME les photos ». Ajoute des photos
  /// à une annonce existante (POST /posts/:id/media, multipart champ "image").
  /// Les photos sont AJOUTÉES aux existantes (pas de remplacement).
  Future<Map<String, dynamic>> addPostMedia(
    String postId,
    List<File> imageFiles,
  ) async {
    if (imageFiles.isEmpty) return <String, dynamic>{};
    final response = await _apiClient.postMultipart(
      '/posts/$postId/media',
      files: imageFiles,
      fileFieldName: 'image',
      fields: const <String, String>{},
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) return response;
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected add post media response.', details: response);
  }
}
