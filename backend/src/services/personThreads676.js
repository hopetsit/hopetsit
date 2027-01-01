'use strict';

/**
 * 01/01/2027 (NEO, build 676, lot K, ordre de Daniel) — UNE SEULE CONVERSATION ENTRE DEUX PERSONNES, À L'ÉCRAN.
 *
 * Deux personnes peuvent avoir plusieurs FILS en base : un par sens (A propriétaire ↔ B gardien, et l'inverse, voulu
 * depuis le 21/12), parfois un fil ami. Ils RESTENT en base : rôles, compteurs et verrous justes. Ce module dit
 * seulement quels fils relient les deux mêmes PERSONNES, pour que l'app et le site 676 les montrent ensemble.
 *   · LECTURE SEULE : aucune écriture, aucune fusion, aucune donnée déplacée ;
 *   · rien ne change sans le paramètre `par=personne` ET l'interrupteur CHAT_PERSONNE_676=on (éteint par défaut) ;
 *   · « même personne » = même adresse e-mail CONFIRMÉE des deux côtés. Un profil jamais confirmé n'est regroupé avec
 *     aucun autre (l'adresse a pu être tapée par quelqu'un d'autre). L'adresse sert ici à comparer, elle ne sort jamais ;
 *   · l'accès est vérifié FIL PAR FIL (membre du fil, puis le même verrou « payer d'abord » que les routes).
 * Contrat : ~/hopetsit-social/build_676/contrat_conversations.md. Essais : tests/personThreads676.test.js.
 */
const Conversation = require('../models/Conversation');
const identity599 = require('../utils/conversationIdentity599');

const { idOf, memberIdsOf, sideOf } = identity599;
const PAR = 'personne';
const on = () => String(process.env.CHAT_PERSONNE_676 || '').trim().toLowerCase() === 'on';
/** La vue « par personne » est-elle demandée (et allumée) ? `v` = valeur du paramètre `par`. */
const wanted = (v) => on() && String(v || '').trim().toLowerCase() === PAR;
const wantedBy = (req) => wanted(req && req.query && req.query.par);

const timeOf = (c) => new Date(c.lastMessageAt || c.updatedAt || 0).getTime() || 0;
const byRecent = (a, b) => timeOf(b) - timeOf(a);

/** Clé de personne de chaque identifiant. Usage interne seulement : jamais dans une réponse ni dans un journal. */
const keysOf = async (ids) => {
  const list = [...new Set([...ids].map(String).filter(Boolean))];
  const out = new Map(list.map((id) => [id, `i:${id}`]));
  if (!list.length) return out;
  const docs = (await Promise.all(['Owner', 'Sitter', 'Walker'].map((m) =>
    require(`../models/${m}`).find({ _id: { $in: list } }).select('email verified').lean()))).flat();
  for (const d of docs) {
    if (d.verified === true && d.email) out.set(String(d._id), `e:${String(d.email).trim().toLowerCase()}`);
  }
  return out;
};

/** Ma place dans un fil : { side, role, profileId, otherRole, otherId } ; null si je n'y suis pas. */
const placeOf = (conv, mine, preferId = '') => {
  const s = sideOf(conv, mine);
  if (!s.side) return null;
  const profileId = s.myIds.includes(String(preferId)) ? String(preferId) : s.myIds[0];
  let role = 'owner';
  if (s.side === 'provider') role = idOf(conv.sitterId) ? 'sitter' : 'walker';
  if (s.side === 'participant') {
    const p = conv.participants.find((x) => idOf(x && x.userId) === profileId);
    role = String((p && p.userModel) || 'Owner').toLowerCase();
  }
  return { side: s.side, role, profileId, otherRole: s.otherRole, otherId: s.otherIds[0] || null, others: s.otherIds.length };
};

const unreadOf = (conv, mine) => {
  const s = sideOf(conv, mine);
  if (s.side === 'participant') return s.participantIndexes.reduce((n, i) => n + (conv.participants[i].unreadCount || 0), 0);
  return (s.side === 'owner' ? conv.ownerUnreadCount : conv.sitterUnreadCount) || 0;
};

/** Deux fils de même clé = les deux mêmes personnes. Au moindre doute : clé propre au fil (il reste seul). */
const groupKeyOf = (conv, mine, keys, viewerId) => {
  const p = placeOf(conv, mine, viewerId);
  if (!p || p.others !== 1 || keys.get(p.profileId) !== keys.get(String(viewerId))) return `t:${idOf(conv)}`;
  return `p:${keys.get(p.otherId)}`;
};

/** Anciens fils déjà fusionnés dans ceux-ci : Map fil → [documents]. */
const absorbedBy = async (ids) => {
  const out = new Map(ids.map((id) => [id, []]));
  let level = new Map(ids.map((id) => [id, id]));
  for (let hop = 0; hop < 3 && level.size; hop += 1) {
    // eslint-disable-next-line no-await-in-loop
    const rows = await Conversation.find({ mergedInto: { $in: [...level.keys()] } })
      .select('mergedInto ownerId sitterId walkerId').lean();
    const next = new Map();
    for (const r of rows) {
      const root = level.get(idOf(r.mergedInto));
      if (!root || out.has(idOf(r)) || out.get(root).some((x) => idOf(x) === idOf(r))) continue;
      out.get(root).push(r);
      next.set(idOf(r), root);
    }
    level = next;
  }
  return out;
};

const describeThread = (conv, mine, viewerId, absorbed = []) => {
  const p = placeOf(conv, mine, viewerId);
  return {
    conversationId: idOf(conv),
    kind: conv.friendChat === true ? 'friend' : 'booking',
    viewerSide: p.side,
    viewerRole: p.role,
    viewerProfileId: p.profileId,
    otherRole: p.otherRole,
    otherId: p.otherId,
    unreadCount: unreadOf(conv, mine),
    lastMessageAt: conv.lastMessageAt ? new Date(conv.lastMessageAt).toISOString() : null,
    aliases: absorbed.map(idOf),
  };
};

/** Mes profils confirmés ensemble (au moins celui qui est connecté). */
const trustedOf = (mine, keys, viewerId) => [...new Set([String(viewerId), ...[...mine].filter((id) => keys.get(id) === keys.get(String(viewerId)))])];

/**
 * Le verrou des routes (middleware/chatAccess.requirePaidBooking), posé à l'identique sur UN fil.
 * @returns {Promise<null|object>} null = ouvert
 */
const lockOf = (conversationId, user) => new Promise((done) => {
  let status = 200;
  const res = { status: (c) => { status = c; return res; }, json: (b) => { done({ status, ...b }); return res; } };
  const req = { params: { id: String(conversationId) }, user };
  Promise.resolve(require('../middleware/chatAccess').requirePaidBooking(req, res, () => done(null)))
    .catch(() => done({ status: 500 }));
});

/**
 * Tous les fils des deux mêmes personnes que `conversation`, vus par `viewerId`.
 * `user` donné : chaque AUTRE fil passe aussi le verrou des routes (celui demandé l'a déjà passé).
 * @returns {Promise<null|object>} null si ce lecteur n'est pas dans le fil demandé
 */
const groupFor = async ({ conversation, viewerId, user = null }) => {
  const viewer = String(viewerId || '');
  const mine = await identity599.identityIds(viewer);
  const mySide = conversation && viewer ? sideOf(conversation, mine) : { side: null };
  if (!mySide.side) return null;
  const askedId = idOf(conversation);
  let rows = [];
  if (mySide.otherIds.length === 1) {
    const inMe = { $in: [...mine] };
    const inOther = { $in: [...(await identity599.identityIds(mySide.otherIds[0]))].filter((id) => !mine.has(id)) };
    rows = await Conversation.find({
      mergedInto: null,
      clearedFor: { $nin: [...mine] }, // un fil effacé chez moi ne revient pas par un autre
      $or: [
        { ownerId: inMe, sitterId: inOther }, { ownerId: inMe, walkerId: inOther },
        { ownerId: inOther, sitterId: inMe }, { ownerId: inOther, walkerId: inMe },
        { friendChat: true, $and: [{ 'participants.userId': inMe }, { 'participants.userId': inOther }] },
      ],
    }).lean();
  }
  const all = [conversation, ...rows.filter((c) => idOf(c) !== askedId)];
  const keys = await keysOf([viewer, ...mine, ...all.flatMap((c) => [...memberIdsOf(c)])]);
  const key = groupKeyOf(conversation, mine, keys, viewer);
  const same = all.filter((c) => idOf(c) === askedId || groupKeyOf(c, mine, keys, viewer) === key);
  const locks = await Promise.all(same.map((c) => (user && idOf(c) !== askedId ? lockOf(idOf(c), user) : null)));
  const convs = same.filter((c, i) => !locks[i]).sort(byRecent);
  const absorbed = await absorbedBy(convs.map(idOf));
  return {
    askedId,
    mine,
    trusted: trustedOf(mine, keys, viewer),
    convs,
    absorbed,
    threadIds: convs.map(idOf),
    lockedThreadIds: same.filter((c, i) => locks[i]).map(idOf),
    threads: convs.map((c) => describeThread(c, mine, viewer, absorbed.get(idOf(c)))),
  };
};

/** La liste d'aujourd'hui (`rows`), une ligne par personne. `convs` = les fils lus pour la faire. */
const groupRows = async ({ rows, convs, viewerId, mine }) => {
  const viewer = String(viewerId);
  const byId = new Map(convs.map((c) => [idOf(c), c]));
  const keys = await keysOf([viewer, ...mine, ...convs.flatMap((c) => [...memberIdsOf(c)])]);
  const absorbed = await absorbedBy(rows.map((r) => String(r.id || r._id)));
  const groups = new Map();
  for (const row of rows) {
    const conv = byId.get(String(row.id || row._id));
    const key = groupKeyOf(conv, mine, keys, viewer);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ row, conv });
  }
  const conversations = [...groups.values()]
    .map((g) => g.sort((a, b) => byRecent(a.conv, b.conv)))
    .sort((a, b) => byRecent(a[0].conv, b[0].conv))
    .map((g) => ({
      ...g[0].row,
      unreadCount: g.reduce((n, x) => n + (x.row.unreadCount || 0), 0),
      threadIds: g.map((x) => idOf(x.conv)),
      threads: g.map((x) => describeThread(x.conv, mine, viewer, absorbed.get(idOf(x.conv)))),
    }));
  return { conversations, trusted: trustedOf(mine, keys, viewer) };
};

/** Les messages de tous les fils du groupe (ceux restés dans un ancien fil compris), du plus ancien au plus récent. */
const messagesOf = async (group) => {
  const Message = require('../models/Message');
  const threadOf = new Map();
  for (const [root, olds] of group.absorbed) { threadOf.set(root, root); for (const o of olds) threadOf.set(idOf(o), root); }
  const sides = new Map(group.threads.map((t) => [t.conversationId, t.viewerSide]));
  const rows = await Message.find({ conversationId: { $in: [...threadOf.keys()] } }).sort({ createdAt: 1, _id: 1 });
  return rows.map((m) => {
    const conversationId = threadOf.get(idOf(m.conversationId));
    const viewerSide = sides.get(conversationId);
    const mine = group.mine.has(idOf(m.senderId));
    const other = { owner: 'provider', provider: 'owner' }[viewerSide] || 'participant';
    const authorSide = m.senderRole === 'system' ? 'system' : (mine ? viewerSide : other);
    return { message: m, conversationId, viewerSide, authorSide };
  });
};

/** Fil d'une demande ou d'une réservation ({ ownerId, providerId, viewerSide }) ; null s'il n'existe pas. */
const threadOfPair = (group, pair) => {
  if (!pair) return null;
  const fits = (c) => idOf(c.ownerId) === pair.ownerId && (idOf(c.sitterId) || idOf(c.walkerId)) === pair.providerId;
  const exact = group.convs.find((c) => c.friendChat !== true && fits(c))
    || group.convs.find((c) => (group.absorbed.get(idOf(c)) || []).some(fits));
  if (exact) return idOf(exact);
  const sameSide = group.threads.find((t) => t.kind === 'booking' && t.viewerSide === pair.viewerSide);
  return sameSide ? sameSide.conversationId : null;
};

/**
 * Écrire au nom de MON PROFIL DANS CE FIL : à placer après requireAuth (et après le verrou). L'autre personne me voit
 * ainsi avec le bon rôle, et la modération lit le bon profil. Trois conditions, toutes vérifiées ici :
 *   1. les deux profils sont à la même personne, adresse CONFIRMÉE des deux côtés (sinon la demande passe telle quelle) ;
 *   2. le profil du fil est EN RÈGLE (le profil connecté, lui, a été vérifié par requireAuth) : une suspension rangée
 *      sur un seul profil ne se contourne pas par le profil frère ;
 *   3. aucun des deux n'est en pause de messages (CHAT_PAUSED_1912).
 */
const actInThread = async (req, res, next) => {
  if (!wantedBy(req)) return next();
  try {
    const conv = req.chatConversation602 || await identity599.resolveConversation(req.params.id, {
      select: 'ownerId sitterId walkerId friendChat participants mergedInto', lean: true,
    });
    const viewer = String(req.user.id);
    const mine = await identity599.identityIds(viewer);
    const place = conv ? placeOf(conv, mine, viewer) : null;
    if (!place) return next(); // pas dans ce fil : la route refuse comme d'habitude
    const keys = await keysOf([viewer, ...mine]);
    if (keys.get(place.profileId) !== keys.get(viewer)) return next();
    const Model = require(`../models/${{ owner: 'Owner', sitter: 'Sitter', walker: 'Walker' }[place.role]}`);
    const profile = await Model.findById(place.profileId).select('status').lean();
    if (!profile || (profile.status && profile.status !== 'active')) {
      return res.status(403).json({
        error: profile && profile.status === 'suspended' ? 'Account suspended. Please contact support.' : 'Account banned.',
        code: 'PROFILE_NOT_ACTIVE',
      });
    }
    if (req.method !== 'DELETE') {
      const { assertNotPaused } = require('./chatPause1912');
      await assertNotPaused(viewer);
      await assertNotPaused(place.profileId);
    }
    req.person676 = { viewerId: viewer, viewerRole: String(req.user.role || '').toLowerCase(), trusted: new Set(trustedOf(mine, keys, viewer)) };
    req.params.id = idOf(conv);
    req.user = { ...req.user, id: place.profileId, role: place.role };
    return next();
  } catch (e) {
    if (e && e.name === 'CastError') return next(); // la route répond comme d'habitude
    if (e && e.status) return res.status(e.status).json({ error: e.message, ...(e.code ? { code: e.code } : {}) });
    return next(e);
  }
};

/**
 * L'anti-spam du chat ne regarde que les PROPRIÉTAIRES. Quelqu'un connecté en propriétaire qui écrit, ici, au nom de son
 * profil gardien reste compté sur son profil propriétaire, comme avant ce build. Lève la pause s'il y a lieu ; rend la
 * fonction à appeler une fois le message écrit.
 */
const spamGuard = async (req, conv, body) => {
  const p = req.person676;
  const nothing = () => {};
  if (!p || p.viewerRole !== 'owner' || req.user.role === 'owner' || !conv || conv.friendChat === true) return nothing;
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text) return nothing;
  const paid = await require('./conversationService').hasValidPaidBooking(idOf(conv.ownerId), idOf(conv.sitterId), idOf(conv.walkerId));
  const risk = { senderRole: 'owner', senderId: p.viewerId, conversationId: conv._id, body: text, paid };
  const pause = require('./chatPause1912');
  await pause.guardBefore(risk);
  return () => pause.lookAfter(risk);
};

/** Message renvoyé à celui qui vient d'écrire : « à moi », vu par le profil connecté. */
const echo = (req, message) => {
  if (!req.person676 || !message) return message;
  const plain = typeof message.toObject === 'function' ? message.toObject() : message;
  return identity599.personalizeMessage(plain, req.person676.trusted, req.person676.viewerId);
};

module.exports = { PAR, on, wanted, wantedBy, groupFor, groupRows, messagesOf, threadOfPair, actInThread, spamGuard, echo };
