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
import 'package:hopetsit/utils/care677.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/views/chat_shared/chat_pair676.dart';
import 'package:hopetsit/views/chat_shared/chat_api.dart';
import 'package:hopetsit/views/chat_shared/chat_role676.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/nbsp655.dart' show label671;
import 'package:hopetsit/views/chat_shared/chat_card671.dart';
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
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667;
import 'package:hopetsit/views/chat_shared/chat_composer.dart' show chatPanelOpen670, chatWriteRoom670;
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/chat_shared/pawfollow_widgets.dart' show PawFollowPill;
import 'package:hopetsit/views/notifications/notification_post_view_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/care_text677.dart';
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
    this.offline676 = false,
    this.providerRole = '',
  });

  /// `sitter` | `walker` : le métier du prestataire de cette demande.
  final String providerRole;

  /// 676 (point 22) — demande plus en ligne (masquée) : on ne peut plus y choisir de candidat. Dit par le serveur.
  final bool offline676;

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
    String state = _s(raw['state']);
    // 676 — payée et retour confirmé : la carte dit « Terminée ». Le serveur le dit à part, l'état ne change pas pour la 675.
    if (state == 'booking_paid' && raw['serviceDone676'] == true) state = 'booking_done';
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
    // Le serveur rend « aucune action » au propriétaire qui devait choisir = demande masquée (depuis le 29/12). Quand
    // c'est au gardien de répondre, « aucune action » est normal : seul le mot du serveur compte.
    final bool offline = raw['requestOffline676'] == true ||
        (state == 'application_waiting_owner' && _s(raw['viewerSide']) == 'owner' && raw.containsKey('nextAction') && next.isEmpty);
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
      offline676: offline,
      providerRole: _s(raw['providerRole']).toLowerCase(),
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
  final (String days, String hours) = chatSlotParts676(c, now: now);
  return <String>[days, hours].where((String x) => x.isNotEmpty).join(' · ');
}

/// 676 — les jours et les heures à part : sur une ligne trop courte, les heures passent dessous ENTIÈRES. Pure.
(String, String) chatSlotParts676(ChatContext0812 c, {DateTime? now}) {
  if (c.tbd || c.startDay.isEmpty) return ('c0812_dates_tbd'.tr, '');
  // 663 (ZOE G2) — créneau d'heures qui passe minuit (23:00–00:00) sur deux jours qui se suivent : c'est UNE
  // promenade, on n'écrit que le jour de départ (plus « 12 → 13 déc. · 23:00–00:00 »).
  final bool overMidnight663 = c.timeFrom.isNotEmpty &&
      c.timeTo.isNotEmpty &&
      c.endDay.isNotEmpty &&
      c.endDay != c.startDay &&
      c.timeTo.compareTo(c.timeFrom) < 0 &&
      (DateTime.tryParse(c.endDay)?.difference(DateTime.tryParse(c.startDay) ?? DateTime(1970)).inDays ?? 9) == 1;
  final days671 = dateRange651(
      serviceDay: c.startDay,
      endDay: (c.endDay.isEmpty || overMidnight663) ? null : c.endDay,
      now: now);
  final days = shortRange671(days671); // « 2 → 5 janv. 2027 », partout pareil
  if (c.timeFrom.isEmpty) return (days, '');
  // 671 (ZOE, X23) — même écriture que partout : « 10 h–11 h », « 10:00 AM–11:00 AM ».
  final hours = hoursText671(c.timeFrom, c.timeTo, TimePhrase656.appLang());
  return (days, hours);
}

/// 667 (ZOE, défaut relevé par PAM : « 26 → 29 de » coupé net en portugais,
/// « · » seul en bout de ligne avec une heure) — début du résumé : animal ·
/// service, SANS le créneau, qui a sa propre ligne quand tout ne tient pas sur
/// une seule (voir [ChatSummary667]). Pure.
String chatSummaryHead667(ChatContext0812 c) => <String>[
      chatPetsLabel0812(c.petNames),
      serviceLabel651(c.serviceType),
    ].where((s) => s.trim().isNotEmpty).join(' · ');

/// 671, 677 — « Garde chez Julie » quand on connaît le prénom ; sinon « Garde · chez moi » (propriétaire) ou « Garde · chez
/// toi » (gardien). Seulement si le lieu est vraiment connu ; sinon le nom du service. Pure (hors `.tr`).
String chatServiceTitle671(ChatContext0812 c, String peerFirst) {
  final String label = serviceLabel651(c.serviceType);
  final String full = careLabel677(
    serviceType: c.serviceType,
    location: c.serviceLocation,
    chosen: c.placeChosen,
    viewerIsOwner: c.isOwner,
  );
  if (full == label) return label;
  final bool mine = (c.serviceLocation.trim().toLowerCase() == 'at_sitter') != c.isOwner;
  // La garde en journée garde son nom : pas de phrase avec prénom pour elle.
  if (mine || peerFirst.trim().isEmpty || label != 'svc677_care'.tr) return full;
  return 'c671_home_name'.tr.nom667('{name}', peerFirst.trim());
}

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
  // 676 — on dit pourquoi « Réserver » n'est plus là.
  if (c.isOwner && c.offline676 && c.bookingId == null) return 'hide676_offline'.tr;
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

/// 671 — la réservation de ce fil est payée (en cours ou terminée). Pure.
bool chatIsPaid671(ChatContext0812 c) => c.state == 'booking_paid' || c.state == 'booking_done';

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

/// 671 — un bouton du fil posé dans la carte.
class ChatCardAct671 {
  const ChatCardAct671({required this.key, required this.label, required this.icon, required this.onTap});
  final Key key;
  final String label;
  final IconData icon;
  final VoidCallback onTap;
}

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
    this.liveFor671,
    this.role671 = 'owner',
    this.acts671,
    this.onOpen671,
    this.otherRole676 = '',
  });

  /// 676 — mon rôle dans cette demande quand ce n'est PAS le profil connecté ('' sinon) : répondre ou payer y passe d'abord.
  final String otherRole676;

  /// 671 — métier de la personne connectée : couleur de la carte.
  final String role671;

  /// 671 — boutons du fil montrés dans la carte ouverte (« Voir ma proposition », « Rencontre »…), à la suite des siens.
  final List<ChatCardAct671> Function()? acts671;

  /// 671 — carte ouverte ou repliée : la barre du bas ne répète pas les mêmes boutons.
  final void Function(bool open)? onOpen671;

  /// 670 (pack V3) — « Suivre en direct » dans la carte de la prestation ; null = rien à suivre. Lu à chaque construction.
  final Widget? Function()? trailing670;

  /// 671 — ce que suit ce bouton (« Mia · Promenade ») quand la carte parle d'une autre demande, pas encore payée.
  final String Function()? liveFor671;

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
              .get('/conversations/$id/context0812', queryParameters: ChatApi.par676, requiresAuth: true);
      if (!mounted || seq != _seq) return;
      ChatPairs676.applyContext(id, res); // où écrire, et de quoi parle chaque fil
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

  /// Fait [act] avec le bon profil connecté ; sinon propose d'y passer.
  void _as676(VoidCallback act) {
    if (widget.otherRole676.isEmpty) return act();
    unawaited(askRole676(context, role: widget.otherRole676, conversationId: ChatPairs676.writeOf(widget.conversationId), accent: widget.accent));
  }

  Widget _button(ChatContext0812 c, ChatCtxAction0812 a, bool primary) {
    // 667 — pilules des maquettes (même comportement qu'ActionPillButton :
    // mêmes clés, libellés, icônes et appels ; « en cours » gardé).
    final ChatTone671 tone = ChatTone671.of(widget.role671);
    switch (a) {
      case ChatCtxAction0812.apply:
        return ChatBtn671(
          key: const Key('chat667_apply'),
          label: 'apply661_apply'.tr,
          icon: Icons.send_rounded,
          tone: tone,
          primary: primary,
          busy: _answering,
          onTap: () => _as676(() => _apply667(c.postId!)),
        );
      case ChatCtxAction0812.acceptOffer:
        return ChatBtn671(
          key: const Key('chat0812_accept_offer'),
          label: 'c0812_accept_price'.tr.replaceAll('{price}', c.offer?.providerLabel ?? ''),
          icon: Icons.check_rounded,
          tone: tone,
          primary: primary,
          busy: _answering,
          onTap: () => _as676(() => _answer(true)),
        );
      case ChatCtxAction0812.keepPrice:
        return ChatBtn671(
          key: const Key('chat0812_keep_price'),
          label: 'c0812_keep_price'.tr,
          tone: tone,
          primary: primary,
          busy: _answering,
          onTap: () => _as676(() => _answer(false)),
        );
      case ChatCtxAction0812.pay:
        return ChatBtn671(
          key: const Key('chat0812_pay'),
          label: c.price == null
              ? 'owner_pay_now'.tr
              : 'c0812_pay'.tr.replaceAll('{price}', c.price!.label),
          icon: Icons.account_balance_wallet_rounded,
          tone: tone,
          primary: primary,
          onTap: () => _as676(() => DeepLinkService.instance.openBookingPayment628(c.bookingId!)),
        );
      case ChatCtxAction0812.answerBooking:
        return ChatBtn671(
          key: const Key('chat0812_answer_booking'),
          label: 'c0812_answer_booking'.tr,
          icon: Icons.reply_rounded,
          tone: tone,
          primary: primary,
          onTap: () => openBookingDetail0812(c.bookingId!, role: widget.otherRole676),
        );
      case ChatCtxAction0812.seeBooking:
        return ChatBtn671(
          key: const Key('chat0812_see_booking'),
          label: 'c0812_see_booking'.tr,
          icon: Icons.event_note_rounded,
          tone: tone,
          primary: primary,
          onTap: () => openBookingDetail0812(c.bookingId!, role: widget.otherRole676),
        );
    }
  }

  bool? _told671;

  void _tellOpen671(bool open) {
    if (_told671 == open) return;
    _told671 = open;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.onOpen671?.call(_told671 ?? false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = _ctx;
    if (c == null) return const SizedBox.shrink();
    // Petit téléphone ou très grand texte : la carte s'efface le temps d'écrire, le dernier message et le champ restent visibles.
    final double room670 = chatWriteRoom670(context);
    if (_typing && room670 < 400) return const SizedBox.shrink();
    // Clavier fermé mais très grand texte : repliée d'office, et elle défile si on l'ouvre.
    final bool cramped = room670 < 360 || (MediaQuery.sizeOf(context).width < 350 && MediaQuery.textScalerOf(context).scale(10) > 11.5);
    final double tall = MediaQuery.sizeOf(context).height;
    final bool narrow = MediaQuery.sizeOf(context).width < 350;
    final ChatTone671 tone = ChatTone671.of(widget.role671);
    final String first = ChatOpen0812.firstNameOf(widget.peerName);
    final bool paid = c.state == 'booking_paid';
    final bool asks = c.state == 'request_open' && !c.isOwner; // pas encore postulé
    final String service = chatServiceTitle671(c, (widget.peerName.trim().isEmpty || widget.peerName == 'Unknown') ? '' : first);
    final String head = <String>[chatPetsLabel0812(c.petNames), service].where((String x) => x.trim().isNotEmpty).join(' · ');
    final (String days676, String hours676) = chatSlotParts676(c);
    final String status = paid
        ? 'c671_confirmed'.tr
        : asks
            ? (first.trim().isEmpty ? 'c671_tip_anon'.tr : 'c671_tip'.tr.nom667('{name}', first))
            : chatStatusLine0812(c, first);
    final String net = chatNetLine0812(c);
    // Le lieu déjà écrit dans le titre n'est pas répété.
    final String place = service == serviceLabel651(c.serviceType) ? chatPlaceLine667(c, first) : '';
    List<ChatCtxAction0812> actions = chatActions0812(c);
    // 676 — petit téléphone, carte ouverte d'office : le 2e bouton était coupé par la bande d'aide. « Voir la réservation »
    // reste à un geste (toucher le résumé, ou déplier la carte) ; l'action attendue garde toute la place.
    if (_open667 == null && tall < 700 && actions.length > 1) {
      actions = actions.where((ChatCtxAction0812 a) => a != ChatCtxAction0812.seeBooking).toList();
    }
    final List<ChatCardAct671> acts = widget.acts671?.call() ?? const <ChatCardAct671>[];
    final bool mustAct = actions.any((a) => a != ChatCtxAction0812.seeBooking);
    final String extra = widget.extraLine?.call() ?? '';
    final Widget? live = _typing ? null : widget.trailing670?.call();
    final bool sharing = live is PawFollowPill && live.live;
    // 671 (ZOE) — le direct vaut pour une autre réservation, déjà payée : il passe APRÈS l'action attendue, avec son nom.
    final bool liveLater = live is PawFollowPill && !paid && !sharing && mustAct;
    final String liveName = liveLater ? (widget.liveFor671?.call() ?? '') : '';
    final bool hasMore = actions.isNotEmpty || acts.isNotEmpty || net.isNotEmpty || place.isNotEmpty || c.others > 0 || c.price != null || live != null;
    final bool open = !_typing && hasMore && (_open667 ?? (!cramped && (asks ? tall >= 700 && !narrow : mustAct || (live != null && paid && tall >= 700))));
    _tellOpen671(open);
    final Color ink = D667.ink(context), soft = D667.soft(context), tint = tone.text(context);
    final bool big = open && tall >= 600 && !narrow;

    final Widget facts = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        // 677 — trois lignes : « Rex · Garde en journée · chez le propriétaire » perdait la fin du lieu.
        CareText677(head.isEmpty ? 'c0812_ctx_label'.tr : head,
            textKey: const Key('chat0812_summary'), maxLines: 3, overflow: TextOverflow.ellipsis, style: pop667(size: narrow ? 15 : 17, color: ink, height: 1.22)),
        if (days676.isNotEmpty || hours676.isNotEmpty)
          ChatSlot676(days: days676, hours: hours676, color: D667.dark(context) ? ink : const Color(0xFF5A2410), size: narrow ? 13 : 14, textKey: const Key('chat667_summary_slot')),
        if (status.isNotEmpty && !_typing)
          ChatFact671(
            icon: paid ? Icons.check_circle_rounded : null,
            text: status,
            color: c.myTurn || paid || asks ? tint : soft,
            iconColor: paid ? const Color(0xFF12B04D) : null,
            size: narrow ? 12.5 : 13.5,
            lines: 3,
            bold: c.myTurn || paid || asks,
            textKey: const Key('chat0812_status'),
          ),
        if (extra.isNotEmpty && !_typing)
          ChatFact671(icon: Icons.handshake_outlined, text: extra, color: tint, size: 13, bold: true, textKey: const Key('chat667_extra')),
        // 671 (ZOE) — le prix déjà dit par l'état n'est pas répété dessous.
        if (open && c.price != null && net.isEmpty && c.state != 'booking_closed' && !status.contains(c.price!.label))
          ChatFact671(
            icon: null,
            // 671 — payé : on ne dit plus « à payer ».
            text: label671((!c.isOwner ? 'act667_you_get' : chatIsPaid671(c) ? 'm0812_total_paid' : 'meet667_l_total').tr) + c.price!.label,
            color: ink,
            size: 13,
            bold: true,
            textKey: const Key('chat667_price'),
          ),
        if (open && place.isNotEmpty) ChatFact671(icon: null, text: place, color: soft, size: 13, textKey: const Key('chat667_place')),
        if (open && net.isNotEmpty)
          ChatFact671(icon: null, text: net, color: AppColors.accentOn(context, const Color(0xFF077A38)), size: 13, bold: true, textKey: const Key('chat0812_net')),
        if (c.others > 0 && !_typing)
          ChatFact671(icon: null, text: 'c0812_others'.tr.replaceAll('{n}', '${c.others}'), color: soft, size: 12, textKey: const Key('chat0812_others')),
      ],
    );

    final List<Widget> buttons = <Widget>[
      if (open) ...<Widget>[
        for (final ChatCtxAction0812 a in actions)
          // Le partage rose passe devant : le dossier reste à un geste sur le résumé.
          if (!(a == ChatCtxAction0812.seeBooking && live != null && actions.length == 1)) _button(c, a, a == actions.first && (a != ChatCtxAction0812.seeBooking)),
        for (final ChatCardAct671 a in acts)
          ChatBtn671(key: a.key, label: a.label, icon: a.icon, tone: tone, primary: actions.isEmpty && a == acts.first, onTap: a.onTap),
      ],
    ];

    final Widget card = Padding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 6),
      child: ChatCardBox671(
        key: const Key('chat0812_context_bar'),
        tone: tone,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            Row(
              children: <Widget>[
                Expanded(
                  child: Semantics(
                    button: c.bookingId != null,
                    hint: c.bookingId != null ? 'c0812_see_booking'.tr : null,
                    child: InkWell(
                      key: const Key('chat671_summary_tap'),
                      borderRadius: BorderRadius.circular(16),
                      // Réservation connue : le résumé ouvre le dossier. Sinon il plie ou déplie la carte.
                      onTap: c.bookingId != null ? () => openBookingDetail0812(c.bookingId!, role: widget.otherRole676) : (hasMore ? () => _flip671(open) : null),
                      child: Row(children: <Widget>[
                        ChatPet671(url: c.petPhoto, tone: tone, size: big ? 66 : 46),
                        SizedBox(width: big ? 13 : 11),
                        Expanded(child: facts),
                      ]),
                    ),
                  ),
                ),
                if (live is PawFollowPill && !open && !sharing && !liveLater) ...<Widget>[const SizedBox(width: 6), live.round671()],
                // 667 — le chevron des maquettes : détail de la prestation, total, état et accès à la réservation.
                if (hasMore)
                  Semantics(
                    button: true,
                    expanded: open,
                    label: (open ? 'ctx667_less' : 'ctx667_more').tr,
                    excludeSemantics: true,
                    child: InkWell(
                      key: const Key('chat667_chevron'),
                      customBorder: const CircleBorder(),
                      onTap: () => _flip671(open),
                      child: SizedBox(
                        width: 44,
                        height: 48,
                        child: AnimatedRotation(
                          turns: open ? 0.5 : 0,
                          duration: const Duration(milliseconds: 180),
                          child: Icon(Icons.keyboard_arrow_down_rounded, size: 30, color: tint),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            if (live != null && !liveLater && (open || sharing || live is! PawFollowPill)) Padding(padding: const EdgeInsets.only(top: 10), child: live),
            if (buttons.isNotEmpty) ...<Widget>[
              const SizedBox(height: 10),
              // 667 — côte à côte quand la carte est assez large ; sinon (petit téléphone, texte agrandi) l'un sous l'autre.
              LayoutBuilder(
                builder: (BuildContext context, BoxConstraints box) {
                  final bool stack = buttons.length > 2 || (buttons.length > 1 && (box.maxWidth < 270 || MediaQuery.textScalerOf(context).scale(10) >= 12));
                  return stack
                      ? Column(mainAxisSize: MainAxisSize.min, children: <Widget>[
                          for (int i = 0; i < buttons.length; i++) Padding(padding: EdgeInsets.only(top: i > 0 ? 8 : 0), child: buttons[i]),
                        ])
                      // 671 — largeurs selon les libellés : les deux s'écrivent à la même taille.
                      : Row(children: <Widget>[
                          for (int i = 0; i < buttons.length; i++) ...<Widget>[
                            if (i > 0) const SizedBox(width: 8),
                            Expanded(flex: buttons[i] is ChatBtn671 ? (buttons[i] as ChatBtn671).naturalWidth(context).round() : 100, child: buttons[i]),
                          ],
                        ]);
                },
              ),
            ],
            if (live != null && liveLater && open) ...<Widget>[
              if (liveName.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(liveName, key: const Key('chat671_live_for'), textAlign: TextAlign.center, style: pop667(size: 13.5, color: tint, height: 1.25)),
                ),
              Padding(padding: EdgeInsets.only(top: liveName.isEmpty ? 10 : 6), child: live),
            ],
          ],
        ),
      ),
    );
    // 671 — carte très garnie (deux réservations) sur un petit écran : elle défile au lieu de dépasser ;
    // ouverte d'office, elle laisse le dernier message visible.
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: tall * (cramped ? 0.2 : tall < 700 ? (_open667 == true ? 0.5 : actions.length > 1 ? 0.46 : 0.38) : 0.5)),
      child: SingleChildScrollView(child: card),
    );
  }

  void _flip671(bool open) {
    // Clavier ouvert : on le range d'abord, sinon la carte resterait repliée.
    if (_typing) FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _open667 = !open);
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
