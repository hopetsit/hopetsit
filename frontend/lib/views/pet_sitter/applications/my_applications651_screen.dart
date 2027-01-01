// 651 (PAM, 01/12/2026 — ordre de Daniel « build 651 », défauts 1 et 2 de ZOE
// du 30/11) — « Mes candidatures » du gardien / promeneur, comme la carte
// « Mes candidatures » du tableau de bord du site (même route : GET
// /applications/my, mêmes statuts En attente / Choisi(e) / Pas retenue).
//
// En plus du site : une proposition de prix du propriétaire en attente se
// traite ICI (Accepter / Garder mon prix → POST /applications/:id/price-offer/
// answer). Avant, le prestataire ne pouvait répondre que par le lien de
// l'e-mail. Ouvert depuis l'accueil (carte « Mes candidatures ») et depuis la
// notification `price_offer_2211` (route `/my-applications`).
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/utils/care677.dart';
import 'dart:async';
import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/views/shared/my_price665.dart';
import 'package:hopetsit/utils/km655.dart' show approxKm655;
import 'package:hopetsit/utils/slot_display663.dart'; // 663 — créneau unique d'une promenade

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/views/notifications/notification_post_view_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:intl/intl.dart';
import 'package:hopetsit/services/app_log655.dart';
// 661 (suivi prestataire) — chaque état : statut · ce que tu touches ·
// prochaine étape · qui agit · un bouton au plus ; la réserve partagée avec
// l'onglet Réservations, le badge et la carte « À faire ».
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart'
    show hubPrimaryAction0812;
import 'package:hopetsit/views/booking/widgets/hub_money0912.dart'
    show hubWalletLink0912;
import 'package:hopetsit/utils/map_ui_state.dart' show openMainTab;
import 'package:hopetsit/widgets/todo_card661.dart' show openTodoDetail661;
import 'package:hopetsit/widgets/status0912.dart';

typedef MyApplicationsLoader651 = Future<List<Map<String, dynamic>>> Function();
typedef PriceOfferAnswerer651 = Future<Map<String, dynamic>> Function(
    String applicationId, bool accept);

/// Couleur du propriétaire (rouge du rôle) pour l'initiale du demandeur.
const Color _ownerRed651 = Color(0xFFE53715);

/// Clé du message à afficher après une réponse refusée par le serveur.
String answerErrorKey651(Object error) {
  if (error is ApiException) {
    final d = error.details;
    final code = d is Map ? (d['code'] ?? '').toString() : '';
    // 663 — le propriétaire est en train de payer (réessayer dans un
    // instant) ; la réservation est déjà payée (le prix ne change plus).
    if (code == 'OFFER_PAYMENT_IN_PROGRESS') return 'prix663_prov_err_paying';
    if (code == 'OFFER_ALREADY_PAID') return 'prix663_prov_err_paid';
    if (code == 'OFFER_EXPIRED' || error.statusCode == 410) {
      return 'ux651_offer_expired';
    }
    if (code == 'OFFER_ANSWERED' ||
        code == 'OFFER_GONE' ||
        code == 'NO_OFFER' ||
        error.statusCode == 409) {
      return 'ux651_offer_gone';
    }
  }
  return 'ux651_offer_error';
}

class MyApplications651Screen extends StatefulWidget {
  const MyApplications651Screen({
    super.key,
    this.role,
    this.loader,
    this.answerer,
    this.highlightId,
    this.pricer665,
  });

  /// Tests : remplace l'appel POST …/my-price (665).
  final Future<Map<String, dynamic>> Function(String id, double net)? pricer665;

  /// 'sitter' | 'walker' (couleur) ; null = rôle actif.
  final String? role;

  /// Tests : remplace l'appel GET /applications/my.
  final MyApplicationsLoader651? loader;

  /// Tests : remplace l'appel POST …/price-offer/answer.
  final PriceOfferAnswerer651? answerer;

  /// Candidature visée par la notification (mise en avant).
  final String? highlightId;

  @override
  State<MyApplications651Screen> createState() =>
      _MyApplications651ScreenState();
}

class _MyApplications651ScreenState extends State<MyApplications651Screen> {
  List<MyApplication651> _items = const <MyApplication651>[];
  bool _loading = true;
  bool _failed = false;
  final Set<String> _busy = <String>{};

  String get _role => (widget.role ?? viewerRoleNow()).toLowerCase();

  Color get _accent => widget.role != null
      ? AppColors.roleAccent(widget.role)
      : AppColors.activeRoleAccent();

  /// 663 (D2) — id de candidature → créneau court d'une promenade à heure précise (lu sur la réponse brute).
  Map<String, String> _slots663 = const <String, String>{};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _failed = false;
    });
    try {
      // 655 (PAM, simulateur) — juste après la connexion, le 1er appel
      // échouait parfois (« Impossible de charger », OK au 2e essai) : un
      // seul nouvel essai discret avant d'afficher l'erreur. Chaque échec est
      // journalisé (type + message + 1re ligne de pile) : cause recherchée.
      Future<List<Map<String, dynamic>>> fetch() => widget.loader != null
          ? widget.loader!()
          : Get.find<SitterRepository>().getMyApplicationsRaw();
      List<Map<String, dynamic>> raw;
      try {
        raw = await fetch();
        candLoadLog655('ok1');
      } catch (e1, st1) {
        candLoadLog655('echec1 ${describeLoadError655(e1, st1)}');
        await Future<void>.delayed(const Duration(milliseconds: 700));
        if (!mounted) return;
        raw = await fetch();
        candLoadLog655('ok2');
        // 655 (lot 6) — LOAD_RETRY seulement quand le 2e essai RÉUSSIT
        // (« ça a marché au 2e coup ») ; s'il échoue, seul LOAD_FAILED part.
        AppLog655.warn('LOAD_RETRY',
            screen: 'mes_candidatures', error: e1, stack: st1,
            route: '/applications/my');
      }
      if (!mounted) return;
      final parsed = raw.map((m) => MyApplication651.fromJson(m)).toList();
      // 661 — même liste pour l'onglet Réservations, le badge et « À faire ».
      ProviderApps661.put(_role, parsed);
      // 663 (D2 du contrôle de ZOE, PAM — ligne du créneau seulement) : une promenade à heure précise dit son
      // créneau comme partout (« Rex · Aujourd'hui · 19 h 45–20 h 45 »), plus le seul jour (« Rex · 12 déc. »).
      final slots663 = walkSlotsOfApplicationsJson663(raw);
      setState(() {
        _slots663 = slots663;
        _items = sortMyApplications651(parsed);
        _loading = false;
      });
    } catch (e, st) {
      candLoadLog655('echec2 ${describeLoadError655(e, st)}');
      AppLog655.error('LOAD_FAILED',
          screen: 'mes_candidatures', error: e, stack: st,
          route: '/applications/my');
      // Repère de mesure : l'erreur finale se voit en production.
      track654(candLoadErrorEvent655(e), path: '/app/candidatures');
      if (!mounted) return;
      setState(() {
        _loading = false;
        _failed = true;
      });
    }
  }

  Future<void> _answer(MyApplication651 a, bool accept) async {
    if (_busy.contains(a.id)) return;
    setState(() => _busy.add(a.id));
    try {
      if (widget.answerer != null) {
        await widget.answerer!(a.id, accept);
      } else {
        await Get.find<SitterRepository>()
            .answerPriceOffer651(applicationId: a.id, accept: accept);
      }
      // P3 (ZOE 06/12) — l'accueil et la carte « Mes candidatures » se
      // rechargent tout de suite (nouveau prix visible au retour).
      priceOfferAnswered655.value++;
      myApplicationsPing651.value++;
      // 661 — ce que la personne TOUCHE, et ce qui se passe ensuite.
      final o = a.offer!;
      final net = CurrencyHelper.format(o.currency, o.netFor(a.commissionRate));
      CustomSnackbar.showSuccess(
        title: 'ux651_my_apps_title'.tr,
        message: accept
            ? 'suivi661_done_accepted'
                .tr
                .replaceAll('{amount}', net)
                .replaceAll('{name}', candOwner661(a))
            : 'suivi661_done_refused'.tr,
      );
    } catch (e) {
      CustomSnackbar.showError(
        title: 'ux651_my_apps_title'.tr,
        message: answerErrorKey651(e).tr,
      );
    } finally {
      if (mounted) setState(() => _busy.remove(a.id));
    }
    if (mounted) await _load();
  }

  /// 665 — « Proposer un autre prix » : ma candidature prend mon prix ; si le
  /// propriétaire attendait une réponse, c'est ma contre-proposition.
  Future<void> _myPrice665(MyApplication651 a) async {
    if (_busy.contains(a.id)) return;
    final double? v = await showMyPriceSheet665(
      context,
      accent: _accent,
      currency: a.currency,
      currentNet: a.currentNet665,
      rate: a.commissionRate,
      minNet: a.minNet665,
      maxNet: a.maxNet665,
      ownerFirst: a.ownerFirstName,
      sendLabel: 'price665_send'.tr,
    );
    if (v == null || !mounted) return;
    setState(() => _busy.add(a.id));
    try {
      final send = widget.pricer665 ??
          (String id, double net) => Get.find<SitterRepository>().proposeMyPrice665(applicationId: id, net: net);
      await send(a.id, v);
      priceOfferAnswered655.value++;
      myApplicationsPing651.value++;
      CustomSnackbar.showSuccess(
        title: 'ux651_my_apps_title'.tr,
        message: 'price665_sent'.tr.replaceAll('{name}', candOwner661(a)),
      );
    } catch (e) {
      CustomSnackbar.showError(title: 'ux651_my_apps_title'.tr, message: myPriceErrorKey665(e).tr);
    } finally {
      if (mounted) setState(() => _busy.remove(a.id));
    }
    if (mounted) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final accent = _accent;
    // 661 (PAM, finition) — fond ivoire (sans motif de pattes), titre
    // anthracite, une seule couleur d'accent (celle du profil) réservée aux
    // boutons principaux.
    return Scaffold(
      backgroundColor: G662.bg(context),
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        backgroundColor: G662.bg(context),
        surfaceTintColor: Colors.transparent,
        iconTheme: IconThemeData(color: U661.ink(context)),
        title: Text('ux651_my_apps_title'.tr, style: T661.screenTitle(context).copyWith(fontSize: 20)),
      ),
      body: Backdrop662(accent: accent, child: RefreshIndicator(
        color: accent,
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(
              U661.gutter, 4, U661.gutter, 24 + appBottomInset(context)),
          children: <Widget>[
            KeyedSubtree(
              key: const ValueKey<String>('ux651_my_apps_sub'),
              child: Text('ux651_my_apps_sub'.tr, style: G662.secondary(context)),
            ),
            const SizedBox(height: U661.s2),
            ..._body(context, accent),
          ],
        ),
      )),
    );
  }

  List<Widget> _body(BuildContext context, Color accent) {
    if (_loading && _items.isEmpty) {
      return <Widget>[
        SizedBox(height: 60.h),
        Center(child: CircularProgressIndicator(color: accent)),
      ];
    }
    if (_failed) {
      return <Widget>[
        _infoCard(
          context,
          key: const ValueKey<String>('ux651_load_error'),
          text: 'ux651_load_error'.tr,
          action: Secondary662(
            label: 'ux651_retry'.tr,
            icon: Icons.refresh_rounded,
            onTap: _load,
          ),
        ),
      ];
    }
    if (_items.isEmpty) {
      return <Widget>[
        _infoCard(
          context,
          key: const ValueKey<String>('ux651_my_apps_empty'),
          text: 'ux651_my_apps_empty'.tr,
        ),
      ];
    }
    return _items.map((a) => _tile(context, a, accent)).toList();
  }

  Widget _infoCard(BuildContext context,
      {Key? key, required String text, Widget? action}) {
    return Card662(
      key: key,
      padding: const EdgeInsets.all(20),
      child: Column(
        children: <Widget>[
          Text(text, textAlign: TextAlign.center, style: T661.body(context)),
          if (action != null) ...<Widget>[const SizedBox(height: U661.s2), action],
        ],
      ),
    );
  }

  // 09/12 (lot E) — grammaire de statut commune : depuis 661, la pastille
  // suit l'étape (`provPill661`, suivi661.dart).

  /// 661 — la réservation liée, dans la liste du contrôleur du rôle.
  BookingModel? _bookingOf(MyApplication651 a) {
    if (a.bookingId.isEmpty) return null;
    List<BookingModel> list = const <BookingModel>[];
    if (_role == 'walker' && Get.isRegistered<WalkerBookingsController>()) {
      list = Get.find<WalkerBookingsController>().bookings.toList();
    } else if (_role != 'walker' && Get.isRegistered<SitterBookingsController>()) {
      list = Get.find<SitterBookingsController>().bookings.toList();
    }
    return bookingFor661(a, list);
  }

  Widget _tile(BuildContext context, MyApplication651 a, Color accent) {
    final svc = careName677(a.serviceType);
    // 677 — « Chez toi » / « Chez le propriétaire », sur sa ligne : le titre, à côté de la pastille, est étroit.
    final place = serviceLocationFamily(a.serviceType) != ServiceLocationFamily.sitting
        ? ''
        : carePlaceLine677(
            serviceType: a.serviceType,
            location: a.serviceLocation,
            chosen: a.placeChosen667,
            viewerIsOwner: false,
          );
    final name =
        a.ownerFirstName.isNotEmpty ? a.ownerFirstName : 'ux651_owner_fallback'.tr;
    final booking = _bookingOf(a);
    final view = providerCandStep661(a, booking: booking);
    final pillSpec = provPill661(view.step);
    // 661 (PAM, finition) — pastille sobre : « À faire » jaune doux, les
    // autres étapes neutres (palette des événements pas encore validée).
    final bool todoPill = pillSpec.key == 'home661_todo_chip';
    final highlighted = widget.highlightId != null && widget.highlightId == a.id;
    // 663 — proposition à traiter : aussi quand la candidature est déjà
    // choisie et pas encore payée.
    final bool toAnswer = offerToAnswer663(a);
    final bool marked = toAnswer || highlighted;
    return Container(
      key: ValueKey<String>('ux651_app_${a.id}'),
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      decoration: BoxDecoration(
        color: G662.surface(context),
        borderRadius: BorderRadius.circular(U661.rCard),
        border: Border.all(
          color: marked ? U661.accentLine(context, accent) : G662.line(context),
          width: marked ? 1.5 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              // 676 (point 8) — la photo et le nom ouvrent la fiche du propriétaire.
              ProfileTap676(
                key: ValueKey<String>('app676_face_${a.id}'),
                id: a.ownerId,
                role: 'owner',
                name: a.ownerFirstName,
                avatar: a.ownerAvatarUrl,
                child: Avatar662(
                  initial: (name.isNotEmpty ? name[0] : '?').toUpperCase(),
                  accent: _ownerRed651,
                  size: 42,
                  image: a.ownerAvatarUrl.startsWith('http')
                      ? NetworkImage(a.ownerAvatarUrl)
                      : null,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    // 657 — « Sarah · Garde à domi… » : le titre passe à la
                    // ligne au lieu d'être coupé (fr, es, de, it, pt).
                    ProfileTap676(
                      key: ValueKey<String>('app676_name_${a.id}'),
                      id: a.ownerId,
                      role: 'owner',
                      name: a.ownerFirstName,
                      avatar: a.ownerAvatarUrl,
                      child: KeyedSubtree(
                        key: ValueKey<String>('ux651_app_title_${a.id}'),
                        child: Text(svc.isEmpty ? name : '$name · $svc',
                            style: T661.cardTitle(context).copyWith(fontSize: 16)),
                      ),
                    ),
                    const SizedBox(height: 2),
                    if (place.isNotEmpty)
                      Text(place, key: ValueKey<String>('app677_place_${a.id}'), style: G662.caption(context)),
                  ],
                ),
              ),
              const SizedBox(width: U661.s1),
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 132),
                child: KeyedSubtree(
                  key: ValueKey<String>('suivi661_pill_${a.id}'),
                  child: Pill662(
                    label: pillSpec.key.tr,
                    tone: todoPill ? Pill661Tone.todo : Pill661Tone.neutral,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          // 677 — l'animal et les dates sur toute la largeur : à côté de la pastille, la plage était coupée.
          KeyedSubtree(
            // Lot 9 (BOB B) — « à ~8 km », le chiffre du serveur.
            key: ValueKey<String>('ux651_app_line_${a.id}'),
            child: CareText677(<String>[
              a.petName,
              _slots663[a.id] ?? a.dates, // 663 (D2) — créneau d'une promenade, sinon les dates
              if (a.distanceKm655 != null)
                'post655_dist'.tr.replaceAll(
                    '{d}', approxKm655(a.distanceKm655!)),
            ]
                .where((s) => s.isNotEmpty)
                .join(' · '),
                style: G662.caption(context)),
          ),
          // 661 — statut · ce que tu touches · prochaine étape (qui agit) ·
          // un bouton au plus. Remplace la ligne « autre profil retenu »
          // (BOB 06/12) : c'est l'étape `otherChosen`.
          // La proposition en attente a son propre encadré (montant que tu
          // toucherais, échéance, Accepter / Refuser) : pas de doublon.
          if (view.step != ProvStep661.offerReceived)
            _suiviBlock(context, a, name, accent, view, booking),
          if (toAnswer) _offerBox(context, a, name, accent),
          // 665 — mon prix, tant que le propriétaire n'a pas choisi.
          if (!toAnswer && a.canPropose665) ...<Widget>[
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: Secondary662(
                key: ValueKey<String>('price665_mine_${a.id}'),
                label: (a.currentNet665 == null ? 'price665_propose_first' : 'price665_propose').tr,
                icon: Icons.edit_rounded,
                accent: accent,
                height: U661.hTap,
                loading: _busy.contains(a.id),
                onTap: _busy.contains(a.id) ? null : () => _myPrice665(a),
              ),
            ),
          ],
          // 655 (audit P3-30) — la demande et la conversation à un geste.
          if (a.postId.isNotEmpty || a.ownerId.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: U661.s1,
              runSpacing: 6,
              children: <Widget>[
                if (a.postId.isNotEmpty)
                  _linkChip(
                    context,
                    key: 'ux655_app_post_${a.id}',
                    icon: Icons.assignment_outlined,
                    label: 'ux655_see_request'.tr,
                    color: accent,
                    onTap: () => _openPost(a),
                  ),
                if (a.ownerId.isNotEmpty)
                  _linkChip(
                    context,
                    key: 'ux655_app_chat_${a.id}',
                    icon: Icons.chat_bubble_outline_rounded,
                    label: 'ux655_write_to'.tr.replaceAll('{name}', name),
                    color: accent,
                    onTap: () => _openChat(a, name),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  /// 661 — bloc de suivi d'une candidature.
  Widget _suiviBlock(BuildContext context, MyApplication651 a, String name,
      Color accent, ProvCandView661 v, BookingModel? booking) {
    final who = v.whoLabel(name);
    final String nextLabel = who.isEmpty
        ? 'suivi661_next_label'.tr
        : '${'suivi661_next_label'.tr} · $who';
    final bool showButton = v.action != ProvAction661.none &&
        v.action != ProvAction661.answer &&
        v.actionLabel.isNotEmpty;
    return Padding(
      key: ValueKey<String>('suivi661_block_${a.id}'),
      padding: const EdgeInsets.only(top: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          KeyedSubtree(
            key: ValueKey<String>('suivi661_status_${a.id}'),
            child: Text(v.status, style: T661.bodyStrong(context)),
          ),
          if (v.price.isNotEmpty) ...<Widget>[
            const SizedBox(height: 2),
            KeyedSubtree(
              key: ValueKey<String>('suivi661_price_${a.id}'),
              child: Text(v.price,
                  style: T661.amount(context).copyWith(fontWeight: FontWeight.w600, fontSize: 14.5)),
            ),
          ],
          const SizedBox(height: 8),
          KeyedSubtree(
            key: ValueKey<String>('suivi661_next_label_${a.id}'),
            child: Text(
              nextLabel,
              style: T661.caption(context,
                      color: v.who == ProvWho661.you ? U661.ink(context) : G662.soft(context))
                  .copyWith(fontWeight: FontWeight.w600, fontSize: 12.5),
            ),
          ),
          const SizedBox(height: 2),
          KeyedSubtree(
            key: ValueKey<String>('suivi661_next_${a.id}'),
            child: Text(v.next, style: T661.body(context).copyWith(fontSize: 14)),
          ),
          if (showButton) ...<Widget>[
            const SizedBox(height: 12),
            Primary661(
              key: ValueKey<String>('suivi661_btn_${a.id}'),
              label: v.actionLabel,
              accent: accent,
              height: 48,
              onTap: () => _runAction(context, a, v, booking, accent),
            ),
          ],
        ],
      ),
    );
  }

  void _runAction(BuildContext context, MyApplication651 a, ProvCandView661 v,
      BookingModel? booking, Color accent) {
    switch (v.action) {
      case ProvAction661.payout:
        hubWalletLink0912(_role).onTap();
        return;
      case ProvAction661.enterCode:
        if (booking != null) {
          final s = classifyHub0812(booking, isOwner: false);
          hubPrimaryAction0812(context, booking, s,
                  role: _role,
                  accent: accent,
                  openDetail: (b) => openTodoDetail661(b, role: _role))
              .run();
          return;
        }
        break;
      case ProvAction661.openBooking:
        if (booking != null) {
          openTodoDetail661(booking, role: _role);
          return;
        }
        break;
      case ProvAction661.none:
      case ProvAction661.answer:
        return;
    }
    // Réservation pas encore chargée ici : l'onglet Réservations la montre.
    Get.until((r) => r.isFirst);
    openMainTab(3);
  }

  Widget _linkChip(BuildContext context,
      {required String key,
      required IconData icon,
      required String label,
      required Color color,
      required VoidCallback onTap}) {
    // 661 (PAM, finition) — gestes secondaires neutres (contour fin, texte
    // anthracite), plus de teinte du rôle.
    final BorderRadius r = BorderRadius.circular(U661.rChip);
    return Material(
      color: G662.surface(context),
      borderRadius: r,
      child: InkWell(
        key: ValueKey<String>(key),
        borderRadius: r,
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: U661.hTap),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(borderRadius: r, border: Border.all(color: G662.line(context))),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Icon(icon, size: 16, color: G662.soft(context)),
              const SizedBox(width: 6),
              Flexible(
                child: OneLine657(child: Text(
                  label,
                  maxLines: 1,
                  style: T661.bodyStrong(context).copyWith(fontSize: 13.5),
                )),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openPost(MyApplication651 a) async {
    if (!Get.isRegistered<PostRepository>()) return;
    final post = await Get.find<PostRepository>().getPostById(a.postId);
    if (!mounted) return;
    if (post == null) {
      CustomSnackbar.showInfo(
          title: 'ux655_see_request'.tr, message: 'ux655_request_gone'.tr);
      return;
    }
    await Get.to(() => NotificationPostViewScreen(post: post));
  }

  Future<void> _openChat(MyApplication651 a, String name) async {
    final role = (widget.role ?? viewerRoleNow()).toLowerCase();
    try {
      Map<String, dynamic> res;
      if (role == 'walker' && Get.isRegistered<WalkerRepository>()) {
        res = await Get.find<WalkerRepository>()
            .startConversationByWalker(ownerId: a.ownerId);
      } else if (Get.isRegistered<SitterRepository>()) {
        res = await Get.find<SitterRepository>()
            .startConversationBySitter(ownerId: a.ownerId);
      } else {
        return;
      }
      final conv = res['conversation'];
      final convId =
          conv is Map ? (conv['id'] ?? conv['_id'] ?? '').toString() : '';
      if (convId.isEmpty || !mounted) return;
      await Get.to(() => SitterIndividualChatScreen(
            conversationId: convId,
            contactName: name,
            contactImage: a.ownerAvatarUrl,
          ));
    } catch (e) {
      final msg = e is ApiException && e.message.trim().isNotEmpty
          ? e.message.trim()
          : 'ux651_offer_error'.tr;
      CustomSnackbar.showError(title: 'common_error'.tr, message: msg);
    }
  }

  Widget _offerBox(
      BuildContext context, MyApplication651 a, String name, Color accent) {
    final o = a.offer!;
    final net = CurrencyHelper.format(o.currency, o.netFor(a.commissionRate));
    final currentNet = a.net != null
        ? CurrencyHelper.format(a.currency, a.net!)
        : (a.total != null ? CurrencyHelper.format(a.currency, a.total!) : '');
    final until = o.expiresAt == null
        ? ''
        // 657 — « 8 déc. à 22 h » : l'heure passe par TimePhrase656.
        : '${DateFormat.MMMd(Get.locale?.languageCode ?? 'fr').format(o.expiresAt!.toLocal())} '
            '${TimePhrase656.atDate(o.expiresAt!.toLocal())}';
    final busy = _busy.contains(a.id);
    // 661 (PAM, finition) — proposition reçue : encart crème, montant
    // anthracite, « Accepter » plein (couleur du profil), « Refuser » au
    // contour fin.
    return Container(
      key: ValueKey<String>('ux651_offer_${a.id}'),
      margin: const EdgeInsets.only(top: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: G662.quiet(context),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Icon(Icons.local_offer_outlined, size: 18, color: G662.muted(context)),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  // 655 (audit 12) — le prestataire lit ce qu'IL recevrait,
                  // pas le total frais compris payé par le propriétaire.
                  'ux655_offer_title_net'
                      .tr
                      .replaceAll('{name}', name)
                      .replaceAll('{amount}', net),
                  style: T661.bodyStrong(context),
                ),
              ),
            ],
          ),
          if (currentNet.isNotEmpty) ...<Widget>[
            const SizedBox(height: 4),
            Text('ux655_offer_instead'.tr.replaceAll('{current}', currentNet),
                style: T661.body(context).copyWith(fontSize: 14)),
          ],
          // 663 — déjà choisi(e) : la proposition arrive avant le paiement.
          if (a.status == 'accepted') ...<Widget>[
            const SizedBox(height: 4),
            KeyedSubtree(
              key: ValueKey<String>('prix663_prov_chosen_${a.id}'),
              child: Text(
                'prix663_prov_chosen'.tr.replaceAll('{name}', name),
                style: G662.caption(context),
              ),
            ),
          ],
          if (until.isNotEmpty) ...<Widget>[
            const SizedBox(height: 2),
            Text('ux651_offer_until'.tr.replaceAll('{date}', until), style: G662.caption(context)),
          ],
          const SizedBox(height: 14),
          Primary661(
            key: ValueKey<String>('ux651_accept_${a.id}'),
            label: 'suivi661_accept'.tr,
            accent: accent,
            height: U661.hTap,
            loading: busy,
            onTap: busy ? null : () => _answer(a, true),
          ),
          const SizedBox(height: 8),
          Secondary662(
            key: ValueKey<String>('ux651_decline_${a.id}'),
            label: 'suivi661_refuse'.tr,
            height: U661.hTap,
            onTap: busy ? null : () => _answer(a, false),
          ),
          if (a.canPropose665) ...<Widget>[
            const SizedBox(height: 8),
            Secondary662(
              key: ValueKey<String>('price665_counter_${a.id}'),
              label: 'price665_counter'.tr,
              icon: Icons.edit_rounded,
              accent: accent,
              height: U661.hTap,
              onTap: busy ? null : () => _myPrice665(a),
            ),
          ],
          const SizedBox(height: 8),
          Text('suivi661_refuse_hint'.tr, style: G662.caption(context)),
        ],
      ),
    );
  }
}

/// Carte « Mes candidatures » de l'accueil gardien / promeneur. Charge la
/// liste une fois (silencieuse en cas d'erreur) pour afficher le nombre et
/// « Un prix t'attend » quand une proposition attend une réponse.
class MyApplicationsEntry651 extends StatefulWidget {
  const MyApplicationsEntry651({super.key, required this.role, this.loader});

  final String role;
  final MyApplicationsLoader651? loader;

  @override
  State<MyApplicationsEntry651> createState() => _MyApplicationsEntry651State();
}

class _MyApplicationsEntry651State extends State<MyApplicationsEntry651>
    with WidgetsBindingObserver {
  int _count = 0;
  int _offers = 0;
  Worker? _ping;
  bool _busy = false;
  bool _again = false;

  @override
  void initState() {
    super.initState();
    // 651b (ZOE) — à jour aussi au retour au premier plan et à l'arrivée
    // d'une notification de candidature / prix (plus seulement à l'ouverture).
    WidgetsBinding.instance.addObserver(this);
    _ping = ever<int>(myApplicationsPing651, (_) => unawaited(_refresh()));
    unawaited(_refresh());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(_refresh());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _ping?.dispose();
    super.dispose();
  }

  /// Une seule requête à la fois ; un appel pendant la requête en relance
  /// une seule à la fin (socket + push du même évènement = 2 appels).
  Future<void> _refresh() async {
    if (_busy) {
      _again = true;
      return;
    }
    _busy = true;
    try {
      await _load();
    } finally {
      _busy = false;
    }
    if (_again && mounted) {
      _again = false;
      await _refresh();
    }
  }

  Future<void> _load() async {
    try {
      final raw = widget.loader != null
          ? await widget.loader!()
          : await Get.find<SitterRepository>().getMyApplicationsRaw();
      final items = raw.map((m) => MyApplication651.fromJson(m)).toList();
      ProviderApps661.put(widget.role, items); // 661 — réserve partagée
      if (!mounted) return;
      setState(() {
        _count = items.length;
        _offers = items.where(offerToAnswer663).length;
      });
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'mes_candidatures_carte', error: e, stack: st);
      // Silencieux : la carte reste utilisable, l'écran affichera l'erreur.
    }
  }

  @override
  Widget build(BuildContext context) {
    final accent = AppColors.roleAccent(widget.role);
    // 667 — maquettes « accueils v2 » : « Mes candidatures (3) » en titre de
    // section, la carte crème dessous (case d'icône, phrase, chevron) ; « Un
    // prix t'attend » garde son contour de la couleur du profil.
    return Padding(
      padding: EdgeInsets.only(top: 10.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 8, 4, 12),
            child: OneLine657(
              child: Text(
                _count > 0 ? '${'ux651_my_apps_title'.tr} ($_count)' : 'ux651_my_apps_title'.tr,
                maxLines: 1,
                style: T661.title(context, 21),
              ),
            ),
          ),
          Card662(
            key: const ValueKey<String>('ux651_entry'),
            accent: accent,
            borderColor: _offers > 0 ? accent : null,
            padding: const EdgeInsets.all(16),
            onTap: () async {
              await Get.to(() => MyApplications651Screen(role: widget.role));
              if (mounted) await _refresh();
            },
            child: Row(
              children: <Widget>[
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: G662.quiet(context, accent: accent),
                    borderRadius: BorderRadius.circular(15),
                  ),
                  child: Icon(Icons.assignment_turned_in_rounded,
                      color: AppColors.accentOn(context, accent), size: 22),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    _offers > 0 ? 'ux651_entry_offer'.tr : 'ux651_entry_sub'.tr,
                    style: T661.body(context, color: _offers > 0 ? AppColors.accentOn(context, accent) : G662.soft(context))
                        .copyWith(fontSize: 14.5, fontWeight: _offers > 0 ? FontWeight.w700 : FontWeight.w400),
                  ),
                ),
                Icon(Icons.chevron_right_rounded, color: AppColors.accentOn(context, accent)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}


// ───────────── 655 — diagnostic « Impossible de charger » (Daniel : la cause) ─────────────

/// Journal (debug) des chargements de « Mes candidatures » : lu par le pilote
/// du banc. Jamais d'identifiant de compte ni de jeton.
final List<String> candLoadJournal655 = <String>[];

void candLoadLog655(String line) {
  if (!kDebugMode) return;
  final t = DateTime.now().toIso8601String().substring(11, 23);
  candLoadJournal655.add('$t $line');
  if (candLoadJournal655.length > 400) candLoadJournal655.removeAt(0);
  debugPrint('[CAND655] $line');
}

/// « Type : message | 1re ligne de pile utile ». Pure.
String describeLoadError655(Object e, StackTrace? st) {
  final msg = e is ApiException
      ? 'ApiException(${e.statusCode ?? '-'}) ${e.message}'
      : '${e.runtimeType}: $e';
  final line = (st?.toString() ?? '')
      .split('\n')
      .map((l) => l.trim())
      .firstWhere((l) => l.contains('package:hopetsit/'), orElse: () => '');
  final short = msg.length > 220 ? '${msg.substring(0, 220)}…' : msg;
  return line.isEmpty ? short : '$short | $line';
}

/// `app_candidatures_erreur_<type>` : statut HTTP, sinon le type d'erreur. Pure.
String candLoadErrorEvent655(Object e) {
  String type;
  if (e is ApiException) {
    type = e.statusCode != null ? 'http_${e.statusCode}' : 'api';
    final m = e.message.toLowerCase();
    if (e.statusCode == null && m.contains('token')) type = 'jeton';
  } else {
    type = e.runtimeType.toString();
  }
  return funnelName654('app_candidatures_erreur_$type');
}
