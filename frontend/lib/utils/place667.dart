// 667 (14/12/2026, Daniel : « Tu gardes son chien chez elle » / « Le chien vient
// chez toi ») — LIEU DE LA GARDE en une phrase, vue par le gardien.
//
// Deux règles :
//  · le prénom, jamais « chez elle / chez lui » : on ne devine pas le genre ;
//  · on n'AFFIRME un lieu que si le propriétaire l'a vraiment choisi
//    (`placeChosen667` du serveur). Les formulaires rapides enregistrent « chez
//    le propriétaire » sans poser la question : on écrit alors « à voir
//    ensemble ». « Chez le gardien » n'est jamais une valeur par défaut du serveur.
import 'package:get/get.dart';
import 'package:hopetsit/utils/service_location587.dart';

/// L'animal dans la phrase : « son chien », « son chat », « son animal »,
/// « ses animaux ». [types] = `dog`, `cat`… ; [count] = nombre d'animaux. Pure.
String placePetKey667(List<String> types, int count) {
  if (count > 1) return 'place667_pets';
  final t = types.isEmpty ? '' : types.first.trim().toLowerCase();
  if (t == 'dog' || t == 'chien') return 'place667_dog';
  if (t == 'cat' || t == 'chat') return 'place667_cat';
  return 'place667_pet';
}

/// La phrase, ou '' (lieu inconnu, point de rendez-vous). Pure, hors traductions.
String placeSentence667({
  required String? serviceType,
  required String? serviceLocation,
  required bool chosen,
  required String ownerFirst,
  List<String> petTypes = const <String>[],
  int petCount = 1,
}) {
  final family = serviceLocationFamily(serviceType);
  if (family == null) return '';
  final raw = (serviceLocation ?? '').trim().toLowerCase();
  final name = ownerFirst.trim();
  // 667 (maquettes v2) — promenade : « Départ de chez Camille », seulement quand
  // le propriétaire a vraiment choisi la prise en charge chez lui. Un point de
  // rendez-vous reste dit ailleurs (masqué avant la réservation).
  if (family == ServiceLocationFamily.walk) {
    if (raw != 'pickup' || !chosen || name.isEmpty) return '';
    return 'place667_walk_pickup'.tr.replaceAll('{name}', name);
  }
  final String key;
  if (family == ServiceLocationFamily.visit) {
    key = 'place667_visit';
  } else if (raw == 'at_sitter') {
    key = 'place667_sitter';
  } else if (raw == 'both') {
    key = 'place667_both';
  } else if (raw == 'at_owner' && chosen) {
    key = 'place667_owner';
  } else {
    key = 'place667_ask';
  }
  // Sans prénom : le libellé neutre, jamais une phrase trouée.
  if (name.isEmpty && key != 'place667_sitter') {
    return key == 'place667_owner' || key == 'place667_visit'
        ? 'svc587_show_at_owner'.tr
        : 'svc587_show_both'.tr;
  }
  return key.tr
      .replaceAll('{pet}', placePetKey667(petTypes, petCount).tr)
      .replaceAll('{name}', name);
}
