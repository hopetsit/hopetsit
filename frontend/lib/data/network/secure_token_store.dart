// v23.1 part 125 — Phase 2 audit C4.
// Abstraction sur flutter_secure_storage pour le JWT et autres secrets
// sensibles. Au démarrage, on migre depuis GetStorage (où les anciens
// builds stockaient le token en clair) vers le keystore Android /
// Keychain iOS. La clé n'est pas effaçable par l'utilisateur ni par
// un backup Auto Backup (cf data_extraction_rules.xml côté manifest).

import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:get_storage/get_storage.dart';

import '../../utils/logger.dart';
import '../../utils/storage_keys.dart';

class SecureTokenStore {
  SecureTokenStore._();
  static final SecureTokenStore instance = SecureTokenStore._();

  static const _aOptions = AndroidOptions(
    encryptedSharedPreferences: true,
    // EncryptedSharedPreferences utilise AES-256-GCM avec une clé
    // dérivée par le KeyStore Android. Pas d'export hors device.
  );
  static const _iOptions = IOSOptions(
    accessibility: KeychainAccessibility.first_unlock_this_device,
    // Pas synchronisé via iCloud Keychain — token strictement local.
  );

  final FlutterSecureStorage _secure = const FlutterSecureStorage(
    aOptions: _aOptions,
    iOptions: _iOptions,
  );

  /// Cache mémoire pour éviter un read disque sur chaque appel api_client.
  /// Hydraté lors de [migrateFromLegacyIfNeeded] et invalidé par [clear].
  String? _cachedToken;
  bool _hydrated = false;

  /// Migration one-shot : déplace le token depuis GetStorage vers secure
  /// storage si présent. À appeler une fois au boot, après GetStorage.init.
  /// Idempotent — peut être appelée plusieurs fois sans effet de bord.
  Future<void> migrateFromLegacyIfNeeded() async {
    try {
      // 1) Si déjà un token dans le secure store, on s'en sert et on
      //    purge le legacy au cas où il traînerait encore.
      final secureToken = await _secure.read(key: StorageKeys.authToken);
      if (secureToken != null && secureToken.isNotEmpty) {
        _cachedToken = secureToken;
        _hydrated = true;
        _purgeLegacy();
        return;
      }

      // 2) Sinon, on tente de lire dans GetStorage (legacy).
      final legacy = GetStorage().read<String>(StorageKeys.authToken);
      if (legacy != null && legacy.isNotEmpty) {
        await _secure.write(key: StorageKeys.authToken, value: legacy);
        _cachedToken = legacy;
        _purgeLegacy();
        if (kDebugMode) {
          AppLogger.logInfo(
            'SecureTokenStore: migrated JWT from GetStorage to secure storage',
          );
        }
      }
      _hydrated = true;
    } catch (e, st) {
      // Lecture secure échoue parfois sur Android < 6 (rare) — on tolère.
      AppLogger.logError(
        'SecureTokenStore.migrateFromLegacyIfNeeded failed',
        error: e,
        stackTrace: st,
      );
      _hydrated = true;
    }
  }

  /// Synchrone, optimisé pour les appels api_client. Renvoie null si
  /// pas (encore) hydraté.
  String? get tokenSync => _hydrated ? _cachedToken : null;

  /// v546 — ACCÈS UNIQUE au jeton pour tout le code hors ApiClient.
  ///
  /// Bug Daniel « la photo de profil disparaît sur l'autre téléphone » :
  /// après la migration vers le stockage sécurisé, [_purgeLegacy] VIDE
  /// GetStorage — mais neuf endroits (ProfileController, SocketService,
  /// splash, live map, factures, rapport de visite…) lisaient encore le
  /// jeton dans GetStorage. Résultat au démarrage à froid : « pas de
  /// jeton » → profil jamais rechargé (silhouette à la place de la photo),
  /// sockets temps réel jamais connectés. Tout le monde passe désormais
  /// par ici : magasin sécurisé d'abord, ancien GetStorage en repli le
  /// temps d'une migration.
  static String? currentToken() =>
      instance.tokenSync ?? GetStorage().read<String>(StorageKeys.authToken);

  /// Lecture asynchrone, force une lecture disque si pas hydraté.
  Future<String?> readToken() async {
    if (_hydrated) return _cachedToken;
    final v = await _secure.read(key: StorageKeys.authToken);
    _cachedToken = v;
    _hydrated = true;
    return v;
  }

  Future<void> writeToken(String token) async {
    // v599 — FLO : sur un appareil neuf (émulateur Android tout juste créé,
    // Keystore/EncryptedSharedPreferences pas encore prêts), l'écriture
    // sécurisée peut lever une exception. Avant, elle remontait jusqu'à
    // login() et la connexion échouait (« Échec de l'inscription ») alors que
    // le serveur avait accepté — jusqu'à ce que le Keystore veuille bien.
    // On garde le jeton en mémoire et dans GetStorage (lu par currentToken())
    // pour que la connexion aboutisse ; la migration vers le stockage sécurisé
    // se refait au prochain démarrage (migrateFromLegacyIfNeeded).
    try {
      await _secure.write(key: StorageKeys.authToken, value: token);
      _cachedToken = token;
      _hydrated = true;
      _purgeLegacy();
    } catch (e, st) {
      AppLogger.logError(
        'SecureTokenStore.writeToken failed — fallback GetStorage',
        error: e,
        stackTrace: st,
      );
      _cachedToken = token;
      _hydrated = true;
      try {
        await GetStorage().write(StorageKeys.authToken, token);
      } catch (_) {/* ignore */}
    }
  }

  // ── 650 (PAM) — réinstallation sur iPhone ────────────────────────────
  //
  // Le trousseau d'iOS SURVIT à la désinstallation : une app réinstallée
  // rouvrait l'ancien compte, sans rien demander (téléphone prêté ou
  // revendu, et « installation neuve » jamais vraiment neuve). GetStorage,
  // lui, part avec l'app. Au tout premier lancement après une installation
  // (aucune trace de l'app dans GetStorage), le jeton du trousseau est donc
  // effacé AVANT d'être lu.
  //
  // Mise à jour d'une app déjà installée : une personne connectée a toujours
  // `user_role` (écrit à chaque connexion, réécrit par l'écran de démarrage)
  // → son jeton n'est JAMAIS touché ; une personne non connectée n'a pas de
  // jeton à perdre.
  static const String installSeenKey650 = 'install_seen_v650';

  /// Faut-il effacer le jeton du trousseau ? Pure.
  static bool shouldDropKeychain650({
    required bool isIOS,
    required bool installSeen,
    required bool hasRole,
    required bool hasProfile,
    required bool hasLoginHint,
    required bool hasLegacyToken,
  }) =>
      isIOS &&
      !installSeen &&
      !hasRole &&
      !hasProfile &&
      !hasLoginHint &&
      !hasLegacyToken;

  /// À appeler une fois au démarrage, après `GetStorage.init()` et AVANT
  /// [migrateFromLegacyIfNeeded]. Ne lève jamais.
  Future<bool> dropKeychainAfterReinstall650({bool? isIOS}) async {
    var dropped = false;
    try {
      final box = GetStorage();
      bool has(String k) {
        final v = box.read(k);
        if (v == null) return false;
        if (v is String) return v.isNotEmpty;
        return true;
      }

      final drop = shouldDropKeychain650(
        isIOS: isIOS ?? Platform.isIOS,
        installSeen: box.read(installSeenKey650) == true,
        hasRole: has(StorageKeys.userRole),
        hasProfile: has(StorageKeys.userProfile),
        hasLoginHint: has('last_login_hint'),
        hasLegacyToken: has(StorageKeys.authToken),
      );
      if (drop) {
        try {
          await _secure.delete(key: StorageKeys.authToken);
          dropped = true;
        } catch (e) {
          // Trousseau indisponible : on ne bloque jamais le démarrage.
          AppLogger.logWarning('650 : trousseau non effacé ($e)');
        }
      }
      await box.write(installSeenKey650, true);
    } catch (e) {
      AppLogger.logWarning('650 : contrôle de réinstallation ignoré ($e)');
    }
    return dropped;
  }

  /// 667 (essai iPhone, simulateur) — la déconnexion aboutit TOUJOURS : le
  /// jeton en mémoire et l'ancien GetStorage sont vidés d'abord ; si le
  /// trousseau refuse l'effacement (`PlatformException`), on le note au
  /// journal et on continue (avant : l'exception arrêtait la déconnexion).
  Future<void> clear() async {
    _cachedToken = null;
    _hydrated = true;
    _purgeLegacy();
    try {
      await _secure.delete(key: StorageKeys.authToken);
    } catch (e, st) {
      AppLogger.logError(
        'SecureTokenStore.clear: keychain delete failed — logout continues',
        error: e,
        stackTrace: st,
      );
    }
  }

  /// Vire le token legacy de GetStorage. Best-effort.
  void _purgeLegacy() {
    try {
      GetStorage().remove(StorageKeys.authToken);
    } catch (_) {/* ignore */}
  }
}
