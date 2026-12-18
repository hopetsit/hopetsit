/**
 * 667 (BOB, 18/12/2026) — ITINÉRAIRE VERS LE LIEU D'UNE RENCONTRE GRATUITE : GRATUIT.
 * Essai iPhone du 18/12 : « Voir l'itinéraire » d'une rencontre confirmée ouvrait la boutique PawFollow (402).
 * Comme le chemin vers un ami (friendRoute611) ou vers une peluche (plushRoute667), le calcul passe par Valhalla /
 * OSRM publics, sans coût. On vérifie que la destination est bien le lieu d'une rencontre de CETTE personne :
 *   · elle est le propriétaire ou le prestataire de la rencontre (ses 3 profils comptent) ;
 *   · la rencontre est proposée ou confirmée, et pas terminée depuis plus de 3 heures ;
 *   · le chemin mène à son lieu (à ~80 m près). Un lieu écrit à la main, sans position, n'ouvre rien : l'app ne
 *     propose pas d'itinéraire dans ce cas (on ne peut pas vérifier où il mène).
 * Aucun paramètre demandé à l'app : les apps déjà installées en profitent aussi. Les autres itinéraires gardent
 * leur règle d'abonnement. Coupe-circuit : MEET_ROUTE_667=off.
 */
const TOLERANCE_M = 80;
const AFTER_MS = 3 * 3600 * 1000;
const OPEN = ['PENDING', 'ACCEPTED', 'RESCHEDULE_PROPOSED'];

function metersBetween(aLat, aLng, bLat, bLng) {
  const R = 6371000;
  const r = (d) => (d * Math.PI) / 180;
  const dLat = r(bLat - aLat);
  const dLng = r(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const off = () => /^(off|0|false|no)$/i.test(String(process.env.MEET_ROUTE_667 || '').trim());

/** true si (toLat, toLng) est le lieu d'une rencontre ouverte de cette personne. Ne lève jamais. */
async function meetRouteAllowed({ userId, toLat, toLng, now = Date.now() }) {
  try {
    if (off() || !userId || !Number.isFinite(toLat) || !Number.isFinite(toLng)) return false;
    let ids = [String(userId)];
    try { ids = (await require('./personScope').personIds(userId)).map(String); } catch (_) { /* un seul profil */ }
    const PreMeet = require('../models/PreMeet667');
    const meets = await PreMeet.find({
      status: { $in: OPEN },
      $or: [{ ownerId: { $in: ids } }, { providerId: { $in: ids } }],
      startAt: { $gte: new Date(now - 24 * 3600 * 1000) },
    }).select('lat lng startAt durationMin').limit(50).lean();
    return meets.some((m) => {
      const end = new Date(m.startAt).getTime() + (Number(m.durationMin) || 30) * 60000;
      return now <= end + AFTER_MS && Number.isFinite(m.lat) && Number.isFinite(m.lng) && metersBetween(toLat, toLng, m.lat, m.lng) <= TOLERANCE_M;
    });
  } catch (e) {
    require('./logger').warn(`[meetRoute667] ${e && e.message ? e.message : e}`);
    return false;
  }
}

module.exports = { meetRouteAllowed, TOLERANCE_M };
