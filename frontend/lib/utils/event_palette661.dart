// 661 (PAM, 10/12/2026) — PROPOSITION de code couleur par type d'événement
// (idée de Daniel, 09/12 : « pour mieux se repérer »). NON APPLIQUÉE dans les
// écrans : la planche (`~/Downloads/HoPetSit_661_palette.png`, produite par
// `test/event_palette661_test.dart` avec EVENT661_SHOT=<dossier>) est montrée
// à Daniel d'abord.
//
// Règles tenues (vérifiées par le test) :
//   · une couleur + une icône + un MOT par famille, identiques pour le
//     propriétaire, le gardien et le promeneur (jamais la couleur seule) ;
//   · aucune teinte à moins de 20° des couleurs de profil, et un écart
//     perceptif (ΔE) d'au moins 30 (orange #C92A12 /
//     jaune propriétaire, vert #16A34A promeneur, bleu #2563EB gardien) ;
//   · contraste texte ≥ 4,5:1 (AA) sur blanc ET sur la teinte de fond, en
//     clair comme en sombre (carte sombre #2D1F1B) ;
//   · saturation ≥ 25 % (« zéro gris ») ;
//   · rose = confirmation (famille « Terminé / reçu »), jaune = état
//     « À faire » (pastille d'état, pas une famille : le jaune reste au
//     propriétaire et aux actions).
// Les paires les plus proches (cyan/sarcelle, prune/encre ; encre indigo à
// 21° du bleu gardien mais bien plus sombre) se distinguent par leur icône
// et leur mot.
import 'package:flutter/material.dart';

/// Les 8 familles d'événements, dans l'ordre du parcours.
enum EventKind661 {
  newRequest,
  application,
  priceOffer,
  payment,
  meeting,
  petReturn,
  message,
  done,
}

/// Style d'une famille : couleur (clair), couleur lisible en sombre, fond
/// teinté (clair / sombre), icône et clé de libellé (9 langues,
/// `cand655_i18n.dart`).
@immutable
class EventStyle661 {
  const EventStyle661({
    required this.color,
    required this.icon,
    required this.labelKey,
  });

  /// Teinte de base : texte et icône sur fond clair.
  final Color color;
  final IconData icon;
  final String labelKey;

  /// Texte / icône sur fond sombre : la teinte éclaircie de 45 % vers le blanc.
  Color get colorDark => Color.lerp(color, Colors.white, 0.45)!;

  /// Fond de pastille en clair (10 % de la teinte sur blanc).
  Color get tintLight => Color.lerp(Colors.white, color, 0.10)!;

  /// Fond de pastille en sombre (22 % de la teinte sur la carte sombre).
  Color get tintDark => Color.lerp(kEventCardDark661, color, 0.22)!;

  /// Couleur du texte selon le thème.
  Color on(Brightness b) => b == Brightness.dark ? colorDark : color;

  /// Fond selon le thème.
  Color tint(Brightness b) => b == Brightness.dark ? tintDark : tintLight;
}

/// Carte sombre de l'app (`AppColors.cardDark`), recopiée pour garder ce
/// fichier pur (tests sans contexte).
const Color kEventCardDark661 = Color(0xFF2D1F1B);

/// La palette proposée.
const Map<EventKind661, EventStyle661> kEventPalette661 = <EventKind661, EventStyle661>{
  EventKind661.newRequest: EventStyle661(
    color: Color(0xFF0E7490), // cyan
    icon: Icons.campaign_rounded,
    labelKey: 'event661_new_request',
  ),
  EventKind661.application: EventStyle661(
    color: Color(0xFF6D28D9), // violet
    icon: Icons.how_to_reg_rounded,
    labelKey: 'event661_application',
  ),
  EventKind661.priceOffer: EventStyle661(
    color: Color(0xFFA21CAF), // fuchsia
    icon: Icons.price_change_rounded,
    labelKey: 'event661_price_offer',
  ),
  EventKind661.payment: EventStyle661(
    color: Color(0xFF3F6212), // olive
    icon: Icons.credit_card_rounded,
    labelKey: 'event661_payment',
  ),
  EventKind661.meeting: EventStyle661(
    color: Color(0xFF0F766E), // sarcelle
    icon: Icons.vpn_key_rounded,
    labelKey: 'event661_meeting',
  ),
  EventKind661.petReturn: EventStyle661(
    color: Color(0xFF581C87), // prune
    icon: Icons.home_rounded,
    labelKey: 'event661_pet_return',
  ),
  EventKind661.message: EventStyle661(
    color: Color(0xFF312E81), // encre indigo
    icon: Icons.chat_bubble_rounded,
    labelKey: 'event661_message',
  ),
  EventKind661.done: EventStyle661(
    color: Color(0xFFBE185D), // rose = confirmation
    icon: Icons.task_alt_rounded,
    labelKey: 'event661_done',
  ),
};

/// États transverses (une petite pastille à côté de la famille) :
/// jaune « À faire », rose « Confirmé ».
const EventStyle661 kEventStateAction661 = EventStyle661(
  color: Color(0xFF92400E), // texte ambre foncé sur fond jaune
  icon: Icons.pending_actions_rounded,
  labelKey: 'event661_state_action',
);

const EventStyle661 kEventStateConfirmed661 = EventStyle661(
  color: Color(0xFFBE185D),
  icon: Icons.check_circle_rounded,
  labelKey: 'event661_state_confirmed',
);

/// Fond jaune de l'état « À faire » (clair / sombre).
const Color kEventActionYellowLight661 = Color(0xFFFEF3C7);
const Color kEventActionYellowDark661 = Color(0xFF3A2C0A);

/// Couleurs de profil à ne pas imiter (contrôlées par le test).
const List<Color> kProfileColors661 = <Color>[
  Color(0xFFC92A12), // propriétaire orange
  Color(0xFFF4C04A), // propriétaire jaune
  Color(0xFF16A34A), // promeneur
  Color(0xFF2563EB), // gardien
];

EventStyle661 eventStyle661(EventKind661 k) => kEventPalette661[k]!;
