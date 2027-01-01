// 655 (audit ZOE P2 n°14) — chat propriétaire : « Suivre en direct » seulement
// avec une réservation payée en cours avec ce prestataire.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/chat_shared/chat_follow655.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';

import 'lotd_harness.dart';

Map<String, dynamic> _booking({String pay = 'paid', String status = 'agreed', String sitterId = 's-1', String name = 'Imane Benali', String step = 'in_progress'}) =>
    <String, dynamic>{
      'id': 'b1',
      'status': status,
      'paymentStatus': pay,
      'confirmationStatus': step, // 676 — « en cours » = animal récupéré, pas encore rendu
      'serviceType': 'pet_sitting',
      'petName': 'Rex',
      'date': '2026-12-25',
      'timeSlot': '',
      'totalAmount': 120,
      'owner': <String, dynamic>{},
      'sitter': <String, dynamic>{'id': sitterId, 'name': name},
      'updatedAt': '2026-12-05T10:00:00Z',
      'createdAt': '2026-12-05T10:00:00Z',
    };

void main() {
  test('règle pure : payée en cours avec CE prestataire', () {
    BookingModel b([Map<String, dynamic>? j]) => BookingModel.fromJson(j ?? _booking());
    expect(hasLivePaidBooking655([b()], contactId: 's-1', contactName: 'X'), isTrue);
    expect(hasLivePaidBooking655([b()], contactId: 's-2', contactName: 'Imane Benali'), isFalse, reason: 'autre prestataire');
    expect(hasLivePaidBooking655([b(_booking(pay: 'pending'))], contactId: 's-1', contactName: ''), isFalse);
    expect(hasLivePaidBooking655([b(_booking(status: 'completed'))], contactId: 's-1', contactName: ''), isFalse);
    expect(hasLivePaidBooking655([b(_booking(status: 'cancelled'))], contactId: 's-1', contactName: ''), isFalse);
    expect(hasLivePaidBooking655([b(_booking(step: 'awaiting_start'))], contactId: 's-1', contactName: ''), isFalse, reason: '676 : pas encore commencée');
    expect(hasLivePaidBooking655([b(_booking(step: 'awaiting_confirmation'))], contactId: 's-1', contactName: ''), isFalse, reason: '676 : rendu');
    expect(hasLivePaidBooking655([b()], contactId: '', contactName: 'imane benali'), isTrue, reason: 'sans id : le nom');
    expect(hasLivePaidBooking655(const [], contactId: 's-1', contactName: 'Imane'), isFalse);
  });

  group('en-tête du chat', () {
    setUp(() async => lotdSetUp(role: 'owner'));
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    for (final paid in const [false, true]) {
      testWidgets(paid ? 'prestation en cours : pilule « Suivre en direct »' : 'avant réservation : pas de pilule',
          timeout: const Timeout(Duration(minutes: 2)), (tester) async {
        lotdPhone(tester);
        lotdResponder = (req) {
          final p = req.url.path;
          if (p.contains('/messages')) return <String, dynamic>{'data': <dynamic>[]};
          if (p.contains('/conversations')) return <String, dynamic>{'conversations': <dynamic>[]};
          if (p.endsWith('/bookings/my')) {
            return <String, dynamic>{'bookings': paid ? [_booking()] : <dynamic>[]};
          }
          return <String, dynamic>{};
        };
        await tester.pumpWidget(lotdApp(const IndividualChatScreen(
            conversationId: 'conv-655', contactName: 'Imane Benali', contactImage: '')));
        await lotdSettle(tester, frames: 8);
        expect(tester.takeException(), isNull);
        expect(find.text('Suivre en direct'), paid ? findsOneWidget : findsNothing);
        await tester.pumpWidget(const SizedBox.shrink());
      });
    }
  });
}
