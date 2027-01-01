'use strict';

/**
 * 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, ferme-les » ; trouvé par ZOE le même jour) — ANNULER UN ACCÈS DÉJÀ
 * DONNÉ. Un jeton de session vaut 365 jours et rien ne pouvait l'annuler, sauf suspendre le compte.
 *
 * Deux conséquences relevées par ZOE :
 *   - COMPTE CRÉÉ D'AVANCE : quelqu'un inscrit l'adresse d'une personne avant elle (compte jamais confirmé, il garde son
 *     jeton et son mot de passe). Quand la vraie personne arrive et prouve sa boîte, il gardait son accès ;
 *   - MOT DE PASSE OUBLIÉ : après le changement de mot de passe, un jeton d'avant répondait encore.
 *
 * Ici : chaque profil porte `sessionsValidAfter`. Un jeton émis AVANT cette date est refusé par les routes
 * (middleware/auth.js) et par les connexions en temps réel (sockets/index.js). La coupure est datée à la milliseconde
 * (voir `isRevoked`).
 *
 * `cut()` est appelé quand la boîte est prouvée AVEC un nouvel identifiant (mot de passe choisi, Google, Apple) :
 * les profils visés prennent ce mot de passe (ou un mot de passe au hasard, que personne ne connaît) et leurs accès
 * d'avant sont coupés ; leurs connexions en temps réel sont fermées tout de suite.
 * Coupe-circuit sans republier : SESSION_CUT_2912=off (plus aucun accès coupé, plus aucun mot de passe remplacé).
 *
 * 01/01/2027 (NEO, build 676, accord de BOB) — un téléphone coupé recevait encore les notifications du compte, texte des
 * messages compris : son jeton de notification restait rangé sur les profils, et il ne pouvait plus le retirer lui-même
 * (401). La coupure retire donc aussi les jetons de notification des profils coupés, dans la MÊME écriture. Le téléphone
 * qui se reconnecte (ou qui vient de changer le mot de passe) renvoie le sien tout de suite : toutes les apps le font
 * après une connexion (reRegisterAfterLogin). Coupe-circuit de cette partie seule : PUSH_CUT_676=off.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const MODELS = () => ({ owner: require('../models/Owner'), sitter: require('../models/Sitter'), walker: require('../models/Walker') });

const pushCutOn = () => String(process.env.PUSH_CUT_676 || '').trim().toLowerCase() !== 'off';
const on = () => String(process.env.SESSION_CUT_2912 || '').trim().toLowerCase() !== 'off';

/**
 * Vrai si ce jeton a été émis avant la coupure posée sur ce profil. `doc` : { sessionsValidAfter }.
 * La coupure est datée à la milliseconde. Les jetons émis depuis le 29/12 portent `iatMs` (l'instant, en millisecondes,
 * où le serveur a commencé à contrôler l'identifiant qui a valu ce jeton : mot de passe lu, jeton précédent lu…) ;
 * pour les jetons plus anciens on ne connaît que la seconde (`iat`), prise à son début : un vieux jeton émis dans la
 * seconde de la coupure est donc coupé aussi. Sans cela, quelqu'un qui se reconnecterait en boucle avec son ancien mot
 * de passe finirait par obtenir un jeton « de la même seconde », qui aurait survécu.
 */
function isRevoked(payload, doc) {
  if (!on() || !doc || !doc.sessionsValidAfter) return false;
  const after = new Date(doc.sessionsValidAfter).getTime();
  if (!Number.isFinite(after)) return false;
  const ms = Number(payload && payload.iatMs);
  const sec = Number(payload && payload.iat);
  const issued = Number.isFinite(ms) && ms > 0 ? ms : (Number.isFinite(sec) ? sec * 1000 : NaN);
  if (!Number.isFinite(issued)) return true; // un jeton sans date d'émission ne peut pas prouver qu'il est d'après
  return issued < after;
}

/**
 * Coupe les accès d'avant sur ces profils et, si `password` est donné, leur pose ce mot de passe (`random: true` : un
 * mot de passe au hasard). Ne lève jamais : en cas de panne, rien n'est coupé et l'appelant continue.
 * @param {Array<{role: string, id: any}>} profiles
 * @param {{password?: string, random?: boolean, why?: string}} [opt]
 * @returns {Promise<{ok: boolean, cut: Array<{role, id}>, skipped?: string}>}
 */
async function cut(profiles, { password, random = false, why = '' } = {}) {
  const out = { ok: true, cut: [] };
  try {
    if (!on()) return { ...out, skipped: 'off' };
    const M = MODELS();
    const list = (profiles || []).filter((p) => p && M[p.role] && p.id);
    if (!list.length) return out;
    const at = new Date();
    const set = { sessionsValidAfter: at, ...(pushCutOn() ? { fcmTokens: [], fcmDevices: [] } : {}) };
    const plain = random ? `coupe_${crypto.randomBytes(24).toString('hex')}` : password;
    if (typeof plain === 'string' && plain) set.password = await bcrypt.hash(plain, await bcrypt.genSalt(12));
    for (const p of list) {
      // eslint-disable-next-line no-await-in-loop
      const r = await M[p.role].updateOne({ _id: p.id }, { $set: set });
      if (r.matchedCount) {
        out.cut.push({ role: p.role, id: String(p.id) });
        try { require('../sockets/emitter').disconnectUser2812(p.role, String(p.id)); } catch (_) { /* jamais bloquant */ }
      }
    }
    if (out.cut.length) {
      require('./logger').info(`[sessions] accès d'avant coupés (${why || 'sans motif'}) : ${out.cut.map((p) => `${p.role} ${p.id}`).join(', ')}${set.password ? ' — mot de passe remplacé' : ''}`);
    }
    return out;
  } catch (e) {
    try { require('./logger').warn(`[sessions] coupure non faite (${why}) : ${e && e.message}`); } catch (_) { /* rien */ }
    return { ok: false, cut: out.cut, skipped: 'error' };
  }
}

/** Les profils (rôle, identifiant, confirmé ou non) de cette adresse. */
async function profilesOf(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e) return [];
  const M = MODELS();
  const docs = await Promise.all(Object.keys(M).map((role) => M[role].findOne({ email: e }).select('_id verified').lean().then((d) => (d ? { role, id: String(d._id), verified: d.verified === true } : null))));
  return docs.filter(Boolean);
}

/** Les profils de cette adresse qui n'ont JAMAIS été confirmés : personne n'a encore prouvé qu'ils sont à lui. */
async function neverVerified(email) { return (await profilesOf(email)).filter((p) => !p.verified); }

module.exports = { on, isRevoked, cut, profilesOf, neverVerified };
