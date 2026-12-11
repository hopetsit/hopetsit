// 655 (audit ZOE n°15) — après la candidature, la carte dit la suite
// (« C'est parti ! Camille compare les profils… ») et « Retirer ma
// candidature » devient un lien discret (plus de pilule cochée verte).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';

import 'lotd_harness.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart' as apply661;

const _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

void main() {
  // 661 — ces tests décrivent la fiche prestataire d'AVANT (grille visible,
  // « Proposer mes services ») ; la nouvelle (résumé, détails repliés, barre
  // « Postuler ») est couverte par test/apply661_test.dart.
  setUpAll(() => apply661.Apply661.on = false);
  tearDownAll(apply661.Apply661.reset);
  setUp(() async => lotdSetUp(role: 'sitter'));
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  Widget card({required VoidCallback onSend, bool sent = true, Locale locale = const Locale('fr', 'FR'), String role = 'sitter'}) =>
      lotdApp(
        Scaffold(
          body: SingleChildScrollView(
            child: PetPostCard(
              userName: 'Camille Durand',
              userEmail: '',
              petImages: const <String>[],
              isNetworkImage: false,
              likeCount: 0,
              commentCount: 0,
              dateRange: '25 → 28 déc.',
              serviceTypes: role == 'walker' ? 'dog_walking' : 'house_sitting',
              location: 'Paris',
              viewerRole: role,
              onSendRequest: onSend,
              isCancelRequest: sent,
              requestButtonText: 'Annuler la demande',
            ),
          ),
        ),
        locale: locale,
      );

  testWidgets('candidature envoyée : la suite dite, prénom seul, lien discret qui retire', (t) async {
    int taps = 0;
    lotdPhone(t, width: 375, height: 812);
    await t.pumpWidget(card(onSend: () => taps++));
    await lotdSettle(t, frames: 6);
    expect(t.takeException(), isNull);
    expect(find.text("C'est parti ! Camille compare les profils : on te prévient dès que ta candidature est retenue."), findsOneWidget);
    expect(find.textContaining('Durand compare'), findsNothing);
    expect(find.text('Annuler la demande'), findsNothing);
    expect(find.text('Demande envoyée'), findsNothing);
    final link = find.byKey(const ValueKey<String>('post655_withdraw'));
    expect(link, findsOneWidget);
    expect(find.text('Retirer ma candidature'), findsOneWidget);
    await t.ensureVisible(link);
    await t.tap(link);
    await lotdSettle(t, frames: 2);
    expect(taps, 1, reason: 'même action qu\'avant (retirer la candidature)');
  });

  testWidgets('pas encore envoyée : « Proposer mon service » inchangé, pas de bloc', (t) async {
    lotdPhone(t, width: 375, height: 812);
    await t.pumpWidget(card(onSend: () {}, sent: false));
    await lotdSettle(t, frames: 6);
    expect(find.byKey(const ValueKey<String>('post655_next')), findsNothing);
    expect(find.byKey(const ValueKey<String>('post655_withdraw')), findsNothing);
  });

  for (final l in _langs) {
    for (final role in const ['sitter', 'walker']) {
      testWidgets('320×568, ×1,5, $l, $role : aucun débordement', (t) async {
        lotdPhone(t, width: 320, height: 568);
        t.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(t.platformDispatcher.clearTextScaleFactorTestValue);
        await t.pumpWidget(card(onSend: () {}, locale: Locale(l), role: role));
        await lotdSettle(t, frames: 6);
        expect(t.takeException(), isNull, reason: '$l $role');
        expect(find.byKey(const ValueKey<String>('post655_next')), findsOneWidget);
        expect(find.byKey(const ValueKey<String>('post655_withdraw')), findsOneWidget);
      });
    }
  }
}
