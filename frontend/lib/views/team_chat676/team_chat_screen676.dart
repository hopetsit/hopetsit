// 676 (point 36) — le fil « HoPetSit ». Du texte, et rien d'autre : pas de fiche, pas de point « en ligne », pas de réservation,
// ni numéro, ni « Bloquer », ni photo, ni vocal, ni réponse citée, ni suppression. Les liens ne sont pas cliquables.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_conversation_body.dart' show TopFade676;
import 'package:hopetsit/views/chat_shared/chat_help669.dart' show DayLine670;
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/chat_time.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/views/team_chat676/team_row676.dart' show TeamLogo676;
import 'package:hopetsit/widgets/paw_pattern_background.dart';

bool _opening = false;

/// Ouvre le fil, une seule fois dans la pile. Faux = rien à ouvrir (éteint, ancien serveur, réseau) : l'appelant a son repli.
Future<bool> openTeamChat676() async {
  if (_TeamChatScreen676State.route?.isActive ?? false) {
    final Route<dynamic> r = _TeamChatScreen676State.route!;
    if (!r.isCurrent) r.navigator?.popUntil((Route<dynamic> x) => identical(x, r));
    return true;
  }
  if (_opening) return true; // double appui
  _opening = true;
  try {
    if (!await TeamChat676.load() || !(TeamChat676.hasMessages.value || TeamChat676.canWrite.value)) return false;
    unawaited(Get.to<void>(() => const TeamChatScreen676()));
    return true;
  } finally {
    _opening = false;
  }
}

class TeamChatScreen676 extends StatefulWidget {
  const TeamChatScreen676({super.key});

  @override
  State<TeamChatScreen676> createState() => _TeamChatScreen676State();
}

class _TeamChatScreen676State extends State<TeamChatScreen676> with WidgetsBindingObserver {
  static Route<dynamic>? route;

  /// Un texte commencé attend le retour dans le fil, pour ce compte seulement.
  static String _draft = '';
  static String _draftOf = '';

  late final TextEditingController _text = TextEditingController(text: _draftOf == TeamChat676.owner ? _draft : '');
  final FocusNode _focus = FocusNode();
  final ScrollController _scroll = ScrollController();
  Worker? _off;

  /// Des messages plus haut : le bord se fond, comme dans les autres conversations.
  final ValueNotifier<bool> _above = ValueNotifier<bool>(false);
  bool _edge(ScrollMetrics m) {
    final bool on = m.axis == Axis.vertical && m.extentAfter > 6;
    if (on != _above.value) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _above.value = on;
      });
    }
    return false;
  }

  /// Pourquoi le texte est revenu dans le champ ('' = rien à dire).
  String _why = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) unawaited(TeamChat676.older());
    });
    _off = ever<bool>(TeamChat676.on, (bool on) {
      if (!on) _close();
    });
    TeamChat676.onScreen = true;
    // Après l'image : la pastille change, jamais pendant une construction.
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(TeamChat676.markRead()));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    route = ModalRoute.of(context);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      TeamChat676.onScreen = true;
      unawaited(TeamChat676.load().then((bool ok) {
        if (ok && mounted) unawaited(TeamChat676.markRead());
      }));
    } else if (state != AppLifecycleState.inactive) {
      TeamChat676.onScreen = false;
    }
  }

  @override
  void dispose() {
    _draft = _text.text;
    _draftOf = TeamChat676.owner;
    WidgetsBinding.instance.removeObserver(this);
    TeamChat676.onScreen = false;
    route = null;
    _off?.dispose();
    _text.dispose();
    _focus.dispose();
    _scroll.dispose();
    _above.dispose();
    super.dispose();
  }

  void _close() => WidgetsBinding.instance.addPostFrameCallback((_) {
        final Route<dynamic>? r = route;
        if (mounted && r != null && r.isActive) r.isCurrent ? Navigator.of(context).pop() : r.navigator?.removeRoute(r);
      });

  Future<void> _after(Future<TeamSend676> sending, String text) async {
    final TeamSend676 r = await sending;
    if (!mounted) return;
    final bool back = r == TeamSend676.limit || r == TeamSend676.tooLong;
    if (back) {
      final String typed = _text.text.trim();
      final String next = typed.isEmpty || typed == text ? text : '$text\n$typed';
      _text.value = TextEditingValue(text: next, selection: TextSelection.collapsed(offset: next.length));
    }
    setState(() => _why = switch (r) { TeamSend676.limit => 'team676_limit', TeamSend676.tooLong => 'team676_too_long', TeamSend676.cannotWrite => 'team676_error', _ => '' });
  }

  void _send() {
    final String text = _text.text.trim();
    if (text.isEmpty) return;
    if (text.length > TeamChat676.maxLength) {
      setState(() => _why = 'team676_too_long');
      return;
    }
    _text.clear();
    if (_scroll.hasClients) _scroll.jumpTo(0);
    unawaited(_after(TeamChat676.send(text), text));
  }

  @override
  Widget build(BuildContext context) {
    final ChatRoleTheme t = ChatRoleTheme.current();
    final bool dark = D667.dark(context);
    return Scaffold(
      backgroundColor: D667.page(context),
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        backgroundColor: D667.page(context),
        systemOverlayStyle: StatusBar667.page(context),
        toolbarHeight: kToolbarHeight + 12,
        titleSpacing: 0,
        leadingWidth: 64,
        leading: Center(
          child: Semantics(
            button: true,
            label: MaterialLocalizations.of(context).backButtonTooltip,
            excludeSemantics: true,
            child: Material(
              color: D667.tint(context, t.accent),
              shape: const CircleBorder(),
              child: InkWell(
                key: const ValueKey<String>('team676_back'),
                customBorder: const CircleBorder(),
                onTap: () => Navigator.of(context).maybePop(),
                child: SizedBox(width: 44, height: 44, child: Icon(Icons.arrow_back_ios_new_rounded, color: D667.onTint(context, t.accent), size: 19)),
              ),
            ),
          ),
        ),
        title: Row(children: <Widget>[
          const TeamLogo676(size: 46),
          const SizedBox(width: 10),
          Expanded(
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
              Text('team676_name'.tr, maxLines: 1, overflow: TextOverflow.ellipsis, style: pop667(size: 17, color: D667.ink(context), height: 1.2)),
              const SizedBox(height: 2),
              Text('team676_sub'.tr, maxLines: 1, overflow: TextOverflow.ellipsis, style: inter667(size: 13, weight: FontWeight.w600, color: D667.soft(context), height: 1.2)),
            ]),
          ),
          const SizedBox(width: 12),
        ]),
      ),
      body: PawPatternBackground(
        color: dark ? t.accent : AppColors.brandLight,
        paintBase: false,
        opacity: dark ? 0.07 : 0.05,
        child: Column(children: <Widget>[
          _safe(context, t),
          Expanded(
            child: Stack(children: <Widget>[
              Positioned.fill(
                child: NotificationListener<ScrollMetricsNotification>(
                  onNotification: (ScrollMetricsNotification n) => _edge(n.metrics),
                  child: NotificationListener<ScrollUpdateNotification>(
                    onNotification: (ScrollUpdateNotification n) => _edge(n.metrics),
                    child: Obx(() => _list(context, t, TeamChat676.messages.toList())),
                  ),
                ),
              ),
              Positioned(top: 0, left: 0, right: 0, child: TopFade676(show: _above, color: D667.page(context))),
            ]),
          ),
          Obx(() => TeamChat676.canWrite.value ? _field(context, t) : _noField(context)),
        ]),
      ),
    );
  }

  /// Toujours visible : ce que l'équipe ne demande jamais.
  Widget _safe(BuildContext context, ChatRoleTheme t) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
        child: Container(
          key: const ValueKey<String>('team676_safe'),
          padding: const EdgeInsets.fromLTRB(14, 11, 14, 11),
          decoration: BoxDecoration(color: D667.tint(context, t.accent), borderRadius: BorderRadius.circular(D667.rInfo)),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
            Icon(Icons.verified_user_rounded, size: 20, color: D667.onTint(context, t.accent)),
            const SizedBox(width: 10),
            Expanded(child: Text('team676_safe'.tr, style: inter667(size: 13.5, weight: FontWeight.w600, color: D667.onTint(context, t.accent), height: 1.35))),
          ]),
        ),
      );

  Widget _list(BuildContext context, ChatRoleTheme t, List<TeamMessage676> all) {
    final bool soon = all.isNotEmpty && !all.last.fromTeam && !all.last.failed;
    return ListView.builder(
      key: const ValueKey<String>('team676_list'),
      controller: _scroll,
      reverse: true,
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
      itemCount: all.length + (soon ? 1 : 0),
      itemBuilder: (BuildContext context, int position) {
        if (soon && position == 0) {
          return Padding(
            padding: const EdgeInsets.only(top: 2, bottom: 6),
            child: Text('team676_soon'.tr,
                key: const ValueKey<String>('team676_soon'), textAlign: TextAlign.end, style: inter667(size: 13, weight: FontWeight.w600, color: D667.soft(context), height: 1.3)),
          );
        }
        final int i = all.length - 1 - (position - (soon ? 1 : 0));
        final TeamMessage676 m = all[i];
        final bool day = i == 0 || !chatSameDay(all[i - 1].at.toLocal(), m.at.toLocal());
        return Column(
          key: ValueKey<String>('team676_${m.id}'),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[if (day) DayLine670(label: chatDayLabel(context, m.at.toLocal())), _bubble(context, t, m)],
        );
      },
    );
  }

  Widget _bubble(BuildContext context, ChatRoleTheme t, TeamMessage676 m) {
    final bool mine = !m.fromTeam;
    final Widget bubble = Container(
      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.78),
      padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
      decoration: BoxDecoration(
        color: mine ? D667.tint(context, t.accent) : t.receivedBubble(context),
        borderRadius: BorderRadius.only(
          topLeft: const Radius.circular(22),
          topRight: const Radius.circular(22),
          bottomLeft: Radius.circular(mine ? 22 : 8),
          bottomRight: Radius.circular(mine ? 8 : 22),
        ),
        boxShadow: mine ? const <BoxShadow>[] : D667.cardShadow(context, t.accent),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: <Widget>[
        Text(nbsp655(m.text), style: inter667(size: 15, color: t.receivedText(context), height: 1.38)),
        const SizedBox(height: 4),
        Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
          if (m.pending) ...<Widget>[Icon(Icons.schedule_rounded, size: 13, color: D667.soft(context)), const SizedBox(width: 4)],
          Text(chatClock(context, m.at.toLocal()), style: inter667(size: 11.5, weight: FontWeight.w500, color: D667.soft(context), height: 1.2)),
        ]),
      ]),
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Column(
        crossAxisAlignment: mine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
        children: <Widget>[
          bubble,
          if (m.failed)
            InkWell(
              key: ValueKey<String>('team676_retry_${m.key}'),
              borderRadius: BorderRadius.circular(12),
              onTap: () => unawaited(_after(TeamChat676.retry(m.key), m.text)),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 48),
                child: Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
                  Icon(Icons.refresh_rounded, size: 18, color: chatDanger(context)),
                  const SizedBox(width: 6),
                  Flexible(child: Text('team676_error'.tr, style: inter667(size: 13, weight: FontWeight.w700, color: chatDanger(context), height: 1.3))),
                ]),
              ),
            ),
        ],
      ),
    );
  }

  Widget _reason(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 0, 4, 8),
        child: Text(_why.tr, key: const ValueKey<String>('team676_why'), style: inter667(size: 13.5, weight: FontWeight.w700, color: chatDanger(context), height: 1.3)),
      );

  double _bottom(BuildContext context) => View.of(context).viewInsets.bottom > 0 ? 0 : appBottomInset(context);

  Widget _noField(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(16, 0, 16, 8 + _bottom(context)),
        child: _why.isEmpty ? const SizedBox(width: double.infinity) : _reason(context),
      );

  Widget _field(BuildContext context, ChatRoleTheme t) {
    final bool dark = D667.dark(context);
    return Container(
      key: const ValueKey<String>('team676_field'),
      width: double.infinity,
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rCard)),
        border: dark ? const Border(top: BorderSide(color: D667.lineDark)) : null,
        boxShadow: dark ? const <BoxShadow>[] : <BoxShadow>[BoxShadow(color: t.accent.withValues(alpha: 0.10), blurRadius: 22, offset: const Offset(0, -6))],
      ),
      padding: EdgeInsets.fromLTRB(14, 12, 14, 12 + _bottom(context)),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
        if (_why.isNotEmpty) _reason(context),
        Row(crossAxisAlignment: CrossAxisAlignment.end, children: <Widget>[
          Expanded(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(color: dark ? D667.tint(context, t.accent) : Colors.white, borderRadius: BorderRadius.circular(24), border: Border.all(color: dark ? D667.lineDark : const Color(0xFFF3D3C2))),
              child: TextField(
                key: const ValueKey<String>('team676_input'),
                controller: _text,
                focusNode: _focus,
                minLines: 1,
                maxLines: 5,
                textCapitalization: TextCapitalization.sentences,
                keyboardType: TextInputType.multiline,
                textInputAction: TextInputAction.newline,
                onChanged: (_) {
                  if (_why.isNotEmpty) setState(() => _why = '');
                },
                style: inter667(size: 15, color: D667.ink(context)),
                decoration: InputDecoration(
                  hintText: 'team676_hint'.tr,
                  hintStyle: inter667(size: 15, color: D667.soft(context)),
                  filled: false,
                  isDense: true,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 13),
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          Semantics(
            button: true,
            label: 'feedback_send'.tr,
            excludeSemantics: true,
            child: DecoratedBox(
              decoration: BoxDecoration(shape: BoxShape.circle, gradient: t.sentGradient, boxShadow: D667.buttonShadow(context, t.accent)),
              child: Material(
                color: Colors.transparent,
                shape: const CircleBorder(),
                child: InkWell(
                  key: const ValueKey<String>('team676_send'),
                  customBorder: const CircleBorder(),
                  onTap: _send,
                  child: const SizedBox(width: 48, height: 48, child: Icon(Icons.send_rounded, color: Colors.white, size: 22)),
                ),
              ),
            ),
          ),
        ]),
      ]),
    );
  }
}
