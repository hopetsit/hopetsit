// 667 — LES DEUX FENÊTRES DU PROPRIÉTAIRE (maquettes `Code` et `Retour`) :
//   · « Mon code » : le montrer au moment où il confie son animal, puis le
//     MÊME code pendant la garde, pour le retour ;
//   · « Retour de Rex » : confirmer qu'il l'a récupéré. C'est ce geste, et lui
//     seul, qui envoie le versement tout de suite (sinon 48 h après le rendu) ;
//     la règle est écrite au-dessus du bouton.
//
// Le code est lu dans la réservation. Il n'est ni copié, ni envoyé dans le
// chat, ni écrit dans un journal.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/views/booking/handover/send_code672.dart' show SendCodeButton672;
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/views/booking/handover/handover_kit667.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart' show hubWhenLines664;
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show hubIsWalk664;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/de_nom667.dart';

/// Panneau « GARDE · 11 H / Rex avec Léa / Aujourd'hui ».
Widget _rendezVous(BookingModel b, Color accent, String name) {
  final bool walk = hubIsWalk664(b);
  final w = hubWhenLines664(b);
  final String hour = walk ? w.time.split(' · ').first : '';
  return RexPanel667(
    accent: accent,
    eyebrow: <String>[hoService677(b), if (hour.isNotEmpty) hour].join(' · '),
    title: hoWith667(hoPet667(b, isOwner: true), name),
    pose: RexPose667.heart,
    lines: <RexLine667>[RexLine667(w.day)],
  );
}

/// Panneau « FIN DE PRESTATION / … / Fin de la garde ».
Widget _ending(BookingModel b, Color accent, {required bool code}) {
  final String end = (hubIsWalk664(b) ? 'ho667_end_walk' : 'ho667_end_sit').tr;
  return RexPanel667(
    accent: accent,
    eyebrow: 'ho667_end'.tr,
    title: code ? 'ho667_same'.tr : end,
    pose: RexPose667.heart,
    lines: <RexLine667>[if (code) RexLine667(end)],
  );
}

/// « Mon code ». [isReturn] : pendant la garde, pour le retour.
Future<void> showHandoverCode667(
  BuildContext context,
  BookingModel b, {
  Color accent = AppColors.ownerAccent,
  bool isReturn = false,
}) async {
  final String code = (b.handoverCode ?? '').trim();
  if (code.isEmpty) return;
  final String pet = hoPet667(b, isOwner: true);
  final String name = hoName667(b, isOwner: true);
  String f(String k) => k.tr.nom667('{name}', name).nom667('{pet}', pet);
  bool help = false;
  await showRexSheet667<void>(
    context,
    accent: accent,
    title: isReturn ? 'ret667_owner_title'.tr : 'bh0812_code_title'.tr,
    sheetKey: const ValueKey<String>('ho667_code_sheet'),
    body: (BuildContext s) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (isReturn) _ending(b, accent, code: true) else _rendezVous(b, accent, name),
        const SizedBox(height: 22),
        HandoverAsk667(title: f('ho667_show'), sub: f(isReturn ? 'ho667_show_back' : 'ho667_show_sub')),
        const SizedBox(height: 16),
        Semantics(
          key: const ValueKey<String>('bh0812_code_value'),
          label: code.split('').join(' '),
          excludeSemantics: true,
          child: CodeBoxes667(digits: code, accent: accent),
        ),
        // 672 — « Envoyer mon code à Paul » : la carte du chat, validée en un appui.
        const SizedBox(height: 14),
        SendCodeButton672(booking: b, accent: accent),
        const SizedBox(height: 10),
        Text(
          (isReturn ? 'ho667_same' : 'ho667_same_back').tr,
          textAlign: TextAlign.center,
          style: inter667(size: 13.5, weight: FontWeight.w600, color: D667.soft(s)),
        ),
        const SizedBox(height: 18),
        HandoverRule667(accent: accent, text: f('ho667_private')),
        if (isReturn) ...<Widget>[
          const SizedBox(height: 10),
          HandoverRule667(accent: accent, title: 'ho667_rule_t'.tr, text: f('ho667_rule_o'), icon: Icons.account_balance_wallet_outlined),
        ],
      ],
    ),
    bottom: (BuildContext s) => StatefulBuilder(
      builder: (BuildContext s, StateSetter set) => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          if (help)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text(
                f('ho667_help_o'),
                key: const ValueKey<String>('ho667_help_text'),
                textAlign: TextAlign.center,
                style: inter667(size: 14, color: D667.ink(s), height: 1.45),
              ),
            ),
          Primary661(
            key: const ValueKey<String>('ho667_hide'),
            label: 'ho667_hide'.tr,
            icon: Icons.visibility_off_outlined,
            accent: accent,
            onTap: () => Navigator.of(s).pop(),
          ),
          Center(
            child: Link661(
              key: const ValueKey<String>('ho667_code_help'),
              label: 'ho667_code_help'.tr,
              color: D667.accent(s, accent),
              onTap: () => set(() => help = !help),
            ),
          ),
        ],
      ),
    ),
  );
}

/// « Retour de Rex » : confirmer, ou signaler un problème. [confirm] et
/// [dispute] = les appels existants. Renvoie true si le retour est confirmé.
Future<bool> showOwnerReturn667(
  BuildContext context,
  BookingModel b, {
  Color accent = AppColors.ownerAccent,
  required Future<void> Function() confirm,
  required Future<bool> Function() dispute,
}) async {
  final String? r = await showRexSheet667<String>(
    context,
    accent: accent,
    title: 'ho667_back_title'.tr.nom667('{pet}', hoPet667(b, isOwner: true)),
    sheetKey: const ValueKey<String>('ho667_owner_return'),
    body: (BuildContext s) {
      final String pet = hoPet667(b, isOwner: true);
      final String name = hoName667(b, isOwner: true);
      String f(String k) => k.tr.nom667('{name}', name).nom667('{pet}', pet);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          HandoverPet667(booking: b, isOwner: true, accent: accent),
          const SizedBox(height: 12),
          _ending(b, accent, code: false),
          const SizedBox(height: 22),
          HandoverAsk667(title: f('ho667_q_back'), sub: f('ho667_q_back_sub')),
          const SizedBox(height: 18),
          HandoverRule667(
            key: const ValueKey<String>('ho667_rule'),
            accent: accent,
            title: 'ho667_rule_t'.tr,
            text: f('ho667_rule_o'),
          ),
        ],
      );
    },
    bottom: (BuildContext s) => _OwnerReturnBar667(booking: b, accent: accent, confirm: confirm, dispute: dispute),
  );
  if (r != 'ok') return false;
  unawaited(openReturnStatus667(b, role: 'owner', confirmed: true));
  return true;
}

class _OwnerReturnBar667 extends StatefulWidget {
  const _OwnerReturnBar667({required this.booking, required this.accent, required this.confirm, required this.dispute});
  final BookingModel booking;
  final Color accent;
  final Future<void> Function() confirm;
  final Future<bool> Function() dispute;

  @override
  State<_OwnerReturnBar667> createState() => _OwnerReturnBar667State();
}

class _OwnerReturnBar667State extends State<_OwnerReturnBar667> {
  bool _busy = false;
  String _error = '';

  Future<void> _ok() async {
    if (_busy) return; // double appui : une seule confirmation
    setState(() {
      _busy = true;
      _error = '';
    });
    try {
      await widget.confirm();
      if (mounted) Navigator.of(context).pop('ok');
      // Verrou gardé : la fenêtre se ferme.
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e is ApiException && e.message.trim().isNotEmpty && (e.statusCode ?? 0) < 500
            ? displayError667(e.message.trim())
            : 'e0812_network'.tr;
      });
    }
  }

  Future<void> _problem() async {
    if (_busy) return;
    final bool yes = await showAppConfirmDialog(
          context,
          title: 'ho667_dispute_t'.tr,
          message: 'ho667_dispute_b'.tr.nom667('{name}', hoName667(widget.booking, isOwner: true)),
          confirmLabel: 'ho667_dispute_yes'.tr,
          destructive: true,
          icon: Icons.report_gmailerrorred_rounded,
          accent: widget.accent,
        ) ==
        true;
    if (!yes || !mounted || _busy) return;
    setState(() => _busy = true);
    final bool done = await widget.dispute();
    if (!mounted) return;
    if (done) {
      Navigator.of(context).pop('dispute');
    } else {
      setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          if (_error.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Semantics(
                liveRegion: true,
                child: Text(
                  _error,
                  key: const ValueKey<String>('ho667_error'),
                  textAlign: TextAlign.center,
                  style: inter667(
                      size: 14,
                      weight: FontWeight.w600,
                      color: D667.dark(context) ? const Color(0xFFFFB4A8) : const Color(0xFFB42318),
                      height: 1.4),
                ),
              ),
            ),
          Primary661(
            key: const ValueKey<String>('ho667_owner_ok'),
            label: 'ho667_btn_back'.tr.nom667('{pet}', hoPet667(widget.booking, isOwner: true)),
            icon: Icons.check_rounded,
            accent: widget.accent,
            loading: _busy,
            twoLines: true,
            onTap: _busy ? null : _ok,
          ),
          Center(
            child: Link661(
              key: const ValueKey<String>('ho667_owner_problem'),
              label: 'service_card_dispute_btn'.tr,
              color: D667.accent(context, widget.accent),
              onTap: _busy ? null : _problem,
            ),
          ),
        ],
      );
}
