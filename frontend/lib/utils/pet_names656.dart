// 656 — UN seul format pour deux animaux : « Mia et Lou » (clé `lot10_two`,
// 9 langues), jamais « Mia & Lou ».
// D'où venait le « & » : quand l'app n'envoie pas de prénom, le serveur écrit
// lui-même `petName` d'une candidature avec les prénoms de la demande, joints
// par « & » pour deux animaux (applicationController, build 651) — et la
// réservation recopie ce texte. L'app, elle, écrit « Mia et Lou »
// (petLine655, bookingPetNames655). On remet donc ce texte au format de
// l'app À LA LECTURE ; rien ne change en base ni dans ce qui est envoyé.
import 'package:get/get.dart';

/// « Mia & Lou » → « Mia et Lou » (localisé). Tout autre texte est rendu tel
/// quel : un seul prénom, une liste à virgules, plusieurs « & ».
String petNamesDisplay656(String raw) {
  final String t = raw.trim();
  final List<String> parts = t.split(' & ');
  if (parts.length != 2 || t.contains(',')) return raw;
  final String a = parts[0].trim();
  final String b = parts[1].trim();
  if (a.isEmpty || b.isEmpty) return raw;
  final String tpl = 'lot10_two'.tr;
  // Traductions non chargées (tests) : on ne touche à rien.
  if (tpl == 'lot10_two' || !tpl.contains('{a}') || !tpl.contains('{b}')) {
    return raw;
  }
  return tpl.replaceAll('{a}', a).replaceAll('{b}', b);
}
