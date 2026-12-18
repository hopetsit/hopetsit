// This file is kept for backward compatibility
// Import the main forgot password email screen instead
//
// v569 — il sert AUSSI de petite trousse visuelle commune aux 4 écrans du
// parcours « mot de passe oublié » (e-mail → code → nouveau mot de passe →
// succès). 667 (PAM) — gabarit du nouveau design : page crème, titre centré,
// bandeau avec Rex, champs en tuiles. RENDU SEULEMENT.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/widgets/rex667.dart';

export 'forgot_password_email_screen.dart' show ForgotPasswordEmailScreen;

/// Page commune du parcours.
class ForgotFlowPage667 extends StatelessWidget {
  const ForgotFlowPage667({
    super.key,
    required this.bar,
    required this.title,
    required this.children,
    this.subtitle = '',
    this.pose = RexPose667.gps,
  });
  final String bar;
  final String title;
  final String subtitle;
  final RexPose667 pose;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => EntryPage667(
        title: bar,
        onBack: () => Get.back<void>(),
        children: <Widget>[
          EntryHero667(title: title, sub: subtitle, pose: pose),
          ...children,
        ],
      );
}
