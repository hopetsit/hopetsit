'use strict';

/**
 * 27/12/2026 (LEO pour SAM, ordre écrit de Daniel : « Oui, sur le site ») — LE DERNIER MESSAGE DU CANDIDAT SUR SA CARTE.
 *
 * Mesure du 27/12 (152 conversations, du 22/11 au 27/12) : 47 propriétaires ont reçu un message d'un gardien, 11 ont
 * répondu. Les autres regardent la liste de leurs candidats sans jamais ouvrir « Messages », et le message n'était pas
 * sur cette liste. La liste des candidatures du PROPRIÉTAIRE (GET /applications/my) porte donc, sur chaque candidature
 * en attente ou choisie pour laquelle ce prestataire lui a écrit :
 *
 *   providerMessage: { text, at, unread, conversationId [, more: true] }
 *
 *   · text           : son dernier message TEXTE, tel que le chat le montre (le texte enregistré : numéros, e-mails et
 *                      liens y sont déjà remplacés par [MASQUÉ] à l'envoi) ; 1 500 caractères au plus (`more` s'il est coupé) ;
 *   · at             : date du message (ISO) ;
 *   · unread         : le propriétaire n'a ni ouvert le fil depuis, ni répondu après ;
 *   · conversationId : le fil où répondre (fil canonique, v599).
 *
 * Pas de message de ce prestataire → pas de champ : la carte ne change pas.
 *
 * Jamais : une ligne automatique (`senderRole: 'system'` : paiement, « a retiré sa proposition », rappel
 * `pay_reminder_2412`, message de l'équipe, aide), une carte (rencontre gratuite, suivi en direct, téléphone, adresse,
 * code de remise : reconnues à `type` ou à `metadata`), une photo ou un vocal sans texte, un message supprimé
 * (`deletedAt`), un fil que le propriétaire a effacé de sa liste (`clearedFor`).
 *
 * Par PERSONNE (v599) : chacun peut écrire depuis n'importe lequel de ses profils. Le côté d'un message se lit donc sur
 * l'expéditeur (un des profils du propriétaire = côté propriétaire), jamais sur `senderRole` ; et le fil peut être
 * rangé sous l'AUTRE profil du prestataire (candidat promeneur, fil ouvert quand il était gardien).
 *
 * Lecture GROUPÉE pour toute la liste, jamais une requête par candidat : les fils du propriétaire (1), les messages (2,
 * ensemble) ; plus une lecture, rare, pour un fil fusionné ailleurs ou un autre profil du même prestataire. Aucune
 * écriture (lire ici ne marque rien comme lu). Ne bloque jamais la liste : en panne → champ absent.
 * Coupe-circuit sans republier : CAND_MSG_2712=off → champ absent, page comme avant.
 */
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const MAX_TEXT = 1500;
const MAX_THREADS = 400;
const STATUSES = new Set(['pending', 'accepted']);

const enabled = () => String(process.env.CAND_MSG_2712 || '').trim().toLowerCase() !== 'off';
const idOf = (v) => (v && typeof v === 'object' ? String(v._id || v.id || '') : String(v || ''));
const isId = (s) => /^[a-f0-9]{24}$/i.test(String(s || ''));
const oid = (s) => new mongoose.Types.ObjectId(String(s));
const ms = (d) => { const t = d ? new Date(d).getTime() : NaN; return Number.isFinite(t) ? t : 0; };
const providerOf = (thread) => idOf(thread && thread.sitterId) || idOf(thread && thread.walkerId);
/** Clés « personne » d'un profil (e-mail, ancien identifiant) : deux profils qui en partagent une sont le même humain. */
const personKeys = (doc) => {
  const keys = [];
  if (doc && doc.email) keys.push(`e:${String(doc.email).trim().toLowerCase()}`);
  if (doc && doc.oldId != null && doc.oldId !== '') keys.push(`o:${String(doc.oldId)}`);
  return keys;
};
const THREAD_FIELDS = 'ownerId sitterId walkerId friendChat mergedInto ownerUnreadCount ownerLastReadAt clearedFor lastMessageAt';

/** Le texte tel qu'il est enregistré, coupé proprement s'il est très long. */
function shownText(body) {
  const text = String(body || '').trim();
  if (text.length <= MAX_TEXT) return { text, more: false };
  return { text: `${text.slice(0, MAX_TEXT).replace(/[\uD800-\uDBFF]$/, '').trimEnd()}…`, more: true };
}

/**
 * Lit, pour les candidatures d'un propriétaire, le dernier message texte de chaque prestataire.
 * @param {object[]} raws    candidatures (documents peuplés : sitterId / walkerId)
 * @param {string}   ownerId le propriétaire connecté (jamais lu dans la requête)
 * @returns {Promise<Map<string, object>>} id de candidature → providerMessage ; ne rejette JAMAIS
 */
async function read2712(raws, ownerId) {
  const found = new Map();
  try {
    const me = String(ownerId || '');
    if (!enabled() || !isId(me)) return found;

    const cards = [];
    for (const r of raws || []) {
      if (!r || !r._id || !STATUSES.has(String(r.status || ''))) continue;
      const doc = r.walkerId || r.sitterId;
      const providerId = idOf(doc);
      if (!isId(providerId)) continue;
      cards.push({ appId: String(r._id), providerId, keys: personKeys(doc && typeof doc === 'object' ? doc : null) });
    }
    if (!cards.length) return found;

    const Conversation = require('../models/Conversation');
    const Message = require('../models/Message');
    const mineOid = oid(me);
    // Les deux branches reprennent la condition des index partiels (propriétaire + gardien, propriétaire + promeneur).
    const [mine, firstThreads] = await Promise.all([
      require('../utils/identityGroup').identityGroup(me).then((g) => g.set).catch(() => new Set([me])),
      Conversation.find({
        friendChat: { $ne: true },
        $or: [{ ownerId: mineOid, sitterId: { $type: 'objectId' } }, { ownerId: mineOid, walkerId: { $type: 'objectId' } }],
      }).select(THREAD_FIELDS).sort({ lastMessageAt: -1 }).limit(MAX_THREADS).lean(),
    ]);
    if (!firstThreads.length) return found;
    mine.add(me);

    const byId = new Map(firstThreads.map((t) => [String(t._id), t]));
    // Fil fusionné (v599) : ses messages ont été déplacés dans le fil gardé. S'il n'est pas déjà lu, on le lit (rare).
    for (let hop = 0; hop < 2; hop += 1) {
      const missing = [...new Set([...byId.values()].map((t) => idOf(t.mergedInto)).filter((x) => isId(x) && !byId.has(x)))];
      if (!missing.length) break;
      // eslint-disable-next-line no-await-in-loop
      const more = await Conversation.find({ _id: { $in: missing.map(oid) } }).select(THREAD_FIELDS).lean();
      if (!more.length) break;
      for (const t of more) byId.set(String(t._id), t);
    }
    /** Le fil gardé, s'il est bien un fil où CE propriétaire est le propriétaire et qu'il ne l'a pas effacé. */
    const canonical = (thread) => {
      let cur = thread;
      for (let hop = 0; hop < 4 && cur && isId(idOf(cur.mergedInto)); hop += 1) cur = byId.get(idOf(cur.mergedInto)) || null;
      if (!cur || isId(idOf(cur.mergedInto)) || cur.friendChat === true || !mine.has(idOf(cur.ownerId))) return null;
      if ((cur.clearedFor || []).some((x) => mine.has(String(x)))) return null;
      return cur;
    };

    // Chaque fil rangé sous l'identifiant de son prestataire (direct), puis sous la personne (autre profil).
    const threadsOf = new Map(); // id du prestataire de la candidature → Set d'ids de fils gardés
    const add = (providerId, thread) => {
      const keep = canonical(thread);
      if (!keep) return;
      if (!threadsOf.has(providerId)) threadsOf.set(providerId, new Set());
      threadsOf.get(providerId).add(String(keep._id));
    };
    const wanted = new Set(cards.map((c) => c.providerId));
    const strangers = [];
    for (const t of firstThreads) {
      const p = providerOf(t);
      if (wanted.has(p)) add(p, t);
      else if (isId(p)) strangers.push(t);
    }
    const orphans = cards.filter((c) => !threadsOf.has(c.providerId) && c.keys.length);
    if (orphans.length && strangers.length) {
      const ids = [...new Set([...strangers.map(providerOf), ...orphans.map((c) => c.providerId)].filter(isId))].map(oid);
      const [sitters, walkers] = await Promise.all([
        require('../models/Sitter').find({ _id: { $in: ids } }).select('email oldId verified').lean(),
        require('../models/Walker').find({ _id: { $in: ids } }).select('email oldId verified').lean(),
      ]);
      const keysOf = new Map();
      for (const d of [...sitters, ...walkers]) keysOf.set(String(d._id), [...(keysOf.get(String(d._id)) || []), ...personKeys(d)]);
      // 677 — un profil jamais confirmé créé à part n'est pas le candidat qui a la même adresse : son message ne va pas sur sa carte.
      const apart677 = await require('../utils/identityGroup').apartIds676([...sitters, ...walkers]);
      for (const t of strangers) {
        const keys = keysOf.get(providerOf(t)) || [];
        if (!keys.length) continue;
        for (const c of orphans) if (c.keys.some((k) => keys.includes(k)) && apart677.has(String(c.providerId)) === apart677.has(providerOf(t))) add(c.providerId, t);
      }
    }
    const convIds = [...new Set([...threadsOf.values()].flatMap((s) => [...s]))];
    if (!convIds.length) return found;

    const mineIds = [...mine].filter(isId).map(oid);
    const human = { conversationId: { $in: convIds.map(oid) }, senderRole: { $in: ['owner', 'sitter', 'walker'] }, deletedAt: null };
    const [fromProvider, fromOwner] = await Promise.all([
      Message.aggregate([
        { $match: { ...human, senderId: { $nin: mineIds }, type: { $in: ['text', null] }, metadata: null, body: { $type: 'string', $ne: '' } } },
        { $sort: { createdAt: -1 } },
        { $group: { _id: '$conversationId', body: { $first: '$body' }, createdAt: { $first: '$createdAt' }, readAt: { $first: '$readAt' } } },
      ]),
      Message.aggregate([
        { $match: { ...human, senderId: { $in: mineIds } } },
        { $group: { _id: '$conversationId', at: { $max: '$createdAt' } } },
      ]),
    ]);
    const lastOf = new Map(fromProvider.map((m) => [String(m._id), m]));
    const answeredAt = new Map(fromOwner.map((m) => [String(m._id), ms(m.at)]));

    for (const c of cards) {
      let best = null;
      for (const convId of threadsOf.get(c.providerId) || []) {
        const m = lastOf.get(convId);
        if (m && String(m.body || '').trim() && (!best || ms(m.createdAt) > ms(best.m.createdAt))) best = { m, convId };
      }
      if (!best) continue;
      const thread = byId.get(best.convId);
      const at = ms(best.m.createdAt);
      const answered = (answeredAt.get(best.convId) || 0) > at;
      const seen = !!best.m.readAt || !(Number(thread && thread.ownerUnreadCount) > 0) || ms(thread && thread.ownerLastReadAt) >= at;
      const { text, more } = shownText(best.m.body);
      found.set(c.appId, {
        text, at: new Date(at).toISOString(), unread: !answered && !seen, conversationId: best.convId, ...(more ? { more: true } : {}),
      });
    }
  } catch (e) {
    logger.warn(`[candMsg2712] dernier message des candidats non lu : ${e && e.message ? e.message : e}`);
    found.clear();
  }
  return found;
}

/** Pose `providerMessage` sur les candidatures sérialisées ; sans message, l'objet est rendu tel quel. */
function attach2712(out, found) {
  if (!Array.isArray(out) || !found || !found.size) return out;
  return out.map((a) => {
    const m = a && typeof a === 'object' ? found.get(String(a.id || a._id || '')) : null;
    return m ? { ...a, providerMessage: m } : a;
  });
}

module.exports = { read2712, attach2712, enabled, MAX_TEXT };
