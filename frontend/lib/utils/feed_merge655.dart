import 'package:hopetsit/models/post_model.dart';

/// ZOE 655 (06/12) — fil des demandes d'un gardien / promeneur, le même quel
/// que soit l'ordre d'arrivée des deux chargements.
///
/// * [serverFeed] : `/posts/requests`, filtré par le serveur (règle du 16/10 :
///   ni réservée, ni passée). C'est la référence dès qu'il est arrivé.
/// * [rawRequests] : demandes tirées de `/posts` (non filtrées). Avant l'arrivée
///   du fil serveur (ou s'il échoue), on garde l'ancien comportement : elles
///   seules. Ensuite, on n'en reprend que celles réservées pour MOI (le
///   propriétaire m'a choisi, paiement attendu) pour garder la carte
///   « … a retenu ta candidature ».
List<PostModel> mergeProviderFeed655({
  required List<PostModel>? serverFeed,
  required List<PostModel> rawRequests,
  required String? myId,
}) {
  if (serverFeed == null) return List<PostModel>.of(rawRequests);
  final out = List<PostModel>.of(serverFeed);
  final me = (myId ?? '').trim();
  if (me.isEmpty) return out;
  final seen = serverFeed.map((p) => p.id).toSet();
  for (final p in rawRequests) {
    final r = p.reservedBy;
    if (r == null || r.providerId != me || seen.contains(p.id)) continue;
    seen.add(p.id);
    out.add(p);
  }
  return out;
}
