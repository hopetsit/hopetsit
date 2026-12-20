// 663 (lot FORMULAIRE, essai de Daniel du 12/12/2026) — LE TEXTE DU CRÉNEAU, une seule source.
//
// Daniel : « La fiche de PawMap, le push et la réservation doivent présenter le même créneau. »
// Exemple attendu : « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h ».
//
// Fonctions PURES (aucun Get, aucune horloge cachée : `now` et `lang` sont passés), testées dans
// test/slot663_test.dart, 9 langues (mots dans localization/v565/form663_i18n.dart).
//
// HEURE DU LIEU : toutes les heures affichées sont des heures « au mur » du lieu de la prestation.
//  - [placeWallTime663] convertit un instant (startDate du serveur) en heure du lieu : avec le décalage du
//    lieu s'il est connu (`placeOffset`), sinon l'heure du téléphone (le cas normal : la demande est placée
//    là où est le téléphone, cf. lot FORMULAIRE).
//  - `now` doit être dans le MÊME repère (utiliser [placeWallTime663] sur DateTime.now() aussi) : « Aujourd'hui /
//    Demain » se calcule dans le fuseau du lieu.
//
// Pour les autres écrans (PawMap, réservation, carte « Mes demandes ») : appeler [slotOfPost663] avec les champs
// de la demande : startDate, endDate, walkDurationMinutes, dayOnly, startDay (et placeOffset s'il est connu).
//
// 663 (NEO, D11 — « 19 h 45–20 h / 45 » coupé au milieu de l'heure) — LE TEXTE NE SE COUPE JAMAIS DANS UNE HEURE :
//  - une heure (« 19 h 45 », « 7:45 PM »), une durée (« 1 h 30 ») et le jour de fin (« (dim. 13 déc.) ») sont
//    INSÉCABLES : leurs espaces sont des espaces insécables ([kNbsp663]) ; en coréen et en japonais, où la ligne
//    peut se couper entre deux signes, un gluon invisible ([kJoin663]) les tient ensemble ;
//  - dans la plage « 19 h 45–20 h 45 », la ligne ne peut se couper qu'AVANT le tiret ([kBreak663] devant, gluon
//    derrière) : « … 19 h 45 » puis « –20 h 45 … », jamais « 19 h 45–20 h » puis « 45 » ; même dans un cadre
//    étroit (carte, colonne), chaque heure reste entière ;
//  - sinon le retour à la ligne se fait aux « · », entre les mots du jour, ou avant le jour de fin.
// Tous les écrans qui lisent ce fichier en profitent sans rien changer. Pour COMPARER ou CHERCHER un texte
// (tests, lecture d'écran), [slotPlain663] rend la forme simple (espaces ordinaires, sans signe invisible).
import 'package:hopetsit/localization/v565/form663_i18n.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/walk_duration.dart';
import 'package:intl/intl.dart';

const List<String> kSlotLangs663 = <String>['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

String _lang663(String? lang) {
  final l = (lang ?? '').toLowerCase();
  final short = l.length >= 2 ? l.substring(0, 2) : l;
  return kSlotLangs663.contains(short) ? short : 'en';
}

String _w663(String lang, String key) =>
    form663I18n[_lang663(lang)]?[key] ?? form663I18n['en']![key] ?? key;

DateTime _day663(DateTime d) => DateTime(d.year, d.month, d.day);

/// Écart en jours du calendrier entre [a] et [b] (b − a), insensible à l'heure d'été.
int dayDiff663(DateTime a, DateTime b) =>
    DateTime.utc(b.year, b.month, b.day).difference(DateTime.utc(a.year, a.month, a.day)).inDays;

/// Instant → heure « au mur » du lieu. Avec [placeOffset] : l'heure du lieu (champs utilisés seuls, le résultat
/// est un DateTime « UTC » dont seuls les champs comptent) ; sans : l'heure du téléphone.
DateTime placeWallTime663(DateTime instant, {Duration? placeOffset}) {
  if (placeOffset == null) return instant.toLocal();
  return instant.toUtc().add(placeOffset);
}

/// Arrondi aux 5 minutes SUPÉRIEURES (secondes à 0). 15:23 → 15:25, 15:25 → 15:25.
DateTime roundUp5_663(DateTime t) {
  final base = DateTime(t.year, t.month, t.day, t.hour, t.minute);
  final extra = (t.second > 0 || t.millisecond > 0 || t.microsecond > 0) ? 1 : 0;
  final m = t.minute + extra;
  final up = (5 - (m % 5)) % 5;
  return base.add(Duration(minutes: extra + up));
}

/// « Dès que possible » : départ enregistré 15 min après la publication, arrondi aux 5 minutes suivantes
/// (même règle que le serveur : utils/pastStart663.suggestedStart).
const int kAsapLeadMinutes663 = 15;
DateTime asapStart663(DateTime now) => roundUp5_663(now.add(const Duration(minutes: kAsapLeadMinutes663)));

/// « Dans 30 min » : maintenant + 30 min, ramené au multiple de 5 minutes LE PLUS PROCHE (663, D1 de ZOE : avec
/// l'arrondi supérieur, l'écran disait « Départ dans 31 à 35 min »). Jusqu'à 2 min 59 s après un multiple de 5 on
/// revient dessus, au-delà on prend le suivant : le départ tombe 27 min 01 s à 32 min 01 s plus tard, et
/// [leadText663] affiche toujours « Départ dans 28 … 32 min ». Toujours à venir. 19:10:40 → 19:40, 19:13 → 19:45.
DateTime in30Start663(DateTime now) {
  final t = now.add(const Duration(minutes: 30));
  final base = DateTime(t.year, t.month, t.day, t.hour, t.minute - t.minute % 5);
  final into = Duration(
    minutes: t.minute % 5,
    seconds: t.second,
    milliseconds: t.millisecond,
    microseconds: t.microsecond,
  );
  return into <= const Duration(minutes: 2, seconds: 59) ? base : base.add(const Duration(minutes: 5));
}

// ── Texte insécable (663, D11) ────────────────────────────────────────────────────────────────────────────
/// Espace insécable.
const String kNbsp663 = '\u00A0';

/// Gluon de mots (U+2060) : invisible, sans largeur, interdit le retour à la ligne à cet endroit.
const String kJoin663 = '\u2060';

/// Espace sans largeur (U+200B) : invisible, AUTORISE le retour à la ligne à cet endroit.
const String kBreak663 = '\u200B';

bool _cjk663(int r) => r >= 0x2E80 || (r >= 0x1100 && r <= 0x11FF);
const Set<int> _glue663 = <int>{0x00A0, 0x2060};

/// Rend un petit groupe (heure, durée, jour abrégé) INSÉCABLE : ses espaces deviennent insécables et, en coréen
/// ou en japonais (la ligne peut se couper entre deux signes), un gluon invisible tient les signes ensemble.
/// Sans effet sur un texte déjà insécable.
String noBreak663(String s) {
  if (s.isEmpty) return s;
  final runes = s.replaceAll(' ', kNbsp663).runes.toList();
  final out = StringBuffer();
  for (var i = 0; i < runes.length; i++) {
    final r = runes[i];
    out.writeCharCode(r);
    if (i + 1 >= runes.length) break;
    final n = runes[i + 1];
    if (_glue663.contains(r) || _glue663.contains(n)) continue;
    if (_cjk663(r) || _cjk663(n)) out.write(kJoin663);
  }
  return out.toString();
}

/// Forme SIMPLE d'un texte de ce fichier (espaces ordinaires, sans signe invisible) : pour comparer, chercher,
/// tester.
String slotPlain663(String s) => s.replaceAll(kNbsp663, ' ').replaceAll(kJoin663, '').replaceAll(kBreak663, '');

/// Plage d'heures « 19 h 45–20 h 45 » : la ligne ne peut se couper qu'AVANT le tiret, jamais après ni dans une
/// heure.
String _range663(String from, String to) => '$from$kBreak663–$kJoin663$to';

/// Résumé au-dessus d'un bouton (« Publier ma demande ») : le JOUR sur sa ligne, puis les heures, la durée (et ce
/// que l'écran ajoute, le prix) sur la suivante — « Aujourd'hui, samedi 12 décembre » / « 19 h 45–20 h 45 · 1 h ».
/// La plage d'heures tient alors entière sur tous les téléphones. Sans « · » dans [slot], rien ne change.
String slotOnTwoLines663(String slot) => slot.replaceFirst(' · ', '\n');

/// Heure seule dans la forme de la langue : « 10 h 30 », « 10:30 AM », « 10:30 Uhr »… (insécable).
String clockText663(DateTime t, String lang) => noBreak663(TimePhrase656.clock(t.hour, t.minute, _lang663(lang)));

/// Durée : « 30 min », « 1 h », « 1 h 30 » (fr) ; « 1 h 30 min » (en)… (insécable).
String durationText663(int minutes, String lang) {
  final m = minutes < 0 ? 0 : minutes;
  final h = m ~/ 60, r = m % 60;
  if (h == 0) return noBreak663(_w663(lang, 'form663_dur_min').replaceAll('{m}', '$r'));
  if (r == 0) return noBreak663(_w663(lang, 'form663_dur_h').replaceAll('{h}', '$h'));
  return noBreak663(
      _w663(lang, 'form663_dur_hm').replaceAll('{h}', '$h').replaceAll('{m}', r.toString().padLeft(2, '0')));
}

String _cap663(String s) => s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);

/// Date longue avec le jour de la semaine : « dimanche 13 décembre », « Sunday, December 13 ».
String longDate663(DateTime day, String lang) {
  final l = _lang663(lang);
  try {
    return DateFormat.MMMMEEEEd(l).format(day);
  } catch (_) {
    return '${day.day.toString().padLeft(2, '0')}/${day.month.toString().padLeft(2, '0')}/${day.year}';
  }
}

String _shortDate663(DateTime day, String lang) {
  final l = _lang663(lang);
  try {
    return DateFormat.MMMEd(l).format(day);
  } catch (_) {
    return '${day.day.toString().padLeft(2, '0')}/${day.month.toString().padLeft(2, '0')}';
  }
}

/// « Aujourd'hui, samedi 12 décembre » / « Demain, dimanche 13 décembre » / « Mardi 15 décembre ».
/// [day] et [now] dans le repère du lieu.
String dayText663(DateTime day, DateTime now, String lang) {
  final diff = dayDiff663(now, day);
  final date = longDate663(_day663(day), lang);
  if (diff == 0 || diff == 1) {
    final rel = _w663(lang, diff == 0 ? 'form663_s_today' : 'form663_s_tomorrow');
    return _w663(lang, 'form663_rel_day').replaceAll('{rel}', rel).replaceAll('{date}', date);
  }
  return _cap663(date);
}

/// Texte complet du créneau, heures du lieu :
///  « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h »
///  « Aujourd'hui, samedi 12 décembre · 23 h 30–0 h 30 (dim. 13 déc.) · 1 h » (passe minuit : le jour de fin)
///  « Mardi 15 décembre · dans la journée » ([dayOnly]).
/// La fin vient de [durationMinutes] (promenade), sinon de [end] ; sans l'un ni l'autre, l'heure de début seule.
String slotText663({
  required DateTime start,
  int? durationMinutes,
  DateTime? end,
  bool dayOnly = false,
  required DateTime now,
  required String lang,
}) {
  final day = dayText663(start, now, lang);
  if (dayOnly) return '$day · ${_w663(lang, 'form663_s_allday')}';
  DateTime? stop;
  int? minutes;
  if (durationMinutes != null && durationMinutes > 0) {
    minutes = durationMinutes;
    stop = start.add(Duration(minutes: durationMinutes));
  } else if (end != null && end.isAfter(start)) {
    stop = end;
    minutes = end.difference(start).inMinutes;
  }
  final from = clockText663(start, lang);
  if (stop == null || minutes == null) return '$day · $from';
  var to = clockText663(stop, lang);
  if (dayDiff663(start, stop) != 0) to = '$to (${noBreak663(_shortDate663(stop, lang))})';
  // Une garde de plusieurs jours n'a pas de « durée » à afficher.
  // 667 (BOB, point 6) — la durée seulement quand elle est donnée (promenade) :
  // une garde en journée « 9 h–18 h · 9 h » disait l'heure deux fois.
  final showDuration = minutes < 24 * 60 && durationMinutes != null && durationMinutes > 0;
  final range = _range663(from, to);
  return showDuration ? '$day · $range · ${durationText663(minutes, lang)}' : '$day · $range';
}

/// Délai avant le départ (distinct de la durée) : « Départ dans 30 min », « Départ dans 1 h 15 ».
/// '' si le départ est passé ou à plus de 12 h (le jour et l'heure disent alors tout).
String leadText663(DateTime start, DateTime now, String lang) {
  final m = (start.difference(now).inSeconds / 60).ceil();
  if (m <= 0 || m > 12 * 60) return '';
  return _w663(lang, 'form663_lead').replaceAll('{lead}', durationText663(m, lang));
}

/// Heure « HH:MM » (ou « 9:30 », « 9h30 ») → (heure, minute) ; null si vide ou illisible.
(int, int)? hmOf663(String? v) {
  final m = RegExp(r'^\s*(\d{1,2})\s*[:hH]\s*(\d{2})\s*$').firstMatch(v ?? '');
  if (m == null) return null;
  final h = int.parse(m.group(1)!), mi = int.parse(m.group(2)!);
  if (h > 23 || mi > 59) return null;
  return (h, mi);
}

/// Créneau d'une DEMANDE (champs du serveur) pour les autres écrans. '' sans date.
///  - [startDate] / [endDate] : instants (ISO lus par PostModel) ;
///  - [walkDurationMinutes] : durée d'une promenade ;
///  - [dayOnly] / [startDay] : demande « jour seul » (minuit UTC, jour « YYYY-MM-DD » du lieu) ;
///  - [placeOffset] : décalage du lieu s'il est connu (sinon heure du téléphone) ;
///  - [now] : instant présent (DateTime.now() par défaut) ;
///  - [timeFrom] / [timeTo] : 663 (FINITIONS) — heures « HH:MM » du lieu. Une demande « jour seul » qui en porte une
///    (formulaire court du site : un jour + une heure de départ) affiche CETTE heure, plus « dans la journée ».
String slotOfPost663({
  DateTime? startDate,
  DateTime? endDate,
  int? walkDurationMinutes,
  bool? dayOnly,
  String? startDay,
  Duration? placeOffset,
  DateTime? now,
  String? timeFrom,
  String? timeTo,
  required String lang,
}) {
  if (startDate == null) return '';
  final nowWall = placeWallTime663(now ?? DateTime.now(), placeOffset: placeOffset);
  if (dayOnly == true) {
    final d = DateTime.tryParse((startDay ?? '').trim());
    final u = startDate.toUtc();
    final day = d ?? DateTime(u.year, u.month, u.day);
    final from = hmOf663(timeFrom);
    if (from != null) {
      final start = DateTime(day.year, day.month, day.day, from.$1, from.$2);
      final to = hmOf663(timeTo);
      DateTime? stop;
      if (to != null) {
        final t = DateTime(day.year, day.month, day.day, to.$1, to.$2);
        if (t.isAfter(start)) stop = t;
      }
      final walk = (walkDurationMinutes != null && walkDurationMinutes > 0) ? walkDurationMinutes : null;
      return slotText663(start: start, durationMinutes: walk, end: walk == null ? stop : null, now: nowWall, lang: lang);
    }
    return slotText663(start: DateTime(day.year, day.month, day.day), dayOnly: true, now: nowWall, lang: lang);
  }
  final s = placeWallTime663(startDate, placeOffset: placeOffset);
  final e = endDate == null ? null : placeWallTime663(endDate, placeOffset: placeOffset);
  return slotText663(start: s, durationMinutes: walkDurationMinutes, end: e, now: nowWall, lang: lang);
}

/// 663 (FINITIONS) — la demande porte-t-elle une VRAIE heure ? Jour seul (marqueur du serveur) sans [timeFrom] : non ;
/// marqueur inconnu (ancien serveur) et dates à minuit UTC pile sans heure : non (jamais une heure inventée) ;
/// [rawStart] sans « T » (« 2026-12-25 », jour seul d'une ancienne candidature) : non.
bool slotHasRealHour663({
  required DateTime? startDate,
  DateTime? endDate,
  bool? dayOnly,
  String? timeFrom,
  String? rawStart,
}) {
  if (startDate == null) return false;
  if (hmOf663(timeFrom) != null) return true;
  if (dayOnly == true) return false;
  if (rawStart != null && !rawStart.contains('T')) return false;
  if (dayOnly == false) return true;
  bool midnightUtc(DateTime d) {
    final u = d.toUtc();
    return u.hour == 0 && u.minute == 0 && u.second == 0 && u.millisecond == 0;
  }
  return !(midnightUtc(startDate) && (endDate == null || midnightUtc(endDate)));
}

/// 663 (FINITIONS, vu par BOB) — créneau COURT pour une carte ou un en-tête, à la place du seul jour (« Rex · 12 déc. ») :
///  « Aujourd'hui · 18 h 25–19 h 25 », « Demain · 10 h 30 », « Sam. 19 déc. · 9 h–10 h ».
/// '' quand la demande n'a pas de vraie heure ([slotHasRealHour663]) ou dure 24 h ou plus : l'écran garde alors son
/// libellé de dates. Mêmes champs et même heure du lieu que [slotOfPost663].
String slotShort663({
  DateTime? startDate,
  DateTime? endDate,
  int? walkDurationMinutes,
  bool? dayOnly,
  String? startDay,
  String? timeFrom,
  String? timeTo,
  String? rawStart,
  Duration? placeOffset,
  DateTime? now,
  required String lang,
}) {
  if (!slotHasRealHour663(startDate: startDate, endDate: endDate, dayOnly: dayOnly, timeFrom: timeFrom, rawStart: rawStart)) {
    return '';
  }
  final nowWall = placeWallTime663(now ?? DateTime.now(), placeOffset: placeOffset);
  final walk = (walkDurationMinutes != null && walkDurationMinutes > 0) ? walkDurationMinutes : null;
  final from = hmOf663(timeFrom);
  late DateTime start;
  DateTime? stop;
  final bareDay = dayOnly == true ||
      (dayOnly == null && (() {
        final u = startDate!.toUtc();
        return u.hour == 0 && u.minute == 0 && u.second == 0 && u.millisecond == 0;
      })());
  if (from != null && bareDay) {
    // Jour seul + heure de départ (site) : le jour choisi, à cette heure.
    final d = DateTime.tryParse((startDay ?? '').trim());
    final u = startDate!.toUtc();
    final day = d ?? DateTime(u.year, u.month, u.day);
    start = DateTime(day.year, day.month, day.day, from.$1, from.$2);
    final to = hmOf663(timeTo);
    if (walk != null) {
      stop = start.add(Duration(minutes: walk));
    } else if (to != null) {
      final t = DateTime(day.year, day.month, day.day, to.$1, to.$2);
      if (t.isAfter(start)) stop = t;
    }
  } else {
    start = placeWallTime663(startDate!, placeOffset: placeOffset);
    if (walk != null) {
      stop = start.add(Duration(minutes: walk));
    } else if (endDate != null) {
      final e = placeWallTime663(endDate, placeOffset: placeOffset);
      if (e.isAfter(start)) stop = e;
    }
  }
  if (stop != null && stop.difference(start).inMinutes >= 24 * 60) return '';
  final diff = dayDiff663(nowWall, start);
  final label = diff == 0
      ? _w663(lang, 'form663_s_today')
      : diff == 1
          ? _w663(lang, 'form663_s_tomorrow')
          : _cap663(_shortDate663(_day663(start), lang));
  final f = clockText663(start, lang);
  if (stop == null) return '$label · $f';
  var t = clockText663(stop, lang);
  if (dayDiff663(start, stop) != 0) t = '$t (${noBreak663(_shortDate663(stop, lang))})';
  return '$label · ${_range663(f, t)}';
}

/// 671 (ZOE, X23) — « 10:00 », « 11:00 » du serveur → « 10 h–11 h » ; une seule heure → « 10 h ». Illisible : tel quel.
String hoursText671(String from, String to, String lang) {
  final (int, int)? a = hmOf663(from), b = hmOf663(to);
  if (a == null) return to.isEmpty ? from : '$from–$to';
  String say((int, int) x) => clockText663(DateTime(2000, 1, 1, x.$1, x.$2), lang);
  if (b == null) return say(a);
  return _range663(say(a), say(b));
}

// ── Choix d'une promenade (663) : règles PURES, partagées par le formulaire connecté
//    (PublishReservationRequestController) et le parcours sans compte (QuickRequest649Controller) ──────────

/// Les trois façons de choisir l'heure de départ.
const List<String> kWalkStartModes663 = <String>['asap', 'in30', 'at'];

/// 'today' | 'tomorrow' | 'other' | '' (aucun jour) : le jour choisi par rapport à aujourd'hui ([now] et [day]
/// dans le repère du lieu).
String walkDayKindOf663(DateTime? day, DateTime now) {
  if (day == null) return '';
  final diff = dayDiff663(now, day);
  if (diff == 0) return 'today';
  if (diff == 1) return 'tomorrow';
  return 'other';
}

/// Départ d'une promenade (heure du lieu), ou null tant que le jour ou l'heure manque. [mode] : 'asap' (dès que
/// possible) et 'in30' (dans 30 min) se calculent sur l'heure présente [now] ; sinon le [day] choisi à
/// [hour] h [minute].
DateTime? walkStartOf663({
  required String mode,
  DateTime? day,
  int? hour,
  int? minute,
  required DateTime now,
}) {
  if (mode == 'asap') return asapStart663(now);
  if (mode == 'in30') return in30Start663(now);
  if (day == null || hour == null || minute == null) return null;
  return DateTime(day.year, day.month, day.day, hour, minute);
}

/// Le départ choisi est déjà passé (à la minute près).
bool walkPast663(DateTime? start, DateTime now) => start != null && !start.isAfter(now);

/// Les champs « créneau » d'une promenade AVEC heure, tels que le formulaire connecté les envoie à POST /posts
/// (OwnerRepository.createReservationRequest) : instant réel du départ et de la fin (`toUtc()`), `dayOnly: false`,
/// jours LOCAUX du départ et de la fin, durée en minutes (bornée comme le serveur). Le parcours sans compte
/// envoie exactement cette carte (`slot663` de POST /ad-leads/site) : même demande à l'arrivée. Pure.
Map<String, dynamic> walkSlotWire663({required DateTime start, required int minutes}) {
  final end = start.add(Duration(minutes: minutes));
  return <String, dynamic>{
    'startDate': start.toUtc().toIso8601String(),
    'endDate': end.toUtc().toIso8601String(),
    'dayOnly': false,
    'startDay': ServiceDay650.dayOfPicked(start),
    'endDay': ServiceDay650.dayOfPicked(end),
    'walkDurationMinutes': roundToWalkDuration(minutes),
  };
}
