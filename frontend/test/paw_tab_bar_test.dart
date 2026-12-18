// 666 (14/12/2026) — barre de navigation validée par Daniel (SPEC.md du pack
// « HoPetSit-Menu-Claude-Code »). Ce test monte la barre SEULE et vérifie :
//   · les 5 onglets s'affichent, un seul est sélectionné ;
//   · badge masqué à 0, « 99+ » à 120 ;
//   · un tap sur chaque onglet rappelle le bon index ;
//   · mesures du SPEC (94 %, 76, 74, 33) ;
//   · la barre ne prend AUCUN tap en dehors d'elle (consigne de Daniel : « le
//     nouveau menu ne doit gêner aucun bouton ») ;
//   · ondes « en direct » : visibles, fixes si les animations sont réduites.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';

const List<String> _labels = <String>['Accueil', 'Chat', 'PawMap', 'Réservations', 'Profil'];

Widget _harness({
  required int index,
  ValueChanged<int>? onTap,
  PawNavRole role = PawNavRole.owner,
  Map<int, int> counts = const <int, int>{},
  int liveFriends = 0,
  bool myLive = false,
  bool lost = false,
  bool reduce = false,
  List<Widget> behind = const <Widget>[],
}) {
  return ScreenUtilInit(
    designSize: const Size(393, 852),
    builder: (_, __) => GetMaterialApp(
      home: Builder(
        builder: (BuildContext c) => MediaQuery(
          data: MediaQuery.of(c).copyWith(disableAnimations: reduce),
          child: Scaffold(
            extendBody: true,
            body: Stack(children: behind),
            bottomNavigationBar: PawTabBar(
              currentIndex: index,
              onTap: onTap ?? (_) {},
              role: role,
              systemInset: 0,
              labels: _labels,
              counts: counts,
              liveFriends: liveFriends,
              myLive: myLive,
              myLiveLost: lost,
            ),
          ),
        ),
      ),
    ),
  );
}

void _size(WidgetTester tester, [Size s = const Size(390, 844)]) {
  tester.view.physicalSize = s;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

Finder _tab(int i) => find.byKey(ValueKey<String>('paw_tab_$i'));

bool _selected(WidgetTester t, int i) => t
    .getSemantics(_tab(i))
    .getSemanticsData()
    .flagsCollection
    .isSelected
    .toBoolOrNull() ??
    false;

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('5 onglets, un seul sélectionné, pour les 3 rôles', (tester) async {
    final handle = tester.ensureSemantics();
    _size(tester);
    for (final PawNavRole role in PawNavRole.values) {
      for (int i = 0; i < 5; i++) {
        await tester.pumpWidget(_harness(index: i, role: role));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: '$role onglet $i');
        for (final String l in _labels) {
          expect(find.text(l), findsOneWidget);
        }
        expect(<int>[for (int k = 0; k < 5; k++) if (_selected(tester, k)) k], <int>[i]);
      }
    }
    handle.dispose();
  });

  testWidgets('badge : masqué à 0, « 7 », « 99+ » à 120, lu par le lecteur d’écran', (tester) async {
    final handle = tester.ensureSemantics();
    _size(tester);
    await tester.pumpWidget(_harness(index: 0, counts: const <int, int>{1: 0, 3: 0}));
    await tester.pumpAndSettle();
    expect(find.byType(PawMenuBadge), findsNothing);
    await tester.pumpWidget(_harness(index: 0, counts: const <int, int>{1: 120, 3: 7}));
    await tester.pumpAndSettle();
    expect(find.text('99+'), findsOneWidget);
    expect(find.text('7'), findsOneWidget);
    expect(tester.getSemantics(_tab(1)).label, 'Chat, 99+');
    expect(tester.getSemantics(_tab(3)).label, 'Réservations, 7');
    expect(tester.getSize(find.byType(PawMenuBadge).first).height, 18);
    handle.dispose();
  });

  testWidgets('un tap sur chaque onglet rappelle le bon index', (tester) async {
    _size(tester);
    for (int i = 0; i < 5; i++) {
      int? tapped;
      await tester.pumpWidget(_harness(index: (i + 1) % 5, onTap: (int v) => tapped = v));
      await tester.pumpAndSettle();
      await tester.tap(_tab(i));
      await tester.pumpAndSettle();
      expect(tapped, i);
    }
  });

  testWidgets('mesures du SPEC : 94 %, 76, PawMap 74 pile au centre, logo 33', (tester) async {
    _size(tester, const Size(400, 844));
    await tester.pumpWidget(_harness(index: 0));
    await tester.pumpAndSettle();
    expect(tester.getSize(find.byType(PawTabBar)).height, 12 + 76);
    final Rect home = tester.getRect(_tab(0));
    final Rect profile = tester.getRect(_tab(4));
    expect(profile.right - home.left, closeTo(400 * 0.94 - 12, 0.6));
    expect(tester.getSize(_tab(0)).height, 76);
    final Rect map = tester.getRect(_tab(2));
    expect(map.width, 74);
    expect(map.center.dx, closeTo(200, 0.6));
    expect(tester.getSize(find.byType(PawMapLogo)).height, 33);
    expect(tester.getRect(_tab(3)).width / profile.width, closeTo(1.25 / 0.75, 0.02));
  });

  testWidgets('la barre ne prend aucun tap au-dessus ni sur les côtés', (tester) async {
    _size(tester);
    final List<String> hits = <String>[];
    Widget btn(String id, {double? left, double? right}) => Positioned(
          left: left,
          right: right,
          bottom: 90,
          child: GestureDetector(
            key: ValueKey<String>(id),
            behavior: HitTestBehavior.opaque,
            onTap: () => hits.add(id),
            child: const SizedBox(width: 60, height: 30),
          ),
        );
    await tester.pumpWidget(_harness(
      index: 2,
      onTap: (int i) => hits.add('nav$i'),
      behind: <Widget>[btn('g', left: 16), btn('d', right: 16), btn('m', left: 165)],
    ));
    await tester.pumpAndSettle();
    for (final String id in <String>['g', 'd', 'm']) {
      await tester.tap(find.byKey(ValueKey<String>(id)));
    }
    await tester.pumpAndSettle();
    expect(hits, <String>['g', 'd', 'm']);
  });

  testWidgets('petit écran 320 et texte ×2 : aucun débordement', (tester) async {
    _size(tester, const Size(320, 568));
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    for (int i = 0; i < 5; i++) {
      await tester.pumpWidget(_harness(index: i, counts: const <int, int>{1: 120, 3: 120}));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    }
  });

  group('ondes « en direct »', () {
    final Finder waves = find.byKey(const ValueKey<String>('paw_tab_waves'));

    test('quand, et de quelle couleur', () {
      expect(pawTabIsLive(liveFriends: 0), isFalse);
      expect(pawTabIsLive(liveFriends: 2), isTrue);
      expect(pawTabIsLive(liveFriends: 0, myLive: true), isTrue);
      expect(pawTabIsLive(liveFriends: 0, myLiveLost: true), isTrue);
      const Color bar = Color(0xFFF5551A);
      PawWaveTones tones({bool sel = false, bool me = false, bool friend = false, bool lost = false}) =>
          pawTabWaveTones(selected: sel, myLive: me, friendLive: friend, bar: bar, myLiveLost: lost);
      for (final bool sel in <bool>[false, true]) {
        // 667 — la couleur dit QUI, jamais quel onglet est ouvert.
        expect(tones(sel: sel, me: true).inner, PawNavTokens.live);
        expect(tones(sel: sel, me: true).outer, PawNavTokens.live);
        expect(tones(sel: sel, friend: true).inner, PawNavTokens.friend);
        expect(tones(sel: sel, friend: true).outer, PawNavTokens.friend);
        expect(tones(sel: sel, me: true, friend: true).inner, PawNavTokens.live);
        expect(tones(sel: sel, me: true, friend: true).outer, PawNavTokens.friend);
        expect(tones(sel: sel, me: true, friend: true, lost: true).inner,
            sel ? kPawRimLost : PawNavTokens.ink);
      }
      // Liseré là où la couleur se perdrait dans le fond.
      expect(tones(me: true).innerEdge, PawNavTokens.cream);
      expect(tones(sel: true, me: true).innerEdge, isNull);
      expect(tones(friend: true).innerEdge, isNull);
      expect(tones(sel: true, friend: true).innerEdge, bar);
    });

    testWidgets('personne en direct : aucune onde ; un ami : ondes animées', (tester) async {
      _size(tester);
      await tester.pumpWidget(_harness(index: 0));
      await tester.pump(const Duration(milliseconds: 400));
      expect(waves, findsNothing);
      await tester.pumpWidget(_harness(index: 0, liveFriends: 1));
      await tester.pump(const Duration(milliseconds: 300));
      final double? a = tester.widget<PawLiveWaves>(waves).t;
      await tester.pump(const Duration(milliseconds: 300));
      final double? b = tester.widget<PawLiveWaves>(waves).t;
      expect(a, isNotNull);
      expect(b, isNot(a));
    });

    testWidgets('animations réduites ou direct perdu : ondes fixes, rien ne tourne', (tester) async {
      _size(tester);
      await tester.pumpWidget(_harness(index: 2, liveFriends: 1, reduce: true));
      await tester.pumpAndSettle();
      expect(tester.widget<PawLiveWaves>(waves).t, isNull);
      await tester.pumpWidget(_harness(index: 0, lost: true));
      await tester.pumpAndSettle();
      expect(tester.widget<PawLiveWaves>(waves).t, isNull);
    });
  });
}
