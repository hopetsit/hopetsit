import 'package:hopetsit/widgets/status0912.dart' show G662; // 663 (D4)
import 'package:hopetsit/widgets/hps_banner670.dart';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/utils/server_error_message.dart';

class CustomSnackbar {
  static Map<String, String>? _reverseValueToKey;
  static Map<String, String>? _normalizedValueToKey;
  static const List<(String, String)> _backendKeywordRules = <(String, String)>[
    ('account suspended', 'blocked664_body'), // 664
    ('account banned', 'blocked664_body'),
    ('failed to switch role', 'auth_role_switch_failed'),
    ('switch role failed', 'auth_role_switch_failed'),
    ('unable to switch role', 'auth_role_switch_failed'),
    ('role switched', 'auth_role_switched'),
    ('switched to', 'auth_role_switched_message'),
    ('failed to send request', 'request_send_failed'),
    ('unable to send request', 'request_send_failed'),
    ('request sent successfully', 'request_send_success'),
    ('application accepted successfully', 'sitter_application_accept_success'),
    ('application rejected successfully', 'sitter_application_reject_success'),
    ('reservation request published successfully', 'publish_request_success'),
  ];

  static String _normalizeMessage(String value) {
    var out = value.trim().toLowerCase();

    // Remove common backend prefixes that wrap the actual message.
    const prefixes = <String>[
      'error:',
      'exception:',
      'api error:',
      'bad request:',
      'unauthorized:',
      'forbidden:',
      'not found:',
      'validation error:',
      'failed:',
    ];
    for (final prefix in prefixes) {
      if (out.startsWith(prefix)) {
        out = out.substring(prefix.length).trim();
        break;
      }
    }

    // Remove punctuation noise and collapse spaces for resilient matching.
    out = out.replaceAll(RegExp(r'[^a-z0-9\s]'), ' ');
    out = out.replaceAll(RegExp(r'\s+'), ' ').trim();
    return out;
  }

  static Map<String, String> _buildReverseValueToKeyMap() {
    final reverse = <String, String>{};
    final all = AppTranslations().keys;
    for (final localeMap in all.values) {
      for (final entry in localeMap.entries) {
        final key = entry.key;
        final value = entry.value;
        if (value.isEmpty) continue;
        // Keep first-seen mapping for stability when values collide.
        reverse.putIfAbsent(value, () => key);
      }
    }
    return reverse;
  }

  static Map<String, String> _buildNormalizedValueToKeyMap() {
    final normalized = <String, String>{};
    // Backend errors are generally in English, so normalize from en_US source.
    final en = AppTranslations().keys['en_US'] ?? <String, String>{};
    for (final entry in en.entries) {
      final key = entry.key;
      final value = entry.value;
      if (value.isEmpty) continue;
      final n = _normalizeMessage(value);
      if (n.isEmpty) continue;
      normalized.putIfAbsent(n, () => key);
    }
    return normalized;
  }

  // 657 (raccord 5) — le MESSAGE affiché passe par [Units657.text] : un
  // texte fixe qui cite une distance (« … à moins de 100 km ») sort en miles
  // pour l'app en anglais aux États-Unis ; partout ailleurs, inchangé.
  // Affichage seulement : le journal garde les clés (snackLogText655).
  static String _t(String value) {
    if (value.isEmpty) return value;

    // Standard path: caller passed translation key.
    final fromKey = value.tr;
    if (fromKey != value) return fromKey;

    // Compatibility path: caller may have passed already-translated text.
    // Map value back to key, then translate to current locale.
    _reverseValueToKey ??= _buildReverseValueToKeyMap();
    final mappedKey = _reverseValueToKey![value];
    if (mappedKey != null) {
      return mappedKey.tr;
    }

    // Backend message compatibility: normalize and map to known keys.
    _normalizedValueToKey ??= _buildNormalizedValueToKeyMap();
    final normalized = _normalizeMessage(value);
    final normalizedKey = _normalizedValueToKey![normalized];
    if (normalizedKey != null) {
      return normalizedKey.tr;
    }

    for (final (keyword, key) in _backendKeywordRules) {
      if (normalized.contains(keyword)) {
        return key.tr;
      }
    }

    // 667 (ZOE) — texte TECHNIQUE (« Request failed (500) », `ApiException(…)`,
    // page HTML du serveur, exception réseau) : jamais à l'écran, la phrase
    // simple et traduite à la place (utils/server_error_message.dart).
    final String? rawKey = rawErrorKey667(value);
    if (rawKey != null) return rawKey.tr;

    // Fallback: keep runtime/backend messages unchanged.
    return value;
  }

  // v18.9.4 — debounce pour bloquer la duplication de popups quand l'user
  // tape 5 fois sur un bouton qui rate. Avant, 5 taps = 5 snackbars empilés.
  //
  // v575 — audit P2-6 « bandeaux avalés » : le rate-limit global de 600 ms
  // supprimait AUSSI un bandeau au message DIFFÉRENT. Un succès suivi d'un
  // avertissement (ou deux erreurs distinctes) dans la même demi-seconde →
  // le second disparaissait sans laisser de trace, alors qu'il portait
  // l'information utile. On ne déduplique plus que le couple
  // (titre, message) IDENTIQUE, dans une fenêtre de 3 s.
  static String? _lastKey;
  static DateTime? _lastShowAt;

  static bool _shouldSuppress(String title, String message) {
    final now = DateTime.now();
    final key = '$title|$message';
    if (_lastShowAt != null && key == _lastKey) {
      final delta = now.difference(_lastShowAt!).inMilliseconds;
      if (delta < 3000) {
        return true;
      }
    }
    _lastKey = key;
    _lastShowAt = now;
    return false;
  }

  /// v575 — exposé pour les tests : même fonction que celle appelée par les
  /// 4 méthodes publiques. `debugResetBannerDedupe()` remet l'état à zéro.
  @visibleForTesting
  static bool debugShouldSuppress(String title, String message) =>
      _shouldSuppress(title, message);

  @visibleForTesting
  static void debugResetBannerDedupe() {
    _lastKey = null;
    _lastShowAt = null;
  }

  // v567 — POLISH « bannière iOS » : les 4 méthodes publiques sont inchangées
  // (~670 call sites), seul le rendu change. On n'utilise plus
  // awesome_snackbar_content (gros bloc vert foncé à blobs qui se superposait
  // à la bannière système Android) mais une carte flottante posée dans
  // l'Overlay racine : SafeArea, fond blanc (ou #1D1D1F en sombre), coins 18,
  // pastille de couleur, barre de progression, glisser vers le haut pour
  // fermer, haptique. Aucun BuildContext requis (les appels viennent surtout
  // de contrôleurs) et tout est encapsulé dans un try/catch silencieux.
  // La machinerie historique (_t, _shouldSuppress) est préservée telle quelle.

  /// [cause] (657, raccord 6c) : facultatif — un code court
  /// (`booking_not_found`) ou l'exception qui a mené au bandeau. Jointe à
  /// l'événement `ERROR_SHOWN` (contrat 657 §3.1 : 80 caractères au plus,
  /// jamais de donnée personnelle — une exception ne donne que son type, un
  /// texte libre devient « texte »). N'entre pas dans le message, qui garde
  /// les CLÉS de traduction (§3.2 : une ligne par message).
  static void showError({
    required String title,
    required String message,
    Object? cause,
    String actionLabel = '',
    VoidCallback? onAction,
  }) {
    if (_shouldSuppress(title, message) && HpsBanner670.busy671) return; // 671 — un échec répété se redit s'il n'est plus à l'écran
    // 655 — journal de l'app : toute erreur MONTRÉE est enregistrée. Seules
    // les clés de traduction partent (jamais un texte libre, qui pourrait
    // contenir un prénom ou un message du serveur).
    AppLog655.error('ERROR_SHOWN',
        message: snackLogText655(title, message), cause: cause);
    _show(BannerKind670.error, title, message, actionLabel, onAction);
  }

  static void showSuccess({required String title, required String message, String actionLabel = '', VoidCallback? onAction}) {
    if (_shouldSuppress(title, message) && HpsBanner670.busy671) return; // 671 — un échec répété se redit s'il n'est plus à l'écran
    _show(BannerKind670.success, title, message, actionLabel, onAction);
  }

  static void showWarning({required String title, required String message, String actionLabel = '', VoidCallback? onAction}) {
    if (_shouldSuppress(title, message) && HpsBanner670.busy671) return; // 671 — un échec répété se redit s'il n'est plus à l'écran
    _show(BannerKind670.warning, title, message, actionLabel, onAction);
  }

  /// 670 — bonne nouvelle (rose, cœur) : un gain, un cadeau, une personne qui répond.
  static void showNews({required String title, required String message, String actionLabel = '', VoidCallback? onAction}) {
    if (_shouldSuppress(title, message) && HpsBanner670.busy671) return; // 671 — un échec répété se redit s'il n'est plus à l'écran
    _show(BannerKind670.news, title, message, actionLabel, onAction);
  }

  static final RegExp _success670 = RegExp(r'^common_success$');

  /// Textes traduits, puis LE bandeau commun (widgets/hps_banner670.dart). « Succès » ou « Erreur » seuls ne disent rien :
  /// quand le détail existe, c'est lui le titre.
  static void _show(BannerKind670 kind, String title, String message, String actionLabel, VoidCallback? onAction) {
    final String t = _t(title);
    final String m = Units657.text(_t(message)).trim();
    final bool empty = m.isNotEmpty && m.length <= 90 && (_success670.hasMatch(title) || t == 'common_success'.tr || t == 'common_error'.tr);
    HpsBanner670.push(BannerEvent670(
        kind: kind, title: empty ? m : t, body: empty ? '' : m, actionLabel: actionLabel, onAction: onAction));
  }

  /// v22.5 — info toast (blue ⓘ). Used for hints like multi-role detected.
  static void showInfo({required String title, required String message, String actionLabel = '', VoidCallback? onAction}) {
    if (_shouldSuppress(title, message) && HpsBanner670.busy671) return; // 671 — un échec répété se redit s'il n'est plus à l'écran
    _show(BannerKind670.info, title, message, actionLabel, onAction);
  }
}

/// 663 (D4) — fond clair d'un bandeau : ton très pâle du profil (écart des canaux ≥ 14), jamais blanc.
Color snackSurface663(BuildContext context) => G662.surface(context);
