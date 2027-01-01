import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/home_alerts663.dart'; // 663 — alertes de l'accueil
import 'package:get/get.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/app_notification_model.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/repositories/notifications_repository.dart';
// v23.1.323 — Daniel : "7 messages badge à chaque ouverture". On cale le badge
// chat sur le VRAI total non-lu serveur (somme des unreadCount des conversations)
// au lieu d'un compteur local qui dérive / se ré-inflate à la reconnexion.
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/services/app_badge_service.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/services/foreground_alert664.dart'; // 664
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/services/app_log655.dart';

/// 663 (G3) — ce type de notification est-il un événement de DOSSIER (à relire sur l'accueil) ? Tout sauf un
/// message de chat (la carte « … t'a écrit » a son propre rechargement) et le recalage silencieux du badge. Pure.
bool homeWorkType663(dynamic type) {
  final String t = (type ?? '').toString().toLowerCase().trim();
  if (t.isEmpty) return true; // type inconnu : on relit, par prudence
  return !const <String>{'new_message', 'message', 'message_new', 'badge_sync'}.contains(t);
}

class NotificationsController extends GetxController with WidgetsBindingObserver {
  NotificationsController({NotificationsRepository? repository})
    : _repository = repository ?? Get.find<NotificationsRepository>();

  final NotificationsRepository _repository;

  final GetStorage _storage = GetStorage();
  static const String _kUnreadBookings = 'unreadBookings';
  static const String _kUnreadChat = 'unreadChat';
  // v18.9 — badge Accueil : walker/sitter reçoit direct request owner,
  // owner reçoit application d'un provider ou acceptation direct request.
  static const String _kUnreadHome = 'unreadHome';

  final RxList<AppNotificationModel> notifications =
      <AppNotificationModel>[].obs;
  final RxInt unreadCount = 0.obs;
  // Sprint 4 step 4 — per-category badges.
  final RxInt unreadBookings = 0.obs;
  final RxInt unreadChat = 0.obs;
  // v18.9 — badge sur onglet Accueil.
  final RxInt unreadHome = 0.obs;
  final RxBool isLoading = false.obs;
  final RxBool isLoadingMore = false.obs;
  final RxnString nextCursor = RxnString();
  final RxString errorMessage = ''.obs;

  static const int _pageLimit = 50;

  @override
  void onInit() {
    super.onInit();
    // v23.1 — refresh notifs when app comes back to foreground so the
    // bell badge reflects the latest state (e.g. owner reopens the app
    // after a walker accepted while the app was backgrounded).
    WidgetsBinding.instance.addObserver(this);
    unreadBookings.value = _storage.read<int>(_kUnreadBookings) ?? 0;
    unreadChat.value = _storage.read<int>(_kUnreadChat) ?? 0;
    unreadHome.value = _storage.read<int>(_kUnreadHome) ?? 0;
    // v18.9.4 — force la connexion socket dès le démarrage des bottom nav.
    // Avant, le socket ne se connectait QUE dans chat_controller (onglet
    // Chat). Conséquence : si owner reçoit une demande directe alors qu'il
    // est sur Accueil / Réservations, l'event 'notification.new' du
    // backend ne lui arrivait jamais → aucun badge.
    _attachSocketListener(); // best-effort, au cas où socket déjà up
    _ensureSocketConnectedAndListen();
    // v20.0.19 — CRITICAL : s'enregistrer sur le hook onConnected du
    // SocketService. Avant ce fix, si l'user se loguait APRÈS le boot (ce
    // qui est toujours le cas en pratique : onInit au boot, login après),
    // _attachSocketListener était appelé à vide (socket.socket == null)
    // et le listener n'était JAMAIS attaché. Résultat : aucun badge ne
    // se bumpait en temps réel — l'user devait tuer/relancer l'app pour
    // que le onInit re-tourne avec un socket déjà connecté par ailleurs.
    try {
      final svc = Get.find<SocketService>();
      svc.addOnConnectedHook(_onSocketConnected);
    } catch (_) { /* SocketService pas encore enregistré */ }
    // 656 — sans session, pas d'appel (il échouait « jeton manquant »).
    if (hasSession656) refreshUnreadCount();
    // 609 (ZOE) — mesuré sur simulateur : app tuée, 1 message reçu, relance →
    // pastille Chat à 0 pendant 30 s et plus (aucun recalage au démarrage, seulement
    // au retour au premier plan ou à l'ouverture de l'onglet). Recalage tout de
    // suite, puis à la connexion de la prise (_onSocketConnected).
    unawaited(syncChatBadgeFromServer());
    // v566 — badge chiffré de l'icône iOS = compteur de la cloche, à chaque changement
    // (nouvelle notification, lecture ici ou sur un autre appareil, « tout lire » = 0).
    _badgeWorker = ever<int>(unreadCount, (n) => AppBadgeService.set(n));
  }

  Worker? _badgeWorker;

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    if (state == AppLifecycleState.resumed) {
      // v23.1.254 — confort total : refresh silencieux du token AVANT de
      // reconnecter le socket. Si le token a expiré pendant le background,
      // refreshToken() en récupère un frais ET reconnecte le socket avec ce
      // token (sinon la reconnexion auto réutilise l'ancien token périmé →
      // handshake AUTH_FAILED → messages/demandes plus jamais temps réel).
      // Best-effort, fire-and-forget.
      try {
        if (Get.isRegistered<AuthController>()) {
          Get.find<AuthController>().refreshToken();
          // v574 — un rôle activé sur un autre appareil apparaît ici au retour.
          Get.find<AuthController>().refreshAvailableRoles();
        }
      } catch (_) {/* defensive */}
      // 622 — jeton push ré-enregistré au retour (autorisation donnée dans
      // Réglages, échec réseau au lancement…), au plus toutes les 30 min.
      try {
        if (Get.isRegistered<PushNotificationService>()) {
          unawaited(Get.find<PushNotificationService>().syncOnResume());
        }
      } catch (_) {/* defensive */}
      // App returned to foreground — pull latest notifs so the bell badge
      // is up to date (covers both push-arrived-while-bg and missed pushes).
      if (Perf657.on && hasSession656) {
        // 657 (raccord 2) — `refreshAll()` finit déjà par recaler le badge
        // CHAT (`loadInitial` → `syncChatBadgeFromServer`) : le second appel
        // ci-dessous relisait /conversations/list une deuxième fois au même
        // instant. Une seule lecture ; en secours, si le chargement des
        // notifications a échoué avant d'y arriver, on recale ici.
        final mark = _chatSyncs657;
        unawaited(refreshAll().whenComplete(() {
          if (_chatSyncs657 == mark) syncChatBadgeFromServer();
        }));
      } else {
        refreshAll();
        // v444 — recale le badge CHAT sur la vérité serveur au retour (messages
        // reçus pendant la pause → badge = vrai total, jamais un compteur dérivé).
        syncChatBadgeFromServer();
      }
      // v23.1 part 228 — Daniel : "fais que en background l'app reste
      // connecter". L'OS suspend les sockets en background ; au resume
      // on force la reconnexion + on re-fetch les conversations pour
      // recuperer les messages recus pendant la pause. Le badge unreadChat
      // sera re-sync via /conversations/list + notifs FCM push.
      try {
        if (Get.isRegistered<SocketService>()) {
          Get.find<SocketService>().reconnectIfNeeded();
        }
      } catch (_) {/* defensive */}
    }
  }

  @override
  void onClose() {
    try {
      WidgetsBinding.instance.removeObserver(this);
    } catch (_) {}
    _chatResyncTimer?.cancel();
    _unreadResyncTimer?.cancel();
    _badgeWorker?.dispose();
    super.onClose();
  }

  Future<void> _ensureSocketConnectedAndListen() async {
    try {
      if (!Get.isRegistered<SocketService>()) return;
      final svc = Get.find<SocketService>();
      if (!svc.isConnected) {
        await svc.connect();
      }
      // Ré-attache le listener maintenant que le socket est connecté.
      _attachSocketListener();
    } catch (e) {
      AppLogger.logError('Notifications: socket connect failed', error: e);
    }
  }

  // v20.0.13 — dedup set shared between FCM handler + socket listener so
  // the badge only increments once per notification even if both paths
  // deliver the same event (FCM push + socket emit run in parallel).
  final Set<String> _seenNotifIds = <String>{};

  // v444 — Daniel : « badge messages 1 puis 5 qui revient ». DEUX causes :
  //  (1) le backend émet message:new aux 3 rooms de rôle ; un compte
  //      multi-rôles (owner+sitter+walker) recevait le MÊME message plusieurs
  //      fois + rejeu à la reconnexion → unreadChat sur-comptait.
  //  (2) le badge optimiste local ne se réconciliait pas toujours avec la
  //      vérité serveur.
  // Fix : dédup par id de message (chaque message ne compte qu'1×) + resync
  // DÉBOUNCÉ sur la somme serveur des unreadCount après chaque bump/lecture
  // → le badge converge TOUJOURS vers le vrai total, sans flicker.
  final Set<String> _seenChatMsgIds = <String>{};
  Timer? _chatResyncTimer;

  /// Extrait l'id unique d'un message d'un payload `message:new`
  /// ({message:{_id|id}} | {sentMessage:{...}} | {messageId}). '' si absent.
  String _chatMsgId(Map<String, dynamic> map) {
    dynamic inner = map['message'] ?? map['sentMessage'];
    if (inner is Map) {
      final id = inner['_id'] ?? inner['id'];
      if (id != null && id.toString().isNotEmpty) return id.toString();
    }
    final mid = map['messageId'] ?? map['_id'] ?? map['id'];
    return mid?.toString() ?? '';
  }

  /// true si ce message a déjà été compté (dédup multi-rooms / rejeu / FCM+socket).
  bool _chatMsgSeenOrDupe(String msgId) {
    if (msgId.isEmpty) return false;
    if (_seenChatMsgIds.contains(msgId)) return true;
    _seenChatMsgIds.add(msgId);
    if (_seenChatMsgIds.length > 300) {
      final drop = _seenChatMsgIds.take(150).toList();
      for (final k in drop) {
        _seenChatMsgIds.remove(k);
      }
    }
    return false;
  }

  /// Resync DÉBOUNCÉ du badge chat sur la vérité serveur. Appelé après chaque
  /// bump optimiste / lecture de conversation : les appels rapprochés se
  /// regroupent en un seul fetch → badge final = somme serveur exacte.
  void scheduleChatBadgeResync({int ms = 1500}) {
    _chatResyncTimer?.cancel();
    _chatResyncTimer = Timer(Duration(milliseconds: ms), () {
      syncChatBadgeFromServer();
    });
  }

  bool _markSeenOrDupe(Map<String, dynamic> data) {
    final id = (data['id'] ?? data['_id'] ?? data['notificationId'] ?? '')
        .toString();
    if (id.isEmpty) return false;
    if (_seenNotifIds.contains(id)) return true;
    _seenNotifIds.add(id);
    // Cap the cache to avoid unbounded memory.
    if (_seenNotifIds.length > 200) {
      final drop = _seenNotifIds.take(100).toList();
      for (final k in drop) {
        _seenNotifIds.remove(k);
      }
    }
    return false;
  }

  // v401 — handler badge chat, enregistré via le multiplexeur message:new
  // (réf. stable = tear-off de méthode d'instance, égale entre appels en Dart
  // → addMessageNewListener idempotent, removeMessageNewListener ciblé).
  // v23.1 part 130 — ne bumpe PAS quand c'est NOUS qui envoyons (triggeredBy
  // ou message.senderId == moi). v23.1.390 — couvre aussi les demandes de
  // suivi / partages (pas de triggeredBy → on déduit du senderId).
  void _onSocketMessageNew(Map<String, dynamic> map) {
    try {
      final triggered = map['triggeredBy'];
      final triggeredId = triggered is Map ? triggered['userId']?.toString() : null;
      final profile = _storage.read<Map<String, dynamic>>('user_profile');
      final myId = profile?['id']?.toString();
      if (triggeredId != null && myId != null && triggeredId == myId) {
        return;
      }
      final inner = map['message'];
      if (inner is Map && myId != null) {
        final rawSender = inner['senderId'];
        final senderId = rawSender is Map
            ? (rawSender['_id'] ?? rawSender['id'])?.toString()
            : rawSender?.toString();
        if (senderId != null && senderId == myId) {
          return;
        }
      }
    } catch (_) {/* best-effort */}
    // v444 — dédup : un même message livré via plusieurs rooms de rôle (compte
    // multi-rôles) ou rejoué à la reconnexion ne doit compter qu'UNE fois.
    if (_chatMsgSeenOrDupe(_chatMsgId(map))) return;
    unreadChat.value = unreadChat.value + 1;
    _storage.write(_kUnreadChat, unreadChat.value);
    // Réconcilie sur la vérité serveur peu après (corrige tout écart).
    scheduleChatBadgeResync();
  }

  /// 609 (ZOE, 02/10) — à CHAQUE (re)connexion de la prise : listeners
  /// rattachés ET pastilles recalées sur le serveur. Avant, la reconnexion
  /// rattachait seulement les listeners : un message reçu pendant la coupure
  /// (réseau, changement de rôle, redémarrage du serveur) n'apparaissait
  /// qu'au retour au premier plan ou à l'ouverture de l'onglet Chat.
  void _onSocketConnected() {
    _attachSocketListener();
    HomeAlerts663.ping('socket'); // 663 — prise revenue : un événement a pu se perdre pendant la coupure
    HomeAlerts663.work('socket'); // 663 (G3) — … donc l'accueil relit aussi candidatures, réservations et demandes
    unawaited(syncChatBadgeFromServer());
    unawaited(refreshUnreadCount());
  }

  void _attachSocketListener() {
    try {
      final s = Get.find<SocketService>();
      // v23.1 part 43 — fix Daniel "message arrive mais pas de badge" :
      // Le backend emit 'message:new' (chat) ET 'notification.new' (notif
      // catalog). Avant on n'écoutait que notification.new, donc quand le
      // sync fallback /confirm-payment créait un message système sans
      // déclencher sendNotification (template manquant à l'époque), le badge
      // chat ne bumpait jamais. Maintenant on écoute aussi message:new pour
      // bump unreadChat directement, indépendamment du flux notification.
      // v401 — Daniel : "qd je recoi un message le badge 1 du menu ne vient
      // pas". On s'abonne au MULTIPLEXEUR message:new du SocketService avec une
      // RÉFÉRENCE STABLE (_onSocketMessageNew, tear-off de méthode). Avant, ce
      // listener faisait socket.off/on et était écrasé par les ChatController
      // (qui font pareil), puis carrément supprimé quand on quittait un chat.
      // Le mux garantit que le badge survit à l'ouverture/fermeture des chats.
      s.addMessageNewListener(_onSocketMessageNew);
      TeamChat676.attach(s); // 676 — `team:message`, `team:read`
      // v566 — synchro « lu / supprimé » entre appareils (iPhone ↔ Android ↔ site).
      s.socket?.off('notification.read');
      s.socket?.on('notification.read', _onSocketNotificationRead);
      s.socket?.off('notification.removed');
      s.socket?.on('notification.removed', _onSocketNotificationRemoved);
      // v599 — « lu » synchronisé : la conversation a été lue sur un autre de
      // mes appareils / profils (ou le site) → badge, liste, notification.
      s.socket?.off('conversation:read:self');
      s.socket?.on('conversation:read:self', _onSocketConversationReadSelf);
      s.socket?.off('notification.new');
      s.socket?.on('notification.new', (data) {
        try {
          // ignore: unnecessary_cast
          final map = data is Map ? Map<String, dynamic>.from(data as Map) : <String, dynamic>{};
          HomeAlerts663.ping('socket'); // 663 — les alertes de l'accueil se rechargent (regroupé)
          // 663 (G3 de ZOE) — événement de dossier (candidature acceptée, prix proposé / accepté / refusé,
          // réservation payée, demande fermée ou attribuée…) : l'en-tête, le bandeau et la liste de l'accueil se
          // relisent TOUT DE SUITE, sans tirer l'écran. Avant les deux sorties ci-dessous : une notification déjà
          // vue par le push ou une étape en double reste un événement. Un message de chat n'en est pas un.
          if (homeWorkType663(map['type'])) HomeAlerts663.work((map['type'] ?? '').toString());
          // v20.0.13 — skip if FCM handler already bumped the badge for
          // this notification id.
          if (_markSeenOrDupe(map)) {
            // ZOE 664 — message suivant d'une conversation non lue : même notification (compteurs déjà faits), mais
            // c'est un nouveau message. La porte commune l'affiche une fois, et rien si le push l'a déjà montré.
            if (ForegroundAlert664.isChat((map['type'] ?? '').toString())) ForegroundAlert664.fromSocket(map);
            return;
          }
          // 09/12 (lot E) — même étape (type + réservation) déjà reçue sous
          // une AUTRE notification il y a moins de 5 min : un seul affichage.
          if (StepDedup0912.isDuplicate(map)) return;
          final type = (map['type'] as String?) ?? '';
          final lower = type.toLowerCase();
          unreadCount.value = unreadCount.value + 1;
          // v591 — audit du 26/09 : une nouvelle demande près de moi
          // n'apparaissait sur l'accueil qu'au tirage vers le bas. On recharge
          // le fil des demandes dès que la notification arrive.
          if (lower == 'new_request_nearby' && Get.isRegistered<PostsController>()) {
            unawaited(Get.find<PostsController>().loadReservationRequests());
          }
          // 612 (ZOE) — une candidature arrive : la liste des candidats du
          // propriétaire se recharge tout de suite (bandeau « N candidats »),
          // même si l'événement `application:new` s'est perdu.
          if ((lower == 'application_new' || lower == 'application_pricing_updated') &&
              Get.isRegistered<ApplicationsController>()) {
            // 620 — dates posées : les candidatures sont recalculées
            // (totaux réels) et la liste des candidats se recharge.
            unawaited(Get.find<ApplicationsController>().loadApplications());
          }
          // 651b (ZOE) — carte « Mes candidatures » de l'accueil prestataire :
          // rechargée dès qu'une candidature / proposition de prix bouge.
          pingMyApplications651(lower);

          // v23.1.182 — Daniel : "il faut jme deco et reco pour voir la
          // nouvelle notif au lieu que se soit instentanee". Le backend
          // envoie maintenant la notif complète (id, createdAt,
          // recipientRole) dans le payload socket. On insère direct la
          // notif EN TÊTE de la liste pour que l'écran Notifications se
          // mette à jour en temps réel sans refetch.
          try {
            final hasId = (map['id'] ?? map['_id'] ?? map['notificationId']) != null;
            if (hasId) {
              final notifJson = <String, dynamic>{
                'id': (map['id'] ?? map['_id'] ?? map['notificationId']).toString(),
                'recipientRole': (map['recipientRole'] ?? '').toString(),
                'recipientId': (map['recipientId'] ?? '').toString(),
                'actorRole': (map['actorRole'] ?? '').toString(),
                'actorId': (map['actorId'] ?? '').toString(),
                'type': type,
                'title': (map['title'] ?? '').toString(),
                'body': (map['body'] ?? '').toString(),
                'data': map['data'] is Map
                    ? Map<String, dynamic>.from(map['data'] as Map)
                    : <String, dynamic>{},
                'readAt': null,
                'createdAt': map['createdAt'] ?? DateTime.now().toUtc().toIso8601String(),
              };
              final newNotif = AppNotificationModel.fromJson(notifJson);
              // Dedupe : si la notif est déjà dans la liste (cas où
              // loadInitial a tourné en parallèle), on ne l'ajoute pas.
              final exists = notifications.any((n) => n.id == newNotif.id);
              if (!exists && newNotif.id.isNotEmpty) {
                notifications.insert(0, newNotif);
              }
            }
          } catch (_) {/* defensive */}

          // v18.9.7 — badges par onglet selon la sémantique de l'event.
          // Chaque type de notification n'arrive que sur UN seul rôle
          // (ex: application_accepted va toujours à walker/sitter,
          // jamais à owner) donc on peut router sans vérifier le rôle.
          //
          // ACCUEIL  (unreadHome)
          //   - Owner   : booking_accepted (provider a accepté ma
          //               demande directe), application_new (provider
          //               a postulé sur mon post).
          //   - Provider: booking_new (owner m'a envoyé une demande
          //               directe à traiter).
          //
          // RÉSERVATIONS  (unreadBookings)
          //   - Owner   : PAYMENT_SUCCESS, PAYMENT_FAILED (suite de
          //               mon paiement).
          //   - Provider: application_accepted (owner a accepté ma
          //               candidature → une booking existe désormais
          //               en attente de paiement), PAYMENT_SUCCESS,
          //               booking_paid (owner a payé ma booking).
          //
          // CHAT  (unreadChat)
          //   - Les deux : NEW_MESSAGE (y compris le welcome auto
          //                envoyé par le backend juste après paiement).
          //
          // BOOKING_MUTUALLY_ACCEPTED, BOOKING_PAID_CHAT_UNLOCKED,
          // NEW_REVIEW, BOOKING_COMPLETED : pas de badge dédié
          // (visibles dans unreadCount + écran Notifications).
          // 21/12 (ZOE) — envoyé aussi aux AUTRES profils de la personne (bannière app ouverte) : l'Accueil et les
          // Réservations du profil actif ne bougent pas, ce n'est pas son dossier.
          final otherProfile2112 = ForegroundAlert664.forOtherProfileNow(map);
          if (otherProfile2112) {
            // ni Accueil ni Réservations
          } else if (lower == 'new_message') {
            // v23.1.317 — Daniel : "notifs en double / badges qui reviennent".
            // Le badge chat est DÉJÀ incrémenté par l'event socket `message:new`
            // (handler dédié plus haut). On re-bumpait ICI aussi sur le
            // notification.new type new_message → +2 par message reçu. On ne
            // bump plus ici : `message:new` est l'unique source de vérité du
            // badge chat (le feed, lui, reste alimenté par notification.new).
          } else if (lower == 'payment_success' ||
              lower == 'payment_failed' ||
              lower == 'booking_paid' ||
              lower == 'application_accepted') {
            unreadBookings.value = unreadBookings.value + 1;
            _storage.write(_kUnreadBookings, unreadBookings.value);
          } else if (lower == 'booking_new' ||
              lower == 'application_new' ||
              lower == 'application_pricing_updated' || // 620
              lower == 'booking_accepted') {
            unreadHome.value = unreadHome.value + 1;
            _storage.write(_kUnreadHome, unreadHome.value);
          } else if (lower.startsWith('service_')) {
            // v23.1.270 — Daniel : badge réservation "animal récupéré / rendu /
            // confirmation". Les events de confirmation de service
            // (service_started, service_completion_request, service_confirmed,
            // service_disputed) n'avaient pas de listener → le badge "action
            // requise" de l'onglet Réservations n'était mis à jour qu'au refresh
            // 30s. On recharge les réservations immédiatement → badge instantané.
            unreadBookings.value = unreadBookings.value + 1;
            _storage.write(_kUnreadBookings, unreadBookings.value);
            _reloadBookingControllers();
          }

          // v23.1.296 — Daniel : "les notifs amis et famille, rajoute-les au
          // bandeau sans que ça infecte le système de notif des paiements". On
          // affiche un toast in-app UNIQUEMENT pour les types ami/famille
          // (les paiements n'ont volontairement pas de bandeau). Le titre et le
          // corps sont DÉJÀ localisés côté backend (notificationSender) → on les
          // utilise tels quels, sans .tr.
          // v23.1.329 — Daniel : "les demandes d'amis, je ne veux PAS de pop-up
          // bleu, juste dans le bandeau notif (cloche) + voir le profil du
          // demandeur". On SUPPRIME le toast pour les demandes REÇUES
          // (friend_request_received / family_invitation_received /
          // live_tracking_request_received) : elles restent dans le feed avec
          // Accepter/Refuser + nom + photo. On garde le toast pour les AUTRES
          // events ami/famille (ex. demande ACCEPTÉE = retour positif utile).
          // 664 — bannière à patte, app ouverte, pour TOUS les événements (demandes d'ami, de famille et de suivi
          // reçues : toujours dans la cloche seulement). Le push passe d'abord ; la prise temps réel n'affiche que
          // s'il n'est pas arrivé (notifications refusées, pas de jeton) : jamais deux fois.
          ForegroundAlert664.fromSocket(map);
        } catch (_) {}
      });
    } catch (_) {
      // SocketService not registered yet — listener will be re-attached on next onInit.
    }
  }

  // ─── v566 — synchro « lu / supprimé » entre appareils ─────────────────────
  // Daniel (18/09) : « quand je mets une notification en lu sur un appareil, les
  // autres doivent se synchroniser ». Le serveur émet, après chaque changement :
  //   notification.read    { ids: [...] | all: true, unreadCount, at }
  //   notification.removed { ids: [...] | all: true, unreadCount, at }
  // On met à jour la liste + la cloche SANS recharger, et on retire de la barre
  // système les notifications correspondantes. Hors ligne : `refreshAll()` au
  // retour au premier plan (didChangeAppLifecycleState) reprend l'état serveur.
  ({bool all, Set<String> ids, int? unread}) _parseSync(dynamic data) {
    final map = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
    final rawIds = map['ids'];
    final ids = rawIds is List
        ? rawIds.map((e) => e.toString()).where((e) => e.isNotEmpty).toSet()
        : <String>{};
    // 610 (ZOE) — la cloche et l'icône comptent les 3 profils de la personne :
    // on ne lit QUE `totalUnreadCount`. `unreadCount` est le compteur du seul
    // profil de la salle (gardé pour les apps ≤ 609) ; l'appliquer ici
    // ramènerait la cloche au nombre d'un seul profil.
    final u = map['totalUnreadCount'];
    final unread = u is num ? u.toInt() : int.tryParse(u?.toString() ?? '');
    return (all: map['all'] == true, ids: ids, unread: unread);
  }

  void _applyServerUnread(int? unread) {
    if (unread != null && unread >= 0) {
      unreadCount.value = unread;
      if (unread == 0) _dismissSystem(all: true, ids: const <String>{}, unread: 0);
    } else {
      // Ancien serveur (sans total) : on relit la vérité.
      refreshUnreadCount();
    }
  }

  void _dismissSystem({
    required bool all,
    required Set<String> ids,
    int? unread,
    List<({String title, String body})> contents = const [],
  }) {
    try {
      if (Get.isRegistered<PushNotificationService>()) {
        Get.find<PushNotificationService>().dismissSystemNotifications(
          all: all,
          ids: ids,
          unreadCount: unread,
          contents: contents,
        );
      }
    } catch (_) {/* best-effort */}
  }

  /// 664 — ce qui peut quitter la barre du téléphone : les notifications lues. Un texte porté aussi par une
  /// notification NON lue n'est jamais retiré (deux « Nouveau candidat » identiques : celle à traiter reste). Pure.
  static ({Set<String> ids, List<({String title, String body})> contents}) traySweep664(
      List<AppNotificationModel> items) {
    final keep = <({String title, String body})>{
      for (final n in items)
        if (n.isUnread) (title: n.title, body: n.body),
    };
    return (
      ids: <String>{
        for (final n in items)
          if (!n.isUnread && n.id.isNotEmpty) n.id,
      },
      contents: <({String title, String body})>[
        for (final n in items)
          if (!n.isUnread && !keep.contains((title: n.title, body: n.body))) (title: n.title, body: n.body),
      ],
    );
  }

  void _onSocketNotificationRead(dynamic data) {
    try {
      final sync = _parseSync(data);
      final now = DateTime.now().toUtc();
      final contents = <({String title, String body})>[];
      var changed = false;
      for (var i = 0; i < notifications.length; i++) {
        final n = notifications[i];
        if (!(sync.all || sync.ids.contains(n.id))) continue;
        contents.add((title: n.title, body: n.body));
        if (n.isUnread) {
          notifications[i] = n.copyWith(readAt: now);
          changed = true;
        }
      }
      if (changed) notifications.refresh();
      _applyServerUnread(sync.unread);
      _dismissSystem(all: sync.all, ids: sync.ids, unread: sync.unread, contents: contents);
    } catch (e) {
      AppLogger.logError('notification.read sync failed', error: e);
    }
  }

  /// v599 — une conversation vient d'être lue ailleurs (iPhone, Android,
  /// site) par MOI : compteur de la conversation à 0 dans la liste, badge du
  /// menu recalé sur le serveur, notification téléphone du fil retirée.
  void _onSocketConversationReadSelf(dynamic data) {
    try {
      final map = data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{};
      final cid = (map['conversationId'] ?? '').toString();
      if (cid.isEmpty) return;
      try {
        if (Get.isRegistered<ChatController>()) {
          Get.find<ChatController>().markConversationReadLocally(cid);
        }
      } catch (_) {/* best-effort */}
      try {
        if (Get.isRegistered<SitterChatController>()) {
          Get.find<SitterChatController>().markConversationReadLocally(cid);
        }
      } catch (_) {/* best-effort */}
      scheduleChatBadgeResync(ms: 300);
      HomeAlerts663.ping('socket'); // 663 — fil lu ailleurs : la carte « … t'a écrit » se recale
      try {
        if (Get.isRegistered<PushNotificationService>()) {
          Get.find<PushNotificationService>().dismissConversationNotification(cid);
        }
      } catch (_) {/* best-effort */}
    } catch (e) {
      AppLogger.logError('conversation:read:self sync failed', error: e);
    }
  }

  void _onSocketNotificationRemoved(dynamic data) {
    try {
      final sync = _parseSync(data);
      final contents = <({String title, String body})>[];
      if (sync.all) {
        notifications.clear();
        nextCursor.value = null;
      } else if (sync.ids.isNotEmpty) {
        for (final n in notifications) {
          if (sync.ids.contains(n.id)) contents.add((title: n.title, body: n.body));
        }
        notifications.removeWhere((n) => sync.ids.contains(n.id));
      }
      _applyServerUnread(sync.unread);
      _dismissSystem(all: sync.all, ids: sync.ids, unread: sync.unread, contents: contents);
    } catch (e) {
      AppLogger.logError('notification.removed sync failed', error: e);
    }
  }

  /// v566 — supprimer UNE notification (DELETE /notifications/my/:id). Optimiste ;
  /// les autres appareils sont prévenus par `notification.removed`.
  Future<void> deleteNotification(AppNotificationModel item) async {
    final index = notifications.indexWhere((e) => e.id == item.id);
    if (index != -1) notifications.removeAt(index);
    try {
      await _repository.deleteNotification(item.id);
      await refreshUnreadCount();
    } catch (e) {
      AppLogger.logError('Delete notification failed', error: e);
      if (index != -1 && !notifications.any((n) => n.id == item.id)) {
        notifications.insert(index.clamp(0, notifications.length), item);
      }
    }
  }

  /// v566 — tout effacer (DELETE /notifications/my/clear).
  /// v599 — lot choisi dans la cloche : marquer lu. Optimiste, puis serveur.
  Future<void> markManyAsRead(Iterable<String> ids) async {
    final set = ids.where((e) => e.isNotEmpty).toSet();
    if (set.isEmpty) return;
    final now = DateTime.now().toUtc();
    for (var i = 0; i < notifications.length; i++) {
      final n = notifications[i];
      if (set.contains(n.id) && n.isUnread) {
        notifications[i] = n.copyWith(readAt: now);
      }
    }
    notifications.refresh();
    try {
      await _repository.markReadBatch(set.toList());
      await refreshUnreadCount();
    } catch (e) {
      AppLogger.logError('Mark many read failed', error: e);
      await loadInitial();
    }
  }

  /// 610 (ZOE, 04/10) — Daniel : « ouvrir la cloche et voir une notification =
  /// lue ». Avant, seule une ligne TOUCHÉE (ou « Tout marquer comme lu ») était
  /// lue : ouvrir la cloche laissait tout en non lu, donc le compteur de la
  /// cloche et le badge de l'icône ne retombaient jamais.
  /// Les notifications affichées sont lues côté serveur ; la ligne garde son
  /// style « nouveau » le temps de la visite (l'écran s'en charge), puis le
  /// compteur et le badge prennent la vérité serveur. Ne lève jamais.
  final Set<String> _seenSent = <String>{};
  Future<void> markSeen(Iterable<String> ids) async {
    final set = ids.where((e) => e.isNotEmpty && !_seenSent.contains(e)).toSet();
    if (set.isEmpty) return;
    _seenSent.addAll(set);
    if (_seenSent.length > 600) {
      _seenSent.removeAll(_seenSent.take(300).toList());
    }
    try {
      // Le serveur borne un lot à 200 ids.
      final list = set.toList();
      for (var i = 0; i < list.length; i += 200) {
        await _repository.markReadBatch(
            list.sublist(i, i + 200 > list.length ? list.length : i + 200));
      }
      // Lues aussi en local (même sans l'écho de la prise temps réel).
      final now = DateTime.now().toUtc();
      var changed = false;
      for (var i = 0; i < notifications.length; i++) {
        final n = notifications[i];
        if (set.contains(n.id) && n.isUnread) {
          notifications[i] = n.copyWith(readAt: now);
          changed = true;
        }
      }
      if (changed) notifications.refresh();
    } catch (e) {
      _seenSent.removeAll(set);
      AppLogger.logError('Mark seen failed', error: e);
    }
    await refreshUnreadCount();
  }

  /// v599 — lot choisi dans la cloche : supprimer. Optimiste, puis serveur.
  Future<void> deleteMany(Iterable<String> ids) async {
    final set = ids.where((e) => e.isNotEmpty).toSet();
    if (set.isEmpty) return;
    final backup = notifications.toList();
    notifications.removeWhere((n) => set.contains(n.id));
    try {
      await _repository.deleteBatch(set.toList());
      await refreshUnreadCount();
    } catch (e) {
      AppLogger.logError('Delete many failed', error: e);
      notifications.assignAll(backup);
    }
  }

  Future<void> clearAll() async {
    final backup = notifications.toList();
    notifications.clear();
    try {
      await _repository.clearAll();
      unreadCount.value = 0;
      nextCursor.value = null;
    } catch (e) {
      AppLogger.logError('Clear notifications failed', error: e);
      notifications.assignAll(backup);
    }
  }

  /// v23.1.270 — recharge les contrôleurs de réservation (silencieux) à
  /// l'arrivée d'un event service_* pour rafraîchir le badge "action requise"
  /// de l'onglet Réservations en temps réel, quel que soit le rôle actif.
  void _reloadBookingControllers() {
    try {
      if (Get.isRegistered<BookingsController>()) {
        Get.find<BookingsController>().loadBookings(silent: true, force: true);
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'notifications_controller', error: e, stack: st);
      /* defensive */
    }
    try {
      if (Get.isRegistered<SitterBookingsController>()) {
        Get.find<SitterBookingsController>().loadBookings(silent: true, force: true);
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'notifications_controller', error: e, stack: st);
      /* defensive */
    }
    try {
      if (Get.isRegistered<WalkerBookingsController>()) {
        Get.find<WalkerBookingsController>().loadBookings(silent: true, force: true);
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'notifications_controller', error: e, stack: st);
      /* defensive */
    }
  }

  void clearChatBadge() {
    unreadChat.value = 0;
    _storage.write(_kUnreadChat, 0);
  }

  void clearBookingsBadge() {
    unreadBookings.value = 0;
    _storage.write(_kUnreadBookings, 0);
  }

  // v18.9 — clear du badge Accueil (tap sur l'onglet 0).
  void clearHomeBadge() {
    unreadHome.value = 0;
    _storage.write(_kUnreadHome, 0);
  }

  // v20.0.13 — Helpers appelés par le handler FCM (push_notification_service)
  // pour incrémenter le badge immédiatement à l'arrivée de la notif, sans
  // attendre que l'event socket parallèle n'arrive. Idempotents : si le socket
  // arrive après avec le même event, le total peut être un peu gonflé mais il
  // sera resync au prochain clear ou refreshUnreadCount().
  void bumpUnreadHomeImmediate() {
    unreadHome.value = unreadHome.value + 1;
    _storage.write(_kUnreadHome, unreadHome.value);
  }

  void bumpUnreadCountImmediate() {
    // 663 (G3) — ce compteur n'est avancé que par un push HORS CHAT reçu app ouverte : c'est un événement de
    // dossier, l'accueil relit ce qu'il affiche (même si la prise temps réel est tombée). AVANT d'avancer le
    // compteur : l'accueil qui écoute aussi la cloche ne lance pas une seconde lecture identique.
    HomeAlerts663.work('push');
    unreadCount.value = unreadCount.value + 1;
    // 610 — la cloche compte les 3 profils ; la prise temps réel ne prévient que
    // le profil actif. Après un push, on recale sur le serveur (débounce).
    _unreadResyncTimer?.cancel();
    _unreadResyncTimer = Timer(const Duration(milliseconds: 1500), () {
      unawaited(refreshUnreadCount());
    });
  }

  Timer? _unreadResyncTimer;

  // v23.1 part 44 — chat + bookings counterparts so the foreground FCM
  // handler can update those badges immediately too. Without these the
  // bottom-nav Chat / Réservations badges only updated when the parallel
  // socket event arrived, which lagged behind the phone push by 1-2s in
  // the field (and never arrived at all when the socket was offline).
  void bumpUnreadChatImmediate({String? messageId}) {
    // v444 — dédup PARTAGÉE avec le socket message:new : si ce message a déjà
    // été compté (FCM push + socket arrivent en parallèle), on ne re-bumpe pas ;
    // on réconcilie quand même sur la vérité serveur.
    if (messageId != null && _chatMsgSeenOrDupe(messageId)) {
      scheduleChatBadgeResync();
      return;
    }
    unreadChat.value = unreadChat.value + 1;
    _storage.write(_kUnreadChat, unreadChat.value);
    scheduleChatBadgeResync();
  }

  void bumpUnreadBookingsImmediate() {
    unreadBookings.value = unreadBookings.value + 1;
    _storage.write(_kUnreadBookings, unreadBookings.value);
  }

  // v20.0.13 — public wrapper around the dedup helper so the FCM handler
  // can check + register a notification id before bumping the badge.
  bool markSeenOrDupePublic(Map<String, dynamic> data) {
    return _markSeenOrDupe(data);
  }

  /// 657 (raccord 2) — vrai PENDANT la première écriture du compteur lu au
  /// serveur depuis la création du contrôleur. GetX prévient tous les
  /// écouteurs à la première écriture d'un Rx, même quand la valeur ne change
  /// pas : chaque démarrage relançait réservations, candidatures, amis,
  /// fidélité, Top Sitter… comme si une notification venait d'arriver, alors
  /// que tout venait d'être chargé au montage. Les écouteurs l'ignorent avec
  /// PERF657=on ; une vraie notification (prise temps réel, push) n'est
  /// jamais concernée.
  bool get unreadFirstSync657 => _unreadFirstSync657;
  bool _unreadFirstSync657 = false;
  bool _unreadSyncedOnce657 = false;

  Future<void> refreshUnreadCount() async {
    try {
      final n = await _repository.getUnreadCount();
      _unreadFirstSync657 = !_unreadSyncedOnce657;
      _unreadSyncedOnce657 = true;
      try {
        unreadCount.value = n;
      } finally {
        _unreadFirstSync657 = false;
      }
      // 610 — plus rien de non lu : la barre système (et le point de l'icône
      // Android, qui la reflète) est vidée aussi.
      if (n == 0) _dismissSystem(all: true, ids: const <String>{}, unread: 0);
      // v566 — vérité serveur → badge de l'icône recalé même si la valeur n'a pas changé
      // (retour au premier plan : un push reçu app fermée a pu poser un autre nombre).
      AppBadgeService.set(n, force: true);
    } catch (e) {
      AppLogger.logError('Unread count failed', error: e);
    }
  }

  Future<void> loadInitial() async {
    isLoading.value = true;
    errorMessage.value = '';
    nextCursor.value = null;

    try {
      final result = await _repository.getMyNotifications(
        limit: _pageLimit,
        cursor: null,
      );
      notifications.assignAll(result.notifications);
      nextCursor.value = result.nextCursor;
      await refreshUnreadCount();
      // 664 — action faite pendant que l'app était fermée (le serveur a passé la notification en lue) : elle
      // quitte aussi la barre du téléphone. Les non lues y restent.
      final sweep664 = traySweep664(notifications);
      if (unreadCount.value > 0 && sweep664.ids.isNotEmpty) {
        _dismissSystem(all: false, ids: sweep664.ids, unread: unreadCount.value, contents: sweep664.contents);
      }
      // v23.1.323 — recale le badge chat sur le vrai total serveur (fire-and-forget).
      syncChatBadgeFromServer();
    } on ApiException catch (e) {
      // 656 — écran ouvert sans session : refus attendu (aucun jeton), pas
      // une panne. Ni ligne au journal, ni message technique à l'écran.
      if (e.statusCode == null && !hasSession656) {
        errorMessage.value = '';
        notifications.clear();
        return;
      }
      AppLog655.error('LOAD_FAILED', screen: 'notifications', error: e);
      errorMessage.value = e.message;
      notifications.clear();
    } catch (e) {
      AppLog655.error('LOAD_FAILED', screen: 'notifications', error: e);
      errorMessage.value = e.toString();
      notifications.clear();
    } finally {
      isLoading.value = false;
    }
  }

  /// v23.1.323 — Daniel : "à chaque ouverture de l'app, 7 messages en badge".
  /// Le badge chat était un compteur LOCAL (storage + bumps socket) jamais
  /// réconcilié → il se ré-inflate à la reconnexion (replay) et reste collé.
  /// Ici on le recale sur la VÉRITÉ serveur : somme des unreadCount des
  /// conversations (POST /:id/read remet bien à 0 quand on lit). Fire-and-forget.
  /// 657 (raccord 2) — nombre de recalages lancés (voir le retour au premier
  /// plan : un seul recalage au lieu de deux).
  int _chatSyncs657 = 0;

  Future<void> syncChatBadgeFromServer() async {
    _chatSyncs657++;
    try {
      final chatRepo = ChatRepository(Get.find<ApiClient>());
      // 676 — pastille Messages = conversations + fil « HoPetSit » (0 quand il est éteint).
      final Future<int> team676 = TeamChat676.resume();
      final convs = await chatRepo.getChatList();
      // v448 — AUDIT MESSAGERIE : DÉDUP par interlocuteur AVANT de sommer. Le
      // backend peut renvoyer 2 conversations pour la même personne (un fil
      // réservation + un fil amis) ; la liste de chat n'en AFFICHE qu'une (la
      // plus récente, via _dedupByOtherParty). Sans dédup ici, le badge
      // additionnait aussi l'unread du fil CACHÉ → « badge N alors que 0 visible »
      // impossible à faire descendre. On ne compte donc que le fil visible par
      // personne (même clé que la liste).
      int ts(Map m) {
        final v = m['lastMessageAt'] ?? m['lastMessageTime'] ?? m['updatedAt'];
        if (v is int) return v;
        return DateTime.tryParse(v?.toString() ?? '')?.millisecondsSinceEpoch ?? 0;
      }

      final byKey = <String, Map<String, dynamic>>{};
      for (final it in convs) {
        final op = it['otherParty'];
        final otherId =
            (op is Map ? (op['id'] ?? op['_id']) : null)?.toString() ?? '';
        final key = otherId.isNotEmpty
            ? 'u:$otherId'
            : 'c:${(it['_id'] ?? it['id'] ?? '').toString()}';
        final existing = byKey[key];
        if (existing == null || ts(it) >= ts(existing)) byKey[key] = it;
      }
      int total = 0;
      for (final c in byKey.values) {
        final u = c['unreadCount'];
        if (u is num) total += u.toInt();
      }
      if (total < 0) total = 0;
      total += await team676;
      unreadChat.value = total;
      _storage.write(_kUnreadChat, total);
    } catch (_) {
      // best-effort : en cas d'échec réseau, on garde le badge courant.
    }
  }

  Future<void> loadMore() async {
    final cursor = nextCursor.value;
    if (cursor == null || cursor.isEmpty || isLoadingMore.value) return;

    isLoadingMore.value = true;
    try {
      final result = await _repository.getMyNotifications(
        limit: _pageLimit,
        cursor: cursor,
      );
      if (result.notifications.isEmpty) {
        nextCursor.value = null;
        return;
      }
      final existingIds = notifications.map((e) => e.id).toSet();
      for (final n in result.notifications) {
        if (!existingIds.contains(n.id)) {
          notifications.add(n);
        }
      }
      nextCursor.value = result.nextCursor;
    } catch (e) {
      AppLogger.logError('Load more notifications failed', error: e);
    } finally {
      isLoadingMore.value = false;
    }
  }

  Future<void> markAsRead(AppNotificationModel item) async {
    if (!item.isUnread) return;
    try {
      await _repository.markAsRead(item.id);
      final i = notifications.indexWhere((e) => e.id == item.id);
      if (i != -1) {
        notifications[i] = item.copyWith(readAt: DateTime.now().toUtc());
        notifications.refresh();
      }
      await refreshUnreadCount();
    } on ApiException catch (e) {
      AppLogger.logError('Mark notification read failed', error: e.message);
    } catch (e) {
      AppLogger.logError('Mark notification read failed', error: e);
    }
  }

  Future<void> markAllAsRead() async {
    try {
      await _repository.markAllAsRead();
      final now = DateTime.now().toUtc();
      for (var i = 0; i < notifications.length; i++) {
        if (notifications[i].isUnread) {
          notifications[i] = notifications[i].copyWith(readAt: now);
        }
      }
      notifications.refresh();
      unreadCount.value = 0;
      _dismissSystem(all: true, ids: const <String>{}, unread: 0); // 610
    } on ApiException catch (e) {
      AppLogger.logError('Mark all read failed', error: e.message);
    } catch (e) {
      AppLogger.logError('Mark all read failed', error: e);
    }
  }

  /// 656 — y a-t-il une session ? Même lecture du jeton qu'ApiClient
  /// (magasin sécurisé, puis ancien stockage) : sans jeton, tout appel
  /// authentifié est refusé avant même de partir.
  bool get hasSession656 {
    try {
      final t = SecureTokenStore.currentToken();
      return t != null && t.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  /// Rafraîchissement AUTOMATIQUE (retour au premier plan, push reçu, tirer
  /// pour rafraîchir). 656 — le journal de l'app montrait `LOAD_FAILED`
  /// écran `notifications` « jeton manquant » sur des téléphones non
  /// connectés : sans session, on ne lance rien et on ne garde rien à l'écran.
  Future<void> refreshAll() async {
    if (!hasSession656) {
      notifications.clear();
      nextCursor.value = null;
      errorMessage.value = '';
      return;
    }
    await loadInitial();
  }
}
