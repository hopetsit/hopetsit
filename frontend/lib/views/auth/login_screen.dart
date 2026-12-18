import 'dart:io';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_images.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_email_screen.dart';
import 'package:hopetsit/views/auth/owner_link636.dart';
import 'package:hopetsit/views/auth/sign_up_as.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/guest/guest_landing_screen.dart';
import 'package:hopetsit/views/profile/widgets/appearance_language_section.dart' show showAppLanguagePicker;
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/custom_text_field.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// v540 — écran de connexion « Bon retour ❤ » (maquette LAP écran 2a).
/// Reskin visuel UNIQUEMENT : toute la logique (formKey, contrôleurs email/
/// mot de passe, validateurs, handleLoginWithNavigation, spinners Google/
/// Apple indépendants, mot de passe oublié, langue, thème) est inchangée.
/// Nouveautés : carte « Reprendre » (dernier compte connecté, stocké par
/// AuthController dans 'last_login_hint' — jamais de mot de passe),
/// « Se souvenir de moi » (préremplit l'e-mail), sortie invité en bas.
/// 667 (maquette « connexion », 16/12) — habillage du nouveau design ; la
/// langue et l'apparence passent derrière le globe du haut.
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
    final Color brand = D667.accent(context, AppColors.primaryColor);
    return EntryPage667(
      title: dz667('login'),
      onBack: Navigator.of(context).canPop() ? () => Navigator.of(context).maybePop() : null,
      // Langue et apparence : toujours sous la main avant d'avoir un compte.
      trailing: IconButton(
        key: const Key('login667_look'),
        tooltip: dz667('l_look'),
        constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
        onPressed: () => _showLook(context),
        icon: Icon(Icons.language_rounded, size: 22, color: D667.ink(context)),
      ),
      children: <Widget>[
        EntryHero667(title: dz667('l_h'), sub: dz667('l_sub'), pose: RexPose667.happy),
        // ── « Reprendre » : dernier compte connecté ──
        if (_hint != null) ...<Widget>[
          _ResumeCard(
            hint: _hint!,
            roleLabel: _roleLabel((_hint!['role'] ?? '').toString()),
            onResume: () {
              // v544 — Daniel : « compte Google/Apple → Reprendre demande un
              // mot de passe ». On relance le flux du provider mémorisé ;
              // e-mail → préremplir + focus mot de passe.
              final provider = (_hint!['provider'] ?? 'email').toString();
              if (provider == 'google') {
                controller.loginWithGoogle();
                return;
              }
              if (provider == 'apple') {
                controller.loginWithApple();
                return;
              }
              controller.emailController.text = (_hint!['email'] ?? '').toString();
              _passwordFocus.requestFocus();
            },
          ),
          const SizedBox(height: 10),
        ],
        Form(
          key: controller.formKey,
          child: Column(children: <Widget>[
            CustomTextField(
              labelText: 'label_email'.tr,
              hintText: 'hint_email'.tr,
              controller: controller.emailController,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.next,
              validator: controller.validateEmail,
            ),
            const SizedBox(height: 8),
            CustomTextField(
              labelText: 'label_password'.tr,
              hintText: 'hint_password_login'.tr,
              focusNode: _passwordFocus,
              controller: controller.passwordController,
              obscureText: true,
              showPasswordToggle: true,
              textInputAction: TextInputAction.done,
              validator: controller.validatePassword,
            ),
          ]),
        ),
        const SizedBox(height: 4),
        // « Se souvenir de moi » : seul l'e-mail est gardé, jamais le mot de
        // passe.
        Semantics(
          container: true,
          child: InkWell(
            key: const Key('login667_remember'),
            borderRadius: BorderRadius.circular(14),
            onTap: () => setState(() => _remember = !_remember),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: Row(children: <Widget>[
                const SizedBox(width: 6),
                Expanded(
                  child: Text('login_remember'.tr,
                      style: inter667(size: 14, weight: FontWeight.w600, color: D667.ink(context))),
                ),
                const SizedBox(width: 8),
                Switch(
                  value: _remember,
                  activeThumbColor: Colors.white,
                  activeTrackColor: AppColors.primaryColor,
                  inactiveThumbColor: D667.soft(context),
                  inactiveTrackColor: D667.slot(context, AppColors.primaryColor),
                  trackOutlineColor: const WidgetStatePropertyAll<Color>(Colors.transparent),
                  onChanged: (v) => setState(() => _remember = v),
                ),
              ]),
            ),
          ),
        ),
        const SizedBox(height: 6),
        Obx(
          () => Primary661(
            key: const Key('login667_submit'),
            label: 'title_login'.tr,
            accent: AppColors.primaryColor,
            loading: controller.isLoading.value,
            onTap: controller.isLoading.value ? null : _login,
          ),
        ),
        Center(
          child: Link661(
            key: const Key('login667_forgot'),
            label: 'forgot_password'.tr,
            color: brand,
            onTap: () => Get.to(
              () => const ForgotPasswordEmailScreen(),
              transition: Transition.rightToLeft,
            ),
          ),
        ),
        // ── 636 : compte créé par le site (sans mot de passe) → lien par
        // e-mail qui ouvre les candidats dans l'app ──
        OwnerLinkCard636(emailOf: () => controller.emailController.text),
        _or('or_continue_with'.tr),
        // v540 — dans un Obx : les boutons se désactivent et tournent.
        Obx(() {
          final bool busy = controller.isLoading.value ||
              controller.isGoogleLoginLoading.value ||
              controller.isAppleLoginLoading.value;
          return Column(children: <Widget>[
            EntrySocial667(
              label: 'auth569_google_continue'.tr,
              image: AppImages.googleIcon,
              loading: controller.isGoogleLoginLoading.value,
              onTap: busy ? null : () => controller.loginWithGoogle(),
            ),
            if (Platform.isIOS) ...<Widget>[
              const SizedBox(height: 8),
              EntrySocial667(
                label: 'auth569_apple_continue'.tr,
                icon: Icons.apple,
                loading: controller.isAppleLoginLoading.value,
                onTap: busy ? null : () => controller.loginWithApple(),
              ),
            ],
          ]);
        }),
        const SizedBox(height: 10),
        Center(
          child: Link661(
            key: const Key('login667_create'),
            label: '${'login_new'.tr} ${'login_create'.tr}',
            color: brand,
            onTap: () => Get.to(() => const SignUpAsScreen()),
          ),
        ),
        // La découverte, sans l'ancienne mention « sans compte » (Daniel, 17/12).
        Center(
          child: Link661(
            key: const Key('login667_explore'),
            label: 'need649_explore_link'.tr,
            color: D667.soft(context),
            onTap: () => Get.offAll(() => const GuestLandingScreen()),
          ),
        ),
        // ── Rappel discret : la connexion est chiffrée ──
        Row(mainAxisAlignment: MainAxisAlignment.center, children: <Widget>[
          Icon(Icons.lock_rounded, size: 13, color: D667.soft(context)),
          const SizedBox(width: 6),
          Flexible(
            child: Text('auth569_secure_login'.tr,
                textAlign: TextAlign.center,
                style: inter667(size: 12.5, color: D667.soft(context))),
          ),
        ]),
      ],
    );
  }

  Widget _or(String label) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(children: <Widget>[
          Expanded(child: Container(height: 1, color: D667.line(context, AppColors.primaryColor))),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Text(label,
                style: inter667(size: 13, weight: FontWeight.w500, color: D667.soft(context))),
          ),
          Expanded(child: Container(height: 1, color: D667.line(context, AppColors.primaryColor))),
        ]),
      );

  /// Langue, clair ou sombre : les deux réglages qui étaient en haut de page.
  void _showLook(BuildContext context) {
    final bool dark = Theme.of(context).brightness == Brightness.dark;
    showProfileSheet<void>(
      context,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        child: Column(mainAxisSize: MainAxisSize.min, children: <Widget>[
          const ProfileSheetHandle(),
          EntryRow667(
            key: const Key('login667_lang'),
            icon: Icons.language_rounded,
            label: 'language_dialog_title'.tr,
            onTap: () {
              Navigator.of(ctx).pop();
              _showLanguageDialog(context);
            },
          ),
          EntryRow667(
            key: const Key('login667_theme'),
            icon: dark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
            label: dark ? 'theme_light'.tr : 'theme_dark'.tr,
            onTap: () {
              Navigator.of(ctx).pop();
              Get.changeThemeMode(Get.isDarkMode ? ThemeMode.light : ThemeMode.dark);
            },
          ),
        ]),
      ),
    );
  }

  void _showLanguageDialog(BuildContext context) {
    showAppLanguagePicker(context, AppColors.primaryColor);
  }
}

/// « Reprendre » : avatar, nom et rôle de la dernière session. Aucune donnée
/// sensible stockée.
class _ResumeCard extends StatelessWidget {
  const _ResumeCard({required this.hint, required this.roleLabel, required this.onResume});

  final Map<String, dynamic> hint;
  final String roleLabel;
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
      padding: const EdgeInsets.fromLTRB(11, 10, 10, 10),
      decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(20)),
      child: Row(children: <Widget>[
        ClipOval(
          child: SizedBox(
            width: 46,
            height: 46,
            child: avatar.isNotEmpty
                ? Image.network(avatar, fit: BoxFit.cover, errorBuilder: (_, __, ___) => _fallback(context))
                : _fallback(context),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              OneLine657(
                child: Text(name.isEmpty ? (hint['email'] ?? '').toString() : name,
                    maxLines: 1, style: pop667(size: 15, color: D667.ink(context))),
              ),
              const SizedBox(height: 2),
              Text(sub, style: inter667(size: 12.5, color: D667.soft(context))),
            ],
          ),
        ),
        const SizedBox(width: 8),
        EntryPill667(key: const Key('login667_resume'), label: 'login_resume'.tr, onTap: onResume),
      ]),
    );
  }

  Widget _fallback(BuildContext context) => ColoredBox(
        color: D667.tint(context, AppColors.primaryColor),
        child: Center(
          child: PawIconWidget(PawIcon.paw,
              size: 20, color: D667.onTint(context, AppColors.primaryColor)),
        ),
      );
}
