'use strict';

/**
 * 18/12/2026 (BOB, signalé par PAM) — qui ne doit jamais sortir d'une recherche « près de toi ».
 *  - compte suspendu ou bloqué par l'admin : la recherche par ville des gardiens ne le vérifiait pas ;
 *  - personne que j'ai bloquée, ou qui m'a bloqué (la réservation serait refusée ensuite), sur ses 3 profils.
 */
const logger = require('./logger');

const isClosedAccount = (doc) => ['suspended', 'banned'].includes(String((doc && doc.status) || 'active'));

/** Ids des personnes bloquées d'un côté ou de l'autre ; Set vide si non connecté ou en cas de panne. */
async function blockedPeople(selfIds) {
  const mine = [...(selfIds || [])];
  if (!mine.length) return new Set();
  try {
    const rows = await require('../models/Block').find({ $or: [{ blockerId: { $in: mine } }, { blockedId: { $in: mine } }] })
      .select('blockerId blockedId').lean();
    const others = new Set(rows.flatMap((r) => [String(r.blockerId), String(r.blockedId)]).filter((id) => !mine.includes(id)));
    const { identityIds } = require('./conversationIdentity599');
    const groups = await Promise.all([...others].map((id) => identityIds(id).catch(() => new Set([id]))));
    return new Set(groups.flatMap((g) => [...g].map(String)));
  } catch (e) {
    logger.warn(`[nearbyHidden1812] blocages non lus : ${e.message}`);
    return new Set();
  }
}

module.exports = { isClosedAccount, blockedPeople };
