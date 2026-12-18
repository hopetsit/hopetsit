// v565 — points 26/33 : kit UI partagé par la page Profil et TOUTES ses
// sous-pages (owner / sitter / walker).
//
// 667 (PAM, 17/12/2026 — « design complet » de Daniel, 16/12) — habillage du
// nouveau design : page crème et petites pattes pour les 3 rôles, titre centré,
// une TUILE par rangée (case d'icône teintée, titre, chevron), champs en tuile
// (libellé dedans), bouton plein en pilule, pages vides avec Rex. La couleur du
// rôle est toujours passée en `accent`. Noms, paramètres, clés et rappels sont
// ceux d'avant : ~70 fichiers s'en servent (profil, identité, argent).
import 'package:hopetsit/utils/server_error_message.dart';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show HomeBackdrop667;
import 'package:hopetsit/widgets/rex667.dart';

/// Couleur d'accent d'un rôle (owner / sitter / walker).
Color profileAccentFor(String? role) {
  switch ((role ?? '').toLowerCase()) {
    case 'sitter':
      return const Color(0xFF2B6AFD);
    case 'walker':
      return const Color(0xFF078A3C);
    default:
      return const Color(0xFFE53715);
  }
}

/// Couleur d'accent du rôle COURANT (lu dans GetStorage), pour les sous-pages
/// partagées par les 3 rôles.
Color currentRoleAccent() {
  try {
    return profileAccentFor(GetStorage().read<String>(StorageKeys.userRole));
  } catch (_) {
    return profileAccentFor('owner');
  }
}

/// Fond pâle d'un rôle (boutons larges, bandeaux).
Color profileAccentLightFor(String? role) {
  switch ((role ?? '').toLowerCase()) {
    case 'sitter':
      return AppColors.scaffoldSitterLight;
    case 'walker':
      return AppColors.scaffoldWalkerLight;
    default:
      return AppColors.scaffoldOwnerLight;
  }
}

/// Titre de section (petites capitales grises), au-dessus d'un groupe.
class ProfileSectionTitle extends StatelessWidget {
  final String text;
  final IconData? icon;
  final Color? color;

  /// v578 — Daniel, 22/09 : « le petit haut-parleur animé » sur le profil.
  /// Le titre « SON » porte une icône de haut-parleur qui, avec ce drapeau,
  /// respire en continu et laisse partir des ondes. Discret : c'est un
  /// repère visuel, pas une animation qui attire l'œil.
  final bool animatedIcon;

  const ProfileSectionTitle(this.text, {super.key, this.icon, this.color, this.animatedIcon = false});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(top: 20.h, bottom: 10.h, left: 4.w, right: 4.w),
      child: Row(
        children: [
          // 667 — plus d'icône décorative devant le titre (maquette) ; le
          // haut-parleur ANIMÉ du réglage « Son », demandé par Daniel, reste.
          if (icon != null && animatedIcon) ...[
            LiveSpeakerIcon(size: 18.sp, color: color ?? AppColors.textSecondary(context)),
            SizedBox(width: 7.w),
          ],
          Expanded(
            child: Semantics(
              header: true,
              child: OneLine657(
                child: Text(_sentence667(text), maxLines: 1, style: T661.title(context, 16.5.sp)),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Les anciens titres de section arrivent parfois en capitales : « IDENTITÉ »
/// devient « Identité ». Un sigle court (« IBAN », « FAQ ») reste tel quel.
String _sentence667(String t) {
  final String s = t.trim();
  if (s.length < 5 || s != s.toUpperCase() || s == s.toLowerCase()) return s;
  if (!s.contains(' ') && s.length <= 5) return s;
  return s[0] + s.substring(1).toLowerCase();
}

/// Une rangée de menu (icône teintée + titre + sous-titre + chevron /
/// trailing). Utilisée DANS un [ProfileGroupCard].
class ProfileRow extends StatelessWidget {
  /// v585 (lot D) — [PawIcon] (famille maison) ou [IconData] (transition).
  final Object icon;
  final String title;
  final String? subtitle;
  final Color color;
  final VoidCallback? onTap;
  final Widget? trailing;
  final bool showChevron;
  final bool danger;

  const ProfileRow({
    super.key,
    required this.icon,
    required this.title,
    required this.color,
    this.subtitle,
    this.onTap,
    this.trailing,
    this.showChevron = true,
    this.danger = false,
  });

  @override
  Widget build(BuildContext context) {
    final bool isDark = Theme.of(context).brightness == Brightness.dark;
    final Color titleColor = danger
        ? (isDark ? const Color(0xFFFFB4A8) : const Color(0xFFB42318))
        : D667.ink(context);
    final Color tone = danger ? AppColors.errorColor : color;
    final Color iconColor = danger ? titleColor : D667.onTint(context, tone);
    return InkWell(
      onTap: onTap,
      child: Padding(
        // 44 pt de haut au moins, même sur un petit téléphone.
        padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 9.h.clamp(6.5, 12.0)),
        child: Row(
          children: [
            Container(
              width: 38.w,
              height: 38.w,
              decoration: BoxDecoration(
                color: D667.tint(context, tone),
                borderRadius: BorderRadius.circular(13.r),
              ),
              child: Center(
                child: pawIconAny(
                  icon,
                  size: 19.sp,
                  color: iconColor,
                  fill: iconColor.withValues(alpha: 0.16),
                ),
              ),
            ),
            SizedBox(width: 12.w),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  OneLine657(
                    child: PoppinsText(
                      text: title,
                      fontSize: 14.5.sp,
                      fontWeight: FontWeight.w600,
                      color: titleColor,
                      maxLines: 1,
                    ),
                  ),
                  if (subtitle != null && subtitle!.isNotEmpty) ...[
                    SizedBox(height: 2.h),
                    InterText(text: subtitle!, fontSize: 12.sp, color: D667.soft(context), height: 1.3),
                  ],
                ],
              ),
            ),
            if (trailing != null) ...[
              SizedBox(width: 8.w),
              trailing!,
            ] else if (showChevron && onTap != null)
              Icon(Icons.chevron_right_rounded, size: 21.sp, color: D667.soft(context)),
          ],
        ),
      ),
    );
  }
}

/// Groupe de rangées. 667 — chaque rangée est sa propre tuile (maquettes
/// « compte », « finance », « réglages »), 8 pt d'écart, sans filet.
class ProfileGroupCard extends StatelessWidget {
  final List<Widget> children;
  final EdgeInsetsGeometry? margin;
  const ProfileGroupCard({super.key, required this.children, this.margin});

  @override
  Widget build(BuildContext context) {
    final BorderRadius r = BorderRadius.circular(18.r);
    return Padding(
      padding: margin ?? EdgeInsets.only(bottom: 6.h),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < children.length; i++)
            Padding(
              padding: EdgeInsets.only(bottom: i == children.length - 1 ? 0 : 8.h),
              child: SizedBox(
                width: double.infinity,
                child: Material(
                  color: D667.card(context),
                  borderRadius: r,
                  clipBehavior: Clip.antiAlias,
                  child: children[i],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Grand bouton pâle (rôle) avec emoji/icône + libellé, 1 ligne.
class ProfileWideAction extends StatelessWidget {
  final String label;
  final IconData icon;
  final Color accent;
  final VoidCallback onTap;
  const ProfileWideAction({
    super.key,
    required this.label,
    required this.icon,
    required this.accent,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) => Secondary661(label: label, icon: icon, accent: accent, onTap: onTap);
}

/// Scaffold commun des sous-pages du profil : barre claire, titre centré,
/// bouton retour couleur du rôle, corps défilant avec marge, bouton bas
/// optionnel (collé au-dessus de la barre système).
class ProfileSubPageScaffold extends StatelessWidget {
  final String title;
  final Color accent;
  final Widget body;
  final Widget? bottom;
  final List<Widget>? actions;
  final bool scroll;
  final EdgeInsetsGeometry? padding;
  final Widget? floatingActionButton;

  /// 661 (PAM, finition). 667 — sans effet : toutes les sous-pages ont désormais
  /// la page crème, le titre et la flèche à l'encre. Gardé pour ses appelants.
  final bool refined661;

  const ProfileSubPageScaffold({
    super.key,
    required this.title,
    required this.accent,
    required this.body,
    this.bottom,
    this.actions,
    this.scroll = true,
    this.padding,
    this.floatingActionButton,
    this.refined661 = false,
  });

  @override
  Widget build(BuildContext context) {
    // v569 — le `SafeArea(top: false)` du corps n'applique RIEN sur le Samsung
    // de Daniel (`MediaQuery.padding.bottom` = 0 alors que la barre à 3 boutons
    // recouvre 48 px). On complète donc ici, avec un `context` pris AU-DESSUS
    // du SafeArea (celui de ce build) pour ne jamais compter l'inset deux fois.
    // Quand il y a une barre `bottom`, c'est elle qui porte le dégagement : le
    // contenu défilant n'a plus besoin de l'ajouter.
    final extraBottom = appBottomInsetInsideSafeArea(context);
    final content = scroll
        ? SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding:
                padding ?? EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 28.h + (bottom == null ? extraBottom : 0)),
            child: body,
          )
        : Padding(padding: padding ?? EdgeInsets.zero, child: body);
    U661.bg(context, accent: accent); // le kit 661 retient la couleur du profil
    final Color bg = D667.page(context);
    final Color back = D667.ink(context);
    final Widget safe = SafeArea(
      top: false,
      child: bottom == null
          ? content
          : Column(
              children: [
                Expanded(child: content),
                Padding(padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 12.h + extraBottom), child: bottom),
              ],
            ),
    );
    return Scaffold(
      backgroundColor: bg,
      floatingActionButton: floatingActionButton,
      appBar: AppBar(
        backgroundColor: bg,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        centerTitle: true,
        iconTheme: IconThemeData(color: back),
        leading: Navigator.of(context).canPop()
            ? IconButton(
                icon: Icon(Icons.arrow_back_ios_new_rounded, size: 20.sp, color: back),
                onPressed: () => Navigator.of(context).maybePop(),
              )
            : null,
        title: OneLine657(
          child: PoppinsText(
            text: title,
            fontSize: 18.sp,
            fontWeight: FontWeight.w700,
            color: back,
            maxLines: 1,
          ),
        ),
        actions: actions,
      ),
      // Daniel, 20/09 et 11/12 : jamais un fond uni — le même motif de petites
      // pattes que les accueils.
      body: HomeBackdrop667(accent: accent, child: safe),
    );
  }
}

/// Bouton principal plein (couleur du rôle), avec état chargement.
/// v585 (lot D) — rendu par le kit signature (`PawButton`) : dégradé
/// horizontal, disque blanc + icône, empreinte au toucher, libellé jamais
/// coupé. Même API, même action.
class ProfilePrimaryButton extends StatelessWidget {
  final String label;
  final Color accent;
  final VoidCallback? onTap;
  final bool loading;
  final Object? icon;
  const ProfilePrimaryButton({
    super.key,
    required this.label,
    required this.accent,
    required this.onTap,
    this.loading = false,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return PawButton(
      label: label,
      onTap: onTap,
      color: accent,
      icon: icon,
      loading: loading,
      enabled: onTap != null,
      height: 52.h,
      pill667: true,
    );
  }
}

/// Bouton secondaire (contour du rôle, texte couleur du rôle).
class ProfileSecondaryButton extends StatelessWidget {
  final String label;
  final Color accent;
  final VoidCallback? onTap;
  final Object? icon;
  const ProfileSecondaryButton({
    super.key,
    required this.label,
    required this.accent,
    required this.onTap,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return PawButton(
      label: label,
      onTap: onTap,
      color: accent,
      icon: icon,
      kind: PawButtonKind.secondary,
      enabled: onTap != null,
      height: 48.h,
      pill667: true,
    );
  }
}

/// État vide / erreur illustré (icône dans un disque teinté + titre +
/// message + action optionnelle).
class ProfileEmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? message;
  final Color accent;
  final String? actionLabel;
  final VoidCallback? onAction;
  final bool error;

  const ProfileEmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.accent,
    this.message,
    this.actionLabel,
    this.onAction,
    this.error = false,
    this.pose,
  });

  /// 667 — pose de Rex (défaut : celle du rôle ; GPS pour une erreur).
  final RexPose667? pose;

  @override
  Widget build(BuildContext context) {
    final c = error ? AppColors.errorColor : accent;
    return Center(
      child: Padding(
        padding: EdgeInsets.symmetric(horizontal: 28.w, vertical: 32.h),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Rex667(
              pose ??
                  (error
                      ? RexPose667.gps
                      : rexOf667(
                          identical(D667.of(accent), D667.sitter)
                              ? 'sitter'
                              : identical(D667.of(accent), D667.walker)
                              ? 'walker'
                              : 'owner',
                        )),
              size: MediaQuery.sizeOf(context).height < 700 ? 80 : 120,
            ),
            SizedBox(height: 14.h),
            PoppinsText(
              text: title,
              fontSize: 18.sp,
              fontWeight: FontWeight.w700,
              color: D667.ink(context),
              textAlign: TextAlign.center,
              maxLines: 3,
            ),
            if (message != null && message!.isNotEmpty) ...[
              SizedBox(height: 6.h),
              InterText(
                text: displayError667(message!), // 667 — jamais un texte technique
                fontSize: 13.5.sp,
                color: D667.soft(context),
                textAlign: TextAlign.center,
                maxLines: 6,
                height: 1.4,
              ),
            ],
            if (actionLabel != null && onAction != null) ...[
              SizedBox(height: 16.h),
              ProfileSecondaryButton(
                label: actionLabel!,
                accent: c,
                onTap: onAction,
                icon: error ? Icons.refresh_rounded : Icons.add_rounded,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Bandeau d'information teinté (icône + texte).
class ProfileInfoBanner extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color accent;
  const ProfileInfoBanner({super.key, required this.icon, required this.text, required this.accent});

  @override
  Widget build(BuildContext context) {
    final Color fg = D667.onTint(context, accent);
    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(18.r)),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: fg, size: 20.sp),
          SizedBox(width: 10.w),
          Expanded(
            child: InterText(
              text: text,
              fontSize: 13.sp,
              fontWeight: FontWeight.w500,
              color: D667.ink(context),
              height: 1.4,
              maxLines: 12,
            ),
          ),
        ],
      ),
    );
  }
}

/// Champ de saisie. 667 — une tuile : petit libellé DEDANS, texte dessous,
/// liseré de la couleur du rôle quand on écrit. Toute la tuile est touchable.
class ProfileInput extends StatefulWidget {
  final String label;
  final TextEditingController controller;
  final String? hint;
  final Color accent;
  final TextInputType? keyboardType;
  final bool obscure;
  final int maxLines;
  final int? maxLength;
  final Widget? suffix;
  final Widget? prefix;
  final String? Function(String?)? validator;
  final ValueChanged<String>? onChanged;
  final TextInputAction? textInputAction;
  final bool enabled;
  final bool autofocus;
  final TextCapitalization textCapitalization;
  // v565 — point 39 : options ajoutées pour les sous-pages (masques de
  // saisie, champ « tap pour choisir » type date, focus).
  final List<TextInputFormatter>? inputFormatters;
  final bool readOnly;
  final VoidCallback? onTap;
  final FocusNode? focusNode;

  const ProfileInput({
    super.key,
    required this.label,
    required this.controller,
    required this.accent,
    this.hint,
    this.keyboardType,
    this.obscure = false,
    this.maxLines = 1,
    this.maxLength,
    this.suffix,
    this.prefix,
    this.validator,
    this.onChanged,
    this.textInputAction,
    this.enabled = true,
    this.autofocus = false,
    this.textCapitalization = TextCapitalization.none,
    this.inputFormatters,
    this.readOnly = false,
    this.onTap,
    this.focusNode,
  });

  @override
  State<ProfileInput> createState() => _ProfileInputState();
}

class _ProfileInputState extends State<ProfileInput> {
  FocusNode? _own;
  FocusNode get _node => widget.focusNode ?? (_own ??= FocusNode());
  bool _focused = false;

  @override
  void dispose() {
    _own?.dispose();
    super.dispose();
  }

  void _touch() {
    if (!widget.enabled) return;
    if (widget.readOnly && widget.onTap != null) {
      widget.onTap!();
      return;
    }
    _node.requestFocus();
  }

  @override
  Widget build(BuildContext context) {
    const InputBorder none = InputBorder.none;
    final bool label = widget.label.isNotEmpty;
    final Color ink = widget.enabled ? D667.ink(context) : D667.soft(context);
    return Focus(
      canRequestFocus: false,
      skipTraversal: true,
      onFocusChange: (f) {
        if (mounted && f != _focused) setState(() => _focused = f);
      },
      child: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onTap: _touch,
        child: Container(
          constraints: const BoxConstraints(minHeight: 54),
          padding: EdgeInsets.fromLTRB(
            widget.prefix == null ? 16.w : 6.w,
            9.h,
            widget.suffix == null ? 14.w : 4.w,
            9.h,
          ),
          decoration: BoxDecoration(
            // Désactivé : la case au repos, jamais un voile gris.
            color: widget.enabled ? D667.card(context) : D667.quiet(context),
            borderRadius: BorderRadius.circular(18.r),
            border: Border.all(
              color: _focused ? widget.accent : D667.line(context, AppColors.primaryColor),
              width: _focused ? 1.6 : 1,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (label) ...[
                Padding(
                  padding: EdgeInsets.only(left: widget.prefix == null ? 0 : 10.w),
                  child: InterText(
                    text: widget.label,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w600,
                    color: D667.soft(context),
                    height: 1.25,
                  ),
                ),
                SizedBox(height: 2.h),
              ],
              TextFormField(
                controller: widget.controller,
                enabled: widget.enabled,
                autofocus: widget.autofocus,
                keyboardType: widget.keyboardType,
                obscureText: widget.obscure,
                maxLines: widget.maxLines,
                maxLength: widget.maxLength,
                validator: widget.validator,
                onChanged: widget.onChanged,
                textInputAction: widget.textInputAction,
                textCapitalization: widget.textCapitalization,
                inputFormatters: widget.inputFormatters,
                readOnly: widget.readOnly,
                onTap: widget.onTap,
                focusNode: _node,
                cursorColor: widget.accent,
                style: TextStyle(fontSize: 15.5.sp, fontWeight: FontWeight.w600, color: ink),
                decoration: InputDecoration(
                  isDense: true,
                  hintText: widget.hint,
                  counterText: '',
                  // 650d (ZOE) — message d'erreur sur 1 ligne par défaut : il
                  // sortait coupé dans un champ étroit. Même règle pour l'exemple.
                  errorMaxLines: 5,
                  hintMaxLines: 3,
                  hintStyle: TextStyle(
                    fontSize: 14.5.sp,
                    fontWeight: FontWeight.w500,
                    color: D667.soft(context),
                  ),
                  errorStyle: TextStyle(
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w600,
                    color: D667.dark(context) ? const Color(0xFFFFB4A8) : const Color(0xFFB42318),
                  ),
                  filled: false,
                  prefixIcon: widget.prefix,
                  prefixIconConstraints: BoxConstraints(minWidth: 38.w, minHeight: 30),
                  suffixIcon: widget.suffix,
                  suffixIconConstraints: BoxConstraints(minWidth: 40.w, minHeight: 30),
                  contentPadding: EdgeInsets.symmetric(vertical: label ? 3.h : 8.h),
                  border: none,
                  enabledBorder: none,
                  disabledBorder: none,
                  focusedBorder: none,
                  errorBorder: none,
                  focusedErrorBorder: none,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Poignée de feuille modale (petite barre grise centrée).
class ProfileSheetHandle extends StatelessWidget {
  const ProfileSheetHandle({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 46,
        height: 5,
        margin: EdgeInsets.only(top: 10.h, bottom: 14.h),
        decoration: BoxDecoration(
          color: D667.slot(context, AppColors.activeRoleAccent()),
          borderRadius: BorderRadius.circular(3),
        ),
      ),
    );
  }
}

/// Ouvre une feuille modale « Apple » (fond scaffold, coins 24, clavier
/// respecté). `builder` reçoit le contexte de la feuille.
Future<T?> showProfileSheet<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  bool isDismissible = true,
  // 661 (PAM, 2e passe) — fond de la feuille (ivoire du kit `ui661`) ;
  // défaut inchangé.
  Color? backgroundColor,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    isDismissible: isDismissible,
    enableDrag: isDismissible,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: D667.veilOf(context), // 667 — voile brun, jamais gris
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
      child: Container(
        decoration: BoxDecoration(
          color: backgroundColor ?? D667.page(ctx),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
        ),
        // v567 — Samsung edge-to-edge : l'inset bas vaut 0 alors que la barre
        // système couvre le bas de la feuille → 48 px réservés sur Android.
        child: SafeArea(
          top: false,
          minimum: EdgeInsets.only(
            bottom:
                (!kIsWeb &&
                    defaultTargetPlatform == TargetPlatform.android &&
                    MediaQuery.of(ctx).viewInsets.bottom == 0)
                ? 48
                : 0,
          ),
          child: builder(ctx),
        ),
      ),
    ),
  );
}

/// v578 — Petit haut-parleur ANIMÉ du profil (Daniel, 22/09).
///
/// Boucle de 2,2 s : le cône respire de 4 % et deux ondes sortent l'une
/// après l'autre, en fondu. Tout est dessiné — aucune image, aucune police
/// d'icônes — pour que la couleur suive le rôle. L'animation se coupe si le
/// téléphone demande moins d'animations.
class LiveSpeakerIcon extends StatefulWidget {
  const LiveSpeakerIcon({super.key, required this.size, required this.color});

  final double size;
  final Color color;

  @override
  State<LiveSpeakerIcon> createState() => _LiveSpeakerIconState();
}

class _LiveSpeakerIconState extends State<LiveSpeakerIcon> with SingleTickerProviderStateMixin {
  late final AnimationController _loop = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2200),
  )..repeat();

  @override
  void dispose() {
    _loop.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bool still = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    return RepaintBoundary(
      child: SizedBox(
        width: widget.size,
        height: widget.size,
        child: AnimatedBuilder(
          animation: _loop,
          builder: (BuildContext context, Widget? _) => CustomPaint(
            painter: _LiveSpeakerPainter(color: widget.color, t: still ? 0.4 : _loop.value),
          ),
        ),
      ),
    );
  }
}

class _LiveSpeakerPainter extends CustomPainter {
  _LiveSpeakerPainter({required this.color, required this.t});

  final Color color;
  final double t;

  @override
  void paint(Canvas canvas, Size size) {
    final double w = size.width;
    final double h = size.height;
    final Paint body = Paint()..color = color;

    final double breath = 1 + 0.04 * math.sin(t * 2 * math.pi);
    canvas.save();
    canvas.translate(w * 0.30, h / 2);
    canvas.scale(breath, breath);
    canvas.translate(-w * 0.30, -h / 2);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.08, h * 0.36, w * 0.16, h * 0.28),
        Radius.circular(w * 0.05),
      ),
      body,
    );
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.24, h * 0.38)
        ..lineTo(w * 0.44, h * 0.16)
        ..lineTo(w * 0.44, h * 0.84)
        ..lineTo(w * 0.24, h * 0.62)
        ..close(),
      body,
    );
    canvas.restore();

    for (int i = 0; i < 2; i++) {
      final double phase = (t + i * 0.5) % 1.0;
      final double eased = Curves.easeOut.transform(phase);
      final double radius = w * (0.20 + 0.18 * eased);
      final double fade = (1 - phase).clamp(0.0, 1.0);
      canvas.drawArc(
        Rect.fromCircle(center: Offset(w * 0.44, h / 2), radius: radius),
        -math.pi / 3.2,
        2 * math.pi / 3.2,
        false,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = w * 0.085
          ..color = color.withValues(alpha: 0.9 * fade),
      );
    }
  }

  @override
  bool shouldRepaint(_LiveSpeakerPainter old) => old.t != t || old.color != color;
}
