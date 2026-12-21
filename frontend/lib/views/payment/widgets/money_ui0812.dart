// 08/12 (lot B) — petites briques partagées par « Paiements et reçus »
// (propriétaire) et « Mes gains » (gardien / promeneur).

import 'package:flutter/material.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart' show hubWhenLabel0812;
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/service_type_translator.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:intl/intl.dart';

String _lang() => (Get.locale?.languageCode ?? 'fr');

/// « mar. 8 déc. 2026 · 20 h » (créneau de la réservation), ou ''.
String bookingWhen0812(BookingModel b) {
  // ZOE 658 — même date et même heure que la carte et la fiche de
  // réservation (une promenade « jour seul » à 20 h perdait son heure ici).
  final hub = hubWhenLabel0812(b);
  if (hub.trim().isNotEmpty) return hub;
  final lang = _lang();
  final ps = b.plannedStart;
  if (ps != null) {
    final day = DateFormat.yMMMEd(lang).format(ps);
    if (b.dayOnly == true) return day;
    return '$day · ${TimePhrase656.clock(ps.hour, ps.minute, lang)}';
  }
  final d = DateTime.tryParse(b.date.trim());
  return d == null ? '' : DateFormat.yMMMEd(lang).format(d.toLocal());
}

/// Date courte (« 8 déc. 2026 ») d'un horodatage ISO, ou ''.
String shortDate0812(dynamic iso) {
  final t = DateTime.tryParse((iso ?? '').toString());
  if (t == null) return '';
  return DateFormat.yMMMd(_lang()).format(t.toLocal());
}

/// 21/12 (FLO) — date courte sans année (« 26 déc. ») d'un virement prévu.
String plannedDay2112(DateTime t) => DateFormat.MMMd(_lang()).format(t.toLocal());

/// Pastille de statut (couleur + libellé, jamais la couleur seule).
class MoneyStatusChip0812 extends StatelessWidget {
  const MoneyStatusChip0812({super.key, required this.label, required this.color, required this.icon});
  final String label;
  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 9.w, vertical: 4.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(color, 0.12),
        borderRadius: BorderRadius.circular(20.r),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13.sp, color: color),
          SizedBox(width: 5.w),
          Flexible(
            child: InterText(
              text: label,
              fontSize: 11.sp,
              fontWeight: FontWeight.w700,
              color: color,
              maxLines: 1,
            ),
          ),
        ],
      ),
    );
  }
}

/// En-tête d'une carte : photo de l'animal, prénom, autre personne, créneau,
/// pastille de statut.
class MoneyBookingHeader0812 extends StatelessWidget {
  const MoneyBookingHeader0812({
    super.key,
    required this.booking,
    required this.otherName,
    required this.accent,
    required this.chip,
  });
  final BookingModel booking;
  final String otherName;
  final Color accent;
  final Widget chip;

  @override
  Widget build(BuildContext context) {
    final b = booking;
    final avatar = b.pets.isNotEmpty ? b.pets.first.avatar.url : '';
    final pet = b.petName.trim();
    final service = translateServiceType(b.serviceType);
    final title = [if (pet.isNotEmpty) pet, if (service.isNotEmpty) service].join(' · ');
    final when = bookingWhen0812(b);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CircleAvatar(
          radius: 22.r,
          backgroundColor: AppColors.softTint(accent, 0.12),
          backgroundImage: avatar.isNotEmpty ? NetworkImage(avatar) : null,
          child: avatar.isNotEmpty ? null : Icon(Icons.pets, color: accent, size: 20.sp),
        ),
        SizedBox(width: 12.w),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              PoppinsText(
                text: title.isEmpty ? '—' : title,
                fontSize: 14.sp,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(context),
                maxLines: 2,
              ),
              if (otherName.trim().isNotEmpty) ...[
                SizedBox(height: 2.h),
                InterText(
                  text: 'm0812_with_name'.tr.replaceAll('{name}', otherName.trim()),
                  fontSize: 12.sp,
                  color: AppColors.textSecondary(context),
                  maxLines: 1,
                ),
              ],
              if (when.isNotEmpty) ...[
                SizedBox(height: 2.h),
                InterText(
                  text: when,
                  fontSize: 12.sp,
                  color: AppColors.textSecondary(context),
                  maxLines: 1,
                ),
              ],
              SizedBox(height: 8.h),
              chip,
            ],
          ),
        ),
      ],
    );
  }
}

/// Ligne de texte explicative sous une carte (icône + phrase).
class MoneyNote0812 extends StatelessWidget {
  const MoneyNote0812({super.key, required this.text, required this.color, this.icon = Icons.info_outline_rounded});
  final String text;
  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 15.sp, color: color),
        SizedBox(width: 8.w),
        Expanded(
          child: InterText(
            text: text,
            fontSize: 12.sp,
            color: AppColors.textSecondary(context),
            height: 1.4,
            maxLines: 4,
          ),
        ),
      ],
    );
  }
}
