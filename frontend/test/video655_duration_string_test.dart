import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/views/map/pawmap_person.dart';

// ZOE 06/12 — `presentationVideo655.durationSec` arrive en CHAÎNE (« 8 »)
// sur /friends/members/world : l'app doit la lire comme 8 s.
void main() {
  const url = 'https://res.cloudinary.com/x/video/upload/v1/a.mp4';
  test('durationSec "8" (chaîne) = 8 s', () {
    final v = PresentationVideo655.tryParse(<String, dynamic>{'url': url, 'durationSec': '8'});
    expect(v, isNotNull);
    expect(v!.durationSec, 8);
  });
  test('durationSec "8.6", " 12 ", 8, null, "abc", NaN', () {
    int? d(Object? x) =>
        PresentationVideo655.tryParse(<String, dynamic>{'url': url, 'durationSec': x})?.durationSec;
    expect(d('8.6'), 9);
    expect(d(' 12 '), 12);
    expect(d(8), 8);
    expect(d(null), 0);
    expect(d('abc'), 0);
    expect(d(double.nan), 0);
  });
  test('épingle /friends/members/world avec "durationSec": "8"', () {
    final roles = pawMapExpandRoles(<String, dynamic>{
      'id': 'u1',
      'role': 'sitter',
      'presentationVideo655': <String, dynamic>{'url': url, 'durationSec': '8'},
    });
    expect(roles, isNotEmpty);
    final v = PresentationVideo655.tryParse(roles.first['presentationVideo655']);
    expect(v?.durationSec, 8);
  });
}
