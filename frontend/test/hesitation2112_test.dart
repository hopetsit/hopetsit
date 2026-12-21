// 21/12 (PAM) — « Qu'est-ce qui te retient ? » (contrat
// ~/hopetsit-social/CONTRAT_HESITATION_2112.md).
//   HES2112_SHOTS=<dossier> : captures 375 px clair + sombre (fr).
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/v565/hesitation2112_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/hesitation2112.dart';

import 'home640_harness.dart' show home640LoadIconFont;

const String kPost = 'bbbbbbbbbbbbbbbbbbbbbb01';
Finder k(String s) => find.byKey(ValueKey<String>(s));


/// Faux serveur : [getReply] = corps renvoyé, ou une exception levée.
class _FakeApi implements ApiClient {
  _FakeApi(this.getReply);
  final Object? Function() getReply;
  final List<String> calls = <String>[];
  @override
  Future<dynamic> get(String endpoint,
      {Map<String, dynamic>? queryParameters, Map<String, String>? headers, bool requiresAuth = false}) async {
    calls.add('GET $endpoint ${queryParameters?['postId']} auth=$requiresAuth');
    final Object? r = getReply();
    if (r is Exception) throw r;
    return r;
  }

  @override
  Future<dynamic> post(String endpoint,
      {Map<String, dynamic>? queryParameters, Object? body, Map<String, String>? headers, bool requiresAuth = false}) async {
    calls.add('POST $endpoint $body auth=$requiresAuth');
    throw ApiException('No Content', statusCode: 204);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

late Future<bool> Function(String) realFetch;
late Future<void> Function(String, String) realSend;

late List<String> asked;
late List<List<String>> sent;

void stub({required Future<bool> Function() ask}) {
  asked = <String>[];
  sent = <List<String>>[];
  fetchHesitationAsk2112 = (id) async {
    asked.add(id);
    return ask();
  };
  sendHesitation2112 = (id, reason) async => sent.add(<String>[id, reason]);
}

class _Tr extends Translations {
  @override
  Map<String, Map<String, String>> get keys => hesitation2112I18n;
}

Widget app({Brightness b = Brightness.light, Locale locale = const Locale('fr')}) {
  return GetMaterialApp(
    debugShowCheckedModeBanner: false,
    translations: _Tr(),
    locale: locale,
    theme: ThemeData(brightness: b, fontFamily: 'Inter'),
    home: Builder(
      builder: (c) => Scaffold(
        backgroundColor: D667.page(c),
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                const HesitationCard2112(postId: kPost, thanksFor: Duration(seconds: 3)),
                const SizedBox(height: 10),
                Container(
                  height: 120,
                  decoration: BoxDecoration(
                    color: D667.card(c),
                    borderRadius: BorderRadius.circular(D667.rCard),
                  ),
                  alignment: Alignment.center,
                  child: Text('Candidat', style: TextStyle(color: D667.ink(c))),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

Future<void> open(WidgetTester t, {Brightness b = Brightness.light}) async {
  await t.pumpWidget(app(b: b));
  await t.pump(const Duration(milliseconds: 1400));
  expect(k('hes2112_card'), findsNothing, reason: 'rien avant ~1,5 s');
  await t.pump(const Duration(milliseconds: 200));
  await t.pump(const Duration(milliseconds: 400));
}

void main() {
  realFetch = fetchHesitationAsk2112;
  realSend = sendHesitation2112;
  setUp(resetHesitation2112);
  tearDown(() => Get.reset());

  test('9 langues, mêmes clés, aucune vide', () {
    expect(hesitation2112I18n.keys.toSet(),
        <String>{'fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'});
    final Set<String> fr = hesitation2112I18n['fr']!.keys.toSet();
    for (final MapEntry<String, Map<String, String>> e in hesitation2112I18n.entries) {
      expect(e.value.keys.toSet(), fr, reason: e.key);
      for (final MapEntry<String, String> v in e.value.entries) {
        expect(v.value.trim(), isNotEmpty, reason: '${e.key}.${v.key}');
      }
    }
    for (final String r in <String>[...kHesitationReasons2112]) {
      expect(fr, contains('hes2112_$r'));
      expect(fr, contains('hes2112_a_$r'));
    }
    expect(v565Packs.contains(hesitation2112I18n), isTrue, reason: 'paquet branché');
  });

  test('ask strict : seul { ask: true } compte', () {
    expect(hesitationAsk2112(<String, dynamic>{'ask': true}), isTrue);
    expect(hesitationAsk2112(<String, dynamic>{'ask': false}), isFalse);
    expect(hesitationAsk2112(<String, dynamic>{'ask': 'true'}), isFalse);
    expect(hesitationAsk2112(null), isFalse);
    expect(hesitationAsk2112('<html>404</html>'), isFalse);
  });

  testWidgets('ask=false : rien affiché', (t) async {
    stub(ask: () async => false);
    await open(t);
    expect(asked, <String>[kPost]);
    expect(k('hes2112_card'), findsNothing);
    expect(sent, isEmpty);
  });

  testWidgets('404 / erreur (route absente) : rien affiché', (t) async {
    // Le vrai fetch attrape tout ; ici on simule ce qu'il rend : false.
    stub(ask: () async => false);
    await open(t);
    expect(k('hes2112_card'), findsNothing);
    // Et sans ApiClient enregistré, le fetch par défaut répond false sans lever.
  });

  test('vraies fonctions : 404 / erreur / sans client = false ; ask:true = true ; POST ignore les erreurs', () async {
    expect(await realFetch(kPost), isFalse, reason: 'aucun ApiClient');
    final _FakeApi e404 = _FakeApi(() => ApiException('Not found', statusCode: 404));
    Get.put<ApiClient>(e404);
    expect(await realFetch(kPost), isFalse, reason: '404 : route pas encore en ligne');
    expect(e404.calls.single, 'GET /owner-signals/hesitation $kPost auth=true');
    Get.reset();
    Get.put<ApiClient>(_FakeApi(() => const SocketException('hors ligne')));
    expect(await realFetch(kPost), isFalse);
    Get.reset();
    Get.put<ApiClient>(_FakeApi(() => <String, dynamic>{'ask': false}));
    expect(await realFetch(kPost), isFalse);
    Get.reset();
    final _FakeApi ok = _FakeApi(() => <String, dynamic>{'ask': true});
    Get.put<ApiClient>(ok);
    expect(await realFetch(kPost), isTrue);
    expect(await realFetch(''), isFalse, reason: 'sans demande, aucun appel');
    await realSend(kPost, 'trust'); // le faux serveur lève : jamais remonté
    expect(ok.calls.last, 'POST /owner-signals/hesitation {postId: $kPost, reason: trust} auth=true');
  });

  for (final String r in kHesitationReasons2112) {
    testWidgets('réponse « $r » → POST $r, phrase, puis disparition', (t) async {
      stub(ask: () async => true);
      await open(t);
      expect(k('hes2112_card'), findsOneWidget);
      await t.tap(k('hes2112_$r'));
      await t.pump();
      expect(sent, <List<String>>[<String>[kPost, r]]);
      await t.pump(const Duration(milliseconds: 400));
      expect(k('hes2112_thanks'), findsOneWidget);
      expect(find.text(hesitation2112I18n['fr']!['hes2112_a_$r']!), findsOneWidget);
      await t.pump(const Duration(seconds: 3));
      await t.pump(const Duration(milliseconds: 600));
      expect(k('hes2112_thanks'), findsNothing);
      expect(k('hes2112_card'), findsNothing);
      // Réouverture de la liste dans la même session : plus jamais.
      await t.pumpWidget(const SizedBox());
      await open(t);
      expect(k('hes2112_card'), findsNothing);
      expect(sent.length, 1);
    });
  }

  testWidgets('croix → dismissed, la carte disparaît aussitôt', (t) async {
    stub(ask: () async => true);
    await open(t);
    await t.tap(k('hes2112_close'));
    await t.pump();
    expect(sent, <List<String>>[<String>[kPost, 'dismissed']]);
    await t.pump(const Duration(milliseconds: 600));
    expect(k('hes2112_card'), findsNothing);
    expect(k('hes2112_thanks'), findsNothing);
  });

  testWidgets('double appui : un seul POST', (t) async {
    stub(ask: () async => true);
    await open(t);
    await t.tap(k('hes2112_price'));
    await t.pump(const Duration(milliseconds: 50));
    // L'ancienne carte s'efface encore (fondu) : un 2e appui ne compte pas.
    await t.tap(k('hes2112_trust').first, warnIfMissed: false);
    await t.tap(k('hes2112_close').first, warnIfMissed: false);
    await t.pump();
    expect(sent, <List<String>>[<String>[kPost, 'price']]);
    await t.pump(const Duration(seconds: 4));
  });

  testWidgets('9 langues à 375 px : aucun débordement', (t) async {
    t.view.physicalSize = const Size(375 * 3, 812 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    for (final String l in hesitation2112I18n.keys) {
      for (final Brightness b in Brightness.values) {
        resetHesitation2112();
        stub(ask: () async => true);
        await t.pumpWidget(const SizedBox());
        await t.pumpWidget(app(b: b, locale: Locale(l)));
        await t.pump(const Duration(milliseconds: 1600));
        await t.pump(const Duration(milliseconds: 400));
        expect(k('hes2112_card'), findsOneWidget, reason: l);
        expect(t.takeException(), isNull, reason: '$l $b');
        await t.tap(k('hes2112_trust'));
        await t.pump(const Duration(milliseconds: 400));
        expect(t.takeException(), isNull, reason: '$l $b merci');
        await t.pump(const Duration(seconds: 4));
      }
    }
  });

  final String? shots = Platform.environment['HES2112_SHOTS'];
  testWidgets('captures 375 px clair + sombre', (t) async {
    if (shots == null) return;
    t.view.physicalSize = const Size(375 * 2, 420 * 2);
    t.view.devicePixelRatio = 2;
    addTearDown(t.view.reset);
    await t.runAsync(_loadFonts);
    for (final Brightness b in Brightness.values) {
      final String n = b == Brightness.light ? 'clair' : 'sombre';
      resetHesitation2112();
      stub(ask: () async => true);
      await t.pumpWidget(const SizedBox());
      await t.pumpWidget(RepaintBoundary(key: const ValueKey<String>('shot'), child: app(b: b)));
      await t.pump(const Duration(milliseconds: 1600));
      await t.pump(const Duration(milliseconds: 400));
      await _shot(t, '$shots/hes2112_375_${n}_question.png');
      await t.tap(k('hes2112_price'));
      await t.pump(const Duration(milliseconds: 300));
      await t.pump(const Duration(milliseconds: 300));
      expect(sent.length, 1);
      expect(k('hes2112_thanks'), findsOneWidget);
      expect(k('hes2112_card'), findsNothing);
      await t.pump(const Duration(milliseconds: 400));
      await _shot(t, '$shots/hes2112_375_${n}_reponse.png');
      await t.pump(const Duration(seconds: 4));
    }
  });
}

Future<void> _loadFonts() async {
  await home640LoadIconFont();
  for (final String face in <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Black']) {
    final File f = File('assets/fonts/Inter-$face.ttf');
    if (!f.existsSync()) continue;
    final bytes = f.readAsBytesSync();
    await (FontLoader('Inter')..addFont(Future<ByteData>.value(ByteData.view(bytes.buffer)))).load();
  }
}

Future<void> _shot(WidgetTester t, String path) async {
  final RenderRepaintBoundary rb =
      t.renderObject(find.byKey(const ValueKey<String>('shot'))) as RenderRepaintBoundary;
  debugDisableShadows = false;
  rb.markNeedsPaint();
  await t.pump();
  try {
    await t.runAsync(() async {
      final ui.Image img = await rb.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(File(path).parent.path).createSync(recursive: true);
      File(path).writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    rb.markNeedsPaint();
    await t.pump();
  }
}
