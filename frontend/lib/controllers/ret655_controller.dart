// 655 (PAM, lot 4) — « Tes profils » : préférés détaillés + vus récemment.
//
// Un seul contrôleur (permanent) pour l'accueil, la feuille des candidats et
// les profils. Tout est best-effort : une erreur réseau laisse les listes
// telles quelles, sans message (le bloc « Tes profils » est facultatif). Le
// cœur, lui, dit « Pas enregistré. Réessaie. » quand l'appel échoue.
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/favorites_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Chemin de mesure du lot (rangé à côté de `/app/candidats`).
const String kRetPath655 = '/app/profils';

class Ret655Controller extends GetxController {
  Ret655Controller({ApiClient? api, FavoritesController? favorites})
      : _apiOverride = api,
        _favOverride = favorites;

  final ApiClient? _apiOverride;
  final FavoritesController? _favOverride;

  /// Le contrôleur partagé (créé au premier appel).
  static Ret655Controller get to => Get.isRegistered<Ret655Controller>()
      ? Get.find<Ret655Controller>()
      : Get.put(Ret655Controller(), permanent: true);

  ApiClient get _api =>
      _apiOverride ??
      (Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient());

  FavoritesController get favs =>
      _favOverride ??
      (Get.isRegistered<FavoritesController>()
          ? Get.find<FavoritesController>()
          : Get.put(FavoritesController(), permanent: true));

  final RxList<RetProfile655> favorites = <RetProfile655>[].obs;
  final RxList<RetProfile655> viewed = <RetProfile655>[].obs;
  final RxBool loaded = false.obs;

  /// Dernier « vu » envoyé par prestataire (évite d'envoyer 10 fois le même
  /// profil en dépliant / repliant une ligne).
  final Map<String, DateTime> _lastSent = <String, DateTime>{};
  bool _loading = false;
  bool _again = false;

  /// 656 (ZOE) — le cœur des cartes de l'ACCUEIL (onglets Pet-sitters /
  /// Promeneurs) passe par `FavoritesController.toggle` directement : « Mes
  /// préférés » n'apparaissait alors qu'au redémarrage de l'app. On relit les
  /// listes dès qu'un cœur, d'où qu'il vienne, a fini de s'enregistrer.
  Worker? _favWorker;

  @override
  void onInit() {
    super.onInit();
    try {
      _favWorker = ever<Set<String>>(favs.pending, (Set<String> p) {
        if (p.isEmpty) _scheduleRefresh();
      });
    } catch (_) {/* contrôleur des cœurs absent : rien à écouter */}
  }

  @override
  void onClose() {
    _favWorker?.dispose();
    super.onClose();
  }

  static bool _isOwner() {
    try {
      final r = (Get.find<AuthController>().userRole.value ?? '').toLowerCase();
      return r.isEmpty || r == 'owner';
    } catch (_) {
      return true;
    }
  }

  /// Recharge les deux listes (préférés détaillés + vus récemment).
  Future<void> refreshAll() async {
    if (!Ret655Flags.on) return;
    if (_loading) {
      _again = true; // un changement pendant le chargement : on relira
      return;
    }
    _loading = true;
    try {
      final results = await Future.wait<dynamic>(<Future<dynamic>>[
        _api
            .get('${ApiEndpoints.myFavorites}?detail=1', requiresAuth: true)
            .catchError((Object e) {
          AppLog655.warn('LOAD_FAILED', screen: 'tes_profils', error: e,
              route: ApiEndpoints.myFavorites);
          return null;
        }),
        _api
            .get('/users/me/viewed-providers', requiresAuth: true)
            .catchError((Object e) {
          AppLog655.warn('LOAD_FAILED', screen: 'tes_profils', error: e,
              route: '/users/me/viewed-providers');
          return null;
        }),
      ]);
      if (results[0] != null) {
        favorites.assignAll(sortFavorites655(parseRetList655(results[0], 'favorites')));
      }
      if (results[1] != null) {
        viewed.assignAll(parseRetList655(results[1], 'viewed'));
      }
      loaded.value = true;
    } catch (e) {
      AppLogger.logError('Ret655Controller.refreshAll failed', error: e);
      AppLog655.error('LOAD_FAILED', screen: 'tes_profils', error: e);
    } finally {
      _loading = false;
    }
    if (_again) {
      _again = false;
      await refreshAll();
    }
  }

  /// Relit les listes après un changement (sans minuterie : rien ne reste
  /// en attente quand l'écran se ferme).
  void _scheduleRefresh() => unawaited(refreshAll());

  /// « Vu » : le propriétaire ouvre un profil ou déplie une fiche. Jamais
  /// bloquant ; une fois par minute au plus pour un même prestataire.
  void markViewed({
    required String providerId,
    required String providerRole,
    String? applicationId,
  }) {
    if (!Ret655Flags.on || !_isOwner()) return;
    final id = providerId.trim();
    final role = providerRole.trim().toLowerCase() == 'walker' ? 'walker' : 'sitter';
    if (id.isEmpty) return;
    final now = DateTime.now();
    final last = _lastSent[id];
    if (last != null && now.difference(last) < const Duration(minutes: 1)) return;
    _lastSent[id] = now;
    unawaited(() async {
      try {
        await _api.post(
          '/users/me/viewed-providers',
          body: <String, String>{
            'providerRole': role,
            'providerId': id,
            if ((applicationId ?? '').trim().isNotEmpty)
              'applicationId': applicationId!.trim(),
          },
          requiresAuth: true,
        );
        _scheduleRefresh();
      } catch (e) {
        _lastSent.remove(id);
        AppLogger.logError('Ret655Controller.markViewed failed', error: e);
      }
    }());
  }

  bool isFavorite(String providerId) => favs.isFavorite(providerId.trim());

  /// Cœur « Garder » : ajoute ou retire. Renvoie `false` quand le serveur n'a
  /// pas enregistré (le cœur est déjà revenu à son état d'avant).
  Future<bool> toggleFavorite(String providerId, String providerRole) async {
    final id = providerId.trim();
    if (id.isEmpty) return false;
    if (favs.pending.contains(id)) return true; // appui en cours : on ignore
    final bool was = favs.isFavorite(id);
    await favs.toggle(id, providerRole.trim().toLowerCase() == 'walker' ? 'walker' : 'sitter');
    final bool now = favs.isFavorite(id);
    if (now == was) return false;
    track654(now ? kEvFavAdd655 : kEvFavRemove655, path: kRetPath655);
    if (!now) favorites.removeWhere((p) => p.id == id);
    _scheduleRefresh();
    return true;
  }

  @visibleForTesting
  void debugReset() {
    _lastSent.clear();
    favorites.clear();
    viewed.clear();
    loaded.value = false;
    _again = false;
  }

}
