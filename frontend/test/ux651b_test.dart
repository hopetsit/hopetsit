// 651b (PAM, 01/12/2026 — contrôle de ZOE sur le lot 651, Daniel : « corrige
// tout ») :
//   1 · plage de dates (« 15 → 18 déc. ») dans la cloche du propriétaire et
//       dans « Mes candidatures », prénom de l'animal sans « · » orphelin ;
//   2 · « Pet-Sitting » → libellé du site (« Garde »), 9 langues ;
//   3 · bandeau de l'accueil prestataire : pas d'invitation sur une demande
//       déjà postulée (« Tu as postulé… ») ;
//   4 · carte « Mes candidatures » rechargée au retour au premier plan et à
//       l'arrivée d'une notification de candidature / prix ;
//   5 · proposition de prix ouverte depuis le profil propriétaire : bascule
//       sur le profil prestataire, sinon la liste des notifications.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';

import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/ux651_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/ux651.dart' hide dateRange651;
import 'package:hopetsit/views/notifications/notifications_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/shared/widgets/home_hero3110.dart';

import 'lotd_harness.dart';
import 'plain_dates677.dart';

const _langs = <String>['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
final DateTime _now = DateTime(2026, 12, 1, 10);

void _lang(String l) {
  Get.addTranslations(AppTranslations().keys);
  Get.locale = Locale(l);
}

Map<String, dynamic> _app({
  String id = 'a1aaaaaaaaaaaaaaaaaaaaaa',
  String petName = 'Rex',
  String? endDay = '2026-12-18',
  String service = 'pet_sitting',
}) => <String, dynamic>{
  'id': id,
  'status': 'pending',
  'serviceType': service,
  'petName': petName,
  'startDate': '2026-12-15T09:00:00.000Z',
  'serviceDay': '2026-12-15',
  if (endDay != null) 'endDate': '${endDay}T18:00:00.000Z',
  if (endDay != null) 'endDay': endDay,
  'owner': {'id': 'o1', 'name': 'Camille Durand'},
  'pricing': {
    'totalPrice': 36.0,
    'netPayout': 30.0,
    'commissionRate': 0.2,
    'currency': 'EUR',
  },
};

ApplicationModel _ownerApp({
  String petName = 'Rex',
  String? endDay = '2026-12-18',
}) => ApplicationModel.fromJson(<String, dynamic>{
  'id': 'b1bbbbbbbbbbbbbbbbbbbbbb',
  'postBody': '',
  'petName': petName,
  'description': '',
  'startDate': '2026-12-15T09:00:00.000Z',
  'serviceDay': '2026-12-15',
  if (endDay != null) 'endDate': '${endDay}T18:00:00.000Z',
  if (endDay != null) 'endDay': endDay,
  'timeSlot': '',
  'status': 'pending',
  'createdAt': '2026-11-30T10:00:00.000Z',
  'updatedAt': '2026-11-30T10:00:00.000Z',
  'owner': {'id': 'o1', 'name': 'Camille'},
  'sitter': {'id': 's1', 'name': 'Test Sitter'},
  'postId': 'p1pppppppppppppppppppppp',
  'serviceType': 'pet_sitting',
});

int _myAppsCalls() =>
    lotdRequests.where((r) => r.path.endsWith('/applications/my')).length;

void main() {
  setUpAll(() async {
    for (final l in _langs) {
      await initializeDateFormatting(l);
    }
  });

  // ─────────────────────── 1 · plage de dates ───────────────────────
  group('1 · plage de dates', () {
    test(
      'fr : même mois « 15 → 18 déc. », mois différents, autre année, un jour',
      () {
        _lang('fr');
        expect(
          dateRange651(
            serviceDay: '2026-12-15',
            endDay: '2026-12-18',
            now: _now,
          ),
          '15 → ${DateFormat.MMMd('fr').format(DateTime(2026, 12, 18))}',
        );
        expect(
          dateRange651(
            serviceDay: '2026-12-15',
            endDay: '2026-12-18',
            now: _now,
          ),
          startsWith('15 → 18 déc'),
        );
        expect(
          dateRange651(
            serviceDay: '2026-11-28',
            endDay: '2026-12-02',
            now: _now,
          ),
          '${DateFormat.MMMd('fr').format(DateTime(2026, 11, 28))} → '
          '${DateFormat.MMMd('fr').format(DateTime(2026, 12, 2))}',
        );
        final other = dateRange651(
          serviceDay: '2026-12-30',
          endDay: '2027-01-02',
          now: _now,
        );
        expect(other, contains('2026'));
        expect(other, contains('2027'));
        expect(other, contains('→'));
        // ZOE P3 (06/12) — un jour de l'année en cours : sans l'année,
        // comme une plage ; une autre année : avec.
        expect(
          dateRange651(serviceDay: '2026-12-15', now: _now),
          DateFormat.MMMd('fr').format(DateTime(2026, 12, 15)),
        );
        expect(
          dateRange651(
            serviceDay: '2026-12-15',
            endDay: '2026-12-15',
            now: _now,
          ),
          DateFormat.MMMd('fr').format(DateTime(2026, 12, 15)),
        );
        expect(
          dateRange651(serviceDay: '2027-01-15', now: _now),
          contains('2027'),
        );
        expect(dateRange651(now: _now), '');
      },
    );

    test('9 langues : une flèche, jamais de clé ni de texte ISO', () {
      for (final l in _langs) {
        _lang(l);
        final s = dateRange651(
          serviceDay: '2026-12-15',
          endDay: '2026-12-18',
          now: _now,
        );
        expect(s, contains('→'), reason: l);
        expect(s, contains('15'), reason: l);
        expect(s, contains('18'), reason: l);
        expect(s, isNot(contains('2026-')), reason: l);
      }
      _lang('en');
      expect(
        dateRange651(serviceDay: '2026-12-15', endDay: '2026-12-18', now: _now),
        'Dec 15 → 18',
      );
      // ZOE 01/12 — coréen et japonais : le mois en tête, jamais après la fin.
      _lang('ko');
      expect(
        dateRange651(serviceDay: '2026-12-15', endDay: '2026-12-18', now: _now),
        '12월 15일 → 18일',
      );
      _lang('ja');
      expect(
        dateRange651(serviceDay: '2026-12-15', endDay: '2026-12-18', now: _now),
        '12月15日 → 18日',
      );
      expect(
        dateRange651(serviceDay: '2026-12-01', endDay: '2026-12-09', now: _now),
        '12月1日 → 9日',
      );
      _lang('fr');
      expect(
        dateRange651(serviceDay: '2026-12-01', endDay: '2026-12-09', now: _now),
        startsWith('1 → 9 déc'),
      );
    });

    test(
      'modèle propriétaire : endDate / endDay lus ; cloche avec la plage',
      () {
        _lang('fr');
        final a = _ownerApp();
        expect(a.endDay, '2026-12-18');
        expect(a.endDate, '2026-12-18T18:00:00.000Z');
        final line = slotPlain663(requestLine651({'applicationId': a.id}, [a]));
        expect(line, contains('Garde · '));
        expect(line, contains('Rex'));
        expect(line, contains('15 → 18 déc'));
        // copie locale (proposition de prix) : la fin est gardée
        expect(a.copyWith644().endDay, '2026-12-18');
      },
    );

    test('sans prénom d\'animal : pas de « · » orphelin', () {
      _lang('fr');
      final a = _ownerApp(petName: '');
      final line = slotPlain663(requestLine651({'applicationId': a.id}, [a]));
      expect(line, isNot(contains('·  ·')));
      expect(line, isNot(contains('· ·')));
      expect(line.trimRight(), isNot(endsWith('·')));
      expect(line, contains('Garde · 15 → 18 déc'));
    });

    test('Mes candidatures (modèle) : plage quand la demande a une fin', () {
      _lang('fr');
      final m = MyApplication651.fromJson(_app(), now: _now);
      expect(slotPlain663(m.dates), startsWith('15 → 18 déc'));
      final single = MyApplication651.fromJson(_app(endDay: null), now: _now);
      expect(
        slotPlain663(single.dates),
        DateFormat.MMMd('fr').format(DateTime(2026, 12, 15)), // ZOE P3 06/12
      );
    });
  });

  group('1 · écran « Mes candidatures » (vrai ApiClient, faux HTTP)', () {
    setUp(() async => lotdSetUp(role: 'sitter'));

    for (final w in <double>[393, 320]) {
      testWidgets('ligne avec plage, sans « · » orphelin ($w px)', (
        tester,
      ) async {
        lotdResponder = (req) => <String, dynamic>{
          'applications': [
            _app(),
            _app(id: 'a2aaaaaaaaaaaaaaaaaaaaaa', petName: ''),
          ],
        };
        lotdPhone(tester, width: w, height: w == 320 ? 568 : 852);
        await tester.pumpWidget(
          lotdApp(const MyApplications651Screen(role: 'sitter')),
        );
        await lotdSettle(tester);
        expect(tester.takeException(), isNull);
        final texts = tester
            .widgetList<Text>(find.byType(Text))
            .map((t) => slotPlain663(t.data ?? t.textSpan?.toPlainText() ?? ''))
            .toList();
        expect(
          texts.where((t) => t.startsWith('Rex · 15 → 18 déc')),
          isNotEmpty,
          reason: texts.join(' | '),
        );
        expect(
          texts.where((t) => t.startsWith('15 → 18 déc')),
          isNotEmpty,
          reason: texts.join(' | '),
        );
        for (final t in texts) {
          expect(RegExp(r'^\s*·|·\s*$').hasMatch(t), isFalse, reason: t);
        }
        await tester.pump(const Duration(seconds: 6));
      });
    }
  });

  // ─────────────────────── 2 · libellé du service ───────────────────────
  group('2 · « Pet-Sitting » → libellé du site', () {
    test(
      '9 langues, comme website/src/lib/i18n/dates620.ts (svc_house_sitting)',
      () {
        // 677 — « Garde » partout (contrat_mots.md, B1) ; le site prend les mêmes 9 valeurs.
        const site = <String, String>{
          'fr': 'Garde',
          'en': 'Pet sitting',
          'es': 'Cuidado',
          'de': 'Betreuung',
          'it': 'Custodia',
          'pt': 'Guarda',
          'ko': '돌봄',
          'ja': 'お世話',
          'pl': 'Opieka',
        };
        for (final l in _langs) {
          _lang(l);
          expect(serviceLabel651('pet_sitting'), site[l], reason: l);
          expect(serviceLabel651('house_sitting'), site[l], reason: l);
        }
      },
    );
  });

  // ─────────────────────── 3 · bandeau de l'accueil ───────────────────────
  group('3 · bandeau : pas d\'invitation sur une demande déjà postulée', () {
    test('règles', () {
      _lang('fr');
      final fr = ux651I18n['fr']!;
      expect(heroStatusForFeed651(total: 0, open: 0), isNull);
      final none = heroStatusForFeed651(total: 2, open: 2)!;
      expect(none.title, '2 demandes près de chez toi');
      expect(none.subtitle, 'Regarde juste en dessous et postule'); // 677
      final part = heroStatusForFeed651(total: 3, open: 1)!;
      expect(part.title, fr['ux651_hero_open_one']);
      final partN = heroStatusForFeed651(total: 5, open: 3)!;
      expect(partN.title, 'Encore 3 demandes pour toi');
      final all = heroStatusForFeed651(total: 2, open: 0)!;
      expect(all.title, 'Tu as postulé');
      expect(all.subtitle, 'On te prévient dès que le propriétaire choisit');
      expect(all.subtitle, isNot(contains('propose')));
      expect(heroStatusForFeed651(total: 1, open: 0)!.title, 'Tu as postulé');
    });

    test('9 langues : textes présents, traduits, {n} gardé', () {
      for (final l in _langs) {
        for (final k in <String>[
          'ux651_hero_open_one',
          'ux651_hero_open_n',
          'ux651_hero_applied_title',
          'ux651_hero_applied_sub',
        ]) {
          final v = ux651I18n[l]![k];
          expect(v, isNotNull, reason: '$l $k');
          expect(v!.trim(), isNotEmpty, reason: '$l $k');
          expect(v, isNot(contains('ux651_')), reason: '$l $k');
          if (l != 'en') expect(v, isNot(ux651I18n['en']![k]), reason: '$l $k');
        }
        expect(ux651I18n[l]!['ux651_hero_open_n'], contains('{n}'), reason: l);
      }
    });

    group('rendu', () {
      setUp(() async => lotdSetUp(role: 'sitter'));
      for (final l in _langs) {
        testWidgets(
          'bandeau « tu as postulé » à 320 px sans débordement ($l)',
          (tester) async {
            lotdPhone(tester, width: 320, height: 568);
            await tester.pumpWidget(
              lotdApp(
                Builder(
                  builder: (context) {
                    final all = heroStatusForFeed651(total: 2, open: 0)!;
                    final part = heroStatusForFeed651(total: 12, open: 11)!;
                    return Scaffold(
                      body: Column(
                        children: <Widget>[
                          HeroStatusBlock3110(
                            primary: Colors.blue,
                            title: all.title,
                            subtitle: all.subtitle,
                          ),
                          HeroStatusBlock3110(
                            primary: Colors.blue,
                            title: part.title,
                            subtitle: part.subtitle,
                          ),
                        ],
                      ),
                    );
                  },
                ),
                locale: Locale(l),
              ),
            );
            await tester.pump();
            expect(tester.takeException(), isNull, reason: l);
            expect(
              find.text(ux651I18n[l]!['ux651_hero_applied_title']!),
              findsOneWidget,
              reason: l,
            );
          },
        );
      }
    });
  });

  // ─────────────────────── 4 · carte toujours à jour ───────────────────────
  group('4 · carte « Mes candidatures » rechargée', () {
    setUp(() async => lotdSetUp(role: 'sitter'));

    test('types qui la touchent', () {
      for (final t in <String>[
        'price_offer_2211',
        'application_accepted',
        'application_rejected',
        'application_pricing_updated',
        'pay_later_released_provider_2211',
        'booking_accepted',
      ]) {
        expect(touchesMyApplications651(t), isTrue, reason: t);
      }
      for (final t in <String>[
        'new_message',
        'friend_request',
        'kyc_verified',
        '',
      ]) {
        expect(touchesMyApplications651(t), isFalse, reason: t);
      }
      final before = myApplicationsPing651.value;
      pingMyApplications651('new_message');
      expect(myApplicationsPing651.value, before);
      pingMyApplications651('PRICE_OFFER_2211');
      expect(myApplicationsPing651.value, before + 1);
    });

    testWidgets('notification de prix → rechargée ; premier plan → rechargée', (
      tester,
    ) async {
      var offers = false;
      lotdResponder = (req) => <String, dynamic>{
        'applications': [
          offers
              ? (_app()
                  ..['priceOffer2211'] = {
                    'offers': [
                      {
                        'amount': 48,
                        'currency': 'EUR',
                        'status': 'pending',
                        'expiresAt': DateTime.now()
                            .toUtc()
                            .add(const Duration(hours: 30))
                            .toIso8601String(),
                      },
                    ],
                  })
              : _app(),
        ],
      };
      lotdPhone(tester);
      await tester.pumpWidget(
        lotdApp(const Scaffold(body: MyApplicationsEntry651(role: 'sitter'))),
      );
      await lotdSettle(tester);
      expect(_myAppsCalls(), 1);
      expect(find.text(ux651I18n['fr']!['ux651_entry_sub']!), findsOneWidget);

      // Le propriétaire propose un prix : la notification arrive (socket / push).
      offers = true;
      pingMyApplications651('price_offer_2211');
      await lotdSettle(tester);
      expect(_myAppsCalls(), 2);
      expect(find.text(ux651I18n['fr']!['ux651_entry_offer']!), findsOneWidget);

      // Une notification sans rapport : pas de requête.
      pingMyApplications651('new_message');
      await lotdSettle(tester);
      expect(_myAppsCalls(), 2);

      // Retour au premier plan.
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await lotdSettle(tester);
      expect(_myAppsCalls(), 3);
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 6));
    });
  });

  // ─────────────────────── 5 · prix reçu sur un autre profil ───────────────────────
  group('5 · proposition de prix depuis le profil propriétaire', () {
    test('quel profil ouvrir', () {
      // rôle voulu connu
      expect(
        myApplicationsRole651(
          current: 'owner',
          wanted: 'sitter',
          available: ['owner', 'sitter'],
        ),
        'sitter',
      );
      expect(
        myApplicationsRole651(
          current: 'owner',
          wanted: 'walker',
          available: ['owner', 'sitter'],
        ),
        isNull,
      );
      expect(
        myApplicationsRole651(
          current: 'sitter',
          wanted: 'sitter',
          available: const [],
        ),
        'sitter',
      );
      expect(
        myApplicationsRole651(
          current: 'walker',
          wanted: 'sitter',
          available: ['walker', 'sitter'],
        ),
        'sitter',
      );
      // rôle inconnu
      expect(
        myApplicationsRole651(current: 'walker', available: const []),
        'walker',
      );
      expect(
        myApplicationsRole651(current: 'owner', available: ['owner', 'walker']),
        'walker',
      );
      expect(
        myApplicationsRole651(
          current: 'owner',
          available: ['owner', 'sitter', 'walker'],
        ),
        isNull,
      );
      expect(
        myApplicationsRole651(current: 'owner', available: ['owner']),
        isNull,
      );
    });

    group('propriétaire', () {
      setUp(() async => lotdSetUp(role: 'owner'));
      testWidgets(
        'profil propriétaire sans profil prestataire → liste des notifications, jamais Mes réservations',
        (tester) async {
          Get.find<AuthController>().availableRoles.assignAll(<String>[
            'owner',
          ]);
          lotdResponder = (req) => <String, dynamic>{};
          lotdPhone(tester);
          await tester.pumpWidget(lotdApp(const Scaffold(body: SizedBox())));
          await tester.pump();
          await DeepLinkService.instance.flushPending();
          final route = DeepLinkService.routeForNotification(
            'price_offer_2211',
            {'applicationId': 'a1aaaaaaaaaaaaaaaaaaaaaa'},
            role: 'sitter',
          );
          expect(
            route,
            '/my-applications?id=a1aaaaaaaaaaaaaaaaaaaaaa&role=sitter',
          );
          unawaited(
            DeepLinkService.instance.openRoute(route, recipientRole: 'sitter'),
          );
          for (var i = 0; i < 18; i++) {
            await tester.pump(const Duration(milliseconds: 500));
          }
          expect(find.byType(NotificationsScreen), findsOneWidget);
          expect(find.byType(MyApplications651Screen), findsNothing);
          expect(Get.find<AuthController>().userRole.value, 'owner');
          await tester.pump(const Duration(seconds: 6));
        },
      );
    });

    group('propriétaire avec profil gardien', () {
      setUp(() async => lotdSetUp(role: 'owner'));
      testWidgets('bascule sur le gardien puis « Mes candidatures »', (
        tester,
      ) async {
        Get.find<AuthController>().availableRoles.assignAll(<String>[
          'owner',
          'sitter',
        ]);
        lotdResponder = (req) {
          if (req.url.path.contains('switch')) {
            return <String, dynamic>{
              'role': 'sitter',
              'availableRoles': ['owner', 'sitter'],
              'user': {
                'id': 'u-test',
                'name': 'Camille Durand',
                'role': 'sitter',
              },
            };
          }
          if (req.url.path.endsWith('/applications/my')) {
            return <String, dynamic>{
              'applications': [_app()],
            };
          }
          return <String, dynamic>{};
        };
        lotdPhone(tester);
        await tester.pumpWidget(lotdApp(const Scaffold(body: SizedBox())));
        await tester.pump();
        await DeepLinkService.instance.flushPending();
        unawaited(
          DeepLinkService.instance.openRoute(
            '/my-applications?id=a1aaaaaaaaaaaaaaaaaaaaaa&role=sitter',
            recipientRole: 'sitter',
          ),
        );
        for (var i = 0; i < 24; i++) {
          await tester.pump(const Duration(milliseconds: 500));
        }
        expect(lotdRequests.where((r) => r.path.contains('switch')).length, 1);
        expect(Get.find<AuthController>().userRole.value, 'sitter');
        expect(find.byType(MyApplications651Screen), findsOneWidget);
        expect(find.byType(NotificationsScreen), findsNothing);
        // L'accueil gardien monté par la bascule garde des minuteries : on
        // démonte tout avant la fin du test.
        Get.back<void>();
        await tester.pumpWidget(const SizedBox());
        // contrôleurs GetX de l'accueil (minuteries périodiques) fermés
        unawaited(Get.deleteAll(force: true));
        for (var i = 0; i < 30; i++) {
          await tester.pump(const Duration(seconds: 2));
        }
      });
    });

    group('gardien', () {
      setUp(() async => lotdSetUp(role: 'sitter'));
      testWidgets(
        'profil gardien actif → « Mes candidatures » du gardien, sans bascule',
        (tester) async {
          lotdResponder = (req) => <String, dynamic>{
            'applications': [_app()],
          };
          lotdPhone(tester);
          await tester.pumpWidget(lotdApp(const Scaffold(body: SizedBox())));
          await tester.pump();
          await DeepLinkService.instance.flushPending();
          unawaited(
            DeepLinkService.instance.openRoute(
              '/my-applications?id=a1aaaaaaaaaaaaaaaaaaaaaa&role=sitter',
              recipientRole: 'sitter',
            ),
          );
          for (var i = 0; i < 18; i++) {
            await tester.pump(const Duration(milliseconds: 500));
          }
          expect(find.byType(MyApplications651Screen), findsOneWidget);
          expect(lotdRequests.where((r) => r.path.contains('switch')), isEmpty);
          await tester.pump(const Duration(seconds: 6));
        },
      );
    });
  });
}
