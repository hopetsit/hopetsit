// 676 (PAM, lot C, points 15 et 22) — « Mes annonces » dit la VÉRITÉ sur l'état
// d'une demande, et répond à « Tu cherches toujours ? » sans passer par l'e-mail.
//
//   masquée  : retirée par la modération (avec la raison) ;
//   en pause : retirée des listes faute de réponse → « Remettre en ligne » ;
//   question : « Tu cherches toujours ? » → Oui / Non (« Non » est confirmé) ;
//   terminée : close sans réservation attachée (jamais « En ligne »).
//
// Un serveur plus ancien n'envoie aucun de ces champs : rien ne s'affiche.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/ui661.dart';

enum PostState676 { online, reserved, asked, paused, hidden, ended }

/// État à montrer au propriétaire. Pure.
PostState676 postState676(PostModel p) {
  final bool reserved = p.reservedBy != null;
  if (p.status == 'closed') return reserved ? PostState676.reserved : PostState676.ended;
  // « Attend l'app » (commencée sur le site) n'est pas une décision de l'équipe.
  if (p.hidden == true && p.appPending2712 != true) return PostState676.hidden;
  if (reserved) return PostState676.reserved;
  if (p.silentMasked2712At != null) return PostState676.paused;
  if (p.silentAsked2712At != null) return PostState676.asked;
  return PostState676.online;
}

/// « Non, j'ai trouvé » : la demande quitte « Mes annonces ». Pure.
bool leavesMyPosts676(PostModel p) =>
    p.status == 'closed' && p.closedReason == 'owner_found_2712';

/// Dates passées : plus rien à remettre en ligne. Pure.
bool postIsPast676(PostModel p, {DateTime? now}) {
  final DateTime? end = p.endDate ?? p.startDate;
  if (end == null) return false;
  return end.toUtc().isBefore((now ?? DateTime.now()).toUtc().subtract(const Duration(days: 1)));
}

/// Libellé de la pastille pour un état particulier, null pour « En ligne » et
/// « Réservé » (pastilles d'avant, inchangées). Pure (hors `.tr`).
({String label, IconData icon})? statePill676(PostState676 s) => switch (s) {
      PostState676.hidden => (label: 'hide676_pill'.tr, icon: Icons.visibility_off_rounded),
      PostState676.paused => (label: 'pause676_pill'.tr, icon: Icons.pause_circle_rounded),
      PostState676.ended => (label: 'closed676_pill'.tr, icon: Icons.task_alt_rounded),
      _ => null,
    };

/// Raison lisible : la phrase automatique du serveur (toujours en français)
/// est traduite, celle écrite par l'équipe est montrée telle quelle. Pure.
String hiddenReason676(String? raw) {
  final String r = (raw ?? '').trim();
  if (r.isEmpty) return '';
  return r.startsWith('Compte bloqué ou suspendu') ? 'hide676_reason_account'.tr : r;
}

/// Réponse du serveur à « Tu cherches toujours ? » → phrase à montrer. Pure.
String stillAnswerKey676({required bool yes, required bool ok, required String why}) {
  if (why == 'booked') return 'still676_booked';
  if (!ok) return 'still676_gone';
  return yes ? 'still676_yes_done' : 'still676_no_done';
}

class PostStateNotice676 extends StatefulWidget {
  const PostStateNotice676({super.key, required this.post, required this.onChanged});
  final PostModel post;

  /// Le serveur a répondu : [gone] vrai quand la demande quitte la liste.
  final Future<void> Function(bool gone) onChanged;

  @override
  State<PostStateNotice676> createState() => _PostStateNotice676State();
}

class _PostStateNotice676State extends State<PostStateNotice676> {
  String _busy = '';

  Future<void> _answer(String answer) async {
    if (_busy.isNotEmpty) return;
    setState(() => _busy = answer);
    final bool yes = answer == 'yes';
    try {
      final dynamic r = await Get.find<ApiClient>().post(
        '/posts/${widget.post.id}/still-looking',
        body: <String, dynamic>{'answer': answer},
        requiresAuth: true,
      );
      final bool ok = r is Map && r['ok'] == true;
      final String why = r is Map ? (r['why'] ?? '').toString() : '';
      track654('app_cherche_toujours_${yes ? 'oui' : 'non'}', path: '/app/mes-annonces');
      _tell(stillAnswerKey676(yes: yes, ok: ok, why: why), good: ok);
      await widget.onChanged(!yes && ok && why != 'booked');
    } on ApiException catch (e) {
      final d = e.details;
      final bool gone = d is Map && d['why'] == 'gone';
      _tell(gone ? 'still676_gone' : 'still676_error', good: false);
      if (gone) await widget.onChanged(false);
    } catch (e) {
      AppLogger.logError('PostStateNotice676', error: e);
      _tell('still676_error', good: false);
    } finally {
      if (mounted) setState(() => _busy = '');
    }
  }

  void _tell(String key, {required bool good}) {
    if (good) {
      CustomSnackbar.showSuccess(title: 'still676_title'.tr, message: key.tr);
    } else {
      CustomSnackbar.showWarning(title: 'still676_title'.tr, message: key.tr);
    }
  }

  /// « Non » retire la demande pour de bon : toujours confirmé.
  void _confirmNo() => CustomConfirmationDialog.show(
        context: context,
        message: 'still676_confirm'.tr,
        yesText: 'still676_confirm_yes'.tr,
        cancelText: 'still676_confirm_no'.tr,
        onYes: () => _answer('no'),
      );

  @override
  Widget build(BuildContext context) {
    final PostModel p = widget.post;
    final PostState676 s = postState676(p);
    final bool past = postIsPast676(p);
    if (s == PostState676.hidden) {
      final String reason = hiddenReason676(p.bannedReason);
      return _card(
        context,
        key: 'hide676_${p.id}',
        icon: Icons.visibility_off_rounded,
        title: 'hide676_title'.tr,
        body: 'hide676_body'.tr,
        extra: <Widget>[
          if (reason.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text('hide676_reason'.tr.replaceAll('{reason}', reason),
                  key: Key('hide676_reason_${p.id}'),
                  style: inter667(size: 14, weight: FontWeight.w700, color: D667.ink(context), height: 1.4)),
            ),
        ],
      );
    }
    if (s == PostState676.paused && !past) {
      return _card(
        context,
        key: 'pause676_${p.id}',
        icon: Icons.pause_circle_rounded,
        title: 'pause676_title'.tr,
        body: 'pause676_body'.tr,
        extra: <Widget>[
          const SizedBox(height: 12),
          Primary661(
            key: Key('pause676_cta_${p.id}'),
            label: 'pause676_cta'.tr,
            accent: P662.owner,
            height: 48,
            loading: _busy == 'yes',
            onTap: _busy.isNotEmpty ? null : () => _answer('yes'),
          ),
        ],
      );
    }
    if (s == PostState676.asked && !past) {
      return _card(
        context,
        key: 'still676_${p.id}',
        icon: Icons.help_rounded,
        title: 'still676_title'.tr,
        body: 'still676_body'.tr,
        extra: <Widget>[
          const SizedBox(height: 12),
          Primary661(
            key: Key('still676_yes_${p.id}'),
            label: 'still676_yes'.tr,
            accent: P662.owner,
            height: 48,
            loading: _busy == 'yes',
            onTap: _busy.isNotEmpty ? null : () => _answer('yes'),
          ),
          const SizedBox(height: 14),
          Secondary661(
            key: Key('still676_no_${p.id}'),
            label: 'still676_no'.tr,
            accent: P662.owner,
            background: D667.card(context),
            height: 48,
            loading: _busy == 'no',
            onTap: _busy.isNotEmpty ? null : _confirmNo,
          ),
        ],
      );
    }
    return const SizedBox.shrink();
  }

  Widget _card(BuildContext context,
          {required String key,
          required IconData icon,
          required String title,
          required String body,
          List<Widget> extra = const <Widget>[]}) =>
      Container(
        key: Key(key),
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
            color: D667.tint(context, P662.owner), borderRadius: BorderRadius.circular(20)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
          Row(children: <Widget>[
            Icon(icon, size: 22, color: D667.onTint(context, P662.owner)),
            const SizedBox(width: 10),
            Expanded(child: Text(title, style: pop667(size: 16, color: D667.ink(context)))),
          ]),
          const SizedBox(height: 5),
          Text(body, style: inter667(size: 14, color: D667.ink(context), height: 1.4)),
          ...extra,
        ]),
      );
}
