// 655 (PAM, 05/12/2026) — bandeau d'accueil du propriétaire « Nouvelle
// candidature », refait sur capture de Daniel : le titre dit le fait utile
// (« 6 gardiens ont répondu »), une sous-ligne (animal · dates, puis « dès
// 120 € · le plus proche à 2 km »), une pile de visages des derniers
// candidats à la place de l'icône et du « +5 », un bouton pleine largeur sur
// une ligne (« Voir mes 6 candidats »), et — si le serveur le donne —
// « 12 gardiens prévenus » (champ `reach0512` de GET /posts/my, audit ZOE P1
// n°5). Rien de faux quand le champ manque.

import 'package:hopetsit/widgets/todo_card661.dart' show candStillUseful676;
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';

const Color kSitterBlue655 = Color(0xFF2B6AFD);
const Color kWalkerGreen655 = Color(0xFF078A3C);

/// Portée d'une demande du propriétaire (GET /posts/my → `reach0512`).
class OwnerReach655 {
  final String postId;
  /// `null` = le serveur n'a rien dit : on n'affiche rien.
  final int? notified;
  final int? candidates;
  final int? pending;
  final bool walking;
  final double? lat;
  final double? lng;
  /// Demande encore en ligne (ouverte, pas fermée).
  final bool open;

  const OwnerReach655({
    required this.postId,
    this.notified,
    this.candidates,
    this.pending,
    this.walking = false,
    this.lat,
    this.lng,
    this.open = true,
  });

  bool get known => notified != null;

  /// Lecture d'une demande de GET /posts/my. Pure.
  static OwnerReach655? fromPost(Map<String, dynamic> j) {
    final id = (j['id'] ?? j['_id'] ?? '').toString();
    if (id.isEmpty) return null;
    if ((j['postType'] ?? 'request').toString() != 'request') return null;
    int? n(dynamic v) => v is num ? v.toInt() : int.tryParse('${v ?? ''}');
    final r = j['reach0512'];
    final types = (j['serviceTypes'] is List)
        ? (j['serviceTypes'] as List).map((e) => '$e'.toLowerCase()).toList()
        : const <String>[];
    final loc = j['location'];
    double? d(dynamic v) => v is num ? v.toDouble() : double.tryParse('${v ?? ''}');
    return OwnerReach655(
      postId: id,
      notified: r is Map ? n(r['notified']) : null,
      candidates: r is Map ? n(r['candidates']) : null,
      pending: r is Map ? n(r['pending']) : null,
      walking: types.isNotEmpty && types.every((t) => t == 'dog_walking'),
      lat: loc is Map ? d(loc['lat']) : null,
      lng: loc is Map ? d(loc['lng']) : null,
      // 676 (ZOE) — garde ou promenade finie : plus « en ligne », même si le serveur la garde encore 48 h (même règle que ses
      // candidats, [candStillUseful676]).
      // 677 — « dates à prévoir » : jamais finie, comme le serveur.
      open: (j['status'] ?? 'open').toString() != 'closed' &&
          ('${j['dateMode'] ?? ''}'.toLowerCase() == 'tbd' || candStillUseful676(ApplicationModel.fromJson(<String, dynamic>{
            for (final String k in const <String>['startDate', 'endDate', 'endDay', 'serviceDate', 'serviceDay', 'dayOnly']) k: j[k],
          }))),
    );
  }
}

/// Demandes du propriétaire connues (clé = id de la demande). Rempli par
/// [loadOwnerReach655] ; lu par le bandeau et la ligne du haut de l'accueil.
final RxMap<String, OwnerReach655> ownerReach655 = <String, OwnerReach655>{}.obs;

/// Vrai une fois GET /posts/my lu au moins une fois (sinon : on ne sait pas).
final RxBool ownerReachLoaded655 = false.obs;

/// 676 (ZOE) — toutes mes demandes LUES sont-elles finies ou fermées ? Pas encore lues, ou aucune : faux (on ne cache jamais
/// une carte sur une ignorance). Pure.
bool allRequestsOver676(Map<String, OwnerReach655> reach, {required bool loaded}) =>
    loaded && reach.isNotEmpty && !reach.values.any((OwnerReach655 r) => r.open);

/// 655 (lot 8, BOB) — `reachSummary655` à la racine de GET /posts/my :
/// demandes OUVERTES, personnes prévenues comptées une seule fois.
class OwnerReachSummary655 {
  final int requests;
  final int notified;
  final int candidates;
  final int pending;
  final String? latestPostId;
  const OwnerReachSummary655({
    required this.requests,
    required this.notified,
    required this.candidates,
    required this.pending,
    this.latestPostId,
  });

  /// null si le champ est absent ou illisible (ancien serveur).
  static OwnerReachSummary655? tryParse(dynamic j) {
    if (j is! Map) return null;
    int? n(dynamic v) => v is num ? v.toInt() : int.tryParse('${v ?? ''}');
    final req = n(j['requests']);
    final no = n(j['notified']);
    final c = n(j['candidates']);
    if (req == null || no == null || c == null) return null;
    final l = j['latestPostId'];
    return OwnerReachSummary655(
      requests: req,
      notified: no,
      candidates: c,
      pending: n(j['pending']) ?? 0,
      latestPostId: (l == null || '$l'.isEmpty) ? null : '$l',
    );
  }
}

/// Résumé du serveur ; null = champ absent → comportement d'avant.
final Rxn<OwnerReachSummary655> ownerReachSummary655 = Rxn<OwnerReachSummary655>();

/// Remplaçable en test.
Future<dynamic> Function() fetchMyPosts655 = () async {
  final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();
  return api.get('/posts/my', requiresAuth: true);
};

Future<void> loadOwnerReach655() async {
  try {
    final res = await fetchMyPosts655();
    final list = (res is Map && res['posts'] is List) ? res['posts'] as List : const [];
    final out = <String, OwnerReach655>{};
    for (final j in list) {
      if (j is! Map) continue;
      final r = OwnerReach655.fromPost(Map<String, dynamic>.from(j));
      if (r != null) out[r.postId] = r;
    }
    ownerReach655.assignAll(out);
    ownerReachSummary655.value =
        res is Map ? OwnerReachSummary655.tryParse(res['reachSummary655']) : null;
    ownerReachLoaded655.value = true;
  } catch (e) {
    debugPrint('[655] reach : $e');
  }
}

String _first655(ApplicationModel a) {
  final n = a.sitter.name.trim();
  if (n.isEmpty) return (a.providerRole == 'walker' ? 'role_walker' : 'role_sitter').tr;
  return n.split(RegExp(r'\s+')).first;
}

/// Candidatures en attente, la plus récente d'abord. Pure.
List<ApplicationModel> sortRecent655(Iterable<ApplicationModel> pending) {
  final l = pending.toList();
  DateTime t(ApplicationModel a) =>
      DateTime.tryParse(a.createdAt) ?? DateTime.fromMillisecondsSinceEpoch(0);
  l.sort((a, b) => t(b).compareTo(t(a)));
  return l;
}

/// 655 (PAM) — le bandeau parle d'UNE demande : celle du candidat le plus
/// récent. Avant, il additionnait les candidats de toutes les demandes
/// (« Voir mes 7 candidats ») puis ouvrait la feuille d'une seule (1 candidat).
/// Entrée triée du plus récent au plus ancien ; sans postId : inchangée. Pure.
List<ApplicationModel> topPostOnly655(List<ApplicationModel> recent) {
  if (recent.isEmpty) return recent;
  final pid = recent.first.postId ?? '';
  if (pid.isEmpty) return recent;
  return recent.where((a) => (a.postId ?? '') == pid).toList();
}

/// « 6 gardiens ont répondu » / « Zoé a répondu » / « 6 réponses ». Pure.
String candBannerTitle655(List<ApplicationModel> pending) {
  if (pending.isEmpty) return '';
  if (pending.length == 1) {
    return 'cand655_bn_one'.tr.replaceAll('{name}', _first655(pending.first));
  }
  final walkers = pending.where((a) => a.providerRole == 'walker').length;
  final key = walkers == 0
      ? 'cand655_bn_sitters'
      : (walkers == pending.length ? 'cand655_bn_walkers' : 'cand655_bn_mixed');
  return key.tr.replaceAll('{n}', '${pending.length}');
}

/// « Voir mes 6 candidats » / « Voir sa candidature ». Pure.
String candBannerCta655(int n) =>
    n <= 1 ? 'cand655_bn_cta_one'.tr : 'cand655_bn_cta'.tr.replaceAll('{n}', '$n');

/// Animal et dates, une seule fois (« Rex · 25 → 28 déc. »). Pure.
String candBannerWhat655(ApplicationModel a, {DateTime? now}) {
  // 663 (FINITIONS, vu par BOB) — une demande d'un jour AVEC heure montre son créneau (« Rex · Aujourd'hui ·
  // 18 h 25–19 h 25 »), plus seulement le jour (« Rex · 12 déc. »). Sans vraie heure, ou sur plusieurs jours : les dates.
  final slot = candSlot663(a, now: now);
  if (slot.isNotEmpty) {
    return <String>[a.petName.trim(), slot].where((s) => s.isNotEmpty).join(' · ');
  }
  final dates = dateRange651(
    startDate: a.startDate,
    serviceDate: a.serviceDate,
    serviceDay: a.serviceDay,
    endDate: a.endDate,
    endDay: a.endDay,
    dayOnly: a.dayOnly,
  );
  return <String>[a.petName.trim(), dates].where((s) => s.isNotEmpty).join(' · ');
}

/// 663 (FINITIONS) — créneau court d'une candidature (instants recopiés de la demande), '' sans vraie heure. Pure.
String candSlot663(ApplicationModel a, {DateTime? now, String? lang}) {
  final raw = (a.startDate ?? '').trim();
  final s = DateTime.tryParse(raw);
  if (s == null) return '';
  return slotShort663(
    startDate: s,
    endDate: DateTime.tryParse((a.endDate ?? '').trim()),
    dayOnly: a.dayOnly,
    startDay: a.serviceDay,
    rawStart: raw,
    now: now,
    lang: lang ?? Get.locale?.languageCode ?? 'fr',
  );
}

/// Ce qui aide à choisir : « dès 120 € · le plus proche à 2 km » ; chaque
/// morceau seulement s'il est connu (prix total réel, position réelle). Pure.
String candBannerHelp655(List<ApplicationModel> pending, Map<String, OwnerReach655> reach) {
  double? best;
  String cur = 'EUR';
  int? km;
  for (final a in pending) {
    final t = candidateTotalValue644(a);
    if (t != null && t > 0 && !applicationIsStale620(a) && !applicationIsIndicative620(a)) {
      if (best == null || t < best) {
        best = t;
        cur = candidateCurrency644(a);
      }
    }
    final r = reach[a.postId ?? ''];
    final k = candidateKmOf655(a, r?.lat, r?.lng); // 655 — chiffre du serveur d'abord
    if (k != null && (km == null || k < km)) km = k;
  }
  final parts = <String>[
    if (best != null)
      // Lot 8 (ZOE P2 n°9) — un seul candidat : SON prix exact, pas « dès ».
      pending.length == 1
          ? CurrencyHelper.formatCompact(cur, best)
          : 'cand655_bn_from'.tr.replaceAll('{price}', CurrencyHelper.formatCompact(cur, best)), // 667 — « dès » = le vrai prix le plus bas (100,80 €, jamais 101 €)
    if (km != null)
      Units657.text((pending.length == 1 ? 'cand655_bn_at' : 'cand655_bn_nearest').tr.replaceAll('{km}', '~${km < 1 ? 1 : km}')), // lot 9 : position floutée → « ~ »
  ];
  return parts.join(' · ');
}

/// « 12 gardiens prévenus » — '' si le serveur ne l'a pas dit (ou 0). Pure.
String reachText655(OwnerReach655? r) {
  final n = r?.notified;
  if (r == null || n == null || n <= 0) return '';
  final key = r.walking
      ? (n == 1 ? 'cand655_reach_walker1' : 'cand655_reach_walkers')
      : (n == 1 ? 'cand655_reach_sitter1' : 'cand655_reach_sitters');
  return key.tr.replaceAll('{n}', '$n');
}

/// Ligne du haut de l'accueil quand une demande est en ligne :
/// « 12 gardiens prévenus · 6 candidats ». '' si on ne sait pas (champ absent)
/// — jamais « 0 prévenu », jamais « seront prévenus » à côté d'une demande
/// en ligne. `null` = aucune demande en ligne : l'écran garde sa phrase. Pure.
String? heroReachLine655(Map<String, OwnerReach655> reach,
    {required bool loaded, OwnerReachSummary655? summary}) {
  if (!loaded) return null;
  final open = reach.values.where((r) => r.open).toList();
  // 655 (lot 8, BOB) — le résumé du serveur fait foi quand il est là :
  // demandes ouvertes seulement, prévenus sans double compte.
  if (summary != null) {
    if (summary.requests <= 0) return null;
    final walking = open.isNotEmpty && open.every((r) => r.walking);
    final reachTxt = reachText655(
        OwnerReach655(postId: '', notified: summary.notified, walking: walking));
    final n = summary.candidates;
    final c = n <= 0
        ? 'cand655_hero_cand0'.tr
        : (n == 1 ? 'cand655_hero_cand1'.tr : 'cand655_hero_cands'.tr.replaceAll('{n}', '$n'));
    final tail = summary.requests > 1
        ? 'cand655_hero_multi'.tr.replaceAll('{c}', c).replaceAll('{k}', '${summary.requests}')
        : c;
    // Personne de prévenu (ou pas encore compté) : jamais « 0 prévenu »,
    // seulement les candidats — et rien du tout s'il n'y en a pas non plus.
    if (reachTxt.isEmpty) return n > 0 ? tail : '';
    return '$reachTxt · $tail';
  }
  if (open.isEmpty) return null;
  final known = open.where((r) => r.known).toList();
  if (known.isEmpty) return '';
  // 655 (lot 8, BOB) — plusieurs demandes ouvertes : la ligne le DIT
  // (« 7 candidats sur tes 2 demandes ») au lieu d'additionner sans le dire
  // des gardiens et des promeneurs sous le seul mot « gardiens ».
  if (known.length > 1) {
    final n = known.fold<int>(0, (a, r) => a + (r.candidates ?? 0));
    final c = n == 0
        ? 'cand655_hero_cand0'.tr
        : (n == 1 ? 'cand655_hero_cand1'.tr : 'cand655_hero_cands'.tr.replaceAll('{n}', '$n'));
    return 'cand655_hero_multi'.tr.replaceAll('{c}', c).replaceAll('{k}', '${known.length}');
  }
  int notified = 0, cands = 0;
  bool walking = true;
  for (final r in known) {
    notified += r.notified ?? 0;
    cands += r.candidates ?? 0;
    walking = walking && r.walking;
  }
  final reachTxt = reachText655(OwnerReach655(postId: '', notified: notified, walking: walking));
  if (reachTxt.isEmpty) return '';
  final c = cands == 0
      ? 'cand655_hero_cand0'.tr
      : (cands == 1 ? 'cand655_hero_cand1'.tr : 'cand655_hero_cands'.tr.replaceAll('{n}', '$cands'));
  return '$reachTxt · $c';
}

/// Pile de 3 visages (photo, sinon initiale sur la couleur du rôle), « +N »
/// sur la pile s'il y en a plus, point « nouveau » en haut à droite.
class CandFaces655 extends StatelessWidget {
  final List<ApplicationModel> apps;
  final Color ring;
  final Color tone;
  final Animation<double>? pulse;

  /// 667 — carte « À faire » : visages de 40, anneau de la couleur du rôle.
  final bool big667;
  const CandFaces655(
      {super.key, required this.apps, required this.ring, required this.tone, this.pulse, this.big667 = false});

  @override
  Widget build(BuildContext context) {
    final shown = apps.take(3).toList();
    final extra = apps.length - shown.length;
    final double d = big667 ? 40 : 34.w;
    final double step = big667 ? 28 : 22.w;
    final count = shown.length + (extra > 0 ? 1 : 0);
    final double width = d + step * (count - 1);
    final children = <Widget>[];
    for (var i = 0; i < shown.length; i++) {
      children.add(Positioned(left: step * i, child: _Face655(app: shown[i], size: d, ring: ring, big667: big667)));
    }
    if (extra > 0) {
      children.add(Positioned(
        left: step * shown.length,
        child: Container(
          key: const Key('cand655_faces_extra'),
          width: d,
          height: d,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: D667.tint(context, tone), // 668 — teinte franche, plus de gris chaud
            shape: BoxShape.circle,
            border: Border.all(color: ring, width: 2),
          ),
          child: PoppinsText(
            text: '+$extra',
            fontSize: 12,
            fontWeight: FontWeight.w800,
            color: D667.onTint(context, tone),
          ),
        ),
      ));
    }
    if (pulse != null) {
      children.add(Positioned(
        right: -2,
        top: -2,
        child: ActionPulseDot(animation: pulse!, color: tone, ringColor: ring),
      ));
    }
    return SizedBox(
      key: const Key('cand655_faces'),
      width: width,
      height: d,
      child: Stack(clipBehavior: Clip.none, children: children),
    );
  }
}

class _Face655 extends StatelessWidget {
  final ApplicationModel app;
  final double size;
  final Color ring;
  final bool big667;
  const _Face655({required this.app, required this.size, required this.ring, this.big667 = false});

  @override
  Widget build(BuildContext context) {
    final Color role = app.providerRole == 'walker' ? kWalkerGreen655 : kSitterBlue655;
    final String first = _first655(app);
    final Widget initial = Container(
      alignment: Alignment.center,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: AppColors.gradientFor(role).colors,
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Text(
        first.isEmpty ? '?' : first.characters.first.toUpperCase(),
        style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 14.sp, height: 1),
      ),
    );
    final url = app.sitter.avatar.url.trim();
    return Container(
      key: Key('cand655_face_${app.id}'),
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: big667 ? role : ring, width: big667 ? 3 : 2),
        boxShadow: big667
            ? null
            : [BoxShadow(color: AppColors.shadow(0.10), blurRadius: 4, offset: const Offset(0, 1))],
      ),
      child: ClipOval(
        child: url.startsWith('http')
            ? Image.network(url, fit: BoxFit.cover, errorBuilder: (_, __, ___) => initial)
            : initial,
      ),
    );
  }
}

/// 655 — sous-titre du bandeau « Tu as choisi Nora ! » : « Rex · 25 → 28 déc. »
/// (toute la garde, plus « 25 déc. 2026 » seul) ; [held] = prénom à mettre
/// devant pour « payer plus tard ». Pure.
String ownerPaySubtitle655(BookingModel b, {String held = ''}) {
  // 663 (ZOE G2) — promenade à heure précise : « Rex · Aujourd'hui · 23 h–0 h », jamais « 12 → 13 déc. ».
  final walk663 = walkSlotOfBooking663(b);
  final dates = walk663.isNotEmpty ? walk663 : dateRange651(
    startDate: b.date,
    serviceDay: b.serviceDay,
    endDate: b.endDate,
    endDay: b.endDay,
    dayOnly: b.dayOnly,
  );
  return <String>[held.trim(), bookingPetNames655(b), dates].where((s) => s.isNotEmpty).join(' · ');
}

/// ZOE 655 (06/12) — tous les animaux de la réservation : « Mia et Lou »
/// (et non « Mia » seul). Repli sur `petName` quand la liste est vide.
String bookingPetNames655(BookingModel b) {
  final names = b.pets
      .map((p) => p.petName.trim())
      .where((n) => n.isNotEmpty)
      .toList();
  if (names.isEmpty) return b.petName.trim();
  if (names.length == 1) return names.first;
  if (names.length == 2) {
    return 'lot10_two'.tr.replaceAll('{a}', names[0]).replaceAll('{b}', names[1]);
  }
  if (names.length == 3) {
    return 'lot10_three'.tr
        .replaceAll('{a}', names[0])
        .replaceAll('{b}', names[1])
        .replaceAll('{c}', names[2]);
  }
  return 'lot10_more'.tr
      .replaceAll('{a}', names[0])
      .replaceAll('{b}', names[1])
      .replaceAll('{n}', '${names.length - 2}');
}

// ---------------------------------------------------------------------------
// 657 (raccord 10, ZOE — mesures 656 au simulateur) : un bandeau de paiement
// (« Paiement effectué ! », « à payer », service, avis) prenait la place du
// bandeau des candidats, et la ligne « 5 candidats sur tes 2 demandes » ne
// réagissait pas à l'appui : le propriétaire qui avait payé une demande ne
// pouvait plus atteindre les candidats de ses AUTRES demandes. Le bandeau de
// paiement reste, l'accès aux candidats s'ajoute dessous, et la ligne ouvre
// la feuille des candidats.
// ---------------------------------------------------------------------------

/// Demande vers laquelle ouvrir la feuille des candidats.
class CandTarget657 {
  final String postId;
  /// Candidat mis en avant dans la feuille (le plus récent) ; null = aucun.
  final String? highlightId;
  /// Candidats en attente sur CETTE demande (0 = inconnu).
  final int count;
  final bool walker;
  const CandTarget657({
    required this.postId,
    this.highlightId,
    this.count = 0,
    this.walker = false,
  });
}

bool _chosen657(ApplicationModel a) {
  final s = a.status.toLowerCase().trim();
  return s == 'accepted' || s == 'agreed';
}

/// Demande à ouvrir : celle du candidat en attente le plus récent, parmi les
/// demandes où personne n'est encore choisi (les autres candidats d'une
/// demande déjà réservée restent « en attente » côté serveur, siblings1011).
/// `freeOnly: false` : à défaut, une demande déjà réservée, puis
/// [fallbackPostId] (résumé du serveur). null = rien à ouvrir. Pure.
CandTarget657? candidatesTarget657(
  Iterable<ApplicationModel> apps, {
  Set<String> skipIds = const <String>{},
  bool freeOnly = true,
  String? fallbackPostId,
}) {
  final all = apps.toList();
  final chosenPosts = <String>{
    for (final a in all)
      if (_chosen657(a) && (a.postId ?? '').isNotEmpty) a.postId!,
  };
  final pending = all
      .where((a) =>
          a.status.toLowerCase().trim() == 'pending' &&
          !skipIds.contains(a.id) &&
          (a.postId ?? '').isNotEmpty)
      .toList();
  final free = pending.where((a) => !chosenPosts.contains(a.postId)).toList();
  final pool = free.isNotEmpty
      ? free
      : (freeOnly ? const <ApplicationModel>[] : pending);
  if (pool.isNotEmpty) {
    final recent = topPostOnly655(sortRecent655(pool));
    final top = recent.first;
    return CandTarget657(
      postId: top.postId!,
      highlightId: top.id,
      count: recent.length,
      walker: recent.every((a) => a.providerRole == 'walker'),
    );
  }
  final f = (fallbackPostId ?? '').trim();
  if (!freeOnly && f.isNotEmpty) return CandTarget657(postId: f);
  return null;
}

/// La ligne du haut annonce-t-elle au moins un candidat ? Pure.
bool heroReachHasCandidates657(
  Map<String, OwnerReach655> reach, {
  OwnerReachSummary655? summary,
}) {
  if (summary != null) return summary.requests > 0 && summary.candidates > 0;
  return reach.values.any((r) => r.open && (r.candidates ?? 0) > 0);
}

/// Ouvre la feuille des candidats ([target] sinon la meilleure demande
/// connue) ; rien de connu → « Mes annonces ».
void openOwnerCandidates657(BuildContext context, {CandTarget657? target}) {
  final t = target ??
      candidatesTarget657(
        Get.isRegistered<ApplicationsController>()
            ? Get.find<ApplicationsController>().applications.toList()
            : const <ApplicationModel>[],
        freeOnly: false,
        fallbackPostId: ownerReachSummary655.value?.latestPostId,
      );
  if (t == null) {
    Get.to(() => const MyPostsScreen());
    return;
  }
  PostCandidatesSheet.show(
    context: context,
    postId: t.postId,
    highlightApplicationId: t.highlightId,
  );
}
