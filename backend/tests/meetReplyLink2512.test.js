// 25/12/2026 — rencontre gratuite : une app sans la carte (avant la 667) lit où répondre, dans les 9 langues.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'p');
const { plainText } = require('../src/services/preMeet667');
const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const meet = (status) => ({ status, startAt: new Date('2026-12-31T17:00:00Z'), tz: 'Europe/Paris', placeLabel: 'Square Lamarck', placeKind: '', homeAddress: '' });

test.each(LANGS)('%s : proposition avec l\'adresse du site, une seule fois, date et lieu gardés', (lang) => {
  const s = plainText(meet('PENDING'), lang);
  expect(s.match(/hopetsit\.com\/chat/g)).toHaveLength(1);
  expect(s).toContain('Square Lamarck');
  expect(s).not.toMatch(/[{}]|undefined/);
});
test('les neuf textes sont tous différents', () => {
  expect(new Set(LANGS.map((l) => plainText(meet('PENDING'), l))).size).toBe(9);
});
test.each(['ACCEPTED', 'COMPLETED', 'DECLINED', 'CANCELLED', 'EXPIRED'])('%s : rien à répondre, pas d\'adresse', (st) => {
  for (const l of LANGS) expect(plainText(meet(st), l)).not.toContain('hopetsit.com');
});
