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

import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667;
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart' show showMeetInvite667;
import 'package:hopetsit/views/meet667/meet_sheet667.dart' show showMeetSheet667;
import '../../../widgets/app_text.dart';
import 'profile_kit670.dart';
import '../../map/widgets/pawmap_buttons.dart';
import 'public_profile_kit.dart';

const Color kOwnerRed655 = Color(0xFFE53715);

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

/// 670 (pack « Candidats ») — « Rencontre gratuite » depuis la fiche : le fil du candidat est retrouvé ou créé (sans quitter
/// la fiche), puis la même fenêtre « proposer une rencontre » que dans le chat. Rencontre déjà proposée, ou pas permise par
/// le serveur : la conversation s'ouvre, avec sa carte et son état. Null = la rencontre est éteinte, pas de ligne.
Future<void> Function()? meetAction670(BuildContext context, CandProfileCtx655? ctx,
    {required String role, required String name, required String avatar}) {
  if (ctx == null || ctx.chosen || !PreMeetStore667.enabled.value) return null;
  Future<String?> thread({required bool navigate}) => ChatOpen0812.open(
      context: context, peerId: ctx.providerId, peerRole: role, peerName: name, peerAvatar: avatar, viewerRole: 'owner', navigate: navigate);
  return () async {
    final String? id = await thread(navigate: false);
    if (id == null) return;
    await PreMeetStore667.loadConversation(id);
    final MeetConv667? conv = PreMeetStore667.convs[id];
    if (!context.mounted) return;
    if (conv != null && showMeetInvite667(conv)) {
      final PreMeet667? made = await showMeetSheet667(context,
          conversationId: id, conv: conv, peerName: name, peerImage: avatar, accent: Tone670.of(role).main);
      if (made == null || !context.mounted) return;
    }
    await thread(navigate: true);
  };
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
  const CandProfileBar655({super.key, required this.ctx, required this.role});
  final CandProfileCtx655 ctx;

  /// 670 — la barre prend la couleur du candidat (vert promeneur, bleu gardien).
  final String role;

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
    final Tone670 tone = Tone670.of(role);
    final bool wide = MediaQuery.sizeOf(context).width >= 360 && MediaQuery.textScalerOf(context).scale(10) < 12;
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
              child: Material(
                color: D667.dark(context) ? Colors.transparent : Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16.r),
                  side: BorderSide(color: tone.ink(context), width: 1.6),
                ),
                child: InkWell(
                  key: const ValueKey<String>('cand655_pf_talk'),
                  customBorder: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16.r)),
                  onTap: () => _leaveThen(context, ctx.onTalk),
                  // 670 — « Écrire » en toutes lettres ; la bulle seule sur un petit écran ou en grand texte.
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minWidth: 52, minHeight: 52),
                    child: Padding(
                      padding: EdgeInsets.symmetric(horizontal: wide ? 14 : 0),
                      child: Row(mainAxisSize: MainAxisSize.min, mainAxisAlignment: MainAxisAlignment.center, children: <Widget>[
                        Icon(Icons.chat_bubble_outline_rounded, color: tone.ink(context), size: 22),
                        if (wide) ...<Widget>[
                          const SizedBox(width: 7),
                          Text('p670_write'.tr, style: pop667(size: 15, color: tone.ink(context), height: 1.2)),
                        ],
                      ]),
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
                color: tone.main,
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
