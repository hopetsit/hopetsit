import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/services/perf657.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_page0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
// 651 — mes candidatures.
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
// 09/12 (lot F) — « Mon wallet » → « Mes gains » (lot B) ; « Mes factures ».
import 'package:hopetsit/views/booking/widgets/hub_money0912.dart';

/// « Réservations » côté promeneur.
///
/// 08/12 (lot A, cahier « Opetit » §2/§3/§6) — point de suivi unique : 4
/// onglets fixes À faire / En attente / À venir / Historique, « En cours »
/// épinglé, cartes allégées à UNE action (Répondre, Saisir le code, Confirmer
/// le retour…) ; chronologie, annulation et message dans la fiche. La liste
/// est lue en entier (plus de filtre serveur) et rangée sur l'appareil ; les
/// appels (accepter, remise, fin, annulation) sont ceux d'avant
/// (`booking_actions0812.dart`). 09/12 (lot F) : « Mon wallet » libellé en haut
/// à droite, « Mon wallet » + « Mes factures » en bas, candidatures en lien.
class WalkerBookingsScreen extends StatefulWidget {
  const WalkerBookingsScreen({super.key});

  @override
  State<WalkerBookingsScreen> createState() => _WalkerBookingsScreenState();
}

class _WalkerBookingsScreenState extends State<WalkerBookingsScreen> {
  static const Color _accent = Color(0xFF16A34A);
  static const String _role = 'walker';

  late WalkerBookingsController _bookingsController;
  // v23.1.265 — rafraîchissement de fond silencieux (sans PERF657).
  Timer? _autoRefresh;
  BookingsRefresh657? _held657; // 657 (raccord 2)

  @override
  void initState() {
    super.initState();
    _bookingsController = Get.put(WalkerBookingsController());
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
    Get.to(() => BookingAgreementScreen(booking: booking, viewerRole: _role))
        ?.then((_) => _bookingsController.loadBookings(silent: true, force: true));
  }

  @override
  Widget build(BuildContext context) {
    // 09/12 (lot F, §3) — « Mon wallet » LIBELLÉ en haut à droite (plus
    // d'icône seule) et, en bas, « Mon wallet » (Mes gains) + « Mes factures ».
    return BookingHubPage0812(
      role: _role,
      accent: _accent,
      bookings: _bookingsController.bookings,
      isLoading: _bookingsController.isLoading,
      lastError: _bookingsController.lastError,
      onRefresh: () => _bookingsController.loadBookings(),
      openDetail: _openDetail,
      wallet: hubWalletLink0912(_role),
      invoices: hubInvoicesLink0912(),
      links: <Hub0812Link>[
        Hub0812Link('applications', 'bh0812_link_applications'.tr,
            Icons.assignment_turned_in_rounded,
            () => Get.to(() => const MyApplications651Screen(role: _role))),
      ],
    );
  }
}
