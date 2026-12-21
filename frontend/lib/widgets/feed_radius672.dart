// 672 (BOB / Daniel, 21/12/2026 : « fais le mieux, HD et simple ») — en tête de la liste des demandes du gardien
// et du promeneur : « Demandes à 20 km autour de toi · Changer ».
//
// Le serveur renvoie `feedRadiusKm` dans `GET /posts/requests` quand la personne a CHOISI une distance dans son
// profil (la liste ne contient alors que les demandes dans ce rayon). Sans ce champ : rien n'est affiché, rien ne
// change. « Changer » ouvre « Modifier le profil » sur le réglage de la distance. Couleur du rôle, aucun gris.
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;

/// Distance choisie par la personne, telle que le serveur l'a appliquée à sa liste (0 = aucune).
final RxInt feedRadiusKm672 = 0.obs;

/// Lu à chaque réponse de `/posts/requests` (champ absent → 0 : la ligne disparaît).
void rememberFeedRadius672(dynamic v) {
  final int n = v is num ? v.round() : int.tryParse('${v ?? ''}') ?? 0;
  feedRadiusKm672.value = n > 0 ? n : 0;
}

/// « Demandes à 20 km autour de toi · Changer ». Rien quand le serveur n'a pas donné de distance.
class FeedRadiusLine672 extends StatelessWidget {
  const FeedRadiusLine672({super.key, required this.accent, required this.onChange, this.padding = EdgeInsets.zero});
  final Color accent;
  final VoidCallback onChange;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final int km = feedRadiusKm672.value; // règle GetX : lu dans l'Obx
      if (km <= 0) return const SizedBox.shrink();
      final Color fg = D667.onTint(context, accent);
      return Padding(
        padding: padding,
        child: Material(
          key: const ValueKey<String>('feed672_line'),
          color: D667.tint(context, accent),
          borderRadius: BorderRadius.circular(18),
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: onChange,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 12, 10),
                child: Row(
                  children: <Widget>[
                    Icon(Icons.radar_rounded, size: 20, color: fg),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'feed672_line'.tr.replaceAll('{km}', '$km'),
                        style: inter667(size: 14.5, weight: FontWeight.w600, color: D667.ink(context)),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'feed672_change'.tr,
                      key: const ValueKey<String>('feed672_change'),
                      style: inter667(size: 14.5, weight: FontWeight.w700, color: fg),
                    ),
                    Icon(Icons.chevron_right_rounded, size: 20, color: fg),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    });
  }
}
