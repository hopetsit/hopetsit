import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/utils/duration_label656.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'dart:async';

import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/shared/wallet_shortcut656.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/cancel_72h_sheet.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/service_tracking_helper.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/service_confirmation_card.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
// v23.1 — onglet Factures.
import 'package:hopetsit/views/invoices/invoices_screen.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
// v571 — fond à motif de pattes + service traduit dans la tête de carte.
import 'package:hopetsit/utils/service_type_translator.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/pay_due655.dart';

/// Walker bookings history screen.
///
/// Session v17 — created so walkers see the bookings the owners have
/// confirmed with them. Mirrors the visual structure of
/// `SitterBookingsScreen` but uses [WalkerBookingsController] which hits the
/// /bookings/my endpoint with the walker's auth token. Walker payment cards
/// use the walker accent green (#16A34A) — same colour as the post price
/// block in v16.3h and the PaymentPage in v17d.
class WalkerBookingsScreen extends StatefulWidget {
  const WalkerBookingsScreen({super.key});

  @override
  State<WalkerBookingsScreen> createState() => _WalkerBookingsScreenState();
}

class _WalkerBookingsScreenState extends State<WalkerBookingsScreen> {
  // Same colour as walker price-block in PetPostCard / PaymentPage v17d.
  static const Color _walkerAccent = Color(0xFF16A34A);
  // v23.1.265 — refresh auto silencieux toutes les 30s.
  Timer? _autoRefresh;
  BookingsRefresh657? _held657; // 657 (raccord 2)

  // v23.1.260 — confirmation de service (côté walker).
  String? _busySvcId;

  Future<void> _onServiceStart(BookingModel booking) async {
    // v532 — preuve de remise : photo de l'animal + code a 4 chiffres
    // dicte par le proprietaire. Annuler la feuille annule l'action.
    // v565 — photo facultative + position GPS (lat/lng) envoyée avec la preuve.
    final proof = await HandoverActionSheet.show(
      isPickup: true,
      accent: _walkerAccent,
    );
    if (proof == null) return;
    setState(() => _busySvcId = booking.id);
    try {
      await Get.find<WalkerRepository>().startService(
        bookingId: booking.id,
        photo: proof.photo,
        code: proof.code,
        lat: proof.lat,
        lng: proof.lng,
      );
      // v534 — le suivi en direct demarre AVEC la prestation. Sans ca, le
      // proprietaire ne voyait qu un point fige : il fallait que le
      // prestataire pense a activer l interrupteur de la PawMap.
      await ServiceTrackingHelper.startForService();
      CustomSnackbar.showSuccess(
        title: 'service_started_snack_title'.tr,
        message: 'service_started_snack_msg'.tr,
      );
      await _bookingsController.loadBookings();
    } catch (e) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.toString().replaceAll('ApiException:', '').trim(),
      );
    } finally {
      if (mounted) setState(() => _busySvcId = null);
    }
  }

  Future<void> _onServiceComplete(BookingModel booking) async {
    // v532 — preuve de restitution : photo de l'animal rendu.
    final proof = await HandoverActionSheet.show(
      isPickup: false,
      accent: _walkerAccent,
    );
    if (proof == null) return;
    setState(() => _busySvcId = booking.id);
    try {
      await Get.find<WalkerRepository>().completeService(
        bookingId: booking.id,
        photo: proof.photo,
        lat: proof.lat,
        lng: proof.lng,
      );
      // v534 — fin de prestation : on coupe la diffusion de position.
      await ServiceTrackingHelper.stopForService();
      CustomSnackbar.showSuccess(
        title: 'service_completed_snack_title'.tr,
        message: 'service_completed_snack_msg'.tr,
      );
      await _bookingsController.loadBookings();
    } catch (e) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.toString().replaceAll('ApiException:', '').trim(),
      );
    } finally {
      if (mounted) setState(() => _busySvcId = null);
    }
  }

  late WalkerBookingsController _bookingsController;
  String _selectedStatus = 'all';

  // v23.1 — Tout / Remboursée / Payée + chip Factures (3 profils).
  final List<String> _statuses = const ['all', 'refunded', 'paid', 'factures'];

  @override
  void initState() {
    super.initState();
    _bookingsController = Get.put(WalkerBookingsController());
    // v23.1.265 — refresh auto toutes les 30s tant que l'écran est visible.
    // 657 (raccord 2) — PERF657=on : plus de minuterie ici. L'unique
    // minuterie de la liste vit dans le contrôleur (`BookingsRefresh657`),
    // arrêtée en arrière-plan ; cet écran restait monté dans le menu et
    // relisait la liste en double avec le bandeau de l'accueil.
    if (!Perf657.on) {
      _autoRefresh = Timer.periodic(const Duration(seconds: 30), (_) {
        if (mounted) _bookingsController.loadBookings(silent: true);
      });
    }
    // La minuterie du contrôleur ne vit que tant qu'un écran de la liste
    // est monté (sans effet avec PERF657=off).
    _held657 = _bookingsController.refresh657..hold();
  }

  @override
  void dispose() {
    _autoRefresh?.cancel();
    _held657?.release();
    super.dispose();
  }

  List<BookingModel> get _filteredBookings {
    if (_selectedStatus == 'all') {
      return _bookingsController.bookings;
    }
    // v23.1 part 28 — fix : 'paid' / 'refunded' sur paymentStatus.
    return _bookingsController.bookings.where((b) {
      final s = (b.status).toLowerCase();
      final p = (b.paymentStatus ?? '').toLowerCase();
      if (_selectedStatus == 'paid') return p == 'paid';
      if (_selectedStatus == 'refunded')
        return p == 'refunded' || s == 'refunded';
      return s == _selectedStatus;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      appBar: AppBar(
        backgroundColor: AppColors.scaffold(context),
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        iconTheme: const IconThemeData(color: _walkerAccent),
        title: Obx(
          () => BookingAppBarTitle(
            // Same key as sitter screen — title is generic.
            title: 'sitter_bookings_title'.tr,
            subtitle: _headerSubtitle(_bookingsController.bookings.length),
          ),
        ),
        // v23.1 — Factures déplacé en chip dans la barre de filtres.
      ),
      body: PawPatternBackground(
        color: _walkerAccent,
        child: Column(
          children: [
            // 656 — « Voir mon portefeuille » : bouton fixe, au-dessus des onglets.
            const WalletShortcut656(accent: _walkerAccent),
            _buildStatusFilter(),
            Expanded(
              child: Obx(() {
                if (_bookingsController.isLoading.value &&
                    _bookingsController.bookings.isEmpty) {
                  return BookingLoadingList(accent: _walkerAccent);
                }
                // v565 — état d'erreur lisible (liste vide + erreur réseau).
                if (_bookingsController.lastError.value.isNotEmpty &&
                    _bookingsController.bookings.isEmpty) {
                  return BookingErrorState(
                    message: _bookingsController.lastError.value,
                    onRetry: () => _bookingsController.loadBookings(),
                  );
                }

                final list = _filteredBookings;
                if (list.isEmpty) {
                  return RefreshIndicator(
                    color: _walkerAccent,
                    onRefresh: () => _bookingsController.loadBookings(),
                    child: BookingEmptyState(
                      icon: Icons.event_note_rounded,
                      accent: _walkerAccent,
                      title: _selectedStatus == 'all'
                          ? 'sitter_bookings_empty_all'.tr
                          : 'sitter_bookings_empty_filtered'.trParams({
                              'status': _label(_selectedStatus),
                            }),
                      subtitle: 'v565_bk_empty_hint'.tr,
                    ),
                  );
                }

                return RefreshIndicator(
                  color: _walkerAccent,
                  onRefresh: () => _bookingsController.loadBookings(
                    status: _selectedStatus == 'all' ? null : _selectedStatus,
                  ),
                  child: ListView.builder(
                    // v468 — dégage le bas au-dessus du menu pleine largeur
                    padding: EdgeInsets.fromLTRB(
                      20.w,
                      16.h,
                      20.w,
                      110.h + appBottomInset(context),
                    ),
                    itemCount: list.length,
                    itemBuilder: (context, index) =>
                        _buildBookingCard(list[index]),
                  ),
                );
              }),
            ),
          ],
        ),
      ),
    );
  }

  /// v571 — sous-titre de l'en-tête : compteur de réservations chargées.
  String _headerSubtitle(int n) {
    if (n <= 0) return 'bookings571_count_none'.tr;
    if (n == 1) return 'bookings571_count_one'.tr;
    return 'bookings571_count_many'.tr.replaceAll('{n}', '$n');
  }

  Widget _buildStatusFilter() {
    // v571 — sélecteur segmenté (kit Réservations).
    return BookingSegmentedTabs(
      values: _statuses,
      selected: _selectedStatus,
      label: _label,
      icon: bookingTabIcon,
      accent: _walkerAccent,
      linkValues: const {'factures'},
      onSelected: (status) {
        // v23.1 — chip "Factures" navigue vers InvoicesScreen.
        if (status == 'factures') {
          Get.to(() => const InvoicesScreen());
          return;
        }
        setState(() => _selectedStatus = status);
        _bookingsController.loadBookings(
          status: status == 'all' ? null : status,
        );
      },
    );
  }

  String _label(String status) {
    switch (status) {
      case 'all':
        return 'status_all_label'.tr;
      case 'pending':
        return 'status_pending_label'.tr;
      case 'agreed':
        return 'status_agreed_label'.tr;
      case 'paid':
        return 'status_paid_label'.tr;
      case 'failed':
        return 'status_failed_label'.tr;
      case 'cancelled':
        return 'status_cancelled_label'.tr;
      case 'refunded':
        return 'status_refunded_label'.tr;
      case 'factures':
        return 'invoices_chip'.tr;
      default:
        return status.tr;
    }
  }

  Widget _buildBookingCard(BookingModel booking) {
    // v571 — mêmes données, mêmes conditions : seule la mise en forme change.
    final bool paid = (booking.paymentStatus ?? '').toLowerCase() == 'paid';
    final String service = translateServiceType(booking.serviceType);
    final double total = booking.totalAmount ?? 0.0;
    final double net =
        booking.pricing?.netAmount ??
        booking.pricing?.basePrice ??
        (total > 0 ? total / 1.20 : 0.0);
    final String currency =
        booking.pricing?.currency ?? booking.sitter.currency;
    return BookingCard(
      accent: _walkerAccent,
      margin: EdgeInsets.only(bottom: 16.h),
      onTap: () => Get.to(
        () => BookingAgreementScreen(booking: booking, viewerRole: 'walker'),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Lot 10 — l'animal en tête de la réservation (vignette + nom).
          BookingPetHeader655(pets: booking.pets, color: const Color(0xFF16A34A)),
          BookingPartyHeader(
            name: booking.owner.name,
            avatarUrl: booking.owner.avatar.url,
            subtitle: service.isNotEmpty ? service : null,
            accent: _walkerAccent,
            trailing: _statusBadge(booking),
          ),
          SizedBox(height: 14.h),
          Wrap(
            spacing: 8.w,
            runSpacing: 8.h,
            children: [
              BookingMetaChip(
                icon: Icons.pets_rounded,
                value: booking.petName,
                semanticsLabel: 'sitter_bookings_pet_label'.tr,
                tint: _walkerAccent,
              ),
              // v18.9 — date + heure formatées selon la locale (plus d'ISO brut
              // "2026-04-24T00:00:00.000Z" ni "11:24 PM" en FR).
              BookingMetaChip(
                icon: Icons.calendar_today_rounded,
                value: bookingWhen655(
                  booking,
                ), // 655 (audit 13) — toute la garde
                semanticsLabel: 'sitter_bookings_date_label'.tr,
              ),
              if (bookingShowsSlot655(booking))
                BookingMetaChip(
                  icon: Icons.access_time_rounded,
                  value: BookingDateFormat.localizedTime(booking.timeSlot),
                  semanticsLabel: 'sitter_bookings_time_label'.tr,
                ),
              if (booking.duration != null &&
                  booking.duration! > 0 &&
                  !bookingMultiDay655(booking))
                BookingMetaChip(
                  icon: Icons.timer_rounded,
                  value: minutesLabel656(booking.duration), // 656 — « 1 h », plus « 60 min »
                  semanticsLabel: 'duration_label'.tr,
                ),
            ],
          ),
          if (net > 0) ...[
            // 655 — le serveur ne donne au promeneur que pricing (netPayout), pas totalAmount
            const BookingCardDivider(),
            // v18.9.2 — walker voit son montant NET perçu (80% après commission
            // plateforme) sur les réservations payées, pas le montant brut
            // que l'owner a payé.
            // v20.0.11 — commission is paid ON TOP by owner. Walker gets
            // the full basePrice. Fallback: basePrice, then total/1.20.
            BookingPriceRow(
              accent: _walkerAccent,
              icon: paid
                  ? Icons.account_balance_wallet_rounded
                  : Icons.sell_rounded,
              // 655 (audit 12) — le promeneur lit ce qu'IL reçoit, pas le
              // total payé par le propriétaire (frais compris).
              amount: 'bookings_card_you_receive'.trParams({
                'amount': CurrencyHelper.format(currency, net), // 624
              }),
            ),
          ],
          // 655 (lot 5) — « payer plus tard » : le prestataire voit l'échéance
          // du propriétaire (« Paiement attendu avant le … »).
          PayDue655(
            key: ValueKey<String>('pay655_due_card_${booking.id}'),
            payLater: booking.payLater,
            provider: true,
            color: _walkerAccent,
            padding: EdgeInsets.only(top: 10.h),
          ),
          // 655 (retouche BOB) — le promeneur ouvre l'accord, comme le propriétaire.
          SizedBox(height: 12.h),
          ActionPillButton(
            key: ValueKey<String>('bk655_details_${booking.id}'),
            label: 'bookings_action_view_details'.tr,
            icon: Icons.receipt_long_outlined,
            tone: _walkerAccent,
            kind: ActionPillKind.outlined,
            expand: true,
            onPressed: () => Get.to(
              () => BookingAgreementScreen(
                booking: booking,
                viewerRole: 'walker',
              ),
            ),
          ),

          // v23.1.161 — Daniel : "dans reservation il manque le bouton
          // annuler apres 72h le client ou sitter ne peux annuler dc
          // verifier les 3 profile". Walker n'avait AUCUN bouton annuler
          // — ajout du bouton self-cancel pour bookings payes >72h avant
          // le service. Calls selfCancelBooking endpoint qui refund
          // l'owner integralement et bloque le payout futur du walker.
          // v23.1.256 — bouton visible pour TOUTE résa payée (aligné détail) ;
          // le dialogue gère gratuit (>72h) vs fenêtre fermée. Avant : gaté
          // >72h → caché pour résas proches → "pas revenu sur aucun profil".
          if (booking.paymentStatus?.toLowerCase() == 'paid' &&
              booking.status.toLowerCase() != 'cancelled' &&
              booking.status.toLowerCase() != 'completed' &&
              booking.status.toLowerCase() != 'refunded') ...[
            SizedBox(height: 12.h),
            // v569 — même bouton, habillage du kit commun (rouge texte).
            ActionPillButton(
              label: 'cancel_72h_button'.tr,
              icon: Icons.event_busy_rounded,
              tone: ActionTone.danger,
              kind: ActionPillKind
                  .outlined, // 655 — annuler n’est jamais l’action principale : contour rouge
              expand: true,
              onPressed: () => _confirmSelfCancel(booking),
            ),
          ],
          // v23.1.260 — carte de confirmation de service dans la liste walker.
          if ((booking.paymentStatus?.toLowerCase() == 'paid') &&
              booking.status.toLowerCase() != 'cancelled' &&
              booking.status.toLowerCase() != 'refunded')
            ServiceConfirmationCard(
              confirmationStatus: booking.confirmationStatus,
              role: 'walker',
              isPaid: true,
              busy: _busySvcId == booking.id,
              booking: booking,
              accent: _walkerAccent,
              onStart: () => _onServiceStart(booking),
              onComplete: () => _onServiceComplete(booking),
            ),
        ],
      ),
    );
  }

  /// v23.1.161 — true si le booking est a plus de 72h du service (fenetre
  /// self-cancel avec refund integral).
  bool _isWithinSelfCancelWindow(BookingModel booking) {
    // v462 — délègue au getter autoritaire du modèle (backend canSelfCancel +
    // filet local). Plus de divergence frontend/backend.
    return booking.isSelfCancelEligible;
  }

  Future<void> _confirmSelfCancel(BookingModel booking) async {
    // v23.1.256 — annulation gratuite seulement si >72h (règle backend) ;
    // sinon message "fenêtre fermée" sans bouton confirmer.
    final canFree = _isWithinSelfCancelWindow(booking);
    // v569 — feuille moderne commune (widgets/cancel_72h_sheet.dart).
    final confirmed = await showCancel72hSheet(canFree: canFree);
    if (confirmed == true && canFree) {
      await Get.find<WalkerBookingsController>().selfCancelBooking(
        bookingId: booking.id,
      );
    }
  }

  Widget _statusBadge(BookingModel booking) {
    // v565 — pastille de statut du kit Réservations. 655 (audit 31) : le
    // paiement compte (« Paiement attendu », « Payée »), un seul statut.
    return BookingStatusChip(
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      accent: _walkerAccent,
      viewer: 'provider',
    );
  }
}
