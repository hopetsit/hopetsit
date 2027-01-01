import 'package:hopetsit/views/chat_shared/chat_pair676.dart' show ChatPairs676;
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/home_alerts663.dart'; // 663 — alertes de l'accueil
import 'package:hopetsit/services/foreground_alert664.dart'; // 664 — bannière à patte + son, app ouverte
import 'package:hopetsit/services/notif_sound664.dart'; // 664
import 'dart:async' show Completer, unawaited;
import 'dart:convert';
import 'dart:io' show Platform;

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/widgets.dart' show AppLifecycleListener, AppLifecycleState, WidgetsBinding;
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/services/app_badge_service.dart';
import 'package:hopetsit/services/deep_link_service.dart';
// v23.1.319 — Daniel (audit) : routage du tap PUSH vers l'écran Notifications.
import 'package:hopetsit/views/notifications/notifications_screen.dart';
import 'package:hopetsit/widgets/active_benefits_row.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';

/// Push notification service for HopeTSIT.
///
/// Handles:
///   - Permissions (iOS + Android 13+)
///   - Retrieving / refreshing the FCM token and sending it to the backend
///   - Foreground messages (shown as local notifications)
///   - Background messages (via registered background handler)
///   - Tap handling (opening a chat thread, an offer, etc.)
///
/// The backend is expected to expose a POST endpoint to register the token
/// and to send push notifications with the following data payload shape:
///
/// ```
/// {
///   "type": "message" | "offer" | "booking" | "generic",
///   "thread_id": "...",      // when type == message
///   "offer_id":  "...",      // when type == offer
///   "booking_id": "...",     // when type == booking
///   "title": "...",
///   "body":  "..."
/// }
/// ```
class PushNotificationService extends GetxService {
  PushNotificationService({
    FirebaseMessaging? messaging,
    FlutterLocalNotificationsPlugin? localNotifications,
  }) : _messaging = messaging ?? FirebaseMessaging.instance,
       _localNotifications =
           localNotifications ?? FlutterLocalNotificationsPlugin();

  final FirebaseMessaging _messaging;
  final FlutterLocalNotificationsPlugin _localNotifications;

  final RxnString fcmToken = RxnString();

  // v567 — CANAUX « v2 ». Android FIGE un canal à sa création : sur les
  // téléphones passés par le build 565 (fichiers son absents de l'AAB), les
  // canaux `hopetsit_<son>` ont été créés MUETS et le restent à vie, même
  // après mise à jour (et un canal supprimé puis recréé sous le même id
  // retrouve ses anciens réglages). Seule issue : de nouveaux identifiants.
  // Le serveur envoie `hopetsit_<son>_v2` ; une ancienne app qui ne connaît
  // pas ce canal retombe sur le canal par défaut du manifeste.
  static final Int64List _vibration = Int64List.fromList(<int>[0, 220, 120, 260]);

  static AndroidNotificationChannel _soundChannel(String id, String label, String raw) =>
      AndroidNotificationChannel(
        'hopetsit_${id}_v2',
        'HoPetSit — $label',
        description: 'HoPetSit notifications ($label).',
        importance: Importance.max,
        playSound: true,
        sound: RawResourceAndroidNotificationSound(raw),
        enableVibration: true,
        vibrationPattern: _vibration,
        enableLights: true,
      );

  /// Canal par défaut : bip moderne `chime` (res/raw/chime.wav).
  static final AndroidNotificationChannel _androidChannel =
      _soundChannel('default', 'notifications', 'chime');

  static final List<AndroidNotificationChannel> _soundChannels =
      <AndroidNotificationChannel>[
    _soundChannel('frog', 'frog', 'frog'),
    _soundChannel('bark', 'bark', 'bark'),
    _soundChannel('meow', 'meow', 'meow'),
    _soundChannel('tweet', 'owl', 'tweet'),
    AndroidNotificationChannel(
      'hopetsit_vibrate_v2',
      'HoPetSit — vibrate',
      description: 'HoPetSit notifications with vibration only.',
      importance: Importance.max,
      playSound: false,
      enableVibration: true,
      vibrationPattern: _vibration,
    ),
    const AndroidNotificationChannel(
      'hopetsit_silent_v2',
      'HoPetSit — silent',
      description: 'HoPetSit silent notifications.',
      importance: Importance.low,
      playSound: false,
      enableVibration: false,
    ),
  ];

  /// Anciens canaux (≤ 566) à retirer des réglages du téléphone.
  static const List<String> _legacyChannelIds = <String>[
    'hopetsit_default_channel',
    'hopetsit_frog',
    'hopetsit_bark',
    'hopetsit_meow',
    'hopetsit_tweet',
    'hopetsit_vibrate',
    'hopetsit_silent',
  ];

  /// Canal Android à utiliser pour un son (§2) — `default` → canal historique.
  static AndroidNotificationChannel channelForSound(String? sound) {
    final s = (sound ?? '').trim().toLowerCase();
    for (final c in _soundChannels) {
      if (c.id == 'hopetsit_${s}_v2') return c;
    }
    return _androidChannel;
  }

  /// v566 — petite icône de notification Android (res/drawable-*/ic_notification.png,
  /// protégée du réducteur de ressources par res/raw/keep.xml).
  static const String _smallIcon = 'ic_notification';
  static const Color _accent = Color(0xFFE53715);

  /// v566 — identifiant STABLE de la notification locale affichée pour une
  /// notification serveur : permet de la retirer de la barre système quand elle
  /// est lue sur un autre appareil (événement socket `notification.read`).
  static int localIdFor(String notificationId) =>
      notificationId.hashCode & 0x7fffffff;

  /// v599 — le push est-il un message de chat ?
  static bool _isChatType(Map<String, dynamic> data) {
    final t = (data['type'] ?? data['notificationType'] ?? '')
        .toString()
        .toLowerCase();
    return t == 'new_message' || t == 'message' || t == 'message_new';
  }

  bool _systemBannersAuthorized = false;

  /// v583 (lot A, fenêtre ATT) — vrai dès que la fenêtre SYSTÈME des
  /// notifications a été posée pendant cette session (démarrage d'un compte
  /// connecté, ou question à l'entrée dans l'app). La demande de suivi
  /// publicitaire d'Apple (MetaEventsService) ne se présente JAMAIS dans la
  /// même session : une seule fenêtre système par lancement.
  static bool systemPromptRequestedThisSession = false;

  /// 606 (ZOE, refus Apple 2.1 du 01/10) — vrai PENDANT qu'une question
  /// « notifications » est en cours (explication maison + fenêtre système).
  /// La fenêtre de suivi publicitaire (ATT) attend que ce soit fini, puis
  /// s'affiche JUSTE APRÈS, dans la même session (avant : jamais la même
  /// session → un examinateur qui ne relance pas l'app ne la voyait jamais).
  static int _notificationFlowsInFlight = 0;
  static bool get notificationFlowBusy => _notificationFlowsInFlight > 0;

  /// v566 — vrai sur iOS quand la bannière SYSTÈME s'affiche déjà pour un push reçu
  /// app ouverte (autorisation accordée + setForegroundNotificationPresentationOptions).
  /// Sert à ne pas afficher EN PLUS le bandeau in-app (demandes d'ami / famille).
  /// 664 — toujours faux : app ouverte, l'affichage vient de l'app (ForegroundAlert664), jamais du système.
  bool get iosShowsSystemBannerInForeground => false;

  /// Les notifications du système sont-elles autorisées (app en arrière-plan ou fermée) ?
  bool get systemBannersAuthorized => _systemBannersAuthorized;

  bool _initialized = false;

  AppLifecycleListener? _lifecycle664;
  bool? _iosSystemShows664;

  /// 664 — iPhone : qui affiche ? App à l'écran = HoPetSit (bandeau à patte, son choisi) ; sinon = iOS.
  Future<void> _syncIosPresentation664(AppLifecycleState? state) async {
    final bool system = !ForegroundAlert664.onScreen(state);
    if (_iosSystemShows664 == system) return;
    _iosSystemShows664 = system;
    try {
      await _messaging.setForegroundNotificationPresentationOptions(alert: system, badge: true, sound: system);
    } catch (e) {
      _iosSystemShows664 = null;
      debugPrint('presentation options failed: $e');
    }
  }

  // ─── 663 (lot PUSH) — « Recevoir les alertes sur cet appareil après déconnexion » ───
  // Éteint par défaut. Allumé ET notifications autorisées par le téléphone : à la déconnexion, le serveur garde
  // l'appareil pour un push GÉNÉRIQUE (ni nom, ni adresse, ni prix, ni code). Le tap demande la connexion puis
  // ouvre le bon dossier (route mémorisée). Révoqué : connexion d'un compte sur l'appareil (serveur), réglage
  // éteint ou autorisation retirée (vérifié au lancement sans session, route sans session).
  static const String keepAfterLogoutKey663 = 'push663_after_logout';
  static const String signedOutKeptKey663 = 'push663_signed_out_kept';
  static final RxBool keepAfterLogout663 = RxBool(_readBool663(keepAfterLogoutKey663));

  static bool _readBool663(String key) {
    try {
      return GetStorage().read(key) == true;
    } catch (_) {
      return false;
    }
  }

  static void _writeBool663(String key, bool v) {
    try {
      GetStorage().write(key, v);
    } catch (_) {}
  }

  /// 663 — change le réglage (mémorisé sur l'appareil).
  static void setKeepAfterLogout663(bool v) {
    keepAfterLogout663.value = v;
    _writeBool663(keepAfterLogoutKey663, v);
  }

  /// 663 — règle pure (testée) : l'appareil est gardé à la déconnexion seulement si le réglage est allumé ET si le
  /// téléphone autorise vraiment les notifications.
  static bool shouldKeepAfterLogout663(bool settingOn, AuthorizationStatus? status) =>
      settingOn &&
      (status == AuthorizationStatus.authorized ||
          status == AuthorizationStatus.provisional);

  /// 663 — règle pure (testée) : au lancement SANS session, un appareil gardé doit être retiré si le réglage a été
  /// éteint ou si l'autorisation du téléphone n'est plus là.
  static bool shouldRevokeSignedOut663(
          {required bool kept, required bool settingOn, AuthorizationStatus? status}) =>
      kept && !shouldKeepAfterLogout663(settingOn, status);

  /// 607 (PAM) — tests d'intégration seulement : la fenêtre SYSTÈME de
  /// notifications ne peut pas être touchée par un test et masquait l'écran
  /// (simulateur réinstallé par `flutter test`). Jamais vrai dans l'app.
  static bool skipInitForIntegrationTests = false;

  /// Must be called once at app startup (after Firebase.initializeApp).
  Future<PushNotificationService> init() async {
    if (_initialized) return this;
    if (skipInitForIntegrationTests) return this;

    // Écouter avant la première attente du système.
    // Refresh the cached token whenever Firebase rotates it.
    _messaging.onTokenRefresh.listen((String newToken) {
      fcmToken.value = newToken;
      debugPrint('FCM token refreshed');
      _registeredOk654 = false;
      if (_hasSession()) unawaited(_registerOrRetry(newToken));
    });

    // Foreground message handler.
    FirebaseMessaging.onMessage.listen(_onForegroundMessage);

    // Handler when the user taps a notification while the app is in
    // background (but still alive).
    FirebaseMessaging.onMessageOpenedApp.listen(_onMessageOpened);
    _initialized = true;

    try {
      // v583 NEO — plus de demande d'autorisation au tout premier lancement,
      // AVANT l'inscription (audit du 23/09 : la fenêtre iOS s'ouvrait sur
      // l'écran d'accueil, sans explication). Sans session et sans réponse
      // antérieure, on attend l'entrée dans l'app : askAfterEntryIfUndecided()
      // explique d'abord pourquoi, puis pose la question système.
      // Un compte déjà connecté garde le comportement d'avant.
      final current = await _messaging.getNotificationSettings();
      // v583 (BOB, 25/09) — Android ne renvoie JAMAIS `notDetermined`
      // (« denied » avant toute demande) : la règle NEO ne tenait que sur
      // iOS et la fenêtre système s'ouvrait dès l'écran visiteur sur Samsung
      // (vu sur l'émulateur). `isUndecided` combine le statut et un drapeau
      // « déjà demandé » mémorisé sur l'appareil.
      // 676 (ZOE) — iPhone en notifications discrètes : compte aussi comme
      // « jamais répondu » (aucune fenêtre sur l'écran visiteur).
      final undecided = canStillAsk676(current.authorizationStatus);
      // 622 (PAM, mesuré au simulateur le 25/10) — le jeton n'était demandé
      // QU'APRÈS la réponse à la fenêtre système : un compte connecté qui
      // laissait la question ouverte (ou fermait l'app dessus) n'enregistrait
      // AUCUN jeton au lancement (aucun appareil daté du lancement côté
      // serveur). Le jeton FCM ne dépend pas de l'autorisation : on le
      // demande tout de suite, en parallèle de la question.
      if (_hasSession()) unawaited(_startRegistration());
      if (undecided && !_hasSession()) {
        _systemBannersAuthorized = false;
      } else {
        // iOS: request permission. Android 13+ also needs POST_NOTIFICATIONS.
        // 676 — notifications discrètes : la vraie question reste à poser,
        // comme pour une personne qui n'a jamais répondu.
        if (canStillAsk676(current.authorizationStatus)) {
          systemPromptRequestedThisSession = true; // v583 — fenêtre posée
          _markPromptAsked();
        }
        _notificationFlowsInFlight++; // 606 — l'ATT attend la réponse
        try {
          final settings = await _messaging.requestPermission(
            alert: true,
            badge: true,
            sound: true,
            provisional: false,
          );
          _systemBannersAuthorized =
              settings.authorizationStatus == AuthorizationStatus.authorized ||
                  settings.authorizationStatus == AuthorizationStatus.provisional;
          _answered676();
        } finally {
          _notificationFlowsInFlight--;
        }
      }

    } catch (e) {
      debugPrint('Push permission unavailable: ${e.runtimeType}');
    }

    try {
      // Configure local notifications (used for foreground messages).
      // v566 — audit : petite icône MONOCHROME (patte blanche, drawable vectoriel).
      // `@mipmap/ic_launcher` (icône pleine, opaque) donnait un carré blanc dans
      // la barre d'état Android.
      const AndroidInitializationSettings androidInit =
          AndroidInitializationSettings(_smallIcon);
      // v583 NEO — ne demande RIEN ici : la seule demande est celle de
      // FirebaseMessaging (ci-dessus ou askAfterEntryIfUndecided), qui couvre
      // aussi les notifications locales sur iOS. Laisser `true` rouvrait la
      // fenêtre système au premier lancement.
      const DarwinInitializationSettings iosInit = DarwinInitializationSettings(
        requestAlertPermission: false,
        requestBadgePermission: false,
        requestSoundPermission: false,
      );
      const InitializationSettings initSettings = InitializationSettings(
        android: androidInit,
        iOS: iosInit,
      );
      await _localNotifications.initialize(
        initSettings,
        onDidReceiveNotificationResponse: _onLocalNotificationTap,
      );
      final androidPlugin = _localNotifications
          .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin>();
      await androidPlugin?.createNotificationChannel(_androidChannel);
      // v567 — retire les canaux figés des builds ≤ 566 (voir plus haut).
      for (final id in _legacyChannelIds) {
        try {
          await androidPlugin?.deleteNotificationChannel(id);
        } catch (_) {}
      }
      // v565 — canaux par son (créés au démarrage, idempotent).
      for (final c in _soundChannels) {
        try {
          await androidPlugin?.createNotificationChannel(c);
        } catch (e) {
          debugPrint('createNotificationChannel ${c.id} failed: $e');
        }
      }

    } catch (e) {
      debugPrint('Push local unavailable: ${e.runtimeType}');
    }

    try {
      // 664 — iPhone, app OUVERTE : la bannière et le son viennent de l'app (bannière à patte, son choisi), pas du
      // système. Avant, iOS affichait SA bannière : un mode de concentration la coupait, avec son son, et l'essai
      // de Daniel du 13/12 ne montrait rien en haut de l'écran. Un seul affichage, un seul son par événement.
      // Dès que l'app n'est plus à l'écran, c'est iOS qui affiche et qui sonne (sinon : silence total pendant les
      // secondes où l'on quitte l'app, vu sur iPhone le 13/12).
      if (!kIsWeb && Platform.isIOS) {
        await _syncIosPresentation664(WidgetsBinding.instance.lifecycleState);
        _lifecycle664 ??= AppLifecycleListener(onStateChange: (s) => unawaited(_syncIosPresentation664(s)));
      }

    } catch (e) {
      debugPrint('Push presentation unavailable: ${e.runtimeType}');
    }

    try {
      // Handle the very first notification that launched the app (cold start).
      final RemoteMessage? initialMessage =
          await _messaging.getInitialMessage();
      if (initialMessage != null) {
        _onMessageOpened(initialMessage);
      } else {
        // v602 (ZOE) — app FERMÉE puis relancée par le tap sur une
        // notification affichée par l'app elle-même (message reçu au premier
        // plan sur Android) : ce tap n'était jamais routé (seulement journalisé
        // dans main.dart) → l'app s'ouvrait sur l'accueil.
        try {
          final launch =
              await _localNotifications.getNotificationAppLaunchDetails();
          final resp = launch?.notificationResponse;
          if (launch?.didNotificationLaunchApp == true && resp != null) {
            _onLocalNotificationTap(resp);
          }
        } catch (e) {
          debugPrint('local launch details failed: $e');
        }
      }
    } catch (e) {
      debugPrint('Push cold start unavailable: ${e.runtimeType}');
    }

    try {
      // v566 — audit : l'obtention du jeton vient APRÈS l'installation des écouteurs et
      // dans son propre try/catch. Avant, sur iOS, un `getToken()` qui levait
      // `apns-token-not-set` (jeton APNs pas encore prêt : premier lancement, réseau
      // lent) sautait TOUT le reste de init() : ni affichage au premier plan, ni
      // ouverture du bon écran au tap, ni onTokenRefresh pour cette session.
      // Sans session au lancement : jeton obtenu (enregistré à la connexion).
      // 654 — et AUSSI quand la session est arrivée PENDANT ce démarrage
      // (lien d'un e-mail qui ouvre l'app et connecte : la session n'existait
      // pas au début de init(), existait à la fin → ni l'un ni l'autre des
      // deux appels ne partait, aucun jeton enregistré pour ce lancement).
      // 663 (lot PUSH) — iPhone : firebase_messaging 16.5.0 + scènes iOS (UIScene, plugins enregistrés APRÈS
      // le lancement) peut manquer son propre `registerForRemoteNotifications` (corrigé en amont dans 16.7.0,
      // « register for APNs when UIScene plugins miss launch callbacks »). `setAutoInitEnabled(true)` relance cet
      // enregistrement côté natif ; sans effet de bord quand il a déjà eu lieu (l'auto-init est déjà allumée).
      if (!kIsWeb && Platform.isIOS) {
        try {
          await _messaging.setAutoInitEnabled(true);
        } catch (e) {
          debugPrint('setAutoInitEnabled failed: $e');
        }
      }
      if (!_registeredOk654) unawaited(_startRegistration());
      if (!_hasSession()) unawaited(_revokeSignedOutIfNeeded663());
    } catch (e, st) {
      // Never crash the app because of notifications.
      debugPrint('Push notification init failed: $e\n$st');
    }

    return this;
  }

  /// Clé locale : la fenêtre système des notifications a déjà été posée sur
  /// cet appareil (Android ne sait pas le dire lui-même).
  static const String promptAskedKey = 'notif_prompt_asked_v583';

  static bool _promptAskedBefore() {
    try {
      return GetStorage().read(promptAskedKey) == true;
    } catch (_) {
      return false;
    }
  }

  static void _markPromptAsked() {
    try {
      GetStorage().write(promptAskedKey, true);
    } catch (_) {}
  }

  /// « Jamais répondu » : iOS = `notDetermined` ; Android = pas encore
  /// autorisé ET fenêtre jamais posée sur cet appareil. Règle pure, testée.
  static bool isUndecided(AuthorizationStatus status,
      {bool? isAndroid, bool? askedBefore}) {
    final android = isAndroid ?? (!kIsWeb && Platform.isAndroid);
    if (!android) return status == AuthorizationStatus.notDetermined;
    if (status == AuthorizationStatus.authorized ||
        status == AuthorizationStatus.provisional) {
      return false;
    }
    return !(askedBefore ?? _promptAskedBefore());
  }

  /// 676 (ZOE) — change à chaque réponse à la fenêtre du téléphone. Sur
  /// iOS 27 cette fenêtre ne met plus l'app en retrait : les cartes « Active
  /// les notifications » relisent l'état ici, sans attendre un retour.
  static final ValueNotifier<int> permissionAnswered676 = ValueNotifier<int>(0);
  static void _answered676() => permissionAnswered676.value++;

  /// 676 (point 12) — la VRAIE question du téléphone peut-elle encore être
  /// posée ? Jamais répondu, ou iPhone passé en notifications discrètes
  /// (« provisoire ») sans avoir répondu. Règle pure, testée.
  static bool canStillAsk676(AuthorizationStatus status,
      {bool? isAndroid, bool? askedBefore}) {
    final android = isAndroid ?? (!kIsWeb && Platform.isAndroid);
    if (!android && status == AuthorizationStatus.provisional) return true;
    return isUndecided(status, isAndroid: android, askedBefore: askedBefore);
  }

  /// Coupe-circuit de compilation : `--dart-define=QUIET_NOTIF_676=false`.
  static const bool kQuiet676 = bool.fromEnvironment('QUIET_NOTIF_676', defaultValue: true);

  Future<bool>? _quiet676;

  /// 676 (point 12) — iPhone SEULEMENT : la personne quitte « Demande
  /// publiée » sans avoir répondu à la question des notifications → iOS
  /// accepte de livrer des notifications DISCRÈTES (centre de notifications,
  /// ni son ni bannière) sans rien demander. La vraie question reste possible
  /// ensuite ([canStillAsk676]). Une réponse déjà donnée (oui ou non) n'est
  /// jamais touchée ; Android : ne fait rien. Ne lève jamais. Renvoie vrai si
  /// les notifications discrètes viennent d'être accordées.
  Future<bool> quietIfUndecided676({bool? isIOS}) {
    final bool ios = isIOS ?? (!kIsWeb && Platform.isIOS);
    if (!kQuiet676 || !ios || skipInitForIntegrationTests) return Future<bool>.value(false);
    return _quiet676 ??= _quietIfUndecided676().whenComplete(() => _quiet676 = null);
  }

  Future<bool> _quietIfUndecided676() async {
    try {
      final st = await _messaging.getNotificationSettings();
      if (st.authorizationStatus != AuthorizationStatus.notDetermined) return false;
      final settings = await _messaging.requestPermission(
          alert: true, badge: true, sound: true, provisional: true);
      if (settings.authorizationStatus != AuthorizationStatus.provisional) return false;
      _systemBannersAuthorized = true;
      _registeredOk654 = false; // le serveur apprend « provisional »
      unawaited(_fetchAndRegisterToken());
      return true;
    } catch (e) {
      debugPrint('quietIfUndecided676 failed: ${e.runtimeType}');
      return false;
    }
  }

  bool _hasSession() {
    try {
      if (!Get.isRegistered<ApiClient>()) return false;
      final t = Get.find<ApiClient>().authToken;
      return t != null && t.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  Future<void>? _entryAsk;

  /// v583 NEO — question « notifications » posée à l'entrée dans l'app
  /// (inscription ou connexion), une seule fois par session, et seulement si
  /// l'utilisateur n'a jamais répondu. Une phrase par rôle explique d'abord
  /// à quoi elles servent ; « Activer » ouvre ensuite la fenêtre système.
  /// « Plus tard » ne consomme pas la fenêtre système : elle sera posée au
  /// lancement suivant (compte connecté → comportement d'avant).
  /// Plusieurs appelants attendent le MÊME Future (connexion + assistant).
  Future<void> askAfterEntryIfUndecided({String? role}) {
    // 649 — après une demande publiée, c'est l'écran « Demande publiée » qui
    // pose la question (au bon moment, avec la bonne raison) : la question
    // générale de l'entrée attend le prochain passage.
    if (deferEntryAsk649) return Future<void>.value();
    return _entryAsk ??= _askAfterEntryTracked(role);
  }

  /// 649 — vrai pendant que l'écran « Demande publiée » se charge de la
  /// question « notifications ».
  static bool deferEntryAsk649 = false;

  /// 606 — marque la question « notifications » comme en cours dès l'appel
  /// (délai d'affichage compris) : la fenêtre ATT passe toujours APRÈS.
  Future<void> _askAfterEntryTracked(String? role) async {
    // 612 (ZOE) — tests d'intégration seulement (jamais vrai dans l'app) : la
    // fenêtre SYSTÈME ne peut pas être touchée par un test et couvre l'écran.
    if (skipInitForIntegrationTests) return;
    _notificationFlowsInFlight++;
    try {
      await _askAfterEntry(role);
    } finally {
      _notificationFlowsInFlight--;
    }
  }

  Future<void> _askAfterEntry(String? role) async {
    if (skipInitForIntegrationTests) return; // 607 — tests d'intégration
    try {
      // Laisse l'accueil s'afficher (Get.offAll) avant la fenêtre.
      await Future.delayed(const Duration(milliseconds: 1800));
      final current = await _messaging.getNotificationSettings();
      if (!canStillAsk676(current.authorizationStatus)) return; // 676 — discrètes : la question reste à poser
      final r = (role ?? '').toLowerCase();
      final bodyKey = r.contains('walker')
          ? 'neo583_notif_walker'
          : r.contains('sitter')
              ? 'neo583_notif_sitter'
              : 'neo583_notif_owner';
      final choice = Completer<bool>();
      await Get.dialog<void>(
        CustomConfirmationDialog(
          message: bodyKey.tr,
          yesText: 'neo583_notif_allow'.tr,
          cancelText: 'neo583_notif_later'.tr,
          onYes: () {
            if (!choice.isCompleted) choice.complete(true);
          },
          onCancel: () {
            if (!choice.isCompleted) choice.complete(false);
          },
        ),
        barrierDismissible: false,
      );
      final ok = choice.isCompleted ? await choice.future : false;
      if (!ok) return;
      systemPromptRequestedThisSession = true; // v583 — fenêtre posée
      _markPromptAsked();
      final settings = await _messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
        provisional: false,
      );
      _systemBannersAuthorized =
          settings.authorizationStatus == AuthorizationStatus.authorized ||
              settings.authorizationStatus == AuthorizationStatus.provisional;
      _answered676();
      if (_systemBannersAuthorized) {
        unawaited(_fetchAndRegisterToken());
      }
    } catch (e) {
      debugPrint('askAfterEntryIfUndecided failed: $e');
    }
  }

  /// v566 — jeton FCM : attend le jeton APNs sur iOS (jusqu'à 3 s), puis réessaie
  /// jusqu'à 3 fois (10 s, 30 s, 60 s) si le jeton n'est pas encore disponible.
  Future<void>? _startingRegistration;

  Future<void> _startRegistration() =>
      _startingRegistration ??= _fetchAndRegisterToken()
          .whenComplete(() => _startingRegistration = null);

  Future<void> _fetchAndRegisterToken({int attempt = 0}) async {
    try {
      if (!kIsWeb && Platform.isIOS) {
        String? apnsToken = await _messaging.getAPNSToken();
        for (int i = 0; i < 6 && (apnsToken == null || apnsToken.isEmpty); i++) {
          await Future.delayed(const Duration(milliseconds: 500));
          apnsToken = await _messaging.getAPNSToken();
        }
        if (apnsToken == null || apnsToken.isEmpty) throw StateError('APNs pending');
      }
      final token = await _messaging.getToken();
      if (token != null && token.isNotEmpty) {
        fcmToken.value = token;
        if (!_hasSession()) return;
        final bool ok = await _registerTokenOnBackend(token);
        // 654 — avant : on s'arrêtait ici même si le serveur n'avait PAS
        // reçu le jeton (réseau coupé, serveur qui se réveille). Sans
        // session, rien à réessayer : la connexion enregistrera le jeton.
        if (ok || !_hasSession()) return;
      }
    } catch (e) {
      debugPrint('FCM getToken failed (attempt $attempt): ${e.runtimeType}');
    }
    const delays = <int>[10, 30, 60];
    if (attempt < delays.length) {
      await Future.delayed(Duration(seconds: delays[attempt]));
      if (!_registeredOk654 && _hasSession()) {
        await _fetchAndRegisterToken(attempt: attempt + 1);
      }
    }
  }

  /// 654 — vrai quand le serveur a bien reçu le jeton de cet appareil pour
  /// la session en cours (remis à faux à la déconnexion).
  bool _registeredOk654 = false;
  bool get registeredOk654 => _registeredOk654;
  Future<bool>? _ensure654;

  /// 654 (notifications du propriétaire) — s'assure que le serveur connaît
  /// le jeton de cet appareil pour le compte connecté. Ne fait rien si c'est
  /// déjà fait pendant ce lancement. Appelé à l'ouverture de l'accueil, de
  /// « Mes candidats », après toute connexion et tout changement de rôle.
  /// Le jeton ne dépend PAS de l'autorisation : il est enregistré même si
  /// les notifications sont refusées (elles marcheront dès qu'elles seront
  /// autorisées dans les Réglages). Ne lève jamais.
  Future<bool> ensureRegistered654() {
    if (skipInitForIntegrationTests || kIsWeb) return Future<bool>.value(false);
    if (_registeredOk654) return Future<bool>.value(true);
    if (!_hasSession()) return Future<bool>.value(false);
    return _ensure654 ??= _ensureRegistered654().whenComplete(() => _ensure654 = null);
  }

  Future<bool> _ensureRegistered654() async {
    try {
      String? token = fcmToken.value;
      if (token == null || token.isEmpty) {
        if (Platform.isIOS) {
          String? apnsToken = await _messaging.getAPNSToken();
          for (int i = 0; i < 6 && (apnsToken == null || apnsToken.isEmpty); i++) {
            await Future.delayed(const Duration(milliseconds: 500));
            apnsToken = await _messaging.getAPNSToken();
          }
          if (apnsToken == null || apnsToken.isEmpty) return false;
        }
        token = await _messaging.getToken();
        fcmToken.value = token;
      }
      if (token == null || token.isEmpty) return false;
      return await _registerTokenOnBackend(token);
    } catch (e) {
      debugPrint('FCM ensureRegistered654 failed: $e');
      return false;
    }
  }

  /// 654 — état de l'autorisation joint à l'enregistrement du jeton
  /// (`authorized` | `provisional` | `denied` | `undecided`), pour que le
  /// serveur puisse distinguer « a l'app » de « peut vraiment être prévenu ».
  /// Champ ignoré par un serveur qui ne le connaît pas. Pure, testée.
  static String permissionLabel654(AuthorizationStatus? status,
      {bool? isAndroid, bool? askedBefore}) {
    if (status == null) return '';
    if (status == AuthorizationStatus.authorized) return 'authorized';
    if (status == AuthorizationStatus.provisional) return 'provisional';
    return isUndecided(status, isAndroid: isAndroid, askedBefore: askedBefore)
        ? 'undecided'
        : 'denied';
  }

  /// Subscribe to a topic (e.g. "offers_fr") to receive targeted pushes
  /// (new offers, promotions, etc.).
  Future<void> subscribeToTopic(String topic) async {
    try {
      await _messaging.subscribeToTopic(topic);
    } catch (e) {
      debugPrint('Subscribe to topic $topic failed: $e');
    }
  }

  Future<void> unsubscribeFromTopic(String topic) async {
    try {
      await _messaging.unsubscribeFromTopic(topic);
    } catch (e) {
      debugPrint('Unsubscribe from topic $topic failed: $e');
    }
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  Future<void> _onForegroundMessage(RemoteMessage message) async {
    debugPrint('FCM foreground: ${message.messageId}');
    // 657 — une notification arrive : une donnée a changé côté serveur,
    // plus aucune lecture « tout juste faite » n'est resservie.
    Perf657.touch();
    // 663 (lot ACCUEIL) — les alertes de l'accueil se rechargent (regroupé, sans rafale).
    HomeAlerts663.ping('push');
    // v566 — push « badge seul » (notification lue / supprimée sur un autre appareil) :
    // rien à afficher, on recale seulement la cloche et le badge de l'icône.
    if ((message.data['type'] ?? '').toString() == 'badge_sync') {
      final n = int.tryParse((message.data['unreadCount'] ?? '').toString());
      if (n != null) unawaited(AppBadgeService.set(n, force: true));
      try {
        if (Get.isRegistered<NotificationsController>()) {
          unawaited(Get.find<NotificationsController>().refreshUnreadCount());
        }
      } catch (_) {/* best-effort */}
      return;
    }
    // 09/12 (lot E) — un même événement (type + réservation) arrivé deux fois
    // sous deux notifications : une seule bannière, un seul compteur.
    if (StepDedup0912.isDuplicate(message.data)) {
      debugPrint('FCM foreground: doublon d\'étape ignoré');
      return;
    }
    final notification = message.notification;
    final title = notification?.title ?? message.data['title'] ?? 'HoPetSit';
    final body = notification?.body ?? message.data['body'] ?? '';

    // v20.0.13 — Increment the home/notifications badge IMMEDIATELY from the
    // FCM handler, in addition to the socket listener in NotificationsController.
    // Previously only the socket incremented the badge, so if FCM delivered the
    // push slightly earlier than the socket event the user saw the notification
    // pop up but the bottom-nav badge stayed at 0 for up to a few seconds.
    // Both paths now update the badge whichever arrives first.
    try {
      if (Get.isRegistered<NotificationsController>()) {
        final nc = Get.find<NotificationsController>();
        // v20.0.13 — dedup: if this notification id has already been seen
        // (by a faster socket event), skip — otherwise record it so the
        // incoming socket event won't double-increment.
        final data = Map<String, dynamic>.from(message.data);
        final alreadySeen = nc.markSeenOrDupePublic(data);
        if (!alreadySeen) {
          final rawType =
              (data['type'] ?? data['notificationType'] ?? '')
                  .toString()
                  .toLowerCase();
          // 651b — « Mes candidatures » de l'accueil prestataire à jour.
          pingMyApplications651(rawType);
          final homeTypes = {
            'booking_new',
            'application_new',
            'booking_accepted',
            'provider_sent_request_walker',
            'provider_sent_request_sitter',
            'direct_request',
          };
          // v23.1 part 44 — fix Daniel "badge chat n'apparaît pas".
          // Foreground FCM handler only bumped unreadHome; chat-type
          // notifs (NEW_MESSAGE) had to wait for the socket to bump
          // the chat badge. When the socket was slow / not yet
          // connected, the notif arrived as a phone push but the
          // bottom-nav Chat badge stayed at 0.
          final chatTypes = {
            'new_message',
            'message',
            'message_new',
          };
          final bookingTypes = {
            'booking_paid',
            'booking_paid_owner',
            'payment_success',
            'application_accepted',
          };
          // 21/12 (ZOE) — pour un AUTRE profil de la personne : cloche et Chat oui (ils réunissent les 3 profils),
          // Accueil et Réservations du profil actif non (ce n'est pas son dossier).
          final otherProfile2112 = ForegroundAlert664.forOtherProfileNow(data);
          if (otherProfile2112 && !chatTypes.contains(rawType)) {
            // rien sur l'Accueil ni les Réservations du profil actif
          } else if (homeTypes.contains(rawType)) {
            nc.bumpUnreadHomeImmediate();
          } else if (chatTypes.contains(rawType)) {
            // v444 — passe l'id du message (si présent dans le payload FCM) pour
            // PARTAGER la dédup avec le socket message:new → un même message
            // n'incrémente le badge qu'une fois (sinon le resync corrige).
            final msgId = (data['messageId'] ??
                    data['message_id'] ??
                    data['msgId'] ??
                    '')
                .toString();
            nc.bumpUnreadChatImmediate(
                messageId: msgId.isNotEmpty ? msgId : null);
          } else if (bookingTypes.contains(rawType)) {
            nc.bumpUnreadBookingsImmediate();
          }
          // v448 — AUDIT : la CLOCHE (unreadCount) ne doit compter QUE les
          // notifications qui créent vraiment un doc Notification côté serveur.
          // Les messages chat alimentent le badge CHAT (unreadChat) et NON la
          // cloche → sinon la cloche sur-compte (« 5 » alors que la liste des
          // notifications en a 0). On saute donc le bump cloche pour les types
          // chat ; refreshUnreadCount() reste la vérité serveur au resume/ouverture.
          if (!chatTypes.contains(rawType)) {
            nc.bumpUnreadCountImmediate();
          }
          // v23.1 part 123 — Daniel : "profil verifier par admin mais pas
          // de badge vérifié". Quand admin approuve à distance, refetch
          // /users/me/benefits pour que le banner KYC passe au vert.
          if (rawType == 'kyc_verified' || rawType == 'kyc_rejected') {
            try {
              ActiveBenefitsRow.notifyChanged();
            } catch (_) {/* best-effort */}
          }
        }
      }
    } catch (_) {
      // Non-blocking: if the controller is not registered (rare), socket
      // will still catch up when it arrives.
    }

    // 664 — APP OUVERTE : une seule porte (bannière à patte + son choisi), partagée avec la prise temps réel.
    NotifSound664.learnFromServer(message.data['sound']?.toString());
    final outcome = ForegroundAlert664.show(
      payload: message.data,
      title: title,
      body: body,
      sound: message.data['sound']?.toString(),
    );
    // App en train d'être quittée : sur iPhone, iOS affiche et sonne ; sur Android, on pose la notification ici.
    if (outcome == AlertOutcome664.hidden && !kIsWeb && Platform.isIOS) return;
    if (outcome != AlertOutcome664.noScreen && outcome != AlertOutcome664.hidden) return;
    // Aucun écran prêt (tout premier instant du démarrage) : notification du système, comme avant.

    // v568 — Daniel : « mon téléphone ne vibre pas ». App OUVERTE : on vibre
    // nous-mêmes (en plus du canal), sauf si l'utilisateur a choisi
    // « silencieux ». App fermée : c'est le canal Android v2 qui vibre.
    try {
      final fgSound = (message.data['sound'] ?? '').toString().trim().toLowerCase();
      if (fgSound != 'silent') unawaited(HapticFeedback.vibrate());
    } catch (_) {}


    final String payload = jsonEncode(message.data);

    // v565 — §2 : le push porte `data.sound` ('default'|'bark'|'meow'|'tweet'|
    // 'vibrate'|'silent') pour l'affichage en premier plan → canal Android
    // correspondant / son APNs `<sound>.caf` sur iOS.
    final sound = (message.data['sound'] ?? '').toString().trim().toLowerCase();
    final channel = channelForSound(sound);
    final bool silent = sound == 'silent';
    final bool vibrateOnly = sound == 'vibrate';
    // v567 — `default` (ou vide) = bip moderne `chime`.
    final bool customSound = !(silent || vibrateOnly);
    final String soundFile = (sound == 'frog' || sound == 'bark' || sound == 'meow' || sound == 'tweet') ? sound : 'chime';

    final serverId = (message.data['notificationId'] ?? '').toString();
    // v599 (ZOE) — Daniel : « à chaque message, pas besoin ». Un message de
    // chat : (1) conversation OUVERTE à l'écran → aucune notification ;
    // (2) sinon UNE notification par conversation (id local + tag Android
    // stables « conv:<id> » → le 2e message remplace le 1er, texte ou vocal).
    final chatConversationId = _isChatType(message.data)
        ? (message.data['conversationId'] ?? '').toString()
        : '';
    if (chatConversationId.isNotEmpty &&
        (chatConversationId == SocketService.visibleConversationId || ChatPairs676.isOpen(chatConversationId))) {
      debugPrint('FCM foreground: conversation ouverte → pas de notification');
      return;
    }
    final String? androidTag =
        chatConversationId.isNotEmpty ? 'conv:$chatConversationId' : null;
    final int localId = chatConversationId.isNotEmpty
        ? localIdFor('conv:$chatConversationId')
        : (serverId.isNotEmpty ? localIdFor(serverId) : message.hashCode);

    NotificationDetails details({required bool withCustomSound}) {
      final ch = withCustomSound ? channel : _androidChannel;
      return NotificationDetails(
        android: AndroidNotificationDetails(
          ch.id,
          ch.name,
          channelDescription: ch.description,
          importance: silent ? Importance.low : Importance.high,
          priority: silent ? Priority.low : Priority.high,
          icon: _smallIcon,
          color: _accent,
          tag: androidTag,
          playSound: !(silent || vibrateOnly),
          sound: withCustomSound && customSound
              ? RawResourceAndroidNotificationSound(soundFile)
              : null,
          enableVibration: !silent,
          vibrationPattern: silent ? null : _vibration,
        ),
        iOS: DarwinNotificationDetails(
          presentAlert: true,
          presentBadge: true,
          presentSound: !(silent || vibrateOnly),
          sound: withCustomSound && customSound ? '$soundFile.caf' : null,
          threadIdentifier: androidTag,
        ),
      );
    }

    // v566 — audit : dans l'AAB 565 le réducteur de ressources avait retiré
    // frog/bark/tweet.wav → `show` levait `invalid_sound` et la notification au
    // premier plan n'était JAMAIS affichée. Les fichiers sont désormais protégés
    // (res/raw/keep.xml) ; en plus, si le son manque quand même, on affiche la
    // notification sur le canal par défaut plutôt que de la perdre.
    try {
      await _localNotifications.show(
        localId,
        title,
        body,
        details(withCustomSound: true),
        payload: payload,
      );
    } catch (e) {
      debugPrint('Local notification with custom sound failed ($e) → default channel');
      try {
        await _localNotifications.show(
          localId,
          title,
          body,
          details(withCustomSound: false),
          payload: payload,
        );
      } catch (e2) {
        debugPrint('Local notification failed: $e2');
      }
    }
  }

  /// v599 — la conversation [conversationId] a été lue (ici ou ailleurs) :
  /// retire du téléphone la notification de ce fil (locale = id stable
  /// `conv:` + id ; Android : aussi celles affichées par le système, qui
  /// portent le même tag posé par le serveur).
  Future<void> dismissConversationNotification(String conversationId) async {
    if (conversationId.isEmpty) return;
    final tag = 'conv:$conversationId';
    try {
      await _localNotifications.cancel(localIdFor(tag));
      if (!kIsWeb && Platform.isAndroid) {
        final active = await _localNotifications.getActiveNotifications();
        for (final a in active) {
          if (a.tag == tag && a.id != null) {
            await _localNotifications.cancel(a.id!, tag: a.tag);
          }
        }
      }
    } catch (e) {
      debugPrint('dismissConversationNotification failed: $e');
    }
  }

  /// v566 — Daniel : « quand je mets une notification en lu sur un appareil, les
  /// autres doivent se synchroniser ». Retire de la barre système ce qui vient
  /// d'être lu / supprimé ailleurs :
  ///   • tout lu, ou plus aucune non lue → on vide la barre (`cancelAll`, qui
  ///     retire aussi les notifications affichées par le système / FCM) ;
  ///   • sinon → la notification locale de chaque id (identifiant stable
  ///     `localIdFor`) et, sur Android, les notifications système au même
  ///     titre + corps (celles affichées par FCM app fermée n'ont pas notre id).
  Future<void> dismissSystemNotifications({
    bool all = false,
    Iterable<String> ids = const <String>[],
    int? unreadCount,
    Iterable<({String title, String body})> contents =
        const <({String title, String body})>[],
  }) async {
    try {
      if (all || (unreadCount != null && unreadCount <= 0)) {
        await _localNotifications.cancelAll();
        return;
      }
      for (final id in ids) {
        if (id.isEmpty) continue;
        await _localNotifications.cancel(localIdFor(id));
      }
      if (!kIsWeb && Platform.isAndroid && contents.isNotEmpty) {
        final active = await _localNotifications.getActiveNotifications();
        for (final a in active) {
          final match = contents.any((c) =>
              c.title.isNotEmpty &&
              (a.title ?? '') == c.title &&
              (a.body ?? '') == c.body);
          if (match && a.id != null) {
            await _localNotifications.cancel(a.id!, tag: a.tag);
          }
        }
      }
    } catch (e) {
      debugPrint('dismissSystemNotifications failed: $e');
    }
  }

  // ─── 667 (paquet « Push » de Daniel, 14/12) — balade : grande image et deux boutons ───
  // Le serveur dit tout dans `data` (textes déjà traduits) : `rich667`, `open667` (« Voir la balade »), `write667`
  // (« Écrire à Inès »), `chat667` (la conversation). iPhone : l'extension PushExtension pose l'image et les boutons.
  // Android : le message arrive sans bloc « notification », c'est [showRichAndroid667] qui l'affiche, app fermée
  // comprise (gestionnaire d'arrière-plan).

  /// Identifiants des boutons (mêmes mots dans PushExtension/NotificationService.swift).
  static const String kActionOpen667 = 'open667';
  static const String kActionWrite667 = 'write667';

  /// Destination d'un bouton, ou null (→ ouverture normale de la notification). Pure, testée.
  static String? routeForAction667(String? action, Map<String, dynamic> data) {
    if (action != kActionWrite667) return null;
    final chat = (data['chat667'] ?? '').toString();
    return chat.startsWith('/chat/') ? chat : null;
  }

  static bool isRich667(Map<String, dynamic> data) =>
      (data['rich667'] ?? '').toString().isNotEmpty;

  /// Boutons à afficher. Pure, testée.
  static List<({String id, String label})> actions667(Map<String, dynamic> data) {
    final open = (data['open667'] ?? '').toString();
    final write = (data['write667'] ?? '').toString();
    return <({String id, String label})>[
      if (open.isNotEmpty) (id: kActionOpen667, label: open),
      if (write.isNotEmpty && routeForAction667(kActionWrite667, data) != null)
        (id: kActionWrite667, label: write),
    ];
  }

  /// Android, app fermée ou en arrière-plan : la notification de balade.
  static Future<void> showRichAndroid667(
    Map<String, dynamic> data,
    FlutterLocalNotificationsPlugin plugin,
  ) async {
    final sound = (data['sound'] ?? '').toString().trim().toLowerCase();
    final silent = sound == 'silent';
    final ch = channelForSound(sound);
    final title = (data['title'] ?? 'HoPetSit').toString();
    final body = (data['body'] ?? '').toString();
    final id = (data['notificationId'] ?? '').toString();
    try {
      await plugin.show(
        id.isNotEmpty ? localIdFor(id) : '$title$body'.hashCode & 0x7fffffff,
        title,
        body,
        NotificationDetails(
          android: AndroidNotificationDetails(
            ch.id,
            ch.name,
            channelDescription: ch.description,
            importance: silent ? Importance.low : Importance.max,
            priority: silent ? Priority.low : Priority.high,
            icon: _smallIcon,
            color: _accent,
            // 667 (15/12) — si le canal n'existe pas encore sur ce téléphone, c'est CET appel qui le crée, et Android le
            // fige : il doit naître avec le bon son et la bonne vibration, sinon il garderait le bip du système à vie.
            playSound: ch.playSound,
            sound: ch.sound,
            enableVibration: ch.enableVibration,
            vibrationPattern: ch.vibrationPattern,
            styleInformation: BigPictureStyleInformation(
              const DrawableResourceAndroidBitmap('push_balade'),
              contentTitle: title,
              summaryText: body,
            ),
            actions: <AndroidNotificationAction>[
              for (final a in actions667(data))
                AndroidNotificationAction(a.id, a.label,
                    showsUserInterface: true, cancelNotification: true, titleColor: _accent),
            ],
          ),
        ),
        payload: jsonEncode(data),
      );
    } catch (e) {
      debugPrint('Android rich fallback: ${e.runtimeType}');
      await plugin.show(
        id.isNotEmpty ? localIdFor(id) : '$title$body'.hashCode & 0x7fffffff,
        title,
        body,
        NotificationDetails(
          android: AndroidNotificationDetails(
            ch.id,
            ch.name,
            channelDescription: ch.description,
            importance: silent ? Importance.low : Importance.max,
            priority: silent ? Priority.low : Priority.high,
            icon: _smallIcon,
            color: _accent,
            // 667 (15/12) — si le canal n'existe pas encore sur ce téléphone, c'est CET appel qui le crée, et Android le
            // fige : il doit naître avec le bon son et la bonne vibration, sinon il garderait le bip du système à vie.
            playSound: ch.playSound,
            sound: ch.sound,
            enableVibration: ch.enableVibration,
            vibrationPattern: ch.vibrationPattern,
          ),
        ),
        payload: jsonEncode(data),
      );
    }
  }

  void _onMessageOpened(RemoteMessage message) {
    debugPrint('FCM opened app: ${message.data['type']}');
    _routeFromData(message.data, action: message.actionIdentifier); // 667 — bouton touché (iPhone)
  }

  void _onLocalNotificationTap(NotificationResponse response) {
    if (response.payload == null) return;
    try {
      final Map<String, dynamic> data =
          jsonDecode(response.payload!) as Map<String, dynamic>;
      _routeFromData(data, action: response.actionId); // 667 — bouton touché (Android)
    } catch (_) {
      // ignore
    }
  }

  /// Decide which screen to open based on the notification payload.
  ///
  /// Bug A3 — v22.4 :
  ///   • Le switch était un stub : tous les types tombaient dans `default` et
  ///     rien ne se passait quand l'utilisateur tapait une notif FCM en
  ///     arrière-plan (booking_accepted, application_accepted, etc.).
  ///   • Conséquence visible : l'utilisateur revenait sur la home et,
  ///     parfois, sur l'app le tap ré-essayait par erreur l'action
  ///     `respondToApplication(accept)` du flow in-app, ce qui produisait
  ///     "Échec candidature" si le backend rejetait (déjà acceptée, etc.).
  ///
  /// Stratégie :
  ///   • On force un refresh du `NotificationsController` pour que la liste
  ///     in-app soit à jour (le compteur badge bouge même si la nav échoue).
  ///   • On reconnaît explicitement les types booking_* / application_* /
  ///     message_* / post_* utilisés par le backend, mais on délègue le
  ///     routage fin au handler in-app `_navigateForNotification`. Ici on
  ///     ouvre simplement le shell (homeOwner par défaut). Le tap sur le
  ///     badge déclenche ensuite le bon écran via la liste de notifs.
  ///   • Aucun appel direct à `respondToApplication` ici → on n'enchaîne
  ///     plus jamais une action backend silencieuse depuis un tap FCM.
  void _routeFromData(Map<String, dynamic> data, {String? action}) {
    final type = (data['type'] ?? '').toString().toLowerCase();
    if (type == 'badge_sync') return; // v566 — jamais de navigation pour un push « badge seul »

    // Always refresh so the in-app list shows the new entry.
    try {
      if (Get.isRegistered<NotificationsController>()) {
        unawaited(Get.find<NotificationsController>().refreshAll());
      }
    } catch (_) {
      // Defensive: never let a refresh failure crash the FCM handler.
    }

    // v23.1.319 — Daniel (audit) : AVANT, taper une notification PUSH ne
    // naviguait vers RIEN (juste un debugPrint) → l'app s'ouvrait sur la home,
    // cul-de-sac pour TOUS les types. On ouvre désormais l'écran Notifications
    // (la cloche), d'où le tap sur l'item route vers le bon écran via
    // _navigateForNotification (wallet / booking / chat / amis / boutique...).
    // v561 — Daniel : « le push doit envoyer direct sur l'app au thème
    // correspondant ». Le serveur met désormais le chemin (`route`) dans le
    // payload ; à défaut (ancien push), on le déduit du type. La navigation
    // passe par le routeur des liens universels (attend que le menu soit
    // monté au démarrage à froid → plus d'écran noir).
    try {
      // v602 (ZOE) — la route de l'app (plus précise : carte de la demande,
      // candidature, identité, avis, onglet de boutique…) passe avant celle
      // du serveur, gardée pour les apps 598-601.
      final route = routeForAction667(action, data) ?? DeepLinkService.resolvePushRoute(
        type,
        data,
        role: (data['recipientRole'] ?? '').toString(),
      );
      // v575 — audit P1-3 : le serveur dit désormais pour QUEL profil la
      // notification a été émise. Si ce n'est pas le profil actif, on
      // n'ouvre pas un écran qui répondrait 403 : `openRoute` affiche la
      // liste des notifications avec un bandeau traduit.
      final recipientRole = (data['recipientRole'] ?? '').toString();
      unawaited(
        DeepLinkService.instance
            .openRoute(route, recipientRole: recipientRole),
      );
    } catch (e) {
      if (kDebugMode) debugPrint('FCM tap nav failed (type=$type): $e');
      try {
        Get.to(() => const NotificationsScreen());
      } catch (_) {/* noop */}
    }
  }

  String _currentPlatform() {
    if (kIsWeb) return 'web';
    if (Platform.isIOS) return 'ios';
    if (Platform.isAndroid) return 'android';
    return 'other';
  }

  Future<void> _registerOrRetry(String token) async {
    if (await _registerTokenOnBackend(token)) return;
    if (_hasSession() && fcmToken.value == token) {
      unawaited(_fetchAndRegisterToken());
    }
  }

  Future<bool> _registerTokenOnBackend(String token) async {
    try {
      final ApiClient api = Get.isRegistered<ApiClient>()
          ? Get.find<ApiClient>()
          : ApiClient();
      // 654 — état de l'autorisation joint (facultatif, jamais bloquant).
      String permission = '';
      try {
        permission = permissionLabel654(
            (await _messaging.getNotificationSettings()).authorizationStatus);
      } catch (_) {/* facultatif */}
      if (!_hasSession() || fcmToken.value != token) return false;
      final session = api.authToken;
      await api.post(
        ApiEndpoints.fcmToken,
        body: {
          'token': token,
          'platform': _currentPlatform(),
          if (permission.isNotEmpty) 'permission': permission,
        },
        requiresAuth: true,
      );
      if (!_hasSession() || session != api.authToken || fcmToken.value != token) return false;
      _registeredOk654 = true;
      _writeBool663(signedOutKeptKey663, false); // 663 — le serveur retire l'appareil des déconnectés à la connexion
      debugPrint('FCM token registered with backend');
      return true;
    } catch (e) {
      _registeredOk654 = false;
      debugPrint('FCM token registration failed: ${e.runtimeType}');
      return false;
    }
  }

  /// v23.1 part 43 — public re-register hook called after login.
  /// If a token is cached, register it under the new auth context.
  /// Otherwise, fetch a fresh token from FCM and register.
  Future<void> reRegisterAfterLogin() async {
    try {
      // v23.1 part 130 — Phase 6 audit P6-3 : Daniel "anciens payments
      // réapparaissent dans la barre de notif au login". Cause : les
      // notifs système Android délivrées avant le logout restaient dans
      // le centre de notifications. Au login suivant, on les voyait
      // refaire surface comme si elles venaient du nouveau compte. On
      // les purge MAINTENANT au début du login pour une "ardoise vierge".
      try {
        await _localNotifications.cancelAll();
      } catch (_) {/* best-effort */}

      _registeredOk654 = false;
      final token = fcmToken.value;
      if (token == null || token.isEmpty) {
        unawaited(_fetchAndRegisterToken());
      } else {
        await _registerOrRetry(token);
      }
    } catch (e) {
      debugPrint('FCM re-register after login failed: $e');
    }
  }

  /// 622 (PAM, 25/10 — Daniel : « quand un propriétaire publie, les gens
  /// autour reçoivent la notif ») — retour au PREMIER PLAN : le jeton est
  /// ré-enregistré (au plus toutes les 30 min). Couvre : autorisation donnée
  /// dans Réglages pendant que l'app dormait (la bannière système s'affiche
  /// désormais au premier plan), jeton obtenu après un échec réseau au
  /// lancement, profil changé sur un autre appareil. Idempotent côté serveur.
  DateTime? _lastResumeSync622;
  Future<void> syncOnResume({DateTime? now}) async {
    if (skipInitForIntegrationTests || kIsWeb) return;
    final t = now ?? DateTime.now();
    // 654 — le frein de 30 min ne vaut que si le serveur a déjà le jeton.
    if (_registeredOk654 && !resumeSyncDue622(_lastResumeSync622, t)) return;
    if (!_hasSession()) return;
    _lastResumeSync622 = t;
    try {
      final st = await _messaging.getNotificationSettings();
      _systemBannersAuthorized =
          st.authorizationStatus == AuthorizationStatus.authorized ||
              st.authorizationStatus == AuthorizationStatus.provisional;
      final token = fcmToken.value;
      if (token != null && token.isNotEmpty) {
        await _registerOrRetry(token);
      } else {
        await _startRegistration();
      }
    } catch (e) {
      debugPrint('FCM resume sync failed: $e');
    }
  }

  /// 622 — règle pure (testée) : un ré-enregistrement au retour au premier
  /// plan au plus toutes les 30 minutes.
  static bool resumeSyncDue622(DateTime? last, DateTime now) =>
      last == null || now.difference(last) >= const Duration(minutes: 30);

  /// 622 — état de l'autorisation (null si illisible).
  Future<AuthorizationStatus?> authorizationStatus() async {
    try {
      return (await _messaging.getNotificationSettings()).authorizationStatus;
    } catch (_) {
      return null;
    }
  }

  /// 622 — vrai quand l'utilisateur doit encore activer les notifications
  /// (jamais répondu, refusé). Règle pure, testée.
  /// 676 — « provisoire » = jamais répondu non plus (ni son ni bannière) : le
  /// rappel reste, et « Activer » pose la vraie question.
  static bool needsNudge622(AuthorizationStatus? status) =>
      status != null && status != AuthorizationStatus.authorized;

  /// 622 — bouton « Activer » du rappel : fenêtre système si l'utilisateur
  /// n'a jamais répondu, sinon (refus) les Réglages de l'app. Le jeton est
  /// enregistré dès que c'est accordé. Renvoie vrai si c'est accordé.
  Future<bool> requestFromNudge622() async {
    try {
      final st = await _messaging.getNotificationSettings();
      if (canStillAsk676(st.authorizationStatus)) {
        systemPromptRequestedThisSession = true;
        _markPromptAsked();
        final settings = await _messaging.requestPermission(
            alert: true, badge: true, sound: true, provisional: false);
        _systemBannersAuthorized =
            settings.authorizationStatus == AuthorizationStatus.authorized ||
                settings.authorizationStatus == AuthorizationStatus.provisional;
        if (_systemBannersAuthorized) {
          _registeredOk654 = false; // 654 — renvoie le jeton avec « authorized »
          unawaited(_fetchAndRegisterToken());
        }
        _answered676();
        return _systemBannersAuthorized;
      }
      // 676 (ZOE) — déjà autorisé (réponse donnée ailleurs) : rien à régler.
      if (st.authorizationStatus == AuthorizationStatus.authorized) {
        unawaited(syncOnResume());
        return true;
      }
      return false; // refusé : l'appelant ouvre les Réglages
    } catch (_) {
      return false;
    }
  }

  /// Call on logout to remove the current device token from the backend.
  Future<void> unregisterCurrentToken() async {
    _registeredOk654 = false; // 654 — le prochain compte ré-enregistre
    final token = fcmToken.value;
    if (token == null || token.isEmpty) return;
    // 663 — réglage « alertes après déconnexion » allumé ET notifications autorisées : appareil gardé (générique).
    bool keep = false;
    if (keepAfterLogout663.value) {
      try {
        keep = shouldKeepAfterLogout663(
            true, (await _messaging.getNotificationSettings()).authorizationStatus);
      } catch (_) {
        keep = false;
      }
    }
    try {
      final ApiClient api = Get.isRegistered<ApiClient>()
          ? Get.find<ApiClient>()
          : ApiClient();
      final res = await api.delete(
        ApiEndpoints.fcmToken,
        body: {
          'token': token,
          if (keep) 'keepSignedOut663': true,
          if (keep) 'platform': _currentPlatform(),
        },
        requiresAuth: true,
      );
      final kept = keep && res is Map && res['keptSignedOut'] == true;
      _writeBool663(signedOutKeptKey663, kept);
    } catch (e) {
      debugPrint('FCM token unregister failed: $e');
    }
  }

  /// 663 — au lancement SANS session : retire l'appareil des alertes génériques si le réglage a été éteint ou si
  /// le téléphone n'autorise plus les notifications. Route sans session (le jeton sert de preuve). Ne lève jamais.
  Future<void> _revokeSignedOutIfNeeded663() async {
    try {
      final kept = _readBool663(signedOutKeptKey663);
      if (!kept) return;
      final status = (await _messaging.getNotificationSettings()).authorizationStatus;
      if (!shouldRevokeSignedOut663(
          kept: kept, settingOn: keepAfterLogout663.value, status: status)) {
        return;
      }
      String? token = fcmToken.value;
      if (token == null || token.isEmpty) token = await _messaging.getToken();
      if (token == null || token.isEmpty) return;
      final ApiClient api = Get.isRegistered<ApiClient>()
          ? Get.find<ApiClient>()
          : ApiClient();
      await api.post('${ApiEndpoints.fcmToken}/signed-out-revoke',
          body: {'token': token}, requiresAuth: false);
      _writeBool663(signedOutKeptKey663, false);
    } catch (e) {
      debugPrint('signed-out revoke failed: $e');
    }
  }

  /// 663 — appelé quand l'utilisateur éteint le réglage alors qu'un appareil gardé existe encore (sans session).
  Future<void> revokeSignedOutNow663() => _revokeSignedOutIfNeeded663();

  /// v23.1 part 121 — Daniel : "le bug de qd jme connecte les anciens
  /// payment reaparaisse dans la barre de notification". Cause : les
  /// notifications locales (flutter_local_notifications) restent dans
  /// la barre du système même après logout. Quand un autre user se
  /// connecte ou que le même user se reconnecte, elles sont toujours
  /// visibles.
  ///
  /// Cette méthode :
  ///   1. Annule TOUTES les notifications locales actives
  ///   2. Reset le badge de notifications iOS (à 0)
  ///   3. (déjà fait par unregisterCurrentToken) Supprime le FCM token
  ///      côté backend pour ne plus recevoir de push.
  Future<void> clearAllLocalNotifications() async {
    try {
      await _localNotifications.cancelAll();
    } catch (e) {
      debugPrint('cancelAll local notifications failed: $e');
    }
    // v566 — badge de l'icône remis à 0 (déconnexion).
    await AppBadgeService.clear();
    // 650c (ZOE, vu à l'écran le 30/11) — `requestPermissions(badge: true)`
    // retiré : appelé à la DÉCONNEXION, il posait la fenêtre système
    // « Autoriser les notifications ? » à toute personne qui n'avait pas
    // encore répondu (« Plus tard » du parcours court) et retenait la
    // déconnexion tant qu'elle ne répondait pas. Le badge est déjà remis à
    // zéro par `AppBadgeService.clear()` ci-dessus.
  }
}

/// Top-level background handler (must be a top-level or static function
/// for FirebaseMessaging to pick it up).
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  // Keep this handler minimal: Firebase is re-initialized in a separate
  // isolate, so heavy work should be avoided. The OS already shows the
  // notification via the default system tray, so we just log here.
  if (kDebugMode) {
    debugPrint('FCM background: ${message.messageId}');
  }
  // 667 — balade (Android) : le serveur nous confie l'affichage, pour l'image et les boutons.
  if (!kIsWeb && Platform.isAndroid && message.notification == null &&
      PushNotificationService.isRich667(message.data)) {
    final plugin = FlutterLocalNotificationsPlugin();
    await plugin.initialize(const InitializationSettings(
        android: AndroidInitializationSettings(PushNotificationService._smallIcon)));
    await PushNotificationService.showRichAndroid667(message.data, plugin);
  }
}
