import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/service_type_translator.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/boost/coin_shop_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/pet_owner/payments/saved_cards_screen.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show IconTile667;
import 'package:hopetsit/views/pet_sitter/profile/iban_setup_screen.dart';
import 'package:hopetsit/views/pet_sitter/payment/payment_management_screen.dart';
import 'package:intl/intl.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/wallet/billing_mandate_consent.dart';
import 'package:hopetsit/views/wallet/my_earnings_screen.dart';
import 'package:hopetsit/widgets/maquette676m.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Mon portefeuille — v19.0.
///
/// Écran Vinted-style pour sitter+walker :
///   1. Carte solde en haut (gradient couleur rôle)
///   2. Boutons "Retirer" (IBAN/PayPal) et "Dépenser" (ouvre le shop)
///   3. Liste paginée des transactions (crédit booking, débit retrait,
///      débit shop, remboursement, ajustement admin)
///
/// v565 (point 28) — modernisation : kit Profil, états chargement / erreur
/// (« Réessayer »), minimum de retrait affiché, bouton « Tout » dans la
/// feuille de retrait, historique en carte groupée.
class WalletScreen extends StatefulWidget {
  const WalletScreen({super.key, this.accent});

  /// v565 (lot app-calendar-wallet) — couleur du rôle imposée par l'écran
  /// appelant (profil sitter = bleu gardien, walker = vert promeneur). Si null,
  /// déduite du rôle courant de l'AuthController (comportement historique).
  final Color? accent;

  @override
  State<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends State<WalletScreen> {
  final ApiClient _api =
      Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();

  bool _loading = true;
  // v565 — état d'erreur explicite avec « Réessayer » (avant : snackbar et
  // solde à 0 affiché comme si tout allait bien).
  String? _error;
  double _balance = 0;
  String _currency = 'EUR';
  int _pendingWithdrawals = 0;
  double _pendingAmount = 0;
  // v23.1.349 — Daniel : "mettre un message AVEC LE MONTANT bloqué : sera
  // débloqué une fois le service fini et confirmé". Somme des gains en
  // séquestre (réservations payées pas encore confirmées), calculée backend.
  double _pendingEscrowTotal = 0;
  double _minWithdrawal = 5.0;
  // 616 (FLO) — mandat de facturation : null tant qu'il n'a jamais été accepté
  // (la case est alors obligatoire dans la feuille de retrait).
  DateTime? _mandateAcceptedAt;
  String _mandateVersion = '';
  String _mandateCurrentVersion = '2.4';
  List<dynamic> _transactions = [];
  String? _historyError675;
  // v565 (lot app-calendar-wallet) — statut IBAN lu en même temps que le solde :
  // null = inconnu (erreur réseau, on n'affiche rien), false = pas d'IBAN →
  // bannière « IBAN manquant » avec accès direct à la configuration, au lieu
  // de le découvrir seulement au moment du retrait.
  bool? _ibanConfigured;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait<dynamic>([
        _api.get('/wallet', requiresAuth: true),
        _loadHistory675(),
        _loadIbanStatus().then((_) => true),
      ]);
      if (!mounted) return;
      final w = results[0];
      if (w is Map) {
        _balance = (w['balance'] as num?)?.toDouble() ?? 0;
        _currency = (w['currency'] as String?) ?? 'EUR';
        _pendingWithdrawals = (w['pendingWithdrawals'] as num?)?.toInt() ?? 0;
        _pendingAmount = (w['pendingAmount'] as num?)?.toDouble() ?? 0;
        _pendingEscrowTotal =
            (w['pendingEscrowTotal'] as num?)?.toDouble() ?? 0;
        _minWithdrawal = (w['minWithdrawal'] as num?)?.toDouble() ?? 5.0;
        _mandateAcceptedAt = DateTime.tryParse(
            (w['billingMandateAcceptedAt'] as String?) ?? '');
        _mandateVersion = (w['billingMandateVersion'] as String?) ?? '';
        _mandateCurrentVersion =
            (w['billingMandateCurrentVersion'] as String?) ?? '2.4';
      }
    } catch (e) {
      _error = paymentErrorMessage(e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// 675 (ZOE) — l'historique en panne ne cache plus le solde : seul son bloc dit l'erreur, avec « Réessayer ».
  Future<void> _loadHistory675() async {
    try {
      final t = await _api.get('/wallet/transactions?limit=30', requiresAuth: true);
      if (t is Map && t['transactions'] is List) {
        _transactions = t['transactions'] as List;
      }
      _historyError675 = null;
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'wallet_screen', error: e, stack: st);
      _historyError675 = paymentErrorMessage(e);
    }
  }

  /// Lecture tolérante du statut IBAN (`/sitter/iban` sert aussi le walker).
  /// Ne fait jamais échouer le chargement du portefeuille.
  Future<void> _loadIbanStatus() async {
    try {
      final r = await _api.get(ApiEndpoints.sitterMeIban, requiresAuth: true);
      if (r is Map) {
        _ibanConfigured =
            (r['ibanNumberMasked'] ?? '').toString().isNotEmpty;
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'wallet_screen', error: e, stack: st);
      _ibanConfigured = null;
    }
  }

  Color get _roleColor =>
      widget.accent ??
      AppColors.roleAccent(
        Get.find<AuthController>().userRole.value,
      );

  @override
  Widget build(BuildContext context) {
    final accent = _roleColor;
    return Page676( // 676 — flèche dans son rond (maquette)
      title: 'wallet_title'.tr,
      accent: accent,
      body: RefreshIndicator(
        color: accent,
        onRefresh: _load,
        child: _loading
            ? BookingLoadingList(accent: accent)
            : _error != null
                ? BookingErrorState(message: _error!, onRetry: _load, title: 'v565_pay_load_error_title'.tr)
                : ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    // v569 — dernière carte au-dessus de la barre système.
                    padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w,
                        32.h + appBottomInsetInsideSafeArea(context)),
                    children: [
                      _balanceCard(),
                      const SizedBox(height: 16),
                      _actionsRow(),
                      const SizedBox(height: 16),
                      // v23.1.330 — Daniel : message clair pour sitter/walker —
                      // l'argent d'une prestation est BLOQUÉ jusqu'à ce que le
                      // propriétaire confirme la fin du service.
                      _heldFundsBanner(),
                      if (_ibanConfigured == false) ...[
                        SizedBox(height: 10.h),
                        _ibanMissingBanner(),
                      ],
                      if (_pendingWithdrawals > 0) ...[
                        SizedBox(height: 10.h),
                        _pendingBanner(),
                      ],
                      ProfileSectionTitle('wallet_history_title'.tr,
                          icon: Icons.history_rounded),
                      if (_historyError675 != null)
                        BookingErrorState(message: _historyError675!, onRetry: _load, embedded: true, title: 'v565_pay_load_error_title'.tr)
                      else if (_transactions.isEmpty)
                        _emptyState()
                      else
                        for (final tx in _transactions)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Box676(
                              accent: accent,
                              padding: const EdgeInsets.symmetric(vertical: 5),
                              child: _TransactionTile(tx: tx as Map<String, dynamic>),
                            ),
                          ),
                      const SizedBox(height: 8),
                      // 676 (maquette) — les deux liens du bas deviennent deux lignes à chevron, comme
                      // « Inviter un proche » : mêmes textes, mêmes destinations, plus faciles à toucher.
                      Box676(
                        accent: accent,
                        padding: const EdgeInsets.symmetric(vertical: 5),
                        child: Column(
                          children: [
                            // 662 — « Mes gains » ouvre désormais le wallet ; le
                            // détail par réservation reste à un geste d'ici.
                            ProfileRow(
                              key: const ValueKey<String>('wallet662_earnings_link'),
                              title: 'wallet662_earnings_link'.tr,
                              icon: Icons.receipt_long_rounded,
                              color: accent,
                              onTap: () => Get.to(() => const MyEarningsScreen(fromWallet: true)),
                            ),
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 16),
                              child: Line676m(accent: accent),
                            ),
                            // 662 (ZOE) — une fois un compte enregistré, le wallet n'avait
                            // plus d'entrée vers « Mes comptes bancaires ».
                            ProfileRow(
                              key: const ValueKey<String>('wallet662_bank_accounts_link'),
                              title: 'iban661_title'.tr,
                              icon: Icons.account_balance_rounded,
                              color: accent,
                              onTap: () => Get.to(() => const IbanSetupScreen())?.then((_) => _load()),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }

  /// 676 (maquette du 21/12) — la grande carte pleine du rôle avec Rex. Mêmes textes, même montant.
  Widget _balanceCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsetsDirectional.fromSTEB(20, 18, 14, 18),
      decoration: BoxDecoration(
        gradient: deepGradient676(_roleColor),
        borderRadius: BorderRadius.circular(D667.rMain),
        boxShadow: D667.cardShadow(context, _roleColor, main: true),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InterText(
                      text: 'wallet_available_balance'.tr,
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                      maxLines: 2,
                    ),
                    const SizedBox(height: 2),
                    // Un grand montant (wons, yens) rétrécit, jamais coupé.
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerStart,
                      child: PoppinsText(
                        text: CurrencyHelper.format(_currency, _balance),
                        fontSize: 36,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Rex667(D667.of(_roleColor) == D667.walker ? RexPose667.leash : RexPose667.house, size: rexSize676(context)),
            ],
          ),
          const SizedBox(height: 10),
          _whitePill('v565_pay_wallet_min_hint'.trParams({
            'amount': CurrencyHelper.format(_currency, _minWithdrawal),
          })),
          const SizedBox(height: 8),
          InterText(
            text: 'wallet_earn_more_hint'.tr,
            fontSize: 13,
            color: Colors.white,
            maxLines: 3,
          ),
        ],
      ),
    );
  }

  Widget _whitePill(String text) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
        decoration: BoxDecoration(
          color: Color.lerp(AppColors.textFor(D667.of(_roleColor).main), D667.inkLight, 0.42),
          borderRadius: BorderRadius.circular(999),
        ),
        child: OneLine657(child: InterText(
          text: text,
          fontSize: 12.5,
          fontWeight: FontWeight.w600,
          color: Colors.white,
          maxLines: 1,
        )),
      );

  Widget _heldFundsBanner() {
    // 676 (maquette) — carte à filet et case d'icône ; la phrase (montant, 48 h) ne change pas.
    return Box676(
      accent: _roleColor,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconTile667(icon: Icons.lock_clock_rounded, accent: _roleColor, size: 40),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // v23.1.349 — Daniel : afficher LE MONTANT bloqué
                // ("sera débloqué une fois le service fini et
                // confirmé"). Ligne mise en avant quand > 0.
                if (_pendingEscrowTotal > 0) ...[
                  InterText(
                    text: 'wallet_held_funds_amount'.trParams({
                      'amount': CurrencyHelper.format(
                          _currency, _pendingEscrowTotal),
                    }),
                    fontSize: 14.5,
                    height: 1.4,
                    fontWeight: FontWeight.w700,
                    color: D667.accent(context, _roleColor),
                    maxLines: 6,
                  ),
                  SizedBox(height: 4.h),
                ],
                InterText(
                  text: 'wallet_held_funds_info'.tr,
                  fontSize: 13,
                  height: 1.4,
                  color: D667.soft(context),
                  maxLines: 12,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _actionsRow() {
    return Row(
      children: [
        Expanded(
          child: Primary661(
            icon: Icons.call_made_rounded,
            label: 'wallet_withdraw_button'.tr,
            accent: _roleColor,
            // v19.1.5 — quand le solde est insuffisant, on affiche un snackbar
            // explicite au lieu de simplement griser le bouton (utilisateur
            // ne comprenait pas pourquoi rien ne se passait).
            onTap: _balance >= _minWithdrawal
                ? _openWithdrawSheet
                : () {
                    CustomSnackbar.showWarning(
                      title: 'wallet_withdraw_button'.tr,
                      message: 'wallet_withdraw_min_required'.trParams({
                        'amount': CurrencyHelper.format(_currency, _minWithdrawal), // 18/12 : devise du compte, plus de « € » dans le texte
                      }),
                    );
                  },
          ),
        ),
        SizedBox(width: 10.w),
        Expanded(
          child: Secondary661(
            icon: Icons.storefront_rounded,
            label: 'wallet_spend_button'.tr,
            accent: _roleColor,
            height: D667.hPrimary,
            // v19.1.5 — Ouvre le shop direct (onglet Boost). L'user choisit
            // ensuite Boost/Premium/MapBoost et peut payer avec son solde
            // wallet (endpoint /boost/purchase/wallet).
            onTap: () => Get.to(() => const CoinShopScreen()),
          ),
        ),
      ],
    );
  }

  /// v565 — bannière « IBAN manquant » : titre, explication, bouton vers
  /// l'écran IBAN ; le portefeuille se recharge au retour.
  Widget _ibanMissingBanner() {
    const amber = Color(0xFFE28800);
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        // 662 (ZOE) — ambre OPAQUE : l'ambre translucide posé sur un fond bleu
        // ou vert virait au gris (230,228,229).
        color: AppColors.softTint(amber, dark ? 0.16 : 0.14),
        borderRadius: BorderRadius.circular(16.r),
        border: Border.all(color: amber.withValues(alpha: 0.55)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.account_balance_rounded, size: 20.sp, color: amber),
              SizedBox(width: 10.w),
              Expanded(
                child: OneLine657(child: PoppinsText(
                  text: 'wallet_iban_missing_title'.tr,
                  fontSize: 13.5.sp,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary(context),
                  maxLines: 1,
                )),
              ),
            ],
          ),
          SizedBox(height: 6.h),
          InterText(
            text: 'wallet_iban_missing_body'.tr,
            fontSize: 13.sp,
            height: 1.4,
            color: AppColors.textSecondaryStrong(context),
            maxLines: 3,
          ),
          SizedBox(height: 10.h),
          Align(
            alignment: Alignment.centerRight,
            child: InkWell(
              onTap: () {
                Get.to(() => const IbanSetupScreen())?.then((_) => _load());
              },
              borderRadius: BorderRadius.circular(999),
              child: Container(
                padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 8.h),
                decoration: BoxDecoration(
                  color: D667.of(_roleColor).onTint,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.add_card_rounded, size: 15.sp, color: Colors.white),
                    SizedBox(width: 6.w),
                    OneLine657(child: InterText(
                      text: 'quick_wallet_iban'.tr,
                      fontSize: 12.sp,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                      maxLines: 1,
                    )),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _pendingBanner() {
    // Teinte de statut : en sombre le fond à 10 % disparaît et le brun
    // #C2410C de l'icône devient illisible → fond à 18 % + ambre éclairci.
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final amber = isDark ? const Color(0xFFFDA41C) : const Color(0xFFCF3A0B);
    return Container(
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: const Color(0xFFF09300)
            .withValues(alpha: isDark ? 0.18 : 0.10),
        borderRadius: BorderRadius.circular(16.r),
      ),
      child: Row(
        children: [
          Icon(Icons.hourglass_top_rounded, size: 20.sp, color: amber),
          SizedBox(width: 10.w),
          Expanded(
            child: InterText(
              text: 'wallet_pending_withdrawals'.trParams({
                'count': _pendingWithdrawals.toString(),
                'amount': CurrencyHelper.format(_currency, _pendingAmount),
              }),
              fontSize: 12.5.sp,
              fontWeight: FontWeight.w600,
              color: AppColors.textPrimary(context),
              maxLines: 3,
            ),
          ),
        ],
      ),
    );
  }

  Widget _emptyState() {
    return ProfileGroupCard(
      children: [
        ProfileEmptyState(
          icon: Icons.receipt_long_outlined,
          title: 'wallet_history_empty'.tr,
          message: 'v565_pay_wallet_history_hint'.tr,
          accent: _roleColor,
        ),
      ],
    );
  }

  void _openWithdrawSheet() {
    showProfileSheet<void>(
      context,
      builder: (_) => _WithdrawSheet(
        balance: _balance,
        currency: _currency,
        minWithdrawal: _minWithdrawal,
        roleColor: _roleColor,
        mandateAcceptedAt: _mandateAcceptedAt,
        mandateVersion: _mandateVersion,
        mandateCurrentVersion: _mandateCurrentVersion,
        onSuccess: () {
          Get.back();
          _load();
        },
      ),
    );
  }
}

/// 664 — lit un montant écrit à la main : « 9,60 », « 9.60 € », « 1 234,50 », « 1.234,50 », « 1,234.50 ».
/// null = rien d'écrit, ou illisible. Pure, testée.
double? parseAmount664(String raw) {
  String s = raw.replaceAll(RegExp(r'[^0-9.,-]'), '');
  if (s.isEmpty || s.startsWith('-')) return null;
  final int comma = s.lastIndexOf(',');
  final int dot = s.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    // Les deux signes : le dernier sépare les centimes, l'autre les milliers.
    final String thousands = comma > dot ? '.' : ',';
    s = s.replaceAll(thousands, '').replaceAll(',', '.');
  } else {
    final String sep = comma >= 0 ? ',' : '.';
    final List<String> parts = s.split(sep);
    if (parts.length > 2 || (parts.length == 2 && parts[1].length == 3 && parts[0] != '0' && parts[0].isNotEmpty)) {
      s = parts.join(); // « 1.234 » ou « 1.234.567 » : des milliers
    } else {
      s = s.replaceAll(',', '.');
    }
  }
  return double.tryParse(s);
}

/// Bottom sheet : saisie du montant + choix IBAN/PayPal.
class _WithdrawSheet extends StatefulWidget {
  const _WithdrawSheet({
    required this.balance,
    required this.currency,
    required this.minWithdrawal,
    required this.roleColor,
    required this.onSuccess,
    this.mandateAcceptedAt,
    this.mandateVersion = '',
    this.mandateCurrentVersion = '2.4',
  });

  final double balance;
  final String currency;
  final double minWithdrawal;
  final Color roleColor;
  final VoidCallback onSuccess;

  /// 616 (FLO) — mandat de facturation (null = jamais accepté → case obligatoire).
  final DateTime? mandateAcceptedAt;
  final String mandateVersion;
  final String mandateCurrentVersion;

  @override
  State<_WithdrawSheet> createState() => _WithdrawSheetState();
}

class _WithdrawSheetState extends State<_WithdrawSheet> {
  // 664 — CAUSE de l'erreur « à traiter » du 13/12 (withdraw_amount_unreadable) : le champ était VIDE, mais son
  // exemple grisé « 5.00 » se lisait comme un montant déjà écrit. Le solde entier est maintenant écrit d'avance
  // (modifiable), et un montant illisible se dit SOUS le champ, sans bandeau d'erreur.
  late final TextEditingController _amountCtrl = TextEditingController(
      text: widget.balance >= widget.minWithdrawal ? _plain(widget.balance) : '');
  String _method = 'iban';
  bool _processing = false;
  String _amountError = '';

  String _plain(double v) {
    // Centimes arrondis vers le BAS : jamais un centime de plus que le solde.
    return CurrencyHelper.number((v * 100 + 1e-6).floor() / 100);
  }

  @override
  void dispose() {
    _amountCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit({required bool mandateJustChecked}) async {
    final amount = parseAmount664(_amountCtrl.text);
    if (amount == null) {
      setState(() => _amountError = 'wallet664_amount_empty'.tr);
      return;
    }
    if (_amountError.isNotEmpty) setState(() => _amountError = '');
    if (amount < widget.minWithdrawal) {
      // 09/12 — journal de l'app : la CAUSE part en code court (le message traduit
      // y devenait « texte / texte », impossible de savoir quelle erreur était montrée).
      CustomSnackbar.showError(
        title: 'common_error',
        message: 'wallet_amount_min'
            .trParams({'min': CurrencyHelper.format(widget.currency, widget.minWithdrawal)}), // 624
        cause: 'withdraw_amount_min',
      );
      return;
    }
    if (amount > widget.balance) {
      CustomSnackbar.showError(
        title: 'common_error',
        message: 'wallet_amount_exceeds',
        cause: 'withdraw_amount_exceeds',
      );
      return;
    }

    setState(() => _processing = true);
    try {
      final api = Get.find<ApiClient>();
      // 616 (FLO) — la case vient d'être cochée : on enregistre le mandat
      // (date + version) AVANT le retrait, sinon le serveur refuse.
      if (mandateJustChecked) {
        await api.post('/wallet/billing-mandate',
            requiresAuth: true,
            body: {'version': widget.mandateCurrentVersion});
      }
      await api.post('/wallet/withdraw',
          requiresAuth: true,
          body: {'amount': amount, 'method': _method});
      if (!mounted) return;
      CustomSnackbar.showSuccess(
        title: 'wallet_withdraw_success_title'.tr,
        message: _method == 'iban'
            ? 'wallet_withdraw_success_iban'.tr
            : 'wallet_withdraw_success_paypal'.tr,
      );
      widget.onSuccess();
    } catch (e) {
      // v20.0.19 — before this fix, errors were rendered as the raw
      // "ApiException(statusCode: 400, message: ...)" which looked broken.
      // Now we detect the structured error codes PAYPAL_NOT_CONFIGURED
      // and IBAN_NOT_CONFIGURED returned by the backend and show a clear
      // dialog with a "Configurer maintenant" CTA that deep-links the
      // provider to the right config screen.
      if (!mounted) return;
      final code = _extractErrorCode(e);
      if (code == 'PAYPAL_NOT_CONFIGURED') {
        _showConfigNeededDialog(
          title: 'wallet_paypal_needed_title'.tr,
          message: 'wallet_paypal_needed_message'.tr,
          ctaLabel: 'wallet_configure_paypal'.tr,
          onConfigure: () {
            Navigator.of(context).pop();
            Get.to(() => const PaymentManagementScreen());
          },
        );
      } else if (code == 'IBAN_NOT_CONFIGURED') {
        _showConfigNeededDialog(
          title: 'wallet_iban_needed_title'.tr,
          message: 'wallet_iban_needed_message'.tr,
          ctaLabel: 'wallet_configure_iban'.tr,
          onConfigure: () {
            Navigator.of(context).pop();
            Get.to(() => const IbanSetupScreen());
          },
        );
      } else if (code == 'BILLING_MANDATE_REQUIRED') {
        CustomSnackbar.showError(
          title: 'common_error',
          message: 'wallet_mandate_required',
          cause: e,
        );
      } else if (code == 'INSUFFICIENT_BALANCE') {
        CustomSnackbar.showError(
          title: 'common_error',
          message: 'wallet_amount_exceeds',
          cause: e,
        );
      } else if (code == 'MIN_WITHDRAWAL') {
        CustomSnackbar.showError(
          title: 'common_error',
          message: 'wallet_amount_min'
              .trParams({'min': CurrencyHelper.format(widget.currency, widget.minWithdrawal)}),
          cause: e,
        );
      } else if (code == 'AMOUNT_MUST_BE_WHOLE') {
        CustomSnackbar.showError(
          title: 'common_error',
          message: 'wallet0912_amount_whole',
          cause: e,
        );
      } else {
        // 09/12 — plus jamais le texte ANGLAIS brut du serveur (« Minimum withdrawal
        // is 5 EUR. ») : message traduit, et la cause (statut + code) part au journal.
        CustomSnackbar.showError(
          title: 'common_error',
          message: 'wallet_withdraw_error_generic',
          cause: e,
        );
      }
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  /// v20.0.19 — extract the backend error code from an ApiException.
  /// Backend returns `{ error, code }` in the details map on 4xx.
  String? _extractErrorCode(Object e) {
    if (e is! ApiException) return null;
    final d = e.details;
    if (d is Map) {
      final code = d['code']?.toString();
      if (code != null && code.isNotEmpty) return code;
    }
    return null;
  }

  /// v20.0.19 — « Configuration requise » avec bouton d'action direct.
  /// v565 — feuille Apple (kit Profil) au lieu d'un AlertDialog.
  Future<void> _showConfigNeededDialog({
    required String title,
    required String message,
    required String ctaLabel,
    required VoidCallback onConfigure,
  }) async {
    final ok = await showPaymentConfirmSheet(
      context,
      title: title,
      message: message,
      confirmLabel: ctaLabel,
      accent: widget.roleColor,
      icon: Icons.settings_rounded,
    );
    if (ok && mounted) onConfigure();
  }

  @override
  Widget build(BuildContext context) {
    // v23.1.316 — Daniel : "le menu du téléphone gêne + empêche de scroll". On
    // rend la feuille scrollable ; showProfileSheet gère déjà le clavier
    // (viewInsets) et la barre système (SafeArea).
    return SingleChildScrollView(
      child: Padding(
        padding: EdgeInsets.fromLTRB(20.w, 0, 20.w, 20.h),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const ProfileSheetHandle(),
            PoppinsText(
              text: 'wallet_withdraw_title'.tr,
              fontSize: 18.sp,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary(context),
            ),
            SizedBox(height: 4.h),
            InterText(
              text: 'wallet_withdraw_subtitle'.trParams({
                'balance':
                    CurrencyHelper.format(widget.currency, widget.balance),
              }),
              fontSize: 12.5.sp,
              color: AppColors.textSecondary(context),
              maxLines: 3,
            ),
            SizedBox(height: 18.h),
            // v23.1.314 — Daniel : "en dark mode l'écriture est blanche, on voit
            // rien". ProfileInput est thème-aware (texte, label, hint, fond).
            ProfileInput(
              label: 'wallet_amount_label'.tr,
              controller: _amountCtrl,
              accent: widget.roleColor,
              hint: 'wallet664_amount_hint'.tr,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              prefix: Icon(Icons.payments_rounded, color: widget.roleColor),
              suffix: Padding(
                padding: EdgeInsets.only(right: 6.w),
                child: TextButton(
                  onPressed: () => setState(() {
                    _amountCtrl.text = _plain(widget.balance);
                    _amountError = '';
                  }),
                  style: TextButton.styleFrom(
                    foregroundColor: D667.onTint(context, widget.roleColor),
                    minimumSize: const Size(48, 40),
                    padding: EdgeInsets.symmetric(horizontal: 10.w),
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: InterText(
                    text: 'v565_pay_wallet_all'.tr,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: D667.onTint(context, widget.roleColor),
                  ),
                ),
              ),
            ),
            SizedBox(height: 6.h),
            if (_amountError.isNotEmpty)
              Padding(
                padding: EdgeInsets.only(bottom: 4.h),
                child: InterText(
                  key: const ValueKey<String>('wallet664_amount_error'),
                  text: _amountError,
                  fontSize: 12.5.sp,
                  fontWeight: FontWeight.w600,
                  color: AppColors.accentOn(context, AppColors.errorColor),
                ),
              ),
            InterText(
              text: 'v565_pay_wallet_min_hint'.trParams({
                'amount':
                    CurrencyHelper.format(widget.currency, widget.minWithdrawal),
              }),
              fontSize: 11.5.sp,
              color: AppColors.textSecondary(context),
            ),
            SizedBox(height: 16.h),
            _methodTile('iban', Icons.account_balance_rounded,
                'wallet_method_iban'.tr, 'wallet_method_iban_desc'.tr),
            // 662 (Daniel, 11/12 : « c'est quoi ce truc retrait par email ?
            // ne donne nulle part ») — le « Virement email » (ancien retrait
            // PayPal, refusé par le serveur sans adresse PayPal) n'est plus
            // proposé : le retrait part sur le compte bancaire, point.
            SizedBox(height: 22.h),
            // 616 (FLO) — case du mandat de facturation (obligatoire au premier
            // retrait) + bouton ; rappel seul quand le mandat est déjà accepté.
            BillingMandateWithdrawGate(
              acceptedAt: widget.mandateAcceptedAt,
              acceptedVersion: widget.mandateVersion,
              currentVersion: widget.mandateCurrentVersion,
              accent: widget.roleColor,
              buttonLabel: 'wallet_confirm_withdrawal'.tr,
              buttonIcon: Icons.call_made_rounded,
              loading: _processing,
              onConfirm: _processing ? null : _submit,
            ),
          ],
        ),
      ),
    );
  }

  Widget _methodTile(String value, IconData icon, String title, String desc) {
    final selected = _method == value;
    return GestureDetector(
      onTap: () => setState(() => _method = value),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: EdgeInsets.all(12.w),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.softTint(widget.roleColor, 0.08)
              : AppColors.card(context),
          borderRadius: BorderRadius.circular(16.r),
          border: Border.all(
            color: selected ? widget.roleColor : AppColors.divider(context),
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 36.w,
              height: 36.w,
              decoration: BoxDecoration(
                color: AppColors.softTint(widget.roleColor, 0.12),
                borderRadius: BorderRadius.circular(11.r),
              ),
              child: Icon(icon, size: 18.sp, color: widget.roleColor),
            ),
            SizedBox(width: 12.w),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  PoppinsText(
                    text: title,
                    fontSize: 13.5.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(context),
                  ),
                  InterText(
                    text: desc,
                    fontSize: 11.sp,
                    color: AppColors.textSecondary(context),
                    maxLines: 2,
                  ),
                ],
              ),
            ),
            Container(
              width: 20.w,
              height: 20.w,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: selected
                      ? widget.roleColor
                      : AppColors.divider(context),
                  width: 2,
                ),
              ),
              alignment: Alignment.center,
              child: selected
                  ? Container(
                      width: 10.w,
                      height: 10.w,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: widget.roleColor,
                      ),
                    )
                  : const SizedBox.shrink(),
            ),
          ],
        ),
      ),
    );
  }
}

/// Row d'une transaction dans l'historique (rangée d'un [ProfileGroupCard]).
class _TransactionTile extends StatelessWidget {
  const _TransactionTile({required this.tx});

  final Map<String, dynamic> tx;

  @override
  Widget build(BuildContext context) {
    final type = tx['type'] as String? ?? '';
    final status = tx['status'] as String? ?? '';
    final amount = (tx['amount'] as num?)?.toDouble() ?? 0;
    final currency = tx['currency'] as String? ?? 'EUR';
    final at = DateTime.tryParse((tx['createdAt'] ?? '').toString())?.toLocal();
    final date = at == null ? '' : DateFormat.yMMMd(Get.locale?.languageCode ?? 'fr').add_Hm().format(at);
    final rawId = tx['bookingId'];
    final id = (rawId is Map ? rawId['_id'] ?? rawId['id'] ?? '' : rawId ?? '').toString();
    final ref = id.length > 8 ? id.substring(id.length - 8) : id;
    final meta = tx['meta'];
    final released = meta is Map ? meta['withdrawable'] : tx['withdrawable'];
    final isBooking = type == 'credit_booking';
    final credited = isBooking && status == 'completed' && released != false;
    final external = isBooking && status == 'completed' && meta is Map && meta['autoPayout'] == true;
    final isCredit = credited || type == 'refund' ||
        (type == 'admin_adjustment' && amount > 0);
    final sign = isBooking && !credited ? '' : isCredit ? '+' : '-';
    // Montants : le vert #059669 et le rouge #DC2626 passent sous le seuil de
    // lisibilité sur la carte sombre (#242424) → variantes éclaircies.
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final color = isBooking && !credited
        ? (isDark ? const Color(0xFFFFBC81) : const Color(0xFFA13B0A))
        : isCredit
        ? (isDark ? const Color(0xFF2AC469) : const Color(0xFF077A38))
        : (status == 'pending'
            ? (isDark ? const Color(0xFFFDA41C) : D667.amber.onTint) // 676 : l'ambre vif faisait 2,3 sur la crème
            : (isDark ? const Color(0xFFF68B84) : const Color(0xFFC42020)));

    final icon = {
      'credit_booking': Icons.call_received_rounded,
      'debit_withdrawal': Icons.call_made_rounded,
      'debit_shop': Icons.shopping_bag_outlined,
      'refund': Icons.replay_rounded,
      'admin_adjustment': Icons.admin_panel_settings_outlined,
    }[type] ?? Icons.swap_horiz_rounded;

    final label = credited ? 'wallet675_credited'.tr
        : external ? 'wallet675_external'.tr
        : isBooking ? 'wallet675_record'.tr : 'wallet_type_$type'.tr;
    final subtitle = type == 'debit_withdrawal'
        ? 'wallet_to_${tx['withdrawalMethod'] ?? 'iban'}'.tr
        : (type == 'debit_shop'
            ? (tx['productType'] as String? ?? '')
            : translateServiceType(tx['serviceType'] as String?));

    return ProfileRow(
      icon: icon,
      color: color,
      title: label,
      subtitle: [if (ref.isNotEmpty) '#$ref', if (date.isNotEmpty) date,
        if (subtitle.isNotEmpty) subtitle].join(' · '),
      onTap: !isBooking || id.isEmpty ? null : () {
        showDialog<void>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: Text(label),
            content: SelectableText([
              // 676 — numéro COURT, le même que dans la liste (avant : les 24 caractères techniques).
              'argent676_booking_ref'.tr.replaceAll('{ref}', '#$ref'), date, subtitle,
              '$sign${CurrencyHelper.format(currency, amount)}',
            ].where((s) => s.isNotEmpty).join('\n')),
            actions: [AppDialogSecondaryButton(
              label: MaterialLocalizations.of(ctx).closeButtonLabel,
              onTap: () => Navigator.pop(ctx))],
          ),
        );
      },
      showChevron: false,
      trailing: Column(
        crossAxisAlignment: CrossAxisAlignment.end,
        mainAxisSize: MainAxisSize.min,
        children: [
          PoppinsText(
            text: '$sign${CurrencyHelper.format(currency, amount)}',
            fontSize: 15.5,
            fontWeight: FontWeight.w800,
            color: color,
          ),
          if (status == 'pending')
            InterText(
              text: 'wallet_status_pending'.tr,
              fontSize: 11.5,
              fontWeight: FontWeight.w600,
              color:
                  isDark ? const Color(0xFFFDA41C) : D667.amber.onTint,
            ),
        ],
      ),
    );
  }
}
