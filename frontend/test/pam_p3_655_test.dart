// P3 laissés par ZOE (06/12, « FEU VERT APP 655 ») — corrigés par PAM :
//  1. Notifications d'un gardien / promeneur : flèche retour + menu à la
//     couleur du RÔLE (plus le rouge propriétaire).
//  2. Accord du promeneur : « Toute la journée » + « 1 h » → la durée seule.
//  3. Chat gardien / promeneur : « Partager ma position » seulement après une
//     réservation payée avec ce propriétaire (amis : inchangé).
//  4. Offre de prix acceptée : l'accueil recharge ses cartes tout de suite.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/ux651.dart';
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'package:hopetsit/views/chat_shared/chat_follow655.dart';
import 'package:hopetsit/views/notifications/notifications_screen.dart';
import 'package:hopetsit/views/pet_sitter/applications/my_applications651_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';

import 'lotd_harness.dart';

Map<String, dynamic> _booking({
  String pay = 'paid',
  String status = 'agreed',
  String ownerId = 'o-1',
  String ownerName = 'Camille Durand',
  String slot = '',
  int? duration,
  String date = '2026-12-28',
  String? endDate,
}) => <String, dynamic>{
  'id': 'b1',
  'status': status,
  'paymentStatus': pay,
  'serviceType': 'dog_walking',
  'petName': 'Rex',
  'date': date,
  if (endDate != null) 'endDate': endDate,
  'timeSlot': slot,
  if (duration != null) 'duration': duration,
  'totalAmount': 20,
  'owner': <String, dynamic>{'id': ownerId, 'name': ownerName},
  'sitter': <String, dynamic>{'id': 'w-1', 'name': 'Paul'},
  'updatedAt': '2026-12-05T10:00:00Z',
  'createdAt': '2026-12-05T10:00:00Z',
};

Map<String, dynamic> _notif() => <String, dynamic>{
  'id': 'n1',
  'recipientRole': 'sitter',
  'recipientId': 'u-test',
  'type': 'booking_new',
  'title': 'Nouvelle demande',
  'body': 'Rex',
  'data': <String, dynamic>{},
  'readAt': null,
  'createdAt': DateTime.now()
      .toUtc()
      .subtract(const Duration(hours: 1))
      .toIso8601String(),
};

void main() {
  // ── 1. Notifications ────────────────────────────────────────────────
  for (final role in const <String>['sitter', 'walker', 'owner']) {
    group('notifications $role', () {
      setUp(() async => lotdSetUp(role: role));
      testWidgets(
        'notifications ($role) : flèche retour et menu à la couleur du rôle',
        (tester) async {
          lotdPhone(tester);
          lotdResponder = (req) {
            final p = req.url.path;
            if (p.endsWith('/unread-count'))
              return <String, dynamic>{'unreadCount': 1};
            if (p.endsWith('/notifications/my')) {
              return <String, dynamic>{
                'notifications': <dynamic>[_notif()],
                'nextCursor': null,
              };
            }
            return <String, dynamic>{'ok': true};
          };
          await tester.pumpWidget(lotdApp(const NotificationsScreen()));
          await tester.runAsync(() async {
            for (var i = 0; i < 10; i++) {
              await Future<void>.delayed(const Duration(milliseconds: 40));
            }
          });
          await lotdSettle(tester, frames: 8);
          expect(tester.takeException(), isNull);
          // 18/12 (contrôle 667) — la barre des notifications est passée au
          // design 667 (`bar667`) : flèche et menu à l'ENCRE du nouveau kit pour
          // les 3 rôles (maquettes « notif »), plus à la couleur du rôle. On
          // vérifie toujours les deux éléments, et qu'aucun rôle ne garde
          // l'orange du propriétaire.
          final Color want = D667.inkLight;
          final AppBar bar = tester.widget<AppBar>(find.byType(AppBar));
          expect(bar.iconTheme?.color, want, reason: 'flèche retour');
          final Icon more = tester.widget<Icon>(
            find.byIcon(Icons.more_vert_rounded),
          );
          expect(more.color, want, reason: 'menu « … »');
          if (role != 'owner')
            expect(more.color, isNot(AppColors.primaryColor));
          await tester.pumpWidget(const SizedBox.shrink());
        },
      );
    });
  }

  // ── 2. « Toute la journée » + durée ────────────────────────────────
  test(
    'accord : « Toute la journée » caché quand une durée courte est connue',
    () {
      BookingModel b(Map<String, dynamic> j) => BookingModel.fromJson(j);
      expect(slotContradictsDuration655('allday', 60), isTrue);
      expect(slotContradictsDuration655('All Day', 30), isTrue);
      expect(
        slotContradictsDuration655('allday', null),
        isFalse,
        reason: 'sans durée : le créneau reste',
      );
      expect(slotContradictsDuration655('allday', 13 * 60), isFalse);
      expect(
        slotContradictsDuration655('10:00', 60),
        isFalse,
        reason: 'une vraie heure reste',
      );
      expect(
        bookingShowsSlot655(b(_booking(slot: 'allday', duration: 60))),
        isFalse,
      );
      expect(bookingShowsSlot655(b(_booking(slot: 'allday'))), isTrue);
      expect(
        bookingShowsSlot655(b(_booking(slot: 'allday')), durationMinutes: 60),
        isFalse,
        reason: 'durée de l\'accord',
      );
      expect(
        bookingShowsSlot655(b(_booking(slot: '10:00', duration: 60))),
        isTrue,
      );
    },
  );

  // ── 3. Partager ma position ────────────────────────────────────────
  test('règle pure : réservation payée en cours avec CE propriétaire', () {
    BookingModel b([Map<String, dynamic>? j]) =>
        BookingModel.fromJson(j ?? _booking());
    expect(
      hasLivePaidBookingAsProvider655([b()], ownerId: 'o-1', ownerName: ''),
      isTrue,
    );
    expect(
      hasLivePaidBookingAsProvider655(
        [b()],
        ownerId: 'o-2',
        ownerName: 'Camille Durand',
      ),
      isFalse,
    );
    expect(
      hasLivePaidBookingAsProvider655(
        [b(_booking(pay: 'pending'))],
        ownerId: 'o-1',
        ownerName: '',
      ),
      isFalse,
      reason: 'acceptée mais pas payée',
    );
    expect(
      hasLivePaidBookingAsProvider655(
        [b(_booking(status: 'cancelled'))],
        ownerId: 'o-1',
        ownerName: '',
      ),
      isFalse,
    );
    expect(
      hasLivePaidBookingAsProvider655(
        [b()],
        ownerId: '',
        ownerName: 'camille durand',
      ),
      isTrue,
    );
    expect(
      providerShareChipVisible655(
        existingShare: false,
        paid: false,
        friend: false,
      ),
      isFalse,
    );
    expect(
      providerShareChipVisible655(
        existingShare: false,
        paid: false,
        friend: true,
      ),
      isTrue,
      reason: 'amis inchangés',
    );
    expect(
      providerShareChipVisible655(
        existingShare: false,
        paid: true,
        friend: false,
      ),
      isTrue,
    );
    expect(
      providerShareChipVisible655(
        existingShare: true,
        paid: false,
        friend: false,
      ),
      isTrue,
    );
  });

  group('chat gardien : pastille « Partager ma position »', () {
    setUp(() async {
      await lotdSetUp(role: 'sitter');
      // Enregistreur vocal du champ de saisie : plugin natif absent en test.
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(
            const MethodChannel('com.llfbandit.record/messages'),
            (MethodCall c) async => null,
          );
    });
    for (final paid in const <bool>[false, true]) {
      testWidgets(
        paid
            ? 'après paiement : pastille visible'
            : 'avant paiement : pas de pastille',
        timeout: const Timeout(Duration(minutes: 2)),
        (tester) async {
          lotdPhone(tester);
          lotdResponder = (req) {
            final p = req.url.path;
            if (p.contains('/messages'))
              return <String, dynamic>{'data': <dynamic>[]};
            if (p.contains('/conversations'))
              return <String, dynamic>{'conversations': <dynamic>[]};
            if (p.endsWith('/friends'))
              return <String, dynamic>{'friends': <dynamic>[]};
            if (p.contains('/bookings/my')) {
              return <String, dynamic>{
                'bookings': paid
                    ? <dynamic>[_booking()]
                    : <dynamic>[_booking(pay: 'pending')],
              };
            }
            return <String, dynamic>{};
          };
          Get.put(
            SitterChatController(
              Get.find<ChatRepository>(),
              storage: Get.find<GetStorage>(),
            ),
          );
          await tester.pumpWidget(
            lotdApp(
              const SitterIndividualChatScreen(
                conversationId: 'conv-p3',
                contactName: 'Camille Durand',
                contactImage: '',
              ),
            ),
          );
          await tester.runAsync(() async {
            for (var i = 0; i < 10; i++) {
              await Future<void>.delayed(const Duration(milliseconds: 40));
            }
          });
          await lotdSettle(tester, frames: 8);
          expect(tester.takeException(), isNull);
          expect(
            find.text('Partager ma position'),
            paid ? findsOneWidget : findsNothing,
          );
          expect(
            find.byKey(const ValueKey<String>('chat655_no_share')),
            paid ? findsNothing : findsOneWidget,
          );
          await tester.pumpWidget(const SizedBox.shrink());
        },
      );
    }
  });

  // ── 4. Offre acceptée → accueil rechargé tout de suite ─────────────
  group('offre', () {
    setUp(() async {
      await lotdSetUp(role: 'walker');
      await initializeDateFormatting('fr');
    });
    testWidgets('offre acceptée : signal immédiat pour recharger l\'accueil', (
      tester,
    ) async {
      lotdPhone(tester);
      const String id = 'a1aaaaaaaaaaaaaaaaaaaaaa';
      final List<Map<String, dynamic>> apps = <Map<String, dynamic>>[
        <String, dynamic>{
          'id': id,
          'status': 'pending',
          'serviceType': 'dog_walking',
          'petName': 'Rex',
          'startDate': '2026-12-28T09:00:00.000Z',
          'serviceDay': '2026-12-28',
          'owner': <String, dynamic>{'id': 'o1', 'name': 'Camille Durand'},
          'pricing': <String, dynamic>{
            'totalPrice': 24.0,
            'netPayout': 20.0,
            'commissionRate': 0.2,
            'currency': 'EUR',
          },
          'priceOffer2211': <String, dynamic>{
            'offers': <dynamic>[
              <String, dynamic>{
                'amount': 20,
                'currency': 'EUR',
                'status': 'pending',
                'expiresAt': DateTime.now()
                    .toUtc()
                    .add(const Duration(hours: 40))
                    .toIso8601String(),
              },
            ],
          },
        },
      ];
      final int before = priceOfferAnswered655.value;
      final int pingBefore = myApplicationsPing651.value;
      await tester.pumpWidget(
        lotdApp(
          MyApplications651Screen(
            role: 'walker',
            loader: () async => apps,
            answerer: (id, accept) async => <String, dynamic>{'ok': true},
          ),
        ),
      );
      await lotdSettle(tester, frames: 8);
      expect(
        find.byKey(const ValueKey<String>('ux651_offer_$id')),
        findsOneWidget,
        reason: 'boîte de l\'offre',
      );
      final Finder acceptBtn = find.byKey(const ValueKey<String>('ux651_accept_$id'));
      await tester.ensureVisible(acceptBtn);
      await tester.pump();
      await tester.tap(acceptBtn);
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 50)));
      await lotdSettle(tester, frames: 8);
      expect(
        priceOfferAnswered655.value,
        before + 1,
        reason: 'l\'accueil est prévenu tout de suite',
      );
      expect(myApplicationsPing651.value, greaterThan(pingBefore));
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });
}
