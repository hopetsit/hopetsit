// 667 (PAM, 15/12/2026 — maquettes 08, 09 et 10 validées par Daniel) :
//   · [PayWalletButton667] : le bouton du téléphone, noir, « Payer avec » + la
//     marque (logo Apple / logo Google déjà dans l'app + « Pay »). JAMAIS le
//     montant dessus (règle d'Apple et de Google) : il est écrit juste au-dessus,
//     « Total à payer » ;
//   · [showPaidSheet667] : la fenêtre « Réservation confirmée » après un
//     paiement réussi (même contenu et mêmes boutons qu'avant : le message
//     « Réservation confirmée » et la fiche du rendez-vous).
//
// HABILLAGE SEULEMENT : aucun appel au serveur, aucun montant calculé ici.
import 'package:hopetsit/utils/de_nom667.dart';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pay/pay.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart' show hubPetLine0812;
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart' show hubWhenLabel0812;
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show rdvCodeOpensText661;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/code_soon672.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Bouton du moyen du téléphone. [wallet] : 'apple' | 'google'.
///
/// 667 (BOB, 15/12) — les VRAIS boutons officiels, dessinés par le système
/// (paquet `pay`) : `PKPaymentButton` d'Apple sur iPhone, bouton Google Pay
/// sur Android. Libellé, logo et langue sont ceux du téléphone ; jamais le
/// montant. Ils ne servent QUE de bouton : [onTap] = le chemin d'avant
/// (`method667`), aucun paiement n'est lancé par le paquet lui-même.
class PayWalletButton667 extends StatelessWidget {
  const PayWalletButton667({
    super.key,
    required this.wallet,
    required this.onTap,
    this.busy = false,
  });

  final String wallet;
  final VoidCallback? onTap;
  final bool busy;

  /// Configuration minimale demandée par le bouton Google Pay pour s'afficher
  /// (moyens acceptés : cartes). Elle ne sert qu'au dessin du bouton : le
  /// paiement passe toujours par la page Airwallex (Google Pay dans l'onglet).
  static final PaymentConfiguration _googleButtonConfig = PaymentConfiguration.fromJsonString(
    '{"provider":"google_pay","data":{"environment":"PRODUCTION","apiVersion":2,"apiVersionMinor":0,'
    '"allowedPaymentMethods":[{"type":"CARD","parameters":{"allowedAuthMethods":["PAN_ONLY","CRYPTOGRAM_3DS"],'
    '"allowedCardNetworks":["AMEX","MASTERCARD","VISA"]}}],"merchantInfo":{"merchantName":"HoPetSit"},'
    '"transactionInfo":{"countryCode":"FR","currencyCode":"EUR","totalPriceStatus":"NOT_CURRENTLY_KNOWN"}}}',
  );

  /// Tests (`flutter test`) : pas de vue native ; un aplat neutre à la place.
  static bool get _inTests => !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');

  @override
  Widget build(BuildContext context) {
    final bool apple = wallet == 'apple';
    final bool dark = D667.dark(context);
    final String label = 'pay667_wallet_with'.tr.replaceAll('{brand}', apple ? 'Apple Pay' : 'Google Pay');
    final VoidCallback? tap = busy ? null : onTap;
    Widget button;
    if (busy) {
      button = _plain(
        child: const SizedBox(
          width: 22,
          height: 22,
          child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white),
        ),
      );
    } else if (!_inTests && apple && defaultTargetPlatform == TargetPlatform.iOS) {
      button = RawApplePayButton(
        type: ApplePayButtonType.plain,
        // Fond clair : bouton noir ; fond sombre : bouton blanc (règle Apple).
        style: dark ? ApplePayButtonStyle.white : ApplePayButtonStyle.black,
        cornerRadius: D667.hSheet / 2,
        onPressed: tap,
      );
    } else if (!_inTests && !apple && defaultTargetPlatform == TargetPlatform.android) {
      button = RawGooglePayButton(
        paymentConfiguration: _googleButtonConfig,
        type: GooglePayButtonType.pay,
        theme: dark ? GooglePayButtonTheme.light : GooglePayButtonTheme.dark,
        cornerRadius: (D667.hSheet / 2).round(),
        onPressed: tap,
      );
    } else {
      // Tests, ou plateforme inattendue : un aplat neutre, sans logo de marque.
      button = _plain(
        onTap: tap,
        child: Text(
          apple ? 'Apple Pay' : 'Google Pay',
          style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w600),
        ),
      );
    }
    return Semantics(
      button: true,
      enabled: tap != null,
      label: label,
      child: SizedBox(
        key: const ValueKey<String>('pay667_wallet_native'),
        width: double.infinity,
        height: D667.hSheet,
        child: button,
      ),
    );
  }

  Widget _plain({required Widget child, VoidCallback? onTap}) => Material(
        color: D667.walletButton,
        borderRadius: BorderRadius.circular(D667.hSheet / 2),
        clipBehavior: Clip.antiAlias,
        child: InkWell(onTap: onTap, child: Center(child: child)),
      );
}

/// Fenêtre « Réservation confirmée » (maquette 10), posée sur la fiche du
/// rendez-vous qui vient de s'ouvrir : « Voir le rendez-vous » et la croix la
/// referment (la fiche est dessous). [message] : la phrase d'avant
/// (« On a annoncé la bonne nouvelle à Paul. Tout est dans Réservations. »).
Future<void> showPaidSheet667(BuildContext context, {required BookingModel booking, required String message}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: D667.veilOf(context), // 667 — voile brun
    builder: (BuildContext ctx) => PaidSheet667(booking: booking, message: message),
  );
}

class PaidSheet667 extends StatelessWidget {
  const PaidSheet667({super.key, required this.booking, required this.message});
  final BookingModel booking;
  final String message;

  static const List<Confetti667> _confetti = <Confetti667>[
    Confetti667(0.10, 40, 10, 18, 20, D667.gold),
    Confetti667(0.81, 34, 10, 18, -25, Colors.white),
    Confetti667(0.18, 170, 8, 14, 40, AppColors.sitterAccent),
    Confetti667(0.76, 160, 10, 18, 15, D667.gold),
    Confetti667(0.07, 110, 8, 8, 0, Colors.white),
    Confetti667(0.89, 100, 9, 9, 0, AppColors.walkerAccent),
    Confetti667(0.48, 24, 8, 14, -10, Colors.white),
    Confetti667(0.64, 200, 8, 8, 0, Colors.white),
    Confetti667(0.30, 210, 9, 16, -30, D667.gold),
  ];

  @override
  Widget build(BuildContext context) {
    final BookingModel b = booking;
    final bool walker = (b.providerRole ?? '').toLowerCase() == 'walker' ||
        (b.serviceType ?? '').toLowerCase().contains('walk');
    final Color provider = walker ? AppColors.walkerAccent : AppColors.sitterAccent;
    final String first = b.sitter.name.trim().split(RegExp(r'\s+')).first;
    final String pet = b.petName.trim();
    final String code = rdvCodeOpensText661(b);
    final double total = (b.pricing?.totalPrice ?? b.totalAmount ?? 0).toDouble();
    final String cur = b.pricing?.currency ?? b.sitter.currency;
    final String what = <String>[hubPetLine0812(b), hubWhenLabel0812(b)]
        .where((String x) => x.trim().isNotEmpty)
        .join(' · ');
    return Scope667(
      child: Container(
        key: const ValueKey<String>('pay667_paid_sheet'),
        decoration: BoxDecoration(
          color: D667.page(context),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
        ),
        clipBehavior: Clip.antiAlias,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              // Haut orange : le logo de l'app et la coche verte, confettis.
              Container(
                height: 236,
                decoration: BoxDecoration(
                  gradient: D667.owner.gradient,
                  borderRadius: const BorderRadius.vertical(bottom: Radius.circular(40)),
                ),
                child: Stack(
                  children: <Widget>[
                    const ConfettiField667(items: _confetti),
                    Positioned(
                      top: 12,
                      right: 12,
                      child: RoundButton667(
                        key: const ValueKey<String>('pay667_paid_close'),
                        icon: Icons.close_rounded,
                        accent: AppColors.ownerAccent,
                        background: Colors.white.withValues(alpha: 0.22),
                        foreground: Colors.white,
                        label: MaterialLocalizations.of(context).closeButtonTooltip,
                        onTap: () => Navigator.of(context).maybePop(),
                      ),
                    ),
                    Center(
                      child: SizedBox(
                        width: 150,
                        height: 150,
                        child: Stack(
                          children: <Widget>[
                            Container(
                              width: 150,
                              height: 150,
                              padding: const EdgeInsets.all(11),
                              decoration: BoxDecoration(
                                color: D667.cream,
                                shape: BoxShape.circle,
                                boxShadow: <BoxShadow>[
                                  BoxShadow(color: AppColors.shadow(0.18), blurRadius: 24, offset: const Offset(0, 10)),
                                ],
                              ),
                              child: ClipOval(
                                child: Image.asset('assets/brand/png/logo-mark.png', fit: BoxFit.cover),
                              ),
                            ),
                            Positioned(
                              right: 0,
                              bottom: 6,
                              child: Container(
                                width: 46,
                                height: 46,
                                decoration: BoxDecoration(
                                  color: AppColors.walkerAccent,
                                  shape: BoxShape.circle,
                                  border: Border.all(color: D667.cream, width: 4),
                                ),
                                child: const Icon(Icons.check_rounded, color: Colors.white, size: 26),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 22, 20, 0),
                child: Column(
                  children: <Widget>[
                    DotPill667(
                      label: 'st0912_paid'.tr,
                      accent: AppColors.walkerAccent,
                      icon: Icons.check_rounded,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'pay661_done_title'.tr,
                      textAlign: TextAlign.center,
                      style: T661.title(context, 28, weight: FontWeight.w800),
                    ),
                    const SizedBox(height: 6),
                    Text(message, textAlign: TextAlign.center, style: T661.secondary(context)),
                  ],
                ),
              ),
              // 672 (Daniel, 21/12) — le moment du code : un vrai bloc, au-dessus du récapitulatif.
              if (code.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 18, 18, 0),
                  child: CodeSoon672(
                    key: const ValueKey<String>('pay672_code_soon'),
                    text: code,
                    accent: AppColors.ownerAccent,
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 20, 18, 0),
                child: Card661u(
                  accent: AppColors.ownerAccent,
                  padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
                  child: Row(
                    children: <Widget>[
                      FaceStack667(
                        size: 48,
                        overlap: 14,
                        faces: <Widget>[
                          Face667(
                            name: pet,
                            url: b.pets.isEmpty ? '' : b.pets.first.avatar.url,
                            icon: Icons.pets_rounded,
                            accent: AppColors.ownerAccent,
                            size: 48,
                          ),
                          Face667(name: first, url: b.sitter.avatar.url, accent: provider, size: 48),
                        ],
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: <Widget>[
                            Text(
                              'pay667_with'.tr.nom667('{pet}', pet.isEmpty ? 'bh0812_pet_fallback'.tr : pet)
                                  .replaceAll('{name}', first.isEmpty ? '—' : first),
                              style: T661.title(context, 16),
                            ),
                            if (what.isNotEmpty)
                              Text(what, style: T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 13.5)),
                          ],
                        ),
                      ),
                      if (total > 0) ...<Widget>[
                        const SizedBox(width: 8),
                        Text(
                          CurrencyHelper.format(cur, total),
                          style: T661.title(context, 16, color: D667.accent(context, AppColors.walkerAccent)),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              Padding(
                padding: EdgeInsets.fromLTRB(18, 28, 18, 22 + MediaQuery.paddingOf(context).bottom),
                child: Primary661(
                  key: const ValueKey<String>('pay667_paid_see'),
                  label: 'st0912_cta_see_booking'.tr,
                  trailing: Icons.arrow_forward_rounded,
                  accent: AppColors.ownerAccent,
                  height: D667.hSheet,
                  fontSize: 18,
                  onTap: () => Navigator.of(context).maybePop(),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
