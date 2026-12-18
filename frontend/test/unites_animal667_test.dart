// 667 (BOB, Daniel 17/12 : « tout doit être américain ») — poids et taille d'un animal pour un compte américain :
// saisis en livres et pouces, gardés en kg et cm, réaffichés à l'identique. Ailleurs, rien ne change.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/utils/units657.dart';

void main() {
  test('26 lb tapés → 11.79 kg gardés → 26 lb réaffichés', () {
    final kg = Units657.petStore('26', stored: '', isWeight: true, force: true);
    expect(kg, '11.79');
    expect(Units657.petField(kg, isWeight: true, force: true), '26');
    expect(Units657.weight(kg, force: true), '26 lb');
  });
  test('aller-retour exact de 1 à 200 lb et de 1 à 60 in', () {
    for (int n = 1; n <= 200; n++) {
      expect(Units657.petField(Units657.petStore('$n', stored: '', isWeight: true, force: true), isWeight: true, force: true), '$n');
    }
    for (int n = 1; n <= 60; n++) {
      expect(Units657.petField(Units657.petStore('$n', stored: '', isWeight: false, force: true), isWeight: false, force: true), '$n');
    }
    expect(Units657.petField(Units657.petStore('4.5', stored: '', isWeight: true, force: true), isWeight: true, force: true), '4.5');
  });
  test('champ non modifié : la valeur du serveur ne bouge pas', () {
    for (final v in <String>['12', '12,5', '12 kg', '0.8']) {
      expect(Units657.petStore(Units657.petField(v, isWeight: true, force: true), stored: v, isWeight: true, force: true), v);
    }
  });
  test('unité tapée à la main : respectée', () {
    expect(Units657.petStore('12 kg', stored: '', isWeight: true, force: true), '12');
    expect(Units657.petStore('26 lbs', stored: '', isWeight: true, force: true), '11.79');
    expect(Units657.petStore('20 in', stored: '', isWeight: false, force: true), '50.8');
    expect(Units657.petStore('', stored: '12', isWeight: true, force: true), '');
    expect(Units657.petStore('100', stored: '', isWeight: true, force: true), '45.36');
  });
  test('libellés', () {
    expect(Units657.petLabel('Weight (kg)', force: true), 'Weight (lb)');
    expect(Units657.petLabel('e.g. 12 kg', force: true), 'e.g. 26 lb');
    expect(Units657.petLabel('Height (cm)', force: true), 'Height (in)');
    expect(Units657.petLabel('e.g. 50 cm', force: true), 'e.g. 20 in');
  });
  test('valeur affichée : un texte reste un texte', () {
    expect(Units657.petValue('Not provided', isWeight: true, force: true), 'Not provided');
    expect(Units657.petValue('12', isWeight: true, force: true), '26 lb');
    expect(Units657.petValue('12', isWeight: true, force: false), '12 kg');
    expect(Units657.petValue('50', isWeight: false, force: true), '20 in');
  });
  test('hors États-Unis : rien ne change', () {
    expect(Units657.petField('12', isWeight: true, force: false), '12');
    expect(Units657.petStore('12,5', stored: '9', isWeight: true, force: false), '12,5');
    expect(Units657.petLabel('Poids (kg)', force: false), 'Poids (kg)');
  });
}
