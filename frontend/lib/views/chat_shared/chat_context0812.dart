// 08/12 (ZOE, lot C) — en tête d'un fil lié à une demande (§3 de Daniel) :
// résumé court (animal, service, créneau), où en est la demande et QUI doit
// répondre, la dernière proposition de prix, « Voir la réservation » quand
// elle existe, et la prochaine action si c'est au rôle connecté de la faire.
//
// Données : GET /conversations/:id/context0812 (serveur, une seule lecture,
// recalculée quand un message arrive dans le fil). Le serveur choisit la
// demande la plus utile entre les deux personnes (action attendue d'abord) et
// donne le prix vu par chacun : total frais compris côté propriétaire, net
// côté gardien / promeneur.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/name_dots655.dart';
import 'package:hopetsit/utils/place667.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaAction667;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/views/chat_shared/chat_composer.dart' show chatPanelOpen670, chatWriteRoom670;
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/notifications/notification_post_view_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/utils/de_nom667.dart';

/// Prix vu par le rôle connecté.
class ChatPrice0812 {
  const ChatPrice0812(this.amount, this.currency, {this.feesIncluded = false});
  final double amount;
  final String currency;
  final bool feesIncluded;
  String get label => CurrencyHelper.format(currency, amount);
}

/// Dernière proposition de prix du propriétaire.
class ChatOffer0812 {
  const ChatOffer0812({
    required this.status,
    required this.amount,
    required this.currency,
    this.providerNet,
  });

  /// pending | accepted | declined | expired | withdrawn…
  final String status;
  final double? amount;
  final String currency;
  final double? providerNet;

  String get amountLabel =>
      amount == null ? '' : CurrencyHelper.format(currency, amount!);
  String get netLabel =>
      providerNet == null ? '' : CurrencyHelper.format(currency, providerNet!);

  /// 663 (BOB, G7) — ce que le PRESTATAIRE lit : ce qu'il touchera (« 8,00 € »), jamais le total payé par le
  /// propriétaire (« 9,60 € ») ; repli sur le total quand le serveur ne donne pas le net.
  String get providerLabel => netLabel.isNotEmpty ? netLabel : amountLabel;
}

/// Les boutons que la barre peut montrer.
enum ChatCtxAction0812 { acceptOffer, keepPrice, pay, answerBooking, seeBooking, apply }

class ChatContext0812 {
  const ChatContext0812({
    required this.state,
    required this.viewerSide,
    this.applicationId,
    this.bookingId,
    this.serviceType = '',
    this.startDay = '',
    this.endDay = '',
    this.timeFrom = '',
    this.timeTo = '',
    this.tbd = false,
    this.awaiting,
    this.nextAction,
    this.price,
    this.offer,
    this.petNames = const <String>[],
    this.petPhoto = '',
    this.others = 0,
    this.postId,
    this.serviceLocation = '',
    this.placeChosen = false,
    this.animalTypes = const <String>[],
  });

  /// 667 — demande en ligne à laquelle je n'ai pas encore postulé.
  final String? postId;
  final String serviceLocation;
  final bool placeChosen;
  final List<String> animalTypes;

  final String state;

  /// 'owner' | 'provider' — mon côté dans cette demande.
  final String viewerSide;
  final String? applicationId;
  final String? bookingId;
  final String serviceType;
  final String startDay;
  final String endDay;
  final String timeFrom;
  final String timeTo;
  final bool tbd;

  /// 'owner' | 'provider' | null — qui doit répondre.
  final String? awaiting;

  /// answer_offer | choose | pay | answer_booking | view_booking | null.
  final String? nextAction;
  final ChatPrice0812? price;
  final ChatOffer0812? offer;
  final List<String> petNames;
  final String petPhoto;
  final int others;

  bool get isOwner => viewerSide == 'owner';
  bool get myTurn =>
      awaiting != null && awaiting == (isOwner ? 'owner' : 'provider');

  static String _s(dynamic v) => v == null ? '' : v.toString().trim();
  static double? _d(dynamic v) {
    if (v is num) return v.toDouble();
    return double.tryParse(_s(v));
  }

  static String? _id(dynamic v) {
    final s = _s(v);
    return s.isEmpty || s == 'null' ? null : s;
  }

  /// Lit `{context: {...}}` (réponse du serveur) ou le contexte seul. Pure.
  /// Renvoie null si rien n'est lié à ce fil.
  static ChatContext0812? tryParse(dynamic json) {
    if (json is! Map) return null;
    final raw = json.containsKey('context') ? json['context'] : json;
    if (raw is! Map) return null;
    final state = _s(raw['state']);
    if (state.isEmpty || state == 'none') return null;
    final slot = raw['slot'] is Map ? raw['slot'] as Map : const {};
    ChatPrice0812? price;
    final p = raw['price'];
    if (p is Map && _d(p['amount']) != null && _d(p['amount'])! > 0) {
      price = ChatPrice0812(
        _d(p['amount'])!,
        _s(p['currency']).isEmpty ? 'EUR' : _s(p['currency']),
        feesIncluded: p['feesIncluded'] == true,
      );
    }
    ChatOffer0812? offer;
    final o = raw['offer'];
    if (o is Map && _s(o['status']).isNotEmpty) {
      offer = ChatOffer0812(
        status: _s(o['status']),
        amount: _d(o['amount']),
        currency: _s(o['currency']).isEmpty ? 'EUR' : _s(o['currency']),
        providerNet: _d(o['providerNet']),
      );
    }
    final pets = raw['petNames'] is List
        ? (raw['petNames'] as List)
            .map((e) => _s(e))
            .where((e) => e.isNotEmpty)
            .toList()
        : <String>[];
    final awaiting = _s(raw['awaiting']);
    final next = _s(raw['nextAction']);
    return ChatContext0812(
      state: state,
      viewerSide: _s(raw['viewerSide']) == 'owner' ? 'owner' : 'provider',
      applicationId: _id(raw['applicationId']),
      bookingId: _id(raw['bookingId']),
      serviceType: _s(raw['serviceType']),
      startDay: _s(slot['startDay']),
      endDay: _s(slot['endDay']),
      timeFrom: _s(slot['timeFrom']),
      timeTo: _s(slot['timeTo']),
      tbd: slot['tbd'] == true,
      awaiting: awaiting.isEmpty ? null : awaiting,
      nextAction: next.isEmpty ? null : next,
      price: price,
      offer: offer,
      petNames: pets,
      petPhoto: _s(raw['petPhoto']),
      others: raw['others'] is num ? (raw['others'] as num).toInt() : 0,
      postId: _id(raw['postId']),
      serviceLocation: _s(raw['serviceLocation']),
      placeChosen: raw['placeChosen667'] == true,
      animalTypes: raw['animalTypes'] is List
          ? (raw['animalTypes'] as List).map((e) => _s(e)).toList()
          : const <String>[],
    );
  }
}

// ── Textes (purs) ──────────────────────────────────────────────────────────

/// « Hélios », « Hélios et Nala », « Hélios, Nala et Rex ». Pure.
String chatPetsLabel0812(List<String> names) {
  final list = names.where((n) => n.trim().isNotEmpty).toList();
  if (list.isEmpty) return '';
  if (list.length == 1) return list.first;
  final head = list.sublist(0, list.length - 1).join(', ');
  return 'c0812_and'.tr.replaceAll('{a}', head).replaceAll('{b}', list.last);
}

/// « 21 → 23 déc. · 18:00 » ; « Dates à prévoir ». Pure.
String chatSlotLabel0812(ChatContext0812 c, {DateTime? now}) {
  if (c.tbd || c.startDay.isEmpty) return 'c0812_dates_tbd'.tr;
  // 663 (ZOE G2) — créneau d'heures qui passe minuit (23:00–00:00) sur deux jours qui se suivent : c'est UNE
  // promenade, on n'écrit que le jour de départ (plus « 12 → 13 déc. · 23:00–00:00 »).
  final bool overMidnight663 = c.timeFrom.isNotEmpty &&
      c.timeTo.isNotEmpty &&
      c.endDay.isNotEmpty &&
      c.endDay != c.startDay &&
      c.timeTo.compareTo(c.timeFrom) < 0 &&
      (DateTime.tryParse(c.endDay)?.difference(DateTime.tryParse(c.startDay) ?? DateTime(1970)).inDays ?? 9) == 1;
  final days = dateRange651(
      serviceDay: c.startDay,
      endDay: (c.endDay.isEmpty || overMidnight663) ? null : c.endDay,
      now: now);
  if (c.timeFrom.isEmpty) return days;
  final hours =
      c.timeTo.isEmpty ? c.timeFrom : '${c.timeFrom}–${c.timeTo}';
  return days.isEmpty ? hours : '$days · $hours';
}

/// 667 (ZOE, défaut relevé par PAM : « 26 → 29 de » coupé net en portugais,
/// « · » seul en bout de ligne avec une heure) — début du résumé : animal ·
/// service, SANS le créneau, qui a sa propre ligne quand tout ne tient pas sur
/// une seule (voir [ChatSummary667]). Pure.
String chatSummaryHead667(ChatContext0812 c) => <String>[
      chatPetsLabel0812(c.petNames),
      serviceLabel651(c.serviceType),
    ].where((s) => s.trim().isNotEmpty).join(' · ');

/// Première ligne : animal · service · créneau. Pure.
String chatSummaryLine0812(ChatContext0812 c, {DateTime? now}) {
  final parts = <String>[
    chatPetsLabel0812(c.petNames),
    serviceLabel651(c.serviceType),
    chatSlotLabel0812(c, now: now),
  ].where((s) => s.trim().isNotEmpty).toList();
  return parts.join(' · ');
}

/// Où en est la demande, dit du point de vue du rôle connecté. Pure.
/// Vide quand le bandeau « [prénom] a candidaté » (628) le dit déjà.
String chatStatusLine0812(ChatContext0812 c, String peerFirst) {
  String f(String key) => key.tr.nom667('{name}', peerFirst);
  final o = c.offer;
  final price = c.price?.label ?? '';
  switch (c.state) {
    case 'offer_waiting_provider':
      final amount = o?.amountLabel ?? '';
      return c.isOwner
          ? f('c0812_st_offer_owner').replaceAll('{price}', amount)
          : f('c0812_st_offer_provider').replaceAll('{price}', o?.providerLabel ?? amount);
    case 'application_waiting_owner':
      if (c.isOwner) {
        if (o?.status == 'accepted') {
          return f('c0812_st_offer_accepted_owner')
              .replaceAll('{price}', price.isNotEmpty ? price : o!.amountLabel);
        }
        if (o?.status == 'declined' && price.isNotEmpty) {
          return f('c0812_st_offer_declined_owner').replaceAll('{price}', price);
        }
        return ''; // le bandeau 628 « a candidaté » + « Choisir » le dit déjà
      }
      if (o?.status == 'accepted') {
        return f('c0812_st_offer_accepted_provider')
            .replaceAll('{price}', price.isNotEmpty ? price : o!.netLabel);
      }
      return price.isEmpty
          ? f('c0812_st_wait_choice_noprice')
          : f('c0812_st_wait_choice').replaceAll('{price}', price);
    case 'request_open': // 667 — il a écrit, il n'a pas postulé
      return c.isOwner ? '' : f('apply667_chat_status');
    case 'application_not_chosen':
      return c.isOwner ? 'c0812_st_not_chosen_owner'.tr : f('c0812_st_not_chosen');
    case 'booking_waiting_provider':
      return c.isOwner ? f('c0812_st_bwait_owner') : f('c0812_st_bwait_provider');
    case 'booking_waiting_payment':
      return c.isOwner ? f('c0812_st_bpay_owner') : f('c0812_st_bpay_provider');
    case 'booking_paid':
      return 'c0812_st_bpaid'.tr;
    case 'booking_done':
      return 'c0812_st_bdone'.tr;
    case 'booking_closed':
      return 'c0812_st_bclosed'.tr;
  }
  return '';
}

/// Ligne « Tu toucherais X » (prestataire devant une proposition). Pure.
String chatNetLine0812(ChatContext0812 c) {
  if (c.isOwner || c.state != 'offer_waiting_provider') return '';
  final net = c.offer?.netLabel ?? '';
  return net.isEmpty ? '' : 'c0812_st_offer_net'.tr.replaceAll('{net}', net);
}

/// 667 — « Tu gardes son chien chez Corinne » (demande pas encore postulée). Pure.
String chatPlaceLine667(ChatContext0812 c, String peerFirst) {
  if (c.isOwner || c.state != 'request_open') return '';
  return placeSentence667(
    serviceType: c.serviceType,
    serviceLocation: c.serviceLocation,
    chosen: c.placeChosen,
    ownerFirst: peerFirst,
    petTypes: c.animalTypes,
    petCount: c.petNames.isEmpty ? 1 : c.petNames.length,
  );
}

/// Les boutons à montrer au rôle connecté. Pure.
List<ChatCtxAction0812> chatActions0812(ChatContext0812 c) {
  switch (c.nextAction) {
    case 'apply':
      if (!c.isOwner && c.postId != null) {
        return const [ChatCtxAction0812.apply];
      }
    case 'answer_offer':
      if (!c.isOwner && c.applicationId != null) {
        return const [ChatCtxAction0812.acceptOffer, ChatCtxAction0812.keepPrice];
      }
    case 'pay':
      if (c.isOwner && c.bookingId != null) {
        return const [ChatCtxAction0812.pay, ChatCtxAction0812.seeBooking];
      }
    case 'answer_booking':
      if (!c.isOwner && c.bookingId != null) {
        return const [ChatCtxAction0812.answerBooking];
      }
  }
  if (c.bookingId != null) return const [ChatCtxAction0812.seeBooking];
  return const <ChatCtxAction0812>[];
}

// ── Widget ─────────────────────────────────────────────────────────────────

class ChatContextBar0812 extends StatefulWidget {
  const ChatContextBar0812({
    super.key,
    required this.conversationId,
    required this.peerName,
    required this.accent,
    this.watch,
    this.fetcher,
    this.onAnswerOffer,
    this.onApply667,
    this.onContext,
    this.onSafeNotice,
    this.extraLine,
    this.trailing670,
  });

  /// 670 (pack V3) — « Suivre en direct » dans la carte de la prestation ; null = rien à suivre. Lu à chaque construction.
  final Widget? Function()? trailing670;

  /// 667 — le contexte lu (barre d'actions de la conversation).
  final void Function(ChatContext0812? ctx)? onContext;

  /// 669 — le serveur masque-t-il les coordonnées dans ce fil ?
  final void Function(bool on)? onSafeNotice;

  /// 667 — ligne de plus sous le créneau (« Rencontre : demain à 18 h ») ;
  /// '' = rien. Lue à chaque construction.
  final String Function()? extraLine;

  /// Test : remplace l'ouverture de la demande.
  final Future<void> Function(String postId)? onApply667;

  final String conversationId;
  final String peerName;
  final Color accent;

  /// Liste réactive des messages du fil : le résumé se relit quand elle change
  /// (proposition de prix, acceptation, paiement annoncés dans le fil).
  final RxList<dynamic>? watch;

  /// Test : remplace la lecture serveur.
  final Future<dynamic> Function(String conversationId)? fetcher;

  /// Test : remplace la réponse à la proposition de prix.
  final Future<void> Function(String applicationId, bool accept)? onAnswerOffer;

  @override
  State<ChatContextBar0812> createState() => _ChatContextBar0812State();
}

class _ChatContextBar0812State extends State<ChatContextBar0812> with WidgetsBindingObserver {
  ChatContext0812? _ctx;
  bool _answering = false;

  /// 667 — le chevron : null = automatique (ouvert quand c'est à moi de
  /// répondre ou de payer, replié sinon : la conversation garde la place).
  bool? _open667;
  Worker? _worker;
  Timer? _debounce;
  int _seq = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    chatPanelOpen670.addListener(_room);
    _load();
    final w = widget.watch;
    if (w != null) {
      _worker = ever<List<dynamic>>(w, (_) {
        _debounce?.cancel();
        _debounce = Timer(const Duration(milliseconds: 900), _load);
      });
    }
  }

  /// 670 (ZOE) — clavier ou émojis ouverts : la carte se replie d'elle-même, le champ de message garde toujours sa place.
  bool _typing = false;

  @override
  void didChangeMetrics() => _room();

  void _room() {
    if (!mounted) return;
    final bool v = chatPanelOpen670.value || View.of(context).viewInsets.bottom > 0;
    if (v != _typing) setState(() => _typing = v);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    chatPanelOpen670.removeListener(_room);
    _worker?.dispose();
    _debounce?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    final id = widget.conversationId.trim();
    if (id.isEmpty) return;
    final seq = ++_seq;
    try {
      final res = widget.fetcher != null
          ? await widget.fetcher!(id)
          : await Get.find<ApiClient>()
              .get('/conversations/$id/context0812', requiresAuth: true);
      if (!mounted || seq != _seq) return;
      setState(() => _ctx = ChatContext0812.tryParse(res));
      widget.onContext?.call(_ctx);
      widget.onSafeNotice?.call(res is Map && res['safeNotice669'] == true);
    } catch (_) {
      // Ancien serveur (404) ou réseau : pas de bandeau, la conversation reste.
    }
  }

  Future<void> _answer(bool accept) async {
    final c = _ctx;
    final appId = c?.applicationId;
    if (appId == null || _answering) return;
    setState(() => _answering = true);
    final first = ChatOpen0812.firstNameOf(widget.peerName);
    try {
      if (widget.onAnswerOffer != null) {
        await widget.onAnswerOffer!(appId, accept);
      } else {
        await Get.find<SitterRepository>()
            .answerPriceOffer651(applicationId: appId, accept: accept);
      }
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'c0812_answer_sent'.tr.nom667('{name}', first),
      );
    } on ApiException catch (e) {
      final code = e.statusCode ?? 0;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: (code == 404 || code == 409 || code == 410)
            ? 'c0812_answer_gone'.tr
            : 'c0812_answer_failed'.tr,
      );
    } catch (_) {
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'c0812_answer_failed'.tr);
    } finally {
      if (mounted) setState(() => _answering = false);
      await _load();
    }
  }

  /// 667 — « Postuler » : la demande s'ouvre (lieu, dates, gain, « Proposer un
  /// autre prix ») avec sa barre « Postuler ». Au retour, le bandeau se relit :
  /// il passe à « en attente de sa réponse ».
  Future<void> _apply667(String postId) async {
    if (_answering) return;
    setState(() => _answering = true);
    try {
      if (widget.onApply667 != null) {
        await widget.onApply667!(postId);
      } else {
        final repo = Get.isRegistered<PostRepository>()
            ? Get.find<PostRepository>()
            : PostRepository(Get.find<ApiClient>());
        final post = await repo.getPostById(postId);
        if (!mounted) return;
        if (post == null) throw StateError('demande introuvable');
        setState(() => _answering = false);
        await Get.to(() => NotificationPostViewScreen(post: post));
      }
    } catch (_) {
      CustomSnackbar.showInfo(
          title: 'notifications_title'.tr, message: 'notif602_post_gone'.tr);
    } finally {
      if (mounted) setState(() => _answering = false);
      await _load();
    }
  }

  Widget _button(ChatContext0812 c, ChatCtxAction0812 a, bool primary) {
    // 667 — pilules des maquettes (même comportement qu'ActionPillButton :
    // mêmes clés, libellés, icônes et appels ; « en cours » gardé).
    final tone = widget.accent;
    switch (a) {
      case ChatCtxAction0812.apply:
        return ResaAction667(
          key: const Key('chat667_apply'),
          label: 'apply661_apply'.tr,
          icon: Icons.send_rounded,
          accent: tone,
          primary: primary,
          compact: true,
          haptic: true,
          busy: _answering,
          onPressed: () => _apply667(c.postId!),
        );
      case ChatCtxAction0812.acceptOffer:
        return ResaAction667(
          key: const Key('chat0812_accept_offer'),
          label: 'c0812_accept_price'.tr.replaceAll('{price}', c.offer?.providerLabel ?? ''),
          icon: Icons.check_rounded,
          accent: tone,
          primary: primary,
          compact: true,
          haptic: true,
          busy: _answering,
          onPressed: () => _answer(true),
        );
      case ChatCtxAction0812.keepPrice:
        return ResaAction667(
          key: const Key('chat0812_keep_price'),
          label: 'c0812_keep_price'.tr,
          accent: tone,
          primary: primary,
          compact: true,
          busy: _answering,
          onPressed: () => _answer(false),
        );
      case ChatCtxAction0812.pay:
        return ResaAction667(
          key: const Key('chat0812_pay'),
          label: c.price == null
              ? 'owner_pay_now'.tr
              : 'c0812_pay'.tr.replaceAll('{price}', c.price!.label),
          icon: Icons.account_balance_wallet_rounded,
          accent: tone,
          primary: primary,
          compact: true,
          onPressed: () =>
              DeepLinkService.instance.openBookingPayment628(c.bookingId!),
        );
      case ChatCtxAction0812.answerBooking:
        return ResaAction667(
          key: const Key('chat0812_answer_booking'),
          label: 'c0812_answer_booking'.tr,
          icon: Icons.reply_rounded,
          accent: tone,
          primary: primary,
          compact: true,
          onPressed: () => openBookingDetail0812(c.bookingId!),
        );
      case ChatCtxAction0812.seeBooking:
        return ResaAction667(
          key: const Key('chat0812_see_booking'),
          label: 'c0812_see_booking'.tr,
          icon: Icons.event_note_rounded,
          accent: tone,
          primary: primary,
          compact: true,
          onPressed: () => openBookingDetail0812(c.bookingId!),
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = _ctx;
    if (c == null) return const SizedBox.shrink();
    // Petit téléphone ou très grand texte : la carte s'efface le temps d'écrire, le dernier message et le champ restent visibles.
    final double room670 = chatWriteRoom670(context);
    if (_typing && room670 < 400) return const SizedBox.shrink();
    // Clavier fermé mais très grand texte : repliée d'office, et elle défile si on l'ouvre.
    final bool cramped = room670 < 360;
    final first = ChatOpen0812.firstNameOf(widget.peerName);
    final summary = chatSummaryLine0812(c);
    final status = chatStatusLine0812(c, first);
    final net = chatNetLine0812(c);
    final place = chatPlaceLine667(c, first);
    final actions = chatActions0812(c);
    final bool mustAct = actions.any((a) => a != ChatCtxAction0812.seeBooking);
    final String extra = widget.extraLine?.call() ?? '';
    final bool hasMore = actions.isNotEmpty || net.isNotEmpty || place.isNotEmpty || c.others > 0 || c.price != null;
    final bool open = !_typing && hasMore && (_open667 ?? (mustAct && !cramped));
    final accentText = AppColors.accentOn(context, widget.accent);
    // 667 (PAM, 15/12) — carte crème flottante des maquettes : coins 22,
    // sans contour, ombre douce teintée du rôle ; texte brun, boutons pilule.
    // Mêmes lignes, mêmes actions, mêmes conditions qu'avant.
    final BorderRadius radius = BorderRadius.circular(D667.rTile - 6);
    // 670 — le bouton à droite du nom ; sur un petit téléphone ou en grand texte, dessous, pour ne couper ni l'un ni l'autre.
    final Widget? live670 = _typing ? null : widget.trailing670?.call();
    bool tight670() {
      if (c.myTurn || open || MediaQuery.textScalerOf(context).scale(10) > 11.5) return true;
      final double room = MediaQuery.sizeOf(context).width - 24.w - 14 - 44 - 9 - 6 - 150 - 24;
      double wide(String t) {
        final TextPainter p = TextPainter(text: TextSpan(text: t, style: inter667(size: 13.5.sp, weight: FontWeight.w800)), textDirection: TextDirection.ltr, maxLines: 1)..layout();
        final double v = p.width;
        p.dispose();
        return v;
      }

      return wide(chatSummaryHead667(c)) > room || wide(chatSlotLabel0812(c)) > room;
    }

    final bool below670 = live670 != null && tight670();
    final bool beside670 = live670 != null && !below670;
    final Widget card = Padding(
      padding: EdgeInsets.fromLTRB(12.w, 4, 12.w, 6),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: radius,
          boxShadow: D667.cardShadow(context, widget.accent, main: true),
        ),
        child: Container(
      key: const Key('chat0812_context_bar'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(beside670 ? 10 : 14, 12, beside670 ? 4 : 8, 12),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: radius,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _PetDot(url: c.petPhoto, accent: widget.accent),
              SizedBox(width: beside670 ? 9 : 12),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // 667 — une ligne si tout tient, sinon le créneau passe
                    // entier à la ligne suivante ; « … » en dernier recours.
                    if (summary.isEmpty)
                      InterText(
                        key: const Key('chat0812_summary'),
                        text: 'c0812_ctx_label'.tr,
                        fontSize: 13.5.sp,
                        fontWeight: FontWeight.w800,
                        color: D667.ink(context),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      )
                    else
                      ChatSummary667(
                        head: chatSummaryHead667(c),
                        slot: chatSlotLabel0812(c),
                        fontSize: 13.5.sp,
                        color: D667.ink(context),
                      ),
                    // 670 — à côté du bouton : deux lignes comme la maquette ; l'état se lit en ouvrant la carte (ou si c'est à moi).
                    if (status.isNotEmpty && !_typing && (!beside670 || open || c.myTurn)) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        key: const Key('chat0812_status'),
                        text: status,
                        fontSize: 12.sp,
                        fontWeight: c.myTurn ? FontWeight.w800 : FontWeight.w600,
                        color: c.myTurn
                            ? accentText
                            : D667.soft(context),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                    if (extra.isNotEmpty && !_typing) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        key: const Key('chat667_extra'),
                        text: extra,
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w700,
                        color: accentText,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                    if (open && c.price != null && net.isEmpty) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        key: const Key('chat667_price'),
                        text: (c.isOwner ? 'meet667_l_total' : 'act667_you_get').tr + (Get.locale?.languageCode == 'fr' ? ' : ' : ': ') + c.price!.label,
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w700,
                        color: D667.ink(context),
                        maxLines: 2,
                      ),
                    ],
                    if (open && place.isNotEmpty) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        key: const Key('chat667_place'),
                        text: place,
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w600,
                        color: D667.soft(context),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                    if (open && net.isNotEmpty) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        key: const Key('chat0812_net'),
                        text: net,
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w700,
                        color: AppColors.accentOn(context, const Color(0xFF077A38)),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                    if (c.others > 0 && !_typing) ...[
                      SizedBox(height: 2.h),
                      InterText(
                        key: const Key('chat0812_others'),
                        text: 'c0812_others'.tr.replaceAll('{n}', '${c.others}'),
                        fontSize: 11.sp,
                        fontWeight: FontWeight.w500,
                        color: D667.soft(context),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ],
                ),
              ),
              if (beside670) ...<Widget>[const SizedBox(width: 6), live670],
              // 667 — le chevron des maquettes : détail de la prestation,
              // total, état et accès à la réservation.
              if (hasMore)
                Semantics(
                  button: true,
                  label: (open ? 'ctx667_less' : 'ctx667_more').tr,
                  excludeSemantics: true,
                  child: InkWell(
                    key: const Key('chat667_chevron'),
                    customBorder: const CircleBorder(),
                    onTap: () {
                      // Clavier ouvert : on le range d'abord, sinon la carte resterait repliée.
                      if (_typing) FocusManager.instance.primaryFocus?.unfocus();
                      setState(() => _open667 = !open);
                    },
                    child: SizedBox(
                      width: beside670 ? 24 : 44,
                      height: 44,
                      child: AnimatedRotation(
                        turns: open ? 0.5 : 0,
                        duration: const Duration(milliseconds: 180),
                        child: Icon(Icons.keyboard_arrow_down_rounded, size: 26, color: accentText),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          if (below670) Padding(padding: const EdgeInsets.only(top: 8), child: live670),
          if (open && actions.isNotEmpty) ...[
            const SizedBox(height: 12),
            // 667 — côte à côte quand la carte est assez large ; sinon (petit
            // téléphone, texte agrandi) l'un sous l'autre, pleine largeur :
            // un libellé n'est jamais réduit au point de devenir illisible.
            Padding(
              padding: const EdgeInsets.only(right: 6), // marges égales (le chevron est plus au bord)
              child: LayoutBuilder(
              builder: (BuildContext context, BoxConstraints box) {
                final bool stack = actions.length > 1 &&
                    (box.maxWidth < 300 ||
                        MediaQuery.textScalerOf(context).scale(10) >= 12);
                if (stack) {
                  return Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      for (var i = 0; i < actions.length; i++) ...[
                        if (i > 0) const SizedBox(height: 8),
                        _button(c, actions[i], i == 0),
                      ],
                    ],
                  );
                }
                return Row(
                  children: [
                    for (var i = 0; i < actions.length; i++) ...[
                      if (i > 0) SizedBox(width: 8.w),
                      Expanded(child: _button(c, actions[i], i == 0)),
                    ],
                  ],
                );
              },
            ),
            ),
          ],
        ],
      ),
        ),
      ),
    );
    if (!cramped) return card;
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.2),
      child: SingleChildScrollView(child: card),
    );
  }
}

/// 667 (ZOE) — première ligne de l'en-tête d'une conversation : « animal ·
/// service · créneau » sur UNE ligne quand tout tient ; sinon le créneau passe
/// ENTIER à la ligne suivante (« Rex · Promenade » puis « 26 → 29 dez. ·
/// 10:00–11:00 »). Jamais un mot coupé net, jamais un « · » seul en bout de
/// ligne ; « … » seulement si une ligne seule est encore trop longue.
class ChatSummary667 extends StatelessWidget {
  const ChatSummary667({
    super.key,
    required this.head,
    required this.slot,
    required this.fontSize,
    required this.color,
  });

  final String head;
  final String slot;

  /// Taille passée à [InterText] (qui la met à l'échelle une 2e fois).
  final double fontSize;
  final Color color;

  /// Le texte [text] tient-il sur une ligne de [maxWidth] ? Même style que
  /// [InterText] : Inter graisse 800 à [size] (taille finale, déjà à
  /// l'échelle), mêmes points de prénom ([nameDots655]), même zoom du texte.
  static bool fitsOneLine(
      BuildContext context, String text, double maxWidth, double size) {
    if (!maxWidth.isFinite) return true;
    // Le `Text` fusionne son style avec le style par défaut du thème
    // (interlettrage…) : la mesure fait pareil.
    final TextStyle style = DefaultTextStyle.of(context).style.merge(GoogleFonts.inter(
      fontSize: size,
      fontWeight: FontWeight.w800,
    ).copyWith(fontFamilyFallback: cjkFontFallback));
    final TextPainter tp = TextPainter(
      text: TextSpan(text: nameDots655(text), style: style),
      maxLines: 1,
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
    )..layout(maxWidth: maxWidth);
    final bool over = tp.didExceedMaxLines;
    tp.dispose();
    return !over;
  }

  @override
  Widget build(BuildContext context) {
    final String full = <String>[head, slot]
        .where((String s) => s.trim().isNotEmpty)
        .join(' · ');
    // 667 — « Hélios und Mia · Betreuung zu Hause » : deux lignes au besoin à
    // côté du chevron, jamais coupé.
    Widget line(String text, Key key, {int lines = 1}) => InterText(
          key: key,
          text: text,
          fontSize: fontSize,
          fontWeight: FontWeight.w800,
          color: color,
          maxLines: lines,
          overflow: TextOverflow.ellipsis,
        );
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints box) {
        // InterText applique `.sp` à la taille qu'on lui donne.
        final double size = fontSize.sp;
        final bool twoParts = head.trim().isNotEmpty && slot.trim().isNotEmpty;
        if (!twoParts || fitsOneLine(context, full, box.maxWidth, size)) {
          return line(full, const Key('chat0812_summary'), lines: 2);
        }
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            line(head, const Key('chat0812_summary'), lines: 2),
            line(slot, const Key('chat667_summary_slot')),
          ],
        );
      },
    );
  }
}

class _PetDot extends StatelessWidget {
  const _PetDot({required this.url, required this.accent});
  final String url;
  final Color accent;

  // 667 — portrait de l'animal cerclé de la couleur du rôle (maquettes).
  @override
  Widget build(BuildContext context) {
    final double size = 44;
    final Widget fallback = Container(
      color: D667.slot(context, accent),
      alignment: Alignment.center,
      child: Icon(Icons.pets_rounded,
          size: 20, color: D667.onTint(context, accent)),
    );
    return Container(
      width: size,
      height: size,
      padding: const EdgeInsets.all(2.5),
      decoration: BoxDecoration(shape: BoxShape.circle, color: D667.of(accent).ring),
      child: ClipOval(
        child: url.isEmpty || !url.startsWith('http')
            ? fallback
            : Image.network(
                url,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => fallback,
              ),
      ),
    );
  }
}
