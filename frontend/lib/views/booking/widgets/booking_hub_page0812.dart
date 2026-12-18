// Page « Réservations » commune aux 3 rôles : en-tête (titre + UN accès
// « Paiements et factures »), fond à pattes, puis le corps
// `BookingHubView0812` (Rendez-vous / Demandes / Historique). Chaque écran de
// rôle garde son contrôleur, sa minuterie et ses liens ; il ne fait que les
// passer ici.
//
// 664 (Daniel, 13/12) — l'en-tête n'annonce plus « N choses à faire » : c'est
// l'accès « Action requise » de la page et le badge du menu qui le disent.
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/hub_money0912.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaHeader667;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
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
    final Hub0812Link money = hubMoneyLink664(context, role);
    // 667 (Daniel 15/12 : « dans le même design » que les accueils v2) — plus
    // de barre Material : l'en-tête dégradé du rôle (coins bas 30, heure
    // blanche), puis la page crème à pattes (Scope667 : cartes et boutons du
    // kit en crème). Même titre, même accès « Paiements et factures ».
    return Scaffold(
      backgroundColor: D667.page(context),
      body: HomeBackdrop667(
        accent: accent,
        child: Column(
          children: <Widget>[
            ResaHeader667(
              role: role,
              title: 'sitter_bookings_title'.tr,
              titleKey: const ValueKey<String>('resa667_title'),
              // Flèche seulement si l'écran a été poussé (onglet racine sinon).
              showBack: Navigator.of(context).canPop(),
              backLabel: MaterialLocalizations.of(context).backButtonTooltip,
              pill: hubMoneyHeaderPill667(money),
            ),
            Expanded(
              child: MediaQuery.removePadding(
                context: context,
                removeTop: true,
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
            ),
          ],
        ),
      ),
    );
  }
}
