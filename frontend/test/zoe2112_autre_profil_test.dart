// 21/12/2026 (ZOE) — Daniel, iPhone 671, APP OUVERTE sur son profil propriétaire : l'avis reçu par son profil GARDIEN
// (NEW_REVIEW) n'a montré aucune bannière, seulement la cloche. Cause côté serveur (prise temps réel envoyée à la seule
// salle du profil destinataire), corrigée dans notificationSender + notifSibling2112 (jest notifSibling2112.test.js).
// Côté app : l'événement d'un autre profil arrive désormais par la prise temps réel → bannière ; mais il ne doit pas
// gonfler l'Accueil ni les Réservations du profil actif.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/foreground_alert664.dart';
import 'package:hopetsit/services/notif_sound664.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/widgets/paw_banner664.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('forOtherProfile', () {
    test('avis au gardien, app sur le propriétaire → autre profil', () {
      expect(ForegroundAlert664.forOtherProfile(<String, dynamic>{'type': 'NEW_REVIEW', 'recipientRole': 'sitter'}, 'owner'), isTrue);
    });
    test('même profil → non', () {
      expect(ForegroundAlert664.forOtherProfile(<String, dynamic>{'recipientRole': 'sitter'}, 'sitter'), isFalse);
    });
    test('promeneur : paiement au promeneur, app sur le gardien → autre profil ; sur le promeneur → non', () {
      final p = <String, dynamic>{'type': 'booking_paid', 'recipientRole': 'walker'};
      expect(ForegroundAlert664.forOtherProfile(p, 'sitter'), isTrue);
      expect(ForegroundAlert664.forOtherProfile(p, 'walker'), isFalse);
    });
    test('destinataire inconnu ou profil actif inconnu → traité comme ce profil (comportement d\'avant)', () {
      expect(ForegroundAlert664.forOtherProfile(<String, dynamic>{'type': 'NEW_REVIEW'}, 'owner'), isFalse);
      expect(ForegroundAlert664.forOtherProfile(<String, dynamic>{'recipientRole': 'sitter'}, ''), isFalse);
    });
    test('recipientRole rangé dans data (charge utile du socket) et casse ignorée', () {
      expect(
          ForegroundAlert664.forOtherProfile(<String, dynamic>{
            'data': <String, dynamic>{'recipientRole': 'Sitter'}
          }, 'OWNER'),
          isTrue);
    });
  });

  testWidgets('avis au profil gardien, app ouverte sur le propriétaire, SANS push : la prise temps réel montre la bannière',
      (t) async {
    final sounds = <String>[];
    NotifSound664.debugPlay = (a, _) async => sounds.add(a);
    NotifSound664.debugVibrate = () {};
    ForegroundAlert664.resetForTests();
    SocketService.visibleConversationId = '';
    await t.pumpWidget(const GetMaterialApp(home: Scaffold(body: Text('accueil propriétaire'))));
    ForegroundAlert664.fromSocket(<String, dynamic>{
      'id': 'n-avis-2112',
      'type': 'NEW_REVIEW',
      'title': 'Nouvel avis reçu',
      'body': 'Ton frère t\'a laissé 5 étoiles',
      'recipientRole': 'sitter',
      'sound': 'default',
      'data': <String, dynamic>{'bookingId': 'b2112'},
    });
    await t.pump(const Duration(milliseconds: 950)); // délai laissé au push
    await t.pump();
    await t.pump(const Duration(milliseconds: 400));
    expect(find.text('Nouvel avis reçu'), findsOneWidget);
    expect(sounds, hasLength(1));
    // le push du même événement arrivant ensuite ne double rien
    expect(
        ForegroundAlert664.show(
            payload: <String, dynamic>{'notificationId': 'n-avis-2112', 'type': 'NEW_REVIEW', 'recipientRole': 'sitter'},
            title: 'Nouvel avis reçu',
            body: 'Ton frère t\'a laissé 5 étoiles'),
        AlertOutcome664.duplicate);
    PawBanner664.dismiss();
    await t.pump(const Duration(seconds: 6));
  });
}
