import 'package:hopetsit/utils/note671.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/app_text.dart';

Widget sitterBottomSheet(
  SitterModel sitter, {
  VoidCallback? onViewProfile,
  VoidCallback? onSendRequest,
}) {
  // v569 — feuille ouverte par `Get.bottomSheet` : Flutter ne protège jamais
  // le bas. Le `Builder` donne un contexte AU-DESSUS du SafeArea pour lire le
  // vrai inset système (0 sur le Samsung de Daniel) sans le compter deux fois.
  return Builder(
    builder: (context) => SafeArea(
      child: Container(
        padding: EdgeInsets.fromLTRB(
            16.w, 16.w, 16.w, 16.w + appBottomInsetInsideSafeArea(context)),
        decoration: BoxDecoration(
          color: AppColors.card(context),
          borderRadius: BorderRadius.vertical(top: Radius.circular(16.r)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // 676 (point 8) — la photo et le nom ouvrent la fiche.
            GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: onViewProfile,
              child: Row(
              children: [
                CircleAvatar(onBackgroundImageError: (sitter.avatar.url.isNotEmpty) ? netImageOnError620 : null, 
                  radius: 30.r,
                  backgroundColor: AppColors.softTint(AppColors.greyColor, 0.2),
                  // v23.1 part 243 round 3 — perf : CachedNetworkImageProvider
                  // limite la decompression a 150px max (vs bitmap natif ~5MB).
                  backgroundImage: sitter.avatar.url.isNotEmpty
                      ? CachedNetworkImageProvider(sitter.avatar.url, maxWidth: 150)
                      : null,
                  child: sitter.avatar.url.isEmpty
                      ? Icon(Icons.person,
                          size: 30.sp, color: AppColors.textSecondary(context))
                      : null,
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Flexible(
                            child: PoppinsText(
                              text: sitter.name,
                              fontSize: 16.sp,
                              fontWeight: FontWeight.w600,
                              color: AppColors.textPrimary(context),
                            ),
                          ),
                          if (sitter.identityVerified) ...[
                            SizedBox(width: 4.w),
                            // v449 — vérifié = VERT + plus gros (gaté KYC payé).
                            Icon(Icons.verified,
                                color: const Color(0xFF078A3C), size: 20.sp),
                          ],
                        ],
                      ),
                      SizedBox(height: 4.h),
                      InterText(
                        text: Units657.text('map_sitter_services_distance'.trParams({
                          'services': sitter.service.isNotEmpty
                              ? sitter.service.join(', ')
                              : 'label_not_available'.tr,
                          'distance': sitter.distanceKm != null
                              ? sitter.distanceKm!.toStringAsFixed(2)
                              : '—',
                        })),
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w400,
                        color: AppColors.textSecondary(context),
                      ),
                      if (sitter.rating > 0) ...[
                        SizedBox(height: 4.h),
                        InterText(
                          text: 'sitter_rating_with_count'.trParams({
                            'rating': note671(sitter.rating),
                            'count': sitter.reviewsCount.toString(),
                          }),
                          fontSize: 12.sp,
                          fontWeight: FontWeight.w400,
                          color: AppColors.textSecondary(context),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
            ),
            SizedBox(height: 12.h),
            Row(
              children: [
                Expanded(
                  child: GestureDetector(
                    onTap: onViewProfile,
                    child: Container(
                      height: 44.h,
                      decoration: BoxDecoration(
                        border: Border.all(color: AppColors.primaryColor),
                        borderRadius: BorderRadius.circular(12.r),
                      ),
                      child: Center(
                        child: InterText(
                          text: 'sitter_view_profile'.tr,
                          fontSize: 14.sp,
                          fontWeight: FontWeight.w500,
                          color: AppColors.ownerText,
                        ),
                      ),
                    ),
                  ),
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: GestureDetector(
                    onTap: onSendRequest,
                    child: Container(
                      height: 44.h,
                      decoration: BoxDecoration(
                        color: AppColors.primaryColor,
                        borderRadius: BorderRadius.circular(12.r),
                      ),
                      child: Center(
                        child: InterText(
                          text: 'service_card_send_request'.tr,
                          fontSize: 14.sp,
                          fontWeight: FontWeight.w500,
                          color: AppColors.whiteColor,
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            SizedBox(height: 8.h),
          ],
        ),
      ),
    ),
  );
}
