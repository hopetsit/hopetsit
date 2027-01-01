// 676 (ZOE) — rien sous la barre du téléphone : iPhone 34, Android 0 et 48 ; 320 px, texte ×1,5, sombre, 3 rôles.
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/views/team_chat676/team_chat_screen676.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/views/wallet/my_earnings_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'maquette676m_harness.dart';
import 'meet667_bench.dart';
import 'zoe676c_photos_test.dart' show cand;

const double _h = 568;
String lowest = '';

/// Le bas du plus bas bouton (zone d'appui) réellement touchable, une fois tout défilé.
Future<double> _lowest(WidgetTester t) async {
  for (int again = 0; again < 4; again++) { // une liste paresseuse ne connaît sa fin qu'en y arrivant
  for (final Element e in find.byType(Scrollable).evaluate().toList()) {
    final ScrollableState s = (e as StatefulElement).state as ScrollableState;
    if (s.position.axis == Axis.vertical && s.position.hasContentDimensions && s.widget.axisDirection == AxisDirection.down) s.position.jumpTo(s.position.maxScrollExtent);
  }
  await bSettle(t, frames: 2);
  }
  double low = 0;
  lowest = '';
  for (final Element e in find.byWidgetPredicate((Widget w) => (w is GestureDetector && w.onTap != null && w.behavior != HitTestBehavior.translucent) || (w is InkResponse && w.onTap != null) || (w is ButtonStyleButton && w.onPressed != null)).hitTestable().evaluate()) {
    final RenderBox b = e.renderObject! as RenderBox;
    if (!b.hasSize || b.size.height > 300) continue; // voiles et pages entières
    final double y = b.localToGlobal(b.size.bottomLeft(Offset.zero)).dy;
    if (y > low) {
      low = y;
      lowest = '${e.widget.runtimeType} ${e.widget.key} ${b.localToGlobal(Offset.zero)} ${b.size} ${find.descendant(of: find.byWidget(e.widget), matching: find.byType(Text)).evaluate().map((x) => (x.widget as Text).data).take(3).toList()} ${find.descendant(of: find.byWidget(e.widget), matching: find.byType(Icon)).evaluate().map((x) => (x.widget as Icon).icon).take(2).toList()} PARENTS ${(() { final List<String> l = <String>[]; e.visitAncestorElements((Element a) { final String n = a.widget.runtimeType.toString(); if (!n.startsWith('_') && !<String>['Padding','SizedBox','Semantics','Builder','Material','DecoratedBox','Container','Expanded','Row','Column','Flexible','KeyedSubtree'].contains(n)) l.add(n); return l.length < 8; }); return l; })()}';
    }
  }
  return low;
}

void main() {
  setUpAll(bSetUpAll);
  tearDown(() async { debugBottomInsetForceAndroid = null; TeamChat676.reset(); await bTearDown(); });

  for (final (String phone, double inset, bool android) in <(String, double, bool)>[('iPhone 34', 34, false), ('Android annonce 0', 0, true), ('Android 48', 48, true)]) {
    for (final (String lang, double text, bool dark) in <(String, double, bool)>[('fr', 1, false), ('de', 1.5, true), ('pl', 1.5, false), ('ko', 1.5, true)]) {
      for (final String role in <String>['owner', 'sitter', 'walker']) {
        testWidgets('$phone · $lang ×$text ${dark ? 'sombre' : 'clair'} · $role', (t) async {
          debugBottomInsetForceAndroid = android;
          final double max = _h - (android ? math.max(48, inset) : inset);
          final Fmt f = Fmt(lang, lang: lang, w: 320, h: _h, dark: dark, text: text);
          Future<void> go(String name, Widget Function() page, {Future<void> Function()? after}) async {
            await t.runAsync(() => bSetUp(role));
            if (role != 'owner') Get.put<SitterChatController>(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
            lotdResponder = (r) => r.url.path.contains('/team-chat')
                ? <String, dynamic>{'enabled': true, 'canWrite': true, 'hasMessages': true, 'unread': 0, 'messages': <dynamic>[<String, dynamic>{'id': 'a', 'from': 'team', 'text': 'Bonjour', 'createdAt': DateTime.now().toIso8601String()}]}
                : r.url.path.contains('/applications') ? <String, dynamic>{'applications': <dynamic>[cand('a', 'Inès'), cand('b', 'Tom')]}
                : wallet676(r) ?? friends676(r) ?? lServe(r);
            await bPumpPushed(t, Builder(builder: (_) => page()), f);
            t.view.padding = FakeViewPadding(top: 24, bottom: inset);
            t.view.viewPadding = FakeViewPadding(top: 24, bottom: inset);
            await bSettle(t, frames: 4);
            if (after != null) await after();
            expect(t.takeException(), isNull, reason: name);
            final double low = await _lowest(t);
            expect(t.takeException(), isNull, reason: '$name (en bas)');
            expect(low, greaterThan(0), reason: '$name : aucun bouton');
            expect(low, lessThanOrEqualTo(max + 0.5), reason: '$name : un bouton finit sous la barre du téléphone : $lowest');
            await t.pumpWidget(const SizedBox.shrink());
            await t.pump(const Duration(seconds: 20));
          }

          await go('HoPetSit', () => Builder(builder: (_) { TeamChat676.load(); return const TeamChatScreen676(); }), after: () async { await t.runAsync(TeamChat676.load); await bSettle(t, frames: 3); });
          await go('portefeuille', () => const WalletScreen());
          await go('mes gains', () => const MyEarningsScreen());
          await go('amis', () => const FriendsScreen());
          await go('famille', () => const FriendsScreen(initialIndex: 3));
          await go('fiche du propriétaire', () => const OwnerProfileViewScreen(ownerId: 'o9', ownerName: 'Camille Durand'), after: null);
          await go('retour', () => ReturnStatus667Screen(booking: lBooking(extra: <String, dynamic>{'paymentStatus': 'paid', 'status': 'paid', 'confirmationStatus': 'confirmed'}), role: role, confirmed: true));
          await go('conversation', () => role == 'owner' ? IndividualChatScreen(conversationId: kConvId, contactName: 'Ana', contactImage: '') : SitterIndividualChatScreen(conversationId: kConvId, contactName: 'Ana', contactImage: ''));
          if (role == 'owner') {
            await go('paiement', () => AirwallexPaymentScreen(booking: lBooking(), totalAmount: 30, currency: 'EUR', providerType: 'walker'));
            await go('publier', () => const PublishReservationRequestScreen());
            await go('candidats', () => Scaffold(body: Builder(builder: (c) => Center(child: TextButton(key: const Key('go'), onPressed: () { if (!Get.isRegistered<ApplicationsController>()) Get.put(ApplicationsController()); PostCandidatesSheet.show(context: c, postId: 'p1'); }, child: const Text('go'))))),
                after: () async { await t.tap(find.byKey(const Key('go'))); await bSettle(t, frames: 8); });
          }
        });
      }
    }
  }
}
