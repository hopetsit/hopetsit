// 676 (PAM, lot V) — retouches nées de la vidéo : dates courtes de « Mon rendez-vous » et de « Paiement réussi »,
// « Ta conversation est ouverte » sans pronom. Aucune date en dur.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/localization/v565/pay569_i18n.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';
import 'plain_dates677.dart';

final int _y = DateTime.now().year;

Map<String, dynamic> _b(String start, String end, {String? date}) => <String, dynamic>{
      ...sBooking(kBookId),
      'date': date ?? '${start}T00:00:00.000Z', 'startDate': '${start}T00:00:00.000Z', 'endDate': '${end}T00:00:00.000Z', 'serviceDay': start, 'endDay': end,
      'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand'}, 'sitter': <String, dynamic>{'id': kPeerId, 'name': 'Léa Bernard', 'currency': 'EUR'}, 'providerRole': 'sitter',
    };

String _screen(WidgetTester t) => <String>[for (final RichText w in t.widgetList<RichText>(find.byType(RichText, skipOffstage: false))) slotPlain663(w.text.toPlainText())].join('\n');

Future<String> _show(WidgetTester t, Map<String, dynamic> b, String lang, {bool paid = false}) async {
  await t.runAsync(() => bSetUp('owner'));
  lotdResponder = (r) => r.url.path.endsWith('/bookings/$kBookId') ? <String, dynamic>{'booking': b} : Map<String, dynamic>.of(bEmpty);
  final BookingModel m = BookingModel.fromJson(b);
  await bPumpPushed(
      t,
      paid ? PaymentResultScreen(isSuccess: true, amount: 108, currency: 'EUR', transactionId: 'DEMO', booking: m) : BookingAgreementScreen(booking: m),
      Fmt('x', lang: lang, w: 375, h: 2600));
  final Object? e = t.takeException();
  expect(e, isNull);
  final String s = _screen(t);
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 31));
  return s;
}

void main() {
  setUpAll(bSetUpAll);
  tearDown(bTearDown);

  group('« Mon rendez-vous », carte Dates', () {
    for (final (String lang, int y, String want) in <(String, int, String)>[
      ('fr', _y, '10 → 13 juin'), ('de', _y, '10. → 13. Juni'), ('fr', _y + 1, '10 → 13 juin ${_y + 1}'), ('de', _y + 1, '10. → 13. Juni ${_y + 1}'),
    ]) {
      testWidgets('$lang $y : « $want », une seule fois l\'année, plus de « Du … au … »', (t) async {
        final String s = await _show(t, _b('$y-06-10', '$y-06-13'), lang);
        expect(s.split('\n'), contains(want));
        final String first = lang == 'fr' ? '10 juin $y' : '10. Juni $y';
        expect(s, isNot(contains(first)));
        if (y == _y) expect(s, isNot(contains('$want $y')));
      });
    }
    testWidgets('un seul jour : sans l\'année en cours, avec l\'an prochain', (t) async {
      expect((await _show(t, _b('$_y-06-10', '$_y-06-10'), 'fr')).split('\n'), contains('Le 10 juin'));
      await bTearDown();
      expect((await _show(t, _b('${_y + 1}-06-10', '${_y + 1}-06-10'), 'fr')).split('\n'), contains('Le 10 juin ${_y + 1}'));
    });
    testWidgets('le jour du serveur prime toujours sur l\'instant', (t) async {
      final Map<String, dynamic> b = _b('$_y-06-10', '$_y-06-13')..['date'] = '$_y-06-09T23:00:00.000Z'..['startDate'] = '$_y-06-09T23:00:00.000Z';
      expect((await _show(t, b, 'fr')).split('\n'), contains('10 → 13 juin'));
    });
  });

  group('« Paiement réussi »', () {
    for (final (String lang, int y, String want) in <(String, int, String)>[
      ('fr', _y, 'Remise de l\'animal le 14 janv.'), ('de', _y, 'Übergabe des Tieres am 14. Jan.'),
      ('fr', _y + 1, 'Remise de l\'animal le 14 janv. ${_y + 1}.'), ('de', _y + 1, 'Übergabe des Tieres am 14. Jan. ${_y + 1}.'),
    ]) {
      testWidgets('$lang $y : « $want », un seul point ; le reçu garde l\'année', (t) async {
        final String s = await _show(t, _b('$y-01-14', '$y-01-17', date: '$y-01-14T12:00:00.000Z'), lang, paid: true);
        expect(s.split('\n'), contains(want));
        expect(s, isNot(contains('..')));
        expect(s.split('\n').where((String l) => RegExp('^\\d.* $_y\$').hasMatch(l)), isNotEmpty, reason: 'ligne « Date » du reçu');
      });
    }
    // À lancer dans plusieurs fuseaux : TZ=America/Chicago | Europe/Paris | Asia/Tokyo | Pacific/Honolulu.
    Future<String> line(WidgetTester t, Map<String, dynamic> over) async {
      final Map<String, dynamic> b = <String, dynamic>{..._b('$_y-01-10', '$_y-01-13'), ...over};
      return (await _show(t, b, 'fr', paid: true)).split('\n').singleWhere((String l) => l.startsWith('Remise de l'));
    }

    final String tz = DateTime(_y, 1, 10).timeZoneName;
    testWidgets('jour seul du 10 janv., minuit UTC : toujours le 10 (fuseau $tz)', (t) async {
      expect(await line(t, <String, dynamic>{}), 'Remise de l\'animal le 10 janv.');
      await bTearDown();
      // Sans `serviceDay` : le marqueur `dayOnly` du serveur suffit.
      expect(await line(t, <String, dynamic>{'serviceDay': '', 'dayOnly': true}), 'Remise de l\'animal le 10 janv.');
    });
    testWidgets('avec heure : le 10 à 23 h sur place reste le 10 (fuseau $tz)', (t) async {
      final String at = DateTime(_y, 1, 10, 23).toUtc().toIso8601String();
      expect(await line(t, <String, dynamic>{'date': at, 'dayOnly': false, 'dayOnly661': false}), 'Remise de l\'animal le 10 janv.');
      await bTearDown();
      expect(await line(t, <String, dynamic>{'date': at, 'serviceDay': '', 'dayOnly': false, 'dayOnly661': false}), 'Remise de l\'animal le 10 janv.');
    });
    testWidgets('sans jour du serveur : minuit UTC pile = jour seul (677), sinon l\'heure locale (fuseau $tz)', (t) async {
      for (final String at in <String>['$_y-01-10T00:00:00.000Z', '$_y-01-10T18:00:00.000Z']) {
        final int local = at.contains('T00:00:00') ? 10 : DateTime.parse(at).toLocal().day;
        expect(await line(t, <String, dynamic>{'date': at, 'serviceDay': '', 'dayOnly': null, 'dayOnly661': null}), 'Remise de l\'animal le $local janv.');
        await bTearDown();
      }
    });
    test('conversation ouverte : aucun pronom genré', () {
      String c(String l) => pay569I18n[l]!['pay569_step_chat']!;
      expect(pay569I18n.length, 9);
      expect(c('fr'), 'Ta conversation est ouverte.');
      expect(c('es'), 'Tu conversación ya está abierta.');
      for (final String l in pay569I18n.keys) {
        expect(RegExp(r'\b(lui|elle|él|ella|ihm|ihr|ele|ela|nim|nią)\b').hasMatch(c(l)), isFalse, reason: '$l ${c(l)}');
      }
    });
  });
}
