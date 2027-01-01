import 'package:hopetsit/utils/note671.dart';
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/widgets/role_chip.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/video655_owner.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/nbsp655.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:flutter/services.dart' show SystemUiOverlayStyle;
import 'package:hopetsit/utils/status_bar667.dart';

import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/service_provider/widgets/cand_profile_bar655.dart';
import 'package:hopetsit/widgets/action_banner_kit.dart';
import 'package:hopetsit/widgets/vehicle_badge1011.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand645.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand655.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand_msg676.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pay661.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/hesitation2112.dart';
import 'package:hopetsit/controllers/bookings_controller.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart'; // 08/12 lot C
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_dates_sheet2610.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/widgets/notif_nudge654.dart';
import 'package:hopetsit/views/service_provider/service_provider_detail_screen.dart';
import 'package:hopetsit/views/service_provider/walker_detail_screen.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/services620.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'dart:async';
import 'dart:math' as math;

import 'package:hopetsit/controllers/ret655_controller.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/de_nom667.dart';

/// v23.1 — B5 : bottom sheet listing every pending candidate for one of the
/// owner's posts. The owner can choose one (auto-rejects the others on the
/// backend) or reject any individually.
class PostCandidatesSheet {
  PostCandidatesSheet._();

  /// 624 — [highlightApplicationId] : le candidat de la notification, posé
  /// en premier et entouré. [source] : `push` | `notification` | `direct`
  /// (repère « a ouvert ses candidats » d'ADA).
  static Future<void> show({
    required BuildContext context,
    required String postId,
    String? highlightApplicationId,
    String source = 'direct',
    bool chooseNow = false,
  }) async {
    markCandidatesViewed2610(postId, source);
    track654(kEvCandSeen654); // 654 — mesure du parcours dans l'app
    // 644 — la feuille renvoie l'id de réservation quand le propriétaire appuie
    // sur « Payer maintenant » (réservation « payer plus tard »).
    final Object? closed = await showModalBottomSheet<Object>(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      isScrollControlled: true,
      useSafeArea: false, // 676 — marge du haut posée dans le builder
      backgroundColor: Colors.transparent,
      // 676 (point 30) — le voile assombrit le haut de l'écran : l'heure et la
      // batterie passent en blanc. La barre d'état est AU-DESSUS de la feuille :
      // `sized: false` fait valoir la règle sur tout l'écran, et la marge du
      // haut est posée ICI (`useSafeArea` coupait la règle sous la barre
      // d'état). Une page ouverte par-dessus garde la sienne.
      builder: (ctx) => AnnotatedRegion<SystemUiOverlayStyle>(
        sized: false,
        value: StatusBar667.colored(),
        child: SafeArea(
          top: false,
          bottom: false,
          child: ConstrainedBox(
            constraints: BoxConstraints(
                maxHeight: MediaQuery.sizeOf(ctx).height - MediaQuery.paddingOf(ctx).top),
            child: MediaQuery.removePadding(
              context: ctx,
              removeTop: true,
              child: _CandidatesSheetBody(
                  postId: postId,
                  highlightId: highlightApplicationId,
                  chooseNow: chooseNow),
            ),
          ),
        ),
      ),
    );
    // 628 (PAM) — IMPASSE mesurée au simulateur (bandeau d'accueil → Choisir
    // → retour à l'accueil, rien d'autre) : dès qu'un candidat de cette
    // demande est choisi (réservation créée), le paiement s'ouvre TOUT DE
    // SUITE, quel que soit le chemin d'entrée (bandeau, notification, lien
    // ?choose=1, chat). Avant, seul le lien le faisait.
    // 644 — une réservation « payer plus tard » en cours n'ouvre PAS le
    // paiement toute seule (c'est le choix du propriétaire) : seulement par
    // « Payer maintenant ». Sans cette option, même règle qu'au build 628.
    // 661 — « Payer » du récapitulatif : l'accord vient d'être envoyé, le
    // paiement de CETTE réservation s'enchaîne directement sur la page carte
    // (aucun second récapitulatif, aucun second « Payer »).
    if (closed is Pay661Go) {
      final String? id = closed.bookingId ??
          chosenBookingId644(
              Get.isRegistered<ApplicationsController>()
                  ? Get.find<ApplicationsController>().applications
                  : const <ApplicationModel>[],
              postId);
      if (id != null) {
        // 667 — le moyen choisi sur le récapitulatif suit jusqu'à la page de
        // paiement (lu une seule fois par l'écran de paiement).
        Pay667.hold(closed.method667);
        try {
          await openBookingPay661(id, closed.total);
        } finally {
          Pay667.take();
        }
      } else {
        unawaited(DeepLinkService.instance.openRoute('/bookings'));
      }
      return;
    }
    final String? payNow = closed is String ? closed : null;
    // 663 — le propriétaire vient de proposer un autre prix au candidat
    // choisi (réponse attendue) : fermer la feuille n'ouvre PAS le paiement de
    // l'ancien montant ; il paie par « Payer [total] » quand il le décide.
    final String? bookingId = (payNow != null && payNow.isNotEmpty)
        ? payNow
        : chosenBookingId663(
            Get.isRegistered<ApplicationsController>()
                ? Get.find<ApplicationsController>().applications
                : const <ApplicationModel>[],
            postId);
    if (bookingId != null) await openBookingPayment628(bookingId);
  }
}

/// 654 — identifiant de la réservation créée, lu dans la réponse de
/// `POST /applications/:id/respond` (`booking.id` / `booking._id`, sinon
/// `application.bookingId`). `null` si absent ou mal formé : l'appelant
/// retombe alors sur la liste des candidatures. Pure, testée.
String? bookingIdFromRespond654(Map<String, dynamic>? response) {
  if (response == null) return null;
  final re = RegExp(r'^[0-9a-fA-F]{24}$');
  String pick(dynamic v) {
    if (v is Map) return (v['id'] ?? v['_id'] ?? '').toString();
    return (v ?? '').toString();
  }

  final b = response['booking'];
  final a = response['application'];
  for (final c in <String>[
    pick(b),
    pick(response['bookingId']),
    if (a is Map) pick(a['bookingId']),
  ]) {
    if (re.hasMatch(c)) return c;
  }
  return null;
}

/// 628 — réservation créée par le choix d'un candidat de [postId] (statut
/// accepted / agreed avec un `bookingId` valide), sinon null. Pure.
String? chosenBookingId628(Iterable<ApplicationModel> applications, String postId) {
  final re = RegExp(r'^[0-9a-fA-F]{24}$');
  for (final a in applications) {
    if (a.postId != postId) continue;
    if (!const <String>['accepted', 'agreed'].contains(a.status.toLowerCase().trim())) continue;
    final b = a.bookingId ?? '';
    if (re.hasMatch(b)) return b;
  }
  return null;
}

/// 628 — ouverture du paiement (écran Airwallex, ou la fiche si déjà payée).
/// Remplaçable en test.
Future<void> Function(String bookingId) openBookingPayment628 =
    (bookingId) => DeepLinkService.instance.openBookingPayment628(bookingId);

/// 661 — paiement d'une réservation que le propriétaire vient d'accepter en
/// appuyant sur « Payer [total] » : la page carte s'ouvre directement, avec le
/// total qu'il a validé (s'il diffère du montant réel, la feuille « Le total a
/// changé » redemande son accord avant la page carte). Remplaçable en test.
Future<void> Function(String bookingId, double agreedTotal) openBookingPay661 =
    (bookingId, agreedTotal) => DeepLinkService.instance
        .openBookingPayment628(bookingId, autoPayTotal661: agreedTotal, payMethod667: Pay667.take());

/// 624 (ADA) — repère « le propriétaire a ouvert ses candidats » : envoyé
/// sans attendre, toutes les erreurs ignorées (le serveur répond 204).
void markCandidatesViewed2610(String postId, String source) {
  if (postId.isEmpty || !Get.isRegistered<ApiClient>()) return;
  final src = const {'push', 'notification', 'direct'}.contains(source) ? source : 'direct';
  unawaited(() async {
    try {
      await Get.find<ApiClient>().post('/owner-signals/candidates-view',
          body: {'postId': postId, 'source': src}, requiresAuth: true);
    } catch (_) {/* repère facultatif */}
  }());
}

/// 624 — total à afficher (frais compris, tel que renvoyé par le serveur),
/// au format de la langue (« 86,40 € »). Vide si absent, nul ou inférieur
/// au tarif unitaire (règle de ZOE : jamais un total incohérent). Pure.
String candidateTotal2610(ApplicationModel app) {
  final p = app.pricing;
  if (p == null || p.stale || applicationIsIndicative620(app)) return '';
  final t = p.totalPrice;
  if (t == null || !(t > 0)) return '';
  final rate = p.appliedRate;
  if (rate != null && rate > 0 && t + 0.001 < rate) return '';
  final cur = (p.currency ?? '').isNotEmpty ? p.currency! : 'EUR';
  return CurrencyHelper.format(cur, t);
}

/// 627 (PAM) — encart « Réserver (prénom) ? » (lien de l'e-mail ou du SMS
/// « candidats reçus » avec `?choose=1`, parité `PostCandidates1610.tsx`) :
/// la candidature ciblée, SEULEMENT si elle est en attente, avec un total
/// juste (frais compris, serveur), hors « dates à prévoir », hors « Tarif à
/// venir » et hors candidature indicative. Sinon `null` : la page normale
/// des candidats s'affiche, sans encart. Pure.
ApplicationModel? fastChoice627({
  required List<ApplicationModel> applications,
  required String? focusId,
  required bool chooseNow,
  required bool tbd,
}) {
  if (!chooseNow || tbd || focusId == null || focusId.isEmpty) return null;
  final a = applications.firstWhereOrNull((x) => x.id == focusId);
  if (a == null) return null;
  if (a.status.toLowerCase().trim() != 'pending') return null;
  if (applicationIsStale620(a) || applicationIsIndicative620(a)) return null;
  if (candidateTotal2610(a).isEmpty) return null;
  return a;
}

/// 628 (PAM) — ordre des candidats : celui de la notification d'abord, puis
/// les PawBoost actifs (`sitter.isBoosted`, serveur 2910), puis l'ORDRE DU
/// SERVEUR (`/applications/my` : boostés d'abord, du plus récent au plus
/// ancien). Tri stable : on ne retrie plus par `createdAt` côté app. Pure.
List<ApplicationModel> orderCandidates628(
    Iterable<ApplicationModel> pending, String? highlightId) {
  final list = pending.toList();
  final boosted = list.where((a) => a.sitter.isBoosted).toList();
  final others = list.where((a) => !a.sitter.isBoosted).toList();
  final out = <ApplicationModel>[...boosted, ...others];
  if (highlightId != null && highlightId.isNotEmpty) {
    final i = out.indexWhere((a) => a.id == highlightId);
    if (i > 0) out.insert(0, out.removeAt(i));
  }
  return out;
}

/// 628 (PAM) — garanties sous « Choisir (prénom) et payer » (parité site
/// `PostCandidates1610.tsx`, BOB e60bcaaa) : clés i18n dans l'ordre.
///  · `cand628_g_cancel` seulement si le début est à plus de 72 h
///    (self-cancel + remboursement, bookingController) ;
///  · `cand628_g_escrow` toujours (séquestre jusqu'à la fin du service) ;
///  · `cand628_g_holiday` si la période touche le 15/12 – 06/01.
/// Pure ; [now] injectable pour les tests.
List<String> guaranteeLines628({DateTime? start, DateTime? end, DateTime? now}) {
  final n = (now ?? DateTime.now()).toUtc();
  final out = <String>[];
  final s = start?.toUtc();
  if (s != null && s.difference(n) > const Duration(hours: 72)) {
    out.add('cand628_g_cancel');
  }
  out.add('cand628_g_escrow');
  if (s != null) {
    final e = (end ?? start)!.toUtc();
    final y = s.year;
    for (final yy in [y - 1, y]) {
      final from = DateTime.utc(yy, 12, 15);
      final to = DateTime.utc(yy + 1, 1, 6);
      if (!s.isAfter(to) && !e.isBefore(from)) {
        out.add('cand628_g_holiday');
        break;
      }
    }
  }
  return out;
}

/// 655 (ZOE P2 n°6) — texte du « Choisir {prénom} ? » : dates, prix total
/// (le même que la carte) et l'assurance que rien n'est débité avant le paiement.
({String title, String message}) chooseDialog655(ApplicationModel app) {
  final String first = app.sitter.name.trim().split(' ').first;
  final String range663 = dateRange651(
      startDate: app.startDate, serviceDate: app.serviceDate, endDate: app.endDate);
  // 663 (ZOE G2) — promenade à heure précise qui passe minuit : un seul créneau, pas « 12 → 13 déc. ».
  final String walk663 = walkSlotOfApplication663(app);
  final String dates = (walk663.isNotEmpty && range663.contains('→')) ? walk663 : range663;
  final String total = candidateTotal2610(app);
  final parts = <String>[
    // « 25 → 28 déc. » finit déjà par un point : jamais « déc.. » (vu au simulateur 05/12).
    if (dates.isNotEmpty) 'cand655_choose_dates'.tr.replaceAll('{dates}', dates).replaceAll('..', '.'),
    total.isNotEmpty
        ? 'cand655_choose_pay'.tr.replaceAll('{price}', total)
        : 'cand655_choose_pay_noprice'.tr,
    'cand655_choose_nodebit'.tr,
  ];
  return (title: 'cand655_choose_title'.tr.replaceAll('{name}', first), message: parts.join(' '));
}

/// 628 — début / fin de la période pour les garanties : la demande d'abord,
/// sinon ce que porte la candidature. Pure.
({DateTime? start, DateTime? end}) guaranteePeriod628(ApplicationModel app, PostModel? post) {
  if (post != null && post.dateMode != 'tbd' && post.startDate != null) {
    return (start: post.startDate, end: post.endDate ?? post.startDate);
  }
  final s = DateTime.tryParse(app.startDate ?? '') ?? DateTime.tryParse(app.serviceDate ?? '');
  return (start: s, end: s);
}

/// 628 (point 7, Daniel 29/10) — toucher la PHOTO ou le PRÉNOM d'un candidat
/// ouvre son profil public (gardien → ServiceProviderDetailScreen, promeneur →
/// WalkerDetailScreen), poussé PAR-DESSUS la feuille : le retour revient à la
/// liste, sans perdre le candidat retenu ni le paiement (site 2910f :
/// `/p/<rôle>/<id>`). Remplaçable en test.
Future<void> Function(ApplicationModel app) openCandidateProfile628 = (app) async {
  final id = app.sitter.id;
  if (id.isEmpty) return;
  track654(kEvCandProfile654); // 654 — mesure
  // 655 (ZOE P1 n°3) — l'identifiant de la candidature suit jusqu'au profil :
  // barre « Choisir {prénom} · total » + « Lui parler » + « ← Mes candidats ».
  CandProfileCtx655.current = candProfileCtx655[app.id];
  try {
    if (app.providerRole == 'walker') {
      await Get.to(() => WalkerDetailScreen(walkerId: id));
    } else {
      await Get.to(() => ServiceProviderDetailScreen(sitterId: id, status: 'pending'));
    }
  } finally {
    CandProfileCtx655.current = null;
  }
};

/// 655 — distance d'un candidat : celle du serveur (`distanceKm655`, même
/// chiffre que le site) quand elle existe, sinon le calcul local. Pure.
int? candidateKmOf655(ApplicationModel a, double? lat, double? lng) {
  final d = a.sitter.distanceKm655;
  if (d != null && d >= 0) return math.max(1, d.round());
  return candidateKm2610(lat, lng, a.sitter.lat, a.sitter.lng);
}

/// 624 — distance arrondie au km (≥ 1), jamais l'adresse. Pure.
int? candidateKm2610(double? lat1, double? lng1, double? lat2, double? lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const r = 6371.0;
  double rad(double d) => d * math.pi / 180;
  final dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  final h = math.pow(math.sin(dLat / 2), 2) +
      math.cos(rad(lat1)) * math.cos(rad(lat2)) * math.pow(math.sin(dLng / 2), 2);
  final km = 2 * r * math.asin(math.min(1.0, math.sqrt(h.toDouble())));
  return math.max(1, km.round());
}

/// v573 — dialogue de confirmation au patron moderne (accepter / refuser un
/// gardien : le moment décisif de l'annonce). Même grammaire que
/// `CustomConfirmationDialog` — carte `AppColors.card`, coins 22, disque
/// teinté, `PoppinsText` + `InterText`, boutons du kit — mais avec un TITRE
/// propre à chaque action, que le dialogue commun (titre générique
/// « misc569_confirm_title ») ne sait pas porter.
///
/// Renvoie `true` seulement si l'utilisateur confirme. Aucun texte nouveau :
/// les clés i18n sont celles des anciens `AlertDialog`.
Future<bool?> _showModernConfirm({
  required BuildContext context,
  required IconData icon,
  required Color tone,
  required String title,
  required String message,
  required String confirmLabel,
  required bool destructive,
}) {
  final bool dark = Theme.of(context).brightness == Brightness.dark;
  return showDialog<bool>(
    context: context,
    barrierDismissible: true,
    // 662 — voile teinté (encre du profil), jamais noir translucide (= gris).
    barrierColor: D667.veilOf(context), // 667 — voile brun
    builder: (dialogCtx) => Dialog(
      backgroundColor: Colors.transparent,
      elevation: 0,
      insetPadding: EdgeInsets.symmetric(horizontal: 28.w, vertical: 24.h),
      child: SingleChildScrollView(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: 360.w),
          child: Container(
            padding: EdgeInsets.fromLTRB(20.w, 24.h, 20.w, 18.h),
            decoration: BoxDecoration(
              color: AppColors.card(dialogCtx),
              borderRadius: BorderRadius.circular(22.r),
              border: Border.all(color: AppColors.divider(dialogCtx)),
              boxShadow: AppColors.cardShadow(dialogCtx),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 56.w,
                  height: 56.w,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.softTint(tone, dark ? 0.22 : 0.12),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(icon,
                      size: 28.sp, color: AppColors.accentOn(dialogCtx, tone)),
                ),
                SizedBox(height: 14.h),
                PoppinsText(
                  text: title,
                  fontSize: 18.sp,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary(dialogCtx),
                  textAlign: TextAlign.center,
                ),
                SizedBox(height: 8.h),
                InterText(
                  text: message,
                  fontSize: 14.sp,
                  fontWeight: FontWeight.w400,
                  height: 1.45,
                  color: AppColors.textSecondary(dialogCtx),
                  textAlign: TextAlign.center,
                ),
                SizedBox(height: 22.h),
                ActionPillButton(
                  label: confirmLabel,
                  icon: icon,
                  tone: tone,
                  kind: destructive
                      ? ActionPillKind.danger
                      : ActionPillKind.filled,
                  expand: true,
                  haptic: destructive,
                  onPressed: () => Navigator.of(dialogCtx).pop(true),
                ),
                SizedBox(height: 10.h),
                ActionPillButton(
                  label: 'common_cancel'.tr,
                  tone: AppColors.textSecondary(dialogCtx),
                  kind: ActionPillKind.ghost,
                  expand: true,
                  onPressed: () => Navigator.of(dialogCtx).pop(false),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

/// 663 (contrôle de ZOE, G4) — place de la mini-carte dans la liste.
enum _MapPlace663 { undecided, top, last }

class _CandidatesSheetBody extends StatefulWidget {
  const _CandidatesSheetBody(
      {required this.postId, this.highlightId, this.chooseNow = false});

  final String postId;
  final String? highlightId;

  /// 627 — arrivée par « Choisir (prénom) » de l'e-mail / du SMS.
  final bool chooseNow;

  @override
  State<_CandidatesSheetBody> createState() => _CandidatesSheetBodyState();
}

class _CandidatesSheetBodyState extends State<_CandidatesSheetBody> {
  final RxBool _busy = false.obs;
  final RxString _writing = ''.obs;
  PostModel? _post;

  /// 628 — candidat retenu AVANT les dates (« Choisir » sur une demande sans
  /// dates, ou lien ?choose=1 sur une telle demande) : dès que les dates sont
  /// posées, l'encart « Choisir (prénom) et payer · prix » apparaît pour lui
  /// (site 2810, c1f7ae29). Vide = pas de candidat retenu.
  String? _fastId;
  bool _datesAutoOpened = false;

  /// 21/12 — même carte « Qu'est-ce qui te retient ? » d'une reconstruction
  /// à l'autre (la liste d'en-tête change de longueur : carte, bandeaux).
  final GlobalKey _hes2112Key = GlobalKey(debugLabel: 'hes2112');

  /// 655 — lignes dépliées / repliées par le propriétaire (sinon : règle
  /// [autoOpen655]) ; lignes dont une zone est ouverte ou en erreur (elles
  /// ne se replient pas) ; clés pour faire défiler jusqu'à une ligne.
  final Map<String, bool> _open655 = <String, bool>{};
  final Set<String> _active655 = <String>{};
  final Map<String, GlobalKey> _rowKeys655 = <String, GlobalKey>{};
  String? _pinSel655;
  bool _mapTracked655 = false;
  bool _hlScrolled655 = false;

  /// 655 (lot 4) — filtre « Tous / Mes préférés ».
  CandFilter655 _filter655 = CandFilter655.all;

  // ── 663 — « Proposer un autre prix », avant et après le choix ──
  /// Candidat dont la zone de proposition doit s'ouvrir, et jeton d'ouverture
  /// (augmenté à chaque demande : bouton de la carte, lien du récapitulatif).
  String? _offerFor663;
  int _offerSeq663 = 0;

  /// Candidats choisis déjà montrés dans cette feuille : s'ils deviennent
  /// payés entre-temps, leur carte reste, avec l'état « Déjà payé ».
  final Set<String> _chosenSeen663 = <String>{};

  /// Le serveur vient de répondre « paiement en cours de vérification » pour
  /// ces candidats : l'état est dit pendant [_payingFor663], puis la
  /// proposition redevient possible (une minuterie par candidat).
  final Set<String> _paying663 = <String>{};
  final Map<String, Timer> _payingTimers663 = <String, Timer>{};
  static const Duration _payingFor663 = Duration(seconds: 45);

  /// '' | 'paying' | 'paid' pour la carte d'un candidat choisi.
  String _payState663(ApplicationModel a) =>
      payState663(a, paying: _paying663.contains(a.id));

  // ── 663 (contrôle de ZOE, G4 — Daniel a demandé « Proposer un autre prix »
  // trois fois : il doit le voir sans chercher) ──
  /// Repère posé juste sous les deux choix du PREMIER candidat (« Choisir à
  /// … » / « Payer … » et « Proposer un autre prix »).
  final GlobalKey _choicesEnd663 = GlobalKey();

  /// La liste défilante des candidats (sa hauteur = la partie visible).
  final GlobalKey _listKey663 = GlobalKey();
  final ScrollController _listCtl663 = ScrollController();

  /// Le cadre de la mini-carte tant que sa place n'est pas tranchée (mesure).
  final GlobalKey _mapKey663 = GlobalKey();

  /// Place de la mini-carte : en haut de la liste (comme avant) quand les
  /// deux choix du premier candidat restent visibles dessous ; sinon APRÈS
  /// les candidats, entière. Elle n'est PAS réduite : son cadrage garde 44 pt
  /// de marge de chaque côté, sous ~90 pt de haut les pastilles sortent du
  /// cadre. Tant que rien n'est mesuré (une image), seul son cadre vide
  /// attend après les candidats : aucun bouton n'est poussé hors de vue, et
  /// la vraie carte est créée directement à sa place (jamais déplacée).
  _MapPlace663 _mapPlace663 = _MapPlace663.undecided;

  /// Plus de mesure : c'est tranché, ou le propriétaire a touché la liste.
  bool _fitLocked663 = false;

  /// Demande une mesure après l'image en cours (ouverture de la feuille,
  /// arrivée de la carte ou du rappel de l'animal, hauteur disponible qui
  /// change).
  void _scheduleFit663() {
    if (_fitLocked663) return;
    WidgetsBinding.instance.addPostFrameCallback((_) => _fit663());
  }

  /// Le propriétaire a touché la liste (défilement, fiche dépliée, filtre,
  /// pastille, zone de prix) : la mini-carte ne bouge plus. Si sa place
  /// n'était pas encore tranchée, elle reste après les candidats — et la
  /// vraie carte remplace le cadre de mesure à l'image suivante.
  void _lockFit663() {
    if (_fitLocked663) return;
    _fitLocked663 = true;
    if (_mapPlace663 != _MapPlace663.undecided) return;
    _mapPlace663 = _MapPlace663.last;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) setState(() {});
    });
    WidgetsBinding.instance.scheduleFrame();
  }

  /// À l'ouverture, SANS que le propriétaire ait rien touché : la mini-carte
  /// va en haut si le repère des deux choix du premier candidat reste alors
  /// dans la partie visible ; sinon elle reste après les candidats. Si la
  /// place vient à manquer ensuite (un bandeau apparaît au-dessus), elle
  /// redescend. Aucun bouton n'est retiré ni caché ; plus rien ne bouge dès
  /// que la liste a été touchée.
  void _fit663() {
    if (!mounted || _fitLocked663) return;
    if (_active655.isNotEmpty ||
        _offerSeq663 > 0 ||
        MediaQuery.viewInsetsOf(context).bottom > 0) {
      _lockFit663();
      return;
    }
    if (!_listCtl663.hasClients) return;
    if (_listCtl663.offset > 0.5) {
      _lockFit663();
      return;
    }
    final RenderObject? view = _listKey663.currentContext?.findRenderObject();
    if (view is! RenderBox || !view.attached || !view.hasSize) return;
    final RenderObject? end = _choicesEnd663.currentContext?.findRenderObject();
    // Bas des deux choix du premier candidat, dans la partie visible ; null
    // sans repère (serveur plus ancien : carte repliée d'avant).
    final double? endY = (end is RenderBox && end.attached)
        ? end.localToGlobal(Offset.zero, ancestor: view).dy
        : null;
    void place(_MapPlace663 p) {
      if (p == _MapPlace663.last) _fitLocked663 = true;
      if (p != _mapPlace663) setState(() => _mapPlace663 = p);
    }

    switch (_mapPlace663) {
      case _MapPlace663.undecided:
        final RenderObject? map = _mapKey663.currentContext?.findRenderObject();
        if (map is! RenderBox || !map.attached || !map.hasSize) return; // pas (encore) de carte
        if (endY == null) {
          place(_MapPlace663.top); // comme avant
          return;
        }
        // Le bloc de la carte (carte + légende) et l'écart de 10 qui suit.
        final double block = map.size.height + 10;
        place(endY + block <= view.size.height + 0.5
            ? _MapPlace663.top
            : _MapPlace663.last);
      case _MapPlace663.top:
        if (endY != null && endY > view.size.height + 0.5) {
          place(_MapPlace663.last);
        }
      case _MapPlace663.last:
        _fitLocked663 = true;
    }
  }

  /// Ouvre la zone « Proposer un autre prix » de [app] : la ligne se déplie
  /// et la zone vient à l'écran. Aucun appel au serveur.
  void _openOffer663(ApplicationModel app) {
    if (_busy.value || !mounted) return;
    _lockFit663();
    setState(() {
      _open655[app.id] = true;
      _offerFor663 = app.id;
      _offerSeq663++;
    });
  }

  /// Envoi d'une proposition ; « paiement en cours de vérification » : l'état
  /// est affiché sur la carte, puis la proposition redevient possible.
  Future<Result644> _propose663(ApplicationModel app, double amount) async {
    final Result644 r = await _controller.proposePrice644(
        applicationId: app.id,
        amount: amount,
        currency: candidateCurrency644(app));
    if (!r.ok && r.code == 'OFFER_PAYMENT_IN_PROGRESS' && mounted) {
      final String id = app.id;
      setState(() => _paying663.add(id));
      _payingTimers663[id]?.cancel();
      _payingTimers663[id] = Timer(_payingFor663, () {
        _payingTimers663.remove(id);
        _paying663.remove(id);
        if (mounted) setState(() {});
      });
    }
    return r;
  }

  /// « Payer [total] » d'un candidat DÉJÀ choisi : la feuille se ferme et
  /// l'appelant ouvre le paiement de sa réservation, au total affiché sur le
  /// bouton (recontrôlé par le serveur avant tout débit). Aucun nouvel accord.
  void _payChosen663(ApplicationModel app) {
    final String b = app.bookingId ?? app.priceOffer?.bookingId ?? '';
    if (!RegExp(r'^[0-9a-fA-F]{24}$').hasMatch(b)) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'cand644_later_err'.tr);
      return;
    }
    final double? total = candidateTotalValue644(app);
    if (Pay661Flags.on && total != null) {
      Navigator.of(context).pop(Pay661Go(
          bookingId: b, total: total, currency: candidateCurrency644(app)));
      return;
    }
    Navigator.of(context).pop(b);
  }

  void _setFilter655(CandFilter655 f) {
    if (f == _filter655) return;
    _lockFit663();
    track654(f == CandFilter655.favorites ? kEvFilterFav655 : kEvFilterAll655);
    setState(() => _filter655 = f);
  }

  bool _isOpen655(ApplicationModel a, int count) {
    if (!Flags644.compactList) return true;
    if (_active655.contains(a.id)) return true;
    return _open655[a.id] ?? autoOpen655(a, highlightId: widget.highlightId, count: count);
  }

  void _toggle655(ApplicationModel a, int count) {
    _lockFit663();
    final bool open = _isOpen655(a, count);
    if (open && _active655.contains(a.id)) return; // zone ouverte : on la garde
    if (!open) {
      track654(kEvCandRow655);
      // 655 (lot 4) — « Vus récemment » : la fiche dépliée compte comme vue.
      Ret655Controller.to.markViewed(
          providerId: a.sitter.id,
          providerRole: a.providerRole == 'walker' ? 'walker' : 'sitter',
          applicationId: a.id);
    }
    setState(() => _open655[a.id] = !open);
  }

  /// 655 — appui sur une pastille : la ligne s'ouvre et vient à l'écran.
  void _onPin655(String id) {
    _lockFit663();
    track654(kEvCandPin655);
    setState(() {
      _open655[id] = true;
      _pinSel655 = id;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _rowKeys655[id]?.currentContext;
      if (ctx == null || !mounted) return;
      // 657 — la ligne est déjà entière à l'écran : on ne bouge rien (avant,
      // la liste glissait de quelques points et la rangée « Tous / Mes
      // préférés » restait à moitié sous l'en-tête).
      if (rowFullyVisible657(ctx)) return;
      unawaited(Scrollable.ensureVisible(ctx,
          duration: const Duration(milliseconds: 320),
          curve: Curves.easeOutCubic,
          alignment: 0.04));
    });
  }

  ApplicationsController get _controller => Get.isRegistered<ApplicationsController>()
      ? Get.find<ApplicationsController>()
      : Get.put(ApplicationsController());

  @override
  void initState() {
    super.initState();
    // 655 (lot 6) — le journal nomme l'écran « candidats » tant que la feuille
    // est au premier plan (même nom pour ApiClient et pour la feuille).
    AppLog655.enterScreen('candidats');
    unawaited(_loadPost());
  }

  @override
  void dispose() {
    for (final Timer t in _payingTimers663.values) {
      t.cancel();
    }
    _listCtl663.dispose();
    AppLog655.leaveScreen('candidats');
    super.dispose();
  }

  Future<void> _loadPost() async {
    if (!Get.isRegistered<PostRepository>()) return;
    try {
      final p = await Get.find<PostRepository>().getPostById(widget.postId);
      if (mounted && p != null) setState(() => _post = p);
      // 628 — lien « Choisir <prénom> » (?choose=1) sur une demande SANS
      // dates : les dates s'ouvrent d'office, le candidat est retenu (site
      // 2810). Une seule fois.
      final h = widget.highlightId;
      if (mounted && p != null && widget.chooseNow && p.dateMode == 'tbd' &&
          !_datesAutoOpened && h != null && h.isNotEmpty) {
        _datesAutoOpened = true;
        _fastId = h;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) unawaited(_openDates());
        });
      }
    } catch (e, st) {
      AppLog655.warn('LOAD_FAILED', screen: 'post_candidates_sheet', error: e, stack: st);
      /* la page reste utilisable sans la demande */
    }
  }

  /// Candidats en attente : celui de la notification d'abord, puis les
  /// PawBoost, puis l'ordre du serveur (628 — plus de retri par date).
  /// 644 — s'y ajoutent les réservations « payer plus tard » en cours, et
  /// l'ordre devient celui du site (photo, identité vérifiée, distance, prix ;
  /// promenade / visite : plus de 10 km en bas), PawBoost gardé devant.
  List<ApplicationModel> _candidates() {
    // 663 — s'y ajoute le candidat déjà CHOISI et pas encore payé (« Payer
    // [total] », proposition encore possible) ; s'il est payé pendant que la
    // feuille est ouverte, sa carte reste avec l'état « Déjà payé ».
    final mine = _controller.applications.where((a) =>
        a.postId == widget.postId &&
        (a.status.toLowerCase().trim() == 'pending' ||
            (Flags644.payLater && isHeld644(a)) ||
            isChosen663(a) ||
            (_chosenSeen663.contains(a.id) && payState663(a) == 'paid')));
    final List<ApplicationModel> sorted = !Flags644.order
        ? orderCandidates628(mine, widget.highlightId)
        : sortCandidates644(mine,
            kmOf: _kmOf, highlightId: widget.highlightId, postServices: _post?.serviceTypes);
    // 663 — le candidat choisi (il reste à payer) passe en tête, ordre gardé.
    bool chosen(ApplicationModel a) =>
        isChosen663(a) || (_chosenSeen663.contains(a.id) && payState663(a) == 'paid');
    if (!sorted.any(chosen)) return sorted;
    return <ApplicationModel>[...sorted.where(chosen), ...sorted.where((a) => !chosen(a))];
  }

  int? _kmOf(ApplicationModel a) {
    final p = _post?.location;
    return candidateKmOf655(a, p?.lat, p?.lng);
  }

  /// 644 — « chien » / « chat » / autre, pour le message prêt « un chien comme le mien ».
  String _animalKind() {
    final p = _post;
    if (p == null) return '';
    if (p.animalTypes.isNotEmpty) return p.animalTypes.first;
    return p.pets.isNotEmpty ? p.pets.first.category : '';
  }

  bool _postIsTbd(List<ApplicationModel> list) {
    final p = _post;
    if (p != null) return p.dateMode == 'tbd';
    return list.any(applicationNeedsDates620);
  }

  Future<void> _openDates() async {
    var p = _post;
    if (p == null) {
      await _loadPost();
      p = _post;
    }
    if (p == null || !mounted) {
      CustomSnackbar.showError(
          title: 'common_error'.tr, message: 'cand2610_editor_error'.tr);
      return;
    }
    final saved = await PostDatesSheet2610.show(context, p);
    if (saved) {
      await _loadPost();
    } else if (mounted && _fastId != null) {
      // 628 — dates abandonnées : le candidat n'est plus « retenu ».
      setState(() => _fastId = null);
    }
  }

  /// 628 — « Choisir » sur une demande sans dates (ou candidature indicative) :
  /// on retient le candidat et on ouvre les dates ; dès qu'elles sont posées,
  /// l'encart « Choisir (prénom) et payer · prix » s'affiche pour lui, prix
  /// recalculé par le serveur (parité site 2810). Un geste de moins.
  Future<void> _chooseDatesThenPay(ApplicationModel app) async {
    if (_busy.value) return;
    setState(() => _fastId = app.id);
    await _openDates();
    // 661 — dates posées : le MÊME récapitulatif s'ouvre pour ce candidat,
    // au prix recalculé par le serveur (sinon l'encart reste, il y mène aussi).
    if (!Pay661Flags.on || !mounted || _fastId != app.id) return;
    final fresh = _controller.applications.firstWhereOrNull((a) => a.id == app.id);
    if (fresh == null || fresh.status.toLowerCase().trim() != 'pending') return;
    if (_postIsTbd([fresh]) || payRecap661(fresh) == null) return;
    await _recap661(fresh);
  }

  /// 661 — « Choisir » → récapitulatif → « Payer ». Aucun appel au serveur
  /// tant que le propriétaire n'a pas appuyé sur « Payer » ; refus du
  /// serveur : message sur le récapitulatif, rien n'est perdu.
  Future<void> _recap661(ApplicationModel app) async {
    if (_busy.value) return;
    final recap = payRecap661(app);
    if (recap == null) {
      if (applicationIsStale620(app)) warnStale620();
      return;
    }
    final bool later = Flags644.payLater &&
        app.status.toLowerCase().trim() == 'pending' &&
        app.payLater?.canReserve == true;
    final Pay661Go? go = await showPayRecap661(
      context,
      app: app,
      recap: recap,
      post: _post,
      // 663 — lien discret « Proposer un autre prix » : le récapitulatif se
      // referme (aucun choix, aucun paiement) et la zone du candidat s'ouvre.
      onOffer: (isV663(app) && canOffer663(app, tbd: _postIsTbd([app])))
          ? () => _openOffer663(app)
          : null,
      accept: (onError) async {
        _busy.value = true;
        try {
          return await _controller.respondToApplicationFull(
            applicationId: app.id,
            action: 'accept',
            onError661: onError,
            quiet661: true,
          );
        } finally {
          _busy.value = false;
        }
      },
      onPayLater: later
          ? () async {
              final r = await _controller.reserveLater644(app.id);
              if (r.ok && Get.isRegistered<BookingsController>()) {
                unawaited(Get.find<BookingsController>().loadBookings(silent: true));
              }
              return r;
            }
          : null,
    );
    if (go != null && mounted) Navigator.of(context).pop(go);
  }

  /// 644 — « Lui parler avant de réserver » : les 4 messages prêts, puis la
  /// conversation (mécanisme d'avant, [_write]) avec le texte choisi dans le
  /// champ, modifiable. Réservation en cours ou option coupée : la
  /// conversation directement.
  /// 655 (ZOE P1 n°3) — ce que le profil ouvert depuis cette ligne doit
  /// savoir : prénom, total de la ligne, et les MÊMES actions que la feuille.
  void _registerProfile655(ApplicationModel app, bool tbd) {
    final String name = app.sitter.name.trim();
    final bool locked = applicationIsStale620(app) || applicationIsIndicative620(app) || tbd;
    candProfileCtx655[app.id] = CandProfileCtx655(
      applicationId: app.id,
      providerId: app.sitter.id,
      firstName: name.isEmpty ? '' : name.split(RegExp(r'\s+')).first,
      total: candidateTotal2610(app),
      chosen: isChosen663(app), // 663 — déjà choisi : « Payer {total} », plus « Choisir »
      lockedLabel: applicationIsStale620(app)
          ? 'dates620_stale_label'.tr
          : (locked ? 'dates620_choose_locked'.tr : ''),
      onChoose: () async {
        if (!mounted) return;
        // 663 — déjà choisi : il reste à payer (aucun second accord).
        if (isChosen663(app)) {
          _payChosen663(app);
          return;
        }
        await _accept(app);
      },
      onTalk: () async {
        if (mounted) await _talk(app, tbd);
      },
    );
  }

  Future<void> _talk(ApplicationModel app, bool tbd) async {
    if (!Flags644.talkBefore || isHeld644(app)) return _write(app);
    if (_writing.value.isNotEmpty) return;
    final bool isWalker = app.providerRole == 'walker';
    final String name = app.sitter.name.isNotEmpty ? app.sitter.name : 'provider_unknown'.tr;
    final String? draft = await showTalkSheet644(
      context,
      firstName: name.split(' ').first,
      questions: questions644(isWalker: isWalker, animalKind: _animalKind(), tbd: tbd),
      roleColor: isWalker ? const Color(0xFF078A3C) : const Color(0xFF2B6AFD),
    );
    if (draft == null || !mounted) return;
    await _write(app, draft: draft);
  }

  /// 676 (point 13) — « Répondre à … » sous le message du candidat : la
  /// conversation directement (pas de messages prêts : il a déjà écrit). Au
  /// retour, la liste est relue : « Pas encore lu » disparaît.
  Future<void> _reply676(ApplicationModel app) async {
    track654('app_cand_msg_repondre');
    await _write(app);
    if (mounted) unawaited(_controller.reloadQuiet663());
  }

  /// 644 — « Payer maintenant » d'une réservation « payer plus tard » : la
  /// feuille se ferme et l'appelant ouvre le paiement existant de la réservation.
  void _payNow(ApplicationModel app) {
    final String b = app.bookingId ?? '';
    if (!RegExp(r'^[0-9a-fA-F]{24}$').hasMatch(b)) {
      CustomSnackbar.showError(title: 'common_error'.tr, message: 'cand644_later_err'.tr);
      return;
    }
    Navigator.of(context).pop(b);
  }

  Future<void> _write(ApplicationModel app, {String draft = ''}) async {
    if (_writing.value.isNotEmpty) return;
    _writing.value = app.id;
    final isWalker = app.providerRole == 'walker';
    try {
      // 08/12 (ZOE, lot C) — chemin unique : le MÊME fil que depuis son
      // profil ou une notification (fil existant retrouvé, double appui sans
      // 2e écran) ; le message prêt reste posé dans le champ.
      await ChatOpen0812.open(
        context: context,
        peerId: app.sitter.id,
        peerRole: isWalker ? 'walker' : 'sitter',
        peerName: app.sitter.name,
        peerAvatar: app.sitter.avatar.url,
        initialDraft: draft,
        viewerRole: 'owner',
      );
    } finally {
      _writing.value = '';
    }
  }

  Future<void> _accept(ApplicationModel app) async {
    if (_busy.value) return;
    // 620 — candidature indicative (demande sans dates) : on ne choisit pas,
    // on pose d'abord les dates.
    if (applicationIsStale620(app)) {
      warnStale620(); // 621 — tarif à venir : rien à choisir encore
      return;
    }
    track654(kEvCandChoose654); // 654 — mesure : a appuyé sur « Choisir »
    if (applicationIsIndicative620(app) || _postIsTbd([app])) {
      await _chooseDatesThenPay(app); // 628 — dates puis paiement
      return;
    }
    // 661 — plus de boîte « Choisir ? » : le récapitulatif EST la confirmation.
    if (Pay661Flags.on) {
      await _recap661(app);
      return;
    }
    final confirmed = await _showModernConfirm(
      context: context,
      icon: Icons.verified_rounded,
      tone: AppColors.primaryColor,
      // 655 (ZOE P2 n°6) — plus de promesse « les autres seront informés » :
      // prénom, dates, prix, et « rien n'est débité » tant qu'il n'a pas payé.
      title: chooseDialog655(app).title,
      message: chooseDialog655(app).message,
      confirmLabel: 'candidates_choose_confirm'.tr,
      destructive: false,
    );
    if (confirmed != true) return;
    _busy.value = true;
    try {
      final res = await _controller.respondToApplicationFull(
        applicationId: app.id,
        action: 'accept',
      );
      // 654 — la feuille ne se ferme que si le choix est passé (avant : elle
      // se fermait aussi sur un refus, le propriétaire revenait à l'accueil
      // avec un message furtif). Refus : il reste devant ses candidats.
      // Elle renvoie la réservation créée : le paiement s'ouvre même si le
      // rechargement de la liste a échoué entre-temps.
      if (res != null && mounted) {
        Navigator.of(context).pop(bookingIdFromRespond654(res));
      }
    } finally {
      _busy.value = false;
    }
  }

  /// 627 — « Choisir (prénom) et payer » : l'encart EST la confirmation
  /// (texte explicite au-dessus du bouton, comme le site). Choix envoyé, la
  /// feuille se ferme ; l'appelant ouvre le paiement de la réservation créée.
  Future<void> _acceptAndPay(ApplicationModel app) async {
    if (_busy.value) return;
    track654(kEvCandChoose654); // 654 — mesure
    if (Pay661Flags.on) {
      await _recap661(app); // 661 — même récapitulatif que « Choisir »
      return;
    }
    _busy.value = true;
    try {
      final res = await _controller.respondToApplicationFull(
        applicationId: app.id,
        action: 'accept',
      );
      // 654 — renvoie la réservation créée (voir [_accept]).
      if (res != null && mounted) {
        Navigator.of(context).pop(bookingIdFromRespond654(res));
      }
    } finally {
      _busy.value = false;
    }
  }

  Future<void> _reject(ApplicationModel app) async {
    if (_busy.value) return;
    final confirmed = await _showModernConfirm(
      context: context,
      icon: Icons.warning_amber_rounded,
      tone: ActionTone.danger,
      title: 'candidates_reject_dialog_title'.tr,
      message:
          'candidates_reject_dialog_message'.trParamsNom667({'name': app.sitter.name}),
      confirmLabel: 'common_reject'.tr,
      destructive: true,
    );
    if (confirmed != true) return;
    _busy.value = true;
    try {
      await _controller.respondToApplication(
        applicationId: app.id,
        action: 'reject',
      );
    } finally {
      _busy.value = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final mq = MediaQuery.of(context);
    // 663 (contrôle de ZOE, clavier) — clavier ouvert (« Propose ton prix ») :
    // la phrase d'aide du titre et le rappel « Pour Rex · … » s'effacent le
    // temps de la saisie, pour que le champ, le détail et « Envoyer ma
    // proposition » tiennent au-dessus du clavier (iPhone et Android).
    final bool typing663 = mq.viewInsets.bottom > 0;
    return ClipRRect(
      // 661 (Daniel 11/12) — fond de feuille du kit : base chaude + motif.
      borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      child: Backdrop661(child: Container(
      key: const Key('cand2610_sheet'),
      constraints: BoxConstraints(
        maxHeight: mq.size.height * 0.92,
      ),
      // 661 (PAM, finition) — feuille ivoire (kit 661), marges de 20.
      decoration: BoxDecoration(
        color: Colors.transparent,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: EdgeInsets.fromLTRB(
        U661.gutter,
        8,
        U661.gutter,
        // v569 — `padding.bottom` = 0 sur le Samsung de Daniel.
        // 644 — clavier ouvert (champ « Proposer mon prix ») : la feuille
        // remonte au-dessus du clavier ; clavier fermé, rien ne change.
        20.h + (mq.viewInsets.bottom > 0 ? mq.viewInsets.bottom : appBottomInset(context)),
      ),
      child: Obx(() {
        // Touching .applications/.isLoading inside Obx so reactive.
        final loading = _controller.isLoading.value;
        final all = _candidates();
        // 655 (lot 4) — filtre « Mes préférés » (cœur du prestataire).
        final bool ret = Ret655Flags.on;
        final Set<String> favIds = ret
            ? Ret655Controller.to.favs.favoriteIds.toSet()
            : const <String>{};
        bool isFav(ApplicationModel a) => favIds.contains(a.sitter.id);
        final int favCount = all.where(isFav).length;
        final list = ret
            ? applyCandFilter655(all, _filter655, isFav)
            : all;
        final bool tbd = all.isNotEmpty && _postIsTbd(all);
        final int stale620 = all.where(applicationIsStale620).length;
        // 628 — candidat retenu avant les dates (`_fastId`) : l'encart dès que
        // les dates sont posées, comme pour le lien ?choose=1.
        final String? fastId = _fastId ?? widget.highlightId;
        final ApplicationModel? fast = fastChoice627(
            applications: all,
            focusId: fastId,
            chooseNow: widget.chooseNow || _fastId != null,
            tbd: tbd);
        final period = fast == null ? null : guaranteePeriod628(fast, _post);
        final String place = all
            // 677 — « Chez moi » / « Chez le gardien », jamais un lieu que personne n'a choisi.
            .map((a) => carePlaceLine677(
                  serviceType: a.serviceType,
                  location: a.serviceLocation,
                  chosen: _post?.placeChosen667 ?? false,
                  viewerIsOwner: true,
                  meetingPoint: a.meetingPoint,
                ))
            .firstWhere((t) => t.isNotEmpty, orElse: () => '');
        // 655 — petite carte des candidats (demande + pastilles floutées).
        final PostLocation? loc = _post?.location;
        final List<CandPin655> pins655 =
            Flags644.candMap ? candPins655(list, kmOf: _kmOf, isFavorite: isFav) : const <CandPin655>[];
        final bool map655 =
            showCandMap655(postLat: loc?.lat, postLng: loc?.lng, pins: pins655);
        // 655 — arrivée par une notification : la ligne du candidat (dépliée
        // d'office) vient à l'écran, sous la carte, une seule fois.
        final String hl = widget.highlightId ?? '';
        // 661 (ZOE, simulateur) — le candidat de la notification est déjà le
        // PREMIER de la liste, juste sous la carte : on ne défile pas (sinon la
        // liste allait en butée et la carte restait coupée en une bande).
        if (Flags644.compactList && hl.isNotEmpty && !_hlScrolled655 &&
            list.isNotEmpty && list.first.id == hl) {
          _hlScrolled655 = true;
        }
        if (Flags644.compactList && hl.isNotEmpty && !_hlScrolled655 &&
            list.any((a) => a.id == hl)) {
          _hlScrolled655 = true;
          WidgetsBinding.instance.addPostFrameCallback((_) {
            Future<void>.delayed(const Duration(milliseconds: 350), () {
              final ctx = _rowKeys655[hl]?.currentContext;
              if (ctx == null || !mounted || !ctx.mounted) return;
              // Déjà bien visible (sous la carte) : on ne bouge rien.
              final double screenH = MediaQuery.sizeOf(ctx).height;
              final box = ctx.findRenderObject();
              if (box is RenderBox && box.attached) {
                final double top = box.localToGlobal(Offset.zero).dy;
                if (top < screenH * 0.55) return;
              }
              // 657 — ligne entière à l'écran : la liste ne glisse pas.
              if (rowFullyVisible657(ctx)) return;
              unawaited(Scrollable.ensureVisible(ctx,
                  duration: const Duration(milliseconds: 320),
                  curve: Curves.easeOutCubic,
                  alignment: 0.04));
            });
          });
        }
        if (map655 && !_mapTracked655) {
          _mapTracked655 = true;
          track654(kEvCandMap655);
        }
        // 663 (G4) — la mini-carte : en haut quand les deux choix du premier
        // candidat restent visibles dessous, sinon après les candidats
        // ([_fit663]). Jamais réduite, jamais retirée.
        final bool mapPending663 = _mapPlace663 == _MapPlace663.undecided;
        final Widget? map663 = !map655
            ? null
            : KeyedSubtree(
                // Clé globale pendant la mesure seulement : la vraie carte
                // naît à sa place, elle n'est jamais déplacée d'un endroit
                // de la liste à l'autre.
                key: mapPending663 ? _mapKey663 : const ValueKey<String>('cand663_map_slot'),
                child: CandMap655(
                  // Une image, le temps de la mesure ; jamais une fois la
                  // liste touchée ([_lockFit663] tranche aussitôt).
                  measureOnly: mapPending663 && Flags644.compactList,
                  // 661 — carte plus basse : la liste des candidats passe
                  // avant (Daniel : « comparer facilement »).
                  height: Cand661Flags.on ? 120 : 180,
                  spec: CandMapSpec655(
                    homeLat: loc!.lat!,
                    homeLng: loc.lng!,
                    walking: (_post?.serviceTypes ?? const <String>[]).isNotEmpty &&
                        _post!.serviceTypes.every((t) => t == 'dog_walking'),
                    // 655 (lot 5) — bulles écartées : aucune ne cache l'autre.
                    pins: declutterPins655(pins655, homeLat: loc.lat!, homeLng: loc.lng!),
                    selectedId: _pinSel655 ?? widget.highlightId,
                    onPin: _onPin655,
                  ),
                ),
              );
        final bool mapBelow663 = map663 != null &&
            _mapPlace663 != _MapPlace663.top &&
            Flags644.compactList &&
            list.isNotEmpty;
        final header = <Widget>[
          if (ret && showCandFilter655(count: all.length))
            CandFilterBar655(
              filter: _filter655,
              total: all.length,
              favCount: favCount,
              onChanged: _setFilter655,
            ),
          if (ret && _filter655 == CandFilter655.favorites && list.isEmpty && all.isNotEmpty)
            CandFilterEmpty655(
              total: all.length,
              onAll: () => _setFilter655(CandFilter655.all),
            ),
          if (map663 != null && !mapBelow663) map663,
          if (fast != null)
            FastChoose627(
              app: fast,
              busy: _busy,
              onPressed: () => _acceptAndPay(fast),
              periodStart: period?.start,
              periodEnd: period?.end,
            ),
          if (tbd) _TbdBanner2610(onTap: _openDates),
          if (stale620 > 0) StaleBanner620(count: stale620),
          if (place.isNotEmpty)
            Row(
              key: const Key('candidates_service_location'),
              children: [
                // 661 (PAM, 2e passe) — information discrète, pas un titre.
                Icon(Icons.place_outlined, size: 16, color: U661.muted(context)),
                const SizedBox(width: 8),
                Expanded(child: Text(place, style: T661.caption(context))),
              ],
            ),
          // 21/12 (PAM) — « Qu'est-ce qui te retient ? » juste avant les
          // candidats : rien tant que le serveur ne répond pas `ask: true`.
          HesitationCard2112(key: _hes2112Key, postId: widget.postId),
        ];
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                margin: const EdgeInsets.only(bottom: 8),
                decoration: BoxDecoration(
                  color: U661.line(context),
                  borderRadius: BorderRadius.circular(2.r),
                ),
              ),
            ),
            _header(context, all.length,
                anyChosen663: all.any(isChosen663), typing663: typing663),
            const SizedBox(height: 10),
            // Lot 10 — rappel en tête : vignette + « Pour Rex · 25 → 28 déc. ».
            if (!typing663 && (_post?.pets ?? const <PostPet>[]).isNotEmpty)
              CandPetReminder655(post: _post!),
            // 654 — rappel doux « Active les notifications » (propriétaire
            // sans autorisation, au plus une fois par jour, jamais bloquant).
            if (!typing663 && all.isNotEmpty)
              NotifNudge654(
                surface: 'candidats',
                padding: EdgeInsets.only(bottom: 10.h),
              ),
            Flexible(
              // 663 (G4) — LayoutBuilder : dès que la hauteur disponible
              // change (rappel de l'animal, bandeau), la mesure « les deux
              // choix sont visibles » est refaite ([_fit663]).
              child: LayoutBuilder(builder: (context, _) {
                if (loading && all.isEmpty) return const _CandidatesSkeleton();
                if (all.isEmpty) return _empty(context);
                _scheduleFit663();
                // 644 — intertitre « Plus loin de chez toi » avant le 1er candidat à plus de 10 km.
                final String farId = Flags644.order
                    ? firstFarId644(list,
                        kmOf: _kmOf,
                        highlightId: widget.highlightId,
                        postServices: _post?.serviceTypes)
                    : '';
                // 645 — repères « Le plus proche » / « Le moins cher » (règle du site).
                final CandBadges645 badges = badges645(list, kmOf: _kmOf);
                Widget item(int i) {
                    if (i < header.length) return header[i];
                    final app = list[i - header.length];
                    final int n = all.length;
                    _registerProfile655(app, tbd);
                    // 663 — candidat déjà choisi (pas encore payé) et état
                    // de son paiement.
                    final bool chosen663 = isChosen663(app) ||
                        (_chosenSeen663.contains(app.id) && payState663(app) == 'paid');
                    if (isChosen663(app)) _chosenSeen663.add(app.id);
                    final String pay663 = chosen663 ? _payState663(app) : '';
                    final bool open = _isOpen655(app, n);
                    final GlobalKey rowKey =
                        _rowKeys655.putIfAbsent(app.id, () => GlobalKey());
                    final Widget card = KeyedSubtree(
                      key: rowKey,
                      child: !open
                          ? KeyedSubtree(
                              key: Key('cand2610_card_${app.id}'),
                              // 661 — carte lisible : présentation + « Choisir »
                              // et « Écrire » sans déplier (Daniel, 09/12).
                              child: Cand661Flags.on
                                  ? CandCard661(
                                      app: app,
                                      km: _kmOf(app),
                                      highlighted: app.id == widget.highlightId,
                                      selected: app.id == _pinSel655,
                                      closest: badges.closest(app, _kmOf(app)),
                                      cheapest: badges.cheapest(app),
                                      busy: _busy,
                                      writing: _writing,
                                      onOpen: () => _toggle655(app, n),
                                      onChoose: () => _accept(app),
                                      onWrite: () => _talk(app, tbd),
                                      onReply: () => _reply676(app),
                                      // 663 — « Proposer un autre prix » sur la
                                      // carte ; candidat choisi : « Payer ».
                                      chosen: chosen663,
                                      payState: pay663,
                                      // 663 (G4) — repère des deux choix du
                                      // premier candidat.
                                      actionsEndKey:
                                          identical(app, list.first) ? _choicesEnd663 : null,
                                      onPay: () => _payChosen663(app),
                                      onOffer: (pay663.isEmpty &&
                                              isV663(app) &&
                                              canOffer663(app, tbd: tbd))
                                          ? () => _openOffer663(app)
                                          : null,
                                    )
                                  : CandRow655(
                                app: app,
                                km: _kmOf(app),
                                highlighted: app.id == widget.highlightId,
                                selected: app.id == _pinSel655,
                                closest: badges.closest(app, _kmOf(app)),
                                cheapest: badges.cheapest(app),
                                onTap: () => _toggle655(app, n),
                              ),
                            )
                          : _CandidateCard(
                      compact: Flags644.compactList,
                      onCollapse: (Flags644.compactList && n > 1)
                          ? () => _toggle655(app, n)
                          : null,
                      onActive: (v) {
                        if (v) {
                          _lockFit663();
                          _active655.add(app.id);
                        } else {
                          _active655.remove(app.id);
                        }
                      },
                      app: app,
                      busy: _busy,
                      writing: _writing,
                      tbd: tbd,
                      highlighted: app.id == widget.highlightId,
                      km: _kmOf(app),
                      closest: badges.closest(app, _kmOf(app)),
                      cheapest: badges.cheapest(app),
                      postServices: _post?.serviceTypes,
                      held: Flags644.payLater && isHeld644(app),
                      onWrite: () => _talk(app, tbd),
                      onReply676: () => _reply676(app),
                      onAccept: () => _accept(app),
                      onReject: () => _reject(app),
                      onPayNow: () => _payNow(app),
                      onReserveLater: () => _controller.reserveLater644(app.id),
                      onProposePrice: (amount) => _propose663(app, amount),
                      // 663
                      chosen663: chosen663,
                      payState663: pay663,
                      onPayChosen663: () => _payChosen663(app),
                      offerToken663:
                          _offerFor663 == app.id ? _offerSeq663 : 0,
                      actionsEndKey663:
                          identical(app, list.first) ? _choicesEnd663 : null,
                    ),
                    );
                    if (app.id != farId) return card;
                    return Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [const FarHeader644(), SizedBox(height: 10.h), card],
                    );
                }

                final int count = header.length + list.length;
                // 655 — liste courte : TOUTES les lignes sont construites (une
                // colonne, quelques dizaines de lignes au plus) pour qu'un appui
                // sur une pastille fasse défiler jusqu'à n'importe laquelle.
                if (Flags644.compactList) {
                  // 663 (G4) — dès que le propriétaire fait défiler, la
                  // mini-carte ne bouge plus.
                  return NotificationListener<UserScrollNotification>(
                    onNotification: (_) {
                      _lockFit663();
                      return false;
                    },
                    child: SingleChildScrollView(
                      key: _listKey663,
                      controller: _listCtl663,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          for (var i = 0; i < count; i++) ...[
                            if (i > 0) const SizedBox(height: 10),
                            SizedBox(width: double.infinity, child: item(i)),
                            // Écran court : la mini-carte, entière, après
                            // le dernier candidat.
                            if (mapBelow663 && i == count - 1) ...[
                              const SizedBox(height: 10),
                              SizedBox(width: double.infinity, child: map663),
                            ],
                          ],
                        ],
                      ),
                    ),
                  );
                }
                return ListView.separated(
                  shrinkWrap: true,
                  padding: EdgeInsets.zero,
                  itemCount: count,
                  separatorBuilder: (_, __) => SizedBox(height: 10.h),
                  itemBuilder: (_, i) => item(i),
                );
              }),
            ),
          ],
        );
      }),
    )));
  }

  Widget _empty(BuildContext context) {
    // v573 — état vide illustré (disque teinté + icône).
    return Padding(
      padding: EdgeInsets.symmetric(vertical: 28.h),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 64.w,
            height: 64.w,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: AppColors.softTint(AppColors.primaryColor, 0.10),
              shape: BoxShape.circle,
            ),
            child: Icon(Icons.groups_2_rounded,
                size: 30.sp,
                color: AppColors.accentOn(context, AppColors.primaryColor)),
          ),
          SizedBox(height: 12.h),
          InterText(
            text: 'candidates_empty'.tr,
            fontSize: 13.sp,
            fontWeight: FontWeight.w500,
            textAlign: TextAlign.center,
            color: AppColors.textSecondary(context),
          ),
        ],
      ),
    );
  }

  /// 624 — « Tes candidats (N) » + la phrase du site (écrire d'abord,
  /// choisir ensuite, payer après).
  Widget _header(BuildContext context, int n,
      {bool anyChosen663 = false, bool typing663 = false}) {
    // 661 (PAM, finition) — titre + fermeture sur une ligne ; la phrase
    // d'aide prend toute la largeur dessous (une ligne de moins).
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: KeyedSubtree(
                key: const Key('cand2610_title'),
                child: Text(
                  n > 0 ? '${'cand2610_title'.tr} ($n)' : 'cand2610_title'.tr,
                  style: T661.screenTitle(context).copyWith(fontSize: 20),
                ),
              ),
            ),
            const SizedBox(width: U661.s1),
            Semantics(
              button: true,
              label: MaterialLocalizations.of(context).closeButtonTooltip,
              excludeSemantics: true,
              child: Material(
                color: U661.quiet(context),
                shape: const CircleBorder(),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: () => Navigator.of(context).pop(),
                  child: SizedBox(
                    width: 36,
                    height: 36,
                    child: Icon(Icons.close_rounded, size: 20, color: U661.soft(context)),
                  ),
                ),
              ),
            ),
          ],
        ),
        // 663 (consolidation) — candidat déjà choisi : plus de « Tu choisis ensuite… », il reste à payer.
        // 663 (clavier) — masquée pendant la saisie d'un prix.
        if (!typing663) ...[
          const SizedBox(height: 4),
          Text(anyChosen663 ? 'cons663_sub_chosen'.tr : 'cand2610_sub'.tr, maxLines: 3, style: T661.caption(context).copyWith(fontSize: 12.5, height: 1.3)),
        ],
      ],
    );
  }
}

/// 627 (PAM) — encart « Réserver (prénom) ? » + « Choisir (prénom) et payer ·
/// prix » (parité site `data-fast-2710`) : liseré orange propriétaire, UN
/// bouton qui confirme le choix puis ouvre le paiement sécurisé.
class FastChoose627 extends StatelessWidget {
  const FastChoose627({
    super.key,
    required this.app,
    required this.busy,
    required this.onPressed,
    this.periodStart,
    this.periodEnd,
  });

  final ApplicationModel app;
  final RxBool busy;
  final VoidCallback onPressed;

  /// 628 — période du service (garanties 72 h / fêtes).
  final DateTime? periodStart;
  final DateTime? periodEnd;

  @override
  Widget build(BuildContext context) {
    final Color owner = AppColors.primaryColor;
    final String name =
        app.sitter.name.isNotEmpty ? app.sitter.name : 'provider_unknown'.tr;
    final String first = name.split(' ').first;
    final String total = candidateTotal2610(app);
    return Container(
      key: const Key('cand627_fast'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(12.w, 12.h, 12.w, 10.h),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: owner, width: 2),
        boxShadow: AppColors.cardShadow(context),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 628 (point 7) — le titre (prénom) ouvre le profil public du candidat.
          GestureDetector(
            key: Key('cand628_fast_profile_${app.id}'),
            behavior: HitTestBehavior.opaque,
            onTap: () => openCandidateProfile628(app),
            child: Row(
              children: [
                Expanded(
                  child: PoppinsText(
                    key: const Key('cand627_fast_title'),
                    text: 'cand627_fast_title'.tr.replaceAll('{name}', first),
                    fontSize: 16.sp,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(context),
                    maxLines: 2,
                  ),
                ),
                Icon(Icons.account_circle_rounded,
                    size: 22.sp, color: AppColors.accentOn(context, owner)),
              ],
            ),
          ),
          SizedBox(height: 4.h),
          InterText(
            // 663 (D7) — « tu réserves Paul » (plus de « réservé(e) »).
            text: 'prix663_fast_sub'.tr.replaceAll('{name}', first),
            fontSize: 12.5.sp,
            height: 1.35,
            color: AppColors.textSecondary(context),
            maxLines: 4,
          ),
          SizedBox(height: 10.h),
          Obx(() => ActionPillButton(
                key: const Key('cand627_fast_cta'),
                label:
                    '${'cand627_fast_cta'.tr.replaceAll('{name}', first)} · $total',
                icon: Icons.account_balance_wallet_rounded,
                tone: owner,
                expand: true,
                haptic: true,
                busy: busy.value,
                onPressed: onPressed,
              )),
          SizedBox(height: 6.h),
          Center(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.lock_rounded,
                    size: 12.sp, color: AppColors.textSecondary(context)),
                SizedBox(width: 4.w),
                // 627 — Flexible : à 768 dp (échelle ×2) le texte débordait.
                Flexible(
                  child: InterText(
                    text: 'cand627_pay_secure'.tr,
                    fontSize: 11.sp,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textSecondary(context),
                    maxLines: 2,
                    textAlign: TextAlign.center,
                  ),
                ),
              ],
            ),
          ),
          // 628 — garanties RÉELLES collées au bouton (site e60bcaaa) :
          // annulation gratuite 72 h (si le début est à plus de 72 h),
          // séquestre, et la ligne « fêtes » quand la période touche le
          // 15/12 – 06/01.
          SizedBox(height: 8.h),
          for (final k in guaranteeLines628(start: periodStart, end: periodEnd))
            Padding(
              key: Key(k),
              padding: EdgeInsets.only(top: 3.h),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    k == 'cand628_g_holiday'
                        ? Icons.celebration_rounded
                        : Icons.verified_user_rounded,
                    size: 13.sp,
                    color: k == 'cand628_g_holiday'
                        ? AppColors.accentOn(context, owner)
                        : AppColors.accentOn(context, const Color(0xFF077A38)),
                  ),
                  SizedBox(width: 6.w),
                  Expanded(
                    child: InterText(
                      // ZOE P3 (06/12) — promeneur : « Les promeneurs… »,
                      // jamais « sitter ».
                      text: (k == 'cand628_g_holiday' &&
                              (app.providerRole == 'walker' || app.serviceType == 'dog_walking'))
                          ? 'lot10_holiday_walk'.tr
                          : k.tr,
                      fontSize: 11.5.sp,
                      fontWeight: FontWeight.w600,
                      height: 1.3,
                      color: k == 'cand628_g_holiday'
                          ? AppColors.accentOn(context, owner)
                          : AppColors.accentOn(context, const Color(0xFF077A38)),
                      maxLines: 3,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// 624 — encart « Indique tes dates pour voir le prix total et choisir » +
/// « Choisir mes dates » qui ouvre DIRECTEMENT le choix des dates.
class _TbdBanner2610 extends StatelessWidget {
  const _TbdBanner2610({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final tone = AppColors.primaryColor;
    final on = AppColors.accentOn(context, tone);
    return Container(
      key: const Key('dates620_set_dates_banner'),
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(12.w, 10.h, 12.w, 10.h),
      decoration: BoxDecoration(
        color: AppColors.softTint(tone, 0.08),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: tone, width: 1.5),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.event_note_rounded, size: 18.sp, color: on),
              SizedBox(width: 8.w),
              Expanded(
                child: PoppinsText(
                  text: 'cand2610_tbd_title'.tr,
                  fontSize: 13.5.sp,
                  fontWeight: FontWeight.w700,
                  color: on,
                  maxLines: 2,
                ),
              ),
            ],
          ),
          SizedBox(height: 4.h),
          InterText(
            text: 'cand2610_tbd_sub'.tr,
            fontSize: 11.5.sp,
            color: AppColors.textSecondary(context),
            maxLines: 3,
          ),
          SizedBox(height: 8.h),
          ActionPillButton(
            key: const Key('dates620_set_dates_button'),
            label: 'cand2610_tbd_cta'.tr,
            icon: Icons.edit_calendar_rounded,
            tone: tone,
            compact: true,
            onPressed: onTap,
          ),
        ],
      ),
    );
  }
}

/// v573 — squelette de chargement de la feuille des candidatures : 3 cartes
/// grises qui respirent, à la place du `CircularProgressIndicator` nu.
class _CandidatesSkeleton extends StatefulWidget {
  const _CandidatesSkeleton();

  @override
  State<_CandidatesSkeleton> createState() => _CandidatesSkeletonState();
}

class _CandidatesSkeletonState extends State<_CandidatesSkeleton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctl = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _ctl.dispose();
    super.dispose();
  }

  Widget _bar(BuildContext context, double w, double h) => Container(
        width: w,
        height: h,
        decoration: BoxDecoration(
          color: AppColors.mediaPlaceholder(context),
          borderRadius: BorderRadius.circular(6.r),
        ),
      );

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _ctl,
      builder: (context, _) => Opacity(
        opacity: 0.45 + (_ctl.value * 0.35),
        child: ListView.separated(
          shrinkWrap: true,
          padding: EdgeInsets.zero,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: 3,
          separatorBuilder: (_, __) => SizedBox(height: 10.h),
          itemBuilder: (_, __) => Container(
            padding: EdgeInsets.all(12.w),
            decoration: BoxDecoration(
              color: AppColors.card(context),
              borderRadius: BorderRadius.circular(18.r),
              border: Border.all(color: AppColors.divider(context)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 44.w,
                      height: 44.w,
                      decoration: BoxDecoration(
                        color: AppColors.mediaPlaceholder(context),
                        shape: BoxShape.circle,
                      ),
                    ),
                    SizedBox(width: 10.w),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _bar(context, 130.w, 12.h),
                          SizedBox(height: 7.h),
                          _bar(context, 88.w, 10.h),
                        ],
                      ),
                    ),
                  ],
                ),
                SizedBox(height: 14.h),
                _bar(context, double.infinity, 40.h),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _CandidateCard extends StatelessWidget {
  const _CandidateCard({
    required this.app,
    required this.busy,
    required this.writing,
    required this.tbd,
    required this.highlighted,
    required this.km,
    this.closest = false,
    this.cheapest = false,
    this.postServices,
    required this.onWrite,
    required this.onReply676,
    required this.onAccept,
    required this.onReject,
    required this.held,
    required this.onPayNow,
    required this.onReserveLater,
    required this.onProposePrice,
    this.compact = false,
    this.onCollapse,
    this.onActive,
    this.chosen663 = false,
    this.payState663 = '',
    this.onPayChosen663,
    this.offerToken663 = 0,
    this.actionsEndKey663,
  });

  /// 663 (contrôle de ZOE, G4) — repère posé juste SOUS les deux choix
  /// (« Choisir à … » / « Payer … » et « Proposer un autre prix ») : la
  /// feuille vérifie qu'ils sont visibles à l'ouverture.
  final Key? actionsEndKey663;

  /// 663 — candidat déjà choisi, pas encore payé : « Payer [total] » en
  /// action prioritaire, « Proposer un autre prix » encore possible.
  final bool chosen663;

  /// 663 — '' | 'paying' | 'paid' (état du paiement à dire sur la carte).
  final String payState663;
  final VoidCallback? onPayChosen663;

  /// 663 — jeton d'ouverture de la zone « Proposer un autre prix ».
  final int offerToken663;

  /// 655 — liste courte : « Refuser » en petit lien, bouton « Replier ».
  final bool compact;
  final VoidCallback? onCollapse;
  final ValueChanged<bool>? onActive;

  final ApplicationModel app;
  final RxBool busy;
  final RxString writing;
  final bool tbd;
  final bool highlighted;
  final int? km;

  /// 645 — pastilles « Le plus proche » / « Le moins cher » (site du 24/11).
  final bool closest;
  final bool cheapest;
  final List<String>? postServices;
  final VoidCallback onWrite;

  /// 676 — « Répondre » sous le message du candidat.
  final VoidCallback onReply676;
  final VoidCallback onAccept;
  final VoidCallback onReject;

  /// 644 — réservé « payer plus tard », à payer avant l'échéance.
  final bool held;
  final VoidCallback onPayNow;
  final Future<Result644> Function() onReserveLater;
  final Future<Result644> Function(double amount) onProposePrice;

  bool get _indicative => applicationIsIndicative620(app);
  bool get _stale => applicationIsStale620(app);

  /// « TARIF 12 €/balade » (demande sans dates) au format de la langue.
  String _rateLabel() {
    final p = app.pricing;
    // 624 (ZOE) — tarif FRAIS COMPRIS pour le propriétaire, sinon l'ancien.
    final r = (p?.ownerUnitRate != null && p!.ownerUnitRate! > 0)
        ? p.ownerUnitRate
        : p?.unitRate;
    if (p == null || r == null || !(r > 0) || _stale) return '';
    final cur = (p.currency ?? '').isNotEmpty ? p.currency! : app.sitter.currency;
    final unit = p.unit.isNotEmpty ? p.unit : (app.providerRole == 'walker' ? 'walk' : 'day');
    return '${CurrencyHelper.formatCompact(cur.isNotEmpty ? cur : 'EUR', r)}${priceUnitSuffix620(unit)}';
  }

  @override
  Widget build(BuildContext context) {
    final avatarUrl = app.sitter.avatar.url;
    final isWalker = app.providerRole == 'walker';
    final Color role = isWalker ? const Color(0xFF078A3C) : const Color(0xFF2B6AFD);
    final Color roleOn = AppColors.accentOn(context, role);
    final String name = app.sitter.name.isNotEmpty ? app.sitter.name : 'provider_unknown'.tr;
    final String first = name.split(' ').first;
    final String total = candidateTotal2610(app);
    final String rate = _indicative ? _rateLabel() : '';
    // 645 — « 11 jours × 16,80 € » sous le total (site : `detailLabel`).
    final String detail = kOwnerCandidates645 && total.isNotEmpty
        ? candidateDetail645(app, postServices: postServices)
        : '';
    final String meta = [
      app.sitter.rating > 0
          ? '★ ${note671(app.sitter.rating)}'
              '${app.sitter.reviewsCount > 0 ? ' (${app.sitter.reviewsCount})' : ''}'
          : 'cand2610_no_reviews'.tr,
      if ((app.sitter.city ?? '').isNotEmpty) app.sitter.city!,
      if (km != null) Units657.text('cand2610_c1610_km_about'.tr.replaceAll('{km}', '$km')),
    ].join('\u00A0· '); // 671 — jamais « · » seul en début de ligne
    final Color owner = AppColors.primaryColor;
    final bool chooseLocked = _stale || _indicative || tbd;
    // 663 (contrôle de ZOE, G4 — Daniel a demandé « Proposer un autre prix »
    // trois fois) — fiche dépliée : les DEUX choix (« Choisir à [prix] » ou
    // « Payer [total] », puis « Proposer un autre prix ») viennent tout de
    // suite sous le prix. La présentation, la vidéo, « Voir le profil » et
    // « Refuser » passent APRÈS (rien n'est retiré).
    final bool decisionsFirst = compact && Cand661Flags.on;
    // Présentation : message, sinon bio du profil, sinon une invitation courte.
    Widget pitch663() {
      final pitch = candPitch661(app, first);
      // 676 — il a écrit : plus de « … n'a pas encore écrit ».
      if (pitch.invite && app.providerMessage != null) return const SizedBox.shrink();
      return KeyedSubtree(
        key: Key('cand661_pitch_full_${app.id}'),
        child: Text(
          pitch.invite ? pitch.text : quote667(pitch.text, Get.locale?.languageCode), // 667 — guillemets de la langue
          style: pitch.invite
              ? T661.secondary(context).copyWith(fontStyle: FontStyle.italic)
              : T661.body(context).copyWith(fontSize: 14, height: 1.35),
        ),
      );
    }

    // Présentation vidéo en vignette (cadre ≤ 200 pt), grand lecteur au toucher.
    Widget video663() => Center(
          child: VideoThumb655(
            key: Key('video655_badge_${app.id}'),
            video: app.sitter.presentationVideo655!,
            name: first,
            maxHeight: 200,
            color: role,
            onTap: () => showVideoSheet655(context,
                video: app.sitter.presentationVideo655!,
                name: first,
                role: isWalker ? 'walker' : 'sitter',
                providerId: app.sitter.id),
          ),
        );
    // Ce qui suit les deux choix : le repère, [lead], la présentation, la vidéo.
    List<Widget> after663({List<Widget> lead = const <Widget>[]}) => <Widget>[
          SizedBox(key: actionsEndKey663, width: double.infinity),
          ...lead,
          SizedBox(height: 10.h),
          pitch663(),
          if (showVideo655(app.sitter.presentationVideo655)) ...[
            SizedBox(height: 10.h),
            video663(),
          ],
        ];
    // 661 (PAM, finition) — même carte blanche à filet que la carte repliée.
    return Container(
      key: Key('cand2610_card_${app.id}'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: U661.surface(context),
        borderRadius: BorderRadius.circular(U661.rCard),
        // 661 (PAM, 2e passe) — carte mise en avant : filet chaud un peu
        // plus marqué (plus de bordure rose).
        border: Border.all(
            color: highlighted ? U661.soft(context).withValues(alpha: 0.45) : U661.line(context),
            width: highlighted ? 1.2 : 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Photo 56, sinon l'initiale sur la couleur du rôle.
              // 628 (point 7) — la photo et le prénom ouvrent le profil public.
              VideoAvatarPlay655(
                video: app.sitter.presentationVideo655,
                name: first,
                size: 16,
                onPlay: () => showVideoSheet655(context,
                    video: app.sitter.presentationVideo655!,
                    name: first,
                    role: app.providerRole == 'walker' ? 'walker' : 'sitter',
                    providerId: app.sitter.id),
                child: GestureDetector(
                key: Key('cand628_avatar_${app.id}'),
                behavior: HitTestBehavior.opaque,
                onTap: () => openCandidateProfile628(app),
                child: Avatar661(
                  initial: first.isNotEmpty ? first.characters.first.toUpperCase() : '?',
                  accent: role,
                  size: 56,
                  image: avatarUrl.isNotEmpty
                      ? CachedNetworkImageProvider(avatarUrl, maxWidth: 170)
                      : null,
                  onImageError: avatarUrl.isNotEmpty ? netImageOnError620 : null,
                ),
              ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    GestureDetector(
                      key: Key('cand628_name_${app.id}'),
                      behavior: HitTestBehavior.opaque,
                      onTap: () => openCandidateProfile628(app),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Flexible(
                            child: Text(
                              first,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: T661.cardTitle(context),
                            ),
                          ),
                          const SizedBox(width: 2),
                          Icon(Icons.chevron_right_rounded, size: 18, color: U661.muted(context)),
                        ],
                      ),
                    ),
                    SizedBox(height: 3.h),
                    Wrap(
                      spacing: 5.w,
                      runSpacing: 4.h,
                      children: [
                        if (closest)
                          CandBadge645.closest(key: Key('cand645_closest_${app.id}')),
                        if (cheapest)
                          CandBadge645.cheapest(key: Key('cand645_cheapest_${app.id}')),
                        // 661 — moins de pastilles : le rôle est déjà porté
                        // par la couleur de la photo.
                        if (!Cand661Flags.on)
                        _chip(context, roleLabelKey(isWalker ? 'walker' : 'sitter').tr,
                            isWalker ? Icons.directions_walk_rounded : Icons.home_rounded,
                            role.withValues(alpha: 0.12), roleOn),
                        if (app.sitter.identityVerified)
                          _chip(context, 'identity_badge_verified'.tr, Icons.verified_user_rounded,
                              U661.quiet(context), U661.soft(context)),
                        // 1011 — « Véhiculé » : seulement si le serveur dit true.
                        if (app.sitter.hasVehicle == true)
                          VehicleBadge1011(
                            key: Key('c1011_vehicle_${app.id}'),
                            accent: role,
                          ),
                        // 667 (BOB, point 7) — « Nouveau » à côté d'une note
                        // « ★ 4,9 » se lisait « nouveau membre » : la pastille
                        // n'apparaît plus quand la personne a déjà une note (le
                        // cadre de la carte dit déjà qu'elle vient d'arriver).
                        // 671 (ZOE, X24) — et sans note, la ligne dessous dit
                        // déjà « Nouveau sur HoPetSit » : plus de pastille.
                      ],
                    ),
                    SizedBox(height: 4.h),
                    KeyedSubtree(
                      key: Key('cand2610_meta_${app.id}'),
                      child: Text(meta, maxLines: 2, style: T661.caption(context)),
                    ),
                  ],
                ),
              ),
              // 655 (lot 4) — cœur « Garder » (même geste que sur la ligne).
              FavHeart655(
                providerId: app.sitter.id,
                providerRole: isWalker ? 'walker' : 'sitter',
                name: first,
                size: 21,
              ),
              // 655 — liste courte : replier la carte (sauf zone ouverte).
              if (onCollapse != null)
                Semantics(
                  button: true,
                  label: 'cand655_close'.tr,
                  child: InkWell(
                    key: Key('cand655_collapse_${app.id}'),
                    customBorder: const CircleBorder(),
                    onTap: onCollapse,
                    child: SizedBox(
                      width: 44,
                      height: 44,
                      child: Icon(Icons.expand_less_rounded, size: 24, color: U661.soft(context)),
                    ),
                  ),
                ),
            ],
          ),
          SizedBox(height: 10.h),
          // 655 lot 5 — présentation vidéo en VIGNETTE (cadre ≤ 200 pt) : la
          // pastille tronquée « Présentation vidéo · … » disparaît, le grand
          // lecteur s'ouvre au toucher.
          if (!decisionsFirst && showVideo655(app.sitter.presentationVideo655)) ...[
            video663(),
            SizedBox(height: 10.h),
          ],
          // 676 (point 13) — son dernier message, en entier, et « Répondre ».
          if (app.providerMessage != null) ...[
            CandMessage676(app: app, writing: writing, maxLines: null, onReply: onReply676),
            SizedBox(height: 10.h),
          ],
          // Encadré prix : total frais compris, sinon tarif, sinon tarif à venir.
          Container(
            key: Key('cand2610_price_${app.id}'),
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              color: U661.quiet(context),
              borderRadius: BorderRadius.circular(14),
            ),
            child: _stale
                ? Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      InterText(
                        text: 'cand2610_stale_short'.tr,
                        fontSize: 13.sp,
                        fontWeight: FontWeight.w800,
                        color: AppColors.accentOn(context, owner),
                      ),
                      SizedBox(height: 2.h),
                      InterText(
                        text: 'cand2610_cand_stale_hint'.tr,
                        fontSize: 11.5.sp,
                        color: AppColors.textSecondary(context),
                        maxLines: 3,
                      ),
                    ],
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                // 645 (ZOE) — Wrap : sur téléphone rien ne change (total à gauche,
                // « tarif semaine appliqué » à droite) ; si la place manque, la mention
                // passe à la ligne au lieu de déborder (768 px : 138 px dehors avant).
                SizedBox(
                  width: double.infinity,
                  child: Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8.w,
                    runSpacing: 2.h,
                    children: [
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            (total.isNotEmpty ? 'cand2610_total' : 'cand2610_rate').tr,
                            style: T661.body(context, color: U661.soft(context)),
                          ),
                          const SizedBox(width: 10),
                          Flexible(
                            child: OneLine657(child: Text(
                              total.isNotEmpty ? total : (rate.isNotEmpty ? rate : '—'),
                              maxLines: 1,
                              style: T661.amount(context, total: true).copyWith(fontSize: 18),
                            )),
                          ),
                        ],
                      ),
                      if (total.isNotEmpty && app.pricing?.weeklyApplied == true)
                        InterText(
                          key: Key('cand2610_weekly_${app.id}'),
                          text: 'cand2610_weekly'.tr,
                          fontSize: 11.sp,
                          fontWeight: FontWeight.w600,
                          color: U661.soft(context),
                        ),
                    ],
                  ),
                ),
                      // 665 — ce prix vient du gardien / promeneur : on le dit.
                      if (app.priceOffer?.providerNet665 != null) ...[
                        SizedBox(height: 3.h),
                        Text(
                          'price665_owner_tag'.tr.replaceAll('{name}', app.sitter.name.trim().split(RegExp(r'\s+')).first),
                          key: Key('price665_owner_tag_sheet_${app.id}'),
                          style: T661.caption(context, color: U661.accentDeep(context, AppColors.primaryColor)).copyWith(fontWeight: FontWeight.w600),
                        ),
                      ],
                      if (detail.isNotEmpty) ...[
                        SizedBox(height: 2.h),
                        OneLine657(child: InterText(
                          key: Key('cand645_detail_${app.id}'),
                          text: detail,
                          fontSize: 11.5.sp,
                          fontWeight: FontWeight.w700,
                          color: AppColors.textSecondary(context),
                          maxLines: 1,
                        )),
                      ],
                    ],
                  ),
          ),
          // 661 — présentation : message, sinon bio du profil, sinon une
          // invitation courte (jamais de trou).
          // 663 (G4) — fiche 661 dépliée : la présentation passe sous les deux
          // choix ([after663]) ; ailleurs elle reste ici.
          if (Cand661Flags.on && !decisionsFirst) ...[
            SizedBox(height: 8.h),
            pitch663(),
          ] else if (!Cand661Flags.on && app.description.trim().isNotEmpty) ...[
            SizedBox(height: 8.h),
            InterText(
              text: quote667(app.description, Get.locale?.languageCode), // 667 — guillemets de la langue
              fontSize: 12.5.sp,
              height: 1.35,
              color: AppColors.textPrimary(context),
            ),
          ],
          SizedBox(height: 12.h),
          // 644 — réservé « payer plus tard » : échéance, « Payer maintenant »
          // (paiement existant de la réservation) et « Lui écrire ».
          if (held) ...[
            HeldBox644(app: app, firstName: first),
            SizedBox(height: 8.h),
            // 655 — « Voir le profil » + « Lui parler » en tête des actions.
            // 663 (G4) — fiche 661 : après « Payer » et « Proposer un autre prix ».
            if (compact && !decisionsFirst) ...[
              _profileTalkRow655(context, role),
              SizedBox(height: 8.h),
            ],
            ActionPillButton(
              key: Key('cand644_pay_${app.id}'),
              label: total.isNotEmpty
                  ? '${'cand644_later_pay'.tr} · $total'
                  : 'cand644_later_pay'.tr,
              icon: Icons.account_balance_wallet_rounded,
              tone: owner,
              expand: true,
              haptic: true,
              onPressed: onPayNow,
            ),
            if (!compact) ...[
            SizedBox(height: 8.h),
            Obx(() => ActionPillButton(
                  key: Key('cand2610_write_${app.id}'),
                  label: 'cand644_later_write'.tr,
                  icon: Icons.chat_bubble_rounded,
                  tone: role,
                  kind: ActionPillKind.outlined,
                  expand: true,
                  busy: writing.value == app.id,
                  onPressed: onWrite,
                )),
            ],
            // 663 — « payer plus tard » en cours : la proposition d'un autre
            // prix reste possible tant que rien n'est payé (serveur 663).
            if (chosen663)
              CandExtras644(
                key: ValueKey<String>('cand644_x_${app.id}'),
                app: app,
                firstName: first,
                tbd: tbd,
                roleColor: role,
                busy: busy,
                onReserveLater: onReserveLater,
                onProposePrice: onProposePrice,
                onActive: onActive,
                laterHere: false,
                offerToken: offerToken663,
                payState: payState663,
              ),
            if (decisionsFirst) ...[
              ...after663(),
              SizedBox(height: 10.h),
              _profileTalkRow655(context, role),
            ],
          ] else if (chosen663) ...[
            // 663 — déjà choisi, pas encore payé : UNE action prioritaire,
            // « Payer [total] » (aucun paiement ne part sans cet appui) ;
            // « Écrire » à côté ; dessous, l'état d'une proposition et
            // « Proposer un autre prix » tant que le serveur le permet.
            // Paiement en cours de vérification / déjà payé : l'état est dit,
            // ni « Payer » ni proposition.
            // 663 (contrôle de ZOE, D6) — « Il reste à payer » seulement tant
            // que c'est vrai : une fois payé, « Déjà payé » le dit seul.
            if (payState663.isEmpty) ...[
              KeyedSubtree(
                key: Key('prix663_chosen_${app.id}'),
                child: Text(
                  'prix663_chosen_title'.tr.replaceAll('{name}', first),
                  style: T661.bodyStrong(context),
                ),
              ),
              const SizedBox(height: 10),
            ],
            Builder(builder: (_) {
              final Widget writeBtn = Obx(() => Secondary661(
                    key: Key('cand2610_write_${app.id}'),
                    label: 'cand661_write'.tr,
                    icon: Icons.chat_bubble_outline_rounded,
                    height: 48,
                    loading: writing.value == app.id,
                    onTap: writing.value == app.id ? null : onWrite,
                  ));
              if (payState663.isNotEmpty) return writeBtn;
              final Widget payBtn = Obx(() => Primary661(
                    key: Key('prix663_pay_${app.id}'),
                    label: total.isNotEmpty
                        ? 'pay661_pay'.tr.replaceAll('{amount}', total)
                        : 'cand644_later_pay'.tr,
                    accent: owner,
                    height: 48,
                    loading: busy.value,
                    onTap: busy.value ? null : onPayChosen663,
                  ));
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Expanded(flex: 3, child: payBtn),
                  const SizedBox(width: 10),
                  Expanded(flex: 2, child: writeBtn),
                ],
              );
            }),
            // 663 (G4) — « Payer [total] » et « Proposer un autre prix »
            // ensemble : « Rien n'est débité… » passe sous les deux.
            if (payState663.isEmpty && !decisionsFirst) ...[
              const SizedBox(height: 6),
              Text('pay661_nodebit'.tr, style: T661.caption(context)),
            ],
            CandExtras644(
              key: ValueKey<String>('cand644_x_${app.id}'),
              app: app,
              firstName: first,
              tbd: tbd,
              roleColor: role,
              busy: busy,
              onReserveLater: onReserveLater,
              onProposePrice: onProposePrice,
              onActive: onActive,
              laterHere: false,
              offerToken: offerToken663,
              payState: payState663,
            ),
            if (decisionsFirst)
              ...after663(lead: <Widget>[
                if (payState663.isEmpty) ...[
                  const SizedBox(height: 6),
                  Text('pay661_nodebit'.tr, style: T661.caption(context)),
                ],
              ]),
          ] else ...[
          // Boutons : Écrire (principal, couleur du rôle) · Choisir (contour
          // orange) · Refuser (lien). Paiement inchangé (après Choisir).
          // 644 — « Écrire à … » devient « Lui parler avant de réserver »
          // (mêmes clé, couleur et conversation ; 4 messages prêts avant).
          // 655 (Daniel : « consulter le profil, lui parler, que ce soit
          // facile ») — liste courte : « Voir le profil » + « Lui parler » côte
          // à côte, en tête des actions (une seule entrée chacun).
          // 661 (Daniel, ZOE au simulateur : six actions sur la carte dépliée)
          // — DEUX boutons clairs, « Choisir » puis « Écrire » (même mot que
          // la carte repliée) ; « Voir le profil » et « Proposer mon prix » en
          // liens discrets ; « payer plus tard » passe sur le récapitulatif.
          if (compact && Cand661Flags.on) ...[
          // 661 (PAM, finition) — « Choisir » plein et à plat (couleur du
          // propriétaire), « Écrire » au contour fin, « Voir le profil » en
          // lien discret.
          // Côte à côte, même largeur : la fiche dépliée reste compacte et
          // les deux gestes sont au même niveau.
          // 662 — « Choisir · 12,00 € » ne passe JAMAIS sur deux lignes : avec un
          // montant, « Choisir » prend 3/5 de la largeur (« Écrire » 2/5) ; les
          // deux restent côte à côte, visibles sans défiler sur un petit écran.
          Builder(builder: (_) {
            final Widget chooseBtn = Obx(() => Opacity(
                      opacity: chooseLocked ? 0.55 : 1,
                      child: Primary661(
                        key: Key('dates620_choose_${app.id}'),
                        label: _stale
                            ? 'dates620_stale_label'.tr
                            : (chooseLocked
                                ? 'dates620_choose_locked'.tr
                                // 663 — « Choisir à 12,00 € » (serveur 663).
                                : (isV663(app)
                                    ? chooseLabel663(app, total)
                                    : (total.isNotEmpty
                                        ? '${(app.priceOffer?.status == 'pending' ? 'cand655_choose_current' : 'candidates_choose_button').tr} · $total'
                                        : 'candidates_choose_button'.tr))),
                        icon: _stale
                            ? Icons.hourglass_top_rounded
                            : (chooseLocked ? Icons.lock_clock_rounded : null),
                        accent: owner,
                        height: 48,
                        loading: busy.value,
                        onTap: onAccept,
                      ),
                    ));
            final Widget writeBtn = Obx(() => Secondary661(
                      key: Key('cand2610_write_${app.id}'),
                      label: 'cand661_write'.tr,
                      icon: Icons.chat_bubble_outline_rounded,
                      height: 48,
                      loading: writing.value == app.id,
                      onTap: writing.value == app.id ? null : onWrite,
                    ));
            final bool wide = total.isNotEmpty;
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Expanded(flex: wide ? 3 : 1, child: chooseBtn),
                const SizedBox(width: 10),
                Expanded(flex: wide ? 2 : 1, child: writeBtn),
              ],
            );
          }),
          ] else ...[
          if (compact)
            _profileTalkRow655(context, role)
          else
          Obx(() => ActionPillButton(
                key: Key('cand2610_write_${app.id}'),
                label: Flags644.talkBefore
                    ? 'cand644_ask_btn'.tr.replaceAll('{name}', first)
                    : 'cand2610_write'.tr.replaceAll('{name}', first),
                icon: Icons.chat_bubble_rounded,
                tone: role,
                expand: true,
                busy: writing.value == app.id,
                onPressed: onWrite,
              )),
          SizedBox(height: 8.h),
          Obx(() => Opacity(
                opacity: chooseLocked ? 0.55 : 1,
                child: ActionPillButton(
                  key: Key('dates620_choose_${app.id}'),
                  label: _stale
                      ? 'dates620_stale_label'.tr
                      : (chooseLocked
                          ? 'dates620_choose_locked'.tr
                          // 663 — « Choisir à 12,00 € » (serveur 663).
                          : (isV663(app)
                              ? chooseLabel663(app, total)
                              : (total.isNotEmpty
                                  ? '${(app.priceOffer?.status == 'pending' ? 'cand655_choose_current' : 'candidates_choose_button').tr} · $total'
                                  : 'candidates_choose_button'.tr))),
                  icon: _stale
                      ? Icons.hourglass_top_rounded
                      : (chooseLocked ? Icons.lock_clock_rounded : Icons.check_circle_rounded),
                  tone: owner,
                  kind: ActionPillKind.outlined,
                  expand: true,
                  haptic: true,
                  busy: busy.value,
                  onPressed: onAccept,
                ),
              )),
          ],
          if (chooseLocked && !_stale) ...[
            SizedBox(height: 4.h),
            Center(
              child: InterText(
                text: 'cand2610_cand_choose_blocked'.tr,
                fontSize: 11.sp,
                color: AppColors.textSecondary(context),
                textAlign: TextAlign.center,
              ),
            ),
          ],
          // 644 — « Réserver <prénom>, payer plus tard », état et champ de
          // « Proposer mon prix ». Rien si le serveur n'envoie pas ces vues.
          CandExtras644(
            key: ValueKey<String>('cand644_x_${app.id}'),
            app: app,
            firstName: first,
            tbd: tbd,
            roleColor: role,
            busy: busy,
            onReserveLater: onReserveLater,
            onProposePrice: onProposePrice,
            onActive: onActive,
            // 661 — « payer plus tard » : lien discret du récapitulatif.
            laterHere: !Pay661Flags.on,
            // 663 — ouverture de la zone depuis la carte ou le récapitulatif.
            offerToken: offerToken663,
          ),
          // 663 (G4) — sous les deux choix : la présentation, la vidéo, puis
          // « Voir le profil » (lien discret) ; « Refuser » vient en dernier.
          if (decisionsFirst) ...[
            ...after663(),
            if (app.sitter.id.isNotEmpty)
              Center(
                child: Link661(
                  key: Key('cand655_profile_${app.id}'),
                  label: 'cand655_profile'.tr,
                  color: U661.ink(context),
                  onTap: () => openCandidateProfile628(app),
                ),
              ),
          ],
          SizedBox(height: 4.h),
          // « Refuser » en lien texte (rouge, sans aplat — kit).
          // 655 — liste courte : petit lien discret, même confirmation.
          if (compact)
            Center(
              child: RejectLink655(
                key: Key('cand2610_reject_${app.id}'),
                onTap: onReject,
              ),
            )
          else
          Center(
            child: ActionPillButton(
              key: Key('cand2610_reject_${app.id}'),
              label: 'common_reject'.tr,
              tone: ActionTone.danger,
              kind: ActionPillKind.danger,
              compact: true,
              onPressed: onReject,
            ),
          ),
          ],
        ],
      ),
    );
  }

  /// 655 — rangée « Voir le profil » · « Lui parler » (même largeur). Sans
  /// profil ouvrable, « Lui parler » prend toute la largeur. Clé
  /// `cand2610_write_<id>` gardée sur « Lui parler » (tests, pilotes).
  Widget _profileTalkRow655(BuildContext context, Color role) {
    final bool canProfile = app.sitter.id.isNotEmpty;
    final Widget talk = Obx(() => ActionPillButton(
          key: Key('cand2610_write_${app.id}'),
          // 661 — « Écrire » partout (carte repliée comme dépliée).
          label: (Cand661Flags.on ? 'cand661_write' : 'cand655_talk').tr,
          icon: Icons.chat_bubble_rounded,
          tone: role,
          expand: true,
          busy: writing.value == app.id,
          onPressed: onWrite,
        ));
    if (!canProfile) return talk;
    return Row(
      key: Key('cand655_actions_${app.id}'),
      children: [
        Expanded(
          child: ActionPillButton(
            key: Key('cand655_profile_${app.id}'),
            label: 'cand655_profile'.tr,
            icon: Icons.person_rounded,
            tone: role,
            kind: ActionPillKind.outlined,
            expand: true,
            onPressed: () => openCandidateProfile628(app),
          ),
        ),
        SizedBox(width: 8.w),
        Expanded(child: talk),
      ],
    );
  }

  Widget _chip(BuildContext context, String text, IconData? icon, Color bg, Color fg) {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 11.sp, color: fg),
            SizedBox(width: 3.w),
          ],
          // 655 — Flexible : la pastille « Identité vérifiée » débordait de
          // 151 px à 768 px avec les caractères ×1,5 (test cand655).
          Flexible(
            child: OneLine657(child: InterText(
                text: text,
                fontSize: 11.sp,
                fontWeight: FontWeight.w700,
                color: fg,
                maxLines: 1,
)),
          ),
        ],
      ),
    );
  }
}


/// Lot 10 — « Pour Rex · 25 → 28 déc. » avec la vignette de l'animal, en tête
/// de la feuille des candidats (même rappel que le site).
class CandPetReminder655 extends StatelessWidget {
  const CandPetReminder655({super.key, required this.post});
  final PostModel post;

  @override
  Widget build(BuildContext context) {
    final pets = post.pets;
    final String name = pets.length == 1 ? pets.first.petName.trim() : petLine655(pets);
    // 663 (FINITIONS, vu par BOB) — demande d'un jour AVEC heure : le créneau (« Pour Rex · Aujourd'hui ·
    // 18 h 25–19 h 25 »), plus seulement le jour. Sans vraie heure, à prévoir ou sur plusieurs jours : les dates.
    final String slot = (post.dateMode == 'tbd' || post.dateMode == 'approx')
        ? ''
        : slotShort663(
            startDate: post.startDate,
            endDate: post.endDate,
            walkDurationMinutes: post.walkDurationMinutes,
            dayOnly: post.dayOnly,
            startDay: post.startDay,
            timeFrom: post.timeFrom,
            timeTo: post.timeTo,
            lang: Get.locale?.languageCode ?? 'fr',
          );
    final String dates = slot.isNotEmpty
        ? slot
        : dateRange651(
            startDate: post.startDate?.toIso8601String(),
            endDate: post.endDate?.toIso8601String(),
            serviceDay: post.startDay,
            endDay: post.endDay,
            dayOnly: post.dayOnly,
          );
    final String text = dates.isEmpty
        ? 'lot10_for_pet'.tr.replaceAll(' · {dates}', '').replaceAll('{name}', name).replaceAll('{dates}', '')
        : 'lot10_for_pet'.tr.replaceAll('{name}', name).replaceAll('{dates}', dates);
    // 661 (PAM, 2e passe — ZOE r19) — rappel sobre du kit : carte blanche à
    // filet, vignette neutre de l'animal, texte anthracite (plus de bandeau
    // rose ni de tuile cœur en dégradé).
    return Container(
      key: const ValueKey<String>('cand655_pet_reminder'),
      margin: EdgeInsets.only(bottom: 12.h),
      padding: EdgeInsets.fromLTRB(10.w, 10.w, 14.w, 10.w),
      decoration: BoxDecoration(
        color: U661.surface(context),
        borderRadius: BorderRadius.circular(U661.rButton),
        border: Border.all(color: U661.line(context)),
      ),
      child: Row(
        children: <Widget>[
          PetThumbStack655(pets: pets, size: 40.w),
          SizedBox(width: 12.w),
          Expanded(
            child: CareText677(text, style: T661.bodyStrong(context)),
          ),
        ],
      ),
    );
  }
}

/// 657 — vrai quand la ligne [ctx] est entièrement visible dans la zone
/// défilante qui la contient : dans ce cas, aucun défilement automatique
/// (sinon la liste glisse de quelques points et la rangée du haut se retrouve
/// à moitié cachée sous l'en-tête de la feuille).
bool rowFullyVisible657(BuildContext ctx) {
  final RenderObject? row = ctx.findRenderObject();
  final ScrollableState? sc = Scrollable.maybeOf(ctx);
  final RenderObject? view = sc?.context.findRenderObject();
  if (row is! RenderBox || view is! RenderBox) return false;
  if (!row.attached || !view.attached || !row.hasSize || !view.hasSize) {
    return false;
  }
  final double top = row.localToGlobal(Offset.zero, ancestor: view).dy;
  return top >= -0.5 && top + row.size.height <= view.size.height + 0.5;
}
