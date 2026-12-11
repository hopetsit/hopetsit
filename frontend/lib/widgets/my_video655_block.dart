// 655 (PAM, lot 3) — « Ma présentation vidéo » du gardien / promeneur.
// Même dessin que le site (captures site/32 à 38) : vide avec les 3 questions,
// aperçu avant l'envoi, envoi annulable avec %, en ligne, se prépare, masquée
// par l'équipe (raison), erreurs par code, fonction coupée (bloc absent).
import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:image_picker/image_picker.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/video655_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/video655_player.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Chemin de mesure du bloc.
const String kFunnelPathVideo655 = '/app/video';

/// Choix d'une vidéo (remplaçable par les tests et le pilote du banc).
typedef VideoPicker655 = Future<File?> Function(ImageSource source);

/// Pilote du banc (mode debug) : prochain fichier « choisi » sans le
/// sélecteur du système. Jamais utilisé par une version publiée.
File? debugNextVideo655;

Future<File?> _defaultPick655(ImageSource source) async {
  final File? forced = debugNextVideo655;
  if (forced != null) {
    debugNextVideo655 = null;
    return forced;
  }
  final XFile? x = await ImagePicker().pickVideo(
    source: source,
    maxDuration: const Duration(seconds: kVideoMaxSec655),
  );
  return x == null ? null : File(x.path);
}

enum _Stage655 { loading, idle, checking, preview, sending }

class MyVideo655Block extends StatefulWidget {
  const MyVideo655Block({
    super.key,
    required this.role,
    this.service,
    this.picker,
    this.bottomGap = 0,
  });

  /// 655 lot 5 — espace sous le bloc, porté PAR le bloc : quand la fonction
  /// se révèle coupée (réponse du serveur), plus aucun trou de 12 pt.
  final double bottomGap;

  /// 'sitter' | 'walker' (couleur du rôle).
  final String role;
  final Video655Service? service;
  final VideoPicker655? picker;

  @override
  State<MyVideo655Block> createState() => MyVideo655BlockState();
}

class MyVideo655BlockState extends State<MyVideo655Block> {
  late final Video655Service _svc = widget.service ?? Video655Service();
  _Stage655 _stage = _Stage655.loading;
  PresentationVideo655? _video;
  File? _picked;
  double? _pickedSec;
  int _pickedBytes = 0;
  double _pct = 0;
  Video655Cancel? _cancel;
  String _error = '';
  String _note = '';
  bool _noteGood = true;
  bool _busyDelete = false;

  Color get _accent => AppColors.roleAccent(widget.role);

  @override
  void initState() {
    super.initState();
    unawaited(reload());
  }

  /// Lot 8 (ZOE P2 n°8) — écran détruit pendant l'envoi : l'envoi s'arrête.
  @override
  void dispose() {
    _cancel?.cancel();
    super.dispose();
  }

  /// Relit ma vidéo (status, raison) depuis mon profil.
  Future<void> reload() async {
    final r = await _svc.mine();
    if (!mounted) return;
    // Pas de vidéo : la fonction est peut-être coupée (bloc retiré).
    if (r.ok && r.video == null && await _svc.isOff()) return _off();
    if (!mounted) return;
    setState(() {
      if (r.ok) _video = r.video;
      _stage = _Stage655.idle;
    });
  }

  void _off() {
    Video655Flags.serverOff = true;
    if (mounted) setState(() {});
  }

  Future<void> _pick(ImageSource source) async {
    setState(() {
      _error = '';
      _note = '';
    });
    File? f;
    try {
      f = await (widget.picker ?? _defaultPick655)(source);
    } catch (e) {
      if (!mounted) return;
      setState(
        () => _error = source == ImageSource.camera
            ? 'vid655_app_camera_off'.tr
            : 'vid655_app_pick_failed'.tr,
      );
      return;
    }
    if (f == null || !mounted) return;
    setState(() => _stage = _Stage655.checking);
    final int bytes = await f.length();
    final double? sec = await videoFileDurationSec655(f);
    if (!mounted) return;
    final String local = videoLocalCheck655(bytes: bytes, durationSec: sec);
    setState(() {
      if (local.isNotEmpty) {
        _error = local;
        _stage = _Stage655.idle;
        return;
      }
      _picked = f;
      _pickedSec = sec;
      _pickedBytes = bytes;
      _stage = _Stage655.preview;
    });
  }

  Future<void> _send() async {
    // Lot 8 (ZOE P2 n°8) — deux appuis dans la même image : un seul envoi.
    if (_stage == _Stage655.sending || _cancel != null) return;
    final File? f = _picked;
    if (f == null) return;
    final Video655Cancel c = Video655Cancel();
    setState(() {
      _cancel = c;
      _pct = 0;
      _stage = _Stage655.sending;
      _error = '';
    });
    final Video655Result r = await _svc.upload(
      f,
      cancel: c,
      onProgress: (p) {
        if (mounted) setState(() => _pct = p);
      },
    );
    if (!mounted) return;
    if (r.code == 'VIDEO_DISABLED') return _off();
    setState(() {
      _cancel = null;
      if (r.ok) {
        _video = r.video ?? _video;
        _picked = null;
        _stage = _Stage655.idle;
        // > 40 Mo : le serveur prépare la vidéo en tâche de fond.
        final bool big = _pickedBytes > 40 * 1024 * 1024;
        _note = big ? 'vid655_my_preparing'.tr : 'vid655_my_sent'.tr;
        _noteGood = true;
        track654(kEvVideoAdded655, path: kFunnelPathVideo655);
      } else if (r.code == 'CANCELLED') {
        _stage = _Stage655.preview;
      } else {
        // 655 — journal de l'app : échec d'envoi de la vidéo (code serveur).
        AppLog655.error('VIDEO_UPLOAD_${r.code}',
            screen: 'video_presentation',
            route: '/users/me/presentation-video',
            status: r.status == 0 ? null : r.status);
        _error = videoUploadErrorText655(
          r.code,
          maxMb: r.maxMb,
          maxSec: r.maxSec,
        );
        // trop longue / trop lourde / format : on rechoisit ; sinon on peut renvoyer la même.
        _stage =
            const {
              'VIDEO_TOO_LONG',
              'VIDEO_TOO_LARGE',
              'VIDEO_FORMAT',
              'VIDEO_RATE',
            }.contains(r.code)
            ? _Stage655.idle
            : _Stage655.preview;
        if (_stage == _Stage655.idle) _picked = null;
      }
    });
  }

  Future<void> _delete() async {
    final bool? yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: AppColors.card(ctx),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24.r)),
        child: Padding(
          padding: EdgeInsets.fromLTRB(20.w, 22.h, 20.w, 18.h),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              InterText(
                text: 'vid655_my_delete_confirm'.tr,
                fontSize: 15.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textPrimary(ctx),
              ),
              SizedBox(height: 18.h),
              Row(children: <Widget>[
                Expanded(
                  child: ActionPillButton(
                    key: const ValueKey<String>('video655_delete_no'),
                    label: 'vid655_my_delete_no'.tr,
                    tone: _accent,
                    kind: ActionPillKind.outlined,
                    expand: true,
                    onPressed: () => Navigator.of(ctx).pop(false),
                  ),
                ),
                SizedBox(width: 10.w),
                Expanded(
                  child: ActionPillButton(
                    key: const ValueKey<String>('video655_delete_yes'),
                    label: 'vid655_my_delete_yes'.tr,
                    tone: const Color(0xFFB42318),
                    expand: true,
                    onPressed: () => Navigator.of(ctx).pop(true),
                  ),
                ),
              ]),
            ],
          ),
        ),
      ),
    );
    if (yes != true || !mounted) return;
    setState(() {
      _busyDelete = true;
      _error = '';
      _note = '';
    });
    final Video655Result r = await _svc.delete();
    if (!mounted) return;
    if (r.code == 'VIDEO_DISABLED') return _off();
    setState(() {
      _busyDelete = false;
      if (r.ok) {
        _video = null;
        _note = 'vid655_my_deleted'.tr;
        _noteGood = true;
        track654(kEvVideoDeleted655, path: kFunnelPathVideo655);
      } else {
        _error = r.code == 'NET' ? 'vid655_err_net'.tr : 'vid655_err_delete'.tr;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!Video655Flags.on || Video655Flags.serverOff) {
      return const SizedBox.shrink(key: ValueKey<String>('video655_off'));
    }
    final Color a = _accent;
    final Color onA = AppColors.accentOn(context, a);
    final Widget block = Container(
      key: const ValueKey<String>('video655_block'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(16.w, 18.h, 16.w, 18.h),
      // 662 (Daniel 11/12 : « aucun gris ») — carte crème TEINTÉE du profil
      // (vert pâle promeneur, bleu pâle gardien ; encre foncée du profil en
      // sombre), filet du profil : plus de blanc pur ni de brun.
      decoration: BoxDecoration(
        color: _cardBg(context, a),
        borderRadius: BorderRadius.circular(24.r),
        border: Border.all(color: U661.lineFor(context, a)),
        boxShadow: <BoxShadow>[
          BoxShadow(
            color: a.withValues(alpha: 0.10),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          _header(context, a, onA),
          SizedBox(height: 14.h),
          ..._body(context, a, onA),
        ],
      ),
    );
    if (widget.bottomGap <= 0) return block;
    return Padding(padding: EdgeInsets.only(bottom: widget.bottomGap), child: block);
  }

  /// Messages (réussite / erreur), placés juste au-dessus des boutons,
  /// comme sur le site.
  List<Widget> _msgs() => <Widget>[
    if (_note.isNotEmpty) ...<Widget>[
      SizedBox(height: 10.h),
      InterText(
        key: const ValueKey<String>('video655_note'),
        text: _note,
        fontSize: 14,
        fontWeight: FontWeight.w700,
        color: _noteGood ? const Color(0xFF15803D) : const Color(0xFFB42318),
      ),
    ],
    if (_error.isNotEmpty) ...<Widget>[
      SizedBox(height: 10.h),
      Container(
        key: const ValueKey<String>('video655_error'),
        width: double.infinity,
        padding: EdgeInsets.all(12.w),
        decoration: BoxDecoration(
          color: const Color(0xFFB42318).withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(14.r),
        ),
        child: InterText(
          text: _error,
          fontSize: 14,
          fontWeight: FontWeight.w700,
          color: const Color(0xFFB42318),
        ),
      ),
    ],
  ];

  Widget _header(BuildContext context, Color a, Color onA) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Container(
          width: 46.w,
          height: 46.w,
          decoration: BoxDecoration(
            color: U661.quietFor(context, a),
            shape: BoxShape.circle,
          ),
          child: Icon(Icons.play_arrow_outlined, color: U661.accentDeep(context, a), size: 26.w),
        ),
        SizedBox(width: 12.w),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              PoppinsText(
                text: 'vid655_my_title'.tr,
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimary(context),
              ),
              SizedBox(height: 4.h),
              InterText(
                text: 'vid655_my_sub'.tr,
                fontSize: 13.5,
                height: 1.35,
                color: AppColors.textSecondary(context),
              ),
            ],
          ),
        ),
      ],
    );
  }

  List<Widget> _body(BuildContext context, Color a, Color onA) {
    switch (_stage) {
      case _Stage655.loading:
        return <Widget>[
          Center(
            child: SizedBox(
              width: 26.w,
              height: 26.w,
              child: CircularProgressIndicator(strokeWidth: 2.5, color: a),
            ),
          ),
        ];
      case _Stage655.checking:
        return <Widget>[
          ..._msgs(),
          Row(
            children: <Widget>[
              SizedBox(
                width: 18.w,
                height: 18.w,
                child: CircularProgressIndicator(strokeWidth: 2, color: a),
              ),
              SizedBox(width: 10.w),
              InterText(
                key: const ValueKey<String>('video655_checking'),
                text: 'vid655_my_checking'.tr,
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: AppColors.textPrimary(context),
              ),
            ],
          ),
        ];
      case _Stage655.preview:
        final String sec = _pickedSec != null
            ? ' · ${'vid655_vid_sec'.tr.replaceAll('{n}', _pickedSec!.round().toString())}'
            : '';
        return <Widget>[
          Center(
            child: FractionallySizedBox(
              widthFactor: 0.82,
              child: Video655Player(
                key: ValueKey<String>('video655_preview_${_picked?.path}'),
                video: null,
                localFile: _picked,
                startOpen: true,
                aspectRatio: 0.8,
                badge: '${'vid655_my_preview'.tr}$sec',
                badgeColor: onA,
              ),
            ),
          ),
          ..._msgs(),
          SizedBox(height: 14.h),
          Primary661(
            key: const ValueKey<String>('video655_send'),
            label: 'vid655_my_send'.tr,
            icon: Icons.check_rounded,
            accent: a,
            onTap: _send,
          ),
          SizedBox(height: 10.h),
          Secondary661(
            key: const ValueKey<String>('video655_other'),
            label: 'vid655_my_other'.tr,
            icon: Icons.video_library_outlined,
            accent: a,
            color: U661.accentDeep(context, a),
            onTap: () => _pick(ImageSource.gallery),
          ),
        ];
      case _Stage655.sending:
        final int pct = (_pct * 100).round();
        return <Widget>[
          InterText(
            key: const ValueKey<String>('video655_sending'),
            text: 'vid655_my_sending'.tr.replaceAll('{pct}', '$pct'),
            fontSize: 15,
            fontWeight: FontWeight.w800,
            color: onA,
          ),
          SizedBox(height: 8.h),
          ClipRRect(
            borderRadius: BorderRadius.circular(8.r),
            child: LinearProgressIndicator(
              value: _pct,
              minHeight: 10.h,
              color: a,
              backgroundColor: a.withValues(alpha: 0.14),
            ),
          ),
          SizedBox(height: 12.h),
          ActionPillButton(
            key: const ValueKey<String>('video655_cancel'),
            label: 'vid655_my_cancel'.tr,
            icon: Icons.close_rounded,
            tone: a,
            kind: ActionPillKind.outlined,
            expand: true,
            onPressed: () => _cancel?.cancel(),
          ),
        ];
      case _Stage655.idle:
        final PresentationVideo655? v = _video;
        if (v == null) return _empty(context, a, onA);
        return <Widget>[
          if (v.hidden) ...<Widget>[
            Container(
              key: const ValueKey<String>('video655_hidden'),
              width: double.infinity,
              padding: EdgeInsets.all(14.w),
              decoration: BoxDecoration(
                color: const Color(0xFFB42318).withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(16.r),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  InterText(
                    text: 'vid655_my_hidden'.tr,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w800,
                    color: const Color(0xFFB42318),
                  ),
                  if (v.hiddenReason.isNotEmpty) ...<Widget>[
                    SizedBox(height: 4.h),
                    InterText(
                      text: 'vid655_my_hidden_reason'.tr.replaceAll(
                        '{reason}',
                        v.hiddenReason,
                      ),
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textPrimary(context),
                    ),
                  ],
                  SizedBox(height: 4.h),
                  InterText(
                    text: 'vid655_my_hidden_next'.tr,
                    fontSize: 13.5,
                    color: AppColors.textSecondary(context),
                  ),
                ],
              ),
            ),
            SizedBox(height: 12.h),
          ],
          Center(
            child: FractionallySizedBox(
              widthFactor: 0.82,
              child: Video655Player(
                key: ValueKey<String>('video655_mine_${v.url}'),
                video: v,
                aspectRatio: 0.8,
              ),
            ),
          ),
          if (!v.hidden) ...<Widget>[
            SizedBox(height: 12.h),
            Container(
              key: const ValueKey<String>('video655_online'),
              padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 7.h),
              decoration: BoxDecoration(
                color: const Color(0xFF15803D).withValues(alpha: 0.10),
                borderRadius: BorderRadius.circular(20.r),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Icon(
                    Icons.check_rounded,
                    size: 16.sp,
                    color: const Color(0xFF15803D),
                  ),
                  SizedBox(width: 6.w),
                  Flexible(
                    child: InterText(
                      text: 'vid655_my_online'.tr.replaceAll(
                        '{n}',
                        '${v.durationSec}',
                      ),
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF15803D),
                    ),
                  ),
                ],
              ),
            ),
          ],
          ..._msgs(),
          SizedBox(height: 14.h),
          Primary661(
            key: const ValueKey<String>('video655_replace'),
            label: 'vid655_my_replace'.tr,
            icon: Icons.video_library_outlined,
            accent: a,
            onTap: () => _pick(ImageSource.gallery),
          ),
          SizedBox(height: 10.h),
          Secondary661(
            key: const ValueKey<String>('video655_film'),
            label: 'vid655_my_film'.tr,
            icon: Icons.videocam_outlined,
            accent: a,
            color: U661.accentDeep(context, a),
            onTap: () => _pick(ImageSource.camera),
          ),
          SizedBox(height: 6.h),
          Center(
            child: PawButton(
              key: const ValueKey<String>('video655_delete'),
              label: 'vid655_my_delete'.tr,
              kind: PawButtonKind.link,
              color: const Color(0xFFB42318),
              expand: false,
              enabled: !_busyDelete,
              onTap: _delete,
            ),
          ),
        ];
    }
  }

  /// 662 — fond de la carte : crème teintée du profil (clair) / encre foncée
  /// du profil (sombre).
  Color _cardBg(BuildContext context, Color a) => U661.dark(context)
      ? Color.lerp(const Color(0xFF0E0A09), a, 0.20)!
      : Color.lerp(Colors.white, a, 0.12)!;

  List<Widget> _empty(BuildContext context, Color a, Color onA) {
    Widget q(int n, String key) => Padding(
      padding: EdgeInsets.only(top: 8.h),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Container(
            width: 22.w,
            height: 22.w,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: a, shape: BoxShape.circle),
            child: InterText(
              text: '$n',
              fontSize: 12,
              fontWeight: FontWeight.w800,
              color: Colors.white,
            ),
          ),
          SizedBox(width: 10.w),
          Expanded(
            child: InterText(
              text: key.tr,
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: AppColors.textPrimary(context),
            ),
          ),
        ],
      ),
    );
    return <Widget>[
      Container(
        key: const ValueKey<String>('video655_empty'),
        width: double.infinity,
        padding: EdgeInsets.all(14.w),
        decoration: BoxDecoration(
          color: a.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(18.r),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            InterText(
              text: 'vid655_my_q_title'.tr,
              fontSize: 14,
              fontWeight: FontWeight.w800,
              color: onA,
            ),
            q(1, 'vid655_my_q1'),
            q(2, 'vid655_my_q2'),
            q(3, 'vid655_my_q3'),
          ],
        ),
      ),
      ..._msgs(),
      SizedBox(height: 14.h),
      Primary661(
        key: const ValueKey<String>('video655_pick'),
        label: 'vid655_my_pick'.tr,
        icon: Icons.video_library_outlined,
        accent: a,
        onTap: () => _pick(ImageSource.gallery),
      ),
      SizedBox(height: 10.h),
      Secondary661(
        key: const ValueKey<String>('video655_film'),
        label: 'vid655_my_film'.tr,
        icon: Icons.videocam_outlined,
        accent: a,
        color: U661.accentDeep(context, a),
        onTap: () => _pick(ImageSource.camera),
      ),
    ];
  }
}
