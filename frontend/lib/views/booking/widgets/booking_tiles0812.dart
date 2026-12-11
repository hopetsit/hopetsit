// 08/12 (lot A, §6) — tuiles qui quittent la carte de la liste pour la fiche
// de réservation : le code de remise du propriétaire et l'invitation à noter.
// Mêmes textes, mêmes appels qu'avant (anciennes classes privées de
// `owner_bookings_screen.dart`), rendues publiques pour la fiche.
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/status0912.dart';

/// Invitation à noter (propriétaire, service terminé). Au montage, vérifie si
/// une note existe déjà (getMyReview) : étoiles à taper, ou « Déjà noté ».
class ReviewPromptTile0812 extends StatefulWidget {
  final BookingModel booking;
  const ReviewPromptTile0812({super.key, required this.booking});

  @override
  State<ReviewPromptTile0812> createState() => _ReviewPromptTile0812State();
}

class _ReviewPromptTile0812State extends State<ReviewPromptTile0812> {
  Map<String, dynamic>? _existing;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await Get.find<OwnerRepository>()
          .getMyReview(bookingId: widget.booking.id);
      if (mounted) {
        setState(() {
          _existing = r;
          _loading = false;
        });
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'booking_fiche', error: e, stack: st);
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _open(int rating) async {
    await BookingActions0812.openReview(widget.booking, rating: rating);
    if (mounted) _load();
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const SizedBox.shrink();
    return _existing != null ? _alreadyRated(context) : _starPrompt(context);
  }

  Widget _alreadyRated(BuildContext context) {
    final rating = ((_existing!['rating'] as num?) ?? 0).round();
    // 662 (ZOE 11/12) — encart d'avis au ton du profil (plus de vert ni de
    // rose saturé) : pâle du profil, filet et texte foncés du profil.
    final Color green = AppColors.activeRoleAccent();
    return GestureDetector(
      key: const ValueKey<String>('bh0812_review_done'),
      behavior: HitTestBehavior.opaque,
      onTap: () => _open(0),
      child: Container(
        padding: EdgeInsets.all(14.w),
        decoration: BoxDecoration(
          color: G662.quiet(context, accent: green),
          borderRadius: BorderRadius.circular(14.r),
          border: Border.all(color: G662.line(context, accent: green)),
        ),
        child: Row(
          children: <Widget>[
            Icon(Icons.check_circle_rounded,
                color: G662.deep(context, accent: green), size: 20.sp),
            SizedBox(width: 8.w),
            ...List.generate(
              5,
              (i) => Icon(
                i < rating ? Icons.star_rounded : Icons.star_border_rounded,
                color: const Color(0xFFF5B301),
                size: 18.sp,
              ),
            ),
            const Spacer(),
            InterText(
              text: 'review_already_rated'.tr,
              fontSize: 13.sp,
              fontWeight: FontWeight.w700,
              color: G662.deep(context, accent: green),
            ),
          ],
        ),
      ),
    );
  }

  Widget _starPrompt(BuildContext context) {
    return GestureDetector(
      key: const ValueKey<String>('bh0812_review_prompt'),
      behavior: HitTestBehavior.opaque,
      onTap: () => _open(0),
      child: Container(
        padding: EdgeInsets.all(16.w),
        decoration: BoxDecoration(
          color: G662.quiet(context),
          borderRadius: BorderRadius.circular(14.r),
          border: Border.all(color: G662.line(context)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            PoppinsText(
              text: 'review_prompt_title'.tr,
              fontSize: 14.sp,
              fontWeight: FontWeight.w700,
              color: AppColors.textPrimary(context),
            ),
            SizedBox(height: 10.h),
            Row(
              children: List.generate(5, (i) {
                return GestureDetector(
                  onTap: () => _open(i + 1),
                  behavior: HitTestBehavior.opaque,
                  child: Padding(
                    padding: EdgeInsets.only(right: 8.w),
                    child: Icon(
                      Icons.star_rounded,
                      size: 34.sp,
                      color: G662.outline(context).withValues(alpha: 0.45),
                    ),
                  ),
                );
              }),
            ),
            SizedBox(height: 10.h),
            InterText(
              text: 'review_prompt_cta'.tr,
              fontSize: 13.sp,
              fontWeight: FontWeight.w700,
              color: G662.deep(context),
            ),
          ],
        ),
      ),
    );
  }
}

/// Code de remise du propriétaire (dicté au prestataire à la remise de
/// l'animal). Une pression longue copie le code.
class HandoverCodeTile0812 extends StatelessWidget {
  final String code;
  const HandoverCodeTile0812({super.key, required this.code});

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, 2e passe) — code de remise très lisible : carte du kit,
    // titre + explication, puis les 4 chiffres en GRAND, anthracite, sur un
    // fond neutre chaud (plus d'encadré rose). Pression longue = copie.
    return Container(
      key: const ValueKey<String>('bh0812_code_tile'),
      padding: EdgeInsets.fromLTRB(16.w, 16.h, 16.w, 16.h),
      decoration: BoxDecoration(
        color: G662.surface(context),
        borderRadius: BorderRadius.circular(U661.rCard),
        border: Border.all(color: G662.line(context)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Padding(
                padding: EdgeInsets.only(top: 1.h),
                child: Icon(Icons.key_rounded, color: G662.muted(context), size: 19.sp),
              ),
              SizedBox(width: 10.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text('handover_owner_code_title'.tr, style: T661.bodyStrong(context)),
                    SizedBox(height: 2.h),
                    Text('handover_owner_code_desc'.tr, style: G662.caption(context)),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 14.h),
          GestureDetector(
            onLongPress: () {
              Clipboard.setData(ClipboardData(text: code));
              CustomSnackbar.showSuccess(
                title: 'handover_owner_code_copied'.tr,
                message: '',
              );
            },
            child: Container(
              width: double.infinity,
              padding: EdgeInsets.symmetric(vertical: 14.h),
              decoration: BoxDecoration(
                color: G662.quiet(context),
                borderRadius: BorderRadius.circular(U661.rButton),
              ),
              alignment: Alignment.center,
              child: Text(
                code,
                textAlign: TextAlign.center,
                style: GoogleFonts.poppins(
                  fontSize: 36,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 12,
                  height: 1.1,
                  color: U661.ink(context),
                ).copyWith(fontFeatures: const <FontFeature>[FontFeature.tabularFigures()]),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
