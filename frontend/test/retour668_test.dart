// 668 (lot B, 18/12/2026) — la flèche retour de « Réservations » qui ne
// réagissait pas (Daniel, Android).
//
// Cause : `Navigator.canPop()` répond pour TOUTE la pile. Une page ou une
// fenêtre ouverte au-dessus de l'onglet, un redessin pendant ce temps (barres
// système Android, thème, taille du texte) : la flèche apparaissait sur l'onglet racine, y restait une fois la
// fenêtre fermée, et `maybePop()` n'avait rien à fermer. Même défaut dans
// l'en-tête du Chat. Le montage du menu par `Get.offAll`, lui, n'est pas en
// cause (vérifié ici aussi).
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_page0812.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';

const Key _back = ValueKey<String>('tab_header667_back');

Widget _page(String role) => BookingHubPage0812(
      role: role,
      accent: AppColors.roleAccent(role),
      bookings: <BookingModel>[].obs,
      isLoading: false.obs,
      lastError: ''.obs,
      onRefresh: () async {},
      openDetail: (_) {},
    );

/// Même forme que le menu : les onglets restent montés dans un IndexedStack.
class _Shell extends StatelessWidget {
  const _Shell(this.role);
  final String role;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: IndexedStack(index: 0, children: <Widget>[_page(role), const SizedBox()]),
      );
}

Widget _app(Widget home) => ScreenUtilInit(
      designSize: const Size(393, 852),
      builder: (_, __) => GetMaterialApp(
        translations: AppTranslations(),
        locale: const Locale('fr', 'FR'),
        fallbackLocale: const Locale('en', 'US'),
        theme: ThemeData(platform: TargetPlatform.android),
        home: home,
      ),
    );

Future<void> _settle(WidgetTester t) async {
  for (int i = 0; i < 12; i++) {
    await t.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);
  setUp(() => Get.testMode = true);
  tearDown(() {
    AppColors.activeRoleOverride = null;
    Get.reset();
  });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    testWidgets('$role : onglet monté par offAll → jamais de flèche morte', (t) async {
      await t.pumpWidget(_app(const Scaffold(body: Text('connexion'))));
      Get.offAll(() => _Shell(role));
      await _settle(t);
      expect(find.byKey(const ValueKey<String>('resa667_title')), findsOneWidget);
      expect(Get.key.currentState!.canPop(), isFalse, reason: 'le menu est la seule page');
      expect(find.byKey(_back), findsNothing, reason: 'une flèche ici ne ferme rien');
    });

    testWidgets('$role : fenêtre ouverte par-dessus, thème changé → pas de flèche morte', (t) async {
      await t.pumpWidget(_app(_Shell(role)));
      await _settle(t);
      expect(find.byKey(_back), findsNothing);
      showDialog<void>(context: Get.context!, builder: (_) => const AlertDialog(content: Text('fenêtre')));
      await _settle(t);
      Get.changeTheme(ThemeData(platform: TargetPlatform.android, brightness: Brightness.dark));
      await _settle(t);
      Get.key.currentState!.pop();
      await _settle(t);
      expect(find.text('fenêtre'), findsNothing);
      expect(find.byKey(_back), findsNothing);
    });

    testWidgets('$role : barres Android qui changent sous une page ouverte → pas de flèche morte', (t) async {
      addTearDown(t.view.reset);
      await t.pumpWidget(_app(_Shell(role)));
      await _settle(t);
      Get.to(() => const Scaffold(body: Text('dessus')));
      await _settle(t);
      t.view.padding = const FakeViewPadding(top: 90, bottom: 60);
      t.view.viewPadding = const FakeViewPadding(top: 90, bottom: 60);
      await _settle(t);
      Get.back();
      await _settle(t);
      expect(find.text('dessus'), findsNothing);
      expect(find.byKey(_back), findsNothing);
    });

    testWidgets('$role : page empilée → la flèche est là et ferme la page', (t) async {
      await t.pumpWidget(_app(const Scaffold(body: Text('profil'))));
      Get.to(() => _page(role));
      await _settle(t);
      expect(find.byKey(_back), findsOneWidget);
      await t.tap(find.byKey(_back));
      await _settle(t);
      expect(find.byKey(const ValueKey<String>('resa667_title')), findsNothing);
      expect(find.text('profil'), findsOneWidget);
    });
  }

  testWidgets('en-tête du Chat : même règle que Réservations', (t) async {
    Widget header() => Builder(
          builder: (BuildContext c) => Scaffold(
            backgroundColor: Theme.of(c).colorScheme.surface,
            body: TabHeader667(role: 'sitter', title: 'Chat', showBack: Navigator.of(c).canPop()),
          ),
        );
    await t.pumpWidget(_app(header()));
    await _settle(t);
    Get.to(() => const Scaffold(body: Text('dessus')));
    await _settle(t);
    Get.changeTheme(ThemeData(brightness: Brightness.dark));
    await _settle(t);
    Get.back();
    await _settle(t);
    expect(find.text('Chat'), findsOneWidget);
    expect(find.byKey(_back), findsNothing);
    Get.to(header);
    await _settle(t);
    expect(find.byKey(_back), findsOneWidget);
    await t.tap(find.byKey(_back));
    await _settle(t);
    expect(find.byKey(_back), findsNothing);
    expect(find.text('Chat'), findsOneWidget);
  });
}
