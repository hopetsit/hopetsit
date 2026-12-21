// 672 (PAM, 21/12/2026) — demandes de Daniel après son essai réel (app 671) :
//   1. « Code disponible demain » : un bloc soigné AU-DESSUS (fiche, Réservations, accueil, paiement confirmé) ;
//   2. carte « Avis reçu » sur l'accueil, partie une fois vue (lue côté serveur) ;
//   3. « Envoyer mon code à Paul » (propriétaire) + carte du chat « Valider la remise / le retour » en un appui ;
//   4. « Demandes à 20 km autour de toi · Changer » quand le serveur renvoie `feedRadiusKm`.
// Captures (RAFFINE661_SHOT=<dossier>) : 375 px, clair et sombre.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/localization/v565/pam672_i18n.dart';
import 'package:hopetsit/models/app_notification_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/booking/handover/send_code672.dart';
import 'package:hopetsit/widgets/code_soon672.dart';
import 'package:hopetsit/widgets/feed_radius672.dart';
import 'package:hopetsit/widgets/review_received672.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

const Key _kShot = Key('pam672_shot');

Future<void> _pump(WidgetTester t, Widget child, {Brightness b = Brightness.light, double width = 375}) async {
  lotdPhone(t, width: width, height: 760);
  await t.pumpWidget(RepaintBoundary(
    key: _kShot,
    child: lotdApp(
      Scaffold(
        backgroundColor: b == Brightness.dark ? const Color(0xFF210702) : const Color(0xFFFDF6EE),
        body: SafeArea(child: SingleChildScrollView(padding: const EdgeInsets.all(16), child: child)),
      ),
      brightness: b,
    ),
  ));
  await lotdSettle(t, frames: 4);
}

Future<void> _shot(WidgetTester t, String name) => raffine661Shot(t, find.byKey(_kShot), name);

Map<String, dynamic> _booking({String st = 'awaiting_start', bool picked = false}) => jsonDecode(jsonEncode(<String, dynamic>{
      'id': '64b0000000000000000000b1',
      'status': 'paid',
      'paymentStatus': 'paid',
      'confirmationStatus': st,
      'date': DateTime.now().add(const Duration(days: 1)).toUtc().toIso8601String(),
      'serviceType': 'dog_walking',
      'handoverCode': '5228',
      'handover': <String, dynamic>{if (picked) 'pickupProviderAt': DateTime.now().toUtc().toIso8601String()},
      'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog'}],
      'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Durand'},
      'walker': <String, dynamic>{'id': 'w-1', 'name': 'Paul Martin'},
      'pricing': <String, dynamic>{'basePrice': 5, 'totalPrice': 6, 'currency': 'EUR'},
      'totalAmount': 6,
      'createdAt': '2026-12-01T10:00:00Z',
      'meeting661': <String, dynamic>{'ownerFirstName': 'Camille', 'providerFirstName': 'Paul'},
    })) as Map<String, dynamic>;

ChatMessage _codeMsg({required bool mine, String step = 'pickup', String status = 'active'}) => ChatMessage(
      id: 'm1',
      senderId: 'o-1',
      senderName: 'Camille',
      senderImage: '',
      message: '',
      timestamp: DateTime.now(),
      isFromCurrentUser: mine,
      senderRole: 'owner',
      type: 'handover_code',
      metadata: <String, dynamic>{
        'kind': 'handover_code_672', 'bookingId': '64b0000000000000000000b1', 'step': step, 'code': '5228',
        'status': status, 'providerName': 'Paul', 'petName': 'Rex', 'providerRole': 'walker',
      },
    );

AppNotificationModel _n(String id, {String role = 'sitter', bool read = false, int daysAgo = 0, int rating = 5}) =>
    AppNotificationModel.fromJson(<String, dynamic>{
      'id': id,
      'recipientRole': role,
      'recipientId': 'u-test',
      'actorRole': 'owner',
      'actorId': 'o-1',
      'type': 'NEW_REVIEW',
      'title': 'Tu as reçu un nouvel avis',
      'body': 'Note : $rating/5',
      'data': <String, dynamic>{'reviewId': 'r-$id', 'rating': rating, 'comment': 'Paul a été parfait avec Rex, très attentionné et ponctuel, je recommande à cent pour cent.'},
      'readAt': read ? DateTime.now().toUtc().toIso8601String() : null,
      'createdAt': DateTime.now().toUtc().subtract(Duration(days: daysAgo, minutes: 5)).toIso8601String(),
    });

void main() {
  setUpAll(() async {
    for (final l in <String>['fr', 'fr_FR', 'en', 'en_US']) {
      await initializeDateFormatting(l);
    }
    await raffine661LoadFonts();
  });

  // ───────────────────────── 9 langues ─────────────────────────
  test('textes 672 : les 9 langues ont exactement les mêmes clés, aucun vide', () {
    final Set<String> fr = pam672I18n['fr']!.keys.toSet();
    for (final String l in <String>['fr', 'en', 'es', 'it', 'de', 'pt', 'pl', 'ko', 'ja']) {
      expect(pam672I18n[l]!.keys.toSet(), fr, reason: l);
      expect(pam672I18n[l]!.values.where((String v) => v.trim().isEmpty), isEmpty, reason: l);
      for (final String k in <String>['send672_button', 'send672_confirm_title', 'send672_sent', 'rev672_from']) {
        expect(pam672I18n[l]![k], contains('{name}'), reason: '$l $k');
      }
      expect(pam672I18n[l]!['feed672_line'], contains('{km}'), reason: l);
      expect(pam672I18n[l]!['send672_preview'], isNot(contains(RegExp(r'\d{4}'))));
    }
  });

  // ───────────────────────── 1. bloc « Code de remise » ─────────────────────────
  group('1. bloc « Code disponible … »', () {
    setUp(() => lotdSetUp(role: 'owner'));
    for (final Brightness b in Brightness.values) {
      testWidgets('3 rôles, ${b.name} : phrase dans UN seul Text, titre « CODE DE REMISE »', (t) async {
        await _pump(
            t,
            Column(children: <Widget>[
              for (final String r in <String>['owner', 'sitter', 'walker'])
                CodeSoon672(
                  key: ValueKey<String>('c_$r'),
                  text: 'Code disponible demain dès 9\u00A0h',
                  accent: AppColors.roleAccent(r),
                  compact: r != 'owner',
                  margin: const EdgeInsets.only(bottom: 12),
                ),
              const CodeSoon672(text: '', accent: AppColors.ownerAccent), // rien
            ]),
            b: b);
        expect(find.text('Code disponible demain dès 9\u00A0h'), findsNWidgets(3));
        expect(find.text('CODE DE REMISE'), findsNWidgets(3));
        expect(t.takeException(), isNull);
        await _shot(t, 'code_soon_${b.name}');
      });
    }
  });

  // ───────────────────────── 2. « Avis reçu » ─────────────────────────
  group('2. « Avis reçu » sur l\'accueil', () {
    test('choix : la plus récente NON LUE du profil, < 30 jours, pas fermée', () {
      final list = <AppNotificationModel>[
        _n('a', daysAgo: 2),
        _n('b'),
        _n('c', read: true),
        _n('d', role: 'owner'),
        _n('e', daysAgo: 40),
      ];
      expect(pickReview672(list, role: 'sitter')!.notificationId, 'b');
      expect(pickReview672(list, role: 'sitter', dismissed: <String>{'b'})!.notificationId, 'a');
      expect(pickReview672(list, role: 'owner')!.notificationId, 'd');
      expect(pickReview672(list, role: 'walker'), isNull);
      expect(pickReview672(<AppNotificationModel>[_n('x', read: true)], role: 'sitter'), isNull);
      expect(pickReview672(list, role: 'sitter')!.rating, 5);
    });

    test('prénom de l\'auteur et extrait', () {
      final reviews = <dynamic>[
        <String, dynamic>{'id': 'r-b', 'reviewer': <String, dynamic>{'name': 'Camille Durand'}},
      ];
      expect(reviewAuthorFirstName672(reviews, 'r-b'), 'Camille');
      expect(reviewAuthorFirstName672(reviews, 'r-zz'), '');
      expect(reviewExcerpt672('court'), 'court');
      final String long = reviewExcerpt672('mot ' * 60);
      expect(long.endsWith('…'), isTrue);
      expect(long.length, lessThanOrEqualTo(92));
    });

    testWidgets('carte : prénom, étoiles, extrait ; la croix la passe en LUE (serveur) et elle part', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'sitter'));
      final List<Map<String, dynamic>> db = <Map<String, dynamic>>[jsonDecode(jsonEncode(_rawNotif('n1'))) as Map<String, dynamic>];
      final List<String> readBatch = <String>[];
      lotdResponder = (req) {
        final p = req.url.path;
        if (p.endsWith('/notifications/my')) return <String, dynamic>{'notifications': db, 'nextCursor': null};
        if (p.endsWith('/unread-count')) return <String, dynamic>{'unreadCount': db.where((n) => n['readAt'] == null).length};
        if (p.endsWith('/read-batch')) {
          readBatch.addAll(((jsonDecode(req.body) as Map)['ids'] as List).map((e) => '$e'));
          for (final n in db) {
            n['readAt'] = DateTime.now().toUtc().toIso8601String();
          }
          return <String, dynamic>{'ok': true};
        }
        return <String, dynamic>{};
      };
      ReviewReceived672.reviewsForTest = (id, role) async => <dynamic>[
            <String, dynamic>{'id': 'r-n1', 'rating': 5, 'reviewer': <String, dynamic>{'name': 'Camille Durand'}},
          ];
      addTearDown(() => ReviewReceived672.reviewsForTest = null);
      await t.runAsync(() async {
        Get.put(NotificationsController(), permanent: true);
        await Get.find<NotificationsController>().loadInitial();
      });
      for (final Brightness b in Brightness.values) {
        await _pump(t, const ReviewReceived672(role: 'sitter'), b: b);
        await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
        await lotdSettle(t);
        expect(find.byKey(const ValueKey<String>('rev672_card')), findsOneWidget);
        expect(find.text('Camille t’a laissé un avis'), findsOneWidget);
        expect(find.text('Avis reçu'), findsOneWidget);
        expect(find.byIcon(Icons.star_rounded), findsWidgets);
        expect(find.textContaining('Paul a été parfait'), findsOneWidget);
        await _shot(t, 'avis_recu_${b.name}');
      }
      await t.tap(find.byKey(const ValueKey<String>('rev672_close')));
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 80)));
      await lotdSettle(t);
      expect(find.byKey(const ValueKey<String>('rev672_card')), findsNothing);
      expect(readBatch, contains('n1'), reason: 'la notification doit être LUE côté serveur');
    });

    testWidgets('« Voir l\'avis » : lue, puis « Mes avis » avec les avis du serveur', (t) async {
      await t.runAsync(() => lotdSetUp(role: 'walker'));
      final db = <Map<String, dynamic>>[jsonDecode(jsonEncode(_rawNotif('n2', role: 'walker'))) as Map<String, dynamic>];
      lotdResponder = (req) => req.url.path.endsWith('/notifications/my')
          ? <String, dynamic>{'notifications': db, 'nextCursor': null}
          : <String, dynamic>{'ok': true, 'unreadCount': 0};
      List<dynamic>? opened;
      ReviewReceived672.reviewsForTest = (id, role) async => <dynamic>[<String, dynamic>{'id': 'r-n2', 'rating': 4}];
      ReviewReceived672.openForTest = (l) => opened = l;
      addTearDown(() {
        ReviewReceived672.reviewsForTest = null;
        ReviewReceived672.openForTest = null;
      });
      await t.runAsync(() async {
        Get.put(NotificationsController(), permanent: true);
        await Get.find<NotificationsController>().loadInitial();
      });
      await _pump(t, const ReviewReceived672(role: 'walker'));
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
      await lotdSettle(t);
      expect(find.text('Tu as reçu un nouvel avis'), findsOneWidget); // avis sans prénom retrouvé
      await t.tap(find.byKey(const ValueKey<String>('rev672_see')));
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
      await lotdSettle(t);
      expect(opened, isNotNull);
      expect(find.byKey(const ValueKey<String>('rev672_card')), findsNothing);
    });
  });

  // ───────────────────────── 3. « Envoyer mon code » ─────────────────────────
  group('3. « Envoyer mon code à Paul » et carte du chat', () {
    setUp(() => lotdSetUp(role: 'owner'));
    tearDown(() {
      sendCodeForTest672 = null;
      confirmForTest672 = null;
      validateForTest672 = null;
    });

    test('bouton seulement quand le code sert (payée, pas encore rendue)', () {
      expect(canSendCode672(BookingModel.fromJson(_booking())), isTrue);
      expect(canSendCode672(BookingModel.fromJson(_booking(st: 'in_progress', picked: true))), isTrue);
      expect(canSendCode672(BookingModel.fromJson(_booking(st: 'awaiting_confirmation', picked: true))), isFalse);
      expect(canSendCode672(BookingModel.fromJson(_booking()..['paymentStatus'] = 'pending'..['status'] = 'accepted')), isFalse);
      expect(canSendCode672(BookingModel.fromJson(_booking()..['handoverCode'] = null)), isFalse);
    });

    testWidgets('propriétaire : un appui, confirmation, envoi au serveur', (t) async {
      final List<String> sent = <String>[];
      confirmForTest672 = () async => true;
      sendCodeForTest672 = (id) async {
        sent.add(id);
        return <String, dynamic>{'ok': true, 'step': 'pickup'};
      };
      AppColors.activeRoleOverride = 'owner';
      await _pump(t, SendCodeButton672(booking: BookingModel.fromJson(_booking())));
      expect(find.text('Envoyer mon code à Paul'), findsOneWidget);
      await _shot(t, 'envoyer_code_bouton_light');
      await t.tap(find.byKey(const ValueKey<String>('send672_button')));
      await lotdSettle(t);
      expect(sent, <String>['64b0000000000000000000b1']);
    });

    for (final Brightness b in Brightness.values) {
      testWidgets('carte du chat, ${b.name} : promeneur « Valider la remise » saisit le code en un appui', (t) async {
        final List<String> calls = <String>[];
        validateForTest672 = (id, step, code) async => calls.add('$id|$step|$code');
        AppColors.activeRoleOverride = 'walker';
        await _pump(
            t,
            Column(children: <Widget>[
              HandoverCodeCard672(message: _codeMsg(mine: false), accent: AppColors.walkerAccent),
              HandoverCodeCard672(message: _codeMsg(mine: false, step: 'return'), accent: AppColors.sitterAccent),
            ]),
            b: b);
        expect(find.text('Valider la remise'), findsOneWidget);
        expect(find.text('Valider le retour'), findsOneWidget);
        expect(find.text('Pour la remise de Rex'), findsOneWidget);
        expect(find.text('Pour le retour de Rex'), findsOneWidget);
        await _shot(t, 'chat_code_prestataire_${b.name}');
        await t.tap(find.text('Valider la remise'));
        await t.pump();
        expect(calls, <String>['64b0000000000000000000b1|pickup|5228']);
      });

      testWidgets('carte du chat, ${b.name} : propriétaire « Envoyé à Paul », puis états validé / remplacé', (t) async {
        AppColors.activeRoleOverride = 'owner';
        await _pump(
            t,
            Column(children: <Widget>[
              HandoverCodeCard672(message: _codeMsg(mine: true), accent: AppColors.ownerAccent),
              HandoverCodeCard672(message: _codeMsg(mine: false, status: 'used'), accent: AppColors.walkerAccent),
              HandoverCodeCard672(message: _codeMsg(mine: true, step: 'return', status: 'replaced'), accent: AppColors.ownerAccent),
            ]),
            b: b);
        expect(find.text('Envoyé à Paul'), findsOneWidget);
        expect(find.text('Remise validée'), findsOneWidget);
        expect(find.text('Un code plus récent a été envoyé'), findsOneWidget);
        expect(find.byKey(const ValueKey<String>('send672_validate')), findsNothing);
        await _shot(t, 'chat_code_proprietaire_${b.name}');
      });
    }
  });

  // ───────────────────────── 4. « Demandes à 20 km » ─────────────────────────
  group('4. « Demandes à 20 km autour de toi »', () {
    setUp(() => lotdSetUp(role: 'sitter'));
    tearDown(() => feedRadiusKm672.value = 0);

    test('lu dans la réponse du serveur ; absent = 0', () {
      rememberFeedRadius672(20);
      expect(feedRadiusKm672.value, 20);
      rememberFeedRadius672(null);
      expect(feedRadiusKm672.value, 0);
      rememberFeedRadius672('35');
      expect(feedRadiusKm672.value, 35);
    });

    for (final Brightness b in Brightness.values) {
      testWidgets('ligne visible seulement avec une distance ; « Changer » ouvre le réglage (${b.name})', (t) async {
        int taps = 0;
        feedRadiusKm672.value = 0;
        await _pump(t, FeedRadiusLine672(accent: AppColors.sitterAccent, onChange: () => taps++), b: b);
        expect(find.byKey(const ValueKey<String>('feed672_line')), findsNothing);
        feedRadiusKm672.value = 20;
        await lotdSettle(t, frames: 2);
        expect(find.text('Demandes à 20 km autour de toi'), findsOneWidget);
        expect(find.text('Changer'), findsOneWidget);
        await _shot(t, 'demandes_20km_${b.name}');
        await t.tap(find.byKey(const ValueKey<String>('feed672_line')));
        expect(taps, 1);
      });
    }
  });
}

Map<String, dynamic> _rawNotif(String id, {String role = 'sitter'}) => <String, dynamic>{
      'id': id,
      'recipientRole': role,
      'recipientId': 'u-test',
      'actorRole': 'owner',
      'actorId': 'o-1',
      'type': 'NEW_REVIEW',
      'title': 'Tu as reçu un nouvel avis',
      'body': 'Note : 5/5',
      'data': <String, dynamic>{
        'reviewId': 'r-$id',
        'rating': 5,
        'comment': 'Paul a été parfait avec Rex, très attentionné et ponctuel, je recommande à cent pour cent.',
      },
      'readAt': null,
      'createdAt': DateTime.now().toUtc().subtract(const Duration(hours: 1)).toIso8601String(),
    };
