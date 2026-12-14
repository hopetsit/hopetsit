// 667 (15/12/2026) — le chat masquait des messages innocents (« at » dans un mot, dates). Les vraies coordonnées
// restent masquées, écrites normalement ou déguisées.
const { maskContactInfoInText, maskPhonesInText, MASK } = require('../src/utils/phoneMask');

describe('667 — un message normal n’est jamais abîmé', () => {
  test.each([
    'Je garde ton chat demain matin. Merci',
    'Je garde ton chat. Il est adorable',
    'I will bring water. Thanks!',
    'See you Saturday. Have a nice day',
    'Quelle date. Dis-moi',
    'Il gatto è tranquillo. Grazie',
    'Porto il gatto domani mattina. Va bene?',
    'Meine Katze ist satt. Danke',
    'Nos vemos en el patio. Gracias',
    'O gato já comeu tudo. Obrigado',
    'I will be at home. Thanks',
    'We can meet at 5pm. Is that ok',
    'But at this point it is late',
    'At some point me and Rex will come',
    'Look at this point please',
    'On se voit @ 18h. Merci',
    'Rendez-vous @ la gare. Merci beaucoup',
    'Un point de plus. Parfait',
    'Du 24.12.2026 au 26.12.2026',
    'Le 24-12-2026 à 18h30',
    '2026-12-24 ok pour moi',
    'Du 24 12 2026 au 27 12 2026',
    'Rex pèse 12 kg, il a 3 ans, 45 € la nuit',
  ])('%s', (txt) => expect(maskContactInfoInText(txt)).toBe(txt));
});

describe('667 — les vraies coordonnées restent masquées', () => {
  test.each([
    'jean.dupont@gmail.com',
    'jean @ gmail.com',
    'jean@gmail . com',
    'jean (at) gmail (dot) com',
    'jean[at]gmail[dot]com',
    'jean(at)gmail.com',
    'jean arobase gmail point com',
    'jean arobase gmail.com',
    'john at gmail.com',
    'john at gmail dot com',
    'JOHN AT GMAIL DOT COM',
    'juan arroba hotmail punto com',
    'anna chiocciola libero punto it',
  ])('%s', (adr) => {
    const out = maskContactInfoInText(`Écris-moi : ${adr}`);
    expect(out).toContain(MASK);
    expect(out).not.toMatch(/gmail|hotmail|libero/i);
  });

  test.each(['06 12 34 56 78', '06.12.34.56.78', '+33 6 12 34 56 78', '0612345678', '214 555 0123', '06-12-34-56-78'])(
    'numéro %s',
    (tel) => expect(maskPhonesInText(`Appelle ${tel} stp`)).toBe(`Appelle ${MASK} stp`)
  );

  test('une date ET un numéro dans la même phrase', () => {
    const out = maskPhonesInText('Le 24.12.2026, appelle 06 12 34 56 78');
    expect(out).toContain('24.12.2026');
    expect(out).toContain(MASK);
    expect(out).not.toContain('56 78');
  });

  test('un texte très long ne bloque pas le serveur', () => {
    const t0 = Date.now();
    maskContactInfoInText('a.b-c_d%+'.repeat(3000) + ' at ' + 'x-'.repeat(8000));
    expect(Date.now() - t0).toBeLessThan(1500);
  });
});
