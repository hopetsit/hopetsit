'use strict';

/**
 * 655 (06/12/2026, décision de BOB) — POINT DE RENDEZ-VOUS (`meetingPoint`, texte libre,
 * très souvent l'adresse du domicile). Il sortait tel quel pour tout lecteur d'une demande
 * (/posts, /posts/requests, nearby, by-id, by-owner) et dans la candidature / la réservation
 * du prestataire (le champ y est recopié depuis la demande) avant tout paiement.
 *
 * Même limite que la position exacte (postPrivacy655) : le PROPRIÉTAIRE et le prestataire
 * dont la réservation est PAYÉE le lisent ; pour tout autre lecteur le champ reste présent
 * mais VIDE, avec `meetingPointHidden655: true` (false pour un lecteur autorisé).
 *
 * Inventaire du modèle Post (06/12) : `meetingPoint` est le seul champ de lieu en texte libre.
 * Le bloc `location` (address, label avec chiffres, rue…) passe déjà par une liste blanche
 * (postPrivacy655.publicPostLocation : city, postalCode, country, countryCode, label sans chiffre).
 * Coupe-circuit sans republier : MEETING_POINT_655=off.
 */

const enabled = () => String(process.env.MEETING_POINT_655 || '').toLowerCase() !== 'off';

/** Sur une demande / candidature / réservation sérialisée (modifiée sur place). */
function applyMeetingPoint655(obj, allowed) {
  if (!obj || typeof obj !== 'object' || !enabled()) return obj;
  if (allowed) {
    if ('meetingPoint' in obj) obj.meetingPointHidden655 = false;
    return obj;
  }
  // ZOE / BOB (contrôle de production 655d) : `true` seulement si un point de rendez-vous EXISTE et est masqué ;
  // une garde à domicile (aucun point) → false, sinon l'app affichait « communiqué après la réservation » pour rien.
  const had = typeof obj.meetingPoint === 'string' && obj.meetingPoint.trim() !== '';
  obj.meetingPoint = '';
  obj.meetingPointHidden655 = had;
  return obj;
}

const idOf = (v) => {
  if (!v) return '';
  if (typeof v === 'object') return String(v.id || v._id || '');
  return String(v);
};
const isPaid = (n) => !!n && typeof n === 'object'
  && (String(n.paymentStatus || '').toLowerCase() === 'paid' || String(n.status || '').toLowerCase() === 'paid');

/**
 * Réponses des routes réservations / candidatures / conversations : tout objet portant
 * `meetingPoint` est traité. Lecteur propriétaire (jeton owner) : ces routes ne lui
 * renvoient que SES réservations / candidatures → lisible. Prestataire : lisible si la
 * réservation (l'objet lui-même, ou sa `bookingId`) est payée, ou s'il est le propriétaire.
 */
async function maskBodyMeetingPoint655(body, req, selfIds) {
  if (!enabled() || !body || typeof body !== 'object') return body;
  const role = String((req && req.user && req.user.role) || '').toLowerCase();
  const ownerReader = role === 'owner';
  const self = selfIds || new Set([String((req && req.user && req.user.id) || '')]);
  const bookingPaid = new Map();
  const paidBooking = async (ref) => {
    if (!ref) return false;
    if (typeof ref === 'object' && ('paymentStatus' in ref || 'status' in ref)) return isPaid(ref);
    const id = idOf(ref);
    if (!/^[a-fA-F0-9]{24}$/.test(id)) return false;
    if (!bookingPaid.has(id)) {
      const Booking = require('../models/Booking');
      bookingPaid.set(id, Booking.findById(id).select('paymentStatus status').lean().then(isPaid).catch(() => false));
    }
    return bookingPaid.get(id);
  };
  const seen = new Set();
  const visit = async (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 7 || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) { for (const it of node) await visit(it, depth + 1); return; }
    if (Object.prototype.hasOwnProperty.call(node, 'meetingPoint')) {
      const ownerId = idOf(node.owner) || idOf(node.ownerId);
      const allowed = ownerReader
        || (ownerId && self.has(ownerId))
        || isPaid(node)
        || (await paidBooking(node.bookingId))
        || (await paidBooking(node.booking));
      applyMeetingPoint655(node, allowed);
    }
    for (const v of Object.values(node)) if (v && typeof v === 'object') await visit(v, depth + 1);
  };
  try { await visit(body, 0); } catch (_) { /* jamais bloquant */ }
  return body;
}

module.exports = { enabled, applyMeetingPoint655, maskBodyMeetingPoint655 };
