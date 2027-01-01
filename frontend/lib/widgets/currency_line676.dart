// 676 (FLO, décision de Daniel du 01/01/2027) — la ligne qui remplace le menu
// de devise : « Tes tarifs sont en euros, la monnaie du pays où tu travailles. »
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';

/// Phrase de la monnaie des tarifs, dans la langue de l'app. [home] faux : la
/// monnaie n'est pas celle du pays (ou HoPetSit ne gère pas celle du pays), on
/// ne dit que la monnaie. Pure.
String currencyLineText676(String currency, {bool home = true}) {
  final String c = currency.trim().toUpperCase();
  final String code = CurrencyHelper.supportedCurrencies.contains(c) ? c : CurrencyHelper.defaultCurrency;
  return (home ? 'argent676_rates_line' : 'argent676_rates_line_short')
      .tr
      .replaceAll('{cur}', 'argent676_cur_${code.toLowerCase()}'.tr);
}

class CurrencyLine676 extends StatelessWidget {
  const CurrencyLine676({super.key, required this.currency, required this.accent, this.home = true});

  final String currency;
  final Color accent;
  final bool home;

  @override
  Widget build(BuildContext context) => ProfileInfoBanner(
        key: const Key('argent676_currency_line'),
        icon: Icons.payments_outlined,
        text: currencyLineText676(currency, home: home),
        accent: accent,
      );
}
