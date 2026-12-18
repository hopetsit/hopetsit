// 667 (PAM, 14/12/2026 — demande de Daniel) — IMAGES EN GRAND de tout l'accueil,
// pour faire redessiner l'accueil des 3 rôles sans oublier une seule fonction.
//
//   ACCUEIL667=<dossier> TZ=<fuseau> flutter test test/accueil667_design_test.dart
//
// Sans ACCUEIL667 : le test vérifie seulement que chaque état et chaque fenêtre
// se construisent sans erreur (aucun fichier écrit).
//   · ACCUEIL667_SEUL=<texte>   : ne garde que les images dont le nom le contient ;
//   · ACCUEIL667_PHOTOS=<dossier> : photos libres de droits servies aux vrais
//     widgets d'image (défaut : preuves/pam_captures_0612/media) ;
//   · TZ : fuseau choisi pour que « maintenant » tombe en pleine journée, sinon
//     les promenades « dans 30 min » s'affichent en pleine nuit.
//
// RIEN n'est dessiné ici : vrais écrans, vraies feuilles, vrai menu du bas
// (`StackedNavigationWrapper`). Seules les réponses du serveur sont fictives.
// Données fictives : Camille Durand (propriétaire), Inès Petit (gardienne),
// Paul Mercier (promeneur), Rex (corgi), Paris. Aucun vrai compte, aucun réseau.
//
// Inventaire suivi : ~/hopetsit-social/accueil_design_667/INVENTAIRE_CODE.md.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:cached_network_image/cached_network_image.dart';
// ignore: depend_on_referenced_packages
import 'package:file/local.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
// ignore: depend_on_referenced_packages
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_profile_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/services/home_alerts663.dart';
import 'package:hopetsit/services/home_position663.dart';
import 'package:hopetsit/services/my_link607.dart';
import 'package:hopetsit/services/open_on_prefs_3110.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/utils/apply_distance617.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/suivi661.dart' show ProviderApps661;
import 'package:hopetsit/views/guest/password_card650.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart' show kPawMapLogoAsset;
import 'package:hopetsit/widgets/stacked_navigation_wrapper.dart';

import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/services/foreground_alert664.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/payment/money0812.dart' show IntentTotalChange0812;
import 'package:hopetsit/views/payment/widgets/price_recap0812.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_dates_sheet2610.dart';
import 'package:hopetsit/views/shared/photo_nudge644.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/google_pay_tab665.dart';
import 'package:hopetsit/views/payment/widgets/pay667_kit.dart';
import 'package:hopetsit/views/shared/rate_sheet646.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/widgets/banner_confirm3110.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/paw_banner664.dart';

import 'cand655_harness.dart';
import 'lotd_harness.dart';
import 'raffine661_harness.dart';

// ═══════════════════════════════ 1. LE BANC ═══════════════════════════════

String get _dir => Platform.environment['ACCUEIL667'] ?? '';
String get _only => Platform.environment['ACCUEIL667_SEUL'] ?? '';
bool get _writing => _dir.isNotEmpty;

String get _photosDir =>
    Platform.environment['ACCUEIL667_PHOTOS'] ??
    '${Platform.environment['HOME']}/hopetsit-social/preuves/pam_captures_0612/media';

// 667 — variantes de contrôle : ACCUEIL667_LARGEUR=320 (petit téléphone),
// ACCUEIL667_SOMBRE=1 (mode sombre), ACCUEIL667_TEXTE=1.3 (texte agrandi).
final double kW = double.tryParse(Platform.environment['ACCUEIL667_LARGEUR'] ?? '') ?? 393; // iPhone 15
final bool _sombre = Platform.environment['ACCUEIL667_SOMBRE'] == '1';
final double _texte = double.tryParse(Platform.environment['ACCUEIL667_TEXTE'] ?? '') ?? 1;
const double kTop = 59; // zone de l'heure
const double kBottom = 34; // barre d'accueil iOS

/// Adresse d'une photo du jeu de démonstration ('' hors captures → initiales).
String ph(String name) => _writing ? 'https://photos.test.invalid/$name.jpg' : '';

String _photoPath(String url) => '$_photosDir/${Uri.parse(url).pathSegments.last}';

/// `CachedNetworkImage` → fichiers locaux.
class _PhotoCache extends Fake implements ImageCacheManager {
  Stream<FileResponse> _serve(String url) async* {
    final String p = _photoPath(url);
    if (!File(p).existsSync()) throw HttpException('404 $url');
    yield FileInfo(const LocalFileSystem().file(p), FileSource.Cache, DateTime(2100), url);
  }

  @override
  Stream<FileResponse> getImageFile(String url,
          {String? key, Map<String, String>? headers, bool withProgress = false, int? maxHeight, int? maxWidth}) =>
      _serve(url);
  @override
  Stream<FileResponse> getFileStream(String url, {String? key, Map<String, String>? headers, bool withProgress = false}) =>
      _serve(url);
}

/// Tout ce qui passe par `dart:io` : photos (`Image.network`) → fichiers
/// locaux ; le reste (ma vidéo, qui a son propre client) → faux serveur.
class _Overrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) => _Client();
}

class _Client implements HttpClient {
  @override
  Future<HttpClientRequest> getUrl(Uri url) async => _Request('GET', url);
  @override
  Future<HttpClientRequest> openUrl(String method, Uri url) async => _Request(method, url);
  @override
  void close({bool force = false}) {}
  @override
  dynamic noSuchMethod(Invocation i) => null; // réglages (délais, agent…) sans effet ici
}

class _Headers implements HttpHeaders {
  @override
  void forEach(void Function(String name, List<String> values) action) =>
      action('content-type', <String>['application/json; charset=utf-8']);
  @override
  dynamic noSuchMethod(Invocation i) => null;
}

class _Request implements HttpClientRequest {
  _Request(this.method, this.uri);
  @override
  final String method;
  @override
  final Uri uri;
  @override
  final HttpHeaders headers = _Headers();
  @override
  Future<dynamic> addStream(Stream<List<int>> stream) => stream.drain<void>();
  @override
  Future<HttpClientResponse> close() async {
    if (uri.host == 'photos.test.invalid') {
      final File f = File(_photoPath(uri.toString()));
      return _Response(f.existsSync() ? f.readAsBytesSync() : Uint8List(0));
    }
    final Map<String, dynamic> body = lotdResponder?.call(http.Request(method, uri)) ?? <String, dynamic>{};
    return _Response(Uint8List.fromList(utf8.encode(jsonEncode(body))));
  }

  @override
  dynamic noSuchMethod(Invocation i) => null;
}

class _Response extends Stream<List<int>> implements HttpClientResponse {
  _Response(this.bytes);
  final Uint8List bytes;
  @override
  int get statusCode => bytes.isEmpty ? 404 : 200;
  @override
  int get contentLength => bytes.length;
  @override
  bool get isRedirect => false;
  @override
  bool get persistentConnection => false;
  @override
  String get reasonPhrase => 'OK';
  @override
  List<RedirectInfo> get redirects => const <RedirectInfo>[];
  @override
  final HttpHeaders headers = _Headers();
  @override
  HttpClientResponseCompressionState get compressionState => HttpClientResponseCompressionState.notCompressed;
  @override
  StreamSubscription<List<int>> listen(void Function(List<int> event)? onData,
          {Function? onError, void Function()? onDone, bool? cancelOnError}) =>
      Stream<List<int>>.value(bytes).listen(onData, onError: onError, onDone: onDone, cancelOnError: cancelOnError);
  @override
  dynamic noSuchMethod(Invocation i) => null;
}

/// La fenêtre de test : la hauteur de CONCEPTION suit la fenêtre, une page de
/// 3 000 points garde donc les tailles d'un vrai téléphone.
final ValueNotifier<double> _height = ValueNotifier<double>(852);

/// Le menu « Bloquer / Signaler » (`paw_menu_theme.dart`) et les boutons Material
/// (feuille « Mettre à jour ») ne nomment pas de police : le téléphone y met la
/// sienne, le banc de test des carrés. On nomme ici celle d'Android (Roboto).
/// Rien d'autre du thème n'est changé.
ThemeData _withSystemFont(ThemeData t) {
  final PopupMenuThemeData p = t.popupMenuTheme;
  ButtonStyle? named(ButtonStyle? s) => s?.copyWith(
        textStyle: WidgetStateProperty.resolveWith<TextStyle?>(
            (Set<WidgetState> st) => (s.textStyle?.resolve(st) ?? const TextStyle()).copyWith(fontFamily: 'Roboto')),
      );
  return t.copyWith(
    elevatedButtonTheme: ElevatedButtonThemeData(style: named(t.elevatedButtonTheme.style)),
    outlinedButtonTheme: OutlinedButtonThemeData(style: named(t.outlinedButtonTheme.style)),
    textButtonTheme: TextButtonThemeData(style: named(t.textButtonTheme.style)),
    popupMenuTheme: p.copyWith(
      textStyle: p.textStyle?.copyWith(fontFamily: 'Roboto'),
      labelTextStyle: WidgetStatePropertyAll<TextStyle?>(
          p.labelTextStyle?.resolve(const <WidgetState>{})?.copyWith(fontFamily: 'Roboto')),
    ),
  );
}

Widget _app(Widget home) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = const Locale('fr', 'FR');
  Get.fallbackLocale = const Locale('en', 'US');
  return ValueListenableBuilder<double>(
    valueListenable: _height,
    builder: (_, double h, __) => ScreenUtilInit(
      designSize: Size(393, h),
      builder: (_, __) => GetMaterialApp(
        debugShowCheckedModeBanner: false,
        translations: AppTranslations(),
        locale: const Locale('fr', 'FR'),
        fallbackLocale: const Locale('en', 'US'),
        theme: AppTheme662.light(), // le thème de l'app (main.dart)
        darkTheme: AppTheme662.dark(),
        themeMode: _sombre ? ThemeMode.dark : ThemeMode.light,
        builder: (BuildContext c, Widget? child) => MediaQuery(
          data: MediaQuery.of(c).copyWith(
              textScaler: _texte == 1 ? TextScaler.noScaling : TextScaler.linear(_texte),
              platformBrightness: _sombre ? Brightness.dark : Brightness.light),
          child: Theme(data: _withSystemFont(Theme.of(c)), child: child!),
        ),
        home: home,
      ),
    ),
  );
}

void _window(WidgetTester tester, double height) {
  const double dpr = 3;
  tester.view.devicePixelRatio = dpr;
  tester.view.physicalSize = Size(kW * dpr, height * dpr);
  const FakeViewPadding pad = FakeViewPadding(top: kTop * dpr, bottom: kBottom * dpr);
  tester.view.padding = pad;
  tester.view.viewPadding = pad;
  _height.value = height;
}

final GlobalKey _shotKey = GlobalKey();

/// Laisse passer les animations, les lectures de fichiers et les décodages.
Future<void> _settle(WidgetTester tester, {int frames = 8, bool photos = true}) async {
  for (int i = 0; i < frames; i++) {
    if (_writing && photos) {
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 40)));
    }
    await tester.pump(const Duration(milliseconds: 250));
  }
}

Future<void> _precacheAssets(WidgetTester tester) async {
  if (!_writing) return;
  await tester.runAsync(() async {
    final BuildContext c = tester.element(find.byType(GetMaterialApp));
    await precacheImage(const AssetImage(kPawMapLogoAsset), c);
    for (final Element el in find.byType(Image).evaluate().toList()) {
      final ImageProvider p = (el.widget as Image).image;
      if (p is AssetImage || p is MemoryImage) await precacheImage(p, el);
    }
  });
  await tester.pump();
}

void _repaintAll(RenderObject o) {
  o.markNeedsPaint();
  o.visitChildren(_repaintAll);
}

/// Écrit `<dossier>/<chemin>.png` (3 pixels par point, ombres réelles).
Future<void> _shot(WidgetTester tester, String path) async {
  expect(tester.takeException(), isNull, reason: path);
  _noRawKey(tester, path);
  if (!_writing) return;
  await _precacheAssets(tester);
  await _settle(tester, frames: 4);
  final RenderRepaintBoundary b = _shotKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  debugDisableShadows = false;
  _repaintAll(b);
  await tester.pump();
  try {
    await tester.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 3);
      final ByteData? data = await img.toByteData(format: ui.ImageByteFormat.png);
      final File f = File('$_dir/$path.png');
      f.parent.createSync(recursive: true);
      f.writeAsBytesSync(data!.buffer.asUint8List());
      img.dispose();
    });
  } finally {
    debugDisableShadows = true;
    _repaintAll(b);
    await tester.pump();
  }
}

/// Aucune clé de traduction brute à l'écran (`ux651_hero_found`, `{name}`…).
final RegExp _rawKey = RegExp(r'^[a-z]+[a-z0-9]*(_[a-z0-9]+){1,}$');
void _noRawKey(WidgetTester tester, String where) {
  for (final Element e in find.byType(Text).evaluate()) {
    final Text t = e.widget as Text;
    final String s = (t.data ?? t.textSpan?.toPlainText() ?? '').trim();
    expect(_rawKey.hasMatch(s), isFalse, reason: '$where : clé brute « $s »');
    expect(RegExp(r'\{[a-z]+\}|@[a-z]+\b').hasMatch(s) && !s.contains('contact@hopetsit.com'), isFalse,
        reason: '$where : variable non remplie « $s »');
  }
}

/// Démonte l'écran et laisse finir les minuteries.
Future<void> _close(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox.shrink());
  await tester.pump(const Duration(seconds: 12));
  tester.takeException();
}

// ═══════════════════════════ 2. LE FAUX SERVEUR ═══════════════════════════

const double kLat = 48.8600;
const double kLng = 2.3560;

({double lat, double lng}) _eastKm(double km) =>
    (lat: kLat, lng: kLng + km / (111.32 * math.cos(kLat * math.pi / 180)));

String _iso(DateTime d) => d.toUtc().toIso8601String();
String _day(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
String _hm(DateTime d) => '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';

/// « Maintenant », arrondi au quart d'heure (horaires lisibles).
DateTime _nowQ() {
  final DateTime n = DateTime.now();
  return DateTime(n.year, n.month, n.day, n.hour, (n.minute ~/ 15) * 15);
}

/// Jour J+[days] à [h] h [m].
DateTime _at(int days, int h, [int m = 0]) {
  final DateTime n = DateTime.now();
  return DateTime(n.year, n.month, n.day + days, h, m);
}

Map<String, dynamic> _rex({bool full = true, List<String> photos = const <String>['rex1', 'rex2', 'rex3']}) =>
    <String, dynamic>{
      'id': 'pet-rex',
      '_id': 'pet-rex',
      'petName': 'Rex',
      'category': 'dog',
      'breed': 'Corgi',
      'age': 3,
      'sex': 'male',
      'weight': '12 kg',
      'height': '30 cm',
      'avatar': _writing && photos.isNotEmpty ? ph(photos.first) : '',
      'photos': <dynamic>[
        if (_writing)
          for (final String p in photos) <String, dynamic>{'url': ph(p), 'publicId': p},
      ],
      if (full) ...<String, dynamic>{
        'vaccinationStatus': 'up_to_date',
        'sterilizedState655': 'yes',
        'microchippedState655': 'yes',
        'compatibilities': <String, dynamic>{'withDogs': 'compatible', 'withCats': 'supervised', 'withChildren': 'compatible'},
        'characterTraits': <String>['Joueur', 'Affectueux', 'Calme'],
        'particularities': <String>[],
        'foodRestrictions': 'Pas de poulet',
        'habits': <String, dynamic>{
          'food': 'Croquettes matin et soir',
          'aloneTolerance': '3 heures au maximum',
          'likes': 'La balle et les autres chiens',
          'fears': 'L\'orage',
        },
        'bio': 'Rex adore les câlins et les longues balades au parc.',
      },
    };

Map<String, dynamic> _mia() => <String, dynamic>{
      'id': 'pet-mia',
      'petName': 'Mia',
      'category': 'cat',
      'breed': 'Européen',
      'age': 5,
      'sex': 'female',
      'avatar': ph('mia1'),
      'photos': <dynamic>[
        if (_writing) <String, dynamic>{'url': ph('mia1'), 'publicId': 'mia1'},
      ],
    };

Map<String, dynamic> _nala() => <String, dynamic>{
      'id': 'pet-nala',
      'petName': 'Nala',
      'category': 'dog',
      'breed': 'Golden retriever',
      'age': 1,
      'sex': 'female',
      'avatar': ph('nala'),
      'photos': <dynamic>[
        if (_writing) <String, dynamic>{'url': ph('nala'), 'publicId': 'nala'},
      ],
    };

const Map<String, String> _people = <String, String>{
  'camille': 'Camille Durand',
  'ines': 'Inès Petit',
  'paul': 'Paul Mercier',
  'lea': 'Léa Martin',
  'hugo': 'Hugo Roux',
  'sarah': 'Sarah Cohen',
  'thomas': 'Thomas Girard',
  'chloe': 'Chloé Bernard',
};

/// Réservation, avec les deux personnes (le même dossier vu des deux côtés).
Map<String, dynamic> _booking(
  String id, {
  String status = 'agreed',
  String pay = 'pending',
  required DateTime start,
  Duration len = const Duration(hours: 1),
  String service = 'dog_walking',
  String provider = 'paul',
  String providerRole = 'walker',
  double total = 18,
  double net = 15,
  String? code,
  String? confirmation,
  Map<String, dynamic>? handover,
}) {
  final DateTime end = start.add(len);
  return <String, dynamic>{
    'id': id,
    'status': status,
    'paymentStatus': pay,
    'date': _iso(start),
    'startDate': _iso(start),
    'endDate': _iso(end),
    'serviceDay': _day(start),
    'endDay': _day(end),
    'timeSlot': _hm(start),
    'dayOnly661': false,
    'handoverOpensAt661': _iso(start.subtract(const Duration(hours: 2))),
    'duration': len.inMinutes,
    'petName': 'Rex',
    'pets': <dynamic>[_rex(full: false)],
    'serviceType': service,
    providerRole: <String, dynamic>{
      'id': 'p-$provider',
      'name': _people[provider],
      'avatar': ph(provider),
      'currency': 'EUR',
      'rating': 4.9,
      'reviewsCount': 12,
      'verified': true,
      'phone': '+33 6 00 00 00 00',
    },
    'owner': <String, dynamic>{'id': 'o-camille', 'name': 'Camille Durand', 'avatar': ph('camille')},
    'totalAmount': total,
    'basePrice': net,
    'pricing': <String, dynamic>{'totalPrice': total, 'netPayout': net, 'currency': 'EUR'},
    'createdAt': _iso(DateTime.now().subtract(const Duration(days: 1))),
    if (pay == 'paid') 'paidAt': _iso(DateTime.now().subtract(const Duration(hours: 3))),
    if (code != null) 'handoverCode': code,
    if (confirmation != null) 'confirmationStatus': confirmation,
    if (handover != null) 'handover': handover,
  };
}

/// Candidature vue par le propriétaire.
Map<String, dynamic> _cand(
  String who, {
  String role = 'sitter',
  int minutesAgo = 0,
  double total = 144,
  double net = 120,
  double km = 2,
  double rating = 4.9,
  int reviews = 12,
  Map<String, dynamic>? offer,
  String description = '',
}) =>
    <String, dynamic>{
      'id': 'c-$who',
      'postId': 'post-garde',
      'status': 'pending',
      'petName': 'Rex',
      'serviceType': role == 'walker' ? 'dog_walking' : 'pet_sitting',
      'startDate': _day(_at(9, 0)),
      'endDate': _day(_at(12, 0)),
      'serviceDay': _day(_at(9, 0)),
      'endDay': _day(_at(12, 0)),
      'dayOnly': true,
      'createdAt': _iso(DateTime.now().subtract(Duration(minutes: minutesAgo))),
      'description': description,
      role: <String, dynamic>{
        'id': 'p-$who',
        'name': _people[who],
        'avatar': <String, dynamic>{'url': ph(who)},
        'currency': 'EUR',
        'rating': rating,
        'reviewsCount': reviews,
        'verified': true,
        'identityVerified': true,
        'distanceKm655': km,
        'bio': 'Je garde des chiens depuis 6 ans, promenades au parc tous les jours.',
        'location': <String, dynamic>{'city': 'Paris', 'lat': _eastKm(km).lat, 'lng': _eastKm(km).lng},
      },
      'owner': <String, dynamic>{'id': 'o-camille', 'name': 'Camille Durand'},
      'pricing': <String, dynamic>{
        'totalPrice': total, 'netPayout': net, 'basePrice': net, 'platformFee': total - net,
        'appliedRate': net / 4, 'unit': 'day', 'currency': 'EUR',
      },
      if (offer != null) 'priceOffer2211View': offer,
    };

Map<String, dynamic> _unread(String who, String role, {int n = 1, String side = 'owner'}) => <String, dynamic>{
      'conversationId': 'conv-$who',
      'otherId': 'p-$who',
      'otherRole': role,
      'mySide': side,
      'name': _people[who],
      'avatar': ph(who),
      'unread': n,
      'lastAt': _iso(DateTime.now().subtract(const Duration(minutes: 4))),
    };

Map<String, dynamic> _sitter(String who,
        {double km = 1.2, double day = 30, double rating = 4.9, int reviews = 12, int done = 12, bool boost = false, bool video = false, int reply = 15}) =>
    <String, dynamic>{
      'id': 'p-$who',
      'name': _people[who],
      'avatar': <String, dynamic>{'url': ph(who)},
      'city': 'Paris',
      'location': <String, dynamic>{
        'city': 'Paris', 'lat': _eastKm(km).lat, 'lng': _eastKm(km).lng,
        'coordinates': <double>[_eastKm(km).lng, _eastKm(km).lat],
      },
      'distance': km,
      'rating': rating,
      'reviewsCount': reviews,
      'averageRating': rating,
      'completedServicesCount': done,
      'verified': true,
      'identityVerified': true,
      'currency': 'EUR',
      'dailyRate': day,
      'weeklyRate': day * 6,
      'monthlyRate': day * 22,
      'extraPetRate': 8,
      'responseTimeMinutes': reply,
      'acceptedPetTypes': <String>['dog', 'cat'],
      'bio': 'Je garde chiens et chats chez moi, dans un appartement calme près du canal. Promenades trois fois par jour et des nouvelles en photo.',
      'isBoosted': boost,
      if (boost) 'boostTier': 'gold',
      if (video)
        'presentationVideo655': <String, dynamic>{
          'url': 'https://res.cloudinary.com/demo/video/upload/v1/presentation.mp4',
          'thumbUrl': ph(who),
          'durationSec': 24,
        },
    };

Map<String, dynamic> _walker(String who,
        {double km = 0.9, double hour = 15, double rating = 4.8, int reviews = 9, int done = 31, bool top = false, bool video = false}) =>
    <String, dynamic>{
      ..._sitter(who, km: km, rating: rating, reviews: reviews, done: done, video: video),
      'completedWalksCount': done,
      'walkRates': <dynamic>[
        <String, dynamic>{'durationMinutes': 30, 'basePrice': (hour * 0.6).roundToDouble(), 'currency': 'EUR', 'enabled': true},
        <String, dynamic>{'durationMinutes': 60, 'basePrice': hour, 'currency': 'EUR', 'enabled': true},
        <String, dynamic>{'durationMinutes': 120, 'basePrice': hour * 1.8, 'currency': 'EUR', 'enabled': true},
      ],
      'isTopWalker': top,
      'acceptedPetTypes': <String>['dog'],
      'bio': 'Balades de 30 minutes à 2 heures dans Paris, par petits groupes. Chiens timides bienvenus.',
    };

Map<String, dynamic> _fav(String who, String role, {String key = 'addedAt'}) => <String, dynamic>{
      'providerId': 'p-$who',
      'providerRole': role,
      key: _iso(DateTime.now().subtract(const Duration(days: 2))),
      'provider': <String, dynamic>{
        'id': 'p-$who',
        'name': _people[who],
        'firstName': _people[who]!.split(' ').first,
        'role': role,
        'city': 'Paris',
        'rating': 4.9,
        'avatar': ph(who),
        'avatarUrl': ph(who),
      },
    };

/// Annonce (demande) d'un propriétaire.
Map<String, dynamic> _post(
  String id, {
  List<String> services = const <String>['pet_sitting'],
  DateTime? start,
  DateTime? end,
  int? walkMinutes,
  double km = 2.1,
  double budget = 0,
  bool fixed = false,
  String owner = 'camille',
  String body = '',
  List<Map<String, dynamic>>? pets,
  String? place,
  bool reserved = false,
  bool boosted = false,
  bool dayOnly = true,
  bool noCar = false,
  bool? food,
  String notes = '',
  int likes = 0,
  Duration age = const Duration(hours: 3),
}) {
  final p = _eastKm(km);
  final List<Map<String, dynamic>> ps = pets ?? <Map<String, dynamic>>[_rex()];
  return <String, dynamic>{
    'id': id,
    'postType': 'request',
    'body': body,
    if (start != null) 'startDate': dayOnly ? '${_day(start)}T00:00:00.000Z' : _iso(start),
    if (end != null) 'endDate': dayOnly ? '${_day(end)}T00:00:00.000Z' : _iso(end),
    if (start != null) 'startDay': _day(start),
    if (end != null) 'endDay': _day(end),
    'dayOnly': dayOnly,
    if (walkMinutes != null) 'walkDurationMinutes': walkMinutes,
    'serviceTypes': services,
    if (budget > 0) 'budget': budget,
    'budgetCurrency': 'EUR',
    'ownerPriceFixed': fixed,
    if (place != null) 'serviceLocation': place,
    if (place != null) 'placeChosen667': true,
    'ownerNoCar': noCar,
    if (food != null) 'foodProvided': food,
    'notes': notes,
    'location': <String, dynamic>{'city': 'Paris', 'lat': p.lat, 'lng': p.lng},
    'distanceKm655': km,
    'createdAt': _iso(DateTime.now().subtract(age)),
    'owner': <String, dynamic>{
      'id': owner == 'camille' ? 'o-camille' : 'o-$owner',
      'name': _people[owner],
      'email': '',
      'avatar': ph(owner),
      'bio': 'Je travaille beaucoup en semaine et je cherche quelqu\'un de confiance pour Rex.',
    },
    'pets': ps,
    'petIds': <String>[for (final p in ps) p['id'] as String],
    'animalCount': ps.length,
    'likesCount': likes,
    if (boosted) 'isOwnerBoosted': true,
    if (boosted) 'ownerBoostTier': 'gold',
    if (reserved)
      'reservedBy': <String, dynamic>{
        'bookingId': 'bk-$id', 'providerRole': 'sitter', 'providerId': 'x', 'providerName': 'Sarah Cohen',
      },
  };
}

/// Tout ce que le faux serveur répond pour une scène.
class World {
  World(this.role);
  final String role;

  List<Map<String, dynamic>> bookings = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> applications = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> unread = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> sitters = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> walkers = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> favorites = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> viewed = <Map<String, dynamic>>[];
  List<Map<String, dynamic>> pets = <Map<String, dynamic>>[_rex()];

  /// Mes annonces (propriétaire) / demandes autour de moi (prestataire).
  List<Map<String, dynamic>> posts = <Map<String, dynamic>>[];
  List<String> signals = <String>[];
  int notified = 12;
  int bell = 0;
  bool knownPlace = true;
  bool noPhoto = false;
  Map<String, dynamic>? link;
  Map<String, dynamic>? video;
  Map<String, dynamic>? Function(http.Request req)? extra;

  String get meKey => role == 'owner' ? 'camille' : (role == 'sitter' ? 'ines' : 'paul');
  String get meId => role == 'owner' ? 'o-camille' : 'p-$meKey';

  Map<String, dynamic> get profile => <String, dynamic>{
        'id': meId,
        '_id': meId,
        'name': _people[meKey],
        'email': '$meKey@example.test',
        'role': role,
        'language': 'fr',
        'countryCode': '+33',
        'currency': 'EUR',
        'verified': true,
        'avatar': <String, dynamic>{'url': noPhoto ? '' : ph(meKey)},
        'profilePicture': noPhoto ? '' : ph(meKey),
        if (knownPlace) ...<String, dynamic>{
          'city': 'Paris',
          'postalCode': '75011',
          'location': <String, dynamic>{'city': 'Paris', 'lat': kLat, 'lng': kLng},
        },
        'bio': 'Je garde chiens et chats chez moi.',
        if (video != null) 'presentationVideo655': video,
        'dailyRate': 30,
        'weeklyRate': 180,
        'monthlyRate': 660,
        'visitRate': 14,
        'walkRates': <dynamic>[
          <String, dynamic>{'durationMinutes': 30, 'basePrice': 10, 'currency': 'EUR', 'enabled': true},
          <String, dynamic>{'durationMinutes': 60, 'basePrice': 16, 'currency': 'EUR', 'enabled': true},
        ],
      };

  Map<String, dynamic> answer(http.Request req) {
    final String p = req.url.path;
    final Map<String, dynamic>? x = extra?.call(req);
    if (x != null) return x;
    if (p.endsWith('/users/me/profile')) return <String, dynamic>{'profile': profile};
    if (p.endsWith('/home663/unread')) return <String, dynamic>{'on': true, 'items': unread};
    if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': applications};
    if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
    if (p.endsWith('/pets/me') || p.endsWith('/pets')) {
      return <String, dynamic>{
        'pets': <dynamic>[
          for (final Map<String, dynamic> e in pets) <String, dynamic>{...e, 'avatar': <String, dynamic>{'url': e['avatar']}},
        ],
      };
    }
    if (p.endsWith('/supply/city')) return <String, dynamic>{'sitters': 18, 'walkers': 9, 'total': 27};
    if (p.endsWith('/users/me/favorites')) return <String, dynamic>{'favorites': favorites};
    if (p.endsWith('/users/me/viewed-providers')) return <String, dynamic>{'viewed': viewed};
    if (p.endsWith('/sitters/nearby')) return <String, dynamic>{'sitters': sitters};
    if (p.endsWith('/walkers/nearby')) return <String, dynamic>{'walkers': walkers};
    if (p.endsWith('/sitters/$meId')) return <String, dynamic>{'sitter': profile};
    if (p.endsWith('/walkers/$meId') || p.endsWith('/walkers/me')) return <String, dynamic>{'walker': profile};
    if (p.endsWith('/walkers/me/rates')) return <String, dynamic>{'walkRates': profile['walkRates'], 'rates': profile['walkRates']};
    if (p.endsWith('/sitters/me/rates')) return profile;
    if (p.contains('unread-count')) {
      return <String, dynamic>{'count': bell, 'unreadCount': bell, 'totalUnreadCount': unread.fold<int>(0, (int a, e) => a + (e['unread'] as int))};
    }
    if (p.endsWith('/posts/requests')) return <String, dynamic>{'posts': role == 'owner' ? <dynamic>[] : posts, 'applyMaxKm': 250};
    if (p.endsWith('/pawsignals0912/new-requests')) {
      return <String, dynamic>{
        'hours': 24, 'open': true, 'radiusKm': 250,
        'requests': <dynamic>[
          for (final String id in signals)
            <String, dynamic>{'postId': id, 'alertedAt': _iso(DateTime.now()), 'type': 'new_request_nearby', 'alerted': true},
        ],
      };
    }
    if (p.endsWith('/posts/my')) {
      final int n = applications.where((a) => a['status'] == 'pending').length;
      return <String, dynamic>{
        'posts': <dynamic>[
          for (final Map<String, dynamic> e in posts)
            <String, dynamic>{...e, 'status': 'open', 'reach0512': <String, dynamic>{'notified': notified, 'candidates': n, 'pending': n}},
        ],
        if (posts.isNotEmpty)
          'reachSummary655': <String, dynamic>{
            'requests': posts.length, 'notified': notified, 'candidates': n, 'pending': n, 'latestPostId': posts.first['id'],
          },
      };
    }
    if (p.endsWith('/posts')) return <String, dynamic>{'posts': role == 'owner' ? posts : <dynamic>[]};
    if (p.endsWith('/public/providers/me/link')) {
      return link ??
          <String, dynamic>{
            'slug': '$meKey-paris', 'url': 'https://www.hopetsit.com/s/$meKey-paris', 'role': role, 'city': 'Paris',
            'isPioneer': false, 'bookingsCount': 0, 'posterPath': '/public/providers/$meKey-paris/poster.pdf',
          };
    }
    if (p.endsWith('/app-config/services')) return <String, dynamic>{};
    return <String, dynamic>{
      'pets': <dynamic>[], 'posts': <dynamic>[], 'notifications': <dynamic>[], 'blocks': <dynamic>[],
      'bookings': <dynamic>[], 'applications': <dynamic>[], 'conversations': <dynamic>[], 'sitters': <dynamic>[],
      'walkers': <dynamic>[], 'friends': <dynamic>[], 'requests': <dynamic>[], 'count': 0,
    };
  }
}

/// Prépare GetX, le profil et le serveur, comme le fait le menu de l'app.
Future<void> _boot(WidgetTester tester, World w) async {
  GooglePayTab665.walletForTests667 = ''; // 667 — jamais un vrai appel aux moyens du téléphone
  // Vrais accès disque (GetStorage) : hors de l'horloge simulée du test.
  await tester.runAsync(() async {
    await lotdSetUp(role: w.role);
    await GetStorage().write(StorageKeys.userProfile, w.profile);
    // « L'app s'ouvre sur » : Accueil (sinon une action en attente ouvre Réservations).
    await GetStorage().write(OpenOnPrefs3110.kOpenOn, OpenOnChoice3110.home.code);
  });
  OpenOnPrefs3110.load(force: true);
  final messenger = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  messenger.setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
  messenger.setMockMethodCallHandler(const MethodChannel('flutter.baseflow.com/geolocator'),
      (MethodCall c) async => throw MissingPluginException(c.method));
  Perf657.debugReset();
  HomeAlerts663.resetForTest();
  HomePosition663.resetForTest();
  ProviderApps661.resetForTest();
  resetMyLinkCache607();
  resetApplyMaxKm663ForTests();
  ShortPosts655.reset();
  Flags644.reset();
  installFakeCandMap655();
  ownerReach655.clear();
  ownerReachLoaded655.value = false;
  ownerReachSummary655.value = null;
  lotdResponder = w.answer;
  // Mêmes contrôleurs que les menus (bottom_nav_wrapper, sitter_nav_wrapper, walker_nav_wrapper).
  Get.put(NotificationsController(), permanent: true);
  if (w.role == 'owner') {
    Get.put(BookingsController(), permanent: true);
    Get.put(ApplicationsController(), permanent: true);
  } else if (w.role == 'sitter') {
    Get.put(SitterBookingsController(), permanent: true);
  } else {
    Get.put(WalkerBookingsController(), permanent: true);
  }
  Get.put(FriendController(), permanent: true);
}

Future<void> _teardown() async {
  HomeAlerts663.resetForTest();
  ProviderApps661.resetForTest();
  Perf657.debugReset();
  ShortPosts655.reset();
  Flags644.reset();
  ownerReach655.clear();
  ownerReachLoaded655.value = false;
  ownerReachSummary655.value = null;
  await Get.deleteAll(force: true);
  Get.reset();
}

/// Ouvre l'accueil du rôle dans le VRAI menu du bas.
Future<void> _openHome(WidgetTester tester, World w, {double height = 852}) async {
  _window(tester, height);
  addTearDown(tester.view.reset);
  // Téléphone réglé en français de France (indicatif +33, euros).
  tester.platformDispatcher.localeTestValue = const Locale('fr', 'FR');
  tester.platformDispatcher.localesTestValue = const <Locale>[Locale('fr', 'FR')];
  addTearDown(tester.platformDispatcher.clearLocaleTestValue);
  addTearDown(tester.platformDispatcher.clearLocalesTestValue);
  await tester.pumpWidget(RepaintBoundary(
    key: _shotKey,
    child: _app(StackedNavigationWrapper(screens: <Widget>[
      if (w.role == 'owner') const HomeScreen() else const SitterHomescreen(),
      const SizedBox.expand(),
      const SizedBox.expand(),
      const SizedBox.expand(),
      const SizedBox.expand(),
    ])),
  ));
  if (w.role == 'owner') await loadOwnerReach655();
  await tester.pump(const Duration(seconds: 7)); // délai de position (sans GPS)
  await _settle(tester, frames: 10);
  if (w.role != 'owner') {
    // La liste des demandes a pu être relue après les signaux.
    await tester.pump(HomeAlerts663.minGap + const Duration(milliseconds: 500));
    await _settle(tester, frames: 6);
  }
}

Finder get _page => find.descendant(
    of: find.byType(StackedNavigationWrapper),
    matching: find.byWidgetPredicate((Widget w) => w is Scrollable && axisDirectionToAxis(w.axisDirection) == Axis.vertical));

/// Hauteur RÉELLE du contenu de la page (les listes paresseuses l'estiment mal).
double _contentHeight(WidgetTester tester) {
  double? found;
  void visit(RenderObject o) {
    if (found != null) return;
    if (o is RenderViewport && o.axis == Axis.vertical) {
      double sum = 0;
      for (RenderSliver? c = o.firstChild; c != null; c = o.childAfter(c)) {
        sum += c.geometry?.scrollExtent ?? 0;
      }
      found = sum;
      return;
    }
    o.visitChildren(visit);
  }

  final ScrollableState s = tester.state<ScrollableState>(_page.first);
  visit(s.context.findRenderObject()!);
  return found ?? s.position.viewportDimension + s.position.maxScrollExtent;
}

/// Agrandit la fenêtre jusqu'à ce que TOUTE la page tienne sans défiler, puis
/// la resserre sur le contenu (jamais plus courte qu'un téléphone).
Future<double> _fullPage(WidgetTester tester) async {
  for (int i = 0; i < 12; i++) {
    final ScrollPosition p = tester.state<ScrollableState>(_page.first).position;
    if (p.maxScrollExtent <= 0.5) break;
    if (p.pixels != 0) p.jumpTo(0);
    _window(tester, _height.value + p.maxScrollExtent);
    await tester.pump();
    await _settle(tester, frames: 5);
  }
  final ScrollPosition p = tester.state<ScrollableState>(_page.first).position;
  final double spare = p.viewportDimension - _contentHeight(tester);
  if (spare > 1 && _height.value > 852) {
    _window(tester, math.max(852, _height.value - spare));
    await _settle(tester, frames: 4);
  }
  return _height.value;
}

bool _wanted(String path) => _only.isEmpty || _only.split(',').any(path.contains);

/// Une image = un test.
void _case(String path, Future<void> Function(WidgetTester tester) body) {
  if (!_wanted(path)) return;
  testWidgets(path, (WidgetTester tester) async {
    await body(tester);
    await _close(tester);
  }, timeout: const Timeout(Duration(minutes: 3)));
}

// ═══════════════════════════ 3. LES ACCUEILS ═══════════════════════════

List<Map<String, dynamic>> _sitters() => <Map<String, dynamic>>[
      _sitter('ines', km: 1.8, video: true),
      _sitter('lea', km: 2.4, day: 28, rating: 4.7, reviews: 8, done: 9, reply: 30),
      _sitter('sarah', km: 4.1, day: 34, rating: 0, reviews: 0, done: 0, boost: true, reply: 0),
    ];

List<Map<String, dynamic>> _walkers() => <Map<String, dynamic>>[
      _walker('paul', km: 0.9, rating: 4.9, reviews: 12, done: 58, top: true, video: true),
      _walker('hugo', km: 2.2, hour: 14),
      _walker('thomas', km: 3.6, hour: 17, rating: 0, reviews: 0, done: 0),
    ];

World _ownerWorld() => World('owner')
  ..sitters = _sitters()
  ..walkers = _walkers()
  ..favorites = <Map<String, dynamic>>[_fav('ines', 'sitter'), _fav('hugo', 'walker')];

/// La demande en ligne de Camille (garde, 25 → 28 déc.).
Map<String, dynamic> _myRequest() => _post('post-garde',
    start: _at(9, 0),
    end: _at(12, 0),
    owner: 'camille',
    place: 'at_owner',
    food: true,
    noCar: true,
    likes: 3,
    body: 'Je pars quelques jours en famille. Je cherche une personne douce pour garder Rex à la maison, avec trois sorties par jour.');

void _home(String path, World Function() make, {Future<void> Function(WidgetTester tester)? after}) {
  _case(path, (WidgetTester tester) async {
    final World w = make();
    await _boot(tester, w);
    await _openHome(tester, w);
    await _fullPage(tester);
    if (after != null) {
      await after(tester);
      // La page a pu raccourcir : on repart de la hauteur d'un téléphone.
      _window(tester, 852);
      await _settle(tester, frames: 3);
      await _fullPage(tester);
    }
    await _shot(tester, path);
  });
}

/// Défile dans la page si besoin, puis touche.
Future<void> _tap(WidgetTester tester, Finder f, {int frames = 8}) async {
  expect(f, findsWidgets);
  final Rect r = tester.getRect(f.first);
  if (r.top < kTop || r.bottom > _height.value - 110) {
    await tester.ensureVisible(f.first);
    await tester.pump(const Duration(milliseconds: 300));
  }
  await tester.tap(f.first, warnIfMissed: false);
  await _settle(tester, frames: frames);
}

Finder _key(String k) => find.byKey(ValueKey<String>(k));

/// Dossiers de Camille (propriétaire) et de son promeneur Paul.
Map<String, dynamic> _bToPay({String pay = 'pending'}) =>
    _booking('b-pay', start: _at(2, 10), service: 'dog_walking', pay: pay);
Map<String, dynamic> _bCodeNow({String provider = 'paul', String role = 'walker'}) => _booking('b-code',
    len: role == 'walker' ? const Duration(hours: 1) : const Duration(days: 2), status: 'paid', pay: 'paid', start: _nowQ().add(const Duration(hours: 1)), code: '4827', provider: provider, providerRole: role,
    service: role == 'walker' ? 'dog_walking' : 'pet_sitting');
Map<String, dynamic> _bLive({
  bool pickupConfirmed = true,
  bool returned = false,
  int startedMin = 30,
  int lenMin = 60,
  String provider = 'paul',
  String role = 'walker',
}) =>
    <String, dynamic>{
      // Posés par le serveur dès la récupération / le retour.
      'serviceStartedAt': _iso(DateTime.now().subtract(Duration(days: role == 'walker' ? 0 : 2, minutes: startedMin))),
      if (returned) 'serviceEndedAt': _iso(DateTime.now().subtract(const Duration(minutes: 3))),
      ..._booking('b-live',
        status: 'paid', pay: 'paid', code: '4827', provider: provider, providerRole: role,
        service: role == 'walker' ? 'dog_walking' : 'pet_sitting',
        // Une garde a commencé il y a 2 jours ; une balade, tout à l'heure.
        start: _nowQ().subtract(Duration(days: role == 'walker' ? 0 : 2, minutes: startedMin)),
        len: Duration(days: role == 'walker' ? 0 : 2, minutes: lenMin),
        confirmation: returned ? 'awaiting_confirmation' : 'in_progress',
        handover: <String, dynamic>{
          'pickupProviderAt': _iso(DateTime.now().subtract(Duration(minutes: startedMin))),
          if (pickupConfirmed) 'pickupOwnerConfirmedAt': _iso(DateTime.now().subtract(Duration(minutes: startedMin - 2))),
          if (returned) 'returnProviderAt': _iso(DateTime.now().subtract(const Duration(minutes: 3))),
        }),
    };
Map<String, dynamic> _bComing({String provider = 'paul', String role = 'walker', int days = 2}) => _booking('b-next',
    len: role == 'walker' ? const Duration(hours: 1) : const Duration(days: 2), status: 'paid', pay: 'paid', start: _at(days, 10), provider: provider, providerRole: role,
    service: role == 'walker' ? 'dog_walking' : 'pet_sitting');

List<Map<String, dynamic>> _threeCands() => <Map<String, dynamic>>[
      _cand('ines', minutesAgo: 12, km: 1.8, total: 144, net: 120, description: 'Bonjour Camille, je suis disponible du 23 au 26 et Rex serait le seul chien à la maison.'),
      _cand('lea', minutesAgo: 55, km: 2.4, total: 134.4, net: 112, rating: 4.7, reviews: 8),
      _cand('sarah', minutesAgo: 180, km: 4.1, total: 163.2, net: 136, rating: 0, reviews: 0),
    ];

Map<String, dynamic>? _friendAnswers(http.Request req, {bool family = false, int n = 1}) {
  final String p = req.url.path;
  if (p.endsWith('/friends/whoami')) return <String, dynamic>{'id': 'me'};
  if (p.endsWith('/friends/diagnose') && !family) {
    return <String, dynamic>{
      'friendships': <dynamic>[
        for (int i = 0; i < n; i++)
          <String, dynamic>{
            'friendshipId': 'f$i', 'status': 'pending', 'iAmAddressee': true, 'addresseeId': 'me',
            'otherId': 'x$i', 'otherExists': true, 'otherModel': <String>['Walker', 'Owner', 'Sitter'][i],
            'otherName': <String>['Hugo Roux', 'Chloé Bernard', 'Léa Martin'][i],
            'otherAvatar': ph(<String>['hugo', 'chloe', 'lea'][i]),
          },
      ],
    };
  }
  if (p.endsWith('/friends/family/invitations') && family) {
    return <String, dynamic>{
      'invitations': <dynamic>[
        <String, dynamic>{
          'invitationId': 'fam1', 'familyOwnerName': 'Chloé Bernard', 'familyOwnerRole': 'owner',
          'familyOwnerAvatar': ph('chloe'), 'familyOwnerId': 'x0', 'familyOwnerCity': 'Paris',
        },
      ],
    };
  }
  return null;
}

/// Téléphone où la question « notifications » n'a jamais été posée.
class _NotAsked extends Fake implements FirebaseMessaging {
  @override
  Future<NotificationSettings> getNotificationSettings() async => const NotificationSettings(
        alert: AppleNotificationSetting.notSupported,
        announcement: AppleNotificationSetting.notSupported,
        authorizationStatus: AuthorizationStatus.notDetermined,
        badge: AppleNotificationSetting.notSupported,
        carPlay: AppleNotificationSetting.notSupported,
        lockScreen: AppleNotificationSetting.notSupported,
        notificationCenter: AppleNotificationSetting.notSupported,
        showPreviews: AppleShowPreviewSetting.notSupported,
        timeSensitive: AppleNotificationSetting.notSupported,
        criticalAlert: AppleNotificationSetting.notSupported,
        sound: AppleNotificationSetting.notSupported,
        providesAppNotificationSettings: AppleNotificationSetting.notSupported,
      );
}

class _PushNotAsked extends PushNotificationService {
  _PushNotAsked() : super(messaging: _NotAsked());
  @override
  Future<bool> ensureRegistered654() async => false;
}

void _owner() {
  const String d = '1_proprietaire';
  List<Map<String, dynamic>> online() => <Map<String, dynamic>>[_myRequest()];

  _home('$d/01_rien_en_cours', _ownerWorld);
  // 667 (BOB, point 9) — tirer vers le bas recharge l'accueil propriétaire,
  // comme chez le gardien (aucune image : le geste est prouvé par les appels).
  _case('$d/00_tirer_pour_rafraichir', (WidgetTester tester) async {
    final World w = _ownerWorld()..posts = online();
    await _boot(tester, w);
    await _openHome(tester, w);
    expect(find.byKey(const ValueKey<String>('owner667_refresh')), findsOneWidget);
    final List<String> calls = <String>[];
    final Map<String, dynamic> Function(http.Request)? orig = lotdResponder;
    lotdResponder = (http.Request r) {
      calls.add(r.url.path);
      return orig?.call(r) ?? <String, dynamic>{};
    };
    await tester.fling(find.byType(CustomScrollView).first, const Offset(0, 500), 1500);
    await _settle(tester, frames: 12);
    lotdResponder = orig;
    // Les listes encore fraîches ne sont pas relues (règle 657) ; le « À faire »
    // et les réservations, si : la preuve que le geste recharge l'accueil.
    expect(calls.where((String c) => c.contains('/bookings/my')), isNotEmpty, reason: calls.join(', '));
  });
  _home('$d/02_demande_en_ligne', () => _ownerWorld()..posts = online());
  _home('$d/03_trois_candidats', () => _ownerWorld()
    ..posts = online()
    ..applications = _threeCands());
  _home('$d/03b_un_seul_candidat', () => _ownerWorld()
    ..posts = online()
    ..applications = <Map<String, dynamic>>[_threeCands().first]);
  _home('$d/03c_prix_propose_j_attends_la_reponse', () => _ownerWorld()
    ..posts = online()
    ..applications = <Map<String, dynamic>>[
      _cand('ines', minutesAgo: 12, km: 1.8, offer: <String, dynamic>{
        'canOffer': false, 'status': 'pending', 'amount': 130, 'currency': 'EUR', 'currentTotal': 144, 'whoActs': 'provider',
        'expiresAt': _iso(_nowQ().add(const Duration(hours: 30))),
      }),
    ]);
  _home('$d/04_a_payer', () => _ownerWorld()..bookings = <Map<String, dynamic>>[_bToPay()]);
  _home('$d/04b_paiement_refuse', () => _ownerWorld()..bookings = <Map<String, dynamic>>[_bToPay(pay: 'failed')]);
  _home('$d/05_montrer_mon_code', () => _ownerWorld()..bookings = <Map<String, dynamic>>[_bCodeNow()]);
  _home('$d/06_recuperation_a_confirmer', () => _ownerWorld()
    ..bookings = <Map<String, dynamic>>[_bLive(pickupConfirmed: false, startedMin: 15)]);
  _home('$d/07_en_balade_suivre_en_direct', () => _ownerWorld()..bookings = <Map<String, dynamic>>[_bLive()]);
  _home('$d/08_retour_a_confirmer', () => _ownerWorld()..bookings = <Map<String, dynamic>>[_bLive(returned: true, startedMin: 75)]);
  _home('$d/09_reservation_confirmee_a_venir', () => _ownerWorld()..bookings = <Map<String, dynamic>>[_bComing()]);
  _home('$d/09b_demande_directe_envoyee', () => _ownerWorld()
    ..bookings = <Map<String, dynamic>>[_booking('b-direct', status: 'pending', start: _at(3, 10))]);
  _home('$d/09c_probleme_signale', () => _ownerWorld()
    ..bookings = <Map<String, dynamic>>[
      _booking('b-dispute', status: 'paid', pay: 'paid', start: _at(-1, 10), confirmation: 'disputed'),
    ]);
  _home('$d/10_messages_non_lus', () => _ownerWorld()
    ..unread = <Map<String, dynamic>>[_unread('paul', 'walker', n: 2), _unread('ines', 'sitter'), _unread('lea', 'sitter')]
    ..bell = 3);
  _home('$d/10b_a_payer_et_aussi_en_attente', () => _ownerWorld()
    ..posts = online()
    ..applications = _threeCands()
    ..bookings = <Map<String, dynamic>>[_bToPay()]
    ..unread = <Map<String, dynamic>>[_unread('paul', 'walker', n: 2)]
    ..bell = 3);
  _home('$d/11_onglet_gardiens', _ownerWorld, after: (t) => _tap(t, find.text('Gardiens')));
  _home('$d/12_onglet_promeneurs', _ownerWorld, after: (t) => _tap(t, find.text('Promeneurs')));
  _home('$d/13_zone_inconnue', () => World('owner')..knownPlace = false, after: (t) => _tap(t, find.text('Gardiens')));
  _home('$d/13b_liste_vide', () => World('owner'), after: (t) => _tap(t, find.text('Gardiens')));
  _home('$d/13c_erreur_de_chargement', () => World('owner')
    ..extra = (r) => r.url.path.endsWith('/sitters/nearby') ? throw http.ClientException('pas de réseau') : null,
      after: (t) => _tap(t, find.text('Gardiens')));
  _home('$d/13d_chargement', () => World('owner'), after: (t) async {
    await _tap(t, find.text('Gardiens'));
    Get.find<HomeController>().isLoadingSitters.value = true;
    await _settle(t, frames: 2);
  });
  _home('$d/14_animal_a_ajouter_et_profil_a_terminer', () => _ownerWorld()
    ..knownPlace = false
    ..pets = <Map<String, dynamic>>[]);
  _case('$d/14b_rappel_notifications_et_mot_de_passe', (WidgetTester tester) async {
    final World w = _ownerWorld()..posts = online();
    await _boot(tester, w);
    Get.put<PushNotificationService>(_PushNotAsked(), permanent: true);
    PasswordTodo650.remember('camille@example.test');
    await _openHome(tester, w);
    await _fullPage(tester);
    await _shot(tester, '$d/14b_rappel_notifications_et_mot_de_passe');
  });
  _home('$d/15_preferes_et_vus_recemment', () => _ownerWorld()
    ..favorites = <Map<String, dynamic>>[_fav('ines', 'sitter'), _fav('hugo', 'walker'), _fav('sarah', 'sitter'), _fav('paul', 'walker')]
    ..viewed = <Map<String, dynamic>>[
      _fav('lea', 'sitter', key: 'viewedAt'), _fav('thomas', 'walker', key: 'viewedAt'), _fav('chloe', 'sitter', key: 'viewedAt'),
    ]);
  _home('$d/16_carte_d_annonce_complete', () => _ownerWorld()
    ..posts = <Map<String, dynamic>>[
      _post('post-garde',
          start: _at(9, 0), end: _at(12, 0), place: 'at_owner', food: true, noCar: true, likes: 3, budget: 140, boosted: true,
          body: 'Je pars quelques jours en famille. Je cherche une personne douce pour garder Rex à la maison, avec trois sorties par jour '
              'dont une longue au parc. Il dort dans le salon, il mange deux fois par jour et il adore les autres chiens. '
              'Je laisse les clés la veille, et je suis joignable par message à tout moment.'),
      _post('post-balade',
          services: <String>['dog_walking'], start: _at(1, 18), end: _at(1, 19), walkMinutes: 60, dayOnly: false, reserved: true,
          pets: <Map<String, dynamic>>[_rex(full: false, photos: const <String>[])],
          body: 'Une heure de balade en fin de journée.', age: const Duration(hours: 1)),
    ]);
  _home('$d/17_demande_d_ami', () => _ownerWorld()..extra = (r) => _friendAnswers(r, n: 2));
  _home('$d/18_invitation_famille', () => _ownerWorld()..extra = (r) => _friendAnswers(r, family: true));
  _case('$d/19_page_defilee_bouton_publier_colle', (WidgetTester tester) async {
    final World w = _ownerWorld();
    await _boot(tester, w);
    await _openHome(tester, w);
    await tester.drag(_page.first, const Offset(0, -400));
    await _settle(tester);
    await _tap(tester, find.text('Gardiens'));
    await tester.drag(_page.first, const Offset(0, -420));
    await _settle(tester);
    await _shot(tester, '$d/19_page_defilee_bouton_publier_colle');
  });
}

// ───────────────────────── gardien et promeneur ─────────────────────────

/// Les demandes autour d'Inès (gardes) ou de Paul (balades).
List<Map<String, dynamic>> _requests(bool walker) => walker
    ? <Map<String, dynamic>>[
        // 667 — prise en charge chez Camille (maquettes : « Départ de chez Camille »).
        _post('n1', services: <String>['dog_walking'], start: _at(1, 18), end: _at(1, 19), walkMinutes: 60, dayOnly: false, km: 1.6,
            owner: 'camille', place: 'pickup', likes: 2, food: null, body: 'Rex a besoin d\'une belle heure de balade en fin de journée, au parc si possible.'),
        _post('n2', services: <String>['dog_walking'], start: _at(2, 12), end: _at(2, 12, 30), walkMinutes: 30, dayOnly: false, km: 3.2,
            owner: 'chloe', pets: <Map<String, dynamic>>[_nala()], boosted: true, body: 'Petite balade du midi pour Nala.'),
      ]
    : <Map<String, dynamic>>[
        _post('n1', start: _at(9, 0), end: _at(12, 0), km: 2.1, owner: 'camille', place: 'at_owner', noCar: true, food: true, likes: 2,
            body: 'Je pars quelques jours en famille. Je cherche une personne douce pour garder Rex à la maison, avec trois sorties par jour.'),
        _post('n2', start: _at(15, 0), end: _at(18, 0), km: 3.4, owner: 'chloe', place: 'both', pets: <Map<String, dynamic>>[_nala()],
            boosted: true, body: 'Week-end prolongé, Nala est encore un chiot.'),
      ];

World _proWorld(String role) => World(role);

/// Candidature vue par le prestataire (GET /applications/my).
Map<String, dynamic> _myApp(String id, String postId, bool walker,
        {String status = 'pending', String owner = 'camille', Map<String, dynamic>? booking, double? total, double? net,
        List<Map<String, dynamic>>? offers, bool otherChosen = false}) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'postId': postId,
      'petName': 'Rex',
      'serviceType': walker ? 'dog_walking' : 'pet_sitting',
      'startDate': _day(_at(walker ? 1 : 9, 0)),
      'endDate': _day(_at(walker ? 1 : 12, 0)),
      'serviceDay': _day(_at(walker ? 1 : 9, 0)),
      'owner': <String, dynamic>{'id': 'o-$owner', 'name': _people[owner], 'avatar': ph(owner)},
      'pricing': <String, dynamic>{
        'totalPrice': total ?? (walker ? 19.2 : 144), 'netPayout': net ?? (walker ? 16 : 120), 'currency': 'EUR', 'commissionRate': 0.2,
      },
      if (booking != null) 'bookingId': booking,
      if (offers != null) 'priceOffer2211': <String, dynamic>{'offers': offers},
      if (otherChosen) 'otherChosen655': true,
    };

void _provider(String role) {
  final bool walker = role == 'walker';
  final String d = walker ? '3_promeneur' : '2_gardien';
  final String me = walker ? 'paul' : 'ines';
  World w() => _proWorld(role);

  _home('$d/01_calme_aucune_demande', w);
  _home('$d/02_nouvelle_demande_pres_de_chez_toi', () => w()
    ..posts = <Map<String, dynamic>>[
      if (walker)
        _post('n0', services: <String>['dog_walking'], start: _nowQ().add(const Duration(minutes: 45)),
            end: _nowQ().add(const Duration(minutes: 105)), walkMinutes: 60, dayOnly: false, km: 1.6, budget: 18, fixed: true,
            place: 'pickup', body: 'Une heure de balade pour Rex.') // 667 — « Départ de chez Camille »
      else
        _post('n0', services: <String>['day_care'], start: _at(1, 9), end: _at(1, 18), dayOnly: false, km: 2.1, budget: 36, fixed: true,
            place: 'at_sitter', body: 'Journée de garde pour Rex.'),
      _requests(walker).last,
    ]
    ..signals = <String>['n0', 'n2']);
  _home('$d/03_demande_directe_a_repondre', () => w()
    ..posts = _requests(walker)
    ..bookings = <Map<String, dynamic>>[
      _booking('b-direct', status: 'pending', start: _at(3, 10), len: walker ? const Duration(hours: 1) : const Duration(days: 2),
          provider: me, providerRole: role, service: walker ? 'dog_walking' : 'pet_sitting'),
    ]);
  _home('$d/04_code_a_saisir', () => w()
    ..posts = _requests(walker)
    ..bookings = <Map<String, dynamic>>[_bCodeNow(provider: me, role: role)..remove('handoverCode')]);
  _home('$d/05_service_en_cours_animal_a_rendre', () => w()
    ..posts = _requests(walker)
    ..bookings = <Map<String, dynamic>>[_bLive(provider: me, role: role, startedMin: 45, lenMin: 60)]);
  _home('$d/05b_retour_signale_le_proprietaire_confirme', () => w()
    ..posts = _requests(walker)
    ..bookings = <Map<String, dynamic>>[_bLive(provider: me, role: role, startedMin: 75, returned: true)]);
  _home('$d/05c_reservation_confirmee_a_venir', () => w()
    ..posts = _requests(walker)
    ..bookings = <Map<String, dynamic>>[_bComing(provider: me, role: role, days: 1)]);
  _home('$d/05d_service_en_cours_pas_encore_fini', () => w()
    ..posts = _requests(walker)
    ..bookings = <Map<String, dynamic>>[_bLive(provider: me, role: role, startedMin: 15, lenMin: 120)]);
  _home('$d/06_candidature_retenue_paiement_attendu', () => w()
    ..posts = _requests(walker)
    ..applications = <Map<String, dynamic>>[
      _myApp('a1', 'n1', walker, status: 'accepted', booking: <String, dynamic>{'id': 'bk1', '_id': 'bk1', 'status': 'agreed', 'paymentStatus': 'pending'}),
    ]);
  _home('$d/07_paiement_debloque', () => w()
    ..posts = _requests(walker)
    ..bookings = <Map<String, dynamic>>[
      <String, dynamic>{
        ..._booking('b-done', status: 'paid', pay: 'paid', start: _nowQ().subtract(const Duration(hours: 3)), provider: me, providerRole: role,
            service: walker ? 'dog_walking' : 'pet_sitting', confirmation: 'confirmed', total: 48, net: 40),
        'updatedAt': _iso(DateTime.now().subtract(const Duration(minutes: 20))),
      },
    ]);
  _home('$d/08_demande_d_ami', () => w()
    ..posts = _requests(walker)
    ..extra = (r) => _friendAnswers(r, n: 3));
  _home('$d/08b_invitation_famille', () => w()
    ..posts = _requests(walker)
    ..extra = (r) => _friendAnswers(r, family: true));
  Map<String, dynamic> offered() => _myApp('a-offer', 'n1', walker, total: walker ? 19.2 : 144, net: walker ? 16 : 120, offers: <Map<String, dynamic>>[
        <String, dynamic>{
          'status': 'pending', 'amount': walker ? 17 : 130, 'currency': 'EUR',
          'expiresAt': _iso(_nowQ().add(const Duration(hours: 30))),
        },
      ]);
  _home('$d/09_prix_propose_par_le_proprietaire', () => w()
    ..posts = _requests(walker)
    ..applications = <Map<String, dynamic>>[offered()]);
  _home('$d/10_messages_non_lus', () => w()
    ..unread = <Map<String, dynamic>>[
      _unread('camille', 'owner', n: 2, side: 'provider'), _unread('chloe', 'owner', side: 'provider'),
    ]
    ..bell = 2);
  _home('$d/10b_aussi_en_attente', () => w()
    ..posts = _requests(walker)
    ..signals = <String>['n2']
    ..bookings = <Map<String, dynamic>>[_bCodeNow(provider: me, role: role)..remove('handoverCode')]
    ..applications = <Map<String, dynamic>>[offered()]
    ..unread = <Map<String, dynamic>>[_unread('chloe', 'owner', side: 'provider')]
    ..bell = 4);
  _home('$d/11_liste_de_demandes', () => w()
    ..posts = <Map<String, dynamic>>[
      ..._requests(walker),
      if (walker) ...<Map<String, dynamic>>[
        _post('n3', services: <String>['dog_walking'], start: _at(3, 9), end: _at(3, 11), walkMinutes: 120, dayOnly: false, km: 4.4,
            owner: 'thomas', budget: 30, fixed: true),
        _post('n4', services: <String>['dog_walking'], start: _at(4, 17), end: _at(4, 18), walkMinutes: 60, dayOnly: false, km: 5.8,
            owner: 'lea', pets: <Map<String, dynamic>>[_nala()], reserved: true),
      ] else ...<Map<String, dynamic>>[
        _post('n3', services: <String>['home_visit'], start: _at(5, 0), end: _at(6, 0), km: 4.4, owner: 'thomas', place: 'at_owner',
            pets: <Map<String, dynamic>>[_mia()]),
        _post('n4', start: _at(20, 0), end: _at(22, 0), km: 5.8, owner: 'lea', place: 'at_sitter',
            pets: <Map<String, dynamic>>[_nala()], reserved: true),
      ],
    ]
    ..applications = <Map<String, dynamic>>[
      _myApp('a3', 'n3', walker, owner: 'thomas', total: walker ? 36 : 33.6, net: walker ? 30 : 28),
    ]);
  _home('$d/11b_le_proprietaire_regarde_un_autre_profil', () => w()
    ..posts = _requests(walker)
    ..applications = <Map<String, dynamic>>[_myApp('a1', 'n1', walker, otherChosen: true)]);
  _home('$d/12_demande_depliee_en_entier', () => w()..posts = <Map<String, dynamic>>[_requests(walker).first], after: (t) async {
    await _tap(t, find.text('Voir et postuler'));
    for (final String k in <String>['apply661_pet_sheets', 'apply661_details']) {
      await _tap(t, find.descendant(of: _key(k), matching: find.byType(InkWell)));
    }
  });
  _home('$d/12b_demande_depliee_candidature_envoyee', () => w()
    ..posts = <Map<String, dynamic>>[_requests(walker).first]
    ..applications = <Map<String, dynamic>>[_myApp('a1', 'n1', walker)], after: (t) => _tap(t, find.text('Voir')));
  _case('$d/13_bas_de_page', (WidgetTester tester) async {
    final World x = w()
      ..applications = <Map<String, dynamic>>[_myApp('a3', 'zz', walker, owner: 'thomas')]
      ..link = <String, dynamic>{
        'slug': '$me-paris', 'url': 'https://www.hopetsit.com/s/$me-paris', 'role': role, 'city': 'Paris',
        'isPioneer': true, 'bookingsCount': 0, 'posterPath': '/public/providers/$me-paris/poster.pdf',
      }
      ..video = <String, dynamic>{
        'url': 'https://res.cloudinary.com/demo/video/upload/v1/presentation.mp4', 'thumbUrl': ph(me), 'durationSec': 24,
        'status': 'visible', 'uploadedAt': _iso(_at(-3, 10)),
      };
    await _boot(tester, x);
    Get.put<PushNotificationService>(_PushNotAsked(), permanent: true);
    await _openHome(tester, x);
    await _fullPage(tester);
    await _shot(tester, '$d/13_bas_de_page');
  });
  _home('$d/14_rayon_ouvert', () => w()..posts = _requests(walker), after: (t) => _tap(t, _key('radius655_chip')));
  _home('$d/15_rien_dans_le_rayon_les_plus_proches', () => w()
    ..posts = <Map<String, dynamic>>[
      _post('far1', services: <String>[if (walker) 'dog_walking' else 'pet_sitting'], start: _at(4, walker ? 17 : 0), end: _at(walker ? 4 : 6, walker ? 18 : 0),
          walkMinutes: walker ? 60 : null, dayOnly: !walker, km: 132),
    ]);
  _home('$d/15b_toutes_trop_loin', () => w()
    ..posts = <Map<String, dynamic>>[
      _post('far2', services: <String>[if (walker) 'dog_walking' else 'pet_sitting'], start: _at(4, walker ? 17 : 0), end: _at(walker ? 4 : 6, walker ? 18 : 0),
          walkMinutes: walker ? 60 : null, dayOnly: !walker, km: 420),
    ]);
  _home('$d/16_zone_inconnue', () => w()..knownPlace = false);
}

// ═══════════════════════════ 4. LES FENÊTRES ═══════════════════════════

/// Liste défilante de la fenêtre ouverte (jamais celle de l'accueil dessous).
double _hiddenInSheet(WidgetTester tester) {
  final Set<Element> home = find
      .descendant(of: find.byType(StackedNavigationWrapper, skipOffstage: false), matching: find.byType(Scrollable), skipOffstage: false)
      .evaluate()
      .toSet();
  double extra = 0;
  for (final Element e in find.byType(Scrollable).evaluate()) {
    if (home.contains(e)) continue;
    final ScrollableState st = (e as StatefulElement).state as ScrollableState;
    if (axisDirectionToAxis(st.axisDirection) != Axis.vertical || !st.position.hasContentDimensions) continue;
    extra = math.max(extra, st.position.maxScrollExtent);
  }
  return extra;
}

/// Agrandit la fenêtre jusqu'à ce que la feuille ouverte se voie en entier.
Future<void> _fullSheet(WidgetTester tester) async {
  for (int i = 0; i < 12; i++) {
    final double extra = _hiddenInSheet(tester);
    if (extra <= 0.5 || _height.value > 3200) break;
    _window(tester, _height.value + extra + 1);
    await tester.pump();
    await _settle(tester, frames: 4);
  }
}

/// Une fenêtre ouverte depuis l'accueil, au toucher, comme dans l'app.
void _win(
  String name,
  World Function() make,
  Future<void> Function(WidgetTester tester) open, {
  void Function()? before,
  bool tallHome = true,
  bool grow = true,
  Future<void> Function(WidgetTester tester)? then,
}) {
  final String path = '4_fenetres/$name';
  _case(path, (WidgetTester tester) async {
    final World w = make();
    await _boot(tester, w);
    before?.call();
    await _openHome(tester, w);
    if (tallHome) await _fullPage(tester); // tout est touchable
    await open(tester);
    if (tallHome) {
      _window(tester, 852);
      await _settle(tester, frames: 4);
    }
    if (then != null) await then(tester);
    FocusManager.instance.primaryFocus?.unfocus(); // ni curseur ni poignée de saisie
    await _settle(tester, frames: 2);
    if (grow) await _fullSheet(tester);
    await _shot(tester, path);
  });
}

/// Contexte posé SOUS le menu de l'app (pour les fenêtres que l'app ouvre seule).
BuildContext _ctx(WidgetTester tester) =>
    tester.element(_page.first);

void _windows() {
  List<Map<String, dynamic>> online() => <Map<String, dynamic>>[_myRequest()];
  World owner() => _ownerWorld();
  World withCands() => _ownerWorld()
    ..posts = online()
    ..applications = _threeCands();
  World pro(String role) => World(role)..posts = _requests(role == 'walker');

  // ── F1 : mes profils ──
  Future<void> profiles(WidgetTester t) => _tap(t, _key('home_hero_role_switch661'));
  _win('F01a_mes_profils', owner, profiles, tallHome: false);
  _win('F01b_changer_de_profil', owner, profiles, then: (t) => _tap(t, find.textContaining('Activer')));

  // ── F2 : messages non lus ──
  _win('F02_messages_non_lus', () => owner()
    ..unread = <Map<String, dynamic>>[_unread('paul', 'walker', n: 2), _unread('ines', 'sitter'), _unread('lea', 'sitter')]
    ..bell = 3, (t) => _tap(t, _key('acc663_msg_cta')));

  // ── F4 : changer de ville ──
  _win('F04a_changer_de_ville_proprietaire', owner, (t) async {
    await _tap(t, find.text('Gardiens'));
    await _fullPage(t);
    await _tap(t, find.text('Changer'));
  });
  _win('F04b_changer_de_ville_gardien', () => pro('sitter'), (t) => _tap(t, _key('home_hero_change_city')));

  // ── F5 : coordonnées ──
  _win('F05a_coordonnees_proprietaire', () => owner()..knownPlace = false, (t) => _tap(t, find.text('Terminer mon profil')));
  _win('F05b_coordonnees_gardien', () => pro('sitter')..knownPlace = false, (t) async {
    unawaited(showContactInfoSheet(_ctx(t), role: 'sitter', profile: Get.find<SitterProfileController>().profile.value));
    await _settle(t);
  });

  // ── F6 : trier, animaux, disponibilité ──
  Future<void> filter(WidgetTester t, String tab, String chip) async {
    await _tap(t, find.text(tab));
    await _fullPage(t);
    await _tap(t, find.text(chip));
  }
  _win('F06a_trier', owner, (t) => filter(t, 'Gardiens', 'Trier'));
  _win('F06b_filtre_animaux', owner, (t) => filter(t, 'Gardiens', 'Animaux'));
  _win('F06c_filtre_disponibilite', owner, (t) => filter(t, 'Gardiens', 'Dates'));
  _win('F06d_filtre_balades_promeneurs', owner, (t) => filter(t, 'Promeneurs', 'Balades'));

  // ── F8 : code de remise ──
  _win('F08_code_de_remise', () => owner()..bookings = <Map<String, dynamic>>[_bCodeNow()], (t) => _tap(t, find.text('Montrer mon code')));

  // ── F9 : saisir le code, j'ai rendu l'animal ──
  World codeDue(String role) => pro(role)
    ..bookings = <Map<String, dynamic>>[_bCodeNow(provider: role == 'walker' ? 'paul' : 'ines', role: role)..remove('handoverCode')];
  _win('F09a_saisir_le_code_gardien', () => codeDue('sitter'), (t) => _tap(t, find.text('Saisir le code')));
  _win('F09b_saisir_le_code_promeneur', () => codeDue('walker'), (t) => _tap(t, find.text('Saisir le code')));
  _win('F09c_code_incorrect', () => codeDue('walker')
    ..extra = (r) => r.method == 'POST' && r.url.path.contains('/bookings/')
        ? <String, dynamic>{'__status': 400, 'code': 'HANDOVER_CODE_INVALID', 'error': 'Invalid code', 'attemptsLeft': 2, 'remaining': 2}
        : null, (t) => _tap(t, find.text('Saisir le code')), then: (t) async {
    await t.enterText(find.byType(TextField).last, '1234');
    await _settle(t, frames: 2);
    await _tap(t, _key('st0912_handover_submit'));
    FocusManager.instance.primaryFocus?.unfocus();
    await _settle(t);
  });
  _win('F09d_j_ai_rendu_l_animal', () => pro('walker')
    ..bookings = <Map<String, dynamic>>[_bLive(provider: 'paul', role: 'walker', startedMin: 45)], (t) => _tap(t, find.text("J'ai rendu Rex")));

  // ── F10 : candidats ──
  // Contrat 663 du serveur : « Proposer un autre prix » permis sur chaque carte.
  Map<String, dynamic> view(double total, [Map<String, dynamic> more = const <String, dynamic>{}]) => <String, dynamic>{
        'enabled': true, 'canOffer': true, 'count': 0, 'max': 2, 'status': null, 'amount': null, 'currency': 'EUR',
        'currentTotal': total, 'minAmount': (total * 0.4).ceilToDouble(), 'maxAmount': total * 3, 'canRaise': true,
        'negotiated': false, 'v663': true, 'phase': 'candidate', 'payment': 'none', 'bookingId': null, 'blocked': null,
        'negotiableUntil': _iso(_at(9, 8)), 'whoActs': 'owner', 'rate': 0.2, 'currentBase': total / 1.2,
        'currentFee': total - total / 1.2, ...more,
      };
  List<Map<String, dynamic>> offerable() => <Map<String, dynamic>>[
        for (final Map<String, dynamic> c in _threeCands())
          <String, dynamic>{
            ...c,
            'priceOffer2211View': view(((c['pricing'] as Map<String, dynamic>)['totalPrice'] as num).toDouble()),
            'payLater2211View': <String, dynamic>{'canReserve': true, 'holdHours': 24},
          },
      ];
  // La demande sans son point sur la carte : la petite carte Google du haut de
  // la feuille ne se dessine pas en test (elle manque donc sur ces images).
  Map<String, dynamic> noMap() {
    final Map<String, dynamic> r = _myRequest();
    return <String, dynamic>{...r, 'location': <String, dynamic>{'city': 'Paris'}, 'serviceLocation': null};
  }

  World cw([List<Map<String, dynamic>>? apps]) => _ownerWorld()
    ..posts = <Map<String, dynamic>>[noMap()]
    ..applications = apps ?? offerable()
    ..extra = (r) => r.url.path.contains('/posts/by-id/') ? <String, dynamic>{'post': noMap()} : null;
  Future<void> cands(WidgetTester t) => _tap(t, find.text('Voir les candidats'), frames: 12);
  Future<void> cand1(WidgetTester t) => _tap(t, find.text('Voir la candidature'), frames: 12);
  _win('F10a_tes_candidats', cw, cands);
  _win('F10b_candidat_deplie', cw, cands, then: (t) => _tap(t, _key0('cand661_more_c-lea')));
  _win('F10c_un_seul_candidat', () => cw(<Map<String, dynamic>>[offerable().first]), cand1);
  _win('F10d_proposer_un_autre_prix', cw, cands, then: (t) async {
    await _tap(t, _key0('prix663_offer_c-lea'));
    await t.enterText(_key0('cand644_offer_input_c-lea'), '110');
    await _settle(t, frames: 3);
  });
  _win('F10e_proposition_envoyee', () => cw(<Map<String, dynamic>>[
        <String, dynamic>{
          ...offerable().first,
          'priceOffer2211View': view(144, <String, dynamic>{
            'canOffer': false, 'count': 1, 'status': 'pending', 'amount': 132, 'blocked': 'pending', 'whoActs': 'provider',
            'offerBase': 110, 'offerFee': 22, 'expiresAt': _iso(_nowQ().add(const Duration(hours: 30))),
          }),
        },
        offerable()[1],
      ]), cands);
  _win('F10f_poser_une_question', cw, cands, then: (t) => _tap(t, _key0('cand661_write_c-lea')));
  _win('F10g_refuser_un_candidat', () => cw(<Map<String, dynamic>>[offerable().first]), cand1,
      then: (t) => _tap(t, _key0('cand2610_reject_c-ines')));
  // 667 — récapitulatif : sans moyen du téléphone (carte seule), iPhone (Apple
  // Pay, maquette 08) et Android (Google Pay, maquette 09).
  _win('F10h_recapitulatif_de_paiement', cw, cands,
      before: () => GooglePayTab665.walletForTests667 = '',
      then: (t) => _tap(t, _key0('cand661_choose_c-lea')));
  _win('F10h2_recapitulatif_iphone', cw, cands,
      before: () => GooglePayTab665.walletForTests667 = 'apple',
      then: (t) => _tap(t, _key0('cand661_choose_c-lea')));
  _win('F10h3_recapitulatif_android', cw, cands,
      before: () => GooglePayTab665.walletForTests667 = 'google',
      then: (t) => _tap(t, _key0('cand661_choose_c-lea')));
  _win('F10i_le_montant_a_change', owner, (t) async {
    unawaited(showTotalChangedSheet0812(_ctx(t),
        change: const IntentTotalChange0812(previous: 144, next: 150, currency: 'EUR'), accent: AppColors.primaryColor));
    await _settle(t);
  });
  // 667 (maquette 10) — après le paiement : « Réservation confirmée ».
  _win('F10k_reservation_confirmee', owner, (t) async {
    final DateTime start = DateTime.now().add(const Duration(days: 1)).copyWith(hour: 10, minute: 0);
    unawaited(showPaidSheet667(_ctx(t),
        booking: BookingModel.fromJson(_booking('b-paid', status: 'paid', pay: 'paid', start: start, total: 48, net: 40)),
        message: 'pay661_done_body'.tr.replaceAll('{name}', 'Paul')));
    await _settle(t, frames: 8);
  }, grow: false);
  _win('F10j_choisir_mes_dates', owner, (t) async {
    final Map<String, dynamic> j = _myRequest()
      ..remove('startDate')
      ..remove('endDate')
      ..remove('startDay')
      ..remove('endDay')
      ..['dateMode'] = 'tbd';
    unawaited(PostDatesSheet2610.show(_ctx(t), PostModel.fromJson(j)));
    await _settle(t);
  });

  // ── F11 : ta candidature, ton prix ──
  Future<void> applySheet(WidgetTester t) async {
    await _tap(t, find.text('Voir et postuler'));
    await _fullPage(t);
    await _tap(t, find.text('Postuler'));
  }
  for (final String role in <String>['sitter', 'walker']) {
    final String n = role == 'sitter' ? 'gardien' : 'promeneur';
    _win('F11a_ta_candidature_$n', () => pro(role), applySheet);
    _win('F11b_ton_prix_$n', () => pro(role), applySheet, then: (t) => _tap(t, _key('price665_open')));
  }

  // ── F12 : après l'envoi ──
  _win('F12a_candidature_envoyee_ajoute_ton_tarif', () => pro('sitter'), (t) async {
    unawaited(RateSheet646.showSent(context: _ctx(t), role: 'sitter'));
    await _settle(t);
  });
  _win('F12b_il_manque_ton_tarif', () => pro('sitter'), (t) async {
    unawaited(RateSheet646.showNeed('day', context: _ctx(t), role: 'sitter'));
    await _settle(t);
  });
  _win('F12c_pas_une_simple_balade', () => pro('walker'), (t) async {
    unawaited(RateSheet646.showNeed('not_for_walker', context: _ctx(t), role: 'walker'));
    await _settle(t);
  });
  _win('F12d_ajoute_ta_photo', () => pro('sitter')..noPhoto = true, (t) async {
    PhotoNudge644.serverHasPhoto = () async => false;
    unawaited(PhotoNudge644.maybeShow('post-photo', context: _ctx(t)));
    await _settle(t);
  });

  // ── F13 : demande d'ami, invitation Famille ──
  _win('F13a_demande_d_ami', () => pro('sitter')..extra = (r) => _friendAnswers(r), (t) => _tap(t, find.text('Voir le profil')));
  _win('F13b_invitation_famille', () => pro('sitter')..extra = (r) => _friendAnswers(r, family: true), (t) => _tap(t, find.text('Voir le profil')));

  // ── F14 : ton lien ──
  _win('F14_ton_lien_personnel', () => pro('sitter'), (t) => _tap(t, _key('neo607_home_more')));

  // ── F16 : écrire au propriétaire ──
  _win('F16_ecrire_au_proprietaire', () => pro('sitter')
    ..extra = (r) => r.method == 'POST' && r.url.path.contains('/conversations/')
        ? <String, dynamic>{'__status': 402, 'code': 'CHAT_ACCESS_REQUIRED', 'missingStep0812': 'apply', 'error': 'Chat access required'}
        : null, (t) async {
    await _tap(t, find.text('Voir et postuler'));
    await _fullPage(t);
    await _tap(t, find.text('Écrire à Camille'));
    // 667 (BOB, point 2) — refus « postule d'abord » : le bouton est proposé.
    expect(find.text('Voir les demandes de Camille'), findsOneWidget);
  });

  // ── F17 : supprimer une annonce ──
  _win('F17_supprimer_une_annonce', () => owner()..posts = online(), (t) => _tap(t, find.text('Supprimer')));

  // ── F18 : bloquer, signaler ──
  /// Page à la hauteur d'un téléphone, défilée jusqu'à [f].
  Future<void> phoneAt(WidgetTester t, Finder f) async {
    _window(t, 852);
    await _settle(t, frames: 3);
    for (int i = 0; i < 16; i++) {
      final ScrollPosition p = t.state<ScrollableState>(_page.first).position;
      double step = 300;
      if (f.evaluate().isNotEmpty) {
        final double y = t.getRect(f.first).top;
        if (y > 120 && y < 420) break;
        step = y - 300;
      }
      p.jumpTo((p.pixels + step).clamp(0, p.maxScrollExtent).toDouble());
      await _settle(t, frames: 2);
    }
  }

  _win('F18a_menu_d_un_gardien', owner, (t) async {
    await _fullPage(t);
    await _tap(t, find.text('Gardiens'));
    await phoneAt(t, find.byIcon(Icons.more_vert));
    await t.tap(find.byIcon(Icons.more_vert).first);
    await _settle(t);
  }, tallHome: false);
  _win('F18b_bloquer_un_gardien', owner, (t) async {
    await _tap(t, find.text('Gardiens'));
    await _fullPage(t);
    await _tap(t, find.byIcon(Icons.more_vert));
    await _tap(t, find.textContaining('Bloquer'));
  });
  Future<void> postMenu(WidgetTester t) async {
    await _tap(t, find.text('Voir et postuler'));
    await _fullPage(t);
    await _tap(t, find.byIcon(Icons.more_vert));
  }
  _win('F18c_menu_de_la_demande', () => pro('sitter'), (t) async {
    await _fullPage(t);
    await _tap(t, find.text('Voir et postuler'));
    await phoneAt(t, find.byIcon(Icons.more_vert));
    await t.tap(find.byIcon(Icons.more_vert).first);
    await _settle(t);
  }, tallHome: false);
  _win('F18d_bloquer_un_proprietaire', () => pro('sitter'), (t) async {
    await postMenu(t);
    await _tap(t, find.textContaining('Bloquer'));
  });
  _win('F18e_signaler', () => pro('sitter'), (t) async {
    await postMenu(t);
    await _tap(t, find.textContaining('Signaler'));
  });

  // ── F19 : fermer le bandeau, refuser une demande ──
  World released() => pro('sitter')
    ..bookings = <Map<String, dynamic>>[
      <String, dynamic>{
        ..._booking('b-done', status: 'paid', pay: 'paid', start: _nowQ().subtract(const Duration(hours: 3)), provider: 'ines',
            providerRole: 'sitter', service: 'pet_sitting', confirmation: 'confirmed', total: 48, net: 40),
        'updatedAt': _iso(DateTime.now().subtract(const Duration(minutes: 20))),
      },
    ];
  _win('F19a_fermer_le_bandeau', released, (t) => _tap(t, find.byIcon(Icons.close_rounded)));
  _win('F19b_refuser_une_demande', () => pro('sitter'), (t) async {
    unawaited(confirmBannerRefuse3110(_ctx(t)));
    await _settle(t);
  });

  // ── F20 : supprimer ma vidéo ──
  _win('F20_supprimer_ma_video', () => pro('sitter')
    ..video = <String, dynamic>{
      'url': 'https://res.cloudinary.com/demo/video/upload/v1/presentation.mp4', 'thumbUrl': ph('ines'), 'durationSec': 24,
      'status': 'visible', 'uploadedAt': _iso(_at(-3, 10)),
    }, (t) => _tap(t, _key('video655_delete')));

  // ── F21 : mise à jour ──
  // L'app ne pose la question qu'UNE fois par lancement : chaque image se fait
  // seule (ACCUEIL667_SEUL=F21a puis =F21b). Dans la série complète, la question
  // est déjà passée : le cas est marqué « sauté ».
  for (final bool forced in <bool>[false, true]) {
    final String name = 'F21${forced ? 'b_mise_a_jour_obligatoire' : 'a_mise_a_jour'}';
    _case('4_fenetres/$name', (WidgetTester tester) async {
      final Map<String, dynamic> v = <String, dynamic>{'latest': 999, 'minimum': forced ? 999 : 0, 'url': '', 'message': ''};
      final World w = owner()
        ..extra = (r) => r.url.path.endsWith('/app-version') ? <String, dynamic>{'ios': v, 'android': v} : null;
      await _boot(tester, w);
      await _openHome(tester, w);
      await _settle(tester, frames: 6);
      if (find.text('update_btn_store'.tr).evaluate().isEmpty) {
        markTestSkipped('$name : à lancer seule (une question par lancement de l\'app)');
        return;
      }
      await _shot(tester, '4_fenetres/$name');
    });
  }

  // ── F22 : notifications, 3 rôles ──
  for (final String role in <String>['owner', 'sitter', 'walker']) {
    final String n = <String, String>{'owner': 'proprietaire', 'sitter': 'gardien', 'walker': 'promeneur'}[role]!;
    _win('F22_notifications_$n', () => role == 'owner' ? owner() : pro(role), (t) async {
      unawaited(_PushNotAsked().askAfterEntryIfUndecided(role: role));
      await _settle(t, frames: 12);
    });
  }

  // ── F25 : bannière app ouverte (textes du serveur, notifications.json) ──
  void banner(String name, World Function() make, String title, String body, String role) =>
      _win('F25_banniere_$name', make, (t) async {
        PawBanner664.show(title: title, body: body, accent: ForegroundAlert664.accentFor(role), onTap: () {});
        await _settle(t, frames: 2);
      }, tallHome: false);
  banner('proprietaire', withCands, 'Nouvelle candidature', 'Un prestataire t\'a envoyé une demande.', 'owner');
  banner('gardien', () => pro('sitter'), 'Nouvelle annonce près de chez toi',
      'Camille cherche une garde · Paris. Postule maintenant.', 'sitter');
  banner('promeneur', () => pro('walker'), 'Paiement confirmé',
      'Le propriétaire a payé la réservation. Le chat est ouvert pour convenir des détails.', 'walker');

  // ── F26 : compte suspendu ──
  // Dans l'app, la session est fermée d'abord : la fenêtre s'affiche sur l'écran
  // de connexion (ici au-dessus de l'accueil). Même appel que
  // `AuthController._onAccountBlocked664`.
  _win('F26_compte_suspendu', owner, (t) async {
    unawaited(showAppConfirmDialog(_ctx(t),
        title: 'blocked664_title'.tr, message: 'blocked664_body'.tr, confirmLabel: 'common_ok'.tr, icon: Icons.lock_outline_rounded));
    await _settle(t);
  });

  // ── F27 : attente « Chargement des détails de l'animal » ──
  _case('4_fenetres/F27_chargement_fiche_animal', (WidgetTester tester) async {
    await _boot(tester, pro('sitter'));
    await _openHome(tester, pro('sitter'));
    Get.delete<PetRepository>(force: true);
    Get.put<PetRepository>(_SlowPets(Get.find<ApiClient>()), permanent: true);
    await _fullPage(tester);
    await _tap(tester, find.text('Voir et postuler'));
    await _fullPage(tester);
    await _tap(tester, find.text('Voir les animaux'), frames: 3);
    _window(tester, 852);
    await _settle(tester, frames: 3);
    await _shot(tester, '4_fenetres/F27_chargement_fiche_animal');
  });

  // ── Toasts : vert, rouge, orange, bleu ──
  void toast(String name, World Function() make, void Function() show) => _win('T_toast_$name', make, (t) async {
        CustomSnackbar.debugResetBannerDedupe();
        show();
        await _settle(t, frames: 2);
      }, tallHome: false);
  toast('vert_demande_publiee', () => owner()..posts = online(), () => CustomSnackbar.showSuccess(
      title: 'dem661_done_title'.tr, message: 'need652_done_few'.tr.replaceAll('{n}', '12')));
  toast('rouge_trop_loin', () => pro('sitter'), () => CustomSnackbar.showError(
      title: 'pm663_too_far_title'.tr,
      message: 'pm663_too_far_body'.tr.replaceAll('{km}', '312').replaceAll('{max}', '250')));
  toast('orange_probleme_signale', owner, () => CustomSnackbar.showWarning(
      title: 'service_disputed_snack_title'.tr, message: 'service_disputed_snack_msg'.tr));
  toast('bleu_suivi_en_direct', () => owner()..bookings = <Map<String, dynamic>>[_bLive()], () => CustomSnackbar.showInfo(
      title: 'booking589_follow_title'.tr, message: 'booking589_follow_not_live'.tr));
}

/// Fiche de l'animal qui n'arrive jamais : la fenêtre d'attente reste ouverte.
class _SlowPets extends PetRepository {
  _SlowPets(super.api);
  @override
  Future<PetModel> getPetById(String petId) => Completer<PetModel>().future;
}

Finder _key0(String k) => find.byKey(Key(k));

void main() {
  setUpAll(() async {
    await initializeDateFormatting();
    await raffine661LoadFonts();
    HttpOverrides.global = _Overrides();
    CachedNetworkImageProvider.defaultCacheManager = _PhotoCache();
  });
  tearDown(_teardown);

  group('propriétaire', _owner);
  group('gardien', () => _provider('sitter'));
  group('promeneur', () => _provider('walker'));
  group('fenêtres', _windows);
}
