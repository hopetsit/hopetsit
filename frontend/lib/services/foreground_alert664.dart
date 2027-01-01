/// 664 — APP OUVERTE : une seule porte pour montrer et faire entendre un événement.
///
/// Un même événement arrive par deux chemins (le push Firebase et la prise temps réel `notification.new`) :
/// le premier arrivé affiche la bannière à patte et joue le son choisi ; l'autre ne fait rien. La bannière du
/// système est coupée app ouverte (iPhone) ou jamais posée (Android) : pas de double bannière, pas de double son.
library;

import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart' show ChatPairs676;
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/notif_sound664.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/paw_banner664.dart';

/// Ce que [ForegroundAlert664.show] a fait.
/// [hidden] : l'app n'est plus à l'écran (on vient de la quitter, centre de contrôle ouvert…) → c'est au système
/// d'afficher et de sonner.
enum AlertOutcome664 { shown, duplicate, muted, noScreen, hidden }

class ForegroundAlert664 {
  ForegroundAlert664._();

  /// Temps laissé au push pour arriver avant que la prise temps réel n'affiche elle-même : c'est le push qui
  /// porte le son retenu par le serveur.
  static const Duration socketGrace = Duration(milliseconds: 900);
  static const Duration _memory = Duration(minutes: 10);
  static final Map<String, DateTime> _seen = <String, DateTime>{};

  @visibleForTesting
  static void resetForTests() => _seen.clear();

  /// L'app est-elle vraiment sous les yeux ? Pendant les 2-3 s où l'on quitte l'app (et dès que le centre de
  /// notifications est ouvert), le système la croit encore « ouverte » : un bandeau dans l'app ne se verrait pas.
  /// Vu sur iPhone le 13/12 : ni bannière, ni son. Pure.
  static bool onScreen(AppLifecycleState? s) => s == null || s == AppLifecycleState.resumed;

  static String _s(Object? v) => (v ?? '').toString().trim();

  static Map<String, dynamic> _flat(Map<dynamic, dynamic> m) {
    final inner = m['data'];
    return <String, dynamic>{
      if (inner is Map) ...inner.map((k, v) => MapEntry(k.toString(), v)),
      ...m.map((k, v) => MapEntry(k.toString(), v)),
    }..remove('data');
  }

  /// Identité d'un événement : la notification du serveur, sinon le message, sinon type + dossier. Pure.
  static String keyOf(Map<dynamic, dynamic> payload) {
    final d = _flat(payload);
    // ZOE 664 — message de chat : tant que la conversation n'est pas lue, le serveur RÉUTILISE la même notification
    // (une ligne par conversation dans la cloche). Son id ne distingue donc pas deux messages : sans ce cas, le 2e
    // message reçu app ouverte n'avait ni bannière ni son.
    if (isChat(_s(d['type'])) && _s(d['messageId']).isNotEmpty) return 'm:${_s(d['messageId'])}';
    for (final k in const <String>['notificationId', 'id', '_id']) {
      if (_s(d[k]).isNotEmpty) return 'n:${_s(d[k])}';
    }
    if (_s(d['messageId']).isNotEmpty) return 'm:${_s(d['messageId'])}';
    final ref = <String>['bookingId', 'applicationId', 'postId', 'conversationId']
        .map((k) => _s(d[k]))
        .firstWhere((v) => v.isNotEmpty, orElse: () => '');
    return 't:${_s(d['type']).toLowerCase()}|$ref|${_s(d['title'])}|${_s(d['body'])}';
  }

  /// Demandes reçues d'ami, de famille ou de suivi : dans la cloche seulement (choix de Daniel, v23.1.329).
  static bool isBellOnly(String type) {
    final t = type.toLowerCase();
    return t == 'friend_request_received' || t == 'family_invitation_received' || t == 'live_tracking_request_received';
  }

  static bool isChat(String type) {
    final t = type.toLowerCase();
    return t == 'new_message' || t == 'message' || t == 'message_new';
  }

  static String _roleOf(String raw) {
    final r = raw.toLowerCase();
    if (r.contains('sitter')) return 'sitter';
    if (r.contains('walker')) return 'walker';
    if (r.contains('owner')) return 'owner';
    return '';
  }

  /// 21/12 (ZOE) — l'événement est-il pour un AUTRE profil de la même personne que le profil actif ? Depuis le 21/12
  /// le serveur l'envoie aussi en direct à ce téléphone (sinon, app ouverte sur le profil propriétaire, l'avis reçu
  /// par le profil gardien n'avait pas de bannière). Bannière, cloche et Chat (qui réunissent les 3 profils) : oui.
  /// Compteurs Accueil et Réservations du profil actif : non. Destinataire inconnu = ce profil. Pure.
  static bool forOtherProfile(Map<dynamic, dynamic> payload, String activeRole) {
    final to = _roleOf(_s(_flat(payload)['recipientRole']));
    final me = _roleOf(activeRole);
    return to.isNotEmpty && me.isNotEmpty && to != me;
  }

  /// [forOtherProfile] avec le profil actif lu sur l'appareil (même source que les couleurs de l'app).
  static bool forOtherProfileNow(Map<dynamic, dynamic> payload) {
    String active = '';
    try {
      final box = GetStorage();
      active = _roleOf((box.read<String>('user_role') ?? '').toString());
      if (active.isEmpty) {
        final p = box.read<Map>('user_profile');
        active = _roleOf((p?['role'] ?? '').toString());
      }
    } catch (_) {/* pas de stockage : traité comme ce profil */}
    return forOtherProfile(payload, active);
  }

  static bool _firstTime(String key) {
    final now = DateTime.now();
    _seen.removeWhere((_, at) => now.difference(at) > _memory);
    if (_seen.containsKey(key)) return false;
    _seen[key] = now;
    return true;
  }

  static Color accentFor(String recipientRole) {
    final r = recipientRole.toLowerCase();
    if (r.contains('walker')) return const Color(0xFF078A3C); // vert du profil promeneur
    if (r.contains('sitter')) return const Color(0xFF2B6AFD);
    if (r.contains('owner')) return const Color(0xFFE53715);
    return AppColors.activeRoleAccent();
  }

  static AlertOutcome664 show({
    required Map<dynamic, dynamic> payload,
    required String title,
    required String body,
    String? sound,
  }) {
    final d = _flat(payload);
    final type = _s(d['type']).toLowerCase();
    if (title.trim().isEmpty || isBellOnly(type)) return AlertOutcome664.muted;
    // Conversation déjà sous les yeux : ni bannière, ni son.
    final conv = _s(d['conversationId']);
    if (isChat(type) && conv.isNotEmpty && (conv == SocketService.visibleConversationId || ChatPairs676.isOpen(conv))) return AlertOutcome664.muted;
    if (TeamChat676.mutesAlert(type, d)) return AlertOutcome664.muted; // 676 — le fil HoPetSit est sous les yeux : ni bannière ni son, et c'est lu
    if (!onScreen(WidgetsBinding.instance.lifecycleState)) return AlertOutcome664.hidden;
    if (!_firstTime(keyOf(payload))) return AlertOutcome664.duplicate;

    final role = _s(d['recipientRole']);
    final shown = PawBanner664.show(
      title: title.trim(),
      body: body.trim().replaceAll(RegExp(r'\s*\n\s*'), ' · '),
      accent: accentFor(role),
      chat: isChat(type),
      onTap: () {
        final route = DeepLinkService.resolvePushRoute(type, d, role: role);
        unawaited(DeepLinkService.instance.openRoute(route, recipientRole: role));
      },
    );
    if (!shown) {
      _seen.remove(keyOf(payload)); // l'appelant affiche la notification du système
      return AlertOutcome664.noScreen;
    }
    unawaited(NotifSound664.playForEvent(sound));
    return AlertOutcome664.shown;
  }

  /// Arrivée par la prise temps réel : sert quand le push n'arrive pas (notifications refusées, pas de jeton).
  static void fromSocket(Map<dynamic, dynamic> payload) {
    final d = _flat(payload);
    Timer(socketGrace, () {
      if (!onScreen(WidgetsBinding.instance.lifecycleState)) return;
      show(payload: payload, title: _s(d['title']), body: _s(d['body']), sound: _s(d['sound']));
    });
  }
}
