// 657 — LOT « vitesse, réseau, connexion » : l'outil commun.
//
// Un seul interrupteur de compilation pour tout le lot :
//   flutter build … --dart-define=PERF657=off   → comportement de la 656.
//
// Ce fichier ne fait AUCUN appel réseau. Il sait seulement trois choses, dont
// le client réseau et les contrôleurs ont besoin pour ne jamais perdre une
// donnée en économisant un appel :
//   1. l'app est-elle au premier plan, depuis quand, et combien de temps
//      a-t-elle passé en arrière-plan ([Perf657.inForeground],
//      [Perf657.sinceResume], écouteurs de retour) ;
//   2. « quelque chose a-t-il pu changer » depuis un instant donné
//      ([Perf657.epoch]) : toute écriture de l'app (POST / PUT / PATCH /
//      DELETE / envoi de fichier), tout événement de la prise temps réel et
//      toute notification reçue avancent ce compteur. Une lecture n'est
//      jamais économisée si le compteur a bougé ;
//   3. une erreur est-elle une panne réseau survenue juste après un retour au
//      premier plan ([Perf657.quietLoadError]) : pas de bandeau, un réessai
//      silencieux.
import 'dart:async';

import 'package:flutter/widgets.dart';

import '../data/network/api_exception.dart';

const String _kPerf657Env = String.fromEnvironment('PERF657', defaultValue: 'on');

class Perf657 {
  Perf657._();

  /// Tests seulement : force l'interrupteur (null = valeur de compilation).
  @visibleForTesting
  static bool? debugEnabled;

  /// `false` avec `--dart-define=PERF657=off` : tout le lot est neutralisé.
  static bool get on => debugEnabled ?? (_kPerf657Env != 'off');

  /// Horloge remplaçable par les tests.
  @visibleForTesting
  static DateTime Function() clock = DateTime.now;
  static DateTime get now => clock();

  // ── Réglages (un seul endroit) ─────────────────────────────────────────
  /// Au-delà, les connexions ouvertes avant la mise en veille sont tenues
  /// pour mortes : les lectures en vol sont abandonnées et relancées.
  static const Duration longBackground = Duration(seconds: 30);

  /// Fenêtre « juste après le retour » : premier délai court, pas de bandeau.
  static const Duration quietAfterResume = Duration(seconds: 10);

  /// Premier délai d'une lecture (re)lancée juste après un retour.
  static const Duration shortTimeout = Duration(seconds: 8);

  /// Une lecture identique terminée depuis moins longtemps que ça, sans rien
  /// de changé entre-temps, n'est pas refaite (doublons du démarrage).
  static const Duration justDone = Duration(seconds: 2);

  /// Réservations : relecture à l'arrivée sur l'onglet, au plus toutes les…
  static const Duration bookingsTabGap = Duration(seconds: 20);

  /// Réservations : écart minimal d'une relecture de confort quand la liste
  /// est à l'écran (une seule minuterie de 30 s par liste depuis le raccord 2,
  /// voir `BookingsRefresh657`).
  static const Duration bookingsTimerGap = Duration(seconds: 25);

  // ── « Quelque chose a pu changer » ─────────────────────────────────────
  static int _epoch = 0;
  static int get epoch => _epoch;

  /// À appeler dès qu'une donnée du serveur a pu changer (écriture de l'app,
  /// événement temps réel, notification).
  static void touch() {
    _epoch++;
  }

  /// Événements temps réel très fréquents et sans effet sur les listes
  /// (positions de la carte, « en ligne », saisie en cours) : ils n'avancent
  /// pas le compteur, sinon aucune économie ne tiendrait pendant une balade.
  static bool socketEventCounts(String event) {
    final e = event.toLowerCase();
    return !(e.startsWith('map:') ||
        e.startsWith('presence:') ||
        e.startsWith('typing') ||
        e.contains(':typing'));
  }

  // ── Premier plan / arrière-plan ────────────────────────────────────────
  static bool _foreground = true;
  static DateTime? _pausedAt;
  static DateTime? _resumedAt;
  static Duration _lastAway = Duration.zero;
  static int _longResumeGen = 0;
  static final Set<Completer<void>> _flightWatchers = <Completer<void>>{};
  static DateTime? _startupAt;
  static final List<void Function(Duration away)> _resumeListeners =
      <void Function(Duration away)>[];
  static _Perf657Observer? _observer;

  static bool get inForeground => _foreground;

  /// Instant du dernier passage en arrière-plan (null au premier plan).
  static DateTime? get pausedAt => _pausedAt;

  /// Temps écoulé depuis le dernier retour au premier plan (null : jamais
  /// revenu depuis le lancement).
  static Duration? get sinceResume {
    final r = _resumedAt;
    return r == null ? null : now.difference(r);
  }

  /// Durée du dernier séjour en arrière-plan.
  static Duration get lastAway => _lastAway;

  /// Nombre de retours « longs » (plus de [longBackground]) depuis le
  /// lancement : une lecture note sa valeur au départ pour savoir si elle a
  /// traversé une mise en veille.
  static int get longResumeGen => _longResumeGen;

  /// Une lecture en vol s'inscrit ici : son témoin se termine si l'app
  /// revient d'une mise en veille « longue » pendant qu'elle attend. À rendre
  /// par [unwatchLongResume] dès que la lecture est finie (aucune fuite).
  static Completer<void> watchLongResume() {
    final c = Completer<void>();
    _flightWatchers.add(c);
    return c;
  }

  static void unwatchLongResume(Completer<void> c) {
    _flightWatchers.remove(c);
  }

  /// Nombre de lectures en vol surveillées (tests : aucune fuite).
  @visibleForTesting
  static int get debugWatchers => _flightWatchers.length;

  // ── Rafale du démarrage ────────────────────────────────────────────────
  /// Le menu vient de se monter (lancement, connexion, changement de rôle) :
  /// pendant [startupBurst], une lecture identique à une lecture tout juste
  /// terminée n'est pas refaite. Hors de cette fenêtre, seules les lectures
  /// identiques EN VOL sont partagées (un sondage répété, par exemple l'état
  /// d'un paiement, relit donc toujours le serveur).
  static void markStartup() {
    _startupAt = now;
  }

  static const Duration startupBurst = Duration(seconds: 20);

  static bool get inStartupBurst {
    final t = _startupAt;
    return t != null && now.difference(t) < startupBurst;
  }

  /// Vrai pendant [quietAfterResume] après un retour au premier plan.
  static bool get justResumed {
    final s = sinceResume;
    return s != null && s < quietAfterResume;
  }

  /// Branche l'écoute du cycle de vie (une fois). Sans effet hors d'une app.
  static void ensureWatching() {
    if (_observer != null) return;
    try {
      final o = _Perf657Observer();
      WidgetsBinding.instance.addObserver(o);
      _observer = o;
    } catch (_) {/* pas de binding (test pur) : état « premier plan » */}
  }

  static void addResumeListener(void Function(Duration away) cb) {
    ensureWatching();
    if (!_resumeListeners.contains(cb)) _resumeListeners.add(cb);
  }

  static void removeResumeListener(void Function(Duration away) cb) {
    _resumeListeners.remove(cb);
  }

  // 657 (raccord 2) — passage en arrière-plan : les minuteries de confort
  // s'y arrêtent (au lieu de tourner pour rien), et repartent au retour.
  static final List<void Function()> _pauseListeners = <void Function()>[];

  static void addPauseListener(void Function() cb) {
    ensureWatching();
    if (!_pauseListeners.contains(cb)) _pauseListeners.add(cb);
  }

  static void removePauseListener(void Function() cb) {
    _pauseListeners.remove(cb);
  }

  /// Reçoit chaque changement d'état (aussi appelé par les tests).
  static void onLifecycle(AppLifecycleState state) {
    switch (state) {
      case AppLifecycleState.resumed:
        if (_foreground) return;
        _foreground = true;
        final p = _pausedAt;
        _pausedAt = null;
        _lastAway = p == null ? Duration.zero : now.difference(p);
        _resumedAt = now;
        if (_lastAway >= longBackground) {
          _longResumeGen++;
          final waiting = List<Completer<void>>.of(_flightWatchers);
          _flightWatchers.clear();
          for (final c in waiting) {
            if (!c.isCompleted) c.complete();
          }
        }
        for (final cb in List<void Function(Duration)>.of(_resumeListeners)) {
          try {
            cb(_lastAway);
          } catch (_) {/* un écouteur fautif ne bloque pas les autres */}
        }
      case AppLifecycleState.paused:
      case AppLifecycleState.hidden:
      case AppLifecycleState.detached:
        if (!_foreground) return;
        _foreground = false;
        _pausedAt = now;
        for (final cb in List<void Function()>.of(_pauseListeners)) {
          try {
            cb();
          } catch (_) {/* un écouteur fautif ne bloque pas les autres */}
        }
      case AppLifecycleState.inactive:
        // Centre de contrôle, fenêtre système, appel entrant : l'app reste
        // affichée, rien ne change.
        break;
    }
  }

  // ── Erreurs de chargement juste après un retour ────────────────────────
  /// Panne de transport (pas de réseau, délai dépassé), par opposition à une
  /// réponse du serveur.
  static bool isNetworkError(Object? e) =>
      e is ApiTimeoutException || e is NetworkUnreachableException;

  /// Vrai quand un chargement vient d'échouer sur une panne réseau dans les
  /// 10 s qui suivent un retour au premier plan : pas de bandeau, l'appelant
  /// réessaie une fois en silence ([retryDelay]).
  static bool quietLoadError(Object? e) => on && justResumed && isNetworkError(e);

  /// Attente avant le réessai silencieux : la fin de la fenêtre des 10 s
  /// (au moins 1 s), pour que le second essai soit jugé normalement.
  static Duration get retryDelay {
    final s = sinceResume;
    if (s == null) return const Duration(seconds: 1);
    final left = quietAfterResume - s;
    return left < const Duration(seconds: 1) ? const Duration(seconds: 1) : left;
  }

  /// Raccourci des contrôleurs : faut-il taire le bandeau de CE chargement
  /// raté ? Si oui, [retry] est programmé une fois (réessai silencieux) et
  /// l'appelant garde ses données à l'écran. [isRetry] : c'est déjà le
  /// second essai → bandeau normal.
  static bool muteAndRetry(
    Object? e, {
    required bool isRetry,
    required void Function() retry,
  }) {
    if (isRetry || !quietLoadError(e)) return false;
    Timer(retryDelay, retry);
    return true;
  }

  /// Tests : remet tout à l'état d'un lancement.
  @visibleForTesting
  static void debugReset() {
    debugEnabled = null;
    clock = DateTime.now;
    _epoch = 0;
    _foreground = true;
    _pausedAt = null;
    _resumedAt = null;
    _lastAway = Duration.zero;
    _longResumeGen = 0;
    _flightWatchers.clear();
    _startupAt = null;
    _resumeListeners.clear();
    _pauseListeners.clear();
  }
}

class _Perf657Observer with WidgetsBindingObserver {
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) =>
      Perf657.onLifecycle(state);
}

/// Garde d'une lecture périodique (une par donnée) : dit si une relecture
/// « de confort » (minuterie, arrivée sur un onglet) est utile.
///
/// Elle n'est JAMAIS consultée pour une relecture demandée par l'utilisateur,
/// par un événement temps réel ou après une écriture : celles-là partent
/// toujours.
class LoadGate657 {
  DateTime? _okAt;
  int _okEpoch = -1;

  /// Une relecture de confort a été sautée (app en arrière-plan, onglet
  /// caché) : à refaire dès que l'écran redevient visible.
  bool pending = false;

  /// La dernière lecture réussie date de moins de [gap] et rien n'a changé.
  bool fresh(Duration gap) {
    final t = _okAt;
    if (t == null) return false;
    if (_okEpoch != Perf657.epoch) return false;
    return Perf657.now.difference(t) < gap;
  }

  /// À appeler AVANT de lancer la lecture : note l'état du compteur.
  int begin() => Perf657.epoch;

  /// À appeler quand la lecture a réussi, avec la valeur rendue par [begin] :
  /// si quelque chose a changé pendant la lecture, elle ne compte pas comme
  /// fraîche (la suivante partira).
  void done(int epochAtBegin) {
    _okAt = Perf657.now;
    _okEpoch = epochAtBegin;
    pending = false;
  }

  void reset() {
    _okAt = null;
    _okEpoch = -1;
    pending = false;
  }
}
