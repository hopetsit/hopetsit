// 657 — connexion Apple / Google : dire POURQUOI elle a échoué.
//
// Avant : quatre causes différentes (jeton Apple vide, refus du serveur,
// erreur d'autorisation Apple, erreur d'appel) affichaient le même message et
// le journal de l'app ne disait pas laquelle. Ici : une cause courte et
// stable, SANS donnée personnelle (jamais le message de l'exception, qui peut
// porter une adresse), envoyée au journal (`AppLog655`). Le parcours et les
// messages affichés ne changent pas.
//
//   apple_token_empty        Apple n'a pas rendu de jeton d'identité
//   apple_auth_<code>        refus de la feuille Apple (AuthorizationErrorCode)
//   google_no_account        Google n'a rendu aucun compte
//   google_token_empty       Google n'a pas rendu de jeton
//   google_unsupported       connexion Google indisponible sur cet appareil
//   google_auth_<code>       refus de Google (GoogleSignInExceptionCode)
//   firebase_<code>          refus de Firebase (FirebaseAuthException.code)
//   firebase_token_empty     Firebase n'a pas rendu de jeton
//   server_<statut>          refus de notre serveur (statut HTTP)
//   server_no_token          réponse 2xx du serveur sans jeton de session
//   api_timeout / api_no_network / api_error   l'appel n'a pas abouti
//   platform_<code>          erreur du système (PlatformException.code)
//   error_<Type>             autre exception (son type seulement)
//
// `--dart-define=PERF657=off` : rien n'est journalisé (656).
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import '../data/network/api_exception.dart';
import 'app_log655.dart';
import 'perf657.dart';

/// Cause courte : minuscules, chiffres, `_` et `-`, 31 caractères au plus
/// (le nettoyeur du journal prend une suite de 32 caractères pour un jeton).
String cleanCause657(String raw) {
  var c = raw.toLowerCase().replaceAll(RegExp(r'[^a-z0-9_-]'), '_');
  c = c.replaceAll(RegExp(r'_+'), '_');
  if (c.isEmpty) return 'unknown';
  return c.length > 31 ? c.substring(0, 31) : c;
}

/// Cause d'un échec de connexion sociale, d'après l'exception. Pure.
String signInCause657(Object e) {
  if (e is SignInWithAppleAuthorizationException) {
    return cleanCause657('apple_auth_${e.code.name}');
  }
  if (e is GoogleSignInException) {
    return cleanCause657('google_auth_${e.code.name}');
  }
  if (e is FirebaseAuthException) return cleanCause657('firebase_${e.code}');
  if (e is ApiException) {
    final s = e.statusCode;
    return s == null ? 'api_error' : 'server_$s';
  }
  if (e is ApiTimeoutException) return 'api_timeout';
  if (e is NetworkUnreachableException) return 'api_no_network';
  if (e is PlatformException) return cleanCause657('platform_${e.code}');
  return cleanCause657('error_${e.runtimeType}');
}

/// Statut HTTP à joindre à l'événement (refus du serveur seulement).
int? signInStatus657(Object e) => e is ApiException ? e.statusCode : null;

/// Journalise l'échec. [provider] : `apple` ou `google`.
void logSignIn657(String provider, String cause, {int? status}) {
  if (!Perf657.on) return;
  try {
    AppLog655.signInFailed657(provider, cleanCause657(cause), status: status);
  } catch (_) {/* le journal ne casse jamais la connexion */}
}
