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

import 'package:flutter/foundation.dart' show kReleaseMode;
import 'package:flutter/widgets.dart' show TextEditingController, TextSelection;
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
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
import 'package:hopetsit/views/guest/password_card650.dart';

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

// ── 650 (PAM, ordre de Daniel du 30/11/2026) ─────────────────────────────

/// Prénom nettoyé : espaces resserrés, PREMIÈRE lettre en majuscule (le reste
/// tel que tapé : « marie-claire » → « Marie-claire », « léa » → « Léa »). Pure.
String cleanFirstName650(String raw) {
  final t = raw.trim().replaceAll(RegExp(r'\s+'), ' ');
  if (t.isEmpty) return '';
  final first = String.fromCharCodes(t.runes.take(1));
  return first.toUpperCase() + t.substring(first.length);
}

/// Prénom acceptable : 2 à 40 caractères, commence par une lettre, lettres /
/// espace / tiret / apostrophe / point seulement (aucun chiffre, pas d'e-mail).
/// Pure.
bool firstNameValid650(String raw) {
  final t = cleanFirstName650(raw);
  final n = t.runes.length;
  if (n < 2 || n > 40) return false;
  return RegExp(r"^\p{L}[\p{L}\p{M} '’.\-]*$", unicode: true).hasMatch(t);
}

/// Prénom tiré du nom complet rendu par Google / Apple (« Léa Martin » →
/// « Léa ») ; '' si rien d'utilisable (adresse e-mail, chiffres…). Pure.
String firstNameFromFull650(String full) {
  final parts = full.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
  if (parts.isEmpty) return '';
  final f = cleanFirstName650(parts.first);
  return firstNameValid650(f) ? f : '';
}

/// Les 14 pays où le serveur sait placer un code postal (sa liste, dans
/// l'ordre de sa préférence).
const List<String> kPlaceCountries650 = <String>[
  'US', 'FR', 'CA', 'GB', 'DE', 'ES', 'IT', 'NL', 'BE', 'CH', 'PT', 'PL', 'KR', 'JP',
];

/// Pays dont le code postal porte des LETTRES : clavier texte obligatoire.
const Set<String> kLetterPostalCountries650 = <String>{
  'GB', 'CA', 'NL', 'IE', 'MT', 'AR', 'BN', 'JM', 'BM', 'GI', 'GG', 'JE', 'IM',
};

/// Clavier TEXTE pour le code postal ? Pure.
bool postalNeedsLetters650(String country) =>
    kLetterPostalCountries650.contains(country.trim().toUpperCase());

/// Lieu proposé par le serveur (409 POSTAL_ELSEWHERE) : le code postal est
/// inconnu dans le pays du téléphone mais trouvé ailleurs.
class PlaceSuggestion650 {
  const PlaceSuggestion650({
    required this.city,
    required this.country,
    required this.postalCode,
    this.alternatives = const <PlaceAlt650>[],
  });
  final String city;
  final String country;
  final String postalCode;

  /// 650d — les AUTRES lieux où le serveur trouve ce code postal
  /// (`alternatives` de la réponse 409) : « Non, ailleurs ».
  final List<PlaceAlt650> alternatives;

  /// Lit `{ suggestion: { city, country, postalCode } }` ; null si la ville ou
  /// le pays manque. Pure.
  static PlaceSuggestion650? parse(dynamic details) {
    final d = details is Map ? details['suggestion'] : null;
    if (d is! Map) return null;
    final city = (d['city'] ?? '').toString().trim();
    final country = (d['country'] ?? '').toString().trim().toUpperCase();
    if (city.isEmpty || !RegExp(r'^[A-Z]{2}$').hasMatch(country)) return null;
    return PlaceSuggestion650(
      city: city,
      country: country,
      postalCode: (d['postalCode'] ?? '').toString().trim(),
      alternatives: PlaceAlt650.parseList(
        details is Map ? details['alternatives'] : null,
        except: country,
      ),
    );
  }
}

/// 650d — un autre lieu possible pour le même code postal (ville + pays).
class PlaceAlt650 {
  const PlaceAlt650({required this.city, required this.country});
  final String city;
  final String country;

  /// Lit `alternatives: [{ city, country }, …]` : entrées illisibles, pays
  /// déjà proposé ([except]) et doublons écartés ; 6 au plus. Pure.
  static List<PlaceAlt650> parseList(dynamic raw, {String except = ''}) {
    if (raw is! List) return const <PlaceAlt650>[];
    final seen = <String>{except.trim().toUpperCase()};
    final out = <PlaceAlt650>[];
    for (final e in raw) {
      if (e is! Map) continue;
      final city = (e['city'] ?? '').toString().trim();
      final country = (e['country'] ?? '').toString().trim().toUpperCase();
      if (city.isEmpty || !RegExp(r'^[A-Z]{2}$').hasMatch(country)) continue;
      if (!seen.add(country)) continue;
      out.add(PlaceAlt650(city: city, country: country));
      if (out.length >= 6) break;
    }
    return out;
  }
}

/// Billet affiché sur le premier écran, selon la monnaie du pays du téléphone
/// (plus de billet en euros sur un téléphone américain). Pure.
String moneyEmoji650(String country) {
  switch (country.trim().toUpperCase()) {
    case 'US': case 'CA': case 'AU': case 'NZ': case 'MX': case 'SG': case 'HK':
      return '💵';
    case 'GB': case 'GI': case 'JE': case 'GG': case 'IM':
      return '💷';
    case 'JP': case 'CN':
      return '💴';
    case 'FR': case 'DE': case 'ES': case 'IT': case 'PT': case 'NL': case 'BE':
    case 'AT': case 'IE': case 'LU': case 'FI': case 'GR': case 'MC': case 'EE':
    case 'LV': case 'LT': case 'SK': case 'SI': case 'MT': case 'CY': case 'HR':
      return '💶';
    default:
      return '💰';
  }
}

/// Brouillon local du formulaire court (app tuée au milieu du parcours).
/// Valable 7 jours ; des dates déjà passées ne sont pas reprises. Pure.
Map<String, dynamic>? readDraft650(dynamic raw, DateTime now) {
  if (raw is! Map) return null;
  final ts = raw['ts'];
  if (ts is! int) return null;
  final age = now.difference(DateTime.fromMillisecondsSinceEpoch(ts));
  if (age.isNegative || age > const Duration(days: 7)) return null;
  final service = (raw['service'] ?? '').toString();
  final animal = (raw['animal'] ?? '').toString();
  final postal = (raw['postal'] ?? '').toString();
  DateTime? d(dynamic v) => v is String ? DateTime.tryParse(v) : null;
  var start = d(raw['start']);
  var end = d(raw['end']);
  final today = DateTime(now.year, now.month, now.day);
  if (start == null || end == null || start.isBefore(today) || end.isBefore(start)) {
    start = null;
    end = null;
  }
  final out = <String, dynamic>{
    if (kServices649.contains(service)) 'service': service,
    if (kAnimals649.contains(animal)) 'animal': animal,
    if (start != null) 'start': start,
    if (end != null) 'end': end,
    if (postal.trim().isNotEmpty && postal.length <= 12) 'postal': postal,
  };
  // Un brouillon qui ne porte que le service n'apporte rien à reprendre.
  return out.keys.any((k) => k != 'service') ? out : null;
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

// ── 652 (PAM, ordre de Daniel du 02/12/2026 : « corrige tout et build tout ») ──
//
// Écran « Ta demande » : (1) la ville s'affiche dès que le code postal est
// complet (GET /geo/postal, route publique du serveur), un code inconnu se dit
// tout de suite, plusieurs villes → petite liste ; (2) un appui sur « Publier »
// avec des oublis les marque TOUS d'un coup (plus un par un).

/// Tous les champs oubliés, dans l'ordre de l'écran ('animal', 'dates',
/// 'postal'). [postalUnknown] : le serveur a dit que ce code n'existe pas.
/// Pure.
List<String> missingAll652({
  required String? animal,
  required DateTime? start,
  required DateTime? end,
  required String postal,
  String country = '',
  bool postalUnknown = false,
}) =>
    <String>[
      if (animal == null || !kAnimals649.contains(animal)) 'animal',
      if (start == null || end == null || end.isBefore(start)) 'dates',
      if (!postalPlausible649(postal, country) || postalUnknown) 'postal',
    ];

/// Petit rappel au-dessus du bouton : « Encore 1 chose : les dates »,
/// « Encore 2 choses : ton animal, les dates ». '' si rien ne manque.
/// Pure (aux traductions près).
String leftHint652(List<String> missing) {
  if (missing.isEmpty) return '';
  final what = missing.map((m) => 'need652_what_$m'.tr).join(', ');
  if (missing.length == 1) {
    return 'need652_left_one'.tr.replaceAll('{what}', what);
  }
  return 'need652_left_n'
      .tr
      .replaceAll('{n}', missing.length.toString())
      .replaceAll('{what}', what);
}

/// Nombre de chiffres d'un code postal complet, par pays (codes en chiffres
/// seulement) ; null = pays à lettres ou inconnu. Pure.
int? postalDigits652(String country) {
  switch (country.trim().toUpperCase()) {
    case 'FR': case 'US': case 'DE': case 'IT': case 'ES': case 'KR': case 'PL':
    case 'MX': case 'FI': case 'HR': case 'MC':
      return 5;
    case 'BE': case 'CH': case 'AT': case 'DK': case 'NO': case 'LU': case 'AU':
    case 'NZ': case 'HU': case 'SI': case 'PT':
      return 4;
    case 'JP':
      return 7;
    case 'SE': case 'CZ': case 'SK': case 'GR':
      return 5;
    default:
      return null;
  }
}

/// Le code est-il assez COMPLET pour demander la ville ? Pays à codes en
/// chiffres : le bon nombre de chiffres (ou plus : « 750112 » est vérifié, et
/// dit inconnu) ; un code qui contient des lettres (Seattle tapé sur un
/// téléphone français reste en chiffres) ou un pays à lettres : plausible
/// et 5 caractères utiles au moins. Pure.
bool postalComplete652(String raw, String country) {
  if (!postalPlausible649(raw, country)) return false;
  final code = cleanPostalCode2310(raw);
  final digitsOnly = RegExp(r'^\d+$').hasMatch(code);
  final n = postalDigits652(country);
  if (digitsOnly && n != null) return code.length >= n;
  if (digitsOnly) return code.length >= 4;
  return code.length >= 5;
}

/// Une ville renvoyée par GET /geo/postal.
class Place652 {
  const Place652({required this.city, required this.country, this.lat, this.lng});
  final String city;
  final String country;
  final double? lat;
  final double? lng;

  @override
  bool operator ==(Object other) =>
      other is Place652 && other.city == city && other.country == country;

  @override
  int get hashCode => Object.hash(city, country);
}

/// État de la recherche de la ville du code postal.
enum PostalLookup652 { idle, loading, found, unknown, unavailable }

/// Lit la réponse de GET /geo/postal :
///   `{ ok: true, places: [...] }` → found (villes lisibles, 8 au plus) ;
///   `{ ok: false, reason: 'UNKNOWN' }` → unknown ;
///   tout le reste (panne, ancien serveur, réponse illisible) → unavailable :
///   on ne bloque rien et on ne dit jamais « code inconnu ». Pure.
({PostalLookup652 state, List<Place652> places}) parsePostalLookup652(dynamic res) {
  const none = <Place652>[];
  if (res is! Map) return (state: PostalLookup652.unavailable, places: none);
  if (res['ok'] == false && res['reason'] == 'UNKNOWN') {
    return (state: PostalLookup652.unknown, places: none);
  }
  if (res['ok'] != true || res['places'] is! List) {
    return (state: PostalLookup652.unavailable, places: none);
  }
  final out = <Place652>[];
  for (final e in res['places'] as List) {
    if (e is! Map) continue;
    final city = (e['city'] ?? '').toString().trim();
    final cc = (e['country'] ?? '').toString().trim().toUpperCase();
    if (city.isEmpty || city.length > 80 || !RegExp(r'^[A-Z]{2}$').hasMatch(cc)) continue;
    final p = Place652(
      city: city,
      country: cc,
      lat: (e['lat'] is num) ? (e['lat'] as num).toDouble() : null,
      lng: (e['lng'] is num) ? (e['lng'] as num).toDouble() : null,
    );
    if (!out.contains(p)) out.add(p);
    if (out.length >= 8) break;
  }
  if (out.isEmpty) return (state: PostalLookup652.unavailable, places: none);
  return (state: PostalLookup652.found, places: out);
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
  String firstName = '',
  String placeCity = '',
  bool placePicked = false,
}) =>
    <String, dynamic>{
      'email': email,
      'emailProof': emailProof,
      // 650 — le prénom que verront les gardiens (compte existant : le
      // serveur ne touche pas à son nom).
      if (cleanFirstName650(firstName).isNotEmpty)
        'firstName': cleanFirstName650(firstName),
      // 650 — l'app sait poser la question « C'est bien là ? » quand le code
      // postal est trouvé dans un autre pays (409 POSTAL_ELSEWHERE).
      'canConfirmPlace': true,
      'service': service,
      'animal': animal,
      'startDate': day649(start),
      'endDate': day649(end),
      'postalCode': cleanPostalCode2310(postal),
      'country': country,
      // 652 — ville vue (et peut-être choisie) sous le champ : le serveur la
      // garde si elle fait partie des villes de ce code, sinon il l'ignore.
      if (placeCity.trim().isNotEmpty) 'placeCity': placeCity.trim(),
      if (placeCity.trim().isNotEmpty && placePicked) 'placePicked': true,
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
    this.city = '',
    this.country = '',
    this.phoneCountry = '',
  });

  /// 650 — où la demande est placée ('' si le serveur ne le dit pas).
  final String city;

  /// Pays ISO-2 où la demande est placée, et celui du téléphone.
  final String country;
  final String phoneCountry;
  final String postId;
  final int? notified;
  final String service;
  final bool accountCreated;

  /// ZOE — le serveur a rouvert la session sur une demande DÉJÀ en ligne
  /// (`existing` sans `published`) : rien de nouveau n'est parti, l'écran de
  /// fin le dit au lieu d'annoncer « Demande publiée ».
  final bool alreadyOnline;
}

enum QuickPhase649 { form, account, publishing, confirmPlace }

class QuickRequest649Controller extends GetxController {
  QuickRequest649Controller({
    AuthRepository? authRepository,
    ApiClient? apiClient,
    String? initialService,
  })  : _authRepository = authRepository ?? Get.find<AuthRepository>(),
        _apiClient = apiClient ?? Get.find<ApiClient>() {
    if (initialService != null && kServices649.contains(initialService)) {
      service.value = initialService;
      _serviceGiven = true;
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

  // ── 652 ──────────────────────────────────────────────────────────────
  /// TOUS les champs oubliés au dernier appui sur « Publier » (cadres rouges).
  final RxList<String> missingAll = <String>[].obs;

  /// Vrai après un premier appui sur « Publier » (rappel toujours visible).
  final RxBool triedSubmit = false.obs;

  /// Recherche de la ville du code postal tapé.
  final Rx<PostalLookup652> postalLookup = PostalLookup652.idle.obs;
  final RxList<Place652> postalPlaces = <Place652>[].obs;

  /// Ville retenue (seule ville du code, ou touchée dans la liste).
  final Rxn<Place652> chosenPlace = Rxn<Place652>();
  bool _placePicked = false;

  /// Appel de GET /geo/postal. Remplaçable en test.
  Future<dynamic> Function(String code, String country)? postalFetcher;

  /// Attente après la dernière frappe avant de chercher la ville.
  static Duration lookupDelay652 = const Duration(milliseconds: 450);
  Timer? _lookupTimer;
  int _lookupSeq = 0;
  String _lookupKey = '';
  bool _closed = false;

  // ── 650 ──────────────────────────────────────────────────────────────
  static const String firstNameStorageKey = 'need650_first_name';
  static const String draftStorageKey = 'need650_draft';

  /// Brouillon gardé dans le téléphone (null si aucun ou trop ancien).
  static Map<String, dynamic>? storedDraft650() {
    try {
      return readDraft650(GetStorage().read(draftStorageKey), DateTime.now());
    } catch (_) {
      return null;
    }
  }

  /// Un code a été envoyé il y a moins de 60 min et attend d'être tapé.
  static bool hasPendingCode650() {
    try {
      final raw = GetStorage().read(EmailFirst1711.storageKey);
      if (raw is! Map) return false;
      final sent = raw['sentAt'];
      if (sent is! int) return false;
      final age = DateTime.now().difference(DateTime.fromMillisecondsSinceEpoch(sent));
      return !age.isNegative && age < const Duration(minutes: 60);
    } catch (_) {
      return false;
    }
  }

  static void forgetDraft650() {
    try {
      GetStorage().remove(draftStorageKey);
    } catch (_) {/* non bloquant */}
  }

  bool _restoring = false;
  void _saveDraft() {
    if (_restoring) return;
    try {
      GetStorage().write(draftStorageKey, <String, dynamic>{
        'ts': DateTime.now().millisecondsSinceEpoch,
        'service': service.value,
        if (animal.value != null) 'animal': animal.value,
        if (start.value != null) 'start': day649(start.value!),
        if (end.value != null) 'end': day649(end.value!),
        'postal': postalController.text.trim(),
      });
    } catch (_) {/* non bloquant */}
  }

  /// Service imposé par l'appelant (tuile touchée) : il prime sur le brouillon.
  bool _serviceGiven = false;
  final TextEditingController firstNameController = TextEditingController();

  /// Vrai après un appui sur le bouton avec un prénom absent ou illisible.
  final RxBool firstNameError = false.obs;

  /// Lieu proposé par le serveur, à confirmer (« C'est bien là ? »).
  final Rxn<PlaceSuggestion650> placeSuggestion = Rxn<PlaceSuggestion650>();

  /// Pays confirmé par la personne pour le code postal tapé ('' = celui du
  /// téléphone). Oublié dès que le code postal change.
  String _confirmedCountry = '';
  String _confirmedForPostal = '';

  /// 650d — ville du lieu confirmé (« Oui, c'est là » ou un lieu de « Non,
  /// ailleurs ») : sert à « Placée à … » si le serveur ne rend pas la ville.
  String _confirmedCity = '';

  /// 650d — « Non, ailleurs » touché : la liste des autres lieux est ouverte.
  final RxBool showAlternatives = false.obs;

  /// Google / Apple en cours ('' | 'google' | 'apple').
  final RxString socialBusy = ''.obs;
  String _proofMethod = 'email';
  bool _muteWorker = false;

  /// Feuille Google / Apple → jeton Firebase + nom. Remplaçable en test.
  Future<({String idToken, String name})?> Function(String provider)? socialProver;

  /// Pilote de vérification interne (debug seulement, jamais lu en release).
  static Future<({String idToken, String name})?> Function(String provider)?
      debugSocialProver650;

  /// Ancien chemin (serveur sans la route 650) : connexion normale.
  /// Remplaçable en test.
  Future<void> Function(String provider)? legacySocialLogin;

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
  /// Tests : pays du téléphone imposé (null = réglage réel).
  String? countryForTests;
  String get country => countryForTests ?? country649(Get.deviceLocale, lang);

  @override
  void onInit() {
    super.onInit();
    // 650 — app tuée au milieu du parcours : les réponses reviennent.
    final draft = storedDraft650();
    if (draft != null) {
      _restoring = true;
      if (!_serviceGiven && draft['service'] is String) {
        service.value = draft['service'] as String;
      }
      if (animal.value == null && draft['animal'] is String) {
        animal.value = draft['animal'] as String;
      }
      if (start.value == null && draft['start'] is DateTime && draft['end'] is DateTime) {
        start.value = draft['start'] as DateTime;
        end.value = draft['end'] as DateTime;
      }
      if (postalController.text.isEmpty && draft['postal'] is String) {
        postalController.text = draft['postal'] as String;
        postalText.value = postalController.text;
      }
      _restoring = false;
    }
    postalController.addListener(() {
      if (postalText.value != postalController.text) _saveDraft();
      if (postalText.value != postalController.text) {
        postalText.value = postalController.text;
      }
      if (missing.value == 'postal') missing.value = '';
      // 652 — un code tapé à nouveau n'est plus « inconnu » tant que le
      // serveur n'a pas répondu pour lui.
      if (cleanPostalCode2310(postalController.text) != _unknownFor) {
        if (postalUnknown.value) postalUnknown.value = false;
        _clearMissing('postal');
      }
      _schedulePostalLookup();
      // 650 — un autre code postal annule le lieu confirmé pour l'ancien.
      if (_confirmedForPostal.isNotEmpty &&
          cleanPostalCode2310(postalController.text) != _confirmedForPostal) {
        _confirmedCountry = '';
        _confirmedForPostal = '';
        _confirmedCity = '';
      }
    });
    firstNameController.addListener(() {
      if (firstNameError.value) firstNameError.value = false;
    });
    try {
      final kept = (GetStorage().read(firstNameStorageKey) ?? '').toString();
      if (firstNameController.text.isEmpty && firstNameValid650(kept)) {
        firstNameController.text = cleanFirstName650(kept);
      }
    } catch (_) {/* mémoire illisible : champ vide */}
    emailFirst.restore();
    // 650 — partie lire son code, app fermée par le téléphone : formulaire
    // complet + code en attente → retour direct sur l'écran du code.
    if (emailFirst.phase.value == EmailGatePhase.code && firstMissing == null) {
      phase.value = QuickPhase649.account;
    }
    // Une preuve gardée d'un passage précédent ne publie rien toute seule :
    // seule une preuve obtenue PENDANT l'étape « compte » déclenche l'envoi.
    _proofWorker = ever<EmailGatePhase>(emailFirst.phase, (p) {
      if (_muteWorker) return;
      if (p == EmailGatePhase.done && phase.value == QuickPhase649.account) {
        unawaited(publish());
      }
    });
    _funnel('need649_form_shown', {'service': service.value});
    // 652 — code postal repris du brouillon : sa ville est cherchée aussi.
    if (postalController.text.trim().isNotEmpty) _schedulePostalLookup();
  }

  @override
  void onClose() {
    _closed = true;
    _lookupTimer?.cancel();
    _proofWorker?.dispose();
    emailFirst.dispose();
    postalController.dispose();
    firstNameController.dispose();
    emailController.dispose();
    super.onClose();
  }

  void _funnel(String name, [Map<String, Object>? params]) {
    try {
      FirebaseAnalyticsService.instance.logFunnel(name, params: params);
    } catch (_) {/* mesure jamais bloquante */}
  }

  void selectService(String s) {
    if (!kServices649.contains(s)) return;
    final single = s == 'promenade' || s == 'journee';
    service.value = s;
    // Un service d'UN jour ne garde pas une période de plusieurs jours.
    if (single && start.value != null && end.value != start.value) {
      end.value = start.value;
    }
    _saveDraft();
  }

  void selectAnimal(String a) {
    if (!kAnimals649.contains(a)) return;
    animal.value = a;
    _clearMissing('animal');
    _saveDraft();
  }

  void setDates(DateTime s, DateTime e) {
    start.value = DateTime(s.year, s.month, s.day);
    end.value = DateTime(e.year, e.month, e.day);
    _clearMissing('dates');
    _saveDraft();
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
    // 652 — TOUS les oublis d'un coup (et un code que le serveur dit
    // inconnu en fait partie) ; `missing` garde le premier (défilement).
    var all = missingNow;
    // ZOE 02/12 (contrôle 652) — « inconnu » dit par GET /geo/postal n'est
    // qu'un avertissement : pour un code qui a la forme d'un code du pays du
    // téléphone (75201 sur un téléphone français utilisé à Dallas), le
    // serveur cherche ailleurs et PROPOSE le lieu (409 « C'est bien là ? »,
    // build 650). 1er appui : marqué en rouge ; 2e appui avec le même code :
    // on laisse le serveur trancher. Un refus du SERVEUR, lui, reste bloquant.
    final code652 = cleanPostalCode2310(postalController.text);
    if (_unknownFromLookup && all.contains('postal') &&
        postalPlausible649(postalController.text, country)) {
      if (_insistedFor == code652) {
        all = all.where((f) => f != 'postal').toList();
      } else {
        _insistedFor = code652;
      }
    }
    triedSubmit.value = true;
    missingAll.assignAll(all);
    missing.value = all.isEmpty ? '' : all.first;
    if (all.isNotEmpty) {
      _funnel('need652_form_missing', {'n': all.length, 'first': all.first});
      return all.first;
    }
    publishError.value = '';
    phase.value = QuickPhase649.account;
    _funnel('need649_form_done', {'service': service.value});
    // Adresse déjà confirmée (retour dans l'app moins de 60 min après le
    // code) : « Continuer » publie sans nouveau code.
    return null;
  }

  /// 652 — oublis à l'instant (pour le rappel au-dessus du bouton).
  List<String> get missingNow => missingAll652(
        animal: animal.value,
        start: start.value,
        end: end.value,
        postal: postalController.text,
        country: country,
        postalUnknown: postalUnknown.value &&
            cleanPostalCode2310(postalController.text) == _unknownFor,
      );

  /// Code postal (nettoyé) que le serveur a dit inconnu ('' sinon).
  String _unknownFor = '';

  /// ZOE 02/12 — vrai si « inconnu » vient de GET /geo/postal (pas d'un
  /// refus de publication) ; code pour lequel « Publier » a déjà été appuyé.
  bool _unknownFromLookup = false;
  String _insistedFor = '';

  void _clearMissing(String f) {
    if (missingAll.contains(f)) missingAll.remove(f);
    if (missing.value == f) {
      missing.value = missingAll.isEmpty ? '' : missingAll.first;
    }
  }

  /// 652 — le code est complet : on demande sa ville au serveur (après une
  /// courte pause de frappe). Code incomplet : rien n'est affiché.
  void _schedulePostalLookup() {
    if (_closed) return;
    final code = cleanPostalCode2310(postalController.text);
    final key = '${country.toUpperCase()}:$code';
    if (key == _lookupKey) return;
    _lookupKey = key;
    _lookupTimer?.cancel();
    _lookupSeq++;
    if (postalPlaces.isNotEmpty) postalPlaces.clear();
    chosenPlace.value = null;
    _placePicked = false;
    if (!postalComplete652(postalController.text, country)) {
      postalLookup.value = PostalLookup652.idle;
      return;
    }
    postalLookup.value = PostalLookup652.loading;
    final seq = _lookupSeq;
    final cc = country.toUpperCase();
    _lookupTimer = Timer(lookupDelay652, () => unawaited(_runPostalLookup(code, cc, seq)));
  }

  Future<void> _runPostalLookup(String code, String cc, int seq) async {
    dynamic res;
    try {
      final fetch = postalFetcher ??
          (String c, String k) => _apiClient.get(
                '/geo/postal',
                queryParameters: <String, dynamic>{'code': c, 'country': k},
              );
      res = await fetch(code, cc).timeout(const Duration(seconds: 8));
    } catch (_) {
      res = null; // panne, ancien serveur (404), délai : on ne bloque rien
    }
    if (_closed || seq != _lookupSeq) return;
    final r = parsePostalLookup652(res);
    postalPlaces.assignAll(r.places);
    if (r.state == PostalLookup652.found && r.places.length == 1) {
      chosenPlace.value = r.places.first;
    }
    if (r.state == PostalLookup652.unknown) {
      _unknownFor = code;
      _unknownFromLookup = true;
      postalUnknown.value = true;
      // Après un appui sur « Publier », le champ rejoint les oublis.
      if (triedSubmit.value && !missingAll.contains('postal')) {
        missingAll.add('postal');
        if (missing.value.isEmpty) missing.value = 'postal';
      }
    }
    postalLookup.value = r.state;
    _funnel('need652_postal_lookup', {'state': r.state.name, 'n': r.places.length});
  }

  /// 652 — une ville touchée dans la liste (plusieurs villes pour ce code).
  /// Une ville d'un AUTRE pays vaut « Oui, c'est là » : la demande part dans
  /// ce pays, sans nouvelle question.
  void choosePlace(Place652 p) {
    if (!postalPlaces.contains(p)) return;
    chosenPlace.value = p;
    _placePicked = true;
    final code = cleanPostalCode2310(postalController.text);
    if (p.country != country.toUpperCase()) {
      _confirmedCountry = p.country;
      _confirmedCity = p.city;
      _confirmedForPostal = code;
    } else if (_confirmedForPostal == code) {
      _confirmedCountry = '';
      _confirmedCity = '';
      _confirmedForPostal = '';
    }
    _funnel('need652_place_pick', {'country': p.country, 'n': postalPlaces.length});
  }

  /// 652 — « Pas ça ? » : le champ reprend la main, le code reste sélectionné
  /// pour être retapé d'un geste.
  void notThisPlace() {
    final t = postalController.text;
    postalController.selection = TextSelection(baseOffset: 0, extentOffset: t.length);
    focusPostal.value++;
    _funnel('need652_place_not_this');
  }

  /// Ville envoyée avec la demande : celle retenue, si elle est dans le pays
  /// où la demande part. '' sinon.
  String get placeCityToSend {
    final p = chosenPlace.value;
    if (p == null) return '';
    if (cleanPostalCode2310(postalController.text) != _lookupKey.split(':').last) return '';
    return p.country == sendCountry.toUpperCase() ? p.city : '';
  }

  /// Retour arrière : compte → formulaire. Faux = quitter l'écran.
  bool stepBack() {
    if (phase.value == QuickPhase649.publishing) return true; // on attend
    if (phase.value == QuickPhase649.confirmPlace) {
      fixPostal();
      return true;
    }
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
    if (emailFirst.busy.value ||
        socialBusy.value.isNotEmpty ||
        phase.value == QuickPhase649.publishing) {
      return;
    }
    publishError.value = '';
    // 650 — le prénom d'abord : rien ne part sans lui (ni code, ni demande).
    if (emailFirst.phase.value != EmailGatePhase.code && !_checkFirstName()) {
      return;
    }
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

  /// 650 — prénom présent et lisible ? Sinon le champ passe en erreur. Le
  /// prénom valide est remis au propre dans le champ et gardé (retour dans
  /// l'app après la lecture du code).
  bool _checkFirstName() {
    if (!firstNameValid650(firstNameController.text)) {
      firstNameError.value = true;
      return false;
    }
    final clean = cleanFirstName650(firstNameController.text);
    if (firstNameController.text != clean) firstNameController.text = clean;
    firstNameError.value = false;
    try {
      GetStorage().write(firstNameStorageKey, clean);
    } catch (_) {/* non bloquant */}
    return true;
  }

  /// 650 — « Oui, c'est là » : la même demande repart avec le pays proposé.
  /// La preuve e-mail reste valable : pas de nouveau code.
  Future<void> confirmPlace() async {
    final sug = placeSuggestion.value;
    if (sug == null || phase.value != QuickPhase649.confirmPlace) return;
    _confirmedCountry = sug.country;
    _confirmedCity = sug.city;
    _confirmedForPostal = cleanPostalCode2310(postalController.text);
    showAlternatives.value = false;
    _funnel('need650_place_yes', {'country': sug.country});
    phase.value = QuickPhase649.account;
    await publish();
  }

  /// 650d — « Non, ailleurs » : ouvre la liste des autres lieux trouvés.
  void askElsewhere() {
    final sug = placeSuggestion.value;
    if (sug == null || sug.alternatives.isEmpty) return;
    showAlternatives.value = true;
    _funnel('need650_place_no', {'n': sug.alternatives.length});
  }

  /// 650d — un autre lieu touché : la même demande repart avec CE pays (un
  /// appui, pas de nouveau code). Un lieu qui n'est pas dans la liste du
  /// serveur est ignoré.
  Future<void> confirmAlternative(PlaceAlt650 alt) async {
    final sug = placeSuggestion.value;
    if (sug == null || phase.value != QuickPhase649.confirmPlace) return;
    if (!sug.alternatives.any((a) => a.country == alt.country)) return;
    _confirmedCountry = alt.country;
    _confirmedCity = alt.city;
    _confirmedForPostal = cleanPostalCode2310(postalController.text);
    showAlternatives.value = false;
    _funnel('need650_place_alt', {'country': alt.country});
    phase.value = QuickPhase649.account;
    await publish();
  }

  /// 650 — « Corriger le code postal » : retour au champ, rien n'est perdu.
  void fixPostal() {
    placeSuggestion.value = null;
    showAlternatives.value = false;
    _confirmedCountry = '';
    _confirmedCity = '';
    _confirmedForPostal = '';
    publishError.value = '';
    missing.value = '';
    phase.value = QuickPhase649.form;
    focusPostal.value++;
    _funnel('need650_place_fix');
  }

  /// Incrémenté quand le champ code postal doit reprendre la main.
  final RxInt focusPostal = 0.obs;

  /// Pays envoyé : celui que la personne a confirmé pour CE code postal,
  /// sinon celui du téléphone.
  String get sendCountry => (_confirmedCountry.isNotEmpty &&
          _confirmedForPostal == cleanPostalCode2310(postalController.text))
      ? _confirmedCountry
      : country;

  /// 650 — « Continuer avec Google / Apple » : le fournisseur PROUVE la boîte
  /// (à la place du code), puis la demande part comme par e-mail : compte
  /// propriétaire créé ou repris par le serveur, ville par le code postal.
  Future<void> continueWithSocial(String provider) async {
    if (socialBusy.value.isNotEmpty ||
        emailFirst.busy.value ||
        phase.value == QuickPhase649.publishing) {
      return;
    }
    publishError.value = '';
    socialBusy.value = provider;
    _funnel('need650_social_tap', {'provider': provider});
    try {
      final prove = socialProver ??
          (kReleaseMode ? null : debugSocialProver650) ??
          (String p) => Get.find<AuthController>().socialIdentity650(p);
      final id = await prove(provider);
      if (id == null) return; // feuille fermée par la personne
      final Map<String, dynamic> res;
      try {
        res = await _authRepository.emailFirstSocial(idToken: id.idToken, lang: lang);
      } on ApiException catch (e) {
        if (e.statusCode == 404) {
          // Serveur pas encore à jour : chemin du build 649 (brouillon gardé,
          // connexion normale, le formulaire se rouvre après).
          keepForSocial();
          socialBusy.value = '';
          final legacy = legacySocialLogin ??
              (String p) async {
                final auth = Get.find<AuthController>();
                if (p == 'apple') {
                  await auth.loginWithApple();
                } else {
                  await auth.loginWithGoogle();
                }
              };
          await legacy(provider);
          return;
        }
        rethrow;
      }
      final email = (res['email'] ?? '').toString();
      final proof = (res['emailProof'] ?? '').toString();
      final ttl = res['expiresIn'];
      // Prénom : celui déjà tapé garde la main ; sinon celui du fournisseur.
      if (!firstNameValid650(firstNameController.text)) {
        final fromServer = firstNameFromFull650((res['name'] ?? '').toString());
        final guess = fromServer.isNotEmpty ? fromServer : firstNameFromFull650(id.name);
        if (guess.isNotEmpty) firstNameController.text = guess;
      }
      _muteWorker = true;
      final ok = emailFirst.adoptProof(
        email: email,
        proof: proof,
        ttlSeconds: ttl is num ? ttl.toInt() : 3600,
      );
      // Les écouteurs de `phase` passent avant qu'on rende la main au worker.
      await Future<void>.delayed(Duration.zero);
      _muteWorker = false;
      if (!ok) {
        publishError.value = 'need650_err_social'.tr;
        return;
      }
      _proofMethod = provider;
      socialBusy.value = '';
      if (!_checkFirstName()) {
        // Apple ne redonne pas le nom après la 1re fois : on le demande, la
        // boîte reste confirmée, « Publier ma demande » suffit ensuite.
        _funnel('need650_social_name_missing', {'provider': provider});
        return;
      }
      await publish();
    } on ApiException catch (e) {
      final code = e.details is Map ? ((e.details as Map)['code'] ?? '').toString() : '';
      if (e.statusCode == 429) {
        publishError.value = 'need649_err_too_many'.tr;
      } else if (e.statusCode == 403) {
        publishError.value = 'ef_err_test_account'.tr;
      } else if (code == 'EMAIL_MISSING') {
        publishError.value = 'need650_err_social_email'.tr;
      } else {
        publishError.value = 'need650_err_social'.tr;
      }
    } on NetworkUnreachableException {
      publishError.value = 'common_error_no_network'.tr;
    } on ApiTimeoutException {
      publishError.value = 'common_error_no_network'.tr;
    } catch (err) {
      AppLogger.logError('650 : Google / Apple en échec', error: err);
      publishError.value = 'need650_err_social'.tr;
    } finally {
      _muteWorker = false;
      socialBusy.value = '';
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
    // 650 — jamais de compte « Propriétaire » : sans prénom, on le demande
    // (retour dans l'app sur l'écran du code, Apple sans nom…).
    if (!_checkFirstName()) {
      phase.value = QuickPhase649.account;
      return;
    }
    final email = emailFirst.confirmedEmail;
    final sentCountry = sendCountry;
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
          country: sentCountry,
          lang: lang,
          firstName: firstNameController.text,
          placeCity: placeCityToSend,
          placePicked: _placePicked,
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
        // Ville rendue par le serveur ; à défaut celle que la personne vient
        // de confirmer (« Oui, c'est là ») pour ce même pays.
        city: (map['city'] ?? '').toString().trim().isNotEmpty
            ? (map['city'] ?? '').toString().trim()
            : ((_confirmedCity.isNotEmpty && _confirmedCountry == sentCountry)
                ? _confirmedCity
                : ''),
        country: (map['country'] ?? sentCountry).toString().toUpperCase(),
        phoneCountry: country,
      );
      if (done.alreadyOnline) {
        // Rien de nouveau n'est publié : ni mesure « publiée », ni événement
        // Meta (il fausserait le compte des demandes de la pub).
        _funnel('need649_already_online', {'service': service.value});
      } else {
        _funnel('need649_published', {'service': service.value});
        if (done.accountCreated) {
          unawaited(MetaEvents636.instance.logRegistrationCompleted(method: _proofMethod));
        }
        unawaited(
          MetaEvents636.instance.logDemandePubliee(
            requestId: postId,
            serviceType: appServiceType649(service.value),
            country: (map['country'] ?? sentCountry).toString(),
            notified: done.notified,
          ),
        );
      }
      clearPublishDraft600();
      forgetDraft650();
      // Compte NEUF créé par e-mail + code : il n'a aucun mot de passe connu
      // (Google / Apple : la personne se reconnecte par là).
      if (done.accountCreated && _proofMethod == 'email') {
        PasswordTodo650.remember(email);
      }
      placeSuggestion.value = null;
      try {
        GetStorage().remove(firstNameStorageKey);
      } catch (_) {/* non bloquant */}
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
      final sug = err.statusCode == 409 && code == 'POSTAL_ELSEWHERE'
          ? PlaceSuggestion650.parse(d)
          : null;
      if (sug != null) {
        // 650 — code inconnu dans le pays du téléphone, trouvé ailleurs : rien
        // n'est créé, on pose la question. La preuve e-mail reste valable.
        placeSuggestion.value = sug;
        showAlternatives.value = false;
        phase.value = QuickPhase649.confirmPlace;
        _funnel('need650_place_asked', {'country': sug.country});
      } else if (err.statusCode == 409 && code == 'POSTAL_ELSEWHERE') {
        // Proposition illisible : même issue que « code introuvable ».
        phase.value = QuickPhase649.form;
        _unknownFor = cleanPostalCode2310(postalController.text);
        _unknownFromLookup = false;
        postalUnknown.value = true;
        missing.value = 'postal';
      } else if (err.statusCode == 400 && code == 'EMAIL_PROOF_INVALID') {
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
        if (postalUnknown.value) {
          _unknownFor = cleanPostalCode2310(postalController.text);
          _unknownFromLookup = false;
        }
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
