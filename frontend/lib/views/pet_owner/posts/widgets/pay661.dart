// 661 (10/12/2026 — décision de Daniel : « Accord + paiement = UN seul geste »).
//
// « Choisir » (carte candidat, fiche dépliée, profil du candidat, encart du
// lien ?choose=1, demande sans dates une fois les dates posées) ouvre
// DIRECTEMENT ce récapitulatif : photo + prénom, service, dates, prix de la
// prestation, frais, total, « Rien n'est débité tant que tu n'as pas payé »
// et UN seul bouton « Payer [total] ».
//
// L'ACCORD N'EST ENVOYÉ AU SERVEUR QU'À L'APPUI SUR « Payer » : revenir en
// arrière ne choisit personne, ne crée aucune réservation, ne prévient
// personne. Les montants sont ceux que le serveur a posés sur la candidature
// (basePrice / commission / totalPrice) : aucun calcul ici. Le montant réel
// est ensuite recontrôlé à la création du paiement (feuille « Le total a
// changé », inchangée).

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/cand644.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/payment/widgets/payment_ui_kit.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/duration_label656.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/status0912.dart';

/// Coupe-circuit (false = boîte « Choisir ? » puis écran de paiement d'avant).
class Pay661Flags {
  Pay661Flags._();
  static bool on = true;
  static void reset() => on = true;
}

/// Ce que montre le récapitulatif, lu sur la candidature. Pure.
class PayRecap661 {
  const PayRecap661({
    required this.total,
    required this.currency,
    this.price,
    this.fee,
    this.agreed = false,
  });

  /// Total à payer (frais compris), tel que renvoyé par le serveur.
  final double total;
  final String currency;

  /// Prix de la prestation et frais : seulement si le serveur les donne ET
  /// qu'ils retombent sur le total (sinon on n'affiche que le total).
  final double? price;
  final double? fee;

  /// Prix proposé par le propriétaire puis accepté : « Prix convenu avec … ».
  final bool agreed;
}

/// Récapitulatif d'une candidature, ou null si on ne peut pas encore payer
/// (tarif à venir, candidature indicative, total absent ou incohérent). Pure.
PayRecap661? payRecap661(ApplicationModel app) {
  final p = app.pricing;
  if (p == null || p.stale || applicationIsIndicative620(app)) return null;
  if (candidateTotal2610(app).isEmpty)
    return null; // règle de ZOE (total cohérent)
  final double total = p.totalPrice!;
  final String cur = (p.currency ?? '').trim().isNotEmpty
      ? p.currency!.trim().toUpperCase()
      : 'EUR';
  final double? base = p.basePrice;
  final double? fee = p.platformFee;
  final bool split =
      base != null &&
      fee != null &&
      base > 0 &&
      fee >= 0 &&
      (base + fee - total).abs() <= 0.011;
  final o = app.priceOffer;
  return PayRecap661(
    total: total,
    currency: cur,
    price: split ? base : null,
    fee: split ? fee : null,
    agreed: o != null && (o.status == 'accepted' || o.negotiated),
  );
}

/// 661 (ZOE, phase 3 n°5) — ligne « Quand » du récapitulatif.
///
/// Promenade : le jour, la DURÉE, puis l'heure si elle est fixée, sinon
/// « Dans la journée » (« 17 déc. · 1 h · Dans la journée », « 17 déc. · 1 h ·
/// à 9 h 30 ») — jamais « Toute la journée » (le créneau `allday` posé par
/// défaut sur la candidature n'est pas une heure). Autres services : comme
/// avant (dates + créneau). Pure (hors `.tr`), testée.
String payWhen661(ApplicationModel a, {PostModel? post}) {
  final String dates = dateRange651(
    startDate: a.startDate,
    serviceDate: a.serviceDate,
    endDate: a.endDate,
  );
  // 663 (ZOE G2) — UNE promenade à heure précise qui passe minuit : un seul créneau (« Aujourd'hui · 23 h–0 h »),
  // jamais « 12 → 13 déc. ». Les autres cas gardent leur écriture.
  final String w663 = walkSlotOfApplication663(a);
  if (w663.isNotEmpty && dates.contains('→')) return w663;
  final String slot = a.timeSlot.trim();
  final String st = a.serviceType.toLowerCase();
  final bool walk = a.providerRole == 'walker' ||
      st.contains('walk') ||
      (st.isEmpty &&
          (post?.serviceTypes.any((x) => x.toLowerCase().contains('walk')) ?? false));
  if (!walk) {
    final String time = slot.isEmpty ? '' : BookingDateFormat.atTime(slot);
    return <String>[dates, time].where((x) => x.trim().isNotEmpty).join(' · ');
  }
  // Heure : un créneau horaire réel (« 09:30 »), sinon le début réel de la
  // demande quand le serveur dit que ce n'est pas un jour seul.
  String hour = '';
  if (slot.isNotEmpty && BookingDateFormat.namedSlot(slot) == null) {
    hour = BookingDateFormat.atTime(slot);
  } else if (a.dayOnly == false) {
    final DateTime? s = DateTime.tryParse(a.startDate ?? '');
    if (s != null) hour = TimePhrase656.atDate(s.toLocal());
  }
  final double? hours = a.pricing?.totalHours;
  final int? minutes = post?.walkDurationMinutes ??
      ((hours != null && hours > 0) ? (hours * 60).round() : null);
  return <String>[
    dates,
    minutesLabel656(minutes),
    hour.isNotEmpty ? hour : 'dem661_anytime'.tr,
  ].where((x) => x.trim().isNotEmpty).join(' · ');
}

/// Résultat du récapitulatif quand l'accord est passé : la réservation créée
/// (null si la réponse ne la porte pas — l'appelant relit alors la liste) et
/// le total que le propriétaire a validé.
class Pay661Go {
  const Pay661Go({
    required this.bookingId,
    required this.total,
    required this.currency,
  });
  final String? bookingId;
  final double total;
  final String currency;
}

/// Envoi de l'accord. Renvoie la réponse du serveur, ou null sur un refus
/// (le message du refus passe par [onError]).
typedef Accept661 =
    Future<Map<String, dynamic>?> Function(
      void Function(String title, String message) onError,
    );

/// Ouvre le récapitulatif par-dessus l'écran courant. Renvoie [Pay661Go] si
/// l'accord a été envoyé et accepté par le serveur, null sinon (retour, refus,
/// « payer plus tard »).
Future<Pay661Go?> showPayRecap661(
  BuildContext context, {
  required ApplicationModel app,
  required PayRecap661 recap,
  required Accept661 accept,
  PostModel? post,
  Future<Result644> Function()? onPayLater,
  VoidCallback? onOffer,
}) {
  return Navigator.of(context).push<Pay661Go>(
    MaterialPageRoute<Pay661Go>(
      settings: const RouteSettings(name: '/pay661_recap'),
      builder: (_) => PayRecapScreen661(
        app: app,
        recap: recap,
        accept: accept,
        post: post,
        onPayLater: onPayLater,
        onOffer: onOffer,
      ),
    ),
  );
}

class PayRecapScreen661 extends StatefulWidget {
  const PayRecapScreen661({
    super.key,
    required this.app,
    required this.recap,
    required this.accept,
    this.post,
    this.onPayLater,
    this.onOffer,
  });

  final ApplicationModel app;
  final PayRecap661 recap;
  final Accept661 accept;
  final PostModel? post;

  /// « Réserver, payer plus tard » (lien discret), seulement si permis.
  final Future<Result644> Function()? onPayLater;

  /// 663 — « Proposer un autre prix » (lien discret), seulement si le serveur
  /// le permet. Le récapitulatif se REFERME sans rien envoyer (ni choix, ni
  /// paiement), puis l'appelant ouvre la zone de proposition du candidat.
  final VoidCallback? onOffer;

  @override
  State<PayRecapScreen661> createState() => _PayRecapScreen661State();
}

class _PayRecapScreen661State extends State<PayRecapScreen661> {
  /// Verrou SYNCHRONE : un double appui n'envoie qu'un seul accord.
  bool _inFlight = false;
  bool _busy = false;
  String _errTitle = '';
  String _err = '';
  bool _laterOpen = false;
  bool _laterBusy = false;
  String _laterErr = '';

  ApplicationModel get _a => widget.app;
  bool get _walker => _a.providerRole == 'walker';
  Color get _role => _walker ? AppColors.walkerAccent : AppColors.sitterAccent;
  String get _first {
    final n = _a.sitter.name.trim();
    return n.isEmpty ? 'provider_unknown'.tr : n.split(RegExp(r'\s+')).first;
  }

  String _money(double v) => CurrencyHelper.format(widget.recap.currency, v);

  Future<void> _pay() async {
    if (_inFlight) return;
    _inFlight = true;
    setState(() {
      _busy = true;
      _err = '';
      _errTitle = '';
    });
    String t = '', m = '';
    Map<String, dynamic>? res;
    try {
      res = await widget.accept((title, message) {
        t = title;
        m = message;
      });
    } catch (_) {
      res = null;
    }
    if (!mounted) return;
    if (res != null) {
      // Accord passé : le récapitulatif se ferme, le paiement s'enchaîne
      // (page carte, sans second récapitulatif). Le verrou reste posé.
      Navigator.of(context).pop(
        Pay661Go(
          bookingId: bookingIdFromRespond654(res),
          total: widget.recap.total,
          currency: widget.recap.currency,
        ),
      );
      return;
    }
    setState(() {
      _busy = false;
      _errTitle = t.trim().isEmpty ? 'pay661_error_title'.tr : t;
      _err = m.trim().isEmpty ? 'pay654_choice_error'.tr : m;
    });
    _inFlight = false;
  }

  Future<void> _later() async {
    final f = widget.onPayLater;
    if (f == null || _laterBusy || _inFlight) return;
    setState(() {
      _laterBusy = true;
      _laterErr = '';
    });
    final Result644 r = await f();
    if (!mounted) return;
    if (r.ok) {
      Navigator.of(context).pop();
      return;
    }
    setState(() {
      _laterBusy = false;
      _laterErr = r.code.startsWith('PAY_LATER_')
          ? laterErrorText644(r.code)
          : (r.message ?? laterErrorText644(r.code));
    });
  }

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, finition) — une seule couleur d'accent : celle du profil
    // propriétaire, réservée au bouton « Payer ». Le total est anthracite.
    const Color owner = AppColors.primaryColor;
    final r = widget.recap;
    final String service = serviceLabel651(
      _a.serviceType.isNotEmpty
          ? _a.serviceType
          : (widget.post?.serviceTypes.isNotEmpty == true
                ? widget.post!.serviceTypes.first
                : ''),
    );
    final String when = payWhen661(_a, post: widget.post);
    final String pet = _a.petName.trim();
    final String avatar = _a.sitter.avatar.url;
    final String payLabel = 'pay661_pay'.tr.replaceAll(
      '{amount}',
      _money(r.total),
    );

    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Qui : photo + prénom ; dessous, le service et l'animal.
        Row(
          key: const Key('pay661_who'),
          children: [
            Avatar662(
              initial: _first.isNotEmpty
                  ? _first.characters.first.toUpperCase()
                  : '?',
              accent: _role,
              size: 56,
              image: avatar.isNotEmpty
                  ? CachedNetworkImageProvider(avatar, maxWidth: 180)
                  : null,
              onImageError: avatar.isNotEmpty ? netImageOnError620 : null,
            ),
            const SizedBox(width: U661.s2),
            Expanded(
              child: KeyedSubtree(
                key: const Key('pay661_name'),
                child: Text(
                  _first,
                  maxLines: 2,
                  style: T661.screenTitle(context),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: U661.s3),
        if (service.isNotEmpty || when.isNotEmpty) ...[
          Card662(
            padding: const EdgeInsets.symmetric(
              horizontal: U661.s2,
              vertical: 10,
            ),
            child: Column(
              children: [
                if (service.isNotEmpty)
                  KeyedSubtree(
                    key: const Key('pay661_service'),
                    child: Fact662(
                      icon: Icons.pets_rounded,
                      label: 'pay661_service'.tr,
                      text: <String>[
                        service,
                        pet,
                      ].where((x) => x.isNotEmpty).join(' · '),
                    ),
                  ),
                if (service.isNotEmpty && when.isNotEmpty)
                  const Divider662(vertical: 4, indent: 30),
                if (when.isNotEmpty)
                  KeyedSubtree(
                    key: const Key('pay661_dates'),
                    child: Fact662(
                      icon: Icons.event_outlined,
                      label: 'pay661_dates'.tr,
                      text: when,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: U661.s2),
        ],
        Card662(
          key: const Key('pay661_prices'),
          padding: const EdgeInsets.fromLTRB(U661.s2, 10, U661.s2, 12),
          child: Column(
            children: [
              if (r.price != null)
                AmountRow662(
                  key: const Key('pay661_price_row'),
                  label: r.agreed
                      ? 'pay661_price_agreed'.tr.replaceAll('{name}', _first)
                      : 'pay661_price'.tr,
                  value: _money(r.price!),
                ),
              if (r.fee != null)
                AmountRow662(
                  key: const Key('pay661_fee_row'),
                  label: 'pay661_fee'.tr,
                  value: _money(r.fee!),
                ),
              if (r.price != null) const Divider662(vertical: 6),
              AmountRow662(
                key: const Key('pay661_total_row'),
                label: 'pay661_total'.tr,
                value: _money(r.total),
                total: true,
              ),
            ],
          ),
        ),
        const SizedBox(height: U661.s2),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.only(top: 1),
              child: Icon(
                Icons.lock_outline_rounded,
                size: 16,
                color: G662.muted(context),
              ),
            ),
            const SizedBox(width: U661.s1),
            Expanded(
              // 665 — la suite annonce les vrais choix du téléphone.
              child: Text(
                (defaultTargetPlatform == TargetPlatform.iOS ? 'pay665_next_apple' : 'pay665_next_google').tr,
                style: G662.caption(context),
              ),
            ),
          ],
        ),
        if (widget.onOffer != null) ...[
          const SizedBox(height: U661.s2),
          Center(
            child: Link662(
              key: const Key('prix663_recap_offer'),
              label: 'prix663_offer_btn'.tr,
              color: U661.ink(context),
              onTap: (_busy || _laterBusy || _inFlight)
                  ? null
                  : () {
                      final VoidCallback open = widget.onOffer!;
                      Navigator.of(context).pop();
                      open();
                    },
            ),
          ),
        ],
        if (widget.onPayLater != null) ...[
          const SizedBox(height: U661.s2),
          if (!_laterOpen)
            Center(
              child: Link662(
                key: const Key('pay661_later'),
                label: 'cand644_later_btn'.tr.replaceAll('{name}', _first),
                onTap: _busy ? null : () => setState(() => _laterOpen = true),
              ),
            )
          else
            Card662(
              key: const Key('pay661_later_zone'),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    // 663 (D7) — « recevra une notification » (plus de
                    // « sera prévenu(e) »).
                    'prix663_later_text'.tr
                        .replaceAll('{name}', _first)
                        .replaceAll(
                          '{hours}',
                          '${_a.payLater?.holdHours ?? 48}',
                        ),
                    style: G662.secondary(context),
                  ),
                  if (_laterErr.isNotEmpty) ...[
                    const SizedBox(height: U661.s1),
                    KeyedSubtree(
                      key: const Key('pay661_later_error'),
                      child: Text(
                        _laterErr,
                        style: T661.caption(
                          context,
                          color: U661.accentText(context, owner),
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: U661.s1),
                  Center(
                    child: Link662(
                      key: const Key('pay661_later_confirm'),
                      label: _laterBusy
                          ? 'cand644_later_busy'.tr
                          : 'cand644_later_confirm'.tr,
                      color: U661.ink(context),
                      onTap: _laterBusy ? null : _later,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ],
    );

    return PopScope(
      // Pendant l'envoi de l'accord, pas de retour à moitié fait.
      canPop: !_busy,
      child: Scaffold(
        key: const Key('pay661_recap'),
        backgroundColor: G662.bg(context),
        appBar: PaySecureAppBar(
          accent: owner,
          refined661: true,
          title: 'pay661_title'.tr,
          backTooltip: 'pay661_back'.tr,
          onBack: _busy ? null : () => Navigator.of(context).maybePop(),
        ),
        body: Backdrop662(accent: owner, child: SafeArea(
          child: Column(
            children: [
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(
                    U661.gutter,
                    U661.s1,
                    U661.gutter,
                    U661.s2,
                  ),
                  child: content,
                ),
              ),
              // Bas d'écran FIXE : message éventuel, « Rien n'est débité… »
              // et le bouton « Payer » toujours visibles (iPhone SE, ×1,5).
              Container(
                decoration: BoxDecoration(
                  color: G662.bg(context),
                  border: Border(top: BorderSide(color: G662.line(context))),
                ),
                padding: EdgeInsets.fromLTRB(
                  U661.gutter,
                  12,
                  U661.gutter,
                  U661.s1 + appBottomInsetInsideSafeArea(context),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_err.isNotEmpty) ...[
                      Card662(
                        key: const Key('pay661_error'),
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(
                              Icons.info_outline_rounded,
                              size: 18,
                              color: U661.accentText(context, owner),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    _errTitle,
                                    style: T661.bodyStrong(context),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(_err, style: G662.caption(context)),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                    KeyedSubtree(
                      key: const Key('pay661_nodebit'),
                      child: Text(
                        'pay661_nodebit'.tr,
                        textAlign: TextAlign.center,
                        style: G662.caption(context),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Primary661(
                      key: const Key('pay661_pay'),
                      label: payLabel,
                      semanticsLabel: _busy ? 'pay661_busy'.tr : payLabel,
                      accent: owner,
                      loading: _busy,
                      onTap: _busy ? null : _pay,
                    ),
                    if (_err.isNotEmpty)
                      Center(
                        child: Link662(
                          key: const Key('pay661_back_btn'),
                          label: 'pay661_back'.tr,
                          color: U661.ink(context),
                          onTap: () => Navigator.of(context).maybePop(),
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        )),
      ),
    );
  }
}
