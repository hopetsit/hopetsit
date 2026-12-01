// 651 (PAM, 01/12/2026 — ordre de Daniel « build 651 », défauts 1 et 2 de ZOE
// du 30/11) — « Mes candidatures » du gardien / promeneur, comme la carte
// « Mes candidatures » du tableau de bord du site (même route : GET
// /applications/my, mêmes statuts En attente / Choisi(e) / Pas retenue).
//
// En plus du site : une proposition de prix du propriétaire en attente se
// traite ICI (Accepter / Garder mon prix → POST /applications/:id/price-offer/
// answer). Avant, le prestataire ne pouvait répondre que par le lien de
// l'e-mail. Ouvert depuis l'accueil (carte « Mes candidatures ») et depuis la
// notification `price_offer_2211` (route `/my-applications`).
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:intl/intl.dart';

typedef MyApplicationsLoader651 = Future<List<Map<String, dynamic>>> Function();
typedef PriceOfferAnswerer651 = Future<Map<String, dynamic>> Function(
    String applicationId, bool accept);

/// Couleur du propriétaire (rouge du rôle) pour l'initiale du demandeur.
const Color _ownerRed651 = Color(0xFFC92A12);

/// Clé du message à afficher après une réponse refusée par le serveur.
String answerErrorKey651(Object error) {
  if (error is ApiException) {
    final d = error.details;
    final code = d is Map ? (d['code'] ?? '').toString() : '';
    if (code == 'OFFER_EXPIRED' || error.statusCode == 410) {
      return 'ux651_offer_expired';
    }
    if (code == 'OFFER_ANSWERED' ||
        code == 'OFFER_GONE' ||
        code == 'NO_OFFER' ||
        error.statusCode == 409) {
      return 'ux651_offer_gone';
    }
  }
  return 'ux651_offer_error';
}

class MyApplications651Screen extends StatefulWidget {
  const MyApplications651Screen({
    super.key,
    this.role,
    this.loader,
    this.answerer,
    this.highlightId,
  });

  /// 'sitter' | 'walker' (couleur) ; null = rôle actif.
  final String? role;

  /// Tests : remplace l'appel GET /applications/my.
  final MyApplicationsLoader651? loader;

  /// Tests : remplace l'appel POST …/price-offer/answer.
  final PriceOfferAnswerer651? answerer;

  /// Candidature visée par la notification (mise en avant).
  final String? highlightId;

  @override
  State<MyApplications651Screen> createState() =>
      _MyApplications651ScreenState();
}

class _MyApplications651ScreenState extends State<MyApplications651Screen> {
  List<MyApplication651> _items = const <MyApplication651>[];
  bool _loading = true;
  bool _failed = false;
  final Set<String> _busy = <String>{};

  Color get _accent => widget.role != null
      ? AppColors.roleAccent(widget.role)
      : AppColors.activeRoleAccent();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _failed = false;
    });
    try {
      final raw = widget.loader != null
          ? await widget.loader!()
          : await Get.find<SitterRepository>().getMyApplicationsRaw();
      if (!mounted) return;
      setState(() {
        _items = sortMyApplications651(
            raw.map((m) => MyApplication651.fromJson(m)).toList());
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _failed = true;
      });
    }
  }

  Future<void> _answer(MyApplication651 a, bool accept) async {
    if (_busy.contains(a.id)) return;
    setState(() => _busy.add(a.id));
    try {
      if (widget.answerer != null) {
        await widget.answerer!(a.id, accept);
      } else {
        await Get.find<SitterRepository>()
            .answerPriceOffer651(applicationId: a.id, accept: accept);
      }
      final amount = CurrencyHelper.format(a.offer!.currency, a.offer!.amount);
      CustomSnackbar.showSuccess(
        title: 'ux651_my_apps_title'.tr,
        message: accept
            ? 'ux651_offer_done_accepted'.tr.replaceAll('{amount}', amount)
            : 'ux651_offer_done_declined'.tr,
      );
    } catch (e) {
      CustomSnackbar.showError(
        title: 'ux651_my_apps_title'.tr,
        message: answerErrorKey651(e).tr,
      );
    } finally {
      if (mounted) setState(() => _busy.remove(a.id));
    }
    if (mounted) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final accent = _accent;
    return Scaffold(
      backgroundColor: AppColors.scaffold(context),
      appBar: AppBar(
        elevation: 0,
        scrolledUnderElevation: 0.5,
        backgroundColor: AppColors.appBar(context),
        surfaceTintColor: Colors.transparent,
        iconTheme: IconThemeData(color: accent),
        title: InterText(
          text: 'ux651_my_apps_title'.tr,
          fontSize: 18.sp,
          fontWeight: FontWeight.w700,
          color: AppColors.textPrimary(context),
        ),
      ),
      body: PawPatternBackground(
        color: accent,
        child: RefreshIndicator(
          color: accent,
          onRefresh: _load,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.fromLTRB(
                16.w, 12.h, 16.w, 24.h + appBottomInset(context)),
            children: <Widget>[
              InterText(
                key: const ValueKey<String>('ux651_my_apps_sub'),
                text: 'ux651_my_apps_sub'.tr,
                fontSize: 13.sp,
                color: AppColors.textSecondary(context),
              ),
              SizedBox(height: 12.h),
              ..._body(context, accent),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _body(BuildContext context, Color accent) {
    if (_loading && _items.isEmpty) {
      return <Widget>[
        SizedBox(height: 60.h),
        Center(child: CircularProgressIndicator(color: accent)),
      ];
    }
    if (_failed) {
      return <Widget>[
        _infoCard(
          context,
          key: const ValueKey<String>('ux651_load_error'),
          text: 'ux651_load_error'.tr,
          action: ActionPillButton(
            label: 'ux651_retry'.tr,
            tone: accent,
            kind: ActionPillKind.outlined,
            compact: true,
            onPressed: _load,
          ),
        ),
      ];
    }
    if (_items.isEmpty) {
      return <Widget>[
        _infoCard(
          context,
          key: const ValueKey<String>('ux651_my_apps_empty'),
          text: 'ux651_my_apps_empty'.tr,
        ),
      ];
    }
    return _items.map((a) => _tile(context, a, accent)).toList();
  }

  Widget _infoCard(BuildContext context,
      {Key? key, required String text, Widget? action}) {
    return Container(
      key: key,
      padding: EdgeInsets.all(16.w),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(20.r),
      ),
      child: Column(
        children: <Widget>[
          InterText(
            text: text,
            fontSize: 14.sp,
            textAlign: TextAlign.center,
            color: AppColors.textPrimary(context),
          ),
          if (action != null) ...<Widget>[SizedBox(height: 12.h), action],
        ],
      ),
    );
  }

  ({Color bg, Color fg}) _pill(BuildContext context, String status) {
    switch (status) {
      case 'accepted':
        return (
          bg: const Color(0xFF16A34A).withValues(alpha: 0.14),
          fg: AppColors.accentOn(context, const Color(0xFF15803D)),
        );
      case 'rejected':
        return (
          bg: const Color(0xFFB42318).withValues(alpha: 0.12),
          fg: AppColors.accentOn(context, const Color(0xFFB42318)),
        );
      default:
        return (
          bg: const Color(0xFFE8920A).withValues(alpha: 0.16),
          fg: AppColors.accentOn(context, const Color(0xFFB45309)),
        );
    }
  }

  Widget _tile(BuildContext context, MyApplication651 a, Color accent) {
    final svc = serviceLabel651(a.serviceType);
    final name =
        a.ownerFirstName.isNotEmpty ? a.ownerFirstName : 'ux651_owner_fallback'.tr;
    final pill = _pill(context, a.status);
    final highlighted = widget.highlightId != null && widget.highlightId == a.id;
    return Container(
      key: ValueKey<String>('ux651_app_${a.id}'),
      margin: EdgeInsets.only(bottom: 12.h),
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(20.r),
        border: Border.all(
          color: a.hasPendingOffer || highlighted
              ? accent
              : accent.withValues(alpha: 0.18),
          width: a.hasPendingOffer || highlighted ? 1.6 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              CircleAvatar(
                radius: 20.r,
                backgroundColor: _ownerRed651,
                foregroundImage: a.ownerAvatarUrl.startsWith('http')
                    ? NetworkImage(a.ownerAvatarUrl)
                    : null,
                child: Text(
                  (name.isNotEmpty ? name[0] : '?').toUpperCase(),
                  style: const TextStyle(
                      color: Colors.white, fontWeight: FontWeight.w800),
                ),
              ),
              SizedBox(width: 12.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    InterText(
                      text: svc.isEmpty ? name : '$name · $svc',
                      fontSize: 15.sp,
                      fontWeight: FontWeight.w700,
                      color: AppColors.textPrimary(context),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    SizedBox(height: 2.h),
                    InterText(
                      text: <String>[a.petName, a.dates]
                          .where((s) => s.isNotEmpty)
                          .join(' · '),
                      fontSize: 12.5.sp,
                      color: AppColors.textSecondary(context),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              SizedBox(width: 8.w),
              Container(
                padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 4.h),
                decoration: BoxDecoration(
                  color: pill.bg,
                  borderRadius: BorderRadius.circular(99),
                ),
                child: InterText(
                  text: statusKey651(a.status).tr,
                  fontSize: 11.sp,
                  fontWeight: FontWeight.w800,
                  color: pill.fg,
                  maxLines: 1,
                ),
              ),
            ],
          ),
          if (a.hasPendingOffer) _offerBox(context, a, name, accent),
        ],
      ),
    );
  }

  Widget _offerBox(
      BuildContext context, MyApplication651 a, String name, Color accent) {
    final o = a.offer!;
    final amount = CurrencyHelper.format(o.currency, o.amount);
    final net = CurrencyHelper.format(o.currency, o.netFor(a.commissionRate));
    final currentNet = a.net != null
        ? CurrencyHelper.format(a.currency, a.net!)
        : (a.total != null ? CurrencyHelper.format(a.currency, a.total!) : '');
    final until = o.expiresAt == null
        ? ''
        : DateFormat.MMMd(Get.locale?.languageCode ?? 'fr')
            .add_Hm()
            .format(o.expiresAt!.toLocal());
    final busy = _busy.contains(a.id);
    return Container(
      key: ValueKey<String>('ux651_offer_${a.id}'),
      margin: EdgeInsets.only(top: 12.h),
      padding: EdgeInsets.all(12.w),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(16.r),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Icon(Icons.local_offer_rounded,
                  size: 18.sp, color: AppColors.accentOn(context, accent)),
              SizedBox(width: 6.w),
              Expanded(
                child: InterText(
                  text: 'ux651_offer_title'
                      .tr
                      .replaceAll('{name}', name)
                      .replaceAll('{amount}', amount),
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary(context),
                ),
              ),
            ],
          ),
          if (currentNet.isNotEmpty) ...<Widget>[
            SizedBox(height: 4.h),
            InterText(
              text: 'ux651_offer_body'
                  .tr
                  .replaceAll('{net}', net)
                  .replaceAll('{current}', currentNet),
              fontSize: 13.sp,
              color: AppColors.textPrimary(context),
            ),
          ],
          if (until.isNotEmpty) ...<Widget>[
            SizedBox(height: 2.h),
            InterText(
              text: 'ux651_offer_until'.tr.replaceAll('{date}', until),
              fontSize: 12.sp,
              color: AppColors.textSecondary(context),
            ),
          ],
          SizedBox(height: 10.h),
          ActionPillButton(
            key: ValueKey<String>('ux651_accept_${a.id}'),
            label: 'ux651_offer_accept'.tr,
            icon: Icons.check_rounded,
            tone: accent,
            expand: true,
            haptic: true,
            busy: busy,
            onPressed: busy ? null : () => _answer(a, true),
          ),
          SizedBox(height: 8.h),
          ActionPillButton(
            key: ValueKey<String>('ux651_decline_${a.id}'),
            label: 'ux651_offer_decline'.tr,
            tone: accent,
            kind: ActionPillKind.outlined,
            expand: true,
            onPressed: busy ? null : () => _answer(a, false),
          ),
        ],
      ),
    );
  }
}

/// Carte « Mes candidatures » de l'accueil gardien / promeneur. Charge la
/// liste une fois (silencieuse en cas d'erreur) pour afficher le nombre et
/// « Un prix t'attend » quand une proposition attend une réponse.
class MyApplicationsEntry651 extends StatefulWidget {
  const MyApplicationsEntry651({super.key, required this.role, this.loader});

  final String role;
  final MyApplicationsLoader651? loader;

  @override
  State<MyApplicationsEntry651> createState() => _MyApplicationsEntry651State();
}

class _MyApplicationsEntry651State extends State<MyApplicationsEntry651>
    with WidgetsBindingObserver {
  int _count = 0;
  int _offers = 0;
  Worker? _ping;
  bool _busy = false;
  bool _again = false;

  @override
  void initState() {
    super.initState();
    // 651b (ZOE) — à jour aussi au retour au premier plan et à l'arrivée
    // d'une notification de candidature / prix (plus seulement à l'ouverture).
    WidgetsBinding.instance.addObserver(this);
    _ping = ever<int>(myApplicationsPing651, (_) => unawaited(_refresh()));
    unawaited(_refresh());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(_refresh());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _ping?.dispose();
    super.dispose();
  }

  /// Une seule requête à la fois ; un appel pendant la requête en relance
  /// une seule à la fin (socket + push du même évènement = 2 appels).
  Future<void> _refresh() async {
    if (_busy) {
      _again = true;
      return;
    }
    _busy = true;
    try {
      await _load();
    } finally {
      _busy = false;
    }
    if (_again && mounted) {
      _again = false;
      await _refresh();
    }
  }

  Future<void> _load() async {
    try {
      final raw = widget.loader != null
          ? await widget.loader!()
          : await Get.find<SitterRepository>().getMyApplicationsRaw();
      final items = raw.map((m) => MyApplication651.fromJson(m)).toList();
      if (!mounted) return;
      setState(() {
        _count = items.length;
        _offers = items.where((a) => a.hasPendingOffer).length;
      });
    } catch (_) {
      // Silencieux : la carte reste utilisable, l'écran affichera l'erreur.
    }
  }

  @override
  Widget build(BuildContext context) {
    final accent = AppColors.roleAccent(widget.role);
    final on = AppColors.accentOn(context, accent);
    return Padding(
      padding: EdgeInsets.only(top: 10.h),
      child: Material(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(20.r),
        child: InkWell(
          key: const ValueKey<String>('ux651_entry'),
          borderRadius: BorderRadius.circular(20.r),
          onTap: () async {
            await Get.to(() => MyApplications651Screen(role: widget.role));
            if (mounted) await _refresh();
          },
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: 14.w, vertical: 12.h),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20.r),
              border: Border.all(
                color: _offers > 0 ? accent : accent.withValues(alpha: 0.22),
                width: _offers > 0 ? 1.6 : 1,
              ),
            ),
            child: Row(
              children: <Widget>[
                Container(
                  width: 40.w,
                  height: 40.w,
                  decoration: BoxDecoration(
                    color: accent.withValues(alpha: 0.12),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(Icons.assignment_turned_in_rounded,
                      color: on, size: 21.sp),
                ),
                SizedBox(width: 12.w),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      InterText(
                        text: _count > 0
                            ? '${'ux651_my_apps_title'.tr} ($_count)'
                            : 'ux651_my_apps_title'.tr,
                        fontSize: 15.sp,
                        fontWeight: FontWeight.w800,
                        color: AppColors.textPrimary(context),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      SizedBox(height: 2.h),
                      InterText(
                        text: _offers > 0
                            ? 'ux651_entry_offer'.tr
                            : 'ux651_entry_sub'.tr,
                        fontSize: 12.5.sp,
                        fontWeight:
                            _offers > 0 ? FontWeight.w700 : FontWeight.w400,
                        color: _offers > 0
                            ? on
                            : AppColors.textSecondary(context),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right_rounded, color: on),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
