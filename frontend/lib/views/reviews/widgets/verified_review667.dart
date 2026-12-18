// 667 — « Avis vérifié · réservation payée sur HoPetSit » : seulement quand le
// serveur le dit (`verifiedBooking: true`). Jamais déduit par l'app.
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;

class VerifiedReview667 extends StatelessWidget {
  const VerifiedReview667(this.review, {super.key});

  /// L'avis tel que le serveur l'envoie.
  final dynamic review;

  static bool of(dynamic review) => review is Map && review['verifiedBooking'] == true;

  @override
  Widget build(BuildContext context) {
    if (!of(review)) return const SizedBox.shrink();
    final Color c = D667.accent(context, AppColors.walkerAccent);
    return Padding(
      key: const ValueKey<String>('rev667_verified'),
      padding: const EdgeInsets.only(top: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Icon(Icons.verified_rounded, size: 16, color: c),
          const SizedBox(width: 5),
          Expanded(child: Text('rev667_verified'.tr, style: inter667(size: 12.5, weight: FontWeight.w600, color: c, height: 1.3))),
        ],
      ),
    );
  }
}
