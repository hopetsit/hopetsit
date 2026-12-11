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

/// Les 4 sections de la page Réservations (ordre des onglets).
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
  final DateTime? start = b.plannedStart;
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

/// Début prévu (local), sinon la date brute du dossier.
DateTime? hub0812Due(BookingModel b) {
  final p = b.plannedStart;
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
  if (st == 'cancelled') {
    return history(
      pay == 'refund' ? Hub0812Situation.refundPending : Hub0812Situation.cancelled,
      Hub0812Stage.booking,
    );
  }
  if (st == 'rejected') {
    return history(Hub0812Situation.rejected, Hub0812Stage.request);
  }

  final bool paid = pay == 'paid' || st == 'paid';

  if (paid) {
    if (conf == 'confirmed' || st == 'completed') {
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
      final DateTime? end = b.plannedEnd;
      final bool returnDue =
          end == null || !t.isBefore(end.subtract(kHub0812ReturnWindow));
      return make(
        returnDue ? Hub0812Section.todo : Hub0812Section.upcoming,
        Hub0812Situation.inProgress,
        Hub0812Stage.service,
        pinned: true,
        needsAction: returnDue,
      );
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
  if (due != null) {
    final DateTime today = DateTime(t.year, t.month, t.day);
    final DateTime startDay = DateTime(due.year, due.month, due.day);
    if (startDay.isBefore(today)) {
      return history(Hub0812Situation.expired, Hub0812Stage.request);
    }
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
  if (st == 'completed') {
    return history(Hub0812Situation.done, Hub0812Stage.done);
  }
  // Statut inconnu : on le garde visible, sans action, côté « En attente ».
  return make(Hub0812Section.waiting, Hub0812Situation.requestPending,
      Hub0812Stage.request);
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

/// Section à ouvrir par défaut : la première qui contient quelque chose,
/// dans l'ordre À faire → En attente → À venir → Historique.
Hub0812Section hubDefaultSection0812(Hub0812Groups g) {
  // ZOE 658 : si une action attend (badge « À faire » > 0, y compris une carte
  // « En cours » épinglée), on ouvre « À faire » — sinon l'app s'ouvrait sur
  // « À venir » alors que l'onglet « À faire » affichait 1.
  if (g.todoCount > 0 || g.count(Hub0812Section.todo) > 0) {
    return Hub0812Section.todo;
  }
  // 661 (Daniel 11/12) — rien à faire : le rendez-vous payé (« À venir »)
  // passe avant ce qui attend l'autre personne (« En attente »).
  for (final s in const <Hub0812Section>[
    Hub0812Section.upcoming,
    Hub0812Section.waiting,
    Hub0812Section.history,
  ]) {
    if (g.count(s) > 0) return s;
  }
  return Hub0812Section.todo;
}
