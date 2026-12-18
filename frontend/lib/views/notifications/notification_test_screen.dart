// v565 — Daniel (17/09) : « toutes les notifications Apple ne marchent pas ».
// Écran de contrôle, ouvert depuis Profil › Aide › « Tester mes notifications » :
//   1. état réel de l'appareil : autorisation système, jeton FCM présent et
//      enregistré côté serveur, bouton « Réenregistrer cet appareil » ;
//   2. envoi d'un test à SOI-MÊME pour CHAQUE type du catalogue serveur
//      (POST /notifications/test-fire { type }) → on doit voir la bannière
//      (app ouverte, en arrière-plan, fermée) puis, au tap, le bon écran.
// Sert de preuve type par type sur un vrai iPhone / Android.
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667;
import 'package:hopetsit/views/shared/widgets/bar667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:permission_handler/permission_handler.dart' show openAppSettings;
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_dialog_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/services/app_log655.dart';

class NotificationTestScreen extends StatefulWidget {
  const NotificationTestScreen({super.key});

  @override
  State<NotificationTestScreen> createState() => _NotificationTestScreenState();
}

class _NotificationTestScreenState extends State<NotificationTestScreen> {
  List<String> _types = const [];
  Map<String, String> _titles = const {};
  bool _loading = true;
  String? _busyType;
  AuthorizationStatus? _perm;
  String? _token;

  ApiClient get _api =>
      Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final settings = await FirebaseMessaging.instance.getNotificationSettings();
      _perm = settings.authorizationStatus;
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'notification_test_screen', error: e, stack: st);
      _perm = null;
    }
    try {
      _token = Get.isRegistered<PushNotificationService>()
          ? Get.find<PushNotificationService>().fcmToken.value
          : await FirebaseMessaging.instance.getToken();
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'notification_test_screen', error: e, stack: st);
      _token = null;
    }
    try {
      // v566 — `items: [{type, title}]` = titre du gabarit dans la langue courante ;
      // `types` (liste de chaînes) reste le repli si le serveur n'est pas à jour.
      final res = await _api.get(
        '/notifications/test-types',
        queryParameters: {'lang': LocalizationService.getCurrentLanguageCode()},
        requiresAuth: true,
      );
      final list = (res is Map ? res['types'] : null) as List? ?? const [];
      final parsed = <String>[];
      final titles = <String, String>{};
      for (final e in list) {
        if (e is Map) {
          final t = (e['type'] ?? '').toString();
          if (t.isEmpty) continue;
          parsed.add(t);
          final title = (e['title'] ?? '').toString().trim();
          if (title.isNotEmpty) titles[t] = title;
        } else {
          parsed.add(e.toString());
        }
      }
      final items = res is Map ? res['items'] : null;
      if (items is List) {
        for (final e in items) {
          if (e is! Map) continue;
          final t = (e['type'] ?? '').toString();
          final title = (e['title'] ?? '').toString().trim();
          if (t.isNotEmpty && title.isNotEmpty) titles[t] = title;
        }
      }
      _types = parsed;
      _titles = titles;
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'notification_test_screen', error: e, stack: st);
      _types = const [];
      _titles = const {};
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _reRegister() async {
    setState(() => _busyType = '__register__');
    try {
      if (Get.isRegistered<PushNotificationService>()) {
        await Get.find<PushNotificationService>().reRegisterAfterLogin();
      }
      await FirebaseMessaging.instance.requestPermission(alert: true, badge: true, sound: true);
      await _load();
      CustomSnackbar.showSuccess(
          title: 'notif_test_title'.tr, message: 'notif_test_reregistered'.tr);
    } catch (e) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: e.toString());
    } finally {
      if (mounted) setState(() => _busyType = null);
    }
  }

  Future<void> _fire(String type) async {
    setState(() => _busyType = type);
    try {
      await _api.post('/notifications/test-fire',
          body: {'type': type}, requiresAuth: true);
      CustomSnackbar.showSuccess(
          title: _label(type), message: 'notif_test_fire_ok'.tr);
    } catch (e) {
      CustomSnackbar.showError(title: 'notif_test_fire_err'.tr, message: e.toString());
    } finally {
      if (mounted) setState(() => _busyType = null);
    }
  }

  /// Catégorie (même mappage que le serveur, docs/v565_contracts.md §2).
  String _category(String type) {
    final t = type.toLowerCase();
    if (t.contains('message') || t.contains('chat')) return 'messages';
    if (t.startsWith('payment') || t.startsWith('payout') || t.startsWith('withdrawal') ||
        t.contains('wallet') || t == 'kyc_payment_succeeded' || t == 'referral_credited') {
      return 'payments';
    }
    if (t.startsWith('friend') || t.startsWith('family')) return 'friends';
    if (t.contains('sighting') || t.contains('sos') || t.contains('boost')) return 'pawmap';
    if (t.startsWith('live_')) return 'live';
    if (t == 'new_review' || t.contains('achieved')) return 'reviews';
    if (t.startsWith('subscription') || t.startsWith('kyc_')) return 'subscriptions';
    return 'bookings';
  }

  String _label(String type) =>
      _titles[type] ?? type.toLowerCase().replaceAll('_', ' ').trim();

  @override
  Widget build(BuildContext context) {
    final accent = AppColors.activeRoleAccent();
    final grouped = <String, List<String>>{};
    for (final t in _types) {
      grouped.putIfAbsent(_category(t), () => []).add(t);
    }
    const order = ['messages', 'bookings', 'payments', 'friends', 'pawmap', 'live', 'reviews', 'subscriptions'];
    final permOk = _perm == AuthorizationStatus.authorized ||
        _perm == AuthorizationStatus.provisional;
    final tokenOk = (_token ?? '').isNotEmpty;

    // 667 (lot A) — barre du nouveau design, fond crème à pattes, boutons du
    // kit (mêmes clés, mêmes actions), titres sans capitales.
    return Scaffold(
      backgroundColor: D667.page(context),
      appBar: bar667(context, 'notif_test_title'.tr),
      body: HomeBackdrop667(
          accent: accent,
          child: _loading
          // v573 — spinner thémé (couleur du rôle) au lieu du spinner nu.
          ? Center(child: AppSpinner(size: 28.w, color: accent))
          : ListView(
              // v569 — dernier bouton d'envoi au-dessus de la barre système.
              padding: EdgeInsets.fromLTRB(
                  16.w, 12.h, 16.w, 32.h + appBottomInset(context)),
              children: [
                Container(
                  padding: EdgeInsets.all(14.w),
                  decoration: BoxDecoration(
                    color: D667.card(context),
                    borderRadius: BorderRadius.circular(D667.rCard),
                    boxShadow: D667.cardShadow(context, accent),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('notif_test_device'.tr, style: pop667(size: 16, color: D667.ink(context))),
                      SizedBox(height: 8.h),
                      _statusRow(context, permOk,
                          permOk ? 'notif_test_perm_granted'.tr : 'notif_test_perm_denied'.tr),
                      SizedBox(height: 6.h),
                      _statusRow(context, tokenOk,
                          tokenOk ? 'notif_test_token_ok'.tr : 'notif_test_token_missing'.tr),
                      SizedBox(height: 12.h),
                      // v573 — boutons du kit (`CustomButton`) : principal
                      // plein, secondaire contour. Plus d'`ElevatedButton` /
                      // `TextButton` stylés à la main.
                      Primary661(
                        key: const ValueKey<String>('notif_test_reregister'),
                        label: 'notif_test_reregister'.tr,
                        icon: Icons.sync_rounded,
                        accent: accent,
                        loading: _busyType == '__register__',
                        onTap: _busyType == null ? _reRegister : null,
                      ),
                      // v566 — autorisation refusée : le système ne redemande plus,
                      // seul un passage par les Réglages la rétablit.
                      if (!permOk) ...[
                        SizedBox(height: 8.h),
                        Secondary661(
                          key: const ValueKey<String>('notif_test_settings'),
                          label: 'notif_test_open_settings'.tr,
                          icon: Icons.settings_outlined,
                          accent: accent,
                          onTap: () => openAppSettings(),
                        ),
                      ],
                    ],
                  ),
                ),
                SizedBox(height: 14.h),
                InterText(
                    text: 'notif_test_hint'.tr,
                    fontSize: 13,
                    color: D667.soft(context)),
                SizedBox(height: 8.h),
                for (final cat in order)
                  if (grouped[cat] != null && grouped[cat]!.isNotEmpty) ...[
                    Padding(
                      padding: EdgeInsets.only(top: 14.h, bottom: 6.h),
                      child: Text('notif_cat_$cat'.tr, style: pop667(size: 16, color: D667.ink(context))),
                    ),
                    for (final t in grouped[cat]!)
                      _typeTile(context, t, accent),
                  ],
                if (_types.isEmpty)
                  Padding(
                    padding: EdgeInsets.only(top: 24.h),
                    child: Center(
                      child: InterText(
                          text: 'notif_test_fire_err'.tr,
                          fontSize: 13.5,
                          textAlign: TextAlign.center,
                          color: D667.soft(context)),
                    ),
                  ),
              ],
            ),
        ),
    );
  }

  Widget _statusRow(BuildContext context, bool ok, String label) {
    // v573 — vert / rouge passés par `accentOn` : lisibles en mode sombre.
    final Color c = AppColors.accentOn(
        context, ok ? const Color(0xFF078A3C) : AppColors.errorColor);
    return Row(children: [
      Icon(ok ? Icons.check_circle_rounded : Icons.error_rounded,
          size: 18, color: c),
      SizedBox(width: 8.w),
      Expanded(
        child: InterText(
            text: label, fontSize: 13, color: D667.ink(context)),
      ),
    ]);
  }

  /// v573 — rangée maison (style du kit Profil) au lieu du `ListTile` :
  /// libellé + identifiant technique + pastille d'envoi à l'accent du rôle.
  Widget _typeTile(BuildContext context, String type, Color accent) {
    final busy = _busyType == type;
    final Color on = D667.onTint(context, accent);
    return Container(
      margin: EdgeInsets.only(bottom: 8.h),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(20),
        boxShadow: D667.cardShadow(context, accent),
      ),
      clipBehavior: Clip.antiAlias,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: _busyType == null ? () => _fire(type) : null,
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 11.h),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      InterText(
                          text: _label(type),
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: D667.ink(context),
                          maxLines: 4),
                      SizedBox(height: 2.h),
                      InterText(
                          text: type,
                          fontSize: 10.sp,
                          color: AppColors.textSecondary(context),
                          maxLines: 4),
                    ],
                  ),
                ),
                SizedBox(width: 10.w),
                Container(
                  width: 34.w,
                  height: 34.w,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: D667.tint(context, accent),
                    shape: BoxShape.circle,
                  ),
                  child: busy
                      ? AppSpinner(size: 17.w, color: on, strokeWidth: 2)
                      : Icon(Icons.send_rounded, color: on, size: 17.sp),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
