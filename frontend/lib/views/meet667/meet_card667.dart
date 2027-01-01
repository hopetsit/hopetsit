// 667 — LA CARTE D'UNE RENCONTRE GRATUITE, la même partout :
//   · dans la conversation (elle évolue sur place) ;
//   · sur l'accueil des deux personnes ;
//   · dans Réservations › Rendez-vous, bien distincte d'une prestation payée
//     (mot-clé « Rencontre gratuite », cœur de Rex, jamais de montant).
//
// Le serveur est seul juge : un geste n'apparaît que si `can` est vrai. Rien
// n'est débité ni réservé ici ; « Réserver directement » reste toujours là pour
// le propriétaire : la rencontre n'est JAMAIS obligatoire.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/services/track667.dart';
import 'package:hopetsit/utils/address_route.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/meet_time667.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/meet667/book_now667.dart';
import 'package:hopetsit/views/meet667/meet_after667.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/views/meet667/meet_sheet667.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/de_nom667.dart';

/// Ce que la carte sait de l'autre personne.
@immutable
class MeetPeer667 {
  const MeetPeer667({required this.name, this.image = '', this.id = '', this.role = ''});
  final String name;
  final String image;
  final String id;
  final String role;
  String get first => ChatOpen0812.firstNameOf(name);
}

/// Faut-il proposer « Faites connaissance avant de réserver » ? Pure.
///
/// Seulement avant paiement, quand le serveur le permet (`canPropose`), qu'il
/// n'y a pas déjà une rencontre dans ce fil et que la demande n'est pas finie.
bool showMeetInvite667(MeetConv667? c, {DateTime? now}) {
  if (c == null || !c.canPropose || c.meet != null) return false;
  final ChatContext0812? x = c.context;
  if (x == null) return true;
  if (const <String>{'application_not_chosen', 'booking_closed', 'booking_paid', 'booking_done'}.contains(x.state)) return false;
  // 671 (ZOE) — accepté, à payer : « Payer » est déjà en haut du fil et dans la barre. La rencontre reste dans la barre.
  if (x.isOwner && x.state == 'booking_waiting_payment') return false;
  final DateTime? end = DateTime.tryParse(x.endDay.isEmpty ? x.startDay : x.endDay);
  final DateTime n = now ?? DateTime.now();
  return end == null || !end.isBefore(DateTime(n.year, n.month, n.day));
}

/// Titre court d'une rencontre terminée sans suite. Pure (hors `.tr`).
String meetClosedText667(PreMeet667 m) {
  if (m.outcome == 'postponed') return 'meet667_st_postponed'.tr;
  if (m.outcome == 'not_happened') return 'meet667_st_not_happened'.tr;
  return switch (m.status) {
    'DECLINED' => 'meet667_st_declined'.tr,
    'CANCELLED' => 'meet667_st_cancelled'.tr,
    'EXPIRED' => 'meet667_st_expired'.tr,
    // NO_SHOW vient de la réponse de l'AUTRE : elle n'est jamais annoncée.
    _ => 'meet667_st_done'.tr,
  };
}

/// Phrase d'état, du point de vue de la personne connectée. Pure (hors `.tr`).
String meetStatusText667(PreMeet667 m, String first) {
  String f(String k) => k.tr.nom667('{name}', first);
  if (m.open) {
    if (m.myTurn) return f(m.status == 'RESCHEDULE_PROPOSED' ? 'meet667_st_new_slot' : 'meet667_st_invite');
    return f('meet667_st_waiting');
  }
  if (m.accepted && !m.after) return 'meet667_st_confirmed'.tr;
  return '';
}

/// Carte d'invitation : aucune rencontre dans ce fil.
class MeetInvite667 extends StatefulWidget {
  const MeetInvite667({
    super.key,
    required this.conversationId,
    required this.conv,
    required this.peer,
    required this.accent,
    this.compact = false,
    this.onChanged,
    this.onHide,
  });
  final String conversationId;
  final MeetConv667 conv;
  final MeetPeer667 peer;
  final Color accent;

  /// Clavier ouvert : une seule ligne.
  final bool compact;
  final VoidCallback? onChanged;
  final VoidCallback? onHide;

  @override
  State<MeetInvite667> createState() => _MeetInvite667State();
}

class _MeetInvite667State extends State<MeetInvite667> {
  bool _busy = false;

  /// 670 — la ligne réduite a été ouverte d'un appui.
  bool _open = false;

  Future<void> _organize() async {
    track667(kEvMeetOpen667);
    final PreMeet667? m = await showMeetSheet667(
      context,
      conversationId: widget.conversationId,
      conv: widget.conv,
      peerName: widget.peer.name,
      peerImage: widget.peer.image,
      accent: widget.accent,
    );
    if (m != null) {
      track667(kEvMeetProposed667);
      widget.onChanged?.call();
    }
  }

  Future<void> _book() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await bookNow667(context, ctx: widget.conv.context, peerId: widget.peer.id, peerRole: widget.peer.role);
      widget.onChanged?.call();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final MeetConv667 c = widget.conv;
    final String pet = chatPetsLabel0812(c.context?.petNames ?? const <String>[]);
    final String body = c.isOwner
        ? 'meet667_invite_body'.tr
        : (pet.isEmpty ? 'meet667_invite_body_p0' : 'meet667_invite_body_p')
            .tr
            .nom667('{pet}', pet)
            .nom667('{name}', widget.peer.first);
    final BookPath667 path = c.isOwner
        ? bookPath667(c.context, applicationById667(c.context?.applicationId), peerRole: widget.peer.role)
        : BookPath667.none;
    final bool canBook = path != BookPath667.none;
    final String total = bookTotal667(c.context, applicationById667(c.context?.applicationId));
    final bool priced = total.isNotEmpty && path != BookPath667.profile;
    // Petit téléphone (320 × 640) : la carte entière tient sous les messages.
    final bool small = MediaQuery.sizeOf(context).height < 700;
    Widget bookButton() => Primary661(
          key: const ValueKey<String>('meet667_invite_book'),
          label: priced ? 'r670_book'.tr.replaceAll('{amount}', total) : 'meet667_book_direct'.tr,
          trailing: Icons.arrow_forward_rounded,
          accent: widget.accent,
          twoLines: true,
          loading: _busy,
          onTap: _busy ? null : _book,
        );
    if (widget.compact && !_open) {
      return RexCard667(
        key: const ValueKey<String>('meet667_invite'),
        accent: widget.accent,
        // 670 — le propriétaire ouvre la carte entière (réserver, rencontre, plus tard) ; le prestataire n'a qu'une action.
        onTap: canBook ? () => setState(() => _open = true) : _organize,
        panel: RexPanel667(
          accent: widget.accent,
          eyebrow: (canBook ? 'r670_label' : 'meet667_eyebrow').tr,
          title: (canBook ? 'r670_title' : 'meet667_invite_cta').tr,
          pose: RexPose667.heart,
          compact: true,
        ),
        // Réserver reste à un seul appui, sauf clavier ouvert ou petit écran : les messages passent d'abord.
        children: <Widget>[if (canBook && !small && View.of(context).viewInsets.bottom <= 0) bookButton()],
      );
    }
    // 670 (pack « Réservation » de Daniel) — le propriétaire peut réserver : c'est la première action, avec le vrai total du
    // serveur ; la rencontre gratuite vient ensuite. Aucun prix connu : le bouton n'en écrit pas, le récapitulatif le dira.
    if (canBook) {
      return RexCard667(
        key: const ValueKey<String>('meet667_invite'),
        accent: widget.accent,
        panel: RexPanel667(
          accent: widget.accent,
          eyebrow: 'r670_label'.tr,
          title: 'r670_title'.tr,
          pose: RexPose667.heart,
          small: small,
          lines: <RexLine667>[if (!small) RexLine667('r670_body'.tr)],
        ),
        children: <Widget>[
          bookButton(),
          const SizedBox(height: 8),
          Secondary661(
            key: const ValueKey<String>('meet667_invite_cta'),
            label: 'r670_meet'.tr,
            icon: Icons.calendar_today_rounded,
            accent: widget.accent,
            onTap: _organize,
          ),
          if (widget.onHide != null)
            RexLinks667(
              accent: widget.accent,
              links: <RexLink667>[RexLink667('r670_later'.tr, widget.onHide, key: const ValueKey<String>('meet667_invite_hide'))],
            ),
        ],
      );
    }
    return RexCard667(
      key: const ValueKey<String>('meet667_invite'),
      accent: widget.accent,
      panel: RexPanel667(
        accent: widget.accent,
        eyebrow: 'meet667_eyebrow'.tr,
        title: 'meet667_invite_title'.tr,
        pose: RexPose667.heart,
        small: small,
        lines: <RexLine667>[if (!small) RexLine667(body)],
      ),
      children: <Widget>[
        Primary661(
          key: const ValueKey<String>('meet667_invite_cta'),
          label: 'meet667_invite_cta'.tr,
          icon: Icons.edit_calendar_rounded,
          accent: widget.accent,
          twoLines: true,
          onTap: _organize,
        ),
        if (widget.onHide != null)
          RexLinks667(
            accent: widget.accent,
            links: <RexLink667>[RexLink667('meet667_later'.tr, widget.onHide, key: const ValueKey<String>('meet667_invite_hide'))],
          ),
      ],
    );
  }
}

/// Carte d'UNE rencontre. [thread] : dans la conversation (titre = le
/// créneau) ; sinon accueil / Réservations (titre = « Rex rencontre Léa »).
class MeetCard667 extends StatefulWidget {
  const MeetCard667({
    super.key,
    required this.meet,
    required this.peer,
    required this.accent,
    this.conv,
    this.thread = true,
    this.compact = false,
    this.onChanged,
    this.onDraft,
    this.onOpenChat,
    this.now,
  });

  final PreMeet667 meet;
  final MeetConv667? conv;
  final MeetPeer667 peer;
  final Color accent;
  final bool thread;
  final bool compact;
  final VoidCallback? onChanged;

  /// Pose un message prêt dans le champ (prestataire, après la rencontre).
  final void Function(String text)? onDraft;

  /// Ouvre la conversation (accueil, Réservations).
  final VoidCallback? onOpenChat;
  final DateTime? now;

  @override
  State<MeetCard667> createState() => _MeetCard667State();
}

class _MeetCard667State extends State<MeetCard667> {
  String _busy = '';

  PreMeet667 get m => widget.meet;
  ChatContext0812? get _ctx => widget.conv?.context;
  String get _pet => m.petName.isNotEmpty ? m.petName : chatPetsLabel0812(_ctx?.petNames ?? const <String>[]);

  Future<void> _act(String action, {Map<String, dynamic> body = const <String, dynamic>{}, String? ok}) async {
    if (_busy.isNotEmpty) return;
    setState(() => _busy = action);
    try {
      await PreMeetStore667.act(m, action, body);
      track667(switch (action) {
        'accept' => kEvMeetAccepted667,
        'decline' => kEvMeetDeclined667,
        'cancel' => kEvMeetCancelled667,
        _ => switch (body['outcome']) {
            'happened' => kEvMeetHappened667,
            'postponed' => kEvMeetPostponed667,
            _ => kEvMeetStopped667,
          },
      });
      if (ok != null) CustomSnackbar.showSuccess(title: 'meet667_eyebrow'.tr, message: ok);
      widget.onChanged?.call();
    } catch (e) {
      CustomSnackbar.showError(title: 'meet667_eyebrow'.tr, message: meetErrorText667(e));
      if (e is ApiException && serverErrorCodeOf(e) != null) widget.onChanged?.call();
    } finally {
      if (mounted) setState(() => _busy = '');
    }
  }

  Future<void> _confirm(String action) async {
    final bool ok = await showAppConfirmDialog(
          context,
          title: 'meet667_${action}_title'.tr,
          message: 'meet667_${action}_body'.tr.nom667('{name}', widget.peer.first),
          confirmLabel: 'meet667_${action}_yes'.tr,
          cancelLabel: 'meet667_keep'.tr,
          destructive: true,
          icon: Icons.event_busy_rounded,
          accent: widget.accent,
        ) ==
        true;
    if (ok && mounted) await _act(action);
  }

  Future<void> _move() async {
    MeetConv667? c = widget.conv ?? PreMeetStore667.convs[m.conversationId];
    c ??= await PreMeetStore667.loadConversation(m.conversationId);
    if (!mounted) return;
    final PreMeet667? next = await showMeetSheet667(
      context,
      conversationId: m.conversationId,
      conv: c ?? MeetConv667(side: m.side, canPropose: false, tz: m.tz, meet: m),
      peerName: widget.peer.name,
      peerImage: widget.peer.image,
      accent: widget.accent,
      move: m,
    );
    if (next != null) {
      track667(kEvMeetMoved667);
      widget.onChanged?.call();
    }
  }

  Future<void> _again() async {
    MeetConv667? c = widget.conv;
    c ??= await PreMeetStore667.loadConversation(m.conversationId);
    if (!mounted || c == null) return;
    final PreMeet667? next = await showMeetSheet667(
      context,
      conversationId: m.conversationId,
      conv: c,
      peerName: widget.peer.name,
      peerImage: widget.peer.image,
      accent: widget.accent,
    );
    if (next != null) {
      track667(kEvMeetProposed667);
      widget.onChanged?.call();
    }
  }

  Future<void> _book() async {
    if (_busy.isNotEmpty) return;
    setState(() => _busy = 'book');
    try {
      await bookNow667(context, ctx: _ctx, peerId: widget.peer.id, peerRole: widget.peer.role);
      widget.onChanged?.call();
    } finally {
      if (mounted) setState(() => _busy = '');
    }
  }

  void _after() {
    track667(kEvMeetFollowOpen667);
    unawaited(openMeetAfter667(m.conversationId, peer: widget.peer)?.then((_) => widget.onChanged?.call()));
  }

  // 667 (essai iPhone du 18/12) — l'itinéraire d'une rencontre est GRATUIT et s'ouvre DANS l'app, sur la PawMap
  // (règle de Daniel du 25/09 : aucun bouton n'envoie vers Google Maps). Le serveur l'offre vers le lieu de sa
  // propre rencontre (`backend/src/utils/meetRoute667.js`) : plus de boutique PawFollow sur ce chemin.
  void _route() => m.atHome676
      ? unawaited(_routeHome676())
      : unawaited(openAddressInPawMap(lat: m.lat, lng: m.lng, address: m.placeLabel));

  /// 676 — vers le VRAI domicile : la position donnée par le serveur (la même qu'il vérifie pour que le chemin soit
  /// gratuit), jamais un libellé « Chez Max » cherché sur la carte. Introuvable : on le dit, pas de boutique.
  Future<void> _routeHome676() async {
    if (_busy.isNotEmpty) return;
    PreMeet667? h = m;
    if (h.homeLat676 == null || h.homeLng676 == null) {
      setState(() => _busy = 'route');
      try {
        h = (await PreMeetStore667.loadConversation(m.conversationId))?.meet;
      } finally {
        if (mounted) setState(() => _busy = '');
      }
      if (!mounted) return;
    }
    if (h == null || h.id != m.id || !h.accepted || h.homeLat676 == null || h.homeLng676 == null) {
      CustomSnackbar.showError(title: 'meet667_eyebrow'.tr, message: 'meet676_route_none'.tr);
      return;
    }
    await openAddressInPawMap(lat: h.homeLat676, lng: h.homeLng676, address: h.homeAddress676);
  }

  bool get _canBook =>
      m.isOwner &&
      widget.conv != null &&
      bookPath667(_ctx, applicationById667(_ctx?.applicationId), peerRole: widget.peer.role) != BookPath667.none;

  @override
  Widget build(BuildContext context) {
    final String first = widget.peer.first;
    final String when = meetWhenFull667(m.startAt, m.tz, now: widget.now);
    final bool done = m.status == 'COMPLETED';
    final bool ended = m.closed || done || m.saidNo;
    final String pair = _pet.isEmpty
        ? 'meet667_with'.tr.nom667('{name}', first)
        : 'meet667_pair'.tr.nom667('{pet}', _pet).nom667('{name}', first);

    // Terminée : une ligne, elle n'occupe plus la conversation.
    if (ended && !(done && m.isOwner && m.outcome == 'happened')) {
      return _closed(context, when);
    }

    final String title = m.after || done
        ? (m.isOwner ? 'meet667_after_title' : 'meet667_after_p_title').tr.nom667('{name}', first)
        : (widget.thread ? when : pair);
    final List<RexLine667> lines = <RexLine667>[
      if (!widget.thread || m.after || done)
        RexLine667(when, icon: Icons.schedule_rounded, textKey: const ValueKey<String>('meet667_when')),
      if (m.placeLabel.isNotEmpty)
        RexLine667(m.placeLabel, icon: Icons.place_outlined, textKey: const ValueKey<String>('meet667_where')),
      // 676 — mêmes mots que le site : qui verra l'adresse, et quand.
      if (m.atHome676 && m.open)
        RexLine667(
          m.isOwner ? 'meet676_home_safe'.tr.nom667('{name}', first) : 'meet676_home_wait'.tr,
          icon: Icons.lock_outline_rounded,
          textKey: const ValueKey<String>('meet676_hidden'),
        ),
    ];
    final RexPanel667 panel = RexPanel667(
      accent: widget.accent,
      eyebrow: 'meet667_eyebrow'.tr,
      title: title,
      titleKey: const ValueKey<String>('meet667_title'),
      lines: lines,
      pose: m.after || done
          ? RexPose667.happy
          : (m.accepted && !widget.thread ? RexPose667.gps : RexPose667.heart),
      compact: widget.compact,
    );
    if (widget.compact) {
      return RexCard667(key: ValueKey<String>('meet667_card_${m.id}'), accent: widget.accent, panel: panel);
    }
    return RexCard667(
      key: ValueKey<String>('meet667_card_${m.id}'),
      accent: widget.accent,
      panel: panel,
      onTap: widget.onOpenChat,
      children: _children(context, first, done),
    );
  }

  List<Widget> _children(BuildContext context, String first, bool done) {
    final String status = meetStatusText667(m, first);
    final MeetStep667? before = m.status == 'RESCHEDULE_PROPOSED' && m.history.length > 1 ? m.history[m.history.length - 2] : null;
    final bool busy = _busy.isNotEmpty;

    if (m.after || done) {
      if (m.isOwner) {
        return <Widget>[
          Primary661(
            key: const ValueKey<String>('meet667_after_open'),
            label: 'meet667_after_open'.tr,
            trailing: Icons.arrow_forward_rounded,
            accent: widget.accent,
            twoLines: true,
            onTap: _after,
          ),
          RexNote667(text: 'meet667_pay_note_owner'.tr, accent: widget.accent),
        ];
      }
      return <Widget>[
        RexStatus667(
          (_pet.isEmpty ? 'meet667_after_p_body0' : 'meet667_after_p_body').tr.nom667('{pet}', _pet).nom667('{name}', first),
        ),
        if (widget.onDraft != null)
          Primary661(
            key: const ValueKey<String>('meet667_after_available'),
            label: 'meet667_after_available'.tr,
            icon: Icons.check_circle_outline_rounded,
            accent: widget.accent,
            twoLines: true,
            onTap: () => widget.onDraft!(
              (_pet.isEmpty ? 'meet667_draft_available0' : 'meet667_draft_available').tr.nom667('{pet}', _pet),
            ),
          )
        else if (widget.onOpenChat != null)
          Primary661(
            key: const ValueKey<String>('meet667_open_chat'),
            label: 'c0812_write_to'.tr.nom667('{name}', first),
            icon: Icons.chat_bubble_outline_rounded,
            accent: widget.accent,
            onTap: widget.onOpenChat,
          ),
        if (m.canOutcome)
          RexLinks667(
            accent: widget.accent,
            links: <RexLink667>[
              RexLink667('meet667_o_happened'.tr, busy ? null : () => _act('outcome', body: const <String, dynamic>{'outcome': 'happened'}, ok: 'meet667_thanks'.tr), key: const ValueKey<String>('meet667_o_happened')),
              RexLink667('meet667_o_postponed'.tr, busy ? null : () => _act('outcome', body: const <String, dynamic>{'outcome': 'postponed'}, ok: 'meet667_thanks'.tr), key: const ValueKey<String>('meet667_o_postponed')),
              RexLink667('meet667_o_not'.tr, busy ? null : () => _act('outcome', body: const <String, dynamic>{'outcome': 'not_happened'}, ok: 'meet667_thanks'.tr), key: const ValueKey<String>('meet667_o_not')),
            ],
          ),
        RexNote667(text: 'meet667_pay_note_provider'.tr, accent: widget.accent),
      ];
    }

    final List<RexLink667> links = <RexLink667>[
      // 667 — à moi de répondre : un autre horaire. C'est moi qui ai proposé
      // (le serveur l'accepte) : corriger mon horaire, sans annuler.
      if (m.open && m.canReschedule && m.myTurn) RexLink667('meet667_other_time'.tr, busy ? null : _move, key: const ValueKey<String>('meet667_other_time')),
      if (m.open && m.canDecline) RexLink667('meet667_decline'.tr, busy ? null : () => _confirm('decline'), key: const ValueKey<String>('meet667_decline')),
      if (m.canReschedule && !m.myTurn) RexLink667('meet667_edit'.tr, busy ? null : _move, key: const ValueKey<String>('meet667_edit')),
      if (m.canCancel && !m.canDecline) RexLink667('meet667_cancel'.tr, busy ? null : () => _confirm('cancel'), key: const ValueKey<String>('meet667_cancel')),
    ];
    return <Widget>[
      if (status.isNotEmpty) RexStatus667(status, key: const ValueKey<String>('meet667_status')),
      if (before != null)
        RexStatus667(
          'meet667_before'.tr.replaceAll('{when}', meetWhen667(before.startAt, m.tz, now: widget.now)).replaceAll('{place}', before.placeLabel),
          key: const ValueKey<String>('meet667_before'),
        ),
      if (m.note.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(bottom: 10, left: 4, right: 4),
          child: Text(m.note, style: inter667(size: 14, color: D667.ink(context), height: 1.4, style: FontStyle.italic)),
        ),
      if (m.canAccept)
        Primary661(
          key: const ValueKey<String>('meet667_accept'),
          label: 'meet667_accept'.tr,
          icon: Icons.event_available_rounded,
          accent: widget.accent,
          loading: _busy == 'accept',
          twoLines: true,
          onTap: busy ? null : () => _act('accept', ok: 'meet667_accepted'.tr),
        )
      // 667 (essai iPhone) — lieu écrit à la main, sans position : pas de bouton d'itinéraire (le chemin serait
      // faux ou mènerait à la boutique). Le nom du lieu reste écrit sur la carte.
      else if (m.accepted && (m.hasGeo || (m.atHome676 && m.homeAddress676.isNotEmpty)))
        Primary661(
          key: const ValueKey<String>('meet667_route'),
          label: 'meet667_route'.tr,
          icon: Icons.near_me_rounded,
          accent: widget.accent,
          loading: _busy == 'route',
          onTap: _route,
        ),
      if (links.isNotEmpty) RexLinks667(accent: widget.accent, links: links),
      if (_canBook && widget.thread)
        Padding(
          padding: const EdgeInsets.only(top: 2, bottom: 4),
          child: Secondary661(
            key: const ValueKey<String>('meet667_book'),
            label: () {
              final String t = bookTotal667(_ctx, applicationById667(_ctx?.applicationId));
              return t.isEmpty ? 'meet667_book_direct'.tr : '${'meet667_book_direct'.tr} · $t';
            }(),
            accent: widget.accent,
            loading: _busy == 'book',
            onTap: busy ? null : _book,
          ),
        ),
      if (m.accepted && widget.thread)
        RexNote667(
          text: (m.isOwner ? 'meet667_pay_note_owner' : 'meet667_pay_note_provider').tr,
          accent: widget.accent,
        ),
    ];
  }

  /// « Rencontre annulée · sam. 19 déc. à 18 h » et, si le serveur le permet,
  /// « Proposer un autre moment ».
  Widget _closed(BuildContext context, String when) {
    final bool again = widget.thread && widget.conv?.canPropose == true && widget.conv?.meet?.id == m.id;
    return Container(
      key: ValueKey<String>('meet667_closed_${m.id}'),
      padding: const EdgeInsets.fromLTRB(12, 10, 14, 10),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(22),
        boxShadow: D667.cardShadow(context, widget.accent),
      ),
      child: Row(
        children: <Widget>[
          const Rex667(RexPose667.heart, size: 48),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text(meetClosedText667(m), style: pop667(size: 15, color: D667.ink(context))),
                Text(when, style: inter667(size: 13, color: D667.soft(context))),
                if (again)
                  Link661(
                    key: const ValueKey<String>('meet667_again'),
                    label: 'meet667_again'.tr,
                    align: TextAlign.start,
                    color: D667.accent(context, widget.accent),
                    onTap: _again,
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
