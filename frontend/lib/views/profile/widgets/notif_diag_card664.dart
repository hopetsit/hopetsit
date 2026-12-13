import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/notif_diag664.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/notifications/notification_test_screen.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:permission_handler/permission_handler.dart' show openAppSettings;

/// 664 — carte « Sur ce téléphone » : ce qui empêche une notification de s'afficher ou de sonner, relu au retour des
/// réglages du téléphone, avec un essai réel en un appui.
class NotifDiagCard664 extends StatefulWidget {
  const NotifDiagCard664({super.key, required this.accent, required this.sound, this.showTry = true});

  final Color accent;
  final String sound;
  final bool showTry;

  @override
  State<NotifDiagCard664> createState() => _NotifDiagCard664State();
}

class _NotifDiagCard664State extends State<NotifDiagCard664> with WidgetsBindingObserver {
  List<NotifIssue664>? _issues;
  bool _read = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void didUpdateWidget(NotifDiagCard664 old) {
    super.didUpdateWidget(old);
    if (old.sound != widget.sound) _load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _load();
  }

  Future<void> _load() async {
    final r = await NotifDiag664.read(widget.sound);
    if (!mounted) return;
    setState(() {
      _issues = r;
      _read = true;
    });
  }

  static const Map<NotifIssue664, String> _keys = <NotifIssue664, String>{
    NotifIssue664.denied: 'diag664_denied',
    NotifIssue664.bannersOff: 'diag664_banners_off',
    NotifIssue664.soundOff: 'diag664_sound_off',
    NotifIssue664.lockScreenOff: 'diag664_lock_off',
    NotifIssue664.focusBlocks: 'diag664_focus_blocks',
    NotifIssue664.channelOff: 'diag664_channel_off',
  };

  Widget _line(BuildContext context, {required bool ok, required String text}) {
    final Color c = AppColors.accentOn(context, ok ? AppColors.greenColor : AppColors.errorColor);
    return Padding(
      padding: EdgeInsets.only(bottom: 8.h),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Icon(ok ? Icons.check_circle_rounded : Icons.error_rounded, size: 18.sp, color: c),
          SizedBox(width: 9.w),
          Expanded(
            child: InterText(text: text, fontSize: 13.sp, height: 1.35, color: AppColors.textPrimary(context)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!_read) return const SizedBox.shrink();
    final issues = _issues;
    final bool ios = !kIsWeb && Platform.isIOS;
    return ProfileGroupCard(
      children: <Widget>[
        Padding(
          key: const ValueKey<String>('diag664_card'),
          padding: EdgeInsets.fromLTRB(14.w, 13.h, 14.w, 6.h),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              if (issues != null && issues.isEmpty) _line(context, ok: true, text: 'diag664_ok'.tr),
              for (final i in issues ?? const <NotifIssue664>[]) _line(context, ok: false, text: _keys[i]!.tr),
              InterText(
                text: (ios ? 'diag664_focus_ios' : 'diag664_focus_android').tr,
                fontSize: 12.5.sp,
                height: 1.4,
                color: AppColors.textSecondaryStrong(context),
              ),
              SizedBox(height: 8.h),
            ],
          ),
        ),
        ProfileRow(
          icon: Icons.settings_rounded,
          title: 'diag664_open_settings'.tr,
          color: widget.accent,
          onTap: () => openAppSettings(),
        ),
        if (widget.showTry)
          ProfileRow(
            icon: Icons.notifications_active_rounded,
            title: 'diag664_try'.tr,
            color: widget.accent,
            onTap: () => Get.to(() => const NotificationTestScreen()),
          ),
      ],
    );
  }
}
