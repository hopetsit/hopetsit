'use strict';

/**
 * 607 (NEO, 02/10/2026) — « RAMÈNE TES PROPRES CLIENTS » (décision de Daniel).
 *
 *   GET /api/v1/public/providers/me/link            (connecté, gardien/promeneur)
 *       → { slug, url, role, city, isPioneer, bookingsCount, posterUrl }
 *         Crée le slug au premier appel. Lu par l'accueil prestataire et le Profil.
 *   GET /api/v1/public/providers/:slug               (public)
 *       → { provider: {...} }  liste BLANCHE (utils/publicProvider607.js)
 *   GET /api/v1/public/providers/:slug/poster.pdf?lang=fr   (public)
 *       → affiche A4 (application/pdf) : nom, photo, QR vers le lien, 3 lignes.
 *
 * Masqués (404) : profils bannis, suspendus, masqués par l'admin ; comptes de
 * test (+test) sauf pour la personne elle-même (règle v604 : jamais en public).
 * Rien n'est envoyé à personne : ces routes ne font que LIRE et rendre.
 * Contrat pour le site (LEO) : ~/hopetsit-social/CONTRAT_607_lien_perso.md.
 */
const express = require('express');
const logger = require('../utils/logger');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { ensurePublicSlug, isValidSlug, isTaintedSlug } = require('../utils/publicSlug607');
const { toPublicProvider, cityOfDoc, SITE } = require('../utils/publicProvider607');
const { computeIsPioneer } = require('../utils/pioneer607');
const { buildPosterPdf, posterLang } = require('../utils/posterPdf607');

const router = express.Router();

const modelFor = (role) => (role === 'walker' ? require('../models/Walker') : require('../models/Sitter'));

function hiddenProfile(d) {
  return !d || d.hiddenFromPublic === true || !!d.bannedAt
    || d.status === 'banned' || d.status === 'suspended';
}

async function viewerIds(req) {
  try {
    const { selfIdSet } = require('../utils/identityGroup');
    return await selfIdSet(req);
  } catch (_) {
    return new Set();
  }
}

/** Le prestataire derrière un slug, ou null s'il ne doit pas être montré. */
async function findVisible(slug, req) {
  if (!isValidSlug(slug)) return null;
  for (const role of ['sitter', 'walker']) {
    const Model = modelFor(role);
    // eslint-disable-next-line no-await-in-loop
    const d = await Model.findOne({ publicSlug: slug }).select('+homeLocation').lean();
    if (!d) continue;
    if (isTaintedSlug(slug, d)) {
      // Ancien lien contenant un e-mail : remplacé, et l'ancien répond 404.
      // eslint-disable-next-line no-await-in-loop
      await ensurePublicSlug(d, role).catch(() => null);
      return null;
    }
    const { isTestAccountDoc } = require('../utils/testAccountMap604');
    const isTest = isTestAccountDoc(d);
    const hidden = hiddenProfile(d);
    if (hidden || isTest) {
      // La personne elle-même voit toujours SA page et SON affiche (aperçu
      // depuis l'app), jamais indexée ; tout autre lecteur reçoit 404.
      // eslint-disable-next-line no-await-in-loop
      const mine = req && req.user ? await viewerIds(req) : new Set();
      if (!mine.has(String(d._id))) return null;
      return { doc: d, role, indexable: false };
    }
    return { doc: d, role, indexable: !isTest && d.isStaff !== true };
  }
  return null;
}

const PIONEER_WAIT_MS = 1500;
/** Résultat de `p`, ou null s'il n'est pas prêt à temps. Une erreur tardive est absorbée (jamais « unhandledRejection »). */
function within(p, ms) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); });
  p.catch(() => {});
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

router.get('/me/link', requireAuth, async (req, res) => {
  try {
    const role = String(req.user.role || '');
    if (role !== 'sitter' && role !== 'walker') {
      return res.status(403).json({ error: 'provider_only' });
    }
    const Model = modelFor(role);
    const doc = await Model.findById(req.user.id).select('+homeLocation').lean();
    if (!doc) return res.status(404).json({ error: 'not_found' });
    const slug = await ensurePublicSlug(doc, role);

    let isPioneer = null;
    // 18/12 (BOB) — le lien n'attend plus le badge : au premier calcul d'un profil (ville à géocoder, recherche à 30 km
    // autour), cela dépassait parfois les 8 s que l'app accorde, et le gardien n'avait AUCUN lien (journal de l'app,
    // 6 comptes du 15 au 18/12). Passé PIONEER_WAIT_MS : null (« pas encore su », déjà géré) ; le calcul continue et
    // reste en mémoire pour la demande suivante.
    try { isPioneer = await within(computeIsPioneer(doc), PIONEER_WAIT_MS); } catch (e) {
      logger.warn(`[public/providers/me/link] pionnier : ${e && e.message}`);
    }

    // « 0 réservation » : toutes les réservations acceptées, payées ou
    // terminées de la PERSONNE (ses profils gardien et promeneur).
    let bookingsCount = 0;
    try {
      const { identityGroup } = require('../utils/identityGroup');
      const ids = (await identityGroup(String(doc._id))).ids;
      const Booking = require('../models/Booking');
      bookingsCount = await Booking.countDocuments({
        $or: [{ sitterId: { $in: ids } }, { walkerId: { $in: ids } }],
        status: { $in: ['accepted', 'agreed', 'paid', 'completed'] },
      });
    } catch (e) {
      logger.warn(`[public/providers/me/link] réservations : ${e && e.message}`);
    }

    return res.json({
      slug,
      url: `${SITE}/s/${slug}`,
      role,
      city: cityOfDoc(doc),
      isPioneer,
      bookingsCount,
      posterPath: `/public/providers/${slug}/poster.pdf`,
    });
  } catch (e) {
    logger.error({ err: e }, '[public/providers/me/link]');
    return res.status(500).json({ error: 'unavailable' });
  }
});

/**
 * Badge « Pionnier » sur la fiche de l'APP (/sitters/:id, /walkers/:id ne le
 * portent pas : on n'alourdit pas ces réponses partagées).
 *   GET /api/v1/public/providers/badge/:role/:id → { isPioneer: bool }
 * Profil masqué / inconnu / de test → false (jamais d'erreur visible).
 */
/**
 * Profil PUBLIC et COMPLET : visible (ni masqué, banni, suspendu, staff ni
 * compte de test) ET avec au moins une photo, une bio ou un tarif. Seuls ces
 * profils reçoivent un slug sans ouvrir l'app (sitemap, fiche de /map) : on ne
 * fabrique jamais de lien vers une coquille vide.
 */
function isListableProfile(d, role) {
  if (!d || hiddenProfile(d) || d.isStaff === true) return false;
  const { isRealSupply } = require('./supplyRoutes');
  if (!isRealSupply(d)) return false;
  const photo = !!(d.avatar && String(d.avatar.url || '').trim());
  const bio = String(d.bio || '').trim().length > 0;
  const { ratesOf } = require('../utils/publicProvider607');
  return photo || bio || ratesOf(d, role).length > 0;
}

/**
 * Badge « Pionnier » + lien /s de la fiche (app et /map du site).
 *   GET /api/v1/public/providers/badge/:role/:id → { isPioneer, slug, url }
 * Profil masqué / inconnu / de test → { isPioneer:false, slug:'', url:'' }.
 * Slug créé à la volée seulement pour un profil public complet.
 */
router.get('/badge/:role/:id', async (req, res) => {
  const none = { isPioneer: false, slug: '', url: '' };
  try {
    const role = req.params.role === 'walker' ? 'walker' : (req.params.role === 'sitter' ? 'sitter' : '');
    const id = String(req.params.id || '');
    if (!role || !/^[a-f0-9]{24}$/i.test(id)) return res.json(none);
    const d = await modelFor(role).findById(id).select('+homeLocation').lean();
    const { isTestAccountDoc } = require('../utils/testAccountMap604');
    if (!d || hiddenProfile(d) || isTestAccountDoc(d)) return res.json(none);
    const v = (await computeIsPioneer(d)) === true;
    let slug = d.publicSlug && !isTaintedSlug(d.publicSlug, d) ? d.publicSlug : '';
    if (!slug && (isListableProfile(d, role) || d.publicSlug)) slug = await ensurePublicSlug(d, role);
    res.set('Cache-Control', 'public, max-age=600');
    return res.json({ isPioneer: v, slug, url: slug ? `${SITE}/s/${slug}` : '' });
  } catch (e) {
    logger.warn(`[public/providers/badge] ${e && e.message}`);
    return res.json(none);
  }
});

/**
 * Sitemap du site (LEO) : une URL /s/<slug> par prestataire public complet.
 *   GET /api/v1/public/providers/sitemap → { providers: [{ slug, role, country, updatedAt }] }
 * Crée le slug manquant des profils publics complets (jamais d'une coquille
 * vide). Mis en cache 1 h.
 */
let _sitemap = null;
const SITEMAP_TTL_MS = 60 * 60 * 1000;
function _resetSitemapCache() { _sitemap = null; }

router.get('/sitemap', async (req, res) => {
  try {
    if (_sitemap && Date.now() - _sitemap.at < SITEMAP_TTL_MS) {
      res.set('Cache-Control', 'public, max-age=3600');
      return res.json(_sitemap.body);
    }
    const sel = 'publicSlug name firstName lastName city location.city country email avatar bio hourlyRate dailyRate weeklyRate monthlyRate walkRates currency hiddenFromPublic bannedAt status isStaff updatedAt';
    const out = [];
    for (const role of ['sitter', 'walker']) {
      // eslint-disable-next-line no-await-in-loop
      const docs = await modelFor(role).find({
        isStaff: { $ne: true },
        hiddenFromPublic: { $ne: true },
        bannedAt: { $in: [null, undefined] },
        status: { $nin: ['banned', 'suspended'] },
      }).select(sel).limit(5000).lean();
      for (const d of docs) {
        if (!isListableProfile(d, role)) continue;
        // eslint-disable-next-line no-await-in-loop
        const slug = d.publicSlug && !isTaintedSlug(d.publicSlug, d)
          ? d.publicSlug
          : await ensurePublicSlug(d, role).catch(() => '');
        if (slug) out.push({ slug, role, country: String(d.country || '').toUpperCase(), updatedAt: d.updatedAt || null });
      }
    }
    out.sort((x, y) => x.slug.localeCompare(y.slug));
    const body = { providers: out };
    _sitemap = { at: Date.now(), body };
    res.set('Cache-Control', 'public, max-age=3600');
    return res.json(body);
  } catch (e) {
    logger.error({ err: e }, '[public/providers/sitemap]');
    return res.status(500).json({ error: 'unavailable' });
  }
});

router.get('/:slug', optionalAuth, async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    const found = await findVisible(slug, req);
    if (!found) return res.status(404).json({ error: 'not_found' });
    const { doc, role, indexable } = found;
    const Review = require('../models/Review');
    const reviews = await Review.find({
      revieweeId: doc._id,
      revieweeModel: role === 'walker' ? 'Walker' : 'Sitter',
      hidden: { $ne: true },
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('reviewerId', 'name firstName lastName')
      .lean();
    let isPioneer = false;
    try { isPioneer = (await computeIsPioneer(doc)) === true; } catch (_) { isPioneer = false; }
    const provider = toPublicProvider(doc, role, { reviews, isPioneer, indexable });
    res.set('Cache-Control', indexable ? 'public, max-age=300' : 'private, no-store');
    return res.json({ provider });
  } catch (e) {
    logger.error({ err: e }, '[public/providers/:slug]');
    return res.status(500).json({ error: 'unavailable' });
  }
});

// Petit cache des affiches (10 min) : une affiche imprimée ne bouge pas.
const POSTER_TTL_MS = 10 * 60 * 1000;
const _posters = new Map();

async function fetchPhotoJpeg(url) {
  if (!url || !/^https:\/\//.test(url)) return null;
  // Cloudinary : demande directement un JPEG carré centré sur le visage.
  const src = /res\.cloudinary\.com\/.+\/upload\//.test(url)
    ? url.replace('/upload/', '/upload/c_fill,g_face,w_400,h_400,f_jpg,q_80/')
    : url;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch(src, { signal: ctrl.signal });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 3 * 1024 * 1024) return null;
    return buf[0] === 0xff && buf[1] === 0xd8 ? buf : null;
  } catch (_) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

router.get('/:slug/poster.pdf', optionalAuth, async (req, res) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase();
    const found = await findVisible(slug, req);
    if (!found) return res.status(404).json({ error: 'not_found' });
    const { doc, role } = found;
    const lang = posterLang(req.query.lang);
    const key = `${slug}|${lang}|${doc.updatedAt ? new Date(doc.updatedAt).getTime() : 0}`;
    let pdf = null;
    const hit = _posters.get(key);
    if (hit && Date.now() - hit.at < POSTER_TTL_MS) pdf = hit.pdf;
    if (!pdf) {
      const p = toPublicProvider(doc, role, {});
      const photoJpeg = await fetchPhotoJpeg(p.photo);
      pdf = buildPosterPdf({
        name: p.name, role, city: p.city, url: `${SITE}/s/${slug}`, photoJpeg, lang,
      });
      _posters.set(key, { at: Date.now(), pdf });
      if (_posters.size > 200) _posters.delete(_posters.keys().next().value);
    }
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', `inline; filename="hopetsit-${slug}.pdf"`);
    res.set('Cache-Control', 'private, max-age=600');
    return res.send(pdf);
  } catch (e) {
    logger.error({ err: e }, '[public/providers/:slug/poster.pdf]');
    return res.status(500).json({ error: 'unavailable' });
  }
});

module.exports = router;
module.exports._fetchPhotoJpeg = fetchPhotoJpeg;
module.exports._resetSitemapCache = _resetSitemapCache;
module.exports.isListableProfile = isListableProfile;
