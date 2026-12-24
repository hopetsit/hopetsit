'use strict';

/**
 * 24/12/2026 (ZOE puis BOB, accord de Daniel : « Oui, corrige ») — LIEU DE LA GARDE dans les réservations rendues à l'app.
 *
 * Le lieu est enregistré sur la réservation (`serviceLocation`, `meetingPoint`) mais GET /bookings/my, /bookings/:id et
 * /bookings/:id/agreement reconstruisent leur objet à la main et l'oubliaient : « Détails de la demande », où le gardien
 * accepte, ne disait pas si l'animal vient chez lui.
 *
 * Jamais un lieu supposé : `at_owner` et `pickup` sont aussi les valeurs PAR DÉFAUT des formulaires rapides. Pour une
 * réservation née d'une demande, ils ne sortent que si le propriétaire a vraiment choisi (Post.placeChosen667) ; sinon
 * le champ est null et l'app n'affiche rien, comme avant. Réservation directe : le lieu envoyé avec la réservation.
 * Le point de rendez-vous reste masqué avant paiement par meetingPoint655 (middleware des routes /bookings).
 * Coupe-circuit sans republier : BOOKING_PLACE_2412=off.
 */
const { serviceFamily, resolveServiceLocation } = require('./serviceLocation587');

const enabled = () => String(process.env.BOOKING_PLACE_2412 || '').toLowerCase() !== 'off';
const DEFAULTS = new Set(['at_owner', 'pickup']);

/** Pure. `chosen` : true (vrai choix ou réservation directe), sinon inconnu. */
function placeOf2412(booking, chosen) {
  const b = booking || {};
  const r = resolveServiceLocation({
    serviceTypes: b.serviceType,
    serviceLocation: b.serviceLocation,
    meetingPoint: b.meetingPoint,
    houseSittingVenue: b.houseSittingVenue,
  });
  const loc = r.serviceLocation || null;
  if (!loc) return { serviceLocation: null };
  const stored = String(b.serviceLocation || '').trim().toLowerCase() === loc;
  if (stored && DEFAULTS.has(loc) && serviceFamily(b.serviceType) !== 'visit' && !chosen) return { serviceLocation: null };
  return loc === 'meeting_point' ? { serviceLocation: loc, meetingPoint: r.meetingPoint || '' } : { serviceLocation: loc };
}

/**
 * Ajoute le lieu aux objets déjà formatés (`out[i]` ↔ `bookings[i]`). Au plus deux lectures groupées, et seulement si une
 * réservation porte une valeur par défaut. Jamais bloquant.
 */
async function attachPlace2412(bookings, out) {
  if (!enabled()) return out;
  try {
    const doubt = bookings.filter((b) => b && DEFAULTS.has(String(b.serviceLocation || '')) && serviceFamily(b.serviceType) !== 'visit');
    const fromPost = new Map(); // réservation → demande d'origine
    let chosen = new Set();
    if (doubt.length) {
      const Application = require('../models/Application');
      const apps = await Application.find({ bookingId: { $in: doubt.map((b) => b._id) } }).select('bookingId postId').lean();
      for (const a of apps) fromPost.set(String(a.bookingId), a.postId ? String(a.postId) : '');
      const ids = [...new Set([...fromPost.values()].filter(Boolean))];
      if (ids.length) {
        const Post = require('../models/Post');
        const posts = await Post.find({ _id: { $in: ids }, placeChosen667: true }).select('_id').lean();
        chosen = new Set(posts.map((p) => String(p._id)));
      }
    }
    bookings.forEach((b, i) => {
      if (!b || !out[i]) return;
      const id = String(b._id);
      Object.assign(out[i], placeOf2412(b, !fromPost.has(id) || chosen.has(fromPost.get(id))));
    });
  } catch (e) {
    require('./logger').warn(`[bookingPlace2412] ${e && e.message ? e.message : e}`);
  }
  return out;
}

module.exports = { enabled, placeOf2412, attachPlace2412 };
