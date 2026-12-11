// 661 (Daniel, 09/12 — « 2 ter ») — côté gardien et promeneur : lire une
// demande et postuler. Fiche prestataire (PetPostCard) + barre « Postuler »
// fixe, feuille courte, « Candidature envoyée », prix fixé par le propriétaire.
//
// Captures (rendu de test, vraies polices) :
//   APPLY661_SHOT=<dossier> flutter test test/apply661_test.dart
//   → demande_apres.png, postuler_apres.png, envoyee_apres.png
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/owner_price_estimate661.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'home640_harness.dart';
import 'lotd_harness.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const _locales = <String, Locale>{
  'fr': Locale('fr', 'FR'),
  'en': Locale('en', 'US'),
  'es': Locale('es', 'ES'),
  'de': Locale('de', 'DE'),
  'it': Locale('it', 'IT'),
  'pt': Locale('pt', 'PT'),
  'ko': Locale('ko', 'KR'),
  'ja': Locale('ja', 'JP'),
  'pl': Locale('pl', 'PL'),
};
String get _shots => Platform.environment['APPLY661_SHOT'] ?? '';

Future<void> _loadFonts() async {
  GoogleFonts.config.allowRuntimeFetching = false;
  await home640LoadIconFont();
  for (final fam in <String, List<String>>{
    'Inter': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold', 'Black'],
    'Poppins': <String>['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold'],
  }.entries) {
    const weights = <String, String>{
      'Regular': 'regular', 'Medium': '500', 'SemiBold': '600', 'Bold': '700', 'ExtraBold': '800', 'Black': '900',
    };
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

Future<void> _shotOf(WidgetTester tester, Finder f, String name) async {
  if (_shots.isEmpty) return;
  final RenderRepaintBoundary b = tester.renderObject(f) as RenderRepaintBoundary;
  debugDisableShadows = false;
  b.markNeedsPaint();
  await tester.pump();
  try {
    await tester.runAsync(() async {
      final ui.Image img = await b.toImage(pixelRatio: 2);
      final data = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(_shots).createSync(recursive: true);
      File('$_shots/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
    });
  } finally {
    debugDisableShadows = true;
    b.markNeedsPaint();
    await tester.pump();
  }
}

PostPet _rex() => PostPet(
      id: 'pet1',
      petName: 'Rex',
      avatar: '',
      photos: const <PostImage>[],
      breed: 'Golden retriever',
      age: 3,
      behavior: 'Tire en laisse quand il voit un chat',
    );

/// Aucune clé brute affichée (« apply661_… », « post569_… »).
void _expectNoRawKeys(WidgetTester tester, String lang) {
  final raw = RegExp(r'\b[a-z]+\d{3,4}[a-z]?_[a-z0-9_]+\b');
  for (final e in find.byType(Text, skipOffstage: false).evaluate()) {
    final t = (e.widget as Text);
    final s = t.data ?? t.textSpan?.toPlainText() ?? '';
    expect(raw.hasMatch(s), isFalse, reason: '[$lang] clé brute : « $s »');
  }
  for (final e in find.byType(RichText, skipOffstage: false).evaluate()) {
    final s = (e.widget as RichText).text.toPlainText();
    expect(raw.hasMatch(s), isFalse, reason: '[$lang] clé brute : « $s »');
  }
}

void main() {
  setUpAll(() async {
    Get.testMode = true;
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
    await _loadFonts();
  });

  group('prix fixé par le propriétaire', () {
    PostModel post(Map<String, dynamic> extra) => PostModel.fromJson(<String, dynamic>{
          'id': 'p1',
          'serviceTypes': <String>['dog_walking'],
          'startDate': '2026-12-14T14:00:00Z',
          'budget': 5,
          'budgetCurrency': 'EUR',
          ...extra,
        });

    test('ownerPriceFixed: true → le prestataire touche le prix du propriétaire (5 €), jamais son tarif', () {
      final e = ownerFixedEstimate661(post(<String, dynamic>{'ownerPriceFixed': true}))!;
      expect(e.net, 5);
      expect(e.brut, 6);
      expect(e.currency, 'EUR');
    });
    test('sans le marqueur : comportement d\'avant (null → estimation du profil)', () {
      expect(ownerFixedEstimate661(post(<String, dynamic>{})), isNull);
      expect(ownerFixedEstimate661(post(<String, dynamic>{'ownerPriceFixed': true, 'budget': 0})), isNull);
    });
  });

  group('durée lisible', () {
    setUp(() async => lotdSetUp(role: 'walker'));
    testWidgets('promenade 45 min, garde 3 jours, nuits', (tester) async {
      await tester.pumpWidget(lotdApp(const SizedBox()));
      expect(applyDuration661(serviceType: 'dog_walking', walkMinutes: 45), '45 min');
      expect(
          applyDuration661(
              serviceType: 'pet_sitting', start: DateTime(2026, 12, 14, 9), end: DateTime(2026, 12, 16, 18)),
          '3 jours');
      expect(
          applyDuration661(
              serviceType: 'overnight_stay', start: DateTime(2026, 12, 14, 19), end: DateTime(2026, 12, 15, 9)),
          '1 nuit');
      expect(applyDuration661(serviceType: 'dog_walking'), '');
    });
  });

  group('fiche prestataire : tout dès le premier écran, « Postuler » toujours visible', () {
    const boundary = Key('apply661_shot');
    setUp(() async => lotdSetUp(role: 'walker'));

    Future<void> pumpDetail(WidgetTester tester, String lang,
        {double width = 320, double height = 568, double scale = 1.5, bool sent = false}) async {
      lotdPhone(tester, width: width, height: height);
      if (scale != 1.0) {
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      }
      await tester.pumpWidget(RepaintBoundary(
        key: boundary,
        child: lotdApp(locale: _locales[lang]!, Builder(builder: (ctx) {
          final Color accent = const Color(0xFF16A34A);
          return Scaffold(
            backgroundColor: const Color(0xFFF7F7F8),
            appBar: AppBar(title: Text('post655_request_of'.tr.replaceAll('{name}', 'Camille'))),
            bottomNavigationBar: Padding(
              padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
              child: ApplyBar661(
                accent: accent,
                state: sent ? ApplyBarState661.sent : ApplyBarState661.apply,
                gain: '5 €',
                onApply: () {},
                onTrack: () {},
              ),
            ),
            body: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(12, 8, 12, 24),
              child: PetPostCard(
                userName: 'Camille Durand',
                userEmail: '',
                petImages: const <String>[],
                likeCount: 0,
                commentCount: 0,
                viewerRole: 'walker',
                pets: <PostPet>[_rex()],
                serviceTypes: 'service_dog_walking'.tr,
                dateRange: '14/12/2026',
                serviceTime: '14:00 → 14:45',
                location: 'Paris 17e',
                distanceLabel: '2 km',
                postBody: 'Sonner deux fois, Rex a peur de l\'ascenseur.',
                applyDuration661: '45 min',
                applyGain661: '5 €',
                applyGainNote661: 'apply661_owner_price_note'.tr,
                applyBarShown661: true,
                publishedLabel: 'il y a 2 h',
                onSendRequest: () {},
                isCancelRequest: sent,
                onTrackApplication661: () {},
              ),
            ),
          );
        })),
      ));
      await lotdSettle(tester);
    }

    for (final lang in _langs) {
      testWidgets('[$lang] 320 px, texte ×1,5 : résumé + « Postuler » visibles, aucun débordement, aucune clé brute',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        await pumpDetail(tester, lang);
        expect(tester.takeException(), isNull, reason: '[$lang] débordement ou erreur de rendu');
        final double screenH = tester.view.physicalSize.height / tester.view.devicePixelRatio;
        final double screenW = tester.view.physicalSize.width / tester.view.devicePixelRatio;
        // Le bouton « Postuler » de la barre est entièrement à l'écran.
        final apply = find.byKey(const ValueKey<String>('apply661_bar_apply'));
        expect(apply, findsOneWidget);
        final r = tester.getRect(apply);
        expect(r.top >= 0 && r.bottom <= screenH && r.left >= 0 && r.right <= screenW, isTrue,
            reason: '[$lang] Postuler hors écran : $r');
        // Le résumé commence sur le premier écran ; l'animal, le service et le
        // montant y sont.
        expect(tester.getRect(find.byKey(const ValueKey<String>('apply661_pet'))).top, lessThan(screenH));
        expect(tester.getRect(find.byKey(const ValueKey<String>('apply661_service'))).top, lessThan(screenH));
        expect(find.text('5 €'), findsWidgets);
        // Détails repliés (un appui), consigne visible.
        expect(find.byKey(const ValueKey<String>('apply661_details_toggle')), findsOneWidget);
        expect(find.byKey(const ValueKey<String>('apply661_note')), findsOneWidget);
        _expectNoRawKeys(tester, lang);
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }

    testWidgets('iPhone standard (393 px, texte normal) : service, date, durée, zone, « Tu touches » au-dessus du pli',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await pumpDetail(tester, 'fr', width: 393, height: 852, scale: 1.0);
      expect(tester.takeException(), isNull);
      final double barTop = tester.getRect(find.byKey(const ValueKey<String>('apply661_bar'))).top;
      for (final k in <String>['apply661_pet', 'apply661_service', 'apply661_gain', 'apply661_note']) {
        expect(tester.getRect(find.byKey(ValueKey<String>(k))).bottom, lessThan(barTop), reason: k);
      }
      expect(find.textContaining('45 min'), findsOneWidget);
      // La zone une seule fois (dans le résumé), un seul bouton « Postuler ».
      expect(find.textContaining('Paris 17e'), findsOneWidget);
      expect(find.byKey(const ValueKey<String>('apply661_card_apply')), findsNothing);
      expect(find.byKey(const ValueKey<String>('apply661_bar_apply')), findsOneWidget);
      expect(find.text('Postuler'), findsOneWidget);
      // Favori et partage restent dans le pied de carte.
      expect(find.byIcon(Icons.ios_share_rounded), findsOneWidget);
      expect(find.byIcon(Icons.bookmark_border_rounded).evaluate().length +
          find.byIcon(Icons.bookmark_rounded).evaluate().length, greaterThan(0));
      // Espace insécable avant « : » (typographie française de la traduction).
      expect(find.text("Prix fixé par le propriétaire, versé en entier") /* 661 ZOE : « tu touches » une seule fois */, findsOneWidget);
      // « Tous les détails » s'ouvre en un appui.
      await tester.tap(find.byKey(const ValueKey<String>('apply661_details_toggle')));
      await lotdSettle(tester, frames: 2);
      expect(find.text('Masquer les détails'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey<String>('apply661_details_toggle')));
      await lotdSettle(tester, frames: 2);
      await _shotOf(tester, find.byKey(boundary), 'demande_apres');
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('après l\'envoi : « Candidature envoyée », statut, prochaine étape, « Suivre »',
        timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      await pumpDetail(tester, 'fr', width: 393, height: 852, scale: 1.0, sent: true);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('apply661_bar_track')), findsOneWidget);
      expect(find.text('Candidature envoyée'), findsWidgets);
      expect(find.byKey(const ValueKey<String>('apply661_card_sent')), findsOneWidget);
      expect(find.textContaining('En attente de la réponse de Camille'), findsOneWidget);
      await tester.ensureVisible(find.byKey(const ValueKey<String>('apply661_card_sent')));
      await lotdSettle(tester, frames: 2);
      await _shotOf(tester, find.byKey(boundary), 'envoyee_apres');
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('feuille courte « Ta candidature »', () {
    const boundary = Key('apply661_sheet_shot');
    setUp(() async => lotdSetUp(role: 'sitter'));
    for (final lang in _langs) {
      testWidgets('[$lang] 320 px, texte ×1,5 : montant, « Envoyer ma candidature » visible, rend true',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        lotdPhone(tester, width: 320, height: 568);
        tester.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        bool? result;
        await tester.pumpWidget(RepaintBoundary(
          key: boundary,
          child: lotdApp(locale: _locales[lang]!, Builder(builder: (ctx) {
            return Scaffold(
              body: Center(
                child: GestureDetector(
                  key: const Key('open'),
                  onTap: () async {
                    result = await showApplySheet661(
                      ctx,
                      accent: const Color(0xFF2563EB),
                      pets: <PostPet>[_rex()],
                      service: 'service_pet_sitting'.tr,
                      date: '14/12 → 16/12/2026',
                      time: '09:00',
                      duration: '3',
                      where: 'Paris 17e · 2 km',
                      gain: '120 €',
                      gainNote: 'apply661_owner_price_note'.tr,
                      ownerFirst: 'Camille',
                    );
                  },
                  child: const Text('ouvrir'),
                ),
              ),
            );
          })),
        ));
        await lotdSettle(tester);
        await tester.tap(find.byKey(const Key('open')));
        await lotdSettle(tester, frames: 6);
        expect(tester.takeException(), isNull, reason: '[$lang] débordement');
        final double screenH = tester.view.physicalSize.height / tester.view.devicePixelRatio;
        final send = find.byKey(const ValueKey<String>('apply661_sheet_send'));
        expect(tester.getRect(send).bottom, lessThanOrEqualTo(screenH), reason: '[$lang] Envoyer hors écran');
        expect(find.text('120 €'), findsOneWidget);
        _expectNoRawKeys(tester, lang);
        if (lang == 'fr') {
          // Capture en taille normale plus bas ; ici on vérifie l'envoi.
        }
        await tester.tap(send);
        await lotdSettle(tester, frames: 4);
        expect(result, isTrue);
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }

    testWidgets('capture postuler_apres (393 px)', timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      lotdPhone(tester, width: 393, height: 852);
      await tester.pumpWidget(RepaintBoundary(
        key: boundary,
        child: lotdApp(Builder(builder: (ctx) {
          return Scaffold(
            body: Center(
              child: GestureDetector(
                key: const Key('open'),
                onTap: () => showApplySheet661(
                  ctx,
                  accent: const Color(0xFF2563EB),
                  pets: <PostPet>[_rex()],
                  service: 'service_pet_sitting'.tr,
                  date: '14/12 → 16/12/2026',
                  time: '09:00',
                  duration: '3 jours',
                  where: 'Paris 17e · 2 km',
                  gain: '120 €',
                  gainNote: 'apply661_owner_price_note'.tr,
                  ownerFirst: 'Camille',
                ),
                child: const Text('ouvrir'),
              ),
            ),
          );
        })),
      ));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('open')));
      await lotdSettle(tester, frames: 6);
      expect(tester.takeException(), isNull);
      expect(find.text('Envoyer ma candidature'), findsOneWidget);
      await _shotOf(tester, find.byKey(boundary), 'postuler_apres');
      await tester.tap(find.byKey(const ValueKey<String>('apply661_sheet_cancel')));
      await lotdSettle(tester, frames: 4);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    // 661 (PAM, finition) — même feuille en thème sombre.
    testWidgets('capture postuler_apres, thème sombre (393 px)', timeout: const Timeout(Duration(minutes: 2)), (tester) async {
      lotdPhone(tester, width: 393, height: 852);
      await tester.pumpWidget(RepaintBoundary(
        key: boundary,
        child: lotdApp(brightness: Brightness.dark, Builder(builder: (ctx) {
          return Scaffold(
            body: Center(
              child: GestureDetector(
                key: const Key('open'),
                onTap: () => showApplySheet661(
                  ctx,
                  accent: const Color(0xFF2563EB),
                  pets: <PostPet>[_rex()],
                  service: 'service_pet_sitting'.tr,
                  date: '14/12 → 16/12/2026',
                  time: '09:00',
                  duration: '3 jours',
                  where: 'Paris 17e · 2 km',
                  gain: '120 €',
                  gainNote: 'apply661_owner_price_note'.tr,
                  ownerFirst: 'Camille',
                ),
                child: const Text('ouvrir'),
              ),
            ),
          );
        })),
      ));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const Key('open')));
      await lotdSettle(tester, frames: 6);
      expect(tester.takeException(), isNull);
      expect(find.text('Envoyer ma candidature'), findsOneWidget);
      await _shotOf(tester, find.byKey(boundary), 'postuler_apres_sombre');
      await tester.tap(find.byKey(const ValueKey<String>('apply661_sheet_cancel')));
      await lotdSettle(tester, frames: 4);
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });
}
