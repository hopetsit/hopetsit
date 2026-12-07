// ZOE 655 (06/12) — menu « + » du propriétaire : « Suivre mon animal en direct »
// seulement avec une réservation payée ou un partage déjà en cours.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/views/chat_shared/chat_follow655.dart';

void main() {
  test('règle : payée ou partage existant', () {
    expect(ownerFollowMenuVisible655(existingShare: false, paid: false), kChatFollow655 ? isFalse : isTrue);
    expect(ownerFollowMenuVisible655(existingShare: true, paid: false), isTrue);
    expect(ownerFollowMenuVisible655(existingShare: false, paid: true), isTrue);
  });
  test('le menu du propriétaire applique la règle', () {
    final src = File('lib/views/pet_owner/chat/individual_chat_screen.dart').readAsStringSync();
    final i = src.indexOf("label: 'follow_button_live_my_pet'.tr");
    expect(i, greaterThan(0));
    expect(src.substring(i - 400, i).contains('if (_ownerFollowAllowed655())'), isTrue);
  });
}
