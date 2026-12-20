// v590 (26/09) — handoff « Améliorer boutons et profil PawMap » §2 et §4.
//
// La CARTE FOCUS : 1er appui sur un marqueur (personne, ami, moi, demande)
// → la carte zoome sur lui et cette carte fixe apparaît en haut, entre les
// deux barres. « Profil › » (ou un 2e appui sur le marqueur) ouvre la fiche
// existante de l'app ; ✕ ferme et ramène la carte au cadrage d'avant.
// Remplace l'étiquette « Prénom · Voir le profil » qui débordait au zoom.

import 'package:hopetsit/utils/app_colors.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../utils/pawmap_theme.dart';
import '../../../utils/video655.dart' show PresentationVideo655;
import '../../../widgets/video655_owner.dart' show VideoAvatarPlay655;
import 'pawmap_jewel.dart';
import '../../../widgets/paw_rank611.dart';
import '../../../widgets/paw_pins618.dart';

class PawFocusInfo {
  const PawFocusInfo({
    required this.key,
    required this.name,
    required this.role,
    required this.info,
    required this.onOpen,
    this.avatar = '',
    this.live = false,
    this.friend = false,
    this.icon,
    this.roles = const <String>[],
    this.verified = false,
    this.rank,
    this.pins, // 618
    this.video,
    this.onPlayVideo,
  });

  /// 655 (lot 8) — vidéo de présentation (gardien / promeneur vu par un
  /// propriétaire) : bouton lecture sur la photo, rien sinon.
  final PresentationVideo655? video;
  final VoidCallback? onPlayVideo;

  /// 611 — rang de la personne (Chiot → Légende), null = inconnu.
  final PawRank611? rank;
  final PawPins618? pins; // 618

  /// 609 — identité vérifiée (KYC) : pastille « ✓ Vérifié » à côté du nom.
  final bool verified;

  /// v594 — tous les rôles de la personne (bouton « Profil » multicolore).
  final List<String> roles;

  /// Identifiant du marqueur (id de la personne, `req:<id>`, `me`).
  final String key;
  final String name;

  /// owner | sitter | walker (couleur de l'anneau et du bouton « Profil »).
  final String role;
  final String info;
  final String avatar;
  final bool live;
  final bool friend;

  /// Icône quand il n'y a pas de photo (demande : maison ; sinon patte).
  final IconData? icon;
  final VoidCallback onOpen;
}

class PawFocusCard extends StatelessWidget {
  const PawFocusCard({super.key, required this.info, required this.onClose});

  final PawFocusInfo info;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    final PawJewelPalette pal = info.friend
        ? const PawJewelPalette(
            Color(0xFFFE84A7), Color(0xFFFD5686), Color(0xFFEA356D))
        : pawJewelForRole(info.role);
    final Color ink = dark ? const Color(0xFFFFEDE1) : const Color(0xFF231310);
    final Color sub = dark ? const Color(0xFFCB9E8A) : const Color(0xFF77442F);
    return TweenAnimationBuilder<double>(
      key: ValueKey<String>('pawmap_focus_${info.key}'),
      tween: Tween<double>(begin: 0, end: 1),
      duration: const Duration(milliseconds: 320),
      curve: Curves.easeOutCubic,
      builder: (ctx, t, child) => Opacity(
        opacity: t,
        child: Transform.translate(
          offset: Offset(0, -8 * (1 - t)),
          child: Transform.scale(scale: 0.97 + 0.03 * t, child: child),
        ),
      ),
      child: Semantics(
        container: true,
        label: '${info.name}. ${info.info}',
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: info.onOpen,
          child: Container(
            padding: const EdgeInsets.fromLTRB(8, 8, 8, 8),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: dark
                    ? const [Color(0xEB33201A), Color(0xE6210702)]
                    : const [Color(0xF2FFFFFF), Color(0xE0FFEBDE)],
              ),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(
                color: dark
                    ? Colors.white.withValues(alpha: 0.08)
                    : const Color(0xFF942905).withValues(alpha: 0.08),
              ),
              boxShadow: [
                BoxShadow(
                  color: AppColors.shadow(0.45),
                  blurRadius: 30,
                  spreadRadius: -14,
                  offset: const Offset(0, 14),
                ),
              ],
            ),
            // 612 (capture 3 : « Cam Chet… », « Jeune chi… ») — le bouton
            // « Profil › » passe SOUS la ligne, sur toute la largeur : le nom,
            // le rang et l'état gagnent ~85 px et ne sont plus coupés.
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
            Row(
              children: [
                VideoAvatarPlay655(
                  key: const ValueKey<String>('focus_video655'),
                  video: info.onPlayVideo == null ? null : info.video,
                  name: info.name,
                  color: pal.dark,
                  size: 16,
                  onPlay: info.onPlayVideo ?? () {},
                  child: _avatar(pal),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Flexible(
                            child: Text(
                              info.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: GoogleFonts.poppins(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                                color: ink,
                                height: 1.2,
                              ),
                            ),
                          ),
                          if (info.verified) ...[
                            const SizedBox(width: 5),
                            // 671 (ZOE) — la coche seule : le nom n'est plus coupé (« Olivia … ») ; le mot est lu par les lecteurs d'écran.
                            Semantics(
                              label: 'identity_badge_verified'.tr,
                              child: const Icon(Icons.verified_rounded, key: ValueKey<String>('pawmap_focus_verified'), size: 17, color: Color(0xFF215DEB)),
                            ),
                          ],
                          if (info.live) ...[
                            const SizedBox(width: 6),
                            Container(
                              width: 8,
                              height: 8,
                              decoration: const BoxDecoration(
                                color: Color(0xFF078A3C),
                                shape: BoxShape.circle,
                              ),
                            ),
                          ],
                        ],
                      ),
                      if (info.rank != null || info.pins != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 3, bottom: 1),
                          child: Row(mainAxisSize: MainAxisSize.min, children: [
                            if (info.rank != null)
                              Flexible(
                                child: PawRankPill611(
                                  key: const ValueKey<String>('pawmap_focus_rank'),
                                  rank: info.rank!,
                                  compact: true,
                                ),
                              ),
                            // 618 — pins (disques seuls) à côté du rang.
                            if (info.pins != null) ...[
                              if (info.rank != null) const SizedBox(width: 5),
                              PawPinsRow618(
                                  key: const ValueKey<String>('pawmap_focus_pins'),
                                  pins: info.pins!,
                                  compact: true),
                            ],
                          ]),
                        ),
                      if (info.info.isNotEmpty)
                        Text(
                          info.info,
                          // 612 — « En balade · 167 m… » était coupé (capture 11).
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: GoogleFonts.poppins(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w500,
                            color: sub,
                            height: 1.3,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 6),
                // ✕ fermer : 30 px, fond carte, liseré 1 px.
                Semantics(
                  button: true,
                  label: 'pawmap590_focus_close'.tr,
                  child: GestureDetector(
                    key: const ValueKey<String>('pawmap_focus_close'),
                    behavior: HitTestBehavior.opaque,
                    onTap: onClose,
                    child: SizedBox(
                      width: 36,
                      height: 44,
                      child: Center(
                        child: Container(
                          width: 30,
                          height: 30,
                          decoration: BoxDecoration(
                            color: dark ? const Color(0xFF33201A) : Colors.white,
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: dark
                                  ? Colors.white.withValues(alpha: 0.12)
                                  : const Color(0xFF942905).withValues(alpha: 0.12),
                            ),
                          ),
                          child: PawSymbol(PawSymbols.close, size: 16, color: sub),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
                GestureDetector(
              key: const ValueKey<String>('pawmap_focus_open'),
              onTap: info.onOpen,
              child: Container(
                height: 34,
                alignment: Alignment.center,
                padding: const EdgeInsets.fromLTRB(12, 0, 6, 0),
                decoration: BoxDecoration(
                  gradient: info.roles.length > 1
                      ? pawRolesGradient(info.roles)
                      : pawJewelForRole(info.role).gradient,
                  borderRadius: BorderRadius.circular(17),
                  boxShadow: [
                    BoxShadow(
                      color: pal.mid.withValues(alpha: 0.5),
                      blurRadius: 10,
                      spreadRadius: -4,
                      offset: const Offset(0, 5),
                    ),
                  ],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'pawmap590_focus_profile'.tr,
                      maxLines: 1,
                      style: GoogleFonts.poppins(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                    const PawSymbol(PawSymbols.chevronRight, size: 18),
                  ],
                ),
              ),
            ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _avatar(PawJewelPalette pal) {
    final bool hasPhoto = info.avatar.startsWith('http');
    return Container(
      width: 42,
      height: 42,
      padding: const EdgeInsets.all(2.5),
      decoration: BoxDecoration(shape: BoxShape.circle, gradient: pal.gradient),
      child: Container(
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white,
        ),
        padding: const EdgeInsets.all(1.5),
        child: ClipOval(
          child: hasPhoto
              ? CachedNetworkImage(
                  imageUrl: info.avatar,
                  fit: BoxFit.cover,
                  memCacheWidth: 150,
                  errorWidget: (_, __, ___) => _fallback(pal),
                  placeholder: (_, __) => _fallback(pal),
                )
              : _fallback(pal),
        ),
      ),
    );
  }

  Widget _fallback(PawJewelPalette pal) => DecoratedBox(
        decoration: BoxDecoration(gradient: pal.gradient),
        child: Center(
          child: PawSymbol(info.icon ?? Icons.pets_rounded, size: 18),
        ),
      );
}

/// 609 — pastille « ✓ Vérifié » (identité vérifiée), même bleu que la coche
/// de l'épingle et de l'avatar de la fiche publique.
class PawVerifiedPill extends StatelessWidget {
  const PawVerifiedPill({super.key});

  @override
  Widget build(BuildContext context) => Semantics(
        label: 'pawmap_member_verified'.tr,
        child: Container(
          padding: const EdgeInsets.fromLTRB(4, 2, 7, 2),
          decoration: BoxDecoration(
            color: const Color(0xFFEAF1FF),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: const Color(0xFF2B6AFD).withValues(alpha: 0.35)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.verified_rounded, size: 13, color: Color(0xFF2B6AFD)),
              const SizedBox(width: 3),
              Text(
                'v609_verified_short'.tr,
                style: GoogleFonts.poppins(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF1B50CC),
                  height: 1.1,
                ),
              ),
            ],
          ),
        ),
      );
}
