// 667 — OÙ EN EST LE RETOUR (maquettes `Attente` et `Versement`).
//
//   · le gardien ou le promeneur a dit « J'ai rendu Rex » : sa confirmation est
//     reçue, le propriétaire doit encore confirmer ;
//   · le retour est confirmé : « Rex est de retour ! », le versement part.
//
// Règle du serveur (`completeService` / `confirmService`) : versement tout de
// suite si le propriétaire confirme, sinon 48 h après le « rendu »
// (`autoReleaseAt`). La date affichée est celle du serveur, jamais calculée
// ici. Cet écran ne déplace aucun argent.
import 'package:hopetsit/utils/de_nom667.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show openMainTab;
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/handover/handover_kit667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaDetailBar667;
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show BackToBookings676;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/payment/money_open0812.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/widgets/report_dialog.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Vue à ouvrir dans Réservations (« history »), lue par `BookingHubView0812`.
final Rxn<String> hubViewRequest667 = Rxn<String>();

RxList<BookingModel>? _list(String role) {
  try {
    if (role == 'walker') return Get.isRegistered<WalkerBookingsController>() ? Get.find<WalkerBookingsController>().bookings : null;
    if (role == 'sitter') return Get.isRegistered<SitterBookingsController>() ? Get.find<SitterBookingsController>().bookings : null;
    return Get.isRegistered<BookingsController>() ? Get.find<BookingsController>().bookings : null;
  } catch (_) {
    return null;
  }
}

/// Un dossier de la liste du rôle (null = inconnu ici). Lisible dans un `Obx`.
BookingModel? bookingOf667(String? id, String role) {
  if ((id ?? '').isEmpty) return null;
  for (final BookingModel x in _list(role) ?? const <BookingModel>[]) {
    if (x.id == id) return x;
  }
  return null;
}

/// Le dossier tel que la liste du rôle le connaît, sinon [b].
BookingModel freshBooking667(BookingModel b, String role) {
  for (final BookingModel x in _list(role) ?? const <BookingModel>[]) {
    if (x.id == b.id) return x;
  }
  return b;
}

Future<void> openReturnStatus667(BookingModel b, {required String role, bool confirmed = false}) async {
  await Get.to(() => ReturnStatus667Screen(booking: freshBooking667(b, role), role: role, confirmed: confirmed));
}

class ReturnStatus667Screen extends StatefulWidget {
  const ReturnStatus667Screen({super.key, required this.booking, required this.role, this.confirmed = false});
  final BookingModel booking;

  /// 'owner' | 'sitter' | 'walker'
  final String role;

  /// Le propriétaire vient de confirmer (réponse du serveur reçue).
  final bool confirmed;

  @override
  State<ReturnStatus667Screen> createState() => _ReturnStatus667ScreenState();
}

class _ReturnStatus667ScreenState extends State<ReturnStatus667Screen> {
  late BookingModel b = widget.booking;
  Worker? _worker;

  bool get _owner => widget.role != 'sitter' && widget.role != 'walker';
  Color get _accent => D667.role(widget.role).main;
  bool get _done => widget.confirmed || b.confirmationStatus == 'confirmed' || (b.handover?.returnOwnerConfirmedAt ?? b.handover?.returnAutoConfirmedAt) != null;
  bool get _auto => !widget.confirmed && b.handover?.returnOwnerConfirmedAt == null && b.handover?.returnAutoConfirmedAt != null;

  @override
  void initState() {
    super.initState();
    // L'autre confirme pendant que la page est ouverte : elle suit la liste.
    final RxList<BookingModel>? l = _list(widget.role);
    if (l != null) {
      _worker = ever<List<BookingModel>>(l, (_) {
        if (mounted) setState(() => b = freshBooking667(b, widget.role));
      });
    }
  }

  @override
  void dispose() {
    _worker?.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    await BookingActions0812.reload(widget.role);
    if (mounted) setState(() => b = freshBooking667(b, widget.role));
  }

  void _history() {
    hubViewRequest667.value = 'history';
    if (!openMainTab(3)) Navigator.of(context).maybePop();
  }

  @override
  Widget build(BuildContext context) {
    final String pet = hoPet667(b, isOwner: _owner);
    final String name = hoName667(b, isOwner: _owner);
    String f(String k) => k.tr.replaceAll('{name}', name).nom667('{pet}', pet);
    final bool done = _done;
    // Petit téléphone seulement : Rex plus petit, l'état tient au-dessus du bouton.
    final bool small = MediaQuery.sizeOf(context).height < 700;
    // La date limite ne vaut que si le serveur a bien noté le rendu.
    final String by = b.confirmationStatus == 'awaiting_confirmation' ? hoDeadline667(DateTime.tryParse(b.autoReleaseAt ?? '')) : '';
    final String note = done
        ? (_owner ? 'ho667_note_o' : 'ho667_note_p').tr
        : (by.isEmpty ? f('ho667_rule_p') : f('ho667_wait_by').replaceAll('{when}', by));

    return Scaffold(
      key: ValueKey<String>(done ? 'ho667_done' : 'ho667_wait'),
      backgroundColor: D667.page(context),
      appBar: ResaDetailBar667(title: (done ? 'ho667_done_title' : 'ho667_wait_title').tr, accent: _accent),
      // Fond à pattes, comme la fiche du rendez-vous (PAM, 22/12).
      body: HomeBackdrop667(accent: _accent, child: Column(
        children: <Widget>[
          Expanded(
            child: RefreshIndicator(
              color: _accent,
              onRefresh: _refresh,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(D667.gutter, 8, D667.gutter, 16),
                children: <Widget>[
                  DecoratedBox(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(D667.rCard),
                      boxShadow: D667.cardShadow(context, _accent),
                    ),
                    child: HandoverPet667(
                      booking: b,
                      isOwner: _owner,
                      accent: _accent,
                      onTap: () => unawaited(Get.to(() => BookingAgreementScreen(booking: b, viewerRole: widget.role))),
                    ),
                  ),
                  SizedBox(height: small ? 12 : 22),
                  Center(child: Rex667(done ? RexPose667.happy : RexPose667.heart, size: small ? 80 : 120)),
                  SizedBox(height: small ? 8 : 14),
                  Semantics(
                    header: true,
                    child: Text(f(done ? 'ho667_done_h' : 'ho667_wait_h'),
                        textAlign: TextAlign.center, style: pop667(size: 22, color: D667.ink(context), height: 1.25)),
                  ),
                  const SizedBox(height: 6),
                  Text(f(done ? (_auto ? 'ho667_done_auto' : 'ho667_done_s') : 'ho667_wait_s'),
                      textAlign: TextAlign.center, style: inter667(size: 15, color: D667.soft(context), height: 1.4)),
                  const SizedBox(height: 20),
                  HandoverSteps667(
                    accent: _accent,
                    steps: <HandoverStep667>[
                      HandoverStep667(Icons.check_rounded, 'ho667_you'.tr, (_auto && _owner ? 'ho667_auto' : 'ho667_ok').tr,
                          key: const ValueKey<String>('ho667_step_me')),
                      // Confirmé sans que l'autre ait signalé le rendu : on ne
                      // dit pas qu'il l'a fait.
                      if (!(done && _owner && b.handover?.returnProviderAt == null && b.serviceEndedAt == null))
                        HandoverStep667(
                          done ? Icons.check_rounded : Icons.schedule_rounded,
                          name,
                          (done ? (_auto && !_owner ? 'ho667_auto' : 'ho667_ok') : 'ho667_pending').tr,
                          key: const ValueKey<String>('ho667_step_other'),
                        ),
                      HandoverStep667(
                        done ? Icons.account_balance_wallet_outlined : Icons.lock_outline_rounded,
                        'ho667_payout'.tr,
                        (done ? 'ho667_released' : 'ho667_pending').tr,
                        key: const ValueKey<String>('ho667_step_payout'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Text(note,
                      key: const ValueKey<String>('ho667_note'),
                      textAlign: TextAlign.center,
                      style: inter667(size: 14.5, color: D667.soft(context), height: 1.45)),
                ],
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(D667.gutter, 6, D667.gutter, 10 + appBottomInset(context)),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                if (done && _owner)
                  Primary661(
                    key: const ValueKey<String>('ho667_review'),
                    label: 'bh0812_a_review'.tr,
                    icon: Icons.star_border_rounded,
                    accent: _accent,
                    onTap: () => unawaited(BookingActions0812.openReview(b)),
                  )
                else if (done)
                  Primary661(
                    key: const ValueKey<String>('ho667_follow'),
                    label: 'ho667_follow'.tr,
                    icon: Icons.account_balance_wallet_outlined,
                    accent: _accent,
                    onTap: () => unawaited(openMoneyForRole(widget.role)),
                  )
                else
                  Primary661(
                    key: const ValueKey<String>('ho667_write'),
                    label: 'c0812_write_to'.tr.replaceAll('{name}', name),
                    icon: Icons.chat_bubble_outline_rounded,
                    accent: _accent,
                    twoLines: true,
                    onTap: () => unawaited(BookingActions0812.openChat(context, b, role: widget.role)),
                  ),
                const SizedBox(height: 8),
                // 676 — la sortie en UN appui, menu du bas retrouvé.
                BackToBookings676(accent: _accent),
                Center(
                  child: done
                      ? Link661(
                          key: ValueKey<String>(_owner ? 'ho667_receipt' : 'ho667_history'),
                          label: (_owner ? 'rdv661_see_receipt' : 'ho667_history').tr,
                          color: D667.accent(context, _accent),
                          onTap: _owner ? () => unawaited(openPaymentsAndReceipts()) : _history,
                        )
                      : Link661(
                          key: const ValueKey<String>('ho667_report'),
                          label: 'service_card_dispute_btn'.tr,
                          color: D667.accent(context, _accent),
                          onTap: () => unawaited(ReportDialog.show(
                            context: context,
                            targetType: 'profile',
                            targetId: _owner ? b.sitter.id : b.owner.id,
                            initialReason: 'other',
                          )),
                        ),
                ),
              ],
            ),
          ),
        ],
      )),
    );
  }
}
