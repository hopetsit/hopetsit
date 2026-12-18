import 'package:hopetsit/utils/app_constants.dart';

/// Central place for API environment configuration.
class ApiConfig {
  ApiConfig._();

  /// Base URLs for each environment.
  static const String _devBaseUrl =
      'https://hopetsit-backend.onrender.com';

  //  static const String _devBaseUrl = 'https://petinsta-backend.onrender.com';
  // static const String _localBaseUrl = 'http://localhost:5000';
  static const String _prodBaseUrl = 'https://api.hopetsit.com';

  /// Timeout durations for HTTP calls.
  static const Duration connectTimeout = Duration(seconds: 10);
  static const Duration receiveTimeout = Duration(seconds: 30);

  /// Sprint 8 step 9 — API version path suffix. The backend mounts routes
  /// under /api/v1 (canonical) and keeps the root mount for 6-month backwards
  /// compatibility. We always hit the versioned path from the client.
  static const String _apiPrefix = '/api/v1';

  /// Returns the environment-aware base URL, including the API version prefix.
  /// Set useLocalhost to true to use localhost:5000 for local development.
  /// v593 — banc d'essai LOCAL uniquement : `--dart-define=HPS_API_ROOT=http://…`
  /// (jamais utilisé par les versions publiées, qui ne le définissent pas).
  static const String _rigRoot = String.fromEnvironment('HPS_API_ROOT');

  /// 667 — vrai sur le banc d'essai local.
  static bool get isRig667 => _rigRoot.isNotEmpty;

  /// Lot 8 (contrôle ZOE P3 n°15) — tests : une adresse qui n'existe pas
  /// (`.invalid`), posée par `test/flutter_test_config.dart`. Jamais la
  /// vraie API depuis un test. Toujours null dans l'app.
  static String? testRoot;

  static String get baseUrl {
    final t = testRoot;
    if (t != null) return '$t$_apiPrefix';
    if (_rigRoot.isNotEmpty) return '$_rigRoot$_apiPrefix';
    final root = AppConstants.isDevelopment ? _devBaseUrl : _prodBaseUrl;
    return '$root$_apiPrefix';
  }

  /// Root URL without the version prefix (for legacy endpoints only — e.g. /webhooks).
  static String get rootUrl {
    final t = testRoot;
    if (t != null) return t;
    if (_rigRoot.isNotEmpty) return _rigRoot;
    return AppConstants.isDevelopment ? _devBaseUrl : _prodBaseUrl;
  }
}
