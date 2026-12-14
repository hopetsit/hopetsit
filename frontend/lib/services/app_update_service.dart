import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:in_app_update/in_app_update.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/services/perf657.dart';

/// v561 — Daniel : « que l'app se mette à jour seule sur iOS et Android ».
///
/// Lit `GET /app-version` (latest / minimum par plateforme, réglés dans
/// l'admin) et compare au build installé :
///   - Android : API Google Play « In-App Updates » — sous le minimum →
///     mise à jour IMMÉDIATE (écran plein, l'app redémarre à jour) ; sinon
///     si une version plus récente existe → mise à jour SOUPLE (téléchargée
///     en arrière-plan, installée au prochain redémarrage) ;
///   - iOS : Apple n'autorise pas l'installation depuis l'app → sous le
///     minimum, écran bloquant avec bouton App Store ; sinon feuille
///     « Nouvelle version disponible » (une fois par version, refusable).
/// Appelé une fois par lancement, après le montage du menu principal.
/// 664 — faut-il reproposer la mise à jour ? [dismissed] = heure du dernier « Plus tard » (millisecondes).
/// `true` (écrit par les versions ≤ 663, sans heure) compte comme « jamais daté » : on repropose une fois. Pure.
bool updateReminderDue664(Object? dismissed, DateTime now, {Duration every = const Duration(days: 3)}) {
  if (dismissed is! int) return true;
  return now.millisecondsSinceEpoch - dismissed >= every.inMilliseconds;
}

class AppUpdateService {
  AppUpdateService._();
  static bool _checked = false;

  static Future<void> checkOnce() async {
    if (_checked || kIsWeb) return;
    _checked = true;
    try {
      if (!Get.isRegistered<ApiClient>()) return;
      final info = await PackageInfo.fromPlatform();
      final installed = int.tryParse(info.buildNumber) ?? 0;
      if (installed <= 0) return;
      final res = await Get.find<ApiClient>().get('/app-version');
      if (res is! Map) return;
      final plat = Platform.isIOS ? res['ios'] : res['android'];
      if (plat is! Map) return;
      final latest = _int(plat['latest']);
      final minimum = _int(plat['minimum']);
      final url = (plat['url'] ?? '').toString();
      final message = (plat['message'] ?? '').toString();
      final forced = minimum > 0 && installed < minimum;
      final available = latest > 0 && installed < latest;
      if (!forced && !available) return;
      AppLogger.logInfo(
        'AppUpdate: installed=$installed latest=$latest minimum=$minimum forced=$forced',
      );
      if (Platform.isAndroid) {
        await _android(
          forced: forced,
          latest: latest,
          url: url,
          message: message,
        );
      } else {
        await _ios(forced: forced, latest: latest, url: url, message: message);
      }
    } catch (e) {
      AppLogger.logError('AppUpdateService.checkOnce failed', error: e);
    }
  }

  static _InstallOnPause656? _installer;

  /// Android : applique la mise à jour téléchargée au premier passage de
  /// l'app en arrière-plan (jamais pendant que l'utilisateur s'en sert).
  static void _installWhenBackgrounded() {
    if (_installer != null) return;
    final obs = _InstallOnPause656();
    _installer = obs;
    WidgetsBinding.instance.addObserver(obs);
  }

  static int _int(dynamic v) => int.tryParse((v ?? '').toString()) ?? 0;

  static Future<void> _android({
    required bool forced,
    required int latest,
    required String url,
    required String message,
  }) async {
    try {
      final info = await InAppUpdate.checkForUpdate();
      // 657 — la décision est une fonction pure (testée sans appareil).
      final step = androidUpdateStep657(
        perfOn: Perf657.on,
        forced: forced,
        available:
            info.updateAvailability == UpdateAvailability.updateAvailable,
        inProgress: info.updateAvailability ==
            UpdateAvailability.developerTriggeredUpdateInProgress,
        downloaded: info.installStatus == InstallStatus.downloaded,
        immediateAllowed: info.immediateUpdateAllowed,
        flexibleAllowed: info.flexibleUpdateAllowed,
      );
      switch (step) {
        case AndroidUpdateStep657.immediate:
          await InAppUpdate.performImmediateUpdate();
          return;
        case AndroidUpdateStep657.installWhenBackgrounded:
          // 656 — une mise à jour déjà téléchargée (lancement précédent) :
          // elle s'installera quand l'app passera en arrière-plan.
          _installWhenBackgrounded();
          return;
        case AndroidUpdateStep657.startFlexible:
          final r = await InAppUpdate.startFlexibleUpdate();
          if (r == AppUpdateResult.success) {
            // 656 — avant : `completeFlexibleUpdate()` ici même, donc l'app
            // REDÉMARRAIT dès la fin du téléchargement, au milieu de ce que
            // faisait l'utilisateur (un message, un paiement). On attend
            // qu'il quitte l'app : Google Play installe alors sans rien
            // interrompre, et l'app est à jour à la prochaine ouverture.
            _installWhenBackgrounded();
          }
          return;
        case AndroidUpdateStep657.storeSheet:
          break;
      }
    } catch (e) {
      // Play absent (APK hors store, émulateur) → repli sur la feuille store.
      AppLogger.logWarning('InAppUpdate indisponible : $e');
    }
    await _showSheet(
      forced: forced,
      latest: latest,
      url: url,
      message: message,
    );
  }

  static Future<void> _ios({
    required bool forced,
    required int latest,
    required String url,
    required String message,
  }) => _showSheet(forced: forced, latest: latest, url: url, message: message);

  static Future<void> _showSheet({
    required bool forced,
    required int latest,
    required String url,
    required String message,
  }) async {
    final box = GetStorage();
    final dismissKey = 'app_update_dismissed_$latest';
    if (!forced) {
      try {
        // 664 (Daniel, 13/12 : « un message dans l'app de mettre à jour l'app ») — « Plus tard » = dans 3 jours,
        // plus jamais « plus du tout » pour cette version.
        if (!updateReminderDue664(box.read(dismissKey), DateTime.now())) return;
      } catch (_) {
        /* noop */
      }
    }
    // 656 — jamais par-dessus une action en cours (écran ouvert, dialogue,
    // feuille, bandeau) : on attend le retour au calme sur le menu principal.
    if (!forced && !await _waitForCalm()) return;
    if (Get.context == null) return;
    final storeUrl = url.isNotEmpty
        ? url
        : (Platform.isIOS
              ? 'https://apps.apple.com/app/id6763645719'
              : 'https://play.google.com/store/apps/details?id=com.cardellihermanos.hopetsit');
    try {
      await _sheet(
        forced: forced,
        storeUrl: storeUrl,
        message: message,
        box: box,
        dismissKey: dismissKey,
      );
    } finally {
      // 656 — fermée en glissant vers le bas ou en touchant à côté = même
      // choix que « Plus tard » : on ne la repropose pas à chaque démarrage.
      if (!forced) {
        try {
          box.write(dismissKey, DateTime.now().millisecondsSinceEpoch);
        } catch (_) {
          /* noop */
        }
      }
    }
  }

  /// 656 — vrai quand l'utilisateur est au repos sur le menu principal :
  /// aucun écran empilé, ni dialogue, ni feuille, ni bandeau. Réessaie
  /// toutes les 4 s pendant 10 min, puis renonce pour ce lancement.
  static Future<bool> _waitForCalm() async {
    for (var i = 0; i < 150; i++) {
      if (_isCalm()) return true;
      await Future<void>.delayed(const Duration(seconds: 4));
    }
    return false;
  }

  static bool _isCalm({bool anyLifecycle = false}) {
    try {
      final nav = Get.key.currentState;
      if (nav == null || nav.canPop()) return false;
      if (Get.isDialogOpen == true || Get.isBottomSheetOpen == true) {
        return false;
      }
      if (Get.isSnackbarOpen) return false;
      if (anyLifecycle) return true;
      final life = WidgetsBinding.instance.lifecycleState;
      return life == null || life == AppLifecycleState.resumed;
    } catch (_) {
      return false;
    }
  }

  static Future<void> _sheet({
    required bool forced,
    required String storeUrl,
    required String message,
    required GetStorage box,
    required String dismissKey,
  }) async {
    final ctx = Get.context;
    if (ctx == null) return;
    await showModalBottomSheet<void>(
      context: ctx,
      isDismissible: !forced,
      enableDrag: !forced,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) => PopScope(
        canPop: !forced,
        child: Container(
          // v569 — le bouton de mise à jour passait sous la barre système.
          margin: EdgeInsets.fromLTRB(
            12,
            12,
            12,
            12 + appBottomInset(sheetCtx),
          ),
          padding: const EdgeInsets.fromLTRB(22, 22, 22, 18),
          decoration: BoxDecoration(
            color: AppColors.card(sheetCtx),
            borderRadius: BorderRadius.circular(24),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // 656 — la tuile s'étirait sur toute la largeur (Column stretch).
              Align(
                alignment: Alignment.centerLeft,
                child: Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    color: const Color(0x1AE53715),
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: const Icon(
                    Icons.system_update_rounded,
                    color: Color(0xFFE53715),
                    size: 30,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Text(
                (forced ? 'update_required_title' : 'update_available_title')
                    .tr,
                style: const TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                message.isNotEmpty
                    ? message
                    : (forced
                              ? 'update_required_body'
                              : 'update_available_body')
                          .tr,
                style: TextStyle(
                  fontSize: 14,
                  height: 1.4,
                  color: AppColors.textSecondary(sheetCtx),
                ),
              ),
              const SizedBox(height: 18),
              SizedBox(
                height: 50,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFE53715),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  onPressed: () async {
                    final u = Uri.parse(storeUrl);
                    try {
                      await launchUrl(u, mode: LaunchMode.externalApplication);
                    } catch (_) {
                      /* noop */
                    }
                  },
                  icon: Icon(Platform.isIOS ? Icons.apple : Icons.shop_rounded),
                  label: Text(
                    'update_btn_store'.tr,
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                ),
              ),
              if (!forced) ...[
                const SizedBox(height: 6),
                TextButton(
                  onPressed: () {
                    try {
                      box.write(dismissKey, DateTime.now().millisecondsSinceEpoch);
                    } catch (_) {
                      /* noop */
                    }
                    Navigator.of(sheetCtx).pop();
                  },
                  child: Text('update_btn_later'.tr),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _InstallOnPause656 with WidgetsBindingObserver {
  late final InstallOnPause657 _logic = InstallOnPause657(
    perfOn: Perf657.on,
    complete: InAppUpdate.completeFlexibleUpdate,
    isCalm: () => AppUpdateService._isCalm(anyLifecycle: true),
    onGiveUp: () => WidgetsBinding.instance.removeObserver(this),
  );

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) =>
      _logic.onState(state);
}

/// 657 — que faire d'une mise à jour Android, d'après l'état rendu par
/// Google Play. Pure.
enum AndroidUpdateStep657 {
  /// Mise à jour immédiate (écran plein de Google Play).
  immediate,

  /// Déjà téléchargée : à installer quand l'app passe en arrière-plan.
  installWhenBackgrounded,

  /// Lancer le téléchargement en arrière-plan.
  startFlexible,

  /// Rien de possible par Google Play : feuille « Nouvelle version ».
  storeSheet,
}

/// [perfOn] faux = la décision de la 656, à l'identique.
///
/// Relecture 657 du correctif 656, deux trous comblés :
///   · une mise à jour téléchargée au lancement précédent n'était reconnue
///     que si Google Play annonçait encore « mise à jour disponible » ;
///     l'exemple de Google ne regarde que « téléchargée » → on fait pareil
///     (sinon : feuille du store affichée alors que tout est déjà là) ;
///   · une mise à jour immédiate interrompue (app quittée pendant l'écran de
///     Google Play) doit être reprise, pas remplacée par la feuille du store.
AndroidUpdateStep657 androidUpdateStep657({
  required bool perfOn,
  required bool forced,
  required bool available,
  required bool inProgress,
  required bool downloaded,
  required bool immediateAllowed,
  required bool flexibleAllowed,
}) {
  if (available) {
    if (forced && immediateAllowed) return AndroidUpdateStep657.immediate;
    if (downloaded) return AndroidUpdateStep657.installWhenBackgrounded;
    if (flexibleAllowed) return AndroidUpdateStep657.startFlexible;
    return AndroidUpdateStep657.storeSheet;
  }
  if (!perfOn) return AndroidUpdateStep657.storeSheet;
  if (inProgress && immediateAllowed) return AndroidUpdateStep657.immediate;
  if (downloaded) return AndroidUpdateStep657.installWhenBackgrounded;
  return AndroidUpdateStep657.storeSheet;
}

/// 657 — l'installation « au passage en arrière-plan », en logique testable
/// (horloge, minuterie et appel à Google Play remplaçables).
///
/// La 656 installait dès le premier `paused`. Or Android met aussi l'app en
/// `paused` quand elle ouvre une AUTRE fenêtre par-dessus : sélecteur de
/// photos, appareil photo (pièce d'identité), application de la banque
/// pendant un paiement, feuille de connexion Google. Installer à ce
/// moment-là tue l'app : au retour, la photo ou le paiement en cours est
/// perdu. Règle 657 (plus prudente, jamais plus hâtive que la 656) :
///   · seulement si l'utilisateur était AU REPOS sur le menu principal au
///     moment de quitter (aucun écran empilé, ni dialogue, ni feuille) ;
///   · seulement après [settle] passés en arrière-plan sans revenir ;
///   · si la minuterie sonne en retard (Android avait gelé l'app : elle
///     sonnerait au RETOUR de l'utilisateur), on n'installe pas : prochaine
///     sortie ;
///   · un échec de Google Play réarme l'attente ([maxAttempts] essais), au
///     lieu d'abandonner jusqu'au prochain lancement.
/// Une mise à jour jamais installée ici n'est pas perdue : elle reste
/// téléchargée, et le lancement suivant réarme cette attente.
class InstallOnPause657 {
  InstallOnPause657({
    required this.perfOn,
    required this.complete,
    required this.isCalm,
    this.onGiveUp,
    DateTime Function()? clock,
    Timer Function(Duration, void Function())? schedule,
  })  : _clock = clock ?? DateTime.now,
        _schedule = schedule ?? Timer.new;

  final bool perfOn;
  final Future<void> Function() complete;
  final bool Function() isCalm;
  final void Function()? onGiveUp;
  final DateTime Function() _clock;
  final Timer Function(Duration, void Function()) _schedule;

  static const Duration settle = Duration(seconds: 10);
  static const Duration slack = Duration(seconds: 5);
  static const int maxAttempts = 3;

  bool done = false;
  int attempts = 0;
  Timer? _timer;
  DateTime? _pausedAt;

  void onState(AppLifecycleState state) {
    if (done) return;
    if (state == AppLifecycleState.resumed) {
      _timer?.cancel();
      _timer = null;
      _pausedAt = null;
      return;
    }
    if (state != AppLifecycleState.paused) return;
    if (!perfOn) {
      _install(); // 656 : tout de suite, une seule fois
      return;
    }
    if (_timer != null) return;
    bool calm;
    try {
      calm = isCalm();
    } catch (_) {
      calm = false;
    }
    if (!calm) return; // une autre fenêtre s'ouvre par-dessus un écran : pas maintenant
    final at = _clock();
    _pausedAt = at;
    _timer = _schedule(settle, () {
      _timer = null;
      if (done || _pausedAt != at) return;
      // Sonnerie en retard = l'app était gelée et l'utilisateur revient.
      if (_clock().difference(at) > settle + slack) return;
      _install();
    });
  }

  void _install() {
    attempts++;
    done = true;
    Future<void> run;
    try {
      run = complete();
    } catch (e) {
      run = Future<void>.error(e);
    }
    run.then((_) {
      onGiveUp?.call();
    }, onError: (Object e) {
      AppLogger.logWarning('completeFlexibleUpdate : $e');
      if (perfOn && attempts < maxAttempts) {
        done = false; // réarmé pour la prochaine sortie
        _pausedAt = null;
      } else {
        onGiveUp?.call();
      }
    });
  }
}
