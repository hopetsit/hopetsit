// 676 (lot N, partie 3) — les trois dernières lignes de la conversation unique, hors de la conversation elle-même.
import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/foreground_alert664.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/views/meet667/book_now667.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';

const String t1 = 'aaaaaaaaaaaaaaaaaaaaaa01', t2 = 'bbbbbbbbbbbbbbbbbbbbbb02', old2 = 'cccccccccccccccccccccc77';
Map<String, dynamic> _thread(String id) => <String, dynamic>{
      'conversationId': id, 'viewerSide': id == t1 ? 'provider' : 'owner', 'viewerRole': id == t1 ? 'sitter' : 'owner',
      'otherRole': id == t1 ? 'owner' : 'sitter', 'otherId': id == t1 ? 'john-o' : 'john-s', 'aliases': <String>[if (id == t2) old2],
    };
Map<String, dynamic> _pair() => <String, dynamic>{'threads': <dynamic>[_thread(t1), _thread(t2)]};

void main() {
  setUpAll(bSetUpAll);
  tearDown(() async {
    ChatPairs676.clear();
    ChatPairs676.openId = '';
    SocketService.visibleConversationId = '';
    await bTearDown();
  });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    for (final String id in <String>[t2, old2]) {
      testWidgets('$role : notification de l\'autre réservation (${id == t2 ? 'fil' : 'ancien identifiant'}) → la bonne personne, son nom, sa photo', (WidgetTester t) async {
        await t.runAsync(() => bSetUp(role));
        navWrapperMounted.value = true;
        addTearDown(() => navWrapperMounted.value = false);
        lotdResponder = (req) => req.url.path.endsWith('/conversations/list')
            ? <String, dynamic>{'par': 'personne', 'conversations': <dynamic>[<String, dynamic>{'id': t1, 'otherParty': <String, dynamic>{'id': 'john-o', 'name': 'John Roy', 'role': 'owner', 'avatar': 'https://x.test/john.jpg'}, ..._pair()}]}
            : const <String, dynamic>{};
        await bPump(t, const Scaffold(body: SizedBox.shrink()), kClair);
        unawaited(DeepLinkService.instance.openRoute('/chat/$id'));
        await bSettle(t, frames: 14);
        final ({String name, String image}) got = role == 'owner'
            ? (() { final IndividualChatScreen s = t.widget(find.byType(IndividualChatScreen)); return (name: s.contactName, image: s.contactImage); })()
            : (() { final SitterIndividualChatScreen s = t.widget(find.byType(SitterIndividualChatScreen)); return (name: s.contactName, image: s.contactImage); })();
        expect(got.name, 'John Roy');
        expect(got.image, 'https://x.test/john.jpg');
        await t.pumpWidget(const SizedBox.shrink());
        for (int i = 0; i < 6; i++) {
          await t.pump(const Duration(seconds: 10));
        }
      });
    }
  }

  testWidgets('un fil de la personne à l\'écran : aucun de ses fils ne fait de bannière ; une autre personne, oui', (WidgetTester t) async {
    await t.runAsync(() => bSetUp('owner'));
    await bPump(t, const Scaffold(body: SizedBox.shrink()), kClair);
    AlertOutcome664 alert(String conv, String id) =>
        ForegroundAlert664.show(payload: <String, dynamic>{'type': 'new_message', 'conversationId': conv, 'messageId': id, 'sound': 'silent'}, title: 'John', body: 'Coucou', sound: 'silent');
    ChatPairs676.put(ChatPair676.tryParse(_pair())!);
    ChatPairs676.openId = t1;
    SocketService.visibleConversationId = t1;
    expect(alert(t1, 'a'), AlertOutcome664.muted);
    expect(alert(t2, 'b'), AlertOutcome664.muted);
    expect(alert(old2, 'c'), AlertOutcome664.muted);
    expect(alert('dddddddddddddddddddddd99', 'd'), isNot(AlertOutcome664.muted));
    await t.pumpWidget(const SizedBox.shrink());
    await t.pump(const Duration(seconds: 20));
  });

  test('le push reçu app ouverte pose la même question (lu dans le code : le chemin passe par Firebase)', () {
    final String src = File('lib/services/push_notification_service.dart').readAsStringSync();
    expect(src, contains('(chatConversationId == SocketService.visibleConversationId || ChatPairs676.isOpen(chatConversationId))'));
  });

  test('carte de la rencontre : plus de « Réserver » sur une demande close ou masquée, dans les deux états', () {
    ChatContext0812 c(String state, {bool off = false}) => ChatContext0812.tryParse(<String, dynamic>{
          'context': <String, dynamic>{'state': state, 'viewerSide': 'owner', 'applicationId': 'a1', 'nextAction': state == 'application_waiting_owner' ? 'choose' : null, if (off) 'requestOffline676': true},
        })!;
    for (final String s in <String>['application_waiting_owner', 'offer_waiting_provider']) {
      expect(bookPath667(c(s), null, peerRole: 'sitter'), BookPath667.candidates, reason: s);
      expect(bookPath667(c(s, off: true), null, peerRole: 'sitter'), BookPath667.none, reason: s);
    }
  });
}
