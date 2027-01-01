// 677 — les dates de l'app sont insécables (espaces insécables, joints invisibles). Les essais comparent des mots : ici, la
// même fonction, en espaces ordinaires. L'insécable est vérifié dans `mots677_dates_test.dart`.
import 'package:hopetsit/utils/slot663.dart' show slotPlain663;
import 'package:hopetsit/utils/ux651.dart' as app;

export 'package:hopetsit/utils/slot663.dart' show slotPlain663;

String dateRange651({String? startDate, String? serviceDate, String? serviceDay, String? endDate, String? endDay, bool? dayOnly, DateTime? now}) =>
    slotPlain663(app.dateRange651(startDate: startDate, serviceDate: serviceDate, serviceDay: serviceDay, endDate: endDate, endDay: endDay, dayOnly: dayOnly, now: now));
