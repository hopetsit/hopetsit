// ZOE 655 (06/12) — « Vu à l’instant », pas « Vu À l’instant » (capture r14).
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/views/chat_shared/chat_time.dart';

void main() {
  test('« à l’instant » en minuscule au milieu de la phrase, les autres cas inchangés', () {
    Get.addTranslations({
      'fr_FR': {
        'cs_last_seen': 'Vu @when',
        'time_just_now': 'À l’instant',
        'time_minutes_ago': 'il y a @count min',
      },
      'de_DE': {'cs_last_seen': 'Zuletzt online @when', 'time_just_now': 'Gerade eben'},
    });
    Get.locale = const Locale('fr', 'FR');
    final now = DateTime.now();
    expect(chatPresenceLabel(false, now), 'Vu à l’instant');
    expect(chatPresenceLabel(false, now.subtract(const Duration(minutes: 5))), 'Vu il y a 5 min');
    expect('time_just_now'.tr, 'À l’instant');
    Get.locale = const Locale('de', 'DE');
    expect(chatPresenceLabel(false, now), 'Zuletzt online gerade eben');
  });
}
