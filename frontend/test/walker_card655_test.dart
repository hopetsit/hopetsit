// 655 (PAM, retouche BOB) — la carte de réservation du PROMENEUR affiche ce
// qu'il touche (net) et « Voir les détails ». Réponse réelle du banc 655
// (GET /bookings/my, promeneur) : le serveur ne donne pas totalAmount au
// prestataire, seulement pricing.netPayout → la ligne « Tu touches » doit
// quand même s'afficher (elle manquait sur le simulateur).
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/views/pet_sitter/booking/sitter_bookings_screen.dart';
import 'package:hopetsit/views/pet_walker/booking/walker_bookings_screen.dart';

import 'lotd_harness.dart';
import 'zoe676i_dates.dart';

/// Réponse du banc telle quelle (05/12/2026) ; [_banc] met la promenade À VENIR.
const String _bancBrut = r'''{"bookings": [{"id": "6b1461e4f803b571fe99c2a2", "status": "agreed", "paymentStatus": "pending", "confirmationStatus": "none", "serviceStartedAt": null, "serviceEndedAt": null, "autoReleaseAt": null, "handoverCode": null, "pickupProofUrl": null, "returnProofUrl": null, "pets": [{"id": "6b145f63f803b571fe99b3c6", "petName": "Rex", "breed": "", "category": "dog", "weight": "", "height": "", "colour": "", "vaccination": "", "medicationAllergies": "", "avatar": {"url": "", "publicId": ""}}], "petIds": ["6b145f63f803b571fe99b3c6"], "description": "", "date": "2026-12-27T00:00:00.000Z", "serviceDay": "2026-12-27", "endDay": "2026-12-27", "dayOnly": true, "startDate": "2026-12-27T00:00:00.000Z", "endDate": "2026-12-27T00:00:00.000Z", "canSelfCancel": false, "hoursUntilStart": 509, "timeSlot": "All Day", "serviceType": "dog_walking", "houseSittingVenue": null, "duration": 60, "otherParty": {"id": "6b145f60f803b571fe99b31f", "name": "Camille Durand", "email": "", "avatar": "", "phone": "", "rating": 0, "reviewsCount": 0, "location": "Zone test"}, "pricing": {"basePrice": 18, "pricingTier": "walk", "appliedRate": 18, "totalHours": 0, "totalDays": 1, "totalPrice": 21.6, "platformFee": 3.6, "netPayout": 18, "currency": "EUR"}, "canPay": false, "canCancel": false, "cancellationStatus": {"ownerConfirmed": false, "sitterConfirmed": false, "bothConfirmed": false}, "createdAt": "2026-12-05T19:11:32.888Z", "updatedAt": "2026-12-05T19:11:32.888Z", "handover": {"pickupReminderAt": null, "pickupOverdueAt": null, "pickupProviderAt": null, "pickupOwnerConfirmedAt": null, "pickupAutoConfirmedAt": null, "returnReminderAt": null, "returnProviderAt": null, "returnOwnerConfirmedAt": null, "returnAutoConfirmedAt": null, "pickupLat": null, "pickupLng": null, "returnLat": null, "returnLng": null, "stillActiveNoticeAt": null}, "timeline": [{"step": "planned", "at": "2026-12-27T00:00:00.000Z", "by": "system"}], "payoutStatus": "pending", "ownerConfirmedAt": null, "payLater2211View": {"enabled": true, "canReserve": false, "status": "waiting", "deadline": "2026-12-07T19:11:32.886Z", "at": "2026-12-05T19:11:32.886Z", "holdHours": null}}], "statusCounts": {"all": 1, "pending": 0, "agreed": 1, "paid": 0, "failed": 0, "cancelled": 0, "refunded": 0}, "count": 1}''';

/// 676 (lot I) — la promenade du 27/12/2026 est passée : la carte part dans l'historique.
/// Mêmes champs, mêmes valeurs, seul le jour suit le calendrier (à 22 jours, comme le 05/12).
final String _banc = _bancBrut.replaceAll('2026-12-27', jour676i(aVenir676i(jours: 22)));

void main() {
  setUpAll(() => initializeDateFormatting('fr_FR'));
  group('promeneur', () {
  setUp(() => lotdSetUp(role: 'walker'));

  testWidgets('promeneur : « Tu touches 18,00 € net » + Voir les détails', (tester) async {
    lotdResponder = (req) => req.url.path.endsWith('/bookings/my')
        ? jsonDecode(_banc) as Map<String, dynamic>
        : <String, dynamic>{};
    lotdPhone(tester);
    await tester.pumpWidget(lotdApp(const WalkerBookingsScreen()));
    await lotdSettle(tester, frames: 8);
    // 664 — pas encore payée : dans « Demandes », plus dans la vue ouverte.
    await tester.tap(find.byKey(const ValueKey<String>('booking_tab_requests')));
    await lotdSettle(tester, frames: 4);
    expect(tester.takeException(), isNull);
    expect(find.textContaining('18,00'), findsWidgets);
    expect(find.byWidgetPredicate((w) => w.key is ValueKey<String> &&
        (w.key as ValueKey<String>).value.startsWith('bk655_details_')), findsOneWidget);
    // 655 (lot 5) — « payer plus tard » : l'échéance du propriétaire.
    expect(find.textContaining('Paiement attendu avant le'), findsOneWidget);
    expect(find.textContaining('À payer'), findsNothing);
  });
  });

  group('gardien', () {
  setUp(() => lotdSetUp(role: 'sitter'));

  testWidgets('gardien : « Paiement attendu avant le … » sur la carte (banc, réservation de Zoé)', (tester) async {
    final String sitterJson = _banc
        .replaceAll('"dog_walking"', '"house_sitting"')
        .replaceAll('"dayOnly": true', '"dayOnly": false');
    lotdResponder = (req) => req.url.path.endsWith('/bookings/my')
        ? jsonDecode(sitterJson) as Map<String, dynamic>
        : <String, dynamic>{};
    lotdPhone(tester);
    await tester.pumpWidget(lotdApp(const SitterBookingsScreen()));
    await lotdSettle(tester, frames: 8);
    // 664 — pas encore payée : dans « Demandes », plus dans la vue ouverte.
    await tester.tap(find.byKey(const ValueKey<String>('booking_tab_requests')));
    await lotdSettle(tester, frames: 4);
    expect(tester.takeException(), isNull);
    expect(find.byWidgetPredicate((w) => w.key is ValueKey<String> &&
        (w.key as ValueKey<String>).value.startsWith('pay655_due_card_')), findsOneWidget);
    expect(find.textContaining('Paiement attendu avant le'), findsOneWidget);
    // 655 (lot 5) — le nom entier, plus « Camille Dura… » à côté du statut.
    final name = tester.renderObject<RenderParagraph>(find.text('Avec Camille Durand').first);
    expect(name.didExceedMaxLines, isFalse);
    expect(find.byWidgetPredicate((w) => w.key is ValueKey<String> &&
        (w.key as ValueKey<String>).value.startsWith('bk655_details_')), findsOneWidget);
  });
  });
}
