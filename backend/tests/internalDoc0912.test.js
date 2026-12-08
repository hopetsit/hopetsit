// 09/12 — Daniel : « 2 paiements test faits et ce n'est pas à jour ». Un compte ÉQUIPE (isStaff)
// avec une adresse ordinaire était compté comme un vrai client dans le tableau de bord, les
// paiements, les revenus et les portefeuilles. Règle unique : staff OU e-mail interne = test.
const { isInternalDoc, isInternalEmail } = require('../src/utils/userCounts');

describe('isInternalDoc (09/12)', () => {
  test('compte équipe avec une adresse ordinaire = test', () => {
    expect(isInternalEmail('quelquun@gmail.com')).toBe(false);
    expect(isInternalDoc({ email: 'quelquun@gmail.com', isStaff: true })).toBe(true);
  });
  test('e-mail interne = test, même sans drapeau', () => {
    expect(isInternalDoc({ email: 'dadaciao84+testowner@gmail.com' })).toBe(true);
    expect(isInternalDoc({ email: 'hopetsit@gmail.com', isStaff: false })).toBe(true);
  });
  test('vrai client = réel', () => {
    expect(isInternalDoc({ email: 'client@outlook.fr', isStaff: false })).toBe(false);
    expect(isInternalDoc({ email: 'client@outlook.fr' })).toBe(false);
  });
  test('e-mail en clair fourni à part (adresse chiffrée en base)', () => {
    expect(isInternalDoc({ email: 'chiffré', isStaff: false }, 'hopetsit@gmail.com')).toBe(true);
  });
  test('document absent = pas un test', () => {
    expect(isInternalDoc(null)).toBe(false);
  });
});
