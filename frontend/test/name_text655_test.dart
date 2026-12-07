// 655 (lot 6, PAM) — « Camille … » sur la carte « Mes annonces » (vu au
// simulateur, lot5_14) : un nom ne se coupe jamais ; prénom seul si la place
// manque. 320 px, caractères ×1,5.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'package:hopetsit/widgets/name_text655.dart';

import 'lotd_harness.dart';

void main() {
  setUp(() async => lotdSetUp(role: 'owner'));

  test('prénom : premier mot ; mesure : nom entier s\'il tient, sinon prénom', () {
    expect(firstName655('  Camille  Durand '), 'Camille');
    expect(firstName655(''), '');
    final style = GoogleFonts.inter(fontSize: 15);
    expect(fittedName655('Camille Durand', 1000, style: style), 'Camille Durand');
    expect(fittedName655('Camille Durand', 60, style: style), 'Camille');
    expect(fittedName655('Camille Durand', double.infinity, style: style), 'Camille Durand');
  });

  Widget card(double scale) => Builder(
        builder: (ctx) => MediaQuery(
          data: MediaQuery.of(ctx).copyWith(textScaler: TextScaler.linear(scale)),
          child: Scaffold(
            body: SingleChildScrollView(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: PetPostCard(
                  userName: 'Camille Durand',
                  userEmail: '',
                  petImages: const <String>[],
                  serviceTypes: 'Garde',
                  dateRange: '25 → 28 déc.',
                  likeCount: 0,
                  commentCount: 0,
                  viewerRole: 'owner',
                  isReserved: true,
                  reservedProviderRole: 'sitter',
                ),
              ),
            ),
          ),
        ),
      );

  for (final (double w, double scale) in <(double, double)>[(320, 1.5), (320, 1.0), (393, 1.0)]) {
    testWidgets('carte « Mes annonces » réservée — ${w.toInt()} px ×$scale : jamais « … » sur le nom', (tester) async {
      lotdPhone(tester, width: w, height: 1400);
      await tester.pumpWidget(lotdApp(card(scale)));
      await lotdSettle(tester, frames: 6);
      expect(tester.takeException(), isNull);
      final f = find.descendant(
          of: find.byKey(const ValueKey<String>('post_card_owner_name')),
          matching: find.byType(RichText));
      final p = tester.renderObject<RenderParagraph>(f);
      final shown = p.text.toPlainText();
      expect(shown, anyOf('Camille Durand', 'Camille'));
      expect(shown, isNot(contains('…')));
      expect(p.didExceedMaxLines, isFalse);
      if (w == 393 && scale == 1.0) expect(shown, 'Camille Durand');
      // Lot 10 (BOB 06/12) : la pastille « Réservé » est passée sous le nom ;
      // le nom a désormais toute la ligne, il tient en entier même à 320 px
      // ×1.5 (avant : prénom seul faute de place).
      if (scale == 1.5) expect(shown, 'Camille Durand', reason: 'le nom a toute sa ligne');
    });
  }
}
