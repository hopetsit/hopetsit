// 667 (PAM, 17/12/2026) — ACCUEIL DE LA BOUTIQUE et MES ABONNEMENTS
// (maquettes « shop » et « subs », Boutique V4 de Daniel, 16/12).
//
// Une porte d'entrée : mes accès en cours, les quatre offres avec leur vrai
// prix, mon code, puis parrainage, PawPoints et conditions. Chaque offre ouvre
// son écran d'achat d'avant (`CoinShopScreen`) : prix, droits et achats Apple /
// Google inchangés.
import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:hopetsit/controllers/subscription_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/services/apple_iap_service.dart';
import 'package:hopetsit/utils/access667.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/ios_store_rules606.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart' show dz667;
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/boost/pawspot_leaderboard_screen.dart';
import 'package:hopetsit/views/boost/widgets/offer667.dart';
import 'package:hopetsit/views/boost/widgets/shop_ui_kit.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/profile/my_referrals_screen.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/active_benefits_row.dart';
import 'package:hopetsit/widgets/promo_code_sheet.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Le premier prix de chaque offre, dans la devise du compte : prix Apple sur
/// iPhone, sinon celui du serveur. Pas de réponse = pas de prix affiché.
class ShopPrices667 {
  ShopPrices667._();

  static Future<Map<Offer667, String>> load() async {
    final Map<Offer667, String> out = <Offer667, String>{};
    final SubscriptionController subs = Get.isRegistered<SubscriptionController>()
        ? Get.find<SubscriptionController>()
        : Get.put(SubscriptionController());
    final String cur = subs.currency.value;
    String line(String price, int days) =>
        dz667('b_for').replaceAll('@price', price).replaceAll('@period', shopPeriodLabel(days));
    String? apple(String? id) => Platform.isIOS ? AppleIapService.priceLabel(id) : null;

    try {
      if (subs.plans.isEmpty) await subs.loadPlans();
      for (final (Offer667 o, String plan) in const <(Offer667, String)>[
        (Offer667.premium, 'premium_monthly'),
        (Offer667.follow, 'monthly'),
      ]) {
        final p = subs.planById(plan);
        final String? a = apple(AppleIapService.productForSubscriptionPlan(plan));
        if (a != null || p != null) {
          out[o] = line(a ?? CurrencyHelper.format(p!.currency, p.amount), p?.intervalDays ?? 30);
        }
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'shop_home667', error: e, stack: st);
    }
    if (!Get.isRegistered<ApiClient>()) return out;
    final ApiClient api = Get.find<ApiClient>();
    try {
      final dynamic d = await api.get('/pawspots/plans', queryParameters: <String, String>{'currency': cur});
      final dynamic m = ((d is Map ? d['plans'] as List? : null) ?? const <dynamic>[])
          .firstWhereOrNull((dynamic p) => p is Map && p['plan'] == 'monthly' && p['amount'] is num);
      final String? a = apple(AppleIapService.productForPawSpotPlan('monthly'));
      if (a != null || m != null) {
        out[Offer667.spot] = line(
            a ?? CurrencyHelper.format((m['currency'] ?? 'EUR').toString(), (m['amount'] as num).toDouble()), 30);
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'shop_home667', error: e, stack: st);
    }
    try {
      final dynamic d = await api.get('/boost/packages', queryParameters: <String, String>{'currency': cur});
      final dynamic m = ((d is Map ? d['packages'] as List? : null) ?? const <dynamic>[])
          .firstWhereOrNull((dynamic p) => p is Map && p['tier'] == 'bronze' && p['amount'] is num);
      final String? a = apple(AppleIapService.productForBoostTier('bronze'));
      if (a != null || m != null) {
        final int days = m == null ? 3 : ((m['days'] as num?)?.toInt() ?? 3);
        out[Offer667.boost] = line(
            a ?? CurrencyHelper.format((m['currency'] ?? 'EUR').toString(), (m['amount'] as num).toDouble()), days);
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'shop_home667', error: e, stack: st);
    }
    return out;
  }
}

class ShopHome667 extends StatefulWidget {
  const ShopHome667({super.key});

  @override
  State<ShopHome667> createState() => _ShopHome667State();
}

class _ShopHome667State extends State<ShopHome667> {
  Map<Offer667, String> _prices = const <Offer667, String>{};
  Color get _accent => AppColors.activeRoleAccent();

  @override
  void initState() {
    super.initState();
    AppleIapService.init();
    ActiveBenefitsRow.refreshBoostState();
    _load();
  }

  Future<void> _load() async {
    final Map<Offer667, String> p = await ShopPrices667.load();
    if (mounted) setState(() => _prices = p);
  }

  Future<void> _open(Offer667 o) async {
    await Get.to(() => CoinShopScreen(initialTab: o.index));
    // Un achat a pu changer mes accès.
    ActiveBenefitsRow.refreshBoostState();
  }

  Widget _offer(Offer667 o, {bool compact = true}) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: OfferBanner667(
          key: ValueKey<String>('shop667_${o.name}'),
          offer: o,
          compact: compact,
          chip: _prices[o] ?? dz667('b_see'),
          onTap: () => _open(o),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final Color accent = _accent;
    return ProfileSubPageScaffold(
      title: dz667('b_title'),
      accent: accent,
      body: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
        Obx(() {
          final String line = accessLine667(accesses667(ActiveBenefitsRow.sessionBenefits));
          return ProfileGroupCard(children: <Widget>[
            ProfileRow(
              key: const ValueKey<String>('shop667_subs'),
              icon: Icons.calendar_month_rounded,
              color: accent,
              title: dz667('b_subs'),
              subtitle: line.isEmpty ? dz667('b_none') : line,
              onTap: () => Get.to(() => const MySubscriptions667Screen()),
            ),
          ]);
        }),
        const SizedBox(height: 6),
        _offer(Offer667.premium, compact: false),
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 6, 0, 4),
          child: Row(children: <Widget>[
            Expanded(
              child: Text(dz667('b_carte'), style: pop667(size: 17, color: D667.ink(context))),
            ),
            // 606 — masqué sur iPhone (refus Apple 3.1.1 : codes maison).
            if (houseCodesAllowed())
              Link661(
                key: const ValueKey<String>('shop667_code'),
                label: dz667('b_code'),
                color: D667.accent(context, accent),
                onTap: () async {
                  await showPromoCodeSheet(context, accent: accent);
                  ActiveBenefitsRow.refreshBoostState();
                },
              ),
          ]),
        ),
        _offer(Offer667.follow),
        _offer(Offer667.spot),
        _offer(Offer667.boost),
        const SizedBox(height: 4),
        ProfileGroupCard(children: <Widget>[
          ProfileRow(
            icon: Icons.emoji_events_outlined,
            color: accent,
            title: 'pawspot_profile_tile'.tr,
            subtitle: 'pawspot_profile_tile_sub'.tr,
            onTap: () => Get.to(() => const PawspotLeaderboardScreen()),
          ),
          // 607 — parrainage masqué sur iPhone (même règle que les codes).
          if (referralCodesAllowed())
            ProfileRow(
              icon: Icons.card_giftcard_rounded,
              color: accent,
              title: 'referrals_title'.tr,
              subtitle: 'referrals_subtitle'.tr,
              onTap: () => Get.to(() => const MyReferralsScreen()),
            ),
          ProfileRow(
            key: const ValueKey<String>('shop667_rules'),
            icon: Icons.settings_outlined,
            color: accent,
            title: dz667('b_rules'),
            onTap: () => _showRules(context),
          ),
        ]),
      ]),
    );
  }

  /// Gérer mon abonnement (iPhone), restaurer, conditions, confidentialité.
  void _showRules(BuildContext context) {
    final Color accent = _accent;
    void web(String u) => launchUrl(Uri.parse(u), mode: LaunchMode.externalApplication);
    showProfileSheet<void>(
      context,
      builder: (ctx) => SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(mainAxisSize: MainAxisSize.min, children: <Widget>[
          const ProfileSheetHandle(),
          Text(dz667('b_rules'), style: pop667(size: 18, color: D667.ink(ctx))),
          const SizedBox(height: 12),
          ProfileGroupCard(children: <Widget>[
            if (Platform.isIOS)
              ProfileRow(
                icon: Icons.restore_rounded,
                color: accent,
                title: 'iap_restore_button'.tr,
                onTap: () {
                  Navigator.of(ctx).pop();
                  AppleIapService.restorePurchases().then((_) => ActiveBenefitsRow.refreshBoostState());
                },
              ),
            if (Platform.isIOS)
              ProfileRow(
                icon: Icons.event_repeat_rounded,
                color: accent,
                title: dz667('b_subs'),
                onTap: () => web(kAppleManageSubscriptionsUrl),
              ),
            ProfileRow(
              icon: Icons.description_outlined,
              color: accent,
              title: 'iap_terms_link'.tr,
              onTap: () => web(kShopTermsUrl),
            ),
            ProfileRow(
              icon: Icons.verified_user_outlined,
              color: accent,
              title: 'iap_privacy_link'.tr,
              onTap: () => web(kShopPrivacyUrl),
            ),
          ]),
        ]),
      ),
    );
  }
}

/// « Mes abonnements » : chaque accès, son origine (si le serveur la donne), les
/// jours restants et la date de fin.
class MySubscriptions667Screen extends StatelessWidget {
  const MySubscriptions667Screen({super.key});

  @override
  Widget build(BuildContext context) {
    final Color accent = AppColors.activeRoleAccent();
    return ProfileSubPageScaffold(
      title: dz667('b_subs'),
      accent: accent,
      body: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
        Obx(() {
          final List<Access667> all = accesses667(ActiveBenefitsRow.sessionBenefits);
          if (all.isEmpty) {
            return Column(children: <Widget>[
              ProfileEmptyState(
                icon: Icons.calendar_month_rounded,
                title: dz667('b_empty'),
                message: dz667('b_empty_s'),
                accent: accent,
              ),
              const SizedBox(height: 14),
              ProfilePrimaryButton(
                  label: dz667('b_go'), accent: accent, onTap: () => Navigator.of(context).maybePop()),
            ]);
          }
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 4, 4, 2),
                child: Text(dz667('b_active'), style: pop667(size: 21, color: D667.ink(context))),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 0, 4, 12),
                child: Text(dz667('b_active_s'), style: inter667(size: 14, color: D667.soft(context))),
              ),
              for (final Access667 a in all) _AccessCard667(access: a),
            ],
          );
        }),
        const SizedBox(height: 4),
        if (houseCodesAllowed())
          ProfileGroupCard(children: <Widget>[
            ProfileRow(
              icon: Icons.confirmation_number_outlined,
              color: accent,
              title: dz667('b_code'),
              onTap: () async {
                await showPromoCodeSheet(context, accent: accent);
                ActiveBenefitsRow.refreshBoostState();
              },
            ),
          ]),
      ]),
    );
  }
}

class _AccessCard667 extends StatelessWidget {
  const _AccessCard667({required this.access});
  final Access667 access;

  @override
  Widget build(BuildContext context) {
    final OfferLook667 l = OfferLook667.byAccess(access.key);
    final int? n = access.daysLeft;
    final String left = n == null
        ? dz667('b_on')
        : n > 3650
            ? dz667('ac_ever').capitalizeFirst!
            : access.left == 'dz667_ac_last'.tr
                ? dz667('b_last')
                : n == 1
                    ? dz667('b_left1')
                    : dz667('b_left').replaceAll('@n', '$n');
    final DateTime? end = access.endsAt;
    return Container(
      key: ValueKey<String>('subs667_${access.key}'),
      margin: const EdgeInsets.only(bottom: 10),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(22)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
        Expanded(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 13, 14, 14),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
              Row(children: <Widget>[
                Expanded(child: Text(access.name, style: pop667(size: 16, color: D667.ink(context)))),
                if (access.origin.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
                    decoration: BoxDecoration(color: l.fill, borderRadius: BorderRadius.circular(13)),
                    child: Text(dz667('b_${access.origin}'),
                        style: inter667(size: 12.5, weight: FontWeight.w800, color: l.title, height: 1.2)),
                  ),
              ]),
              const SizedBox(height: 6),
              Text(left, style: pop667(size: 20, color: D667.ink(context))),
              if (end != null && (n ?? 0) <= 3650) ...<Widget>[
                const SizedBox(height: 3),
                Text(
                  dz667('b_end').replaceAll(
                      '@date', DateFormat.yMMMd(Get.locale?.languageCode ?? 'en').format(end)),
                  style: inter667(size: 13.5, color: D667.soft(context)),
                ),
              ],
              const SizedBox(height: 10),
              // Trait de couleur de l'offre (décoratif : le serveur ne donne
              // pas la durée de départ, on ne dessine donc pas une fausse jauge).
              Container(
                height: 6,
                width: 64,
                decoration: BoxDecoration(
                    color: access.key == 'premium' && D667.dark(context) ? l.eyebrow : l.action,
                    borderRadius: BorderRadius.circular(3)),
              ),
            ]),
          ),
        ),
      ]),
    );
  }
}
