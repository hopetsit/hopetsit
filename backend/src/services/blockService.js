const Block = require('../models/Block');
// v576 — un blocage vaut pour la PERSONNE, pas pour un profil. Avant, bloquer
// quelqu'un depuis son profil propriétaire n'empêchait rien dès que l'un des
// deux passait sur un autre de ses profils : le blocage se contournait tout
// seul en changeant de rôle. On compare donc les groupes d'identité.
const { personIds } = require('../utils/personScope');

const isOwnerSitterInteractionBlocked = async (ownerId, sitterId) => {
  if (!ownerId || !sitterId) {
    return false;
  }
  const [ownerIds, sitterIds] = await Promise.all([
    personIds(ownerId),
    personIds(sitterId),
  ]);
  return Block.exists({
    $or: [
      { blockerId: { $in: ownerIds }, blockedId: { $in: sitterIds } },
      { blockerId: { $in: sitterIds }, blockedId: { $in: ownerIds } },
    ],
  });
};

/** 671 — même règle, sans nom de rôle : l'une des deux PERSONNES a-t-elle bloqué l'autre ? */
const personsBlocked671 = isOwnerSitterInteractionBlocked;

/**
 * 671 (ZOE) — bloquer un ami : l'amitié (et la demande en attente) s'arrête avec le blocage, sur les 3 profils des deux
 * personnes. Avant, seule l'app la retirait, et pas depuis le chat : la personne bloquée restait amie, pouvait écrire et
 * suivre la position. Les deux cartes retirent le point tout de suite. Renvoie le nombre d'amitiés retirées.
 */
const endFriendship671 = async (aId, bId) => {
  const [a, b] = await Promise.all([personIds(aId), personIds(bId)]);
  const Friendship = require('../models/Friendship');
  const where = { $or: [
    { requesterId: { $in: a }, addresseeId: { $in: b } },
    { requesterId: { $in: b }, addresseeId: { $in: a } },
  ] };
  const rows = await Friendship.find(where).lean();
  if (!rows.length) return 0;
  await Friendship.deleteMany(where);
  try {
    const { emitToUser } = require('../sockets/emitter');
    const at = new Date().toISOString();
    for (const f of rows) {
      emitToUser(String(f.addresseeModel).toLowerCase(), String(f.addresseeId), 'map:friend-offline', { userId: String(f.requesterId), at });
      emitToUser(String(f.requesterModel).toLowerCase(), String(f.requesterId), 'map:friend-offline', { userId: String(f.addresseeId), at });
    }
  } catch (_) { /* la carte se corrige à la prochaine lecture */ }
  return rows.length;
};

/** 671 — ces deux personnes peuvent-elles échanger leurs coordonnées ? Même famille PawFollow, ou réservation payée en cours entre elles. */
const contactsAllowed671 = async (aId, bId) => {
  if (await require('../models/UserSubscription').isInSameFamily(aId, bId).catch(() => false)) return true;
  const [a, b] = await Promise.all([personIds(aId), personIds(bId)]);
  const pair = (owner, provider) => [{ ownerId: { $in: owner }, sitterId: { $in: provider } }, { ownerId: { $in: owner }, walkerId: { $in: provider } }];
  // Mêmes états que conversationService.hasValidPaidBooking (le fil d'une réservation).
  return !!(await require('../models/Booking').exists({
    status: { $nin: ['cancelled', 'refunded', 'completed'] },
    $and: [{ $or: [{ status: 'paid' }, { paymentStatus: 'paid' }] }, { $or: [...pair(a, b), ...pair(b, a)] }],
  }));
};

/** 671 (Daniel : « pourquoi ça masque pas ? ») — s'ajouter en ami ne suffit plus : dans un fil entre amis aussi, rien avant le paiement. */
const friendThreadOpen671 = async (conversation, viewerIds) => {
  const all = (conversation.participants || []).map((p) => String(p.userId));
  const me = all.find((id) => viewerIds.has(id));
  const others = all.filter((id) => !viewerIds.has(id));
  if (!me || !others.length) return true;
  return (await Promise.all(others.map((id) => contactsAllowed671(me, id)))).every(Boolean);
};

module.exports = {
  contactsAllowed671,
  friendThreadOpen671,
  isOwnerSitterInteractionBlocked,
  personsBlocked671,
  endFriendship671,
};
