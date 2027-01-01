// 655 — finitions P3 de l'audit premium (21, 22, 23, 28, 30).
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/pet_sitter/widgets/pet_post_card.dart';
import 'plain_dates677.dart';

void main() {
  test('P3-22 : le corps par défaut est reconnu, un vrai texte non', () {
    expect(isDefaultPostBody655('Demande de réservation'), isTrue);
    expect(isDefaultPostBody655(' Reservation request '), isTrue);
    expect(isDefaultPostBody655('Rex a peur des orages'), isFalse);
    expect(isDefaultPostBody655(null), isFalse);
  });

  test('P3-30 : la candidature garde la demande et le propriétaire', () {
    final a = MyApplication651.fromJson({
      'id': 'a1',
      'status': 'pending',
      'postId': 'p1',
      'owner': {'id': 'o1', 'name': 'Camille Durand'},
    });
    expect(a.postId, 'p1');
    expect(a.ownerId, 'o1');
    expect(a.ownerFirstName, 'Camille');
    final b = MyApplication651.fromJson({
      'id': 'a2',
      'postId': {'_id': 'p2'},
      'owner': {'_id': 'o2', 'name': 'Inès'},
    });
    expect(b.postId, 'p2');
    expect(b.ownerId, 'o2');
  });

  test('P3 21/23/28/30 : les 6 phrases existent dans les 9 langues', () {
    const keys = [
      'post655_request_of',
      'post655_about_name',
      'post655_add_photo',
      'ux655_see_request',
      'ux655_write_to',
      'ux655_request_gone',
      'ux655_offer_title_net',
      'ux655_offer_instead',
    ];
    for (final l in ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      final m = cand655I18n[l]!;
      for (final k in keys) {
        expect((m[k] ?? '').isNotEmpty, isTrue, reason: '$l $k');
      }
      expect(m['ux655_offer_title_net']!.contains('{amount}'), isTrue, reason: l);
      expect(m['ux655_offer_instead']!.contains('{current}'), isTrue, reason: l);
      for (final k in ['post655_request_of', 'post655_about_name', 'ux655_write_to']) {
        expect(m[k]!.contains('{name}'), isTrue, reason: '$l $k');
      }
    }
    expect(cand655I18n['fr']!['post655_request_of']!.replaceAll('{name}', 'Camille'),
        'Demande de Camille');
  });

  test('P3-26 : une plage de dates sans « 25/12/2026 »', () async {
    await initializeDateFormatting('fr');
    Get.locale = const Locale('fr');
    final y = DateTime.now().year;
    final p = PostModel.fromJson(<String, dynamic>{
      'id': 'p1', 'postType': 'request', 'body': 'x', 'serviceTypes': ['pet_sitting'],
      'notes': '', 'images': [], 'videos': [], 'likes': [], 'comments': [],
      'owner': {'id': 'o1', 'name': 'Camille', 'email': '', 'avatar': ''}, 'pets': [],
      'startDate': '$y-12-25T00:00:00Z', 'endDate': '$y-12-28T00:00:00Z', 'dayOnly': true,
    });
    final t = slotPlain663(PostDateLabel.dateOnly(p)!);
    expect(t, '25 → 28 déc.');
    expect(t.contains('/'), isFalse);
  });
}
