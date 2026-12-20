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

  /// 671 (ZOE) — après un paiement, « Vus récemment » et « Mes préférés » ne proposent plus un autre candidat de la même demande.
  static void afterPayment671() {
    if (!Ret655Flags.on || !_isOwner() || !Get.isRegistered<Ret655Controller>()) return;
    unawaited(Get.find<Ret655Controller>().refreshAll());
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

  // ───────── 661 — « Vus récemment » : retirer, tout effacer, annuler ─────────
  // Retiré tout de suite de l'écran, puis DELETE au serveur. Échec (réseau,
  // serveur d'avant 661) → la liste revient comme avant et on renvoie `null`.
  // Ne touche jamais « Mes préférés », candidatures ni conversations.

  static const String _viewedPath = '/users/me/viewed-providers';

  /// Retire un profil. Renvoie les entrées retirées (pour « Annuler ») ou
  /// `null` si le serveur n'a pas pris.
  Future<List<Map<String, dynamic>>?> removeViewed661(RetProfile655 p) async {
    final id = p.id.trim();
    if (id.isEmpty) return null;
    final before = List<RetProfile655>.of(viewed);
    viewed.removeWhere((x) => x.id == id);
    _lastSent.remove(id); // consulté à nouveau → il revient tout de suite
    try {
      final res = await _api.delete(
        '$_viewedPath/$id',
        queryParameters: <String, dynamic>{'providerRole': p.isWalker ? 'walker' : 'sitter'},
        requiresAuth: true,
      );
      return removedViewedEntries661(res);
    } catch (e) {
      viewed.assignAll(reinsertViewed661(viewed, before));
      AppLog655.warn('VIEWED_REMOVE_FAILED', screen: 'tes_profils', error: e, route: _viewedPath);
      return null;
    }
  }

  /// « Tout effacer ». Renvoie les entrées retirées ou `null` en cas d'échec.
  Future<List<Map<String, dynamic>>?> clearViewed661() async {
    final before = List<RetProfile655>.of(viewed);
    viewed.clear();
    _lastSent.clear();
    try {
      final res = await _api.delete(
        _viewedPath,
        queryParameters: const <String, dynamic>{'all': '1'},
        requiresAuth: true,
      );
      return removedViewedEntries661(res);
    } catch (e) {
      viewed.assignAll(reinsertViewed661(viewed, before));
      AppLog655.warn('VIEWED_CLEAR_FAILED', screen: 'tes_profils', error: e, route: _viewedPath);
      return null;
    }
  }

  /// « Annuler » : remet [snapshot] à l'écran tout de suite, puis demande au
  /// serveur de restaurer [entries] à leur place. Relit la liste ensuite.
  Future<void> undoViewed661(
      List<RetProfile655> snapshot, List<Map<String, dynamic>> entries) async {
    viewed.assignAll(reinsertViewed661(viewed, snapshot));
    if (entries.isEmpty) return;
    try {
      await _api.post(
        '$_viewedPath/restore',
        body: <String, dynamic>{'entries': entries},
        requiresAuth: true,
      );
    } catch (e) {
      AppLog655.warn('VIEWED_RESTORE_FAILED', screen: 'tes_profils', error: e, route: _viewedPath);
    }
    _scheduleRefresh();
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
