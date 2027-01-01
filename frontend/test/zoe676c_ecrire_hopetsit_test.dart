// 676 (ZOE) — « Écrire à HoPetSit » après la correction de BOB : appui, lecteur d'écran, 320 px, sombre, 3 rôles.
import 'dart:ui' show SemanticsAction, SemanticsFlag;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/localization/v565/equipe676_i18n.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/team_chat676/team_chat_screen676.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/views/team_chat676/team_row676.dart';
import 'design667_regles.dart' show contraste667;
import 'lotd_harness.dart';
import 'meet667_bench.dart';

final Finder start = find.byKey(const ValueKey<String>('team676_start'));
Future<void> close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 20));
}

void main() {
  setUpAll(bSetUpAll);
  tearDown(() async { TeamChat676.reset(); await bTearDown(); });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    for (final bool dark in <bool>[false, true]) {
      testWidgets('$role ${dark ? 'sombre' : 'clair'} : 9 langues, 320 px, ×1 et ×1,5', (t) async {
        await t.runAsync(() => bSetUp(role));
        final SemanticsHandle h = t.ensureSemantics();
        for (final String l in equipe676I18n.keys) {
          for (final double x in <double>[1, 1.5]) {
            final ChatRoleTheme th = ChatRoleTheme.forRole(role);
            await bPump(t, Builder(builder: (c) => Scaffold(backgroundColor: D667.page(c), body: TeamStart676(theme: th))), Fmt('$l$x', lang: l, w: 320, h: 568, dark: dark, text: x), frames: 2);
            final String why = '$role $l $x $dark';
            expect(t.takeException(), isNull, reason: why);
            expect(t.getSize(start).height, greaterThanOrEqualTo(48), reason: why);
            final Rect r = t.getRect(start);
            expect(r.left >= 0 && r.right <= 320, isTrue, reason: why);
            final Finder txt = find.text(equipe676I18n[l]!['team676_start']!);
            expect(txt, findsOneWidget, reason: why);
            expect((t.renderObject(find.descendant(of: txt, matching: find.byType(RichText))) as RenderParagraph).didExceedMaxLines, isFalse);
            final SemanticsNode n = t.getSemantics(txt);
            expect(n.label, equipe676I18n[l]!['team676_start'], reason: why);
            expect(n.getSemanticsData().hasAction(SemanticsAction.tap), isTrue, reason: '$why : le lecteur peut appuyer');
            // ignore: deprecated_member_use
            expect(n.getSemanticsData().hasFlag(SemanticsFlag.isButton), isTrue, reason: '$why : annoncé comme un bouton (même élément que son nom)');
          }
        }
        h.dispose();
        await close(t);
      });
    }

    testWidgets('CONTRASTE $role clair : 4,5 au moins (D667.accent le tient)', (t) async {
      await t.runAsync(() => bSetUp(role));
      final ChatRoleTheme th = ChatRoleTheme.forRole(role);
      await bPump(t, Builder(builder: (c) => Scaffold(backgroundColor: D667.page(c), body: TeamStart676(theme: th))), const Fmt('c', w: 320, h: 568), frames: 2);
      final BuildContext c = t.element(start);
      expect(contraste667(D667.accent(c, th.accent), D667.page(c)), greaterThanOrEqualTo(4.5), reason: 'la couleur proposée');
      final Color shown = t.widget<Text>(find.text('Écrire à HoPetSit')).style!.color!;
      await close(t);
      expect(contraste667(shown, const Color(0xFFFFF8F2)), greaterThanOrEqualTo(4.5), reason: 'la couleur affichée');
    });

    testWidgets('$role : vraie liste, un appui ouvre le fil, un double appui une seule fois', (t) async {
      await t.runAsync(() => bSetUp(role));
      if (role != 'owner') Get.put<SitterChatController>(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
      lotdResponder = (r) => r.url.path.contains('/team-chat')
          ? <String, dynamic>{'enabled': true, 'canWrite': true, 'hasMessages': false, 'unread': 0, 'messages': <dynamic>[]} : bEmpty;
      await bPump(t, role == 'owner' ? const ChatScreen() : const SitterChatScreen(), const Fmt('320', w: 320, h: 568), frames: 14);
      expect(start, findsOneWidget);
      expect(t.getRect(start).bottom, lessThanOrEqualTo(568 - kBottom), reason: 'au-dessus de la barre du téléphone');
      await t.tap(start);
      await t.tap(start, warnIfMissed: false);
      await bSettle(t, frames: 8);
      expect(find.byType(TeamChatScreen676, skipOffstage: false), findsOneWidget);
      await close(t);
    });
  }
}
