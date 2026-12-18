// v565 — panneaux du bas quand la saisie est indisponible : « paiement
// requis » (403 PAYMENT_REQUIRED) et « verrouillé après paiement ».
//
// 667 (PAM, 15/12) — même habit que la zone de saisie : barre crème aux coins
// hauts 26, ombre douce teintée du rôle, case d'icône teintée, titre Poppins,
// texte brun, boutons pilule (dégradé / teinte pâle). Mêmes textes, mêmes
// destinations (retour, Boutique).
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/widgets/ui661.dart' show Primary661, Secondary661;

// La carte crème du bas (coins hauts 26, ombre douce) est posée par le corps
// de la discussion (chat_conversation_body), jusqu'au bord de l'écran.

/// Case d'icône teintée du rôle (40).
Widget _lockTile667(BuildContext context, IconData icon, Color accent) => Container(
      width: 40,
      height: 40,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: D667.tint(context, accent),
        borderRadius: BorderRadius.circular(D667.rIcon),
      ),
      child: Icon(icon, size: 20, color: D667.accent(context, accent)),
    );

class ChatPaymentGate extends StatelessWidget {
  const ChatPaymentGate({super.key, required this.theme});
  final ChatRoleTheme theme;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _lockTile667(context, Icons.lock_rounded, theme.accent),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'chat_gate_title'.tr,
                  style: pop667(size: 17, color: D667.ink(context)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'chat_gate_body'.tr,
            style: inter667(size: 14, color: D667.soft(context), height: 1.4),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: Primary661(
                  key: const ValueKey<String>('chat_gate_pay667'),
                  label: 'chat_pay_now_button'.tr,
                  accent: theme.accent,
                  height: D667.hSecondary,
                  onTap: () => Get.back(),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Secondary661(
                  key: const ValueKey<String>('chat_gate_shop667'),
                  label: 'chat_gate_shop'.tr,
                  accent: theme.accent,
                  onTap: () => Get.to(() => const CoinShopScreen()),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class ChatLockedNotice extends StatelessWidget {
  const ChatLockedNotice({super.key, required this.theme});
  final ChatRoleTheme theme;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      child: Row(
        children: [
          _lockTile667(context, Icons.lock_outline_rounded, theme.accent),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              'chat_locked_after_payment'.tr,
              style: inter667(size: 14, weight: FontWeight.w500, color: D667.soft(context), height: 1.4),
            ),
          ),
        ],
      ),
    );
  }
}
