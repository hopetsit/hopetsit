// 667 — RÉSERVER depuis la conversation, la carte de la rencontre ou l'écran
// « Alors, cette rencontre ? ».
//
// Rien de nouveau côté argent : on ouvre les écrans QUI EXISTENT.
//   · réservation déjà acceptée, pas payée → son paiement
//     (`DeepLinkService.openBookingPayment628`) ;
//   · candidature avec un prix → le récapitulatif « Payer »
//     (`showPayRecap661`), exactement comme dans la feuille des candidats :
//     l'accord n'est envoyé qu'à l'appui sur « Payer [total] » ;
//   · candidature sans prix (dates à prévoir, tarif à venir) → la feuille des
//     candidats, qui dit quoi faire ;
//   · aucune demande (conversation seule) → la réservation directe existante,
//     depuis le profil du prestataire.
// Les montants sont ceux du serveur : aucun calcul ici.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';

/// Par où passe « Réserver » pour ce fil.
enum BookPath667 {
  /// Payer une réservation déjà acceptée.
  pay,

  /// Récapitulatif du candidat, puis paiement.
  recap,

  /// Feuille des candidats (dates ou tarif manquants).
  candidates,

  /// Réservation directe depuis le profil du prestataire.
  profile,

  /// Rien à réserver (demande finie, pas un prestataire).
  none,
}

/// La liste des candidatures reçues, créée si l'app s'ouvre par un lien.
ApplicationsController applications667() =>
    Get.isRegistered<ApplicationsController>() ? Get.find<ApplicationsController>() : Get.put(ApplicationsController());

ApplicationModel? applicationById667(String? id) {
  if (id == null || id.isEmpty || !Get.isRegistered<ApplicationsController>()) return null;
  return Get.find<ApplicationsController>().applications.firstWhereOrNull((ApplicationModel a) => a.id == id);
}

/// Pure (l'application est passée par l'appelant).
BookPath667 bookPath667(ChatContext0812? c, ApplicationModel? app, {String peerRole = ''}) {
  final bool provider = peerRole == 'sitter' || peerRole == 'walker';
  if (c == null) return provider ? BookPath667.profile : BookPath667.none;
  if (!c.isOwner) return BookPath667.none;
  if (c.offline676) return BookPath667.none; // 676 — demande close ou masquée : le serveur refuserait le choix
  switch (c.state) {
    case 'booking_waiting_payment':
      return c.bookingId != null ? BookPath667.pay : BookPath667.none;
    case 'application_waiting_owner':
    case 'offer_waiting_provider':
      if (c.applicationId == null) return BookPath667.none;
      return app != null && payRecap661(app) != null ? BookPath667.recap : BookPath667.candidates;
    case 'booking_waiting_provider':
      return BookPath667.none; // il attend déjà la réponse du prestataire
    case 'booking_paid':
      return BookPath667.none;
    default: // demande finie, pas retenue, réservation close : réserver à nouveau
      return provider ? BookPath667.profile : BookPath667.none;
  }
}

/// Total exact à payer, lu du serveur ('' = pas encore de prix).
String bookTotal667(ChatContext0812? c, ApplicationModel? app) {
  if (app != null) {
    final String t = candidateTotal2610(app);
    if (t.isNotEmpty) return t;
  }
  return (c != null && c.isOwner && c.price != null) ? c.price!.label : '';
}

/// Ouvre le bon écran existant. Vrai si un paiement ou une réservation a pu
/// commencer (l'appelant relit alors l'état).
Future<bool> bookNow667(
  BuildContext context, {
  ChatContext0812? ctx,
  String peerId = '',
  String peerRole = '',
}) async {
  ApplicationModel? app = applicationById667(ctx?.applicationId);
  if (ctx?.applicationId != null && app == null) {
    await applications667().loadApplications();
    app = applicationById667(ctx?.applicationId);
  }
  if (!context.mounted) return false;
  switch (bookPath667(ctx, app, peerRole: peerRole)) {
    case BookPath667.pay:
      await DeepLinkService.instance.openBookingPayment628(ctx!.bookingId!);
      return true;
    case BookPath667.recap:
      return _recap(context, app!);
    case BookPath667.candidates:
      await DeepLinkService.instance.openOwnerApplication628(ctx!.applicationId!);
      return true;
    case BookPath667.profile:
      if (peerId.isEmpty) return false;
      await openProviderProfile667(peerId, peerRole);
      return true;
    case BookPath667.none:
      if (ctx?.bookingId != null) {
        await DeepLinkService.instance.openRoute('/bookings/${ctx!.bookingId}');
        return true;
      }
      return false;
  }
}

/// Profil public du prestataire : tarifs frais compris et « Réserver ».
/// Remplaçable en test.
Future<void> Function(String id, String role) openProviderProfile667 = (String id, String role) async {
  if (role == 'walker') {
    await Get.to(() => WalkerDetailScreen(walkerId: id));
  } else {
    await Get.to(() => ServiceProviderDetailScreen(sitterId: id, status: ''));
  }
};

/// Même enchaînement que `PostCandidatesSheet` (661) : récapitulatif → accord à
/// l'appui sur « Payer » → page de paiement de LA réservation créée.
Future<bool> _recap(BuildContext context, ApplicationModel app) async {
  PostModel? post;
  final String postId = app.postId ?? '';
  if (postId.isNotEmpty && Get.isRegistered<PostRepository>()) {
    try {
      post = await Get.find<PostRepository>().getPostById(postId).timeout(const Duration(seconds: 6));
    } catch (_) {/* le récapitulatif se lit sans la demande */}
  }
  if (!context.mounted) return false;
  final PayRecap661? recap = payRecap661(app);
  if (recap == null) return false;
  final ApplicationsController ctrl = Get.find<ApplicationsController>();
  final Pay661Go? go = await showPayRecap661(
    context,
    app: app,
    recap: recap,
    post: post,
    accept: (void Function(String, String) onError) => ctrl.respondToApplicationFull(
      applicationId: app.id,
      action: 'accept',
      onError661: onError,
      quiet661: true,
    ),
  );
  if (go == null) return false;
  final String? id = go.bookingId ?? chosenBookingId628(ctrl.applications, postId);
  if (id == null) {
    unawaited(DeepLinkService.instance.openRoute('/bookings'));
    return true;
  }
  Pay667.hold(go.method667);
  try {
    await openBookingPay661(id, go.total);
  } finally {
    Pay667.take();
  }
  return true;
}
