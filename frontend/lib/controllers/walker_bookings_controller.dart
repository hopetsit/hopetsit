import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Bookings controller for the walker role.
///
/// Session v17 — mirror of `SitterBookingsController`. The walker flow used to
/// be crippled because the backend `GET /bookings/my` route returned `[]`
/// for walker callers, and no frontend controller was wired for the walker
/// bookings history tab.
class WalkerBookingsController extends GetxController {
  WalkerBookingsController({WalkerRepository? walkerRepository})
    : _walkerRepository = walkerRepository ?? Get.find<WalkerRepository>();

  final WalkerRepository _walkerRepository;

  final RxList<BookingModel> bookings = <BookingModel>[].obs;
  final RxBool isLoading = false.obs;
  // v565 — dernier message d'erreur de chargement (vide = OK) : l'écran
  // affiche un état « Réessayer » lisible quand la liste est vide.
  final RxString lastError = ''.obs;

  /// v23.1.266 — nb de réservations en attente de MON action (badge nav).
  /// Prestataire : services à démarrer (récupérer) ou à terminer (rendre).
  int get pendingActionCount => bookings
      .where((b) =>
          // v488 — exclure annulé/remboursé du badge (sinon « 1 » persiste).
          b.status.toLowerCase() != 'cancelled' &&
          b.status.toLowerCase() != 'refunded' &&
          (b.confirmationStatus == 'awaiting_start' ||
              b.confirmationStatus == 'in_progress'))
      .length;
  final RxString selectedStatus = ''.obs;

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

  /// 657 — second passage 2 s après un paiement / une acceptation (v23.1
  /// part 63) : il doit relire le serveur, jamais une réponse toute fraîche.
  void _reloadAgain657() {
    Perf657.touch();
    loadBookings();
  }

  @override
  void onInit() {
    super.onInit();
    refresh657.attach();
    loadBookings();
    // v23.1 part 53 — fix Daniel "walker pas de banner Paiement reçu".
    // The backend now emits `booking:paid` to walker too (in addition to
    // owner). We listen here so the WalkerBookingsController bookings
    // list refreshes in real-time on payment, which makes the home banner
    // flip to "Paiement reçu !" within ~1 second instead of waiting for
    // the 30s polling cycle.
    _attachSocketListeners();
    try {
      final svc = Get.find<SocketService>();
      svc.addOnConnectedHook(_attachSocketListeners);
    } catch (_) { /* SocketService not registered yet — re-attach on next init */ }
  }

  // 663 — écouteurs nommés (voir _attachSocketListeners).
  void _onPaidOrAccepted663(dynamic _) {
    loadBookings();
    Future.delayed(const Duration(seconds: 2), _reloadAgain657);
  }

  void _onNew663(dynamic _) => loadBookings();

  void _attachSocketListeners() {
    try {
      final s = Get.find<SocketService>();
      // v23.1 part 63 — Bug A : double-fetch on booking:paid to defeat
      // the rare race where Mongo hasn't committed paymentStatus='paid'
      // by the time we hit /bookings/my. Same pattern as sitter ctrl.
      // 663 (BOB, relevé par PAM) — écouteurs NOMMÉS, retirés un par un : `off('booking:paid')` sans écouteur
      // retirait AUSSI ceux des autres contrôleurs (fil des demandes, accueil) → l'accueil ne se mettait plus
      // à jour après un paiement. Même règle que posts_controller.
      s.socket?.off('booking:paid', _onPaidOrAccepted663);
      s.socket?.on('booking:paid', _onPaidOrAccepted663);
      s.socket?.off('booking:accepted', _onPaidOrAccepted663);
      s.socket?.on('booking:accepted', _onPaidOrAccepted663);
      s.socket?.off('booking:new', _onNew663);
      s.socket?.on('booking:new', _onNew663);
    } catch (e) {
      AppLogger.logError('WalkerBookingsController socket bind failed', error: e);
    }
  }

  /// [silent] = rafraîchissement de fond (timer 30s) : pas de spinner.
  ///
  /// 657 — une relecture de fond peut être sautée (app en arrière-plan,
  /// lecture toute récente sans rien de changé) ; [force] = relecture voulue
  /// par un événement (notification, lien, temps réel) : jamais sautée.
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
    // When status is null, reset to "all" (no filter) — parity with sitter.
    selectedStatus.value = status ?? '';

    try {
      final bookingsList = await _walkerRepository.getMyBookings(
        status: selectedStatus.value.isEmpty ? null : selectedStatus.value,
      );
      bookings.assignAll(bookingsList);
      refresh657.gate.done(mark657);
    } on ApiException catch (error) {
      // v23.1 part 48 — same defensive fix as BookingsController : keep
      // the previous list on transient API errors.
      AppLogger.logError(
        'Failed to load walker bookings (keeping previous list)',
        error: error.message,
      );
      AppLog655.error('LOAD_FAILED', screen: 'reservations', error: error);
      lastError.value = error.message;
    } catch (error) {
      AppLogger.logError(
        'Failed to load walker bookings (keeping previous list)',
        error: error,
      );
      AppLog655.error('LOAD_FAILED', screen: 'reservations', error: error);
      lastError.value = 'v565_bk_error_generic'.tr;
    } finally {
      refresh657.end();
      if (!silent) isLoading.value = false;
    }
  }

  /// Self-cancel a paid booking with automatic refund (72h window).
  Future<void> selfCancelBooking({
    required String bookingId,
    String? reason,
  }) async {
    try {
      await _walkerRepository.selfCancelBooking(
        bookingId: bookingId,
        reason: reason,
      );

      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'cancel_72h_success'.tr,
      );

      await loadBookings();
    } on ApiException catch (error) {
      // v462 — message localisé au lieu du message backend brut (anglais).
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

  /// Requests cancellation for a booking (rejects/cancels the booking).
  Future<void> requestCancellation({required String bookingId}) async {
    try {
      await _walkerRepository.requestBookingCancellation(bookingId: bookingId);

      CustomSnackbar.showSuccess(
        title: 'common_success',
        message: 'sitter_bookings_cancel_success',
      );

      // Refresh the bookings list
      await loadBookings();
    } on ApiException {
      CustomSnackbar.showError(
        title: 'common_error',
        message: 'sitter_bookings_cancel_error',
      );
    } catch (error) {
      CustomSnackbar.showError(
        title: 'common_error',
        message: 'sitter_bookings_cancel_error',
      );
    }
  }
}
