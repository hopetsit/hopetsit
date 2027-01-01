// 667 — « Modifier les dates ou le prix » depuis Réservations › Demandes
// (maquette `Demandes`) : les DEUX fenêtres de la conversation, rien de neuf.
// Possible seulement quand la réservation vient d'une demande publiée et n'est
// pas payée ; une réservation directe n'a pas cette ligne.
import 'package:hopetsit/utils/care677.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/handover/handover_kit667.dart' show hoName667, hoPet667, hoWith667;
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart' show hubWhenLines664;
import 'package:hopetsit/views/chat_shared/chat_change667.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/widgets/rex667.dart';

/// La candidature à l'origine de cette réservation (null = réservation directe).
/// Se lit dans un `Obx` : les candidatures arrivent après les réservations.
ApplicationModel? appOfBooking667(String bookingId) {
  if (bookingId.isEmpty || !Get.isRegistered<ApplicationsController>()) return null;
  return Get.find<ApplicationsController>().applications.firstWhereOrNull((ApplicationModel a) => a.bookingId == bookingId);
}

/// Où, vu du prestataire : « Chez toi », « Chez Camille », '' si le dossier ne
/// le dit pas (jamais supposé). Pure (hors `.tr`).
String rdvPlaceOf667(BookingModel b) {
  // 677 — le lieu trié par le serveur ; `owners_home` seul est posé d'office par une candidature, on ne l'affirme pas.
  final String v = bookingPlace677(b).toLowerCase();
  if (v.contains('both')) return '';
  if (v.contains('at_sitter') || v.contains('sitters_home')) return 'rdv661_place_you'.tr;
  if (v.contains('at_owner') || v.contains('owners_home')) {
    return 'rdv661_place_other'.tr.replaceAll('{name}', hoName667(b, isOwner: false));
  }
  return '';
}

Future<void> openHubChange667(BuildContext context, BookingModel b, ApplicationModel app, {required Color accent}) async {
  final String name = hoName667(b, isOwner: true);
  final w = hubWhenLines664(b);
  final String? pick = await showRexSheet667<String>(
    context,
    accent: accent,
    title: 'act667_datesPrice'.tr,
    sheetKey: const ValueKey<String>('dem667_sheet'),
    body: (BuildContext s) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        RexPanel667(
          accent: accent,
          eyebrow: '',
          title: hoWith667(hoPet667(b, isOwner: true), name),
          pose: RexPose667.heart,
          lines: <RexLine667>[RexLine667(w.day)],
        ),
        const SizedBox(height: 14),
        if ((app.postId ?? '').isNotEmpty)
          RexRow667(
            key: const ValueKey<String>('dem667_dates'),
            icon: Icons.edit_calendar_rounded,
            label: 'act667_dates'.tr,
            accent: accent,
            onTap: () => Navigator.of(s).pop('dates'),
          ),
        if (ownerCanOffer667(app))
          RexRow667(
            key: const ValueKey<String>('dem667_price'),
            icon: Icons.sell_outlined,
            label: 'act667_price'.tr,
            accent: accent,
            onTap: () => Navigator.of(s).pop('price'),
          ),
        RexNote667(text: 'act667_price_both'.tr.replaceAll('{name}', name), accent: accent, icon: Icons.info_outline_rounded),
      ],
    ),
  );
  if (pick == null || !context.mounted) return;
  final bool done = pick == 'dates'
      ? await openChangeDates667(
          context,
          ctx: ChatContext0812(
            state: 'booking_waiting_payment',
            viewerSide: 'owner',
            applicationId: app.id,
            bookingId: b.id,
            postId: app.postId,
            serviceType: b.serviceType ?? '',
          ),
          peerFirst: name,
          accent: accent,
        )
      : await openOwnerPrice667(context, applicationId: app.id, peerFirst: name, accent: accent);
  // Le total de la carte est relu au serveur : jamais l'ancien montant.
  if (done) await BookingActions0812.reload('owner');
}
