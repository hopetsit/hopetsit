// 667 (PAM, 17/12/2026) — ACCÈS EN COURS (Daniel, 16/12 : « abonnement visible
// dès le Profil »). Une seule lecture de `GET /users/me/benefits` pour la ligne
// « Boutique et abonnements » des 3 profils et pour « Mes abonnements ».
//
// Deux formes acceptées :
//   1. `accesses: [{key, origin, daysLeft, endsAt}]` — jours ET origine donnés
//      par le serveur : la seule forme qui dit offert / essai / acheté ;
//   2. les dates de fin d'aujourd'hui (`premiumExpiry`, `pawFollowExpiry`…) :
//      les jours restants viennent de la date de fin du SERVEUR, l'origine
//      reste inconnue et n'est donc pas écrite.
// Jamais une date ni une origine inventée.
import 'package:get/get.dart';

/// Du plus complet au moins complet.
const List<String> kAccessOrder667 = <String>['premium', 'family', 'pawfollow', 'pawspot', 'boost', 'mapboost'];

class Access667 {
  const Access667({required this.key, this.origin = '', this.daysLeft, this.endsAt});

  /// 'premium' | 'family' | 'pawfollow' | 'pawspot' | 'boost' | 'mapboost'.
  final String key;

  /// 'gift' | 'trial' | 'paid' | '' (le serveur n'est pas certain : mois payé
  /// puis cadeau, membre d'une famille, boosts… on ne dit alors rien).
  final String origin;

  /// null = le serveur ne donne pas de fin (accès de l'équipe).
  final int? daysLeft;
  final DateTime? endsAt;

  /// Noms de marque : jamais traduits.
  String get name => const <String, String>{
        'premium': 'Paw Premium',
        'family': 'PawFamily',
        'pawfollow': 'PawFollow',
        'pawspot': 'PawSpot',
        'boost': 'PawBoost',
        'mapboost': 'PawSpot Boost',
      }[key]!;

  /// « Paw Premium offert » ; le nom seul si l'origine est inconnue.
  String get title => origin.isEmpty ? name : 'dz667_ac_$origin'.tr.replaceAll('@name', name);

  /// « encore 84 jours » ; '' si le serveur ne donne pas de fin.
  String get left {
    final int? n = daysLeft;
    if (n == null) return '';
    if (n > 3650) return 'dz667_ac_ever'.tr;
    // Le serveur compte au moins 1 : la fin est aujourd'hui = « dernier jour ».
    final DateTime? e = endsAt;
    final DateTime t = DateTime.now();
    final bool today = e != null && e.year == t.year && e.month == t.month && e.day == t.day;
    if (n <= 0 || (n == 1 && today)) return 'dz667_ac_last'.tr;
    if (n == 1) return 'dz667_ac_left1'.tr;
    return 'dz667_ac_left'.tr.replaceAll('@n', '$n');
  }
}

DateTime? _date(dynamic v) => v == null ? null : DateTime.tryParse(v.toString())?.toLocal();

/// Accès actifs, du plus complet au moins complet. [now] : pour les tests.
List<Access667> accesses667(Map<String, dynamic>? b, {DateTime? now}) {
  if (b == null) return const <Access667>[];
  final DateTime t = now ?? DateTime.now();
  final List<Access667> out = <Access667>[];
  final dynamic given = b['accesses'];
  if (given is List) {
    for (final dynamic e in given) {
      if (e is! Map) continue;
      final String key = (e['key'] ?? '').toString();
      if (!kAccessOrder667.contains(key)) continue;
      final String o = (e['origin'] ?? '').toString();
      final dynamic d = e['daysLeft'];
      final end = _date(e['endsAt']);
      if (end != null && !end.isAfter(t)) continue;
      out.add(Access667(
        key: key,
        origin: const <String>['gift', 'trial', 'paid'].contains(o) ? o : '',
        daysLeft: d is num ? d.toInt() : null,
        endsAt: end,
      ));
    }
  } else {
    void add(String key, String field, {String? flag}) {
      final DateTime? end = _date(b[field]);
      if (end != null && end.isAfter(t)) {
        out.add(Access667(key: key, daysLeft: (end.difference(t).inMilliseconds / Duration.millisecondsPerDay).ceil(), endsAt: end));
      } else if (end == null && flag != null && b[flag] == true) {
        out.add(Access667(key: key)); // actif, sans date de fin côté serveur
      }
    }

    add('premium', 'premiumExpiry', flag: 'premiumActive');
    add('family', 'familyExpiry', flag: 'familyActive');
    add('pawfollow', 'pawFollowExpiry', flag: 'pawFollowActive');
    add('pawspot', 'pawspotExpiry', flag: 'pawspotActive');
    add('boost', 'boostExpiry');
    add('mapboost', 'mapBoostExpiry');
  }
  out.sort((a, c) => kAccessOrder667.indexOf(a.key).compareTo(kAccessOrder667.indexOf(c.key)));
  return out;
}

/// « Paw Premium offert · encore 84 jours · + 1 autre » ; '' sans accès.
String accessLine667(List<Access667> all) {
  if (all.isEmpty) return '';
  final Access667 a = all.first;
  final int more = all.length - 1;
  return <String>[
    a.title,
    if (a.left.isNotEmpty) a.left,
    // Espaces insécables : « + 1 autre » passe à la ligne en entier.
    if (more == 1)
      'dz667_ac_more1'.tr.replaceAll(' ', '\u00a0')
    else if (more > 1)
      'dz667_ac_more'.tr.replaceAll('@n', '$more').replaceAll(' ', '\u00a0'),
  ].join(' · ');
}
