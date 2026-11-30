import 'dart:async';
import 'dart:io' show Platform;

import 'package:app_tracking_transparency/app_tracking_transparency.dart';
import 'package:facebook_app_events/facebook_app_events.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter/widgets.dart' show AppLifecycleState, WidgetsBinding;
import 'package:get/get.dart';
import 'package:hopetsit/services/meta_events_636.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/services/push_notification_service.dart';

/// 606 (ZOE, 01/10/2026) — refus Apple 1.25/605, guideline 2.1 : l'examinateur
/// (iPad Air, iPadOS 27) n'a JAMAIS vu la fenêtre de suivi publicitaire (ATT).
/// Causes mesurées dans le code v583 :
///   1. la demande n'était tentée QU'UNE fois, au démarrage : sans compte
///      connecté à ce moment-là (nouvelle installation → connexion), elle était
///      abandonnée pour toute la session ;
///   2. elle était interdite dans la même session que la fenêtre des
///      notifications, et exigeait que les notifications aient une réponse.
///
/// Nouvelle règle PURE (testée dans `test/lota583_att_test.dart`) : la fenêtre
/// est présentée dès que l'utilisateur est dans l'app ([hasSession]), qu'Apple
/// n'a pas encore de réponse ([status]), qu'AUCUNE question « notifications »
/// n'est en cours ([notificationFlowBusy] — l'ATT passe juste APRÈS elle, dans
/// la même session) et que l'app est au premier plan ([appActive], sinon iOS
/// ignore la demande).
bool attPromptAllowed({
  required bool hasSession,
  required bool notificationFlowBusy,
  required bool appActive,
  required TrackingStatus status,
}) =>
    // 637 (refus Apple 2.1 du 09/11/2026 : « unable to locate the ATT permission
    // request » — l'examinateur n'ouvre pas de compte) : la fenêtre est posée dès
    // le 1er lancement, avec ou sans session. [hasSession] n'est plus une condition.
    !notificationFlowBusy &&
    appActive &&
    status == TrackingStatus.notDetermined;

/// 606 — le suivi publicitaire (Meta : IDFA, journal auto des événements,
/// événements de conversion ; Firebase : signaux pub) n'est actif sur iOS
/// QUE si l'utilisateur a répondu « Autoriser » à la fenêtre ATT. Avant la
/// réponse, ou après un refus : rien. Android : pas d'ATT (règle Apple).
bool adTrackingAllowed({required bool isIOS, required TrackingStatus status}) =>
    !isIOS || status == TrackingStatus.authorized;

/// 606 — attend le bon moment pour la fenêtre ATT, puis la présente.
/// Dépendances injectées pour être testée sans appareil. Renvoie la réponse
/// d'Apple, ou `null` si la fenêtre n'a pas pu être présentée (pas de compte,
/// déjà répondu, délai dépassé).
Future<TrackingStatus?> runAttPromptWhenReady({
  required bool Function() hasSession,
  required bool Function() notificationFlowBusy,
  required bool Function() appActive,
  required Future<TrackingStatus> Function() readStatus,
  required Future<TrackingStatus> Function() request,
  Duration initialDelay = const Duration(milliseconds: 1200),
  Duration poll = const Duration(milliseconds: 400),
  Duration maxWait = const Duration(seconds: 90),
}) async {
  await Future<void>.delayed(initialDelay);
  final deadline = DateTime.now().add(maxWait);
  while (true) {
    // 637 — plus d'attente d'une session : premier lancement = fenêtre ATT.
    final status = await readStatus();
    if (status != TrackingStatus.notDetermined) return null;
    if (attPromptAllowed(
      hasSession: hasSession(),
      notificationFlowBusy: notificationFlowBusy(),
      appActive: appActive(),
      status: status,
    )) {
      // Petite pause après la fermeture d'une fenêtre système : iOS doit
      // repasser l'app à l'état actif avant d'accepter une nouvelle demande.
      await Future<void>.delayed(poll);
      if (!notificationFlowBusy() && appActive()) {
        return request();
      }
    }
    if (DateTime.now().isAfter(deadline)) return null;
    await Future<void>.delayed(poll);
  }
}

/// v529 — Service SDK Meta (Facebook App Events).
///
/// Objectif : signaler les installs + événements clés à Meta pour débloquer
/// les campagnes « Installations d'app » (bien moins chères par install que
/// le détour Trafic → hopetsit.com). App Meta ID `27796356886626061`.
///
/// iOS : Apple impose le consentement ATT (App Tracking Transparency) AVANT
/// d'activer le tracking publicitaire. 606 : la fenêtre est présentée dès la
/// 1re session, une fois l'utilisateur dans l'app, juste après la question
/// « notifications » ([requestTrackingAfterEntry]). Tant qu'Apple n'a pas de
/// réponse « Autoriser », RIEN ne part vers Meta (ni IDFA, ni journal
/// automatique, ni conversion) et Firebase n'envoie aucun signal pub.
/// Android : pas de popup ATT (règle Apple uniquement) → tracking actif.
///
/// Tout est non bloquant et non fatal : une erreur du SDK ne doit jamais
/// empêcher l'app de démarrer.
class MetaEventsService {
  MetaEventsService._();
  static final MetaEventsService instance = MetaEventsService._();

  final FacebookAppEvents _fb = FacebookAppEvents();

  /// Délai après l'appel avant d'envisager la fenêtre ATT : l'accueil doit
  /// être affiché et l'app active (Apple refuse le prompt sinon).
  static const Duration entryDelay = Duration(milliseconds: 1500);

  /// 606 — une seule boucle d'attente à la fois ; `_answered` = Apple a une
  /// réponse (plus rien à demander). Plusieurs appelants possibles : démarrage,
  /// arrivée sur l'accueil après connexion/inscription, retour au premier plan.
  Future<void>? _pending;
  bool _answered = false;

  /// À appeler une fois au démarrage (après runApp, quand une frame est prête).
  /// Ne présente AUCUNE fenêtre : aligne seulement le SDK sur la réponse ATT
  /// déjà connue, et active le journal automatique des événements.
  Future<void> init() async {
    try {
      if (Platform.isIOS) {
        final status = await AppTrackingTransparency.trackingAuthorizationStatus;
        if (status != TrackingStatus.notDetermined) _answered = true;
        await _applyTracking(status);
        // 650d — événements Meta gardés sur disque par un lancement précédent
        // (app tuée avant la réponse à la fenêtre « suivi ») : envoyés si la
        // personne a autorisé, jetés si elle a refusé, sinon en attente.
        await MetaEvents636.instance.resumeFromDisk650(status);
      } else {
        // Android : consentement pub actif d'emblée.
        await _applyTracking(TrackingStatus.authorized);
      }
    } catch (e) {
      debugPrint('MetaEventsService.init error: $e');
    }
  }

  /// 606 — aligne Meta (IDFA + journal automatique des événements, dont
  /// `fb_mobile_activate_app`) et Firebase (signaux publicitaires) sur la
  /// réponse ATT. iOS sans « Autoriser » = tout éteint. Le journal auto est
  /// aussi coupé dans Info.plist (`FacebookAutoLogAppEventsEnabled` = NO) pour
  /// qu'aucun événement ne parte au lancement, avant ce code.
  Future<void> _applyTracking(TrackingStatus status) async {
    final allowed =
        adTrackingAllowed(isIOS: Platform.isIOS, status: status);
    try {
      // 636 — SDK v19 : setAdvertiserTracking est déprécié (iOS lit lui-même la
      // réponse ATT) ; seule la collecte de l'identifiant publicitaire se règle.
      await _fb.setAdvertiserIdCollectionEnabled(allowed);
      await _fb.setAutoLogAppEventsEnabled(allowed);
    } catch (e) {
      debugPrint('MetaEventsService._applyTracking error: $e');
    }
    await FirebaseAnalyticsService.instance.applyAdConsent(allowed);
  }

  /// 606 — fenêtre ATT d'Apple (la fenêtre système, telle quelle — Apple
  /// 5.1.2), présentée de façon FIABLE dès la 1re session : dès que
  /// l'utilisateur est dans l'app, juste après la question « notifications »
  /// si elle est posée, et avant tout suivi publicitaire ([_applyTracking]).
  /// À appeler au démarrage ET à l'arrivée sur l'accueil (connexion,
  /// inscription) : les appels concurrents partagent la même attente.
  /// 607 — pilote de vérification interne (debug seulement, voir lib/dev/dev_remote607.dart) :
  /// jamais vrai dans une app de store.
  static bool skipTrackingPromptForTests = false;

  /// 650 (PAM, demande de Daniel du 30/11/2026) — la fenêtre « suivi » ne
  /// se pose plus sur le TOUT PREMIER écran d'une personne sans compte
  /// (« De quoi as-tu besoin ? ») : elle coupait la première seconde de
  /// l'app. Tant que [guestHold650] est levé et qu'il n'y a pas de session,
  /// [requestTrackingAfterEntry] attend. Le drapeau retombe
  /// ([releaseGuestHold650]) :
  ///   · après 20 s passées sur le premier écran sans rien ouvrir ;
  ///   · quand la personne quitte le parcours court (connexion, « je suis
  ///     gardien », découvrir l'app, retour arrière depuis le formulaire) ;
  ///   · dès qu'une session existe (connexion, inscription, demande publiée) —
  ///     après « Demande publiée » la fenêtre attend la fin de la question
  ///     des notifications.
  /// L'examinateur d'Apple, qui n'ouvre pas de compte, la voit donc toujours
  /// (refus 2.1 du 09/11). Les événements Meta nés entre-temps sont gardés
  /// et partent si la personne autorise (`MetaEvents636.flushPending650`).
  static bool guestHold650 = false;
  static int shortPathOpen650 = 0;
  static const Duration guestHoldMax650 = Duration(seconds: 20);
  Timer? _guestTimer650;

  /// Appelé au démarrage quand le premier écran est « De quoi as-tu besoin ? ».
  void holdForGuest650() {
    if (!Platform.isIOS || _answered) return;
    guestHold650 = true;
    _guestTimer650?.cancel();
    _guestTimer650 = Timer(guestHoldMax650, () {
      // Formulaire ouvert : on ne coupe pas la saisie, sa fermeture relâche.
      if (shortPathOpen650 > 0) return;
      releaseGuestHold650();
    });
  }

  /// Le formulaire court s'ouvre / se ferme.
  void shortPathOpened650() => shortPathOpen650++;
  void shortPathClosed650() {
    if (shortPathOpen650 > 0) shortPathOpen650--;
    if (shortPathOpen650 == 0 && guestHold650) releaseGuestHold650();
  }

  /// Rend la main à la fenêtre « suivi » (sans effet si déjà répondu).
  void releaseGuestHold650() {
    _guestTimer650?.cancel();
    _guestTimer650 = null;
    if (!guestHold650) return;
    guestHold650 = false;
    // ignore: discarded_futures
    requestTrackingAfterEntry();
  }

  Future<void> requestTrackingAfterEntry() {
    if (skipTrackingPromptForTests) return Future<void>.value();
    if (!Platform.isIOS || _answered) return Future<void>.value();
    // 650 — premier écran sans compte : pas maintenant (voir [guestHold650]).
    if (guestHold650) {
      if (!_hasSession()) return Future<void>.value();
      guestHold650 = false;
      _guestTimer650?.cancel();
      _guestTimer650 = null;
    }
    return _pending ??= _requestWhenReady().whenComplete(() => _pending = null);
  }

  Future<void> _requestWhenReady() async {
    try {
      final answer = await runAttPromptWhenReady(
        hasSession: _hasSession,
        // 650 — « Demande publiée » pose SA question des notifications :
        // la fenêtre « suivi » passe après (drapeau levé tant que l'écran
        // est là).
        notificationFlowBusy: () =>
            PushNotificationService.notificationFlowBusy ||
            PushNotificationService.deferEntryAsk649,
        appActive: () {
          final life = WidgetsBinding.instance.lifecycleState;
          return life == null || life == AppLifecycleState.resumed;
        },
        readStatus: () => AppTrackingTransparency.trackingAuthorizationStatus,
        request: AppTrackingTransparency.requestTrackingAuthorization,
        initialDelay: entryDelay,
      );
      final status =
          answer ?? await AppTrackingTransparency.trackingAuthorizationStatus;
      if (status != TrackingStatus.notDetermined) _answered = true;
      await _applyTracking(status);
      // 650 — événements gardés en attendant la réponse : envoyés si
      // « Autoriser », jetés si refus. Sans réponse : ils restent en attente.
      if (status == TrackingStatus.authorized) {
        await MetaEvents636.instance.flushPending650();
      } else if (status != TrackingStatus.notDetermined) {
        MetaEvents636.instance.dropPending650();
      }
    } catch (e) {
      debugPrint('MetaEventsService.requestTrackingAfterEntry error: $e');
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

  /// Événement de complétion d'inscription — signal fort pour l'algorithme
  /// (Meta cherchera des profils similaires à ceux qui créent un compte).
  Future<void> logCompletedRegistration({String? method}) async {
    try {
      // 606 — jamais d'événement Meta sur iOS sans « Autoriser » à l'ATT.
      if (Platform.isIOS) {
        final status =
            await AppTrackingTransparency.trackingAuthorizationStatus;
        if (!adTrackingAllowed(isIOS: true, status: status)) return;
      }
      await _fb.logCompletedRegistration(registrationMethod: method);
    } catch (e) {
      debugPrint('MetaEventsService.logCompletedRegistration error: $e');
    }
  }
}
