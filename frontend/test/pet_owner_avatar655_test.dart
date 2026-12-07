// 655 (PAM) — un animal dont la réponse porte un avatar en objet ne doit plus
// faire échouer tout le chargement de « Mes animaux ».
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/models/pet_model.dart';

void main() {
  test('avatar objet du propriétaire peuplé : lu par son url', () {
    final p = PetModel.fromJson({
      'id': 'p1',
      'petName': 'Rex',
      'avatar': {'url': 'https://x/rex.jpg', 'publicId': 'r'},
      'owner': {
        'name': 'Camille Durand',
        'email': 'c@example.test',
        'avatar': {'url': 'https://x/c.jpg', 'publicId': 'c'},
      },
    });
    expect(p.petName, 'Rex');
    expect(p.owner?.avatar, 'https://x/c.jpg');
    expect(p.owner?.name, 'Camille Durand');
  });

  test('animal avec un champ name à la racine (vieux documents) : plus d\'exception', () {
    final p = PetModel.fromJson({
      'id': 'p2',
      'petName': 'Rex',
      'name': 'Rex',
      'avatar': {'url': '', 'publicId': ''},
    });
    expect(p.id, 'p2');
    expect(p.owner?.avatar, '');
  });

  test('avatar chaîne : inchangé', () {
    final o = PetOwnerInfo.fromJson({'name': 'A', 'avatar': 'https://x/a.jpg'});
    expect(o.avatar, 'https://x/a.jpg');
  });
}
