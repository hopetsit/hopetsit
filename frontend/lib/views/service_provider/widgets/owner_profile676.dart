// 676 (points 7 et 33 de Daniel) — ce que la fiche d'un propriétaire doit dire : son vrai nom, tous ses animaux, depuis
// quand il est là. Fonctions pures (hors `.tr`), sans réseau.
import 'package:get/get.dart';
import 'package:intl/intl.dart';
import 'package:hopetsit/models/post_model.dart';

/// Le nom à montrer. Celui de l'écran qui ouvre la fiche, sauf s'il est vide, s'il n'est que le mot général
/// (« Utilisateur », lien d'ami) ou s'il est plus court que celui du serveur (« Camille » → « Camille D. »).
/// '' = on ne sait pas encore.
String ownerName676(String given, String server, {required String generic}) {
  final String g = given.trim();
  final String s = server.trim();
  if (g.isEmpty || g == generic.trim()) return s;
  return s.startsWith('$g ') ? s : g;
}

/// Tous les animaux, sans doublon : ceux de la demande d'abord, puis les autres du profil.
List<PostPet> ownerPets676(List<PostPet> ofRequest, List<PostPet> all) {
  String nameOf(PostPet p) => p.petName.trim().toLowerCase();
  return <PostPet>[
    ...ofRequest,
    for (final PostPet p in all)
      // Un animal de demande sans identifiant se reconnaît à son nom.
      if (!ofRequest.any((PostPet r) => r.id.isNotEmpty && p.id.isNotEmpty ? r.id == p.id : nameOf(r) == nameOf(p))) p,
  ];
}

/// « 1 animal », « 3 animaux », « 3 zwierzęta », « 5 zwierząt ».
String petsText676(int n, {String? lang}) {
  final String l = (lang ?? Get.locale?.languageCode ?? 'fr').toLowerCase();
  String key = n == 1 ? 'profil676_pets_one' : 'profil676_pets_many';
  if (l == 'pl' && n != 1) {
    final int d = n % 10, h = n % 100;
    if (d >= 2 && d <= 4 && !(h >= 12 && h <= 14)) key = 'profil676_pets_few';
  }
  return key.tr.replaceAll('{count}', '$n');
}

/// « Membre depuis mars 2026 » ; '' si la date est absente ou illisible.
String memberSince676(String? createdAt, {String? lang}) {
  final DateTime? d = DateTime.tryParse((createdAt ?? '').trim())?.toLocal();
  if (d == null) return '';
  final String l = (lang ?? Get.locale?.languageCode ?? 'fr').toLowerCase();
  String month;
  try {
    // Polonais : « od marca 2026 » (le mois se décline), pas « marzec ».
    month = l == 'pl' ? DateFormat('MMMM y', l).format(d) : DateFormat.yMMMM(l).format(d);
  } catch (_) {
    month = DateFormat.yMMMM('en').format(d);
  }
  return 'profil676_since'.tr.replaceAll('{date}', month);
}
