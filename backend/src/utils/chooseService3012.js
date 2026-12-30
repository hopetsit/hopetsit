'use strict';

/**
 * 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, ferme-la ») — `POST /auth/choose-service` NE REND PLUS LA FICHE D'UN
 * INSCRIT À QUI CONNAÎT SON ADRESSE E-MAIL.
 *
 * Trouvé par ZOE le 30/12 : la route n'exigeait aucune session (`optionalAuth`). Avec la seule adresse e-mail de
 * quelqu'un, la réponse rendait sa fiche (téléphone, adresse, titulaire du compte bancaire, jetons de push, solde…),
 * la liste de ses services était remplacée, et un 404 disait si l'adresse avait un compte.
 *
 * Règle :
 *   · connexion VALIDE (jeton vérifié comme le fait requireAuth : compte existant, en règle, accès non annulé) →
 *     on n'agit que sur le COMPTE CONNECTÉ, quelle que soit l'adresse passée ; la réponse rend sa propre fiche,
 *     comme avant (l'app ne s'en sert pas, mais rien ne change pour elle) ;
 *   · pas de connexion valide → la réponse ne rend JAMAIS de fiche, et l'écriture n'est acceptée que pour une
 *     inscription en cours : compte en règle, créé depuis moins de 24 h, qui n'a encore AUCUN service (les anciennes
 *     apps appellent la route sans jeton, une fois, en fin d'inscription). Tout le reste — adresse inconnue comprise —
 *     reçoit la même réponse 401 `SESSION_REQUIRED` : on ne sait plus qui a un compte.
 * Retour à l'ancien comportement sans republier (NON SÛR) : CHOOSE_SERVICE_3012=off.
 */
const SIGNUP_WINDOW_MS = 24 * 60 * 60 * 1000;
const REFUSAL = { error: 'Sign in to change your services.', code: 'SESSION_REQUIRED' };

const on = () => String(process.env.CHOOSE_SERVICE_3012 || '').trim().toLowerCase() !== 'off';

/** Le jeton de la requête, vérifié comme requireAuth. Rend { payload } ou null. Jamais d'exception. */
function tokenOf(req) {
  try {
    const h = String((req && req.headers && req.headers.authorization) || '');
    const m = /^Bearer\s+(.+)$/i.exec(h.trim());
    if (!m) return null;
    const payload = require('jsonwebtoken').verify(m[1].trim(), process.env.JWT_SECRET);
    return payload && payload.id && payload.role ? payload : null;
  } catch (_) {
    return null;
  }
}

/**
 * Le compte de la session, s'il y en a une de valide : profil existant, statut en règle, accès non annulé.
 * @param {object} req
 * @param {object} models { owner, sitter, walker } → modèles mongoose
 * @returns {Promise<{account:object, role:string}|null>}
 */
async function sessionAccount(req, models) {
  try {
    const payload = tokenOf(req);
    if (!payload) return null;
    const role = String(payload.role || '').toLowerCase();
    const Model = models[role];
    const mongoose = require('mongoose');
    if (!Model || !mongoose.isValidObjectId(String(payload.id))) return null;
    const account = await Model.findById(payload.id);
    if (!account) return null;
    if (account.status && account.status !== 'active') return null;
    if (require('./sessionCut2912').isRevoked(payload, account)) return null;
    return { account, role };
  } catch (_) {
    return null;
  }
}

/** Sans session : ce compte est-il une inscription en cours (seul cas où l'on accepte d'écrire) ? */
function signupInProgress(account, now = Date.now()) {
  if (!account) return false;
  if (account.status && account.status !== 'active') return false;
  const created = account.createdAt ? new Date(account.createdAt).getTime() : NaN;
  if (!Number.isFinite(created) || now - created > SIGNUP_WINDOW_MS || now - created < -60000) return false;
  return !(Array.isArray(account.service) && account.service.length > 0);
}

module.exports = { on, tokenOf, sessionAccount, signupInProgress, REFUSAL, SIGNUP_WINDOW_MS };
