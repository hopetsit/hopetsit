'use strict';

/**
 * 29/12/2026 (BOB, ordre écrit de Daniel : « fais-le après ») — LES DEMANDES D'UN COMPTE BLOQUÉ SONT MASQUÉES TOUTES SEULES.
 *
 * Constat du jour : deux faux propriétaires bloqués dans l'admin, leur demande restait en ligne. Des gardiens pouvaient
 * encore y postuler, à quelqu'un qui ne peut plus ni lire ni répondre ; il fallait la masquer à la main, une par une.
 *
 * La règle lit l'ÉTAT du profil propriétaire en base (elle ne suppose rien de l'action qui vient d'avoir lieu), donc
 * elle vaut pour « Suspendre », « Bannir », « Bloquer », le blocage automatique, « Réactiver » et « Débloquer » :
 *   · profil propriétaire `suspended` ou `banned` → ses publications encore en ligne (ni masquées, ni terminées)
 *     passent `hidden: true`, comme POST /admin/posts/:id/ban, avec une marque (`blockedHidden2912At`, `bannedBy`) ;
 *   · profil propriétaire `active` → SEULES les publications qui portent cette marque reviennent en ligne.
 * Une publication masquée à la main par la modération, avant ou après, ne revient jamais toute seule : les routes
 * /admin/posts/:id/ban et /unban effacent la marque (la décision de l'admin passe devant).
 *
 * Jamais touché :
 *   · une demande qui attend l'app (`hidden` + `hiddenWhy2712: 'app'`) : elle est déjà hors ligne ;
 *   · une demande terminée (`status: 'closed'`) ;
 *   · une demande dont la réservation est PAYÉE et encore en cours : rien ne bouge autour d'un service payé (elle
 *     est déjà absente des listes, et personne ne peut y postuler). Elle est NOTÉE (`blockedKept2912At`) et revue
 *     toutes les 10 minutes (recheckKept) : si la réservation est annulée ou finie pendant que le compte est toujours
 *     bloqué, la demande libérée est masquée à son tour (relevé du contrôle de ZOE, 29/12) ; compte débloqué → la
 *     note s'efface.
 * Une remise en ligne à la main (/admin/posts/:id/unban) d'une demande d'un compte encore bloqué tient jusqu'au
 * prochain changement de statut de ce compte : la règle la masque alors de nouveau. La revue, elle, n'y touche pas.
 * Personne n'est prévenu, ni gardiens ni propriétaire, comme pour un masquage à la main.
 * Jamais d'exception. Coupe-circuit sans republier : BLOCKED_POSTS_2912=off.
 */

const AUTO_BY = 'auto:compte-bloque-2912';
const REASON = 'Compte bloqué ou suspendu : publication retirée automatiquement.';
const BLOCKED = ['suspended', 'banned'];
/** Réservation payée dont le service n'est pas fini : on ne touche pas à sa demande. */
const BOOKING_OVER = ['completed', 'cancelled', 'refunded', 'rejected'];

const on = () => String(process.env.BLOCKED_POSTS_2912 || '').trim().toLowerCase() !== 'off';
const isBlocked = (status) => BLOCKED.includes(String(status || ''));
const note = (prev, line) => (`${String(prev || '')}\n${new Date().toISOString().slice(0, 16)} ${line}`).trim().slice(-1000);
const log = (level, msg) => { try { require('./logger')[level](msg); } catch (_) { /* rien */ } };

/** Filtre des publications « encore en ligne » d'un propriétaire. */
const onlineFilter = (ownerId) => ({ ownerId, hidden: { $ne: true }, status: { $ne: 'closed' } });
/** Filtre des publications masquées par CETTE règle (et pas reprises à la main depuis). */
const markedFilter = (ownerId) => ({ ownerId, hidden: true, bannedBy: AUTO_BY, blockedHidden2912At: { $ne: null } });

/** Parmi ces publications, celles dont la réservation est payée et encore en cours (identifiants en texte). */
async function paidInProgress(posts) {
  const byBooking = new Map();
  for (const p of posts) {
    const b = p && p.reservedBy && p.reservedBy.bookingId;
    if (b) byBooking.set(String(b), String(p._id));
  }
  const kept = new Set();
  if (!byBooking.size) return kept;
  const Booking = require('../models/Booking');
  const rows = await Booking.find({ _id: { $in: [...byBooking.keys()] }, paymentStatus: 'paid', status: { $nin: BOOKING_OVER } })
    .select('_id').lean();
  for (const r of rows) kept.add(byBooking.get(String(r._id)));
  return kept;
}

/**
 * Masque les publications en ligne d'UN propriétaire bloqué. Rend { hidden: [ids], kept: [ids] }.
 * `onlyNoted` (la revue) : seulement les demandes NOTÉES « laissées en ligne », et la note est exigée encore au moment
 * d'écrire. Sans cela (contrôle de ZOE, 29/12) la revue re-masquait une demande remise en ligne à la main par l'admin,
 * et un déblocage tombé pendant la revue laissait masquées les demandes d'un compte redevenu actif (le déblocage
 * efface les notes : la revue n'a alors plus rien à écrire).
 */
async function hideOwner(ownerId, { onlyNoted = false } = {}) {
  const Post = require('../models/Post');
  const notedOnly = onlyNoted ? { blockedKept2912At: { $ne: null } } : {};
  const posts = await Post.find({ ...onlineFilter(ownerId), ...notedOnly }).select('_id moderationNote reservedBy').lean();
  const kept = await paidInProgress(posts);
  const out = { hidden: [], kept: [...kept] };
  for (const p of posts) {
    const now = new Date();
    if (kept.has(String(p._id))) {
      // Laissée en ligne (réservation payée en cours) : notée une fois, pour être revue par recheckKept.
      // eslint-disable-next-line no-await-in-loop
      await Post.updateOne({ _id: p._id, blockedKept2912At: { $in: [null] } }, { $set: { blockedKept2912At: now } });
      continue;
    }
    // eslint-disable-next-line no-await-in-loop
    const r = await Post.updateOne(
      { _id: p._id, hidden: { $ne: true }, ...notedOnly },
      {
        $set: {
          hidden: true,
          hiddenWhy2712: '', // jamais remise en ligne par l'ouverture de l'app (utils/appOnly2712)
          bannedAt: now,
          bannedBy: AUTO_BY,
          bannedReason: REASON,
          blockedHidden2912At: now,
          blockedKept2912At: null,
          moderationNote: note(p.moderationNote, 'masquée : compte bloqué ou suspendu (automatique)'),
        },
      },
    );
    if (r.modifiedCount) out.hidden.push(String(p._id));
  }
  return out;
}

/** Remet en ligne les publications qu'on avait masquées pour ce propriétaire, et seulement celles-là. */
async function restoreOwner(ownerId) {
  const Post = require('../models/Post');
  const posts = await Post.find(markedFilter(ownerId)).select('_id moderationNote').lean();
  const restored = [];
  for (const p of posts) {
    // eslint-disable-next-line no-await-in-loop
    const r = await Post.updateOne(
      { _id: p._id, ...markedFilter(ownerId) },
      {
        $set: {
          hidden: false,
          bannedAt: null,
          bannedBy: '',
          bannedReason: '',
          blockedHidden2912At: null,
          moderationNote: note(p.moderationNote, 'remise en ligne : compte débloqué (automatique)'),
        },
      },
    );
    if (r.modifiedCount) restored.push(String(p._id));
  }
  return restored;
}

/**
 * À appeler après tout changement de statut d'un profil (rôle + identifiant du profil touché).
 * Lit l'état de chaque profil PROPRIÉTAIRE de la personne et aligne ses publications.
 * Rend { ok, hidden: [ids], restored: [ids], kept: [ids], skipped }.
 */
async function sync(role, id) {
  const out = { ok: true, hidden: [], restored: [], kept: [], skipped: '' };
  try {
    if (!on()) return { ...out, skipped: 'off' };
    try { require('./identityGroup').invalidateIdentityGroup(String(id)); } catch (_) { /* pas de mémoire à vider */ }
    const profiles = await require('./userBlock590').personProfiles(role, id);
    const ownerIds = [...new Set(profiles.filter((p) => p.role === 'owner').map((p) => String(p.id)))];
    if (!ownerIds.length) return { ...out, skipped: 'no_owner' };
    const owners = await require('../models/Owner').find({ _id: { $in: ownerIds } }).select('status').lean();
    for (const o of owners) {
      if (isBlocked(o.status)) {
        // eslint-disable-next-line no-await-in-loop
        const r = await hideOwner(o._id);
        out.hidden.push(...r.hidden); out.kept.push(...r.kept);
      } else if (String(o.status || 'active') === 'active') {
        // Les notes « laissée en ligne » s'effacent D'ABORD : une revue en cours au même instant n'a plus rien à masquer.
        // eslint-disable-next-line no-await-in-loop
        await require('../models/Post').updateMany({ ownerId: o._id, blockedKept2912At: { $ne: null } }, { $set: { blockedKept2912At: null } });
        // eslint-disable-next-line no-await-in-loop
        out.restored.push(...(await restoreOwner(o._id)));
      }
    }
    if (out.hidden.length || out.restored.length || out.kept.length) {
      log('info', `[admin] publications d'un compte ${role} ${id} : ${out.hidden.length} masquée(s), ${out.restored.length} remise(s) en ligne, ${out.kept.length} laissée(s) (réservation payée en cours)`);
    }
    return out;
  } catch (e) {
    log('warn', `[admin] publications du compte ${role} ${id} non alignées sur son statut (${e && e.message})`);
    return { ...out, ok: false, skipped: 'error' };
  }
}

/**
 * Les publications ENCORE EN LIGNE de comptes déjà bloqués ou suspendus (bloqués avant cette règle).
 * `apply: false` (défaut) ne fait que les lister ; `apply: true` les masque, avec la même marque.
 * Rend { ok, on, apply, owners, posts: [{ id, ownerId, ownerStatus, type, city, createdAt, reserved, kept }], hidden }.
 */
async function backlog({ apply = false } = {}) {
  const out = { ok: true, on: on(), apply: !!apply, owners: 0, posts: [], hidden: 0 };
  try {
    if (!on()) return out;
    const Owner = require('../models/Owner'); const Post = require('../models/Post');
    const owners = await Owner.find({ status: { $in: BLOCKED } }).select('status').lean();
    const statusOf = new Map(owners.map((o) => [String(o._id), String(o.status)]));
    if (!owners.length) return out;
    const posts = await Post.find({ ...onlineFilter({ $in: owners.map((o) => o._id) }) })
      .select('_id ownerId postType location.city createdAt reservedBy').sort({ createdAt: -1 }).lean();
    const kept = await paidInProgress(posts);
    out.posts = posts.map((p) => ({
      id: String(p._id),
      ownerId: String(p.ownerId),
      ownerStatus: statusOf.get(String(p.ownerId)) || '',
      type: p.postType || '',
      city: (p.location && p.location.city) || '',
      createdAt: p.createdAt || null,
      reserved: !!(p.reservedBy && p.reservedBy.bookingId),
      kept: kept.has(String(p._id)),
    }));
    out.owners = new Set(out.posts.map((p) => p.ownerId)).size;
    if (apply) {
      for (const ownerId of new Set(out.posts.map((p) => p.ownerId))) {
        // eslint-disable-next-line no-await-in-loop
        out.hidden += (await hideOwner(ownerId)).hidden.length;
      }
      log('info', `[admin] publications de comptes déjà bloqués : ${out.hidden} masquée(s) sur ${out.posts.length} trouvée(s)`);
    }
    return out;
  } catch (e) {
    log('warn', `[admin] publications des comptes déjà bloqués : relevé impossible (${e && e.message})`);
    return { ...out, ok: false };
  }
}

/**
 * Revue des demandes LAISSÉES en ligne au blocage (réservation payée en cours). Si le compte est toujours bloqué et que
 * la réservation n'est plus « payée et en cours » (annulée, remboursée, finie, ou demande libérée), la demande est
 * masquée comme les autres. Compte redevenu actif, demande terminée ou déjà masquée : la note s'efface.
 * Ne regarde QUE les demandes notées par cette règle : jamais celles des comptes bloqués avant elle.
 * Rend { ok, examined, hidden: [ids], cleared, skipped }. Jamais d'exception.
 */
async function recheckKept({ limit = 200 } = {}) {
  const out = { ok: true, examined: 0, hidden: [], cleared: 0, skipped: '' };
  try {
    if (!on()) return { ...out, skipped: 'off' };
    const Post = require('../models/Post');
    const noted = { blockedKept2912At: { $ne: null } };
    const posts = await Post.find(noted).select('ownerId').limit(limit).lean();
    out.examined = posts.length;
    if (!posts.length) return out;
    const ownerIds = [...new Set(posts.map((p) => String(p.ownerId)))];
    const owners = await require('../models/Owner').find({ _id: { $in: ownerIds } }).select('status').lean();
    const statusOf = new Map(owners.map((o) => [String(o._id), o.status]));
    for (const ownerId of ownerIds) {
      if (isBlocked(statusOf.get(ownerId))) {
        // eslint-disable-next-line no-await-in-loop
        out.hidden.push(...(await hideOwner(ownerId, { onlyNoted: true })).hidden);
      } else {
        // eslint-disable-next-line no-await-in-loop
        out.cleared += (await Post.updateMany({ ownerId, ...noted }, { $set: { blockedKept2912At: null } })).modifiedCount;
      }
    }
    out.cleared += (await Post.updateMany({ ...noted, $or: [{ hidden: true }, { status: 'closed' }] }, { $set: { blockedKept2912At: null } })).modifiedCount;
    if (out.hidden.length) log('info', `[admin] compte bloqué : ${out.hidden.length} demande(s) libérée(s) par une réservation annulée ou finie, masquée(s) à leur tour`);
    return out;
  } catch (e) {
    log('warn', `[admin] revue des demandes laissées en ligne d'un compte bloqué impossible (${e && e.message})`);
    return { ...out, ok: false, skipped: 'error' };
  }
}

let timer2912 = null;
/** Démarre la revue (toutes les 10 minutes). Appelé une fois par index.js ; sans effet en double. */
function start({ everyMs = 10 * 60 * 1000 } = {}) {
  if (timer2912) return false;
  timer2912 = setInterval(() => { recheckKept().catch(() => {}); }, everyMs);
  if (timer2912.unref) timer2912.unref();
  return true;
}
function stop() { if (timer2912) clearInterval(timer2912); timer2912 = null; }

module.exports = { on, sync, backlog, hideOwner, restoreOwner, recheckKept, start, stop, AUTO_BY, REASON };
