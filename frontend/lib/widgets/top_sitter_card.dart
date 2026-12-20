import 'package:hopetsit/utils/note671.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/bookings_refresh657.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:hopetsit/utils/session_id667.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/reviews/widgets/rating_stars.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/services/app_log655.dart';

/// Sprint 7 step 2 — Top Sitter status card for the sitter's own profile.
///
/// v569 — remise au format du lot : en-tête à pastille, note en ÉTOILES
/// (`RatingStars`, même composant que les fiches prestataire), barre de
/// progression vers l'objectif, et couleurs qui suivent le mode sombre (les
/// `TextStyle` en dur ne le faisaient pas).
/// ⚠️ DESIGN UNIQUEMENT : même appel `/sitters/:id`, mêmes champs lus, même
/// recharge (retour au premier plan + notification + filet 60 s).
class TopSitterCard extends StatefulWidget {
  const TopSitterCard({super.key});

  @override
  State<TopSitterCard> createState() => _TopSitterCardState();
}

class _TopSitterCardState extends State<TopSitterCard>
    with WidgetsBindingObserver {
  final ApiClient _api =
      Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();
  bool _loading = true;
  bool _isTop = false;
  int _completed = 0;
  double _avg = 0;

  // v23.1.344 — Daniel : "vérifie aussi top sitter". Le reload ne se faisait
  // qu'au retour au premier plan (v295) → stale si on reste DANS l'app après
  // une confirmation de service. Ajout : reload à chaque notification reçue
  // + filet périodique 60s (même pattern que LoyaltyCard / bande d'accueil).
  Worker? _notifWorker;
  // 657 (raccord 2) — filet de 60 s : seulement sur l'onglet Profil affiché,
  // app au premier plan (la carte vit dans le menu même quand on est
  // ailleurs). PERF657=off : minuterie de la 656 à l'identique.
  TabTimer657? _refresh657;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
    if (Get.isRegistered<NotificationsController>()) {
      final notifs = Get.find<NotificationsController>();
      _notifWorker = ever<int>(notifs.unreadCount, (_) {
        // 657 (raccord 2) — première lecture du compteur au lancement : pas
        // une notification (la carte vient de charger à son montage).
        if (Perf657.on && notifs.unreadFirstSync657) return;
        _load();
        _refresh657?.noteLoaded();
      });
    }
    _refresh657 = TabTimer657(
      tab: 4,
      period: const Duration(seconds: 60),
      load: () {
        if (mounted) _load();
      },
    )..start();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _notifWorker?.dispose();
    _refresh657?.stop();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // v23.1.295 — Daniel : "top sitter pas à jour après prestation". La carte
    // ne se chargeait qu'au montage → stale après une confirmation de service.
    // On recharge dès que l'app revient au premier plan.
    // 657 (raccord 2) — PERF657=on : la relecture au retour passe par
    // `TabTimer657` (tout de suite si l'onglet Profil est affiché, sinon à
    // l'arrivée sur l'onglet).
    if (state == AppLifecycleState.resumed && !Perf657.on) _load();
  }

  Future<void> _load() async {
    try {
      final sitterId = sessionId667(); // 667 — jamais l'identifiant de l'autre profil
      if (sitterId.isEmpty) return;
      final r = await _api.get('/sitters/$sitterId', requiresAuth: true);
      final sitter = (r is Map && r['sitter'] is Map)
          ? Map<String, dynamic>.from(r['sitter'])
          : (r is Map ? Map<String, dynamic>.from(r) : null);
      if (sitter != null && mounted) {
        setState(() {
          _isTop = sitter['isTopSitter'] == true;
          _completed = (sitter['completedServicesCount'] as num?)?.toInt() ?? 0;
          _avg = (sitter['averageRating'] as num?)?.toDouble() ?? 0.0;
        });
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'top_sitter_card', error: e, stack: st);
      // silent
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  static const int _goal = 20;
  static const Color _gold = Color(0xFFFFB83F);

  @override
  Widget build(BuildContext context) {
    if (_loading) return const SizedBox.shrink();
    final accent = _isTop ? _gold : ActionTone.sitter;
    final progress = (_completed / _goal).clamp(0.0, 1.0);

    return Container(
      margin: EdgeInsets.only(bottom: 12.h),
      padding: EdgeInsets.all(16.w),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(18.r),
        boxShadow: AppColors.cardShadow(context),
        // 667 : contour opaque du kit (l'alpha sur la carte grisait).
        border: Border.all(
          color: _isTop ? D667.accent(context, accent) : D667.line(context, accent),
          width: _isTop ? 1.6 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40.w,
                height: 40.w,
                decoration: BoxDecoration(
                  color: D667.tint(context, accent),
                  borderRadius: BorderRadius.circular(D667.rIcon),
                ),
                alignment: Alignment.center,
                child: Icon(
                  _isTop
                      ? Icons.emoji_events_rounded
                      : Icons.trending_up_rounded,
                  color: D667.onTint(context, accent),
                  size: 21.sp,
                ),
              ),
              SizedBox(width: 10.w),
              Expanded(
                child: PoppinsText(
                  text: _isTop
                      ? 'top_sitter_achieved'.tr
                      : 'top_sitter_badge'.tr,
                  fontSize: 15.sp,
                  fontWeight: FontWeight.w800,
                  color: D667.ink(context),
                ),
              ),
            ],
          ),
          SizedBox(height: 12.h),
          // Note en étoiles. `reviewsCount` n'est pas exposé par cette route :
          // on n'invente aucun compteur — 0 affiche la pastille « Nouveau ».
          RatingStars(
            rating: _avg,
            reviewsCount: _avg > 0 ? 1 : 0,
            showCount: false,
            newAccent: D667.onTint(context, accent),
          ),
          SizedBox(height: 12.h),
          OneLine657(child: InterText(
            text: 'lists569_progress_goal'.tr
                .replaceAll('{done}', '$_completed')
                .replaceAll('{goal}', '$_goal'),
            fontSize: 12.sp,
            fontWeight: FontWeight.w600,
            color: D667.soft(context),
            maxLines: 1,
          )),
          SizedBox(height: 6.h),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 7.h,
              backgroundColor: D667.tint(context, accent),
              valueColor: AlwaysStoppedAnimation<Color>(D667.accent(context, accent)),
            ),
          ),
          SizedBox(height: 10.h),
          InterText(
            text: _isTop
                ? 'top_sitter_commission_15'.tr
                // v23.1.323 — Daniel : "Top sitter étoile à 0". Quand la note est
                // DÉJÀ ≥ 4.5 (condition remplie), on n'affiche plus "+ 0.0★"
                // (trompeur) : il ne reste QUE des prestations à faire.
                : (4.5 - _avg <= 0
                    ? 'top_sitter_need_bookings'.trParams({
                        'bookings':
                            (_goal - _completed).clamp(0, _goal).toString(),
                      })
                    : 'top_sitter_need_more'.trParams({
                        'bookings':
                            (_goal - _completed).clamp(0, _goal).toString(),
                        'rating': note671(4.5 - _avg),
                      })),
            fontSize: 12.sp,
            fontWeight: FontWeight.w600,
            color: _isTop
                ? ActionTone.success
                : D667.soft(context),
            maxLines: 3,
          ),
        ],
      ),
    );
  }
}
