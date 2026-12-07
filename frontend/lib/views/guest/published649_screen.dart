// 649 (PAM, ordre de Daniel du 29/11/2026) — « Demande publiée ».
//
// L'écran qui suit une publication : combien de gardiens sont prévenus, la
// suite en 3 gestes, et LA question des notifications posée à ce moment-là
// (« pour être prévenu dès qu'un gardien répond ») — plus au lancement.
// Mesure du 27/11 : avec l'app, 3 propriétaires sur 3 répondent aux
// gardiens ; sans notification, la réponse du gardien n'est jamais vue.
import 'package:firebase_messaging/firebase_messaging.dart'
    show AuthorizationStatus;
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/services/meta_events_service.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/guest/need649_screen.dart' show countryName650;
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/paw_button_kit.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';

/// Phrase « N gardiens prévenus » (promenade → promeneurs). Pure.
///
/// 652 (accord de Daniel du 02/12/2026) — dire honnêtement où on en est,
/// selon le nombre RÉEL renvoyé par le serveur (`notified`) :
///   · absent → le texte d'avant (jamais de chiffre inventé) ;
///   · 0 → « Pas encore de gardien près de chez toi… » ;
///   · 1 à 9 → « N gardiens prévenus près de chez toi. Les réponses peuvent
///     prendre un peu de temps. » ;
///   · 10 et plus → « N gardiens prévenus. Les premières réponses arrivent
///     souvent en quelques heures. »
const int kManyNotified652 = 10;
String notifiedLine649(int? notified, String service) {
  final walk = service == 'promenade' || service == 'dog_walking';
  final w = walk ? '_walk' : '';
  if (notified == null) return 'need649_done_zero'.tr;
  if (notified <= 0) return 'need652_done_zero$w'.tr;
  if (notified == 1) return 'need652_done_few_one$w'.tr;
  final key = notified < kManyNotified652 ? 'need652_done_few$w' : 'need652_done_many$w';
  return key.tr.replaceAll('{n}', notified.toString());
}

/// 652 — 1re étape sous la phrase : le texte d'avant quand le serveur n'a pas
/// donné de chiffre (ou demande déjà en ligne) ; sinon une étape qui ne
/// promet pas de délai (« souvent dans l'heure » contredisait « les réponses
/// peuvent prendre un peu de temps »). Pure.
String step1Key652(Published649 done) {
  if (done.alreadyOnline || done.notified == null) return 'need649_done_step1';
  return done.notified! <= 0 ? 'need652_step1_zero' : 'need652_step1';
}

/// 650 — « Placée à Dallas (États-Unis) » : la ville où la demande est en
/// ligne ; le pays en toutes lettres seulement s'il diffère de celui du
/// téléphone. '' si le serveur n'a pas dit la ville. Pure (aux traductions près).
String placeLine650(Published649 done) {
  final city = done.city.trim();
  if (city.isEmpty) return '';
  final abroad = done.country.isNotEmpty &&
      done.phoneCountry.isNotEmpty &&
      done.country != done.phoneCountry;
  if (!abroad) return 'need650_done_place'.tr.replaceAll('{city}', city);
  return 'need650_done_place_country'
      .tr
      .replaceAll('{city}', city)
      .replaceAll('{country}', countryName650(done.country));
}

class Published649Screen extends StatefulWidget {
  const Published649Screen({
    super.key,
    required this.done,
    this.statusReader,
    this.permissionRequester,
  });
  final Published649 done;

  /// Tests : état de l'autorisation (null = illisible).
  final Future<AuthorizationStatus?> Function()? statusReader;

  /// Tests : pose la fenêtre système, renvoie vrai si c'est accordé.
  final Future<bool> Function()? permissionRequester;

  @override
  State<Published649Screen> createState() => _Published649ScreenState();
}

class _Published649ScreenState extends State<Published649Screen> {
  /// null = lecture en cours ; vrai = il faut encore demander.
  bool? _mustAsk;
  bool _granted = false;
  bool _asking = false;

  @override
  void initState() {
    super.initState();
    FirebaseAnalyticsService.instance.logFunnel('need649_done_shown');
    _readStatus();
  }

  @override
  void dispose() {
    // La question générale de l'entrée peut reprendre aux prochains passages.
    PushNotificationService.deferEntryAsk649 = false;
    LocationService.deferPrompt649 = false;
    // 650 — la question des notifications a sa réponse (ou « Plus tard ») :
    // c'est le tour de la fenêtre « suivi » d'Apple, si elle n'a pas encore
    // été posée. Les événements Meta de cette publication partent si la
    // personne autorise.
    // ignore: discarded_futures
    MetaEventsService.instance.requestTrackingAfterEntry();
    super.dispose();
  }

  PushNotificationService? get _push => Get.isRegistered<PushNotificationService>()
      ? Get.find<PushNotificationService>()
      : null;

  Future<void> _readStatus() async {
    AuthorizationStatus? st;
    try {
      st = await (widget.statusReader?.call() ?? _push?.authorizationStatus());
    } catch (_) {
      st = null;
    }
    if (!mounted) return;
    setState(() {
      _granted = st == AuthorizationStatus.authorized ||
          st == AuthorizationStatus.provisional;
      // Seulement si la personne n'a jamais répondu : un refus déjà donné
      // n'est pas redemandé ici (le rappel de l'accueil s'en charge).
      _mustAsk = st != null && PushNotificationService.isUndecided(st);
    });
  }

  Future<void> _allow() async {
    if (_asking) return;
    setState(() => _asking = true);
    bool ok = false;
    try {
      ok = await (widget.permissionRequester?.call() ??
          _push?.requestFromNudge622() ??
          Future<bool>.value(false));
    } catch (_) {
      ok = false;
    }
    FirebaseAnalyticsService.instance
        .logFunnel('need649_notif_answer', params: {'granted': ok ? 1 : 0});
    if (!mounted) return;
    setState(() {
      _asking = false;
      _granted = ok;
      _mustAsk = false;
    });
  }

  void _seeRequest() {
    try {
      if (Get.isRegistered<PostsController>()) {
        Get.find<PostsController>().refreshPosts();
      }
    } catch (_) {/* best-effort */}
    Get.back();
  }

  @override
  Widget build(BuildContext context) {
    final ink = AppColors.textPrimary(context);
    final muted = AppColors.textSecondary(context);
    final ok = AppColors.accentOn(context, const Color(0xFF16A34A));
    final brand = AppColors.accentOn(context, AppColors.primaryColor);
    final mustAsk = _mustAsk == true;
    final place = placeLine650(widget.done);
    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      body: PawPatternBackground(
        color: AppColors.primaryColor,
        child: SafeArea(
          child: Column(
            children: [
              Expanded(
                child: SingleChildScrollView(
                  padding: EdgeInsets.fromLTRB(22.w, 36.h, 22.w, 16.h),
                  child: Column(
                    children: [
                      Container(
                        width: 84.w,
                        height: 84.w,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: ok.withValues(alpha: 0.14),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(Icons.check_rounded, color: ok, size: 48.sp),
                      ),
                      SizedBox(height: 18.h),
                      PoppinsText(
                        key: const Key('need649_done_title'),
                        text: (widget.done.alreadyOnline
                                ? 'need649_done_existing_title'
                                : 'need649_done_title')
                            .tr,
                        fontSize: 24.sp,
                        fontWeight: FontWeight.w800,
                        color: ink,
                        textAlign: TextAlign.center,
                        maxLines: 2,
                      ),
                      SizedBox(height: 8.h),
                      InterText(
                        key: const Key('need649_done_line'),
                        text: widget.done.alreadyOnline
                            ? 'need649_done_existing_line'.tr
                            : notifiedLine649(widget.done.notified, widget.done.service),
                        fontSize: 15.sp,
                        fontWeight: FontWeight.w600,
                        color: ink,
                        textAlign: TextAlign.center,
                        maxLines: 5,
                      ),
                      if (place.isNotEmpty) ...[
                        SizedBox(height: 10.h),
                        Container(
                          key: const Key('need650_done_place'),
                          padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 7.h),
                          decoration: BoxDecoration(
                            color: brand.withValues(alpha: 0.10),
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(color: brand.withValues(alpha: 0.45)),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.place_rounded, size: 15.sp, color: brand),
                              SizedBox(width: 6.w),
                              Flexible(
                                child: InterText(
                                  text: place,
                                  fontSize: 13.sp,
                                  fontWeight: FontWeight.w700,
                                  color: ink,
                                  textAlign: TextAlign.center,
                                  maxLines: 3,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      SizedBox(height: 22.h),
                      _card(
                        context,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            for (var i = 1; i <= 3; i++)
                              Padding(
                                padding: EdgeInsets.symmetric(vertical: 5.h),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      width: 22.w,
                                      height: 22.w,
                                      alignment: Alignment.center,
                                      decoration: BoxDecoration(
                                        color: brand.withValues(alpha: 0.14),
                                        shape: BoxShape.circle,
                                      ),
                                      child: InterText(
                                        text: '$i',
                                        fontSize: 12.sp,
                                        fontWeight: FontWeight.w800,
                                        color: brand,
                                      ),
                                    ),
                                    SizedBox(width: 10.w),
                                    Expanded(
                                      child: InterText(
                                        // 0 gardien prévenu : on ne promet
                                        // pas une réponse « dans l'heure ».
                                        // 650c — demande déjà en ligne : le
                                        // serveur ne redit pas combien de
                                        // gardiens ont été prévenus.
                                        text: (i == 1
                                                ? step1Key652(widget.done)
                                                : 'need649_done_step$i')
                                            .tr,
                                        fontSize: 13.5.sp,
                                        fontWeight: FontWeight.w600,
                                        color: ink,
                                        maxLines: 3,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                      ),
                      SizedBox(height: 14.h),
                      if (mustAsk)
                        _card(
                          context,
                          key: const Key('need649_notif_card'),
                          border: brand,
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Lot 8 (ZOE P3 n°12) — icône de la maison, plus d'émoji.
                              Icon(Icons.notifications_active_rounded, size: 24.sp, color: brand),
                              SizedBox(width: 10.w),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    PoppinsText(
                                      text: 'need649_done_notif_title'.tr,
                                      fontSize: 14.5.sp,
                                      fontWeight: FontWeight.w700,
                                      color: ink,
                                      maxLines: 3,
                                    ),
                                    SizedBox(height: 4.h),
                                    InterText(
                                      text: 'need649_done_notif_sub'.tr,
                                      fontSize: 12.5.sp,
                                      color: muted,
                                      maxLines: 4,
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        )
                      else if (_granted)
                        Row(
                          key: const Key('need649_notif_on'),
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.notifications_active_rounded, color: ok, size: 18.sp),
                            SizedBox(width: 6.w),
                            Flexible(
                              child: InterText(
                                text: 'need649_done_notif_on'.tr,
                                fontSize: 12.5.sp,
                                fontWeight: FontWeight.w600,
                                color: ok,
                                maxLines: 3,
                              ),
                            ),
                          ],
                        ),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: EdgeInsets.fromLTRB(
                    20.w, 6.h, 20.w, 14.h + appBottomInsetInsideSafeArea(context)),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (mustAsk) ...[
                      PawButton(
                        key: const Key('need649_notif_cta'),
                        label: 'need649_done_notif_cta'.tr,
                        color: AppColors.primaryColor,
                        loading: _asking,
                        onTap: _allow,
                      ),
                      SizedBox(height: 4.h),
                      PawButton(
                        key: const Key('need649_done_later'),
                        label: 'need649_done_later'.tr,
                        kind: PawButtonKind.link,
                        color: muted,
                        compact: true,
                        expand: false,
                        onTap: _seeRequest,
                      ),
                    ] else
                      PawButton(
                        key: const Key('need649_done_see'),
                        label: 'need649_done_see'.tr,
                        color: AppColors.primaryColor,
                        onTap: _seeRequest,
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _card(BuildContext context, {Key? key, required Widget child, Color? border}) =>
      Container(
        key: key,
        width: double.infinity,
        padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
        decoration: BoxDecoration(
          color: AppColors.card(context),
          borderRadius: BorderRadius.circular(18.r),
          border: Border.all(
            color: border ?? AppColors.divider(context),
            width: border == null ? 1 : 1.6,
          ),
          boxShadow: AppColors.cardShadow(context),
        ),
        child: child,
      );
}
