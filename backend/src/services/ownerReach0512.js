/**
 * 0512 (BOB) — portée d'une demande pour SON propriétaire : prestataires prévenus (personnes distinctes ayant reçu
 * `new_request_nearby` ou `new_request_for_you`, même comptage que l'admin « Demandes publiées ») et candidatures.
 * Lecture seule. @returns {Promise<Map<string,{notified:number,candidates:number,pending:number}>>}
 */
const mongoose = require('mongoose');

const NOTIF_TYPES = ['new_request_nearby', 'new_request_for_you'];
const OID = /^[a-f0-9]{24}$/i;

async function reachFor(postIds) {
  const ids = [...new Set((postIds || []).map(String).filter((x) => OID.test(x)))].slice(0, 300);
  const out = new Map();
  if (!ids.length) return out;
  const Notification = require('../models/Notification');
  const Application = require('../models/Application');
  const oids = ids.map((x) => new mongoose.Types.ObjectId(x));
  const [notifs, apps] = await Promise.all([
    Notification.find({ 'data.postId': { $in: ids }, type: { $in: NOTIF_TYPES } }).select('data.postId recipientId').lean(),
    Application.find({ postId: { $in: oids }, archivedAt: null }).select('postId status').lean(),
  ]);
  for (const id of ids) out.set(id, { notified: 0, candidates: 0, pending: 0 });
  const people = new Map();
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
  }
  return out;
}

module.exports = { reachFor, NOTIF_TYPES };
