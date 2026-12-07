// 655 (PAM, lot 3) — PRÉSENTATION VIDÉO : modèle, codes d'erreur, contrôles
// locaux et mesure. Contrat : ~/hopetsit-social/CONTRAT_VIDEO_655.md (+ les
// « Précisions du serveur »). Mêmes textes que le site (`video655_i18n.dart`).
//
// Logique PURE ici (testée par test/video655_test.dart) ; l'envoi est dans
// `services/video655_service.dart`, l'interface dans `widgets/video655_*.dart`.
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/foundation.dart' show kReleaseMode;
import 'package:get/get.dart';

/// Interrupteur de l'app (`--dart-define=VIDEO_655=false` retire tout :
/// bloc du prestataire, badge, lecteur). Côté serveur, l'interrupteur
/// `PRESENTATION_VIDEO_655=off` retire le champ et renvoie 404 VIDEO_DISABLED.
const bool kVideo655 = bool.fromEnvironment('VIDEO_655', defaultValue: true);

/// Réglage effectif (les tests peuvent le forcer).
class Video655Flags {
  Video655Flags._();
  static bool on = kVideo655;

  /// Le serveur a répondu VIDEO_DISABLED : on cache le bloc jusqu'au
  /// prochain lancement (la fonction est coupée côté serveur).
  static bool serverOff = false;
  static void reset() {
    on = kVideo655;
    serverOff = false;
  }
}

/// Limites du contrat (le serveur reste juge : tolérance 32 s, 60 Mo).
const int kVideoMaxSec655 = 30;
const int kVideoMaxMb655 = 60;
const int kVideoDailyLimit655 = 5;

// ───────────────────────────── mesure ─────────────────────────────
const String kEvVideoAdded655 = 'app_video_ajoutee';
const String kEvVideoDeleted655 = 'app_video_supprimee';
const String kEvCandVideoPlayed655 = 'app_cand_video_lue';
const String kEvProfileVideoPlayed655 = 'app_profil_video_lue';
/// 655 (lot 7) — lecture lancée depuis la fiche d'une épingle de la PawMap.
const String kEvPawMapVideoPlayed655 = 'app_pawmap_video_lue';

/// 655 (lot 8, BOB) — lecture depuis les listes de l'accueil propriétaire :
/// chaque liste a son repère (plus celui des candidats).
const String kEvSittersListVideoPlayed655 = 'app_accueil_gardiens_video_lue';
const String kEvWalkersListVideoPlayed655 = 'app_accueil_promeneurs_video_lue';

/// `presentationVideo655` tel que le serveur l'envoie. `status` et
/// `hiddenReason` n'existent que dans la vue du prestataire lui-même.
class PresentationVideo655 {
  const PresentationVideo655({
    required this.url,
    this.thumbUrl = '',
    this.durationSec = 0,
    this.uploadedAt,
    this.status = 'visible',
    this.hiddenReason = '',
  });

  final String url;
  final String thumbUrl;
  final int durationSec;
  final DateTime? uploadedAt;
  final String status;
  final String hiddenReason;

  bool get hidden => status == 'hidden';

  /// null si absent, vide, mal formé (jamais d'exception).
  /// Lot 8 (contrôle ZOE P3 n°10) — même règle que le site
  /// (`okVideoUrl0512`) : en production, seulement le stockage du serveur
  /// (`https://res.cloudinary.com/`) ; hors production, toute adresse https
  /// et le banc local.
  static PresentationVideo655? tryParse(dynamic raw) {
    if (raw is! Map) return null;
    final String url = '${raw['url'] ?? ''}'.trim();
    if (url.isEmpty || !okVideoUrl655(url)) return null;
    final dynamic d = raw['durationSec'];
    // ZOE 06/12 : la production envoie aujourd'hui « "8" » (chaîne) sur
    // /friends/members/world — conversion sûre, jamais d'exception.
    final num? dn = d is num ? d : num.tryParse('${d ?? ''}'.trim());
    final int dur = (dn == null || dn.isNaN || dn.isInfinite) ? 0 : dn.round();
    return PresentationVideo655(
      url: url,
      thumbUrl: '${raw['thumbUrl'] ?? ''}'.trim(),
      durationSec: dur.clamp(0, kVideoMaxSec655),
      uploadedAt: DateTime.tryParse('${raw['uploadedAt'] ?? ''}'),
      status: '${raw['status'] ?? 'visible'}' == 'hidden' ? 'hidden' : 'visible',
      hiddenReason: '${raw['hiddenReason'] ?? ''}'.trim(),
    );
  }
}

/// Adresse de vidéo acceptée par le lecteur (voir [PresentationVideo655.tryParse]).
bool okVideoUrl655(String u, {bool? release}) {
  if ((release ?? kReleaseMode)) return u.startsWith('https://res.cloudinary.com/');
  return u.startsWith('https://') ||
      RegExp(r'^http://(localhost|127\.0\.0\.1)(:\d+)?/').hasMatch(u);
}

/// « 0:24 » (badge, comme le site).
String videoClock655(int sec) {
  final int s = sec < 0 ? 0 : sec;
  return '${s ~/ 60}:${(s % 60).toString().padLeft(2, '0')}';
}

/// Texte d'erreur d'un ENVOI pour un code du serveur (ou local).
/// `NET` = pas de réseau, `CANCELLED` = annulé (pas de message).
String videoUploadErrorText655(String code, {int? maxMb, int? maxSec}) {
  String t(String k) => k.tr;
  switch (code) {
    case 'VIDEO_REQUIRED':
      return t('vid655_err_required');
    case 'VIDEO_FORMAT':
      return t('vid655_err_format');
    case 'VIDEO_TOO_LARGE':
      // ZOE (06/12) — dire QUOI faire : qualité standard ou plus court.
      return '${t('vid655_err_big').replaceAll('{mb}', '${maxMb ?? kVideoMaxMb655}')} ${t('lot10_video_too_big')}';
    case 'VIDEO_TOO_LONG':
      return t('vid655_err_long').replaceAll('{n}', '${maxSec ?? kVideoMaxSec655}');
    case 'VIDEO_RATE':
      return t('vid655_err_rate');
    case 'USER_NOT_FOUND':
      return t('vid655_err_user');
    case 'NET':
      return t('vid655_err_net');
    case 'CANCELLED':
      return '';
    case 'VIDEO_DISABLED':
    case 'VIDEO_UPLOAD_FAILED':
    default:
      return t('vid655_err_failed');
  }
}

/// Texte d'un SIGNALEMENT (code du serveur, `already` pour 200 already:true).
String videoReportText655(String code) {
  switch (code) {
    case 'OK':
      return 'vid655_vid_report_ok'.tr;
    case 'ALREADY':
      return 'vid655_vid_report_already'.tr;
    case 'VIDEO_REPORT_SELF':
      return 'vid655_vid_report_self'.tr;
    case 'VIDEO_NOT_FOUND':
    case 'VIDEO_DISABLED':
      return 'vid655_vid_report_gone'.tr;
    case 'VIDEO_REPORT_INVALID':
    default:
      return 'vid655_vid_report_err'.tr;
  }
}

/// Le signalement est terminé (le formulaire se ferme) ?
bool videoReportDone655(String code) =>
    code == 'OK' || code == 'ALREADY' || code == 'VIDEO_REPORT_SELF' ||
    code == 'VIDEO_NOT_FOUND' || code == 'VIDEO_DISABLED';

/// Contrôle LOCAL avant l'envoi (comme le site) : '' si OK, sinon le texte.
/// `durationSec` null = durée inconnue (le serveur tranchera).
String videoLocalCheck655({required int bytes, double? durationSec}) {
  final double mb = bytes / (1024 * 1024);
  if (mb > kVideoMaxMb655) {
    return 'vid655_err_local_big'.tr.replaceAll('{mb}', mb.ceil().toString());
  }
  // tolérance du serveur : 32 s
  if (durationSec != null && durationSec > kVideoMaxSec655 + 2) {
    return 'vid655_err_local_long'.tr.replaceAll('{n}', durationSec.round().toString());
  }
  return '';
}

// ───────────────────── durée d'un mp4 / mov sans lecteur ─────────────────────
// La boîte `mvhd` porte l'échelle de temps et la durée. Elle est dans `moov`,
// au début ou à la fin du fichier : on lit les 2 premiers et 2 derniers Mo.

/// Durée (s) lue dans des octets contenant une boîte `mvhd`, sinon null.
double? mvhdDurationSec655(Uint8List b) {
  for (int i = 4; i + 4 <= b.length; i++) {
    if (b[i] == 0x6d && b[i + 1] == 0x76 && b[i + 2] == 0x68 && b[i + 3] == 0x64) {
      final int v = i + 4; // version (1 octet) + drapeaux (3)
      if (v + 4 > b.length) return null;
      final int version = b[v];
      final ByteData bd = ByteData.sublistView(b);
      try {
        if (version == 1) {
          final int ts = bd.getUint32(v + 4 + 16);
          final int dur = bd.getUint64(v + 4 + 20);
          return ts > 0 ? dur / ts : null;
        }
        final int ts = bd.getUint32(v + 4 + 8);
        final int dur = bd.getUint32(v + 4 + 12);
        return ts > 0 ? dur / ts : null;
      } catch (_) {
        return null;
      }
    }
  }
  return null;
}

/// Durée d'un fichier mp4 / mov, ou null (webm, fichier illisible…).
Future<double?> videoFileDurationSec655(File f) async {
  RandomAccessFile? r;
  try {
    r = await f.open();
    final int len = await r.length();
    const int win = 2 * 1024 * 1024;
    final Uint8List head = await r.read(len < win ? len : win);
    final double? a = mvhdDurationSec655(head);
    if (a != null) return a;
    if (len > win) {
      await r.setPosition(len - win);
      return mvhdDurationSec655(await r.read(win));
    }
    return null;
  } catch (_) {
    return null;
  } finally {
    await r?.close();
  }
}
