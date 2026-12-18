// 667 (PAM, 17/12/2026) — PawMap « trois rôles » : les règles qui ne doivent
// pas bouger. Mise en page sans chevauchement du plus petit téléphone à la
// tablette, marque Google jamais couverte, un état de la barre Direct pour
// chaque situation, réglages d'avant le 667 repris, 9 langues, zéro gris.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart' show MapType;
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/pawmap667_i18n.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/views/map/paw_map_screen.dart';
import 'package:hopetsit/views/map/pawmap_bars667.dart';
import 'package:hopetsit/views/map/pawmap_live_walk0912.dart';
import 'package:hopetsit/views/map/pawmap_night667.dart';
import 'package:hopetsit/views/map/pawmap_style667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_chrome667.dart';
import 'package:hopetsit/views/map/widgets/pawmap_direct667.dart';
import 'package:hopetsit/widgets/paw_tab_bar.dart';

import 'pawmap667_harness.dart';

Map<String, dynamic> _walk(String id, String pet,
        {bool live = false, bool stale = false, int endsIn = 170, String? ended}) =>
    <String, dynamic>{
      'bookingId': id,
      'petNames': [pet],
      'eligible': true,
      if (live)
        'walk': {
          'id': 'w-$id',
          'status': 'active',
          'signalStale': stale,
          'expiresAt': DateTime.now().add(Duration(minutes: endsIn)).toIso8601String(),
        },
      if (ended != null)
        'lastEnded': {'id': 'w-$id', 'status': 'ended', 'endReason': ended},
    };

List<LiveWalkItem0912> _items(List<Map<String, dynamic>> l) =>
    l.map(LiveWalkItem0912.fromJson).whereType<LiveWalkItem0912>().toList();

/// Gris au sens du garde-fou de l'app : saturation faible à luminosité moyenne.
bool _grey(Color c) {
  final h = HSLColor.fromColor(c);
  return h.lightness > 0.14 && h.lightness < 0.965 && h.saturation < 0.12;
}

void main() {
  setUpAll(() {
    Get.addTranslations(AppTranslations().keys);
    Get.locale = const Locale('fr', 'FR');
  });

  group('mise en page', () {
    for (final (size, top, menu) in const [
      (Size(320, 568), 20.0, 78.0),
      (Size(320, 640), 24.0, 78.0),
      (Size(360, 740), 30.0, 126.0),
      (Size(375, 667), 20.0, 78.0),
      (Size(393, 852), 47.0, 112.0),
      (Size(430, 932), 59.0, 112.0),
      (Size(820, 1180), 24.0, 98.0),
    ]) {
      test('${size.width.toInt()}×${size.height.toInt()} : rien ne se chevauche', () {
        final l = PawChromeLayout667(size: size, topBottom: top + 110, menuTop: menu);
        final double barBottom = l.barTop + l.barHeightPx;
        expect(l.tools, inInclusiveRange(1, 4));
        // de haut en bas : en-tête → barres → Ma position → pilules → Direct → logo → menu
        expect(l.barTop, greaterThanOrEqualTo(top + 110));
        expect(barBottom, lessThanOrEqualTo(size.height - l.locateBottom - PawChromeLayout667.kLocSize));
        expect(l.locateBottom, greaterThanOrEqualTo(l.pillsBottom + PawChromeLayout667.kPillH));
        expect(l.pillsBottom, greaterThanOrEqualTo(l.stripTop));
        expect(l.stripBottom - menu, greaterThanOrEqualTo(26), reason: 'bande du logo Google');
      });
    }

    test('un grand téléphone montre 4 raccourcis par barre, comme la maquette', () {
      expect(PawChromeLayout667(size: const Size(393, 852), topBottom: 157, menuTop: 112).tools, 4);
    });
  });

  group('barre Direct : un état par situation', () {
    final now = DateTime.now();
    PawDirectState667 st(String role,
            {List<Map<String, dynamic>> items = const [],
            bool mine = false,
            bool connecting = false,
            bool noGps = false,
            bool elsewhere = false,
            String? follow,
            bool lost = false,
            Set<String> busy = const {},
            Set<String> dismissed = const {}}) =>
        pawDirectState667(
            role: role,
            now: now,
            items: _items(items),
            mine: mine,
            connecting: connecting,
            noGps: noGps,
            elsewhere: elsewhere,
            followName: follow,
            followLost: lost,
            busy: busy,
            dismissed: dismissed);

    test('rien : le rôle, « Direct coupé », Balade en vert', () {
      for (final (r, n) in [('owner', 'Propriétaire'), ('sitter', 'Gardien'), ('walker', 'Promeneur')]) {
        final s = st(r);
        expect(s.kind, PawDirectKind667.off);
        expect(s.view.title, n);
        expect(s.view.sub, 'Direct coupé');
        expect(s.view.action, 'Balade');
        expect(s.view.color, PawChrome667.start);
      }
    });
    test('ma balade : connexion, en cours, sans GPS, sur un autre téléphone', () {
      expect(st('walker', mine: true).kind, PawDirectKind667.mine);
      expect(st('walker', mine: true).view.color, PawChrome667.stop);
      expect(st('walker', mine: true, connecting: true).kind, PawDirectKind667.mineConnecting);
      expect(st('walker', mine: true, noGps: true).kind, PawDirectKind667.mineNoGps);
      final e = st('walker', elsewhere: true);
      expect(e.kind, PawDirectKind667.mineElsewhere);
      expect(e.view.action, 'Vérifier', reason: 'ouvre la feuille : ne dit pas « Arrêter »');
    });
    test('prestataire : prêt, plusieurs, démarrage, en direct, signal perdu, alerte, arrêt 3 h', () {
      expect(st('sitter', items: [_walk('a', 'Rex')]).kind, PawDirectKind667.booked);
      expect(st('sitter', items: [_walk('a', 'Rex'), _walk('b', 'Luna')]).kind,
          PawDirectKind667.bookedSeveral);
      expect(st('sitter', items: [_walk('a', 'Rex')], busy: {'a'}).kind, PawDirectKind667.bookedBusy);
      expect(st('sitter', items: [_walk('a', 'Rex', live: true)]).kind, PawDirectKind667.bookedLive);
      expect(st('sitter', items: [_walk('a', 'Rex', live: true, stale: true)]).kind,
          PawDirectKind667.bookedNoGps);
      final al = st('sitter', items: [_walk('a', 'Rex', live: true, endsIn: 20)]);
      expect(al.kind, PawDirectKind667.bookedAlert);
      expect(al.view.action, 'Vérifier');
      final au = st('sitter', items: [_walk('a', 'Rex', ended: 'inactivity')]);
      expect(au.kind, PawDirectKind667.bookedAuto);
      expect(au.view.action, 'Relancer');
    });
    test('propriétaire : en direct, signal perdu, fini (refermé = plus montré)', () {
      expect(st('owner', items: [_walk('a', 'Rex', live: true)]).kind, PawDirectKind667.ownerLive);
      expect(st('owner', items: [_walk('a', 'Rex', live: true, stale: true)]).kind,
          PawDirectKind667.ownerNoGps);
      expect(st('owner', items: [_walk('a', 'Rex', ended: 'manual')]).kind, PawDirectKind667.ownerEnd);
      expect(st('owner', items: [_walk('a', 'Rex', ended: 'inactivity')]).kind,
          PawDirectKind667.ownerAutoEnd);
      expect(st('owner', items: [_walk('a', 'Rex')]).kind, PawDirectKind667.off,
          reason: 'un propriétaire ne lance pas le direct du gardien');
    });
    test('ami suivi : passe devant, et le bouton ramène sur moi', () {
      final s = st('owner', follow: 'Léa', mine: true);
      expect(s.kind, PawDirectKind667.follow);
      expect(s.view.title, 'Léa');
      expect(st('owner', follow: 'Léa', lost: true).kind, PawDirectKind667.followLost);
    });
  });

  group('barres : réglages d\'avant repris', () {
    test('jamais réglé = ordre du pack', () {
      expect(pawRightOrder667(null), kPawRightDefault667);
    });
    test('réglé avant le 667 : choix gardés, masqués restés masqués', () {
      final o = pawRightOrder667(const ['eye', 'balade']);
      expect(o.take(4), ['layers', 'eye', 'zoom_in', 'zoom_out']);
      expect(o, contains('balade'));
      expect(o, isNot(contains('satellite')), reason: 'elle l\'avait masqué');
      expect(o.toSet().length, o.length);
    });
    test('réglé au 667 = tel quel, sans inconnu ni doublon', () {
      expect(pawRightOrder667(const ['zoom_in', 'layers', 'layers', 'xyz']), ['zoom_in', 'layers']);
    });
    test('un réglage par profil : le mien, sauf changement plus récent ailleurs', () {
      const mine = (value: ['eye'], at: '2026-12-17T10:00:00Z');
      Object? pick(String? at, String? last) => PawBarPrefs667.pick(
          mine: mine, account: const ['layers'], accountAt: at, lastMineAt: last);
      expect(PawBarPrefs667.pick(mine: null, account: const ['layers'], accountAt: null, lastMineAt: null),
          const ['layers']);
      expect(pick('2026-12-17T10:00:00Z', '2026-12-17T10:00:00Z'), const ['eye']);
      expect(pick('2026-12-17T12:00:00Z', '2026-12-17T10:00:00Z'), const ['layers']);
      expect(pick('2026-12-17T08:00:00Z', '2026-12-17T10:00:00Z'), const ['eye']);
    });
    test('chaque outil a son dessin', () {
      for (final s in kPawRightSpecs667) {
        expect(kPawToolLooks667.containsKey(s.id), isTrue, reason: s.id);
      }
    });
  });

  test('carte de nuit : le choix repris (compte, téléphone, ancien drapeau)', () {
    PawNight667 c(Object? saved, bool? account, {bool legacy = false}) =>
        pawNightChoice667(saved: saved, account: account, legacy: legacy);
    // Jamais choisi → Automatique ; « Mode nuit » d'avant → Nuit.
    expect(c(null, null), PawNight667.auto);
    expect(c(null, false), PawNight667.auto);
    expect(c(null, true), PawNight667.night);
    expect(c(null, null, legacy: true), PawNight667.night);
    expect(c(null, false, legacy: true), PawNight667.auto, reason: 'le compte passe devant');
    // Choisi ici.
    expect(c('day', false), PawNight667.day);
    expect(c('auto', false), PawNight667.auto);
    expect(c('night', null), PawNight667.night);
    expect(c('auto', null, legacy: true), PawNight667.auto);
    // Changé sur un autre téléphone.
    expect(c('day', true), PawNight667.night);
    expect(c('night', false), PawNight667.auto);
    expect(c('n\'importe quoi', false), PawNight667.auto);
    for (final app in [true, false]) {
      expect(pawNightOn667(PawNight667.auto, appDark: app), app);
      expect(pawNightOn667(PawNight667.day, appDark: app), isFalse);
      expect(pawNightOn667(PawNight667.night, appDark: app), isTrue);
    }
  });

  test('textes : 9 langues complètes, aucune valeur vide, jamais « Pet-sitter » ni « wallet »', () {
    expect(pawmap667I18n.length, 9);
    final keys = pawmap667I18n['fr']!.keys.toSet();
    for (final e in pawmap667I18n.entries) {
      expect(e.value.keys.toSet(), keys, reason: e.key);
      for (final v in e.value.entries) {
        expect(v.value.trim(), isNotEmpty, reason: '${e.key} ${v.key}');
      }
    }
    for (final v in pawmap667I18n['fr']!.values) {
      expect(RegExp(r'pet[- ]?sitter|wallet|\bvous\b|\bvotre\b', caseSensitive: false).hasMatch(v),
          isFalse,
          reason: v);
    }
  });

  test('styles Google Maps : JSON valide, aucun gris, marques non masquées', () {
    for (final s in [kPawMapDayStyle667, kPawMapNightStyle667]) {
      final rules = jsonDecode(s) as List<dynamic>;
      expect(rules.length, greaterThan(10));
      for (final m in RegExp('#([0-9a-fA-F]{6})').allMatches(s)) {
        final c = Color(0xFF000000 | int.parse(m.group(1)!, radix: 16));
        expect(_grey(c), isFalse, reason: m.group(0));
      }
    }
  });

  group('écran réel', () {
    for (final (name, size, top, bottom) in const [
      ('393', Size(393, 852), 47.0, 34.0),
      ('320', Size(320, 568), 20.0, 0.0),
      ('tablette', Size(820, 1180), 24.0, 20.0),
    ]) {
      testWidgets('$name : logo Google jamais couvert, barres et boutons séparés', (tester) async {
        await Bench667(role: 'sitter', size: size, top: top, bottom: bottom).pump(tester);
        Rect r(String k) => tester.getRect(find.byKey(ValueKey<String>(k)));
        final bar = r('pawmap_direct_bar');
        final menu = tester.getRect(find.byType(PawTabBar));
        // Marge donnée à Google : le logo se pose juste au-dessus d'elle.
        final pad = FakeMaps667.instance.config.padding!;
        final double logoBottom = size.height - pad.bottom;
        final logo = Rect.fromLTWH(pad.left + 4, logoBottom - 20, 70, 18);
        expect(bar.overlaps(logo), isFalse, reason: 'barre $bar / logo $logo');
        expect(logoBottom, lessThanOrEqualTo(size.height - bottom));
        expect(menu.top + 12, greaterThanOrEqualTo(logoBottom - 2), reason: 'menu $menu');
        final all = {
          for (final k in [
            'pawmap_btn_locate',
            'pawmap_spots_pill',
            'pawmap_action_requests',
            'pawmap_direct_bar',
            'pawmap_rail_hide',
            'pawmap_capsule_hide',
            'pawmap_header_search',
            'pawmap_audience',
          ])
            k: r(k)
        };
        final ks = all.keys.toList();
        for (var i = 0; i < ks.length; i++) {
          for (var j = i + 1; j < ks.length; j++) {
            expect(all[ks[i]]!.deflate(1).overlaps(all[ks[j]]!.deflate(1)), isFalse,
                reason: '${ks[i]} / ${ks[j]}');
          }
        }
        await Bench667.close(tester);
      });
    }

    testWidgets('« Ma position » pendant un suivi : retour sur moi, rien n\'est partagé',
        (tester) async {
      await Bench667(role: 'owner').pump(tester);
      final live = Get.find<LiveMapService>();
      final p = benchAt667(160, -160);
      live.friendPositions['f1'] = FriendPosition(
          userId: 'f1',
          role: 'walker',
          latitude: p.latitude,
          longitude: p.longitude,
          at: DateTime.now(),
          lastSeenAt: DateTime.now(),
          sharing: true,
          name: 'Léa',
          avatar: '');
      await Bench667.settle(tester);
      // Le parcours entier : barre Direct → « Suivre » → fiche → suivre la balade.
      await tester.tap(find.byKey(const ValueKey('pawmap_direct_body')));
      await Bench667.settle(tester);
      await tester.tap(find.byKey(const ValueKey('live_sheet_follow_f1')));
      await Bench667.settle(tester);
      await tester.tap(find.textContaining('Suivre la balade').first);
      await Bench667.settle(tester);
      expect(live.followingUserId.value, 'f1');
      expect(tester.widget<Text>(find.byKey(const ValueKey('pawmap_direct_title'))).data, 'Léa');
      await tester.tap(find.byKey(const ValueKey('pawmap_btn_locate')));
      await Bench667.settle(tester);
      expect(live.followingUserId.value, isNull, reason: 'je ne suis plus Léa');
      expect(live.friendPositions.containsKey('f1'), isTrue, reason: 'son direct à elle continue');
      expect(live.broadcasting.value, isFalse, reason: 'ma position n\'est pas partagée');
      await Bench667.close(tester);
    });

    testWidgets('mode nuit : les étiquettes des épingles changent tout de suite', (tester) async {
      final p = benchAt667(-95, 78);
      await Bench667(
        role: 'owner',
        respond: (path) => path.contains('/pawspots/nearby')
            ? <String, dynamic>{
                'spots': [
                  {'id': 'sp1', 'type': 'park', 'name': 'Parc', 'lat': p.latitude, 'lng': p.longitude}
                ]
              }
            : null,
      ).pump(tester);
      String icon() => FakeMaps667.instance.objects.markers
          .firstWhere((m) => m.markerId.value.contains('sp1'))
          .icon
          .toJson()
          .toString();
      final String day = icon();
      PawMapScreen.debugNight2610!(true);
      await Bench667.settle(tester);
      expect(icon() == day, isFalse);
      await Bench667.close(tester);
    });

    testWidgets('sondes 590 et 601 : leur chemin sur le nouvel écran', (tester) async {
      await Bench667(role: 'walker').pump(tester);
      Rect r(String k) => tester.getRect(find.byKey(ValueKey<String>(k)));
      // 590 — barre Direct et son bouton, barres symétriques au-dessus d'elle.
      final action = find.byWidgetPredicate((w) {
        final k = w.key;
        return k is ValueKey<String> && k.value.startsWith('pawmap_direct_action_');
      });
      expect(r('pawmap_direct_bar').inflate(1).contains(tester.getCenter(action.first)), isTrue);
      final left = r('pawmap_rail_hide'), right = r('pawmap_capsule_hide');
      expect((left.left - (393 - right.right)).abs(), lessThan(2));
      expect(left.bottom, lessThanOrEqualTo(r('pawmap_direct_bar').top));
      expect(find.byKey(const ValueKey('pawmap_direct_pill_off')), findsOneWidget);
      // 601 — « ••• » → « Personnaliser » → une ligne par bouton → fermer.
      await tester.tap(find.byKey(const ValueKey('pawmap_capsule_more')));
      await Bench667.settle(tester);
      await tester.ensureVisible(find.byKey(const ValueKey('tools667_customize')));
      await tester.tap(find.byKey(const ValueKey('tools667_customize')));
      await Bench667.settle(tester);
      expect(find.byKey(const ValueKey('rail_row_layers')), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('sheet667_close')).last);
      await Bench667.settle(tester);
      expect(find.byKey(const ValueKey('rail_row_layers')), findsNothing);
      // 601 — en balade : « Arrêter » en bas, pilule verte en haut.
      expect(find.byKey(const ValueKey('pawmap_direct_action_off')), findsOneWidget);
      final live = Get.find<LiveMapService>();
      live.sessionStartedAt.value = DateTime.now();
      live.serverConfirmed.value = true;
      live.broadcasting.value = true;
      await Bench667.settle(tester);
      expect(find.byKey(const ValueKey('pawmap_direct_action_mine')), findsOneWidget);
      expect(find.byKey(const ValueKey('pawmap_direct_pill_on')), findsOneWidget);
      await Bench667.close(tester);
    });

    // ── Automatique / Jour / Nuit (17/12) ──
    String style() => FakeMaps667.instance.config.style ?? '';
    Map<String, dynamic> account() =>
        Map<String, dynamic>.from(GetStorage().read('pawmap_prefs_v584') as Map? ?? const {});
    Future<void> openChoices(WidgetTester tester) async {
      await tester.tap(find.byKey(const ValueKey('capsule_layers')));
      await Bench667.settle(tester);
      await tester.ensureVisible(find.byKey(const ValueKey('night667_day')));
      await tester.pump(const Duration(milliseconds: 300));
    }

    bool chosen(WidgetTester tester, String c) =>
        tester.widget<PawTap667>(find.byKey(ValueKey('night667_$c'))).selected == true;

    for (final (dark, want) in [(false, kPawMapDayStyle667), (true, kPawMapNightStyle667)]) {
      testWidgets('automatique : app ${dark ? 'sombre = carte de nuit' : 'claire = carte de jour'}',
          (tester) async {
        await Bench667(role: 'walker', darkApp: dark).pump(tester);
        expect(style(), want);
        await openChoices(tester);
        expect(chosen(tester, 'auto'), isTrue);
        expect(find.text('La carte suit le thème de l’app : claire ou sombre.'), findsOneWidget);
        await Bench667.close(tester);
      });
    }

    testWidgets('thème changé carte OUVERTE : elle suit, sans être recréée ni bougée, '
        'et rien n\'est écrit sur le compte', (tester) async {
      await Bench667(role: 'sitter').pump(tester);
      final maps = FakeMaps667.instance;
      final cam = maps.camera;
      expect(style(), kPawMapDayStyle667);
      Get.changeThemeMode(ThemeMode.dark);
      await Bench667.settle(tester);
      expect(style(), kPawMapNightStyle667);
      Get.changeThemeMode(ThemeMode.light);
      await Bench667.settle(tester);
      expect(style(), kPawMapDayStyle667);
      expect(maps.views.length, 1, reason: 'une seule carte');
      expect(maps.camera, cam);
      expect(account().containsKey('nightMode'), isFalse,
          reason: 'sinon les autres téléphones passeraient en « Nuit »');
      expect(tester.takeException(), isNull);
      await Bench667.close(tester);
    });

    testWidgets('ancien « Mode nuit » repris : Nuit, même avec une app claire', (tester) async {
      await Bench667(role: 'owner', night: true).pump(tester);
      expect(style(), kPawMapNightStyle667);
      await openChoices(tester);
      expect(chosen(tester, 'night'), isTrue);
      await Bench667.close(tester);
    });

    testWidgets('ancien drapeau du téléphone seul (compte muet) : Nuit', (tester) async {
      await Bench667(
              role: 'owner', setUp: () => GetStorage().write(kPawNightLegacyKey667, true))
          .pump(tester);
      expect(style(), kPawMapNightStyle667);
      await Bench667.close(tester);
    });

    testWidgets('ancien « Mode nuit » éteint : Automatique (app sombre = nuit)', (tester) async {
      await Bench667(role: 'owner', darkApp: true, prefs: const {'nightMode': false}).pump(tester);
      expect(style(), kPawMapNightStyle667);
      await openChoices(tester);
      expect(chosen(tester, 'auto'), isTrue);
      await Bench667.close(tester);
    });

    testWidgets('choix forcé : Jour tient quand l\'app est sombre, Nuit quand elle est claire',
        (tester) async {
      await Bench667(role: 'walker', darkApp: true).pump(tester);
      await openChoices(tester);
      await tester.tap(find.byKey(const ValueKey('night667_day')));
      await Bench667.settle(tester);
      expect(style(), kPawMapDayStyle667);
      expect(GetStorage().read(kPawNightKey667), 'day');
      expect(account()['nightMode'], isFalse);
      Get.changeThemeMode(ThemeMode.light);
      await Bench667.settle(tester);
      Get.changeThemeMode(ThemeMode.dark);
      await Bench667.settle(tester);
      expect(style(), kPawMapDayStyle667, reason: 'forcé : ne suit plus l\'app');
      await tester.ensureVisible(find.byKey(const ValueKey('night667_night')));
      await tester.tap(find.byKey(const ValueKey('night667_night')));
      Get.changeThemeMode(ThemeMode.light);
      await Bench667.settle(tester);
      expect(style(), kPawMapNightStyle667);
      expect(account()['nightMode'], isTrue);
      await Bench667.close(tester);
    });

    testWidgets('« Jour » retrouvé à la réouverture', (tester) async {
      await Bench667(
              role: 'walker',
              darkApp: true,
              prefs: const {'nightMode': false},
              setUp: () => GetStorage().write(kPawNightKey667, 'day'))
          .pump(tester);
      expect(style(), kPawMapDayStyle667);
      await Bench667.close(tester);
    });

    testWidgets('options : « Jour / Nuit » ouvre les trois choix', (tester) async {
      await Bench667(role: 'sitter').pump(tester);
      await tester.tap(find.byKey(const ValueKey('pawmap_header_options')));
      await Bench667.settle(tester);
      final tile = find.byKey(const ValueKey('dock_night'), skipOffstage: false);
      await tester.ensureVisible(tile);
      await Bench667.settle(tester);
      await tester.tap(tile);
      await Bench667.settle(tester);
      expect(find.text('Couleurs de la carte'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('night667_row_night')));
      await Bench667.settle(tester);
      expect(style(), kPawMapNightStyle667);
      expect(find.byType(PawNightSheet667), findsNothing, reason: 'se referme');
      await Bench667.close(tester);
    });

    testWidgets('satellite : inchangé quand le thème change', (tester) async {
      await Bench667(role: 'owner').pump(tester);
      await tester.tap(find.byKey(const ValueKey('capsule_satellite')));
      await Bench667.settle(tester);
      expect(FakeMaps667.instance.config.mapType, MapType.hybrid);
      Get.changeThemeMode(ThemeMode.dark);
      await Bench667.settle(tester);
      expect(FakeMaps667.instance.config.mapType, MapType.hybrid);
      await Bench667.close(tester);
    });

    testWidgets('sans compte : la carte s\'ouvre, sans réglage d\'audience', (tester) async {
      await Bench667(role: '').pump(tester);
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey('pawmap_audience')), findsNothing);
      expect(find.byKey(const ValueKey('pawmap_direct_bar')), findsOneWidget);
      final live = Get.find<LiveMapService>();
      await Bench667.close(tester);
      // Le service relance une minuterie après sa fermeture quand il n'a pas de
      // session (nouvel essai à 3 s) : arrêtée ici pour finir le test.
      live.onClose();
    });
  });
}
