'use strict';
/**
 * 27/12/2026 (SAM, ordre écrit de Daniel) — L'APP EST OBLIGATOIRE POUR METTRE UNE DEMANDE EN LIGNE.
 *
 * Daniel : « on commence par l'app obligatoire, et s'il commence par hasard par le site il faut finir sur l'app sinon
 * ce n'est pas validé ».
 *
 * Mesure du 27/12 (152 conversations, 22/11 → 27/12) : 47 propriétaires contactés par un gardien, 11 répondent. Parmi
 * les muets, sans l'app 12 sur 13 ne reviennent jamais ; avec l'app 8 sur 10 reviennent.
 *
 * Règle, en un seul endroit :
 *   · demande créée depuis l'APP (X-App-Version « 23.1.x+NNN » ou User-Agent Dart) → en ligne tout de suite, comme avant ;
 *   · demande créée depuis le SITE (vrai navigateur) → ENREGISTRÉE mais hors ligne : `hidden: true` +
 *     `hiddenWhy2712: 'app'`. Aucun gardien prévenu, absente de toutes les listes (toutes filtrent déjà `hidden`).
 *     Elle passe en ligne à la PREMIÈRE requête que l'app fait avec ce compte (n'importe lequel de ses 3 profils) :
 *     gardiens prévenus à ce moment-là, propriétaire prévenu « Ta demande est publiée » (cloche + téléphone) ;
 *   · nos scripts et les tests (ni navigateur ni app) : inchangés.
 *
 * Une demande masquée par la modération (`hidden: true` sans `hiddenWhy2712`) n'est JAMAIS remise en ligne ici.
 *
 * Coupe-circuit sans republier : APP_ONLY_PUBLISH_2712=off sur Render → le site publie de nouveau tout de suite. Les
 * demandes déjà en attente le restent jusqu'à l'ouverture de l'app ; `releaseAll()` (admin) les met en ligne d'un coup.
 */
const logger = require('./logger');

const WHY = 'app';
const enabled = (env = process.env) => String(env.APP_ONLY_PUBLISH_2712 || '').trim().toLowerCase() !== 'off';

/** Origine d'une création de demande : celle posée par un appelant interne (publishLead), sinon celle de la requête. */
function originOf(req) {
  if (req && typeof req.origin2712 === 'string' && req.origin2712) return req.origin2712;
  try { return require('./ownerReturn2610').classifyOrigin(req); } catch (_) { return 'script'; }
}

/** La demande doit-elle attendre l'app ? Seulement pour un vrai navigateur. Pur. */
function mustWait(req, env = process.env) {
  return enabled(env) && originOf(req) === 'web';
}

// Raison lisible dans l'admin (la demande y apparaît « masquée ») ; retirée à la mise en ligne.
const NOTE = 'Attend l\'ouverture de l\'app (demande commencée sur le site)';

/** Champs à poser sur la demande qui attend l'app. Pur. */
function holdFields(now = new Date()) {
  return { hidden: true, hiddenWhy2712: WHY, appPending2712At: now, moderationNote: NOTE };
}

/** Cette demande attend-elle l'app ? Jamais une demande masquée par la modération (`bannedAt`). Pur. */
function isWaiting(post) {
  return !!post && post.hidden === true && post.hiddenWhy2712 === WHY && !post.bannedAt;
}
/** Filtre Mongo des demandes qui attendent l'app (jamais celles que la modération a masquées entre-temps). */
const waitingFilter = () => ({ hidden: true, hiddenWhy2712: WHY, bannedAt: { $in: [null] } });

// ── registre en mémoire : qui a une demande en attente (le propriétaire ET ses profils frères) ──────────────
// Le serveur tourne en une seule instance (comme les autres compteurs en mémoire du dépôt). Après un redémarrage,
// le registre est relu une fois dans la base.
// ZOE 27/12 — le registre est RELU dans la base toutes les 10 minutes : un profil frère créé après la demande, une
// demande enregistrée par une autre instance du serveur ou une demande oubliée sont retrouvés sans redémarrage.
const waiting = new Map(); // id de profil → Set(ownerId)
const RELOAD_MS = 10 * 60 * 1000;
let loaded = false;
let loadedAt = 0;
let loading = null;

async function groupIds(ownerId) {
  const id = String(ownerId);
  try {
    const g = await require('./identityGroup').identityGroup(id);
    const ids = g && Array.isArray(g.ids) ? g.ids.map(String) : [];
    return [...new Set([id, ...ids])];
  } catch (_) { return [id]; }
}

async function register(ownerId) {
  const owner = String(ownerId || '');
  if (!owner) return;
  for (const id of await groupIds(owner)) {
    if (!waiting.has(id)) waiting.set(id, new Set());
    waiting.get(id).add(owner);
  }
}

function unregister(ownerId) {
  const owner = String(ownerId || '');
  for (const [id, set] of waiting) {
    set.delete(owner);
    if (!set.size) waiting.delete(id);
  }
}

async function loadOnce({ force = false } = {}) {
  if (loaded && !force) return;
  if (loading) return loading;
  loading = (async () => {
    try {
      const mongoose = require('mongoose');
      if (!mongoose.connection || mongoose.connection.readyState !== 1) return; // base pas prête : on réessaiera
      const Post = require('../models/Post');
      const owners = await Post.distinct('ownerId', { ...waitingFilter(), status: { $ne: 'closed' } });
      if (force) waiting.clear();
      for (const o of owners) await register(o);
      loaded = true;
      loadedAt = Date.now();
      if (owners.length) logger.info(`[appOnly2712] ${owners.length} propriétaire(s) avec une demande qui attend l'app`);
    } catch (e) {
      logger.warn(`[appOnly2712] registre illisible : ${e && e.message ? e.message : e}`);
    } finally { loading = null; }
  })();
  return loading;
}

/**
 * Met en ligne les demandes en attente d'UN propriétaire : chacune est réclamée atomiquement (deux requêtes de l'app
 * arrivées ensemble ne préviennent jamais deux fois), puis les gardiens sont prévenus par le chemin habituel.
 * Renvoie [{ postId, notified }] (notified = null si le compte n'a pas répondu en 4 s). Ne lève jamais.
 */
async function activateOwner(ownerId, { via = '' } = {}) {
  const out = [];
  const owner = String(ownerId || '');
  if (!owner) return out;
  try {
    const Post = require('../models/Post');
    const Owner = require('../models/Owner');
    for (let i = 0; i < 50; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const post = await Post.findOneAndUpdate(
        { ownerId: owner, ...waitingFilter() },
        { $set: { hidden: false, hiddenWhy2712: '', appActivated2712At: new Date(), moderationNote: '' } },
        { new: true },
      );
      if (!post) break;
      let notified = null;
      if (post.status !== 'closed' && post.postType !== 'media') {
        // eslint-disable-next-line no-await-in-loop
        const ownerDoc = await Owner.findById(owner);
        if (ownerDoc) {
          try {
            const pc = require('../controllers/postController');
            // eslint-disable-next-line no-await-in-loop
            await post.populate('ownerId');
            // eslint-disable-next-line no-await-in-loop
            notified = await pc.awaitNotifiedCount613((onClaimed) => pc.notifyNearbyProviders({
              newPost: post,
              postPayload: { location: post.location || null, targetProvider: post.targetProvider || null },
              normalizedServices: Array.isArray(post.serviceTypes) ? post.serviceTypes : [],
              owner: ownerDoc,
              ownerId: owner,
              opts: { onClaimed },
            }));
          } catch (e) {
            logger.warn(`[appOnly2712] alerte de la demande ${post._id} : ${e && e.message ? e.message : e}`);
          }
        }
      }
      out.push({ postId: String(post._id), notified });
      // Mesure Meta « Lead » = demande réellement mise en ligne (contact du site seulement). Jamais bloquant.
      try {
        // eslint-disable-next-line no-await-in-loop
        const lead = await require('../models/AdLead2210').findOne({ postId: post._id });
        if (lead) void require('../services/metaCapi0611').leadPublished(lead);
      } catch (_) { /* jamais bloquant */ }
    }
    // eslint-disable-next-line no-await-in-loop
    if (!(await Post.exists({ ownerId: owner, ...waitingFilter() }))) unregister(owner);
    if (out.length) logger.info(`[appOnly2712] ${out.length} demande(s) mise(s) en ligne (${via || 'app'}) pour ${owner}`);
  } catch (e) {
    logger.warn(`[appOnly2712] mise en ligne impossible pour ${owner} : ${e && e.message ? e.message : e}`);
  }
  return out;
}

/**
 * Appelé (sans attendre) à chaque requête connectée venue de l'APP : coût nul si personne n'attend.
 * `userId` = le profil connecté ; une demande du même propriétaire sous un autre de ses profils passe aussi.
 */
function onAppActivity(userId) {
  const id = String(userId || '');
  if (!id) return;
  const run = () => {
    const owners = waiting.get(id);
    if (!owners || !owners.size) return;
    for (const o of [...owners]) activateOwner(o, { via: 'session app' }).catch(() => {});
  };
  if (!loaded) { loadOnce().then(run).catch(() => {}); return; }
  run();
  if (Date.now() - loadedAt > RELOAD_MS) { loadedAt = Date.now(); loadOnce({ force: true }).then(run).catch(() => {}); }
}

/** Admin / retour arrière : met en ligne TOUTES les demandes en attente (ou compte seulement, dryRun). */
async function releaseAll({ dryRun = true } = {}) {
  const Post = require('../models/Post');
  const owners = (await Post.distinct('ownerId', { ...waitingFilter(), status: { $ne: 'closed' } })).map(String);
  if (dryRun) return { dryRun: true, owners: owners.length };
  const done = [];
  for (const o of owners) done.push(...await activateOwner(o, { via: 'admin' })); // eslint-disable-line no-await-in-loop
  return { dryRun: false, owners: owners.length, posts: done.length };
}

module.exports = {
  WHY, NOTE, enabled, originOf, mustWait, holdFields, isWaiting, waitingFilter, register, unregister, activateOwner, onAppActivity, releaseAll, loadOnce,
  _resetForTest: () => { waiting.clear(); loaded = false; loadedAt = 0; loading = null; },
  _waitingForTest: () => waiting,
};
