import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/server_error_message.dart' show displayError667;
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bank_account0912.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/profile/widgets/edit_profile_widgets.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/views/sitter_iban/bank_accounts661.dart';

/// Pays dont le nom est déjà traduit dans le paquet need650 (14 pays) ; les
/// autres pays de banque ont leur clé `bank0912_country_XX`.
const Set<String> _kNeed650Countries = <String>{
  'BE', 'CA', 'CH', 'DE', 'ES', 'FR', 'GB', 'IT', 'JP', 'KR', 'NL', 'PL', 'PT', 'US',
};

/// Nom du pays de la banque, dans la langue de l'app.
String bankCountryName0912(String iso) {
  final c = iso.trim().toUpperCase();
  if (_kNeed650Countries.contains(c)) return 'need650_country_$c'.tr;
  final key = 'bank0912_country_$c';
  final t = key.tr;
  return t == key ? c : t;
}

/// « Mon compte bancaire » — le prestataire (gardien / promeneur) enregistre
/// le compte où ses gains sont virés.
///
/// 09/12/2026 (Daniel : « vérifie que l'ajout d'IBAN étranger est compatible :
/// USA, Corée, Japon, Pologne, Suisse, etc. ») : on choisit d'abord le PAYS
/// DE LA BANQUE (par défaut celui du compte), puis l'écran ne montre que les
/// champs de ce pays — IBAN dans l'espace SEPA (UE, Suisse, Royaume-Uni,
/// Pologne…), numéro ABA + compte aux États-Unis, code banque + compte en
/// Corée, banque + agence + compte au Japon, sort code au Royaume-Uni, etc.
/// Validation immédiate (utils/bank_account0912.dart), le serveur revalide.
/// Même point d'entrée et même nom de classe qu'avant.
///
/// 10/12/2026 (build 661) — plusieurs comptes : si le serveur répond à
/// GET /bank-accounts (interrupteur MULTI_IBAN_661 allumé), l'écran devient
/// « Mes comptes bancaires » (liste, ajout, défaut, suppression,
/// views/sitter_iban/bank_accounts661.dart). Sinon (404 MULTI_IBAN_OFF, ancien
/// serveur, panne) : exactement l'écran à un seul compte d'avant.
/// [addMode661] = le même formulaire, envoyé en POST /bank-accounts (ajout
/// d'un compte à la liste, le compte actuel n'est jamais remplacé).
class IbanSetupScreen extends StatefulWidget {
  const IbanSetupScreen({super.key, this.addMode661 = false, this.api661});

  final bool addMode661;
  final BankAccounts661Api? api661;

  @override
  State<IbanSetupScreen> createState() => _IbanSetupScreenState();
}

class _IbanSetupScreenState extends State<IbanSetupScreen> {
  final _formKey = GlobalKey<FormState>();
  final _holderCtrl = TextEditingController();
  final Map<String, TextEditingController> _ctrls = <String, TextEditingController>{};
  final _streetCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _postcodeCtrl = TextEditingController();
  final _stateCtrl = TextEditingController();

  bool _isLoading = false;
  bool _loading = true;
  String _loadError = '';

  // Compte déjà enregistré (jamais le numéro complet : 4 derniers chiffres).
  bool _isSaved = false;
  bool _ibanVerified = false;
  String _savedMasked = '';
  String _savedCountry = '';
  String _savedCurrency = '';

  // Saisie en cours.
  String _country = 'FR';
  bool _preferIban = false; // Royaume-Uni : IBAN au lieu du sort code
  String _currency = 'EUR';
  String _walletCurrency = '';
  String _category = '';
  Map<String, String> _serverErrors = <String, String>{};

  // 661 — plusieurs comptes (null = écran à un seul compte, comme avant).
  BankAccountsData661? _multi;
  bool _makeDefault661 = false;
  late final BankAccounts661Api _api661 = widget.api661 ?? BankAccounts661Api();
  bool get _add661 => widget.addMode661;

  static const Color _green = Color(0xFF078A3C);
  static const Color _amber = Color(0xFFE28800);

  Color get _accent {
    final role =
        (GetStorage().read(StorageKeys.userRole) ?? '').toString().toLowerCase();
    if (role == 'walker') return AppColors.walkerAccent;
    if (role == 'sitter') return AppColors.sitterAccent;
    return AppColors.primaryColor;
  }

  BankScheme0912 get _scheme => BankAccount0912.schemeFor(_country, preferIban: _preferIban);

  TextEditingController _ctrl(String key) =>
      _ctrls.putIfAbsent(key, () => TextEditingController());

  @override
  void initState() {
    super.initState();
    _loadCurrent();
  }

  @override
  void dispose() {
    _holderCtrl.dispose();
    for (final c in _ctrls.values) {
      c.dispose();
    }
    _streetCtrl.dispose();
    _cityCtrl.dispose();
    _postcodeCtrl.dispose();
    _stateCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCurrent() async {
    setState(() {
      _loading = true;
      _loadError = '';
    });
    String country = '';
    Map<String, dynamic> prefill = const <String, dynamic>{};
    // 661 — la liste des comptes d'abord ; 404 (interrupteur éteint) ou
    // toute panne = écran d'avant, sans rien changer.
    if (!_add661) {
      final multi = await _api661.probe();
      if (multi != null) {
        if (mounted) {
          setState(() {
            _multi = multi;
            _loading = false;
          });
        }
        return;
      }
    }
    if (!_add661) {
    try {
      final client = Get.find<ApiClient>();
      final response = await client.get(ApiEndpoints.sitterMeIban, requiresAuth: true);
      if (response is Map<String, dynamic>) {
        _holderCtrl.text = (response['ibanHolder'] ?? '').toString();
        _ctrl('bic').text = (response['ibanBic'] ?? '').toString();
        final masked = (response['bankAccountMasked'] ?? '').toString();
        _savedMasked = masked.isNotEmpty ? masked : (response['ibanNumberMasked'] ?? '').toString();
        _ibanVerified = response['ibanVerified'] == true;
        _isSaved = _savedMasked.isNotEmpty;
        _savedCountry = (response['bankCountry'] ?? '').toString().toUpperCase();
        _savedCurrency = (response['bankAccountCurrency'] ?? '').toString().toUpperCase();
        country = _savedCountry;
        _category = (response['accountCategory'] ?? '').toString();
        if (response['bankAccountType'] == 'iban' && _savedCountry == 'GB') _preferIban = true;
        final addr = response['payoutAddress'];
        if (addr is Map) prefill = Map<String, dynamic>.from(addr);
      }
    } on ApiException catch (e) {
      // 404 = pas encore de compte : formulaire vide, pas une erreur.
      if (e.statusCode != 404) {
        _loadError = e.message.isNotEmpty ? displayError667(e.message) : 'iban_load_error'.tr; // 667
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'iban_setup_screen', error: e, stack: st);
      _loadError = 'iban_load_error'.tr;
    }
    }
    // Pays par défaut, devise du portefeuille et adresse pré-remplie (serveur
    // du 09/12). Un serveur plus ancien répond 404 : on garde la France.
    if (_loadError.isEmpty) {
      try {
        final client = Get.find<ApiClient>();
        final r = await client.get(ApiEndpoints.sitterIbanBankFields, requiresAuth: true);
        if (r is Map<String, dynamic>) {
          if (country.isEmpty) country = (r['defaultCountry'] ?? '').toString().toUpperCase();
          _walletCurrency = (r['walletCurrency'] ?? '').toString().toUpperCase();
          if (prefill.isEmpty && r['prefill'] is Map) {
            prefill = Map<String, dynamic>.from(r['prefill'] as Map);
          }
        }
      } catch (_) {
        // Non bloquant.
      }
    }
    if (!BankAccount0912.supportedCountries.contains(country)) country = 'FR';
    _country = country;
    _streetCtrl.text = (prefill['street'] ?? '').toString();
    _cityCtrl.text = (prefill['city'] ?? '').toString();
    _stateCtrl.text = (prefill['state'] ?? '').toString().toUpperCase();
    _postcodeCtrl.text = (prefill['postcode'] ?? '').toString();
    _currency = _savedCurrency.isNotEmpty && _scheme.currencies.contains(_savedCurrency)
        ? _savedCurrency
        : BankAccount0912.defaultCurrency(_scheme, _walletCurrency);
    if (mounted) setState(() => _loading = false);
  }

  void _setCountry(String c) {
    if (c == _country) return;
    setState(() {
      _country = c;
      _preferIban = false;
      _category = '';
      _serverErrors = <String, String>{};
      for (final k in <String>['iban', 'accountNumber', 'routingNumber', 'bankCode', 'branchCode',
          'sortCode', 'institutionNumber', 'transitNumber', 'bsb']) {
        _ctrls[k]?.clear();
      }
      if (!(_scheme.stateRequired && _scheme.states.contains(_stateCtrl.text))) _stateCtrl.clear();
      _currency = BankAccount0912.defaultCurrency(_scheme, _walletCurrency);
    });
  }

  void _setGbMode(bool iban) {
    setState(() {
      _preferIban = iban;
      _serverErrors = <String, String>{};
      if (!_scheme.currencies.contains(_currency)) {
        _currency = BankAccount0912.defaultCurrency(_scheme, _walletCurrency);
      }
    });
  }

  // ── Messages d'erreur (mêmes codes que le serveur) ─────────────────────────
  String _errText(String code, {BankField0912? field}) {
    switch (code) {
      case 'length':
        if (field != null && field.min > 0 && field.min == field.max) {
          return 'bank0912_err_length_exact'.tr.replaceAll('{n}', '${field.max}');
        }
        if (field != null) {
          return 'bank0912_err_length_range'.tr
              .replaceAll('{min}', '${field.min == 0 ? 1 : field.min}')
              .replaceAll('{max}', '${field.max}');
        }
        return 'bank0912_err_required'.tr;
      case 'iban_country_mismatch':
        return 'bank0912_err_iban_country_mismatch'.tr.replaceAll('{cc}', _country);
      default:
        final key = 'bank0912_err_$code';
        final t = key.tr;
        return t == key ? 'bank0912_fix_errors'.tr : t;
    }
  }

  String? _server(String key) {
    final c = _serverErrors[key];
    return c == null ? null : _errText(c, field: _scheme.fields.where((f) => f.key == key).firstOrNull);
  }

  void _clearServer(String key) {
    if (_serverErrors.containsKey(key)) setState(() => _serverErrors.remove(key));
  }

  String _labelFor(BankField0912 f) {
    if (f.key == 'iban') return 'bank0912_iban_label'.tr;
    return 'bank0912_${f.key}_label'.tr;
  }

  String _helpFor(BankField0912 f) {
    switch (f.key) {
      case 'iban':
        return 'bank0912_iban_help'.tr.replaceAll('{cc}', _country);
      case 'accountNumber':
        return 'bank0912_accountNumber_help_$_country'.tr;
      case 'bankCode':
        return 'bank0912_bankCode_help_$_country'.tr;
      default:
        return 'bank0912_${f.key}_help'.tr;
    }
  }

  // ── Listes à choisir (pays, État) ──────────────────────────────────────────
  Future<String?> _pickFromList({
    required String title,
    required List<String> values,
    required String Function(String) labelOf,
    String Function(String)? leadingOf,
    required String selected,
    bool searchable = false,
    String? searchHint,
  }) {
    final accent = _accent;
    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: AppColors.card(context),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22.r))),
      builder: (sheetCtx) {
        String q = '';
        return StatefulBuilder(builder: (ctx, setSheet) {
          final shown = values.where((v) {
            if (q.isEmpty) return true;
            final l = q.toLowerCase();
            return labelOf(v).toLowerCase().contains(l) || v.toLowerCase().contains(l);
          }).toList();
          return SizedBox(
            height: MediaQuery.of(ctx).size.height * 0.75,
            child: Column(
              children: [
                const ProfileSheetHandle(),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: 18.w),
                  child: PoppinsText(
                    text: title,
                    fontSize: 16.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(ctx),
                  ),
                ),
                if (searchable)
                  Padding(
                    padding: EdgeInsets.fromLTRB(16.w, 10.h, 16.w, 4.h),
                    child: TextField(
                      key: const Key('bank0912_sheet_search'),
                      onChanged: (v) => setSheet(() => q = v.trim()),
                      decoration: InputDecoration(
                        hintText: searchHint ?? 'bank0912_country_search'.tr,
                        prefixIcon: Icon(Icons.search_rounded, color: accent),
                        filled: true,
                        fillColor: AppColors.card(ctx),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14.r)),
                      ),
                    ),
                  ),
                Expanded(
                  child: ListView.builder(
                    padding: EdgeInsets.only(bottom: 12.h + appBottomInset(ctx)),
                    itemCount: shown.length,
                    itemBuilder: (_, i) {
                      final v = shown[i];
                      final isSel = v == selected;
                      return InkWell(
                        key: Key('bank0912_pick_$v'),
                        onTap: () => Navigator.of(ctx).pop(v),
                        child: Padding(
                          padding: EdgeInsets.symmetric(horizontal: 18.w, vertical: 12.h),
                          child: Row(
                            children: [
                              if (leadingOf != null) ...[
                                Text(leadingOf(v), style: TextStyle(fontSize: 20.sp)),
                                SizedBox(width: 12.w),
                              ],
                              Expanded(
                                child: InterText(
                                  text: labelOf(v),
                                  fontSize: 14.5.sp,
                                  fontWeight: isSel ? FontWeight.w700 : FontWeight.w500,
                                  color: AppColors.textPrimary(ctx),
                                  maxLines: 2,
                                ),
                              ),
                              if (isSel) Icon(Icons.check_rounded, color: accent, size: 20.sp),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          );
        });
      },
    );
  }

  Future<void> _chooseCountry() async {
    final c = await _pickFromList(
      title: 'bank0912_country_label'.tr,
      values: BankAccount0912.supportedCountries,
      labelOf: bankCountryName0912,
      leadingOf: BankAccount0912.flag,
      selected: _country,
      searchable: true,
    );
    if (c != null) _setCountry(c);
  }

  Future<void> _chooseState() async {
    final s = await _pickFromList(
      title: 'bank0912_state_$_country'.tr,
      values: _scheme.states,
      labelOf: (v) => v,
      selected: _stateCtrl.text,
      searchable: true,
      searchHint: 'bank0912_state_$_country'.tr,
    );
    if (s != null) {
      setState(() {
        _stateCtrl.text = s;
        _serverErrors.remove('address.state');
      });
    }
  }

  // ── Enregistrement ─────────────────────────────────────────────────────────
  Future<void> _save() async {
    setState(() => _serverErrors = <String, String>{});
    final formOk = _formKey.currentState?.validate() ?? false;
    final scheme = _scheme;
    final categoryMissing = scheme.fields.any((f) => f.kind == BankFieldKind0912.select) &&
        !(scheme.fields.firstWhere((f) => f.kind == BankFieldKind0912.select).options.contains(_category));
    if (!formOk || categoryMissing) {
      if (categoryMissing) setState(() => _serverErrors = <String, String>{'accountCategory': 'required'});
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'bank0912_fix_errors'.tr);
      return;
    }
    final values = <String, String>{
      for (final f in scheme.fields)
        f.key: f.kind == BankFieldKind0912.select ? _category : _ctrl(f.key).text,
    };
    final body = BankAccount0912.buildBody(
      scheme: scheme,
      holder: _holderCtrl.text,
      currency: _currency,
      values: values,
      address: scheme.usesIban || !scheme.addressRequired
          ? null
          : <String, String>{
              'street': _streetCtrl.text,
              'city': _cityCtrl.text,
              'state': _stateCtrl.text,
              'postcode': _postcodeCtrl.text,
            },
    );
    if (_add661) {
      await _saveAdd661(body);
      return;
    }
    setState(() => _isLoading = true);
    try {
      final client = Get.find<ApiClient>();
      final response = await client.put(ApiEndpoints.sitterMeIban, body: body, requiresAuth: true);
      if (response is Map<String, dynamic>) {
        final masked = (response['bankAccountMasked'] ?? response['ibanNumberMasked'] ?? '').toString();
        setState(() {
          _savedMasked = masked;
          _savedCountry = (response['bankCountry'] ?? _country).toString();
          _savedCurrency = (response['bankAccountCurrency'] ?? _currency).toString();
          _ibanVerified = response['ibanVerified'] == true;
          _isSaved = true;
          for (final f in scheme.fields) {
            if (f.key != 'bic' && f.kind != BankFieldKind0912.select) _ctrl(f.key).clear();
          }
        });
        // v23.1 part 44 — le serveur dit si le bénéficiaire Airwallex a été
        // créé ; sinon le compte est enregistré mais le virement attendra.
        final beneficiarySynced = response['beneficiarySynced'] == true;
        final beneficiaryError = (response['beneficiaryError'] ?? '').toString();
        if (beneficiarySynced) {
          CustomSnackbar.showSuccess(title: 'common_success'.tr, message: 'iban_saved_success'.tr);
        } else {
          CustomSnackbar.showWarning(
            title: 'iban_partial_save_title'.tr,
            message: beneficiaryError.isNotEmpty
                ? '${'iban_partial_save_message'.tr}\n$beneficiaryError'
                : 'iban_partial_save_message'.tr,
          );
        }
      }
    } on ApiException catch (e) {
      final details = e.details;
      final errs = details is Map ? details['errors'] : null;
      if (e.statusCode == 400 && errs is Map && errs.isNotEmpty) {
        setState(() {
          _serverErrors = errs.map((k, v) => MapEntry(k.toString(), v.toString()));
        });
        _formKey.currentState?.validate();
        CustomSnackbar.showError(title: 'common_error'.tr, message: 'bank0912_fix_errors'.tr);
      } else {
        CustomSnackbar.showError(title: 'common_error'.tr, message: 'iban_save_failed'.tr);
      }
    } catch (_) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'iban_save_failed'.tr);
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  /// 661 — ajout d'un compte à la liste (POST /bank-accounts). Le compte
  /// actuel reste enregistré ; succès = retour à la liste.
  Future<void> _saveAdd661(Map<String, dynamic> body) async {
    setState(() => _isLoading = true);
    try {
      await _api661.add(body, makeDefault: _makeDefault661);
      if (!mounted) return;
      CustomSnackbar.showSuccess(title: 'common_success'.tr, message: 'iban661_added'.tr);
      Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      final details = e.details;
      final errs = details is Map ? details['errors'] : null;
      final code = bankAccountsErrorCode661(e);
      if (e.statusCode == 400 && errs is Map && errs.isNotEmpty) {
        setState(() {
          _serverErrors = errs.map((k, v) => MapEntry(k.toString(), v.toString()));
        });
        _formKey.currentState?.validate();
        CustomSnackbar.showError(title: 'common_error'.tr, message: 'bank0912_fix_errors'.tr);
      } else if (code == 'PAYOUT_IN_PROGRESS') {
        CustomSnackbar.showWarning(title: 'iban661_title'.tr, message: 'iban661_payout_in_progress'.tr);
      } else {
        final max = details is Map && details['maxAccounts'] is num ? (details['maxAccounts'] as num).toInt() : 10;
        CustomSnackbar.showError(title: 'common_error'.tr, message: bankAccountsErrorText661(code, max: max));
      }
    } catch (_) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'iban661_error'.tr);
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Widget _makeDefaultCard661(Color accent) {
    return ProfileFormCard(
      children: [
        SwitchListTile.adaptive(
          key: const Key('iban661_make_default_switch'),
          contentPadding: EdgeInsets.zero,
          value: _makeDefault661,
          activeTrackColor: accent,
          onChanged: _isLoading ? null : (v) => setState(() => _makeDefault661 = v),
          title: InterText(
            text: 'iban661_make_default_label'.tr,
            fontSize: 13.5.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textPrimary(context),
            maxLines: 4,
          ),
        ),
      ],
    );
  }

  /// v23.1 part 44 — confirmation avant DELETE /iban (on ne supprime jamais
  /// en silence : sans compte, les virements sont en pause).
  Future<void> _confirmDelete() async {
    final confirmed = await Get.dialog<bool>(
      AlertDialog(
        backgroundColor: AppColors.card(context),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20.r)),
        title: PoppinsText(
          text: 'iban_delete_confirm_title'.tr,
          fontSize: 16.sp,
          fontWeight: FontWeight.w700,
          color: AppColors.textPrimary(context),
        ),
        content: InterText(
          text: 'iban_delete_confirm_message'.tr,
          fontSize: 13.sp,
          color: AppColors.textSecondary(context),
          maxLines: 5,
        ),
        actions: [
          TextButton(
            onPressed: () => Get.back(result: false),
            child: Text(
              'common_cancel'.tr,
              style: const TextStyle(color: AppColors.greyColor),
            ),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFE63131),
            ),
            onPressed: () => Get.back(result: true),
            child: Text(
              'iban_delete_button'.tr,
              style: const TextStyle(color: Colors.white),
            ),
          ),
        ],
      ),
      barrierDismissible: true,
    );
    if (confirmed != true) return;

    setState(() => _isLoading = true);
    try {
      final client = Get.find<ApiClient>();
      await client.delete(ApiEndpoints.sitterMeIban, requiresAuth: true);
      setState(() {
        _holderCtrl.clear();
        for (final c in _ctrls.values) {
          c.clear();
        }
        _savedMasked = '';
        _savedCountry = '';
        _savedCurrency = '';
        _ibanVerified = false;
        _isSaved = false;
      });
      CustomSnackbar.showSuccess(title: 'common_success'.tr, message: 'iban_delete_success'.tr);
    } catch (_) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'iban_delete_failed'.tr);
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  // ── Rendu ──────────────────────────────────────────────────────────────────
  Widget _help(String text) => Padding(
        padding: EdgeInsets.only(top: 6.h),
        child: InterText(
          text: text,
          fontSize: 11.5.sp,
          color: AppColors.textSecondary(context),
          maxLines: 4,
        ),
      );

  Widget _pills<T>({
    required String label,
    required List<T> values,
    required T selected,
    required String Function(T) labelOf,
    required ValueChanged<T> onPick,
    String? help,
    String? error,
    Key? keyPrefix,
  }) {
    final accent = _accent;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (label.isNotEmpty) ...[
          InterText(
            text: label,
            fontSize: 12.5.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary(context),
          ),
          SizedBox(height: 8.h),
        ],
        Wrap(
          spacing: 8.w,
          runSpacing: 8.h,
          children: [
            for (final v in values)
              PawChoicePill(
                key: Key('bank0912_pill_$v'),
                label: labelOf(v),
                selected: v == selected,
                color: accent,
                onTap: () => onPick(v),
              ),
          ],
        ),
        if (error != null)
          Padding(
            padding: EdgeInsets.only(top: 6.h),
            child: InterText(text: error, fontSize: 12.sp, color: AppColors.errorColor, maxLines: 3),
          ),
        if (help != null) _help(help),
      ],
    );
  }

  Widget _fieldInput(BankField0912 f) {
    final accent = _accent;
    final digits = f.kind == BankFieldKind0912.digits;
    final isIban = f.kind == BankFieldKind0912.iban;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ProfileInput(
          key: Key('bank0912_field_${f.key}'),
          label: _labelFor(f),
          hint: isIban
              ? (_isSaved && _savedCountry == _country ? _savedMasked : '$_country…')
              : (f.key == 'accountNumber' && _isSaved && _savedCountry == _country ? _savedMasked : null),
          controller: _ctrl(f.key),
          accent: accent,
          keyboardType: digits ? TextInputType.number : TextInputType.text,
          textCapitalization: digits ? TextCapitalization.none : TextCapitalization.characters,
          textInputAction: TextInputAction.next,
          prefix: Icon(
            isIban || f.key == 'accountNumber'
                ? Icons.account_balance_outlined
                : (f.key == 'bic' ? Icons.qr_code_2_rounded : Icons.tag_rounded),
            size: 20.sp,
            color: accent,
          ),
          inputFormatters: digits
              ? <TextInputFormatter>[
                  FilteringTextInputFormatter.allow(RegExp(r'[0-9 -]')),
                  LengthLimitingTextInputFormatter(f.max + 6),
                ]
              : isIban
                  ? <TextInputFormatter>[
                      FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9 ]')),
                      _IbanInputFormatter(),
                    ]
                  : <TextInputFormatter>[
                      FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9 -]')),
                    ],
          onChanged: (_) => _clearServer(f.key),
          validator: (v) {
            final server = _server(f.key);
            if (server != null) return server;
            final code = BankAccount0912.validateField(f, v ?? '', country: _country);
            return code == null ? null : _errText(code, field: f);
          },
        ),
        _help(_helpFor(f)),
      ],
    );
  }

  Widget _countryCard(Color accent) {
    return ProfileFormCard(
      title: 'bank0912_country_label'.tr,
      icon: Icons.public_rounded,
      accent: accent,
      children: [
        Material(
          color: Colors.transparent,
          child: InkWell(
            key: const Key('bank0912_country_row'),
            borderRadius: BorderRadius.circular(14.r),
            onTap: _isLoading ? null : _chooseCountry,
            child: Container(
              padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
              decoration: BoxDecoration(
                color: AppColors.card(context),
                borderRadius: BorderRadius.circular(14.r),
                border: Border.all(color: AppColors.divider(context)),
              ),
              child: Row(
                children: [
                  Text(BankAccount0912.flag(_country), style: TextStyle(fontSize: 22.sp)),
                  SizedBox(width: 12.w),
                  Expanded(
                    child: PoppinsText(
                      text: bankCountryName0912(_country),
                      fontSize: 15.sp,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary(context),
                      maxLines: 2,
                    ),
                  ),
                  InterText(
                    text: 'bank0912_country_change'.tr,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.accentOn(context, accent),
                  ),
                  Icon(Icons.chevron_right_rounded, color: accent, size: 20.sp),
                ],
              ),
            ),
          ),
        ),
        _help('bank0912_country_help'.tr),
      ],
    );
  }

  Widget _statusCard(Color accent) {
    final sub = <String>[
      if (_savedCountry.isNotEmpty) '${BankAccount0912.flag(_savedCountry)} ${bankCountryName0912(_savedCountry)}',
      if (_savedCurrency.isNotEmpty) _savedCurrency,
    ].join(' · ');
    return ProfileFormCard(
      title: 'bank0912_saved_title'.tr,
      icon: Icons.account_balance_rounded,
      accent: accent,
      children: [
        Row(
          children: [
            Container(
              width: 40.w,
              height: 40.w,
              decoration: BoxDecoration(
                color: (_ibanVerified ? _green : _amber).withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(12.r),
              ),
              child: Icon(
                _ibanVerified ? Icons.verified_rounded : Icons.hourglass_top_rounded,
                color: _ibanVerified ? _green : _amber,
                size: 20.sp,
              ),
            ),
            SizedBox(width: 12.w),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  PoppinsText(
                    key: const Key('bank0912_saved_masked'),
                    text: _savedMasked,
                    fontSize: 15.sp,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary(context),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (sub.isNotEmpty) ...[
                    SizedBox(height: 2.h),
                    InterText(text: sub, fontSize: 12.sp, color: AppColors.textSecondary(context), maxLines: 2),
                  ],
                  SizedBox(height: 4.h),
                  ProfileStatusPill(
                    icon: _ibanVerified ? Icons.check_circle_rounded : Icons.schedule_rounded,
                    text: _ibanVerified ? 'iban_status_verified'.tr : 'iban_status_pending'.tr,
                    color: _ibanVerified ? _green : _amber,
                  ),
                ],
              ),
            ),
          ],
        ),
        _help('bank0912_replace_hint'.tr),
      ],
    );
  }

  Widget _accountCard(Color accent) {
    final scheme = _scheme;
    final local = BankAccount0912.schemeFor(_country);
    final selectField = scheme.fields.where((f) => f.kind == BankFieldKind0912.select).firstOrNull;
    return ProfileFormCard(
      title: scheme.usesIban ? 'bank0912_section_account'.tr : 'bank0912_account_word'.tr,
      icon: Icons.edit_outlined,
      accent: accent,
      children: [
        if (local.ibanAlternative)
          _pills<bool>(
            label: '',
            values: const <bool>[false, true],
            selected: _preferIban,
            labelOf: (v) => v ? 'bank0912_gb_iban'.tr : 'bank0912_gb_local'.tr,
            onPick: _setGbMode,
          ),
        ProfileInput(
          key: const Key('bank0912_field_holder'),
          label: 'bank0912_holder_label'.tr,
          hint: 'bank0912_holder_hint'.tr,
          controller: _holderCtrl,
          accent: accent,
          textCapitalization: TextCapitalization.words,
          textInputAction: TextInputAction.next,
          prefix: Icon(Icons.person_outline_rounded, size: 20.sp, color: accent),
          onChanged: (_) => _clearServer('accountHolder'),
          validator: (v) {
            final server = _server('accountHolder');
            if (server != null) return server;
            final code = BankAccount0912.validateHolder(v ?? '', scheme);
            return code == null ? null : _errText(code);
          },
        ),
        if (!scheme.usesIban && scheme.holderScript == 'latin_or_katakana') _help('bank0912_holder_help_jp'.tr),
        for (final f in scheme.fields)
          if (f.kind != BankFieldKind0912.select) _fieldInput(f),
        if (selectField != null)
          _pills<String>(
            label: 'bank0912_accountCategory_label'.tr,
            values: selectField.options,
            selected: _category,
            labelOf: (v) => 'bank0912_cat_$v'.tr,
            onPick: (v) => setState(() {
              _category = v;
              _serverErrors.remove('accountCategory');
            }),
            error: _serverErrors.containsKey('accountCategory')
                ? _errText(_serverErrors['accountCategory']!)
                : null,
          ),
        if (scheme.currencies.length > 1)
          _pills<String>(
            label: 'bank0912_currency_label'.tr,
            values: scheme.currencies,
            selected: _currency,
            labelOf: (v) => v,
            onPick: (v) => setState(() => _currency = v),
            help: 'bank0912_currency_help'.tr,
            error: _serverErrors.containsKey('accountCurrency')
                ? _errText(_serverErrors['accountCurrency']!)
                : null,
          )
        else
          _help('${'bank0912_currency_label'.tr} : ${scheme.currencies.first}'),
        if (_country == 'JP' && !scheme.usesIban) _help('bank0912_jp_note'.tr),
      ],
    );
  }

  Widget _addressCard(Color accent) {
    final scheme = _scheme;
    return ProfileFormCard(
      title: 'bank0912_section_address'.tr,
      icon: Icons.home_outlined,
      accent: accent,
      children: [
        _help('bank0912_address_help'.tr),
        ProfileInput(
          key: const Key('bank0912_field_street'),
          label: 'bank0912_street_label'.tr,
          controller: _streetCtrl,
          accent: accent,
          textInputAction: TextInputAction.next,
          onChanged: (_) => _clearServer('address.street'),
          validator: (v) => _server('address.street') ??
              ((v ?? '').trim().isEmpty ? _errText('required') : null),
        ),
        ProfileInput(
          key: const Key('bank0912_field_city'),
          label: 'bank0912_city_label'.tr,
          controller: _cityCtrl,
          accent: accent,
          textInputAction: TextInputAction.next,
          onChanged: (_) => _clearServer('address.city'),
          validator: (v) => _server('address.city') ??
              ((v ?? '').trim().isEmpty ? _errText('required') : null),
        ),
        if (scheme.stateRequired)
          ProfileInput(
            key: const Key('bank0912_field_state'),
            label: 'bank0912_state_$_country'.tr,
            hint: 'bank0912_state_pick'.tr,
            controller: _stateCtrl,
            accent: accent,
            readOnly: true,
            onTap: _chooseState,
            suffix: Icon(Icons.expand_more_rounded, color: accent),
            validator: (v) {
              final server = _server('address.state');
              if (server != null) return server;
              final s = (v ?? '').trim();
              if (s.isEmpty) return _errText('required');
              return scheme.states.contains(s) ? null : _errText('state_invalid');
            },
          ),
        ProfileInput(
          key: const Key('bank0912_field_postcode'),
          label: 'bank0912_postcode_label'.tr,
          controller: _postcodeCtrl,
          accent: accent,
          keyboardType: _country == 'US' || _country == 'KR' || _country == 'AU' || _country == 'JP'
              ? TextInputType.number
              : TextInputType.text,
          textCapitalization: TextCapitalization.characters,
          textInputAction: TextInputAction.done,
          onChanged: (_) => _clearServer('address.postcode'),
          validator: (v) {
            final server = _server('address.postcode');
            if (server != null) return server;
            final code = BankAccount0912.validatePostcode(_country, v ?? '', required: true);
            return code == null ? null : _errText(code);
          },
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final accent = _accent;
    final scheme = _scheme;
    final multi = _multi;
    if (multi != null && !_add661) {
      // 661 — « Mes comptes bancaires » (serveur allumé).
      return ProfileSubPageScaffold(
        title: 'iban661_title'.tr,
        accent: accent,
        refined661: true,
        scroll: false,
        padding: EdgeInsets.zero,
        body: BankAccountsList661(
          initial: multi,
          accent: accent,
          api: _api661,
          onAdd: () async {
            final added = await Navigator.of(context).push<bool>(
              MaterialPageRoute<bool>(
                builder: (_) => IbanSetupScreen(addMode661: true, api661: _api661),
              ),
            );
            return added == true;
          },
        ),
      );
    }
    return ProfileSubPageScaffold(
      title: _add661 ? 'iban661_add_title'.tr : 'bank0912_title'.tr,
      accent: accent,
      scroll: false,
      padding: EdgeInsets.zero,
      body: _loading
          ? Center(
              child: CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(accent),
              ),
            )
          : _loadError.isNotEmpty
              ? ProfileEmptyState(
                  icon: Icons.account_balance_outlined,
                  title: 'iban_load_error_title'.tr,
                  message: _loadError,
                  accent: accent,
                  error: true,
                  actionLabel: 'common_retry'.tr,
                  onAction: _loadCurrent,
                )
              : Column(
                  children: [
                    Expanded(
                      child: SingleChildScrollView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 24.h),
                        child: Form(
                          key: _formKey,
                          autovalidateMode: AutovalidateMode.onUserInteraction,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              ProfileInfoBanner(
                                icon: Icons.info_outline_rounded,
                                text: _add661 ? 'iban661_add_info'.tr : 'bank0912_info'.tr,
                                accent: accent,
                              ),
                              if (_isSaved && !_add661) _statusCard(accent),
                              _countryCard(accent),
                              _accountCard(accent),
                              if (!scheme.usesIban && scheme.addressRequired) _addressCard(accent),
                              if (_add661) _makeDefaultCard661(accent),
                            ],
                          ),
                        ),
                      ),
                    ),
                    Padding(
                      // v569 — barre d'action collée en bas, au-dessus de la
                      // barre système (Samsung : SafeArea sans effet).
                      padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w,
                          12.h + appBottomInsetInsideSafeArea(context)),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          ProfileSaveBar(
                            key: const Key('bank0912_save'),
                            label: _add661
                                ? 'iban661_add_save'.tr
                                : (_isSaved ? 'bank0912_update'.tr : 'bank0912_save'.tr),
                            accent: accent,
                            loading: _isLoading,
                            icon: Icons.check_rounded,
                            note: 'bank0912_security'.tr,
                            onTap: _isLoading ? null : _save,
                          ),
                          if (_isSaved && !_add661) ...[
                            SizedBox(height: 8.h),
                            ProfileSecondaryButton(
                              label: 'bank0912_delete'.tr,
                              accent: const Color(0xFFE63131),
                              icon: Icons.delete_outline_rounded,
                              onTap: _isLoading ? null : _confirmDelete,
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
    );
  }
}

/// Espace tous les 4 caractères (IBAN).
class _IbanInputFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final text = newValue.text.replaceAll(' ', '').toUpperCase();
    final buffer = StringBuffer();
    for (int i = 0; i < text.length; i++) {
      if (i > 0 && i % 4 == 0) buffer.write(' ');
      buffer.write(text[i]);
    }
    final formatted = buffer.toString();
    return TextEditingValue(
      text: formatted,
      selection: TextSelection.collapsed(offset: formatted.length),
    );
  }
}
