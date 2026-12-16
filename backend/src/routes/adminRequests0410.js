/**
 * 04/10/2026 (ZOE, mission BOB) — PREMIÈRE VRAIE DEMANDE : savoir QUI a été
 * prévenu, relancer sans jamais envoyer deux fois, et lister les villes
 * écrites dans une langue étrangère.
 *
 * Aucune de ces informations n'était lisible depuis l'admin : les
 * notifications ne s'affichent que dans le téléphone du destinataire.
 *
 *   GET  /admin/requests0410/:postId/notified
 *        → destinataires déjà prévenus pour cette annonce (type, rôle, date,
 *          lue ou non), candidatures reçues. Lecture seule.
 *   POST /admin/requests0410/:postId/renotify   { dryRun = true }
 *        → recalcule les prestataires proches (même code que la publication),
 *          RETIRE ceux qui ont déjà reçu une notification pour CETTE annonce,
 *          et n'envoie rien tant que dryRun n'est pas explicitement false.
 *          Même mécanisme que la publication. 612 (ordre de Daniel du 05/10) :
 *          tous les prestataires du bon rôle à 100 km, par cloche + notification
 *          du téléphone + e-mail, UNE fois par annonce et par personne (registre
 *          RequestAlert612). Journalisé (auditAdmin).
 *   GET  /admin/requests0410/cities/non-canonical
 *        → valeurs de ville déjà en base qui ne sont pas au nom local
 *          (« Parigi », « París »…), par collection et par champ. LECTURE
 *          SEULE : rien n'est modifié.
 * Aucune adresse e-mail renvoyée.
 */
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');
const { canonicalCityName, coordsOfLocation } = require('../utils/canonicalCity0410');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];

const NOTIF_TYPES = ['new_request_nearby', 'new_request_for_you'];
const isId = (s) => mongoose.Types.ObjectId.isValid(s) && /^[a-f0-9]{24}$/i.test(String(s));

async function notifiedFor(postId) {
  const Notification = require('../models/Notification');
  const rows = await Notification.find({ 'data.postId': String(postId), type: { $in: NOTIF_TYPES } })
    .select('type recipientRole recipientId createdAt readAt autoReadAt')
    .sort({ createdAt: 1 })
    .lean();
  return rows;
}

async function namesOf(rows) {
  const out = new Map();
  const byRole = { sitter: [], walker: [], owner: [] };
  for (const r of rows) if (byRole[r.recipientRole]) byRole[r.recipientRole].push(r.recipientId);
  const M = { sitter: require('../models/Sitter'), walker: require('../models/Walker'), owner: require('../models/Owner') };
  for (const [role, ids] of Object.entries(byRole)) {
    if (!ids.length) continue;
    const docs = await M[role].find({ _id: { $in: ids } }).select('name city location.city').lean();
    for (const d of docs) out.set(String(d._id), { name: d.name || '', city: (d.location && d.location.city) || d.city || '' });
  }
  return out;
}

router.get('/:postId/notified', requireAdmin, async (req, res) => {
  try {
    const { postId } = req.params;
    if (!isId(postId)) return res.status(400).json({ error: 'postId invalide.' });
    const Post = require('../models/Post');
    const Application = require('../models/Application');
    const post = await Post.findById(postId).select('ownerId location serviceTypes createdAt postType').lean();
    if (!post) return res.status(404).json({ error: 'Annonce introuvable.' });
    const rows = await notifiedFor(postId);
    const names = await namesOf(rows);
    const applications = await Application.countDocuments({ postId: post._id });
    // 612 — prévenus PAR CANAL (registre des alertes ; vide pour les annonces
    // d'avant le 612, dont seule la cloche garde la trace).
    let channels = null;
    const byRecipient = new Map();
    try {
      const sum = await require('../services/requestAlert612').channelSummary(post._id);
      channels = {
        people: sum.people, bell: sum.bell, push: sum.push, email: sum.email,
        emailUnsubscribed: sum.emailUnsubscribed, pushNoToken: sum.pushNoToken,
      };
      for (const r of sum.rows) byRecipient.set(String(r.recipientId), r);
    } catch (e) {
      logger.warn(`[admin/requests0410/notified] registre 612 : ${e && e.message ? e.message : e}`);
    }
    res.json({
      postId,
      city: (post.location && post.location.city) || '',
      lat: post.location && post.location.lat,
      lng: post.location && post.location.lng,
      serviceTypes: post.serviceTypes || [],
      createdAt: post.createdAt,
      notifiedCount: rows.length,
      readCount: rows.filter((r) => r.readAt && !r.autoReadAt).length,
      channels,
      notified: rows.map((r) => ({
        type: r.type,
        role: r.recipientRole,
        id: String(r.recipientId),
        name: (names.get(String(r.recipientId)) || {}).name || '',
        city: (names.get(String(r.recipientId)) || {}).city || '',
        at: r.createdAt,
        read: !!r.readAt && !r.autoReadAt, // 664 — lue toute seule ≠ ouverte
        // 612 — distance et canaux, quand le registre connaît cet envoi.
        km: byRecipient.has(String(r.recipientId)) ? byRecipient.get(String(r.recipientId)).km : null,
        via: byRecipient.has(String(r.recipientId)) ? byRecipient.get(String(r.recipientId)).via : null,
        push: byRecipient.has(String(r.recipientId)) ? (byRecipient.get(String(r.recipientId)).channels || {}).push : null,
        email: byRecipient.has(String(r.recipientId)) ? (byRecipient.get(String(r.recipientId)).channels || {}).email : null,
      })),
      applications,
    });
  } catch (e) {
    logger.error('[admin/requests0410/notified]', e);
    res.status(500).json({ error: e.message });
  }
});

router.post('/:postId/renotify', requireAdmin, async (req, res) => {
  try {
    const { postId } = req.params;
    if (!isId(postId)) return res.status(400).json({ error: 'postId invalide.' });
    const dryRun = !(req.body && req.body.dryRun === false);
    const Post = require('../models/Post');
    const Owner = require('../models/Owner');
    const post = await Post.findById(postId).lean();
    if (!post) return res.status(404).json({ error: 'Annonce introuvable.' });
    if (post.postType && post.postType !== 'request') return res.status(400).json({ error: 'Pas une demande.' });
    if (post.hidden === true) return res.status(400).json({ error: 'Annonce masquée : pas de relance.' });
    const owner = await Owner.findById(post.ownerId).select('name email oldId').lean();
    if (!owner) return res.status(404).json({ error: 'Propriétaire introuvable.' });

    const already = await notifiedFor(postId);
    // 04/10 (BOB, ordre de Daniel : « renvoie aux 13 pour être sûr ») —
    // `resend: true` renvoie AUSSI à ceux déjà prévenus pour cette demande.
    // Par défaut (false) : jamais de double envoi.
    const resend = !!(req.body && req.body.resend === true);
    const skipIds = new Set(resend ? [] : already.map((r) => String(r.recipientId)));
    // Autres annonces du même propriétaire (ex. ses 2 demandes identiques) :
    // un prestataire déjà prévenu pour l'une ne l'est pas une 2e fois.
    const others = Array.isArray(req.body && req.body.alsoSkipPostIds) ? req.body.alsoSkipPostIds.filter(isId).slice(0, 10) : [];
    for (const oid of others) {
      for (const r of await notifiedFor(oid)) skipIds.add(String(r.recipientId));
    }
    const { notifyNearbyProviders } = require('../controllers/postController');
    const bilan = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ error: 'délai dépassé (120 s) : les envois continuent en tâche de fond' }), 120000);
      notifyNearbyProviders({
        newPost: post,
        postPayload: { location: post.location || null, targetProvider: post.targetProvider || null },
        normalizedServices: Array.isArray(post.serviceTypes) ? post.serviceTypes : [],
        owner,
        ownerId: String(post.ownerId),
        opts: { skipIds, dryRun, resend, onDone: (b) => { clearTimeout(timer); resolve(b); } },
      });
    });
    logger.info(`[admin/requests0410/renotify] post=${postId} dryRun=${dryRun} candidats=${(bilan.candidates || []).length} envoyés=${(bilan.sent || []).length} déjà=${(bilan.skippedAlready || []).length}`);
    res.json({
      postId,
      dryRun,
      resend,
      alreadyNotifiedBefore: already.length,
      recipientRole: bilan.recipientRole || '',
      roles: bilan.roles || [], // 612
      radiusKm: bilan.radiusKm || 0, // 612
      excluded: bilan.excluded || {}, // 612 — écartés : auteur, test, staff, suspendus, bloqués, trop loin…
      channels: bilan.channels || null, // 612 — cloche / téléphone / e-mail réellement partis
      cityKey: bilan.cityKey || '',
      candidates: (bilan.candidates || []).length,
      sent: (bilan.sent || []).length,
      skippedAlready: (bilan.skippedAlready || []).length,
      candidateIds: bilan.candidates || [],
      testAccount: !!bilan.testAccount,
      error: bilan.error || null,
    });
  } catch (e) {
    logger.error('[admin/requests0410/renotify]', e);
    res.status(500).json({ error: e.message });
  }
});

// 612 §8 (ZOE) — demandes OUVERTES publiées sans animal enregistré : personne ne
// pouvait y postuler (bouton gris dans toutes les apps). Rattache un animal
// (fiche minimale si le propriétaire n'en a aucun). SIMULATION par défaut :
// rien n'est écrit tant que `dryRun` n'est pas explicitement false.
router.post('/pets612/backfill', requireAdmin, async (req, res) => {
  try {
    const dryRun = !(req.body && req.body.dryRun === false);
    const Post = require('../models/Post');
    const { attachPetToExistingPost } = require('../utils/postPet612');
    const posts = await Post.find({
      postType: 'request',
      hidden: { $ne: true },
      status: { $ne: 'closed' },
      $and: [
        { $or: [{ petIds: { $exists: false } }, { petIds: { $size: 0 } }] },
        { $or: [{ petId: null }, { petId: { $exists: false } }] },
      ],
    }).select('ownerId petIds petId animalTypes postType createdAt location.city').limit(500).lean();
    const out = [];
    for (const p of posts) {
      const r = await attachPetToExistingPost(p, { dryRun });
      out.push({ postId: String(p._id), city: (p.location && p.location.city) || '', createdAt: p.createdAt, petCreated: !!(r && r.created), attached: !!(r && (r.id || dryRun)) });
    }
    logger.info(`[admin/requests0410/pets612] dryRun=${dryRun} demandes sans animal=${out.length}`);
    res.json({ dryRun, count: out.length, petsCreated: out.filter((x) => x.petCreated).length, posts: out });
  } catch (e) {
    logger.error('[admin/requests0410/pets612]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/cities/non-canonical', requireAdmin, async (req, res) => {
  try {
    const SOURCES = [
      ['owners', require('../models/Owner')],
      ['sitters', require('../models/Sitter')],
      ['walkers', require('../models/Walker')],
      ['posts', require('../models/Post')],
      ['pawspots', require('../models/PawSpot')],
      ['mapreports', require('../models/MapReport')],
    ];
    // 18/10 (ADA) : `mappois` = 437 611 documents ; les charger tous en memoire (find + lean)
    // faisait tomber le serveur (502 ~1 min). Les POI ne sont parcourus que sur demande
    // explicite (?includePois=1), et toutes les collections sont lues par curseur.
    const includePois = String(req.query.includePois || '') === '1';
    if (includePois) SOURCES.push(['mappois', require('../models/MapPOI')]);
    const out = [];
    for (const [name, M] of SOURCES) {
      const cursor = M.find({}).select('city coverageCity location address').lean().maxTimeMS(20000).cursor();
      for await (const d of cursor) {
        const coords = coordsOfLocation(d.location);
        const check = (field, v, c) => {
          if (typeof v !== 'string' || !v.trim()) return;
          const canon = canonicalCityName(v, c);
          if (canon !== v) out.push({ collection: name, id: String(d._id), field, value: v, canonical: canon });
        };
        check('city', d.city, coords);
        check('coverageCity', d.coverageCity, coords);
        check('location.city', d.location && d.location.city, coords);
        check('address.city', d.address && d.address.city, coordsOfLocation(d.address) || coords);
      }
    }
    // Peluches : la clé de ville est un nom normalisé (« parigi » ≠ « paris »).
    const plush = [];
    try {
      const PawPlush = require('../models/PawPlush');
      const keys = await PawPlush.aggregate([{ $group: { _id: '$cityKey', label: { $first: '$cityLabel' }, n: { $sum: 1 } } }]);
      for (const k of keys) {
        const key = String(k._id || '');
        const raw = key.replace(/^(test|shared):/, '').split(':')[0];
        const canon = canonicalCityName(raw);
        if (canon !== raw) plush.push({ cityKey: key, label: k.label || '', count: k.n, canonical: canon });
      }
    } catch (_) { /* collection absente */ }
    // Centres-villes mémorisés sous un nom étranger (souvent faux : « parigi » → Indonésie).
    const anchors = [];
    try {
      const CityAnchor = require('../models/CityAnchor');
      const rows = await CityAnchor.find({}).select('key lat lng').lean();
      for (const r of rows) {
        const canon = canonicalCityName(String(r.key || ''));
        if (canon.toLowerCase() !== String(r.key || '').toLowerCase()) anchors.push({ key: r.key, lat: r.lat, lng: r.lng, canonical: canon });
      }
    } catch (_) { /* collection absente */ }
    const byValue = {};
    for (const r of out) byValue[`${r.value} → ${r.canonical}`] = (byValue[`${r.value} → ${r.canonical}`] || 0) + 1;
    res.json({ total: out.length, byValue, rows: out, plush, anchors, includePois, readOnly: true });
  } catch (e) {
    logger.error('[admin/requests0410/cities]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * 616 (BOB, 15/10/2026) — LECTURE du registre des rappels « tu as N candidats,
 * choisis le tien » (ApplicationReminder615). Preuve en production que le
 * rappel tourne (aucun journal serveur lisible depuis l'admin). LECTURE SEULE,
 * aucune adresse e-mail renvoyée.
 *   GET /admin/requests0410/reminders615?limit=50
 */
router.get('/reminders615', requireAdmin, async (req, res) => {
  try {
    const Reminder = require('../models/ApplicationReminder615');
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const [total, failed, last] = await Promise.all([
      Reminder.countDocuments({}),
      Reminder.countDocuments({ status: 'failed' }),
      Reminder.find({}).select('postId slot ownerId candidates serviceKind timeZone status createdAt')
        .sort({ createdAt: -1 }).limit(limit).lean(),
    ]);
    const schedulerOff = String(process.env.APPLICATION_REMINDERS || '').toLowerCase() === 'off';
    res.json({ total, failed, schedulerOff, reminders: last });
  } catch (e) {
    logger.error('[admin/requests0410/reminders615]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * 617 (ADA, 16/10/2026) — LECTURE du registre des rappels « des deux côtés »
 * (ApplicationReminder617 : p24 au gardien sans réponse, x48 au propriétaire
 * 48 h avant l'expiration). LECTURE SEULE, aucune adresse e-mail renvoyée.
 *   GET /admin/requests0410/reminders617?limit=50
 */
router.get('/reminders617', requireAdmin, async (req, res) => {
  try {
    const Reminder = require('../models/ApplicationReminder617');
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const [total, failed, p24, x48, last] = await Promise.all([
      Reminder.countDocuments({}),
      Reminder.countDocuments({ status: 'failed' }),
      Reminder.countDocuments({ slot: 'p24' }),
      Reminder.countDocuments({ slot: 'x48' }),
      Reminder.find({}).select('postId applicationId slot recipientRole recipientId candidates timeZone status createdAt')
        .sort({ createdAt: -1 }).limit(limit).lean(),
    ]);
    const schedulerOff = String(process.env.APPLICATION_REMINDERS_617 || '').toLowerCase() === 'off';
    res.json({ total, failed, p24, x48, schedulerOff, reminders: last });
  } catch (e) {
    logger.error('[admin/requests0410/reminders617]', e);
    res.status(500).json({ error: e.message });
  }
});

// 02/12/2026 (BOB, accord de Daniel « Oui, corrige Maria ») — REPLACER une demande publiée au mauvais endroit
// (téléphone réglé États-Unis + 92390 → Temecula au lieu de Villeneuve-la-Garenne). Aucune autre voie depuis l'admin.
//   POST /admin/requests0410/:postId/relocate { postalCode, country, dryRun = true, owner = true }
//   → position du code postal DANS ce pays (Nominatim) ; la demande, son contact (AdLead) et — sauf owner:false — le
//     compte de l'auteur passent dans ce pays (devise, indicatif s'il était celui de l'ancien pays ou vide).
//     Rien n'est écrit tant que dryRun n'est pas explicitement false. Les gardiens ne sont PAS prévenus ici :
//     enchaîner avec /renotify (même jeu dryRun). Journalisé (auditAdmin).
const DIAL_0212 = { FR: '+33', US: '+1', CA: '+1', GB: '+44', DE: '+49', ES: '+34', IT: '+39', BE: '+32', CH: '+41', NL: '+31', PT: '+351', PL: '+48', KR: '+82', JP: '+81' };
router.post('/:postId/relocate', requireAdmin, async (req, res) => {
  try {
    const { postId } = req.params;
    if (!isId(postId)) return res.status(400).json({ error: 'postId invalide.' });
    const b = req.body || {};
    const dryRun = b.dryRun !== false;
    const country = String(b.country || '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) return res.status(400).json({ error: 'country invalide (ex. FR).' });
    const { geocodePostal, postalPlaces, cleanCode } = require('../utils/geocodePostal2310');
    const code = cleanCode(b.postalCode);
    if (!code) return res.status(400).json({ error: 'postalCode manquant.' });
    const Post = require('../models/Post');
    const Owner = require('../models/Owner');
    const AdLead = require('../models/AdLead2210');
    const post = await Post.findById(postId).lean();
    if (!post) return res.status(404).json({ error: 'Annonce introuvable.' });
    if (post.postType && post.postType !== 'request') return res.status(400).json({ error: 'Pas une demande.' });
    // ownerOnly (02/12, cas réel) : la demande est déjà au bon endroit, seul le compte est dans le mauvais pays.
    // Pas de géocodage (Nominatim peut refuser le serveur) : la demande et le contact ne sont pas touchés.
    const ownerOnly = b.ownerOnly === true;
    let g = ownerOnly ? null : await geocodePostal(code, { country });
    // 15/12 (Emily, 75016) : Nominatim refuse parfois le serveur → codes postaux officiels, si UNE seule commune répond.
    if (!ownerOnly && (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lng))) {
      const { places } = await postalPlaces(code, country);
      const here = (places || []).filter((x) => x.country === country && Number.isFinite(x.lat) && Number.isFinite(x.lng));
      if (here.length === 1) g = { ...here[0], postalCode: code };
    }
    if (!ownerOnly && (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lng))) return res.status(404).json({ error: `Code postal ${code} introuvable en ${country}.` });
    const { geocoded, ...oldLoc } = post.location || {}; // eslint-disable-line no-unused-vars
    const currency = require('../utils/countryCurrency').countryToCurrency(country);
    const postSet = ownerOnly ? {} : { location: { ...oldLoc, city: g.city, lat: g.lat, lng: g.lng, postalCode: g.postalCode || code } };
    if (post.budgetCurrency && post.budgetCurrency !== currency) postSet.budgetCurrency = currency;

    const owner = b.owner === false ? null : await Owner.findById(post.ownerId).select('country currency countryCode postalCode city location').lean();
    let ownerSet = null;
    if (owner) {
      ownerSet = { country, currency };
      const oldDial = DIAL_0212[String(owner.country || '').toUpperCase()];
      if (DIAL_0212[country] && (!owner.countryCode || owner.countryCode === oldDial)) ownerSet.countryCode = DIAL_0212[country];
      if (!owner.postalCode) ownerSet.postalCode = (g && g.postalCode) || code;
      if (!owner.city && g) ownerSet.city = g.city;
      const hasPoint = owner.location && Array.isArray(owner.location.coordinates) && owner.location.coordinates.length === 2;
      if (!hasPoint && g) ownerSet.location = { type: 'Point', coordinates: [g.lng, g.lat], city: g.city };
    }
    const leads = ownerOnly ? [] : await AdLead.find({ postId: post._id }).select('city country lat lng postalCode').lean();
    const leadSet = ownerOnly ? null : { city: g.city, lat: g.lat, lng: g.lng, country, postalCode: g.postalCode || code };

    const before = {
      post: { location: post.location || null, budgetCurrency: post.budgetCurrency || '' },
      owner: owner ? { country: owner.country || '', currency: owner.currency || '', countryCode: owner.countryCode || '', postalCode: owner.postalCode || '' } : null,
      leads: leads.map((l) => ({ id: String(l._id), city: l.city, country: l.country || '' })),
    };
    if (!dryRun) {
      if (Object.keys(postSet).length) await Post.updateOne({ _id: post._id }, { $set: postSet });
      if (owner) await Owner.updateOne({ _id: owner._id }, { $set: ownerSet });
      if (leads.length) await AdLead.updateMany({ postId: post._id }, { $set: leadSet });
    }
    logger.info(`[admin/requests0410/relocate] post=${postId} dryRun=${dryRun} ownerOnly=${ownerOnly} → ${country} ${code} ${g ? g.city : ''}`);
    return res.json({ postId, dryRun, before, after: { post: postSet, owner: ownerSet, leads: leads.length ? leadSet : null } });
  } catch (e) {
    logger.error('[admin/requests0410/relocate]', e);
    return res.status(500).json({ error: e.message });
  }
});

// 16/12/2026 (BOB, accord de Daniel « Oui, corrige » — Nina) — CORRIGER les dates et le nombre d'animaux d'une demande
// quand la propriétaire les a écrits à ses gardiens sans pouvoir les changer.
//   POST /admin/requests0410/:postId/set-dates { startDate, endDate, animalCount?, dryRun = true } (jours « YYYY-MM-DD »)
//     restoreRates [{ applicationId, rate }] : remet le tarif annoncé à la candidature (jamais plus haut que l'actuel).
//   → mêmes règles que la propriétaire (updatePost : payé = refusé, départ passé = refusé, prix recalculés).
//     Personne n'est prévenu ici. Rien n'est écrit tant que dryRun n'est pas explicitement false. Journalisé (auditAdmin).
router.post('/:postId/set-dates', requireAdmin, async (req, res) => {
  try {
    const { postId } = req.params;
    if (!isId(postId)) return res.status(400).json({ error: 'postId invalide.' });
    const b = req.body || {};
    const dryRun = b.dryRun !== false;
    const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00.000Z`))
      && new Date(`${v}T00:00:00.000Z`).toISOString().slice(0, 10) === v;
    if (!isDay(b.startDate) || !isDay(b.endDate) || b.endDate < b.startDate) return res.status(400).json({ error: 'Dates invalides (AAAA-MM-JJ, fin après début).' });
    if (b.startDate < new Date().toISOString().slice(0, 10)) return res.status(400).json({ error: 'Début déjà passé.' });
    if (b.animalCount !== undefined && !(Number.isInteger(b.animalCount) && b.animalCount >= 1 && b.animalCount <= 50)) return res.status(400).json({ error: 'animalCount invalide (1 à 50).' });
    const restore = Array.isArray(b.restoreRates) ? b.restoreRates : [];
    if (restore.some((x) => !x || !isId(x.applicationId) || !(Number(x.rate) > 0))) return res.status(400).json({ error: 'restoreRates invalide.' });
    const Post = require('../models/Post');
    const Application = require('../models/Application');
    const read = async () => {
      const p = await Post.findById(postId).select('ownerId postType startDate endDate animalCount serviceTypes').lean();
      const apps = await Application.find({ postId, status: 'pending' }).select('pricing.totalPrice pricing.quantity pricing.unit pricing.currency').lean();
      return { p, view: p && { startDate: p.startDate, endDate: p.endDate, animalCount: p.animalCount, applications: apps.map((a) => ({ id: String(a._id), total: a.pricing ? a.pricing.totalPrice : null, quantity: a.pricing ? a.pricing.quantity : null, unit: a.pricing ? a.pricing.unit : '', currency: a.pricing ? a.pricing.currency : '' })) } };
    };
    const before = await read();
    if (!before.p) return res.status(404).json({ error: 'Annonce introuvable.' });
    if (before.p.postType !== 'request') return res.status(400).json({ error: 'Pas une demande.' });
    // Une balade a une heure : hors de ce chemin (jours entiers seulement).
    if ((before.p.serviceTypes || []).includes('dog_walking')) return res.status(400).json({ error: 'Promenade : à corriger avec son heure, pas ici.' });
    const body = { dateMode: 'exact', dayOnly: true, startDate: `${b.startDate}T00:00:00.000Z`, endDate: `${b.endDate}T00:00:00.000Z`, startDay: b.startDate, endDay: b.endDate, ...(b.animalCount !== undefined ? { animalCount: b.animalCount } : {}) };
    if (dryRun) return res.json({ postId, dryRun, before: before.view, change: body, restoreRates: restore });
    const asOwner = { params: { id: postId }, body, query: {}, headers: {}, get: () => undefined, user: { id: String(before.p.ownerId), role: 'owner' }, adminFix1612: true };
    let status = 200; let out = null;
    const fake = { status(c) { status = c; return this; }, json(x) { out = x; return this; } };
    await require('../controllers/postController').updatePost(asOwner, fake);
    if (status !== 200) return res.status(status).json({ error: (out && out.error) || 'Modification refusée.', code: out && out.code });
    const restored = [];
    if (restore.length) {
      const post = await Post.findById(postId).lean();
      const { priceApplication } = require('../services/applicationRepricing620');
      for (const x of restore) {
        const a = await Application.findOne({ _id: x.applicationId, postId, status: 'pending' }); // eslint-disable-line no-await-in-loop
        const p = a && a.pricing;
        const rate = Number(x.rate);
        if (!p || p.negotiated2211 === true || p.ownerPrice661 === true || p.stale === true || !(Number(p.appliedRate) >= rate)) continue;
        const role = a.walkerId ? 'walker' : 'sitter';
        const provider = await require(role === 'walker' ? '../models/Walker' : '../models/Sitter').findById(a.walkerId || a.sitterId).lean(); // eslint-disable-line no-await-in-loop
        if (!provider) continue;
        const plain = typeof p.toObject === 'function' ? p.toObject() : { ...p };
        const priced = priceApplication({ application: { serviceType: a.serviceType, duration: a.duration, pricing: { ...plain, appliedRate: rate, weeklyApplied: false, basePrice: rate * Number(plain.quantity) } }, post, provider, providerRole: role });
        if (!priced || priced.appliedRate !== rate) continue;
        a.pricing = { ...priced, stale: false };
        await a.save(); // eslint-disable-line no-await-in-loop
        restored.push(String(a._id));
      }
    }
    const after = await read();
    logger.info(`[admin/requests0410/set-dates] post=${postId} ${b.startDate} → ${b.endDate} animaux=${b.animalCount || '-'}`);
    return res.json({ postId, dryRun, before: before.view, after: after.view, restored });
  } catch (e) {
    logger.error('[admin/requests0410/set-dates]', e);
    return res.status(500).json({ error: e.message });
  }
});

module.exports = router;
