// 667 (PAM, 17/12/2026) — captures de la PawMap refaite, VRAI écran, fausse vue
// Google (voir pawmap667_harness.dart) :
//   PAWMAP667=~/hopetsit-social/preuves/pawmap_667/app \
//     flutter test test/pam667_pawmap_captures_test.dart
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/views/map/widgets/pawmap_chrome667.dart';

import 'pawmap667_harness.dart';

String get _out => Platform.environment['PAWMAP667'] ?? '';

List<Map<String, dynamic>> _members() => [
      benchMember667('s1', 'sitter', 'Nora', -95, -160, premium: true, price: 18),
      benchMember667('l1', 'sitter', 'Léa', 0, -140, verified: true, pawSpot: true, price: 22, photo: 'lea.jpg'),
      benchMember667('w1', 'walker', 'Paul', 88, -150, verified: true, price: 12),
      benchMember667('s2', 'sitter', 'Hugo', 70, -70, verified: true, price: 25),
      benchMember667('w2', 'walker', 'Inès', 8, 196, price: 14),
      benchMember667('o1', 'owner', 'Luna', -5, 120, photo: 'luna.jpg'),
    ];

Map<String, dynamic> _post(String id, String owner, double dx, double dy, String service) {
  final p = benchAt667(dx, dy);
  final d = DateTime.now().add(const Duration(days: 5));
  return <String, dynamic>{
    'id': id,
    'ownerId': 'own-$id',
    'ownerName': owner,
    'serviceTypes': [service],
    'startDate': d.toIso8601String(),
    'endDate': d.add(const Duration(days: 2)).toIso8601String(),
    'location': {'city': 'Paris', 'lat': p.latitude, 'lng': p.longitude},
    'distanceKm': 0.4,
    'budget': 60,
    'currency': 'EUR',
    'createdAt': DateTime.now().toIso8601String(),
  };
}

Map<String, dynamic>? _answers(String path) {
  if (path.contains('/posts/requests/nearby')) {
    return <String, dynamic>{
      'applyMaxKm': 250,
      'posts': [
        _post('p1', 'Camille', -85, -60, 'pet_sitting'),
        _post('p2', 'Samir', 60, 70, 'dog_walking'),
      ],
    };
  }
  Map<String, dynamic> geo(double dx, double dy) {
    final p = benchAt667(dx, dy);
    return {
      'type': 'Point',
      'coordinates': [p.longitude, p.latitude],
    };
  }

  // Comme la maquette : un lieu, un signalement, un PawSpot, ma demande.
  if (path.contains('/map-pois/nearby')) {
    return <String, dynamic>{
      'pois': [
        {'id': 'v1', 'title': 'Clinique', 'category': 'vet', 'location': geo(120, 120)},
      ],
    };
  }
  if (path.contains('/map-reports/nearby')) {
    final now = DateTime.now();
    return <String, dynamic>{
      'reports': [
        {
          'id': 'r1',
          'type': 'hazard',
          'location': geo(78, 52),
          'createdAt': now.subtract(const Duration(hours: 5)).toIso8601String(),
          'expiresAt': now.add(const Duration(hours: 40)).toIso8601String(),
        },
      ],
    };
  }
  if (path.contains('/pawspots/nearby')) {
    final p = benchAt667(-95, 78), g = benchAt667(100, 190);
    return <String, dynamic>{
      'spots': [
        {'id': 'sp1', 'type': 'park', 'name': 'Parc de Passy', 'lat': p.latitude, 'lng': p.longitude},
        {'id': 'sp2', 'type': 'park', 'name': 'Champ-de-Mars', 'lat': g.latitude, 'lng': g.longitude, 'isGolden': true},
      ],
    };
  }
  if (path.endsWith('/posts/my')) {
    return <String, dynamic>{
      'posts': [_post('mine', 'Moi', -85, -45, 'pet_sitting')],
    };
  }
  if (path.contains('/pawsignals0912/posts/')) {
    return <String, dynamic>{
      'candidates': [for (var i = 0; i < 4; i++) {'id': 'c$i'}],
    };
  }
  return null;
}

Future<void> _shoot(WidgetTester tester, String name) async {
  await Bench667.precache(tester, [kRex667, kRexMap667]);
  await Bench667.settle(tester, rounds: 6);
  if (_out.isNotEmpty) await Bench667.shot(tester, '$_out/$name.png');
  expect(tester.takeException(), isNull, reason: name);
}

Future<void> _tap(WidgetTester tester, String key) async {
  await tester.tap(find.byKey(ValueKey<String>(key)).first, warnIfMissed: true);
  await Bench667.settle(tester, rounds: 5);
}

/// Une prestation réservée telle que `GET /walks/pawmap` la renvoie.
Map<String, dynamic> _walk(String id, String pet,
        {bool live = false, bool stale = false, int? endsIn, String? ended}) =>
    <String, dynamic>{
      'bookingId': id,
      'petNames': [pet],
      'eligible': true,
      if (live)
        'walk': {
          'id': 'w-$id',
          'status': 'active',
          'signalStale': stale,
          'expiresAt':
              DateTime.now().add(Duration(minutes: endsIn ?? 170)).toIso8601String(),
        },
      if (ended != null)
        'lastEnded': {'id': 'w-$id', 'status': 'ended', 'endReason': ended},
    };

void main() {
  const roles = ['owner', 'sitter', 'walker'];

  for (final role in roles) {
    for (final night in [false, true]) {
      final String mode = night ? 'nuit' : 'jour';
      testWidgets('PawMap $role, $mode', (tester) async {
        await Bench667(
                role: role, night: night, members: _members(), respond: _answers)
            .pump(tester);
        await _shoot(tester, '${role}_$mode');
        // Barres repliées.
        await _tap(tester, 'pawmap_rail_hide');
        await _tap(tester, 'pawmap_capsule_hide');
        await _shoot(tester, '${role}_${mode}_compact');
        await Bench667.close(tester);
      });

      testWidgets('feuilles $role, $mode', (tester) async {
        await Bench667(
                role: role, night: night, members: _members(), respond: _answers)
            .pump(tester);
        for (final (key, name) in const [
          ('pawmap_rail_more', 'outils'),
          ('pawmap_capsule_more', 'visibilite'),
          ('pawmap_spots_pill', 'pawspots'),
          ('pawmap_audience', 'qui_me_voit'),
          ('capsule_layers', 'ce_que_je_vois'),
          ('pawmap_direct_body', 'en_direct'),
        ]) {
          await _tap(tester, key);
          await _shoot(tester, '${role}_${mode}_f_$name');
          await _tap(tester, 'sheet667_close');
        }
        await Bench667.close(tester);
      });
    }
  }

  testWidgets('téléphone sombre : carte de nuit automatique', (tester) async {
    await Bench667(role: 'walker', darkApp: true, members: _members(), respond: _answers)
        .pump(tester);
    await _shoot(tester, 'auto_sombre');
    await _tap(tester, 'pawmap_header_options');
    await _shoot(tester, 'auto_sombre_options');
    await tester.ensureVisible(
        find.byKey(const ValueKey<String>('dock_night'), skipOffstage: false));
    await Bench667.settle(tester);
    await _shoot(tester, 'auto_sombre_options_bas');
    await _tap(tester, 'dock_night');
    await _shoot(tester, 'auto_sombre_feuille');
    // Forcée en jour, l'app restant sombre.
    await _tap(tester, 'night667_row_day');
    for (var i = 0; i < 6 && find.byKey(const ValueKey<String>('sheet_close')).evaluate().isEmpty; i++) {
      await tester.dragFrom(const Offset(196, 400), const Offset(0, 260));
      await Bench667.settle(tester);
    }
    await _tap(tester, 'sheet_close');
    await _shoot(tester, 'auto_sombre_force_jour');
    await Bench667.close(tester);
  });

  testWidgets('téléphone clair : carte de jour, les trois choix', (tester) async {
    await Bench667(role: 'walker', members: _members(), respond: _answers).pump(tester);
    await _shoot(tester, 'auto_clair');
    await _tap(tester, 'capsule_layers');
    await tester.ensureVisible(find.byKey(const ValueKey<String>('see667_done')));
    await Bench667.settle(tester);
    await _shoot(tester, 'auto_clair_reglage');
    await _tap(tester, 'night667_night');
    await _shoot(tester, 'auto_clair_reglage_nuit');
    await Bench667.close(tester);
  });

  for (final (label, locale) in const [
    ('de', Locale('de', 'DE')),
    ('pl', Locale('pl', 'PL')),
  ]) {
    testWidgets('trois choix à 320, $label', (tester) async {
      await Bench667(
              role: 'owner', size: const Size(320, 640), top: 24, bottom: 0, locale: locale)
          .pump(tester);
      await _tap(tester, 'capsule_layers');
      await tester.ensureVisible(find.byKey(const ValueKey<String>('see667_done')));
      await Bench667.settle(tester);
      await _shoot(tester, 'auto_320_$label');
      await Bench667.close(tester);
    });
  }

  final states = <String, (String, List<Map<String, dynamic>>)>{
    'pret': ('sitter', [_walk('b1', 'Rex')]),
    'deux': ('sitter', [_walk('b1', 'Rex'), _walk('b2', 'Luna')]),
    'en_direct': ('walker', [_walk('b1', 'Rex', live: true)]),
    'signal_perdu': ('sitter', [_walk('b1', 'Rex', live: true, stale: true)]),
    'alerte_20': ('walker', [_walk('b1', 'Rex', live: true, endsIn: 20)]),
    'arret_3h': ('sitter', [_walk('b1', 'Rex', ended: 'inactivity')]),
    'proprio_direct': ('owner', [_walk('b1', 'Rex', live: true)]),
    'proprio_signal': ('owner', [_walk('b1', 'Rex', live: true, stale: true)]),
    'proprio_fin': ('owner', [_walk('b1', 'Rex', ended: 'manual')]),
    'proprio_fin3': ('owner', [_walk('b1', 'Rex', ended: 'inactivity')]),
  };
  states.forEach((name, v) {
    testWidgets('Direct $name', (tester) async {
      final (role, items) = v;
      await Bench667(
        role: role,
        members: _members(),
        respond: (p) => p.endsWith('/walks/pawmap')
            ? <String, dynamic>{'role': role, 'items': items}
            : _answers(p),
      ).pump(tester);
      await _shoot(tester, 'direct_$name');
      await _tap(tester, 'pawmap_direct_body');
      await _shoot(tester, 'direct_${name}_feuille');
      await _tap(tester, 'sheet667_close');
      // Le bouton de la barre : la feuille « Direct · Rôle » de la maquette.
      final id = const {
        'pret': 'booked',
        'deux': 'booked',
        'en_direct': 'booked_live',
        'alerte_20': 'booked_alert',
        'arret_3h': 'booked_auto',
        'proprio_signal': 'owner_live',
      }[name];
      if (id != null) {
        await _tap(tester, 'pawmap_direct_action_$id');
        await _shoot(tester, 'direct_${name}_detail');
      }
      await Bench667.close(tester);
    });
  });

  // ── Ma balade, un ami suivi, réglages, placements ──
  for (final night in [false, true]) {
    final String m = night ? 'nuit' : 'jour';
    testWidgets('ma balade, $m', (tester) async {
      await Bench667(role: 'walker', night: night, members: _members()).pump(tester);
      final live = Get.find<LiveMapService>();
      live.sessionStartedAt.value = DateTime.now().subtract(const Duration(minutes: 11));
      live.liveNow.value = DateTime.now();
      live.myLivePosition.value = kBenchCenter667;
      live.serverConfirmed.value = true;
      live.broadcasting.value = true;
      live.myTrail.assignAll([
        benchAt667(-130, 210),
        benchAt667(-70, 150),
        benchAt667(-40, 90),
        benchAt667(-10, 40),
      ]);
      await _shoot(tester, 'balade_$m');
      live.myFollowers.value = 2;
      await _shoot(tester, 'balade_${m}_suivie');
      await _tap(tester, 'pawmap_direct_body');
      await _shoot(tester, 'balade_${m}_feuille');
      await _tap(tester, 'sheet667_close');
      await _tap(tester, 'pawmap_direct_action_mine');
      await _shoot(tester, 'balade_${m}_arreter');
      await _tap(tester, 'pawmap_stop_live_keep');
      expect(live.broadcasting.value, isTrue, reason: 'continuer ne coupe rien');
      await Bench667.close(tester);
    });

    testWidgets('ami suivi, $m', (tester) async {
      await Bench667(role: 'owner', night: night, members: _members()).pump(tester);
      final live = Get.find<LiveMapService>();
      final p = benchAt667(40, -60);
      live.friendPositions['f1'] = FriendPosition(
        userId: 'f1',
        role: 'walker',
        latitude: p.latitude,
        longitude: p.longitude,
        at: DateTime.now(),
        lastSeenAt: DateTime.now(),
        sharing: true,
        name: 'Léa',
        avatar: 'https://photos.test/lea.jpg',
      );
      await Bench667.settle(tester);
      await _tap(tester, 'pawmap_direct_body');
      await _shoot(tester, 'ami_${m}_feuille');
      await _tap(tester, 'live_sheet_follow_f1');
      await _shoot(tester, 'ami_${m}_fiche_ami');
      await tester.tap(find.textContaining('Suivre la balade').first);
      await Bench667.settle(tester);
      await _shoot(tester, 'ami_${m}_suivi');
      await _tap(tester, 'pawmap_direct_body');
      await _shoot(tester, 'ami_${m}_fiche');
      await Bench667.close(tester);
    });

    testWidgets('réglages et placements, $m', (tester) async {
      await Bench667(role: 'sitter', night: night, members: _members(), respond: _answers)
          .pump(tester);
      await _tap(tester, 'pawmap_rail_more');
      await _tap(tester, 'tools667_customize');
      await _shoot(tester, 'reglage_${m}_gauche');
      await _tap(tester, 'sheet667_close');
      await _tap(tester, 'pawmap_capsule_more');
      await _tap(tester, 'tools667_customize');
      await _shoot(tester, 'reglage_${m}_droite');
      await _tap(tester, 'sheet667_close');
      await _tap(tester, 'pawmap_header_options');
      await _shoot(tester, 'reglage_${m}_options');
      await _tap(tester, 'sheet_close');
      await tester.longPress(find.byKey(const ValueKey<String>('rail_around')));
      await Bench667.settle(tester, rounds: 5);
      await _shoot(tester, 'reglage_${m}_explication');
      await _tap(tester, 'sheet667_close');
      await _tap(tester, 'rail_directions');
      await _shoot(tester, 'reglage_${m}_itineraire');
      await Bench667.close(tester);
    });
  }

  for (final (label, size, top, bottom, locale) in const [
    ('320', Size(320, 640), 24.0, 0.0, Locale('fr', 'FR')),
    ('320x568', Size(320, 568), 20.0, 0.0, Locale('fr', 'FR')),
    ('se375', Size(375, 667), 20.0, 0.0, Locale('fr', 'FR')),
    ('360_48', Size(360, 740), 30.0, 48.0, Locale('fr', 'FR')),
    ('allemand_393', Size(393, 852), 47.0, 34.0, Locale('de', 'DE')),
    ('allemand_320', Size(320, 640), 24.0, 0.0, Locale('de', 'DE')),
    ('polonais_320', Size(320, 640), 24.0, 0.0, Locale('pl', 'PL')),
    ('japonais_393', Size(393, 852), 47.0, 34.0, Locale('ja', 'JP')),
    ('tablette', Size(820, 1180), 24.0, 20.0, Locale('fr', 'FR')),
  ]) {
    testWidgets('taille $label', (tester) async {
      for (final role in ['owner', 'sitter']) {
        await Bench667(
          role: role,
          size: size,
          top: top,
          bottom: bottom,
          locale: locale,
          members: _members(),
          respond: _answers,
        ).pump(tester);
        await _shoot(tester, 'taille_${label}_$role');
        if (role == 'owner') {
          await _tap(tester, 'pawmap_rail_more');
          await _shoot(tester, 'taille_${label}_outils');
        }
        await Bench667.close(tester);
      }
    });
  }
}
