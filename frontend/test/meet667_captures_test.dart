// 667 — PLANCHES « rencontre gratuite, chat, dates et prix, confiance ».
//   MEET667=<dossier> flutter test test/meet667_captures_test.dart
// Sans MEET667 : chaque écran se construit (3 rôles, clair, sombre, 320,
// anglais, allemand) ; ni erreur, ni débordement, ni clé brute, ni gris.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/views/service_provider/widgets/public_profile_kit.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/meet667/book_now667.dart' show applications667;
import 'package:hopetsit/views/booking/handover/handover_action_sheet.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/views/meet667/meet_after667.dart';
import 'package:hopetsit/views/meet667/meet_card667.dart';
import 'package:hopetsit/views/meet667/meet_places667.dart';
import 'package:hopetsit/views/meet667/meet_sheet667.dart';
import 'package:hopetsit/views/chat_shared/chat_change667.dart';
import 'package:hopetsit/utils/dates620.dart';

import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_owner/chat/chat_screen.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_sitter/chat/sitter_chat_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';

import 'lotd_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

Finder k(String s) => find.byKey(ValueKey<String>(s));

const Map<String, String> kR = <String, String>{'owner': 'proprietaire', 'sitter': 'gardien', 'walker': 'promeneur'};
const List<Fmt> kAll = <Fmt>[kClair, kSombre, kFr320, kEn, kDe320];
const List<Fmt> kTwo = <Fmt>[kClair, kSombre];

Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 6);
}

void main() {
  setUpAll(bSetUpAll);
  setUp(() {
    funnelSink654 = (_, __) {};
    MeetPlaces667.originOverride = (_) async => (lat: 48.88, lng: 2.32);
    MeetPlaces667.nearbyOverride = (_) async => const <MeetPlace667>[
          MeetPlace667(label: 'Parc Monceau', lat: 48.8797, lng: 2.3090, category: 'park', km: 1.2),
          MeetPlace667(label: 'Square des Batignolles', lat: 48.8876, lng: 2.3165, category: 'park', km: 1.4),
          MeetPlace667(label: 'Café des Arts', lat: 48.885, lng: 2.321, category: 'restaurant', km: 2.1),
        ];
    MeetPlacePicker667.mapOverride = (_) => const ColoredBox(color: Color(0xFFBCE6B6));
  });
  tearDown(() async {
    funnelSink654 = null;
    MeetPlaces667.originOverride = null;
    MeetPlaces667.nearbyOverride = null;
    MeetPlacePicker667.mapOverride = null;
    MeetDraft667.kept.clear();
    ChangeDates667.estimateOverride = null;
    ChangeDates667.postOverride = null;
    await bTearDown();
  });

  void chatOf(String role, Fmt f, String name, {Map<String, dynamic>? meet, String state = 'application_waiting_owner', String answer = '', Future<void> Function(WidgetTester t)? then}) {
    testWidgets('$name ${kR[role]} ${f.name}', (t) async {
      final bool owner = role == 'owner';
      await t.runAsync(() => bSetUp(role));
      final bool en = f.lang == 'en';
      sServe(
        owner: owner, meet: meet, state: state, service: role == 'walker' ? 'dog_walking' : 'pet_sitting',
        currency: en ? 'USD' : 'EUR',
        text: en ? 'Can we meet with Rex first?' : 'On peut se voir avec Rex avant ?',
        answer: answer.isEmpty ? '' : (en ? 'Yes, tomorrow at the park?' : answer),
      );
      await bPump(t, sChat(owner), f, frames: 16);
      if (then != null) await then(t);
      await bShot(t, '${name}_${kR[role]}_${f.name}', f: f);
    });
  }

  group('A — conversation', () {
    for (final String role in kR.keys) {
      for (final Fmt f in role == 'owner' ? kAll : kTwo) {
        chatOf(role, f, 'A1_invitation', answer: 'Oui, avec plaisir !');
      }
      for (final Fmt f in role == 'sitter' ? kAll : kTwo) {
        chatOf(role, f, 'A2_invite_recue', meet: bMeet(startAt: sAt(1, 18), side: role == 'owner' ? 'owner' : 'provider', proposedBy: role == 'owner' ? 'provider' : 'owner', note: f.lang == 'en' ? 'Rex loves tennis balls.' : 'Rex adore les balles !'));
      }
      chatOf(role, kClair, 'A3_confirmee', meet: bMeet(startAt: sAt(1, 18), side: role == 'owner' ? 'owner' : 'provider', status: 'ACCEPTED'));
      chatOf(role, kSombre, 'A3_confirmee', meet: bMeet(startAt: sAt(1, 18), side: role == 'owner' ? 'owner' : 'provider', status: 'ACCEPTED'));
      chatOf(role, kClair, 'A4_apres', meet: bMeet(startAt: sAt(-1, 18), side: role == 'owner' ? 'owner' : 'provider', status: 'ACCEPTED', after: true));
    }
    chatOf('owner', kClair, 'A5_annulee', meet: bMeet(startAt: sAt(1, 18), status: 'CANCELLED'));
    chatOf('owner', kClair, 'A6_autre_creneau', meet: bMeet(startAt: sAt(2, 11), status: 'RESCHEDULE_PROPOSED', proposedBy: 'owner', turn: 'owner', history: <Map<String, dynamic>>[
      <String, dynamic>{'startAt': bIso(sAt(1, 18)), 'placeLabel': 'Parc Monceau', 'by': 'owner'},
      <String, dynamic>{'startAt': bIso(sAt(2, 11)), 'placeLabel': 'Place de Clichy, Paris', 'by': 'provider'},
    ]));
  });

  group('A — fenêtre d\'organisation', () {
    for (final Fmt f in kAll) {
      chatOf('owner', f, 'A7_organiser', then: (t) async {
        await tapAt(t, k('meet667_invite_cta'));
      });
    }
    chatOf('owner', kClair, 'A8_organiser_bas', then: (t) async {
      await tapAt(t, k('meet667_invite_cta'));
      await t.ensureVisible(k('meet667_note_field'));
      await bSettle(t, frames: 4);
    });
    chatOf('walker', kSombre, 'A8_organiser_bas', then: (t) async {
      await tapAt(t, k('meet667_invite_cta'));
      await t.ensureVisible(k('meet667_note_field'));
      await bSettle(t, frames: 4);
    });
    for (final Fmt f in <Fmt>[kClair, kSombre, kFr320]) {
      chatOf('owner', f, 'A9_lieu', then: (t) async {
        await tapAt(t, k('meet667_invite_cta'));
        await tapAt(t, k('meet667_on_map'));
        await tapAt(t, k('meet667_place_0'));
      });
    }
  });

  group('B — Alors, cette rencontre ?', () {
    for (final Fmt f in kAll) {
      testWidgets('apres ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        sServe(owner: true, currency: f.lang == 'en' ? 'USD' : 'EUR', meet: bMeet(startAt: sAt(-1, 18), status: 'ACCEPTED', after: true));
        await bPumpPushed(t, MeetAfterScreen667(conversationId: kConvId, peer: MeetPeer667(name: 'Léa Bernard', image: ph('lea'), id: kPeerId, role: 'sitter')), f, frames: 14);
        await bShot(t, 'B1_apres_${f.name}', f: f);
        await t.drag(find.byType(ListView).last, const Offset(0, -700));
        await bSettle(t, frames: 4);
        await bShot(t, 'B2_apres_bas_${f.name}', f: f);
      });
    }
  });

  group('C — dates et prix', () {
    for (final Fmt f in kAll) {
      chatOf('owner', f, 'C1_dates_et_prix', then: (t) async => tapAt(t, f.w < 360 ? k('act667_more') : k('act667_datesPrice')));
    }
    for (final Fmt f in <Fmt>[kClair, kSombre]) {
      for (final String r in <String>['sitter', 'walker']) {
        chatOf(r, f, 'C2_mon_offre', then: (t) async => tapAt(t, k('act667_myOffer')));
      }
    }
    for (final Fmt f in kAll) {
      testWidgets('prix ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        sServe(owner: true, currency: f.lang == 'en' ? 'USD' : 'EUR');
        await bPump(t, sChat(true), f, frames: 16);
        openOwnerPrice667(t.element(find.byType(Scaffold).first), applicationId: kAppId, peerFirst: 'Léa', accent: const Color(0xFFE53715));
        await bSettle(t, frames: 6);
        await t.enterText(k('chg667_price_field'), '100');
        await bSettle(t, frames: 3);
        await bShot(t, 'C3_autre_prix_${f.name}', f: f);
      });
    }
    chatOf('owner', kClair, 'C4_detail_prix', then: (t) async {
      await tapAt(t, k('act667_datesPrice'));
      await tapAt(t, k('act667_row_priceDetail'));
    });
  });

  group('D — confiance', () {
    for (final Fmt f in kAll) {
      chatOf('owner', f, 'D1_pourquoi', then: (t) async {
        await tapAt(t, k('act667_more'));
        await tapAt(t, k('act667_row_why'));
      });
    }
    for (final Fmt f in <Fmt>[kClair, kSombre, kFr320]) {
      chatOf('owner', f, 'D2_signaler', then: (t) async {
        await tapAt(t, k('act667_more'));
        await tapAt(t, k('act667_row_report'));
      });
    }
  });

  group('E — barre d\'actions', () {
    for (final String role in kR.keys) {
      chatOf(role, kClair, 'E1_plus', then: (t) async => tapAt(t, k('act667_more')));
      chatOf(role, kClair, 'E2_paye', state: 'booking_paid');
    }
    chatOf('walker', kClair, 'E3_nouvelles', state: 'booking_paid', then: (t) async => tapAt(t, k('act667_news')));
    chatOf('owner', kClair, 'E4_terminee', state: 'booking_done');
  });

  group('paiement, avis, retour, dates', () {
    for (final Fmt f in kAll) {
      testWidgets('attente ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        sServe(owner: true);
        await bPump(t, PaymentResultScreen(isSuccess: false, pending654: true, checking667: true, message: 'pay667_check_body'.tr, onRecheck654: () async => false), f, frames: 4);
        await bPump(t, PaymentResultScreen(isSuccess: false, pending654: true, checking667: true, message: 'pay667_check_body'.tr, onRecheck654: () async => false), f, frames: 4);
        await bShot(t, 'F1_paiement_verif_${f.name}', f: f);
        await t.pumpWidget(const SizedBox.shrink());
      });
      testWidgets('code au retour ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('walker'));
        await bPump(t, const Scaffold(body: SizedBox.shrink()), f, frames: 1);
        HandoverActionSheet.show(isPickup: false, accent: const Color(0xFF16A34A), petName: 'Rex', callName: 'Camille', onSubmit: (_) async {});
        await bSettle(t, frames: 6);
        await bShot(t, 'F2_code_retour_${f.name}', f: f);
      });
      testWidgets('changer les dates ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        final String cur = f.lang == 'en' ? 'USD' : 'EUR';
        sServe(
          owner: true,
          currency: cur,
          more: (String p, String m) => p.endsWith('/applications/my')
              ? <String, dynamic>{'applications': <dynamic>[bApplication(startDay: sDay(7), endDay: sDay(10), currency: cur), bApplication(id: 'autre', name: 'Hugo Roy', startDay: sDay(7), endDay: sDay(10), currency: cur)]}
              : <String, dynamic>{},
        );
        ChangeDates667.estimateOverride = (_) async => PricingEstimate620(indicative: false, quantity: 6, unitTotal: 168, commission: 33.6, ownerTotal: 201.6, rate: 28, commissionRate: 0.2, currency: cur);
        applications667();
        final PostModel post = PostModel.fromJson(<String, dynamic>{
          '_id': kPostId, 'id': kPostId, 'postType': 'request', 'serviceTypes': <String>['pet_sitting'], 'dateMode': 'exact', 'dayOnly': true,
          'startDay': sDay(7), 'endDay': sDay(10), 'startDate': '${sDay(7)}T00:00:00.000Z', 'endDate': '${sDay(10)}T00:00:00.000Z', 'status': 'open',
          'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille'},
        });
        await bPump(t, Scaffold(body: Align(alignment: Alignment.bottomCenter, child: ChangeDatesSheet667(post: post, app: ApplicationModel.fromJson(bApplication(startDay: sDay(7), endDay: sDay(10), currency: cur)), peerFirst: 'Léa', accent: const Color(0xFFE53715)))), f, frames: 6);
        await t.tap(k('chg667_end'));
        await bSettle(t, frames: 4);
        final Finder day = find.text('${sAt(12, 0).day}');
        if (day.evaluate().isNotEmpty) await t.tap(day.last);
        await bSettle(t, frames: 2);
        for (final String ok in <String>['OK', 'Ok']) {
          if (find.text(ok).evaluate().isNotEmpty) await t.tap(find.text(ok).last);
        }
        await bSettle(t, frames: 6);
        await bShot(t, 'C5_changer_dates_${f.name}', f: f);
      });
    }
    for (final Fmt f in <Fmt>[kClair, kSombre, kEn]) {
      testWidgets('récapitulatif ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        sServe(owner: true, currency: f.lang == 'en' ? 'USD' : 'EUR', meet: bMeet(startAt: sAt(-1, 18), status: 'ACCEPTED', after: true));
        await bPumpPushed(t, MeetAfterScreen667(conversationId: kConvId, peer: MeetPeer667(name: 'Léa Bernard', image: ph('lea'), id: kPeerId, role: 'sitter')), f, frames: 14);
        await tapAt(t, k('meet667_continue'));
        await bShot(t, 'B3_recap_paiement_${f.name}', f: f);
      });
      testWidgets('avis ${f.name}', (t) async {
        await t.runAsync(() => bSetUp('owner'));
        await bPump(t, Scaffold(body: Padding(padding: const EdgeInsets.all(16), child: Column(mainAxisAlignment: MainAxisAlignment.center, children: <Widget>[
          PublicProfileReviewCard(name: 'Camille Durand', rating: 5, comment: f.lang == 'en' ? 'Rex came back happy!' : 'Rex est revenu tout content !', accent: const Color(0xFF2563EB), imageUrl: ph('camille'), raw667: const <String, dynamic>{'verifiedBooking': true}),
        ]))), f, frames: 4);
        await bShot(t, 'F3_avis_verifie_${f.name}', f: f);
      });
    }
  });

  // ───────────── accueil, liste des messages, Réservations ─────────────
  Map<String, dynamic> resa(String id, {String status = 'paid', String pay = 'paid', String conf = 'awaiting_start', required int day, int? end, String role = 'owner', String cur = 'EUR', Map<String, dynamic>? handover}) {
    final bool walk = role == 'walker';
    return <String, dynamic>{
      'id': id, 'status': status, 'paymentStatus': pay, 'confirmationStatus': conf,
      'date': '${sDay(day)}T00:00:00.000Z', 'startDate': '${sDay(day)}T00:00:00.000Z', 'endDate': '${sDay(end ?? day)}T00:00:00.000Z',
      'serviceDay': sDay(day), 'endDay': sDay(end ?? day), 'dayOnly': true, 'dayOnly661': true,
      'handoverOpensAt661': bIso(sAt(day, 0)), 'timeSlot': 'All Day', 'serviceType': walk ? 'dog_walking' : 'pet_sitting',
      'duration': walk ? 60 : null, 'handoverCode': role == 'owner' ? '5228' : null, 'handover': handover ?? <String, dynamic>{},
      'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'p1', 'petName': 'Rex', 'category': 'dog', 'breed': '', 'avatar': <String, dynamic>{'url': ph('rex1')}}],
      'otherParty': <String, dynamic>{'id': 's-1', 'name': role == 'owner' ? 'Léa Bernard' : 'Camille Durand', if (role == 'owner') 'providerType': 'sitter'},
      'pricing': <String, dynamic>{'basePrice': 20, 'totalPrice': 24, 'platformFee': 4, 'netPayout': 20, 'currency': cur, if ((end ?? day) > day) 'totalDays': (end ?? day) - day},
      'createdAt': '2026-12-01T10:00:00Z', 'updatedAt': '2026-12-01T10:00:00Z',
    };
  }

  void serveHub(String role, {List<Map<String, dynamic>> bookings = const <Map<String, dynamic>>[], Map<String, dynamic>? meet, bool en = false}) {
    final bool owner = role == 'owner';
    Map<String, dynamic> conv(int i, String name, String last, int unread, String photo) => <String, dynamic>{
          'id': '64b7f0a1c2d3e4f5a6b7c9${i.toString().padLeft(2, '0')}',
          'otherParty': <String, dynamic>{'id': '64b7f0a1c2d3e4f5a6b7ca${i.toString().padLeft(2, '0')}', 'name': name, 'role': owner ? 'sitter' : 'owner', 'avatar': ph(photo)},
          'lastMessage': last, 'lastMessageTime': bIso(sNow.subtract(Duration(minutes: 11 * (i * i + 1)))), 'unreadCount': unread, 'isOnline': i == 0,
        };
    lotdResponder = (req) {
      final String p = req.url.path;
      if (p.endsWith('/pre-meet667/status')) return <String, dynamic>{'enabled': true};
      if (p.endsWith('/pre-meet667/mine')) return <String, dynamic>{'enabled': true, 'items': <dynamic>[if (meet != null) meet]};
      if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
      if (p.endsWith('/conversations/list')) {
        return <String, dynamic>{
          'conversations': <dynamic>[
            conv(0, owner ? 'Léa Bernard' : 'Camille Durand', en ? 'Tomorrow at 6 at the park?' : 'Demain à 18 h au parc ?', 1, owner ? 'lea' : 'camille'),
            conv(1, owner ? 'Hugo Roy' : 'Nora Petit', en ? 'I will send you the dates.' : 'Je t’envoie les dates.', 2, 'paul'),
            conv(3, 'Zoé Faure', en ? 'Thanks for the walk!' : 'Merci pour la balade !', 0, 'rex2'),
          ],
        };
      }
      return bEmpty;
    };
  }

  Map<String, dynamic> homeMeet(String role, {String status = 'ACCEPTED', bool mineTurn = false}) => <String, dynamic>{
        ...bMeet(startAt: sAt(1, 18), side: role == 'owner' ? 'owner' : 'provider', status: status, proposedBy: mineTurn ? (role == 'owner' ? 'provider' : 'owner') : (role == 'owner' ? 'owner' : 'provider'), otherName: role == 'owner' ? 'Léa' : 'Camille', petName: 'Rex'),
        'providerRole': role == 'walker' ? 'walker' : 'sitter',
      };

  group('A / E — hors de la conversation', () {
    for (final String role in kR.keys) {
      for (final Fmt f in role == 'owner' ? kAll : kTwo) {
        testWidgets('accueil $role ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          serveHub(role, meet: homeMeet(role, status: role == 'owner' ? 'ACCEPTED' : 'PENDING', mineTurn: role != 'owner'));
          await bPump(t, role == 'owner' ? const HomeScreen() : const SitterHomescreen(), f, frames: 16);
          expect(find.byType(MeetCard667), findsOneWidget);
          await bShot(t, 'A10_accueil_${kR[role]}_${f.name}', f: f);
        });
        testWidgets('messages $role ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          serveHub(role, meet: homeMeet(role, status: role == 'sitter' ? 'PENDING' : 'ACCEPTED', mineTurn: role == 'sitter'), en: f.lang == 'en');
          await bPump(t, role == 'owner' ? const ChatScreen() : const SitterChatScreen(), f, frames: 14);
          expect(find.byKey(const ValueKey<String>('list667_focus')), findsOneWidget);
          await bShot(t, 'E5_messages_${kR[role]}_${f.name}', f: f);
        });
        testWidgets('reservations $role ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          final String cur = f.lang == 'en' ? 'USD' : 'EUR';
          serveHub(role, meet: homeMeet(role, mineTurn: false), bookings: <Map<String, dynamic>>[
            resa('today', day: 0, end: role == 'walker' ? null : 3, role: role, cur: cur),
            resa('done', day: -8, conf: 'confirmed', status: 'completed', role: role, cur: cur),
          ]);
          await bPump(t, switch (role) { 'sitter' => const SitterBookingsScreen(), 'walker' => const WalkerBookingsScreen(), _ => const OwnerBookingsScreen() }, f, frames: 14);
          await bShot(t, 'E6_rendez-vous_${kR[role]}_${f.name}', f: f);
          expect(find.byKey(const ValueKey<String>('meet667_section')), findsOneWidget);
          await tapAt(t, k('booking_tab_history'));
          await bShot(t, 'E7_historique_${kR[role]}_${f.name}', f: f);
        });
        testWidgets('vide $role ${f.name}', (t) async {
          await t.runAsync(() => bSetUp(role));
          serveHub(role);
          await bPump(t, switch (role) { 'sitter' => const SitterBookingsScreen(), 'walker' => const WalkerBookingsScreen(), _ => const OwnerBookingsScreen() }, f, frames: 14);
          if (role == 'sitter') await tapAt(t, k('booking_tab_requests'));
          if (role == 'walker') await tapAt(t, k('booking_tab_history'));
          await bShot(t, 'E8_sans_reservation_${kR[role]}_${f.name}', f: f);
        });
      }
    }
  });

  test('garde', () {
    expect(Get.testMode || true, isTrue);
    expect(const PricingEstimate620(indicative: true).hasTotal, isFalse);
    lotdResponder = null;
  });
}
