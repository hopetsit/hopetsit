// 672 (21/12/2026, décision de Daniel en direct : « le 1 c'est bien ») — « ENVOYER MON CODE À PAUL ».
//
// Le cas d'Alex et Craig (19/12) : le gardien n'avait pas le code. Désormais :
//   · PROPRIÉTAIRE : sous son code (fiche, page de la réservation, fenêtre « Mon code »), un bouton
//     « Envoyer mon code à Paul ». Une confirmation courte, puis le serveur pose une CARTE dans le chat de la
//     réservation et prévient Paul (`POST /bookings/:id/send-code672`). La réponse ne contient jamais le code ;
//   · GARDIEN / PROMENEUR : la carte du chat porte « Valider la remise » (ou « Valider le retour ») : un appui ouvre
//     la feuille habituelle avec le code DÉJÀ saisi (photo / position comme avant). La saisie à la main reste possible.
//   · la carte suit son état serveur : active → « Remise validée » / « Retour validé » (used), ou « Un code plus récent
//     a été envoyé » (replaced). Mise à jour en direct par `message:updated`.
// Couleurs : celles du rôle qui REGARDE (propriétaire orange, gardien bleu, promeneur vert). Aucun gris.
import 'package:hopetsit/utils/de_nom667.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/handover/handover_kit667.dart' show CodeBoxes667, hoName667, hoPet667;
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart' show hubServiceDay664;
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart' show hubWhenLines664;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart' show showAppConfirmDialog;
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Le propriétaire peut-il envoyer son code maintenant ? (payée, code connu, remise ou retour en attente). Pure.
bool canSendCode672(BookingModel b) {
  if ((b.handoverCode ?? '').trim().length != 4) return false;
  final String pay = (b.paymentStatus ?? '').toLowerCase();
  final String st = b.status.toLowerCase();
  if (pay != 'paid' && st != 'paid') return false;
  if (const <String>['cancelled', 'refunded', 'rejected', 'expired'].contains(st)) return false;
  final String cs = b.confirmationStatus.toLowerCase();
  return !const <String>['confirmed', 'disputed', 'awaiting_confirmation'].contains(cs);
}

/// Tests : remplace l'appel serveur et la confirmation.
@visibleForTesting
Future<Map<String, dynamic>> Function(String bookingId)? sendCodeForTest672;
@visibleForTesting
Future<bool> Function()? confirmForTest672;

/// 676 (liste du ZIP du 21/12 : « nom + animal + dates ») — « Rex · Demain · 14 → 17 déc. · 4 jours » : la réservation
/// dont le code part. Mêmes mots que la carte de Réservations ; '' si aucune date n'est connue.
String sendCodeWhen676(BookingModel b, {DateTime? now}) {
  if (hubServiceDay664(b) == null) return '';
  final w = hubWhenLines664(b, now: now);
  return <String>['{pet}'.nom667('{pet}', hoPet667(b, isOwner: true)), w.day, w.time].where((x) => x.trim().isNotEmpty).join(' · ');
}

/// « Envoyer mon code à Paul » : confirmation courte, envoi, bannière. Vrai si la carte est partie.
Future<bool> sendMyCode672(BuildContext context, BookingModel b, {Color accent = AppColors.ownerAccent}) async {
  final String name = hoName667(b, isOwner: true);
  final String pet = hoPet667(b, isOwner: true);
  String f(String k) => k.tr.replaceAll('{name}', name).nom667('{pet}', pet);
  final Future<bool> Function()? ask = confirmForTest672;
  final bool ok;
  if (ask != null) {
    ok = await ask();
  } else {
    ok = (await showAppConfirmDialog(
          context,
          title: f('send672_confirm_title'),
          // 676 — d'abord la réservation concernée, puis quand l'envoyer.
          message: <String>[sendCodeWhen676(b), f('send672_confirm_body')].where((x) => x.isNotEmpty).join('\n\n'),
          confirmLabel: 'send672_confirm_yes'.tr,
          icon: Icons.key_rounded,
          accent: accent,
        )) ==
        true;
  }
  if (!ok) return false;
  try {
    final f2 = sendCodeForTest672;
    if (f2 != null) {
      await f2(b.id);
    } else {
      await Get.find<OwnerRepository>().sendHandoverCode672(bookingId: b.id);
    }
    CustomSnackbar.showSuccess(title: 'code672_eyebrow'.tr, message: f('send672_sent'));
    return true;
  } on ApiException catch (e) {
    final dynamic d = e.details;
    final String code = d is Map ? '${d['code'] ?? ''}' : '';
    CustomSnackbar.showError(
      title: 'common_error'.tr,
      message: code == 'CODE_NOT_NEEDED' ? 'send672_not_now'.tr : 'common_error_generic'.tr,
    );
  } catch (_) {
    CustomSnackbar.showError(title: 'common_error'.tr, message: 'common_error_generic'.tr);
  }
  return false;
}

/// Le bouton du propriétaire, posé sous son code.
class SendCodeButton672 extends StatefulWidget {
  const SendCodeButton672({super.key, required this.booking, this.accent = AppColors.ownerAccent});
  final BookingModel booking;
  final Color accent;

  @override
  State<SendCodeButton672> createState() => _SendCodeButton672State();
}

class _SendCodeButton672State extends State<SendCodeButton672> {
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    if (!canSendCode672(widget.booking)) return const SizedBox.shrink();
    final String name = hoName667(widget.booking, isOwner: true);
    return Primary661(
      key: const ValueKey<String>('send672_button'),
      label: 'send672_button'.tr.replaceAll('{name}', name),
      icon: Icons.send_rounded,
      accent: widget.accent,
      loading: _busy,
      twoLines: true,
      onTap: () async {
        if (_busy) return;
        setState(() => _busy = true);
        try {
          await sendMyCode672(context, widget.booking, accent: widget.accent);
        } finally {
          if (mounted) setState(() => _busy = false);
        }
      },
    );
  }
}

// ───────────────────────────── carte du chat ─────────────────────────────

/// Le message est-il une carte « code de remise » ?
bool isHandoverCode672(ChatMessageBase m) => m.type == 'handover_code' && !m.isDeleted;

/// Tests : remplace la lecture de la réservation et la validation.
@visibleForTesting
Future<void> Function(String bookingId, String step, String code)? validateForTest672;

/// « Valider la remise / le retour » : la réservation relue, puis la feuille habituelle, code déjà saisi.
Future<void> validateFromChat672({required String bookingId, required String step, required String code}) async {
  final f = validateForTest672;
  if (f != null) return f(bookingId, step, code);
  final bool walker = AppColors.activeRoleAccent() == AppColors.walkerAccent;
  BookingModel? b;
  try {
    b = walker
        ? await Get.find<WalkerRepository>().getBookingDetail(bookingId)
        : await Get.find<SitterRepository>().getBookingDetail(bookingId);
  } catch (_) {
    b = null;
  }
  if (b == null || bookingId.isEmpty || b.id != bookingId ||
      (step != 'pickup' && step != 'return')) {
    CustomSnackbar.showError(title: 'common_error'.tr, message: 'common_error_generic'.tr);
    return;
  }
  final Color accent = AppColors.roleAccent(walker ? 'walker' : 'sitter');
  if (step == 'return') {
    await BookingActions0812.providerComplete(b, role: walker ? 'walker' : 'sitter', accent: accent, presetCode: code);
  } else {
    await BookingActions0812.providerStart(b, role: walker ? 'walker' : 'sitter', accent: accent, presetCode: code);
  }
}

/// La carte « Code de remise » dans le fil (les deux côtés).
class HandoverCodeCard672 extends StatelessWidget {
  const HandoverCodeCard672({super.key, required this.message, required this.accent});
  final ChatMessageBase message;

  /// Couleur du rôle de la personne qui regarde.
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final Map<String, dynamic> md = message.metadata;
    final String code = '${md['code'] ?? ''}'.trim();
    final String step = '${md['step'] ?? 'pickup'}' == 'return' ? 'return' : 'pickup';
    final String status = '${md['status'] ?? 'active'}';
    final String petName = '${md['petName'] ?? ''}'.trim();
    final String pet = petName.isNotEmpty ? petName : 'bh0812_pet_fallback'.tr;
    final String provider = '${md['providerName'] ?? ''}'.trim();
    final bool mine = message.isFromCurrentUser; // le propriétaire qui l'a envoyée
    final Role667 r = D667.of(accent);
    final bool active = status == 'active';
    // 677 — sans nom d'animal, « ton animal » n'est vrai que chez le propriétaire : phrase neutre chez le prestataire.
    final String stepLine = !mine && petName.isEmpty
        ? (step == 'return' ? 'send677_card_return_any' : 'send677_card_pickup_any').tr
        : (step == 'return' ? 'send672_card_return' : 'send672_card_pickup').tr.nom667('{pet}', pet);
    final String doneLine = (step == 'return' ? 'send672_done_return' : 'send672_done_pickup').tr;

    final Widget body = Container(
      key: ValueKey<String>('send672_card_${message.id}'),
      width: double.infinity,
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rCard),
        boxShadow: D667.cardShadow(context, accent),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          // En-tête au dégradé du rôle : clé + « CODE DE REMISE » + l'étape.
          Container(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            decoration: BoxDecoration(gradient: r.gradient),
            child: Row(
              children: <Widget>[
                Container(
                  width: 38,
                  height: 38,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.22),
                    borderRadius: BorderRadius.circular(13),
                    border: Border.all(color: Colors.white.withValues(alpha: 0.40)),
                  ),
                  child: const Icon(Icons.key_rounded, size: 20, color: Colors.white),
                ),
                const SizedBox(width: 11),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text(
                        'code672_eyebrow'.tr.toUpperCase(),
                        style: inter667(size: 10.5, weight: FontWeight.w700, color: Colors.white.withValues(alpha: 0.88))
                            .copyWith(letterSpacing: 0.7),
                      ),
                      const SizedBox(height: 2),
                      Text(stepLine, style: pop667(size: 15, weight: FontWeight.w700, color: Colors.white)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (code.length == 4)
                  Opacity(
                    opacity: active ? 1 : 0.55,
                    child: Semantics(
                      label: code.split('').join(' '),
                      excludeSemantics: true,
                      child: CodeBoxes667(digits: code, accent: accent),
                    ),
                  ),
                const SizedBox(height: 12),
                if (status == 'used')
                  _state(context, Icons.check_circle_rounded, doneLine, const Color(0xFF078A3C), key: 'send672_used')
                else if (status == 'replaced')
                  _state(context, Icons.history_rounded, 'send672_replaced'.tr, accent, key: 'send672_replaced')
                else if (mine)
                  _state(
                    context,
                    Icons.done_all_rounded,
                    provider.isNotEmpty ? 'send672_card_sent_to'.tr.replaceAll('{name}', provider) : 'send672_preview'.tr.replaceFirst('🔑 ', ''),
                    accent,
                    key: 'send672_sent_to',
                  )
                else
                  Primary661(
                    key: const ValueKey<String>('send672_validate'),
                    label: (step == 'return' ? 'send672_validate_return' : 'send672_validate_pickup').tr,
                    icon: Icons.verified_rounded,
                    accent: accent,
                    onTap: () => validateFromChat672(bookingId: '${md['bookingId'] ?? ''}', step: step, code: code),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 340),
        child: Padding(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6), child: body),
      ),
    );
  }

  Widget _state(BuildContext context, IconData icon, String text, Color color, {required String key}) {
    return Container(
      key: ValueKey<String>(key),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(color: D667.tint(context, color), borderRadius: BorderRadius.circular(16)),
      child: Row(
        children: <Widget>[
          Icon(icon, size: 19, color: D667.onTint(context, color)),
          const SizedBox(width: 9),
          Expanded(child: Text(text, style: T661.bodyStrong(context, color: D667.onTint(context, color)).copyWith(fontSize: 14))),
        ],
      ),
    );
  }
}
