// 655 (PAM, audit 19 de ZOE) — PawMap du gardien / promeneur : la demande dit
// ce qu'IL reçoit (« Tu reçois 120 € »), jamais le minimum du marché.
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/utils/from_rate620.dart';

void main() {
  setUpAll(() {
    Get.testMode = true;
    Get.addTranslations(<String, Map<String, String>>{'fr_FR': cand655I18n['fr']!});
    Get.locale = const Locale('fr', 'FR');
  });
  tearDown(MyGain655.reset);

  test('réponse « son tarif » du serveur : Tu reçois 120 € (tarif × quantité, sans commission)', () {
    final e = PricingEstimate620.tryParse(<String, dynamic>{
      'indicative': false, 'quantity': 4, 'unit': 'day', 'unitRate': 30,
      'unitTotal': 120, 'commission': 24, 'ownerTotal': 144, 'currency': 'EUR', 'rateSource': 'daily',
    })!;
    expect(myGainText655(e), 'Tu reçois ${CurrencyHelper.formatCompact('EUR', 120)}');
    expect(myGainPin655(e), CurrencyHelper.formatCompact('EUR', 120));
    MyGain655.seed('p1', e);
    expect(MyGain655.peek('p1'), same(e));
    expect(MyGain655.asked('p1'), isTrue);
    expect(MyGain655.asked('p2'), isFalse);
  });

  test('sans gain : rien (jamais un prix inventé)', () {
    expect(myGainText655(null), '');
    expect(myGainPin655(null), '');
  });

  test('9 langues : « Tu reçois » et « Demandes près de moi (N) »', () {
    for (final l in cand655I18n.keys) {
      expect(cand655I18n[l]!['pawmap655_you_get'], contains('{price}'), reason: l);
      expect(cand655I18n[l]!['pawmap655_requests_near'], contains('{n}'), reason: l);
    }
  });
}
