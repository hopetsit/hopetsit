'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4) — comptes de TEST pour les pages Finances : même règle que tout l'admin
 * (utils/userCounts.isInternalDoc : staff, « +test », hopetsit@, dadaciao84@, sonde, robots Google). Une réservation
 * est « test » si le propriétaire OU le prestataire est un compte de test. Lecture seule.
 */
const { isInternalDoc } = require('../utils/userCounts');

const plain = (v) => { try { return require('../utils/encryption').decrypt(v); } catch (_) { return v; } };

async function loadTestIds({ Owner, Sitter, Walker }) {
  const ids = new Set();
  const names = new Map(); // id → nom affichable (jamais l'e-mail)
  for (const M of [Owner, Sitter, Walker]) {
    if (!M) continue;
    // eslint-disable-next-line no-await-in-loop
    const docs = await M.find({}).select('_id email isStaff name robot1912 isRobot').lean().catch(() => []);
    for (const d of docs) {
      names.set(String(d._id), d.name || '');
      if (isInternalDoc(d, plain(d.email))) ids.add(String(d._id));
    }
  }
  const isTestId = (v) => !!v && ids.has(String(v._id || v));
  return {
    ids,
    names,
    isTestId,
    isTestBooking: (b) => isTestId(b.ownerId) || isTestId(b.sitterId) || isTestId(b.walkerId),
    isTestLine: (l) => isTestId(l.userId) || (l.userEmail && isInternalDoc({}, plain(l.userEmail))),
  };
}

module.exports = { loadTestIds };
