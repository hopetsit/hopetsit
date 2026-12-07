// 657 — raccord 9 : vidéo lourde « en préparation » (CONTRAT_657 §2.3).
//
// Après l'envoi direct, `video.url` est TOUJOURS la version mp4 H.264 720p.
// Pour une vidéo de plus de 40 Mo, cette version est encore en fabrication
// au stockage pendant quelques minutes : l'adresse répond 423 (« pas encore
// prête », ce n'est PAS une erreur), puis 200, sans changer d'adresse.
//
// Ce fichier dit, pour chaque adresse de lecture, si elle est prête :
//   · [PetVideoReadyStore657] — mémoire du lancement : adresses annoncées
//     « en préparation » par `/attach` (`processing: true`) ou vues en 423,
//     et adresses vues prêtes (une adresse prête le reste) ;
//   · [probePetVideo657] — une question au stockage : GET avec
//     `Range: bytes=0-0`, seuls les en-têtes sont lus (la connexion est
//     fermée aussitôt, rien n'est téléchargé) ;
//   · [PetVideoWatch657] — l'écran : vérifie à l'arrivée et au retour au
//     premier plan, puis toutes les 20 s TANT QUE L'ÉCRAN EST VISIBLE,
//     10 fois au plus ; bascule la tuile dès que l'adresse répond 200.
//
// Règles : jamais de bandeau d'erreur pour un 423 ; jamais d'ouverture du
// lecteur sur une adresse qui répond 423 ; une réponse inattendue (404,
// panne réseau, délai) laisse le comportement d'avant (le lecteur s'ouvre).
// `--dart-define=PERF657=off` : aucune vérification, comportement 656.
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/services/perf657.dart';

/// Ce que répond l'adresse de lecture.
enum PetVideoReady657 {
  /// 2xx (200 ou 206) : la vidéo se lit.
  ready,

  /// 423 : version de lecture encore en fabrication.
  preparing,

  /// Autre réponse, panne, délai : on ne sait pas (comportement d'avant).
  unknown,
}

/// Mémoire du lancement (partagée par tous les écrans).
class PetVideoReadyStore657 {
  PetVideoReadyStore657._();

  static final Set<String> _preparing = <String>{};
  static final Set<String> _ready = <String>{};

  static void markPreparing(String url) {
    if (url.isEmpty) return;
    _ready.remove(url);
    _preparing.add(url);
  }

  static void markReady(String url) {
    if (url.isEmpty) return;
    _preparing.remove(url);
    _ready.add(url);
  }

  static bool isPreparing(String url) => _preparing.contains(url);
  static bool isReady(String url) => _ready.contains(url);

  /// Adresse à vérifier avant d'ouvrir le lecteur : annoncée en préparation,
  /// ou envoyée par la voie directe (dossier `/v657/`, contrat §2.1) et pas
  /// encore vue prête. Les vidéos de l'ancienne voie sont toujours prêtes.
  static bool needsCheck(String url) {
    if (!Perf657.on || url.isEmpty) return false;
    if (_ready.contains(url)) return false;
    return _preparing.contains(url) || url.contains('/v657/');
  }

  @visibleForTesting
  static void debugReset() {
    _preparing.clear();
    _ready.clear();
  }
}

/// Client http des vérifications (remplaçable par les tests).
@visibleForTesting
http.Client Function() petVideoProbeClient657 = http.Client.new;

/// Délai d'une vérification.
const Duration kPetVideoProbeTimeout657 = Duration(seconds: 8);

/// Demande au stockage si [url] se lit. N'écrit RIEN dans la mémoire : voir
/// [PetVideoWatch657.check].
Future<PetVideoReady657> probePetVideo657(String url,
    {Duration timeout = kPetVideoProbeTimeout657}) async {
  final Uri? uri = Uri.tryParse(url);
  if (uri == null || (uri.scheme != 'https' && uri.scheme != 'http')) {
    return PetVideoReady657.unknown;
  }
  final http.Client client = petVideoProbeClient657();
  try {
    final http.Request req = http.Request('GET', uri)
      ..headers['Range'] = 'bytes=0-0'
      ..followRedirects = true;
    final http.StreamedResponse res = await client.send(req).timeout(timeout);
    final int s = res.statusCode;
    if (s == 423) return PetVideoReady657.preparing;
    if (s >= 200 && s < 300) return PetVideoReady657.ready;
    return PetVideoReady657.unknown;
  } catch (_) {
    return PetVideoReady657.unknown;
  } finally {
    // Seuls les en-têtes comptent : la connexion est fermée sans lire le
    // corps (rien n'est téléchargé).
    try {
      client.close();
    } catch (_) {/* déjà fermé */}
  }
}

/// État des vidéos d'un écran, et réessais « en douceur ».
class PetVideoWatch657 {
  PetVideoWatch657({
    required this.urls,
    required this.isVisible,
    required this.onChanged,
  });

  /// Adresses de lecture affichées par l'écran (lues à chaque passage).
  final Iterable<String> Function() urls;

  /// L'écran est-il visible (route au premier plan, app au premier plan) ?
  final bool Function() isVisible;

  /// Une tuile a changé d'état : l'écran se redessine.
  final VoidCallback onChanged;

  /// Écart entre deux réessais, et nombre de réessais par passage.
  static Duration every = const Duration(seconds: 20);
  static int maxTries = 10;

  Timer? _timer;
  int _tries = 0;
  bool _checking = false;
  bool _disposed = false;
  bool _listening = false;

  /// Nombre de réessais faits depuis la dernière arrivée (tests).
  @visibleForTesting
  int get tries => _tries;

  /// Minuterie en marche (tests).
  @visibleForTesting
  bool get running => _timer != null;

  /// La tuile de [url] doit-elle dire « Vidéo en préparation… » ?
  bool preparing(String url) =>
      Perf657.on && PetVideoReadyStore657.isPreparing(url);

  /// Arrivée sur l'écran ou retour au premier plan : vérifie maintenant les
  /// adresses à vérifier ([probeNow] faux : juste après `/attach`, on sait
  /// déjà), puis réessaie toutes les [every] tant qu'une vidéo est en
  /// préparation — compteur remis à zéro.
  Future<void> arrive({bool probeNow = true}) async {
    if (_disposed || !Perf657.on) return;
    if (!_listening) {
      _listening = true;
      Perf657.addResumeListener(_onResume);
    }
    _tries = 0;
    if (probeNow) await check();
    _arm();
  }

  /// Vérifie les adresses à vérifier. Rend vrai si une tuile a changé.
  Future<bool> check({Iterable<String>? only}) async {
    if (_disposed || !Perf657.on || _checking) return false;
    _checking = true;
    bool changed = false;
    try {
      final List<String> todo = (only ?? urls())
          .where(PetVideoReadyStore657.needsCheck)
          .toSet()
          .toList();
      for (final String u in todo) {
        final PetVideoReady657 r = await probePetVideo657(u);
        if (_disposed) return false;
        if (_apply(u, r)) changed = true;
      }
    } finally {
      _checking = false;
    }
    if (changed && !_disposed) onChanged();
    return changed;
  }

  /// Note la réponse dans la mémoire ; vrai si la tuile change d'état.
  /// « Inconnu » ne change rien (une tuile en préparation le reste).
  static bool _apply(String url, PetVideoReady657 r) {
    final bool before = PetVideoReadyStore657.isPreparing(url);
    if (r == PetVideoReady657.preparing) {
      PetVideoReadyStore657.markPreparing(url);
    } else if (r == PetVideoReady657.ready) {
      PetVideoReadyStore657.markReady(url);
    }
    return PetVideoReadyStore657.isPreparing(url) != before;
  }

  /// Tap sur une tuile : vrai si le lecteur peut s'ouvrir (jamais sur un
  /// 423). Une tuile encore en préparation relance les réessais.
  Future<bool> canOpen(String url) async {
    if (_disposed) return false;
    if (!PetVideoReadyStore657.needsCheck(url)) return true;
    final PetVideoReady657 r = await probePetVideo657(url);
    if (_disposed) return false;
    if (_apply(url, r)) onChanged();
    if (PetVideoReadyStore657.isPreparing(url)) {
      if (!_listening) {
        _listening = true;
        Perf657.addResumeListener(_onResume);
      }
      _tries = 0;
      _arm();
      return false;
    }
    return true;
  }

  bool get _anyPreparing =>
      urls().any((String u) => PetVideoReadyStore657.isPreparing(u));

  void _arm() {
    if (_disposed) return;
    if (!_anyPreparing) {
      _stop();
      return;
    }
    _timer ??= Timer.periodic(every, (_) => _tick());
  }

  Future<void> _tick() async {
    if (_disposed) return;
    // Écran caché ou app en arrière-plan : rien, et le réessai ne compte
    // pas (il repart au retour).
    if (!isVisible() || !Perf657.inForeground) return;
    if (_tries >= maxTries || !_anyPreparing) {
      _stop();
      return;
    }
    _tries++;
    await check();
    if (_tries >= maxTries || !_anyPreparing) _stop();
  }

  void _onResume(Duration away) {
    // Retour au premier plan : vérification tout de suite si l'écran est
    // visible ; sinon la minuterie s'en chargera au retour sur l'écran.
    if (_disposed || !_anyPreparing || !isVisible()) return;
    arrive();
  }

  void _stop() {
    _timer?.cancel();
    _timer = null;
  }

  void dispose() {
    _disposed = true;
    _stop();
    if (_listening) Perf657.removeResumeListener(_onResume);
  }
}
