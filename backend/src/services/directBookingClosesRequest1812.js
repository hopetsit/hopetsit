'use strict';

/**
 * 18/12/2026 (BOB, accord de Daniel : « oui ») — réservation DIRECTE payée → la demande publiée par le même
 * propriétaire pour le même besoin est marquée « réservée » : plus de candidature, plus d'alerte, plus de relance.
 * Avant le paiement, rien ne change (le gardien peut refuser). Annulée ou remboursée → la demande rouvre.
 * 676 (01/01/2027) — garde terminée (retour confirmé) → la demande est fermée, comme après une candidature.
 *
 * Même besoin = même genre de service, demande datée, au moins MIN_COVER de ses jours couverts par la réservation,
 * et un animal en commun quand les deux côtés en ont. Plusieurs demandes possibles : une seule, la mieux couverte.
 * Dans le doute, la demande reste ouverte. Ne touche ni au prix, ni au paiement, ni aux candidatures.
 */
const logger = require('../utils/logger');

const MIN_COVER = 0.8;
/** Identifiant seul, même si le champ a été chargé en entier (populate). */
const idOf = (v) => String((v && v._id) || v || '');
const DAY = 86400000;
const FAMILY = {
  pet_sitting: 'garde', house_sitting: 'garde', long_stay: 'garde', overnight: 'garde',
  day_care: 'journee', daycare: 'journee',
  dog_walking: 'promenade', walk: 'promenade',
  home_visit: 'visite', visit: 'visite',
};
const familyOf = (v) => {
  const s = Array.isArray(v) ? v[0] : (v && typeof v === 'object' ? (v.type || v.name || v.serviceType) : v);
  return FAMILY[String(s || '').trim().toLowerCase()] || null;
};
const dayNumber = (day, instant) => {
  const s = /^\d{4}-\d{2}-\d{2}$/.test(String(day || '')) ? `${day}T00:00:00Z` : instant;
  const t = s ? new Date(s).getTime() : NaN;
  return Number.isFinite(t) ? Math.floor(t / DAY) : null;
};

/** Part des jours de la demande couverte par la réservation (0 à 1). Pure. */
function coverage(booking, post) {
  const a = dayNumber(post.startDay, post.startDate); const b = dayNumber(post.endDay, post.endDate || post.startDate);
  const c = dayNumber(booking.serviceDay, booking.startDate || booking.date);
  const d = dayNumber(booking.endDay, booking.endDate || booking.startDate || booking.date);
  if ([a, b, c, d].some((x) => x === null) || b < a || d < c) return 0;
  return Math.max(0, Math.min(b, d) - Math.max(a, c) + 1) / (b - a + 1);
}

/** La demande à fermer, ou null. Pure. */
function matchRequest(booking, posts) {
  const family = familyOf(booking.serviceType) || (booking.walkerId ? 'promenade' : null);
  if (!family) return null;
  const pets = new Set((booking.petIds || []).map(idOf).filter(Boolean));
  const ranked = (posts || [])
    .filter((p) => (p.serviceTypes || []).some((s) => familyOf(s) === family))
    .filter((p) => !pets.size || !(p.petIds || []).length || p.petIds.some((id) => pets.has(idOf(id))))
    .map((p) => ({ post: p, cover: coverage(booking, p) }))
    .filter((x) => x.cover >= MIN_COVER)
    .sort((x, y) => y.cover - x.cover || new Date(y.post.createdAt || 0) - new Date(x.post.createdAt || 0));
  return ranked.length ? ranked[0].post : null;
}

async function isDirect(booking) {
  return !(await require('../models/Application').exists({ bookingId: booking._id }));
}

async function onDirectBookingPaid(booking) {
  try {
    if (String(process.env.DIRECT_CLOSES_REQUEST_1812 || 'on').toLowerCase() === 'off') return null;
    if (!(await isDirect(booking))) return null;
    const Post = require('../models/Post');
    if (await Post.exists({ 'reservedBy.bookingId': booking._id })) return null;
    const { identityIds } = require('../utils/conversationIdentity599');
    const owners = [...await identityIds(idOf(booking.ownerId))];
    // 27/12 (ZOE) — une demande qui attend encore l'app compte aussi : sinon elle passait en ligne à l'ouverture de
    // l'app alors que la garde est déjà réservée et payée en direct.
    const posts = await Post.find({ ownerId: { $in: owners }, postType: 'request', $or: [{ hidden: { $ne: true } }, require('../utils/appOnly2712').waitingFilter()], status: { $ne: 'closed' }, 'reservedBy.bookingId': { $in: [null] } })
      .select('serviceTypes startDate endDate startDay endDay petIds createdAt').limit(50).lean();
    const post = matchRequest(booking, posts);
    if (!post) return null;
    const providerRole = booking.walkerId ? 'walker' : 'sitter';
    const r = await Post.updateOne(
      { _id: post._id, 'reservedBy.bookingId': { $in: [null] } },
      { $set: { reservedBy: { bookingId: booking._id, providerRole, providerId: idOf(booking.walkerId) || idOf(booking.sitterId), providerName: '', reservedAt: new Date() } } },
    );
    if (!r.modifiedCount) return null;
    logger.info(`[directClosesRequest1812] demande ${post._id} réservée par la réservation directe ${booking._id}`);
    return String(post._id);
  } catch (e) {
    logger.warn(`[directClosesRequest1812] ${e.message}`);
    return null;
  }
}

/** Annulée ou remboursée : la demande redevient ouverte (les filtres de date font le reste). */
async function onDirectBookingCancelled(booking) {
  try {
    if (!(await isDirect(booking))) return 0;
    const r = await require('../models/Post').updateMany(
      { 'reservedBy.bookingId': booking._id, status: { $ne: 'closed' } },
      { $set: { reservedBy: { bookingId: null, providerRole: null, providerId: null, providerName: '', reservedAt: null } } },
    );
    return r.modifiedCount;
  } catch (e) {
    logger.warn(`[directClosesRequest1812] réouverture : ${e.message}`);
    return 0;
  }
}

/** Le service est-il fini pour de bon (retour confirmé, ou ancien statut « terminée ») ? Pure. */
function isFinished(booking) {
  if (!booking || ['cancelled', 'refunded', 'rejected', 'expired'].includes(booking.status)) return false;
  return booking.status === 'completed' || (booking.confirmationStatus === 'confirmed' && booking.paymentStatus === 'paid');
}

/**
 * 676 — réservation directe TERMINÉE : sa demande se ferme (même écriture que `completeBooking` pour une
 * candidature). Seulement la demande que CETTE réservation avait réservée. `reservedBy` reste : toutes les apps
 * installées savent déjà lire une demande fermée. Peut être rappelée sans effet. Ne lève jamais.
 */
async function onDirectBookingFinished(booking) {
  try {
    if (String(process.env.DIRECT_CLOSES_REQUEST_1812 || 'on').toLowerCase() === 'off') return 0;
    if (!isFinished(booking) || !(await isDirect(booking))) return 0;
    const r = await require('../models/Post').updateMany(
      { 'reservedBy.bookingId': booking._id, postType: 'request', status: { $ne: 'closed' } },
      { $set: { status: 'closed', closedAt: new Date(), closedReason: 'booking_completed' } },
    );
    if (r.modifiedCount) logger.info(`[directClosesRequest1812] demande fermée, réservation directe ${booking._id} terminée`);
    return r.modifiedCount;
  } catch (e) {
    logger.warn(`[directClosesRequest1812] fermeture : ${e.message}`);
    return 0;
  }
}

module.exports = { onDirectBookingPaid, onDirectBookingCancelled, onDirectBookingFinished, isFinished, matchRequest, coverage, familyOf };
