// 671 (ZOE) — une note s'écrit « 4,5 » en français, espagnol, allemand, italien, portugais et polonais ; « 4.5 » ailleurs.
import 'package:get/get.dart';

String note671(double v, {String? lang}) {
  final String s = v.toStringAsFixed(1);
  return const <String>{'fr', 'es', 'de', 'it', 'pt', 'pl'}.contains(lang ?? Get.locale?.languageCode) ? s.replaceAll('.', ',') : s;
}
