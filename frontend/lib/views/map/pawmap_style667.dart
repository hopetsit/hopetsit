// 667 (PAM, 17/12/2026) — STYLES GOOGLE MAPS aux couleurs HoPetSit.
//
// Daniel (17/12) : « garde Google Maps et donne-lui l'identité visuelle
// HoPetSit, c'est le design qu'on change surtout ». Le moteur, la clé, le logo
// Google et les mentions légales ne changent pas : seulement le JSON de style
// que le SDK accepte déjà (`GoogleMap.style`). Le satellite (hybride) ignore ce
// style : ses photos ne sont jamais recolorées.
//
// Jour : crème, rues blanc chaud, parcs verts, eau bleue, textes bruns.
// Nuit : brun, rues brun clair, parcs vert profond, eau bleu nuit, textes pêche.
// Aucun gris : toutes les teintes ont une dominante. Les lieux commerciaux de
// Google (leurs pastilles grises) sont masqués : la PawMap a ses propres lieux.

/// Couleurs du plan de jour, relues par les tests et les planches.
class PawMapDay667 {
  PawMapDay667._();
  static const String land = '#f5e9da';
  static const String block = '#f1e2d0';
  static const String road = '#fffcf2';
  static const String roadEdge = '#ecd8c3';
  static const String highway = '#ffe6bd';
  static const String park = '#bce6b6';
  static const String nature = '#dcebbf';
  static const String water = '#96d8ef';
  static const String text = '#7a5a43';
  static const String waterText = '#216188';
  static const String parkText = '#2f6b3a';
}

/// Couleurs du plan de nuit.
class PawMapNight667 {
  PawMapNight667._();
  static const String land = '#38241f';
  static const String block = '#301d18';
  static const String road = '#5c4036';
  static const String roadEdge = '#2c1a15';
  static const String highway = '#7a5140';
  static const String park = '#1f4d3d';
  static const String nature = '#2c4a33';
  static const String water = '#194965';
  static const String text = '#e0c1ad';
  static const String waterText = '#addff6';
  static const String parkText = '#a9dcbc';
}

String _style({
  required String land,
  required String block,
  required String road,
  required String roadEdge,
  required String highway,
  required String park,
  required String nature,
  required String water,
  required String text,
  required String waterText,
  required String parkText,
}) =>
    '''
[
  {"elementType":"geometry","stylers":[{"color":"$land"}]},
  {"elementType":"labels.text.fill","stylers":[{"color":"$text"}]},
  {"elementType":"labels.text.stroke","stylers":[{"color":"$land"},{"weight":3}]},
  {"featureType":"administrative","elementType":"geometry.stroke","stylers":[{"color":"$roadEdge"}]},
  {"featureType":"administrative.land_parcel","stylers":[{"visibility":"off"}]},
  {"featureType":"landscape","elementType":"geometry.fill","stylers":[{"color":"$land"}]},
  {"featureType":"landscape.man_made","elementType":"geometry.fill","stylers":[{"color":"$block"}]},
  {"featureType":"landscape.man_made","elementType":"geometry.stroke","stylers":[{"color":"$roadEdge"}]},
  {"featureType":"landscape.natural","elementType":"geometry.fill","stylers":[{"color":"$nature"}]},
  {"featureType":"poi","elementType":"geometry","stylers":[{"color":"$block"}]},
  {"featureType":"poi","elementType":"labels.icon","stylers":[{"visibility":"off"}]},
  {"featureType":"poi.business","elementType":"labels","stylers":[{"visibility":"off"}]},
  {"featureType":"poi.park","elementType":"geometry.fill","stylers":[{"color":"$park"}]},
  {"featureType":"poi.park","elementType":"labels.text.fill","stylers":[{"color":"$parkText"}]},
  {"featureType":"poi.sports_complex","elementType":"geometry.fill","stylers":[{"color":"$nature"}]},
  {"featureType":"road","elementType":"geometry.fill","stylers":[{"color":"$road"}]},
  {"featureType":"road","elementType":"geometry.stroke","stylers":[{"color":"$roadEdge"}]},
  {"featureType":"road","elementType":"labels.icon","stylers":[{"visibility":"off"}]},
  {"featureType":"road.highway","elementType":"geometry.fill","stylers":[{"color":"$highway"}]},
  {"featureType":"transit","elementType":"geometry","stylers":[{"color":"$roadEdge"}]},
  {"featureType":"transit","elementType":"labels.icon","stylers":[{"visibility":"off"}]},
  {"featureType":"water","elementType":"geometry.fill","stylers":[{"color":"$water"}]},
  {"featureType":"water","elementType":"labels.text.fill","stylers":[{"color":"$waterText"}]},
  {"featureType":"water","elementType":"labels.text.stroke","stylers":[{"color":"$water"}]}
]
''';

/// Plan de JOUR.
final String kPawMapDayStyle667 = _style(
  land: PawMapDay667.land,
  block: PawMapDay667.block,
  road: PawMapDay667.road,
  roadEdge: PawMapDay667.roadEdge,
  highway: PawMapDay667.highway,
  park: PawMapDay667.park,
  nature: PawMapDay667.nature,
  water: PawMapDay667.water,
  text: PawMapDay667.text,
  waterText: PawMapDay667.waterText,
  parkText: PawMapDay667.parkText,
);

/// Plan de NUIT.
final String kPawMapNightStyle667 = _style(
  land: PawMapNight667.land,
  block: PawMapNight667.block,
  road: PawMapNight667.road,
  roadEdge: PawMapNight667.roadEdge,
  highway: PawMapNight667.highway,
  park: PawMapNight667.park,
  nature: PawMapNight667.nature,
  water: PawMapNight667.water,
  text: PawMapNight667.text,
  waterText: PawMapNight667.waterText,
  parkText: PawMapNight667.parkText,
);
