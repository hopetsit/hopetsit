// 663 (NEO — G5, D1 et D11 du contrôle de ZOE ; cahier de Daniel du 12/12/2026).
//
// PROMENADE SANS COMPTE (« publier d'abord », build 649) = PROMENADE DU FORMULAIRE CONNECTÉ :
//   · les trois blocs Jour / Heure de départ / Durée (le même widget `WalkWhen663`), plus le seul « Choisis le jour » ;
//   · le résumé du créneau exact juste au-dessus du bouton qui publie ;
//   · la demande envoyée après l'inscription porte EXACTEMENT les champs « créneau » du formulaire connecté
//     (instant réel, `dayOnly: false`, jours locaux, durée) — les deux formulaires sont rejoués et comparés ;
//   · le brouillon gardé pendant l'inscription (e-mail d'abord) conserve l'heure et la durée ;
//   · un départ qui passe PENDANT l'inscription ne part pas : correction en un appui, puis publication directe ;
//   · saisie conservée au retour arrière et après une erreur, jamais de 2e demande au double appui ;
//   · les gardes gardent leur choix de jours.
// D11 : le résumé n'est jamais coupé au milieu d'une heure, à 320, 360 et 393 px (vraies polices Inter).
//
// Captures de contrôle (rendu de test, pas le simulateur) :
//   HOME640_SHOTS=<dossier> flutter test test/guest_walk663_test.dart --plain-name captures
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';
import 'package:pinput/pinput.dart';

import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/guest/need649_screen.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const Map<String, Locale> _locales = <String, Locale>{
  'fr': Locale('fr', 'FR'), 'en': Locale('en', 'US'), 'es': Locale('es', 'ES'),
  'de': Locale('de', 'DE'), 'it': Locale('it', 'IT'), 'pt': Locale('pt', 'PT'),
  'ko': Locale('ko', 'KR'), 'ja': Locale('ja', 'JP'), 'pl': Locale('pl', 'PL'),
};
const String _email = 'lea.martin@example.test';

/// Les champs « créneau » d'une demande (ceux que POST /posts reçoit du formulaire connecté).
const List<String> _slotKeys = <String>[
  'startDate', 'endDate', 'dayOnly', 'startDay', 'endDay', 'walkDurationMinutes',
];

Finder _k(String k) => find.byKey(Key(k), skipOffstage: false);
String _p(String s) => slotPlain663(s);
Finder _txt(String plain) =>
    find.byWidgetPredicate((w) => w is Text && w.data != null && slotPlain663(w.data!) == plain);

DateTime _today(int h, int m, [int s = 0]) {
  final n = DateTime.now();
  return DateTime(n.year, n.month, n.day, h, m, s);
}

/// L'heure « du téléphone » des deux formulaires (réglable pendant un test : l'inscription qui dure).
DateTime _clock = _today(14, 53, 3);

/// Faux serveur : e-mail d'abord (code 123456), POST /ad-leads/site (réponses imposées dans l'ordre, sinon
/// succès), et pour le formulaire connecté : animaux (Rex) et POST /posts.
class _Server {
  final List<Map<String, dynamic>?> site = <Map<String, dynamic>?>[];
  int siteCalls = 0;

  Map<String, dynamic> call(http.Request req) {
    final path = req.url.path;
    if (req.method == 'GET' && path.contains('/pets')) {
      return <String, dynamic>{
        'pets': <Map<String, dynamic>>[
          <String, dynamic>{'id': 'pet1', '_id': 'pet1', 'petName': 'Rex', 'category': 'dog'},
        ],
      };
    }
    if (req.method == 'POST' && path.endsWith('/posts')) {
      return <String, dynamic>{'post': <String, dynamic>{'id': 'p-new', 'postType': 'request'}, 'notified': 3};
    }
    if (path.endsWith('/auth/email-first/send')) {
      return <String, dynamic>{'ok': true, 'sent': true, 'retryAfter': 60};
    }
    if (path.endsWith('/auth/email-first/check')) {
      final code = (lotdRequests.last.body?['code'] ?? '').toString();
      if (code == '123456') return <String, dynamic>{'emailProof': 'proof-663', 'expiresIn': 3600};
      return <String, dynamic>{'__status': 400, 'code': 'CODE_INVALID', 'error': 'CODE_INVALID', 'left': 4};
    }
    if (path.endsWith('/ad-leads/site')) {
      final forced = siteCalls < site.length ? site[siteCalls] : null;
      siteCalls++;
      if (forced != null) return Map<String, dynamic>.from(forced);
      return <String, dynamic>{
        'id': 'a' * 24,
        'existing': false,
        'pending': false,
        'accountCreated': true,
        'token': 'jwt-663',
        'user': <String, dynamic>{'id': 'o1', 'name': 'Léa', 'email': _email, 'role': 'owner'},
        'postId': 'p663',
        'published': true,
        'notified': 4,
      };
    }
    return const <String, dynamic>{};
  }
}

late _Server _server;

List<LotdRequest> _calls(String suffix) =>
    lotdRequests.where((r) => r.path.endsWith(suffix)).toList();
Map<String, dynamic> _site([int i = -1]) {
  final l = _calls('/ad-leads/site');
  return (i < 0 ? l.last : l[i]).body!;
}

// ── Parcours sans compte ────────────────────────────────────────────────────────────────────────────────────

class _Flow {
  _Flow(this.c);
  final QuickRequest649Controller c;
  Published649? done;
}

Future<void> _setUpGuest() async {
  await lotdSetUp(role: 'owner');
  await GetStorage().erase(); // personne n'est connecté
  lotdResponder = _server.call;
  PushNotificationService.deferEntryAsk649 = false;
}

/// Ouvre « Ta demande ». [service] null = reprise d'un brouillon (carte « Reprendre »).
Future<_Flow> _guest(
  WidgetTester t, {
  String? service = 'promenade',
  Locale locale = const Locale('fr', 'FR'),
  double width = 393,
  double height = 852,
  Brightness brightness = Brightness.light,
  GlobalKey? shot,
}) async {
  lotdPhone(t, width: width, height: height);
  final c = QuickRequest649Controller(initialService: service)..countryForTests = 'FR';
  final f = _Flow(c);
  c.onPublished = (d) => f.done = d;
  c.sessionApplier = (_) async => true;
  final app = lotdApp(
    QuickRequest649Screen(key: UniqueKey(), initialService: service, controller: c),
    brightness: brightness,
    locale: locale,
  );
  await t.pumpWidget(shot == null ? app : home640Boundary(shot, app));
  await lotdSettle(t);
  return f;
}

Future<void> _tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await lotdSettle(t, frames: 1);
  await t.tap(f);
  await lotdSettle(t, frames: 2);
}

/// Animal + lieu (le « Quand ? » est rempli par chaque test).
Future<void> _fillRest(WidgetTester t) async {
  await _tap(t, _k('need649_animal_chien'));
  await t.enterText(_k('need649_postal'), '75011');
  await lotdSettle(t);
}

Future<void> _primary(WidgetTester t) async {
  await _tap(t, _k('need649_primary'));
  await lotdSettle(t);
}

Future<void> _mail(WidgetTester t) async {
  if (_k('need650_first_name').evaluate().isNotEmpty) {
    await t.enterText(_k('need650_first_name'), 'léa');
  }
  await t.enterText(_k('ef_email_field'), _email);
  await t.pump();
  await _primary(t);
}

Future<void> _code(WidgetTester t) async {
  await t.enterText(find.descendant(of: find.byType(Pinput), matching: find.byType(EditableText)), '123456');
  await lotdSettle(t, frames: 8);
}

Future<void> _finish(WidgetTester t, [QuickRequest649Controller? c]) async {
  c?.emailFirst.dispose();
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 6));
  await t.pump(const Duration(seconds: 1));
}

// ── Formulaire connecté (la référence) ──────────────────────────────────────────────────────────────────────

class _Home extends StatelessWidget {
  const _Home();
  @override
  Widget build(BuildContext context) => Scaffold(
        body: Center(
          child: TextButton(
            key: const Key('home_publish'),
            onPressed: () => Get.to(() => const PublishReservationRequestScreen()),
            child: const Text('Publier une demande'),
          ),
        ),
      );
}

PublishReservationRequestController get _pc => Get.find<PublishReservationRequestController>();

Future<void> _setUpConnected() async {
  await lotdSetUp(role: 'owner');
  resetSupplyCache600();
  clearPublishDraft600();
  await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test', '_id': 'u-test', 'name': 'Camille Essai', 'email': 'camille@example.test',
    'role': 'owner', 'city': 'Zone test', 'currency': 'EUR',
    'location': <String, dynamic>{'type': 'Point', 'coordinates': <double>[-30.0, -35.0], 'city': 'Zone test'},
  });
  lotdResponder = _server.call;
  PublishReservationRequestController.direct661 = true;
  PublishReservationRequestController.contactAfterPublish661 = () async {};
  PublishReservationRequestController.freshFix663 = (_) async => null;
  PublishReservationRequestController.clock663 = () => _clock;
}

/// Ouvre le formulaire connecté sur « Promenade », Rex coché, prix 12 €.
Future<void> _connected(
  WidgetTester t, {
  Locale locale = const Locale('fr', 'FR'),
  double width = 393,
  double height = 852,
}) async {
  lotdPhone(t, width: width, height: height);
  await t.pumpWidget(lotdApp(const _Home(), locale: locale));
  await lotdSettle(t, frames: 1);
  await _tap(t, _k('home_publish'));
  await lotdSettle(t, frames: 4);
  await _tap(t, _k('dates620_service_dog_walking'));
  _pc.budgetController.text = '12';
  _pc.onBudgetChanged('12');
  await lotdSettle(t, frames: 2);
}

/// Publie par le formulaire connecté et rend les champs « créneau » partis dans POST /posts.
Future<Map<String, dynamic>> _connectedSlot(
  WidgetTester t,
  void Function(PublishReservationRequestController c) choose,
) async {
  // Remise à zéro EN COURS de test : accès disque réels (GetStorage) → hors de l'horloge simulée.
  await t.runAsync(_setUpConnected);
  await _connected(t);
  choose(_pc);
  await lotdSettle(t, frames: 2);
  expect(_pc.firstMissingField, isNull, reason: 'formulaire connecté complet');
  await _tap(t, _k('dem661_publish'));
  await lotdSettle(t, frames: 6);
  final sent = lotdRequests.lastWhere((r) => r.method == 'POST' && r.path.endsWith('/posts')).body!;
  expect(sent.containsKey('timeFrom'), isFalse, reason: 'le formulaire connecté n\'envoie pas d\'heure « murale »');
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 1));
  await Get.deleteAll(force: true);
  Get.reset();
  return <String, dynamic>{for (final k in _slotKeys) k: sent[k]};
}

/// Publie par le parcours sans compte (e-mail + code) et rend `slot663` parti dans POST /ad-leads/site.
Future<Map<String, dynamic>> _guestSlot(
  WidgetTester t,
  void Function(QuickRequest649Controller c) choose,
) async {
  await t.runAsync(_setUpGuest);
  final f = await _guest(t);
  await _fillRest(t);
  choose(f.c);
  await lotdSettle(t, frames: 2);
  expect(f.c.firstMissing, isNull, reason: 'formulaire sans compte complet');
  await _primary(t);
  await _mail(t);
  await _code(t);
  expect(f.done?.postId, 'p663', reason: 'demande publiée');
  final body = _site();
  await _finish(t, f.c);
  return Map<String, dynamic>.from(body['slot663'] as Map);
}

// ── D11 : où le texte passe à la ligne ──────────────────────────────────────────────────────────────────────

/// Inter / Poppins embarquées (assets/fonts) sous les noms que google_fonts demande : les largeurs sont celles
/// de l'app, pas celles de la police de test.
Future<void> _loadFonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  const weights = <String, String>{
    'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
  };
  for (final fam in <String, List<String>>{
    'Inter': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Black'],
    'Poppins': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold'],
  }.entries) {
    for (final face in fam.value) {
      final f = File('assets/fonts/${fam.key}-$face.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final name in <String>['${fam.key}_${weights[face]}', '${fam.key}_${weights[face]}italic', fam.key]) {
        await (FontLoader(name)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

/// Les groupes qui ne doivent JAMAIS être coupés dans le texte d'un créneau : l'heure de départ, l'heure de fin
/// AVEC son tiret (« –20 h 45 » : la ligne ne se coupe qu'avant le tiret), la durée.
List<String> _tokens({required DateTime start, required int minutes, required String lang}) {
  final end = start.add(Duration(minutes: minutes));
  return <String>[
    clockText663(start, lang),
    '–$kJoin663${clockText663(end, lang)}',
    durationText663(minutes, lang),
  ];
}

/// Les lignes d'un texte posé dans [width] (police Inter grasse 13,5 : le style du résumé).
List<String> _linesOf(String text, double width, {double size = 13.5}) {
  final tp = TextPainter(
    text: TextSpan(text: text, style: TextStyle(fontFamily: 'Inter', fontSize: size, fontWeight: FontWeight.w700)),
    textDirection: TextDirection.ltr,
  )..layout(maxWidth: width);
  final out = <String>[];
  var offset = 0;
  final n = tp.computeLineMetrics().length;
  for (var i = 0; i < n && offset < text.length; i++) {
    final b = tp.getLineBoundary(TextPosition(offset: offset));
    out.add(text.substring(b.start, b.end));
    offset = b.end;
  }
  tp.dispose();
  return out;
}

/// Le groupe [token] tient-il sur UNE ligne de [lines] ?
bool _whole(List<String> lines, String token) => lines.any((l) => l.contains(token));

/// Largeur d'un texte sur une seule ligne (même style que [_linesOf]).
double _widthOf(String text, {double size = 13.5}) {
  final tp = TextPainter(
    text: TextSpan(text: text, style: TextStyle(fontFamily: 'Inter', fontSize: size, fontWeight: FontWeight.w700)),
    textDirection: TextDirection.ltr,
  )..layout();
  final w = tp.width;
  tp.dispose();
  return w;
}

/// Le résumé le plus étroit de l'app : téléphone de 320 px, marges de l'écran (20 + 20) et du cadre (12 + 12).
const double _kNarrowestRecap = 320 - 40 - 24;

/// La plage d'heures entière (« 19 h 45–20 h 45 »), telle qu'elle est écrite dans le texte.
String _range({required DateTime start, required int minutes, required String lang}) =>
    '${clockText663(start, lang)}$kBreak663–$kJoin663${clockText663(start.add(Duration(minutes: minutes)), lang)}';

/// Sur l'écran : chaque groupe insécable du résumé [recap] tient sur une seule ligne, et rien n'est tronqué.
/// [secondLineWhole] : la ligne « heures · durée (· prix) » tient elle aussi sur UNE ligne.
void _expectNotCut(WidgetTester t, Finder recap, List<String> tokens, String why, {bool secondLineWhole = false}) {
  final para = t.renderObject<RenderParagraph>(find.descendant(of: recap, matching: find.byType(RichText)));
  final text = para.text.toPlainText();
  expect(para.didExceedMaxLines, isFalse, reason: '$why : résumé tronqué « ${_p(text)} »');
  final parts = text.split('\n');
  expect(parts.length, 2, reason: '$why : le jour sur sa ligne, puis les heures « ${_p(text)} »');
  tokens = <String>[...tokens, if (secondLineWhole) parts[1]];
  for (final tok in tokens) {
    final i = text.indexOf(tok);
    expect(i, greaterThanOrEqualTo(0), reason: '$why : « ${_p(tok)} » absent de « ${_p(text)} »');
    final tops = para
        .getBoxesForSelection(TextSelection(baseOffset: i, extentOffset: i + tok.length))
        .map((b) => b.top.round())
        .toSet();
    expect(tops.length, 1, reason: '$why : « ${_p(tok)} » coupé sur ${tops.length} lignes dans « ${_p(text)} »');
  }
}

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  setUp(() async {
    _server = _Server();
    _clock = _today(14, 53, 3);
    QuickRequest649Controller.clock663 = () => _clock;
    QuickRequest649Controller.walkSlot663 = true;
    await _setUpGuest();
  });

  tearDown(() async {
    QuickRequest649Controller.clock663 = DateTime.now;
    QuickRequest649Controller.walkSlot663 = true;
    PublishReservationRequestController.freshFix663 = null;
    PublishReservationRequestController.clock663 = DateTime.now;
    PushNotificationService.deferEntryAsk649 = false;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  // ── Règles pures du parcours sans compte ──────────────────────────────────────────────────────────────────
  group('règles pures', () {
    final d = DateTime(2026, 12, 13);

    test('corps de POST /ad-leads/site : une promenade porte le créneau du formulaire connecté', () {
      final start = DateTime(2026, 12, 13, 10, 30);
      final b = body649(
        email: _email, emailProof: 'p', service: 'promenade', animal: 'chien', start: d, end: d,
        postal: '75011', country: 'FR', lang: 'fr', walkStart: start, walkMinutes: 90,
      );
      expect(b['slot663'], walkSlotWire663(start: start, minutes: 90));
      expect((b['slot663'] as Map).keys.toList(), _slotKeys);
      expect(b['walkDurationMinutes'], 90);
      expect(b['tzOffsetMinutes'], start.timeZoneOffset.inMinutes);
      // Repli pour un serveur pas encore à jour : un jour + l'heure du lieu.
      expect(b['startDate'], '2026-12-13');
      expect(b['endDate'], '2026-12-13');
      expect(b['timeFrom'], '10:30');
      expect(b['timeTo'], '12:00');
    });

    test('promenade qui franchit minuit : jour de fin LOCAL dans `slot663`, pas de `timeTo` de repli', () {
      final start = DateTime(2026, 12, 12, 23, 30);
      final b = body649(
        email: _email, emailProof: 'p', service: 'promenade', animal: 'chien',
        start: DateTime(2026, 12, 12), end: DateTime(2026, 12, 12),
        postal: '75011', country: 'FR', lang: 'fr', walkStart: start, walkMinutes: 60,
      );
      final slot = b['slot663'] as Map;
      expect(slot['startDay'], '2026-12-12');
      expect(slot['endDay'], '2026-12-13');
      expect(b['endDate'], '2026-12-12', reason: 'une seule promenade, un seul jour');
      expect(b['timeFrom'], '23:30');
      expect(b.containsKey('timeTo'), isFalse);
      // Sans l'heure de repli (2e envoi après un refus du serveur) : l'instant réel reste.
      final b2 = body649(
        email: _email, emailProof: 'p', service: 'promenade', animal: 'chien',
        start: DateTime(2026, 12, 12), end: DateTime(2026, 12, 12),
        postal: '75011', country: 'FR', lang: 'fr', walkStart: start, walkMinutes: 60, legacyHour: false,
      );
      expect(b2.containsKey('timeFrom'), isFalse);
      expect(b2['slot663'], slot);
    });

    test('garde, garde à la journée, visites : rien de plus qu\'avant, même si une heure traîne', () {
      for (final svc in <String>['garde', 'journee', 'visites']) {
        final b = body649(
          email: _email, emailProof: 'p', service: svc, animal: 'chat', start: d, end: d.add(const Duration(days: 3)),
          postal: '75011', country: 'FR', lang: 'fr', walkStart: DateTime(2026, 12, 13, 10, 30), walkMinutes: 60,
        );
        for (final k in <String>['slot663', 'walkDurationMinutes', 'tzOffsetMinutes', 'timeFrom', 'timeTo']) {
          expect(b.containsKey(k), isFalse, reason: '$svc $k');
        }
        expect(b['startDate'], '2026-12-13');
        expect(b['endDate'], '2026-12-16');
      }
    });

    test('oublis : l\'heure de départ après le jour, avant le lieu ; sans jour, c\'est le jour', () {
      final n = DateTime(2026, 12, 12, 14, 53, 3);
      expect(walkIssue663(null, n), 'walkTime');
      expect(walkIssue663(DateTime(2026, 12, 12, 14, 52), n), 'walkPast');
      expect(walkIssue663(DateTime(2026, 12, 12, 14, 54), n), '');
      expect(withWalkIssue663(<String>['animal', 'postal'], 'walkTime'), <String>['animal', 'walkTime', 'postal']);
      expect(withWalkIssue663(<String>[], 'walkPast'), <String>['walkPast']);
      expect(withWalkIssue663(<String>['dates', 'postal'], 'walkTime'), <String>['dates', 'postal']);
      expect(withWalkIssue663(<String>['postal'], ''), <String>['postal']);
    });

    test('brouillon : heure et durée gardées avec le jour ; illisible ou sans jour → écarté', () {
      final now = DateTime(2026, 12, 12, 15);
      Map<String, dynamic> raw(Map<String, dynamic> more) => <String, dynamic>{
            'ts': now.millisecondsSinceEpoch, 'service': 'promenade', 'animal': 'chien', 'postal': '75011', ...more,
          };
      final ok = readDraft650(raw(<String, dynamic>{
        'start': '2026-12-13', 'end': '2026-12-13', 'walkStart': 'at', 'walkHm': 630, 'walkMin': 90,
      }), now)!;
      expect(ok['walkStart'], 'at');
      expect(ok['walkHm'], 630);
      expect(ok['walkMin'], 90);
      // Jour passé : le jour n'est pas repris, l'heure non plus (la durée reste).
      final old = readDraft650(raw(<String, dynamic>{
        'start': '2026-12-11', 'end': '2026-12-11', 'walkStart': 'asap', 'walkHm': 630, 'walkMin': 120,
      }), now)!;
      expect(old.containsKey('start'), isFalse);
      expect(old.containsKey('walkStart'), isFalse);
      expect(old.containsKey('walkHm'), isFalse);
      expect(old['walkMin'], 120);
      // Valeurs illisibles.
      final bad = readDraft650(raw(<String, dynamic>{
        'start': '2026-12-13', 'end': '2026-12-13', 'walkStart': 'bientot', 'walkHm': 2000, 'walkMin': 50,
      }), now)!;
      expect(bad.containsKey('walkStart'), isFalse);
      expect(bad.containsKey('walkHm'), isFalse);
      expect(bad.containsKey('walkMin'), isFalse);
      // Le service et la durée proposée d'office ne font pas un brouillon à reprendre.
      expect(
          readDraft650(<String, dynamic>{'ts': now.millisecondsSinceEpoch, 'service': 'promenade', 'walkMin': 60}, now),
          isNull);
    });

    test('brouillon du formulaire complet (chemin Google / Apple) : heure et durée suivent', () {
      final dr = draft649(
        service: 'promenade', animal: 'chien', start: d, end: d, postal: '75011',
        walkMode: 'at', walkHm: 630, walkMinutes: 90,
      );
      expect(dr['serviceType'], 'dog_walking');
      expect(dr['duration'], '90');
      expect(dr['walkStart663'], 'at');
      expect(dr['startTime'], '10:30');
      final garde = draft649(
        service: 'garde', animal: 'chien', start: d, end: d, postal: '75011',
        walkMode: 'at', walkHm: 630, walkMinutes: 90,
      );
      expect(garde.containsKey('duration'), isFalse);
      expect(garde.containsKey('startTime'), isFalse);
    });
  });

  // ── G5 : les trois blocs ──────────────────────────────────────────────────────────────────────────────────
  group('G5 — promenade sans compte : les trois blocs du formulaire connecté', () {
    testWidgets('promenade : Jour / Heure de départ / Durée, plus le seul « Choisis le jour »', (t) async {
      final f = await _guest(t);
      expect(_k('form663_walk_when'), findsOneWidget);
      expect(_k('form663_block_day'), findsOneWidget);
      expect(_k('form663_block_start'), findsOneWidget);
      expect(_k('form663_block_duration'), findsOneWidget);
      expect(_k('need649_dates'), findsNothing, reason: 'l\'ancien « Choisis le jour » n\'est plus là');
      for (final k in <String>['form663_today', 'form663_tomorrow', 'dem661_day_start']) {
        expect(_k(k), findsOneWidget, reason: k);
      }
      // Les heures viennent après le jour ; les 7 durées du formulaire connecté, 1 h proposée.
      expect(_k('form663_asap'), findsNothing);
      for (final m in <String>['30', '60', '90', '120', '180', '240', '300']) {
        expect(_k('dem661_walk_$m'), findsOneWidget, reason: m);
      }
      expect(f.c.walkMinutes663.value, 60);
      await _tap(t, _k('form663_today'));
      for (final k in <String>['form663_asap', 'form663_in30', 'form663_pick_time']) {
        expect(_k(k), findsOneWidget, reason: k);
      }
      expect(_txt("Aujourd'hui, ${longDate663(_today(0, 0), 'fr')}"), findsOneWidget,
          reason: 'la date complète est visible');
      expect(_txt('Dans 30 min · 15 h 25'), findsOneWidget, reason: 'l\'heure obtenue est écrite');
      await _tap(t, _k('form663_tomorrow'));
      expect(_k('form663_asap'), findsNothing, reason: 'demain : on choisit une heure');
      expect(_k('form663_pick_time'), findsOneWidget);
      expect(t.takeException(), isNull);
      await _finish(t, f.c);
    });

    for (final svc in <String>['garde', 'journee', 'visites']) {
      testWidgets('$svc : le choix de jours d\'avant, sans heure ni durée', (t) async {
        final f = await _guest(t, service: svc);
        expect(_k('need649_dates'), findsOneWidget);
        expect(_k('form663_walk_when'), findsNothing);
        await _finish(t, f.c);
      });
    }

    testWidgets('passer de « Garde » à « Promenade » sur l\'écran : les trois blocs arrivent, la période devient un jour',
        (t) async {
      final f = await _guest(t, service: 'garde');
      f.c.setDates(_today(0, 0).add(const Duration(days: 2)), _today(0, 0).add(const Duration(days: 5)));
      await lotdSettle(t);
      await _tap(t, _k('need649_chip_promenade'));
      expect(_k('form663_walk_when'), findsOneWidget);
      expect(f.c.end.value, f.c.start.value);
      expect(f.c.walkIssueNow663, 'walkTime', reason: 'le jour est gardé, l\'heure est demandée');
      await _tap(t, _k('need649_chip_garde'));
      expect(_k('need649_dates'), findsOneWidget);
      expect(f.c.firstMissing, isNot('walkTime'));
      await _finish(t, f.c);
    });

    testWidgets('« Publier » sans heure : rien ne part, le bloc est marqué, « Encore 1 chose : l\'heure de départ »',
        (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_tomorrow'));
      expect(f.c.missingNow, <String>['walkTime']);
      await _primary(t);
      expect(f.c.phase.value, QuickPhase649.form);
      expect(_k('form663_time_required_msg'), findsOneWidget);
      expect(find.textContaining("l'heure de départ"), findsWidgets);
      expect(_calls('/auth/email-first/send'), isEmpty);
      expect(_calls('/ad-leads/site'), isEmpty);
      f.c.setWalkTime663(10, 30);
      await lotdSettle(t);
      expect(f.c.missingNow, isEmpty);
      expect(_k('form663_time_required_msg'), findsNothing);
      await _finish(t, f.c);
    });

    testWidgets('heure déjà passée choisie aujourd\'hui : correction tout de suite, en un appui', (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_today'));
      f.c.setWalkTime663(14, 52); // le cas du 12/12 : une minute avant « maintenant »
      await lotdSettle(t);
      expect(f.c.missingNow, <String>['walkPast']);
      expect(_k('form663_past'), findsOneWidget);
      expect(_txt('Dès que possible · 15 h 10'), findsOneWidget);
      await _primary(t);
      expect(f.c.phase.value, QuickPhase649.form, reason: 'un départ passé ne part jamais');
      expect(_calls('/auth/email-first/send'), isEmpty);
      await _tap(t, _k('form663_past_asap'));
      expect(f.c.walkStart663.value, 'asap');
      expect(f.c.missingNow, isEmpty);
      expect(_k('form663_past'), findsNothing);
      await _finish(t, f.c);
    });
  });

  // ── G5 : résumé + demande envoyée ─────────────────────────────────────────────────────────────────────────
  group('G5 — résumé du créneau et demande envoyée après l\'inscription', () {
    testWidgets('aujourd\'hui + « Dans 30 min » + 1 h : résumé au-dessus du bouton, e-mail + code, demande publiée',
        (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      expect(_k('need663_recap'), findsNothing, reason: 'pas de résumé tant que le « Quand ? » manque');
      await _tap(t, _k('form663_today'));
      await _tap(t, _k('form663_in30'));
      expect(_k('form663_lead'), findsOneWidget, reason: 'délai avant le départ, distinct de la durée');
      expect(_txt('Départ dans 32 min'), findsOneWidget);
      final recap = _k('need663_recap');
      expect(recap, findsOneWidget);
      final txt = t.widget<Text>(find.descendant(of: recap, matching: find.byType(Text))).data!;
      expect(_p(txt), "Aujourd'hui, ${longDate663(_today(0, 0), 'fr')}\n15 h 25–16 h 25 · 1 h",
          reason: 'le créneau exact, comme le formulaire connecté : le jour, puis les heures et la durée');
      // Le résumé est juste au-dessus du bouton qui publie.
      expect(t.getBottomLeft(recap).dy, lessThanOrEqualTo(t.getTopLeft(_k('need649_primary')).dy));

      await _primary(t);
      expect(f.c.phase.value, QuickPhase649.account);
      expect(_calls('/ad-leads/site'), isEmpty);
      await _mail(t);
      expect(find.byType(Pinput), findsOneWidget);
      await _code(t);

      final b = _site();
      expect(_calls('/ad-leads/site').length, 1);
      expect(b['service'], 'promenade');
      expect(b['emailProof'], 'proof-663');
      expect(b['slot663'], walkSlotWire663(start: _today(15, 25), minutes: 60));
      final slot = b['slot663'] as Map;
      expect(DateTime.parse(slot['startDate'] as String), _today(15, 25).toUtc(), reason: 'instant réel');
      expect(DateTime.parse(slot['endDate'] as String), _today(16, 25).toUtc());
      expect(slot['dayOnly'], isFalse);
      expect(slot['walkDurationMinutes'], 60);
      expect(slot['startDay'], day649(_today(0, 0)));
      expect(b['walkDurationMinutes'], 60);
      expect(b['tzOffsetMinutes'], _today(15, 25).timeZoneOffset.inMinutes);
      expect(b['startDate'], day649(_today(0, 0)));
      expect(b['timeFrom'], '15:25');
      expect(b['timeTo'], '16:25');
      expect(f.done?.postId, 'p663');
      expect(QuickRequest649Controller.storedDraft650(), isNull, reason: 'brouillon oublié une fois publiée');
      // 668 — « Réserver » repart de la même promenade.
      final wish = f.done!.near!.wish;
      expect(wish.providerRole, 'walker');
      expect(wish.startDate, _today(0, 0));
      expect(wish.startTime, const TimeOfDay(hour: 15, minute: 25));
      expect(wish.walkMinutes, 60);
      expect(t.takeException(), isNull);
      await _finish(t, f.c);
    });

    // LA preuve demandée : même créneau envoyé par les deux formulaires, rejoués l'un après l'autre.
    final cases = <String, ({DateTime clock, void Function(PublishReservationRequestController) pc, void Function(QuickRequest649Controller) qc})>{
      'aujourd\'hui + « Dans 30 min » + 1 h': (
        clock: _today(14, 53, 3),
        pc: (c) {
          c.pickWalkDay663(0);
          c.selectWalkStart663('in30');
        },
        qc: (c) {
          c.pickWalkDay663(0);
          c.selectWalkStart663('in30');
        },
      ),
      'demain 10 h 30 + 1 h 30': (
        clock: _today(14, 53, 3),
        pc: (c) {
          c.pickWalkDay663(1);
          c.setWalkTime663(const TimeOfDay(hour: 10, minute: 30));
          c.selectDuration('90');
        },
        qc: (c) {
          c.pickWalkDay663(1);
          c.setWalkTime663(10, 30);
          c.setWalkMinutes663(90);
        },
      ),
      '« Dès que possible » à 23 h 50 (départ le lendemain 0 h 05) + 30 min': (
        clock: _today(23, 50),
        pc: (c) {
          c.pickWalkDay663(0);
          c.selectWalkStart663('asap');
          c.selectDuration('30');
        },
        qc: (c) {
          c.pickWalkDay663(0);
          c.selectWalkStart663('asap');
          c.setWalkMinutes663(30);
        },
      ),
      'aujourd\'hui 23 h 30 + 1 h (la promenade passe minuit)': (
        clock: _today(14, 53, 3),
        pc: (c) {
          c.pickWalkDay663(0);
          c.setWalkTime663(const TimeOfDay(hour: 23, minute: 30));
        },
        qc: (c) {
          c.pickWalkDay663(0);
          c.setWalkTime663(23, 30);
        },
      ),
      'date du calendrier (dans 6 jours) 9 h + 2 h': (
        clock: _today(14, 53, 3),
        pc: (c) {
          c.setWalkDate663(_today(0, 0).add(const Duration(days: 6)));
          c.setWalkTime663(const TimeOfDay(hour: 9, minute: 0));
          c.selectDuration('120');
        },
        qc: (c) {
          c.setWalkDate663(_today(0, 0).add(const Duration(days: 6)));
          c.setWalkTime663(9, 0);
          c.setWalkMinutes663(120);
        },
      ),
    };
    cases.forEach((name, k) {
      testWidgets('charge utile IDENTIQUE au formulaire connecté — $name', (t) async {
        _clock = k.clock;
        final connected = await _connectedSlot(t, k.pc);
        final guest = await _guestSlot(t, k.qc);
        expect(guest, connected, reason: 'mêmes champs, mêmes valeurs');
        expect(guest.keys.toSet(), _slotKeys.toSet());
        expect(guest['dayOnly'], isFalse);
        expect((guest['startDate'] as String).endsWith('Z'), isTrue, reason: 'instant réel (UTC)');
        expect(guest['walkDurationMinutes'], isA<int>());
      });
    });

    testWidgets('résumé aussi sur la dernière étape (boîte déjà confirmée), jamais clavier ouvert', (t) async {
      _server.site.add(<String, dynamic>{'__status': 500, 'error': 'panne'});
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_tomorrow'));
      f.c.setWalkTime663(10, 30);
      await lotdSettle(t);
      await _primary(t);
      expect(_k('need663_recap'), findsNothing, reason: 'étape e-mail : la place est à la saisie');
      await _mail(t);
      await _code(t); // 1er envoi : panne → on reste sur l'étape compte, boîte confirmée
      expect(f.c.phase.value, QuickPhase649.account);
      expect(f.c.emailFirst.phase.value, EmailGatePhase.done);
      expect(_k('need649_publish_error'), findsOneWidget);
      final recap = _k('need663_recap');
      expect(recap, findsOneWidget, reason: 'le créneau au-dessus du bouton qui publie');
      expect(_p(t.widget<Text>(find.descendant(of: recap, matching: find.byType(Text))).data!),
          endsWith('10 h 30–11 h 30 · 1 h'));
      // Clavier ouvert : il s'efface.
      t.view.viewInsets = const FakeViewPadding(bottom: 300);
      addTearDown(t.view.resetViewInsets);
      await lotdSettle(t);
      expect(_k('need663_recap'), findsNothing);
      t.view.resetViewInsets();
      await lotdSettle(t);
      // « Réessayer » : la même demande repart, saisie intacte.
      await _primary(t);
      expect(_calls('/ad-leads/site').length, 2);
      expect(_site(1)['slot663'], _site(0)['slot663']);
      expect(f.done?.postId, 'p663');
      await _finish(t, f.c);
    });
  });

  // ── G5 : brouillon pendant l'inscription ──────────────────────────────────────────────────────────────────
  group('G5 — le brouillon gardé pendant l\'inscription conserve l\'heure et la durée', () {
    testWidgets('code envoyé puis app fermée : retour sur l\'écran du code, la demande part avec l\'heure et la durée',
        (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_tomorrow'));
      f.c.setWalkTime663(10, 30);
      await _tap(t, _k('dem661_walk_90'));
      expect(f.c.walkMinutes663.value, 90);
      await _primary(t);
      await _mail(t);
      expect(QuickRequest649Controller.hasPendingCode650(), isTrue);
      final raw = GetStorage().read(QuickRequest649Controller.draftStorageKey) as Map;
      expect(raw['walkStart'], 'at');
      expect(raw['walkHm'], 10 * 60 + 30);
      expect(raw['walkMin'], 90);
      f.c.emailFirst.dispose();

      // L'app est rouverte (carte « Reprendre ») 10 minutes plus tard.
      _clock = _clock.add(const Duration(minutes: 10));
      final g = await _guest(t, service: null);
      expect(g.c.service.value, 'promenade');
      expect(g.c.walkStart663.value, 'at');
      expect(g.c.walkHm663.value, 10 * 60 + 30);
      expect(g.c.walkMinutes663.value, 90);
      expect(g.c.firstMissing, isNull);
      expect(g.c.phase.value, QuickPhase649.account);
      expect(find.byType(Pinput), findsOneWidget, reason: 'retour direct sur l\'écran du code');
      await _code(t);
      final tomorrow = _today(10, 30).add(const Duration(days: 1));
      expect(_site()['slot663'],
          walkSlotWire663(start: DateTime(tomorrow.year, tomorrow.month, tomorrow.day, 10, 30), minutes: 90));
      expect(g.done?.postId, 'p663');
      await _finish(t, g.c);
    });

    testWidgets('« Dès que possible » repris plus tard : recalculé sur l\'heure présente', (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_today'));
      await _tap(t, _k('form663_asap'));
      expect(f.c.walkStartAt663, _today(15, 10));
      f.c.emailFirst.dispose();
      _clock = _today(15, 31, 20);
      final g = await _guest(t, service: null);
      expect(g.c.walkStart663.value, 'asap');
      expect(g.c.walkStartAt663, _today(15, 50));
      expect(g.c.firstMissing, isNull);
      expect(_k('form663_past'), findsNothing);
      await _finish(t, g.c);
    });

    testWidgets('heure choisie passée à la réouverture : on reste sur le formulaire, la correction est affichée',
        (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_today'));
      f.c.setWalkTime663(15, 0);
      await lotdSettle(t);
      await _primary(t);
      await _mail(t); // code envoyé
      f.c.emailFirst.dispose();
      _clock = _today(15, 20); // l'app est rouverte après l'heure choisie
      final g = await _guest(t, service: null);
      expect(g.c.phase.value, QuickPhase649.form, reason: 'pas de retour sur le code avec un départ passé');
      expect(g.c.firstMissing, 'walkPast');
      expect(g.c.pastError663.value, isTrue);
      expect(_k('form663_past'), findsOneWidget);
      expect(_txt('Dès que possible · 15 h 35'), findsOneWidget);
      expect(_calls('/ad-leads/site'), isEmpty);
      await _finish(t, g.c);
    });
  });

  // ── G5 : le départ passe pendant l'inscription ────────────────────────────────────────────────────────────
  group('G5 — départ passé entre-temps : jamais en silence', () {
    testWidgets('l\'heure passe pendant l\'inscription : rien ne part, correction en un appui, puis publication directe',
        (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_today'));
      f.c.setWalkTime663(15, 0);
      await lotdSettle(t);
      await _tap(t, _k('dem661_walk_90'));
      expect(f.c.missingNow, isEmpty, reason: '15 h est à venir à 14 h 53');
      await _primary(t);
      await _mail(t);
      expect(find.byType(Pinput), findsOneWidget);

      _clock = _today(15, 5); // l'inscription a duré : 15 h est passé
      await _code(t);
      expect(_calls('/ad-leads/site'), isEmpty, reason: 'un départ passé ne part jamais');
      expect(f.c.phase.value, QuickPhase649.form, reason: 'retour au formulaire');
      expect(f.c.pastError663.value, isTrue);
      expect(_k('form663_past'), findsOneWidget, reason: 'la correction est affichée');
      expect(_txt('Dès que possible · 15 h 20'), findsOneWidget);
      expect(find.textContaining('une heure à venir'), findsWidgets, reason: 'le rappel au-dessus du bouton');
      // Rien n'est perdu.
      expect(f.c.animal.value, 'chien');
      expect(f.c.postalController.text, '75011');
      expect(f.c.walkMinutes663.value, 90);
      expect(f.c.emailFirst.hasProofFor(_email), isTrue, reason: 'la boîte reste confirmée');

      await _tap(t, _k('form663_past_asap')); // UN appui
      expect(f.c.walkStart663.value, 'asap');
      expect(f.c.missingNow, isEmpty);
      await _primary(t); // « Publier ma demande » : part tout de suite, sans nouveau code
      expect(_calls('/auth/email-first/send').length, 1, reason: 'aucun nouveau code');
      expect(_calls('/ad-leads/site').length, 1);
      expect(_site()['slot663'], walkSlotWire663(start: _today(15, 20), minutes: 90));
      expect(f.done?.postId, 'p663');
      expect(t.takeException(), isNull);
      await _finish(t, f.c);
    });

    testWidgets('« Dans 30 min » choisi avant l\'inscription : recalculé à l\'envoi, jamais passé', (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_today'));
      await _tap(t, _k('form663_in30'));
      await _primary(t);
      await _mail(t);
      _clock = _today(15, 40, 10); // 47 minutes plus tard : l'ancien « 15 h 25 » serait passé
      await _code(t);
      expect(_calls('/ad-leads/site').length, 1);
      expect(_site()['slot663'], walkSlotWire663(start: _today(16, 10), minutes: 60));
      expect(f.done?.postId, 'p663');
      await _finish(t, f.c);
    });

    testWidgets('refus du serveur START_IN_PAST, départ vraiment proche : saisie gardée, correction affichée',
        (t) async {
      _server.site.add(<String, dynamic>{'__status': 400, 'code': 'START_IN_PAST', 'error': 'passée'});
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_today'));
      f.c.setWalkTime663(14, 54); // dans moins d'une minute : l'horloge du serveur est en avance
      await lotdSettle(t);
      await _primary(t);
      await _mail(t);
      await _code(t);
      expect(_calls('/ad-leads/site').length, 1, reason: 'pas de renvoi automatique : le départ est vraiment là');
      expect(f.c.phase.value, QuickPhase649.form);
      expect(_k('form663_past'), findsOneWidget);
      expect(f.c.walkHm663.value, 14 * 60 + 54, reason: 'saisie conservée');
      expect(f.c.animal.value, 'chien');
      expect(QuickRequest649Controller.storedDraft650(), isNotNull, reason: 'brouillon gardé');
      await _tap(t, _k('form663_past_asap'));
      await _primary(t);
      expect(_calls('/ad-leads/site').length, 2);
      expect(f.done?.postId, 'p663');
      await _finish(t, f.c);
    });

    testWidgets('refus START_IN_PAST alors que le téléphone voit le départ demain : UN renvoi sans l\'heure de repli',
        (t) async {
      _server.site.add(<String, dynamic>{'__status': 400, 'code': 'START_IN_PAST', 'error': 'passée'});
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_tomorrow'));
      f.c.setWalkTime663(9, 0);
      await lotdSettle(t);
      await _primary(t);
      await _mail(t);
      await _code(t);
      expect(_calls('/ad-leads/site').length, 2);
      expect(_site(0)['timeFrom'], '09:00');
      expect(_site(1).containsKey('timeFrom'), isFalse, reason: 'l\'heure « murale » de repli n\'est plus envoyée');
      expect(_site(1)['slot663'], _site(0)['slot663'], reason: 'l\'instant réel, lui, reste');
      expect(f.done?.postId, 'p663');
      expect(_k('form663_past'), findsNothing, reason: 'jamais de faux « heure passée »');
      await _finish(t, f.c);
    });

    testWidgets('deux refus de suite : pas de boucle, formulaire avec la correction', (t) async {
      _server.site
        ..add(<String, dynamic>{'__status': 400, 'code': 'START_IN_PAST', 'error': 'passée'})
        ..add(<String, dynamic>{'__status': 400, 'code': 'START_IN_PAST', 'error': 'passée'});
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_tomorrow'));
      f.c.setWalkTime663(9, 0);
      await lotdSettle(t);
      await _primary(t);
      await _mail(t);
      await _code(t);
      expect(_calls('/ad-leads/site').length, 2, reason: 'un seul renvoi automatique');
      expect(f.c.phase.value, QuickPhase649.form);
      expect(_k('form663_past'), findsOneWidget);
      expect(f.done, isNull);
      await _finish(t, f.c);
    });
  });

  // ── Saisie gardée, double appui ───────────────────────────────────────────────────────────────────────────
  group('saisie conservée et double appui', () {
    testWidgets('retour arrière depuis l\'étape compte : jour, heure et durée sont toujours là', (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_today'));
      await _tap(t, _k('form663_in30'));
      await _tap(t, _k('dem661_walk_120'));
      await _primary(t);
      expect(f.c.phase.value, QuickPhase649.account);
      await _tap(t, _k('need649_back'));
      expect(f.c.phase.value, QuickPhase649.form);
      expect(f.c.walkStart663.value, 'in30');
      expect(f.c.walkMinutes663.value, 120);
      expect(f.c.walkDayKind663, 'today');
      expect(_k('form663_lead'), findsOneWidget);
      expect(_p(t.widget<Text>(find.descendant(of: _k('need663_recap'), matching: find.byType(Text))).data!),
          endsWith('15 h 25–17 h 25 · 2 h'));
      await _finish(t, f.c);
    });

    testWidgets('double appui sur l\'envoi : une seule demande', (t) async {
      final f = await _guest(t);
      await _fillRest(t);
      await _tap(t, _k('form663_tomorrow'));
      f.c.setWalkTime663(10, 30);
      await lotdSettle(t);
      await _primary(t);
      await _mail(t);
      // La preuve est obtenue « à la main » pour tenir l'envoi : deux appels coup sur coup.
      f.c.emailFirst.adoptProof(email: _email, proof: 'proof-663', ttlSeconds: 3600);
      await t.pump();
      final a = f.c.publish();
      final b = f.c.publish();
      await t.pump();
      expect(_k('need649_primary'), findsNothing, reason: 'pendant l\'envoi, plus de bouton à toucher');
      await a;
      await b;
      await lotdSettle(t, frames: 6);
      expect(_calls('/ad-leads/site').length, 1, reason: 'jamais de 2e demande');
      expect(f.done?.postId, 'p663');
      await _finish(t, f.c);
    });
  });

  // ── Coupe-circuit ─────────────────────────────────────────────────────────────────────────────────────────
  testWidgets('coupe-circuit WALK_SLOT_663=false : le seul choix du jour revient, rien de plus n\'est envoyé',
      (t) async {
    QuickRequest649Controller.walkSlot663 = false;
    final f = await _guest(t);
    expect(_k('form663_walk_when'), findsNothing);
    expect(_k('need649_dates'), findsOneWidget);
    await _fillRest(t);
    f.c.setDates(_today(0, 0).add(const Duration(days: 1)), _today(0, 0).add(const Duration(days: 1)));
    await lotdSettle(t);
    expect(f.c.firstMissing, isNull);
    await _primary(t);
    await _mail(t);
    await _code(t);
    final b = _site();
    for (final k in <String>['slot663', 'walkDurationMinutes', 'timeFrom', 'timeTo']) {
      expect(b.containsKey(k), isFalse, reason: k);
    }
    await _finish(t, f.c);
  });

  // ── 9 langues, petit écran, gros texte, sombre ────────────────────────────────────────────────────────────
  group('rendu', () {
    for (final l in _langs) {
      testWidgets('$l : 320 px, texte ×1,5 — blocs, correction et résumé sans débordement ni clé brute', (t) async {
        t.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        final f = await _guest(t, locale: _locales[l]!, width: 320, height: 568);
        await _fillRest(t);
        await _tap(t, _k('form663_today'));
        f.c.setWalkTime663(14, 0); // passé : la correction s'affiche
        await lotdSettle(t);
        await t.ensureVisible(_k('form663_past'));
        await lotdSettle(t, frames: 2);
        expect(t.takeException(), isNull, reason: 'aucun débordement, correction affichée ($l)');
        await _tap(t, _k('form663_past_asap'));
        await _tap(t, _k('dem661_walk_300'));
        expect(_k('need663_recap'), findsOneWidget);
        await t.ensureVisible(_k('form663_block_duration'));
        await lotdSettle(t, frames: 2);
        expect(t.takeException(), isNull, reason: 'aucun débordement, résumé affiché ($l)');
        final raw = <String>[];
        for (final e in find.byType(Text, skipOffstage: false).evaluate()) {
          final w = e.widget as Text;
          final v = (w.data ?? w.textSpan?.toPlainText() ?? '').trim();
          if (v.contains('form663_') || v.contains('need663_')) raw.add(v);
        }
        expect(raw, isEmpty, reason: 'clé brute ($l)');
        await _finish(t, f.c);
      });
    }

    testWidgets('mode sombre : le formulaire promenade se construit', (t) async {
      final f = await _guest(t, brightness: Brightness.dark);
      await _fillRest(t);
      await _tap(t, _k('form663_today'));
      await _tap(t, _k('form663_asap'));
      expect(_k('form663_asap_hint'), findsOneWidget);
      expect(_k('need663_recap'), findsOneWidget);
      expect(t.takeException(), isNull);
      await _finish(t, f.c);
    });
  });

  // ── D11 : jamais coupé au milieu d'une heure ──────────────────────────────────────────────────────────────
  group('D11 — le résumé ne se coupe jamais au milieu d\'une heure', () {
    setUpAll(_loadFonts);

    test('caractères invisibles : largeur nulle avec les vraies polices (Inter, Poppins)', () {
      double w(String s, String fam) {
        final tp = TextPainter(
          text: TextSpan(text: s, style: TextStyle(fontFamily: fam, fontSize: 20, fontWeight: FontWeight.w700)),
          textDirection: TextDirection.ltr,
        )..layout();
        final r = tp.width;
        tp.dispose();
        return r;
      }

      for (final fam in <String>['Inter', 'Poppins']) {
        expect(w('45$kBreak663–${kJoin663}20', fam), w('45–20', fam),
            reason: '$fam : les deux signes invisibles ne prennent aucune place');
        expect(w('19${kNbsp663}h${kNbsp663}45', fam), w('19 h 45', fam),
            reason: '$fam : l\'espace insécable a la largeur d\'une espace');
      }
    });

    test('toutes les largeurs de 110 à 420 px, 9 langues : aucune heure ni durée coupée, coupure avant le tiret', () {
      final now = DateTime(2026, 12, 12, 19, 10, 40);
      final starts = <DateTime>[
        DateTime(2026, 12, 12, 19, 45), // le cas de la capture sim/016
        DateTime(2026, 12, 12, 23, 30), // passe minuit : « (dim. 13 déc.) »
        DateTime(2026, 12, 13, 10, 30),
        DateTime(2026, 12, 16, 9, 0),
      ];
      var cutBefore = 0;
      var checked = 0;
      var widest = 0.0;
      var widestWhat = '';
      for (final l in _langs) {
        for (final s in starts) {
          for (final minutes in <int>[60, 90]) {
            final txt = '${slotText663(start: s, durationMinutes: minutes, now: now, lang: l)} · 6 €';
            final par = RegExp(r'\([^)]*\)').firstMatch(txt)?.group(0);
            final tokens = <String>[..._tokens(start: s, minutes: minutes, lang: l), if (par != null) par];
            final widths = <String, double>{for (final tok in tokens) tok: _widthOf(tok)};
            for (final e in widths.entries) {
              if (e.value > widest) {
                widest = e.value;
                widestWhat = '$l « ${_p(e.key)} »';
              }
            }
            for (var w = 110.0; w <= 420; w += 1) {
              final lines = _linesOf(txt, w);
              for (final tok in tokens) {
                // Un groupe plus large que le cadre ne peut tenir sur aucune ligne : hors sujet (voir plus bas, ce
                // cas n'existe pas dans l'app).
                if (widths[tok]! > w) continue;
                checked++;
                expect(_whole(lines, tok), isTrue,
                    reason: '$l, $w px : « ${_p(tok)} » coupé dans ${lines.map(_p).toList()}');
              }
              // Jamais de tiret laissé en fin de ligne : la coupure se fait AVANT le tiret.
              expect(lines.any((x) => _p(x).trimRight().endsWith('–')), isFalse,
                  reason: '$l, $w px : tiret en fin de ligne dans ${lines.map(_p).toList()}');
              // Témoin : l'ancien texte (espaces ordinaires), lui, se coupait dans une heure.
              final old = _linesOf(_p(txt), w);
              if (tokens.any((tok) => widths[tok]! <= w && !_whole(old, _p(tok)))) cutBefore++;
            }
          }
        }
      }
      expect(checked, greaterThan(50000));
      expect(cutBefore, greaterThan(0), reason: 'le témoin doit voir le défaut d\'avant, sinon ce test ne prouve rien');
      // La garantie est complète pour l'app : même le groupe le plus large (une heure en coréen, police de test à
      // chasse fixe = le pire cas) tient dans le résumé le plus étroit (téléphone de 320 px) — et dans un cadre
      // deux fois plus étroit encore (carte, colonne d'un autre écran).
      expect(widest, lessThan(_kNarrowestRecap / 2), reason: 'le plus large : $widestWhat = $widest px');
      // ignore: avoid_print
      print('D11 : $checked contrôles, $cutBefore textes coupés AVANT, 0 après ; groupe le plus large : '
          '$widestWhat = ${widest.toStringAsFixed(0)} px (résumé le plus étroit : $_kNarrowestRecap px)');
    });

    test('le cas de la capture : « 19 h 45–20 h / 45 » avant, plage entière après', () {
      final now = DateTime(2026, 12, 12, 19, 11);
      final txt = '${slotText663(start: DateTime(2026, 12, 12, 19, 45), durationMinutes: 60, now: now, lang: 'fr')} · 6 €';
      final before = _linesOf(_p(txt), 320).map(_p).toList();
      final after = _linesOf(txt, 320).map(_p).toList();
      expect(before.any((l) => l.trimRight().endsWith('20 h')), isTrue,
          reason: 'avant : $before (la ligne finit par « 20 h », « 45 » passe dessous)');
      expect(after.any((l) => l.contains('19 h 45')), isTrue, reason: 'après : $after');
      expect(after.any((l) => l.contains('–20 h 45')), isTrue, reason: 'après : $after');
      expect(after.any((l) => l.trimRight().endsWith('20 h') || l.trimRight().endsWith('–')), isFalse,
          reason: 'après : $after');
      // Anglais : « 7:45 PM » ne se sépare jamais de son « PM ».
      final en = '${slotText663(start: DateTime(2026, 12, 12, 19, 45), durationMinutes: 60, now: now, lang: 'en')} · \$6';
      for (var w = 110.0; w <= 420; w += 1) {
        final lines = _linesOf(en, w).map(_p).toList();
        expect(lines.any((l) => l.contains('7:45 PM')), isTrue, reason: 'en, $w px : $lines');
        expect(lines.any((l) => l.contains('–8:45 PM')), isTrue, reason: 'en, $w px : $lines');
      }
    });

    for (final width in <double>[320, 360, 393]) {
      for (final l in <String>['fr', 'en', 'de', 'ja']) {
        testWidgets('écran sans compte, $width px, $l : résumé entier, aucune heure coupée', (t) async {
          _clock = _today(19, 11);
          final f = await _guest(t, locale: _locales[l]!, width: width, height: 852);
          await _fillRest(t);
          await _tap(t, _k('form663_today'));
          f.c.setWalkTime663(23, 30); // le plus long : la promenade passe minuit
          f.c.setWalkMinutes663(90);
          await lotdSettle(t);
          final start = _today(23, 30);
          _expectNotCut(
            t,
            _k('need663_recap'),
            <String>[..._tokens(start: start, minutes: 90, lang: l), _range(start: start, minutes: 90, lang: l)],
            'sans compte $width $l',
          );
          expect(t.takeException(), isNull);
          await _finish(t, f.c);
        });

        testWidgets('formulaire connecté, $width px, $l : résumé (créneau + prix) entier, aucune heure coupée',
            (t) async {
          _clock = _today(19, 11);
          await t.runAsync(_setUpConnected);
          await _connected(t, locale: _locales[l]!, width: width, height: 852);
          _pc.pickWalkDay663(0);
          _pc.selectWalkStart663('in30'); // 19 h 40–20 h 40 : le cas de la capture sim/016
          await lotdSettle(t, frames: 2);
          expect(_pc.firstMissingField, isNull);
          final recap = _k('pub662_recap');
          expect(recap, findsOneWidget);
          _expectNotCut(
            t,
            recap,
            <String>[
              ..._tokens(start: _today(19, 40), minutes: 60, lang: l),
              _range(start: _today(19, 40), minutes: 60, lang: l),
            ],
            'connecté $width $l',
            // Le cas de la capture sim/016 : « 19 h 40–20 h 40 · 1 h · 12 € » d'un seul tenant.
            secondLineWhole: l == 'fr' || l == 'en',
          );
          final txt = _p(t.widget<Text>(find.descendant(of: recap, matching: find.byType(Text))).data!);
          if (l == 'fr') {
            expect(txt, "Aujourd'hui, ${longDate663(_today(0, 0), 'fr')}\n19 h 40–20 h 40 · 1 h · 12 €");
          }
          expect(t.takeException(), isNull);
          await t.pumpWidget(const SizedBox.shrink());
          await t.pump(const Duration(seconds: 1));
        });
      }
    }
  });

  // ── Captures de contrôle (rendu de test) ──────────────────────────────────────────────────────────────────
  group('captures', () {
    setUpAll(_loadFonts);
    final skip = home640ShotsDir.isEmpty ? 'HOME640_SHOTS non posé' : null;

    for (final width in <double>[393, 320]) {
      testWidgets('sans compte ${width.toInt()} : trois blocs + résumé', (t) async {
        _clock = _today(19, 11);
        final key = GlobalKey();
        final f = await _guest(t, width: width, height: width == 320 ? 1500 : 1500, shot: key);
        await _fillRest(t);
        await _tap(t, _k('form663_today'));
        await _tap(t, _k('form663_in30'));
        await home640Precache(t);
        await home640Shot(t, key, 'neo663_sans_compte_${width.toInt()}_blocs');
        f.c.setWalkTime663(18, 0); // passé : la correction
        await lotdSettle(t);
        await home640Shot(t, key, 'neo663_sans_compte_${width.toInt()}_heure_passee');
        await _finish(t, f.c);
      }, skip: skip != null);
    }

    testWidgets('formulaire connecté 393 : résumé au-dessus du bouton (cas de sim/016)', (t) async {
      _clock = _today(19, 11);
      final key = GlobalKey();
      await t.runAsync(_setUpConnected);
      lotdPhone(t, width: 393, height: 852);
      await t.pumpWidget(home640Boundary(key, lotdApp(const _Home())));
      await lotdSettle(t, frames: 1);
      await _tap(t, _k('home_publish'));
      await lotdSettle(t, frames: 4);
      await _tap(t, _k('dates620_service_dog_walking'));
      _pc.budgetController.text = '6';
      _pc.onBudgetChanged('6');
      _pc.pickWalkDay663(0);
      _pc.selectWalkStart663('in30');
      await lotdSettle(t, frames: 3);
      await home640Precache(t);
      await home640Shot(t, key, 'neo663_connecte_393_resume');
      await t.pumpWidget(const SizedBox.shrink());
      await t.pump(const Duration(seconds: 1));
    }, skip: skip != null);
  });
}
