// 667 (accord de Daniel, 14/12/2026) — accueil PROPRIÉTAIRE : une demande d'ami ou une invitation Famille s'affiche de
// nouveau (depuis la 661, la bande était cachée : elles ne se voyaient que dans la cloche). Rien d'autre ne revient.
//   AMI667=<dossier> flutter test test/ami_accueil667_test.dart   → captures
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/models/friendship_model.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'home640_harness.dart';
import 'home662_shot_test.dart' as h;
import 'lotd_harness.dart';

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await home640LoadIconFont();
  });
  setUp(h.setUpOwnerHome662);
  tearDown(h.tearDownOwnerHome662);

  Future<GlobalKey> open(WidgetTester t, h.Scene662 s, {bool friend = false, bool family = false}) async {
    h.serveScene662(s);
    final k = await h.openOwnerHome662(t, s);
    final fc = Get.find<FriendController>();
    if (friend) {
      fc.incomingRequests.assignAll(<Friendship>[
        Friendship.fromJson(const <String, dynamic>{
          'id': 'f1', 'status': 'pending', 'initiatedByMe': false,
          'other': <String, dynamic>{'id': 'w9', 'role': 'walker', 'name': 'Nora Lambert', 'avatar': '', 'city': 'Paris'},
        }),
      ]);
    }
    if (family) {
      fc.incomingFamilyInvitations.assignAll(<Map<String, dynamic>>[
        <String, dynamic>{'invitationId': 'i1', 'familyOwnerName': 'Nora Lambert', 'familyOwnerRole': 'owner'},
      ]);
    }
    await lotdSettle(t, frames: 6);
    return k;
  }

  h.Scene662 scene(String n) => h.scenes662().firstWhere((s) => s.name.contains(n));

  Future<void> shot(WidgetTester t, GlobalKey k, String name) async {
    final dir = Platform.environment['AMI667'] ?? '';
    if (dir.isEmpty) return;
    await t.runAsync(() async {
      final b = t.renderObject<RenderRepaintBoundary>(find.byKey(k));
      final img = await b.toImage(pixelRatio: 2);
      final d = await img.toByteData(format: ui.ImageByteFormat.png);
      Directory(dir).createSync(recursive: true);
      File('$dir/$name.png').writeAsBytesSync(d!.buffer.asUint8List());
    });
  }

  testWidgets('demande d\'ami : visible, sous la carte principale, « Voir le profil » ouvre accepter / refuser', (t) async {
    final k = await open(t, scene('04_owner_a_payer'), friend: true);
    final title = find.text('friend_request_banner_title'.tr);
    expect(title, findsOneWidget);
    final pay = find.textContaining('Payer');
    expect(pay, findsWidgets);
    expect(t.getTopLeft(title).dy, greaterThan(t.getBottomLeft(pay.first).dy)); // payer reste la 1re chose à faire
    await shot(t, k, 'ami_et_paiement');
    expect(t.takeException(), isNull);
    await t.tap(title);
    await lotdSettle(t, frames: 4);
    expect(find.text('Accepter'), findsOneWidget);
    expect(find.text('Refuser'), findsOneWidget);
    await shot(t, k, 'feuille_ami');
  });

  testWidgets('invitation Famille : visible', (t) async {
    final k = await open(t, scene('01_owner_rien'), family: true);
    expect(find.text('family_invitation_received_title'.tr), findsOneWidget);
    expect(t.takeException(), isNull);
    await shot(t, k, 'famille');
  });

  for (final n in const <String>['01_owner_rien', '03_owner_candidat', '04_owner_a_payer', '05_owner_reservation_a_venir']) {
    testWidgets('sans ami ni famille ($n) : la bande ne prend aucune place et ne répète pas la carte', (t) async {
      await open(t, scene(n));
      expect(t.getSize(find.byType(HomeQuickActionBar)).height, 0);
      expect(t.takeException(), isNull);
    });
  }
}
