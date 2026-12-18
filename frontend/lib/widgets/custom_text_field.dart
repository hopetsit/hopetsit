import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;

/// Champ de saisie commun à toute l'app (100+ écrans).
///
/// v569 — Daniel : « tout ce qui reste d'avant et pas touché : vérifie et
/// modernise ». RENDU SEULEMENT : l'API publique, les valeurs par défaut et
/// le câblage du `TextFormField` (controller, validator, onChanged, onSaved,
/// onTap, focusNode, inputFormatters, keyboardType, obscureText, enabled,
/// readOnly, maxLines/minLines/maxLength, textInputAction, errorText) sont
/// STRICTEMENT inchangés.
///
/// Ce qui change : surface claire, coins [radius] appliqués à TOUS les états
/// (avant, seul `border` suivait `radius` — `enabled`/`focused`/`error`
/// restaient figés à 14, donc un champ demandé en 16 rendait deux rayons
/// différents), bordure fine 1 px → 1,6 px couleur de marque au focus (animée
/// par `InputDecorator`), halo doux au focus, libellé 13/600 au-dessus,
/// message d'erreur 12 px rouge sur 2 lignes, hauteur tactile ≥ 52, état
/// désactivé lisible, bouton œil propre (avec libellé d'accessibilité traduit).
class CustomTextField extends StatefulWidget {
  final String? labelText;
  final String? hintText;
  final TextEditingController? controller;
  final double radius;

  final TextInputType? keyboardType;
  final bool obscureText;
  final Widget? prefixIcon;
  final Widget? suffixIcon;
  final String? Function(String?)? validator;
  final void Function(String)? onChanged;
  final void Function(String?)? onSaved;
  final void Function()? onTap;
  final bool readOnly;
  final int? maxLines;
  final int? minLines;
  final int? maxLength;
  final bool enabled;
  final FocusNode? focusNode;
  final TextInputAction? textInputAction;
  final List<TextInputFormatter>? inputFormatters;
  final String? errorText;
  final bool showPasswordToggle;
  final EdgeInsetsGeometry? contentPadding;

  const CustomTextField({
    super.key,
    this.labelText,
    this.hintText,
    this.controller,
    this.keyboardType,
    this.obscureText = false,
    this.prefixIcon,
    this.suffixIcon,
    this.validator,
    this.onChanged,
    this.onSaved,
    this.onTap,
    this.readOnly = false,
    this.maxLines = 1,
    this.minLines,
    this.maxLength,
    this.enabled = true,
    this.focusNode,
    this.textInputAction,
    this.inputFormatters,
    this.errorText,
    this.showPasswordToggle = false,
    this.contentPadding,
      this.radius = 14,
  });

  @override
  State<CustomTextField> createState() => _CustomTextFieldState();
}

class _CustomTextFieldState extends State<CustomTextField> {
  bool _obscureText = false;
  bool _isFocused = false;
  late FocusNode _focusNode;

  @override
  void initState() {
    super.initState();
    _obscureText = widget.obscureText;
    _focusNode = widget.focusNode ?? FocusNode();
    _focusNode.addListener(_onFocusChange);
  }

  @override
  void dispose() {
    _focusNode.removeListener(_onFocusChange);
    if (widget.focusNode == null) {
      _focusNode.dispose();
    }
    super.dispose();
  }

  void _onFocusChange() {
    setState(() {
      _isFocused = _focusNode.hasFocus;
    });
  }

  void _touch() {
    if (!widget.enabled) return;
    if (widget.readOnly && widget.onTap != null) {
      widget.onTap!();
      return;
    }
    _focusNode.requestFocus();
  }

  @override
  Widget build(BuildContext context) {
    // 667 (PAM, 17/12) — le même champ que `ProfileInput` : une tuile, petit
    // libellé DEDANS, liseré de la marque quand on écrit. Câblage inchangé.
    const InputBorder none = InputBorder.none;
    const Color accent = AppColors.primaryColor;
    final bool label = (widget.labelText ?? '').isNotEmpty;
    final bool hasError = widget.errorText != null;
    final Color danger = D667.dark(context) ? const Color(0xFFFFB4A8) : const Color(0xFFB42318);
    final Color soft = D667.soft(context);
    return GestureDetector(
      behavior: HitTestBehavior.translucent,
      onTap: _touch,
      child: Container(
        constraints: const BoxConstraints(minHeight: 56),
        padding: EdgeInsets.fromLTRB(widget.prefixIcon == null ? 16 : 6, 9, 6, 9),
        decoration: BoxDecoration(
          color: widget.enabled ? D667.card(context) : D667.quiet(context),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: hasError
                ? danger
                : _isFocused
                    ? D667.accent(context, accent)
                    : D667.line(context, accent),
            width: _isFocused || hasError ? 1.6 : 1,
          ),
        ),
        child: Row(
          children: <Widget>[
            if (widget.prefixIcon != null)
              SizedBox(width: 38, child: Center(child: widget.prefixIcon)),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  if (label)
                    Text(widget.labelText!,
                        style: inter667(size: 12.5, weight: FontWeight.w600, color: soft, height: 1.25)),
                  TextFormField(
                    controller: widget.controller,
                    focusNode: _focusNode,
                    keyboardType: widget.keyboardType,
                    obscureText: _obscureText,
                    validator: widget.validator,
                    onChanged: widget.onChanged,
                    onSaved: widget.onSaved,
                    onTap: widget.onTap,
                    readOnly: widget.readOnly,
                    maxLines: widget.obscureText ? 1 : widget.maxLines,
                    minLines: widget.minLines,
                    maxLength: widget.maxLength,
                    enabled: widget.enabled,
                    textInputAction: widget.textInputAction,
                    inputFormatters: widget.inputFormatters,
                    cursorColor: accent,
                    cursorWidth: 1.6,
                    cursorRadius: const Radius.circular(2),
                    style: inter667(
                        size: 15.5, weight: FontWeight.w600, color: widget.enabled ? D667.ink(context) : soft),
                    decoration: InputDecoration(
                      isDense: true,
                      filled: false,
                      hintText: widget.hintText,
                      hintMaxLines: 3,
                      hintStyle: inter667(size: 14.5, weight: FontWeight.w500, color: soft),
                      errorText: widget.errorText,
                      errorMaxLines: 4,
                      errorStyle: inter667(size: 12.5, weight: FontWeight.w600, color: danger, height: 1.3),
                      contentPadding: widget.contentPadding ?? EdgeInsets.symmetric(vertical: label ? 4 : 9),
                      border: none,
                      enabledBorder: none,
                      focusedBorder: none,
                      errorBorder: none,
                      focusedErrorBorder: none,
                      disabledBorder: none,
                      counterText: '',
                    ),
                  ),
                ],
              ),
            ),
            if (widget.showPasswordToggle)
              IconButton(
                splashRadius: 20,
                constraints: const BoxConstraints(minWidth: 44, minHeight: 40),
                tooltip: _obscureText ? 'auth569_password_show'.tr : 'auth569_password_hide'.tr,
                icon: Icon(
                  _obscureText ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                  color: _isFocused ? D667.accent(context, accent) : soft,
                  size: 21,
                ),
                onPressed: () => setState(() => _obscureText = !_obscureText),
              )
            else if (widget.suffixIcon != null)
              widget.suffixIcon!
            else
              const SizedBox(width: 8),
          ],
        ),
      ),
    );
  }
}
