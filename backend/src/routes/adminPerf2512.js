'use strict';

/**
 * 25/12/2026 (BOB, demande de Daniel) — onglet admin « Performance & Conversion ».
 *   GET    /admin/perf2512                 les 4 blocs de chiffres, pour une période et des filtres (lecture seule)
 *   GET    /admin/perf2512/spend           les dépenses publicitaires enregistrées
 *   POST   /admin/perf2512/spend           une dépense saisie à la main
 *   POST   /admin/perf2512/spend/import    des dépenses importées ({ rows: [...] }, mises à jour par `importKey`)
 *   DELETE /admin/perf2512/spend/:id       retire une dépense
 * Comptes de test, équipe et robots exclus (utils/userCounts.isInternalDoc). Aucun nom ni e-mail dans la réponse.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');
const P = require('../utils/perf2512');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];
const CACHE_MS = 60 * 1000;
let cache = { at: 0, ds: null };

const plain = (v) => { try { return require('../utils/encryption').decrypt(v || '') || ''; } catch (_) { return String(v || ''); } };

/** Tout ce que les calculs lisent, comptes internes retirés. Gardé 60 s en mémoire. */
async function dataset(force) {
  if (!force && cache.ds && Date.now() - cache.at < CACHE_MS) return cache.ds;
  const { isInternalDoc } = require('../utils/userCounts');
  const M = (n) => require(`../models/${n}`);
  const FIELDS = 'name email isStaff createdAt lastSeenAt verified emailProvenAt adLeadAt country city postalCode location.city location.postalCode fcmTokens fcmDevices avatar.url bio status';
  const read = async (model, role) => (await M(model).find({}).select(FIELDS).lean()).map((u) => {
    const email = plain(u.email);
    if (isInternalDoc(u, email)) return null;
    return {
      id: String(u._id), role, email, name: u.name, createdAt: u.createdAt, lastSeenAt: u.lastSeenAt, verified: u.verified === true, emailProvenAt: u.emailProvenAt || null,
      adLead: Boolean(u.adLeadAt), country: u.country || '', city: (u.location && u.location.city) || u.city || '', postalCode: u.postalCode || (u.location && u.location.postalCode) || '',
      tokens: (u.fcmTokens || []).length, devices: (u.fcmDevices || []).map((d) => ({ platform: d.platform, appBuild: d.appBuild, permission: d.permission, at: d.at })),
      hasPhoto: Boolean(u.avatar && u.avatar.url), bio: u.bio || '',
    };
  }).filter(Boolean);
  const [owners, sitters, walkers] = await Promise.all([read('Owner', 'owner'), read('Sitter', 'sitter'), read('Walker', 'walker')]);
  const accounts = [...owners, ...sitters, ...walkers];
  const ownerIds = owners.map((o) => o.id);
  const oid = (list) => list.map((x) => new (require('mongoose').Types.ObjectId)(x));
  const [pets, posts, archives, applications, views, messages, meets, bookings, attempts, sessions, deletions, spend] = await Promise.all([
    M('Pet').find({}).select('ownerId createdAt').lean(),
    M('Post').find({ postType: { $in: ['request', null] } }).select('ownerId createdAt').lean(),
    M('PostArchive1111').find({ isTest: { $ne: true } }).select('ownerId postCreatedAt').lean(),
    M('Application').find({}).select('ownerId postId createdAt bookingId').lean(),
    M('CandidatesView2610').find({}).select('ownerId at origin').lean(),
    M('Message').aggregate([{ $match: { senderRole: 'owner', senderId: { $in: oid(ownerIds) } } }, { $group: { _id: '$senderId', at: { $min: '$createdAt' } } }]),
    M('PreMeet667').find({}).select('ownerId providerId createdAt startAt durationMin status outcome').lean(),
    M('Booking').find({}).select('ownerId sitterId walkerId createdAt paidAt status paymentStatus confirmationStatus ownerConfirmedAt serviceEndedAt airwallexPaymentIntentId pricing.commission pricing.totalPrice pricing.currency').lean(),
    M('PaymentAttempt0412').find({}).select('ownerId createdAt').lean(),
    M('ActivityEvent').find({}).select('userId at platform appVersion origin').lean(),
    M('DeletedAccount').find({ restoredAt: null }).select('email deletedAt source isStaff').lean(),
    M('AdSpend2512').find({}).lean(),
  ]);
  const { isInternalEmail } = require('../utils/userCounts');
  const ds = {
    accounts,
    pets: pets.map((x) => ({ ownerId: String(x.ownerId), createdAt: x.createdAt })),
    posts: [...posts.map((x) => ({ ownerId: String(x.ownerId), createdAt: x.createdAt })), ...archives.map((x) => ({ ownerId: String(x.ownerId), createdAt: x.postCreatedAt }))],
    applications: applications.map((x) => ({ ownerId: String(x.ownerId), postId: x.postId ? String(x.postId) : null, createdAt: x.createdAt, bookingId: x.bookingId ? String(x.bookingId) : null })),
    views: views.map((x) => ({ ownerId: String(x.ownerId), at: x.at, origin: x.origin })),
    ownerMessages: messages.map((x) => ({ senderId: String(x._id), at: x.at })),
    meets: meets.map((x) => ({ ownerId: String(x.ownerId), providerId: String(x.providerId), createdAt: x.createdAt, startAt: x.startAt, durationMin: x.durationMin, status: x.status, outcome: x.outcome || '' })),
    bookings: bookings.map((b) => ({
      id: String(b._id), ownerId: String(b.ownerId), providerId: String(b.sitterId || b.walkerId || ''), createdAt: b.createdAt, paidAt: b.paidAt, status: b.status, paymentStatus: b.paymentStatus,
      confirmationStatus: b.confirmationStatus, ownerConfirmedAt: b.ownerConfirmedAt, serviceEndedAt: b.serviceEndedAt, intent: Boolean(b.airwallexPaymentIntentId),
      commission: b.pricing && b.pricing.commission, total: b.pricing && b.pricing.totalPrice, currency: (b.pricing && b.pricing.currency) || 'EUR',
    })),
    attempts: attempts.map((x) => ({ ownerId: String(x.ownerId), createdAt: x.createdAt })),
    sessions: sessions.filter(require('../utils/ownerReturn2610').isRealSession),
    deletions: deletions.filter((d) => !isInternalEmail(plain(d.email))).map((d) => ({ deletedAt: d.deletedAt, source: d.source })),
    spend,
  };
  cache = { at: Date.now(), ds };
  return ds;
}

const FILTERS = ['role', 'country', 'city', 'district', 'platform', 'source', 'path', 'version', 'campaign', 'adSource'];
const ALLOWED = { role: ['owner', 'sitter', 'walker'], platform: ['ios', 'android', 'web'], source: ['paid', 'organic'], path: ['new', 'old'] };
function filtersOf(q) {
  const f = {};
  for (const k of FILTERS) {
    const v = String(q[k] || '').trim().slice(0, 120);
    if (!v || (ALLOWED[k] && !ALLOWED[k].includes(v))) continue;
    f[k] = v;
  }
  return f;
}

router.get('/', requireAdmin, async (req, res) => {
  try {
    const ds = await dataset(req.query.fresh === '1');
    const out = P.compute(ds, { period: String(req.query.period || '30d'), from: req.query.from, to: req.query.to, filters: filtersOf(req.query), rateOf: require('../utils/eurRates667').rateOf });
    res.json({ ...out, generatedAt: new Date(cache.at).toISOString(), rates: { date: require('../utils/eurRates667').DATE, base: 'EUR' } });
  } catch (e) {
    logger.error('[admin/perf2512]', e);
    res.status(500).json({ error: 'Lecture impossible.' });
  }
});

// ── Dépenses publicitaires ──────────────────────────────────────────────────────────────────────────────────────
const num = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));
/** Ligne propre, ou { error }. */
function cleanRow(r) {
  const s = (k, n) => String((r && r[k]) || '').trim().slice(0, n);
  const day = s('day', 10); const amount = num(r && r.amount); const currency = (s('currency', 3) || 'EUR').toUpperCase();
  if (!P.okDay(day)) return { error: 'Date attendue : AAAA-MM-JJ.' };
  if (amount === null) return { error: 'Montant attendu : un nombre positif.' };
  if (!require('../utils/eurRates667').rateOf(currency)) return { error: `Devise non gérée : ${currency}.` };
  const platform = s('platform', 10).toLowerCase();
  return {
    row: { day, amount, currency, source: s('source', 30).toLowerCase() || 'manuel', campaign: s('campaign', 120), country: s('country', 2).toUpperCase(), city: s('city', 80), district: s('district', 80),
      platform: ['ios', 'android', 'web'].includes(platform) ? platform : '', installs: num(r.installs), clicks: num(r.clicks), impressions: num(r.impressions), note: s('note', 200) },
    importKey: s('importKey', 200),
  };
}
const publicRow = (x) => ({ id: String(x._id), day: x.day, amount: x.amount, currency: x.currency, source: x.source, campaign: x.campaign, country: x.country, city: x.city, district: x.district, platform: x.platform,
  installs: x.installs, clicks: x.clicks, imported: Boolean(x.importKey), note: x.note });

router.get('/spend', requireAdmin, async (req, res) => {
  try {
    const rows = await require('../models/AdSpend2512').find({}).sort({ day: -1, createdAt: -1 }).limit(Math.min(2000, Number(req.query.limit) || 300)).lean();
    res.json({ items: rows.map(publicRow), total: await require('../models/AdSpend2512').countDocuments({}) });
  } catch (e) { logger.error('[admin/perf2512/spend]', e); res.status(500).json({ error: 'Lecture impossible.' }); }
});

router.post('/spend', requireAdmin, async (req, res) => {
  try {
    const c = cleanRow(req.body || {});
    if (c.error) return res.status(400).json({ error: c.error });
    const doc = await require('../models/AdSpend2512').create(c.row);
    cache.at = 0;
    return res.status(201).json({ item: publicRow(doc) });
  } catch (e) { logger.error('[admin/perf2512/spend POST]', e); return res.status(500).json({ error: 'Enregistrement impossible.' }); }
});

router.post('/spend/import', requireAdmin, async (req, res) => {
  try {
    const rows = Array.isArray(req.body && req.body.rows) ? req.body.rows.slice(0, 2000) : null;
    if (!rows || !rows.length) return res.status(400).json({ error: 'Aucune ligne.' });
    const cleaned = rows.map(cleanRow);
    const bad = cleaned.map((c, i) => (c.error ? { line: i + 1, error: c.error } : null)).filter(Boolean);
    if (bad.length) return res.status(400).json({ error: 'Rien n\'a été enregistré : des lignes sont à corriger.', lines: bad.slice(0, 20) });
    const A = require('../models/AdSpend2512');
    let created = 0; let updated = 0;
    for (const c of cleaned) {
      if (!c.importKey) { await A.create(c.row); created += 1; continue; } // eslint-disable-line no-await-in-loop
      const r = await A.updateOne({ importKey: c.importKey }, { $set: c.row }, { upsert: true }); // eslint-disable-line no-await-in-loop
      if (r.upsertedCount) created += 1; else updated += 1;
    }
    cache.at = 0;
    return res.json({ created, updated });
  } catch (e) { logger.error('[admin/perf2512/spend/import]', e); return res.status(500).json({ error: 'Import impossible.' }); }
});

router.delete('/spend/:id', requireAdmin, async (req, res) => {
  try {
    if (!/^[a-f0-9]{24}$/i.test(String(req.params.id))) return res.status(400).json({ error: 'Identifiant invalide.' });
    const r = await require('../models/AdSpend2512').deleteOne({ _id: req.params.id });
    cache.at = 0;
    return res.json({ deleted: r.deletedCount || 0 });
  } catch (e) { logger.error('[admin/perf2512/spend DELETE]', e); return res.status(500).json({ error: 'Suppression impossible.' }); }
});

module.exports = router;
module.exports.dataset = dataset;
module.exports.cleanRow = cleanRow;
module.exports._reset = () => { cache = { at: 0, ds: null }; };
