// 655 (PAM, audit ZOE P1 n°3) — profil d'un gardien / promeneur ouvert DEPUIS
// la feuille « Tes candidats » : la barre du bas dit « Choisir {prénom} ·
// {total} » (le même total, frais compris, que la ligne du candidat, et la
// même action que « Choisir » de la feuille), « Lui parler », et un retour
// « ← Mes candidats ». Plus de « Réserver · dès X €/j » ici. Le profil ouvert
// d'ailleurs (carte, accueil, recherche) est inchangé : sans contexte, rien
// ne change.
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import '../../../widgets/app_text.dart';
import '../../map/widgets/pawmap_buttons.dart';
import 'public_profile_kit.dart';

const Color kOwnerRed655 = Color(0xFFC92A12);

/// Ce que la feuille sait d'une candidature au moment d'ouvrir le profil.
class CandProfileCtx655 {
  final String applicationId;
  final String providerId;
  final String firstName;

  /// Total frais compris, tel qu'écrit sur la ligne ('' = tarif à venir).
  final String total;

  /// Libellé quand « Choisir » ne peut pas encore payer (tarif à venir, dates).
  final String lockedLabel;

  /// La feuille choisit (même action que son bouton « Choisir »).
  final Future<void> Function() onChoose;

  /// La feuille ouvre la conversation (même action que « Lui parler »).
  final Future<void> Function() onTalk;

  const CandProfileCtx655({
    required this.applicationId,
    required this.providerId,
    required this.firstName,
    required this.total,
    required this.onChoose,
    required this.onTalk,
    this.lockedLabel = '',
    this.chosen = false,
  });

  /// 663 (consolidation) — candidat DÉJÀ choisi (paiement à faire) : le bouton dit « Payer {total} ».
  final bool chosen;

  /// Profil ouvert en ce moment depuis la feuille (un seul à la fois).
  static CandProfileCtx655? current;

  /// Le contexte du profil affiché, s'il vient bien de la feuille.
  static CandProfileCtx655? forProvider(String id) {
    final c = current;
    if (c == null || id.isEmpty) return null;
    return c.providerId == id ? c : null;
  }

  String get chooseLabel {
    if (chosen && total.isNotEmpty) return 'pay661_pay'.tr.replaceAll('{amount}', total);
    if (lockedLabel.isNotEmpty) return lockedLabel;
    final base = 'cand655_pf_choose'.tr.replaceAll('{name}', firstName);
    return total.isEmpty ? base : '$base · $total';
  }
}

/// Contextes préparés par la feuille, par candidature (lus à l'ouverture).
final Map<String, CandProfileCtx655> candProfileCtx655 =
    <String, CandProfileCtx655>{};

/// 655 (retouche 2, lecture de lot2_03) — titre de la barre du haut quand le
/// profil vient de « Tes candidats » : « Mes candidats » à côté de la flèche
/// de retour (le prénom n'est écrit qu'une fois, dans le portrait).
Widget candProfileTitle655() => Builder(
  builder: (BuildContext context) => Semantics(
    button: true,
    child: GestureDetector(
      key: const ValueKey<String>('cand655_pf_back'),
      behavior: HitTestBehavior.opaque,
      // Le libellé fait partie du retour : un appui dessus revient aussi.
      onTap: () => Navigator.of(context).maybePop(),
      child: OneLine657(child: PoppinsText(
        text: 'cand655_pf_back'.tr,
        fontSize: 17,
        fontWeight: FontWeight.w700,
        color: Colors.white,
        maxLines: 1,
      )),
    ),
  ),
);

/// Barre du bas du profil ouvert depuis un candidat : UNE rangée, « Lui
/// parler » (contour) puis « Choisir {prénom} · {total} » (plein, plus large).
class CandProfileBar655 extends StatelessWidget {
  const CandProfileBar655({super.key, required this.ctx});
  final CandProfileCtx655 ctx;

  Future<void> _leaveThen(
    BuildContext context,
    Future<void> Function() then,
  ) async {
    // Le profil se referme d'abord : on revient sur la feuille, qui agit.
    await Navigator.of(context).maybePop();
    await then();
  }

  @override
  Widget build(BuildContext context) {
    return PublicProfileActionBar(
      tight: true,
      // 655 (retouche BOB) — « Choisir Nora · 158,40 € » tient sur UNE ligne :
      // « Lui parler » devient un bouton carré (bulle seule, libellé lu par
      // VoiceOver), le bouton Choisir prend toute la place restante.
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            Semantics(
              button: true,
              label: 'cand655_talk'.tr,
              excludeSemantics: true,
              child: Tooltip(
                message: 'cand655_talk'.tr,
                child: Material(
                  color: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16.r),
                    side: const BorderSide(color: kOwnerRed655, width: 1.6),
                  ),
                  child: InkWell(
                    key: const ValueKey<String>('cand655_pf_talk'),
                    customBorder: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16.r)),
                    onTap: () => _leaveThen(context, ctx.onTalk),
                    child: SizedBox(
                      width: 56,
                      child: Center(
                        child: Icon(Icons.chat_bubble_rounded,
                            color: kOwnerRed655, size: 24.sp),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            SizedBox(width: 10.w),
            Expanded(
              child: PawSignatureButton(
                key: const ValueKey<String>('cand655_pf_choose'),
                label: ctx.chooseLabel,
                icon: Icons.check_circle_rounded,
                color: kOwnerRed655,
                action: PawButtonAction.book,
                singleLine: true,
                onTap: () => _leaveThen(context, ctx.onChoose),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
