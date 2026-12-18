// 667 (BOB) — la version des conditions notée à l'inscription est celle que la personne lit, pas « v1.0 ».
const fs = require('fs');
const path = require('path');
const read = (p) => fs.readFileSync(path.resolve(__dirname, p), 'utf8');
const app = read('../../frontend/lib/data/static/terms_of_service.dart').match(/const\s+String\s+termsVersion\s*=\s*'(\d+\.\d+)'/)[1];

test('serveur et app : même version, y compris la valeur de secours', () => {
  expect(require('../src/utils/billingMandate').BILLING_MANDATE_VERSION).toBe(app);
  expect(read('../src/utils/billingMandate.js')).toContain(`FALLBACK_TERMS_VERSION = '${app}'`);
});
test('plus aucune inscription notée « v1.0 »', () => {
  for (const f of ['../src/controllers/authController.js', '../src/routes/adLeads2210.js']) {
    expect(read(f)).not.toMatch(/TERMS_VERSION \|\| 'v1\.0'/);
  }
});
