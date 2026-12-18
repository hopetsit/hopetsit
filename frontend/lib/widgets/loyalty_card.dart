import 'package:hopetsit/views/shared/widgets/home_hero3110.dart' show pop3110;
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/controllers/loyalty_controller.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/app_colors.dart';

/// Sprint 7 step 1 — compact loyalty card for owner profile.
///
/// v23.1.344 — Daniel : "avantages fidélité owner ne se met pas à jour".
/// AVANT : StatelessWidget qui appelait ctrl.load() dans build() → comme le
/// profil vit dans l'IndexedStack de la nav (jamais re-buildé au changement
/// d'onglet), la carte restait FIGÉE sur les valeurs du lancement de l'app.
/// MAINTENANT (même pattern éprouvé que TopSitterCard + la bande d'accueil) :
///   - load au montage,
///   - reload au retour de l'app au premier plan,
///   - reload à chaque notification reçue (une confirmation de service envoie
///     une notif → le compteur se met à jour dans la seconde),
///   - filet périodique 60s tant que la carte est montée.
class LoyaltyCard extends StatefulWidget {
  const LoyaltyCard({super.key});

  @override
  State<LoyaltyCard> createState() => _LoyaltyCardState();
}

class _LoyaltyCardState extends State<LoyaltyCard>
    with WidgetsBindingObserver {
  late final LoyaltyController ctrl;
  Worker? _notifWorker;
  // 657 (raccord 2) — filet de 60 s : seulement sur l'onglet Profil affiché,
  // app au premier plan (la carte vit dans le menu même quand on est
  // ailleurs). PERF657=off : minuterie de la 656 à l'identique.
  TabTimer657? _refresh657;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    ctrl = Get.isRegistered<LoyaltyController>()
        ? Get.find<LoyaltyController>()
        : Get.put(LoyaltyController());
    ctrl.load();
    if (Get.isRegistered<NotificationsController>()) {
      final notifs = Get.find<NotificationsController>();
      _notifWorker = ever<int>(notifs.unreadCount, (_) {
        // 657 (raccord 2) — première lecture du compteur au lancement : pas
        // une notification (la carte vient de charger à son montage).
        if (Perf657.on && notifs.unreadFirstSync657) return;
        ctrl.load();
        _refresh657?.noteLoaded();
      });
    }
    _refresh657 = TabTimer657(
      tab: 4,
      period: const Duration(seconds: 60),
      load: () {
        if (mounted) ctrl.load();
      },
    )..start();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _notifWorker?.dispose();
    _refresh657?.stop();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // 657 (raccord 2) — PERF657=on : la relecture au retour passe par
    // `TabTimer657` (tout de suite si l'onglet Profil est affiché, sinon à
    // l'arrivée sur l'onglet).
    if (state == AppLifecycleState.resumed && !Perf657.on) ctrl.load();
  }

  /// Or « PawPremium » (charte noir/or).
  static const Color _gold = Color(0xFFFFB83F);
  static const Color _goldDeep = Color(0xFFC06F00);

  @override
  Widget build(BuildContext context) {
    // v569 — DESIGN UNIQUEMENT : mêmes clés i18n, mêmes données, mêmes
    // rafraîchissements. Nouveau rendu : carte coins 20, en-tête à disque or,
    // barres de progression lisibles, crédits en pilule. Les textes suivent
    // désormais le mode sombre (avant : TextStyle const → noir sur noir).
    return Obx(() {
      final bool premium = ctrl.isPremium.value;
      final int done = ctrl.completedBookingsCount.value;
      final double credits = ctrl.availableCreditsTotal.value;
      return Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: EdgeInsets.all(16.w),
        decoration: BoxDecoration(
          color: D667.card(context),
          borderRadius: BorderRadius.circular(20.r),
          boxShadow: AppColors.cardShadow(context),
          border: premium
              ? Border.all(color: _gold, width: 1.6)
              // 667 : contour teinté du rôle, jamais le séparateur neutre.
              : Border.all(color: D667.line(context, AppColors.activeRoleAccent()), width: 1),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 38.w,
                  height: 38.w,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: D667.tint(context, _gold),
                    borderRadius: BorderRadius.circular(12.r),
                  ),
                  child: Icon(Icons.workspace_premium_rounded,
                      size: 20.sp, color: D667.onTint(context, _gold)),
                ),
                SizedBox(width: 10.w),
                Expanded(
                  child: Text(
                    'loyalty_title'.tr,
                    style: pop3110(
                      fontSize: 15.sp,
                      fontWeight: FontWeight.w800,
                      color: D667.ink(context),
                    ),
                  ),
                ),
                if (premium) ...[
                  SizedBox(width: 8.w),
                  Container(
                    padding:
                        EdgeInsets.symmetric(horizontal: 10.w, vertical: 5.h),
                    constraints: BoxConstraints(maxWidth: 120.w),
                    decoration: BoxDecoration(
                      color: D667.tint(context, _gold),
                      borderRadius: BorderRadius.circular(999.r),
                    ),
                    child: OneLine657(child: Text(
                      'loyalty_premium_badge'.tr,
                      maxLines: 1,
                      style: pop3110(
                        fontSize: 11.sp,
                        color: D667.onTint(context, _gold),
                        fontWeight: FontWeight.w800,
                      ),
                    )),
                  ),
                ],
              ],
            ),
            SizedBox(height: 14.h),
            if (!premium) ...[
              _progressRow(
                context,
                label: 'loyalty_progress_premium'.trParams({
                  'done': done.toString(),
                  'goal': '10',
                }),
                value: (done / 10).clamp(0.0, 1.0),
                color: _goldDeep,
              ),
              SizedBox(height: 12.h),
            ],
            Text(
              'misc569_loyalty_next'.tr.toUpperCase(),
              style: pop3110(
                fontSize: 10.sp,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.4,
                color: D667.soft(context),
              ),
            ),
            SizedBox(height: 6.h),
            _progressRow(
              context,
              label: 'loyalty_progress_discount'.trParams({
                'done': (done % 3).toString(),
                'goal': '3',
              }),
              value: ((done % 3) / 3).clamp(0.0, 1.0),
              color: AppColors.activeRoleAccent(),
            ),
            if (credits > 0) ...[
              SizedBox(height: 12.h),
              Container(
                padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 9.h),
                decoration: BoxDecoration(
                  color: D667.tint(context, const Color(0xFF078A3C)),
                  borderRadius: BorderRadius.circular(14.r),
                ),
                child: Row(
                  children: [
                    Icon(Icons.card_giftcard_rounded,
                        size: 17.sp, color: D667.onTint(context, const Color(0xFF078A3C))),
                    SizedBox(width: 8.w),
                    Expanded(
                      child: Text(
                        'loyalty_credits_available'.trParams({
                          'amount': CurrencyHelper.number(credits), // 624
                          'currency': ctrl.currency.value,
                        }),
                        style: pop3110(
                          fontSize: 12.5.sp,
                          fontWeight: FontWeight.w700,
                          // Audit mode sombre — vert foncé #15803D ≈ 2,8:1
                          // sur la carte sombre.
                          color: D667.onTint(context, const Color(0xFF078A3C)),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      );
    });
  }

  Widget _progressRow(
    BuildContext context, {
    required String label,
    required double value,
    required Color color,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 12.5.sp,
            height: 1.35,
            color: D667.soft(context),
          ),
        ),
        SizedBox(height: 6.h),
        ClipRRect(
          borderRadius: BorderRadius.circular(999.r),
          child: LinearProgressIndicator(
            value: value,
            minHeight: 6.h,
            backgroundColor: D667.tint(context, color),
            valueColor: AlwaysStoppedAnimation<Color>(D667.accent(context, color)),
          ),
        ),
      ],
    );
  }
}
