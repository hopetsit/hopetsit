/**
 * 0112 (BOB, demande de Daniel : « dans les demandes publiées, rajoute-moi un bouton relance des
 * propriétaires pour qu'ils reviennent répondre ») — RELANCE MANUELLE depuis l'admin.
 *
 * Envoie au propriétaire l'e-mail « N gardiens ont répondu — choisissez le vôtre » (le même que la
 * relance automatique 2810 : cartes des candidats, bouton « Choisir » sans mot de passe, réponse
 * par e-mail = message au 1er candidat, langue du propriétaire).
 *
 * Garde-fous (une relance n'est jamais envoyée deux fois par erreur) :
 *   · demande ouverte, visible, non réservée, date de début pas encore passée, ≥ 1 candidature en attente ;
 *   · vrai propriétaire actif (jamais +test, équipe, sonde, compte suspendu) ;
 *   · au plus 3 relances manuelles par demande (places m1, m2, m3 du registre CandidatesReminder2810,
 *     réservées AVANT l'envoi), et au moins 48 h entre deux relances manuelles ;
 *   · aucune relance (automatique ou manuelle) dans les 24 h précédentes ;
 *   · jamais la nuit chez le propriétaire (22 h – 8 h) ;
 *   · OWNER_MANUAL_REMIND_0112=off coupe tout.
 * La simulation (dryRun) dit ce qui partirait, sans rien écrire ni envoyer.
 */
const logger = require('../utils/logger');
const { decrypt } = require('../utils/encryption');
const { TEST_EMAIL_RE } = require('../utils/testAccount2809');

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MANUAL_SLOTS = ['m1', 'm2', 'm3'];
const MIN_GAP_MANUAL = 2 * DAY;
const MIN_GAP_ANY = DAY;
const MAX_POSTS = 300;
const HARD_STAFF_EMAILS = ['dadaciao84@gmail.com', 'hopetsit@gmail.com'];
const NOT_A_PERSON_RE = /@invalid\.example$/i;

const enabled = () => String(process.env.OWNER_MANUAL_REMIND_0112 || 'on').toLowerCase() !== 'off';

const plainEmail = (stored) => {
  let e = stored;
  try { e = decrypt(stored); } catch (_) { /* illisible */ }
  return typeof e === 'string' ? e.trim().toLowerCase() : '';
};

/** Raisons lisibles par Daniel (affichées dans l'admin). */
const REASONS = {
  off: 'Relance coupée (OWNER_MANUAL_REMIND_0112=off).',
  not_found: 'Demande introuvable.',
  closed: 'Demande fermée, masquée ou déjà réservée.',
  past: 'La date de la demande est passée.',
  no_candidate: 'Aucun gardien en attente sur cette demande.',
  no_owner: 'Propriétaire introuvable.',
  test: 'Compte de test : jamais relancé.',
  staff: "Compte de l'équipe : jamais relancé.",
  inactive: 'Compte suspendu ou supprimé.',
  max_manual: 'Déjà relancé 3 fois à la main pour cette demande.',
  recent_manual: 'Déjà relancé à la main il y a moins de 48 h.',
  recent_any: 'Un e-mail de relance est déjà parti il y a moins de 24 h.',
  night: "C'est la nuit chez le propriétaire : réessaie après 8 h (son heure).",
  already: 'Relance déjà en cours.',
};

/**
 * Examine UNE demande : renvoie { ok:true, slot, candidates } si une relance manuelle peut partir, sinon { ok:false, reason }.
 */
async function check(post, now) {
  const Application = require('../models/Application');
  const Owner = require('../models/Owner');
  const Reminder = require('../models/CandidatesReminder2810');
  const r615 = require('./applicationReminder615');
  if (!post || post.postType !== 'request') return { ok: false, reason: 'not_found' };
  if (post.hidden === true || post.status === 'closed' || (post.reservedBy && post.reservedBy.bookingId)) return { ok: false, reason: 'closed' };
  if (post.startDate && String(post.dateMode || '').toLowerCase() !== 'tbd' && new Date(post.startDate).getTime() < now.getTime() - DAY) {
    return { ok: false, reason: 'past' };
  }
  const apps = await Application.find({ postId: post._id, status: 'pending' }).sort({ createdAt: 1 }).lean();
  if (!apps.length) return { ok: false, reason: 'no_candidate' };
  const owner = await Owner.findById(post.ownerId).select('email status isStaff location country').lean();
  if (!owner) return { ok: false, reason: 'no_owner' };
  const oe = plainEmail(owner.email);
  if (TEST_EMAIL_RE.test(oe) || NOT_A_PERSON_RE.test(oe)) return { ok: false, reason: 'test' };
  if (owner.isStaff === true || HARD_STAFF_EMAILS.includes(oe)) return { ok: false, reason: 'staff' };
  if (owner.status && owner.status !== 'active') return { ok: false, reason: 'inactive' };
  const rows = await Reminder.find({ postId: post._id, status: { $ne: 'failed' } }).select('slot createdAt').lean();
  const t = now.getTime();
  const manual = rows.filter((s) => MANUAL_SLOTS.includes(s.slot));
  if (manual.length >= MANUAL_SLOTS.length) return { ok: false, reason: 'max_manual' };
  if (manual.some((s) => t - new Date(s.createdAt).getTime() < MIN_GAP_MANUAL)) return { ok: false, reason: 'recent_manual' };
  if (rows.some((s) => t - new Date(s.createdAt).getTime() < MIN_GAP_ANY)) return { ok: false, reason: 'recent_any' };
  if (r615.isNight(r615.ownerTimeZone(post, owner), t)) return { ok: false, reason: 'night' };
  const slot = MANUAL_SLOTS.find((s) => !manual.some((m) => m.slot === s));
  return { ok: true, slot, apps, manualDone: manual.length };
}

/** Relance UNE demande. */
async function remindOne(postId, opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const dryRun = opts.dryRun === true;
  const out = (o) => ({ postId: String(postId), ...o, ...(o.reason ? { message: REASONS[o.reason] || o.reason } : {}) });
  if (!enabled()) return out({ sent: false, reason: 'off' });
  if (!/^[a-f0-9]{24}$/i.test(String(postId || ''))) return out({ sent: false, reason: 'not_found' });
  const Post = require('../models/Post');
  const Reminder = require('../models/CandidatesReminder2810');
  const post = await Post.findById(postId).lean();
  const c = await check(post, now);
  if (!c.ok) return out({ sent: false, reason: c.reason });
  const line = { slot: c.slot, candidates: c.apps.length, manualDone: c.manualDone };
  if (dryRun) return out({ sent: false, wouldSend: true, ...line });
  let claim;
  try {
    await Reminder.deleteOne({ postId: post._id, slot: c.slot, status: 'failed' });
    claim = await Reminder.create({ postId: post._id, slot: c.slot, ownerId: post.ownerId, candidates: c.apps.length, createdAt: now });
  } catch (e) {
    if (e && e.code === 11000) return out({ sent: false, reason: 'already' });
    throw e;
  }
  const email2610 = require('./applicationEmail2610');
  const r = await email2610.sendFor({ post, ownerId: post.ownerId, apps: c.apps, send: opts.send });
  if (r && r.sent) {
    logger.info(`[relanceManuelle0112] ${c.slot} envoyée : demande ${post._id}, ${c.apps.length} candidat(s)`);
    return out({ sent: true, ...line, manualDone: c.manualDone + 1 });
  }
  await Reminder.updateOne({ _id: claim._id }, { $set: { status: 'failed', error: String((r && r.reason) || 'not_sent').slice(0, 300) } });
  return out({ sent: false, reason: `not_sent:${(r && r.reason) || '?'}`, message: "L'e-mail n'a pas pu partir (adresse refusée ou désinscrite)." });
}

/** Relance TOUTES les demandes qui peuvent l'être (bouton « Relancer tous »). */
async function remindAll(opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const dryRun = opts.dryRun === true;
  const report = { enabled: enabled(), dryRun, examined: 0, sent: [], wouldSend: [], skipped: {} };
  if (!enabled()) return report;
  const Post = require('../models/Post');
  const posts = await Post.find({ postType: 'request', hidden: { $ne: true }, status: { $ne: 'closed' }, 'reservedBy.bookingId': null })
    .sort({ createdAt: -1 }).limit(MAX_POSTS).select('_id').lean();
  for (const p of posts) {
    report.examined += 1;
    try {
      // eslint-disable-next-line no-await-in-loop
      const r = await remindOne(p._id, { now, dryRun, send: opts.send });
      if (r.sent) report.sent.push({ postId: r.postId, slot: r.slot, candidates: r.candidates });
      else if (r.wouldSend) report.wouldSend.push({ postId: r.postId, slot: r.slot, candidates: r.candidates });
      else report.skipped[r.reason] = (report.skipped[r.reason] || 0) + 1;
    } catch (e) {
      report.skipped.error = (report.skipped.error || 0) + 1;
      logger.warn(`[relanceManuelle0112] demande ${p._id} : ${e && e.message ? e.message : e}`);
    }
  }
  return report;
}

/** État par demande pour l'admin : relances manuelles faites et date de la dernière. */
async function statusFor(postIds) {
  const Reminder = require('../models/CandidatesReminder2810');
  const ids = (postIds || []).filter((x) => /^[a-f0-9]{24}$/i.test(String(x)));
  if (!ids.length) return {};
  const rows = await Reminder.find({ postId: { $in: ids }, status: { $ne: 'failed' } }).select('postId slot createdAt').lean();
  const out = {};
  for (const r of rows) {
    const k = String(r.postId);
    out[k] = out[k] || { manual: 0, lastManualAt: null, lastAnyAt: null };
    const at = new Date(r.createdAt).toISOString();
    if (!out[k].lastAnyAt || at > out[k].lastAnyAt) out[k].lastAnyAt = at;
    if (MANUAL_SLOTS.includes(r.slot)) {
      out[k].manual += 1;
      if (!out[k].lastManualAt || at > out[k].lastManualAt) out[k].lastManualAt = at;
    }
  }
  return out;
}

module.exports = { enabled, remindOne, remindAll, statusFor, REASONS, MANUAL_SLOTS };
