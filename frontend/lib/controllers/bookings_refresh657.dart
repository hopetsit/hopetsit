// 657 — Réservations : UNE relecture « de confort » par donnée.
//
// Constat (journal réel + lecture du code) : la liste `/bookings/my` (2,5 à
// 3,6 s pour un compte à 40-50 réservations) était relue par DEUX minuteries
// de 30 s (le bandeau de l'accueil et l'écran Réservations, monté en
// permanence dans le menu), plus à chaque arrivée sur l'onglet (656) — y
// compris app en arrière-plan sur Android, et quand ni l'accueil ni l'onglet
// Réservations ne sont affichés.
//
// Règle posée ici, pour les trois rôles :
//   · une relecture de confort (`loadBookings(silent: true)` : minuteries,
//     arrivée sur l'onglet) est sautée si l'app est en arrière-plan, si la
//     dernière lecture réussie est récente ET que rien n'a changé depuis
//     (aucune écriture de l'app, aucun événement temps réel, aucune
//     notification), ou si une lecture identique est déjà en vol ;
//   · onglet caché (Chat, PawMap, Profil) : pas d'arrêt complet — la pastille
//     du menu doit rester juste — mais au plus une relecture toutes les
//     2 minutes au lieu de quatre ;
//   · tout ce qui a été sauté est rattrapé tout de suite au retour au premier
//     plan et au retour sur l'accueil ou l'onglet Réservations ;
//   · une relecture demandée par l'utilisateur (tirer pour rafraîchir,
//     « Réessayer »), par un événement temps réel, une notification, un lien
//     ou après une action n'est JAMAIS sautée.
//
// Raccord 2 (657) — UNE minuterie par liste. La minuterie de 30 s vit ici,
// dans le contrôleur (créé une fois par session) : celles du bandeau de
// l'accueil et des trois écrans Réservations ne tournent plus avec
// PERF657=on. Elle s'arrête quand l'app passe en arrière-plan et repart au
// retour, avec UNE relecture immédiate (le bandeau de l'accueil relisait au
// retour en 656 : un paiement fait dans l'appli de la banque doit apparaître).
// Elle ne vit que tant qu'un écran qui montre la liste est monté (bandeau de
// l'accueil, écran Réservations : `hold()` / `release()`), comme les
// minuteries d'écran qu'elle remplace — sinon elle survivrait à l'écran
// (déconnexion, tests).
//
// `--dart-define=PERF657=off` : rien n'est sauté, aucune minuterie ici
// (comportement de la 656 : minuteries du bandeau et des écrans).
import 'dart:async';

import 'package:get/get.dart';

import '../services/perf657.dart';
import '../utils/map_ui_state.dart';

class BookingsRefresh657 {
  BookingsRefresh657(this._comfortReload, {void Function()? force})
      : _forceReload = force;

  /// `loadBookings(silent: true)` du contrôleur (repasse par la garde).
  final void Function() _comfortReload;

  /// `loadBookings(silent: true, force: true)` : relecture jamais sautée
  /// (retour au premier plan). Sans elle, la garde est remise à zéro.
  final void Function()? _forceReload;

  final LoadGate657 gate = LoadGate657();
  Worker? _tabWorker;
  bool _attached = false;
  Timer? _timer;

  // Lecture en vol : une relecture de confort lancée pendant qu'une lecture
  // identique attend sa réponse, sans rien de changé, la rejoint.
  int _flying = 0;
  int _flyEpoch = -1;

  /// Onglet caché : relecture de confort au plus toutes les…
  static const Duration hiddenTabGap = Duration(minutes: 2);

  /// Période de l'unique minuterie de la liste (PERF657=on).
  static const Duration timerPeriod = Duration(seconds: 30);

  /// Accueil (bandeau « à payer ») et onglet Réservations : les deux écrans
  /// qui montrent la liste. Sans menu monté (écran poussé seul) : visible.
  static bool get listOnScreen {
    if (!navWrapperMounted.value) return true;
    final t = currentMainTab.value;
    return t == 0 || t == 3;
  }

  /// La minuterie tourne (tests).
  bool get timerRunning => _timer != null;

  // Écrans montés qui montrent la liste (bandeau de l'accueil, écran
  // Réservations). La minuterie et la relecture au retour n'existent que
  // s'il y en a au moins un — comme les minuteries d'écran de la 656.
  int _holders = 0;

  bool get _wantTimer =>
      _attached && _holders > 0 && Perf657.on && Perf657.inForeground;

  /// initState d'un écran qui montre la liste.
  void hold() {
    _holders++;
    if (_timer == null && _wantTimer) _startTimer();
  }

  /// dispose du même écran.
  void release() {
    if (_holders > 0) _holders--;
    if (_holders == 0) {
      _timer?.cancel();
      _timer = null;
    }
  }

  void attach() {
    if (_attached) return;
    _attached = true;
    Perf657.addResumeListener(_onResume);
    Perf657.addPauseListener(_onPause);
    _tabWorker = ever<int>(currentMainTab, (_) {
      if (gate.pending && listOnScreen) _comfortReload();
    });
    if (_wantTimer) _startTimer();
  }

  void detach() {
    _attached = false;
    Perf657.removeResumeListener(_onResume);
    Perf657.removePauseListener(_onPause);
    _tabWorker?.dispose();
    _tabWorker = null;
    _timer?.cancel();
    _timer = null;
  }

  void _startTimer() {
    _timer?.cancel();
    _timer = Timer.periodic(timerPeriod, (_) => _comfortReload());
  }

  void _onPause() {
    _timer?.cancel();
    _timer = null;
  }

  void _onResume(Duration away) {
    if (!Perf657.on) {
      // Rien n'est jamais sauté avec PERF657=off : rien à rattraper.
      if (gate.pending) _comfortReload();
      return;
    }
    // Aucun écran monté ne montre la liste : seulement le rattrapage de ce
    // qui a été sauté en arrière-plan (pas de relecture forcée, pas de
    // minuterie).
    if (_holders == 0) {
      if (gate.pending) _comfortReload();
      return;
    }
    // UNE relecture au retour, toujours (656 : le bandeau de l'accueil
    // relisait la liste à chaque retour). Elle remplace celle du bandeau.
    final f = _forceReload;
    if (f != null) {
      f();
    } else {
      gate.reset();
      _comfortReload();
    }
    if (_wantTimer) _startTimer();
  }

  /// À appeler au lancement de la lecture (à la place de `gate.begin()`).
  int begin() {
    _flying++;
    _flyEpoch = Perf657.epoch;
    return gate.begin();
  }

  /// À appeler dans le `finally` de la lecture, réussie ou non.
  void end() {
    if (_flying > 0) _flying--;
  }

  /// Vrai = cette relecture de confort est inutile maintenant.
  /// [gap] : écart minimal quand la liste est à l'écran.
  bool skip({Duration gap = Perf657.bookingsTimerGap}) {
    if (!Perf657.on) return false;
    if (!Perf657.inForeground) {
      gate.pending = true;
      return true;
    }
    // Une lecture identique est en vol et rien n'a changé depuis son départ :
    // sa réponse servira (elle ne compte pas comme sautée : rien à rattraper).
    if (_flying > 0 && _flyEpoch == Perf657.epoch) return true;
    if (!listOnScreen) {
      if (gate.fresh(hiddenTabGap)) {
        gate.pending = true;
        return true;
      }
      return false;
    }
    return gate.fresh(gap);
  }
}

/// 657 (raccord 2) — minuterie « de confort » d'une carte montée en
/// permanence dans un onglet du menu (l'IndexedStack garde les cinq onglets
/// vivants : la carte Fidélité ou Top Sitter du Profil relisait le serveur
/// toutes les 60 s même depuis l'Accueil, et même app en arrière-plan).
///
/// PERF657=on : elle ne tourne que si l'onglet [tab] est affiché (ou si le
/// menu n'est pas monté : écran poussé seul) et que l'app est au premier
/// plan. Au retour au premier plan, relecture immédiate si l'onglet est
/// affiché (comme la 656), sinon dès l'arrivée sur l'onglet. En arrivant sur
/// l'onglet, relecture si la dernière date de plus d'une [period].
///
/// PERF657=off : minuterie de la 656 à l'identique (la carte garde sa propre
/// relecture au retour au premier plan).
class TabTimer657 {
  TabTimer657({required this.tab, required this.period, required this.load});

  final int tab;
  final Duration period;
  final void Function() load;

  Timer? _timer;
  Worker? _tabWorker;
  DateTime? _lastAt;
  bool _pending = false;
  bool _started = false;

  bool get onScreen =>
      !navWrapperMounted.value || currentMainTab.value == tab;

  /// La minuterie tourne (tests).
  bool get running => _timer != null;

  /// À appeler après la lecture de montage de la carte.
  void start() {
    if (_started) return;
    _started = true;
    _lastAt = Perf657.now;
    if (!Perf657.on) {
      _timer = Timer.periodic(period, (_) => load());
      return;
    }
    Perf657.addResumeListener(_onResume);
    Perf657.addPauseListener(_onPause);
    _tabWorker = ever<int>(currentMainTab, (_) => _sync(arrival: true));
    _sync();
  }

  void stop() {
    _started = false;
    _timer?.cancel();
    _timer = null;
    _tabWorker?.dispose();
    _tabWorker = null;
    Perf657.removeResumeListener(_onResume);
    Perf657.removePauseListener(_onPause);
  }

  /// Une lecture vient d'avoir lieu par un autre chemin (notification) : la
  /// prochaine relecture de confort est comptée à partir d'ici.
  void noteLoaded() {
    _lastAt = Perf657.now;
  }

  bool get _due {
    final t = _lastAt;
    return t == null || Perf657.now.difference(t) >= period;
  }

  void _run() {
    _lastAt = Perf657.now;
    _pending = false;
    load();
  }

  void _sync({bool arrival = false}) {
    if (!_started) return;
    if (Perf657.inForeground && onScreen) {
      if (arrival && (_pending || _due)) {
        _run();
        _timer?.cancel();
        _timer = null;
      }
      _timer ??= Timer.periodic(period, (_) => _tick());
    } else {
      _timer?.cancel();
      _timer = null;
    }
  }

  void _tick() {
    if (!Perf657.inForeground || !onScreen) {
      _pending = true;
      _sync();
      return;
    }
    _run();
  }

  void _onPause() {
    _timer?.cancel();
    _timer = null;
  }

  void _onResume(Duration away) {
    if (!_started) return;
    if (onScreen) {
      _run();
    } else {
      _pending = true;
    }
    _timer?.cancel();
    _timer = null;
    _sync();
  }
}
