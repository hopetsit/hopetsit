'use strict';
/**
 * 655 (05/12/2026, demande de Daniel) — « RETROUVER SES PROFILS » : le propriétaire retrouve ses
 * préférés (cœur, Owner.favoriteProviders, existant depuis v444) et les profils vus récemment
 * (Owner.viewedProviders655, 20 au plus, le plus récent d'abord).
 * Contrat : ~/hopetsit-social/CONTRAT_RETROUVER_655.md.
 *
 * Carte du prestataire = MÊMES fonctions que la carte de candidature (utils/sanitize.sanitizeUser,
 * donc jamais d'e-mail, téléphone, adresse, IBAN…) + règles des listes publiques (prénom + initiale,
 * ville publiable : utils/publicListEntry607b), puis liste blanche des champs utiles à une vignette.
 * Un prestataire supprimé, suspendu, banni ou retiré de la vitrine (hiddenFromPublic) n'apparaît pas.
 *
 * `candidacies` : candidatures de CE prestataire sur les demandes de CE propriétaire, en attente ou
 * choisies, non archivées, dont la demande existe encore (utils/applicationsVisible3110).
 *
 * COUPE-CIRCUIT : VIEWED_PROVIDERS_655=off → POST 204 sans écrire, GET liste vide (les préférés ne
 * sont pas concernés).
 */
const mongoose = require('mongoose');

const MAX_VIEWED = 20;
const ROLES = ['sitter', 'walker'];

const viewedEnabled = () => String(process.env.VIEWED_PROVIDERS_655 || '').trim().toLowerCase() !== 'off';
const modelFor = (role) => (role === 'walker' ? require('../models/Walker') : require('../models/Sitter'));
const keyOf = (role, id) => `${role}:${String(id)}`;
const isOid = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v) && mongoose.Types.ObjectId.isValid(v);

/** Champs gardés sur la vignette (tout le reste de sanitizeUser est écarté). */
function cardOf(doc, role) {
  const { sanitizeUser } = require('../utils/sanitize');
  const { toPublicListEntry } = require('../utils/publicListEntry607b');
  const safe = toPublicListEntry(doc, sanitizeUser(doc));
  if (!safe) return null;
  const boosted = !!(doc.boostExpiry && new Date(doc.boostExpiry).getTime() > Date.now());
  const rating = Number(doc.averageRating || doc.rating || 0) || 0;
  const card = {
    id: safe.id,
    role,
    name: safe.name || '',
    firstName: safe.firstName || '',
    avatar: { url: (safe.avatar && safe.avatar.url) || '' },
    city: (safe.location && safe.location.city) || '',
    rating: Math.round(rating * 10) / 10,
    reviewsCount: Number(doc.reviewsCount || 0) || 0,
    identityVerified: safe.identityVerified === true,
    rank: safe.rank || null,
    isBoosted: boosted,
    profilePath: `/p/${role}/${safe.id}`,
  };
  if (safe.presentationVideo655) card.presentationVideo655 = safe.presentationVideo655;
  return card;
}

/** Charge les prestataires cités (une requête par rôle) → Map 'role:id' → vignette. Invisibles exclus. */
async function loadCards(refs) {
  const out = new Map();
  for (const role of ROLES) {
    const ids = [...new Set(refs.filter((r) => r.providerRole === role && isOid(String(r.providerId))).map((r) => String(r.providerId)))];
    if (!ids.length) continue;
    // eslint-disable-next-line no-await-in-loop
    const docs = await modelFor(role).find({
      _id: { $in: ids },
      status: { $nin: ['suspended', 'banned'] },
      hiddenFromPublic: { $ne: true },
    }).lean();
    for (const d of docs) {
      const c = cardOf(d, role);
      if (c) out.set(keyOf(role, d._id), c);
    }
  }
  return out;
}

/** Candidatures en cours de chaque prestataire sur les demandes de ce propriétaire → Map 'role:id' → [...] */
async function loadCandidacies(ownerId, refs) {
  const out = new Map();
  if (!isOid(String(ownerId || ''))) return out;
  const sitterIds = refs.filter((r) => r.providerRole === 'sitter' && isOid(String(r.providerId))).map((r) => String(r.providerId));
  const walkerIds = refs.filter((r) => r.providerRole === 'walker' && isOid(String(r.providerId))).map((r) => String(r.providerId));
  const or = [];
  if (sitterIds.length) or.push({ sitterId: { $in: sitterIds } });
  if (walkerIds.length) or.push({ walkerId: { $in: walkerIds } });
  if (!or.length) return out;
  const Application = require('../models/Application');
  const apps = await Application.find({
    ownerId: String(ownerId),
    status: { $in: ['pending', 'accepted'] },
    archivedAt: null,
    $or: or,
  })
    .select('postId sitterId walkerId status pricing.totalPrice pricing.currency pricing.stale createdAt archivedAt')
    .sort({ createdAt: -1 })
    .lean();
  const { filterVisibleApplications } = require('../utils/applicationsVisible3110');
  const paidPosts = await require('./siblings1011').paidPostIds(apps.map((a) => a.postId)).catch(() => new Set());
  const visible = require('../utils/robot1912').hidePendingApplications(await filterVisibleApplications(apps), ownerId)
    // 671 (ZOE) — demande déjà PAYÉE : les autres candidats ne sont refusés que par le balayage de 10 min ; d'ici là,
    // « A postulé » proposait encore de choisir quelqu'un d'autre. On ne montre plus aucune candidature de cette demande.
    .filter((a) => !paidPosts.has(String(a.postId)));
  // 06/12 (Daniel, ZOE, PAM) — `distanceKm655` de chaque candidature = distance PUBLIQUE demande ↔ prestataire
  // (utils/pairDistance655), la même que sur la carte de candidat et que celle que voit le prestataire.
  // Deux lectures groupées (demandes, positions de profil), jamais une par candidature.
  const pd655 = require('../utils/pairDistance655');
  let posts655 = new Map();
  let provs655 = new Map();
  try {
    [posts655, provs655] = await Promise.all([
      pd655.postDocsFor(visible.map((a) => a.postId)),
      pd655.providerDocsFor(visible.map((a) => (a.walkerId ? { role: 'walker', id: String(a.walkerId) } : { role: 'sitter', id: String(a.sitterId) }))),
    ]);
  } catch (_) { /* sans distance : null */ }
  for (const a of visible) {
    const k = a.walkerId ? keyOf('walker', a.walkerId) : keyOf('sitter', a.sitterId);
    const p = a.pricing || {};
    const total = p.stale === true || typeof p.totalPrice !== 'number' ? null : p.totalPrice;
    if (!out.has(k)) out.set(k, []);
    out.get(k).push({
      applicationId: String(a._id),
      postId: a.postId ? String(a.postId) : null,
      total,
      currency: p.currency || 'EUR',
      status: a.status,
      distanceKm655: (() => {
        const post = a.postId ? posts655.get(String(a.postId)) : null;
        const prov = provs655.get(k);
        return post && prov ? pd655.pairDistanceKm655(post, prov) : null;
      })(),
    });
  }
  return out;
}

/** GET /users/me/favorites?detail=1 — préférés visibles, dans l'ordre d'ajout, avec carte + candidatures. */
async function favoritesDetail(ownerId) {
  const Owner = require('../models/Owner');
  const owner = await Owner.findById(ownerId).select('favoriteProviders').lean();
  const refs = ((owner && owner.favoriteProviders) || [])
    .map((f) => ({ providerId: String(f.providerId), providerRole: f.providerRole, addedAt: f.addedAt || null }))
    .filter((f) => ROLES.includes(f.providerRole));
  const [cards, cands] = await Promise.all([loadCards(refs), loadCandidacies(ownerId, refs)]);
  return refs
    .filter((f) => cards.has(keyOf(f.providerRole, f.providerId)))
    .map((f) => ({
      providerId: f.providerId,
      providerRole: f.providerRole,
      addedAt: f.addedAt ? new Date(f.addedAt).toISOString() : null,
      provider: cards.get(keyOf(f.providerRole, f.providerId)),
      candidacies: cands.get(keyOf(f.providerRole, f.providerId)) || [],
    }));
}

/**
 * POST /users/me/viewed-providers. Renvoie ce qui a été fait ('written' | 'skipped:<raison>') ; la
 * route répond toujours 204 quand l'entrée est bien formée.
 */
async function recordView(ownerId, { providerRole, providerId, applicationId }, { selfIds } = {}) {
  if (!viewedEnabled()) return 'skipped:disabled';
  if (selfIds && selfIds.has(String(providerId))) return 'skipped:self';
  const exists = await modelFor(providerRole).exists({
    _id: providerId, status: { $nin: ['suspended', 'banned'] }, hiddenFromPublic: { $ne: true },
  });
  if (!exists) return 'skipped:unknown_provider';
  let appId = null;
  if (applicationId && isOid(String(applicationId))) {
    const Application = require('../models/Application');
    const okApp = await Application.exists({
      _id: String(applicationId), ownerId: String(ownerId), [providerRole === 'walker' ? 'walkerId' : 'sitterId']: providerId,
    });
    if (okApp) appId = String(applicationId);
  }
  const Owner = require('../models/Owner');
  // retirer l'ancienne entrée puis remettre en tête (sans doublon, 20 au plus)
  await Owner.updateOne({ _id: ownerId }, { $pull: { viewedProviders655: { providerId: String(providerId), providerRole } } });
  const r = await Owner.updateOne(
    { _id: ownerId },
    {
      $push: {
        viewedProviders655: {
          $each: [{ providerId: String(providerId), providerRole, applicationId: appId, viewedAt: new Date() }],
          $position: 0,
          $slice: MAX_VIEWED,
        },
      },
    },
  );
  return r.matchedCount ? 'written' : 'skipped:no_owner';
}

/** GET /users/me/viewed-providers — du plus récent au plus ancien, invisibles retirés. */
async function viewedList(ownerId) {
  if (!viewedEnabled()) return [];
  const Owner = require('../models/Owner');
  const owner = await Owner.findById(ownerId).select('+viewedProviders655').lean();
  const refs = ((owner && owner.viewedProviders655) || [])
    .filter((v) => v && ROLES.includes(v.providerRole))
    .slice(0, MAX_VIEWED)
    .map((v) => ({ providerId: String(v.providerId), providerRole: v.providerRole, viewedAt: v.viewedAt || null }));
  const [cards, cands] = await Promise.all([loadCards(refs), loadCandidacies(ownerId, refs)]);
  return refs
    .filter((v) => cards.has(keyOf(v.providerRole, v.providerId)))
    .map((v) => ({
      providerId: v.providerId,
      providerRole: v.providerRole,
      viewedAt: v.viewedAt ? new Date(v.viewedAt).toISOString() : null,
      provider: cards.get(keyOf(v.providerRole, v.providerId)),
      candidacies: cands.get(keyOf(v.providerRole, v.providerId)) || [],
    }));
}

/**
 * 661 (Daniel, 09/12/2026) — « Vus récemment » : RETIRER un profil (ou tout effacer), et ANNULER.
 * Un profil retiré ne revient que si le propriétaire le consulte à nouveau (POST ci-dessus) ou s'il
 * touche « Annuler » (restoreViewed, qui remet les entrées à leur place, jamais en tête).
 * Ne touche JAMAIS favoriteProviders (« Mes préférés »), ni candidatures, ni conversations.
 * Renvoie les entrées retirées (pour « Annuler »).
 */
const entryOut661 = (v) => ({
  providerId: String(v.providerId),
  providerRole: v.providerRole,
  applicationId: v.applicationId || null,
  viewedAt: v.viewedAt ? new Date(v.viewedAt).toISOString() : null,
});

async function removeViewed(ownerId, { providerId, providerRole } = {}) {
  const Owner = require('../models/Owner');
  const match = { providerId: String(providerId) };
  if (ROLES.includes(providerRole)) match.providerRole = providerRole;
  const before = await Owner.findOneAndUpdate(
    { _id: ownerId },
    { $pull: { viewedProviders655: match } },
    { new: false, projection: { viewedProviders655: 1 } },
  ).lean();
  return ((before && before.viewedProviders655) || [])
    .filter((v) => v && String(v.providerId) === match.providerId && (!match.providerRole || v.providerRole === match.providerRole))
    .map(entryOut661);
}

async function clearViewed(ownerId) {
  const Owner = require('../models/Owner');
  const before = await Owner.findOneAndUpdate(
    { _id: ownerId },
    { $set: { viewedProviders655: [] } },
    { new: false, projection: { viewedProviders655: 1 } },
  ).lean();
  return ((before && before.viewedProviders655) || []).filter((v) => v && ROLES.includes(v.providerRole)).map(entryOut661);
}

/** « Annuler » : remet les entrées retirées à leur place (tri par date de consultation), sans doublon, 20 au plus. */
async function restoreViewed(ownerId, entries, { selfIds } = {}) {
  if (!Array.isArray(entries)) return 0;
  const now = Date.now();
  const clean = [];
  const seen = new Set();
  for (const e of entries.slice(0, MAX_VIEWED)) {
    if (!e || typeof e !== 'object') continue;
    const providerRole = String(e.providerRole || '').trim().toLowerCase();
    const providerId = String(e.providerId || '').trim();
    if (!ROLES.includes(providerRole) || !isOid(providerId)) continue;
    if (selfIds && selfIds.has(providerId)) continue;
    const k = keyOf(providerRole, providerId);
    if (seen.has(k)) continue;
    seen.add(k);
    let t = e.viewedAt ? new Date(e.viewedAt).getTime() : NaN;
    if (!Number.isFinite(t) || t > now) t = now;
    clean.push({ providerId, providerRole, applicationId: null, viewedAt: new Date(t), rawApp: e.applicationId });
  }
  if (!clean.length) return 0;
  // seulement des prestataires encore visibles
  const ok = new Set();
  for (const role of ROLES) {
    const ids = clean.filter((c) => c.providerRole === role).map((c) => c.providerId);
    if (!ids.length) continue;
    // eslint-disable-next-line no-await-in-loop
    const docs = await modelFor(role).find({ _id: { $in: ids }, status: { $nin: ['suspended', 'banned'] }, hiddenFromPublic: { $ne: true } }).select('_id').lean();
    for (const d of docs) ok.add(keyOf(role, d._id));
  }
  // la candidature n'est reprise que si elle relie bien CE propriétaire et CE prestataire
  const Application = require('../models/Application');
  const keep = [];
  for (const c of clean) {
    if (!ok.has(keyOf(c.providerRole, c.providerId))) continue;
    if (c.rawApp && isOid(String(c.rawApp))) {
      // eslint-disable-next-line no-await-in-loop
      const okApp = await Application.exists({
        _id: String(c.rawApp), ownerId: String(ownerId), [c.providerRole === 'walker' ? 'walkerId' : 'sitterId']: c.providerId,
      });
      if (okApp) c.applicationId = String(c.rawApp);
    }
    delete c.rawApp;
    keep.push(c);
  }
  if (!keep.length) return 0;
  const Owner = require('../models/Owner');
  const owner = await Owner.findById(ownerId).select('+viewedProviders655').lean();
  if (!owner) return 0;
  const current = (owner.viewedProviders655 || []).filter((v) => v && ROLES.includes(v.providerRole));
  const have = new Set(current.map((v) => keyOf(v.providerRole, v.providerId)));
  const added = keep.filter((c) => !have.has(keyOf(c.providerRole, c.providerId))); // reconsulté entre-temps : on garde le plus récent
  if (!added.length) return 0;
  const merged = current.concat(added)
    .sort((a, b) => new Date(b.viewedAt || 0).getTime() - new Date(a.viewedAt || 0).getTime())
    .slice(0, MAX_VIEWED)
    .map((v) => ({ providerId: String(v.providerId), providerRole: v.providerRole, applicationId: v.applicationId || null, viewedAt: v.viewedAt || new Date() }));
  await Owner.updateOne({ _id: ownerId }, { $set: { viewedProviders655: merged } });
  const mk = new Set(merged.map((v) => keyOf(v.providerRole, v.providerId)));
  return added.filter((c) => mk.has(keyOf(c.providerRole, c.providerId))).length;
}

module.exports = {
  MAX_VIEWED,
  viewedEnabled,
  isOid,
  cardOf,
  loadCards,
  loadCandidacies,
  favoritesDetail,
  recordView,
  viewedList,
  removeViewed,
  clearViewed,
  restoreViewed,
};
