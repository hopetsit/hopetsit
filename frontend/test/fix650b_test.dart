// 650b — deux petits défauts d'affichage.
//
//   D · feuille des rôles (`SignupWallSheet`) : le libellé du rôle recommandé
//       (« Garde d'animaux ») était rogné (« Garde d'anim… ») par la pastille
//       « Recommandé » posée sur la même ligne. Il doit rester ENTIER, dans
//       les 9 langues, à 320 px, en clair et en sombre.
//   E · carte d'une demande : une promenade publiée SANS heure (dates à
//       minuit UTC) affichait « Heure – 01:00 → 01:00 ». Sans heure réelle,
//       la ligne « Heure » n'apparaît plus ; avec une heure, elle reste.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';

import 'lotd_harness.dart';
import 'package:hopetsit/views/pet_sitter/widgets/short_post_card655.dart' as apply661;

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

const _roles = <String, String>{
  // 667 — la feuille dit « Propriétaire / Gardien / Promeneur » (mêmes mots que
  // la carte et le choix du rôle), plus « Garde d'animaux ».
  'pet_owner': 'pm667_role_owner',
  'pet_sitter': 'pm667_role_sitter',
  'pet_walker': 'pm667_role_walker',
};

PostModel _post(Map<String, dynamic> extra) => PostModel.fromJson(<String, dynamic>{
      'id': 'p1',
      'postType': 'request',
      'body': 'x',
      'serviceTypes': ['dog_walking'],
      'notes': '',
      'images': [],
      'videos': [],
      'likes': [],
      'comments': [],
      'owner': {'id': 'o1', 'name': 'Camille', 'email': '', 'avatar': ''},
      'pets': [],
      ...extra,
    });

/// « 01:00 → 01:00 », « 1h → 1h », « 14:30 → 14:30 » : une plage d'heures
/// identiques, quelle que soit l'écriture.
final RegExp _sameRange = RegExp(r'(\d{1,2}(?::|h)\d{0,2})\s*→\s*\1(?!\d)');

bool _hasSameRange(WidgetTester t) => t
    .widgetList<Text>(find.byType(Text))
    .any((w) => _sameRange.hasMatch(w.data ?? w.textSpan?.toPlainText() ?? ''));

void main() {
  // 661 — ces tests décrivent la fiche prestataire d'AVANT (grille visible,
  // « Proposer mes services ») ; la nouvelle (résumé, détails repliés, barre
  // « Postuler ») est couverte par test/apply661_test.dart.
  setUpAll(() => apply661.Apply661.on = false);
  tearDownAll(apply661.Apply661.reset);
  group('D — feuille des rôles : libellé entier à côté de « Recommandé »', () {
    setUp(() async => lotdSetUp(role: 'owner'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    for (final brightness in Brightness.values) {
      for (final role in _roles.keys) {
        testWidgets('320 px, 9 langues, ${brightness.name}, recommandé = $role',
            (tester) async {
          for (final l in _langs) {
            lotdPhone(tester, width: 320, height: 640);
            await tester.pumpWidget(lotdApp(
              Scaffold(
                key: ValueKey('$l-$role-${brightness.name}'),
                body: Align(
                  alignment: Alignment.bottomCenter,
                  child: SignupWallSheet(trigger: 'test', recommendedRole: role),
                ),
              ),
              locale: Locale(l),
              brightness: brightness,
            ));
            await lotdSettle(tester);
            expect(tester.takeException(), isNull, reason: '$l $role');

            final badge = find.text('guest_wall_recommended'.tr);
            expect('guest_wall_recommended'.tr, isNot('guest_wall_recommended'), reason: l);
            expect(badge, findsOneWidget, reason: '$l $role');

            for (final key in _roles.values) {
              final label = key.tr;
              expect(label, isNot(key), reason: '$l : clé brute $key');
              // Le libellé COMPLET est à l'écran…
              final title = find.text(label);
              expect(title, findsOneWidget, reason: '$l $key');
              // … sans points de suspension ni ligne coupée.
              final p = tester.renderObject<RenderParagraph>(find.descendant(
                  of: title, matching: find.byType(RichText)));
              expect(p.didExceedMaxLines, isFalse, reason: '$l $key rogné');
              final painter = TextPainter(
                text: p.text,
                textDirection: TextDirection.ltr,
                textScaler: p.textScaler,
              )..layout(maxWidth: p.size.width);
              expect(painter.height, lessThanOrEqualTo(p.size.height + 0.5),
                  reason: '$l $key : tout le texte tient dans sa boîte');
              painter.dispose();
            }

            // La pastille ne recouvre jamais le libellé du rôle recommandé.
            final titleRect = tester.getRect(find.text(_roles[role]!.tr));
            final badgeRect = tester.getRect(badge);
            expect(titleRect.overlaps(badgeRect), isFalse, reason: '$l $role');
            // … et reste dans l'écran.
            expect(badgeRect.right, lessThanOrEqualTo(320), reason: '$l $role');
            final bp = tester.renderObject<RenderParagraph>(
                find.descendant(of: badge, matching: find.byType(RichText)));
            expect(bp.didExceedMaxLines, isFalse, reason: '$l pastille rognée');
          }
        });
      }
    }
  });

  group('E — pas de ligne « Heure » sans heure réelle', () {
    setUp(() async => lotdSetUp(role: 'owner'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    // Promenade publiée sans heure : le serveur pose minuit UTC des deux côtés.
    final noTimeUtc = _post({
      'startDate': '2026-12-03T00:00:00.000Z',
      'endDate': '2026-12-03T00:00:00.000Z',
    });
    final noTimeUtcDays = _post({
      'startDate': '2026-12-03T00:00:00.000Z',
      'endDate': '2026-12-05T00:00:00.000Z',
    });
    // Même heure des deux côtés (dates sans heure vues d'un autre fuseau).
    final sameHour = _post({
      'startDate': '2026-12-03T16:00:00.000Z',
      'endDate': '2026-12-03T16:00:00.000Z',
    });
    // Promenade avec une vraie heure (heure locale du téléphone).
    final withTime = PostModel.fromJson(<String, dynamic>{
      'id': 'p2',
      'postType': 'request',
      'body': 'x',
      'serviceTypes': ['dog_walking'],
      'notes': '',
      'images': [],
      'videos': [],
      'likes': [],
      'comments': [],
      'owner': {'id': 'o1', 'name': 'Camille', 'email': '', 'avatar': ''},
      'pets': [],
      'startDate': DateTime(2026, 12, 3, 14).toUtc().toIso8601String(),
      'endDate': DateTime(2026, 12, 3, 15, 30).toUtc().toIso8601String(),
    });

    test('règle : minuit UTC, minuit local, début = fin → pas d\'heure', () {
      expect(PostDateLabel.hasRealTime(noTimeUtc), isFalse);
      expect(PostDateLabel.timeLabel(noTimeUtc), '');
      expect(PostDateLabel.timeLabel(noTimeUtcDays), '');
      expect(PostDateLabel.timeLabel(sameHour), '');
      final localMidnight = _post({
        'startDate': DateTime(2026, 12, 3).toUtc().toIso8601String(),
        'endDate': DateTime(2026, 12, 4).toUtc().toIso8601String(),
      });
      expect(PostDateLabel.timeLabel(localMidnight), '');
      expect(PostDateLabel.timeLabel(_post({})), '', reason: 'dates à prévoir');
      // La date, elle, reste affichée.
      expect(PostDateLabel.dateOnly(noTimeUtc), isNotNull);

      expect(PostDateLabel.hasRealTime(withTime), isTrue);
      // 656 — l'heure s'écrit en phrase, dans la langue de l'app.
      expect(PostDateLabel.timeLabel(withTime), TimePhrase656.range(14, 0, 15, 30));
      expect(PostDateLabel.timePhrase656(DateTime(2026, 12, 3, 14), DateTime(2026, 12, 3, 15, 30), 'fr'),
          'de 14 h à 15 h 30');
      final startOnly = _post({
        'dateMode': 'exact',
        'startDate': DateTime(2026, 12, 3, 9, 15).toUtc().toIso8601String(),
      });
      expect(PostDateLabel.timeLabel(startOnly), TimePhrase656.at(9, 15));
      expect(PostDateLabel.timePhrase656(DateTime(2026, 12, 3, 9, 15), null, 'fr'), 'à 9 h 15');
    });

    Widget card(PostModel post, String viewerRole) => lotdApp(Scaffold(
          body: SingleChildScrollView(
            child: PetPostCard(
              key: ValueKey('${post.id}-${post.startDate}-$viewerRole'),
              userName: 'Camille',
              userEmail: '',
              petImages: const <String>[],
              isNetworkImage: false,
              likeCount: 0,
              commentCount: 0,
              dateRange: PostDateLabel.dateOnly(post),
              serviceTime: PostDateLabel.timeLabel(post),
              serviceTypes: 'dog_walking',
              location: 'Zone test',
              viewerRole: viewerRole,
            ),
          ),
        ));

    for (final viewer in const <String>['owner', 'walker']) {
      testWidgets('carte de la demande vue par « $viewer » (320 px)', (t) async {
        lotdPhone(t, width: 320, height: 812);

        for (final p in <PostModel>[noTimeUtc, noTimeUtcDays, sameHour]) {
          await t.pumpWidget(card(p, viewer));
          await lotdSettle(t, frames: 8);
          expect(t.takeException(), isNull);
          expect(find.text('Heure'), findsNothing, reason: '${p.startDate}');
          // 656 — plus de libellé « Heure » : aucune phrase d'heure non plus.
          expect(find.textContaining(RegExp(r'^(à|de|at|from|o|od) \d')), findsNothing, reason: '${p.startDate}');
          expect(find.textContaining('01:00'), findsNothing);
          expect(_hasSameRange(t), isFalse, reason: 'plage d\'heures identiques');
          // La date reste là.
          expect(find.textContaining('03/12/2026'), findsWidgets);
        }

        await t.pumpWidget(card(withTime, viewer));
        await lotdSettle(t, frames: 8);
        expect(t.takeException(), isNull);
        // 656 — « Heure – 14:00 → 15:30 » devient l'horloge + la phrase seule.
        expect(find.text('Heure'), findsNothing);
        expect(find.byIcon(Icons.schedule_rounded), findsWidgets);
        expect(find.text(TimePhrase656.range(14, 0, 15, 30)), findsOneWidget);
        expect(_hasSameRange(t), isFalse);
      });
    }
  });
}
