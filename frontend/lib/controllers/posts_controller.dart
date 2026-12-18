import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/utils/feed_merge655.dart';

class PostsController extends GetxController {
  PostsController({PostRepository? postRepository, GetStorage? storage})
    : _postRepository = postRepository ?? Get.find<PostRepository>(),
      _storage = storage ?? Get.find<GetStorage>();

  final PostRepository _postRepository;
  final GetStorage _storage;

  final RxBool isLoading = false.obs;
  final RxList<PostModel> posts = <PostModel>[].obs;
  final RxList<PostModel> postsWithoutMedia = <PostModel>[].obs;

  /// Posts that have reservation request data (startDate, endDate, location, serviceTypes, petId).
  final RxList<PostModel> reservationRequests = <PostModel>[].obs;

  /// ZOE 655 (06/12) — dernière liste du serveur (`/posts/requests`, déjà
  /// filtrée : ni réservée, ni passée, préférences du gardien) et dernière
  /// liste brute (`/posts`). Les deux chargements tournent EN PARALLÈLE et
  /// écrivaient tous deux `reservationRequests` : le dernier arrivé gagnait,
  /// d'où un fil qui changeait d'une ouverture à l'autre (1 ou 2 demandes) et
  /// des demandes réservées par d'autres réapparues chez les gardiens.
  List<PostModel>? _serverFeed655;
  List<PostModel> _rawRequests655 = const <PostModel>[];

  void _publishFeed655() {
    reservationRequests.assignAll(mergeProviderFeed655(
      serverFeed: _serverFeed655,
      rawRequests: _rawRequests655,
      myId: _currentUserId,
    ));
  }
  final RxString errorMessage = ''.obs;

  String? get _currentUserId {
    final userProfile = _storage.read<Map<String, dynamic>>(
      StorageKeys.userProfile,
    );
    return userProfile?['id'] as String?;
  }

  @override
  void onInit() {
    super.onInit();
    // 657 (raccord 2) — PERF657=on : ce premier chargement est mémorisé ;
    // l'accueil qui appelle `refreshPosts()` juste après (même image) le
    // rejoint au lieu de relire les trois listes une seconde fois.
    if (Perf657.on) {
      _track657(_loadAll657());
    } else {
      loadMediaPosts();
      loadPostsWithoutMedia();
      // Session v15-6 — the authenticated endpoint that filters by role.
      // Needed so Sitter/Walker see owner reservation requests in their feed.
      loadReservationRequests();
    }
    // v23.1.349 — Daniel : "après paiement j'ai dû rafraîchir pour voir ma
    // publication 'réservée', c'est pas instantané". Le backend émet
    // booking:paid aux 2 parties → on recharge les posts dès réception (le
    // statut reservedBy apparaît sans action manuelle). Attaché via
    // addOnConnectedHook (pattern v242) pour survivre aux reconnexions.
    _attachSocketListeners();
  }

  // Handler nommé : off ciblé (off('booking:paid') global retirerait AUSSI
  // le listener du BookingsController qui partage cet event).
  void _onBookingPaid(dynamic _) {
    refreshPosts();
    loadReservationRequests();
  }

  void _attachSocketListeners() {
    try {
      if (!Get.isRegistered<SocketService>()) return;
      final s = Get.find<SocketService>();
      void wire() {
        s.socket?.off('booking:paid', _onBookingPaid);
        s.socket?.on('booking:paid', _onBookingPaid);
      }

      wire();
      s.addOnConnectedHook(wire);
    } catch (e) {
      debugPrint('[Posts] socket listeners failed: $e');
    }
  }

  /// Session v15-6 — P0 fix from recap v15 that was pending.
  /// Pulls `/posts/requests` with auth so the backend filters by the
  /// caller's role (walker → dog_walking, sitter → excludes dog_walking and
  /// respects service-location preferences). Owners still get their own
  /// full view via /posts (kept as-is to avoid breaking "Mes publications").
  Future<void> loadReservationRequests() async {
    try {
      final requests = await _postRepository.getRequestPosts();
      _serverFeed655 = requests;
      _publishFeed655();
      debugPrint(
        '[FEED DEBUG] loadReservationRequests → /posts/requests renvoie ${requests.length} posts filtrés par rôle',
      );
    } catch (e) {
      debugPrint('[FEED DEBUG] loadReservationRequests EXCEPTION: $e');
      // Silently fail — sitter/walker feed will just stay on the last
      // cached snapshot rather than flashing an error banner.
    }
  }

  /// 657 — [retry657] : second essai silencieux après un échec réseau
  /// survenu juste après un retour au premier plan (voir le `catch`).
  Future<void> loadMediaPosts({bool retry657 = false}) async {
    isLoading.value = true;
    errorMessage.value = '';

    try {
      final response = await _postRepository.getMediaPosts();
      posts.assignAll(response);
      // --- DEBUG TEMPORAIRE (Étape 1 diagnostic feed) ---
      debugPrint('[FEED DEBUG] loadMediaPosts → ${response.length} posts reçus de /posts/media');
      for (final p in response) {
        debugPrint('  • id=${p.id} body="${p.body}" '
            'serviceTypes=${p.serviceTypes} '
            'isReservationRequest=${p.isReservationRequest}');
      }
      // ---------------------------------------------------
    } catch (e) {
      // 657 — au réveil de l'app, les connexions gardées ouvertes sont
      // mortes : cet appel expirait avec les autres et affichait un bandeau
      // d'erreur alors que le réseau va bien. Panne réseau dans les 10 s qui
      // suivent un retour au premier plan : aucun bandeau, la liste reste à
      // l'écran, UN réessai silencieux ; bandeau seulement s'il échoue aussi.
      if (Perf657.muteAndRetry(e,
          isRetry: retry657,
          retry: () => loadMediaPosts(retry657: true))) {
        AppLog655.warn('LOAD_RETRY', screen: 'mes_demandes', error: e);
        return;
      }
      // 669 — session fermée entre-temps (déconnexion, compte bloqué) : l'écran
      // de connexion arrive, un bandeau rouge « demandes » n'a rien à dire.
      if ((SecureTokenStore.currentToken() ?? '').isEmpty) return;
      AppLog655.error('LOAD_FAILED', screen: 'mes_demandes', error: e);
      errorMessage.value = e.toString();
      debugPrint('[FEED DEBUG] loadMediaPosts EXCEPTION: $e');
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'posts_load_failed'.tr,
      );
      posts.clear();
    } finally {
      isLoading.value = false;
    }
  }

  Future<void> loadPostsWithoutMedia() async {
    try {
      final allPosts = await _postRepository.getAllPosts();
      // --- DEBUG TEMPORAIRE (Étape 1 diagnostic feed) ---
      debugPrint('[FEED DEBUG] loadPostsWithoutMedia → /posts renvoie ${allPosts.length} posts au total');
      for (final p in allPosts) {
        debugPrint('  • id=${p.id} postType="${p.postType}" '
            'serviceTypes=${p.serviceTypes} '
            'startDate=${p.startDate} '
            'petId=${p.petId} '
            'location.city=${p.location?.city} '
            'isReservationRequest=${p.isReservationRequest}');
      }
      // ---------------------------------------------------

      // Filter posts without media (no images, no videos, and not postType "media")
      // v591 — audit du 26/09 : une DEMANDE publiée avec photo n'apparaissait
      // dans aucune des deux listes de « Mes annonces » (ni media, ni « sans
      // média ») : le propriétaire ne la voyait pas. Une demande reste ici,
      // photo ou pas ; seules les vraies publications photo en sont exclues.
      final withoutMedia = allPosts.where((post) {
        final hasImages = post.images.isNotEmpty;
        final hasVideos = post.videos.isNotEmpty;
        final isMediaType = post.postType.toLowerCase() == 'media';
        if (isMediaType) return false;
        if (post.postType.toLowerCase() == 'request' || post.isReservationRequest) return true;
        return !hasImages && !hasVideos;
      }).toList();
      postsWithoutMedia.assignAll(withoutMedia);
      // Reservation requests: any post with request data (dates, location, service, pet)
      final requests = allPosts.where((p) => p.isReservationRequest).toList();
      _rawRequests655 = requests;
      _publishFeed655();

      // --- DEBUG TEMPORAIRE (Étape 1 diagnostic feed) ---
      debugPrint('[FEED DEBUG] ➜ postsWithoutMedia = ${withoutMedia.length}');
      debugPrint('[FEED DEBUG] ➜ reservationRequests = ${requests.length}');
      // Simule le filtre Walker et Sitter pour valider ce qui passerait
      final walkerFeed = requests.where((p) => p.serviceTypes
              .map((t) => t.toLowerCase())
              .contains('dog_walking'))
          .toList();
      const sitterServices = <String>{'pet_sitting', 'house_sitting', 'day_care'};
      final sitterFeed = requests.where((p) {
        final types = p.serviceTypes.map((t) => t.toLowerCase()).toSet();
        return types.any(sitterServices.contains);
      }).toList();
      debugPrint('[FEED DEBUG] ➜ après filtre Walker (dog_walking) : ${walkerFeed.length}');
      debugPrint('[FEED DEBUG] ➜ après filtre Sitter (pet_sitting|day_care|house_sitting) : ${sitterFeed.length}');
      // ---------------------------------------------------
    } catch (e) {
      debugPrint('[FEED DEBUG] loadPostsWithoutMedia EXCEPTION: $e');
      // Silently fail for posts without media, don't show error
      postsWithoutMedia.clear();
      _rawRequests655 = const <PostModel>[];
      _publishFeed655();
    }
  }

  Future<void> refreshPosts() async {
    if (!Perf657.on) {
      await Future.wait([
        loadMediaPosts(),
        loadPostsWithoutMedia(),
        loadReservationRequests(),
      ]);
      return;
    }
    // 657 (raccord 2) — un chargement des trois listes est en vol et rien n'a
    // changé depuis son départ (aucune écriture, aucun événement temps réel,
    // aucune notification) : on attend sa réponse au lieu de relire.
    final flying = _loading657;
    if (flying != null && _loadingEpoch657 == Perf657.epoch) {
      await flying;
      return;
    }
    await _track657(_loadAll657());
  }

  Future<void>? _loading657;
  int _loadingEpoch657 = -1;

  Future<void> _loadAll657() => Future.wait<void>([
        loadMediaPosts(),
        loadPostsWithoutMedia(),
        loadReservationRequests(),
      ]);

  Future<void> _track657(Future<void> f) {
    _loading657 = f;
    _loadingEpoch657 = Perf657.epoch;
    f.whenComplete(() {
      if (identical(_loading657, f)) _loading657 = null;
    });
    return f;
  }

  /// Toggles like status for a post with optimistic update.
  Future<void> toggleLike(String postId) async {
    final userId = _currentUserId;
    if (userId == null) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'posts_like_login_required'.tr,
      );
      return;
    }

    final postIndex = posts.indexWhere((p) => p.id == postId);
    final withoutMediaIndex = postsWithoutMedia.indexWhere((p) => p.id == postId);
    if (postIndex == -1 && withoutMediaIndex == -1) return;

    final post = postIndex != -1
        ? posts[postIndex]
        : postsWithoutMedia[withoutMediaIndex];
    final isCurrentlyLiked = post.isLikedByUser(userId);

    // Optimistic update: immediately update UI
    final newLikesCount = isCurrentlyLiked
        ? (post.likesCount - 1).clamp(0, double.infinity).toInt()
        : post.likesCount + 1;

    final newLikes = isCurrentlyLiked
        ? post.likes.where((like) => like.userId != userId).toList()
        : [
            ...post.likes,
            PostLike(id: '', userId: userId, createdAt: DateTime.now()),
          ];

    final updatedPost = post.copyWith(
      likes: newLikes,
      likesCount: newLikesCount,
    );

    if (postIndex != -1) {
      posts[postIndex] = updatedPost;
    } else {
      postsWithoutMedia[withoutMediaIndex] = updatedPost;
    }

    // Call API in background
    try {
      if (isCurrentlyLiked) {
        await _postRepository.dislikePost(postId);
      } else {
        await _postRepository.likePost(postId);
      }
      // Optionally refresh to get server state
      // await refreshPosts();
    } catch (e) {
      // Revert optimistic update on error
      if (postIndex != -1) {
        posts[postIndex] = post;
      } else {
        postsWithoutMedia[withoutMediaIndex] = post;
      }
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: isCurrentlyLiked
            ? 'posts_unlike_failed'.tr
            : 'posts_like_failed'.tr,
      );
    }
  }

  /// Checks if a post is liked by the current user.
  bool isPostLiked(String postId) {
    final userId = _currentUserId;
    if (userId == null) return false;

    final post =
        posts.firstWhereOrNull((p) => p.id == postId) ??
        postsWithoutMedia.firstWhereOrNull((p) => p.id == postId);
    return post?.isLikedByUser(userId) ?? false;
  }
}
