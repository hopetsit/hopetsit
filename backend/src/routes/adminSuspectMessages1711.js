'use strict';

/**
 * 17/11/2026 (BOB, ordre de Daniel) — alerte « messages suspects » de l'admin.
 *
 *   GET  /api/v1/admin/suspect-messages-1711?days=60
 *        → { days, pending, strong, items: [{ key, conversationId, level, reason, count, excerpt,
 *            firstAt, lastAt, sender: { id, role, name, status, kind }, peer: { name, role },
 *            state: 'a_traiter' | 'compte_bloque' | 'classe' }] }
 *        Lecture seule. Les comptes de test et internes sont écartés. Aucune adresse e-mail.
 *        Une alerte n'est plus « à traiter » quand l'expéditeur est suspendu / banni, ou quand
 *        l'admin l'a classée (elle revient si un nouveau message suspect arrive ensuite).
 *   POST /api/v1/admin/suspect-messages-1711/dismiss  { key, note? }  → classer sans suite.
 *
 * La détection est dans utils/suspectMessages1711.js (fonctions pures, testées).
 */

const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');
const { groupSuspects, groupMass, groupMassPhotos, PREFILTER_SOURCE } = require('../utils/suspectMessages1711');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];

const MODEL_OF = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const INTERNAL_EMAIL_RE = /^(hopetsit@|dadaciao84@|contact@hopetsit\.com)/i;
const KEY_RE = /^[a-f0-9]{24}:(owner|sitter|walker):[a-f0-9]{24}$/i;

function plainEmail(stored) {
  let e = stored;
  try { e = require('../utils/encryption').decrypt(stored); } catch (_) { /* en clair */ }
  return String(e || '').toLowerCase().trim();
}
function kindOf(doc) {
  if (!doc) return 'real';
  const email = plainEmail(doc.email);
  if (require('../utils/testAccount2809').TEST_EMAIL_RE.test(email)) return 'test';
  if (doc.isStaff === true || INTERNAL_EMAIL_RE.test(email)) return 'staff';
  return 'real';
}
function shortName(d) {
  const parts = String((d && (d.firstName || d.name)) || '').trim().split(/\s+/);
  const first = parts[0] || '';
  const lastRaw = String((d && d.lastName) || '').trim() || parts.slice(1).join(' ');
  return `${first} ${lastRaw ? `${lastRaw[0].toUpperCase()}.` : ''}`.trim() || '—';
}

async function loadPeople(refs) {
  const byRole = {};
  refs.forEach(([role, id]) => {
    if (!MODEL_OF[role] || !id) return;
    (byRole[role] = byRole[role] || new Set()).add(String(id));
  });
  const out = new Map();
  await Promise.all(Object.entries(byRole).map(async ([role, ids]) => {
    const docs = await require(`../models/${MODEL_OF[role]}`).find({ _id: { $in: [...ids] } })
      .select('name firstName lastName email isStaff status').lean();
    docs.forEach((d) => out.set(`${role}:${String(d._id)}`, d));
  }));
  return out;
}

/**
 * 15/12 — propriétaires qui écrivent la même phrase en masse.
 * 29/12/2026 (BOB, ordre de Daniel « Oui, durcis ») — même lecture que la pause automatique (services/chatPause1912) :
 * ne sont épargnés que ceux qui ont PAYÉ une réservation (avoir publié une demande ne suffit plus : l'app la fait
 * publier dès l'inscription), et les conversations avec leurs propres candidats ne comptent pas.
 */
async function massGroups(Message, since) {
  const svc1912 = require('../services/chatPause1912');
  const texts = await Message.find({ ...svc1912.TYPED_2912, createdAt: { $gte: since } })
    .select('conversationId senderRole senderId body createdAt').sort({ createdAt: -1 }).limit(20000).lean();
  const solicited = await svc1912.solicitedConversations([...new Set(texts.map((m) => String(m.senderId)))]);
  const groups = groupMass(texts.filter((m) => !solicited.has(String(m.conversationId))));
  if (!groups.length) return [];
  const known = await svc1912.knownOwners(groups.map((g) => g.senderId));
  return groups.filter((g) => !known.has(g.senderId));
}

/** 18/12 — gardiens et promeneurs qui envoient une série de photos à plusieurs propriétaires restés sans répondre. */
async function photoGroups(Message, since) {
  const photos = await Message.find({ createdAt: { $gte: since }, senderRole: { $in: ['sitter', 'walker'] }, deletedAt: null, 'attachments.0': { $exists: true } })
    .select('conversationId senderRole senderId attachments.resourceType createdAt').sort({ createdAt: -1 }).limit(20000).lean();
  if (!groupMassPhotos(photos).length) return [];
  const replies = await Message.aggregate([
    { $match: { conversationId: { $in: [...new Map(photos.map((m) => [String(m.conversationId), m.conversationId])).values()] }, senderRole: 'owner' } },
    { $group: { _id: '$conversationId', at: { $min: '$createdAt' } } },
  ]);
  return groupMassPhotos(photos, new Map(replies.map((x) => [String(x._id), x.at])));
}

router.get('/', requireAdmin, async (req, res) => {
  try {
    const Message = require('../models/Message');
    const Conversation = require('../models/Conversation');
    const Review = require('../models/SuspectMessageReview1711');
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 60, 1), 365);
    const since = new Date(Date.now() - days * 86400000);

    const messages = await Message.find({
      createdAt: { $gte: since },
      senderRole: { $in: ['owner', 'sitter', 'walker'] },
      deletedAt: null,
      body: { $regex: PREFILTER_SOURCE, $options: 'i' },
    }).select('conversationId senderRole senderId body createdAt').sort({ createdAt: -1 }).limit(3000).lean();

    const groups = groupSuspects(messages);
    // Jamais bloquant : si ce calcul échoue, les autres alertes sortent quand même.
    try {
      const seen = new Set(groups.map((g) => g.key));
      (await massGroups(Message, since)).forEach((g) => {
        if (seen.has(g.key)) { const x = groups.find((y) => y.key === g.key); x.reason = `${x.reason} · ${g.reason}`; } else groups.push(g);
      });
    } catch (e) { logger.warn(`[admin/suspect-messages-1711] envois en masse : ${e.message}`); }
    try {
      (await photoGroups(Message, since)).forEach((g) => {
        const x = groups.find((y) => y.key === g.key);
        if (x) { x.reason = `${x.reason} · ${g.reason}`; if (g.lastAt > x.lastAt) x.lastAt = g.lastAt; } else groups.push(g);
      });
    } catch (e) { logger.warn(`[admin/suspect-messages-1711] photos en masse : ${e.message}`); }
    // 18/12 — photos arrêtées parce qu'elles contenaient des coordonnées.
    try {
      const stopped = await require('../models/ImageContactAlert1812').find({ createdAt: { $gte: since } }).sort({ createdAt: -1 }).limit(300).lean();
      stopped.forEach((a) => {
        const key = `${a.conversationId}:${a.senderRole}:${a.senderId}`;
        const at = new Date(a.createdAt).toISOString();
        const reason = a.action === 'bloquer' ? 'affiche avec coordonnées envoyée en photo, compte bloqué automatiquement' : 'photo avec coordonnées non envoyée, compte laissé actif';
        const x = groups.find((y) => y.key === key);
        if (x) {
          if (!x.reason.includes(reason)) x.reason = `${x.reason} · ${reason}`;
          if (at > x.lastAt) x.lastAt = at;
        } else {
          groups.push({ key, conversationId: String(a.conversationId), senderRole: a.senderRole, senderId: String(a.senderId), count: 1, level: a.action === 'bloquer' ? 'fort' : 'moyen', apps: [], payments: [], reason, excerpt: a.excerpt, firstAt: at, lastAt: at });
        }
      });
    } catch (e) { logger.warn(`[admin/suspect-messages-1711] photos arrêtées : ${e.message}`); }
    // 19/12 — comptes mis en pause automatiquement : une seule ligne par personne, la décision est à prendre ici.
    const pausedIds = new Set();
    try {
      const svc1912 = require('../services/chatPause1912');
      const rows = await require('../models/ChatPause1912').find({ createdAt: { $gte: since }, state: 'pause' }).lean();
      rows.forEach((p) => {
        const senderId = String(p.senderId);
        const at = new Date(p.createdAt).toISOString();
        for (let i = groups.length - 1; i >= 0; i -= 1) if (groups[i].senderRole === 'owner' && groups[i].senderId === senderId) groups.splice(i, 1);
        if (svc1912.mode() === 'on') pausedIds.add(senderId);
        groups.push({ key: `${p.conversationId}:owner:${senderId}`, conversationId: String(p.conversationId), senderRole: 'owner', senderId,
          count: 1, level: 'fort', apps: [], payments: [], reason: p.reasons.join(' · '), excerpt: p.excerpt, firstAt: at, lastAt: at });
      });
    } catch (e) { logger.warn(`[admin/suspect-messages-1711] pauses : ${e.message}`); }
    const convIds = [...new Set(groups.map((g) => g.conversationId))];
    const [convs, reviews] = await Promise.all([
      Conversation.find({ _id: { $in: convIds } }).select('ownerId sitterId walkerId').lean(),
      Review.find({ key: { $in: groups.map((g) => g.key) } }).lean(),
    ]);
    const convById = new Map(convs.map((c) => [String(c._id), c]));
    const reviewByKey = new Map(reviews.map((r) => [r.key, r]));

    const refs = [];
    groups.forEach((g) => {
      refs.push([g.senderRole, g.senderId]);
      const c = convById.get(g.conversationId);
      if (c) {
        refs.push(['owner', c.ownerId]);
        if (c.sitterId) refs.push(['sitter', c.sitterId]);
        if (c.walkerId) refs.push(['walker', c.walkerId]);
      }
    });
    const people = await loadPeople(refs);

    const items = [];
    for (const g of groups) {
      const sender = people.get(`${g.senderRole}:${g.senderId}`) || null;
      const kind = kindOf(sender);
      if (kind !== 'real') continue;
      const c = convById.get(g.conversationId) || {};
      let peer = null; let peerRole = '';
      if (g.senderRole === 'owner') {
        peerRole = c.sitterId ? 'sitter' : (c.walkerId ? 'walker' : '');
        peer = peerRole ? people.get(`${peerRole}:${String(c.sitterId || c.walkerId)}`) : null;
      } else {
        peerRole = 'owner';
        peer = c.ownerId ? people.get(`owner:${String(c.ownerId)}`) : null;
      }
      if (peer && kindOf(peer) !== 'real') continue; // échange avec un compte de test
      const status = (sender && sender.status) || 'active';
      const review = reviewByKey.get(g.key);
      let state = 'a_traiter';
      if (status === 'suspended' || status === 'banned') state = 'compte_bloque';
      else if (review && new Date(review.reviewedAt).getTime() >= new Date(g.lastAt).getTime()) state = 'classe';
      items.push({
        key: g.key,
        conversationId: g.conversationId,
        level: g.level,
        reason: g.reason,
        apps: g.apps,
        payments: g.payments,
        count: g.count,
        excerpt: g.excerpt,
        firstAt: g.firstAt,
        lastAt: g.lastAt,
        paused: pausedIds.has(g.senderId) && state === 'a_traiter',
        sender: { id: g.senderId, role: g.senderRole, name: shortName(sender), status, kind },
        peer: { name: g.mass ? `${g.recipients} personnes` : (peer ? shortName(peer) : '—'), role: peerRole },
        state,
      });
    }
    const pendingItems = items.filter((i) => i.state === 'a_traiter');
    return res.json({
      days,
      pending: pendingItems.length,
      strong: pendingItems.filter((i) => i.level === 'fort').length,
      total: items.length,
      imageReader: { ...require('../services/imageTextReader1812').stats, rssMb: require('../services/imageTextReader1812').rssMb() },
      items,
    });
  } catch (e) {
    logger.error('[admin/suspect-messages-1711]', e);
    return res.status(500).json({ error: e.message });
  }
});

router.post('/dismiss', requireAdmin, async (req, res) => {
  try {
    const key = String((req.body && req.body.key) || '');
    if (!KEY_RE.test(key)) return res.status(400).json({ error: 'key invalide.' });
    const Review = require('../models/SuspectMessageReview1711');
    const doc = await Review.findOneAndUpdate(
      { key },
      { $set: { reviewedAt: new Date(), reviewedBy: String(req.user?.id || ''), note: String((req.body && req.body.note) || '').slice(0, 300) } },
      { upsert: true, new: true },
    ).lean();
    logger.info(`[admin] message suspect classé sans suite ${key} par ${req.user?.id}`);
    return res.json({ ok: true, key: doc.key, reviewedAt: doc.reviewedAt });
  } catch (e) {
    logger.error('[admin/suspect-messages-1711/dismiss]', e);
    return res.status(500).json({ error: e.message });
  }
});

module.exports = router;
module.exports.massGroups2912 = massGroups; // pour les tests : la lecture « même message en masse » de la liste de l'admin
