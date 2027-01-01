// 677 (PAM, lot A) — finitions vues en fabriquant la vidéo du 676 : dates de « Publier » jamais coupées, icône de
// l'animal, couleur de « Paiement réussi », jour de la remise, carte du code chez le prestataire, dernier soir d'une
// garde 8 h → 20 h. À lancer aussi avec TZ=America/Chicago | Europe/Paris | Asia/Tokyo | Pacific/Honolulu.
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/pam672_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/handover/send_code672.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart' show BookingInfoRow;
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/payment/widgets/payment_ui_kit.dart' show PayNextSteps;
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart' show ProfilePrimaryButton;
import 'package:hopetsit/widgets/cand_banner655.dart' show OwnerReach655;
import 'package:hopetsit/widgets/todo_card661.dart' show candStillUseful676;

import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';
import 'plain_dates677.dart';

final int _y = DateTime.now().year;

/// Textes d'une case (les icônes sont aussi des RichText : on les saute).
List<RenderParagraph> _texts(WidgetTester t, String key) => <RenderParagraph>[
      for (final Element e in find.descendant(of: lKey(key), matching: find.byType(RichText, skipOffstage: false), skipOffstage: false).evaluate())
        if (RegExp(r'[\p{L}\d…]', unicode: true).hasMatch((e.widget as RichText).text.toPlainText())) e.renderObject! as RenderParagraph,
    ];

/// Nombre de lignes : on revient à gauche = ligne suivante (une ligne qui mêle deux polices a deux hauteurs).
int _lines(RenderParagraph p) {
  int n = 1;
  double right = double.negativeInfinity;
  for (final TextBox b in p.getBoxesForSelection(TextSelection(baseOffset: 0, extentOffset: p.text.toPlainText().length))) {
    if (b.left < right - 1) n++;
    right = b.right;
  }
  return n;
}

/// Les cases de date tiennent chacune sur une ligne, sans rien de coupé.
void _whole(WidgetTester t, String key, String why) {
  final List<RenderParagraph> l = _texts(t, key);
  expect(l, isNotEmpty, reason: why);
  for (final RenderParagraph p in l) {
    final String s = p.text.toPlainText();
    expect(p.didExceedMaxLines, isFalse, reason: '$why : « $s » a sa fin coupée');
    expect(_lines(p), 1, reason: '$why : « $s » sur plusieurs lignes');
    // Jamais réduit au point de ne plus se lire (plancher de l'app : 78 %).
    final double shown = p.localToGlobal(Offset(p.size.width, 0)).dx - p.localToGlobal(Offset.zero).dx;
    expect(shown / p.size.width, greaterThan(0.77), reason: '$why : « $s » trop réduit');
  }
}

Future<void> _publish(WidgetTester t, Fmt f, DateTime a, DateTime b, {bool approx = false}) async {
  await t.runAsync(() => bSetUp('owner'));
  lotdResponder = (r) => lServe(r);
  await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'), f, frames: 10);
  lCtrl.startDate.value = a;
  lCtrl.endDate.value = b;
  if (approx) lCtrl.selectDateMode(DateMode620.approx);
  lCtrl.onDatesChanged();
  await bSettle(t, frames: 2);
  await t.ensureVisible(lKey(approx ? 'dates620_approx_start' : 'dem661_day_start'));
  await bSettle(t, frames: 2);
  await t.drag(find.byType(Scrollable).first, const Offset(0, 120), warnIfMissed: false);
  await bSettle(t, frames: 2);
}

Future<void> _close(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 31));
}

Map<String, dynamic> _b({String service = 'pet_sitting', Map<String, dynamic> over = const <String, dynamic>{}}) => <String, dynamic>{
      ...sBooking(kBookId),
      'serviceType': service, 'date': '$_y-06-10T00:00:00.000Z', 'startDate': '$_y-06-10T00:00:00.000Z', 'endDate': '$_y-06-13T00:00:00.000Z', 'serviceDay': '$_y-06-10', 'endDay': '$_y-06-13',
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'},
      (service == 'dog_walking' ? 'walker' : 'sitter'): <String, dynamic>{'id': kPeerId, 'name': 'Léa Bernard', 'currency': 'EUR'},
      'providerRole': service == 'dog_walking' ? 'walker' : 'sitter',
      ...over,
    };

Future<void> _paid(WidgetTester t, String role, Map<String, dynamic> b, {Fmt f = const Fmt('x', w: 375, h: 1150), bool ok = true}) async {
  await t.runAsync(() => bSetUp(role));
  lotdResponder = (_) => Map<String, dynamic>.of(bEmpty);
  await bPumpPushed(t, PaymentResultScreen(isSuccess: ok, amount: 108, currency: 'EUR', transactionId: 'DEMO', booking: BookingModel.fromJson(b)), f);
}

ChatMessage _card({required bool mine, String step = 'pickup', String pet = ''}) => ChatMessage(
      id: 'm_$step$mine$pet', senderId: 'o-1', senderName: 'Camille', senderImage: '', message: '', timestamp: DateTime.now(), isFromCurrentUser: mine, senderRole: 'owner', type: 'handover_code',
      metadata: <String, dynamic>{'bookingId': kBookId, 'step': step, 'code': '5228', 'status': 'active', 'providerName': 'Paul', 'petName': pet, 'providerRole': 'sitter'},
    );

const List<String> _langs = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];

void main() {
  setUpAll(bSetUpAll);
  tearDown(bTearDown);

  group('1. « Publier une demande » : une date n\'est jamais coupée', () {
    final DateTime a = DateTime(2027, 1, 1), b = DateTime(2027, 1, 4); // l'exemple de la vidéo
    final DateTime la = DateTime(2027, 9, 22), lb = DateTime(2027, 9, 29); // mercredi, septembre : les plus longues
    for (final String lang in <String>['fr', 'de', 'pl']) {
      for (final double w in <double>[320, 375, 430]) {
        for (final double x in <double>[1, 1.3, 1.5]) {
          for (final bool dark in <bool>[false, true]) {
            final String n = '1_dates_${lang}_${w.toInt()}_x${x}_${dark ? 'sombre' : 'clair'}';
            testWidgets(n, (t) async {
              await _publish(t, Fmt(n, lang: lang, w: w, h: 640, dark: dark, text: x), a, b);
              await bShot(t, n, f: Fmt(n, lang: lang, w: w, h: 640, dark: dark, text: x));
              _whole(t, 'dem661_day_start', n);
              _whole(t, 'dem661_day_end', n);
              lCtrl.startDate.value = la;
              lCtrl.endDate.value = lb;
              await bSettle(t, frames: 2);
              _whole(t, 'dem661_day_start', '$n, septembre');
              _whole(t, 'dem661_day_end', '$n, septembre');
              expect(t.takeException(), isNull);
              await _close(t);
            });
          }
        }
      }
    }
    for (final String lang in _langs) {
      testWidgets('$lang, 320 et 375, texte ×1,5 et ×1 ; dates approximatives aussi', (t) async {
        for (final (double w, double x) in <(double, double)>[(320, 1.5), (375, 1)]) {
          for (final bool approx in <bool>[false, true]) {
            await _publish(t, Fmt('x', lang: lang, w: w, h: 640, text: x), la, lb, approx: approx);
            for (final String k in approx ? <String>['dates620_approx_start', 'dates620_approx_end'] : <String>['dem661_day_start', 'dem661_day_end']) {
              _whole(t, k, '$lang $w x$x $k');
            }
            expect(t.takeException(), isNull);
            await _close(t);
            await bTearDown();
          }
        }
      });
    }
    testWidgets('rien de choisi : les deux cases restent lisibles et se touchent', (t) async {
      for (final double x in <double>[1, 1.5]) {
        final Fmt f = Fmt('v', w: 320, h: 640, text: x);
        await t.runAsync(() => bSetUp('owner'));
        lotdResponder = (r) => lServe(r);
        await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'), f, frames: 10);
        await t.ensureVisible(lKey('dem661_day_start'));
        await bSettle(t, frames: 2);
        _whole(t, 'dem661_day_start', 'vide x$x');
        _whole(t, 'dem661_day_end', 'vide x$x');
        await bShot(t, '1_dates_vides_x$x', f: f);
        await _close(t);
        await bTearDown();
      }
    });
  });

  group('2. « Mon rendez-vous » : l\'icône de l\'animal', () {
    for (final (String s, IconData want) in <(String, IconData)>[('pet_sitting', Icons.nights_stay_rounded), ('dog_walking', Icons.directions_walk_rounded), ('day_care', Icons.wb_sunny_rounded)]) {
      testWidgets(s, (t) async {
        await t.runAsync(() => bSetUp('owner'));
        final Map<String, dynamic> b = _b(service: s);
        lotdResponder = (r) => r.url.path.endsWith('/bookings/$kBookId') ? <String, dynamic>{'booking': b} : Map<String, dynamic>.of(bEmpty);
        const Fmt f = Fmt('r', w: 375, h: 2000);
        await bPumpPushed(t, BookingAgreementScreen(booking: BookingModel.fromJson(b)), f);
        await bShot(t, '2_rendez_vous_$s', f: f);
        final List<BookingInfoRow> rows = t.widgetList<BookingInfoRow>(find.byType(BookingInfoRow, skipOffstage: false)).toList();
        expect(rows.where((r) => r.icon == Icons.cruelty_free_rounded), isEmpty, reason: 'un lapin');
        expect(rows.singleWhere((r) => r.value == 'Rex').icon, Icons.pets_rounded);
        expect(rows.where((r) => r.icon == Icons.pets_rounded).length, 1, reason: 'la patte : une seule ligne');
        expect(rows.where((r) => r.icon == want).length, 1);
        await _close(t);
      });
    }
  });

  group('3. « Paiement réussi » : la couleur de la personne qui regarde', () {
    for (final String role in <String>['owner', 'sitter', 'walker']) {
      for (final String s in <String>['pet_sitting', 'dog_walking']) {
        testWidgets('$role, $s', (t) async {
          const Fmt f = Fmt('p', w: 375, h: 1150);
          await _paid(t, role, _b(service: s), f: f);
          await bShot(t, '3_paye_${role}_$s', f: f);
          final Color want = AppColors.roleAccent(role);
          expect(t.widget<PayNextSteps>(find.byType(PayNextSteps)).accent, want);
          expect(t.widget<ProfilePrimaryButton>(find.byType(ProfilePrimaryButton)).accent, want);
          final RichText big = t.widgetList<RichText>(find.byType(RichText)).where((r) => r.text.toPlainText().startsWith('108')).first;
          expect(big.text.style?.color, want, reason: 'le montant');
          await _close(t);
        });
      }
    }
  });

  group('4. « Paiement réussi » : jour de la remise sans aide du serveur', () {
    Future<String> line(WidgetTester t, String at, {bool? dayOnly}) async {
      await _paid(t, 'owner', _b(over: <String, dynamic>{'date': at, 'serviceDay': '', 'dayOnly': dayOnly, 'dayOnly661': null}));
      final String s = <String>[for (final RichText w in t.widgetList<RichText>(find.byType(RichText, skipOffstage: false))) slotPlain663(w.text.toPlainText())].singleWhere((String l) => l.startsWith('Remise de l'));
      await _close(t);
      await bTearDown();
      return s;
    }

    final String tz = DateTime(_y, 1, 10).timeZoneName;
    testWidgets('minuit UTC pile = un jour seul : le 10, partout (fuseau $tz)', (t) async {
      expect(await line(t, '$_y-01-10T00:00:00.000Z'), 'Remise de l\'animal le 10 janv.');
    });
    testWidgets('une vraie heure reste à l\'heure du téléphone ; le serveur tranche s\'il parle (fuseau $tz)', (t) async {
      for (final (String at, bool? d) in <(String, bool?)>[('$_y-01-10T18:30:00.000Z', null), ('$_y-01-10T00:00:00.000Z', false)]) {
        expect(await line(t, at, dayOnly: d), 'Remise de l\'animal le ${DateTime.parse(at).toLocal().day} janv.');
      }
    });
  });

  group('5. Carte du code sans nom d\'animal', () {
    testWidgets('gardien : phrase neutre ; propriétaire : « ton animal » ; avec un nom : le nom', (t) async {
      for (final bool dark in <bool>[false, true]) {
        final Fmt f = Fmt('c', w: 375, h: 1150, dark: dark);
        await t.runAsync(() => bSetUp('sitter'));
        await bPump(
            t,
            Scaffold(
                body: SafeArea(
                    child: Column(children: <Widget>[
              HandoverCodeCard672(message: _card(mine: false), accent: AppColors.sitterAccent),
              HandoverCodeCard672(message: _card(mine: false, step: 'return'), accent: AppColors.sitterAccent),
              HandoverCodeCard672(message: _card(mine: false, pet: 'Rex'), accent: AppColors.sitterAccent),
              HandoverCodeCard672(message: _card(mine: true), accent: AppColors.ownerAccent),
            ]))),
            f);
        await bShot(t, '5_carte_code_${dark ? 'sombre' : 'clair'}', f: f);
        expect(find.text('Pour la remise de l’animal'), findsOneWidget);
        expect(find.text('Pour le retour de l’animal'), findsOneWidget);
        expect(find.text('Pour la remise de Rex'), findsOneWidget);
        expect(find.text('Pour la remise de ton animal'), findsOneWidget); // le propriétaire
        await _close(t);
        await bTearDown();
      }
    });
    test('les 2 clés existent dans les 9 langues, sans jeton ni possessif', () {
      final Map<String, Map<String, String>> all = AppTranslations().keys;
      for (final String l in _langs) {
        for (final String k in <String>['send677_card_pickup_any', 'send677_card_return_any']) {
          final String v = pam672I18n[l]?[k] ?? '';
          expect(v, isNotEmpty, reason: '$l $k');
          expect(v, isNot(contains('{')), reason: '$l $k');
          expect(RegExp(r'\b(ton|your|tu|dein|tuo|teu|twoje)\b', caseSensitive: false).hasMatch(v), isFalse, reason: '$l $v');
          expect(all.values.any((Map<String, String> m) => m[k] == v), isTrue, reason: '$l $k chargée par l\'app');
        }
      }
    });
  });

  group('6. Dernier soir d\'une garde : même règle que le serveur (finishedStay676)', () {
    final DateTime s = DateTime(2027, 3, 8, 8), e = DateTime(2027, 3, 10, 20);
    ApplicationModel a(DateTime? s, DateTime? e, {bool? dayOnly = false, String day = '', String endDay = ''}) => ApplicationModel.fromJson(<String, dynamic>{
          'id': 'c1', 'status': 'pending', 'dayOnly': dayOnly, 'serviceDay': day, 'endDay': endDay,
          'startDate': s?.toUtc().toIso8601String(), 'endDate': e?.toUtc().toIso8601String(),
        });
    bool ok(ApplicationModel x, DateTime now) => candStillUseful676(x, now: now);
    test('8 h → 20 h remplies par l\'app : toute la journée compte, puis c\'est fini', () {
      for (final bool days in <bool>[true, false]) {
        final ApplicationModel x = a(s, e, day: days ? '2027-03-08' : '', endDay: days ? '2027-03-10' : '');
        expect(ok(x, DateTime(2027, 3, 10, 19, 59)), isTrue);
        expect(ok(x, DateTime(2027, 3, 10, 20, 1)), isTrue, reason: '20 h 01, jours=$days');
        expect(ok(x, DateTime(2027, 3, 10, 23, 59)), isTrue, reason: '23 h 59, jours=$days');
        expect(ok(x, DateTime(2027, 3, 11, 0, 1)), isFalse, reason: 'le lendemain, jours=$days');
      }
    });
    test('une heure choisie : l\'instant de fin fait foi', () {
      for (final (DateTime, DateTime) x in <(DateTime, DateTime)>[(DateTime(2027, 3, 8, 9), e), (s, DateTime(2027, 3, 10, 18)), (s, DateTime(2027, 3, 10, 20, 15))]) {
        final ApplicationModel m = a(x.$1, x.$2, day: '2027-03-08', endDay: '2027-03-10');
        expect(ok(m, x.$2.subtract(const Duration(minutes: 1))), isTrue);
        expect(ok(m, x.$2), isFalse, reason: 'fin = maintenant : fini, comme le serveur');
      }
    });
    test('fin absente ou pas après le début : le jour entier ; sans date : toujours utile', () {
      expect(ok(a(s, null, day: '2027-03-08'), DateTime(2027, 3, 8, 23)), isTrue);
      expect(ok(a(s, null, day: '2027-03-08'), DateTime(2027, 3, 9, 1)), isFalse);
      expect(ok(a(s, s, day: '2027-03-08', endDay: '2027-03-08'), DateTime(2027, 3, 8, 23)), isTrue);
      expect(ok(a(null, null), DateTime(2030)), isTrue);
    });
    test('soir sans marqueur ni jour écrit : le jour du téléphone, pas le jour UTC', () {
      final ApplicationModel x = a(DateTime(2027, 3, 8, 10, 30), DateTime(2027, 3, 10, 23, 30), dayOnly: null);
      expect(ok(x, DateTime(2027, 3, 10, 23, 45)), isTrue);
      expect(ok(x, DateTime(2027, 3, 11, 0, 30)), isFalse);
    });
    test('« dates à prévoir » : jamais finie', () {
      bool open(String mode) => OwnerReach655.fromPost(<String, dynamic>{'id': 'p', 'status': 'open', 'dateMode': mode, 'startDate': '2026-01-01T00:00:00.000Z', 'endDate': '2026-01-02T00:00:00.000Z', 'dayOnly': true})!.open;
      expect(open('tbd'), isTrue);
      expect(open('exact'), isFalse);
    });
  });
}
