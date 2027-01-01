// 676 (ZOE, point 8 : « toucher la photo ouvre le profil, PARTOUT, dans les 3 rôles ») — les photos qui ne mènent pas à la fiche.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'design667_harness.dart';
import 'lotd_harness.dart';
import 'maquette676m_harness.dart';
import 'meet667_bench.dart';
import 'zoe676i_dates.dart';

final Finder fiche = find.byWidgetPredicate((Widget w) => w is OwnerProfileViewScreen || w is ServiceProviderDetailScreen || w is WalkerDetailScreen, skipOffstage: false);
Map<String, dynamic> cand(String id, String name) => <String, dynamic>{
      'id': id, 'postId': 'p1', 'status': 'pending', 'createdAt': DateTime.now().toUtc().toIso8601String(), 'description': '',
      'startDate': jour676i(aVenir676i(jours: 5)), 'endDate': jour676i(aVenir676i(jours: 8)),
      'sitter': <String, dynamic>{'id': 's-$id', 'name': name, 'currency': 'EUR'},
      'pricing': <String, dynamic>{'totalPrice': 96, 'appliedRate': 5, 'unit': 'day', 'currency': 'EUR'},
    };
Future<void> close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 20));
}

void main() {
  setUpAll(bSetUpAll);

  testWidgets('propriétaire · « Tes candidats », carte repliée : la photo ouvre la fiche du gardien', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    lotdResponder = (r) => r.url.path.contains('/applications') ? <String, dynamic>{'applications': <dynamic>[cand('a', 'Inès'), cand('b', 'Tom')]} : bEmpty;
    if (!Get.isRegistered<ApplicationsController>()) Get.put(ApplicationsController(ownerRepository: Get.find<OwnerRepository>()));
    await bPump(t, Builder(builder: (c) => Scaffold(body: TextButton(key: const Key('go'), onPressed: () => PostCandidatesSheet.show(context: c, postId: 'p1'), child: const Text('go')))), const Fmt('h', w: 393, h: 1400));
    await t.tap(find.byKey(const Key('go')));
    await bSettle(t, frames: 8);
    final Finder card = find.byKey(const Key('cand661_card_a'));
    final Finder face = find.descendant(of: card.evaluate().isEmpty ? find.byKey(const Key('cand2610_sheet')) : card, matching: find.byWidgetPredicate((w) => const <String>['Avatar662', 'Avatar661'].contains(w.runtimeType.toString())));
    expect(face, findsWidgets);
    await t.tap(face.first);
    await bSettle(t, frames: 6);
    final bool ok = fiche.evaluate().isNotEmpty;
    await close(t);
    await bTearDown();
    expect(ok, isTrue, reason: 'aujourd\'hui : la photo déplie la carte');
  });

  for (final String role in <String>['owner', 'sitter', 'walker']) {
    testWidgets('$role · Mes amis : la photo ouvre l\'ami sur la PawMap (choix de Daniel, v588), « Profil » la fiche', (t) async {
      await Banc667(role: role, size: const Size(393, 1600), respond: friends676).pump(t, () => Pushed676(() => const FriendsScreen()), rounds: 12);
      requestedTab.value = -1;
      pawMapPendingFriend.value = null;
      final Finder face = find.byWidgetPredicate((w) => w.runtimeType.toString().contains('Avatar') && w.runtimeType.toString().startsWith('Friend'));
      expect(face, findsWidgets);
      await t.tap(face.first, warnIfMissed: false);
      await Banc667.settle(t, rounds: 6);
      final bool carte = requestedTab.value != -1 || pawMapPendingFriend.value != null || pawMapPendingIntent.value != null || find.textContaining('carte').evaluate().isNotEmpty;
      final bool ok = fiche.evaluate().isNotEmpty;
      await Banc667.close(t);
      expect(ok, isFalse);
      expect(carte, isTrue, reason: 'la photo d\'un ami mène à la carte');
    });

    testWidgets('$role · conversation : la petite photo d\'une bulle ouvre la fiche', (t) async {
      await t.runAsync(() => bSetUp(role));
      if (role != 'owner') Get.put<SitterChatController>(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
      lotdResponder = (r) => r.url.path.contains('/messages')
          ? <String, dynamic>{'messages': <dynamic>[<String, dynamic>{'id': 'm1', 'body': 'Bonjour', 'type': 'text', 'senderId': 'peer', 'senderRole': 'owner', 'createdAt': DateTime.now().toUtc().toIso8601String()}]}
          : r.url.path.endsWith('/conversations/list')
              ? <String, dynamic>{'conversations': <dynamic>[<String, dynamic>{'id': kConvId, 'lastMessage': 'Bonjour', 'otherParty': <String, dynamic>{'id': 'peer', 'name': 'Ana Lopez', 'role': 'owner'}}]}
              : bEmpty;
      await bPumpPushed(t, role == 'owner' ? IndividualChatScreen(conversationId: kConvId, contactName: 'Ana Lopez', contactImage: '') : SitterIndividualChatScreen(conversationId: kConvId, contactName: 'Ana Lopez', contactImage: ''), kClair, frames: 14);
      final Finder face = find.byWidgetPredicate((w) => w.runtimeType.toString() == 'ChatAvatar' && (w as dynamic).size == 30);
      expect(face, findsOneWidget);
      await t.tap(face, warnIfMissed: false);
      await bSettle(t, frames: 6);
      final bool ok = fiche.evaluate().isNotEmpty;
      await close(t);
      await bTearDown();
      expect(ok, isTrue, reason: 'aujourd\'hui : rien');
    });
  }
}
