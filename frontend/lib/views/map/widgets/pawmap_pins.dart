// v584 — lot C du chantier du 24/09 : LES ÉPINGLES DE LA PAWMAP.
//
// Source de vérité : ~/hopetsit-social/LEGENDE_PAWMAP.md (validée point par
// point par Daniel le 23/09/2026, partagée avec le site). Une FORME par
// famille, la couleur ne fait que préciser :
//   · rond   = une personne (Moi = ma photo 56 px + « Moi » ; ami = sa photo +
//              anneau rose ; membre = patte / maison / marcheur blanc sur la
//              couleur de son rôle, À TOUS LES ZOOMS) ;
//   · goutte = un lieu (entièrement à la couleur du type, icône blanche) ;
//   · carré  = un groupe de lieux (blanc, bord à la couleur dominante) ;
//   · noir & or = PawSpot (goutte noire liserée d'or ; doré = goutte OR,
//              patte noire ; groupe = carré noir, chiffre or) ;
//   · rond plein = un groupe de membres (couleur du rôle dominant + nombre) ;
//   · bulle orange = une demande de propriétaire (prix dedans, sinon
//              l'icône du service).
// Repères en plus, jamais à la place de la couleur du rôle :
//   · Paw Premium = pastille OR (couronne encre), en haut à droite ;
//   · PawBoost   = lueur TURQUOISE qui respire + petite fusée (jamais l'or) ;
//   · amis        = anneau ROSE, point vert si en ligne ;
//   · mode « amis seulement » (sur MON rond) = anneau POINTILLÉ + œil barré.
//
// v592 (26/09, Daniel : « le vrai HD, les halos jolis comme sur le web, les
// bulles, tout doit être HD, et que tout fonctionne par couleur ») — REFONTE
// À L'IDENTIQUE DU SITE (`website/src/lib/pawmapLegend.ts`, qui dessine les
// épingles de `PoiMap.tsx`) :
//   · mêmes tailles, épaisseurs, positions de pastilles, au pixel CSS près ;
//   · mêmes dessins : les glyphes SVG du site (patte, maison, marcheur,
//     couronne, fusée, coche, œil barré, lieux, éclat) sont TRACÉS en
//     vectoriel ici (mini lecteur de chemins SVG) — plus d'icônes-police ;
//   · halos = vrais dégradés RADIAUX calculés comme un `box-shadow` CSS
//     (courbe de Gauss), qui s'éteignent AVANT le bord du bitmap : plus
//     jamais de lueur coupée net ;
//   · plusieurs rôles = anneaux CONCENTRIQUES (liseré blanc + anneau du rôle),
//     comme le site — plus de secteurs ;
//   · polices du site (Poppins pour les étiquettes et bulles, Inter pour les
//     chiffres) chargées depuis assets/fonts sous des noms PRIVÉS
//     (`PawPinPoppins`, `PawPinInter`) : aucun autre écran n'est touché ;
//   · photos recadrées « cover » (plus de visage écrasé) et lissées en
//     haute qualité ; tout est dessiné à la densité réelle de l'écran
//     (`pawPinRenderScale`, 2×–4×).
//
// Les fonctions de dessin sont PURES (canvas + paramètres) : les tests
// « golden » les rendent sans carte.
//
// Zéro gris (saturation), zéro emoji.

import 'dart:async';
import 'dart:convert' show utf8;
import 'dart:io' show Directory, File, Platform;
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:hopetsit/utils/note671.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform, TargetPlatform;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show FontLoader, rootBundle;
import 'package:get/get.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:http/http.dart' as http;
import 'package:crypto/crypto.dart' show md5;
import 'package:get_storage/get_storage.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:path_provider/path_provider.dart';

import '../../../utils/storage_keys.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/perf657.dart';

import 'pawmap_line667.dart';

/// v584 (25/09) — prénom court sous un rond au zoom rue : le premier mot,
/// 12 caractères au plus (« dadaciao84+testwalker » débordait de l'étiquette
/// sur les captures du parcours), puis « … ». Pure, testée.
String pawMapShortName(String name, {int max = 12}) {
  final first = name.trim().split(RegExp(r'\s+')).first;
  if (first.length <= max) return first;
  return '${first.substring(0, max - 1)}…';
}

/// Couleurs et tailles de la légende (LEGENDE_PAWMAP.md). NE JAMAIS les
/// réutiliser pour autre chose sur la carte.
class PawMapLegend {
  PawMapLegend._();

  static const Color owner = Color(0xFFE53715);
  static const Color sitter = Color(0xFF255BE0); // 667
  static const Color walker = Color(0xFF058547); // 667
  static const Color pawFollow = Color(0xFFE02F68);
  static const Color boost = Color(0xFF1B50CC);
  static const Color gold = Color(0xFFFFB83F);
  static const Color friend = Color(0xFFFD729A);
  static const Color ink = Color(0xFF210702);
  // v592 — même vert que le point « en ligne » du site (#16A34A).
  static const Color online = Color(0xFF078A3C);
  // v592 — point « hors ligne / signal perdu » (site : #C2410C) : l'orange
  // FONCÉ de la marque (Daniel, 26/09 : « l'orange foncé, pas clair »).
  static const Color offline = Color(0xFFCF3A0B);

  // Tailles logiques (px) de la légende.
  // v584 (25/09, Daniel : « mets plus en valeur les utilisateurs et les
  // PawSpots ») : les MEMBRES sont les plus visibles (46-56), les PawSpots
  // ressortent (40 / 44 doré), les lieux ordinaires restent discrets (30).
  static const double meSize = 56;
  static const double friendSize = 50;
  static const double memberSize = 46;
  // v592 — groupe de membres = ROND (site) de 40 / 44 px dans un bitmap 64.
  static const double memberClusterHeight = 52;
  static const double placeSize = 30;
  static const double placeClusterSize = 32; // site : carré blanc 32
  static const double spotSize = 40; // v590 — handoff §6 : goutte 40
  static const double spotGoldSize = 44;
  static const double spotClusterSize = 36; // site : carré noir 36
  // v592 — bulle de demande : 26 px (site) + 18 px réservés au-dessus pour
  // la pastille « Ma demande ».
  static const double requestBubbleHeight = 44;

  static const double crownMember = 20;
  static const double crownFriend = 22;
  static const double crownMe = 24;

  static Color roleColor(String role) {
    switch (role.toLowerCase()) {
      case 'sitter':
        return sitter;
      case 'walker':
        return walker;
      default:
        return owner;
    }
  }

  /// v590 — handoff §4 : dégradé de l'anneau (clair → foncé) par couleur de
  /// rôle ; une autre couleur → sa version éclaircie / assombrie.
  /// Identique à `RING_GRAD` du site.
  static (Color, Color) ringGradient(Color c) {
    if (c == sitter) return (const Color(0xFF598BFE), const Color(0xFF215DEB));
    if (c == walker) return (const Color(0xFF1CBF5E), const Color(0xFF077A38));
    // v592 — Daniel (26/09) : « l'orange foncé, pas clair » → orange de la
    // marque #C92A12 → #9E1F0B (le site avait #FFA94D → #D63D1F).
    if (c == owner) return (const Color(0xFFE53715), const Color(0xFFCF3A0B));
    if (c == friend) return (const Color(0xFFFE84A7), const Color(0xFFEA356D));
    return (lighten(c, 0.14), darken(c, 0.12));
  }

  /// Foncé du rôle (dégradé des ronds de groupe, `memberClusterHtml` du site).
  static Color roleDark(String role) {
    switch (role.toLowerCase()) {
      case 'sitter':
        return const Color(0xFF215DEB);
      case 'walker':
        return const Color(0xFF077A38);
      default:
        return const Color(0xFFCF3A0B);
    }
  }

  /// Icône blanche par rôle (daltoniens, idée 5 validée) : propriétaire =
  /// patte, gardien = maison, promeneur = personnage qui marche.
  static IconData roleIcon(String role) {
    switch (role.toLowerCase()) {
      case 'sitter':
        return Icons.home_rounded;
      case 'walker':
        return Icons.directions_walk_rounded;
      default:
        return Icons.pets_rounded;
    }
  }

  /// Couleur PLEINE d'un type de lieu — v592 : celles du site (`PLACE_COLOR`),
  /// sauf « autre » qui garde le brun chaud de l'app (celui du site est trop
  /// terne : saturation 0,21 < 0,25).
  static Color placeColor(String category) {
    switch (category) {
      case 'vet':
        return const Color(0xFFC22323); // rouge vétérinaire
      case 'park':
        return const Color(0xFF066B32); // vert sapin (un parc est vert)
      case 'water':
        return const Color(0xFF103288); // bleu pétrole
      case 'shop':
        return const Color(0xFF945000); // ambre brûlé
      case 'groomer':
        return const Color(0xFFE23069); // framboise
      case 'beach':
        return const Color(0xFF123B9C); // bleu-vert
      case 'trainer':
        return const Color(0xFFB86B00); // ocre
      case 'hotel':
        return const Color(0xFF1B51CE); // bleu roi
      case 'restaurant':
        return const Color(0xFFCF3A0B); // orange brûlé
      default:
        return const Color(0xFF62301D); // brun (teinte chaude, jamais gris)
    }
  }

  static IconData placeIcon(String category) {
    switch (category) {
      case 'vet':
        return Icons.medical_services_rounded;
      case 'park':
        return Icons.park_rounded;
      case 'water':
        return Icons.water_drop_rounded;
      case 'shop':
        return Icons.storefront_rounded;
      case 'groomer':
        return Icons.content_cut_rounded;
      case 'beach':
        return Icons.beach_access_rounded;
      case 'trainer':
        return Icons.school_rounded;
      case 'hotel':
        return Icons.hotel_rounded;
      case 'restaurant':
        return Icons.restaurant_rounded;
      default:
        return Icons.place_rounded;
    }
  }

  static IconData spotIcon(String type) {
    switch (type) {
      case 'path_walk':
        return Icons.directions_walk_rounded;
      case 'chill':
        return Icons.self_improvement_rounded;
      case 'playground':
        return Icons.sports_soccer_rounded;
      case 'swimming':
        return Icons.pool_rounded;
      case 'food_cafe':
        return Icons.local_cafe_rounded;
      default:
        return Icons.place_rounded;
    }
  }

  static Color darken(Color c, [double amount = 0.22]) =>
      Color.lerp(c, Colors.black, amount)!;
  static Color lighten(Color c, [double amount = 0.22]) =>
      Color.lerp(c, Colors.white, amount)!;
}

/// Nombre de phases de la respiration PawBoost (4 bitmaps par épingle
/// boostée, mis en cache : la carte ne redessine que ces marqueurs-là).
const int kBoostPhases = 4;

// ── Polices des épingles (v592) ────────────────────────────────────────────
// Les mêmes que le site (Poppins pour les étiquettes et les bulles, Inter
// pour les chiffres), lues dans assets/fonts et enregistrées sous des noms
// PRIVÉS : le reste de l'app n'est pas touché.
const String kPawPinPoppins = 'PawPinPoppins';
const String kPawPinInter = 'PawPinInter';
Future<void>? _pinFontsFuture;

/// Charge (une fois) les polices des épingles. Sans elles (asset absent),
/// le texte retombe sur Roboto / la police système — jamais d'erreur.
Future<void> ensurePawPinFonts() => _pinFontsFuture ??= _loadPinFonts();

Future<void> _loadPinFonts() async {
  Future<void> load(String family, List<String> files) async {
    try {
      final loader = FontLoader(family);
      for (final f in files) {
        loader.addFont(rootBundle.load('assets/fonts/$f.ttf'));
      }
      await loader.load();
    } catch (e) {
      debugPrint('[PawMapPins] police $family indisponible : $e');
    }
  }

  await load(kPawPinPoppins,
      ['Poppins-Medium', 'Poppins-SemiBold', 'Poppins-Bold', 'Poppins-ExtraBold']);
  await load(kPawPinInter,
      ['Inter-Medium', 'Inter-SemiBold', 'Inter-Bold', 'Inter-ExtraBold']);
}

TextStyle _pinStyle(double size, FontWeight weight, Color color,
        {bool inter = false, double? height}) =>
    TextStyle(
      fontFamily: inter ? kPawPinInter : kPawPinPoppins,
      fontFamilyFallback: const ['Roboto'],
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height ?? 1.0,
      letterSpacing: 0,
    );

// ── Mini lecteur de chemins SVG (v592) ─────────────────────────────────────
// Les glyphes sont ceux du site, tracés en VECTORIEL (nets à toute densité).
// Commandes : M L H V C S Q T A Z, absolues et relatives.
class PawSvgPath {
  PawSvgPath._();

  static final Map<String, Path> _cache = {};
  static final RegExp _tok = RegExp(
      r'[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?');
  static final RegExp _isCmd = RegExp(r'^[A-Za-z]$');

  static Path parse(String d) => _cache.putIfAbsent(d, () => _parse(d));

  static Path _parse(String d) {
    final toks = _tok.allMatches(d).map((m) => m.group(0)!).toList();
    final p = Path()..fillType = PathFillType.nonZero;
    var i = 0;
    var cmd = '';
    double x = 0, y = 0, sx = 0, sy = 0;
    double? lcx, lcy; // dernier point de contrôle (S / T)
    String prev = '';
    double n() => double.parse(toks[i++]);
    bool hasNum() => i < toks.length && !_isCmd.hasMatch(toks[i]);
    while (i < toks.length) {
      if (_isCmd.hasMatch(toks[i])) {
        cmd = toks[i++];
      }
      final rel = cmd == cmd.toLowerCase();
      final c = cmd.toUpperCase();
      switch (c) {
        case 'M':
          final nx = n() + (rel ? x : 0), ny = n() + (rel ? y : 0);
          p.moveTo(nx, ny);
          x = sx = nx;
          y = sy = ny;
          cmd = rel ? 'l' : 'L';
          lcx = lcy = null;
          break;
        case 'L':
          x = n() + (rel ? x : 0);
          y = n() + (rel ? y : 0);
          p.lineTo(x, y);
          lcx = lcy = null;
          break;
        case 'H':
          x = n() + (rel ? x : 0);
          p.lineTo(x, y);
          lcx = lcy = null;
          break;
        case 'V':
          y = n() + (rel ? y : 0);
          p.lineTo(x, y);
          lcx = lcy = null;
          break;
        case 'C':
          final x1 = n() + (rel ? x : 0), y1 = n() + (rel ? y : 0);
          final x2 = n() + (rel ? x : 0), y2 = n() + (rel ? y : 0);
          final ex = n() + (rel ? x : 0), ey = n() + (rel ? y : 0);
          p.cubicTo(x1, y1, x2, y2, ex, ey);
          lcx = x2;
          lcy = y2;
          x = ex;
          y = ey;
          break;
        case 'S':
          final rx1 = (prev == 'C' || prev == 'S') && lcx != null ? 2 * x - lcx : x;
          final ry1 = (prev == 'C' || prev == 'S') && lcy != null ? 2 * y - lcy : y;
          final x2 = n() + (rel ? x : 0), y2 = n() + (rel ? y : 0);
          final ex = n() + (rel ? x : 0), ey = n() + (rel ? y : 0);
          p.cubicTo(rx1, ry1, x2, y2, ex, ey);
          lcx = x2;
          lcy = y2;
          x = ex;
          y = ey;
          break;
        case 'Q':
          final x1 = n() + (rel ? x : 0), y1 = n() + (rel ? y : 0);
          final ex = n() + (rel ? x : 0), ey = n() + (rel ? y : 0);
          p.quadraticBezierTo(x1, y1, ex, ey);
          lcx = x1;
          lcy = y1;
          x = ex;
          y = ey;
          break;
        case 'T':
          final qx = (prev == 'Q' || prev == 'T') && lcx != null ? 2 * x - lcx : x;
          final qy = (prev == 'Q' || prev == 'T') && lcy != null ? 2 * y - lcy : y;
          final ex = n() + (rel ? x : 0), ey = n() + (rel ? y : 0);
          p.quadraticBezierTo(qx, qy, ex, ey);
          lcx = qx;
          lcy = qy;
          x = ex;
          y = ey;
          break;
        case 'A':
          final rx = n(), ry = n(), rot = n();
          final large = n() != 0, sweep = n() != 0;
          final ex = n() + (rel ? x : 0), ey = n() + (rel ? y : 0);
          p.arcToPoint(Offset(ex, ey),
              radius: Radius.elliptical(rx, ry),
              rotation: rot,
              largeArc: large,
              clockwise: sweep);
          x = ex;
          y = ey;
          lcx = lcy = null;
          break;
        case 'Z':
          p.close();
          x = sx;
          y = sy;
          lcx = lcy = null;
          break;
        default:
          i++; // commande inconnue : on saute
      }
      prev = c;
      if (c == 'Z' && hasNum()) cmd = 'L';
    }
    return p;
  }
}

/// Glyphes du site (grille 24), `website/src/lib/pawmapLegend.ts`.
class PawGlyphs {
  PawGlyphs._();

  // Patte (propriétaire, PawSpot) : 5 ellipses.
  static Path paw() => _paw ??= Path()
    ..addOval(Rect.fromCenter(center: const Offset(12, 15.6), width: 9.2, height: 7.4))
    ..addOval(Rect.fromCenter(center: const Offset(5.3, 10.9), width: 4, height: 5.2))
    ..addOval(Rect.fromCenter(center: const Offset(9.4, 7.4), width: 4, height: 5.4))
    ..addOval(Rect.fromCenter(center: const Offset(14.6, 7.4), width: 4, height: 5.4))
    ..addOval(Rect.fromCenter(center: const Offset(18.7, 10.9), width: 4, height: 5.2));
  static Path? _paw;

  static const String house =
      'M12 3.2 3 10.6V20a1.4 1.4 0 0 0 1.4 1.4h5V15h5.2v6.4h5A1.4 1.4 0 0 0 21 20v-9.4z';
  static Path walker() => _walker ??= Path()
    ..addOval(Rect.fromCircle(center: const Offset(13.2, 4.3), radius: 2.2))
    ..addPath(
        PawSvgPath.parse(
            'M9.6 21.5l1.6-6.6 2.1 2v4.6h2.2v-6.1l-2.3-2.2.7-3.3c1.1 1.4 2.7 2.3 4.6 2.3V10c-1.6 0-2.9-.8-3.6-2.1l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.6.1-.8.2L7 7.6v4.6h2.2V9l1.7-.7-1.6 8.1-3.9-.8-.4 2.1z'),
        Offset.zero);
  static Path? _walker;

  // Icônes Material du site (bulles de prix / demandes).
  static const String msHome =
      'M10 19v-5h4v5c0 .55.45 1 1 1h3c.55 0 1-.45 1-1v-7h1.7c.46 0 .68-.57.33-.87L12.67 3.6c-.38-.34-.96-.34-1.34 0l-8.36 7.53c-.34.3-.13.87.33.87H5v7c0 .55.45 1 1 1h3c.55 0 1-.45 1-1z';
  static const String msWalk =
      'M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7';

  static const String crown = 'M3 8l4.5 4L12 5l4.5 7L21 8l-1.6 10H4.6z';
  static const String rocket =
      'M14.5 2.5c3.3 0 6.4 1.6 7 4-3.2 6.4-6.7 9.6-9.7 11.2l-3.5-3.5C10 11.2 11.3 6 14.5 2.5zM8 14.7 4.4 13c1-2.2 2.4-3.9 4.1-5.1zM9.3 16 11 19.6c2.2-1 3.9-2.4 5.1-4.1zM4 20c1.1-2.6 2.2-3.5 3.6-3.6.2 1.4-.9 2.5-3.6 3.6zM15 7a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 0 0 15 7z';
  static const String check = 'M5 12.5l4.5 4.5L19 7.5';
  static const String eyeOff =
      'M3 3l18 18M10.6 5.3A10.5 10.5 0 0 1 12 5.2c5 0 8.6 4.2 9.6 6.8-.4 1-1.2 2.3-2.4 3.5M6.6 6.6C4.3 8.1 2.9 10.4 2.4 12c1 2.6 4.6 6.8 9.6 6.8 1.7 0 3.2-.4 4.5-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2';
  static const String sparkle =
      'M12 1.5l2.2 7.3 7.3 2.2-7.3 2.2-2.2 7.3-2.2-7.3L2.5 11l7.3-2.2z';

  /// Épingle de lieu du site (boîte 30 × 39, pointe ≈ 37,7).
  static const String placePin =
      'M15 1C7.3 1 1.5 6.8 1.5 14.2c0 9.6 11.2 21.6 12.6 23.1.5.5 1.3.5 1.8 0 1.4-1.5 12.6-13.5 12.6-23.1C28.5 6.8 22.7 1 15 1z';

  /// Glyphes des lieux (grille 24, `PLACE_GLYPH` du site).
  static const Map<String, String> place = {
    'vet': 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
    'shop': 'M4 7h16l-1 13H5zM8 7V5a4 4 0 0 1 8 0v2h-2V5a2 2 0 0 0-4 0v2z',
    'groomer':
        'M8.5 3a3.5 3.5 0 1 1-2.4 6l3.6 3.6 3.6-3.6a3.5 3.5 0 1 1 1.4 1.4L11.4 14l4.8 4.8-1.4 1.4-4.8-4.8-4.8 4.8-1.4-1.4L8.6 14 4.9 10.3A3.5 3.5 0 0 1 8.5 3z',
    'park': 'M12 2 5.5 11h3L4 17h6.5v5h3v-5H20l-4.5-6h3z',
    'beach':
        'M3 17c2 0 2 1.5 4 1.5s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5v2c-2 0-2-1.5-4-1.5s-2 1.5-4 1.5-2-1.5-4-1.5-2 1.5-4 1.5-2-1.5-4-1.5zM12 3a6 6 0 0 1 6 6h-2l-3-3v9h-2V6L8 9H6a6 6 0 0 1 6-6z',
    'water': 'M12 2.5c3.5 4.5 6 7.9 6 11.3A6 6 0 0 1 6 13.8c0-3.4 2.5-6.8 6-11.3z',
    'trainer': 'M4 6h3v12H4zm13 0h3v12h-3zM8 10h8v4H8zm-6 1h2v2H2zm18 0h2v2h-2z',
    'hotel':
        'M3 5h2v10h6V9h8a2 2 0 0 1 2 2v9h-2v-3H5v3H3zM7 9a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
    'restaurant':
        'M7 2h2v6a2 2 0 0 0 2-2V2h2v4a4 4 0 0 1-3 3.9V22H8V9.9A4 4 0 0 1 5 6V2h2zm10 0c1.7 0 3 2.2 3 5s-1.3 5-3 5v10h-2V2z',
  };

  /// Glyphe blanc du rôle (patte / maison / marcheur).
  static Path role(String role) {
    switch (role.toLowerCase()) {
      case 'sitter':
        return PawSvgPath.parse(house);
      case 'walker':
        return walker();
      default:
        return paw();
    }
  }
}

/// Peintres purs. Toutes les coordonnées sont en pixels LOGIQUES : l'appelant
/// applique `canvas.scale(dpr, dpr)` avant et alloue une image à la même
/// densité après (voir [renderPinPng]).
/// v605 — le halo d'un rond photo (un seul à la fois).
enum PawPhotoHalo { follow, boost, pawFollow, friend, me, none }

/// v605 (30/09) — Daniel : « t'es pas violet ». La personne que JE suis en
/// direct est TOUJOURS violette sur ma carte, même si elle a un PawBoost
/// (la fusée reste). Pour les autres : PawBoost > PawFollow > ami > moi.
/// Même règle sur le site (`photoPinHtml`, website/src/lib/pawmapLegend.ts).
PawPhotoHalo pickPhotoHalo({
  required bool boosted,
  required bool followed,
  bool pawFollowGlow = false,
  bool isFriend = false,
  bool isMe = false,
}) {
  if (followed) return PawPhotoHalo.follow;
  if (boosted) return PawPhotoHalo.boost;
  if (pawFollowGlow) return PawPhotoHalo.pawFollow;
  if (isFriend) return PawPhotoHalo.friend;
  if (isMe) return PawPhotoHalo.me;
  return PawPhotoHalo.none;
}

class PawMapPinPainter {
  PawMapPinPainter._();

  // ── briques ────────────────────────────────────────────────────────────

  /// Glyphe vectoriel (grille [viewBox]) dans [box]. [stroke] > 0 = trait.
  static void drawGlyph(Canvas canvas, Path glyph, Rect box, Color color,
      {double viewBox = 24, double stroke = 0}) {
    canvas.save();
    canvas.translate(box.left, box.top);
    canvas.scale(box.width / viewBox, box.height / viewBox);
    final paint = Paint()
      ..color = color
      ..isAntiAlias = true;
    if (stroke > 0) {
      paint
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round;
    }
    canvas.drawPath(glyph, paint);
    canvas.restore();
  }

  static void drawSvg(Canvas canvas, String d, Rect box, Color color,
          {double viewBox = 24, double stroke = 0}) =>
      drawGlyph(canvas, PawSvgPath.parse(d), box, color,
          viewBox: viewBox, stroke: stroke);

  static void drawIcon(Canvas canvas, IconData icon, Offset center,
      double size, Color color) {
    final tp = TextPainter(
      text: TextSpan(
        text: String.fromCharCode(icon.codePoint),
        style: TextStyle(
          fontSize: size,
          fontFamily: icon.fontFamily,
          package: icon.fontPackage,
          color: color,
          height: 1.0,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, Offset(center.dx - tp.width / 2, center.dy - tp.height / 2));
  }

  static void drawText(Canvas canvas, String text, Offset center, double size,
      Color color,
      {FontWeight weight = FontWeight.w800, bool inter = true}) {
    final tp = TextPainter(
      text: TextSpan(
          text: text, style: _pinStyle(size, weight, color, inter: inter)),
      textDirection: TextDirection.ltr,
      maxLines: 1,
    )..layout();
    tp.paint(canvas, Offset(center.dx - tp.width / 2, center.dy - tp.height / 2));
  }

  /// Dégradé linéaire CSS `linear-gradient(<deg>deg, …)` sur [r] : même
  /// ligne de gradient que le navigateur (angle 0 = vers le haut, sens des
  /// aiguilles d'une montre).
  static Shader cssLinear(Rect r, double deg, List<Color> colors,
      [List<double>? stops]) {
    final a = deg * math.pi / 180;
    final dir = Offset(math.sin(a), -math.cos(a));
    final half =
        (r.width * math.sin(a).abs() + r.height * math.cos(a).abs()) / 2;
    return ui.Gradient.linear(
        r.center - dir * half, r.center + dir * half, colors, stops);
  }

  /// Ombre portée façon CSS `box-shadow: 0 dy blur spread color` d'une forme.
  static void cssShadow(Canvas canvas, Path shape,
      {double dy = 0,
      double blur = 0,
      double spread = 0,
      required Color color}) {
    Path p = shape.shift(Offset(0, dy));
    if (spread != 0) {
      final b = shape.getBounds();
      final sx = (b.width + 2 * spread) / b.width;
      final sy = (b.height + 2 * spread) / b.height;
      final m = Matrix4.identity()
        ..translateByDouble(b.center.dx, b.center.dy + dy, 0, 1)
        ..scaleByDouble(sx, sy, 1, 1)
        ..translateByDouble(-b.center.dx, -b.center.dy, 0, 1);
      p = shape.transform(m.storage);
    }
    final paint = Paint()..color = color;
    if (blur > 0) {
      paint.maskFilter = MaskFilter.blur(BlurStyle.normal, blur / 2);
    }
    canvas.drawPath(p, paint);
  }

  /// Ancienne ombre douce (conservée pour compatibilité).
  static void drawShadow(Canvas canvas, Path shape, {double blur = 3}) =>
      cssShadow(canvas, shape,
          dy: 1.6,
          blur: blur * 2,
          color: PawMapLegend.ink.withValues(alpha: 0.22));

  // Fonction d'erreur complémentaire (Abramowitz & Stegun 7.1.26 étendu).
  static double _erfc(double x) {
    final z = x.abs();
    final t = 1 / (1 + 0.5 * z);
    final r = t *
        math.exp(-z * z -
            1.26551223 +
            t * (1.00002368 +
                t * (0.37409196 +
                    t * (0.09678418 +
                        t * (-0.18628806 +
                            t * (0.27886807 +
                                t * (-1.13520398 +
                                    t * (1.48851587 +
                                        t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }

  /// Opacité d'un calque `box-shadow 0 0 blur spread` à [d] px du bord.
  static double _layerAlpha(double d, double spread, double blur) {
    if (blur <= 0) return d <= spread ? 1 : 0;
    final sigma = blur / 2;
    return 0.5 * _erfc((d - spread) / (sigma * math.sqrt2));
  }

  /// HALO RADIAL (v592) : l'équivalent exact d'un empilement de
  /// `box-shadow: 0 0 <blur> <spread> <couleur>` du site autour d'un rond de
  /// rayon [r], calculé en dégradé radial (courbe de Gauss), qui s'éteint en
  /// douceur AVANT [maxR] (le bord du bitmap) : jamais de lueur coupée net.
  /// [layers] : (spread, blur, opacité).
  static void drawCssGlow(Canvas canvas, Offset c, double r, double maxR,
      Color color, List<(double, double, double)> layers) {
    if (maxR <= r + 1) return;
    const int n = 36;
    final span = maxR - r;
    final colors = <Color>[];
    final stops = <double>[];
    double alphaAt(double d) {
      double keep = 1;
      for (final (spread, blur, a) in layers) {
        keep *= 1 - a * _layerAlpha(d, spread, blur);
      }
      // Extinction douce sur le dernier quart (jamais de bord net).
      final t = ((d - span * 0.72) / (span * 0.28)).clamp(0.0, 1.0);
      final taper = 1 - t * t * (3 - 2 * t);
      return (1 - keep) * taper;
    }

    colors.add(color.withValues(alpha: alphaAt(0)));
    stops.add(0);
    for (var i = 0; i <= n; i++) {
      final d = span * i / n;
      colors.add(color.withValues(alpha: i == n ? 0 : alphaAt(d)));
      stops.add((r + d) / maxR);
    }
    canvas.drawCircle(
        c, maxR, Paint()..shader = ui.Gradient.radial(c, maxR, colors, stops));
  }

  /// Lueur TURQUOISE qui respire (PawBoost). [phase] 0..1 → sinus doux.
  /// Valeurs de `@keyframes hps-breathe` du site.
  static void drawBoostGlow(Canvas canvas, Offset center, double radius,
          double phase, {double? maxR}) =>
      drawGlow(canvas, center, radius, phase, PawMapLegend.boost, maxR: maxR);

  /// Lueur qui respire. Turquoise = PawBoost (`hps-breathe`), violet = la
  /// personne suivie en direct (`hps-follow`).
  static void drawGlow(Canvas canvas, Offset center, double radius,
      double phase, Color color,
      {double? maxR}) {
    final s = 0.5 + 0.5 * math.sin(phase * 2 * math.pi);
    final m = maxR ?? radius + 22;
    // 630 (Daniel : « les halos bleu, turquoise et violet ne sont pas assez
    // voyants ») — valeurs du site de LEO : liseré BLANC 3 px, anneau PLEIN
    // 8 px (turquoise PawBoost / violet PawFollow), lueur large qui respire.
    if (color == PawMapLegend.pawFollow) {
      drawCssGlow(canvas, center, radius, m, color, [
        (8 + s, 0, 0.92),
        (8 + 2 * s, 22 + 6 * s, 0.6 + 0.15 * s),
      ]);
    } else {
      drawCssGlow(canvas, center, radius, m, color, [
        (8 + s, 0, 0.98),
        (8 + 4 * s, 24 + 8 * s, 0.8 + 0.1 * s),
      ]);
    }
    canvas.drawCircle(center, radius + 3, Paint()..color = Colors.white);
  }

  /// Pastille ronde façon site : fond, bord blanc (ou [border]) inclus dans
  /// le diamètre, petite ombre.
  static void _badgeDisc(Canvas canvas, Offset c, double size, Color fill,
      {Color border = Colors.white,
      double borderW = 1.5,
      double shadowAlpha = 0.3}) {
    final r = size / 2;
    cssShadow(canvas, Path()..addOval(Rect.fromCircle(center: c, radius: r)),
        dy: 1, blur: 3, color: PawMapLegend.ink.withValues(alpha: shadowAlpha));
    canvas.drawCircle(c, r, Paint()..color = border);
    canvas.drawCircle(c, r - borderW, Paint()..color = fill);
  }

  /// Fusée PawBoost : blanche sur pastille turquoise (site : `rocketBadge`).
  static void drawRocketBadge(Canvas canvas, Offset center, double size) {
    _badgeDisc(canvas, center, size, PawMapLegend.boost);
    final g = (size * 0.62).roundToDouble();
    drawSvg(canvas, PawGlyphs.rocket,
        Rect.fromCenter(center: center, width: g, height: g), Colors.white);
  }

  /// Paw Premium (site : `crownBadge`) : pastille OR, bord encre 1,5,
  /// couronne encre.
  static void drawCrown(Canvas canvas, Offset center, double size) {
    // 667 — même couronne que les pastilles v2 : or, liseré blanc, trait brun.
    _badgeDisc(canvas, center, size, PawPin639.gold, shadowAlpha: 0.3);
    final g = (size / 2).roundToDouble() + 2;
    drawSvg(canvas, PawGlyphs.crown,
        Rect.fromCenter(center: center, width: g, height: g),
        const Color(0xFF6A3106));
  }

  /// Œil barré (mode « visible par mes amis seulement »).
  static void drawEyeOffBadge(Canvas canvas, Offset center, double size) {
    _badgeDisc(canvas, center, size, PawMapLegend.ink, shadowAlpha: 0.2);
    final g = (size * 0.65).roundToDouble();
    drawSvg(canvas, PawGlyphs.eyeOff,
        Rect.fromCenter(center: center, width: g, height: g), Colors.white,
        stroke: 2.2);
  }

  /// Coche bleue « identité vérifiée » (site : `verifiedBadge`, 15 px).
  static void drawVerifiedBadge(Canvas canvas, Offset center,
      [double size = 15]) {
    _badgeDisc(canvas, center, size, const Color(0xFF2B6AFD), shadowAlpha: 0);
    final g = size * 10 / 15;
    drawSvg(canvas, PawGlyphs.check,
        Rect.fromCenter(center: center, width: g, height: g), Colors.white,
        stroke: 3.4);
  }

  /// 618 (PAM) — pin du classement sur le rond d'un membre, au MILIEU du
  /// bord gauche (seule place libre : couronne en haut à droite, coche en bas
  /// à droite, fusée en bas à gauche, point de statut en haut à gauche).
  /// [code] 1..3 = podium or / argent bleuté / bronze (chiffre), 4 = 1er Chef
  /// de meute (violet, patte dorée). Mêmes couleurs que `PawPinStyle618`.
  /// 641 — sur le petit rond d'un ami, le pin prend le coin gauche libre
  /// (voir `pawFriendCorner641`) : le milieu du bord toucherait le cœur.
  static void drawPin618(Canvas canvas, Offset center, int code, [double size = 16]) {
    if (code < 1 || code > 4) return;
    const fills = <int, List<Color>>{
      1: [Color(0xFFFFC96A), Color(0xFFCE7900)],
      2: [Color(0xFFCFDEFF), Color(0xFF6090FF)],
      3: [Color(0xFFFFCA6C), Color(0xFFCF3A0B)],
      4: [Color(0xFFFE8EAD), Color(0xFFCA255C)],
    };
    const inks = <int, Color>{
      1: Color(0xFF5A3C00),
      2: Color(0xFF1F3654),
      3: Color(0xFF4A2208),
    };
    final r = size / 2;
    final rect = Rect.fromCircle(center: center, radius: r);
    cssShadow(canvas, Path()..addOval(rect),
        dy: 1, blur: 3, color: PawMapLegend.ink.withValues(alpha: 0.35));
    canvas.drawCircle(center, r, Paint()..color = code == 4 ? const Color(0xFFFFB83F) : Colors.white);
    canvas.drawCircle(center, r - 1.5,
        Paint()..shader = cssLinear(rect.deflate(1.5), 135, fills[code]!));
    if (code == 4) {
      final g = size * 0.58;
      drawGlyph(canvas, PawGlyphs.paw(),
          Rect.fromCenter(center: center, width: g, height: g), const Color(0xFFFFD58A));
    } else {
      drawText(canvas, '$code', center, size * 0.58, inks[code]!, weight: FontWeight.w900);
    }
  }

  /// Point « en ligne » (vert) ou « hors ligne / signal perdu » (orange) :
  /// bord blanc 2 px inclus (site : `onlineDot`).
  static void drawOnlineDot(Canvas canvas, Offset center, double size,
      {bool online = true}) {
    _badgeDisc(canvas, center, size,
        online ? PawMapLegend.online : PawMapLegend.offline,
        borderW: 2);
  }

  static void drawDashedRing(Canvas canvas, Offset center, double radius,
      Color color, double width) {
    const dash = 5.0, gap = 3.5;
    final circumference = 2 * math.pi * radius;
    final n = (circumference / (dash + gap)).floor();
    final sweep = (circumference / n - gap) / radius;
    final step = 2 * math.pi / n;
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = width
      ..strokeCap = StrokeCap.round;
    final rect = Rect.fromCircle(center: center, radius: radius);
    for (var i = 0; i < n; i++) {
      canvas.drawArc(rect, i * step - math.pi / 2, sweep, false, paint);
    }
  }

  /// Goutte (épingle) : pointe en bas = position exacte (ancien dessin,
  /// conservé pour compatibilité).
  static Path dropPath(double cx, double cy, double r, double tipY) {
    final p = Path();
    p.moveTo(cx, tipY);
    p.cubicTo(cx - r * 0.30, tipY - r * 0.62, cx - r * 1.02, cy + r * 0.78,
        cx - r, cy);
    p.arcToPoint(Offset(cx + r, cy), radius: Radius.circular(r), clockwise: true);
    p.cubicTo(cx + r * 1.02, cy + r * 0.78, cx + r * 0.30, tipY - r * 0.62,
        cx, tipY);
    p.close();
    return p;
  }

  /// Goutte du site pour les PawSpots : un cercle de rayon [r] et une pointe
  /// à r·√2 sous son centre (carré aux 3 coins arrondis tourné de −45°).
  static Path spotDropPath(Offset c, double r) {
    const k = math.sqrt1_2;
    final tip = Offset(c.dx, c.dy + r * math.sqrt2);
    return Path()
      ..moveTo(tip.dx, tip.dy)
      ..lineTo(c.dx - r * k, c.dy + r * k)
      ..arcToPoint(Offset(c.dx + r * k, c.dy + r * k),
          radius: Radius.circular(r), largeArc: true, clockwise: true)
      ..close();
  }

  // ── étiquettes (v592 : mêmes pastilles que le site) ─────────────────────

  /// Style d'étiquette sous un rond.
  ///   · [me]      « Moi » : pilule ENCRE, texte blanc (Inter 700 11) ;
  ///   · [friend]  ami (« Vu il y a 5 j », prénom) : pilule blanche bordée
  ///               de ROSE, texte à la couleur du rôle ;
  ///   · [lost]    ami au signal perdu : crème, bord orange ;
  ///   · [name]    membre : étiquette blanche 20 px, Poppins 600 10,5.
  static void _paintPill(
    Canvas canvas, {
    required String text,
    required double cx,
    required double top,
    required TextStyle style,
    required double height,
    required double padX,
    required Color bg,
    Color? border,
    double borderW = 0,
    double shadowDy = 1,
    double shadowBlur = 4,
    double shadowSpread = 0,
    double shadowAlpha = 0.25,
    double maxWidth = 160,
    double rating = 0,
  }) {
    TextPainter? rp;
    const double star = 10;
    if (rating > 0) {
      rp = TextPainter(
        text: TextSpan(
            text: note671(rating),
            style: style.copyWith(
                color: PawMapLegend.darken(PawMapLegend.gold, 0.35))),
        textDirection: TextDirection.ltr,
        maxLines: 1,
      )..layout();
    }
    final extra = rp == null ? 0.0 : 4 + star + 1 + rp.width;
    final tp = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: TextDirection.ltr,
      maxLines: 1,
      ellipsis: '…',
    )..layout(maxWidth: math.max(10, maxWidth - 2 * padX - extra));
    final w = tp.width + 2 * padX + extra;
    final rect = RRect.fromRectAndRadius(
        Rect.fromLTWH(cx - w / 2, top, w, height), Radius.circular(height / 2));
    if (shadowAlpha > 0) {
      cssShadow(canvas, Path()..addRRect(rect),
          dy: shadowDy,
          blur: shadowBlur,
          spread: shadowSpread,
          color: PawMapLegend.ink.withValues(alpha: shadowAlpha));
    }
    if (border != null && borderW > 0) {
      canvas.drawRRect(rect, Paint()..color = border);
      canvas.drawRRect(rect.deflate(borderW), Paint()..color = bg);
    } else {
      canvas.drawRRect(rect, Paint()..color = bg);
    }
    final left = cx - w / 2 + padX;
    final ty = top + (height - tp.height) / 2;
    tp.paint(canvas, Offset(left, ty));
    if (rp != null) {
      final sx = left + tp.width + 4;
      drawIcon(canvas, Icons.star_rounded,
          Offset(sx + star / 2, top + height / 2), star + 1, PawMapLegend.gold);
      rp.paint(canvas, Offset(sx + star + 1, top + (height - rp.height) / 2));
    }
  }

  /// Étiquette « prénom » d'un membre (site : `nameTagHtml`) : 20 px, fond
  /// blanc, Poppins 600 10,5 #1B1616, ombre 0 2 6 −1.
  static void _paintNameTag(Canvas canvas, String text, double cx, double top,
      {double rating = 0}) {
    _paintPill(canvas,
        text: text,
        cx: cx,
        top: top,
        style: _pinStyle(10.5, FontWeight.w600, const Color(0xFF210702)),
        height: 20,
        padX: 8,
        bg: Colors.white,
        shadowDy: 2,
        shadowBlur: 6,
        shadowSpread: -1,
        shadowAlpha: 0.35,
        rating: rating);
  }

  // ── PERSONNES (ronds) ──────────────────────────────────────────────────

  /// Marge autour d'un rond (couronne, lueur, liserés des rôles). v592 :
  /// 22 px pour que la lueur PawBoost (jusqu'à ~26 px sur le site) s'éteigne
  /// DANS le bitmap au lieu d'être coupée.
  static const double memberMargin = 22;

  /// 607 (02/10) — marge ADAPTÉE au rond : 22 seulement pour la lueur
  /// PawBoost ; couronne / sélection 17 ; sinon 11. Mesuré au simulateur :
  /// la réserve de textures du SDK Google Maps iOS déborde (« Reached the max
  /// number of texture atlases … Failed to allocate texture space for
  /// marker ») et les marqueurs sortent alors coupés net. Un rond simple
  /// passe de 90 × 90 à 68 × 68 : −43 % de pixels.
  static double memberMarginFor({bool boosted = false, bool crown = false, bool selected = false}) =>
      boosted ? memberMargin : ((crown || selected) ? 17 : 11);

  /// Hauteur réservée AU-DESSUS du rond pour la bulle de prix (22 de bulle +
  /// 6 de pointe + marges).
  static const double priceBubbleZone = 32;

  /// Taille d'un bitmap de membre (avec la marge basse pour l'étiquette et,
  /// v592, la zone de la bulle de prix au-dessus).
  static double memberBitmapSize(double size,
          {bool withLabel = false, bool withBubble = false, double margin = memberMargin}) =>
      size +
      2 * margin +
      // 607 — 18 (et non 12) : l'ombre du prénom (flou 6, décalage 2) était
      // coupée au bas de l'image.
      (withLabel ? 18 : 0) +
      (withBubble ? priceBubbleZone : 0);

  /// v605 (30/09) — largeur du bitmap d'un rond de membre SANS photo : la
  /// bulle de prix plus large que le rond (bulle duo « 20 €|12 € », prix à
  /// 4 chiffres) était ROGNÉE des deux côtés — la v592 n'élargissait que le
  /// rond photo. Le rond reste centré (ancre x = 0,5) ; décaler le dessin de
  /// `(largeur − memberBitmapSize(size)) / 2`.
  ///
  /// 607 (02/10, travail de fond « bulles ») — le PRÉNOM sous le rond
  /// (« Christine H. ★ 4,9 », jusqu'à 160 px) n'était pas compté : l'image
  /// faisait 90 px et le nom sortait coupé des deux côtés. La largeur est
  /// maintenant celle du plus large des trois (rond, bulle, prénom), ombres
  /// comprises.
  static double memberBitmapWidth(double size,
      {String? priceBubble, String? priceLabel, double rating = 0, double margin = memberMargin}) {
    var w = memberBitmapSize(size, margin: margin);
    if (priceBubble != null && priceBubble.isNotEmpty) {
      w = math.max(w, priceBubbleBitmapWidth(priceBubble));
    }
    if (priceLabel != null && priceLabel.isNotEmpty) {
      w = math.max(w, nameTagWidth(priceLabel, rating: rating) + 20);
    }
    return w;
  }

  /// 607 — largeur EXACTE de l'étiquette prénom/prix sous un rond de membre
  /// (même calcul que `_paintPill` : texte mesuré, note, plafond 160).
  static double nameTagWidth(String text, {double rating = 0}) {
    final style = _pinStyle(10.5, FontWeight.w600, const Color(0xFF210702));
    double extra = 0;
    if (rating > 0) {
      final rp = TextPainter(
        text: TextSpan(text: note671(rating), style: style),
        textDirection: TextDirection.ltr,
        maxLines: 1,
      )..layout();
      extra = 4 + 10 + 1 + rp.width;
    }
    final tp = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: TextDirection.ltr,
      maxLines: 1,
      ellipsis: '…',
    )..layout(maxWidth: math.max(10, 160 - 16 - extra));
    return tp.width + 16 + extra;
  }

  /// Ancre verticale (0..1) d'un rond de membre : le centre du cercle.
  static double memberAnchorY(double size,
      {bool withLabel = false, bool withBubble = false, double margin = memberMargin}) {
    final zone = withBubble ? priceBubbleZone : 0.0;
    return (zone + margin + size / 2) /
        memberBitmapSize(size, withLabel: withLabel, withBubble: withBubble, margin: margin);
  }

  /// Rond de MEMBRE sans photo (site : `memberPinHtml` sans avatar) : disque
  /// en DÉGRADÉ du rôle (170°), liseré blanc 2,5, glyphe blanc du rôle ;
  /// ombre 0 5 12 −4 ; au zoom rue le prénom dessous et, v592, le prix dans
  /// une bulle à la couleur du service AU-DESSUS ([priceBubble]).
  static void paintMemberDot(
    Canvas canvas, {
    required String role,
    double size = PawMapLegend.memberSize,
    bool crown = false,
    bool verified = false,
    bool online = false,
    bool selected = false,
    double? boostPhase,
    String? priceLabel,
    double rating = 0,
    String? priceBubble,
    double margin = memberMargin,
    // 616 (PAM) — point de statut aussi HORS LIGNE (orange foncé plein) :
    // Daniel, 10/10 : « jamais la même pour tous ».
    bool offlineDot = false,
    int pin618 = 0, // 618 — pin du classement (0 = rien)
  }) {
    final bool withBubble = priceBubble != null && priceBubble.isNotEmpty;
    if (withBubble) {
      drawPriceBubble(canvas,
          cx: margin + size / 2,
          bottom: priceBubbleZone + margin - 3,
          text: priceBubble,
          role: role);
      canvas.save();
      canvas.translate(0, priceBubbleZone);
    }
    final r = size / 2;
    final c = Offset(margin + r, margin + r);
    final color = PawMapLegend.roleColor(role);
    final (light, dark) = PawMapLegend.ringGradient(color);
    final circle = Path()..addOval(Rect.fromCircle(center: c, radius: r));
    if (boostPhase != null) {
      // 628 — l'ombre AVANT le halo : le liseré blanc du PawBoost reste blanc.
      cssShadow(canvas, circle,
          dy: 2, blur: 6, color: PawMapLegend.ink.withValues(alpha: 0.35));
      drawBoostGlow(canvas, c, r, boostPhase, maxR: r + margin - 0.5);
    } else {
      cssShadow(canvas, circle,
          dy: 5,
          blur: 12,
          spread: -4,
          color: PawMapLegend.ink.withValues(alpha: 0.5));
    }
    if (selected) {
      canvas.drawCircle(
        c,
        r + 3.5,
        Paint()
          ..color = PawMapLegend.darken(color).withValues(alpha: 0.75)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.2,
      );
    }
    final rect = Rect.fromCircle(center: c, radius: r);
    // Liseré blanc 2,5 (compris dans le diamètre), puis le dégradé du rôle.
    canvas.drawCircle(c, r, Paint()..color = Colors.white);
    canvas.drawCircle(c, r - 2.5,
        Paint()..shader = cssLinear(rect, 170, [light, dark]));
    // Glyphe : boîte = diamètre − 2 × (20 % + liseré), comme le site.
    final inset = (size * 0.2).roundToDouble() + 2.5;
    drawGlyph(canvas, PawGlyphs.role(role), rect.deflate(inset), Colors.white);
    // 609 (Daniel : « que ça leur donne un plus ») — coche « identité
    // vérifiée » EN BAS À DROITE (comme sur l'avatar de la fiche publique),
    // jamais cachée par la fusée PawBoost (en bas à gauche) ni la couronne
    // (en haut à droite). Le point « en ligne » passe alors en haut à gauche.
    if (online || offlineDot) {
      final s = (size * 12 / 46).roundToDouble();
      drawOnlineDot(canvas, pawOnlineDotCenter(c, r, s, verified: verified), s,
          online: online);
    }
    if (boostPhase != null) {
      drawRocketBadge(canvas, Offset(c.dx - (r + 5 - 9), c.dy + r + 5 - 9), 18);
    }
    if (verified) {
      drawVerifiedBadge(canvas, pawVerifiedBadgeCenter(c, r));
    }
    if (crown) {
      _crownAt(canvas, c, r, PawMapLegend.crownMember);
    }
    if (pin618 > 0) drawPin618(canvas, Offset(c.dx - r, c.dy), pin618);
    if (priceLabel != null && priceLabel.isNotEmpty) {
      _paintNameTag(canvas, priceLabel, c.dx, c.dy + r + 4, rating: rating);
    }
    if (withBubble) canvas.restore();
  }

  /// Couronne en haut à droite (site : top −35 %, right −30 % de sa taille).
  static void _crownAt(Canvas canvas, Offset c, double r, double s) {
    drawCrown(canvas, crownCenter(c, r, s), s);
  }

  /// Centre de la couronne (coin haut-droit du rond, comme le site).
  static Offset crownCenter(Offset c, double r, double s) {
    final top = (s * 0.35).roundToDouble();
    final right = (s * 0.3).roundToDouble();
    return Offset(c.dx + r + right - s / 2, c.dy - r - top + s / 2);
  }

  /// 607 (PAM, capture de Daniel du 01/10) — l'œil barré de « Moi » (mode
  /// amis seulement) était en BAS À GAUCHE, exactement là où se pose la fusée
  /// PawBoost : les deux pastilles s'empilaient sur la photo. Il passe sur
  /// l'anneau en bas à DROITE (40° sous l'horizontale) — place libre chez
  /// « Moi », qui n'a jamais le point « en ligne » —, à l'écart de la
  /// couronne (haut-droit), de la fusée (bas-gauche) et de l'étiquette
  /// « Moi » (dessous). Si un point « en ligne » occupe ce coin, il monte en
  /// HAUT À GAUCHE.
  static Offset eyeOffBadgeCenter(Offset c, double r, {bool online = false}) {
    const a = 40 * math.pi / 180;
    final dx = r * math.cos(a), dy = r * math.sin(a);
    return online ? Offset(c.dx - dx, c.dy - dy) : Offset(c.dx + dx, c.dy + dy);
  }

  /// Couleurs de la bulle par service (dégradé clair → foncé ; pointe =
  /// foncé) : gardien bleu, promeneur vert, demande de propriétaire orange.
  static (Color, Color) priceBubbleColors(String role) {
    switch (role.toLowerCase()) {
      case 'sitter':
        return (const Color(0xFF598BFE), const Color(0xFF215DEB));
      case 'walker':
        return (const Color(0xFF1CBF5E), const Color(0xFF077A38));
      default:
        // v592 — orange FONCÉ de la marque (Daniel, 26/09).
        return (const Color(0xFFE53715), const Color(0xFFCF3A0B));
    }
  }

  /// Bulle de prix centrée en [cx], bas de la pointe en [bottom] (site :
  /// `priceBubbleHtml`) : 22 px, rayon 8, dégradé 170° du service, contour
  /// blanc 2, ombre 0 5 10 −4, icône 11 + texte Poppins 700 11,5, pointe
  /// 10 × 6 foncée 1 px sous la bulle.
  /// v594 — largeur de l'étiquette sous un rond photo (« Vu il y a 20 min »
  /// était coupée : plus large que l'image du rond).
  static double photoLabelWidth(String text) {
    final tp = TextPainter(
      text: TextSpan(
          text: text, style: _pinStyle(11, FontWeight.w700, Colors.white, inter: true)),
      textDirection: TextDirection.ltr,
      maxLines: 1,
    )..layout();
    return tp.width + 2 * 9.5 + 6;
  }

  /// 607 — largeur d'IMAGE nécessaire pour une bulle de prix : la bulle
  /// + son liseré blanc (2 × 2) + son ombre (flou 10, étalement −4 ≈ 7 de
  /// chaque côté). Avant : « + 8 » partout → bulles longues et duos coupés
  /// net à gauche et à droite (test pam607d : 44 px de bord touchés).
  static double priceBubbleBitmapWidth(String text) => priceBubbleWidth(text) + 20;

  /// v594 — largeur d'une bulle de prix ; « A|B » = bulle DUO gardien/promeneur.
  static double priceBubbleWidth(String text) {
    double w = 0;
    for (final part in text.split('|')) {
      final tp = TextPainter(
        text: TextSpan(
            text: part, style: _pinStyle(11.5, FontWeight.w700, Colors.white)),
        textDirection: TextDirection.ltr,
        maxLines: 1,
      )..layout();
      w += 8 + 11 + 4 + tp.width + 8;
    }
    return w;
  }

  /// v594 — Daniel (26/09) : beaucoup créent gardien + promeneur. UNE bulle,
  /// moitié bleue « maison · prix gardien », moitié verte « balade · prix
  /// promeneur ». [text] = « 20 €|12 € ».
  static void _drawDuoPriceBubble(Canvas canvas,
      {required double cx, required double bottom, required String text}) {
    final parts = text.split('|');
    final tps = [
      for (final part in parts.take(2))
        TextPainter(
          text: TextSpan(
              text: part,
              style: _pinStyle(11.5, FontWeight.w700, Colors.white)),
          textDirection: TextDirection.ltr,
          maxLines: 1,
        )..layout(),
    ];
    const double h = 22;
    const double iconS = 11;
    const double gap = 4;
    final widths = [for (final tp in tps) 8 + iconS + gap + tp.width + 8];
    final double w = widths.fold(0.0, (a, b) => a + b);
    final double top = bottom - 6 - 1 - h;
    final body = Rect.fromLTWH(cx - w / 2, top, w, h);
    final rect = RRect.fromRectAndRadius(body, const Radius.circular(8));
    cssShadow(canvas, Path()..addRRect(rect.inflate(2)),
        dy: 5,
        blur: 10,
        spread: -4,
        color: PawMapLegend.ink.withValues(alpha: 0.45));
    canvas.drawRRect(rect.inflate(2), Paint()..color = Colors.white);
    final (sl, sd) = priceBubbleColors('sitter');
    final (wl, wd) = priceBubbleColors('walker');
    // Pointe sous le milieu : moitié bleue, moitié verte.
    canvas.drawPath(
        Path()
          ..moveTo(cx - 5, top + h + 1)
          ..lineTo(cx, top + h + 1)
          ..lineTo(cx, top + h + 7)
          ..close(),
        Paint()..color = sd);
    canvas.drawPath(
        Path()
          ..moveTo(cx, top + h + 1)
          ..lineTo(cx + 5, top + h + 1)
          ..lineTo(cx, top + h + 7)
          ..close(),
        Paint()..color = wd);
    canvas.save();
    canvas.clipRRect(rect);
    final left = Rect.fromLTWH(body.left, top, widths[0], h);
    final right = Rect.fromLTWH(body.left + widths[0], top, w - widths[0], h);
    canvas.drawRect(left, Paint()..shader = cssLinear(left, 170, [sl, sd]));
    canvas.drawRect(right, Paint()..shader = cssLinear(right, 170, [wl, wd]));
    canvas.restore();
    // Filet blanc entre les deux moitiés.
    canvas.drawLine(Offset(right.left, top + 4), Offset(right.left, top + h - 4),
        Paint()
          ..color = Colors.white.withValues(alpha: 0.7)
          ..strokeWidth = 1);
    final icons = [PawGlyphs.msHome, PawGlyphs.msWalk];
    double x = body.left;
    for (var i = 0; i < tps.length; i++) {
      drawSvg(
          canvas,
          icons[i],
          Rect.fromCenter(
              center: Offset(x + 8 + iconS / 2, top + h / 2),
              width: iconS,
              height: iconS),
          Colors.white);
      tps[i].paint(canvas, Offset(x + 8 + iconS + gap, top + (h - tps[i].height) / 2));
      x += widths[i];
    }
  }

  static void drawPriceBubble(Canvas canvas,
      {required double cx,
      required double bottom,
      required String text,
      required String role}) {
    if (text.contains('|')) {
      _drawDuoPriceBubble(canvas, cx: cx, bottom: bottom, text: text);
      return;
    }
    final (light, dark) = priceBubbleColors(role);
    final String icon =
        role.toLowerCase() == 'walker' ? PawGlyphs.msWalk : PawGlyphs.msHome;
    final tp = TextPainter(
      text: TextSpan(
          text: text, style: _pinStyle(11.5, FontWeight.w700, Colors.white)),
      textDirection: TextDirection.ltr,
      maxLines: 1,
    )..layout();
    const double h = 22;
    const double iconS = 11;
    const double gap = 4;
    final double w = 8 + iconS + gap + tp.width + 8;
    final double top = bottom - 6 - 1 - h;
    final body = Rect.fromLTWH(cx - w / 2, top, w, h);
    final rect = RRect.fromRectAndRadius(body, const Radius.circular(8));
    cssShadow(canvas, Path()..addRRect(rect.inflate(2)),
        dy: 5,
        blur: 10,
        spread: -4,
        color: PawMapLegend.ink.withValues(alpha: 0.45));
    canvas.drawRRect(rect.inflate(2), Paint()..color = Colors.white);
    final tip = Path()
      ..moveTo(cx - 5, top + h + 1)
      ..lineTo(cx + 5, top + h + 1)
      ..lineTo(cx, top + h + 7)
      ..close();
    canvas.drawPath(tip, Paint()..color = dark);
    canvas.drawRRect(
        rect, Paint()..shader = cssLinear(body, 170, [light, dark]));
    drawSvg(
        canvas,
        icon,
        Rect.fromCenter(
            center: Offset(cx - w / 2 + 8 + iconS / 2, top + h / 2),
            width: iconS,
            height: iconS),
        Colors.white);
    tp.paint(canvas,
        Offset(cx - w / 2 + 8 + iconS + gap, top + (h - tp.height) / 2));
  }

  /// Rond PHOTO : Moi (56, anneau à la couleur de mon rôle, étiquette « Moi »),
  /// un ami (50, anneau rose) ou un membre avec photo (46, anneau du rôle).
  /// [avatar] null → glyphe blanc du rôle sur le dégradé.
  static void paintPhotoDot(
    Canvas canvas, {
    required ui.Image? avatar,
    required Color ringColor,
    required double size,
    String? label,
    Color? labelColor,
    bool crown = false,
    double crownSize = PawMapLegend.crownFriend,
    bool online = false,
    bool dashedRing = false,
    bool eyeOff = false,
    double? boostPhase,
    double? followPhase,
    bool dimmed = false,
    IconData fallbackIcon = Icons.pets_rounded,
    Color fallbackTint = PawMapLegend.owner,
    List<Color>? ringColors,
    // v590 — bulle de prix au-dessus du rond (null = aucune).
    String? priceBubble,
    String priceRole = 'sitter',
    // v592 — options du site (toutes facultatives) :
    bool verified = false,
    bool pawFollowGlow = false,
    PawPinLabelStyle? labelStyle,
    double margin = photoMargin,
    // v598 (28/09) — étiquette AU-DESSUS du rond (ami tout près de « Moi » :
    // « Vu il y a … » reste lisible au lieu d'être masquée). Le rond descend
    // de [photoLabelExtra] pour lui laisser la place ; l'ancre suit
    // ([photoAnchorY] avec labelAbove).
    bool labelAbove = false,
    // 616 (PAM) — point de statut aussi hors ligne (orange foncé plein).
    bool offlineDot = false,
    int pin618 = 0, // 618 — pin du classement (0 = rien)
    // 642 — « Moi » dit explicitement (à 40 pt, la taille ne le dit plus).
    // null = ancienne déduction (pointillé, œil barré ou taille ≥ 56).
    bool? me,
  }) {
    final bool withBubble = priceBubble != null && priceBubble.isNotEmpty;
    if (withBubble) {
      drawPriceBubble(canvas,
          cx: margin + size / 2,
          bottom: priceBubbleZone + margin - 3,
          text: priceBubble,
          role: priceRole);
      canvas.save();
      canvas.translate(0, priceBubbleZone);
    }
    _paintPhotoDotBody(
      canvas,
      avatar: avatar,
      ringColor: ringColor,
      size: size,
      label: label,
      labelColor: labelColor,
      crown: crown,
      crownSize: crownSize,
      online: online,
      dashedRing: dashedRing,
      eyeOff: eyeOff,
      boostPhase: boostPhase,
      followPhase: followPhase,
      dimmed: dimmed,
      fallbackIcon: fallbackIcon,
      fallbackTint: fallbackTint,
      ringColors: ringColors,
      verified: verified,
      pawFollowGlow: pawFollowGlow,
      labelStyle: labelStyle,
      margin: margin,
      labelAbove: labelAbove,
      offlineDot: offlineDot,
      pin618: pin618,
      me: me,
    );
    if (withBubble) canvas.restore();
  }

  static Color _veil(Color c, bool dimmed) =>
      dimmed ? Color.lerp(c, Colors.white, 0.45)! : c;

  static void _paintPhotoDotBody(
    Canvas canvas, {
    required ui.Image? avatar,
    required Color ringColor,
    required double size,
    String? label,
    Color? labelColor,
    bool crown = false,
    double crownSize = PawMapLegend.crownFriend,
    bool online = false,
    bool dashedRing = false,
    bool eyeOff = false,
    double? boostPhase,
    // v584 (25/09) — auréole VIOLETTE qui respire : la personne que je suis
    // en direct (PawFollow). Un seul halo par rond : PawBoost > PawFollow.
    double? followPhase,
    // v584 (25/09) — « signal perdu » : rond éteint à la couleur du rôle
    // (anneau plus clair, photo voilée), jamais gris.
    bool dimmed = false,
    IconData fallbackIcon = Icons.pets_rounded,
    Color fallbackTint = PawMapLegend.owner,
    // v585 → v592 : une personne à PLUSIEURS rôles = UN rond, entouré (comme
    // le site) d'un liseré blanc + d'un anneau PLEIN par rôle en plus.
    List<Color>? ringColors,
    bool verified = false,
    bool pawFollowGlow = false,
    PawPinLabelStyle? labelStyle,
    double margin = photoMargin,
    bool labelAbove = false,
    bool offlineDot = false,
    int pin618 = 0,
    bool? me,
  }) {
    final r = size / 2;
    final bool hasLabel = label != null && label.isNotEmpty;
    // v598 — étiquette au-dessus : le rond descend de la hauteur réservée à
    // l'étiquette (le bitmap garde la même taille, voir photoBitmapSize).
    final c = Offset(margin + r, margin + r + (labelAbove && hasLabel ? photoLabelZoneFor(margin) : 0));
    final bool isFriend = ringColor == PawMapLegend.friend;
    // 640 — ami en photo « comme le site » (voir [kPawFriendPhoto640]).
    final bool f640 = kPawFriendPhoto640 && isFriend;
    // 640 — pas de coche sur la photo d'un ami (comme la pastille 639) : le
    // point « en ligne » reste en bas à droite, le cœur garde le haut-gauche.
    final bool showVerified = verified && (!f640 || kPawPinVerified639);
    // 641 — ami à la petite taille (36 pt tout compris) : anneaux plus fins,
    // badges à l'échelle. Un rond d'ami plus grand (illustration « La balade
    // de Rex ») garde le dessin d'avant.
    final bool small641 =
        f640 && kPawFriendSmall641 && size <= kPawFriendSize640 + 0.01;
    final bool isMe = !isFriend &&
        (me ?? (dashedRing || eyeOff || size >= PawMapLegend.meSize));
    // 642 — « Moi » à la taille d'un ami (40 pt) : contour 2 + liseré 1,
    // badges de 16, lueur à l'échelle (site : `small` de photoPinHtml).
    final bool smallMe642 =
        isMe && kPawMeSmall642 && size <= kPawMeSize642 + 0.01;
    final double maxR = r + margin - 0.5;

    // Anneaux des autres rôles (site : `extraRoleRings`) — calculés AVANT le
    // halo : v594, Daniel (27/09) « quand il y a tous les halos, le PawBoost
    // de mon frère ne marche pas » : 3 anneaux (15 px) recouvraient la lueur,
    // qui partait du rond. Elle part maintenant du DERNIER anneau.
    // v597 — Daniel (27/09, validé) : plus d'anneaux de rôle EMPILÉS (ils
    // recouvraient la lueur PawBoost). Le CONTOUR de la photo porte les
    // rôles, comme le bouton « Profil » : 1 rôle = son dégradé, 2 ou 3 =
    // contour bicolore / tricolore, ordre fixe propriétaire → gardien →
    // promeneur. Un ami garde son halo ROSE, son contour = ses rôles.
    final roleSet = <Color>{...?ringColors};
    if (!isFriend) roleSet.add(ringColor);
    final List<Color> contour = [
      for (final k in const [PawMapLegend.owner, PawMapLegend.sitter, PawMapLegend.walker])
        if (roleSet.contains(k)) k,
    ];
    if (contour.isEmpty) contour.add(isFriend ? fallbackTint : ringColor);
    final double glowR = r;

    // 1. Halo : v605 — suivi en direct (la personne que JE suis) > PawBoost
    //    > PawFollow (famille) > ami > moi. Voir [pickPhotoHalo].
    final circle = Path()..addOval(Rect.fromCircle(center: c, radius: r));
    final halo = pickPhotoHalo(
        boosted: boostPhase != null,
        followed: followPhase != null,
        pawFollowGlow: pawFollowGlow,
        isFriend: isFriend,
        isMe: isMe);
    if (halo == PawPhotoHalo.follow) {
      drawGlow(canvas, c, glowR, followPhase!, PawMapLegend.pawFollow, maxR: maxR);
    } else if (halo == PawPhotoHalo.boost) {
      // 628 — l'ombre AVANT le halo : le liseré blanc du PawBoost reste blanc.
      cssShadow(canvas, circle,
          dy: 2, blur: 6, color: PawMapLegend.ink.withValues(alpha: 0.35));
      drawBoostGlow(canvas, c, glowR, boostPhase!, maxR: maxR);
    } else if (pawFollowGlow) {
      // 630 — PawFollow (famille) : violet net + liseré blanc, comme le site.
      drawCssGlow(canvas, c, glowR, maxR, PawMapLegend.pawFollow,
          [(8, 0, 0.92), (8, 24, 0.7)]);
      canvas.drawCircle(c, r + 3, Paint()..color = Colors.white);
    } else if (f640) {
      // 640 — le site : box-shadow 0 0 0 3px #fff, 0 0 0 7px #ff5ad2,
      // 0 0 18px 6px rgba(255,90,210,.6). Lueur, anneau rose NET, liseré blanc.
      // 641 — lueur à l'échelle du petit rond (elle ne le grossit pas).
      drawCssGlow(canvas, c, glowR, maxR, PawPin639.friend,
          small641 ? const [(5, 10, 0.55)] : const [(6, 18, 0.6)]);
      canvas.drawCircle(c, r + kPawFriendOut640,
          Paint()..color = _veil(PawPin639.friend, dimmed));
      canvas.drawCircle(c, r + kPawFriendWhite640, Paint()..color = Colors.white);
    } else if (isFriend) {
      // v594 — Daniel (26/09) : « le halo rose oui » (l'or non, la couronne
      // suffit). Lueur rose FIXE autour de chaque ami, sous PawBoost/suivi.
      drawCssGlow(canvas, c, glowR, maxR, PawMapLegend.friend,
          [(4, 0, 0.42), (6, 16, 0.62)]);
    } else if (isMe) {
      // Le site fait « pulser » un anneau autour de moi (`hps-pulse`) : sur
      // un bitmap fixe, un halo doux de la couleur de mon rôle.
      // 642 — petit « Moi » : lueur à l'échelle (40 / 56).
      drawCssGlow(
          canvas,
          c,
          r,
          maxR,
          ringColor,
          smallMe642
              ? const [(2, 0, 0.18), (2, 10, 0.30)]
              : const [(2, 0, 0.18), (3, 14, 0.30)]);
    }

    // 2. (v597) plus d'anneaux de rôle sous le rond : voir `contour`.

    // 3. Ombre du rond (628 : déjà dessinée sous le halo PawBoost).
    if (halo == PawPhotoHalo.boost) {
      // rien : voir ci-dessus
    } else if (boostPhase != null || followPhase != null) {
      cssShadow(canvas, circle,
          dy: 2, blur: 6, color: PawMapLegend.ink.withValues(alpha: 0.35));
    } else if (f640 && halo == PawPhotoHalo.friend) {
      // 640 — pas d'ombre sur le liseré blanc : l'anneau rose le détache.
    } else if (smallMe642) {
      cssShadow(canvas, circle,
          dy: 2, blur: 6, color: PawMapLegend.ink.withValues(alpha: 0.35));
    } else if (isFriend || isMe) {
      cssShadow(canvas, circle,
          dy: 3, blur: 8, color: PawMapLegend.ink.withValues(alpha: 0.35));
    } else {
      cssShadow(canvas, circle,
          dy: 5,
          blur: 12,
          spread: -4,
          color: PawMapLegend.ink.withValues(alpha: 0.5));
    }

    // 4. Anneau 3 px (dégradé 170° : rose pour un ami, rôle sinon), liseré
    //    blanc 2 px, puis la photo.
    //    641 — ami à la petite taille : 2 + 1 (voir kPawFriendInRing641).
    //    642 — « Moi » à 40 pt : 2 + 1 aussi.
    final bool thin = small641 || smallMe642;
    final double ring = thin ? kPawFriendInRing641 : 3.0;
    final double white = thin ? kPawFriendInWhite641 : 2.0;
    final rect = Rect.fromCircle(center: c, radius: r);
    final (tl, td) = PawMapLegend.ringGradient(fallbackTint);
    if (dashedRing) {
      canvas.drawCircle(c, r, Paint()..color = Colors.white);
      drawDashedRing(canvas, c, r - ring / 2, _veil(ringColor, dimmed), ring);
    } else if (contour.length == 1) {
      final pair = PawMapLegend.ringGradient(contour.first);
      canvas.drawCircle(
          c,
          r,
          Paint()
            ..shader = cssLinear(rect, 170,
                [_veil(pair.$1, dimmed), _veil(pair.$2, dimmed)]));
    } else {
      // Contour bi/tricolore : aplats nets, diagonale comme le site (135°).
      final n = contour.length;
      final colors = <Color>[];
      final stops = <double>[];
      for (var i = 0; i < n; i++) {
        final col = _veil(contour[i], dimmed);
        colors..add(col)..add(col);
        stops..add(i / n)..add((i + 1) / n);
      }
      canvas.drawCircle(
          c,
          r,
          Paint()
            ..shader = ui.Gradient.linear(
                rect.topLeft, rect.bottomRight, colors, stops));
    }
    canvas.drawCircle(c, r - ring, Paint()..color = Colors.white);
    final photoR = r - ring - white;
    final photoRect = Rect.fromCircle(center: c, radius: photoR);
    canvas.save();
    canvas.clipPath(Path()..addOval(photoRect));
    canvas.drawRect(photoRect,
        Paint()..shader = cssLinear(photoRect, 170, [tl, td]));
    if (avatar != null) {
      // « object-fit: cover » : on recadre au centre, jamais d'écrasement.
      final iw = avatar.width.toDouble(), ih = avatar.height.toDouble();
      final side = math.min(iw, ih);
      final src = Rect.fromLTWH((iw - side) / 2, (ih - side) / 2, side, side);
      canvas.drawImageRect(
        avatar,
        src,
        photoRect,
        Paint()
          ..filterQuality = FilterQuality.high
          ..isAntiAlias = true,
      );
    } else {
      // 667 — icône au trait du rôle, comme les pastilles v2.
      PawLine667.paint(
          canvas,
          fallbackIcon == Icons.home_rounded
              ? PawLine667.house
              : fallbackIcon == Icons.directions_walk_rounded
                  ? PawLine667.footprints
                  : PawLine667.paw,
          c,
          photoR * 1.2,
          Colors.white);
    }
    if (dimmed) {
      // Voile chaud à la couleur du rôle (jamais gris) : « signal perdu ».
      canvas.drawRect(
          photoRect,
          Paint()
            ..color = Color.lerp(fallbackTint, Colors.white, 0.35)!
                .withValues(alpha: 0.55));
    }
    canvas.restore();

    // 5. Pastilles (positions du site, en px CSS).
    // 616 — [offlineDot] : le point est aussi dessiné HORS LIGNE (orange
    // foncé plein), jamais la même pastille pour tout le monde.
    if (online || dimmed || offlineDot) {
      // 641 — jamais moins de 10 sur un ami (le point des pastilles normales).
      final double s0 = (size * 13 / 50).roundToDouble();
      final double s = small641 ? math.max(kPawFriendDot641, s0) : s0;
      drawOnlineDot(canvas, pawOnlineDotCenter(c, r, s, verified: showVerified), s,
          online: online && !dimmed);
    }
    if (boostPhase != null) {
      final s = isMe
          ? (smallMe642 ? kPawMeRocket642 : 20.0)
          : (small641 ? kPawFriendRocket641 : 18.0);
      final b = (s * 0.25).roundToDouble(), l = (s * 0.3).roundToDouble();
      drawRocketBadge(
          canvas, Offset(c.dx - (r + l - s / 2), c.dy + r + b - s / 2), s);
    }
    // 609 — coche en bas à droite, jamais sous la fusée ni la couronne.
    if (showVerified) {
      drawVerifiedBadge(canvas, pawVerifiedBadgeCenter(c, r));
    }
    if (eyeOff) {
      drawEyeOffBadge(canvas, eyeOffBadgeCenter(c, r, online: online || dimmed || offlineDot),
          smallMe642 ? kPawMeEyeOff642 : 20);
    }
    if (crown) {
      _crownAt(canvas, c, r, crownSize);
    }
    // 640 — le cœur : seulement quand le halo AFFICHÉ est celui d'ami (pas
    // sous PawBoost, suivi en direct ni PawFollow). Haut-gauche, à cheval sur
    // l'anneau rose — le coin opposé à la couronne.
    final bool heart640 = f640 && halo == PawPhotoHalo.friend;
    if (heart640) {
      drawHeartBadge640(canvas, pawFriendHeartCenter640(c, r));
    }
    if (pin618 > 0) {
      // 641 — sur le petit rond d'un ami, le milieu du bord gauche touche le
      // cœur (haut-gauche) et la fusée (bas-gauche) : le pin prend le coin
      // gauche resté libre (le cœur et la fusée ne sont jamais ensemble).
      drawPin618(
          canvas,
          small641
              ? pawFriendCorner641(c, r, -1, heart640 ? 1 : -1)
              : Offset(c.dx - r, c.dy),
          pin618);
    }

    // 6. Étiquette sous le rond (v598 : ou au-dessus, [labelAbove]).
    if (label != null && label.isNotEmpty) {
      final style = labelStyle ??
          (isMe
              ? PawPinLabelStyle.me
              : isFriend
                  ? (dimmed ? PawPinLabelStyle.lost : PawPinLabelStyle.friend)
                  : PawPinLabelStyle.name);
      // Haut de la pastille : sous le rond (+3 / +4), ou au-dessus (sa
      // hauteur + 3 au-dessus de l'anneau).
      // 640 — sous (ou sur) l'anneau rose d'un ami, pas dedans. Même écart
      // sous PawBoost ou suivi : l'étiquette ne saute pas quand le halo
      // change, et la place réservée par l'écran (kPawFriendLabelR640) est
      // toujours la bonne.
      final double out = f640 ? kPawFriendOut640 : 0;
      double top(double gap, double height) => labelAbove
          ? c.dy - r - out - 3 - height
          : c.dy + r + out + gap;
      switch (style) {
        case PawPinLabelStyle.me:
          _paintPill(canvas,
              text: label,
              cx: c.dx,
              top: top(3, 16.3),
              style: _pinStyle(11, FontWeight.w700, Colors.white, inter: true),
              height: 16.3,
              padX: 8,
              bg: PawMapLegend.ink,
              shadowAlpha: 0.22,
              shadowBlur: 4);
          break;
        case PawPinLabelStyle.friend:
        case PawPinLabelStyle.lost:
          final lost = style == PawPinLabelStyle.lost;
          _paintPill(canvas,
              text: label,
              cx: c.dx,
              top: top(3, 19.3),
              style: _pinStyle(
                  11,
                  FontWeight.w700,
                  lost
                      ? const Color(0xFFCF3A0B)
                      : (labelStyle == null ? fallbackTint : (labelColor ?? fallbackTint)),
                  inter: true),
              height: 19.3,
              padX: 9.5,
              bg: lost ? const Color(0xFFFFF5E1) : Colors.white,
              border: lost
                  ? PawMapLegend.owner
                  : (f640 ? PawPin639.friend : PawMapLegend.friend),
              borderW: 1.5);
          break;
        case PawPinLabelStyle.name:
          _paintNameTag(canvas, label, c.dx, top(4, 20));
          break;
      }
    }
  }

  static const double photoMargin = 22;
  /// v598 (28/09) — marge SERRÉE des ronds photo SANS halo dans l'app : le
  /// rond nu (anneau, couronne, point « en ligne », ombre) n'occupe que ~9 dp
  /// au-delà de son rayon ; 6 dp de vide en moins de chaque côté = −24 % de
  /// pixels par rond dans la réserve de textures du SDK iOS (cause des ronds
  /// rognés), sans rien changer à l'image. Les ronds à halo gardent 30.
  static const double photoMarginTight = 16;
  /// 607 — rond photo SANS couronne, œil barré ni halo : 11 dp suffisent
  /// (anneau, point « en ligne », ombre) — test pam607d.
  static const double photoMarginBare = 11;
  // v594 — marge des ronds À HALO (ami, PawBoost, suivi, plusieurs rôles) :
  // la lueur doit dépasser les 3 anneaux de rôles (15 px). Les autres ronds
  // gardent 22 : Google compte toute l'image comme zone de toucher, une
  // marge plus grande rendait le 1er appui moins précis (Daniel, 27/09).
  static const double photoMarginGlow = 30;
  /// 640 — marge d'une photo d'AMI (56) sans PawBoost ni suivi : 7 de liseré
  /// et d'anneau rose + la lueur. 26 → image de 108 pt, pas plus lourde que
  /// l'ami d'avant le 639 (50 + 2 × 30 = 110) dans la réserve de textures iOS.
  /// 641 — ami de 30 (36 tout compris) : 16 → image de 62 pt (3 d'anneau, le
  /// cœur qui dépasse de 10, la lueur) ; zone de toucher réduite d'autant.
  /// 642 — ami de 34 (40 tout compris) : même marge, image de 66 pt.
  static const double photoMarginFriend640 = kPawFriendSmall641 ? 16 : 26;
  /// Hauteur ajoutée au bitmap pour l'étiquette (sous le rond, ou au-dessus
  /// avec `labelAbove` — v598). 10 → 14 (v598) : avec la marge serrée, la
  /// queue d'ombre de la pastille touchait le bord du bitmap.
  static const double photoLabelExtra = 14;
  static double photoBitmapSize(double size,
          {bool withLabel = false, double margin = photoMargin}) =>
      size + 2 * margin + (withLabel ? photoLabelZoneFor(margin) : 0);

  /// 607 — place de l'étiquette sous (ou au-dessus) d'un rond photo, en plus
  /// de la marge : l'étiquette + son ombre dépassent de 31 dp le bord du
  /// rond ; à marge 11 il faut donc 20 (et non 14).
  static double photoLabelZoneFor(double margin) =>
      margin >= photoMarginTight ? photoLabelExtra : math.max(photoLabelExtra, 31 - margin);

  /// Ancre verticale (0..1) d'un rond photo : le centre du cercle.
  /// v598 — [labelAbove] : l'étiquette est au-dessus, le rond est descendu
  /// de [photoLabelExtra] (voir `_paintPhotoDotBody`).
  static double photoAnchorY(double size,
      {bool withLabel = false,
      bool withBubble = false,
      double margin = photoMargin,
      bool labelAbove = false}) {
    final zone = withBubble ? priceBubbleZone : 0.0;
    final double shift = withLabel && labelAbove ? photoLabelZoneFor(margin) : 0.0;
    return (zone + shift + margin + size / 2) /
        (photoBitmapSize(size, withLabel: withLabel, margin: margin) + zone);
  }

  // ── GROUPES ────────────────────────────────────────────────────────────

  /// 616 (PAM, demande Daniel 14/10 « quesitos du Trivial ») — parts d'un
  /// rond de regroupement : une part par rôle PRÉSENT (propriétaire →
  /// gardien → promeneur), proportionnelle à l'effectif. Un seul rôle (ou
  /// pas de détail) = une seule part pleine. Pure, testée (pam616).
  static List<({String role, double share})> memberClusterSlices(
      Map<String, int>? roleCounts, int count) {
    final out = <({String role, double share})>[];
    if (roleCounts != null) {
      var total = 0;
      for (final k in const ['owner', 'sitter', 'walker']) {
        total += math.max(0, roleCounts[k] ?? 0);
      }
      if (total > 0) {
        for (final k in const ['owner', 'sitter', 'walker']) {
          final v = math.max(0, roleCounts[k] ?? 0);
          if (v > 0) out.add((role: k, share: v / total));
        }
      }
    }
    if (out.isEmpty) out.add((role: 'sitter', share: 1.0));
    return out;
  }

  /// Rayon de la pastille blanche au centre d'un rond de groupe.
  static double memberClusterBadgeRadius(int count) =>
      count > 99 ? 13.5 : (count >= 10 ? 12.5 : 11.5);

  /// Groupe de MEMBRES (site : `memberClusterHtml`, 25/09) : un ROND plein,
  /// liseré blanc 2,5 ; fin anneau rose s'il contient un ami. Jamais un carré.
  /// 616 — le rond est découpé en PARTS aux couleurs des rôles présents
  /// (proportionnelles aux effectifs, `memberClusterSlices`) ; un seul rôle
  /// = rond uni au dégradé 160° du rôle. Le nombre est posé sur une pastille
  /// blanche au centre, à la couleur foncée du rôle dominant.
  /// 622 (parité site) — étiquette « dès X » sous un rond de groupe : hauteur
  /// et largeur de la pastille, et taille de l'image qui la contient.
  static const double clusterPriceH622 = 18;
  static double clusterPriceW622(String text) => _estTextW(text, 10) + 16;
  static Size memberClusterBitmap622(int count, String? priceLabel) {
    final base = memberClusterWidth(count) + 12;
    if (priceLabel == null || priceLabel.isEmpty) return Size(base, base);
    return Size(math.max(base, clusterPriceW622(priceLabel) + 8),
        base + clusterPriceH622 + 2);
  }

  static void paintMemberCluster(Canvas canvas, int count,
      {Map<String, int>? roleCounts,
      bool hasFriend = false,
      String? priceLabel,
      String priceRole = 'sitter'}) {
    final label = count > 99 ? '99+' : '$count';
    final slices = memberClusterSlices(roleCounts, count);
    String dom = slices.first.role;
    var best = -1.0;
    for (final sl in slices) {
      if (sl.share > best) {
        best = sl.share;
        dom = sl.role;
      }
    }
    final double size = count >= 10 ? 44 : 40;
    final box = memberClusterWidth(count);
    final bmp = memberClusterBitmap622(count, priceLabel);
    final c = Offset(bmp.width / 2, 6 + box / 2);
    final r = size / 2;
    final circle = Path()..addOval(Rect.fromCircle(center: c, radius: r));
    cssShadow(canvas, circle,
        dy: 3, blur: 8, color: PawMapLegend.ink.withValues(alpha: 0.35));
    if (hasFriend) {
      canvas.drawCircle(c, r + 2.5, Paint()..color = PawMapLegend.friend);
    }
    final rect = Rect.fromCircle(center: c, radius: r);
    canvas.drawCircle(c, r, Paint()..color = Colors.white);
    final inner = r - 2.5;
    if (slices.length == 1) {
      canvas.drawCircle(
          c,
          inner,
          Paint()
            ..shader = cssLinear(rect, 160,
                [PawMapLegend.roleColor(dom), PawMapLegend.roleDark(dom)]));
    } else {
      // Parts : départ à midi, sens horaire, propriétaire → gardien → promeneur.
      final arcRect = Rect.fromCircle(center: c, radius: inner);
      var start = -math.pi / 2;
      for (final sl in slices) {
        final sweep = 2 * math.pi * sl.share;
        canvas.drawArc(arcRect, start, sweep, true,
            Paint()..color = PawMapLegend.roleColor(sl.role));
        start += sweep;
      }
      // Fins traits blancs entre les parts (lisibilité, comme un camembert).
      start = -math.pi / 2;
      final sep = Paint()
        ..color = Colors.white
        ..strokeWidth = 1.5
        ..style = PaintingStyle.stroke;
      for (final sl in slices) {
        canvas.drawLine(
            c,
            Offset(c.dx + inner * math.cos(start), c.dy + inner * math.sin(start)),
            sep);
        start += 2 * math.pi * sl.share;
      }
    }
    // Pastille blanche + nombre à la couleur foncée du rôle dominant.
    final br = memberClusterBadgeRadius(count);
    canvas.drawCircle(c, br, Paint()..color = Colors.white);
    drawText(canvas, label, c, label.length > 2 ? 10 : 12,
        PawMapLegend.roleDark(dom));
    // 622 — « dès 12 €/jour » sous le rond, pastille PLEINE à la couleur du
    // rôle (bleu gardien / vert promeneur), texte blanc : jamais de gris.
    if (priceLabel != null && priceLabel.isNotEmpty) {
      _paintPill(canvas,
          text: priceLabel,
          cx: c.dx,
          top: 6 + box + 2,
          style: _pinStyle(10, FontWeight.w800, Colors.white),
          height: clusterPriceH622,
          padX: 8,
          bg: PawMapLegend.roleColor(priceRole),
          border: Colors.white,
          borderW: 1.5,
          shadowAlpha: 0.25);
    }
  }

  /// Côté du bitmap d'un groupe de membres, marge de 6 px déduite (le rond
  /// fait 40 / 44 px, l'ombre a besoin de place).
  static double memberClusterWidth(int count) => PawMapLegend.memberClusterHeight;

  /// Carré d'un groupe de LIEUX (site : `placeClusterHtml`) : 32 px blanc,
  /// rayon 8, bord 1,5 et chiffre à la couleur du type dominant.
  /// Groupe de PawSpots ([black]) (site : `spotClusterHtml`) : 36 px ENCRE,
  /// rayon 10, bord or 2, chiffre OR.
  static void paintSquareCluster(Canvas canvas, int count,
      {required Color tone, bool black = false}) {
    final label = count > 99 ? '99+' : '$count';
    final box = squareClusterBitmapSize();
    final c = Offset(box / 2, box / 2);
    final double s =
        black ? PawMapLegend.spotClusterSize : PawMapLegend.placeClusterSize;
    final rect = RRect.fromRectAndRadius(
        Rect.fromCenter(center: c, width: s, height: s),
        Radius.circular(black ? 10 : 8));
    cssShadow(canvas, Path()..addRRect(rect),
        dy: black ? 2 : 1,
        blur: black ? 6 : 4,
        color: PawMapLegend.ink.withValues(alpha: black ? 0.4 : 0.25));
    final borderW = black ? 2.0 : 1.5;
    // 667 — groupe de PawSpots : carré orange, chiffre blanc, liseré blanc.
    canvas.drawRRect(rect, Paint()..color = black ? Colors.white : tone);
    canvas.drawRRect(rect.deflate(borderW),
        Paint()..color = black ? const Color(0xFFD94E10) : Colors.white);
    drawText(
      canvas,
      label,
      c,
      black ? (label.length > 2 ? 11 : 13) : (label.length > 2 ? 10 : 12),
      black ? Colors.white : tone,
    );
  }

  static double squareClusterBitmapSize() => PawMapLegend.spotClusterSize + 20;

  // ── LIEUX (gouttes) ───────────────────────────────────────────────────

  static double dropHeight(double width) => width * 1.32 + 2 * dropMargin;
  static double dropBitmapWidth(double width) => width + 2 * dropMargin;
  // v592 — 12 px : le halo or des PawSpots (7 px sur le site) et l'ombre
  // tiennent dans le bitmap.
  static const double dropMargin = 12;

  /// Goutte de LIEU (site : `placePinHtml`) : épingle PLEINE à la couleur du
  /// type, bord blanc 1,6, ombre portée 0 2 3, glyphe blanc du type.
  /// [size] = largeur logique (30) ; la pointe tombe sur l'ancre de l'app.
  static void paintPlaceDrop(Canvas canvas,
      {required String category, double size = PawMapLegend.placeSize}) {
    const m = dropMargin;
    final k = size / 30;
    final tipY = m + size * 1.32;
    final dx = m;
    final dy = tipY - 37.7 * k;
    final color = PawMapLegend.placeColor(category);
    canvas.save();
    canvas.translate(dx, dy);
    canvas.scale(k, k);
    final pin = PawSvgPath.parse(PawGlyphs.placePin);
    cssShadow(canvas, pin,
        dy: 2, blur: 3, color: PawMapLegend.ink.withValues(alpha: 0.35));
    canvas.drawPath(pin, Paint()..color = color);
    canvas.drawPath(
        pin,
        Paint()
          ..color = Colors.white
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.6
          ..strokeJoin = StrokeJoin.round);
    final glyph = PawGlyphs.place[category];
    final box = const Rect.fromLTWH(6.5, 5.5, 16.8, 16.8);
    if (glyph != null) {
      drawSvg(canvas, glyph, box, Colors.white);
    } else {
      canvas.drawCircle(box.center, 16.8 * 4 / 24, Paint()..color = Colors.white);
    }
    canvas.restore();
  }

  /// Goutte PawSpot (site : `spotPinHtml`, 590 §6) : goutte (cercle + pointe),
  /// halo or 7 px, ombre 0 6 12 −4.
  ///   PawSpot : fond noir #3A3232 → #171212, patte or, contour or 2,5.
  ///   PawSpot doré (validé) : fond or #FFE08A → #F0B323 → #C98A08, patte
  ///   noire, contour blanc, éclat blanc.
  // v597 — Daniel (27/09, capture) : « sur les PawSpots il n'y a pas le nom,
  // sur le web oui ». Étiquette du site : fond #171212, contour or 1,5,
  // texte or #F5C542 Poppins 700 10, sous la pointe, 150 px max.
  static const double spotLabelZone = 22;
  static double spotLabelWidth(String text) {
    final tp = TextPainter(
      text: TextSpan(text: text, style: _pinStyle(10, FontWeight.w700, Colors.white)),
      textDirection: TextDirection.ltr,
      maxLines: 1,
    )..layout();
    // 607 — + 12 (et non + 4) : l'ombre du nom (flou 4) sortait de l'image
    // pour un nom au plafond de 150 px (coupé net, test pam607d).
    return math.min(150, tp.width + 2 * 7 + 3) + 12;
  }

  static void paintPawSpotLabel(Canvas canvas,
      {required String label,
      required double cx,
      required double top,
      bool dark = false}) {
    // 667 (pack) — nom du lieu : pastille crème, encre brune ; l'inverse de nuit.
    _paintPill(canvas,
        text: label,
        cx: cx,
        top: top,
        style: _pinStyle(10, FontWeight.w700,
            dark ? const Color(0xFFFFF7F0) : const Color(0xFF2B1712),
            height: 1.25),
        height: 17.5,
        padX: 8,
        bg: dark ? const Color(0xFF38241F) : const Color(0xFFFFFAF1),
        shadowAlpha: 0.25,
        maxWidth: 150);
  }

  /// 667 (pack « trois rôles ») — goutte ORANGE, liseré blanc, patte au trait ;
  /// PawSpot doré (validé) : goutte or, patte brune, éclat blanc. Même forme et
  /// même pointe qu'avant.
  static void paintPawSpotDrop(Canvas canvas,
      {required String type, bool golden = false}) {
    final double w = golden ? PawMapLegend.spotGoldSize : PawMapLegend.spotSize;
    final k = w / 40;
    const m = dropMargin;
    final r = w / 2;
    final tipY = m + w * 1.32;
    final c = Offset(m + r, tipY - r * math.sqrt2);
    final shape = spotDropPath(c, r);
    if (golden) {
      // Halo or qui suit la forme.
      canvas.drawPath(
          spotDropPath(c, r + 6 * k),
          Paint()
            ..color = const Color(0xFFFFAE24).withValues(alpha: 0.30)
            ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 0.8));
    }
    cssShadow(canvas, shape,
        dy: 3 * k, blur: 7 * k, color: const Color(0x52482117));
    // Le dégradé tourne avec la goutte : 170° − 45° = 125° à l'écran.
    final box = Rect.fromCircle(center: c, radius: r);
    canvas.drawPath(shape, Paint()..color = Colors.white);
    canvas.drawPath(
        spotDropPath(c, r - 3 * k),
        Paint()
          ..shader = golden
              ? cssLinear(box, 125, const [
                  Color(0xFFFFDFA4),
                  Color(0xFFFFCA53),
                  Color(0xFFF2A21C)
                ], const [
                  0,
                  0.5,
                  1
                ])
              : cssLinear(
                  box, 125, const [Color(0xFFFD6D1C), Color(0xFFF05712)]));
    PawLine667.paint(canvas, PawLine667.paw, c, 21 * k,
        golden ? const Color(0xFF532309) : Colors.white,
        stroke: 2.2, fill: golden);
    if (golden) {
      // Éclat blanc liseré d'encre, en haut à droite (top −4, right −5).
      final s = 15 * k;
      final sc = Offset(c.dx + r + 5 * k - s / 2, c.dy - r - 4 * k + s / 2);
      final sb = Rect.fromCenter(center: sc, width: s, height: s);
      drawSvg(canvas, PawGlyphs.sparkle, sb, Colors.white);
      drawSvg(canvas, PawGlyphs.sparkle, sb, const Color(0xFF532309),
          stroke: 1.2);
    }
  }

  // ── DEMANDES (bulles orange) ──────────────────────────────────────────

  static double _estTextW(String t, double fs) => t.runes.length * fs * 0.64 + 2;
  // 622 — largeur MESURÉE du prix (TextPainter, même style que le dessin) :
  // l'estimation surévaluait « dès 10 €/jour » de ~25 px, la bulle prenait
  // de la place pour rien dans le placement.
  static final Map<String, double> _reqTextW622 = <String, double>{};
  static double _reqPriceW(String price) => _reqTextW622.putIfAbsent(price, () {
        try {
          final tp = TextPainter(
            text: TextSpan(text: price, style: _pinStyle(12, FontWeight.w700, Colors.white)),
            textDirection: TextDirection.ltr,
            maxLines: 1,
          )..layout();
          return tp.width.ceilToDouble();
        } catch (_) {
          return _estTextW(price, 12);
        }
      });
  static double _reqBodyW(String? price) => (price == null || price.isEmpty)
      ? 28
      : 9 + 14 + 4 + _reqPriceW(price) + 9;
  static double _reqPillW(String? mine) =>
      (mine == null || mine.isEmpty) ? 0 : 14 + _estTextW(mine, 10);

  /// Bulle d'une demande de propriétaire (site : `requestBubbleHtml`) :
  /// 26 px, rayon 9, dégradé 170° #C92A12 → #9E1F0B (orange FONCÉ, v592), contour blanc 2, ombre
  /// 0 6 12 −4, pointe 12 × 7 foncée, icône 14 (maison / marcheur) + budget
  /// Poppins 700 12. [mineLabel] → pastille ENCRE « Ma demande » au-dessus
  /// (le propriétaire voit les siennes).
  static void paintRequestBubble(Canvas canvas,
      {String? priceLabel,
      required bool walking,
      double? boostPhase,
      String? mineLabel,
      int count = 1,
      // 667 — nombre de CANDIDATS sur « Ma demande » (même à 1).
      int candidates = 0,
      // 667 — carte de nuit : étiquette brune, encre claire.
      bool dark = false,
      // 09/12 (lot G) — couleur de la pastille (« Nouveau » : couleur du rôle).
      Color pillBg = PawMapLegend.ink}) {
    const m = 8.0;
    const H = PawMapLegend.requestBubbleHeight;
    const double h = 26;
    final boxW = requestBubbleWidth(priceLabel: priceLabel, mineLabel: mineLabel);
    final cx = m + boxW / 2;
    final bodyBottom = m + H - 1;
    final top = bodyBottom - h;
    final hasPrice = priceLabel != null && priceLabel.isNotEmpty;
    TextPainter? tp;
    if (hasPrice) {
      tp = TextPainter(
        text: TextSpan(
            text: priceLabel,
            style: _pinStyle(12, FontWeight.w700, Colors.white)),
        textDirection: TextDirection.ltr,
        maxLines: 1,
      )..layout();
    }
    final double pad = hasPrice ? 9 : 7;
    final double w = pad + 14 + (hasPrice ? 4 + tp!.width : 0) + pad;
    final bodyRect = Rect.fromLTWH(cx - w / 2, top, w, h);
    final body = RRect.fromRectAndRadius(bodyRect, const Radius.circular(13));
    if (boostPhase != null) {
      final s = 0.5 + 0.5 * math.sin(boostPhase * 2 * math.pi);
      canvas.drawRRect(
          body.inflate(3 + 2 * s),
          Paint()
            ..color = PawMapLegend.boost.withValues(alpha: 0.55 + 0.25 * s)
            ..maskFilter = MaskFilter.blur(BlurStyle.normal, 2.5 + 1.5 * s));
    } else {
      cssShadow(canvas, Path()..addRRect(body.inflate(2)),
          dy: 6,
          blur: 12,
          spread: -4,
          color: PawMapLegend.ink.withValues(alpha: 0.5));
    }
    // 667 (pack « trois rôles ») — disque orange au liseré blanc, maison ou
    // empreintes au trait ; avec un prix, la même forme s'allonge.
    final tip = Path()
      ..moveTo(cx - 6.5, bodyBottom + 1)
      ..lineTo(cx + 6.5, bodyBottom + 1)
      ..lineTo(cx, bodyBottom + 8)
      ..close();
    canvas.drawPath(tip, Paint()..color = Colors.white);
    canvas.drawRRect(body.inflate(2.5), Paint()..color = Colors.white);
    canvas.drawRRect(
        body, Paint()..shader = cssLinear(bodyRect, 160, const [PawPin639.ownerLight, PawPin639.owner]));
    PawLine667.paint(
        canvas,
        walking ? PawLine667.footprints : PawLine667.house,
        Offset(cx - w / 2 + pad + 7, top + h / 2),
        16,
        Colors.white,
        stroke: 2.4);
    if (tp != null) {
      tp.paint(canvas,
          Offset(cx - w / 2 + pad + 14 + 4, top + (h - tp.height) / 2));
    }
    if (mineLabel != null && mineLabel.isNotEmpty) {
      _paintPill(canvas,
          text: mineLabel,
          cx: cx,
          top: top - 17,
          // 667 — « Ma demande » : pastille crème, encre ; « Nouveau » garde
          // la couleur du rôle.
          style: _pinStyle(10, FontWeight.w700,
              pillBg == PawMapLegend.ink && !dark
                  ? const Color(0xFF2B1712)
                  : Colors.white),
          height: 16,
          padX: 7,
          bg: pillBg != PawMapLegend.ink
              ? pillBg
              : dark
                  ? const Color(0xFF38241F)
                  : const Color(0xFFFFFAF1),
          shadowAlpha: pillBg == PawMapLegend.ink ? 0.22 : 0);
    }
    if (boostPhase != null) {
      drawRocketBadge(canvas, Offset(cx - w / 2 - 1, bodyBottom - 2), 16);
    }
    // 622 (PAM, 25/10 — Daniel : « plusieurs pins maison au même endroit
    // s'empilent en paquet illisible ») — un GROUPE de demandes = une seule
    // bulle + pastille ENCRE au chiffre, posée DANS la marge de l'image (rien
    // ne dépasse sur la bulle voisine).
    final int badge = count > 1 ? count : candidates;
    if (badge > 0 && (count > 1 || candidates > 0)) {
      // Sous une étiquette, la pastille descend : elle ne couvre pas le texte.
      final bool under = mineLabel != null && mineLabel.isNotEmpty;
      final c = under
          ? Offset(bodyRect.right + 3, top + 9.5)
          : Offset(bodyRect.right - 2, top + 2);
      const r = 8.5;
      canvas.drawCircle(c, r + 1.5, Paint()..color = Colors.white);
      canvas.drawCircle(c, r, Paint()..color = const Color(0xFFEF2B69)); // 667
      final ctp = TextPainter(
        text: TextSpan(
            text: badge > 99 ? '99+' : '$badge',
            style: _pinStyle(badge > 9 ? 8.5 : 10, FontWeight.w800, Colors.white)),
        textDirection: TextDirection.ltr,
        maxLines: 1,
      )..layout();
      ctp.paint(canvas, c - Offset(ctp.width / 2, ctp.height / 2));
    }
  }

  static double requestBubbleWidth({String? priceLabel, String? mineLabel}) =>
      math.max(_reqBodyW(priceLabel), _reqPillW(mineLabel)) + 4;

  static double requestBubbleBitmapWidth(
          {String? priceLabel, String? mineLabel}) =>
      requestBubbleWidth(priceLabel: priceLabel, mineLabel: mineLabel) + 16;
  static double requestBubbleBitmapHeight() =>
      PawMapLegend.requestBubbleHeight + 8 + 7 + 8;
}

/// 607 (02/10) — densité des ronds de MEMBRES (les plus nombreux : 81 sur
/// 111 marqueurs à Paris zoom 13, 5,0 des 5,6 mégapixels de textures).
/// iOS : 2× (au lieu de 2,5×) — la réserve de textures du SDK Google Maps
/// iOS débordait (« Reached the max number of texture atlases », mesuré au
/// simulateur) et des marqueurs sortaient coupés net. Moi, amis, groupes :
/// densité de l'écran inchangée. Android : inchangé.
double pawMemberPinScale() =>
    defaultTargetPlatform == TargetPlatform.iOS ? 2.0 : pawPinRenderScale();

/// Style de l'étiquette sous un rond photo (v592, pastilles du site).
enum PawPinLabelStyle { me, friend, lost, name }

/// Rendu d'un peintre en image PNG — partagé par la carte (BitmapDescriptor)
/// et par la légende « ? » / les tests (Image.memory).
/// v589 — Daniel : « que les icônes des utilisateurs apparaissent nettes, HD,
/// pas de flou ». On dessine à la densité RÉELLE de l'écran (bornée 2×–4×).
double pawPinRenderScale() {
  try {
    final views = ui.PlatformDispatcher.instance.views;
    final dpr = views.isEmpty ? 3.0 : views.first.devicePixelRatio;
    // v598 (28/09) — iOS : 2,5× au lieu de 3×. Le SDK Google Maps iOS range
    // chaque image de marqueur dans une réserve de textures limitée (journal
    // « Reached the max number of texture atlases ») ; à 3× les ~80 ronds de
    // Paris la remplissaient à chaque changement d'image et sortaient ROGNÉS.
    // −31 % de pixels par rond, le plugin ne redessine pas (il ajuste l'échelle
    // de l'UIImage) : rendu quasi identique, réserve qui respire. Android : 3×.
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      return dpr.clamp(2.0, 2.5).toDouble();
    }
    return dpr.clamp(2.0, 4.0).toDouble();
  } catch (_) {
    return 3.0;
  }
}

/// Dessine [paint] dans une image de [logicalW] × [logicalH] px logiques à
/// la densité [scale] (par défaut celle de l'écran). Les polices des
/// épingles sont chargées avant (texte net, jamais la police de repli).
Future<ui.Image> renderPinImage(
  double logicalW,
  double logicalH,
  void Function(Canvas canvas) paint, {
  double? scale,
}) async {
  await ensurePawPinFonts();
  final double sc = scale ?? pawPinRenderScale();
  final recorder = ui.PictureRecorder();
  final canvas = Canvas(recorder);
  canvas.scale(sc, sc);
  paint(canvas);
  return recorder
      .endRecording()
      .toImage((logicalW * sc).ceil(), (logicalH * sc).ceil());
}

Future<Uint8List> renderPinPng(
  double logicalW,
  double logicalH,
  void Function(Canvas canvas) paint, {
  double? scale,
}) async {
  final img = await renderPinImage(logicalW, logicalH, paint, scale: scale);
  final bytes = await img.toByteData(format: ui.ImageByteFormat.png);
  img.dispose();
  return bytes!.buffer.asUint8List();
}

/// 01/12 — adresse de la photo d'un membre pour sa pastille : miniature 96 px centrée sur le visage pour
/// Cloudinary (les photos sont stockées en « c_limit,w_1600 », jusqu'à plusieurs centaines de Ko) ;
/// '' si l'adresse n'est pas une image https. Même règle que le site (`pawmap2610.ts`).
String pawPinPhotoUrl639(Object? raw) {
  final String url = (raw is Map ? (raw['url'] ?? '') : (raw ?? '')).toString().trim();
  if (!url.startsWith('https://') || url.contains(' ')) return '';
  final cdn = RegExp(r'^https://res\.cloudinary\.com/[^/]+/image/upload/');
  if (!cdn.hasMatch(url)) return url;
  return url.replaceFirst(RegExp(r'/image/upload/(?:(?:[a-z]{1,2}_[^/,]+,?)+/)?'),
      '/image/upload/c_fill,g_face,w_96,h_96,q_auto,f_jpg/');
}

/// Décode une photo (bytes) en `ui.Image`, PLUS PETIT côté = [target] (le
/// recadrage « cover » se fait au dessin : jamais de visage écrasé).
// v589 — 320 px : une photo nette même à 4× (rond « Moi » 56 dp ≈ 224 px).
Future<ui.Image?> decodeAvatar(Uint8List? bytes, {int target = 320}) async {
  if (bytes == null || bytes.isEmpty) return null;
  try {
    final buffer = await ui.ImmutableBuffer.fromUint8List(bytes);
    final codec = await ui.instantiateImageCodecWithSize(
      buffer,
      getTargetSize: (int w, int h) {
        if (w <= 0 || h <= 0) return ui.TargetImageSize(width: target);
        final shortest = math.min(w, h);
        if (shortest <= target) return ui.TargetImageSize(width: w, height: h);
        final k = target / shortest;
        return ui.TargetImageSize(
            width: (w * k).round(), height: (h * k).round());
      },
    );
    final frame = await codec.getNextFrame();
    return frame.image;
  } catch (_) {
    try {
      final codec = await ui.instantiateImageCodec(bytes, targetWidth: target);
      final frame = await codec.getNextFrame();
      return frame.image;
    } catch (_) {
      return null;
    }
  }
}

/// Cache des épingles de la carte (idée 10 : chaque épingle dessinée UNE fois
/// puis réutilisée). Clé = description complète de l'épingle. Les photos
/// (Moi, amis) sont téléchargées une fois et gardées en mémoire.
/// 607 — PNG 1 × 1 entièrement transparent (67 octets).
final Uint8List kPawTransparentPng = Uint8List.fromList(const <int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00,
  0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49,
  0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
]);

/// 612 — journal de MESURE (build `--dart-define=HPS_PROBE603=true`
/// seulement, jamais dans les stores) : durée de chaque image d'épingle.
const bool _kProbe612 = bool.fromEnvironment('HPS_PROBE603', defaultValue: false);

/// 657 — vignettes de profil : téléchargements simultanés au plus.
const int kPawAvatarParallel657 = 6;

/// 657 — une vignette qui a échoué n'est pas redemandée avant…
const Duration kPawAvatarRetryAfter657 = Duration(minutes: 10);

/// 657 — demi-étendue (degrés de latitude, degrés de longitude) de la zone
/// tenue pour « à l'écran » : la fenêtre de la carte au zoom donné, élargie
/// de [margin] (carte penchée en Balade, repères au bord). Pure.
(double, double) pawViewportHalfSpan657({
  required double lat,
  required double zoom,
  required double widthPx,
  required double heightPx,
  double margin = 2.0,
}) {
  final double cosLat = math.max(0.01, math.cos(lat * math.pi / 180).abs());
  final double metersPerPx = 156543.03392 * cosLat / math.pow(2, zoom);
  final double halfLat = (heightPx / 2) * metersPerPx * margin / 111320.0;
  final double halfLng =
      (widthPx / 2) * metersPerPx * margin / (111320.0 * cosLat);
  return (math.min(90.0, halfLat), math.min(180.0, halfLng));
}

class PawMapPinCache extends GetxService {
  final Map<String, BitmapDescriptor> _cache = {};
  final Set<String> _building = {};
  final Map<String, ui.Image?> _avatars = {};
  final Map<String, int> _avatarFails = {};

  /// Incrémenté à chaque épingle prête → l'écran reconstruit ses marqueurs.
  final RxInt rev = 0.obs;

  /// 607 (PAM, 02/10) — Daniel : « des mini-lags ». Chaque épingle prête
  /// incrémentait [rev] tout de suite : 80 ronds redessinés après un zoom =
  /// 80 reconstructions complètes de la carte, l'une après l'autre (mesuré :
  /// 24 à 31 reconstructions par parcours). Les épingles prêtes dans la même
  /// fenêtre de 48 ms ne déclenchent plus qu'UNE reconstruction.
  Timer? _revTimer;
  static final bool _inTests = Platform.environment.containsKey('FLUTTER_TEST');
  void _bumpRev() {
    if (_inTests) {
      rev.value++;
      return;
    }
    if (_revTimer != null) return;
    _revTimer = Timer(const Duration(milliseconds: 48), () {
      _revTimer = null;
      rev.value++;
    });
  }

  /// 607 — taille logique (px) de chaque image d'épingle produite ici, pour
  /// la passe de mise en page (`pawResolveCollisions`). Null = inconnue.
  static final Expando<Size> _sizes = Expando<Size>('pawPinSize');
  static Size? sizeOf(BitmapDescriptor d) => _sizes[d];
  static void rememberSize(BitmapDescriptor d, Size s) => _sizes[d] = s;

  /// 607 — image VIDE (1 × 1 transparent) posée le temps qu'une épingle se
  /// dessine, à la place de l'épingle Google rose/orange qui « clignotait »
  /// avant le vrai rond.
  static final BitmapDescriptor transparent =
      BitmapDescriptor.bytes(kPawTransparentPng, width: 1, height: 1);

  @override
  void onInit() {
    super.onInit();
    // v592 — polices des épingles prêtes avant la première épingle.
    unawaited(ensurePawPinFonts());
    // 639 — pastilles v2 les plus courantes dessinées dès le lancement.
    if (!_inTests) {
      unawaited(ensurePawPinFonts().then((_) => prewarm639()));
    }
    // v597 — Daniel (27/09) : « ma photo orange, puis ma photo de profil
    // charge : micro-lag ». Ma photo est demandée DÈS le lancement (la PawMap
    // est construite au démarrage), et relue depuis le disque (plus de
    // téléchargement à chaque ouverture de l'app).
    try {
      final profile =
          GetStorage().read<Map<String, dynamic>>(StorageKeys.userProfile);
      final raw = profile?['avatar'];
      final url = raw is Map ? (raw['url'] ?? '').toString() : (raw ?? '').toString();
      if (url.isNotEmpty) avatarFor(url);
    } catch (_) {/* pas de profil en mémoire : rien à précharger */}
  }

  static Directory? _diskDir;
  Future<File?> _diskFile(String url) async {
    try {
      _diskDir ??= Directory('${(await getTemporaryDirectory()).path}/pawmap_avatars');
      final d = _diskDir!;
      if (!await d.exists()) await d.create(recursive: true);
      return File('${d.path}/${md5.convert(utf8.encode(url))}.img');
    } catch (_) {
      return null;
    }
  }

  BitmapDescriptor? peek(String key) => _cache[key];

  /// Renvoie l'épingle en cache, sinon lance sa construction et renvoie null
  /// (l'appelant pose un repli et sera prévenu par [rev]).
  BitmapDescriptor? getOrBuild(
    String key,
    double logicalW,
    double logicalH,
    void Function(Canvas canvas) paint, {
    // v594 — « les bulles de prix s'affichent une fois sur deux » : en
    // passant le seuil de zoom, chaque épingle change d'image et, le temps
    // du dessin, la carte montrait une épingle Google rose. Avec [slot]
    // (un marqueur), on garde sa DERNIÈRE image jusqu'à la nouvelle.
    String? slot,
    // 607 — densité de rendu propre à cette image (null = écran).
    double? scale,
  }) {
    final cached = _cache[key];
    if (cached != null) {
      if (slot != null) _lastBySlot[slot] = cached;
      return cached;
    }
    if (_building.add(key)) {
      unawaited(_build(key, logicalW, logicalH, paint, scale));
    }
    return slot == null ? null : _lastBySlot[slot];
  }

  final Map<String, BitmapDescriptor> _lastBySlot = {};

  /// 639 — image d'une pastille v2 (clé = [PawPinSpec639.key]). Toutes les
  /// personnes dans le même état partagent UNE image.
  BitmapDescriptor? pin639(PawPinSpec639 s, {String? slot}) {
    final sz = pawPinBitmap639(s);
    return getOrBuild(s.key, sz.width, sz.height, (c) => paintPin639(c, s),
        slot: slot, scale: pawMemberPinScale());
  }

  /// 639 — pré-rendu des pastilles les plus courantes (7 combinaisons de
  /// rôles, avec et sans couronne) : prêtes avant la première épingle.
  /// Renvoie le nombre d'images demandées.
  int prewarm639() {
    var n = 0;
    for (final roles in kPawPrewarmRoles639) {
      for (final premium in const [false, true]) {
        pin639(PawPinSpec639(roles: roles, premium: premium));
        n++;
      }
    }
    return n;
  }

  // ── 612 (mesuré sur émulateur Android, carte chargée : 100 membres,
  // 50 PawSpots) — à l'ouverture, ~80 images d'épingles étaient dessinées
  // TOUTES EN MÊME TEMPS (jusqu'à 89 en cours, 2 s pour la plus lente), à
  // CHAQUE lancement de l'app, et la carte était reconstruite 6 fois en
  // 1,2 s. Désormais :
  // chaque image prête est gardée SUR DISQUE (dossier temporaire, par
  // version de l'app et densité d'écran) : aux ouvertures suivantes elle est
  // relue, pas redessinée.
  // ESSAYÉ ET RETIRÉ (mesuré) : limiter à 6 dessins à la fois + une
  // reconstruction toutes les 160 ms — 60 épingles prêtes en 2,5 s au lieu de
  // 0,3 s. Les dessins restent donc tous lancés en parallèle.
  int _running = 0;

  static Directory? _pinDir;
  static bool _pinDirTried = false;
  Future<Directory?> _pinDiskDir() async {
    if (_inTests) return null;
    if (_pinDirTried) return _pinDir;
    _pinDirTried = true;
    try {
      final info = await PackageInfo.fromPlatform();
      final root = Directory('${(await getTemporaryDirectory()).path}/pawmap_pins');
      final name = 'v${info.buildNumber}_${pawPinRenderScale().toStringAsFixed(2)}';
      final d = Directory('${root.path}/$name');
      if (!await d.exists()) {
        // Autre version de l'app (dessins peut-être changés) : on repart de zéro.
        if (await root.exists()) await root.delete(recursive: true);
        await d.create(recursive: true);
      }
      _pinDir = d;
    } catch (_) {
      _pinDir = null;
    }
    return _pinDir;
  }

  Future<void> _build(String key, double w, double h,
      void Function(Canvas canvas) paint, [double? scale]) async {
    await _buildNow(key, w, h, paint, scale);
  }

  Future<void> _buildNow(String key, double w, double h,
      void Function(Canvas canvas) paint, [double? scale]) async {
    _running++;
    final int t0 = _kProbe612 ? DateTime.now().millisecondsSinceEpoch : 0;
    try {
      Uint8List? png;
      var fromDisk = false;
      File? file;
      final dir = await _pinDiskDir();
      if (dir != null) {
        file = File('${dir.path}/${md5.convert(utf8.encode('$key|$w|$h|${scale ?? 0}'))}.png');
        try {
          if (await file.exists()) {
            final b = await file.readAsBytes();
            if (b.length > 60) {
              png = b;
              fromDisk = true;
            }
          }
        } catch (_) {/* fichier abîmé : on redessine */}
      }
      png ??= await renderPinPng(w, h, paint, scale: scale);
      if (!fromDisk && file != null) {
        unawaited(file.writeAsBytes(png, flush: false).then((_) {}, onError: (_) {}));
      }
      if (_kProbe612) {
        // ignore: avoid_print
        print('[P603] ${DateTime.now().millisecondsSinceEpoch} PIN '
            '${DateTime.now().millisecondsSinceEpoch - t0}ms en_cours=$_running '
            '${key.split(':').first} ${png.length}o ${fromDisk ? 'disque' : 'dessin'}');
      }
      final d = BitmapDescriptor.bytes(png, width: w);
      _sizes[d] = Size(w, h); // 607 — taille logique (mise en page)
      _cache[key] = d;
      _bumpRev();
    } catch (e) {
      debugPrint('[PawMapPinCache] $key : $e');
    } finally {
      _building.remove(key);
      _running--;
    }
  }

  /// Photo décodée d'un membre, ou null si pas (encore) disponible. Un
  /// téléchargement est lancé au premier appel ; [rev] bouge quand elle
  /// arrive. Trois échecs → on reste sur le glyphe blanc.
  ui.Image? avatarFor(String url, {double? lat, double? lng}) {
    if (url.isEmpty || !url.startsWith('http')) return null;
    if (_avatars.containsKey(url)) return _avatars[url];
    if ((_avatarFails[url] ?? 0) >= 3) return null;
    if (Perf657.on) {
      // 657 — une vignette qui vient d'échouer n'est pas redemandée avant
      // 10 minutes (avant : redemandée à chaque redessin, 8 s d'attente à
      // chaque fois, jusqu'à 3 échecs).
      final failedAt = _avatarFailAt657[url];
      if (failedAt != null &&
          Perf657.now.difference(failedAt) < kPawAvatarRetryAfter657) {
        return null;
      }
      // 657 — repère hors de l'écran : sa vignette attend qu'il y entre
      // (les épingles sont redessinées à chaque arrêt de la caméra).
      if (!avatarOnScreen657(lat, lng)) return null;
      if (_building.add('avatar:$url')) {
        _avatarQueue657.add(url);
        _pumpAvatars657();
      }
      return null;
    }
    if (_building.add('avatar:$url')) {
      unawaited(_downloadAvatar(url));
    }
    return null;
  }

  // ── 657 — vignettes de profil : file d'attente, échecs mémorisés ────────
  // Journal réel (07/12) : des dizaines d'« attente dépassée » (8 s) par
  // téléphone. Toutes les vignettes partaient ensemble (jusqu'à 400 membres
  // dessinés), y compris celles des repères hors écran.
  final List<String> _avatarQueue657 = <String>[];
  final Map<String, DateTime> _avatarFailAt657 = <String, DateTime>{};
  int _avatarRunning657 = 0;
  bool _avatarFailLogged657 = false;
  int _avatarFailCount657 = 0;

  /// Tests : téléchargement remplaçable (null = vrai réseau).
  @visibleForTesting
  Future<Uint8List?> Function(String url)? debugFetchAvatar657;

  /// Tests : nombre de téléchargements en cours / en attente / d'échecs.
  @visibleForTesting
  int get debugAvatarRunning657 => _avatarRunning657;
  @visibleForTesting
  int get debugAvatarQueued657 => _avatarQueue657.length;
  @visibleForTesting
  int get debugAvatarFails657 => _avatarFailCount657;

  void _pumpAvatars657() {
    while (_avatarRunning657 < kPawAvatarParallel657 &&
        _avatarQueue657.isNotEmpty) {
      final url = _avatarQueue657.removeAt(0);
      _avatarRunning657++;
      unawaited(_downloadAvatar(url).whenComplete(() {
        _avatarRunning657--;
        _pumpAvatars657();
      }));
    }
  }

  /// Un seul événement de journal par session pour les vignettes ratées
  /// (avant : un par photo et par essai).
  void _avatarFailed657(String url, Object? e, StackTrace? st) {
    _avatarFails[url] = (_avatarFails[url] ?? 0) + 1;
    if (!Perf657.on) {
      // 656 : une ligne par exception (une réponse 404 n'était pas notée).
      if (e != null) {
        AppLog655.warn('LOAD_FAILED', screen: 'pawmap_pins', error: e, stack: st);
      }
      return;
    }
    _avatarFailAt657[url] = Perf657.now;
    _avatarFailCount657++;
    if (_avatarFailLogged657) return;
    _avatarFailLogged657 = true;
    AppLog655.warn('LOAD_FAILED',
        screen: 'pawmap_pins',
        error: e,
        stack: st,
        message: 'vignette de profil PawMap non chargée '
            '(une seule ligne par session)');
  }

  // Zone visible de la carte (posée par l'écran à chaque mouvement).
  double? _vpLat657;
  double? _vpLng657;
  double _vpHalfLat657 = 0;
  double _vpHalfLng657 = 0;

  /// L'écran dit où regarde la carte : centre, zoom, taille en points.
  void setViewport657({
    required double lat,
    required double lng,
    required double zoom,
    required double widthPx,
    required double heightPx,
  }) {
    final span = pawViewportHalfSpan657(
        lat: lat, zoom: zoom, widthPx: widthPx, heightPx: heightPx);
    _vpLat657 = lat;
    _vpLng657 = lng;
    _vpHalfLat657 = span.$1;
    _vpHalfLng657 = span.$2;
  }

  /// Faux seulement si la position ET la zone visible sont connues et que le
  /// point est hors de la zone (marge comprise). Dans le doute : à l'écran.
  bool avatarOnScreen657(double? lat, double? lng) {
    final cLat = _vpLat657;
    final cLng = _vpLng657;
    if (lat == null || lng == null || cLat == null || cLng == null) return true;
    if ((lat - cLat).abs() > _vpHalfLat657) return false;
    var d = (lng - cLng).abs();
    if (d > 180) d = 360 - d;
    return d <= _vpHalfLng657;
  }

  Future<void> _downloadAvatar(String url) async {
    // v597 — copie disque (l'URL change quand la photo change : clé sûre).
    final int t0 = _kProbe612 ? DateTime.now().millisecondsSinceEpoch : 0;
    final file = await _diskFile(url);
    try {
      if (file != null && await file.exists()) {
        final img = await decodeAvatar(await file.readAsBytes());
        if (img != null) {
          if (_kProbe612) {
            // ignore: avoid_print
            print('[P603] ${DateTime.now().millisecondsSinceEpoch} PHOTO disque '
                '${DateTime.now().millisecondsSinceEpoch - t0}ms');
          }
          _avatars[url] = img;
          _bumpRev();
          _building.remove('avatar:$url');
          return;
        }
      }
    } catch (e, st) {
      // 657 — copie abîmée : une ligne par session au plus, puis on
      // retélécharge (PERF657=off : une ligne à chaque fois, comme en 656).
      if (!Perf657.on || !_avatarDiskLogged657) {
        _avatarDiskLogged657 = true;
        AppLog655.warn('LOAD_FAILED', screen: 'pawmap_pins', error: e, stack: st);
      }
      /* copie abîmée : on retélécharge */
    }
    try {
      final fake = debugFetchAvatar657;
      Uint8List? bytes;
      if (fake != null) {
        bytes = await fake(url);
      } else {
        final resp = await http.get(
          Uri.parse(url),
          headers: const {'User-Agent': 'Mozilla/5.0 (HoPetSit)'},
        ).timeout(const Duration(seconds: 8));
        if (resp.statusCode == 200 && resp.bodyBytes.isNotEmpty) {
          bytes = resp.bodyBytes;
        }
      }
      if (bytes != null && bytes.isNotEmpty) {
        _avatars[url] = await decodeAvatar(bytes);
        if (_kProbe612) {
          // ignore: avoid_print
          print('[P603] ${DateTime.now().millisecondsSinceEpoch} PHOTO reseau '
              '${DateTime.now().millisecondsSinceEpoch - t0}ms');
        }
        _bumpRev();
        if (file != null && _avatars[url] != null) {
          unawaited(file.writeAsBytes(bytes, flush: false).then((_) {}, onError: (_) {}));
        }
        return;
      }
      _avatarFailed657(url, null, null);
    } catch (e, st) {
      _avatarFailed657(url, e, st);
    } finally {
      _building.remove('avatar:$url');
    }
  }

  bool _avatarDiskLogged657 = false;

  /// Vide les épingles (pas les photos) — après un changement de langue ou
  /// de thème, les libellés doivent être redessinés.
  void invalidatePins() {
    _cache.clear();
    rev.value++;
  }
}

/// 609 — centre de la coche « identité vérifiée » : en bas à DROITE du rond
/// (symétrique de la fusée PawBoost, en bas à gauche).
Offset pawVerifiedBadgeCenter(Offset c, double r, [double size = 15]) =>
    Offset(c.dx + (r + 2 - size / 2), c.dy + r + 1 - size / 2);

/// 609 — point « en ligne » : en bas à droite, ou en HAUT À GAUCHE quand la
/// coche « vérifiée » occupe le bas à droite (jamais l'un sur l'autre).
Offset pawOnlineDotCenter(Offset c, double r, double s, {bool verified = false}) =>
    verified
        ? Offset(c.dx - r + s / 2, c.dy - r + s / 2)
        : Offset(c.dx + r - s / 2, c.dy + r - s / 2);

// ═══════════════════════════════════════════════════════════════════════════
// 639 — PASTILLES v2 (maquette docs/design_handoff_pawmap_pastilles_v2)
// ═══════════════════════════════════════════════════════════════════════════
// Une pastille de 32 pt, pleine couleur, sans anneau blanc ; halos fins,
// petits badges, groupes blancs à anneau partagé, bulle de prix claire.
// Tout est PUR (aucun état, aucune donnée) : la carte fabrique une
// [PawPinSpec639], la met en cache par sa [PawPinSpec639.key], et l'ancre
// EXACTEMENT sur le centre du disque ([pawPinAnchor639]).
// Les couleurs de cette section ne servent QUE sur la carte (CONTRATS §6).

/// Interrupteur du dessin v2 sur la carte. `false` = retour aux ronds à
/// anneau d'avant le 639 (pawmap_ring2610.dart), sans autre changement.
const bool kPawPins639 = bool.fromEnvironment('PAWMAP_PINS_V2', defaultValue: true);

/// Amis (hors « en direct ») en pastille v2 + halo fuchsia + cœur, comme la
/// maquette. `false` = retour aux ronds photo d'avant le 639.
const bool kPawFriendPastille639 = true;

/// 640 (PAM, retour de Daniel du 10/11 : « les cœurs amis, ça s'affiche mal »,
/// « ma photo de profil grande comme celle de mes amis ») — un AMI (position
/// de profil ET partage en direct) est dessiné en PHOTO, à la taille de
/// « Moi » (56), avec un liseré blanc 3, un anneau ROSE net 4, une lueur rose
/// et un cœur de 20 px en haut à gauche — comme le site. `false` = retour
/// exact à la pastille + mini cœur du 639 (essai sans toucher au code :
/// `--dart-define=PAWMAP_FRIEND_PHOTO=false`).
const bool kPawFriendPhoto640 =
    bool.fromEnvironment('PAWMAP_FRIEND_PHOTO', defaultValue: true);

/// La pastille d'ami du 639 n'est posée que si la photo 640 est coupée.
const bool kPawFriendPin639 = kPawFriendPastille639 && !kPawFriendPhoto640;

/// 641 (PAM, retour de Daniel du 10/11 : « les pastilles amis sont trop
/// grandes, il faudra les faire juste un peu plus grosses que les pastilles
/// normales ») — la photo d'un ami faisait 70 pt TOUT COMPRIS (photo 56 +
/// liseré blanc 3 + anneau rose 4 de chaque côté) à côté d'une pastille
/// normale de 32 pt ([kPawPinDiscR639] × 2) : 2,2 fois sa taille. Elle fait
/// maintenant [kPawFriendScale641] fois la pastille normale, tout compris.
/// `false` = retour exact aux tailles du 640 (essai sans toucher au code :
/// `--dart-define=PAWMAP_FRIEND_SMALL=false`).
const bool kPawFriendSmall641 =
    bool.fromEnvironment('PAWMAP_FRIEND_SMALL', defaultValue: true);

/// LE réglage : taille d'un ami (anneau rose compris) / pastille normale.
/// 1,125 = +12,5 % → 36 pt au 641. Tout le reste en découle.
/// 642 (Daniel, 11/11 : « la pastille amis légèrement plus grande ») — 1,25 :
/// 40 pt tout compris, photo de 34 (30 avant). Jumeau de `FRIEND_PX_641 = 34`
/// du site.
const double kPawFriendScale641 = 1.25;

/// Diamètre d'un ami TOUT COMPRIS (photo, contour, liseré blanc, anneau rose).
const double kPawFriendTotal641 = 2 * kPawPinDiscR639 * kPawFriendScale641;

/// Largeur de ce qui entoure la photo d'un ami : liseré blanc + anneau rose
/// (641 : 1 + 2 ; 640 : 3 + 4).
const double kPawFriendWhite640 = kPawFriendSmall641 ? 1 : 3;
const double kPawFriendRing640 = kPawFriendSmall641 ? 2 : 4;
const double kPawFriendOut640 = kPawFriendWhite640 + kPawFriendRing640;

/// 641 — dans le rond d'un ami : contour de rôle 2 + liseré blanc 1 (les
/// autres ronds photo gardent 3 + 2) : la photo garde 28 pt sur 34 (642).
const double kPawFriendInRing641 = 2;
const double kPawFriendInWhite641 = 1;

/// Taille du rond d'un ami (contour de rôle compris, SANS liseré blanc ni
/// anneau rose) : 34 en 642 (40 tout compris ; 30 / 36 au 641) ; 56 en 640 ;
/// 50 avant.
const double kPawFriendSize640 = kPawFriendPhoto640
    ? (kPawFriendSmall641
        ? kPawFriendTotal641 - 2 * kPawFriendOut640
        : PawMapLegend.meSize)
    : PawMapLegend.friendSize;

/// Rayon RÉSERVÉ à un ami dans les collisions (ce qui se voit + 0,5) :
/// 20 + 0,5 en 642 (18 + 0,5 au 641) ; 28 + 7 + 0,5 en 640 ; 25 + 2,5 avant.
const double kPawFriendBoxR640 = kPawFriendPhoto640
    ? kPawFriendSize640 / 2 + kPawFriendOut640 + 0.5
    : PawMapLegend.friendSize / 2 + 2.5;

/// Rayon d'où part l'étiquette d'un ami (elle se pose 3 pt plus loin).
const double kPawFriendLabelR640 = kPawFriendPhoto640
    ? kPawFriendSize640 / 2 + kPawFriendOut640
    : PawMapLegend.friendSize / 2;

/// Couronne Premium d'un ami : 16 en 641 (la pastille normale porte un rond
/// or de 14 + liseré) ; celle de « Moi » en 640.
const double kPawFriendCrown640 = kPawFriendPhoto640
    ? (kPawFriendSmall641 ? 16 : PawMapLegend.crownMe)
    : PawMapLegend.crownFriend;

/// Taille du cœur d'ami sur la photo (liseré blanc compris) : 16 en 641 (le
/// cœur de la pastille 639 fait 18), 20 en 640.
const double kPawFriendHeart640 = kPawFriendSmall641 ? 16 : 20;

/// 642 (Daniel, 11/11 : « ajuste ma pastille à la même taille que amis ») —
/// « Moi » passe de 56 à 40 pt : exactement la taille d'un ami avec son anneau
/// rose (34 + 2 × 3). Contour 2 + liseré 1, badges (couronne, fusée, œil
/// barré) de 16, lueur à l'échelle — comme le site. `false` = « Moi » à 56
/// comme avant (essai : `--dart-define=PAWMAP_ME_SMALL=false`). Jumeau de
/// `ME_SMALL_1111` / `ME_PX_1111` du site.
const bool kPawMeSmall642 =
    bool.fromEnvironment('PAWMAP_ME_SMALL', defaultValue: true);

/// Diamètre du rond « Moi » : 40 (642) ou 56 (coupe-circuit).
const double kPawMeSize642 =
    kPawMeSmall642 ? 2 * kPawPinDiscR639 * 1.25 : PawMapLegend.meSize;

/// Couronne, fusée PawBoost et œil barré de « Moi » (site : 16 en petit).
const double kPawMeCrown642 = kPawMeSmall642 ? 16 : PawMapLegend.crownMe;
const double kPawMeRocket642 = kPawMeSmall642 ? 16 : 20;
const double kPawMeEyeOff642 = kPawMeSmall642 ? 16 : 20;

/// Rayon RÉSERVÉ à « Moi » dans les collisions (rond + 2, comme le site :
/// `ME_PX_1111 / 2 + 2`) et rayon d'où part son étiquette.
const double kPawMeBoxR642 = kPawMeSize642 / 2 + 2;
const double kPawMeLabelR642 = kPawMeSize642 / 2;

/// 641 — fusée PawBoost et point « en ligne » d'un ami à la petite taille.
const double kPawFriendRocket641 = 16;
const double kPawFriendDot641 = 10;

/// 641 — centre d'un badge posé au MILIEU de l'anneau rose d'un ami, à 45° :
/// [sx] / [sy] = −1 (gauche / haut) ou +1 (droite / bas).
Offset pawFriendCorner641(Offset c, double r, int sx, int sy) {
  final double d =
      (r + kPawFriendWhite640 + kPawFriendRing640 / 2) * math.sqrt1_2;
  return Offset(c.dx + sx * d, c.dy + sy * d);
}

/// La coche « identité vérifiée » : absente de la maquette v2 (639), demandée
/// par Daniel le 17/12/2026 (pack « PawMap, trois rôles ») — rosace bleue sur
/// blanc, en bas à droite, seulement quand le SERVEUR dit que l'identité est
/// vérifiée. `false` = ne plus la dessiner.
const bool kPawPinVerified639 = true;

/// 667 — liseré blanc autour du disque (pack : 39 pt tout compris).
const double kPawPinRim667 = 2.5;

/// Images de l'onde PawFollow (1,8 s ÷ 6 = la minuterie 300 ms de la carte).
const int kPawWaveSteps639 = 6;

/// 640 (PAM, retour de Daniel du 10/11 : « la fluidité de la carte est un peu
/// molle ») — coupe-circuit des deux allègements MESURÉS dans
/// test/pawmap640_fluidite_test.dart (ce que la carte renvoie au moteur natif
/// à chaque battement, carte immobile) :
///   · la photo d'un ami boosté refaisait respirer le halo PawBoost (4 images,
///     1,67 battement/s → 1,7 image de 88 Ko par seconde et par ami ; la
///     pastille du 639 avait un halo FIXE → 0). Son halo est FIXE, à son
///     plein ([kPawFriendBoostPhase640]) ;
///   · l'onde PawFollow (6 images, 3,33 battements/s) renvoyait une image par
///     membre PawFollow et par battement, sans plafond (20 membres → 66,7
///     images/s, 1 120 Ko/s). Au-delà de [kPawWaveMax640] pastilles en onde,
///     leur halo violet est FIXE (plus d'onde, plus de minuterie).
/// `false` = comportement d'avant (essai sans toucher au code :
/// `--dart-define=PAWMAP_SMOOTH=false`).
const bool kPawSmooth640 = bool.fromEnvironment('PAWMAP_SMOOTH', defaultValue: true);

/// Le halo PawBoost d'un ami en photo ne respire plus (voir [kPawSmooth640]).
const bool kPawFriendBoostFixed640 = kPawSmooth640 && kPawFriendPhoto640;

/// Image du halo PawBoost FIXE d'un ami (sur [kBoostPhases] = 4) : 1 →
/// sin(π/2) = 1, halo à son plein — comme `kPawFollowHaloPhase613`.
const int kPawFriendBoostPhase640 = 1;

/// Nombre de pastilles dont l'onde PawFollow reste animée en même temps.
const int kPawWaveMax640 = 3;

/// L'onde PawFollow est-elle animée quand [waveMembers] pastilles la portent ?
bool pawWaveAnimated640(int waveMembers) =>
    !kPawSmooth640 || waveMembers <= kPawWaveMax640;

/// Image (0…3) du halo PawBoost d'un rond photo : FIXE pour un ami 640
/// ([fixed]), sinon l'image courante de la respiration ([running]) — 0 si
/// l'utilisateur a réduit les animations.
int pawBoostPhase640({required bool fixed, required bool reduceMotion, required int running}) =>
    fixed ? kPawFriendBoostPhase640 : (reduceMotion ? 0 : running);

/// Rayon du disque et du halo, en points.
const double kPawPinDiscR639 = 16;
const double kPawPinHaloR639 = 21.5;

/// Couleurs et icônes des pastilles v2 — CARTE UNIQUEMENT.
class PawPin639 {
  PawPin639._();

  // 667 — couleurs du pack « trois rôles ».
  static const Color owner = Color(0xFFE53715);
  static const Color ownerLight = Color(0xFFFD6D1C);
  static const Color sitter = Color(0xFF255BE0);
  static const Color sitterLight = Color(0xFF468CFF);
  static const Color walker = Color(0xFF058547);
  static const Color walkerLight = Color(0xFF10AB63);

  static const Color boost = Color(0xFF215DEB);
  static const Color boostInk = Color(0xFF003D38);
  static const Color follow = Color(0xFFFC4076);
  static const Color friend = Color(0xFFFF86A9);
  static const Color heartA = Color(0xFFFC4C7E);
  static const Color heartB = Color(0xFFD42A62);
  static const Color gold = Color(0xFFFFC83D); // 667 — couronne du pack
  static const Color goldInk = Color(0xFF703400);
  /// 667 — PawSpot actif : anneau doré et patte.
  static const Color pawSpot = Color(0xFFFFA619);
  static const Color pawSpotPaw = Color(0xFFFFBF24);
  static const Color live = Color(0xFFF85F1B);
  static const Color available = Color(0xFF21C162);
  static const Color verified = Color(0xFF0973EB);
  static const Color note = Color(0xFFFFA721);
  static const Color noteInk = Color(0xFF3D2600);

  // Maquette : #262123 et #7a6f71. Décalés d'un ou deux points vers le
  // chaud (#262021, #7c6d70) : règle « zéro gris » de l'app.
  static Color surface(bool dark) =>
      dark ? const Color(0xFF210702) : const Color(0xFFFFFFFF);
  static Color text(bool dark) =>
      dark ? const Color(0xFFFFEDE1) : const Color(0xFF231310);
  static Color muted(bool dark) =>
      dark ? const Color(0xFFCB9E8A) : const Color(0xFF77442F);
  static Color edge(bool dark) =>
      dark ? const Color(0x38FFFFFF) : const Color(0x12210702);
  static Color line(bool dark) =>
      dark ? const Color(0x2EFFFFFF) : const Color(0x24210702);

  /// Ordre fixe des rôles (camembert, mini-pastilles).
  static const List<String> order = <String>['owner', 'sitter', 'walker'];

  static Color role(String r) {
    switch (r) {
      case 'sitter':
        return sitter;
      case 'walker':
        return walker;
      default:
        return owner;
    }
  }

  static Color roleLight(String r) {
    switch (r) {
      case 'sitter':
        return sitterLight;
      case 'walker':
        return walkerLight;
      default:
        return ownerLight;
    }
  }

  /// 667 — pictos au trait du pack : patte, maison, empreintes.
  static String lineIcon(String r) => switch (r) {
        'sitter' => PawLine667.house,
        'walker' => PawLine667.footprints,
        _ => PawLine667.paw,
      };

  // Police figée des boutons de la carte (assets/pawsymbols) : pets / home /
  // directions_walk — bulles de prix.
  static const IconData pets = IconData(0xe91d, fontFamily: 'PawSymbols');
  static const IconData home = IconData(0xe9b2, fontFamily: 'PawSymbols');
  static const IconData walk = IconData(0xe536, fontFamily: 'PawSymbols');

  static IconData icon(String r) {
    switch (r) {
      case 'sitter':
        return home;
      case 'walker':
        return walk;
      default:
        return pets;
    }
  }

  static Color halo(PawHalo639 h) {
    switch (h) {
      case PawHalo639.boost:
        return boost;
      case PawHalo639.follow:
        return follow;
      case PawHalo639.friend:
        return friend;
      case PawHalo639.pawSpot:
        return pawSpot;
      case PawHalo639.none:
        return const Color(0x00210702);
    }
  }
}

/// Le halo d'une pastille v2 — UN SEUL à la fois.
/// 667 — `pawSpot` : abonnement PawSpot actif (anneau doré 3 pt + patte).
enum PawHalo639 { none, boost, follow, friend, pawSpot }

/// Priorité inchangée (c'est [pickPhotoHalo] qui tranche) : suivi en direct
/// → PawBoost → PawFollow → Ami. Le suivi en direct et PawFollow partagent
/// le halo violet.
PawHalo639 pawHalo639({
  required bool boosted,
  bool followed = false,
  bool pawFollow = false,
  bool isFriend = false,
  bool pawSpot = false, // 667 — le dernier : ne remplace aucun autre signe
}) {
  switch (pickPhotoHalo(
      boosted: boosted,
      followed: followed,
      pawFollowGlow: pawFollow,
      isFriend: isFriend)) {
    case PawPhotoHalo.follow:
    case PawPhotoHalo.pawFollow:
      return PawHalo639.follow;
    case PawPhotoHalo.boost:
      return PawHalo639.boost;
    case PawPhotoHalo.friend:
      return PawHalo639.friend;
    case PawPhotoHalo.me:
    case PawPhotoHalo.none:
      return pawSpot ? PawHalo639.pawSpot : PawHalo639.none;
  }
}

/// Rôles d'une pastille : connus, sans doublon, dans l'ordre fixe.
List<String> pawPinRoles639(Iterable<String> roles) {
  final set = <String>{for (final r in roles) r.trim().toLowerCase()};
  final out = <String>[
    for (final r in PawPin639.order)
      if (set.contains(r)) r,
  ];
  return out.isEmpty ? const <String>['owner'] : out;
}

/// Point vert « disponible aujourd'hui » : UNIQUEMENT quand le serveur envoie
/// `availableDot == true` ET que la personne est gardien ou promeneur.
/// Champ absent (ancien serveur) = pas de point. `availableToday` n'est
/// jamais lu ici (il sert au filtre).
bool pawAvailableDot639(Map<dynamic, dynamic> p, Iterable<String> roles) =>
    p['availableDot'] == true &&
    roles.any((r) => r == 'sitter' || r == 'walker');

/// Les 7 combinaisons de rôles d'une personne (pré-rendu du cache).
const List<List<String>> kPawPrewarmRoles639 = <List<String>>[
  ['owner'],
  ['sitter'],
  ['walker'],
  ['owner', 'sitter'],
  ['owner', 'walker'],
  ['sitter', 'walker'],
  ['owner', 'sitter', 'walker'],
];

/// Tout ce qui décide du dessin d'une pastille v2.
@immutable
class PawPinSpec639 {
  PawPinSpec639({
    required Iterable<String> roles,
    this.halo = PawHalo639.none,
    this.premium = false,
    this.live = false,
    bool available = false,
    this.selected = false,
    bool verified = false,
    double scale = 1,
    int wave = -1,
    this.caption = '',
    this.captionAbove = false,
    this.captionColor = const Color(0xFFB91D50),
    this.price = false,
    this.dark = false,
    this.photo,
    this.photoKey = '',
  })  : roles = pawPinRoles639(roles),
        scale = (scale * 100).round() / 100,
        wave = halo == PawHalo639.follow && wave >= 0
            ? wave % kPawWaveSteps639
            : -1,
        verified = verified && kPawPinVerified639,
        available = available &&
            roles.any((r) {
              final k = r.trim().toLowerCase();
              return k == 'sitter' || k == 'walker';
            });

  final List<String> roles;
  final PawHalo639 halo;
  final bool premium;

  /// Point rouge « en direct » (bas-droite).
  final bool live;

  /// Point vert « disponible aujourd'hui » (bas-gauche).
  final bool available;

  /// Pastille touchée : pointe sous le disque (mono-rôle).
  final bool selected;
  final bool verified;

  /// Échelle de sélection (1 → 1,18), arrondie au centième.
  final double scale;

  /// Image de l'onde PawFollow (0..5), −1 = pas d'onde.
  final int wave;

  /// Étiquette d'un ami (« Vu il y a… ») — dessinée hors échelle.
  final String caption;
  final bool captionAbove;
  final Color captionColor;

  /// 667 — l'étiquette est un PRIX (pastille crème, encre ; brune de nuit).
  final bool price;
  final bool dark;

  /// 01/12 (BOB, Daniel « pas ou très peu de photos de profil sur la PawMap » → « site et app ») :
  /// photo du membre DANS le disque (3 pt de la couleur du rôle restent autour) ; null = l'icône.
  final ui.Image? photo;

  /// Adresse de la photo (entre dans la clé de cache seulement quand l'image est prête).
  final String photoKey;

  bool get multi => roles.length > 1;
  bool get tip => selected && !multi;

  /// Clé de cache : deux specs de même clé donnent la même image.
  String get key => 'pin639:${roles.map((r) => r[0]).join()}:h${halo.index}:'
      '${premium ? 1 : 0}${live ? 1 : 0}${available ? 1 : 0}'
      '${selected ? 1 : 0}${verified ? 1 : 0}:$scale:w$wave:'
      '${captionAbove ? 'a' : 'b'}${captionColor.toARGB32()}${price ? (dark ? 'pn' : 'pj') : ''}:$caption'
      '${photo != null ? ':ph${md5.convert(utf8.encode(photoKey))}' : ''}';
}

double _capW639(String caption) =>
    math.min(160.0, PawMapPinPainter.photoLabelWidth(caption) - 6);

const double _kCapH639 = 19.3;

/// Rayon au-delà duquel l'étiquette d'une pastille se pose (3 pt plus loin) :
/// le halo ; dessous, le bas des mini-pastilles d'un multi-rôle.
double pawPinCaptionR639(bool multi, {bool above = false}) =>
    multi && !above ? 25.5 : kPawPinHaloR639 + 0.5;

/// Géométrie de l'image d'une pastille : taille en points ENTIERS PAIRS et
/// centre du disque à des coordonnées ENTIÈRES — l'ancre tombe au pixel.
({double w, double h, double cx, double cy}) pawPinLayout639(PawPinSpec639 s) {
  // Étendues depuis le centre du disque, à l'échelle 1.
  double side = 22.5, top = 21.5, bottom = 23.5;
  if (s.multi) {
    bottom = 28;
    if (s.roles.length > 2) side = 25;
  }
  if (s.tip) bottom = math.max(bottom, 23);
  if (s.halo != PawHalo639.none) {
    side = math.max(side, 32);
    top = math.max(top, 32);
    bottom = math.max(bottom, 32);
    if (s.halo == PawHalo639.follow) {
      // Même taille à toutes les images de l'onde (pas de saut d'ancre).
      side = math.max(side, 35);
      top = math.max(top, 35);
      bottom = math.max(bottom, 35);
    }
  }
  if (s.halo == PawHalo639.friend) {
    side = math.max(side, 26.5);
    top = math.max(top, 26.5);
  } else if (s.halo == PawHalo639.boost) {
    side = math.max(side, 24.5);
    top = math.max(top, 24.5);
  }
  if (s.premium || s.halo == PawHalo639.pawSpot) {
    side = math.max(side, 27);
    top = math.max(top, 27);
  }
  if (s.available) {
    side = math.max(side, s.multi ? 23.5 : 20.5);
    bottom = math.max(bottom, 21.5);
  }
  if (s.live) {
    side = math.max(side, 21.5);
    bottom = math.max(bottom, 22.5);
  }
  if (s.verified) {
    side = math.max(side, 25.5);
    bottom = math.max(bottom, 25.5);
  }
  side *= s.scale;
  top *= s.scale;
  bottom *= s.scale;
  if (s.caption.isNotEmpty) {
    side = math.max(side, _capW639(s.caption) / 2 + 6);
    final double reach =
        (pawPinCaptionR639(s.multi, above: s.captionAbove) + 3) * s.scale + _kCapH639 + 6;
    if (s.captionAbove) {
      top = math.max(top, reach);
    } else {
      bottom = math.max(bottom, reach);
    }
  }
  final double half = side.ceilToDouble();
  final double t = top.ceilToDouble();
  double b = bottom.ceilToDouble();
  if ((t + b) % 2 != 0) b += 1;
  return (w: 2 * half, h: t + b, cx: half, cy: t);
}

Size pawPinBitmap639(PawPinSpec639 s) {
  final l = pawPinLayout639(s);
  return Size(l.w, l.h);
}

/// Ancre EXACTE : le centre du disque, en fraction de l'image réellement
/// produite (`ceil(taille × densité)` pixels).
Offset pawPinAnchor639(PawPinSpec639 s, {double? renderScale}) {
  final l = pawPinLayout639(s);
  final double sc = renderScale ?? pawMemberPinScale();
  return Offset(
      l.cx * sc / (l.w * sc).ceil(), l.cy * sc / (l.h * sc).ceil());
}

/// Centre du point vert « disponible aujourd'hui » (repère = centre du
/// disque). Maquette : en bas à gauche, décalé de −1 pt → (−13 ; 13). Sur une
/// pastille MULTI-rôle (cas absent de la maquette) ce point tomberait sur la
/// mini-pastille de gauche : il remonte sur le bord gauche du disque
/// (−16 ; 3), à plus de 13,5 pt du centre de chaque mini-pastille (rayons
/// 8 + 5,5), donc sans jamais la toucher.
Offset pawAvailableDotAt639(bool multi) =>
    multi ? const Offset(-16, 3) : const Offset(-13, 13);

/// Encombrement d'une pastille pour le placement (éviter les chevauchements) :
/// le disque et son filet, rien d'autre.
Rect pawPinBox639({bool halo = false}) => Rect.fromCircle(
    center: Offset.zero, radius: halo ? kPawPinHaloR639 + 0.5 : kPawPinDiscR639 + kPawPinRim667);

Path _circle639(Offset c, double r) =>
    Path()..addOval(Rect.fromCircle(center: c, radius: r));

/// Petit rond à liseré blanc (badges, points).
void _dot639(Canvas canvas, Offset c, double r, Paint fill,
    {double shadowBlur = 2, Color shadow = const Color(0x40210702)}) {
  PawMapPinPainter.cssShadow(canvas, _circle639(c, r + 1.5),
      dy: 1, blur: shadowBlur, color: shadow);
  canvas.drawCircle(c, r + 1.5, Paint()..color = Colors.white);
  canvas.drawCircle(c, r, fill);
}

const String _kHeart639 =
    'M4 7.3C1.5 5.3 0 3.9 0 2.2C0 .9 1 0 2.2 0C2.9 0 3.6 .35 4 .9C4.4 .35 5.1 0 5.8 0C7 0 8 .9 8 2.2C8 3.9 6.5 5.3 4 7.3Z';

/// 640 — centre du cœur d'un ami en photo : en haut à gauche, à 45°, à cheval
/// sur le liseré blanc et l'anneau rose (le coin opposé à la couronne).
/// 641 — au MILIEU de l'anneau rose (il est plus fin) : le cœur ne mord que
/// 3 pt sur la photo.
Offset pawFriendHeartCenter640(Offset c, double r) {
  if (kPawFriendSmall641) return pawFriendCorner641(c, r, -1, -1);
  final double d = (r + kPawFriendWhite640) * math.sqrt1_2;
  return Offset(c.dx - d, c.dy - d);
}

/// 640 — cœur d'ami de [size] px (liseré blanc 1,5 compris) : dégradé
/// #F73CC0 → #D9159F à 160°, reflet, cœur blanc. Même dessin que le badge de
/// la pastille 639, en plus grand : lisible à bout de bras.
void drawHeartBadge640(Canvas canvas, Offset c,
    {double size = kPawFriendHeart640}) {
  final double r = size / 2 - 1.5;
  final rect = Rect.fromCircle(center: c, radius: r);
  _dot639(
      canvas,
      c,
      r,
      Paint()
        ..shader = PawMapPinPainter.cssLinear(
            rect, 160, const [PawPin639.heartA, PawPin639.heartB]),
      shadowBlur: 3,
      shadow: const Color(0x73481D0E));
  canvas.drawPath(
      Path.combine(PathOperation.difference, _circle639(c, r),
          _circle639(c.translate(0, 1), r)),
      Paint()..color = const Color(0x59FFFFFF));
  // Cœur du 639 (boîte 8 × 7,3) agrandi : 59 % du disque.
  final double k = r * 1.18 / 8;
  canvas.save();
  canvas.translate(c.dx - 4 * k, c.dy - 3.65 * k + 0.3);
  canvas.scale(k);
  canvas.drawPath(PawSvgPath.parse(_kHeart639), Paint()..color = Colors.white);
  canvas.restore();
}

/// Étoile à 5 branches inscrite dans un carré de côté [size].
Path pawStarPath639(Offset c, double size) {
  final double ro = size / 2, ri = ro * 0.46;
  final p = Path();
  for (var i = 0; i < 10; i++) {
    final double r = i.isEven ? ro : ri;
    final double a = -math.pi / 2 + i * math.pi / 5;
    final o = Offset(c.dx + r * math.cos(a), c.dy + r * math.sin(a));
    if (i == 0) {
      p.moveTo(o.dx, o.dy);
    } else {
      p.lineTo(o.dx, o.dy);
    }
  }
  return p..close();
}

void _paintHalo639(Canvas canvas, PawPinSpec639 s) {
  final Color c = PawPin639.halo(s.halo);
  const double r = kPawPinHaloR639;
  // Lueur 0 0 9 1 — seulement à l'EXTÉRIEUR du cercle.
  canvas.save();
  canvas.clipPath(Path()
    ..fillType = PathFillType.evenOdd
    ..addRect(Rect.fromCircle(center: Offset.zero, radius: 60))
    ..addOval(Rect.fromCircle(center: Offset.zero, radius: r)));
  canvas.drawCircle(
      Offset.zero,
      r + 1,
      Paint()
        ..color = c.withValues(alpha: 0xC0 / 255)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4.5));
  canvas.restore();
  canvas.drawCircle(
      Offset.zero, r, Paint()..color = c.withValues(alpha: 0x38 / 255));
  final double ring = s.halo == PawHalo639.pawSpot ? 3 : 2;
  canvas.drawCircle(
      Offset.zero,
      r - ring / 2,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = ring
        ..color = c);
  if (s.wave >= 0) {
    // Onde : 1 → 1,6, opacité .75 → 0, ease-out, 1,8 s.
    final double e = Curves.easeOut.transform(s.wave / kPawWaveSteps639);
    final double k = 1 + 0.6 * e;
    canvas.drawCircle(
        Offset.zero,
        (r - 1) * k,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2 * k
          ..color = c.withValues(alpha: 0.75 * (1 - e)));
  }
}

void _paintPinBody639(Canvas canvas, PawPinSpec639 s) {
  const double r = kPawPinDiscR639;
  final String main = s.roles.first;
  if (s.halo != PawHalo639.none) _paintHalo639(canvas, s);

  // Pointe de sélection (derrière le disque).
  if (s.tip) {
    canvas.save();
    canvas.translate(0, 13.5);
    canvas.rotate(math.pi / 4);
    final rr = RRect.fromRectAndCorners(
        Rect.fromCenter(center: Offset.zero, width: 9, height: 9),
        bottomRight: const Radius.circular(2));
    canvas.drawRRect(
        rr.shift(const Offset(1, 1)),
        Paint()
          ..color = const Color(0x4D210702)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 1));
    canvas.drawRRect(rr, Paint()..color = PawPin639.role(main));
    canvas.restore();
  }

  // Disque. 667 (pack) : liseré blanc de 2,5 pt, ombre douce 0 3 6 brune. Avec
  // une photo : le liseré passe DEDANS, l'anneau du rôle est dehors (comme
  // « Moi » et Léa dans la maquette). Même encombrement dans les deux cas.
  final bool withPhoto = s.photo != null;
  final double outer = r + kPawPinRim667;
  PawMapPinPainter.cssShadow(canvas, _circle639(Offset.zero, outer),
      dy: 2, blur: 5, color: const Color(0x52482117));
  canvas.drawCircle(Offset.zero, outer,
      Paint()..color = withPhoto ? PawPin639.role(main) : Colors.white);
  if (withPhoto && s.multi) {
    final rectOut = Rect.fromCircle(center: Offset.zero, radius: outer);
    for (var i = 1; i < s.roles.length; i++) {
      canvas.drawArc(
          rectOut,
          -math.pi / 2 + i * 2 * math.pi / s.roles.length,
          2 * math.pi / s.roles.length,
          true,
          Paint()..color = PawPin639.role(s.roles[i]));
    }
  }
  canvas.drawCircle(Offset.zero, r, Paint()..color = PawPin639.role(main));
  if (s.multi) {
    final int n = s.roles.length;
    final rect = Rect.fromCircle(center: Offset.zero, radius: r);
    for (var i = 1; i < n; i++) {
      canvas.drawArc(rect, -math.pi / 2 + i * 2 * math.pi / n,
          2 * math.pi / n, true, Paint()..color = PawPin639.role(s.roles[i]));
    }
  }
  final ui.Image? photo = s.photo;
  if (photo != null) {
    // 01/12 — photo recadrée « cover » ; 667 : 14 pt, liseré blanc 1,75.
    const double pr = r - 2;
    canvas.drawCircle(Offset.zero, pr + 1.75, Paint()..color = Colors.white);
    canvas.save();
    canvas.clipPath(Path()..addOval(Rect.fromCircle(center: Offset.zero, radius: pr)));
    final double iw = photo.width.toDouble(), ih = photo.height.toDouble();
    final double side = math.min(iw, ih);
    final src = Rect.fromLTWH((iw - side) / 2, (ih - side) / 2, side, side);
    canvas.drawImageRect(photo, src, Rect.fromCircle(center: Offset.zero, radius: pr),
        Paint()..filterQuality = FilterQuality.medium);
    canvas.restore();
  } else {
    PawLine667.paint(canvas, s.multi ? PawLine667.paw : PawPin639.lineIcon(main),
        Offset.zero, 19, Colors.white);
  }

  // Mini-pastilles des rôles (multi) : 12 pt, écart 3, sous le disque.
  if (s.multi) {
    final int n = s.roles.length;
    for (var i = 0; i < n; i++) {
      final c = Offset((i - (n - 1) / 2) * 15, 17);
      PawMapPinPainter.cssShadow(canvas, _circle639(c, 7.5),
          dy: 1, blur: 2, color: const Color(0x4D210702));
      canvas.drawCircle(c, 8, Paint()..color = const Color(0x24210702));
      canvas.drawCircle(c, 7.5, Paint()..color = Colors.white);
      canvas.drawCircle(c, 6, Paint()..color = PawPin639.role(s.roles[i]));
      PawLine667.paint(canvas, PawPin639.lineIcon(s.roles[i]), c, 8.5, Colors.white,
          stroke: 2.8);
    }
  }

  // Badge du halo, en haut à gauche.
  if (s.halo == PawHalo639.boost) {
    const c = Offset(-14.5, -14.5);
    _dot639(canvas, c, 6.5, Paint()..color = PawPin639.boost);
    PawMapPinPainter.drawSvg(canvas, PawGlyphs.rocket,
        Rect.fromCenter(center: c, width: 9, height: 9), Colors.white); // 667
  } else if (s.halo == PawHalo639.friend) {
    const c = Offset(-14.5, -14.5);
    final rect = Rect.fromCircle(center: c, radius: 7.5);
    _dot639(
        canvas,
        c,
        7.5,
        Paint()
          ..shader = PawMapPinPainter.cssLinear(
              rect, 160, const [PawPin639.heartA, PawPin639.heartB]),
        shadowBlur: 3,
        shadow: const Color(0x73481D0E));
    // Reflet intérieur 0 1 0 blanc .35.
    canvas.drawPath(
        Path.combine(PathOperation.difference, _circle639(c, 7.5),
            _circle639(c.translate(0, 1), 7.5)),
        Paint()..color = const Color(0x59FFFFFF));
    canvas.save();
    canvas.translate(c.dx - 4, c.dy - 3.65);
    canvas.drawPath(PawSvgPath.parse(_kHeart639), Paint()..color = Colors.white);
    canvas.restore();
  }

  // 667 — PawSpot actif : patte dorée en haut à droite (à gauche si la
  // couronne Premium occupe déjà la place).
  if (s.halo == PawHalo639.pawSpot) {
    final c = Offset(s.premium ? -15.5 : 15.5, -15.5);
    _dot639(canvas, c, 8, Paint()..color = PawPin639.pawSpotPaw);
    PawLine667.paint(canvas, PawLine667.paw, c, 11.5, const Color(0xFF532309),
        stroke: 2, fill: true);
  }

  // Couronne Premium, en haut à droite — par-dessus tout.
  if (s.premium) {
    const c = Offset(15.5, -15.5);
    _dot639(canvas, c, 8, Paint()..color = PawPin639.gold);
    const double w = 9.6, h = 8;
    final double x = c.dx - w / 2, y = c.dy - h / 2;
    const pts = <List<double>>[
      [0, 12], [27, 52], [50, 0], [73, 52], [100, 12], [88, 100], [12, 100],
    ];
    final p = Path();
    for (var i = 0; i < pts.length; i++) {
      final double px = x + w * pts[i][0] / 100, py = y + h * pts[i][1] / 100;
      if (i == 0) {
        p.moveTo(px, py);
      } else {
        p.lineTo(px, py);
      }
    }
    canvas.drawPath(p..close(), Paint()..color = PawPin639.goldInk);
  }

  // Point vert « disponible aujourd'hui », en bas à gauche.
  if (s.available) {
    _dot639(canvas, pawAvailableDotAt639(s.multi), 4,
        Paint()..color = PawPin639.available,
        shadow: const Color(0x4D210702));
  }

  // Point rouge « en direct », en bas à droite (sinon la coche, si activée).
  if (s.live) {
    _dot639(canvas, const Offset(13.5, 13.5), 3.5,
        Paint()..color = PawPin639.live);
  } else if (s.verified) {
    drawVerifiedBadge667(canvas, const Offset(14.5, 14.5), 17);
  }
}

/// 667 — coche « identité vérifiée » du pack : rosace bleue, coche blanche, sur
/// un rond blanc de [size] points.
void drawVerifiedBadge667(Canvas canvas, Offset c, double size) {
  PawMapPinPainter.cssShadow(canvas, _circle639(c, size / 2),
      dy: 1, blur: 3, color: const Color(0x44102E6C));
  canvas.drawCircle(c, size / 2, Paint()..color = Colors.white);
  final double g = size * 0.94;
  canvas.save();
  canvas.translate(c.dx - g / 2, c.dy - g / 2);
  canvas.scale(g / 24);
  final List<String> parts = PawLine667.badgeCheck.split('m9 12');
  final Path seal = PawSvgPath.parse(parts.first);
  canvas.drawPath(seal, Paint()..color = PawPin639.verified);
  canvas.drawPath(
      PawSvgPath.parse('M8.6 12.2l2.3 2.3 4.6-4.8'),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..color = Colors.white);
  canvas.restore();
}

/// Dessine la pastille v2 dans une image de [pawPinBitmap639].
void paintPin639(Canvas canvas, PawPinSpec639 s) {
  final l = pawPinLayout639(s);
  canvas.save();
  canvas.translate(l.cx, l.cy);
  canvas.save();
  canvas.scale(s.scale, s.scale);
  _paintPinBody639(canvas, s);
  canvas.restore();
  if (s.caption.isNotEmpty) {
    final double gap =
        (pawPinCaptionR639(s.multi, above: s.captionAbove) + 3) * s.scale;
    PawMapPinPainter._paintPill(canvas,
        text: s.caption,
        cx: 0,
        top: s.captionAbove ? -gap - _kCapH639 : gap,
        style: s.price
            ? _pinStyle(11, FontWeight.w700,
                s.dark ? const Color(0xFFFFF7F0) : const Color(0xFF2B1712))
            : _pinStyle(11, FontWeight.w700, s.captionColor, inter: true),
        height: _kCapH639,
        padX: s.price ? 8.5 : 9.5,
        bg: s.price
            ? (s.dark ? const Color(0xFF38241F) : const Color(0xFFFFFAF1))
            : Colors.white,
        border: s.price ? null : PawPin639.friend,
        borderW: s.price ? 0 : 1.5);
  }
  canvas.restore();
}

// ── groupe v2 ────────────────────────────────────────────────────────────

TextPainter _tp639(String t, double size, FontWeight w, Color color,
        {double letterSpacing = 0}) {
  final TextStyle st =
      _pinStyle(size, w, color).copyWith(letterSpacing: letterSpacing);
  // 655 lot 5 — cœur des profils gardés : glyphe de la police d'icônes
  // (couleur du texte), SEULEMENT pour ce caractère ; jamais l'émoji d'iOS.
  final int heart = Icons.favorite_rounded.codePoint;
  final int i = t.codeUnits.indexOf(heart);
  final TextSpan span = i < 0
      ? TextSpan(text: t, style: st)
      : TextSpan(style: st, children: <InlineSpan>[
          if (i > 0) TextSpan(text: t.substring(0, i)),
          TextSpan(
            text: String.fromCharCode(heart),
            style: st.copyWith(
                fontFamily: Icons.favorite_rounded.fontFamily,
                fontFamilyFallback: const <String>[],
                letterSpacing: 0),
          ),
          TextSpan(text: t.substring(i + 1)),
        ]);
  return TextPainter(
    text: span,
    textDirection: TextDirection.ltr,
    maxLines: 1,
  )..layout();
}

/// Largeur de la pilule « dès X » sous un groupe ouvert (0 = pas de pilule).
double pawClusterLabelW639({String? labelPrefix, String? labelPrice}) {
  final String price = labelPrice ?? '';
  if (price.isEmpty) return 0;
  final String prefix = labelPrefix ?? '';
  final double pw = prefix.isEmpty
      ? 0
      : _tp639(prefix, 10, FontWeight.w600, Colors.black).width + 5;
  return 8 + 7 + 5 + pw + _tp639(price, 12, FontWeight.w800, Colors.black).width + 10;
}

({double w, double h, double cx, double cy}) pawClusterLayout639(
    {String? labelPrefix, String? labelPrice}) {
  final double lw =
      pawClusterLabelW639(labelPrefix: labelPrefix, labelPrice: labelPrice);
  double side = 20, bottom = 21;
  const double top = 19;
  if (lw > 0) {
    side = math.max(side, lw / 2 + 8);
    bottom = 21 + 24 + 13; // pilule (haut +21, h 24) + ombre 0 5 10 −3
  }
  final double half = side.ceilToDouble();
  double b = bottom.ceilToDouble();
  if ((top + b) % 2 != 0) b += 1;
  return (w: 2 * half, h: top + b, cx: half, cy: top);
}

Size pawClusterBitmap639({String? labelPrefix, String? labelPrice}) {
  final l =
      pawClusterLayout639(labelPrefix: labelPrefix, labelPrice: labelPrice);
  return Size(l.w, l.h);
}

/// Ancre exacte d'un groupe : le centre de son disque.
Offset pawClusterAnchor639(
    {String? labelPrefix, String? labelPrice, double? renderScale}) {
  final l =
      pawClusterLayout639(labelPrefix: labelPrefix, labelPrice: labelPrice);
  final double sc = renderScale ?? pawMemberPinScale();
  return Offset(
      l.cx * sc / (l.w * sc).ceil(), l.cy * sc / (l.h * sc).ceil());
}

/// Groupe v2 : disque 32 pt « surface », anneau 3,5 pt partagé par rôle
/// (départ à 9 h, sens horaire, promeneur → propriétaire → gardien, écart 5°),
/// compteur 13 pt extra-gras ; pilule « dès X » quand le groupe est ouvert.
void paintCluster639(
  Canvas canvas, {
  required int count,
  required Map<String, int> counts,
  bool dark = false,
  String? labelPrefix,
  String? labelPrice,
  String labelRole = 'sitter',
}) {
  final l =
      pawClusterLayout639(labelPrefix: labelPrefix, labelPrice: labelPrice);
  const double r = kPawPinDiscR639;
  canvas.save();
  canvas.translate(l.cx, l.cy);
  PawMapPinPainter.cssShadow(canvas, _circle639(Offset.zero, r),
      dy: 1, blur: 3, color: const Color(0x59210702));
  canvas.drawCircle(
      Offset.zero, r + 0.5, Paint()..color = const Color(0x40210702));
  canvas.drawCircle(Offset.zero, r, Paint()..color = PawPin639.surface(dark));

  const ringOrder = <String>['walker', 'owner', 'sitter'];
  final parts = <MapEntry<String, int>>[
    for (final k in ringOrder)
      if ((counts[k] ?? 0) > 0) MapEntry(k, counts[k]!),
  ];
  final int total = parts.fold<int>(0, (a, e) => a + e.value);
  if (total > 0) {
    const double gap = 5 * math.pi / 180;
    final rect = Rect.fromCircle(center: Offset.zero, radius: r - 1.75);
    double a = math.pi; // 9 h
    for (final e in parts) {
      final double sweep = 2 * math.pi * e.value / total;
      if (sweep > gap) {
        canvas.drawArc(
            rect,
            a + gap,
            sweep - gap,
            false,
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = 3.5
              ..color = PawPin639.role(e.key));
      }
      a += sweep;
    }
  }
  final tp = _tp639(count > 99 ? '99+' : '$count', 13, FontWeight.w800,
      PawPin639.text(dark),
      letterSpacing: -0.52);
  tp.paint(canvas, Offset(-tp.width / 2 - 0.26, -tp.height / 2));

  final String price = labelPrice ?? '';
  if (price.isNotEmpty) {
    final double lw =
        pawClusterLabelW639(labelPrefix: labelPrefix, labelPrice: labelPrice);
    final rr = RRect.fromRectAndRadius(
        Rect.fromLTWH(-lw / 2, 21, lw, 24), const Radius.circular(12));
    final path = Path()..addRRect(rr);
    PawMapPinPainter.cssShadow(canvas, path,
        dy: 5, blur: 10, spread: -3, color: const Color(0x47210702));
    PawMapPinPainter.cssShadow(canvas, path,
        dy: 1, blur: 1, color: const Color(0x24210702));
    canvas.drawRRect(rr, Paint()..color = PawPin639.surface(dark));
    canvas.drawRRect(
        rr.deflate(0.5),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = PawPin639.edge(dark));
    double x = -lw / 2 + 8;
    canvas.drawCircle(
        Offset(x + 3.5, 33), 3.5, Paint()..color = PawPin639.role(labelRole));
    x += 7 + 5;
    final String prefix = labelPrefix ?? '';
    if (prefix.isNotEmpty) {
      final pp = _tp639(prefix, 10, FontWeight.w600, PawPin639.muted(dark));
      pp.paint(canvas, Offset(x, 33 - pp.height / 2));
      x += pp.width + 5;
    }
    final vp = _tp639(price, 12, FontWeight.w800, PawPin639.text(dark));
    vp.paint(canvas, Offset(x, 33 - vp.height / 2));
  }
  canvas.restore();
}

// ── bulle de prix v2 ─────────────────────────────────────────────────────

/// Un segment de la bulle : un rôle, son prix, son unité (« /h »).
typedef PawPriceSeg639 = ({String role, String amount, String unit});

/// Distance, en points, entre la pointe de la bulle et le point de la carte :
/// la pilule flotte à 25 × 1,18 = 29,5 pt au-dessus du centre de la pastille
/// touchée ; la pointe descend de 6,3 pt.
const double kBubbleLift639 = 23.2;
const double _kBubTail639 = 6.3;
const double _kBubSide639 = 10; // ombre 0 6 9
const double _kBubTop639 = 12; // étiquette de note (dépasse de 10) + liseré

double _segW639(PawPriceSeg639 s, bool first) =>
    (first ? 0 : 5) +
    20 +
    5 +
    _tp639(s.amount, 13, FontWeight.w800, Colors.black, letterSpacing: -0.26)
        .width +
    (s.unit.isEmpty
        ? 0
        : 1 + _tp639(s.unit, 9.5, FontWeight.w600, Colors.black).width) +
    8;

/// Largeur de la pilule (sans marge) : 4 + segments + 4.
double pawBubbleBodyW639(List<PawPriceSeg639> segs) {
  double w = 8;
  for (var i = 0; i < segs.length; i++) {
    w += _segW639(segs[i], i == 0);
  }
  return w;
}

({double w, double h, double bodyTop}) _bubLayout639(
    List<PawPriceSeg639> segs, double lift) {
  final double w = 2 * ((pawBubbleBodyW639(segs) / 2 + _kBubSide639).ceilToDouble());
  double h = (_kBubTop639 + 28 + _kBubTail639 + lift).ceilToDouble();
  if (h % 2 != 0) h += 1;
  return (w: w, h: h, bodyTop: h - lift - _kBubTail639 - 28);
}

/// Image de la bulle : la zone transparente sous la pointe ([lift]) fait
/// PARTIE de l'image — l'ancre reste le bas de l'image, comme avant.
Size pawBubbleBitmap639(List<PawPriceSeg639> segs,
    {double lift = kBubbleLift639}) {
  final l = _bubLayout639(segs, lift);
  return Size(l.w, l.h);
}

/// Ancre : la pointe (décalée de [tailDx] quand la bulle est repoussée du
/// bord de l'écran), tout en bas de l'image.
Offset pawBubbleAnchor639(List<PawPriceSeg639> segs, double tailDx,
    {double lift = kBubbleLift639, double? renderScale}) {
  final l = _bubLayout639(segs, lift);
  final double sc = renderScale ?? pawMemberPinScale();
  return Offset((l.w / 2 + tailDx) * sc / (l.w * sc).ceil(),
      l.h * sc / (l.h * sc).ceil());
}

/// Bulle de prix v2 : pilule 28 pt claire (sombre en mode nuit), un rond de
/// rôle par segment, pointe 11 pt, étiquette de note en haut à droite.
void paintBubble639(
  Canvas canvas,
  List<PawPriceSeg639> segs, {
  double tailDx = 0,
  double lift = kBubbleLift639,
  bool dark = false,
  double rating = 0,
  String? ratingLabel,
}) {
  final l = _bubLayout639(segs, lift);
  final double bw = pawBubbleBodyW639(segs);
  final double left = (l.w - bw) / 2, top = l.bodyTop;
  final rr = RRect.fromRectAndRadius(
      Rect.fromLTWH(left, top, bw, 28), const Radius.circular(14));
  // Pointe : carré 11 tourné de 45°, coin du bas arrondi 3, remonté de 7.
  final double tx = (l.w / 2 + tailDx)
      .clamp(left + 14, left + bw - 14)
      .toDouble();
  final m = Matrix4.identity()
    ..translateByDouble(tx, top + 28 - 7 + 5.5, 0, 1)
    ..rotateZ(math.pi / 4);
  final tail = (Path()
        ..addRRect(RRect.fromRectAndCorners(
            Rect.fromCenter(center: Offset.zero, width: 11, height: 11),
            bottomRight: const Radius.circular(3))))
      .transform(m.storage);
  final shape = Path.combine(PathOperation.union, Path()..addRRect(rr), tail);
  PawMapPinPainter.cssShadow(canvas, shape,
      dy: 6, blur: 9, color: const Color(0x3D210702));
  PawMapPinPainter.cssShadow(canvas, shape,
      dy: 1, blur: 1, color: const Color(0x33210702));
  canvas.drawPath(shape, Paint()..color = PawPin639.surface(dark));
  canvas.save();
  canvas.clipRRect(rr);
  canvas.drawRRect(
      rr.deflate(0.5),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = PawPin639.edge(dark));
  canvas.restore();

  final double cy = top + 14;
  double x = left + 4;
  for (var i = 0; i < segs.length; i++) {
    final s = segs[i];
    if (i > 0) {
      canvas.drawRRect(
          RRect.fromRectAndRadius(Rect.fromLTWH(x, cy - 7, 1, 14),
              const Radius.circular(1)),
          Paint()..color = PawPin639.line(dark));
      x += 5;
    }
    final c = Offset(x + 10, cy);
    final disc = Rect.fromCircle(center: c, radius: 10);
    canvas.drawCircle(
        c,
        10,
        Paint()
          ..shader = PawMapPinPainter.cssLinear(disc, 160,
              [PawPin639.roleLight(s.role), PawPin639.role(s.role)]));
    canvas.drawPath(
        Path.combine(PathOperation.difference, _circle639(c, 10),
            _circle639(c.translate(0, 1), 10)),
        Paint()..color = const Color(0x59FFFFFF));
    canvas.drawPath(
        Path.combine(PathOperation.difference, _circle639(c, 10),
            _circle639(c.translate(0, -1), 10)),
        Paint()..color = const Color(0x1F210702));
    PawLine667.paint(canvas, PawPin639.lineIcon(s.role), c, 13, Colors.white,
        stroke: 2.4); // 667
    x += 20 + 5;
    final ap = _tp639(s.amount, 13, FontWeight.w800, PawPin639.text(dark),
        letterSpacing: -0.26);
    final double ay = cy - ap.height / 2;
    ap.paint(canvas, Offset(x, ay));
    x += ap.width;
    if (s.unit.isNotEmpty) {
      final up = _tp639(s.unit, 9.5, FontWeight.w600, PawPin639.muted(dark));
      final double base =
          ay + ap.computeDistanceToActualBaseline(TextBaseline.alphabetic);
      up.paint(
          canvas,
          Offset(
              x + 1,
              base -
                  up.computeDistanceToActualBaseline(TextBaseline.alphabetic)));
      x += 1 + up.width;
    }
    x += 8;
  }

  // Étiquette de note : à 10 pt du bord droit, dépasse de 10 pt en haut.
  if (rating > 0) {
    final np = _tp639(ratingLabel ?? note671(rating), 10,
        FontWeight.w800, PawPin639.noteInk);
    final double nw = 4 + 11 + 1 + np.width + 6;
    final nr = RRect.fromRectAndRadius(
        Rect.fromLTWH(left + bw - 10 - nw, top - 10, nw, 16),
        const Radius.circular(8));
    canvas.drawRRect(nr.inflate(1.5), Paint()..color = PawPin639.surface(dark));
    canvas.drawRRect(nr, Paint()..color = PawPin639.note);
    canvas.drawPath(
        pawStarPath639(Offset(nr.left + 4 + 5.5, nr.top + 8), 10),
        Paint()..color = PawPin639.noteInk);
    np.paint(canvas, Offset(nr.left + 4 + 11 + 1, nr.top + 8 - np.height / 2));
  }
}
