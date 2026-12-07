'use strict';
/**
 * 655e (06/12/2026, BOB — restes P3 de ZOE) : TEXTES LIBRES d'une demande et d'une candidature.
 *
 * Avant : le texte de la demande (`body`, `notes`, traductions) sortait brut partout, `/requests/public` (sans
 * compte) compris ; la description d'une candidature (`description`, `postBody`) arrivait brute chez le
 * propriétaire avant paiement. Un téléphone, un e-mail, un lien, un pseudo ou une adresse écrit dedans
 * contournait tout le reste (contacts verrouillés, position floutée, « Prénom X. »).
 *
 * Règle : le même nettoyage que les textes de l'animal (petCard655.cleanPetText655, version durcie par ZOE)
 * pour tout lecteur autre que l'AUTEUR du texte, le staff et l'autre partie d'une réservation PAYÉE.
 *  - demande : auteur = le propriétaire (ses 3 profils) ; le prestataire payé = lecteur « exact » de
 *    postPrivacy655 (réservation liée payée) ;
 *  - candidature : auteur = le prestataire ; le propriétaire la lit nettoyée tant qu'aucune réservation
 *    n'est payée entre eux ;
 *  - réservation (`description` recopiée de la candidature, ou écrite par le propriétaire en réservation
 *    directe) : intacte une fois payée ; avant, nettoyée pour l'autre partie.
 * Les messages du chat ne passent JAMAIS par ici (règle CONTACTS_FREE_UNTIL_USERS).
 * Coupe-circuit sans republier : POST_BODY_655=off.
 */
const { cleanPetText655 } = require('./petCard655');

const enabled = () => String(process.env.POST_BODY_655 || '').toLowerCase() !== 'off';

/** Texte tel qu'un lecteur non autorisé le reçoit (non-chaîne / vide : inchangé). */
function cleanText655e(v) {
  if (typeof v !== 'string' || !v.trim()) return v;
  return cleanPetText655(v);
}

/** Demande sérialisée : body, notes, traductions (modifiée sur place). */
function cleanPostTexts655e(post) {
  if (!post || typeof post !== 'object' || !enabled()) return post;
  if ('body' in post) post.body = cleanText655e(post.body);
  if ('notes' in post) post.notes = cleanText655e(post.notes);
  if (post.translations && typeof post.translations === 'object' && !Array.isArray(post.translations)) {
    const t = {};
    for (const [k, v] of Object.entries(post.translations)) t[k] = cleanText655e(v);
    post.translations = t;
  }
  return post;
}

/** ZOE 655e — suppléments (`pricing.addOns[].description`, texte libre du prestataire) : même nettoyage. */
function cleanAddOns655e(node) {
  const list = node && node.pricing && Array.isArray(node.pricing.addOns) ? node.pricing.addOns : null;
  if (!list) return node;
  node.pricing.addOns = list.map((x) => (x && typeof x === 'object' && typeof x.description === 'string'
    ? { ...(typeof x.toObject === 'function' ? x.toObject() : x), description: cleanText655e(x.description) } : x));
  return node;
}

/**
 * ZOE 655e — commentaires d'une DEMANDE (texte libre + nom de l'auteur) pour un lecteur non autorisé :
 * texte nettoyé, auteur en « Prénom X. ». Les publications sociales (postType ≠ request) ne sont pas touchées.
 */
function cleanPostComments655e(post) {
  if (!post || !Array.isArray(post.comments) || !enabled()) return post;
  const { publicNameFields } = require('./publicName2809');
  post.comments = post.comments.map((c) => (c && typeof c === 'object' ? {
    ...c,
    body: cleanText655e(c.body),
    authorName: c.authorName ? publicNameFields({ name: c.authorName }).name : c.authorName,
  } : c));
  return post;
}

/** Le lecteur de la requête est-il staff (drapeau ou e-mail du staff) ? Mis en cache sur `req`. */
async function isStaffReader655e(req) {
  if (!req || !req.user || !req.user.id) return false;
  if (req._staff655e !== undefined) return req._staff655e;
  req._staff655e = (async () => {
    try {
      if (String(req.user.role || '').toLowerCase() === 'admin') return true;
      if (await require('./staffAccess589').isStaffPerson(String(req.user.id))) return true;
      const u = await require('../services/chatAccessService').hasContactsUnlock(String(req.user.id));
      return !!(u && u.reason === 'staff');
    } catch (_) {
      return false;
    }
  })();
  return req._staff655e;
}

/**
 * 657 — candidatures liées à une liste de réservations (« la description vient-elle d'une candidature ? ») : la même
 * lecture qu'avant, partagée pendant la requête pour que le contrôleur puisse la lancer plus tôt (primeBookingApps657).
 */
function bookingAppRows657(ids) {
  const rm657 = require('./requestMemo657');
  const list = [...new Set(ids.map(String))].sort();
  return rm657.memo657(`appsByBooking:${list.join(',')}`, () => {
    const Application = require('../models/Application');
    return Application.find({ bookingId: { $in: list } }).select('bookingId').lean();
  });
}
function primeBookingApps657(ids) {
  const rm657 = require('./requestMemo657');
  if (!rm657.active657() || !enabled()) return;
  const list = (ids || []).map(String).filter((x) => /^[a-f0-9]{24}$/i.test(x));
  if (list.length) Promise.resolve(bookingAppRows657(list)).catch(() => {});
}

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

const isPaid = (node) => {
  if (!node || typeof node !== 'object') return false;
  return String(node.paymentStatus || '').toLowerCase() === 'paid' || String(node.status || '').toLowerCase() === 'paid';
};

/**
 * Réponses /applications, /bookings, /conversations : description des candidatures et des réservations.
 * Candidature reconnue à sa clé `postBody` (toujours présente dans sanitizeApplication) ; réservation à
 * `paymentStatus` + `description`. Le reste de la réponse (messages du chat compris) n'est pas touché.
 */
async function maskBodyTexts655e(body, req) {
  if (!enabled() || !body || typeof body !== 'object' || !req || !req.user || !req.user.id) return body;
  const readerId = String(req.user.id);
  let selfP = null;
  const self = () => {
    if (!selfP) selfP = require('./identityGroup').selfIdSet(req).then((s) => { s.add(readerId); return s; }, () => new Set([readerId]));
    return selfP;
  };
  const paidWith = new Map();
  const paidBetween = (otherId) => {
    if (!otherId) return Promise.resolve(false);
    if (!paidWith.has(otherId)) {
      paidWith.set(otherId, require('../services/chatAccessService').hasPaidBookingBetween(readerId, otherId).then(Boolean, () => false));
    }
    return paidWith.get(otherId);
  };

  const apps = [];
  const bookings = [];
  const seen = new Set();
  const visit = (node, depth) => {
    if (!node || typeof node !== 'object' || depth > 8 || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) { node.forEach((x) => visit(x, depth + 1)); return; }
    if ('postBody' in node && ('description' in node || 'postId' in node)) apps.push(node);
    else if ('paymentStatus' in node && typeof node.description === 'string') bookings.push(node);
    for (const v of Object.values(node)) if (v && typeof v === 'object') visit(v, depth + 1);
  };
  try {
    visit(body, 0);
    if (!apps.length && !bookings.length) return body;
    if (await isStaffReader655e(req)) return body;
    const mine = await self();

    for (const a of apps) {
      const author = idOf(a.sitter) || idOf(a.walker) || idOf(a.sitterId) || idOf(a.walkerId);
      if (author && mine.has(author)) continue;
      if (isPaid(a.booking) || isPaid(a.bookingId)) continue;
      // eslint-disable-next-line no-await-in-loop
      if (author && (await paidBetween(author))) continue;
      a.description = cleanText655e(a.description);
      a.postBody = cleanText655e(a.postBody);
      cleanAddOns655e(a);
    }

    if (bookings.length) {
      // Auteur de la description : le prestataire si la réservation vient d'une candidature, sinon le propriétaire.
      const ids = bookings.map((b) => idOf(b.id || b._id)).filter((x) => /^[a-f0-9]{24}$/i.test(x));
      let fromApp = new Set();
      if (ids.length) {
        try {
          const rows = await bookingAppRows657(ids);
          fromApp = new Set(rows.map((r) => idOf(r.bookingId)));
        } catch (_) { fromApp = new Set(); }
      }
      for (const b of bookings) {
        if (isPaid(b)) continue;
        const owner = idOf(b.owner) || idOf(b.ownerId);
        const provider = idOf(b.sitter) || idOf(b.walker) || idOf(b.sitterId) || idOf(b.walkerId);
        const viaApp = fromApp.has(idOf(b.id || b._id));
        const author = viaApp ? provider : owner;
        if (author && mine.has(author)) continue;
        if (!author) {
          // Forme reconstruite à la main (_formatBookingForUser : seulement `otherParty`) : le rôle du lecteur suffit.
          const role = String(req.user.role || '').toLowerCase();
          if (viaApp ? (role === 'sitter' || role === 'walker') : role === 'owner') continue;
        }
        b.description = cleanText655e(b.description);
        cleanAddOns655e(b);
      }
    }
  } catch (_) { /* réponse laissée telle quelle */ }
  return body;
}

module.exports = { enabled, cleanText655e, cleanPostTexts655e, cleanPostComments655e, cleanAddOns655e, isStaffReader655e, maskBodyTexts655e, primeBookingApps657 };
