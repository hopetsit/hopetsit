import 'dart:async';

import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show hubAllDayText664;
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:hopetsit/views/booking/handover/return_status667.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaDetailBar667;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/utils/units657.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/unique_labels656.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart' show hubWhenLines664;
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/service_location587.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/cancel_72h_sheet.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/service_tracking_helper.dart';
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/string_utils.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/widgets/service_confirmation_card.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Detail screen for a booking request (sitter view).
/// Shows: Requests (client card), Pets, Note, Accept/Decline.
class SitterBookingDetailScreen extends StatefulWidget {
  final BookingModel booking;
  final Future<void> Function()? onAccept;
  final VoidCallback? onReject;
  final VoidCallback? onStartChat;

  const SitterBookingDetailScreen({
    super.key,
    required this.booking,
    this.onAccept,
    this.onReject,
    this.onStartChat,
  });

  @override
  State<SitterBookingDetailScreen> createState() =>
      _SitterBookingDetailScreenState();
}

class _SitterBookingDetailScreenState extends State<SitterBookingDetailScreen> {
  bool _isAccepting = false;
  // v23.1.259 — flux de confirmation côté provider (start/complete).
  late String _confirmationStatus = widget.booking.confirmationStatus;
  bool _serviceBusy = false;
  // v565 (point 24) — détail vivant (`GET /bookings/:id` : handover +
  // timeline) et couleur du rôle courant (sitter bleu / walker vert).
  BookingModel? _liveBooking;
  late final String _providerRole667 =
      (GetStorage().read<String>(StorageKeys.userRole) ?? 'sitter') == 'walker' ? 'walker' : 'sitter';
  late final Color _providerAccent =
      _providerRole667 == 'walker'
      ? const Color(0xFF078A3C)
      : const Color(0xFF2B6AFD);

  @override
  void initState() {
    super.initState();
    _reloadDetail();
  }

  Future<void> _reloadDetail() async {
    try {
      final b = await Get.find<SitterRepository>().getBookingDetail(
        widget.booking.id,
      );
      if (!mounted || b == null) return;
      setState(() {
        _liveBooking = b;
        if (b.confirmationStatus.isNotEmpty) {
          _confirmationStatus = b.confirmationStatus;
        }
      });
    } catch (e, st) {
      AppLog655.warn(
        'LOAD_FAILED',
        screen: 'sitter_booking_detail_screen',
        error: e,
        stack: st,
      );
      // Silencieux : la fiche reçue reste affichée.
    }
  }

  Future<void> _onProviderStart() async {
    // v532 — preuve de remise : photo de l'animal + code a 4 chiffres
    // dicte par le proprietaire. Annuler la feuille annule l'action.
    // v565 — photo facultative + position GPS (lat/lng) envoyée avec la preuve.
    final proof = await HandoverActionSheet.show(
      isPickup: true,
      accent: _providerAccent,
      booking: _liveBooking ?? widget.booking, // 667 — carte de l'animal, prénoms
      role: _providerRole667,
      // 08/12 — envoi fait par la feuille (un seul envoi, erreur sous le champ).
      onSubmit: (proof) => Get.find<SitterRepository>().startService(
        bookingId: widget.booking.id,
        photo: proof.photo,
        code: proof.code,
        lat: proof.lat,
        lng: proof.lng,
      ),
    );
    if (proof == null) return;
    setState(() => _serviceBusy = true);
    try {
      // v534 — le suivi en direct demarre AVEC la prestation. Sans ca, le
      // proprietaire ne voyait qu un point fige : il fallait que le
      // prestataire pense a activer l interrupteur de la PawMap.
      await ServiceTrackingHelper.startForService();
      if (!mounted) return;
      setState(() => _confirmationStatus = 'in_progress');
      CustomSnackbar.showSuccess(
        title: 'service_started_snack_title'.tr,
        message: 'service_started_snack_msg'.tr,
      );
      await _reloadDetail();
    } catch (e) {
      if (!mounted) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: handoverErrorText0812(e),
      );
    } finally {
      if (mounted) setState(() => _serviceBusy = false);
    }
  }

  Future<void> _onProviderComplete() async {
    // v532 — preuve de restitution : photo de l'animal rendu.
    final proof = await HandoverActionSheet.show(
      isPickup: false,
      accent: _providerAccent,
      booking: _liveBooking ?? widget.booking, // 667 — carte de l'animal, prénoms
      role: _providerRole667,
      // 08/12 — envoi fait par la feuille (un seul envoi, erreur sous le champ).
      onSubmit: (proof) => Get.find<SitterRepository>().completeService(
        bookingId: widget.booking.id,
        photo: proof.photo,
        code: proof.code,
        lat: proof.lat,
        lng: proof.lng,
      ),
    );
    if (proof == null) return;
    setState(() => _serviceBusy = true);
    try {
      // v534 — fin de prestation : on coupe la diffusion de position.
      await ServiceTrackingHelper.stopForService();
      if (!mounted) return;
      setState(() => _confirmationStatus = 'awaiting_confirmation');
      await _reloadDetail();
      await BookingActions0812.reload(_providerRole667);
      // 667 — l'écran « Attente » dit ce qui reste à faire et quand part le
      // versement (remplace le petit bandeau).
      unawaited(openReturnStatus667(_liveBooking ?? widget.booking, role: _providerRole667));
    } catch (e) {
      if (!mounted) return;
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: handoverErrorText0812(e),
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
        return 'sitter_time_just_now'.tr;
      }
      if (diff.inMinutes < 60) {
        return 'sitter_time_mins_ago'.tr.replaceAll(
          '@minutes',
          diff.inMinutes.toString(),
        );
      }
      if (diff.inHours < 24) {
        return 'sitter_time_hours_ago'.tr.replaceAll(
          '@hours',
          diff.inHours.toString(),
        );
      }
      if (diff.inDays < 7) {
        return 'sitter_time_days_ago'.tr.replaceAll(
          '@days',
          diff.inDays.toString(),
        );
      }
      return 'sitter_time_days_ago'.tr.replaceAll(
        '@days',
        diff.inDays.toString(),
      );
    } catch (_) {
      return '';
    }
  }

  /// 663 (FINITIONS, vu par BOB après l'appui sur un push) — la réservation porte une VRAIE heure : son créneau
  /// (« Aujourd'hui, samedi 12 décembre · 18 h 25–19 h 25 · 1 h »), le même texte que le formulaire, la PawMap et
  /// le push. Avant : « sam. 12 déc. 2026, Horaire flexible ». '' sans vraie heure ou sur 24 h et plus (les gardes
  /// gardent leur date).
  String _slot663(BookingModel b) {
    final raw = b.date.trim();
    final start = DateTime.tryParse(raw);
    // 669 (ZOE) — réservation directe : `date` est le JOUR seul (minuit UTC) et l'heure est dans le créneau. « 1 h–2 h »
    // s'affichait pour un rendez-vous à 10 h. Même calcul que la liste Réservations, à l'heure du lieu.
    if (start != null && ServiceDay650.isMidnightUtc(start)) {
      if (b.isDayOnly661 || BookingModel.slotTime0812(b.timeSlot) == null) return '';
      final w = hubWhenLines664(b);
      return <String>[w.day, w.time].where((String x) => x.isNotEmpty).join(' · ');
    }
    final end = DateTime.tryParse((b.endDate ?? '').trim());
    if (!slotHasRealHour663(startDate: start, endDate: end, dayOnly: b.dayOnly, rawStart: raw)) return '';
    final walk = (b.duration != null && b.duration! > 0) ? b.duration : null;
    final stop = walk != null ? start!.add(Duration(minutes: walk)) : end;
    if (stop != null && stop.difference(start!).inMinutes >= 24 * 60) return '';
    return slotOfPost663(
      startDate: start,
      endDate: end,
      walkDurationMinutes: walk,
      dayOnly: false,
      lang: Get.locale?.languageCode ?? 'fr',
    );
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

  String _formatBookingDate(
    String? dateIso,
    String? rawTimeSlot, {
    String? day,
    bool? dayOnly,
    String? allDay,
  }) {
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
        return 'sitter_service_long_term_care'.tr;
      case 'dog_walking':
        return 'sitter_service_dog_walking'.tr;
      case 'overnight_stay':
        return 'sitter_service_overnight_stay'.tr;
      case 'home_visit':
        return 'sitter_service_home_visit'.tr;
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
    final BookingModel live668 =
        (_liveBooking?.status ?? '').isNotEmpty ? _liveBooking! : booking; // 668 — l'état du serveur dès qu'il est lu
    final owner = booking.owner;
    final location = owner.address; // 670 — sans adresse, la LANGUE (« fr ») s'affichait à la place du lieu
    final phone = owner.mobile;

    // 667 (Daniel 15/12 : « dans le même design ») — page crème à pattes
    // (Scope667), barre du haut crème avec bouton rond de retour, titre Poppins.
    return Scope667(
      child: Scaffold(
      backgroundColor: D667.page(context),
      appBar: ResaDetailBar667(
        title: 'sitter_request_details_title'.tr,
        accent: _providerAccent,
      ),
      body: HomeBackdrop667(
        accent: _providerAccent,
        child: SafeArea(
          child: SingleChildScrollView(
            // v585 (lot D) — Samsung : SafeArea ne protège pas le bas → complément.
            padding: EdgeInsets.fromLTRB(
              20.w,
              0,
              20.w,
              appBottomInsetInsideSafeArea(context),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(height: 16.h),

                // Status chip
                _buildStatusChip(live668),
                SizedBox(height: 16.h),

                // Requests section – client card
                InterText(
                  text: 'role_owner'.tr, // 671 — au-dessus du propriétaire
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
                      ProfileTap676(
                        key: const ValueKey<String>('detail676_owner_face'), // 676 (point 8)
                        id: owner.id,
                        role: 'owner',
                        name: owner.name,
                        avatar: owner.avatar.url,
                        child: CircleAvatar(
                        onBackgroundImageError: (owner.avatar.url.isNotEmpty)
                            ? netImageOnError620
                            : null,
                        radius: 28.r,
                        backgroundColor: AppColors.softTint(_providerAccent, 0.12), // 663 — zéro gris, profil actif
                        backgroundImage: owner.avatar.url.isNotEmpty
                            ? CachedNetworkImageProvider(owner.avatar.url)
                            : null,
                        child: owner.avatar.url.isEmpty
                            ? Icon(
                                Icons.person,
                                size: 28.sp,
                                color: _providerAccent,
                              )
                            : null,
                      )),
                      SizedBox(width: 14.w),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            ProfileTap676(
                              key: const ValueKey<String>('detail676_owner_name'),
                              id: owner.id,
                              role: 'owner',
                              name: owner.name,
                              avatar: owner.avatar.url,
                              child: InterText(
                                text: owner.name,
                                fontSize: 16.sp,
                                fontWeight: FontWeight.w600,
                                color: AppColors.textPrimary(context),
                              ),
                            ),
                            if (location.isNotEmpty) ...[
                              SizedBox(height: 4.h),
                              InterText(
                                text: location,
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
                                    color: AppColors.accentOn(context, _providerAccent),
                                  ),
                                  SizedBox(width: 6.w),
                                  InterText(
                                    // 671 (ZOE) — réservation payée : le numéro est donné (rendez-vous) ; avant, il reste masqué.
                                    text: (booking.paymentStatus ?? '').toLowerCase() == 'paid' ? phone : maskPhoneNumber(phone),
                                    fontSize: 13.sp,
                                    fontWeight: FontWeight.w500,
                                    color: AppColors.textPrimary(context),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                      InterText(
                        text: _timeAgo(booking.createdAt),
                        fontSize: 12.sp,
                        fontWeight: FontWeight.w400,
                        color: AppColors.textSecondary(context),
                      ),
                    ],
                  ),
                ),

                SizedBox(height: 20.h),

                // Pet count, Service type, Date (below Requests card)
                Container(
                  width: double.infinity,
                  padding: EdgeInsets.symmetric(
                    horizontal: 16.w,
                    vertical: 14.h,
                  ),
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
                        'sitter_info_pets'.tr,
                        booking.pets.isNotEmpty
                            ? '${booking.pets.length}'
                            : (booking.petName.isNotEmpty
                                  ? '1'
                                  : 'sitter_no_pets'.tr),
                      ),
                      SizedBox(height: 12.h),
                      _buildInfoRow(
                        Icons.calendar_today_outlined,
                        'sitter_info_service'.tr,
                        _serviceTypeLabel(booking.serviceType).isNotEmpty
                            ? _serviceTypeLabel(booking.serviceType)
                            : 'sitter_no_service_type'.tr,
                      ),
                      // v587 (point 8) — lieu du service recopié de l'annonce.
                      if (serviceLocationDisplay(
                        booking.serviceLocation,
                        meetingPoint: booking.meetingPoint,
                        meetingHidden: booking.meetingPointHidden655,
                      ).isNotEmpty) ...[
                        SizedBox(height: 12.h),
                        _buildInfoRow(
                          Icons.home_rounded,
                          'svc587_field'.tr,
                          serviceLocationDisplay(
                            booking.serviceLocation,
                            meetingPoint: booking.meetingPoint,
                            meetingHidden: booking.meetingPointHidden655,
                          ),
                        ),
                      ],
                      SizedBox(height: 12.h),
                      _buildInfoRow(
                        Icons.access_time,
                        'sitter_info_date'.tr,
                        _days666(booking).isNotEmpty
                            ? _days666(booking)
                            : _slot663(booking).isNotEmpty
                            ? _slot663(booking)
                            : _formatBookingDate(
                              booking.date,
                              booking.timeSlot,
                              day: booking.serviceDay,
                              dayOnly: booking.dayOnly, allDay: hubAllDayText664(booking),
                            ).trim().isNotEmpty
                            ? _formatBookingDate(
                                booking.date,
                                booking.timeSlot,
                                day: booking.serviceDay,
                                dayOnly: booking.dayOnly, allDay: hubAllDayText664(booking),
                              )
                            : 'sitter_no_date_available'.tr,
                      ),
                    ],
                  ),
                ),

                SizedBox(height: 24.h),

                // Pets section
                InterText(
                  text: 'sitter_pets_section'.tr,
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
                        traits: pet.vaccination.isNotEmpty
                            ? pet.vaccination
                            : '',
                        medication: pet.medicationAllergies.isNotEmpty
                            ? 'Needs medication / ${pet.medicationAllergies}'
                            : '',
                        imageUrl: pet.avatar.url,
                      ),
                    ),
                  ),

                SizedBox(height: 24.h),

                // Note section
                InterText(
                  text: 'sitter_note_section'.tr,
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
                        : 'sitter_no_note_provided'.tr,
                    fontSize: 14.sp,
                    fontWeight: FontWeight.w400,
                    color: booking.description.isNotEmpty
                        ? AppColors.textPrimary(context)
                        : AppColors.textSecondary(context),
                  ),
                ),

                SizedBox(height: 24.h),

                // Chat with Owner – same as card: show when paid
                // v569 — habillage du kit commun (ActionPillButton) : même
                // callback, même condition, coins 14 et hauteur tactile 48.
                if (widget.onStartChat != null)
                  Padding(
                    padding: EdgeInsets.only(bottom: 20.h),
                    child: ActionPillButton(
                      label: 'sitter_chat_with_owner'.tr,
                      icon: Icons.chat_outlined,
                      tone: _providerAccent,
                      expand: true,
                      onPressed: widget.onStartChat,
                    ),
                  ),

                SizedBox(height: 12.h),

                // Accept / Decline – same as card: show row only when pending; when pending show Accept only (Decline only for paid)
                if (booking.status == 'pending')
                  Row(
                    children: [
                      Expanded(
                        child: ActionPillButton(
                          label: 'sitter_accept'.tr,
                          icon: Icons.check_rounded,
                          tone: _providerAccent,
                          expand: true,
                          haptic: true,
                          busy: _isAccepting,
                          onPressed: () async {
                            if (widget.onAccept == null) return;
                            setState(() => _isAccepting = true);
                            try {
                              await widget.onAccept!();
                            } finally {
                              if (mounted) {
                                setState(() => _isAccepting = false);
                              }
                            }
                          },
                        ),
                      ),
                      // Decline: same as card – show only when not pending (API allows cancellation only for paid)
                      if (booking.status != 'pending') ...[
                        SizedBox(width: 12.w),
                        Expanded(
                          child: ActionPillButton(
                            label: 'sitter_decline'.tr,
                            icon: Icons.close_rounded,
                            tone: ActionTone.danger,
                            kind: ActionPillKind.danger,
                            expand: true,
                            haptic: true,
                            onPressed: widget.onReject,
                          ),
                        ),
                      ],
                    ],
                  ),

                // ── 72h free cancellation for paid bookings (sitter) ──
                if (live668.paymentStatus?.toLowerCase() == 'paid' &&
                    live668.status.toLowerCase() != 'cancelled' &&
                    live668.status.toLowerCase() != 'completed' &&
                    live668.status.toLowerCase() != 'refunded')
                  Padding(
                    padding: EdgeInsets.only(top: 12.h),
                    child: _buildSelfCancelButton(context, booking),
                  ),

                // v23.1.259 — Carte de confirmation de service (provider).
                if (live668.paymentStatus?.toLowerCase() == 'paid' &&
                    live668.status.toLowerCase() != 'cancelled' &&
                    live668.status.toLowerCase() != 'refunded')
                  ServiceConfirmationCard(
                    // Écran provider (sitter OU walker) ; la carte ne distingue
                    // que provider vs owner → 'sitter' suffit pour _isProvider.
                    confirmationStatus: _confirmationStatus,
                    role: 'sitter',
                    isPaid: true,
                    busy: _serviceBusy,
                    booking: _liveBooking ?? booking,
                    accent: _providerAccent,
                    onStart: _onProviderStart,
                    onComplete: _onProviderComplete,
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

  Widget _buildSelfCancelButton(BuildContext context, BookingModel booking) {
    // v462 — éligibilité 72h AUTORITAIRE (backend), avec filet local robuste.
    // Évite l'ancien DateTime.parse fragile (échouait sur « dd/MM/yyyy »).
    final canFreeCancel = booking.isSelfCancelEligible;

    return Column(
      children: [
        // v569 — bouton destructif du kit commun : rouge texte, coins 14.
        ActionPillButton(
          label: canFreeCancel
              ? 'cancel_72h_free_button'.tr
              : 'cancel_72h_not_free_button'.tr,
          icon: Icons.event_busy_rounded,
          tone: ActionTone.danger,
          kind: ActionPillKind.danger,
          expand: true,
          onPressed: () {
            // v569 — feuille moderne commune (widgets/cancel_72h_sheet.dart).
            showCancel72hSheet(canFree: canFreeCancel).then((ok) {
              if (ok && canFreeCancel) {
                unawaited(Get.find<SitterBookingsController>()
                    .selfCancelBooking(bookingId: booking.id)
                    .then((_) async {
                  if (mounted) await _reloadDetail(); // 668
                }));
              }
            });
          },
        ),
        SizedBox(height: 6.h),
        InterText(
          text: canFreeCancel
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
    final noPetsText = 'sitter_no_pets'.tr;
    final isPlaceholder =
        (value.startsWith('sitter_no_'.tr.substring(0, 7)) ||
            value.toLowerCase().contains('no ')) &&
        value != noPetsText;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 36.w,
          height: 36.w,
          decoration: BoxDecoration(
            // 663 (FINITIONS) — couleur du profil actif (promeneur vert, gardien bleu), plus l'orange du propriétaire.
            color: AppColors.softTint(_providerAccent, 0.1),
            borderRadius: BorderRadius.circular(10.r),
          ),
          child: Icon(icon, size: 18.sp, color: AppColors.accentOn(context, _providerAccent)),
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
                    ? AppColors.textTertiary(context)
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
    final context = this.context;
    // 656 — espèce traduite (« Chien », plus « dog ») et même séparateur que
    // la liste des réservations.
    final typeBreed = uniqueLabels656(<String>[
      if (category.trim().isNotEmpty) petSpeciesLabel655(category),
      breed,
    ]).join(' · ');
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
          CircleAvatar(
            onBackgroundImageError: (imageUrl.isNotEmpty)
                ? netImageOnError620
                : null,
            radius: 32.r,
            backgroundColor: AppColors.softTint(_providerAccent, 0.12), // 663 — zéro gris, profil actif
            backgroundImage: imageUrl.isNotEmpty
                ? CachedNetworkImageProvider(imageUrl)
                : null,
            child: imageUrl.isEmpty
                ? Icon(Icons.pets, size: 32.sp, color: _providerAccent)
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
                    color: AppColors.accentOn(context, _providerAccent),
                  ),
                ],
              ],
            ),
          ),
          Icon(
            Icons.arrow_forward_ios,
            size: 14.sp,
            color: AppColors.textTertiary(context),
          ),
        ],
      ),
    );
  }

  Widget _buildStatusChip(BookingModel booking) {
    final statusLower = booking.status.toLowerCase();
    final paymentStatusLower = booking.paymentStatus?.toLowerCase();

    Color backgroundColor;
    Color textColor;
    IconData icon;
    String displayText;

    // Determine the primary status to display (booking + payment)
    String primaryStatus;
    if (paymentStatusLower == 'paid') {
      primaryStatus = 'paid';
    } else if (paymentStatusLower == 'pending' && statusLower == 'agreed') {
      primaryStatus = 'payment_pending';
    } else if (paymentStatusLower == 'failed') {
      primaryStatus = 'payment_failed';
    } else {
      primaryStatus = statusLower;
    }

    switch (primaryStatus) {
      case 'pending':
        backgroundColor = AppColors.softTint(AppColors.amberText, 0.14);
        textColor = AppColors.amberText;
        icon = Icons.pending;
        displayText = 'status_pending_label'.tr;
        break;
      case 'agreed':
        backgroundColor = AppColors.softTint(_providerAccent, 0.12);
        textColor = _providerAccent;
        icon = Icons.check_circle;
        displayText = 'status_agreed_label'.tr;
        break;
      case 'paid':
        backgroundColor = AppColors.softTint(AppColors.walkerText, 0.12);
        textColor = AppColors.walkerText;
        icon = Icons.check_circle_outline;
        displayText = 'status_paid_label'.tr;
        break;
      case 'payment_pending':
        backgroundColor = AppColors.softTint(AppColors.amberText, 0.14);
        textColor = AppColors.amberText;
        icon = Icons.hourglass_empty;
        displayText = 'status_payment_pending_label'.tr;
        break;
      case 'payment_failed':
        backgroundColor = AppColors.softTint(AppColors.errorColor, 0.12);
        textColor = AppColors.errorColor;
        icon = Icons.error_outline;
        displayText = 'status_payment_failed_label'.tr;
        break;
      case 'cancelled':
        backgroundColor = AppColors.softTint(AppColors.errorColor, 0.12);
        textColor = AppColors.errorColor;
        icon = Icons.cancel;
        displayText = 'status_cancelled_label'.tr;
        break;
      default:
        backgroundColor = AppColors.softTint(_providerAccent, 0.12);
        textColor = _providerAccent;
        icon = Icons.info;
        displayText = statusLower.tr;
    }

    // v573 — le libellé était de l'ANGLAIS EN DUR préfixé « Status: »
    // (« Status: PAYMENT PENDING ») sur les 9 langues. Il passe par les clés
    // `status_*_label` déjà traduites (celles du kit Réservations) et le
    // préfixe disparaît : la pastille se lit seule.
    // La teinte du texte est éclaircie en mode sombre (`accentOn`) — le vert
    // et l'orange saturés étaient illisibles sur le fond #242424.
    final Color fg = AppColors.accentOn(context, textColor);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 8.h),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: fg.withValues(alpha: 0.45), width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 15.sp, color: fg),
          SizedBox(width: 7.w),
          Flexible(
            child: InterText(
              text: displayText,
              fontSize: 13.sp,
              fontWeight: FontWeight.w700,
              color: fg,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}
