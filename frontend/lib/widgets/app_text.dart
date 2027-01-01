// 655 (BOB, 06/12) — avant paiement, le serveur envoie « Nora L. » : une
// phrase qui finit par le nom donnerait « Nora L.. ». [nameDots655] le
// ramène à un seul point, partout où passent ces textes.
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/name_dots655.dart';

class PoppinsText extends StatelessWidget {
  final String text;
  final double? fontSize;
  final FontWeight? fontWeight;
  final Color? color;
  final TextOverflow? overflow;
  final TextDecoration? textDecoration;
  final int? maxLines;
  final double? letterSpacing;
  final double? height;
  final FontStyle? fontStyle;
  final TextAlign? textAlign;
  const PoppinsText({
    required this.text,
    this.fontSize,
    this.fontWeight,
    this.color,
    this.letterSpacing,
    this.overflow,
    this.textDecoration,
    this.maxLines,
    this.fontStyle,
    this.height,
    this.textAlign,
    super.key,
  });
  @override
  Widget build(BuildContext context) {
    final TextStyle style = GoogleFonts.poppins(
      fontSize: (fontSize ?? 14).sp,
      letterSpacing: letterSpacing,
      fontStyle: fontStyle,
      decoration: textDecoration,
      fontWeight: fontWeight,
      // Audit mode sombre — le repli était `blackColor` en dur : tout texte
      // sans couleur explicite devenait noir sur noir. `textPrimary` renvoie
      // exactement `blackColor` en thème clair (aucun changement en clair).
      color: color ?? AppColors.textPrimary(context),
      height: height,
    ).copyWith(fontFamilyFallback: cjkFontFallback);
    // 677 — une plage de dates (« 8 → 11 janv. ») n'est jamais coupée : elle passe entière à la ligne, ou rétrécit.
    if (text.contains('→') && CareText677.glued(text)) {
      return CareText677(nameDots655(text), textAlign: textAlign, overflow: overflow, maxLines: maxLines, style: style);
    }
    return Text(
      nameDots655(text),
      textAlign: textAlign,
      overflow: overflow,
      maxLines: maxLines,
      style: style,
    );
  }
}

class InterText extends StatelessWidget {
  final String text;
  final double? fontSize;
  final FontWeight? fontWeight;
  final Color? color;
  final TextOverflow? overflow;
  final TextDecoration? textDecoration;
  final int? maxLines;
  final double? letterSpacing;
  final double? height;
  final FontStyle? fontStyle;
  final TextAlign? textAlign;
  const InterText({
    required this.text,
    this.fontSize,
    this.fontWeight,
    this.color,
    this.letterSpacing,
    this.overflow,
    this.textDecoration,
    this.maxLines,
    this.fontStyle,
    this.height,
    this.textAlign,
    super.key,
  });
  @override
  Widget build(BuildContext context) {
    final TextStyle style = GoogleFonts.inter(
      fontSize: (fontSize ?? 14).sp,
      letterSpacing: letterSpacing,
      fontStyle: fontStyle,
      decoration: textDecoration,
      fontWeight: fontWeight,
      // Audit mode sombre — cf. PoppinsText : repli thémé au lieu de noir pur.
      color: color ?? AppColors.textPrimary(context),
      height: height,
    ).copyWith(fontFamilyFallback: cjkFontFallback);
    // 677 — une plage de dates (« 8 → 11 janv. ») n'est jamais coupée : elle passe entière à la ligne, ou rétrécit.
    if (text.contains('→') && CareText677.glued(text)) {
      return CareText677(nameDots655(text), textAlign: textAlign, overflow: overflow, maxLines: maxLines, style: style);
    }
    return Text(
      nameDots655(text),
      textAlign: textAlign,
      overflow: overflow,
      maxLines: maxLines,
      style: style,
    );
  }
}

/// v532 — polices de secours pour le coréen et le japonais.
///
/// Poppins et Inter ne contiennent NI hangul NI kana : sans repli explicite,
/// un texte coréen ou japonais risque de s'afficher en carrés vides (« tofu »),
/// surtout sur les Android d'entrée de gamme. On liste les polices système
/// présentes sur iOS et Android ; Flutter prend la première qui possède le
/// glyphe, et ignore silencieusement celles qui n'existent pas sur l'appareil.
const List<String> cjkFontFallback = <String>[
  'Apple SD Gothic Neo', // iOS — coréen
  'Hiragino Sans',       // iOS — japonais
  'Noto Sans KR',        // Android — coréen
  'Noto Sans JP',        // Android — japonais
  'Noto Sans CJK KR',
  'Noto Sans CJK JP',
];


/// Grands titres. 666 — police officielle de la charte : Poppins Bold (le nom
/// de la classe date du design v540, il reste pour ne pas toucher les écrans).
class FredokaText extends StatelessWidget {
  final String text;
  final double? fontSize;
  final FontWeight? fontWeight;
  final Color? color;
  final TextAlign? textAlign;
  final int? maxLines;
  final double? letterSpacing;
  final double? height;
  const FredokaText({
    super.key,
    required this.text,
    this.fontSize,
    this.fontWeight,
    this.color,
    this.textAlign,
    this.maxLines,
    this.letterSpacing,
    this.height,
  });

  @override
  Widget build(BuildContext context) {
    return Text(
      nameDots655(text),
      textAlign: textAlign,
      maxLines: maxLines,
      overflow: maxLines != null ? TextOverflow.ellipsis : null,
      style: GoogleFonts.poppins(
        // Poppins est plus large : un cran plus petit pour la même place.
        fontSize: fontSize == null ? null : fontSize! * 0.93,
        fontWeight: FontWeight.w700,
        color: color,
        letterSpacing: letterSpacing ?? -0.3,
        height: height,
      ).copyWith(fontFamilyFallback: cjkFontFallback),
    );
  }
}
