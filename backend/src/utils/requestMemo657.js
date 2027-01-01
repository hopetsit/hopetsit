'use strict';
/**
 * 657 (07/12/2026, demande de Daniel : « vérifier fluidité et chargement de l'app ») — MÉMOIRE D'UNE REQUÊTE.
 *
 * Mesuré au banc (scripts/bench657.js, base à 130 ms comme en production) : GET /bookings/my = 4,6 s pour
 * 60 réservations, 252 lectures en base. Les mêmes questions étaient reposées à la base pour CHAQUE réservation et par
 * CHAQUE masque de réponse : « ce lecteur est-il staff / abonné ? » (4 lectures à la suite), « une réservation payée
 * lie-t-elle ces deux personnes ? » (3 lectures), « quels sont ses autres profils ? » (2 lectures).
 *
 * Ici : pendant UNE requête GET, la même question n'est posée qu'une fois (les promesses sont partagées), et les
 * questions « par autre personne » sont posées en UN lot (primePairs657). Les réponses sont les mêmes fonctions,
 * au même moment : rien ne change dans ce que l'app reçoit. Rien n'est gardé après la réponse.
 *
 * Coupe-circuit sans republier : PERF_657=off sur Render (chaque appel relit la base, comme en 656).
 */
const { AsyncLocalStorage } = require('async_hooks');

const als = new AsyncLocalStorage();
const enabled = () => String(process.env.PERF_657 || '').toLowerCase() !== 'off';
// ZOE 07/12 : une mémoire FERMÉE (réponse partie) n'est plus lue — voir le middleware.
const store = () => { if (!enabled()) return undefined; const s = als.getStore(); return s && s.open ? s : undefined; };

/**
 * Middleware : ouvre la mémoire pour les lectures (GET / HEAD) seulement — une écriture relit toujours la base.
 * ZOE 07/12 : la mémoire se FERME quand la réponse est partie (ou la connexion coupée). Une tâche lancée pendant la
 * lecture (envoi différé, minuterie) hérite du contexte : sans cette fermeture elle lirait, des minutes plus tard, des
 * réponses gardées depuis la lecture (statut staff, abonnement, paiement) et garderait la mémoire en vie.
 */
function requestMemoMiddleware657(req, res, next) {
  if (!enabled() || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
  const s = { memo: new Map(), open: true };
  const close = () => { s.open = false; s.memo.clear(); s.primeChain = null; };
  if (res && typeof res.once === 'function') { res.once('finish', close); res.once('close', close); }
  return als.run(s, next);
}

/** Résultat partagé pendant la requête ; hors requête (tâches, sockets, écritures) : appel direct. */
function memo657(key, fn) {
  const s = store();
  if (!s) return fn();
  if (s.memo.has(key)) return s.memo.get(key);
  const p = Promise.resolve().then(fn);
  s.memo.set(key, p);
  // Un échec n'est jamais gardé : l'appel suivant relit la base (même comportement qu'avant).
  p.catch(() => { if (s.memo.get(key) === p) s.memo.delete(key); });
  return p;
}
const has657 = (key) => { const s = store(); return !!(s && s.memo.has(key)); };
const seed657 = (key, value) => { const s = store(); if (s && !s.memo.has(key)) s.memo.set(key, Promise.resolve(value)); };
const active657 = () => !!store();

const idStr = (v) => {
  if (!v) return '';
  if (typeof v === 'object') {
    if (typeof v.toHexString === 'function') return v.toHexString();
    return v._id ? String(v._id) : (v.id ? String(v.id) : '');
  }
  return String(v);
};
const OID = /^[a-f0-9]{24}$/i;

/**
 * Groupes d'identité de plusieurs personnes en 2 allers-retours (au lieu de 2 par personne).
 * Même règle que utils/identityGroup._identityGroupUncached : les profils de même e-mail ou de même oldId que le
 * premier profil trouvé (propriétaire, puis gardien, puis promeneur). En cas d'échec : rien n'est posé (lecture normale).
 */
async function primeIdentityGroups657(ids) {
  const s = store();
  if (!s) return;
  const want = [...new Set((ids || []).map(idStr).filter((x) => OID.test(x)))].filter((x) => !s.memo.has(`ig:${x}`));
  if (!want.length) return;
  try {
    const Owner = require('../models/Owner');
    const Sitter = require('../models/Sitter');
    const Walker = require('../models/Walker');
    const sel = 'email oldId';
    const [o, si, w] = await Promise.all([Owner, Sitter, Walker].map((M) => M.find({ _id: { $in: want } }).select(sel).lean()));
    const by = (arr) => new Map(arr.map((d) => [String(d._id), d]));
    const oM = by(o); const sM = by(si); const wM = by(w);
    const emails = new Set(); const oldIds = new Set();
    const me = new Map();
    // ZOE 07/12 : la requête d'origine ({ email } / { oldId }) passe par Mongoose, qui met l'e-mail en minuscules sans
    // espaces et convertit oldId en ObjectId. On compare donc les valeurs CONVERTIES. Un oldId d'un autre type (ni
    // ObjectId ni 24 caractères hexadécimaux) : pas de lot pour cette personne, lecture normale.
    const emailKey = (e) => String(e).toLowerCase().trim();
    const oidHex = (v) => {
      if (v && typeof v === 'object' && v._bsontype === 'ObjectId' && typeof v.toHexString === 'function') return v.toHexString();
      if (typeof v === 'string' && OID.test(v)) return v.toLowerCase();
      return null;
    };
    for (const id of want) {
      const d = oM.get(id) || sM.get(id) || wM.get(id) || null;
      if (d && d.oldId != null && !oidHex(d.oldId)) continue;
      if (d && d.email && !emailKey(d.email)) continue; // e-mail fait d'espaces : lecture normale
      me.set(id, d);
      if (d && d.email) emails.add(emailKey(d.email));
      if (d && d.oldId != null) oldIds.add(oidHex(d.oldId));
    }
    let oo = []; let ss = []; let ww = [];
    const or = [];
    if (emails.size) or.push({ email: { $in: [...emails] } });
    if (oldIds.size) or.push({ oldId: { $in: [...oldIds] } });
    if (or.length) {
      [oo, ss, ww] = await Promise.all([Owner, Sitter, Walker].map((M) => M.find({ $or: or }).select('_id email oldId verified').lean()));
    }
    const { samePerson676, mainDocs676 } = require('./identityGroup'); // 677 — même règle que la lecture normale
    for (const id of want) {
      if (!me.has(id)) continue;
      const d = me.get(id);
      const list = [id]; const set = new Set(list); const docs = [];
      if (oM.has(id)) docs.push({ id, model: 'Owner' });
      if (sM.has(id)) docs.push({ id, model: 'Sitter' });
      if (wM.has(id)) docs.push({ id, model: 'Walker' });
      // Même égalité que la requête d'origine ({ email } ou { oldId }) une fois convertie par Mongoose : e-mail en
      // minuscules, oldId stocké en ObjectId (un oldId stocké en texte n'est jamais trouvé par la requête d'origine).
      const dEmail = d && d.email ? emailKey(d.email) : '';
      const dOld = d && d.oldId != null ? oidHex(d.oldId) : null;
      const same = (x) => !!d && ((dEmail && x.email === dEmail)
        || (dOld && x.oldId != null && typeof x.oldId === 'object' && oidHex(x.oldId) === dOld));
      const all676 = [...oo, ...ss, ...ww].filter(same);
      const keep676 = samePerson676(id, all676);
      const apart676 = !!keep676 && !mainDocs676(all676).some((x) => String(x._id) === id);
      const push = (arr, model) => {
        for (const x of arr) {
          if (!same(x)) continue;
          const did = String(x._id);
          if (keep676 && !keep676.has(did)) continue;
          if (!set.has(did)) { set.add(did); list.push(did); docs.push({ id: did, model }); }
        }
      };
      push(oo, 'Owner'); push(ss, 'Sitter'); push(ww, 'Walker');
      seed657(`ig:${id}`, { ids: list, docs, set, failed: false, ...(apart676 ? { apart676: true } : {}) });
    }
  } catch (_) { /* rien de posé : chaque lecture se fera normalement */ }
}

/**
 * « Une réservation payée lie-t-elle le lecteur à chacune de ces personnes ? » en UN lot : une lecture des
 * réservations payées du lecteur, puis le même test que chatAccessService.hasPaidBookingBetween, en mémoire.
 * Lance aussi (une fois) les questions qui ne dépendent que du lecteur. Ne lève jamais.
 */
function primePairs657(viewerId, otherIds) {
  const s = store();
  const viewer = idStr(viewerId);
  if (!s || !OID.test(viewer)) return Promise.resolve();
  // Un lot à la fois par requête : un deuxième appel (le masque, après le contrôleur) attend le premier et ne relit
  // que ce qui manque encore.
  s.primeChain = (s.primeChain || Promise.resolve()).then(() => _primePairs657(s, viewer, otherIds));
  return s.primeChain;
}

async function _primePairs657(s, viewer, otherIds) {
  try {
    const others = [...new Set((otherIds || []).map(idStr).filter((x) => OID.test(x) && x !== viewer))];
    const cas = require('../services/chatAccessService');
    const warm = [cas.hasContactsUnlock(viewer).catch(() => null), require('./staffAccess589').isStaffPerson(viewer).catch(() => null)];
    const todo = others.filter((x) => !s.memo.has(`paid:${viewer}:${x}`));
    if (todo.length) {
      await primeIdentityGroups657([viewer, ...todo]);
      const { identityGroup } = require('./identityGroup');
      const Booking = require('../models/Booking');
      const A = (await identityGroup(viewer)).ids;
      const rows = await Booking.find({
        $and: [
          { $or: [{ paymentStatus: 'paid' }, { status: 'paid' }, { status: 'completed', paymentStatus: 'paid' }] },
          { $or: [{ ownerId: { $in: A } }, { sitterId: { $in: A } }, { walkerId: { $in: A } }] },
        ],
      }).select('ownerId sitterId walkerId').lean();
      const aSet = new Set(A.map(String));
      const groups = await Promise.all(todo.map((x) => identityGroup(x)));
      todo.forEach((x, i) => {
        const B = new Set(groups[i].ids.map(String));
        const paid = rows.some((r) => {
          const o = idStr(r.ownerId); const si = idStr(r.sitterId); const w = idStr(r.walkerId);
          return (aSet.has(o) && (B.has(si) || B.has(w))) || (B.has(o) && (aSet.has(si) || aSet.has(w)));
        });
        seed657(`paid:${viewer}:${x}`, paid);
      });
    }
    await Promise.all(warm);
  } catch (_) { /* rien de posé en plus : lectures normales */ }
}

module.exports = { enabled, requestMemoMiddleware657, memo657, has657, seed657, active657, primeIdentityGroups657, primePairs657, idStr };
