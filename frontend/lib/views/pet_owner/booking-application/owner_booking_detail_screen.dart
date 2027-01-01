import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show hubAllDayText664;
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart' show Hub0812Situation, classifyHub0812;
import 'package:hopetsit/views/booking/widgets/booking_tiles0812.dart' show HandoverCodeTile0812;
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaDetailBar667;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/utils/units657.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/slot_display663.dart'; // 663 — créneau unique d'une promenade
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/unique_labels656.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/views/pet_owner/booking/provider_sheet656.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/string_utils.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/views/reviews/widgets/rating_stars.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/widgets/service_confirmation_card.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/submit_review_dialog.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/utils/map_ui_state.dart';
import 'package:hopetsit/views/map/pawmap_friend_focus.dart';
import 'package:hopetsit/views/map/widgets/pawmap_buttons.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Detail screen for a booking (owner view).
/// Shows: Service Provider (sitter card), Pets, Note, Pay/Chat/Cancel actions.
class OwnerBookingDetailScreen extends StatefulWidget {
  final BookingModel booking;
  final VoidCallback? onPay;
  final VoidCallback? onStartChat;
  final VoidCallback? onCancel;

  const OwnerBookingDetailScreen({
    super.key,
    required this.booking,
    this.onPay,
    this.onStartChat,
    this.onCancel,
  });

  @override
  State<OwnerBookingDetailScreen> createState() =>
      _OwnerBookingDetailScreenState();
}

class _OwnerBookingDetailScreenState extends State<OwnerBookingDetailScreen> {
  // v23.1.259 — état local du flux de confirmation (maj optimiste après
  // confirmer / signaler un problème, sans refetch).
  late String _confirmationStatus = widget.booking.confirmationStatus;
  bool _serviceBusy = false;
  // v565 (point 24) — détail vivant (`GET /bookings/:id` : handover +
  // timeline). Null tant que non chargé → on affiche la réservation reçue.
  BookingModel? _liveBooking;
  // v565 (point 38) — avis déjà laissé sur cette réservation ?
  Map<String, dynamic>? _myReview;

  @override
  void initState() {
    super.initState();
    _reloadDetail();
    _loadMyReview();
  }

  Future<void> _loadMyReview() async {
    try {
      final r = await Get.find<OwnerRepository>()
          .getMyReview(bookingId: widget.booking.id);
      if (mounted) setState(() => _myReview = r);
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'owner_booking_detail_screen', error: e, stack: st);
      /* silencieux */
    }
  }

  Future<void> _onReview() async {
    final b = _liveBooking ?? widget.booking;
    if (b.sitter.id.isEmpty) return;
    final ok = await SubmitReviewDialog.show(
      context: context,
      revieweeId: b.sitter.id,
      bookingId: b.id,
    );
    if (ok) await _loadMyReview();
  }

  Future<void> _reloadDetail() async {
    try {
      final b = await Get.find<OwnerRepository>()
          .getBookingDetail(widget.booking.id);
      if (!mounted || b == null) return;
      setState(() {
        _liveBooking = b;
        if (b.confirmationStatus.isNotEmpty) {
          _confirmationStatus = b.confirmationStatus;
        }
      });
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'owner_booking_detail_screen', error: e, stack: st);
      // Silencieux : la fiche reçue reste affichée.
    }
  }

  // v565 (point 24) — confirmer la récupération (handover/confirm-pickup).
  Future<void> _onOwnerConfirmPickup() async {
    setState(() => _serviceBusy = true);
    try {
      await Get.find<OwnerRepository>().confirmPickup(bookingId: widget.booking.id);
      if (!mounted) return;
      CustomSnackbar.showSuccess(
        title: 'v565_ho_pickup_confirmed_title'.tr,
        message: 'v565_ho_pickup_confirmed_msg'.tr,
      );
      await _reloadDetail();
    } catch (e) {
      if (!mounted) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.toString().replaceAll('ApiException:', '').trim(),
      );
    } finally {
      if (mounted) setState(() => _serviceBusy = false);
    }
  }

  /// 667 — la fenêtre « Retour de Rex » (règle du versement, puis le geste),
  /// la même que dans Réservations.
  Future<void> _onOwnerConfirm() async {
    final bool ok = await BookingActions0812.ownerReturn667(context, _liveBooking ?? widget.booking);
    if (!mounted) return;
    if (ok) setState(() => _confirmationStatus = 'confirmed');
    await _reloadDetail();
  }

  Future<void> _onOwnerDispute() async {
    setState(() => _serviceBusy = true);
    try {
      await Get.find<OwnerRepository>().disputeService(bookingId: widget.booking.id);
      if (!mounted) return;
      setState(() => _confirmationStatus = 'disputed');
      CustomSnackbar.showWarning(
        title: 'service_disputed_snack_title'.tr,
        message: 'service_disputed_snack_msg'.tr,
      );
    } catch (e) {
      if (!mounted) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: e.toString().replaceAll('ApiException:', '').trim(),
      );
    } finally {
      if (mounted) setState(() => _serviceBusy = false);
    }
  }

  String _timeAgo(String isoDate) {
    try {
      final date = DateTime.parse(isoDate);
      final now = DateTime.now();
      final diff = now.difference(date);
      if (diff.inMinutes < 1) {
        return 'owner_time_just_now'.tr;
      }
      if (diff.inMinutes < 60) {
        return 'owner_time_mins_ago'.tr.replaceAll(
          '@minutes',
          diff.inMinutes.toString(),
        );
      }
      if (diff.inHours < 24) {
        return 'owner_time_hours_ago'.tr.replaceAll(
          '@hours',
          diff.inHours.toString(),
        );
      }
      if (diff.inDays < 7) {
        return 'owner_time_days_ago'.tr.replaceAll(
          '@days',
          diff.inDays.toString(),
        );
      }
      return 'owner_time_days_ago'.tr.replaceAll(
        '@days',
        diff.inDays.toString(),
      );
    } catch (_) {
      return '';
    }
  }

  /// 656 — date dans le format de la langue (« lun. 28 déc. 2026 », comme la
  /// liste des réservations) : avant, l'ordre anglais écrit en dur donnait
  /// « Lun, Déc 28, 2026 ». L'heure suit en phrase (« à 8 h »).
  /// 666 — garde sur plusieurs jours : « 17 → 19 déc. » (seul le premier jour
  /// s'affichait). Vide pour un seul jour : l'écriture d'avant reste.
  String _days666(BookingModel b) {
    final String from = b.serviceDay.trim(), to = b.endDay.trim();
    if (from.isEmpty || to.isEmpty || from == to) return '';
    return dateRange651(serviceDay: from, endDay: to, dayOnly: true);
  }

  String _formatBookingDate(String? dateIso, String? rawTimeSlot,
      {String? day, bool? dayOnly, String? allDay}) {
    final String slot = (rawTimeSlot ?? '').trim();
    // 607 (ZOE) — créneau traduit (« morning » → « Matin »…, heure locale).
    // 671 (ZOE) — promenade sans heure : « dans la journée », jamais « Toute la journée ».
    final String named = slot.isEmpty
        ? ''
        : allDay != null && BookingDateFormat.namedSlot(slot, 'en') == 'All day'
        ? allDay
        : BookingDateFormat.localizedTime(slot);
    final bool isClock = slot.isNotEmpty && TimePhrase656.parse(slot) != null;
    final String dateStr = BookingDateFormat.localizedDate(
      (dateIso ?? '').trim(),
      day: day,
      dayOnly: dayOnly,
    ).trim();
    if (dateStr.isEmpty) return named;
    if (named.isEmpty) return dateStr;
    return isClock
        ? '$dateStr ${BookingDateFormat.atTime(slot)}'
        : '$dateStr, $named';
  }

  String _serviceTypeLabel(String? serviceType) {
    if (serviceType == null || serviceType.isEmpty) {
      return '';
    }
    switch (serviceType) {
      case 'pet_sitting': // 666 — « Pet Sitting » restait en anglais
      case 'house_sitting':
        return 'service_house_sitting'.tr;
      case 'day_care':
        return 'publish_request_service_daycare'.tr;
      case 'long_stay':
        return 'owner_service_long_term_care'.tr;
      case 'dog_walking':
        return 'owner_service_dog_walking'.tr;
      case 'overnight_stay':
        return 'owner_service_overnight_stay'.tr;
      case 'home_visit':
        return 'owner_service_home_visit'.tr;
      default:
        return serviceType
            .split('_')
            .map(
              (e) => e.isEmpty
                  ? ''
                  : e.length == 1
                  ? e.toUpperCase()
                  : '${e[0].toUpperCase()}${e.substring(1).toLowerCase()}',
            )
            .join(' ');
    }
  }

  @override
  Widget build(BuildContext context) {
    final booking = widget.booking;
    final sitter = booking.sitter;
    final city = sitter.city != null && sitter.city!.isNotEmpty
        ? sitter.city
        : '';
    final phone = sitter.mobile;
    // 668 — l'état du SERVEUR dès qu'il est lu, pas celui de l'ouverture.
    final BookingModel live668 =
        (_liveBooking?.status ?? '').isNotEmpty ? _liveBooking! : booking;
    final statusLower = live668.status.toLowerCase();
    final paymentStatusLower = live668.paymentStatus?.toLowerCase() ?? '';
    final isPaid = paymentStatusLower == 'paid';
    final isEligibleForPayment =
        (statusLower == 'agreed' ||
            statusLower == 'accepted' ||
            statusLower == 'confirmed') &&
        (paymentStatusLower.isEmpty ||
            paymentStatusLower == 'pending' ||
            paymentStatusLower == 'failed');

    // 667 (Daniel 15/12 : « dans le même design ») — page crème à pattes
    // (Scope667), barre du haut crème avec bouton rond de retour, titre Poppins.
    return Scope667(
      child: Scaffold(
      backgroundColor: D667.page(context),
      appBar: ResaDetailBar667(
        title: 'owner_booking_details_title'.tr,
        accent: AppColors.ownerAccent,
      ),
      body: HomeBackdrop667(
          accent: AppColors.ownerAccent,
          child: SafeArea(
        child: SingleChildScrollView(
          // v585 (lot D) — Samsung : SafeArea ne protège pas le bas → complément.
          padding: EdgeInsets.fromLTRB(20.w, 0, 20.w, appBottomInsetInsideSafeArea(context)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(height: 16.h),

              // v22.4 — Bug B2 : 2 badges côte-à-côte (status booking +
              // status paiement) au lieu du chip unique qui mélangeait les 2.
              _buildStatusBadgesRow(live668),
              SizedBox(height: 16.h),
              ..._handoverCode669(live668),

              // Service Provider section – sitter card
              InterText(
                text: 'owner_service_provider_section'.tr,
                fontSize: 16.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
              ),
              SizedBox(height: 12.h),
              Container(
                width: double.infinity,
                padding: EdgeInsets.all(16.w),
                decoration: BoxDecoration(
                  color: AppColors.card(context),
                  borderRadius: BorderRadius.circular(16.r),
                  boxShadow: AppColors.cardShadow(context),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // 676 (point 8 de Daniel) — la photo et le nom ouvrent
                    // la fiche ; « écrire / garder / noter » (656) passent sur
                    // leur propre bouton, à droite.
                    ProfileTap676(
                      key: const ValueKey<String>('booking_detail_party_tap656'),
                      id: sitter.id,
                      role: bookingProviderRole656(booking),
                      name: sitter.name,
                      avatar: sitter.avatar.url,
                      child: CircleAvatar(onBackgroundImageError: (sitter.avatar.url.isNotEmpty) ? netImageOnError620 : null, 
                      radius: 28.r,
                      backgroundColor: D667.slot(context, AppColors.ownerAccent), // 667 — jamais gris
                      backgroundImage: sitter.avatar.url.isNotEmpty
                          ? CachedNetworkImageProvider(sitter.avatar.url)
                          : null,
                      child: sitter.avatar.url.isEmpty
                          ? Icon(
                              Icons.person,
                              size: 28.sp,
                              color: D667.onTint(context, AppColors.ownerAccent), // 667 — jamais gris
                            )
                          : null,
                    ),
                    ),
                    SizedBox(width: 14.w),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // 657 — un petit chevron dit que le nom s'ouvre.
                          ProfileTap676(
                            key: const ValueKey<String>('booking_detail_name_tap657'),
                            id: sitter.id,
                            role: bookingProviderRole656(booking),
                            name: sitter.name,
                            avatar: sitter.avatar.url,
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Flexible(
                                  child: InterText(
                                    text: sitter.name,
                                    fontSize: 16.sp,
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.textPrimary(context),
                                  ),
                                ),
                                if (sitter.id.trim().isNotEmpty) ...[
                                  SizedBox(width: 2.w),
                                  Icon(
                                    Icons.chevron_right_rounded,
                                    key: const ValueKey<String>('booking_detail_hint657'),
                                    size: 19.sp,
                                    color: AppColors.textSecondary(context),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          if (city != null && city.isNotEmpty) ...[
                            SizedBox(height: 4.h),
                            InterText(
                              text: city,
                              fontSize: 13.sp,
                              fontWeight: FontWeight.w400,
                              color: AppColors.textSecondary(context),
                            ),
                          ],
                          if (phone.isNotEmpty) ...[
                            SizedBox(height: 8.h),
                            Row(
                              children: [
                                Icon(
                                  Icons.phone,
                                  size: 16.sp,
                                  color: AppColors.primaryColor,
                                ),
                                SizedBox(width: 6.w),
                                InterText(
                                  text: maskPhoneNumber(phone),
                                  fontSize: 13.sp,
                                  fontWeight: FontWeight.w500,
                                  color: AppColors.textPrimary(context),
                                ),
                              ],
                            ),
                          ],
                          // v565 (point 38) — étoiles modernes, « Nouveau »
                          // sans avis.
                          SizedBox(height: 8.h),
                          Row(
                            children: [
                              Flexible(
                                child: RatingStars(
                                  rating: sitter.rating,
                                  reviewsCount: sitter.reviewsCount,
                                  size: 15,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        InterText(
                          text: _timeAgo(booking.createdAt),
                          fontSize: 12.sp,
                          fontWeight: FontWeight.w400,
                          color: AppColors.textSecondary(context),
                        ),
                        if (bookingProviderSheetAvailable656(booking))
                          IconButton(
                            key: const ValueKey<String>('booking_detail_more676'),
                            tooltip: 'profil676_more'.tr,
                            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                            alignment: AlignmentDirectional.centerEnd,
                            padding: EdgeInsets.zero,
                            onPressed: () => showBookingProviderSheet656(context, booking),
                            icon: Icon(Icons.more_horiz_rounded, size: 26, color: AppColors.textPrimary(context)),
                          ),
                      ],
                    ),
                  ],
                ),
              ),

              SizedBox(height: 20.h),

              // Pet count, Service type, Date (below Service Provider card)
              Container(
                width: double.infinity,
                padding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 14.h),
                decoration: BoxDecoration(
                  color: AppColors.card(context),
                  borderRadius: BorderRadius.circular(14.r),
                  boxShadow: AppColors.cardShadow(context),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildInfoRow(
                      Icons.pets,
                      'owner_info_pets'.tr,
                      booking.pets.isNotEmpty
                          ? '${booking.pets.length}'
                          : (booking.petName.isNotEmpty
                                ? '1'
                                : 'owner_no_pets'.tr),
                    ),
                    SizedBox(height: 12.h),
                    _buildInfoRow(
                      Icons.calendar_today_outlined,
                      'owner_info_service'.tr,
                      _serviceTypeLabel(booking.serviceType).isNotEmpty
                          ? _serviceTypeLabel(booking.serviceType)
                          : 'owner_no_service_type'.tr,
                    ),
                    // v587 (point 8) — lieu du service recopié de l'annonce.
                    if (serviceLocationDisplay(booking.serviceLocation,
                            meetingPoint: booking.meetingPoint,
                            meetingHidden: booking.meetingPointHidden655)
                        .isNotEmpty) ...[
                      SizedBox(height: 12.h),
                      _buildInfoRow(
                        Icons.home_rounded,
                        'svc587_field'.tr,
                        serviceLocationDisplay(booking.serviceLocation,
                            meetingPoint: booking.meetingPoint,
                            meetingHidden: booking.meetingPointHidden655),
                      ),
                    ],
                    SizedBox(height: 12.h),
                    _buildInfoRow(
                      Icons.access_time,
                      'owner_info_date'.tr,
                      // 663 (G2 + D2 du contrôle de ZOE) — promenade à heure précise : le créneau unique, écrit
                      // comme partout (« Aujourd'hui · 19 h 45–20 h 45 »), avec l'heure de fin.
                      _days666(booking).isNotEmpty
                          ? _days666(booking)
                          : walkSlotOfBooking663(booking).isNotEmpty
                          ? walkSlotOfBooking663(booking)
                          : _formatBookingDate(
                            booking.date,
                            booking.timeSlot,
                            day: booking.serviceDay,
                            dayOnly: booking.dayOnly, allDay: hubAllDayText664(booking),
                          ).trim().isNotEmpty
                          ? _formatBookingDate(booking.date, booking.timeSlot,
                              day: booking.serviceDay, dayOnly: booking.dayOnly, allDay: hubAllDayText664(booking))
                          : 'owner_no_date_available'.tr,
                    ),
                    if (booking.pricing != null ||
                        booking.totalAmount != null) ...[
                      SizedBox(height: 12.h),
                      _buildInfoRow(
                        // 663 (D5 du contrôle de ZOE) — plus de « $ » pour des euros : icône sans symbole de devise.
                        Icons.account_balance_wallet_outlined,
                        'owner_info_total_amount'.tr,
                        // 624 — devise de la réservation et format de la langue (avant : « $72.00 »).
                        CurrencyHelper.format(
                            (booking.pricing?.currency ?? '').isNotEmpty
                                ? booking.pricing!.currency!
                                : 'EUR',
                            booking.pricing?.totalPrice ?? booking.totalAmount ?? 0.0),
                      ),
                    ],
                  ],
                ),
              ),

              SizedBox(height: 24.h),

              // Pets section
              InterText(
                text: 'owner_pets_section'.tr,
                fontSize: 16.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
              ),
              SizedBox(height: 12.h),
              if (booking.pets.isEmpty)
                _buildPetCard(
                  petName: booking.petName,
                  category: '',
                  breed: '',
                  details:
                      // 667 — livres / pouces pour un compte US en anglais (Units657).
                        Units657.petSize(booking.petWeight, booking.petHeight),
                  traits: '',
                  medication: '',
                  imageUrl: '',
                )
              else
                ...booking.pets.map(
                  (pet) => Padding(
                    padding: EdgeInsets.only(bottom: 12.h),
                    child: _buildPetCard(
                      petName: pet.petName,
                      category: pet.category,
                      breed: pet.breed,
                      details: Units657.petSize(pet.weight, pet.height), // 667 — unités US + « cm » qui manquait
                      traits: pet.vaccination.isNotEmpty ? pet.vaccination : '',
                      medication: pet.medicationAllergies.isNotEmpty
                          ? 'owner_pet_needs_medication'.tr.replaceAll(
                              '@medication',
                              pet.medicationAllergies,
                            )
                          : '',
                      imageUrl: pet.avatar.url,
                    ),
                  ),
                ),

              SizedBox(height: 24.h),

              // Note section
              InterText(
                text: 'owner_note_section'.tr,
                fontSize: 16.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
              ),
              SizedBox(height: 12.h),
              Container(
                width: double.infinity,
                padding: EdgeInsets.all(14.w),
                decoration: BoxDecoration(
                  color: AppColors.card(context),
                  borderRadius: BorderRadius.circular(14.r),
                  boxShadow: AppColors.cardShadow(context),
                ),
                child: InterText(
                  text: booking.description.isNotEmpty
                      ? booking.description
                      : 'owner_no_note_provided'.tr,
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w400,
                  color: booking.description.isNotEmpty
                      ? AppColors.textPrimary(context)
                      : AppColors.textSecondary(context),
                ),
              ),

              SizedBox(height: 24.h),

              // Chat with Sitter – show when paid
              if (isPaid && widget.onStartChat != null)
                Padding(
                  padding: EdgeInsets.only(bottom: 20.h),
                  child: Center(
                    child: GestureDetector(
                      onTap: widget.onStartChat,
                      child: Container(
                        width: double.infinity,
                        height: 50.h,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [AppColors.primaryColor, AppColors.primaryColor.withValues(alpha: 0.85)],
                          ),
                          borderRadius: BorderRadius.circular(16.r),
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.primaryColor.withValues(alpha: 0.3),
                              blurRadius: 8,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.chat_outlined,
                              color: AppColors.whiteColor,
                              size: 20.sp,
                            ),
                            SizedBox(width: 8.w),
                            InterText(
                              text: 'owner_chat_with_sitter'.tr,
                              fontSize: 14.sp,
                              fontWeight: FontWeight.w500,
                              color: AppColors.whiteColor,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),

              SizedBox(height: 12.h),

              // Pay / Cancel buttons
              // v16.3h — when the booking is eligible for payment AND the
              // owner still has the ability to cancel, show BOTH buttons
              // side by side (Pay primary, Cancel secondary).
              Builder(builder: (context) {
                final payVisible = isEligibleForPayment && widget.onPay != null;
                final cancelVisible = !isPaid &&
                    (statusLower == 'pending' || statusLower == 'agreed' || statusLower == 'accepted') &&
                    widget.onCancel != null;

                if (!payVisible && !cancelVisible) return const SizedBox.shrink();

                final payButton = Expanded(
                  child: GestureDetector(
                    onTap: widget.onPay,
                    child: Container(
                      height: 50.h,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [AppColors.primaryColor, AppColors.primaryColor.withValues(alpha: 0.85)],
                        ),
                        borderRadius: BorderRadius.circular(16.r),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.primaryColor.withValues(alpha: 0.3),
                            blurRadius: 8,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      alignment: Alignment.center,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.payment,
                            color: AppColors.whiteColor,
                            size: 20.sp,
                          ),
                          SizedBox(width: 8.w),
                          Flexible(
                            child: OneLine657(child: InterText(
                              text: booking.totalAmount != null
                                  // 624 — « Payer 72,00 € » (le modèle portait un « $ » figé).
                                  ? 'owner_pay_with_amount'.tr
                                      .replaceAll('\$@amount', '@amount')
                                      .replaceAll(
                                        '@amount',
                                        CurrencyHelper.format(
                                            (booking.pricing?.currency ?? '').isNotEmpty
                                                ? booking.pricing!.currency!
                                                : 'EUR',
                                            booking.totalAmount!),
                                      )
                                  : 'owner_pay_now'.tr,
                              fontSize: 15.sp,
                              fontWeight: FontWeight.w600,
                              color: AppColors.whiteColor,
                              maxLines: 1,
                            )),
                          ),
                        ],
                      ),
                    ),
                  ),
                );

                final cancelButton = Expanded(
                  child: GestureDetector(
                    onTap: widget.onCancel,
                    child: Container(
                      height: 50.h,
                      decoration: BoxDecoration(
                        // Audit mode sombre — bouton secondaire : le gris clair
                        // en dur formait un pavé lumineux (et son libellé gris
                        // devenait illisible) en thème sombre.
                        color: Theme.of(context).brightness == Brightness.dark
                            ? Colors.white.withValues(alpha: 0.08)
                            : AppColors.paleForRole(),
                        borderRadius: BorderRadius.circular(16.r),
                      ),
                      alignment: Alignment.center,
                      child: OneLine657(child: InterText(
                        text: 'owner_cancel_booking'.tr,
                        fontSize: 15.sp,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textSecondaryStrong(context),
                        maxLines: 1,
                      )),
                    ),
                  ),
                );

                if (payVisible && cancelVisible) {
                  return Row(
                    children: [
                      cancelButton,
                      SizedBox(width: 10.w),
                      payButton,
                    ],
                  );
                }
                if (payVisible) {
                  return Row(children: [payButton]);
                }
                return Row(children: [cancelButton]);
              }),

              // ── 72h free cancellation for paid bookings ──
              if (isPaid && statusLower != 'cancelled' && statusLower != 'completed' && statusLower != 'refunded')
                Padding(
                  padding: EdgeInsets.only(top: 12.h),
                  child: _buildSelfCancelButton(context, booking),
                ),

              // v589 — prestation EN COURS (animal récupéré, pas encore
              // rendu) : suivre la balade / la garde en direct sur la PawMap,
              // avec le tracé. Le serveur envoie le direct du prestataire au
              // propriétaire de la réservation, amis ou non.
              if (isPaid &&
                  statusLower != 'cancelled' &&
                  statusLower != 'refunded' &&
                  _serviceInProgress(_liveBooking ?? booking))
                Padding(
                  padding: EdgeInsets.only(top: 12.h),
                  child: PawSignatureButton(
                    key: const ValueKey<String>('booking_follow_live'),
                    label: (booking.providerRole ?? '').toLowerCase() == 'sitter'
                        ? 'booking589_follow_sitting'.tr
                        : 'booking589_follow_walk'.tr,
                    icon: Icons.podcasts_rounded,
                    color: const Color(0xFFE02F68),
                    onTap: () => _followProviderLive(_liveBooking ?? booking),
                  ),
                ),

              // v23.1.259 — Carte de confirmation de service (owner).
              if (isPaid && statusLower != 'cancelled' && statusLower != 'refunded')
                ServiceConfirmationCard(
                  confirmationStatus: _confirmationStatus,
                  role: 'owner',
                  isPaid: isPaid,
                  busy: _serviceBusy,
                  booking: _liveBooking ?? booking,
                  accent: AppColors.primaryColor,
                  onConfirmPickup: _onOwnerConfirmPickup,
                  onConfirm: _onOwnerConfirm,
                  onDispute: _onOwnerDispute,
                  onReview: _onReview,
                  reviewed: _myReview != null,
                ),

              SizedBox(height: 40.h),
            ],
          ),
        ),
      ),
        ),
    ),
    );
  }

  /// 669 (cas d'Alex) — le code, en haut de la page : c'est ici qu'arrivent la
  /// notification « … demande ton code », la cloche, l'e-mail et le retour du
  /// paiement. Mêmes règles que Réservations (fenêtre de remise, puis garde).
  List<Widget> _handoverCode669(BookingModel live) {
    final String own = (live.handoverCode ?? '').trim();
    final String code = own.isNotEmpty ? own : (widget.booking.handoverCode ?? '').trim();
    if (code.isEmpty) return const <Widget>[];
    final Hub0812Situation s = classifyHub0812(live, isOwner: true).situation;
    // Sans code dans la réponse du serveur, la règle commune ne peut pas dire « à montrer » : on relit la fiche reçue.
    final bool due = s == Hub0812Situation.handoverDue ||
        (own.isEmpty && classifyHub0812(widget.booking, isOwner: true).situation == Hub0812Situation.handoverDue && live.confirmationStatus == 'awaiting_start');
    final bool back = s == Hub0812Situation.inProgress;
    if (!due && !back) return const <Widget>[];
    return <Widget>[
      HandoverCodeTile0812(key: const ValueKey<String>('owner669_code'), code: code, isReturn: !due, booking: live),
      SizedBox(height: 16.h),
    ];
  }

  /// v589 — animal récupéré et pas encore rendu.
  bool _serviceInProgress(BookingModel b) {
    final h = b.handover;
    if (h != null && h.pickedUp && !h.returned) return true;
    return _confirmationStatus == 'in_progress';
  }

  /// v589 — ouvre la PawMap sur le prestataire et le suit (tracé violet).
  Future<void> _followProviderLive(BookingModel b) async {
    final pid = b.sitter.id;
    FriendPosition? fp;
    if (Get.isRegistered<LiveMapService>()) {
      final live = Get.find<LiveMapService>();
      await live.refreshFriendPositions();
      fp = live.friendPositions[pid];
      if (fp == null) {
        for (final v in live.friendPositions.values) {
          if (v.allIds.contains(pid.trim().toLowerCase())) {
            fp = v;
            break;
          }
        }
      }
    }
    if (fp == null || fp.liveState == FriendLiveState.seen) {
      CustomSnackbar.showInfo(
        title: 'booking589_follow_title'.tr,
        message: 'booking589_follow_not_live'.tr,
      );
      return;
    }
    openPawMapOnFriend(PawMapFriendFocus(
      userId: fp.userId,
      role: (b.providerRole ?? 'walker').toLowerCase(),
      name: b.sitter.name,
      avatar: b.sitter.avatar.url,
      lat: fp.latitude,
      lng: fp.longitude,
      live: true,
      online: true,
      personIds: fp.personIds,
    ));
  }

  Widget _buildSelfCancelButton(BuildContext context, BookingModel booking) {
    // v462 — éligibilité 72h AUTORITAIRE (backend) ; plus de re-parsing local
    // fragile (l'ancien DateTime.parse échouait sur « dd/MM/yyyy » → bouton
    // « Confirmer » caché → annulation impossible). Le getter retombe sur un
    // recalcul local robuste si le backend n'a pas (encore) renvoyé le champ.
    final canFreeCancelation = booking.isSelfCancelEligible;
    final hoursUntilStart = booking.hoursUntilStartResolved;

    return Column(
      children: [
        SizedBox(
          width: double.infinity,
          child: GestureDetector(
            onTap: () {
              showDialog(
                context: context,
                barrierColor: D667.veilOf(context), // 667 — voile brun
                builder: (ctx) => AlertDialog(
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16.r),
                  ),
                  title: Row(
                    children: [
                      Icon(
                        canFreeCancelation ? Icons.cancel_outlined : Icons.warning_amber_rounded,
                        color: canFreeCancelation ? AppColors.errorColor : AppColors.amberText,
                        size: 24.sp,
                      ),
                      SizedBox(width: 8.w),
                      Expanded(
                        child: InterText(
                          text: 'cancel_72h_title'.tr,
                          fontSize: 16.sp,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                  content: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      InterText(
                        text: canFreeCancelation
                            ? 'cancel_72h_free_message'.tr
                            : 'cancel_72h_closed_message'.tr,
                        fontSize: 14.sp,
                        color: AppColors.textSecondary(context),
                      ),
                      SizedBox(height: 12.h),
                      Container(
                        padding: EdgeInsets.all(12.w),
                        decoration: BoxDecoration(
                          color: canFreeCancelation
                              ? AppColors.softTint(AppColors.walkerText, 0.12)
                              : AppColors.softTint(AppColors.amberText, 0.14),
                          borderRadius: BorderRadius.circular(8.r),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              Icons.schedule,
                              size: 16.sp,
                              color: canFreeCancelation
                                  ? AppColors.walkerText
                                  : AppColors.amberText,
                            ),
                            SizedBox(width: 8.w),
                            Expanded(
                              child: InterText(
                                text: 'cancel_72h_hours_left'.tr.replaceAll(
                                  '@hours',
                                  hoursUntilStart.toString(),
                                ),
                                fontSize: 12.sp,
                                color: canFreeCancelation
                                    ? AppColors.walkerText
                                    : AppColors.amberText,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.pop(ctx),
                      child: InterText(
                        text: 'common_cancel'.tr,
                        fontSize: 14.sp,
                        color: AppColors.textSecondary(context),
                      ),
                    ),
                    if (canFreeCancelation)
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.errorColor,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(8.r),
                          ),
                        ),
                        onPressed: () async {
                          Navigator.pop(ctx);
                          final controller = Get.find<BookingsController>();
                          await controller.selfCancelBooking(bookingId: booking.id);
                          if (mounted) await _reloadDetail(); // 668 — « Annulée », plus « Payée »
                        },
                        child: InterText(
                          text: 'cancel_72h_confirm'.tr,
                          fontSize: 14.sp,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                        ),
                      ),
                  ],
                ),
              );
            },
            // 667 (essai iPhone, bouton rouge VIDE) — le fond était passé au
            // rouge plein alors que l'icône et le libellé restaient rouges :
            // rouge sur rouge, invisible. Rouge foncé plein, texte et icône
            // BLANCS (contraste 5,6), et le geste écrit : « Annuler la
            // réservation » (la ligne dessous dit si c'est gratuit).
            child: Container(
              key: const ValueKey<String>('owner667_cancel_button'),
              constraints: BoxConstraints(minHeight: 48.h),
              padding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 10.h),
              decoration: BoxDecoration(
                color: kDanger667,
                borderRadius: BorderRadius.circular(24.r),
              ),
              alignment: Alignment.center,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.event_busy_rounded, color: Colors.white, size: 18.sp),
                  SizedBox(width: 8.w),
                  Flexible(
                    child: InterText(
                      text: 'owner_cancel_booking'.tr,
                      fontSize: 14.sp,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                      textAlign: TextAlign.center,
                      maxLines: 2,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        SizedBox(height: 6.h),
        InterText(
          text: canFreeCancelation
              ? 'cancel_72h_free_hint'.tr
              : 'cancel_72h_closed_hint'.tr,
          fontSize: 11.sp,
          color: AppColors.textSecondary(context),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildInfoRow(IconData icon, String label, String value) {
    final noPetsText = 'owner_no_pets'.tr;
    final isPlaceholder =
        (value.toLowerCase().contains('no ') ||
            value.startsWith('owner_no_')) &&
        value != noPetsText;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 36.w,
          height: 36.w,
          decoration: BoxDecoration(
            color: AppColors.softTint(AppColors.primaryColor, 0.1),
            borderRadius: BorderRadius.circular(10.r),
          ),
          child: Icon(icon, size: 18.sp, color: AppColors.primaryColor),
        ),
        SizedBox(width: 10.w),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InterText(
                text: label671(label).trimRight(),
                fontSize: 13.sp,
                fontWeight: FontWeight.w500,
                color: AppColors.textSecondary(context),
              ),
              SizedBox(height: 2.h),
              InterText(
                text: value,
                fontSize: 14.sp,
                fontWeight: FontWeight.w500,
                color: isPlaceholder
                    ? D667.soft(context) // 667 — brun discret, jamais gris
                    : AppColors.textPrimary(context),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildPetCard({
    required String petName,
    required String category,
    required String breed,
    required String details,
    required String traits,
    required String medication,
    required String imageUrl,
  }) {
    // 656 — espèce traduite (« Chien », plus « dog ») et même séparateur que
    // la liste des réservations.
    final typeBreed = uniqueLabels656(<String>[
      if (category.trim().isNotEmpty) petSpeciesLabel655(category),
      breed,
    ]).join(' · ');
    final context = this.context;
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(16.r),
        boxShadow: AppColors.cardShadow(context),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CircleAvatar(onBackgroundImageError: (imageUrl.isNotEmpty) ? netImageOnError620 : null, 
            radius: 32.r,
            backgroundColor: D667.slot(context, AppColors.ownerAccent), // 667 — jamais gris
            backgroundImage: imageUrl.isNotEmpty
                ? CachedNetworkImageProvider(imageUrl)
                : null,
            child: imageUrl.isEmpty
                ? Icon(Icons.pets, size: 32.sp, color: D667.onTint(context, AppColors.ownerAccent))
                : null,
          ),
          SizedBox(width: 14.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                InterText(
                  text: petName,
                  fontSize: 16.sp,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textPrimary(context),
                ),
                if (typeBreed.isNotEmpty) ...[
                  SizedBox(height: 4.h),
                  InterText(
                    text: typeBreed,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w400,
                    color: AppColors.textSecondary(context),
                  ),
                ],
                if (details.isNotEmpty) ...[
                  SizedBox(height: 4.h),
                  InterText(
                    text: details,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w400,
                    color: AppColors.textSecondary(context),
                  ),
                ],
                if (traits.isNotEmpty) ...[
                  SizedBox(height: 4.h),
                  InterText(
                    text: traits,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w400,
                    color: AppColors.textSecondary(context),
                  ),
                ],
                if (medication.isNotEmpty) ...[
                  SizedBox(height: 4.h),
                  InterText(
                    text: medication,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w500,
                    color: AppColors.ownerText,
                  ),
                ],
              ],
            ),
          ),
          Icon(
            Icons.arrow_forward_ios,
            size: 14.sp,
            color: D667.soft(context), // 667 — jamais gris
          ),
        ],
      ),
    );
  }

  // v22.4 — Bug B2 : remplace _buildStatusChip par 2 badges distincts.
  Widget _buildStatusBadgesRow(BookingModel booking) {
    final statusLower = booking.status.toLowerCase();
    final paymentStatusLower = booking.paymentStatus?.toLowerCase() ?? '';

    final List<Widget> badges = [
      _statusBadge(
        label: ownerBookingStatusLabel663(statusLower),
        color: _bookingStatusColor(statusLower),
        icon: _bookingStatusIcon(statusLower),
      ),
    ];
    // 663 (D5) — « Payée » + « Payé » côte à côte disaient deux fois la même chose : un seul badge.
    if (paymentStatusLower.isNotEmpty && !ownerBookingBadgesSame663(statusLower, paymentStatusLower)) {
      badges.add(
        _statusBadge(
          label: _paymentStatusLabel(paymentStatusLower),
          color: _paymentStatusColor(paymentStatusLower),
          icon: _paymentStatusIcon(paymentStatusLower),
        ),
      );
    }
    return Wrap(spacing: 8.w, runSpacing: 8.h, children: badges);
  }

  Widget _statusBadge({required String label, required Color color, required IconData icon}) {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 6.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(color, 0.1),
        borderRadius: BorderRadius.circular(20.r),
        border: Border.all(color: color, width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14.sp, color: color),
          SizedBox(width: 6.w),
          PoppinsText(text: label, fontSize: 12.sp, fontWeight: FontWeight.w600, color: color),
        ],
      ),
    );
  }

  Color _bookingStatusColor(String s) {
    switch (s) {
      case 'pending': return AppColors.amberText;
      case 'accepted':
      case 'agreed': return AppColors.primaryColor;
      case 'rejected':
      case 'cancelled':
      case 'payment_failed': return AppColors.errorColor; // 663 (D5)
      case 'refunded': return const Color(0xFF0F3083); // 663 (D5) — comme le badge de paiement
      case 'paid': // 663 (D5)
      case 'completed': return AppColors.walkerText;
      default: return AppColors.primaryColor;
    }
  }

  IconData _bookingStatusIcon(String s) {
    switch (s) {
      case 'pending': return Icons.hourglass_empty;
      case 'accepted': return Icons.check_circle;
      case 'agreed': return Icons.verified;
      case 'rejected': return Icons.block;
      case 'cancelled': return Icons.cancel;
      case 'completed': return Icons.task_alt;
      case 'paid': return Icons.check_circle_outline; // 663 (D5)
      case 'payment_failed': return Icons.error_outline; // 663 (D5)
      case 'refunded': return Icons.replay; // 663 (D5)
      default: return Icons.info_outline;
    }
  }

  String _paymentStatusLabel(String s) {
    // v23.1 part 244 — i18n (Daniel audit deep).
    switch (s) {
      case 'paid': return 'payment_status_paid'.tr;
      case 'pending': return 'payment_status_pending'.tr;
      case 'failed': return 'payment_status_failed'.tr;
      case 'refunded': return 'payment_status_refunded'.tr;
      default: return s.isEmpty ? '—' : '${s[0].toUpperCase()}${s.substring(1)}';
    }
  }

  Color _paymentStatusColor(String s) {
    switch (s) {
      case 'paid': return AppColors.walkerText;
      case 'pending': return AppColors.amberText;
      case 'failed': return AppColors.errorColor;
      case 'refunded': return const Color(0xFF0F3083);
      default: return const Color(0xFF6B3A26); // 667 — brun discret, jamais gris
    }
  }

  IconData _paymentStatusIcon(String s) {
    switch (s) {
      case 'paid': return Icons.check_circle_outline;
      case 'pending': return Icons.hourglass_empty;
      case 'failed': return Icons.error_outline;
      case 'refunded': return Icons.replay;
      default: return Icons.payment;
    }
  }
}


/// 663 (D5 du contrôle de ZOE) — libellé du badge d'état de « Détails de la réservation ». Avant, l'état `paid`
/// n'avait pas de cas : le badge affichait le mot brut du serveur (« Paid ») dans toutes les langues. Tous les états
/// du serveur sont traduits (9 langues) ; un état inconnu donne un tiret, jamais un mot anglais brut.
String ownerBookingStatusLabel663(String status) {
  switch (status.toLowerCase().trim()) {
    case 'pending':
      return 'booking_status_pending'.tr;
    case 'accepted':
      return 'booking_status_accepted'.tr;
    case 'agreed':
      return 'booking_status_agreed'.tr;
    case 'rejected':
      return 'booking_status_rejected'.tr;
    case 'cancelled':
      return 'booking_status_cancelled'.tr;
    case 'completed':
      return 'booking_status_completed'.tr;
    case 'paid':
      return 'aff663_bk_paid'.tr;
    case 'payment_failed':
      return 'aff663_bk_payment_failed'.tr;
    case 'refunded':
      return 'aff663_bk_refunded'.tr;
    default:
      return '—';
  }
}

/// 663 (D5) — l'état de la réservation et celui du paiement disent-ils la même chose ? (un seul badge alors)
bool ownerBookingBadgesSame663(String status, String paymentStatus) {
  final String s = status.toLowerCase().trim();
  final String p = paymentStatus.toLowerCase().trim();
  return (s == 'paid' && p == 'paid') ||
      (s == 'refunded' && (p == 'refunded' || p == 'refund')) ||
      (s == 'payment_failed' && p == 'failed');
}

/// 667 — rouge des boutons destructifs pleins : texte blanc lisible (5,6:1).
const Color kDanger667 = Color(0xFFC62828);
