/// 10/12/2026 (build 661) — « Mes comptes bancaires » : plusieurs comptes par
/// prestataire (gardien / promeneur), un compte PAR DÉFAUT pour les virements.
///
/// Serveur : `/bank-accounts` (backend/src/routes/bankAccounts661.js), derrière
/// l'interrupteur `MULTI_IBAN_661` sur Render. Tant qu'il est éteint (404
/// `MULTI_IBAN_OFF`), ou face à un serveur plus ancien, [BankAccounts661Api.probe]
/// rend `null` et les écrans gardent EXACTEMENT l'écran à un seul IBAN
/// d'avant : l'app 661 peut sortir avant l'allumage.
///
/// Rien ici ne déplace d'argent : on lit la liste, on choisit le compte par
/// défaut, on ajoute ou on retire un compte. Aucun numéro complet n'est jamais
/// reçu (le serveur ne renvoie que les 4 derniers chiffres) ni journalisé.
library;

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/bank_account0912.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/pet_sitter/profile/iban_setup_screen.dart' show bankCountryName0912;
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

// ── Données ────────────────────────────────────────────────────────────────

class BankAccount661 {
  const BankAccount661({
    required this.id,
    this.country = '',
    this.type = '',
    this.typeLabel = '',
    this.usesIban = false,
    this.currency = '',
    this.holder = '',
    this.last4 = '',
    this.masked = '',
    this.isDefault = false,
    this.addedAt,
    this.deletedAt,
  });

  final String id;
  final String country;
  final String type;
  final String typeLabel;
  final bool usesIban;
  final String currency;
  final String holder;
  final String last4;
  final String masked;
  final bool isDefault;
  final DateTime? addedAt;
  final DateTime? deletedAt;

  static DateTime? _date(dynamic v) => v == null ? null : DateTime.tryParse(v.toString())?.toLocal();

  factory BankAccount661.fromJson(Map<String, dynamic> j) {
    final last4 = (j['last4'] ?? '').toString();
    final masked = (j['masked'] ?? '').toString();
    return BankAccount661(
      id: (j['id'] ?? '').toString(),
      country: (j['country'] ?? '').toString().toUpperCase(),
      type: (j['type'] ?? '').toString(),
      typeLabel: (j['typeLabel'] ?? '').toString(),
      usesIban: j['usesIban'] == true || j['type'] == 'iban',
      currency: (j['currency'] ?? '').toString().toUpperCase(),
      holder: (j['holder'] ?? '').toString(),
      last4: last4,
      masked: masked.isNotEmpty ? masked : (last4.isNotEmpty ? '•••• $last4' : ''),
      isDefault: j['isDefault'] == true,
      addedAt: _date(j['addedAt']),
      deletedAt: _date(j['deletedAt']),
    );
  }

  /// « IBAN » ou « Compte local » — jamais le libellé technique du serveur.
  String get kindLabel => usesIban ? 'iban661_type_iban'.tr : 'iban661_type_local'.tr;

  /// Pour les phrases : « 🇫🇷 •••• 1234 ».
  String get shortLabel => [
        if (country.isNotEmpty) BankAccount661Flag.of(country),
        masked.isNotEmpty ? masked : kindLabel,
      ].join(' ');
}

/// Drapeau d'un pays (même table que le formulaire), sans planter sur un
/// code inconnu.
class BankAccount661Flag {
  static String of(String iso) {
    try {
      return BankAccount0912.flag(iso);
    } catch (_) {
      return '';
    }
  }
}

List<BankAccount661> _accountsOf(dynamic v) => v is List
    ? v.whereType<Map>().map((m) => BankAccount661.fromJson(Map<String, dynamic>.from(m))).toList()
    : <BankAccount661>[];

class BankAccountsData661 {
  const BankAccountsData661({
    required this.accounts,
    this.defaultMissing = false,
    this.payoutInProgress = false,
    this.maxAccounts = 10,
    this.walletCurrency = '',
  });

  final List<BankAccount661> accounts;
  final bool defaultMissing;
  final bool payoutInProgress;
  final int maxAccounts;
  final String walletCurrency;

  BankAccount661? get defaultAccount => accounts.where((a) => a.isDefault).firstOrNull;

  factory BankAccountsData661.fromJson(Map<String, dynamic> j) => BankAccountsData661(
        accounts: _accountsOf(j['accounts']).where((a) => a.deletedAt == null).toList(),
        defaultMissing: j['defaultMissing'] == true,
        payoutInProgress: j['payoutInProgress'] == true,
        maxAccounts: (j['maxAccounts'] is num) ? (j['maxAccounts'] as num).toInt() : 10,
        walletCurrency: (j['walletCurrency'] ?? '').toString(),
      );

  BankAccountsData661 withAccounts(List<BankAccount661> list) => BankAccountsData661(
        accounts: list.where((a) => a.deletedAt == null).toList(),
        defaultMissing: list.isNotEmpty && !list.any((a) => a.isDefault && a.deletedAt == null),
        payoutInProgress: payoutInProgress,
        maxAccounts: maxAccounts,
        walletCurrency: walletCurrency,
      );
}

// ── Réseau ─────────────────────────────────────────────────────────────────

/// Code d'erreur du serveur (`code`), ou '' si ce n'en est pas un.
String bankAccountsErrorCode661(Object e) {
  if (e is ApiException) {
    final d = e.details;
    if (d is Map && d['code'] != null) return d['code'].toString();
  }
  return '';
}

class BankAccounts661Api {
  BankAccounts661Api({ApiClient? client}) : _client = client;

  final ApiClient? _client;
  ApiClient get _c => _client ?? Get.find<ApiClient>();

  static const String path = '/bank-accounts';

  Future<BankAccountsData661> fetch() async {
    final r = await _c.get(path, requiresAuth: true);
    // Seule une vraie réponse du serveur 661 (avec `accounts`) compte : tout
    // autre corps = « pas de plusieurs comptes » → écran d'avant.
    if (r is! Map || r['accounts'] is! List) throw ApiException('bad response', statusCode: 500);
    return BankAccountsData661.fromJson(Map<String, dynamic>.from(r));
  }

  /// `null` = plusieurs comptes indisponibles (interrupteur éteint → 404
  /// `MULTI_IBAN_OFF`, serveur plus ancien → 404, ou toute autre panne) :
  /// l'appelant garde l'écran à un seul IBAN, qui marche comme avant.
  Future<BankAccountsData661?> probe() async {
    try {
      return await fetch();
    } catch (_) {
      return null;
    }
  }

  Future<List<BankAccount661>> setDefault(String id) async {
    final r = await _c.patch('$path/${Uri.encodeComponent(id)}/default', requiresAuth: true);
    return _accountsOf(r is Map ? r['accounts'] : null);
  }

  Future<List<BankAccount661>> remove(String id, {String? replacementId}) async {
    final rep = (replacementId ?? '').trim();
    final r = await _c.delete(
      '$path/${Uri.encodeComponent(id)}',
      // Dans l'URL ET le corps : certains proxys perdent le corps d'un DELETE.
      queryParameters: rep.isEmpty ? null : <String, dynamic>{'replacementId': rep},
      body: rep.isEmpty ? null : <String, dynamic>{'replacementId': rep},
      requiresAuth: true,
    );
    return _accountsOf(r is Map ? r['accounts'] : null);
  }

  /// Corps = celui de PUT /iban (BankAccount0912.buildBody) + `makeDefault`.
  Future<Map<String, dynamic>> add(Map<String, dynamic> body, {bool makeDefault = false}) async {
    final r = await _c.post(path, body: <String, dynamic>{...body, 'makeDefault': makeDefault}, requiresAuth: true);
    return r is Map ? Map<String, dynamic>.from(r) : <String, dynamic>{};
  }
}

/// Date courte, sans dépendre des données de langue d'intl.
String bankAccountDate661(DateTime d) {
  String two(int v) => v.toString().padLeft(2, '0');
  final lang = Get.locale?.languageCode ?? 'fr';
  if (lang == 'ko' || lang == 'ja') return '${d.year}.${two(d.month)}.${two(d.day)}';
  if (lang == 'en') return '${two(d.month)}/${two(d.day)}/${d.year}';
  if (lang == 'de' || lang == 'pl') return '${two(d.day)}.${two(d.month)}.${d.year}';
  return '${two(d.day)}/${two(d.month)}/${d.year}';
}

/// Message clair pour un code d'erreur du serveur.
String bankAccountsErrorText661(String code, {int max = 10}) {
  switch (code) {
    case 'PAYOUT_IN_PROGRESS':
      return 'iban661_payout_in_progress'.tr;
    case 'ACCOUNT_ALREADY_EXISTS':
      return 'iban661_already_exists'.tr;
    case 'TOO_MANY_ACCOUNTS':
      return 'iban661_too_many'.tr.replaceAll('{max}', '$max');
    case 'ACCOUNT_NOT_FOUND':
      return 'iban661_not_found'.tr;
    default:
      return 'iban661_error'.tr;
  }
}

// ── Liste ──────────────────────────────────────────────────────────────────

/// Corps de l'écran « Mes comptes bancaires » (posé dans le
/// ProfileSubPageScaffold de l'écran appelant).
class BankAccountsList661 extends StatefulWidget {
  const BankAccountsList661({
    super.key,
    required this.initial,
    required this.accent,
    required this.onAdd,
    this.api,
  });

  final BankAccountsData661 initial;
  final Color accent;

  /// Ouvre le formulaire d'ajout ; `true` si un compte a été ajouté.
  final Future<bool> Function() onAdd;
  final BankAccounts661Api? api;

  @override
  State<BankAccountsList661> createState() => _BankAccountsList661State();
}

class _BankAccountsList661State extends State<BankAccountsList661> {
  late BankAccountsData661 _data = widget.initial;
  late final BankAccounts661Api _api = widget.api ?? BankAccounts661Api();
  String _busyId = '';
  bool _adding = false;

  // 661 (PAM, finition) — rouge de la norme, réservé à « Supprimer ».
  static const Color _danger = Color(0xFFD32F2F);

  Future<void> _reload() async {
    try {
      final d = await _api.fetch();
      if (mounted) setState(() => _data = d);
    } catch (_) {
      // La liste affichée reste valable ; on ne bloque pas l'écran.
    }
  }

  void _showError(Object e) {
    final code = bankAccountsErrorCode661(e);
    final text = bankAccountsErrorText661(code, max: _data.maxAccounts);
    if (code == 'PAYOUT_IN_PROGRESS') {
      CustomSnackbar.showWarning(title: 'iban661_title'.tr, message: text);
    } else {
      CustomSnackbar.showError(title: 'common_error'.tr, message: text);
    }
    if (code == 'ACCOUNT_NOT_FOUND' || code == 'PAYOUT_IN_PROGRESS') _reload();
  }

  Future<void> _add() async {
    if (_adding) return;
    if (_data.accounts.length >= _data.maxAccounts) {
      CustomSnackbar.showWarning(
        title: 'iban661_title'.tr,
        message: bankAccountsErrorText661('TOO_MANY_ACCOUNTS', max: _data.maxAccounts),
      );
      return;
    }
    setState(() => _adding = true);
    try {
      final added = await widget.onAdd();
      if (added) await _reload();
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  Future<void> _setDefault(BankAccount661 a) async {
    if (_busyId.isNotEmpty || a.isDefault) return;
    setState(() => _busyId = a.id);
    try {
      final list = await _api.setDefault(a.id);
      if (!mounted) return;
      setState(() => _data = _data.withAccounts(list));
      CustomSnackbar.showSuccess(title: 'common_success'.tr, message: 'iban661_default_set'.tr);
    } catch (e) {
      _showError(e);
    } finally {
      if (mounted) setState(() => _busyId = '');
    }
  }

  Future<void> _delete(BankAccount661 a) async {
    if (_busyId.isNotEmpty) return;
    final others = _data.accounts.where((x) => x.id != a.id).toList();
    String? replacementId;
    if (a.isDefault && _data.payoutInProgress) {
      CustomSnackbar.showWarning(title: 'iban661_title'.tr, message: 'iban661_payout_in_progress'.tr);
      return;
    }
    if (a.isDefault && others.isNotEmpty) {
      // Compte par défaut : on demande d'abord lequel le remplace.
      replacementId = await _pickReplacement(others);
      if (replacementId == null) return;
    } else {
      final ok = await _confirmDelete(a);
      if (ok != true) return;
    }
    await _doDelete(a, replacementId);
  }

  Future<void> _doDelete(BankAccount661 a, String? replacementId) async {
    setState(() => _busyId = a.id);
    try {
      final list = await _api.remove(a.id, replacementId: replacementId);
      if (!mounted) return;
      setState(() => _data = _data.withAccounts(list));
      CustomSnackbar.showSuccess(title: 'common_success'.tr, message: 'iban661_deleted'.tr);
    } catch (e) {
      final code = bankAccountsErrorCode661(e);
      if (code == 'REPLACEMENT_REQUIRED' && e is ApiException && e.details is Map) {
        // La liste du serveur a changé entre-temps : on redemande, avec SES candidats.
        final candidates = _accountsOf((e.details as Map)['candidates']);
        if (mounted) setState(() => _busyId = '');
        if (candidates.isNotEmpty && mounted) {
          final rep = await _pickReplacement(candidates);
          if (rep != null) await _doDelete(a, rep);
        }
        return;
      }
      _showError(e);
    } finally {
      if (mounted && _busyId == a.id) setState(() => _busyId = '');
    }
  }

  Future<bool?> _confirmDelete(BankAccount661 a) {
    return showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        key: const Key('iban661_confirm_dialog'),
        backgroundColor: U661.surface(ctx),
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(U661.rCard)),
        title: Text('iban661_delete_title'.tr, maxLines: 3, style: T661.cardTitle(ctx)),
        content: Text(
          'iban661_delete_msg'.tr.replaceAll('{account}', a.shortLabel),
          maxLines: 8,
          style: T661.secondary(ctx),
        ),
        actionsPadding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
        actions: [
          Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Primary661(
                key: const Key('iban661_confirm_delete'),
                label: 'iban661_delete'.tr,
                accent: _danger,
                height: 48,
                onTap: () => Navigator.of(ctx).pop(true),
              ),
              Center(
                child: Link661(
                  label: 'common_cancel'.tr,
                  color: U661.ink(ctx),
                  onTap: () => Navigator.of(ctx).pop(false),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  /// Feuille « Quel compte le remplace ? » — rend l'id choisi, ou null.
  Future<String?> _pickReplacement(List<BankAccount661> candidates) {
    final accent = widget.accent;
    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: U661.bg(context),
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) {
        String selected = candidates.first.id;
        return StatefulBuilder(builder: (ctx, setSheet) {
          return ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.85),
            child: SingleChildScrollView(
              key: const Key('iban661_replace_sheet'),
              padding: EdgeInsets.fromLTRB(18.w, 0, 18.w, 16.h + appBottomInset(ctx)),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Center(child: ProfileSheetHandle()),
                  Text('iban661_replace_title'.tr, maxLines: 3, style: T661.cardTitle(ctx).copyWith(fontSize: 18)),
                  const SizedBox(height: 6),
                  Text('iban661_replace_msg'.tr, maxLines: 6, style: T661.secondary(ctx)),
                  const SizedBox(height: U661.s2),
                  for (final c in candidates)
                    Padding(
                      padding: const EdgeInsets.only(bottom: U661.s1),
                      child: InkWell(
                        key: Key('iban661_replace_${c.id}'),
                        borderRadius: BorderRadius.circular(U661.rButton),
                        onTap: () => setSheet(() => selected = c.id),
                        child: Container(
                          constraints: const BoxConstraints(minHeight: U661.hTap + 8),
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                          decoration: BoxDecoration(
                            color: selected == c.id ? U661.accentTint(ctx, accent) : U661.surface(ctx),
                            borderRadius: BorderRadius.circular(U661.rButton),
                            border: Border.all(
                              color: selected == c.id ? U661.accentLine(ctx, accent) : U661.line(ctx),
                            ),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                selected == c.id ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                                color: selected == c.id ? U661.accentText(ctx, accent) : U661.muted(ctx),
                                size: 20,
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  [
                                    c.shortLabel,
                                    if (c.currency.isNotEmpty) c.currency,
                                    if (c.country.isNotEmpty) bankCountryName0912(c.country),
                                  ].join(' · '),
                                  maxLines: 3,
                                  style: T661.bodyStrong(ctx).copyWith(fontSize: 14.5),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  const SizedBox(height: U661.s1),
                  Primary661(
                    key: const Key('iban661_replace_confirm'),
                    label: 'iban661_replace_confirm'.tr,
                    accent: _danger,
                    onTap: () => Navigator.of(ctx).pop(selected),
                  ),
                  const SizedBox(height: 4),
                  Center(
                    child: Link661(
                      label: 'common_cancel'.tr,
                      color: U661.ink(ctx),
                      onTap: () => Navigator.of(ctx).pop(),
                    ),
                  ),
                ],
              ),
            ),
          );
        });
      },
    );
  }

  // ── Rendu ──────────────────────────────────────────────────────────────

  /// 661 (PAM, finition) — message sobre : jaune doux quand il faut agir
  /// ([todo]), crème sinon ; texte anthracite.
  Widget _banner({required IconData icon, required String text, bool todo = false, Key? key}) {
    final bool d = U661.dark(context);
    final Color bg = todo ? (d ? U661.todoBgDark : U661.todoBgLight) : U661.quiet(context);
    final Color fg = todo ? (d ? U661.todoFgDark : U661.todoFgLight) : U661.muted(context);
    return Container(
      key: key,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(16)),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(padding: const EdgeInsets.only(top: 1), child: Icon(icon, color: fg, size: 19)),
          const SizedBox(width: 10),
          Expanded(child: Text(text, maxLines: 6, style: T661.body(context).copyWith(fontSize: 14))),
        ],
      ),
    );
  }

  Widget _card(BankAccount661 a) {
    final accent = widget.accent;
    final busy = _busyId == a.id;
    final flag = BankAccount661Flag.of(a.country);
    final sub = <String>[
      if (a.country.isNotEmpty) bankCountryName0912(a.country),
      a.kindLabel,
      if (a.currency.isNotEmpty) a.currency,
    ].join(' · ');
    // 661 (PAM, finition) — carte blanche à filet fin ; le compte par défaut
    // porte un liseré et une pastille de l'accent ; actions en liens discrets.
    return Container(
      key: Key('iban661_account_${a.id}'),
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.fromLTRB(16, 14, 8, 6),
      decoration: BoxDecoration(
        color: U661.surface(context),
        borderRadius: BorderRadius.circular(U661.rCard),
        border: Border.all(
          color: a.isDefault ? U661.accentLine(context, accent) : U661.line(context),
          width: a.isDefault ? 1.5 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 42,
                height: 42,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: U661.quiet(context),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: flag.isNotEmpty
                    ? Text(flag, style: const TextStyle(fontSize: 20))
                    : Icon(Icons.account_balance_outlined, color: U661.muted(context), size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: U661.s1,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        KeyedSubtree(
                          key: Key('iban661_masked_${a.id}'),
                          child: Text(
                            a.masked.isNotEmpty ? a.masked : a.kindLabel,
                            style: T661.amount(context).copyWith(fontSize: 16, fontWeight: FontWeight.w600),
                          ),
                        ),
                        if (a.isDefault)
                          KeyedSubtree(
                            key: Key('iban661_default_${a.id}'),
                            child: Pill661(
                              label: 'iban661_default_badge'.tr,
                              tone: Pill661Tone.accent,
                              accent: accent,
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(sub, maxLines: 3, style: T661.secondary(context)),
                    if (a.holder.isNotEmpty)
                      Text(a.holder, maxLines: 2, style: T661.secondary(context)),
                    if (a.addedAt != null)
                      Text(
                        'iban661_added_on'.tr.replaceAll('{date}', bankAccountDate661(a.addedAt!)),
                        maxLines: 2,
                        style: T661.caption(context, color: U661.muted(context)),
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          if (busy)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Center(
                child: SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2.2, color: accent),
                ),
              ),
            )
          else
            Wrap(
              alignment: WrapAlignment.end,
              spacing: 4,
              children: [
                if (!a.isDefault)
                  Link661(
                    key: Key('iban661_make_default_${a.id}'),
                    label: 'iban661_make_default'.tr,
                    icon: Icons.check_circle_outline_rounded,
                    color: U661.ink(context),
                    onTap: _busyId.isEmpty ? () => _setDefault(a) : null,
                  ),
                Link661(
                  key: Key('iban661_delete_${a.id}'),
                  label: 'iban661_delete'.tr,
                  icon: Icons.delete_outline_rounded,
                  color: U661.accentText(context, _danger),
                  onTap: _busyId.isEmpty ? () => _delete(a) : null,
                ),
              ],
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final accent = widget.accent;
    final accounts = _data.accounts;
    final full = accounts.length >= _data.maxAccounts;
    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            color: accent,
            onRefresh: _reload,
            child: ListView(
              key: const Key('iban661_list'),
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(U661.gutter, 8, U661.gutter, 24),
              children: [
                _banner(
                  icon: Icons.info_outline_rounded,
                  text: 'iban661_info'.tr.replaceAll('{max}', '${_data.maxAccounts}'),
                ),
                if (_data.defaultMissing && accounts.isNotEmpty)
                  _banner(
                    key: const Key('iban661_default_missing'),
                    icon: Icons.warning_amber_rounded,
                    text: 'iban661_default_missing'.tr,
                    todo: true,
                  ),
                if (_data.payoutInProgress)
                  _banner(
                    key: const Key('iban661_payout_banner'),
                    icon: Icons.schedule_rounded,
                    text: 'iban661_payout_in_progress'.tr,
                  ),
                if (accounts.isEmpty)
                  Padding(
                    padding: EdgeInsets.only(top: 24.h),
                    child: ProfileEmptyState(
                      icon: Icons.account_balance_outlined,
                      title: 'iban661_empty_title'.tr,
                      message: 'iban661_empty_msg'.tr,
                      accent: accent,
                    ),
                  )
                else ...[
                  Padding(
                    padding: const EdgeInsets.only(bottom: U661.s1, left: 2, top: 4),
                    child: KeyedSubtree(
                      key: const Key('iban661_count'),
                      child: Text(
                        'iban661_count'.tr
                            .replaceAll('{n}', '${accounts.length}')
                            .replaceAll('{max}', '${_data.maxAccounts}'),
                        style: T661.caption(context).copyWith(fontWeight: FontWeight.w600),
                      ),
                    ),
                  ),
                  for (final a in accounts) _card(a),
                ],
              ],
            ),
          ),
        ),
        Container(
          decoration: BoxDecoration(
            color: U661.bg(context),
            border: Border(top: BorderSide(color: U661.line(context))),
          ),
          padding: EdgeInsets.fromLTRB(U661.gutter, 12, U661.gutter, 10 + appBottomInsetInsideSafeArea(context)),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (full) ...[
                Text(
                  'iban661_too_many'.tr.replaceAll('{max}', '${_data.maxAccounts}'),
                  textAlign: TextAlign.center,
                  style: T661.caption(context),
                ),
                const SizedBox(height: U661.s1),
              ],
              Primary661(
                key: const Key('iban661_add'),
                label: 'iban661_add'.tr,
                accent: accent,
                icon: Icons.add_rounded,
                loading: _adding,
                onTap: (_adding || full) ? null : _add,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

// ── Résumé (Gérer mes paiements) ───────────────────────────────────────────

/// Compte de versement par défaut + « Gérer mes comptes ». N'affiche RIEN
/// tant que le serveur ne propose pas plusieurs comptes (404 → écran d'avant).
class DefaultBankAccountSummary661 extends StatefulWidget {
  const DefaultBankAccountSummary661({super.key, required this.onManage, this.api});

  final Future<void> Function() onManage;
  final BankAccounts661Api? api;

  @override
  State<DefaultBankAccountSummary661> createState() => _DefaultBankAccountSummary661State();
}

class _DefaultBankAccountSummary661State extends State<DefaultBankAccountSummary661> {
  BankAccountsData661? _data;
  late final BankAccounts661Api _api = widget.api ?? BankAccounts661Api();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final d = await _api.probe();
    if (mounted) setState(() => _data = d);
  }

  @override
  Widget build(BuildContext context) {
    final d = _data;
    if (d == null || d.accounts.isEmpty) return const SizedBox.shrink();
    final def = d.defaultAccount;
    final subtitle = def == null
        ? 'iban661_default_missing'.tr
        : [def.shortLabel, if (def.currency.isNotEmpty) def.currency].join(' · ');
    return ProfileGroupCard(
      key: const Key('iban661_summary'),
      children: [
        ProfileRow(
          icon: def == null ? Icons.warning_amber_rounded : Icons.account_balance_wallet_outlined,
          color: def == null ? const Color(0xFFE8920A) : const Color(0xFF1A73E8),
          title: 'iban661_payout_account'.tr,
          subtitle: subtitle,
          trailing: InterText(
            text: 'iban661_manage'.tr,
            fontSize: 12.5.sp,
            fontWeight: FontWeight.w700,
            color: const Color(0xFF1A73E8),
          ),
          onTap: () async {
            await widget.onManage();
            _load();
          },
        ),
      ],
    );
  }
}
