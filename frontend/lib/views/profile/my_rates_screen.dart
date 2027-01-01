// v19.1.5 — Dedicated "Mes tarifs" screen, pulled out of the Edit profile
// form so sitters/walkers can tweak rates without scrolling through the full
// profile form. Reuses the existing edit controllers to keep backend wiring
// unchanged.
//
// v565 — point 39 : modernisé avec le kit Profil (cartes groupées Tarifs /
// Options ; la devise n'est plus un choix depuis la 676, champs ProfileInput avec suffixe devise, bouton
// « Enregistrer » collant, états chargement / erreur « Réessayer »).

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart' show T661;
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/edit_sitter_profile_controller.dart';
import 'package:hopetsit/controllers/edit_walker_profile_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_endpoints.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/home_currency676.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/rate646.dart';
import 'package:hopetsit/views/profile/widgets/edit_profile_widgets.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/currency_line676.dart';

class MyRatesScreen extends StatelessWidget {
  final String role; // 'sitter' | 'walker'

  /// 646 — rubrique à montrer en arrivant : 'day' (Garde — par jour ou par
  /// nuit), 'visit', 'walk', 'auto' (celle qui est vide ; en venant d'une
  /// notification) ou '' (ouverture normale depuis le profil : rien ne bouge).
  final String focus;

  const MyRatesScreen({super.key, required this.role, this.focus = ''});

  Color get _accent => role == 'walker'
      ? const Color(0xFF078A3C)
      : const Color(0xFF2B6AFD);

  @override
  Widget build(BuildContext context) {
    if (role == 'walker') {
      return _WalkerRates(accent: _accent, focus: focus);
    }
    return _SitterRates(accent: _accent, focus: focus);
  }
}

/// Coquille commune : scaffold + états + bouton collant.
class _RatesShell extends StatelessWidget {
  final Color accent;
  final RxBool isFetching;
  final RxString loadError;
  final RxBool isLoading;
  final VoidCallback onRetry;
  final VoidCallback onSave;
  final List<Widget> children;

  const _RatesShell({
    required this.accent,
    required this.isFetching,
    required this.loadError,
    required this.isLoading,
    required this.onRetry,
    required this.onSave,
    required this.children,
  });

  @override
  Widget build(BuildContext context) {
    return ProfileSubPageScaffold(
      title: 'my_rates_section_title'.tr,
      accent: accent,
      scroll: false,
      padding: EdgeInsets.zero,
      body: Obx(() {
        if (isFetching.value) {
          return Center(
            child: CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(accent),
            ),
          );
        }
        if (loadError.value.isNotEmpty) {
          return ProfileEmptyState(
            icon: Icons.cloud_off_rounded,
            title: 'my_rates_load_error_title'.tr,
            message: loadError.value,
            accent: accent,
            error: true,
            actionLabel: 'common_retry'.tr,
            onAction: onRetry,
          );
        }
        return Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 24.h),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: children,
                ),
              ),
            ),
            Padding(
              // v569 — barre d'action collée en bas : le SafeArea de
              // ProfileSubPageScaffold n'applique rien sur le Samsung de
              // Daniel → le bouton passait sous la barre système.
              padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w,
                  12.h + appBottomInsetInsideSafeArea(context)),
              child: Obx(() => ProfileSaveBar(
                    // 646 — « Enregistrer mes tarifs » (avant : « Mettre à
                    // jour le profil », qui ne disait pas ce qu'on enregistre).
                    label: isLoading.value
                        ? 'pam646_rates_saving'.tr
                        : 'pam646_rates_save'.tr,
                    accent: accent,
                    loading: isLoading.value,
                    icon: Icons.check_rounded,
                    onTap: isLoading.value ? null : onSave,
                  )),
            ),
          ],
        );
      }),
    );
  }
}

class _WalkerRates extends StatefulWidget {
  final Color accent;
  final String focus;
  const _WalkerRates({required this.accent, this.focus = ''});

  @override
  State<_WalkerRates> createState() => _WalkerRatesState();
}

class _WalkerRatesState extends State<_WalkerRates> with _RatesFocus646<_WalkerRates> {
  late final EditWalkerProfileController controller;
  Color get accent => widget.accent;

  @override
  void initState() {
    super.initState();
    controller = Get.put(EditWalkerProfileController());
    startFocus646(
      wanted: widget.focus,
      isFetching: controller.isFetching,
      loadError: controller.loadError,
      resolveAuto: () => autoFocus646(
        role: 'walker',
        hasWalkRate: _amount646(controller.halfHourRateController.text) > 0 ||
            _amount646(controller.hourlyRateController.text) > 0 ||
            _amount646(controller.twoHourRateController.text) > 0,
      ),
    );
    _currencyWorker676 = ever<bool>(controller.isFetching, (bool busy) {
      if (!busy) _syncCurrency676();
    });
    // Contrôleur déjà chargé avant l'ouverture de l'écran.
    if (!controller.isFetching.value) _syncCurrency676();
  }

  Worker? _currencyWorker676;

  /// 676 — un promeneur SANS aucun tarif n'a pas de monnaie dans ses tarifs : le
  /// contrôleur gardait « EUR », même à Dallas (le menu servait à le corriger).
  /// La route des tarifs dit la monnaie du compte : on lit la sienne.
  Future<void> _syncCurrency676() async {
    if (!mounted || controller.loadError.value.isNotEmpty) return;
    final bool hasRate = <TextEditingController>[
      controller.halfHourRateController,
      controller.hourlyRateController,
      controller.ninetyMinRateController,
      controller.twoHourRateController,
    ].any((TextEditingController c) => _amount646(c.text) > 0);
    if (hasRate) return;
    try {
      final dynamic r = await Get.find<ApiClient>().get(ApiEndpoints.walkersMyRates, requiresAuth: true);
      final String c = (r is Map ? r['currency'] ?? '' : '').toString().trim().toUpperCase();
      if (mounted && CurrencyHelper.supportedCurrencies.contains(c)) controller.selectedCurrency.value = c;
    } catch (e) {
      AppLogger.logError('My rates: currency not loaded', error: e);
    }
  }

  @override
  void dispose() {
    _currencyWorker676?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return _RatesShell(
      accent: accent,
      isFetching: controller.isFetching,
      loadError: controller.loadError,
      isLoading: controller.isLoading,
      onRetry: () => controller.loadProfileData(),
      onSave: () => controller.updateRatesOnly(),
      children: [
        SizedBox(height: 4.h),
        ProfileInfoBanner(
          icon: Icons.payments_rounded,
          text: 'my_rates_walker_hint'.tr,
          accent: accent,
        ),
        // 620 — grille par service : un tarif par balade.
        ProfileInfoBanner(
          icon: Icons.grid_view_rounded,
          text: 'dates620_rates_grid_hint'.tr,
          accent: accent,
        ),
        // 676 (décision de Daniel, 01/01/2027) — plus de menu de devise : la
        // monnaie suit le pays, une ligne le dit.
        Obx(() => CurrencyLine676(
              currency: controller.selectedCurrency.value,
              accent: accent,
              home: isHomeCurrency676(
                currency: controller.selectedCurrency.value,
                country: controller.profileCountry.value,
                dialCode: controller.selectedCountryCode.value,
              ),
            )),
        // v23.1.153 / v445 — 30 min / 1 h / 2 h (le 90 min est retiré ; le
        // contrôleur garde le champ pour compat données).
        ProfileFormCard(
          flat667: true,
          title: 'dates620_rates_walk_title'.tr, // 620 — par balade
          icon: Icons.directions_walk_rounded,
          accent: accent,
          children: [
            if (focus646 == 'walk') _FocusBox646(key: focusCardKey646, accent: accent, focus: 'walk'),
            Obx(() => _RateField(
                  label: 'walker_rate_30min_label'.tr,
                  hint: 'walker_rate_hint_8'.tr,
                  controller: controller.halfHourRateController,
                  focusNode: focus646 == 'walk' ? focusNode646 : null,
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
            Obx(() => _RateField(
                  label: 'walker_rate_60min_label'.tr,
                  hint: 'walker_rate_hint_15'.tr,
                  controller: controller.hourlyRateController,
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
            Obx(() => _RateField(
                  label: 'walker_rate_120min_label'.tr,
                  hint: 'walker_rate_hint_30'.tr,
                  controller: controller.twoHourRateController,
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
          ],
        ),
        ProfileFormCard(
          flat667: true,
          title: 'my_rates_section_extras'.tr,
          icon: Icons.tune_rounded,
          accent: accent,
          children: [
            Obx(() => _RateField(
                  // Lot D — « (€) » du libellé remplacé par la devise choisie.
                  label: 'rates_extra_pet_label'.tr.replaceAll('(€)', '(${CurrencyHelper.symbol(controller.selectedCurrency.value).trim()})'),
                  hint: '0',
                  controller: controller.extraPetRateController,
                  helper: 'xpet667_once'.tr, // 667 — l'unité, enfin dite
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
            _ExtraPetWarning676(controller: controller.extraPetRateController, currency: controller.selectedCurrency),
            _ResponseTimeField(
              controller: controller.responseTimeController,
              accent: accent,
            ),
          ],
        ),
      ],
    );
  }
}

class _SitterRates extends StatefulWidget {
  final Color accent;
  final String focus;
  const _SitterRates({required this.accent, this.focus = ''});

  @override
  State<_SitterRates> createState() => _SitterRatesState();
}

class _SitterRatesState extends State<_SitterRates> with _RatesFocus646<_SitterRates> {
  late final EditSitterProfileController controller;
  Color get accent => widget.accent;

  @override
  void initState() {
    super.initState();
    controller = Get.put(EditSitterProfileController());
    startFocus646(
      wanted: widget.focus,
      isFetching: controller.isFetching,
      loadError: controller.loadError,
      resolveAuto: () => autoFocus646(
        role: 'sitter',
        dailyRate: _amount646(controller.dailyRateController.text),
        weeklyRate: _amount646(controller.weeklyRateController.text),
        monthlyRate: _amount646(controller.monthlyRateController.text),
        visitRate: _amount646(controller.visitRateController.text),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return _RatesShell(
      accent: accent,
      isFetching: controller.isFetching,
      loadError: controller.loadError,
      isLoading: controller.isLoading,
      onRetry: () => controller.loadProfileData(),
      onSave: () => controller.updateRatesOnly(),
      children: [
        SizedBox(height: 4.h),
        ProfileInfoBanner(
          icon: Icons.payments_rounded,
          text: 'my_rates_sitter_hint'.tr,
          accent: accent,
        ),
        // 620 — GRILLE PAR SERVICE (contrat §C.2) : garde par jour / nuit,
        // visite à domicile par visite + durée. Ce qui reste vide n'est pas
        // proposé.
        ProfileInfoBanner(
          icon: Icons.grid_view_rounded,
          text: 'dates620_rates_grid_hint'.tr,
          accent: accent,
        ),
        // 676 — la monnaie AVANT les montants : une ligne, plus de menu.
        Obx(() => CurrencyLine676(
              currency: controller.selectedCurrency.value,
              accent: accent,
              home: isHomeCurrency676(
                currency: controller.selectedCurrency.value,
                country: controller.profileCountry.value,
                dialCode: controller.selectedCountryCode.value,
              ),
            )),
        ProfileFormCard(
          flat667: true,
          key: const Key('dates620_rates_visit_card'),
          title: 'dates620_rates_visit_title'.tr,
          icon: Icons.meeting_room_rounded,
          accent: accent,
          children: [
            if (focus646 == 'visit') _FocusBox646(key: focusCardKey646, accent: accent, focus: 'visit'),
            Obx(() => _RateField(
                  label: 'dates620_rates_visit_label'.tr,
                  hint: CurrencyHelper.number(0), // 18/12 : « 0,00 » en français, séparateur de la langue (indice seulement)
                  controller: controller.visitRateController,
                  focusNode: focus646 == 'visit' ? focusNode646 : null,
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
            _VisitDurationRow(
              accent: accent,
              value: controller.visitDurationMinutes,
              onChanged: controller.selectVisitDuration,
            ),
            ProfileInfoBanner(
              icon: Icons.info_outline_rounded,
              text: 'dates620_rates_visit_hint'.tr,
              accent: accent,
            ),
          ],
        ),
        ProfileFormCard(
          flat667: true,
          key: const Key('rate646_sitting_card'),
          title: 'dates620_rates_sitting_title'.tr,
          icon: Icons.home_rounded,
          accent: accent,
          children: [
            // 646 — en venant de la notification « il manque ton tarif » :
            // UN encadré fixe qui dit quoi faire, à la place des explications.
            if (focus646 == 'day')
              _FocusBox646(key: focusCardKey646, accent: accent, focus: 'day')
            else
              ProfileInfoBanner(
                icon: Icons.info_outline_rounded,
                text: 'dates620_rates_sitting_hint'.tr,
                accent: accent,
              ),
            Obx(() => _RateField(
                  label: 'sitter_detail_daily_rate_label'.tr,
                  hint: CurrencyHelper.number(0), // 18/12 : « 0,00 » en français, séparateur de la langue (indice seulement)
                  controller: controller.dailyRateController,
                  focusNode: focus646 == 'day' ? focusNode646 : null,
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
            Obx(() => _RateField(
                  label: 'sitter_detail_weekly_rate_label'.tr,
                  hint: CurrencyHelper.number(0), // 18/12 : « 0,00 » en français, séparateur de la langue (indice seulement)
                  controller: controller.weeklyRateController,
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
            Obx(() => _RateField(
                  label: 'sitter_detail_monthly_rate_label'.tr,
                  hint: CurrencyHelper.number(0), // 18/12 : « 0,00 » en français, séparateur de la langue (indice seulement)
                  controller: controller.monthlyRateController,
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
          ],
        ),
        ProfileFormCard(
          flat667: true,
          title: 'my_rates_section_extras'.tr,
          icon: Icons.tune_rounded,
          accent: accent,
          children: [
            Obx(() => _RateField(
                  // Lot D — « (€) » du libellé remplacé par la devise choisie.
                  label: 'rates_extra_pet_label'.tr.replaceAll('(€)', '(${CurrencyHelper.symbol(controller.selectedCurrency.value).trim()})'),
                  hint: CurrencyHelper.number(0), // 18/12 : « 0,00 » en français, séparateur de la langue (indice seulement)
                  controller: controller.extraPetRateController,
                  helper: 'xpet667_once'.tr, // 667 — l'unité, enfin dite
                  accent: accent,
                  suffix: CurrencyHelper.symbol(controller.selectedCurrency.value),
                  errorText: 'walker_rate_invalid'.tr,
                )),
            _ExtraPetWarning676(controller: controller.extraPetRateController, currency: controller.selectedCurrency),
            _ResponseTimeField(
              controller: controller.responseTimeController,
              accent: accent,
            ),
          ],
        ),
      ],
    );
  }
}

// ── Shared helpers ─────────────────────────────────────────────────────────

/// 646 — montant saisi dans un champ de tarif (« 25,50 » → 25.5 ; vide → 0).
double _amount646(String text) =>
    double.tryParse(text.trim().replaceAll(',', '.').replaceAll(RegExp(r'[^\d.]'), '')) ?? 0;

/// 646 (PAM, 25/11/2026) — arrivée depuis la notification « il manque ton
/// tarif » (ou depuis la feuille après l'envoi) : une fois les tarifs chargés,
/// l'écran DESCEND sur la bonne rubrique et pose le curseur dans le champ.
/// ZOE, 25/11 : l'écran s'ouvrait sur « Visite à domicile », la rubrique
/// « Garde — par jour ou par nuit » était plus bas → risque d'écrire dans la
/// mauvaise case.
mixin _RatesFocus646<T extends StatefulWidget> on State<T> {
  final GlobalKey focusCardKey646 = GlobalKey(debugLabel: 'rate646_focus_card');
  final FocusNode focusNode646 = FocusNode(debugLabel: 'rate646_focus_field');

  /// Rubrique réellement pointée : '' | 'day' | 'visit' | 'walk'.
  String focus646 = '';
  Worker? _worker646;
  bool _done646 = false;

  void startFocus646({
    required String wanted,
    required RxBool isFetching,
    required RxString loadError,
    required String Function() resolveAuto,
  }) {
    if (wanted.isEmpty) return;
    void tryApply() {
      if (_done646 || !mounted) return;
      if (isFetching.value || loadError.value.isNotEmpty) return;
      _done646 = true;
      final String target = wanted == 'auto' ? resolveAuto() : wanted;
      if (target.isEmpty) return;
      setState(() => focus646 = target);
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        if (!mounted) return;
        final BuildContext? card = focusCardKey646.currentContext;
        if (card != null) {
          try {
            await Scrollable.ensureVisible(
              card,
              alignment: 0.14, // le titre de la rubrique reste visible au-dessus
              duration: const Duration(milliseconds: 320),
              curve: Curves.easeOutCubic,
            );
          } catch (_) {/* pas de zone défilante : rien à faire */}
        }
        if (mounted) focusNode646.requestFocus();
      });
    }

    _worker646 = ever<bool>(isFetching, (_) => tryApply());
    // Le chargement démarre dans le `onInit` du contrôleur : on regarde une
    // première fois après la première image (contrôleur déjà chargé).
    WidgetsBinding.instance.addPostFrameCallback((_) => tryApply());
  }

  @override
  void dispose() {
    _worker646?.dispose();
    focusNode646.dispose();
    super.dispose();
  }
}

/// 646 — encadré FIXE (pas un bandeau de 2 secondes) : « Écris ici ton prix
/// pour une journée, puis enregistre. »
class _FocusBox646 extends StatelessWidget {
  final Color accent;
  final String focus;
  const _FocusBox646({super.key, required this.accent, required this.focus});

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('rate646_box'),
      width: double.infinity,
      margin: EdgeInsets.only(bottom: 4.h),
      padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(accent, 0.12),
        borderRadius: BorderRadius.circular(16.r),
        border: Border.all(color: accent, width: 1.6),
      ),
      child: InterText(
        text: ratesBoxKey646(focus).tr,
        fontSize: 14.sp,
        fontWeight: FontWeight.w700,
        color: AppColors.textPrimary(context),
        height: 1.35,
        maxLines: 4,
      ),
    );
  }
}

/// 676 — sous « Animal supplémentaire » : un AVERTISSEMENT quand le montant est
/// très élevé (une gardienne avait mis 250 €). Jamais un blocage : on peut
/// enregistrer quand même. Suit la saisie.
class _ExtraPetWarning676 extends StatelessWidget {
  final TextEditingController controller;
  final RxString currency;
  const _ExtraPetWarning676({required this.controller, required this.currency});

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final String cur = currency.value;
      return ValueListenableBuilder<TextEditingValue>(
        valueListenable: controller,
        builder: (BuildContext ctx, TextEditingValue v, _) {
          final double amount = _amount646(v.text);
          if (amount <= extraPetWarnAbove676(cur)) return const SizedBox.shrink();
          const Color amber = Color(0xFFE28800);
          return Semantics(
            liveRegion: true,
            child: ProfileInfoBanner(
              key: const Key('argent676_extra_warning'),
              icon: Icons.warning_amber_rounded,
              text: 'argent676_extra_high'.tr.replaceAll('{amount}', CurrencyHelper.formatCompact(cur, amount)),
              accent: amber,
            ),
          );
        },
      );
    });
  }
}

class _RateField extends StatelessWidget {
  final String label;
  final String hint;
  final TextEditingController controller;
  final Color accent;
  final String errorText;
  final String suffix;
  final FocusNode? focusNode; // 646 — curseur posé en venant de la notification

  /// 667 — précision sous le champ ('' = aucune).
  final String helper;

  const _RateField({
    required this.label,
    required this.hint,
    required this.controller,
    required this.accent,
    required this.errorText,
    required this.suffix,
    this.focusNode,
    this.helper = '',
  });

  @override
  Widget build(BuildContext context) {
    final Widget field = ProfileInput(
      label: label,
      hint: hint,
      controller: controller,
      focusNode: focusNode,
      accent: accent,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      inputFormatters: [
        FilteringTextInputFormatter.allow(RegExp(r'[0-9\.,]')),
      ],
      textInputAction: TextInputAction.next,
      suffix: Padding(
        padding: EdgeInsets.only(right: 14.w, top: 14.h),
        child: Text(
          suffix,
          style: TextStyle(
            fontSize: 15.sp,
            fontWeight: FontWeight.w700,
            color: D667.onTint(context, accent), // 667 : 4,5 sur la carte
          ),
        ),
      ),
      validator: (value) {
        final v = (value ?? '').trim().replaceAll(',', '.');
        if (v.isEmpty) return null;
        final parsed = double.tryParse(v);
        if (parsed == null || parsed < 0) return errorText;
        return null;
      },
    );
    if (helper.isEmpty) return field;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        field,
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 4, 4, 8),
          child: Text(
            helper,
            key: const ValueKey<String>('xpet667_helper'),
            style: T661.caption(context),
          ),
        ),
      ],
    );
  }
}

/// Additif — temps de réponse type (minutes). Suffixe "min".
class _ResponseTimeField extends StatelessWidget {
  final TextEditingController controller;
  final Color accent;

  const _ResponseTimeField({
    required this.controller,
    required this.accent,
  });

  @override
  Widget build(BuildContext context) {
    return ProfileInput(
      label: 'rates_response_time_label'.tr,
      hint: '0',
      controller: controller,
      accent: accent,
      keyboardType: TextInputType.number,
      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
      textInputAction: TextInputAction.done,
      suffix: Padding(
        padding: EdgeInsets.only(right: 14.w, top: 14.h),
        child: Text(
          'min',
          style: TextStyle(
            fontSize: 14.sp,
            fontWeight: FontWeight.w700,
            color: D667.onTint(context, accent),
          ),
        ),
      ),
    );
  }
}


/// 620 — durée d'une visite à domicile : 30 min | 1 h (puces).
class _VisitDurationRow extends StatelessWidget {
  final Color accent;
  final RxInt value;
  final ValueChanged<int> onChanged;
  const _VisitDurationRow({
    required this.accent,
    required this.value,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    Widget chip(int m, String label) => Obx(() {
          final selected = value.value == m;
          return GestureDetector(
            key: Key('dates620_visit_duration_$m'),
            onTap: () => onChanged(m),
            child: Container(
              padding: EdgeInsets.symmetric(horizontal: 18.w, vertical: 9.h),
              decoration: BoxDecoration(
                // 667 : pleine du rôle ou pâle, sans contour.
                color: selected ? chipFill667(accent) : D667.tint(context, accent),
                borderRadius: BorderRadius.circular(20.r),
              ),
              child: InterText(
                text: label,
                fontSize: 12.5.sp,
                fontWeight: FontWeight.w700,
                color: selected ? Colors.white : D667.onTint(context, accent),
              ),
            ),
          );
        });
    return Padding(
      padding: EdgeInsets.only(top: 4.h, bottom: 6.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InterText(
            text: 'dates620_rates_visit_duration'.tr,
            fontSize: 12.5.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondaryStrong(context),
          ),
          SizedBox(height: 8.h),
          Wrap(
            spacing: 10.w,
            children: [chip(30, '30 min'), chip(60, '1 h')],
          ),
        ],
      ),
    );
  }
}
