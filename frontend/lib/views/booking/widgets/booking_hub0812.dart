// 08/12 (lot A, cahier « Opetit » §2-§3) — « Réservations » devient le point
// de suivi unique des 3 rôles.
//
// Ce fichier est la LOGIQUE PURE (aucun widget) : il range chaque réservation
// dans UNE seule section pour le rôle qui regarde, dit quelle est la situation
// (« À payer », « Tu attends la réponse de… », « Promenade en cours »…), à
// quelle étape de la progression elle se trouve (Demande → Réservation →
// Promenade → Terminée) et si la personne doit agir (badge de l'onglet).
//
// Il ne fait QUE lire ce que le serveur renvoie déjà (status, paymentStatus,
// confirmationStatus, handover, timeline, dates) avec les mêmes règles que la
// carte de service (`widgets/service_confirmation_card.dart`) : aucune règle
// métier n'est inventée ici.
//
// 664 (Daniel, 13/12 — cahier §4) — la page montre TROIS vues (Rendez-vous,
// Demandes, Historique : [Hub664View], [groupHub664]). Les 4 sections
// ci-dessous restent la règle « qui doit agir ? », lue aussi par l'accueil
// (carte « À faire », suivi) : une seule logique pour les deux écrans.
// « Aujourd'hui », « demain » et « la date est passée » se jugent au FUSEAU DU
// LIEU de la prestation ([hubPlaceOffset664]), pas à celui du téléphone.
//
// Règles de rangement (§2) :
//   · « En cours » (animal récupéré, retour pas encore confirmé) : carte
//     ÉPINGLÉE en haut de la section affichée, une seule fois dans la vue ;
//   · « À faire » : la personne connectée doit agir ;
//   · « En attente » : elle attend une décision, un paiement de l'autre ou
//     une confirmation ;
//   · « À venir » : service payé et confirmé, jusqu'à son exécution ;
//   · « Historique » : terminé, annulé, refusé, remboursé, expiré.
// Échéances les plus proches d'abord ; l'historique, le plus récent d'abord.
import '../../../models/booking_model.dart';
import '../../../utils/service_day650.dart';

/// Les 4 sections d'un dossier : qui doit agir ? (Les onglets de la page sont
/// les 3 vues de [Hub664View].)
enum Hub0812Section { todo, waiting, upcoming, history }

/// Étape de la progression courte affichée dans la fiche.
enum Hub0812Stage { request, booking, service, done }

/// Situation lisible d'un dossier (le texte dépend ensuite du rôle).
enum Hub0812Situation {
  /// Demande envoyée au gardien / promeneur, pas encore acceptée.
  requestPending,

  /// Acceptée : le propriétaire doit payer.
  toPay,

  /// Paiement refusé par le prestataire de paiement.
  paymentFailed,

  /// Payée, le moment de la remise n'est pas encore venu.
  confirmed,

  /// Payée, c'est le moment de la remise (code).
  handoverDue,

  /// Le prestataire a déclaré « animal récupéré », le propriétaire confirme.
  pickupToConfirm,

  /// L'animal est avec le prestataire.
  inProgress,

  /// Retour signalé par le prestataire, à confirmer par le propriétaire.
  returnToConfirm,

  /// Le propriétaire a signalé un problème (paiement bloqué).
  disputed,

  /// Service terminé (retour confirmé).
  done,

  cancelled,
  rejected,
  refunded,

  /// Annulée, remboursement pas encore abouti (`paymentStatus = refund`).
  refundPending,

  /// Jamais payée et la date est passée.
  expired,
}

/// Résultat du classement d'une réservation pour un rôle.
class Hub0812State {
  final Hub0812Section section;
  final Hub0812Situation situation;
  final Hub0812Stage stage;

  /// Carte « En cours » épinglée en haut de la section affichée.
  final bool pinned;

  /// La personne connectée doit agir (compte dans le badge de l'onglet).
  final bool needsAction;

  /// Échéance utilisée pour le tri (début prévu, sinon date du dossier).
  final DateTime? due;

  const Hub0812State({
    required this.section,
    required this.situation,
    required this.stage,
    required this.pinned,
    required this.needsAction,
    required this.due,
  });
}

/// Fenêtre d'action de la remise : le serveur accepte le code à partir de
/// 2 h avant l'heure prévue (`e0812_too_early`). Même valeur ici.
const Duration kHub0812HandoverWindow = Duration(hours: 2);

/// Le retour devient l'action du prestataire 30 min avant la fin prévue
/// (même seuil que le rappel « rendu dans 30 min » de la carte de service).
const Duration kHub0812ReturnWindow = Duration(minutes: 30);

String _low(String? s) => (s ?? '').trim().toLowerCase();

bool _timelineHas(BookingModel b, String step) {
  for (final e in b.timeline) {
    if (e.step == step && e.at != null) return true;
  }
  return false;
}

/// 661 — moment où le code de remise devient utilisable (heure locale) :
/// `handoverOpensAt661` du serveur ; sinon, rendez-vous sans heure = dès le
/// début du jour même (11/12 : une remise matinale n'est jamais refusée) ; sinon début prévu − 2 h. null = inconnu (pas de date).
DateTime? hub0812CodeOpensAt(BookingModel b) {
  final fromServer = b.handoverOpensAt;
  if (fromServer != null) return fromServer;
  final DateTime? start = hubStart664(b);
  if (start == null) return null;
  if (b.isDayOnly661) {
    // Jour choisi (calendrier), dès 0 h, heure du téléphone.
    final known = b.serviceDay.trim();
    final m = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$').firstMatch(known);
    if (m != null) {
      return DateTime(int.parse(m.group(1)!), int.parse(m.group(2)!),
          int.parse(m.group(3)!));
    }
    // Jour « nu » à minuit UTC : ses champs année / mois / jour SONT le jour
    // choisi (le passer en heure locale le décalerait la veille aux USA).
    return DateTime(start.year, start.month, start.day);
  }
  return start.subtract(kHub0812HandoverWindow);
}

// ───────────────────── 664 — l'heure du LIEU de la prestation ─────────────────────

/// Décalage horaire (UTC+x) du lieu de la prestation, déduit de ce que le
/// serveur envoie déjà ; null = inconnu → l'heure du téléphone (cas normal :
/// les deux personnes sont dans la même ville).
///
///   · rendez-vous « jour seul » : le serveur ouvre le code à 0 h AU LIEU le
///     jour choisi ; jour choisi à 0 h − instant d'ouverture = décalage ;
///   · rendez-vous avec une heure : le code s'ouvre 2 h avant le début ; heure
///     écrite au lieu (« 20:00 » le 15) − instant du début = décalage.
/// Un résultat impossible (hors UTC−12 … UTC+14, pas un quart d'heure) ou
/// douteux (ancien dossier daté à minuit UTC) est ignoré. Pure.
Duration? hubPlaceOffset664(BookingModel b) {
  final DateTime? opens = DateTime.tryParse((b.handoverOpensAt661 ?? '').trim())?.toUtc();
  if (opens == null) return null;
  final DateTime? day = ServiceDay650.parse(b.serviceDay) ?? _bareDay664(b);
  if (day == null) return null;
  final Duration off;
  if (b.isDayOnly661) {
    off = DateTime.utc(day.year, day.month, day.day).difference(opens);
  } else {
    final t = BookingModel.slotTime0812(b.timeSlot);
    if (t == null) return null;
    final DateTime start = opens.add(kHub0812HandoverWindow);
    // « 2026-12-20T00:00Z » + « 10:00 » : date sans heure d'un ancien dossier,
    // pas un vrai instant.
    if (start.hour == 0 && start.minute == 0 && start.day == day.day) return null;
    off = DateTime.utc(day.year, day.month, day.day, t.$1, t.$2).difference(start);
  }
  final int m = off.inMinutes;
  if (m < -12 * 60 || m > 14 * 60 || m % 15 != 0) return null;
  return off;
}

/// Jour « nu » d'un dossier (minuit UTC = le jour choisi), null si la date
/// porte une vraie heure ou n'est pas lisible.
DateTime? _bareDay664(BookingModel b) {
  final d = DateTime.tryParse(b.date.trim());
  if (d == null) return null;
  final bool bare = b.isDayOnly661 || !d.isUtc || ServiceDay650.isMidnightUtc(d);
  return bare ? DateTime(d.year, d.month, d.day) : null;
}

/// Instant → heure « au mur » du lieu (année … minute ; aucun fuseau attaché).
/// Sans décalage connu : l'heure du téléphone. Pure.
DateTime hubWallAt664(DateTime instant, Duration? offset) {
  final DateTime w = offset == null ? instant.toLocal() : instant.toUtc().add(offset);
  return DateTime(w.year, w.month, w.day, w.hour, w.minute, w.second);
}

/// « Maintenant », à l'heure du lieu de la prestation.
DateTime hubPlaceNow664(BookingModel b, {DateTime? now}) =>
    hubWallAt664(now ?? DateTime.now(), hubPlaceOffset664(b));

/// Début prévu, à l'heure du lieu : le JOUR rendu par le serveur
/// (`serviceDay`) et l'heure du créneau. Une promenade du 15 à 19 h à Dallas
/// (= le 16 à 1 h UTC) reste le 15. Sans `serviceDay` (dossier ancien) : le
/// jour de l'instant au lieu, sinon [BookingModel.plannedStart] comme avant.
DateTime? hubStart664(BookingModel b) {
  final t = BookingModel.slotTime0812(b.timeSlot);
  final DateTime? inst = DateTime.tryParse(b.date.trim());
  final bool realInstant =
      inst != null && inst.isUtc && !b.isDayOnly661 && !ServiceDay650.isMidnightUtc(inst);
  final DateTime? day = ServiceDay650.parse(b.serviceDay) ??
      (realInstant ? ServiceDay650.dayOf(inst, bare: false) : null);
  if (day == null) return b.plannedStart;
  if (t != null) return DateTime(day.year, day.month, day.day, t.$1, t.$2);
  // Créneau sans heure (« Toute la journée ») mais vrai instant de début.
  if (!realInstant) return day;
  final DateTime w = hubWallAt664(inst, hubPlaceOffset664(b));
  return DateTime(day.year, day.month, day.day, w.hour, w.minute);
}

/// Jour du calendrier du rendez-vous, au lieu de la prestation (minuit, sans
/// heure) ; null = date inconnue.
DateTime? hubServiceDay664(BookingModel b) {
  final DateTime? d = ServiceDay650.parse(b.serviceDay) ?? _bareDay664(b) ?? hub0812Due(b);
  return d == null ? null : DateTime(d.year, d.month, d.day);
}

/// Dernier jour du rendez-vous (le même que le début pour un seul jour).
DateTime? hubEndDay664(BookingModel b) {
  final DateTime? start = hubServiceDay664(b);
  DateTime? end = ServiceDay650.parse(b.endDay);
  if (end == null) {
    final e = DateTime.tryParse((b.endDate ?? '').trim());
    if (e != null) {
      final DateTime w = b.isDayOnly661 || ServiceDay650.isMidnightUtc(e)
          ? e.toUtc()
          : hubWallAt664(e, hubPlaceOffset664(b));
      end = DateTime(w.year, w.month, w.day);
    }
  }
  if (end == null) return start;
  if (start != null && end.isBefore(start)) return start;
  return end;
}

/// Jours entre aujourd'hui AU LIEU et le rendez-vous : 0 = aujourd'hui, 1 =
/// demain, négatif = passé ; null = date inconnue.
int? hubDaysAway664(BookingModel b, {DateTime? now}) {
  final DateTime? day = hubServiceDay664(b);
  if (day == null) return null;
  return _dayDiff664(hubPlaceNow664(b, now: now), day);
}

int _dayDiff664(DateTime a, DateTime b) => DateTime.utc(b.year, b.month, b.day)
    .difference(DateTime.utc(a.year, a.month, a.day))
    .inDays;

/// Un rendez-vous payé dont la remise n'a jamais été enregistrée quitte
/// « Rendez-vous » ce nombre de jours après sa fin (le serveur clôt tout seul
/// les dossiers normaux 48 h après la fin).
const int kHub664StaleDays = 3;

/// Une demande sans date lisible et jamais payée est rangée après ce délai.
const int kHub664UndatedDays = 30;

/// Début prévu (local), sinon la date brute du dossier.
DateTime? hub0812Due(BookingModel b) {
  final p = hubStart664(b);
  if (p != null) return p;
  final d = DateTime.tryParse(b.date.trim());
  return d?.toLocal();
}

/// Moment de référence de l'historique (le plus récent d'abord).
DateTime? _historyAt(BookingModel b) {
  for (final s in <String?>[b.cancelledAt, b.serviceEndedAt]) {
    final d = DateTime.tryParse((s ?? '').trim());
    if (d != null) return d.toLocal();
  }
  return hub0812Due(b) ?? DateTime.tryParse(b.updatedAt)?.toLocal();
}

/// Classe une réservation pour [isOwner] (propriétaire) ou un prestataire.
/// [now] est injectable pour les tests. Pure.
Hub0812State classifyHub0812(
  BookingModel b, {
  required bool isOwner,
  DateTime? now,
}) {
  final DateTime t = now ?? DateTime.now();
  final String st = _low(b.status);
  final String pay = _low(b.paymentStatus);
  final String conf = b.confirmationStatus.isEmpty ? 'none' : b.confirmationStatus;
  final DateTime? due = hub0812Due(b);

  Hub0812State make(
    Hub0812Section section,
    Hub0812Situation situation,
    Hub0812Stage stage, {
    bool pinned = false,
    bool needsAction = false,
    DateTime? at,
  }) =>
      Hub0812State(
        section: section,
        situation: situation,
        stage: stage,
        pinned: pinned,
        needsAction: needsAction,
        due: at ?? due,
      );

  Hub0812State history(Hub0812Situation s, Hub0812Stage stage) =>
      make(Hub0812Section.history, s, stage, at: _historyAt(b));

  // ── Clôturés ───────────────────────────────────────────────────────────
  if (st == 'refunded' || pay == 'refunded') {
    return history(Hub0812Situation.refunded, Hub0812Stage.booking);
  }
  if (st == 'cancelled' || st == 'canceled') {
    return history(
      pay == 'refund' ? Hub0812Situation.refundPending : Hub0812Situation.cancelled,
      Hub0812Stage.booking,
    );
  }
  if (st == 'rejected' || st == 'refused' || st == 'declined') {
    return history(Hub0812Situation.rejected, Hub0812Stage.request);
  }
  if (st == 'expired') {
    return history(Hub0812Situation.expired, Hub0812Stage.request);
  }
  // 664 — un ancien dossier « terminé » sans état de paiement (champ absent)
  // reste TERMINÉ : il passait pour « date passée sans paiement ».
  if (st == 'completed') {
    return history(Hub0812Situation.done, Hub0812Stage.done);
  }

  final bool paid = pay == 'paid' || st == 'paid';

  if (paid) {
    if (conf == 'confirmed') {
      return history(Hub0812Situation.done, Hub0812Stage.done);
    }
    if (conf == 'disputed') {
      return make(Hub0812Section.waiting, Hub0812Situation.disputed,
          Hub0812Stage.service);
    }
    final h = b.handover;
    final bool pickedUp = (h?.pickedUp ?? false) ||
        _timelineHas(b, 'picked_up') ||
        (b.serviceStartedAt ?? '').isNotEmpty ||
        conf == 'in_progress' ||
        conf == 'awaiting_confirmation';
    final bool pickupConfirmed =
        (h?.pickupConfirmed ?? false) || _timelineHas(b, 'pickup_confirmed');
    final bool returned = (h?.returned ?? false) ||
        _timelineHas(b, 'returned') ||
        (b.serviceEndedAt ?? '').isNotEmpty ||
        conf == 'awaiting_confirmation';
    final bool returnConfirmed =
        (h?.returnConfirmed ?? false) || _timelineHas(b, 'return_confirmed');

    if (returned && returnConfirmed) {
      return history(Hub0812Situation.done, Hub0812Stage.done);
    }
    if (returned) {
      // Retour signalé : le propriétaire confirme, le prestataire attend.
      return make(
        isOwner ? Hub0812Section.todo : Hub0812Section.waiting,
        Hub0812Situation.returnToConfirm,
        Hub0812Stage.service,
        pinned: true,
        needsAction: isOwner,
      );
    }
    if (pickedUp) {
      if (isOwner) {
        // Le bouton « Confirmer la récupération » n'existe que si le serveur
        // renvoie l'objet `handover` (même règle que la carte de service).
        final bool ownerMustConfirm = h != null && !pickupConfirmed;
        return make(
          ownerMustConfirm ? Hub0812Section.todo : Hub0812Section.upcoming,
          ownerMustConfirm
              ? Hub0812Situation.pickupToConfirm
              : Hub0812Situation.inProgress,
          Hub0812Stage.service,
          pinned: true,
          needsAction: ownerMustConfirm,
        );
      }
      final bool returnDue = _returnDue664(b, t);
      return make(
        returnDue ? Hub0812Section.todo : Hub0812Section.upcoming,
        Hub0812Situation.inProgress,
        Hub0812Stage.service,
        pinned: true,
        needsAction: returnDue,
      );
    }
    // 664 — ancien dossier payé dont la remise n'a jamais été enregistrée :
    // rangé dans l'historique, plus « saisis le code » des mois après.
    final DateTime? last = hubEndDay664(b);
    if (last != null &&
        _dayDiff664(last, hubPlaceNow664(b, now: t)) > kHub664StaleDays) {
      return history(Hub0812Situation.confirmed, Hub0812Stage.booking);
    }
    // Payée, pas encore récupérée.
    // 661 — l'heure d'ouverture du code donnée par le serveur fait foi
    // (rendez-vous sans heure : 7 h locale le jour même, jamais la veille).
    final DateTime? opens = hub0812CodeOpensAt(b);
    final bool windowOpen = opens == null || !t.isBefore(opens);
    // Côté propriétaire, l'action « Afficher le code » n'existe que si le
    // serveur lui a envoyé le code.
    final bool canAct =
        windowOpen && (!isOwner || (b.handoverCode ?? '').isNotEmpty);
    return make(
      canAct ? Hub0812Section.todo : Hub0812Section.upcoming,
      canAct ? Hub0812Situation.handoverDue : Hub0812Situation.confirmed,
      Hub0812Stage.booking,
      needsAction: canAct,
    );
  }

  // ── Pas encore payée ──────────────────────────────────────────────────
  // Jamais payée et le jour du début est passé : dossier expiré.
  // 664 — « passé » se juge au calendrier du LIEU ; sans date lisible, un
  // dossier vieux de plus de 30 jours est rangé aussi.
  final int? away = hubDaysAway664(b, now: t);
  if (away != null ? away < 0 : _undatedOld664(b, t)) {
    return history(Hub0812Situation.expired, Hub0812Stage.request);
  }
  if (st == 'pending') {
    return make(
      isOwner ? Hub0812Section.waiting : Hub0812Section.todo,
      Hub0812Situation.requestPending,
      Hub0812Stage.request,
      needsAction: !isOwner,
    );
  }
  if (pay == 'failed' || st == 'payment_failed') {
    return make(
      isOwner ? Hub0812Section.todo : Hub0812Section.waiting,
      Hub0812Situation.paymentFailed,
      Hub0812Stage.booking,
      needsAction: isOwner,
    );
  }
  if (st == 'agreed' || st == 'accepted' || st == 'confirmed') {
    return make(
      isOwner ? Hub0812Section.todo : Hub0812Section.waiting,
      Hub0812Situation.toPay,
      Hub0812Stage.booking,
      needsAction: isOwner,
    );
  }
  // Statut inconnu : on le garde visible, sans action, côté « En attente ».
  return make(Hub0812Section.waiting, Hub0812Situation.requestPending,
      Hub0812Stage.request);
}

/// Sans date lisible : dossier créé (sinon modifié) il y a trop longtemps ?
bool _undatedOld664(BookingModel b, DateTime now) {
  final DateTime? at =
      DateTime.tryParse(b.createdAt.trim()) ?? DateTime.tryParse(b.updatedAt.trim());
  return at != null && now.difference(at) > const Duration(days: kHub664UndatedDays);
}

/// Le retour est-il l'action du prestataire maintenant ? 30 min avant la fin
/// prévue. Rendez-vous sans heure (664) : la fin est celle du serveur
/// (`rdvDay661`) — durée de la promenade depuis la remise, sinon 22 h au lieu
/// le dernier jour — au lieu de « tout de suite après la remise ».
bool _returnDue664(BookingModel b, DateTime now) {
  if (b.isDayOnly661) {
    final int? minutes = b.duration;
    final DateTime? picked = DateTime.tryParse(
        (b.handover?.pickupProviderAt ?? b.serviceStartedAt ?? '').trim());
    if (minutes != null && minutes > 0 && minutes < 12 * 60 && picked != null) {
      return !now.isBefore(picked.add(Duration(minutes: minutes)).subtract(kHub0812ReturnWindow));
    }
    final DateTime? last = hubEndDay664(b);
    if (last != null) {
      final DateTime close = DateTime(last.year, last.month, last.day, 22);
      return !hubPlaceNow664(b, now: now).isBefore(close.subtract(kHub0812ReturnWindow));
    }
  }
  final DateTime? end = b.plannedEnd;
  return end == null || !now.isBefore(end.subtract(kHub0812ReturnWindow));
}

/// Dossiers rangés : [pinned] = cartes « En cours » (une seule fois dans la
/// vue, en haut de la section affichée) ; [sections] = les 4 listes, triées.
class Hub0812Groups {
  final List<BookingModel> pinned;
  final Map<Hub0812Section, List<BookingModel>> sections;
  final int todoCount;
  const Hub0812Groups(this.pinned, this.sections, this.todoCount);

  /// Nombre de cartes de l'onglet (hors cartes épinglées).
  int count(Hub0812Section s) => sections[s]?.length ?? 0;
}

int _cmpAsc(DateTime? a, DateTime? b) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a.compareTo(b);
}

/// Range toute la liste. Un dossier n'apparaît qu'une fois. Pure.
Hub0812Groups groupHub0812(
  Iterable<BookingModel> list, {
  required bool isOwner,
  DateTime? now,
}) {
  final pinned = <MapEntry<BookingModel, Hub0812State>>[];
  final buckets = <Hub0812Section, List<MapEntry<BookingModel, Hub0812State>>>{
    for (final s in Hub0812Section.values) s: <MapEntry<BookingModel, Hub0812State>>[],
  };
  final seen = <String>{};
  int todo = 0;
  for (final b in list) {
    final key = b.id.isNotEmpty ? b.id : identityHashCode(b).toString();
    if (!seen.add(key)) continue;
    final s = classifyHub0812(b, isOwner: isOwner, now: now);
    if (s.needsAction) todo++;
    if (s.pinned) {
      pinned.add(MapEntry(b, s));
    } else {
      buckets[s.section]!.add(MapEntry(b, s));
    }
  }
  pinned.sort((a, b) => _cmpAsc(a.value.due, b.value.due));
  for (final e in buckets.entries) {
    if (e.key == Hub0812Section.history) {
      e.value.sort((a, b) => _cmpAsc(b.value.due, a.value.due));
    } else {
      e.value.sort((a, b) => _cmpAsc(a.value.due, b.value.due));
    }
  }
  return Hub0812Groups(
    pinned.map((e) => e.key).toList(),
    {for (final e in buckets.entries) e.key: e.value.map((x) => x.key).toList()},
    todo,
  );
}

/// Badge de l'onglet Réservations : dossiers où la personne doit agir. Pure.
int hubTodoCount0812(
  Iterable<BookingModel> list, {
  required bool isOwner,
  DateTime? now,
}) {
  final seen = <String>{};
  int n = 0;
  for (final b in list) {
    final key = b.id.isNotEmpty ? b.id : identityHashCode(b).toString();
    if (!seen.add(key)) continue;
    if (classifyHub0812(b, isOwner: isOwner, now: now).needsAction) n++;
  }
  return n;
}

// ─────────────────────── 664 — les 3 vues de la page ───────────────────────

/// Les 3 vues de la page Réservations (ordre des onglets). « Rendez-vous »
/// s'ouvre TOUJOURS en premier.
enum Hub664View { meetings, requests, history }

/// Vue d'un dossier. Une offre acceptée mais PAS PAYÉE est une demande, jamais
/// un rendez-vous. Pure.
Hub664View hubViewOf664(Hub0812State s) {
  if (s.section == Hub0812Section.history) return Hub664View.history;
  switch (s.situation) {
    case Hub0812Situation.requestPending:
    case Hub0812Situation.toPay:
    case Hub0812Situation.paymentFailed:
      return Hub664View.requests;
    default:
      return Hub664View.meetings;
  }
}

/// Réservations d'une personne, rangées pour la page. Chaque dossier n'y est
/// qu'une fois.
class Hub664Groups {
  /// « Rendez-vous » : missions en cours (et problème signalé), en haut.
  final List<BookingModel> ongoing;

  /// « Rendez-vous » : réservations payées à venir, la plus proche d'abord.
  final List<BookingModel> upcoming;

  /// « Demandes » : à toi d'agir, puis ce qui attend l'autre personne.
  final List<BookingModel> requestsTodo;
  final List<BookingModel> requestsWaiting;

  /// « Historique » : le plus récent d'abord.
  final List<BookingModel> history;

  /// Réservations où la personne doit agir MAINTENANT, toutes vues
  /// confondues : le jour J d'abord (rendez-vous), puis les demandes.
  final List<BookingModel> todo;

  const Hub664Groups({
    this.ongoing = const <BookingModel>[],
    this.upcoming = const <BookingModel>[],
    this.requestsTodo = const <BookingModel>[],
    this.requestsWaiting = const <BookingModel>[],
    this.history = const <BookingModel>[],
    this.todo = const <BookingModel>[],
  });

  bool get noMeeting => ongoing.isEmpty && upcoming.isEmpty;
}

/// Range toute la liste dans les 3 vues. Pure.
Hub664Groups groupHub664(
  Iterable<BookingModel> list, {
  required bool isOwner,
  DateTime? now,
}) {
  final ongoing = <MapEntry<BookingModel, Hub0812State>>[];
  final upcoming = <MapEntry<BookingModel, Hub0812State>>[];
  final todo = <MapEntry<BookingModel, Hub0812State>>[];
  final waiting = <MapEntry<BookingModel, Hub0812State>>[];
  final history = <MapEntry<BookingModel, Hub0812State>>[];
  final seen = <String>{};
  for (final b in list) {
    final key = b.id.isNotEmpty ? b.id : identityHashCode(b).toString();
    if (!seen.add(key)) continue;
    final s = classifyHub0812(b, isOwner: isOwner, now: now);
    final e = MapEntry<BookingModel, Hub0812State>(b, s);
    switch (hubViewOf664(s)) {
      case Hub664View.history:
        history.add(e);
      case Hub664View.requests:
        (s.needsAction ? todo : waiting).add(e);
      case Hub664View.meetings:
        (s.pinned || s.situation == Hub0812Situation.disputed ? ongoing : upcoming).add(e);
    }
  }
  int asc(MapEntry<BookingModel, Hub0812State> a, MapEntry<BookingModel, Hub0812State> b) =>
      _cmpAsc(a.value.due, b.value.due);
  for (final l in <List<MapEntry<BookingModel, Hub0812State>>>[ongoing, upcoming, todo, waiting]) {
    l.sort(asc);
  }
  history.sort((a, b) => _cmpAsc(b.value.due, a.value.due));
  List<BookingModel> only(List<MapEntry<BookingModel, Hub0812State>> l) =>
      l.map((e) => e.key).toList();
  return Hub664Groups(
    ongoing: only(ongoing),
    upcoming: only(upcoming),
    requestsTodo: only(todo),
    requestsWaiting: only(waiting),
    history: only(history),
    todo: <BookingModel>[
      for (final e in <MapEntry<BookingModel, Hub0812State>>[...ongoing, ...upcoming, ...todo])
        if (e.value.needsAction) e.key,
    ],
  );
}
