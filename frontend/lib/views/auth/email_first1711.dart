// 1711 (NEO, ordre de Daniel du 17/11/2026) — inscription « e-mail d'abord » :
// les deux étapes posées DEVANT l'assistant (« Ton e-mail », « Code reçu par
// e-mail ») et la tuile « e-mail confirmé » de la 1re étape de l'assistant.
// État et appels serveur : `controllers/email_first1711.dart`.
//
// Règles GetX du projet : chaque Obx lit ses `.value` directement (jamais
// `Obx(() => Builder(...))`), aucun `CrossAxisAlignment.stretch`.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/email_first1711.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/login_screen.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// 643 (ZOE, contrôle du 17/11) — ouvre l'écran de connexion SANS jamais en
/// monter deux à la fois. `LoginScreen` partage la clé de formulaire de
/// `AuthController` : un `Get.offAll(LoginScreen)` lancé alors qu'un écran de
/// connexion est déjà dans la pile (Connexion → Créer un compte → … → « Se
/// connecter ») en montait un second pendant la transition → « Duplicate
/// GlobalKey », champ mot de passe mort (vu au simulateur). S'il y en a déjà
/// un dans la pile, on y REVIENT ; sinon on l'ouvre comme avant.
void openLoginScreen1711() {
  bool found = false;
  Get.until((route) {
    if (route.settings.name == '/LoginScreen') found = true;
    return found || route.isFirst;
  });
  if (!found) Get.offAll(() => const LoginScreen());
}

/// Étape « Ton e-mail ».
class EmailFirstEmailStep extends StatelessWidget {
  const EmailFirstEmailStep({
    super.key,
    required this.ef,
    required this.accent,
    required this.onLogin,
    this.showHeader = true,
  });

  /// 649 — faux quand l'écran appelant porte déjà son titre (« publier
  /// d'abord » : « Où t'envoyer les réponses ? »).
  final bool showHeader;

  final EmailFirst1711 ef;
  final Color accent;

  /// « Se connecter » (un compte existe déjà pour cette adresse).
  final VoidCallback onLogin;

  @override
  Widget build(BuildContext context) {
    final Color ink = D667.ink(context);
    final Color soft = D667.soft(context);
    return Column(
      key: const Key('ef_email_step'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (showHeader)
          EntryHero667(
            accent: accent,
            title: 'ef_email_title'.tr,
            sub: 'ef_email_sub'.tr,
            pose: RexPose667.heart,
          ),
        Obx(() => EntryField667(
              label: 'signup_field_email'.tr,
              accent: accent,
              error: ef.error.value.isNotEmpty,
              child: TextField(
                key: const Key('ef_email_field'),
                controller: ef.emailController,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.done,
                autocorrect: false,
                enableSuggestions: false,
                autofillHints: const [AutofillHints.email],
                onChanged: (_) => ef.onEmailEdited(),
                onSubmitted: (_) => ef.submitEmail(),
                cursorColor: accent,
                style: entryText667(context),
                decoration: entryInput667(context, hint: 'ef_email_hint'.tr),
              ),
            )),
        Obx(() {
          final err = ef.error.value;
          final sug = ef.suggestion.value;
          final exists = ef.exists.value;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (err.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.fromLTRB(6, 8, 6, 0),
                  child: Text(err,
                      key: const Key('ef_error'),
                      style: inter667(size: 13, weight: FontWeight.w600, color: entryDanger667(context))),
                ),
              if (sug.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Material(
                    color: D667.tint(context, accent),
                    borderRadius: BorderRadius.circular(18),
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      key: const Key('ef_suggestion'),
                      onTap: ef.applySuggestion,
                      child: Padding(
                        padding: const EdgeInsets.all(13),
                        child: Row(
                          children: [
                            Icon(Icons.auto_fix_high_rounded, size: 20, color: D667.onTint(context, accent)),
                            const SizedBox(width: 11),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('ef_suggest_q'.tr, style: inter667(size: 12.5, color: soft)),
                                  const SizedBox(height: 2),
                                  Text(sug, style: inter667(size: 15, weight: FontWeight.w700, color: ink)),
                                  const SizedBox(height: 2),
                                  Text('ef_suggest_use'.tr,
                                      style: inter667(
                                          size: 13, weight: FontWeight.w700, color: D667.onTint(context, accent))),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              if (exists)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Container(
                    key: const Key('ef_exists'),
                    width: double.infinity,
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                        color: D667.card(context), borderRadius: BorderRadius.circular(18)),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('ef_exists_title'.tr, style: pop667(size: 15, color: ink)),
                        const SizedBox(height: 2),
                        Text('ef_exists_sub'.tr, style: inter667(size: 13, color: soft)),
                        const SizedBox(height: 10),
                        Secondary661(
                          key: const Key('ef_login'),
                          label: 'ef_exists_login'.tr,
                          accent: accent,
                          onTap: onLogin,
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          );
        }),
        const SizedBox(height: 6),
        EntryNote667('ef_email_note'.tr),
      ],
    );
  }
}

/// Étape « Code reçu par e-mail ».
class EmailFirstCodeStep extends StatelessWidget {
  const EmailFirstCodeStep({super.key, required this.ef, required this.accent});

  final EmailFirst1711 ef;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final Color tone = D667.accent(context, accent);
    return Column(
      key: const Key('ef_code_step'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // L'adresse dans le bandeau : deux lignes s'il le faut, jamais coupée.
        Obx(() => EntryHero667(
              accent: accent,
              title: 'ef_code_title'.tr,
              sub: 'ef_code_sub'.tr,
              extra: ef.pendingEmail.value,
              extraKey: const Key('ef_code_email'),
              pose: RexPose667.gps,
            )),
        EntryPin667(
          pinKey: const Key('ef_pin'),
          length: EmailFirst1711.codeLength,
          accent: accent,
          controller: ef.codeController,
          autofocus: true,
          // Collage accepté : « 123 456 » ou « 123-456 » → 123456.
          formatters: [FilteringTextInputFormatter.digitsOnly],
          onChanged: ef.onCodeEdited,
          onCompleted: (v) => ef.submitCode(v),
        ),
        Obx(() {
          final err = ef.error.value;
          final info = ef.info.value;
          if (err.isEmpty && info.isEmpty) return const SizedBox(height: 10);
          return Padding(
            padding: const EdgeInsets.fromLTRB(6, 12, 6, 2),
            child: Center(
              child: Text(
                err.isNotEmpty ? err : info,
                key: Key(err.isNotEmpty ? 'ef_error' : 'ef_info'),
                textAlign: TextAlign.center,
                style: inter667(
                    size: 13.5,
                    weight: FontWeight.w600,
                    color: err.isNotEmpty ? entryDanger667(context) : entryOk667(context)),
              ),
            ),
          );
        }),
        Center(
          child: Link661(
            key: const Key('ef_paste'),
            label: 'ef_code_paste'.tr,
            icon: Icons.content_paste_rounded,
            color: tone,
            onTap: ef.pasteFromClipboard,
          ),
        ),
        Center(
          child: Obx(() {
            final left = ef.resendIn.value;
            if (left > 0) {
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Text('ef_code_resend_in'.tr.replaceAll('{s}', left.toString()),
                    key: const Key('ef_resend_wait'),
                    textAlign: TextAlign.center,
                    style: inter667(size: 13.5, color: D667.soft(context))),
              );
            }
            return Link661(
              key: const Key('ef_resend'),
              label: 'ef_code_resend'.tr,
              color: tone,
              onTap: ef.resend,
            );
          }),
        ),
        Center(
          child: Link661(
            key: const Key('ef_change'),
            label: 'ef_code_change'.tr,
            color: tone,
            onTap: ef.changeEmail,
          ),
        ),
        EntryNote667('ef_code_spam'.tr),
      ],
    );
  }
}

/// Tuile « e-mail confirmé » (1re étape de l'assistant) : l'adresse validée
/// par le code, affichée et non modifiable.
class EmailFirstConfirmedTile extends StatelessWidget {
  const EmailFirstConfirmedTile({super.key, required this.email});

  final String email;

  @override
  Widget build(BuildContext context) {
    final Color ok = D667.onTint(context, AppColors.walkerAccent);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Container(
        key: const Key('ef_confirmed'),
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(13, 11, 13, 11),
        decoration: BoxDecoration(
          color: D667.tint(context, AppColors.walkerAccent),
          borderRadius: BorderRadius.circular(18),
        ),
        child: Row(
          children: [
            Icon(Icons.mark_email_read_rounded, size: 22, color: ok),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  OneLine657(
                    child: Text(email,
                        maxLines: 1,
                        style: inter667(size: 15, weight: FontWeight.w700, color: D667.ink(context))),
                  ),
                  const SizedBox(height: 1),
                  Text('ef_confirmed'.tr, style: inter667(size: 12.5, weight: FontWeight.w600, color: ok)),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Icon(Icons.lock_outline_rounded, size: 18, color: ok),
          ],
        ),
      ),
    );
  }
}
