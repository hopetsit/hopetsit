// 649 (PAM, ordre de Daniel du 29/11/2026) — « PUBLIER D'ABORD ».
//
// Mesure : 93 propriétaires ont l'app, 3 ont publié une demande ; Google été
// 2026 : 263 installations → 2 inscrits. La personne qui arrive du store
// n'a aucun contexte : on lui demandait un compte (e-mail, code, nom, mot de
// passe, ville, animal) AVANT de la laisser dire ce qu'elle veut.
//
// Désormais : « De quoi as-tu besoin ? » → 4 réponses (service, animal,
// dates, code postal) SANS compte → e-mail + code → la demande part.
// Aucun changement de serveur : ce sont les routes du site,
//   · POST /auth/email-first/send { allowExisting: true } puis /check
//     → `emailProof` (60 min) ;
//   · POST /ad-leads/site { emailProof, … } → compte propriétaire créé (ou
//     repris) DÉJÀ vérifié, demande publiée, gardiens prévenus, session.
//
// Ce fichier porte l'état et les appels ; les écrans sont dans
// `views/guest/need649_screen.dart`.
import 'dart:async';
import 'dart:ui' show Locale;

import 'package:flutter/widgets.dart' show TextEditingController;
import 'package:get/get.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/services/meta_events_636.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/postal_code2310.dart';
import 'package:hopetsit/utils/publish_draft600.dart';

/// Coupe-circuit de compilation (`--dart-define=NEED_FIRST_649=false` rend
/// l'atterrissage d'avant).
class Flags649 {
  static const bool needFirst =
      bool.fromEnvironment('NEED_FIRST_649', defaultValue: true);
}

/// Les 4 services du formulaire (clés du serveur, `AdLead.SERVICES`).
const List<String> kServices649 = <String>[
  'garde',
  'journee',
  'promenade',
  'visites',
];

/// Les 3 animaux du formulaire (clés du serveur, `AdLead.ANIMALS`).
const List<String> kAnimals649 = <String>['chien', 'chat', 'autre'];

/// Service du formulaire → type de demande de l'app (brouillon, mesure).
String appServiceType649(String service) {
  switch (service) {
    case 'journee':
      return 'day_care';
    case 'promenade':
      return 'dog_walking';
    case 'visites':
      return 'home_visit';
    default:
      return 'pet_sitting';
  }
}

/// Animal du formulaire → espèce de l'app (`kAnimalSpecies600`).
String appSpecies649(String animal) =>
    animal == 'chien' ? 'dog' : (animal == 'chat' ? 'cat' : 'other');

/// AAAA-MM-JJ (format attendu par POST /ad-leads/site).
String day649(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

/// Pays ISO-2 envoyé avec le code postal : celui du téléphone ; à défaut la
/// France pour une app en français, les États-Unis sinon. Pure.
String country649(Locale? device, String lang) {
  final c = (device?.countryCode ?? '').trim().toUpperCase();
  if (RegExp(r'^[A-Z]{2}$').hasMatch(c)) return c;
  return lang == 'fr' ? 'FR' : 'US';
}

/// Langue des TEXTES PROPRES à `POST /ad-leads/site` : cette route ne connaît
/// que `fr` et `en`. Pure.
String serverLang649(String lang) => appLocale649(lang) == 'fr' ? 'fr' : 'en';

/// La VRAIE langue de l'app, sur 2 lettres minuscules (« es », « ko »…),
/// envoyée telle quelle au serveur : l'e-mail du code part dans cette langue
/// (`POST /auth/email-first/send`) et le compte créé la garde (`appLocale`
/// de `POST /ad-leads/site`) pour toutes ses notifications. Vide ou
/// illisible → « en ». Pure.
String appLocale649(String lang) {
  final l = lang.trim().toLowerCase();
  final two = l.length >= 2 ? l.substring(0, 2) : '';
  return RegExp(r'^[a-z]{2}$').hasMatch(two) ? two : 'en';
}

/// Code postal plausible AVANT l'envoi : contrôle LARGE, le même pour tous
/// les pays — 3 à 10 caractères utiles, lettres / chiffres / espace / tiret
/// seulement, jamais que des zéros (« 00000 »). La forme propre à un pays
/// n'est plus exigée ici : un téléphone réglé « France » utilisé à Seattle
/// envoie 98101, et c'est le SERVEUR qui décide (il cherche le code dans les
/// autres pays ; introuvable → 400 → « On ne trouve pas ce code postal »).
/// [country] est gardé pour les appelants, il ne change plus le résultat. Pure.
bool postalPlausible649(String raw, [String country = '']) {
  final t = raw.trim();
  if (!RegExp(r'^[0-9A-Za-z \-]+$').hasMatch(t)) return false;
  // Compté sur les caractères utiles AVANT la coupe à 10 du nettoyage.
  final useful = t.replaceAll(RegExp(r'[^0-9A-Za-z]'), '').length;
  if (useful < 3 || useful > 10) return false;
  final c = cleanPostalCode2310(t);
  if (RegExp(r'^0+$').hasMatch(c)) return false;
  return true;
}

/// Premier champ manquant ('animal' | 'dates' | 'postal'), null si complet.
/// Pure.
String? missing649({
  required String? animal,
  required DateTime? start,
  required DateTime? end,
  required String postal,
  String country = '',
}) {
  if (animal == null || !kAnimals649.contains(animal)) return 'animal';
  if (start == null || end == null || end.isBefore(start)) return 'dates';
  if (!postalPlausible649(postal, country)) return 'postal';
  return null;
}

/// Corps de POST /ad-leads/site. Pure.
Map<String, dynamic> body649({
  required String email,
  required String emailProof,
  required String service,
  required String animal,
  required DateTime start,
  required DateTime end,
  required String postal,
  required String country,
  required String lang,
}) =>
    <String, dynamic>{
      'email': email,
      'emailProof': emailProof,
      'service': service,
      'animal': animal,
      'startDate': day649(start),
      'endDate': day649(end),
      'postalCode': cleanPostalCode2310(postal),
      'country': country,
      'lang': serverLang649(lang),
      // La vraie langue de l'app : le compte créé la prend (9 langues).
      'appLocale': appLocale649(lang),
      // Repères de suivi : jamais comptés dans la dépense de la pub du site.
      'campaign': 'app_649',
      'page': 'app',
      'website': '',
    };

/// Les 4 réponses → brouillon du formulaire complet (`publish_draft600`),
/// pour le chemin Google / Apple : rien de saisi n'est perdu. Pure.
Map<String, dynamic> draft649({
  required String service,
  required String animal,
  required DateTime start,
  required DateTime end,
  required String postal,
}) =>
    <String, dynamic>{
      'serviceType': appServiceType649(service),
      'startDate': DateTime(start.year, start.month, start.day).toIso8601String(),
      'endDate': DateTime(end.year, end.month, end.day).toIso8601String(),
      'postalCode': cleanPostalCode2310(postal),
      'animalTypes': <String>[appSpecies649(animal)],
      'animalCount': 1,
    };

/// Résultat d'une publication réussie.
class Published649 {
  const Published649({
    required this.postId,
    required this.notified,
    required this.service,
    required this.accountCreated,
    this.alreadyOnline = false,
  });
  final String postId;
  final int? notified;
  final String service;
  final bool accountCreated;

  /// ZOE — le serveur a rouvert la session sur une demande DÉJÀ en ligne
  /// (`existing` sans `published`) : rien de nouveau n'est parti, l'écran de
  /// fin le dit au lieu d'annoncer « Demande publiée ».
  final bool alreadyOnline;
}

enum QuickPhase649 { form, account, publishing }

class QuickRequest649Controller extends GetxController {
  QuickRequest649Controller({
    AuthRepository? authRepository,
    ApiClient? apiClient,
    String? initialService,
  })  : _authRepository = authRepository ?? Get.find<AuthRepository>(),
        _apiClient = apiClient ?? Get.find<ApiClient>() {
    if (initialService != null && kServices649.contains(initialService)) {
      service.value = initialService;
    }
  }

  final AuthRepository _authRepository;
  final ApiClient _apiClient;

  final RxString service = 'garde'.obs;
  final RxnString animal = RxnString();
  final Rxn<DateTime> start = Rxn<DateTime>();
  final Rxn<DateTime> end = Rxn<DateTime>();
  final TextEditingController postalController = TextEditingController();
  final RxString postalText = ''.obs;

  final Rx<QuickPhase649> phase = QuickPhase649.form.obs;

  /// Champ en défaut mis en avant après un appui sur « Publier » ('' sinon).
  final RxString missing = ''.obs;

  /// Message d'erreur de publication DÉJÀ traduit ('' = aucun).
  final RxString publishError = ''.obs;

  final TextEditingController emailController = TextEditingController();
  late final EmailFirst1711 emailFirst = EmailFirst1711(
    repo: _authRepository,
    emailController: emailController,
    allowExisting: true,
  );

  Worker? _proofWorker;

  /// Appelé une fois la demande publiée et la session posée (l'écran
  /// « Demande publiée » est ouvert par la vue). Remplaçable en test.
  void Function(Published649 done)? onPublished;

  /// Pose la session rendue par le serveur. Remplaçable en test.
  Future<bool> Function(Map<String, dynamic> response)? sessionApplier;

  String get lang => LocalizationService.getCurrentLanguageCode();
  String get country => country649(Get.deviceLocale, lang);

  @override
  void onInit() {
    super.onInit();
    postalController.addListener(() {
      if (postalText.value != postalController.text) {
        postalText.value = postalController.text;
      }
      if (missing.value == 'postal') missing.value = '';
      if (postalUnknown.value) postalUnknown.value = false;
    });
    emailFirst.restore();
    // Une preuve gardée d'un passage précédent ne publie rien toute seule :
    // seule une preuve obtenue PENDANT l'étape « compte » déclenche l'envoi.
    _proofWorker = ever<EmailGatePhase>(emailFirst.phase, (p) {
      if (p == EmailGatePhase.done && phase.value == QuickPhase649.account) {
        unawaited(publish());
      }
    });
    _funnel('need649_form_shown', {'service': service.value});
  }

  @override
  void onClose() {
    _proofWorker?.dispose();
    emailFirst.dispose();
    postalController.dispose();
    emailController.dispose();
    super.onClose();
  }

  void _funnel(String name, [Map<String, Object>? params]) {
    try {
      FirebaseAnalyticsService.instance.logFunnel(name, params: params);
    } catch (_) {/* mesure jamais bloquante */}
  }

  void selectService(String s) {
    if (kServices649.contains(s)) service.value = s;
  }

  void selectAnimal(String a) {
    if (!kAnimals649.contains(a)) return;
    animal.value = a;
    if (missing.value == 'animal') missing.value = '';
  }

  void setDates(DateTime s, DateTime e) {
    start.value = DateTime(s.year, s.month, s.day);
    end.value = DateTime(e.year, e.month, e.day);
    if (missing.value == 'dates') missing.value = '';
  }

  String? get firstMissing => missing649(
        animal: animal.value,
        start: start.value,
        end: end.value,
        postal: postalController.text,
        country: country,
      );

  /// Vrai quand le SERVEUR n'a pas trouvé le code postal envoyé (message
  /// « on ne trouve pas ce code postal » sous le champ).
  final RxBool postalUnknown = false.obs;

  /// Bouton « Publier ma demande » du formulaire : complet → étape compte.
  /// Renvoie le champ manquant (null si on avance).
  String? submitForm() {
    final m = firstMissing;
    missing.value = m ?? '';
    if (m != null) return m;
    publishError.value = '';
    phase.value = QuickPhase649.account;
    _funnel('need649_form_done', {'service': service.value});
    // Adresse déjà confirmée (retour dans l'app moins de 60 min après le
    // code) : « Continuer » publie sans nouveau code.
    return null;
  }

  /// Retour arrière : compte → formulaire. Faux = quitter l'écran.
  bool stepBack() {
    if (phase.value == QuickPhase649.publishing) return true; // on attend
    if (phase.value == QuickPhase649.account) {
      if (emailFirst.phase.value == EmailGatePhase.code) {
        emailFirst.changeEmail();
        return true;
      }
      phase.value = QuickPhase649.form;
      return true;
    }
    return false;
  }

  /// Bouton principal de l'étape compte.
  Future<void> submitAccount() async {
    if (emailFirst.busy.value || phase.value == QuickPhase649.publishing) return;
    publishError.value = '';
    switch (emailFirst.phase.value) {
      case EmailGatePhase.code:
        await emailFirst.submitCode();
        break;
      case EmailGatePhase.done:
        if (emailFirst.hasProofFor(emailController.text)) {
          await publish();
        } else {
          emailFirst.backToEmail();
          await emailFirst.submitEmail();
        }
        break;
      case EmailGatePhase.email:
      case EmailGatePhase.legacy:
        await emailFirst.submitEmail();
        // Preuve encore valable pour cette adresse : `submitEmail` passe
        // droit à `done`, le worker publie.
        break;
    }
  }

  /// La boîte est prouvée : la demande part.
  Future<void> publish() async {
    if (phase.value == QuickPhase649.publishing) return;
    final proof = emailFirst.proof;
    final s = start.value;
    final e = end.value;
    final a = animal.value;
    if (proof == null || s == null || e == null || a == null) {
      if (proof == null) emailFirst.invalidateProof();
      phase.value =
          (s == null || e == null || a == null) ? QuickPhase649.form : QuickPhase649.account;
      return;
    }
    final email = emailFirst.confirmedEmail;
    phase.value = QuickPhase649.publishing;
    publishError.value = '';
    try {
      final res = await _apiClient.post(
        '/ad-leads/site',
        body: body649(
          email: email,
          emailProof: proof,
          service: service.value,
          animal: a,
          start: s,
          end: e,
          postal: postalController.text,
          country: country,
          lang: lang,
        ),
      );
      final map = res is Map ? Map<String, dynamic>.from(res) : <String, dynamic>{};
      final token = (map['token'] ?? '').toString();
      final postId = (map['postId'] ?? '').toString();
      if (token.isEmpty || postId.isEmpty) {
        // Le serveur n'a pas ouvert de session (réponse d'attente) : la
        // demande n'est pas en ligne, on le dit et on laisse réessayer.
        publishError.value = 'need649_err_publish'.tr;
        phase.value = QuickPhase649.account;
        return;
      }
      final n = map['notified'];
      final done = Published649(
        postId: postId,
        notified: n is num ? n.toInt() : null,
        service: service.value,
        accountCreated: map['accountCreated'] == true,
        alreadyOnline: map['existing'] == true && map['published'] != true,
      );
      if (done.alreadyOnline) {
        // Rien de nouveau n'est publié : ni mesure « publiée », ni événement
        // Meta (il fausserait le compte des demandes de la pub).
        _funnel('need649_already_online', {'service': service.value});
      } else {
        _funnel('need649_published', {'service': service.value});
        if (done.accountCreated) {
          unawaited(MetaEvents636.instance.logRegistrationCompleted(method: 'email'));
        }
        unawaited(
          MetaEvents636.instance.logDemandePubliee(
            requestId: postId,
            serviceType: appServiceType649(service.value),
            country: country,
            notified: done.notified,
          ),
        );
      }
      clearPublishDraft600();
      // ZOE — Google / Apple tenté puis abandonné avant l'e-mail : on oublie
      // « rouvrir le formulaire après la connexion », la demande est partie.
      DeepLinkService.forgetPublishAfterLogin649();
      snoozePromoPopup600();
      emailFirst.clear();
      // La question « notifications » sera posée par l'écran « Demande
      // publiée », pas par la question générale de l'entrée.
      PushNotificationService.deferEntryAsk649 = true;
      LocationService.deferPrompt649 = true; // 649 — pas de fenêtre « position » avant les notifications
      final apply = sessionApplier ??
          (Map<String, dynamic> r) => Get.find<AuthController>().applyExchangedSession(r);
      final ok = await apply(map);
      if (!ok) {
        PushNotificationService.deferEntryAsk649 = false;
        LocationService.deferPrompt649 = false;
        AppLogger.logWarning('649 : demande publiée mais session non posée.');
      }
      onPublished?.call(done);
    } on ApiException catch (err) {
      final d = err.details is Map ? err.details as Map : const <dynamic, dynamic>{};
      final code = (d['code'] ?? '').toString();
      phase.value = QuickPhase649.account;
      if (err.statusCode == 400 && code == 'EMAIL_PROOF_INVALID') {
        emailFirst.invalidateProof();
      } else if (err.statusCode == 400 &&
          (code == 'DATES_REQUIRED' || code == 'DATES_INVALID')) {
        phase.value = QuickPhase649.form;
        missing.value = 'dates';
      } else if (err.statusCode == 400 &&
          (code.contains('POSTAL') || code.contains('PLACE'))) {
        // Code postal absent, ou introuvable par le serveur : retour au champ.
        phase.value = QuickPhase649.form;
        postalUnknown.value = code != 'POSTAL_REQUIRED';
        missing.value = 'postal';
      } else if (err.statusCode == 429) {
        publishError.value = 'need649_err_too_many'.tr;
      } else if (err.statusCode == 403) {
        publishError.value = 'ef_err_test_account'.tr;
      } else {
        publishError.value = 'need649_err_publish'.tr;
      }
    } on NetworkUnreachableException {
      phase.value = QuickPhase649.account;
      publishError.value = 'common_error_no_network'.tr;
    } on ApiTimeoutException {
      phase.value = QuickPhase649.account;
      publishError.value = 'common_error_no_network'.tr;
    } catch (err) {
      AppLogger.logError('649 : publication en échec', error: err);
      phase.value = QuickPhase649.account;
      publishError.value = 'need649_err_publish'.tr;
    }
  }

  /// Chemin Google / Apple : la demande est gardée en brouillon et le
  /// formulaire se rouvre dès que la session existe. Rien n'est perdu.
  void keepForSocial() {
    final s = start.value;
    final e = end.value;
    final a = animal.value;
    if (s == null || e == null || a == null) return;
    writePublishDraft600(draft649(
      service: service.value,
      animal: a,
      start: s,
      end: e,
      postal: postalController.text,
    ));
    DeepLinkService.rememberPublishAfterLogin649();
    _funnel('need649_social');
  }
}
