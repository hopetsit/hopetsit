import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/slot663.dart' show noBreak663;
import 'package:hopetsit/utils/ux651.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/service_day650.dart';

/// v440 — libellé de période d'une annonce, INCLUANT l'heure (HH:mm) quand
/// elle est renseignée (promenade / garde avec horaire), sinon date seule.
///
/// Centralise la logique auparavant dupliquée dans home_screen,
/// my_posts_screen et notification_post_view_screen (le feed sitter avait
/// déjà sa propre version horaire). Owner et provider voient ainsi la même
/// information d'horaire sur la cellule « Dates » de la grille de réservation.
class PostDateLabel {
  /// Tests : pays du téléphone imposé (null = réglage réel).
  static String? countryForTests;

  /// 650c (ZOE, vu à l'écran sur un téléphone en_US) — « 05/12/2026 » se lit
  /// « 12 mai » aux États-Unis : le MOIS passe devant sur un téléphone réglé
  /// États-Unis (« 12/05/2026 »), jour devant partout ailleurs. Pure.
  static String dateFor(DateTime d, String? country) {
    final dd = d.day.toString().padLeft(2, '0');
    final mm = d.month.toString().padLeft(2, '0');
    return (country ?? '').toUpperCase() == 'US' ? '$mm/$dd/${d.year}' : '$dd/$mm/${d.year}';
  }

  static String _date(DateTime d) =>
      dateFor(d, countryForTests ?? Get.deviceLocale?.countryCode);

  /// '' si minuit (= « pas d'heure ») sinon 'HH:mm'.
  static String _time(DateTime d) {
    if (d.hour == 0 && d.minute == 0) return '';
    return '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
  }

  // 657 — l'heure passe par TimePhrase656 (« 20/06/2026 à 14 h »).
  static String _dateWithTime(DateTime d) {
    final t = _time(d);
    return t.isEmpty ? _date(d) : '${_date(d)} ${TimePhrase656.atDate(d)}';
  }

  /// 650 (PAM) — demande publiée par le parcours court (ou la pub) : le
  /// serveur pose des dates SANS heure, à minuit UTC. À l'ouest de Greenwich
  /// (Seattle, Dallas…), `toLocal()` les faisait reculer d'UN JOUR (« garde
  /// du 05/12 » affichée « 04/12 »). Quand TOUTES les dates de la demande sont
  /// à minuit UTC pile et qu'aucune heure n'est précisée, on lit le jour du
  /// calendrier tel que le serveur l'a écrit. Pure : [offset] = décalage
  /// local (tests).
  static bool utcDayOnly650(PostModel post, {Duration? offset}) {
    final s = post.startDate;
    final e = post.endDate;
    if (s == null && e == null) return false;
    bool midnightUtc(DateTime d) {
      final u = d.toUtc();
      return u.hour == 0 && u.minute == 0 && u.second == 0 && u.millisecond == 0;
    }

    // 650c — le serveur le DIT (`dayOnly`) : plus de devinette. `false` = vraie
    // heure (garde « 18 h → 18 h » à Dallas, qui tombe aussi à minuit UTC) ;
    // `true` = jour seul, quel que soit le fuseau.
    if (post.dayOnly == false) return false;
    if ((s != null && !midnightUtc(s)) || (e != null && !midnightUtc(e))) return false;
    if (post.dayOnly == true) return true;
    if (post.timeFrom.trim().isNotEmpty || post.timeTo.trim().isNotEmpty) return false;
    final off = offset ?? (s ?? e)!.toLocal().timeZoneOffset;
    return off.isNegative;
  }

  /// Date à afficher : jour UTC pour une demande « date seule » (voir
  /// [utcDayOnly650]), heure locale sinon.
  static DateTime? shown650(PostModel post, DateTime? d) => _shown(post, d);

  /// 650e (ZOE) — même règle SANS le marqueur du serveur, pour une demande
  /// qui n'en porte pas (liste « demandes en cours » d'un propriétaire, vue
  /// par un gardien) : toutes les dates à minuit UTC pile et aucune heure
  /// précisée = des JOURS, lus tels que le serveur les a écrits. Pure.
  static bool bareDays650(DateTime? s, DateTime? e, {String timeFrom = '', String timeTo = ''}) {
    if (s == null && e == null) return false;
    bool midnightUtc(DateTime d) {
      final u = d.toUtc();
      return u.hour == 0 && u.minute == 0 && u.second == 0 && u.millisecond == 0;
    }

    if ((s != null && !midnightUtc(s)) || (e != null && !midnightUtc(e))) return false;
    return timeFrom.trim().isEmpty && timeTo.trim().isEmpty;
  }

  /// Jour à afficher pour [d] selon [bare] (voir [bareDays650]).
  static DateTime? dayFor650(DateTime? d, bool bare) {
    if (d == null) return null;
    if (!bare) return d.toLocal();
    final u = d.toUtc();
    return DateTime(u.year, u.month, u.day);
  }

  static DateTime? _shown(PostModel post, DateTime? d) {
    if (d == null) return null;
    // 650f — le serveur rend le JOUR au lieu de la garde (`startDay` /
    // `endDay`) : il prime. L'heure reste celle de l'instant (aucune pour un
    // jour seul).
    final known = ServiceDay650.parse(identical(d, post.startDate)
        ? post.startDay
        : identical(d, post.endDate)
            ? post.endDay
            : '');
    if (known != null) {
      if (utcDayOnly650(post)) return known;
      final l = d.toLocal();
      return DateTime(known.year, known.month, known.day, l.hour, l.minute);
    }
    if (utcDayOnly650(post)) {
      final u = d.toUtc();
      return DateTime(u.year, u.month, u.day);
    }
    return d.toLocal();
  }

  /// Construit le label depuis un [PostModel] (null si aucune date).
  static String? forPost(PostModel post) {
    // 620 — « dates à prévoir » / période approximative.
    final m = mode620(post);
    if (m != null) return m;
    final s = _shown(post, post.startDate);
    final e = _shown(post, post.endDate);
    return build(s, e);
  }

  /// 620 — libellé imposé par le mode de dates : « Dates à prévoir » (tbd),
  /// « Environ du 03/11/2026 au 05/11/2026 » (approx) ; null en mode exact.
  static String? mode620(PostModel post) {
    if (post.isDatesTbd) return 'dates620_tbd_badge'.tr;
    if (post.isDatesApprox) {
      final s = _shown(post, post.startDate);
      final e = _shown(post, post.endDate);
      if (s != null && e != null) {
        return 'dates620_approx_range'.tr
            .replaceAll('@a', _date(s))
            .replaceAll('@b', _date(e));
      }
      return 'dates620_approx_badge'.tr;
    }
    return null;
  }

  /// v443 — Daniel : l'heure quitte la cellule « Dates » pour une petite
  /// horloge sous « Service ». forPost (= dates + heure) reste utilisé
  /// ailleurs ; la grille de réservation utilise désormais dateOnly + timeLabel.
  ///
  /// Libellé de période SANS heure (null si aucune date).
  static String? dateOnly(PostModel post) {
    final m = mode620(post); // 620
    if (m != null) return m;
    final s = _shown(post, post.startDate);
    final e = _shown(post, post.endDate);
    if (s != null && e != null) {
      final sameDay = s.year == e.year && s.month == e.month && s.day == e.day;
      if (sameDay) return _date(s);
      // 655 (audit P3-26) — un seul format de plage dans l'app :
      // « 25 → 28 déc. », plus « 25/12/2026 → 28/12/2026 ».
      String ymd(DateTime d) =>
          '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
      try {
        final r = dateRange651(serviceDay: ymd(s), endDay: ymd(e), dayOnly: true);
        if (r.isNotEmpty) return r;
      } catch (_) {
        // Données de langue absentes (tests sans initialisation) : format chiffré.
      }
      return noBreak663('${_date(s)} → ${_date(e)}');
    }
    if (s != null) return _date(s);
    if (e != null) return _date(e);
    return null;
  }

  /// 650b — une date « sans heure » : minuit en heure locale (saisie dans
  /// l'app) OU minuit UTC (date seule posée par le serveur, qui s'affichait
  /// « 01:00 » à Paris).
  static bool _isDateOnly(DateTime d) {
    final l = d.toLocal();
    final u = d.toUtc();
    return (l.hour == 0 && l.minute == 0) ||
        (u.hour == 0 && u.minute == 0 && u.second == 0);
  }

  /// 650b — l'annonce porte-t-elle une VRAIE heure ? Non si : dates à prévoir
  /// / approximatives, aucune date, toutes les dates « sans heure » (minuit
  /// local ou minuit UTC), ou début et fin à la même heure (« 01:00 → 01:00 »
  /// = deux dates sans heure vues depuis un autre fuseau).
  static bool hasRealTime(PostModel post) {
    if (post.isDatesTbd || post.isDatesApprox) return false;
    if (post.dayOnly == true) return false; // 650c — jour seul, dit par le serveur
    final s = post.startDate;
    final e = post.endDate;
    if (s == null && e == null) return false;
    if (post.dayOnly != false && (s == null || _isDateOnly(s)) && (e == null || _isDateOnly(e))) {
      return false;
    }
    if (post.dayOnly != false && s != null && e != null) {
      final sl = s.toLocal();
      final el = e.toLocal();
      if (sl.hour == el.hour && sl.minute == el.minute) return false;
    }
    return true;
  }

  /// v443 — libellé d'heure SEUL pour la cellule « Service » (horloge).
  /// '' si aucune heure réelle (minuit = « pas d'heure »). Même jour avec
  /// heure de fin → « 14:00 → 15:00 », sinon « 14:00 ».
  static String timeLabel(PostModel post) {
    if (!hasRealTime(post)) return ''; // 620 + 650b — pas d'heure réelle
    return timePhrase656(post.startDate?.toLocal(), post.endDate?.toLocal());
  }

  /// 656 — l'heure d'une demande en phrase naturelle (une seule mise en forme
  /// pour le propriétaire et le prestataire) : « à 14 h », ou « de 14 h à
  /// 15 h » quand début et fin tombent le même jour. Minuit = pas d'heure.
  /// [s] et [e] sont déjà en heure locale.
  static String timePhrase656(DateTime? s, DateTime? e, [String? lang]) {
    bool has(DateTime? d) => d != null && !(d.hour == 0 && d.minute == 0);
    final bool hs = has(s);
    final bool he = has(e);
    if (!hs && !he) return '';
    if (hs && he) {
      final sameDay = s!.year == e!.year && s.month == e.month && s.day == e.day;
      if (sameDay) {
        return TimePhrase656.range(s.hour, s.minute, e.hour, e.minute, lang);
      }
    }
    // Pas de fenêtre même-jour exploitable : l'heure de début (ou de fin).
    final DateTime d = hs ? s! : e!;
    return TimePhrase656.at(d.hour, d.minute, lang);
  }

  /// Construit le label depuis deux DateTime locaux. Affiche l'heure dès
  /// qu'une heure non nulle est présente. Même jour → « 20/06/2026 · de 14 h
  /// à 15 h » (657 : avant « 20/06 14:00 → 15:00 »).
  static String? build(DateTime? s, DateTime? e) {
    if (s != null && e != null) {
      final sameDay = s.year == e.year && s.month == e.month && s.day == e.day;
      if (sameDay) {
        final st = _time(s);
        final et = _time(e);
        if (st.isEmpty && et.isEmpty) return _date(s);
        return '${_date(s)} · ${timePhrase656(s, e)}';
      }
      // 677 — jamais coupé dans une date ; avec des heures, la ligne peut passer avant la flèche.
      return '${noBreak663(_dateWithTime(s))} ${noBreak663('→ ${_dateWithTime(e)}')}';
    }
    if (s != null) return _dateWithTime(s);
    if (e != null) return _dateWithTime(e);
    return null;
  }
}
