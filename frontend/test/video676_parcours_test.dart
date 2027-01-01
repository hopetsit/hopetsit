// 676 (PAM, lot V) — écrans de la vidéo montrée à Daniel : VRAIS widgets, faux serveur, UNE histoire
// (Camille propriétaire de Rex et Mia à Paris, Léa et Inès gardiennes, Paul promeneur). Aucune date en dur.
//   MEET667=<dossier> flutter test test/video676_parcours_test.dart
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/controllers/forgot_password_controller.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/models/owner_active_request.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/repositories/auth_repository.dart';
import 'package:hopetsit/repositories/sitter_repository.dart';
import 'package:hopetsit/repositories/user_repository.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/supply_city600.dart';
import 'package:hopetsit/services/propose_services_service.dart';
import 'package:hopetsit/utils/publish_draft600.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_email_screen.dart';
import 'package:hopetsit/views/auth/forgot_flow/forgot_password_otp_screen.dart';
import 'package:hopetsit/views/auth/forgot_flow/reset_password_screen.dart';
import 'package:hopetsit/views/booking/booking_agreement_screen.dart';
import 'package:hopetsit/views/friends/friends_screen.dart';
import 'package:hopetsit/views/meet667/meet_places667.dart';
import 'package:hopetsit/views/payment/airwallex_payment_screen.dart';
import 'package:hopetsit/views/payment/payment_result_screen.dart';
import 'package:hopetsit/views/pet_owner/booking/owner_bookings_screen.dart';
import 'package:hopetsit/views/pet_owner/home/home_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/my_posts_screen.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/publish_reservation_request_screen.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';
import 'package:hopetsit/views/profile/profile_screen.dart';
import 'package:hopetsit/views/profile/widgets/profile_hero.dart';
import 'package:hopetsit/views/service_provider/owner_profile_view_screen.dart';
import 'package:hopetsit/views/shared/photo_nudge644.dart';
import 'package:hopetsit/views/team_chat676/team_chat_store676.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart';
import 'package:hopetsit/widgets/stacked_navigation_wrapper.dart';

import 'lotd_harness.dart';
import 'maquette676l_bench.dart';
import 'maquette676m_harness.dart';
import 'meet667_bench.dart';
import 'meet667_serve.dart';

const Fmt v = Fmt('v', w: 375, h: 812);
const double net = 90, fee = 18, total = 108;
const int d0 = 0, d1 = 3; // la garde : d'aujourd'hui à dans 3 jours, la MÊME sur tous les écrans
const String msgLea = 'Bonjour Camille ! Je suis chez moi toute la journée, Rex ne sera jamais seul. J’ai un grand parc à deux pas.';
const String addr = '12 rue Jean Robert, 75016 Paris';

Finder k(String s) => find.byKey(ValueKey<String>(s));
Future<void> tapAt(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump(const Duration(milliseconds: 200));
  await t.tap(f);
  await bSettle(t, frames: 6);
}

Map<String, dynamic> pet(String id, String name, String cat, String breed, String photo) => <String, dynamic>{
      'id': id, '_id': id, 'petName': name, 'category': cat, 'breed': breed, 'age': '3', 'avatar': <String, dynamic>{'url': ph(photo)}};
List<Map<String, dynamic>> pets() => <Map<String, dynamic>>[pet('pet1', 'Rex', 'dog', 'Corgi', 'rex1'), pet('pet2', 'Mia', 'cat', 'Européen', 'mia1')];

/// La demande de Camille : garde de Rex, 90 € pour le gardien, 108 € au total.
Map<String, dynamic> post({Map<String, dynamic> over = const <String, dynamic>{}}) => <String, dynamic>{
      'id': kPostId, '_id': kPostId, 'postType': 'request', 'status': 'open', 'body': 'Garde de Rex', 'serviceTypes': <String>['pet_sitting'],
      'dateMode': 'exact', 'dayOnly': true, 'startDay': sDay(d0), 'endDay': sDay(d1),
      'startDate': '${sDay(d0)}T00:00:00.000Z', 'endDate': '${sDay(d1)}T00:00:00.000Z', 'serviceLocation': 'at_sitter',
      'budget': net, 'budgetCurrency': 'EUR', 'ownerPriceFixed': true,
      'images': const <dynamic>[], 'videos': const <dynamic>[], 'likes': const <dynamic>[], 'comments': const <dynamic>[],
      'location': <String, dynamic>{'city': 'Paris 16e', 'lat': 48.8637, 'lng': 2.2769},
      'createdAt': bIso(sNow.subtract(const Duration(minutes: 20))), 'updatedAt': bIso(sNow.subtract(const Duration(minutes: 20))),
      'owner': <String, dynamic>{'id': kPeerId, 'name': 'Camille Durand', 'email': '', 'avatar': <String, dynamic>{'url': ph('camille')}},
      'animalTypes': <String>['dog'], 'petIds': <String>['pet1'],
      'pets': <Map<String, dynamic>>[<String, dynamic>{...pet('pet1', 'Rex', 'dog', 'Corgi', 'rex1'), 'age': 3}],
      'reach0512': <String, dynamic>{'notified': 12, 'candidates': 2, 'pending': 2},
      ...over,
    };

Map<String, dynamic> cand(String id, String name, String photo, {String? msg, double km = 1.2, double rating = 0, int reviews = 0, String bio = ''}) {
  final Map<String, dynamic> a = bApplication(id: id, name: name, startDay: sDay(d0), endDay: sDay(d1), base: net, fee: fee, rate: 30, quantity: 3);
  a['sitter'] = <String, dynamic>{'id': id == kAppId ? kPeerId : 's-$id', 'name': name, 'avatar': <String, dynamic>{'url': ph(photo)}, 'currency': 'EUR',
    'rating': rating, 'reviewsCount': reviews, 'distanceKm655': km, 'city': 'Paris', 'bio': bio};
  a['createdAt'] = bIso(sNow.subtract(const Duration(minutes: 9)));
  if (msg != null) a['providerMessage'] = <String, dynamic>{'text': msg, 'at': bIso(sNow.subtract(const Duration(minutes: 8))), 'unread': true, 'conversationId': kConvId};
  return a;
}

List<Map<String, dynamic>> cands() => <Map<String, dynamic>>[
      cand(kAppId, 'Léa Bernard', 'lea', msg: msgLea, rating: 4.9, reviews: 12),
      cand('64b7f0a1c2d3e4f5a6b7c8aa', 'Inès Petit', 'ines', km: 2.4, bio: 'Je garde chiens et chats chez moi, avec un petit jardin.'),
    ];

Map<String, dynamic> resa(String role, {String conf = 'awaiting_start', String status = 'paid', String pay = 'paid', DateTime? started}) {
  final Map<String, dynamic> b = sBooking(kBookId, role: role, day: d0, end: d1, net: net, total: total, conf: conf, status: status, pay: pay, started: started);
  b['otherParty'] = <String, dynamic>{...b['otherParty'] as Map<String, dynamic>, 'avatar': ph(role == 'owner' ? 'lea' : 'camille')};
  b['owner'] = <String, dynamic>{'id': role == 'owner' ? 'u-test' : kPeerId, 'name': 'Camille Durand', 'avatar': ph('camille')};
  b['sitter'] = <String, dynamic>{'id': role == 'owner' ? kPeerId : 'u-test', 'name': 'Léa Bernard', 'avatar': ph('lea'), 'currency': 'EUR'};
  b['providerRole'] = 'sitter';
  b['petName'] = 'Rex';
  b['totalAmount'] = total;
  b['createdAt'] = b['updatedAt'] = bIso(sNow.subtract(const Duration(hours: 1)));
  (b['pricing'] as Map<String, dynamic>)['commissionRate'] = 0.2;
  return b;
}

/// Autres rendez-vous de la liste : Paul promène Rex.
Map<String, dynamic> resaPaul(int day, {bool done = false}) => <String, dynamic>{
      ...sBooking('paul$day', role: 'owner', day: day, net: 15, total: 18, conf: done ? 'confirmed' : 'awaiting_start', status: done ? 'completed' : 'paid'),
      'serviceType': 'dog_walking', 'duration': 60, 'serviceLocation': null,
      'otherParty': <String, dynamic>{'id': 'w-paul', 'name': 'Paul Martin', 'providerType': 'walker', 'avatar': ph('paul')},
    };

Map<String, dynamic> msg(String id, String body, bool mine, int min, {String type = 'text', Map<String, dynamic>? meta}) => <String, dynamic>{
      'id': id, 'senderId': mine ? 'u-test' : kPeerId, 'mine': mine, 'body': body, 'type': type, 'createdAt': bIso(sNow.subtract(Duration(minutes: min))),
      if (meta != null) 'metadata': meta,
      if (mine) 'deliveredAt': bIso(sNow.subtract(Duration(minutes: min))),
      if (mine && min > 2) 'readAt': bIso(sNow.subtract(Duration(minutes: min - 1))),
    };

/// LE serveur de démonstration, le même pour tous les écrans.
void serve(String role, {
  List<Map<String, dynamic>> apps = const <Map<String, dynamic>>[],
  List<Map<String, dynamic>> bookings = const <Map<String, dynamic>>[],
  List<Map<String, dynamic>>? posts,
  List<Map<String, dynamic>> messages = const <Map<String, dynamic>>[],
  String state = 'application_waiting_owner',
  Map<String, dynamic>? Function(http.Request)? more,
}) {
  final bool owner = role == 'owner';
  final Map<String, dynamic> ctx = bContext(state: state, owner: owner, amount: owner ? total : net, startDay: sDay(d0), endDay: sDay(d1), booking: state.startsWith('booking_'));
  final String me = owner ? 'Camille Durand' : 'Léa Bernard';
  final Map<String, dynamic> profile = <String, dynamic>{'id': 'u-test', '_id': 'u-test', 'name': me, 'email': owner ? 'camille@exemple.fr' : 'lea@exemple.fr', 'mobile': '+33600000000',
    'address': 'Paris 16e', 'city': 'Paris 16e', 'currency': 'EUR', 'avatar': <String, dynamic>{'url': ph(owner ? 'camille' : 'lea')}, 'dailyRate': 30, 'verified': true};
  final List<dynamic> near = <dynamic>[
    for (final (String id, String n, String p) in const <(String, String, String)>[('n1', 'Léa Bernard', 'lea'), ('n2', 'Inès Petit', 'ines')])
      <String, dynamic>{'id': id, 'name': n, 'city': 'Paris 16e', 'rating': 4.9, 'reviewsCount': 12, 'currency': 'EUR', 'dailyRate': 30, 'avatar': <String, dynamic>{'url': ph(p)}, 'location': <String, dynamic>{'city': 'Paris 16e', 'lat': 48.86, 'lng': 2.27}},
  ];
  lotdResponder = (http.Request r) {
    final Map<String, dynamic>? x = more?.call(r);
    if (x != null) return x;
    final String p = r.url.path;
    if (p.endsWith('/users/me/profile')) return <String, dynamic>{'profile': profile};
    if (p.endsWith('/users/me/roles')) return <String, dynamic>{'availableRoles': <String>['owner', 'sitter', 'walker'], 'roles': <String>['owner', 'sitter', 'walker']};
    if (p.endsWith('/sitters/u-test')) return <String, dynamic>{'sitter': profile};
    if (p.contains('/users/owners/')) {
      return <String, dynamic>{'owner': <String, dynamic>{'id': kPeerId, 'name': 'Camille D.', 'avatar': ph('camille'), 'city': 'Paris 16e',
        'bio': 'Je vis avec Rex et Mia près du bois de Boulogne. On marche beaucoup !', 'createdAt': DateTime(sNow.year - 1, 3, 15, 12).toUtc().toIso8601String(), 'pets': pets()}};
    }
    if (p.endsWith('/pre-meet667/status')) return <String, dynamic>{'enabled': true};
    if (p.endsWith('/pre-meet667/mine')) return <String, dynamic>{'enabled': true, 'items': <dynamic>[]};
    if (p.contains('/pre-meet667/conversation/')) return <String, dynamic>{'enabled': true, 'side': owner ? 'owner' : 'provider', 'canPropose': !state.startsWith('booking_'), 'tz': 'Europe/Paris', 'meet': null, 'context': ctx};
    if (p.endsWith('/conversations/list')) {
      return <String, dynamic>{'conversations': <dynamic>[<String, dynamic>{'id': kConvId,
        'otherParty': <String, dynamic>{'id': kPeerId, 'name': owner ? 'Léa Bernard' : 'Camille Durand', 'role': owner ? 'sitter' : 'owner', 'avatar': ph(owner ? 'lea' : 'camille')},
        'lastMessage': 'Bonjour', 'lastMessageTime': bIso(sNow), 'unreadCount': 0, 'isOnline': true}]};
    }
    if (p.endsWith('/context0812')) return <String, dynamic>{'conversationId': kConvId, 'context': ctx};
    if (p.contains('/messages')) return <String, dynamic>{'messages': messages};
    if (p.contains('/presence')) return <String, dynamic>{'isOnline': true, 'online': true};
    if (p.endsWith('/applications/my')) return <String, dynamic>{'applications': apps};
    if (p.endsWith('/bookings/my')) return <String, dynamic>{'bookings': bookings};
    if (p.contains('/bookings/') && bookings.isNotEmpty && r.method == 'GET' && p.endsWith(kBookId)) return <String, dynamic>{'booking': bookings.first};
    if (p.endsWith('/price-summary')) {
      return <String, dynamic>{'bookingId': kBookId, 'currency': 'EUR', 'total': total, 'commission': fee, 'commissionRate': 0.2, 'commissionPct': 20, 'agreed': net, 'netPayout': net,
        'consistent': true, 'status': 'agreed', 'paymentStatus': 'pending', 'viewer': 'owner'};
    }
    if (p.endsWith('/pets/me') || p.contains('/pets')) return <String, dynamic>{'pets': pets()};
    if (p.endsWith('/supply/city')) return <String, dynamic>{'sitters': 18, 'walkers': 9, 'total': 27};
    if (p.endsWith('/sitters/nearby') || p.endsWith('/sitters')) return <String, dynamic>{'sitters': near};
    if (p.endsWith('/walkers/nearby') || p.endsWith('/walkers')) {
      return <String, dynamic>{'walkers': <dynamic>[<String, dynamic>{'id': 'w-paul', 'name': 'Paul Martin', 'city': 'Paris 16e', 'rating': 4.8, 'reviewsCount': 9, 'currency': 'EUR', 'avatar': <String, dynamic>{'url': ph('paul')}, 'location': <String, dynamic>{'city': 'Paris 16e', 'lat': 48.86, 'lng': 2.27}}]};
    }
    if (p.endsWith('/posts/requests')) return <String, dynamic>{'posts': posts ?? <dynamic>[]};
    if (p.endsWith('/posts/media')) return <String, dynamic>{'posts': <dynamic>[]};
    if (p.endsWith('/posts/my') || p.endsWith('/posts')) {
      return <String, dynamic>{'posts': posts ?? <dynamic>[],
        if (posts != null) 'reachSummary655': <String, dynamic>{'requests': posts.length, 'notified': 12, 'candidates': apps.length, 'pending': apps.length, 'latestPostId': kPostId}};
    }
    return bEmpty;
  };
}

Future<void> who(WidgetTester t, String role) async {
  await t.runAsync(() => bSetUp(role));
  final bool owner = role == 'owner';
  await Get.find<GetStorage>().write(StorageKeys.userProfile, <String, dynamic>{
    'id': 'u-test', '_id': 'u-test', 'name': owner ? 'Camille Durand' : 'Léa Bernard', 'email': owner ? 'camille@exemple.fr' : 'lea@exemple.fr', 'role': role,
    'city': 'Paris 16e', 'postalCode': '75016', 'mobile': '+33600000000', 'address': 'Paris 16e', 'avatar': ph(owner ? 'camille' : 'lea'),
    'location': <String, dynamic>{'city': 'Paris 16e', 'country': 'France', 'lat': 48.8600, 'lng': 2.2700},
  });
  final AuthController a = Get.find<AuthController>();
  a.userRole.value = role;
  a.availableRoles.assignAll(<String>['owner', 'sitter', 'walker']);
}

Widget nav(Widget home, {int tab = 0}) =>
    StackedNavigationWrapper(screens: <Widget>[for (int i = 0; i < 5; i++) if (i == tab) home else const SizedBox.expand()]);
Future<void> end(WidgetTester t) async {
  await t.pumpWidget(const SizedBox.shrink());
  await t.pump(const Duration(seconds: 31));
}

Future<void> scroll(WidgetTester t, double dy) async {
  await t.dragFrom(const Offset(187, 420), Offset(0, -dy));
  await bSettle(t, frames: 6);
}

void scene(String name, Future<void> Function(WidgetTester t) body) => testWidgets(name, (t) async {
      await body(t);
      await end(t);
    });

Map<String, dynamic> homeMeet({required bool owner, String status = 'PENDING'}) {
  final bool shown = status == 'ACCEPTED';
  return <String, dynamic>{
    ...bMeet(startAt: sAt(1, 18), side: owner ? 'owner' : 'provider', status: status, place: shown ? 'Chez Camille · $addr' : 'Chez Camille', lat: null, lng: null),
    'placeKind': 'home', 'homeAddress': owner || shown ? addr : '',
    if (shown) 'homeLat676': 48.8637, if (shown) 'homeLng676': 2.2769,
  };
}

Future<void> sheetCands(WidgetTester t) async {
  await who(t, 'owner');
  serve('owner', apps: cands(), posts: <Map<String, dynamic>>[post()]);
  await bPump(t, Builder(builder: (c) => Scaffold(body: TextButton(key: const Key('go'), onPressed: () => PostCandidatesSheet.show(context: c, postId: kPostId), child: const Text('')))), v);
  await t.tap(find.byKey(const Key('go')), warnIfMissed: false);
  await bSettle(t, frames: 12);
}

void main() {
  setUpAll(bSetUpAll);
  setUp(() {
    funnelSink654 = (_, __) {};
    resetSupplyCache600();
    clearPublishDraft600();
    TeamChat676.reset();
    PhotoNudge644.resetForTest();
    PhotoNudge644.enabled = false;
    MeetPlaces667.originOverride = (_) async => (lat: 48.8637, lng: 2.2769);
    MeetPlaces667.nearbyOverride = (_) async => const <MeetPlace667>[MeetPlace667(label: 'Jardin du Ranelagh', lat: 48.858, lng: 2.269, category: 'park', km: 0.9)];
  });
  tearDown(() async {
    funnelSink654 = null;
    MeetPlaces667.originOverride = null;
    MeetPlaces667.nearbyOverride = null;
    TeamChat676.reset();
    await bTearDown();
  });

  // ── 1. Ouverture ──
  scene('01_accueil', (t) async {
    await who(t, 'owner');
    serve('owner');
    await bPump(t, nav(const HomeScreen()), v, frames: 34);
    await bShot(t, '01_accueil', f: v);
  });

  // ── 2. Publier une demande ──
  Future<void> publish(WidgetTester t) async {
    await who(t, 'owner');
    serve('owner');
    await bPumpPushed(t, const PublishReservationRequestScreen(initialServiceType: 'pet_sitting'), v, frames: 14);
  }

  scene('02_publier', (t) async {
    await publish(t);
    await bShot(t, '02_publier_a', f: v);
    await lTap(t, lKey('dem661_pet_pet1'));
    lCtrl.startDate.value = sAt(d0, 0);
    lCtrl.endDate.value = sAt(d1, 0);
    lCtrl.onDatesChanged();
    await bSettle(t, frames: 3);
    await t.ensureVisible(lKey('budget587_field'));
    await t.enterText(lKey('budget587_field'), '90');
    FocusManager.instance.primaryFocus?.unfocus();
    await bSettle(t, frames: 4);
    await lTop(t);
    await bShot(t, '02_publier_b', f: v);
    await scroll(t, 430);
    await bShot(t, '02_publier_c', f: v);
    await scroll(t, 420);
    await bShot(t, '02_publier_d', f: v);
    await scroll(t, 700);
    await bShot(t, '02_publier_e', f: v);
  });
  scene('03_en_ligne', (t) async {
    await who(t, 'owner');
    serve('owner', posts: <Map<String, dynamic>>[post(over: <String, dynamic>{'reach0512': <String, dynamic>{'notified': 12, 'candidates': 0, 'pending': 0}})]);
    await bPump(t, nav(const HomeScreen()), v, frames: 34);
    await scroll(t, 330);
    await bShot(t, '03_en_ligne', f: v);
  });

  // ── 3. Côté gardien ──
  scene('04_gardien', (t) async {
    await who(t, 'sitter');
    serve('sitter', posts: <Map<String, dynamic>>[post()]);
    await bPump(t, nav(const SitterHomescreen()), v, frames: 34);
    await bShot(t, '04_gardien_a', f: v);
    final Finder open = k('short655_open_$kPostId');
    await scroll(t, 470);
    await bShot(t, '04_gardien_b', f: v);
    await t.tap(open, warnIfMissed: false);
    await bSettle(t, frames: 10);
    await bShot(t, '04_gardien_c', f: v);
    await t.ensureVisible(find.text('Postuler').last);
    await bSettle(t, frames: 2);
    await t.tap(find.text('Postuler').last);
    await bSettle(t, frames: 8);
    await bShot(t, '04_gardien_d', f: v);
  });
  scene('05_fiche_proprio', (t) async {
    await who(t, 'sitter');
    serve('sitter', posts: <Map<String, dynamic>>[post()]);
    await bPumpPushed(t, OwnerProfileViewScreen(ownerId: kPeerId, ownerName: 'Camille D.', proposer: (_, __) async => OwnerRequestApplyState.sent,
      requestsLoader: (_) async => <OwnerActiveRequest>[OwnerActiveRequest(id: kPostId, ownerId: kPeerId, serviceTypes: const <String>['pet_sitting'], startDate: sAt(d0, 0), endDate: sAt(d1, 0),
          city: 'Paris 16e', distanceKm: 1, budget: 90, currency: 'EUR', petIds: const <String>['pet1'], pets: const <OwnerActiveRequestPet>[OwnerActiveRequestPet(id: 'pet1', name: 'Rex', category: 'dog')])]), v, frames: 14);
    await bShot(t, '05_fiche_a', f: v);
    await t.drag(k('profile670_scroll'), const Offset(0, -520));
    await bSettle(t, frames: 4);
    await bShot(t, '05_fiche_b', f: v);
  });
  scene('06_message_gardien', (t) async {
    await who(t, 'sitter');
    serve('sitter', messages: <Map<String, dynamic>>[msg('m1', msgLea, true, 1)],
        apps: <Map<String, dynamic>>[<String, dynamic>{...sProviderApps().first, 'serviceDay': sDay(d0), 'endDay': sDay(d1), 'startDate': '${sDay(d0)}T00:00:00.000Z', 'endDate': '${sDay(d1)}T00:00:00.000Z',
          'pricing': <String, dynamic>{'totalPrice': total, 'netPayout': net, 'commissionRate': 0.2, 'currency': 'EUR'}}]);
    await bPump(t, sChat(false), v, frames: 18);
    await bShot(t, '06_message_gardien', f: v);
  });

  // ── 4. Côté propriétaire ──
  scene('07_accueil_candidats', (t) async {
    await who(t, 'owner');
    serve('owner', apps: cands(), posts: <Map<String, dynamic>>[post()]);
    await bPump(t, nav(const HomeScreen()), v, frames: 34);
    await bShot(t, '07_accueil_candidats', f: v);
  });
  scene('08_candidats', (t) async {
    await sheetCands(t);
    await bShot(t, '08_candidats', f: v);
    await t.tap(find.byKey(const Key('cand661_choose_$kAppId')));
    await bSettle(t, frames: 12);
    await bShot(t, '08_choisir', f: v);
  });
  final List<Map<String, dynamic>> talk = <Map<String, dynamic>>[
    msg('m1', msgLea, false, 8),
    msg('m2', 'Merci Léa ! Rex adore courir. Tu peux l’accueillir dès aujourd’hui ?', true, 6),
    msg('m3', 'Oui, avec plaisir ! Je t’attends.', false, 4),
  ];
  scene('09_conversation', (t) async {
    await who(t, 'owner');
    serve('owner', apps: cands(), posts: <Map<String, dynamic>>[post()], messages: talk);
    await bPump(t, sChat(true), v, frames: 18);
    await bShot(t, '09_conversation', f: v);
    await t.tap(find.byKey(const Key('chat667_chevron')));
    await bSettle(t, frames: 6);
    await bShot(t, '09_conversation_b', f: v);
  });
  scene('10_paiement', (t) async {
    await who(t, 'owner');
    serve('owner');
    final Map<String, dynamic> b = resa('owner', status: 'agreed', pay: 'pending', conf: 'none');
    await bPumpPushed(t, AirwallexPaymentScreen(booking: BookingModel.fromJson(b), totalAmount: total, currency: 'EUR', providerType: 'sitter'), v);
    await bShot(t, '10_paiement_a', f: v);
    await scroll(t, 420);
    await bShot(t, '10_paiement_b', f: v);
  });
  scene('11_paye', (t) async {
    await who(t, 'owner');
    serve('owner');
    await bPumpPushed(t, PaymentResultScreen(isSuccess: true, amount: total, currency: 'EUR', transactionId: 'DEMO', booking: BookingModel.fromJson(resa('owner'))), v);
    await bShot(t, '11_paye', f: v);
  });

  // ── 5. Réservations ──
  scene('12_reservations', (t) async {
    await who(t, 'owner');
    serve('owner', bookings: <Map<String, dynamic>>[resa('owner'), resaPaul(9)]);
    await bPump(t, nav(const OwnerBookingsScreen(), tab: 3), v, frames: 18);
    await tapAt(t, k('paw_tab_3'));
    await bShot(t, '12_reservations_a', f: v);
    final Finder a = k('bh0812_action_$kBookId');
    await tapAt(t, a);
    await bShot(t, '12_reservations_code', f: v);
  });
  scene('13_fiche_resa', (t) async {
    await who(t, 'owner');
    final Map<String, dynamic> b = <String, dynamic>{...resa('owner'), 'meeting661': <String, dynamic>{'placeLabel': 'provider_home', 'whose': 'provider', 'address': '8 rue de Passy, 75016 Paris', 'ownerFirstName': 'Camille', 'providerFirstName': 'Léa'}};
    serve('owner', bookings: <Map<String, dynamic>>[b]);
    await bPumpPushed(t, BookingAgreementScreen(booking: BookingModel.fromJson(b)), v, frames: 14);
    await bShot(t, '13_fiche_resa_a', f: v);
    await scroll(t, 430);
    await bShot(t, '13_fiche_resa_b', f: v);
  });
  scene('14_accueil_code', (t) async {
    await who(t, 'owner');
    serve('owner', bookings: <Map<String, dynamic>>[resa('owner')]);
    await bPump(t, nav(const HomeScreen()), v, frames: 34);
    await bShot(t, '14_accueil_code', f: v);
    await t.tap(k('send672_button'));
    await bSettle(t, frames: 6);
    await bShot(t, '14_envoyer_code', f: v);
  });
  scene('15_carte_code', (t) async {
    await who(t, 'sitter');
    serve('sitter', state: 'booking_paid', bookings: <Map<String, dynamic>>[resa('sitter')], messages: <Map<String, dynamic>>[
      msg('m3', 'Oui, avec plaisir ! Je t’attends.', true, 50),
      msg('m4', 'On est devant chez toi !', false, 2),
      msg('m5', '', false, 1, type: 'handover_code', meta: <String, dynamic>{'kind': 'handover_code_672', 'bookingId': kBookId, 'step': 'pickup', 'code': '5228', 'status': 'active', 'providerName': 'Léa', 'petName': 'Rex', 'providerRole': 'sitter'}),
    ]);
    await t.runAsync(() => bBookings('sitter'));
    await bPump(t, sChat(false), v, frames: 18);
    await bShot(t, '15_carte_code', f: v);
  });

  // ── 6. Profils ──
  scene('16_profil', (t) async {
    await who(t, 'owner');
    serve('owner');
    await bPump(t, nav(const ProfileScreen(), tab: 4), v, frames: 18);
    await tapAt(t, k('paw_tab_4'));
    await bShot(t, '16_profil', f: v);
    unawaited(showMyProfiles667(t.element(find.byType(ProfileScreen))));
    await bSettle(t, frames: 8);
    await bShot(t, '17_mes_profils', f: v);
  });

  // ── Nouveautés ──
  Future<void> meetChat(WidgetTester t, bool owner, {Map<String, dynamic>? meet}) async {
    await who(t, owner ? 'owner' : 'sitter');
    sServe(owner: owner, meet: meet, amount: owner ? total : net, text: owner ? 'On peut se voir avec Rex avant la garde ?' : 'Bonjour Léa, on se voit avant la garde ?');
    await bPump(t, sChat(owner), v, frames: 18);
  }

  scene('18_chez_moi', (t) async {
    await meetChat(t, true);
    await sOrganize(t);
    await tapAt(t, k('meet676_home'));
    await t.enterText(k('meet676_address_field'), addr);
    FocusManager.instance.primaryFocus?.unfocus();
    await t.ensureVisible(k('meet676_home_safe'));
    await bSettle(t, frames: 4);
    await bShot(t, '18_chez_moi', f: v);
  });
  scene('19_avant_accord', (t) async {
    await meetChat(t, false, meet: homeMeet(owner: false));
    await t.ensureVisible(k('meet667_accept'));
    await bSettle(t, frames: 3);
    await bShot(t, '19_avant_accord', f: v);
  });
  scene('20_apres_accord', (t) async {
    await meetChat(t, false, meet: homeMeet(owner: false, status: 'ACCEPTED'));
    await t.ensureVisible(k('meet667_route'));
    await bSettle(t, frames: 3);
    await bShot(t, '20_apres_accord', f: v);
  });
  for (final (String n, String field) in const <(String, String)>[('21_cherches_toujours', 'silentAsked2712At'), ('22_remettre_en_ligne', 'silentMasked2712At')]) {
    scene(n, (t) async {
      await who(t, 'owner');
      serve('owner', posts: <Map<String, dynamic>>[post(over: <String, dynamic>{
        field: bIso(sNow.subtract(const Duration(hours: 5))), 'startDay': sDay(7), 'endDay': sDay(10), 'startDate': '${sDay(7)}T00:00:00.000Z', 'endDate': '${sDay(10)}T00:00:00.000Z',
        'createdAt': bIso(sNow.subtract(const Duration(days: 4))), 'owner': <String, dynamic>{'id': 'u-test', 'name': 'Camille Durand', 'email': 'camille@exemple.fr', 'avatar': <String, dynamic>{'url': ph('camille')}},
      })]);
      await bPumpPushed(t, const MyPostsScreen(), v, frames: 14);
      await bShot(t, n, f: v);
    });
  }

  /// Les amis de Camille : mêmes prénoms que le reste de l'histoire.
  dynamic noms(dynamic x) {
    const Map<String, String> m = <String, String>{'Camille L.': 'Inès Petit', 'Hugo R.': 'Nora Petit', 'Paul M.': 'Paul Martin', 'Léa Martin': 'Léa Bernard', 'Inès B.': 'Inès Petit', 'Julie R.': 'Camille Durand', 'Camille D.': 'Léa B.'};
    const Map<String, String> f = <String, String>{'Inès Petit': 'ines', 'Nora Petit': 'chloe', 'Paul Martin': 'paul', 'Léa Bernard': 'lea', 'Camille Durand': 'camille'};
    if (x is List) return x.map(noms).toList();
    if (x is Map) {
      final Map<String, dynamic> o = <String, dynamic>{for (final MapEntry<dynamic, dynamic> e in x.entries) '${e.key}': noms(e.value)};
      final String? n = f['${o['name'] ?? ''}'];
      if (n != null && o.containsKey('avatar')) o['avatar'] = ph(n);
      if (o['name'] == 'Inès Petit' && o['role'] == 'owner') o['role'] = 'sitter';
      return o;
    }
    return x is String ? (m[x] ?? x) : x;
  }

  for (final (String n, int i) in const <(String, int)>[('23_amis', 0), ('24_famille', 3)]) {
    scene(n, (t) async {
      await who(t, 'owner');
      serve('owner', more: (r) {
        final Map<String, dynamic>? a = friends676(r);
        return a == null ? null : noms(a) as Map<String, dynamic>;
      });
      await bPumpPushed(t, FriendsScreen(initialIndex: i), v, frames: 16);
      await bShot(t, n, f: v);
    });
  }
  scene('25_portefeuille', (t) async {
    await who(t, 'sitter');
    serve('sitter', more: (r) {
      final Map<String, dynamic>? a = wallet676(r, balance: net, escrow: net);
      if (a == null) return null;
      dynamic garde(dynamic x) => x is List
          ? x.map(garde).toList()
          : x is Map
              ? <String, dynamic>{for (final MapEntry<dynamic, dynamic> e in x.entries) '${e.key}': e.value == 'dog_walking' ? 'pet_sitting' : (e.key == 'amount' || e.key == 'netPayout' || e.key == 'basePrice') && e.value == 24 ? net : garde(e.value)}
              : x;
      return noms(garde(a)) as Map<String, dynamic>;
    });
    await bPumpPushed(t, const WalletScreen(), v, frames: 16);
    await bShot(t, '25_portefeuille_a', f: v);
    await t.tap(find.text('Retirer').first);
    await bSettle(t, frames: 8);
    await bShot(t, '25_portefeuille_b', f: v);
  });
  scene('26_mot_de_passe', (t) async {
    await who(t, 'owner');
    serve('owner');
    await bPumpPushed(t, const ForgotPasswordEmailScreen(), v);
    final ForgotPasswordController c = Get.find<ForgotPasswordController>();
    await t.enterText(find.byType(EditableText).first, 'camille@exemple.fr');
    FocusManager.instance.primaryFocus?.unfocus();
    await bSettle(t, frames: 4);
    await bShot(t, '26_mot_de_passe_a', f: v);
    c.currentEmail.value = 'camille@exemple.fr';
    unawaited(Get.to<void>(() => const ForgotPasswordOtpScreen(), transition: Transition.noTransition));
    await bSettle(t, frames: 6);
    c.otpController.text = '482915';
    await bSettle(t, frames: 4);
    await bShot(t, '26_mot_de_passe_b', f: v);
    unawaited(Get.to<void>(() => const ResetPasswordScreen(), transition: Transition.noTransition));
    await bSettle(t, frames: 6);
    await bShot(t, '26_mot_de_passe_c', f: v);
  });

  // Le VRAI chemin : le serveur répond SESSION_REVOKED, l'app revient à la connexion et le dit (banc de secu676_test).
  scene('27_deconnecte', (t) async {
    await who(t, 'owner');
    serve('owner');
    await t.runAsync(() async {
      ApiClient.resetRevoked676();
      final GetStorage box = GetStorage();
      await SecureTokenStore.instance.writeToken('ancien');
      await box.write(StorageKeys.authToken, 'ancien');
      final http.Client inner = lotdFakeHttp();
      final ApiClient api = ApiClient(storage: box, httpClient: MockClient((http.Request q) async {
        final http.Response a = await http.Response.fromStream(await inner.send(http.Request(q.method, q.url)..headers.addAll(q.headers)..bodyBytes = q.bodyBytes));
        return http.Response.bytes(a.bodyBytes, a.statusCode, headers: a.headers, request: q);
      }));
      await Get.delete<AuthController>(force: true);
      await Get.delete<ApiClient>(force: true);
      await Get.delete<AuthRepository>(force: true);
      await Get.delete<SitterRepository>(force: true);
      await Get.delete<UserRepository>(force: true);
      Get.put<ApiClient>(api, permanent: true);
      Get.put<AuthRepository>(AuthRepository(api), permanent: true);
      Get.put<SitterRepository>(SitterRepository(api), permanent: true);
      Get.put<UserRepository>(UserRepository(api), permanent: true);
      Get.put<AuthController>(AuthController(Get.find<AuthRepository>(), box, Get.find<UserRepository>()), permanent: true);
      await Future<void>.delayed(const Duration(milliseconds: 120));
    });
    await bPump(t, const Scaffold(body: SizedBox()), v, frames: 4);
    lotdResponder = (_) => <String, dynamic>{'__status': 401, 'error': 'x', 'code': 'SESSION_REVOKED'};
    await t.runAsync(() async {
      try {
        await Get.find<ApiClient>().get('/essai676', requiresAuth: true);
      } catch (_) {}
      await Future<void>.delayed(const Duration(milliseconds: 300));
    });
    for (int i = 0; i < 12; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
      await t.pump(const Duration(milliseconds: 250));
    }
    expect(find.text('Cet appareil a été déconnecté'), findsOneWidget);
    await bShot(t, '27_deconnecte', f: v);
    ApiClient.resetRevoked676();
  });
}
