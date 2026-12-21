'use strict';

/**
 * 21/12/2026 (ZOE) — Daniel, iPhone 671, APP OUVERTE : son frère lui laisse un avis (NEW_REVIEW, profil GARDIEN), rien ne
 * s'affiche en haut de l'écran, la notification n'est que dans la cloche. L'app était sur son profil PROPRIÉTAIRE (il
 * publiait une demande trois minutes plus tard).
 *
 * Cause prouvée le 21/12 sur les comptes de test : la prise temps réel `notification.new` n'était envoyée qu'à la salle
 * du profil DESTINATAIRE (`emitToUser(role, id)`), et un téléphone ne rejoint que la salle de son profil ACTIF. Un
 * téléphone ouvert sur un autre profil de la même personne ne recevait donc rien en direct : la bannière ne dépendait
 * plus que du push Firebase, qui n'a rien montré ce soir-là.
 *
 * Correction : la même charge utile part aussi dans les salles des AUTRES profils de la personne (même e-mail,
 * identityGroup). Elle porte `recipientRole` / `recipientId` : l'app sait que c'est pour un autre profil (bannière et
 * cloche oui, compteurs d'onglet du profil actif non). La cloche des apps ≥ 610 liste déjà les 3 profils : la ligne
 * ajoutée en direct est la même que celle que la cloche relit. Un événement déjà reçu par le push (même id) n'est ni
 * recompté ni réaffiché (dédoublonnage par id dans l'app).
 *
 * Coupe-circuit sans redéploiement : NOTIF_SIBLING_2112=off.
 */
const logger = require('./logger');

const on = () => String(process.env.NOTIF_SIBLING_2112 || '').trim().toLowerCase() !== 'off';

/** Les autres profils de la personne (jamais le destinataire lui-même). Pure. */
function siblingProfiles2112(profiles, role, userId) {
  const r = String(role || '').toLowerCase();
  const id = String(userId || '');
  const seen = new Set();
  const out = [];
  for (const p of profiles || []) {
    if (!p || !p.role || !p.id) continue;
    const pr = String(p.role).toLowerCase();
    const pid = String(p.id);
    if (pr === r && pid === id) continue;
    const k = `${pr}:${pid}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ role: pr, id: pid });
  }
  return out;
}

/**
 * Envoie `event` aux salles des autres profils de la personne. Ne lève jamais ; renvoie le nombre de salles visées.
 * `deps` : injection pour les tests.
 */
async function emitToSiblings2112(role, userId, event, payload, deps = {}) {
  if (!on() || !role || !userId) return 0;
  try {
    const personProfiles = deps.personProfiles || require('./notifPerson610').personProfiles;
    const emit = deps.emitToUser || require('../sockets/emitter').emitToUser;
    const sibs = siblingProfiles2112(await personProfiles(userId, role), role, userId);
    for (const s of sibs) emit(s.role, s.id, event, payload);
    return sibs.length;
  } catch (e) {
    logger.warn(`[notif.sibling] envoi aux autres profils impossible (${role}:${userId}) : ${e && e.message ? e.message : e}`);
    return 0;
  }
}

module.exports = { siblingProfiles2112, emitToSiblings2112 };
