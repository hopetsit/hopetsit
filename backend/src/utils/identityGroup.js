/**
 * v526 — Groupe d'identité multi-rôles.
 *
 * Un même humain = jusqu'à 3 documents Mongo distincts (Owner / Sitter /
 * Walker) reliés uniquement par l'email (et l'oldId legacy). Les amitiés et
 * positions live étant stockées PAR document de rôle, toute lecture qui
 * raisonne « par personne » doit matcher l'ENSEMBLE du groupe — sinon un ami
 * inscrit en sitter « disparaît » dès qu'il bascule sur son profil owner ou
 * walker (bug Daniel du 15/07/2026). Même famille de correctifs que la
 * couronne premium cross-rôle (fetchUserMini / members/nearby / premiumIds).
 *
 * identityGroup(userId) → {
 *   ids:  [String],           // tous les _id de rôle de la personne
 *   docs: [{ id, model }],    // avec leur collection ('Owner'|'Sitter'|'Walker')
 *   set:  Set<String>,        // les mêmes ids, en Set pour les checks O(1)
 * }
 * Contient TOUJOURS au moins l'id passé en entrée (fallback sûr si le doc
 * est introuvable ou si le lookup échoue).
 *
 * 01/01/2027 (NEO, build 677, défaut A3 de ZOE) — « même adresse » ne suffit plus : un profil JAMAIS CONFIRMÉ, créé à part
 * avec l'adresse de quelqu'un d'autre, n'est plus dans le groupe de la vraie personne (ni elle dans le sien). La règle
 * (samePerson676) vivait au build 676 dans conversationIdentity599, pour le chat seulement ; elle est ici, donc pour TOUS.
 * Une personne en règle garde exactement le même groupe. Coupe-circuit sans republier : CHAT_VERIFIED_676=off.
 */
const logger = require('./logger');

const confirmed676 = () => String(process.env.CHAT_VERIFIED_676 || '').trim().toLowerCase() !== 'off';
/** « Mes profils » relie les profils d'une personne : `oldId` = l'identifiant du premier (posé par elle seule). */
const linkOf676 = (d) => String(d.oldId != null ? d.oldId : d._id);

/**
 * LA RÈGLE (pure). Parmi des profils ({ _id, verified, oldId }) qui partagent une adresse ou un lien : les identifiants qui
 * sont à la même personne que `userId` ; null = rien à écarter (personne n'a confirmé cette adresse : rien ne dit qui est la
 * vraie personne, comptes anciens).
 * La vraie personne = les profils qui ne sont pas marqués « jamais confirmé », plus tous ceux reliés à l'un d'eux par
 * « Mes profils ». Un profil jamais confirmé et relié à aucun d'eux est quelqu'un d'autre, avec ses propres profils reliés.
 * 677 : le lien vaut pour TOUTE la personne (A reliée à B, même personne que C : C voit aussi A) ; avant, C ne voyait pas A.
 */
const samePerson676 = (userId, docs) => {
  const me = String(userId);
  if (!confirmed676() || !docs.some((d) => d.verified === true)) return null;
  const real = new Set(docs.filter((d) => d.verified !== false).map(linkOf676));
  const myLinks = new Set(docs.filter((d) => String(d._id) === me).map(linkOf676));
  const iAmReal = [...myLinks].some((l) => real.has(l));
  const ids = new Set([me]);
  for (const d of docs) { const l = linkOf676(d); if (myLinks.has(l) || (iAmReal && real.has(l))) ids.add(String(d._id)); }
  return ids;
};
/** Les mêmes documents, sans ceux qui ne sont pas à la même personne que `userId` (ordre gardé). Les lire avec `verified oldId`. */
const sameDocs676 = (userId, docs) => {
  const keep = samePerson676(userId, docs);
  return keep ? docs.filter((d) => keep.has(String(d._id))) : docs;
};
/** Profils lus par une adresse seule (invitation, restauration) : ceux de la vraie personne s'il y en a une, sinon tous. */
const mainDocs676 = (docs) => {
  const real = docs.find((d) => d.verified === true);
  return real ? sameDocs676(real._id, docs) : docs;
};
/** Les profils jamais confirmés créés à part, dans une liste qui porte `email verified oldId` (Set d'identifiants). Lit la base seulement s'il y a un doute. */
const apartIds676 = async (list) => {
  const doubt = confirmed676() ? (list || []).filter((d) => d && d.verified === false && d.email) : [];
  const out = new Set();
  if (!doubt.length) return out;
  const emails = [...new Set(doubt.map((d) => d.email))];
  const rows = (await Promise.all(['Owner', 'Sitter', 'Walker'].map((m) => require(`../models/${m}`)
    .find({ email: { $in: emails } }).select('email verified oldId').lean()))).flat();
  const key = (e) => String(e || '').trim().toLowerCase();
  for (const d of doubt) {
    const real = mainDocs676(rows.filter((r) => key(r.email) === key(d.email)));
    if (real.some((r) => r.verified === true) && !real.some((r) => String(r._id) === String(d._id))) out.add(String(d._id));
  }
  return out;
};

// v602 (ZOE) — « la réception des messages est molle ». La base et le serveur
// ne sont pas au même endroit (17/12/2026 : base à Paris, serveur en Virginie) : chaque aller-retour coûte, et ce groupe
// (2 allers-retours) était recalculé 3 à 4 fois pour UN message (accès,
// participant, salles des destinataires). Petit cache mémoire de 60 s (+ une
// seule requête en vol par id). Un nouveau profil du même e-mail est vu au
// plus 60 s plus tard ; `invalidateIdentityGroup()` le force.
const IDENTITY_TTL_MS = 60 * 1000;
const _idCache = new Map(); // id → { at, value } | { at, promise }
const _cacheOn = () => process.env.NODE_ENV !== 'test' || process.env.IDENTITY_CACHE_IN_TESTS === '1';
const _copy = (g) => ({ ids: [...g.ids], docs: g.docs.map((d) => ({ ...d })), set: new Set(g.set), failed: !!g.failed, ...(g.unreadable ? { unreadable: true } : {}), ...(g.apart676 ? { apart676: true } : {}) });

function invalidateIdentityGroup(userId) {
  if (userId == null) { _idCache.clear(); return; }
  _idCache.delete(String(userId));
}

async function identityGroup(userId) {
  // 657 — pendant une requête de lecture, le groupe n'est lu qu'une fois (et peut être posé en lot : requestMemo657).
  const rm657 = require('./requestMemo657');
  if (rm657.active657()) return _copy(await rm657.memo657(`ig:${String(userId)}`, () => _identityGroupCached(userId)));
  return _identityGroupCached(userId);
}

async function _identityGroupCached(userId) {
  if (!_cacheOn()) return _identityGroupUncached(userId);
  const key = String(userId);
  const now = Date.now();
  const hit = _idCache.get(key);
  if (hit && now - hit.at < IDENTITY_TTL_MS) {
    if (hit.value) return _copy(hit.value);
    if (hit.promise) return _copy(await hit.promise);
  }
  const promise = _identityGroupUncached(userId);
  _idCache.set(key, { at: now, promise });
  try {
    const value = await promise;
    // Un échec de lecture (repli sur l'id seul) n'est jamais gardé en cache.
    if (value.failed) _idCache.delete(key);
    // 677 — jamais par-dessus un oubli demandé pendant la lecture (adresse confirmée à l'instant).
    else if ((_idCache.get(key) || {}).promise === promise) _idCache.set(key, { at: now, value });
    if (_idCache.size > 5000) {
      for (const [k, v] of _idCache) if (now - v.at >= IDENTITY_TTL_MS) _idCache.delete(k);
    }
    return _copy(value);
  } catch (e) {
    _idCache.delete(key);
    throw e;
  }
}

async function _identityGroupUncached(userId, { wholeAddress676 = false, byAddress = false } = {}) {
  const Owner = require('../models/Owner');
  const Sitter = require('../models/Sitter');
  const Walker = require('../models/Walker');

  const id = String(userId);
  const ids = [id];
  const set = new Set(ids);
  const docs = [];
  let failed = false;
  let apart676 = false;
  let unreadable = false; // la base n'a pas répondu (un lien illisible, lui, laisse `failed` seul)

  try {
    const sel = 'email oldId';
    // Un identifiant mal formé n'est pas une panne ; une base muette en est une (le groupe ne sera ni gardé ni écrit).
    const miss = (e) => { if (!e || e.name !== 'CastError') { failed = true; unreadable = true; } return null; };
    const [o, s, w] = await Promise.all([
      Owner.findById(id).select(sel).lean().catch(miss),
      Sitter.findById(id).select(sel).lean().catch(miss),
      Walker.findById(id).select(sel).lean().catch(miss),
    ]);
    if (o) docs.push({ id, model: 'Owner' });
    if (s) docs.push({ id, model: 'Sitter' });
    if (w) docs.push({ id, model: 'Walker' });

    const meDoc = o || s || w;
    const or = [];
    if (meDoc && meDoc.email) or.push({ email: meDoc.email });
    if (meDoc && meDoc.oldId != null) or.push({ oldId: meDoc.oldId });
    if (or.length) {
      const read = (by) => Promise.all([
        Owner.find({ $or: by }).select('_id verified oldId').lean(),
        Sitter.find({ $or: by }).select('_id verified oldId').lean(),
        Walker.find({ $or: by }).select('_id verified oldId').lean(),
      ]);
      // 677 — un lien `oldId` illisible (vieux format) n'est pas une panne de la base. En LECTURE : profil seul, comme depuis
      // toujours (et comme le groupe lu en lot). Pour une ÉCRITURE : par l'adresse seule, plutôt que refuser ou écrire à moitié.
      const [oo, ss, ww] = await read(or).catch((e) => { if (byAddress && e && e.name === 'CastError' && meDoc.email) return read([{ email: meDoc.email }]); throw e; });
      const all676 = [...oo, ...ss, ...ww];
      const keep676 = samePerson676(id, all676);
      // « toute l'adresse » : seulement pour fermer un compte, et seulement depuis la vraie personne (groupToClose676).
      const real676 = mainDocs676(all676);
      apart676 = !!keep676 && !real676.some((d) => String(d._id) === id);
      const whole = wholeAddress676 && !apart676;
      // 21/12 (ZOE, parcours croisés) — un même _id peut exister dans DEUX collections (ancien profil propriétaire et
      // gardien au même id). Avant, le 2e document était oublié quand on partait d'un AUTRE profil (le promeneur) :
      // compteur des 3 profils faux, notifications et fils de ce profil invisibles depuis le promeneur.
      const seenDoc = new Set(docs.map((x) => `${x.model}:${x.id}`));
      const push = (arr, model) => {
        for (const d of arr) {
          const did = String(d._id);
          if (keep676 && !whole && !keep676.has(did)) continue;
          if (!set.has(did)) {
            set.add(did);
            ids.push(did);
          }
          if (!seenDoc.has(`${model}:${did}`)) {
            seenDoc.add(`${model}:${did}`);
            docs.push({ id: did, model });
          }
        }
      };
      push(oo, 'Owner');
      push(ss, 'Sitter');
      push(ww, 'Walker');
    }
  } catch (e) {
    logger.warn(`[identityGroup] lookup failed for ${id}: ${e.message}`);
    failed = true;
    if (!e || e.name !== 'CastError') unreadable = true;
  }

  return { ids, docs, set, failed, ...(unreadable ? { unreadable: true } : {}), ...(apart676 ? { apart676: true } : {}) };
}

/**
 * Le groupe pour une ÉCRITURE qui touche toute la personne (nom, téléphone, facturation, banque, e-mail, réglages) : lu en
 * base à l'instant, sans mémoire d'une minute, et qui ÉCHOUE si la base ne répond pas. Mieux vaut un refus qu'une moitié de
 * personne. CHAT_VERIFIED_676=off : comme avant (groupe en mémoire, jamais d'échec).
 */
async function personForWrite676(userId) {
  if (!confirmed676()) return identityGroup(userId);
  const g = await _identityGroupUncached(userId, { byAddress: true });
  if (g.failed) throw Object.assign(new Error('profils de la personne illisibles : rien n\'est écrit'), { code: 'PERSON_UNREADABLE' });
  return g;
}

/** Les identifiants de la personne pour un rattrapage lancé à la LECTURE (abonnements, points) : groupe en mémoire ; base muette = échec. */
async function personIds676(userId) {
  let g = await identityGroup(userId);
  if (g.failed && !g.unreadable) g = await _identityGroupUncached(userId, { byAddress: true }); // lien illisible
  if (g.failed && confirmed676()) throw Object.assign(new Error('profils de la personne illisibles'), { code: 'PERSON_UNREADABLE' });
  return g.ids;
}

/**
 * Le groupe pour FERMER ou rouvrir un compte (admin) : depuis la vraie personne, toute l'adresse, comme avant (un profil
 * jamais confirmé ne doit pas rester ouvert à quelqu'un qu'on bannit) ; depuis un profil créé à part, lui seul.
 */
async function groupToClose676(userId) {
  return _identityGroupUncached(userId, { wholeAddress676: true, byAddress: true });
}

/**
 * v573 — Set des ids (3 rôles) de la personne connectée, ou Set vide si
 * anonyme. Ne lève jamais.
 */
async function selfIdSet(req) {
  try {
    const id = req && req.user && req.user.id;
    if (!id) return new Set();
    const g = await identityGroup(id);
    return g.set;
  } catch (_) {
    return new Set();
  }
}

/**
 * v583 (lot A du 24/09, validé par Daniel le 23/09) — une conversation dont
 * l'AUTRE participant appartient à mon groupe d'identité (mes propres profils
 * propriétaire / gardien / promeneur) est une conversation avec MOI-MÊME :
 * elle ne doit pas s'afficher dans la liste. Rien n'est supprimé en base ;
 * elle est seulement retirée de la réponse.
 *
 * @param {string|null|undefined} otherPartyId  id du correspondant
 * @param {Set<string>} selfSet  ids de mes 3 rôles (selfIdSet)
 */
function isSelfConversation(otherPartyId, selfSet) {
  if (!otherPartyId || !selfSet || typeof selfSet.has !== 'function') return false;
  return selfSet.has(String(otherPartyId));
}

/**
 * Filtre une liste de conversations enrichies ({ otherParty: { id } }) :
 * retire celles avec moi-même, garde toutes les autres dans le même ordre.
 * Une entrée sans otherParty est laissée telle quelle (c'est le filtre
 * « compte supprimé » du contrôleur qui s'en charge).
 */
function excludeSelfConversations(conversations, selfSet) {
  if (!Array.isArray(conversations)) return [];
  return conversations.filter((c) => {
    const otherId = c && c.otherParty && c.otherParty.id;
    return !isSelfConversation(otherId, selfSet);
  });
}

module.exports = {
  identityGroup, invalidateIdentityGroup, selfIdSet, isSelfConversation, excludeSelfConversations,
  confirmed676, linkOf676, samePerson676, sameDocs676, mainDocs676, apartIds676, personForWrite676, personIds676, groupToClose676,
};
