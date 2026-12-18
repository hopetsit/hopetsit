// 667 (BOB) — ce que le serveur dit après un changement de dates
// (`PUT /posts/:id`) : le candidat CHOISI a un nouveau prix
// (`chosenRepriced667`), un prix négocié est tombé
// (`negotiationsCancelled667`). Dit clairement, une seule fois.
//
// 667 (ARGENT) — `dayRuleChanged667 { days, message }` : une demande d'avant la
// règle des 24 h change de compte de jours. Ce nouveau compte et le nouveau
// prix du candidat choisi se lisent dans une fenêtre, AVANT de continuer.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart' show candidateCurrency644;
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// '' = rien de particulier. [currencyOf] : devise de la candidature ('' si
/// inconnue : aucun montant n'est alors écrit). Pure (hors `.tr`).
String datesNoticeText667(Map<String, dynamic>? res, {String Function(String applicationId)? currencyOf}) {
  if (res == null) return '';
  final List<String> out = <String>[];
  final dynamic c = res['chosenRepriced667'];
  if (c is Map) {
    final num? before = c['before'] is num ? c['before'] as num : null;
    final num? after = c['after'] is num ? c['after'] as num : null;
    if (c['released'] == true) {
      out.add('chg667_released'.tr);
    } else if (c['updated'] != false && before != null && after != null && (before - after).abs() > 0.004) {
      final String cur = currencyOf?.call('${c['applicationId'] ?? ''}') ?? '';
      if (cur.isNotEmpty) {
        out.add('chg667_chosen_price'
            .tr
            .replaceAll('{total}', CurrencyHelper.format(cur, after.toDouble()))
            .replaceAll('{old}', CurrencyHelper.format(cur, before.toDouble())));
      }
    }
  }
  final dynamic n = res['negotiationsCancelled667'];
  if (n is num && n > 0) out.add('chg667_neg_dropped'.tr);
  return out.join(' ');
}

String _currencyOf(String id) {
  if (!Get.isRegistered<ApplicationsController>()) return '';
  final ApplicationModel? a =
      Get.find<ApplicationsController>().applications.firstWhereOrNull((ApplicationModel x) => x.id == id);
  return a == null ? '' : candidateCurrency644(a);
}

/// Le texte du petit bandeau. Le nouveau prix du candidat choisi n'y est plus :
/// il vient d'être lu dans la fenêtre ([acknowledgeDates667]).
String datesNotice667(Map<String, dynamic>? res) => datesNoticeText667(res);

/// Le nouveau compte et le nouveau prix à faire lire. Null = rien à confirmer.
/// Pure (hors `.tr`).
({String title, String was, String text})? datesAck667(Map<String, dynamic>? res, {String Function(String applicationId)? currencyOf}) {
  if (res == null) return null;
  final dynamic r = res['dayRuleChanged667'];
  final dynamic c = res['chosenRepriced667'];
  final String said = r is Map ? '${r['message'] ?? ''}'.trim() : '';
  final int days = r is Map && r['days'] is num ? (r['days'] as num).toInt() : 0;
  final num? before = c is Map && c['before'] is num ? c['before'] as num : null;
  final num? after = c is Map && c['after'] is num ? c['after'] as num : null;
  final String cur = c is Map ? (currencyOf?.call('${c['applicationId'] ?? ''}') ?? '') : '';
  final bool priced = c is Map &&
      c['released'] != true &&
      c['updated'] != false &&
      before != null &&
      after != null &&
      (before - after).abs() > 0.004 &&
      cur.isNotEmpty;
  if (priced) {
    return (
      title: CurrencyHelper.format(cur, after.toDouble()),
      was: 'chg667_ack_was'.tr.replaceAll('{old}', CurrencyHelper.format(cur, before.toDouble())),
      text: said,
    );
  }
  if (days > 0) {
    return (title: days == 1 ? 'chg667_ack_days1'.tr : 'chg667_ack_days'.tr.replaceAll('{n}', '$days'), was: '', text: said);
  }
  return null;
}

/// Fait lire ce qui change ; ne fait rien s'il n'y a rien de nouveau.
Future<void> acknowledgeDates667(Map<String, dynamic>? res, {Color accent = AppColors.ownerAccent}) async {
  final a = datesAck667(res, currencyOf: _currencyOf);
  final BuildContext? context = Get.overlayContext ?? Get.context;
  if (a == null || context == null || !context.mounted) return;
  final bool priced = a.was.isNotEmpty;
  await showRexSheet667<void>(
    context,
    accent: accent,
    title: 'chg667_ack_title'.tr,
    sheetKey: const ValueKey<String>('chg667_ack'),
    body: (BuildContext s) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        RexPanel667(
          accent: accent,
          eyebrow: priced ? 'chg667_ack_price'.tr : 'chg667_saved'.tr,
          title: a.title,
          pose: RexPose667.heart,
          lines: <RexLine667>[if (priced) RexLine667(a.was)],
        ),
        if (a.text.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(6, 16, 6, 4),
            child: Text(a.text,
                key: const ValueKey<String>('chg667_ack_text'),
                textAlign: TextAlign.center,
                style: inter667(size: 15, color: D667.ink(s), height: 1.45)),
          ),
      ],
    ),
    bottom: (BuildContext s) => Primary661(
      key: const ValueKey<String>('chg667_ack_ok'),
      label: 'chg667_ack_ok'.tr,
      icon: Icons.check_rounded,
      accent: accent,
      onTap: () => Navigator.of(s).pop(),
    ),
  );
}

/// 409 POST_PAID_LOCKED : phrase simple ; '' pour toute autre erreur.
String postLockedText667(Object e) => serverErrorCodeOf(e) == 'POST_PAID_LOCKED' ? 'chg667_locked'.tr : '';

/// Écrans qui n'ont pas leur propre message : une information, rien d'autre.
void showDatesNotice667(Map<String, dynamic>? res) {
  final String t = datesNotice667(res);
  if (t.isNotEmpty) CustomSnackbar.showInfo(title: 'chg667_saved'.tr, message: t);
}
