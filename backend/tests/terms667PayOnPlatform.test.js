// CGU — clause « Payer sur HoPetSit » validée par Daniel le 17/12/2026 (version 667),
// et correction du chat (on peut s'écrire avant le paiement depuis le 25/11).
// Contrôle des sources : app (6 langues) et site (9 langues).
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const DART = fs.readFileSync(path.join(ROOT, 'frontend/lib/data/static/terms_of_service.dart'), 'utf8');
const SITE = fs.readFileSync(path.join(ROOT, 'website/src/lib/legalContent.ts'), 'utf8');
const TERMS = SITE.slice(SITE.indexOf('export const TERMS'), SITE.indexOf('export const PRIVACY'));

const DANIEL_FR = "Quand un propriétaire et un gardien ou un promeneur se rencontrent grâce à HoPetSit, la réservation et le paiement se font sur HoPetSit. Proposer ou accepter un paiement en dehors de HoPetSit pour cette mise en relation n'est pas autorisé. Une prestation payée ailleurs ne donne pas accès au code de remise, au suivi, à l'historique, aux avis ni à l'aide de HoPetSit. En cas de manquement, HoPetSit peut envoyer un avertissement puis, si cela se répète, suspendre le compte. La décision est prise par une personne, et tu peux la contester en écrivant à ";

function dartBlock(suf) {
  return new RegExp(`const String _terms${suf} = r"""\\n([\\s\\S]*?)""";`).exec(DART)[1];
}
function siteBlock(lang) {
  const start = TERMS.indexOf(`\n  ${lang}: {\n`);
  const rest = TERMS.slice(start + 5);
  const next = /\n  [a-z]{2}: \{\n/.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

describe('CGU 667 — Payer sur HoPetSit', () => {
  test('app : clause, date du 18/12/2026 et chat corrigé dans les 6 langues', () => {
    for (const suf of ['En', 'Fr', 'Es', 'De', 'It', 'Pt']) {
      const b = dartBlock(suf);
      expect(b).toMatch(/\n## 10(a| bis|-A)\. (Paying on|Payer sur|Pagar en|Bezahlen über|Pagare su|Pagar na) HoPetSit\n/);
      expect(b).toContain('contact@hopetsit.com');
      expect(b).toMatch(/(December|décembre|diciembre|Dezember|dicembre|dezembro).{0,5}2026/);
      expect(b).not.toMatch(/only after Payment confirmation|uniquement après confirmation du Paiement|solo tras la confirmación del pago|erst nach Zahlungsbestätigung|solo dopo la conferma del pagamento|apenas após confirmação do pagamento/);
    }
    expect(dartBlock('Fr')).toContain('## 10 bis. Payer sur HoPetSit\n\n' + DANIEL_FR + 'contact@hopetsit.com.');
    expect(DART).toMatch(/const String termsVersion = '2\.5'/);
  });

  test('site : clause après l\'article 4 dans les 9 langues, français mot pour mot', () => {
    for (const lang of ['en', 'fr', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
      const b = siteBlock(lang);
      expect(b).toMatch(/html: `4(a| bis|-A|-1|の2)\. [^`]*HoPetSit/);
      expect(b.indexOf('html: `4')).toBeLessThan(b.indexOf('html: `5.'));
      expect(b.split('mailto:contact@hopetsit.com').length - 1).toBeGreaterThanOrEqual(2);
    }
    expect(siteBlock('fr')).toContain('html: `' + DANIEL_FR + '<a href="mailto:contact@hopetsit.com">contact@hopetsit.com</a>.`');
  });
});
