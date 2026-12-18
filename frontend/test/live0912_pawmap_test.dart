// 09/12 (lot H) — bouton du DIRECT d'une promenade sur la PawMap
// (`views/map/pawmap_live_walk0912.dart`).
//
// États vérifiés : « Lancer le direct » → chargement DANS le bouton → « En
// direct » + « Arrêter le direct » → « Direct arrêté après 3 h sans activité »
// + « Relancer » ; propriétaire : « Voir le direct » puis état de fin clair.
// Plus : nom de l'animal quand plusieurs dossiers sont ouverts, « Position
// indisponible », 9 langues à 320 pt sans débordement, et le widget branché
// qui lit GET /walks/pawmap.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/views/map/pawmap_live_walk0912.dart';

import 'lotd_harness.dart';

LiveWalkItem0912 _item({
  String id = 'b1',
  List<String> pets = const <String>['Rex'],
  LiveWalkState0912? walk,
  LiveWalkState0912? lastEnded,
  bool eligible = true,
}) =>
    LiveWalkItem0912(
        bookingId: id, petNames: pets, walk: walk, lastEnded: lastEnded, eligible: eligible);

LiveWalkState0912 _live({bool stale = false, DateTime? expiresAt}) => LiveWalkState0912(
    id: 'w1', status: 'active', signalStale: stale, expiresAt: expiresAt);

const LiveWalkState0912 _endedInactive =
    LiveWalkState0912(id: 'w0', status: 'ended', endReason: 'inactivity');
const LiveWalkState0912 _endedManual =
    LiveWalkState0912(id: 'w0', status: 'ended', endReason: 'manual');

Widget _host(Widget child) => Scaffold(body: Center(child: child));

void main() {
  group('rendu', _render);
  group('branché', _connected);
}

void _render() {
  setUp(() async => lotdSetUp(role: 'walker'));

  testWidgets('prestataire : « Lancer le direct » appelle le démarrage de LA promenade',
      (tester) async {
    lotdPhone(tester);
    final started = <String>[];
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'walker',
      items: <LiveWalkItem0912>[_item()],
      onStart: (i) => started.add(i.bookingId),
    ))));
    await lotdSettle(tester);
    expect(find.text('Lancer le direct'), findsOneWidget);
    await tester.tap(find.text('Lancer le direct'));
    await lotdSettle(tester);
    expect(started, <String>['b1']);
  });

  testWidgets('prestataire : chargement DANS le bouton, libellé conservé, pas de double envoi',
      (tester) async {
    lotdPhone(tester);
    final started = <String>[];
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'walker',
      items: <LiveWalkItem0912>[_item()],
      busy: const <String>{'b1'},
      onStart: (i) => started.add(i.bookingId),
    ))));
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Lancer le direct'), findsOneWidget);
    expect(
      find.descendant(
          of: find.byKey(const ValueKey<String>('live0912_start_b1')),
          matching: find.byType(CircularProgressIndicator)),
      findsOneWidget,
    );
    await tester.tap(find.text('Lancer le direct'));
    await tester.pump(const Duration(milliseconds: 100));
    expect(started, isEmpty);
  });

  testWidgets('prestataire : « En direct » + « Arrêter le direct » ; « Position indisponible »',
      (tester) async {
    lotdPhone(tester);
    final stopped = <String>[];
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'walker',
      items: <LiveWalkItem0912>[_item(walk: _live(stale: true))],
      onStop: (i) => stopped.add(i.walk!.id),
    ))));
    await lotdSettle(tester);
    expect(find.text('En direct · Rex'), findsOneWidget);
    expect(find.textContaining('Position indisponible'), findsOneWidget);
    expect(find.text('Lancer le direct'), findsNothing);
    await tester.tap(find.text('Arrêter le direct'));
    await lotdSettle(tester);
    expect(stopped, <String>['w1']);
  });

  testWidgets('prestataire : 20 min avant l\'arrêt automatique → avertissement + reprise explicite',
      (tester) async {
    lotdPhone(tester);
    final now = DateTime.utc(2026, 12, 9, 12);
    final resumed = <String>[];
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'walker',
      now: now,
      items: <LiveWalkItem0912>[
        _item(walk: _live(expiresAt: now.add(const Duration(minutes: 20)))),
      ],
      onResume: (i) => resumed.add(i.walk!.id),
    ))));
    await lotdSettle(tester);
    expect(find.text('Sans déplacement, le direct s’arrête dans 20 min'), findsOneWidget);
    await tester.tap(find.text('Je suis toujours en promenade'));
    await lotdSettle(tester);
    expect(resumed, <String>['w1']);
  });

  testWidgets('prestataire : arrêté après 3 h sans activité → message + « Relancer le direct »',
      (tester) async {
    lotdPhone(tester);
    final started = <String>[];
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'sitter',
      items: <LiveWalkItem0912>[_item(lastEnded: _endedInactive)],
      onStart: (i) => started.add(i.bookingId),
    ))));
    await lotdSettle(tester);
    expect(find.text('Direct arrêté après 3 h sans activité'), findsOneWidget);
    await tester.tap(find.text('Relancer le direct'));
    await lotdSettle(tester);
    expect(started, <String>['b1']);
  });

  testWidgets('prestataire : plusieurs dossiers ouverts → le nom de l\'animal dans chaque bouton',
      (tester) async {
    lotdPhone(tester);
    final started = <String>[];
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'walker',
      items: <LiveWalkItem0912>[
        _item(id: 'b1', pets: const <String>['Rex']),
        _item(id: 'b2', pets: const <String>['Luna']),
      ],
      onStart: (i) => started.add(i.bookingId),
    ))));
    await lotdSettle(tester);
    expect(find.text('Lancer le direct · Rex'), findsOneWidget);
    expect(find.text('Lancer le direct · Luna'), findsOneWidget);
    await tester.tap(find.text('Lancer le direct · Luna'));
    await lotdSettle(tester);
    expect(started, <String>['b2']);
  });

  testWidgets('propriétaire : « Voir le direct » pendant la diffusion', (tester) async {
    lotdPhone(tester);
    final watched = <String>[];
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'owner',
      items: <LiveWalkItem0912>[_item(walk: _live())],
      onWatch: (i) => watched.add(i.bookingId),
    ))));
    await lotdSettle(tester);
    expect(find.text('Rex est en direct'), findsOneWidget);
    expect(find.text('Lancer le direct'), findsNothing);
    expect(find.text('Arrêter le direct'), findsNothing);
    await tester.tap(find.text('Voir le direct'));
    await lotdSettle(tester);
    expect(watched, <String>['b1']);
  });

  testWidgets('propriétaire : fin claire (3 h sans activité / terminé), refermable', (tester) async {
    lotdPhone(tester);
    final closed = <String>[];
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'owner',
      items: <LiveWalkItem0912>[
        _item(id: 'b1', lastEnded: _endedInactive),
        _item(id: 'b2', pets: const <String>['Luna'], lastEnded: _endedManual),
      ],
      onDismiss: (i) => closed.add(i.bookingId),
    ))));
    await lotdSettle(tester);
    expect(find.text('Direct arrêté après 3 h sans activité'), findsOneWidget);
    expect(find.text('Le direct est terminé'), findsOneWidget);
    expect(find.text('Voir le direct'), findsNothing);
    await tester.tap(find.byKey(const ValueKey<String>('live0912_close_b1')));
    await lotdSettle(tester);
    expect(closed, <String>['b1']);
    // Refermé → plus affiché.
    await tester.pumpWidget(lotdApp(_host(PawMapLiveWalkCard0912(
      role: 'owner',
      items: <LiveWalkItem0912>[_item(id: 'b1', lastEnded: _endedInactive)],
      dismissed: const <String>{'b1'},
    ))));
    await lotdSettle(tester);
    expect(find.text('Direct arrêté après 3 h sans activité'), findsNothing);
  });

  testWidgets('9 langues, 320 pt, carte entre les barres : aucun débordement', (tester) async {
    for (final loc in const <Locale>[
      Locale('fr', 'FR'), Locale('en', 'US'), Locale('es', 'ES'), Locale('de', 'DE'),
      Locale('it', 'IT'), Locale('pt', 'PT'), Locale('ko', 'KR'), Locale('ja', 'JP'),
      Locale('pl', 'PL'),
    ]) {
      lotdPhone(tester, width: 320, height: 700);
      final now = DateTime.utc(2026, 12, 9, 12);
      await tester.pumpWidget(lotdApp(
        _host(SingleChildScrollView(
          child: Column(children: <Widget>[
            PawMapLiveWalkCard0912(role: 'walker', now: now, items: <LiveWalkItem0912>[
              _item(id: 'b1', pets: const <String>['Rex'],
                  walk: _live(stale: true, expiresAt: now.add(const Duration(minutes: 10)))),
              _item(id: 'b2', pets: const <String>['Luna'], lastEnded: _endedInactive),
              _item(id: 'b3', pets: const <String>['Maximilian']),
            ]),
            PawMapLiveWalkCard0912(role: 'owner', items: <LiveWalkItem0912>[
              _item(id: 'b4', walk: _live(stale: true)),
              _item(id: 'b5', lastEnded: _endedInactive),
            ]),
          ]),
        )),
        locale: loc,
      ));
      await lotdSettle(tester);
      expect(tester.takeException(), isNull, reason: 'débordement en ${loc.languageCode}');
      expect(find.textContaining('live0912_'), findsNothing,
          reason: 'clé brute en ${loc.languageCode}');
    }
  });

}

void _connected() {
  // ⚠️ lotdSetUp (E/S réelles) DOIT rester dans setUp : appelé dans le corps
  // d'un testWidgets (zone fake-async), il ne rend jamais la main → test bloqué.
  setUp(() async => lotdSetUp(role: 'owner'));
  // Le contrôleur est permanent (minuterie de 60 s) : toujours le détruire.
  tearDown(() {
    if (Get.isRegistered<LiveWalk0912Controller>()) {
      Get.delete<LiveWalk0912Controller>(force: true);
    }
  });

  testWidgets('widget branché : lit GET /walks/pawmap et affiche « Voir le direct » (propriétaire)',
      (tester) async {
    lotdPhone(tester);
    lotdResponder = (http.Request req) {
      if (req.url.path.endsWith('/walks/pawmap')) {
        return <String, dynamic>{
          'role': 'owner',
          'items': <dynamic>[
            <String, dynamic>{
              'bookingId': 'b9',
              'petNames': <String>['Rex'],
              'eligible': true,
              'walk': <String, dynamic>{'id': 'w9', 'status': 'active', 'signalStale': false},
              'lastEnded': null,
            },
          ],
        };
      }
      return <String, dynamic>{};
    };
    await tester.pumpWidget(lotdApp(_host(const PawMapLiveWalk0912(role: 'owner'))));
    await lotdSettle(tester, frames: 6);
    expect(lotdRequests.any((r) => r.path.endsWith('/walks/pawmap')), isTrue);
    expect(find.text('Voir le direct'), findsOneWidget);
    // Invité : rien.
    await tester.pumpWidget(lotdApp(_host(const PawMapLiveWalk0912(role: ''))));
    await lotdSettle(tester);
    expect(find.text('Voir le direct'), findsNothing);
    await tester.pumpWidget(const SizedBox.shrink());
    Get.delete<LiveWalk0912Controller>(force: true);
    await tester.pump();
  });
}
