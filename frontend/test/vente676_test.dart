// 676 (PAM, lot C) — candidats et demandes : réponses en direct sur « Demande
// publiée » (11), notifications discrètes iPhone (12), message du candidat et
// « Répondre » (13), « Tu cherches toujours ? » / « Remettre en ligne » (15),
// demande masquée (22), heure blanche au-dessus de « Tes candidats » (30).
//
// Toutes les dates sont relatives à aujourd'hui.
// Captures : SHOT676=<dossier> flutter test test/vente676_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/localization/v565/vente676_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand_msg676.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_state676.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/replies676.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'cand655_harness.dart';
import 'home640_harness.dart';
import 'lotd_harness.dart';

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
final DateTime _now = DateTime.now();
String _iso(Duration d) => _now.add(d).toUtc().toIso8601String();

/// Demande à cheval sur deux années (du 30/12 au 2/01 du prochain Nouvel An).
final DateTime _nyStart = DateTime.utc(_now.year, 12, 30);
final DateTime _nyEnd = DateTime.utc(_now.year + 1, 1, 2);

Map<String, dynamic> _cand(String id, String name,
        {String post = 'p1',
        String status = 'pending',
        double total = 96,
        String role = 'sitter',
        Map<String, dynamic>? msg,
        bool newYear = false}) =>
    <String, dynamic>{
      'id': id,
      'postId': post,
      'status': status,
      'createdAt': _iso(const Duration(hours: -2)),
      'description': '',
      if (newYear) 'startDate': _nyStart.toIso8601String(),
      if (newYear) 'endDate': _nyEnd.toIso8601String(),
      role: <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR'},
      'pricing': <String, dynamic>{'totalPrice': total, 'appliedRate': 5, 'unit': 'day', 'currency': 'EUR'},
      if (msg != null) 'providerMessage': msg,
    };

Map<String, dynamic> _msg({String text = "Bonjour, je suis libre ces jours-là !", bool unread = true}) => <String, dynamic>{
      'text': text,
      'at': _iso(const Duration(days: -3)),
      'unread': unread,
      'conversationId': 'c' * 24,
    };

Map<String, dynamic> _post(String id, {Map<String, dynamic> over = const <String, dynamic>{}}) => <String, dynamic>{
      'id': id,
      'postType': 'request',
      'body': 'Garde',
      'serviceTypes': <String>['pet_sitting'],
      'startDate': _nyStart.isAfter(_now) ? _nyStart.toIso8601String() : _iso(const Duration(days: 20)),
      'endDate': _nyEnd.toIso8601String(),
      'createdAt': _iso(const Duration(days: -5)),
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille', 'email': 'camille@example.test'},
      'location': <String, dynamic>{'city': 'Zone test'},
      ...over,
    };

List<LotdRequest> _calls(String end) => lotdRequests.where((r) => r.path.endsWith(end)).toList();

Future<void> _fonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  const weights = <String, String>{
    'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800',
  };
  for (final fam in <String>['Inter', 'Poppins']) {
    for (final w in weights.entries) {
      final f = File('assets/fonts/$fam-${w.key}.ttf');
      if (!f.existsSync()) continue;
      final bytes = f.readAsBytesSync();
      for (final name in <String>['${fam}_${w.value}', fam]) {
        await (FontLoader(name)..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
      }
    }
  }
}

final GlobalKey _shotKey = GlobalKey();
Future<void> _shot(WidgetTester tester, String name) async {
  final String dir = Platform.environment['SHOT676'] ?? '';
  if (dir.isEmpty) return;
  final b = _shotKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  await tester.runAsync(() async {
    final ui.Image img = await b.toImage(pixelRatio: 2);
    final data = await img.toByteData(format: ui.ImageByteFormat.png);
    Directory(dir).createSync(recursive: true);
    File('$dir/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
  });
}

/// Rien de coupé : aucun texte à une ligne tronqué par « … » sous [root].
void _nothingCut(WidgetTester tester, Finder root, {Set<String> allowed = const <String>{}}) {
  for (final RenderParagraph p in tester
      .renderObjectList<RenderParagraph>(find.descendant(of: root, matching: find.byType(RichText)))) {
    final String t = p.text.toPlainText();
    if (allowed.contains(t)) continue;
    expect(p.didExceedMaxLines, isFalse, reason: 'coupé : « $t »');
  }
}

class _FakeMessaging implements FirebaseMessaging {
  _FakeMessaging(this.status);
  AuthorizationStatus status;
  final List<bool> provisionalAsked = <bool>[];

  NotificationSettings _s() => NotificationSettings(
        alert: AppleNotificationSetting.enabled,
        announcement: AppleNotificationSetting.notSupported,
        authorizationStatus: status,
        badge: AppleNotificationSetting.enabled,
        carPlay: AppleNotificationSetting.notSupported,
        lockScreen: AppleNotificationSetting.enabled,
        notificationCenter: AppleNotificationSetting.enabled,
        showPreviews: AppleShowPreviewSetting.always,
        timeSensitive: AppleNotificationSetting.notSupported,
        criticalAlert: AppleNotificationSetting.notSupported,
        sound: AppleNotificationSetting.enabled,
        providesAppNotificationSettings: AppleNotificationSetting.notSupported,
      );
  @override
  Future<NotificationSettings> getNotificationSettings() async => _s();
  @override
  Future<NotificationSettings> requestPermission(
      {bool alert = true,
      bool announcement = false,
      bool badge = true,
      bool carPlay = false,
      bool criticalAlert = false,
      bool provisional = false,
      bool sound = true,
      bool providesAppNotificationSettings = false}) async {
    provisionalAsked.add(provisional);
    status = provisional ? AuthorizationStatus.provisional : AuthorizationStatus.authorized;
    return _s();
  }

  @override
  Future<String?> getToken({String? vapidKey, String? serviceWorkerScriptPath}) async => 'jeton-test';
  @override
  dynamic noSuchMethod(Invocation i) => super.noSuchMethod(i);
}

Widget _wrap(Widget child, {Locale locale = const Locale('fr', 'FR'), Brightness brightness = Brightness.light}) =>
    RepaintBoundary(key: _shotKey, child: lotdApp(child, locale: locale, brightness: brightness));

void main() {
  final List<String> events = <String>[];
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
    await _fonts();
  });
  setUp(() async {
    await lotdSetUp();
    installFakeCandMap655();
    events.clear();
    funnelSink654 = (String n, String p) => events.add(n);
  });
  tearDown(() => funnelSink654 = null);

  void serve({List<Map<String, dynamic>> Function()? apps, List<Map<String, dynamic>> Function()? posts, Map<String, dynamic> Function(String answer)? still}) {
    Map<String, dynamic>? answer(http.Request req) {
      final String p = req.url.path;
      if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': apps?.call() ?? <dynamic>[]};
      if (p.endsWith('/still-looking')) return still?.call((lotdRequests.last.body?['answer'] ?? '').toString());
      if (p.endsWith('/posts')) return <String, dynamic>{'posts': posts?.call() ?? <dynamic>[]};
      if (p.endsWith('/posts/media')) return <String, dynamic>{'posts': <dynamic>[]};
      return null;
    }

    lotdResponder = (req) => answer(req) ?? const <String, dynamic>{};
  }

  group('textes', () {
    test('mêmes clés et mêmes jetons dans les 9 langues, paquet branché en dernier', () {
      expect(vente676I18n.keys.toSet(), _langs.toSet());
      final Map<String, String> fr = vente676I18n['fr']!;
      final RegExp token = RegExp(r'\{[a-z]+\}');
      for (final l in _langs) {
        expect(vente676I18n[l]!.keys.toSet(), fr.keys.toSet(), reason: l);
        final Map<String, String> all = v565For(l);
        for (final k in fr.keys) {
          final String t = vente676I18n[l]![k]!;
          expect(t.trim(), isNotEmpty, reason: '$l $k');
          expect(all[k], t, reason: 'branché en dernier ($l $k)');
          final Set<String> want = token.allMatches(fr[k]!).map((m) => m.group(0)!).toSet();
          final Set<String> got = token.allMatches(t).map((m) => m.group(0)!).toSet();
          // Polonais « Odpowiedz » (mot du site) : sans prénom, rien à décliner.
          if (!(l == 'pl' && k == 'msg676_reply')) expect(got, want, reason: '$l $k');
        }
      }
    });
  });

  test('dans la VRAIE app (AppTranslations), aucune clé du lot n\'est brute ; aucun délai chiffré promis', () {
    final Map<String, Map<String, String>> app = AppTranslations().keys;
    expect(app.length, _langs.length);
    for (final MapEntry<String, Map<String, String>> l in app.entries) {
      final Map<String, String> mine = vente676I18n[l.key.split('_').first]!;
      for (final String k in mine.keys) {
        expect(l.value[k], mine[k], reason: '${l.key} $k');
      }
      expect(l.value['pub676_wait_fast'], isNot(matches(RegExp(r'\d'))), reason: l.key);
    }
  });

  group('11 — « Demande publiée » montre les réponses', () {
    Published649 done({int? notified = 40, bool online = false}) =>
        Published649(postId: 'p1', notified: notified, service: 'garde', accountCreated: true, alreadyOnline: online);
    Widget screen(Published649 d, {AuthorizationStatus st = AuthorizationStatus.authorized}) =>
        Published649Screen(done: d, statusReader: () async => st, quietRequester676: () async => false);

    testWidgets('en attente, puis un candidat arrive tout seul : photo, prénom, prix total, « Voir »', (tester) async {
      var apps = <Map<String, dynamic>>[];
      serve(apps: () => apps);
      lotdPhone(tester, width: 390, height: 1400);
      await tester.pumpWidget(_wrap(screen(done())));
      await lotdSettle(tester);
      expect(find.text('Les premières réponses arrivent souvent en quelques minutes. Reste un instant !'), findsOneWidget);
      expect(find.textContaining('quelques heures'), findsNothing, reason: 'jamais deux délais qui se contredisent');
      expect(find.byKey(const Key('pub676_replies')), findsNothing);
      // Une candidature d'une AUTRE demande et une refusée ne comptent pas.
      apps = <Map<String, dynamic>>[_cand('x', 'Autre', post: 'p2'), _cand('r', 'Refus', status: 'rejected'), _cand('a', 'Inès Martin')];
      await tester.pump(LiveReplies676.every);
      await lotdSettle(tester);
      expect(find.text("1 personne t'a déjà répondu !"), findsOneWidget);
      expect(find.text('Inès'), findsOneWidget);
      expect(find.text('Autre'), findsNothing);
      expect(find.text('Refus'), findsNothing);
      expect(tester.widget<Text>(find.byKey(const Key('pub676_price_a'))).data, contains('96'));
      expect(find.byKey(const Key('pub676_wait')), findsNothing);
      expect(events, contains(kEvRepliesShown676));
      await _shot(tester, 'pub_reponse_fr');
      // « Voir » : la feuille des candidats s'ouvre ; rien n'est choisi ni payé.
      await tester.tap(find.byKey(const Key('pub676_see_a')));
      await lotdSettle(tester);
      expect(find.byKey(const Key('cand2610_sheet')), findsOneWidget);
      expect(lotdRequests.where((r) => r.path.contains('/respond') || r.path.contains('payment')), isEmpty);
      expect(tester.takeException(), isNull);
    });

    testWidgets('5 réponses : 3 montrées + « Voir les 5 réponses »', (tester) async {
      serve(apps: () => <Map<String, dynamic>>[for (var i = 0; i < 5; i++) _cand('a$i', 'Nom$i')]);
      lotdPhone(tester, height: 1400);
      await tester.pumpWidget(_wrap(screen(done())));
      await lotdSettle(tester);
      expect(find.textContaining(RegExp(r'^Nom\d$')), findsNWidgets(3));
      expect(find.text('Voir les 5 réponses'), findsOneWidget);
    });

    testWidgets('délai promis seulement quand des gardiens proches ont été prévenus', (tester) async {
      serve();
      expect(fastReplies676(done()), isTrue);
      for (final Published649 d in <Published649>[done(notified: 0), done(notified: null), done(notified: 4), done(online: true)]) {
        expect(fastReplies676(d), isFalse);
      }
      lotdPhone(tester, height: 1400);
      await tester.pumpWidget(_wrap(screen(done(notified: 0))));
      await lotdSettle(tester);
      expect(find.byKey(const Key('pub676_wait')), findsNothing);
      expect(find.textContaining('quelques minutes'), findsNothing);
    });

    testWidgets('écran quitté : plus aucune relecture', (tester) async {
      serve();
      lotdPhone(tester);
      await tester.pumpWidget(_wrap(screen(done())));
      await lotdSettle(tester);
      await tester.pumpWidget(const SizedBox());
      lotdRequests.clear();
      await tester.pump(LiveReplies676.every * 3);
      expect(_calls('/applications/my'), isEmpty);
    });

    for (final l in <String>['de', 'ko', 'pl']) {
      testWidgets('$l, 320 px, clair et sombre : rien ne déborde, rien de coupé', (tester) async {
        serve(apps: () => <Map<String, dynamic>>[
              _cand('a', 'Maximilienne Dupont', total: 11184.85, newYear: true),
              for (var i = 0; i < 4; i++) _cand('b$i', 'Zoé', role: 'walker'),
            ]);
        for (final b in Brightness.values) {
          lotdPhone(tester, width: 320, height: 1700);
          await tester.pumpWidget(_wrap(screen(done(), st: AuthorizationStatus.notDetermined), locale: Locale(l), brightness: b));
          await lotdSettle(tester);
          expect(tester.takeException(), isNull, reason: '$l $b');
          _nothingCut(tester, find.byKey(const Key('pub676_replies')));
          await _shot(tester, 'pub_${l}_${b.name}_320');
          await tester.pumpWidget(const SizedBox());
        }
      });
    }
  });

  group('12 — notifications discrètes (iPhone)', () {
    PushNotificationService svc(_FakeMessaging m) => PushNotificationService(messaging: m);

    test('jamais répondu, iPhone : discrètes sans question ; la VRAIE question reste possible ensuite', () async {
      final m = _FakeMessaging(AuthorizationStatus.notDetermined);
      final s = svc(m);
      expect(await s.quietIfUndecided676(isIOS: true), isTrue);
      expect(m.provisionalAsked, <bool>[true]);
      expect(m.status, AuthorizationStatus.provisional);
      expect(PushNotificationService.canStillAsk676(m.status, isAndroid: false), isTrue);
      expect(PushNotificationService.needsNudge622(m.status), isTrue, reason: 'le rappel « Active les notifications » reste');
      expect(await s.requestFromNudge622(), isTrue);
      expect(m.provisionalAsked, <bool>[true, false], reason: 'la vraie fenêtre du téléphone est posée');
      expect(m.status, AuthorizationStatus.authorized);
    });

    test('déjà répondu (oui, non, déjà discrètes) ou Android : rien n\'est demandé', () async {
      for (final st in <AuthorizationStatus>[AuthorizationStatus.authorized, AuthorizationStatus.denied, AuthorizationStatus.provisional]) {
        final m = _FakeMessaging(st);
        expect(await svc(m).quietIfUndecided676(isIOS: true), isFalse);
        expect(m.provisionalAsked, isEmpty, reason: '$st');
        expect(m.status, st);
      }
      final a = _FakeMessaging(AuthorizationStatus.notDetermined);
      expect(await svc(a).quietIfUndecided676(isIOS: false), isFalse);
      expect(a.provisionalAsked, isEmpty);
    });

    test('règle « peut-on encore demander » : Android et réponses données inchangés', () {
      bool can(AuthorizationStatus s, {required bool android, bool asked = false}) =>
          PushNotificationService.canStillAsk676(s, isAndroid: android, askedBefore: asked);
      expect(can(AuthorizationStatus.notDetermined, android: false), isTrue);
      expect(can(AuthorizationStatus.denied, android: false), isFalse);
      expect(can(AuthorizationStatus.authorized, android: false), isFalse);
      expect(can(AuthorizationStatus.provisional, android: true), isFalse);
      expect(can(AuthorizationStatus.denied, android: true), isTrue);
      expect(can(AuthorizationStatus.denied, android: true, asked: true), isFalse);
    });

    const Published649 d = Published649(postId: 'p1', notified: 40, service: 'garde', accountCreated: true);
    Future<int> leave(WidgetTester tester, AuthorizationStatus st, {bool answer = false, bool background = false}) async {
      serve();
      var quiet = 0;
      lotdPhone(tester, height: 1400);
      await tester.pumpWidget(_wrap(Published649Screen(
        done: d,
        statusReader: () async => st,
        permissionRequester: () async => false,
        quietRequester676: () async {
          quiet++;
          return true;
        },
      )));
      await lotdSettle(tester);
      if (answer) {
        await tester.tap(find.byKey(const Key('need649_notif_cta')));
        await lotdSettle(tester);
      }
      if (background) {
        for (final s in <AppLifecycleState>[AppLifecycleState.inactive, AppLifecycleState.hidden, AppLifecycleState.paused]) {
          tester.binding.handleAppLifecycleStateChanged(s);
        }
        final int n = quiet;
        for (final s in <AppLifecycleState>[AppLifecycleState.hidden, AppLifecycleState.inactive, AppLifecycleState.resumed]) {
          tester.binding.handleAppLifecycleStateChanged(s);
        }
        return n;
      }
      expect(quiet, 0, reason: 'rien tant que la personne est sur l\'écran');
      await tester.pumpWidget(const SizedBox());
      return quiet;
    }

    testWidgets('quitter l\'écran sans répondre : demandé une fois', (t) async => expect(await leave(t, AuthorizationStatus.notDetermined), 1));
    testWidgets('mettre l\'app de côté sans répondre : demandé aussi', (t) async => expect(await leave(t, AuthorizationStatus.notDetermined, background: true), 1));
    testWidgets('elle a répondu ici : rien', (t) async => expect(await leave(t, AuthorizationStatus.notDetermined, answer: true), 0));
    testWidgets('elle avait déjà répondu : rien', (t) async => expect(await leave(t, AuthorizationStatus.authorized), 0));
  });

  group('13 — message du candidat', () {
    test('lecture tolérante ; copyWith644 le garde ; sans champ, même objet qu\'avant', () {
      final a = ApplicationModel.fromJson(_cand('a', 'Inès', msg: _msg()));
      expect(a.providerMessage?.text, startsWith('Bonjour'));
      expect(a.providerMessage?.unread, isTrue);
      expect(a.copyWith644().providerMessage, same(a.providerMessage));
      expect(ApplicationModel.fromJson(_cand('a', 'Inès')).providerMessage, isNull);
      for (final dynamic bad in <dynamic>[null, 'x', 3, <dynamic>[], <String, dynamic>{}, {'text': '  ', 'conversationId': 'c'}, {'text': 'a'}, {'text': 5, 'conversationId': 'c'}]) {
        expect(ProviderMessage676.tryParse(bad), isNull, reason: '$bad');
      }
      expect(ProviderMessage676.tryParse({'text': 'a', 'conversationId': 'c', 'at': 'pas une date'})?.at, isNull);
    });

    test('« il y a 3 jours »', () {
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
      Get.locale = const Locale('fr', 'FR');
      String at(Duration d) => ago676(_now.subtract(d), now: _now);
      expect(at(const Duration(seconds: 20)), "à l'instant");
      expect(at(const Duration(minutes: 5)), 'il y a 5 min');
      expect(at(const Duration(hours: 3)), 'il y a 3 h');
      expect(at(const Duration(days: 1, hours: 2)), 'hier');
      expect(at(const Duration(days: 3, hours: 2)), 'il y a 3 jours');
      expect(ago676(null), '');
    });

    Future<void> openSheet(WidgetTester tester, {Locale locale = const Locale('fr', 'FR'), Brightness brightness = Brightness.light}) async {
      await tester.pumpWidget(_wrap(
          Builder(builder: (c) => Scaffold(body: TextButton(key: const Key('go'), onPressed: () => PostCandidatesSheet.show(context: c, postId: 'p1'), child: const Text('go')))),
          locale: locale,
          brightness: brightness));
      await tester.tap(find.byKey(const Key('go')));
      await lotdSettle(tester, frames: 6);
    }

    testWidgets('sur la carte repliée ET dépliée ; une carte sans message ne change pas', (tester) async {
      serve(apps: () => <Map<String, dynamic>>[_cand('a', 'Inès', msg: _msg()), _cand('b', 'Tom')]);
      lotdPhone(tester, height: 1400);
      await openSheet(tester);
      expect(find.byKey(const Key('msg676_a')), findsOneWidget);
      expect(find.byKey(const Key('msg676_b')), findsNothing);
      expect(find.text("Inès t'a écrit · il y a 3 jours"), findsOneWidget);
      expect(find.text('Pas encore lu'), findsOneWidget);
      expect(find.text('Répondre à Inès'), findsOneWidget);
      expect(find.textContaining("Inès n'a pas encore écrit"), findsNothing);
      expect(find.textContaining("Tom n'a pas encore écrit"), findsOneWidget);
      await _shot(tester, 'cand_message_fr');
      await expandAllCand655(tester);
      expect(find.byKey(const Key('msg676_a')), findsOneWidget);
    });

    testWidgets('« Répondre » ouvre la conversation (jamais un choix)', (tester) async {
      serve(apps: () => <Map<String, dynamic>>[_cand('a', 'Inès', msg: _msg())]);
      lotdPhone(tester, height: 1400);
      await openSheet(tester);
      lotdRequests.clear();
      await tester.tap(find.byKey(const Key('msg676_reply_a')));
      await lotdSettle(tester);
      expect(events, contains('app_cand_msg_repondre'));
      expect(lotdRequests.where((r) => r.path.contains('conversation')), isNotEmpty);
      expect(lotdRequests.where((r) => r.path.contains('/respond')), isEmpty);
      tester.takeException(); // le fil vide du faux serveur n'est pas l'objet de l'essai
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 5));
    });

    testWidgets('petit écran (375 × 667), message long : les deux choix du 1er candidat restent visibles', (tester) async {
      serve(apps: () => <Map<String, dynamic>>[_cand('a', 'Inès', msg: _msg(text: 'Bonjour ! ${'Je connais bien les chiens. ' * 20}')), _cand('b', 'Tom')]);
      lotdPhone(tester, width: 375, height: 667);
      await openSheet(tester);
      final Rect choose = tester.getRect(find.byKey(const Key('cand661_choose_a')));
      expect(choose.bottom, lessThan(667));
      await _shot(tester, 'cand_message_375');
    });

    for (final l in <String>['de', 'ko']) {
      testWidgets('$l, 320 px, à cheval sur deux années : rien ne déborde', (tester) async {
        serve(apps: () => <Map<String, dynamic>>[
              _cand('a', 'Maximilienne', msg: _msg(), total: 1184.85, newYear: true),
              _cand('b', 'Tom', newYear: true),
            ]);
        for (final b in Brightness.values) {
          lotdPhone(tester, width: 320, height: 1700);
          await openSheet(tester, locale: Locale(l), brightness: b);
          expect(tester.takeException(), isNull);
          _nothingCut(tester, find.byKey(const Key('cand2610_sheet')));
          expect(tester.getSize(find.byKey(const Key('cand661_write_b'))).height, lessThan(50), reason: '« Schreiben » sur une ligne');
          await _shot(tester, 'cand_${l}_${b.name}_320');
          await expandAllCand655(tester);
          expect(tester.takeException(), isNull);
          await tester.pumpWidget(const SizedBox());
        }
      });
    }

    for (final b in Brightness.values) {
      testWidgets('30 — heure et batterie BLANCHES tant que la feuille est ouverte (${b.name})', (tester) async {
        serve(apps: () => <Map<String, dynamic>>[_cand('a', 'Inès')]);
        lotdPhone(tester);
        tester.view.padding = const FakeViewPadding(top: 47);
        tester.view.viewPadding = const FakeViewPadding(top: 47);
        // Comme dans l'app : la page dessous pose déjà sa règle (heure foncée).
        await tester.pumpWidget(_wrap(
            StatusBar667.region(
              style: StatusBar667.style(paleBackground: true),
              child: Builder(
                  builder: (c) => Scaffold(
                      body: Center(
                          child: TextButton(
                              key: const Key('go'),
                              onPressed: () => PostCandidatesSheet.show(context: c, postId: 'p1'),
                              child: const Text('go'))))),
            ),
            brightness: b));
        await lotdSettle(tester);
        expect(SystemChrome.latestStyle?.statusBarBrightness, Brightness.light, reason: 'avant : heure foncée');
        await tester.tap(find.byKey(const Key('go')));
        await lotdSettle(tester, frames: 6);
        expect(SystemChrome.latestStyle?.statusBarIconBrightness, Brightness.light); // Android
        expect(SystemChrome.latestStyle?.statusBarBrightness, Brightness.dark); // iPhone
        expect(tester.getRect(find.byKey(const Key('cand2610_sheet'))).top, greaterThanOrEqualTo(47));
        // Feuille refermée : l'heure redevient foncée.
        await tester.tapAt(const Offset(200, 60));
        await lotdSettle(tester, frames: 6);
        expect(find.byKey(const Key('cand2610_sheet')), findsNothing);
        expect(SystemChrome.latestStyle?.statusBarBrightness, Brightness.light);
      });
    }
  });

  group('15 et 22 — « Mes annonces »', () {
    PostModel m(Map<String, dynamic> over) => PostModel.fromJson(_post('p1', over: over));

    test('modèle : sans les champs, rien ne change ; avec, lus et gardés dans la copie', () {
      final PostModel old = m(const <String, dynamic>{});
      expect(<Object?>[old.hidden, old.appPending2712, old.bannedReason, old.silentAsked2712At, old.silentMasked2712At], everyElement(isNull));
      expect(old.status, '');
      expect(old.closedReason, '');
      expect(postState676(old), PostState676.online);
      final PostModel n = m(<String, dynamic>{
        'hidden': true, 'appPending2712': false, 'bannedReason': 'Photo interdite', 'status': 'closed', 'closedReason': 'booking_completed',
        'silentAsked2712At': _iso(const Duration(days: -3)), 'silentMasked2712At': _iso(const Duration(days: -1)),
      }).copyWith(likesCount: 2);
      expect(n.hidden, isTrue);
      expect(n.appPending2712, isFalse);
      expect(n.bannedReason, 'Photo interdite');
      expect(n.silentAsked2712At, isNotNull);
      expect(n.silentMasked2712At, isNotNull);
      expect(n.status, 'closed');
      expect(n.closedReason, 'booking_completed');
      final PostModel odd = m(const <String, dynamic>{'hidden': 'oui', 'bannedReason': 4, 'silentAsked2712At': 12, 'status': null});
      expect(postState676(odd), PostState676.online);
    });

    final Map<String, dynamic> booked = <String, dynamic>{
      'reservedBy': <String, dynamic>{'bookingId': 'b' * 24, 'providerRole': 'sitter', 'providerId': 's', 'providerName': 'Inès'},
    };
    test('états : ouverte, réservée, close par « Non », close après réservation, masquée, attente de l\'app', () {
      final String t = _iso(const Duration(days: -1));
      expect(postState676(m(const {'status': 'open', 'hidden': false})), PostState676.online);
      expect(postState676(m(booked)), PostState676.reserved);
      expect(postState676(m({...booked, 'status': 'closed', 'closedReason': 'booking_completed'})), PostState676.reserved);
      expect(postState676(m(const {'status': 'closed', 'closedReason': 'booking_completed'})), PostState676.ended);
      expect(leavesMyPosts676(m(const {'status': 'closed', 'closedReason': 'booking_completed'})), isFalse);
      expect(leavesMyPosts676(m(const {'status': 'closed', 'closedReason': 'owner_found_2712'})), isTrue);
      expect(postState676(m({'hidden': true, 'silentMasked2712At': t})), PostState676.hidden);
      expect(postState676(m(const {'hidden': true, 'appPending2712': true})), PostState676.online);
      expect(postState676(m({'silentAsked2712At': t, 'silentMasked2712At': t})), PostState676.paused);
      expect(postState676(m({'silentAsked2712At': t})), PostState676.asked);
      expect(postState676(m({...booked, 'silentMasked2712At': t})), PostState676.reserved);
    });

    Future<void> open(WidgetTester tester, List<Map<String, dynamic>> Function() posts,
        {Map<String, dynamic> Function(String)? still, Locale locale = const Locale('fr', 'FR'), double width = 390, Brightness brightness = Brightness.light}) async {
      serve(posts: posts, still: still);
      lotdPhone(tester, width: width, height: 1700);
      await tester.pumpWidget(_wrap(const MyPostsScreen(), locale: locale, brightness: brightness));
      await lotdSettle(tester, frames: 6);
    }

    Future<void> close(WidgetTester tester) async {
      await tester.pump(const Duration(seconds: 6)); // bandeau de message refermé
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 1));
    }

    testWidgets('masquée : pastille, raison, jamais « En ligne »', (tester) async {
      await open(tester, () => <Map<String, dynamic>>[_post('p1', over: const {'hidden': true, 'bannedReason': 'Photo interdite'})]);
      expect(find.text('Masquée'), findsOneWidget);
      expect(find.text('Raison : Photo interdite'), findsOneWidget);
      expect(find.text('En ligne'), findsNothing);
      expect(find.byKey(const ValueKey<String>('pub662_share_p1')), findsNothing);
      await _shot(tester, 'annonce_masquee_fr');
    });

    testWidgets('« Tu cherches toujours ? » : « Oui » en un appui, puis la question disparaît', (tester) async {
      var asked = true;
      await open(tester, () => <Map<String, dynamic>>[_post('p1', over: {if (asked) 'silentAsked2712At': _iso(const Duration(hours: -5))})], still: (a) {
        asked = false;
        return <String, dynamic>{'ok': true, 'why': ''};
      });
      expect(find.text('Tu cherches toujours ?'), findsOneWidget);
      await _shot(tester, 'annonce_question_fr');
      await tester.tap(find.byKey(const Key('still676_yes_p1')));
      await lotdSettle(tester, frames: 6);
      final calls = _calls('/posts/p1/still-looking');
      expect(calls, hasLength(1));
      expect(calls.single.method, 'POST');
      expect(calls.single.body, <String, dynamic>{'answer': 'yes'});
      expect(find.byKey(const Key('still676_p1')), findsNothing);
      expect(find.byKey(const ValueKey<String>('pub662_owner_card_p1')), findsOneWidget);
      await close(tester);
    });

    testWidgets('« Non » : rien sans confirmation ; confirmé, la demande quitte la liste', (tester) async {
      var closed = false;
      await open(tester, () => <Map<String, dynamic>>[
            _post('p1', over: {'silentAsked2712At': _iso(const Duration(hours: -5)), if (closed) 'status': 'closed', if (closed) 'closedReason': 'owner_found_2712'}),
            _post('p2'),
          ], still: (a) {
        closed = true;
        return <String, dynamic>{'ok': true, 'why': ''};
      });
      await tester.tap(find.byKey(const Key('still676_no_p1')));
      await lotdSettle(tester);
      expect(find.textContaining('Ta demande sera retirée'), findsOneWidget);
      expect(_calls('/still-looking'), isEmpty);
      await tester.tap(find.text('Non, je cherche toujours'));
      await lotdSettle(tester);
      expect(_calls('/still-looking'), isEmpty);
      await tester.tap(find.byKey(const Key('still676_no_p1')));
      await lotdSettle(tester);
      await tester.tap(find.text('Oui, retire ma demande'));
      await lotdSettle(tester, frames: 6);
      expect(_calls('/still-looking').single.body, <String, dynamic>{'answer': 'no'});
      expect(find.byKey(const ValueKey<String>('pub662_owner_card_p1')), findsNothing);
      expect(find.byKey(const ValueKey<String>('pub662_owner_card_p2')), findsOneWidget);
      await close(tester);
    });

    testWidgets('après un redémarrage : close par « Non » absente ; close après réservation « Terminée », sans « Modifier »', (tester) async {
      await open(tester, () => <Map<String, dynamic>>[
            _post('p1', over: const {'status': 'closed', 'closedReason': 'owner_found_2712'}),
            _post('p2', over: const {'status': 'closed', 'closedReason': 'booking_completed'}),
          ]);
      expect(find.byKey(const ValueKey<String>('pub662_owner_card_p1')), findsNothing);
      expect(find.byKey(const ValueKey<String>('pub662_owner_card_p2')), findsOneWidget);
      expect(find.text('Terminée'), findsOneWidget);
      expect(find.text('En ligne'), findsNothing);
      expect(find.byKey(const ValueKey<String>('pub662_edit_p2')), findsNothing);
    });

    testWidgets('retirée pour silence : « Remettre en ligne » en un appui ; refus = phrase, bouton gardé', (tester) async {
      var fail = true, masked = true;
      await open(tester, () => <Map<String, dynamic>>[_post('p1', over: {if (masked) 'silentMasked2712At': _iso(const Duration(hours: -5))})], still: (a) {
        if (fail) return <String, dynamic>{'__status': 500, 'error': 'x'};
        masked = false;
        return <String, dynamic>{'ok': true, 'why': ''};
      });
      expect(find.text('En pause'), findsOneWidget);
      expect(find.text('En ligne'), findsNothing);
      await _shot(tester, 'annonce_pause_fr');
      await tester.tap(find.byKey(const Key('pause676_cta_p1')));
      await lotdSettle(tester);
      expect(find.byKey(const Key('pause676_cta_p1')), findsOneWidget);
      fail = false;
      await tester.pump(const Duration(seconds: 6));
      await tester.tap(find.byKey(const Key('pause676_cta_p1')));
      await lotdSettle(tester, frames: 6);
      expect(_calls('/still-looking').last.body, <String, dynamic>{'answer': 'yes'});
      expect(find.text('En ligne'), findsOneWidget);
      await close(tester);
    });

    testWidgets('ouverte et réservée : pastilles d\'avant, aucun encart', (tester) async {
      await open(tester, () => <Map<String, dynamic>>[_post('p1'), _post('p2', over: booked)]);
      expect(find.text('En ligne'), findsOneWidget);
      expect(find.text('Réservé'), findsOneWidget);
      expect(find.byWidgetPredicate((w) => w.key is ValueKey<String> && (w.key! as ValueKey<String>).value.startsWith('state676_pill')), findsNothing);
    });

    for (final l in <String>['de', 'ko']) {
      testWidgets('$l, 320 px, à cheval sur deux années : rien ne déborde, rien de coupé', (tester) async {
        for (final b in Brightness.values) {
          await open(tester, () => <Map<String, dynamic>>[
                _post('p1', over: {'silentAsked2712At': _iso(const Duration(hours: -5))}),
                _post('p2', over: {'silentMasked2712At': _iso(const Duration(hours: -5))}),
                _post('p3', over: const {'hidden': true, 'bannedReason': 'Compte bloqué ou suspendu : publication retirée automatiquement.'}),
              ], locale: Locale(l), width: 320, brightness: b);
          expect(tester.takeException(), isNull);
          for (final k in <String>['still676_p1', 'pause676_p2', 'hide676_p3']) {
            if (find.byKey(Key(k)).evaluate().isNotEmpty) _nothingCut(tester, find.byKey(Key(k)));
          }
          expect(tester.getSize(find.byKey(const ValueKey<String>('pub662_edit_p1'))).height, lessThan(52));
          expect(find.textContaining('Compte bloqué'), findsNothing, reason: 'phrase française du serveur traduite');
          await _shot(tester, 'annonces_${l}_${b.name}_320');
          await tester.pumpWidget(const SizedBox());
        }
      });
    }
  });

  group('22 — choisir sur une demande masquée', () {
    test('409 REQUEST_OFFLINE : la phrase du serveur, sinon la nôtre ; les autres refus inchangés', () {
      Get.addTranslations(<String, Map<String, String>>{'fr_FR': v565For('fr')});
      Get.locale = const Locale('fr', 'FR');
      const String phrase = "Cette demande n'est plus en ligne. Tu ne peux pas choisir de candidat pour l'instant.";
      final e = ApiException(phrase, statusCode: 409, details: const {'code': 'REQUEST_OFFLINE', 'error': phrase});
      expect(choiceErrorKey654(e), isNull);
      expect(requestOfflineMessage676(e), phrase);
      final bare = ApiException('x', statusCode: 409, details: const {'code': 'REQUEST_OFFLINE'});
      expect(choiceErrorKey654(bare), 'hide676_offline');
      expect(requestOfflineMessage676(bare), phrase);
      final other = ApiException('x', statusCode: 409, details: const {'code': 'AUTRE'});
      expect(choiceErrorKey654(other), 'pay654_choice_error');
      expect(requestOfflineMessage676(other), isNull);
    });

    test('le choix refusé montre la phrase du serveur et relit la liste', () async {
      const String phrase = 'Phrase du serveur.';
      lotdResponder = (req) => req.url.path.endsWith('/respond')
          ? <String, dynamic>{'__status': 409, 'code': 'REQUEST_OFFLINE', 'error': phrase}
          : <String, dynamic>{'applications': <dynamic>[]};
      final c = Get.put(ApplicationsController());
      String shown = '';
      final r = await c.respondToApplicationFull(applicationId: 'a', action: 'accept', onError661: (t, m) => shown = m);
      expect(r, isNull);
      expect(shown, phrase);
      expect(lotdRequests.last.path, endsWith('/applications/my'));
      final later = await c.reserveLater644('a');
      expect(later.message, phrase);
    });
  });
}
