// 667 — BANC des tests et des planches « rencontre gratuite, chat,
// réservations ». Même banc que `chat_resa667_captures_test.dart` (vrais
// écrans, réponses du serveur fictives), partagé par plusieurs fichiers.
//
//   MEET667=<dossier> flutter test test/meet667_captures_test.dart
//   MEET667_SEUL=<texte> : seulement les images dont le nom le contient.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:cached_network_image/cached_network_image.dart';
// ignore: depend_on_referenced_packages
import 'package:file/local.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
// ignore: depend_on_referenced_packages
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';

import 'gris667_rendu.dart';
import 'lotd_harness.dart';
import 'raffine661_harness.dart';

// ═══════════════════════════════ 1. LE BANC ═══════════════════════════════

String get bDir => Platform.environment['MEET667'] ?? '';
String get bOnly => Platform.environment['MEET667_SEUL'] ?? '';
bool get bWriting => bDir.isNotEmpty;

String get bPhotosDir => '${Platform.environment['HOME']}/hopetsit-social/preuves/pam_captures_0612/media';

const double kTop = 59; // zone de l'heure (iPhone 15)
const double kBottom = 34; // barre d'accueil iOS

/// Adresse d'une photo du banc ('' hors captures → initiales).
String ph(String name) => bWriting ? 'https://photos.test.invalid/$name.jpg' : '';
String bPhotoPath(String url) => '$bPhotosDir/${Uri.parse(url).pathSegments.last}';

class BPhotoCache extends Fake implements ImageCacheManager {
  Stream<FileResponse> _serve(String url) async* {
    final String p = bPhotoPath(url);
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

class BOverrides extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) => BClient();
}

class BClient implements HttpClient {
  @override
  Future<HttpClientRequest> getUrl(Uri url) async => BRequest('GET', url);
  @override
  Future<HttpClientRequest> openUrl(String method, Uri url) async => BRequest(method, url);
  @override
  void close({bool force = false}) {}
  @override
  dynamic noSuchMethod(Invocation i) => null;
}

class BHeaders implements HttpHeaders {
  @override
  void forEach(void Function(String name, List<String> values) action) =>
      action('content-type', <String>['application/json; charset=utf-8']);
  @override
  dynamic noSuchMethod(Invocation i) => null;
}

class BRequest implements HttpClientRequest {
  BRequest(this.method, this.uri);
  @override
  final String method;
  @override
  final Uri uri;
  @override
  final HttpHeaders headers = BHeaders();
  @override
  Future<dynamic> addStream(Stream<List<int>> stream) => stream.drain<void>();
  @override
  Future<HttpClientResponse> close() async {
    if (uri.host == 'photos.test.invalid') {
      final File f = File(bPhotoPath(uri.toString()));
      return BResponse(f.existsSync() ? f.readAsBytesSync() : Uint8List(0));
    }
    final Map<String, dynamic> body = lotdResponder?.call(http.Request(method, uri)) ?? <String, dynamic>{};
    return BResponse(Uint8List.fromList(utf8.encode(jsonEncode(body))));
  }

  @override
  dynamic noSuchMethod(Invocation i) => null;
}

class BResponse extends Stream<List<int>> implements HttpClientResponse {
  BResponse(this.bytes);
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
  final HttpHeaders headers = BHeaders();
  @override
  HttpClientResponseCompressionState get compressionState => HttpClientResponseCompressionState.notCompressed;
  @override
  StreamSubscription<List<int>> listen(void Function(List<int> event)? onData,
          {Function? onError, void Function()? onDone, bool? cancelOnError}) =>
      Stream<List<int>>.value(bytes).listen(onData, onError: onError, onDone: onDone, cancelOnError: cancelOnError);
  @override
  dynamic noSuchMethod(Invocation i) => null;
}

/// Une variante d'affichage : langue, largeur, sombre, taille du texte.
class Fmt {
  const Fmt(this.name, {this.lang = 'fr', this.w = 393, this.h = 852, this.dark = false, this.text = 1});
  final String name;
  final String lang;
  final double w;
  final double h;
  final bool dark;
  final double text;

  Locale get locale => switch (lang) {
        'fr' => const Locale('fr', 'FR'),
        'en' => const Locale('en', 'US'),
        'de' => const Locale('de', 'DE'),
        'pl' => const Locale('pl', 'PL'),
        _ => Locale(lang),
      };
}

const Fmt kClair = Fmt('clair');
const Fmt kSombre = Fmt('sombre', dark: true);
const Fmt kDe320 = Fmt('de_320', lang: 'de', w: 320, h: 640);
const Fmt kEn = Fmt('en', lang: 'en');
const Fmt kEnSombre = Fmt('en_sombre', lang: 'en', dark: true);
const Fmt kFr320 = Fmt('320', w: 320, h: 640);
const Fmt kFr320Sombre = Fmt('320_sombre', w: 320, h: 640, dark: true);
const Fmt kPl320Texte = Fmt('pl_320_texte130', lang: 'pl', w: 320, h: 640, text: 1.3);

final GlobalKey bShotKey = GlobalKey();

Widget bApp(Widget home, Fmt f) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = f.locale;
  Get.fallbackLocale = const Locale('en', 'US');
  return RepaintBoundary(
    key: bShotKey,
    child: ScreenUtilInit(
      designSize: const Size(393, 852),
      builder: (_, __) => GetMaterialApp(
        debugShowCheckedModeBanner: false,
        translations: AppTranslations(),
        locale: f.locale,
        fallbackLocale: const Locale('en', 'US'),
        supportedLocales: LocalizationService.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        theme: AppTheme662.light(),
        darkTheme: AppTheme662.dark(),
        themeMode: f.dark ? ThemeMode.dark : ThemeMode.light,
        builder: (BuildContext c, Widget? child) => MediaQuery(
          data: MediaQuery.of(c).copyWith(
            textScaler: f.text == 1 ? TextScaler.noScaling : TextScaler.linear(f.text),
            platformBrightness: f.dark ? Brightness.dark : Brightness.light,
          ),
          child: child!,
        ),
        home: home,
      ),
    ),
  );
}

void bWindow(WidgetTester t, Fmt f) {
  t.view.devicePixelRatio = 1;
  t.view.physicalSize = Size(f.w, f.h);
  const FakeViewPadding pad = FakeViewPadding(top: kTop, bottom: kBottom);
  t.view.padding = pad;
  t.view.viewPadding = pad;
  addTearDown(t.view.reset);
}

Future<void> bSettle(WidgetTester t, {int frames = 8}) async {
  for (int i = 0; i < frames; i++) {
    if (bWriting) await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 30)));
    await t.pump(const Duration(milliseconds: 250));
  }
}

void bRepaintAll(RenderObject o) {
  o.markNeedsPaint();
  o.visitChildren(bRepaintAll);
}

/// Contrôles de chaque image (même sans écriture) puis `<dossier>/<nom>.png`.
Future<void> bShot(WidgetTester t, String name, {Fmt f = kClair, bool checkGrey = true}) async {
  // Le lecteur des vocaux ouvre un canal par lecteur (nom tiré au hasard) :
  // seul ce « plugin absent » du banc est toléré, toute autre erreur échoue.
  final Object? ex = t.takeException();
  expect(ex is MissingPluginException ? null : ex, isNull, reason: name);
  final List<String> raw = <String>[
    for (final RichText w in t.widgetList<RichText>(find.byType(RichText)))
      if (RegExp(r'\b(cs|chat|chat667|meet667|chg667|why667|act667|news667|report667|list667|ctx667|cur667|bh0812|resa664|rdv661|agr569|c0812|chatdel569|v565|signup|prix663|price665|cand655|cand644)_[a-z0-9_]+\b')
          .hasMatch(w.text.toPlainText()))
        w.text.toPlainText(),
  ];
  expect(raw, isEmpty, reason: '$name : clé de traduction affichée');
  if (checkGrey) {
    final Color base = f.dark ? const Color(0xFF210702) : const Color(0xFFFDF6EE);
    final List<AplatTerne667> grey = aplatsTernes667(t, base: base, minSide: 16);
    bGreyReport[name] = grey.map((g) => g.toString()).toList();
    // 667 — garde-fou : zéro aplat terne MESURÉ à l'écran sur les pages Chat
    // et Réservations (règle de Daniel du 11/12).
    expect(grey, isEmpty, reason: '$name : aplat terne ${grey.join(' | ')}');
  }
  if (!bWriting) return;
  if (bOnly.isNotEmpty && !name.contains(bOnly)) return;
  await bSettle(t, frames: 3);
  final RenderRepaintBoundary b = bShotKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  debugDisableShadows = false;
  bRepaintAll(b);
  await t.pump();
  try {
    await t.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 3);
      final ByteData? data = await img.toByteData(format: ui.ImageByteFormat.png);
      final File out = File('$bDir/$name.png');
      out.parent.createSync(recursive: true);
      out.writeAsBytesSync(data!.buffer.asUint8List());
      img.dispose();
    });
  } finally {
    debugDisableShadows = true;
    bRepaintAll(b);
    await t.pump();
  }
}

/// Aplats ternes relevés par page (écrits dans `gris.txt` à la fin).
final Map<String, List<String>> bGreyReport = <String, List<String>>{};


// ═══════════════════════════════ 2. LES DONNÉES ═══════════════════════════════

Map<String, dynamic> get bEmpty => <String, dynamic>{
      'bookings': <dynamic>[], 'blocks': <dynamic>[], 'blockedUsers': <dynamic>[], 'notifications': <dynamic>[],
      'conversations': <dynamic>[], 'applications': <dynamic>[], 'pets': <dynamic>[], 'posts': <dynamic>[],
      'friends': <dynamic>[], 'requests': <dynamic>[], 'items': <dynamic>[], 'pois': <dynamic>[], 'count': 0,
    };

const String kConvId = '64b7f0a1c2d3e4f5a6b7c801';
const String kAppId = '64b7f0a1c2d3e4f5a6b7c802';
const String kPostId = '64b7f0a1c2d3e4f5a6b7c803';
const String kBookId = '64b7f0a1c2d3e4f5a6b7c804';
const String kMeetId = '64b7f0a1c2d3e4f5a6b7c805';
const String kPeerId = '64b7f0a1c2d3e4f5a6b7c806';

String bIso(DateTime d) => d.toUtc().toIso8601String();

/// Une rencontre telle que le serveur la renvoie (`preMeet667.view`).
Map<String, dynamic> bMeet({
  String status = 'PENDING',
  String side = 'owner',
  String proposedBy = 'owner',
  String? turn,
  required DateTime startAt,
  String tz = 'Europe/Paris',
  int durationMin = 30,
  String place = 'Place de Clichy, Paris',
  double? lat = 48.8838,
  double? lng = 2.3270,
  String note = '',
  bool after = false,
  String outcome = '',
  List<Map<String, dynamic>>? history,
  Map<String, bool>? can,
  String otherName = '',
  String petName = '',
  String id = kMeetId,
}) {
  final bool open = status == 'PENDING' || status == 'RESCHEDULE_PROPOSED';
  final String t = turn ?? (open ? (proposedBy == 'owner' ? 'provider' : 'owner') : '');
  final bool accepted = status == 'ACCEPTED';
  return <String, dynamic>{
    'id': id, 'conversationId': kConvId, 'postId': kPostId, 'status': status, 'side': side, 'proposedBy': proposedBy,
    'turn': t, 'providerRole': 'sitter', 'startAt': bIso(startAt),
    'endAt': bIso(startAt.add(Duration(minutes: durationMin))), 'durationMin': durationMin, 'tz': tz,
    'placeLabel': place, 'lat': lat, 'lng': lng, 'note': note,
    'history': history ?? <Map<String, dynamic>>[
      <String, dynamic>{'startAt': bIso(startAt), 'placeLabel': place, 'by': proposedBy},
    ],
    'outcome': outcome, 'after': after,
    'can': can ?? <String, bool>{
      'accept': open && t == side, 'decline': open && t == side,
      'reschedule': open || (accepted && !after),
      'cancel': (open || accepted) && !after, 'outcome': after && outcome.isEmpty,
    },
    if (otherName.isNotEmpty) 'otherName': otherName,
    if (petName.isNotEmpty) 'petName': petName,
  };
}

/// Contexte du fil (`chatContext0812.describe`).
Map<String, dynamic> bContext({
  String state = 'application_waiting_owner',
  bool owner = true,
  String currency = 'EUR',
  double amount = 134.4,
  String service = 'pet_sitting',
  required String startDay,
  String? endDay,
  Map<String, dynamic>? offer,
  bool booking = false,
  bool application = true,
}) =>
    <String, dynamic>{
      if (application) 'applicationId': kAppId,
      if (application) 'postId': kPostId,
      if (booking) 'bookingId': kBookId,
      'providerRole': service == 'dog_walking' ? 'walker' : 'sitter',
      'serviceType': service,
      'slot': <String, dynamic>{'startDay': startDay, 'endDay': endDay ?? startDay, 'timeFrom': '', 'timeTo': '', 'tbd': false},
      'price': <String, dynamic>{'amount': amount, 'currency': currency, 'feesIncluded': owner},
      'offer': offer,
      'state': state,
      'awaiting': switch (state) {
        'offer_waiting_provider' || 'booking_waiting_provider' => 'provider',
        'application_waiting_owner' || 'booking_waiting_payment' => 'owner',
        _ => null,
      },
      'nextAction': switch (state) {
        'application_waiting_owner' => owner ? 'choose' : null,
        'offer_waiting_provider' => owner ? null : 'answer_offer',
        'booking_waiting_payment' => owner ? 'pay' : 'view_booking',
        'booking_paid' || 'booking_done' => 'view_booking',
        _ => null,
      },
      'viewerSide': owner ? 'owner' : 'provider',
      'petNames': <String>['Rex'],
      'petPhoto': ph('rex1'),
      'others': 0,
    };

/// Une candidature reçue par le propriétaire, prix du serveur compris.
Map<String, dynamic> bApplication({
  String id = kAppId,
  String name = 'Léa Bernard',
  String status = 'pending',
  String currency = 'EUR',
  double base = 112,
  double fee = 22.4,
  double rate = 28,
  int quantity = 4,
  String role = 'sitter',
  String service = 'pet_sitting',
  required String startDay,
  required String endDay,
  Map<String, dynamic>? offerView,
}) =>
    <String, dynamic>{
      'id': id, 'postId': kPostId, 'status': status, 'petName': 'Rex', 'serviceType': service, 'dayOnly': true,
      'serviceDay': startDay, 'endDay': endDay,
      'startDate': '${startDay}T00:00:00.000Z', 'endDate': '${endDay}T00:00:00.000Z', 'createdAt': bIso(DateTime.now()),
      role: <String, dynamic>{'id': kPeerId, 'name': name, 'avatar': <String, dynamic>{'url': ph('lea')}, 'currency': currency},
      'pricing': <String, dynamic>{
        'basePrice': base, 'commission': fee, 'platformFee': fee, 'totalPrice': base + fee, 'netPayout': base,
        'appliedRate': rate, 'quantity': quantity, 'unit': 'day', 'commissionRate': 0.2, 'currency': currency,
      },
      'priceOffer2211View': offerView ?? <String, dynamic>{
        'canOffer': true, 'status': '', 'currency': currency, 'currentTotal': base + fee, 'minAmount': (base + fee) / 5,
        'maxAmount': (base + fee) * 1.5, 'canRaise': true, 'v663': true, 'phase': 'candidate', 'rate': 0.2,
        'currentBase': base, 'currentFee': fee,
      },
    };

// ═══════════════════════════════ 3. MISE EN PLACE ═══════════════════════════════

Future<void> bSetUpAll() async {
  for (final String l in <String>['fr', 'fr_FR', 'en', 'en_US', 'es', 'de', 'de_DE', 'it', 'pt', 'ko', 'ja', 'pl', 'pl_PL']) {
    await initializeDateFormatting(l);
  }
  await raffine661LoadFonts();
  HttpOverrides.global = BOverrides();
  CachedNetworkImageProvider.defaultCacheManager = BPhotoCache();
  for (final String ch in <String>[
    'com.llfbandit.record/messages',
    'xyz.luan/audioplayers.global',
    'xyz.luan/audioplayers',
    'xyz.luan/audioplayers.global/events',
  ]) {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(MethodChannel(ch), (MethodCall c) async => null);
  }
}

Future<void> bSetUp(String role) async {
  PreMeetStore667.resetForTest();
  await lotdSetUp(role: role);
  final GetStorage s = Get.find<GetStorage>();
  await s.write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test', '_id': 'u-test',
    'name': role == 'owner' ? 'Camille Durand' : (role == 'sitter' ? 'Léa Bernard' : 'Paul Martin'),
    'email': 'camille@example.test', 'role': role, 'city': 'Paris', 'postalCode': '75011',
    'avatar': ph(role == 'owner' ? 'camille' : (role == 'sitter' ? 'lea' : 'paul')),
  });
}

Future<void> bTearDown() async {
  AppColors.activeRoleOverride = null;
  ProviderApps661.resetForTest();
  ownerReach655.clear();
  ownerReachSummary655.value = null;
  ownerReachLoaded655.value = false;
  lotdResponder = null;
  PreMeetStore667.resetForTest();
  await Get.deleteAll(force: true);
  Get.reset();
}

Future<void> bPump(WidgetTester t, Widget home, Fmt f, {int frames = 10}) async {
  bWindow(t, f);
  await t.pumpWidget(bApp(home, f));
  await bSettle(t, frames: frames);
}

/// Page EMPILÉE, comme dans l'app.
Future<void> bPumpPushed(WidgetTester t, Widget page, Fmt f, {int frames = 10}) async {
  bWindow(t, f);
  await t.pumpWidget(bApp(const Scaffold(body: SizedBox.shrink()), f));
  await t.pump();
  unawaited(Get.to<void>(() => page, transition: Transition.noTransition));
  await bSettle(t, frames: frames);
}
