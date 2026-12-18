// 667 — LISTE DES MESSAGES, maquettes `Messages` (chat_667_daniel) :
//   · en-tête clair : profil actif, demandes d'amis, recherche ;
//   · filtres « Tous / Non lus · n / Amis · n », comptés sur la vraie liste ;
//   · UNE seule carte d'action : suivi en cours, sinon ce qui attend la
//     personne, sinon son prochain rendez-vous ; absente s'il n'y a rien.
//
// Les gestes sont ceux de Réservations et de l'accueil : rien de nouveau.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/meet_time667.dart';
import 'package:hopetsit/utils/status_bar667.dart';
import 'package:hopetsit/utils/suivi661.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651;
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart' show hubFirstName0812, hubPetName0812;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/meet667/meet_after667.dart';
import 'package:hopetsit/views/meet667/meet_home667.dart' show meetPeerOf667, meetsForRole667;
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart' show MyApplications651Screen;
import 'package:hopetsit/views/shared/widgets/home0812_kit.dart' show showProfilesSheet0812;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/role_chip.dart' show roleLabelKey;
import 'package:hopetsit/widgets/todo_card661.dart';

// ─────────────────────────────── Filtres (purs) ───────────────────────────────

enum ChatFilter667 { all, unread, friends }

/// Accents et casse ignorés : « lea » trouve « Léa ».
String _fold667(String s) {
  const String from = 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿœæłśżźćń';
  const List<String> to = <String>[
    'a', 'a', 'a', 'a', 'a', 'a', 'c', 'e', 'e', 'e', 'e', 'i', 'i', 'i', 'i', 'n', 'o', 'o', 'o', 'o', 'o',
    'u', 'u', 'u', 'u', 'y', 'y', 'oe', 'ae', 'l', 's', 'z', 'z', 'c', 'n',
  ];
  final StringBuffer b = StringBuffer();
  for (final String c in s.toLowerCase().trim().split('')) {
    final int i = from.indexOf(c);
    b.write(i < 0 ? c : to[i]);
  }
  return b.toString();
}

List<ChatConversationBase> filterChats667(
  Iterable<ChatConversationBase> all, {
  ChatFilter667 filter = ChatFilter667.all,
  Set<String> friendIds = const <String>{},
  String query = '',
}) {
  final String q = _fold667(query);
  return <ChatConversationBase>[
    for (final ChatConversationBase c in all)
      if ((filter != ChatFilter667.unread || c.unreadCount > 0) &&
          (filter != ChatFilter667.friends || friendIds.contains(c.contactId.toLowerCase())) &&
          (q.isEmpty || _fold667(c.contactName).contains(q) || _fold667(c.lastMessage).contains(q)))
        c,
  ];
}

/// Identifiants de mes amis (relation acceptée). À lire dans un Obx.
Set<String> chatFriendIds667() {
  if (!Get.isRegistered<FriendController>()) return const <String>{};
  return <String>{
    for (final f in Get.find<FriendController>().friends)
      if (f.status == 'accepted' && (f.other?.id ?? '').isNotEmpty) f.other!.id.toLowerCase(),
  };
}

// ─────────────────────────────── En-tête ───────────────────────────────

class ChatListHeader667 extends StatelessWidget {
  const ChatListHeader667({
    super.key,
    required this.role,
    required this.name,
    required this.avatarUrl,
    required this.searching,
    this.showBack = false,
    this.onProfiles,
    this.onFriends,
  });

  final String role;
  final String name;
  final String avatarUrl;
  final bool showBack;

  /// Recherche ouverte (partagée avec la liste).
  final RxBool searching;

  /// Tests.
  final VoidCallback? onProfiles;
  final VoidCallback? onFriends;

  @override
  Widget build(BuildContext context) {
    final Role667 r = D667.role(role);
    final double safe = MediaQuery.paddingOf(context).top;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: StatusBar667.page(context),
      child: Padding(
        padding: EdgeInsets.fromLTRB(16, (safe < 20 ? 20 : safe) + 6, 8, 4),
        child: Row(
          children: <Widget>[
            if (showBack) ...<Widget>[
              RoundButton667(
                key: const ValueKey<String>('tab_header667_back'),
                icon: Icons.arrow_back_ios_new_rounded,
                accent: r.main,
                size: 42,
                label: MaterialLocalizations.of(context).backButtonTooltip,
                onTap: () => Navigator.of(context).maybePop(),
              ),
              const SizedBox(width: 8),
            ],
            Expanded(
              child: Semantics(
                button: true,
                label: '$name, ${roleLabelKey(role).tr}',
                excludeSemantics: true,
                child: InkWell(
                  key: const ValueKey<String>('list667_profile'),
                  borderRadius: BorderRadius.circular(24),
                  onTap: onProfiles ?? () => unawaited(showProfilesSheet0812(context)),
                  child: Row(
                    children: <Widget>[
                      Face667(name: name, url: avatarUrl, size: 46, accent: r.main),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: <Widget>[
                            Text(
                              name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: pop667(size: 17, color: D667.ink(context), height: 1.2),
                            ),
                            const SizedBox(height: 1),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: <Widget>[
                                Flexible(
                                  child: Text(
                                    roleLabelKey(role).tr,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: inter667(size: 13.5, weight: FontWeight.w700, color: D667.accent(context, r.main), height: 1.25),
                                  ),
                                ),
                                Icon(Icons.keyboard_arrow_down_rounded, size: 19, color: D667.accent(context, r.main)),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            Obx(() {
              final int n = Get.isRegistered<FriendController>() ? Get.find<FriendController>().incomingRequests.length : 0;
              final bool open = searching.value; // lu dans tous les cas (règle GetX)
              return Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Semantics(
                    button: true,
                    label: n > 0 ? '${'friends_tab_requests'.tr} ($n)' : 'friends_tab_requests'.tr,
                    excludeSemantics: true,
                    child: IconButton(
                      key: const ValueKey<String>('list667_friends_btn'),
                      constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                      onPressed: onFriends ??
                          () => Get.to(() => FriendsScreen(initialIndex: n > 0 ? FriendsScreen.tabRequests : FriendsScreen.tabFriends)),
                      icon: Badge(
                        isLabelVisible: n > 0,
                        backgroundColor: kUnreadRose667,
                        textColor: Colors.white,
                        label: Text('$n'),
                        child: Icon(Icons.person_add_alt_1_rounded, size: 25, color: D667.accent(context, AppColors.raspberry)),
                      ),
                    ),
                  ),
                  IconButton(
                    key: const ValueKey<String>('list667_search_btn'),
                    tooltip: 'list667_search'.tr,
                    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                    onPressed: () => searching.value = !open,
                    icon: Icon(open ? Icons.close_rounded : Icons.search_rounded, size: 26, color: D667.ink(context)),
                  ),
                ],
              );
            }),
          ],
        ),
      ),
    );
  }
}

/// Rose des non-lus (maquettes) : blanc lisible dessus.
const Color kUnreadRose667 = Color(0xFFD81B60);

/// Pastille rose « 3 ».
class RoseBadge667 extends StatelessWidget {
  const RoseBadge667(this.count, {super.key, this.size = 24});
  final int count;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        constraints: BoxConstraints(minWidth: size, minHeight: size),
        padding: EdgeInsets.symmetric(horizontal: size * 0.28),
        alignment: Alignment.center,
        decoration: BoxDecoration(color: kUnreadRose667, borderRadius: BorderRadius.circular(size)),
        child: Text(
          count > 99 ? '99+' : '$count',
          textAlign: TextAlign.center,
          style: inter667(size: size * 0.5, weight: FontWeight.w800, color: Colors.white, height: 1.1),
        ),
      );
}

/// Titre « Messages » et les trois filtres (ils passent à la ligne à 320 px ou
/// en texte agrandi : jamais de défilement horizontal).
class ChatFilters667 extends StatelessWidget {
  const ChatFilters667({
    super.key,
    required this.accent,
    required this.selected,
    required this.unread,
    required this.friends,
    required this.onSelected,
  });
  final Color accent;
  final ChatFilter667 selected;
  final int unread;
  final int friends;
  final ValueChanged<ChatFilter667> onSelected;

  @override
  Widget build(BuildContext context) {
    Widget chip(ChatFilter667 f, String label, int n) {
      final bool on = selected == f;
      final String text = n > 0 ? '$label · $n' : label;
      return Semantics(
        button: true,
        selected: on,
        label: text,
        excludeSemantics: true,
        child: Material(
          color: on ? D667.of(accent).onTint : D667.card(context),
          borderRadius: BorderRadius.circular(22),
          child: InkWell(
            key: ValueKey<String>('list667_f_${f.name}'),
            borderRadius: BorderRadius.circular(22),
            onTap: () => onSelected(f),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 44, minWidth: 64),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 10),
                child: Center(
                  widthFactor: 1,
                  heightFactor: 1,
                  child: Text(
                    text,
                    style: inter667(size: 14.5, weight: FontWeight.w700, color: on ? Colors.white : D667.ink(context), height: 1.25),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Row(
          children: <Widget>[
            Flexible(
              child: Semantics(
                header: true,
                child: Text('list667_title'.tr, style: pop667(size: 25, color: D667.ink(context), letterSpacing: -0.4)),
              ),
            ),
            if (unread > 0) ...<Widget>[
              const SizedBox(width: 12),
              RoseBadge667(unread, key: const ValueKey<String>('list667_total'), size: 27),
            ],
          ],
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: <Widget>[
            chip(ChatFilter667.all, 'list667_all'.tr, 0),
            chip(ChatFilter667.unread, 'list667_unread'.tr, unread),
            chip(ChatFilter667.friends, 'list667_friends'.tr, friends),
          ],
        ),
      ],
    );
  }
}

/// Champ de recherche (nom ou dernier message).
class ChatSearch667 extends StatelessWidget {
  const ChatSearch667({super.key, required this.controller, required this.accent, required this.onChanged});
  final TextEditingController controller;
  final Color accent;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    OutlineInputBorder b(Color c, double w) =>
        OutlineInputBorder(borderRadius: BorderRadius.circular(24), borderSide: BorderSide(color: c, width: w));
    return TextField(
      key: const ValueKey<String>('list667_search'),
      controller: controller,
      autofocus: true,
      textInputAction: TextInputAction.search,
      onChanged: onChanged,
      cursorColor: accent,
      style: inter667(size: 15.5, color: D667.ink(context)),
      decoration: InputDecoration(
        hintText: 'list667_search'.tr,
        hintStyle: inter667(size: 15.5, color: D667.soft(context)),
        prefixIcon: Icon(Icons.search_rounded, color: D667.accent(context, accent)),
        filled: true,
        fillColor: D667.card(context),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        enabledBorder: b(D667.line(context, accent), 1.4),
        focusedBorder: b(accent, 1.8),
      ),
    );
  }
}

// ─────────────────────────────── LA carte d'action ───────────────────────────────

enum ChatFocusKind667 { live, meet, todo, next }

@immutable
class ChatFocus667 {
  const ChatFocus667.booking(this.kind, BookingModel this.booking)
      : meet = null,
        todo = null;
  const ChatFocus667.meeting(this.kind, PreMeet667 this.meet)
      : booking = null,
        todo = null;
  const ChatFocus667.todo(Todo661 this.todo)
      : kind = ChatFocusKind667.todo,
        booking = null,
        meet = null;
  final ChatFocusKind667 kind;
  final BookingModel? booking;
  final PreMeet667? meet;
  final Todo661? todo;
}

/// Suivi en cours, puis une action à faire, puis le prochain rendez-vous ;
/// null = rien à dire. Pure.
ChatFocus667? pickChatFocus667({
  required String role,
  Iterable<BookingModel> bookings = const <BookingModel>[],
  Iterable<ApplicationModel> applications = const <ApplicationModel>[],
  Iterable<MyApplication651> providerApps = const <MyApplication651>[],
  Iterable<PreMeet667> meets = const <PreMeet667>[],
  DateTime? now,
}) {
  final bool isOwner = hubIsOwner0812(role);
  for (final BookingModel b in bookings) {
    if (classifyHub0812(b, isOwner: isOwner, now: now).situation == Hub0812Situation.inProgress) {
      return ChatFocus667.booking(ChatFocusKind667.live, b);
    }
  }
  final List<PreMeet667> mine = meetsForRole667(meets, role);
  for (final PreMeet667 m in mine) {
    if (m.myTurn) return ChatFocus667.meeting(ChatFocusKind667.meet, m);
  }
  final Todo661? todo = pickTodo661(
    isOwner: isOwner,
    bookings: bookings,
    applications: applications,
    providerApps: providerApps,
    now: now,
  );
  if (todo != null && !(todo.kind == TodoKind661.candidates && ownerWaitsOfferAnswer661(todo.candidates))) {
    return ChatFocus667.todo(todo);
  }
  for (final PreMeet667 m in mine) {
    if (m.after && m.isOwner && m.canOutcome) return ChatFocus667.meeting(ChatFocusKind667.meet, m);
  }
  // Le plus proche : une rencontre acceptée ou une prestation payée.
  final PreMeet667? meet = mine.firstWhereOrNull((PreMeet667 m) => m.accepted && !m.after);
  BookingModel? next;
  DateTime? day;
  for (final BookingModel b in bookings) {
    if (classifyHub0812(b, isOwner: isOwner, now: now).situation != Hub0812Situation.confirmed) continue;
    final DateTime? d = hubServiceDay664(b);
    if (d == null) continue;
    final DateTime n = now ?? DateTime.now();
    if (d.isBefore(DateTime(n.year, n.month, n.day))) continue;
    if (day == null || d.isBefore(day)) {
      day = d;
      next = b;
    }
  }
  if (meet != null && (day == null || !meet.startAt.toLocal().isAfter(day.add(const Duration(days: 1))))) {
    return ChatFocus667.meeting(ChatFocusKind667.next, meet);
  }
  return next == null ? null : ChatFocus667.booking(ChatFocusKind667.next, next);
}

/// Carte compacte : Rex 80, titre, geste en couleur, chevron.
class ChatFocusCard667 extends StatelessWidget {
  const ChatFocusCard667({super.key, required this.focus, required this.role, required this.accent, this.now});
  final ChatFocus667 focus;
  final String role;
  final Color accent;
  final DateTime? now;

  ({String title, String sub, RexPose667 pose, Future<void> Function() run}) _content(BuildContext context) {
    final bool isOwner = hubIsOwner0812(role);
    final PreMeet667? m = focus.meet;
    if (m != null) {
      final String when = meetWhenFull667(m.startAt, m.tz, now: now);
      final bool after = m.after && m.isOwner;
      return (
        title: after
            ? 'meet667_after_title'.tr
            : (m.myTurn
                ? 'list667_meet_turn'.tr.replaceAll('{name}', m.otherName)
                : (m.petName.isEmpty
                    ? 'meet667_with'.tr.replaceAll('{name}', m.otherName)
                    : 'meet667_pair'.tr.replaceAll('{pet}', m.petName).replaceAll('{name}', m.otherName))),
        sub: after ? 'meet667_continue'.tr : 'meet667_line'.tr.replaceAll('{when}', when),
        pose: after ? RexPose667.happy : RexPose667.heart,
        run: () async {
          if (after) {
            await openMeetAfter667(m.conversationId, peer: meetPeerOf667(m));
          } else {
            await DeepLinkService.instance.openRoute('/chat/${m.conversationId}');
          }
          await PreMeetStore667.loadMine();
        },
      );
    }
    final BookingModel? b = focus.booking ?? focus.todo?.booking;
    if (b != null) {
      final Hub0812State s = classifyHub0812(b, isOwner: isOwner, now: now);
      if (focus.kind == ChatFocusKind667.next) {
        return (
          title: 'list667_next'.tr,
          sub: <String>[hubPetName0812(b), hubWhenLabel0812(b, now: now)].where((String x) => x.isNotEmpty).join(' · '),
          pose: hubRex667(s, role),
          run: () async => openTodoDetail661(b, role: role),
        );
      }
      final Hub0812Action a = hubPrimaryAction0812(
        context,
        b,
        s,
        role: role,
        accent: accent,
        openDetail: (BookingModel x) => openTodoDetail661(x, role: role),
      );
      return (
        title: hubStatusText0812(b, s, isOwner: isOwner),
        sub: a.label,
        pose: hubRex667(s, role),
        run: () async {
          // Suivre, gérer la balade, code, confirmer : le geste existant.
          // Payer passe par la fiche, où le total se relit.
          if (s.situation == Hub0812Situation.toPay || s.situation == Hub0812Situation.paymentFailed) {
            openTodoDetail661(b, role: role);
            return;
          }
          await a.run();
          await refreshTodo661(role);
        },
      );
    }
    final Todo661 t = focus.todo!;
    if (t.kind == TodoKind661.offer) {
      final MyApplication651 a = t.offerApp!;
      return (
        title: offerTodoTitle661(a),
        sub: 'suivi661_answer_cta'.tr,
        pose: rexOf667(role),
        run: () async {
          await Get.to(() => MyApplications651Screen(role: role, highlightId: a.id));
          await refreshTodo661(role);
        },
      );
    }
    final int n = t.candidates.isNotEmpty ? t.candidates.length : t.target!.count;
    final String first = t.candidates.isEmpty ? '' : hubFirstName0812(t.candidates.first.sitter.name);
    return (
      title: n <= 1 && first.isNotEmpty
          ? 'home661_cand_one'.tr.replaceAll('{name}', first)
          : 'home661_cand_many'.tr.replaceAll('{n}', '${n < 1 ? 1 : n}'),
      sub: (n <= 1 ? 'home661_cand_cta_one' : 'home661_cand_cta').tr,
      pose: RexPose667.heart,
      run: () async {
        await PostCandidatesSheet.show(
          context: context,
          postId: t.target!.postId,
          highlightApplicationId: t.target!.highlightId,
        );
        await refreshTodo661(role);
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = _content(context);
    final Color fg = D667.onTint(context, accent);
    return Semantics(
      button: true,
      label: '${c.title}. ${c.sub}',
      excludeSemantics: true,
      child: Material(
        key: const ValueKey<String>('list667_focus'),
        color: D667.tint(context, accent),
        borderRadius: BorderRadius.circular(D667.rCard),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => unawaited(c.run()),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 10, 12),
            child: Row(
              children: <Widget>[
                Rex667(c.pose, size: 80),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(
                        c.title,
                        key: const ValueKey<String>('list667_focus_title'),
                        style: pop667(size: 16.5, color: D667.ink(context), height: 1.25),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        c.sub,
                        key: const ValueKey<String>('list667_focus_sub'),
                        style: inter667(size: 14.5, weight: FontWeight.w700, color: fg, height: 1.3),
                      ),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right_rounded, size: 26, color: fg),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Lit les contrôleurs DÉJÀ ouverts (aucun chargement de plus) et montre la
/// carte, ou rien.
class ChatFocusAuto667 extends StatelessWidget {
  const ChatFocusAuto667({super.key, required this.role, required this.accent});
  final String role;
  final Color accent;

  List<BookingModel> _bookings() => switch (role) {
        'sitter' => Get.isRegistered<SitterBookingsController>()
            ? Get.find<SitterBookingsController>().bookings.toList()
            : const <BookingModel>[],
        'walker' => Get.isRegistered<WalkerBookingsController>()
            ? Get.find<WalkerBookingsController>().bookings.toList()
            : const <BookingModel>[],
        _ => Get.isRegistered<BookingsController>()
            ? Get.find<BookingsController>().bookings.toList()
            : const <BookingModel>[],
      };

  @override
  Widget build(BuildContext context) => Obx(() {
        final bool meetOn = PreMeetStore667.enabled.value; // toujours lu
        final List<PreMeet667> meets = PreMeetStore667.mine.toList();
        final bool owner = hubIsOwner0812(role);
        final ChatFocus667? f = pickChatFocus667(
          role: role,
          bookings: _bookings(),
          applications: owner && Get.isRegistered<ApplicationsController>()
              ? Get.find<ApplicationsController>().applications.toList()
              : const <ApplicationModel>[],
          providerApps: owner ? const <MyApplication651>[] : ProviderApps661.appsFor(role),
          meets: meetOn ? meets : const <PreMeet667>[],
        );
        if (f == null) return const SizedBox.shrink();
        return Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: ChatFocusCard667(focus: f, role: role, accent: accent),
        );
      });
}
