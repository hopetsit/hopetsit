// 668 (lot B, 18/12/2026) — photo de chat refusée par le serveur parce qu'on y
// voit un téléphone, un e-mail ou un réseau social
// (backend/src/services/imageContactGuard1812.js) :
//   · 422 CONTACT_IN_IMAGE : la photo n'est pas partie ;
//   · 403 ACCOUNT_BLOCKED_CONTACT_IMAGE : le compte est bloqué → connexion.
// Le texte du serveur est déjà dans la langue de la personne : affiché tel quel.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/chat_shared/chat_api.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';

enum ChatRefusal668 { photoRefused, accountBlocked }

/// Le refus porté par cette erreur ; null = une autre erreur. Pure.
ChatRefusal668? chatRefusalOf668(Object e) {
  if (e is! ApiException) return null;
  final String? code = ChatApi.errorCode(e);
  if (e.statusCode == 422 && code == 'CONTACT_IN_IMAGE') return ChatRefusal668.photoRefused;
  if (e.statusCode == 403 && code == 'ACCOUNT_BLOCKED_CONTACT_IMAGE') return ChatRefusal668.accountBlocked;
  return null;
}

bool _open668 = false;

/// Une seule fenêtre à la fois, même si plusieurs photos sont refusées.
Future<void> _say668({required String title, required String text, required IconData icon}) async {
  if (_open668) return;
  final BuildContext? ctx = Get.overlayContext ?? Get.context;
  if (ctx == null || !ctx.mounted) return;
  _open668 = true;
  try {
    await showAppConfirmDialog(ctx, title: title, message: text, confirmLabel: 'common_ok'.tr, icon: icon);
  } finally {
    _open668 = false;
  }
}

Future<void> showPhotoRefused668(String text) =>
    _say668(title: 'chat668_refused_t'.tr, text: text, icon: Icons.no_photography_rounded);

/// Compte bloqué : session fermée, écran de connexion, puis la raison.
/// Pendant la sortie, un appel resté en vol répond « 401 banned » : sans cette
/// mise de côté, la fenêtre générale « compte suspendu » (664) s'ajouterait.
Future<void> leaveBlocked668(String text) async {
  final void Function(String)? general664 = ApiClient.onAccountBlocked664;
  ApiClient.onAccountBlocked664 = null;
  try {
    try {
      if (Get.isRegistered<AuthController>()) await Get.find<AuthController>().logout();
    } catch (e) {
      AppLogger.logError('déconnexion du compte bloqué incomplète', error: e);
    }
    await Future<void>.delayed(const Duration(milliseconds: 500));
    await _say668(title: 'blocked664_title'.tr, text: text, icon: Icons.lock_outline_rounded);
  } catch (e) {
    AppLogger.logError('sortie du compte bloqué échouée', error: e);
  } finally {
    ApiClient.onAccountBlocked664 = general664;
  }
}
