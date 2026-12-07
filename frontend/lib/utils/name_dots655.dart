import 'package:get/get.dart';

// 655 (BOB, 06/12) — avant le paiement d'une réservation, le serveur envoie
// l'autre partie en « Prénom X. » (nom complet après paiement). Une phrase qui
// se termine par le nom (« Tu ne peux plus écrire à {name}. ») donnerait
// « Nora L.. » : on ramène « initiale + .. » à un seul point. Seul cas visé :
// UNE majuscule isolée suivie d'exactement deux points (jamais « ... »). Pure.
final RegExp _initialDots655 = RegExp(r'(?<![\p{L}\p{N}.])(\p{Lu})\.\.(?!\.)', unicode: true);

String nameDots655(String s) {
  s = masked655(s);
  if (!s.contains('..')) return s;
  return s.replaceAllMapped(_initialDots655, (m) => '${m[1]}.');
}

// 655e (BOB, 06/12) — avant paiement, le serveur remplace un téléphone, un
// e-mail, un lien ou une adresse écrits dans un texte libre par « [MASQUÉ] »
// (en français, quelle que soit la langue). L'écran le dit dans la langue de
// l'utilisateur, sans crochets ni majuscules criardes. Pure (hors langue).
const String kMaskedToken655 = '[MASQUÉ]';

String masked655(String s) {
  if (!s.contains(kMaskedToken655)) return s;
  final String word = 'lot10_masked'.tr;
  final String label = word == 'lot10_masked' ? '(coordonnées masquées)' : word;
  // Plusieurs masques d'affilée (« [MASQUÉ] [MASQUÉ] ») : un seul libellé.
  return s
      .replaceAll(RegExp(r'\[MASQUÉ\](?:[\s,;/]*\[MASQUÉ\])+'), kMaskedToken655)
      .replaceAll(kMaskedToken655, label);
}
