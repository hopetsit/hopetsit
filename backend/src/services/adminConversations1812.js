'use strict';

/**
 * 18/12/2026 (BOB, Daniel : « améliore-moi cette page ») — liste des conversations de l'admin : vrais noms, photo,
 * ville, qui a écrit en dernier (donc qui doit répondre), nombre de messages, et si les deux ont une réservation payée
 * ensemble. LECTURE SEULE. Mêmes champs qu'avant, plus `owner`, `provider`, `count`, `lastFrom`, `paid`, `test`.
 */

const { decrypt } = require('../utils/encryption');
const { isInternalDoc } = require('../utils/userCounts');

const FIELDS = 'name firstName lastName email isStaff status avatar city location.city country';
const plain = (v) => { try { return decrypt(v) || ''; } catch (_) { return String(v || ''); } };
const str = (id) => (id ? String(id) : null);

const person = (u, role) => {
  const email = plain(u.email);
  return {
    id: String(u._id),
    role,
    email,
    name: plain(u.name) || [u.firstName, u.lastName].map(plain).filter(Boolean).join(' ') || email.split('@')[0] || String(u._id),
    avatar: (u.avatar && u.avatar.url) || '',
    city: plain(u.city) || plain(u.location && u.location.city) || '',
    country: u.country || '',
    blocked: !!u.status && u.status !== 'active',
    test: isInternalDoc(u, email),
  };
};

async function listConversations(limit) {
  const Conversation = require('../models/Conversation');
  const Message = require('../models/Message');
  const Booking = require('../models/Booking');
  const rows = await Conversation.find({}).sort({ lastMessageAt: -1, updatedAt: -1 }).limit(limit).lean();
  // 669 — chats entre amis : les deux personnes sont dans `participants`.
  const friends = (model) => rows.filter((c) => c.friendChat).flatMap((c) => (c.participants || []).filter((p) => p.userModel === model).map((p) => str(p.userId)));
  const MODEL_OF = { ownerId: 'Owner', sitterId: 'Sitter', walkerId: 'Walker' };
  const ids = (f) => [...new Set([...rows.map((c) => str(c[f])), ...friends(MODEL_OF[f])].filter(Boolean))];
  const load = async (Model, field, role) => new Map(
    (await Model.find({ _id: { $in: ids(field) } }).select(FIELDS).lean()).map((u) => [String(u._id), person(u, role)]),
  );
  const [owners, sitters, walkers, stats, paid] = await Promise.all([
    load(require('../models/Owner'), 'ownerId', 'owner'),
    load(require('../models/Sitter'), 'sitterId', 'sitter'),
    load(require('../models/Walker'), 'walkerId', 'walker'),
    Message.aggregate([
      { $match: { conversationId: { $in: rows.map((c) => c._id) } } },
      { $group: {
        _id: '$conversationId',
        n: { $sum: 1 },
        // Le dernier message d'une PERSONNE (une bulle automatique ne compte pas comme une réponse).
        last: { $max: { $cond: [{ $in: ['$senderRole', ['owner', 'sitter', 'walker']] }, { at: '$createdAt', role: '$senderRole' }, null] } },
      } },
    ]),
    Booking.find({ ownerId: { $in: ids('ownerId') }, paymentStatus: 'paid', status: { $nin: ['cancelled', 'refunded'] } })
      .select('ownerId sitterId walkerId').lean(),
  ]);
  const statOf = new Map(stats.map((s) => [String(s._id), s]));
  const pairs = new Set(paid.map((b) => `${b.ownerId}:${b.walkerId || b.sitterId}`));

  return rows.map((c) => {
    const providerRole = c.walkerId ? 'walker' : (c.sitterId ? 'sitter' : null);
    const pair = c.friendChat ? (c.participants || []).map((p) => ({ Owner: owners, Sitter: sitters, Walker: walkers }[p.userModel] || owners).get(str(p.userId)) || null) : null;
    const owner = pair ? pair[0] || null : owners.get(str(c.ownerId)) || null;
    const provider = pair ? pair[1] || null : (c.walkerId ? walkers.get(str(c.walkerId)) : sitters.get(str(c.sitterId))) || null;
    const s = statOf.get(String(c._id));
    return {
      id: String(c._id),
      ownerId: str(c.ownerId),
      sitterId: str(c.sitterId),
      walkerId: str(c.walkerId),
      ownerName: owner ? owner.name : null,
      providerName: provider ? provider.name : null,
      providerRole,
      lastMessage: c.lastMessage || '',
      friend: !!c.friendChat,
      hasMessages: !!s,
      lastMessageAt: c.lastMessageAt || c.updatedAt,
      ownerUnreadCount: c.ownerUnreadCount || 0,
      sitterUnreadCount: c.sitterUnreadCount || 0,
      walkerUnreadCount: c.walkerUnreadCount || 0,
      owner,
      provider,
      count: s ? s.n : 0,
      lastFrom: !pair && s && s.last ? (s.last.role === 'owner' ? 'owner' : 'provider') : null,
      lastFromAt: s && s.last ? s.last.at : null,
      paid: pairs.has(`${c.ownerId}:${c.walkerId || c.sitterId}`),
      test: !!((owner && owner.test) || (provider && provider.test)),
    };
  });
}

module.exports = { listConversations };
