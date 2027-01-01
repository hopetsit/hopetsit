/**
 * v599 (ZOE, 29/09/2026) — UNE conversation par paire de PERSONNES.
 *
 * Constat sur la prod (captures du frère de Daniel, 28/09) : « Daniel C »
 * apparaissait DEUX fois dans la liste de John. Un humain = jusqu'à 3
 * documents (Owner / Sitter / Walker) reliés par l'e-mail ; chaque parcours
 * (réservation, candidature, bouton 💬 ami, suivi en direct) ouvrait SA
 * conversation sur SA paire d'ids de rôle. Résultat : 3 fils John ↔ Daniel
 * (ami owner↔owner avec les vocaux, réservation John-owner ↔ Daniel-sitter
 * avec « Demande de suivi en direct », réservation Daniel-owner ↔ John-walker),
 * et des messages que Daniel ne voyait pas depuis son profil propriétaire.
 *
 * Ce module donne au serveur une vue « par personne » :
 *   - sideOf(conv, mesIds)            : de quel côté de la conversation je suis ;
 *   - isMemberByIdentity(conv, mesIds): accès à la conversation (tous rôles) ;
 *   - resolveConversation(id)         : suit `mergedInto` (fil fusionné → fil
 *                                       canonique), pour que l'app 598 qui
 *                                       garde un ancien id continue de marcher ;
 *   - findConversationBetweenPersons  : réutilise un fil existant avant d'en
 *                                       créer un nouveau ;
 *   - mergeDuplicatesFor(mesIds)      : fusion paresseuse et idempotente des
 *                                       doublons d'une personne (déclenchée à
 *                                       la lecture de sa liste) : les messages
 *                                       sont DÉPLACÉS, jamais supprimés ;
 *   - personalizeMessage              : `mine` + `senderId` vu par le lecteur
 *                                       (l'app 598 décide « à moi » par
 *                                       senderId == mon id de rôle courant).
 *
 * Compatibilité app 598 : aucun contrat changé, champs ajoutés seulement.
 */
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { identityGroup } = require('./identityGroup');
const logger = require('./logger');

const idOf = (v) => (v ? String(v._id || v.id || v) : '');

/** Tous les ids (String) présents dans une conversation, quel que soit le type. */
const memberIdsOf = (conversation) => {
  const out = new Set();
  if (!conversation) return out;
  for (const v of [conversation.ownerId, conversation.sitterId, conversation.walkerId]) {
    const id = idOf(v);
    if (id) out.add(id);
  }
  if (Array.isArray(conversation.participants)) {
    for (const p of conversation.participants) {
      const id = idOf(p && p.userId);
      if (id) out.add(id);
    }
  }
  return out;
};

const toSet = (ids) => {
  if (ids instanceof Set) return ids;
  if (Array.isArray(ids)) return new Set(ids.map(String));
  if (ids && typeof ids.has === 'function') return ids;
  return new Set(ids ? [String(ids)] : []);
};

/** Vrai si l'un de mes ids (tous rôles) est membre de la conversation. */
const isMemberByIdentity = (conversation, myIds) => {
  const mine = toSet(myIds);
  for (const id of memberIdsOf(conversation)) if (mine.has(id)) return true;
  return false;
};

/**
 * De quel côté suis-je ?
 *   { side: 'owner' | 'provider' | 'participant' | null,
 *     myIds: [ids de MOI dans ce fil], otherIds: [ids de l'AUTRE dans ce fil],
 *     otherRole: 'owner' | 'sitter' | 'walker' | null,
 *     participantIndexes: [index de mes entrées participants[]] }
 * Une conversation avec moi-même (les deux côtés sont à moi) renvoie
 * side = 'owner'/'participant' avec otherIds vide : l'appelant décide.
 */
const sideOf = (conversation, myIds) => {
  const mine = toSet(myIds);
  const res = { side: null, myIds: [], otherIds: [], otherRole: null, participantIndexes: [] };
  if (!conversation) return res;
  if (conversation.friendChat === true && Array.isArray(conversation.participants)) {
    conversation.participants.forEach((p, i) => {
      const id = idOf(p && p.userId);
      if (!id) return;
      if (mine.has(id)) {
        res.myIds.push(id);
        res.participantIndexes.push(i);
      } else {
        res.otherIds.push(id);
        if (!res.otherRole) res.otherRole = String(p.userModel || 'Owner').toLowerCase();
      }
    });
    res.side = res.myIds.length ? 'participant' : null;
    return res;
  }
  const ownerId = idOf(conversation.ownerId);
  const providerId = idOf(conversation.sitterId) || idOf(conversation.walkerId);
  const providerRole = idOf(conversation.sitterId) ? 'sitter' : (idOf(conversation.walkerId) ? 'walker' : null);
  const iAmOwner = ownerId && mine.has(ownerId);
  const iAmProvider = providerId && mine.has(providerId);
  if (iAmOwner) {
    res.side = 'owner';
    res.myIds.push(ownerId);
    if (providerId && !mine.has(providerId)) { res.otherIds.push(providerId); res.otherRole = providerRole; }
  } else if (iAmProvider) {
    res.side = 'provider';
    res.myIds.push(providerId);
    if (ownerId && !mine.has(ownerId)) { res.otherIds.push(ownerId); res.otherRole = 'owner'; }
  }
  return res;
};

/**
 * 21/12/2026 (BOB, Daniel : « si y a plusieurs réservations entre les mêmes propriétaire, gardien et promeneur,
 * faut pas que ça bug ») — UN FIL PAR SENS. v599 fusionnait aussi deux fils de sens opposés (John propriétaire ↔
 * Daniel gardien, et Daniel propriétaire ↔ John gardien) : le fil gardé imposait ses rôles, John restait « gardien »
 * (bleu) dans une réservation où il était propriétaire. Désormais deux fils « réservation » ne se fusionnent que si
 * la MÊME personne y est propriétaire ; un fil ami peut toujours rejoindre un fil réservation. Les fusions déjà
 * faites entre sens opposés sont défaites à la première lecture (messages remis dans leur fil, rien n'est supprimé).
 * Coupe-circuit : CHAT_SENS_2112=off (comportement v599).
 */
const sens2112 = () => String(process.env.CHAT_SENS_2112 || '').trim().toLowerCase() !== 'off';

/** Clé « personne » du propriétaire d'un fil réservation (null pour un fil ami). */
const ownerPersonKeyOf = async (conv) => {
  if (!conv || conv.friendChat === true) return null;
  const id = idOf(conv.ownerId);
  if (!id) return null;
  const doc = await require('../models/Owner').findById(id).select('email oldId').lean().catch(() => null);
  return doc ? personKeyOf(doc) : `i:${id}`;
};

/** Vrai si deux fils réservation sont de sens opposés (pas le même propriétaire). */
const crossDirection = async (a, b) => {
  if (!sens2112() || !a || !b || a.friendChat === true || b.friendChat === true) return false;
  const [ka, kb] = [await ownerPersonKeyOf(a), await ownerPersonKeyOf(b)];
  return !!ka && !!kb && ka !== kb;
};

/**
 * Défait la fusion de `dup` dans `canonId` : le fil redevient visible et reprend ses messages — ceux écrits par
 * SES profils (ses ids de rôle ne sont pas ceux du fil canonique) et les bulles système de SES réservations.
 */
const unmergeCross = async (dup, canonId) => {
  await Conversation.updateOne({ _id: dup._id }, { $set: { mergedInto: null } });
  let moved = 0;
  // Un même id peut servir à deux rôles (ancien compte : propriétaire = promeneur) : on regarde aussi le rôle d'envoi.
  const who = [];
  if (idOf(dup.ownerId)) who.push({ senderId: idOf(dup.ownerId), senderRole: 'owner' });
  const prov = idOf(dup.sitterId) || idOf(dup.walkerId);
  if (prov) who.push({ senderId: prov, senderRole: { $in: ['sitter', 'walker'] } });
  if (who.length) {
    const r = await Message.updateMany(
      { conversationId: canonId, $or: who },
      { $set: { conversationId: dup._id } },
    );
    moved += (r && (r.modifiedCount || r.nModified)) || 0;
  }
  try {
    const providerField = idOf(dup.sitterId) ? 'sitterId' : 'walkerId';
    const providerId = idOf(dup.sitterId) || idOf(dup.walkerId);
    if (idOf(dup.ownerId) && providerId) {
      const bookings = await require('../models/Booking').find({ ownerId: idOf(dup.ownerId), [providerField]: providerId }).select('_id').lean();
      const bIds = (bookings || []).map((b) => String(b._id));
      if (bIds.length) {
        const r = await Message.updateMany(
          { conversationId: canonId, senderRole: 'system', 'metadata.bookingId': { $in: bIds } },
          { $set: { conversationId: dup._id } },
        );
        moved += (r && (r.modifiedCount || r.nModified)) || 0;
      }
    }
  } catch (e) {
    logger.warn(`[chat.sens2112] bulles système non remises : ${e && e.message ? e.message : e}`);
  }
  logger.info(`[chat.sens2112] fil ${idOf(dup)} séparé de ${idOf(canonId)} (${moved} message(s) remis)`);
  return moved;
};

/**
 * Suit `mergedInto` jusqu'au fil canonique (3 sauts max). Renvoie le document
 * Mongoose (ou null). `select` / `populate` optionnels s'appliquent au fil final.
 */
const resolveConversation = async (conversationId, { select = null, populate = null, lean = false } = {}) => {
  let id = idOf(conversationId);
  if (!id) return null;
  let conv = null;
  let last676 = null;
  for (let hop = 0; hop < 4; hop += 1) {
    let q = Conversation.findById(id);
    if (select) q = q.select(select);
    if (populate) for (const p of [].concat(populate)) q = q.populate(p);
    if (lean) q = q.lean();
    // eslint-disable-next-line no-await-in-loop
    conv = await q;
    // 676 — le fil gardé a été effacé par les deux personnes : l'ancien fil redevient un fil à part entière, au lieu de
    // mener à rien (le gardien ne pouvait plus « Écrire »). Rien n'est écrit ici.
    if (!conv) return last676;
    last676 = conv;
    const next = idOf(conv.mergedInto);
    if (!next || next === id) return conv;
    // 21/12 — fusionné dans un fil de l'AUTRE sens : on le sépare et on le rend tel quel.
    if (sens2112()) {
      // eslint-disable-next-line no-await-in-loop
      const [me, target] = await Promise.all([
        Conversation.findById(id).select('ownerId sitterId walkerId friendChat').lean(),
        Conversation.findById(next).select('ownerId sitterId walkerId friendChat').lean(),
      ]);
      // eslint-disable-next-line no-await-in-loop
      if (await crossDirection(me, target)) {
        // eslint-disable-next-line no-await-in-loop
        await unmergeCross({ ...me, _id: me._id }, target._id);
        let again = Conversation.findById(id);
        if (select) again = again.select(select);
        if (populate) for (const p of [].concat(populate)) again = again.populate(p);
        if (lean) again = again.lean();
        // eslint-disable-next-line no-await-in-loop
        return await again;
      }
    }
    id = next;
  }
  return conv;
};

/** Ids canonique d'un id de conversation (suit mergedInto, sans populate). */
const canonicalIdOf = async (conversationId) => {
  const c = await resolveConversation(conversationId, { select: '_id mergedInto', lean: true });
  return c ? String(c._id) : idOf(conversationId);
};

/**
 * Fil existant entre deux PERSONNES (deux groupes d'ids), non fusionné.
 * Préfère un fil « réservation » (ownerId + prestataire) au fil « ami »,
 * puis le plus récent.
 */
// 21/12 — `ownerSide: 'a'` : A est le propriétaire, B le prestataire → seuls les fils de CE sens (ou un fil ami).
const findConversationBetweenPersons = async (idsA, idsB, { populate = null, ownerSide = null } = {}) => {
  const a = [...toSet(idsA)];
  const b = [...toSet(idsB)];
  if (!a.length || !b.length) return null;
  const inA = { $in: a };
  const inB = { $in: b };
  const pairs = [
    { ownerId: inA, sitterId: inB }, { ownerId: inA, walkerId: inB },
    ...(ownerSide === 'a' && sens2112() ? [] : [{ ownerId: inB, sitterId: inA }, { ownerId: inB, walkerId: inA }]),
    { friendChat: true, $and: [{ 'participants.userId': inA }, { 'participants.userId': inB }] },
  ];
  let q = Conversation.find({ $or: pairs, mergedInto: null }).sort({ lastMessageAt: -1, updatedAt: -1 });
  if (populate) for (const p of [].concat(populate)) q = q.populate(p);
  const rows = await q;
  if (!rows || !rows.length) return null;
  const booking = rows.find((c) => c.friendChat !== true);
  return booking || rows[0];
};

/**
 * Clé « personne » d'un document utilisateur : e-mail (en minuscules) sinon
 * oldId sinon id. Sert à regrouper les fils par correspondant.
 */
const personKeyOf = (doc) => {
  if (!doc) return '';
  if (doc.email) return `e:${String(doc.email).toLowerCase()}`;
  if (doc.oldId != null) return `o:${String(doc.oldId)}`;
  return `i:${idOf(doc)}`;
};

/** Canonique parmi des doublons : le plus récent ; à égalité, la réservation. */
const pickCanonical = (convs) => {
  const sorted = [...convs].sort((x, y) => {
    const tx = new Date(x.lastMessageAt || x.updatedAt || 0).getTime();
    const ty = new Date(y.lastMessageAt || y.updatedAt || 0).getTime();
    if (ty !== tx) return ty - tx;
    const bx = x.friendChat === true ? 1 : 0;
    const by = y.friendChat === true ? 1 : 0;
    return bx - by;
  });
  return sorted[0];
};

/**
 * Fusionne `dups` dans `canonical` : messages déplacés, compteurs non lus
 * additionnés côté par côté, `mergedInto` posé sur chaque doublon. Idempotent.
 * Ne supprime RIEN.
 */
const mergeInto = async (canonical, dups, personIdsA, personIdsB) => {
  const canonId = idOf(canonical);
  let moved = 0;
  for (const dup of dups) {
    const dupId = idOf(dup);
    if (!dupId || dupId === canonId) continue;
    // eslint-disable-next-line no-await-in-loop
    const r = await Message.updateMany({ conversationId: dup._id }, { $set: { conversationId: canonical._id } });
    moved += (r && (r.modifiedCount || r.nModified)) || 0;
    // Compteurs non lus : on reporte ceux du doublon sur le côté correspondant
    // du canonique (par personne, pas par rôle).
    const inc = {};
    const sideA = sideOf(dup, personIdsA);
    const sideB = sideOf(dup, personIdsB);
    const unreadOf = (s, conv) => {
      if (!s.side) return 0;
      if (s.side === 'participant') {
        return s.participantIndexes.reduce((n, i) => n + ((conv.participants[i] && conv.participants[i].unreadCount) || 0), 0);
      }
      return s.side === 'owner' ? (conv.ownerUnreadCount || 0) : (conv.sitterUnreadCount || 0);
    };
    const addTo = (s, n) => {
      if (!n || !s.side) return;
      if (s.side === 'participant') {
        const i = s.participantIndexes[0];
        if (i != null) inc[`participants.${i}.unreadCount`] = (inc[`participants.${i}.unreadCount`] || 0) + n;
      } else if (s.side === 'owner') inc.ownerUnreadCount = (inc.ownerUnreadCount || 0) + n;
      else inc.sitterUnreadCount = (inc.sitterUnreadCount || 0) + n;
    };
    addTo(sideOf(canonical, personIdsA), unreadOf(sideA, dup));
    addTo(sideOf(canonical, personIdsB), unreadOf(sideB, dup));
    // 676 — compteurs reportés ci-dessus : l'ancien fil repart de zéro, pour que `carryStray676` ne recompte rien.
    const set = { mergedInto: canonical._id, ownerUnreadCount: 0, sitterUnreadCount: 0 };
    (Array.isArray(dup.participants) ? dup.participants : []).forEach((p, i) => { set[`participants.${i}.unreadCount`] = 0; });
    const dupAt = new Date(dup.lastMessageAt || 0).getTime();
    const canAt = new Date(canonical.lastMessageAt || 0).getTime();
    const setCanon = {};
    if (dupAt > canAt) {
      setCanon.lastMessage = dup.lastMessage || '';
      setCanon.lastMessageKind = dup.lastMessageKind || '';
      setCanon.lastMessageAt = dup.lastMessageAt;
    }
    // eslint-disable-next-line no-await-in-loop
    await Conversation.updateOne({ _id: dup._id }, { $set: set });
    const update = {};
    if (Object.keys(inc).length) update.$inc = inc;
    if (Object.keys(setCanon).length) update.$set = setCanon;
    // eslint-disable-next-line no-await-in-loop
    if (Object.keys(update).length) await Conversation.updateOne({ _id: canonical._id }, update);
    logger.info(`[chat.merge] ${dupId} → ${canonId} (${moved} message(s) déplacé(s))`);
  }
  return moved;
};

/**
 * 01/01/2027 (NEO, build 676) — NON-LU PERDU : une carte (code de remise, paiement) écrite dans un fil déjà fusionné
 * était ramenée dans le bon fil sans son compteur ni son aperçu. On les ramène avec elle. `stray` = les messages
 * ramenés à l'instant : on ne compte jamais plus que les non-lus de CES messages-là (un ancien fil garde parfois son
 * compteur d'avant la fusion). Un fil effacé chez quelqu'un revient, comme pour tout nouveau message.
 */
const carryStray676 = async (dup, canon, mine, stray) => {
  const side = (ids) => ({ from: sideOf(dup, ids), to: sideOf(canon, ids) });
  const others = (c) => [...memberIdsOf(c)].filter((id) => !mine.has(id));
  const inc = {};
  const carry = (s, unread) => {
    if (!s.from.side || !s.to.side || !unread) return;
    const had = s.from.side === 'participant'
      ? s.from.participantIndexes.reduce((n, i) => n + (dup.participants[i].unreadCount || 0), 0)
      : (s.from.side === 'owner' ? dup.ownerUnreadCount : dup.sitterUnreadCount) || 0;
    const n = Math.min(had, unread);
    if (!n) return;
    let field = s.to.side === 'owner' ? 'ownerUnreadCount' : 'sitterUnreadCount';
    if (s.to.side === 'participant') field = `participants.${s.to.participantIndexes[0]}.unreadCount`;
    inc[field] = (inc[field] || 0) + n;
  };
  const unread = stray.filter((m) => !m.readAt);
  const isMine = (m) => mine.has(idOf(m.senderId));
  carry(side(mine), unread.filter((m) => m.senderRole === 'system' || !isMine(m)).length);
  carry(side(new Set([...others(dup), ...others(canon)])), unread.filter((m) => m.senderRole === 'system' || isMine(m)).length);
  const newer = new Date(dup.lastMessageAt || 0) > new Date(canon.lastMessageAt || 0);
  await Conversation.updateOne({ _id: canon._id }, {
    $set: {
      clearedFor: [],
      ...(newer ? { lastMessage: dup.lastMessage || '', lastMessageKind: dup.lastMessageKind || '', lastMessageAt: dup.lastMessageAt } : {}),
    },
    ...(Object.keys(inc).length ? { $inc: inc } : {}),
  });
  const zero = { ownerUnreadCount: 0, sitterUnreadCount: 0 };
  (Array.isArray(dup.participants) ? dup.participants : []).forEach((p, i) => { zero[`participants.${i}.unreadCount`] = 0; });
  await Conversation.updateOne({ _id: dup._id }, { $set: zero });
};

/**
 * 676 — à appeler quand un fil vient d'être effacé pour de bon (les deux personnes l'ont supprimé) : les anciens fils
 * fusionnés dedans ne doivent plus pointer vers lui. Vides : ils partent avec lui (ils font partie de la même
 * conversation ; le prochain échange en crée un neuf). S'ils portent encore un message, ils redeviennent visibles.
 */
const releaseAbsorbed676 = async (deletedId, hop = 0) => {
  const olds = await Conversation.find({ mergedInto: deletedId }).select('_id').lean();
  for (const o of olds || []) {
    // eslint-disable-next-line no-await-in-loop
    const left = await Message.find({ conversationId: o._id }).select('_id').lean();
    // eslint-disable-next-line no-await-in-loop
    if (left && left.length) await Conversation.updateOne({ _id: o._id }, { $set: { mergedInto: null } });
    else {
      // eslint-disable-next-line no-await-in-loop
      await Conversation.deleteOne({ _id: o._id });
      // eslint-disable-next-line no-await-in-loop
      if (hop < 4) await releaseAbsorbed676(o._id, hop + 1);
    }
  }
};

/**
 * Fusion paresseuse pour une personne (ses ids de rôle) : regroupe ses fils
 * par correspondant et fusionne les doublons. Ramène aussi dans le fil
 * canonique les messages qu'un ancien chemin (webhook, app 598) aurait posés
 * dans un fil déjà fusionné. Ne lève jamais.
 */
const mergeDuplicatesFor = async (myIds) => {
  const mine = [...toSet(myIds)];
  if (!mine.length) return { merged: 0, moved: 0 };
  try {
    const inMine = { $in: mine };
    const readAll = () => Conversation.find({
      $or: [{ ownerId: inMine }, { sitterId: inMine }, { walkerId: inMine }, { 'participants.userId': inMine }],
    });
    let all = await readAll();
    let changed676 = false;
    if (!all || !all.length) return { merged: 0, moved: 0 };
    // 1) Balayage : messages restés dans un fil fusionné → canonique.
    let moved = 0;
    for (const c of all) {
      const target = idOf(c.mergedInto);
      if (!target) continue;
      // eslint-disable-next-line no-await-in-loop
      const canonId = await canonicalIdOf(target);
      // 21/12 — fusion ancienne entre deux sens : on la défait au lieu d'y verser les messages.
      // eslint-disable-next-line no-await-in-loop
      const canonDoc = String(canonId) === String(c._id) ? null : await Conversation.findById(canonId).select('ownerId sitterId walkerId friendChat participants lastMessageAt').lean();
      // eslint-disable-next-line no-await-in-loop
      if (canonDoc && await crossDirection(c, canonDoc)) { moved += await unmergeCross(c, canonDoc._id); c.mergedInto = null; continue; }
      // eslint-disable-next-line no-await-in-loop
      const stray = await Message.find({ conversationId: c._id }).select('senderId senderRole readAt').lean();
      if (!stray || !stray.length) continue;
      if (!canonDoc) {
        // 676 — le fil gardé n'existe plus (effacé par les deux) : on n'envoie plus les messages vers rien, ce fil revit.
        if (String(canonId) === String(c._id)) continue;
        // eslint-disable-next-line no-await-in-loop
        await Conversation.updateOne({ _id: c._id }, { $set: { mergedInto: null } });
        changed676 = true;
        continue;
      }
      // eslint-disable-next-line no-await-in-loop
      const r = await Message.updateMany({ conversationId: c._id }, { $set: { conversationId: canonId } });
      const n = (r && (r.modifiedCount || r.nModified)) || 0;
      moved += n;
      // Deux lectures au même instant : seule celle qui a déplacé les messages reporte leur compteur.
      // eslint-disable-next-line no-await-in-loop
      if (n) { await carryStray676(c, canonDoc, new Set(mine), stray); changed676 = true; }
    }
    if (changed676) all = await readAll(); // compteurs et fils à jour avant le regroupement
    // 2) Regroupement par correspondant.
    const live = all.filter((c) => !idOf(c.mergedInto));
    if (live.length < 2) return { merged: 0, moved };
    const Owner = require('../models/Owner');
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');
    const otherIds = new Set();
    const mineSet = new Set(mine);
    for (const c of live) for (const id of memberIdsOf(c)) if (!mineSet.has(id)) otherIds.add(id);
    if (!otherIds.size) return { merged: 0, moved };
    const arr = [...otherIds];
    const docs = (await Promise.all([Owner, Sitter, Walker].map((M) =>
      M.find({ _id: { $in: arr } }).select('email oldId verified').lean(),
    ))).flat();
    // 676 — un profil jamais confirmé n'est pas confondu avec la vraie personne de cette adresse (voir identityIds).
    const real676 = confirmed676() ? docs.filter((d) => d.verified === true && d.email) : [];
    const impostor676 = (d) => d.verified === false && real676.some((r) => personKeyOf(r) === personKeyOf(d))
      && !real676.some((r) => personKeyOf(r) === personKeyOf(d) && linkOf676(r) === linkOf676(d));
    const keyById = new Map(docs.map((d) => [String(d._id), impostor676(d) ? `i:${idOf(d)}` : personKeyOf(d)]));
    const groups = new Map(); // personKey → { convs, ids }
    for (const c of live) {
      const others = [...memberIdsOf(c)].filter((id) => !mineSet.has(id));
      if (!others.length) continue; // fil avec moi-même : laissé tel quel (masqué par la liste)
      const person = keyById.get(others[0]) || `i:${others[0]}`;
      // 21/12 — un groupe par SENS : « moi propriétaire » / « moi prestataire » ; un fil ami rejoint le plus récent.
      const dir = !sens2112() ? '' : (c.friendChat === true ? '|f' : (mineSet.has(idOf(c.ownerId)) ? '|o' : '|p'));
      const key = person + dir;
      const g = groups.get(key) || { convs: [], ids: new Set() };
      g.convs.push(c);
      for (const id of others) g.ids.add(id);
      groups.set(key, g);
    }
    if (sens2112()) {
      // Fil ami : rattaché au groupe réservation le plus récent de la même personne (canonique = la réservation).
      for (const [key, g] of [...groups]) {
        if (!key.endsWith('|f')) continue;
        const person = key.slice(0, -2);
        const targets = ['|o', '|p'].map((d) => groups.get(person + d)).filter(Boolean);
        if (!targets.length) continue;
        const at = (x) => Math.max(...x.convs.map((c) => new Date(c.lastMessageAt || c.updatedAt || 0).getTime()));
        const best = targets.sort((x, y) => at(y) - at(x))[0];
        best.convs.push(...g.convs); for (const id of g.ids) best.ids.add(id);
        groups.delete(key);
      }
    }
    let merged = 0;
    for (const [, g] of groups) {
      if (g.convs.length < 2) continue;
      // Tous les ids de rôle de l'autre personne (pour les côtés du canonique).
      const otherKey = keyById.get([...g.ids][0]);
      const otherAll = new Set(g.ids);
      if (otherKey) for (const [id, k] of keyById) if (k === otherKey) otherAll.add(id);
      // 21/12 — avec des fils par sens, le canonique est une réservation dès qu'il y en a une.
      const bookingsOnly = sens2112() ? g.convs.filter((c) => c.friendChat !== true) : [];
      const canonical = pickCanonical(bookingsOnly.length ? bookingsOnly : g.convs);
      const dups = g.convs.filter((c) => idOf(c) !== idOf(canonical));
      // eslint-disable-next-line no-await-in-loop
      moved += await mergeInto(canonical, dups, mineSet, otherAll);
      merged += dups.length;
    }
    return { merged, moved };
  } catch (e) {
    logger.warn(`[chat.merge] fusion impossible : ${e && e.message ? e.message : e}`);
    return { merged: 0, moved: 0, error: true };
  }
};

/**
 * Message vu par un lecteur : `mine` (envoyé par l'un de MES profils) et, pour
 * l'app 598 qui compare senderId à son id de rôle courant, `senderId` réécrit
 * sur mon id courant quand le message est à moi.
 */
const personalizeMessage = (message, myIds, myCurrentId) => {
  if (!message) return message;
  const mine = toSet(myIds);
  const sid = idOf(message.senderId);
  const isMine = !!sid && mine.has(sid) && String(message.senderRole || '') !== 'system';
  const out = { ...message, mine: isMine };
  if (isMine && myCurrentId) out.senderId = String(myCurrentId);
  if (out.replyTo && typeof out.replyTo === 'object') {
    const rid = idOf(out.replyTo.senderId);
    if (rid && mine.has(rid) && myCurrentId) out.replyTo = { ...out.replyTo, senderId: String(myCurrentId) };
  }
  return out;
};

/**
 * 01/01/2027 (NEO, build 676, exigence de BOB) — un profil créé avec l'adresse de quelqu'un d'autre, jamais confirmée,
 * ne lit rien, n'écrit rien et ne regroupe rien dans les fils de la vraie personne. Jusqu'ici la même adresse suffisait.
 * « Mes profils » pour le chat = celui demandé, ceux créés par le changement de profil (lien `oldId`, posé seulement par
 * la personne elle-même, comme SWITCH_GUARD_2912), et ceux de la même adresse quand NI eux NI lui ne sont marqués
 * « jamais confirmé » (`verified: false`). La règle joue dès que l'un des profils de cette adresse est confirmé. Confirmer son adresse confirme ses trois profils d'un coup : une personne en
 * règle ne voit aucune différence. Coupe-circuit sans republier : CHAT_VERIFIED_676=off.
 */
const confirmed676 = () => String(process.env.CHAT_VERIFIED_676 || '').trim().toLowerCase() !== 'off';
const CONFIRMED_TTL_676 = 60 * 1000;
const _confirmed = new Map(); // id → { at, ids } (mêmes 60 s que utils/identityGroup)
const linkOf676 = (d) => String(d.oldId != null ? d.oldId : d._id);

/**
 * La règle elle-même (pure) : parmi les profils d'une adresse ({ _id, verified, oldId }), les identifiants qui sont à la
 * même personne que `userId` ; null = rien à écarter. Une seule définition, pour les fils (ci-dessous) et pour les
 * téléphones qui reçoivent les notifications (services/notificationSender, gatherFcmTokens).
 */
const samePerson676 = (userId, docs) => {
  const me = String(userId);
  // Personne n'a confirmé cette adresse : rien ne dit qui est la vraie personne, rien ne change (comptes anciens).
  if (!confirmed676() || !docs.some((d) => d.verified === true)) return null;
  const mineDocs = docs.filter((d) => String(d._id) === me);
  const myLinks = new Set(mineDocs.map(linkOf676));
  const iAmConfirmed = mineDocs.some((d) => d.verified !== false);
  const ids = new Set([me]);
  for (const d of docs) if (myLinks.has(linkOf676(d)) || (iAmConfirmed && d.verified !== false)) ids.add(String(d._id));
  return ids;
};

const MODELS_676 = () => ['Owner', 'Sitter', 'Walker'].map((m) => require(`../models/${m}`));
/**
 * La même règle pour une ÉCRITURE qui touche toute la personne (compte bancaire, adresse e-mail) : lue en base à l'instant,
 * sans mémoire d'une minute, et qui ÉCHOUE si la base ne répond pas. Se tromper ici laisserait les profils d'une même
 * personne avec des valeurs différentes : mieux vaut un refus qu'une moitié d'écriture.
 */
/** Profils de la même ADRESSE que `doc` ({ _id, email }) : null = aucun à écarter, sinon les seuls identifiants permis. */
const allowedByEmail676 = async (doc) => {
  if (!doc || !doc.email || !confirmed676()) return null;
  const docs = (await Promise.all(MODELS_676().map((M) => M.find({ email: doc.email }).select('verified oldId').lean()))).flat();
  return samePerson676(doc._id, docs);
};
/** { set, docs } de utils/identityGroup, sans les profils jamais confirmés créés à part. */
const personForWrite676 = async (userId) => {
  const g = await identityGroup(userId);
  if (!confirmed676() || g.docs.length < 2) return g;
  const ids = g.docs.map((d) => d.id);
  const keep = samePerson676(userId, (await Promise.all(MODELS_676().map((M) => M.find({ _id: { $in: ids } }).select('verified oldId').lean()))).flat());
  if (!keep) return g;
  return { ...g, ids: g.ids.filter((id) => keep.has(id)), set: keep, docs: g.docs.filter((d) => keep.has(d.id)) };
};

/** Les identifiants de `g` (utils/identityGroup) qui sont à la même personne que `userId` : fils et cloche. */
const keepConfirmed676 = async (userId, g) => {
  const me = String(userId);
  if (!confirmed676() || !Array.isArray(g.docs) || g.docs.length < 2 || g.set.size < 2) return g.set;
  const cacheOn = process.env.NODE_ENV !== 'test';
  const hit = cacheOn ? _confirmed.get(me) : null;
  if (hit && Date.now() - hit.at < CONFIRMED_TTL_676 && hit.size === g.set.size) return new Set(hit.ids);
  const docs = (await Promise.all(['Owner', 'Sitter', 'Walker'].map((m) => {
    const ids = g.docs.filter((d) => d.model === m).map((d) => d.id);
    return ids.length ? require(`../models/${m}`).find({ _id: { $in: ids } }).select('verified oldId').lean() : [];
  }))).flat();
  const ids = samePerson676(me, docs) || g.set;
  if (cacheOn) {
    if (_confirmed.size > 5000) _confirmed.clear();
    _confirmed.set(me, { at: Date.now(), size: g.set.size, ids: [...ids] });
  }
  return ids;
};

/** Groupe d'identité (Set d'ids) d'un utilisateur ; contient toujours l'id passé. */
const identityIds = async (userId) => {
  try {
    const g = await identityGroup(userId);
    return await keepConfirmed676(userId, g);
  } catch (_) {
    return new Set(userId ? [String(userId)] : []);
  }
};

module.exports = {
  samePerson676,
  allowedByEmail676,
  personForWrite676,
  keepConfirmed676,
  releaseAbsorbed676,
  idOf,
  memberIdsOf,
  isMemberByIdentity,
  sideOf,
  resolveConversation,
  canonicalIdOf,
  findConversationBetweenPersons,
  personKeyOf,
  pickCanonical,
  mergeInto,
  mergeDuplicatesFor,
  personalizeMessage,
  identityIds,
  crossDirection,
};
