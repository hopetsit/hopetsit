import 'package:hopetsit/utils/units657.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// v441 — Barre « Autour de moi » + rayon km PARTAGÉE par les 3 accueils.
///
/// Extrait du `_buildSearchBlock` de l'accueil owner (maquettes 50/51) pour
/// éviter la duplication : la même UI sert
///   - owner  → filtre les prestataires autour de la ville choisie ;
///   - sitter → filtre les annonces owner autour de la ville choisie (bleu) ;
///   - walker → idem (vert).
///
/// Le widget est purement présentationnel : il reçoit la ville (label), le
/// rayon courant et les bornes, et remonte les changements via callbacks.
/// L'appelant décide quoi faire (recharger nearby prestataires, ou re-filtrer
/// localement le feed d'annonces par distance).
///
/// L'accent (couleur du rôle) colore le pin, le « km » et le slider :
///   - owner  : bleu/vert selon l'onglet actif ;
///   - sitter : bleu  (#2563EB) ;
///   - walker : vert  (#16A34A).
///
/// v571 — REDESIGN (Daniel : « le bloc de gauche, je croyais que ça ne servait
/// à rien »). L'ancienne disposition gauche/droite coupée par un trait cachait
/// que le bloc ville était CLIQUABLE. Nouvelle disposition VERTICALE dans la
/// même carte :
///   · ligne 1 = une pastille-bouton pleine largeur (rond teinté + « Autour de
///     moi » / nom de ville en gras + « Changer › » en accent) → `onTapCity` ;
///   · ligne 2 = « Rayon » / valeur en accent, puis le slider pleine largeur
///     avec ses 3 graduations.
/// L'API publique et la logique (onRadiusChanged / onRadiusCommit, bornes,
/// divisions) sont INCHANGÉES : l'accueil propriétaire continue de marcher.
class AroundMeSearchBar extends StatefulWidget {
  const AroundMeSearchBar({
    super.key,
    required this.accent,
    required this.cityLabel,
    required this.radiusKm,
    required this.minRadiusKm,
    required this.maxRadiusKm,
    required this.onTapCity,
    required this.onRadiusChanged,
    required this.onRadiusCommit,
    this.midTickKm,
  });

  /// Couleur d'accent (rôle) : pin, valeur « km » et slider.
  final Color accent;

  /// Libellé de la ville actuelle (ex. « Paris, France » ou « Ma position »).
  final String cityLabel;

  /// Rayon courant en km (déjà borné par l'appelant).
  final double radiusKm;
  final double minRadiusKm;
  final double maxRadiusKm;

  /// Tap sur la carte localisation → ouvre le picker de ville (appelant).
  final VoidCallback onTapCity;

  /// Glissement du slider. Lot D : la valeur AFFICHÉE pendant le glissement
  /// est locale au widget (seule la barre se redessine) — l'appelant n'a plus
  /// besoin de faire un `setState` de tout l'écran ici ; il peut ignorer cet
  /// appel ou s'en servir pour un effet léger (armer un drapeau).
  final ValueChanged<double> onRadiusChanged;

  /// Relâchement du slider → l'appelant applique le nouveau rayon (re-filtre /
  /// recharge). Séparé de [onRadiusChanged] pour ne déclencher la recherche
  /// qu'une fois, pas à chaque pixel. La valeur transmise est ENTIÈRE (km) :
  /// exactement celle affichée dans la barre.
  final ValueChanged<double> onRadiusCommit;

  /// Tick médian indicatif sous le slider. Si null, on prend le milieu
  /// mathématique (min+max)/2. L'accueil owner passe 50 km pour conserver
  /// son repère visuel d'origine.
  final int? midTickKm;

  @override
  State<AroundMeSearchBar> createState() => _AroundMeSearchBarState();
}

/// Lot D (25/09/2026) — « mini-lags » du curseur (Daniel) : pendant le
/// glissement, la valeur vit ICI (`_dragKm`) et seul ce petit widget se
/// redessine ; l'écran hôte n'est prévenu qu'au relâchement (`onRadiusCommit`).
/// La valeur affichée est arrondie au km entier, comme celle envoyée.
class _AroundMeSearchBarState extends State<AroundMeSearchBar> {
  double? _dragKm;

  double get _min => widget.minRadiusKm;
  double get _max => widget.maxRadiusKm;

  /// Valeur entière affichée ET transmise.
  double _snap(double v) => v.clamp(_min, _max).roundToDouble();

  @override
  Widget build(BuildContext context) {
    final current = _snap(_dragKm ?? widget.radiusKm);
    // Tick médian indicatif : valeur fournie ou milieu mathématique.
    final midTick = widget.midTickKm ?? ((_min + _max) / 2).round();
    // 667 — carte crème du nouveau design (ombre douce, sans contour).
    return Card661u(
      accent: widget.accent,
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _cityButton(context),
          SizedBox(height: 12.h),
          _radiusRow(context, current),
          _slider(context, current),
          _ticks(context, midTick),
        ],
      ),
    );
  }

  /// Ligne 1 — pastille-bouton PLEINE LARGEUR, clairement cliquable.
  Widget _cityButton(BuildContext context) {
    return Material(
      color: D667.tint(context, widget.accent),
      borderRadius: BorderRadius.circular(20),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: const ValueKey<String>('around_me_city_button'),
        onTap: widget.onTapCity,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: D667.card(context),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  Icons.location_on_rounded,
                  size: 19,
                  color: D667.accent(context, widget.accent),
                ),
              ),
              SizedBox(width: 10.w),
              // Le bloc texte prend toute la place restante : les libellés
              // longs (allemand, polonais) sont tronqués, jamais débordants.
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    OneLine657(child: InterText(
                      text: 'home_around_me'.tr,
                      fontSize: 10.5.sp,
                      fontWeight: FontWeight.w600,
                      color: D667.soft(context),
                      maxLines: 1,
                    )),
                    SizedBox(height: 1.h),
                    PoppinsText(
                      text: widget.cityLabel,
                      fontSize: 13.5.sp,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimary(context),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              SizedBox(width: 8.w),
              // Libellé-action : borné en largeur et tronqué pour ne jamais
              // pousser la ville hors de la carte.
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: 86.w),
                child: OneLine657(child: InterText(
                  text: 'home571_change'.tr,
                  fontSize: 11.5.sp,
                  fontWeight: FontWeight.w700,
                  color: D667.onTint(context, widget.accent),
                  maxLines: 1,
                )),
              ),
              Icon(
                Icons.chevron_right_rounded,
                size: 18.sp,
                color: D667.onTint(context, widget.accent),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// Ligne 2 — « Rayon » à gauche, valeur en accent à droite.
  Widget _radiusRow(BuildContext context, double current) {
    return Row(
      children: [
        Expanded(
          child: OneLine657(child: InterText(
            text: 'home_radius'.tr,
            fontSize: 12.sp,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary(context),
            maxLines: 1,
          )),
        ),
        SizedBox(width: 8.w),
        OneLine657(child: PoppinsText(
          key: const ValueKey<String>('around_me_radius_value'),
          text: Units657.text('${current.round()} km'),
          fontSize: 13.sp,
          fontWeight: FontWeight.w800,
          color: widget.accent,
          maxLines: 1,
        )),
      ],
    );
  }

  /// Slider pleine largeur — logique STRICTEMENT identique à l'origine.
  Widget _slider(BuildContext context, double current) {
    return SliderTheme(
      data: SliderTheme.of(context).copyWith(
        activeTrackColor: widget.accent,
        inactiveTrackColor: D667.tint(context, widget.accent),
        thumbColor: widget.accent,
        overlayColor: widget.accent.withValues(alpha: 0.15),
        trackHeight: 4,
        thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 9),
        // v494 — Daniel : la bulle « X km » qui apparaît en glissant
        // avait un fond MARRON (défaut du thème) → ROSE + texte blanc.
        valueIndicatorColor: const Color(0xFFFC4D7F),
        valueIndicatorTextStyle: const TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.w700,
        ),
      ),
      child: Slider(
        key: const ValueKey<String>('around_me_radius_slider'),
        value: current,
        min: _min,
        max: _max,
        divisions: ((_max - _min) ~/ 10),
        label: Units657.text('${current.round()} km'),
        onChanged: (value) {
          // Valeur locale : seule la barre se redessine (pas tout l'écran).
          final v = _snap(value);
          if (v != _dragKm) setState(() => _dragKm = v);
          widget.onRadiusChanged(v);
        },
        onChangeEnd: (value) {
          final v = _snap(value);
          setState(() => _dragKm = null);
          widget.onRadiusCommit(v);
        },
      ),
    );
  }

  /// Les 3 graduations sous le slider (min / milieu / max).
  Widget _ticks(BuildContext context, int midTick) {
    // 667 (BOB, point 4) — le libellé du milieu était collé à gauche de son
    // tiers (le cadre de réduction ignorait l'alignement du texte) ; les bornes
    // sont posées sous les extrémités de la piste.
    Widget tick(String text, TextAlign align) => Expanded(
          child: OneLine657(
              alignment: align == TextAlign.center
                  ? Alignment.center
                  : (align == TextAlign.end ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart),
              child: InterText(
            text: text,
            fontSize: 9.sp,
            color: AppColors.textSecondary(context),
            maxLines: 1,
            textAlign: align,
          )),
        );
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      child: Row(
        children: [
          tick(Units657.text('${_min.round()} km'), TextAlign.start),
          tick(Units657.text('$midTick km'), TextAlign.center),
          tick(Units657.text('${_max.round()} km'), TextAlign.end),
        ],
      ),
    );
  }
}
