// 667 — « ALORS, CETTE RENCONTRE ? » (propriétaire).
//
// Ouvert par la notification d'après rencontre et par la carte du fil. Le but :
// finir la réservation, sans forcer et sans supposer que la rencontre a eu
// lieu.
//   · montants = ceux du serveur (candidature ou réservation), jamais calculés ;
//   · « Continuer ma réservation » → le récapitulatif de paiement EXISTANT :
//     rien n'est débité avant l'appui sur « Payer » ;
//   · dates, prix, discussion, autres candidats, rencontre reportée, arrêt.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/chat_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/services/track667.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/meet_time667.dart';
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaDetailBar667;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/chat_shared/chat_change667.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/meet667/book_now667.dart';
import 'package:hopetsit/views/meet667/meet_home667.dart' show meetPeerOf667;
import 'package:hopetsit/views/meet667/meet_card667.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/views/meet667/meet_sheet667.dart';
import 'package:hopetsit/views/meet667/why667.dart';
import 'package:hopetsit/views/payment/money0812.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show Face667, FaceStack667, HomeBackdrop667;
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

Future<void>? openMeetAfter667(String conversationId, {MeetPeer667? peer}) =>
    Get.to<void>(() => MeetAfterScreen667(conversationId: conversationId, peer: peer));

/// Détail du prix à montrer : prestation + frais = total, tel que le serveur
/// l'a posé. [price] / [fee] null = seul le total est sûr.
@immutable
class AfterPrice667 {
  const AfterPrice667({required this.total, required this.currency, this.price, this.fee});
  final double total;
  final String currency;
  final double? price;
  final double? fee;

  String money(double v) => CurrencyHelper.format(currency, v);

  static AfterPrice667? ofApplication(ApplicationModel? a) {
    if (a == null) return null;
    final PayRecap661? r = payRecap661(a);
    return r == null ? null : AfterPrice667(total: r.total, currency: r.currency, price: r.price, fee: r.fee);
  }

  static AfterPrice667? ofSummary(Map<String, dynamic>? raw) {
    final PriceRecap0812? r = PriceRecap0812.fromSummary(raw);
    return r == null ? null : AfterPrice667(total: r.total, currency: r.currency, price: r.agreed, fee: r.fee);
  }
}

class MeetAfterScreen667 extends StatefulWidget {
  const MeetAfterScreen667({super.key, required this.conversationId, this.peer, this.now});
  final String conversationId;
  final MeetPeer667? peer;
  final DateTime? now;

  /// Test : détail de prix d'une réservation.
  @visibleForTesting
  static Future<Map<String, dynamic>?> Function(String bookingId)? summaryOverride;

  @override
  State<MeetAfterScreen667> createState() => _MeetAfterScreen667State();
}

class _MeetAfterScreen667State extends State<MeetAfterScreen667> {
  MeetConv667? _conv;
  ApplicationModel? _app;
  AfterPrice667? _price;
  MeetPeer667? _peer;
  bool _loading = true;
  bool _failed = false;
  bool _busy = false;

  static const Color _a = AppColors.primaryColor;

  @override
  void initState() {
    super.initState();
    _peer = widget.peer;
    track667(kEvMeetFollowOpen667);
    unawaited(_load());
  }

  Future<void> _load() async {
    if (mounted && !_loading) setState(() => _failed = false);
    MeetConv667? c;
    try {
      c = await PreMeetStore667.loadConversation(widget.conversationId);
      if (_peer == null) await _findPeer();
      final ChatContext0812? x = c?.context;
      if (x?.applicationId != null) {
        _app = applicationById667(x!.applicationId);
        // Ouvert depuis une notification, app fermée : la liste n'est pas
        // encore là.
        final ApplicationsController apps = applications667();
        await apps.loadApplications();
        _app = applicationById667(x.applicationId) ?? _app;
      }
      _price = AfterPrice667.ofApplication(_app);
      if (x?.bookingId != null && x!.state == 'booking_waiting_payment') _price = await _summary(x.bookingId!) ?? _price;
      // Dernier recours : le total du contexte, lui aussi lu du serveur.
      if (_price == null && x?.price != null && x!.isOwner) {
        _price = AfterPrice667(total: x.price!.amount, currency: x.price!.currency);
      }
    } catch (_) {
      c = null;
    }
    if (!mounted) return;
    setState(() {
      _conv = c;
      _loading = false;
      _failed = c == null;
    });
  }

  Future<AfterPrice667?> _summary(String bookingId) async {
    try {
      if (MeetAfterScreen667.summaryOverride != null) {
        return AfterPrice667.ofSummary(await MeetAfterScreen667.summaryOverride!(bookingId));
      }
      final dynamic r = await Get.find<ApiClient>().get('/bookings/$bookingId/price-summary', requiresAuth: true);
      return r is Map ? AfterPrice667.ofSummary(Map<String, dynamic>.from(r)) : null;
    } catch (_) {
      return null;
    }
  }

  /// La même rencontre dans `/pre-meet667/mine` : prénom, photo et animal de
  /// l'autre personne, même sans demande publiée.
  PreMeet667? get _mine {
    for (final PreMeet667 m in PreMeetStore667.mine) {
      if (m.conversationId == widget.conversationId && m.otherName.isNotEmpty) return m;
    }
    return null;
  }

  /// Nom et photo : mes rencontres, sinon la conversation de la liste.
  Future<void> _findPeer() async {
    final PreMeet667? m = _mine;
    if (m != null) {
      _peer = meetPeerOf667(m);
      return;
    }
    try {
      if (!Get.isRegistered<ChatController>()) Get.put(ChatController(Get.find<ChatRepository>()));
      final ChatController ctl = Get.find<ChatController>();
      if (!ctl.conversations.any((c) => c.id == widget.conversationId)) await ctl.reloadConversations();
      for (final c in ctl.conversations) {
        if (c.id == widget.conversationId) {
          _peer = MeetPeer667(name: c.contactName, image: c.contactImage, id: c.contactId, role: c.contactRole);
        }
      }
    } catch (_) {/* prénom manquant : mot neutre */}
  }

  MeetPeer667 get _who => _peer ?? const MeetPeer667(name: '');
  String get _first => _who.first;
  ChatContext0812? get _ctx => _conv?.context;
  String get _pet {
    final String p = chatPetsLabel0812(_ctx?.petNames ?? const <String>[]);
    return p.isNotEmpty ? p : (_mine?.petName ?? '');
  }

  Future<void> _run(Future<void> Function() f) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await f();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _continue() => _run(() async {
        track667(kEvMeetBook667);
        await bookNow667(context, ctx: _ctx, peerId: _who.id, peerRole: _who.role);
        await _load();
      });

  Future<void> _dates() => _run(() async {
        if (await openChangeDates667(context, ctx: _ctx!, peerFirst: _first, accent: _a)) await _load();
      });

  Future<void> _offer() => _run(() async {
        if (await openOwnerPrice667(context, applicationId: _ctx!.applicationId!, peerFirst: _first, accent: _a)) await _load();
      });

  void _chat() {
    // La conversation est d'ordinaire juste dessous : on y revient.
    if (widget.peer != null && Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    } else {
      unawaited(DeepLinkService.instance.openRoute('/chat/${widget.conversationId}'));
    }
  }

  Future<void> _others() => _run(() async {
        await PostCandidatesSheet.show(context: context, postId: _ctx!.postId!, highlightApplicationId: _ctx!.applicationId);
        await _load();
      });

  Future<bool> _outcome(String o) async {
    final PreMeet667? m = _conv?.meet;
    if (m == null) return false;
    try {
      await PreMeetStore667.act(m, 'outcome', <String, dynamic>{'outcome': o});
      track667(switch (o) {
        'happened' => kEvMeetHappened667,
        'postponed' => kEvMeetPostponed667,
        'stop' => kEvMeetStopped667,
        _ => 'app_meet_pas_eu_lieu',
      });
      return true;
    } catch (e) {
      CustomSnackbar.showError(title: 'meet667_eyebrow'.tr, message: meetErrorText667(e));
      await _load();
      return false;
    }
  }

  /// Reportée (→ un nouveau créneau tout de suite) ou pas eu lieu.
  Future<void> _postponed() async {
    final String? pick = await showRexSheet667<String>(
      context,
      accent: _a,
      title: 'meet667_post_title'.tr,
      body: (BuildContext c) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          RexRow667(
            key: const ValueKey<String>('meet667_post_move'),
            icon: Icons.event_repeat_rounded,
            label: 'meet667_post_move'.tr,
            sub: 'meet667_post_move_sub'.tr,
            accent: _a,
            onTap: () => Navigator.of(c).pop('postponed'),
          ),
          RexRow667(
            key: const ValueKey<String>('meet667_post_not'),
            icon: Icons.event_busy_rounded,
            label: 'meet667_post_not'.tr,
            sub: 'meet667_post_not_sub'.tr,
            accent: _a,
            onTap: () => Navigator.of(c).pop('not_happened'),
          ),
        ],
      ),
    );
    if (pick == null || !mounted) return;
    await _run(() async {
      if (!await _outcome(pick)) return;
      await _load();
      final MeetConv667? c = _conv;
      if (!mounted || c == null) return;
      if (pick == 'postponed' && c.canPropose) {
        await showMeetSheet667(
          context,
          conversationId: widget.conversationId,
          conv: c,
          peerName: _who.name,
          peerImage: _who.image,
          accent: _a,
        );
        await _load();
      }
    });
  }

  Future<void> _stop() async {
    final bool ok = await showAppConfirmDialog(
          context,
          title: 'meet667_stop_title'.tr,
          message: 'meet667_stop_body'.tr.replaceAll('{name}', _first),
          confirmLabel: 'meet667_stop_yes'.tr,
          cancelLabel: 'common_cancel'.tr,
          destructive: true,
          icon: Icons.notifications_off_rounded,
          accent: _a,
        ) ==
        true;
    if (!ok || !mounted) return;
    await _run(() async {
      if (await _outcome('stop') && mounted) {
        CustomSnackbar.showSuccess(title: 'meet667_eyebrow'.tr, message: 'meet667_stopped'.tr);
        Navigator.of(context).maybePop();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    U661.bg(context, accent: _a);
    return Scaffold(
      key: const ValueKey<String>('meet667_after_screen'),
      backgroundColor: D667.page(context),
      appBar: ResaDetailBar667(title: 'meet667_eyebrow'.tr, accent: _a),
      body: HomeBackdrop667(
        accent: _a,
        child: _loading
            ? const Center(child: CircularProgressIndicator(strokeWidth: 2.6, color: _a))
            : (_failed ? _error(context) : _body(context)),
      ),
    );
  }

  Widget _error(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              const Rex667(RexPose667.heart, size: 120),
              const SizedBox(height: 16),
              Text('meet667_load_error'.tr, textAlign: TextAlign.center, style: inter667(size: 16, color: D667.ink(context))),
              const SizedBox(height: 16),
              Primary661(
                key: const ValueKey<String>('meet667_after_retry'),
                label: 'common_retry'.tr,
                icon: Icons.refresh_rounded,
                accent: _a,
                onTap: () {
                  setState(() => _loading = true);
                  unawaited(_load());
                },
              ),
              Link661(label: 'meet667_a_chat'.tr, onTap: _chat),
            ],
          ),
        ),
      );

  Widget _body(BuildContext context) {
    final ChatContext0812? x = _ctx;
    final PreMeet667? m = _conv!.meet;
    final bool paid = x?.state == 'booking_paid' || x?.state == 'booking_done';
    final BookPath667 path = bookPath667(x, _app, peerRole: _who.role);
    final bool pending = x != null && const <String>{'application_waiting_owner', 'offer_waiting_provider'}.contains(x.state);
    final bool canDates = pending && x.postId != null;
    final bool canOffer = pending && x.applicationId != null && ownerCanOffer667(_app);
    final bool canOthers = x?.postId != null && !paid;
    final List<Widget> tiles = <Widget>[
      if (canDates) _tile(context, 'dates', Icons.edit_calendar_rounded, 'meet667_a_dates'.tr, _dates),
      if (canOffer) _tile(context, 'price', Icons.sell_outlined, 'meet667_a_price'.tr, _offer),
      _tile(context, 'chat', Icons.chat_bubble_outline_rounded, 'meet667_a_chat'.tr, () async => _chat()),
      if (canOthers) _tile(context, 'others', Icons.groups_2_outlined, 'meet667_a_others'.tr, _others),
    ];
    return ListView(
      padding: EdgeInsets.fromLTRB(16, 4, 16, 24 + appBottomInset(context)),
      children: <Widget>[
        const Center(child: Rex667(RexPose667.happy, size: 120)),
        const SizedBox(height: 8),
        Semantics(
          header: true,
          child: Text(
            (paid ? 'meet667_after_booked' : 'meet667_after_title').tr,
            textAlign: TextAlign.center,
            style: pop667(size: 25, color: D667.ink(context)),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          paid
              ? 'meet667_after_booked_sub'.tr.replaceAll('{name}', _first)
              : (_pet.isEmpty ? 'meet667_after_sub0' : 'meet667_after_sub').tr.replaceAll('{pet}', _pet).replaceAll('{name}', _first),
          key: const ValueKey<String>('meet667_after_sub'),
          textAlign: TextAlign.center,
          style: inter667(size: 16, color: D667.soft(context)),
        ),
        const SizedBox(height: 16),
        _recapCard(context),
        const SizedBox(height: 14),
        if (paid)
          Primary661(
            key: const ValueKey<String>('meet667_after_booking'),
            label: 'bh0812_a_see'.tr,
            icon: Icons.event_note_rounded,
            accent: _a,
            onTap: () => unawaited(DeepLinkService.instance.openRoute('/bookings/${x!.bookingId}')),
          )
        else if (path != BookPath667.none)
          Primary661(
            key: const ValueKey<String>('meet667_continue'),
            label: 'meet667_continue'.tr,
            icon: Icons.arrow_forward_rounded,
            accent: _a,
            height: 56,
            loading: _busy,
            twoLines: true,
            onTap: _continue,
          ),
        if (!paid)
          RexNote667(
            key: const ValueKey<String>('meet667_after_note'),
            text: 'meet667_nodebit'.tr,
            accent: _a,
            icon: Icons.lock_outline_rounded,
          ),
        if (!paid) ...<Widget>[
          const SizedBox(height: 8),
          _grid(context, tiles),
          if (m?.canOutcome == true)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: RexLinks667(
                accent: _a,
                links: <RexLink667>[
                  RexLink667('meet667_a_postponed'.tr, _busy ? null : () => unawaited(_postponed()), key: const ValueKey<String>('meet667_a_postponed')),
                  RexLink667('meet667_a_stop'.tr, _busy ? null : () => unawaited(_stop()), key: const ValueKey<String>('meet667_a_stop')),
                ],
              ),
            ),
          const SizedBox(height: 14),
          WhyCard667(accent: _a),
        ],
      ],
    );
  }

  Widget _recapCard(BuildContext context) {
    final ChatContext0812? x = _ctx;
    final PreMeet667? m = _conv!.meet;
    final String service = x == null
        ? ''
        : careLabel677(
            serviceType: x.serviceType,
            location: x.serviceLocation,
            chosen: x.placeChosen,
            viewerIsOwner: x.isOwner,
          );
    final String slot = x == null ? '' : chatSlotLabel0812(x, now: widget.now);
    Widget line(String label, String value, {Key? key, bool total = false}) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: <Widget>[
              Flexible(
                child: Text(
                  label,
                  style: total
                      ? pop667(size: 16, color: D667.ink(context))
                      : inter667(size: 14.5, color: D667.soft(context)),
                ),
              ),
              const SizedBox(width: 12),
              Flexible(
                child: Text(
                  value,
                  key: key,
                  textAlign: TextAlign.end,
                  style: total ? T661.amount(context, total: true) : T661.bodyStrong(context),
                ),
              ),
            ],
          ),
        );
    return Container(
      key: const ValueKey<String>('meet667_after_recap'),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rCard),
        boxShadow: D667.cardShadow(context, _a, main: true),
      ),
      child: Column(
        children: <Widget>[
          Row(
            children: <Widget>[
              FaceStack667(
                size: 56,
                overlap: 14,
                faces: <Widget>[
                  Face667(
                    name: _who.name,
                    url: _who.image,
                    size: 56,
                    accent: _who.role == 'walker' ? AppColors.walkerAccent : AppColors.sitterAccent,
                  ),
                  if (_pet.isNotEmpty) Face667(name: _pet, url: x?.petPhoto ?? '', icon: Icons.pets_rounded, size: 56, accent: _a),
                ],
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      _pet.isEmpty ? _first : 'meet667_pair'.tr.replaceAll('{pet}', _pet).replaceAll('{name}', _first),
                      style: pop667(size: 17, color: D667.ink(context)),
                    ),
                    if (m != null)
                      Text(
                        'meet667_met'.tr.replaceAll('{when}', meetWhen667(m.startAt, m.tz, now: widget.now)),
                        style: inter667(size: 13, color: D667.soft(context)),
                      ),
                  ],
                ),
              ),
            ],
          ),
          Divider661(vertical: 12),
          if (service.isNotEmpty) line('meet667_l_service'.tr, loosePlace677(service)),
          if (slot.isNotEmpty) line('meet667_l_dates'.tr, slot),
          if (_price?.price != null) line('meet667_l_price'.tr, _price!.money(_price!.price!), key: const ValueKey<String>('meet667_price')),
          if (_price?.fee != null) line('meet667_l_fee'.tr, _price!.money(_price!.fee!), key: const ValueKey<String>('meet667_fee')),
          if (_price != null) ...<Widget>[
            Divider661(vertical: 6),
            line('meet667_l_total'.tr, _price!.money(_price!.total), key: const ValueKey<String>('meet667_total'), total: true),
          ] else if (x != null)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                (x.tbd ? 'meet667_no_dates' : 'meet667_no_price').tr.replaceAll('{name}', _first),
                key: const ValueKey<String>('meet667_noprice'),
                style: inter667(size: 13.5, color: D667.soft(context)),
              ),
            ),
        ],
      ),
    );
  }

  /// Deux colonnes quand elles tiennent, sinon une (320 px, texte agrandi).
  Widget _grid(BuildContext context, List<Widget> tiles) => LayoutBuilder(
        builder: (BuildContext c, BoxConstraints box) {
          final bool one = box.maxWidth < 330 || MediaQuery.textScalerOf(c).scale(10) >= 12.5;
          final double w = one ? box.maxWidth : (box.maxWidth - 10) / 2;
          return Wrap(
            spacing: 10,
            runSpacing: 10,
            children: <Widget>[
              // Nombre impair : la dernière prend toute la largeur (pas de trou).
              for (int i = 0; i < tiles.length; i++)
                SizedBox(width: i == tiles.length - 1 && tiles.length.isOdd ? box.maxWidth : w, child: tiles[i]),
            ],
          );
        },
      );

  Widget _tile(BuildContext context, String key, IconData icon, String label, Future<void> Function() onTap) => Semantics(
        button: true,
        child: Material(
          color: D667.card(context),
          borderRadius: BorderRadius.circular(18),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: ValueKey<String>('meet667_a_$key'),
            onTap: _busy ? null : () => unawaited(onTap()),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 60),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                child: Row(
                  children: <Widget>[
                    Icon(icon, size: 21, color: D667.accent(context, _a)),
                    const SizedBox(width: 10),
                    Expanded(child: Text(label, style: inter667(size: 14.5, weight: FontWeight.w600, color: D667.ink(context), height: 1.25))),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
}
