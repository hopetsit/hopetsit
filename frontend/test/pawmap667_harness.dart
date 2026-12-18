// 667 (PAM) — BANC DE LA PAWMAP : le VRAI écran `PawMapScreen`, le VRAI menu du
// bas, les VRAIES épingles, sans simulateur ni clé.
//
// Seule la vue Google est remplacée par une fausse plateforme qui :
//   · garde la caméra demandée par l'écran ;
//   · PEINT un plan avec les couleurs du JSON de style que l'écran lui donne
//     (si une couleur du style est fausse, elle est fausse ici aussi) ;
//   · pose chaque marqueur à sa place réelle (image, ancre, projection) ;
//   · écrit « Google » là où la marge de la carte place le vrai logo.
// Ce n'est donc PAS la vraie carte : les rues sont dessinées, pas celles de
// Paris. Les services lisent des données inventées ici (aucun réseau).
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
// ignore: depend_on_referenced_packages
import 'package:geolocator_platform_interface/geolocator_platform_interface.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:google_maps_flutter_platform_interface/google_maps_flutter_platform_interface.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/map/paw_map_screen.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart' show PawMapPinCache, ensurePawPinFonts;
import 'package:hopetsit/widgets/paw_tab_bar.dart';
// ignore: depend_on_referenced_packages
import 'package:plugin_platform_interface/plugin_platform_interface.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

const LatLng kBenchCenter667 = LatLng(48.8628, 2.2876); // Trocadéro
const double kBenchZoom667 = 15;

class _FakeGeo extends GeolocatorPlatform with MockPlatformInterfaceMixin {
  Position get _p => Position(
        latitude: kBenchCenter667.latitude,
        longitude: kBenchCenter667.longitude,
        timestamp: DateTime.now(),
        accuracy: 8,
        altitude: 0,
        altitudeAccuracy: 0,
        heading: 0,
        headingAccuracy: 0,
        speed: 0,
        speedAccuracy: 0,
      );
  @override
  Future<bool> isLocationServiceEnabled() async => true;
  @override
  Future<LocationPermission> checkPermission() async => LocationPermission.whileInUse;
  @override
  Future<LocationPermission> requestPermission() async => LocationPermission.whileInUse;
  @override
  Future<Position> getCurrentPosition({LocationSettings? locationSettings}) async => _p;
  @override
  Future<Position?> getLastKnownPosition({bool forceLocationManager = false}) async => _p;
  @override
  Stream<Position> getPositionStream({LocationSettings? locationSettings}) =>
      const Stream<Position>.empty();
}

final Map<int, ui.Image> _decoded = <int, ui.Image>{};
final Set<int> _asked = <int>{};

/// La fausse carte : dernière configuration reçue, lisible par les tests.
class FakeMaps667 extends GoogleMapsFlutterPlatform with MockPlatformInterfaceMixin {
  static FakeMaps667 instance = FakeMaps667();
  CameraPosition camera = const CameraPosition(target: kBenchCenter667, zoom: kBenchZoom667);
  MapConfiguration config = const MapConfiguration();
  MapObjects objects = const MapObjects();
  int cameraMoves = 0;

  /// Vues de carte créées : une seule tant que l'écran vit (jamais rechargée).
  final Set<int> views = <int>{};
  final ValueNotifier<int> rev = ValueNotifier<int>(0);

  @override
  Future<void> init(int mapId) async {}
  @override
  void dispose({required int mapId}) {}
  @override
  Future<void> updateMapConfiguration(MapConfiguration configuration, {required int mapId}) async {}
  @override
  Future<void> updateMarkers(MarkerUpdates m, {required int mapId}) async {}
  @override
  Future<void> updatePolygons(PolygonUpdates p, {required int mapId}) async {}
  @override
  Future<void> updatePolylines(PolylineUpdates p, {required int mapId}) async {}
  @override
  Future<void> updateCircles(CircleUpdates c, {required int mapId}) async {}
  @override
  Future<void> updateHeatmaps(HeatmapUpdates h, {required int mapId}) async {}
  @override
  Future<void> updateTileOverlays(
      {required Set<TileOverlay> newTileOverlays, required int mapId}) async {}
  @override
  Future<void> updateClusterManagers(ClusterManagerUpdates c, {required int mapId}) async {}
  @override
  Future<void> updateGroundOverlays(GroundOverlayUpdates g, {required int mapId}) async {}

  void _apply(CameraUpdate u) {
    final j = u.toJson() as List<dynamic>;
    LatLng ll(dynamic v) => LatLng((v as List)[0] as double, v[1] as double);
    switch (j[0]) {
      case 'newCameraPosition':
        camera = CameraPosition.fromMap(j[1]) ?? camera;
      case 'newLatLng':
        camera = CameraPosition(target: ll(j[1]), zoom: camera.zoom);
      case 'newLatLngZoom':
        camera = CameraPosition(target: ll(j[1]), zoom: (j[2] as num).toDouble());
      case 'zoomIn':
        camera = CameraPosition(target: camera.target, zoom: camera.zoom + 1);
      case 'zoomOut':
        camera = CameraPosition(target: camera.target, zoom: camera.zoom - 1);
      case 'zoomBy':
        camera = CameraPosition(
            target: camera.target, zoom: camera.zoom + (j[1] as num).toDouble());
    }
    cameraMoves++;
    rev.value++;
  }

  @override
  Future<void> animateCamera(CameraUpdate cameraUpdate, {required int mapId}) async =>
      _apply(cameraUpdate);
  @override
  Future<void> animateCameraWithConfiguration(
          CameraUpdate cameraUpdate, CameraUpdateAnimationConfiguration configuration,
          {required int mapId}) async =>
      _apply(cameraUpdate);
  @override
  Future<void> moveCamera(CameraUpdate cameraUpdate, {required int mapId}) async =>
      _apply(cameraUpdate);
  @override
  Future<double> getZoomLevel({required int mapId}) async => camera.zoom;
  @override
  Future<LatLngBounds> getVisibleRegion({required int mapId}) async => LatLngBounds(
      southwest: LatLng(camera.target.latitude - 0.02, camera.target.longitude - 0.02),
      northeast: LatLng(camera.target.latitude + 0.02, camera.target.longitude + 0.02));
  @override
  Future<Uint8List?> takeSnapshot({required int mapId}) async => null;
  @override
  Stream<CameraMoveStartedEvent> onCameraMoveStarted({required int mapId}) => const Stream.empty();
  @override
  Stream<CameraMoveEvent> onCameraMove({required int mapId}) => const Stream.empty();
  @override
  Stream<CameraIdleEvent> onCameraIdle({required int mapId}) => const Stream.empty();
  @override
  Stream<MarkerTapEvent> onMarkerTap({required int mapId}) => const Stream.empty();
  @override
  Stream<InfoWindowTapEvent> onInfoWindowTap({required int mapId}) => const Stream.empty();
  @override
  Stream<MarkerDragStartEvent> onMarkerDragStart({required int mapId}) => const Stream.empty();
  @override
  Stream<MarkerDragEvent> onMarkerDrag({required int mapId}) => const Stream.empty();
  @override
  Stream<MarkerDragEndEvent> onMarkerDragEnd({required int mapId}) => const Stream.empty();
  @override
  Stream<PolylineTapEvent> onPolylineTap({required int mapId}) => const Stream.empty();
  @override
  Stream<PolygonTapEvent> onPolygonTap({required int mapId}) => const Stream.empty();
  @override
  Stream<CircleTapEvent> onCircleTap({required int mapId}) => const Stream.empty();
  @override
  Stream<MapTapEvent> onTap({required int mapId}) => const Stream.empty();
  @override
  Stream<MapLongPressEvent> onLongPress({required int mapId}) => const Stream.empty();
  @override
  Stream<ClusterTapEvent> onClusterTap({required int mapId}) => const Stream.empty();
  @override
  Stream<GroundOverlayTapEvent> onGroundOverlayTap({required int mapId}) => const Stream.empty();

  bool _created = false;

  @override
  Widget buildViewWithConfiguration(
    int creationId,
    PlatformViewCreatedCallback onPlatformViewCreated, {
    required MapWidgetConfiguration widgetConfiguration,
    MapConfiguration mapConfiguration = const MapConfiguration(),
    MapObjects mapObjects = const MapObjects(),
  }) {
    views.add(creationId);
    config = mapConfiguration;
    objects = mapObjects;
    if (!_created) {
      _created = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => onPlatformViewCreated(creationId));
    }
    for (final m in mapObjects.markers) {
      _decode(m.icon);
    }
    return ValueListenableBuilder<int>(
      valueListenable: rev,
      builder: (_, __, ___) => CustomPaint(
        size: Size.infinite,
        painter: _Plan667(camera, mapConfiguration, mapObjects, _decoded.length),
      ),
    );
  }

  static Uint8List? _bytes(BitmapDescriptor d) {
    if (d is BytesMapBitmap) return d.byteData;
    final j = d.toJson();
    if (j is List && j.length > 1 && j[1] is Uint8List) return j[1] as Uint8List;
    return null;
  }

  static int _keyOf(Uint8List b) => Object.hash(b.length, Object.hashAll(b.take(4000)), b.last, b[b.length ~/ 2]);

  void _decode(BitmapDescriptor d) {
    final b = _bytes(d);
    if (b == null) return;
    final k = _keyOf(b);
    if (!_asked.add(k)) return;
    ui.instantiateImageCodec(b).then((c) => c.getNextFrame()).then((f) {
      _decoded[k] = f.image;
      rev.value++;
    });
  }
}

Offset _merc(LatLng p, double zoom) {
  final double k = 256 * math.pow(2, zoom).toDouble();
  final double s = math.sin(p.latitude * math.pi / 180).clamp(-0.9999, 0.9999);
  return Offset((p.longitude + 180) / 360 * k,
      (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * k);
}

/// Un point décalé de ([dx], [dy]) points d'écran du centre du banc.
LatLng benchAt667(double dx, double dy) {
  final double k = 256 * math.pow(2, kBenchZoom667).toDouble();
  final Offset o = _merc(kBenchCenter667, kBenchZoom667) + Offset(dx, dy);
  final double lng = o.dx / k * 360 - 180;
  final double n = math.pi - 2 * math.pi * o.dy / k;
  return LatLng(180 / math.pi * math.atan(0.5 * (math.exp(n) - math.exp(-n))), lng);
}

class _Plan667 extends CustomPainter {
  _Plan667(this.camera, this.config, this.objects, this.n);
  final CameraPosition camera;
  final MapConfiguration config;
  final MapObjects objects;
  final int n;

  Map<String, Color> _colors() {
    final out = <String, Color>{};
    final String? style = config.style;
    if (style == null || style.isEmpty) return out;
    for (final e in jsonDecode(style) as List) {
      for (final s in (e as Map)['stylers'] as List) {
        final c = (s as Map)['color'] as String?;
        if (c == null) continue;
        out['${e['featureType'] ?? 'all'}/${e['elementType'] ?? 'all'}'] =
            Color(0xFF000000 | int.parse(c.substring(1), radix: 16));
      }
    }
    return out;
  }

  @override
  void paint(Canvas c, Size s) {
    final st = _colors();
    final Color land = st['landscape/geometry.fill'] ?? st['landscape/geometry'] ?? const Color(0xFFE8E4DA);
    final Color block = st['landscape.man_made/geometry.fill'] ?? land;
    final Color road = st['road/geometry.fill'] ?? Colors.white;
    final Color edge = st['road/geometry.stroke'] ?? const Color(0xFFE0D0C0);
    final Color park = st['poi.park/geometry.fill'] ?? st['poi.park/geometry'] ?? const Color(0xFFC8E6C0);
    final Color water = st['water/geometry.fill'] ?? st['water/geometry'] ?? const Color(0xFFAAD3DF);
    final Color text = st['all/labels.text.fill'] ?? const Color(0xFF5A4632);
    final Color waterText = st['water/labels.text.fill'] ?? text;
    c.save();
    c.clipRect(Offset.zero & s);
    c.drawRect(Offset.zero & s, Paint()..color = road);
    // Îlots : trame tournée, comme un quartier parisien.
    c.save();
    c.translate(s.width / 2, s.height / 2);
    c.rotate(-0.5);
    for (double x = -900; x < 900; x += 47) {
      for (double y = -1100; y < 1100; y += 43) {
        final r = Rect.fromLTWH(x, y, 41, 37);
        c.drawRect(r, Paint()..color = land);
        c.drawRect(
            r,
            Paint()
              ..style = PaintingStyle.stroke
              ..color = edge);
        c.drawRect(r.deflate(7), Paint()..color = block);
      }
    }
    c.restore();
    final double kx = s.width / 393, ky = s.height / 852;
    c.scale(kx, ky);
    Path poly(List<double> p) {
      final q = Path()..moveTo(p[0], p[1]);
      for (var i = 2; i < p.length; i += 2) {
        q.lineTo(p[i], p[i + 1]);
      }
      return q..close();
    }

    for (final p in const [
      [-5.0, 334.0, 78.0, 312.0, 116.0, 395.0, -5.0, 437.0],
      [125.0, 426.0, 178.0, 371.0, 271.0, 416.0, 211.0, 472.0],
      [220.0, 517.0, 307.0, 470.0, 442.0, 677.0, 362.0, 733.0],
      [-20.0, 620.0, 76.0, 549.0, 17.0, 655.0],
    ]) {
      c.drawPath(poly(p), Paint()..color = park);
    }
    final lines = <List<double>>[
      [-10, 325, 420, 187], [-10, 455, 420, 305], [-15, 153, 320, 442],
      [88, 0, 175, 362], [175, 362, -26, 611], [270, -20, 175, 362],
      [175, 362, 395, 369], [-30, 444, 395, 514], [62, 850, 138, 589],
      [138, 589, 415, 530], [182, 850, 390, 486], [8, 782, 414, 628],
    ];
    for (final l in lines) {
      for (final (w, col) in [(9.5, edge), (8.0, road)]) {
        c.drawLine(Offset(l[0], l[1]), Offset(l[2], l[3]),
            Paint()
              ..color = col
              ..strokeWidth = w
              ..strokeCap = StrokeCap.round);
      }
    }
    final river = Path()
      ..moveTo(-25, 734)
      ..quadraticBezierTo(105, 543, 209, 497)
      ..quadraticBezierTo(300, 460, 430, 367);
    for (final (w, col) in [(62.0, road), (40.0, water)]) {
      c.drawPath(
          river,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = w
            ..color = col);
    }
    for (final l in const [[174.0, 363.0, 283.0, 541.0], [75.0, 566.0, 149.0, 640.0], [301.0, 391.0, 349.0, 466.0]]) {
      c.drawLine(Offset(l[0], l[1]), Offset(l[2], l[3]),
          Paint()
            ..color = road
            ..strokeWidth = 12
            ..strokeCap = StrokeCap.round);
    }
    void label(String t, double x, double y, double rot, Color col, Color halo) {
      c.save();
      c.translate(x, y);
      c.rotate(rot * math.pi / 180);
      for (final stroke in [true, false]) {
        final tp = TextPainter(
            textDirection: TextDirection.ltr,
            text: TextSpan(
                text: t,
                style: GoogleFonts.inter(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    color: stroke ? null : col,
                    foreground: stroke
                        ? (Paint()
                          ..style = PaintingStyle.stroke
                          ..strokeWidth = 3
                          ..color = halo)
                        : null)))
          ..layout();
        tp.paint(c, Offset(0, -tp.height));
      }
      c.restore();
    }

    label('Avenue Foch', 95, 297, -18, text, land);
    label('Av. Victor Hugo', 162, 332, -17, text, land);
    label('Trocadéro', 128, 389, 0, text, land);
    label('Tour Eiffel', 260, 492, -29, text, land);
    label('La Seine', 119, 584, -38, waterText, water);
    c.restore();

    final EdgeInsets pad = config.padding ?? EdgeInsets.zero;
    final Offset mid = Offset((pad.left + s.width - pad.right) / 2,
        (pad.top + s.height - pad.bottom) / 2);
    final Offset cam = _merc(camera.target, camera.zoom);
    Offset at(LatLng p) => _merc(p, camera.zoom) - cam + mid;

    for (final l in objects.polylines) {
      final pts = l.points.map(at).toList();
      if (pts.length < 2) continue;
      final p = Path()..addPolygon(pts, false);
      c.drawPath(
          p,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = l.width.toDouble()
            ..strokeJoin = StrokeJoin.round
            ..strokeCap = StrokeCap.round
            ..color = l.color);
    }
    final ms = objects.markers.toList()
      ..sort((a, b) => a.zIndexInt.compareTo(b.zIndexInt));
    for (final m in ms) {
      final b = FakeMaps667._bytes(m.icon);
      final img = b == null ? null : _decoded[FakeMaps667._keyOf(b)];
      if (img == null) continue;
      final d = m.icon;
      double w = img.width.toDouble(), h = img.height.toDouble();
      if (d is BytesMapBitmap) {
        if (d.width != null) {
          h = h * d.width! / w;
          w = d.width!;
        } else {
          final r = d.imagePixelRatio;
          w /= r;
          h /= r;
        }
      }
      final o = at(m.position) - Offset(w * m.anchor.dx, h * m.anchor.dy);
      c.drawImageRect(
          img,
          Rect.fromLTWH(0, 0, img.width.toDouble(), img.height.toDouble()),
          o & Size(w, h),
          Paint()
            ..filterQuality = FilterQuality.medium
            ..color = Color.fromRGBO(0, 0, 0, m.alpha));
    }
    // Là où le SDK pose son logo : bas gauche, dans la marge demandée.
    final logo = TextPainter(
        textDirection: TextDirection.ltr,
        text: TextSpan(
            text: 'Google',
            style: GoogleFonts.inter(
                fontSize: 15,
                fontWeight: FontWeight.w600,
                color: const Color(0xFF4A3A33),
                shadows: const [Shadow(color: Colors.white, blurRadius: 3)])))
      ..layout();
    logo.paint(c, Offset(pad.left + 4, s.height - pad.bottom - logo.height - 1));
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => true;
}

/// Données inventées du banc : mêmes rôles et signes que la maquette.
Map<String, dynamic> benchMember667(String id, String role, String name, double dx, double dy,
    {bool premium = false,
    bool verified = false,
    bool pawSpot = false,
    String photo = '',
    double price = 0,
    Map<String, dynamic> more = const <String, dynamic>{}}) {
  final p = benchAt667(dx, dy);
  return <String, dynamic>{
    'id': id,
    'role': role,
    'name': name,
    'avatar': photo.isEmpty ? '' : 'https://photos.test/$photo',
    'location': {
      'coordinates': [p.longitude, p.latitude]
    },
    'isPremium': premium,
    'isPremiumOnly': premium,
    'kycVerified': verified,
    'identityVerified': verified,
    'hasPawSpot': pawSpot,
    'isOnline': true,
    if (price > 0) 'priceFrom': price,
    if (price > 0) 'priceUnit': role == 'walker' ? 'hour' : 'day',
    'currency': 'EUR',
    ...more,
  };
}

bool _fontsReady = false;
Future<void> benchFonts667() async {
  if (_fontsReady) return;
  _fontsReady = true;
  await home640LoadIconFont();
  final List<dynamic> manifest =
      jsonDecode(await rootBundle.loadString('FontManifest.json')) as List<dynamic>;
  for (final dynamic f in manifest) {
    final loader = FontLoader(f['family'] as String);
    for (final dynamic a in f['fonts'] as List<dynamic>) {
      loader.addFont(rootBundle.load(a['asset'] as String));
    }
    await loader.load();
  }
}

final GlobalKey benchShot667 = GlobalKey();
final GlobalKey<State<StatefulWidget>> benchScreen667 = GlobalKey();

class Bench667 {
  Bench667({
    required this.role,
    this.night = false,
    this.darkApp = false,
    this.size = const Size(393, 852),
    this.top = 47,
    this.bottom = 34,
    this.locale = const Locale('fr', 'FR'),
    this.members = const <Map<String, dynamic>>[],
    this.respond,
    this.prefs = const <String, dynamic>{},
    this.setUp,
  });
  final String role;
  final bool night;
  final bool darkApp;
  final Size size;
  final double top;
  final double bottom;
  final Locale locale;
  final List<Map<String, dynamic>> members;
  final Map<String, dynamic>? Function(String path)? respond;
  final Map<String, dynamic> prefs;
  final Future<void> Function()? setUp;

  Future<void> pump(WidgetTester tester) async {
    await tester.runAsync(benchFonts667);
    // Créée hors du temps simulé : sinon le 2e test l'attend pour toujours.
    await tester.runAsync(ensurePawPinFonts);
    tester.view.physicalSize = size * 2;
    tester.view.devicePixelRatio = 2;
    tester.view.padding = FakeViewPadding(top: top * 2, bottom: bottom * 2);
    tester.view.viewPadding = FakeViewPadding(top: top * 2, bottom: bottom * 2);
    addTearDown(tester.view.reset);
    await tester.runAsync(() => lotdSetUp(role: role.isEmpty ? 'owner' : role));
    final box = GetStorage();
    await tester.runAsync(() async {
      if (role.isEmpty) {
        await box.remove('auth_token');
        await box.erase();
      }
      await box.write('pawmap_night_mode', night);
      await box.remove('pawmap667_night'); // choix Automatique / Jour / Nuit
      await box.write('pawmap586_launches', 9);
      await box.write('pawmap_intro_seen_count', 99);
      await box.write('pawmap_live_hint_seen', true);
      await box.write('pawmap_prefs_v584',
          <String, dynamic>{if (night) 'nightMode': true, ...prefs});
      // Dernier endroit regardé = le centre du banc, au zoom du banc.
      await box.write('pawmap_last_center', <String, dynamic>{
        'lat': kBenchCenter667.latitude,
        'lng': kBenchCenter667.longitude,
        'zoom': kBenchZoom667,
      });
      final Map<String, dynamic> profile =
          Map<String, dynamic>.from(box.read('user_profile') as Map? ?? const {});
      profile['avatar'] = {'url': 'https://photos.test/moi.jpg'};
      await box.write('user_profile', profile);
    });
    // Photos de démonstration : lues sur le Mac, jamais dans le dépôt.
    final String photos = Platform.environment['PAWMAP667_PHOTOS'] ?? '';
    Get.put(PawMapPinCache(), permanent: true).debugFetchAvatar657 = (url) async {
      final f = File('$photos/${url.split('/').last}');
      return photos.isNotEmpty && f.existsSync() ? f.readAsBytes() : null;
    };
    navWrapperMounted.value = true;
    currentMainTab.value = 2;
    FakeMaps667.instance = FakeMaps667();
    GoogleMapsFlutterPlatform.instance = FakeMaps667.instance;
    GeolocatorPlatform.instance = _FakeGeo();
    lotdResponder = (req) {
      final String p = req.url.path;
      final custom = respond?.call(p);
      if (custom != null) return custom;
      if (p.endsWith('/friends/members/nearby') || p.endsWith('/friends/members/world')) {
        return <String, dynamic>{'members': p.endsWith('/nearby') ? members : const <dynamic>[]};
      }
      if (p.endsWith('/walks/pawmap')) {
        return <String, dynamic>{'role': role, 'items': const <dynamic>[]};
      }
      return const <String, dynamic>{};
    };
    if (setUp != null) await tester.runAsync(setUp!);
    Get.addTranslations(AppTranslations().keys);
    Get.locale = locale;
    Get.fallbackLocale = const Locale('en', 'US');
    AppColors.activeRoleOverride = role.isEmpty ? 'owner' : role;
    await tester.pumpWidget(RepaintBoundary(
      key: benchShot667,
      child: ScreenUtilInit(
        designSize: const Size(393, 852),
        minTextAdapt: true,
        builder: (_, __) => GetMaterialApp(
          debugShowCheckedModeBanner: false,
          translations: AppTranslations(),
          locale: locale,
          fallbackLocale: const Locale('en', 'US'),
          theme: AppTheme662.light(),
          darkTheme: AppTheme662.dark(),
          themeMode: darkApp ? ThemeMode.dark : ThemeMode.light,
          builder: (ctx, child) => MediaQuery(
            data: MediaQuery.of(ctx).copyWith(disableAnimations: true),
            child: child!,
          ),
          home: _Shell(role: role, bottom: bottom, night: night || darkApp),
        ),
      ),
    ));
    await settle(tester);
  }

  /// Laisse passer les vraies tâches asynchrones (dessin des épingles, images)
  /// et quelques images, sans attendre une animation sans fin.
  static Future<void> settle(WidgetTester tester, {int rounds = 14}) async {
    for (var i = 0; i < rounds; i++) {
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 25)));
      await tester.pump(const Duration(milliseconds: 260));
    }
  }

  static Future<void> precache(WidgetTester tester, List<String> assets) async {
    final ctx = benchShot667.currentContext!;
    await tester.runAsync(() async {
      for (final a in assets) {
        await precacheImage(AssetImage(a), ctx);
      }
    });
    await tester.pump();
  }

  static Future<void> shot(WidgetTester tester, String path) async {
    final RenderRepaintBoundary b =
        benchShot667.currentContext!.findRenderObject()! as RenderRepaintBoundary;
    await tester.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      final f = File(path)..parent.createSync(recursive: true);
      await f.writeAsBytes(data!.buffer.asUint8List());
    });
  }

  /// Démonte l'écran et laisse finir ses minuteries.
  static Future<void> close(WidgetTester tester) async {
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 1));
    navWrapperMounted.value = false;
    await Get.deleteAll(force: true);
    await tester.pump(const Duration(minutes: 3));
  }
}

class _Shell extends StatelessWidget {
  const _Shell({required this.role, required this.bottom, required this.night});
  final String role;
  final double bottom;
  final bool night;

  @override
  Widget build(BuildContext context) => Scaffold(
        extendBody: true,
        body: Stack(children: [
          PawMapScreen(key: benchScreen667),
          Positioned(
            top: 15,
            left: 34,
            right: 28,
            child: IgnorePointer(
              child: Row(children: [
                Text('9:41',
                    style: GoogleFonts.inter(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: night ? Colors.white : const Color(0xFF2B1712),
                        decoration: TextDecoration.none)),
                const Spacer(),
                Icon(Icons.wifi_rounded,
                    size: 18, color: night ? Colors.white : const Color(0xFF2B1712)),
                const SizedBox(width: 5),
                Icon(Icons.battery_full_rounded,
                    size: 18, color: night ? Colors.white : const Color(0xFF2B1712)),
              ]),
            ),
          ),
        ]),
        bottomNavigationBar: PawTabBar(
          currentIndex: 2,
          onTap: (_) {},
          role: switch (role) {
            'sitter' => PawNavRole.sitter,
            'walker' => PawNavRole.walker,
            _ => PawNavRole.owner,
          },
          systemInset: bottom,
          labels: [
            'nav_home'.tr,
            'nav_chat'.tr,
            'nav_pawmap'.tr,
            'nav_bookings'.tr,
            'nav_profile'.tr,
          ],
          counts: const <int, int>{1: 4, 3: 2},
        ),
      );
}
