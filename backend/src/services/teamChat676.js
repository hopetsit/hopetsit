'use strict';

/**
 * 01/01/2027 (NEO, build 676, point 36, ordre de Daniel) — LA CONVERSATION « HoPetSit » : un fil privé entre une personne et
 * l'équipe. Contrat : ~/hopetsit-social/build_676/contrat_equipe.md. Essais : tests/teamChat676.test.js.
 *
 * À part exprès : ses propres collections et ses propres routes. Rien ne passe par les conversations entre membres (verrou
 * « payer d'abord », fusion, anti-spam, blocages), et une app déjà installée ne le voit pas.
 *   · la personne ne donne jamais d'identifiant de fil : elle ne peut demander que LE SIEN ;
 *   · `from` est posé ici, selon la fonction appelée ; `fromTeam` n'est appelée que par routes/adminTeamChat676 ;
 *   · une personne en pause de messages peut écrire ici : c'est là qu'elle s'explique ;
 *   · aucun texte de message dans les journaux du serveur.
 * Interrupteurs (éteints par défaut, allumés par `on`) : TEAM_CHAT_676 (le fil existe), TEAM_CHAT_START_676 (la personne peut
 * écrire la première).
 */
const crypto = require('crypto');
const mongoose = require('mongoose');
const logger = require('../utils/logger');
const Thread = require('../models/TeamThread676');
const Message = require('../models/TeamMessage676');
const { identityIds } = require('../utils/conversationIdentity599');

const isOn = (k) => String(process.env[k] || '').trim().toLowerCase() === 'on';
const on = () => isOn('TEAM_CHAT_676');
const canStart = () => isOn('TEAM_CHAT_START_676');
const TYPE = 'admin_private_2712'; // connu et traduit dans toutes les apps en vente
const MAX_USER = 1000;
const MAX_TEAM = 600; // le texte voyage dans la notification du téléphone
const PER_HOUR = 10;
const PAGE_USER = 100;
const PAGE_ADMIN = 200;
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const M = (role) => require(`../models/${MODEL[role]}`);
const isId = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);
const fail = (status, error, code = '', extra = {}) => Object.assign(new Error(error), { status, code, extra });
const plain = (v) => { try { return require('../utils/encryption').decrypt(v) || String(v || ''); } catch (_) { return String(v || ''); } };
const preview = (t) => t.replace(/\s+/g, ' ').slice(0, 200);

// Espaces et signes invisibles : un message fait seulement de cela est vide. Ailleurs on les garde (ils assemblent des émojis).
const INVISIBLE = /[\s\p{Cf}\u034f\u115f\u1160\u2800\u3164\uffa0\ufe00-\ufe0f]/gu;
const cleanText = (text) => {
  if (typeof text !== 'string') return '';
  const t = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim(); // eslint-disable-line no-control-regex
  return t.replace(INVISIBLE, '') ? t : '';
};
const cleanKey = (key) => (typeof key === 'string' && /^[\w-]{8,80}$/.test(key) ? key : '');
/** L'identifiant vient de la clé : le même envoi, répété, ne crée jamais un deuxième message. */
const messageIdFor = (threadId, from, key) => new mongoose.Types.ObjectId(
  crypto.createHash('sha1').update(`team676:${threadId}:${from}:${key}`).digest('hex').slice(0, 24));

const shown = (m) => ({ id: String(m._id), from: m.from, text: m.text, createdAt: new Date(m.createdAt).toISOString() });
const shownAdmin = (m) => ({ ...shown(m), role: m.role || '', emailed: m.emailed === true });

/** Les fils d'une personne (un seul en temps normal ; deux si deux profils ne se sont rejoints qu'après coup). */
const threadsOf = (ids) => Thread.find({ anchorId: { $in: [...ids] } }).sort({ createdAt: 1 }).lean();

const open = async (ids, role, userId) => {
  const [first] = await threadsOf(ids);
  if (first) return first;
  // Le plus petit identifiant : deux appareils qui créent le fil au même instant visent la même ligne.
  const anchorId = [...ids].sort()[0];
  try {
    return (await Thread.create({ anchorId, lastRole: role, lastUserId: userId })).toObject();
  } catch (e) {
    if (e && e.code === 11000) return Thread.findOne({ anchorId }).lean();
    throw e;
  }
};

const page = async (threadIds, before, size) => {
  const q = { threadId: { $in: threadIds } };
  if (isId(before)) {
    const b = await Message.findOne({ _id: before, threadId: { $in: threadIds } }).select('createdAt').lean();
    if (b) q.$or = [{ createdAt: { $lt: b.createdAt } }, { createdAt: b.createdAt, _id: { $lt: b._id } }];
  }
  const rows = await Message.find(q).sort({ createdAt: -1, _id: -1 }).limit(size + 1).lean();
  return { hasMore: rows.length > size, rows: rows.slice(0, size).reverse() };
};

const live = (ids, event, payload) => {
  try { require('../sockets/emitter').emitToUsersAllRoles([...ids], event, payload); } catch (e) { logger.warn(`[teamChat676] direct : ${e.message}`); }
};

const unreadOf = (threads) => threads.reduce((n, t) => n + (t.unreadUser || 0), 0);
const writable = (threads) => canStart() || threads.some((t) => t.hasTeam);

// ── La personne ──────────────────────────────────────────────────────────────────────────────────────────────────

async function mine({ userId, before = '', summary = false }) {
  if (!on()) return { enabled: false };
  const threads = await threadsOf(await identityIds(userId));
  const last = threads.filter((t) => t.lastAt).sort((a, b) => b.lastAt - a.lastAt)[0] || null;
  const out = {
    enabled: true, canWrite: writable(threads), hasMessages: !!last, unread: unreadOf(threads),
    lastFrom: last ? last.lastFrom : null, lastText: last ? last.lastText : null, lastAt: last ? last.lastAt.toISOString() : null,
    maxLength: MAX_USER,
  };
  if (summary) return out;
  const p = threads.length ? await page(threads.map((t) => t._id), before, PAGE_USER) : { hasMore: false, rows: [] };
  return { ...out, hasMore: p.hasMore, messages: p.rows.map(shown) };
}

/**
 * Limite par heure : compter ET prendre la place en une seule écriture (deux envois simultanés ne peuvent pas voir le même
 * compte). Le même message, réessayé, garde sa place.
 */
async function takeSlot(threadId, k) {
  const now = new Date();
  const since = new Date(now.getTime() - 3600e3);
  const recent = { $filter: { input: { $ifNull: ['$sent', []] }, cond: { $gt: ['$$this.at', since] } } };
  const r = await Thread.updateOne(
    { _id: threadId, 'sent.k': { $ne: k }, $expr: { $lt: [{ $size: recent }, PER_HOUR] } },
    [{ $set: { sent: { $concatArrays: [recent, [{ k, at: now }]] } } }],
  );
  if (r.modifiedCount) return;
  const t = await Thread.findById(threadId).select('sent').lean();
  const mine = ((t && t.sent) || []).filter((x) => x.at > since).sort((a, b) => a.at - b.at);
  if (mine.some((x) => x.k === k)) return;
  const first = mine[Math.max(0, mine.length - PER_HOUR)];
  throw fail(429, 'Too many messages. Please try again later.', 'TEAM_CHAT_LIMIT', { retryAfter: first ? Math.max(1, Math.ceil((first.at - since) / 1000)) : 60 });
}

async function fromUser({ userId, role, text, key }) {
  if (!on()) throw fail(403, 'This conversation is not available.', 'TEAM_CHAT_OFF');
  if (!MODEL[role]) throw fail(403, 'This conversation is not available.', 'TEAM_CHAT_CANNOT_WRITE');
  const clean = cleanText(text);
  if (!clean) throw fail(400, 'Message is empty.', 'TEAM_CHAT_EMPTY');
  if (clean.length > MAX_USER) throw fail(400, `Message is too long (${MAX_USER} characters at most).`, 'TEAM_CHAT_TOO_LONG');
  const k = cleanKey(key);
  if (!k) throw fail(400, 'Missing or invalid key.', 'TEAM_CHAT_KEY');
  const ids = await identityIds(userId);
  const threads = await threadsOf(ids);
  if (!writable(threads)) throw fail(403, 'You can reply here once the HoPetSit team has written to you.', 'TEAM_CHAT_CANNOT_WRITE');
  const again = threads.length ? await Message.findOne({ _id: { $in: threads.map((t) => messageIdFor(t._id, 'user', k)) } }).lean() : null;
  if (again) return { message: shown(again), duplicate: true };
  const thread = threads[0] || await open(ids, role, userId);
  await takeSlot(thread._id, String(messageIdFor(thread._id, 'user', k)));
  let m;
  try {
    m = await Message.create({ _id: messageIdFor(thread._id, 'user', k), threadId: thread._id, from: 'user', text: clean, role, profileId: userId });
  } catch (e) {
    if (e && e.code === 11000) return { message: shown(await Message.findById(messageIdFor(thread._id, 'user', k)).lean()), duplicate: true };
    throw e;
  }
  const was = await Thread.findOneAndUpdate({ _id: thread._id }, {
    $set: { lastFrom: 'user', lastText: preview(clean), lastAt: m.createdAt, lastRole: role, lastUserId: userId, done: false },
    $inc: { unreadTeam: 1 },
  }).lean(); // l'état d'AVANT : premier non-lu → un e-mail à l'équipe, pas un par message
  live(ids, 'team:message', { message: shown(m), unread: unreadOf(threads), canWrite: true });
  if (!was || !was.unreadTeam) tellTeam({ thread, role, userId, text: clean }).catch((e) => logger.warn(`[teamChat676] e-mail à l'équipe : ${e.message}`));
  return { message: shown(m), duplicate: false };
}

async function readByUser({ userId, role }) {
  if (!on()) return { ok: true, unread: 0 };
  const ids = await identityIds(userId);
  const r = await Thread.updateMany({ anchorId: { $in: [...ids] }, unreadUser: { $gt: 0 } }, { $set: { unreadUser: 0 } });
  if (r.modifiedCount) live(ids, 'team:read', { at: new Date().toISOString() });
  try { // ce qui est lu ici ne reste pas « à lire » dans la cloche
    const Notification = require('../models/Notification');
    const list = await Notification.find({ recipientId: { $in: [...ids] }, type: TYPE, 'data.teamChat': '1', readAt: null }).select('_id').lean();
    if (list.length) {
      await Notification.updateMany({ _id: { $in: list.map((n) => n._id) } }, { $set: { readAt: new Date() } });
      await require('../utils/notifPerson610').syncPerson('notification.read', { role, userId, ids: list.map((n) => String(n._id)) });
    }
  } catch (e) { logger.warn(`[teamChat676] cloche : ${e.message}`); }
  return { ok: true, unread: 0 };
}

async function tellTeam({ thread, role, userId, text }) {
  if (process.env.NODE_ENV === 'test' && process.env.TEAM_CHAT_MAIL_IN_TEST !== '1') return;
  if (require('../utils/robot1912').isRobotId(String(userId))) return;
  const doc = await M(role).findById(userId).select('name').lean();
  const first = plain(doc && doc.name).trim().split(/\s+/)[0] || 'Une personne';
  const who = `${first} (${{ owner: 'propriétaire', sitter: 'gardien', walker: 'promeneur' }[role]})`;
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const link = 'https://hopetsit-backend.onrender.com/admin#equipe';
  const lines = [`${who} a écrit à l'équipe HoPetSit.`, `« ${preview(text)} »`];
  await require('./emailService').sendEmail(String(process.env.PAYMENT_ALERT_EMAIL || 'contact@hopetsit.com').trim(),
    `💬 Message à l'équipe : ${first}`, [...lines, `Répondre : ${link}`].join('\n\n'),
    `${lines.map((l) => `<p style="font-size:16px;line-height:1.5">${esc(l)}</p>`).join('')}<p><a href="${link}" style="font-size:16px">Répondre dans l'admin</a></p>`);
  logger.info(`[teamChat676] équipe prévenue, fil ${thread._id}`);
}

// ── L'équipe (routes/adminTeamChat676 seulement) ─────────────────────────────────────────────────────────────────

const SELECT = 'name email isStaff status';
/** Les profils vivants de la personne : [{ role, doc }]. */
const profilesOf = async (ids) => (await Promise.all(Object.keys(MODEL).map(async (role) =>
  (await M(role).find({ _id: { $in: [...ids] } }).select(SELECT).lean()).map((doc) => ({ role, doc }))))).flat();
const active = (p) => !p.doc.status || p.doc.status === 'active';
const stateOf = (t) => (t.done ? 'done' : (t.lastFrom === 'user' ? 'to_answer' : 'answered'));

const row = (t, profiles) => {
  const p = profiles.find((x) => x.role === t.lastRole && String(x.doc._id) === String(t.lastUserId)) || profiles[0] || null;
  return {
    threadId: String(t._id),
    name: p ? plain(p.doc.name).trim().slice(0, 120) : '',
    role: p ? p.role : t.lastRole,
    roles: [...new Set(profiles.map((x) => x.role))],
    userId: p ? String(p.doc._id) : String(t.lastUserId),
    blocked: profiles.length > 0 && !profiles.some(active),
    test: profiles.some((x) => require('../utils/userCounts').isInternalDoc(x.doc, plain(x.doc.email))),
    gone: !profiles.length,
    state: stateOf(t), unread: t.unreadTeam || 0, lastFrom: t.lastFrom, lastText: t.lastText || '',
    lastAt: t.lastAt ? t.lastAt.toISOString() : null,
  };
};
const rowOf = async (t) => row(t, await profilesOf(await identityIds(t.anchorId)));

async function list({ filter = 'a_repondre', limit = PAGE_ADMIN } = {}) {
  const max = Math.min(Math.max(Number(limit) || PAGE_ADMIN, 1), 500);
  const waiting = { lastFrom: 'user', done: false };
  const [asks, others] = await Promise.all([
    Thread.find(waiting).sort({ lastAt: -1 }).limit(500).lean(),
    filter === 'tous' ? Thread.find({ lastAt: { $ne: null }, $nor: [waiting] }).sort({ lastAt: -1 }).limit(max).lean() : [],
  ]);
  const rows = [];
  for (const t of [...asks, ...others]) rows.push(await rowOf(t)); // eslint-disable-line no-await-in-loop
  const rank = (r) => (r.unread ? 0 : (r.state === 'to_answer' ? 1 : 2));
  rows.sort((a, b) => rank(a) - rank(b) || String(b.lastAt).localeCompare(String(a.lastAt)));
  return { enabled: on(), startEnabled: canStart(), toAnswer: rows.filter((r) => r.state === 'to_answer' && !r.test && !r.gone).length, items: rows.slice(0, max) };
}

const threadById = async (id) => {
  const t = isId(id) ? await Thread.findById(id).lean() : null;
  if (!t) throw fail(404, 'Conversation introuvable.');
  return t;
};

async function one({ threadId, before = '' }) {
  const t = await threadById(threadId);
  const p = await page([t._id], before, PAGE_ADMIN);
  return { enabled: on(), thread: await rowOf(t), hasMore: p.hasMore, messages: p.rows.map(shownAdmin) };
}
async function readByTeam({ threadId }) {
  const t = await threadById(threadId);
  await Thread.updateOne({ _id: t._id }, { $set: { unreadTeam: 0 } });
  return { ok: true };
}
async function done({ threadId }) {
  const t = await threadById(threadId);
  await Thread.updateOne({ _id: t._id }, { $set: { unreadTeam: 0, done: true } });
  return { ok: true, state: 'done' };
}

/** L'équipe écrit : dans un fil (`threadId`) ou à une personne (`role`, `userId`). */
async function fromTeam({ threadId, role, userId, text, key, withEmail, adminId }, deps = {}) {
  if (!on()) throw fail(409, 'La conversation HoPetSit est éteinte.', 'TEAM_CHAT_OFF');
  const clean = cleanText(text);
  if (!clean) throw fail(400, 'Message vide.');
  if (clean.length > MAX_TEAM) throw fail(400, `Message trop long (${MAX_TEAM} caractères au plus).`);
  const k = cleanKey(key);
  if (!k) throw fail(400, "Clé d'envoi manquante.");
  let t = null; let want;
  if (threadId !== undefined) {
    t = await threadById(threadId);
    want = { role: t.lastRole, id: String(t.lastUserId) };
  } else {
    if (typeof role !== 'string' || !Object.hasOwn(MODEL, role) || !isId(userId)) throw fail(400, 'Personne invalide.');
    if (!(await M(role).exists({ _id: userId }))) throw fail(404, 'Personne introuvable.');
    want = { role, id: userId };
  }
  const ids = await identityIds(t ? t.anchorId : want.id);
  const open676 = (await profilesOf(ids)).filter(active);
  // Le profil voulu s'il est en règle, sinon un autre de la même personne ; aucun : elle ne lirait pas.
  const target = open676.find((p) => p.role === want.role && String(p.doc._id) === want.id) || open676[0];
  if (!target) throw fail(409, 'Ce compte est bloqué, suspendu ou effacé : la personne ne lirait pas ce message.', 'ACCOUNT_CLOSED');
  const to = { role: target.role, userId: String(target.doc._id) };
  if (!t) t = await open(ids, to.role, to.userId);
  const mail = withEmail === true;
  let m;
  try {
    m = await Message.create({ _id: messageIdFor(t._id, 'team', k), threadId: t._id, from: 'team', text: clean, role: to.role, profileId: to.userId, adminId: String(adminId || '').slice(0, 40), emailed: mail });
  } catch (e) {
    if (e && e.code === 11000) return { created: false, threadId: String(t._id) };
    throw e;
  }
  await Thread.updateOne({ _id: t._id }, {
    $set: { lastFrom: 'team', lastText: preview(clean), lastAt: m.createdAt, lastRole: to.role, lastUserId: to.userId, hasTeam: true, unreadTeam: 0, done: false },
    $inc: { unreadUser: 1 },
  });
  live(ids, 'team:message', { message: shown(m), unread: unreadOf(await threadsOf(ids)), canWrite: true });
  let r = null; let push = 'failed';
  try {
    r = await (deps.send || require('./notificationSender').sendNotification)({
      userId: to.userId, role: to.role, type: TYPE, data: { text: clean, teamChat: '1' }, channels: mail ? null : { email: false },
    });
    push = String((r && r.push) || 'none');
  } catch (e) { logger.warn(`[teamChat676] alerte : ${e.message}`); } // le message EST dans le fil
  return { created: true, threadId: String(t._id), message: shownAdmin(m), push, bell: !!(r && r.bell), email: mail ? String((r && r.email) || 'none') : 'not_asked' };
}

/**
 * Un profil vient d'être effacé. La personne en garde un autre : le fil lui reste. C'était le dernier : le fil et ses messages
 * partent avec lui. `role` : un ancien compte peut avoir deux profils au MÊME identifiant, on n'efface que celui de ce rôle. À appeler AVANT l'effacement du profil (il faut encore savoir qui est qui). Même interrupteur éteint.
 */
async function forgetProfile(userId, role) {
  const gone = String(userId);
  const t = await Thread.findOne({ anchorId: gone }).lean();
  if (!t) return 0;
  const left = (await profilesOf(await identityIds(gone))).filter((p) => !(String(p.doc._id) === gone && (!role || p.role === role)));
  if (left.length) {
    const next = left[0];
    try {
      await Thread.updateOne({ _id: t._id }, { $set: { anchorId: next.doc._id, lastRole: next.role, lastUserId: next.doc._id } });
      return 0;
    } catch (e) { if (!e || e.code !== 11000) throw e; } // cet autre profil a déjà son fil : celui-ci part
  }
  await Message.deleteMany({ threadId: t._id });
  await Thread.deleteOne({ _id: t._id });
  return 1;
}

module.exports = { on, canStart, mine, fromUser, readByUser, list, one, readByTeam, done, fromTeam, forgetProfile, TYPE, MAX_USER, MAX_TEAM, PER_HOUR };
