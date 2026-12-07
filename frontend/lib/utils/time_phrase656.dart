// 656 (point 8 — Daniel : « fais le mieux ») — UNE seule mise en forme pour
// l'heure d'une demande ou d'une réservation, dans la forme naturelle de la
// langue ET du pays. Avant : « Heure – 08:00 » sur la carte d'une demande,
// « 14h » sur l'accueil du gardien, « 08:00 » ailleurs.
//
//   langue │ heure seule [clock] │ phrase [at]      │ plage [range]
//   fr     │ 8 h · 8 h 30        │ à 8 h            │ de 14 h à 15 h
//   en(US) │ 8:00 AM             │ at 8:00 AM       │ from 2:00 PM to 3:00 PM
//   es     │ 8:00                │ a las 8:00       │ de 14:00 a 15:00
//   de     │ 8:00 Uhr            │ um 8:00 Uhr      │ von 14:00 bis 15:00 Uhr
//   it     │ 8:00                │ alle 8:00        │ dalle 14:00 alle 15:00
//   pt     │ 8:00                │ às 8:00          │ das 14:00 às 15:00
//   pl     │ 8:00                │ o 8:00           │ od 14:00 do 15:00
//   ko     │ 오전 8시 · 오전 8시 30분 │ (même forme)    │ 오후 2시 ~ 오후 3시
//   ja     │ 8時 · 8時30分        │ (même forme)     │ 14時〜15時
//
// [clock] va derrière un libellé ou une icône d'horloge (« Heure : 8 h ») ;
// [at] se lit seul (« à 8 h »). Fonctions PURES (la langue est un paramètre),
// testées dans test/time_phrase656_test.dart. Affichage seulement : rien de
// ce qui part au serveur ne passe par ici.
import 'package:get/get.dart';

class TimePhrase656 {
  TimePhrase656._();

  static const Set<String> _known = <String>{
    'fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja',
  };

  /// Langue de l'app (repli : anglais).
  static String appLang() {
    final String code = Get.locale?.languageCode ?? 'en';
    return _known.contains(code) ? code : 'en';
  }

  static String _l(String? lang) {
    final String code = (lang ?? appLang()).toLowerCase();
    return _known.contains(code) ? code : 'en';
  }

  static String _mm(int m) => m.toString().padLeft(2, '0');

  static bool _valid(int h, int m) => h >= 0 && h <= 23 && m >= 0 && m <= 59;

  /// Heure seule, forme naturelle de la langue : « 8 h », « 8:00 AM »,
  /// « 8:00 Uhr », « 오전 8시 », « 8時 ». '' si l'heure est impossible.
  static String clock(int h, int m, [String? lang]) {
    if (!_valid(h, m)) return '';
    switch (_l(lang)) {
      case 'fr':
        return m == 0 ? '$h h' : '$h h ${_mm(m)}';
      case 'en':
        final int h12 = h % 12 == 0 ? 12 : h % 12;
        return '$h12:${_mm(m)} ${h < 12 ? 'AM' : 'PM'}';
      case 'de':
        return '$h:${_mm(m)} Uhr';
      case 'ko':
        final int h12 = h % 12 == 0 ? 12 : h % 12;
        final String half = h < 12 ? '오전' : '오후';
        return m == 0 ? '$half $h12시' : '$half $h12시 $m분';
      case 'ja':
        return m == 0 ? '$h時' : '$h時$m分';
      default: // es, it, pt, pl
        return '$h:${_mm(m)}';
    }
  }

  /// Phrase qui se lit seule : « à 8 h », « at 8:00 AM », « a las 8:00 »,
  /// « um 8:00 Uhr », « alle 8:00 », « às 8:00 », « o 8:00 ». Coréen et
  /// japonais : l'heure seule est déjà la forme naturelle d'une étiquette.
  static String at(int h, int m, [String? lang]) {
    final String l = _l(lang);
    final String c = clock(h, m, l);
    if (c.isEmpty) return '';
    switch (l) {
      case 'fr':
        return 'à $c';
      case 'en':
        return 'at $c';
      case 'es':
        return h == 1 ? 'a la $c' : 'a las $c';
      case 'de':
        return 'um $c';
      case 'it':
        return h == 1 ? "all'$c" : 'alle $c';
      case 'pt':
        return h == 1 ? 'à $c' : 'às $c';
      case 'pl':
        return 'o $c';
      default: // ko, ja
        return c;
    }
  }

  /// Plage le même jour : « de 14 h à 15 h », « from 2:00 PM to 3:00 PM »…
  static String range(int h1, int m1, int h2, int m2, [String? lang]) {
    final String l = _l(lang);
    final String a = clock(h1, m1, l);
    final String b = clock(h2, m2, l);
    if (a.isEmpty) return b.isEmpty ? '' : at(h2, m2, l);
    if (b.isEmpty) return at(h1, m1, l);
    switch (l) {
      case 'fr':
        return 'de $a à $b';
      case 'en':
        return 'from $a to $b';
      case 'es':
        return h2 == 1 ? 'de $a a la $b' : 'de $a a $b';
      case 'de':
        // « Uhr » une seule fois, à la fin.
        return 'von $h1:${_mm(m1)} bis $b';
      case 'it':
        return "${h1 == 1 ? "dall'" : 'dalle '}$a ${h2 == 1 ? "all'" : 'alle '}$b";
      case 'pt':
        return '${h1 == 1 ? 'da' : 'das'} $a ${h2 == 1 ? 'à' : 'às'} $b';
      case 'pl':
        return 'od $a do $b';
      case 'ko':
        return '$a ~ $b';
      default: // ja
        return '$a〜$b';
    }
  }

  /// 657 — heure d'un instant déjà en heure LOCALE, forme [clock] (« 8 h »).
  static String ofDate(DateTime local, [String? lang]) =>
      clock(local.hour, local.minute, _langOnly(lang));

  /// 657 — idem, forme [at] (« à 8 h ») : se lit derrière une date
  /// (« mar. 8 déc. à 22 h 19 »).
  static String atDate(DateTime local, [String? lang]) =>
      at(local.hour, local.minute, _langOnly(lang));

  /// « fr_FR », « en-US » → « fr », « en » (null = langue de l'app).
  static String? _langOnly(String? tag) =>
      tag?.split(RegExp('[-_]')).first;

  /// Heure lue dans un texte du serveur ou de l'app : ISO (`2026-12-28T08:00…`,
  /// rendu en heure LOCALE), « 08:00 », « 8:00 AM ». null si ce n'est pas une
  /// heure (créneau nommé, texte libre).
  static ({int h, int m})? parse(String raw) {
    final String t = raw.trim();
    if (t.isEmpty) return null;
    if (t.contains('T')) {
      final DateTime? dt = DateTime.tryParse(t);
      if (dt != null) {
        final DateTime l = dt.toLocal();
        return (h: l.hour, m: l.minute);
      }
    }
    final RegExpMatch? m = RegExp(r'^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$',
            caseSensitive: false)
        .firstMatch(t);
    if (m == null) return null;
    int h = int.parse(m.group(1)!);
    final int mm = int.parse(m.group(2)!);
    final String? ampm = m.group(3)?.toUpperCase();
    if (ampm == 'PM' && h < 12) h += 12;
    if (ampm == 'AM' && h == 12) h = 0;
    if (!_valid(h, mm)) return null;
    return (h: h, m: mm);
  }
}
