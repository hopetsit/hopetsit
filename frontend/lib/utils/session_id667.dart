import 'dart:convert';

import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/utils/storage_keys.dart';

/// 667 (15/12/2026, cas réel : une personne gardienne ET promeneuse) — après un changement de
/// profil, le profil gardé dans le téléphone peut encore porter l'identifiant de l'ANCIEN profil :
/// la carte « Top gardien » demandait alors un gardien avec un identifiant de promeneur (404).
/// L'identifiant de la session en cours est celui écrit dans le jeton de connexion.
String? idFromJwt667(String? token) {
  try {
    final parts = (token ?? '').split('.');
    if (parts.length != 3) return null;
    final map = jsonDecode(utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))));
    final id = map is Map ? (map['id'] ?? '').toString() : '';
    return RegExp(r'^[a-fA-F0-9]{24}$').hasMatch(id) ? id : null;
  } catch (_) {
    return null;
  }
}

/// 669 — rôle écrit dans le jeton (« owner », « sitter », « walker ») ; null = inconnu.
String? sessionRole669() {
  final String token = SecureTokenStore.currentToken() ?? '';
  try {
    final Object? m = jsonDecode(utf8.decode(base64Url.decode(base64Url.normalize(token.split('.')[1]))));
    final String r = m is Map ? (m['role'] ?? '').toString() : '';
    return const <String>{'owner', 'sitter', 'walker'}.contains(r) ? r : null;
  } catch (_) {
    return null;
  }
}

/// Identifiant du profil connecté : jeton d'abord, profil gardé en secours.
String sessionId667() {
  final box = GetStorage();
  final stored = box.read<Map<String, dynamic>>(StorageKeys.userProfile);
  final token = box.read(StorageKeys.authToken);
  return idFromJwt667(token is String ? token : null) ?? (stored?['id']?.toString() ?? '');
}
