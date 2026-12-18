// 667 — HEURE DU LIEU d'une rencontre gratuite.
//
// Le serveur donne un instant (UTC) et le fuseau du lieu (`tz`, nom IANA :
// « America/Chicago »). Règle de Daniel : on écrit TOUJOURS l'heure du lieu,
// jamais celle du téléphone si elle diffère ; quand elle diffère, on le dit
// (« heure du lieu »).
//
// Fonctions pures : `now` et `lang` sont passés par les tests, sinon l'heure et
// la langue de l'app. Le fuseau inconnu ou illisible retombe sur l'heure du
// téléphone (et rien n'est ajouté).
import 'package:get/get.dart';
import 'package:hopetsit/localization/v565/form663_i18n.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:intl/intl.dart';
import 'package:timezone/data/latest_10y.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;

bool _ready = false;

tz.Location? _loc(String name) {
  final String n = name.trim();
  if (n.isEmpty) return null;
  try {
    if (!_ready) {
      tzdata.initializeTimeZones();
      _ready = true;
    }
    return tz.getLocation(n);
  } catch (_) {
    return null;
  }
}

String _langOf(String? lang) => lang ?? TimePhrase656.appLang();

/// Instant → heure « au mur » du lieu. Seuls les champs (jour, heure) comptent.
DateTime placeWall667(DateTime instant, String zone) {
  final tz.Location? l = _loc(zone);
  if (l == null) {
    final DateTime d = instant.toLocal();
    return DateTime(d.year, d.month, d.day, d.hour, d.minute);
  }
  final tz.TZDateTime d = tz.TZDateTime.from(instant, l);
  return DateTime(d.year, d.month, d.day, d.hour, d.minute);
}

/// Le téléphone est-il à une AUTRE heure que le lieu, à cet instant ?
bool otherZone667(DateTime instant, String zone) {
  if (_loc(zone) == null) return false;
  final DateTime d = instant.toLocal();
  return placeWall667(instant, zone) != DateTime(d.year, d.month, d.day, d.hour, d.minute);
}

/// « Aujourd'hui », « Demain » (au lieu de la rencontre), sinon la date courte
/// de la langue (« Sam. 19 déc. », « Sat, Dec 19 »).
String meetDay667(DateTime instant, String zone, {DateTime? now, String? lang}) {
  final String l = _langOf(lang);
  final DateTime day = placeWall667(instant, zone);
  final int diff = dayDiff663(placeWall667(now ?? DateTime.now(), zone), day);
  if (diff == 0 || diff == 1) {
    final String key = diff == 0 ? 'form663_s_today' : 'form663_s_tomorrow';
    return _cap(form663I18n[l]?[key] ?? form663I18n['en']![key]!);
  }
  try {
    return _cap(DateFormat.MMMEd(l).format(day));
  } catch (_) {
    return DateFormat.MMMEd('en').format(day);
  }
}

/// Date longue pour un lecteur d'écran ou une ligne seule.
String meetLongDay667(DateTime day, {String? lang}) => _cap(longDate663(day, _langOf(lang)));

/// « 18 h », « 6:00 PM », à l'heure du lieu.
String meetClock667(DateTime instant, String zone, {String? lang}) =>
    clockText663(placeWall667(instant, zone), _langOf(lang));

/// « Demain à 18 h », « Tomorrow at 6:00 PM », « Morgen um 18:00 Uhr ».
String meetWhen667(DateTime instant, String zone, {DateTime? now, String? lang}) {
  final String l = _langOf(lang);
  final DateTime w = placeWall667(instant, zone);
  final String at = noBreak663(TimePhrase656.at(w.hour, w.minute, l));
  return '${meetDay667(instant, zone, now: now, lang: l)} $at';
}

/// Ajoute « (heure du lieu) » seulement quand le téléphone est ailleurs.
String meetWhenFull667(DateTime instant, String zone, {DateTime? now, String? lang}) {
  final String w = meetWhen667(instant, zone, now: now, lang: lang);
  return otherZone667(instant, zone) ? '$w (${'meet667_place_time'.tr})' : w;
}

/// Jour choisi + heure choisie : ce que le serveur attend (heure du LIEU).
String meetDayBody667(DateTime day) =>
    '${day.year}-${day.month.toString().padLeft(2, '0')}-${day.day.toString().padLeft(2, '0')}';
String meetTimeBody667(int h, int m) => '${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}';

/// Maintenant, au lieu de la rencontre.
DateTime placeNow667(String zone, {DateTime? now}) => placeWall667(now ?? DateTime.now(), zone);

String _cap(String s) => s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);
