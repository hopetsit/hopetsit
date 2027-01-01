import 'package:hopetsit/views/team_chat676/team_chat_screen676.dart' show openTeamChat676;
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart' show ChatPairs676;
import 'package:hopetsit/views/payment/widgets/pay667_kit.dart' show showPaidSheet667;
import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking-application/sitter_booking_detail_screen.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/storage_keys.dart';
// v575 — audit P1-3 : libellé traduit du profil destinataire.
import 'package:hopetsit/localization/v565/fixes575_i18n.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
// v532 — lien de partage d'un PawSpot (/spot/<id>) → ouvre la carte.
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
// v23.1.286 — Daniel : "un mail message m'a ouvert la page Signaler".
// CAUSE : le deep-link routait vers des routes nommées NON enregistrées
// (Get.toNamed('/chat'…)) → échec silencieux → l'app restait sur l'onglet par
// défaut (PawMap + bouton Signaler). On pousse désormais le VRAI écran, par
// rôle, comme le fait déjà /friends.
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/notifications/notifications_screen.dart';
// v561 — routeur unifié mail / push / cloche → écran précis.
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/views/friends/people_live_screen.dart';
import 'package:hopetsit/views/notifications/notification_post_view_screen.dart';
import 'package:hopetsit/views/pet_owner/booking-application/owner_booking_detail_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C
import 'package:hopetsit/views/meet667/meet_after667.dart' show openMeetAfter667;
import 'package:hopetsit/views/pet_owner/payments/owner_payments_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/views/boost/pawspot_leaderboard_screen.dart';
import 'package:hopetsit/views/profile/my_rates_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/profile/sitter_profile_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/profile/walker_profile_screen.dart';
import 'package:hopetsit/views/profile/profile_screen.dart';
// v602 (ZOE) — routage précis des notifications.
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/friends/tabs/friends_ui.dart' show openMemberProfile;
import 'package:hopetsit/views/kyc/kyc_verification_screen.dart';
import 'package:hopetsit/views/notifications/notification_sitter_application_card_view_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/profile/widgets/profile_categories.dart' show openMyReviews;

/// v18.8 — écoute les deep links `hopetsit://pay/:bookingId` envoyés dans
/// les emails "Bonne nouvelle, votre demande de réservation vient d'être
/// acceptée". Avant v18.8, le bouton "Payer maintenant" du mail ouvrait
/// l'app mais n'ouvrait PAS la page de paiement → l'owner devait naviguer
/// à la main vers Réservations. Désormais on route automatiquement vers
/// `AirwallexPaymentScreen(booking: ..., providerType: ...)`.
///
/// v23.1 part 146 — Bug fix : écran noir indéfini quand l'app était lancée
/// via un lien `https://www.hopetsit.com/...` (cliqué depuis un email ou
/// un partage). 3 causes cumulées :
///   1. `www.hopetsit.com` n'était pas dans la whitelist → handle rejette
///      silencieusement, mais l'app a quand même reçu un Intent VIEW qui
///      peut bloquer le boot Flutter.
///   2. Race condition : `start()` était appelé AVANT `runApp(MyApp())`
///      donc `Get.to(...)` côté handler push dans un GetMaterialApp non
///      encore monté → navigation cassée + écran noir.
///   3. Aucun fallback pour les paths non reconnus (`/`, `/login`, `/walkers`,
///      etc.) → l'app recevait le lien mais ne savait pas quoi en faire.
///
/// Fix :
///   - Whitelist élargie : `hopetsit.com`, `www.hopetsit.com`, `app.hopetsit.com`
///   - Buffering : si la nav GetX n'est pas encore prête (Get.context == null
///     ou GetMaterialApp pas monté), on stocke l'URI dans `_pendingUri` et on
///     la rejoue via [flushPending()] appelé après le premier frame de MyApp.
///   - Try/catch ultra-large dans `_handle` → jamais d'exception qui remonte
///     vers le main isolate.
///   - Fallback gracieux : path non reconnu → on log et on laisse le splash
///     router normalement (pas d'écran noir).
class DeepLinkService {
  DeepLinkService._internal();
  static final DeepLinkService instance = DeepLinkService._internal();

  final AppLinks _appLinks = AppLinks();
  StreamSubscription<Uri>? _sub;
  bool _started = false;

  /// v23.1 part 146 — URIs reçues AVANT que `GetMaterialApp` soit monté.
  /// On les rejoue via [flushPending] au premier frame.
  final List<Uri> _pendingUris = <Uri>[];

  /// 631 (PAM-C) — un lien attend d'être rejoué : la « page d'ouverture »
  /// choisie dans les préférences s'efface devant lui.
  ///
  /// 650e (ZOE, vu à l'écran le 30/11) — … et aussi devant un lien qui VIENT
  /// d'ouvrir un onglet : au lancement à froid avec une session, le lien de
  /// l'e-mail (« /bookings ») ouvrait Réservations, puis, 450 ms après la
  /// première image, la « page d'ouverture » ramenait sur l'accueil (la file
  /// des liens était déjà vide). Un onglet ouvert par un lien ou une
  /// notification il y a moins de 10 s garde la main.
  bool get hasPendingLink3110 =>
      _pendingUris.isNotEmpty || tabOpenedByLinkRecently650();

  DateTime? _tabByLinkAt650;
  static const Duration tabByLinkHold650 = Duration(seconds: 10);

  /// Vrai si un lien / une notification a ouvert un onglet il y a moins de
  /// [tabByLinkHold650]. Pure à l'horloge près ([nowForTests650]).
  bool tabOpenedByLinkRecently650() {
    final at = _tabByLinkAt650;
    if (at == null) return false;
    return (nowForTests650 ?? DateTime.now)().difference(at).abs() < tabByLinkHold650;
  }

  /// Tests : pose / efface l'instant du dernier onglet ouvert par un lien.
  @visibleForTesting
  void markTabByLinkForTests650(DateTime? at) => _tabByLinkAt650 = at;

  /// v23.1 part 146 — true une fois que `MyApp` a fait son premier frame et
  /// que `Get.context` est utilisable. Mis à true par [flushPending].
  bool _navigatorReady = false;

  /// À appeler au démarrage de l'app (après Get.put des repos/controllers).
  Future<void> start() async {
    if (_started) return;
    _started = true;
    // 650e — le lien de lancement est MÉMORISÉ, le flux est écouté tout de
    // suite (il rejoue ce même lien dans la foulée : ignoré), et seulement
    // ensuite le lien de lancement est traité. Avant, il était traité d'abord
    // (appels réseau compris) puis le flux le rejouait : traité deux fois.
    Uri? initial;
    try {
      initial = await _appLinks.getInitialLink();
      if (initial != null) isRepeatedLink650(initial);
    } catch (e) {
      AppLogger.logError('DeepLinkService.getInitialLink failed', error: e);
    }
    _sub = _appLinks.uriLinkStream.listen(
      (uri) async {
        // 650e — le flux rejoue le lien de lancement déjà rendu par
        // `getInitialLink()` : la répétition immédiate est ignorée (les taps
        // de notification et les liens ouverts dans l'app ne passent pas ici).
        if (isRepeatedLink650(uri)) {
          AppLogger.logInfo(
            'DeepLink ignoré (même lien reçu deux fois de suite) : ${uri.scheme}://${uri.host}${uri.path}',
          );
          return;
        }
        await _safeHandle(uri);
      },
      onError: (Object e) {
        AppLogger.logError('DeepLinkService stream error', error: e);
      },
    );
    if (initial != null) await _safeHandle(initial);
  }

  /// v23.1 part 146 — wrapper paranoïaque : aucune exception ne remonte au
  /// main isolate. Si le navigator n'est pas encore prêt, on bufferise.
  /// 650e (ZOE, vu à l'écran le 30/11) — au lancement à froid par un lien,
  /// `app_links` rend le MÊME lien deux fois : par `getInitialLink()` puis par
  /// `uriLinkStream` (qui rejoue le lien de lancement). Les deux étaient
  /// traités : `POST /ad-leads/<id>/confirm` partait deux fois et la feuille
  /// « Tes candidats » s'ouvrait en double (il fallait la fermer deux fois).
  /// Le même lien reçu une 2e fois PAR LE FLUX en moins de 3 s est ignoré
  /// (contrôle fait dans [start], à l'arrivée du lien, pas dans le traitement).
  String? _lastUri650;
  DateTime? _lastUriAt650;
  static const Duration sameLinkWindow650 = Duration(seconds: 3);

  /// Tests : horloge.
  static DateTime Function()? nowForTests650;

  /// Vrai si [uri] est la répétition immédiate du lien précédent. Mémorise.
  bool isRepeatedLink650(Uri uri) {
    final now = (nowForTests650 ?? DateTime.now)();
    final s = uri.toString();
    final repeated = _lastUri650 == s &&
        _lastUriAt650 != null &&
        now.difference(_lastUriAt650!).abs() < sameLinkWindow650;
    _lastUri650 = s;
    _lastUriAt650 = now;
    return repeated;
  }

  Future<void> _safeHandle(Uri uri) async {
    try {
      // v602 (PAM) — après une CONNEXION faite dans la session (écran de
      // connexion, pas l'écran de lancement), `flushPending` n'était jamais
      // appelé : tous les taps de notification (cloche et push) restaient
      // en attente jusqu'au redémarrage de l'app (vu sur l'émulateur). Le
      // menu monté = la navigation est prête.
      if (!_navigatorReady && navWrapperMounted.value && Get.key.currentState != null) {
        _navigatorReady = true;
      }
      if (!_navigatorReady) {
        AppLogger.logInfo(
          'DeepLink buffered (navigator not ready): ${uri.scheme}://${uri.host}${uri.path}',
        );
        _pendingUris.add(uri);
        return;
      }
      await _handle(uri);
    } catch (e, st) {
      // Catch large : on ne propage JAMAIS — sinon écran noir au boot.
      AppLogger.logError(
        'DeepLinkService._safeHandle failed',
        error: e,
        stackTrace: st,
      );
    }
  }

  /// v23.1 part 146 — appelée depuis `MyApp` (ou splash) après le premier
  /// frame. Marque le navigator comme prêt et rejoue les URIs bufferisées.
  Future<void> flushPending() async {
    _navigatorReady = true;
    if (_pendingUris.isEmpty) return;
    final pending = List<Uri>.from(_pendingUris);
    _pendingUris.clear();
    AppLogger.logInfo(
      'DeepLink flushing ${pending.length} buffered URI(s)',
    );
    for (final uri in pending) {
      try {
        await _handle(uri);
      } catch (e, st) {
        AppLogger.logError(
          'DeepLinkService flushPending failed for $uri',
          error: e,
          stackTrace: st,
        );
      }
    }
  }

  void dispose() {
    _sub?.cancel();
    _sub = null;
    _started = false;
    _navigatorReady = false;
    _pendingUris.clear();
    _lastUri650 = null;
    _lastUriAt650 = null;
    _tabByLinkAt650 = null;
  }

  /// 627 (PAM) — candidature visée par un lien, parité site :
  ///   /application/ID?from=email|sms&choose=1   (e-mail, SMS)
  ///   /posts?application=ID&choose=1            (cible de /application/ID)
  ///   hopetsit://application/ID?choose=1
  /// `choose` vrai seulement pour `choose=1`. `null` si aucun id valide. Pure.
  static ({String id, bool choose})? applicationTarget627(Uri uri) {
    final segs = uri.pathSegments;
    final bool custom = uri.scheme == 'hopetsit' && uri.host.isNotEmpty;
    final String first = custom ? uri.host : (segs.isNotEmpty ? segs.first : '');
    final List<String> rest =
        custom ? segs : (segs.length > 1 ? segs.sublist(1) : const <String>[]);
    String id = '';
    if (first == 'application') {
      id = rest.isNotEmpty ? rest.first : '';
    } else if (first == 'posts' && rest.isEmpty) {
      id = uri.queryParameters['application'] ?? '';
    }
    if (!_objectIdRegex.hasMatch(id)) return null;
    return (id: id, choose: uri.queryParameters['choose'] == '1');
  }

  /// 636 — jeton signé `k=` d'un lien candidature (`/application/<id>?k=…`,
  /// format serveur `base64url.base64url`, cf. utils/applicationLink3110).
  /// `null` si le lien ne vise pas une candidature ou si `k` est absent /
  /// mal formé. Pure.
  static String? applicationLinkToken636(Uri uri) {
    if (applicationTarget627(uri) == null) return null;
    final k = uri.queryParameters['k']?.trim() ?? '';
    if (k.isEmpty || k.length > 2048) return null;
    if (!RegExp(r'^[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+$').hasMatch(k)) return null;
    return k;
  }

  /// 636 — le même lien sans son jeton `k` (il est à usage serveur ; la route
  /// mémorisée et rejouée après la session garde `choose`). Pure.
  static Uri withoutLinkToken636(Uri uri) {
    if (!uri.queryParameters.containsKey('k')) return uri;
    final q = Map<String, String>.from(uri.queryParameters)..remove('k');
    return uri.replace(queryParameters: q.isEmpty ? null : q);
  }

  /// 636 — route mémorisée (lien reçu sans session) à viser dans l'e-mail
  /// « ton lien » (POST /auth/owner-link `next`) : seulement /application/…
  /// ou /posts…, sinon `/posts`.
  static String pendingRouteForOwnerLink636() {
    String? route;
    try {
      route = GetStorage().read(_pendingRouteKey) as String?;
    } catch (_) {
      route = null;
    }
    return ownerLinkNext636(route);
  }

  /// 636 — `next` accepté par le serveur : /application/… ou /posts…. Pure.
  static String ownerLinkNext636(String? route) {
    final r = (route ?? '').trim();
    if (r.startsWith('/application/') || r.startsWith('/posts')) return r;
    return '/posts';
  }

  /// 636 — ouvre la session depuis un lien `k=` (compte sans mot de passe).
  /// La route (sans `k`) est mémorisée D'ABORD : après la session,
  /// `replayPendingRoute` ouvre la candidature avec `choose` ; si le serveur
  /// refuse (401 LINK_INVALID…), l'écran de connexion s'affiche et la route
  /// attend la connexion — exactement le comportement d'avant.
  Future<void> _openSessionFromApplicationLink636(Uri uri, String token) async {
    final t = applicationTarget627(uri);
    if (t == null) return;
    _rememberPendingRoute(withoutLinkToken636(uri));
    try {
      if (!Get.isRegistered<ApiClient>() || !Get.isRegistered<AuthController>()) {
        AppLogger.logWarning('DeepLink k= : ApiClient/AuthController absents → connexion.');
        return;
      }
      final response = await Get.find<ApiClient>().post(
        '/auth/application-link',
        body: <String, dynamic>{'token': token, 'applicationId': t.id},
      );
      if (!await _applyLinkSession636(response, 'k=')) return;
      AppLogger.logInfo('DeepLink k= : session ouverte par lien signé, candidature ${t.id}.');
    } on ApiException catch (e) {
      AppLogger.logWarning(
        'DeepLink k= refusé (${e.statusCode}) → écran de connexion, route mémorisée.',
      );
    } catch (e) {
      AppLogger.logWarning('DeepLink k= : échec $e → écran de connexion, route mémorisée.');
    }
  }

  /// 636 / 647 — pose la session rendue par le serveur pour un lien d'e-mail
  /// (jeton `k=` d'une candidature, contact pub `l=`), puis rejoue la route
  /// mémorisée. `false` → rien n'est posé, l'écran de connexion reste affiché.
  Future<bool> _applyLinkSession636(dynamic response, String tag) async {
    if (response is! Map) {
      AppLogger.logWarning('DeepLink $tag : réponse inattendue → connexion.');
      return false;
    }
    final ok = await Get.find<AuthController>()
        .applyExchangedSession(Map<String, dynamic>.from(response));
    if (!ok) {
      AppLogger.logWarning('DeepLink $tag : session non appliquée → connexion.');
      return false;
    }
    // Déjà déclenché par l'enregistrement du profil ; sans effet si la route
    // a été consommée (la clé est retirée au premier passage).
    unawaited(replayPendingRoute());
    return true;
  }

  /// 627 (PAM) — lien de session sans mot de passe des comptes venus de la
  /// pub (`/posts/confirmer?l=…`) : il appartient au site, jamais à l'app. Pure.
  static bool isLeadConfirmLink627(Uri uri) {
    if (uri.scheme != 'https' && uri.scheme != 'http') return false;
    final segs = uri.pathSegments.where((x) => x.isNotEmpty).toList();
    return segs.length >= 2 && segs[0] == 'posts' && segs[1] == 'confirmer';
  }

  Future<void> _openInBrowser627(Uri uri) async {
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (e) {
      AppLogger.logWarning('DeepLink /posts/confirmer → navigateur impossible: $e');
    }
  }

  // ───── 647 (PAM, 27/11) — e-mail « ta demande est en ligne » → app connectée ─────
  //
  // `https://www.hopetsit.com/app/demande?l=<contact pub>[&next=<chemin>]`
  // (aussi `hopetsit://app/demande?l=…`). Mesure du 27/11 : les propriétaires
  // venus de la pub publient sur le site, puis devaient trouver « Pas de mot de
  // passe ? », retaper leur e-mail, ouvrir leur boîte et cliquer (4 gestes).
  // Un seul lien ouvre désormais l'app DÉJÀ connectée sur leurs demandes.

  static final RegExp _leadIdRegex647 = RegExp(r'^[a-f0-9]{32}$');

  /// 647 — identifiant du contact pub d'un lien `/app/demande?l=…` : 32
  /// caractères hexadécimaux MINUSCULES, chemin exact. `null` sinon. Pure.
  static String? adLeadId647(Uri uri) {
    try {
      final segs = uri.pathSegments.where((x) => x.isNotEmpty).toList();
      bool ok = false;
      if (uri.scheme == 'hopetsit') {
        ok = uri.host == 'app' && segs.length == 1 && segs[0] == 'demande';
      } else if (uri.scheme == 'https' && _allowedHttpsHosts.contains(uri.host)) {
        ok = segs.length == 2 && segs[0] == 'app' && segs[1] == 'demande';
      }
      if (!ok) return null;
      final l = uri.queryParameters['l'] ?? '';
      return _leadIdRegex647.hasMatch(l) ? l : null;
    } catch (_) {
      return null;
    }
  }

  /// 647 — `next` du lien, seulement s'il est un chemin INTERNE connu :
  /// `/application/<24 hex>`, `/posts…` (sauf `/posts/confirmer`, qui
  /// appartient au site), `/chat…`, `/bookings…`. Tout le reste (absent,
  /// `//…`, `http…`, chemin inconnu) → `null`. Jamais d'URL externe. Pure.
  static String? safeNext647(Uri uri) {
    String n;
    try {
      n = (uri.queryParameters['next'] ?? '').trim();
    } catch (_) {
      return null;
    }
    if (n.isEmpty || n.length > 600) return null;
    if (!n.startsWith('/') || n.startsWith('//') || n.contains('\\')) return null;
    if (n.runes.any((c) => c < 0x20)) return null;
    final p = Uri.tryParse(n);
    if (p == null || p.hasScheme || p.hasAuthority) return null;
    final segs = p.pathSegments.where((x) => x.isNotEmpty).toList();
    if (segs.isEmpty) return null;
    switch (segs.first) {
      case 'application':
        return segs.length == 2 && _objectIdRegex.hasMatch(segs[1]) ? n : null;
      case 'posts':
        return segs.length > 1 && segs[1] == 'confirmer' ? null : n;
      case 'chat':
      case 'bookings':
        return n;
    }
    return null;
  }

  /// 647 — route ouverte dans l'app une fois la session posée : le `next`
  /// valide (sans son jeton `k`, devenu inutile), sinon `/posts`. Pure.
  static String targetRoute647(Uri uri) {
    final n = safeNext647(uri);
    if (n == null) return '/posts';
    try {
      final p = Uri.parse(n);
      if (!p.queryParameters.containsKey('k')) return n;
      // (`withoutLinkToken636` garde `k` quand c'est le SEUL paramètre :
      // `replace(queryParameters: null)` ne retire rien. Fait ici à la main.)
      final q = Map<String, String>.from(p.queryParameters)..remove('k');
      return q.isEmpty ? p.path : Uri(path: p.path, queryParameters: q).toString();
    } catch (_) {
      return '/posts';
    }
  }

  /// 647 — page du site qui publie / confirme la demande (jamais un lien
  /// universel, cf. 627) : le `next` valide est gardé, ré-encodé. Pure.
  static Uri confirmBrowserUri647(String id, Uri source) {
    final n = safeNext647(source);
    return Uri.https('www.hopetsit.com', '/posts/confirmer', <String, String>{
      'l': id,
      if (n != null) 'next': n,
    });
  }

  /// Tests seulement : remplace l'ouverture du navigateur externe.
  @visibleForTesting
  static Future<void> Function(Uri uri)? browserOverride647;

  /// Tests / journal : dernière décision prise pour un lien `/app/demande`
  /// (`session:<route>`, `same:<route>`, `other:/posts`, `kept:/posts`,
  /// `login:<route>`, `browser:<url>`).
  @visibleForTesting
  static String? lastOutcome647;

  Future<void> _openConfirmInBrowser647(String id, Uri source, String why) async {
    final url = confirmBrowserUri647(id, source);
    lastOutcome647 = 'browser:$url';
    AppLogger.logInfo('DeepLink l= : $why → page du site dans le navigateur.');
    final override = browserOverride647;
    if (override != null) {
      await override(url);
      return;
    }
    await _openInBrowser627(url);
  }

  /// Indicateur discret pendant l'appel (jamais un écran, jamais bloquant :
  /// posé sur l'overlay, il survit au changement d'écran de la connexion).
  OverlayEntry? _showLinkLoader647() {
    try {
      final overlay = Get.key.currentState?.overlay;
      if (overlay == null) return null;
      final entry = OverlayEntry(
        builder: (_) => IgnorePointer(
          child: SafeArea(
            child: Align(
              alignment: Alignment.topCenter,
              child: Container(
                key: const Key('applink647_loader'),
                margin: const EdgeInsets.only(top: 12),
                width: 44,
                height: 44,
                padding: const EdgeInsets.all(11),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                  boxShadow: <BoxShadow>[
                    BoxShadow(color: Color(0x40E53715), blurRadius: 14, offset: Offset(0, 4)),
                  ],
                ),
                child: const CircularProgressIndicator(
                  strokeWidth: 2.6,
                  color: Color(0xFFE53715),
                ),
              ),
            ),
          ),
        ),
      );
      overlay.insert(entry);
      return entry;
    } catch (_) {
      return null;
    }
  }

  /// 647 — la session en cours est-elle celle du compte rendu par le serveur ?
  /// (même e-mail = même personne, règle des 3 profils ; repli sur l'id).
  bool _sameAccount647(dynamic response) {
    try {
      if (response is! Map) return false;
      final u = response['user'];
      final p = GetStorage().read(StorageKeys.userProfile);
      if (u is! Map || p is! Map) return false;
      String email(Map m) => (m['email'] ?? '').toString().trim().toLowerCase();
      String id(Map m) => (m['id'] ?? m['_id'] ?? '').toString().trim().toLowerCase();
      return (email(u).isNotEmpty && email(u) == email(p)) ||
          (id(u).isNotEmpty && id(u) == id(p));
    } catch (_) {
      return false;
    }
  }

  /// 647 — les 5 cas du lien `/app/demande?l=<id>` :
  ///  a. `GET /ad-leads/<id>` (public) ;
  ///  b. confirmé, pas de session → `POST /ad-leads/<id>/confirm` (idempotent)
  ///     → session posée comme pour le lien `k=` (636) → route visée ;
  ///  c. une session existe : jamais remplacée. Même compte → route visée ;
  ///     autre compte → `/posts` pour lui, journalisé ;
  ///  d. non confirmé / 404 / erreur → la page du site, navigateur externe ;
  ///  e. échec après (b) → écran de connexion habituel, route mémorisée.
  Future<void> _openFromLeadLink647(Uri uri, String id) async {
    final target = targetRoute647(uri);
    final hadSession = _hasSession();
    OverlayEntry? loader = _showLinkLoader647();
    void done() {
      try {
        loader?.remove();
      } catch (_) {/* overlay déjà démonté */}
      loader = null;
    }

    try {
      if (!Get.isRegistered<ApiClient>()) {
        done();
        await _openConfirmInBrowser647(id, uri, 'client API absent');
        return;
      }
      final api = Get.find<ApiClient>();
      dynamic lead;
      try {
        lead = await api.get('/ad-leads/$id');
      } on ApiException catch (e) {
        done();
        await _openConfirmInBrowser647(id, uri, 'contact illisible (${e.statusCode})');
        return;
      } catch (e) {
        done();
        await _openConfirmInBrowser647(id, uri, 'contact illisible ($e)');
        return;
      }
      if (lead is! Map || lead['confirmed'] != true) {
        done();
        await _openConfirmInBrowser647(id, uri, 'demande pas encore publiée');
        return;
      }

      dynamic res;
      Object? failure;
      try {
        res = await api.post('/ad-leads/$id/confirm', body: <String, dynamic>{});
      } catch (e) {
        failure = e;
      }

      if (hadSession) {
        done();
        if (failure == null && _sameAccount647(res)) {
          lastOutcome647 = 'same:$target';
          AppLogger.logInfo('DeepLink l= : même compte déjà connecté → $target.');
          await openRoute(target);
        } else {
          lastOutcome647 = failure == null ? 'other:/posts' : 'kept:/posts';
          AppLogger.logWarning(
            'DeepLink l= : une autre session est ouverte (ou compte non vérifiable) '
            '→ session conservée, /posts.',
          );
          await openRoute('/posts');
        }
        return;
      }

      // Pas de session : la route est mémorisée D'ABORD (comme le lien k=) —
      // rejouée après la session, ou après la connexion si le serveur refuse.
      _rememberPendingRoute(Uri.parse('https://www.hopetsit.com$target'));
      if (failure != null || !Get.isRegistered<AuthController>()) {
        lastOutcome647 = 'login:$target';
        AppLogger.logWarning('DeepLink l= : session impossible ($failure) → connexion, route mémorisée.');
        return;
      }
      final ok = await _applyLinkSession636(res, 'l=');
      lastOutcome647 = ok ? 'session:$target' : 'login:$target';
      if (ok) AppLogger.logInfo('DeepLink l= : session ouverte par le lien de la demande → $target.');
    } finally {
      done();
    }
  }

  /// v23.1 part 125 — Phase 2 audit M1.
  /// Regex strict pour valider un Mongo ObjectId 24 hex chars. Tout autre
  /// pattern (URL malicieuse passée via Intent depuis une app tierce, ou
  /// payload nullbyte/SQLi style) est rejeté AVANT navigation.
  static final RegExp _objectIdRegex = RegExp(r'^[a-fA-F0-9]{24}$');

  /// v23.1 part 146 — Regex stricte pour le one-time token de bridge web→app.
  /// Format : 64 chars hex lowercase (32 bytes random côté backend).
  /// Toute autre chaîne est rejetée avant l'appel `/auth/exchange`.
  static final RegExp _ottRegex = RegExp(r'^[a-f0-9]{64}$');

  /// v23.1 part 146 — hosts HTTPS autorisés pour les App Links.
  /// Inclut `www.` car Vercel sert le site sur les deux variantes et
  /// l'utilisateur peut taper sur n'importe laquelle depuis un email.
  static const Set<String> _allowedHttpsHosts = <String>{
    'hopetsit.com',
    'www.hopetsit.com',
    'app.hopetsit.com',
  };

  Future<void> _handle(Uri uri) async {
    // v23.1 part 125 — accepte exclusivement :
    //   hopetsit://<action>[/<arg>]                    (deep link app)
    //   https://hopetsit.com/<action>[/<arg>]          (App Links signés)
    //   https://www.hopetsit.com/<action>[/<arg>]      (variante www, v146)
    //   https://app.hopetsit.com/<action>[/<arg>]      (sous-domaine futur)
    // Tout autre host HTTPS est rejeté — empêche une app tierce de
    // forger une URL `https://malicious.example/pay/<id>` qui serait
    // résolue par notre AppLinks listener.
    if (uri.scheme == 'hopetsit') {
      // OK, scheme custom propre.
    } else if (uri.scheme == 'https' && _allowedHttpsHosts.contains(uri.host)) {
      // OK, App Links signés (autoVerify=true en manifest).
    } else {
      AppLogger.logWarning(
        'DeepLink rejected (unsupported scheme/host): ${uri.scheme}://${uri.host}',
      );
      return;
    }

    final segs = uri.pathSegments;
    final first =
        uri.host.isNotEmpty && uri.scheme == 'hopetsit'
            ? uri.host
            : (segs.isNotEmpty ? segs.first : '');
    // v561 — segments APRÈS l'action, quel que soit le schéma :
    //   hopetsit://friends/requests → host=friends, path=[requests]
    //   https://hopetsit.com/friends/requests → path=[friends, requests]
    final rest = (uri.scheme == 'hopetsit' && uri.host.isNotEmpty)
        ? segs
        : (segs.length > 1 ? segs.sublist(1) : const <String>[]);

    // v19.2.0 — 4 chemins supportés :
    //   hopetsit://pay/:bookingId          → écran paiement
    //   hopetsit://chat[/:conversationId]  → écran chat (liste ou conversation)
    //   hopetsit://bookings[/:bookingId]   → écran réservations (provider accepte)
    //   hopetsit://notifications           → écran notifications
    // v23.1 part 146 — 5e chemin :
    //   hopetsit://auth?ott=<token>        → bridge session web → app
    // v449 — lien canonique des emails : `https://hopetsit.com/open`
    // (ou `hopetsit://open`). Objectif voulu par Daniel : « email → app si
    // installée ; sinon /download. Ne route PAS vers une conversation
    // précise ». Côté app, le simple fait d'avoir intercepté le lien suffit :
    // l'app est ouverte (ou ramenée au premier plan). Si l'utilisateur n'est
    // pas connecté, le splash/auth affiche le login puis l'accueil — flux
    // standard. On NE navigue donc nulle part : no-op gracieux.
    // v496 — Daniel : « depuis l'email, mon ami a cliqué "Voir la demande" →
    // GRAND ÉCRAN NOIR ». CAUSE RACINE : le lien App Link ouvre l'app et on
    // faisait Get.to(FriendsScreen) (ou autre écran authentifié) MÊME quand
    // l'utilisateur n'a PAS de session → l'écran exige auth + controllers non
    // initialisés → rendu NOIR. FIX : sans session, on ne navigue NULLE PART
    // (no-op gracieux) → le splash/onboarding affiche l'accueil public
    // (S'inscrire / Se connecter), exactement comme /open. Le pending link est
    // mémorisé pour reprise après login. Seuls open/app/auth passent sans
    // session (auth gère sa propre connexion via OTT).
    // v546 — Daniel : « améliore l'ajout d'amis ». Le bouton Partager de
    // l'écran Amis envoyait déjà https://hopetsit.com/invite?from=<id>, mais
    // RIEN ne traitait ce lien à l'arrivée : l'app s'ouvrait et c'est tout.
    // Désormais : avec session → demande d'ami envoyée automatiquement ;
    // sans session → l'invitation est mémorisée et rejouée juste après la
    // connexion ou l'inscription (cf. replayPendingInvite).
    if (first == 'invite') {
      await _handleInvite(uri);
      return;
    }

    // 627 (PAM) — `/posts/confirmer?l=<lead>&next=…` (e-mails des comptes
    // venus de la pub, SAM 27/10) : c'est la PAGE DU SITE qui ouvre la
    // session sans mot de passe et date la preuve du clic. L'app ne sait pas
    // le faire : on rend le lien au navigateur (avant : Android l'attrapait
    // par le préfixe « /post » et ouvrait l'accueil, la preuve était perdue).
    if (isLeadConfirmLink627(uri)) {
      await _openInBrowser627(uri);
      return;
    }

    // 647 (PAM, 27/11) — `/app/demande?l=<contact pub>` (e-mail « ta demande est
    // en ligne ») : ouvre l'app connectée sur les demandes du propriétaire.
    // Avant le test « lien public /app » plus bas, qui n'ouvrait que l'app.
    final l647 = adLeadId647(uri);
    if (l647 != null) {
      await _openFromLeadLink647(uri, l647);
      return;
    }

    // 636 (BOB / FLO, 08/11) — lien signé `k=` des e-mails « candidats »
    // (`/application/<id>?choose=1&k=…`) reçu SANS session : le compte vient
    // du site (pas de mot de passe). L'AASA ouvre l'app → on ouvre la session
    // par le serveur (POST /auth/application-link) puis la candidature visée.
    // Lien invalide → écran de connexion actuel, route mémorisée (inchangé).
    final k636 = applicationLinkToken636(uri);
    if (k636 != null && !_hasSession()) {
      await _openSessionFromApplicationLink636(uri, k636);
      return;
    }

    final isPublicLink = first == 'open' || first == 'app' || first == 'auth';
    if (!isPublicLink && !_hasSession()) {
      // v561 — on mémorise la destination : elle est rejouée juste après la
      // connexion (replayPendingRoute), au lieu d'être perdue.
      _rememberPendingRoute(uri);
      AppLogger.logInfo(
        'DeepLink "$first" reçu SANS session → mémorisé, rejoué après login '
        '(onboarding/login s\'affiche au lieu d\'un écran noir).',
      );
      return;
    }
    if (first == 'open' || first == 'app') {
      AppLogger.logInfo('DeepLink /open — app ouverte (aucune navigation).');
      return;
    }
    // v561 — Daniel : « du mail : écran noir » / « ça me renvoie d'abord sur
    // le site ». Toute destination authentifiée attend que le menu principal
    // (StackedNavigationWrapper) soit monté : au démarrage à froid par un
    // lien ou un push, Get.to() partait AVANT l'accueil → pile vide = noir.
    await _waitForShell();
    final second = rest.isNotEmpty ? rest.first : '';
    if (first == 'pay') {
      // v23.1 part 125 — bookingId DOIT être un ObjectId 24 hex. Sinon
      // on log et on ignore (anti Intent Redirection).
      // v23.1.155 — accepte aussi `?bookingId=<id>` (format query param
      // utilise par emailLinkBuilder.js cote backend pour les liens
      // /pay sans path arg).
      var rawBookingId = rest.isNotEmpty ? rest.last : '';
      if (rawBookingId.isEmpty || rawBookingId == 'pay') {
        rawBookingId = uri.queryParameters['bookingId'] ?? '';
      }
      if (!_objectIdRegex.hasMatch(rawBookingId)) {
        AppLogger.logWarning(
          'DeepLink rejected (invalid bookingId): "$rawBookingId"',
        );
        _openBookingsScreen();
        return;
      }
      await _openPayment(rawBookingId);
    } else if (first == 'chat') {
      // v561 — /chat/:conversationId ouvre LA conversation (rôle courant) ;
      // /chat seul ouvre la liste.
      if (_objectIdRegex.hasMatch(second)) {
        await _openConversation(second, uri.queryParameters);
      } else {
        _openChatList();
      }
    } else if (first == 'meet-after') {
      // 667 — « Alors, cette rencontre ? » (propriétaire). Autre profil actif,
      // ou identifiant illisible : la conversation, jamais une impasse.
      if (_objectIdRegex.hasMatch(second) && _currentRole() == 'owner') {
        openMeetAfter667(second);
      } else if (_objectIdRegex.hasMatch(second)) {
        await _openConversation(second, uri.queryParameters);
      } else {
        _openChatList();
      }
    } else if (first == 'bookings' || first == 'walk') {
      // v561 — /bookings/:id → fiche de la réservation (propriétaire) ; liste
      // pour les prestataires (leurs boutons d'action y sont). /walk/:id idem
      // (le suivi de balade est intégré à la réservation).
      // 09/12 (lot E) — `?panel=code` (carte d'accueil « Paiement confirmé ») :
      // onglet Réservations → CETTE réservation → panneau du code du rôle
      // (« Voir mon code » / « Saisir le code »). Le code n'est jamais dans
      // l'adresse ni dans le journal.
      final codePanel = uri.queryParameters['panel'] == 'code';
      if (_objectIdRegex.hasMatch(second) && _currentRole() == 'owner') {
        await _openOwnerBookingDetail(second, openCode: codePanel);
      } else if (_objectIdRegex.hasMatch(second)) {
        // v566 — prestataire : la FICHE de la réservation (chronologie de remise,
        // « Animal récupéré / rendu »), plus la liste.
        await _openProviderBookingDetail(second, openCode: codePanel);
      } else {
        _openBookingsScreen();
      }
    } else if (first == 'notifications') {
      _openNotificationsScreen();
    } else if (first == 'book' || first == 'post') {
      // v561 — /post/:id → la fiche de l'annonce ; sans id → réservations.
      if (_objectIdRegex.hasMatch(second)) {
        await _openPost(second);
      } else {
        _openBookingsScreen();
      }
    } else if (first == 'posts' && second == kPublishSegment648) {
      // 648 — notification « Besoin de faire garder ton animal ? Publie ta
      // demande… » (push et cloche) : le formulaire de publication.
      await _openPublishRequest648();
    } else if (first == 'posts' &&
        applicationTarget627(uri) != null &&
        _currentRole() == 'owner') {
      // 627 — `/posts?application=<id>[&choose=1]` (cible de la page
      // /application/<id> du site) : la candidature, comme sur le site.
      final t = applicationTarget627(uri)!;
      await _openOwnerApplication(t.id, chooseNow: t.choose);
    } else if (first == 'posts') {
      // v561 — mails du cycle de vie « publie une annonce » → accueil, onglet
      // « Mes annonces » (premier onglet de l'accueil propriétaire).
      _goToTab(0);
    } else if (first == 'rates' || first == 'tarifs') {
      // 621 — Profil › Tarifs du gardien / promeneur (notification « ajoute
      // ton tarif … pour rester candidat »). Un propriétaire n'a pas de
      // tarifs : il va sur son profil.
      String role = '';
      try {
        role = (Get.find<AuthController>().userRole.value ?? '').toLowerCase();
      } catch (_) {}
      if (role == 'sitter' || role == 'walker') {
        // 646 (PAM, 25/11) — l'écran descend sur la rubrique qui manque
        // (le prix par jour d'abord), curseur dans le champ, avec un encadré
        // FIXE « Écris ici ton prix pour une journée, puis enregistre. ».
        // Avant : un bandeau de 2 secondes, et l'écran restait en haut sur
        // « Visite à domicile ».
        // 676 — `/rates/visit`, `/rates/walk`, `/rates/day` : la rubrique que
        // le serveur réclame. Sinon 'auto' : la première vide.
        Get.to(() => MyRatesScreen(role: role, focus: ratesFocus676(second)));
      } else {
        _openProfileScreen();
      }
    } else if (first == 'wallet') {
      // v561 — écran Portefeuille (solde, versements, retraits).
      // v569 — le portefeuille n'existe que pour gardien / promeneur : un
      // PROPRIÉTAIRE tombait sur l'erreur serveur brute « requires role(s) ».
      // Il va sur « Mes paiements ».
      String role = '';
      try {
        role = (Get.find<AuthController>().userRole.value ?? '').toLowerCase();
      } catch (_) {}
      if (role == 'sitter' || role == 'walker') {
        Get.to(() => const WalletScreen());
      } else {
        Get.to(() => const OwnerPaymentsScreen());
      }
    } else if (first == 'team-chat') {
      // 676 — la conversation « HoPetSit » ; éteinte, ou serveur plus ancien : la cloche.
      if (!await openTeamChat676()) _openNotificationsScreen();
    } else if (first == 'update') {
      // 676 — mise à jour de l'app : sa page sur le store, sinon les notifications.
      if (!await openStore676()) _openNotificationsScreen();
    } else if (first == 'subscription') {
      Get.to(() => const CoinShopScreen(initialTab: 3));
    } else if (first == 'paw-spot' || first == 'pawspot') {
      Get.to(() => const CoinShopScreen(initialTab: 2));
    } else if (first == 'pawpoints') {
      // 628 — parité site (`/pawpoints`) : écran « Mes PawPoints » (carte dorée,
      // rang, classement). Sert aussi à le vérifier au simulateur (`openurl`).
      Get.to(() => const PawspotLeaderboardScreen());
    } else if (first == 'shop') {
      // v602 — /shop/<onglet> : 0 PawBoost · 1 PawFollow · 2 PawSpot · 3 Premium.
      final tab = int.tryParse(second) ?? 0;
      Get.to(() => CoinShopScreen(initialTab: tab.clamp(0, 3)));
    } else if (first == 'spot') {
      // v532 — lien de PARTAGE d'un PawSpot : https://hopetsit.com/spot/<id>.
      // v552 — Daniel : « que ça tombe sur la chose précise ». On passe l'id
      // à la carte, qui se centre sur le spot et ouvre sa fiche au lieu de
      // s'ouvrir n'importe où.
      final spotId = rest.isNotEmpty ? rest.first : (uri.queryParameters['id'] ?? '');
      // v604 — onglet PawMap du menu (le menu ne disparaît jamais).
      openPawMap(
        focusSpotId: _objectIdRegex.hasMatch(spotId) ? spotId : null,
      );
    } else if (first == 'alert' || first == 'alerte' || first == 'report') {
      // v552 — lien de partage d'un signalement / d'un SOS animal :
      // https://hopetsit.com/alert/<id> → carte centrée + fiche ouverte.
      final reportId =
          rest.isNotEmpty ? rest.first : (uri.queryParameters['id'] ?? '');
      openPawMap(
        focusReportId: _objectIdRegex.hasMatch(reportId) ? reportId : null,
      );
    } else if (first == 'map' || first == 'pawmap') {
      // v552 — « Partager la carte » : https://hopetsit.com/map?lat&lng&z
      // rouvre la PawMap exactement au même endroit et au même zoom.
      final lat = double.tryParse(uri.queryParameters['lat'] ?? '');
      final lng = double.tryParse(uri.queryParameters['lng'] ?? '');
      final z = double.tryParse(uri.queryParameters['z'] ?? '');
      // v559 — `&route=1` : ouvrir la carte avec l'itinéraire déjà lancé vers
      // ce point (modes à pied / vélo / voiture + virages).
      final route = uri.queryParameters['route'] == '1';
      // v584 — acquisition : `?city=paris` (lien partagé, page de ville du
      // site) → la carte s'ouvre sur cette ville, avec le menu.
      final city = (uri.queryParameters['city'] ?? '').trim();
      // v604 — toujours l'onglet PawMap du menu, jamais une page poussée.
      if (route && lat != null && lng != null) {
        openPawMapWithRoute(lat, lng);
      } else if (lat != null && lng != null) {
        openPawMapAt(lat, lng, zoom: z ?? 13);
      } else if (city.isNotEmpty) {
        await _openPawMapOnCity(city, zoom: z ?? 12);
      } else {
        openPawMap();
      }
    } else if (first == 'request') {
      // v602 — nouvelle demande de réservation (prestataire) : la carte de la
      // demande avec Accepter / Refuser. Propriétaire : la fiche.
      if (!_objectIdRegex.hasMatch(second)) {
        _openBookingsScreen();
      } else if (_currentRole() == 'owner') {
        await _openOwnerBookingDetail(second);
      } else {
        Get.to(() => NotificationSitterNewRequestCardViewScreen(bookingId: second));
      }
    } else if (first == 'application') {
      // v602 — candidature reçue (propriétaire) : LA candidature.
      // 627 — `?choose=1` (bouton « Choisir <prénom> » de l'e-mail / du SMS
      // « candidats reçus ») : encart « Choisir <prénom> et payer » en tête.
      final t = applicationTarget627(uri);
      if (t != null && _currentRole() == 'owner') {
        await _openOwnerApplication(t.id, chooseNow: t.choose);
      } else {
        _openBookingsScreen();
      }
    } else if (first == 'my-applications' || first == 'candidatures') {
      // 651 (PAM) — « Mes candidatures » du gardien / promeneur (et la
      // proposition de prix du propriétaire à accepter / refuser).
      // 651b (ZOE) — profil propriétaire actif : bascule sur le profil
      // prestataire concerné s'il existe, sinon la liste des notifications
      // (jamais « Mes réservations » du propriétaire).
      await _openMyApplications651(uri);
    } else if (first == 'identity' || first == 'kyc') {
      // v602 — vérification d'identité (Didit) : l'écran de vérification.
      Get.to(() => const KycVerificationScreen());
    } else if (first == 'reviews') {
      // v602 — avis reçu : la liste de MES avis (note + commentaires).
      await openMyReviews(
        role: _currentRole(),
        accent: AppColors.activeRoleAccent(),
      );
    } else if (first == 'member') {
      // v602 — /member/<rôle>/<id> : profil d'un membre (ami accepté).
      final memberRole = second.toLowerCase();
      final memberId = rest.length > 1 ? rest[1] : '';
      if (_objectIdRegex.hasMatch(memberId) &&
          const <String>['owner', 'sitter', 'walker'].contains(memberRole)) {
        openMemberProfile(userId: memberId, role: memberRole, name: '');
      } else {
        Get.to(() => const FriendsScreen());
      }
    } else if (first == 'profile') {
      _openProfileScreen();
    } else if (first == 'friends' || first == 'amis' ||
               first == 'family' || first == 'live') {
      // v561 — Daniel : « Voir la demande / Voir mes amis depuis le mail ».
      //   /friends            → onglet « Mes amis »
      //   /friends/requests   → onglet « Demandes » (accepter / refuser)
      //   /friends/family ou /family → onglet « Famille »
      //   /friends/live ou /live     → personnes en direct
      final sub = first == 'friends' || first == 'amis' ? second : first;
      if (sub == 'live') {
        Get.to(() => const PeopleLiveScreen());
      } else if (sub == 'requests' || sub == 'demandes') {
        Get.to(() => const FriendsScreen(initialIndex: 1));
      } else if (sub == 'family' || sub == 'famille') {
        Get.to(() => const FriendsScreen(initialIndex: 3));
      } else {
        Get.to(() => const FriendsScreen());
      }
    } else if (first == 'auth') {
      // v23.1 part 146 — auto-login via one-time token issued by the website.
      // Format attendu : hopetsit://auth?ott=<64 hex>
      //              ou : https://hopetsit.com/auth?ott=<64 hex>
      final ott = uri.queryParameters['ott'];
      if (ott == null || !_ottRegex.hasMatch(ott)) {
        AppLogger.logWarning(
          'DeepLink rejected (invalid ott): "${ott ?? "<null>"}"',
        );
        return;
      }
      await _handleAuthOtt(ott);
    } else {
      AppLogger.logInfo(
        'DeepLink path not handled (no-op): "${uri.path}"',
      );
    }
  }

  /// 648 — type de la notification « publie ta demande » (serveur du 27/11).
  static const String kOwnerPublishNudge2711 = 'owner_publish_nudge_2711';

  /// 648 — route interne du formulaire de publication. N'est émise que par
  /// l'app (jamais par un e-mail ni par le site).
  static const String kPublishSegment648 = 'new';
  static const String kPublishRoute648 = '/posts/$kPublishSegment648';

  /// 649 — « publier d'abord », chemin Google / Apple : la demande saisie
  /// sans compte est gardée en brouillon et le formulaire se rouvre dès que
  /// la session existe (même mémoire que les liens reçus sans session).
  static void rememberPublishAfterLogin649() {
    try {
      GetStorage().write(_pendingRouteKey, kPublishRoute648);
    } catch (_) {/* best-effort */}
  }

  /// 649 (ZOE) — la demande vient d'être publiée par e-mail + code : le
  /// rendez-vous « rouvrir le formulaire après la connexion » posé par un
  /// appui Google / Apple abandonné ne doit plus jouer (sinon le formulaire
  /// complet, vide, recouvre « Demande publiée »). Ne touche à aucune autre
  /// route en attente.
  static void forgetPublishAfterLogin649() {
    try {
      final box = GetStorage();
      if (box.read(_pendingRouteKey) == kPublishRoute648) {
        box.remove(_pendingRouteKey);
      }
    } catch (_) {/* best-effort */}
  }

  /// 648 — ouverture du formulaire, remplaçable en test (le vrai écran est
  /// aussi monté dans `test/nudge648_test.dart`).
  @visibleForTesting
  static Future<dynamic>? Function()? publishOpenerOverride648;

  /// 648 — ce que le dernier appui « publie ta demande » a ouvert :
  /// `form` (formulaire sur l'accueil), `home` (accueil seul : profil gardien
  /// ou promeneur, qui ne publie pas), `home-fallback` (formulaire en échec),
  /// `form-already` (formulaire déjà ouvert, laissé tel quel).
  @visibleForTesting
  static String? lastOutcome648;

  /// 648 — `/posts/new` : l'accueil (1er onglet, « Mes annonces ») PUIS, pour
  /// un propriétaire, le formulaire de publication posé dessus — le retour
  /// arrière ramène sur l'accueil, jamais sur un écran vide. Même ouverture
  /// que le bouton « Publier » de l'accueil. Un gardien / promeneur ne publie
  /// pas : il reste sur son accueil. Toute erreur laisse sur l'accueil.
  Future<void> _openPublishRequest648() async {
    // Formulaire déjà à l'écran (demande en cours de saisie) : on n'y touche
    // pas — revenir à l'accueil effacerait ce qui est écrit.
    if (Get.currentRoute == '/PublishReservationRequestScreen') {
      lastOutcome648 = 'form-already';
      return;
    }
    _goToTab(0);
    if (_currentRole() != 'owner') {
      lastOutcome648 = 'home';
      return;
    }
    try {
      final opener = publishOpenerOverride648 ??
          () => Get.to<dynamic>(() => const PublishReservationRequestScreen());
      final pending = opener();
      lastOutcome648 = 'form';
      // Au retour d'une demande publiée : « Mes annonces » se recharge (comme
      // depuis le bouton de l'accueil). Jamais attendu : l'appelant n'est pas
      // bloqué tant que le formulaire est ouvert.
      unawaited(pending?.then((dynamic r) {
        try {
          if (r == PublishReservationRequestController.kPublishedResult600 &&
              Get.isRegistered<PostsController>()) {
            Get.find<PostsController>().refreshPosts();
          }
        } catch (_) {/* best-effort */}
      }).catchError((Object _) {}));
    } catch (e) {
      lastOutcome648 = 'home-fallback';
      AppLogger.logError('DeepLink /posts/new : formulaire non ouvert, accueil gardé', error: e);
    }
  }

  /// v584 — ville d'un lien partagé → géocodage puis PawMap centrée ; ville
  /// introuvable → la carte s'ouvre quand même (autour de l'utilisateur).
  Future<void> _openPawMapOnCity(String city, {double zoom = 12}) async {
    try {
      final pos = await LocationService()
          .getCoordinatesFromCity(city)
          .timeout(const Duration(seconds: 6), onTimeout: () => null);
      if (pos != null) {
        openPawMapAt(pos.latitude, pos.longitude, zoom: zoom);
        return;
      }
    } catch (e) {
      AppLogger.logWarning('DeepLink city geocoding failed: $e');
    }
    CustomSnackbar.showInfo(
      title: 'PawMap',
      message: 'pawmap_link_city_unknown'.tr,
    );
    openPawMap();
  }

  // ───────────────────────── v561 — routeur unifié ─────────────────────────

  /// Ouvre une route « thème » (`/friends/requests`, `/chat/<id>`,
  /// `/bookings/<id>`, `/alert/<id>`…) exactement comme un lien universel.
  /// Utilisé par le tap sur un push (champ `route` du payload) et par la
  /// cloche. Une route sans `/` initial est acceptée.
  Future<void> openRoute(String route, {String? recipientRole}) async {
    // v575 — audit P1-3 : une notification émise pour un AUTRE profil de la
    // même personne ouvrait un écran qui répond 403 (la session porte le rôle
    // actif). On n'y va pas : on ouvre la liste des notifications avec un
    // bandeau qui dit de quel profil il s'agit. Le changement de rôle
    // automatique n'est pas fait ici (il dépend d'AuthController).
    final r = route.trim();
    if (r.isEmpty) return;
    final path = r.startsWith('/') ? r : '/$r';
    // 651b (ZOE) — « Mes candidatures » (proposition de prix) gère elle-même
    // l'autre profil : bascule sur le profil prestataire s'il existe, sinon la
    // liste des notifications (voir _openMyApplications651).
    // 676 — `/update` (le store) ne dépend d'aucun profil.
    // `/team-chat` : le même fil pour ses trois profils.
    final ownRole651 = path == '/update' || path == '/team-chat' || path.startsWith('/my-applications') ||
        path.startsWith('/candidatures');
    // 663 (lot PUSH) — alerte touchée SANS session (appareil gardé après déconnexion) : on mémorise la route ET
    // le profil destinataire ; ils sont rejoués après la connexion (replayPendingRoute).
    if (!_hasSession()) {
      _rememberPendingRole663(recipientRole);
      try {
        CustomSnackbar.showInfo(
            title: 'notifications_title'.tr,
            message: 'push663_sign_in_to_open'.tr);
      } catch (_) {/* bandeau facultatif */}
      await _safeHandle(Uri.parse('https://hopetsit.com$path'));
      return;
    }
    // 663 — « le profil actif ne doit pas masquer un dossier autorisé » : si la personne A le profil destinataire,
    // on bascule dessus puis on ouvre la fiche ; sinon (ou bascule refusée) comportement d'avant (liste + bandeau).
    if (!ownRole651 && await _switchToRecipientRole663(recipientRole)) {
      await _safeHandle(Uri.parse('https://hopetsit.com$path'));
      return;
    }
    if (!ownRole651 && blockedForOtherRole(recipientRole)) return;
    await _safeHandle(Uri.parse('https://hopetsit.com$path'));
  }

  static const _pendingRoleKey663 = 'pending_deep_role663';

  void _rememberPendingRole663(String? role) {
    try {
      final r = (role ?? '').trim().toLowerCase();
      if (const <String>['owner', 'sitter', 'walker'].contains(r)) {
        GetStorage().write(_pendingRoleKey663, r);
      } else {
        GetStorage().remove(_pendingRoleKey663);
      }
    } catch (_) {/* best-effort */}
  }

  /// 663 — règle pure (testée) : faut-il basculer de profil avant d'ouvrir ? Oui si le destinataire est un rôle
  /// valide, différent du rôle actif, et que la personne a ce profil.
  static bool needsRoleSwitch663(
      {required String? recipientRole,
      required String current,
      required List<String> available}) {
    final target = (recipientRole ?? '').trim().toLowerCase();
    if (!const <String>['owner', 'sitter', 'walker'].contains(target)) {
      return false;
    }
    if (target == current.trim().toLowerCase()) return false;
    return available.map((e) => e.toLowerCase()).contains(target);
  }

  /// 663 — bascule vers le profil destinataire. Vrai seulement si la bascule a réussi.
  Future<bool> _switchToRecipientRole663(String? recipientRole) async {
    AuthController? auth;
    try {
      auth = Get.find<AuthController>();
    } catch (_) {
      return false;
    }
    if (!needsRoleSwitch663(
        recipientRole: recipientRole,
        current: _currentRole(),
        available: auth.availableRoles.toList())) {
      return false;
    }
    final target = recipientRole!.trim().toLowerCase();
    try {
      await auth.switchRole(targetRole: target);
    } catch (_) {
      return false;
    }
    if ((auth.userRole.value ?? '').toLowerCase() != target) return false;
    // Le nouveau menu se monte après la bascule (Get.offAll) : on le laisse s'installer avant d'ouvrir la fiche.
    await Future.delayed(const Duration(milliseconds: 900));
    await _waitForShell();
    return true;
  }

  /// v575 — audit P1-3. Renvoie `true` (et informe l'utilisateur) quand
  /// [recipientRole] est un rôle valide DIFFÉRENT du rôle actif.
  /// Sans `recipientRole` (ancien serveur), on ne bloque jamais.
  bool blockedForOtherRole(String? recipientRole) {
    final target = (recipientRole ?? '').trim().toLowerCase();
    if (!const <String>['owner', 'sitter', 'walker'].contains(target)) {
      return false;
    }
    if (target == _currentRole()) return false;
    _openNotificationsScreen();
    CustomSnackbar.showInfo(
      title: 'notifications_title'.tr,
      message: 'fixes575_notification_other_role'.tr
          .replaceAll('{role}', fixes575RoleLabelKey(target).tr),
    );
    return true;
  }

  // Route « thème » pour un type de notification. Sert au tap sur un push
  // (prioritaire sur le champ `route` du serveur, voir [resolvePushRoute]) et
  // à la cloche.
  //
  // v602 (ZOE) — Daniel : « toutes les notifications, dans la cloche et sur
  // l'app, doivent renvoyer à la tâche PRÉCISE ». Ce routeur ne renvoie plus
  // jamais une liste quand une cible précise existe :
  //   nouvelle demande (prestataire)  → /request/<bookingId> (la carte Accepter/Refuser)
  //   candidature reçue (propriétaire) → /application/<applicationId>
  //   candidature refusée              → /post/<postId> (la demande)
  //   réservation mutuellement acceptée (propriétaire) → /pay?bookingId=
  //   identité (kyc_*)                 → /identity
  //   avis reçu                        → /reviews
  //   boost / abonnement / parrainage  → /shop/<onglet>
  //   ami accepté                      → /member/<rôle>/<id>
  //   famille                          → /friends/family
  //   PawSpot validé / populaire       → /spot/<spotId>
  // Les chemins historiques (/bookings, /chat…) restent compris : les apps
  // 598-601 reçoivent toujours le `route` calculé par le serveur.
  // Les notifications de suivi en direct (live_*) sont à PAM : inchangées.
  /// 663 (FINITIONS) — type et route de l'avis générique (`push_generic_663` du serveur).
  static const String kPushGenericType663 = 'push_generic_663';
  static const String kPushGenericRoute663 = '/notifications?generic=1';

  /// 676 — page de l'app sur le store de ce téléphone (mêmes adresses que
  /// `AppUpdateService`). Faux si rien ne s'est ouvert. Remplaçable en test.
  static Future<bool> Function() openStore676 = _openStoreDefault676;

  static String storeUrl676(TargetPlatform platform) => platform == TargetPlatform.iOS
      ? 'https://apps.apple.com/app/id6763645719'
      : 'https://play.google.com/store/apps/details?id=com.cardellihermanos.hopetsit';

  static Future<bool> _openStoreDefault676() async {
    try {
      return await launchUrl(Uri.parse(storeUrl676(defaultTargetPlatform)), mode: LaunchMode.externalApplication);
    } catch (e) {
      AppLogger.logError('DeepLink: store not opened', error: e);
      return false;
    }
  }

  /// 676 — rubrique de « Mes tarifs » visée par `/rates/<rubrique>`. Pure.
  static String ratesFocus676(String segment) =>
      const <String>{'day', 'visit', 'walk'}.contains(segment.toLowerCase()) ? segment.toLowerCase() : 'auto';

  static String routeForNotification(
    String type,
    Map<String, dynamic>? data, {
    String? role,
  }) {
    // 644 — gabarits « payer plus tard » du serveur (22/11) : ils voyagent sous
    // un type existant (`templateType`) ; s'ils arrivaient un jour comme type,
    // ils ouvrent la même destination que ce type (jamais la simple liste).
    const later2211 = <String, String>{
      'pay_later_reminder_2211': 'booking_accepted',
      'pay_later_released_owner_2211': 'application_new',
      'pay_later_released_provider_2211': 'booking_cancelled_by_owner',
      // 645 — « … a regardé ta proposition » (serveur du 24/11) : envoyé au
      // PRESTATAIRE sous le type `application_new` avec postId → la demande
      // (où se trouve le bouton de contact). Même destination si le gabarit
      // arrivait un jour comme type.
      'owner_viewed_2411': 'application_new',
      // 646 — « 💶 Ta candidature est partie… il manque juste ton tarif ! »
      // (serveur du 25/11) : envoyé sous le type `application_service_changed`
      // → Mes tarifs. Même destination si le gabarit arrivait comme type.
      'rate_to_confirm_2511': 'application_service_changed',
      // 676 — les quatre messages du 30/12 (quel prix manque) : même type, le
      // gabarit dit la destination exacte (voir `application_service_changed`).
      'rate_walk_offer_3012': 'application_service_changed',
      'rate_walk_dates_3012': 'application_service_changed',
      'rate_walk_3012': 'application_service_changed',
      'rate_visit_3012': 'application_service_changed',
    };
    // 663 (FINITIONS) — gabarits du serveur de la 663 (locales/*/notifications.json) : ils voyagent sous un type
    // existant (`new_request_nearby` + templateKey ; avis générique : le type d'origine + generic663). S'ils arrivaient
    // un jour comme type, la nouvelle demande ouvre la fiche de la demande, comme `new_request_nearby`.
    if (type.toLowerCase() == 'new_request_nearby_663') {
      return routeForNotification('new_request_nearby', data, role: role);
    }
    // Avis générique (appareil déconnecté, ni nom ni prix) : la liste des notifications, ouverte APRÈS connexion
    // (la route est mémorisée par le chemin des liens sans session). Marquée `generic=1` : destination voulue,
    // pas le repli des types inconnus.
    if (type.toLowerCase() == kPushGenericType663) return kPushGenericRoute663;
    final t = later2211[type.toLowerCase()] ?? type.toLowerCase();
    final d = data ?? const <String, dynamic>{};
    final r = (role ?? (d['recipientRole'] ?? '').toString()).toLowerCase();
    final isOwner = r == 'owner';
    final isProvider = r == 'sitter' || r == 'walker';
    String id(String key) {
      final v = (d[key] ?? '').toString();
      return _objectIdRegex.hasMatch(v) ? v : '';
    }
    final bookingId = id('bookingId').isNotEmpty ? id('bookingId') : id('id');
    final bookingPath = bookingId.isNotEmpty ? '/bookings/$bookingId' : '/bookings';
    final conv = id('conversationId');
    final chatPath = conv.isNotEmpty ? '/chat/$conv' : '/chat';
    final postId = id('postId');
    final postPath = postId.isNotEmpty ? '/post/$postId' : '/bookings';
    final reportId = id('reportId');
    final applicationId = id('applicationId');
    // « Mes candidatures » du profil prestataire destinataire, sur la bonne.
    String myApplications() {
      final q = <String>[
        if (applicationId.isNotEmpty) 'id=$applicationId',
        if (isProvider) 'role=$r',
      ];
      return q.isEmpty ? '/my-applications' : '/my-applications?${q.join('&')}';
    }
    if (t == 'booking_accepted' || t == 'payment_failed' || t == 'payment_required') {
      return bookingId.isNotEmpty ? '/pay?bookingId=$bookingId' : bookingPath;
    }
    // Les deux parties ont signé : le propriétaire doit payer.
    if (t == 'booking_mutually_accepted') {
      if (isOwner && bookingId.isNotEmpty) return '/pay?bookingId=$bookingId';
      return bookingPath;
    }
    // 672 — code de remise envoyé par le propriétaire : la conversation (carte « Valider » en un appui).
    if (t == 'handover_code_sent_672') return conv.isNotEmpty ? chatPath : bookingPath;
    if (t == 'new_message' || t == 'message' || t == 'message_new' ||
        t == 'chat_auto_welcome' || t == 'booking_paid_chat_unlocked') {
      return conv.isNotEmpty
          ? chatPath
          : (t == 'booking_paid_chat_unlocked' ? bookingPath : '/chat');
    }
    if (t == 'chat_addon_activated') return '/chat';
    // 667 — rencontre gratuite : la carte vit dans la conversation ; après la
    // rencontre, le propriétaire arrive sur « Alors, cette rencontre ? ».
    if (t.startsWith('pre_meet_')) {
      if (t.startsWith('pre_meet_after_owner') && conv.isNotEmpty) return '/meet-after/$conv';
      return chatPath;
    }
    // 651 (PAM, 01/12) — « Le propriétaire te propose un prix » (serveur du
    // 22/11, type `price_offer_2211`, envoyé au gardien / promeneur) : l'écran
    // « Mes candidatures », où la proposition se traite (Accepter / Garder mon
    // prix). Avant : la liste des réservations, et seul le lien de l'e-mail
    // permettait de répondre (défaut 1 de ZOE, 30/11).
    if (t == 'price_offer_2211') {
      if (isOwner) return postPath;
      // 651b (ZOE) — le rôle destinataire voyage dans la route : ouverte
      // pendant que le profil PROPRIÉTAIRE est actif, elle bascule sur ce
      // profil prestataire (jamais « Mes réservations » du propriétaire).
      return myApplications();
    }
    if (t == 'walk_started' || t == 'walk_finished') {
      return bookingId.isNotEmpty ? '/walk/$bookingId' : bookingPath;
    }
    // Nouvelle demande de réservation reçue par le prestataire : la carte
    // de la demande (Accepter / Refuser), pas la liste.
    if (t == 'booking_new') {
      if (bookingId.isEmpty) return '/bookings';
      return isOwner ? bookingPath : '/request/$bookingId';
    }
    // Candidature reçue par le propriétaire : la candidature elle-même.
    // 617 (ADA) — « ta demande expire dans 2 jours, N candidats » : même
    // destination que la candidature reçue (Choisir → Payer).
    // 620 — « Tes dates sont posées, voici le prix de chaque candidat » :
    // la liste des candidats de la demande (l'annonce, bandeau Candidats).
    if (t == 'application_pricing_updated') {
      return postId.isNotEmpty ? postPath : '/bookings';
    }
    // 648 (PAM, 28/11) — « Besoin de faire garder ton animal ? Publie ta
    // demande… » (serveur du 27/11, envoyé au profil propriétaire, sans
    // donnée) : le formulaire de publication, posé sur l'accueil. Avant, le
    // type était inconnu → `/notifications` : dans la cloche, l'appui rouvrait
    // la liste où l'on était déjà (refus de ZOE du 27/11).
    if (t == kOwnerPublishNudge2711) return kPublishRoute648;
    // 621 (serveur 620b) — « la demande est passée en Visite à domicile :
    // ajoute ton tarif par visite pour rester candidat » → l'écran Tarifs du
    // gardien / promeneur, directement (sa candidature est recalculée par le
    // serveur dès que le tarif existe).
    if (t == 'application_service_changed') {
      if (isOwner) return postPath;
      // 676 — le serveur dit depuis le 30/12 quel prix manque (`templateKey`,
      // utils/rateMissingTemplate3012). Un GARDIEN candidat à une promenade n'a
      // pas de prix de promenade dans « Mes tarifs » : c'est dans « Mes
      // candidatures » qu'il propose son prix.
      final key = (d['templateKey'] ?? '').toString().toLowerCase();
      final template = key.isNotEmpty ? key : type.toLowerCase();
      if (template.startsWith('rate_walk_offer') || template.startsWith('rate_walk_dates')) return myApplications();
      if (template.startsWith('rate_walk')) return '/rates/walk';
      if (template.startsWith('rate_visit')) return '/rates/visit';
      return '/rates';
    }
    if (t == 'application_new' || t == 'request_expiry_617') {
      if (applicationId.isNotEmpty && !isProvider) {
        return '/application/$applicationId';
      }
      return postId.isNotEmpty ? postPath : '/bookings';
    }
    // Candidature refusée : la demande concernée (postId ajouté côté serveur
    // en 602 ; les anciennes notifications sans postId gardent la liste).
    if (t == 'application_rejected') {
      return postId.isNotEmpty ? postPath : '/bookings';
    }
    if (t == 'still_free_1011' || t == 'new_request_nearby' || t == 'new_request_for_you' ||
        t == 'post_new' || t == 'post_application_eligible' ||
        t == 'application_rejected_other_accepted' ||
        t.startsWith('post_')) {
      return postPath;
    }
    // v565 — remise / rendu de l'animal (handover_*) → détail de réservation.
    if (t.startsWith('booking_') || t.startsWith('application_') ||
        t.startsWith('service_') || t.startsWith('handover_') ||
        t == 'visit_report' || t == 'payment_success' ||
        // 654 — « remboursement en cours de traitement » (serveur du 04/12,
        // `refund_manual_0412`, porte `bookingId`) : la réservation, pas la
        // simple liste des notifications.
        t.startsWith('refund_')) {
      return bookingPath;
    }
    if (t.startsWith('payout_') || t.startsWith('withdrawal_') ||
        t == 'wallet_credited' || t.contains('wallet')) {
      return '/wallet';
    }
    // Vérification d'identité (Didit, 3 €) : l'écran de vérification.
    if (t.startsWith('kyc_')) return '/identity';
    if (t == 'new_review') return '/reviews';
    // 617 (BOB) — demande d'avis à la fin de la 1re garde : la réservation
    // (bouton « Laisser un avis » dessus) ; « N prévenus » après la
    // publication : la demande elle-même.
    if (t == 'review_request_617') return bookingPath;
    // 1610 (SAM) — « Partagez votre fiche » : le profil du prestataire.
    if (t == 'sitter_invite_1610') return '/profile';
    if (t == 'post_published_617') return postPath;
    if (t == 'premium_achieved' || t == 'top_sitter_achieved') {
      return '/profile';
    }
    // Boutique : l'onglet de l'achat concerné (0 PawBoost · 1 PawFollow ·
    // 2 PawSpot · 3 Paw Premium).
    if (t.startsWith('map_boost') || t == 'profile_boost_activated') {
      return '/shop/0';
    }
    if (t == 'referral_credited') return '/shop/1'; // -10 % sur PawFollow
    if (t.startsWith('subscription_')) {
      final plan = (d['plan'] ?? '').toString().toLowerCase();
      return plan.startsWith('premium') ? '/shop/3' : '/shop/1';
    }
    if (t == 'pawspot_validated' || t == 'pawspot_popular') {
      final spotId = id('spotId');
      return spotId.isNotEmpty ? '/spot/$spotId' : '/shop/2';
    }
    if (t == 'friend_request_received' || t == 'family_invitation_received') {
      return '/friends/requests';
    }
    if (t == 'friend_request_accepted') {
      final who = id('byUserId');
      final whoRole = (d['byUserRole'] ?? '').toString().toLowerCase();
      if (who.isNotEmpty &&
          const <String>['owner', 'sitter', 'walker'].contains(whoRole)) {
        return '/member/$whoRole/$who';
      }
      return '/friends';
    }
    if (t.startsWith('family_')) return '/friends/family';
    // v602 — la demande de suivi, son acceptation et son refus vivent dans
    // une carte du CHAT : on ouvre cette conversation (jamais l'écran Amis,
    // qui ne montre pas ces demandes). Miroir de emailLinkBuilder.js.
    if (t == 'live_tracking_request_received' || t == 'live_tracking_refused') {
      return conv.isNotEmpty ? chatPath : '/chat';
    }
    if (t == 'live_tracking_accepted') {
      return conv.isNotEmpty ? chatPath : '/friends/live';
    }
    // v565 — partage en direct : « toujours actif » / session terminée.
    if (t == 'live_still_active' || t == 'live_session_ended') return '/friends/live';
    if (t.startsWith('friend_') || t.startsWith('live_tracking')) {
      return '/friends';
    }
    // 610 (ZOE) — geste du bon Samaritain : ouvre le danger confirmé.
    if (t == 'sos_pet_nearby' || t == 'lost_pet_sighting' ||
        t == 'good_samaritan_premium') {
      return reportId.isNotEmpty ? '/alert/$reportId' : '/map';
    }
    // 661 — « Mets à jour l'app : paiements CB et IBAN à jour » (serveur du
    // 09/12, catégorie paiements) : l'écran des paiements de la personne
    // (/wallet = Portefeuille du prestataire, « Mes paiements » du
    // propriétaire), jamais la simple liste ni la PawMap.
    if (t == 'app_update_0912') return '/wallet';
    if (t == 'app_update_664' || t == 'app_update_668') return '/bookings'; // 664, 668 — jamais une notification qui n'ouvre rien
    // 676 — « Mets à jour l'app » (serveur du 22/12) : la page de l'app sur le store.
    if (t == 'app_update_675') return '/update';
    // 676 — message privé de l'équipe HoPetSit (27/12) : il se lit dans la
    // cloche, c'est sa destination VOULUE (`private=1`), pas le repli des types
    // inconnus. Écrit dans la conversation « HoPetSit » (`teamChat`) : ce fil.
    if (TeamChat676.isTeamAlert(t, d)) return '/team-chat';
    if (t == 'admin_private_2712') return '/notifications?private=1';
    return '/notifications';
  }

  /// v602 — route à ouvrir au tap sur un push : celle de l'app quand elle
  /// connaît le type (plus précise que le `route` du serveur, gardé tel quel
  /// pour les apps 598-601), sinon celle du serveur (type ajouté plus tard).
  static String resolvePushRoute(
    String type,
    Map<String, dynamic> data, {
    String? role,
  }) {
    final server = (data['route'] ?? '').toString().trim();
    // Suivi en direct (live_*) : territoire de PAM, dont la route est posée
    // par le serveur (602 : la carte de la demande dans le chat) → on la suit.
    if (type.toLowerCase().startsWith('live_') && server.startsWith('/')) {
      return server;
    }
    final local = routeForNotification(type, data, role: role);
    if (local != '/notifications') return local;
    return server.startsWith('/') ? server : local;
  }

  static const _pendingRouteKey = 'pending_deep_route';

  void _rememberPendingRoute(Uri uri) {
    try {
      final path = uri.scheme == 'hopetsit'
          ? '/${uri.host}${uri.path}'
          : uri.path;
      final q = uri.hasQuery ? '?${uri.query}' : '';
      GetStorage().write(_pendingRouteKey, '$path$q');
    } catch (_) {/* best-effort */}
  }

  /// Appelé après une connexion réussie : rejoue la destination d'un lien /
  /// push reçu alors que l'utilisateur n'était pas connecté.
  static Future<void> replayPendingRoute() async {
    String? route;
    try {
      route = GetStorage().read(_pendingRouteKey) as String?;
      GetStorage().remove(_pendingRouteKey);
    } catch (_) {
      route = null;
    }
    if (route == null || route.isEmpty) return;
    // 663 — profil destinataire mémorisé avec la route (alerte touchée sans session).
    String? role;
    try {
      role = GetStorage().read(_pendingRoleKey663) as String?;
      GetStorage().remove(_pendingRoleKey663);
    } catch (_) {
      role = null;
    }
    await Future.delayed(const Duration(milliseconds: 1200));
    await instance.openRoute(route, recipientRole: role);
  }

  /// Attend (max ~6 s) que le menu principal soit monté avant de pousser un
  /// écran authentifié. Sans ça, au démarrage à froid via lien/push, la pile
  /// de navigation est vide → écran noir.
  Future<void> _waitForShell() async {
    for (var i = 0; i < 30 && !navWrapperMounted.value; i++) {
      await Future.delayed(const Duration(milliseconds: 200));
    }
    if (!navWrapperMounted.value) {
      AppLogger.logWarning('DeepLink: menu principal non monté après 6 s, on navigue quand même.');
    }
  }

  /// Bascule sur un onglet du menu principal. Renvoie `false` si le menu
  /// n'est pas monté (l'appelant pousse alors l'écran en repli).
  bool _goToTab(int index) {
    if (!navWrapperMounted.value) return false;
    try {
      Get.until((route) => route.isFirst);
    } catch (_) {/* déjà à la racine */}
    _tabByLinkAt650 = (nowForTests650 ?? DateTime.now)(); // 650e — voir hasPendingLink3110
    requestedTab.value = index;
    return true;
  }

  Future<void> _openConversation(String conversationId, Map<String, String> q) async {
    final isSitter = _currentRole() != 'owner';
    String name = (q['name'] ?? '').trim();
    String image = '';
    try {
      if (isSitter) {
        if (!Get.isRegistered<SitterChatController>()) {
          Get.put(SitterChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
        }
        final c = Get.find<SitterChatController>();
        await c.reloadConversations();
        for (final conv in c.conversations) {
          if (ChatPairs676.same(conv.id, conversationId)) { // 676 — l'autre réservation de la même personne
            if (name.isEmpty) name = conv.contactName;
            image = conv.contactImage;
            break;
          }
        }
      } else {
        if (!Get.isRegistered<ChatController>()) {
          Get.put(ChatController(Get.find<ChatRepository>(), storage: Get.find<GetStorage>()));
        }
        final c = Get.find<ChatController>();
        await c.reloadConversations();
        for (final conv in c.conversations) {
          if (ChatPairs676.same(conv.id, conversationId)) { // 676 — l'autre réservation de la même personne
            if (name.isEmpty) name = conv.contactName;
            image = conv.contactImage;
            break;
          }
        }
      }
    } catch (e) {
      AppLogger.logError('DeepLink _openConversation: contact lookup failed', error: e);
    }
    if (name.isEmpty || name == 'Unknown') name = 'common_user'.tr;
    // 08/12 (ZOE, lot C) — notification d'un fil déjà affiché : on y revient
    // au lieu d'empiler une deuxième copie de la même conversation.
    if (ChatOpen0812.bringToFront(conversationId)) return;
    // 668 — une AUTRE conversation est devant : on ouvre bien la nouvelle
    // (GetX ignore sinon un écran du même nom), sans y emporter le brouillon
    // destiné à la première personne.
    FocusManager.instance.primaryFocus?.unfocus();
    try {
      if (isSitter) {
        Get.find<SitterChatController>().messageController.clear();
      } else {
        Get.find<ChatController>().messageController.clear();
      }
    } catch (_) {/* contrôleur absent : rien à vider */}
    if (isSitter) {
      Get.to(() => SitterIndividualChatScreen(
            conversationId: conversationId,
            contactName: name,
            contactImage: image,
          ),
          preventDuplicates: false);
    } else {
      Get.to(() => IndividualChatScreen(
            conversationId: conversationId,
            contactName: name,
            contactImage: image,
          ),
          preventDuplicates: false);
    }
  }

  Future<void> _openOwnerBookingDetail(String bookingId, {bool openCode = false}) async {
    BookingModel? booking;
    try {
      if (Get.isRegistered<BookingsController>()) {
        booking = Get.find<BookingsController>()
            .bookings
            .firstWhereOrNull((b) => b.id == bookingId);
      }
      if (booking == null && Get.isRegistered<OwnerRepository>()) {
        final all = await Get.find<OwnerRepository>().getMyBookings();
        booking = all.firstWhereOrNull((b) => b.id == bookingId);
      }
    } catch (e) {
      AppLogger.logError('DeepLink _openOwnerBookingDetail failed', error: e);
    }
    if (booking == null) {
      _showGone('notif602_booking_gone');
      _openBookingsScreen();
      return;
    }
    final b = booking;
    // 09/12 (lot E) — depuis l'accueil : l'onglet Réservations d'abord (le
    // retour ramène à la liste, menu visible), puis la fiche.
    if (openCode) _goToTab(3);
    Get.to(() => OwnerBookingDetailScreen(
          booking: b,
          onPay: () => _openPayment(b.id),
        ));
    if (openCode) _openCodePanel0912(b, isOwner: true);
  }

  /// 09/12 (lot E) — panneau du code sur la fiche qui vient de s'ouvrir, si
  /// l'étape est disponible maintenant (mêmes règles que Réservations) ; sinon
  /// la fiche seule (« Voir le rendez-vous »).
  void _openCodePanel0912(BookingModel b, {required bool isOwner}) {
    final panel = codePanelFor0912(b, isOwner: isOwner);
    if (panel == CodePanel0912.none) return;
    final role = _currentRole();
    final accent = role == 'walker'
        ? AppColors.walkerAccent
        : (role == 'sitter' ? AppColors.sitterAccent : AppColors.primaryColor);
    // Laisse la fiche finir sa transition avant d'ouvrir la feuille.
    Future<void>.delayed(const Duration(milliseconds: 450), () async {
      final ctx = Get.context;
      if (ctx == null || !ctx.mounted) return;
      if (panel == CodePanel0912.showCode) {
        await BookingActions0812.showHandoverCode(ctx, b, accent: accent);
      } else {
        await BookingActions0812.providerStart(b, role: role, accent: accent);
      }
    });
  }

  /// v566 — `/bookings/:id` côté gardien / promeneur → fiche de la réservation.
  /// Repli sur la liste si la réservation est introuvable, ou si elle est encore
  /// « en attente » : les boutons Accepter / Refuser vivent dans la liste (la
  /// fiche ouverte sans ses callbacks aurait un bouton inerte).
  Future<void> _openProviderBookingDetail(String bookingId, {bool openCode = false}) async {
    BookingModel? booking;
    try {
      final isWalker = _currentRole() == 'walker';
      BookingModel? find() => isWalker
          ? (Get.isRegistered<WalkerBookingsController>()
              ? Get.find<WalkerBookingsController>()
                  .bookings
                  .firstWhereOrNull((b) => b.id == bookingId)
              : null)
          : (Get.isRegistered<SitterBookingsController>()
              ? Get.find<SitterBookingsController>()
                  .bookings
                  .firstWhereOrNull((b) => b.id == bookingId)
              : null);
      booking = find();
      if (booking == null) {
        // Réservation plus récente que la liste en mémoire → on recharge une fois.
        if (isWalker && Get.isRegistered<WalkerBookingsController>()) {
          await Get.find<WalkerBookingsController>().loadBookings(silent: true, force: true);
        } else if (!isWalker && Get.isRegistered<SitterBookingsController>()) {
          await Get.find<SitterBookingsController>().loadBookings(silent: true, force: true);
        }
        booking = find();
      }
    } catch (e) {
      AppLogger.logError('DeepLink _openProviderBookingDetail failed', error: e);
    }
    if (booking == null) {
      // v602 — cible disparue : on le dit, puis la liste la plus proche.
      _showGone('notif602_booking_gone');
      _openBookingsScreen();
      return;
    }
    if (booking.status == 'pending') {
      // v602 — demande encore à traiter : la carte Accepter / Refuser (avant :
      // la liste, où il fallait retrouver la demande).
      Get.to(() => NotificationSitterNewRequestCardViewScreen(bookingId: bookingId));
      return;
    }
    final b = booking;
    if (openCode) _goToTab(3);
    Get.to(() => SitterBookingDetailScreen(booking: b));
    if (openCode) _openCodePanel0912(b, isOwner: false);
  }

  Future<void> _openPost(String postId) async {
    PostModel? post;
    try {
      final pc = Get.isRegistered<PostsController>()
          ? Get.find<PostsController>()
          : Get.put(PostsController());
      PostModel? find() {
        for (final p in pc.posts) {
          if (p.id == postId) return p;
        }
        for (final p in pc.postsWithoutMedia) {
          if (p.id == postId) return p;
        }
        return null;
      }
      post = find();
      if (post == null) {
        try {
          final repo = Get.isRegistered<PostRepository>()
              ? Get.find<PostRepository>()
              : PostRepository(Get.find<ApiClient>());
          post = await repo.getPostById(postId);
        } catch (_) {
          post = null;
        }
      }
    } catch (e) {
      AppLogger.logError('DeepLink _openPost failed', error: e);
    }
    if (post == null) {
      // v602 — demande supprimée : message clair + l'accueil (les demandes
      // du prestataire / « Mes annonces » du propriétaire), pas les réservations.
      _showGone('notif602_post_gone');
      if (!_goToTab(0)) _openBookingsScreen();
      return;
    }
    final p = post;
    Get.to(() => NotificationPostViewScreen(post: p));
  }

  /// v602 — la cible d'une notification n'existe plus : message clair.
  void _showGone(String key) {
    try {
      CustomSnackbar.showInfo(title: 'notifications_title'.tr, message: key.tr);
    } catch (_) {/* best-effort */}
  }

  /// v602 — candidature reçue (propriétaire). Avant, taper la notification
  /// ACCEPTAIT la candidature sans rien demander (et refusait les autres
  /// candidats de la demande). On ouvre désormais les candidats de CETTE
  /// demande (Choisir / Refuser, avec confirmation) ; si le propriétaire
  /// choisit ce gardien, la page de paiement s'ouvre juste après.
  /// 628 (PAM) — paiement d'une réservation (écran Airwallex, ou la fiche si
  /// déjà payée) : appelé par la feuille des candidats dès que le choix est
  /// fait, quel que soit le chemin d'entrée (bandeau d'accueil, lien, chat).
  /// 661 — [autoPayTotal661] : le propriétaire vient d'appuyer sur « Payer
  /// [total] » du récapitulatif (accord envoyé) : la page carte s'ouvre
  /// directement, sans second récapitulatif ; ce total est celui qu'il a validé.
  Future<void> openBookingPayment628(String bookingId, {double? autoPayTotal661, String? payMethod667}) =>
      _openPayment(bookingId, autoPayTotal661: autoPayTotal661, payMethod667: payMethod667);

  /// 661 — après un paiement réussi : plus d'écran « Continuer ». Onglet
  /// Réservations, puis la fiche de CETTE réservation (« Réservation
  /// confirmée »), avec un court message. Ouverture de fiche existante.
  Future<void> openPaidBooking661(String bookingId, {String firstName = ''}) async {
    try {
      Get.until((route) => route.isFirst);
    } catch (_) {/* pile déjà au départ */}
    _goToTab(3);
    final String message =
        'pay661_done_body'.tr.replaceAll('{name}', firstName.trim().isEmpty ? '—' : firstName.trim());
    // 667 (maquette 10) — la fenêtre « Réservation confirmée » remplace le petit
    // message : même titre, même phrase, et la fiche du rendez-vous dessous
    // (« Voir le rendez-vous » et la croix la referment). Réservation pas encore
    // dans la liste (réseau) : le message d'avant.
    final BookingModel? paid = Get.isRegistered<BookingsController>()
        ? Get.find<BookingsController>().bookings.firstWhereOrNull((b) => b.id == bookingId)
        : null;
    final BuildContext? ctx = Get.context;
    if (paid == null || ctx == null || !ctx.mounted) {
      try {
        CustomSnackbar.showSuccess(title: 'pay661_done_title'.tr, message: message);
      } catch (_) {/* message facultatif */}
    }
    if (_objectIdRegex.hasMatch(bookingId)) {
      await _openOwnerBookingDetail(bookingId);
    }
    if (paid != null && ctx != null && ctx.mounted) {
      final BuildContext? top = Get.context;
      if (top != null && top.mounted) unawaited(showPaidSheet667(top, booking: paid, message: message));
    }
  }

  /// 628 (PAM) — bandeau « Choisir (prénom) et payer » de la conversation :
  /// même parcours que le lien `?choose=1` (feuille des candidats, encart,
  /// puis paiement de la réservation créée).
  Future<void> openOwnerApplication628(String applicationId,
          {bool chooseNow = true}) =>
      _openOwnerApplication(applicationId, chooseNow: chooseNow);

  Future<void> _openOwnerApplication(String applicationId,
      {bool chooseNow = false}) async {
    final ApplicationsController ctrl = Get.isRegistered<ApplicationsController>()
        ? Get.find<ApplicationsController>()
        : Get.put(ApplicationsController());
    await ctrl.loadApplications();
    final app = ctrl.applications.firstWhereOrNull((a) => a.id == applicationId);
    if (app == null) {
      _showGone('notif602_application_gone');
      _goToTab(0);
      return;
    }
    final status = app.status.toLowerCase().trim();
    final bookingId = app.bookingId ?? '';
    if (status == 'accepted' || status == 'agreed') {
      if (_objectIdRegex.hasMatch(bookingId)) {
        await _openPayment(bookingId); // déjà payée → la fiche
      } else {
        _openBookingsScreen();
      }
      return;
    }
    if (status == 'rejected' || status == 'cancelled') {
      _showGone('notif602_application_rejected');
      _goToTab(0);
      return;
    }
    final postId = app.postId ?? '';
    final ctx = Get.context;
    if (!_objectIdRegex.hasMatch(postId) || ctx == null || !ctx.mounted) {
      _goToTab(0);
      return;
    }
    // 624 — le candidat de la notification en premier et entouré ; repère
    // « a ouvert ses candidats » (source notification).
    // 628 — la feuille ouvre elle-même le paiement dès que le choix est fait
    // (`PostCandidatesSheet.show`), pour TOUS les chemins d'entrée.
    await PostCandidatesSheet.show(
        context: ctx,
        postId: postId,
        highlightApplicationId: applicationId,
        source: 'notification',
        chooseNow: chooseNow);
  }

  // v23.1.286 — navigation par rôle vers les VRAIS écrans (les routes nommées
  // /chat, /bookings… n'étaient pas enregistrées → no-op). On pousse l'écran
  // comme le fait /friends. Le rôle vient de AuthController.
  String _currentRole() {
    try {
      return (Get.find<AuthController>().userRole.value ?? '').toLowerCase();
    } catch (_) {
      return 'owner';
    }
  }

  static const _pendingInviteKey = 'pending_friend_invite';

  /// v546 — `/invite?from=ID&role=owner|sitter|walker`
  /// (ou `/invite/ROLE/ID`). Envoie la demande d'ami si une session existe,
  /// sinon mémorise l'invitation pour la rejouer après connexion.
  Future<void> _handleInvite(Uri uri) async {
    final segs = uri.pathSegments;
    var fromId = (uri.queryParameters['from'] ?? '').trim();
    var role = (uri.queryParameters['role'] ?? '').trim().toLowerCase();
    if (fromId.isEmpty && segs.length >= 3 && segs.first == 'invite') {
      role = segs[1].toLowerCase();
      fromId = segs[2];
    }
    if (!_objectIdRegex.hasMatch(fromId)) {
      AppLogger.logWarning('DeepLink invite rejeté (id invalide): "$fromId"');
      return;
    }
    if (!const {'owner', 'sitter', 'walker'}.contains(role)) role = 'owner';

    if (!_hasSession()) {
      try {
        GetStorage().write(_pendingInviteKey, {'from': fromId, 'role': role});
      } catch (_) {/* best-effort */}
      AppLogger.logInfo(
        'DeepLink invite mémorisé (pas de session) → rejoué après connexion.',
      );
      return;
    }
    await _sendInvite(fromId, role);
  }

  /// Appelé après une connexion / inscription réussie (AuthController) :
  /// rejoue l'invitation reçue quand l'utilisateur n'était pas connecté.
  static Future<void> replayPendingInvite() async {
    Map? raw;
    try {
      raw = GetStorage().read(_pendingInviteKey) as Map?;
    } catch (_) {
      raw = null;
    }
    if (raw == null) return;
    final fromId = (raw['from'] ?? '').toString();
    final role = (raw['role'] ?? 'owner').toString();
    try {
      GetStorage().remove(_pendingInviteKey);
    } catch (_) {/* noop */}
    if (fromId.isEmpty) return;
    // Laisse l'écran d'accueil se monter avant d'afficher le retour.
    await Future.delayed(const Duration(milliseconds: 1500));
    await _sendInvite(fromId, role);
  }

  static Future<void> _sendInvite(String fromId, String role) async {
    try {
      final controller = Get.isRegistered<FriendController>()
          ? Get.find<FriendController>()
          : Get.put(FriendController(), permanent: true);
      final err = await controller.sendRequest(fromId, role);
      if (err.isEmpty) {
        CustomSnackbar.showSuccess(
          title: 'friends_invite_sent_title'.tr,
          message: 'friends_invite_sent_message'.tr,
        );
      } else if (err == 'ALREADY_ACCEPTED') {
        CustomSnackbar.showInfo(
          title: 'friends_invite_sent_title'.tr,
          message: 'friends_invite_already_friends'.tr,
        );
      } else if (err == 'ALREADY_PENDING') {
        CustomSnackbar.showInfo(
          title: 'friends_invite_sent_title'.tr,
          message: 'friends_invite_already_pending'.tr,
        );
      } else if (err == 'SELF') {
        CustomSnackbar.showInfo(
          title: 'friends_invite_sent_title'.tr,
          message: 'friends_invite_self'.tr,
        );
      } else {
        CustomSnackbar.showError(title: 'common_error'.tr, message: err);
      }
    } catch (e) {
      AppLogger.logError('DeepLink invite : envoi échoué', error: e);
    }
  }

  /// v496 — Y a-t-il une session active ? (JWT présent). Sert à éviter
  /// d'ouvrir un écran authentifié (FriendsScreen, etc.) sur un appareil non
  /// connecté → écran noir. Best-effort : si l'ApiClient n'est pas encore
  /// enregistré (boot précoce), on considère « pas de session ».
  bool _hasSession() {
    try {
      if (!Get.isRegistered<ApiClient>()) return false;
      final t = Get.find<ApiClient>().authToken;
      return t != null && t.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  // v573 — Daniel : « le menu d'en bas avait disparu ». Chat, Réservations et
  // Profil SONT des onglets (mêmes index pour les 3 rôles : 0 Accueil · 1 Chat
  // · 2 PawMap · 3 Réservations · 4 Profil). Un lien ou une notification les
  // EMPILAIT comme pages plein écran, donc sans menu. On bascule désormais sur
  // l'onglet ; l'empilement ne sert plus que de repli si le menu n'est pas là.
  void _openChatList() {
    if (_goToTab(1)) return;
    if (_currentRole() == 'owner') {
      Get.to(() => const ChatScreen());
    } else {
      Get.to(() => const SitterChatScreen()); // sitter + walker partagent
    }
  }

  void _openBookingsScreen() {
    if (_goToTab(3)) return;
    switch (_currentRole()) {
      case 'walker':
        Get.to(() => const WalkerBookingsScreen());
        break;
      case 'sitter':
        Get.to(() => const SitterBookingsScreen());
        break;
      default:
        Get.to(() => const OwnerBookingsScreen());
    }
  }

  Future<void> _openMyApplications651(Uri uri) async {
    final hid = uri.queryParameters['id'] ?? '';
    final highlight = _objectIdRegex.hasMatch(hid) ? hid : null;
    AuthController? auth;
    try {
      auth = Get.find<AuthController>();
    } catch (_) {
      auth = null;
    }
    final current = _currentRole();
    final role = myApplicationsRole651(
      current: current,
      wanted: uri.queryParameters['role'],
      available: auth?.availableRoles ?? const <String>[],
    );
    if (role == null) {
      _openNotificationsScreen();
      return;
    }
    if (role != current) {
      if (auth == null) {
        _openNotificationsScreen();
        return;
      }
      await auth.switchRole(targetRole: role);
      if ((auth.userRole.value ?? '').toLowerCase() != role) {
        // Bascule refusée (réseau, serveur) : le message d'erreur est déjà
        // affiché ; on montre au moins la notification.
        _openNotificationsScreen();
        return;
      }
    }
    Get.to(() => MyApplications651Screen(role: role, highlightId: highlight));
  }

  void _openNotificationsScreen() {
    if (_currentRole() == 'owner') {
      Get.to(() => const NotificationsScreen());
    } else {
      // v532 — écran complet pour tous les rôles (cf. sitter_homescreen).
      Get.to(() => const NotificationsScreen()); // sitter + walker
    }
  }

  void _openProfileScreen() {
    if (_goToTab(4)) return;
    switch (_currentRole()) {
      case 'walker':
        Get.to(() => const WalkerProfileScreen());
        break;
      case 'sitter':
        Get.to(() => const SitterProfileScreen());
        break;
      default:
        Get.to(() => const ProfileScreen());
    }
  }

  /// v23.1 part 146 — Bridge de session web → app.
  ///
  /// Reçoit un OTT (one-time token) issu de POST /auth/one-time-token côté
  /// website. On l'échange via POST /auth/exchange contre un JWT 30j et on
  /// applique la session dans `AuthController.applyExchangedSession`, qui
  /// stocke le token + role + user et navigate vers le bon home.
  ///
  /// Robustesse :
  ///   - L'OTT a déjà été validé par regex côté `_handle`.
  ///   - On affiche un loader pendant le call réseau (peut prendre ~500ms
  ///     sur Render free-tier en cold start).
  ///   - En cas d'erreur (token expiré, déjà utilisé, réseau down), on
  ///     ferme le loader et on montre un toast d'erreur. L'utilisateur
  ///     atterrit sur l'écran courant (splash → onboarding ou home).
  Future<void> _handleAuthOtt(String ott) async {
    // Loader pendant l'exchange. Si Get.context est null malgré
    // `_navigatorReady = true` (cas pathologique), on skip silencieusement
    // le loader visuel mais on continue l'exchange.
    final hasContext = Get.context != null;
    if (hasContext) {
      // 650c (ZOE) — `Get.dialog`, pas `showDialog` : `Get.isDialogOpen` ne
      // voit QUE les dialogues ouverts par GetX. Avec `showDialog`, les
      // `if (Get.isDialogOpen == true) Get.back()` plus bas ne fermaient
      // jamais ce chargeur.
      Get.dialog<void>(
        const Center(
          child: SizedBox(
            width: 48,
            height: 48,
            child: CircularProgressIndicator(strokeWidth: 3),
          ),
        ),
        barrierDismissible: false,
        barrierColor: AppColors.modalBarrier(),
      );
    }

    try {
      if (!Get.isRegistered<ApiClient>()) {
        AppLogger.logError(
          'DeepLink _handleAuthOtt: ApiClient not registered',
        );
        return;
      }
      final apiClient = Get.find<ApiClient>();
      final response = await apiClient.post(
        '/auth/exchange',
        body: {'token': ott},
      );

      if (response is! Map<String, dynamic>) {
        AppLogger.logError(
          'DeepLink _handleAuthOtt: unexpected response type ${response.runtimeType}',
        );
        if (hasContext && Get.isDialogOpen == true) Get.back();
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'common_error_message'.tr,
        );
        return;
      }

      // Ferme le loader AVANT d'appeler applyExchangedSession (qui va
      // Get.offAll vers home — sinon le loader resterait par-dessus).
      if (hasContext && Get.isDialogOpen == true) Get.back();

      if (!Get.isRegistered<AuthController>()) {
        AppLogger.logError(
          'DeepLink _handleAuthOtt: AuthController not registered',
        );
        return;
      }
      final authController = Get.find<AuthController>();
      final ok = await authController.applyExchangedSession(response);

      if (!ok) {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'common_error_message'.tr,
        );
      }
    } on ApiException catch (e) {
      if (hasContext && Get.isDialogOpen == true) Get.back();
      AppLogger.logError(
        'DeepLink _handleAuthOtt ApiException',
        error: e,
      );
      // 401 = token expiré / déjà utilisé. On affiche un message clair
      // sans révéler les internes (anti enumeration).
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.statusCode == 401
            ? 'deeplink_expired_msg'.tr
            : 'common_error_message'.tr,
      );
    } catch (e, st) {
      if (hasContext && Get.isDialogOpen == true) Get.back();
      AppLogger.logError(
        'DeepLink _handleAuthOtt failed',
        error: e,
        stackTrace: st,
      );
    }
  }

  Future<void> _openPayment(String bookingId, {double? autoPayTotal661, String? payMethod667}) async {
    try {
      // v18.9.8 — ouverture quasi-instantanée depuis une notif. Avant :
      // on attendait `getMyBookings()` (1-2s réseau) AVANT d'ouvrir l'écran,
      // donc écran noir pendant 2s après le tap sur la notif.
      //
      // Maintenant :
      //   1) Cache-first — on regarde si la booking est déjà en mémoire
      //      dans BookingsController ou l'ApiCache de OwnerRepository.
      //      Si oui → navigation immédiate (0ms réseau).
      //   2) Sinon → overlay loader Get.dialog pendant la fetch
      //      (spinner sur l'écran courant au lieu d'écran noir), puis
      //      push de l'écran Payment dès que la booking est dispo.
      BookingModel? booking;
      var loaderOpen650 = false;

      // (1) Cache-first : BookingsController garde déjà la liste en RAM.
      if (Get.isRegistered<BookingsController>()) {
        final ctrl = Get.find<BookingsController>();
        booking = ctrl.bookings.firstWhereOrNull((b) => b.id == bookingId);
      }

      // (2) Fallback réseau avec loader visible — empêche un écran vide.
      if (booking == null) {
        // Loader non-dismissible, barrier transparente pour rester sur
        // la vue actuelle.
        if (Get.context != null) {
          // 650c (ZOE, vu 2 fois à l'écran le 30/11) — ce chargeur était ouvert
          // par `showDialog` (Flutter) puis « fermé » par
          // `if (Get.isDialogOpen == true) Get.back()` : GetX ne suit que SES
          // dialogues, le test valait toujours faux et le chargeur restait
          // SOUS la page de paiement. En revenant du paiement sans payer
          // (retour, carte refusée), l'accueil était figé derrière un rond qui
          // tourne, impossible à fermer sur iPhone. `Get.dialog` est suivi.
          loaderOpen650 = true;
          // ignore: discarded_futures
          Get.dialog<void>(
            const Center(
              child: SizedBox(
                width: 48,
                height: 48,
                child: CircularProgressIndicator(strokeWidth: 3),
              ),
            ),
            barrierDismissible: false,
            barrierColor: AppColors.modalBarrier(),
          ).whenComplete(() => loaderOpen650 = false);
        }

        try {
          if (Get.isRegistered<OwnerRepository>()) {
            final repo = Get.find<OwnerRepository>();
            final all = await repo.getMyBookings();
            booking = all.firstWhereOrNull((b) => b.id == bookingId);
          }
          if (booking == null && Get.isRegistered<BookingsController>()) {
            final ctrl = Get.find<BookingsController>();
            await ctrl.loadBookings();
            booking = ctrl.bookings.firstWhereOrNull((b) => b.id == bookingId);
          }
        } finally {
          // Ferme le loader qu'on ait trouvé la booking ou pas.
          if (loaderOpen650 && Get.isDialogOpen == true) Get.back();
        }
      }

      if (booking == null) {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'common_error_message'.tr,
        );
        return;
      }
      final alreadyPaid =
          (booking.paymentStatus ?? '').toLowerCase() == 'paid';
      // v602 (ZOE) — réservation annulée / refusée / remboursée / terminée :
      // rien à payer → la fiche (avant : la page de paiement d'une réservation
      // annulée).
      final closed = const <String>{
        'cancelled', 'canceled', 'rejected', 'refunded', 'completed', 'expired',
      }.contains(booking.status.toLowerCase());
      if (alreadyPaid || closed) {
        // v561 — déjà payée : on montre la réservation au lieu de ne rien
        // faire (le mail « paiement » arrive parfois après le paiement).
        final b = booking;
        Get.to(() => OwnerBookingDetailScreen(booking: b));
        return;
      }
      final pricing = booking.pricing;
      final base = (pricing?.totalPrice ??
              pricing?.resolvedBaseAmount ??
              booking.totalAmount ??
              booking.basePrice) ??
          0.0;
      final serviceLower = (booking.serviceType ?? '').toLowerCase();
      final providerType = serviceLower.contains('walking') ||
              serviceLower.contains('dog_walking')
          ? 'walker'
          : 'sitter';
      Get.to(
        () => AirwallexPaymentScreen(
          booking: booking!,
          totalAmount: base,
          currency: pricing?.currency ?? booking.sitter.currency,
          providerType: providerType,
          autoPayTotal661: autoPayTotal661,
          payMethod667: payMethod667,
        ),
        // v18.9.8 — transition instantanée pour rester cohérent avec le
        // reste des flows critiques (payment, chat).
        transition: Transition.rightToLeft,
        duration: const Duration(milliseconds: 180),
      );
    } on ApiException catch (e) {
      if (Get.isDialogOpen == true) Get.back();
      AppLogger.logError('DeepLink _openPayment ApiException', error: e);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'common_error_message'.tr,
      );
    } catch (e) {
      if (Get.isDialogOpen == true) Get.back();
      AppLogger.logError('DeepLink _openPayment failed', error: e);
    }
  }
}
