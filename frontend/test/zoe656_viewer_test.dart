// 656 (ZOE, 06/12/2026) — visionneuse photo : « Fermer » en toutes lettres,
// photo encadrée, « Supprimer » seulement dans sa propre galerie.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/widgets/photo_viewer_screen.dart';

const _close = ValueKey<String>('photo_viewer_close');
const _delete = ValueKey<String>('photo_viewer_delete');
const _urls = <String>['https://example.com/a.jpg', 'https://example.com/b.jpg'];

Widget _host(Widget viewer) => ScreenUtilInit(
      designSize: const Size(393, 852),
      builder: (_, __) => GetMaterialApp(
        home: Builder(
          builder: (BuildContext context) => Scaffold(
            body: Center(
              child: TextButton(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(builder: (_) => viewer),
                ),
                child: const Text('ouvrir'),
              ),
            ),
          ),
        ),
      ),
    );

Future<void> _open(WidgetTester tester, Widget viewer) async {
  await tester.pumpWidget(_host(viewer));
  await tester.tap(find.text('ouvrir'));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
}

/// La visionneuse a un indicateur qui tourne : pas de `pumpAndSettle`.
Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 6; i++) {
    await tester.pump(const Duration(milliseconds: 150));
  }
}

void main() {
  testWidgets('photos d\'un autre : pas de bouton Supprimer, Fermer ferme', (tester) async {
    await _open(tester, const PhotoViewerScreen(urls: _urls));
    expect(find.byKey(_delete), findsNothing);
    // Le libellé est écrit (clé de traduction ici, « Fermer » dans l'app).
    expect(find.descendant(of: find.byKey(_close), matching: find.text('common_close')), findsOneWidget);
    await tester.tap(find.byKey(_close));
    await _settle(tester);
    expect(find.byType(PhotoViewerScreen), findsNothing);
  });

  testWidgets('la photo est encadrée : elle ne touche ni le haut ni le bas de l\'écran', (tester) async {
    await _open(tester, const PhotoViewerScreen(urls: _urls));
    final Rect page = tester.getRect(find.byType(PageView));
    final Size screen = tester.view.physicalSize / tester.view.devicePixelRatio;
    expect(page.top, greaterThanOrEqualTo(60));
    expect(page.bottom, lessThanOrEqualTo(screen.height - 20));
  });

  testWidgets('sa galerie : Supprimer appelle la suppression avec la photo affichée, puis ferme', (tester) async {
    final List<String> asked = <String>[];
    await _open(
      tester,
      PhotoViewerScreen(
        urls: _urls,
        initialIndex: 1,
        onDelete: (BuildContext _, String url) async {
          asked.add(url);
          return true;
        },
      ),
    );
    await tester.tap(find.byKey(_delete));
    await _settle(tester);
    expect(asked, <String>['https://example.com/b.jpg']);
    expect(find.byType(PhotoViewerScreen), findsNothing);
  });

  testWidgets('suppression refusée ou ratée : la visionneuse reste ouverte', (tester) async {
    await _open(
      tester,
      PhotoViewerScreen(urls: _urls, onDelete: (BuildContext _, String __) async => false),
    );
    await tester.tap(find.byKey(_delete));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.byType(PhotoViewerScreen), findsOneWidget);
  });

  testWidgets('glisser vers le bas ferme la visionneuse', (tester) async {
    await _open(tester, const PhotoViewerScreen(urls: _urls));
    await tester.drag(find.byType(PageView), const Offset(0, 260));
    await _settle(tester);
    expect(find.byType(PhotoViewerScreen), findsNothing);
  });
}
