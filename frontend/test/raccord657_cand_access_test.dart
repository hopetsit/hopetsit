// 09/12 (lot E) — le bandeau payé s'appelle désormais « Paiement confirmé » (st0912_paid_title).
// 657 (raccord 10, ZOE — mesures 656 au simulateur) : sur l'accueil du
// PROPRIÉTAIRE, le bandeau « Paiement effectué ! » prenait la place du bandeau
// des candidats, et la ligne « 5 candidats sur tes 2 demandes » ne réagissait
// pas à l'appui → le propriétaire qui avait payé une demande ne pouvait plus
// atteindre les candidats de ses AUTRES demandes.
// Attendu : le bandeau de paiement reste, l'accès aux candidats s'ajoute
// dessous et ouvre la feuille ; la ligne du haut ouvre la feuille aussi.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/widgets/home_quick_action_bar.dart';

import 'cand655_harness.dart';
import 'lotd_harness.dart';
import 'zoe676i_dates.dart';

const double _pLat = 48.8566, _pLng = 2.3522;

Map<String, dynamic> _app(String id, String name, String postId,
        {String status = 'pending', int minutesAgo = 0, String role = 'sitter', String? bookingId}) =>
    <String, dynamic>{
      'id': id,
      'postId': postId,
      'status': status,
      if (bookingId != null) 'bookingId': bookingId,
      'petName': 'Rex',
      'startDate': jour676i(aVenir676i()),
      'endDate': jour676i(aVenir676i(jours: 18)),
      'createdAt': DateTime.now().toUtc().subtract(Duration(minutes: minutesAgo)).toIso8601String(),
      'description': '',
      role: <String, dynamic>{
        'id': 's-$id',
        'name': name,
        'currency': 'EUR',
        'rating': 0,
        'reviewsCount': 0,
      },
      'pricing': <String, dynamic>{'totalPrice': 120, 'appliedRate': 30, 'unit': 'day', 'currency': 'EUR'},
    };

const String _bookingId = '64b7f0c2a1b2c3d4e5f60718';

/// p1 : Nora choisie et PAYÉE (+ un autre candidat resté « en attente »,
/// siblings1011) ; p2 : 3 gardiens attendent une réponse.
List<Map<String, dynamic>> _apps({bool withOtherPost = true}) => <Map<String, dynamic>>[
      _app('x1', 'Nora Lambert', 'p1', status: 'accepted', bookingId: _bookingId, minutesAgo: 300),
      _app('s1', 'Hugo Garcia', 'p1', minutesAgo: 280),
      if (withOtherPost) ...<Map<String, dynamic>>[
        _app('c1', 'Inès Petit', 'p2', minutesAgo: 30),
        _app('c2', 'Tom Bernard', 'p2', minutesAgo: 5),
        _app('c3', 'Léa Martin', 'p2', minutesAgo: 60),
      ],
    ];

Map<String, dynamic> _paidBooking() => <String, dynamic>{
      'id': _bookingId,
      'status': 'agreed',
      'paymentStatus': 'paid',
      'paidAt': DateTime.now().toUtc().subtract(const Duration(minutes: 20)).toIso8601String(),
      'updatedAt': DateTime.now().toUtc().subtract(const Duration(minutes: 20)).toIso8601String(),
      'date': '${jour676i(aVenir676i())}T10:00:00.000Z',
      'startDate': '${jour676i(aVenir676i())}T10:00:00.000Z',
      'endDate': '${jour676i(aVenir676i(jours: 18))}T10:00:00.000Z',
      'petName': 'Rex',
      'sitter': <String, dynamic>{'id': 's-x1', 'name': 'Nora Lambert'},
      'pricing': <String, dynamic>{'totalPrice': 120, 'currency': 'EUR'},
    };

Map<String, dynamic> _post(String id) => <String, dynamic>{
      'id': id,
      '_id': id,
      'postType': 'request',
      'status': 'open',
      'dateMode': 'exact',
      'serviceTypes': <String>['house_sitting'],
      'animalTypes': <String>['dog'],
      'location': <String, dynamic>{'city': 'Paris', 'lat': _pLat, 'lng': _pLng},
      'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille'},
      'createdAt': '2026-12-01T10:00:00Z',
      'updatedAt': '2026-12-01T10:00:00Z',
    };

void _respond({required List<Map<String, dynamic>> apps, bool paid = true}) {
  lotdResponder = (http.Request req) {
    final p = req.url.path;
    if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
    if (p.endsWith('/bookings/my')) {
      return <String, dynamic>{'bookings': paid ? <dynamic>[_paidBooking()] : <dynamic>[]};
    }
    if (p.contains('/posts/by-id/')) {
      return <String, dynamic>{'post': _post(p.split('/').last)};
    }
    if (p.endsWith('/posts/my')) {
      return <String, dynamic>{
        'posts': <dynamic>[_post('p1'), _post('p2')],
        'reachSummary655': <String, dynamic>{
          'requests': 2,
          'notified': 10,
          'candidates': 5,
          'pending': 4,
          'latestPostId': 'p2',
        },
      };
    }
    if (p.endsWith('/posts')) return <String, dynamic>{'posts': <dynamic>[]};
    return <String, dynamic>{};
  };
}

ApplicationModel _m(Map<String, dynamic> j) => ApplicationModel.fromJson(j);

Finder _k(String k, {bool off = false}) => find.byKey(ValueKey<String>(k), skipOffstage: !off);

bool _askedPost(String id) => lotdRequests.any((r) => r.path.endsWith('/posts/by-id/$id'));

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
  });

  setUp(() async {
    await lotdSetUp(role: 'owner');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (MethodCall c) async => null);
    Flags644.reset();
    installFakeCandMap655();
    ownerReach655.clear();
    ownerReachLoaded655.value = false;
    ownerReachSummary655.value = null;
    lotdRequests.clear();
  });
  tearDown(() async {
    Flags644.reset();
    ownerReach655.clear();
    ownerReachLoaded655.value = false;
    ownerReachSummary655.value = null;
    await Get.deleteAll(force: true);
    Get.reset();
  });

  group('logique pure', () {
    test('demande cible : la plus récente des demandes où personne n\'est choisi', () {
      final t = candidatesTarget657(_apps().map(_m));
      expect(t, isNotNull);
      expect(t!.postId, 'p2');
      expect(t.highlightId, 'c2', reason: 'le candidat le plus récent est mis en avant');
      expect(t.count, 3);
      expect(t.walker, isFalse);
    });

    test('seuls les « en attente » d\'une demande déjà réservée : rien sous le bandeau', () {
      expect(candidatesTarget657(_apps(withOtherPost: false).map(_m)), isNull);
      // … mais la ligne du haut ouvre quand même quelque chose.
      final t = candidatesTarget657(_apps(withOtherPost: false).map(_m), freeOnly: false);
      expect(t?.postId, 'p1');
      expect(t?.highlightId, 's1');
    });

    test('candidats fermés par le propriétaire ignorés ; repli sur le résumé du serveur', () {
      final t = candidatesTarget657(_apps().map(_m), skipIds: <String>{'c2'});
      expect(t?.highlightId, 'c1');
      expect(t?.count, 2);
      expect(candidatesTarget657(const <ApplicationModel>[], freeOnly: false, fallbackPostId: 'p9')?.postId, 'p9');
      expect(candidatesTarget657(const <ApplicationModel>[], fallbackPostId: 'p9'), isNull);
      expect(candidatesTarget657(const <ApplicationModel>[], freeOnly: false), isNull);
    });

    test('la ligne du haut est cliquable seulement si elle annonce des candidats', () {
      const s5 = OwnerReachSummary655(requests: 2, notified: 10, candidates: 5, pending: 4);
      const s0 = OwnerReachSummary655(requests: 2, notified: 10, candidates: 0, pending: 0);
      expect(heroReachHasCandidates657(const <String, OwnerReach655>{}, summary: s5), isTrue);
      expect(heroReachHasCandidates657(const <String, OwnerReach655>{}, summary: s0), isFalse);
      expect(
          heroReachHasCandidates657(<String, OwnerReach655>{
            'p': const OwnerReach655(postId: 'p', notified: 4, candidates: 2),
          }),
          isTrue);
      expect(
          heroReachHasCandidates657(<String, OwnerReach655>{
            'p': const OwnerReach655(postId: 'p', notified: 4, candidates: 2, open: false),
          }),
          isFalse);
    });
  });

  group('bandeau de l\'accueil', () {
    Future<void> open(WidgetTester t, {required List<Map<String, dynamic>> apps, bool paid = true}) async {
      _respond(apps: apps, paid: paid);
      lotdPhone(t);
      await loadOwnerReach655();
      await Get.put(ApplicationsController()).loadApplications();
      await t.pumpWidget(lotdApp(
          const Scaffold(body: SingleChildScrollView(child: HomeQuickActionBar(role: 'owner')))));
      await lotdSettle(t, frames: 10);
    }

    testWidgets('« Paiement effectué ! » + 3 candidats sur l\'autre demande : accès visible, l\'appui ouvre la feuille',
        timeout: const Timeout(Duration(minutes: 2)), (t) async {
      await open(t, apps: _apps());
      expect(t.takeException(), isNull);
      expect(find.text('st0912_paid_title'.tr), findsOneWidget,
          reason: 'le bandeau de paiement reste affiché');
      expect(_k('home657_cand_access'), findsOneWidget);
      expect(find.text('Voir mes 3 candidats'), findsOneWidget);
      // L'accès est SOUS le bandeau, jamais dessus.
      final band = t.getRect(find.text('st0912_paid_title'.tr));
      final access = t.getRect(_k('home657_cand_access'));
      expect(access.top, greaterThan(band.bottom));
      expect(access.height, greaterThanOrEqualTo(48), reason: 'cible tactile');

      await t.tap(_k('home657_cand_access'));
      await lotdSettle(t, frames: 14);
      expect(t.takeException(), isNull);
      expect(_k('cand2610_sheet'), findsOneWidget, reason: 'la feuille des candidats s\'ouvre');
      expect(_askedPost('p2'), isTrue, reason: 'la feuille de l\'AUTRE demande (p2), pas celle déjà payée');
      expect(_askedPost('p1'), isFalse);
    });

    testWidgets('seul un « en attente » de la demande déjà payée : bandeau de paiement seul', (t) async {
      await open(t, apps: _apps(withOtherPost: false));
      expect(find.text('st0912_paid_title'.tr), findsOneWidget);
      expect(_k('home657_cand_access'), findsNothing);
    });

    testWidgets('rien de payé : le bandeau des candidats d\'avant, sans accès en double', (t) async {
      await open(t, apps: _apps(), paid: false);
      expect(find.text('st0912_paid_title'.tr), findsNothing);
      expect(find.text('Voir mes 3 candidats'), findsOneWidget);
      expect(_k('home657_cand_access'), findsNothing);
    });
  });

  // 661 (point 4 d) — l'accueil n'empile plus « Paiement effectué ! » +
  // accès + ligne du haut : UNE carte principale. Le sens de 657 est gardé :
  // une demande déjà payée ne masque JAMAIS les candidats d'une AUTRE demande
  // — la carte « À faire » les montre et ouvre la feuille de CETTE demande.
  testWidgets('accueil propriétaire complet : demande payée + 3 candidats ailleurs → carte « À faire » '
      'qui ouvre la feuille de l\'autre demande',
      timeout: const Timeout(Duration(minutes: 2)), (t) async {
    _respond(apps: _apps());
    lotdPhone(t);
    await t.pumpWidget(lotdApp(const HomeScreen()));
    await t.pump(const Duration(seconds: 7)); // délai GPS (sans plugin)
    await lotdSettle(t, frames: 10);
    expect(t.takeException(), isNull);
    expect(_k('home661_main_todo'), findsOneWidget);
    expect(find.text('3 candidats t\'attendent'), findsOneWidget);
    // La bande d'action n'affiche plus rien (aucun 2e bloc prioritaire) :
    // 662 — « Réservation confirmée » n'apparaît QUE dans la carte de suivi,
    // SOUS les tuiles « De quoi as-tu besoin ? » (jamais au-dessus de la
    // carte « À faire »).
    final Finder follow = _k('home661_main_follow');
    expect(follow, findsOneWidget);
    expect(find.text('st0912_paid_title'.tr),
        findsNWidgets(find.descendant(of: follow, matching: find.text('st0912_paid_title'.tr)).evaluate().length));
    expect(find.descendant(of: follow, matching: find.text('st0912_paid_title'.tr)), findsOneWidget);
    expect(t.getRect(follow).top, greaterThan(t.getRect(_k('home662_need_sitting')).bottom));
    expect(t.getRect(_k('home661_main_todo')).bottom, lessThan(t.getRect(_k('home662_need_sitting')).top));

    await t.tap(_k('todo661_button'));
    await lotdSettle(t, frames: 14);
    expect(t.takeException(), isNull);
    expect(_k('cand2610_sheet'), findsOneWidget);
    expect(_askedPost('p2'), isTrue, reason: 'la feuille de l\'AUTRE demande (p2)');
    expect(_askedPost('p1'), isFalse);
  });
}
