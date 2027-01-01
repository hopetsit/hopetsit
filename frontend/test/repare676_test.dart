// 676 (lot R, PAM) — les réparations du contrôle de ZOE (z3.md) : ce que ses essais `zoe676c_*` ne disent pas.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'zoe676c_photos_test.dart' show cand;
import 'zoe676i_dates.dart';

Map<String, dynamic> _post(String id, int from, int to, {String status = 'open', bool hours = false}) => <String, dynamic>{
      'id': id, '_id': id, 'postType': 'request', 'status': status, 'dayOnly': !hours, 'serviceTypes': <String>['pet_sitting'], 'reach0512': <String, dynamic>{'notified': 12}, 'notifiedCount': 12,
      'startDate': hours ? aVenir676i(jours: from).toUtc().toIso8601String() : '${jour676i(aVenir676i(jours: from))}T00:00:00.000Z',
      'endDate': hours ? DateTime.now().add(Duration(hours: to)).toUtc().toIso8601String() : '${jour676i(aVenir676i(jours: to))}T00:00:00.000Z',
      if (!hours) 'startDay': jour676i(aVenir676i(jours: from)),
      if (!hours) 'endDay': jour676i(aVenir676i(jours: to)),
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'}, 'createdAt': DateTime.now().toUtc().toIso8601String(),
    };
final String _a = '1' * 24, _b = '2' * 24;

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 30));
}

void main() {
  setUpAll(bSetUpAll);
  tearDown(() async {
    ownerReach655.clear();
    ownerReachSummary655.value = null;
    ownerReachLoaded655.value = false;
    await bTearDown();
  });

  group('accueil : « Ta demande est en ligne »', () {
    for (final (String why, List<Map<String, dynamic>> mine, int? server, bool read, bool shown) in <(String, List<Map<String, dynamic>>, int?, bool, bool)>[
      ('une seule, finie hier', <Map<String, dynamic>>[_post(_a, -4, -1)], null, true, false),
      ('une finie, une vivante', <Map<String, dynamic>>[_post(_a, -4, -1), _post(_b, 5, 8)], null, true, true),
      ('le serveur compte 1, la seule lue est finie', <Map<String, dynamic>>[_post(_a, -1, -1)], 1, true, false),
      ('fermée', <Map<String, dynamic>>[_post(_a, 5, 8, status: 'closed')], null, true, false),
      ('pas encore lues (panne)', <Map<String, dynamic>>[_post(_a, -4, -1)], null, false, true),
      ('commencée, pas finie', <Map<String, dynamic>>[_post(_a, -1, 1)], 1, true, true),
      ('finit aujourd\'hui : toute la journée', <Map<String, dynamic>>[_post(_a, -2, 0)], 1, true, true),
      ('à l\'heure près : finie depuis une heure', <Map<String, dynamic>>[_post(_a, -1, -1, hours: true)], 1, true, false),
    ]) {
      testWidgets(why, (WidgetTester t) async {
        await t.runAsync(() => bSetUp('owner'));
        lotdResponder = (r) => !r.url.path.contains('/posts')
            ? bEmpty
            : r.url.path.endsWith('/posts/my') && !read
                ? <String, dynamic>{'__status': 500, 'error': 'essai'}
                : <String, dynamic>{'posts': mine, if (server != null) 'reachSummary655': <String, dynamic>{'requests': server, 'notified': 12, 'candidates': 0, 'pending': 0, 'latestPostId': _a}};
        await bPump(t, const HomeScreen(), const Fmt('h', w: 393, h: 3000), frames: 16);
        t.takeException();
        final bool ok = find.textContaining('Ta demande est en ligne', skipOffstage: false).evaluate().isNotEmpty;
        await _close(t);
        expect(ok, shown);
      });
    }

    test('la règle : jamais sur une ignorance', () {
      final OwnerReach655 over = OwnerReach655.fromPost(_post(_a, -4, -1))!, live = OwnerReach655.fromPost(_post(_b, 5, 8))!;
      expect(allRequestsOver676(<String, OwnerReach655>{_a: over}, loaded: true), isTrue);
      expect(allRequestsOver676(<String, OwnerReach655>{_a: over}, loaded: false), isFalse);
      expect(allRequestsOver676(const <String, OwnerReach655>{}, loaded: true), isFalse);
      expect(allRequestsOver676(<String, OwnerReach655>{_a: over, _b: live}, loaded: true), isFalse);
      // Sans aucune date (« dates à prévoir ») : toujours en ligne.
      expect(OwnerReach655.fromPost(<String, dynamic>{'id': _a, 'postType': 'request', 'status': 'open'})!.open, isTrue);
    });
  });

  group('une fiche par personne', () {
    final Finder any = find.byWidgetPredicate((Widget w) => w is OwnerProfileViewScreen || w is ServiceProviderDetailScreen || w is WalkerDetailScreen, skipOffstage: false);
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      testWidgets('$role : B par-dessus A ; double appui et même personne : une seule', (WidgetTester t) async {
        await t.runAsync(() => bSetUp('owner'));
        lotdResponder = (_) => bEmpty;
        // L'écran du dessous porte le nom passe-partout de GetX, comme dans l'app.
        await bPumpPushed(t, const Scaffold(body: SizedBox.shrink()), const Fmt('h', w: 393, h: 852));
        openProfile676(id: _a, role: role, name: 'Ana');
        openProfile676(id: _a, role: role, name: 'Ana');
        await bSettle(t, frames: 5);
        expect(any, findsOneWidget);
        openProfile676(id: _a, role: role, name: 'Ana');
        await bSettle(t, frames: 5);
        expect(any, findsOneWidget, reason: 'sa propre fiche');
        openProfile676(id: _b, role: role, name: 'Ben');
        await bSettle(t, frames: 5);
        expect(any, findsNWidgets(2));
        Get.back<void>();
        await bSettle(t, frames: 5);
        expect(any, findsOneWidget, reason: 'le retour rend la fiche de A');
        t.takeException();
        await _close(t);
      });
    }

    test('le nom : ni prénom ni photo ; le journal garde l\'écran, pas l\'identifiant', () {
      expect(profileRouteName676(_a, 'sitter'), '/ServiceProviderDetailScreen?id=$_a');
      expect(profileRouteName676(_a, 'sitter'), isNot(profileRouteName676(_a, 'walker')));
      for (final (String role, String screen) in const <(String, String)>[('owner', 'owner_profile_view_screen'), ('sitter', 'service_provider_detail_screen'), ('walker', 'walker_detail_screen')]) {
        final String seen = screenName655(profileRouteName676('${_a}x', role));
        expect(seen, screen);
      }
    });
  });

  testWidgets('« Tes candidats » : la photo ouvre la fiche et ne déplie pas ; le reste déplie, sans fiche', (WidgetTester t) async {
    await t.runAsync(() => bSetUp('owner'));
    lotdResponder = (r) => r.url.path.contains('/applications') ? <String, dynamic>{'applications': <dynamic>[cand('a', 'Inès'), cand('b', 'Tom')]} : bEmpty;
    Get.put(ApplicationsController(ownerRepository: Get.find<OwnerRepository>()));
    final List<String> opened = <String>[];
    final was = openCandidateProfile628;
    openCandidateProfile628 = (app) async => opened.add(app.id);
    addTearDown(() => openCandidateProfile628 = was);
    await bPump(t, Builder(builder: (BuildContext c) => Scaffold(body: TextButton(key: const Key('go'), onPressed: () => unawaited(PostCandidatesSheet.show(context: c, postId: 'p1')), child: const Text('go')))), const Fmt('h', w: 320, h: 1400, text: 1.5, dark: true));
    await t.tap(find.byKey(const Key('go')));
    await bSettle(t, frames: 8);
    final Finder card = find.byKey(const Key('cand661_card_a'));
    final double folded = t.getSize(card).height;
    await t.tap(find.byKey(const Key('cand676_photo_a')));
    await bSettle(t, frames: 4);
    expect(opened, <String>['a']);
    expect(t.getSize(card).height, folded, reason: 'toujours repliée');
    await t.tap(find.byKey(const Key('cand655_row_a')));
    await bSettle(t, frames: 4);
    expect(opened, hasLength(1));
    expect(card, findsNothing, reason: 'dépliée : une autre carte prend sa place');
    expect(t.takeException(), isNull);
    await _close(t);
  });

  testWidgets('ancienne ligne de candidat : la photo ouvre la fiche, le reste garde son geste', (WidgetTester t) async {
    await t.runAsync(() => bSetUp('owner'));
    lotdResponder = (_) => bEmpty;
    final List<String> got = <String>[];
    final was = openCandidateProfile628;
    openCandidateProfile628 = (app) async => got.add('fiche ${app.id}');
    addTearDown(() => openCandidateProfile628 = was);
    await bPump(t, Scaffold(body: CandRow655(app: ApplicationModel.fromJson(cand('a', 'Inès')), km: 2, highlighted: false, selected: false, closest: false, cheapest: false, onTap: () => got.add('ligne'))), const Fmt('h', w: 320, h: 600, text: 1.5));
    await t.tap(find.byKey(const Key('cand676_photo_a')));
    await t.tap(find.text('Inès'));
    expect(got, <String>['fiche a', 'ligne']);
    expect(t.takeException(), isNull);
    await _close(t);
  });
}
