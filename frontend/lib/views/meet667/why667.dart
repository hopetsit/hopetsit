// 667 — « POURQUOI RÉSERVER SUR HOPETSIT ? » et la phrase discrète qui
// rappelle de payer dans l'app.
//
// SEULEMENT ce qui existe dans le code (vérifié le 17/12/2026) :
//   · paiement par carte, Apple Pay ou Google Pay dans l'app, argent versé au
//     prestataire après le retour (`airwallex_payment_screen`, versement
//     débloqué par les validations) ;
//   · code de remise à 4 chiffres et photo de prise en charge facultative
//     (`startService`, `handover_action_sheet`) ;
//   · confirmation du retour par les deux (`completeService`,
//     `confirm-return`) ;
//   · suivi d'une promenade quand il est partagé (`walkRoutes`, PawFollow) ;
//   · reçu et historique (`Paiements et factures`) ;
//   · avis après la réservation (`review`).
// JAMAIS d'assurance, de garantie ni de remboursement : rien de tel n'existe.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/widgets/rex667.dart';

/// Les lignes : icône, titre, précision (clés `why667_<n>`).
const List<(IconData, String)> kWhy667 = <(IconData, String)>[
  (Icons.lock_outline_rounded, 'pay'),
  (Icons.key_rounded, 'code'),
  (Icons.photo_camera_outlined, 'photo'),
  (Icons.home_outlined, 'back'),
  (Icons.route_rounded, 'walk'),
  (Icons.receipt_long_rounded, 'history'),
  (Icons.star_outline_rounded, 'review'),
];

/// Encart : Rex, le titre, trois lignes, « Voir tout ».
class WhyCard667 extends StatelessWidget {
  const WhyCard667({super.key, required this.accent, this.shown = 3});
  final Color accent;
  final int shown;

  @override
  Widget build(BuildContext context) => RexCard667(
        key: const ValueKey<String>('why667_card'),
        accent: accent,
        onTap: () => openWhy667(context, accent),
        panel: Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
          decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(22)),
          child: Row(
            children: <Widget>[
              Expanded(child: Text('why667_title'.tr, style: pop667(size: 17, color: D667.ink(context)))),
              const SizedBox(width: 8),
              const Rex667(RexPose667.house, size: 80),
            ],
          ),
        ),
        children: <Widget>[
          for (final (IconData, String) w in kWhy667.take(shown)) WhyLine667(icon: w.$1, id: w.$2, accent: accent, short: true),
          RexLinks667(
            accent: accent,
            links: <RexLink667>[
              RexLink667('why667_all'.tr, () => openWhy667(context, accent), key: const ValueKey<String>('why667_all')),
            ],
          ),
        ],
      );
}

class WhyLine667 extends StatelessWidget {
  const WhyLine667({super.key, required this.icon, required this.id, required this.accent, this.short = false});
  final IconData icon;
  final String id;
  final Color accent;
  final bool short;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.symmetric(vertical: short ? 6 : 9, horizontal: 2),
        child: Row(
          crossAxisAlignment: short ? CrossAxisAlignment.center : CrossAxisAlignment.start,
          children: <Widget>[
            Container(
              width: 38,
              height: 38,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(13)),
              child: Icon(icon, size: 20, color: D667.onTint(context, accent)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Text('why667_$id'.tr, style: inter667(size: 15, weight: FontWeight.w700, color: D667.ink(context), height: 1.3)),
                  if (!short)
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Text('why667_${id}_s'.tr, style: inter667(size: 13.5, color: D667.soft(context), height: 1.4)),
                    ),
                ],
              ),
            ),
          ],
        ),
      );
}

Future<void> openWhy667(BuildContext context, Color accent) => showRexSheet667<void>(
      context,
      accent: accent,
      title: 'why667_title'.tr,
      sheetKey: const ValueKey<String>('why667_sheet'),
      body: (BuildContext c) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          const Center(child: Rex667(RexPose667.house, size: 120)),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(color: D667.card(c), borderRadius: BorderRadius.circular(22)),
            child: Column(
              children: <Widget>[
                for (final (IconData, String) w in kWhy667) WhyLine667(icon: w.$1, id: w.$2, accent: accent),
              ],
            ),
          ),
          const SizedBox(height: 8),
          RexNote667(text: 'why667_note'.tr, accent: accent),
        ],
      ),
    );
