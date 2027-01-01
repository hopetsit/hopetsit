// 676 (point 10) — la réservation montrée peut être celle où je suis gardien alors que je suis connecté en propriétaire.
// Lire, écrire, envoyer une photo marchent toujours (le serveur écrit au nom de MON profil dans ce fil). Répondre à un
// prix, payer, valider un code demandent le bon profil connecté : on propose d'y passer, et on revient ici.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';

/// Essais : remplace l'ouverture de la conversation sous l'autre profil.
@visibleForTesting
Future<void> Function(String route, String role)? openAsOverride676;

/// « On change de profil ? » → la conversation rouvre sous le profil [role]. Vrai si la personne a dit oui.
Future<bool> askRole676(BuildContext context, {required String role, required String conversationId, required Color accent}) async {
  final bool yes = await showAppConfirmDialog(
        context,
        title: 'c676_go_title'.tr,
        message: 'c676_go_body'.tr.replaceAll('{you}', youAre676(role)),
        confirmLabel: goRole676(role),
        cancelLabel: 'common_cancel'.tr,
        icon: Icons.swap_horiz_rounded,
        accent: accent,
      ) ==
      true;
  if (!yes) return false;
  final String route = '/chat/$conversationId';
  if (openAsOverride676 != null) {
    await openAsOverride676!(route, role);
  } else {
    await DeepLinkService.instance.openRoute(route, recipientRole: role);
  }
  return true;
}
