// 08/12 (lot A, §6) — tuiles qui quittent la carte de la liste pour la fiche
// de réservation : le code de remise du propriétaire et l'invitation à noter.
// Mêmes textes, mêmes appels qu'avant (anciennes classes privées de
// `owner_bookings_screen.dart`), rendues publiques pour la fiche.
import 'package:flutter/material.dart';
import 'package:hopetsit/views/booking/handover/send_code672.dart' show SendCodeButton672;
import 'package:hopetsit/views/booking/handover/handover_kit667.dart' show CodeBoxes667;
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show resaCardDecoration667;
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show IconTile667;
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
      // 667 — pilule pâle du rôle, sans contour (accueils v2).
      child: Container(
        padding: EdgeInsets.all(14.w),
        decoration: BoxDecoration(
          color: D667.tint(context, green),
          borderRadius: BorderRadius.circular(D667.rInfo),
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
                color: const Color(0xFFF09300),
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
      // 667 — carte crème sans contour, ombre douce du rôle, titre Poppins.
      child: Container(
        padding: EdgeInsets.all(D667.pad),
        decoration: resaCardDecoration667(context, AppColors.activeRoleAccent()),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Text('review_prompt_title'.tr, style: T661.title(context, 17)),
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
                      // 667 — étoile vide : or pâle OPAQUE (jamais un voile).
                      color: D667.dark(context) ? const Color(0xFF6A4A12) : const Color(0xFFF7D489),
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

  /// 667 — pendant la garde : le MÊME code, pour le retour.
  final bool isReturn;

  /// 672 — la réservation : « Envoyer mon code à Paul » sous les chiffres (propriétaire). null = pas de bouton.
  final BookingModel? booking;
  const HandoverCodeTile0812({super.key, required this.code, this.isReturn = false, this.booking});

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, 2e passe) — code de remise très lisible : carte du kit,
    // titre + explication, puis les 4 chiffres en GRAND, anthracite, sur un
    // fond neutre chaud (plus d'encadré rose). Pression longue = copie.
    // 667 — carte crème sans contour (ombre douce du rôle), case d'icône
    // teintée, titre Poppins ; les 4 chiffres en GRAND sur la teinte pâle.
    final Color accent = AppColors.activeRoleAccent();
    return Container(
      key: const ValueKey<String>('bh0812_code_tile'),
      padding: const EdgeInsets.all(D667.pad),
      decoration: resaCardDecoration667(context, accent),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              IconTile667(icon: Icons.key_rounded, accent: accent, size: 36),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text((isReturn ? 'ret667_owner_title' : 'handover_owner_code_title').tr, style: T661.title(context, 17)),
                    SizedBox(height: 2.h),
                    Text((isReturn ? 'ret667_owner_desc' : 'handover_owner_code_desc').tr, style: G662.caption(context)),
                  ],
                ),
              ),
            ],
          ),
          SizedBox(height: 14.h),
          // 667 — les 4 cases des maquettes. 672 — le propriétaire peut aussi CHOISIR de l'envoyer dans le
          // chat (carte validée en un appui par le prestataire).
          Semantics(
            label: code.split('').join(' '),
            excludeSemantics: true,
            child: CodeBoxes667(digits: code, accent: accent),
          ),
          if (booking != null) ...<Widget>[
            SizedBox(height: 14.h),
            SendCodeButton672(booking: booking!, accent: accent),
          ],
        ],
      ),
    );
  }
}
