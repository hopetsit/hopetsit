// 655 (PAM, audit ZOE P1 n°3) — profil ouvert DEPUIS un candidat : barre
// « Choisir {prénom} · {total} » + « Lui parler » + « ← Mes candidats », plus
// de « Réserver · dès X €/j », pas de carte « Détails de la réservation ».
// Ouvert d'ailleurs : inchangé.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/services/self_profiles_service.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/cand_profile_bar655.dart';

import 'lotd_harness.dart';

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const _sitterJson = <String, dynamic>{
  'sitter': <String, dynamic>{'id': 's-lea', 'name': 'Léa Martin', 'dailyRate': 35, 'currency': 'EUR'},
};
const _walkerJson = <String, dynamic>{
  'walker': <String, dynamic>{
    'id': 'w-tom',
    'name': 'Tom Leroy',
    'currency': 'EUR',
    'walkRates': <Map<String, dynamic>>[
      <String, dynamic>{'durationMinutes': 60, 'basePrice': 15, 'enabled': true},
    ],
  },
};

final _choose = find.byKey(const ValueKey<String>('cand655_pf_choose'));
final _talk = find.byKey(const ValueKey<String>('cand655_pf_talk'));
final _back = find.byKey(const ValueKey<String>('cand655_pf_back'));
final _book = find.byKey(const ValueKey<String>('provider_book'));

void main() {
  int chosen = 0, talked = 0;

  setUp(() async {
    await lotdSetUp(role: 'owner');
    SelfProfiles.setIds(const <String>[]);
    lotdResponder = (req) {
      final p = req.url.path;
      if (p.endsWith('/sitters/s-lea')) return _sitterJson;
      if (p.contains('/walkers/')) return _walkerJson;
      return const <String, dynamic>{};
    };
    chosen = 0;
    talked = 0;
  });
  tearDown(() async {
    CandProfileCtx655.current = null;
    SelfProfiles.setIds(const <String>[]);
    await Get.deleteAll(force: true);
    Get.reset();
  });

  CandProfileCtx655 ctx(String providerId, String first, {String total = '134,00 €', String locked = ''}) =>
      CandProfileCtx655(
        applicationId: 'a1',
        providerId: providerId,
        firstName: first,
        total: total,
        lockedLabel: locked,
        onChoose: () async => chosen++,
        onTalk: () async => talked++,
      );

  Future<void> openFromSheet(WidgetTester t, Widget screen, {Locale locale = const Locale('fr', 'FR')}) async {
    await t.pumpWidget(lotdApp(const Scaffold(body: Text('feuille')), locale: locale));
    await lotdSettle(t, frames: 2);
    Get.to(() => screen);
    await lotdSettle(t);
  }

  test('9 langues : clés du profil depuis un candidat', () {
    for (final l in _langs) {
      expect(cand655I18n[l]!['cand655_pf_choose'], contains('{name}'), reason: l);
      expect(cand655I18n[l]!['cand655_pf_back'], isNotEmpty, reason: l);
    }
  });

  for (final role in const ['sitter', 'walker']) {
    final Widget screen = role == 'walker'
        ? const WalkerDetailScreen(walkerId: 'w-tom')
        : const ServiceProviderDetailScreen(sitterId: 's-lea', status: 'pending');
    final String id = role == 'walker' ? 'w-tom' : 's-lea';
    final String first = role == 'walker' ? 'Tom' : 'Léa';

    testWidgets('$role depuis un candidat : Choisir · total, Lui parler, ← Mes candidats ; plus de Réserver', (t) async {
      lotdPhone(t, width: 375, height: 812);
      CandProfileCtx655.current = ctx(id, first);
      await openFromSheet(t, screen);
      expect(t.takeException(), isNull);
      expect(find.text('Choisir $first · 134,00 €'), findsOneWidget);
      expect(_talk, findsOneWidget);
      // retouche BOB : « Lui parler » = bouton carré, bulle seule, libellé
      // pour VoiceOver.
      expect(find.bySemanticsLabel('Lui parler'), findsOneWidget);
      expect(t.getSize(_talk).height, greaterThanOrEqualTo(48)); // 670 — « Écrire » en toutes lettres
      expect(find.text('Écrire'), findsOneWidget);
      expect(find.text('Mes candidats'), findsOneWidget);
      // retouche 2 : « Mes candidats » dans la barre du haut, à côté de la flèche.
      expect((t.getCenter(find.text('Mes candidats')).dy - t.getCenter(find.byKey(const ValueKey<String>('profile670_back'))).dy).abs(), lessThan(6)); // 670 — barre posée sur la photo
      // une seule rangée : « Lui parler » à gauche, « Choisir » plus large à droite.
      expect((t.getCenter(_talk).dy - t.getCenter(_choose).dy).abs(), lessThan(6));
      expect(t.getCenter(_talk).dx, lessThan(t.getCenter(_choose).dx));
      expect(t.getSize(_choose).width, greaterThan(t.getSize(_talk).width));
      // le nom n'est écrit qu'une fois (le portrait), pas de « En attente ».
      final String full = role == 'walker' ? 'Tom Leroy' : 'Léa Martin';
      expect(find.text(full), findsOneWidget, reason: 'le portrait seulement, plus la barre du haut');
      expect(find.text('status_pending_label'.tr), findsNothing);
      expect(_book, findsNothing);
      expect(find.textContaining('Réserver'), findsNothing);
      expect(find.text('sitter_detail_booking_details_title'.tr), findsNothing);
      // Choisir : le profil se referme (retour à la feuille) puis la feuille choisit.
      await t.tap(_choose);
      await lotdSettle(t);
      expect(chosen, 1);
      expect(find.text('feuille'), findsOneWidget);
      expect(find.byWidget(screen), findsNothing);
    });

    testWidgets('$role : Lui parler et ← Mes candidats referment le profil', (t) async {
      lotdPhone(t, width: 375, height: 812);
      CandProfileCtx655.current = ctx(id, first);
      await openFromSheet(t, screen);
      await t.tap(_talk);
      await lotdSettle(t);
      expect(talked, 1);
      expect(chosen, 0);
      Get.to(() => screen);
      await lotdSettle(t);
      await t.tap(_back);
      await lotdSettle(t);
      expect(talked, 1);
      expect(find.text('feuille'), findsOneWidget);
    });

    testWidgets('$role ouvert d\'ailleurs (pas de contexte, ou autre prestataire) : barre d\'avant', (t) async {
      lotdPhone(t, width: 375, height: 812);
      CandProfileCtx655.current = ctx('quelqu-un-d-autre', 'X');
      await openFromSheet(t, screen);
      expect(_book, findsOneWidget);
      expect(_choose, findsNothing);
    });

    for (final l in _langs) {
      testWidgets('$role 320×568, ×1,5, $l : rien ne déborde', (t) async {
        lotdPhone(t, width: 320, height: 568);
        t.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        CandProfileCtx655.current = ctx(id, first, total: '1 184,85 €');
        await openFromSheet(t, screen, locale: Locale(l));
        expect(t.takeException(), isNull, reason: l);
        expect(_choose, findsOneWidget);
        expect(_talk, findsOneWidget);
        // « Choisir X · total » tient sur UNE ligne (réduit, jamais coupé).
        final texts = t.widgetList<Text>(find.descendant(of: _choose, matching: find.byType(Text)));
        expect(texts, isNotEmpty, reason: l);
        for (final tx in texts) {
          expect(tx.maxLines, 1, reason: '$l : ${tx.data}');
        }
      });
    }
  }

  testWidgets('tarif à venir : le libellé de la feuille (« Choisir » verrouillé)', (t) async {
    lotdPhone(t, width: 375, height: 812);
    CandProfileCtx655.current = ctx('s-lea', 'Léa', total: '', locked: 'Pose les dates');
    await openFromSheet(t, const ServiceProviderDetailScreen(sitterId: 's-lea', status: 'pending'));
    expect(find.text('Pose les dates'), findsOneWidget);
  });
}
