// 655 (lot 6, PAM) — un NOM de personne ne se coupe jamais en « Camille … » :
// le nom entier s'il tient, sinon le prénom seul, et en dernier recours le
// prénom rétréci (jamais de points de suspension).
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/name_dots655.dart';
import 'package:hopetsit/widgets/app_text.dart' show cjkFontFallback;

/// Prénom : premier mot du nom. Pure.
String firstName655(String name) {
  final n = name.trim();
  if (n.isEmpty) return n;
  return n.split(RegExp(r'\s+')).first;
}

/// Texte réellement affiché pour [name] dans [maxWidth] (mesure). Pure.
String fittedName655(String name, double maxWidth,
    {required TextStyle style, TextScaler textScaler = TextScaler.noScaling,
    TextDirection textDirection = TextDirection.ltr}) {
  final full = nameDots655(name.trim());
  if (!maxWidth.isFinite) return full;
  final tp = TextPainter(
    text: TextSpan(text: full, style: style),
    textDirection: textDirection,
    textScaler: textScaler,
    maxLines: 1,
  )..layout();
  return tp.width <= maxWidth ? full : firstName655(full);
}

class NameText655 extends StatelessWidget {
  const NameText655(
    this.name, {
    super.key,
    this.fontSize = 15,
    this.fontWeight = FontWeight.w700,
    this.color,
  });

  final String name;
  /// Même convention qu'InterText (valeur passée telle quelle à `.sp`).
  final double fontSize;
  final FontWeight fontWeight;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final TextStyle style = GoogleFonts.inter(
      fontSize: fontSize.sp,
      fontWeight: fontWeight,
      color: color ?? AppColors.textPrimary(context),
    ).copyWith(fontFamilyFallback: cjkFontFallback);
    return LayoutBuilder(builder: (context, c) {
      final String shown = fittedName655(name, c.maxWidth,
          style: style,
          textScaler: MediaQuery.textScalerOf(context),
          textDirection: Directionality.of(context));
      return FittedBox(
        fit: BoxFit.scaleDown,
        alignment: AlignmentDirectional.centerStart,
        child: Text(shown, maxLines: 1, softWrap: false, style: style),
      );
    });
  }
}
