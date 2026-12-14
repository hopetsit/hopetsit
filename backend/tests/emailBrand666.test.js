// 666 (14/12/2026) — logo et couleurs officiels dans tous les e-mails.
const { brandEmailHtml, LOGO } = require('../src/utils/emailBrand666');
const { buildNotificationEmailHtml } = require('../src/services/emailService');
const OLD = /#(D83C28|C92A12|EF4324|E8590C|7A3FB8|F5F5F7|6E6E73|8E8E93|EEEEF0|1D1D1F|2563EB|16A34A)\b/i;
const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

test('toutes les notifications des 9 langues : un seul logo, plus aucune ancienne couleur, liens intacts', () => {
  let n = 0;
  for (const l of LANGS) {
    const all = require(`../src/locales/${l}/notifications.json`);
    for (const [k, v] of Object.entries(all)) {
      if (!v || !v.emailBody) continue;
      const before = buildNotificationEmailHtml(v.emailBody, { locale: l, link: 'https://www.hopetsit.com/bookings/42#D83C28' });
      const out = brandEmailHtml(before);
      n += 1;
      expect([l, k, out.split(LOGO).length - 1]).toEqual([l, k, 1]);
      expect([l, k, /🐾 ?HoPetSit<\/p>/.test(out)]).toEqual([l, k, false]);
      const styles = (out.match(/style="[^"]*"/g) || []).join(' ');
      expect([l, k, (styles.match(OLD) || [null])[0]]).toEqual([l, k, null]);
      const href = (s) => (s.match(/href="[^"]*"/g) || []).join(' ');
      expect(href(out)).toBe(href(before));
    }
  }
  expect(n).toBeGreaterThan(300);
});

test('gabarits sans en-tête : le logo entre dans la carte ; déjà posé : rien de plus ; texte seul : inchangé', () => {
  const reset = '<div style="max-width:560px;background:#fff"><h2 style="color:#E8590C">Reset your password</h2></div>';
  const out = brandEmailHtml(reset);
  expect(out.indexOf(LOGO)).toBeGreaterThan(out.indexOf('max-width'));
  expect(out).toContain('color:#E53715');
  expect(brandEmailHtml(out)).toBe(out);
  expect(brandEmailHtml('<p>Bonjour</p>').startsWith('<table')).toBe(true);
  expect(brandEmailHtml('')).toBe('');
  process.env.EMAIL_BRAND_666 = 'off';
  expect(brandEmailHtml(reset)).toBe(reset);
  delete process.env.EMAIL_BRAND_666;
});
