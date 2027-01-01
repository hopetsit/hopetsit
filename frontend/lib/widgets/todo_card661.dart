// 661 (Daniel, 09/12 — point 4, règle b) — carte « À faire » UNIQUE.
//
// Quand une action attend la personne (candidat à choisir, payer, code, retour
// à confirmer…) et qu'elle a choisi EXPLICITEMENT un autre écran d'ouverture
// que « Automatique », l'écran où elle arrive montre UNE carte en haut qui
// mène à la fiche, sans la détourner. Le même composant sert de carte
// principale à l'accueil propriétaire quand une action attend.
//
// Aucune règle ni aucun appel serveur nouveaux :
//   · rangement et « doit agir ? » : `classifyHub0812` / `groupHub0812`
//     (Réservations, 08/12 — même badge que l'onglet) ;
//   · textes et bouton : `hubStatusText0812` / `hubPrimaryAction0812` (même
//     libellé que la carte de Réservations : « Payer 8,00 € », « Voir mon
//     code », « Confirmer le retour »…) ;
//   · candidats (propriétaire) : `candidatesTarget657` + feuille des candidats
//     de CETTE demande (`openOwnerCandidates657`).
// Les données viennent des contrôleurs déjà chargés par l'app
// (`BookingsController` / `SitterBookingsController` /
// `WalkerBookingsController`, `ApplicationsController`).
//
// Où le poser : voir `TodoCard661.auto` (lit tout seul le bon contrôleur et ne
// rend rien quand il n'y a rien à faire ou quand l'ouverture est
// « Automatique »).
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/views/booking/handover/handover_kit667.dart' show hoPet667;
import 'package:hopetsit/views/booking/handover/send_code672.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/open_on_prefs_3110.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/widgets/cand_banner655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
// 661 (suivi prestataire) — proposition de prix en attente = « À faire ».
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/publish_draft600.dart' show kDefaultEndHour600, kDefaultStartHour600;
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/slot_display663.dart'; // 663 — créneau unique d'une promenade
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/utils/de_nom667.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart'
    show MyApplications651Screen;

/// Ce qui attend la personne. [offer] (661, suivi prestataire) : le
/// propriétaire propose un autre prix, le gardien / promeneur doit répondre.
enum TodoKind661 { booking, candidates, offer }

class Todo661 {
  final TodoKind661 kind;

  /// [TodoKind661.booking] : le dossier et sa situation.
  final BookingModel? booking;
  final Hub0812State? state;

  /// [TodoKind661.candidates] : la demande et ses candidats en attente
  /// (le plus récent d'abord).
  final CandTarget657? target;
  final List<ApplicationModel> candidates;

  /// [TodoKind661.offer] : la candidature dont le prix attend une réponse.
  final MyApplication651? offerApp;

  const Todo661.booking(BookingModel this.booking, Hub0812State this.state)
    : kind = TodoKind661.booking,
      target = null,
      candidates = const <ApplicationModel>[],
      offerApp = null;

  const Todo661.candidates(CandTarget657 this.target, this.candidates)
    : kind = TodoKind661.candidates,
      booking = null,
      state = null,
      offerApp = null;

  const Todo661.offer(MyApplication651 this.offerApp)
    : kind = TodoKind661.offer,
      booking = null,
      state = null,
      target = null,
      candidates = const <ApplicationModel>[];
}

/// 676 (ZOE, lot I) — ce candidat peut-il encore servir ? Faux seulement quand la
/// garde ou la promenade est TERMINÉE. Commencée et pas finie, ou sans date : vrai.
/// 677 — MÊME règle que le refus du serveur (`finishedStay676`, backend
/// `utils/hiddenLink2912.js`) : une vraie heure de fin fait foi ; sinon le dernier
/// JOUR compte en entier. « 8 h → 20 h » = heures remplies par l'app, pas un choix :
/// le jour entier. Seul écart : l'app ne connaît pas le fuseau du lieu, elle prend
/// celui du téléphone. Pure.
bool candStillUseful676(ApplicationModel a, {DateTime? now}) {
  final DateTime n = (now ?? DateTime.now()).toLocal();
  final DateTime? start = DateTime.tryParse((a.startDate ?? '').trim());
  final DateTime? end = DateTime.tryParse((a.endDate ?? '').trim());
  if (a.dayOnly == false && start != null && end != null && end.isAfter(start) && !filledByApp677(start, end)) {
    return end.isAfter(n);
  }
  // Le jour écrit prime (à un jour près de sa date, comme le serveur) ; sinon le
  // jour de l'instant : minuit UTC pile = jour seul, sinon l'heure du téléphone.
  DateTime? dayOf(String written, DateTime? inst) {
    final DateTime? w = ServiceDay650.parse(written);
    if (inst == null) return w;
    final DateTime utc = ServiceDay650.dayOf(inst, bare: true)!;
    if (w != null && DateTime.utc(w.year, w.month, w.day).difference(DateTime.utc(utc.year, utc.month, utc.day)).inDays.abs() <= 1) {
      return w;
    }
    return ServiceDay650.dayOf(inst, bare: a.dayOnly == true || ServiceDay650.isMidnightUtc(inst));
  }

  final DateTime? last = dayOf(a.endDay, end) ??
      dayOf(a.serviceDay, start) ??
      dayOf('', DateTime.tryParse((a.serviceDate ?? '').trim()));
  return last == null || !last.isBefore(DateTime(n.year, n.month, n.day));
}

/// 677 — « 8 h → 20 h » : l'app remplit ces heures quand la personne n'en choisit
/// aucune (`filledByApp` du serveur, `dayRule667.js`). À l'heure du téléphone. Pure.
bool filledByApp677(DateTime start, DateTime end) {
  final DateTime s = start.toLocal(), e = end.toLocal();
  return s.hour == kDefaultStartHour600 && s.minute == 0 && e.hour == kDefaultEndHour600 && e.minute == 0;
}

/// Les candidatures à montrer : tout, sauf celles EN ATTENTE d'une garde finie. Pure.
List<ApplicationModel> usefulApplications676(Iterable<ApplicationModel> apps, {DateTime? now}) => apps
    .where((ApplicationModel a) =>
        a.status.toLowerCase().trim() != 'pending' || candStillUseful676(a, now: now))
    .toList();

/// La SEULE chose à faire en premier, ou null. Pure.
///
/// Ordre : dossier « En cours » épinglé qui attend la personne, puis l'onglet
/// « À faire » de Réservations (échéance la plus proche d'abord, même tri), puis
/// — propriétaire — les candidats d'une demande où personne n'est encore
/// choisi ; — prestataire (661) — une proposition de prix à laquelle il doit
/// répondre ([providerApps], `GET /applications/my`).
Todo661? pickTodo661({
  required bool isOwner,
  required Iterable<BookingModel> bookings,
  Iterable<ApplicationModel> applications = const <ApplicationModel>[],
  Iterable<MyApplication651> providerApps = const <MyApplication651>[],
  DateTime? now,
}) {
  final g = groupHub0812(bookings, isOwner: isOwner, now: now);
  for (final b in <BookingModel>[
    ...g.pinned,
    ...?g.sections[Hub0812Section.todo],
  ]) {
    final s = classifyHub0812(b, isOwner: isOwner, now: now);
    if (s.needsAction) return Todo661.booking(b, s);
  }
  if (!isOwner) {
    final offers = pendingOffers661(providerApps);
    return offers.isEmpty ? null : Todo661.offer(offers.first);
  }
  final apps = usefulApplications676(applications, now: now);
  final t = candidatesTarget657(apps);
  if (t == null) return null;
  final list = sortRecent655(
    apps.where(
      (a) =>
          (a.postId ?? '') == t.postId &&
          a.status.toLowerCase().trim() == 'pending',
    ),
  );
  return Todo661.candidates(t, list);
}

/// Nombre de choses à faire (badge) — mêmes règles que [pickTodo661]. Pure.
bool hasTodo661({
  required bool isOwner,
  required Iterable<BookingModel> bookings,
  Iterable<ApplicationModel> applications = const <ApplicationModel>[],
  Iterable<MyApplication651> providerApps = const <MyApplication651>[],
  DateTime? now,
}) =>
    pickTodo661(
      isOwner: isOwner,
      bookings: bookings,
      applications: applications,
      providerApps: providerApps,
      now: now,
    ) !=
    null;

/// 661 — côté propriétaire : tous les candidats en attente de cette demande
/// attendent la réponse à SA proposition de prix → il n'a rien à faire, il
/// attend (« En attente de la réponse de Paul »). Pure.
bool ownerWaitsOfferAnswer661(List<ApplicationModel> candidates) =>
    candidates.isNotEmpty &&
    candidates.every((a) => (a.priceOffer?.status ?? '') == 'pending');

/// 661 — « Répondre au prix » : la fiche « Mes candidatures », candidature
/// mise en avant, boutons « Accepter » / « Refuser ».
void openOfferAnswer661(MyApplication651 a, {required String role}) {
  Get.to(() => MyApplications651Screen(role: role, highlightId: a.id));
}

/// Règle b : la carte ne s'affiche hors accueil propriétaire QUE si la
/// personne a choisi elle-même un écran d'ouverture (« Automatique » ouvre
/// déjà Réservations quand une action attend).
bool todoCardWanted661([OpenOnChoice3110? choice]) =>
    (choice ?? OpenOnPrefs3110.openOn.value) != OpenOnChoice3110.auto;

/// 662 (Daniel 11/12 : « quand une action est finie elle reste affichée »)
/// — relit ce qui décide de la carte « À faire » dès le retour d'un geste
/// (payer, code, confirmer, choisir un candidat, répondre à un prix) : la
/// carte disparaît aussitôt que l'action est faite, sans tirer pour
/// rafraîchir. Aucune route nouvelle : les chargements habituels.
Future<void> refreshTodo661(String role) async {
  final bool owner = hubIsOwner0812(role);
  final List<Future<void>> jobs = <Future<void>>[
    BookingActions0812.reload(owner ? 'owner' : role),
  ];
  if (owner) {
    if (Get.isRegistered<ApplicationsController>()) {
      jobs.add(Get.find<ApplicationsController>().loadApplications());
    }
    jobs.add(loadOwnerReach655());
  } else {
    jobs.add(ProviderApps661.refresh(role));
  }
  for (final Future<void> j in jobs) {
    try {
      await j;
    } catch (_) {/* chaque écran relit le serveur de son côté */}
  }
}

/// Ouvre la fiche du dossier (même écran que Réservations, rôle compris).
void openTodoDetail661(BookingModel b, {required String role}) {
  final bool owner = hubIsOwner0812(role);
  Get.to(
    () => BookingAgreementScreen(booking: b, viewerRole: owner ? null : role),
  )?.then((_) => refreshTodo661(role));
}

/// Coquille commune des cartes principales : crème, rayon 28, ombre douce
/// teintée, sans contour (667, kit `ui661.dart`).
class Card661 extends StatelessWidget {
  const Card661({super.key, required this.child, this.onTap, this.dense = false});
  final Widget child;
  final VoidCallback? onTap;

  /// 661 — version compacte (surimpression de la PawMap).
  final bool dense;

  @override
  Widget build(BuildContext context) {
    return Card661u(
      onTap: onTap,
      radius: dense ? D667.rCard : D667.rMain,
      main: true,
      padding: dense
          ? const EdgeInsets.fromLTRB(14, 12, 14, 14)
          : const EdgeInsets.all(D667.pad),
      child: child,
    );
  }
}

/// Anthracite (texte principal) — kit 661.
Color ink661(BuildContext c) => U661.ink(c);

/// Gris chaud (texte secondaire) — kit 661.
Color muted661(BuildContext c) => U661.soft(c);

/// Titre + sous-titre d'une carte 661. Aucun texte n'est jamais tronqué en
/// « … » sur deux lignes : il passe à la ligne (texte agrandi compris).
class Card661Text extends StatelessWidget {
  const Card661Text({
    super.key,
    required this.title,
    this.subtitle = '',
    this.extra = '',
    this.dense = false,
    this.size = 22,
    this.extraAccent,
  });
  final String title;
  final String subtitle;
  final String extra;

  /// 667 — taille du titre (22 carte principale, 18 carte secondaire).
  final double size;

  /// 667 — le premier morceau de [extra] (« dès 48 € ») dans cette couleur.
  final Color? extraAccent;

  /// 661 — titre plus petit (surimpression de la PawMap).
  final bool dense;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (title.isNotEmpty)
          Text(
            title,
            key: const ValueKey<String>('card661_title'),
            style: T661.title(context, dense ? 17 : size),
          ),
        if (subtitle.isNotEmpty) ...<Widget>[
          if (title.isNotEmpty) const SizedBox(height: 6),
          CareText677(
            subtitle,
            key: const ValueKey<String>('card661_subtitle'),
            style: T661.secondary(context).copyWith(fontSize: dense ? 14 : 15),
          ),
        ],
        if (extra.isNotEmpty) ...<Widget>[
          const SizedBox(height: 2),
          _extra667(context),
        ],
      ],
    );
  }

  /// « dès 48 € · le plus proche à ~2 km » : le prix en couleur, le reste discret.
  Widget _extra667(BuildContext context) {
    final TextStyle rest = T661.secondary(context).copyWith(fontSize: dense ? 14 : 15);
    final int cut = extra.indexOf(' · ');
    final String head = cut < 0 ? extra : extra.substring(0, cut);
    if (extraAccent == null || !RegExp(r'[0-9]').hasMatch(head)) {
      return Text(extra, style: T661.bodyStrong(context).copyWith(fontSize: 14));
    }
    return Text.rich(
      TextSpan(children: <InlineSpan>[
        TextSpan(
          text: head,
          style: rest.copyWith(fontWeight: FontWeight.w700, color: D667.accent(context, extraAccent!)),
        ),
        if (cut >= 0) TextSpan(text: extra.substring(cut)),
      ]),
      style: rest,
    );
  }
}

/// Bouton principal des cartes : pilule en dégradé du rôle, 54 dp (667).
/// [color] = couleur du profil ; null = couleur du profil actif. [soft] :
/// pilule de la teinte pâle du rôle (une autre carte porte l'action).
class Button661 extends StatelessWidget {
  const Button661({
    super.key,
    required this.label,
    required this.onTap,
    this.color,
    this.icon,
    this.trailing,
    this.soft = false,
  });
  final String label;
  final VoidCallback onTap;
  final Color? color;
  final IconData? icon;
  final IconData? trailing;
  final bool soft;

  @override
  Widget build(BuildContext context) {
    final Color accent = color ?? AppColors.activeRoleAccent();
    if (soft) {
      return Secondary661(label: label, icon: icon, accent: accent, onTap: onTap);
    }
    return Primary661(
      label: label,
      icon: icon,
      trailing: trailing,
      accent: accent,
      onTap: onTap,
    );
  }
}

/// La carte « À faire ».
///
/// Le BOUTON fait l'étape (le même geste que la carte de Réservations :
/// payer, montrer le code, confirmer, voir les candidats) ; un appui sur le
/// reste de la carte ouvre la fiche du dossier.
class TodoCard661 extends StatelessWidget {
  const TodoCard661({
    super.key,
    required this.todo,
    required this.role,
    this.onOpenDetail,
    this.now,
    this.dense = false,
    this.tight = false,
  });

  /// 661 — version compacte (surimpression de la PawMap).
  final bool dense;

  /// 676 — petit téléphone ET grands caractères : le bouton passe juste sous le
  /// titre, le reste dessous. Rien n'est retiré ; le bouton reste au-dessus du menu.
  final bool tight;

  final Todo661 todo;

  /// 'owner' | 'sitter' | 'walker'.
  final String role;

  /// Fiche du dossier ; défaut [openTodoDetail661].
  final void Function(BookingModel)? onOpenDetail;
  final DateTime? now;

  /// Lit tout seul les contrôleurs du [role] et ne rend rien s'il n'y a rien
  /// à faire. [onlyIfExplicitOpenOn] (défaut) : rien non plus quand
  /// l'ouverture est « Automatique » (règle b de la note du 09/12).
  static Widget auto({
    Key? key,
    required String role,
    bool onlyIfExplicitOpenOn = true,
    EdgeInsetsGeometry padding = EdgeInsets.zero,
    bool dense = false,
  }) => _TodoCardAuto661(
    key: key,
    role: role,
    onlyIfExplicitOpenOn: onlyIfExplicitOpenOn,
    padding: padding,
    dense: dense,
  );

  @override
  Widget build(BuildContext context) {
    final bool isOwner = hubIsOwner0812(role);
    final void Function(BookingModel) open =
        onOpenDetail ?? (BookingModel b) => openTodoDetail661(b, role: role);
    final bool ownerWaits =
        todo.kind == TodoKind661.candidates &&
        ownerWaitsOfferAnswer661(todo.candidates);
    // UNE couleur d'accent : celle du profil.
    final Color roleAccent = AppColors.roleAccent(role);
    // 667 — pastille « À faire » à point plein, teinte du rôle ; « En
    // attente » : ambre et horloge (rien à faire, on attend).
    final Widget chip = DotPill667(
      key: const ValueKey<String>('todo661_chip'),
      accent: ownerWaits ? D667.amber.main : roleAccent,
      icon: ownerWaits ? Icons.schedule_rounded : null,
      label: (ownerWaits ? 'suivi661_pill_wait' : 'home661_todo_chip').tr,
    );
    // 667 — la pastille à gauche, les visages concernés à droite.
    Widget top(List<Widget> faces, {double size = 42}) => Row(
          children: <Widget>[
            Expanded(child: Align(alignment: AlignmentDirectional.centerStart, child: chip)),
            if (faces.isNotEmpty) ...<Widget>[
              const SizedBox(width: 10),
              FaceStack667(faces: faces, size: size),
            ],
          ],
        );
    /// Titre, détails, bouton(s), dans l'ordre de l'écran.
    List<Widget> body({
      required String title,
      required List<Widget> buttons,
      String subtitle = '',
      String extra = '',
      double size = 22,
    }) =>
        tight
            ? <Widget>[
                SizedBox(height: _gapTight676),
                Card661Text(title: title, size: 19),
                SizedBox(height: _gapTight676),
                ...buttons,
                if (subtitle.isNotEmpty || extra.isNotEmpty) ...<Widget>[
                  SizedBox(height: _gapTight676),
                  Card661Text(title: '', subtitle: subtitle, extra: extra, extraAccent: roleAccent),
                ],
              ]
            : <Widget>[
                const SizedBox(height: 14),
                Card661Text(
                    title: title, subtitle: subtitle, extra: extra, extraAccent: roleAccent, size: size, dense: dense),
                const SizedBox(height: 16),
                ...buttons,
              ];
    if (todo.kind == TodoKind661.offer) {
      final a = todo.offerApp!;
      Future<void> answer() async {
        await Get.to(() => MyApplications651Screen(role: role, highlightId: a.id));
        await refreshTodo661(role);
      }
      return Card661(
        key: ValueKey<String>('todo661_card_offer_${a.id}'),
        onTap: answer,
        dense: dense,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            top(const <Widget>[]),
            SizedBox(height: dense ? 8 : 12),
            Card661Text(
              title: offerTodoTitle661(a),
              // 663 (D8 du contrôle de ZOE) — l'échéance avec son heure quand elle tombe aujourd'hui ou demain
              // (« Réponds avant le 12 déc. à 20 h 45 »), comme sur la fiche « Mes candidatures ».
              subtitle: offerTodoSub663(a),
              dense: dense,
            ),
            SizedBox(height: dense ? 10 : 16),
            Button661(
              key: const ValueKey<String>('todo661_button'),
              label: 'suivi661_answer_cta'.tr,
              color: roleAccent,
              trailing: Icons.arrow_forward_rounded,
              onTap: answer,
            ),
          ],
        ),
      );
    }
    if (todo.kind == TodoKind661.candidates) {
      final apps = todo.candidates;
      final int n = apps.isNotEmpty ? apps.length : todo.target!.count;
      final String first = apps.isEmpty ? '' : _first(apps.first);
      final po = apps.isEmpty ? null : apps.first.priceOffer;
      final String title = ownerWaits
          ? 'suivi661_owner_wait'.tr.nom667('{name}', first)
          : n <= 1 && first.isNotEmpty
              ? 'home661_cand_one'.tr.nom667('{name}', first)
              : 'home661_cand_many'.tr.replaceAll('{n}', '${n < 1 ? 1 : n}');
      final String what = ownerWaits && po?.amount != null
          ? 'suivi661_owner_wait_sub'.tr.replaceAll(
              '{amount}',
              CurrencyHelper.format(
                po!.currency.isEmpty ? 'EUR' : po.currency,
                po.amount!,
              ),
            )
          : apps.isEmpty
              ? ''
              : candBannerWhat655(apps.first);
      final String help = apps.isEmpty
          ? ''
          : candBannerHelp655(
              apps,
              Map<String, OwnerReach655>.of(ownerReach655),
            );
      // 662 — feuille des candidats de CETTE demande, puis relecture : la
      // carte s'efface dès qu'un candidat est choisi.
      Future<void> go() async {
        final t = todo.target!;
        await PostCandidatesSheet.show(
          context: context,
          postId: t.postId,
          highlightApplicationId: t.highlightId,
        );
        await refreshTodo661(role);
      }
      return Card661(
        key: ValueKey<String>('todo661_card_cand_${todo.target!.postId}'),
        onTap: go,
        dense: dense,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Row(
              children: <Widget>[
                Expanded(child: Align(alignment: AlignmentDirectional.centerStart, child: chip)),
                if (apps.isNotEmpty) ...<Widget>[
                  const SizedBox(width: 10),
                  CandFaces655(
                    apps: apps,
                    ring: U661.surface(context),
                    tone: U661.soft(context),
                    big667: true,
                  ),
                ],
              ],
            ),
            ...body(
              title: title,
              subtitle: what,
              extra: help,
              size: 23,
              buttons: <Widget>[
                Button661(
                  key: const ValueKey<String>('todo661_button'),
                  label: (n <= 1 ? 'home661_cand_cta_one' : 'home661_cand_cta').tr,
                  color: roleAccent,
                  trailing: Icons.arrow_forward_rounded,
                  onTap: go,
                ),
              ],
            ),
          ],
        ),
      );
    }

    final b = todo.booking!;
    final s = todo.state!;
    final action = hubPrimaryAction0812(
      context,
      b,
      s,
      role: role,
      // 667 — la couleur du profil : « Saisir le code » et « J'ai rendu Rex »
      // s'ouvraient en rouge propriétaire chez le gardien et le promeneur.
      accent: roleAccent,
      openDetail: open,
    );
    final String sub = <String>[
      hubPetLine0812(b),
      hubWhenLabel0812(b),
    ].where((x) => x.trim().isNotEmpty).join(' · ');
    final bool pays =
        s.situation == Hub0812Situation.toPay || s.situation == Hub0812Situation.paymentFailed;
    final bool sends =
        isOwner && s.situation == Hub0812Situation.handoverDue && canSendCode672(b);
    Future<void> act() async {
      await action.run();
      await refreshTodo661(role);
    }
    final String sendTitle =
        'todo676_send_title'.tr.nom667('{name}', hubFirstName0812(b.sitter.name)).nom667('{pet}', hoPet667(b, isOwner: true));
    return Card661(
      key: ValueKey<String>('todo661_card_${b.id}'),
      onTap: () => open(b),
      dense: dense,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          // 676 (maquette du 21/12) — le rendez-vous du jour : quand, « Payé »,
          // l'animal, avec qui ; puis le bouton et la consigne.
          if (sends && !tight && !dense) ...<Widget>[
            Row(
              children: <Widget>[
                Expanded(
                  child: CareText677(
                    hubWhenLabel0812(b, now: now).toUpperCase(),
                    textKey: const ValueKey<String>('todo676_when'),
                    style: T661.bodyStrong(context, color: D667.accent(context, roleAccent))
                        .copyWith(fontSize: 12.5, letterSpacing: 0.6),
                  ),
                ),
                const SizedBox(width: 10),
                DotPill667(
                  key: const ValueKey<String>('todo676_paid'),
                  accent: AppColors.walkerAccent,
                  label: 'm0812_st_paid'.tr,
                  dot: false,
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: <Widget>[
                _PetWith676(booking: b),
                const SizedBox(width: 14),
                Expanded(
                  child: Card661Text(
                    title: 'acc676_with'.tr
                        .nom667('{pet}', hoPet667(b, isOwner: true))
                        .nom667('{name}', hubFirstName0812(b.sitter.name)),
                    subtitle: <String>[
                      careLabelOfBooking677(b, viewerIsOwner: isOwner), // 677
                      if (b.pets.isNotEmpty) b.pets.first.breed,
                      // 677 — le lieu prend la place : la race passe à la ligne, jamais « · Corgi » seul au bout.
                    ].where((String x) => x.trim().isNotEmpty).join('\n'),
                    size: 20,
                  ),
                ),
                Icon(Icons.chevron_right_rounded, size: 26, color: D667.accent(context, roleAccent)),
              ],
            ),
            const SizedBox(height: 16),
            ..._sendButtons(context, b, roleAccent, action.label, act, note: sendTitle),
          ] else ...<Widget>[
            top(bookingFaces667(b, isOwner: isOwner, context: context)),
            ...body(
              // 676 — le titre dit le même geste que le bouton (la carte de Réservations garde « Montre ton code »).
              title: sends ? sendTitle : hubStatusText0812(b, s, isOwner: isOwner),
              subtitle: sub,
              buttons: sends
                  ? _sendButtons(context, b, roleAccent, action.label, act)
                  : <Widget>[
                      Button661(
                        key: const ValueKey<String>('todo661_button'),
                        label: action.label,
                        color: roleAccent,
                        icon: isOwner && pays ? Icons.lock_rounded : null,
                        trailing: isOwner && pays ? null : Icons.arrow_forward_rounded,
                        onTap: act,
                      ),
                    ],
            ),
          ],
        ],
      ),
    );
  }

  static const double _gapTight676 = 10;

  /// 676 (Daniel, 01/01) — remise de l'animal : UN seul gros bouton,
  /// « Envoyer mon code à Paul » ; « Montrer mon code » en petit lien.
  static List<Widget> _sendButtons(
          BuildContext context, BookingModel b, Color accent, String showLabel, VoidCallback show,
          {String note = ''}) =>
      <Widget>[
        SendCodeButton672(key: ValueKey<String>('home_send_code_${b.id}'), booking: b, accent: accent),
        if (note.isNotEmpty) ...<Widget>[
          const SizedBox(height: 12),
          Center(
            child: Text(
              note,
              key: const ValueKey<String>('todo676_note'),
              textAlign: TextAlign.center,
              style: T661.secondary(context).copyWith(fontSize: 14),
            ),
          ),
        ],
        Center(
          child: Link661(
            key: const ValueKey<String>('todo676_show_code'),
            label: showLabel,
            color: D667.accent(context, accent),
            onTap: show,
          ),
        ),
      ];

  static String _first(ApplicationModel a) {
    final n = a.sitter.name.trim();
    if (n.isEmpty) {
      return (a.providerRole == 'walker' ? 'role_walker' : 'role_sitter').tr;
    }
    return n.split(RegExp(r'\s+')).first;
  }
}

/// 667 — visages d'un dossier : le propriétaire voit son gardien / promeneur ;
/// le gardien / promeneur voit le propriétaire et l'animal. Photos déjà portées
/// par la réservation (aucun appel).
List<Widget> bookingFaces667(BookingModel b, {required bool isOwner, required BuildContext context}) {
  if (isOwner) {
    final bool walker = (b.providerRole ?? '').toLowerCase() == 'walker' ||
        ((b.providerRole ?? '').isEmpty && (b.serviceType ?? '').toLowerCase().contains('walk'));
    return <Widget>[
      Face667(
        name: b.sitter.name,
        url: b.sitter.avatar.url,
        accent: walker ? AppColors.walkerAccent : AppColors.sitterAccent,
      ),
    ];
  }
  final String petUrl = b.pets.isEmpty ? '' : b.pets.first.avatar.url;
  return <Widget>[
    Face667(name: b.owner.name, url: b.owner.avatar.url, accent: AppColors.ownerAccent),
    if (b.pets.isNotEmpty || b.petName.trim().isNotEmpty)
      Face667(
        name: b.petName,
        url: petUrl,
        icon: Icons.pets_rounded,
        accent: AppColors.roleAccent((b.providerRole ?? '').isEmpty ? null : b.providerRole),
        ring: U661.surface(context),
      ),
  ];
}

/// 676 — photo de l'animal (carrée, coins ronds) et, dans son coin, le visage de
/// la personne qui le garde. Sans photo : la patte, jamais une image d'un autre.
class _PetWith676 extends StatelessWidget {
  const _PetWith676({required this.booking});
  final BookingModel booking;

  @override
  Widget build(BuildContext context) {
    final BookingModel b = booking;
    final String url = b.pets.isEmpty ? '' : b.pets.first.avatar.url;
    final bool walker = (b.providerRole ?? '').toLowerCase() == 'walker' ||
        ((b.providerRole ?? '').isEmpty && (b.serviceType ?? '').toLowerCase().contains('walk'));
    const Color owner = AppColors.ownerAccent;
    final Widget paw = Icon(Icons.pets_rounded, size: 30, color: D667.onTint(context, owner));
    return ExcludeSemantics(
      child: SizedBox(
        width: 78,
        height: 74,
        child: Stack(
          children: <Widget>[
            ClipRRect(
              borderRadius: BorderRadius.circular(22),
              child: Container(
                width: 70,
                height: 70,
                color: D667.slot(context, owner),
                alignment: Alignment.center,
                child: url.startsWith('http')
                    ? Image(
                        image: CachedNetworkImageProvider(url, maxWidth: 280),
                        width: 70,
                        height: 70,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => paw,
                      )
                    : paw,
              ),
            ),
            PositionedDirectional(
              end: 0,
              bottom: 0,
              child: Face667(
                name: b.sitter.name,
                url: b.sitter.avatar.url,
                accent: walker ? AppColors.walkerAccent : AppColors.sitterAccent,
                size: 32,
                ringWidth: 2.5,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TodoCardAuto661 extends StatelessWidget {
  const _TodoCardAuto661({
    super.key,
    required this.role,
    required this.onlyIfExplicitOpenOn,
    required this.padding,
    this.dense = false,
  });
  final String role;
  final bool onlyIfExplicitOpenOn;
  final EdgeInsetsGeometry padding;
  final bool dense;

  RxList<BookingModel>? _bookings() {
    switch (role) {
      case 'sitter':
        return Get.isRegistered<SitterBookingsController>()
            ? Get.find<SitterBookingsController>().bookings
            : null;
      case 'walker':
        return Get.isRegistered<WalkerBookingsController>()
            ? Get.find<WalkerBookingsController>().bookings
            : null;
      default:
        return Get.isRegistered<BookingsController>()
            ? Get.find<BookingsController>().bookings
            : null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      // Règle GetX : l'Obx lit toujours un observable (réglage d'ouverture).
      final OpenOnChoice3110 choice = OpenOnPrefs3110.openOn.value;
      final bool isOwner = hubIsOwner0812(role);
      final RxList<BookingModel>? rx = _bookings();
      final List<BookingModel> bookings = rx == null
          ? const <BookingModel>[]
          : rx.toList();
      final List<ApplicationModel> apps =
          isOwner && Get.isRegistered<ApplicationsController>()
          ? Get.find<ApplicationsController>().applications.toList()
          : const <ApplicationModel>[];
      // 661 — prestataire : ses candidatures (propositions de prix). Lu dans
      // l'Obx (RxList réelle), jamais par un Builder.
      final List<MyApplication651> mine = isOwner
          ? const <MyApplication651>[]
          : ProviderApps661.appsFor(role);
      if (onlyIfExplicitOpenOn && !todoCardWanted661(choice)) {
        return const SizedBox.shrink();
      }
      final todo = pickTodo661(
        isOwner: isOwner,
        bookings: bookings,
        applications: apps,
        providerApps: mine,
      );
      if (todo == null) return const SizedBox.shrink();
      return Padding(
        padding: padding,
        child: TodoCard661(
          key: const ValueKey<String>('todo661_auto'),
          todo: todo,
          role: role,
          dense: dense,
        ),
      );
    });
  }
}
