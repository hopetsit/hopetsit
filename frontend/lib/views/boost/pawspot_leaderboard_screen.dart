// Refonte PawSpot — classement communautaire PawPoints.
// 3 scopes (ville / pays / Europe) via GET /pawspots/leaderboard?scope=…,
// en-tête avec mes points + badge (GET /pawspots/me/points).
// Identité PawSpot : empreinte / trophée sur accent DORÉ (0xFFE8A00A).

import 'dart:async';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/views/shared/widgets/bar667.dart';
import 'package:hopetsit/widgets/emoji_icon657.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:intl/intl.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/paw_rank611.dart';
import 'package:hopetsit/widgets/paw_pins618.dart';
import 'package:hopetsit/views/map/widgets/pawmap_plush607.dart' show PawPlushCollectionSection;
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/widgets/ui661.dart' show T661;

class PawspotLeaderboardScreen extends StatefulWidget {
  const PawspotLeaderboardScreen({super.key, this.initialTab = 0});

  /// 607 — onglet ouvert (3 = Récompenses : solde, peluches, échanges ;
  /// utilisé par le bouton PawPoints de la PawMap).
  final int initialTab;

  @override
  State<PawspotLeaderboardScreen> createState() =>
      _PawspotLeaderboardScreenState();
}

/// v435 — Daniel : la boutique PawSpot affichait d'anciennes récompenses
/// hardcodées (badge/cadre/bannière). Cette fonction ouvre le VRAI catalogue
/// PawPoints (lu depuis /pawpoints/catalog + /pawpoints/me, éditable par
/// l'admin sans rebuild) — la même feuille que le classement PawSpot.
/// [myPoints] = solde dépensable connu de l'appelant (sert d'affichage
/// initial avant que la feuille recharge /pawpoints/me).
/// [onChanged] est appelé après un échange réussi pour rafraîchir l'appelant.
Future<void> showPawPointsRewardsSheet(
  BuildContext context, {
  int myPoints = 0,
  Future<void> Function()? onChanged,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _RewardsSheet(
      myPoints: myPoints,
      onChanged: onChanged ?? () async {},
    ),
  );
}

/// v440 — Daniel : "dans la boutique PawSpot, au lieu d'un onglet « voir les
/// récompenses » je veux la page complète écrite ouverte". Cet encart rend le
/// VRAI catalogue PawPoints (/pawpoints/catalog + /pawpoints/me, éditable par
/// l'admin sans rebuild) DIRECTEMENT inline dans une page qui scrolle déjà
/// (la boutique PawSpot) — pas derrière un bouton ni dans un bottom sheet.
/// L'échange de récompenses reste fonctionnel (même flux que le sheet).
/// [myPoints] = solde dépensable connu de l'appelant (affiché avant que la
/// liste recharge /pawpoints/me). [onChanged] est appelé après un échange
/// réussi pour rafraîchir l'appelant.
class PawPointsRewardsList extends StatelessWidget {
  const PawPointsRewardsList({
    super.key,
    this.myPoints = 0,
    this.onChanged,
  });

  final int myPoints;
  final Future<void> Function()? onChanged;

  @override
  Widget build(BuildContext context) {
    return _RewardsSheet(
      myPoints: myPoints,
      onChanged: onChanged ?? () async {},
      embedded: true,
    );
  }
}

class _PawspotLeaderboardScreenState extends State<PawspotLeaderboardScreen> {
  static const Color _gold = Color(0xFFE28800);
  // 667 — _goldLight retiré : les onglets ont leur propre dégradé (_GoldTabs667).

  Map<String, dynamic> _me = const {};

  @override
  void initState() {
    super.initState();
    _loadMyPoints();
  }

  Future<void> _loadMyPoints() async {
    try {
      final data = await Get.find<ApiClient>()
          .get('/pawspots/me/points', requiresAuth: true);
      if (!mounted) return;
      if (data is Map) {
        setState(() => _me = Map<String, dynamic>.from(data));
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pawspot_leaderboard_screen', error: e, stack: st);
      // Best-effort : l'en-tête reste à 0 pts si l'appel échoue.
    }
  }





  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 4,
      initialIndex: widget.initialTab.clamp(0, 3),
      child: Scaffold(
        backgroundColor: D667.page(context),
        // 667 (Daniel, 15/12 : « mettre à jour la page PawPoints ») — nouveau
        // design des accueils : fond crème, titre Poppins, onglets en pilules
        // (l'onglet choisi en dégradé or). Mêmes onglets, même ordre.
        // 18/12 (contrôle 667) — même barre que les autres pages (`bar667` :
        // titre centré, flèche de retour) ; la coupe et les onglets or restent.
        appBar: bar667(
          context,
          'pawspot_leaderboard_title'.tr,
          titleLead: Icon(Icons.emoji_events_rounded, color: _gold, size: 24),
          // 667 (lot A) — l'onglet choisi peint lui-même son dégradé or, le
          // libellé à l'encre (le blanc sur l'or n'atteignait que 2,6).
          bottom: const _GoldTabs667(),
        ),
        // 667 — fond crème et pattes discrètes des accueils (plus de fond teinté).
        body: HomeBackdrop667(
          accent: AppColors.activeRoleAccent(),
          child: Scope667(
          child: Column(
          children: [
            _buildMyPointsHeader(context),
            Expanded(
              child: TabBarView(
                children: [
                  const _LeaderboardList(scope: 'city'),
                  const _LeaderboardList(scope: 'country'),
                  const _LeaderboardList(scope: 'europe'),
                  // v420 — 4e onglet : récompenses listées inline (pas un sheet).
                  // v567 — `myPoints` est le solde DÉPENSABLE affiché avant
                  // que la feuille recharge /pawpoints/me. On passait `points`
                  // (le total À VIE) : quelqu'un ayant déjà dépensé ses points
                  // voyait un solde trop haut puis « pas assez de PawPoints ».
                  _RewardsSheet(
                    inTab: true,
                    myPoints: (_me['spendable'] as num?)?.toInt() ??
                        (_me['points'] as num?)?.toInt() ??
                        0,
                    onChanged: _loadMyPoints,
                  ),
                ],
              ),
            ),
          ],
        ),
        ),
        ),
      ),
    );
  }

  /// En-tête doré : mes PawPoints + mon badge actuel.
  Widget _buildMyPointsHeader(BuildContext context) {
    final points = (_me['points'] as num?)?.toInt() ?? 0;
    // 667 — carte or des maquettes : coins 26, ombre douce, bouton blanc en pilule.
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFFB06300), Color(0xFF9A5600)], // 667 — blanc lisible (4,5 et plus)
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(D667.rCard),
        boxShadow: [
          BoxShadow(
            color: _gold.withValues(alpha: 0.30),
            blurRadius: 22,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(
            children: [
              Container(
                width: 48.w,
                height: 48.w,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.25),
                  shape: BoxShape.circle,
                ),
                child: Center(
                  child: Icon(Icons.pets_rounded, size: 24.sp, color: Colors.white),
                ),
              ),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InterText(
                      text: 'pawspot_points_title'.tr,
                      fontSize: 12.sp,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                    ),
                    SizedBox(height: 2.h),
                    PoppinsText(
                      text: '$points pts',
                      fontSize: 20.sp,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ],
                ),
              ),
            ],
          ),
          // 611 — mon RANG (Découvreur → Légende) remplace l'ancien badge.
          // 2910 (BOB, capture de Daniel) — les 2 pastilles de rang étaient DANS la
          // rangée du titre : elles prenaient toute la largeur et le titre « Mes
          // PawPoints · 3006 pts » s'affichait une lettre par ligne. Les pastilles
          // passent sous le titre, sur leur propre ligne (Wrap, à gauche).
          SizedBox(height: 10.h),
          const Align(
            alignment: Alignment.centerLeft,
            child: PawMyRankPill611(),
          ),
          // v414 — Daniel : "améliore la liste de points et de récompenses".
          // CTA vers le catalogue de récompenses (lu depuis /pawpoints/catalog,
          // éditable par l'admin sans rebuild).
          SizedBox(height: 12.h),
          SizedBox(
            width: double.infinity,
            child: Material(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24),
              child: InkWell(
                borderRadius: BorderRadius.circular(24),
                onTap: () => _openRewards(
                    context, (_me['spendable'] as num?)?.toInt() ?? points),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 13),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      // 667 — l'icône était blanche sur fond blanc (invisible).
                      Icon(Icons.card_giftcard_rounded, size: 18, color: D667.amber.onTint),
                      SizedBox(width: 8.w),
                      InterText(
                        text: 'pawpoints_rewards_cta'.tr,
                        fontSize: 14.sp,
                        fontWeight: FontWeight.w800,
                        color: D667.amber.onTint, // 667 — ambre lisible (4,5) sur ce bouton blanc
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// v414 — Ouvre le catalogue de récompenses + barème (GET /pawpoints/catalog).
  Future<void> _openRewards(BuildContext context, int myPoints) async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => _RewardsSheet(myPoints: myPoints, onChanged: _loadMyPoints),
    );
  }
}
/// 607 (ZOE) — clé du message à afficher quand un échange PawPoints échoue.
/// Jamais le texte brut de l'exception (on lisait « ApiException(statusCode… »).
String pawPoints607ErrorKey(Object e) {
  // Mêmes messages que la page PawPoints du site (LEO).
  if (e is ApiException) {
    switch (e.statusCode) {
      case 409:
        return 'pp607_btn_used';
      case 404:
      case 410:
        return 'pp607_retired';
    }
  }
  return 'pp607_error';
}

/// 607 — nombre affiché comme sur le site (séparateur de milliers de la langue).
String pawPoints607Num(num n) {
  try {
    return NumberFormat.decimalPattern(Get.locale?.toLanguageTag() ?? 'fr').format(n);
  } catch (_) {
    return '$n';
  }
}

/// 607 (ZOE) — texte du catalogue (9 langues) dans la langue de l'app.
String pawPoints607Text(dynamic texts) {
  if (texts is! Map) return '';
  final lang = (Get.locale?.languageCode ?? 'fr').toLowerCase();
  final v = texts[lang] ?? texts['en'] ?? texts['fr'];
  return v == null ? '' : v.toString();
}

/// v416 — Feuille « Mes PawPoints » (refonte design Daniel) : stats, barre de
/// niveau, réductions/mois gratuits sur abonnements (échange auto, 1×/user),
/// 611 — les 5 rangs (Découvreur → Légende) et le barème de gains.
class _RewardsSheet extends StatefulWidget {
  const _RewardsSheet({
    required this.myPoints,
    required this.onChanged,
    this.inTab = false,
    this.embedded = false,
  });

  final int myPoints;
  final Future<void> Function() onChanged;
  // v420 — true = rendu inline dans l'onglet « Récompenses » (pas un sheet).
  final bool inTab;
  // v440 — true = encart imbriqué dans une page qui scrolle déjà (boutique
  // PawSpot). On rend une Column non-scrollable (shrinkWrap) au lieu d'une
  // ListView pour éviter les conflits de scroll imbriqués.
  final bool embedded;

  @override
  State<_RewardsSheet> createState() => _RewardsSheetState();
}

class _RewardsSheetState extends State<_RewardsSheet> {
  static const Color _gold = Color(0xFFE28800);

  bool _loading = true;
  String? _busyId;

  // /me
  int _lifetime = 0;
  int _spendable = 0;
  int _contributions = 0;
  int _spotsLiked = 0;
  int _bonusPct = 0;
  Map<String, dynamic>? _level;
  Map<String, dynamic>? _nextLevel;
  List<Map<String, dynamic>> _levels = const [];
  List<Map<String, dynamic>> _earn = const [];
  Set<String> _claimed = {};
  // /catalog
  List<Map<String, dynamic>> _subRewards = const [];
  // v450 — Daniel : « vérifie que les récompenses fonctionnent ». Les
  // récompenses créées dans l'admin (PawReward) arrivent dans cat['rewards']
  // mais n'étaient jamais lues → invisibles dans l'app. On les charge ici.
  List<Map<String, dynamic>> _customRewards = const [];
  // 607 (ZOE) — catalogue UNIQUE app / site / admin (GET /pawpoints/catalog →
  // catalog607, textes 9 langues). Null = ancien serveur : ancien affichage.
  Map<String, dynamic>? _cat607;
  List<Map<String, dynamic>> _earn607 = const [];
  List<Map<String, dynamic>> _rewards607 = const [];
  List<Map<String, dynamic>> _levels607 = const [];
  List<Map<String, dynamic>> _history = const [];
  bool _checkedIn = false;
  // 611 (PAM) — rang Découvreur → Légende (total gagné, jamais le solde).
  PawRank611? _rank;
  // 611 (B) — « D'où viennent mes points » (GET /pawpoints/history).
  Map<String, dynamic>? _hist611;
  PawPins618? _pins618; // 618 — mes pins (podium / 1er Ambassadeur)

  @override
  void initState() {
    super.initState();
    _spendable = widget.myPoints;
    _load();
  }

  Map<String, dynamic> _map(dynamic v) =>
      v is Map ? Map<String, dynamic>.from(v) : <String, dynamic>{};

  /// 607 — « je suis là aujourd'hui » : série de 7 jours, profil complet,
  /// Pionnier. Le gain éventuel s'affiche, puis le solde se recharge.
  Future<void> _checkIn() async {
    if (_checkedIn) return;
    _checkedIn = true;
    try {
      final res = await Get.find<ApiClient>()
          .post('/pawpoints/checkin', body: const {}, requiresAuth: true);
      final awarded = res is Map ? _list(res['awarded']) : const <Map<String, dynamic>>[];
      if (!mounted || awarded.isEmpty) return;
      for (final g in awarded) {
        final rule = _earn607.firstWhere(
            (r) => r['key'] == g['key'], orElse: () => const <String, dynamic>{});
        Get.snackbar(
          'pp607_gain_toast'.trParams({'pts': '${(g['credited'] as num?)?.toInt() ?? 0}'}),
          pawPoints607Text(rule['texts']),
          snackPosition: SnackPosition.BOTTOM,
          duration: const Duration(seconds: 4),
        );
      }
      await widget.onChanged();
      await _load();
    } catch (_) {
      // best-effort : le gain est déjà crédité côté serveur au début de session.
    }
  }

  List<Map<String, dynamic>> _list(dynamic v) => (v as List? ?? [])
      .whereType<Map>()
      .map((e) => Map<String, dynamic>.from(e))
      .toList();

  Future<void> _load() async {
    try {
      final api = Get.find<ApiClient>();
      final cat = await api.get('/pawpoints/catalog');
      final me = await api.get('/pawpoints/me', requiresAuth: true);
      if (!mounted) return;
      setState(() {
        if (cat is Map) {
          _subRewards = _list(cat['subscriptionRewards']);
          _customRewards = _list(cat['rewards']);
          final c = cat['catalog607'];
          if (c is Map) {
            _cat607 = Map<String, dynamic>.from(c);
            _earn607 = _list(c['earn']);
            _rewards607 = _list(c['rewards']);
            _levels607 = _list(c['levels']);
          }
        }
        if (me is Map) {
          _lifetime = (me['lifetime'] as num?)?.toInt() ?? 0;
          _spendable = (me['spendable'] as num?)?.toInt() ?? _spendable;
          _contributions = (me['contributions'] as num?)?.toInt() ?? 0;
          _spotsLiked = (me['spotsLiked'] as num?)?.toInt() ?? 0;
          _bonusPct = (me['bonusPct'] as num?)?.toInt() ?? 0;
          _level = me['level'] is Map ? Map<String, dynamic>.from(me['level']) : null;
          _nextLevel = me['nextLevel'] is Map ? Map<String, dynamic>.from(me['nextLevel']) : null;
          _levels = _list(me['levels']);
          _earn = _list(me['earnRules']);
          // claimedRewardKeys est une liste de strings (sub_*).
          final ck = me['claimedRewardKeys'];
          _claimed = ck is List ? ck.map((e) => e.toString()).toSet() : <String>{};
          _history = _list(me['history']);
          _rank = PawRank611.fromJson(me['rank']);
          _pins618 = PawPins618.fromJson(me['pins']); // 618
        }
      });
      // 611 (B) — historique des gains : appel séparé, jamais bloquant.
      try {
        final h = await api.get('/pawpoints/history', requiresAuth: true);
        if (mounted && h is Map && h['items'] is List) setState(() => _hist611 = Map<String, dynamic>.from(h));
      } catch (e, st) {
        AppLog655.warn('LOAD_FAILED', screen: 'pawspot_leaderboard_screen', error: e, stack: st);
        /* ancien serveur : l'ancienne liste reste */
      }
      if (me is Map) {
        PawRankService611.instance.ingestMe(me);
        unawaited(PawRankService611.instance.maybeCelebrate());
      }
      if (_cat607 != null) _checkIn();
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pawspot_leaderboard_screen', error: e, stack: st);
      // best-effort
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  static Color _hex(String? h) {
    if (h == null || h.isEmpty) return _gold;
    final c = h.replaceAll('#', '');
    if (c.length != 6) return _gold;
    final v = int.tryParse(c, radix: 16);
    return v == null ? _gold : Color(0xFF000000 | v);
  }

  // 657 — icônes du kit (médaille teintée, pastille, fleur) au lieu d'émojis.
  static const Map<int, String> _tierIcon = {
    1: '\u{1F949}', 2: '\u{1F948}', 3: '\u{1F947}',
    4: '\u{1F7E3}', 5: '\u{1F7E1}', 6: '\u{1F338}',
  };

  // 611 — un seul avantage par rang : la pastille. Aucun bonus.
  String _perkLabel(String p) => p == 'badge' ? 'rank611_perk_badge'.tr : '';


  Future<void> _redeem(Map<String, dynamic> r) async {
    final id = (r['id'] ?? '').toString();
    final cost = (r['cost'] as num?)?.toInt() ?? 0;
    final kind = (r['kind'] ?? '').toString();
    if (id.isEmpty || _busyId != null) return;
    if (_claimed.contains(id)) {
      Get.snackbar('pawpoints_already_claimed'.tr, '',
          snackPosition: SnackPosition.BOTTOM);
      return;
    }
    if (_spendable < cost) {
      Get.snackbar('pawpoints_not_enough'.tr, '',
          snackPosition: SnackPosition.BOTTOM);
      return;
    }
    setState(() => _busyId = id);
    try {
      final res = await Get.find<ApiClient>()
          .post('/pawpoints/redeem/$id', body: const {}, requiresAuth: true);
      if (!mounted) return;
      final applied = (res is Map ? res['applied'] : '')?.toString();
      Get.snackbar(
        'pawpoints_redeemed'.tr,
        kind == 'free_month' || applied == 'fulfilled'
            ? 'pawpoints_applied_now'.tr
            : 'pawpoints_applied_next'.tr,
        snackPosition: SnackPosition.BOTTOM,
        duration: const Duration(seconds: 4),
      );
      await widget.onChanged();
      await _load();
    } catch (e) {
      Get.snackbar('common_error'.tr, pawPoints607ErrorKey(e).tr,
          snackPosition: SnackPosition.BOTTOM);
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  /// 607 — échange d'une récompense du catalogue, APRÈS confirmation.
  Future<void> _redeem607(Map<String, dynamic> r) async {
    final id = (r['id'] ?? '').toString();
    final cost = (r['cost'] as num?)?.toInt() ?? 0;
    if (id.isEmpty || _busyId != null || _spendable < cost) return;
    final label = pawPoints607Text(r['texts']);
    // Pop-up de confirmation standard de l'app (app_dialog_kit) : un
    // AlertDialog avec les boutons du kit plantait (LayoutBuilder dans les
    // « actions », mesurées en largeur intrinsèque) — vu par le test 607.
    final ok = await showAppConfirmDialog(
      context,
      title: 'pp607_exchange'.tr,
      message: 'pp607_confirm'.trParams({'cost': pawPoints607Num(cost), 'label': label}),
      confirmLabel: 'pp607_btn_redeem'.tr,
      cancelLabel: 'pp607_cancel'.tr,
      icon: Icons.stars_rounded,
      accent: _gold,
    );
    if (ok != true || !mounted) return;
    setState(() => _busyId = id);
    try {
      await Get.find<ApiClient>()
          .post('/pawpoints/redeem/$id', body: const {}, requiresAuth: true);
      if (!mounted) return;
      Get.snackbar('pp607_done'.trParams({'label': label}), '',
          snackPosition: SnackPosition.BOTTOM, duration: const Duration(seconds: 4));
      await widget.onChanged();
      await _load();
    } catch (e) {
      Get.snackbar('common_error'.tr, pawPoints607ErrorKey(e).tr,
          snackPosition: SnackPosition.BOTTOM);
      if (e is ApiException && (e.statusCode == 410 || e.statusCode == 409)) {
        await _load();
      }
    } finally {
      if (mounted) setState(() => _busyId = null);
    }
  }

  /// 607 — page PawPoints alignée sur celle du site (LEO), mêmes libellés :
  /// mon solde et mon palier → comment gagner → échanger → ma collection de
  /// peluches → « ils ne s'achètent pas… » → paliers → derniers gains.
  /// Tout vient de GET /pawpoints/catalog (aucun chiffre en dur).
  List<Widget> _sections607(BuildContext context) {
    final notes = _map(_cat607?['notes']);
    final perkTexts = _map(_cat607?['perkTexts']);
    final levels = _levels607.map((l) {
      final perks = (l['perks'] as List? ?? const []).map((e) => e.toString()).toList();
      return <String, dynamic>{
        ...l,
        'label': pawPoints607Text(l['texts']),
        'perkLabels': perks.map((p) => pawPoints607Text(perkTexts[p])).toList(),
      };
    }).toList();
    return <Widget>[
      Padding(
        padding: const EdgeInsets.only(left: 4),
        child: Text(
          'pp607_hero'.tr,
          key: const ValueKey<String>('pp607_hero'),
          style: T661.secondary(context),
        ),
      ),
      SizedBox(height: 12.h),
      _balance607(context),
      // 611 — mon rang + « encore N points pour Guide ».
      if (_rank != null) ...[
        SizedBox(height: 12.h),
        PawRankProgress611(rank: _rank!),
      ],
      // 618 — mes pins, sous mon rang (rien si je n'en ai pas).
      if (_pins618 != null) ...[
        SizedBox(height: 10.h),
        Container(
          key: const ValueKey<String>('pp618_my_pins'),
          width: double.infinity,
          padding: EdgeInsets.fromLTRB(14.w, 10.h, 14.w, 10.h),
          decoration: BoxDecoration(
            color: D667.card(context),
            borderRadius: BorderRadius.circular(D667.rInfo + 6),
            // 667 — carte crème sans contour (nouveau design).
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InterText(
                text: 'pins618_my_pins'.tr.toUpperCase(),
                fontSize: 10.sp,
                fontWeight: FontWeight.w800,
                color: AppColors.textSecondary(context),
              ),
              SizedBox(height: 8.h),
              PawPinsRow618(pins: _pins618!),
              SizedBox(height: 6.h),
              InterText(
                text: 'pins618_how'.tr,
                fontSize: 11.5.sp,
                color: AppColors.textSecondary(context),
              ),
            ],
          ),
        ),
      ],
      if (_hist611 != null) ...[
        SizedBox(height: 22.h),
        _history611(context),
      ],
      SizedBox(height: 22.h),
      _sectionTitle(context, 'pp607_earn'.tr, ''),
      SizedBox(height: 10.h),
      // 667 — les gains dans une carte crème (lignes à pastille or).
      Container(
        key: const ValueKey<String>('pp667_earn_card'),
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 4),
        decoration: BoxDecoration(
          color: D667.card(context),
          borderRadius: BorderRadius.circular(D667.rCard),
          boxShadow: D667.cardShadow(context, _gold),
        ),
        child: Column(children: <Widget>[..._earn607.map((e) => _earn607Row(context, e))]),
      ),
      SizedBox(height: 22.h),
      _sectionTitle(context, 'pp607_exchange'.tr, ''),
      SizedBox(height: 10.h),
      ..._rewards607.map((r) => _reward607Row(context, r)),
      if (_customRewards.isNotEmpty) ...[
        SizedBox(height: 12.h),
        ..._customRewards.map((r) => _customRewardRow(context, r)),
      ],
      SizedBox(height: 22.h),
      // Collection de peluches (widget de PAM : 5 visuels + dorées).
      const PawPlushCollectionSection(key: ValueKey<String>('pp607_collection')),
      SizedBox(height: 16.h),
      for (final k in const ['activityOnly', 'premiumDouble', 'lifetimeLevel'])
        if (pawPoints607Text(notes[k]).isNotEmpty)
          Padding(
            padding: EdgeInsets.only(bottom: 6.h),
            child: InterText(
              key: ValueKey<String>('pp607_note_$k'),
              text: pawPoints607Text(notes[k]),
              fontSize: 11.5.sp,
              color: AppColors.textSecondary(context),
            ),
          ),
      SizedBox(height: 18.h),
      // 611 — un seul système : les 5 rangs (servis par le catalogue).
      _sectionTitle(context, 'help611_ranks_t'.tr, ''),
      SizedBox(height: 10.h),
      ...levels.map((l) => _levelCard(context, l)),
      if (_hist611 == null && _history.isNotEmpty) ...[
        SizedBox(height: 22.h),
        _sectionTitle(context, 'pp607_history'.tr, ''),
        SizedBox(height: 8.h),
        ..._history.take(10).toList().asMap().entries.map((en) {
          final h = en.value;
          final rule = _earn607.firstWhere((r) => r['key'] == h['key'],
              orElse: () => const <String, dynamic>{});
          return _earn607Row(context, <String, dynamic>{
            ...rule,
            'points': (h['credited'] as num?)?.toInt() ?? (h['points'] as num?)?.toInt() ?? 0,
            'limit': '',
          }, keyId: 'pp607_hist_${en.key}');
        }),
      ],
    ];
  }

  /// 611 (B) — Cam : « j'ai 36 points et je ne sais pas à quoi je les ai
  /// gagnés ». Les 30 derniers gains, en clair, plus récents d'abord ; le
  /// passé sans trace tient sur une ligne (jamais inventé).
  Widget _history611(BuildContext context) {
    final items = _list(_hist611?['items']);
    final before = (_hist611?['beforeJournal'] as num?)?.toInt() ?? 0;
    String two(int v) => v.toString().padLeft(2, '0');
    // chiffres seuls : aucune donnée de langue à charger (jamais d'exception)
    String fmtDate(DateTime d) => '${two(d.day)}/${two(d.month)} · ${two(d.hour)}:${two(d.minute)}';
    Widget row(String label, String date, int pts, Key key, {bool doubled = false}) => Container(
          key: key,
          padding: EdgeInsets.symmetric(vertical: 8.h),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    PoppinsText(text: label, fontSize: 13.sp, fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary(context)),
                    if (date.isNotEmpty)
                      InterText(text: date, fontSize: 11.sp, color: AppColors.textSecondary(context)),
                  ],
                ),
              ),
              // 618 (§A) — gain doublé par Paw Premium : on le dit.
              if (doubled) ...[
                Container(
                  key: ValueKey<String>('hist618_x2_${(key as ValueKey).value}'),
                  padding: EdgeInsets.symmetric(horizontal: 7.w, vertical: 2.h),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(colors: [Color(0xFF2A2018), Color(0xFF210702)]),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: const Color(0xFFFFB83F), width: 1),
                  ),
                  child: Text('premium618_x2'.tr,
                      style: TextStyle(fontSize: 10.sp, fontWeight: FontWeight.w800, color: const Color(0xFFFFB83F))),
                ),
                SizedBox(width: 8.w),
              ],
              PoppinsText(
                text: pts >= 0 ? '+$pts' : '−${-pts}',
                fontSize: 14.sp,
                fontWeight: FontWeight.w800,
                color: pts >= 0 ? D667.onTint(context, _gold) : const Color(0xFFCF3A0B),
              ),
            ],
          ),
        );
    return Container(
      key: const ValueKey<String>('hist611_section'),
      padding: EdgeInsets.fromLTRB(14.w, 12.h, 14.w, 6.h),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 6),
        boxShadow: D667.cardShadow(context, _gold),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PoppinsText(text: 'hist611_title'.tr, fontSize: 15.sp, fontWeight: FontWeight.w800,
              color: AppColors.textPrimary(context)),
          SizedBox(height: 4.h),
          if (items.isEmpty && before <= 0)
            Padding(
              padding: EdgeInsets.symmetric(vertical: 8.h),
              child: InterText(text: 'hist611_empty'.tr, fontSize: 12.sp,
                  color: AppColors.textSecondary(context)),
            ),
          for (final e in items.asMap().entries)
            row(
              () {
                final k = (e.value['key'] ?? 'other').toString();
                final t = 'hist611_$k'.tr;
                return t == 'hist611_$k' ? 'hist611_other'.tr : t;
              }(),
              () {
                final d = DateTime.tryParse((e.value['at'] ?? '').toString());
                return d == null ? '' : fmtDate(d.toLocal());
              }(),
              (e.value['points'] as num?)?.toInt() ?? 0,
              ValueKey<String>('hist611_row_${e.key}'),
              doubled: e.value['doubled'] == true, // 618 — si le serveur le donne
            ),
          if (before > 0)
            row('hist611_before'.trParams({'n': '$before'}), '', before,
                const ValueKey<String>('hist611_before')),
        ],
      ),
    );
  }

  /// 607 — « mon solde et mon palier », comme la carte du site.
  Widget _balance607(BuildContext context) {
    Map<String, dynamic>? current;
    Map<String, dynamic>? next;
    for (final l in _levels607) {
      final min = (l['min'] as num?)?.toInt() ?? 0;
      if (_lifetime >= min) {
        current = l;
      } else {
        next ??= l;
      }
    }
    final bonus = (current?['bonusPct'] as num?)?.toInt() ?? 0;
    Widget stat(String label, String value, {bool gold = false}) => Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InterText(text: label.toUpperCase(), fontSize: 10.sp, fontWeight: FontWeight.w700,
                  color: gold ? D667.onTint(context, _gold) : AppColors.textSecondary(context), maxLines: 2),
              SizedBox(height: 2.h),
              PoppinsText(text: value, fontSize: 20.sp, fontWeight: FontWeight.w800,
                  color: gold ? D667.onTint(context, _gold) : AppColors.textPrimary(context)),
            ],
          ),
        );
    return Container(
      key: const ValueKey<String>('pp607_balance'),
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 6),
        boxShadow: D667.cardShadow(context, _gold),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            stat('pp607_spendable'.tr, pawPoints607Num(_spendable), gold: true),
            SizedBox(width: 10.w),
            stat('pp607_lifetime'.tr, pawPoints607Num(_lifetime)),
          ]),
          // 611 — le rang a sa propre carte juste dessous (PawRankProgress611).
          if (_rank == null) ...[
            SizedBox(height: 12.h),
            InterText(text: 'pp607_level'.tr.toUpperCase(), fontSize: 10.sp, fontWeight: FontWeight.w700,
                color: AppColors.textSecondary(context)),
            SizedBox(height: 2.h),
            PoppinsText(
              text: current == null
                  ? '—'
                  : '${current['emoji'] ?? ''} ${pawPoints607Text(current['texts'])}'.trim(),
              fontSize: 15.sp,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary(context),
            ),
            SizedBox(height: 2.h),
            InterText(
              text: next != null
                  ? 'pp607_next'.trParams({
                      'pts': pawPoints607Num(((next['min'] as num?)?.toInt() ?? 0) - _lifetime),
                      'level': pawPoints607Text(next['texts']),
                    })
                  : 'pp607_max'.tr,
              fontSize: 12.sp,
              color: AppColors.textSecondary(context),
            ),
          ],
          if (bonus > 0) ...[
            SizedBox(height: 4.h),
            InterText(text: 'pp607_bonus'.trParams({'pct': '$bonus'}), fontSize: 12.sp,
                fontWeight: FontWeight.w700, color: D667.onTint(context, _gold)),
          ],
        ],
      ),
    );
  }

  Widget _reward607Row(BuildContext context, Map<String, dynamic> r) {
    final id = (r['id'] ?? '').toString();
    final cost = (r['cost'] as num?)?.toInt() ?? 0;
    final once = r['once'] == true;
    final claimed = once && _claimed.contains(id);
    final affordable = _spendable >= cost;
    final busy = _busyId == id;
    final label = pawPoints607Text(r['texts']);
    final String btn = claimed
        ? 'pp607_btn_used'.tr
        : affordable
            ? 'pp607_btn_redeem'.tr
            : 'pp607_btn_missing'.trParams({'pts': pawPoints607Num(cost - _spendable)});
    return Container(
      key: ValueKey<String>('pp607_reward_$id'),
      margin: EdgeInsets.only(bottom: 8.h),
      padding: EdgeInsets.all(10.w),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 6),
        boxShadow: D667.cardShadow(context, _gold),
      ),
      child: Row(
        children: [
          Container(
            width: 40.w,
            height: 40.w,
            decoration: BoxDecoration(
              color: const Color(0xFFFFF1D7),
              shape: BoxShape.circle,
            ),
            child: Center(
              child: EmojiIcon657(r['icon']?.toString(), size: 20.sp, color: _gold, fallback: Icons.card_giftcard_rounded),
            ),
          ),
          SizedBox(width: 10.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InterText(
                  text: label,
                  fontSize: 12.5.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                  maxLines: 3,
                ),
                SizedBox(height: 2.h),
                InterText(
                  text: '${pawPoints607Num(cost)} pts',
                  fontSize: 10.5.sp,
                  fontWeight: FontWeight.w600,
                  color: D667.onTint(context, _gold),
                ),
              ],
            ),
          ),
          SizedBox(width: 8.w),
          ConstrainedBox(
            constraints: BoxConstraints(maxWidth: 118.w),
            child: PawButton(
              key: ValueKey<String>('pp607_redeem_$id'),
              label: btn,
              onTap: () => _redeem607(r),
              enabled: !(claimed || !affordable || busy),
              loading: busy,
              color: D667.amber.main, // 667 — blanc lisible
              compact: true,
              expand: false,
            ),
          ),
        ],
      ),
    );
  }

  Widget _earn607Row(BuildContext context, Map<String, dynamic> r,
      {String keyId = ''}) {
    final pts = (r['points'] as num?)?.toInt() ?? 0;
    final limit = (r['limit'] ?? '').toString();
    final limitLabel = limit.isEmpty ? '' : 'pp607_limit_$limit'.tr;
    return Padding(
      key: ValueKey<String>(keyId.isNotEmpty ? keyId : 'pp607_earn_${r['key']}'),
      padding: EdgeInsets.only(bottom: 8.h),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: D667.tint(context, D667.amber.main),
              borderRadius: BorderRadius.circular(12),
            ),
            alignment: Alignment.center,
            child: EmojiIcon657(r['icon']?.toString(), size: 17.sp, color: _gold, fallback: Icons.add_rounded),
          ),
          SizedBox(width: 10.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InterText(
                  text: pawPoints607Text(r['texts']),
                  fontSize: 12.5.sp,
                  color: AppColors.textPrimary(context),
                ),
                if (limitLabel.isNotEmpty && limitLabel != 'pp607_limit_$limit')
                  InterText(
                    text: limitLabel,
                    fontSize: 10.5.sp,
                    color: AppColors.textSecondary(context),
                  ),
              ],
            ),
          ),
          SizedBox(width: 8.w),
          PoppinsText(
            text: '+$pts',
            fontSize: 14.sp,
            fontWeight: FontWeight.w800,
            color: D667.onTint(context, _gold),
          ),
        ],
      ),
    );
  }

  Widget _rewardsList(ScrollController? scroll) {
    if (_loading) {
      // v440 — encart imbriqué : pas de hauteur infinie (Center planterait
      // dans un parent non-borné). On garde un spinner compact.
      if (widget.embedded) {
        return Padding(
          padding: EdgeInsets.symmetric(vertical: 24.h),
          child: const Center(child: CircularProgressIndicator()),
        );
      }
      return const Center(child: CircularProgressIndicator());
    }
    // 607 (ZOE) — serveur ≥ 607 : page alignée sur le site (_sections607) ;
    // sinon ancien affichage (stats, niveau, collection de PAM, récompenses).
    final children = _cat607 != null ? _sections607(context) : <Widget>[
      _statsRow(context),
      SizedBox(height: 12.h),
      _levelBar(context),
      // 607 (PAM) — mini-peluches : ma collection (3 rôles).
      SizedBox(height: 16.h),
      const PawPlushCollectionSection(),
      ...[
      SizedBox(height: 22.h),
      _sectionTitle(context, 'pawpoints_sub_rewards_title'.tr,
          'pawpoints_sub_rewards_sub'.tr),
      SizedBox(height: 10.h),
      ..._subRewards.map((r) => _subRewardRow(context, r)),
      // v450 — récompenses créées dans l'admin (PawReward). Affichées + échangeables.
      if (_customRewards.isNotEmpty) ...[
        SizedBox(height: 22.h),
        _sectionTitle(context, 'pawpoints_rewards_title'.tr,
            'pawpoints_rewards_sub'.tr),
        SizedBox(height: 10.h),
        ..._customRewards.map((r) => _customRewardRow(context, r)),
      ],
      SizedBox(height: 22.h),
      _sectionTitle(context, 'pawpoints_levels_title'.tr,
          'pawpoints_levels_sub'.tr),
      SizedBox(height: 10.h),
      ..._levels.map((l) => _levelCard(context, l)),
      SizedBox(height: 22.h),
      if (_earn.isNotEmpty) ...[
        _sectionTitle(context, 'pawpoints_how_to_earn'.tr, ''),
        SizedBox(height: 10.h),
        ..._earn.map((e) => _earnRow(context, e)),
      ],
      ],
    ];
    // v440 — encart boutique PawSpot : Column non-scrollable (le parent
    // SingleChildScrollView gère le scroll).
    if (widget.embedded) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: children,
      );
    }
    return ListView(
      controller: scroll,
      // v569 — en feuille modale, Flutter ne protège jamais le bas : la
      // dernière ligne du barème finissait sous la barre système.
      padding: EdgeInsets.fromLTRB(
          16.w, 4.h, 16.w, 28.h + (widget.inTab ? 0 : appBottomInset(context))),
      children: children,
    );
  }

  @override
  Widget build(BuildContext context) {
    // v420 — Daniel : "à droite de Europe, un onglet Récompenses avec tout
    // listé". inTab=true → on rend la liste directement (pas de bottom sheet).
    // v440 — embedded=true → encart imbriqué dans la boutique PawSpot (Column).
    if (widget.inTab || widget.embedded) {
      return _rewardsList(null);
    }
    return DraggableScrollableSheet(
      initialChildSize: 0.92,
      minChildSize: 0.5,
      maxChildSize: 0.95,
      expand: false,
      builder: (context, scroll) => Container(
        decoration: BoxDecoration(
          color: D667.page(context),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
        ),
        child: Column(
          children: [
            SizedBox(height: 10.h),
            Container(
              width: 42.w,
              height: 4.h,
              decoration: BoxDecoration(
                color: AppColors.textSecondary(context).withValues(alpha: 0.4),
                borderRadius: BorderRadius.circular(4.r),
              ),
            ),
            SizedBox(height: 10.h),
            Expanded(child: _rewardsList(scroll)),
          ],
        ),
      ),
    );
  }

  Widget _sectionTitle(BuildContext context, String title, String sub) {
    // 667 — titre de section des accueils (Poppins 21).
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, top: 6),
          child: Text(title, style: T661.title(context, 21)),
        ),
        if (sub.isNotEmpty) ...[
          SizedBox(height: 2.h),
          InterText(text: sub, fontSize: 12.sp, color: AppColors.textSecondary(context)),
        ],
      ],
    );
  }

  Widget _statsRow(BuildContext context) {
    Widget card(String emoji, String value, String label, {bool accent = false}) {
      return Expanded(
        child: Container(
          margin: EdgeInsets.symmetric(horizontal: 3.w),
          padding: EdgeInsets.symmetric(vertical: 12.h, horizontal: 6.w),
          decoration: BoxDecoration(
            color: D667.card(context),
            borderRadius: BorderRadius.circular(D667.rInfo + 6),
            border: accent
                ? Border.all(color: _gold.withValues(alpha: 0.5), width: 1.2)
                : null,
            boxShadow: D667.cardShadow(context, _gold),
          ),
          child: Column(
            children: [
              EmojiIcon657(emoji, size: 20.sp, color: _gold),
              SizedBox(height: 4.h),
              PoppinsText(
                text: value,
                fontSize: 16.sp,
                fontWeight: FontWeight.w800,
                color: accent ? D667.onTint(context, _gold) : AppColors.textPrimary(context),
              ),
              SizedBox(height: 2.h),
              InterText(
                text: label,
                fontSize: 9.sp,
                color: AppColors.textSecondary(context),
                textAlign: TextAlign.center,
                maxLines: 2,
              ),
            ],
          ),
        ),
      );
    }

    final levelLabel = _level != null ? (_level!['label'] ?? '').toString() : '—';
    return Row(
      children: [
        card('\u{1F6A9}', '$_contributions', 'pawpoints_stat_contributions'.tr),
        card('\u{2764}', '$_spotsLiked', 'pawpoints_stat_liked'.tr),
        card('\u{1F3C5}', levelLabel, 'pawpoints_stat_level'.tr, accent: true),
        card('\u{1FA99}', '$_spendable', 'pawpoints_stat_points'.tr, accent: true),
      ],
    );
  }

  Widget _levelBar(BuildContext context) {
    final prevMin = _level != null ? ((_level!['min'] as num?)?.toInt() ?? 0) : 0;
    final nextMin =
        _nextLevel != null ? ((_nextLevel!['min'] as num?)?.toInt() ?? prevMin) : prevMin;
    final hasNext = _nextLevel != null;
    final span = (nextMin - prevMin);
    final frac = hasNext && span > 0
        ? ((_lifetime - prevMin) / span).clamp(0.0, 1.0)
        : 1.0;
    return Container(
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 6),
        boxShadow: D667.cardShadow(context, _gold),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: InterText(
                  text: hasNext
                      ? 'pawpoints_to_next'.trParams({
                          'pts': '${(nextMin - _lifetime).clamp(0, nextMin)}',
                          'level': (_nextLevel!['label'] ?? '').toString(),
                        })
                      : 'pawpoints_max_level'.tr,
                  fontSize: 12.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                ),
              ),
              InterText(
                text: hasNext ? '$_lifetime / $nextMin' : '$_lifetime',
                fontSize: 11.sp,
                color: AppColors.textSecondary(context),
              ),
            ],
          ),
          SizedBox(height: 8.h),
          ClipRRect(
            borderRadius: BorderRadius.circular(6.r),
            child: LinearProgressIndicator(
              value: frac,
              minHeight: 10.h,
              backgroundColor: AppColors.softTint(AppColors.textSecondary(context), 0.15),
              valueColor: const AlwaysStoppedAnimation(_gold),
            ),
          ),
          if (_bonusPct > 0) ...[
            SizedBox(height: 8.h),
            InterText(
              text: 'pawpoints_bonus_active'.trParams({'pct': '$_bonusPct'}),
              fontSize: 11.sp,
              fontWeight: FontWeight.w600,
              color: D667.onTint(context, _gold),
            ),
          ],
        ],
      ),
    );
  }

  Widget _subRewardRow(BuildContext context, Map<String, dynamic> r) {
    final id = (r['id'] ?? '').toString();
    final cost = (r['cost'] as num?)?.toInt() ?? 0;
    final tier = (r['tier'] as num?)?.toInt() ?? 1;
    final kind = (r['kind'] ?? '').toString();
    final percent = (r['percent'] as num?)?.toInt() ?? 0;
    final days = (r['days'] as num?)?.toInt() ?? 0;
    final target = (r['target'] ?? '').toString();
    final claimed = _claimed.contains(id);
    final affordable = _spendable >= cost;
    final busy = _busyId == id;
    final value = kind == 'discount'
        ? '-$percent%'
        : (days >= 90 ? 'pawpoints_3m_free'.tr : 'pawpoints_1m_free'.tr);
    final free = kind == 'free_month';

    return Container(
      margin: EdgeInsets.only(bottom: 8.h),
      padding: EdgeInsets.all(10.w),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 6),
        boxShadow: D667.cardShadow(context, _gold),
      ),
      child: Row(
        children: [
          Container(
            width: 42.w,
            height: 42.w,
            decoration: BoxDecoration(
              color: AppColors.softTint(_gold, 0.12),
              shape: BoxShape.circle,
            ),
            child: Center(
              child: EmojiIcon657(_tierIcon[tier],
                  size: 22.sp, color: _gold, fallback: Icons.paid_rounded),
            ),
          ),
          SizedBox(width: 8.w),
          // v443 — Daniel : « valable un mois » s'affichait À LA VERTICALE
          // (une lettre par ligne) dans la boutique PawSpot. CAUSE : encart
          // récompenses imbriqué dans une carte étroite (double padding 16+16)
          // → trop d'enfants à largeur fixe dans la Row ; le badge de valeur
          // (« 1 mois GRATUIT » / « 3 mois GRATUITS ») et la colonne libellé
          // se faisaient écraser à ~0px et se repliaient caractère par
          // caractère. FIX : la colonne points devient Flexible (plus de
          // largeur fixe 64), le badge passe en maxLines:1 + ellipsis et est
          // enveloppé dans Flexible pour qu'il cède de l'espace au lieu de
          // déborder/écraser. Le texte se lit désormais normalement sur une
          // ligne.
          Flexible(
            flex: 0,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                PoppinsText(
                  text: '$cost',
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary(context),
                ),
                InterText(text: 'pts', fontSize: 9.sp, color: AppColors.textSecondary(context)),
              ],
            ),
          ),
          SizedBox(width: 8.w),
          Flexible(
            child: Container(
              padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 6.h),
              decoration: BoxDecoration(
                color: free ? D667.pawfollow.onTint : D667.tint(context, _gold),
                borderRadius: BorderRadius.circular(10.r),
              ),
              child: OneLine657(child: InterText(
                text: value,
                fontSize: 11.sp,
                fontWeight: FontWeight.w800,
                color: free ? Colors.white : D667.onTint(context, _gold),
                maxLines: 1,
              )),
            ),
          ),
          SizedBox(width: 8.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InterText(
                  text: target,
                  fontSize: 11.sp,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary(context),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                OneLine657(child: InterText(
                  text: 'pawpoints_once'.tr,
                  fontSize: 9.sp,
                  color: AppColors.textSecondary(context),
                  maxLines: 1,
                )),
              ],
            ),
          ),
          SizedBox(width: 6.w),
          SizedBox(
            height: 30.h,
            child: ElevatedButton(
              onPressed: (claimed || !affordable || busy) ? null : () => _redeem(r),
              style: ElevatedButton.styleFrom(
                backgroundColor: D667.amber.main,
                disabledBackgroundColor: AppColors.textSecondary(context).withValues(alpha: 0.3),
                padding: EdgeInsets.symmetric(horizontal: 10.w),
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8.r)),
              ),
              child: busy
                  ? SizedBox(
                      width: 14.w,
                      height: 14.w,
                      child: const CircularProgressIndicator(
                          strokeWidth: 2, color: Colors.white))
                  : InterText(
                      text: claimed
                          ? 'pawpoints_used'.tr
                          : affordable
                              ? 'pawpoints_redeem'.tr
                              : 'pawpoints_locked'.tr,
                      fontSize: 10.sp,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                    ),
            ),
          ),
        ],
      ),
    );
  }

  // v450 — ligne récompense admin custom (PawReward). Même style que les
  // récompenses abonnement ; échange via le même POST /pawpoints/redeem/:id
  // (id = ObjectId). soldOut → bouton désactivé.
  Widget _customRewardRow(BuildContext context, Map<String, dynamic> r) {
    final cost = (r['cost'] as num?)?.toInt() ?? 0;
    final icon = (r['icon'] ?? '').toString();
    final title = (r['title'] ?? '').toString();
    final valueLabel = (r['valueLabel'] ?? '').toString();
    final soldOut = r['soldOut'] == true;
    final affordable = _spendable >= cost;
    final busy = _busyId == (r['id'] ?? '').toString();
    return Container(
      margin: EdgeInsets.only(bottom: 8.h),
      padding: EdgeInsets.all(10.w),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 6),
        boxShadow: D667.cardShadow(context, _gold),
      ),
      child: Row(
        children: [
          Container(
            width: 42.w,
            height: 42.w,
            decoration: BoxDecoration(
              color: AppColors.softTint(_gold, 0.12),
              shape: BoxShape.circle,
            ),
            child: Center(child: EmojiIcon657(icon, size: 21.sp, color: _gold, fallback: Icons.card_giftcard_rounded)),
          ),
          SizedBox(width: 8.w),
          Flexible(
            flex: 0,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                PoppinsText(
                  text: '$cost',
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary(context),
                ),
                InterText(text: 'pts', fontSize: 9.sp, color: AppColors.textSecondary(context)),
              ],
            ),
          ),
          SizedBox(width: 8.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                OneLine657(child: InterText(
                  text: title,
                  fontSize: 11.sp,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary(context),
                  maxLines: 1,
                )),
                if (valueLabel.isNotEmpty)
                  OneLine657(child: InterText(
                    text: valueLabel,
                    fontSize: 9.sp,
                    color: AppColors.textSecondary(context),
                    maxLines: 1,
                  )),
              ],
            ),
          ),
          SizedBox(width: 6.w),
          SizedBox(
            height: 30.h,
            child: ElevatedButton(
              onPressed: (soldOut || !affordable || busy) ? null : () => _redeem(r),
              style: ElevatedButton.styleFrom(
                backgroundColor: D667.amber.main,
                disabledBackgroundColor: AppColors.textSecondary(context).withValues(alpha: 0.3),
                padding: EdgeInsets.symmetric(horizontal: 10.w),
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8.r)),
              ),
              child: busy
                  ? SizedBox(
                      width: 14.w,
                      height: 14.w,
                      child: const CircularProgressIndicator(
                          strokeWidth: 2, color: Colors.white))
                  : InterText(
                      text: soldOut
                          ? 'pawpoints_sold_out'.tr
                          : affordable
                              ? 'pawpoints_redeem'.tr
                              : 'pawpoints_locked'.tr,
                      fontSize: 10.sp,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                    ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _levelCard(BuildContext context, Map<String, dynamic> l) {
    final color = _hex((l['color'] as String?));
    final reached = _lifetime >= ((l['min'] as num?)?.toInt() ?? 0);
    final perks = (l['perks'] as List? ?? []).map((e) => e.toString()).toList();
    return Container(
      margin: EdgeInsets.only(bottom: 8.h),
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 6),
        border: reached ? Border.all(color: color.withValues(alpha: 0.5), width: 1.2) : null,
        boxShadow: D667.cardShadow(context, _gold),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 42.w,
            height: 42.w,
            decoration: BoxDecoration(
              color: AppColors.softTint(color, 0.15),
              borderRadius: BorderRadius.circular(12.r),
            ),
            child: Center(
              child: EmojiIcon657(l['emoji']?.toString(),
                  size: 22.sp, color: _gold, fallback: Icons.pets_rounded),
            ),
          ),
          SizedBox(width: 12.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: PoppinsText(
                        text: '${l['index']}. ${l['label']}',
                        fontSize: 13.sp,
                        fontWeight: FontWeight.w800,
                        color: color,
                      ),
                    ),
                    if (reached)
                      Icon(Icons.check_circle, color: color, size: 16.sp),
                  ],
                ),
                InterText(
                  text: '${l['min']} pts',
                  fontSize: 10.sp,
                  color: AppColors.textSecondary(context),
                ),
                SizedBox(height: 4.h),
                ...((l['perkLabels'] is List
                        ? (l['perkLabels'] as List).map((e) => e.toString()).where((e) => e.isNotEmpty)
                        : perks.map(_perkLabel)))
                    .map((p) => Padding(
                      padding: EdgeInsets.only(top: 2.h),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          InterText(text: '✓ ', fontSize: 11.sp, color: color),
                          Expanded(
                            child: InterText(
                              text: p,
                              fontSize: 11.sp,
                              color: AppColors.textPrimary(context),
                            ),
                          ),
                        ],
                      ),
                    )),
              ],
            ),
          ),
        ],
      ),
    );
  }


  Widget _earnRow(BuildContext context, Map<String, dynamic> r) {
    final icon = (r['icon'] ?? '').toString();
    // v527 — retour Jose (R3-10) : le backend envoie le label en FRANÇAIS.
    // On traduit côté app via la `key` de la règle (pawpoints_earn_<key>),
    // avec fallback sur le label serveur si la clé i18n n'existe pas.
    final ruleKey = (r['key'] ?? '').toString();
    final i18nKey = 'pawpoints_earn_$ruleKey';
    final translated = i18nKey.tr;
    final label = (ruleKey.isNotEmpty && translated != i18nKey)
        ? translated
        : (r['label'] ?? '').toString();
    final pts = (r['points'] as num?)?.toInt() ?? 0;
    return Padding(
      padding: EdgeInsets.only(bottom: 6.h),
      child: Row(
        children: [
          EmojiIcon657(icon, size: 17.sp, color: _gold, fallback: Icons.add_rounded),
          SizedBox(width: 10.w),
          Expanded(
            child: InterText(
              text: label,
              fontSize: 13.sp,
              color: AppColors.textPrimary(context),
            ),
          ),
          PoppinsText(
            text: '+$pts',
            fontSize: 14.sp,
            fontWeight: FontWeight.w800,
            color: D667.onTint(context, _gold),
          ),
        ],
      ),
    );
  }
}

/// Une liste de classement pour un scope donné (city | country | europe).
class _LeaderboardList extends StatefulWidget {
  const _LeaderboardList({required this.scope});

  final String scope;

  @override
  State<_LeaderboardList> createState() => _LeaderboardListState();
}

class _LeaderboardListState extends State<_LeaderboardList>
    with AutomaticKeepAliveClientMixin {
  static const Color _gold = Color(0xFFE28800);

  bool _loading = true;
  List<Map<String, dynamic>> _rows = const [];
  Map<String, dynamic>? _me611; // 611 (I) — ma ligne, toujours

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final data = await Get.find<ApiClient>().get(
        '/pawspots/leaderboard',
        queryParameters: {'scope': widget.scope},
        requiresAuth: true,
      );
      if (!mounted) return;
      final list = (data is Map ? data['leaderboard'] : null) as List? ?? [];
      final me = data is Map && data['me'] is Map ? Map<String, dynamic>.from(data['me'] as Map) : null;
      _me611 = me;
      setState(() => _rows = list
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList());
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'pawspot_leaderboard_screen', error: e, stack: st);
      // Best-effort : liste vide en cas d'erreur.
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    final Widget list = _buildList611(context);
    if (_me611 == null) return list;
    // 611 (I) — « Je suis OÙ ? » : ma ligne épinglée au-dessus de la liste.
    return Column(
      children: [
        PawLeaderboardMeRow611(me: _me611!),
        Expanded(child: list),
      ],
    );
  }

  Widget _buildList611(BuildContext context) {
    if (_rows.isEmpty) {
      return RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            SizedBox(height: 64.h),
            // v546 — design : l'état vide affichait un simple « — » sous un
            // trophée gris. On explique ce qu'est le classement et comment
            // y entrer, pour transformer un écran mort en invitation à agir.
            Center(
              child: Container(
                width: 88.w,
                height: 88.w,
                decoration: BoxDecoration(
                  color: AppColors.softTint(_gold, 0.12),
                  shape: BoxShape.circle,
                ),
                child: Icon(Icons.emoji_events_rounded,
                    size: 42.sp, color: _gold),
              ),
            ),
            SizedBox(height: 16.h),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: 32.w),
              child: PoppinsText(
                text: 'leaderboard_empty_title'.tr,
                fontSize: 17.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
                textAlign: TextAlign.center,
              ),
            ),
            SizedBox(height: 8.h),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: 36.w),
              child: PoppinsText(
                text: 'leaderboard_empty_subtitle'.tr,
                fontSize: 13.sp,
                fontWeight: FontWeight.w500,
                color: AppColors.textSecondary(context),
                textAlign: TextAlign.center,
                maxLines: 4,
              ),
            ),
          ],
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.builder(
        physics: const AlwaysScrollableScrollPhysics(),
        // v569 — dernière ligne du classement au-dessus de la barre système.
        padding:
            EdgeInsets.fromLTRB(16.w, 4.h, 16.w, 24.h + appBottomInset(context)),
        itemCount: _rows.length,
        itemBuilder: (context, index) => _buildRow(context, index, _rows[index]),
      ),
    );
  }

  Widget _buildRow(BuildContext context, int index, Map<String, dynamic> row) {
    final rank = index + 1;
    final name = (row['name'] ?? '').toString();
    final avatar = (row['avatar'] ?? '').toString();
    final points = (row['points'] as num?)?.toInt() ?? 0;
    final goldFrame = row['goldFrame'] == true;

    return Container(
      margin: EdgeInsets.only(bottom: 8.h),
      padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 6),
        boxShadow: D667.cardShadow(context, _gold),
        border: rank <= 3
            ? Border.all(color: _gold.withValues(alpha: 0.4), width: 1.2)
            : null,
      ),
      child: Row(
        children: [
          // Rang : médailles pour le podium, numéro sinon.
          SizedBox(
            width: 32.w,
            child: rank <= 3
                ? EmojiIcon657(
                    rank == 1
                        ? '\u{1F947}'
                        : rank == 2
                            ? '\u{1F948}'
                            : '\u{1F949}',
                    size: 24.sp,
                  )
                : PoppinsText(
                    text: '$rank',
                    fontSize: 14.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textSecondary(context),
                    textAlign: TextAlign.center,
                  ),
          ),
          SizedBox(width: 8.w),
          // Avatar — ANNEAU DORÉ si la récompense gold_frame est active.
          Container(
            padding: EdgeInsets.all(goldFrame ? 2.w : 0),
            decoration: goldFrame
                ? const BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: [Color(0xFFE28800), Color(0xFFF09300)],
                    ),
                  )
                : null,
            child: ClipOval(
              child: avatar.startsWith('http')
                  ? CachedNetworkImage(
                      imageUrl: avatar,
                      width: 40.w,
                      height: 40.w,
                      memCacheWidth: 120,
                      fit: BoxFit.cover,
                      errorWidget: (_, __, ___) => _avatarFallback(),
                      placeholder: (_, __) => _avatarFallback(),
                    )
                  : _avatarFallback(),
            ),
          ),
          SizedBox(width: 10.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                InterText(
                  text: name,
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary(context),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                // v23.1.365 — Daniel : "dans Pays/Europe rien n'apparaît,
                // juste les points". Le pays (dérivé de l'indicatif tél. à
                // l'inscription) + la ville sous le nom : 🇪🇸 España · Madrid.
                Builder(builder: (context) {
                  final flag = (row['countryFlag'] as String?) ?? '';
                  final country = (row['countryName'] as String?) ?? '';
                  final city = (row['city'] as String?) ?? '';
                  final parts = <String>[
                    if (flag.isNotEmpty || country.isNotEmpty)
                      '$flag $country'.trim(),
                    if (city.isNotEmpty) city,
                  ];
                  if (parts.isEmpty) return const SizedBox.shrink();
                  return OneLine657(child: InterText(
                    text: parts.join(' · '),
                    fontSize: 11.sp,
                    color: AppColors.textSecondary(context),
                    maxLines: 1,
                  ));
                }),
              ],
            ),
          ),
          // 618 — pins podium / 1er Ambassadeur (champ absent = rien).
          if (PawPins618.fromJson(row['pins']) != null) ...[
            SizedBox(width: 6.w),
            PawPinsRow618(pins: PawPins618.fromJson(row['pins'])!, compact: true),
          ],
          // 611 — le RANG (Découvreur → Légende) remplace les 7 anciens badges.
          if (PawRank611.fromJson(row['rank']) != null) ...[
            SizedBox(width: 6.w),
            PawRankPill611(rank: PawRank611.fromJson(row['rank'])!, compact: true),
          ],
          SizedBox(width: 8.w),
          PoppinsText(
            text: '$points',
            fontSize: 15.sp,
            fontWeight: FontWeight.w800,
            color: D667.onTint(context, _gold),
          ),
          SizedBox(width: 3.w),
          InterText(
            text: 'pts',
            fontSize: 10.sp,
            color: AppColors.textSecondary(context),
          ),
        ],
      ),
    );
  }

  Widget _avatarFallback() {
    return Container(
      width: 40.w,
      height: 40.w,
      color: AppColors.textSecondary(context).withValues(alpha: 0.2),
      child: Icon(Icons.person, size: 22.sp, color: AppColors.textSecondary(context)),
    );
  }
}


/// 667 (lot A) — mêmes 4 onglets, même ordre, même contrôleur ; la pastille
/// or est dessinée par l'onglet choisi.
class _GoldTabs667 extends StatelessWidget implements PreferredSizeWidget {
  const _GoldTabs667();

  static const Color _gold = Color(0xFFE28800);
  static const Color _goldLight = Color(0xFFF09300);

  @override
  Size get preferredSize => const Size.fromHeight(kTextTabBarHeight);

  @override
  Widget build(BuildContext context) {
    final TabController ctl = DefaultTabController.of(context);
    Widget tab(int i, Widget child) => AnimatedBuilder(
          animation: ctl.animation!,
          builder: (context, _) {
            final bool on = (ctl.animation!.value - i).abs() < 0.5;
            return Tab(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 7),
                decoration: on
                    ? BoxDecoration(
                        gradient: const LinearGradient(colors: <Color>[_goldLight, _gold]),
                        borderRadius: BorderRadius.circular(20),
                        boxShadow: <BoxShadow>[
                          BoxShadow(color: _gold.withValues(alpha: 0.28), blurRadius: 10, offset: const Offset(0, 4)),
                        ],
                      )
                    : null,
                child: IconTheme.merge(
                  data: IconThemeData(color: on ? D667.inkLight : D667.soft(context)),
                  child: DefaultTextStyle.merge(
                    style: TextStyle(
                      color: on ? D667.inkLight : D667.soft(context),
                      fontWeight: on ? FontWeight.w700 : FontWeight.w600,
                    ),
                    child: child,
                  ),
                ),
              ),
            );
          },
        );
    return TabBar(
      isScrollable: true,
      tabAlignment: TabAlignment.center,
      dividerColor: Colors.transparent,
      indicator: const BoxDecoration(),
      splashBorderRadius: BorderRadius.circular(20),
      labelPadding: const EdgeInsets.symmetric(horizontal: 2),
      labelStyle: TextStyle(fontSize: 13.sp, fontWeight: FontWeight.w700),
      unselectedLabelStyle: TextStyle(fontSize: 13.sp, fontWeight: FontWeight.w600),
      tabs: [
        tab(0, Text('pawspot_lb_city'.tr)),
        tab(1, Text('pawspot_lb_country'.tr)),
        tab(2, Text('pawspot_lb_europe'.tr)),
        // v420 — onglet Récompenses à droite de Europe (Daniel).
        // 657 — icône du kit à la place de l'émoji.
        tab(
          3,
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.card_giftcard_rounded, size: 16),
              const SizedBox(width: 5),
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text('pawpoints_rewards_title'.tr, maxLines: 1),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
