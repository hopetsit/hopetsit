// 663 (PAM, lot ACCUEIL — Daniel, 12/12/2026 : « améliorer les alertes de l'accueil ») — RÈGLES PURES.
//
// Cahier de Daniel : « une seule action prioritaire par étape », rien de caché, libellés simples.
// Ce fichier décide, sans aucun appel serveur ni aucun widget :
//   · ce qui ATTEND la personne sur son accueil, dans l'ordre ([ownerWaits663], [providerWaits663]) :
//     le premier élément est LA carte principale, les suivants des lignes compactes ;
//   · le texte de la carte « N gardiens t'ont écrit » ([unreadCardText663]) ;
//   · les nouvelles demandes à montrer au gardien / promeneur, la plus proche dans le temps d'abord
//     ([pickNewRequests663]) et leur créneau, prix, distance ([newRequestView663]).
//
// ORDRE RETENU (une seule table, facile à changer : [OwnerWait663] et [ProviderWait663], dans l'ordre de l'énumération)
// Propriétaire :
//   1. `live`        la prestation se joue maintenant : confirmer la récupération ou le retour, montrer le code
//                    d'un rendez-vous à heure fixe (le code s'ouvre 2 h avant) — quelqu'un attend à la porte ;
//   2. `pay`         payer (ou paiement refusé à refaire) ;
//   3. `priceAnswer` un candidat a répondu à sa proposition de prix ;
//   4. `candidates`  choisir parmi les candidats ;
//   5. `messages`    lire les messages des gardiens et promeneurs ;
//   6. `code`        le code du jour d'un rendez-vous SANS heure (ouvert dès 7 h : pas d'urgence connue) ;
//   7. `offerWait`   rien à faire : il attend la réponse à SA proposition de prix.
// Gardien / promeneur :
//   1. `booking`     un dossier l'attend (code à saisir, retour à signaler, demande directe à accepter) — 661 ;
//   2. `offer`       répondre à un nouveau prix proposé ;
//   3. `accepted`    sa candidature est retenue (le propriétaire paie, on le prévient) ;
//   4. `newRequest`  nouvelle demande près de lui ;
//   5. `messages`    lire les messages des propriétaires.
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/nearby_request_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/provider_distance655.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/suivi661.dart' show pendingOffers661;
import 'package:hopetsit/utils/ux651.dart' show MyApplication651, dateRange651;
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/widgets/cand_banner655.dart'
    show CandTarget657, candidatesTarget657, sortRecent655;

// ─────────────────────────── 1. Qui m'a écrit ───────────────────────────

/// Une personne qui m'a écrit et que je n'ai pas lue (`GET /home663/unread`).
class UnreadWriter663 {
  const UnreadWriter663({
    required this.conversationId,
    required this.otherId,
    required this.otherRole,
    required this.mySide,
    this.name = '',
    this.avatar = '',
    this.unread = 1,
    this.lastAt,
  });

  final String conversationId;
  final String otherId;

  /// 'sitter' | 'walker' | 'owner'.
  final String otherRole;

  /// 'owner' (un gardien / promeneur m'a écrit) | 'provider' (un propriétaire m'a écrit).
  final String mySide;
  final String name;
  final String avatar;
  final int unread;
  final DateTime? lastAt;

  /// Prénom seul (« Paul D. » → « Paul »).
  String get firstName {
    final t = name.trim();
    return t.isEmpty ? '' : t.split(RegExp(r'\s+')).first;
  }

  static UnreadWriter663? tryParse(dynamic j) {
    if (j is! Map) return null;
    final String conv = (j['conversationId'] ?? '').toString().trim();
    final String role = (j['otherRole'] ?? '').toString().trim().toLowerCase();
    final String side = (j['mySide'] ?? '').toString().trim().toLowerCase();
    if (conv.isEmpty) return null;
    if (role != 'sitter' && role != 'walker' && role != 'owner') return null;
    if (side != 'owner' && side != 'provider') return null;
    final dynamic u = j['unread'];
    final int n = u is num ? u.toInt() : int.tryParse('${u ?? ''}') ?? 1;
    return UnreadWriter663(
      conversationId: conv,
      otherId: (j['otherId'] ?? '').toString().trim(),
      otherRole: role,
      mySide: side,
      name: (j['name'] ?? '').toString().trim(),
      avatar: (j['avatar'] ?? '').toString().trim(),
      unread: n < 1 ? 1 : n,
      lastAt: DateTime.tryParse((j['lastAt'] ?? '').toString()),
    );
  }
}

/// Réponse du serveur → personnes non lues (une entrée illisible est ignorée). Pure.
List<UnreadWriter663> parseUnreadWriters663(dynamic res) {
  final dynamic raw = res is Map ? res['items'] : null;
  if (raw is! List) return const <UnreadWriter663>[];
  final out = <UnreadWriter663>[];
  for (final e in raw) {
    final w = UnreadWriter663.tryParse(e);
    if (w != null) out.add(w);
  }
  return out;
}

/// Les personnes à compter pour le profil [role] : accueil propriétaire → les gardiens et promeneurs qui
/// m'ont écrit ; accueil gardien / promeneur → les propriétaires qui m'ont écrit. Pure.
List<UnreadWriter663> unreadFor663(Iterable<UnreadWriter663> all, String role) {
  final bool owner = role != 'sitter' && role != 'walker';
  return all.where((w) => owner ? w.mySide == 'owner' : w.mySide == 'provider').toList();
}

/// Texte de la carte : titre, sous-titre, bouton (clés traduites par [tr]). Pure.
///   · 1 personne : « Paul t'a écrit » (prénom), sinon « Un gardien t'a écrit » ; dessous son rôle et le
///     nombre de messages (« Gardien · 2 messages non lus ») ;
///   · plusieurs : « 2 gardiens… », « 2 promeneurs… », « 3 gardiens et promeneurs… », « 2 propriétaires… » ;
///     dessous les prénoms (3 au plus).
({String title, String sub, String cta}) unreadCardText663(
  List<UnreadWriter663> list, {
  required String Function(String key) tr,
}) {
  if (list.isEmpty) return (title: '', sub: '', cta: '');
  String roleWord(String r) =>
      tr(r == 'walker' ? 'role_walker' : (r == 'owner' ? 'role_owner' : 'role_sitter'));
  String unreadText(int n) =>
      n <= 1 ? tr('acc663_unread_one') : tr('acc663_unread_n').replaceAll('{n}', '$n');
  if (list.length == 1) {
    final w = list.first;
    final String first = w.firstName;
    final String title = first.isNotEmpty
        ? tr('acc663_msg_one').replaceAll('{name}', first)
        : tr(w.otherRole == 'walker'
            ? 'acc663_msg_one_walker'
            : (w.otherRole == 'owner' ? 'acc663_msg_one_owner' : 'acc663_msg_one_sitter'));
    return (
      title: title,
      sub: '${roleWord(w.otherRole)} · ${unreadText(w.unread)}',
      cta: tr('acc663_msg_cta_one'),
    );
  }
  final int n = list.length;
  final bool sitters = list.any((w) => w.otherRole == 'sitter');
  final bool walkers = list.any((w) => w.otherRole == 'walker');
  final bool owners = list.any((w) => w.otherRole == 'owner');
  final String key = (owners && !sitters && !walkers)
      ? 'acc663_msg_n_owners'
      : (sitters && walkers)
          ? 'acc663_msg_n_mixed'
          : (walkers ? 'acc663_msg_n_walkers' : 'acc663_msg_n_sitters');
  final names = <String>[
    for (final w in list)
      if (w.firstName.isNotEmpty) w.firstName,
  ];
  final String sub = names.isEmpty
      ? ''
      : (names.length > 3 ? '${names.take(3).join(', ')}…' : names.join(', '));
  return (
    title: tr(key).replaceAll('{n}', '$n'),
    sub: sub,
    cta: tr('acc663_msg_cta_n'),
  );
}

// ─────────────────────── 2. Ce qui attend le propriétaire ───────────────────────

/// Dans l'ordre de priorité (voir l'en-tête du fichier).
enum OwnerWait663 { live, pay, priceAnswer, candidates, messages, code, offerWait }

class OwnerWaitItem663 {
  const OwnerWaitItem663._(
    this.kind, {
    this.booking,
    this.state,
    this.target,
    this.candidates = const <ApplicationModel>[],
    this.unread = const <UnreadWriter663>[],
  });

  final OwnerWait663 kind;

  /// live / pay / code : le dossier et sa situation.
  final BookingModel? booking;
  final Hub0812State? state;

  /// priceAnswer / candidates / offerWait : la demande et ses candidats en attente.
  final CandTarget657? target;
  final List<ApplicationModel> candidates;

  /// messages : les personnes non lues.
  final List<UnreadWriter663> unread;

  bool get isBooking => booking != null;
  bool get isCandidates => target != null;

  /// Clé stable (tests, clés de widgets).
  String get id {
    if (booking != null) return 'b_${booking!.id}';
    if (target != null) return 'c_${target!.postId}';
    return 'm';
  }
}

/// Rang d'un dossier qui attend le propriétaire. Pure.
OwnerWait663 ownerBookingWait663(BookingModel b, Hub0812State s) {
  switch (s.situation) {
    case Hub0812Situation.toPay:
    case Hub0812Situation.paymentFailed:
      return OwnerWait663.pay;
    case Hub0812Situation.handoverDue:
      // Rendez-vous à heure fixe : le code s'ouvre peu avant l'heure → c'est maintenant.
      // Rendez-vous sans heure : ouvert dès 7 h, aucune heure connue → « code du jour ».
      return b.isDayOnly661 ? OwnerWait663.code : OwnerWait663.live;
    default:
      return OwnerWait663.live;
  }
}

/// Le candidat a répondu à la proposition de prix du propriétaire (accepté / refusé), ou c'est au
/// propriétaire de répondre (contrat 663). Pure.
bool priceAnswered663(ApplicationModel a) {
  final po = a.priceOffer;
  if (po == null) return false;
  if (po.whoActs == 'owner') return true;
  return po.status == 'accepted' || po.status == 'declined';
}

/// Tout ce qui attend le propriétaire, dans l'ordre : le 1er est la carte principale. Pure.
List<OwnerWaitItem663> ownerWaits663({
  required Iterable<BookingModel> bookings,
  Iterable<ApplicationModel> applications = const <ApplicationModel>[],
  List<UnreadWriter663> unread = const <UnreadWriter663>[],
  DateTime? now,
}) {
  final items = <OwnerWaitItem663>[];
  final g = groupHub0812(bookings, isOwner: true, now: now);
  final seen = <String>{};
  for (final b in <BookingModel>[...g.pinned, ...?g.sections[Hub0812Section.todo]]) {
    if (!seen.add(b.id)) continue;
    final s = classifyHub0812(b, isOwner: true, now: now);
    if (!s.needsAction) continue;
    items.add(OwnerWaitItem663._(ownerBookingWait663(b, s), booking: b, state: s));
  }
  final apps = applications.toList();
  final t = candidatesTarget657(apps);
  if (t != null) {
    final list = sortRecent655(
      apps.where((a) => (a.postId ?? '') == t.postId && a.status.toLowerCase().trim() == 'pending'),
    );
    final bool waits =
        list.isNotEmpty && list.every((a) => (a.priceOffer?.status ?? '') == 'pending');
    final OwnerWait663 kind = waits
        ? OwnerWait663.offerWait
        : (list.any(priceAnswered663) ? OwnerWait663.priceAnswer : OwnerWait663.candidates);
    items.add(OwnerWaitItem663._(kind, target: t, candidates: list));
  }
  final mine = unreadFor663(unread, 'owner');
  if (mine.isNotEmpty) items.add(OwnerWaitItem663._(OwnerWait663.messages, unread: mine));
  // Tri STABLE par rang : à rang égal, l'ordre de Réservations (échéance la plus proche d'abord).
  final indexed = items.asMap().entries.toList()
    ..sort((x, y) {
      final c = x.value.kind.index.compareTo(y.value.kind.index);
      return c != 0 ? c : x.key.compareTo(y.key);
    });
  return <OwnerWaitItem663>[for (final e in indexed) e.value];
}

// ─────────────────── 3. Ce qui attend le gardien / promeneur ───────────────────

enum ProviderWait663 { booking, offer, accepted, newRequest, messages }

class ProviderWaitItem663 {
  const ProviderWaitItem663._(
    this.kind, {
    this.booking,
    this.state,
    this.offerApp,
    this.acceptedBy = '',
    this.requests = const <HomeNewRequest663>[],
    this.unread = const <UnreadWriter663>[],
  });

  final ProviderWait663 kind;
  final BookingModel? booking;
  final Hub0812State? state;

  /// offer : la candidature dont le prix attend sa réponse.
  final MyApplication651? offerApp;

  /// accepted : prénom du propriétaire qui l'a retenu ('' si inconnu).
  final String acceptedBy;

  /// newRequest : les nouvelles demandes, la plus proche dans le temps d'abord.
  final List<HomeNewRequest663> requests;
  final List<UnreadWriter663> unread;

  String get id {
    if (booking != null) return 'b_${booking!.id}';
    if (offerApp != null) return 'o_${offerApp!.id}';
    return kind.name;
  }
}

/// 663 (passe AFFICHAGE, G3 du contrôle de ZOE) — « paiement attendu » recoupé avec les réservations.
///
/// [chosen] (postId → prénom) vient de l'état LOCAL de l'accueil (dernière lecture de mes candidatures) ; la
/// carte « À faire », elle, lit la liste des réservations, relue en direct au paiement. Les deux se contredisaient
/// (« Paiement attendu » au-dessus de « saisis le code »). Ici : une candidature retenue dont la réservation est
/// payée, remboursée, annulée, refusée, expirée ou terminée — d'après la liste des réservations [bookings] OU
/// d'après mes candidatures [apps] (la plus fraîche des deux gagne dès qu'elle le dit) — n'attend plus de
/// paiement. Sans information nouvelle, [chosen] est rendu tel quel. Pure.
Map<String, String> chosenStillAwaitingPay663({
  required Map<String, String> chosen,
  Iterable<MyApplication651> apps = const <MyApplication651>[],
  Iterable<BookingModel> bookings = const <BookingModel>[],
}) {
  if (chosen.isEmpty) return chosen;
  const Set<String> closed = <String>{'cancelled', 'refunded', 'completed', 'rejected', 'expired'};
  bool settled(String pay, String status) {
    final String p = pay.toLowerCase().trim();
    return p == 'paid' || p == 'refunded' || p == 'refund' || closed.contains(status.toLowerCase().trim());
  }

  final Map<String, BookingModel> byId = <String, BookingModel>{
    for (final BookingModel b in bookings)
      if (b.id.isNotEmpty) b.id: b,
  };
  final Set<String> done = <String>{};
  for (final MyApplication651 a in apps) {
    if (a.postId.isEmpty || !chosen.containsKey(a.postId)) continue;
    final BookingModel? b = a.bookingId.isEmpty ? null : byId[a.bookingId];
    if (settled(a.bookingPaymentStatus, a.bookingStatus) ||
        (b != null && settled(b.paymentStatus ?? '', b.status))) {
      done.add(a.postId);
    }
  }
  if (done.isEmpty) return chosen;
  return <String, String>{
    for (final MapEntry<String, String> e in chosen.entries)
      if (!done.contains(e.key)) e.key: e.value,
  };
}

/// Tout ce qui attend le gardien / promeneur, dans l'ordre. Pure.
/// [accepted] : « le propriétaire m'a retenu, paiement attendu » (postId → prénom), déjà calculé par l'accueil.
List<ProviderWaitItem663> providerWaits663({
  required Iterable<BookingModel> bookings,
  Iterable<MyApplication651> providerApps = const <MyApplication651>[],
  Map<String, String> accepted = const <String, String>{},
  List<HomeNewRequest663> newRequests = const <HomeNewRequest663>[],
  List<UnreadWriter663> unread = const <UnreadWriter663>[],
  DateTime? now,
}) {
  final items = <ProviderWaitItem663>[];
  final g = groupHub0812(bookings, isOwner: false, now: now);
  final seen = <String>{};
  for (final b in <BookingModel>[...g.pinned, ...?g.sections[Hub0812Section.todo]]) {
    if (!seen.add(b.id)) continue;
    final s = classifyHub0812(b, isOwner: false, now: now);
    if (!s.needsAction) continue;
    items.add(ProviderWaitItem663._(ProviderWait663.booking, booking: b, state: s));
  }
  for (final a in pendingOffers661(providerApps)) {
    items.add(ProviderWaitItem663._(ProviderWait663.offer, offerApp: a));
  }
  if (accepted.isNotEmpty) {
    items.add(ProviderWaitItem663._(ProviderWait663.accepted, acceptedBy: accepted.values.first));
  }
  if (newRequests.isNotEmpty) {
    items.add(ProviderWaitItem663._(ProviderWait663.newRequest, requests: newRequests));
  }
  final mine = unreadFor663(unread, 'sitter');
  if (mine.isNotEmpty) items.add(ProviderWaitItem663._(ProviderWait663.messages, unread: mine));
  return items; // déjà dans l'ordre de l'énumération
}

// ─────────────────────── 4. Nouvelles demandes près de moi ───────────────────────

/// Une ligne de `GET /pawsignals0912/new-requests?hours=24&open=1`.
class NewRequestSignal663 {
  const NewRequestSignal663({required this.postId, this.alertedAt, this.km, this.alerted = true});
  final String postId;
  final DateTime? alertedAt;

  /// Distance vers le point affiché (lignes « demande ouverte à portée » seulement).
  final double? km;

  /// Faux = demande à portée pour laquelle aucune alerte n'est partie.
  final bool alerted;

  static NewRequestSignal663? tryParse(dynamic j) {
    if (j is! Map) return null;
    final String id = (j['postId'] ?? '').toString().trim();
    if (id.isEmpty) return null;
    final dynamic k = j['km'];
    final double? km = k is num ? k.toDouble() : double.tryParse('${k ?? ''}');
    return NewRequestSignal663(
      postId: id,
      alertedAt: DateTime.tryParse((j['alertedAt'] ?? '').toString()),
      km: (km == null || km.isNaN || km < 0) ? null : km,
      alerted: j['alerted'] != false,
    );
  }
}

List<NewRequestSignal663> parseNewRequestSignals663(dynamic res) {
  final dynamic raw = res is Map ? res['requests'] : null;
  if (raw is! List) return const <NewRequestSignal663>[];
  final out = <NewRequestSignal663>[];
  for (final e in raw) {
    final s = NewRequestSignal663.tryParse(e);
    if (s != null) out.add(s);
  }
  return out;
}

/// Une nouvelle demande à montrer sur l'accueil : le signal du serveur + la demande complète (créneau, prix).
class HomeNewRequest663 {
  const HomeNewRequest663({required this.post, required this.signal});
  final PostModel post;
  final NewRequestSignal663 signal;
  String get postId => post.id;
  bool get walking => post.serviceTypes.map((t) => t.toLowerCase()).contains('dog_walking');
}

/// Durée pendant laquelle une demande reste « nouvelle » (même fenêtre que la PawMap).
const Duration kNewRequestFor663 = Duration(hours: 24);

/// 667 — une demande « jour seul » dont le jour est passé (jour du calendrier de [now], sur l'appareil). Pure.
bool dayOnlyPast667(PostModel p, DateTime now) {
  final DateTime? start = p.startDate;
  final String day = p.startDay.isNotEmpty ? p.startDay : (start == null ? '' : ServiceDay650.format(start.toUtc()));
  if (day.isEmpty) return false;
  return day.compareTo(ServiceDay650.format(now)) < 0;
}

/// Les nouvelles demandes à montrer, la plus proche dans le temps d'abord (départ le plus tôt ; une demande
/// sans date passe après, la plus récemment signalée d'abord). Pure.
///   · [signals] : ce que le serveur signale (prévenu, ou ouverte à portée) ;
///   · [posts] : les demandes complètes connues de l'accueil (`/posts/requests`) ;
///   · écartées : déjà postulée ([appliedPostIds]), déjà ouverte sur cet appareil ([openedPostIds], mémoire
///     partagée avec la PawMap), réservée, départ passé, signal de plus de 24 h.
List<HomeNewRequest663> pickNewRequests663({
  required Iterable<NewRequestSignal663> signals,
  required Iterable<PostModel> posts,
  Set<String> appliedPostIds = const <String>{},
  Set<String> openedPostIds = const <String>{},
  required DateTime now,
}) {
  final byId = <String, PostModel>{
    for (final p in posts)
      if (p.id.isNotEmpty) p.id: p,
  };
  final out = <HomeNewRequest663>[];
  final seen = <String>{};
  for (final s in signals) {
    if (!seen.add(s.postId)) continue;
    if (appliedPostIds.contains(s.postId) || openedPostIds.contains(s.postId)) continue;
    final at = s.alertedAt;
    if (at != null && now.difference(at) > kNewRequestFor663) continue;
    final p = byId[s.postId];
    if (p == null || p.isReserved) continue;
    final start = p.startDate;
    // Départ passé : plus rien à proposer (jour seul : on garde tout le jour même).
    if (start != null && !p.isDatesTbd && p.dayOnly != true && start.isBefore(now)) continue;
    // 667 (essai Android, p_87) — jour seul : gardé le jour même SEULEMENT. Avant, rien ne l'écartait :
    // une promenade du 17/12 restait « Nouveau » le 18/12 à 2 h (signal de moins de 24 h, et le serveur
    // la sert encore 30 h après son minuit UTC). Jour du serveur (`startDay`), sinon le jour UTC écrit.
    if (start != null && !p.isDatesTbd && p.dayOnly == true && dayOnlyPast667(p, now)) continue;
    out.add(HomeNewRequest663(post: p, signal: s));
  }
  DateTime? when(HomeNewRequest663 r) => r.post.isDatesTbd ? null : r.post.startDate;
  out.sort((a, b) {
    final wa = when(a), wb = when(b);
    if (wa != null && wb != null) {
      final c = wa.compareTo(wb);
      if (c != 0) return c;
    } else if (wa != null) {
      return -1;
    } else if (wb != null) {
      return 1;
    }
    final aa = a.signal.alertedAt, ab = b.signal.alertedAt;
    if (aa != null && ab != null) return ab.compareTo(aa);
    return 0;
  });
  return out;
}

/// Ce que l'alerte écrit pour une demande. Pure (hors [myPoint], lu par l'appelant).
///   · [lead]  « Départ dans 30 min » quand le départ est dans moins de 12 h, sinon '' ;
///   · [slot]  le créneau, écrit comme partout (utils/slot663.dart) ; '' sans date ;
///   · [price] « 10 € » : le prix annoncé par le propriétaire ; '' s'il n'en a pas donné ;
///   · [distance] « ~4 km » (serveur) ou « 4,5 km » (calcul) ; '' si inconnue.
({bool walking, String lead, String slot, String price, String distance, String city}) newRequestView663(
  HomeNewRequest663 r, {
  required String lang,
  required DateTime now,
  ({double lat, double lng})? myPoint,
}) {
  final PostModel p = r.post;
  // Même règle que la fiche de la PawMap : NearbyRequestPost.slotLabel663 (une seule source du créneau).
  String slot = NearbyRequestPost(
    id: p.id,
    ownerId: p.owner.id,
    ownerName: '',
    ownerAvatar: '',
    body: '',
    serviceTypes: p.serviceTypes,
    serviceLocation: p.serviceLocation ?? '',
    startDate: p.startDate,
    endDate: p.endDate,
    city: p.location?.city ?? '',
    lat: p.location?.lat ?? 0,
    lng: p.location?.lng ?? 0,
    distanceKm: 0,
    createdAt: p.createdAt,
    timeFrom: p.timeFrom,
    timeTo: p.timeTo,
    dateMode: p.dateMode,
    dayOnly: p.dayOnly,
    startDay: p.startDay,
    endDay: p.endDay,
    walkDurationMinutes: p.walkDurationMinutes,
  ).slotLabel663(lang, now: now);
  String lead = '';
  final DateTime? s = p.startDate;
  if (s != null && !p.isDatesTbd && p.dayOnly != true && slot.isNotEmpty) {
    lead = leadText663(placeWallTime663(s), placeWallTime663(now), lang);
  }
  // 665 — garde de plusieurs jours : ses vraies dates (« 16 → 18 déc. »), les
  // mêmes que sur la fiche ; avant, la carte disait « Dates à convenir ».
  if (slot.isEmpty && s != null && !p.isDatesTbd && p.dateMode != 'approx') {
    slot = dateRange651(
      startDate: s.toIso8601String(),
      serviceDay: p.startDay,
      endDate: p.endDate?.toIso8601String(),
      endDay: p.endDay,
      dayOnly: p.dayOnly,
      now: now,
    );
  }
  final String cur = p.budgetCurrency.trim().isNotEmpty ? p.budgetCurrency.trim().toUpperCase() : 'EUR';
  final String price = p.budget > 0 ? CurrencyHelper.formatCompact(cur, p.budget) : '';
  final double? calc = providerKm655(myPoint, p.location?.lat, p.location?.lng);
  String distance = providerKmLabel655(serverKm: p.distanceKm655, calcKm: calc, lang: lang);
  if (distance.isEmpty && r.signal.km != null) distance = approxKm655(r.signal.km!, lang: lang);
  return (
    walking: r.walking,
    lead: lead,
    slot: slot,
    price: price,
    distance: distance,
    city: (p.location?.city ?? '').trim(),
  );
}

// ─────────────────────── 5. Rayon par défaut de l'accueil prestataire ───────────────────────

/// Rayon de l'alerte « nouvelle demande » (`ALERT_RADIUS_KM` du serveur : 100 km, décision de Daniel du 12/12).
const double kAlertRadiusKm663 = 100.0;

/// Rayon par défaut de la liste « Autour de moi » : celui de l'alerte, pour que toute demande dont la
/// personne a été prévenue soit dans la liste — jamais au-delà de la limite de candidature en vigueur
/// ([applyMaxKm], donnée par le serveur). Un rayon CHOISI par la personne n'est pas touché (c'est
/// `HomeRadiusPrefs.resolve` qui le rend en premier). Pure.
double defaultProviderRadiusKm663(double applyMaxKm) =>
    applyMaxKm > 0 && applyMaxKm < kAlertRadiusKm663 ? applyMaxKm : kAlertRadiusKm663;
