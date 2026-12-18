import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/shared/availability_calendar_screen.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/widgets/status0912.dart';

/// v565 (lot app-calendar-wallet) — rangée de 2 grandes cartes d'action sous
/// l'en-tête des profils sitter et walker :
///   📅 Mes disponibilités — sous-titre « N jours dispo ce mois » (réel)
///   💼 Portefeuille       — sous-titre solde réel, ou « Configurer l'IBAN »
///                           si aucun IBAN n'est enregistré.
/// Carte blanche, emoji sur carré teinté couleur du rôle, chevron, pression
/// animée. Les 3 lectures (dispos, wallet, IBAN) sont indépendantes et
/// tolérantes : une erreur retombe sur un libellé neutre, jamais sur un crash.
/// Après retour d'une sous-page, les chiffres sont rechargés.
class ProviderQuickActions extends StatefulWidget {
  const ProviderQuickActions({
    super.key,
    required this.role,
    required this.accent,
  });

  /// 'sitter' | 'walker'
  final String role;
  final Color accent;

  @override
  State<ProviderQuickActions> createState() => _ProviderQuickActionsState();
}

class _ProviderQuickActionsState extends State<ProviderQuickActions> {
  final ApiClient _api = Get.isRegistered<ApiClient>()
      ? Get.find<ApiClient>()
      : ApiClient();

  bool _loading = true;
  int? _daysThisMonth;
  double? _balance;
  String _currency = 'EUR';
  bool? _ibanConfigured; // null = inconnu (erreur réseau)

  String get _base => widget.role == 'walker' ? '/walkers' : '/sitters';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (mounted) setState(() => _loading = true);
    await Future.wait<void>([_loadAvailability(), _loadWallet(), _loadIban()]);
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _loadAvailability() async {
    try {
      final resp = await _api.get('$_base/me/availability', requiresAuth: true);
      if (resp is! Map) return;
      final now = DateTime.now();
      final today = DateTime.utc(now.year, now.month, now.day);
      var n = 0;
      for (final e in (resp['availableDates'] as List?) ?? const []) {
        final d = DateTime.tryParse(e.toString());
        if (d == null) continue;
        final u = d.toUtc();
        final k = DateTime.utc(u.year, u.month, u.day);
        if (k.year == now.year && k.month == now.month && !k.isBefore(today)) {
          n++;
        }
      }
      _daysThisMonth = n;
    } catch (e, st) {
      AppLog655.warn(
        'LOAD_FAILED',
        screen: 'provider_quick_actions',
        error: e,
        stack: st,
      );
      _daysThisMonth = null;
    }
  }

  Future<void> _loadWallet() async {
    try {
      final w = await _api.get('/wallet', requiresAuth: true);
      if (w is Map) {
        _balance = (w['balance'] as num?)?.toDouble() ?? 0;
        _currency = (w['currency'] as String?) ?? 'EUR';
      }
    } catch (e, st) {
      AppLog655.warn(
        'LOAD_FAILED',
        screen: 'provider_quick_actions',
        error: e,
        stack: st,
      );
      _balance = null;
    }
  }

  Future<void> _loadIban() async {
    try {
      final r = await _api.get(ApiEndpoints.sitterMeIban, requiresAuth: true);
      if (r is Map) {
        final masked = (r['ibanNumberMasked'] ?? '').toString();
        _ibanConfigured = masked.isNotEmpty;
      }
    } catch (e, st) {
      AppLog655.warn(
        'LOAD_FAILED',
        screen: 'provider_quick_actions',
        error: e,
        stack: st,
      );
      _ibanConfigured = null;
    }
  }

  String get _availabilitySubtitle {
    if (_loading) return '…';
    final n = _daysThisMonth;
    if (n == null) return 'quick_availability_hint'.tr;
    return 'quick_availability_days'.trParams({'n': '$n'});
  }

  String get _walletSubtitle {
    if (_loading) return '…';
    if (_ibanConfigured == false) return 'quick_wallet_iban'.tr;
    final b = _balance;
    if (b == null) return 'quick_wallet_hint'.tr;
    return CurrencyHelper.format(_currency, b);
  }

  void _openCalendar() {
    Get.to(
      () => AvailabilityCalendarScreen(role: widget.role),
    )?.then((_) => _load());
  }

  void _openWallet() {
    Get.to(() => WalletScreen(accent: widget.accent))?.then((_) => _load());
  }

  @override
  Widget build(BuildContext context) {
    // 656 (PAM, vu sur iPhone SE en allemand : débordement de 7,9 px) — plus
    // de hauteur fixe : les 2 cartes prennent la hauteur de la plus haute
    // (132 au moins, comme avant) et restent alignées.
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: _QuickActionCard(
              icon: Icons.calendar_month_rounded,
              title: 'quick_availability_title'.tr,
              subtitle: _availabilitySubtitle,
              accent: widget.accent,
              highlight: false,
              onTap: _openCalendar,
            ),
          ),
          SizedBox(width: 12.w),
          Expanded(
            child: _QuickActionCard(
              icon: Icons.account_balance_wallet_rounded,
              title: 'quick_wallet_title'.tr,
              subtitle: _walletSubtitle,
              accent: widget.accent,
              // IBAN manquant → sous-titre mis en avant (ambre) pour attirer l'œil.
              highlight: !_loading && _ibanConfigured == false,
              onTap: _openWallet,
            ),
          ),
        ],
      ),
    );
  }
}

/// Carte d'action : emoji sur carré teinté, titre, sous-titre, chevron.
/// Hauteur FIXE (les 2 cartes restent alignées sans `stretch`/`IntrinsicHeight`),
/// textes en ellipse → aucun débordement quelle que soit la langue.
class _QuickActionCard extends StatefulWidget {
  const _QuickActionCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.accent,
    required this.highlight,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final Color accent;
  final bool highlight;
  final VoidCallback onTap;

  @override
  State<_QuickActionCard> createState() => _QuickActionCardState();
}

class _QuickActionCardState extends State<_QuickActionCard> {
  bool _pressed = false;

  void _set(bool v) {
    if (_pressed != v && mounted) setState(() => _pressed = v);
  }

  @override
  Widget build(BuildContext context) {
    final accent = widget.accent;
    // 667 : ambre foncé du kit (E28800 sur la carte = 2,60).
    final Color amber = D667.onTint(context, D667.amber.main);
    return GestureDetector(
      onTapDown: (_) => _set(true),
      onTapUp: (_) => _set(false),
      onTapCancel: () => _set(false),
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: _pressed ? 0.96 : 1.0,
        duration: const Duration(milliseconds: 110),
        curve: Curves.easeOut,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 110),
          // 650f (30/11/2026 — ZOE, vu à l'écran en allemand) — « 0 Tage
          // verfügbar diese… » : le sous-titre passe sur 2 lignes et la carte
          // grandit d'autant ; plus aucune coupe dans les 9 langues à 320 px.
          constraints: BoxConstraints(minHeight: 132.h),
          padding: EdgeInsets.fromLTRB(14.w, 12.h, 10.w, 12.h),
          decoration: BoxDecoration(
            color: G662.surface(context),
            borderRadius: BorderRadius.circular(20.r),
            border: Border.all(
              color: _pressed ? D667.accent(context, accent) : D667.line(context, accent),
              width: 1.1,
            ),
            boxShadow: _pressed ? null : AppColors.cardShadow(context),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 40.w,
                    height: 40.w,
                    decoration: BoxDecoration(
                      color: D667.tint(context, accent),
                      borderRadius: BorderRadius.circular(12.r),
                    ),
                    alignment: Alignment.center,
                    // 657 — icône du kit à la couleur du rôle (plus d'émoji).
                    child: Icon(widget.icon, size: 22.sp, color: D667.onTint(context, accent)),
                  ),
                  const Spacer(),
                  Icon(Icons.chevron_right_rounded, size: 22.sp, color: D667.accent(context, accent)),
                ],
              ),
              SizedBox(height: 8.h),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    // 650f — titre long (« Meine Verfügbarkeit ») : réduit
                    // pour tenir sur sa ligne, jamais coupé.
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: PoppinsText(
                        text: widget.title,
                        fontSize: 13.5.sp,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary(context),
                        maxLines: 1,
                      ),
                    ),
                    SizedBox(height: 2.h),
                    InterText(
                      text: widget.subtitle,
                      fontSize: 11.5.sp,
                      fontWeight: widget.highlight
                          ? FontWeight.w700
                          : FontWeight.w500,
                      color: widget.highlight
                          ? amber
                          : G662.soft(context),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
