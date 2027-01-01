'use strict';

/**
 * 01/01/2027 (ADA, ordre écrit de Daniel : « régler moi-même les signalements en les lisant ») — de quoi LIRE un
 * signalement dans l'admin. LECTURE SEULE : aucune écriture, aucune règle de blocage ici.
 *
 *   GET /admin/reports-0101?ids=<id,id…>  (50 au plus)
 *     → { items: { [reportId]: { reporter, target, content, conversation } } }
 *       reporter / target : personne (prénom, rôle, ville, inscription, dernière visite, état, compte de test…) ou null
 *       content : ce qui est signalé, selon le type (message, annonce, photo, avis, commentaire, profil)
 *         `verified` = lu en base ; `claimed` = fourni par celui qui signale, NON vérifié (jamais mélangés)
 *       conversation : { id, total, people, messages } — seulement si les deux personnes y sont vraiment (`conversationState`)
 *   GET /admin/reports-0101/conversation/:id → la même conversation, en entier (1 000 messages au plus)
 *
 * Les actions (classer, traiter, bloquer, débloquer, rendre la parole) restent les routes qui existent déjà.
 * Aucune adresse e-mail ne sort d'ici : `testWhy` dit seulement POURQUOI un compte est marqué « test ».
 */
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');
const { decrypt } = require('../utils/encryption');
const { isInternalEmail } = require('../utils/userCounts');
const { isRobotDoc } = require('../utils/robot1912');
const ig = require('../utils/identityGroup');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];
const ID = /^[a-f0-9]{24}$/i;
const LAST = 8; // messages montrés d'emblée dans la carte
const ALL = 1000;
const ROLE_OF = { Owner: 'owner', Sitter: 'sitter', Walker: 'walker' };
const MODEL_OF = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const FIELDS = 'name firstName lastName email isStaff status banReason bannedAt avatar city location.city country bio createdAt lastSeenAt presentationVideo655 oldId verified';

const M = (name) => require(`../models/${name}`);
const str = (v) => (v ? String(v) : '');
const plain = (v) => { try { return decrypt(v) || ''; } catch (_) { return String(v || ''); } };
const key = (role, id) => `${role}:${id}`;
const uniq = (list) => [...new Set(list.filter(Boolean).map(String))];
// Un vieux compte n'a pas toujours `createdAt` : la date est aussi dans son identifiant.
const bornAt = (d) => d.createdAt || (ID.test(str(d._id)) ? new mongoose.Types.ObjectId(str(d._id)).getTimestamp() : null);
const firstName = (d) => (plain(d.firstName) || plain(d.name)).trim().split(/\s+/)[0] || '';
/**
 * Pourquoi ce compte est marqué « test » (mêmes trois règles que utils/userCounts.isInternalDoc, dites séparément) :
 *   staff   → posé par nous, un inconnu ne peut pas se le donner ;
 *   robot   → téléphone de test de Google (utils/robot1912) ;
 *   address → l'adresse seule (+test, adresse de la maison) : N'IMPORTE QUI peut s'inscrire ainsi, ce n'est pas une preuve.
 */
const testWhy = (doc, email) => {
  if (doc.isStaff === true) return 'staff';
  if (isRobotDoc(doc)) return 'robot';
  return isInternalEmail(email) ? 'address' : '';
};

/** Profils demandés, tous rôles : id → [{ role, doc }] (un même id peut exister sous deux rôles). */
async function loadPeople(ids) {
  const out = new Map();
  await Promise.all(Object.entries(MODEL_OF).map(async ([role, name]) => {
    const docs = ids.length ? await M(name).find({ _id: { $in: ids } }).select(FIELDS).lean() : [];
    docs.forEach((doc) => { const id = str(doc._id); out.set(id, [...(out.get(id) || []), { role, doc }]); });
  }));
  return out;
}

const shortVideo = (d) => {
  const v = d.presentationVideo655;
  return v && cleanUrl(v.url) ? { url: v.url, thumbUrl: cleanUrl(v.thumbUrl), durationSec: Math.round(Number(v.durationSec) || 0), hidden: v.status === 'hidden' } : null;
};

function personView({ role, doc }) {
  const email = plain(doc.email);
  return {
    id: str(doc._id),
    role,
    name: firstName(doc),
    avatar: (doc.avatar && doc.avatar.url) || '',
    city: plain(doc.city) || plain(doc.location && doc.location.city) || '',
    country: doc.country || '',
    createdAt: bornAt(doc),
    lastSeenAt: doc.lastSeenAt || null,
    test: !!testWhy(doc, email),
    testWhy: testWhy(doc, email),
    blocked: ['banned', 'suspended'].includes(doc.status),
    banReason: doc.banReason || '',
    bannedAt: doc.bannedAt || null,
  };
}

/**
 * 01/01/2027 (R1 de ZOE) — une adresse reçue d'un inscrit, avant toute recherche ou tout affichage : une chaîne en https,
 * sans caractère de contrôle ni moitié de caractère, de longueur bornée. Sinon '' (un `\u0000` faisait refuser la requête
 * entière par la base, et plus aucun signalement ne se lisait).
 */
const MAX_URL = 600;
const cleanUrl = (u) => (typeof u === 'string' && u.length <= MAX_URL && /^https:\/\/[^\s]+$/.test(u) && !/[\u0000-\u001f\u007f]|[\uD800-\uDFFF]/u.test(u) ? u : '');
const cleanId = (v) => (ID.test(str(v)) ? str(v) : '');
const files = (list) => (Array.isArray(list) ? list : []).filter((a) => a && cleanUrl(a.url)).map((a) => ({
  url: a.url, type: a.resourceType || 'image', thumbUrl: cleanUrl(a.thumbnailUrl), duration: a.duration || null,
}));
const messageView = (m) => ({
  id: str(m._id), at: m.createdAt, role: m.senderRole, senderId: str(m.senderId), type: m.type || 'text',
  body: m.body || '', files: files(m.attachments), deletedAt: m.deletedAt || null,
  meet: (m.metadata || {}).kind === 'pre_meet_667' ? (m.metadata.status || 'PENDING') : '',
});

/** Une même image servie en plusieurs tailles : `/upload/<réglages>/v123/dossier/nom.jpg` → compte + dossier/nom. */
const sameFileKey = (u) => {
  const m = /^https:\/\/res\.cloudinary\.com\/([^/]+)\/[a-z]+\/upload\/(?:[^?#]*\/)?v\d+\/([^?#]+?)(?:\.[a-z0-9]{2,5})?$/i.exec(String(u || ''));
  return m ? `${m[1]}|${m[2]}` : String(u || '');
};
const sameFile = (a, b) => !!a && !!b && sameFileKey(a) === sameFileKey(b);
const escapeRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fold = (x) => String(x || '').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Ce qui est visé par chaque signalement, et QUI l'a fait. L'app envoie : profil → id de la personne ; message et photo
 * du chat → id du message ; annonce → id de l'annonce ; commentaire → id du commentaire ; photo d'une annonce (celles des
 * animaux) → aucun id, l'adresse seule.
 *
 * 01/01/2027 (défaut D1 de ZOE) — celui qui signale choisit `photoUrl`, `postId`, `conversationId` et `snapshot` : rien de
 * tout cela n'est une preuve. `content` = ce que NOUS avons lu en base (`verified`), avec ses vrais fichiers ;
 * `content.claimed` = ce qui a été FOURNI avec le signalement et que la base ne confirme pas. Jamais mélangés.
 */
async function resolveTargets(reports) {
  const ids = (types) => uniq(reports.filter((r) => types.includes(r.targetType)).map((r) => cleanId(r.targetId)));
  const urls = uniq(reports.filter((r) => r.targetType === 'photo').map((r) => cleanUrl(r.contextIds && r.contextIds.photoUrl)));
  // L'app peut montrer la photo d'un animal dans une autre taille que celle gardée en base.
  const petUrls = urls.flatMap((u) => { const k = sameFileKey(u); return k === u ? [u] : [u, new RegExp(`/v\\d+/${escapeRe(k.slice(k.indexOf('|') + 1))}\\.[a-z0-9]{2,5}$`, 'i')]; });
  const postIds = uniq([...ids(['post']), ...reports.filter((r) => r.targetType === 'photo').map((r) => cleanId(r.contextIds && r.contextIds.postId))]);
  const commentIds = ids(['comment']);
  const none = Promise.resolve([]);
  const [messages, posts, reviews, pets] = await Promise.all([
    ids(['message', 'photo']).length || urls.length
      ? M('Message').find({ $or: [{ _id: { $in: ids(['message', 'photo']) } }, ...(urls.length ? [{ 'attachments.url': { $in: urls } }] : [])] }).lean() : none,
    postIds.length || commentIds.length || urls.length
      ? M('Post').find({ $or: [{ _id: { $in: postIds } }, { 'comments._id': { $in: commentIds } }, ...(urls.length ? [{ 'images.url': { $in: urls } }] : [])] })
        .select('ownerId body images videos hidden bannedReason comments createdAt').lean() : none,
    ids(['review']).length ? M('Review').find({ _id: { $in: ids(['review']) } }).lean() : none,
    urls.length ? M('Pet').find({ $or: [{ 'avatar.url': { $in: petUrls } }, { 'photos.url': { $in: petUrls } }] }).select('ownerId avatar.url photos.url createdAt').lean() : none,
  ]);
  const postFiles = (p) => [...files((p.images || []).map((i) => ({ url: i.url }))), ...files((p.videos || []).map((v) => ({ url: v.url, resourceType: 'video' })))];
  const has = (list, url) => !!url && list.some((f) => sameFile(f.url, url));
  const out = new Map();
  for (const r of reports) {
    const id = str(r.targetId); const ctx = r.contextIds || {}; const url = cleanUrl(ctx.photoUrl);
    const t = { role: '', id: '', content: { kind: r.targetType, what: r.targetType, verified: false, missing: false, files: [], claimed: null } };
    const c = t.content;
    const fromMessage = (m) => {
      if (m.senderRole !== 'system') Object.assign(t, { role: m.senderRole, id: str(m.senderId) });
      Object.assign(c, { what: 'message', verified: true, body: m.body || '', files: files(m.attachments), at: m.createdAt, conversationId: str(m.conversationId), deleted: !!m.deletedAt });
    };
    const fromPost = (p) => {
      Object.assign(t, { role: 'owner', id: str(p.ownerId) });
      Object.assign(c, { what: 'post', verified: true, body: p.body || '', at: p.createdAt, hidden: !!p.hidden, files: postFiles(p) });
    };
    if (r.targetType === 'profile') { t.id = id; }
    if (r.targetType === 'message') { const m = messages.find((x) => str(x._id) === id); if (m) fromMessage(m); }
    if (r.targetType === 'post') { const p = posts.find((x) => str(x._id) === id); if (p) fromPost(p); }
    if (r.targetType === 'photo') {
      const m = messages.find((x) => str(x._id) === id) || (url && messages.find((x) => has(files(x.attachments), url)));
      const p = !m && (posts.find((x) => has(postFiles(x), url)) || (ctx.postId && posts.find((x) => str(x._id) === str(ctx.postId))));
      const petFiles = (x) => files([{ url: (x.avatar || {}).url }, ...(x.photos || []).map((y) => ({ url: y.url }))]);
      const pet = !m && !(p && has(postFiles(p), url)) && pets.find((x) => has(petFiles(x), url));
      if (m) fromMessage(m);
      else if (pet) {
        Object.assign(t, { role: 'owner', id: str(pet.ownerId) });
        Object.assign(c, { what: 'photo', verified: true, at: pet.createdAt, files: petFiles(pet) });
      } else if (p) fromPost(p);
      // La photo est bien là : on montre NOTRE exemplaire (l'adresse reçue pourrait porter des retouches), et elle seule.
      if (has(c.files, url)) Object.assign(c, { what: 'photo', files: c.files.filter((f) => sameFile(f.url, url)) });
    }
    if (r.targetType === 'comment') {
      const p = posts.find((x) => (x.comments || []).some((k) => str(k._id) === id));
      const k = p && p.comments.find((x) => str(x._id) === id);
      if (k) { Object.assign(t, { role: ROLE_OF[k.userRole] || '', id: str(k.userId) }); Object.assign(c, { verified: true, body: k.body, at: k.createdAt }); }
    }
    if (r.targetType === 'review') {
      const v = reviews.find((x) => str(x._id) === id);
      if (v) { Object.assign(t, { role: ROLE_OF[v.reviewerModel] || '', id: str(v.reviewerId) }); Object.assign(c, { verified: true, body: v.comment || '', rating: v.rating, at: v.createdAt, hidden: !!v.hidden }); }
    }
    c.missing = r.targetType !== 'profile' && !c.verified;
    out.set(str(r._id), t);
  }
  return out;
}

/** Base injoignable : là, c'est vraiment tout qui échoue ; inutile de réessayer signalement par signalement. */
const dbDown = (e) => /Network|ServerSelection|PoolCleared|NotConnected|Topology|MaxTime/i.test(`${e && e.name} ${e && e.message}`);

/**
 * Un signalement illisible ne fait jamais tomber les autres : si la lecture groupée échoue, le lot est coupé en deux jusqu'à
 * isoler le fautif (aucune requête de plus quand tout va bien). `onOne` dit quoi rendre pour lui.
 */
async function isolate(list, read, onOne, left = { n: 20 }) {
  try { return await read(list); } catch (e) {
    if (dbDown(e) || !list.length) throw e;
    if (list.length === 1) {
      left.n -= 1;
      if (left.n < 0) throw e; // plus de 20 fautifs : ce n'est plus un signalement piégé, c'est une panne
      logger.warn(`[admin/reports-0101] signalement ${str(list[0]._id || list[0])} illisible : ${String(e && e.message).slice(0, 200)}`);
      return onOne(list[0]);
    }
    const mid = Math.ceil(list.length / 2);
    const a = await isolate(list.slice(0, mid), read, onOne, left); const b = await isolate(list.slice(mid), read, onOne, left);
    return a instanceof Map ? new Map([...a, ...b]) : { ...a, ...b };
  }
}
const lostTarget = (r) => new Map([[str(r._id), { role: '', id: '', content: { kind: str(r.targetType), what: '', verified: false, missing: true, files: [], claimed: null } }]]);
/** Carte réduite : la page montre le type, la date, « Classer sans suite » et « Effacer ». */
const lostCard = (id) => ({ [str(id)]: { failed: true, reporter: null, target: null, content: null, conversation: null, conversationState: '' } });

/** Ce que celui qui signale a fourni et que la base ne confirme pas ; null s'il n'y a rien. `names` : un profil envoie son nom comme copie. */
function claimedOf(r, c, names = []) {
  const given = r.contextIds && r.contextIds.photoUrl; const url = cleanUrl(given); // fournie mais illisible : on le dit, on ne la montre pas
  const text = (typeof r.snapshot === 'string' ? r.snapshot : '').slice(0, 4000).trim();
  const unproven = !!given && !c.files.some((f) => sameFile(f.url, url));
  const known = text && fold(text) && ((c.body && fold(c.body).includes(fold(text))) || names.some((n) => n && fold(n) === fold(text)));
  const extraText = text && !known;
  if (!unproven && !extraText) return null;
  return {
    files: unproven && url ? [{ url, type: /\.(mp4|mov|m4v|webm)(\?|$)/i.test(url) ? 'video' : 'image', thumbUrl: '', duration: null }] : [],
    badUrl: unproven && !url,
    text: extraText ? text : '',
    textWhy: !extraText ? '' : (c.verified || r.targetType === 'profile' ? 'differs' : 'missing'),
  };
}

const sidesOf = (c) => (c.friendChat ? (c.participants || []).map((p) => [ROLE_OF[p.userModel], str(p.userId)])
  : [['owner', str(c.ownerId)], ['sitter', str(c.sitterId)], ['walker', str(c.walkerId)]]).filter(([r, i]) => r && i);

/** La conversation telle que la page la montre. `rows` : du plus récent au plus ancien. */
function conversationShape(c, docs, rows, total) {
  const people = sidesOf(c).map(([role, i]) => {
    const hit = (docs.get(i) || []).find((x) => x.role === role);
    return { id: i, role, name: hit ? firstName(hit.doc) : '' };
  });
  return { id: str(c._id), total, people, messages: [...rows].reverse().map(messageView) };
}

/** Les derniers messages et le nombre total, pour plusieurs conversations en deux lectures. */
async function talksOf(convs) {
  const ids = convs.map((c) => c._id);
  if (!ids.length) return new Map();
  const [last, counts] = await Promise.all([
    M('Conversation').aggregate([{ $match: { _id: { $in: ids } } }, { $project: { _id: 1 } }, { $lookup: {
      from: M('Message').collection.name, let: { c: '$_id' }, as: 'last',
      pipeline: [{ $match: { $expr: { $eq: ['$conversationId', '$$c'] } } }, { $sort: { createdAt: -1 } }, { $limit: LAST }],
    } }]),
    M('Message').aggregate([{ $match: { conversationId: { $in: ids } } }, { $group: { _id: '$conversationId', n: { $sum: 1 } } }]),
  ]);
  const n = new Map(counts.map((x) => [str(x._id), x.n]));
  return new Map(last.map((x) => [str(x._id), { rows: x.last, total: n.get(str(x._id)) || 0 }]));
}

/**
 * Tous les profils de chaque personne, en UNE lecture pour toute la page : même résultat que
 * utils/userBlock590.personProfiles (essai de comparaison dans tests/adminReports0101), avec ses fonctions pures.
 * @param {Map} docs id → [{ role, doc }]
 */
async function peopleIds(docs) {
  const first = [...docs.values()].map((l) => ['owner', 'sitter', 'walker'].map((r) => l.find((x) => x.role === r)).find(Boolean).doc);
  const emails = uniq(first.map((d) => d.email)); const olds = first.map((d) => d.oldId).filter((x) => x != null);
  const read = (or) => Promise.all(Object.values(MODEL_OF).map((n) => M(n).find({ $or: or }).select('email verified oldId').lean()));
  const rows = emails.length || olds.length
    ? (await read([{ email: { $in: emails } }, { oldId: { $in: olds } }]).catch(() => read([{ email: { $in: emails } }]))).flat() : [];
  const out = new Map();
  for (const d of first) {
    const id = str(d._id);
    const near = rows.filter((x) => (d.email && x.email === d.email) || (d.oldId != null && str(x.oldId) === str(d.oldId)));
    const keep = ig.samePerson676(id, near);
    const apart = !!keep && !ig.mainDocs676(near).some((x) => str(x._id) === id);
    out.set(id, new Set([id, ...near.filter((x) => !apart || keep.has(str(x._id))).map((x) => str(x._id))]));
  }
  return out;
}

async function buildItems(ids) {
  const wanted = new Set(ids);
  const [asked, recent, pauses] = await Promise.all([
    M('Report').find({ _id: { $in: ids } }).lean(),
    M('Report').find({}).select('targetType targetId contextIds status resolution createdAt').sort({ createdAt: -1 }).limit(2000).lean(), // pour compter les signalements reçus
    M('ChatPause1912').find({ state: 'pause' }).select('senderId profileIds').lean(),
  ]);
  const all = [...asked, ...recent.filter((r) => !wanted.has(str(r._id)))];
  const targets = await isolate(all, resolveTargets, lostTarget);
  const cited = (r) => uniq([cleanId(r.contextIds && r.contextIds.conversationId), targets.get(str(r._id)).content.conversationId]);
  const [docs, convList] = await Promise.all([
    loadPeople(uniq(asked.flatMap((r) => [cleanId(r.reporterId), cleanId(targets.get(str(r._id)).id)]))),
    M('Conversation').find({ _id: { $in: uniq(asked.flatMap(cited)) } }).lean(),
  ]);
  const convs = new Map(convList.map((c) => [str(c._id), c]));
  const groups = await peopleIds(docs);
  const groupOf = (id) => groups.get(str(id)) || new Set([str(id)]);

  // La conversation n'est montrée que si les DEUX personnes y sont vraiment (un de leurs profils) : la citer ne suffit pas.
  const rows = asked.map((r) => {
    const t = targets.get(str(r._id)); const list = cited(r).map((i) => convs.get(i)).filter(Boolean);
    const inside = (c, id) => !!id && sidesOf(c).some(([, i]) => groupOf(id).has(i));
    const sameOne = t.id && groupOf(r.reporterId).has(t.id);
    const conv = list.find((c) => !sameOne && inside(c, r.reporterId) && inside(c, t.id)) || null;
    return { r, t, conv, talk: conv ? 'ok' : (!cited(r).length ? '' : (list.length ? 'unrelated' : 'gone')) };
  });
  const shown = rows.map((x) => x.conv).filter(Boolean);
  const missing = uniq(shown.flatMap((c) => sidesOf(c).map(([, i]) => i))).filter((i) => !docs.has(i));
  const [talks, others, alerts] = await Promise.all([
    talksOf([...new Map(shown.map((c) => [str(c._id), c])).values()]),
    loadPeople(missing),
    M('ImageContactAlert1812').find({ senderId: { $in: uniq(rows.flatMap((x) => (x.t.id ? [...groupOf(x.t.id)] : []))) }, action: 'bloquer' }).select('senderId').lean(),
  ]);
  const everyone = new Map([...docs, ...others]);

  /**
   * Un même identifiant peut exister dans deux collections (ancien compte). Rôle retenu, toujours le même : celui du
   * contenu signalé, sinon celui de la conversation montrée, sinon un ordre fixe d'après celui qui signale.
   */
  const pick = (id, role, conv, reporterRole) => {
    const l = docs.get(str(id)) || [];
    const sides = conv ? sidesOf(conv).filter(([, i]) => i === str(id)).map(([x]) => x) : [];
    const order = reporterRole === 'owner' ? ['sitter', 'walker', 'owner'] : ['owner', 'sitter', 'walker'];
    if (role) return l.find((x) => x.role === role) || null;
    return [...sides.sort((a, b) => order.indexOf(a) - order.indexOf(b)), ...order].map((x) => l.find((y) => y.role === x)).find(Boolean) || null;
  };
  const rolesOf = (id) => ['owner', 'sitter', 'walker'].filter((x) => (docs.get(str(id)) || []).some((y) => y.role === x));
  const view = (hit) => ({ ...personView(hit), roles: rolesOf(hit.doc._id) });
  const past = (id) => {
    const mine = all.filter((r) => groupOf(id).has(targets.get(str(r._id)).id));
    const pause = pauses.find((x) => [str(x.senderId), ...(x.profileIds || [])].some((i) => groupOf(id).has(i)));
    return {
      reportsReceived: mine.length,
      // L'admin n'a pas d'historique des blocages : on compte ceux qu'on peut prouver (affiches bloquées automatiquement,
      // signalements fermés par « Profil bloqué »), jamais plus.
      pastBlocks: alerts.filter((a) => groupOf(id).has(str(a.senderId))).length + mine.filter((r) => /^Profil bloqué/.test(r.resolution || '')).length,
      pausedId: pause ? str(pause.senderId) : '',
    };
  };

  const items = {};
  for (const { r, t, conv, talk } of rows) {
    const content = t.content;
    const from = pick(r.reporterId, r.reporterRole);
    const to = t.id ? pick(t.id, t.role, conv, r.reporterRole) : null;
    let names = [];
    if (r.targetType === 'profile') {
      if (to) {
        Object.assign(content, { verified: true, body: plain(to.doc.bio), video: shortVideo(to.doc) });
        const full = plain(to.doc.name) || [to.doc.firstName, to.doc.lastName].map(plain).filter(Boolean).join(' ');
        const [a, ...b] = full.trim().split(/\s+/);
        names = [full, a, b.length ? `${a} ${b[b.length - 1][0]}.` : '', plain(to.doc.firstName)];
      } else content.missing = true;
    }
    content.claimed = claimedOf(r, content, names);
    content.elsewhere = !!(conv && content.conversationId && content.conversationId !== str(conv._id)); // le vrai message vient d'une autre conversation que celle montrée
    const x = conv && (talks.get(str(conv._id)) || { rows: [], total: 0 });
    items[str(r._id)] = {
      reporter: from ? view(from) : null,
      target: to ? { ...view(to), ...past(t.id) } : null,
      content,
      conversation: conv ? conversationShape(conv, everyone, x.rows, x.total) : null,
      conversationState: talk, // ok | unrelated (citée, mais elle ne relie pas ces deux personnes) | gone | ''
    };
  }
  return items;
}

/** Une conversation entière. */
async function wholeConversation(id) {
  const c = await M('Conversation').findById(id).lean();
  if (!c) return null;
  const [docs, total, rows] = await Promise.all([
    loadPeople(uniq(sidesOf(c).map(([, i]) => i))),
    M('Message').countDocuments({ conversationId: c._id }),
    M('Message').find({ conversationId: c._id }).sort({ createdAt: -1 }).limit(ALL).lean(),
  ]);
  return conversationShape(c, docs, rows, total);
}

router.get('/', requireAdmin, async (req, res) => {
  const ids = uniq(String(req.query.ids || '').split(',')).filter((x) => ID.test(x)).slice(0, 50);
  try { return res.json({ items: ids.length ? await isolate(ids, buildItems, lostCard) : {} }); } catch (e) {
    logger.error('[admin/reports-0101]', e);
    return res.status(500).json({ error: 'Lecture des signalements impossible.' });
  }
});

router.get('/conversation/:id', requireAdmin, async (req, res) => {
  if (!ID.test(req.params.id)) return res.status(400).json({ error: 'Conversation inconnue.' });
  try {
    const conversation = await wholeConversation(req.params.id);
    return conversation ? res.json({ conversation }) : res.status(404).json({ error: 'Conversation introuvable.' });
  } catch (e) {
    logger.error('[admin/reports-0101/conversation]', e);
    return res.status(500).json({ error: 'Lecture de la conversation impossible.' });
  }
});

module.exports = router;
module.exports._test = { peopleIds, loadPeople, cleanUrl };
