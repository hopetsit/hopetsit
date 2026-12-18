'use strict';

/**
 * 18/12/2026 (BOB, Daniel : « comment je sais dans l'admin qui met à jour ? ») — LECTURE SEULE.
 *
 *   GET /admin/app-updates-1812
 *     → { platforms: { android, ios }: { latest, total, upToDate, unknown, builds: [{ build, n }] }, people: [...], messages: [...] }
 *
 * Une PERSONNE = un e-mail (3 profils). Son app = son téléphone vu le plus récemment (fcmDevices : plate-forme, version,
 * date). La version est envoyée par l'app à son ouverture : quelqu'un qui a mis à jour sans rouvrir l'app compte encore
 * comme ancien, et un téléphone sans notifications autorisées peut manquer. Comptes de test, équipe et bloqués exclus.
 * `messages` : pour chaque envoi « mets à jour », combien de personnes prévenues ont maintenant la version visée.
 */

const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const { decrypt } = require('../utils/encryption');
const { isInternalDoc } = require('../utils/userCounts');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];
const ROLES = ['owner', 'sitter', 'walker'];
const FIELDS = 'name firstName lastName email isStaff status avatar city location.city country fcmDevices';
const plain = (v) => { try { return decrypt(v) || ''; } catch (_) { return String(v || ''); } };
const ms = (d) => new Date(d || 0).getTime() || 0;

async function build() {
  const M = { owner: require('../models/Owner'), sitter: require('../models/Sitter'), walker: require('../models/Walker') };
  const LifecycleEmail = require('../models/LifecycleEmail');
  const { CAMPAIGNS } = require('../services/appUpdateBroadcast0912');
  const campaigns = Object.values(CAMPAIGNS);
  const [cfg, sent, ...lists] = await Promise.all([
    require('../models/AppVersionConfig').findOne({ key: 'singleton' }).lean(),
    LifecycleEmail.find({ step: { $in: campaigns.map((c) => c.step) } }).select('userId step sentAt createdAt').lean(),
    ...ROLES.map((r) => M[r].find({}).select(FIELDS).lean()),
  ]);

  const byKey = new Map(); // e-mail (ou id) → personne
  const keyOf = new Map(); // id de profil → clé
  lists.forEach((docs, i) => docs.forEach((d) => {
    const email = plain(d.email).trim().toLowerCase();
    const key = email || `id:${d._id}`;
    keyOf.set(String(d._id), key);
    const p = byKey.get(key) || { email, name: '', avatar: '', city: '', country: '', roles: [], out: false, device: null };
    p.name = p.name || plain(d.name) || [d.firstName, d.lastName].map(plain).filter(Boolean).join(' ');
    p.avatar = p.avatar || (d.avatar && d.avatar.url) || '';
    p.city = p.city || plain(d.city) || plain(d.location && d.location.city) || '';
    p.country = p.country || d.country || '';
    p.roles.push(ROLES[i]);
    if (isInternalDoc(d, email) || (d.status && d.status !== 'active')) p.out = true;
    for (const dev of d.fcmDevices || []) if (dev && dev.token && (!p.device || ms(dev.at) > ms(p.device.at))) p.device = dev;
    byKey.set(key, p);
  }));

  const latest = { android: Number(cfg && cfg.android && cfg.android.latest) || 0, ios: Number(cfg && cfg.ios && cfg.ios.latest) || 0 };
  const platforms = {};
  for (const k of ['android', 'ios']) platforms[k] = { latest: latest[k], total: 0, upToDate: 0, unknown: 0, builds: new Map() };
  const people = [];
  for (const p of byKey.values()) {
    const platform = String((p.device && p.device.platform) || '').toLowerCase();
    if (p.out || !platforms[platform]) continue;
    const version = Number(p.device.appBuild) || 0;
    const ok = latest[platform] > 0 && version >= latest[platform];
    const t = platforms[platform];
    t.total += 1;
    if (ok) t.upToDate += 1;
    if (!version) t.unknown += 1;
    t.builds.set(version, (t.builds.get(version) || 0) + 1);
    people.push({
      name: p.name || p.email.split('@')[0], email: p.email, avatar: p.avatar, city: p.city, country: p.country, role: p.roles[0], roles: p.roles,
      platform, build: version, ok, seenAt: p.device.at || null,
    });
  }
  for (const t of Object.values(platforms)) t.builds = [...t.builds].map(([b, n]) => ({ build: b, n })).sort((a, b) => b.build - a.build);
  people.sort((a, b) => ms(b.seenAt) - ms(a.seenAt));

  const messages = campaigns.map((c) => {
    const rows = sent.filter((s) => s.step === c.step);
    const told = new Set(rows.map((s) => keyOf.get(String(s.userId))).filter(Boolean));
    const updated = [...told].filter((k) => Number((byKey.get(k).device || {}).appBuild) >= c.target).length;
    const at = rows.length ? Math.max(...rows.map((s) => ms(s.sentAt || s.createdAt))) : 0;
    return { target: c.target, platform: c.platform || '', at: at ? new Date(at) : null, told: rows.length, updated };
  }).filter((m) => m.told).sort((a, b) => ms(b.at) - ms(a.at));

  return { generatedAt: new Date(), platforms, people, messages };
}

router.get('/', requireAdmin, async (req, res) => {
  try {
    res.json(await build());
  } catch (e) {
    logger.error('[admin/app-updates-1812]', e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
module.exports.build = build;
