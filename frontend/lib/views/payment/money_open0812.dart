// 08/12 (lot B) — points d'entrée « argent » pour les autres lots (Réservations,
// Profil). Une ligne suffit pour brancher un bouton :
//
//   onTap: openPaymentsAndReceipts   // propriétaire : « Paiements et reçus »
//   onTap: openMyEarnings            // gardien / promeneur : « Mes gains »
//   onTap: () => openMoneyForRole(role)
//   label: moneyEntryLabel0812(role)
//
// Écrans en LECTURE : aucun ne déplace d'argent.

import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/payment/payments_receipts_screen.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/wallet/my_earnings_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';

/// Propriétaire : paiements, frais, remboursements, reçus.
Future<void> openPaymentsAndReceipts() async {
  await Get.to(() => const PaymentsReceiptsScreen());
}

/// Gardien / promeneur : gain net par réservation, versements, retraits.
Future<void> openMyEarnings() async {
  await Get.to(() => const MyEarningsScreen());
}

String _role0812(String? role) {
  if (role != null && role.trim().isNotEmpty) return role.trim().toLowerCase();
  try {
    return (GetStorage().read<String>(StorageKeys.userRole) ?? 'owner').toLowerCase();
  } catch (_) {
    return 'owner';
  }
}

/// Le bon écran selon le rôle (rôle courant si [role] est nul).
Future<void> openMoneyForRole([String? role]) {
  final r = _role0812(role);
  // 662 (Daniel, 11/12 : « Mes gains n'envoie pas dans le wallet ») — pour un
  // gardien / promeneur, l'entrée « argent » ouvre MON WALLET (solde, retirer) ;
  // le détail des gains par réservation reste accessible depuis le wallet.
  return (r == 'sitter' || r == 'walker') ? openMyWallet(r) : openPaymentsAndReceipts();
}

/// Gardien / promeneur : « Mon wallet » à la couleur du profil.
Future<void> openMyWallet([String? role]) async {
  final r = _role0812(role);
  await Get.to(() => WalletScreen(
        accent: r == 'walker' ? AppColors.walkerAccent : AppColors.sitterAccent,
      ));
}

/// Libellé du bouton d'entrée selon le rôle (clé i18n traduite).
String moneyEntryLabel0812([String? role]) {
  final r = _role0812(role);
  return (r == 'sitter' || r == 'walker') ? 'm0812_entry_provider'.tr : 'm0812_entry_owner'.tr;
}
