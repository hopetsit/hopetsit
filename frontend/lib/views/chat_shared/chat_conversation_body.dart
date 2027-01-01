// v565 — corps de l'écran de discussion, commun owner / sitter / walker :
// états chargement / erreur / vide, liste des messages avec séparateurs de
// jour, cartes spéciales (PawFollow, numéro, adresse, système), défilement
// vers le message cité, et la zone du bas fournie par l'écran (saisie ou
// verrous paiement).
import 'dart:async';

import 'package:flutter/foundation.dart' show ValueListenable;
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/views/booking/handover/send_code672.dart' show HandoverCodeCard672, isHandoverCode672;
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_bubble.dart';
import 'package:hopetsit/views/chat_shared/chat_help669.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/chat_shared/chat_receipt_ticks.dart';
import 'package:hopetsit/views/chat_shared/chat_role676.dart';
import 'package:hopetsit/views/chat_shared/chat_session.dart';
import 'package:hopetsit/views/chat_shared/chat_states.dart';
import 'package:hopetsit/views/chat_shared/chat_theme.dart';
import 'package:hopetsit/views/chat_shared/chat_time.dart';
import 'package:hopetsit/widgets/address_share_card.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/phone_share_card.dart';
import 'package:hopetsit/utils/bottom_inset.dart';

class ChatConversationBody extends StatefulWidget {
  const ChatConversationBody({
    super.key,
    required this.session,
    required this.theme,
    required this.conversationId,
    required this.contactName,
    required this.specialCardBuilder,
    required this.bottomBuilder,
    this.footerBuilder,
    this.actionsBuilder,
    this.safeNotice,
  });

  /// 669 — montrer le rappel « pas de coordonnées » en haut du fil ? Lu dans l'`Obx`.
  final bool Function()? safeNotice;

  /// 667 — au bout du fil (carte de Rex) ; `keyboard` = clavier ouvert, elle
  /// se réduit alors à une ligne.
  final Widget Function({required bool keyboard})? footerBuilder;

  /// 667 — raccourcis au-dessus de la saisie (cachés clavier ouvert).
  final Widget Function()? actionsBuilder;

  final ChatSession session;
  final ChatRoleTheme theme;
  final String conversationId;
  final String contactName;

  /// Rendu des cartes propres au rôle (demande PawFollow) ; null = bulle.
  final Widget? Function(ChatMessageBase message) specialCardBuilder;

  /// Zone du bas (saisie, ou panneau « paiement requis » / « verrouillé »).
  final Widget Function() bottomBuilder;

  @override
  State<ChatConversationBody> createState() => _ChatConversationBodyState();
}

class _ChatConversationBodyState extends State<ChatConversationBody>
    with WidgetsBindingObserver {
  final ScrollController _scroll = ScrollController();
  final Map<String, GlobalKey> _keys = {};
  String? _highlightId;

  /// 676 (point 32) — il y a des messages plus haut : le bord du fil se fond au lieu de couper une bulle net.
  final ValueNotifier<bool> _above676 = ValueNotifier<bool>(false);
  bool _onScroll676(ScrollMetrics m) {
    final bool on = m.axis == Axis.vertical && m.extentAfter > 6; // liste inversée : « après » = plus haut
    if (on != _above676.value) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _above676.value = on;
      });
    }
    return false;
  }

  /// v569 — la conversation affichée vient d'être supprimée (ici ou sur un
  /// autre de mes appareils) → on ferme l'écran de discussion.
  Worker? _deletedWatch;

  // v566 — « lu » façon WhatsApp : la conversation n'est LUE que tant que cet
  // écran est affiché et l'app au premier plan. (currentChatId du contrôleur
  // n'est jamais remis à zéro au retour à la liste : il ne suffit pas.)
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.session.setChatVisible(widget.conversationId, true);
    _deletedWatch = ever<String>(widget.session.deletedConversationId, (id) {
      if (!mounted || !ChatPairs676.same(id, widget.conversationId)) return;
      // Après la frame : jamais de pop pendant un build / une notification.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        Navigator.of(context).maybePop();
      });
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      widget.session
          .setChatVisible(widget.conversationId, true, markRead: true);
    } else if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.hidden ||
        state == AppLifecycleState.detached) {
      widget.session.setChatVisible(widget.conversationId, false);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    widget.session.setChatVisible(widget.conversationId, false);
    _deletedWatch?.dispose();
    _above676.dispose();
    _scroll.dispose();
    super.dispose();
  }

  GlobalKey _keyFor(String id) => _keys.putIfAbsent(id, GlobalKey.new);

  /// Tap sur une citation → défile vers l'original et le surligne.
  Future<void> _scrollToMessage(String id) async {
    final list = widget.session.messagesRx;
    final idx = list.indexWhere((m) => m.id == id);
    if (idx < 0) return;
    // Liste inversée : l'index visuel compte depuis le bas.
    final reversedIndex = list.length - 1 - idx;
    Future<bool> tryEnsure() async {
      final ctx = _keyFor(id).currentContext;
      if (ctx == null) return false;
      await Scrollable.ensureVisible(
        ctx,
        alignment: 0.5,
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeOut,
      );
      return true;
    }

    if (!await tryEnsure() && _scroll.hasClients) {
      final target = (reversedIndex * 96.0)
          .clamp(0.0, _scroll.position.maxScrollExtent);
      await _scroll.animateTo(
        target,
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeOut,
      );
      await Future<void>.delayed(const Duration(milliseconds: 60));
      await tryEnsure();
    }
    if (!mounted) return;
    setState(() => _highlightId = id);
    Future<void>.delayed(const Duration(milliseconds: 1400), () {
      if (mounted && _highlightId == id) setState(() => _highlightId = null);
    });
  }

  Widget _daySeparator(BuildContext context, DateTime d) {
    return DayLine670(label: chatDayLabel(context, d));
  }

  Widget _systemBubble(BuildContext context, ChatMessageBase m) {
    final slot = m.systemSlotLabel;
    final bookingId = m.systemBookingId;
    final Color accent = _themeOf676(m).accent;
    // 667 — bulle de réservation (paiement confirmé, rendez-vous) : petite
    // carte crème à ombre douce, case d'icône teintée, créneau en Poppins à
    // la couleur du rôle, flèche quand elle ouvre la réservation. Un message
    // système sans réservation reste une pastille pâle centrée.
    if (bookingId.isEmpty) {
      return Padding(
        padding: EdgeInsets.symmetric(vertical: 6.h, horizontal: 24.w),
        child: Center(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            decoration: BoxDecoration(
              color: widget.theme.softTintStrong(context),
              borderRadius: BorderRadius.circular(D667.rInfo),
            ),
            child: Text(
              m.systemDisplayText,
              textAlign: TextAlign.center,
              style: inter667(
                size: 13,
                style: FontStyle.italic,
                color: D667.onTint(context, accent),
              ),
            ),
          ),
        ),
      );
    }
    final BorderRadius radius = BorderRadius.circular(D667.rTile - 6);
    final bubble = Padding(
      padding: EdgeInsets.symmetric(vertical: 6.h, horizontal: 12.w),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: radius,
          boxShadow: D667.cardShadow(context, accent),
        ),
        child: Container(
          key: ValueKey<String>('chat667_booking_${m.id}'),
          padding: const EdgeInsets.fromLTRB(14, 12, 10, 12),
          decoration: BoxDecoration(
            color: D667.card(context),
            borderRadius: radius,
          ),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: D667.tint(context, accent),
                  borderRadius: BorderRadius.circular(D667.rIcon),
                ),
                child: Icon(Icons.event_available_rounded,
                    size: 21, color: D667.accent(context, accent)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      m.systemDisplayText,
                      style: inter667(size: 13.5, weight: FontWeight.w500, color: D667.ink(context)),
                    ),
                    // 663 — créneau de CETTE réservation (deux réservations entre les mêmes comptes se distinguent).
                    if (slot.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        slot,
                        style: pop667(size: 14, weight: FontWeight.w600, color: D667.accent(context, accent), height: 1.2, letterSpacing: 0),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 6),
              Icon(Icons.chevron_right_rounded, size: 22, color: D667.accent(context, accent)),
            ],
          ),
        ),
      ),
    );
    // 663 — un appui ouvre la bonne réservation (même routeur que le reste de l'app).
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => openBookingDetail0812(bookingId, role: _otherRole676(m)),
      child: bubble,
    );
  }

  /// 676 — la couleur d'une bulle est celle de MON rôle dans SON fil ; sans vue par personne, celle de l'écran.
  ChatThread676? _thread676(ChatMessageBase m) => ChatPairs676.of(widget.conversationId)?.thread(m.conversationId);
  ChatRoleTheme _themeOf676(ChatMessageBase m) {
    final ChatThread676? t = _thread676(m);
    return t == null || t.isFriend || t.viewerRole.isEmpty ? widget.theme : ChatRoleTheme.forRole(t.viewerRole);
  }

  /// Mon rôle dans le fil de ce message, s'il n'est pas le profil connecté ('' sinon).
  String _otherRole676(ChatMessageBase m) {
    final ChatThread676? t = _thread676(m);
    return t == null || t.isFriend || t.viewerRole.isEmpty || t.viewerRole == widget.session.myRole ? '' : t.viewerRole;
  }

  Widget _item(BuildContext context, ChatMessageBase m, ChatMessageBase? older,
      ChatMessageBase? newer, {bool showReadLabel = false}) {
    final ChatRoleTheme theme = _themeOf676(m);
    Widget content;
    final special = widget.specialCardBuilder(m);
    if (special != null) {
      content = special;
    } else if (isHandoverCode672(m)) {
      // 672 — « Code de remise » envoyé par le propriétaire : « Valider » en un appui chez le prestataire.
      content = HandoverCodeCard672(message: m, accent: theme.accent);
      // 676 — « Valider » agit avec le profil connecté : sous un autre profil, on y passe d'abord (jamais un refus).
      final String role = _otherRole676(m);
      if (role.isNotEmpty && !m.isFromCurrentUser && '${m.metadata['status'] ?? 'active'}' == 'active') {
        content = GestureDetector(
          key: ValueKey<String>('chat676_code_guard_${m.id}'),
          behavior: HitTestBehavior.opaque,
          onTap: () => unawaited(askRole676(context, role: role, conversationId: m.conversationId, accent: theme.accent)),
          child: AbsorbPointer(child: content),
        );
      }
    } else if (m.isAddressShare) {
      content = AddressShareCard(
        address: m.addressShareAddress,
        city: m.addressShareCity,
        lat: m.addressShareLat,
        lng: m.addressShareLng,
        isFromCurrentUser: m.isFromCurrentUser,
      );
    } else if (m.isPhoneShare) {
      content = PhoneShareCard(
        phone: m.phoneShareNumber,
        isFromCurrentUser: m.isFromCurrentUser,
      );
    } else if (m.isSystem) {
      content = m.systemKind == 'admin_message_1912'
          ? AdminMessageCard669(message: m, accent: theme.accent)
          : _systemBubble(context, m);
    } else {
      // Avatar seulement sur le dernier message d'une suite reçue.
      final showAvatar = newer == null ||
          (_thread676(newer)?.id ?? '') != (_thread676(m)?.id ?? '') ||
          newer.isFromCurrentUser != m.isFromCurrentUser ||
          newer.isSystem;
      content = ChatMessageBubble(
        message: m,
        session: widget.session,
        theme: theme,
        conversationId: _thread676(m)?.id ?? widget.conversationId,
        contactName: widget.contactName,
        onQuoteTap: _scrollToMessage,
        highlighted: _highlightId == m.id,
        showAvatar: showAvatar,
        showReadLabel: showReadLabel,
      );
    }
    // v566 — cartes (adresse, numéro, PawFollow) : « Lu · heure » posé dessous.
    if (showReadLabel && m.readAt != null && content is! ChatMessageBubble) {
      content = Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [content, ChatReadLabel(readAt: m.readAt!)],
      );
    }
    final needsDay = older == null || !chatSameDay(older.timestamp, m.timestamp);
    // 676 — plusieurs réservations dans la même conversation : on dit où l'on passe de l'une à l'autre.
    final ChatPair676? pair = ChatPairs676.of(widget.conversationId);
    final ChatThread676? thread = _thread676(m);
    final bool needsThread = pair != null && pair.many && thread != null && (older == null || _thread676(older)?.id != thread.id);
    return KeyedSubtree(
      key: _keyFor(m.id),
      child: needsDay || needsThread
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (needsDay) _daySeparator(context, m.timestamp),
                if (needsThread)
                  ThreadLine676(
                    key: ValueKey<String>('chat676_line_${m.id}'),
                    label: separatorText676(thread),
                    accent: theme.accent,
                    walk: (thread.subject?.serviceType ?? '').toLowerCase().contains('walk'),
                  ),
                content,
              ],
            )
          : content,
    );
  }

  /// Fil encore vide : le mot d'accueil, et la carte de Rex dessous.
  Widget _empty(Widget welcome, Widget? footer) => footer == null
      ? welcome
      : Column(
          children: [
            Expanded(child: welcome),
            Flexible(
              flex: 0,
              child: ConstrainedBox(
                constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.5),
                child: SingleChildScrollView(
                  padding: EdgeInsets.symmetric(horizontal: 12.w),
                  child: footer,
                ),
              ),
            ),
          ],
        );

  /// Clavier visible ? `MediaQuery.viewInsets` est remis à 0 par le Scaffold
  /// (`resizeToAvoidBottomInset`), on interroge donc la fenêtre elle-même.
  bool _keyboardOpen(BuildContext context) {
    final view = View.of(context);
    return view.viewInsets.bottom > 0;
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    final t = widget.theme;
    // v583 (lot A, capture de Daniel du 23/09 : « aucun fond à pattes dans la
    // conversation ») — ce conteneur OPAQUE recouvrait le motif posé par
    // l'écran parent. Le semis de pattes est désormais posé DANS le
    // conteneur, sur la teinte du rôle, sous les bulles.
    // 667 — crème des accueils v2 (brun foncé en sombre) et motif très pâle :
    // sur la crème, un motif bleu ou vert translucide virerait au gris → motif
    // pêche pour les trois profils en clair (même règle que HomeBackdrop667).
    final bool dark = D667.dark(context);
    return Container(
      color: t.background(context),
      child: PawPatternBackground(
        color: dark ? t.accent : AppColors.brandLight,
        paintBase: false,
        opacity: dark ? 0.07 : 0.05,
        child: Obx(() {
        ChatPairs676.tick.value; // 676 — séparateurs, couleurs
        final msgs = s.messagesRx;
        final loading = s.isMessagesLoading.value;
        final error = s.errorMessage.value;
        // Lectures pour que l'Obx suive aussi ces états (règle GetX).
        final paymentRequired = s.isPaymentRequired.value;
        final locked = s.isChatLocked.value;

        if (loading && msgs.isEmpty) {
          return ChatLoadingState(theme: t, label: 'cs_loading_messages'.tr);
        }
        if (error.isNotEmpty && msgs.isEmpty && !paymentRequired) {
          final low = error.toLowerCase();
          final is403 = low.contains('403') ||
              low.contains('permission') ||
              low.contains('forbidden') ||
              low.contains('not a chat participant') ||
              low.contains('payment required');
          // 676 (ZOE) — « Réessayer » finissait 7 px sous la barre du téléphone (petit Android, grand texte).
          return Padding(
            padding: EdgeInsets.only(bottom: appBottomInset(context)),
            child: ChatErrorState(
              theme: t,
              locked: is403,
              title: is403
                  ? 'chat_error_403_title'.tr
                  : 'chat_error_loading_messages'.tr,
              detail: error,
              onRetry: () {
                s.errorMessage.value = '';
                s.loadChatMessages(widget.conversationId);
              },
            ),
          );
        }
        // v566 — « Lu · heure » sous le DERNIER de mes messages lus.
        String lastReadId = '';
        for (var k = msgs.length - 1; k >= 0; k--) {
          final x = msgs[k];
          if (x.isFromCurrentUser && !x.isDeleted && x.readAt != null) {
            lastReadId = x.id;
            break;
          }
        }
        // 667 — la barre du bas (saisie, paiement requis, verrou) est une
        // carte crème aux coins hauts 26 qui descend JUSQU'AU BORD de l'écran :
        // la marge système (et le complément Samsung de la v569) est posée
        // DANS la carte au lieu de laisser une bande de fond dessous. Même
        // dégagement qu'avant : padding bas du SafeArea + complément.
        final double safeBottom = MediaQuery.paddingOf(context).bottom;
        final bool dark = D667.dark(context);
        final bool keyboard = _keyboardOpen(context);
        // 670 (ZOE) — les messages d'abord : avec l'aide, la carte de l'animal et la règle, la grande carte du bout du fil les
        // chassait de l'écran. Une ligne (qui s'ouvre d'un appui) dès qu'il y a des messages ; rien, clavier ouvert, sur petit écran.
        final bool talk = msgs.any((ChatMessageBase m) => !m.isSystem);
        final bool short = MediaQuery.sizeOf(context).height < 700;
        final Widget? footer = keyboard && talk && short ? null : widget.footerBuilder?.call(keyboard: keyboard || talk);
        final int extra = footer == null ? 0 : 1;
        final Widget? notice = widget.safeNotice?.call() == true ? SafeNotice669(keyboard: keyboard, conversationId: widget.conversationId) : null;
        return SafeArea(
          top: false,
          bottom: false,
          child: Column(
            children: [
              Expanded(
                child: msgs.isEmpty
                    ? _empty(
                        ChatEmptyState(
                          theme: t,
                          icon: locked || paymentRequired
                              ? Icons.lock_outline_rounded
                              : Icons.waving_hand_rounded,
                          title: 'cs_empty_title'.tr,
                          body: 'cs_empty_body'.tr,
                        ),
                        footer,
                      )
                    : Stack(
                        children: [
                          Positioned.fill(
                            child: NotificationListener<ScrollMetricsNotification>(
                              onNotification: (n) => n.depth == 0 && _onScroll676(n.metrics),
                              child: NotificationListener<ScrollUpdateNotification>(
                                onNotification: (n) => n.depth == 0 && _onScroll676(n.metrics),
                                child: ListView.builder(
                        controller: _scroll,
                        reverse: true,
                        keyboardDismissBehavior:
                            ScrollViewKeyboardDismissBehavior.onDrag,
                        padding: EdgeInsets.fromLTRB(12.w, 14, 12.w, 12),
                        itemCount: msgs.length + extra,
                        itemBuilder: (context, position) {
                          // 667 — liste inversée : 0 = le bout du fil.
                          if (footer != null && position == 0) return footer;
                          final index = position - extra;
                          final i = msgs.length - 1 - index;
                          final m = msgs[i];
                          final older = i > 0 ? msgs[i - 1] : null;
                          final newer = i < msgs.length - 1 ? msgs[i + 1] : null;
                          return _item(context, m, older, newer,
                              showReadLabel: m.id == lastReadId);
                        },
                      ),
                              ),
                            ),
                          ),
                          Positioned(top: 0, left: 0, right: 0, child: TopFade676(show: _above676, color: t.background(context))),
                        ],
                      ),
              ),
              if (widget.actionsBuilder != null && !keyboard && !locked && !paymentRequired) widget.actionsBuilder!(),
              if (notice != null && !locked && !paymentRequired) notice, // 670 — au-dessus du champ
              // v569 — le SafeArea ne protège pas le bas sur le Samsung de
              // Daniel (inset annoncé à 0) : la zone de saisie (micro, « + »,
              // envoyer) finissait sous la barre système. Clavier ouvert, le
              // Scaffold a déjà consommé `viewInsets` : on lit la fenêtre
              // brute pour ne pas laisser un trou au-dessus du clavier.
              Container(
                key: const ValueKey<String>('chat667_bottom_bar'),
                width: double.infinity,
                decoration: BoxDecoration(
                  color: D667.card(context),
                  borderRadius: const BorderRadius.vertical(
                      top: Radius.circular(D667.rCard)),
                  border: dark
                      ? const Border(top: BorderSide(color: D667.lineDark))
                      : null,
                  boxShadow: dark
                      ? const <BoxShadow>[]
                      : <BoxShadow>[
                          BoxShadow(
                            color: t.accent.withValues(alpha: 0.10),
                            blurRadius: 22,
                            offset: const Offset(0, -6),
                          ),
                        ],
                ),
                padding: EdgeInsets.only(
                  bottom: safeBottom +
                      (_keyboardOpen(context)
                          ? 0
                          : appBottomInsetInsideSafeArea(context)),
                ),
                child: widget.bottomBuilder(),
              ),
            ],
          ),
        );
        }),
      ),
    );
  }
}

/// 676 (point 32, Daniel) — haut du fil : la bulle qui dépasse se fond dans la page, au lieu d'être coupée net sous
/// « Demander l'aide de HoPetSit » (on n'en voyait que l'heure). Rien quand tout le fil tient. Ne prend aucun appui.
class TopFade676 extends StatelessWidget {
  const TopFade676({super.key, required this.show, required this.color});
  final ValueListenable<bool> show;
  final Color color;
  static const double height = 34;

  @override
  Widget build(BuildContext context) => IgnorePointer(
        child: ValueListenableBuilder<bool>(
          valueListenable: show,
          builder: (BuildContext c, bool on, _) => AnimatedOpacity(
            opacity: on ? 1 : 0,
            duration: const Duration(milliseconds: 160),
            child: Container(
              key: const ValueKey<String>('chat676_fade'),
              height: height,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  stops: const <double>[0, 0.4, 1],
                  colors: <Color>[color, color.withValues(alpha: 0.92), color.withValues(alpha: 0)],
                ),
              ),
            ),
          ),
        ),
      );
}
