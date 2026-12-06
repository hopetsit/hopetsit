'use strict';
/**
 * 655e (06/12/2026, BOB, demandé par PAM) — `otherChosen655` sur chaque candidature du PRESTATAIRE.
 *
 * Quand le propriétaire retient un candidat SANS payer, les autres candidatures restent « en attente »
 * (services/siblings1011 ne les ferme qu'après paiement) et l'app affichait « Tu as postulé » sans rien dire.
 * Champ calculé, lecture seule, aucun statut modifié :
 *   true  = le propriétaire a retenu une AUTRE candidature de la même demande (statut `accepted`), dont la
 *           réservation n'est ni payée ni annulée ; la sienne reste ouverte tant que rien n'est payé ;
 *   false = tous les autres cas (rien de retenu, c'est lui qui est retenu, choix annulé, demande payée —
 *           comportement actuel : le balayage de siblings1011 refuse et prévient les autres).
 * Aucun nom, aucun prix de l'autre candidat. Deux lectures groupées pour toute la liste (candidatures
 * retenues, puis leurs réservations), quel que soit le nombre de candidatures.
 * Coupe-circuit sans republier : OTHER_CHOSEN_655=off (le champ disparaît).
 */
const enabled = () => String(process.env.OTHER_CHOSEN_655 || '').toLowerCase() !== 'off';

const idOf = (v) => {
  if (!v) return '';
  if (typeof v === 'object') {
    if (typeof v.toHexString === 'function') return v.toHexString();
    const inner = v._id || v.id;
    if (inner && inner !== v) return idOf(inner);
    return '';
  }
  return String(v);
};
const isPaid = (b) => !!b && (b.status === 'paid' || b.paymentStatus === 'paid' || !!b.paidAt);
// ZOE 655e — refusée, remboursée ou annulée : le choix n'est plus « en cours » (avant : une réservation remboursée
// ou refusée laissait `otherChosen655: true` pour toujours aux autres candidats).
const CLOSED_STATUS = ['cancelled', 'rejected', 'refunded'];
const CLOSED_PAYMENT = ['cancelled', 'refunded', 'refund'];
const isCancelled = (b) => !!b && (CLOSED_STATUS.includes(b.status) || CLOSED_PAYMENT.includes(b.paymentStatus) || !!b.releasedAt);

/**
 * Ajoute `otherChosen655` à chaque candidature sérialisée (copie) ; renvoie la nouvelle liste.
 * @param {object[]} apps candidatures sérialisées (id, postId)
 */
async function addOtherChosen655(apps) {
  if (!enabled() || !Array.isArray(apps) || !apps.length) return apps;
  try {
    const postIds = [...new Set(apps.map((a) => a && idOf(a.postId)).filter((x) => /^[a-f0-9]{24}$/i.test(x)))];
    const byPost = new Map(); // postId → [{ id, open, paid }]
    if (postIds.length) {
      const Application = require('../models/Application');
      const Booking = require('../models/Booking');
      const chosen = await Application.find({ postId: { $in: postIds }, status: 'accepted', archivedAt: null })
        .select('_id postId bookingId').lean();
      const bIds = chosen.map((c) => idOf(c.bookingId)).filter(Boolean);
      const bookings = bIds.length
        ? await Booking.find({ _id: { $in: bIds } }).select('status paymentStatus paidAt').lean()
        : [];
      const bById = new Map(bookings.map((b) => [String(b._id), b]));
      for (const c of chosen) {
        const b = c.bookingId ? bById.get(idOf(c.bookingId)) : null;
        const k = idOf(c.postId);
        if (!byPost.has(k)) byPost.set(k, []);
        byPost.get(k).push({ id: String(c._id), paid: isPaid(b), open: !isPaid(b) && !isCancelled(b) });
      }
    }
    return apps.map((a) => {
      if (!a || typeof a !== 'object') return a;
      const list = byPost.get(idOf(a.postId)) || [];
      const me = idOf(a.id || a._id);
      const otherChosen655 = !list.some((c) => c.paid) && list.some((c) => c.id !== me && c.open);
      return { ...a, otherChosen655 };
    });
  } catch (_) {
    return apps.map((a) => (a && typeof a === 'object' ? { ...a, otherChosen655: false } : a));
  }
}

module.exports = { enabled, addOtherChosen655 };
