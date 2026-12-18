// 667 — « CHANGER MES DATES » et « PROPOSER UN AUTRE PRIX » depuis la
// conversation (et depuis « Alors, cette rencontre ? »).
//
// Tout passe par ce qui EXISTE :
//   · dates : `PATCH /posts/:id` (le serveur recalcule TOUTES les candidatures
//     en attente de la demande ; refusé si déjà payée). Avant de confirmer :
//     anciennes / nouvelles dates, ancien / nouveau total, frais recalculés, et
//     « tes autres candidats sont recalculés aussi » ;
//   · prix du propriétaire : `POST /applications/:id/price-offer` (mêmes
//     bornes, même décomposition que la feuille des candidats) ;
//   · prix du prestataire : `POST /applications/:id/my-price`.
//
// Le nouveau total vient du moteur du serveur (`POST /pricing/estimate`). Quand
// on ne peut pas être SÛR qu'il sera identique (tarif changé depuis la
// candidature, prix convenu, suppléments), aucun chiffre n'est annoncé : le vrai
// total est affiché juste après l'enregistrement. Rien n'est jamais débité ici.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/time_sheet667.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/pay_state667.dart' show PayRefusal667, payRefusalOf667;
import 'package:hopetsit/utils/dates_notice667.dart' show acknowledgeDates667, datesNotice667;
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/services/track667.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/dates620.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/utils/service_day650.dart';
import 'package:hopetsit/utils/slot663.dart' show longDate663;
import 'package:hopetsit/utils/suivi661.dart' show ProviderApps661;
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/ux651.dart' show MyApplication651, dateRange651, myApplicationsPing651, priceOfferAnswered655;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667;
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_dates_sheet2610.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/pets_count667.dart';
import 'package:hopetsit/views/shared/my_price665.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/ui661.dart';

// ═══════════════════════════════ Dates ═══════════════════════════════

/// Nouveau total annoncé avant de confirmer.
@immutable
class DatesPreview667 {
  const DatesPreview667({required this.total, required this.price, required this.fee, required this.currency});
  final double total;
  final double price;
  final double fee;
  final String currency;
}

/// L'estimation est-elle CERTAINE d'être le prix que le serveur posera ? Pure.
/// Même règle que `applicationRepricing620.priceApplication` : tarif annoncé
/// gardé, commission de la candidature, aucun supplément, aucun prix convenu.
DatesPreview667? exactPreview667(
  ApplicationModel a,
  PricingEstimate620? e, {
  required bool ownerFixed,
  required bool withProvider,
}) {
  final p = a.pricing;
  if (e == null || !e.hasTotal || p == null || p.stale) return null;
  final double? price = e.unitTotal, fee = e.commission, total = e.ownerTotal;
  if (price == null || fee == null || total == null) return null;
  if ((price + fee - total).abs() > 0.011) return null;
  final String cur = e.currency.isEmpty ? candidateCurrency644(a) : e.currency.toUpperCase();
  if (cur != candidateCurrency644(a)) return null;
  if (((e.commissionRate ?? -1) - offerRate663(a)).abs() > 0.0011) return null;
  if (ownerFixed) return DatesPreview667(total: total, price: price, fee: fee, currency: cur);
  final o = a.priceOffer;
  if (o != null && (o.negotiated || o.providerNet665 != null || o.status == 'accepted')) return null;
  final double? announced = p.appliedRate;
  if (announced == null || !(announced > 0) || e.rate == null || (announced - e.rate!).abs() > 0.011) return null;
  // Des suppléments font partie de l'ancien prix : l'estimation ne les a pas.
  final int? q = p.quantity;
  if (!p.indicative && !p.weeklyApplied && q != null && p.basePrice != null && (p.basePrice! - announced * q).abs() > 0.011) return null;
  // Sans la fiche du prestataire, le tarif semaine (7 jours et plus) manque.
  // La quantité est celle du SERVEUR (667 : « 2 jours partout »), jamais
  // recomptée ici ; absente = pas certain.
  if (!withProvider && (e.quantity == null || e.quantity! >= 7)) return null;
  return DatesPreview667(total: total, price: price, fee: fee, currency: cur);
}

/// Test : remplace l'estimation du serveur.
typedef EstimateFetch667 = Future<PricingEstimate620?> Function(Map<String, dynamic> body);

class ChangeDates667 {
  ChangeDates667._();

  @visibleForTesting
  static EstimateFetch667? estimateOverride;
  @visibleForTesting
  static Future<PostModel?> Function(String postId)? postOverride;
  @visibleForTesting
  static Future<void> Function(String postId, Map<String, dynamic> body)? saveOverride;

  /// Réponse rendue par [saveOverride] (test).
  @visibleForTesting
  static Map<String, dynamic>? lastSaved;

  static Future<PricingEstimate620?> _estimate(Map<String, dynamic> body) =>
      estimateOverride != null ? estimateOverride!(body) : fetchEstimate620(Get.find<ApiClient>(), body);

  static Future<PostModel?> post(String id) =>
      postOverride != null ? postOverride!(id) : Get.find<PostRepository>().getPostById(id);

  /// Nouveau total de CETTE candidature pour ces dates ; null = pas certain.
  static Future<DatesPreview667?> preview(ApplicationModel a, PostModel p, DateTime start, DateTime end) async {
    final bool hours = p.serviceTypes.any((String s) => s.contains('walk')) || PostDateLabel.hasRealTime(p);
    Map<String, dynamic> body() {
      final Map<String, dynamic> b = estimateBody620(
        serviceType: p.serviceTypes.isNotEmpty ? p.serviceTypes.first : a.serviceType,
        dateMode: DateMode620.exact,
        startDate: start,
        endDate: end,
        visitsPerDay: p.visitsPerDay,
        walkDurationMinutes: p.walkDurationMinutes,
        houseSittingVenue: p.houseSittingVenue,
        currency: candidateCurrency644(a),
        // 667 (serveur) — le tarif ANNONCÉ et le prestataire : vrai taux de
        // frais (15 % pour un Top) et tarif semaine, comme à l'enregistrement.
        rate: a.pricing?.appliedRate,
        providerId: a.sitter.id,
        providerRole: a.providerRole == 'walker' ? 'walker' : 'sitter',
        dayOnly: !hours,
      );
      final Map<String, dynamic> post = Map<String, dynamic>.from(b['post'] as Map<String, dynamic>);
      if ((p.serviceLocation ?? '').isNotEmpty) post['serviceLocation'] = p.serviceLocation;
      if (p.ownerPriceFixed && p.budget > 0) {
        post['_id'] = p.id;
        // Les dates changent : le compte suit la règle d'aujourd'hui.
        post['dayRuleAt667'] = DateTime.now().toUtc().toIso8601String();
        post['budget'] = p.budget;
        post['budgetCurrency'] = p.budgetCurrency;
        post['ownerPriceFixed661'] = true;
        b['postId'] = p.id;
      }
      b['post'] = post;
      return b;
    }

    return exactPreview667(a, await _estimate(body()), ownerFixed: p.ownerPriceFixed && p.budget > 0, withProvider: true);
  }

  /// Renvoie la réponse du serveur (prix du candidat choisi, accords tombés).
  /// [animalCount] (667) : envoyé dans le MÊME appel, seulement s'il a changé.
  static Future<Map<String, dynamic>?> save(PostModel p, {required DateTime start, required DateTime end, required bool walk, int? animalCount}) async {
    // Une garde qui a des heures les garde ; un « jour seul » le reste.
    final bool hours = walk || PostDateLabel.hasRealTime(p);
    final DateTime s = hours ? start : DateTime(start.year, start.month, start.day);
    final DateTime e = hours ? end : DateTime(end.year, end.month, end.day);
    if (saveOverride != null) {
      await saveOverride!(p.id, <String, dynamic>{
        'startDay': ServiceDay650.format(s),
        'endDay': ServiceDay650.format(e),
        'dayOnly': !hours,
        if (animalCount != null) 'animalCount': animalCount,
      });
      return lastSaved;
    }
    return Get.find<PostRepository>().updatePost(
      p.id,
      dateMode: 'exact',
      startDate: hours ? s.toUtc() : DateTime.utc(s.year, s.month, s.day),
      endDate: hours ? e.toUtc() : DateTime.utc(e.year, e.month, e.day),
      startDay: ServiceDay650.format(s),
      endDay: ServiceDay650.format(e),
      dayOnly: !hours,
      animalCount: animalCount,
    );
  }

  /// 667 — seul le nombre d'animaux change : les dates ne sont pas renvoyées.
  static Future<void> savePets(PostModel p, int animalCount) async {
    if (saveOverride != null) {
      await saveOverride!(p.id, <String, dynamic>{'animalCount': animalCount});
      return;
    }
    await Get.find<PostRepository>().updatePost(p.id, animalCount: animalCount);
  }
}

/// Les autres candidats en attente de la même demande (eux aussi recalculés).
int otherPending667(Iterable<ApplicationModel> apps, ApplicationModel a) => apps
    .where((ApplicationModel x) => x.postId == a.postId && x.id != a.id && x.status.toLowerCase().trim() == 'pending')
    .length;

/// Ouvre « Changer mes dates ». Vrai si les dates ont été enregistrées.
/// [onDraft] : message prêt pour l'autre personne (jamais envoyé tout seul).
Future<bool> openChangeDates667(
  BuildContext context, {
  required ChatContext0812 ctx,
  required String peerFirst,
  required Color accent,
  void Function(String text)? onDraft,
}) async {
  final String postId = ctx.postId ?? '';
  if (postId.isEmpty) return false;
  PostModel? post;
  ApplicationModel? app;
  try {
    post = await ChangeDates667.post(postId);
    if (Get.isRegistered<ApplicationsController>()) {
      final ApplicationsController c = Get.find<ApplicationsController>();
      app = c.applications.firstWhereOrNull((ApplicationModel x) => x.id == ctx.applicationId);
      if (app == null) {
        await c.loadApplications();
        app = c.applications.firstWhereOrNull((ApplicationModel x) => x.id == ctx.applicationId);
      }
    }
  } catch (_) {/* message ci-dessous */}
  if (!context.mounted) return false;
  if (post == null) {
    CustomSnackbar.showError(title: 'chg667_dates_title'.tr, message: 'meet667_load_error'.tr);
    return false;
  }
  final ChangeDatesResult667? r = await showModalBottomSheet<ChangeDatesResult667>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: D667.veilOf(context),
    builder: (_) => ChangeDatesSheet667(post: post!, app: app, peerFirst: peerFirst, accent: accent),
  );
  if (r == null) return false;
  if (!r.dates) {
    // 667 — seul le nombre d'animaux a changé : dit, rien d'autre (les
    // candidats sont prévenus par le serveur ; leur prix ne bouge pas).
    CustomSnackbar.showSuccess(
      title: 'pets667_saved'.tr,
      message: 'pets667_count_sr'.tr.replaceAll('{n}', '${r.pets}'),
    );
    return true;
  }
  track667(kEvDates667);
  // Nouveau compte de jours, candidat choisi recalculé : lu AVANT de continuer.
  await acknowledgeDates667(r.res, accent: accent);
  final String days = dateRange651(serviceDay: ServiceDay650.format(r.start), endDay: ServiceDay650.format(r.end));
  // Le vrai total, relu du serveur après l'enregistrement.
  final ApplicationModel? now = Get.isRegistered<ApplicationsController>()
      ? Get.find<ApplicationsController>().applications.firstWhereOrNull((ApplicationModel x) => x.id == ctx.applicationId)
      : null;
  final double? total = now == null ? null : candidateTotalValue644(now);
  CustomSnackbar.showSuccess(
    title: 'chg667_saved'.tr,
    message: <String>[
      total == null
          ? days
          : oneDot667('chg667_saved_total'.tr.replaceAll('{dates}', days)).replaceAll('{total}', CurrencyHelper.format(candidateCurrency644(now!), total)),
      // Accord de prix tombé, candidat choisi recalculé : dit tout de suite.
      datesNotice667(r.res),
    ].where((String s) => s.isNotEmpty).join(' '),
  );
  onDraft?.call(oneDot667('chg667_draft'.tr.replaceAll('{dates}', days)));
  return true;
}

/// Ce que la fenêtre a enregistré : les dates (si [dates]) et le nombre
/// d'animaux (si [pets] n'est pas null).
typedef ChangeDatesResult667 = ({DateTime start, DateTime end, Map<String, dynamic>? res, bool dates, int? pets});

class ChangeDatesSheet667 extends StatefulWidget {
  const ChangeDatesSheet667({super.key, required this.post, required this.app, required this.peerFirst, required this.accent, this.now});
  final PostModel post;
  final ApplicationModel? app;
  final String peerFirst;
  final Color accent;
  final DateTime? now;

  @override
  State<ChangeDatesSheet667> createState() => _ChangeDatesSheet667State();
}

class _ChangeDatesSheet667State extends State<ChangeDatesSheet667> {
  DateTime? _start;
  DateTime? _end;
  TimeOfDay _time = const TimeOfDay(hour: 10, minute: 0);
  late final String _oldDates;
  DatesPreview667? _next;
  bool _counting = false;
  int _seq = 0;
  bool _inFlight = false;
  String _err = '';
  // 667 (18/12/2026) — nombre d'animaux, envoyé seulement s'il a changé.
  late final int _pets0 = startPets667(widget.post);
  late int _pets = _pets0;

  bool get _walk => postIsWalkOnly2610(widget.post);
  bool get _petsChanged => _pets != _pets0;
  ApplicationModel? get _app => widget.app;
  double? get _oldTotal => _app == null ? null : candidateTotalValue644(_app!);
  bool get _agreed => _app?.priceOffer != null && (_app!.priceOffer!.negotiated || _app!.priceOffer!.status == 'accepted' || _app!.priceOffer!.providerNet665 != null);

  @override
  void initState() {
    super.initState();
    final PostModel p = widget.post;
    if (p.dateMode != 'tbd') {
      _start = PostDateLabel.shown650(p, p.startDate);
      _end = PostDateLabel.shown650(p, p.endDate) ?? _start;
      final DateTime? s = PostDateLabel.hasRealTime(p) ? p.startDate?.toLocal() : null;
      if (s != null) _time = TimeOfDay(hour: s.hour, minute: s.minute);
    }
    _oldDates = _start == null ? 'c0812_dates_tbd'.tr : _label(_start!, _end ?? _start!);
  }

  String _label(DateTime s, DateTime e) {
    final String days = dateRange651(serviceDay: ServiceDay650.format(s), endDay: ServiceDay650.format(_walk ? s : e), now: widget.now);
    return _walk ? '$days · ${TimePhrase656.clock(_time.hour, _time.minute)}' : days;
  }

  ({DateTime start, DateTime end})? get _picked {
    if (_start == null || (!_walk && _end == null)) return null;
    final pl = postDatesPayload2610(
      walk: _walk,
      mode: 'exact',
      startDay: _start,
      endDay: _end,
      time: _time,
      walkMinutes: widget.post.walkDurationMinutes,
    );
    if (pl == null) return null;
    if (_walk || !PostDateLabel.hasRealTime(widget.post)) return (start: pl.start, end: pl.end);
    // Garde avec des heures : elles sont gardées sur les nouveaux jours.
    final DateTime s = widget.post.startDate!.toLocal();
    final DateTime e = (widget.post.endDate ?? widget.post.startDate!).toLocal();
    return (
      start: DateTime(pl.start.year, pl.start.month, pl.start.day, s.hour, s.minute),
      end: DateTime(pl.end.year, pl.end.month, pl.end.day, e.hour, e.minute),
    );
  }

  bool get _changed {
    final p = _picked;
    return p != null && _label(p.start, p.end) != _oldDates;
  }

  Future<void> _refresh() async {
    final int s = ++_seq;
    setState(() {
      _next = null;
      _counting = _changed && _app != null;
      _err = '';
    });
    final p = _picked;
    if (!_changed || _app == null || p == null) return;
    DatesPreview667? r;
    try {
      r = await ChangeDates667.preview(_app!, widget.post, p.start, p.end);
    } catch (_) {
      r = null;
    }
    if (!mounted || s != _seq) return;
    setState(() {
      _next = r;
      _counting = false;
    });
  }

  Future<void> _pickDay({required bool start}) async {
    final DateTime n = widget.now ?? DateTime.now();
    final DateTime today = DateTime(n.year, n.month, n.day);
    final DateTime first = start ? today : (_start == null || _start!.isBefore(today) ? today : DateTime(_start!.year, _start!.month, _start!.day));
    final DateTime init = (start ? _start : _end) ?? first;
    final DateTime? d = await showDatePicker(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      initialDate: init.isBefore(first) ? first : init,
      firstDate: first,
      lastDate: today.add(const Duration(days: 730)),
      builder: (BuildContext c, Widget? child) => Theme(data: U661.pickerTheme(c, widget.accent), child: child!),
    );
    if (d == null || !mounted) return;
    if (start) {
      // La durée est gardée quand on décale le début.
      final int len = (_start != null && _end != null) ? _end!.difference(_start!).inDays.clamp(0, 400) : 0;
      _start = d;
      _end = DateTime(d.year, d.month, d.day + len);
    } else {
      _end = d;
    }
    await _refresh();
  }

  Future<void> _pickTime() async {
    final TimeOfDay? t = await showTimeSheet667(context, initial: _time, accent: widget.accent); // 667 — choix de l'heure commun
    if (t == null || !mounted) return;
    _time = t;
    await _refresh();
  }

  Future<void> _save() async {
    final p = _picked;
    final bool dates = p != null && _changed;
    if (_inFlight || (!dates && !_petsChanged)) return;
    final int? pets = _petsChanged ? _pets : null;
    _inFlight = true;
    setState(() => _err = '');
    try {
      Map<String, dynamic>? res;
      if (dates) {
        // Dates et nombre d'animaux : UN seul envoi.
        res = await ChangeDates667.save(widget.post, start: p.start, end: p.end, walk: _walk, animalCount: pets);
      } else {
        await ChangeDates667.savePets(widget.post, pets!);
      }
      if (Get.isRegistered<ApplicationsController>()) await Get.find<ApplicationsController>().loadApplications();
      // Verrou gardé : la fenêtre se ferme, un 2e appui n'enregistre rien.
      final DateTime s0 = p?.start ?? _start ?? DateTime.now();
      if (mounted) Navigator.of(context).pop((start: s0, end: p?.end ?? s0, res: res, dates: dates, pets: pets));
    } catch (e) {
      _inFlight = false;
      if (mounted) {
        // Paiement en cours (PAYMENT_IN_PROGRESS) : rien n'est changé.
        setState(() => _err = serverErrorCodeOf(e) == 'POST_PAID_LOCKED'
            ? (dates ? 'chg667_err_paid'.tr : 'chg667_locked'.tr)
            : payRefusalOf667(e) != PayRefusal667.other
                ? errorKeyFor(e).tr
                : (e is ApiException && e.statusCode == 400 ? 'chg667_err_dates'.tr : errorKeyFor(e).tr));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = _picked;
    final String cur = _app == null ? '' : candidateCurrency644(_app!);
    final String lang = TimePhrase656.appLang();
    final int others = _app == null || !Get.isRegistered<ApplicationsController>()
        ? 0
        : otherPending667(Get.find<ApplicationsController>().applications, _app!);
    return RexSheet667(
      key: const ValueKey<String>('chg667_dates_sheet'),
      accent: widget.accent,
      title: 'chg667_dates_title'.tr,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          if (_walk) ...<Widget>[
            _field(context, 'chg667_day'.tr, _start == null ? '—' : longDate663(_start!, lang), Icons.calendar_month_rounded,
                () => _pickDay(start: true), const ValueKey<String>('chg667_start')),
            const SizedBox(height: 8),
            _field(context, 'meet667_time'.tr, TimePhrase656.clock(_time.hour, _time.minute), Icons.schedule_rounded, _pickTime,
                const ValueKey<String>('chg667_time')),
          ] else ...<Widget>[
            _field(context, 'chg667_from'.tr, _start == null ? '—' : longDate663(_start!, lang), Icons.calendar_month_rounded,
                () => _pickDay(start: true), const ValueKey<String>('chg667_start')),
            const SizedBox(height: 8),
            _field(context, 'chg667_to'.tr, _end == null ? '—' : longDate663(_end!, lang), Icons.event_rounded,
                () => _pickDay(start: false), const ValueKey<String>('chg667_end')),
          ],
          // 667 — nombre d'animaux, sous les dates.
          const SizedBox(height: 8),
          PetsCounter667(
            value: _pets,
            start: _pets0,
            accent: widget.accent,
            enabled: !_inFlight,
            told: petsWillBeTold667(widget.post),
            onChanged: (int n) => setState(() {
              _err = '';
              _pets = n.clamp(kPetsMin667, kPetsMax667);
            }),
          ),
          const SizedBox(height: 14),
          _compare(context, p, cur),
          if (_agreed)
            RexNote667(
              key: const ValueKey<String>('chg667_agreed'),
              icon: Icons.info_outline_rounded,
              accent: widget.accent,
              text: 'chg667_agreed'.tr.replaceAll('{name}', widget.peerFirst),
            ),
          RexNote667(
            key: const ValueKey<String>('chg667_others'),
            icon: Icons.groups_2_outlined,
            accent: widget.accent,
            text: others == 0
                ? 'chg667_others_0'.tr
                : (others == 1 ? 'chg667_others_1' : 'chg667_others_n').tr.replaceAll('{n}', '$others'),
          ),
        ],
      ),
      bottom: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (_err.isNotEmpty) Change667Error(text: _err),
          Primary661(
            key: const ValueKey<String>('chg667_save'),
            label: (_changed || !_petsChanged ? 'chg667_confirm' : 'pets667_save').tr,
            icon: Icons.check_rounded,
            accent: widget.accent,
            loading: _inFlight,
            twoLines: true,
            onTap: (_changed && !_counting) || (!_changed && _petsChanged) ? _save : null,
          ),
          const SizedBox(height: 6),
          Text('chg667_nodebit'.tr, textAlign: TextAlign.center, style: inter667(size: 12.5, color: D667.soft(context))),
        ],
      ),
    );
  }

  Widget _compare(BuildContext context, ({DateTime start, DateTime end})? p, String cur) {
    final double? old = _oldTotal;
    final bool changed = _changed;
    return Container(
      key: const ValueKey<String>('chg667_compare'),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(22)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Text('chg667_before'.tr, style: inter667(size: 12.5, weight: FontWeight.w700, color: D667.soft(context))),
          AmountRow661(label: _oldDates, value: old == null ? '—' : CurrencyHelper.format(cur, old)),
          const Divider661(vertical: 8),
          Text('chg667_after'.tr, style: inter667(size: 12.5, weight: FontWeight.w700, color: D667.accent(context, widget.accent))),
          if (!changed)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Text('chg667_pick'.tr, style: inter667(size: 14.5, color: D667.soft(context))),
            )
          else ...<Widget>[
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Text(
                _label(p!.start, p.end),
                key: const ValueKey<String>('chg667_new_dates'),
                style: T661.bodyStrong(context),
              ),
            ),
            if (_counting)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Row(
                  children: <Widget>[
                    SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: widget.accent)),
                    const SizedBox(width: 10),
                    Expanded(child: Text('chg667_counting'.tr, style: inter667(size: 14, color: D667.soft(context)))),
                  ],
                ),
              )
            else if (_next != null) ...<Widget>[
              AmountRow661(label: 'meet667_l_price'.tr, value: CurrencyHelper.format(_next!.currency, _next!.price)),
              AmountRow661(label: 'meet667_l_fee'.tr, value: CurrencyHelper.format(_next!.currency, _next!.fee)),
              AmountRow661(
                key: const ValueKey<String>('chg667_new_total'),
                label: 'chg667_new_total'.tr,
                value: CurrencyHelper.format(_next!.currency, _next!.total),
                total: true,
              ),
            ] else
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Text(
                  'chg667_unsure'.tr,
                  key: const ValueKey<String>('chg667_unsure'),
                  style: inter667(size: 14, color: D667.soft(context)),
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _field(BuildContext context, String label, String value, IconData icon, VoidCallback onTap, Key key) => Material(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(18),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: key,
          onTap: _inFlight ? null : onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 60),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              child: Row(
                children: <Widget>[
                  Icon(icon, size: 22, color: D667.accent(context, widget.accent)),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        Text(label, style: inter667(size: 12.5, color: D667.soft(context))),
                        Text(value, style: inter667(size: 15.5, weight: FontWeight.w700, color: D667.ink(context))),
                      ],
                    ),
                  ),
                  Icon(Icons.edit_rounded, size: 18, color: D667.soft(context)),
                ],
              ),
            ),
          ),
        ),
      );
}

/// Encart d'erreur d'une grande fenêtre (ambre, jamais rouge vif).
class Change667Error extends StatelessWidget {
  const Change667Error({super.key, required this.text});
  final String text;

  @override
  Widget build(BuildContext context) => Container(
        key: const ValueKey<String>('chg667_err'),
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: D667.tint(context, D667.amber.main),
          borderRadius: BorderRadius.circular(D667.rInfo),
        ),
        child: Text(text, style: inter667(size: 14, weight: FontWeight.w600, color: D667.onTint(context, D667.amber.main))),
      );
}

// ═══════════════════════════════ Prix ═══════════════════════════════

/// Le propriétaire peut-il proposer un autre prix pour cette candidature ?
bool ownerCanOffer667(ApplicationModel? a) => a != null && canOffer663(a);

/// Ouvre « Proposer un autre prix » (propriétaire). Vrai si c'est envoyé.
Future<bool> openOwnerPrice667(
  BuildContext context, {
  required String applicationId,
  required String peerFirst,
  required Color accent,
}) async {
  if (!Get.isRegistered<ApplicationsController>()) return false;
  final ApplicationsController c = Get.find<ApplicationsController>();
  ApplicationModel? a = c.applications.firstWhereOrNull((ApplicationModel x) => x.id == applicationId);
  if (a == null) {
    await c.loadApplications();
    a = c.applications.firstWhereOrNull((ApplicationModel x) => x.id == applicationId);
  }
  if (!context.mounted) return false;
  if (!ownerCanOffer667(a)) {
    CustomSnackbar.showInfo(title: 'chg667_price_title'.tr, message: 'chg667_price_no'.tr);
    return false;
  }
  final bool ok = await showModalBottomSheet<bool>(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        backgroundColor: Colors.transparent,
        barrierColor: D667.veilOf(context),
        builder: (_) => OwnerPriceSheet667(app: a!, peerFirst: peerFirst, accent: accent),
      ) ??
      false;
  if (ok) {
    track667(kEvPrice667);
    CustomSnackbar.showSuccess(title: 'chg667_price_title'.tr, message: 'chg667_price_sent'.tr.replaceAll('{name}', peerFirst));
  }
  return ok;
}

class OwnerPriceSheet667 extends StatefulWidget {
  const OwnerPriceSheet667({super.key, required this.app, required this.peerFirst, required this.accent});
  final ApplicationModel app;
  final String peerFirst;
  final Color accent;

  @override
  State<OwnerPriceSheet667> createState() => _OwnerPriceSheet667State();
}

class _OwnerPriceSheet667State extends State<OwnerPriceSheet667> {
  final TextEditingController _ctl = TextEditingController();
  bool _inFlight = false;
  String _err = '';

  ApplicationModel get a => widget.app;
  String get _cur => candidateCurrency644(a);

  @override
  void dispose() {
    _ctl.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_inFlight) return;
    final double? total = offerTotalTyped663(a, _ctl.text);
    final String live = offerLiveError663(a, _ctl.text);
    if (total == null || live.isNotEmpty) {
      setState(() => _err = live.isNotEmpty ? live : offerHint663(a, widget.peerFirst, _cur));
      return;
    }
    _inFlight = true;
    setState(() => _err = '');
    final Result644 r = await Get.find<ApplicationsController>().proposePrice644(applicationId: a.id, amount: total, currency: _cur);
    if (!mounted) return;
    if (r.ok) {
      // La fenêtre se ferme : le verrou reste posé (un 2e appui pendant la
      // fermeture enverrait une 2e proposition).
      Navigator.of(context).pop(true);
      return;
    }
    _inFlight = false;
    final b = offerBounds661(a);
    setState(() => _err = offerErrorText655(
          r.code,
          reason: r.reason,
          name: widget.peerFirst,
          currency: _cur,
          min: b.min,
          max: b.max,
          price: b.current,
          deadline: a.priceOffer?.expiresAt,
        ));
  }

  @override
  Widget build(BuildContext context) {
    final double? total = offerTotalTyped663(a, _ctl.text);
    final double? old = candidateTotalValue644(a);
    final String live = offerLiveError663(a, _ctl.text);
    return RexSheet667(
      key: const ValueKey<String>('chg667_price_sheet'),
      accent: widget.accent,
      title: 'chg667_price_title'.tr,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          if (old != null)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(18)),
              child: AmountRow661(
                key: const ValueKey<String>('chg667_old_total'),
                label: 'chg667_current_total'.tr,
                value: CurrencyHelper.format(_cur, old),
              ),
            ),
          const SizedBox(height: 14),
          Text(
            offerInBase663(a) ? 'prix663_base_label'.tr.replaceAll('{name}', widget.peerFirst) : 'cand644_offer_label'.tr,
            style: T661.bodyStrong(context),
          ),
          const SizedBox(height: 8),
          TextField(
            key: const ValueKey<String>('chg667_price_field'),
            controller: _ctl,
            autofocus: true,
            onChanged: (_) => setState(() => _err = ''),
            textAlign: TextAlign.center,
            keyboardType: TextInputType.numberWithOptions(decimal: !offerUnitCurrency663(a)),
            inputFormatters: <TextInputFormatter>[
              FilteringTextInputFormatter.allow(RegExp(offerUnitCurrency663(a) ? r'[0-9]' : r'[0-9.,]')),
              LengthLimitingTextInputFormatter(9),
            ],
            cursorColor: widget.accent,
            style: T661.amount(context, total: true).copyWith(fontSize: 30),
            decoration: InputDecoration(
              filled: true,
              fillColor: D667.card(context),
              suffixText: CurrencyHelper.symbol(_cur),
              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide(color: D667.line(context, widget.accent), width: 1.4)),
              enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide(color: D667.line(context, widget.accent), width: 1.4)),
              focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide(color: D667.of(widget.accent).main, width: 2)),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            live.isNotEmpty ? live : offerHint663(a, widget.peerFirst, _cur),
            key: const ValueKey<String>('chg667_price_hint'),
            style: inter667(
              size: 13,
              weight: live.isEmpty ? FontWeight.w400 : FontWeight.w700,
              color: live.isEmpty ? D667.soft(context) : D667.accent(context, D667.amber.main),
            ),
          ),
          if (total != null && live.isEmpty) ...<Widget>[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(18)),
              child: OfferSplit663(app: a, amount: total, firstName: widget.peerFirst),
            ),
          ],
        ],
      ),
      bottom: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (_err.isNotEmpty && live.isEmpty) Change667Error(text: _err),
          Primary661(
            key: const ValueKey<String>('chg667_price_send'),
            label: 'chg667_price_send'.tr,
            icon: Icons.send_rounded,
            accent: widget.accent,
            loading: _inFlight,
            twoLines: true,
            onTap: total != null && live.isEmpty ? _send : null,
          ),
          const SizedBox(height: 6),
          Text(
            'chg667_price_note'.tr.replaceAll('{name}', widget.peerFirst),
            textAlign: TextAlign.center,
            style: inter667(size: 12.5, color: D667.soft(context)),
          ),
        ],
      ),
    );
  }
}

/// La candidature du prestataire dans ce fil, si elle est déjà lue.
MyApplication651? myApplication667(String role, String? applicationId) =>
    ProviderApps661.appsFor(role).firstWhereOrNull((MyApplication651 x) => x.id == applicationId);

/// « Proposer un autre prix » (gardien, promeneur) : la feuille existante
/// « Ton prix ». Vrai si c'est envoyé.
Future<bool> openProviderPrice667(BuildContext context, {required MyApplication651 app, required Color accent}) async {
  final double? v = await showMyPriceSheet665(
    context,
    accent: accent,
    currency: app.currency,
    currentNet: app.currentNet665,
    rate: app.commissionRate,
    minNet: app.minNet665,
    maxNet: app.maxNet665,
    ownerFirst: app.ownerFirstName,
    sendLabel: 'price665_send'.tr,
  );
  if (v == null) return false;
  try {
    await Get.find<SitterRepository>().proposeMyPrice665(applicationId: app.id, net: v);
    priceOfferAnswered655.value++;
    myApplicationsPing651.value++;
    track667(kEvPrice667);
    CustomSnackbar.showSuccess(title: 'chg667_price_title'.tr, message: 'price665_sent'.tr.replaceAll('{name}', app.ownerFirstName));
    return true;
  } catch (e) {
    CustomSnackbar.showError(title: 'chg667_price_title'.tr, message: myPriceErrorKey665(e).tr);
    return false;
  }
}

/// 667 (essai iPhone, « 26 → 28 déc.. ») — un mois abrégé (« déc. ») suivi du
/// point de la phrase : un seul point. Les points de suspension « ... » ne
/// bougent pas. Pure.
String oneDot667(String s) => s.replaceAllMapped(RegExp(r'(?<!\.)(\p{L})\.\.(?!\.)', unicode: true), (Match m) => '${m[1]}.');
