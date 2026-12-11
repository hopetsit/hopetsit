// 661 (B, décision de Daniel du 10/12/2026) — téléphone + adresse du
// PROPRIÉTAIRE demandés APRÈS la publication, mais exigés avant le
// rendez-vous.
//
// Avant 661, la feuille « Complète tes coordonnées » bloquait « Publier ».
// Désormais la demande part sans eux ; ils sont proposés juste après (sans
// bloquer, `contactAfterPublishOwner661`) puis rappelés ICI, en tête de la
// fiche de réservation du propriétaire, tant qu'ils manquent et que le
// rendez-vous n'est pas passé : le gardien ne reçoit l'adresse que par le
// profil du propriétaire (GET /bookings/my → `location`, après paiement),
// rien d'autre ne la lui garantit.
//
// Lecture seule du profil déjà chargé (`ProfileController`) ; si aucun profil
// n'est chargé, rien n'est affiché (jamais de fausse alerte).
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';

/// La carte s'affiche-t-elle pour cette réservation ? Pure.
///   · coordonnées manquantes (téléphone OU adresse) ;
///   · réservation vivante : ni annulée, ni refusée, ni terminée.
bool ownerContactTodoVisible661({
  required bool hasContactInfo,
  required String status,
}) {
  if (hasContactInfo) return false;
  final s = status.toLowerCase().trim();
  return s != 'cancelled' && s != 'canceled' && s != 'rejected' && s != 'completed' && s != 'refunded';
}

class OwnerContactTodo661 extends StatelessWidget {
  const OwnerContactTodo661({super.key, required this.booking});

  final BookingModel booking;

  @override
  Widget build(BuildContext context) {
    if (!Get.isRegistered<ProfileController>()) return const SizedBox.shrink();
    final pc = Get.find<ProfileController>();
    return Obx(() {
      final p = pc.profile.value;
      if (p == null) return const SizedBox.shrink();
      if (!ownerContactTodoVisible661(hasContactInfo: p.hasContactInfo, status: booking.status)) {
        return const SizedBox.shrink();
      }
      // 661 (PAM, 2e passe — ZOE r27 : titre sur 3 lignes à côté d'un gros
      // bouton) — texte AU-DESSUS, sur toute la largeur, puis un bouton
      // secondaire pleine largeur. Carte blanche à filet, rien de rose.
      const Color accent = Color(0xFFC92A12);
      return Container(
        key: const ValueKey<String>('dem661_contact_todo'),
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.fromLTRB(U661.s2, U661.s2, U661.s2, U661.s2),
        decoration: BoxDecoration(
          color: U661.surface(context),
          borderRadius: BorderRadius.circular(U661.rCard),
          border: Border.all(color: U661.line(context)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Padding(
                  padding: const EdgeInsets.only(top: 1),
                  child: Icon(Icons.contact_phone_outlined, color: U661.muted(context), size: 20),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Text('dem661_contact_todo_title'.tr, style: T661.bodyStrong(context)),
                      const SizedBox(height: 2),
                      Text('dem661_contact_todo_body'.tr, style: T661.caption(context)),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Secondary661(
              key: const ValueKey<String>('dem661_contact_todo_cta'),
              label: 'dem661_contact_todo_cta'.tr,
              color: U661.accentText(context, accent),
              height: U661.hTap,
              onTap: () => showContactInfoSheet(context, role: 'owner', profile: p),
            ),
          ],
        ),
      );
    });
  }
}
