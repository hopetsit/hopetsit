// 668 — toucher la notification d'une AUTRE conversation ouvre bien celle-ci,
// et personne ne reçoit le message destiné à l'autre.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

const String kOther = 'cccccccccccccccccccccc99';

void main() {
  setUpAll(bSetUpAll);
  tearDown(bTearDown);

  for (final String role in <String>['owner', 'sitter']) {
    testWidgets('$role : A ouverte → lien vers B → B, puis retour → A', (t) async {
      await t.runAsync(() => bSetUp(role));
      final bool owner = role == 'owner';
      navWrapperMounted.value = true; // le menu de l'app est là
      addTearDown(() => navWrapperMounted.value = false);
      sServe(owner: owner);
      await bPump(t, const Scaffold(body: SizedBox.shrink()), kClair);
      // Même nom de page que dans l'app (GetX ignore deux écrans du même nom).
      if (owner) {
        unawaited(Get.to<void>(() => IndividualChatScreen(conversationId: kConvId, contactName: 'Léa', contactImage: '')));
      } else {
        sChat(false); // pose le contrôleur
        unawaited(Get.to<void>(() => SitterIndividualChatScreen(conversationId: kConvId, contactName: 'Camille', contactImage: '')));
      }
      await bSettle(t, frames: 10);
      await bSettle(t, frames: 6);
      String current() => owner
          ? Get.find<ChatController>().currentChatId.value
          : Get.find<SitterChatController>().currentChatId.value;
      TextEditingController shared() => owner
          ? Get.find<ChatController>().messageController
          : Get.find<SitterChatController>().messageController;
      String shown() => owner
          ? t.widgetList<IndividualChatScreen>(find.byType(IndividualChatScreen)).last.conversationId
          : t.widgetList<SitterIndividualChatScreen>(find.byType(SitterIndividualChatScreen)).last.conversationId;
      expect(current(), kConvId);

      await t.enterText(find.byType(TextField).last, 'Brouillon pour A');
      await t.pump(const Duration(milliseconds: 100));

      unawaited(DeepLinkService.instance.openRoute('/chat/$kOther'));
      await bSettle(t, frames: 14);
      for (int i = 0; i < 12; i++) {
        await t.pump(const Duration(milliseconds: 600));
      }
      expect(shown(), kOther);
      expect(current(), kOther);
      expect(shared().text, isEmpty, reason: 'le brouillon de A ne passe pas chez B');

      // Clavier ouvert dans B : A, cachée dessous, ne reprend pas la main.
      t.view.viewInsets = const FakeViewPadding(bottom: 300);
      await bSettle(t, frames: 4);
      t.view.resetViewInsets();
      await bSettle(t, frames: 4);
      expect(current(), kOther);

      Get.back<void>();
      await bSettle(t, frames: 14);
      expect(shown(), kConvId);
      expect(current(), kConvId, reason: 'de retour dans A, on écrit à A');

      await t.pumpWidget(const SizedBox.shrink());
      for (int i = 0; i < 6; i++) {
        await t.pump(const Duration(seconds: 10));
      }
    });
  }
}
