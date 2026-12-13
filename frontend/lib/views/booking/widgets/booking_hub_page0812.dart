// Page « Réservations » commune aux 3 rôles : en-tête (titre + UN accès
// « Paiements et factures »), fond à pattes, puis le corps
// `BookingHubView0812` (Rendez-vous / Demandes / Historique). Chaque écran de
// rôle garde son contrôleur, sa minuterie et ses liens ; il ne fait que les
// passer ici.
//
// 664 (Daniel, 13/12) — l'en-tête n'annonce plus « N choses à faire » : c'est
// l'accès « Action requise » de la page et le badge du menu qui le disent.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/booking/widgets/hub_money0912.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/ui661.dart';

class BookingHubPage0812 extends StatelessWidget {
  final String role;
  final Color accent;
  final RxList<BookingModel> bookings;
  final RxBool isLoading;
  final RxString lastError;
  final Future<void> Function() onRefresh;
  final void Function(BookingModel) openDetail;

  /// Accès en bas de « Demandes » (« Mes candidatures », « Mes demandes »).
  final List<Hub0812Link> links;

  const BookingHubPage0812({
    super.key,
    required this.role,
    required this.accent,
    required this.bookings,
    required this.isLoading,
    required this.lastError,
    required this.onRefresh,
    required this.openDetail,
    this.links = const <Hub0812Link>[],
  });

  @override
  Widget build(BuildContext context) {
    // 664 — le kit (`U661`) garde la couleur du dernier fond posé : sans cet
    // appel, les vignettes et les boutons à contour restaient rosés (couleur
    // du propriétaire) sur la page bleue ou verte ouverte en premier.
    U661.bg(context, accent: accent);
    return Scaffold(
      backgroundColor: G662.bg(context),
      appBar: AppBar(
        backgroundColor: G662.bg(context),
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        iconTheme: IconThemeData(color: accent),
        // Flèche seulement si l'écran a été poussé (onglet racine sinon).
        title: BookingAppBarTitle(title: 'sitter_bookings_title'.tr),
        actions: <Widget>[
          HubMoneyHeaderButton0912(link: hubMoneyLink664(context, role), accent: accent),
          SizedBox(width: 12.w),
        ],
      ),
      // 661 (Daniel 11/12) — fond du kit : base chaude + motif de pattes.
      body: Backdrop662(
        accent: accent,
        child: BookingHubView0812(
          role: role,
          accent: accent,
          bookings: bookings,
          isLoading: isLoading,
          lastError: lastError,
          onRefresh: onRefresh,
          openDetail: openDetail,
          links: links,
        ),
      ),
    );
  }
}
