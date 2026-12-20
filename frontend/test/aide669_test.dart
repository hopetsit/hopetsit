// 669 (19/12/2026) — bouton « Aide » du chat, message de l'équipe, « Demander le code » (cas d'Alex), pop-up de l'admin,
// et les erreurs du journal. Vrais widgets, serveur fictif.
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/localization/v565/help669_i18n.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/services/app_popup669.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/session_id667.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_help669.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/map/widgets/pawmap_announcement.dart';
import 'package:hopetsit/views/pet_owner/booking-application/owner_booking_detail_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking-application/sitter_booking_detail_screen.dart';
import 'package:hopetsit/widgets/top_sitter_card.dart';

import 'lotd_harness.dart';

const List<Locale> _langs = <Locale>[
  Locale('fr', 'FR'), Locale('en', 'US'), Locale('es', 'ES'), Locale('de', 'DE'), Locale('it', 'IT'),
  Locale('pt', 'PT'), Locale('ko', 'KR'), Locale('ja', 'JP'), Locale('pl', 'PL'),
];
String _fr(String k) => help669I18n['fr']![k]!;

Future<void> _screen(WidgetTester t, {double w = 375, double h = 812, String role = 'sitter'}) async {
  t.view.physicalSize = Size(w, h);
  t.view.devicePixelRatio = 1;
  addTearDown(t.view.reset);
  await t.runAsync(() => lotdSetUp(role: role));
}

Future<void> _run(WidgetTester t, {int n = 8}) async {
  for (int i = 0; i < n; i++) {
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 10)));
    await t.pump(const Duration(milliseconds: 120));
  }
}

BookingModel _booking() => BookingModel.fromJson(<String, dynamic>{
      'id': '6b22f842be301bfde0b05437', 'status': 'paid', 'paymentStatus': 'paid', 'confirmationStatus': 'awaiting_start',
      'serviceType': 'house_sitting', 'startDate': '2026-12-18T16:00:00.000Z', 'endDate': '2026-12-20T16:00:00.000Z',
      'owner': <String, dynamic>{'id': 'o1', 'name': 'Craig Parsons'}, 'sitter': <String, dynamic>{'id': 's1', 'name': 'Alex W'},
      'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'p1', 'petName': 'Finn'}],
    });

String _jwt(String role) =>
    'a.${base64Url.encode(utf8.encode(jsonEncode(<String, String>{'id': 'a' * 24, 'role': role}))).replaceAll('=', '')}.c';

void main() {
  setUpAll(() => initializeDateFormatting());
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  test('9 langues, mêmes clés, aucune vide', () {
    expect(help669I18n.length, 9);
    for (final MapEntry<String, Map<String, String>> e in help669I18n.entries) {
      expect(e.value.keys.toSet(), help669I18n['fr']!.keys.toSet(), reason: e.key);
      expect(e.value.values.every((String v) => v.trim().isNotEmpty), isTrue, reason: e.key);
    }
  });

  testWidgets('aide : un seul envoi malgré deux appuis, la note part, la réponse s\'affiche', (WidgetTester t) async {
    await _screen(t);
    await t.pumpWidget(lotdApp(Scaffold(body: Center(child: ChatHelpButton669(conversationId: 'c1', theme: ChatRoleTheme.forRole('sitter'))))));
    await _run(t);
    await t.tap(find.byKey(const ValueKey<String>('help669_button')));
    await _run(t);
    await t.tap(find.byKey(const ValueKey<String>('help670_code')));
    await _run(t);
    await t.enterText(find.byKey(const ValueKey<String>('help669_note')), ' Le code ');
    await t.tap(find.byKey(const ValueKey<String>('help669_send')));
    await t.tap(find.byKey(const ValueKey<String>('help669_send')), warnIfMissed: false);
    await _run(t);
    final List<LotdRequest> sent = lotdRequests.where((LotdRequest r) => r.path.endsWith('/conversations/c1/help669')).toList();
    expect(sent, hasLength(1));
    expect(sent.first.body, <String, dynamic>{'note': 'Le code', 'topic': 'code'});
    expect(find.text(_fr('help669_ok')), findsOneWidget);
  });

  testWidgets('aide : boutons au-dessus de la barre Android à 3 boutons, avant et après l\'envoi', (WidgetTester t) async {
    await _screen(t);
    t.view.viewPadding = const FakeViewPadding(bottom: 48);
    t.view.padding = const FakeViewPadding(bottom: 48);
    debugBottomInsetForceAndroid = true;
    addTearDown(() => debugBottomInsetForceAndroid = null);
    await t.pumpWidget(lotdApp(Scaffold(body: ChatHelpButton669(conversationId: 'c1', theme: ChatRoleTheme.forRole('owner')))));
    await _run(t);
    await t.tap(find.byKey(const ValueKey<String>('help669_button')));
    await _run(t);
    await t.tap(find.byKey(const ValueKey<String>('help670_code')));
    await _run(t);
    expect(t.getRect(find.byKey(const ValueKey<String>('help670_back'))).bottom, lessThanOrEqualTo(812 - 48));
    await t.tap(find.byKey(const ValueKey<String>('help669_send')));
    await _run(t);
    expect(t.getRect(find.byKey(const ValueKey<String>('help669_close'))).bottom, lessThanOrEqualTo(812 - 48));
  });

  testWidgets('aide : panne → message clair, la note reste, on peut réessayer', (WidgetTester t) async {
    await _screen(t);
    lotdResponder = (dynamic r) => r.url.path.endsWith('help669') ? <String, dynamic>{'__status': 500, 'error': 'x'} : <String, dynamic>{};
    await t.pumpWidget(lotdApp(Scaffold(body: ChatHelpButton669(conversationId: 'c1', theme: ChatRoleTheme.forRole('owner')))));
    await _run(t);
    await t.tap(find.byKey(const ValueKey<String>('help669_button')));
    await _run(t);
    await t.tap(find.byKey(const ValueKey<String>('help670_code')));
    await _run(t);
    await t.enterText(find.byKey(const ValueKey<String>('help669_note')), 'Le code');
    await t.tap(find.byKey(const ValueKey<String>('help669_send')));
    await _run(t);
    expect(find.byKey(const ValueKey<String>('help669_error')), findsOneWidget);
    expect(find.text('Le code'), findsOneWidget);
  });

  for (final Locale l in _langs) {
    testWidgets('rien ne déborde à 320 px, texte agrandi : ${l.languageCode}', (WidgetTester t) async {
      await _screen(t, w: 320, h: 640);
      Widget big(Widget c) => Builder(
          builder: (BuildContext x) => MediaQuery(data: MediaQuery.of(x).copyWith(textScaler: const TextScaler.linear(1.3)), child: c));
      await t.pumpWidget(lotdApp(big(Scaffold(body: ChatHelpButton669(conversationId: 'c1', theme: ChatRoleTheme.forRole('walker')))), locale: l));
      await _run(t);
      await t.tap(find.byKey(const ValueKey<String>('help669_button')));
      await _run(t);
      expect(find.byKey(const ValueKey<String>('help669_sheet')), findsOneWidget);
      expect(t.takeException(), isNull);
      await t.pumpWidget(lotdApp(
          big(Scaffold(body: Align(alignment: Alignment.bottomCenter, child: HandoverActionSheet(isPickup: true, accent: const Color(0xFF2563EB), booking: _booking(), petName: 'Finn', callName: 'Craig', role: 'sitter')))),
          locale: l));
      await _run(t);
      expect(find.byKey(const ValueKey<String>('code669_ask')), findsOneWidget);
      expect(t.takeException(), isNull);
    });
  }

  testWidgets('cas d\'Alex : « Demander le code » appelle la bonne route, une fois', (WidgetTester t) async {
    await _screen(t);
    await t.pumpWidget(lotdApp(Scaffold(
        body: Align(alignment: Alignment.bottomCenter, child: HandoverActionSheet(isPickup: true, accent: const Color(0xFF2563EB), booking: _booking(), petName: 'Finn', callName: 'Craig', role: 'sitter')))));
    await _run(t);
    final Finder ask = find.byKey(const ValueKey<String>('code669_ask'));
    await t.ensureVisible(ask);
    await t.pump();
    await t.tap(ask);
    await t.tap(ask, warnIfMissed: false);
    await _run(t);
    expect(lotdRequests.where((LotdRequest r) => r.path.endsWith('/bookings/6b22f842be301bfde0b05437/ask-code669')), hasLength(1));
    expect(find.text(_fr('code669_sent').replaceAll('{name}', 'Craig')), findsOneWidget);
    expect(ask, findsNothing);
  });

  for (final String conf in <String>['awaiting_start', 'in_progress', 'awaiting_confirmation']) {
    testWidgets('page « Détails » du propriétaire, $conf : le code y est quand il sert', (WidgetTester t) async {
      await _screen(t, role: 'owner', w: 320, h: 640);
      final DateTime start = DateTime.now().toUtc().add(const Duration(minutes: 20));
      final Map<String, dynamic> j = <String, dynamic>{
        'id': '6b22f842be301bfde0b05437', 'status': 'paid', 'paymentStatus': 'paid', 'confirmationStatus': conf, 'serviceType': 'house_sitting',
        'startDate': start.toIso8601String(), 'endDate': start.add(const Duration(days: 2)).toIso8601String(), 'handoverCode': '4821',
        'owner': <String, dynamic>{'id': 'u-test', 'name': 'Craig'}, 'sitter': <String, dynamic>{'id': 's1', 'name': 'Alex'}, 'providerRole': 'sitter',
      };
      lotdResponder = (dynamic r) => r.url.path.endsWith('/bookings/6b22f842be301bfde0b05437') ? <String, dynamic>{'booking': j} : <String, dynamic>{};
      await t.pumpWidget(lotdApp(OwnerBookingDetailScreen(booking: BookingModel.fromJson(j))));
      await _run(t);
      expect(t.takeException(), isNull);
      expect(find.byKey(const ValueKey<String>('owner669_code')), conf == 'awaiting_confirmation' ? findsNothing : findsOneWidget);
    });
  }

  testWidgets('pop-up de l\'admin : demandé pour toute l\'app, dans la langue, montré une seule fois', (WidgetTester t) async {
    await _screen(t);
    lotdResponder = (dynamic r) => r.url.path.endsWith('/app-config/announcements')
        ? <String, dynamic>{'announcements': <Map<String, dynamic>>[<String, dynamic>{'id': 'a1', 'title': 'Neu', 'body': 'Hallo', 'kind': 'info', 'scope': 'app'}]}
        : <String, dynamic>{};
    await t.pumpWidget(lotdApp(const Scaffold(body: SizedBox()), locale: const Locale('de', 'DE')));
    await _run(t);
    AppPopup669.debugReset();
    final Future<void> a = AppPopup669.check();
    await _run(t);
    expect(find.text('Hallo'), findsOneWidget);
    final LotdRequest q = lotdRequests.lastWhere((LotdRequest r) => r.path.endsWith('/app-config/announcements'));
    expect(q.query, <String, String>{'lang': 'de', 'scope': 'app'});
    await t.tap(find.byKey(const ValueKey<String>('pawmap_announce_close')));
    await _run(t);
    await a;
    AppPopup669.debugReset();
    await AppPopup669.check();
    await _run(t);
    expect(find.text('Hallo'), findsNothing);
    expect(GetStorage().read<List<dynamic>>(kPawAnnounceSeenKey), <String>['a1']);
  });

  for (final (Object? answer, bool want) in <(Object?, bool)>[(true, true), (false, false), (null, false)]) {
    testWidgets('rappel « pas de numéro » : le serveur dit $answer → $want, même sans demande', (WidgetTester t) async {
      await _screen(t);
      final List<bool> got = <bool>[];
      await t.pumpWidget(lotdApp(Scaffold(
          body: ChatContextBar0812(
              conversationId: 'c1',
              peerName: 'Léa',
              accent: const Color(0xFF2563EB),
              fetcher: (_) async => <String, dynamic>{'context': null, if (answer != null) 'safeNotice669': answer},
              onSafeNotice: got.add))));
      await _run(t);
      expect(got, <bool>[want]);
    });
  }

  for (final (String slot, String service, String role) in <(String, String, String)>[('10:00', 'dog_walking', 'walker'), ('10:00', 'house_sitting', 'sitter')]) {
    testWidgets('fiche du $role : réservation directe à 10 h → 10 h, jamais 1 h', (WidgetTester t) async {
      await _screen(t, role: role, h: 2400);
      final BookingModel b = BookingModel.fromJson(<String, dynamic>{
        'id': '6b22f842be301bfde0b05437', 'status': 'pending', 'paymentStatus': 'pending', 'serviceType': service, 'providerRole': role,
        'date': '2026-12-23T00:00:00.000Z', 'startDate': '2026-12-23T09:00:00.000Z', 'endDate': '2026-12-23T10:00:00.000Z', 'timeSlot': slot,
        'serviceDay': '2026-12-23', 'endDay': '2026-12-23', if (role == 'walker') 'duration': 60,
        'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille'}, role: <String, dynamic>{'id': 'u-test', 'name': 'Tom'},
      });
      await t.pumpWidget(lotdApp(SitterBookingDetailScreen(booking: b)));
      await _run(t);
      final String all = t.widgetList<RichText>(find.byType(RichText)).map((RichText r) => r.text.toPlainText()).join(' | ').replaceAll('\u00a0', ' ').replaceAll('\u202f', ' ');
      expect(t.takeException(), isNull);
      expect(all, contains('23 déc'));
      expect(all, contains('10 h'));
      expect(all, isNot(contains('1 h–')));
    });
  }

  testWidgets('la PawMap ne prend jamais un message de toute l\'app', (WidgetTester t) async {
    await _screen(t);
    lotdResponder = (dynamic r) => r.url.path.endsWith('/app-config/announcements')
        ? <String, dynamic>{'announcements': <Map<String, dynamic>>[<String, dynamic>{'id': 'a1', 'title': 'x', 'body': 'app', 'scope': 'app'}, <String, dynamic>{'id': 'm1', 'title': 'x', 'body': 'carte'}]}
        : <String, dynamic>{};
    await t.runAsync(() async {
      expect((await fetchUnseenAnnouncement669())?.id, 'm1');
      expect((await fetchUnseenAnnouncement669(scope: 'app'))?.id, 'a1');
    });
  });

  testWidgets('journal : tarifs du gardien jamais demandés avec un compte promeneur', (WidgetTester t) async {
    await _screen(t);
    await t.runAsync(() async {
      await GetStorage().write(StorageKeys.authToken, _jwt('walker'));
      expect(sessionRole669(), 'walker');
      expect(await Get.find<SitterRepository>().getMyRates(), isEmpty);
      expect(lotdRequests.where((LotdRequest r) => r.path.endsWith('/sitters/me/rates')), isEmpty);
      await GetStorage().write(StorageKeys.authToken, _jwt('sitter'));
      await Get.find<SitterRepository>().getMyRates();
      expect(lotdRequests.where((LotdRequest r) => r.path.endsWith('/sitters/me/rates')), hasLength(1));
    });
  });

  testWidgets('journal : carte « Top gardien » fermée pendant le chargement, aucune erreur', (WidgetTester t) async {
    await _screen(t);
    await t.pumpWidget(lotdApp(const Scaffold(body: TopSitterCard())));
    await t.pumpWidget(lotdApp(const Scaffold(body: SizedBox())));
    await _run(t);
    expect(t.takeException(), isNull);
  });
}
