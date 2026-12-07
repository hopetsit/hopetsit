// 655 (PAM) — « À payer avant le lun. 7 déc. 19:39 » : réservation « payer
// plus tard » en attente de paiement (carte de la réservation + accord).
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/application_model.dart' show PayLater2211View;
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart' show heldDate644;
import 'package:hopetsit/widgets/app_text.dart';

/// Texte de l'échéance, `''` quand il n'y a rien à dire (pas de « payer plus
/// tard », déjà payé, libéré, échéance illisible). Pure.
/// [provider] : vu par le gardien / promeneur, « Paiement attendu avant le … ».
String payDueText655(PayLater2211View? v, {String? locale, bool provider = false}) {
  if (v == null || v.status != 'waiting' || v.deadline == null) return '';
  return (provider ? 'pay655_due_provider' : 'pay655_due').tr.replaceAll('{date}', heldDate644(v.deadline!, locale: locale));
}

class PayDue655 extends StatelessWidget {
  const PayDue655({
    super.key,
    required this.payLater,
    this.padding = EdgeInsets.zero,
    this.provider = false,
    this.color,
  });
  final PayLater2211View? payLater;
  final EdgeInsets padding;
  /// Gardien / promeneur : texte « attendu » et couleur de son rôle.
  final bool provider;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final String text = payDueText655(payLater, provider: provider);
    if (text.isEmpty) return const SizedBox.shrink();
    final Color red = AppColors.accentOn(context, color ?? AppColors.primaryColor);
    return Padding(
      padding: padding,
      child: Row(
        key: const Key('pay655_due'),
        children: <Widget>[
          Icon(Icons.schedule_rounded, size: 16.sp, color: red),
          SizedBox(width: 6.w),
          Expanded(
            child: InterText(
              text: text,
              fontSize: 13.sp,
              fontWeight: FontWeight.w800,
              color: red,
              maxLines: 2,
            ),
          ),
        ],
      ),
    );
  }
}
