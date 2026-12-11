// 655 (PAM, lot 4 — contrat « retrouver ses profils », Daniel 05/12/2026).
//
// « si un propriétaire revient et veut re-regarder les 3 profils qui
// l'intéressaient le plus, ou les profils d'avant, que ce soit facile de les
// trouver ». Deux listes propres au propriétaire, stockées sur le serveur
// (partagées avec le site) :
//   · « Mes préférés » : le cœur « Garder » (GET /users/me/favorites?detail=1) ;
//   · « Vus récemment » : automatique (POST/GET /users/me/viewed-providers).
//
// Ici : la logique PURE (testée par test/ret655_test.dart) — lecture des
// réponses du serveur, choix de la candidature à ouvrir, filtre « Mes
// préférés », textes des prix. Aucun réseau, aucun widget.
import 'package:flutter/foundation.dart';

/// Interrupteur de l'app (`--dart-define=RET655=off` coupe tout le lot).
const String kRet655 = String.fromEnvironment('RET655', defaultValue: 'on');

class Ret655Flags {
  Ret655Flags._();
  static bool? _override;

  /// Lot 4 actif (cœurs, filtre, « Tes profils », « vus récemment »).
  static bool get on => _override ?? kRet655 != 'off';

  @visibleForTesting
  static set debugOn(bool? v) => _override = v;
}

// ───────────────────────────── mesure ─────────────────────────────
// Noms du contrat (préfixe `app_` côté app), même canal que `track654`.
const String kEvFavAdd655 = 'app_cand_favori_ajoute';
const String kEvFavRemove655 = 'app_cand_favori_retire';
const String kEvProfilesOpen655 = 'app_accueil_profils_ouvert';

/// Filtre de la feuille (site : `cand_filtre_preferes` / `cand_filtre_tous`).
const String kEvFilterFav655 = 'app_cand_filtre_preferes';
const String kEvFilterAll655 = 'app_cand_filtre_tous';

/// Une candidature EN COURS du prestataire sur une demande du propriétaire.
@immutable
class RetCandidacy655 {
  const RetCandidacy655({
    required this.applicationId,
    required this.postId,
    required this.total,
    required this.currency,
    required this.status,
  });

  final String applicationId;
  final String postId;

  /// `null` = prix « à venir » (`pricing.stale` côté serveur).
  final double? total;
  final String currency;
  final String status;

  static RetCandidacy655? tryParse(dynamic raw) {
    if (raw is! Map) return null;
    final String app = (raw['applicationId'] ?? '').toString().trim();
    final String post = (raw['postId'] ?? '').toString().trim();
    if (app.isEmpty || post.isEmpty) return null;
    final dynamic t = raw['total'];
    final double? total = t is num
        ? t.toDouble()
        : (t is String ? double.tryParse(t) : null);
    return RetCandidacy655(
      applicationId: app,
      postId: post,
      total: (total != null && total > 0) ? total : null,
      currency: (raw['currency'] ?? 'EUR').toString().trim().isEmpty
          ? 'EUR'
          : (raw['currency'] ?? 'EUR').toString().trim().toUpperCase(),
      status: (raw['status'] ?? '').toString().trim().toLowerCase(),
    );
  }
}

/// Un profil retrouvé (préféré ou vu récemment) : la carte publique du
/// prestataire (jamais d'e-mail, de téléphone ni de position) + ses
/// candidatures en cours sur MES demandes.
@immutable
class RetProfile655 {
  const RetProfile655({
    required this.id,
    required this.role,
    required this.firstName,
    required this.name,
    required this.avatarUrl,
    required this.city,
    required this.rating,
    required this.reviewsCount,
    required this.identityVerified,
    required this.video,
    required this.candidacies,
    this.at,
  });

  final String id;

  /// `sitter` | `walker`.
  final String role;
  final String firstName;
  final String name;
  final String avatarUrl;
  final String city;
  final double rating;
  final int reviewsCount;
  final bool identityVerified;

  /// `presentationVideo655` brut (lu par `PresentationVideo655.tryParse`).
  final Map<String, dynamic>? video;
  final List<RetCandidacy655> candidacies;

  /// `addedAt` (préféré) ou `viewedAt` (vu récemment).
  final DateTime? at;

  bool get isWalker => role == 'walker';

  /// Prénom affiché (jamais vide).
  String get displayFirst {
    final f = firstName.trim();
    if (f.isNotEmpty) return f;
    final n = name.trim();
    return n.isEmpty ? '?' : n.split(' ').first;
  }

  /// Entrée `{ providerId, providerRole, addedAt|viewedAt, provider, candidacies }`.
  /// `null` quand la carte manque (prestataire supprimé ou masqué). Pure.
  static RetProfile655? tryParse(dynamic raw) {
    if (raw is! Map) return null;
    final dynamic p = raw['provider'];
    if (p is! Map) return null;
    final String id = (p['id'] ?? raw['providerId'] ?? '').toString().trim();
    String role = (p['role'] ?? raw['providerRole'] ?? '').toString().trim().toLowerCase();
    if (id.isEmpty) return null;
    if (role != 'walker') role = 'sitter';
    final dynamic av = p['avatar'];
    final String avatar = av is Map
        ? (av['url'] ?? '').toString().trim()
        : (av is String ? av.trim() : '');
    final dynamic r = p['rating'];
    final dynamic rc = p['reviewsCount'];
    final dynamic vid = p['presentationVideo655'];
    final List<RetCandidacy655> cands = <RetCandidacy655>[
      if (raw['candidacies'] is List)
        for (final c in raw['candidacies'] as List)
          if (RetCandidacy655.tryParse(c) case final RetCandidacy655 x) x,
    ];
    final String at = (raw['viewedAt'] ?? raw['addedAt'] ?? '').toString();
    return RetProfile655(
      id: id,
      role: role,
      firstName: (p['firstName'] ?? '').toString().trim(),
      name: (p['name'] ?? '').toString().trim(),
      avatarUrl: avatar,
      city: (p['city'] ?? '').toString().trim(),
      rating: r is num ? r.toDouble() : (double.tryParse('${r ?? ''}') ?? 0),
      reviewsCount: rc is num ? rc.toInt() : (int.tryParse('${rc ?? ''}') ?? 0),
      identityVerified: p['identityVerified'] == true,
      video: vid is Map ? Map<String, dynamic>.from(vid) : null,
      candidacies: cands,
      at: DateTime.tryParse(at),
    );
  }

  /// La candidature à ouvrir d'un appui : la première « pending », sinon la
  /// première de la liste, sinon `null` (→ le profil). Pure.
  RetCandidacy655? get openCandidacy {
    for (final c in candidacies) {
      if (c.status == 'pending') return c;
    }
    return candidacies.isEmpty ? null : candidacies.first;
  }
}

/// Lit `{ favorites: [...] }` ou `{ viewed: [...] }` : entrées sans carte
/// omises, doublons d'id retirés (le premier gagne). Pure.
List<RetProfile655> parseRetList655(dynamic body, String key) {
  if (body is! Map) return const <RetProfile655>[];
  final dynamic list = body[key];
  if (list is! List) return const <RetProfile655>[];
  final seen = <String>{};
  final out = <RetProfile655>[];
  for (final e in list) {
    final p = RetProfile655.tryParse(e);
    if (p == null || !seen.add(p.id)) continue;
    out.add(p);
  }
  return out;
}

/// Préférés : les plus récemment gardés d'abord (le serveur les rend dans
/// l'ordre d'ajout). Pure.
List<RetProfile655> sortFavorites655(List<RetProfile655> list) {
  final copy = List<RetProfile655>.of(list);
  copy.sort((a, b) {
    final da = a.at, db = b.at;
    if (da == null && db == null) return 0;
    if (da == null) return 1;
    if (db == null) return -1;
    return db.compareTo(da);
  });
  return copy;
}

/// Filtre de la feuille des candidats.
enum CandFilter655 { all, favorites }

/// Candidats visibles selon le filtre : « Tous » ne retire rien. Pure.
List<T> applyCandFilter655<T>(
  List<T> list,
  CandFilter655 filter,
  bool Function(T) isFavorite,
) {
  if (filter == CandFilter655.all) return list;
  return list.where(isFavorite).toList();
}

/// Le filtre se montre dès qu'il y a un candidat (comme le site). Pure.
bool showCandFilter655({required int count}) => count > 0;

/// Prix d'une vignette « Tes profils » : `''` sans candidature, la clé
/// « Tarif à venir » quand le total est inconnu, sinon le total sans les
/// centimes quand ils valent 0. [format] = `CurrencyHelper.format`. Pure.
String retPrice655(
  RetCandidacy655? c, {
  required String soon,
  required String Function(String currency, double amount) format,
}) {
  if (c == null) return '';
  final t = c.total;
  if (t == null) return soon;
  return format(c.currency, t);
}

/// 657 — « Vus récemment » sans les profils déjà montrés dans « Mes
/// préférés » : un profil à la fois préféré et vu n'apparaît qu'une fois.
/// Pure ; l'ordre de [viewed] est conservé.
List<RetProfile655> viewedWithoutFavs657(
    Iterable<RetProfile655> viewed, Iterable<String> favoriteIds) {
  final Set<String> fav = favoriteIds.toSet();
  return viewed.where((RetProfile655 p) => !fav.contains(p.id)).toList();
}

// ───────────── 661 — « Vus récemment » : retirer, tout effacer, annuler ─────────────

/// Lit `{ removed: [ {providerId, providerRole, applicationId, viewedAt}, … ] }`
/// (réponse de DELETE /users/me/viewed-providers…). Toute autre forme (204
/// vide, ancien serveur) → liste vide. Pure.
List<Map<String, dynamic>> removedViewedEntries661(dynamic res) {
  if (res is! Map) return const <Map<String, dynamic>>[];
  final dynamic l = res['removed'];
  if (l is! List) return const <Map<String, dynamic>>[];
  final out = <Map<String, dynamic>>[];
  for (final e in l) {
    if (e is! Map) continue;
    final id = (e['providerId'] ?? '').toString().trim();
    if (id.isEmpty) continue;
    out.add(<String, dynamic>{
      'providerId': id,
      'providerRole': (e['providerRole'] ?? '').toString() == 'walker' ? 'walker' : 'sitter',
      if (e['applicationId'] != null) 'applicationId': e['applicationId'].toString(),
      if (e['viewedAt'] != null) 'viewedAt': e['viewedAt'].toString(),
    });
  }
  return out;
}

/// « Annuler » côté écran : remet les profils de [snapshot] qui manquent dans
/// [current], chacun à SA place (ordre de [snapshot]) ; les profils apparus
/// entre-temps (consultés à nouveau) restent en tête, sans doublon. Pure.
List<RetProfile655> reinsertViewed661(
    List<RetProfile655> current, List<RetProfile655> snapshot) {
  final snapIds = snapshot.map((p) => p.id).toSet();
  final fresh = current.where((p) => !snapIds.contains(p.id)).toList();
  final curById = <String, RetProfile655>{for (final p in current) p.id: p};
  return <RetProfile655>[
    ...fresh,
    for (final p in snapshot) curById[p.id] ?? p,
  ];
}
