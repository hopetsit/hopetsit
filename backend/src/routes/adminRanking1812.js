'use strict';

/**
 * 18/12/2026 (BOB, Daniel : « que je voie le nom des 3 rôles, qui commande, qui a le plus de gardes, qui est le
 * mieux ») — page admin « Avis et classement ». LECTURE SEULE.
 *
 *   GET /admin/ranking-1812?tests=1
 *     → { owners: [...], sitters: [...], walkers: [...], reviews: [...], totals }
 *
 * Une réservation compte quand elle est PAYÉE et ni annulée ni remboursée. Sans `tests=1`, une réservation ou un avis
 * dont l'UN des deux côtés est un compte de la maison (équipe, « +test ») est écarté : même règle que le reste de
 * l'admin (utils/userCounts.isInternalDoc). Un avis masqué ne compte pas dans les notes.
 */

const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const { decrypt } = require('../utils/encryption');
const { isInternalDoc } = require('../utils/userCounts');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];
const TOP = 100;
const FIELDS = 'name firstName lastName email isStaff status avatar city location.city country isTopSitter isTopWalker';

const plain = (v) => { try { return decrypt(v) || ''; } catch (_) { return String(v || ''); } };
const key = (id) => (id ? String(id) : '');
const round2 = (n) => Math.round(n * 100) / 100;

const card = (u, role) => {
  const email = plain(u.email);
  return {
    id: key(u._id),
    role,
    email,
    name: plain(u.name) || [u.firstName, u.lastName].map(plain).filter(Boolean).join(' ') || email.split('@')[0],
    avatar: (u.avatar && u.avatar.url) || '',
    city: plain(u.city) || plain(u.location && u.location.city) || '',
    country: u.country || '',
    blocked: !!u.status && u.status !== 'active',
    top: u.isTopSitter === true || u.isTopWalker === true,
    test: isInternalDoc(u, email),
  };
};

async function build({ tests = false } = {}) {
  const Booking = require('../models/Booking');
  const Review = require('../models/Review');
  const Post = require('../models/Post');
  const Application = require('../models/Application');
  const MODELS = { owner: require('../models/Owner'), sitter: require('../models/Sitter'), walker: require('../models/Walker') };

  const count = (Model, field, match = {}) => Model.aggregate([
    { $match: { ...match, [field]: { $ne: null } } },
    { $group: { _id: `$${field}`, n: { $sum: 1 } } },
  ]);
  const [bookings, reviews, posts, appsS, appsW] = await Promise.all([
    Booking.find({ paymentStatus: 'paid', status: { $nin: ['cancelled', 'refunded'] } })
      .select('ownerId sitterId walkerId status pricing.totalPrice pricing.netPayout pricing.currency startDate serviceDate paidAt').lean(),
    Review.find({}).sort({ createdAt: -1 }).lean(),
    count(Post, 'ownerId', { postType: 'request' }),
    count(Application, 'sitterId'),
    count(Application, 'walkerId'),
  ]);

  const ids = { owner: new Set(), sitter: new Set(), walker: new Set() };
  const add = (role, id) => { if (id) ids[role].add(key(id)); };
  for (const b of bookings) { add('owner', b.ownerId); add('sitter', b.sitterId); add('walker', b.walkerId); }
  for (const r of reviews) { add(r.reviewerModel.toLowerCase(), r.reviewerId); add(r.revieweeModel.toLowerCase(), r.revieweeId); }
  posts.forEach((x) => add('owner', x._id));
  appsS.forEach((x) => add('sitter', x._id));
  appsW.forEach((x) => add('walker', x._id));

  const people = { owner: new Map(), sitter: new Map(), walker: new Map() };
  await Promise.all(Object.keys(MODELS).map(async (role) => {
    const docs = await MODELS[role].find({ _id: { $in: [...ids[role]] } }).select(FIELDS).lean();
    for (const u of docs) {
      people[role].set(key(u._id), {
        ...card(u, role), paid: 0, completed: 0, amounts: {}, requests: 0, applications: 0, reviews: 0, stars: 0, given: 0, lastAt: null,
      });
    }
  }));
  const who = (role, id) => people[role].get(key(id)) || null;
  const keep = (a, b) => tests || !((a && a.test) || (b && b.test));

  for (const b of bookings) {
    const o = who('owner', b.ownerId);
    const p = b.walkerId ? who('walker', b.walkerId) : who('sitter', b.sitterId);
    if (!keep(o, p)) continue;
    const pr = b.pricing || {};
    const cur = String(pr.currency || 'EUR').toUpperCase();
    const at = b.paidAt || b.startDate || b.serviceDate;
    for (const [x, amount] of [[o, pr.totalPrice], [p, pr.netPayout]]) {
      if (!x) continue;
      x.paid += 1;
      if (b.status === 'completed') x.completed += 1;
      x.amounts[cur] = round2((x.amounts[cur] || 0) + (Number(amount) || 0));
      if (at && (!x.lastAt || new Date(at) > new Date(x.lastAt))) x.lastAt = at;
    }
  }
  posts.forEach((x) => { const u = who('owner', x._id); if (u) u.requests = x.n; });
  appsS.forEach((x) => { const u = who('sitter', x._id); if (u) u.applications = x.n; });
  appsW.forEach((x) => { const u = who('walker', x._id); if (u) u.applications = x.n; });

  const mini = (u, role) => (u
    ? { id: u.id, name: u.name, email: u.email, avatar: u.avatar, role, test: u.test }
    : { id: '', name: '', email: '', avatar: '', role, test: false, gone: true });
  const list = [];
  for (const r of reviews) {
    const fromRole = r.reviewerModel.toLowerCase();
    const toRole = r.revieweeModel.toLowerCase();
    const from = who(fromRole, r.reviewerId);
    const to = who(toRole, r.revieweeId);
    if (!keep(from, to)) continue;
    if (!r.hidden) {
      if (to) { to.reviews += 1; to.stars += r.rating; }
      if (from) from.given += 1;
    }
    list.push({
      id: key(r._id),
      rating: r.rating,
      comment: r.comment || '',
      reply: (r.reply && r.reply.body) || '',
      createdAt: r.createdAt,
      hidden: !!r.hidden,
      hiddenReason: r.hiddenReason || '',
      reportedCount: r.reportedCount || 0,
      from: mini(from, fromRole),
      to: mini(to, toRole),
    });
  }

  const finish = (role) => {
    const second = role === 'owner' ? 'requests' : 'applications';
    const all = [...people[role].values()].filter((u) => tests || !u.test)
      .map(({ stars, ...u }) => ({ ...u, average: u.reviews ? round2(stars / u.reviews) : null }))
      .filter((u) => u.paid || u.reviews || u.given || u[second]);
    // Deux têtes de liste gardées : le volume, et les notes (un bien noté ne doit jamais être coupé par la limite).
    const volume = [...all]
      .sort((a, b) => b.paid - a.paid || b.completed - a.completed || b[second] - a[second] || a.name.localeCompare(b.name))
      .slice(0, TOP);
    const rated = all.filter((u) => u.reviews).sort((a, b) => b.average - a.average || b.reviews - a.reviews).slice(0, TOP);
    return [...new Map([...volume, ...rated].map((u) => [u.id, u])).values()];
  };
  const visible = list.filter((r) => !r.hidden);
  return {
    tests,
    owners: finish('owner'),
    sitters: finish('sitter'),
    walkers: finish('walker'),
    reviews: list,
    totals: {
      reviews: list.length,
      average: visible.length ? round2(visible.reduce((s, r) => s + r.rating, 0) / visible.length) : null,
      reported: list.filter((r) => r.reportedCount > 0).length,
      hidden: list.length - visible.length,
    },
  };
}

router.get('/', requireAdmin, async (req, res) => {
  try {
    res.json(await build({ tests: req.query.tests === '1' }));
  } catch (e) {
    logger.error('[admin/ranking-1812]', e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
module.exports.build = build;
