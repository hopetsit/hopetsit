// 661 (PAM, 2e passe) — capture de l'accueil du promeneur (r12), à part :
// voir test/raffine2_661_test.dart.
//   RAFFINE661_SHOT=<dossier> flutter test test/raffine2_walker_661_test.dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'package:hopetsit/services/my_link607.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/pet_sitter/home/sitter_homescreen.dart';

import 'lotd_harness.dart';
import 'raffine661_harness.dart';

const Key _kShot = Key('raffine2_walker_shot');
const Map<String, dynamic> _empty = <String, dynamic>{
  'posts': <dynamic>[], 'bookings': <dynamic>[], 'notifications': <dynamic>[], 'blocks': <dynamic>[],
  'applications': <dynamic>[], 'conversations': <dynamic>[], 'pets': <dynamic>[], 'count': 0,
};

String _day(int inDays) {
  final d = DateTime.now().add(Duration(days: inDays));
  return '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
}

Future<void> _pump(WidgetTester t, Widget home, Brightness b) async {
  lotdPhone(t, width: 393, height: 852);
  await t.pumpWidget(RepaintBoundary(key: _kShot, child: lotdApp(home, brightness: b)));
  await lotdSettle(t, frames: 10);
  expect(t.takeException(), isNull);
}

String _sfx(Brightness b) => b == Brightness.dark ? 'sombre' : 'clair';

void main() {
  setUpAll(() async {
    await initializeDateFormatting('fr');
    await raffine661LoadFonts();
  });
  for (final Brightness b in Brightness.values) {
    group('promeneur (${b.name})', () {
      setUp(() => lotdSetUp(role: 'walker'));
      tearDown(() async {
        await Get.deleteAll(force: true);
        Get.reset();
      });
      testWidgets('accueil promeneur (r12) : en-tête allégé, carte courte, bouton à plat', (t) async {
        await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{
          'id': 'w-1', '_id': 'w-1', 'name': 'Paul Essai', 'email': 'paul@example.test', 'role': 'walker',
          'city': 'Zone test',
          'location': <String, dynamic>{'city': 'Zone test', 'country': 'Test', 'lat': -35.0, 'lng': -30.0},
        });
        final Map<String, dynamic> post = <String, dynamic>{
          'id': 'p2', 'postType': 'text', 'body': 'Promenade de Rex',
          'startDate': '${_day(6)}T09:00:00.000Z', 'endDate': '${_day(6)}T10:00:00.000Z',
          'serviceTypes': <String>['dog_walking'],
          'budget': 5, 'priceFixed': true,
          'location': <String, dynamic>{'city': 'Zone test', 'lat': -35.0, 'lng': -30.005},
          'createdAt': '2026-12-10T08:00:00.000Z',
          'owner': <String, dynamic>{'id': 'o-1', 'name': 'Camille Essai', 'email': '', 'avatar': ''},
          'pets': <Map<String, dynamic>>[<String, dynamic>{'id': 'pet1', 'petName': 'Rex', 'avatar': '', 'photos': <String>[], 'category': ''}],
        };
        resetMyLinkCache607();
        lotdResponder = (req) {
          if (req.url.path.endsWith('/posts/requests')) return <String, dynamic>{'posts': <dynamic>[post]};
          if (req.url.path.endsWith('/public/providers/me/link')) {
            return <String, dynamic>{
              'slug': 'paul-e-zone-test', 'url': 'https://www.hopetsit.com/s/paul-e-zone-test', 'role': 'walker',
              'city': 'Zone test', 'isPioneer': false, 'bookingsCount': 0,
              'posterPath': '/public/providers/paul-e-zone-test/poster.pdf',
            };
          }
          return _empty;
        };
        await _pump(t, const SitterHomescreen(), b);
        await raffine661Shot(t, find.byKey(_kShot), 'r12_promeneur_${_sfx(b)}');
        await t.drag(find.byType(Scrollable).first, const Offset(0, -420));
        await lotdSettle(t, frames: 6);
        await raffine661Shot(t, find.byKey(_kShot), 'r12b_promeneur_demande_${_sfx(b)}');
      });

    });
  }
}
