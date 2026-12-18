/**
 * 663 (PAM, 12/12/2026 — lot ACCUEIL) — « N gardiens t'ont écrit ».
 *
 * Daniel a validé le 12/12 une carte en haut de l'accueil du propriétaire : en décembre, 50 conversations sur
 * 90 actives portent au moins un message d'un gardien que le propriétaire n'a jamais lu.
 *
 *   GET /api/v1/home663/unread
 *     → les PERSONNES qui m'ont écrit et que je n'ai pas lues, vues par personne (mes 3 profils, règle du 31/10).
 *     ← { on: true, items: [{ conversationId, otherId, otherRole: 'sitter'|'walker'|'owner',
 *                             mySide: 'owner'|'provider', name, avatar, unread, lastAt }] }
 *       · `mySide: 'owner'`    : un gardien ou un promeneur m'a écrit (accueil propriétaire) ;
 *       · `mySide: 'provider'` : un propriétaire m'a écrit (accueil gardien / promeneur) ;
 *       · triés du plus récent au plus ancien ; une personne n'apparaît qu'une fois.
 *
 * Pourquoi une route (et pas /conversations/list, qui donne déjà un compteur de non-lus) : ce compteur compte
 * AUSSI les messages automatiques (« Paiement confirmé », proposition de prix…). « Paul t'a écrit » serait faux
 * quand seul un message automatique attend. Ici on ne garde que les fils où il reste au moins un message ÉCRIT
 * par l'autre personne (`senderRole` owner / sitter / walker, jamais `system`), non lu (`readAt` vide), plus
 * récent que ma dernière lecture, dans un fil dont mon compteur de non-lus est encore au-dessus de zéro
 * (dès que j'ouvre le fil, le compteur retombe à zéro : la carte disparaît).
 *
 * Lecture seule : aucune écriture, aucune notification. Fils entre amis (friendChat) exclus : ce ne sont pas
 * des échanges propriétaire ↔ prestataire. Nom public seulement (prénom + initiale), jamais d'e-mail.
 *
 * Coupe-circuit : HOME_UNREAD_663=off → { on: false, items: [] } (l'app n'affiche alors aucune carte).
 */
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();
const SCAN = 200; // fils non lus regardés au plus
const MAX_ITEMS = 30;
const HUMAN = ['owner', 'sitter', 'walker'];

const enabled663 = () => String(process.env.HOME_UNREAD_663 || '').trim().toLowerCase() !== 'off';
const idOf = (v) => (v ? String(v._id || v.id || v) : '');
const avatarUrl = (a) => (a && (typeof a === 'object' ? a.url : a)) || '';
const oid = (s) => (mongoose.Types.ObjectId.isValid(String(s)) ? new mongoose.Types.ObjectId(String(s)) : null);

/**
 * Fil → mon côté, l'autre personne, mon compteur et ma dernière lecture. null si le fil n'est pas à moi, s'il est
 * avec moi-même (mes autres profils) ou si rien ne m'y attend. Pure.
 */
function sideOfThread663(conv, mine) {
  if (!conv || conv.friendChat === true) return null;
  const ownerId = idOf(conv.ownerId);
  const sitterId = idOf(conv.sitterId);
  const walkerId = idOf(conv.walkerId);
  const providerId = sitterId || walkerId;
  const providerRole = sitterId ? 'sitter' : (walkerId ? 'walker' : null);
  if (!ownerId || !providerId) return null;
  const iAmOwner = mine.has(ownerId);
  const iAmProvider = mine.has(providerId);
  if (iAmOwner && iAmProvider) return null; // conversation avec moi-même
  if (iAmOwner) {
    if (!(Number(conv.ownerUnreadCount || 0) > 0)) return null;
    return {
      mySide: 'owner', otherId: providerId, otherRole: providerRole, otherModel: sitterId ? 'Sitter' : 'Walker',
      unread: Number(conv.ownerUnreadCount || 0), since: conv.ownerLastReadAt || null, senderRoles: ['sitter', 'walker'],
    };
  }
  if (iAmProvider) {
    if (!(Number(conv.sitterUnreadCount || 0) > 0)) return null;
    return {
      mySide: 'provider', otherId: ownerId, otherRole: 'owner', otherModel: 'Owner',
      unread: Number(conv.sitterUnreadCount || 0), since: conv.sitterLastReadAt || null, senderRoles: ['owner'],
    };
  }
  return null;
}

/**
 * Les personnes qui ont écrit à [selfIds] sans être lues.
 * @param {Set<string>|string[]} selfIds  mes ids (mes 3 profils)
 * @returns {Promise<Array>} items triés du plus récent au plus ancien
 */
async function unreadWriters663(selfIds) {
  const mine = selfIds instanceof Set ? selfIds : new Set((selfIds || []).map(String));
  const myOids = [...mine].map(oid).filter(Boolean);
  if (!myOids.length) return [];
  const Conversation = require('../models/Conversation');
  const Message = require('../models/Message');
  const inMine = { $in: myOids };
  const convs = await Conversation.find({
    mergedInto: null,
    friendChat: { $ne: true },
    clearedFor: { $nin: myOids },
    $or: [
      { ownerId: inMine, ownerUnreadCount: { $gt: 0 } },
      { sitterId: inMine, sitterUnreadCount: { $gt: 0 } },
      { walkerId: inMine, sitterUnreadCount: { $gt: 0 } },
    ],
  })
    .select('_id ownerId sitterId walkerId friendChat ownerUnreadCount sitterUnreadCount ownerLastReadAt sitterLastReadAt lastMessageAt')
    .sort({ lastMessageAt: -1 })
    .limit(SCAN)
    .lean();
  const threads = [];
  for (const c of convs) {
    const s = sideOfThread663(c, mine);
    if (s && !(require('../utils/robot1912').isRobotId(s.otherId) && ![...mine].some(require('../utils/robot1912').isRobotId))) threads.push({ conv: c, ...s });
  }
  if (!threads.length) return [];

  // UNE lecture des messages pour tous les fils : écrits par l'autre personne, non lus, non supprimés.
  const rows = await Message.aggregate([
    {
      $match: {
        conversationId: { $in: threads.map((t) => t.conv._id) },
        senderRole: { $in: HUMAN },
        senderId: { $nin: myOids },
        readAt: null,
        deletedAt: null,
      },
    },
    { $project: { conversationId: 1, senderRole: 1, createdAt: 1 } },
    { $sort: { createdAt: -1 } },
    { $limit: 5000 },
  ]);
  const byConv = new Map();
  for (const m of rows) {
    const k = String(m.conversationId);
    if (!byConv.has(k)) byConv.set(k, []);
    byConv.get(k).push(m);
  }

  const picked = [];
  for (const t of threads) {
    const since = t.since ? new Date(t.since).getTime() : 0;
    const list = (byConv.get(String(t.conv._id)) || []).filter((m) => (
      t.senderRoles.includes(String(m.senderRole))
      && (!since || new Date(m.createdAt).getTime() > since)
    ));
    if (!list.length) continue; // seuls des messages automatiques attendent : personne ne « m'a écrit »
    picked.push({ ...t, written: list.length, lastAt: list[0].createdAt });
  }
  if (!picked.length) return [];

  // Nom public et photo de l'autre personne (une lecture par modèle).
  const { publicNameFields } = require('../utils/publicName2809');
  const sel = 'name firstName lastName avatar profilePicture';
  const docs = new Map();
  for (const model of ['Owner', 'Sitter', 'Walker']) {
    const ids = [...new Set(picked.filter((p) => p.otherModel === model).map((p) => p.otherId))].map(oid).filter(Boolean);
    if (!ids.length) continue;
    // eslint-disable-next-line global-require, import/no-dynamic-require
    const M = require(`../models/${model}`);
    // eslint-disable-next-line no-await-in-loop
    const found = await M.find({ _id: { $in: ids } }).select(sel).lean();
    for (const d of found) docs.set(`${model}:${String(d._id)}`, d);
  }

  picked.sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime());
  const seen = new Set();
  const out = [];
  for (const p of picked) {
    const d = docs.get(`${p.otherModel}:${p.otherId}`);
    if (!d) continue; // compte supprimé : le fil n'est plus listé nulle part
    const key = `${p.mySide}:${p.otherRole}:${p.otherId}`;
    if (seen.has(key)) continue; // une personne = une ligne (le fil le plus récent)
    seen.add(key);
    out.push({
      conversationId: String(p.conv._id),
      otherId: p.otherId,
      otherRole: p.otherRole,
      mySide: p.mySide,
      name: publicNameFields(d).name || '',
      avatar: avatarUrl(d.avatar) || avatarUrl(d.profilePicture),
      unread: p.written,
      lastAt: p.lastAt ? new Date(p.lastAt).toISOString() : null,
    });
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

router.get('/unread', requireAuth, async (req, res) => {
  try {
    if (!enabled663()) return res.json({ on: false, items: [] });
    const { selfIdSet } = require('../utils/identityGroup');
    let mine = new Set();
    try { mine = await selfIdSet(req); } catch (_) { mine = new Set(); }
    if (!mine.size && req.user && req.user.id) mine = new Set([String(req.user.id)]);
    const items = await unreadWriters663(mine);
    return res.json({ on: true, items });
  } catch (e) {
    logger.error(`[home663/unread] ${e && e.message ? e.message : e}`);
    return res.status(500).json({ error: 'Unable to load unread messages.' });
  }
});

router.unreadWriters663 = unreadWriters663;
router.sideOfThread663 = sideOfThread663;
router.enabled663 = enabled663;
module.exports = router;
