import 'dart:async';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

/// 627 (PAM) — 409 `RATE_PENDING` du serveur (eee4b792, ZOE 28/10) : le
/// candidat n'a pas encore de tarif pour ce service (ex. aucun tarif par
/// visite). Renvoie la phrase claire à montrer — celle du serveur, déjà dans
/// la langue du propriétaire — ou, à défaut, l'explication locale « Tarif à
/// venir ». `null` si l'erreur n'est pas un RATE_PENDING. Jamais le code brut.
String? ratePendingMessage627(ApiException error) {
  final d = error.details;
  final bool isRatePending = (d is Map && d['code']?.toString() == 'RATE_PENDING') ||
      error.message.contains('RATE_PENDING');
  if (!isRatePending) return null;
  final String server = (d is Map ? (d['error'] ?? d['message'] ?? '') : '').toString().trim();
  if (server.isNotEmpty && !server.contains('RATE_PENDING') && !server.startsWith('Request failed')) {
    return server;
  }
  return 'dates620_stale_explain'.tr;
}

/// 638 (contrôle ZOE) — 409 `ALREADY_PAID` (lot 1011 : la demande a déjà un
/// gardien payé, on ne choisit plus personne d'autre). Le serveur n'envoie
/// qu'une phrase en anglais : on affiche la nôtre, traduite. `null` sinon.
String? alreadyPaidMessage1011(ApiException error) {
  final d = error.details;
  final bool isAlreadyPaid = (d is Map && d['code']?.toString() == 'ALREADY_PAID') ||
      error.message.contains('ALREADY_PAID') ||
      (error.statusCode == 409 && error.message.trim() == 'This request is already paid.');
  return isAlreadyPaid ? 'c1011_already_paid'.tr : null;
}

/// 644 — code métier d'un refus du serveur (`OFFER_TOO_LOW`, `PAY_LATER_TOO_LATE`…),
/// '' si absent. Lu dans le corps de la réponse, jamais deviné.
/// 655 — codes de « Proposer mon prix » après lesquels le lien disparaît.
bool offerClosesLink655(String code) => const <String>{
      'OFFER_LIMIT', 'OFFER_DISABLED', 'OFFER_REQUEST_CLOSED', 'BLOCKED', 'OFFER_NOT_PENDING',
      'OFFER_ALREADY_PAID', // 663 — déjà payé : le prix ne change plus
    }.contains(code);

/// 655 — codes après lesquels la liste des candidats est rechargée.
bool offerReloads655(String code, String reason) =>
    (code == 'OFFER_LIMIT' && reason == 'negotiated') ||
    (code == 'OFFER_NO_PRICE' && reason == 'price_outdated') ||
    const <String>{'OFFER_NOT_PENDING', 'NOT_FOUND', 'FORBIDDEN', 'INVALID_ID'}.contains(code);

/// 663 — refus de « Proposer un autre prix » après lesquels l'état est RELU
/// avant de laisser recommencer (essai de Daniel du 12/12 : retour réseau
/// incertain, double appui, modification en parallèle) :
///   · tout ce que relisait déjà la 655 ;
///   · déjà payé, paiement en cours de vérification, demande fermée ou
///     créneau terminé (`OFFER_REQUEST_CLOSED`) ;
///   · une proposition attend déjà une réponse (`OFFER_LIMIT` / pending) ;
///   · tout autre refus 409 (l'état a bougé ailleurs) ;
///   · réponse incertaine : pas de code métier et pas de refus net du
///     serveur (réseau, délai dépassé, 5xx) — la proposition est peut-être
///     partie. Un refus de saisie (400 : trop bas, trop haut, même montant)
///     et la limite de 2 propositions ne relisent rien.
/// [v663] faux (serveur plus ancien, vue sans `v663`) : règle de la 655,
/// inchangée. Pure.
bool offerReloads663(String code, String reason, int? statusCode, {bool v663 = true}) {
  if (offerReloads655(code, reason)) return true;
  if (!v663) return false;
  // « Limite atteinte » (2 propositions) : rien à relire, le lien est retiré
  // sur place ; « une proposition attend déjà » : on relit pour l'afficher.
  if (code == 'OFFER_LIMIT') return reason == 'pending';
  if (const <String>{
    'OFFER_ALREADY_PAID',
    'OFFER_PAYMENT_IN_PROGRESS',
    'OFFER_REQUEST_CLOSED',
  }.contains(code)) {
    return true;
  }
  if (statusCode == 409) return true; // l'état a bougé ailleurs
  return code.isEmpty && (statusCode == null || statusCode >= 500);
}

/// 663 — raison à garder sur la vue quand le lien « Proposer » se ferme
/// (`paid`, `slot_over`, `closed`, `hidden`, `reserved`…), '' si aucune. Pure.
String offerBlockedBy663(String code, String reason) {
  if (code == 'OFFER_ALREADY_PAID') return 'paid';
  if (code == 'OFFER_REQUEST_CLOSED') {
    // « past » = ancien nom du serveur pour un créneau terminé.
    if (reason == 'past') return 'slot_over';
    return reason.isNotEmpty ? reason : 'closed';
  }
  if (code == 'OFFER_NOT_PENDING') return 'rejected';
  if (code == 'OFFER_DISABLED') return 'off';
  return '';
}

String apiErrorCode644(ApiException error) {
  final d = error.details;
  if (d is Map && d['code'] != null) return d['code'].toString().trim();
  final m = RegExp(r'\b(OFFER_[A-Z_]+|PAY_LATER_[A-Z_]+)\b').firstMatch(error.message);
  return m?.group(1) ?? '';
}

/// 654 — code métier de n'importe quel refus du serveur (champ `code` du
/// corps), '' si absent. Pur.
String apiErrorCode654(ApiException error) {
  final d = error.details;
  if (d is Map && d['code'] != null) return d['code'].toString().trim();
  return apiErrorCode644(error);
}

/// 676 (point 22) — 409 `REQUEST_OFFLINE` : la demande n'est plus en ligne
/// (masquée par la modération, retirée, supprimée). Renvoie la phrase claire à
/// montrer — celle du serveur, sinon la nôtre —, `null` pour tout autre refus.
String? requestOfflineMessage676(ApiException e) {
  if (apiErrorCode654(e) != 'REQUEST_OFFLINE') return null;
  final String? key = choiceErrorKey654(e);
  if (key != null) return key.tr;
  final d = e.details;
  return (d is Map ? (d['error'] ?? d['message'] ?? '') : '').toString().trim();
}

/// 654 — ce qu'on montre quand le CHOIX d'un candidat est refusé et que le
/// refus n'est pas déjà traité (dates, tarif à venir, déjà payé). Renvoie la
/// CLÉ de traduction à afficher, ou `null` quand la phrase du serveur fait
/// foi (elle est alors déjà écrite dans la langue du propriétaire :
/// `CURRENCY_MISMATCH`, `PRICE_TO_CONFIRM`). Jamais un message brut en
/// anglais : tout le reste retombe sur « Ça n'a pas marché. Réessaie dans un
/// instant. ». Pure, testée.
String? choiceErrorKey654(ApiException error) {
  final String code = apiErrorCode654(error);
  switch (code) {
    case 'PAY_LATER_DISABLED':
      return 'pay654_later_disabled';
    case 'PAY_LATER_TOO_LATE':
      return 'pay654_later_late';
    case 'PAY_LATER_ALREADY_USED':
      return 'pay654_later_used';
    case 'CURRENCY_MISMATCH':
    case 'PRICE_TO_CONFIRM':
    // 676 (point 22) — demande masquée, retirée ou supprimée : la phrase du
    // serveur, déjà dans la langue du compte, fait foi.
    case 'REQUEST_OFFLINE':
      final d = error.details;
      final String server = (d is Map ? (d['error'] ?? d['message'] ?? '') : '').toString().trim();
      if (server.isNotEmpty && !server.startsWith('Request failed')) return null;
      return code == 'REQUEST_OFFLINE' ? 'hide676_offline' : 'pay654_choice_error';
    // 667 — double appui, paiement déjà en cours ou déjà accepté.
    case 'ACTION_BUSY':
      return 'pay667_busy';
    case 'PAYMENT_PROCESSING':
    case 'PAYMENT_IN_PROGRESS':
      return 'pay667_in_progress';
    case 'PAYMENT_STATUS_UNKNOWN':
      return 'pay667_unknown';
    case 'PAYMENT_ALREADY_SUCCEEDED':
      return 'pay667_already';
  }
  // 409 sans code : « Application already accepted / rejected ».
  if (error.statusCode == 409 && error.message.toLowerCase().contains('already')) {
    return 'pay654_choice_gone';
  }
  return 'pay654_choice_error';
}

/// 644 — résultat d'un appel « proposer mon prix » / « réserver, payer plus
/// tard » : `ok`, sinon le code du serveur ('' = panne sans code) et, pour un
/// refus déjà connu de l'app (tarif à venir, déjà payé, dates), sa phrase.
class Result644 {
  const Result644.ok()
      : ok = true,
        code = '',
        message = null,
        reason = '';
  const Result644.fail(this.code, {this.message, this.reason = ''}) : ok = false;
  final bool ok;
  final String code;
  final String? message;

  /// 655 — précision du serveur (`reason` : pending | max | negotiated |
  /// price_outdated | no_dates…), '' si absente.
  final String reason;
}

class ApplicationsController extends GetxController {
  ApplicationsController({OwnerRepository? ownerRepository})
    : _ownerRepository = ownerRepository ?? Get.find<OwnerRepository>();

  final OwnerRepository _ownerRepository;

  final RxList<ApplicationModel> applications = <ApplicationModel>[].obs;
  final RxBool isLoading = false.obs;

  @override
  void onInit() {
    super.onInit();
    loadApplications();
    // v23.1 — listen for real-time application:new events so the owner's
    // multi-candidates banner appears immediately when a new sitter/walker
    // applies (instead of waiting for the next periodic refresh). Bug B12.
    _attachSocketListeners();
    // 612 (ZOE) — la prise n'existe pas toujours à ce moment (connexion après
    // le démarrage, reconnexion) : l'écoute posée sur une prise absente était
    // perdue pour toujours. On la repose à CHAQUE connexion de la prise.
    try {
      if (Get.isRegistered<SocketService>()) {
        Get.find<SocketService>().addOnConnectedHook(_attachSocketListeners);
      }
    } catch (_) {/* best-effort */}
  }

  void _attachSocketListeners() {
    try {
      if (!Get.isRegistered<SocketService>()) return;
      final s = Get.find<SocketService>();
      s.socket?.off('application:new');
      s.socket?.on('application:new', (_) {
        loadApplications();
      });
      s.socket?.off('application:updated');
      s.socket?.on('application:updated', (_) {
        loadApplications();
      });
    } catch (e) {
      AppLogger.logError('ApplicationsController socket bind failed', error: e);
    }
  }

  // 657 (raccord 2) — lecture en vol : une relecture de confort (montage du
  // bandeau, minuterie, retour) lancée pendant qu'une lecture attend sa
  // réponse, sans rien de changé depuis son départ, la rejoint au lieu de
  // repartir (création du contrôleur + montage du bandeau = 2 appels).
  Future<void>? _inFlight657;
  int _inFlightEpoch657 = -1;

  /// [comfort] : relecture « de confort » (PERF657=on : rejoint une lecture
  /// identique en vol). Un événement temps réel ou une action relit toujours.
  Future<void> loadApplications({bool comfort = false}) {
    final flying = _inFlight657;
    if (comfort &&
        Perf657.on &&
        flying != null &&
        _inFlightEpoch657 == Perf657.epoch) {
      return flying;
    }
    final f = _loadApplications();
    _inFlight657 = f;
    _inFlightEpoch657 = Perf657.epoch;
    f.whenComplete(() {
      if (identical(_inFlight657, f)) _inFlight657 = null;
    });
    return f;
  }

  Future<void> _loadApplications() async {
    isLoading.value = true;

    // 663 (FINITIONS, vu par BOB) — une lecture qui ÉCHOUE (coupure réseau, 500, délai) garde la DERNIÈRE liste
    // connue : avant, la liste était vidée, la carte « Un candidat t'attend » de l'accueil disparaissait puis revenait
    // à la lecture suivante. Seule une session refusée (401 / 403 : compte déconnecté ou changé) vide la liste, pour
    // ne jamais montrer les candidats d'un autre compte.
    try {
      final applicationsList = await _ownerRepository.getMyApplications();
      applications.assignAll(applicationsList);
    } on ApiException catch (error) {
      AppLogger.logError('Failed to load applications', error: error.message);
      if (clearsOnFailure663(error)) applications.clear();
    } catch (error) {
      AppLogger.logError('Failed to load applications', error: error);
    } finally {
      isLoading.value = false;
    }
  }

  /// 663 (FINITIONS) — règle pure (testée) : un échec de lecture ne vide la liste que si la session est refusée.
  static bool clearsOnFailure663(Object error) =>
      error is ApiException && (error.statusCode == 401 || error.statusCode == 403);

  /// 644 — met à jour UNE candidature en place (état renvoyé par le serveur).
  void patch644(String applicationId, ApplicationModel Function(ApplicationModel a) change) {
    final i = applications.indexWhere((a) => a.id == applicationId);
    if (i >= 0) applications[i] = change(applications[i]);
  }

  /// 663 — relecture DISCRÈTE des candidatures après un refus ou une réponse
  /// incertaine : la liste n'est remplacée que si la lecture réussit (jamais
  /// vidée, pas d'état « chargement » : le propriétaire reste devant ses
  /// candidats même sans réseau).
  Future<void> reloadQuiet663() async {
    try {
      final list = await _ownerRepository.getMyApplications();
      applications.assignAll(list);
    } catch (error) {
      AppLogger.logError('reloadQuiet663', error: error);
    }
  }

  /// 663 — envois de proposition en vol, par candidature : un double appui
  /// (ou deux écrans) ne produit qu'UN envoi, le 2e appel rejoint le 1er.
  final Map<String, Future<Result644>> _offerFlights663 =
      <String, Future<Result644>>{};

  /// 644 — « Proposer mon prix » : le serveur vérifie les bornes, prévient le
  /// gardien et renvoie l'état à afficher. Le prix de la carte ne change
  /// qu'après l'accord du gardien (nouveau `pricing` au rechargement).
  ///
  /// 663 — un seul envoi à la fois par candidature ; `already: true` (la même
  /// proposition attend déjà) = succès sans doublon ; après un refus 409 ou
  /// une réponse incertaine, l'état est relu ([offerReloads663]).
  Future<Result644> proposePrice644({
    required String applicationId,
    required double amount,
    required String currency,
  }) {
    final flying = _offerFlights663[applicationId];
    if (flying != null) return flying;
    final Future<Result644> f = _proposePrice663(
      applicationId: applicationId,
      amount: amount,
      currency: currency,
    );
    _offerFlights663[applicationId] = f;
    f.whenComplete(() {
      if (identical(_offerFlights663[applicationId], f)) {
        _offerFlights663.remove(applicationId);
      }
    });
    return f;
  }

  Future<Result644> _proposePrice663({
    required String applicationId,
    required double amount,
    required String currency,
  }) async {
    try {
      final res = await _ownerRepository.proposeApplicationPrice(
        applicationId: applicationId,
        amount: amount,
      );
      final view = PriceOffer2211View.tryParse(res['priceOffer2211View']) ??
          PriceOffer2211View(status: 'pending', amount: amount, currency: currency);
      patch644(applicationId, (a) => a.copyWith644(priceOffer: view));
      return const Result644.ok();
    } on ApiException catch (error) {
      final code = apiErrorCode644(error);
      final d = error.details;
      final String reason = (d is Map && d['reason'] != null) ? d['reason'].toString().trim() : '';
      // 663 — le serveur parle-t-il le contrat 663 pour cette candidature ?
      final bool v663 = applications
              .firstWhereOrNull((a) => a.id == applicationId)
              ?.priceOffer
              ?.v663 ==
          true;
      // 655 — refus définitifs : le lien disparaît (table E de l'audit ZOE).
      if (offerClosesLink655(code)) {
        final String because = offerBlockedBy663(code, reason);
        patch644(
            applicationId,
            (a) => a.copyWith644(
                priceOffer: (a.priceOffer ?? const PriceOffer2211View())
                    .closed(because: because)));
      }
      // Prix accepté ailleurs, prix changé, candidature partie, paiement en
      // cours, réponse incertaine : l'état est relu avant de recommencer.
      if (offerReloads663(code, reason, error.statusCode, v663: v663)) {
        unawaited(reloadQuiet663());
      }
      return Result644.fail(code, reason: reason);
    } catch (error) {
      AppLogger.logError('proposePrice644', error: error);
      // 663 — réponse incertaine (réseau coupé pendant l'envoi) : la
      // proposition est peut-être partie, on relit l'état.
      unawaited(reloadQuiet663());
      return const Result644.fail('');
    }
  }

  /// 644 — « Réserver (prénom), payer plus tard » : acceptation SANS intention
  /// de paiement (`payLater: true`). La liste est rechargée : la candidature
  /// revient « acceptée » avec son échéance (`payLater2211View`).
  Future<Result644> reserveLater644(String applicationId) async {
    try {
      await _ownerRepository.respondToApplication(
        applicationId: applicationId,
        action: 'accept',
        payLater: true,
      );
      await loadApplications();
      return const Result644.ok();
    } on ApiException catch (error) {
      final code = apiErrorCode644(error);
      if (code.startsWith('PAY_LATER_')) {
        // Refusé (éteint, service trop proche, déjà libérée une fois) : il ne
        // reste que « Choisir et payer ».
        patch644(applicationId,
            (a) => a.copyWith644(payLater: (a.payLater ?? const PayLater2211View()).closed()));
        return Result644.fail(code);
      }
      final String? known = ratePendingMessage627(error) ??
          alreadyPaidMessage1011(error) ??
          (code == 'DATES_REQUIRED' ? 'dates620_dates_required_error'.tr : null) ??
          requestOfflineMessage676(error);
      return Result644.fail(code, message: known);
    } catch (error) {
      AppLogger.logError('reserveLater644', error: error);
      return const Result644.fail('');
    }
  }

  Future<bool> respondToApplication({
    required String applicationId,
    required String action, // 'accept' or 'reject'
  }) async {
    final result = await respondToApplicationFull(
      applicationId: applicationId,
      action: action,
    );
    return result != null;
  }

  /// Richer variant used by the one-tap accept-and-pay flow.
  /// Returns the raw backend response on success (so the caller can inspect the
  /// `booking` + `payment` fields to open Stripe PaymentSheet directly) or
  /// null on failure.
  ///
  /// 661 — [onError661] : le message du refus est rendu à l'appelant (affiché
  /// SUR le récapitulatif « Payer ») au lieu d'un bandeau ; [quiet661] : pas de
  /// bandeau « candidat choisi » (la page de paiement s'ouvre aussitôt).
  Future<Map<String, dynamic>?> respondToApplicationFull({
    required String applicationId,
    required String action, // 'accept' or 'reject'
    void Function(String title, String message)? onError661,
    bool quiet661 = false,
  }) async {
    void warn(String title, String message) {
      if (onError661 != null) {
        onError661(title, message);
      } else {
        CustomSnackbar.showWarning(title: title, message: message);
      }
    }

    try {
      final response = await _ownerRepository.respondToApplication(
        applicationId: applicationId,
        action: action,
      );

      if (!quiet661) {
        CustomSnackbar.showSuccess(
          title: 'common_success'.tr,
          message: action == 'accept'
              ? 'application_accept_success'.tr
              : 'application_reject_success'.tr,
        );
      }

      if (action == 'accept') track654(kEvCandChosen654); // 654 — mesure

      // Refresh the applications list
      await loadApplications();
      return response;
    } on ApiException catch (error) {
      if (action == 'accept') {
        // 654 — mesure : sur quel refus un propriétaire s'arrête.
        track654(candErrorEvent654(apiErrorCode654(error), statusCode: error.statusCode));
      }
      // 620 — 409 DATES_REQUIRED (demande « dates à prévoir ») : message
      // clair, jamais le code brut.
      if (error.statusCode == 409 &&
          (error.message.contains('DATES_REQUIRED') ||
              error.details.toString().contains('DATES_REQUIRED'))) {
        warn('dates620_set_dates_banner'.tr, 'dates620_dates_required_error'.tr);
        return null;
      }
      // 627 — 409 RATE_PENDING (candidature « Tarif à venir ») : la phrase du
      // serveur, en avertissement, puis la liste rechargée (le candidat
      // s'affiche « Tarif à venir », Choisir verrouillé).
      final String? ratePending = ratePendingMessage627(error);
      if (ratePending != null) {
        warn('dates620_stale_label'.tr, ratePending);
        try {
          await loadApplications();
        } catch (_) {}
        return null;
      }
      // 638 — 409 ALREADY_PAID : phrase traduite (le serveur ne parle
      // qu'anglais ici), puis la liste rechargée.
      final String? alreadyPaid = alreadyPaidMessage1011(error);
      if (alreadyPaid != null) {
        warn('c1011_already_paid_title'.tr, alreadyPaid);
        try {
          await loadApplications();
        } catch (_) {}
        return null;
      }
      // 654 — plus jamais `error.message` brut (souvent en anglais) : un
      // message traduit qui dit quoi faire, et la liste remise à jour pour
      // que le bouton « Choisir » reflète l'état réel.
      final String? key = choiceErrorKey654(error);
      final d = error.details;
      final String server = (d is Map ? (d['error'] ?? d['message'] ?? '') : '').toString().trim();
      warn('common_error'.tr, key != null ? key.tr : server);
      try {
        await loadApplications();
      } catch (_) {}
      return null;
    } catch (error) {
      if (action == 'accept') track654(candErrorEvent654(''));
      if (onError661 != null) {
        onError661('common_error'.tr, 'application_action_failed'.tr);
      } else {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'application_action_failed'.tr,
        );
      }
      return null;
    }
  }
}
