// 663 (lot PUSH, 12/12/2026) — règles pures du lot PUSH côté app :
//  · « Recevoir les alertes sur cet appareil après déconnexion » : gardé seulement si le réglage est allumé ET si
//    le téléphone autorise les notifications ; retiré au lancement sinon ;
//  · tap sur une alerte d'un autre profil de la même personne : bascule sur ce profil (jamais masquée) ;
//  · textes du paquet push663 présents dans les 9 langues, branchés dans la fusion v565.
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:hopetsit/views/chat_shared/chat_models.dart';
import 'package:hopetsit/localization/v565/push663_i18n.dart';
import 'package:hopetsit/localization/v565/v565_i18n.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/services/push_notification_service.dart';

String _plain(String s) => s.replaceAll(RegExp('[\u2060\u200B]'), '').replaceAll('\u00A0', ' ');

void main() {
  group('alertes après déconnexion', () {
    test('gardé seulement si réglage allumé ET notifications autorisées', () {
      expect(PushNotificationService.shouldKeepAfterLogout663(true, AuthorizationStatus.authorized), isTrue);
      expect(PushNotificationService.shouldKeepAfterLogout663(true, AuthorizationStatus.provisional), isTrue);
      expect(PushNotificationService.shouldKeepAfterLogout663(true, AuthorizationStatus.denied), isFalse);
      expect(PushNotificationService.shouldKeepAfterLogout663(true, AuthorizationStatus.notDetermined), isFalse);
      expect(PushNotificationService.shouldKeepAfterLogout663(true, null), isFalse);
      expect(PushNotificationService.shouldKeepAfterLogout663(false, AuthorizationStatus.authorized), isFalse);
    });
    test('retiré au lancement si le réglage est éteint ou l’autorisation retirée', () {
      expect(PushNotificationService.shouldRevokeSignedOut663(kept: true, settingOn: false, status: AuthorizationStatus.authorized), isTrue);
      expect(PushNotificationService.shouldRevokeSignedOut663(kept: true, settingOn: true, status: AuthorizationStatus.denied), isTrue);
      expect(PushNotificationService.shouldRevokeSignedOut663(kept: true, settingOn: true, status: AuthorizationStatus.authorized), isFalse);
      expect(PushNotificationService.shouldRevokeSignedOut663(kept: false, settingOn: false, status: AuthorizationStatus.denied), isFalse);
    });
  });

  group('tap sur une alerte d’un autre profil', () {
    test('bascule si la personne a ce profil', () {
      expect(DeepLinkService.needsRoleSwitch663(recipientRole: 'walker', current: 'owner', available: const ['owner', 'walker']), isTrue);
    });
    test('pas de bascule : même profil, profil absent, rôle inconnu', () {
      expect(DeepLinkService.needsRoleSwitch663(recipientRole: 'walker', current: 'walker', available: const ['owner', 'walker']), isFalse);
      expect(DeepLinkService.needsRoleSwitch663(recipientRole: 'sitter', current: 'owner', available: const ['owner', 'walker']), isFalse);
      expect(DeepLinkService.needsRoleSwitch663(recipientRole: '', current: 'owner', available: const ['owner', 'walker']), isFalse);
      expect(DeepLinkService.needsRoleSwitch663(recipientRole: 'admin', current: 'owner', available: const ['admin']), isFalse);
    });
  });

  test('textes push663 : 9 langues, mêmes clés, non vides, branchés dans la fusion', () {
    const langs = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
    final keys = push663I18n['fr']!.keys.toSet();
    expect(keys.length, 7);
    for (final l in langs) {
      expect(push663I18n[l]!.keys.toSet(), keys, reason: l);
      for (final k in keys) {
        expect(push663I18n[l]![k]!.trim(), isNotEmpty, reason: '$l/$k');
        expect(v565For(l)[k], push663I18n[l]![k], reason: 'fusion $l/$k');
      }
    }
    expect(push663I18n['fr']!['push663_after_logout'], 'Recevoir les alertes sur cet appareil après déconnexion');
  });

  test('663 — bulle de paiement : jour + heure de la réservation, rien d’inventé', () async {
    await initializeDateFormatting('fr');
    expect(_plain(paymentBubbleSlot663(<String, dynamic>{'serviceDay': '2026-12-20', 'timeSlot': '20:00 - 21:00'}, 'fr')), 'dim. 20 déc. · 20 h');
    expect(_plain(paymentBubbleSlot663(<String, dynamic>{'serviceDay': '2026-12-20', 'timeSlot': 'All Day'}, 'fr')), 'dim. 20 déc.');
    expect(_plain(paymentBubbleSlot663(<String, dynamic>{'timeSlot': '9h'}, 'fr')), '');
    // ZOE 663 — format réel du serveur (Booking.timeSlot « 7:45 PM ») : l'après-midi ne perd plus 12 heures.
    expect(_plain(paymentBubbleSlot663(<String, dynamic>{'serviceDay': '2026-12-12', 'timeSlot': '7:45 PM'}, 'fr')), 'sam. 12 déc. · 19 h 45');
    expect(_plain(paymentBubbleSlot663(<String, dynamic>{'serviceDay': '2026-12-13', 'timeSlot': '10:30 AM'}, 'fr')), 'dim. 13 déc. · 10 h 30');
    expect(_plain(paymentBubbleSlot663(<String, dynamic>{'serviceDay': '2026-12-13', 'timeSlot': '12:15 AM'}, 'fr')), 'dim. 13 déc. · 0 h 15');
    expect(_plain(paymentBubbleSlot663(<String, dynamic>{'serviceDay': '2026-12-13', 'timeSlot': '12:05 PM'}, 'fr')), 'dim. 13 déc. · 12 h 05');
  });
}
