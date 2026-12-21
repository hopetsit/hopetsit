// 08/12 (lot A, cahier « Opetit » §2-§3) — actions d'une réservation,
// partagées par les 3 listes « Réservations » et par la fiche.
//
// AUCUNE nouvelle règle ni nouvelle route : chaque fonction reprend, ligne
// pour ligne, l'appel qui existait déjà dans les écrans (owner_bookings_screen,
// sitter_bookings_screen, walker_bookings_screen, sitter_application_screen,
// provider_sheet656) :
//   · propriétaire : payer (AirwallexPaymentScreen), confirmer la récupération
//     (/handover/confirm-pickup), confirmer le retour (/handover/confirm-return),
//     signaler un problème, annuler (> 72 h, showCancel72hSheet) ;
//   · gardien / promeneur : répondre à une demande (/bookings/:id/respond, avec
//     téléphone + adresse obligatoires), « animal récupéré » avec le code de
//     remise (HandoverActionSheet), « animal rendu », annuler ;
//   · tous : « Message » = le fil existant (startConversation… puis l'écran de
//     discussion du rôle), le refus du serveur passe par ChatAccessUpsellHelper.
// Les fonctions rechargent la liste du rôle après une action réussie.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/services/service_tracking_helper.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/send_once667.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/views/booking/handover/handover_windows667.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/pet_owner/booking/provider_sheet656.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking-application/sitter_booking_detail_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart';
import 'package:hopetsit/views/reviews/reviews_screen.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/widgets/cancel_72h_sheet.dart';
import 'package:hopetsit/widgets/chat_access_upsell_helper.dart';
import 'package:hopetsit/widgets/custom_confirmation_dialog.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart'
    show rdvOtherFirstName661, rdvOtherPhone661;

/// Prénom (premier mot) d'un nom affiché, '—' si vide.
String hubFirstName0812(String name) {
  final n = name.trim();
  if (n.isEmpty) return '—';
  return n.split(RegExp(r'\s+')).first;
}

/// Prénom(s) de l'animal, avec repli sur le champ `petName` du dossier.
/// En-tête de carte : « Rex · Corgi » (ou « Rex et Mia »).
String hubPetLine0812(BookingModel b) {
  final line = petLine655(bookingPets655(b.pets));
  if (line.trim().isNotEmpty) return line.trim();
  return b.petName.trim();
}

/// Prénom(s) seuls, pour les phrases (« en confiant Rex », « Promenade en
/// cours avec Rex ») — ZOE 658 : la ligne « Rex · Corgi » s'y glissait.
String hubPetName0812(BookingModel b) {
  final names = <String>[
    for (final p in b.pets)
      if (p.petName.trim().isNotEmpty) p.petName.trim(),
  ];
  if (names.isEmpty) return b.petName.trim();
  if (names.length == 1) return names.first;
  if (names.length == 2) {
    return 'lot10_two'.tr.replaceAll('{a}', names[0]).replaceAll('{b}', names[1]);
  }
  if (names.length == 3) {
    return 'lot10_three'.tr
        .replaceAll('{a}', names[0])
        .replaceAll('{b}', names[1])
        .replaceAll('{c}', names[2]);
  }
  return 'lot10_more'.tr
      .replaceAll('{a}', names[0])
      .replaceAll('{b}', names[1])
      .replaceAll('{n}', '${names.length - 2}');
}

class BookingActions0812 {
  const BookingActions0812._();

  static String _msg(Object e) =>
      e is ApiException && e.message.trim().isNotEmpty
          ? e.message.trim()
          : 'common_error_generic'.tr;

  /// Relit la liste du rôle (silencieux si le contrôleur n'existe pas).
  /// 667 (essai Android, p_77) — chaque geste réussi relit les listes ici ;
  /// la fiche « Mon rendez-vous » restée sous le chat écoute ce compteur et se
  /// relit aussi (sinon : « Promenade en cours » et « J'ai rendu Rex » encore
  /// affichés au retour).
  static final ValueNotifier<int> changed667 = ValueNotifier<int>(0);

  /// 667 — un geste (« pickup », « return », « confirm_return ») ne part
  /// qu'une fois par réservation, même si un écran pas encore relu remontre
  /// le bouton.
  ///
  /// Gardé dans GetX (permanent) : une session remise à zéro (`Get.reset`,
  /// déconnexion complète, chaque test) repart d'un verrou vide.
  static SendOnce667 get once667 {
    if (!Get.isRegistered<SendOnce667>(tag: 'once667')) {
      Get.put<SendOnce667>(SendOnce667(), tag: 'once667', permanent: true);
    }
    return Get.find<SendOnce667>(tag: 'once667');
  }

  static Future<void> reload(String role) async {
    changed667.value++;
    try {
      if (role == 'sitter' && Get.isRegistered<SitterBookingsController>()) {
        await Get.find<SitterBookingsController>().loadBookings();
      } else if (role == 'walker' &&
          Get.isRegistered<WalkerBookingsController>()) {
        await Get.find<WalkerBookingsController>().loadBookings();
      } else if (role == 'owner' && Get.isRegistered<BookingsController>()) {
        await Get.find<BookingsController>().loadBookings();
      }
    } catch (_) {/* la fiche relit déjà le serveur de son côté */}
  }

  // ── Propriétaire ─────────────────────────────────────────────────────────

  /// Même calcul et même écran que l'ancien bouton « Payer » de la liste.
  static double payAmount(BookingModel booking) {
    final pricing = booking.pricing;
    return (pricing?.totalPrice ??
            pricing?.resolvedBaseAmount ??
            booking.totalAmount ??
            booking.basePrice) ??
        0.0;
  }

  static Future<void> ownerPay(BookingModel booking) async {
    final pricing = booking.pricing;
    final serviceLower = (booking.serviceType ?? '').toLowerCase();
    final providerType =
        serviceLower.contains('walking') || serviceLower.contains('dog_walking')
            ? 'walker'
            : 'sitter';
    await Get.to(
      () => AirwallexPaymentScreen(
        booking: booking,
        totalAmount: payAmount(booking),
        currency: pricing?.currency ?? booking.sitter.currency,
        providerType: providerType,
      ),
    );
    // Retour de l'écran de paiement : on relit le statut CONFIRMÉ par le
    // serveur (un retour ne prouve pas le débit).
    await reload('owner');
  }

  static Future<bool> ownerConfirmPickup(BookingModel booking) async {
    try {
      await Get.find<OwnerRepository>().confirmPickup(bookingId: booking.id);
      CustomSnackbar.showSuccess(
        title: 'v565_ho_pickup_confirmed_title'.tr,
        message: 'v565_ho_pickup_confirmed_msg'.tr,
      );
      await reload('owner');
      return true;
    } catch (e) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: _msg(e));
      return false;
    }
  }

  static Future<bool> ownerConfirmReturn(BookingModel booking) async {
    try {
      // 667 — déjà confirmé (ou en cours) : rien n'est renvoyé.
      final bool sent = await once667.run(booking.id, 'confirm_return',
          () => Get.find<OwnerRepository>().confirmReturn(bookingId: booking.id));
      if (!sent) {
        await reload('owner');
        return false;
      }
      CustomSnackbar.showSuccess(
        title: 'service_confirmed_snack_title'.tr,
        message: 'service_confirmed_snack_msg'.tr,
      );
      await reload('owner');
      return true;
    } catch (e) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: _msg(e));
      return false;
    }
  }

  static Future<bool> ownerDispute(BookingModel booking) async {
    try {
      await Get.find<OwnerRepository>().disputeService(bookingId: booking.id);
      CustomSnackbar.showWarning(
        title: 'service_disputed_snack_title'.tr,
        message: 'service_disputed_snack_msg'.tr,
      );
      await reload('owner');
      return true;
    } catch (e) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: _msg(e));
      return false;
    }
  }

  /// Écran d'avis (même ouverture que l'ancienne tuile d'étoiles).
  static Future<void> openReview(BookingModel b, {int rating = 0}) async {
    final s = (b.serviceType ?? '').toLowerCase();
    await Get.to(
      () => ReviewsScreen(
        serviceProviderName: b.sitter.name,
        phoneNumber: b.sitter.mobile,
        email: b.sitter.email,
        profileImagePath:
            b.sitter.avatar.url.isNotEmpty ? b.sitter.avatar.url : null,
        serviceProviderId: b.sitter.id,
        bookingId: b.id,
        revieweeRole: (s.contains('walking') || s.contains('dog_walking'))
            ? 'walker'
            : 'sitter',
        initialRating: rating,
      ),
    );
  }

  /// Feuille « Ton code de remise » : le propriétaire le montre au moment où
  /// il confie l'animal (code lu dans la réservation, jamais recalculé).
  static Future<void> showHandoverCode(
    BuildContext context,
    BookingModel booking, {
    Color accent = AppColors.ownerAccent,

    /// 667 — montré pendant la garde : le MÊME code, pour le retour.
    bool isReturn = false,
  }) async {
    // 667 — fenêtre des maquettes (`Code`) : panneau avec Rex, 4 cases. Le code
    // n'est plus copiable : il se donne sur place, jamais dans le chat.
    await showHandoverCode667(context, booking, accent: accent, isReturn: isReturn);
  }

  /// 667 — « Retour de Rex » (maquette `Retour`) : la règle du versement est
  /// écrite avant le geste, puis l'écran « Retour confirmé ». Remplace l'envoi
  /// direct de [ownerConfirmReturn] (gardé pour les accès anciens).
  static Future<bool> ownerReturn667(
    BuildContext context,
    BookingModel booking, {
    Color accent = AppColors.ownerAccent,
  }) async {
    // 667 — retour déjà confirmé : la page « Attente », jamais un second envoi.
    if (once667.wasSent(booking.id, 'confirm_return')) {
      await reload('owner');
      unawaited(openReturnStatus667(booking, role: 'owner', confirmed: true));
      return false;
    }
    return showOwnerReturn667(
        context,
        booking,
        accent: accent,
        confirm: () async {
          await Get.find<OwnerRepository>().confirmReturn(bookingId: booking.id);
          once667.markSent(booking.id, 'confirm_return');
          await reload('owner');
        },
        dispute: () => ownerDispute(booking),
      );
  }

  // ── Gardien / promeneur ─────────────────────────────────────────────────

  /// « Animal récupéré » : feuille du code (envoi fait PAR la feuille, une
  /// seule fois), puis suivi en direct démarré avec la prestation.
  static Future<bool> providerStart(
    BookingModel booking, {
    required String role,
    required Color accent,
    // 672 — code reçu dans le chat (« Valider » en un appui) : la feuille l'a déjà saisi.
    String presetCode = '',
  }) async {
    // 667 — déjà récupéré : rien n'est renvoyé, la fiche se relit.
    if (once667.wasSent(booking.id, 'pickup')) {
      await reload(role);
      return false;
    }
    final HandoverActionResult? proof = await HandoverActionSheet.show(
        isPickup: true,
        accent: accent,
        booking: booking,
        role: role,
        presetCode: presetCode,
        // 661 — code faux : « appelle Camille » + « Appeler » (si le numéro existe).
        callName: rdvOtherFirstName661(booking, isOwner: false),
        callPhone: rdvOtherPhone661(booking, isOwner: false),
        onSubmit: (proof) async {
          if (role == 'walker') {
            await Get.find<WalkerRepository>().startService(
              bookingId: booking.id,
              photo: proof.photo,
              code: proof.code,
              lat: proof.lat,
              lng: proof.lng,
            );
          } else {
            await Get.find<SitterRepository>().startService(
              bookingId: booking.id,
              photo: proof.photo,
              code: proof.code,
              lat: proof.lat,
              lng: proof.lng,
            );
          }
          once667.markSent(booking.id, 'pickup');
        },
      );
    if (proof == null) return false;
    try {
      await ServiceTrackingHelper.startForService();
      CustomSnackbar.showSuccess(
        title: 'service_started_snack_title'.tr,
        message: 'service_started_snack_msg'.tr,
      );
      await reload(role);
      return true;
    } catch (e) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: handoverErrorText0812(e),
      );
      return false;
    }
  }

  /// « Animal rendu » : feuille de restitution, puis fin du suivi en direct.
  static Future<bool> providerComplete(
    BookingModel booking, {
    required String role,
    required Color accent,
    // 672 — code reçu dans le chat (« Valider » en un appui) : la feuille l'a déjà saisi.
    String presetCode = '',
  }) async {
    // 667 — déjà rendu : la page « Attente », jamais un second envoi.
    if (once667.wasSent(booking.id, 'return')) {
      await reload(role);
      unawaited(openReturnStatus667(booking, role: role));
      return false;
    }
    final HandoverActionResult? proof = await HandoverActionSheet.show(
        isPickup: false,
        accent: accent,
        booking: booking,
        role: role,
        presetCode: presetCode,
        callName: rdvOtherFirstName661(booking, isOwner: false),
        callPhone: rdvOtherPhone661(booking, isOwner: false),
        onSubmit: (proof) async {
          if (role == 'walker') {
            await Get.find<WalkerRepository>().completeService(
              bookingId: booking.id,
              photo: proof.photo,
              code: proof.code,
              lat: proof.lat,
              lng: proof.lng,
            );
          } else {
            await Get.find<SitterRepository>().completeService(
              bookingId: booking.id,
              photo: proof.photo,
              code: proof.code,
              lat: proof.lat,
              lng: proof.lng,
            );
          }
          once667.markSent(booking.id, 'return');
        },
      );
    if (proof == null) return false;
    try {
      await ServiceTrackingHelper.stopForService();
      await reload(role);
      // 667 — maquette `Attente` : ce qui est fait, ce qu'on attend, et quand
      // part le versement. Remplace le petit bandeau.
      unawaited(openReturnStatus667(booking, role: role));
      return true;
    } catch (e) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: handoverErrorText0812(e),
      );
      return false;
    }
  }

  /// « Répondre à la demande » : l'écran de détail existant du prestataire,
  /// avec les mêmes appels (POST /bookings/:id/respond) que le bandeau de
  /// l'accueil et « Mes candidatures ».
  static Future<void> providerAnswer(
    BuildContext context,
    BookingModel booking, {
    required String role,
  }) async {
    Future<void> respond(String action) async {
      try {
        final repo = Get.find<SitterRepository>();
        await repo.respondToBooking(bookingId: booking.id, action: action);
        CustomSnackbar.showSuccess(
          title: action == 'accept'
              ? 'snackbar_text_request_accepted'.tr
              : 'snackbar_text_request_refused'.tr,
          message: action == 'accept'
              ? 'snackbar_text_request_accepted_message'.tr
              : 'snackbar_text_request_refused_message'.tr,
        );
        await reload(role);
        Get.back();
      } catch (e) {
        CustomSnackbar.showError(title: 'common_error'.tr, message: _msg(e));
      }
    }

    await Get.to(
      () => SitterBookingDetailScreen(
        booking: booking,
        onAccept: () async {
          if (booking.status.toLowerCase().trim() != 'pending') return;
          final ctx = Get.context ?? context;
          if (!ctx.mounted) return;
          if (!await ensureContactInfo(ctx, role: role)) return;
          await respond('accept');
        },
        onReject: () {
          respond('reject');
        },
        onStartChat: () => openChat(Get.context ?? context, booking, role: role),
      ),
    );
  }

  /// Annulation d'une demande non payée (ancien bouton « Annuler » de la
  /// liste du gardien, même dialogue, même appel ; aussi pour le promeneur et
  /// le propriétaire, dont les contrôleurs avaient déjà l'appel).
  static void providerRequestCancellation(
    BuildContext context,
    BookingModel booking, {
    required String role,
  }) {
    CustomConfirmationDialog.show(
      context: context,
      message: 'sitter_bookings_cancel_dialog_message'.tr,
      yesText: 'sitter_bookings_cancel_dialog_yes'.tr,
      cancelText: 'common_no'.tr,
      onYes: () {
        if (role != 'walker' && role != 'sitter') {
          // Propriétaire : même appel serveur que
          // `BookingsController.requestCancellation`, jusqu'ici sans bouton.
          (Get.isRegistered<BookingsController>()
                  ? Get.find<BookingsController>()
                  : Get.put(BookingsController()))
              .requestCancellation(bookingId: booking.id);
        } else if (role == 'walker') {
          (Get.isRegistered<WalkerBookingsController>()
                  ? Get.find<WalkerBookingsController>()
                  : Get.put(WalkerBookingsController()))
              .requestCancellation(bookingId: booking.id);
        } else {
          (Get.isRegistered<SitterBookingsController>()
                  ? Get.find<SitterBookingsController>()
                  : Get.put(SitterBookingsController()))
              .requestCancellation(bookingId: booking.id);
        }
      },
    );
  }

  // ── Tous les rôles ──────────────────────────────────────────────────────

  /// Annulation d'une réservation payée : la feuille commune dit la règle
  /// (gratuite à plus de 72 h, sinon fenêtre fermée) AVANT la confirmation.
  static Future<bool> selfCancel(BookingModel booking,
      {required String role}) async {
    final canFree = booking.isSelfCancelEligible;
    // 661 — feuille au tutoiement, qui parle à la personne qui annule.
    final bool owner = role != 'sitter' && role != 'walker';
    final String other = hubFirstName0812(owner ? booking.sitter.name : booking.owner.name);
    final confirmed = await showCancel72hSheet(
      canFree: canFree,
      title: 'rdv661_cancel_title'.tr,
      message: canFree
          ? (owner
              ? 'rdv661_cancel_free_owner'.tr
              : 'rdv661_cancel_free_provider'.tr.replaceAll('{name}', other))
          : 'rdv661_cancel_closed'.tr.replaceAll('{name}', other),
      confirmLabel: 'rdv661_cancel_confirm'.tr,
      keepLabel: canFree ? 'rdv661_cancel_keep'.tr : 'common_ok'.tr,
    );
    if (confirmed != true || !canFree) return false;
    if (role == 'walker') {
      await (Get.isRegistered<WalkerBookingsController>()
              ? Get.find<WalkerBookingsController>()
              : Get.put(WalkerBookingsController()))
          .selfCancelBooking(bookingId: booking.id);
    } else if (role == 'sitter') {
      await (Get.isRegistered<SitterBookingsController>()
              ? Get.find<SitterBookingsController>()
              : Get.put(SitterBookingsController()))
          .selfCancelBooking(bookingId: booking.id);
    } else {
      await (Get.isRegistered<BookingsController>()
              ? Get.find<BookingsController>()
              : Get.put(BookingsController()))
          .selfCancelBooking(bookingId: booking.id);
    }
    return true;
  }

  static bool _chatBusy = false;

  /// « Message » : ouvre le fil existant avec l'autre personne.
  static Future<void> openChat(
    BuildContext context,
    BookingModel booking, {
    required String role,
  }) async {
    if (_chatBusy) return;
    _chatBusy = true;
    try {
      if (role == 'owner') {
        final bool walker = bookingProviderRole656(booking) == 'walker';
        final Map<String, dynamic> res =
            await Get.find<OwnerRepository>().startConversation(
          sitterId: walker ? null : booking.sitter.id,
          walkerId: walker ? booking.sitter.id : null,
        );
        final id = _conversationId(res);
        if (id.isEmpty) {
          CustomSnackbar.showError(
              title: 'common_error'.tr, message: 'cand2610_write_fail'.tr);
          return;
        }
        await Get.to(() => IndividualChatScreen(
              conversationId: id,
              contactName: booking.sitter.name,
              contactImage: booking.sitter.avatar.url,
            ));
      } else {
        final Map<String, dynamic> res = role == 'walker'
            ? await Get.find<WalkerRepository>()
                .startConversationByWalker(ownerId: booking.owner.id)
            : await Get.find<SitterRepository>()
                .startConversationBySitter(ownerId: booking.owner.id);
        final id = _conversationId(res);
        if (id.isEmpty) {
          CustomSnackbar.showError(
              title: 'common_error'.tr, message: 'sitter_chat_start_failed'.tr);
          return;
        }
        await Get.to(() => SitterIndividualChatScreen(
              conversationId: id,
              contactName: booking.owner.name,
              contactImage: booking.owner.avatar.url,
            ));
      }
    } catch (e) {
      final ctx = Get.context ?? context;
      if (ctx.mounted && ChatAccessUpsellHelper.maybeShowChatUpsell(ctx, e)) {
        return;
      }
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message:
            'snackbar_text_failed_to_start_conversation_please_try_again'.tr,
      );
    } finally {
      _chatBusy = false;
    }
  }

  static String _conversationId(Map<String, dynamic> res) {
    final dynamic conv = res['conversation'];
    if (conv is Map) return (conv['id'] ?? conv['_id'] ?? '').toString();
    return '';
  }
}
