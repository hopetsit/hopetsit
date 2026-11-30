/// 650f (PAM, 30/11/2026 — contrôle de ZOE, ordre de BOB) — LE JOUR D'UN
/// SERVICE EST LE JOUR DU LIEU DE LA GARDE, de la candidature à l'accord.
///
/// Avant : l'app envoyait à la candidature le jour UTC du début. Une promenade
/// « 15 décembre, 19 h » à Dallas (= 16 décembre, 01:00 UTC) partait donc avec
/// le jour « 16 », et un début à 18 h pile (= minuit UTC) était pris pour un
/// « jour seul » du 16. Les deux villes de la pub (Dallas, Seattle) étaient
/// touchées tous les soirs.
///
/// Règle unique, sans décalage d'affichage :
///   · un jour est une CHAÎNE « AAAA-MM-JJ » (aucun fuseau, aucune conversion) ;
///   · demande « jour seul » (dates à minuit UTC écrites par le serveur) : le
///     jour est celui que le serveur a écrit (champs UTC) ;
///   · demande avec une vraie heure : le jour est celui de l'heure locale du
///     début (le téléphone de celui qui publie / postule est sur place) ;
///   · quand le serveur rend le jour (`startDay`, `serviceDay`…), il prime.
///
/// Tout est pur (testable dans n'importe quel fuseau).
class ServiceDay650 {
  ServiceDay650._();

  static final RegExp _re = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$');

  /// « AAAA-MM-JJ » des champs année / mois / jour de [d], tels quels.
  static String format(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  /// Jour lu d'une chaîne stricte « AAAA-MM-JJ » → `DateTime(a, m, j)` (date
  /// du calendrier, sans fuseau). Null si absent, vide ou mal formé.
  static DateTime? parse(Object? raw) {
    if (raw is! String) return null;
    final m = _re.firstMatch(raw.trim());
    if (m == null) return null;
    final y = int.parse(m.group(1)!);
    final mo = int.parse(m.group(2)!);
    final d = int.parse(m.group(3)!);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    final out = DateTime(y, mo, d);
    // « 2026-02-31 » glisserait au 3 mars : refusé.
    if (out.month != mo || out.day != d) return null;
    return out;
  }

  /// Chaîne propre (« AAAA-MM-JJ ») ou '' si [raw] n'en est pas une.
  static String clean(Object? raw) {
    final d = parse(raw);
    return d == null ? '' : format(d);
  }

  /// `true` / `false` / null (inconnu) d'un champ JSON `dayOnly`.
  static bool? flag(Object? raw) {
    if (raw is bool) return raw;
    if (raw is String) {
      final s = raw.trim().toLowerCase();
      if (s == 'true') return true;
      if (s == 'false') return false;
    }
    return null;
  }

  /// Minuit UTC pile ?
  static bool isMidnightUtc(DateTime d) {
    final u = d.toUtc();
    return u.hour == 0 && u.minute == 0 && u.second == 0 && u.millisecond == 0 && u.microsecond == 0;
  }

  /// Jour du calendrier de [inst] : champs UTC si [bare] (jour seul écrit par
  /// le serveur), heure locale sinon. Null si [inst] est null.
  static DateTime? dayOf(DateTime? inst, {required bool bare}) {
    if (inst == null) return null;
    if (bare) {
      final u = inst.toUtc();
      return DateTime(u.year, u.month, u.day);
    }
    final l = inst.toLocal();
    return DateTime(l.year, l.month, l.day);
  }

  /// JOUR À AFFICHER d'un service.
  ///   1. [day] (« AAAA-MM-JJ » rendu par le serveur) s'il existe ;
  ///   2. sinon [dayOnly] dit par le serveur : true = champs UTC, false =
  ///      heure locale (même à minuit UTC pile : 18 h à Dallas) ;
  ///   3. sinon la déduction d'avant : minuit UTC pile = jour seul.
  /// Null si rien n'est lisible.
  static DateTime? shown({String? day, DateTime? inst, bool? dayOnly}) {
    final d = parse(day);
    if (d != null) return d;
    if (inst == null) return null;
    final bare = dayOnly ?? isMidnightUtc(inst);
    return dayOf(inst, bare: bare);
  }

  /// « AAAA-MM-JJ » d'une date CHOISIE dans l'app : une date locale donne
  /// son jour local ; une date déjà écrite en jour seul (`DateTime.utc` à
  /// minuit pile, comme la feuille des dates) donne ses champs UTC. Pure.
  static String dayOfPicked(DateTime d) {
    if (d.isUtc && isMidnightUtc(d)) return format(d);
    return format(d.toLocal());
  }

  /// Minuit UTC du jour [day] : l'écriture d'un « jour seul » que le serveur
  /// et toutes les apps installées savent déjà lire.
  static String isoMidnightUtc(DateTime day) => '${format(day)}T00:00:00.000Z';

  /// Ce que l'app envoie avec une candidature.
  ///   · [start] / [end] : instants de la demande ;
  ///   · [bare] : la demande est un « jour seul » ;
  ///   · [startDay] / [endDay] : jours rendus par le serveur (priment) ;
  ///   · [now] : repli quand la demande n'a aucune date.
  static ServiceDayFields650 forApplication({
    DateTime? start,
    DateTime? end,
    required bool bare,
    String startDay = '',
    String endDay = '',
    DateTime? now,
  }) {
    final hasDates = start != null || end != null;
    final s = parse(startDay) ??
        dayOf(start, bare: bare) ??
        (start == null ? parse(endDay) ?? dayOf(end, bare: bare) : null) ??
        dayOf(now ?? DateTime.now(), bare: false)!;
    final e = end == null ? null : (parse(endDay) ?? dayOf(end, bare: bare));
    return ServiceDayFields650(
      serviceDate: isoMidnightUtc(s),
      serviceDay: format(s),
      endDay: e == null ? null : format(e),
      dayOnly: hasDates ? bare : null,
    );
  }
}

/// Champs « jour » d'une candidature (voir [ServiceDay650.forApplication]).
class ServiceDayFields650 {
  const ServiceDayFields650({
    required this.serviceDate,
    required this.serviceDay,
    this.endDay,
    this.dayOnly,
  });

  /// Champ historique : minuit UTC de [serviceDay].
  final String serviceDate;

  /// « AAAA-MM-JJ » du début, au lieu de la garde.
  final String serviceDay;

  /// « AAAA-MM-JJ » de la fin (null si la demande n'a pas de fin).
  final String? endDay;

  /// true = jour seul, false = vraie heure, null = demande sans date.
  final bool? dayOnly;
}
