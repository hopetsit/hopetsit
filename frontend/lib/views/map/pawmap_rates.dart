// v584 (révision PawMap du 25/09, point 8) — TARIFS d'un prestataire, dans SA
// devise, sous une forme pure et testable : sert la fiche courte de la carte,
// la réservation en 2 taps et la fiche complète (gardien / promeneur).
//   · gardien  : heure / jour / semaine / mois + animal supplémentaire ;
//   · promeneur : 30 min / 1 h / 2 h.
// Les lignes non renseignées (null ou ≤ 0) n'existent pas : jamais « 0 € ».
import 'package:get/get.dart';

import '../../utils/currency_helper.dart';
import '../../utils/video655.dart' show PresentationVideo655;
import 'widgets/pawmap_sheets.dart' show PawMapRateLine;
import 'package:hopetsit/utils/owner_price655.dart';

class PawProviderRates {
  const PawProviderRates({
    required this.currency,
    required this.role,
    this.hourly,
    this.daily,
    this.weekly,
    this.monthly,
    this.extraPet,
    this.halfHour,
    this.twoHours,
    this.visit,
    this.visitDurationMinutes,
    this.ownerFee,
    this.video,
  });

  /// 655 (lot 7) — présentation vidéo lue sur la même fiche (`presentationVideo655`).
  final PresentationVideo655? video;

  /// 655 (audit 12, « un seul prix partout ») — taux de commission du
  /// prestataire (0,2 = 20 %) quand la fiche est lue par un PROPRIÉTAIRE :
  /// chaque tarif devient ce qu'il paie, frais compris (même calcul que le
  /// serveur : tarif × (1 + taux), au centime). Null = tarifs bruts (le
  /// prestataire voit ce qu'il reçoit).
  final double? ownerFee;

  /// Les tarifs affichés sont-ils frais compris ?
  bool get feesIncluded => ownerFee != null;

  /// Copie avec le taux du propriétaire.
  PawProviderRates withOwnerFee(double? fee) => PawProviderRates(
        currency: currency,
        role: role,
        hourly: hourly,
        daily: daily,
        weekly: weekly,
        monthly: monthly,
        extraPet: extraPet,
        halfHour: halfHour,
        twoHours: twoHours,
        visit: visit,
        visitDurationMinutes: visitDurationMinutes,
        ownerFee: (fee != null && fee > 0 && fee < 1) ? fee : null,
        video: video,
      );

  double _p(double v) {
    final f = ownerFee;
    if (f == null) return v;
    return ownerPays655(v, f);
  }

  /// 620 — visite à domicile : tarif par visite + durée (30 | 60 min).
  final double? visit;
  final int? visitDurationMinutes;

  final String currency;
  final String role; // sitter | walker
  final double? hourly;
  final double? daily;
  final double? weekly;
  final double? monthly;
  final double? extraPet;
  final double? halfHour;
  final double? twoHours;

  bool get isEmpty => lines.isEmpty;

  /// « dès 35 €/j » (gardien) / « dès 10 €/30 min » (promeneur) — le prix
  /// d'entrée le plus parlant, formaté dans la devise du prestataire.
  String? get fromLabel {
    if (role == 'walker') {
      final v = halfHour ?? hourly ?? twoHours;
      if (v == null) return null;
      final unit = halfHour != null
          ? 'pawmap_rate_unit_30'.tr
          : (hourly != null ? 'pawmap_rate_unit_60'.tr : 'pawmap_rate_unit_120'.tr);
      return '${CurrencyHelper.formatCompact(currency, _p(v))}/$unit';
    }
    final v = daily ?? hourly ?? weekly ?? monthly;
    if (v == null) {
      // 620 — gardien qui ne fait QUE des visites : « dès 12 €/visite ».
      if ((visit ?? 0) > 0) {
        return '${CurrencyHelper.formatCompact(currency, _p(visit!))}/${'dates620_unit_visit'.tr}';
      }
      return null;
    }
    final unit = daily != null
        ? 'pawmap_rate_unit_day'.tr
        : (hourly != null
            ? 'pawmap_rate_unit_hour'.tr
            : (weekly != null ? 'pawmap_rate_unit_week'.tr : 'pawmap_rate_unit_month'.tr));
    return '${CurrencyHelper.formatCompact(currency, _p(v))}/$unit';
  }

  /// Toutes les lignes renseignées, dans l'ordre d'affichage.
  List<PawMapRateLine> get lines {
    String f(double v) => CurrencyHelper.format(currency, _p(v));
    final out = <PawMapRateLine>[];
    if (role == 'walker') {
      if ((halfHour ?? 0) > 0) out.add(PawMapRateLine(label: 'pawmap_rate_30'.tr, value: f(halfHour!)));
      if ((hourly ?? 0) > 0) out.add(PawMapRateLine(label: 'pawmap_rate_60'.tr, value: f(hourly!)));
      if ((twoHours ?? 0) > 0) out.add(PawMapRateLine(label: 'pawmap_rate_120'.tr, value: f(twoHours!)));
      // 667 — chez un promeneur aussi : facturé, donc affiché.
      if ((extraPet ?? 0) > 0) out.add(PawMapRateLine(label: 'pawmap_rate_extra_pet'.tr, value: '+ ${f(extraPet!)}'));
      return out;
    }
    if ((hourly ?? 0) > 0) out.add(PawMapRateLine(label: 'price_per_hour'.tr, value: f(hourly!)));
    if ((daily ?? 0) > 0) out.add(PawMapRateLine(label: 'price_per_day'.tr, value: f(daily!)));
    if ((weekly ?? 0) > 0) out.add(PawMapRateLine(label: 'price_per_week'.tr, value: f(weekly!)));
    if ((monthly ?? 0) > 0) out.add(PawMapRateLine(label: 'price_per_month'.tr, value: f(monthly!)));
    // 620 — « Visite à domicile (30 min) : 12 € ».
    if ((visit ?? 0) > 0) {
      final d = visitDurationMinutes ?? 30;
      out.add(PawMapRateLine(
          label: '${'dates620_service_home_visit'.tr} (${d >= 60 ? 'c671_hour'.tr : 'c671_minutes'.tr.replaceAll('{n}', '$d')})',
          value: f(visit!)));
    }
    if ((extraPet ?? 0) > 0) out.add(PawMapRateLine(label: 'pawmap_rate_extra_pet'.tr, value: '+ ${f(extraPet!)}')); // 667 — s'ajoute au prix
    return out;
  }
}
