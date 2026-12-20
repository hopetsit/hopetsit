// 655 (PAM, lot 3) — la présentation vidéo côté PROPRIÉTAIRE : bouton
// lecture sur la photo du candidat, pastille « Présentation vidéo · 0:24 »,
// feuille de lecture, lecteur en tête du profil et « Signaler cette vidéo ».
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/self_profiles_service.dart';
import 'package:hopetsit/services/video655_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/video655_player.dart';
import 'package:hopetsit/utils/de_nom667.dart';

const Color _green655 = Color(0xFF077A38);

/// 671 — la vidéo porte la couleur du métier : vert promeneur, bleu gardien.
Color videoColor671(String role) => role == 'walker' ? _green655 : const Color(0xFF215DEB);

/// La vidéo doit-elle s'afficher ? (interrupteur de l'app + champ présent)
bool showVideo655(PresentationVideo655? v) => Video655Flags.on && v != null && !v.hidden;

/// Photo + petit bouton lecture en bas à droite (comme le site).
class VideoAvatarPlay655 extends StatelessWidget {
  const VideoAvatarPlay655({
    super.key,
    required this.child,
    required this.video,
    required this.name,
    required this.onPlay,
    this.size = 18,
    this.color,
    this.center667 = false,
  });

  /// 667 — bouton lecture au CENTRE de la photo (vignettes de l'accueil), le
  /// coin bas-droit est pris par le cœur.
  final bool center667;

  final Widget child;
  final PresentationVideo655? video;
  final String name;
  final VoidCallback onPlay;
  final double size;

  /// Couleur du rond (celle du rôle) ; vert par défaut.
  final Color? color;

  @override
  Widget build(BuildContext context) {
    if (!showVideo655(video)) return child;
    if (center667) {
      return Stack(
        alignment: Alignment.center,
        children: <Widget>[
          child,
          Semantics(
            button: true,
            label: 'vid655_vid_play'.tr.nom667('{name}', name),
            excludeSemantics: true,
            child: GestureDetector(
              key: const ValueKey<String>('video655_avatar_play'),
              behavior: HitTestBehavior.opaque,
              onTap: onPlay,
              child: Padding(
                padding: const EdgeInsets.all(4),
                child: Container(
                  width: 30,
                  height: 30,
                  decoration: const BoxDecoration(color: Color(0x9E210702), shape: BoxShape.circle),
                  child: const Icon(Icons.play_arrow_rounded, size: 19, color: Colors.white),
                ),
              ),
            ),
          ),
        ],
      );
    }
    return Stack(
      clipBehavior: Clip.none,
      children: <Widget>[
        child,
        // 655 (lot 4) — en bas à droite, débordant de la photo (site 24) :
        // l'initiale reste lisible.
        Positioned(
          right: -10.w,
          bottom: -10.w,
          child: Semantics(
            button: true,
            label: 'vid655_vid_play'.tr.nom667('{name}', name),
            excludeSemantics: true,
            child: GestureDetector(
              key: const ValueKey<String>('video655_avatar_play'),
              behavior: HitTestBehavior.opaque,
              onTap: onPlay,
              child: Padding(
                // zone d'appui élargie (44 pt) sans grossir le dessin
                padding: EdgeInsets.all(6.w),
                child: Container(
                  width: size.w + 8.w,
                  height: size.w + 8.w,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    shape: BoxShape.circle,
                    border: Border.all(color: color ?? _green655, width: 1.6),
                    boxShadow: <BoxShadow>[
                      BoxShadow(
                        color: AppColors.shadow(0.14),
                        blurRadius: 4,
                        offset: const Offset(0, 1),
                      ),
                    ],
                  ),
                  child: Icon(Icons.play_arrow_rounded, size: size.w, color: color ?? _green655),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// Pastille « ▶ Présentation vidéo · 0:24 ».
class VideoBadge655 extends StatelessWidget {
  const VideoBadge655({super.key, required this.video, this.onTap, this.tint = _green655});
  final Color tint;
  final PresentationVideo655 video;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final Widget pill = Container(
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 4.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(tint, 0.10),
        borderRadius: BorderRadius.circular(20.r),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
        Container(
          width: 16.w,
          height: 16.w,
          decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
          child: Icon(Icons.play_arrow_rounded, size: 12.w, color: Colors.white),
        ),
        SizedBox(width: 5.w),
        Flexible(
          child: OneLine657(child: InterText(
            text: video.durationSec > 0
                ? '${'vid655_vid_badge'.tr} · ${videoClock655(video.durationSec)}'
                : 'vid655_vid_badge'.tr,
            fontSize: 12,
            fontWeight: FontWeight.w800,
            color: AppColors.accentOn(context, tint),
            maxLines: 1,
          )),
        ),
      ]),
    );
    if (onTap == null) return pill;
    return GestureDetector(key: const ValueKey<String>('video655_badge'), onTap: onTap, child: pill);
  }
}

/// Feuille de lecture ouverte depuis un candidat (mesure `app_cand_video_lue`).
Future<void> showVideoSheet655(
  BuildContext context, {
  required PresentationVideo655 video,
  required String name,
  required String role,
  required String providerId,
  VoidCallback? onFirstPlay,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AppColors.card(context),
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24.r))),
    builder: (ctx) => SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 12.h + MediaQuery.of(ctx).viewInsets.bottom),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Container(
                width: 40.w,
                height: 4.h,
                decoration: BoxDecoration(
                  color: AppColors.divider(ctx),
                  borderRadius: BorderRadius.circular(4.r),
                ),
              ),
              SizedBox(height: 12.h),
              Row(children: <Widget>[
                Expanded(
                  child: PoppinsText(
                    text: name,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(ctx),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                VideoBadge655(video: video, tint: videoColor671(role)),
                IconButton(
                  key: const ValueKey<String>('video655_sheet_close'),
                  tooltip: 'vid655_vid_report_cancel'.tr,
                  onPressed: () => Navigator.of(ctx).pop(),
                  icon: Icon(Icons.close_rounded, color: AppColors.textPrimary(ctx)),
                ),
              ]),
              SizedBox(height: 10.h),
              ConstrainedBox(
                // Clavier ouvert (motif du signalement) : lecteur réduit pour
                // garder « Envoyer le signalement » au-dessus du clavier.
                constraints: BoxConstraints(
                    maxHeight: MediaQuery.of(ctx).viewInsets.bottom > 0
                        ? MediaQuery.of(ctx).size.height * 0.18
                        : MediaQuery.of(ctx).size.height * 0.62),
                child: AspectRatio(
                  aspectRatio: 0.8,
                  child: Video655Player(
                    key: const ValueKey<String>('video655_sheet_player'),
                    video: video,
                    name: name,
                    playColor: videoColor671(role),
                    startOpen: true,
                    autoPlay: true,
                    onFirstPlay: onFirstPlay ?? () => track654(kEvCandVideoPlayed655),
                  ),
                ),
              ),
              SizedBox(height: 6.h),
              // Sa propre vidéo : pas de « Signaler » (le serveur refuserait).
              if (!SelfProfiles.isMe(providerId))
                VideoReportLink655(role: role, providerId: providerId),
            ],
          ),
        ),
      ),
    ),
  );
}

/// 655 lot 5 — VIGNETTE de la présentation vidéo : cadre de 200 × 250 pt au
/// plus (image recadrée), gros bouton lecture au centre, durée en bas à
/// droite. Le grand lecteur s'ouvre au toucher (jamais plein écran d'office).
class VideoThumb655 extends StatelessWidget {
  const VideoThumb655({
    super.key,
    required this.video,
    required this.name,
    required this.onTap,
    this.maxHeight = 250,
    this.color = _green655,
  });
  final PresentationVideo655 video;
  final String name;
  final VoidCallback onTap;
  final double maxHeight;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final double h = maxHeight;
    final double w = h * 0.8;
    return Semantics(
      button: true,
      label: 'vid655_vid_badge'.tr,
      child: GestureDetector(
        onTap: onTap,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: SizedBox(
            width: w,
            height: h,
            child: Stack(fit: StackFit.expand, children: <Widget>[
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: <Color>[color.withValues(alpha: 0.30), color.withValues(alpha: 0.65)],
                  ),
                ),
              ),
              if (video.thumbUrl.isNotEmpty)
                NetImage620(video.thumbUrl, fit: BoxFit.cover, width: w, height: h, cacheWidth: (w * 3).round()),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.center,
                    end: Alignment.bottomCenter,
                    colors: <Color>[Color(0x00210702), Color(0x8C210702)],
                  ),
                ),
              ),
              Center(
                child: Container(
                  width: 64,
                  height: 64,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.94),
                    shape: BoxShape.circle,
                    boxShadow: const <BoxShadow>[BoxShadow(color: Color(0x40210702), blurRadius: 14, offset: Offset(0, 4))],
                  ),
                  child: Icon(Icons.play_arrow_rounded, size: 40, color: color),
                ),
              ),
              if (video.durationSec > 0)
                Positioned(
                  right: 10,
                  bottom: 9,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                    decoration: BoxDecoration(color: const Color(0xB3210702), borderRadius: BorderRadius.circular(8)),
                    child: Text(
                      videoClock655(video.durationSec),
                      key: const ValueKey<String>('video655_thumb_duration'),
                      style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w800, fontFamily: 'Inter'),
                    ),
                  ),
                ),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Lecteur en tête du profil (mesure `app_profil_video_lue`).
class ProfileVideo655 extends StatelessWidget {
  const ProfileVideo655({
    super.key,
    required this.video,
    required this.name,
    required this.role,
    required this.providerId,
  });
  final PresentationVideo655? video;
  final String name;
  final String role;
  final String providerId;

  @override
  Widget build(BuildContext context) {
    final PresentationVideo655? v = video;
    if (!showVideo655(v)) return const SizedBox.shrink();
    return Padding(
      key: const ValueKey<String>('video655_profile'),
      padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 0),
      child: Column(
        children: <Widget>[
          // 655 lot 5 — vignette (cadre ≤ 250 pt), le grand lecteur s'ouvre au toucher.
          VideoThumb655(
            key: const ValueKey<String>('video655_profile_thumb'),
            video: v!,
            name: name,
            color: videoColor671(role),
            onTap: () => showVideoSheet655(context,
                video: v,
                name: name,
                role: role,
                providerId: providerId,
                onFirstPlay: () => track654(kEvProfileVideoPlayed655)),
          ),
          SizedBox(height: 4.h),
          // Sa propre vidéo : pas de « Signaler » (le serveur refuserait).
          if (!SelfProfiles.isMe(providerId))
            VideoReportLink655(role: role, providerId: providerId),
        ],
      ),
    );
  }
}

/// « Signaler cette vidéo » : lien, puis motif + Envoyer / Annuler en place.
class VideoReportLink655 extends StatefulWidget {
  const VideoReportLink655({super.key, required this.role, required this.providerId, this.service});
  final String role;
  final String providerId;
  final Video655Service? service;

  @override
  State<VideoReportLink655> createState() => _VideoReportLink655State();
}

class _VideoReportLink655State extends State<VideoReportLink655> {
  bool _open = false;
  bool _sending = false;
  String _msg = '';
  bool _done = false;
  final TextEditingController _reason = TextEditingController();
  final GlobalKey _buttons = GlobalKey();

  /// Garde les boutons à l'écran (ouverture, clavier qui monte).
  void _reveal() {
    for (final int ms in const <int>[50, 450]) {
      Future<void>.delayed(Duration(milliseconds: ms), () {
        final BuildContext? c = _buttons.currentContext;
        if (!mounted || c == null || !c.mounted) return;
        // ignore: use_build_context_synchronously
        Scrollable.ensureVisible(c,
            duration: const Duration(milliseconds: 200),
            alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd);
      });
    }
  }

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() {
      _sending = true;
      _msg = '';
    });
    final Video655Result r = await (widget.service ?? Video655Service())
        .report(role: widget.role, userId: widget.providerId, reason: _reason.text.trim());
    if (!mounted) return;
    final String code = r.ok ? 'OK' : r.code;
    setState(() {
      _sending = false;
      _msg = r.code == 'NET' ? 'vid655_err_net'.tr : videoReportText655(code);
      _done = videoReportDone655(code);
      if (_done) _open = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final Color red = AppColors.primaryColor;
    return Column(
      children: <Widget>[
        if (!_open && !_done)
          PawButton(
            key: const ValueKey<String>('video655_report'),
            label: 'vid655_vid_report'.tr,
            kind: PawButtonKind.link,
            color: AppColors.textSecondary(context),
            expand: false,
            onTap: () {
              setState(() {
                _open = true;
                _msg = '';
              });
              _reveal();
            },
          ),
        if (_open) ...<Widget>[
          SizedBox(height: 8.h),
          TextField(
            key: const ValueKey<String>('video655_report_reason'),
            controller: _reason,
            onTap: _reveal,
            maxLength: 300,
            maxLines: 3,
            minLines: 2,
            decoration: InputDecoration(
              hintText: 'vid655_vid_report_ph'.tr,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14.r)),
            ),
          ),
          Row(key: _buttons, children: <Widget>[
            Expanded(
              child: ActionPillButton(
                key: const ValueKey<String>('video655_report_cancel'),
                label: 'vid655_vid_report_cancel'.tr,
                tone: red,
                kind: ActionPillKind.outlined,
                expand: true,
                onPressed: () => setState(() => _open = false),
              ),
            ),
            SizedBox(width: 10.w),
            Expanded(
              child: ActionPillButton(
                key: const ValueKey<String>('video655_report_send'),
                label: 'vid655_vid_report_send'.tr,
                tone: red,
                expand: true,
                busy: _sending,
                onPressed: _sending ? null : _send,
              ),
            ),
          ]),
        ],
        if (_msg.isNotEmpty)
          Padding(
            padding: EdgeInsets.only(top: 8.h),
            child: InterText(
              key: const ValueKey<String>('video655_report_msg'),
              text: _msg,
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
              textAlign: TextAlign.center,
              color: _done ? AppColors.accentOn(context, _green655) : red,
            ),
          ),
      ],
    );
  }
}
