import 'dart:io';

import 'package:hopetsit/views/shared/widgets/status_bar_light656.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/controllers/quick_request649.dart' show Flags649;
import 'package:hopetsit/views/guest/need649_screen.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/views/profile/widgets/appearance_language_section.dart' show showAppLanguagePicker;
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/guest/guest_landing_screen.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_text_field.dart';
import 'package:hopetsit/widgets/micro_anims.dart';
import 'package:hopetsit/widgets/rounded_text_button.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_email_screen.dart';
import 'package:hopetsit/views/auth/owner_link636.dart';
import 'package:hopetsit/views/auth/sign_up_as.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';

/// v540 — écran de connexion « Bon retour ❤ » (maquette LAP écran 2a).
/// Reskin visuel UNIQUEMENT : toute la logique (formKey, contrôleurs email/
/// mot de passe, validateurs, handleLoginWithNavigation, spinners Google/
/// Apple indépendants, mot de passe oublié, langue, thème) est inchangée.
/// Nouveautés : carte « Reprendre » (dernier compte connecté, stocké par
/// AuthController dans 'last_login_hint' — jamais de mot de passe),
/// « Se souvenir de moi » (préremplit l'e-mail), sortie invité en bas.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _storage = GetStorage();
  late final AuthController controller;

  Map<String, dynamic>? _hint; // {name, avatar, role, email}
  bool _remember = false;
  // v543 — Daniel : « Reprendre ne fait rien ». Le bouton préremplissait
  // l'e-mail (souvent déjà rempli → invisible). Maintenant il donne AUSSI le
  // focus au mot de passe : le clavier s'ouvre, l'action est visible.
  final FocusNode _passwordFocus = FocusNode();

  @override
  void initState() {
    super.initState();
    controller = Get.find<AuthController>();

    final raw = _storage.read('last_login_hint');
    if (raw is Map && (raw['email'] ?? '').toString().isNotEmpty) {
      _hint = Map<String, dynamic>.from(raw);
    }
    final remembered = _storage.read('remembered_email');
    if (remembered is String && remembered.isNotEmpty) {
      _remember = true;
      if (controller.emailController.text.isEmpty) {
        controller.emailController.text = remembered;
      }
    }
  }

  @override
  void dispose() {
    _passwordFocus.dispose();
    super.dispose();
  }

  void _login() {
    // « Se souvenir de moi » : on ne stocke QUE l'e-mail, jamais le mot
    // de passe.
    if (_remember) {
      _storage.write(
        'remembered_email',
        controller.emailController.text.trim(),
      );
    } else {
      _storage.remove('remembered_email');
    }
    controller.handleLoginWithNavigation();
  }

  String _roleLabel(String role) {
    switch (role) {
      case 'pet_sitter':
        return 'role_pet_sitter'.tr;
      case 'pet_walker':
        return 'role_pet_walker'.tr;
      case 'pet_owner':
        return 'role_pet_owner'.tr;
      default:
        return '';
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    const ink = Color(0xFF2A1712);
    final titleColor = isDark ? Colors.white : ink;
    final mutedColor =
        isDark ? AppColors.textSecondaryDark : const Color(0xFF6A3825);

    return StatusBarLight656(
      // 656 — heure et icônes lisibles sur ce fond clair.
      child: Scaffold(
      backgroundColor: isDark ? AppColors.backgroundDark : const Color(0xFFFFFAF1),
      // v578 — le motif de pattes se place DANS le dégradé, sinon le fond
      // opaque le recouvrait et on ne voyait rien.
      body: Container(
        decoration: isDark
            ? null
            : const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0xFFFFFAF1), Color(0xFFFFFAF1)],
                ),
              ),
        child: PawPatternBackground(
          color: AppColors.activeRoleAccent(),
          child: SafeArea(
          child: SingleChildScrollView(
            // v569 — le bouton principal ne doit jamais rester sous la barre
            // système Android (viewPadding = 0 sur les Samsung edge-to-edge).
            // Le SafeArea entoure déjà : on n'ajoute que le complément.
            padding: EdgeInsets.fromLTRB(
              24.w,
              0,
              24.w,
              appBottomInsetInsideSafeArea(context),
            ),
            child: Form(
              key: controller.formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  SizedBox(height: 8.h),

                  // ── Barre du haut : thème + langue (fonctions conservées) ──
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _topIconButton(
                        context,
                        icon: isDark
                            ? Icons.light_mode_rounded
                            : Icons.dark_mode_rounded,
                        color: isDark ? Colors.amber : const Color(0xFF6A3825),
                        onTap: () => Get.changeThemeMode(
                          Get.isDarkMode ? ThemeMode.light : ThemeMode.dark,
                        ),
                      ),
                      _topIconButton(
                        context,
                        icon: Icons.language_rounded,
                        color: titleColor,
                        onTap: () => _showLanguageDialog(context),
                      ),
                    ],
                  ),

                  SizedBox(height: 10.h),

                  // ── Logo centré + titre Fredoka « Bon retour ❤ » ──
                  Container(
                    width: 76.w,
                    height: 76.w,
                    // 666 — le logo officiel sans cadre ni bordure (charte).
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(19.r),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFFE53715).withValues(alpha: 0.10),
                          blurRadius: 22,
                          offset: const Offset(0, 10),
                        ),
                      ],
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(19.r),
                      child: Image.asset(
                        'assets/brand/png/apple-icon-original.png',
                        fit: BoxFit.cover,
                        // v598 — source 1024 px dans un cadre de 76 px.
                        cacheWidth: 256,
                      ),
                    ),
                  ),
                  SizedBox(height: 14.h),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      Flexible(
                        child: OneLine657(child: FredokaText(
                          text: 'welcome_back'.tr,
                          fontSize: 28.sp,
                          fontWeight: FontWeight.w600,
                          color: titleColor,
                          maxLines: 1,
                        )),
                      ),
                      SizedBox(width: 8.w),
                      HeartBeat(
                        child: PawIconWidget(PawIcon.heart,
                            size: 24.sp,
                            color: const Color(0xFFE53715),
                            fill: const Color(0xFFE53715)),
                      ),
                    ],
                  ),
                  SizedBox(height: 6.h),
                  InterText(
                    text: 'login_subtitle'.tr,
                    fontSize: 13.5.sp,
                    fontWeight: FontWeight.w500,
                    color: mutedColor,
                    textAlign: TextAlign.center,
                    maxLines: 2,
                  ),

                  SizedBox(height: 20.h),

                  // ── Carte « Reprendre » : dernier compte connecté ──
                  if (_hint != null) ...[
                    FadeSlideIn(
                      delay: const Duration(milliseconds: 120),
                      child: _ResumeCard(
                      hint: _hint!,
                      roleLabel:
                          _roleLabel((_hint!['role'] ?? '').toString()),
                      isDark: isDark,
                      onResume: () {
                        // v544 — Daniel : « compte Google/Apple → Reprendre
                        // demande un mot de passe ». On relance le flux du
                        // provider mémorisé ; e-mail → préremplir + focus mdp.
                        final provider =
                            (_hint!['provider'] ?? 'email').toString();
                        if (provider == 'google') {
                          controller.loginWithGoogle();
                          return;
                        }
                        if (provider == 'apple') {
                          controller.loginWithApple();
                          return;
                        }
                        controller.emailController.text =
                            (_hint!['email'] ?? '').toString();
                        _passwordFocus.requestFocus();
                      },
                    ),
                    ),
                    SizedBox(height: 18.h),
                    _labelDivider(
                        context, 'login_or_email'.tr, isDark, mutedColor),
                    SizedBox(height: 18.h),
                  ],

                  // ── Carte de formulaire ────────────────────────────
                  // v569 — les champs, la case « Se souvenir » et le bouton
                  // principal sont réunis dans une seule carte : le regard
                  // n'a plus qu'un bloc à traiter. Aucun câblage ne change.
                  Container(
                    width: double.infinity,
                    padding: EdgeInsets.fromLTRB(16.w, 16.h, 16.w, 16.h),
                    decoration: BoxDecoration(
                      color: isDark ? AppColors.surfaceDarkForRole() : Colors.white,
                      borderRadius: BorderRadius.circular(24.r),
                      border: Border.all(
                        color: isDark
                            ? AppColors.dividerDarkForRole()
                            : const Color(0xFFFFE5D4),
                      ),
                      boxShadow: isDark
                          ? null
                          : [
                              BoxShadow(
                                color: const Color(0xFFE53715)
                                    .withValues(alpha: 0.05),
                                blurRadius: 24,
                                offset: const Offset(0, 12),
                              ),
                            ],
                    ),
                    child: Column(
                      children: [
                        // ── E-mail ──
                        CustomTextField(
                          labelText: 'label_email'.tr,
                          hintText: 'hint_email'.tr,
                          controller: controller.emailController,
                          keyboardType: TextInputType.emailAddress,
                          textInputAction: TextInputAction.next,
                          validator: controller.validateEmail,
                          prefixIcon: Icon(
                            Icons.mail_outline_rounded,
                            size: 20.sp,
                            color: mutedColor,
                          ),
                          radius: 16.r,
                        ),
                        SizedBox(height: 14.h),

                        // ── Mot de passe ──
                        CustomTextField(
                          labelText: 'label_password'.tr,
                          hintText: 'hint_password_login'.tr,
                          focusNode: _passwordFocus,
                          controller: controller.passwordController,
                          obscureText: true,
                          showPasswordToggle: true,
                          textInputAction: TextInputAction.done,
                          validator: controller.validatePassword,
                          prefixIcon: Icon(
                            Icons.lock_outline_rounded,
                            size: 20.sp,
                            color: mutedColor,
                          ),
                          radius: 16.r,
                        ),
                        SizedBox(height: 10.h),

                        // ── « Se souvenir de moi » + « Mot de passe oublié ? » ──
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                            child: GestureDetector(
                              onTap: () =>
                                  setState(() => _remember = !_remember),
                              behavior: HitTestBehavior.opaque,
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  SizedBox(
                                    width: 22.w,
                                    height: 22.w,
                                    child: Checkbox(
                                      value: _remember,
                                      onChanged: (v) => setState(
                                          () => _remember = v ?? false),
                                      activeColor: const Color(0xFFE53715),
                                      shape: RoundedRectangleBorder(
                                        borderRadius:
                                            BorderRadius.circular(6.r),
                                      ),
                                      side: BorderSide(
                                        color: isDark
                                            ? AppColors.dividerDarkForRole()
                                            : const Color(0xFFE4BDAA),
                                        width: 1.6,
                                      ),
                                      materialTapTargetSize:
                                          MaterialTapTargetSize.shrinkWrap,
                                    ),
                                  ),
                                  SizedBox(width: 8.w),
                                  // 656 — ligne souple : elle débordait de
                                  // 4,3 px (texte coupé). Les deux textes se
                                  // partagent la largeur et passent sur deux
                                  // lignes s'il le faut (allemand, portugais).
                                  Flexible(
                                    child: InterText(
                                      text: 'login_remember'.tr,
                                      fontSize: 12.5.sp,
                                      fontWeight: FontWeight.w600,
                                      color: mutedColor,
                                      maxLines: 2,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            ),
                            SizedBox(width: 10.w),
                            Flexible(
                            child: GestureDetector(
                              onTap: () => Get.to(
                                () => const ForgotPasswordEmailScreen(),
                                transition: Transition.rightToLeft,
                              ),
                              behavior: HitTestBehavior.opaque,
                              child: InterText(
                                text: 'forgot_password'.tr,
                                fontSize: 12.5.sp,
                                fontWeight: FontWeight.w700,
                                color: const Color(0xFFCF3A0B),
                                textAlign: TextAlign.end,
                                maxLines: 2,
                              ),
                            ),
                            ),
                          ],
                        ),
                        SizedBox(height: 18.h),

                        // ── Se connecter (CustomButton commun v569) ──
                        Obx(
                          () => CustomButton(
                            height: 54.h,
                            radius: 18.r,
                            bgColor: const Color(0xFFE53715),
                            onTap: controller.isLoading.value ? null : _login,
                            child: controller.isLoading.value
                                ? SizedBox(
                                    width: 22.sp,
                                    height: 22.sp,
                                    child: const CircularProgressIndicator(
                                      strokeWidth: 2.4,
                                      valueColor:
                                          AlwaysStoppedAnimation<Color>(
                                              Colors.white),
                                    ),
                                  )
                                : PoppinsText(
                                    text: 'title_login'.tr,
                                    fontSize: 16.sp,
                                    fontWeight: FontWeight.w800,
                                    color: Colors.white,
                                  ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  SizedBox(height: 12.h),

                  // ── 636 : compte créé par le site (sans mot de passe) →
                  // lien par e-mail qui ouvre les candidats dans l'app ──
                  OwnerLinkCard636(
                    emailOf: () => controller.emailController.text,
                    muted: mutedColor,
                  ),
                  SizedBox(height: 10.h),

                  // ── Rappel discret : la connexion est chiffrée ──
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.lock_rounded,
                          size: 12.sp, color: mutedColor.withValues(alpha: 0.8)),
                      SizedBox(width: 5.w),
                      InterText(
                        text: 'auth569_secure_login'.tr,
                        fontSize: 11,
                        fontWeight: FontWeight.w500,
                        color: mutedColor.withValues(alpha: 0.8),
                      ),
                    ],
                  ),
                  SizedBox(height: 18.h),

                  _labelDivider(
                      context, 'or_continue_with'.tr, isDark, mutedColor),
                  SizedBox(height: 16.h),

                  // ── Google + Apple, pleine largeur, empilés ──
                  // v540 — bloc enveloppé dans Obx : avant, les .value étaient
                  // lus HORS Obx → les spinners ne s'affichaient jamais et les
                  // boutons ne se désactivaient pas. Les handlers ne changent
                  // pas ; seul le gabarit passe en pleine largeur (coins 14),
                  // ce qui laisse la place au libellé Apple officiel.
                  Obx(
                    () {
                      final bool busy = controller.isLoading.value ||
                          controller.isGoogleLoginLoading.value ||
                          controller.isAppleLoginLoading.value;
                      return Column(
                        children: [
                          _SocialLoginButton(
                            onTap: busy
                                ? null
                                : () => controller.loginWithGoogle(),
                            imagePath: AppImages.googleIcon,
                            label: 'auth569_google_continue'.tr,
                            isDark: isDark,
                            isLoading: controller.isGoogleLoginLoading.value,
                          ),
                          if (Platform.isIOS) ...[
                            SizedBox(height: 10.h),
                            _SocialLoginButton(
                              onTap: busy
                                  ? null
                                  : () => controller.loginWithApple(),
                              icon: Icons.apple,
                              label: 'auth569_apple_continue'.tr,
                              isDark: isDark,
                              isLoading:
                                  controller.isAppleLoginLoading.value,
                            ),
                          ],
                        ],
                      );
                    },
                  ),
                  SizedBox(height: 18.h),

                  // ── 650 — publier sans compte (après une déconnexion, on
                  // arrive ici : l'accès au formulaire court reste visible) ──
                  if (Flags649.needFirst) ...[
                    PawButton(
                      key: const Key('need650_login_publish'),
                      label: 'need650_login_publish'.tr,
                      kind: PawButtonKind.secondary,
                      color: AppColors.primaryColor,
                      onTap: () => Get.to(() => const Need649Screen()),
                    ),
                    SizedBox(height: 4.h),
                    Center(
                      child: InterText(
                        text: 'need650_login_publish_sub'.tr,
                        fontSize: 11.5.sp,
                        color: AppColors.textSecondary(context),
                        textAlign: TextAlign.center,
                      ),
                    ),
                    SizedBox(height: 14.h),
                  ],

                  // ── Mode invité (carte pointillée rose de la maquette) ──
                  GestureDetector(
                    onTap: () =>
                        Get.offAll(() => const GuestLandingScreen()),
                    child: Container(
                      width: double.infinity,
                      padding: EdgeInsets.symmetric(vertical: 13.h),
                      decoration: BoxDecoration(
                        color: isDark
                            ? AppColors.surfaceDarkForRole()
                            : const Color(0xFFFFFAF1),
                        borderRadius: BorderRadius.circular(16.r),
                        border: Border.all(
                          color: const Color(0xFFFD7DA1)
                              .withValues(alpha: 0.55),
                          width: 1.4,
                        ),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          PawIconWidget(PawIcon.paw, size: 16.sp, color: const Color(0xFFC42259)),
                          SizedBox(width: 8.w),
                          PoppinsText(
                            text: 'guest_continue_without'.tr,
                            fontSize: 13.5.sp,
                            fontWeight: FontWeight.w700,
                            color: isDark
                                ? const Color(0xFFFD7DA1)
                                : const Color(0xFFC42259),
                          ),
                        ],
                      ),
                    ),
                  ),
                  SizedBox(height: 16.h),

                  // ── « Nouveau ? Créer un compte » ──
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      InterText(
                        text: 'login_new'.tr,
                        fontSize: 13.sp,
                        fontWeight: FontWeight.w500,
                        color: mutedColor,
                      ),
                      SizedBox(width: 6.w),
                      GestureDetector(
                        onTap: () => Get.to(() => const SignUpAsScreen()),
                        behavior: HitTestBehavior.opaque,
                        child: PoppinsText(
                          text: 'login_create'.tr,
                          fontSize: 13.sp,
                          fontWeight: FontWeight.w800,
                          color: const Color(0xFFCF3A0B),
                        ),
                      ),
                    ],
                  ),
                  SizedBox(height: 20.h),
                ],
              ),
            ),
          ),
        ),
      ),
        ),
    ),
    );
  }

  Widget _topIconButton(BuildContext context,
      {required IconData icon,
      required Color color,
      required VoidCallback onTap}) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: EdgeInsets.all(10.w),
        decoration: BoxDecoration(
          color: isDark ? AppColors.surfaceDarkForRole() : Colors.white,
          borderRadius: BorderRadius.circular(12.r),
          border: Border.all(
            color: isDark ? AppColors.dividerDarkForRole() : const Color(0xFFFFD5BB),
          ),
        ),
        child: Icon(icon, size: 21.sp, color: color),
      ),
    );
  }

  Widget _labelDivider(
      BuildContext context, String label, bool isDark, Color mutedColor) {
    final line = isDark ? AppColors.dividerDarkForRole() : const Color(0xFFFFD0B3);
    return Row(
      children: [
        Expanded(child: Divider(color: line, thickness: 1)),
        Padding(
          padding: EdgeInsets.symmetric(horizontal: 12.w),
          child: InterText(
            text: label,
            fontSize: 12.sp,
            color: mutedColor,
            fontWeight: FontWeight.w500,
          ),
        ),
        Expanded(child: Divider(color: line, thickness: 1)),
      ],
    );
  }

  // v585 (bug 17, Daniel : « le menu des langues qui apparaît la première
  // fois : qu'il soit bien traduit ») — l'ancien `Get.defaultDialog`
  // (ListTile Material, coche verte, bouton « Cancel » générique) est
  // remplacé par LE sélecteur signature de l'app : titre traduit dans les
  // 9 langues, nom de chaque langue écrit dans sa langue + drapeau, rangées
  // maison, jamais gris.
  void _showLanguageDialog(BuildContext context) {
    showAppLanguagePicker(context, AppColors.primaryColor);
  }
}

/// Carte « Reprendre » de la maquette : avatar + nom + rôle de la dernière
/// session, bouton qui préremplit l'e-mail. Aucune donnée sensible stockée.
class _ResumeCard extends StatelessWidget {
  const _ResumeCard({
    required this.hint,
    required this.roleLabel,
    required this.isDark,
    required this.onResume,
  });

  final Map<String, dynamic> hint;
  final String roleLabel;
  final bool isDark;
  final VoidCallback onResume;

  @override
  Widget build(BuildContext context) {
    final name = (hint['name'] ?? '').toString();
    final avatar = (hint['avatar'] ?? '').toString();
    final provider = (hint['provider'] ?? '').toString();
    final via = provider == 'google'
        ? ' · Google'
        : provider == 'apple'
            ? ' · Apple'
            : '';
    final sub = (roleLabel.isEmpty
            ? 'login_last_session'.tr
            : '$roleLabel · ${'login_last_session'.tr}') +
        via;

    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: isDark ? AppColors.surfaceDarkForRole() : Colors.white,
        borderRadius: BorderRadius.circular(20.r),
        border: Border.all(
          color: isDark ? AppColors.dividerDarkForRole() : const Color(0xFFFFD5BB),
        ),
        boxShadow: [
          BoxShadow(
            color: AppColors.shadow(0.05),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 46.w,
            height: 46.w,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(
                color: const Color(0xFFEF4918).withValues(alpha: 0.5),
                width: 2,
              ),
            ),
            child: ClipOval(
              child: avatar.isNotEmpty
                  ? Image.network(
                      avatar,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => _fallbackAvatar(),
                    )
                  : _fallbackAvatar(),
            ),
          ),
          SizedBox(width: 12.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                PoppinsText(
                  text: name.isEmpty
                      ? (hint['email'] ?? '').toString()
                      : name,
                  fontSize: 14.5.sp,
                  fontWeight: FontWeight.w700,
                  color: isDark ? Colors.white : const Color(0xFF2A1712),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                SizedBox(height: 2.h),
                OneLine657(child: InterText(
                  text: sub,
                  fontSize: 11.5.sp,
                  fontWeight: FontWeight.w500,
                  color: isDark
                      ? AppColors.textSecondaryDark
                      : const Color(0xFF6A3825),
                  maxLines: 1,
                )),
              ],
            ),
          ),
          SizedBox(width: 10.w),
          SoftPulse(
            child: GestureDetector(
            onTap: onResume,
            behavior: HitTestBehavior.opaque,
            child: Container(
              padding:
                  EdgeInsets.symmetric(horizontal: 16.w, vertical: 9.h),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFFEF4918), Color(0xFFE53715)],
                ),
                borderRadius: BorderRadius.circular(99.r),
              ),
              child: PoppinsText(
                text: 'login_resume'.tr,
                fontSize: 12.5.sp,
                fontWeight: FontWeight.w700,
                color: Colors.white,
              ),
            ),
          ),
          ),
        ],
      ),
    );
  }

  Widget _fallbackAvatar() => Container(
        color: const Color(0xFFFFFAF1),
        child: Center(
          child: PawIconWidget(PawIcon.paw, size: 20.sp, color: const Color(0xFFE53715)),
        ),
      );
}

/// Modern social login button with icon + label (Google/Apple).
/// Google: white background with subtle grey border.
/// Apple: black background with white text.
class _SocialLoginButton extends StatelessWidget {
  final VoidCallback? onTap;
  final String? imagePath;
  final IconData? icon;
  final String label;
  final bool isDark;
  // v23.1 part 200 — spinner par-bouton (Google ou Apple indépendant)
  final bool isLoading;

  const _SocialLoginButton({
    this.onTap,
    this.imagePath,
    this.icon,
    required this.label,
    required this.isDark,
    this.isLoading = false,
  });

  bool get _isApple => icon == Icons.apple;

  @override
  Widget build(BuildContext context) {
    final isAppleButton = _isApple;
    // v569 — Apple impose un bouton NOIR (ou blanc) avec son logo officiel et
    // le libellé « Se connecter avec Apple » traduit : on ne le colore pas.
    final Color fg =
        isAppleButton ? Colors.white : AppColors.textPrimary(context);

    return Opacity(
      opacity: onTap == null && !isLoading ? 0.5 : 1,
      child: Material(
        color: isAppleButton
            ? const Color(0xFF210702)
            : (isDark ? AppColors.surfaceDarkForRole() : Colors.white),
        borderRadius: BorderRadius.circular(14.r),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          splashColor: AppColors.paleTint(fg).withValues(alpha: 0.10),
          highlightColor: AppColors.paleTint(fg).withValues(alpha: 0.05),
          child: Container(
            width: double.infinity,
            height: 52.h,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14.r),
              border: isAppleButton
                  ? null
                  : Border.all(
                      color: isDark
                          ? AppColors.dividerDarkForRole()
                          : const Color(0xFFFFD1B4),
                      width: 1.2,
                    ),
            ),
            child: Center(
              child: isLoading
                  // v23.1 part 200 — spinner inline (remplace icon+label) sur
                  // CE bouton uniquement quand son provider est en cours
                  ? SizedBox(
                      width: 20.sp,
                      height: 20.sp,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.2,
                        valueColor: AlwaysStoppedAnimation<Color>(
                          isAppleButton
                              ? Colors.white
                              : AppColors.primaryColor,
                        ),
                      ),
                    )
                  : Padding(
                      padding: EdgeInsets.symmetric(horizontal: 14.w),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          if (imagePath != null)
                            Image.asset(
                              imagePath!,
                              height: 20.sp,
                              width: 20.sp,
                              fit: BoxFit.contain,
                            )
                          else if (icon != null)
                            Icon(icon, size: 21.sp, color: fg),
                          SizedBox(width: 10.w),
                          // Allemand / polonais : libellés longs → on réduit
                          // plutôt que de couper.
                          Flexible(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              alignment: Alignment.centerLeft,
                              child: InterText(
                                text: label,
                                fontSize: 14.5,
                                fontWeight: FontWeight.w600,
                                color: fg,
                                maxLines: 1,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
            ),
          ),
        ),
      ),
    );
  }
}
