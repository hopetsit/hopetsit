const { publicNameFields, applyPublicName } = require('../src/utils/publicName2809');

describe('nom public = prénom + initiale (28/09)', () => {
  test('prénom et nom séparés', () => {
    expect(publicNameFields({ name: 'Thibault Miguet', firstName: 'Thibault', lastName: 'Miguet' }))
      .toEqual({ name: 'Thibault M.', firstName: 'Thibault', lastName: 'M.' });
  });
  test('ancien compte avec seulement name', () => {
    expect(publicNameFields({ name: 'Caron Weber Béatrice' }))
      .toEqual({ name: 'Caron W.', firstName: 'Caron', lastName: 'W.' });
  });
  test('sans nom de famille : prénom seul', () => {
    expect(publicNameFields({ name: 'Sasha', firstName: 'Sasha', lastName: '' }))
      .toEqual({ name: 'Sasha', firstName: 'Sasha', lastName: '' });
  });
  test('initiale accentuée et en majuscule', () => {
    expect(publicNameFields({ firstName: 'Léa', lastName: 'élise' }).name).toBe('Léa É.');
  });
  test('applyPublicName garde les autres champs', () => {
    const p = { name: 'Ana Ro', firstName: 'Ana', lastName: 'Ro', dailyRate: 35 };
    applyPublicName(p);
    expect(p).toEqual({ name: 'Ana R.', firstName: 'Ana', lastName: 'R.', dailyRate: 35 });
  });
});

// 0612 (BOB, contrôle de production) — nom complet tapé dans le champ « prénom », nom de famille vide :
// 1 annonce réelle sur 53 sortait en deux mots entiers.
describe('0612 — nom complet dans le champ prénom', () => {
  test('prénom composé AVEC nom de famille : inchangé (« Marie Claire P. »)', () => {
    expect(publicNameFields({ name: 'Marie Claire Petit', firstName: 'Marie Claire', lastName: 'Petit' }))
      .toEqual({ name: 'Marie Claire P.', firstName: 'Marie Claire', lastName: 'P.' });
  });
  test('deux mots SANS nom de famille : « Camille D. »', () => {
    expect(publicNameFields({ name: 'Camille Durand', firstName: 'Camille Durand', lastName: '' }))
      .toEqual({ name: 'Camille D.', firstName: 'Camille', lastName: 'D.' });
    expect(publicNameFields({ firstName: '  Camille   Durand ', lastName: '   ' }).name).toBe('Camille D.');
  });
  test('un seul mot sans nom de famille : inchangé', () => {
    expect(publicNameFields({ name: 'Camille', firstName: 'Camille', lastName: '' }))
      .toEqual({ name: 'Camille', firstName: 'Camille', lastName: '' });
  });
});
