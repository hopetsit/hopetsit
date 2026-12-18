/**
 * 28/09/2026 — Daniel : « enregistre la correction dans le serveur pour les
 * comptes test uniquement ». Un test du parcours « Publier ma demande » avec
 * une adresse `+test` a prévenu les vrais gardiens de Paris d'une demande qui
 * n'existait pas. Une adresse contenant « +test » est un compte de test :
 * ses demandes ne préviennent personne. Seuls les comptes `+test` sont
 * concernés (pas le compte de Daniel ni hopetsit@).
 */
const { decrypt } = require('./encryption');

const { isRobotEmail } = require('./robot1912');

const PLUS_TEST_RE = /\+test/i;
// 19/12/2026 (BOB) — les téléphones de test de Google suivent les mêmes règles (utils/robot1912.js). Tous les services
// passent par TEST_EMAIL_RE.test(e-mail) : il répond oui pour eux aussi.
const TEST_EMAIL_RE = { test: (email) => PLUS_TEST_RE.test(email) || isRobotEmail(email) };

const isTestAccountEmail = (stored) => {
  let email = stored;
  try { email = decrypt(stored); } catch (_) { /* e-mail illisible → pas un test */ }
  return typeof email === 'string' && TEST_EMAIL_RE.test(email);
};

/** Vrai compte +test seulement (opérations de l'admin réservées à nos propres comptes de test). */
const isPlusTestEmail = (stored) => {
  let email = stored;
  try { email = decrypt(stored); } catch (_) { /* en clair */ }
  return typeof email === 'string' && PLUS_TEST_RE.test(email);
};

module.exports = { isTestAccountEmail, isPlusTestEmail, TEST_EMAIL_RE };
