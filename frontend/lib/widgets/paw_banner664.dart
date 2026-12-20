/// 664 — notification reçue app ouverte : titre court, une ligne utile, appui = le bon écran, 5 secondes.
/// 670 — même bandeau que le reste de l'app (hps_banner670) : Rex bleu pour un message, rose pour une nouvelle.
library;

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';

class PawBanner664 {
  PawBanner664._();

  static const Duration life = Duration(seconds: 5);

  /// Affiche la bannière. Faux si aucun écran n'est prêt (l'appelant garde alors la notification du système).
  static bool show({
    required String title,
    required String body,
    required Color accent,
    required VoidCallback onTap,
    bool chat = false,
  }) =>
      HpsBanner670.push(BannerEvent670(
        kind: chat ? BannerKind670.info : BannerKind670.news,
        title: title,
        body: body,
        onTap: onTap,
        cardKey: const ValueKey<String>('paw_banner664'),
      ));

  static void dismiss() => HpsBanner670.clear();
}
