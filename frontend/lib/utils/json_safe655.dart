// 655 (lot 8, contrôle ZOE P3 n°11) — lecture SÛRE d'un champ texte venu du
// serveur : `json['location'] as String?` plantait quand le serveur envoie un
// objet ({ city, coordinates… }), même piège pour address / city / avatar.
// Une chaîne reste telle quelle ; un objet donne son texte utile (url d'une
// photo, ville, adresse) ; un nombre devient du texte ; le reste → null.

/// Texte du champ, ou null. Pure.
String? jStrN655(dynamic v) {
  if (v == null) return null;
  if (v is String) return v;
  if (v is num || v is bool) return '$v';
  if (v is Map) {
    for (final k in const ['url', 'secure_url', 'city', 'address', 'label', 'name', 'formatted']) {
      final x = v[k];
      if (x is String && x.trim().isNotEmpty) return x;
    }
    return null;
  }
  return null;
}

/// Texte du champ, '' par défaut. Pure.
String jStr655(dynamic v) => jStrN655(v) ?? '';
