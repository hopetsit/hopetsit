import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'dart:async';
import 'package:hopetsit/widgets/net_image620.dart';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:hopetsit/controllers/pets_map_controller.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/views/map/widgets/sitter_bottom_sheet.dart';
import 'package:hopetsit/views/service_provider/send_request_screen.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:shimmer/shimmer.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';

class PetsMapScreen extends StatefulWidget {
  const PetsMapScreen({super.key});

  @override
  State<PetsMapScreen> createState() => _PetsMapScreenState();
}

class _PetsMapScreenState extends State<PetsMapScreen> {
  final PetsMapController controller = Get.put(PetsMapController());
  final Completer<GoogleMapController> _mapCtl = Completer();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      body: PawPatternBackground(
          color: AppColors.activeRoleAccent(),
          child: SafeArea(
        child: Obx(() {
          final userLoc = controller.userLocation.value;
          final sittersWithLocation = controller.sitters
              .where((s) => s.latitude != null && s.longitude != null)
              .toList();

          return Stack(
            children: [
              Positioned.fill(
                child: userLoc == null
                    ? const Center(child: CircularProgressIndicator())
                    : GoogleMap(
                        // v585 — jamais la barre native « ouvrir dans Google Maps » (Daniel :
                        // « nos concurrents » ; Android : « Google Maps n'est pas installée »).
                        mapToolbarEnabled: false,
                        initialCameraPosition: CameraPosition(
                          target: userLoc,
                          zoom: 13,
                        ),
                        myLocationEnabled: true,
                        myLocationButtonEnabled: false,
                        onMapCreated: (mapController) {
                          _mapCtl.complete(mapController);
                          controller.setMapController(mapController);
                        },
                        markers: sittersWithLocation
                            .map(
                              (sitter) => Marker(
                                markerId: MarkerId(sitter.id),
                                position: LatLng(
                                  sitter.latitude!,
                                  sitter.longitude!,
                                ),
                                onTap: () => _onMarkerTapped(sitter),
                              ),
                            )
                            .toSet(),
                      ),
              ),

              // Top bar: back and search
              Positioned(
                top: 12.h,
                left: 12.w,
                right: 12.w,
                child: Row(
                  children: [
                    Container(
                      height: 48.h,
                      width: 48.h,
                      decoration: BoxDecoration(
                        color: AppColors.card(context),
                        borderRadius: BorderRadius.circular(12.r),
                        boxShadow: [
                          BoxShadow(color: AppColors.greyColor.withValues(alpha: 0.05), blurRadius: 8),
                        ],
                      ),
                      child: IconButton(
                        icon: Icon(
                          Icons.arrow_back_outlined,
                          color: AppColors.textPrimary(context),
                        ),
                        onPressed: () => Get.back(),
                      ),
                    ),
                    SizedBox(width: 8.w),
                    Expanded(
                      child: Container(
                        height: 48.h,
                        padding: EdgeInsets.symmetric(horizontal: 12.w),
                        decoration: BoxDecoration(
                          color: AppColors.card(context),
                          borderRadius: BorderRadius.circular(12.r),
                          boxShadow: [
                            BoxShadow(color: AppColors.greyColor.withValues(alpha: 0.05), blurRadius: 8),
                          ],
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.search, color: AppColors.textSecondary(context)),
                            SizedBox(width: 8.w),
                            Expanded(
                              child: TextField(
                                decoration: InputDecoration(
                                  hintText: 'map_search_hint'.tr,
                                  border: InputBorder.none,
                                ),
                                readOnly: true,
                                onTap: () => _showSearchDialog(),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              // Offers near me button + distance filter
              Positioned(
                top: 72.h,
                left: 12.w,
                right: 12.w,
                child: Obx(
                  () => Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SizedBox(
                        height: 44.h,
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.primaryColor,
                            foregroundColor: AppColors.whiteColor,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12.r),
                            ),
                            elevation: 2,
                          ),
                          onPressed: controller.isLoading.value
                              ? null
                              : () => controller.showOffersNearMe(),
                          icon: const Icon(Icons.place_rounded),
                          label: Text('map_offers_near_me'.tr),
                        ),
                      ),
                      if (controller.offersNearMeEnabled.value) ...[
                        SizedBox(height: 8.h),
                        Container(
                          padding: EdgeInsets.symmetric(
                            horizontal: 12.w,
                            vertical: 8.h,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.card(context),
                            borderRadius: BorderRadius.circular(12.r),
                            boxShadow: [
                              BoxShadow(color: AppColors.greyColor.withValues(alpha: 0.05), blurRadius: 8),
                            ],
                          ),
                          child: Column(
                            children: [
                              Row(
                                children: [
                                  Icon(
                                    Icons.tune_rounded,
                                    size: 18.sp,
                                    color: AppColors.textSecondary(context),
                                  ),
                                  SizedBox(width: 8.w),
                                  Expanded(
                                    child: InterText(
                                      text: Units657.text('map_distance_filter_label'.trParams({
                                        'km': controller.selectedRadiusKm.value
                                            .round()
                                            .toString(),
                                      })),
                                      fontSize: 13.sp,
                                      fontWeight: FontWeight.w500,
                                      color: AppColors.textPrimary(context),
                                    ),
                                  ),
                                ],
                              ),
                              Slider(
                                min: 0,
                                max: 500,
                                divisions: 100,
                                value: controller.selectedRadiusKm.value,
                                label: Units657.text('${controller.selectedRadiusKm.value.round()} km'),
                                onChanged: (value) {
                                  controller.selectedRadiusKm.value = value;
                                },
                                onChangeEnd: (value) async {
                                  await controller.loadNearbySitters(
                                    radiusKm: value.round(),
                                  );
                                },
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),

              // Center to user + refresh FABs (above sitter strip)
              Positioned(
                right: 12.w,
                bottom: 150.h,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    FloatingActionButton(
                      heroTag: 'centerUser',
                      backgroundColor: AppColors.card(context),
                      onPressed: () async {
                        await controller.centerToUser();
                      },
                      child: Icon(
                        Icons.my_location,
                        color: AppColors.primaryColor,
                      ),
                    ),
                    SizedBox(height: 8.h),
                    FloatingActionButton(
                      heroTag: 'refresh',
                      backgroundColor: AppColors.card(context),
                      onPressed: () async {
                        await controller.loadNearbySitters(
                          radiusKm: controller.selectedRadiusKm.value.round(),
                        );
                      },
                      child: Icon(Icons.refresh, color: AppColors.primaryColor),
                    ),
                    SizedBox(height: 8.h),
                  ],
                ),
              ),

              // Bottom carousel of nearby sitters – container with clear background
              Positioned(
                left: 0,
                right: 0,
                bottom: 0,
                child: SafeArea(
                  top: false,
                  child: Container(
                    decoration: BoxDecoration(
                      color: AppColors.card(context),
                      borderRadius: BorderRadius.vertical(
                        top: Radius.circular(20.r),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.shadow(0.08),
                          blurRadius: 16,
                          offset: Offset(0, -4),
                        ),
                        BoxShadow(
                          color: AppColors.shadow(0.04),
                          blurRadius: 6,
                          offset: Offset(0, -1),
                        ),
                      ],
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        // Handle strip
                        Padding(
                          padding: EdgeInsets.only(top: 10.h, bottom: 4.h),
                          child: Container(
                            width: 40.w,
                            height: 4.h,
                            decoration: BoxDecoration(
                              color: AppColors.divider(context),
                              borderRadius: BorderRadius.circular(2.r),
                            ),
                          ),
                        ),
                        Padding(
                          // v569 — le SafeArea n'applique rien sur le Samsung
                          // de Daniel : les cartes finissaient sous la barre.
                          padding: EdgeInsets.only(
                            left: 16.w,
                            right: 16.w,
                            bottom: 16.h +
                                appBottomInsetInsideSafeArea(context),
                            top: 4.h,
                          ),
                          child: SizedBox(
                            height: 112.h,
                            child: controller.isLoading.value
                                ? _buildSitterCardsShimmer()
                                : controller.sitters.isEmpty
                                ? Center(
                                    child: Text(
                                      'map_no_nearby_sitters'.tr,
                                      style: TextStyle(
                                        color: AppColors.textSecondary(context),
                                        fontSize: 14.sp,
                                      ),
                                    ),
                                  )
                                : ListView.separated(
                                    scrollDirection: Axis.horizontal,
                                    itemBuilder: (ctx, index) {
                                      final sitter = controller.sitters[index];
                                      return GestureDetector(
                                        onTap: () => _onMarkerTapped(sitter),
                                        child: Container(
                                          width: 200.w,
                                          padding: EdgeInsets.all(12.w),
                                          decoration: BoxDecoration(
                                            color: AppColors.card(context)
                                                .withValues(alpha: 0.6),
                                            borderRadius: BorderRadius.circular(
                                              14.r,
                                            ),
                                            border: Border.all(
                                              color: AppColors.divider(context)
                                                  .withValues(alpha: 0.5),
                                              width: 1,
                                            ),
                                            boxShadow: [
                                              BoxShadow(
                                                color: AppColors.shadow(0.06),
                                                blurRadius: 8,
                                                offset: Offset(0, 2),
                                              ),
                                            ],
                                          ),
                                          child: Row(
                                            children: [
                                              CircleAvatar(onBackgroundImageError: (sitter.avatar.url.isNotEmpty) ? netImageOnError620 : null, 
                                                radius: 28.r,
                                                backgroundColor:
                                                    AppColors.card(context),
                                                // v23.1 part 250 — perf cache + maxWidth.
                                                backgroundImage:
                                                    sitter.avatar.url.isNotEmpty
                                                    ? CachedNetworkImageProvider(
                                                        sitter.avatar.url,
                                                        maxWidth: 170,
                                                      )
                                                    : null,
                                                child: sitter.avatar.url.isEmpty
                                                    ? Icon(
                                                        Icons.person,
                                                        size: 28.sp,
                                                        color:
                                                            AppColors.textSecondary(context),
                                                      )
                                                    : null,
                                              ),
                                              SizedBox(width: 12.w),
                                              Expanded(
                                                child: Column(
                                                  crossAxisAlignment:
                                                      CrossAxisAlignment.start,
                                                  mainAxisAlignment:
                                                      MainAxisAlignment.center,
                                                  children: [
                                                    Text(
                                                      sitter.name,
                                                      style: TextStyle(
                                                        fontWeight:
                                                            FontWeight.w600,
                                                        fontSize: 14.sp,
                                                        color: AppColors
                                                            .textPrimary(context),
                                                      ),
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                    ),
                                                    SizedBox(height: 4.h),
                                                    Text(
                                                      Units657.text('map_sitter_services_distance'.trParams({
                                                        'services':
                                                            sitter
                                                                .service
                                                                .isNotEmpty
                                                            ? sitter.service
                                                                  .join(', ')
                                                            : 'label_not_available'
                                                                  .tr,
                                                        'distance':
                                                            sitter.distanceKm !=
                                                                null
                                                            ? sitter.distanceKm!
                                                                  .toStringAsFixed(
                                                                    2,
                                                                  )
                                                            : '—',
                                                      })),
                                                      style: TextStyle(
                                                        color:
                                                            AppColors.textSecondary(context),
                                                        fontSize: 12.sp,
                                                      ),
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      );
                                    },
                                    separatorBuilder: (_, __) =>
                                        SizedBox(width: 12.w),
                                    itemCount: controller.sitters.length,
                                  ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          );
        }),
      ),
        ),
    );
  }

  Widget _buildSitterCardsShimmer() {
    return Builder(
      builder: (context) {
        // v571 — lisibilité sombre : le squelette gris clair (#D5D7DA) flashait
        // en blanc sur fond sombre, et le « highlight » (carte sombre) rendait
        // le scintillement inversé. En sombre : gris anthracite + éclat plus
        // clair. Le rendu clair est inchangé.
        final bool isDark = Theme.of(context).brightness == Brightness.dark;
        final Color bone =
            isDark ? const Color(0xFF3F231D) : AppColors.grey300Color;
        return Shimmer.fromColors(
        baseColor: bone,
        highlightColor:
            isDark ? const Color(0xFF533027) : AppColors.card(context),
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: 3,
          separatorBuilder: (_, __) => SizedBox(width: 12.w),
          itemBuilder: (_, __) => Container(
            width: 200.w,
            padding: EdgeInsets.all(12.w),
            decoration: BoxDecoration(
              color: AppColors.card(context).withValues(alpha: 0.6),
              borderRadius: BorderRadius.circular(14.r),
              border: Border.all(
                color: AppColors.divider(context).withValues(alpha: 0.5),
                width: 1,
              ),
            ),
          child: Row(
            children: [
              Container(
                width: 56.r,
                height: 56.r,
                decoration: BoxDecoration(
                  color: bone,
                  shape: BoxShape.circle,
                ),
              ),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Container(
                      height: 14.h,
                      width: 80.w,
                      decoration: BoxDecoration(
                        color: bone,
                        borderRadius: BorderRadius.circular(4.r),
                      ),
                    ),
                    SizedBox(height: 8.h),
                    Container(
                      height: 12.h,
                      width: 120.w,
                      decoration: BoxDecoration(
                        color: bone,
                        borderRadius: BorderRadius.circular(4.r),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
        );
      },
    );
  }

  Future<void> _showSearchDialog() async {
    final TextEditingController searchCtrl = TextEditingController();

    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: AppColors.card(context),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16.r),
        ),
        title: PoppinsText(
          text: 'map_search_hint'.tr,
          fontSize: 16.sp,
          fontWeight: FontWeight.w600,
          color: AppColors.textPrimary(context),
        ),
        content: TextField(
          controller: searchCtrl,
          decoration: InputDecoration(
            hintText: 'map_search_hint'.tr,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12.r),
              borderSide: BorderSide(color: AppColors.divider(context)),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12.r),
              borderSide: BorderSide(color: AppColors.primaryColor, width: 1.5),
            ),
            contentPadding: EdgeInsets.symmetric(
              horizontal: 12.w,
              vertical: 10.h,
            ),
          ),
          autofocus: true,
        ),
        actionsPadding: EdgeInsets.fromLTRB(16.w, 0, 16.w, 12.h),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: Text('common_cancel'.tr),
          ),
          TextButton(
            onPressed: () async {
              final query = searchCtrl.text.trim();
              if (query.isEmpty) {
                CustomSnackbar.showWarning(title: 'common_error', message: 'map_search_empty'.tr);
                return;
              }

              // Close the input dialog using the dialog's context
              Navigator.of(dialogContext).pop();

              // show loading using the State's (outer) context which stays active
              showDialog(
                context: context,
                barrierDismissible: false,
                builder: (_) =>
                    const Center(child: CircularProgressIndicator()),
              );

              try {
                final pos = await LocationService().getCoordinatesFromCity(
                  query,
                );

                // close loading (use outer context)
                if (mounted) Navigator.of(context).pop();

                if (pos != null) {
                  final mapController = await _mapCtl.future;
                  await mapController.animateCamera(
                    CameraUpdate.newLatLngZoom(
                      LatLng(pos.latitude, pos.longitude),
                      13,
                    ),
                  );
                } else {
                  CustomSnackbar.showWarning(title: 'common_error', message: 'map_search_not_found'.trParams({'query': query}));
                }
              } catch (e) {
                // Ensure loading is closed
                if (mounted) Navigator.of(context).pop();
                CustomSnackbar.showWarning(title: 'common_error', message: 'map_search_failed'.tr);
              }
            },
            child: Text('common_search'.tr),
          ),
        ],
      ),
    );
  }

  Future<void> _onMarkerTapped(SitterModel sitter) async {
    if (sitter.latitude != null && sitter.longitude != null) {
      final mapController = await _mapCtl.future;
      await mapController.animateCamera(
        CameraUpdate.newLatLngZoom(
          LatLng(sitter.latitude!, sitter.longitude!),
          15,
        ),
      );
    }

    Get.bottomSheet(
      // 662 — voile teinté du profil (GetX met Colors.black54 par défaut).
      barrierColor: AppColors.modalBarrier(),

      sitterBottomSheet(
        sitter,
        onViewProfile: () {
          Get.back();
          Get.to(
            () => ServiceProviderDetailScreen(
              sitterId: sitter.id,
              status: 'available',
            ),
          );
        },
        onSendRequest: () {
          Get.back();
          Get.to(
            () => SendRequestScreen(
              serviceProviderName: sitter.name,
              serviceProviderId: sitter.id,
            ),
          );
        },
      ),
      isScrollControlled: false,
      backgroundColor: Colors.transparent,
    );
  }
}
