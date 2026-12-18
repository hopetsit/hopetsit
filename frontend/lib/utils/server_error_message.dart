// v576 — Daniel : « je vois des erreurs de traduction et des textes anglais
// bruts dans les bandeaux » (exemple vécu : « Email must be a non-empty
// string. » affiché tel quel, 21/09/2026).
//
// CAUSE. Les contrôleurs faisaient `CustomSnackbar.showError(message:
// error.message)` avec le message BRUT du serveur. `CustomSnackbar._t()`
// essaie bien de le retraduire, mais quand il ne le reconnaît pas il le
// laisse passer — et le serveur parle anglais, toujours.
//
// RÈGLE POSÉE ICI : un message serveur technique ne s'affiche JAMAIS. On
// choisit une clé i18n à partir (1) du `code` renvoyé par le serveur,
// (2) de mots-clés du message, (3) du statut HTTP, et sinon un message
// générique clair. Fonction PURE et testable — aucun `.tr` ici, seulement le
// choix de la clé.
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:get/get.dart';

/// Codes serveur connus → clé i18n.
const Map<String, String> _kByCode = <String, String>{
  'CITY_REQUIRED': 'fixes576_err_city_required',
  // 607 (NEO) — ville = e-mail, lien ou numéro refusée par le serveur.
  'CITY_INVALID': 'neo607_err_city_invalid',
  'EMAIL_REQUIRED': 'fixes576_err_email_required',
  'EMAIL_TAKEN': 'fixes576_err_email_taken',
  'EMAIL_ALREADY_USED': 'fixes576_err_email_taken',
  'INVALID_EMAIL': 'fixes576_err_email_invalid',
  'NAME_REQUIRED': 'fixes576_err_name_required',
  'OWN_POST': 'fixes576_err_forbidden',
  'ROLE_REQUIRED': 'fixes576_err_invalid',
  'MANUAL_KYC_DEPRECATED': 'fixes576_err_forbidden',
  // 617 (BOB) — refus serveur du 16/10 (ADA) : candidature à plus de 100 km (200 avant le 24/11),
  // devise différente ; doublon de publication (LEO). Avant : « pas la
  // permission » générique à la place du vrai motif.
  // 663 (PAM) — la limite n'est plus « 100 km » en dur (250 km, réglable côté serveur) : texte SANS chiffre ici ;
  // les écrans de candidature écrivent le refus complet, avec la distance et la limite du serveur
  // (utils/apply_distance617.tooFarText663). L'ancienne clé `bob617_err_too_far` (« … à moins de 100 km ») ne sert plus.
  'TOO_FAR': 'pm663_too_far_plain',
  'CURRENCY_MISMATCH': 'bob617_err_currency',
  // 667 (BOB) — serveur de paiement du 17/12 et avis.
  'PAYMENT_PROCESSING': 'pay667_check_body',
  'PAYMENT_IN_PROGRESS': 'pay667_in_progress',
  'PAYMENT_STATUS_UNKNOWN': 'pay667_unknown',
  'PAYMENT_ALREADY_SUCCEEDED': 'pay667_already',
  'ACTION_BUSY': 'pay667_busy',
  'REVIEW_TOO_EARLY': 'rev667_early',
  'DUPLICATE_REQUEST': 'bob617_err_duplicate',
  // 646 (PAM, 25/11/2026) — refus « il manque ton tarif » : avant, la phrase
  // anglaise du serveur s'affichait telle quelle. Chaque clé dit quoi faire et
  // où (Profil › Mes tarifs).
  'RATE_REQUIRED': 'pam646_need_any',
  'VISIT_RATE_REQUIRED': 'pam646_need_visit',
};

/// Fragments de messages serveur → clé i18n. Comparés sur une forme
/// normalisée (minuscules, ponctuation retirée), donc insensibles au point
/// final et à la casse.
const List<List<String>> _kByKeyword = <List<String>>[
  // 646 — tarifs manquants (messages serveur sans `code`).
  ['at least one walk rate', 'pam646_need_walk'],
  ['set your price per home visit', 'pam646_need_visit'],
  ['set your price for this service', 'pam646_need_any'],
  ['at least one rate', 'pam646_need_any'],
  ['email must be a non empty string', 'fixes576_err_email_required'],
  ['email is required', 'fixes576_err_email_required'],
  ['already associated with another account', 'fixes576_err_email_taken'],
  ['email is already', 'fixes576_err_email_taken'],
  ['invalid email', 'fixes576_err_email_invalid'],
  ['name must be a non empty string', 'fixes576_err_name_required'],
  ['name is required', 'fixes576_err_name_required'],
  ['city is required', 'fixes576_err_city_required'],
  ['authentication required', 'fixes576_err_auth'],
  ['invalid or expired token', 'fixes576_err_auth'],
  ['do not have permission', 'fixes576_err_forbidden'],
  ['role required', 'fixes576_err_forbidden'],
  ['not found', 'fixes576_err_not_found'],
  ['too many', 'fixes576_err_too_many'],
];

/// Statut HTTP → clé i18n.
String _keyForStatus(int? status) {
  if (status == null) return 'fixes576_err_generic';
  if (status == 400 || status == 422) return 'fixes576_err_invalid';
  if (status == 401) return 'fixes576_err_auth';
  if (status == 403) return 'fixes576_err_forbidden';
  if (status == 404) return 'fixes576_err_not_found';
  if (status == 409) return 'fixes576_err_conflict';
  if (status == 429) return 'fixes576_err_too_many';
  if (status >= 500) return 'fixes576_err_server';
  return 'fixes576_err_generic';
}

String _normalize(String value) {
  var out = value.trim().toLowerCase();
  out = out.replaceAll(RegExp(r'[^a-z0-9\s]'), ' ');
  out = out.replaceAll(RegExp(r'\s+'), ' ').trim();
  return out;
}

/// Clé i18n à afficher pour une erreur serveur.
///
/// [code] : champ `code` de la réponse JSON, s'il existe.
/// [statusCode] : statut HTTP.
/// [rawMessage] : message brut du serveur (anglais) — sert seulement à
/// choisir une clé PRÉCISE, il n'est jamais affiché.
/// [fallbackKey] : clé à utiliser quand rien n'est reconnu (par défaut, le
/// message générique).
String serverErrorKey({
  String? code,
  int? statusCode,
  String? rawMessage,
  String fallbackKey = 'fixes576_err_generic',
}) {
  final c = (code ?? '').trim().toUpperCase();
  if (c.isNotEmpty && _kByCode.containsKey(c)) return _kByCode[c]!;

  final normalized = _normalize(rawMessage ?? '');
  if (normalized.isNotEmpty) {
    for (final rule in _kByKeyword) {
      if (normalized.contains(rule[0])) return rule[1];
    }
  }

  if (statusCode != null) {
    final byStatus = _keyForStatus(statusCode);
    if (byStatus != 'fixes576_err_generic') return byStatus;
  }
  return fallbackKey;
}

/// `code` porté par le corps JSON d'une [ApiException] (`details`).
String? serverErrorCodeOf(Object error) {
  if (error is! ApiException) return null;
  final details = error.details;
  if (details is Map) {
    final c = details['code'];
    if (c is String && c.trim().isNotEmpty) return c;
  }
  return null;
}

/// Clé i18n pour n'importe quelle exception remontée par la couche réseau.
/// Couvre aussi l'absence de réseau et les délais dépassés, que Daniel voyait
/// jusqu'ici sous la forme d'une trace Dart brute.
String errorKeyFor(Object error, {String fallbackKey = 'fixes576_err_generic'}) {
  if (error is NetworkUnreachableException) return 'fixes576_err_network';
  if (error is ApiTimeoutException) return 'fixes576_err_timeout';
  if (error is ApiException) {
    return serverErrorKey(
      code: serverErrorCodeOf(error),
      statusCode: error.statusCode,
      rawMessage: error.message,
      fallbackKey: fallbackKey,
    );
  }
  return fallbackKey;
}

// ── 656 — fiche animal : champs refusés par le serveur ────────────────────
// `POST /pets/create-pet-profile` et `PUT /pets/:id` répondent 400 avec
// `{error, fields: ['age', 'deworming.lastDate']}` (ou `{errors: {petName: …}}`
// pour un champ obligatoire). Le texte anglais ne s'affiche jamais : on nomme
// le champ avec le libellé que l'utilisateur a sous les yeux.

/// Champ serveur (racine du chemin) → clé i18n du libellé affiché dans
/// l'écran « Modifier l'animal ». Un champ absent de l'écran n'est pas listé :
/// on ne nomme pas ce que l'utilisateur ne peut pas corriger.
const Map<String, String> _kPetFieldLabel = <String, String>{
  'petName': 'edit_pet_name_label',
  'category': 'create_pet_category_label',
  'breed': 'edit_pet_breed_label',
  'gender': 'pet_gender',
  'dob': 'edit_pet_dob_label',
  'age': 'edit_pet_age_years',
  'weight': 'edit_pet_weight_label',
  'height': 'edit_pet_height_label',
  'colour': 'edit_pet_color_label',
  'passportNumber': 'edit_pet_passport_label',
  'chipNumber': 'edit_pet_chip_label',
  'vaccinationStatus': 'pet_vaccination_status',
  'medicationAllergies': 'edit_pet_medication_label',
  'currentTreatments': 'pet_current_treatments',
  'deworming': 'pet_deworming_last_date',
  'foodRestrictions': 'pet_food_restrictions',
  'bloodGroup': 'pet_blood_group',
  'healthInsurance': 'pet_health_insurance',
  'bio': 'edit_pet_bio_label',
};

/// Chemins de champs refusés, tels que le serveur les donne (`fields` : liste ;
/// `errors` : objet dont les clés sont les champs). Liste vide si rien.
List<String> serverErrorFieldsOf(Object error) {
  if (error is! ApiException) return const <String>[];
  final details = error.details;
  if (details is! Map) return const <String>[];
  final out = <String>[];
  final fields = details['fields'];
  if (fields is List) {
    for (final f in fields) {
      if (f is String && f.trim().isNotEmpty) out.add(f.trim());
    }
  }
  final errors = details['errors'];
  if (errors is Map) {
    for (final k in errors.keys) {
      if (k is String && k.trim().isNotEmpty) out.add(k.trim());
    }
  }
  return out;
}

/// Clés i18n des libellés des champs de la fiche animal refusés par le
/// serveur — sans doublon, dans l'ordre du serveur, 3 au plus. Liste vide
/// quand le serveur ne nomme aucun champ connu de l'écran.
List<String> petErrorFieldLabelKeys(Object error) {
  final out = <String>[];
  for (final path in serverErrorFieldsOf(error)) {
    final root = path.split('.').first;
    final key = _kPetFieldLabel[root];
    if (key != null && !out.contains(key)) out.add(key);
    if (out.length == 3) break;
  }
  return out;
}

/// Identifiants refusés à la connexion (`POST /auth/login` → 401
/// « Invalid email or password. »). Un compte suspendu ou banni répond aussi
/// 401 mais avec un champ `status` : ce n'est pas une erreur de saisie.
bool isBadCredentials656(Object error) {
  if (error is! ApiException) return false;
  if (error.statusCode != 401) return false;
  final details = error.details;
  if (details is Map && details['status'] != null) return false;
  return true;
}

// ── 667 (ZOE, vu par PAM : « Request failed (500) » à l'écran) ─────────────
// Un texte d'erreur peut arriver BRUT jusqu'à l'écran par deux chemins
// communs : le bandeau (`CustomSnackbar`, ~700 appels) et les états d'erreur
// partagés (réservations, conversation, profil public). On y reconnaît le
// texte technique — « Request failed (500) », `ApiException(…)`, une page
// HTML du serveur, une exception réseau ou Dart — et on le remplace par la
// phrase simple et traduite qui correspond (clés `fixes576_err_*`, 9 langues).
// Un message déjà lisible (clé traduite, phrase de l'app) n'est pas touché.

final RegExp _requestFailed667 =
    RegExp(r'^(?:\w*Exception:\s*)?Request failed \((\d{3})\)\.?$');
final RegExp _apiToString667 = RegExp(
    r'^ApiException\(statusCode:\s*(\d{3}|null),\s*message:\s*(.*?)(?:,\s*details:[\s\S]*)?\)$',
    dotAll: true);
const List<String> _network667 = <String>[
  'networkunreachableexception',
  'socketexception',
  'failed host lookup',
  'connection refused',
  'connection reset',
  'connection closed',
  'connection abort',
  'network is unreachable',
  'handshakeexception',
  'clientexception',
  'xmlhttprequest error',
];
const List<String> _timeout667 = <String>[
  'apitimeoutexception',
  'timeoutexception',
  'timed out',
];
const List<String> _server667 = <String>[
  '<!doctype',
  '<html',
  'internal server error',
  'bad gateway',
  'service unavailable',
  'gateway timeout',
];
const List<String> _dart667 = <String>[
  'formatexception',
  'nosuchmethoderror',
  'null check operator',
  'is not a subtype of',
  'rangeerror',
  'bad state:',
  "instance of '",
  'stack trace',
  'typeerror',
];

/// Clé i18n à afficher à la place d'un texte d'erreur TECHNIQUE, ou null si
/// [text] est déjà un message lisible. Pure (aucun `.tr`).
String? rawErrorKey667(String text) {
  final String t = text.trim();
  if (t.isEmpty) return null;
  final Match? rf = _requestFailed667.firstMatch(t);
  if (rf != null) return serverErrorKey(statusCode: int.parse(rf.group(1)!));
  final Match? api = _apiToString667.firstMatch(t);
  if (api != null) {
    final String msg = (api.group(2) ?? '').trim();
    final Match? inner = _requestFailed667.firstMatch(msg);
    return serverErrorKey(
      statusCode: int.tryParse(api.group(1) ?? ''),
      rawMessage: inner == null ? msg : '',
    );
  }
  final String low = t.toLowerCase();
  if (_network667.any(low.contains)) return 'fixes576_err_network';
  if (_timeout667.any(low.contains)) return 'fixes576_err_timeout';
  if (_server667.any(low.contains)) return 'fixes576_err_server';
  if (_dart667.any(low.contains)) return 'fixes576_err_generic';
  return null;
}

/// Texte d'erreur prêt à afficher : la phrase traduite si [text] est
/// technique, sinon [text] tel quel. [tr] : traduction d'une clé (`.tr` par
/// défaut ; injectable pour les tests).
String displayError667(String text, {String Function(String key)? tr}) {
  final String? key = rawErrorKey667(text);
  if (key == null) return text;
  return tr == null ? key.tr : tr(key);
}
