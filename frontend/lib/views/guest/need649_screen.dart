// 649 (PAM, ordre de Daniel du 29/11/2026) — « PUBLIER D'ABORD ».
//
// Premier écran d'une personne sans compte : « De quoi as-tu besoin ? ».
// Un appui sur un service ouvre le formulaire court (animal, dates, code
// postal) ; le compte n'est demandé qu'au moment de publier (e-mail + code,
// ou Google / Apple). État et appels : `controllers/quick_request649.dart`.
//
// Règles GetX du projet : chaque Obx lit ses `.value` directement, aucun
// `CrossAxisAlignment.stretch` dans un défilement.
import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/postal_code2310.dart';
import 'package:hopetsit/views/auth/email_first1711.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/guest/guest_landing_screen.dart';
import 'package:hopetsit/views/guest/published649_screen.dart';
import 'package:hopetsit/views/guest/signup_wall_sheet.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';

/// Écran d'ouverture d'une personne sans session : le nouvel écran, ou
/// l'atterrissage d'avant si le coupe-circuit est posé.
Widget guestHome649() =>
    Flags649.needFirst ? const Need649Screen() : const GuestLandingScreen();

const Map<String, String> _kServiceEmoji = <String, String>{
  'garde': '🏡',
  'journee': '🌞',
  'promenade': '🦮',
  'visites': '🚪',
};

/// Exemple de code postal par pays.
const Map<String, String> _kPostalHint649 = <String, String>{
  'FR': '75011', 'US': '10001', 'ES': '28001', 'DE': '10115', 'IT': '20121',
  'PT': '1000-001', 'KR': '04524', 'JP': '1000001', 'PL': '00-001',
  'GB': 'SW1A 1AA', 'BE': '1000', 'CH': '8001', 'CA': 'M5V 2T6', 'NL': '1012 AB',
};

const Map<String, String> _kAnimalEmoji = <String, String>{
  'chien': '🐶',
  'chat': '🐱',
  'autre': '🐾',
};

/// Couleur du prestataire attendu : promenade = vert promeneur, le reste =
/// bleu gardien (couleurs de rôle de l'app).
Color _serviceColor(String s) =>
    s == 'promenade' ? AppColors.greenColor : AppColors.sitterAccent;

Widget _logoRow(BuildContext context) {
  final ink = AppColors.textPrimary(context);
  final brand = AppColors.accentOn(context, AppColors.primaryColor);
  return Row(
    children: [
      ClipRRect(
        borderRadius: BorderRadius.circular(10.r),
        child: Image.asset('assets/brand/png/logo-mark.png',
            width: 36.w, height: 36.w, cacheWidth: 160),
      ),
      SizedBox(width: 8.w),
      FredokaText(text: 'Ho', fontSize: 20.sp, fontWeight: FontWeight.w700, color: ink),
      FredokaText(text: 'Pet', fontSize: 20.sp, fontWeight: FontWeight.w700, color: brand),
      FredokaText(text: 'Sit', fontSize: 20.sp, fontWeight: FontWeight.w700, color: ink),
    ],
  );
}

// ─────────────────────────────────────────────────────────────────────────
// 1. « De quoi as-tu besoin ? »
// ─────────────────────────────────────────────────────────────────────────

class Need649Screen extends StatelessWidget {
  const Need649Screen({super.key});

  void _open(String service) {
    FirebaseAnalyticsService.instance
        .logFunnel('need649_service', params: {'service': service});
    Get.to(() => QuickRequest649Screen(initialService: service));
  }

  @override
  Widget build(BuildContext context) {
    FirebaseAnalyticsService.instance.logFunnel('need649_shown');
    final ink = AppColors.textPrimary(context);
    final muted = AppColors.textSecondary(context);
    final brand = AppColors.accentOn(context, AppColors.primaryColor);
    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      body: PawPatternBackground(
        color: AppColors.primaryColor,
        child: SafeArea(
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
                18.w, 10.h, 18.w, 20.h + appBottomInsetInsideSafeArea(context)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _logoRow(context),
                SizedBox(height: 22.h),
                PoppinsText(
                  key: const Key('need649_title'),
                  text: 'need649_title'.tr,
                  fontSize: 26.sp,
                  fontWeight: FontWeight.w800,
                  color: ink,
                  maxLines: 2,
                ),
                SizedBox(height: 6.h),
                InterText(
                  text: 'need649_sub'.tr,
                  fontSize: 14.sp,
                  color: muted,
                  maxLines: 3,
                ),
                SizedBox(height: 18.h),
                for (final s in kServices649) ...[
                  _ServiceTile649(
                    key: Key('need649_svc_$s'),
                    service: s,
                    onTap: () => _open(s),
                  ),
                  SizedBox(height: 10.h),
                ],
                SizedBox(height: 4.h),
                Container(
                  width: double.infinity,
                  padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
                  decoration: BoxDecoration(
                    color: AppColors.card(context),
                    borderRadius: BorderRadius.circular(16.r),
                    border: Border.all(color: AppColors.divider(context)),
                  ),
                  child: Row(
                    children: [
                      Text('💶', style: TextStyle(fontSize: 18.sp)),
                      SizedBox(width: 10.w),
                      Expanded(
                        child: InterText(
                          text: 'need649_free'.tr,
                          fontSize: 12.5.sp,
                          fontWeight: FontWeight.w600,
                          color: ink,
                          maxLines: 4,
                        ),
                      ),
                    ],
                  ),
                ),
                SizedBox(height: 18.h),
                Center(
                  child: PawButton(
                    key: const Key('need649_pro'),
                    label: 'need649_pro_link'.tr,
                    kind: PawButtonKind.secondary,
                    color: AppColors.sitterAccent,
                    compact: true,
                    onTap: () => SignupWallSheet.show(
                      trigger: 'provider',
                      recommendedRole: 'pet_sitter',
                    ),
                  ),
                ),
                SizedBox(height: 4.h),
                Center(
                  child: PawButton(
                    key: const Key('need649_login'),
                    label: 'need649_login_link'.tr,
                    kind: PawButtonKind.link,
                    color: brand,
                    compact: true,
                    expand: false,
                    onTap: () => Get.to(() => const LoginScreen()),
                  ),
                ),
                Center(
                  child: PawButton(
                    key: const Key('need649_explore'),
                    label: 'need649_explore_link'.tr,
                    kind: PawButtonKind.link,
                    color: muted,
                    compact: true,
                    expand: false,
                    onTap: () => Get.to(() => const GuestLandingScreen()),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ServiceTile649 extends StatelessWidget {
  const _ServiceTile649({super.key, required this.service, required this.onTap});
  final String service;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = AppColors.accentOn(context, _serviceColor(service));
    final br = BorderRadius.circular(20.r);
    return Semantics(
      button: true,
      label: 'need649_svc_$service'.tr,
      child: Material(
        color: AppColors.card(context),
        borderRadius: br,
        child: InkWell(
          borderRadius: br,
          onTap: onTap,
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 14.h),
            decoration: BoxDecoration(
              borderRadius: br,
              border: Border.all(color: c.withValues(alpha: 0.45), width: 1.4),
              boxShadow: AppColors.cardShadow(context),
            ),
            child: Row(
              children: [
                Container(
                  width: 46.w,
                  height: 46.w,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: c.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(14.r),
                  ),
                  child: Text(_kServiceEmoji[service] ?? '🐾',
                      style: TextStyle(fontSize: 22.sp)),
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      PoppinsText(
                        text: 'need649_svc_$service'.tr,
                        fontSize: 15.5.sp,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textPrimary(context),
                        maxLines: 2,
                      ),
                      SizedBox(height: 2.h),
                      InterText(
                        text: 'need649_svc_${service}_sub'.tr,
                        fontSize: 12.sp,
                        color: AppColors.textSecondary(context),
                        maxLines: 2,
                      ),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right_rounded, color: c, size: 24.sp),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────
// 2. Le formulaire court, puis le compte
// ─────────────────────────────────────────────────────────────────────────

class QuickRequest649Screen extends StatefulWidget {
  const QuickRequest649Screen({super.key, this.initialService, this.controller});
  final String? initialService;

  /// Tests : contrôleur fourni (dépôts simulés).
  final QuickRequest649Controller? controller;

  @override
  State<QuickRequest649Screen> createState() => _QuickRequest649ScreenState();
}

class _QuickRequest649ScreenState extends State<QuickRequest649Screen> {
  late final QuickRequest649Controller c;

  static const Color _accent = AppColors.primaryColor;

  @override
  void initState() {
    super.initState();
    c = widget.controller ??
        QuickRequest649Controller(initialService: widget.initialService);
    c.onInit();
    c.onPublished ??= _onPublished;
  }

  @override
  void dispose() {
    c.onClose();
    super.dispose();
  }

  Future<void> _onPublished(Published649 done) async {
    // La session vient d'être posée : l'accueil propriétaire remplace la
    // pile ; l'écran « Demande publiée » se pose dessus.
    await Future<void>.delayed(const Duration(milliseconds: 350));
    Get.to(() => Published649Screen(done: done));
  }

  Future<void> _pickDates() async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final s = c.start.value;
    final e = c.end.value;
    // Promenade et garde à la journée : UN jour, un seul appui puis « OK »
    // (le sélecteur de période exige deux appuis pour un même jour).
    if (c.service.value == 'promenade' || c.service.value == 'journee') {
      final day = await showDatePicker(
        context: context,
        firstDate: today,
        lastDate: today.add(const Duration(days: 540)),
        initialDate: (s != null && !s.isBefore(today)) ? s : today,
        helpText: 'need649_q_dates'.tr,
        confirmText: 'common_ok'.tr,
      );
      if (day != null) c.setDates(day, day);
      return;
    }
    final picked = await showDateRangePicker(
      context: context,
      firstDate: today,
      lastDate: today.add(const Duration(days: 540)),
      initialDateRange:
          (s != null && e != null && !s.isBefore(today)) ? DateTimeRange(start: s, end: e) : null,
      helpText: 'need649_q_dates'.tr,
      saveText: 'common_ok'.tr,
    );
    if (picked != null) c.setDates(picked.start, picked.end);
  }

  String _datesLabel(DateTime s, DateTime e) {
    final loc = MaterialLocalizations.of(context);
    final a = loc.formatMediumDate(s);
    if (s == e) return a;
    return '$a → ${loc.formatMediumDate(e)}';
  }

  void _onPublishTap() {
    FocusScope.of(context).unfocus();
    c.submitForm();
  }

  Future<void> _social(String provider) async {
    if (!Get.isRegistered<AuthController>()) return;
    c.keepForSocial();
    final auth = Get.find<AuthController>();
    if (provider == 'apple') {
      await auth.loginWithApple();
    } else {
      await auth.loginWithGoogle();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Obx(() {
      final phase = c.phase.value;
      final efPhase = c.emailFirst.phase.value;
      return PopScope(
        canPop: phase == QuickPhase649.form,
        onPopInvokedWithResult: (didPop, _) {
          if (didPop) return;
          c.stepBack();
        },
        child: Scaffold(
          backgroundColor: AppColors.scaffold(context),
          appBar: AppBar(
            elevation: 0,
            scrolledUnderElevation: 0,
            surfaceTintColor: Colors.transparent,
            backgroundColor: AppColors.appBar(context),
            leading: BackButton(
              key: const Key('need649_back'),
              color: AppColors.textPrimary(context),
              onPressed: () {
                if (!c.stepBack()) Get.back();
              },
            ),
            title: _StepDots649(step: phase == QuickPhase649.form ? 0 : 1),
            centerTitle: true,
          ),
          body: PawPatternBackground(
            color: _accent,
            child: SafeArea(
              child: Column(
                children: [
                  Expanded(
                    child: SingleChildScrollView(
                      padding: EdgeInsets.fromLTRB(20.w, 6.h, 20.w, 20.h),
                      child: phase == QuickPhase649.form
                          ? _form(context)
                          : _account(context, phase, efPhase),
                    ),
                  ),
                  _bottom(context, phase, efPhase),
                ],
              ),
            ),
          ),
        ),
      );
    });
  }

  // ── formulaire ────────────────────────────────────────────────────────

  Widget _label(BuildContext context, String key, {bool error = false}) => Padding(
        padding: EdgeInsets.only(top: 18.h, bottom: 8.h),
        child: PoppinsText(
          text: key.tr,
          fontSize: 14.sp,
          fontWeight: FontWeight.w700,
          color: error ? AppColors.errorColor : AppColors.textPrimary(context),
        ),
      );

  Widget _chip(
    BuildContext context, {
    required Key key,
    required String label,
    required String emoji,
    required bool selected,
    required Color color,
    required VoidCallback onTap,
  }) {
    final c0 = AppColors.accentOn(context, color);
    final br = BorderRadius.circular(14.r);
    return Material(
      color: selected ? c0.withValues(alpha: 0.14) : AppColors.card(context),
      borderRadius: br,
      child: InkWell(
        key: key,
        borderRadius: br,
        onTap: onTap,
        child: Container(
          padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
          decoration: BoxDecoration(
            borderRadius: br,
            border: Border.all(
              color: selected ? c0 : AppColors.divider(context),
              width: selected ? 1.8 : 1,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(emoji, style: TextStyle(fontSize: 16.sp)),
              SizedBox(width: 6.w),
              InterText(
                text: label,
                fontSize: 13.sp,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                color: selected ? c0 : AppColors.textPrimary(context),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _form(BuildContext context) {
    final service = c.service.value;
    final animal = c.animal.value;
    final s = c.start.value;
    final e = c.end.value;
    final miss = c.missing.value;
    // Lu ici pour que l'Obx de l'écran suive la saisie du code postal.
    final postalOk = postalPlausible649(c.postalText.value, c.country);
    final postalUnknown = c.postalUnknown.value;
    final ink = AppColors.textPrimary(context);
    final muted = AppColors.textSecondary(context);
    return Column(
      key: const Key('need649_form'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PoppinsText(
          text: 'need649_form_title'.tr,
          fontSize: 22.sp,
          fontWeight: FontWeight.w800,
          color: ink,
        ),
        _label(context, 'need649_q_service'),
        Wrap(
          spacing: 8.w,
          runSpacing: 8.h,
          children: [
            for (final v in kServices649)
              _chip(
                context,
                key: Key('need649_chip_$v'),
                label: 'need649_svc_$v'.tr,
                emoji: _kServiceEmoji[v] ?? '🐾',
                selected: service == v,
                color: _serviceColor(v),
                onTap: () => c.selectService(v),
              ),
          ],
        ),
        _label(context, 'need649_q_animal', error: miss == 'animal'),
        Wrap(
          spacing: 8.w,
          runSpacing: 8.h,
          children: [
            for (final v in kAnimals649)
              _chip(
                context,
                key: Key('need649_animal_$v'),
                label: 'need649_animal_$v'.tr,
                emoji: _kAnimalEmoji[v] ?? '🐾',
                selected: animal == v,
                color: _accent,
                onTap: () => c.selectAnimal(v),
              ),
          ],
        ),
        if (miss == 'animal') _err('need649_miss_animal'),
        _label(context, 'need649_q_dates', error: miss == 'dates'),
        Material(
          color: AppColors.card(context),
          borderRadius: BorderRadius.circular(14.r),
          child: InkWell(
            key: const Key('need649_dates'),
            borderRadius: BorderRadius.circular(14.r),
            onTap: _pickDates,
            child: Container(
              width: double.infinity,
              padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 14.h),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14.r),
                border: Border.all(
                  color: miss == 'dates'
                      ? AppColors.errorColor
                      : (s != null
                          ? AppColors.accentOn(context, _accent)
                          : AppColors.divider(context)),
                  width: s != null ? 1.8 : 1,
                ),
              ),
              child: Row(
                children: [
                  Text('📅', style: TextStyle(fontSize: 17.sp)),
                  SizedBox(width: 10.w),
                  Expanded(
                    child: InterText(
                      text: (s != null && e != null)
                          ? _datesLabel(s, e)
                          : 'need649_dates_pick'.tr,
                      fontSize: 14.sp,
                      fontWeight: s != null ? FontWeight.w700 : FontWeight.w500,
                      color: s != null ? ink : muted,
                      maxLines: 2,
                    ),
                  ),
                  Icon(Icons.chevron_right_rounded, color: muted, size: 22.sp),
                ],
              ),
            ),
          ),
        ),
        if (miss == 'dates') _err('need649_miss_dates'),
        _label(context, 'need649_q_postal', error: miss == 'postal'),
        TextField(
          key: const Key('need649_postal'),
          controller: c.postalController,
          keyboardType: postalKeyboardFor2310(c.country),
          textInputAction: TextInputAction.done,
          autocorrect: false,
          enableSuggestions: false,
          autofillHints: const [AutofillHints.postalCode],
          inputFormatters: [LengthLimitingTextInputFormatter(10)],
          onSubmitted: (_) => _onPublishTap(),
          style: TextStyle(fontSize: 16.sp, fontWeight: FontWeight.w700, color: ink),
          decoration: InputDecoration(
            // L'exemple suit le PAYS envoyé au serveur (téléphone en français
            // réglé sur les États-Unis → « 10001 »), sinon celui de la langue.
            hintText: _kPostalHint649[c.country] ?? 'need649_postal_hint'.tr,
            isDense: true,
            filled: true,
            fillColor: AppColors.card(context),
            prefixIcon: Padding(
              padding: EdgeInsets.only(left: 12.w, right: 6.w),
              child: Text('📍', style: TextStyle(fontSize: 17.sp)),
            ),
            prefixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
            suffixIcon: postalOk
                ? Icon(Icons.check_circle_rounded,
                    color: const Color(0xFF16A34A), size: 20.sp)
                : null,
            contentPadding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 14.h),
            enabledBorder: _border(
                miss == 'postal' ? AppColors.errorColor : AppColors.divider(context), 1),
            border: _border(AppColors.divider(context), 1),
            focusedBorder: _border(AppColors.accentOn(context, _accent), 1.8),
          ),
        ),
        SizedBox(height: 6.h),
        miss == 'postal'
            ? _err(postalUnknown ? 'need649_postal_unknown' : 'need649_miss_postal')
            : InterText(
                text: 'need649_postal_why'.tr,
                fontSize: 12.sp,
                color: muted,
                maxLines: 3,
              ),
      ],
    );
  }

  OutlineInputBorder _border(Color color, double w) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(14.r),
        borderSide: BorderSide(color: color, width: w),
      );

  Widget _err(String key) => Padding(
        padding: EdgeInsets.only(top: 6.h),
        child: InterText(
          key: Key('${key}_msg'),
          text: key.tr,
          fontSize: 12.5.sp,
          fontWeight: FontWeight.w600,
          color: AppColors.errorColor,
        ),
      );

  // ── compte ────────────────────────────────────────────────────────────

  Widget _account(BuildContext context, QuickPhase649 phase, EmailGatePhase efPhase) {
    final ink = AppColors.textPrimary(context);
    final muted = AppColors.textSecondary(context);
    final err = c.publishError.value;
    final accent = AppColors.accentOn(context, _accent);
    if (phase == QuickPhase649.publishing) {
      return Padding(
        key: const Key('need649_publishing'),
        padding: EdgeInsets.only(top: 80.h),
        child: Center(
          child: Column(
            children: [
              SizedBox(
                width: 34.w,
                height: 34.w,
                child: CircularProgressIndicator(color: accent, strokeWidth: 3),
              ),
              SizedBox(height: 18.h),
              PoppinsText(
                text: 'need649_publishing'.tr,
                fontSize: 16.sp,
                fontWeight: FontWeight.w700,
                color: ink,
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      );
    }
    final isCode = efPhase == EmailGatePhase.code;
    return Column(
      key: const Key('need649_account'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (!isCode) ...[
          PoppinsText(
            text: 'need649_acc_title'.tr,
            fontSize: 22.sp,
            fontWeight: FontWeight.w800,
            color: ink,
            maxLines: 2,
          ),
          SizedBox(height: 6.h),
          InterText(
            text: 'need649_acc_sub'.tr,
            fontSize: 13.5.sp,
            color: muted,
            maxLines: 3,
          ),
          SizedBox(height: 18.h),
        ],
        isCode
            ? EmailFirstCodeStep(ef: c.emailFirst, accent: accent)
            : EmailFirstEmailStep(
                ef: c.emailFirst,
                accent: accent,
                onLogin: () => Get.to(() => const LoginScreen()),
                showHeader: false,
              ),
        if (err.isNotEmpty)
          Padding(
            padding: EdgeInsets.only(top: 12.h),
            child: InterText(
              key: const Key('need649_publish_error'),
              text: err,
              fontSize: 13.sp,
              fontWeight: FontWeight.w600,
              color: AppColors.errorColor,
              maxLines: 4,
            ),
          ),
        if (!isCode) ...[
          SizedBox(height: 22.h),
          Row(
            children: [
              Expanded(child: Divider(color: AppColors.divider(context))),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: 10.w),
                child: InterText(text: 'need649_or'.tr, fontSize: 12.sp, color: muted),
              ),
              Expanded(child: Divider(color: AppColors.divider(context))),
            ],
          ),
          SizedBox(height: 12.h),
          if (Platform.isIOS) ...[
            _SocialButton649(
              key: const Key('need649_apple'),
              label: 'auth569_apple_continue'.tr,
              icon: Icons.apple,
              bg: const Color(0xFF191210),
              fg: Colors.white,
              onTap: () => _social('apple'),
            ),
            SizedBox(height: 10.h),
          ],
          _SocialButton649(
            key: const Key('need649_google'),
            label: 'auth569_google_continue'.tr,
            imagePath: AppImages.googleIcon,
            bg: AppColors.card(context),
            fg: ink,
            border: AppColors.divider(context),
            onTap: () => _social('google'),
          ),
          SizedBox(height: 8.h),
          InterText(
            text: 'need649_social_note'.tr,
            fontSize: 11.5.sp,
            color: muted,
            maxLines: 3,
          ),
        ],
      ],
    );
  }

  // ── bouton du bas ─────────────────────────────────────────────────────

  Widget _bottom(BuildContext context, QuickPhase649 phase, EmailGatePhase efPhase) {
    if (phase == QuickPhase649.publishing) return const SizedBox.shrink();
    final busy = c.emailFirst.busy.value;
    final hasError = c.publishError.value.isNotEmpty;
    final String label;
    if (phase == QuickPhase649.form) {
      label = 'need649_publish'.tr;
    } else if (efPhase == EmailGatePhase.code) {
      label = 'ef_code_cta'.tr;
    } else if (efPhase == EmailGatePhase.done) {
      label = hasError ? 'need649_retry'.tr : 'need649_publish'.tr;
    } else {
      label = 'ef_email_cta'.tr;
    }
    return Container(
      padding: EdgeInsets.fromLTRB(
          20.w, 10.h, 20.w, 14.h + appBottomInsetInsideSafeArea(context)),
      child: PawButton(
        key: const Key('need649_primary'),
        label: label,
        color: _accent,
        loading: busy,
        action: phase == QuickPhase649.form ? PawButtonAction.send : PawButtonAction.none,
        onTap: phase == QuickPhase649.form ? _onPublishTap : c.submitAccount,
      ),
    );
  }
}

/// Deux points : « ta demande » puis « ton e-mail ».
class _StepDots649 extends StatelessWidget {
  const _StepDots649({required this.step});
  final int step;

  @override
  Widget build(BuildContext context) {
    final on = AppColors.accentOn(context, AppColors.primaryColor);
    final off = AppColors.divider(context);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < 2; i++)
          AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            margin: EdgeInsets.symmetric(horizontal: 3.w),
            width: i == step ? 22.w : 8.w,
            height: 8.w,
            decoration: BoxDecoration(
              color: i <= step ? on : off,
              borderRadius: BorderRadius.circular(999),
            ),
          ),
      ],
    );
  }
}

class _SocialButton649 extends StatelessWidget {
  const _SocialButton649({
    super.key,
    required this.label,
    required this.bg,
    required this.fg,
    required this.onTap,
    this.icon,
    this.imagePath,
    this.border,
  });
  final String label;
  final Color bg;
  final Color fg;
  final VoidCallback onTap;
  final IconData? icon;
  final String? imagePath;
  final Color? border;

  @override
  Widget build(BuildContext context) {
    final br = BorderRadius.circular(15.r);
    return Material(
      color: bg,
      borderRadius: br,
      child: InkWell(
        borderRadius: br,
        onTap: onTap,
        child: Container(
          width: double.infinity,
          height: 50.h,
          decoration: BoxDecoration(
            borderRadius: br,
            border: border == null ? null : Border.all(color: border!),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (imagePath != null)
                Image.asset(imagePath!, width: 20.w, height: 20.w)
              else if (icon != null)
                Icon(icon, color: fg, size: 22.sp),
              SizedBox(width: 8.w),
              Flexible(
                child: InterText(
                  text: label,
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w700,
                  color: fg,
                  maxLines: 1,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
