// 657 (raccord 3, partie CARTE) — heures d'une demande affichées sur la
// PawMap dans la forme de la langue (`TimePhrase656`) : « 8 h – 12 h »,
// « 8:00 AM – 12:00 PM », « 8:00 Uhr – 12:00 Uhr ». Avant : « 08:00 – 12:00 »
// (`hoursLabel1011`, qui reste la référence pour ce qui part au serveur).
// Affichage seulement.
import 'package:get/get.dart';
import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/time_phrase656.dart';

/// [from] / [to] = heures de la demande telles que reçues (« 08:00 »).
/// [lang] : tests ; null = langue de l'app.
String pawHoursLabel657(Object? from, Object? to, {String? lang}) {
  final ({int h, int m})? a = TimePhrase656.parse(cleanHm1011(from));
  final ({int h, int m})? b = TimePhrase656.parse(cleanHm1011(to));
  if (a == null && b == null) return '';
  final String fa = a == null ? '' : TimePhrase656.clock(a.h, a.m, lang);
  final String fb = b == null ? '' : TimePhrase656.clock(b.h, b.m, lang);
  if (fa.isNotEmpty && fb.isNotEmpty) return '$fa – $fb';
  if (fa.isNotEmpty) {
    return 'c1011_hours_from'.trParams(<String, String>{'time': fa});
  }
  return 'c1011_hours_until'.trParams(<String, String>{'time': fb});
}
