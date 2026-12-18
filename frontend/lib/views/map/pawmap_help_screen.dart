// « Comprendre la PawMap » : ouverte par le bouton « ? » de la carte et par
// Profil › Aide (3 profils).
//
//   Ouvrir :  Get.to(() => const PawMapHelpScreen());
//
// 667 (PAM, 14/12/2026) — refaite à la demande de Daniel : « nouvelles icônes,
// couleurs, et mieux faite ».
//   · l'essentiel d'abord : les gens, le direct, les boutons, les signalements ;
//   · une idée par ligne, textes courts (pack `help667_i18n.dart`, 9 langues) ;
//   · RIEN n'est redessiné : chaque image vient du vrai composant de la carte
//     ou du menu (voir pawmap_help619_sections.dart), et l'explication d'un
//     bouton est la phrase de son appui long (`PawRailSpec.help`,
//     `PawDockSpec.help`, `PawCapsuleSpec.help`) : une seule source, l'aide ne
//     peut plus se périmer ;
//   · couleurs du profil ouvert (orange, bleu, vert), fonds opaques, aucun gris.
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';

import '../../controllers/auth_controller.dart';
import '../../data/network/secure_token_store.dart';
import '../../utils/app_colors.dart';
import '../../utils/map_ui_state.dart';
import '../../utils/pawmap_theme.dart';
import '../../utils/units657.dart';
import '../../widgets/paw_pins618.dart';
import '../../widgets/paw_rank611.dart';
import '../boost/coin_shop_screen.dart';
import '../boost/pawspot_leaderboard_screen.dart' show PawspotLeaderboardScreen;
import '../guest/signup_wall_sheet.dart';
import '../profile/widgets/profile_ui_kit.dart';
import 'widgets/pawmap_alerts613.dart';
import 'pawmap_bars667.dart';
import 'widgets/pawmap_buttons.dart';
import 'widgets/pawmap_chrome667.dart';
import 'widgets/pawmap_direct667.dart';
import 'widgets/pawmap_line667.dart';
import 'widgets/pawmap_live_sheet.dart' show pawLiveDurationLabel;
import 'widgets/pawmap_discreet.dart';
import 'widgets/pawmap_friends610.dart';
import 'widgets/pawmap_help619_sections.dart';
import 'widgets/pawmap_jewel.dart';
import 'widgets/pawmap_pins.dart';
import 'widgets/pawmap_rail.dart';
import 'widgets/pawmap_ring2610.dart';

/// Les sections, dans l'ordre de l'écran : (id, numéro, clé du titre, icône).
/// Le sommaire et les ancres en découlent.
const List<(String, int?, String, IconData)> kPawHelpSections = <(String, int?, String, IconData)>[
  ('see', 1, 'h667_s_see', PawSymbols.friends),
  ('live', 2, 'h667_s_live', PawSymbols.walk),
  ('act', 3, 'h667_s_act', Icons.touch_app_rounded),
  ('reports', 4, 'h667_s_reports', PawSymbols.report),
  ('places', 5, 'h667_s_places', Icons.place_rounded),
  ('plush', 6, 'h667_s_plush', Icons.cruelty_free_rounded),
  ('ranks', 7, 'h667_s_ranks', Icons.military_tech_rounded),
  ('pioneer', 8, 'h667_s_pro', Icons.flag_rounded),
  ('subs', 9, 'h667_s_subs', Icons.workspace_premium_rounded),
  ('faq', null, 'help587_faq_title', PawSymbols.help),
];

class PawMapHelpScreen extends StatefulWidget {
  const PawMapHelpScreen({super.key, this.fromMap = false, this.role});

  /// Route nommée (facultative) : `Get.toNamed(PawMapHelpScreen.routeName)`.
  static const String routeName = '/pawmap/help';

  static GetPage<dynamic> get page =>
      GetPage<dynamic>(name: routeName, page: () => const PawMapHelpScreen());

  /// `true` quand l'écran est ouvert DEPUIS la carte : « Voir sur la carte »
  /// revient simplement en arrière (la carte est juste derrière).
  final bool fromMap;

  /// Rôle à expliquer ; `null` = celui du compte.
  final String? role;

  @override
  State<PawMapHelpScreen> createState() => _PawMapHelpScreenState();
}

class _PawMapHelpScreenState extends State<PawMapHelpScreen> {
  final Map<String, GlobalKey> _anchors = <String, GlobalKey>{
    for (final s in kPawHelpSections) s.$1: GlobalKey(debugLabel: 'help_anchor_${s.$1}'),
  };

  // L'état montré par le bouton « Balade rapide » : en direct depuis 12 min.
  final DateTime _start = DateTime.now().subtract(const Duration(minutes: 12, seconds: 24));

  bool get _provider => _role == 'sitter' || _role == 'walker';
  Color get _accent => AppColors.roleAccent(_role);

  /// Rôle affiché : celui passé, sinon celui du compte (même source que la
  /// carte). Sans compte = propriétaire, comme la carte.
  String get _role {
    final String r =
        widget.role ??
        (Get.isRegistered<AuthController>() ? Get.find<AuthController>().userRole.value ?? '' : '');
    return r.isEmpty ? 'owner' : r.toLowerCase();
  }

  Future<void> _goTo(String id) async {
    final ctx = _anchors[id]?.currentContext;
    if (ctx == null) return;
    await Scrollable.ensureVisible(
      ctx,
      duration: (MediaQuery.maybeDisableAnimationsOf(context) ?? false)
          ? Duration.zero
          : const Duration(milliseconds: 420),
      curve: Curves.easeOutCubic,
      alignment: 0, // section plus haute que l'écran : son HAUT en haut
    );
  }

  void _seeMap() {
    if (widget.fromMap && Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
      return;
    }
    openPawMap();
  }

  /// La page PawPoints, comme le bouton de la carte ; sans compte, la même
  /// porte « Crée ton compte ».
  void _openPawPoints() {
    if ((SecureTokenStore.currentToken() ?? '').isEmpty) {
      unawaited(SignupWallSheet.show(trigger: 'pawmap'));
      return;
    }
    unawaited(Get.to(() => const PawspotLeaderboardScreen(initialTab: 3)));
  }

  void _openShop(int tab) => unawaited(Get.to(() => CoinShopScreen(initialTab: tab)));

  // ── Rangées ──────────────────────────────────────────────────────────────

  Widget _pinRow(String id, Widget pin, String title, String body) =>
      _HelpRow(key: ValueKey<String>('legend_$id'), visual: pin, title: title, body: body);

  /// 667 (pack « trois rôles ») — chaque outil par son dessin de la carte.
  Widget _tool(String id, {double size = 46}) {
    final look = kPawToolLooks667[id]!;
    return PawIconTile667(look.icon, look.tone, size: size);
  }

  Widget _railRow(String id) {
    final PawRailSpec s = pawRailSpecOf(id)!;
    return _HelpRow(
      key: ValueKey<String>('help_rail_$id'),
      visual: _tool(id),
      title: s.label,
      body: s.help,
    );
  }

  /// Un bouton de la barre de droite, par son vrai composant, sur le verre de
  /// la barre.
  Widget _capsuleRow(String id, Widget button, String title, String body) => _HelpRow(
    key: ValueKey<String>('help_capsule_$id'),
    visual: button,
    title: title,
    body: body,
  );

  Widget _topRow(String id, String icon, String title, String body) {
    final bool dark = PawMapTheme.isDark(context);
    final PawRole667 r = PawRole667.of(_role);
    final bool main = id == 'search';
    return _HelpRow(
      key: ValueKey<String>('help_top_$id'),
      visual: Container(
        width: 46,
        height: 46,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: main ? r.wash(dark) : PawChrome667.paper(dark),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: main ? r.wash(dark) : PawChrome667.line(dark)),
        ),
        child: PawLineIcon667(icon, color: main ? r.accent(dark) : PawChrome667.ink(dark), size: 24),
      ),
      title: title,
      body: body,
    );
  }

  /// La VRAIE barre Direct de la carte : à l'arrêt, ou en balade depuis 12 min.
  Widget _bar(bool live) => SizedBox(
    width: 330,
    child: PawMapDirectBar667(
      dark: PawMapTheme.isDark(context),
      height: 64,
      onBody: () {},
      onAction: () {},
      view: pawDirectState667(
        role: _role,
        now: _start.add(const Duration(minutes: 12)),
        mine: live,
        duration: pawLiveDurationLabel(_start, _start.add(const Duration(minutes: 12))),
      ).view,
    ),
  );

  // ── 1. Les gens ──────────────────────────────────────────────────────────

  List<Widget> _people() {
    return [
      PawHelpTrio667(
        items: [
          for (final r in PawPin639.order)
            (
              id: 'legend_member_$r',
              tone: AppColors.roleAccent(r),
              ink: PawMapTheme.isDark(context)
                  ? AppColors.accentOn(context, AppColors.roleAccent(r))
                  : AppColors.textFor(AppColors.roleAccent(r)),
              visual: HelpPin.member(PawPinSpec639(roles: [r]), scale: 1.35),
              label: 'pawmap_legend_$r'.tr,
            ),
        ],
      ),
      SizedBox(height: 8.h),
      _pinRow(
        'me',
        helpMePin(_role),
        'h667_me_t'.tr,
        'h667_me_b'.tr.replaceAll('{me}', 'pawmap_me_label'.tr),
      ),
      _pinRow('friend', helpFriendPin(), 'h667_friend_t'.tr, 'h667_friend_b'.tr),
      _HelpRow(
        key: const ValueKey<String>('legend_freq'),
        visual: HelpPin(
          width: kPm610BadgeSize,
          height: kPm610BadgeSize,
          scale: 1.4,
          paint: (c) => paintFriendRequestBadge610(c),
        ),
        title: 'pm610_req_section'.tr,
        body: 'h667_freq_b'.tr,
      ),
      _pinRow(
        'member_group',
        HelpPin(
          width: pawClusterBitmap639().width,
          height: pawClusterBitmap639().height,
          paint: (c) => paintCluster639(
            c,
            count: 12,
            dark: false,
            counts: const {'owner': 5, 'sitter': 4, 'walker': 3},
          ),
        ),
        'h667_group_t'.tr,
        'h667_group_b'.tr,
      ),
      _pinRow('request', const _RequestPin(), 'h667_req_t'.tr, 'h667_req_b'.tr),
      _pinRow(
        'available',
        HelpPin.member(PawPinSpec639(roles: const ['sitter'], available: true)),
        'pawmap639_legend_available'.tr,
        'h667_avail_b'.tr,
      ),
      _pinRow(
        'premium',
        HelpPin.member(PawPinSpec639(roles: const ['sitter'], premium: true)),
        'h667_crown_t'.tr,
        'h667_crown_b'.tr,
      ),
      _pinRow(
        'boost',
        HelpPin.member(PawPinSpec639(roles: const ['walker'], halo: PawHalo639.boost)),
        'h667_boost_t'.tr,
        'h667_boost_b'.tr,
      ),
      _pinRow(
        'follow',
        HelpPin.member(PawPinSpec639(roles: const ['walker'], halo: PawHalo639.follow)),
        'h667_follow_t'.tr,
        'h667_follow_b'.tr,
      ),
      _pinRow(
        'pawspot_active',
        HelpPin.member(PawPinSpec639(roles: const ['sitter'], halo: PawHalo639.pawSpot)),
        'PawSpot',
        'pm667_help_ring_b'.tr,
      ),
      // 667 — la coche bleue est de retour SUR le rond (pack « trois rôles »).
      _pinRow(
        'verified',
        HelpPin.member(PawPinSpec639(roles: const ['sitter'], verified: true)),
        'help609_verified_title'.tr,
        'h667_verif_b'.tr,
      ),
      SizedBox(height: 6.h),
      _Scene(
        key: const ValueKey<String>('legend_duo'),
        accent: _accent,
        visual: PawHelpMapStrip667(
          children: [
            HelpPin.member(PawPinSpec639(roles: const ['sitter', 'walker']), scale: 1.2),
            const _DuoPin(),
          ],
        ),
        title: 'h667_duo_t'.tr,
        body: 'h667_duo_b'.tr,
      ),
      SizedBox(height: 10.h),
      _VisibilityCard(key: const ValueKey<String>('help_visibility'), accent: _accent),
    ];
  }

  // ── 2. Le direct ─────────────────────────────────────────────────────────

  List<Widget> _live() {
    final String path = [
      'nav_profile'.tr,
      'profile_cat_prefs'.tr,
      'pamc3110_tab'.tr,
      'live667_title'.tr,
    ].join(' › ');
    return [
      _Scene(
        key: const ValueKey<String>('help667_waves'),
        accent: _accent,
        visual: PawHelpMenuWaves667(role: _role),
        title: 'h667_wave_t'.tr,
        body: '${'h667_wave_b'.tr}\n${'h667_wave_tap'.tr}',
        note: 'h667_wave_set'.tr.replaceAll('{path}', path),
      ),
      SizedBox(height: 10.h),
      _Scene(
        key: const ValueKey<String>('help667_walk'),
        accent: _accent,
        visual: PawHelpMapStrip667(children: [_bar(false), _bar(true)]),
        title: 'pawmap590_walk'.tr,
        body: 'h667_walk_b'.tr,
      ),
      SizedBox(height: 10.h),
      _Scene(
        key: const ValueKey<String>('help667_pill'),
        accent: _accent,
        visual: PawHelpMapStrip667(
          minHeight: 76,
          children: [
            PawMapDirectPill(live: false, startedAt: null, onTap: () {}),
            PawMapDirectPill(
              live: true,
              startedAt: _start,
              now: () => _start.add(const Duration(minutes: 12)),
              followers: 3,
              onTap: () {},
            ),
          ],
        ),
        title: 'h667_pill_t'.tr,
        body: 'h667_pill_b'.tr,
      ),
      SizedBox(height: 4.h),
      _HelpRow(
        key: const ValueKey<String>('help667_quick'),
        visual: Container(
          height: 46,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          alignment: Alignment.center,
          decoration: BoxDecoration(
              color: PawChrome667.start, borderRadius: BorderRadius.circular(16)),
          child: Text('pm667_bar_walk'.tr,
              style: PawChrome667.title(false, 14, color: Colors.white)),
        ),
        title: 'pamc3110_qw_title'.tr,
        body: 'h667_quick_b'.tr,
      ),
      _pinRow('friend_live', helpFriendPin(followed: true), 'h667_flive_t'.tr, 'h667_flive_b'.tr),
      _pinRow('friend_lost', helpFriendPin(lost: true), 'h667_lost_t'.tr, 'h667_lost_b'.tr),
    ];
  }

  // ── 3. Les boutons ───────────────────────────────────────────────────────

  List<Widget> _buttons() {
    Widget zone(HelpWhere w, String title) => Padding(
      padding: EdgeInsets.only(top: 14.h, bottom: 4.h),
      child: Row(
        children: [
          PawHelpWhere667(w, accent: _accent),
          SizedBox(width: helpW(10)),
          Expanded(child: Text(title, style: helpTitleStyle(context, size: 15.5))),
        ],
      ),
    );
    final PawRailSpec eye = pawCapsuleSlotOf('eye')!;
    return [
      zone(HelpWhere.left, 'h667_act_left'.tr),
      for (final s in kPawRailSpecs) _railRow(s.id),
      zone(HelpWhere.right, 'h667_act_right'.tr),
      _capsuleRow(
        'layers',
        _tool('layers'),
        pawRightSpecOf667('layers')!.label,
        pawRightSpecOf667('layers')!.help,
      ),
      _capsuleRow(
        'satellite',
        _tool('satellite'),
        pawCapsuleSlotOf('satellite')!.label,
        pawCapsuleSlotOf('satellite')!.help,
      ),
      _capsuleRow(
        'zoom',
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [_tool('zoom_in', size: 40), const SizedBox(width: 6), _tool('zoom_out', size: 40)],
        ),
        'help587_t_zoom'.tr,
        'h667_zoom_b'.tr,
      ),
      _capsuleRow('feed', _tool('feed'), kPawFeedSpec.label, kPawFeedSpec.help),
      _capsuleRow('balade', _tool('balade'), 'pawmap590_walk'.tr, 'h667_walk_short'.tr),
      _capsuleRow('eye', _tool('eye'), eye.label, eye.help),
      _capsuleRow(
        'everyone',
        _tool('everyone'),
        pawCapsuleSlotOf('everyone')!.label,
        'h667_everyone_b'.tr,
      ),
      zone(HelpWhere.options, 'h667_act_low'.tr),
      _capsuleRow(
        'locate',
        PawMapLocate667(dark: PawMapTheme.isDark(context), role: _role, onTap: () {}),
        'help587_t_locate'.tr,
        'h667_locate_b'.tr,
      ),
      _capsuleRow(
        'spots_pill',
        PawMapSpotsPill667(dark: PawMapTheme.isDark(context), onTap: () {}),
        'PawSpots',
        'pm667_help_spots_b'.tr,
      ),
      if (_provider)
        _capsuleRow(
          'requests',
          PawMapRolePill667(
              role: _role, dark: PawMapTheme.isDark(context), count: 3, onTap: () {}),
          PawMapRolePill667.labelOf(_role),
          'h667_requests_b'.tr,
        )
      else
        _capsuleRow(
          'publish',
          PawMapRolePill667(role: _role, dark: PawMapTheme.isDark(context), onTap: () {}),
          'pawmap586_publish_short'.tr,
          'pawmap586_publish_help'.tr,
        ),
      zone(HelpWhere.top, 'h667_act_top'.tr),
      _topRow('legend', PawLine667.help, 'help589_t_legendbtn'.tr, 'h667_help_b'.tr),
      _topRow('search', PawLine667.search, 'help610_search_t'.tr, 'h667_search_b'.tr),
      _topRow('refresh', PawLine667.refresh, 'help589_t_refresh'.tr, 'h667_refresh_b'.tr),
      _topRow('options', PawLine667.settings, 'pawmap589_options'.tr, 'h667_options_b'.tr),
      zone(HelpWhere.options, 'h667_act_opt'.tr),
      _HelpRow(
        key: const ValueKey<String>('help_x_friends'),
        visual: const HelpQuickDisc667(icon: Icons.favorite_rounded, color: PawMapLegend.friend),
        title: 'pawmap585_btn_friends'.tr,
        body: 'h667_friends_b'.tr,
      ),
      _HelpRow(
        key: const ValueKey<String>('help_x_subs'),
        visual: const HelpQuickDisc667(
          icon: Icons.workspace_premium_rounded,
          color: PawMapTheme.pawFollow,
        ),
        title: 'pawmap585_btn_subs'.tr,
        body: 'h667_subs_b'.tr,
      ),
      for (var i = 0; i < kPawDockSpecs.length; i++)
        _HelpRow(
          key: ValueKey<String>('help_dock_${kPawDockSpecs[i].id}'),
          visual: HelpDockIcon667(index: i),
          title: kPawDockSpecs[i].label,
          body: kPawDockSpecs[i].help,
        ),
      Padding(
        padding: EdgeInsets.only(top: 16.h, bottom: 4.h),
        child: Align(
          alignment: AlignmentDirectional.centerStart,
          child: Text('h667_act_mine'.tr, style: helpTitleStyle(context, size: 15.5)),
        ),
      ),
      _HelpRow(
        key: const ValueKey<String>('help_x_custom'),
        visual: const PawIconTile667(PawLine667.more, PawTone667.orange, size: 46),
        title: 'pawmap_rail_customize'.tr,
        body: 'h667_custom_b'.tr,
      ),
      _HelpRow(
        key: const ValueKey<String>('help_x_bars'),
        visual: Container(
          width: 46,
          height: 42,
          alignment: Alignment.center,
          decoration: BoxDecoration(
              color: PawRole667.of(_role).wash(PawMapTheme.isDark(context)),
              borderRadius: BorderRadius.circular(21)),
          child: PawLineIcon667(PawLine667.chevronRight,
              color: PawRole667.of(_role).accent(PawMapTheme.isDark(context)),
              size: 20,
              stroke: 2.6),
        ),
        title: 'h667_bars_t'.tr,
        body: 'h667_bars_b'.tr,
      ),
      _HelpRow(
        key: const ValueKey<String>('help_x_fade'),
        visual: Opacity(
          // L'opacité même de la carte pendant un geste (`_fading`).
          opacity: 0.45,
          child: _tool('chat'),
        ),
        title: 'h667_fade_t'.tr,
        body: 'pawmap586_help_fade'.tr,
      ),
    ];
  }

  // ── 4. Les signalements ──────────────────────────────────────────────────

  List<Widget> _reports() {
    Widget line(String id, Widget v, String k) => _HelpRow(
      key: ValueKey<String>('help667_rep_$id'),
      visual: v,
      title: '${k}_t'.tr,
      body: '${k}_b'.tr,
    );
    return [
      PawHelpTrio667(
        items: [
          for (final (type, key) in const [
            ('aggressive_dog', 'h667_rep_red'),
            ('construction', 'h667_rep_orange'),
            ('vet_open', 'h667_rep_blue'),
          ])
            (
              id: 'help667_level_$type',
              tone: pawAlertColor613(pawAlertLevel613(type)),
              ink: null,
              visual: PawHelpReportPin667(type: type),
              label: key.tr,
            ),
        ],
      ),
      SizedBox(height: 10.h),
      Text(
        '${'h667_rep_all'.tr}\n${'h667_rep_fresh'.tr}',
        key: const ValueKey<String>('help667_rep_note'),
        style: helpBodyStyle(context, size: 13),
      ),
      SizedBox(height: 4.h),
      line('free', const PawHelpReportPin667(type: 'poison', fresh: true), 'h667_rep_free'),
      line('lost', const PawHelpReportPin667(type: 'lost_pet'), 'h667_rep_lost'),
      line('small', const PawHelpReportPin667(type: 'poop'), 'h667_rep_small'),
      line(
        'sam',
        Image.asset('assets/images/pawpremium_logo.png', width: helpW(44), height: helpW(44)),
        'h667_rep_sam',
      ),
    ];
  }

  // ── 5. Les lieux ─────────────────────────────────────────────────────────

  List<Widget> _places() {
    Widget spot(bool golden) {
      final double s = golden ? PawMapLegend.spotGoldSize : PawMapLegend.spotSize;
      return HelpPin(
        width: PawMapPinPainter.dropBitmapWidth(s),
        height: PawMapPinPainter.dropHeight(s),
        paint: (c) => PawMapPinPainter.paintPawSpotDrop(c, type: 'path_walk', golden: golden),
      );
    }

    return [
      PawHelpCategories619(accent: _accent),
      SizedBox(height: 6.h),
      _pinRow('spot', spot(false), 'PawSpot', 'h667_spot_b'.tr),
      _pinRow('spot_gold', spot(true), 'h667_gold_t'.tr, 'h667_gold_b'.tr),
      _pinRow(
        'place_group',
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            HelpPin(
              width: pawClusterBitmap2610().width,
              height: pawClusterBitmap2610().height,
              paint: (c) =>
                  paintPlaceCluster625(c, count: 8, tone: PawMapLegend.placeColor('park')),
            ),
            HelpPin(
              width: PawMapPinPainter.squareClusterBitmapSize(),
              height: PawMapPinPainter.squareClusterBitmapSize(),
              paint: (c) =>
                  PawMapPinPainter.paintSquareCluster(c, 4, tone: PawMapLegend.gold, black: true),
            ),
          ],
        ),
        'h667_pgroup_t'.tr,
        'h667_pgroup_b'.tr,
      ),
    ];
  }

  // ── 6. Les peluches · 7. Les rangs ───────────────────────────────────────

  List<Widget> _plush() => [
    const PawHelpPlushGallery667(key: ValueKey<String>('help607_plush_gallery')),
    SizedBox(height: 10.h),
    Column(
      key: const ValueKey<String>('help607_plush_bonus'),
      children: [
        PawHelpGain667(points: '+20', text: 'h667_p20'.tr),
        PawHelpGain667(points: '+200', text: 'h667_p200'.tr),
        PawHelpGain667(points: '+500', text: 'h667_p500'.tr),
        PawHelpGain667(points: '+200', text: 'h667_p7'.tr),
      ],
    ),
    SizedBox(height: 8.h),
    _Scene(
      key: const ValueKey<String>('help619_news_month'),
      accent: _accent,
      visual: const Center(child: PawHelpMonthPlush667()),
      title: 'help619_month_t'.tr,
      body: 'h667_month_b'.tr,
    ),
  ];

  List<Widget> _ranks() => [
    for (var i = 0; i < kPawRankKeys611.length; i++)
      _RankRow612(key: ValueKey<String>('help612_rank_${kPawRankKeys611[i]}'), level: i + 1),
    SizedBox(height: 6.h),
    _HelpRow(
      key: const ValueKey<String>('help607_pawpoints'),
      visual: PawJewel(
        palette: kPawRailJewels['pawpoints']!.$1,
        icon: kPawRailJewels['pawpoints']!.$2,
        label: '',
        onTap: () {},
        child: Image.asset('assets/images/plush607_teddy.png', width: 27.w, height: 27.w),
      ),
      title: 'help612_earn_t'.tr,
      body: 'h667_earn_b'.tr,
    ),
    _HelpRow(
      key: const ValueKey<String>('help619_news_pins'),
      visual: Wrap(
        spacing: 3,
        runSpacing: 3,
        children: [
          for (final c in const [1, 2, 3, 4]) PawPinDisc618(code: c, size: helpW(23)),
        ],
      ),
      title: 'help619_pins_t'.tr,
      body: 'h667_pins_b'.tr,
    ),
    _HelpRow(
      key: const ValueKey<String>('help619_news_premium'),
      visual: Image.asset('assets/images/pawpremium_logo.png', width: helpW(46), height: helpW(46)),
      title: 'help619_premium_t'.tr,
      body: '${'h667_x2_b'.tr} ${'h667_money'.tr}',
    ),
    SizedBox(height: 8.h),
    PawSignatureButton(
      key: const ValueKey<String>('help619_see_points'),
      label: 'help619_see_all'.tr,
      icon: Icons.stars_rounded,
      kind: PawButtonKind.secondary,
      color: AppColors.accentOn(context, _accent),
      onTap: _openPawPoints,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final String report = pawRailSpecOf('report')!.label;
    final Map<String, (String?, List<Widget>)> content = <String, (String?, List<Widget>)>{
      'see': ('h667_see_lead'.tr, _people()),
      'live': (null, _live()),
      'act': ('h667_tip'.tr, _buttons()),
      'reports': ('h667_rep_lead'.tr.replaceAll('{report}', report), _reports()),
      'places': ('h667_places_lead'.tr, _places()),
      'plush': ('h667_plush_b'.tr, _plush()),
      'ranks': ('h667_ranks_b'.tr, _ranks()),
      'pioneer': (
        'h667_pro_b'.tr,
        [
          _HelpRow(
            key: const ValueKey<String>('help607_pioneer'),
            visual: const PawIconTile667(PawLine667.flag, PawTone667.gold, size: 46),
            title: 'help607_pioneer_badge'.tr,
            body: 'h667_pioneer_b'.tr,
          ),
        ],
      ),
      'subs': (null, [PawHelpSubscriptions619(onOpenShop: _openShop)]),
      'faq': (
        null,
        [
          for (final n in const <int>[1, 2, 3])
            _FaqCard(
              key: ValueKey<String>('help_faq_$n'),
              accent: _accent,
              question: 'h667_q$n'.tr,
              answer: 'h667_a$n'.tr
                  .replaceAll('{friends}', 'pawmap586_see_friends'.tr)
                  .replaceAll('{hidden}', 'vis587_hidden_t'.tr)
                  .replaceAll('{all}', 'pawmap590_show_all'.tr)
                  .replaceAll('{custom}', 'pawmap_rail_customize'.tr),
            ),
        ],
      ),
    };
    return ProfileSubPageScaffold(
      title: 'pawmap_help_title'.tr,
      accent: _accent,
      body: Center(
        child: ConstrainedBox(
          // Tablette : une colonne de lecture confortable, centrée.
          constraints: const BoxConstraints(maxWidth: 680),
          child: Column(
            key: const ValueKey<String>('pawmap_help_body'),
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              PawHero667(
                key: const ValueKey<String>('help667_hero'),
                title: pawRoleName667(_role),
                sub: 'pm667_help_hero_$_role'.tr,
                ink: Colors.white,
                color: PawRole667.of(_role).main,
              ),
              const SizedBox(height: 12),
              _HelpFold667(
                key: const ValueKey<String>('help667_marks'),
                accent: _accent,
                title: 'pm667_help_marks_t'.tr,
                body: 'pm667_help_marks_b'.tr,
                open: true,
                children: [
                  for (final (visual, text) in [
                    (
                      HelpPin.member(PawPinSpec639(roles: [_provider ? 'owner' : 'sitter'])),
                      'h667_st1'.tr,
                    ),
                    (_tool('balade', size: 42), 'h667_st2'.tr),
                    (_tool('report', size: 42), 'h667_st3'.tr),
                  ])
                    _HelpRow(visual: visual, title: '', body: text),
                ],
              ),
              _HelpFold667(
                key: const ValueKey<String>('help667_symbols'),
                accent: _accent,
                title: 'pm667_help_symbols_t'.tr,
                body: 'pm667_help_symbols_b'.tr,
              ),
              _HelpFold667(
                key: const ValueKey<String>('help667_ride'),
                accent: _accent,
                title: 'pm667_help_ride_t'.tr,
                body: 'pm667_help_ride_$_role'.tr,
              ),
              const SizedBox(height: 14),
              Text('pm667_help_all_t'.tr, style: helpTitleStyle(context, size: 17)),
              const SizedBox(height: 10),
              _HelpToc(
                key: const ValueKey<String>('help_toc'),
                accent: _accent,
                onTap: (id) => unawaited(_goTo(id)),
              ),
              for (final s in kPawHelpSections)
                _SectionCard(
                  anchorKey: _anchors[s.$1],
                  id: s.$1,
                  number: s.$2,
                  icon: s.$4,
                  title: s.$3.tr,
                  lead: content[s.$1]!.$1,
                  accent: _accent,
                  children: content[s.$1]!.$2,
                ),
              SizedBox(height: 8.h),
            ],
          ),
        ),
      ),
      bottom: PawSignatureButton(
        key: const ValueKey<String>('pawmap_help_see_map'),
        label: (widget.fromMap ? 'pm667_help_back' : 'pawmap_help_see_map').tr,
        icon: Icons.map_rounded,
        color: _accent,
        onTap: _seeMap,
      ),
    );
  }
}

// ── Briques de mise en page ────────────────────────────────────────────────

/// 667 (pack « trois rôles », vue Aide) — un volet : titre, flèche, texte.
class _HelpFold667 extends StatefulWidget {
  const _HelpFold667({
    super.key,
    required this.accent,
    required this.title,
    required this.body,
    this.children = const <Widget>[],
    this.open = false,
  });
  final Color accent;
  final String title;
  final String body;
  final List<Widget> children;
  final bool open;

  @override
  State<_HelpFold667> createState() => _HelpFold667State();
}

class _HelpFold667State extends State<_HelpFold667> {
  late bool _open = widget.open;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      // Mêmes cartes que le reste de la page (teinte du profil, clair / sombre).
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
        decoration: helpCardDecoration(context, widget.accent),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PawTap667(
              label: widget.title,
              toggled: _open,
              onTap: () => setState(() => _open = !_open),
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 46),
                child: Row(children: [
                  Expanded(
                    child: Text(widget.title, style: helpTitleStyle(context, size: 15.5)),
                  ),
                  PawLineIcon667(_open ? PawLine667.minus : PawLine667.plus,
                      color: AppColors.accentOn(context, widget.accent), size: 20),
                ]),
              ),
            ),
            if (_open) ...[
              Text(helpText(widget.body),
                  style: helpBodyStyle(context, size: 13.5)),
              const SizedBox(height: 6),
              ...widget.children,
              const SizedBox(height: 6),
            ],
          ],
        ),
      ),
    );
  }
}

/// Une section : pastille au dégradé du profil (numéro dessus), titre, une
/// phrase, puis le contenu.
class _SectionCard extends StatelessWidget {
  const _SectionCard({
    required this.anchorKey,
    required this.id,
    required this.icon,
    required this.title,
    required this.accent,
    required this.children,
    this.number,
    this.lead,
  });

  final Key? anchorKey;
  final String id;
  final int? number;
  final IconData icon;
  final String title;
  final String? lead;
  final Color accent;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Padding(
      key: anchorKey,
      padding: EdgeInsets.only(top: 14.h),
      child: Container(
        width: double.infinity,
        padding: EdgeInsets.fromLTRB(helpW(14), 16.h, helpW(14), 14.h),
        decoration: helpCardDecoration(context, accent),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              key: ValueKey<String>('help_sec_$id'),
              children: [
                _NumberedTile(icon: icon, number: number, accent: accent),
                SizedBox(width: helpW(14)),
                Expanded(child: Text(title, style: helpTitleStyle(context, size: 19))),
              ],
            ),
            if (lead != null) ...[
              SizedBox(height: 10.h),
              Text(helpText(lead!), style: helpBodyStyle(context, size: 13.5)),
            ],
            SizedBox(height: 12.h),
            ...children,
          ],
        ),
      ),
    );
  }
}

class _NumberedTile extends StatelessWidget {
  const _NumberedTile({required this.icon, required this.accent, this.number});
  final IconData icon;
  final Color accent;
  final int? number;

  @override
  Widget build(BuildContext context) => Stack(
    clipBehavior: Clip.none,
    children: [
      Container(
        width: helpW(42),
        height: helpW(42),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14.r),
          gradient: AppColors.gradientFor(accent),
        ),
        child: Icon(icon, color: Colors.white, size: helpSp(23)),
      ),
      if (number != null)
        Positioned(
          right: -helpW(7),
          top: -helpW(6),
          child: Container(
            width: helpW(20),
            height: helpW(20),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: AppColors.cream,
              shape: BoxShape.circle,
              border: Border.all(color: accent, width: 1.6),
            ),
            child: Text(
              '$number',
              textScaler: TextScaler.noScaling,
              style: PawMapTheme.fontOn(
                context,
                size: helpSp(10.5),
                weight: FontWeight.w800,
                height: 1,
                color: AppColors.textFor(accent),
              ),
            ),
          ),
        ),
    ],
  );
}

/// Une ligne : le vrai dessin, son nom, une phrase.
class _HelpRow extends StatelessWidget {
  const _HelpRow({super.key, required this.visual, required this.title, required this.body});
  final Widget visual;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.symmetric(vertical: 6.h),
    child: Row(
      children: [
        SizedBox(
          width: helpW(62),
          child: Center(
            child: ConstrainedBox(
              constraints: BoxConstraints(maxHeight: helpW(60)),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: HelpStill(child: visual),
              ),
            ),
          ),
        ),
        SizedBox(width: helpW(12)),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (title.isNotEmpty) ...[
                Text(title, style: helpTitleStyle(context)),
                SizedBox(height: 2.h),
              ],
              Text(helpText(body), style: helpBodyStyle(context)),
            ],
          ),
        ),
      ],
    ),
  );
}

/// Une scène : l'image en grand, puis le titre et l'explication.
class _Scene extends StatelessWidget {
  const _Scene({
    super.key,
    required this.accent,
    required this.visual,
    required this.title,
    required this.body,
    this.note,
  });
  final Color accent;
  final Widget visual;
  final String title;
  final String body;

  /// Où régler ce qui est montré.
  final String? note;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: EdgeInsets.all(helpW(12)),
    decoration: helpTileDecoration(context, accent, radius: 20),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        visual,
        SizedBox(height: 10.h),
        Text(title, style: helpTitleStyle(context, size: 15)),
        SizedBox(height: 3.h),
        Text(helpText(body), style: helpBodyStyle(context, size: 13)),
        if (note != null) ...[
          SizedBox(height: 8.h),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                PawSymbols.settings,
                size: helpSp(17),
                color: AppColors.accentOn(context, accent),
              ),
              SizedBox(width: helpW(8)),
              Expanded(child: Text(note!, style: helpTitleStyle(context, size: 12.5))),
            ],
          ),
        ],
      ],
    ),
  );
}

/// Gardien + promeneur touché : le rond en deux couleurs et sa bulle des prix,
/// par les deux peintres de la carte.
class _DuoPin extends StatelessWidget {
  const _DuoPin();

  @override
  Widget build(BuildContext context) {
    final String cur = Units657.imperial ? '\$' : '€';
    final List<PawPriceSeg639> segs = <PawPriceSeg639>[
      (role: 'sitter', amount: cur == '€' ? '20 €' : '\$20', unit: ''),
      (role: 'walker', amount: cur == '€' ? '12 €' : '\$12', unit: ''),
    ];
    final PawPinSpec639 spec = PawPinSpec639(roles: const ['sitter', 'walker'], selected: true);
    final Size bub = pawBubbleBitmap639(segs, lift: 0);
    final Size pin = pawPinBitmap639(spec);
    final double w = math.max(bub.width, pin.width);
    return HelpPin(
      width: w,
      height: bub.height + pin.height - 10,
      paint: (c) {
        c.save();
        c.translate((w - pin.width) / 2, bub.height - 10);
        paintPin639(c, spec);
        c.restore();
        c.save();
        c.translate((w - bub.width) / 2, 0);
        paintBubble639(c, segs, lift: 0);
        c.restore();
      },
    );
  }
}

class _RequestPin extends StatelessWidget {
  const _RequestPin();

  @override
  Widget build(BuildContext context) => HelpPin(
    width: PawMapPinPainter.requestBubbleBitmapWidth(),
    height: PawMapPinPainter.requestBubbleBitmapHeight(),
    paint: (c) => PawMapPinPainter.paintRequestBubble(c, walking: false),
  );
}

/// « Qui me voit ? » : les 3 états du VRAI bouton œil, mot pour mot comme le
/// réglage du profil (vis587), et la promesse de confidentialité.
class _VisibilityCard extends StatelessWidget {
  const _VisibilityCard({super.key, required this.accent});
  final Color accent;

  @override
  Widget build(BuildContext context) {
    Widget line(String state) => _HelpRow(
      key: ValueKey<String>('help667_eye_$state'),
      visual: HelpBarGlass667(
        child: PawCapsuleEyeButton(state: state, onTap: () {}),
      ),
      title: 'vis587_${state}_t'.tr,
      body: 'vis587_${state}_d'.tr,
    );
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(helpW(12)),
      decoration: helpTileDecoration(context, accent, radius: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('vis587_title'.tr, style: helpTitleStyle(context, size: 15)),
          SizedBox(height: 4.h),
          line('all'),
          line('friends'),
          line('hidden'),
          SizedBox(height: 4.h),
          Text('${'vis587_live'.tr}\n${'vis587_where'.tr}', style: helpBodyStyle(context)),
          SizedBox(height: 10.h),
          Row(
            key: const ValueKey<String>('help_privacy'),
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.lock_rounded,
                size: helpSp(20),
                color: AppColors.accentOn(context, accent),
              ),
              SizedBox(width: helpW(10)),
              Expanded(
                child: Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: '${'help2709_priv_t'.tr}\n',
                        style: helpTitleStyle(context, size: 13.5),
                      ),
                      TextSpan(text: helpText('h667_priv_b'.tr)),
                    ],
                  ),
                  style: helpBodyStyle(context),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Une question et sa réponse, toujours ouvertes : rien à deviner.
class _FaqCard extends StatelessWidget {
  const _FaqCard({super.key, required this.accent, required this.question, required this.answer});
  final Color accent;
  final String question;
  final String answer;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    margin: EdgeInsets.only(bottom: 8.h),
    padding: EdgeInsets.all(helpW(14)),
    decoration: helpTileDecoration(context, accent),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(question, style: helpTitleStyle(context, size: 14.5)),
        SizedBox(height: 4.h),
        Text(answer, style: helpBodyStyle(context, size: 13)),
      ],
    ),
  );
}

/// Le sommaire : une case par section, un appui y mène. Jamais de défilement
/// horizontal (règle de Daniel).
class _HelpToc extends StatelessWidget {
  const _HelpToc({super.key, required this.accent, required this.onTap});
  final Color accent;
  final ValueChanged<String> onTap;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    Widget chip((String, int?, String, IconData) s) => Semantics(
      button: true,
      child: Material(
        key: ValueKey<String>('help_toc_${s.$1}'),
        color: dark ? AppColors.cardDarkForRole() : AppColors.cardFor(accent),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16.r),
          side: BorderSide(
            color: dark ? AppColors.dividerDarkForRole() : AppColors.wash(accent, 0.34),
            width: 1.2,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => onTap(s.$1),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 46),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: helpW(10), vertical: 4),
              child: Row(
                children: [
                  Icon(s.$4, size: helpSp(20), color: AppColors.accentOn(context, accent)),
                  SizedBox(width: helpW(8)),
                  Expanded(child: Text(s.$3.tr, style: helpTitleStyle(context, size: 12.5))),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    return Column(
      children: [
        for (var i = 0; i < kPawHelpSections.length; i += 2)
          Padding(
            padding: EdgeInsets.only(bottom: 8.h),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(child: chip(kPawHelpSections[i])),
                  SizedBox(width: helpW(8)),
                  Expanded(
                    child: i + 1 < kPawHelpSections.length
                        ? chip(kPawHelpSections[i + 1])
                        : const SizedBox.shrink(),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// Un rang : la VRAIE pastille de l'app et « dès N PawPoints ». Le seuil passe
/// à la ligne s'il ne tient pas (613 : jamais de nom de rang coupé).
class _RankRow612 extends StatelessWidget {
  const _RankRow612({super.key, required this.level});
  final int level;

  @override
  Widget build(BuildContext context) {
    final int min = kPawRankMins611[level - 1];
    final String n = NumberFormat.decimalPattern(Get.locale?.toLanguageTag()).format(min);
    return Padding(
      padding: EdgeInsets.symmetric(vertical: 5.h),
      child: Wrap(
        spacing: helpW(10),
        runSpacing: 4.h,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          PawRankPill611(
            rank: PawRank611(key: kPawRankKeys611[level - 1], level: level, pointsEarned: min),
          ),
          Text('help612_rank_from'.tr.replaceAll('{n}', n), style: helpBodyStyle(context)),
        ],
      ),
    );
  }
}
