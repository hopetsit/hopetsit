// 667 (PAM, 15/12/2026 — Réservations « dans le même design » que les accueils
// v2) — le kit `booking667_kit.dart` : onglets fixes, états vide / chargement /
// erreur, pastille d'état, bouton d'action, en-tête. Vérifié à 320 px, texte
// ×1,3, polonais et allemand, clair et sombre : aucune erreur, aucun
// débordement, aucun aplat terne (mesuré sur l'écran rendu), mêmes clés et
// même comportement « en cours » qu'avant.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/ui661.dart';

import 'gris667_rendu.dart';

Widget _app(Widget body, {Brightness b = Brightness.light, Locale l = const Locale('fr', 'FR'), double text = 1}) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = l;
  return ScreenUtilInit(
    designSize: const Size(393, 852),
    builder: (_, __) => GetMaterialApp(
      debugShowCheckedModeBanner: false,
      translations: AppTranslations(),
      locale: l,
      fallbackLocale: const Locale('en', 'US'),
      theme: ThemeData(brightness: b, useMaterial3: true),
      builder: (BuildContext c, Widget? child) => MediaQuery(
        data: MediaQuery.of(c).copyWith(textScaler: TextScaler.linear(text)),
        child: child!,
      ),
      home: Scaffold(body: Scope667(child: body)),
    ),
  );
}

void _phone(WidgetTester t, double w, double h) {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
}

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);
  tearDown(() {
    AppColors.activeRoleOverride = null;
    Get.reset();
  });

  for (final Brightness b in Brightness.values) {
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      testWidgets('onglets fixes à parts égales, $role ${b.name} (pl, 320 px, texte ×1,3)', (t) async {
        _phone(t, 320, 640);
        AppColors.activeRoleOverride = role;
        final Color accent = AppColors.roleAccent(role);
        final List<String> taps = <String>[];
        await t.pumpWidget(_app(
          ResaTabs667(
            values: const <String>['meetings', 'requests', 'history'],
            selected: 'meetings',
            label: (String v) => 'resa664_tab_$v'.tr,
            icon: (String v) => Icons.event_available_rounded,
            accent: accent,
            counts: const <String, int>{'requests': 2},
            onSelected: taps.add,
          ),
          b: b,
          l: const Locale('pl', 'PL'),
          text: 1.3,
        ));
        await t.pump(const Duration(milliseconds: 300));
        expect(t.takeException(), isNull);
        // Même largeur pour les 3 onglets (aucun défilement).
        final List<double> widths = <double>[
          for (final String v in <String>['meetings', 'requests', 'history'])
            t.getSize(find.byKey(ValueKey<String>('booking_tab_$v'))).width,
        ];
        expect(widths.toSet().length, 1, reason: '$widths');
        expect(find.byType(Scrollable), findsNothing);
        expect(find.text('2'), findsOneWidget);
        await t.tap(find.byKey(const ValueKey<String>('booking_tab_history')));
        expect(taps, <String>['history']);
        expect(aplatsTernes667(t, base: D667.page(t.element(find.byType(ResaTabs667)))), isEmpty);
      });
    }

    testWidgets('états vide / erreur / chargement, ${b.name} (de, 320 px, texte ×1,3)', (t) async {
      _phone(t, 320, 1400);
      AppColors.activeRoleOverride = 'walker';
      final Color accent = AppColors.roleAccent('walker');
      int retry = 0;
      int cta = 0;
      await t.pumpWidget(_app(
        Column(
          children: <Widget>[
            ResaEmpty667(
              embedded: true,
              icon: Icons.event_available_rounded,
              title: 'resa664_empty_meetings_t'.tr,
              subtitle: 'resa664_empty_meetings_s'.tr,
              ctaLabel: 'resa664_see_requests'.tr,
              onCta: () => cta++,
              accent: accent,
            ),
            SizedBox(height: 420, child: ResaError667(message: 'Request failed (500)', accent: accent, onRetry: () => retry++)),
            SizedBox(height: 400, child: ResaLoading667(accent: accent)),
          ],
        ),
        b: b,
        l: const Locale('de', 'DE'),
        text: 1.3,
      ));
      await t.pump(const Duration(milliseconds: 300));
      expect(t.takeException(), isNull);
      // Jamais le texte technique du serveur.
      expect(find.textContaining('500'), findsNothing);
      await t.tap(find.byKey(const ValueKey<String>('booking_empty_cta')));
      await t.tap(find.byKey(const ValueKey<String>('resa667_retry')));
      await t.pump();
      expect(cta, 1);
      expect(retry, 1);
      expect(aplatsTernes667(t, base: D667.page(t.element(find.byType(ResaError667)))), isEmpty);
      await t.pumpWidget(const SizedBox());
    });

    testWidgets('pastille d\'état et bouton d\'action, ${b.name}', (t) async {
      _phone(t, 320, 640);
      AppColors.activeRoleOverride = 'owner';
      final Completer<void> done = Completer<void>();
      int calls = 0;
      await t.pumpWidget(_app(
        Column(
          children: <Widget>[
            const ResaStatusPill667(status: StatusLabel0912(StatusKind0912.toPay, 'Prix accepté · à payer')),
            ResaAction667(
              key: const ValueKey<String>('act'),
              label: 'Payer pour confirmer',
              icon: Icons.credit_card_rounded,
              accent: AppColors.roleAccent('owner'),
              onPressed: () {
                calls++;
                return done.future;
              },
            ),
            ResaAction667(
              key: const ValueKey<String>('danger'),
              label: 'Annuler',
              icon: Icons.close_rounded,
              accent: AppColors.roleAccent('owner'),
              danger: true,
              onPressed: () {},
            ),
          ],
        ),
        b: b,
      ));
      await t.pump();
      // Même comportement qu'ActionPillButton : un Future = « en cours », les
      // appuis suivants sont ignorés jusqu'à la fin.
      await t.tap(find.byKey(const ValueKey<String>('act')));
      await t.pump();
      await t.tap(find.byKey(const ValueKey<String>('act')));
      await t.pump();
      expect(calls, 1);
      expect(find.descendant(of: find.byKey(const ValueKey<String>('act')), matching: find.byType(Primary661)),
          findsOneWidget);
      expect(t.widget<Primary661>(find.byType(Primary661)).loading, isTrue);
      done.complete();
      await t.pump();
      expect(t.widget<Primary661>(find.byType(Primary661)).loading, isFalse);
      await t.tap(find.byKey(const ValueKey<String>('act')));
      expect(calls, 2);
      expect(t.takeException(), isNull);
      expect(aplatsTernes667(t, base: D667.page(t.element(find.byType(ResaStatusPill667)))), isEmpty);
    });

    testWidgets('en-tête : titre jamais coupé, accès dessous à 320 px, ${b.name}', (t) async {
      _phone(t, 320, 640);
      int taps = 0;
      await t.pumpWidget(_app(
        ResaHeader667(
          role: 'sitter',
          title: 'Moje rezerwacje',
          pill: ResaHeaderPill667(
            key: const ValueKey<String>('m0912_header_money'),
            icon: Icons.receipt_long_rounded,
            label: 'Płatności i faktury',
            onTap: () => taps++,
          ),
        ),
        b: b,
        text: 1.3,
      ));
      await t.pump();
      expect(t.takeException(), isNull);
      final Rect title = t.getRect(find.text('Moje rezerwacje'));
      final Rect pill = t.getRect(find.byKey(const ValueKey<String>('m0912_header_money')));
      expect(pill.top, greaterThanOrEqualTo(title.bottom - 1), reason: 'accès sous le titre à 320 px');
      await t.tap(find.byKey(const ValueKey<String>('m0912_header_money')));
      expect(taps, 1);
    });
  }
}
