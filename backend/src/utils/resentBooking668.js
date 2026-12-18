'use strict';

/**
 * 18/12/2026 (BOB, essai de la 668) — une réservation directe renvoyée (l'app a affiché une erreur à tort, double
 * appui, réseau coupé) ne doit pas en créer une deuxième.
 */
const WINDOW_MS = 10 * 60 * 1000;
const instant = (v) => { const t = v ? new Date(v).getTime() : NaN; return Number.isFinite(t) ? t : 0; };
/** Même instant à la minute près : deux visites le même jour à des heures différentes sont deux réservations. */
const sameTime = (a, b) => Math.abs(instant(a) - instant(b)) < 60000;
const sameSet = (a, b) => { const x = (a || []).map(String).sort(); const y = (b || []).map(String).sort(); return x.length === y.length && x.every((v, i) => v === y[i]); };

/** La même demande ? Pure. */
function isSameRequest(existing, next) {
  return sameSet(existing.petIds, next.petIds)
    && String(existing.serviceType || '') === String(next.serviceType || '')
    && String(existing.timeSlot || '').trim() === String(next.timeSlot || '').trim()
    && sameTime(existing.startDate || existing.date, next.startDate)
    && sameTime(existing.endDate, next.endDate)
    && Math.abs(Number(existing.pricing && existing.pricing.totalPrice) - Number(next.totalPrice)) < 0.005;
}

/** @returns {Promise<string|null>} id de la réservation déjà créée. */
async function findResentBooking(Booking, next, now = Date.now()) {
  const rows = await Booking.find({
    ownerId: next.ownerId,
    ...(next.providerType === 'walker' ? { walkerId: next.providerId } : { sitterId: next.providerId }),
    status: { $in: ['pending', 'accepted', 'agreed'] },
    createdAt: { $gte: new Date(now - WINDOW_MS) },
  }).select('petIds serviceType timeSlot date startDate endDate pricing.totalPrice').sort({ createdAt: -1 }).limit(20).lean();
  const hit = rows.find((b) => isSameRequest(b, next));
  return hit ? hit._id : null;
}

module.exports = { findResentBooking, isSameRequest, WINDOW_MS };
