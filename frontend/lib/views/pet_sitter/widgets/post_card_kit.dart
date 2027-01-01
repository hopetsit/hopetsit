// v569 — « Post card kit » : primitives de DESIGN partagées par la carte
// d'annonce d'un propriétaire (PetPostCard) telle que la voient le gardien et
// le promeneur, et par les blocs qu'elle affiche.
//
// Règles :
//  • design uniquement — aucun de ces widgets ne connaît l'API ni les
//    contrôleurs ; ils reçoivent un callback et un libellé déjà traduit ;
//  • perf : la carte vit dans de longues listes sur téléphones modestes —
//    pas de BackdropFilter, pas d'animation permanente, `const` partout où
//    c'est possible, ombres à blur très court (cf. AppColors.cardShadow) ;
//  • accessibilité : toute cible tactile fait au moins 44 px.
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show infoFill667;
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_icons.dart';

/// Jetons de design de la carte d'annonce (rayons, cibles tactiles).
class PostCardKit {
  const PostCardKit._();

  /// Coins de la carte (Daniel v569 : « coins 22 »).
  static const double cardRadius = 22;

  /// Coins des blocs internes (essentiel, description, gain…).
  static const double blockRadius = 16;

  /// Coins des pilules d'action.
  static const double pillRadius = 24;

  /// Cible tactile minimale d'un bouton-icône.
  static const double tapTarget = 44;
}

/// Petite pastille « type de demande » (garde / promenade / visite…), posée à
/// droite de l'en-tête propriétaire.
class PostTypeChip extends StatelessWidget {
  const PostTypeChip({
    super.key,
    required this.icon,
    required this.label,
    required this.color,
    this.outlined = false,
  });

  final IconData icon;
  final String label;
  final Color color;

  /// 640 — pastille « contour » (fond de la carte, trait marqué) des maquettes
  /// de Daniel. `false` (défaut) → pastille teintée d'avant.
  final bool outlined;

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: BoxConstraints(maxWidth: 132.w),
      padding: EdgeInsets.symmetric(horizontal: 9.w, vertical: 4.h),
      decoration: BoxDecoration(
        color: outlined ? Colors.transparent : AppColors.softTint(color, 0.10),
        borderRadius: BorderRadius.circular(20.r),
        border: Border.all(
          color: color.withValues(alpha: outlined ? 0.60 : 0.22),
          width: outlined ? 1.2 : 1.0,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12.sp, color: color),
          SizedBox(width: 5.w),
          Flexible(
            child: OneLine657(child: InterText(
              text: label,
              fontSize: 10.5.sp,
              fontWeight: FontWeight.w700,
              color: color,
              maxLines: 1,
            )),
          ),
        ],
      ),
    );
  }
}

/// Une puce à icône du bloc « l'essentiel » : pastille ronde + libellé discret
/// + valeur lisible d'un coup d'œil. Remplace les anciennes colonnes serrées
/// (qui débordaient en allemand et en polonais).
class PostBullet extends StatelessWidget {
  const PostBullet({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
    required this.accent,
    this.valueColor,
    this.squared = false,
  });

  final IconData icon;
  final String label;
  final String value;
  final Color accent;
  final Color? valueColor;

  /// 640 — icône dans un CARRÉ arrondi pâle (maquettes de Daniel) au lieu de
  /// la pastille ronde. `false` (défaut) → rendu d'avant.
  final bool squared;

  @override
  Widget build(BuildContext context) {
    // 667 — ligne des maquettes : case d'icône teintée, libellé discret à
    // gauche, valeur à droite (elle passe à la ligne, jamais coupée).
    final Widget tile = Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        color: D667.tint(context, accent),
        borderRadius: BorderRadius.circular(squared ? 12 : 18),
      ),
      child: Icon(icon, size: 18, color: D667.accent(context, accent)),
    );
    final TextStyle v = T661.bodyStrong(context, color: valueColor ?? D667.ink(context)).copyWith(fontSize: 14.5);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          tile,
          const SizedBox(width: 12),
          if (label.isEmpty)
            // 656 — puce sans libellé (l'heure : « à 8 h ») : la valeur seule.
            Expanded(child: CareText677(value, maxLines: 3, style: v))
          else ...[
            Flexible(
              flex: 4,
              child: OneLine657(
                child: Text(label, maxLines: 1, style: T661.secondary(context).copyWith(color: D667.soft(context))),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              flex: 6,
              child: CareText677(value, maxLines: 3, textAlign: TextAlign.end, style: v),
            ),
          ],
        ],
      ),
    );
  }
}

/// Texte clampé à [maxLines] avec un « Voir plus » / « Voir moins » affiché
/// UNIQUEMENT quand le texte déborde vraiment (mesuré au layout).
class PostExpandableText extends StatefulWidget {
  const PostExpandableText({
    super.key,
    required this.text,
    required this.moreLabel,
    required this.lessLabel,
    required this.accent,
    this.maxLines = 3,
    this.fontSize,
  });

  final String text;
  final String moreLabel;
  final String lessLabel;
  final Color accent;
  final int maxLines;
  final double? fontSize;

  @override
  State<PostExpandableText> createState() => _PostExpandableTextState();
}

class _PostExpandableTextState extends State<PostExpandableText> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final size = widget.fontSize ?? 12.5.sp;
    final style = GoogleFonts.inter(
      fontSize: size,
      height: 1.45,
      fontWeight: FontWeight.w400,
      color: AppColors.textSecondary(context),
    ).copyWith(fontFamilyFallback: cjkFontFallback);

    return LayoutBuilder(
      builder: (context, constraints) {
        final painter = TextPainter(
          text: TextSpan(text: widget.text, style: style),
          maxLines: widget.maxLines,
          textDirection: Directionality.of(context),
        )..layout(maxWidth: constraints.maxWidth);
        final overflows = painter.didExceedMaxLines;
        painter.dispose();

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              widget.text,
              style: style,
              maxLines: _expanded ? null : widget.maxLines,
              overflow:
                  _expanded ? TextOverflow.clip : TextOverflow.ellipsis,
            ),
            if (overflows) ...[
              SizedBox(height: 4.h),
              InkWell(
                onTap: () => setState(() => _expanded = !_expanded),
                borderRadius: BorderRadius.circular(8.r),
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 4.h),
                  child: InterText(
                    text: _expanded ? widget.lessLabel : widget.moreLabel,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w700,
                    color: widget.accent,
                  ),
                ),
              ),
            ],
          ],
        );
      },
    );
  }
}

/// Bouton-icône discret de la rangée basse (j'aime / partager), avec un
/// compteur facultatif posé à côté. Cible tactile 44 px garantie.
class PostIconAction extends StatelessWidget {
  const PostIconAction({
    super.key,
    required this.icon,
    required this.color,
    required this.tooltip,
    this.count,
    this.isActive = false,
    this.onTap,
  });

  final IconData icon;
  final Color color;
  final String tooltip;
  final int? count;
  final bool isActive;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    // 667 — pilule pâle (« ♥ 8 », partager), zone d'appui ≥ 44.
    final Color fg = isActive ? D667.accent(context, color) : D667.onTint(context, color);
    final int n = count ?? 0;
    return Tooltip(
      message: tooltip,
      child: Material(
        color: D667.tint(context, color),
        borderRadius: BorderRadius.circular(22),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(22),
          child: ConstrainedBox(
            constraints: BoxConstraints(minWidth: PostCardKit.tapTarget.w, minHeight: PostCardKit.tapTarget.w),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: n > 0 ? 12 : 8),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(icon, size: 20, color: fg),
                  if (n > 0) ...[
                    const SizedBox(width: 6),
                    Text('$n', style: T661.bodyStrong(context, color: fg).copyWith(fontSize: 14, fontWeight: FontWeight.w700)),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Les 4 tenues de la pilule d'action principale.
enum PostPillStyle {
  /// Pleine, couleur du rôle — action principale disponible.
  filled,

  /// Contour couleur du rôle — état « déjà fait » (demande envoyée).
  outlined,

  /// Grise et inerte — état indisponible (annonce déjà réservée).
  ghost,
}

/// Pilule d'action : bouton principal du prestataire et boutons du
/// propriétaire parlent le même langage.
///
/// [isLoading] affiche un petit indicateur DANS la pilule ; l'appelant passe
/// alors `onTap: null` pour la rendre non cliquable.
class PostPill extends StatelessWidget {
  const PostPill({
    super.key,
    required this.label,
    required this.color,
    this.icon,
    this.onTap,
    this.style = PostPillStyle.filled,
    this.isLoading = false,
    this.dense = false,
  });

  final String label;
  final Color color;
  final IconData? icon;
  final VoidCallback? onTap;
  final PostPillStyle style;
  final bool isLoading;
  final bool dense;

  @override
  Widget build(BuildContext context) {
    // 667 — pilules du kit : plein (dégradé du rôle), pâle (déjà fait), et
    // « indisponible » en crème, texte discret (jamais gris).
    final double h = dense ? 40 : PostCardKit.tapTarget.w;
    switch (style) {
      case PostPillStyle.filled:
        return Primary661(
          label: label,
          icon: icon,
          accent: color,
          height: h,
          fontSize: 14.5,
          loading: isLoading,
          onTap: onTap,
        );
      case PostPillStyle.outlined:
        return Secondary661(label: label, icon: icon, accent: color, height: h, loading: isLoading, onTap: onTap);
      case PostPillStyle.ghost:
        return Secondary661(
          label: label,
          icon: icon,
          accent: color,
          height: h,
          background: D667.quiet(context),
          color: D667.soft(context),
          onTap: onTap,
        );
    }
  }
}

/// Bouton secondaire (contour discret) — « Voir les animaux », « Modifier ».
class PostSecondaryButton extends StatelessWidget {
  const PostSecondaryButton({
    super.key,
    required this.icon,
    required this.label,
    required this.color,
    this.onTap,
  });

  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    // 667 — pilule pâle du rôle (« Modifier l'annonce », « Écrire à Camille ») ;
    // inactive : la même, atténuée.
    return Opacity(
      opacity: onTap == null ? 0.55 : 1,
      child: Secondary661(label: label, icon: icon, accent: color, height: 46, onTap: onTap),
    );
  }
}

/// Action destructive : texte rouge, sans fond — jamais un gros bouton plein.
class PostDestructiveButton extends StatelessWidget {
  const PostDestructiveButton({
    super.key,
    required this.icon,
    required this.label,
    this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(PostCardKit.pillRadius.r),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(PostCardKit.pillRadius.r),
        child: Container(
          constraints: BoxConstraints(minHeight: PostCardKit.tapTarget.w),
          padding: EdgeInsets.symmetric(horizontal: 12.w),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 16.sp, color: AppColors.errorColor),
              SizedBox(width: 6.w),
              Flexible(
                child: OneLine657(child: InterText(
                  text: label,
                  fontSize: 12.5.sp,
                  fontWeight: FontWeight.w600,
                  color: AppColors.errorColor,
                  maxLines: 1,
                )),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Bloc encadré discret (l'essentiel, description, informations…).
class PostBlock extends StatelessWidget {
  const PostBlock({
    super.key,
    required this.child,
    required this.accent,
    this.title,
    this.titleIcon,
    this.trailing,
    this.background,
    this.borderColor,
  });

  final Widget child;
  final Color accent;
  final String? title;
  final IconData? titleIcon;
  final Widget? trailing;
  final Color? background;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    final hasTitle = (title ?? '').trim().isNotEmpty;
    // 667 — encart crème sans contour (« La demande », « L'essentiel »).
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
      decoration: BoxDecoration(
        color: background ?? infoFill667(context, accent),
        borderRadius: BorderRadius.circular(D667.rInfo),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (hasTitle) ...[
            Row(
              children: [
                if (titleIcon != null) ...[
                  Icon(titleIcon, size: 16, color: D667.accent(context, accent)),
                  const SizedBox(width: 7),
                ],
                Expanded(
                  child: OneLine657(child: Text(title!, maxLines: 1, style: T661.bodyStrong(context).copyWith(fontSize: 14))),
                ),
                if (trailing != null) trailing!,
              ],
            ),
            const SizedBox(height: 6),
          ],
          child,
        ],
      ),
    );
  }
}


/// 640 — panneau de l'animal sur la carte d'annonce vue par le gardien / le
/// promeneur (maquettes de Daniel) : rond « patte », nom en gras à la couleur
/// du rôle, « Race • âge », pastille de sexe, et la photo de l'animal à droite
/// avec une patte en filigrane. Sans photo (ou photo qui ne charge pas) : une
/// tuile pâle avec la patte — jamais un cadre vide.
///
/// Design uniquement : libellés déjà traduits, image fournie par l'appelant.
/// Le panneau n'est pas tactile par lui-même (l'appelant l'enveloppe).
class PostPetPanel640 extends StatelessWidget {
  const PostPetPanel640({
    super.key,
    required this.name,
    required this.accent,
    this.meta = '',
    this.sexLabel = '',
    this.photo,
  });

  final String name;
  final Color accent;

  /// « Race • âge » (vide = ligne absente).
  final String meta;

  /// « Mâle » / « Femelle » (vide = pastille absente).
  final String sexLabel;

  /// Photo de l'animal (null = tuile à patte).
  final ImageProvider? photo;

  Widget _placeholder() {
    return ColoredBox(
      color: AppColors.softTint(accent, 0.10),
      child: Center(
        child: PawIconWidget(
          PawIcon.paw,
          size: 34.w,
          color: accent.withValues(alpha: 0.45),
          fill: accent.withValues(alpha: 0.22),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final double photoSide = 76.w;
    return Container(
      padding: EdgeInsets.fromLTRB(12.w, 12.h, 12.w, 12.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(accent, 0.06),
        borderRadius: BorderRadius.circular(PostCardKit.blockRadius.r),
        border: Border.all(color: AppColors.paleTint(accent).withValues(alpha: 0.14)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Container(
                      width: 34.w,
                      height: 34.w,
                      decoration: BoxDecoration(
                        color: AppColors.softTint(accent, 0.14),
                        shape: BoxShape.circle,
                      ),
                      alignment: Alignment.center,
                      child: PawIconWidget(
                        PawIcon.paw,
                        size: 18.w,
                        color: accent,
                        fill: accent.withValues(alpha: 0.30),
                      ),
                    ),
                    SizedBox(width: 9.w),
                    Expanded(
                      child: InterText(
                        text: name,
                        fontSize: 15.sp,
                        fontWeight: FontWeight.w800,
                        color: accent,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                if (meta.isNotEmpty) ...[
                  SizedBox(height: 8.h),
                  InterText(
                    text: meta,
                    fontSize: 11.5.sp,
                    fontWeight: FontWeight.w500,
                    color: AppColors.textSecondary(context),
                    maxLines: 2,
                  ),
                ],
                if (sexLabel.isNotEmpty) ...[
                  SizedBox(height: 7.h),
                  Container(
                    padding:
                        EdgeInsets.symmetric(horizontal: 9.w, vertical: 3.h),
                    decoration: BoxDecoration(
                      color: AppColors.softTint(accent, 0.12),
                      borderRadius: BorderRadius.circular(20.r),
                    ),
                    child: InterText(
                      text: sexLabel,
                      fontSize: 10.5.sp,
                      fontWeight: FontWeight.w700,
                      color: accent,
                    ),
                  ),
                ],
              ],
            ),
          ),
          SizedBox(width: 10.w),
          SizedBox(
            key: const ValueKey<String>('post640_pet_photo'),
            width: photoSide,
            height: photoSide,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                // Patte en filigrane, derrière la photo, qui dépasse en haut à
                // droite (décor, jamais tactile).
                Positioned(
                  top: -9.w,
                  right: -7.w,
                  child: IgnorePointer(
                    child: ExcludeSemantics(
                      child: Transform.rotate(
                        angle: 0.42,
                        child: PawIconWidget(
                          PawIcon.paw,
                          size: 30.w,
                          color: accent.withValues(alpha: 0.26),
                          fill: accent.withValues(alpha: 0.16),
                        ),
                      ),
                    ),
                  ),
                ),
                Positioned.fill(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(18.r),
                    child: photo == null
                        ? _placeholder()
                        : Image(
                            image: photo!,
                            fit: BoxFit.cover,
                            gaplessPlayback: true,
                            errorBuilder: (_, __, ___) => _placeholder(),
                          ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
