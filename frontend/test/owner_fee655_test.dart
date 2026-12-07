// 655 (PAM, audit 12 de ZOE) — « un seul prix partout » : celui qui paie voit
// les tarifs frais compris (taux du serveur, sinon règle Top 15 % / 20 %) ;
// un gardien / promeneur voit le brut (ce qu'un prestataire reçoit).
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/localization/v565/dates620_i18n.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/owner_fee655.dart';
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:flutter/widgets.dart';

String _eur(double v) => CurrencyHelper.formatCompact('EUR', v);

void main() {
  setUpAll(() {
    Get.testMode = true;
    Get.addTranslations(<String, Map<String, String>>{'fr_FR': {...dates620I18n['fr']!, ...cand655I18n['fr']!}});
    Get.locale = const Locale('fr', 'FR');
  });
  tearDown(resetOwnerFees655);

  test('qui paie : propriétaire ou invité ; jamais gardien / promeneur', () {
    expect(viewerPays655('owner'), isTrue);
    expect(viewerPays655(''), isTrue);
    expect(viewerPays655('sitter'), isFalse);
    expect(viewerPays655('walker'), isFalse);
  });

  test('règle du serveur tant qu\'il n\'a pas répondu, puis son taux', () {
    expect(ownerFeeFor655('x', isTop: false), 0.20);
    expect(ownerFeeFor655('x', isTop: true), 0.15);
    ownerFees655['x'] = 0.15;
    expect(ownerFeeFor655('x', isTop: false), 0.15);
  });

  test('tarifs du gardien : 30 €/jour → 36 €/jour frais compris, lignes comprises', () {
    const raw = PawProviderRates(currency: 'EUR', role: 'sitter', daily: 30, hourly: 10);
    expect(raw.feesIncluded, isFalse);
    expect(raw.fromLabel, startsWith(_eur(30)));
    final shown = raw.withOwnerFee(0.20);
    expect(shown.feesIncluded, isTrue);
    expect(shown.fromLabel, startsWith(_eur(36)));
    expect(shown.lines.map((l) => l.value), contains(CurrencyHelper.format('EUR', 12)));
    expect(shown.lines.map((l) => l.value), contains(CurrencyHelper.format('EUR', 36)));
    // Top : 15 %.
    expect(raw.withOwnerFee(0.15).fromLabel, startsWith(_eur(34.5)));
    // un taux absurde n'est jamais appliqué
    expect(raw.withOwnerFee(1.5).feesIncluded, isFalse);
  });

  test('promeneur : 15 € / 30 min → 18 €', () {
    const raw = PawProviderRates(currency: 'EUR', role: 'walker', halfHour: 15);
    expect(raw.withOwnerFee(0.2).fromLabel, startsWith(_eur(18)));
  });

  test('clé fees655_included dans les 9 langues', () {
    for (final l in const ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      expect(cand655I18n[l]!['fees655_included'], isNotEmpty, reason: l);
    }
  });
}
