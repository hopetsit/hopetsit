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

  test.each([
    'nine one seven five five five zero one four two', 'Nine-One-Seven 555 zero one four two', 'nine1seven 555 zero142',
    'nine, one, seven, five, five, five, oh, one, four, two', 'zéro six douze trente-quatre cinquante-six soixante-dix-huit',
    'seis uno dos tres cuatro cinco seis siete ocho',
  ])('numéro en lettres : %s', (tel) => expect(maskPhonesInText(`Call me ${tel} ok`)).toBe(`Call me ${MASK} ok`));

  test.each([
    'Two visits a day for three days, maybe 2-3 times', 'I have one dog, two cats and 3 birds', 'Deux visites par jour pendant trois ou quatre jours',
    'One or two hours, from 10 to 12 on 24.12.2026', 'He is ten, she is nine. One of them eats at seven, one at eight', 'un et un font deux',
    'Between nine and ten, 25 or 30 dollars', 'Tengo dos perros y tres gatos', 'Everyone often phones someone',
  ])('phrase normale intacte : %s', (t) => expect(maskPhonesInText(t)).toBe(t));

  test('lettres : un texte très long ne bloque pas le serveur', () => {
    const t0 = Date.now();
    maskPhonesInText('one two '.repeat(8000) + 'sixsixsix'.repeat(4000) + 'x');
    expect(Date.now() - t0).toBeLessThan(1500);
  });
});

describe('670 — chiffres pleine largeur, coréen et japonais', () => {
  test.each(['０９０１２３４５６７８', '０９０ー１２３４ー５６７８', '０９０　１２３４　５６７８', '공일공 일이삼사 오육칠팔', '공일공-일이삼사-오육칠팔', '〇九〇一二三四五六七八', 'ゼロきゅうゼロ いちにさんよん ごろくななはち', '06 et 12 et 34 et 56 et 78'])(
    'masqué : %s', (tel) => expect(maskPhonesInText(`→ ${tel}`)).toBe(`→ ${MASK}`));
  test.each(['１２月２４日　１８時に', '２匹のトイプードルです', '오늘 일이 있어서 이사 갔어요', '영화 보고 공원에서 만나요', '二十四日と二十五日、三泊です', 'ゼロから始めます', 'れいの公園で会いましょう', '15 000 ₩ 하루, 12월 24일', 'les 21 et 22 et 23 décembre'])(
    'intact : %s', (txt) => expect(maskContactInfoInText(txt)).toBe(txt));
});

describe('671 — numéros mélangés (ZOE), phrases ordinaires intactes', () => {
  test.each([
    '010 일이삼사 오육칠팔', '공1공 1234 5678', '공일공 일이삼사 오육칠팔', '〇九〇の一二三四の五六七八', 'ゼロ ハチ ゼロ イチ ニ サン ヨン ゴ ロク ナナ ハチ',
    'ぜろきゅうぜろいちにさんよんごろくななはち', '06 und 12 und 34 und 56 und 78', '06 y 12 y 34 y 56 y 78', '06 i 12 i 34 i 56 i 78',
    '٠٦١٢٣٤٥٦٧٨', 'zero sześć jeden dwa trzy cztery pięć sześć siedem osiem', '06 et 12, 34 et 56 et 78',
  ])('masqué : %s', (t) => { const o = maskPhonesInText(t); expect(o).toContain(MASK); expect(o.replace(MASK, '')).not.toMatch(/\d{2}|[일이삼사]{2}/); });
  test.each([
    'le 05 et 06 et 07 et 08 et 09 janvier', 'frei am 05 und 06 und 07 und 08 und 09 Januar', 'Wolne 05 i 06 i 07 i 08 i 09 stycznia',
    '공원에서 이삼일 산책하고 오육일 쉬어요', '영이는 일이 많아서 이번 주 오지 못해요', '二匹の犬と三匹の猫、一日に二回ごはんです', 'れいちゃんにごはんをよろしくお願いします',
    '1月2日と3日と4日と5日、10時に', 'يوم ٢٤ و ٢٦ ديسمبر', 'dwa psy i trzy koty, jeden spacer', '08:00, 12:00, 18:00 et 20:00', '二〇二六年十二月二十四日',
  ])('intact : %s', (t) => expect(maskContactInfoInText(t)).toBe(t));
});
