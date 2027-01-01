// 676 (ZOE) — le fil « HoPetSit » d'un compte ne se voit jamais sur le compte suivant du même téléphone.
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'lotd_harness.dart';

void main() {
  for (final int status in <int>[200, 404, 500]) {
    test('compte A puis compte B ($status) : rien de A', () async {
      await lotdSetUp(role: 'owner');
      TeamChat676.reset();
      lotdResponder = (r) => <String, dynamic>{'enabled': true, 'canWrite': true, 'hasMessages': true, 'unread': 2, 'lastFrom': 'team', 'lastText': 'Secret de A',
            'messages': <dynamic>[<String, dynamic>{'id': 'x', 'from': 'team', 'text': 'Secret de A', 'createdAt': DateTime.now().toIso8601String()}]};
      expect(await TeamChat676.load(), isTrue);
      expect(TeamChat676.pinned, isTrue);
      await Get.find<GetStorage>().write(StorageKeys.userProfile, <String, dynamic>{'id': 'compte-b', 'name': 'B'});
      lotdResponder = (r) => status == 200 ? <String, dynamic>{'enabled': false} : <String, dynamic>{'__status': status};
      final Future<int> n = TeamChat676.resume();
      expect(TeamChat676.pinned, isFalse, reason: 'dès la demande, avant même la réponse');
      expect(await n, 0);
      expect(<dynamic>[TeamChat676.messages.length, TeamChat676.lastText.value, TeamChat676.unread.value, TeamChat676.invite], <dynamic>[0, '', 0, false]);
      // Un message en direct pour le compte A, arrivé en retard : déjà sous le compte B.
      TeamChat676.reset();
    });
  }
}
