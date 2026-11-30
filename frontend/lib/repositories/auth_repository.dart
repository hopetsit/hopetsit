import 'package:hopetsit/data/network/api_client.dart';
import 'package:flutter/foundation.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';

/// Handles authentication-related API interactions.
class AuthRepository {
  AuthRepository(this._apiClient);

  final ApiClient _apiClient;

  /// v575 — vrai quand une session existe (jeton sécurisé ou miroir
  /// GetStorage). Permet d'envoyer `Authorization` seulement quand il y en a
  /// un : `requiresAuth: true` sans jeton lève une `ApiException`.
  bool _hasSession() {
    try {
      final t = SecureTokenStore.currentToken();
      return t != null && t.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  /// Performs login with email and password and returns the server response.
  Future<Map<String, dynamic>> login({
    required String email,
    required String password,
    String? role,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authLogin,
      // v425 — `role` optionnel : pour un email multi-rôles (ex. déjà sitter
      // puis inscrit promeneur), force la connexion sur CE rôle au lieu de
      // l'ordre fixe owner>sitter>walker du backend.
      body: {
        'email': email,
        'password': password,
        if (role != null && role.isNotEmpty) 'role': role,
      },
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected login response.', details: response);
  }

  /// v23.1.254 — Refresh à expiration glissante (confort total).
  /// Envoie le token actuel (requiresAuth) et reçoit un token frais 365j.
  /// Appelé silencieusement au démarrage / resume pour que l'utilisateur
  /// actif ne voie jamais "Session expirée".
  Future<Map<String, dynamic>> refresh() async {
    final response = await _apiClient.post(
      ApiEndpoints.authRefresh,
      requiresAuth: true,
    );
    if (response is Map<String, dynamic>) {
      return response;
    }
    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }
    throw ApiException('Unexpected refresh response.', details: response);
  }

  /// Creates a new account for either owners or sitters.
  Future<Map<String, dynamic>> signup({
    required String role,
    required Map<String, dynamic> user,
    // 1711 (NEO) — preuve « e-mail d'abord » (POST /auth/email-first/check) :
    // le compte naît vérifié, aucun code n'est envoyé après.
    String? emailProof,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authSignup,
      body: {
        'role': role,
        'user': user,
        if (emailProof != null && emailProof.isNotEmpty) 'emailProof': emailProof,
      },
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected signup response.', details: response);
  }

  /// 1711 (NEO) — « e-mail d'abord » : demande l'envoi du code à 6 chiffres.
  /// Réponses 200 : `{ ok, sent, retryAfter }`, `{ suggestion }` (domaine mal
  /// tapé, rien envoyé) ou `{ exists: true }` (compte vérifié déjà existant).
  /// 404 = serveur pas encore à jour (l'appelant retombe sur l'ancien parcours).
  Future<Map<String, dynamic>> emailFirstSend({
    required String email,
    required String lang,
    // 649 — « publier d'abord » : un compte déjà vérifié reçoit quand même
    // son code (il prouve sa boîte et publie sur son compte).
    bool allowExisting = false,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authEmailFirstSend,
      body: {
        'email': email,
        'lang': lang,
        if (allowExisting) 'allowExisting': true,
      },
    );
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected email-first send response.', details: response);
  }

  /// 1711 (NEO) — vérifie le code ; succès : `{ emailProof, expiresIn }`.
  Future<Map<String, dynamic>> emailFirstCheck({
    required String email,
    required String code,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authEmailFirstCheck,
      body: {'email': email, 'code': code},
    );
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected email-first check response.', details: response);
  }

  /// 650 (PAM) — « publier d'abord » : le jeton Firebase de Google / Apple
  /// prouve la boîte à la place du code. Succès :
  /// `{ email, emailProof, expiresIn, name, provider }`. Rien n'est créé.
  /// 404 = serveur pas encore à jour (l'appelant retombe sur la connexion).
  Future<Map<String, dynamic>> emailFirstSocial({
    required String idToken,
    required String lang,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authEmailFirstSocial,
      body: {'idToken': idToken, 'lang': lang},
    );
    if (response is Map) return Map<String, dynamic>.from(response);
    throw ApiException('Unexpected email-first social response.', details: response);
  }

  /// Verifies the OTP code for email verification.
  Future<Map<String, dynamic>> verifyCode({
    required String email,
    required String code,
    // v565 — rôle qui vient de s'inscrire : le serveur émet le jeton pour CE
    // rôle (avant : premier rôle trouvé, owner > sitter > walker).
    String? role,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authVerify,
      queryParameters: {'email': email},
      body: {'code': code, if (role != null && role.isNotEmpty) 'role': role},
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException('Unexpected verify code response.', details: response);
  }

  /// Resends the verification code to the specified email.
  Future<Map<String, dynamic>> resendVerificationCode({
    required String email,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authResendVerification,
      queryParameters: {'email': email},
      body: null, // Empty body as per API spec
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected resend verification response.',
      details: response,
    );
  }

  /// Chooses services for the user (pet owner or pet sitter).
  /// Accepts an array of service strings.
  ///
  /// v575 — P1-5 : une même adresse e-mail peut porter jusqu'à 3 documents
  /// (propriétaire / gardien / promeneur). Sans indication de rôle, le serveur
  /// renvoyait TOUJOURS le document propriétaire : un prestataire cochait ses
  /// services et ils partaient sur son profil propriétaire. On envoie donc
  /// [role] (le rôle de l'écran) et, quand une session existe, le jeton — dont
  /// le rôle fait foi côté serveur. Sans session (fin d'inscription), on ne
  /// pose pas d'en-tête `Authorization` : `requiresAuth: true` lèverait.
  Future<Map<String, dynamic>> chooseService({
    required String email,
    required List<String> services,
    String? role,
  }) async {
    final hasToken = _hasSession();
    final response = await _apiClient.post(
      ApiEndpoints.authChooseService,
      queryParameters: {'email': email},
      body: {
        'service': services,
        if (role != null && role.isNotEmpty) 'role': role,
      },
      requiresAuth: hasToken,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected choose service response.',
      details: response,
    );
  }

  /// Changes the user's password.
  Future<Map<String, dynamic>> changePassword({
    required String newPassword,
    required String confirmPassword,
  }) async {
    final response = await _apiClient.put(
      ApiEndpoints.authChangePassword,
      body: {'newPassword': newPassword, 'confirmPassword': confirmPassword},
      requiresAuth: true,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected change password response.',
      details: response,
    );
  }

  /// Requests an OTP for password reset.
  Future<Map<String, dynamic>> requestForgotPasswordOTP({
    required String email,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authForgotPassword,
      queryParameters: null,
      body: {'email': email},
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected forgot password response.',
      details: response,
    );
  }

  /// Verifies the OTP for password reset.
  Future<Map<String, dynamic>> verifyForgotPasswordOTP({
    required String email,
    required String otp,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authVerifyOtp,
      body: {'email': email, 'code': otp},
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected verify forgot password response.',
      details: response,
    );
  }

  /// Resets the user's password using email, OTP, and new password.
  Future<Map<String, dynamic>> resetPassword({
    required String email,
    required String otp,
    required String newPassword,
    required String confirmPassword,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.authResetPassword,
      queryParameters: null,
      body: {'email': email, 'code': otp, 'newPassword': newPassword},
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected reset password response.',
      details: response,
    );
  }

  /// Sends an existing Firebase ID token to backend for Google auth.
  /// Optionally include a `role` (e.g. 'owner' or 'sitter') when creating a new user.
  Future<Map<String, dynamic>> googleSignInWithIdToken({
    required String idToken,
    String? role,
    // v565 audit-inscription — profil de création (nom Apple, ville, GPS,
    // pays, langue) : lu par le serveur uniquement pour un NOUVEAU compte.
    Map<String, dynamic>? user,
  }) async {
    final body = <String, dynamic>{'idToken': idToken};
    if (user != null && user.isNotEmpty) body['user'] = user;
    if (role != null && role.isNotEmpty) {
      body['role'] = role;
      debugPrint(
        '[HOPETSIT] Google sign-in API: Including role=$role in request body',
      );
    } else {
      debugPrint('[HOPETSIT] Google sign-in API: No role provided');
    }

    final response = await _apiClient.post(
      ApiEndpoints.authGoogleSignIn,
      body: body,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected Google sign in response.',
      details: response,
    );
  }

  /// Sends an existing Firebase ID token to backend for Apple auth.
  /// Optionally include a `role` (e.g. 'owner' or 'sitter') when creating a new user.
  /// Same params as Google sign in.
  Future<Map<String, dynamic>> appleSignInWithIdToken({
    required String idToken,
    String? role,
    // v565 audit-inscription — profil de création (nom Apple, ville, GPS,
    // pays, langue) : lu par le serveur uniquement pour un NOUVEAU compte.
    Map<String, dynamic>? user,
  }) async {
    final body = <String, dynamic>{'idToken': idToken};
    if (user != null && user.isNotEmpty) body['user'] = user;
    if (role != null && role.isNotEmpty) {
      body['role'] = role;
    }

    final response = await _apiClient.post(
      ApiEndpoints.authAppleSignIn,
      body: body,
    );

    if (response is Map<String, dynamic>) {
      return response;
    }

    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }

    throw ApiException(
      'Unexpected Apple sign in response.',
      details: response,
    );
  }
}
