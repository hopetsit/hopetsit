/**
 * 0512 (BOB) — portée d'une demande pour SON propriétaire : prestataires prévenus (personnes distinctes ayant reçu
 * `new_request_nearby` ou `new_request_for_you`, même comptage que l'admin « Demandes publiées ») et candidatures.
 * Lecture seule. @returns {Promise<Map<string,{notified:number,candidates:number,pending:number}>>}
 */
const mongoose = require('mongoose');

const NOTIF_TYPES = ['new_request_nearby', 'new_request_for_you'];
const OID = /^[a-f0-9]{24}$/i;

async function reachFor(postIds) {
  return (await reachDetail655(postIds)).byPost;
}

/**
 * 655 (PAM) — même lecture que `reachFor` (2 requêtes groupées, rien de plus), avec en plus, par demande, les
 * prestataires prévenus (ensemble d'ids) et la date de la candidature la plus récente : de quoi faire le résumé
 * « sur tes N demandes » sans compter deux fois une personne prévenue pour deux demandes.
 * @returns {Promise<{byPost: Map, recipients: Map<string, Set<string>>, lastApplicationAt: Map<string, number>}>}
 */
async function reachDetail655(postIds) {
  const ids = [...new Set((postIds || []).map(String).filter((x) => OID.test(x)))].slice(0, 300);
  const out = new Map();
  const people = new Map();
  const lastApplicationAt = new Map();
  if (!ids.length) return { byPost: out, recipients: people, lastApplicationAt };
  const Notification = require('../models/Notification');
  const Application = require('../models/Application');
  const oids = ids.map((x) => new mongoose.Types.ObjectId(x));
  const [notifs, apps] = await Promise.all([
    Notification.find({ 'data.postId': { $in: ids }, type: { $in: NOTIF_TYPES } }).select('data.postId recipientId').lean(),
    Application.find({ postId: { $in: oids }, archivedAt: null }).select('postId status createdAt').lean(),
  ]);
  for (const id of ids) out.set(id, { notified: 0, candidates: 0, pending: 0 });
  for (const n of notifs) {
    const id = String((n.data && n.data.postId) || '');
    if (!out.has(id)) continue;
    if (!people.has(id)) people.set(id, new Set());
    people.get(id).add(String(n.recipientId));
  }
  for (const [id, set] of people) out.get(id).notified = set.size;
  for (const a of apps) {
    const r = out.get(String(a.postId));
    if (!r) continue;
    if (a.status === 'pending' || a.status === 'accepted') r.candidates += 1;
    if (a.status === 'pending') r.pending += 1;
    // 655 — candidature la plus récente (en attente ou choisie) : sert à `latestPostId` du résumé.
    if (a.status === 'pending' || a.status === 'accepted') {
      const t = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const id = String(a.postId);
      if (Number.isFinite(t) && t > (lastApplicationAt.get(id) || 0)) lastApplicationAt.set(id, t);
    }
  }
  return { byPost: out, recipients: people, lastApplicationAt };
}

/**
 * 655 (PAM) — demande encore OUVERTE pour son propriétaire = encore proposée aux prestataires : une demande (pas
 * une photo), ni fermée, ni réservée, ni masquée par la modération, et dont le jour de début n'est pas passé
 * (même règle que le feed et la PawMap : utils/openRequest1111).
 * 677 (01/01/2027) — garde COMMENCÉE depuis plus de 30 h : plus proposée, mais tant qu'un candidat attend
 * (`pending`), choisir reste permis jusqu'à la FIN (finishedStay676, la règle du refus) : la demande compte encore.
 * Et une garde finie ne compte plus, même dans la marge de 30 h : choisir y serait refusé.
 */
function isOpenRequest655(post, now = new Date(), { pending = 0 } = {}) {
  if (!post) return false;
  if ((post.postType || 'request') !== 'request') return false;
  if (post.status === 'closed') return false;
  if (post.reservedBy && post.reservedBy.bookingId) return false;
  if (post.hidden === true) return false;
  if (require('../utils/hiddenLink2912').finishedStay676(post, now)) return false;
  return pending > 0 || require('../utils/openRequest1111').isDateOpen(post, now);
}

/**
 * 655 (PAM) — résumé de la racine de GET /posts/my (`reachSummary655`), calculé sur les demandes OUVERTES :
 *   requests     : nombre de demandes ouvertes ;
 *   notified     : prestataires distincts prévenus sur l'ensemble (une personne prévenue pour 2 demandes compte 1) ;
 *   candidates   : candidatures en attente + choisies, additionnées (une par demande et par prestataire) ;
 *   pending      : candidatures en attente, additionnées ;
 *   latestPostId : la demande ouverte qui a la candidature la plus récente, sinon la demande ouverte la plus
 *                  récente, sinon null.
 * @param {Array<object>} posts  documents de demande (postType, status, reservedBy, hidden, startDate, endDate,
 *                               createdAt, _id)
 * @param {{byPost: Map, recipients: Map, lastApplicationAt: Map}} detail  résultat de reachDetail655
 */
function summaryFor655(posts, detail, now = new Date()) {
  const pendingOf = (p) => { const r = detail && detail.byPost && detail.byPost.get(String(p._id || p.id || '')); return (r && r.pending) || 0; };
  const open = (posts || []).filter((p) => isOpenRequest655(p, now, { pending: pendingOf(p) }));
  const people = new Set();
  let candidates = 0;
  let pending = 0;
  let latestApp = null;
  let latestCreated = null;
  for (const p of open) {
    const id = String(p._id || p.id || '');
    const r = detail && detail.byPost && detail.byPost.get(id);
    if (r) { candidates += r.candidates; pending += r.pending; }
    const set = detail && detail.recipients && detail.recipients.get(id);
    if (set) for (const x of set) people.add(x);
    const ta = (detail && detail.lastApplicationAt && detail.lastApplicationAt.get(id)) || 0;
    if (ta > 0 && (!latestApp || ta > latestApp.t)) latestApp = { id, t: ta };
    const tc = p.createdAt ? new Date(p.createdAt).getTime() : 0;
    if (!latestCreated || (Number.isFinite(tc) && tc > latestCreated.t)) latestCreated = { id, t: Number.isFinite(tc) ? tc : 0 };
  }
  return {
    requests: open.length,
    notified: people.size,
    candidates,
    pending,
    latestPostId: latestApp ? latestApp.id : (latestCreated ? latestCreated.id : null),
  };
}

module.exports = { reachFor, reachDetail655, isOpenRequest655, summaryFor655, NOTIF_TYPES };
