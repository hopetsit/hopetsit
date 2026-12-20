// 667 — réponses fictives du serveur pour une conversation (tests et planches).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/sitter_bookings_controller.dart';
import 'package:hopetsit/controllers/sitter_chat_controller.dart';
import 'package:hopetsit/controllers/walker_bookings_controller.dart';
import 'package:hopetsit/repositories/chat_repository.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/meet_time667.dart';
import 'package:hopetsit/views/pet_owner/chat/individual_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_individual_chat_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';

final DateTime sNow = DateTime.now();
String sDay(int n) => meetDayBody667(DateTime(sNow.year, sNow.month, sNow.day + n));
DateTime sAt(int days, int h) => DateTime(sNow.year, sNow.month, sNow.day + days, h);

/// Serveur fictif d'une conversation. [on] = interrupteur.
void sServe({
  required bool owner,
  bool on = true,
  Map<String, dynamic>? meet,
  bool canPropose = true,
  String state = 'application_waiting_owner',
  String service = 'pet_sitting',
  String currency = 'EUR',
  double? amount,
  String text = 'On peut se voir avec Rex avant ?',
  String answer = '',
  Map<String, dynamic>? offer,
  String tz = 'Europe/Paris',
  List<Map<String, dynamic>>? messages,
  Map<String, dynamic> Function(String path, String method)? more,
}) {
  final Map<String, dynamic> ctx = bContext(
    state: state, owner: owner, service: service, currency: currency, offer: offer,
    amount: amount ?? (owner ? 134.4 : 112), startDay: sDay(7), endDay: service == 'dog_walking' ? sDay(7) : sDay(10),
    booking: state.startsWith('booking_'));
  lotdResponder = (req) {
    final String p = req.url.path;
    final Map<String, dynamic>? x = more?.call(p, req.method);
    if (x != null && x.isNotEmpty) return x;
    if (p.endsWith('/pre-meet667/status')) return <String, dynamic>{'enabled': on};
    if (p.contains('/pre-meet667/') && !on) return <String, dynamic>{'__status': 404, 'code': 'PRE_MEET_OFF', 'enabled': false};
    if (p.endsWith('/pre-meet667/mine')) {
      return <String, dynamic>{'enabled': true, 'items': <dynamic>[if (meet != null) <String, dynamic>{...meet, 'otherName': owner ? 'Léa' : 'Camille', 'petName': 'Rex'}]};
    }
    if (p.contains('/pre-meet667/conversation/')) {
      return <String, dynamic>{'enabled': true, 'side': owner ? 'owner' : 'provider', 'canPropose': canPropose && meet == null, 'tz': tz, 'meet': meet, 'context': ctx};
    }
    if (p.endsWith('/conversations/list')) {
      return <String, dynamic>{
        'conversations': <dynamic>[
          <String, dynamic>{
            'id': kConvId,
            'otherParty': <String, dynamic>{'id': kPeerId, 'name': owner ? 'Léa Bernard' : 'Camille Durand', 'role': owner ? (service == 'dog_walking' ? 'walker' : 'sitter') : 'owner', if (ph('lea').isNotEmpty) 'avatar': ph(owner ? 'lea' : 'camille')},
            'lastMessage': 'Bonjour', 'lastMessageTime': bIso(sNow), 'unreadCount': 0, 'isOnline': true,
          },
        ],
      };
    }
    if (p.endsWith('/context0812')) return <String, dynamic>{'conversationId': kConvId, 'context': ctx};
    if (p.contains('/messages')) {
      return <String, dynamic>{
        'messages': messages ??
            <dynamic>[
              <String, dynamic>{'id': 'm1', 'senderId': kPeerId, 'mine': false, 'body': text, 'createdAt': bIso(sNow.subtract(const Duration(minutes: 5)))},
              if (answer.isNotEmpty)
                <String, dynamic>{'id': 'm1b', 'senderId': 'u-test', 'mine': true, 'body': answer, 'createdAt': bIso(sNow.subtract(const Duration(minutes: 3))), 'deliveredAt': bIso(sNow), 'readAt': bIso(sNow)},
              if (meet != null)
                <String, dynamic>{
                  'id': 'm2', 'senderId': meet['proposedBy'] == (owner ? 'owner' : 'provider') ? 'u-test' : kPeerId,
                  'mine': meet['proposedBy'] == (owner ? 'owner' : 'provider'), 'body': 'Rencontre gratuite proposée. Mets HoPetSit à jour.',
                  'createdAt': bIso(sNow.subtract(const Duration(minutes: 2))),
                  'metadata': <String, dynamic>{'kind': kMeetKind667, 'meetId': meet['id'], ...meet}..remove('can'),
                },
            ],
      };
    }
    if (p.endsWith('/applications/my')) {
      return <String, dynamic>{'applications': owner ? <dynamic>[bApplication(startDay: sDay(7), endDay: sDay(10), currency: currency)] : sProviderApps(currency: currency)};
    }
    return bEmpty;
  };
}

Widget sChat(bool owner) {
  if (!owner && !Get.isRegistered<SitterChatController>()) Get.put(SitterChatController(Get.find<ChatRepository>()));
  return owner
      ? IndividualChatScreen(conversationId: kConvId, contactName: 'Léa Bernard', contactImage: ph('lea'))
      : SitterIndividualChatScreen(conversationId: kConvId, contactName: 'Camille Durand', contactImage: ph('camille'));
}

/// `GET /applications/my` vu par le prestataire.
List<Map<String, dynamic>> sProviderApps({String currency = 'EUR'}) => <Map<String, dynamic>>[
      <String, dynamic>{
        'id': kAppId, 'status': 'pending', 'petName': 'Rex', 'serviceType': 'pet_sitting', 'postId': kPostId, 'dayOnly': true,
        'serviceDay': sDay(7), 'endDay': sDay(10), 'startDate': '${sDay(7)}T00:00:00.000Z', 'endDate': '${sDay(10)}T00:00:00.000Z',
        'owner': <String, dynamic>{'id': kPeerId, 'name': 'Camille Durand'},
        'pricing': <String, dynamic>{'totalPrice': 134.4, 'netPayout': 112, 'commissionRate': 0.2, 'currency': currency},
        'providerPrice665View': <String, dynamic>{'canPropose': true, 'minNet': 1, 'maxNet': 560, 'currentNet': 112, 'currency': currency},
      },
    ];

/// Liste des réservations du prestataire, comme l'accueil la charge.
Future<void> bBookings(String role) async {
  if (role == 'walker') {
    final WalkerBookingsController c = Get.isRegistered<WalkerBookingsController>() ? Get.find<WalkerBookingsController>() : Get.put(WalkerBookingsController());
    await c.loadBookings();
  } else {
    final SitterBookingsController c = Get.isRegistered<SitterBookingsController>() ? Get.find<SitterBookingsController>() : Get.put(SitterBookingsController());
    await c.loadBookings();
  }
}

/// Réservation telle que `GET /bookings/my` la donne au rôle [role].
Map<String, dynamic> sBooking(
  String id, {
  String role = 'owner',
  String status = 'paid',
  String pay = 'paid',
  String conf = 'awaiting_start',
  int day = 0,
  int? end,
  String cur = 'EUR',
  double net = 112,
  double total = 134.4,
  DateTime? started,
  DateTime? returned,
  DateTime? releaseAt,
  Map<String, dynamic>? handover,
}) {
  final bool walk = role == 'walker';
  return <String, dynamic>{
    'id': id, 'status': status, 'paymentStatus': pay, 'confirmationStatus': conf,
    'date': '${sDay(day)}T00:00:00.000Z', 'startDate': '${sDay(day)}T00:00:00.000Z', 'endDate': '${sDay(end ?? day)}T00:00:00.000Z',
    'serviceDay': sDay(day), 'endDay': sDay(end ?? day), 'dayOnly': true, 'dayOnly661': true,
    'handoverOpensAt661': bIso(sAt(day, 0)), 'timeSlot': 'All Day', 'serviceType': walk ? 'dog_walking' : 'pet_sitting',
    if (walk) 'duration': 60,
    if (!walk) 'serviceLocation': 'at_sitter',
    if (role == 'owner') 'handoverCode': '5228',
    if (started != null) 'serviceStartedAt': bIso(started),
    if (returned != null) 'serviceEndedAt': bIso(returned),
    if (releaseAt != null) 'autoReleaseAt': bIso(releaseAt),
    'handover': handover ?? <String, dynamic>{
      if (started != null) 'pickupProviderAt': bIso(started),
      if (returned != null) 'returnProviderAt': bIso(returned),
    },
    'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog', 'breed': 'Corgi', 'avatar': <String, dynamic>{'url': ph('rex1')}}],
    'otherParty': <String, dynamic>{'id': kPeerId, 'name': role == 'owner' ? 'Léa Bernard' : 'Camille Durand', if (role == 'owner') 'providerType': 'sitter'},
    'pricing': <String, dynamic>{'basePrice': net, 'totalPrice': total, 'platformFee': total - net, 'netPayout': net, 'currency': cur, if ((end ?? day) > day) 'totalDays': (end ?? day) - day},
    'createdAt': '2026-12-01T10:00:00Z', 'updatedAt': '2026-12-01T10:00:00Z',
  };
}

/// 670 — dès qu'il y a des messages la carte est réduite : un appui l'ouvre (propriétaire) ou ouvre la fenêtre (prestataire).
Future<void> sOpenInvite(WidgetTester t) async {
  if (find.byKey(const ValueKey<String>('meet667_invite_cta')).evaluate().isNotEmpty) return;
  final Finder f = find.byKey(const ValueKey<String>('meet667_invite'));
  await t.ensureVisible(f);
  await t.tapAt(t.getTopLeft(f) + const Offset(120, 34));
  for (int i = 0; i < 8; i++) {
    await t.pump(const Duration(milliseconds: 250));
  }
}

/// Ouvre la fenêtre « Organiser une rencontre » depuis la conversation.
Future<void> sOrganize(WidgetTester t) async {
  await sOpenInvite(t);
  final Finder f = find.byKey(const ValueKey<String>('meet667_invite_cta'));
  if (f.evaluate().isEmpty) return;
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 300));
  await t.tap(f);
  for (int i = 0; i < 8; i++) {
    await t.pump(const Duration(milliseconds: 250));
  }
}
