// 667 — B. « Alors, cette rencontre ? » (propriétaire) : total exact du
// serveur, récapitulatif de paiement EXISTANT, les actions secondaires,
// report, arrêt des rappels, réseau coupé, réservation déjà payée.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/meet667/book_now667.dart';
import 'package:hopetsit/views/meet667/meet_after667.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

ChatContext0812 ctx(String state, {bool owner = true, bool booking = false, bool application = true}) =>
    ChatContext0812.tryParse(<String, dynamic>{
      'context': bContext(state: state, owner: owner, startDay: sDay(5), booking: booking, application: application),
    })!;

Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 5);
}

const MeetAfterScreen667 screen = MeetAfterScreen667(
  conversationId: kConvId,
  peer: MeetPeer667(name: 'Léa Bernard', id: kPeerId, role: 'sitter'),
);

void main() {
  setUpAll(bSetUpAll);
  setUp(() => funnelSink654 = (_, __) {});
  tearDown(() async {
    funnelSink654 = null;
    MeetAfterScreen667.summaryOverride = null;
    await bTearDown();
  });

  group('chemin de réservation (pur)', () {
    test('jamais un nouveau paiement inventé', () {
      expect(bookPath667(ctx('booking_waiting_payment', booking: true), null), BookPath667.pay);
      expect(bookPath667(ctx('application_waiting_owner'), null), BookPath667.candidates);
      expect(bookPath667(ctx('booking_waiting_provider', booking: true), null), BookPath667.none);
      expect(bookPath667(ctx('booking_paid', booking: true), null), BookPath667.none);
      expect(bookPath667(ctx('booking_done', booking: true), null, peerRole: 'sitter'), BookPath667.profile);
      expect(bookPath667(ctx('application_waiting_owner', owner: false), null, peerRole: 'owner'), BookPath667.none);
      expect(bookPath667(null, null, peerRole: 'walker'), BookPath667.profile);
      expect(bookPath667(null, null), BookPath667.none);
    });
  });

  Future<void> open(WidgetTester t, {Map<String, dynamic>? meet, String state = 'application_waiting_owner', Map<String, dynamic> Function(String, String)? more, Fmt f = const Fmt('haut', h: 1700)}) async {
    await t.runAsync(() => bSetUp('owner'));
    sServe(
      owner: true,
      state: state,
      more: more,
      meet: meet ?? bMeet(startAt: sAt(-1, 18), status: 'ACCEPTED', after: true),
    );
    await bPumpPushed(t, screen, f, frames: 14);
  }

  testWidgets('prix, frais et total du serveur ; les six actions', (t) async {
    await open(t);
    expect(find.text('Alors, cette rencontre ?'), findsOneWidget);
    expect(find.text('Tu souhaites confier Rex à Léa ?'), findsOneWidget);
    expect(t.widget<Text>(k('meet667_price')).data!.replaceAll(' ', ' ').replaceAll(' ', ' '), '112,00 €');
    expect(t.widget<Text>(k('meet667_fee')).data!.replaceAll(' ', ' ').replaceAll(' ', ' '), '22,40 €');
    expect(t.widget<Text>(k('meet667_total')).data!.replaceAll(' ', ' ').replaceAll(' ', ' '), '134,40 €');
    for (final String a in <String>['dates', 'price', 'chat', 'others', 'postponed', 'stop']) {
      expect(k('meet667_a_$a'), findsOneWidget, reason: a);
    }
  });

  testWidgets('« Continuer ma réservation » ouvre le récapitulatif existant, sans rien débiter', (t) async {
    await open(t);
    await tapAt(t, k('meet667_continue'));
    expect(find.byKey(const Key('pay661_recap')), findsOneWidget);
    expect(find.byKey(const Key('pay661_total_row')), findsOneWidget);
    expect(find.byKey(const Key('why667_link')), findsOneWidget);
    expect(lotdRequests.where((r) => r.method == 'POST' && (r.path.contains('pay') || r.path.contains('respond'))), isEmpty);
  });

  testWidgets('« Reportée » envoie `postponed`, une seule fois au double appui', (t) async {
    int n = 0;
    String sent = '';
    await open(t, more: (String p, String m) {
      if (m == 'POST' && p.endsWith('/outcome')) {
        n++;
        return <String, dynamic>{'meet': bMeet(startAt: sAt(-1, 18), status: 'NO_SHOW', outcome: 'postponed')};
      }
      return <String, dynamic>{};
    });
    await tapAt(t, k('meet667_a_postponed'));
    expect(k('meet667_post_move'), findsOneWidget);
    expect(k('meet667_post_not'), findsOneWidget);
    await t.tap(k('meet667_post_move'));
    await t.tap(k('meet667_post_move'), warnIfMissed: false);
    await bSettle(t, frames: 5);
    sent = lotdRequests.lastWhere((r) => r.path.endsWith('/outcome')).body!['outcome'] as String;
    expect(n, 1);
    expect(sent, 'postponed');
  });

  testWidgets('« Je ne souhaite pas continuer » : confirmation, puis `stop`', (t) async {
    await open(t, more: (String p, String m) => m == 'POST' && p.endsWith('/outcome')
        ? <String, dynamic>{'meet': bMeet(startAt: sAt(-1, 18), status: 'COMPLETED', outcome: 'stop')}
        : <String, dynamic>{});
    await tapAt(t, k('meet667_a_stop'));
    expect(find.text('Ne pas continuer ?'), findsOneWidget);
    expect(lotdRequests.where((r) => r.path.endsWith('/outcome')), isEmpty);
    await t.tap(find.text('Arrêter les rappels'));
    await bSettle(t, frames: 5);
    expect(lotdRequests.lastWhere((r) => r.path.endsWith('/outcome')).body!['outcome'], 'stop');
  });

  testWidgets('déjà payé : plus de bouton de paiement ni de rappel', (t) async {
    await open(t, state: 'booking_paid');
    expect(find.text('C\'est réservé !'), findsOneWidget);
    expect(k('meet667_continue'), findsNothing);
    expect(k('meet667_after_booking'), findsOneWidget);
    expect(k('meet667_a_stop'), findsNothing);
  });

  testWidgets('en attente de paiement : le détail de la réservation fait foi', (t) async {
    MeetAfterScreen667.summaryOverride = (_) async => <String, dynamic>{
          'bookingId': kBookId, 'agreedPrice': 90, 'serviceFee': 18, 'serviceFeePercent': 20, 'total': 108, 'currency': 'EUR',
        };
    await open(t, state: 'booking_waiting_payment');
    expect(k('meet667_continue'), findsOneWidget);
  });

  testWidgets('réseau coupé : message et « Réessayer », jamais un écran vide', (t) async {
    await t.runAsync(() => bSetUp('owner'));
    sServe(owner: true);
    PreMeetStore667.getOverride = (String p) async =>
        p == '/status' ? <String, dynamic>{'enabled': true} : throw NetworkUnreachableException('hors ligne');
    await bPumpPushed(t, screen, kClair, frames: 10);
    expect(k('meet667_after_retry'), findsOneWidget);
    expect(find.text('Impossible de charger pour le moment. Vérifie ta connexion.'), findsOneWidget);
    PreMeetStore667.getOverride = null;
    sServe(owner: true, meet: bMeet(startAt: sAt(-1, 18), status: 'ACCEPTED', after: true));
    await t.tap(k('meet667_after_retry'));
    await bSettle(t, frames: 8);
    expect(k('meet667_continue'), findsOneWidget);
  });
}
