// 08/12 — lot D (cahier « Opetit » §2, page Profil des 3 rôles) :
//   · « Modifier mon profil » en accès DIRECT sous l'en-tête (avant : au fond
//     de la catégorie Compte), à côté du geste le plus utile du rôle (Mes
//     animaux pour le propriétaire, Mes tarifs pour le gardien / promeneur) ;
//   · la fiche visible par les autres est séparée des coordonnées privées :
//     « Ce que les autres voient » / « Privé, rien que pour toi » (e-mail,
//     téléphone, adresse). Une coordonnée manquante n'est pas exigée ici :
//     « Pas encore ajouté », avec « Ajouter » pour qui le souhaite ; le moment
//     où elle devient nécessaire reste géré par `ensureContactInfo`.
// Rendu seul : écrans d'édition, feuille des coordonnées et contrôleurs
// existants, rien de nouveau côté serveur.
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/profile/my_pets_screen.dart';
import 'package:hopetsit/views/profile/my_rates_screen.dart';
import 'package:hopetsit/views/profile/widgets/contact_info_gate.dart'
    show showContactInfoSheet;
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/role_chip.dart' show roleAccentColor;

bool _isProvider0812(String role) => role == 'sitter' || role == 'walker';

/// Texte public de la fiche selon le rôle. Pure.
String publicFieldsKey0812(String role) =>
    _isProvider0812(role) ? 'h0812_public_provider' : 'h0812_public_owner';

/// Valeur affichée d'une coordonnée privée : la valeur, sinon « Pas encore
/// ajouté ». Pure.
String privateValue0812(String? raw) {
  final v = (raw ?? '').trim();
  return v.isEmpty ? 'h0812_not_added'.tr : v;
}

/// Rangée « Modifier mon profil » (plein) + geste du rôle (contour).
class ProfileTopActions0812 extends StatelessWidget {
  const ProfileTopActions0812({
    super.key,
    required this.role,
    required this.onEdit,
  });

  /// 'owner' | 'sitter' | 'walker'.
  final String role;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    final accent = roleAccentColor(role);
    final provider = _isProvider0812(role);
    return Row(
      children: <Widget>[
        Expanded(
          child: _ActionButton0812(
            key: const ValueKey<String>('profile0812_edit'),
            accent: accent,
            filled: true,
            icon: Icons.edit_rounded,
            label: 'h0812_edit_profile'.tr,
            onTap: onEdit,
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: _ActionButton0812(
            key: const ValueKey<String>('profile0812_second'),
            accent: accent,
            filled: false,
            icon: provider ? Icons.sell_rounded : Icons.pets_rounded,
            label: provider ? 'h0812_btn_rates'.tr : 'h0812_btn_pets'.tr,
            onTap: () => provider
                ? Get.to(() => MyRatesScreen(role: role))
                : Get.to(() => const MyPetsScreen()),
          ),
        ),
      ],
    );
  }
}

class _ActionButton0812 extends StatelessWidget {
  const _ActionButton0812({
    super.key,
    required this.accent,
    required this.filled,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final Color accent;
  final bool filled;
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final fg = filled ? Colors.white : AppColors.accentOn(context, accent);
    return Semantics(
      button: true,
      label: label,
      child: Material(
        color: filled ? accent : AppColors.card(context),
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 48),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: filled
                  ? null
                  : Border.all(color: accent.withValues(alpha: 0.45), width: 1.2),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                Icon(icon, size: 18, color: fg),
                const SizedBox(width: 6),
                // Jamais réduit ni coupé (raccord 657) : une langue longue
                // passe sur deux lignes, le bouton grandit.
                Flexible(
                  child: PoppinsText(
                    text: label,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: fg,
                    textAlign: TextAlign.center,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// « Ce que les autres voient » / « Privé, rien que pour toi ».
class ProfileVisibilityCard0812 extends StatelessWidget {
  const ProfileVisibilityCard0812({
    super.key,
    required this.role,
    required this.profile,
    this.onChanged,
  });

  final String role;
  final Rxn<ProfileModel> profile;

  /// Rechargement du profil après l'ajout d'une coordonnée.
  final Future<void> Function()? onChanged;

  Future<void> _add(BuildContext context, ProfileModel? p) async {
    final saved = await showContactInfoSheet(context, role: role, profile: p);
    if (saved == true && onChanged != null) await onChanged!();
  }

  @override
  Widget build(BuildContext context) {
    final accent = roleAccentColor(role);
    return Obx(() {
      final p = profile.value;
      return Container(
        key: const ValueKey<String>('profile0812_visibility'),
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
        decoration: BoxDecoration(
          color: AppColors.card(context),
          borderRadius: BorderRadius.circular(18),
          boxShadow: AppColors.cardShadow(context),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            _head(context, Icons.visibility_rounded, 'h0812_public_title'.tr, accent),
            const SizedBox(height: 6),
            InterText(
              text: publicFieldsKey0812(role).tr,
              fontSize: 12.5,
              color: AppColors.textSecondary(context),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Divider(
                height: 1,
                color: AppColors.softTint(AppColors.textSecondary(context), 0.15),
              ),
            ),
            _head(context, Icons.lock_rounded, 'h0812_private_title'.tr, accent),
            const SizedBox(height: 4),
            InterText(
              text: 'h0812_private_note'.tr,
              fontSize: 12,
              color: AppColors.textSecondary(context),
            ),
            const SizedBox(height: 6),
            _row(context, Icons.alternate_email_rounded, 'h0812_email'.tr,
                p?.email, accent, null),
            _row(context, Icons.phone_rounded, 'h0812_phone'.tr, p?.mobile,
                accent, () => _add(context, p)),
            _row(context, Icons.home_rounded, 'h0812_address'.tr, p?.address,
                accent, () => _add(context, p)),
          ],
        ),
      );
    });
  }

  Widget _head(BuildContext context, IconData icon, String title, Color accent) {
    return Row(
      children: <Widget>[
        Icon(icon, size: 18, color: AppColors.accentOn(context, accent)),
        const SizedBox(width: 8),
        Expanded(
          child: PoppinsText(
            text: title,
            fontSize: 14,
            fontWeight: FontWeight.w800,
            color: AppColors.textPrimary(context),
            maxLines: 2,
          ),
        ),
      ],
    );
  }

  Widget _row(
    BuildContext context,
    IconData icon,
    String label,
    String? raw,
    Color accent,
    VoidCallback? onAdd,
  ) {
    final missing = (raw ?? '').trim().isEmpty;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: <Widget>[
          Icon(icon, size: 16, color: AppColors.textSecondary(context)),
          const SizedBox(width: 8),
          // Libellé au-dessus de la valeur : rien n'est coupé, même en
          // allemand sur 320 pt (raccord 657).
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                InterText(
                  text: label,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textSecondary(context),
                ),
                InterText(
                  text: privateValue0812(raw),
                  fontSize: 13,
                  fontWeight: missing ? FontWeight.w400 : FontWeight.w600,
                  color: missing
                      ? AppColors.textSecondary(context)
                      : AppColors.textPrimary(context),
                ),
              ],
            ),
          ),
          if (missing && onAdd != null)
            InkWell(
              borderRadius: BorderRadius.circular(999),
              onTap: onAdd,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(8, 4, 4, 4),
                child: InterText(
                  text: 'h0812_add'.tr,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: AppColors.accentOn(context, accent),
                  maxLines: 1,
                ),
              ),
            ),
        ],
      ),
    );
  }
}
