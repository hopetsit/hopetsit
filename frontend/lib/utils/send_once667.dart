// 667 (essai Android, capture p_77) — après « J'ai rendu Rex », l'écran
// « Mon rendez-vous » resté dessous montrait encore le bouton. Un second appui
// ne doit JAMAIS renvoyer le geste au serveur : ce verrou retient, par
// réservation et par geste (« pickup », « return », « confirm_return »),
// ce qui est en cours et ce qui est déjà parti.
//
// Pur (aucun écran, aucun appel) : testé dans test/send_once667_test.dart.
import 'package:flutter/foundation.dart';

class SendOnce667 {
  final Set<String> _sent = <String>{};
  final Set<String> _busy = <String>{};

  static String key(String bookingId, String act) => '$bookingId|$act';

  /// Le geste est déjà parti (réponse du serveur reçue).
  bool wasSent(String bookingId, String act) => _sent.contains(key(bookingId, act));

  /// Le geste est en cours (fenêtre ouverte ou envoi en vol).
  bool isBusy(String bookingId, String act) => _busy.contains(key(bookingId, act));

  /// Réserve le geste. Faux s'il est déjà parti ou déjà en cours : l'appelant
  /// n'ouvre rien et n'envoie rien.
  bool begin(String bookingId, String act) {
    final String k = key(bookingId, act);
    if (_sent.contains(k)) return false;
    return _busy.add(k);
  }

  /// L'envoi a réussi : plus jamais renvoyé.
  void markSent(String bookingId, String act) => _sent.add(key(bookingId, act));

  /// Fin de la tentative (réussie ou non) : libère la réservation.
  void end(String bookingId, String act) => _busy.remove(key(bookingId, act));

  /// Envoie [send] une seule fois pour ce geste. Renvoie vrai si CET appel a
  /// envoyé ; faux si le geste était déjà parti ou en cours (rien n'est
  /// envoyé). Une erreur de [send] libère le verrou (on peut réessayer) et
  /// remonte à l'appelant.
  Future<bool> run(String bookingId, String act, Future<void> Function() send) async {
    if (!begin(bookingId, act)) return false;
    try {
      await send();
      markSent(bookingId, act);
      return true;
    } finally {
      end(bookingId, act);
    }
  }

  @visibleForTesting
  void debugReset() {
    _sent.clear();
    _busy.clear();
  }
}
