// 657 — PawMap : décisions PURES du démarrage (testées sans carte).
import 'dart:math' as math;

/// La carte charge-t-elle ses données et lance-t-elle ses minuteries dès son
/// montage ? Oui si l'interrupteur est coupé (656), si elle est visible
/// (onglet affiché, ou écran hors du menu), si un lien / une notification /
/// un autre écran l'attend, ou si ma Balade est en cours. Sinon elle attend
/// sa première ouverture.
bool pawMapStartsNow657({
  required bool perfOn,
  required bool tabVisible,
  required bool requested,
  required bool walkOn,
}) {
  if (!perfOn) return true;
  return tabVisible || requested || walkOn;
}

/// En dessous, le centre « n'a pas bougé » entre le premier lot de lectures
/// et l'arrivée de la position (les lectures portent sur des kilomètres).
const double kPawMapSameCenterMeters657 = 250;

/// Le second lot de lectures du démarrage est-il utile ?
bool pawMapSecondReload657({required bool perfOn, required double movedMeters}) {
  if (!perfOn) return true;
  return movedMeters >= kPawMapSameCenterMeters657;
}

/// Distance à vol d'oiseau, en mètres (haversine).
double pawMapMeters657(double lat1, double lng1, double lat2, double lng2) {
  const double r = 6371000;
  double rad(double d) => d * math.pi / 180;
  final double dLat = rad(lat2 - lat1);
  final double dLng = rad(lng2 - lng1);
  final double a = math.sin(dLat / 2) * math.sin(dLat / 2) +
      math.cos(rad(lat1)) *
          math.cos(rad(lat2)) *
          math.sin(dLng / 2) *
          math.sin(dLng / 2);
  return 2 * r * math.asin(math.min(1, math.sqrt(a)));
}
