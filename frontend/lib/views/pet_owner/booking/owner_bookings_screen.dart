import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/services/perf657.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
// 08/12 — « Paiements et reçus » du lot B (paiements, frais, remboursements, reçus).
import 'package:hopetsit/views/payment/money_open0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_page0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';

/// « Réservations » côté propriétaire.
///
/// 08/12 (lot A, cahier « Opetit » §2/§3/§6) — point de suivi unique : 4
/// onglets fixes À faire / En attente / À venir / Historique, « En cours »
/// épinglé, cartes allégées à UNE action ; le reste (chronologie, code de
/// remise, avis, annulation, message) est dans la fiche de réservation.
/// Toute la logique (statuts serveur, paiement, remise, annulation, avis)
/// reste celle d'avant : `booking_actions0812.dart` rappelle les mêmes appels.
class OwnerBookingsScreen extends StatefulWidget {
  const OwnerBookingsScreen({super.key});

  @override
  State<OwnerBookingsScreen> createState() => _OwnerBookingsScreenState();
}

class _OwnerBookingsScreenState extends State<OwnerBookingsScreen> {
  static const Color _ownerAccent = Color(0xFFC92A12);

  late BookingsController _bookingsController;
  // v23.1.265 — rafraîchissement de fond silencieux (sans PERF657).
  Timer? _autoRefresh;
  BookingsRefresh657? _held657; // 657 (raccord 2)

  @override
  void initState() {
    super.initState();
    _bookingsController = Get.isRegistered<BookingsController>()
        ? Get.find<BookingsController>()
        : Get.put(BookingsController());
    // 657 (raccord 2) — PERF657=on : l'unique minuterie vit dans le
    // contrôleur (`BookingsRefresh657`), arrêtée en arrière-plan.
    if (!Perf657.on) {
      _autoRefresh = Timer.periodic(const Duration(seconds: 30), (_) {
        if (mounted) _bookingsController.loadBookings(silent: true);
      });
    }
    _held657 = _bookingsController.refresh657..hold();
  }

  @override
  void dispose() {
    _autoRefresh?.cancel();
    _held657?.release();
    super.dispose();
  }

  void _openDetail(BookingModel booking) {
    Get.to(() => BookingAgreementScreen(booking: booking))
        ?.then((_) => _bookingsController.loadBookings(silent: true, force: true));
  }

  @override
  Widget build(BuildContext context) {
    final String moneyLabel = moneyEntryLabel0812('owner');
    return BookingHubPage0812(
      role: 'owner',
      accent: _ownerAccent,
      bookings: _bookingsController.bookings,
      isLoading: _bookingsController.isLoading,
      lastError: _bookingsController.lastError,
      onRefresh: () => _bookingsController.loadBookings(),
      openDetail: _openDetail,
      actions: <Hub0812Link>[
        Hub0812Link('payments', moneyLabel, Icons.receipt_long_rounded,
            openPaymentsAndReceipts),
      ],
      links: <Hub0812Link>[
        Hub0812Link('payments', moneyLabel, Icons.receipt_long_rounded,
            openPaymentsAndReceipts),
      ],
    );
  }
}
