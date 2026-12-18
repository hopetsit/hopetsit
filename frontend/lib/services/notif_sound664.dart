/// 664 (BOB, essai de Daniel du 13/12/2026 : « le choix de bruits d'animaux ne fonctionne pas »).
///
/// CAUSE (lue dans audioplayers_darwin 6.4.0, `AudioplayersDarwinPlugin.swift`) : sur iPhone la session
/// audio est commune à toute l'app, et le dernier `setAudioContext` gagne. La PawMap pose la catégorie
/// « ambient » (respecte le bouton silencieux) pour ses alertes ; l'aperçu des sons, lui, ne posait RIEN :
/// après un son de la PawMap, « Écouter » était muet sur un iPhone en silencieux, sans aucun message.
/// Et app ouverte, le son d'un vrai événement dépendait de la bannière du système, coupée par un mode de
/// concentration.
///
/// Ici, deux lectures bien séparées, chacune avec SON réglage posé à chaque fois :
///   · [preview] — la personne vient d'appuyer sur « Écouter » : on entend toujours le son (volume des médias) ;
///   · [playForEvent] — un vrai événement, app ouverte : respecte le mode silencieux / vibreur du téléphone.
library;

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';

/// Les fichiers de l'app (`assets/sounds/`, un .m4a par choix). Pure, testée.
/// null = rien à jouer (vibreur, silencieux).
String? soundAsset664(String? choice) {
  switch ((choice ?? '').trim().toLowerCase()) {
    case 'frog':
    case 'bark':
    case 'meow':
    case 'tweet':
      return 'sounds/${choice!.trim().toLowerCase()}.m4a';
    case 'vibrate':
    case 'silent':
      return null;
    default:
      return 'sounds/chime.m4a'; // « Son par défaut » et valeur inconnue : le même bip que le serveur
  }
}

/// « Écouter » : la personne l'a demandé, on l'entend même en mode silencieux.
final AudioContext kPreviewAudio664 = AudioContext(
  iOS: AudioContextIOS(
    category: AVAudioSessionCategory.playback,
    options: const <AVAudioSessionOptions>{AVAudioSessionOptions.mixWithOthers},
  ),
  android: const AudioContextAndroid(
    isSpeakerphoneOn: false,
    stayAwake: false,
    contentType: AndroidContentType.sonification,
    usageType: AndroidUsageType.media,
    audioFocus: AndroidAudioFocus.gainTransientMayDuck,
  ),
);

/// Vrai événement, app ouverte : volume et mode des NOTIFICATIONS du téléphone.
final AudioContext kEventAudio664 = AudioContext(
  iOS: AudioContextIOS(
    category: AVAudioSessionCategory.ambient, // mélange déjà avec les autres sons : aucune option permise ici
    options: const <AVAudioSessionOptions>{},
  ),
  android: const AudioContextAndroid(
    isSpeakerphoneOn: false,
    stayAwake: false,
    contentType: AndroidContentType.sonification,
    usageType: AndroidUsageType.notification,
    audioFocus: AndroidAudioFocus.none,
  ),
);

class NotifSound664 {
  NotifSound664._();

  static AudioPlayer? _player;

  /// Tests : remplace la vraie lecture. Reçoit le fichier et le contexte utilisés.
  @visibleForTesting
  static Future<void> Function(String asset, AudioContext context)? debugPlay;
  @visibleForTesting
  static void Function()? debugVibrate;

  static Future<void> _play(String asset, AudioContext context) async {
    final d = debugPlay;
    if (d != null) return d(asset, context);
    final p = _player ??= AudioPlayer();
    await p.stop();
    await p.setAudioContext(context); // à CHAQUE lecture : un autre écran a pu changer la session
    await p.play(AssetSource(asset));
  }

  static void _vibrate() {
    final d = debugVibrate;
    if (d != null) return d();
    HapticFeedback.vibrate();
  }

  /// « Écouter ». Faux si le fichier n'a pas pu être lu (l'écran le dit, au lieu de se taire).
  static Future<bool> preview(String choice) async {
    if (choice == 'silent') return true;
    final asset = soundAsset664(choice);
    try {
      if (asset == null) {
        _vibrate();
      } else {
        await _play(asset, kPreviewAudio664);
      }
      return true;
    } catch (e) {
      debugPrint('sound preview failed: $e');
      return false;
    }
  }

  /// App ouverte : le son choisi, UNE fois, plus la vibration (sauf « Silencieux »).
  static Future<void> playForEvent(String? choice) async {
    final c = (choice == null || choice.trim().isEmpty) ? current() : choice.trim().toLowerCase();
    if (c == 'silent') return;
    try {
      _vibrate();
      final asset = soundAsset664(c);
      if (asset != null) await _play(asset, kEventAudio664);
    } catch (e) {
      debugPrint('event sound failed: $e');
    }
  }

  static Future<void> stop() async {
    try {
      await _player?.stop();
    } catch (_) {/* rien en lecture */}
  }

  // ── Choix connu de cet appareil ──────────────────────────────────────────

  /// Le choix est rangé PAR COMPTE : après un changement de compte, jamais le son de l'autre personne.
  static String accountKey() {
    try {
      final p = GetStorage().read(StorageKeys.userProfile);
      if (p is Map) return (p['email'] ?? p['id'] ?? p['_id'] ?? '').toString().trim().toLowerCase();
    } catch (_) {/* stockage indisponible */}
    return '';
  }

  /// Son choisi (copie locale de la valeur du serveur) ; « default » (son HoPetSit) = défaut du serveur depuis le 18/12.
  static String current() {
    try {
      final raw = GetStorage().read(StorageKeys.notificationPrefsCache);
      if (raw is Map && (raw['account'] ?? '') == accountKey()) {
        final s = (raw['sound'] ?? '').toString();
        if (s.isNotEmpty) return s;
      }
    } catch (_) {/* stockage indisponible */}
    return 'default';
  }

  /// Le push porte le son que le SERVEUR a retenu : s'il diffère de la copie locale (choix fait sur un autre
  /// téléphone), la copie est recalée.
  static void learnFromServer(String? sound) {
    final s = (sound ?? '').trim().toLowerCase();
    if (s.isEmpty || s == current()) return;
    try {
      final raw = GetStorage().read(StorageKeys.notificationPrefsCache);
      final same = raw is Map && (raw['account'] ?? '') == accountKey();
      GetStorage().write(StorageKeys.notificationPrefsCache, <String, dynamic>{
        if (same) ...Map<String, dynamic>.from(raw),
        'account': accountKey(),
        'sound': s,
      });
    } catch (_) {/* facultatif */}
  }
}
