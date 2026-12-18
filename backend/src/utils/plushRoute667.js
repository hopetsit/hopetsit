/**
 * 667 (décision de Daniel du 15/12/2026 : « Oui, gratuit ») — ITINÉRAIRE VERS UNE PELUCHE : GRATUIT.
 * Comme le chemin vers un ami (friendRoute611), le calcul passe par Valhalla / OSRM publics, sans coût.
 * Le reste (spots, lieux) reste un avantage d'abonnement : on vérifie donc que la destination est bien une
 * vraie peluche du jour, encore à attraper, et que le chemin mène à elle (à ~60 m près).
 * `plushRouteCheck({ plushId, toLat, toLng, now })` → { ok:true } ; { ok:false, status, code } sinon.
 */
const mongoose = require('mongoose');

const TOLERANCE_M = 60;

function metersBetween(aLat, aLng, bLat, bLng) {
  const R = 6371000;
  const r = (d) => (d * Math.PI) / 180;
  const dLat = r(bLat - aLat);
  const dLng = r(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function plushRouteCheck({ plushId, toLat, toLng, now = Date.now() }) {
  const id = String(plushId || '');
  if (!mongoose.isValidObjectId(id)) return { ok: false, status: 403, code: 'PLUSH_NOT_FOUND' };
  const PawPlush = require('../models/PawPlush');
  const plush = await PawPlush.findById(id).select('location day copyOf testCopy').lean();
  if (!plush || plush.copyOf || plush.testCopy || !plush.location) return { ok: false, status: 403, code: 'PLUSH_NOT_FOUND' };
  const [pLng, pLat] = plush.location.coordinates || [];
  if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) return { ok: false, status: 403, code: 'PLUSH_NOT_FOUND' };
  const { dayKeyFor } = require('../services/plushService607');
  if (plush.day !== dayKeyFor(pLng, now, pLat)) return { ok: false, status: 403, code: 'PLUSH_EXPIRED' };
  if (metersBetween(toLat, toLng, pLat, pLng) > TOLERANCE_M) return { ok: false, status: 403, code: 'PLUSH_TOO_FAR' };
  return { ok: true };
}

module.exports = { plushRouteCheck, TOLERANCE_M };
