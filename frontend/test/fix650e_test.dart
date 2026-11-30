// 650e (ZOE, contrôle final du 30/11/2026) — défauts vus à l'écran sur le
// chemin de la vente, côté gardien et côté propriétaire, et leurs correctifs.
//
//   1 · lien ouvert app fermée : `app_links` le rend DEUX fois → traité deux
//       fois (feuille « Tes candidats » en double, 2 appels de confirmation) ;
//   2 · bandeau « Nouvelle candidature » : jour à minuit UTC lu tel quel (à
//       Dallas, le 15 décembre s'affichait « 14 déc. ») ;
//   3 · demande « jour seul » vue par un gardien : jour écrit par le serveur,
//       et pas de créneau inventé (« 1:00 AM » à Paris, « 6:00 PM » à Dallas).
//
// Les cas de fuseau n'ont de sens qu'à l'ouest de Greenwich : la suite se
// lance aussi avec `TZ=America/Chicago flutter test test/fix650e_test.dart`.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/post_date_label.dart';

PostModel _post(Map<String, dynamic> extra) => PostModel.fromJson(<String, dynamic>{
      'id': 'p1',
      'postType': 'request',
      'body': 'x',
      'serviceTypes': ['house_sitting'],
      'notes': '',
      'images': [],
      'videos': [],
      'likes': [],
      'comments': [],
      'owner': {'id': 'o1', 'name': 'Camille', 'email': '', 'avatar': ''},
      'createdAt': '2026-11-30T10:00:00.000Z',
      ...extra,
    });

void main() {
  group('1 · le même lien reçu deux fois de suite', () {
    late DateTime now;
    setUp(() {
      now = DateTime(2026, 11, 30, 6, 0, 0);
      DeepLinkService.nowForTests650 = () => now;
      DeepLinkService.instance.dispose();
    });
    tearDown(() => DeepLinkService.nowForTests650 = null);
    final a = Uri.parse('https://www.hopetsit.com/app/demande?l=${'a' * 32}&next=%2Fapplication%2F${'b' * 24}');
    final b = Uri.parse('https://www.hopetsit.com/app/demande?l=${'c' * 32}');

    test('1er passage traité, répétition immédiate ignorée', () {
      expect(DeepLinkService.instance.isRepeatedLink650(a), isFalse);
      expect(DeepLinkService.instance.isRepeatedLink650(a), isTrue);
    });
    test('un AUTRE lien juste après est traité', () {
      expect(DeepLinkService.instance.isRepeatedLink650(a), isFalse);
      expect(DeepLinkService.instance.isRepeatedLink650(b), isFalse);
      expect(DeepLinkService.instance.isRepeatedLink650(a), isFalse);
    });
    test('le même lien rouvert plus tard (4 s) est traité', () {
      expect(DeepLinkService.instance.isRepeatedLink650(a), isFalse);
      now = now.add(const Duration(seconds: 4));
      expect(DeepLinkService.instance.isRepeatedLink650(a), isFalse);
    });
    test('trois arrivées dans la fenêtre : une seule traitée', () {
      expect(DeepLinkService.instance.isRepeatedLink650(a), isFalse);
      now = now.add(const Duration(milliseconds: 30));
      expect(DeepLinkService.instance.isRepeatedLink650(a), isTrue);
      now = now.add(const Duration(milliseconds: 900));
      expect(DeepLinkService.instance.isRepeatedLink650(a), isTrue);
    });
  });

  group('1 bis · un onglet ouvert par un lien garde la main sur la « page d\'ouverture »', () {
    late DateTime now;
    setUp(() {
      now = DateTime(2026, 11, 30, 6, 0, 0);
      DeepLinkService.nowForTests650 = () => now;
      DeepLinkService.instance.dispose();
    });
    tearDown(() {
      DeepLinkService.nowForTests650 = null;
      DeepLinkService.instance.dispose();
    });
    test('rien d\'ouvert par un lien : la page d\'ouverture s\'applique', () {
      expect(DeepLinkService.instance.hasPendingLink3110, isFalse);
    });
    test('onglet ouvert par un lien il y a 300 ms : il garde la main', () {
      DeepLinkService.instance.markTabByLinkForTests650(now);
      now = now.add(const Duration(milliseconds: 300));
      expect(DeepLinkService.instance.hasPendingLink3110, isTrue);
    });
    test('11 s plus tard : la règle habituelle reprend', () {
      DeepLinkService.instance.markTabByLinkForTests650(now);
      now = now.add(const Duration(seconds: 11));
      expect(DeepLinkService.instance.hasPendingLink3110, isFalse);
    });
  });

  group('2 · jour d\'une candidature', () {
    setUp(() async {
      await initializeDateFormatting('fr');
      Get.locale = const Locale('fr', 'FR');
    });
    test('début à minuit UTC pile = ce jour-là, quel que soit le fuseau', () {
      expect(BookingDateFormat.serviceDay('2026-12-15T00:00:00.000Z', '2026-12-15T00:00:00.000Z'), '15 déc. 2026');
      expect(BookingDateFormat.serviceDay('2026-12-15T00:00:00.000Z'), '15 déc. 2026');
    });
    test('un vrai instant reste lu en heure locale', () {
      final inst = DateTime.utc(2026, 12, 15, 15, 30);
      final l = inst.toLocal();
      final attendu = BookingDateFormat.serviceDay(null, '${l.year}-${l.month.toString().padLeft(2, '0')}-${l.day.toString().padLeft(2, '0')}');
      expect(BookingDateFormat.serviceDay(inst.toIso8601String()), attendu);
    });
    test('sans début : le jour seul, inchangé', () {
      expect(BookingDateFormat.serviceDay(null, '2026-12-15'), '15 déc. 2026');
      expect(BookingDateFormat.serviceDay('', '2026-12-15T00:00:00.000Z'), '15 déc. 2026');
    });
  });

  group('3 · demande « jour seul » vue par un gardien', () {
    final s = DateTime.utc(2026, 12, 15);
    final e = DateTime.utc(2026, 12, 18);
    test('minuit UTC sans heure = des jours', () {
      expect(PostDateLabel.bareDays650(s, e), isTrue);
      expect(PostDateLabel.dayFor650(s, true), DateTime(2026, 12, 15));
      expect(PostDateLabel.dayFor650(e, true), DateTime(2026, 12, 18));
    });
    test('une heure précisée (ou un vrai instant) = heure locale', () {
      expect(PostDateLabel.bareDays650(s, e, timeFrom: '09:00'), isFalse);
      expect(PostDateLabel.bareDays650(DateTime.utc(2026, 12, 15, 14), e), isFalse);
      final inst = DateTime.utc(2026, 12, 15, 14);
      expect(PostDateLabel.dayFor650(inst, false), inst.toLocal());
    });
    test('aucune date', () {
      expect(PostDateLabel.bareDays650(null, null), isFalse);
      expect(PostDateLabel.dayFor650(null, true), isNull);
    });
    test('demande du parcours court (dayOnly) : jour du serveur, pas d\'heure', () {
      final p = _post({'startDate': '2026-12-15T00:00:00.000Z', 'endDate': '2026-12-18T00:00:00.000Z', 'dayOnly': true});
      expect(PostDateLabel.shown650(p, p.startDate), DateTime(2026, 12, 15));
      expect(PostDateLabel.shown650(p, p.endDate), DateTime(2026, 12, 18));
      expect(PostDateLabel.hasRealTime(p), isFalse);
    });
    test('demande avec une vraie heure : instant local, heure réelle', () {
      final p = _post({'startDate': '2026-12-15T14:00:00.000Z', 'endDate': '2026-12-15T15:00:00.000Z', 'dayOnly': false});
      expect(PostDateLabel.shown650(p, p.startDate), p.startDate!.toLocal());
      expect(PostDateLabel.hasRealTime(p), isTrue);
    });
  });
}
