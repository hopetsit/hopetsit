// 676 (lot L, PAM) — données communes des essais « maquettes Publier et
// Paiement ». Aucune date en dur : tout part d'aujourd'hui.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;

import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/models/booking_model.dart';

import 'meet667_bench.dart';
import 'zoe676i_dates.dart';

const String lBookingId = '6a1f0c2b9d8e7f6a5b4c3d2e';

Map<String, dynamic> lPet(String id, String name, String cat, String photo, {String breed = '', String age = ''}) =>
    <String, dynamic>{
      'id': id, '_id': id, 'petName': name, 'category': cat, 'breed': breed, 'age': age,
      if (photo.isNotEmpty) 'avatar': <String, dynamic>{'url': photo},
    };

/// Une réservation acceptée, à payer : 24,00 + 6,00 = 30,00 € (les montants de
/// la maquette ; le serveur les donne, l'écran ne calcule rien).
BookingModel lBooking({String service = 'dog_walking', Map<String, dynamic> extra = const <String, dynamic>{}}) {
  final DateTime d = aVenir676i(jours: 3);
  final bool walk = service == 'dog_walking';
  return BookingModel.fromJson(<String, dynamic>{
    'id': lBookingId, '_id': lBookingId,
    'date': '${jour676i(d)}T00:00:00.000Z', 'serviceDay': jour676i(d), 'dayOnly': true,
    'serviceType': service, 'duration': walk ? 60 : null,
    'owner': {'id': 'o1', 'name': 'Julie Martin'},
    (walk ? 'walker' : 'sitter'): {'id': 'w1', 'name': 'Paul Mercier', 'currency': 'EUR'},
    'petName': 'Rex',
    'pets': <dynamic>[lPet('pet1', 'Rex', 'dog', ph('rex1'))],
    'pricing': {'basePrice': 24, 'commission': 6, 'platformFee': 6, 'totalPrice': 30, 'netPayout': 24, 'currency': 'EUR', 'commissionRate': 0.25},
    'createdAt': DateTime.now().toUtc().toIso8601String(),
    'status': 'agreed', 'paymentStatus': 'pending', 'timeSlot': '10:00',
    ...extra,
  });
}

/// Le serveur fictif des deux écrans.
Map<String, dynamic> lServe(http.Request r, {num? budget, String paymentStatus = 'pending', num total = 30}) {
  final String p = r.url.path;
  if (p.endsWith('/price-summary')) {
    return <String, dynamic>{
      'bookingId': lBookingId, 'currency': 'EUR', 'total': total, 'commission': total - 24, 'commissionRate': 0.25,
      'commissionPct': 25, 'agreed': 24, 'netPayout': 24, 'consistent': true, 'budget': budget,
      if (budget != null) 'budgetCurrency': 'EUR',
      if (budget != null) 'budgetGap': 24 - budget,
      'status': 'agreed', 'paymentStatus': paymentStatus, 'viewer': 'owner',
    };
  }
  if (r.method == 'GET' && p.contains('/pets')) {
    return <String, dynamic>{
      'pets': <dynamic>[
        lPet('pet1', 'Rex', 'dog', ph('rex1'), breed: 'Beagle', age: '3'),
        lPet('pet2', 'Mia', 'cat', ''),
      ],
    };
  }
  return bEmpty;
}

Finder lKey(String k) => find.byKey(Key(k), skipOffstage: false);

Future<void> lTap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await bSettle(t, frames: 1);
  await t.tap(f);
  await bSettle(t, frames: 2);
}

PublishReservationRequestController get lCtrl => Get.find<PublishReservationRequestController>();

/// Rex, promenade, dans deux jours à 10 h, 1 heure : il reste le prix.
Future<void> lFillWalk(WidgetTester t) async {
  await lTap(t, lKey('dem661_pet_pet1'));
  await lFillWalkDates(t);
}

Future<void> lFillWalkDates(WidgetTester t) async {
  final DateTime d = aVenir676i(jours: 2);
  lCtrl.startDate.value = DateTime(d.year, d.month, d.day);
  lCtrl.onDatesChanged();
  lCtrl.setWalkTime663(const TimeOfDay(hour: 10, minute: 0));
  lCtrl.selectDuration('60');
  await bSettle(t, frames: 2);
}

/// Rex, garde de trois jours, 100 € : tout est prêt.
Future<void> lFillSitting(WidgetTester t) async {
  await lTap(t, lKey('dem661_pet_pet1'));
  final DateTime d = aVenir676i(jours: 2);
  lCtrl.startDate.value = DateTime(d.year, d.month, d.day);
  lCtrl.endDate.value = DateTime(d.year, d.month, d.day + 2);
  lCtrl.onDatesChanged();
  await bSettle(t, frames: 2);
  await lTap(t, lKey('pub662_price_100'));
  FocusManager.instance.primaryFocus?.unfocus();
  await bSettle(t, frames: 2);
}

/// Revenir en haut du formulaire.
Future<void> lTop(WidgetTester t) async {
  final ScrollableState st = t.state<ScrollableState>(find.byType(Scrollable).first);
  st.position.jumpTo(0);
  await bSettle(t, frames: 2);
}
