// 668 — lieux sans nom propre (parc, plage, point d'eau…) : le serveur garde un
// nom générique anglais (« Dog park »), et un lieu de rencontre arrive dans la
// langue de celui qui l'a choisi. Écrits ici dans la langue de l'app. Un vrai
// nom (« Parc Monceau ») n'est jamais touché.
import 'package:get/get.dart';

const Map<String, String> _seed668 = <String, String>{
  'veterinary clinic': 'poi_vet',
  'pet shop': 'poi_shop',
  'pet grooming': 'poi_groomer',
  'dog park': 'poi_park',
  'dog-friendly beach': 'poi_beach',
  'drinking water point': 'poi_water',
  'dog trainer': 'poi_trainer',
  'pet-friendly hotel': 'poi_hotel',
  'pet-friendly restaurant': 'poi_restaurant',
};

String placeName668(String raw) {
  final String t = raw.trim().toLowerCase();
  if (t.isEmpty) return raw;
  String? key = _seed668[t];
  if (key == null) {
    for (final Map<String, String> lang in Get.translations.values) {
      for (final String k in _seed668.values) {
        if (lang[k]?.toLowerCase() == t) key = k;
      }
      if (key != null) break;
    }
  }
  if (key == null) return raw;
  final String out = key.tr;
  return out == key ? raw : out;
}
