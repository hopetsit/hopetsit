// v566 — écran « Amis » découpé par onglet (views/friends/tabs/) et modernisé
// (style Apple / Paw Buttons, couleur du rôle courant). 4 onglets :
//   1. Mes amis  → tabs/my_friends_tab.dart
//   2. Demandes  → tabs/requests_tab.dart   (compteur sur l'onglet)
//   3. Ajouter   → tabs/add_friend_tab.dart (recherche, lien, QR, partage)
//   4. Famille   → tabs/family_tab.dart     (PawFollow Famille, violet)
// Briques communes : tabs/friends_ui.dart. Onglets historiques non câblés
// (Animaux, Messages) : tabs/legacy_tabs.dart.
//
// Historique des décisions (conservé) :
//   v23.1.185  5 onglets (mockup Daniel) · v205 onglet Demandes dédié + badge
//   v210       Famille et « Personnes en live » séparés
//   v225       « Personnes en live » devient PeopleLiveScreen (carte rapide
//              PawMap) ; Animaux retiré (doublon du halo PawMap)
//   v244       Messages retiré (doublon de l'onglet Chat) → 4 onglets
//   v274       icône diagnostic retirée (controller.diagnose() reste dispo)
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/maquette676m.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/friend_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/friends/blocked_users_screen.dart';
import 'package:hopetsit/views/friends/tabs/add_friend_tab.dart';
import 'package:hopetsit/views/friends/tabs/family_tab.dart';
import 'package:hopetsit/views/friends/tabs/friends_ui.dart';
import 'package:hopetsit/views/friends/tabs/my_friends_tab.dart';
import 'package:hopetsit/views/friends/tabs/pending_banner.dart';
import 'package:hopetsit/views/friends/tabs/requests_tab.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/views/shared/widgets/bar667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';

class FriendsScreen extends StatefulWidget {
  // v23.1 part 223 — `initialIndex` ouvre directement un onglet (liens
  // profonds : 1 = Demandes, 3 = Famille).
  const FriendsScreen({super.key, this.initialIndex = 0});
  final int initialIndex;

  static const int tabFriends = 0;
  static const int tabRequests = 1;
  static const int tabAdd = 2;
  static const int tabFamily = 3;

  @override
  State<FriendsScreen> createState() => _FriendsScreenState();
}

class _FriendsScreenState extends State<FriendsScreen>
    with SingleTickerProviderStateMixin {
  late final FriendController controller;
  late final TabController _tabs;

  @override
  void initState() {
    super.initState();
    controller = Get.isRegistered<FriendController>()
        ? Get.find<FriendController>()
        : Get.put(FriendController());
    _tabs = TabController(
      length: 4,
      vsync: this,
      initialIndex: widget.initialIndex.clamp(0, 3),
    );
    // v23.1.172 — la famille est préchargée à l'ouverture. v566 — et la liste
    // est rafraîchie (présence, demandes) quand le contrôleur existait déjà.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      controller.loadFamily();
      if (!controller.isLoading.value) controller.refresh();
    });
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  void _goTo(int index) => _tabs.animateTo(index);

  /// Hauteur des pastilles : grandit avec le texte agrandi, jamais coupée.
  double _tabsHeight(BuildContext context) =>
      12 + 8 + MediaQuery.textScalerOf(context).scale(44).clamp(44, 60).toDouble();

  /// Un onglet : le libellé réduit (jamais coupé) sur les petits écrans.
  /// 676 — [badge] au coin de l'onglet : à côté du mot, il réduisait « Demandes » à la moitié des autres.
  Widget _tab(BuildContext context, int index, Color accent, Widget child, {Widget? badge}) {
    final bool on = (_tabs.animation!.value - index).abs() < 0.5;
    return Tab(
      height: MediaQuery.textScalerOf(context).scale(44).clamp(44, 60).toDouble(),
      child: Stack(
        clipBehavior: Clip.none,
        fit: StackFit.expand,
        children: <Widget>[
      AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        alignment: Alignment.center,
        margin: const EdgeInsets.symmetric(horizontal: 2),
        padding: const EdgeInsets.symmetric(horizontal: 4),
        decoration: BoxDecoration(
          color: on ? AppColors.textFor(accent) : D667.card(context),
          borderRadius: BorderRadius.circular(16),
        ),
        child: DefaultTextStyle.merge(
          style: TextStyle(color: on ? Colors.white : D667.soft(context)),
          child: OneLine657(alignment: Alignment.center, child: child),
        ),
      ),
          if (badge != null) PositionedDirectional(top: -5, end: 0, child: badge),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final accent = currentRoleAccent();
    // 667 (lot A) — barre du nouveau design (titre Poppins centré, icônes à
    // l'encre), onglets en pastilles à parts égales au lieu du soulignement,
    // fond crème à pattes. Mêmes onglets, mêmes actions, même ordre.
    final Color ink = D667.ink(context);
    return Scaffold(
      backgroundColor: D667.page(context),
      appBar: bar667(
        context,
        m676('m676_friends_title'), // 676 (maquette) — avant « Mes amis »
        leading: back676(context, accent),
        actions: [
          // v23.1.174 — accès à la liste des bloqués.
          Circle676(
            accent: accent,
            child: IconButton(
              icon: Icon(Icons.block_rounded, color: ink, size: 20),
              tooltip: 'friend_blocked_list'.tr,
              onPressed: () => Get.to(() => const BlockedUsersScreen()),
            ),
          ),
          // v23.1.170 — partage natif du lien d'invitation (id + rôle, v546).
          Circle676(
            accent: accent,
            child: IconButton(
              icon: Icon(Icons.ios_share_rounded, color: D667.accent(context, accent), size: 20),
              tooltip: 'friends_invite_link_tooltip'.tr,
              onPressed: shareFriendsInvite,
            ),
          ),
          const SizedBox(width: 10),
        ],
        bottom: PreferredSize(
          preferredSize: Size.fromHeight(_tabsHeight(context)),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: D667.card(context),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: D667.line(context, accent)),
                boxShadow: D667.cardShadow(context, accent),
              ),
              child: AnimatedBuilder(
                animation: _tabs.animation!,
                builder: (context, _) => TabBar(
                controller: _tabs,
                isScrollable: false,
                labelColor: Colors.white,
                unselectedLabelColor: D667.soft(context),
                // La pastille pleine est peinte par chaque onglet (lisible par
                // les contrôles de contraste) ; l'indicateur reste invisible.
                indicator: const BoxDecoration(),
                indicatorSize: TabBarIndicatorSize.tab,
                dividerColor: Colors.transparent,
                overlayColor: WidgetStatePropertyAll<Color>(D667.tint(context, accent)),
                splashBorderRadius: BorderRadius.circular(16),
                labelPadding: EdgeInsets.zero,
                labelStyle: inter667(size: 13.5, weight: FontWeight.w700),
                unselectedLabelStyle: inter667(size: 13.5, weight: FontWeight.w600),
                tabs: [
                  _tab(context, 0, accent, Text('friends_tab_friends'.tr, maxLines: 1)),
                  // v23.1 part 205 — compteur des demandes REÇUES sur l'onglet
                  // (amis + invitations Famille).
                  _tab(
                    context,
                    1,
                    accent,
                    Text('friends_tab_requests'.tr, maxLines: 1),
                    badge: Obx(() {
                          final n = controller.incomingRequests.length +
                              controller.incomingFamilyInvitations.length;
                          if (n == 0) return const SizedBox.shrink();
                          return FriendsCountDot(count: n, color: const Color(0xFFEB4217));
                        }),
                  ),
                  _tab(context, 2, accent, Text('friends_tab_add'.tr, maxLines: 1)),
                  _tab(context, 3, accent, Text('friends_tab_family'.tr, maxLines: 1)),
                ],
              ),
              ),
            ),
          ),
        ),
      ),
      body: HomeBackdrop667(
          accent: accent,
          child: Column(
        children: [
          PendingRequestsBanner(
            controller: controller,
            accent: accent,
            tabController: _tabs,
            requestsTabIndex: FriendsScreen.tabRequests,
          ),
          Expanded(
            child: TabBarView(
              controller: _tabs,
              children: [
                MyFriendsTab(
                  controller: controller,
                  accent: accent,
                  onInvite: () => _goTo(FriendsScreen.tabAdd),
                  keyboard: MediaQuery.viewInsetsOf(context).bottom > 0,
                ),
                RequestsTab(
                  controller: controller,
                  accent: accent,
                  onAdd: () => _goTo(FriendsScreen.tabAdd),
                ),
                AddFriendTab(
                  controller: controller,
                  accent: accent,
                  onOpenRequests: () => _goTo(FriendsScreen.tabRequests),
                ),
                FamilyTab(controller: controller),
              ],
            ),
          ),
        ],
      ),
        ),
    );
  }
}
