// 667 — LIEU PUBLIC d'une rencontre : propositions autour de la demande et
// sélecteur sur la carte.
//
// Les lieux viennent de la PawMap (`GET /map-pois/nearby`, parcs d'abord). Le
// sélecteur est un écran À PART : il réutilise le moteur de carte, les couleurs
// et les pastilles de la PawMap sans y toucher.
//
// Jamais d'adresse privée proposée toute seule : un point choisi à la main
// s'écrit « rue, ville » SANS numéro.
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:get/get.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/map_poi_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/map/pawmap_style667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart' show PawMapLegend;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show RoundButton667;
import 'package:hopetsit/widgets/ui661.dart';

@immutable
class MeetPlace667 {
  const MeetPlace667({required this.label, this.lat, this.lng, this.category = '', this.km});
  final String label;
  final double? lat;
  final double? lng;
  final String category;

  /// Distance au point de départ de la recherche.
  final double? km;
}

typedef MeetOrigin667 = ({double lat, double lng});

double _km(double la1, double lo1, double la2, double lo2) {
  double rad(double d) => d * math.pi / 180;
  final double a = math.pow(math.sin(rad(la2 - la1) / 2), 2) +
      math.cos(rad(la1)) * math.cos(rad(la2)) * math.pow(math.sin(rad(lo2 - lo1) / 2), 2).toDouble();
  return 2 * 6371 * math.asin(math.min(1, math.sqrt(a)));
}

/// « 12 rue de Lévis » → « rue de Lévis » ; « Carrer Nou, 12 » → « Carrer
/// Nou » ; « 123 Main St » → « Main St ». Pure.
String streetNoNumber667(String street) => street
    .trim()
    .replaceFirst(RegExp(r'^\d+\s*(bis|ter|[a-zA-Z])?[\s,]+(?=\D)'), '')
    .replaceFirst(RegExp(r'[\s,]+\d+\s*(bis|ter|[a-zA-Z])?$'), '')
    .trim();

/// Catégories d'un lieu PUBLIC où l'on se retrouve (jamais un vétérinaire).
const List<String> kMeetCategories667 = <String>[
  PoiCategories.park,
  PoiCategories.restaurant,
  PoiCategories.beach,
];

// ── 667 (18/12, Daniel : « quand on écrit, ça sélectionne le bon endroit ») ─────────────────────────────────
// Le serveur ne sait pas chercher par nom (`GET /map-pois/nearby` : lat, lng, maxDistance, category) : la
// liste des lieux publics proches, déjà chargée, est filtrée sur l'appareil. Rien d'autre n'est proposé : jamais
// une adresse privée, jamais un numéro de rue.

const Map<String, String> _fold667 = <String, String>{
  'à': 'a', 'á': 'a', 'â': 'a', 'ä': 'a', 'ã': 'a', 'å': 'a', 'ą': 'a', 'æ': 'ae',
  'ç': 'c', 'ć': 'c', 'č': 'c', 'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e', 'ę': 'e', 'ě': 'e',
  'í': 'i', 'ì': 'i', 'î': 'i', 'ï': 'i', 'ł': 'l', 'ñ': 'n', 'ń': 'n', 'ó': 'o', 'ò': 'o', 'ô': 'o',
  'ö': 'o', 'õ': 'o', 'ø': 'o', 'œ': 'oe', 'ś': 's', 'š': 's', 'ß': 'ss', 'ú': 'u', 'ù': 'u', 'û': 'u',
  'ü': 'u', 'ý': 'y', 'ÿ': 'y', 'ź': 'z', 'ż': 'z', 'ž': 'z', '’': "'", '-': ' ',
};

/// « Parc de la Tête d’Or » → « parc de la tete d'or ». Sans accents ni majuscules, espaces réduits. Pure.
String meetFold667(String s) {
  final StringBuffer b = StringBuffer();
  for (final int r in s.toLowerCase().runes) {
    final String c = String.fromCharCode(r);
    b.write(_fold667[c] ?? c);
  }
  return b.toString().replaceAll(RegExp(r'\s+'), ' ').trim();
}

/// Lieux dont le nom contient [typed] (dès 2 lettres), le plus proche d'abord, [max] au plus. Pure.
List<MeetPlace667> meetSuggest667(List<MeetPlace667> pool, String typed, {int max = 5}) {
  final String q = meetFold667(typed);
  if (q.length < 2) return const <MeetPlace667>[];
  final List<MeetPlace667> hit = <MeetPlace667>[
    for (final MeetPlace667 p in pool)
      if (p.lat != null && p.lng != null && meetFold667(p.label).contains(q)) p,
  ]..sort((MeetPlace667 a, MeetPlace667 b) {
      final int k = (a.km ?? 999).compareTo(b.km ?? 999);
      if (k != 0) return k;
      // À distance égale : le nom qui COMMENCE par la frappe d'abord.
      final bool sa = meetFold667(a.label).startsWith(q);
      final bool sb = meetFold667(b.label).startsWith(q);
      return sa == sb ? 0 : (sa ? -1 : 1);
    });
  return hit.take(max).toList();
}

/// Distance d'un lieu PUBLIC (position exacte, donc les mètres ont un sens) : « 400 m », « 1,2 km » ;
/// miles pour un compte américain (« 0.3 mi »). Pure (hors [Units657.imperial]).
String meetDistance667(double? km, {String? lang}) {
  if (km == null || km.isNaN || km < 0) return '';
  final String l = (lang ?? Get.locale?.languageCode ?? 'fr').toLowerCase();
  if (l == 'en' && Units657.imperial) {
    final String mi = Units657.miles(km < 0.17 ? 0.17 : km);
    return '$mi mi';
  }
  if (km < 1) {
    final int m = ((km * 1000) / 50).round() * 50;
    return '${m < 50 ? 50 : m} m';
  }
  return pawKm655(km, lang: l);
}

/// Icône de la catégorie d'un lieu (parc, café ou restaurant, plage).
IconData meetPlaceIcon667(String category) => switch (category) {
      PoiCategories.park => Icons.park_rounded,
      PoiCategories.restaurant => Icons.local_cafe_rounded,
      PoiCategories.beach => Icons.beach_access_rounded,
      _ => Icons.place_rounded,
    };

/// 676 (point 17) — vrai seulement si l'on SAIT qu'aucun animal n'est un chien. Espèce inconnue : faux, rien ne change.
/// Les « parcs » et « plages » de la PawMap sont des lieux POUR CHIENS (OpenStreetMap `dog_park`) : Max (un chat) s'est
/// vu proposer « Parc à chiens » deux fois le 22/12. Pure.
bool noDog676(Iterable<String> species) {
  final List<String> known = <String>[
    for (final String s in species)
      if (meetFold667(s).isNotEmpty) meetFold667(s),
  ];
  return known.isNotEmpty && !known.any((String s) => RegExp(r'dog|chien|perro|hund|\bcane\b|\bcao\b|\bpies\b|개|강아지|犬').hasMatch(s));
}

/// 676 — les lieux proposés d'office (les 3 pastilles, le 1er étant retenu) : sans chien, ni parc ni plage à chiens. Pure.
List<MeetPlace667> meetNear676(List<MeetPlace667> pool, {required bool noDog}) => <MeetPlace667>[
      for (final MeetPlace667 p in pool)
        if (!noDog || (p.category != PoiCategories.park && p.category != PoiCategories.beach)) p,
    ].take(3).toList();

class MeetPlaces667 {
  MeetPlaces667._();

  /// Test : remplace la lecture de la demande.
  @visibleForTesting
  static Future<PostModel?> Function(String? postId)? postOverride676;

  /// 676 — la demande, lue UNE fois pour le point de départ et l'espèce des animaux.
  static Future<PostModel?> post676(String? postId) async {
    if (postOverride676 != null) return postOverride676!(postId);
    if (postId == null || postId.isEmpty || !Get.isRegistered<PostRepository>()) return null;
    try {
      return await Get.find<PostRepository>().getPostById(postId);
    } catch (_) {
      return null;
    }
  }

  /// Espèces de la demande : les fiches des animaux, sinon les types écrits dans la demande. Pure.
  static List<String> speciesOf676(PostModel? p) {
    if (p == null) return const <String>[];
    final List<String> l = <String>[for (final PostPet x in p.pets) x.category];
    // Une fiche sans espèce : on ne sait pas.
    if (l.isNotEmpty && l.every((String s) => s.trim().isNotEmpty)) return l;
    return l.isEmpty ? p.animalTypes : const <String>[];
  }

  /// Test : remplace la lecture des lieux.
  @visibleForTesting
  static Future<List<MeetPlace667>> Function(MeetOrigin667 origin)? nearbyOverride;

  /// Test : remplace le point de départ.
  @visibleForTesting
  static Future<MeetOrigin667?> Function(String? postId)? originOverride;

  /// D'où chercher : le lieu de la demande, sinon la dernière position connue
  /// du téléphone (aucune autorisation n'est demandée ici).
  static Future<MeetOrigin667?> origin(String? postId, {PostModel? post}) async {
    if (originOverride != null) return originOverride!(postId);
    final double? la = post?.location?.lat;
    final double? lo = post?.location?.lng;
    if (la != null && lo != null && !(la == 0 && lo == 0)) return (lat: la, lng: lo);
    try {
      final LocationPermission perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.always || perm == LocationPermission.whileInUse) {
        final Position? p = await Geolocator.getLastKnownPosition();
        if (p != null) return (lat: p.latitude, lng: p.longitude);
      }
    } catch (_) {/* sans position : la personne écrit le lieu */}
    return null;
  }

  /// Lieux publics proches, le plus proche d'abord.
  static Future<List<MeetPlace667>> nearby(MeetOrigin667 o, {int limit = 12, List<String> categories = kMeetCategories667}) async {
    if (nearbyOverride != null) return nearbyOverride!(o);
    if (!Get.isRegistered<ApiClient>()) return const <MeetPlace667>[];
    final Map<String, MeetPlace667> out = <String, MeetPlace667>{};
    for (final String cat in categories) {
      try {
        final dynamic res = await Get.find<ApiClient>().get(
          '/map-pois/nearby',
          queryParameters: <String, String>{
            'lat': '${o.lat}',
            'lng': '${o.lng}',
            'maxDistance': '5000',
            'category': cat,
          },
          requiresAuth: true,
        );
        final List<dynamic> list = res is Map && res['pois'] is List ? res['pois'] as List : const <dynamic>[];
        for (final dynamic j in list) {
          if (j is! Map) continue;
          final MapPOI p = MapPOI.fromJson(Map<String, dynamic>.from(j));
          final String name = p.title.trim();
          if (name.isEmpty || (p.latitude == 0 && p.longitude == 0) || !kMeetCategories667.contains(p.category)) continue;
          final double km = _km(o.lat, o.lng, p.latitude, p.longitude);
          final String key = name.toLowerCase();
          if (out[key] == null || km < out[key]!.km!) {
            out[key] = MeetPlace667(label: name, lat: p.latitude, lng: p.longitude, category: p.category, km: km);
          }
        }
      } catch (_) {/* une catégorie muette ne bloque pas les autres */}
      if (out.length >= limit) break;
    }
    final List<MeetPlace667> l = out.values.toList()..sort((a, b) => (a.km ?? 99).compareTo(b.km ?? 99));
    return l.take(limit).toList();
  }

  /// Nom d'un point posé à la main : un lieu de la PawMap à moins de 80 m,
  /// sinon « rue, ville » sans numéro.
  static Future<String> labelOf(double lat, double lng, List<MeetPlace667> known) async {
    MeetPlace667? best;
    double bestKm = 0.08;
    for (final MeetPlace667 p in known) {
      if (p.lat == null || p.lng == null) continue;
      final double km = _km(lat, lng, p.lat!, p.lng!);
      if (km <= bestKm) {
        bestKm = km;
        best = p;
      }
    }
    if (best != null) return best.label;
    try {
      final Map<String, dynamic>? a = await LocationService().getAddressFromCoordinates(lat, lng);
      final String street = streetNoNumber667((a?['street'] ?? '').toString());
      final String city = (a?['city'] ?? '').toString().trim();
      return <String>[street, city].where((String s) => s.isNotEmpty).join(', ');
    } catch (_) {
      return '';
    }
  }
}

/// Ouvre le sélecteur ; null = fermé sans choisir.
Future<MeetPlace667?> pickMeetPlace667(
  BuildContext context, {
  required Color accent,
  MeetOrigin667? origin,
  MeetPlace667? current,
}) =>
    Navigator.of(context).push<MeetPlace667>(
      MaterialPageRoute<MeetPlace667>(
        settings: const RouteSettings(name: '/meet667_place'),
        builder: (_) => MeetPlacePicker667(accent: accent, origin: origin, current: current),
      ),
    );

class MeetPlacePicker667 extends StatefulWidget {
  const MeetPlacePicker667({super.key, required this.accent, this.origin, this.current});
  final Color accent;
  final MeetOrigin667? origin;
  final MeetPlace667? current;

  /// Test : la vue native de la carte n'existe pas dans `flutter test`.
  @visibleForTesting
  static Widget Function(BuildContext)? mapOverride;

  @override
  State<MeetPlacePicker667> createState() => _MeetPlacePicker667State();
}

class _MeetPlacePicker667State extends State<MeetPlacePicker667> {
  static const LatLng _fallback = LatLng(48.8566, 2.3522);

  GoogleMapController? _ctl;
  List<MeetPlace667> _places = const <MeetPlace667>[];
  bool _loading = true;
  MeetPlace667? _picked;
  late LatLng _center;
  int _seq = 0;

  /// Le mouvement vient d'un appui sur la liste : le nom est déjà connu.
  bool _fromList = false;

  @override
  void initState() {
    super.initState();
    _picked = widget.current;
    final MeetPlace667? c = widget.current;
    _center = (c?.lat != null && c?.lng != null)
        ? LatLng(c!.lat!, c.lng!)
        : (widget.origin == null ? _fallback : LatLng(widget.origin!.lat, widget.origin!.lng));
    unawaited(_load((lat: _center.latitude, lng: _center.longitude)));
  }

  Future<void> _load(MeetOrigin667 o) async {
    final List<MeetPlace667> l = await MeetPlaces667.nearby(o);
    if (!mounted) return;
    setState(() {
      _places = l;
      _loading = false;
    });
  }

  Future<void> _idle() async {
    if (_fromList) {
      _fromList = false;
      return;
    }
    final int s = ++_seq;
    final LatLng at = _center;
    final String label = await MeetPlaces667.labelOf(at.latitude, at.longitude, _places);
    if (!mounted || s != _seq) return;
    setState(() => _picked = label.isEmpty ? null : MeetPlace667(label: label, lat: at.latitude, lng: at.longitude));
  }

  void _choose(MeetPlace667 p) {
    _seq++;
    setState(() => _picked = p);
    if (p.lat != null && p.lng != null && _ctl != null) {
      _fromList = true;
      unawaited(_ctl!.animateCamera(CameraUpdate.newLatLngZoom(LatLng(p.lat!, p.lng!), 16)));
    }
  }

  Widget _map(BuildContext context) {
    if (MeetPlacePicker667.mapOverride != null) return MeetPlacePicker667.mapOverride!(context);
    return GoogleMap(
      initialCameraPosition: CameraPosition(target: _center, zoom: 14.5),
      style: D667.dark(context) ? kPawMapNightStyle667 : kPawMapDayStyle667,
      onMapCreated: (GoogleMapController c) => _ctl = c,
      onCameraMove: (CameraPosition p) => _center = p.target,
      onCameraIdle: () => unawaited(_idle()),
      myLocationButtonEnabled: false,
      zoomControlsEnabled: false,
      mapToolbarEnabled: false,
      compassEnabled: false,
      gestureRecognizers: <Factory<OneSequenceGestureRecognizer>>{
        Factory<OneSequenceGestureRecognizer>(EagerGestureRecognizer.new),
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final Color a = widget.accent;
    return Scaffold(
      key: const ValueKey<String>('meet667_place_screen'),
      backgroundColor: D667.page(context),
      body: Column(
        children: <Widget>[
          Expanded(
            flex: 5,
            child: Stack(
              fit: StackFit.expand,
              children: <Widget>[
                _map(context),
                // Le repère de Rex, pointe au centre de la carte.
                IgnorePointer(
                  child: Center(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 48),
                      child: Image.asset('assets/rex/rex.png', width: 48, height: 48, excludeFromSemantics: true),
                    ),
                  ),
                ),
                Positioned(
                  left: 12,
                  top: MediaQuery.paddingOf(context).top + 8,
                  child: RoundButton667(
                    key: const ValueKey<String>('meet667_place_back'),
                    icon: Icons.arrow_back_ios_new_rounded,
                    accent: a,
                    label: MaterialLocalizations.of(context).backButtonTooltip,
                    onTap: () => Navigator.of(context).maybePop(),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            flex: 6,
            child: Scope667(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                children: <Widget>[
                  Text('meet667_place_title'.tr, style: pop667(size: 20, color: D667.ink(context))),
                  const SizedBox(height: 4),
                  Text('meet667_place_safe'.tr, style: inter667(size: 13.5, color: D667.soft(context))),
                  const SizedBox(height: 14),
                  if (_loading)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 20),
                      child: Center(child: CircularProgressIndicator(strokeWidth: 2.4, color: a)),
                    )
                  else if (_places.isEmpty)
                    Text('meet667_place_none'.tr, style: inter667(size: 14, color: D667.soft(context)))
                  else
                    for (int i = 0; i < _places.length; i++) _row(context, _places[i], i),
                ],
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(16, 8, 16, 12 + appBottomInset(context)),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (_picked != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(
                      _picked!.label,
                      key: const ValueKey<String>('meet667_place_picked'),
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: inter667(size: 15, weight: FontWeight.w700, color: D667.ink(context)),
                    ),
                  ),
                Primary661(
                  key: const ValueKey<String>('meet667_place_ok'),
                  label: 'meet667_place_choose'.tr,
                  icon: Icons.place_rounded,
                  accent: a,
                  onTap: _picked == null ? null : () => Navigator.of(context).pop(_picked),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _row(BuildContext context, MeetPlace667 p, int i) {
    final bool on = _picked?.label == p.label;
    final Color a = widget.accent;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Semantics(
        selected: on,
        button: true,
        child: Material(
          color: on ? D667.tint(context, a) : D667.card(context),
          borderRadius: BorderRadius.circular(18),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: ValueKey<String>('meet667_place_$i'),
            onTap: () => _choose(p),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 52),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                child: Row(
                  children: <Widget>[
                    Icon(PawMapLegend.placeIcon(p.category), size: 21, color: D667.accent(context, a)),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(p.label, style: inter667(size: 15, weight: FontWeight.w600, color: D667.ink(context))),
                    ),
                    if (p.km != null) ...<Widget>[
                      const SizedBox(width: 8),
                      Text(pawKm655(math.max(p.km!, 0.05)), style: inter667(size: 13, color: D667.soft(context))),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
