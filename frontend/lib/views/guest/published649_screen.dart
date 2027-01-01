// 649 (PAM, ordre de Daniel du 29/11/2026) — « Demande publiée ».
//
// L'écran qui suit une publication : combien de gardiens sont prévenus, la
// suite en 3 gestes, et LA question des notifications posée à ce moment-là
// (« pour être prévenu dès qu'un gardien répond ») — plus au lancement.
// Mesure du 27/11 : avec l'app, 3 propriétaires sur 3 répondent aux
// gardiens ; sans notification, la réponse du gardien n'est jamais vue.
import 'package:hopetsit/utils/app_colors.dart';
import 'package:firebase_messaging/firebase_messaging.dart'
    show AuthorizationStatus;
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart' show Link662;
import 'package:get/get.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/controllers/quick_request649.dart';
import 'package:hopetsit/services/firebase_analytics_service.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/services/meta_events_service.dart';
import 'package:hopetsit/services/push_notification_service.dart';
import 'package:hopetsit/views/guest/near668.dart' show NearProviders668;
import 'package:hopetsit/views/guest/near668_data.dart' show Near668;
import 'package:hopetsit/views/pet_owner/posts/widgets/replies676.dart';
import 'package:hopetsit/views/guest/need649_screen.dart' show countryName650;
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart';

/// Phrase « N gardiens prévenus » (promenade → promeneurs). Pure.
///
/// 652 (accord de Daniel du 02/12/2026) — dire honnêtement où on en est,
/// selon le nombre RÉEL renvoyé par le serveur (`notified`) :
///   · absent → le texte d'avant (jamais de chiffre inventé) ;
///   · 0 → « Pas encore de gardien près de chez toi… » ;
///   · 1 à 9 → « N gardiens prévenus près de chez toi. Les réponses peuvent
///     prendre un peu de temps. » ;
///   · 10 et plus → « N gardiens prévenus près de chez toi. » (676 : le délai
///     est dit par le bloc des réponses, mesuré à 70 secondes en médiane).
const int kManyNotified652 = 10;
String notifiedLine649(int? notified, String service) {
  final walk = service == 'promenade' || service == 'dog_walking';
  final w = walk ? '_walk' : '';
  if (notified == null) return 'need649_done_zero'.tr;
  if (notified <= 0) return 'need652_done_zero$w'.tr;
  if (notified == 1) return 'need652_done_few_one$w'.tr;
  final key = notified < kManyNotified652 ? 'need652_done_few$w' : 'pub676_many$w';
  return key.tr.replaceAll('{n}', notified.toString());
}

/// 652 — 1re étape sous la phrase : le texte d'avant quand le serveur n'a pas
/// donné de chiffre (ou demande déjà en ligne) ; sinon une étape qui ne
/// promet pas de délai (« souvent dans l'heure » contredisait « les réponses
/// peuvent prendre un peu de temps »). Pure.
String step1Key652(Published649 done) {
  if (done.alreadyOnline || done.notified == null) return 'need649_done_step1';
  if (done.notified! <= 0) return 'need652_step1_zero';
  // 661 — prix fixé par le propriétaire : ils postulent à SON prix.
  return done.priceFixed ? 'dem661_step1_fixed' : 'need652_step1';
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

/// 676 (point 11) — « souvent en quelques minutes » : seulement quand la demande vient
/// de partir et que le serveur dit avoir prévenu assez de gardiens proches
/// ([kManyNotified652]). Sinon, aucun délai n'est promis. Pure.
bool fastReplies676(Published649 done) =>
    !done.alreadyOnline && (done.notified ?? 0) >= kManyNotified652;

class Published649Screen extends StatefulWidget {
  const Published649Screen({
    super.key,
    required this.done,
    this.statusReader,
    this.permissionRequester,
    this.quietRequester676,
  });
  final Published649 done;

  /// Tests : état de l'autorisation (null = illisible).
  final Future<AuthorizationStatus?> Function()? statusReader;

  /// Tests : pose la fenêtre système, renvoie vrai si c'est accordé.
  final Future<bool> Function()? permissionRequester;

  /// Tests : notifications discrètes (iPhone) quand la personne part sans répondre.
  final Future<bool> Function()? quietRequester676;

  @override
  State<Published649Screen> createState() => _Published649ScreenState();
}

class _Published649ScreenState extends State<Published649Screen> with WidgetsBindingObserver {
  /// null = lecture en cours ; vrai = il faut encore demander.
  bool? _mustAsk;
  bool _granted = false;
  bool _asking = false;

  /// 676 (point 12) — la personne part (écran quitté, ou app mise de côté)
  /// sans avoir répondu : notifications discrètes sur iPhone. « Plus tard »
  /// compte comme « pas répondu ». Le service vérifie qu'aucune réponse n'a
  /// été donnée ; Android : rien.
  void _quietOnLeave676() {
    if (_asking || _mustAsk == false) return;
    try {
      // ignore: discarded_futures
      (widget.quietRequester676 ?? _push?.quietIfUndecided676)?.call();
    } catch (_) {/* jamais bloquant */}
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) _quietOnLeave676();
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    FirebaseAnalyticsService.instance.logFunnel('need649_done_shown');
    _readStatus();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _quietOnLeave676();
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
      _granted = st == AuthorizationStatus.authorized;
      // Seulement si la personne n'a jamais répondu : un refus déjà donné
      // n'est pas redemandé ici (le rappel de l'accueil s'en charge).
      _mustAsk = st != null && PushNotificationService.canStillAsk676(st); // 676 — discrètes : la vraie question reste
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
    const Color accent = AppColors.primaryColor;
    final Color ink = D667.ink(context);
    final Color muted = D667.soft(context);
    final Color ok = entryOk667(context);
    final bool mustAsk = _mustAsk == true;
    final String place = placeLine650(widget.done);
    // 668 — les personnes les plus proches, réservables tout de suite. La
    // question des notifications passe alors juste AVANT elles (son bouton
    // reste fixe en bas) : la liste ne la repousse pas hors de l'écran.
    final bool near = Near668.on && widget.done.near != null;
    final List<Widget> notif = _notifState(context, mustAsk: mustAsk, ink: ink, muted: muted, ok: ok);
    // 667 — page crème, bandeau avec Rex, les trois étapes en tuiles.
    return EntryPage667(
      bottom: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (mustAsk) ...[
            Primary661(
              key: const Key('need649_notif_cta'),
              label: 'need649_done_notif_cta'.tr,
              accent: accent,
              loading: _asking,
              onTap: _asking ? null : _allow,
            ),
            Link662(
              key: const Key('need649_done_later'),
              label: 'need649_done_later'.tr,
              color: muted,
              onTap: _seeRequest,
            ),
          ] else
            Primary661(
              key: const Key('need649_done_see'),
              label: 'need649_done_see'.tr,
              accent: accent,
              onTap: _seeRequest,
            ),
        ],
      ),
      children: [
        const SizedBox(height: 8),
        EntryHero667(
          accent: AppColors.walkerAccent,
          titleKey: const Key('need649_done_title'),
          title: (widget.done.alreadyOnline ? 'need649_done_existing_title' : 'need649_done_title').tr,
          subKey: const Key('need649_done_line'),
          sub: widget.done.alreadyOnline
              ? 'need649_done_existing_line'.tr
              : notifiedLine649(widget.done.notified, widget.done.service),
          pose: RexPose667.happy,
        ),
        if (place.isNotEmpty)
          Container(
            key: const Key('need650_done_place'),
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(18)),
            child: Row(children: [
              Icon(Icons.place_rounded, size: 20, color: D667.accent(context, accent)),
              const SizedBox(width: 10),
              Expanded(
                child: Text(place, style: inter667(size: 14.5, weight: FontWeight.w700, color: ink)),
              ),
            ]),
          ),
        // 676 — les réponses qui arrivent, avant tout le reste.
        LiveReplies676(
          postId: widget.done.postId,
          waiting: !widget.done.alreadyOnline && (widget.done.notified ?? 0) > 0,
          fast: fastReplies676(widget.done),
        ),
        if (near) ...<Widget>[...notif, NearProviders668(request: widget.done.near!)],
        Container(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
          decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(22)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var i = 1; i <= 3; i++)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 26,
                        height: 26,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: D667.tint(context, accent), shape: BoxShape.circle),
                        child: Text('$i',
                            style: pop667(size: 13, color: D667.onTint(context, accent))),
                      ),
                      const SizedBox(width: 11),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.only(top: 3),
                          child: Text(
                            // 0 gardien prévenu : on ne promet pas une réponse
                            // « dans l'heure ». 650c — demande déjà en ligne :
                            // le serveur ne redit pas combien de gardiens ont
                            // été prévenus.
                            (i == 1 ? step1Key652(widget.done) : 'need649_done_step$i').tr,
                            style: inter667(size: 14, weight: FontWeight.w600, color: ink, height: 1.35),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        if (!near) ...notif,
      ],
    );
  }

  /// La question des notifications, ou « c'est activé ».
  List<Widget> _notifState(BuildContext context,
      {required bool mustAsk, required Color ink, required Color muted, required Color ok}) {
    const Color accent = AppColors.primaryColor;
    return <Widget>[
        if (mustAsk)
          Container(
            key: const Key('need649_notif_card'),
            padding: const EdgeInsets.fromLTRB(14, 13, 14, 13),
            decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(22)),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.notifications_active_rounded, size: 24, color: D667.onTint(context, accent)),
                const SizedBox(width: 11),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('need649_done_notif_title'.tr, style: pop667(size: 15, color: ink)),
                      const SizedBox(height: 3),
                      Text('need649_done_notif_sub'.tr,
                          style: inter667(size: 13, color: muted, height: 1.4)),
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
              Icon(Icons.notifications_active_rounded, color: ok, size: 18),
              const SizedBox(width: 7),
              Flexible(
                child: Text('need649_done_notif_on'.tr,
                    style: inter667(size: 13, weight: FontWeight.w600, color: ok)),
              ),
            ],
          ),
    ];
  }
}
