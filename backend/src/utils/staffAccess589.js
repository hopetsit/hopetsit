/**
 * v589 — « les gens que je mets staff dans l'admin peuvent cliquer sur les
 * abonnements sans payer, PawBoost gratuit par exemple, juste le staff »
 * (Daniel, 26/09). Le badge staff est posé dans l'admin sur UN profil ; il
 * vaut pour la PERSONNE (ses 3 profils). Avant, les achats ne regardaient que
 * le profil actif : un staff passé sur un autre profil payait.
 */
async function isStaffPerson(userId) {
  const id = String(userId || '');
  if (!id) return false;
  // 657 — une seule lecture par requête, et les profils lus ensemble (avant : l'un après l'autre).
  const rm657 = require('./requestMemo657');
  if (rm657.active657()) return rm657.memo657(`staff:${id}`, () => _isStaffPersonFast657(id));
  return _isStaffPerson(id);
}

/** 657 — même réponse que _isStaffPerson, les profils lus en parallèle. */
async function _isStaffPersonFast657(id) {
  const { identityGroup } = require('./identityGroup');
  const MODELS = {
    Owner: require('../models/Owner'),
    Sitter: require('../models/Sitter'),
    Walker: require('../models/Walker'),
  };
  const g = await identityGroup(id);
  const docs = g.docs.length ? g.docs : [{ id, model: 'Owner' }, { id, model: 'Sitter' }, { id, model: 'Walker' }];
  const found = await Promise.all(docs.map((d) => {
    const M = MODELS[d.model];
    if (!M) return null;
    return M.findById(d.id).select('isStaff').lean().catch(() => null); // profil illisible : on continue
  }));
  return found.some((doc) => doc && doc.isStaff === true);
}

async function _isStaffPerson(id) {
  const { identityGroup } = require('./identityGroup');
  const MODELS = {
    Owner: require('../models/Owner'),
    Sitter: require('../models/Sitter'),
    Walker: require('../models/Walker'),
  };
  const g = await identityGroup(id);
  const docs = g.docs.length ? g.docs : [{ id, model: 'Owner' }, { id, model: 'Sitter' }, { id, model: 'Walker' }];
  for (const d of docs) {
    try {
      const M = MODELS[d.model];
      if (!M) continue;
      const doc = await M.findById(d.id).select('isStaff').lean();
      if (doc && doc.isStaff === true) return true;
    } catch (_) {/* profil illisible : on continue */}
  }
  return false;
}

module.exports = { isStaffPerson };
