import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/role_chip.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_app_bar.dart';
import 'package:hopetsit/widgets/provider_todo661.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';

/// Walker home screen — Phase-1 placeholder.
/// Presents a welcome state until the walker-specific widgets (today's walks,
/// nearby walk requests, earnings summary) are implemented in later sessions.
class WalkerHomescreen extends StatelessWidget {
  const WalkerHomescreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      appBar: AppBar(
        elevation: 0,
        backgroundColor: AppColors.appBar(context),
        surfaceTintColor: Colors.transparent,
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: PoppinsText(
                text: 'walker_home_title'.tr,
                fontSize: 20.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
              ),
            ),
            SizedBox(width: 8.w),
            // v569 — pastille de rôle à côté du nom (Daniel).
            const RoleChip(role: 'walker', compact: true),
          ],
        ),
        // v18.6 — mini bouton Boost vert walker dans le header.
        actions: const [
          BoostQuickAction(role: 'walker'),
          SizedBox(width: 12),
        ],
      ),
      // v23.1 part 229 — Daniel : "page acceuiel scrolable entierement
      // pas le haut fix sa sur les 3 profile". Walker home wrapper en
      // SingleChildScrollView : la welcome card + boost row + tous les
      // elements scrollent ensemble.
      body: PawPatternBackground(
          color: AppColors.activeRoleAccent(),
          child: SafeArea(
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          // v468 — dégage le bas au-dessus du menu pleine largeur
          padding: EdgeInsets.fromLTRB(
            24.w,
            16.h,
            24.w,
            110.h + appBottomInset(context),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // v21 — Quick action bar (renders only when urgent action
              // pending : new request, payment received…).
              // 661 — carte « À faire » unique (dossier ou prix à répondre),
              // sinon le bandeau d'avant.
              const ProviderHomeTodo661(role: 'walker'),
              SizedBox(height: 24.h),
              // Welcome card with green accent.
              Container(
                padding: EdgeInsets.all(20.w),
                decoration: BoxDecoration(
                  color: AppColors.softTint(AppColors.greenColor, 0.08),
                  borderRadius: BorderRadius.circular(16.r),
                  border: Border.all(
                    color: AppColors.greenColor.withValues(alpha: 0.2),
                    width: 1,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.directions_walk_rounded,
                          color: AppColors.greenColor,
                          size: 28.sp,
                        ),
                        SizedBox(width: 12.w),
                        Expanded(
                          child: PoppinsText(
                            text: 'walker_home_welcome_title'.tr,
                            fontSize: 18.sp,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textPrimary(context),
                          ),
                        ),
                      ],
                    ),
                    SizedBox(height: 10.h),
                    InterText(
                      text: 'walker_home_welcome_body'.tr,
                      fontSize: 14.sp,
                      fontWeight: FontWeight.w400,
                      color: AppColors.textSecondary(context),
                    ),
                  ],
                ),
              ),
              SizedBox(height: 24.h),
              InterText(
                text: 'walker_home_coming_soon'.tr,
                fontSize: 13.sp,
                fontWeight: FontWeight.w400,
                color: AppColors.textSecondary(context),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
        ),
    );
  }
}
