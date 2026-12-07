import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

class BookingsController extends GetxController {
  BookingsController({OwnerRepository? ownerRepository})
    : _ownerRepository = ownerRepository ?? Get.find<OwnerRepository>();

  final OwnerRepository _ownerRepository;

  final RxList<BookingModel> bookings = <BookingModel>[].obs;
  final RxBool isLoading = false.obs;
  // v565 — dernier message d'erreur de chargement (vide = OK) : l'écran
  // affiche un état « Réessayer » lisible quand la liste est vide.
  final RxString lastError = ''.obs;
  final RxString selectedStatus = ''.obs;

  /// v23.1.266 — nb de réservations en attente de MON action (badge nav).
  /// Owner : services terminés par le prestataire, à confirmer/signaler.
  int get pendingActionCount => bookings
      .where((b) =>
          // v488 — une réservation ANNULÉE/REMBOURSÉE ne doit plus compter
          // dans le badge (sinon le « 1 » reste après annulation).
          b.status.toLowerCase() != 'cancelled' &&
          b.status.toLowerCase() != 'refunded' &&
          b.confirmationStatus == 'awaiting_confirmation')
      .length;

  /// 657 — une seule relecture de confort par tranche (voir le fichier).
  late final BookingsRefresh657 refresh657 =
      BookingsRefresh657(() => loadBookings(silent: true),
          // Raccord 2 — retour au premier plan : une relecture, jamais sautée.
          force: () => loadBookings(silent: true, force: true));

  @override
  void onClose() {
    refresh657.detach();
    super.onClose();
  }

  @override
  void onInit() {
    super.onInit();
    refresh657.attach();
    loadBookings();
    // v23.1 — listen for backend socket events so the owner banner refreshes
    // immediately after a payment is confirmed (instead of waiting up to 30s
    // for the periodic refresh). Bug 17 / B13.
    _attachSocketListeners();
  }

  void _attachSocketListeners() {
    try {
      if (!Get.isRegistered<SocketService>()) return;
      final s = Get.find<SocketService>();
      // v23.1.349 — Daniel : "bandeau à payer, légère attente". Les listeners
      // étaient attachés UNE FOIS : si la socket n'était pas encore connectée
      // (cold start) ou après une reconnexion background→fg, ils étaient
      // perdus → on retombait sur le timer 30s. Même fix que sitter/walker
      // (v242) : ré-attache automatiquement à chaque (re)connexion.
      s.addOnConnectedHook(_rewireSocketListeners);
      _rewireSocketListeners();
    } catch (e) {
      AppLogger.logError('BookingsController socket hook failed', error: e);
    }
  }

  // v23.1.349 — handler nommé : off CIBLÉ par handler. Un off('booking:paid')
  // global retirerait aussi le listener du PostsController (publication
  // "réservée" instantanée) qui partage cet event.
  void _onBookingEvent(dynamic _) => loadBookings();

  void _rewireSocketListeners() {
    try {
      if (!Get.isRegistered<SocketService>()) return;
      final s = Get.find<SocketService>();
      // Reload silently; the bandeau Obx will react when bookings update.
      s.socket?.off('booking:paid', _onBookingEvent);
      s.socket?.on('booking:paid', _onBookingEvent);
      s.socket?.off('booking:cancelled', _onBookingEvent);
      s.socket?.on('booking:cancelled', _onBookingEvent);
      // v23.1 part 41 — fix Daniel "owner ne recoi pas notif walker accepté".
      // When the walker/sitter accepts a direct booking, refresh immediately
      // so the owner home banner switches from "Tout est à jour" to
      // "X a accepté ! Payer maintenant" without waiting for the 30s tick.
      s.socket?.off('booking:accepted', _onBookingEvent);
      s.socket?.on('booking:accepted', _onBookingEvent);
    } catch (e) {
      AppLogger.logError('BookingsController socket bind failed', error: e);
    }
  }

  /// [silent] = rafraîchissement de fond (timer 30s) : ne déclenche pas le
  /// spinner plein écran pour ne pas faire clignoter la liste.
  ///
  /// 657 — une relecture de fond peut être sautée (app en arrière-plan,
  /// lecture toute récente sans rien de changé) ; [force] = relecture voulue
  /// par un événement (notification, lien, temps réel) : jamais sautée.
  /// [minGap] : écart minimal accepté pour cette relecture de fond.
  Future<void> loadBookings({
    String? status,
    bool silent = false,
    bool force = false,
    Duration? minGap,
  }) async {
    if (silent && !force && status == null) {
      if (minGap != null ? refresh657.skip(gap: minGap) : refresh657.skip()) {
        return;
      }
    }
    final mark657 = refresh657.begin();
    if (!silent) isLoading.value = true;
    lastError.value = '';
    if (status != null) {
      selectedStatus.value = status;
    }

    try {
      final bookingsList = await _ownerRepository.getMyBookings(
        status: selectedStatus.value.isEmpty ? null : selectedStatus.value,
      );
      bookings.assignAll(bookingsList);
      refresh657.gate.done(mark657);
    } on ApiException catch (error) {
      // v23.1 part 48 — fix Daniel "page Payée disparait des fois". Root
      // cause : on EVERY API error (network blip, 502 cold-start, rate
      // limit) we used to `bookings.clear()` and the screen jumped to
      // "Aucune réservation". Keep the previous list on transient
      // failures so the user retains visibility ; only clear when we
      // get a confirmed-empty 200 response (handled in the success
      // branch via assignAll([])).
      AppLogger.logError(
        'Failed to load bookings (keeping previous list)',
        error: error.message,
      );
      lastError.value = error.message;
    } catch (error) {
      AppLogger.logError(
        'Failed to load bookings (keeping previous list)',
        error: error,
      );
      lastError.value = 'v565_bk_error_generic'.tr;
    } finally {
      refresh657.end();
      if (!silent) isLoading.value = false;
    }
  }

  /// v22.3 — Bug 17a : accepte aussi walkerId. Le caller doit passer l'ID
  /// du provider (sitter OU walker) via le param `providerId`. Pour compat
  /// les call sites existants peuvent encore passer `sitterId` directement.
  Future<void> cancelBooking({
    required String bookingId,
    String? sitterId,
    String? walkerId,
    String? providerId,
  }) async {
    try {
      // v22.3 — si providerId fourni mais pas sitter/walker, on essaye les
      // 2 (le backend ignorera celui qui ne match pas le booking).
      String? effSitterId = sitterId;
      String? effWalkerId = walkerId;
      if (providerId != null && providerId.isNotEmpty) {
        effSitterId ??= providerId;
        effWalkerId ??= providerId;
      }
      await _ownerRepository.cancelBooking(
        bookingId: bookingId,
        sitterId: effSitterId,
        walkerId: effWalkerId,
      );

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'bookings_cancel_success'.tr,
      );

      // Refresh the bookings list
      await loadBookings();
    } on ApiException catch (error) {
      // v575 — audit P0-2 : le serveur refuse désormais l'annulation SIMPLE
      // d'une réservation déjà payée (elle ne remboursait rien et laissait le
      // versement programmé). On explique quoi faire, dans la langue du
      // compte, au lieu d'afficher le message anglais brut du serveur.
      final details = error.details;
      final code = details is Map ? (details['code'] ?? '').toString() : '';
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: code == 'PAID_BOOKING_USE_SELF_CANCEL'
            ? 'fixes575_cancel_paid_use_refund'.tr
            : error.message,
      );
    } catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'bookings_cancel_error'.tr,
      );
    }
  }

  /// Self-cancel a paid booking with automatic refund (72h window).
  Future<void> selfCancelBooking({
    required String bookingId,
    String? reason,
  }) async {
    try {
      await _ownerRepository.selfCancelBooking(
        bookingId: bookingId,
        reason: reason,
      );

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'cancel_72h_success'.tr,
      );

      await loadBookings();
    } on ApiException catch (error) {
      // v462 — Daniel : « pop up en anglais ». On n'affiche PLUS le message
      // backend brut (anglais) : on mappe le code HTTP vers un message
      // localisé. 409 = fenêtre 72h fermée / non payé ; sinon erreur générique.
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: error.statusCode == 409
            ? 'cancel_72h_closed_message'.tr
            : 'cancel_72h_error'.tr,
      );
    } catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'cancel_72h_error'.tr,
      );
    }
  }

  /// Requests cancellation for a booking (initiates cancellation request)
  Future<void> requestCancellation({
    required String bookingId,
  }) async {
    try {
      await _ownerRepository.requestCancellation(
        bookingId: bookingId,
      );

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'bookings_cancel_request_success'.tr,
      );

      // Refresh the bookings list
      await loadBookings();
    } on ApiException catch (error) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: error.message);
    } catch (error) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'bookings_cancel_request_error'.tr,
      );
    }
  }

  /// Gets booking agreement/price details
  Future<Map<String, dynamic>> getBookingAgreement({
    required String bookingId,
  }) async {
    try {
      return await _ownerRepository.getBookingAgreement(
        bookingId: bookingId,
      );
    } on ApiException catch (error) {
      AppLogger.logError('Failed to get booking agreement', error: error.message);
      rethrow;
    } catch (error) {
      AppLogger.logError('Failed to get booking agreement', error: error);
      rethrow;
    }
  }

  /// Gets payment status for a booking
  Future<Map<String, dynamic>?> getPaymentStatus({
    required String bookingId,
  }) async {
    try {
      final status = await _ownerRepository.getPaymentStatus(
        bookingId: bookingId,
      );

      AppLogger.logUserAction(
        'Payment Status Retrieved',
        data: {
          'bookingId': bookingId,
          'status': status,
        },
      );

      return status;
    } on ApiException catch (error) {
      AppLogger.logError('Failed to get payment status', error: error.message);
      CustomSnackbar.showError(title: 'common_error'.tr, message: error.message);
      return null;
    } catch (error) {
      AppLogger.logError('Failed to get payment status', error: error);
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'bookings_payment_status_error'.tr,
      );
      return null;
    }
  }
}
