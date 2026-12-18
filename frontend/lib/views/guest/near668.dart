// 668 (PAM, 18/12/2026) — BLOC « Les gardiens / promeneurs les plus proches »
// de l'écran « Demande publiée » : 3 cartes, « Voir plus » ensuite. Appui sur
// la carte = profil ; « Réserver » = la réservation directe EXISTANTE
// (`SendRequestScreen`), déjà remplie avec la demande.
//
// Personne à proximité, réseau coupé, lieu inconnu : rien ne s'affiche.
import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/direct_estimate668.dart';
import 'package:hopetsit/utils/duration_label656.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/guest/near668_data.dart';
import 'package:hopetsit/views/meet667/book_now667.dart' show openProviderProfile667;
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart' show Link662;
import 'package:hopetsit/views/service_provider/send_request_screen.dart';
import 'package:hopetsit/views/service_provider/widgets/book_as_owner.dart' show runAsOwner;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:intl/intl.dart';

/// « sam. 20 déc. – lun. 22 déc. », « sam. 20 déc. · 9 h · 1 h » ; '' sans
/// date. Pure (à la langue près).
String nearWhen668(DirectWish668 w) {
  final DateTime? a = w.startDate, b = w.endDate;
  if (a == null) return '';
  final String lang = (Get.locale?.languageCode ?? 'fr').toLowerCase();
  String day(DateTime d) {
    try {
      return DateFormat.MMMEd(lang).format(d);
    } catch (_) {
      return DateFormat.MMMEd('en').format(d);
    }
  }

  String clock(TimeOfDay? t) => t == null ? '' : TimePhrase656.clock(t.hour, t.minute);
  if (w.walk) {
    final String len = w.walkMinutes == null ? '' : minutesLabel656('${w.walkMinutes}');
    return <String>[day(a), clock(w.startTime), len].where((String s) => s.isNotEmpty).join(' · ');
  }
  if (w.visit) return day(a);
  final bool hours = w.startTime != null && w.endTime != null;
  if (b == null || b == a) {
    return hours ? '${day(a)} · ${clock(w.startTime)} – ${clock(w.endTime)}' : day(a);
  }
  return hours ? '${day(a)}, ${clock(w.startTime)} – ${day(b)}, ${clock(w.endTime)}' : '${day(a)} – ${day(b)}';
}

/// L'écran de réservation directe, rempli avec la demande. Pure.
SendRequestScreen nearBooking668(NearProvider668 p, DirectWish668 w) => SendRequestScreen(
      serviceProviderName: p.name,
      serviceProviderId: p.id,
      serviceProviderRole: p.role,
      sitterDailyRate: p.daily,
      sitterWeeklyRate: p.weekly,
      sitterMonthlyRate: p.monthly,
      walkerHalfHourRate: p.half,
      walkerHourlyRate: p.hour,
      currencyCode: p.currency.isEmpty ? null : p.currency,
      initialServiceType: w.service,
      preselectFirstPet: w.petIds.isEmpty,
      wish668: w,
    );

class NearProviders668 extends StatefulWidget {
  const NearProviders668({super.key, required this.request});
  final NearRequest668 request;

  @override
  State<NearProviders668> createState() => _NearProviders668State();
}

class _NearProviders668State extends State<NearProviders668> {
  List<NearProvider668> _all = const <NearProvider668>[];
  final Map<String, NearPrice668> _prices = <String, NearPrice668>{};
  int _shown = Near668.first;

  DirectWish668 get _wish => widget.request.wish;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    final List<NearProvider668> l = widget.request.found ?? await loadNear668(widget.request);
    if (!mounted || l.isEmpty) return;
    setState(() => _all = l);
    trackNear668('vu', walker: _wish.walk);
    _priceShown();
  }

  /// Un prix par carte AFFICHÉE seulement.
  void _priceShown() {
    for (final NearProvider668 p in _all.take(_shown)) {
      if (_prices.containsKey(p.id)) continue;
      _prices[p.id] = const NearPrice668(PriceKind668.loading);
      unawaited(() async {
        final NearPrice668 r = await fetchNearPrice668(p, _wish);
        if (mounted) setState(() => _prices[p.id] = r);
      }());
    }
  }

  void _more() {
    setState(() => _shown += Near668.more);
    _priceShown();
  }

  void _profile(NearProvider668 p) {
    trackNear668('profil', walker: p.walker);
    unawaited(openProviderProfile667(p.id, p.role));
  }

  void _book(NearProvider668 p) {
    trackNear668('reserver', walker: p.walker);
    // Même porte que le bouton « Réserver » de la fiche.
    unawaited(runAsOwner(context,
        providerName: p.name, forMessage: false, then: () => Get.to<void>(() => nearBooking668(p, _wish))));
  }

  @override
  Widget build(BuildContext context) {
    if (_all.isEmpty) return const SizedBox.shrink();
    final String w = _wish.walk ? '_walk' : '';
    final String when = nearWhen668(_wish);
    final Color ink = D667.ink(context), soft = D667.soft(context);
    return Column(
      key: const ValueKey<String>('near668'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        const SizedBox(height: 10),
        Semantics(header: true, child: Text('near668_title$w'.tr, style: pop667(size: 18, color: ink))),
        const SizedBox(height: 3),
        Text((_wish.visit ? 'near668_sub_visit' : 'near668_sub').tr, style: inter667(size: 13.5, color: soft, height: 1.4)),
        if (when.isNotEmpty && !_wish.visit) ...<Widget>[
          const SizedBox(height: 6),
          Text('near668_when'.tr.replaceAll('{when}', when),
              key: const ValueKey<String>('near668_when'),
              style: inter667(size: 13.5, weight: FontWeight.w700, color: ink, height: 1.4)),
        ],
        const SizedBox(height: 10),
        for (final NearProvider668 p in _all.take(_shown))
          NearCard668(
            key: ValueKey<String>('near668_${p.id}'),
            provider: p,
            price: _prices[p.id] ?? const NearPrice668(PriceKind668.loading),
            // Sans tarif, ou pour une visite, la réservation directe ne peut
            // pas aller au bout : la fiche, jamais un cul-de-sac.
            canBook: !_wish.visit && (_prices[p.id]?.kind ?? PriceKind668.loading) != PriceKind668.noRate && p.hasRate,
            onProfile: () => _profile(p),
            onBook: () => _book(p),
          ),
        if (_shown < _all.length)
          Center(
            child: Link662(
              key: const ValueKey<String>('near668_more'),
              label: 'near668_more'.tr,
              color: D667.accent(context, _wish.walk ? AppColors.walkerAccent : AppColors.sitterAccent),
              onTap: _more,
            ),
          ),
        if (!_wish.visit) ...<Widget>[
          const SizedBox(height: 2),
          Text('near668_note'.tr, style: inter667(size: 12.5, color: soft, height: 1.4)),
        ],
        const SizedBox(height: 12),
      ],
    );
  }
}

/// Une personne : photo, prénom, distance, note, prix, « Réserver ».
class NearCard668 extends StatelessWidget {
  const NearCard668({
    super.key,
    required this.provider,
    required this.price,
    required this.canBook,
    required this.onProfile,
    required this.onBook,
  });
  final NearProvider668 provider;
  final NearPrice668 price;
  final bool canBook;
  final VoidCallback onProfile;
  final VoidCallback onBook;

  (String, String) _priceText() => switch (price.kind) {
        PriceKind668.loading => ('…', ''),
        PriceKind668.total => (CurrencyHelper.format(price.currency, price.amount!), 'near668_total'.tr),
        PriceKind668.visit => (CurrencyHelper.format(price.currency, price.amount!), 'near668_visit'.tr),
        PriceKind668.noRate => ('near668_no_rate'.tr, ''),
        PriceKind668.hours => ('near668_hours'.tr, ''),
        PriceKind668.dates => ('near668_dates'.tr, ''),
        PriceKind668.unknown => ('near668_unknown'.tr, ''),
      };

  @override
  Widget build(BuildContext context) {
    final Color accent = provider.walker ? AppColors.walkerAccent : AppColors.sitterAccent;
    final Color ink = D667.ink(context), soft = D667.soft(context);
    final String lang = (Get.locale?.languageCode ?? 'fr').toLowerCase();
    final double? km = provider.distanceKm;
    // Positions floutées à ~1 km : « ~2 km », jamais plus précis.
    final String where = km == null ? provider.city : approxKm655(km);
    final String note = provider.rating > 0 && provider.reviews > 0
        ? '${NumberFormat('0.0', lang).format(provider.rating)} (${provider.reviews})'
        : '';
    final (String amount, String under) = _priceText();
    final bool money = price.kind == PriceKind668.total || price.kind == PriceKind668.visit;
    final String name = provider.firstName;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(22),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onProfile,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                Row(children: <Widget>[
                  Avatar661(
                    initial: name.characters.first.toUpperCase(),
                    accent: accent,
                    size: 52,
                    image: provider.photo.startsWith('http') ? CachedNetworkImageProvider(provider.photo) : null,
                    onImageError: (_, __) {},
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
                      Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: pop667(size: 16.5, color: ink)),
                      const SizedBox(height: 2),
                      Wrap(spacing: 10, runSpacing: 2, crossAxisAlignment: WrapCrossAlignment.center, children: <Widget>[
                        if (where.isNotEmpty) _meta(Icons.place_rounded, where, soft, D667.accent(context, accent)),
                        if (note.isNotEmpty) _meta(Icons.star_rounded, note, soft, D667.gold),
                      ]),
                    ]),
                  ),
                  Icon(Icons.chevron_right_rounded, size: 22, color: D667.accent(context, accent)),
                ]),
                const SizedBox(height: 10),
                Row(children: <Widget>[
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(amount,
                            key: ValueKey<String>('near668_price_${provider.id}'),
                            maxLines: 1,
                            style: money
                                ? pop667(size: 18, color: ink)
                                : inter667(size: 13.5, weight: FontWeight.w700, color: soft)),
                      ),
                      if (under.isNotEmpty) Text(under, style: inter667(size: 12, color: soft, height: 1.3)),
                    ]),
                  ),
                  const SizedBox(width: 10),
                  SizedBox(
                    width: 138,
                    child: canBook
                        ? Primary661(
                            key: ValueKey<String>('near668_book_${provider.id}'),
                            label: 'near668_book'.tr,
                            accent: accent,
                            height: 46,
                            semanticsLabel: '${'near668_book'.tr}, $name',
                            onTap: onBook,
                          )
                        : Secondary661(
                            key: ValueKey<String>('near668_see_${provider.id}'),
                            label: 'near668_see'.tr,
                            accent: accent,
                            height: 46,
                            onTap: onProfile,
                          ),
                  ),
                ]),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _meta(IconData icon, String text, Color color, Color iconColor) => Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
        Icon(icon, size: 15, color: iconColor),
        const SizedBox(width: 3),
        Flexible(
          child: Text(text,
              maxLines: 1, overflow: TextOverflow.ellipsis, style: inter667(size: 13, weight: FontWeight.w600, color: color)),
        ),
      ]);
}
