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
    final String t = raw.trim();
    final double? v = double.tryParse(t.replaceAll(',', '.'));
    if (v == null || !(force ?? imperial)) return '$t kg';
    return '${pounds(v)} lb';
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
