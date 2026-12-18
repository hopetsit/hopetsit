'use strict';

/**
 * 19/12/2026 (BOB, ordre de Daniel : « alors fais le mieux ») — LES TÉLÉPHONES DE TEST DE GOOGLE.
 *
 * À chaque version envoyée au Play Store, des téléphones de test créent de vrais comptes (« Aubrey Knight »,
 * « Delores Thompson »…) et écrivent à nos vrais gardiens. Leur signature : la position par défaut de l'émulateur
 * Android (37.4220009, -122.0840607), au mètre près. Un vrai GPS ne donne jamais ce point pile.
 *
 * Règle : un compte posé EXACTEMENT sur ce point est en « mode test ».
 *   · il peut TOUT faire (s'inscrire, publier, écrire, réserver) : jamais bloqué, jamais supprimé, aucune écriture ici ;
 *   · il ne déclenche aucune notification chez une vraie personne ;
 *   · une vraie personne ne le voit ni sur la carte ni dans les listes ;
 *   · il est compté « test » dans l'admin.
 * Vaut pour la PERSONNE entière (ses 3 profils). Exclus : staff, équipe et comptes +test (règles déjà en place).
 * Si le compte change de position, il redevient normal au passage suivant.
 *
 * Coupe-circuit : ROBOTS_1912=off → liste vide, comportement d'avant.
 */
const logger = require('./logger');

// Le 1er est celui relevé en production le 19/12 : 50 profils, tous exactement dessus. Les autres : variantes connues.
const POINTS = [[37.4220009, -122.0840607], [37.4219983, -122.084], [37.4220936, -122.083922], [37.422, -122.0841]];
const TOL = 0.00003; // ~3 m
const REFRESH_MS = 60 * 1000;
const FIELDS = ['location', 'homeLocation', 'lastGps'];
const SELECT = 'email isStaff location homeLocation lastGps';
const OWN_RULES_RE = /(\+test|^hopetsit@|^dadaciao84@|@invalid\.example)/i;

let ids = new Set();
let emails = new Set(); // en clair (minuscules) ET tels que stockés
let timer = null;
const realUntil = new Map(); // id → fin de validité : « vrai compte », pour ne pas le relire à chaque notification
const REAL_MS = 20 * 1000;

const on = () => String(process.env.ROBOTS_1912 || '').trim().toLowerCase() !== 'off';
const plain = (stored) => {
  let e = stored;
  try { e = require('./encryption').decrypt(stored); } catch (_) { /* en clair */ }
  return String(e || '').trim().toLowerCase();
};
const idOf = (v) => (v ? String(v._id || v.id || v) : '');

/** [lat, lng] d'un champ position, quel que soit son format ; null sinon. */
function pointOf(v) {
  if (!v) return null;
  const c = Array.isArray(v.coordinates) ? v.coordinates : null;
  const lat = Number(c ? c[1] : v.lat);
  const lng = Number(c ? c[0] : v.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
}
const onPoint = (p) => !!p && POINTS.some(([a, b]) => Math.abs(p[0] - a) <= TOL && Math.abs(p[1] - b) <= TOL);

/** Ce document porte-t-il la signature d'un téléphone de test ? */
function looksRobot(doc) {
  if (!doc || doc.isStaff === true || OWN_RULES_RE.test(plain(doc.email))) return false;
  return FIELDS.some((f) => onPoint(pointOf(doc[f])));
}

const models = () => ['Owner', 'Sitter', 'Walker'].map((m) => require(`../models/${m}`));

function remember(doc, intoIds, intoEmails) {
  intoIds.add(String(doc._id));
  if (doc.email) { intoEmails.add(String(doc.email)); const e = plain(doc.email); if (e) intoEmails.add(e); }
}

/** Relit la liste. Une lecture ratée garde la liste précédente. */
async function refresh() {
  if (!on()) { ids = new Set(); emails = new Set(); return 0; }
  const near = { $gte: 37.42, $lte: 37.424 };
  const or = [];
  for (const f of FIELDS) or.push({ [`${f}.coordinates.1`]: near }, { [`${f}.lat`]: near });
  try {
    const found = (await Promise.all(models().map((M) => M.find({ $or: or }).select(`+homeLocation +lastGps ${SELECT}`)
      .lean()))).flat().filter(looksRobot);
    const nextIds = new Set();
    const nextEmails = new Set();
    for (const d of found) remember(d, nextIds, nextEmails);
    if (nextEmails.size) {
      // Ses autres profils : comparés sur l'e-mail EN CLAIR (deux profils peuvent porter le même e-mail écrit autrement).
      const all = (await Promise.all(models().map((M) => M.find({ isStaff: { $ne: true } }).select('email').lean()))).flat();
      for (const d of all) if (d.email && nextEmails.has(plain(d.email))) remember(d, nextIds, nextEmails);
    }
    if (nextIds.size !== ids.size) logger.info(`[robot1912] ${nextIds.size} profils de téléphones de test (avant : ${ids.size})`);
    ids = nextIds;
    emails = nextEmails;
  } catch (e) {
    logger.warn(`[robot1912] liste non relue : ${e.message}`);
  }
  return ids.size;
}

const isRobotId = (v) => on() && ids.size > 0 && ids.has(idOf(v));
const isRobotEmail = (email) => on() && emails.size > 0 && !!email
  && (emails.has(String(email)) || emails.has(String(email).trim().toLowerCase()));
const isRobotDoc = (doc) => !!doc && on() && (isRobotId(doc) || isRobotEmail(doc.email));
/** Ids des téléphones de test, pour un filtre Mongo. */
const robotEmails = () => (on() ? [...emails].filter((e) => e.includes('@')) : []);
const robotIds = () => (on() ? [...ids] : []);

/** Comme isRobotId, mais relit le compte s'il n'est pas connu : un robot écrit parfois dans la minute de son inscription. */
async function isRobotNow(id) {
  const key = idOf(id);
  if (!on() || !/^[a-f0-9]{24}$/i.test(key)) return false;
  if (ids.has(key)) return true;
  if ((realUntil.get(key) || 0) > Date.now()) return false;
  const docs = await Promise.all(models().map((M) => M.findById(key).select(`+homeLocation +lastGps ${SELECT}`).lean()));
  const doc = docs.find(Boolean);
  if (!looksRobot(doc)) {
    if (realUntil.size > 5000) realUntil.clear();
    realUntil.set(key, Date.now() + REAL_MS);
    return false;
  }
  remember(doc, ids, emails);
  return true;
}

/** Les deux personnes d'un échange, quand la notification ne dit pas qui l'a déclenchée. */
async function partiesOf(data) {
  const out = [];
  const valid = (v) => /^[a-f0-9]{24}$/i.test(String(v || ''));
  for (const k of ['senderId', 'ownerId', 'sitterId', 'walkerId', 'providerId', 'requesterId', 'fromUserId', 'friendId']) {
    if (data && valid(data[k])) out.push(String(data[k]));
  }
  for (const [k, M] of [['conversationId', 'Conversation'], ['bookingId', 'Booking'], ['applicationId', 'Application'], ['postId', 'Post']]) {
    if (out.length || !data || !valid(data[k])) continue;
    const d = await require(`../models/${M}`).findById(data[k]).select('ownerId sitterId walkerId').lean();
    if (d) out.push(...[d.ownerId, d.sitterId, d.walkerId].filter(Boolean).map(String));
  }
  return out;
}

/**
 * Cette notification vient-elle d'un téléphone de test, pour une vraie personne ? En cas de doute ou de panne : non
 * (une vraie notification ne doit jamais se perdre).
 */
async function mutedForReal({ recipientId, actorId = null, data = {} }) {
  if (!on()) return false;
  try {
    if (isRobotId(recipientId)) return false;
    if (actorId) {
      if (idOf(actorId) === idOf(recipientId) || !(await isRobotNow(actorId))) return false;
      return !(await isRobotNow(recipientId));
    }
    if (!ids.size) return false;
    return (await partiesOf(data)).some((id) => id !== idOf(recipientId) && ids.has(id));
  } catch (e) {
    logger.warn(`[robot1912] vérification impossible : ${e.message}`);
    return false;
  }
}

/** Retire d'une liste ce qui vient d'un téléphone de test, sauf si le lecteur en est un. [pick] → id ou document. */
function hideFromReal(items, viewerId, pick) {
  if (!on() || !ids.size || isRobotId(viewerId)) return items;
  return items.filter((x) => !isRobotId(pick(x)));
}

/**
 * Fils de discussion : un téléphone de test qui m'a écrit sans que je lui aie jamais répondu disparaît de ma liste.
 * Dès que j'ai écrit dans le fil, il reste (rien ne s'efface sous mes yeux). [otherIdOf], [threadIdOf] : fonctions.
 */
async function hideRobotThreads(threads, selfIds, otherIdOf, threadIdOf) {
  const mine = [...(selfIds || [])].map(String);
  if (!on() || !ids.size || mine.some((id) => ids.has(id))) return threads;
  const suspects = threads.filter((t) => isRobotId(otherIdOf(t))).map((t) => String(threadIdOf(t)));
  if (!suspects.length) return threads;
  try {
    const answered = new Set((await require('../models/Message').distinct('conversationId', {
      conversationId: { $in: suspects }, senderId: { $in: mine }, senderRole: { $ne: 'system' },
    })).map(String));
    const hidden = new Set(suspects.filter((id) => !answered.has(id)));
    return threads.filter((t) => !hidden.has(String(threadIdOf(t))));
  } catch (e) {
    logger.warn(`[robot1912] fils non filtrés : ${e.message}`);
    return threads;
  }
}

/** Candidatures en attente entre un téléphone de test et moi (vraie personne) : pas montrées. */
function hidePendingApplications(apps, viewerId) {
  if (!on() || !ids.size || isRobotId(viewerId)) return apps;
  return apps.filter((a) => a.status !== 'pending' || ![a.ownerId, a.sitterId, a.walkerId].some(isRobotId));
}

function start() {
  if (timer) return;
  timer = setInterval(() => { refresh(); }, REFRESH_MS);
  if (timer.unref) timer.unref();
}

module.exports = {
  on, refresh, start, looksRobot, robotEmails, isRobotId, isRobotEmail, isRobotDoc, isRobotNow, robotIds, mutedForReal, hideFromReal,
  hideRobotThreads, hidePendingApplications,
};
