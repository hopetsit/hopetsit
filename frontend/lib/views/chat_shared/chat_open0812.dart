// 08/12 (ZOE, lot C) — « Facilite la mise en relation » (§3 de Daniel).
//
// UN seul chemin pour ouvrir la conversation avec une personne, d'où qu'on
// parte (profil public, carte d'annonce, feuille des candidats, notification) :
//   · le serveur garde UN fil par paire de personnes (v599) et sait retrouver
//     le fil existant même sur un double appui (E11000 rattrapé, 08/12) ;
//   · ici : un seul appel en vol par (moi, rôle, personne) → un double appui
//     n'ouvre pas deux écrans ; si le fil est déjà ouvert plus bas dans la
//     pile (profil ouvert DEPUIS la conversation), on y revient au lieu
//     d'empiler une deuxième copie ;
//   · bloqué (402 CHAT_ACCESS_REQUIRED) : on dit l'étape qui manque
//     (`missingStep0812` du serveur) et on propose l'action pour avancer.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/utils/de_nom667.dart';

/// Ouvre la fiche d'une réservation pour le rôle connecté (propriétaire :
/// détail + paiement ; gardien / promeneur : fiche prestataire). Passe par le
/// routeur unique de l'app : le lot qui refait l'écran n'a rien à changer ici.
///
/// 676 — [role] : mon rôle dans CETTE réservation, quand ce n'est pas le profil connecté (l'app y passe d'abord).
Future<void> openBookingDetail0812(String bookingId, {String role = ''}) {
  final id = bookingId.trim();
  if (id.isEmpty) return Future<void>.value();
  return DeepLinkService.instance.openRoute('/bookings/$id', recipientRole: role.isEmpty ? null : role);
}

/// Qui peut écrire à qui depuis un profil / une annonce.
enum ChatRoute0812 {
  /// Propriétaire → gardien ou promeneur (`/conversations/start`).
  ownerToProvider,

  /// Gardien → propriétaire (`/conversations/start-by-sitter`).
  sitterToOwner,

  /// Promeneur → propriétaire (`/conversations/start-by-walker`).
  walkerToOwner,

  /// Deux prestataires, ou deux propriétaires : le fil passe par les amis.
  notAllowed,
}

/// L'étape qui manque quand le serveur refuse (402).
enum ChatGateStep0812 { sendRequest, apply, unknown }

/// Signature de l'appel serveur (remplaçable en test).
typedef ChatStarter0812 = Future<Map<String, dynamic>> Function(
    ChatRoute0812 route, String peerId, String peerRole);

/// Signature de l'ouverture de l'écran (remplaçable en test).
typedef ChatNavigator0812 = void Function(ChatRoute0812 route,
    String conversationId, String name, String avatar, String draft);

class ChatOpen0812 {
  ChatOpen0812._();

  // ── Règles pures ─────────────────────────────────────────────────────────

  static String _norm(String? r) {
    final s = (r ?? '').toLowerCase().trim();
    if (s == 'pet_sitter' || s == 'petsitter') return 'sitter';
    if (s == 'pet_owner') return 'owner';
    return s;
  }

  /// Chemin serveur selon mon rôle et celui de la personne. Pure.
  static ChatRoute0812 routeFor(String? viewerRole, String? peerRole) {
    final me = _norm(viewerRole);
    final peer = _norm(peerRole);
    if (me == 'owner' && (peer == 'sitter' || peer == 'walker')) {
      return ChatRoute0812.ownerToProvider;
    }
    if (peer == 'owner' && me == 'sitter') return ChatRoute0812.sitterToOwner;
    if (peer == 'owner' && me == 'walker') return ChatRoute0812.walkerToOwner;
    return ChatRoute0812.notAllowed;
  }

  /// Clé de l'appel en vol : moi (rôle) + la personne. Pure.
  static String keyOf(String? viewerRole, String? peerRole, String peerId) =>
      '${_norm(viewerRole)}|${_norm(peerRole)}|${peerId.trim()}';

  /// Identifiant du fil dans la réponse du serveur. Pure.
  static String conversationIdOf(Map<String, dynamic>? res) {
    if (res == null) return '';
    final conv = res['conversation'];
    if (conv is Map) {
      final id = (conv['id'] ?? conv['_id'] ?? '').toString().trim();
      if (id.isNotEmpty) return id;
    }
    return (res['conversationId'] ?? '').toString().trim();
  }

  /// Le refus « il manque une étape » (402 CHAT_ACCESS_REQUIRED) ? Pure.
  static bool isGate(Object error) {
    if (error is! ApiException || error.statusCode != 402) return false;
    final d = error.details;
    return d is Map && d['code']?.toString() == 'CHAT_ACCESS_REQUIRED';
  }

  /// L'étape qui manque, lue dans la réponse du serveur. Pure.
  static ChatGateStep0812 gateStepOf(Object error) {
    if (!isGate(error)) return ChatGateStep0812.unknown;
    final d = (error as ApiException).details as Map;
    switch (d['missingStep0812']?.toString()) {
      case 'send_request':
        return ChatGateStep0812.sendRequest;
      case 'apply':
        return ChatGateStep0812.apply;
      default:
        return ChatGateStep0812.unknown;
    }
  }

  /// L'un des deux a bloqué l'autre (403). Pure.
  static bool isBlocked(Object error) {
    if (error is! ApiException || error.statusCode != 403) return false;
    final d = error.details;
    final text = d is Map ? (d['error'] ?? d['message'] ?? '').toString() : '';
    return '$text ${error.message}'.toLowerCase().contains('blocked');
  }

  /// Prénom affiché (« Écrire à Camille »). Pure.
  static String firstNameOf(String? name) {
    final n = (name ?? '').trim();
    if (n.isEmpty || n == 'Unknown') return 'common_user'.tr;
    return n.split(RegExp(r'\s+')).first;
  }

  /// Libellé du bouton « Écrire à [prénom] ». Pure.
  static String writeLabel(String? name) =>
      'c0812_write_to'.tr.nom667('{name}', firstNameOf(name));

  // ── Appels en vol (double appui) ─────────────────────────────────────────

  static final Set<String> _inFlight = <String>{};

  /// Vrai pendant l'appel serveur pour cette personne.
  static bool isBusy(String key) => _inFlight.contains(key);

  // ── Fils ouverts (pour ne jamais empiler deux fois le même) ──────────────

  static final Map<String, List<Route<dynamic>>> _open =
      <String, List<Route<dynamic>>>{};

  /// À appeler par l'écran de discussion quand il s'affiche.
  static void markOpen(String conversationId, Route<dynamic>? route) {
    final id = conversationId.trim();
    if (id.isEmpty || route == null) return;
    final list = _open.putIfAbsent(id, () => <Route<dynamic>>[]);
    if (!list.any((r) => identical(r, route))) list.add(route);
  }

  /// À appeler par l'écran de discussion quand il se ferme.
  static void markClosed(String conversationId, Route<dynamic>? route) {
    final id = conversationId.trim();
    final list = _open[id];
    if (list == null) return;
    list.removeWhere((r) => route == null || identical(r, route));
    if (list.isEmpty) _open.remove(id);
  }

  /// Ce fil est-il déjà affiché quelque part dans la pile ?
  static bool isOpen(String conversationId) {
    return _routes676(conversationId.trim()).isNotEmpty;
  }

  /// 676 — la même conversation peut être ouverte sous l'identifiant d'un autre de ses fils.
  static List<Route<dynamic>> _routes676(String id) => <Route<dynamic>>[
        for (final MapEntry<String, List<Route<dynamic>>> e in _open.entries)
          if (ChatPairs676.same(e.key, id)) ...e.value.where((Route<dynamic> r) => r.isActive),
      ];

  /// Revient au fil déjà ouvert (ferme ce qui est empilé au-dessus).
  /// Renvoie faux si le fil n'est pas dans la pile.
  static bool bringToFront(String conversationId) {
    if (!isOpen(conversationId)) return false;
    final route = _routes676(conversationId.trim()).last;
    final nav = route.navigator;
    if (nav == null) return false;
    if (!route.isCurrent) nav.popUntil((r) => identical(r, route));
    return true;
  }

  @visibleForTesting
  static void resetForTest() {
    _inFlight.clear();
    _open.clear();
    starterOverride = null;
    navigatorOverride = null;
  }

  @visibleForTesting
  static ChatStarter0812? starterOverride;

  @visibleForTesting
  static ChatNavigator0812? navigatorOverride;

  // ── Ouverture ────────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>> _start(
      ChatRoute0812 route, String peerId, String peerRole) {
    switch (route) {
      case ChatRoute0812.ownerToProvider:
        final walker = _norm(peerRole) == 'walker';
        return Get.find<OwnerRepository>().startConversation(
          sitterId: walker ? null : peerId,
          walkerId: walker ? peerId : null,
        );
      case ChatRoute0812.sitterToOwner:
        return Get.find<SitterRepository>()
            .startConversationBySitter(ownerId: peerId);
      case ChatRoute0812.walkerToOwner:
        return Get.find<WalkerRepository>()
            .startConversationByWalker(ownerId: peerId);
      case ChatRoute0812.notAllowed:
        return Future<Map<String, dynamic>>.error(StateError('not allowed'));
    }
  }

  static void _navigate(ChatRoute0812 route, String id, String name,
      String avatar, String draft) {
    if (route == ChatRoute0812.ownerToProvider) {
      Get.to(() => IndividualChatScreen(
            conversationId: id,
            contactName: name,
            contactImage: avatar,
            initialDraft: draft,
          ));
    } else {
      Get.to(() => SitterIndividualChatScreen(
            conversationId: id,
            contactName: name,
            contactImage: avatar,
          ));
    }
  }

  /// Ouvre (ou retrouve) la conversation avec [peerId].
  ///
  /// [onSendRequest] (propriétaire) / [onApply] (gardien, promeneur) : l'action
  /// proposée quand le serveur dit qu'il manque une étape. Sans elle, la
  /// feuille explique l'étape et propose Paw Premium.
  /// Renvoie l'identifiant du fil ouvert, sinon null.
  static Future<String?> open({
    BuildContext? context,
    required String peerId,
    required String peerRole,
    required String peerName,
    String peerAvatar = '',
    String initialDraft = '',
    String? viewerRole,
    VoidCallback? onSendRequest,
    VoidCallback? onApply,

    /// 670 — faux : trouve ou crée le fil et rend son identifiant, sans ouvrir la conversation.
    bool navigate = true,
  }) async {
    final pid = peerId.trim();
    final role = viewerRole ?? viewerRoleNow();
    final route = routeFor(role, peerRole);
    final first = firstNameOf(peerName);
    if (pid.isEmpty) {
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'c0812_open_failed'.tr);
      return null;
    }
    if (route == ChatRoute0812.notAllowed) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'c0812_not_allowed'.tr.nom667('{name}', first),
      );
      return null;
    }
    final key = keyOf(role, peerRole, pid);
    if (_inFlight.contains(key)) return null; // double appui : un seul appel
    _inFlight.add(key);
    String id = '';
    try {
      final res =
          await (starterOverride ?? _start)(route, pid, _norm(peerRole));
      id = conversationIdOf(res);
    } catch (e) {
      _inFlight.remove(key);
      if (isGate(e)) {
        final ctx = context ?? Get.context;
        if (ctx != null && ctx.mounted) {
          await showChatGateSheet0812(
            ctx,
            step: gateStepOf(e),
            peerName: first,
            accent: route == ChatRoute0812.ownerToProvider
                ? AppColors.primaryColor
                : (route == ChatRoute0812.walkerToOwner
                    ? const Color(0xFF078A3C)
                    : const Color(0xFF2B6AFD)),
            onAction: route == ChatRoute0812.ownerToProvider
                ? onSendRequest
                : onApply,
          );
        }
        return null;
      }
      if (isBlocked(e)) {
        // 667 — refus voulu, pas une panne : avertissement, hors du journal.
        CustomSnackbar.showWarning(
            title: 'cs_send_failed_title'.tr, message: 'c0812_blocked_user'.tr);
        return null;
      }
      AppLogger.logError('[chat0812] open', error: e);
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'c0812_open_failed'.tr);
      return null;
    }
    _inFlight.remove(key);
    if (id.isEmpty) {
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'c0812_open_failed'.tr);
      return null;
    }
    if (!navigate) return id;
    // Déjà ouvert plus bas (profil ouvert depuis la conversation) : on y
    // revient, sans deuxième copie de l'écran.
    if (navigatorOverride == null && bringToFront(id)) {
      // 670 (ZOE) — le texte prêt (« poser une question ») était perdu : il va dans le champ du fil déjà ouvert.
      if (initialDraft.trim().isNotEmpty) {
        if (route == ChatRoute0812.ownerToProvider) {
          if (Get.isRegistered<ChatController>()) Get.find<ChatController>().unsent670.value = (id, initialDraft);
        } else if (Get.isRegistered<SitterChatController>()) {
          Get.find<SitterChatController>().unsent670.value = (id, initialDraft);
        }
      }
      return id;
    }
    (navigatorOverride ?? _navigate)(
        route, id, (peerName.trim().isEmpty ? first : peerName.trim()),
        peerAvatar, initialDraft);
    return id;
  }
}

/// Feuille « Pour écrire à [prénom], une étape d'abord » : l'étape qui
/// manque, le bouton pour la faire, et Paw Premium en second.
Future<void> showChatGateSheet0812(
  BuildContext context, {
  required ChatGateStep0812 step,
  required String peerName,
  required Color accent,
  VoidCallback? onAction,
}) {
  final String body;
  final String? actionLabel;
  switch (step) {
    case ChatGateStep0812.sendRequest:
      body = 'c0812_gate_send_request'.tr.nom667('{name}', peerName);
      actionLabel =
          'c0812_gate_send_request_btn'.tr.nom667('{name}', peerName);
    case ChatGateStep0812.apply:
      body = 'c0812_gate_apply'.tr.nom667('{name}', peerName);
      actionLabel = 'c0812_gate_apply_btn'.tr.nom667('{name}', peerName);
    case ChatGateStep0812.unknown:
      body = 'c0812_gate_send_request'.tr.nom667('{name}', peerName);
      actionLabel = null;
  }
  return showModalBottomSheet<void>(
    context: context,
    barrierColor: D667.veilOf(context), // 667 — voile brun
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (sheetCtx) {
      final bool dark = Theme.of(sheetCtx).brightness == Brightness.dark;
      return Container(
        key: const Key('chat0812_gate_sheet'),
        decoration: BoxDecoration(
          color: AppColors.card(sheetCtx),
          borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
          border: dark ? Border.all(color: AppColors.dividerDarkForRole()) : null,
        ),
        padding: EdgeInsets.fromLTRB(
            20.w, 14.h, 20.w, 16.h + appBottomInset(sheetCtx)),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 38.w,
                  height: 4.h,
                  decoration: BoxDecoration(
                    color: AppColors.textTertiary(sheetCtx),
                    borderRadius: BorderRadius.circular(4.r),
                  ),
                ),
              ),
              SizedBox(height: 16.h),
              Row(
                children: [
                  Container(
                    width: 40.w,
                    height: 40.w,
                    decoration: BoxDecoration(
                      color: AppColors.softTint(accent, 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(Icons.chat_bubble_rounded,
                        color: AppColors.accentOn(sheetCtx, accent), size: 20.sp),
                  ),
                  SizedBox(width: 12.w),
                  Expanded(
                    child: PoppinsText(
                      key: const Key('chat0812_gate_title'),
                      text: 'c0812_gate_title'.tr.nom667('{name}', peerName),
                      fontSize: 16.sp,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary(sheetCtx),
                      maxLines: 2,
                    ),
                  ),
                ],
              ),
              SizedBox(height: 12.h),
              InterText(
                key: const Key('chat0812_gate_body'),
                text: body,
                fontSize: 14.sp,
                fontWeight: FontWeight.w500,
                color: AppColors.textSecondaryStrong(sheetCtx),
                maxLines: 5,
              ),
              SizedBox(height: 18.h),
              if (actionLabel != null && onAction != null) ...[
                ActionPillButton(
                  key: const Key('chat0812_gate_action'),
                  label: actionLabel,
                  icon: Icons.arrow_forward_rounded,
                  tone: accent,
                  expand: true,
                  onPressed: () {
                    Navigator.of(sheetCtx).pop();
                    onAction();
                  },
                ),
                SizedBox(height: 8.h),
              ],
              ActionPillButton(
                key: const Key('chat0812_gate_shop'),
                label: 'c0812_gate_shop'.tr,
                icon: Icons.workspace_premium_rounded,
                tone: const Color(0xFF210702),
                kind: ActionPillKind.outlined,
                expand: true,
                onPressed: () {
                  Navigator.of(sheetCtx).pop();
                  Get.to(() => const CoinShopScreen(initialTab: 3));
                },
              ),
              SizedBox(height: 4.h),
              ActionPillButton(
                key: const Key('chat0812_gate_close'),
                label: 'c0812_close'.tr,
                tone: AppColors.textSecondaryStrong(sheetCtx),
                kind: ActionPillKind.ghost,
                expand: true,
                onPressed: () => Navigator.of(sheetCtx).pop(),
              ),
            ],
          ),
        ),
      );
    },
  );
}
