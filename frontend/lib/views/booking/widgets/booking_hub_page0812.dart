// 08/12 (lot A) — page « Réservations » commune aux 3 rôles : en-tête
// (titre + « N choses à faire »), raccourcis discrets à droite, fond à
// pattes, puis le corps `BookingHubView0812`. Chaque écran de rôle garde son
// contrôleur, sa minuterie et ses liens ; il ne fait plus que les passer ici.
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_ui_kit.dart';
import 'package:hopetsit/views/booking/widgets/hub_money0912.dart';
import 'package:hopetsit/widgets/status0912.dart';

class BookingHubPage0812 extends StatelessWidget {
  final String role;
  final Color accent;
  final RxList<BookingModel> bookings;
  final RxBool isLoading;
  final RxString lastError;
  final Future<void> Function() onRefresh;
  final void Function(BookingModel) openDetail;

  /// Icônes de l'en-tête (paiements, gains…) — au plus 2, avec info-bulle.
  final List<Hub0812Link> actions;

  /// Liens discrets en bas de la liste.
  final List<Hub0812Link> links;

  /// 09/12 (lot F, §3) — « Mon portefeuille » / « Mon wallet » : bouton
  /// LIBELLÉ en haut à droite + bouton fixe en bas du contenu.
  final Hub0812Link? wallet;

  /// 09/12 (lot F, §3) — « Mes factures », à côté du portefeuille en bas.
  final Hub0812Link? invoices;

  const BookingHubPage0812({
    super.key,
    required this.role,
    required this.accent,
    required this.bookings,
    required this.isLoading,
    required this.lastError,
    required this.onRefresh,
    required this.openDetail,
    this.actions = const <Hub0812Link>[],
    this.links = const <Hub0812Link>[],
    this.wallet,
    this.invoices,
  });

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, 2e passe) — fond ivoire du kit, sans motif de pattes.
    return Scaffold(
      backgroundColor: G662.bg(context),
      appBar: AppBar(
        backgroundColor: G662.bg(context),
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        iconTheme: IconThemeData(color: accent),
        // Flèche seulement si l'écran a été poussé (onglet racine sinon).
        title: Obx(() => BookingAppBarTitle(
              title: 'sitter_bookings_title'.tr,
              subtitle: hubHeaderSubtitle0812(bookings.toList(), role: role),
            )),
        actions: <Widget>[
          if (wallet != null)
            HubMoneyHeaderButton0912(link: wallet!, accent: accent),
          for (final a in actions)
            IconButton(
              key: ValueKey<String>('bh0812_action_${a.keyName}'),
              tooltip: a.label,
              onPressed: a.onTap,
              icon: Icon(a.icon,
                  size: 22.sp, color: AppColors.accentOn(context, accent)),
            ),
          SizedBox(width: 6.w),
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
          footer: wallet != null && invoices != null
              ? HubMoneyButtons0912(
                  wallet: wallet!, invoices: invoices!, accent: accent)
              : null,
        ),
      ),
    );
  }
}
