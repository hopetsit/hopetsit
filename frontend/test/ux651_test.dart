// 651 (PAM, 01/12/2026 — ordre de Daniel « build 651 », relayé par BOB) — les
// 6 défauts trouvés par ZOE le 30/11 :
//
//   1 · le gardien / promeneur répond DANS L'APP à une proposition de prix du
//       propriétaire (avant : seulement par le lien de l'e-mail) ;
//   2 · écran « Mes candidatures » (comme le site), ouvert depuis l'accueil ;
//   3 · cloche du propriétaire : « X a répondu » dit de quelle demande ;
//   4 · bandeau du propriétaire : « Tu as choisi X ! » quand c'est lui qui a
//       choisi (plus « X a accepté ! ») ;
//   5 · pas de « Traduire » sous un message déjà dans la langue de l'app ;
//   6 · « Pas de demande en attente » seulement si le fil est vide.
//
// Les écrans tournent sur le harnais `lotd` : vrai ApiClient, faux HTTP
// (aucun réseau), vraies traductions.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/localization/v565/mots677_i18n.dart';
import 'package:hopetsit/localization/v565/roles677_i18n.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/suivi661_i18n.dart';
import 'package:hopetsit/localization/v565/ux651_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/models/app_notification_model.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/shared/widgets/home640_kit.dart';
import 'package:hopetsit/views/shared/widgets/home_hero3110.dart';
import 'package:hopetsit/widgets/notification_card.dart';

import 'lotd_harness.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

final DateTime _now = DateTime.utc(2026, 12, 1, 10);

Map<String, dynamic> _rawApp({
  String id = 'a1aaaaaaaaaaaaaaaaaaaaaa',
  String status = 'pending',
  String service = 'dog_walking',
  Map<String, dynamic>? offer,
}) =>
    <String, dynamic>{
      'id': id,
      'status': status,
      'serviceType': service,
      'petName': 'Rex',
      'startDate': '2026-12-15T09:00:00.000Z',
      'serviceDay': '2026-12-15',
      'owner': {'id': 'o1', 'name': 'Camille Durand'},
      'pricing': {
        'totalPrice': 36.0,
        'netPayout': 30.0,
        'commissionRate': 0.2,
        'currency': 'EUR',
      },
      if (offer != null)
        'priceOffer2211': {
          'offers': [offer]
        },
    };

Map<String, dynamic> _offer({
  String status = 'pending',
  double amount = 48,
  DateTime? expiresAt,
}) =>
    <String, dynamic>{
      'amount': amount,
      'currency': 'EUR',
      'status': status,
      'expiresAt':
          (expiresAt ?? DateTime.now().toUtc().add(const Duration(hours: 40)))
              .toIso8601String(),
    };

ApplicationModel _ownerApp({
  String id = 'b1bbbbbbbbbbbbbbbbbbbbbb',
  String? postId = 'p1pppppppppppppppppppppp',
  String? bookingId,
}) =>
    ApplicationModel.fromJson(<String, dynamic>{
      'id': id,
      'postBody': '',
      'petName': 'Rex',
      'description': '',
      'startDate': '2026-12-15T09:00:00.000Z',
      'serviceDay': '2026-12-15',
      'timeSlot': '',
      'status': 'pending',
      'createdAt': '2026-11-30T10:00:00.000Z',
      'updatedAt': '2026-11-30T10:00:00.000Z',
      'owner': {'id': 'o1', 'name': 'Camille'},
      'sitter': {'id': 's1', 'name': 'Test Sitter'},
      'postId': postId,
      'serviceType': 'pet_sitting',
      if (bookingId != null) 'bookingId': bookingId,
    });

void _fr() {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = const Locale('fr', 'FR');
}

Future<void> _finish(WidgetTester tester) async {
  await tester.pump(const Duration(seconds: 5));
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  // ───────────────────────────── i18n ─────────────────────────────
  group('paquet ux651', () {
    test('9 langues, mêmes clés, aucune valeur vide, branché', () {
      expect(ux651I18n.keys.toSet(), _langs.toSet());
      final ref = ux651I18n['fr']!.keys.toSet();
      for (final l in _langs) {
        expect(ux651I18n[l]!.keys.toSet(), ref, reason: l);
        for (final e in ux651I18n[l]!.entries) {
          expect(e.value.trim(), isNotEmpty, reason: '$l ${e.key}');
        }
      }
      expect(v565Packs.contains(ux651I18n), isTrue);
      final all = AppTranslations().keys;
      for (final l in _langs) {
        final loc = all.entries
            .firstWhere((e) => e.key.split('_').first == l)
            .value;
        for (final k in ref) {
          // 677 — « postule » recouvre « propose tes services », exprès.
          expect(loc[k], mots677I18n[l]![k] ?? roles677I18n[l]![k] ?? ux651I18n[l]![k], reason: '$l $k');
        }
      }
    });

    test('marqueurs {x} présents dans les 9 langues', () {
      const marks = <String, List<String>>{
        'ux651_offer_title': ['{name}', '{amount}'],
        'ux651_offer_body': ['{net}', '{current}'],
        'ux651_offer_until': ['{date}'],
        'ux651_offer_done_accepted': ['{amount}'],
        'ux651_notif_about': ['{what}'],
        'ux651_owner_chose_title': ['{name}'],
        'ux651_owner_chose_title_extra': ['{name}', '{count}'],
        'ux651_hero_found_n': ['{n}'],
      };
      for (final l in _langs) {
        marks.forEach((k, ms) {
          for (final m in ms) {
            expect(ux651I18n[l]![k], contains(m), reason: '$l $k $m');
          }
        });
      }
    });
  });

  // ─────────────────────── 1 + 2 · modèle ───────────────────────
  group('1/2 · candidature et proposition (modèle)', () {
    setUp(_fr);

    test('proposition en attente lue, net calculé comme le serveur', () {
      final a = MyApplication651.fromJson(
          _rawApp(offer: _offer(amount: 48, expiresAt: _now.add(const Duration(hours: 4)))),
          now: _now);
      expect(a.hasPendingOffer, isTrue);
      expect(a.offer!.amount, 48);
      expect(a.offer!.netFor(0.2), 40);
      expect(a.ownerFirstName, 'Camille');
      expect(a.petName, 'Rex');
      expect(a.dates, isNotEmpty);
    });

    test('proposition échue, déjà répondue, ou candidature non en attente : rien', () {
      final expired = MyApplication651.fromJson(
          _rawApp(offer: _offer(expiresAt: _now.subtract(const Duration(minutes: 1)))),
          now: _now);
      expect(expired.hasPendingOffer, isFalse);
      final answered = MyApplication651.fromJson(
          _rawApp(offer: _offer(status: 'accepted')),
          now: _now);
      expect(answered.hasPendingOffer, isFalse);
      // 663 (consolidation) — choisi(e) mais PAS encore payé(e) : une proposition reçue après le choix est à traiter
      // (en tête de liste) ; une fois payé, plus rien.
      final chosen = MyApplication651.fromJson(
          _rawApp(status: 'accepted', offer: _offer(expiresAt: _now.add(const Duration(hours: 4)))),
          now: _now);
      expect(chosen.hasPendingOffer, isTrue);
      final paid = MyApplication651.fromJson(
          <String, dynamic>{
            ..._rawApp(status: 'accepted', offer: _offer(expiresAt: _now.add(const Duration(hours: 4)))),
            'bookingId': <String, dynamic>{'_id': 'b1bbbbbbbbbbbbbbbbbbbbbb', 'status': 'paid', 'paymentStatus': 'paid'},
          },
          now: _now);
      expect(paid.hasPendingOffer, isFalse);
      expect(sortMyApplications651(<MyApplication651>[
        MyApplication651.fromJson(_rawApp(id: 'p'), now: _now),
        chosen,
      ]).first.id, chosen.id);
    });

    test('tri : proposition à traiter, en attente, choisi(e), pas retenue', () {
      final list = sortMyApplications651(<MyApplication651>[
        MyApplication651.fromJson(_rawApp(id: 'r', status: 'rejected'), now: _now),
        MyApplication651.fromJson(_rawApp(id: 'c', status: 'accepted'), now: _now),
        MyApplication651.fromJson(_rawApp(id: 'p'), now: _now),
        MyApplication651.fromJson(
            _rawApp(id: 'o', offer: _offer(expiresAt: _now.add(const Duration(hours: 4)))),
            now: _now),
      ]);
      expect(list.map((a) => a.id).toList(), <String>['o', 'p', 'c', 'r']);
    });

    test('erreurs du serveur → message clair', () {
      expect(
          answerErrorKey651(ApiException('x',
              statusCode: 410, details: {'code': 'OFFER_EXPIRED'})),
          'ux651_offer_expired');
      expect(
          answerErrorKey651(ApiException('x',
              statusCode: 409, details: {'code': 'OFFER_ANSWERED'})),
          'ux651_offer_gone');
      expect(answerErrorKey651(ApiException('x', statusCode: 404, details: {'code': 'NO_OFFER'})),
          'ux651_offer_gone');
      expect(answerErrorKey651(Exception('réseau')), 'ux651_offer_error');
    });

    test('notification price_offer_2211 → « Mes candidatures »', () {
      expect(
          DeepLinkService.routeForNotification(
              'price_offer_2211', {'applicationId': 'a1aaaaaaaaaaaaaaaaaaaaaa'},
              role: 'walker'),
          '/my-applications?id=a1aaaaaaaaaaaaaaaaaaaaaa&role=walker');
      expect(
          DeepLinkService.routeForNotification('price_offer_2211', const {},
              role: 'sitter'),
          '/my-applications?role=sitter');
      expect(
          DeepLinkService.routeForNotification('price_offer_2211', const {}),
          '/my-applications');
    });
  });

  // ─────────────────────── 1 + 2 · écran ───────────────────────
  group('1/2 · écran « Mes candidatures » (vrai ApiClient, faux HTTP)', () {
    setUp(() async => lotdSetUp(role: 'walker'));

    testWidgets('liste comme le site + Accepter appelle la bonne route',
        (tester) async {
      var answered = false;
      lotdResponder = (req) {
        if (req.method == 'GET' && req.url.path.endsWith('/applications/my')) {
          return <String, dynamic>{
            'applications': [
              _rawApp(id: 'c1cccccccccccccccccccccc', status: 'accepted', service: 'pet_sitting'),
              if (!answered) _rawApp(offer: _offer()),
              if (answered) _rawApp(),
              _rawApp(id: 'r1rrrrrrrrrrrrrrrrrrrrrr', status: 'rejected'),
            ]
          };
        }
        if (req.method == 'POST' && req.url.path.endsWith('/price-offer/answer')) {
          answered = true;
          return <String, dynamic>{'ok': true, 'answer': 'accept'};
        }
        return <String, dynamic>{};
      };
      // Vibration du bouton (canal plateforme absent en test) : réponse vide.
      tester.binding.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
      addTearDown(() => tester.binding.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, null));
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const MyApplications651Screen(role: 'walker')));
      await lotdSettle(tester);
      expect(tester.takeException(), isNull);

      expect(find.text('Mes candidatures'), findsOneWidget);
      // Statuts : 661 — la pastille suit l'ÉTAPE (proposition à traiter =
      // « À faire », choisi(e) = « Retenue », refusée = « Pas retenue ») ;
      // le statut détaillé + prix + prochaine étape sont dans la carte.
      expect(find.text(v565For('fr')['home661_todo_chip']!), findsOneWidget);
      // 661 (11/12) — même mot que Réservations : « Candidature acceptée ».
      expect(find.text(v565For('fr')['st0912_accepted']!), findsOneWidget);
      expect(find.text(suivi661I18n['fr']!['suivi661_pill_rejected']!), findsOneWidget);
      expect(find.text(suivi661I18n['fr']!['suivi661_st_wait_pay']!), findsOneWidget);
      expect(find.textContaining('Camille ·'), findsNWidgets(3));
      // La proposition est en tête, avec ses deux boutons.
      const id = 'a1aaaaaaaaaaaaaaaaaaaaaa';
      expect(find.byKey(const ValueKey('ux651_offer_$id')), findsOneWidget);
      final firstCard = tester.getTopLeft(find.byKey(const ValueKey('ux651_app_$id'))).dy;
      final chosenCard = tester
          .getTopLeft(find.byKey(const ValueKey('ux651_app_c1cccccccccccccccccccccc')))
          .dy;
      expect(firstCard, lessThan(chosenCard));

      await tester.tap(find.byKey(const ValueKey('ux651_accept_$id')));
      await lotdSettle(tester);
      final post = lotdRequests.where((r) => r.method == 'POST').toList();
      expect(post, hasLength(1));
      expect(post.single.path, endsWith('/applications/$id/price-offer/answer'));
      expect(post.single.body, <String, dynamic>{'answer': 'accept'});
      // Rechargée : plus de proposition à traiter.
      expect(find.byKey(const ValueKey('ux651_offer_$id')), findsNothing);
      expect(tester.takeException(), isNull);
      await _finish(tester);
    });

    testWidgets('Garder mon prix envoie decline ; proposition échue → message, pas de plantage',
        (tester) async {
      lotdResponder = (req) {
        if (req.method == 'GET' && req.url.path.endsWith('/applications/my')) {
          return <String, dynamic>{
            'applications': [_rawApp(offer: _offer())]
          };
        }
        if (req.method == 'POST') {
          return <String, dynamic>{'__status': 410, 'code': 'OFFER_EXPIRED', 'error': 'x'};
        }
        return <String, dynamic>{};
      };
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const MyApplications651Screen(role: 'walker')));
      await lotdSettle(tester);
      await tester.tap(find.byKey(const ValueKey('ux651_decline_a1aaaaaaaaaaaaaaaaaaaaaa')));
      await lotdSettle(tester, frames: 6);
      final post = lotdRequests.where((r) => r.method == 'POST').single;
      expect(post.body, <String, dynamic>{'answer': 'decline'});
      expect(find.text(ux651I18n['fr']!['ux651_offer_expired']!), findsOneWidget);
      expect(tester.takeException(), isNull);
      await _finish(tester);
    });

    testWidgets('BOB 06/12 — autre profil retenu : ligne « ta candidature reste ouverte », actions gardées', (tester) async {
      lotdResponder = (req) => <String, dynamic>{'applications': <dynamic>[
            <String, dynamic>{'_id': 'o1', 'status': 'pending', 'otherChosen655': true, 'serviceType': 'house_sitting',
              'postId': 'p1', 'owner': <String, dynamic>{'_id': 'w1', 'name': 'Camille D.'}, 'petName': 'Rex'},
            <String, dynamic>{'_id': 'o2', 'status': 'pending', 'serviceType': 'house_sitting', 'postId': 'p2',
              'owner': <String, dynamic>{'_id': 'w1', 'name': 'Camille D.'}, 'petName': 'Mia'},
          ]};
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const MyApplications651Screen(role: 'sitter')));
      await lotdSettle(tester);
      expect(tester.takeException(), isNull);
      // 661 — c'est l'étape « autre profil retenu » du suivi : statut +
      // prochaine étape (« ta candidature reste ouverte »), pour o1 seulement.
      expect(find.text('Camille a retenu un autre profil pour l\'instant'), findsOneWidget);
      expect(find.text('Ta candidature reste ouverte si Camille change d\'avis.'), findsOneWidget);
      expect(find.text('Candidature envoyée à Camille'), findsOneWidget); // o2
      expect(find.byKey(const ValueKey('ux655_app_post_o1')), findsOneWidget);
      expect(find.byKey(const ValueKey('ux655_app_chat_o1')), findsOneWidget);
    });

    testWidgets('liste vide et erreur de chargement', (tester) async {
      lotdResponder = (req) => <String, dynamic>{'applications': []};
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const MyApplications651Screen(role: 'sitter')));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey('ux651_my_apps_empty')), findsOneWidget);

      lotdResponder = (req) => <String, dynamic>{'__status': 500, 'error': 'x'};
      await tester.pumpWidget(lotdApp(const MyApplications651Screen(
          key: ValueKey('err'), role: 'sitter')));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey('ux651_load_error')), findsOneWidget);
      expect(find.text(ux651I18n['fr']!['ux651_retry']!), findsOneWidget);
      await _finish(tester);
    });

    testWidgets('655 — 1er appel en échec puis réussi : la liste s\'affiche, pas l\'erreur',
        (tester) async {
      var n = 0;
      lotdResponder = (req) {
        n++;
        return n == 1
            ? <String, dynamic>{'__status': 500, 'error': 'x'}
            : <String, dynamic>{'applications': []};
      };
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const MyApplications651Screen(role: 'sitter')));
      await lotdSettle(tester);
      await tester.pump(const Duration(milliseconds: 800));
      await lotdSettle(tester);
      expect(n, 2);
      expect(find.byKey(const ValueKey('ux651_load_error')), findsNothing);
      expect(find.byKey(const ValueKey('ux651_my_apps_empty')), findsOneWidget);
      await _finish(tester);
    });

    testWidgets('9 langues × 320 px, sombre : aucune clé brute, aucun débordement',
        (tester) async {
      lotdResponder = (req) {
        if (req.method == 'GET' && req.url.path.endsWith('/applications/my')) {
          return <String, dynamic>{
            'applications': [
              _rawApp(offer: _offer()),
              _rawApp(id: 'c1cccccccccccccccccccccc', status: 'accepted'),
            ]
          };
        }
        return <String, dynamic>{};
      };
      for (final l in _langs) {
        for (final b in Brightness.values) {
          lotdPhone(tester, width: 320, height: 640);
          await tester.pumpWidget(lotdApp(
              MyApplications651Screen(key: ValueKey('$l$b'), role: 'walker'),
              locale: Locale(l),
              brightness: b));
          await lotdSettle(tester);
          expect(tester.takeException(), isNull, reason: '$l $b');
          expect(find.textContaining('ux651_'), findsNothing, reason: '$l $b');
        }
        // Carte d'accueil.
        await tester.pumpWidget(lotdApp(
            Scaffold(body: MyApplicationsEntry651(key: ValueKey('e$l'), role: 'walker')),
            locale: Locale(l)));
        await lotdSettle(tester);
        expect(tester.takeException(), isNull, reason: 'entrée $l');
        expect(find.text(ux651I18n[l]!['ux651_entry_offer']!), findsOneWidget,
            reason: 'entrée $l');
      }
      await _finish(tester);
    });

    testWidgets('carte d\'accueil : nombre + ouvre l\'écran', (tester) async {
      lotdResponder = (req) => <String, dynamic>{
            'applications': [_rawApp(), _rawApp(id: 'x2')]
          };
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(
          const Scaffold(body: MyApplicationsEntry651(role: 'sitter'))));
      await lotdSettle(tester);
      expect(find.text('Mes candidatures (2)'), findsOneWidget);
      expect(find.text(ux651I18n['fr']!['ux651_entry_sub']!), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('ux651_entry')));
      await lotdSettle(tester);
      expect(find.byType(MyApplications651Screen), findsOneWidget);
      await _finish(tester);
    });
  });

  // ─────────────────────── 3 · cloche ───────────────────────
  group('3 · cloche du propriétaire', () {
    setUp(_fr);

    test('ligne « À propos de » par applicationId, sinon par postId', () {
      final apps = <ApplicationModel>[_ownerApp()];
      final byApp = requestLine651(
          {'applicationId': 'b1bbbbbbbbbbbbbbbbbbbbbb'}, apps);
      expect(byApp, contains('Rex'));
      expect(byApp, startsWith(ux651I18n['fr']!['ux651_notif_about']!.split('{what}').first));
      final byPost = requestLine651(
          {'applicationId': 'zzzz', 'postId': 'p1pppppppppppppppppppppp'}, apps);
      expect(byPost, byApp);
      expect(requestLine651({'applicationId': 'zzzz'}, apps), '');
      expect(requestLine651(const {}, apps), '');
    });

    test('seulement pour les candidatures du propriétaire', () {
      expect(isOwnerApplicationNotif651('application_new', 'owner'), isTrue);
      expect(isOwnerApplicationNotif651('application_new', 'sitter'), isFalse);
      expect(isOwnerApplicationNotif651('new_message', 'owner'), isFalse);
    });

  });

  group('3 · cloche du propriétaire (écran)', () {
    setUp(() async => lotdSetUp(role: 'owner'));

    testWidgets('la carte de notification affiche la demande', (tester) async {
      lotdResponder = (req) => <String, dynamic>{'applications': []};
      final c = Get.put(ApplicationsController());
      lotdPhone(tester);
      final n = AppNotificationModel(
        id: 'n1',
        recipientRole: 'owner',
        recipientId: 'o1',
        actorRole: 'sitter',
        actorId: 's1',
        type: 'application_new',
        title: 'Test a répondu',
        body: '1 candidat(s)',
        data: const {'applicationId': 'b1bbbbbbbbbbbbbbbbbbbbbb'},
        createdAt: DateTime.now(),
      );
      await tester.pumpWidget(lotdApp(Scaffold(
          body: NotificationCard(notification: n, onTap: () {}))));
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey('ux651_notif_about')), findsNothing);
      c.applications.assignAll(<ApplicationModel>[_ownerApp()]);
      await lotdSettle(tester);
      expect(find.byKey(const ValueKey('ux651_notif_about')), findsOneWidget);
      expect(find.textContaining('Rex'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await _finish(tester);
    });
  });

  // ─────────────────────── 4 · bandeau propriétaire ───────────────────────
  group('4 · qui a fait l\'action', () {
    setUp(_fr);

    test('candidature choisie par le propriétaire : « Tu as choisi »', () {
      final apps = <ApplicationModel>[_ownerApp(bookingId: 'k1kkkkkkkkkkkkkkkkkkkkkk')];
      final t = ownerPayTitle651(
          bookingId: 'k1kkkkkkkkkkkkkkkkkkkkkk',
          providerName: 'Test Sitter',
          extraCount: 0,
          applications: apps);
      expect(t, ux651I18n['fr']!['ux651_owner_chose_title']!.replaceAll('{name}', 'Test Sitter'));
      expect(t, isNot(contains('accepté')));
      final extra = ownerPayTitle651(
          bookingId: 'k1kkkkkkkkkkkkkkkkkkkkkk',
          providerName: 'Test Sitter',
          extraCount: 2,
          applications: apps);
      expect(extra, contains('2'));
    });

    test('demande acceptée par le prestataire : titre d\'avant (null)', () {
      expect(
          ownerPayTitle651(
              bookingId: 'autre',
              providerName: 'Test Sitter',
              extraCount: 0,
              applications: <ApplicationModel>[_ownerApp(bookingId: 'k1kkkkkkkkkkkkkkkkkkkkkk')]),
          isNull);
    });
  });

  // ─────────────────────── 5 · Traduire ───────────────────────
  group('5 · même langue', () {
    test('message dans la langue de l\'app : pas de bouton', () {
      expect(sameLanguage651('Bonjour, je suis disponible pour garder ton chien demain', 'fr'), isTrue);
      expect(sameLanguage651('Hello, I am available to walk your dog tomorrow', 'en'), isTrue);
      expect(sameLanguage651('Hola, estoy disponible para cuidar a tu perro', 'es'), isTrue);
      expect(sameLanguage651('안녕하세요, 내일 가능합니다', 'ko'), isTrue);
      expect(sameLanguage651('こんにちは、明日大丈夫です', 'ja'), isTrue);
    });

    test('autre langue ou doute : le bouton reste', () {
      expect(sameLanguage651('Hello, I am available to walk your dog tomorrow', 'fr'), isFalse);
      expect(sameLanguage651('Bonjour, je suis disponible demain', 'en'), isFalse);
      expect(sameLanguage651('안녕하세요', 'fr'), isFalse);
      expect(sameLanguage651('OK 👍', 'fr'), isFalse);
      expect(sameLanguage651('', 'fr'), isFalse);
    });
  });

  // ─────────────────────── 6 · accueil prestataire ───────────────────────
  group('6 · bandeau d\'état de l\'accueil', () {
    setUp(_fr);

    test('fil vide → titre d\'avant ; fil non vide → nombre de demandes', () {
      expect(heroStatusForCount651(0), isNull);
      expect(heroStatusForCount651(-1), isNull);
      final one = heroStatusForCount651(1)!;
      expect(one.title, ux651I18n['fr']!['ux651_hero_found_one']);
      expect(one.title, isNot('Pas de demande en attente'));
      final n = heroStatusForCount651(4)!;
      expect(n.title, contains('4'));
    });

    testWidgets('les deux bandeaux acceptent l\'icône (coche par défaut)', (tester) async {
      lotdPhone(tester);
      await tester.pumpWidget(lotdApp(const Scaffold(
        body: Column(children: <Widget>[
          HeroStatusBlock640(primary: Colors.green, title: 't', subtitle: 's'),
          HeroStatusBlock3110(
              primary: Colors.blue,
              title: 't2',
              subtitle: 's2',
              icon: Icons.notifications_active_rounded),
        ]),
      )));
      await tester.pump();
      expect(find.byIcon(Icons.check_rounded), findsOneWidget);
      expect(find.byIcon(Icons.notifications_active_rounded), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
