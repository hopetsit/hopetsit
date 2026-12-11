'use strict';

/**
 * 661 (11/12/2026) — « OÙ et QUI APPELER » le jour du rendez-vous, sur le détail d'une réservation PAYÉE.
 *
 * Constat (relevé 661) : une fois payé, la fiche du rendez-vous n'affichait ni adresse ni téléphone. Ce que le serveur
 * renvoyait déjà (GET /bookings/my et GET /bookings/:id, `otherParty`) : le téléphone de L'AUTRE partie, l'adresse du
 * propriétaire au prestataire, mais au propriétaire seulement la VILLE du prestataire — même pour une garde chez le
 * gardien — et jamais de position ni de lieu du service. /bookings/:id/agreement et /price-summary : aucun contact.
 *
 * Bloc `meeting661`, ajouté à GET /bookings/:id seulement :
 *   { placeLabel, address, lat, lng, whose, ownerPhone, providerPhone, ownerFirstName, providerFirstName }
 *   · placeLabel ∈ 'owner_home' | 'provider_home' | 'meeting_point' (code stable, l'app le traduit) ;
 *   · whose      ∈ 'owner' | 'provider' (chez qui a lieu la remise ; point de rendez-vous = 'owner', c'est lui qui l'a fixé) ;
 *   · address / lat / lng / phones / prénoms : ABSENTS quand la donnée n'existe pas (jamais de valeur inventée).
 * Renvoyé UNIQUEMENT : à l'une des deux parties (contrôlé par l'appelant ET ici), réservation payée
 * (paymentStatus 'paid'), non annulée / non remboursée, sans blocage entre les deux, et verrou contacts ouvert
 * (evaluateContactsAccess — une réservation payée l'ouvre). Sinon `null`.
 * Coupe-circuit sans republier : MEETING_661=off.
 */

const enabled = () => String(process.env.MEETING_661 || '').toLowerCase() !== 'off';
const idOf = (v) => (v && typeof v === 'object' && v._id ? String(v._id) : (v ? String(v) : ''));
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const firstName = (n) => str(n).split(/\s+/)[0] || '';

/** Réservation payée et toujours valable ? */
function isPaidAndLive(b) {
  if (!b) return false;
  const pay = String(b.paymentStatus || '').toLowerCase();
  const st = String(b.status || '').toLowerCase();
  if (pay !== 'paid') return false;
  if (['cancelled', 'refunded', 'rejected', 'payment_failed'].includes(st)) return false;
  if (b.refundedAt || b.cancelledAt) return false;
  return true;
}

/** Chez qui a lieu la remise : 'owner' | 'provider' | 'meeting_point'. Pure. */
function placeOf(b) {
  const loc = String(b.serviceLocation || '');
  if (loc === 'at_sitter') return 'provider';
  if (loc === 'meeting_point' && str(b.meetingPoint)) return 'meeting_point';
  if (loc === 'at_owner' || loc === 'pickup') return 'owner';
  if (b.houseSittingVenue === 'sitters_home') return 'provider';
  return 'owner'; // domicile du propriétaire (promenade, visite, garde chez lui, inconnu)
}

function coordsOf(person) {
  const c = person && person.location && Array.isArray(person.location.coordinates) ? person.location.coordinates : null;
  if (!c || c.length < 2) return null;
  const lng = Number(c[0]);
  const lat = Number(c[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/** Assemble le bloc à partir des deux fiches (lean). Pure. */
function shape(b, owner, provider) {
  const where = placeOf(b);
  const out = {};
  if (where === 'meeting_point') {
    out.placeLabel = 'meeting_point';
    out.whose = 'owner';
    out.address = str(b.meetingPoint);
  } else {
    const p = where === 'provider' ? provider : owner;
    out.placeLabel = where === 'provider' ? 'provider_home' : 'owner_home';
    out.whose = where;
    const addr = str(p && p.address);
    if (addr) out.address = addr;
    const c = coordsOf(p);
    if (c) { out.lat = c.lat; out.lng = c.lng; }
  }
  const op = str(owner && owner.mobile);
  const pp = str(provider && provider.mobile);
  if (op) out.ownerPhone = op;
  if (pp) out.providerPhone = pp;
  const of = firstName(owner && owner.name);
  const pf = firstName(provider && provider.name);
  if (of) out.ownerFirstName = of;
  if (pf) out.providerFirstName = pf;
  return out;
}

/**
 * @param booking  réservation (document ou lean, peuplée ou non)
 * @param viewer   { id, role } de la personne qui lit
 * @returns {Promise<object|null>}
 */
async function buildMeeting661(booking, viewer) {
  try {
    if (!enabled() || !booking || !viewer || !viewer.id) return null;
    if (!isPaidAndLive(booking)) return null;
    const ownerId = idOf(booking.ownerId);
    const providerId = idOf(booking.walkerId || booking.sitterId);
    const providerRole = booking.walkerId ? 'walker' : 'sitter';
    if (!ownerId || !providerId) return null;
    const vid = String(viewer.id);
    const isParty = (viewer.role === 'owner' && vid === ownerId)
      || (viewer.role === providerRole && vid === providerId);
    if (!isParty) return null;

    const { isOwnerSitterInteractionBlocked } = require('../services/blockService');
    if (await isOwnerSitterInteractionBlocked(ownerId, providerId)) return null;
    const { evaluateContactsAccess } = require('../services/chatAccessService');
    const acc = await evaluateContactsAccess({ userId: vid, otherUserId: vid === ownerId ? providerId : ownerId });
    if (acc && acc.locked) return null;

    const Owner = require('../models/Owner');
    const Provider = require(providerRole === 'walker' ? '../models/Walker' : '../models/Sitter');
    const fields = 'name mobile address location';
    const [owner, provider] = await Promise.all([
      Owner.findById(ownerId).select(fields).lean(),
      Provider.findById(providerId).select(fields).lean(),
    ]);
    if (!owner || !provider) return null;
    return shape(booking, owner, provider);
  } catch (_) {
    return null; // dans le doute, rien
  }
}

module.exports = { buildMeeting661, isPaidAndLive, placeOf, shape };
