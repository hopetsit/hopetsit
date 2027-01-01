// 655 (PAM, 05/12/2026 — chantier « choisir comme un logement sur une carte »).
//
// Mesuré le 05/12 : 21 propriétaires ont regardé leurs candidats, 0 a choisi
// (« trop loin », « je veux parler avant », prix). Daniel : « les gens aiment
// choisir » — TOUS les candidats restent visibles, aucun n'est recommandé.
//
// Ici :
//   · la petite carte en haut de la feuille « Tes candidats » (même moteur
//     que la PawMap : Google Maps + les bulles de la PawMap) : la maison de la
//     demande et une pastille par candidat EN ATTENTE dont la position est
//     connue (prix total, sinon la distance) ;
//   · la ligne repliée d'un candidat (photo, prénom, badges, distance, prix) ;
//   · la logique PURE (testée par test/cand655_test.dart) : flou de position,
//     pastilles, lignes dépliées d'office.
//
// Vie privée : JAMAIS la position exacte d'un candidat. Le serveur floute déjà
// (~1 km) ; on décale en plus chaque pastille de 150 à 300 m (décalage tiré de
// l'id de la candidature : toujours le même) et le zoom de la carte est borné.
import 'dart:async';
import 'dart:math' as math;

import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart' show openCandidateProfile628;
import 'package:hopetsit/utils/note671.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand645.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';
import 'package:hopetsit/widgets/video655_owner.dart';
import 'package:hopetsit/utils/de_nom667.dart';

// ───────────────────────────── mesure ─────────────────────────────
// Même famille que les `app_cand_*` de `funnel654.dart` (Firebase + /site-events).

/// La carte des candidats s'est affichée (une fois par ouverture de la feuille).
const String kEvCandMap655 = 'app_cand_carte';

/// Appui sur une pastille de la carte.
const String kEvCandPin655 = 'app_cand_carte_pastille';

/// Ligne d'un candidat dépliée par le propriétaire.
const String kEvCandRow655 = 'app_cand_ligne';

/// Feuille ouverte depuis « Ma demande » sur la PawMap.
const String kEvCandFromMap655 = 'app_cand_pawmap';

// ───────────────────────────── logique pure ─────────────────────────────

/// Hachage FNV-1a 32 bits (déterministe, sans dépendance).
int _fnv655(String s) {
  var h = 0x811E56DA;
  for (final c in s.codeUnits) {
    h ^= c;
    h = (h * 0x01113691) & 0xffffffff;
  }
  return h;
}

/// Décalage minimal / maximal (mètres) appliqué à la position d'un candidat.
const double kFuzzMinM655 = 150;
const double kFuzzMaxM655 = 300;

/// Zoom maximal de la carte des candidats (jamais au niveau de la rue).
const double kCandMapMaxZoom655 = 15;

/// Position affichée d'un candidat : décalée de 150 à 300 m dans une
/// direction tirée de [id] (toujours la même pour une candidature). Pure.
({double lat, double lng}) fuzzPoint655(String id, double lat, double lng) {
  final double angle = (_fnv655('$id#a') % 3600) / 3600 * 2 * math.pi;
  final double dist =
      kFuzzMinM655 +
      (_fnv655('$id#d') % 1001) / 1000 * (kFuzzMaxM655 - kFuzzMinM655);
  const double mPerDegLat = 111320;
  final double cosLat = math.cos(lat * math.pi / 180).abs().clamp(0.01, 1.0);
  return (
    lat: lat + dist * math.cos(angle) / mPerDegLat,
    lng: lng + dist * math.sin(angle) / (mPerDegLat * cosLat),
  );
}

/// Distance en mètres entre deux points (haversine). Pure.
double metersBetween655(double lat1, double lng1, double lat2, double lng2) {
  const r = 6371000.0;
  double rad(double d) => d * math.pi / 180;
  final dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  final h =
      math.pow(math.sin(dLat / 2), 2) +
      math.cos(rad(lat1)) *
          math.cos(rad(lat2)) *
          math.pow(math.sin(dLng / 2), 2);
  return 2 * r * math.asin(math.min(1.0, math.sqrt(h.toDouble())));
}

/// Une pastille de la carte des candidats.
/// Cœur plein (Icons.favorite_rounded) dans le texte d'une bulle.
final String kPinHeart655 = String.fromCharCode(Icons.favorite_rounded.codePoint);

class CandPin655 {
  const CandPin655({
    required this.id,
    required this.lat,
    required this.lng,
    required this.label,
    required this.role,
    this.favorite = false,
  });

  /// Id de la candidature.
  final String id;

  /// Position DÉJÀ décalée (jamais celle du serveur).
  final double lat;
  final double lng;

  /// Prix total (« 120 € »), sinon la distance (« ~3 km »).
  final String label;

  /// `sitter` | `walker` (couleur de la pastille).
  final String role;

  /// 655 (lot 4) — préféré du propriétaire : un cœur devant le prix.
  final bool favorite;

  /// Texte dessiné dans la bulle (« ♥ 120 € » pour un préféré).
  /// 655 lot 5 — cœur = glyphe de la police d'icônes (couleur du texte),
  /// jamais U+2665 qu'iOS dessine en émoji rouge.
  String get text => favorite && label.isNotEmpty ? '$kPinHeart655 $label' : label;
}

/// Pastille d'un candidat : son prix total s'il est connu (frais compris,
/// serveur), sinon sa distance arrondie. Pure.
String candPinLabel655(ApplicationModel a, int? km) {
  final double? t = candidateTotalValue644(a);
  if (t != null &&
      !applicationIsStale620(a) &&
      !applicationIsIndicative620(a)) {
    // 655 (lot 5) — pastille sans centimes (« 134 € ») : le total exact est
    // écrit sur la ligne juste dessous.
    return CurrencyHelper.format(candidateCurrency644(a), t.roundToDouble(), decimals: 0);
  }
  if (km != null) return Units657.text('cand2610_c1610_km_about'.tr.replaceAll('{km}', '$km'));
  return '';
}

/// Pastilles de la carte : un candidat EN ATTENTE dont la position est
/// connue. Ordre de [sorted] conservé. Pure.
List<CandPin655> candPins655(
  List<ApplicationModel> sorted, {
  required int? Function(ApplicationModel a) kmOf,
  bool Function(ApplicationModel a)? isFavorite,
}) {
  final out = <CandPin655>[];
  for (final a in sorted) {
    // 671 (ZOE) — le candidat CHOISI garde son prix sur la carte.
    if (!const <String>{'pending', 'accepted'}.contains(a.status.toLowerCase().trim())) continue;
    final double? la = a.sitter.lat, ln = a.sitter.lng;
    if (la == null || ln == null || !la.isFinite || !ln.isFinite) continue;
    if (la == 0 && ln == 0) continue;
    final p = fuzzPoint655(a.id, la, ln);
    out.add(
      CandPin655(
        id: a.id,
        lat: p.lat,
        lng: p.lng,
        label: candPinLabel655(a, kmOf(a)),
        role: a.providerRole == 'walker' ? 'walker' : 'sitter',
        favorite: isFavorite?.call(a) ?? false,
      ),
    );
  }
  return out;
}

/// 655 (lot 5) — bulles qui se chevauchent : écartées pour que chacune se
/// lise et se touche. On travaille dans le cadre de la carte (≈ 262 × 92 pt
/// utiles une fois les marges ôtées) avec une bulle de ~[bubbleW] × [bubbleH]
/// pt ; chaque paire trop proche est écartée sur l'axe qui demande le moins de
/// chemin, la maison de la demande restant fixe. Les positions ne s'éloignent
/// jamais de plus de ~1 bulle de leur point (déjà flouté). Pure.
/// Vue réelle de la carte (après cadrage) : centre, points par degré
/// « aplati » (x = longitude × cos(lat), y = latitude) et taille en points.
typedef CandView655 = ({
  double cLat,
  double cLng,
  double sx,
  double sy,
  double w,
  double h,
});

/// Boîte d'une bulle : posée AU-DESSUS de son point (pointe en bas).
/// La maison porte en plus l'étiquette « Ma demande » : boîte plus haute.
bool _boxesOverlap655(double dx, double dy, double wi, double hi, double wj,
        double hj) =>
    dx.abs() < (wi + wj) / 2 - 0.5 && dy < hi - 0.5 && -dy < hj - 0.5;

bool _overlap655(List<double> px, List<double> py, List<double> ws,
    List<double> hs) {
  for (var i = 0; i < px.length; i++) {
    for (var j = i + 1; j < px.length; j++) {
      if (_boxesOverlap655(px[j] - px[i], py[j] - py[i], ws[i], hs[i], ws[j], hs[j])) {
        return true;
      }
    }
  }
  return false;
}

/// 676 — largeur RÉELLE de la plus large bulle (« ₩180,000 », « ¥18,000 » débordaient des 78 pt supposés), 78 au moins.
double candBubbleW676(Iterable<CandPin655> pins) => pins.fold<double>(
    78,
    (double w, CandPin655 p) =>
        math.max(w, pawBubbleBodyW639(<PawPriceSeg639>[(role: p.role, amount: p.text, unit: '')]) + 4));

List<CandPin655> declutterPins655(
  List<CandPin655> pins, {
  required double homeLat,
  required double homeLng,
  double frameW = 262,
  double frameH = 92,
  double bubbleW = 78,
  double bubbleH = 30,
  double homeW = 84,
  double homeH = 50,
  int rounds = 160,
  CandView655? view,
}) {
  if (pins.isEmpty) return pins;
  final double k = math.cos(homeLat * math.pi / 180).abs().clamp(0.05, 1.0);
  // Repère « aplati » (x = longitude × cos(lat), y = latitude), en points.
  // Sans [view] : ramené dans le cadre visé (le cadrage de la carte ne peut
  // ensuite que grossir les écarts). Avec [view] : l'échelle RÉELLE de la
  // carte déjà cadrée, et chaque bulle reste entière dans la vue.
  final rx = <double>[homeLng * k, for (final p in pins) p.lng * k];
  final ry = <double>[homeLat, for (final p in pins) p.lat];
  final double cx, cy, sx, sy, loX, hiX, loY, hiY;
  final ws = <double>[homeW, for (var i = 0; i < pins.length; i++) bubbleW];
  final hs = <double>[homeH, for (var i = 0; i < pins.length; i++) bubbleH];
  if (view != null) {
    cx = view.cLng * k;
    cy = view.cLat;
    sx = view.sx;
    sy = view.sy;
    loX = -view.w / 2 + bubbleW / 2 + 4;
    hiX = view.w / 2 - bubbleW / 2 - 4;
    loY = -view.h / 2 + 6;
    hiY = view.h / 2 - bubbleH - 10;
  } else {
    final double minX = rx.reduce(math.min), maxX = rx.reduce(math.max);
    final double minY = ry.reduce(math.min), maxY = ry.reduce(math.max);
    cx = (minX + maxX) / 2;
    cy = (minY + maxY) / 2;
    const double minSpan = 0.01; // ~ le cadrage au zoom 14 de la carte
    final double spanX = math.max(maxX - minX, minSpan);
    final double spanY = math.max(maxY - minY, minSpan);
    sx = sy = math.min(frameW / spanX, frameH / spanY);
    final double limX = math.max(frameW, spanX * sx) / 2;
    final double limY = math.max(frameH, spanY * sy) / 2;
    loX = -limX;
    hiX = limX;
    loY = -limY;
    hiY = limY;
  }
  final px = <double>[for (final v in rx) (v - cx) * sx];
  final py = <double>[for (final v in ry) (v - cy) * sy];
  final n = px.length; // index 0 = la maison (fixe)
  for (var r = 0; r < rounds; r++) {
    var moved = false;
    for (var i = 0; i < n; i++) {
      for (var j = i + 1; j < n; j++) {
        final double dx = px[j] - px[i], dy = py[j] - py[i];
        if (!_boxesOverlap655(dx, dy, ws[i], hs[i], ws[j], hs[j])) continue;
        moved = true;
        final double gapX = (ws[i] + ws[j]) / 2 - dx.abs();
        // j au-dessus de i : il doit monter de (hi − dy) ; sinon descendre.
        final bool up = dy > 0 || (dy == 0 && (_fnv655(pins[j - 1].id) & 1) == 0);
        final double gapY = up ? hs[i] - dy : hs[j] + dy;
        final bool alongY = gapY <= gapX;
        final double gap = (alongY ? gapY : gapX) + 0.5;
        final double sign = alongY
            ? (up ? 1.0 : -1.0)
            : (dx != 0 ? dx.sign : ((_fnv655(pins[j - 1].id) & 2) == 0 ? 1.0 : -1.0));
        // la maison ne bouge pas : l'autre fait tout le chemin
        final double mi = i == 0 ? 0 : gap / 2, mj = i == 0 ? gap : gap / 2;
        if (alongY) {
          py[i] -= sign * mi;
          py[j] += sign * mj;
        } else {
          px[i] -= sign * mi;
          px[j] += sign * mj;
        }
      }
    }
    for (var i = 1; i < n; i++) {
      px[i] = px[i].clamp(loX, math.max(loX, hiX));
      py[i] = py[i].clamp(loY, math.max(loY, hiY));
    }
    if (!moved) break;
  }
  // Trop serré pour s'écarter : grille ancrée sur la maison, chaque bulle
  // dans la case libre la plus proche (la case au-dessus de la maison est
  // prise par « Ma demande »). Déterministe, plus aucun chevauchement.
  if (_overlap655(px, py, ws, hs)) {
    final double cw = bubbleW + 8;
    final double ch = bubbleH + 1;
    final free = <(int, int)>[];
    for (var c = -3; c <= 3; c++) {
      for (var r = -4; r <= 4; r++) {
        if (c == 0 && (r == 0 || r == 1)) continue;
        final double x = px[0] + c * cw, y = py[0] + r * ch;
        if (x < loX - 0.01 || x > hiX + 0.01 || y < loY - 0.01 || y > hiY + 0.01) continue;
        if (c == 0 && r > 0 && r * ch < homeH) continue;
        free.add((c, r));
      }
    }
    if (free.length >= n - 1) {
      for (var i = 1; i < n; i++) {
        var best = 0;
        var bestD = double.infinity;
        for (var q = 0; q < free.length; q++) {
          final double x = px[0] + free[q].$1 * cw, y = py[0] + free[q].$2 * ch;
          final double d = (x - px[i]) * (x - px[i]) + (y - py[i]) * (y - py[i]);
          if (d < bestD - 1e-9) {
            bestD = d;
            best = q;
          }
        }
        final cell = free.removeAt(best);
        px[i] = px[0] + cell.$1 * cw;
        py[i] = py[0] + cell.$2 * ch;
      }
    }
  }
  // 676 — bulles larges (wons, yens) : les colonnes de la grille ne tiennent pas toutes dans la carte.
  if (bubbleW > 78 && _overlap655(px, py, ws, hs)) {
    // Chacune prend la place libre la plus proche, bords compris (maison et bulles posées sont prises). Déterministe.
    final List<double> xs = <double>[loX, hiX, for (var c = -3; c <= 3; c++) px[0] + c * (bubbleW + 1)];
    final List<double> ys = <double>[loY, hiY, for (var r = -4; r <= 4; r++) py[0] + r * (bubbleH + 1), py[0] + homeH];
    for (var i = 1; i < n; i++) {
      double? bx, by;
      var bestD = double.infinity;
      for (final double x in <double>[px[i], ...xs]) {
        for (final double y in <double>[py[i], ...ys]) {
          if (x < loX - 0.01 || x > hiX + 0.01 || y < loY - 0.01 || y > hiY + 0.01) continue;
          final double d = (x - px[i]) * (x - px[i]) + (y - py[i]) * (y - py[i]);
          if (d >= bestD - 1e-9) continue;
          var free = true;
          for (var j = 0; j < i && free; j++) {
            free = !_boxesOverlap655(x - px[j], y - py[j], ws[j], hs[j], ws[i], hs[i]);
          }
          if (!free) continue;
          bestD = d;
          bx = x;
          by = y;
        }
      }
      if (bx != null && by != null) {
        px[i] = bx;
        py[i] = by;
      }
    }
  }
  return <CandPin655>[
    for (var i = 0; i < pins.length; i++)
      CandPin655(
        id: pins[i].id,
        lat: cy + py[i + 1] / sy,
        lng: (cx + px[i + 1] / sx) / k,
        label: pins[i].label,
        role: pins[i].role,
        favorite: pins[i].favorite,
      ),
  ];
}

/// La carte s'affiche-t-elle ? Il faut le point de la demande ET au moins une
/// pastille. Pure.
bool showCandMap655({
  double? postLat,
  double? postLng,
  required List<CandPin655> pins,
}) {
  if (!Flags644.candMap) return false;
  if (postLat == null ||
      postLng == null ||
      !postLat.isFinite ||
      !postLng.isFinite) {
    return false;
  }
  if (postLat == 0 && postLng == 0) return false;
  return pins.isNotEmpty;
}

/// Ligne dépliée D'OFFICE : un seul candidat, celui de la notification, une
/// candidature acceptée / réservée (« payer plus tard ») / payée, une
/// réservation libérée faute de paiement (message à lire). Pure.
bool autoOpen655(
  ApplicationModel a, {
  String? highlightId,
  required int count,
}) {
  if (count <= 1) return true;
  if ((highlightId ?? '').isNotEmpty && a.id == highlightId) return true;
  final s = a.status.toLowerCase().trim();
  if (s != 'pending') return true; // acceptée, réservée, payée
  if (isHeld644(a)) return true;
  if (a.payLater?.status == 'released') return true;
  return false;
}

/// Depuis la PawMap, « Ma demande » ouvre la feuille des candidats (s'il y en
/// a). Coupé avec la carte des candidats ou avec les nouveautés 644.
bool get kCandFromPawMap655 => Flags644.candMap;

/// Candidatures EN ATTENTE (ou réservées « payer plus tard ») de la demande
/// [postId], d'après la liste du propriétaire ; rechargée si elle est vide.
/// 0 en cas de doute : la PawMap garde alors son comportement d'avant.
Future<int> pendingCandidatesCount655(String postId) async {
  if (postId.isEmpty) return 0;
  try {
    ApplicationsController c;
    if (Get.isRegistered<ApplicationsController>()) {
      c = Get.find<ApplicationsController>();
    } else if (Get.isRegistered<OwnerRepository>()) {
      c = Get.put(ApplicationsController()); // charge la liste (onInit)
    } else {
      return 0;
    }
    int count() => c.applications
        .where(
          (a) =>
              a.postId == postId &&
              (a.status.toLowerCase().trim() == 'pending' || isHeld644(a)),
        )
        .length;
    var n = count();
    if (n > 0) return n;
    if (!c.isLoading.value) {
      await c.loadApplications().timeout(const Duration(seconds: 4));
    } else {
      for (var i = 0; i < 40 && c.isLoading.value; i++) {
        await Future<void>.delayed(const Duration(milliseconds: 100));
      }
    }
    return count();
  } catch (_) {
    return 0;
  }
}

// ───────────────────────────── carte ─────────────────────────────

/// Ce que dessine la carte des candidats.
class CandMapSpec655 {
  const CandMapSpec655({
    required this.homeLat,
    required this.homeLng,
    required this.walking,
    required this.pins,
    required this.selectedId,
    required this.onPin,
  });

  final double homeLat;
  final double homeLng;

  /// Demande de promenade (icône marcheur dans la bulle « Ma demande »).
  final bool walking;
  final List<CandPin655> pins;
  final String? selectedId;
  final ValueChanged<String> onPin;
}

/// Moteur de la carte (remplaçable en test : pas de vue native en test).
Widget Function(CandMapSpec655 spec) candMapEngine655 = (spec) =>
    _GoogleCandMap655(spec: spec);

/// Carte des candidats : coins arrondis, ~180 px, légende « positions
/// approximatives » dessous. Un échec de la carte ne casse jamais la feuille.
/// Debug seulement : dernière carte dessinée (le pilote de vérification
/// rejoue l'appui d'une pastille, marqueur natif hors d'atteinte des appuis
/// simulés). Jamais lu en release.
CandMapSpec655? debugLastCandMapSpec655;

class CandMap655 extends StatelessWidget {
  const CandMap655({
    super.key,
    required this.spec,
    this.height = 180,
    this.measureOnly = false,
  });
  final CandMapSpec655 spec;

  /// 663 (contrôle de ZOE, G4) — vrai : seul le cadre est posé (hauteur +
  /// légende), SANS créer la carte. La feuille s'en sert le temps d'une image
  /// pour mesurer la place avant de décider où mettre la carte ; la vraie
  /// carte est créée ensuite, directement à sa place (jamais déplacée).
  final bool measureOnly;

  /// 661 — hauteur de la carte (180 avant ; plus basse avec la carte
  /// candidat 661, pour comparer au moins 2 candidats sans défiler).
  final double height;

  @override
  Widget build(BuildContext context) {
    Widget map;
    if (measureOnly) {
      map = const SizedBox.shrink();
    } else {
      try {
        if (kDebugMode) debugLastCandMapSpec655 = spec;
        map = candMapEngine655(spec);
      } catch (_) {
        map = const SizedBox.shrink();
      }
    }
    return Column(
      key: const Key('cand655_map'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          label: 'cand655_map_label'.tr,
          container: true,
          child: Container(
            height: height,
            width: double.infinity,
            decoration: BoxDecoration(
              color: AppColors.mediaPlaceholder(context),
              borderRadius: BorderRadius.circular(U661.rCard),
              border: Border.all(color: U661.line(context)),
            ),
            clipBehavior: Clip.antiAlias,
            child: map,
          ),
        ),
        const SizedBox(height: 4),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // 661 (PAM, finition) — légende discrète, sans vert.
            Padding(
              padding: const EdgeInsets.only(top: 1),
              child: Icon(Icons.shield_outlined, size: 14, color: U661.muted(context)),
            ),
            const SizedBox(width: 6),
            Expanded(
              child: KeyedSubtree(key: const Key('cand655_map_hint'), child: Text(
                'cand655_map_hint'.tr,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: T661.caption(context).copyWith(fontSize: 12),
              )),
            ),
          ],
        ),
      ],
    );
  }
}

/// Bulles déjà dessinées (clé → image), partagées entre deux ouvertures.
final Map<String, BitmapDescriptor> _icons655 = <String, BitmapDescriptor>{};

class _Icon655 {
  const _Icon655(this.icon, this.anchor);
  final BitmapDescriptor icon;
  final Offset anchor;
}

final Map<String, Offset> _anchors655 = <String, Offset>{};

Future<_Icon655?> _pinIcon655(CandPin655 p, {required bool selected}) async {
  final segs = <PawPriceSeg639>[(role: p.role, amount: p.text, unit: '')];
  final String key = 'pin:${p.role}:${p.text}:${selected ? 1 : 0}';
  final double sc = pawMemberPinScale();
  final cached = _icons655[key];
  if (cached != null) return _Icon655(cached, _anchors655[key]!);
  try {
    final Size sz = pawBubbleBitmap639(segs, lift: 0);
    final png = await renderPinPng(
      sz.width,
      sz.height,
      (c) => paintBubble639(c, segs, lift: 0, dark: selected),
      scale: sc,
    );
    final d = BitmapDescriptor.bytes(png, width: sz.width);
    final a = pawBubbleAnchor639(segs, 0, lift: 0, renderScale: sc);
    _icons655[key] = d;
    _anchors655[key] = a;
    return _Icon655(d, a);
  } catch (_) {
    return null;
  }
}

Future<_Icon655?> _homeIcon655({required bool walking}) async {
  final String mine = 'pawmap_request_mine'.tr;
  final String key = 'home:${walking ? 1 : 0}:$mine';
  final w = PawMapPinPainter.requestBubbleBitmapWidth(mineLabel: mine);
  final h = PawMapPinPainter.requestBubbleBitmapHeight();
  final anchor = Offset(0.5, (8 + PawMapLegend.requestBubbleHeight + 7) / h);
  final cached = _icons655[key];
  if (cached != null) return _Icon655(cached, anchor);
  try {
    final png = await renderPinPng(
      w,
      h,
      (c) => PawMapPinPainter.paintRequestBubble(
        c,
        walking: walking,
        mineLabel: mine,
      ),
    );
    final d = BitmapDescriptor.bytes(png, width: w);
    _icons655[key] = d;
    return _Icon655(d, anchor);
  } catch (_) {
    return null;
  }
}

/// 671 — centre et zoom pour que la maison (étiquette « Ma demande » comprise) et chaque bulle tiennent ENTIÈRES dans [w] × [h]
/// points. Projection de Google (Mercator, 256 points au zoom 0). Pure, testée.
({double lat, double lng, double zoom}) fitCandMap671({
  required double homeLat,
  required double homeLng,
  required List<CandPin655> pins,
  required double w,
  required double h,
  double maxZoom = 14,
}) {
  double mx(double lng) => (lng + 180) / 360 * 256;
  double my(double lat) {
    final double s = math.sin(lat.clamp(-85.0, 85.0) * math.pi / 180);
    return (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * 256;
  }

  // (x, y, demi-largeur, au-dessus, au-dessous) — en points d'écran pour les trois derniers.
  final double half = math.max(46, candBubbleW676(pins) / 2 + 3); // 676
  final List<(double, double, double, double, double)> b = <(double, double, double, double, double)>[
    (mx(homeLng), my(homeLat), 46, 66, 10),
    for (final CandPin655 p in pins) (mx(p.lng), my(p.lat), half, 44, 6),
  ];
  double zoom = maxZoom;
  double cx = b.first.$1, cy = b.first.$2;
  for (; zoom >= 3; zoom -= 0.1) {
    final double k = math.pow(2, zoom).toDouble();
    final double left = b.map((e) => e.$1 * k - e.$3).reduce(math.min), right = b.map((e) => e.$1 * k + e.$3).reduce(math.max);
    final double top = b.map((e) => e.$2 * k - e.$4).reduce(math.min), bottom = b.map((e) => e.$2 * k + e.$5).reduce(math.max);
    cx = (left + right) / 2 / k;
    cy = (top + bottom) / 2 / k;
    if (right - left <= w - 12 && bottom - top <= h - 8) break;
  }
  final double n = math.pi - 2 * math.pi * cy / 256;
  return (
    lat: 180 / math.pi * math.atan(0.5 * (math.exp(n) - math.exp(-n))),
    lng: cx / 256 * 360 - 180,
    zoom: math.max(zoom, 3),
  );
}

class _GoogleCandMap655 extends StatefulWidget {
  const _GoogleCandMap655({required this.spec});
  final CandMapSpec655 spec;

  @override
  State<_GoogleCandMap655> createState() => _GoogleCandMap655State();
}

class _GoogleCandMap655State extends State<_GoogleCandMap655> {
  GoogleMapController? _ctl;
  Set<Marker> _markers = const <Marker>{};
  int _rev = 0;

  @override
  void initState() {
    super.initState();
    unawaited(_buildMarkers());
  }

  @override
  void didUpdateWidget(covariant _GoogleCandMap655 old) {
    super.didUpdateWidget(old);
    if (old.spec.selectedId != widget.spec.selectedId ||
        old.spec.pins.length != widget.spec.pins.length ||
        !listEquals(
          old.spec.pins.map((p) => '${p.id}${p.text}').toList(),
          widget.spec.pins.map((p) => '${p.id}${p.text}').toList(),
        )) {
      // mêmes positions, autre libellé / sélection : on garde l'écartement
      final sameIds = _placed != null &&
          listEquals(old.spec.pins.map((p) => p.id).toList(),
              widget.spec.pins.map((p) => p.id).toList());
      if (sameIds) {
        final byId = {for (final p in widget.spec.pins) p.id: p};
        _placed = [
          for (final q in _placed!)
            CandPin655(id: q.id, lat: q.lat, lng: q.lng, label: byId[q.id]!.label,
                role: byId[q.id]!.role, favorite: byId[q.id]!.favorite),
        ];
      } else {
        _placed = null;
      }
      unawaited(_buildMarkers());
    }
    // 655 (lot 4) — filtre « Mes préférés » : d'autres pastilles, on recadre
    // pour qu'aucune ne reste hors de la carte.
    final oldIds = old.spec.pins.map((p) => p.id).toSet();
    final newIds = widget.spec.pins.map((p) => p.id).toSet();
    if (oldIds.length != newIds.length || !oldIds.containsAll(newIds)) {
      unawaited(_frame());
    }
  }

  @override
  void dispose() {
    _ctl = null;
    super.dispose();
  }

  /// 655 lot 5 — positions écartées à l'échelle RÉELLE de la carte cadrée
  /// (vue au simulateur : écartées « sur le papier », les bulles se
  /// recouvraient encore une fois la carte cadrée). null = celles du modèle.
  List<CandPin655>? _placed;

  Future<void> _relayout() async {
    final c = _ctl;
    if (c == null || !mounted) return;
    try {
      final Size? sz = context.size;
      final b = await c.getVisibleRegion();
      if (sz == null || !mounted) return;
      final s = widget.spec;
      final double k = math.cos(s.homeLat * math.pi / 180).abs().clamp(0.05, 1.0);
      final double lngSpan = (b.northeast.longitude - b.southwest.longitude).abs();
      final double latSpan = (b.northeast.latitude - b.southwest.latitude).abs();
      if (lngSpan <= 0 || latSpan <= 0) return;
      final placed = declutterPins655(
        s.pins,
        homeLat: s.homeLat,
        homeLng: s.homeLng,
        bubbleW: candBubbleW676(s.pins), // 676 — largeur réelle
        view: (
          cLat: (b.northeast.latitude + b.southwest.latitude) / 2,
          cLng: (b.northeast.longitude + b.southwest.longitude) / 2,
          sx: sz.width / (lngSpan * k),
          sy: sz.height / latSpan,
          w: sz.width,
          h: sz.height,
        ),
      );
      if (!mounted) return;
      _placed = placed;
      await _buildMarkers();
    } catch (_) {/* la carte garde les positions du modèle */}
  }

  Future<void> _buildMarkers() async {
    final int rev = ++_rev;
    final s = widget.spec;
    final out = <Marker>{};
    try {
      final home = await _homeIcon655(walking: s.walking);
      if (home != null) {
        out.add(
          Marker(
            markerId: const MarkerId('cand655_home'),
            position: LatLng(s.homeLat, s.homeLng),
            icon: home.icon,
            anchor: home.anchor,
            zIndexInt: 3,
            consumeTapEvents: true,
          ),
        );
      }
      for (final p in (_placed ?? s.pins)) {
        final sel = p.id == s.selectedId;
        final ic = await _pinIcon655(p, selected: sel);
        if (ic == null) continue;
        out.add(
          Marker(
            markerId: MarkerId('cand655_pin_${p.id}'),
            position: LatLng(p.lat, p.lng),
            icon: ic.icon,
            anchor: ic.anchor,
            zIndexInt: sel ? 4 : 2,
            consumeTapEvents: true,
            onTap: () => widget.spec.onPin(p.id),
          ),
        );
      }
    } catch (_) {
      /* une bulle ratée ne casse rien */
    }
    if (!mounted || rev != _rev) return;
    setState(() => _markers = out);
  }

  /// Cadre la demande ET toutes les pastilles, bulles comprises.
  Future<void> _frame() async {
    final s = widget.spec;
    final lats = <double>[s.homeLat, ...s.pins.map((p) => p.lat)];
    final lngs = <double>[s.homeLng, ...s.pins.map((p) => p.lng)];
    final south = lats.reduce(math.min), north = lats.reduce(math.max);
    final west = lngs.reduce(math.min), east = lngs.reduce(math.max);
    try {
      // La vue native doit avoir sa taille avant un cadrage par bornes.
      await Future<void>.delayed(const Duration(milliseconds: 250));
      final c = _ctl;
      if (c == null || !mounted) return;
      // 671 (ZOE) — l'étiquette « Ma demande » était coupée en haut : on compte la hauteur des bulles, pas seulement les points.
      final Size? box = context.size;
      if (box != null && box.width > 120 && box.height > 90) {
        final f = fitCandMap671(homeLat: s.homeLat, homeLng: s.homeLng, pins: s.pins, w: box.width, h: box.height);
        await c.moveCamera(CameraUpdate.newLatLngZoom(LatLng(f.lat, f.lng), f.zoom));
        await _relayout();
        return;
      }
      if ((north - south).abs() < 0.004 && (east - west).abs() < 0.004) {
        await c.moveCamera(
          CameraUpdate.newLatLngZoom(
            LatLng((north + south) / 2, (east + west) / 2),
            14,
          ),
        );
        await _relayout();
        return;
      }
      await c.moveCamera(
        CameraUpdate.newLatLngBounds(
          LatLngBounds(
            southwest: LatLng(south, west),
            northeast: LatLng(north, east),
          ),
          44,
        ),
      );
      await _relayout();
    } catch (_) {
      /* cadrage par défaut : la demande */
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.spec;
    return GoogleMap(
      key: const Key('cand655_google_map'),
      initialCameraPosition: CameraPosition(
        target: LatLng(s.homeLat, s.homeLng),
        zoom: 12,
      ),
      minMaxZoomPreference: const MinMaxZoomPreference(3, kCandMapMaxZoom655),
      mapToolbarEnabled: false,
      zoomControlsEnabled: false,
      myLocationEnabled: false,
      myLocationButtonEnabled: false,
      compassEnabled: false,
      rotateGesturesEnabled: false,
      tiltGesturesEnabled: false,
      buildingsEnabled: false,
      indoorViewEnabled: false,
      trafficEnabled: false,
      markers: _markers,
      onMapCreated: (c) {
        _ctl = c;
        unawaited(_frame());
      },
    );
  }
}

// ───────────────────────────── ligne repliée ─────────────────────────────

/// Ligne repliée d'un candidat : photo, prénom, badges, distance, prix,
/// chevron. Un appui la déplie en place (la carte complète d'avant).
/// 08/12 (ZOE, lot C, §3) — ligne courte de la proposition de prix sur la
/// rangée d'un candidat : le dernier prix proposé et QUI doit répondre
/// (« Ta proposition 40,00 € · réponse de Léo attendue »). '' = rien. Pure.
String candOfferLine0812(ApplicationModel a, String first, {DateTime? now}) {
  final o = a.priceOffer;
  if (o == null || o.status.isEmpty) return '';
  // 663 — aussi pour un candidat déjà choisi et pas encore payé (serveur 663).
  if (a.status.toLowerCase().trim() != 'pending' && !isChosen663(a)) return '';
  // 663 (G7) — la proposition est dite dans la base tapée : « 8,00 € (9,60 €
  // frais compris) » ; serveur plus ancien : le total seul, comme avant.
  final price = offerPriceLabel663(a);
  String t(String key) =>
      key.tr.nom667('{name}', first).replaceAll('{price}', price);
  var status = o.status;
  final until = o.expiresAt;
  if (status == 'pending' &&
      until != null &&
      !until.isAfter((now ?? DateTime.now()).toUtc())) {
    status = 'expired';
  }
  switch (status) {
    case 'pending':
      return price.isEmpty ? '' : t('c0812_cand_offer_pending');
    case 'accepted':
      return price.isEmpty ? '' : t('c0812_cand_offer_accepted');
    case 'declined':
      return t('c0812_cand_offer_declined');
    case 'expired':
      return price.isEmpty ? '' : t('c0812_cand_offer_expired');
  }
  return '';
}

class CandRow655 extends StatelessWidget {
  const CandRow655({
    super.key,
    required this.app,
    required this.km,
    required this.highlighted,
    required this.selected,
    required this.onTap,
    this.closest = false,
    this.cheapest = false,
  });

  final ApplicationModel app;
  final int? km;
  final bool highlighted;

  /// Pastille touchée sur la carte : liseré de la couleur du rôle.
  final bool selected;
  final VoidCallback onTap;
  final bool closest;
  final bool cheapest;

  @override
  Widget build(BuildContext context) {
    final bool isWalker = app.providerRole == 'walker';
    final Color role = isWalker ? PawMapLegend.walker : PawMapLegend.sitter;
    final Color roleOn = AppColors.accentOn(context, role);
    final Color owner = AppColors.primaryColor;
    final String name = app.sitter.name.isNotEmpty
        ? app.sitter.name
        : 'provider_unknown'.tr;
    final String first = name.split(' ').first;
    final String avatarUrl = app.sitter.avatar.url;
    final double? t = candidateTotalValue644(app);
    final bool stale = applicationIsStale620(app);
    final String price = stale
        ? 'cand2610_stale_short'.tr
        : (t != null && !applicationIsIndicative620(app)
              ? CurrencyHelper.format(candidateCurrency644(app), t)
              : '');
    final String dist = km != null
        ? Units657.text('cand2610_c1610_km_about'.tr.replaceAll('{km}', '$km'))
        : '';
    // 655 (lot 4) — ligne COURTE (site 24) : distance · note (ou « Nouveau »)
    // · coche d'identité sur UNE ligne, un badge au plus, prix + « TOTAL »,
    // petit cœur « Garder ». La couleur du rôle est portée par la photo.
    final String rating = app.sitter.rating > 0
        ? '★ ${note671(app.sitter.rating)}'
        : 'ret655_row_new'.tr;
    final Color sec = AppColors.textSecondary(context);
    final String offer0812 = candOfferLine0812(app, first);
    final Widget? badge = closest
        ? CandBadge645.closest(key: Key('cand645_closest_${app.id}'))
        : (cheapest
              ? CandBadge645.cheapest(key: Key('cand645_cheapest_${app.id}'))
              : null);
    return Semantics(
      button: true,
      label: 'cand655_open'.tr.nom667('{name}', first),
      excludeSemantics: false,
      // 661 (PAM, 2e passe) — ligne du kit : carte blanche à filet chaud ;
      // touchée = filet de la couleur du rôle, nouvelle = filet plus marqué
      // (plus de bordure rouge de 2 px).
      child: Material(
        color: U661.surface(context),
        borderRadius: BorderRadius.circular(U661.rCard),
        child: InkWell(
          key: Key('cand655_row_${app.id}'),
          borderRadius: BorderRadius.circular(U661.rCard),
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 64),
            padding: EdgeInsets.fromLTRB(12.w, 10.h, 2.w, 10.h),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(U661.rCard),
              border: Border.all(
                color: selected
                    ? U661.accentLine(context, role)
                    : (highlighted
                        ? U661.soft(context).withValues(alpha: 0.45)
                        : U661.line(context)),
                width: (selected || highlighted) ? 1.2 : 1,
              ),
            ),
            child: Row(
              children: [
                // 655 (lot 3) — photo avec le bouton lecture de la vidéo,
                // posé en bas à droite et débordant (lot 4).
                VideoAvatarPlay655(
                  video: app.sitter.presentationVideo655,
                  name: first,
                  size: 11,
                  color: role,
                  onPlay: () => showVideoSheet655(
                    context,
                    video: app.sitter.presentationVideo655!,
                    name: first,
                    role: isWalker ? 'walker' : 'sitter',
                    providerId: app.sitter.id,
                  ),
                  // 676 (point 8) — la photo ouvre la fiche ; le reste de la ligne garde son geste.
                  child: GestureDetector(
                    key: Key('cand676_photo_${app.id}'),
                    behavior: HitTestBehavior.opaque,
                    onTap: () => openCandidateProfile628(app),
                    child: Avatar661(
                      initial: first.isNotEmpty ? first.characters.first.toUpperCase() : '?',
                      accent: role,
                      size: 44.r,
                      image: avatarUrl.isNotEmpty
                          ? CachedNetworkImageProvider(avatarUrl, maxWidth: 130)
                          : null,
                      onImageError: avatarUrl.isNotEmpty ? netImageOnError620 : null,
                    ),
                  ),
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        first,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: T661.cardTitle(context).copyWith(fontSize: 16),
                      ),
                      SizedBox(height: 2.h),
                      Row(
                        children: [
                          Flexible(
                            child: Text.rich(
                              TextSpan(
                                children: [
                                  if (dist.isNotEmpty) ...[
                                    TextSpan(text: dist),
                                    const TextSpan(text: '  ·  '),
                                  ],
                                  TextSpan(text: rating),
                                ],
                              ),
                              key: Key('cand655_km_${app.id}'),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontFamily: 'Inter',
                                fontSize: 12.sp,
                                fontWeight: FontWeight.w600,
                                color: sec,
                              ),
                            ),
                          ),
                          if (app.sitter.identityVerified) ...[
                            SizedBox(width: 5.w),
                            Icon(
                              Icons.verified_user_outlined,
                              key: Key('cand655_verified_${app.id}'),
                              size: 14.sp,
                              color: AppColors.accentOn(
                                context,
                                const Color(0xFF077A38),
                              ),
                            ),
                          ],
                        ],
                      ),
                      // 08/12 (ZOE, lot C) — proposition de prix : dernier
                      // prix et qui doit répondre, sans déplier la carte.
                      if (offer0812.isNotEmpty) ...[
                        SizedBox(height: 3.h),
                        InterText(
                          key: Key('cand0812_offer_${app.id}'),
                          text: offer0812,
                          fontSize: 11.5.sp,
                          fontWeight: FontWeight.w700,
                          color: app.priceOffer?.status == 'pending'
                              ? AppColors.accentOn(context, owner)
                              : sec,
                          maxLines: 2,
                        ),
                      ],
                      if (badge != null) ...[SizedBox(height: 4.h), badge],
                    ],
                  ),
                ),
                SizedBox(width: 6.w),
                if (price.isNotEmpty)
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: 100.w),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        PoppinsText(
                          key: Key('cand655_price_${app.id}'),
                          text: price,
                          fontSize: stale ? 11.5.sp : 15.5.sp,
                          // 661 — montant anthracite (jamais rouge).
                          fontWeight: FontWeight.w700,
                          color: U661.ink(context),
                          maxLines: 2,
                          textAlign: TextAlign.right,
                        ),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (!stale)
                              Flexible(
                                child: OneLine657(child: InterText(
                                  text: 'cand2610_total'.tr.toUpperCase(),
                                  fontSize: 10.sp,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.4,
                                  color: sec,
                                  maxLines: 1,
                                )),
                              ),
                            Icon(Icons.expand_more_rounded, size: 18.sp, color: roleOn),
                          ],
                        ),
                      ],
                    ),
                  )
                else
                  Icon(Icons.expand_more_rounded, size: 22.sp, color: roleOn),
                FavHeart655(
                  providerId: app.sitter.id,
                  providerRole: isWalker ? 'walker' : 'sitter',
                  name: first,
                  size: 20,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// « Refuser » : petit lien discret en bas de la carte dépliée (même
/// confirmation qu'avant), plus un bouton rouge plein. 44 pt de haut.
class RejectLink655 extends StatelessWidget {
  const RejectLink655({super.key, required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final Color tone = AppColors.accentOn(context, const Color(0xFFC22323));
    return Semantics(
      button: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10.r),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44, minWidth: 44),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 6.h),
            child: Center(
              widthFactor: 1,
              child: InterText(
                text: 'common_reject'.tr,
                fontSize: 12.sp,
                fontWeight: FontWeight.w600,
                color: tone,
                textDecoration: TextDecoration.underline,
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
