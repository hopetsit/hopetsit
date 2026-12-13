/// 664 — « pourquoi je n'ai rien vu ? » : ce que CE téléphone autorise vraiment, dit en clair.
///
/// Essai de Daniel du 13/12 : le serveur avait envoyé chaque notification, Firebase les avait toutes acceptées, mais
/// rien en haut de l'écran. Les réglages du téléphone (bannières, sons, canal Android) et le mode de concentration
/// décident de l'affichage ; l'app ne disait rien de tout cela.
library;

import 'dart:io' show Platform;

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:hopetsit/services/push_notification_service.dart';

enum NotifIssue664 { denied, bannersOff, soundOff, lockScreenOff, focusBlocks, channelOff }

/// Réglages iPhone → problèmes. Pure, testée. [timeSensitive] coupé = les étapes urgentes ne passent pas le mode de
/// concentration.
List<NotifIssue664> iosIssues664({
  required AuthorizationStatus status,
  required AppleNotificationSetting alert,
  required AppleNotificationSetting sound,
  required AppleNotificationSetting lockScreen,
  required AppleNotificationSetting timeSensitive,
}) {
  if (status == AuthorizationStatus.denied || status == AuthorizationStatus.notDetermined) {
    return const <NotifIssue664>[NotifIssue664.denied];
  }
  bool off(AppleNotificationSetting s) => s == AppleNotificationSetting.disabled;
  return <NotifIssue664>[
    if (off(alert)) NotifIssue664.bannersOff,
    if (off(sound)) NotifIssue664.soundOff,
    if (off(lockScreen)) NotifIssue664.lockScreenOff,
    if (off(timeSensitive)) NotifIssue664.focusBlocks,
  ];
}

class NotifDiag664 {
  NotifDiag664._();

  @visibleForTesting
  static Future<List<NotifIssue664>?> Function(String sound)? debugRead;

  /// Problèmes trouvés (vide = tout est permis) ; null = illisible (l'écran n'affirme alors rien).
  static Future<List<NotifIssue664>?> read(String sound) async {
    if (debugRead != null) return debugRead!(sound);
    if (kIsWeb) return null;
    try {
      final s = await FirebaseMessaging.instance.getNotificationSettings();
      if (Platform.isIOS) {
        return iosIssues664(
          status: s.authorizationStatus,
          alert: s.alert,
          sound: s.sound,
          lockScreen: s.lockScreen,
          timeSensitive: s.timeSensitive,
        );
      }
      if (s.authorizationStatus != AuthorizationStatus.authorized) return const <NotifIssue664>[NotifIssue664.denied];
      // Android : le canal du son choisi, tel que la personne l'a réglé dans son téléphone.
      final android = FlutterLocalNotificationsPlugin()
          .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
      final wanted = PushNotificationService.channelForSound(sound);
      final channels = await android?.getNotificationChannels();
      for (final c in channels ?? const <AndroidNotificationChannel>[]) {
        if (c.id != wanted.id) continue;
        if (wanted.importance.value >= Importance.high.value && c.importance.value < Importance.defaultImportance.value) {
          return const <NotifIssue664>[NotifIssue664.channelOff];
        }
      }
      return const <NotifIssue664>[];
    } catch (_) {
      return null;
    }
  }
}
