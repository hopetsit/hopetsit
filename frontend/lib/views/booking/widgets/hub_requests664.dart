// 664 (Daniel, 13/12 — cahier §4) — ce qui attend la personne dans
// Réservations, au-delà des réservations elles-mêmes :
//
//   · [hubCandGroups664] : les candidats reçus par le propriétaire, une ligne
//     par demande (« Choisir un candidat »), avec la même règle que l'accueil
//     (`candidatesTarget657`) ; une demande dont la date est passée n'est plus
//     une action ;
//   · [hubSentApps664] : les candidatures envoyées par le gardien / promeneur
//     qui attendent encore le propriétaire ;
//   · [hubActions664] : TOUT ce qui demande un geste maintenant, le jour J
//     d'abord — c'est ce que comptent l'accès « Action requise » et les
//     onglets ; [hubOwnerActionCount664] donne le même nombre au badge du bas.
//     Un rendez-vous futur déjà confirmé n'y est jamais.
//
// Aucune route nouvelle : `GET /bookings/my`, `GET /applications/my`,
// `GET /posts/my`, déjà lues par l'app.
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/slot663.dart' show dayDiff663;
import 'package:hopetsit/utils/slot_display663.dart' show offerTodoSub663;
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/cand_banner655.dart'
    show
        CandFaces655,
        CandTarget657,
        OwnerReach655,
        candBannerHelp655,
        candBannerWhat655,
        candidatesTarget657,
        ownerReach655,
        sortRecent655;
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/todo_card661.dart' show ownerWaitsOfferAnswer661;
import 'package:hopetsit/widgets/ui661.dart';

// ───────────────────────────── données (pures) ─────────────────────────────

/// Les candidats en attente d'UNE demande du propriétaire.
class HubCandGroup664 {
  final CandTarget657 target;

  /// Du plus récent au plus ancien.
  final List<ApplicationModel> apps;

  /// Vrai : le propriétaire a proposé un prix, il attend la réponse.
  final bool waits;
  const HubCandGroup664(this.target, this.apps, {required this.waits});

  String get petName => apps.isEmpty ? '' : apps.first.petName.trim();
}

/// Dernier jour d'une candidature (fin sinon début), null = dates à prévoir.
DateTime? _lastDay664(ApplicationModel a) =>
    ServiceDay650.shown(day: a.endDay, inst: DateTime.tryParse(a.endDate ?? ''), dayOnly: a.dayOnly) ??
    ServiceDay650.shown(
        day: a.serviceDay,
        inst: DateTime.tryParse(a.startDate ?? a.serviceDate ?? ''),
        dayOnly: a.dayOnly);

/// Demandes du propriétaire où des candidats attendent, une entrée par
/// demande, la plus récemment répondue d'abord. Écartées : les demandes où
/// quelqu'un est déjà choisi, et celles dont la date est passée. Pure.
List<HubCandGroup664> hubCandGroups664(Iterable<ApplicationModel> applications, {DateTime? now}) {
  final DateTime today = now ?? DateTime.now();
  final byPost = <String, List<ApplicationModel>>{};
  for (final a in sortRecent655(applications)) {
    final id = (a.postId ?? '').trim();
    if (id.isNotEmpty) (byPost[id] ??= <ApplicationModel>[]).add(a);
  }
  final out = <HubCandGroup664>[];
  for (final list in byPost.values) {
    final t = candidatesTarget657(list);
    if (t == null) continue;
    final pending =
        list.where((a) => a.status.toLowerCase().trim() == 'pending').toList();
    final DateTime? last = _lastDay664(pending.first);
    if (last != null && dayDiff663(today, last) < 0) continue;
    out.add(HubCandGroup664(t, pending, waits: ownerWaitsOfferAnswer661(pending)));
  }
  return out;
}

/// Candidatures envoyées qui attendent le propriétaire. Celles qui attendent
/// UNE RÉPONSE du prestataire (prix proposé) sont des actions, pas ici ;
/// celles dont la réservation est déjà dans la liste non plus. Pure.
List<MyApplication651> hubSentApps664(
  Iterable<MyApplication651> apps,
  Iterable<BookingModel> bookings,
) {
  final known = <String>{for (final b in bookings) b.id};
  return apps.where((a) {
    if (a.bookingId.isNotEmpty && known.contains(a.bookingId)) return false;
    switch (provStep661(a)) {
      case ProvStep661.sent:
      case ProvStep661.offerAccepted:
      case ProvStep661.offerDeclined:
      case ProvStep661.otherChosen:
      case ProvStep661.awaitingPayment:
        return true;
      default:
        return false;
    }
  }).toList();
}

enum HubActionKind664 { booking, offer, candidates }

/// Un geste attendu MAINTENANT de la personne connectée.
class HubAction664 {
  final HubActionKind664 kind;

  /// « Payer pour confirmer », « Choisir un candidat »…
  final String label;

  /// « Rex · Lucas » (de quel dossier il s'agit).
  final String about;

  /// Vue où se trouve la carte de ce dossier.
  final Hub664View view;
  final BookingModel? booking;
  final MyApplication651? offer;
  final HubCandGroup664? group;

  const HubAction664(this.kind, this.label, this.about, this.view,
      {this.booking, this.offer, this.group});
}

/// Tout ce qui attend un geste, dans l'ordre : le jour J (rendez-vous), puis
/// payer / répondre, puis un prix à répondre ou un candidat à choisir. Pure.
List<HubAction664> hubActions664({
  required bool isOwner,
  required Hub664Groups groups,
  List<MyApplication651> offers = const <MyApplication651>[],
  List<HubCandGroup664> candidates = const <HubCandGroup664>[],
  DateTime? now,
}) {
  String about(String pet, String who) =>
      <String>[pet, who].where((x) => x.trim().isNotEmpty && x != '—').join(' · ');
  return <HubAction664>[
    for (final b in groups.todo)
      () {
        final s = classifyHub0812(b, isOwner: isOwner, now: now);
        return HubAction664(
          HubActionKind664.booking,
          hubActionLabel664(b, s, isOwner: isOwner),
          about(hubPetName0812(b), hubFirstName0812(isOwner ? b.sitter.name : b.owner.name)),
          hubViewOf664(s),
          booking: b,
        );
      }(),
    for (final a in offers)
      HubAction664(HubActionKind664.offer, 'suivi661_answer_cta'.tr,
          about(a.petName, a.ownerFirstName), Hub664View.requests,
          offer: a),
    for (final g in candidates)
      if (!g.waits)
        HubAction664(
            HubActionKind664.candidates, 'resa664_a_choose'.tr, g.petName, Hub664View.requests,
            group: g),
  ];
}

/// Badge de l'onglet du bas côté PROPRIÉTAIRE : réservations qui attendent un
/// geste + demandes où un candidat est à choisir. (Côté prestataire :
/// `providerTodoCount661`, déjà réservations + prix à répondre.) Pure.
int hubOwnerActionCount664(
  Iterable<BookingModel> bookings,
  Iterable<ApplicationModel> applications, {
  DateTime? now,
}) =>
    hubTodoCount0812(bookings, isOwner: true, now: now) +
    hubCandGroups664(applications, now: now).where((g) => !g.waits).length;

// ───────────────────────────── widgets ─────────────────────────────

/// Accès « Action requise » en haut de « Rendez-vous » : n'existe que s'il y a
/// quelque chose à faire. Une seule action : son nom et son dossier ;
/// plusieurs : leur nombre et leurs noms.
class HubActionAccess664 extends StatelessWidget {
  const HubActionAccess664({super.key, required this.actions, required this.onTap});
  final List<HubAction664> actions;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    if (actions.isEmpty) return const SizedBox.shrink();
    final bool d = U661.dark(context);
    final Color bg = d ? U661.todoBgDark : U661.todoBgLight;
    final Color fg = d ? U661.todoFgDark : U661.todoFgLight;
    final bool one = actions.length == 1;
    final String title = one
        ? 'resa664_action_one'.tr
        : 'resa664_action_many'.tr.replaceAll('{n}', '${actions.length}');
    final labels = <String>{for (final a in actions) a.label}.toList();
    final String sub = one
        ? <String>[actions.first.label, actions.first.about].where((x) => x.isNotEmpty).join(' · ')
        : labels.join(' · ');
    final BorderRadius r = BorderRadius.circular(U661.rCard);
    return Semantics(
      button: true,
      label: '$title. $sub',
      excludeSemantics: true,
      child: Material(
        color: bg,
        borderRadius: r,
        child: InkWell(
          borderRadius: r,
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 60),
            padding: const EdgeInsets.fromLTRB(16, 12, 10, 12),
            decoration: BoxDecoration(
              borderRadius: r,
              border: Border.all(color: fg.withValues(alpha: 0.45)),
            ),
            child: Row(
              children: <Widget>[
                Icon(Icons.bolt_rounded, size: 24, color: fg),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(title,
                          key: const ValueKey<String>('resa664_action_title'),
                          style: T661.bodyStrong(context, color: fg).copyWith(fontSize: 16)),
                      const SizedBox(height: 2),
                      Text(sub,
                          key: const ValueKey<String>('resa664_action_sub'),
                          style: T661.body(context, color: fg).copyWith(fontSize: 14)),
                    ],
                  ),
                ),
                const SizedBox(width: 6),
                Icon(Icons.chevron_right_rounded, size: 24, color: fg),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// La pastille de statut d'une carte : icône + mot, couleurs de la grammaire
/// commune (`status0912.dart`), taille fixe (lisible à 320 px).
class HubStatusPill664 extends StatelessWidget {
  const HubStatusPill664({super.key, required this.status});
  final StatusLabel0912 status;

  @override
  Widget build(BuildContext context) {
    final c = statusColors0912(context, status.kind);
    return Container(
      key: ValueKey<String>('st0912_chip_${status.kind.name}'),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(color: c.bg, borderRadius: BorderRadius.circular(U661.rChip)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Icon(statusIcon0912(status.kind), size: 16, color: c.fg),
          const SizedBox(width: 7),
          Flexible(
            child: Text(status.label,
                style: T661.bodyStrong(context, color: c.fg).copyWith(fontSize: 13.5, height: 1.25)),
          ),
        ],
      ),
    );
  }
}

/// Le propriétaire propose un autre prix : le prestataire répond. Mêmes textes
/// que la carte de l'accueil (`todo_card661.dart`), plus la demande concernée.
class HubOfferCard664 extends StatelessWidget {
  const HubOfferCard664({super.key, required this.app, required this.accent, required this.onTap});
  final MyApplication651 app;
  final Color accent;
  final Future<void> Function() onTap;

  @override
  Widget build(BuildContext context) => _DemandCard664(
        title: offerTodoTitle661(app),
        sub: <String>[app.petName, app.dates].where((x) => x.trim().isNotEmpty).join(' · '),
        extra: offerTodoSub663(app),
        button: 'suivi661_answer_cta'.tr,
        icon: Icons.reply_rounded,
        accent: accent,
        onTap: onTap,
      );
}

/// Les candidats d'une demande : à choisir, ou (si le propriétaire a proposé
/// un prix) en attente de leur réponse. Mêmes textes que l'accueil.
class HubCandCard664 extends StatelessWidget {
  const HubCandCard664({super.key, required this.group, required this.accent, required this.onTap});
  final HubCandGroup664 group;
  final Color accent;
  final Future<void> Function() onTap;

  @override
  Widget build(BuildContext context) {
    final apps = group.apps;
    final int n = apps.length;
    final a = apps.first;
    final String name = a.sitter.name.trim().isEmpty
        ? (a.providerRole == 'walker' ? 'role_walker' : 'role_sitter').tr
        : hubFirstName0812(a.sitter.name);
    final po = a.priceOffer;
    return _DemandCard664(
      title: group.waits
          ? 'suivi661_owner_wait'.tr.replaceAll('{name}', name)
          : n == 1
              ? 'home661_cand_one'.tr.replaceAll('{name}', name)
              : 'home661_cand_many'.tr.replaceAll('{n}', '$n'),
      sub: candBannerWhat655(a),
      extra: group.waits
          ? (po?.amount == null
              ? ''
              : 'suivi661_owner_wait_sub'.tr.replaceAll('{amount}',
                  CurrencyHelper.format(po!.currency.isEmpty ? 'EUR' : po.currency, po.amount!)))
          : candBannerHelp655(apps, Map<String, OwnerReach655>.of(ownerReach655)),
      faces: CandFaces655(apps: apps, ring: G662.surface(context), tone: G662.soft(context)),
      button: group.waits || n == 1 ? 'home661_cand_cta_one'.tr : 'resa664_a_choose'.tr,
      icon: Icons.how_to_reg_rounded,
      accent: accent,
      primary: !group.waits,
      onTap: onTap,
    );
  }
}

/// Coquille des deux cartes ci-dessus : la même que les réservations.
class _DemandCard664 extends StatelessWidget {
  const _DemandCard664({
    required this.title,
    required this.sub,
    required this.extra,
    required this.button,
    required this.icon,
    required this.accent,
    required this.onTap,
    this.faces,
    this.primary = true,
  });
  final String title;
  final String sub;
  final String extra;
  final String button;
  final IconData icon;
  final Color accent;
  final Widget? faces;
  final bool primary;
  final Future<void> Function() onTap;

  @override
  Widget build(BuildContext context) {
    return BookingCard(
      accent: accent,
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(16),
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(title, style: T661.cardTitle(context).copyWith(fontSize: 17, height: 1.25)),
          if (sub.isNotEmpty) ...<Widget>[
            const SizedBox(height: 2),
            Text(sub, style: T661.body(context, color: G662.soft(context)).copyWith(fontSize: 15)),
          ],
          if (faces != null) ...<Widget>[const SizedBox(height: 12), faces!],
          if (extra.isNotEmpty) ...<Widget>[
            const SizedBox(height: 8),
            Text(extra, style: T661.bodyStrong(context).copyWith(fontSize: 14.5)),
          ],
          const SizedBox(height: 14),
          ActionPillButton(
            key: const ValueKey<String>('resa664_demand_button'),
            label: button,
            icon: icon,
            tone: accent,
            kind: primary ? ActionPillKind.filled : ActionPillKind.outlined,
            expand: true,
            flat661: true,
            onPressed: onTap,
          ),
        ],
      ),
    );
  }
}

/// Titre d'un groupe de la vue (« À toi d'agir », « L'autre personne doit
/// agir »).
class HubSectionTitle664 extends StatelessWidget {
  const HubSectionTitle664({super.key, required this.text, this.first = false});
  final String text;
  final bool first;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.only(top: first ? 2 : 14, bottom: 10, left: 2, right: 2),
        child: Semantics(
          header: true,
          child: Text(text, style: T661.cardTitle(context).copyWith(fontSize: 16)),
        ),
      );
}

/// Ligne d'accès (« Mes candidatures », « Mes demandes ») ou dossier court :
/// icône, titre, une ou deux lignes, chevron. Rien n'est jamais tronqué.
class HubRow664 extends StatelessWidget {
  const HubRow664({
    super.key,
    required this.icon,
    required this.title,
    this.sub = '',
    this.note = '',
    required this.onTap,
  });
  final IconData icon;
  final String title;
  final String sub;
  final String note;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: <String>[title, sub, note].where((x) => x.isNotEmpty).join('. '),
      excludeSemantics: true,
      child: Card662(
        onTap: onTap,
        padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
        child: Row(
          children: <Widget>[
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: G662.quiet(context),
                borderRadius: BorderRadius.circular(U661.rChip),
              ),
              child: Icon(icon, size: 20, color: G662.deep(context)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Text(title, style: T661.bodyStrong(context).copyWith(fontSize: 15)),
                  if (sub.isNotEmpty) ...<Widget>[
                    const SizedBox(height: 2),
                    Text(sub, style: G662.secondary(context)),
                  ],
                  if (note.isNotEmpty) ...<Widget>[
                    const SizedBox(height: 2),
                    Text(note, style: G662.secondary(context)),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 6),
            Icon(Icons.chevron_right_rounded, size: 22, color: G662.muted(context)),
          ],
        ),
      ),
    );
  }
}

/// Une candidature envoyée : où elle en est et ce que le propriétaire peut
/// faire (mêmes phrases que « Mes candidatures »).
class HubSentApp664 extends StatelessWidget {
  const HubSentApp664({super.key, required this.app, required this.onTap});
  final MyApplication651 app;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final v = providerCandStep661(app);
    return HubRow664(
      icon: Icons.schedule_rounded,
      title: v.status,
      sub: <String>[app.petName, app.dates, v.price].where((x) => x.trim().isNotEmpty).join(' · '),
      note: v.next,
      onTap: onTap,
    );
  }
}
