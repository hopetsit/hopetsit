// 657 (07/12/2026) — unités pour les États-Unis : quand l'app est en ANGLAIS
// et que le téléphone (ou le compte) est aux États-Unis, les distances
// s'affichent en miles (« ~0.6 mi away ») et les poids en livres (« 26 lb »).
//
// UNE seule fonction d'affichage : [Units657.text] reçoit un texte d'interface
// déjà composé (« ~1 km away », « Nothing within 50 km », « 12 kg ») et
// convertit les nombres suivis de « km » / « kg ». Partout ailleurs (autres
// langues, autres pays) le texte ressort tel quel.
//
// AFFICHAGE SEULEMENT : rien de ce qui part au serveur ne passe par ici (les
// rayons, distances et poids restent en km et en kg dans les données). Ne pas
// l'appliquer à un texte saisi par un utilisateur.
import 'package:get/get.dart';

class Units657 {
  Units657._();

  /// Tests : force (true / false) ou laisse le réglage réel (null).
  static bool? imperialForTests;

  /// Pays du COMPTE s'il est connu (ISO-2, ex. « US »). Optionnel : à défaut,
  /// on lit la région du téléphone, comme pour l'ordre mois / jour des dates.
  static String? accountCountry;

  static final RegExp _iso2 = RegExp(r'^[A-Z]{2}$');

  /// Pays ISO-2 d'un profil, ou null. Accepte la Map du cache GetStorage ou
  /// d'une réponse serveur (au besoin sous `user` / `profile`), un objet qui
  /// porte un champ `country` (ProfileModel), ou le texte du pays lui-même.
  /// Seul le champ `country` compte : jamais `countryCode` (« +1 »), jamais la
  /// devise — un indicatif ou une devise ne disent pas où vit la personne.
  static String? countryOf(Object? profile) {
    if (profile == null) return null;
    Object? raw;
    if (profile is String) {
      raw = profile;
    } else if (profile is Map) {
      raw = profile['country'];
      if (raw == null || raw.toString().trim().isEmpty) {
        for (final String k in const <String>['user', 'profile']) {
          final Object? inner = profile[k];
          if (inner is Map && (inner['country'] ?? '').toString().trim().isNotEmpty) {
            raw = inner['country'];
            break;
          }
        }
      }
    } else {
      try {
        raw = (profile as dynamic).country;
      } catch (_) {
        return null;
      }
    }
    final String c = (raw ?? '').toString().trim().toUpperCase();
    return _iso2.hasMatch(c) ? c : null;
  }

  /// Renseigne [accountCountry] depuis le profil du compte (connexion,
  /// rechargement du profil, démarrage à froid). Un profil SANS pays valide
  /// ne remplace pas une valeur déjà connue : une réponse partielle du serveur
  /// ne doit pas faire basculer les unités. Renvoie la valeur retenue.
  static String? syncAccount(Object? profile) {
    final String? c = countryOf(profile);
    if (c != null) accountCountry = c;
    return accountCountry;
  }

  /// Déconnexion ou suppression du compte : on revient à la région du
  /// téléphone (le compte suivant ne doit pas hériter des unités du précédent).
  static void clearAccount() => accountCountry = null;

  static const double _miPerKm = 0.621371;
  static const double _lbPerKg = 2.20462;

  /// Miles et livres ? Anglais ET États-Unis (compte, sinon téléphone).
  static bool get imperial {
    if (imperialForTests != null) return imperialForTests!;
    if ((Get.locale?.languageCode ?? '').toLowerCase() != 'en') return false;
    final String c =
        (accountCountry ?? Get.deviceLocale?.countryCode ?? '').toUpperCase();
    return c == 'US';
  }

  static String _group(int n) {
    final String s = n.toString();
    final StringBuffer b = StringBuffer();
    for (int i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 == 0) b.write(',');
      b.write(s[i]);
    }
    return b.toString();
  }

  /// « 1 » km → « 0.6 », « 2 » → « 1.2 », « 50 » → « 31 », « 12 698 » → « 7,890 ».
  /// Une décimale sous 10 miles (jamais « .0 »), entier au-delà.
  static String miles(double km) {
    final double mi = km * _miPerKm;
    if (mi < 10) {
      final String s = mi.toStringAsFixed(1);
      return s.endsWith('.0') ? s.substring(0, s.length - 2) : s;
    }
    return _group(mi.round());
  }

  /// « 12 » kg → « 26 » (livres entières ; une décimale sous 10 lb).
  static String pounds(double kg) {
    final double lb = kg * _lbPerKg;
    if (lb < 10) {
      final String s = lb.toStringAsFixed(1);
      return s.endsWith('.0') ? s.substring(0, s.length - 2) : s;
    }
    return _group(lb.round());
  }

  /// Poids d'un animal tel que saisi (toujours en kg, « 12 » ou « 12,5 ») →
  /// « 12 kg », ou « 26 lb » si [imperial]. Valeur non chiffrée : rendue
  /// telle quelle avec « kg », comme avant.
  static String weight(String raw, {bool? force}) {
    // 667 — une unité déjà saisie (« 12 kg ») n'est jamais doublée.
    final String t = _stripUnit(raw, 'kg');
    final double? v = double.tryParse(t.replaceAll(',', '.'));
    if (v == null || !(force ?? imperial)) return '$t kg';
    return '${pounds(v)} lb';
  }

  static const double _inPerCm = 0.393701;

  /// « 12 kg » → « 12 » ; « 12 » reste « 12 ».
  static String _stripUnit(String raw, String unit) =>
      raw.trim().replaceFirst(RegExp('\\s*$unit\\.?\$', caseSensitive: false), '').trim();

  /// 667 (ZOE) — « 12 kg, 50 cm » (ou « 26 lb, 20 in » aux États-Unis) pour
  /// une fiche d'animal ; une valeur vide est omise. Affichage seulement.
  static String petSize(String weightRaw, String heightRaw, {bool? force}) => <String>[
        if (weightRaw.trim().isNotEmpty) weight(weightRaw, force: force),
        if (heightRaw.trim().isNotEmpty) height(heightRaw, force: force),
      ].join(', ');

  /// 667 (ZOE) — taille d'un animal telle que saisie (toujours en cm, « 50 »
  /// ou « 50,5 ») → « 50 cm », ou « 20 in » si [imperial] (pouces entiers ;
  /// une décimale sous 10 in). Valeur non chiffrée : rendue telle quelle avec
  /// « cm », comme avant. Affichage seulement.
  static String height(String raw, {bool? force}) {
    final String t = _stripUnit(raw, 'cm');
    final double? v = double.tryParse(t.replaceAll(',', '.'));
    if (v == null || !(force ?? imperial)) return '$t cm';
    final double inches = v * _inPerCm;
    if (inches < 10) {
      final String s = inches.toStringAsFixed(1);
      return '${s.endsWith('.0') ? s.substring(0, s.length - 2) : s} in';
    }
    return '${_group(inches.round())} in';
  }

  /// Poids ou taille à AFFICHER quand la valeur peut aussi être un texte
  /// (« Non renseigné », ou « 26 lb » déjà converti) : seul un nombre reçoit
  /// son unité.
  static String petValue(String raw, {required bool isWeight, bool? force}) {
    final String t = _stripUnit(raw, isWeight ? 'kg' : 'cm');
    if (double.tryParse(t.replaceAll(',', '.')) == null) return raw;
    return isWeight ? weight(t, force: force) : height(t, force: force);
  }

  // 667 (BOB, « tout doit être américain ») — SAISIE du poids et de la taille
  // d'un animal. Le serveur garde toujours des kg et des cm ; un Américain tape
  // des livres et des pouces. Avant, « 26 » tapé pour 26 lb devenait 57 lb.
  static const double _kgPerLb = 1 / _lbPerKg;
  static const double _cmPerIn = 2.54;

  /// Valeur du serveur → ce que le champ montre (« 12 » → « 26 » aux
  /// États-Unis). Valeur non chiffrée ou ailleurs : inchangée.
  static String petField(String stored, {required bool isWeight, bool? force}) {
    if (!(force ?? imperial)) return stored;
    final String t = _stripUnit(stored, isWeight ? 'kg' : 'cm');
    if (double.tryParse(t.replaceAll(',', '.')) == null) return stored;
    final String s = isWeight ? weight(t, force: true) : height(t, force: true);
    return _stripUnit(s, isWeight ? 'lb' : 'in');
  }

  /// Ce qui a été tapé → valeur du serveur (kg ou cm). [stored] : valeur
  /// d'avant, rendue telle quelle quand le champ n'a pas été modifié.
  static String petStore(String typed,
      {required String stored, required bool isWeight, bool? force}) {
    final String raw = typed.trim();
    if (!(force ?? imperial) || raw.isEmpty) return raw;
    if (raw == petField(stored, isWeight: isWeight, force: true)) return stored.trim();
    final String metric = isWeight ? 'kg' : 'cm';
    if (RegExp('\\d\\s*$metric\\.?\$', caseSensitive: false).hasMatch(raw)) {
      return _stripUnit(raw, metric);
    }
    final String t = _stripUnit(_stripUnit(raw, isWeight ? 'lbs' : 'inches'), isWeight ? 'lb' : 'in');
    final double? v = double.tryParse(t.replaceAll(',', '.'));
    if (v == null) return raw;
    final String s = (v * (isWeight ? _kgPerLb : _cmPerIn)).toStringAsFixed(2);
    return s.replaceFirst(RegExp(r'\.?0+$'), '');
  }

  /// « Weight (kg) » → « Weight (lb) », « e.g. 50 cm » → « e.g. 20 in ».
  static String petLabel(String s, {bool? force}) {
    if (!(force ?? imperial)) return s;
    return text(s, force: true)
        .replaceAllMapped(RegExp(r'(\d+(?:\.\d+)?)\s?cm\b'), (Match m) => height(m.group(1)!, force: true))
        .replaceAll('(kg)', '(lb)')
        .replaceAll('(cm)', '(in)');
  }

  static final RegExp _km = RegExp(r'(\d[\d,]*(?:\.\d+)?)(\s?)km\b');
  static final RegExp _kg = RegExp(r'(\d[\d,]*(?:\.\d+)?)(\s?)kg\b',
      caseSensitive: false);

  /// Texte d'interface → même texte, en miles et livres si [imperial].
  /// [force] : tests, ou appelant qui connaît déjà la réponse.
  static String text(String s, {bool? force}) {
    if (!(force ?? imperial)) return s;
    if (s.isEmpty) return s;
    String out = s.replaceAllMapped(_km, (Match m) {
      final double? v = double.tryParse(m.group(1)!.replaceAll(',', ''));
      if (v == null) return m.group(0)!;
      return '${miles(v)}${m.group(2)!.isEmpty ? '' : ' '}mi';
    });
    out = out.replaceAllMapped(_kg, (Match m) {
      final double? v = double.tryParse(m.group(1)!.replaceAll(',', ''));
      if (v == null) return m.group(0)!;
      return '${pounds(v)}${m.group(2)!.isEmpty ? '' : ' '}lb';
    });
    return out;
  }
}
