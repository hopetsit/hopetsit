// 669 (19/12/2026, Daniel : « on peut envoyer un message pop-up qui s'affiche
// dans l'app ») — messages écrits dans l'admin pour Android ou pour Apple,
// déjà traduits : le serveur renvoie le texte dans la langue de l'app.
//
// Une fois par téléphone (même mémoire que les annonces de la PawMap, pour ne
// jamais voir deux fois le même), seulement quand la personne est au repos sur
// le menu principal : jamais par-dessus un paiement, un chat ou une fenêtre.
import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/app_update_service.dart';
import 'package:hopetsit/views/map/widgets/pawmap_announcement.dart';

class AppPopup669 with WidgetsBindingObserver {
  AppPopup669._();
  static final AppPopup669 _it = AppPopup669._();
  static bool _started = false;
  static DateTime? _last;

  /// Relu au retour dans l'app et au changement d'onglet, au plus une fois par minute (670 ; avant : 15 minutes, un
  /// message envoyé pendant que l'app était ouverte n'arrivait pas).
  static const Duration every = Duration(minutes: 1);

  static void start() {
    if (!_started) {
      _started = true;
      WidgetsBinding.instance.addObserver(_it);
    }
    unawaited(check());
  }

  /// 670 — changement d'onglet. Sans effet avant [start] : « Nouvelle version » passe toujours en premier.
  static void onTab() {
    if (_started) unawaited(check());
  }

  @visibleForTesting
  static void debugReset() => _last = null;

  static Future<void> check({DateTime? now}) async {
    final DateTime t = now ?? DateTime.now();
    if (_last != null && t.difference(_last!) < every) return;
    _last = t;
    final BuildContext? ctx = Get.context;
    if (ctx == null || !ctx.mounted) return;
    await maybeShowPawMapAnnouncement(ctx, scope: 'app', waitCalm: AppUpdateService.waitForCalm669, canShow: AppUpdateService.isCalm669);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(check());
  }
}
