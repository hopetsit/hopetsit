/**
 * 655 (05/12/2026) — VIE PRIVÉE DES DEMANDES (pendant « propriétaire » du lot 655).
 *
 * Une demande de garde « chez moi » porte la position du DOMICILE du propriétaire.
 * Avant : GET /posts, /posts/requests, /posts/by-id/:id… la renvoyaient telle quelle à
 * tout utilisateur connecté ; /posts/requests/nearby floutait le point affiché mais
 * filtrait (rayon), triait et donnait `distanceKm` (à 10 m près) sur le point EXACT ;
 * /posts/requests/by-owner/:id donnait une distance au km sur le point exact depuis un
 * point de recherche choisi librement (bascule d'arrondi = domicile retrouvé).
 *
 * Règle :
 *  - le PROPRIÉTAIRE de la demande (n'importe lequel de ses 3 profils) reçoit l'exact ;
 *  - le prestataire dont la réservation liée est PAYÉE reçoit l'exact (il doit venir) —
 *    même limite que ZOE pour les réservations (utils/sanitize.js, blurParty655) ;
 *  - tout autre lecteur reçoit le point FLOUTÉ (~1 km, blurLngLat, graine = id de la
 *    demande — le même point que la PawMap affichait déjà depuis v584) ; rayon, tri et
 *    distance se calculent sur ce point affiché ;
 *  - un point flouté renvoyé par un formulaire de modification n'est JAMAIS réécrit en
 *    base (restoreEchoedPoint).
 * Le ciblage des alertes (requestAlert612), APPLY_MAX_KM et le reste du serveur lisent la
 * base : ils gardent les positions exactes.
 */
const { blurLngLat, coarsenLocation, WORLD_APPROX_KM } = require('./coarseLocation');

/** Point exact { lat, lng } d'un bloc location de demande ({ lat, lng } ou { coordinates }). */
function pointOf(loc) {
  if (!loc || typeof loc !== 'object') return null;
  let lat = null;
  let lng = null;
  if (loc.lat !== null && loc.lat !== undefined && loc.lat !== '' && loc.lng !== null && loc.lng !== undefined && loc.lng !== '') {
    lat = Number(loc.lat); lng = Number(loc.lng);
  }
  if (!(Number.isFinite(lat) && Number.isFinite(lng)) && Array.isArray(loc.coordinates) && loc.coordinates.length >= 2) {
    lng = Number(loc.coordinates[0]); lat = Number(loc.coordinates[1]);
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** Point AFFICHÉ (flouté) d'une demande, ou null. */
function shownPointOf(loc, postId) {
  const p = pointOf(loc);
  if (!p) return null;
  const [lng, lat] = blurLngLat(p.lat, p.lng, String(postId || ''));
  return { lat, lng };
}

// Champs du bloc location recopiés pour un tiers. Pas d'adresse, pas de champ libre.
// `label` n'est gardé que s'il ne contient aucun chiffre (un nom de ville, jamais
// « 12 rue … ») ; `postalCode` reste (zone de plusieurs km², lue par l'estimation de prix
// du site — pas plus précis que le floutage).
const SAFE_KEYS = ['city', 'postalCode', 'country', 'countryCode'];

/** Bloc location d'une demande tel qu'un tiers le reçoit. */
function publicPostLocation(loc, postId) {
  if (!loc || typeof loc !== 'object') return loc || null;
  const out = {};
  for (const k of SAFE_KEYS) if (loc[k] !== undefined) out[k] = loc[k];
  if (typeof loc.label === 'string' && !/\d/.test(loc.label)) out.label = loc.label;
  if (out.city === undefined) out.city = '';
  const shown = shownPointOf(loc, postId);
  if (shown) {
    out.lat = shown.lat;
    out.lng = shown.lng;
    if (Array.isArray(loc.coordinates)) out.coordinates = [shown.lng, shown.lat];
    out.approx = true;
    out.approxKm = WORLD_APPROX_KM;
  } else {
    out.lat = null;
    out.lng = null;
  }
  return out;
}

/**
 * Applique la règle à une demande déjà sérialisée (sanitizePost / carte « nearby »).
 * @param {object} post   demande sérialisée (modifiée sur place)
 * @param {object} raw    document d'origine (position exacte)
 * @param {boolean} exact le lecteur a droit à l'exact (propriétaire, prestataire payé)
 */
function applyPostPrivacy(post, raw, exact) {
  if (!post || typeof post !== 'object') return post;
  // 655 (06/12, BOB) — point de rendez-vous (texte libre) : même limite que la position exacte.
  require('./meetingPoint655').applyMeetingPoint655(post, !!exact);
  if (exact) return post;
  const id = String((raw && raw._id) || post.id || post._id || '');
  const loc = raw && raw.location !== undefined ? raw.location : post.location;
  post.location = loc ? publicPostLocation(loc, id) : (loc || null);
  // Propriétaire peuplé (sanitizeUser) : position de PROFIL floutée, comme sa fiche.
  if (post.owner && typeof post.owner === 'object' && post.owner.location) {
    const out = coarsenLocation(post.owner.location, String(post.owner.id || post.owner._id || ''), false);
    if (out) post.owner.location = out;
  }
  return post;
}

const _idOf = (v) => (v && typeof v === 'object' ? String(v._id || v.id || '') : String(v || ''));

/**
 * Ids des demandes dont CE lecteur reçoit la position exacte.
 * @param {Set<string>} selfIds ids des 3 profils du lecteur (identityGroup.selfIdSet)
 * @param {object[]} posts documents Post (ownerId peuplé ou non, reservedBy)
 */
async function exactPostIdsFor(selfIds, posts) {
  const out = new Set();
  // 655 (point 5) — `out.self` : demandes dont le lecteur EST le propriétaire (fiche propriétaire complète).
  out.self = new Set();
  if (!selfIds || !selfIds.size || !Array.isArray(posts)) return out;
  const paidCandidates = [];
  for (const p of posts) {
    if (!p) continue;
    const id = String(p._id || p.id || '');
    if (selfIds.has(_idOf(p.ownerId))) { out.add(id); out.self.add(id); continue; }
    const rb = p.reservedBy;
    if (rb && rb.bookingId && rb.providerId && selfIds.has(_idOf(rb.providerId))) {
      paidCandidates.push({ id, bookingId: _idOf(rb.bookingId) });
    }
  }
  if (paidCandidates.length) {
    try {
      const Booking = require('../models/Booking');
      const paid = await Booking.find({ _id: { $in: paidCandidates.map((c) => c.bookingId) }, paymentStatus: 'paid' })
        .select('_id').lean();
      const paidSet = new Set(paid.map((b) => String(b._id)));
      for (const c of paidCandidates) if (paidSet.has(c.bookingId)) out.add(c.id);
    } catch (_) { /* dans le doute : flouté */ }
  }
  return out;
}

/** Raccourci : ids exacts pour la requête HTTP courante. */
async function exactPostIdsForReq(req, posts) {
  let selfIds = new Set();
  try {
    if (req && req.user && req.user.id) selfIds = await require('./identityGroup').selfIdSet(req);
  } catch (_) { selfIds = new Set(); }
  if (req && req.user && req.user.id) selfIds.add(String(req.user.id));
  const out = await exactPostIdsFor(selfIds, posts);
  // 655e — staff : textes libres de la demande intacts (la position reste floutée).
  out.staff = await require('./postText655e').isStaffReader655e(req);
  return out;
}

/** Options de `sanitizePost` pour UNE demande et la requête courante : { exact, self }. */
async function privacyOptsForReq(req, post) {
  const set = await exactPostIdsForReq(req, [post]);
  const id = String((post && (post._id || post.id)) || '');
  return { exact: set.has(id), self: set.self.has(id), staff: set.staff === true };
}

/**
 * 655 (point 5, BOB) — le PROPRIÉTAIRE tel qu'un tiers le voit dans une demande (visiteur, prestataire, autre
 * propriétaire, prestataire payé compris : ses coordonnées passent par la réservation, pas par l'annonce).
 * Avant : `sanitizeUser` (liste NOIRE) laissait sortir nom de famille, statut, dates de connexion, boosts,
 * abonnements… et les cartes `ownerData` renvoyaient l'e-mail. Désormais une liste BLANCHE : prénom + initiale
 * (publicName2809), photo, présentation, ville (position de profil floutée), note, identité vérifiée, rang.
 * Les champs lus en chaîne par l'app 654 / le site (`email`) restent présents, vides.
 */
const OWNER_SAFE_KEYS = ['id', 'role', 'avatar', 'profilePicture', 'bio', 'city', 'location', 'rating', 'reviewsCount',
  'identityVerified', 'rank', 'isTopOwner'];
function publicPostOwner655(owner) {
  if (!owner || typeof owner !== 'object') return owner;
  const out = {};
  for (const k of OWNER_SAFE_KEYS) if (owner[k] !== undefined) out[k] = owner[k];
  if (out.id === undefined && owner._id !== undefined) out.id = String(owner._id);
  if (out.location && typeof out.location === 'object') {
    const loc = out.location;
    const keep = {};
    for (const k of ['type', 'coordinates', 'city', 'lat', 'lng', 'approx', 'approxKm', 'country', 'countryCode']) {
      if (loc[k] !== undefined) keep[k] = loc[k];
    }
    out.location = keep;
  }
  Object.assign(out, require('./publicName2809').publicNameFields(owner));
  out.email = '';
  return out;
}

/**
 * Même règle pour le propriétaire tel qu'un PRESTATAIRE le reçoit dans ses candidatures (GET /applications/my) :
 * l'app 654 (ApplicationUser) lit id, name, email, mobile, language, address, acceptedTerms, service, verified,
 * createdAt, updatedAt, avatar (objet) — les champs de contact restent présents, vides.
 */
function applicationOwner655(owner) {
  if (!owner || typeof owner !== 'object') return owner;
  const out = publicPostOwner655(owner);
  for (const k of ['language', 'service', 'verified', 'acceptedTerms', 'createdAt', 'updatedAt']) {
    if (owner[k] !== undefined) out[k] = owner[k];
  }
  out.mobile = '';
  out.address = '';
  return out;
}

/**
 * Carte `owner` des listes de demandes ({ id, name, email, avatar, bio }, forme lue par l'app 654 PostOwner et le
 * site RequestPost.owner). Le propriétaire lui-même : tout, comme avant. Un tiers : prénom + initiale, e-mail vide.
 */
function ownerCard655(owner, self, fallbackId = '') {
  const id = (owner && owner._id && owner._id.toString()) || fallbackId || '';
  const avatar = (owner && owner.avatar && owner.avatar.url) || '';
  const bio = (owner && owner.bio) || '';
  if (self) return { id, name: (owner && owner.name) || '', email: (owner && owner.email) || '', avatar, bio };
  const name = owner ? require('./publicName2809').publicNameFields(owner).name : '';
  return { id, name, email: '', avatar, bio };
}

/**
 * Modification d'une demande : si le formulaire renvoie le point FLOUTÉ (lu ailleurs que
 * dans « mes demandes »), on garde la position exacte en base. Retire aussi les marqueurs
 * de lecture (`approx`, `approxKm`) : jamais enregistrés.
 */
function restoreEchoedPoint(prev, next, postId) {
  if (!next || typeof next !== 'object' || Array.isArray(next)) return next;
  const clean = { ...next };
  delete clean.approx;
  delete clean.approxKm;
  const before = pointOf(prev);
  const incoming = pointOf(clean);
  if (!before || !incoming) return clean;
  const shown = shownPointOf(prev, postId);
  const EPS = 2e-5; // l'arrondi des points affichés est à 1e-5
  if (shown && Math.abs(incoming.lat - shown.lat) <= EPS && Math.abs(incoming.lng - shown.lng) <= EPS) {
    clean.lat = before.lat;
    clean.lng = before.lng;
    if (Array.isArray(clean.coordinates)) clean.coordinates = [before.lng, before.lat];
  }
  return clean;
}

module.exports = {
  publicPostOwner655, applicationOwner655, ownerCard655, OWNER_SAFE_KEYS, privacyOptsForReq,
  pointOf, shownPointOf, publicPostLocation, applyPostPrivacy, exactPostIdsFor, exactPostIdsForReq, restoreEchoedPoint,
};
