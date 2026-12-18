// 667 (BOB, 17/12) — les nouveaux refus du serveur de paiement, traités à UN
// seul endroit. Règle de Daniel : « jamais deux débits, jamais “payé” sans
// paiement ». L'app n'ouvre donc jamais une nouvelle page de paiement quand
// l'ancien paiement est en cours, déjà accepté ou illisible.
import 'dart:async';

import 'package:hopetsit/data/network/api_exception.dart';

enum PayRefusal667 {
  /// La carte est DÉJÀ débitée : on confirme ce paiement, on ne repaie pas.
  already,

  /// La banque répond encore : écran d'attente qui relit l'état.
  processing,

  /// Ancien paiement illisible (503) : rien n'a été débité, réessayer.
  unknown,

  /// Double appui : on attend, jamais d'erreur rouge.
  busy,

  /// Autre refus : parcours d'avant.
  other,
}

String payCodeOf667(Object error) {
  if (error is! ApiException) return '';
  final dynamic d = error.details;
  return d is Map ? (d['code'] ?? '').toString().trim().toUpperCase() : '';
}

/// Intention concernée, rendue par le serveur avec le refus ('' si absente).
String payIntentOf667(Object error) {
  if (error is! ApiException) return '';
  final dynamic d = error.details;
  return d is Map ? (d['paymentIntentId'] ?? '').toString().trim() : '';
}

/// Pure.
PayRefusal667 payRefusalOf667(Object error) => switch (payCodeOf667(error)) {
      'PAYMENT_ALREADY_SUCCEEDED' => PayRefusal667.already,
      'PAYMENT_PROCESSING' || 'PAYMENT_IN_PROGRESS' => PayRefusal667.processing,
      'PAYMENT_STATUS_UNKNOWN' => PayRefusal667.unknown,
      'ACTION_BUSY' => PayRefusal667.busy,
      _ => PayRefusal667.other,
    };

/// Attente entre deux essais quand une action est déjà en cours.
Duration busyWait667 = const Duration(milliseconds: 2500);

/// Rejoue [f] quand le serveur répond ACTION_BUSY : il traite les appuis l'un
/// après l'autre et rend au 2e le résultat du 1er (même réservation, même
/// candidature). Deux essais de plus au maximum ; tout autre refus remonte.
Future<T> waitWhileBusy667<T>(Future<T> Function() f) async {
  for (int i = 0; i < 2; i++) {
    try {
      return await f();
    } on ApiException catch (e) {
      if (payRefusalOf667(e) != PayRefusal667.busy) rethrow;
      await Future<void>.delayed(busyWait667);
    }
  }
  return f();
}

/// Phrase du serveur quand elle est DÉJÀ dans la langue de la personne
/// (CURRENCY_MISMATCH), sinon null. Pure.
String? localizedServerText667(Object error) {
  if (payCodeOf667(error) != 'CURRENCY_MISMATCH') return null;
  final dynamic d = (error as ApiException).details;
  final String s = ((d as Map)['error'] ?? d['message'] ?? '').toString().trim();
  return s.isEmpty || s.startsWith('Request failed') ? null : s;
}
