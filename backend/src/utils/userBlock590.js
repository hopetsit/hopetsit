/**
 * v590 — Daniel (26/09) : « rajoute dans Utilisateurs Bloquer et un onglet
 * Profils bloqués sous Promotions, pour éviter les spams si on m'attaque de
 * bots ». Bloquer = `status: 'banned'` sur les 3 profils de la personne
 * (même e-mail) : le middleware d'auth et le login refusent déjà un compte
 * banni (« Account banned. »). Rien n'est supprimé : Débloquer rend l'accès.
 */
const MODELS = () => ({
  owner: require('../models/Owner'),
  sitter: require('../models/Sitter'),
  walker: require('../models/Walker'),
});
const MODEL_ROLE = { Owner: 'owner', Sitter: 'sitter', Walker: 'walker' };

/** Tous les profils (rôle + id) de la personne qui porte ce profil. */
async function personProfiles(role, id) {
  // 677 — bloquer la vraie personne ferme toute son adresse (comme avant) ; bloquer un profil jamais confirmé créé à part
  // avec l'adresse de quelqu'un ne ferme que lui, plus la vraie personne (utils/identityGroup.groupToClose676).
  const ig = require('./identityGroup');
  const g = await ig.identityGroup(String(id));
  const extra = g.apart676 ? [] : (await ig.groupToClose676(String(id))).docs.filter((d) => !g.docs.some((x) => x.model === d.model && String(x.id) === String(d.id)));
  const list = [...g.docs, ...extra].map((d) => ({ role: MODEL_ROLE[d.model], id: d.id })).filter((d) => d.role);
  if (!list.some((d) => d.id === String(id))) list.push({ role, id: String(id) });
  return list;
}

async function setBlocked(role, id, blocked, reason = '') {
  const M = MODELS();
  if (!M[role]) return { ok: false, status: 400, error: 'rôle inconnu' };
  if (!(await M[role].exists({ _id: id }))) return { ok: false, status: 404, error: 'profil introuvable' };
  const profiles = await personProfiles(role, id);
  const update = blocked
    ? { status: 'banned', banReason: String(reason || '').slice(0, 300), bannedAt: new Date() }
    : { status: 'active', banReason: '', bannedAt: null };
  const done = [];
  for (const p of profiles) {
    // eslint-disable-next-line no-await-in-loop
    const r = await M[p.role].updateOne({ _id: p.id }, { $set: update });
    if (r.matchedCount) done.push(p);
  }
  // 28/12/2026 — profils bloqués : leurs connexions en temps réel sont fermées tout de suite (jamais bloquant).
  if (blocked) { for (const p of done) { try { require('../sockets/emitter').disconnectUser2812(p.role, p.id); } catch (_) { /* jamais bloquant */ } } }
  // 29/12/2026 (ordre de Daniel) — ses publications en ligne suivent : masquées au blocage, et celles-là seulement
  // remises en ligne au déblocage (utils/blockedPosts2912 ; jamais bloquant, la réponse ne change pas).
  try { await require('./blockedPosts2912').sync(role, id); } catch (_) { /* jamais bloquant */ }
  return { ok: true, blocked, profiles: done };
}

/**
 * 28/12/2026 (BOB, décision écrite de Daniel : « Oui, toute la personne ») — SUSPENDRE, BANNIR ou RÉACTIVER un profil
 * agit sur TOUS les profils de la personne (même e-mail), comme « Bloquer » le faisait déjà.
 * Constat de ZOE (vrai client) : profil gardien banni par /admin/users/:id/ban, la même personne connectée avec son
 * profil propriétaire recevait encore en direct les messages adressés au gardien banni, et gardait tout l'accès de
 * son autre profil.
 * La route de l'admin a déjà traité le profil demandé ; cette fonction ne traite que les AUTRES profils de la personne :
 *   - suspend    : les autres profils en règle passent « suspended » (un profil déjà banni reste banni) ;
 *   - ban        : les autres profils passent « banned » ;
 *   - reactivate : ne lève qu'une SUSPENSION. Seuls repassent « active » les autres profils SUSPENDUS avec le même
 *                  motif que le profil réactivé (`was`, lu par la route AVANT sa mise à jour). Un profil fermé pour
 *                  une autre raison reste fermé : c'est une autre décision de l'admin. Un profil BANNI n'est jamais
 *                  rouvert par ici (recommandation de ZOE, 29/12) : lever un bannissement — dont le blocage
 *                  automatique — reste derrière « Débloquer » et son motif obligatoire. Si le profil réactivé
 *                  n'était pas suspendu, rien n'est propagé.
 * Garde-fou : une personne a AU PLUS un profil par rôle. Si le regroupement en trouve davantage, il s'est trompé :
 * rien n'est propagé (on ne bloque jamais un inconnu), et une ligne part au journal.
 * Le regroupement est relu en base à chaque appel (pas de mémoire d'une minute : un profil créé à l'instant compte).
 * Chaque autre profil touché est écrit au journal (rôle et identifiant).
 * Jamais d'exception. Coupe-circuit sans republier : PERSON_STATUS_2812=off (retour à « un seul profil »).
 * Ce regroupement « même e-mail = même personne » ne tient que depuis la fermeture de la prise de compte par
 * l'inscription (utils/signupSibling2912, 29/12) : les deux vont ensemble.
 */
async function setPersonStatus2812(role, id, action, reason = '', was = null) {
  const out = { ok: true, action, profiles: [], skipped: '' };
  try {
    if (String(process.env.PERSON_STATUS_2812 || '').trim().toLowerCase() === 'off') return { ...out, skipped: 'off' };
    const M = MODELS();
    if (!M[role] || !['suspend', 'ban', 'reactivate'].includes(action)) return { ...out, ok: false, skipped: 'bad_input' };
    const motif = String(reason); // la même écriture que les routes (`String(reason)`), pour que le motif soit bien « le même » partout
    let wasStatus = ''; let wasReason = '';
    if (action === 'reactivate') {
      wasStatus = String((was && was.status) || '');
      wasReason = String((was && was.banReason) || '');
      if (wasStatus !== 'suspended') return { ...out, skipped: wasStatus === 'banned' ? 'banned_needs_unblock' : 'not_blocked' };
    }
    try { require('./identityGroup').invalidateIdentityGroup(String(id)); } catch (_) { /* pas de mémoire à vider */ }
    const all = await personProfiles(role, id);
    const perRole = {};
    for (const p of all) perRole[p.role] = (perRole[p.role] || 0) + 1;
    if (all.length > 3 || Object.values(perRole).some((n) => n > 1)) {
      require('./logger').warn(`[admin] ${action} ${role} ${id} : ${all.length} profils trouvés pour une seule personne — rien n'est propagé aux autres profils`);
      return { ...out, skipped: 'ambiguous' };
    }
    const others = all.filter((p) => !(p.role === role && String(p.id) === String(id)));
    for (const p of others) {
      let filter; let update;
      if (action === 'suspend') { filter = { _id: p.id, status: { $nin: ['suspended', 'banned'] } }; update = { status: 'suspended', banReason: motif }; }
      else if (action === 'ban') { filter = { _id: p.id, status: { $ne: 'banned' } }; update = { status: 'banned', banReason: motif, bannedAt: new Date() }; }
      else {
        // Suspendu, avec le même motif que le profil réactivé (un motif vide vaut pour « » comme pour absent).
        filter = { _id: p.id, status: 'suspended', ...(wasReason ? { banReason: wasReason } : { banReason: { $in: ['', null] } }) };
        update = { status: 'active', banReason: '', bannedAt: null };
      }
      // eslint-disable-next-line no-await-in-loop
      const r = await M[p.role].updateOne(filter, { $set: update });
      if (r.modifiedCount) out.profiles.push(p);
    }
    if (out.profiles.length) {
      require('./logger').info(`[admin] ${action} ${role} ${id} : autre(s) profil(s) de la même personne traité(s) → ${out.profiles.map((p) => `${p.role} ${p.id}`).join(', ')}`);
    }
    if (action !== 'reactivate') {
      for (const p of out.profiles) { try { require('../sockets/emitter').disconnectUser2812(p.role, p.id); } catch (_) { /* jamais bloquant */ } }
    }
    return out;
  } catch (e) {
    try { require('./logger').warn(`[admin] ${action} ${role} ${id} : autres profils non traités (${e && e.message})`); } catch (_) { /* rien */ }
    return { ...out, ok: false, skipped: 'error' };
  }
}

/** Profils bloqués (bannis ou suspendus), les plus récents d'abord. */
async function listBlocked({ limit = 500 } = {}) {
  const M = MODELS();
  const sel = 'name email status banReason bannedAt city country createdAt';
  const all = [];
  for (const role of Object.keys(M)) {
    // eslint-disable-next-line no-await-in-loop
    const docs = await M[role].find({ status: { $in: ['banned', 'suspended'] } })
      .select(sel).sort({ bannedAt: -1 }).limit(limit).lean();
    for (const d of docs) all.push({ ...d, role });
  }
  all.sort((a, b) => new Date(b.bannedAt || 0) - new Date(a.bannedAt || 0));
  return all.slice(0, limit);
}

module.exports = { setBlocked, listBlocked, personProfiles, setPersonStatus2812 };
