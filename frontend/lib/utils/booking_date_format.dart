import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';
import 'package:hopetsit/utils/service_day650.dart';

/// v18.9 — helper partagé pour formater les dates et heures d'une
/// réservation selon la locale courante. Parse les ISO timestamps et les
/// heures "h:mm a" (AM/PM) et les reformate :
///   - FR / ES / DE / IT / PT → "mer. 24 avr. 2026" + "23:19" (24h)
///   - EN → "Wed, Apr 24, 2026" + "11:19 PM" (12h)
///
/// Avant v18.9, les écrans Mes Réservations affichaient `booking.date`
/// ("2026-04-24T00:00:00.000Z") et `booking.timeSlot` ("11:19 PM") bruts.
class BookingDateFormat {
  BookingDateFormat._();

  static String _lang() => Get.locale?.languageCode ?? 'fr';

  /// 607 (ZOE, 01/10/2026) — `timeSlot` est un texte libre côté serveur. En
  /// plus des heures (« 10:00 », « 9:30 AM », ISO), il contient des créneaux
  /// nommés : « allday » (valeur par défaut de la demande), « All Day »
  /// (propositions, PawMap, site) et « morning » (relevé le 01/10 sur les
  /// réservations des comptes de test). On traduit ces mots dans les 9 langues.
  static const Map<String, Map<String, String>> _namedSlots = {
    'morning': {
      'en': 'Morning', 'fr': 'Matin', 'es': 'Mañana', 'de': 'Vormittags',
      'it': 'Mattina', 'pt': 'Manhã', 'ko': '오전', 'ja': '午前', 'pl': 'Rano',
    },
    'afternoon': {
      'en': 'Afternoon', 'fr': 'Après-midi', 'es': 'Tarde', 'de': 'Nachmittags',
      'it': 'Pomeriggio', 'pt': 'Tarde', 'ko': '오후', 'ja': '午後', 'pl': 'Po południu',
    },
    'evening': {
      'en': 'Evening', 'fr': 'Soir', 'es': 'Tarde-noche', 'de': 'Abends',
      'it': 'Sera', 'pt': 'Fim de tarde', 'ko': '저녁', 'ja': '夕方', 'pl': 'Wieczorem',
    },
    'night': {
      'en': 'Night', 'fr': 'Nuit', 'es': 'Noche', 'de': 'Nachts',
      'it': 'Notte', 'pt': 'Noite', 'ko': '밤', 'ja': '夜間', 'pl': 'W nocy',
    },
    'allday': {
      'en': 'All day', 'fr': 'Toute la journée', 'es': 'Todo el día', 'de': 'Ganztägig',
      'it': 'Tutto il giorno', 'pt': 'Dia inteiro', 'ko': '하루 종일', 'ja': '終日', 'pl': 'Cały dzień',
    },
    'anytime': {
      'en': 'Any time', 'fr': 'À tout moment', 'es': 'A cualquier hora', 'de': 'Jederzeit',
      'it': 'A qualsiasi ora', 'pt': 'A qualquer hora', 'ko': '언제든지', 'ja': 'いつでも', 'pl': 'O dowolnej porze',
    },
    'flexible': {
      'en': 'Flexible', 'fr': 'Horaire flexible', 'es': 'Horario flexible', 'de': 'Flexibel',
      'it': 'Orario flessibile', 'pt': 'Horário flexível', 'ko': '시간 협의 가능', 'ja': '時間応相談', 'pl': 'Elastyczna pora',
    },
  };

  /// Variantes d'écriture ramenées à une clé de [_namedSlots].
  static const Map<String, String> _slotAliases = {
    'fullday': 'allday', 'wholeday': 'allday', 'anytimeofday': 'anytime',
  };

  /// Traduction d'un créneau nommé, ou `null` si [raw] n'en est pas un
  /// (une heure, par exemple). Insensible à la casse, aux espaces, `_` et `-`.
  static String? namedSlot(String raw, [String? lang]) {
    var key = raw.trim().toLowerCase().replaceAll(RegExp(r'[\s_\-]+'), '');
    key = _slotAliases[key] ?? key;
    final t = _namedSlots[key];
    if (t == null) return null;
    return t[lang ?? _lang()] ?? t['en'];
  }

  /// 650c (ZOE, vu à l'écran le 30/11 en fuseau de Dallas : réservation du
  /// 15 décembre affichée « lun., 14 déc. ») — même règle que [serviceDay] :
  /// minuit PILE en UTC = un JOUR « nu » (le serveur écrit `date` ainsi), lu
  /// tel quel, sans conversion de fuseau ; tout autre instant → heure locale.
  /// Pure.
  static DateTime dayOrLocal650(DateTime inst) {
    final u = inst.toUtc();
    final bare = u.hour == 0 && u.minute == 0 && u.second == 0 && u.millisecond == 0;
    return bare ? DateTime(u.year, u.month, u.day) : inst.toLocal();
  }

  /// Formate une date qui peut arriver en ISO ("2026-04-24T00:00:00.000Z")
  /// ou en format déjà lisible. Retourne la chaîne brute si non parseable.
  ///
  /// 650f — [day] (« AAAA-MM-JJ » rendu par le serveur : jour au lieu de la
  /// garde) prime ; sinon [dayOnly] dit par le serveur (false = vraie heure,
  /// même à minuit UTC pile : 18 h à Dallas) ; sinon la déduction 650c.
  static String localizedDate(String raw, {String? day, bool? dayOnly}) {
    final known = ServiceDay650.parse(day);
    if (known != null) return DateFormat.yMMMEd(_lang()).format(known);
    if (raw.isEmpty) return '';
    if (raw.contains('T') || raw.contains('-')) {
      try {
        if (dayOnly != null) {
          final d = ServiceDay650.dayOf(DateTime.parse(raw), bare: dayOnly)!;
          return DateFormat.yMMMEd(_lang()).format(d);
        }
        // 650e (ZOE, vu à l'écran sur un téléphone américain : « Tue, 15 Dec
        // 2026 » à côté de « Dec 15, 2026 ») — l'ordre jour / mois était écrit
        // en dur ; `yMMMEd` suit la langue (« Tue, Dec 15, 2026 », « mar. 15
        // déc. 2026 », « Di., 15. Dez. 2026 », « 2026年12月15日(火) »).
        return DateFormat.yMMMEd(_lang()).format(dayOrLocal650(DateTime.parse(raw)));
      } catch (_) {
        // fall through
      }
    }
    return raw;
  }

  /// 613 §9 (ZOE, émulateur Android) — JOUR d'un service, localisé et court
  /// (« 17 oct. 2026 », « Oct 17, 2026 »), jamais le texte ISO brut.
  ///   · [startInstant] : début réel (instant ISO) → jour de l'heure LOCALE ;
  ///   · sinon [dayOnly] : jour stocké à minuit UTC (`serviceDate`, `date`)
  ///     → ce jour-là tel quel, SANS conversion (à Dallas, minuit UTC
  ///     reculerait d'un jour).
  /// Chaîne vide si rien n'est lisible.
  ///
  /// 650f — [knownDay] (« AAAA-MM-JJ » rendu par le serveur) prime sur tout ;
  /// [bare] (marqueur `dayOnly` du serveur) tranche le cas « minuit UTC
  /// pile » : false = vrai instant (18 h à Dallas) → jour local.
  static String serviceDay(String? startInstant, [String? dayOnly, String? knownDay, bool? bare]) {
    final lang = _lang();
    final day = serviceDayDate(startInstant, dayOnly, knownDay, bare);
    if (day == null) return '';
    try {
      return DateFormat.yMMMd(lang).format(day);
    } catch (_) {
      return DateFormat.yMMMd('en').format(day);
    }
  }

  /// 651b (PAM) — le JOUR calculé par [serviceDay], sans formatage (null si
  /// rien n'est lisible) : sert aux plages compactes « 21 → 23 déc. ».
  static DateTime? serviceDayDate(String? startInstant, [String? dayOnly, String? knownDay, bool? bare]) {
    DateTime? day = ServiceDay650.parse(knownDay);
    final s = (startInstant ?? '').trim();
    if (day == null && s.isNotEmpty) {
      final dt = DateTime.tryParse(s);
      if (dt != null && bare != null) {
        day = ServiceDay650.dayOf(dt, bare: bare);
      } else if (dt != null) {
        // 650e (ZOE, vu à l'écran en fuseau de Dallas : bandeau « Nouvelle
        // candidature » du 15 décembre affiché « 14 déc. ») — le début d'une
        // candidature à une demande « jour seul » est à minuit UTC pile :
        // même règle que [dayOrLocal650], jamais de conversion de fuseau.
        final l = dayOrLocal650(dt);
        day = DateTime(l.year, l.month, l.day);
      }
    }
    if (day == null) {
      final d = (dayOnly ?? '').trim();
      // Une « date » qui porte une vraie heure (réservation : `date` =
      // début, ex. « 2026-10-16T23:18:00Z ») est un instant → jour local.
      // Seul minuit pile UTC est un jour « nu ».
      final inst = DateTime.tryParse(d);
      if (inst != null &&
          RegExp(r'T\d{2}:').hasMatch(d) &&
          (inst.hour != 0 || inst.minute != 0 || inst.second != 0 || !inst.isUtc)) {
        final l = inst.toLocal();
        day = DateTime(l.year, l.month, l.day);
      }
    }
    if (day == null) {
      final d = (dayOnly ?? '').trim();
      final m = RegExp(r'^(\d{4})-(\d{2})-(\d{2})').firstMatch(d);
      if (m != null) {
        day = DateTime(int.parse(m.group(1)!), int.parse(m.group(2)!), int.parse(m.group(3)!));
      }
    }
    return day;
  }

  /// Formate une heure qui peut arriver en ISO, en "h:mm a" (AM/PM) ou
  /// déjà en "HH:mm".
  static String localizedTime(String raw) {
    if (raw.isEmpty) return '';
    // 607 (ZOE) — créneaux NOMMÉS (« morning », « All Day »…) : avant, rendus
    // bruts, donc « morning » en anglais dans Mes réservations, 9 langues.
    final named = namedSlot(raw);
    if (named != null) return named;
    // 656 — une seule mise en forme de l'heure (utils/time_phrase656.dart) :
    // « 8 h » en français, « 8:00 AM » en anglais, « 8:00 Uhr » en allemand…
    // Ici l'heure SEULE : ces écrans la posent derrière un libellé « Heure »
    // ou une icône d'horloge.
    final t = TimePhrase656.parse(raw);
    if (t != null) return TimePhrase656.clock(t.h, t.m, _lang());
    return raw;
  }

  /// 656 — la même heure en phrase qui se lit seule : « à 8 h »,
  /// « at 8:00 AM », « a las 8:00 »… Créneau nommé (« Matin ») ou texte
  /// illisible : rendu comme [localizedTime].
  static String atTime(String raw) {
    if (raw.isEmpty) return '';
    final named = namedSlot(raw);
    if (named != null) return named;
    final t = TimePhrase656.parse(raw);
    if (t != null) return TimePhrase656.at(t.h, t.m, _lang());
    return raw;
  }
}
