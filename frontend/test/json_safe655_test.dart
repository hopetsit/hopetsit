// 655 (lot 8, contrôle ZOE P3 n°11) — un objet à la place d'un texte
// (location, address, city, avatar) ne fait plus planter la lecture.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/json_safe655.dart';

void main() {
  test('jStr655 : texte, objet, nombre, rien', () {
    expect(jStr655('Paris'), 'Paris');
    expect(jStr655({'city': 'Paris', 'coordinates': [2.3, 48.8]}), 'Paris');
    expect(jStr655({'url': 'https://x/a.jpg'}), 'https://x/a.jpg');
    expect(jStr655(42), '42');
    expect(jStr655(null), '');
    expect(jStrN655({'coordinates': [1, 2]}), isNull);
  });

  test('BookingUser / BookingSitter : location en objet', () {
    final loc = {'city': 'Port-aux-Français', 'coordinates': [70.22, -49.35]};
    final u = BookingUser.fromJson({'id': 'o1', 'name': 'Camille', 'location': loc});
    expect(u.name, 'Camille');
    final s = BookingSitter.fromJson({'id': 's1', 'name': 'Inès', 'location': loc});
    expect(s.name, 'Inès');
    final t = BookingUser.fromJson({'id': 'o1', 'name': 'Camille', 'location': 'Paris'});
    expect(t.name, 'Camille');
  });
}
