// 667 (PAM, 15/12/2026 — ordre de Daniel : « avec ce nouveau style de l'app,
// fais dans le même design la page Chat et Réservation ») — IMAGES EN GRAND
// des pages Chat et Réservations, AVANT puis APRÈS, pour BOB et Daniel.
//
//   TZ=America/Los_Angeles CHATRESA667=<dossier> flutter test test/chat_resa667_captures_test.dart
//
// Sans CHATRESA667 : chaque page se construit (3 rôles, clair, sombre,
// allemand à 320 px, polonais à 320 px avec texte ×1,3) et on vérifie
// qu'aucune erreur ni débordement ne sort, qu'aucune clé de traduction brute
// ne s'affiche et qu'AUCUN aplat terne n'est mesuré à l'écran (gris667_rendu).
//   · CHATRESA667_SEUL=<texte> : ne garde que les images dont le nom le contient.
//
// RIEN n'est dessiné ici : vrais écrans (liste des conversations, discussion,
// Réservations, fiche d'une réservation). Seules les réponses du serveur sont
// fictives : Camille Durand (propriétaire), Léa Bernard (gardienne), Paul
// Martin (promeneur), Rex. Photos libres de droits du banc 0612.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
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

import 'package:hopetsit/localization/v565/equipe676_i18n.dart';
import 'package:hopetsit/views/team_chat676/team_chat_screen676.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_theme662.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/chat_shared/chat_delete_sheet.dart';
import 'package:hopetsit/views/chat_shared/chat_peer_sheet.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_widgets.dart' show PawFollowPill;
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/cand_profile_bar655.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';

import 'gris667_rendu.dart';
import 'lotd_harness.dart';
import 'raffine661_harness.dart';

// ═══════════════════════════════ 1. LE BANC ═══════════════════════════════

String get _dir => Platform.environment['CHATRESA667'] ?? '';
String get _only => Platform.environment['CHATRESA667_SEUL'] ?? '';
bool get _writing => _dir.isNotEmpty;

String get _photosDir => '${Platform.environment['HOME']}/hopetsit-social/preuves/pam_captures_0612/media';

const double kTop = 59; // zone de l'heure (iPhone 15)
const double kBottom = 34; // barre d'accueil iOS

/// Adresse d'une photo du banc ('' hors captures → initiales).
String ph(String name) => _writing ? 'https://photos.test.invalid/$name.jpg' : '';
String _photoPath(String url) => '$_photosDir/${Uri.parse(url).pathSegments.last}';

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
  dynamic noSuchMethod(Invocation i) => null;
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
        'ko' => const Locale('ko', 'KR'),
        'pl' => const Locale('pl', 'PL'),
        _ => Locale(lang),
      };
}

const Fmt kClair = Fmt('clair');
const Fmt kSombre = Fmt('sombre', dark: true);
const Fmt kDe320 = Fmt('de_320', lang: 'de', w: 320, h: 640);
const Fmt kKo320 = Fmt('ko_320', lang: 'ko', w: 320, h: 640);
const Fmt kPl320Texte = Fmt('pl_320_texte130', lang: 'pl', w: 320, h: 640, text: 1.3);

final GlobalKey _shotKey = GlobalKey();

Widget _app(Widget home, Fmt f) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = f.locale;
  Get.fallbackLocale = const Locale('en', 'US');
  return RepaintBoundary(
    key: _shotKey,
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

void _window(WidgetTester t, Fmt f) {
  t.view.devicePixelRatio = 1;
  t.view.physicalSize = Size(f.w, f.h);
  const FakeViewPadding pad = FakeViewPadding(top: kTop, bottom: kBottom);
  t.view.padding = pad;
  t.view.viewPadding = pad;
  addTearDown(t.view.reset);
}

Future<void> _settle(WidgetTester t, {int frames = 8}) async {
  for (int i = 0; i < frames; i++) {
    if (_writing) await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 30)));
    await t.pump(const Duration(milliseconds: 250));
  }
}

void _repaintAll(RenderObject o) {
  o.markNeedsPaint();
  o.visitChildren(_repaintAll);
}

/// Contrôles de chaque image (même sans écriture) puis `<dossier>/<nom>.png`.
Future<void> _shot(WidgetTester t, String name, {Fmt f = kClair, bool checkGrey = true}) async {
  // Le lecteur des vocaux ouvre un canal par lecteur (nom tiré au hasard) :
  // seul ce « plugin absent » du banc est toléré, toute autre erreur échoue.
  final Object? ex = t.takeException();
  expect(ex is MissingPluginException ? null : ex, isNull, reason: name);
  final List<String> raw = <String>[
    for (final RichText w in t.widgetList<RichText>(find.byType(RichText)))
      if (RegExp(r'\b(cs|chat|bh0812|resa664|rdv661|agr569|c0812|chatdel569|v565)_[a-z0-9_]+\b')
          .hasMatch(w.text.toPlainText()))
        w.text.toPlainText(),
  ];
  expect(raw, isEmpty, reason: '$name : clé de traduction affichée');
  if (checkGrey) {
    final Color base = f.dark ? const Color(0xFF210702) : const Color(0xFFFDF6EE);
    final List<AplatTerne667> grey = aplatsTernes667(t, base: base, minSide: 16);
    _greyReport['$name'] = grey.map((g) => g.toString()).toList();
    // 667 — garde-fou : zéro aplat terne MESURÉ à l'écran sur les pages Chat
    // et Réservations (règle de Daniel du 11/12).
    expect(grey, isEmpty, reason: '$name : aplat terne ${grey.join(' | ')}');
  }
  if (!_writing) return;
  if (_only.isNotEmpty && !name.contains(_only)) return;
  await _settle(t, frames: 3);
  final RenderRepaintBoundary b = _shotKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  debugDisableShadows = false;
  _repaintAll(b);
  await t.pump();
  try {
    await t.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 3);
      final ByteData? data = await img.toByteData(format: ui.ImageByteFormat.png);
      final File out = File('$_dir/$name.png');
      out.parent.createSync(recursive: true);
      out.writeAsBytesSync(data!.buffer.asUint8List());
      img.dispose();
    });
  } finally {
    debugDisableShadows = true;
    _repaintAll(b);
    await t.pump();
  }
}

/// Aplats ternes relevés par page (écrits dans `gris.txt` à la fin).
final Map<String, List<String>> _greyReport = <String, List<String>>{};

// ═══════════════════════════════ 2. LES DONNÉES ═══════════════════════════════

final DateTime _now = DateTime.now();
String _iso(DateTime d) => d.toUtc().toIso8601String();
String _p2(int n) => n.toString().padLeft(2, '0');
String _day(DateTime d) => '${d.year}-${_p2(d.month)}-${_p2(d.day)}';
String _rel(int days) => _day(DateTime(_now.year, _now.month, _now.day + days));
String _opens(int days) => DateTime(_now.year, _now.month, _now.day + days).toUtc().toIso8601String();

const String _bookingHex = '64b7f0a1c2d3e4f5a6b7c8d9';

Map<String, dynamic> _conv(String id, String name, String photo,
        {String last = '',
        String kind = '',
        int unread = 0,
        bool online = false,
        bool mine = false,
        String status = '',
        Duration ago = Duration.zero,
        String role = 'sitter',
        Duration? seen}) =>
    <String, dynamic>{
      'id': id,
      'otherParty': <String, dynamic>{
        'id': 'peer-$id',
        'name': name,
        'role': role,
        if (photo.isNotEmpty) 'avatar': ph(photo),
        if (seen != null) 'lastSeenAt': _iso(_now.subtract(seen)),
      },
      'lastMessage': last,
      if (kind.isNotEmpty) 'lastMessageKind': kind,
      'lastMessageTime': _iso(_now.subtract(ago)),
      'unreadCount': unread,
      'isOnline': online,
      'lastMessageMine': mine,
      if (status.isNotEmpty) 'lastMessageStatus': status,
    };

List<Map<String, dynamic>> _convs(String role) {
  final bool owner = role == 'owner';
  return <Map<String, dynamic>>[
    _conv('c1', owner ? 'Léa Bernard' : 'Camille Durand', owner ? 'lea' : 'camille',
        last: owner ? 'Rex a bien mangé, on part au parc' : 'Rex sera prêt à 9 h, merci !',
        unread: 2,
        online: true,
        ago: const Duration(minutes: 4),
        role: owner ? 'sitter' : 'owner'),
    _conv('c2', owner ? 'Paul Martin' : 'Nora Petit', owner ? 'paul' : 'chloe',
        last: 'Parfait, à demain 9 h !',
        mine: true,
        status: 'read',
        ago: const Duration(hours: 1, minutes: 12),
        role: owner ? 'walker' : 'owner'),
    _conv('c3', owner ? 'Hugo Roy' : 'Inès Morel', owner ? 'hugo' : 'ines',
        kind: 'image', ago: const Duration(hours: 5), role: owner ? 'sitter' : 'owner'),
    _conv('c4', owner ? 'Inès Petit' : 'Thomas Leroy', owner ? 'ines' : 'thomas',
        kind: 'audio',
        unread: 1,
        ago: const Duration(days: 1, hours: 2),
        seen: const Duration(hours: 3),
        role: owner ? 'walker' : 'owner'),
    _conv('c5', owner ? 'Sarah Lambert' : 'Sarah Lambert', 'sarah',
        last: 'Merci pour la balade, Mia était ravie',
        mine: true,
        status: 'delivered',
        ago: const Duration(days: 4),
        role: owner ? 'walker' : 'owner'),
  ];
}

Map<String, dynamic> _msg(String id,
        {required bool mine,
        String body = '',
        Duration ago = Duration.zero,
        List<Map<String, dynamic>>? att,
        Map<String, dynamic>? reply,
        bool read = false,
        String? type,
        Map<String, dynamic>? metadata,
        String senderRole = ''}) =>
    <String, dynamic>{
      'id': id,
      'senderId': mine ? 'u-test' : 'peer-c1',
      'mine': mine,
      'body': body,
      'createdAt': _iso(_now.subtract(ago)),
      if (att != null) 'attachments': att,
      if (reply != null) 'replyTo': reply,
      if (mine) 'deliveredAt': _iso(_now.subtract(ago)),
      if (mine && read) 'readAt': _iso(_now.subtract(ago - const Duration(minutes: 1))),
      if (type != null) 'type': type,
      if (metadata != null) 'metadata': metadata,
      if (senderRole.isNotEmpty) 'senderRole': senderRole,
    };

/// Une discussion complète : réservation payée (carte), texte, photo, vocal,
/// réponse à la photo, coches de lecture.
List<Map<String, dynamic>> _messages(String role) {
  final bool owner = role == 'owner';
  final String peer = owner ? 'Léa' : 'Camille';
  return <Map<String, dynamic>>[
    _msg('m0',
        mine: false,
        senderRole: 'system',
        type: 'system',
        ago: const Duration(days: 1, hours: 3),
        metadata: <String, dynamic>{
          'kind': 'payment_confirmed',
          'bookingId': _bookingHex,
          'serviceDay': _rel(1),
          'timeSlot': '09:00',
        }),
    _msg('m1',
        mine: !owner,
        body: owner ? 'Bonjour Camille ! Je passe chercher Rex demain à 9 h ?' : 'Bonjour Camille ! Je passe chercher Rex demain à 9 h ?',
        ago: const Duration(hours: 2, minutes: 40),
        read: true),
    _msg('m2',
        mine: owner,
        body: 'Parfait, il sera prêt. Son harnais est dans l’entrée.',
        ago: const Duration(hours: 2, minutes: 31),
        read: true),
    _msg('m3',
        mine: !owner,
        body: 'Rex au parc',
        ago: const Duration(minutes: 52),
        read: true,
        att: <Map<String, dynamic>>[
          <String, dynamic>{'url': ph('rex2'), 'resourceType': 'image', 'width': 900, 'height': 900},
        ]),
    _msg('m4',
        mine: !owner,
        ago: const Duration(minutes: 50),
        read: true,
        att: <Map<String, dynamic>>[
          <String, dynamic>{
            'url': 'https://audio.test.invalid/v.m4a',
            'resourceType': 'audio',
            'duration': 14,
            'waveform': <double>[for (int i = 0; i < 40; i++) 0.2 + ((i * 37) % 70) / 100],
          },
        ]),
    _msg('m5',
        mine: owner,
        body: 'Trop mignon ! Merci $peer',
        ago: const Duration(minutes: 47),
        read: true,
        reply: <String, dynamic>{
          'messageId': 'm3',
          'body': 'Rex au parc',
          'senderRole': owner ? 'sitter' : 'owner',
          'senderId': owner ? 'peer-c1' : 'u-test',
          'kind': 'image',
        }),
  ];
}

/// 670 — variante « pack V3 » : promenade payée aujourd'hui, règle de contact montrée.
bool _v3 = false;
bool _other671 = false; // carte = Rex à payer ; Mia déjà payée aujourd'hui

/// 671 — scène « pas encore postulé » de la maquette (garde chez le gardien).
bool _ask671 = false;

Map<String, dynamic> _context(String role) => _ask671 && role != 'owner' ? <String, dynamic>{
      'conversationId': 'c1', 'safeNotice669': true,
      'context': <String, dynamic>{
        'postId': 'p1', 'providerRole': role, 'serviceType': role == 'walker' ? 'dog_walking' : 'pet_sitting', 'serviceLocation': 'at_sitter', 'placeChosen': true,
        'slot': <String, dynamic>{'startDay': _rel(14), 'endDay': _rel(role == 'walker' ? 14 : 17), 'timeFrom': '', 'timeTo': '', 'timeSlot': '', 'tbd': false},
        'state': 'request_open', 'awaiting': role, 'nextAction': 'apply', 'viewerSide': 'provider', 'petNames': <String>['Rex'], 'petPhoto': ph('rex1'), 'others': 0,
      },
    } : <String, dynamic>{
      'conversationId': 'c1',
      if (_v3) 'safeNotice669': true,
      'context': <String, dynamic>{
        'applicationId': 'a1',
        'postId': 'p1',
        'bookingId': _bookingHex,
        'providerRole': 'sitter',
        'serviceType': _v3 ? 'dog_walking' : 'pet_sitting',
        'slot': <String, dynamic>{
          'startDay': _rel(_v3 ? 0 : 1),
          'endDay': _rel(_v3 ? 0 : 3),
          'timeFrom': '09:00',
          'timeTo': '',
          'timeSlot': '',
          'tbd': false,
        },
        'applicationStatus': 'accepted',
        'price': <String, dynamic>{'amount': 135, 'currency': 'EUR', 'feesIncluded': true},
        'offer': null,
        'state': role == 'owner' && !_v3 ? 'booking_waiting_payment' : 'booking_paid',
        'awaiting': role == 'owner' && !_v3 ? 'owner' : null,
        'nextAction': role == 'owner' && !_v3 ? 'pay' : 'view_booking',
        'viewerSide': role == 'owner' ? 'owner' : 'provider',
        'petNames': <String>['Rex'],
        'petPhoto': ph('rex1'),
        'others': 0,
      },
    };

Map<String, dynamic> _empty = <String, dynamic>{
  'bookings': <dynamic>[],
  'blocks': <dynamic>[],
  'blockedUsers': <dynamic>[],
  'notifications': <dynamic>[],
  'conversations': <dynamic>[],
  'applications': <dynamic>[],
  'pets': <dynamic>[],
  'posts': <dynamic>[],
  'friends': <dynamic>[],
  'count': 0,
};

/// 676 — deux réservations croisées avec la même personne : je garde Rex, elle promène Mia.
bool _pair676 = false;
Map<String, dynamic>? _pairAnswer676(String p) {
  Map<String, dynamic> th(String id, bool care) => <String, dynamic>{
        'conversationId': id, 'kind': 'booking', 'viewerSide': care ? 'provider' : 'owner', 'viewerRole': care ? 'sitter' : 'owner', 'otherRole': care ? 'owner' : 'walker', 'otherId': care ? 'p-o' : 'p-w', 'unreadCount': 0, 'aliases': <dynamic>[],
        'subject': <String, dynamic>{'serviceType': care ? 'pet_sitting' : 'dog_walking', 'petNames': <String>[care ? 'Rex' : 'Mia']},
      };
  final List<dynamic> threads = <dynamic>[th('c1', true), th('c2', false)];
  Map<String, dynamic> m(String id, String t, String body, bool mine, int min) => <String, dynamic>{'id': id, 'conversationId': t, 'body': body, 'type': 'text', 'mine': mine, 'senderId': mine ? 'u-test' : 'peer', 'senderRole': 'owner', 'createdAt': _iso(_now.subtract(Duration(minutes: min)))};
  if (p.endsWith('/context0812')) return <String, dynamic>{..._context('sitter'), 'par': 'personne', 'writeThreadId': 'c1', 'threads': threads};
  if (p.contains('/messages')) {
    return <String, dynamic>{'par': 'personne', 'mainThreadId': 'c1', 'myIds': <String>['u-test'], 'threads': threads, 'messages': <dynamic>[
      m('q1', 'c2', 'Mia est prête pour sa promenade', true, 50), m('q2', 'c2', 'J’arrive dans 10 minutes', false, 45),
      m('q3', 'c1', 'Et pour Rex, tu es libre vendredi ?', false, 20), m('q4', 'c1', 'Oui, je le garde avec plaisir', true, 15)]};
  }
  return null;
}

void _serveChat(String role, {List<Map<String, dynamic>>? convs, bool error = false}) {
  lotdResponder = (req) {
    final String p = req.url.path;
    final Map<String, dynamic>? pair = _pair676 ? _pairAnswer676(p) : null;
    if (pair != null) return pair;
    if (p.endsWith('/conversations/list')) {
      if (error) return <String, dynamic>{'__status': 500, 'message': 'Request failed (500)'};
      return <String, dynamic>{'conversations': convs ?? _convs(role)};
    }
    if (p.endsWith('/context0812')) return _context(role);
    if ((_v3 || _other671) && p.contains('/bookings')) {
      return <String, dynamic>{'bookings': <dynamic>[
          _rawResa(_bookingHex, day: _rel(0), service: 'dog_walking', role: role, provider: 'Léa Bernard', conf: 'in_progress') // 676 — promenade commencée : le direct ne se propose que là
            ..['sitter'] = <String, dynamic>{'id': role == 'owner' ? 'peer-c1' : 'u-test', 'name': 'Léa Bernard'}
            ..['owner'] = <String, dynamic>{'id': role == 'owner' ? 'u-test' : 'peer-c1', 'name': 'Camille Durand'}
            ..addAll(_other671 ? <String, dynamic>{'petName': 'Mia', 'pets': <dynamic>[<String, dynamic>{'petName': 'Mia'}]} : <String, dynamic>{}),
        ]};
    }
    if (p.contains('/messages')) return <String, dynamic>{'messages': _messages(role)};
    if (p.contains('chat-features')) return <String, dynamic>{'media': true, 'voice': true, 'reply': true};
    if (p.contains('/presence')) {
      return <String, dynamic>{'isOnline': true, 'online': true};
    }
    return Map<String, dynamic>.of(_empty);
  };
}

// ─── Réservations (jeu de `resa664_test.dart`) ───

Map<String, dynamic> _rawResa(
  String id, {
  String status = 'paid',
  String pay = 'paid',
  String conf = 'awaiting_start',
  required String day,
  String? endDay,
  String? opensAt,
  String service = 'pet_sitting',
  String role = 'owner',
  double total = 24,
  double net = 20,
  String pet = 'Rex',
  String owner = 'Camille Durand',
  String? provider,
  Map<String, dynamic>? handover,
}) {
  final bool walk = service.contains('walk');
  final String who = provider ?? (walk ? 'Paul Martin' : 'Léa Bernard');
  return <String, dynamic>{
    'id': id,
    'status': status,
    'paymentStatus': pay,
    'confirmationStatus': conf,
    'date': '${day}T00:00:00.000Z',
    'startDate': '${day}T00:00:00.000Z',
    'endDate': '${endDay ?? day}T00:00:00.000Z',
    'serviceDay': day,
    'endDay': endDay ?? day,
    'dayOnly': true,
    'dayOnly661': true,
    'handoverOpensAt661': opensAt,
    'timeSlot': 'All Day',
    'serviceType': service,
    'duration': walk ? 60 : null,
    'handoverCode': role == 'owner' ? '5228' : null,
    'handover': handover ?? <String, dynamic>{},
    'pets': <Map<String, dynamic>>[
      <String, dynamic>{'id': 'p1', 'petName': pet, 'category': 'dog', 'breed': ''},
    ],
    'otherParty': <String, dynamic>{
      'id': role == 'owner' ? 's-1' : 'o-1',
      'name': role == 'owner' ? who : owner,
      if (role == 'owner') 'providerType': walk ? 'walker' : 'sitter',
    },
    'pricing': <String, dynamic>{
      'basePrice': net,
      'totalPrice': total,
      'platformFee': total - net,
      'netPayout': net,
      'currency': 'EUR',
    },
    'createdAt': '2026-12-01T10:00:00Z',
    'updatedAt': '2026-12-01T10:00:00Z',
  };
}

String _svc(String role) => role == 'walker' ? 'dog_walking' : 'pet_sitting';

List<Map<String, dynamic>> _fullResa(String role) {
  final String svc = _svc(role);
  final String h1 = _iso(_now.subtract(const Duration(hours: 1)));
  return <Map<String, dynamic>>[
    _rawResa('now', day: _rel(0), opensAt: _opens(0), role: role, service: svc, conf: 'in_progress', pet: 'Nala',
        handover: <String, dynamic>{'pickupProviderAt': h1, 'pickupOwnerConfirmedAt': h1}),
    _rawResa('tomorrow', day: _rel(1), opensAt: _opens(1), role: role, service: svc, total: 24, net: 20),
    _rawResa('later', day: _rel(6), endDay: svc == 'dog_walking' ? null : _rel(9), opensAt: _opens(6), role: role,
        service: svc, pet: 'Mia', owner: 'Nora Petit', provider: 'Hugo Roy', total: 96, net: 80),
    _rawResa('pay', status: 'agreed', pay: 'pending', conf: 'none', day: _rel(3), role: role, service: svc,
        pet: 'Nala', owner: 'Inès Morel', provider: 'Zoé Faure', total: 36, net: 30),
    _rawResa('ask', status: 'pending', pay: 'pending', conf: 'none', day: _rel(4), role: role, service: svc,
        pet: 'Iti', owner: 'Marc Leroy', provider: 'Tom Garnier', total: 12, net: 10),
    _rawResa('done', conf: 'confirmed', day: _rel(-8), role: role, service: svc, total: 24, net: 20),
    _rawResa('cancel', status: 'cancelled', pay: 'refunded', day: _rel(-15), role: role, service: svc, pet: 'Mia',
        owner: 'Nora Petit', provider: 'Hugo Roy'),
  ];
}

Map<String, dynamic> _appResa(String id, {bool offer = false, String owner = 'Camille'}) => <String, dynamic>{
      'id': id,
      'status': 'pending',
      'petName': 'Mia',
      'serviceType': 'pet_sitting',
      'postId': 'post-$id',
      'dayOnly': true,
      'serviceDay': _rel(9),
      'endDay': _rel(9),
      'startDate': '${_rel(9)}T00:00:00.000Z',
      'endDate': '${_rel(9)}T00:00:00.000Z',
      'owner': <String, dynamic>{'id': 'o-$id', 'name': owner},
      'pricing': <String, dynamic>{'totalPrice': 24, 'netPayout': 20, 'commissionRate': 0.2, 'currency': 'EUR'},
      if (offer)
        'priceOffer2211': <String, dynamic>{
          'offers': <Map<String, dynamic>>[
            <String, dynamic>{
              'id': 'of-$id',
              'amount': 18,
              'currency': 'EUR',
              'status': 'pending',
              'expiresAt': _iso(_now.add(const Duration(days: 2))),
            },
          ],
        },
    };

Map<String, dynamic> _received(String id, String post, String name) => <String, dynamic>{
      'id': id,
      'postId': post,
      'status': 'pending',
      'petName': 'Mia',
      'serviceType': 'pet_sitting',
      'dayOnly': true,
      'serviceDay': _rel(9),
      'endDay': _rel(9),
      'startDate': '${_rel(9)}T00:00:00.000Z',
      'endDate': '${_rel(9)}T00:00:00.000Z',
      'createdAt': _iso(_now),
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name},
      'pricing': <String, dynamic>{'totalPrice': 24, 'currency': 'EUR'},
    };

void _serveResa(String role, List<Map<String, dynamic>> bookings, {bool error = false}) {
  final List<Map<String, dynamic>> apps = role == 'owner'
      ? <Map<String, dynamic>>[_received('r1', 'post-0', 'Léa Bernard'), _received('r2', 'post-0', 'Hugo Roy')]
      : <Map<String, dynamic>>[_appResa('of1', offer: true), _appResa('s1')];
  lotdResponder = (req) {
    final String p = req.url.path;
    if (p.endsWith('/bookings/my')) {
      if (error) return <String, dynamic>{'__status': 500, 'message': 'Request failed (500)'};
      return <String, dynamic>{'bookings': bookings};
    }
    if (p.contains('/applications')) return <String, dynamic>{'applications': bookings.isEmpty ? <dynamic>[] : apps};
    if (p.endsWith('/posts/my')) {
      return <String, dynamic>{
        'posts': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'post-0',
            'postType': 'request',
            'status': 'open',
            'serviceTypes': <String>['pet_sitting'],
            'reach0512': <String, dynamic>{'notified': 12, 'candidates': 2, 'pending': 2},
          },
        ],
        'reachSummary655': <String, dynamic>{'requests': 1, 'notified': 12, 'candidates': 2, 'pending': 2},
      };
    }
    return Map<String, dynamic>.of(_empty);
  };
  if (role != 'owner') {
    ProviderApps661.put(role, bookings.isEmpty ? <MyApplication651>[] : apps.map(MyApplication651.fromJson).toList());
  }
}

// ─── Fiche d'une réservation (jeu de `rdv661_test.dart`) ───

enum _St { confirmed, inProgress, returned }

Map<String, dynamic> _rawFiche(String id, {_St st = _St.confirmed, String service = 'dog_walking'}) {
  final DateTime t = _now;
  final DateTime start = switch (st) {
    _St.confirmed => DateTime(t.year, t.month, t.day + 3, 14),
    _ => t.add(const Duration(minutes: 30)),
  };
  final bool walk = service == 'dog_walking';
  final Map<String, dynamic> handover = <String, dynamic>{
    if (st != _St.confirmed) ...<String, dynamic>{
      'pickupProviderAt': _iso(t.subtract(const Duration(minutes: 20))),
      'pickupOwnerConfirmedAt': _iso(t.subtract(const Duration(minutes: 15))),
    },
    if (st == _St.returned) 'returnProviderAt': _iso(t.subtract(const Duration(minutes: 5))),
  };
  return jsonDecode(jsonEncode(<String, dynamic>{
    'id': id,
    'status': 'paid',
    'paymentStatus': 'paid',
    'confirmationStatus': switch (st) {
      _St.confirmed => 'awaiting_start',
      _St.inProgress => 'in_progress',
      _St.returned => 'awaiting_confirmation',
    },
    'date': _iso(start),
    'serviceDay': _day(start),
    'endDay': _day(start),
    'dayOnly': false,
    'dayOnly661': false,
    'handoverOpensAt661': _iso(start.subtract(const Duration(hours: 2))),
    'timeSlot': '${_p2(start.hour)}:00',
    'serviceType': service,
    'duration': walk ? 60 : null,
    'handoverCode': '5228',
    'canSelfCancel': st == _St.confirmed,
    'handover': handover,
    if (st != _St.confirmed) 'serviceStartedAt': _iso(t.subtract(const Duration(minutes: 20))),
    if (st == _St.returned) 'serviceEndedAt': _iso(t.subtract(const Duration(minutes: 5))),
    'pets': <Map<String, dynamic>>[
      <String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog', 'breed': 'Corgi', 'weight': '12'},
    ],
    'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand', 'avatar': ph('camille')},
    'walker': <String, dynamic>{'id': 'w-1', 'name': 'Paul Martin', 'avatar': ph('paul')},
    'pricing': <String, dynamic>{
      'basePrice': 20, 'totalPrice': 24, 'platformFee': 4, 'netPayout': 20, 'currency': 'EUR',
    },
    'totalAmount': 24,
    'createdAt': '2026-12-01T10:00:00Z',
    'updatedAt': _iso(t.subtract(const Duration(days: 1))),
    'meeting661': <String, dynamic>{
      'placeLabel': 'owner_home',
      'whose': 'owner',
      'address': '12 rue des Lilas, 75011 Paris',
      'lat': 48.8589,
      'lng': 2.3800,
      'ownerPhone': '+33 6 12 34 56 78',
      'providerPhone': '+33 7 98 76 54 32',
      'ownerFirstName': 'Camille',
      'providerFirstName': 'Paul',
    },
  })) as Map<String, dynamic>;
}

void _profile(String role) {
  final ProfileController pc = Get.put(ProfileController());
  pc.profile.value = ProfileModel.fromJson(<String, dynamic>{
    'id': role == 'owner' ? 'o-1' : 'w-1',
    'name': role == 'owner' ? 'Camille Durand' : 'Paul Martin',
    'email': 'test@example.test',
    'mobile': '+33600000000',
    'address': '12 rue des Lilas',
    'city': 'Paris',
  });
}

// ═══════════════════════════════ 3. LES PAGES ═══════════════════════════════

const Map<String, String> kRole = <String, String>{'owner': 'proprietaire', 'sitter': 'gardien', 'walker': 'promeneur'};

Future<void> _setUp(String role) async {
  await lotdSetUp(role: role);
  final GetStorage s = Get.find<GetStorage>();
  await s.write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test',
    '_id': 'u-test',
    'name': role == 'owner' ? 'Camille Durand' : (role == 'sitter' ? 'Léa Bernard' : 'Paul Martin'),
    'email': 'camille@example.test',
    'role': role,
    'city': 'Paris',
    'postalCode': '75011',
    'avatar': ph(role == 'owner' ? 'camille' : (role == 'sitter' ? 'lea' : 'paul')),
  });
}

Future<void> _teardown() async {
  AppColors.activeRoleOverride = null;
  ProviderApps661.resetForTest();
  ownerReach655.clear();
  ownerReachSummary655.value = null;
  ownerReachLoaded655.value = false;
  lotdResponder = null;
  await Get.deleteAll(force: true);
  Get.reset();
}

Future<void> _pump(WidgetTester t, Widget home, Fmt f, {int frames = 10}) async {
  _window(t, f);
  await t.pumpWidget(_app(home, f));
  await _settle(t, frames: frames);
}

/// Page EMPILÉE (comme dans l'app : la fiche s'ouvre depuis une liste), pour
/// que la flèche de retour s'affiche quand la page la conditionne.
Future<void> _pumpPushed(WidgetTester t, Widget page, Fmt f, {int frames = 10}) async {
  _window(t, f);
  await t.pumpWidget(_app(const Scaffold(body: SizedBox.shrink()), f));
  await t.pump();
  unawaited(Get.to<void>(() => page, transition: Transition.noTransition));
  await _settle(t, frames: frames);
}

Widget _chatList(String role) => role == 'owner' ? const ChatScreen() : const SitterChatScreen();

Widget _discussion(String role) {
  final bool owner = role == 'owner';
  // L'écran du prestataire trouve son contrôleur posé par la liste (onglet).
  if (!owner && !Get.isRegistered<SitterChatController>()) {
    Get.put(SitterChatController(Get.find<ChatRepository>()));
  }
  return owner
      ? IndividualChatScreen(conversationId: 'c1', contactName: 'Léa Bernard', contactImage: ph('lea'))
      : SitterIndividualChatScreen(conversationId: 'c1', contactName: 'Camille Durand', contactImage: ph('camille'));
}

Widget _resa(String role) => switch (role) {
      'sitter' => const SitterBookingsScreen(),
      'walker' => const WalkerBookingsScreen(),
      _ => const OwnerBookingsScreen(),
    };

Future<void> _tab(WidgetTester t, String v) async {
  await t.tap(find.byKey(ValueKey<String>('booking_tab_$v')));
  await _settle(t, frames: 4);
}

void main() {
  setUpAll(() async {
    for (final String l in <String>['fr', 'fr_FR', 'en', 'en_US', 'es', 'de', 'de_DE', 'it', 'pt', 'ko', 'ja', 'pl', 'pl_PL']) {
      await initializeDateFormatting(l);
    }
    await raffine661LoadFonts();
    HttpOverrides.global = _Overrides();
    CachedNetworkImageProvider.defaultCacheManager = _PhotoCache();
    // Lecteur et enregistreur des vocaux : pas de plugin en test.
    for (final String ch in <String>[
      'com.llfbandit.record/messages',
      'xyz.luan/audioplayers.global',
      'xyz.luan/audioplayers',
      'xyz.luan/audioplayers.global/events',
    ]) {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(MethodChannel(ch), (MethodCall c) async => null);
    }
  });
  tearDown(_teardown);
  tearDownAll(() {
    if (!_writing) return;
    final StringBuffer sb = StringBuffer();
    for (final MapEntry<String, List<String>> e in _greyReport.entries) {
      sb.writeln('${e.key}: ${e.value.isEmpty ? 'aucun aplat terne' : e.value.join(' | ')}');
    }
    File('$_dir/gris.txt')
      ..parent.createSync(recursive: true)
      ..writeAsStringSync(sb.toString());
  });

  // ─────────────────────────────── CHAT ───────────────────────────────
  group('chat — liste des conversations', () {
    for (final String role in kRole.keys) {
      final List<Fmt> fmts = role == 'owner' ? <Fmt>[kClair, kSombre, kDe320, kPl320Texte] : <Fmt>[kClair, kSombre];
      for (final Fmt f in fmts) {
        testWidgets('${kRole[role]} ${f.name}', (t) async {
          await t.runAsync(() => _setUp(role));
          _serveChat(role);
          await _pump(t, _chatList(role), f);
          await _shot(t, 'chat_liste_${kRole[role]}_${f.name}', f: f);
        });
      }
    }
    testWidgets('vide', (t) async {
      await t.runAsync(() => _setUp('owner'));
      _serveChat('owner', convs: const <Map<String, dynamic>>[]);
      await _pump(t, _chatList('owner'), kClair);
      await _shot(t, 'chat_liste_vide_proprietaire_clair');
    });
    testWidgets('vide sombre (gardien)', (t) async {
      await t.runAsync(() => _setUp('sitter'));
      _serveChat('sitter', convs: const <Map<String, dynamic>>[]);
      await _pump(t, _chatList('sitter'), kSombre);
      await _shot(t, 'chat_liste_vide_gardien_sombre', f: kSombre);
    });
    testWidgets('erreur', (t) async {
      await t.runAsync(() => _setUp('walker'));
      _serveChat('walker', error: true);
      await _pump(t, _chatList('walker'), kClair);
      await _shot(t, 'chat_liste_erreur_promeneur_clair');
    });
    testWidgets('feuille « supprimer »', (t) async {
      await t.runAsync(() => _setUp('owner'));
      _serveChat('owner');
      await _pump(t, _chatList('owner'), kClair);
      final BuildContext c = t.element(find.byType(Scaffold).first);
      unawaited(showChatDeleteSheet(c,
          contactName: 'Léa Bernard', contactImage: ph('lea'), theme: ChatRoleTheme.owner, isOnline: true));
      await _settle(t, frames: 6);
      await _shot(t, 'chat_feuille_supprimer_proprietaire_clair');
    });
  });

  group('chat — discussion', () {
    for (final String role in kRole.keys) {
      final List<Fmt> fmts = role == 'owner' ? <Fmt>[kClair, kSombre, kDe320, kKo320, kPl320Texte] : <Fmt>[kClair, kSombre];
      for (final Fmt f in fmts) {
        testWidgets('${kRole[role]} ${f.name}', (t) async {
          await t.runAsync(() => _setUp(role));
          _serveChat(role);
          await _pump(t, _discussion(role), f, frames: 14);
          await _shot(t, 'chat_discussion_${kRole[role]}_${f.name}', f: f);
          // 676 — à 320 px, le 2e bouton de la carte était coupé par la bande d'aide : ce qui se montre est entier.
          final double help = t.getTopLeft(find.byKey(const ValueKey<String>('help669_button'))).dy;
          for (final Key k in const <Key>[Key('chat0812_pay'), Key('chat0812_see_booking')]) {
            if (find.byKey(k).evaluate().isNotEmpty) expect(t.getBottomLeft(find.byKey(k)).dy, lessThanOrEqualTo(help), reason: '$k ${f.name}');
          }
          if (f.name == kDe320.name || f.name == kKo320.name) expect(find.byKey(const Key('chat0812_pay')), findsOneWidget);
        });
      }
    }
    for (final String role in <String>['owner', 'walker']) {
      for (final Fmt f in <Fmt>[kClair, kSombre, kPl320Texte]) {
        testWidgets('670 pack V3 ${kRole[role]} ${f.name}', (t) async {
          _v3 = true;
          addTearDown(() => _v3 = false);
          await t.runAsync(() => _setUp(role));
          _serveChat(role);
          await _pump(t, _discussion(role), f, frames: 14);
          expect(find.byKey(const ValueKey<String>('safe669_notice')), findsOneWidget);
          await _shot(t, 'v3_${kRole[role]}_${f.name}', f: f);
          // 671 — très petit écran : la carte est repliée, le partage est un rond rose.
          // 676 — chez le prestataire, pendant la promenade, le partage est dans « Gérer la balade » : pas de doublon dans la carte.
          if (role == 'walker') {
            expect(find.byType(PawFollowPill), findsNothing);
            expect(find.byKey(const ValueKey<String>('chat671_pink_round')), findsNothing);
            return;
          }
          expect(f.name == kPl320Texte.name ? find.byKey(const ValueKey<String>('chat671_pink_round')) : find.byType(PawFollowPill), findsOneWidget);
          if (role != 'owner' || f.name != kClair.name) return;
          await t.tap(find.byKey(const ValueKey<String>('help669_button')));
          await _settle(t, frames: 6);
          await _shot(t, 'v3_aide_motifs', f: f);
          await t.tap(find.byKey(const ValueKey<String>('help670_payment')));
          await _settle(t, frames: 6);
          await _shot(t, 'v3_aide_formulaire', f: f);
        });
      }
    }
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      for (final Fmt f in <Fmt>[kClair, kSombre, kDe320]) {
        for (final bool ask in <bool>[false, true]) {
          if (ask && role == 'owner') continue;
          testWidgets('671 carte ${kRole[role]} ${ask ? 'postuler' : 'payee'} ${f.name}', (t) async {
            _ask671 = ask;
            _v3 = !ask;
            addTearDown(() => _v3 = _ask671 = false);
            await t.runAsync(() => _setUp(role));
            _serveChat(role);
            await _pump(t, _discussion(role), f, frames: 16);
            if (ask) expect(find.text('Postuler'), f.name == kDe320.name ? findsNothing : findsOneWidget);
            await _shot(t, 'n_${kRole[role]}_${ask ? 'postuler' : 'payee'}_${f.name}', f: f);
            if (f.name != kClair.name) return;
            await t.tap(find.byKey(const Key('chat667_chevron')));
            await _settle(t, frames: 6);
            await _shot(t, 'n_${kRole[role]}_${ask ? 'postuler' : 'payee'}_repliee', f: f);
          });
        }
      }
    }
    for (final String role in kRole.keys) {
      for (final Fmt f in <Fmt>[kClair, kSombre, kDe320, kPl320Texte]) {
        testWidgets('676 HoPetSit ${kRole[role]} ${f.name}', (t) async {
          TeamChat676.reset();
          addTearDown(TeamChat676.reset);
          final Map<String, String> w = equipe676I18n[f.lang]!;
          Widget texts(Widget child) => Builder(builder: (_) {
                Get.appendTranslations(<String, Map<String, String>>{f.locale.toString(): w}); // BOB branche le paquet à l'assemblage
                return child;
              });
          bool any = true;
          Map<String, dynamic> m(String id, String from, String text, int min) => <String, dynamic>{'id': id, 'from': from, 'text': text, 'createdAt': _iso(_now.subtract(Duration(minutes: min)))};
          Future<void> serve() async {
            await t.runAsync(() => _setUp(role));
            _serveChat(role);
            final old = lotdResponder!;
            lotdResponder = (req) => !req.url.path.contains('/team-chat')
                ? old(req)
                : <String, dynamic>{
                    'enabled': true, 'canWrite': true, 'hasMessages': any, 'unread': any ? 1 : 0, 'lastFrom': any ? 'team' : null, 'lastText': any ? w['team676_sub'] : null, 'lastAt': any ? _iso(_now.subtract(const Duration(minutes: 20))) : null,
                    'messages': <dynamic>[if (any) m('a', 'team', 'Bonjour Camille, ton virement est parti ce matin.', 24 * 60), if (any) m('b', 'user', 'Merci ! Il arrive quand sur mon compte ?', 20)],
                  };
          }

          await serve();
          await _pump(t, texts(role == 'owner' ? const ChatScreen() : const SitterChatScreen()), f, frames: 14);
          expect(find.byKey(const ValueKey<String>('team676_row')), findsOneWidget);
          await _shot(t, 'n676_equipe_liste_${kRole[role]}_${f.name}', f: f);
          await t.runAsync(TeamChat676.load);
          await _pump(t, texts(const TeamChatScreen676()), f, frames: 10);
          await _shot(t, 'n676_equipe_fil_${kRole[role]}_${f.name}', f: f);
          await t.pumpWidget(const SizedBox.shrink());
          TeamChat676.reset();
          any = false;
          await serve();
          await _pump(t, texts(role == 'owner' ? const ChatScreen() : const SitterChatScreen()), f, frames: 14);
          await t.drag(find.byType(ListView).last, const Offset(0, -1500));
          await _settle(t, frames: 6);
          expect(find.byKey(const ValueKey<String>('team676_start')), findsOneWidget);
          await _shot(t, 'n676_equipe_ecrire_${kRole[role]}_${f.name}', f: f);
        });
      }
    }
    for (final Fmt f in <Fmt>[kClair, kSombre, kDe320]) {
      testWidgets('676 une seule conversation, deux réservations croisées ${f.name}', (t) async {
        _pair676 = true;
        addTearDown(() => _pair676 = false);
        await t.runAsync(() => _setUp('owner'));
        _serveChat('owner');
        await _pump(t, _discussion('owner'), f, frames: 16);
        expect(find.byKey(const ValueKey<String>('chat676_line_q3')), findsOneWidget);
        await _shot(t, 'n676_croisees_${f.name}', f: f);
      });
    }
    for (final Fmt f in <Fmt>[kClair, kSombre, kDe320]) {
      testWidgets('671 carte Rex à payer, Mia déjà payée ${f.name}', (t) async {
        _other671 = true;
        addTearDown(() => _other671 = false);
        await t.runAsync(() => _setUp('owner'));
        _serveChat('owner');
        await _pump(t, _discussion('owner'), f, frames: 16);
        if (find.byKey(const Key('chat0812_pay')).evaluate().isEmpty) {
          await t.tap(find.byKey(const Key('chat667_chevron')));
          await _settle(t, frames: 6);
        }
        await _shot(t, 'n_deux_reservations_${f.name}', f: f);
        final double pay = t.getTopLeft(find.byKey(const Key('chat0812_pay'))).dy;
        final Finder name = find.byKey(const Key('chat671_live_for'));
        expect(t.widget<Text>(name).data, startsWith('Mia · '));
        expect(t.getTopLeft(name).dy, greaterThan(pay));
        expect(find.byWidgetPredicate((Widget w) => w.runtimeType.toString() == 'PawFollowPill'), findsOneWidget);
      });
    }
    for (final Fmt f in <Fmt>[kClair, kSombre, kPl320Texte]) {
      for (final String who in <String>['walker', 'sitter']) {
        testWidgets('670 fiche candidat $who ${f.name}', (t) async {
          await t.runAsync(() => _setUp('owner'));
          PreMeetStore667.enabled.value = true;
          addTearDown(() {
            PreMeetStore667.enabled.value = false;
            CandProfileCtx655.current = null;
          });
          Map<String, dynamic> base(String id, String name, String photo, String bio) => <String, dynamic>{
                'id': id, 'name': name, 'currency': 'EUR', 'language': who == 'walker' ? 'fr' : 'Français, English', 'bio': bio,
                'avatar': <String, dynamic>{'url': ph(photo)}, 'identityVerified': who == 'sitter',
              };
          lotdResponder = (req) {
            final String p = req.url.path;
            if (p.contains('/walkers/')) {
              return <String, dynamic>{'walker': <String, dynamic>{
                ...base('w-paul', 'Paul M.', 'paul', 'Je promène des chiens depuis 4 ans au bois de Boulogne, matin et soir.'),
                'city': 'Paris 16e', 'service': <String>['dog_walking'],
                'walkRates': <Map<String, dynamic>>[
                  <String, dynamic>{'durationMinutes': 30, 'basePrice': 12, 'enabled': true},
                  <String, dynamic>{'durationMinutes': 60, 'basePrice': 18, 'enabled': true},
                ],
              }};
            }
            if (p.endsWith('/sitters/s-camille')) {
              return <String, dynamic>{'sitter': <String, dynamic>{
                ...base('s-camille', 'Camille L.', 'lea', 'Je garde chiens et chats chez moi, dans un appartement avec terrasse.'),
                'city': 'Paris 15e', 'dailyRate': 20, 'weeklyRate': 120, 'visitRate': 10, 'service': <String>['pet_sitting', 'house_sitting'],
                'acceptedPetTypes': <String>['dog', 'cat'], 'rating': 4.9, 'reviewsCount': 26, 'completedServicesCount': 31, 'skills': 'Premiers secours',
                'reviews': <Map<String, dynamic>>[<String, dynamic>{'rating': 5, 'comment': 'Parfait avec Rex, des photos tous les jours.', 'reviewer': <String, dynamic>{'name': 'Nora'}, 'createdAt': '2026-11-02T10:00:00Z'}],
              }};
            }
            return Map<String, dynamic>.of(_empty);
          };
          final bool walker = who == 'walker';
          CandProfileCtx655.current = CandProfileCtx655(
            applicationId: 'a1', providerId: walker ? 'w-paul' : 's-camille', firstName: walker ? 'Paul' : 'Camille',
            total: walker ? '21,60 €' : '158,40 €', onChoose: () async {}, onTalk: () async {});
          await _pump(t, walker ? const WalkerDetailScreen(walkerId: 'w-paul') : const ServiceProviderDetailScreen(sitterId: 's-camille', status: 'pending'), f, frames: 14);
          await t.runAsync(() => precacheImage(const AssetImage('assets/rex/notif/heart670.png'), t.element(find.byType(Scaffold).first)));
          await _settle(t, frames: 3);
          await _shot(t, 'v3_fiche_${who}_${f.name}', f: f);
          await t.drag(find.byKey(const ValueKey<String>('profile670_scroll')), const Offset(0, -700));
          await _settle(t, frames: 4);
          for (final String k in <String>['services', 'reviews']) {
            final Finder x = find.byKey(ValueKey<String>('profile670_$k'));
            await t.ensureVisible(x);
            await t.pump();
            await t.tap(x, warnIfMissed: false);
            await _settle(t, frames: 3);
          }
          await t.drag(find.byKey(const ValueKey<String>('profile670_scroll')), const Offset(0, -900));
          await _settle(t, frames: 3);
          await _shot(t, 'v3_fiche_${who}_${f.name}_bas', f: f);
        });
      }
      testWidgets('670 pret a reserver ${f.name}', (t) async {
        await t.runAsync(() => _setUp('owner'));
        final MeetConv667 conv = MeetConv667.tryParse(<String, dynamic>{
          'enabled': true, 'canPropose': true, 'side': 'owner', 'tz': 'Europe/Paris', 'meet': null,
          'context': (_context('owner')['context'] as Map<String, dynamic>),
        })!;
        await _pump(
            t,
            Scaffold(body: SafeArea(child: SingleChildScrollView(padding: const EdgeInsets.all(12), child: MeetInvite667(
                conversationId: 'c1', conv: conv, peer: const MeetPeer667(name: 'Léa Bernard', image: '', id: 'peer-c1', role: 'sitter'), accent: ChatRoleTheme.owner.accent, onHide: () {})))),
            f,
            frames: 6);
        await _shot(t, 'v3_reserver_${f.name}', f: f);
      });
    }
    for (final Fmt f in <Fmt>[kClair, kSombre]) {
      for (final BannerKind670 k in BannerKind670.values) {
        testWidgets('670 bandeau ${k.name} ${f.name}', (t) async {
          await t.runAsync(() => _setUp('owner'));
          _serveChat('owner');
          await _pump(t, _chatList('owner'), f);
          await t.runAsync(() => precacheImage(AssetImage('assets/rex/notif/${k.name}.png'), t.element(find.byType(Scaffold).first)));
          final (String, String, String) x = switch (k) {
            BannerKind670.success => ('Demande publiée', 'Tu peux suivre les réponses.', ''),
            BannerKind670.error => ('Envoi impossible', 'Vérifie ta connexion.', 'Réessayer'),
            BannerKind670.warning => ('Dates à vérifier', 'La fin précède le début.', ''),
            BannerKind670.info => ('Position indisponible', 'Tu peux saisir ta ville.', ''),
            BannerKind670.news => ('Nouvelle candidature', 'Une personne a répondu à ta demande.', ''),
          };
          HpsBanner670.push(BannerEvent670(kind: k, title: x.$1, body: x.$2, actionLabel: x.$3, onAction: x.$3.isEmpty ? null : () {}));
          for (int i = 0; i < 4; i++) {
            await t.pump(const Duration(milliseconds: 120));
          }
          await _shot(t, 'v3_bandeau_${k.name}_${f.name}', f: f);
          HpsBanner670.clear();
        });
      }
    }
    for (final String role in <String>['owner', 'walker']) {
      testWidgets('${kRole[role]} haut de la discussion (carte de réservation)', (t) async {
        await t.runAsync(() => _setUp(role));
        _serveChat(role);
        await _pump(t, _discussion(role), kClair, frames: 14);
        // Liste inversée : glisser vers le bas remonte vers les anciens messages.
        await t.drag(find.byType(ListView).last, const Offset(0, 1400));
        await _settle(t, frames: 8);
        await _shot(t, 'chat_discussion_${kRole[role]}_clair_haut');
      });
    }
    testWidgets('profil du correspondant (appui sur le nom)', (t) async {
      await t.runAsync(() => _setUp('owner'));
      _serveChat('owner');
      await _pump(t, _discussion('owner'), kClair, frames: 14);
      // La fiche du correspondant (« Ajouter en ami » / « Bloquer ») : appelée
      // directement, comme l'appui sur le nom d'une personne qui n'est pas
      // encore une amie (l'appui teste d'abord la liste d'amis du serveur).
      final ChatController cc = Get.find<ChatController>();
      await t.runAsync(() => cc.reloadConversations());
      await _settle(t, frames: 2);
      expect(cc.conversationsRx, isNotEmpty);
      unawaited(showChatPeerSheet(t.element(find.byType(Scaffold).first),
          session: cc,
          conversationId: 'c1',
          contactName: 'Léa Bernard',
          contactImage: ph('lea'),
          theme: ChatRoleTheme.owner));
      await _settle(t, frames: 8);
      await _shot(t, 'chat_feuille_profil_proprietaire_clair');
    });
    testWidgets('menu « + » de la zone de saisie', (t) async {
      await t.runAsync(() => _setUp('owner'));
      _serveChat('owner');
      await _pump(t, _discussion('owner'), kClair, frames: 14);
      final Finder plus = find.byKey(const ValueKey<String>('chat_composer_plus'));
      if (plus.evaluate().isNotEmpty) {
        await t.tap(plus);
      } else {
        await t.tap(find.byIcon(Icons.add_rounded).last);
      }
      await _settle(t, frames: 8);
      await _shot(t, 'chat_menu_plus_proprietaire_clair');
    });
  });

  // ─────────────────────────── RÉSERVATIONS ───────────────────────────
  group('réservations — page', () {
    const Map<String, String> views = <String, String>{
      'meetings': 'rendez-vous',
      'requests': 'demandes',
      'history': 'historique',
    };
    for (final String role in kRole.keys) {
      final List<Fmt> fmts = role == 'owner' ? <Fmt>[kClair, kSombre, kDe320, kPl320Texte] : <Fmt>[kClair, kSombre];
      for (final Fmt f in fmts) {
        testWidgets('${kRole[role]} ${f.name}', (t) async {
          await t.runAsync(() => _setUp(role));
          _serveResa(role, _fullResa(role));
          await _pump(t, _resa(role), f);
          for (final MapEntry<String, String> v in views.entries) {
            await _tab(t, v.key);
            await _shot(t, 'resa_${kRole[role]}_${v.value}_${f.name}', f: f);
          }
        });
      }
    }
    testWidgets('vide', (t) async {
      await t.runAsync(() => _setUp('owner'));
      _serveResa('owner', const <Map<String, dynamic>>[]);
      await _pump(t, _resa('owner'), kClair);
      await _shot(t, 'resa_vide_proprietaire_clair');
    });
    testWidgets('vide sombre (promeneur)', (t) async {
      await t.runAsync(() => _setUp('walker'));
      _serveResa('walker', const <Map<String, dynamic>>[]);
      await _pump(t, _resa('walker'), kSombre);
      await _shot(t, 'resa_vide_promeneur_sombre', f: kSombre);
    });
    testWidgets('erreur', (t) async {
      await t.runAsync(() => _setUp('sitter'));
      _serveResa('sitter', const <Map<String, dynamic>>[], error: true);
      await _pump(t, _resa('sitter'), kClair);
      await _shot(t, 'resa_erreur_gardien_clair');
    });
    testWidgets('chargement', (t) async {
      await t.runAsync(() => _setUp('owner'));
      _serveResa('owner', _fullResa('owner'));
      _window(t, kClair);
      await t.pumpWidget(_app(_resa('owner'), kClair));
      await t.pump(const Duration(milliseconds: 16));
      await _shot(t, 'resa_chargement_proprietaire_clair');
      await _settle(t, frames: 6);
    });
  });

  group('réservations — fiche', () {
    for (final (String role, String who) in <(String, String)>[('owner', 'proprietaire'), ('walker', 'prestataire')]) {
      for (final Fmt f in <Fmt>[kClair, kSombre, kDe320, kPl320Texte]) {
        testWidgets('$who ${f.name}', (t) async {
          await t.runAsync(() => _setUp(role));
          final Map<String, dynamic> raw = _rawFiche('f1');
          lotdResponder = (req) => req.url.path.endsWith('/bookings/f1')
              ? <String, dynamic>{'booking': raw}
              : Map<String, dynamic>.of(_empty);
          _profile(role);
          AppColors.activeRoleOverride = role;
          await _pumpPushed(
              t, BookingAgreementScreen(booking: BookingModel.fromJson(raw), viewerRole: role == 'owner' ? null : role), f);
          await _shot(t, 'fiche_${who}_payee_${f.name}', f: f);
        });
      }
      for (final (_St st, String name) in <(_St, String)>[(_St.inProgress, 'en_cours'), (_St.returned, 'retour')]) {
        testWidgets('$who chronologie $name', (t) async {
          await t.runAsync(() => _setUp(role));
          final Map<String, dynamic> raw = _rawFiche('f2', st: st);
          lotdResponder = (req) => req.url.path.endsWith('/bookings/f2')
              ? <String, dynamic>{'booking': raw}
              : Map<String, dynamic>.of(_empty);
          _profile(role);
          AppColors.activeRoleOverride = role;
          for (final double h in <double>[1700, 2600]) {
            final Fmt f = Fmt('long', h: h);
            await _pumpPushed(
                t, BookingAgreementScreen(booking: BookingModel.fromJson(raw), viewerRole: role == 'owner' ? null : role), f);
            await _shot(t, 'fiche_${who}_${name}_clair_${h == 1700 ? 'long' : 'tres_long'}', f: f);
          }
        });
      }
    }
  });
}
