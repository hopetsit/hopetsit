// 667 (14/12/2026, demande de Daniel) — « quand un ami est en direct, le live
// est allumé » : chaîne complète (réponse du serveur → service → VRAI menu), et
// réglage « Ami en direct » de Profil › Préférences › Ouverture.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/localization/v565/live667_i18n.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/services/open_on_prefs_3110.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/map/widgets/pawmap_friends610.dart';
import 'package:hopetsit/views/profile/widgets/prefs_open_on_3110.dart';
import 'package:hopetsit/widgets/app_switch.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';
import 'package:hopetsit/widgets/stacked_navigation_wrapper.dart';

import 'lotd_harness.dart';

Map<String, Object?> _live(String id) => <String, Object?>{
      'userId': id, 'role': 'walker', 'name': 'Léa', 'lat': 48.86, 'lng': 2.27,
      'at': DateTime.now().toUtc().toIso8601String(),
      'lastSeenAt': DateTime.now().toUtc().toIso8601String(),
      'ageMs': 1000, 'sharing': true, 'stale': false, 'state': 'live', 'trail': <Object>[],
    };

void main() {
  late List<Object> friends;
  late int calls;

  setUp(() async {
    await lotdSetUp(role: 'owner');
    OpenOnPrefs3110.resetForTest();
    friends = <Object>[];
    calls = 0;
    lotdResponder = (req) {
      if (req.url.path.endsWith('/friends/live-positions')) {
        calls++;
        return <String, dynamic>{'positions': friends};
      }
      return <String, dynamic>{};
    };
    currentMainTab.value = 0;
    pawMapPendingFriend.value = null;
  });

  Finder waves() => find.descendant(of: find.byType(PawTabBar), matching: find.byType(PawLiveWaves));

  Future<LiveMapService> menu(WidgetTester t) async {
    lotdPhone(t);
    final svc = Get.put(LiveMapService(), permanent: true);
    OpenOnPrefs3110.openOn.value = OpenOnChoice3110.home;
    await GetStorage().write(OpenOnPrefs3110.kOpenOn, 'home');
    await t.pumpWidget(lotdApp(StackedNavigationWrapper(screens: <Widget>[
      for (var i = 0; i < 5; i++) SizedBox.expand(key: Key('t$i')),
    ])));
    await lotdSettle(t, frames: 12);
    return svc;
  }

  Future<void> close(WidgetTester t) async {
    t.takeException();
    await t.pumpWidget(const SizedBox.shrink());
    Get.find<LiveMapService>().onClose();
    await t.pump(const Duration(seconds: 3));
  }

  testWidgets('ami en direct → ondes ; arrêt → ondes éteintes', (t) async {
    final svc = await menu(t);
    expect(waves(), findsNothing);
    friends = <Object>[_live('lea')];
    expect(await svc.refreshFriendPositions(), isTrue);
    await lotdSettle(t, frames: 4);
    expect(waves(), findsOneWidget);
    // Il arrête : l'événement coupe le partage.
    svc.friendPositions['lea'] = svc.friendPositions['lea']!.copyWith(sharing: false, stale: true);
    await lotdSettle(t, frames: 4);
    expect(waves(), findsNothing);
    await close(t);
  });

  testWidgets('réglage coupé : pas d\'ondes pour l\'ami, mais MON direct reste visible', (t) async {
    final svc = await menu(t);
    await OpenOnPrefs3110.setFriendWaves(false);
    friends = <Object>[_live('lea')];
    await svc.refreshFriendPositions();
    await lotdSettle(t, frames: 4);
    expect(svc.liveFriendsCount.value, 1);
    expect(waves(), findsNothing);
    svc.meLive.value = true;
    await lotdSettle(t, frames: 4);
    expect(waves(), findsOneWidget);
    await close(t);
  });

  for (final (bool list, String? following) in <(bool, String?)>[(true, null), (false, null), (true, 'lea')]) {
    testWidgets('toucher PawMap : jamais de suivi d\'office (liste = $list, déjà suivi = $following)', (t) async {
      final svc = await menu(t);
      await OpenOnPrefs3110.setFriendList(list);
      friends = <Object>[_live('lea')];
      await svc.refreshFriendPositions();
      svc.followingUserId.value = following;
      await lotdSettle(t, frames: 4);
      final before = pawMapLiveListRequest610.value;
      await t.tapAt(t.getCenter(find.byType(PawTabBar)));
      await lotdSettle(t, frames: 4);
      expect(currentMainTab.value, 2);
      expect(pawMapPendingFriend.value, isNull);
      final first = list && following == null ? 1 : 0;
      expect(pawMapLiveListRequest610.value, before + first);
      // Deuxième appui, déjà sur la carte : la liste s'ouvre toujours.
      await t.tapAt(t.getCenter(find.byType(PawTabBar)));
      await lotdSettle(t, frames: 4);
      expect(pawMapLiveListRequest610.value, before + first + 1);
      expect(pawMapPendingFriend.value, isNull);
      await close(t);
    });
  }

  testWidgets('la personne suivie n\'est plus en direct : la liste est proposée de nouveau', (t) async {
    final svc = await menu(t);
    friends = <Object>[_live('lea')];
    await svc.refreshFriendPositions();
    svc.followingUserId.value = 'paul';
    expect(svc.isFollowingSomeoneLive, isFalse);
    svc.followingUserId.value = 'lea';
    expect(svc.isFollowingSomeoneLive, isTrue);
    await close(t);
  });

  testWidgets('« Ma position » : je reviens sur moi, le partage de l\'ami n\'est pas coupé', (t) async {
    final svc = await menu(t);
    friends = <Object>[_live('lea')];
    await svc.refreshFriendPositions();
    svc.markFollowing('lea', name: 'Léa');
    final posts = <String>[];
    final previous = lotdResponder;
    lotdResponder = (req) {
      posts.add(req.url.path);
      return previous!(req);
    };
    await svc.stopFollowing('lea');
    expect(svc.followingUserId.value, isNull);
    expect(posts.where((p) => p.endsWith('/friends/follow-stop')), isEmpty);
    expect(svc.liveFriendList.map((p) => p.userId), <String>['lea']);
    await close(t);
  });

  testWidgets('ondes : blanches pour un ami, vertes pour moi, les deux ensemble', (t) async {
    final svc = await menu(t);
    PawWaveTones tones() => t.widget<PawLiveWaves>(waves()).tones;
    friends = <Object>[_live('lea')];
    await svc.refreshFriendPositions();
    await lotdSettle(t, frames: 4);
    expect((tones().inner, tones().outer), (PawNavTokens.friend, PawNavTokens.friend));
    svc.meLive.value = true;
    await lotdSettle(t, frames: 4);
    expect((tones().inner, tones().outer), (PawNavTokens.live, PawNavTokens.friend));
    friends = <Object>[];
    svc.friendPositions['lea'] = svc.friendPositions['lea']!.copyWith(sharing: false, stale: true);
    await lotdSettle(t, frames: 4);
    expect((tones().inner, tones().outer), (PawNavTokens.live, PawNavTokens.live));
    await close(t);
  });

  for (final (String name, Locale loc, double w, bool dark, String? following) in <(String, Locale, double, bool, String?)>[
    ('liste_fr', const Locale('fr', 'FR'), 375, false, null),
    ('liste_fr_sombre_suivi', const Locale('fr', 'FR'), 375, true, 'a'),
    ('liste_de_320', const Locale('de', 'DE'), 320, false, null),
  ]) {
    testWidgets('feuille « En direct maintenant » — $name', (t) async {
      lotdPhone(t, width: w, height: 420);
      const k = Key('liste667');
      var me = 0;
      final picked = <String>[];
      await t.pumpWidget(lotdApp(
        RepaintBoundary(key: k, child: Scaffold(body: Padding(
          padding: const EdgeInsets.all(12),
          child: PawLiveNowSheet610(
            now: DateTime(2026, 12, 14, 15),
            entries: <PawLiveNowEntry610>[
              PawLiveNowEntry610(id: 'a', name: 'Kathy', role: 'owner', since: DateTime(2026, 12, 14, 14, 48)),
              const PawLiveNowEntry610(id: 'b', name: 'Paul', role: 'walker', lost: true),
            ],
            followingId: following,
            onPick: (e) => picked.add(e.id),
            onMe: () => me++,
          ),
        ))),
        locale: loc,
        brightness: dark ? Brightness.dark : Brightness.light,
      ));
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      await expectLater(find.byKey(k), matchesGoldenFile('goldens/live667/$name.png'));
      await t.tap(find.byKey(const ValueKey<String>('pm610_live_a')));
      await t.tap(find.byKey(const ValueKey<String>('live667_me')));
      expect(picked, <String>['a']);
      expect(me, 1);
    });
  }

  testWidgets('retour dans l\'app : les amis en direct sont relus tout de suite', (t) async {
    await menu(t);
    expect(waves(), findsNothing);
    friends = <Object>[_live('lea')];
    final before = calls;
    for (final s in <AppLifecycleState>[
      AppLifecycleState.inactive, AppLifecycleState.hidden, AppLifecycleState.paused,
      AppLifecycleState.hidden, AppLifecycleState.inactive, AppLifecycleState.resumed,
    ]) {
      t.binding.handleAppLifecycleStateChanged(s);
    }
    await lotdSettle(t, frames: 6);
    expect(calls, before + 1);
    expect(waves(), findsOneWidget);
    await close(t);
  });

  test('9 langues, mêmes clés', () {
    final ref = live667I18n['en']!.keys.toSet();
    expect(live667I18n.keys.toSet(), <String>{'fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'});
    for (final e in live667I18n.entries) {
      expect(e.value.keys.toSet(), ref, reason: e.key);
      expect(e.value.values.every((v) => v.trim().isNotEmpty), isTrue, reason: e.key);
    }
  });

  for (final (String name, Locale loc, double w, bool dark) in <(String, Locale, double, bool)>[
    ('fr_clair', const Locale('fr', 'FR'), 375, false),
    ('de_320', const Locale('de', 'DE'), 320, false),
    ('fr_sombre', const Locale('fr', 'FR'), 375, true),
  ]) {
    testWidgets('carte « Ami en direct » — $name', (t) async {
      lotdPhone(t, width: w, height: 1500);
      const k = Key('prefs667');
      await t.pumpWidget(lotdApp(
        RepaintBoundary(
          key: k,
          child: Scaffold(body: SafeArea(child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: PrefsOpenOnTab3110(accent: const Color(0xFFC92A12)),
          ))),
        ),
        locale: loc,
        brightness: dark ? Brightness.dark : Brightness.light,
      ));
      await t.runAsync(() async {
        await precacheImage(const AssetImage(kPawMapLogoAsset), t.element(find.byKey(k)));
      });
      await lotdSettle(t);
      expect(t.takeException(), isNull);
      await expectLater(find.byKey(k), matchesGoldenFile('goldens/live667/$name.png'));
      final sw = find.byKey(const ValueKey<String>('live667_waves_switch'));
      expect(t.widget<AppSwitch>(sw).value, isTrue);
      await t.tap(sw);
      await lotdSettle(t);
      expect(OpenOnPrefs3110.friendWaves.value, isFalse);
      expect(GetStorage().read(OpenOnPrefs3110.kFriendWaves), isFalse);
    });
  }
}
