// 677 (Daniel, 01/01/2027 : « Garde » partout, avec le LIEU à côté) — LE NOM DU SERVICE ET SON LIEU, une seule source.
//
//   le PROPRIÉTAIRE lit  « Garde · chez moi »  ou « Garde · chez le gardien » ;
//   le PRESTATAIRE lit   « Garde · chez toi »  ou « Garde · chez le propriétaire ».
//
// Règles (contrat_mots.md, B2 et D1 à D8) :
//   · le lieu ne s'écrit que s'il est SÛR : `at_sitter` l'est toujours ; `at_owner` est la valeur par défaut des
//     formulaires rapides, donc seulement quand le propriétaire l'a choisi (`placeChosen667`) ; sinon « Garde » seul.
//     Un champ absent du serveur se lit « pas choisi ». Une réservation : le serveur a déjà fait ce tri ;
//   · « qui lit » = le rôle de la personne DANS CE DOSSIER, jamais le profil ouvert dans l'app ;
//   · le lieu une seule fois par écran : s'il y a déjà une ligne « Lieu » ou la phrase « Tu gardes son chien chez toi »,
//     l'écran écrit le nom seul ([careNames677]) ;
//   · jamais de coupure à l'intérieur du lieu ;
//   · « Garde en journée » garde son nom et reçoit le lieu. Promenade et visite : leur nom, sans lieu.
// Fonctions pures (hors `.tr`).
import 'package:get/get.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/utils/service_type_translator.dart';
import 'package:hopetsit/utils/slot663.dart' show kJoin663, kNbsp663, noBreak663;
import 'package:hopetsit/utils/ux651.dart' show serviceLabel651;

String _cap677(String s) => s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);

/// Service dont le nom dit déjà le lieu (« Nuit chez le gardien ») : rien à ajouter.
bool _namesPlace677(String s) => s.contains('overnight') || s.contains('boarding');

/// Le nom d'un service : « Garde », « Garde en journée », « Promenade »… '' si vide.
String careName677(String? serviceType) {
  final String one = serviceLabel651(serviceType);
  return one.isNotEmpty ? one : translateServiceType(serviceType);
}

/// Les noms d'une liste de services, sans doublon (`pet_sitting` et `house_sitting` disent tous les deux « Garde »).
String careNames677(Iterable<String> types, {String separator = ', '}) =>
    types.map(careName677).where((String s) => s.isNotEmpty).toSet().join(separator);

/// Le même texte, espaces ordinaires et sans joint invisible : pour une ligne trop étroite (voir `CareText677`).
String loosePlace677(String s) => s.replaceAll(kNbsp663, ' ').replaceAll(kJoin663, '');

/// Le lieu en minuscules, pour suivre un nom : « chez le gardien ». '' quand il n'est pas sûr, ou sans objet.
String carePlace677({
  required String? serviceType,
  required String? location,
  required bool chosen,
  required bool viewerIsOwner,
}) {
  if (serviceLocationFamily(serviceType) != ServiceLocationFamily.sitting) return '';
  switch ((location ?? '').trim().toLowerCase()) {
    case 'at_sitter':
    case 'sitters_home':
      return noBreak663((viewerIsOwner ? 'svc677_at_sitter' : 'svc677_at_yours').tr);
    case 'at_owner':
    case 'owners_home':
      return chosen ? noBreak663((viewerIsOwner ? 'svc677_at_mine' : 'svc677_at_owner').tr) : '';
    default:
      return '';
  }
}

/// « Garde · chez le gardien », ou « Garde » quand le lieu n'est pas sûr.
String careLabel677({
  required String? serviceType,
  required String? location,
  required bool chosen,
  required bool viewerIsOwner,
}) {
  final String name = careName677(serviceType);
  if (name.isEmpty || _namesPlace677((serviceType ?? '').toLowerCase())) return name;
  final String place =
      carePlace677(serviceType: serviceType, location: location, chosen: chosen, viewerIsOwner: viewerIsOwner);
  return place.isEmpty ? name : '$name · $place';
}

/// La ligne « Lieu » d'une fiche : « Chez moi », « Chez le propriétaire », « Point de rendez-vous · Parc Monceau ».
/// '' = ligne absente.
///
/// Garde et visite : selon qui lit. Promenade : textes d'avant, mais « chez le propriétaire » (`pickup`) est, comme
/// `at_owner`, une valeur par défaut : elle ne s'affirme que si elle a été choisie.
String carePlaceLine677({
  required String? serviceType,
  required String? location,
  required bool chosen,
  required bool viewerIsOwner,
  String? meetingPoint,
  bool meetingHidden = false,
}) {
  final ServiceLocationFamily? family = serviceLocationFamily(serviceType);
  final String raw = (location ?? '').trim().toLowerCase();
  // Une visite est toujours chez le propriétaire : rien à choisir.
  if (family == ServiceLocationFamily.visit && raw == 'at_owner') {
    return _cap677((viewerIsOwner ? 'svc677_at_mine' : 'svc677_at_owner').tr);
  }
  switch (raw) {
    case 'at_sitter':
    case 'sitters_home':
    case 'at_owner':
    case 'owners_home':
      // Service inconnu de l'appelant : la même règle que la garde.
      // Seul sur sa ligne : rien à retenir, une ligne trop étroite se coupe entre deux mots.
      return _cap677(loosePlace677(carePlace677(
        serviceType: family == null ? 'pet_sitting' : serviceType,
        location: raw,
        chosen: chosen,
        viewerIsOwner: viewerIsOwner,
      )));
    case 'pickup':
      if (!chosen) return '';
  }
  return serviceLocationDisplay(raw, meetingPoint: meetingPoint, meetingHidden: meetingHidden);
}

/// Le lieu d'une RÉSERVATION tel que le serveur le rend (déjà trié : null quand personne n'a choisi). Serveur muet :
/// `sitters_home` seulement ; `owners_home` est aussi posé d'office par une candidature, on ne l'affirme pas.
String bookingPlace677(BookingModel b) {
  final String loc = (b.serviceLocation ?? '').trim();
  if (loc.isNotEmpty) return loc;
  return (b.houseSittingVenue ?? '').trim().toLowerCase() == 'sitters_home' ? 'at_sitter' : '';
}

/// « Garde · chez toi » d'une réservation.
String careLabelOfBooking677(BookingModel b, {required bool viewerIsOwner}) => careLabel677(
      serviceType: b.serviceType,
      location: bookingPlace677(b),
      chosen: true,
      viewerIsOwner: viewerIsOwner,
    );

/// La ligne « Lieu » d'une réservation.
String carePlaceLineOfBooking677(BookingModel b, {required bool viewerIsOwner}) => carePlaceLine677(
      serviceType: b.serviceType,
      location: bookingPlace677(b),
      chosen: true,
      viewerIsOwner: viewerIsOwner,
      meetingPoint: b.meetingPoint,
      meetingHidden: b.meetingPointHidden655,
    );

/// L'animal sans nom : « ton animal » pour le propriétaire, « l'animal » pour le prestataire (ce n'est pas le sien).
String anyPet677({required bool isOwner}) => (isOwner ? 'bh0812_pet_fallback' : 'pet_any677').tr;
