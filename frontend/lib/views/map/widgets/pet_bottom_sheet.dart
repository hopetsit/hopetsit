import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/models/pet_map_item.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart';

Widget petBottomSheet(
  PetMapItem pet, {
  VoidCallback? onMessage,
  VoidCallback? onViewProfile,
}) {
  // v571 — `Builder` ajouté uniquement pour disposer d'un BuildContext et
  // suivre le thème (clair / sombre). Aucune incidence sur la mise en page.
  return Builder(
    builder: (context) => SafeArea(
    child: Container(
      padding: EdgeInsets.all(16.w),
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
              CircleAvatar(onBackgroundImageError: (pet.avatarUrl.isNotEmpty) ? netImageOnError620 : null, 
                radius: 30.r,
                backgroundColor: AppColors.softTint(AppColors.greyColor, 0.2),
                // v23.1 part 243 round 3 — perf : CachedNetworkImageProvider
                // limite la decompression a 150px max.
                backgroundImage: pet.avatarUrl.isNotEmpty
                    ? CachedNetworkImageProvider(pet.avatarUrl, maxWidth: 150)
                    : null,
                child: pet.avatarUrl.isEmpty
                    ? Icon(Icons.pets,
                        size: 30.sp, color: AppColors.textSecondary(context))
                    : null,
              ),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    PoppinsText(
                      text: pet.name,
                      fontSize: 16.sp,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textPrimary(context),
                    ),
                    SizedBox(height: 4.h),
                    InterText(
                      text: Units657.text(
                          '${pet.petType} • ${pet.distanceKm?.toStringAsFixed(2) ?? '—'} km'),
                      fontSize: 12.sp,
                      fontWeight: FontWeight.w400,
                      color: AppColors.textSecondary(context),
                    ),
                  ],
                ),
              ),
            ],
          ),
          ),
          SizedBox(height: 12.h),
          Row(
            children: [
              // Expanded(
              //   child: GestureDetector(
              //     onTap: onMessage,
              //     child: Container(
              //       height: 44.h,
              //       decoration: BoxDecoration(
              //         color: AppColors.primaryColor,
              //         borderRadius: BorderRadius.circular(12.r),
              //       ),
              //       child: Center(
              //         child: InterText(
              //           text: 'Message Owner',
              //           fontSize: 14.sp,
              //           fontWeight: FontWeight.w500,
              //           color: AppColors.whiteColor,
              //         ),
              //       ),
              //     ),
              //   ),
              // ),
              // SizedBox(width: 12.w),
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
                        text: 'common_view_profile'.tr,
                        fontSize: 14.sp,
                        fontWeight: FontWeight.w500,
                        color: AppColors.ownerText,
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
