/**
 * pawPointsRoutes — v416 (refonte niveaux + récompenses, Daniel).
 *
 *   GET  /pawpoints/catalog   → niveaux, barème, récompenses abonnement (fixes)
 *                               + récompenses admin custom. PUBLIC.
 *   GET  /pawpoints/me        → mon état (points à vie + dépensables + niveau +
 *                               progression) + récompenses déjà réclamées. AUTH.
 *   POST /pawpoints/redeem/:id → échange. id = sub_* (abonnement, auto-appliqué,
 *                               1×/user) OU ObjectId (récompense admin custom).
 *
 * 100% ADDITIF. L'app + le site LISENT le catalogue → modif admin sans rebuild.
 */

const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const PawReward = require('../models/PawReward');
const PawRewardRedemption = require('../models/PawRewardRedemption');
const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const pawPoints = require('../services/pawPointsService');
// 611 (PAM) — rangs Chiot → Légende sur le total GAGNÉ (jamais le solde).
const ranks611 = require('../services/ranks611');
const { grantFreePeriod } = require('../services/subscriptionGrantService');
const logger = require('../utils/logger');

const router = express.Router();

const ROLE_TO_MODEL_NAME = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };

/**
 * v532 — identité complète d'un compte : son email et les identifiants de ses
 * TROIS documents de rôle. Un compte HoPetSit possède un document par rôle
 * (propriétaire / gardien / promeneur) reliés par l'email ; tout ce qui était
 * calculé sur le seul document du rôle actif (points, contributions,
 * récompenses déjà réclamées) « disparaissait » au changement de profil.
 */
async function _identity(userId, role) {
  const out = { email: '', ids: [] };
  try {
    const r = String(role || '').toLowerCase();
    const Model = r === 'walker' ? Walker : r === 'sitter' ? Sitter : Owner;
    const me = await Model.findById(userId).select('email name').lean();
    if (!me) return out;
    out.email = me.email || '';
    out.name = me.name || '';
    // v576 — les identifiants des profils frères viennent maintenant de
    // `utils/personScope` (bâti sur identityGroup) : il relie aussi les
    // comptes par `oldId`, que la recherche par e-mail seule laissait de côté
    // (anciens profils dont l'e-mail a changé). Même définition de « la
    // personne » que les amis, les blocages et les PawSpots.
    const { personIds } = require('../utils/personScope');
    out.ids = await personIds(userId);
    if (!out.ids.length) out.ids = [userId];
  } catch (_) { /* best-effort */ }
  return out;
}
const modelFor = (role) => {
  const r = String(role || '').toLowerCase();
  return r === 'walker' ? Walker : r === 'sitter' ? Sitter : Owner;
};

// 607 (ZOE) — barème lu dans le catalogue UNIQUE (pawPointsCatalog607).
// Les apps ≤ 606 traduisent `pawpoints_earn_<key>` et retombent sinon sur
// `label` (français) : on ne leur envoie que les 6 gains qu'elles savent
// traduire. 607+, site et admin : tout le barème.
const LEGACY_EARN_KEYS = ['spotCreated', 'photoAdded', 'spotValidated', 'usefulComment', 'correctReport', 'spotPopular'];
const _clientBuild = (req) => {
  const v = String((req && req.headers && req.headers['x-app-version']) || '').trim();
  if (!v) return null;
  const m = v.match(/(?:\+|^)(\d{1,6})$/);
  return m ? Number(m[1]) : null;
};
const isLegacyApp = (req) => {
  const b = _clientBuild(req);
  return b !== null && b < 607;
};
const earnRules = (req) => pawPoints.CATALOG607.EARN_RULES
  .filter((r) => !isLegacyApp(req) || LEGACY_EARN_KEYS.includes(r.key))
  .map((r) => ({ key: r.key, points: r.points, label: r.t.fr, icon: r.icon, limit: r.limit }));

// Niveaux exposés (avec index, label, seuil, couleur, emoji, bonus, perks).
const levelsList = () => pawPoints.LEVELS.map((l) => ({
  index: l.index, key: l.key, label: l.label, min: l.min,
  emoji: l.emoji, color: l.color, bonusPct: l.bonusPct, perks: l.perks,
}));

// ─── GET /catalog ───────────────────────────────────────────────────────────
router.get('/catalog', async (req, res) => {
  try {
    // 607 — plus aucune « réduction » : une récompense admin de type
    // `discount` n'est plus proposée (ni échangeable, cf. /redeem).
    const customRewards = (await PawReward.find({ isActive: true })
      .sort({ sortOrder: 1, cost: 1 }).lean())
      .filter((r) => (r.kind || 'discount') !== 'discount');
    res.json({
      // 607 (ZOE) — catalogue UNIQUE app / site / admin, textes 9 langues.
      catalog607: pawPoints.CATALOG607.buildCatalog607(pawPoints.LEVELS),
      // 611 (PAM) — les 5 rangs et leurs textes 9 langues (site + app).
      ranks611: ranks611.catalog(),
      // Apps ≤ 606 : seulement les paliers 30 / 30 / 90 jours (voir service).
      subscriptionRewards: pawPoints.SUBSCRIPTION_REWARDS,
      rewards: customRewards.map((r) => ({
        id: String(r._id), title: r.title, description: r.description || '',
        icon: r.icon || '🎁', cost: r.cost || 0, kind: r.kind || 'discount',
        valueLabel: r.valueLabel || '',
        soldOut: !!(r.stock && r.stock > 0 && (r.redeemedCount || 0) >= r.stock),
      })),
      levels: levelsList(),
      earnRules: earnRules(req),
      goldCreatorMin: pawPoints.GOLD_CREATOR_MIN,
    });
  } catch (e) {
    logger.error('[pawpoints/catalog]', e);
    res.status(500).json({ error: 'Erreur catalogue.' });
  }
});

// ─── 618 (ZOE, 19/10) — GET /pins (PUBLIC) ───────────────────────────────────
// Podium général du moment (3 personnes, sans staff ni test) + 1er Chef de
// meute (définitif). Instantané serveur de 60 s, même cache côté client/CDN.
router.get('/pins', async (req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=60');
    return res.json(await require('../services/pins618').publicPins());
  } catch (e) {
    logger.error('[pawpoints/pins]', e);
    return res.status(500).json({ error: 'Erreur pins.' });
  }
});

// ─── GET /me ─────────────────────────────────────────────────────────────────
router.get('/me', requireAuth, async (req, res) => {
  try {
    const role = req.user?.role || 'owner';
    const st = await pawPoints.getPawState(req.user.id, role);
    // v532 — identité complète du compte (email + les 3 documents de rôle).
    const me = await _identity(req.user.id, role);
    // v416 — stats contributions (design : "Tes contributions" + "Spots aimés").
    let contributions = 0;
    let spotsLiked = 0;
    try {
      const MapReport = require('../models/MapReport');
      const PawSpot = require('../models/PawSpot');
      // v532 — les contributions étaient comptées sur le seul document du rôle
      // actif : un PawSpot ajouté depuis le profil propriétaire n'apparaissait
      // plus après un changement de profil. On compte sur les 3 profils.
      const ids = me.ids.length ? me.ids : [req.user.id];
      contributions = await MapReport.countDocuments({ reporterId: { $in: ids } });
      const spots = await PawSpot.find({ creatorId: { $in: ids } }).select('likesCount').lean();
      spotsLiked = spots.reduce((s, x) => s + (Number(x.likesCount) || 0), 0);
    } catch (_) { /* best-effort */ }
    // Récompenses abonnement déjà réclamées (1×/user).
    // v532 — la limite « 1 fois par utilisateur » se basait sur l'id du
    // DOCUMENT DE RÔLE. Un même compte ayant trois profils (propriétaire /
    // gardien / promeneur), il suffisait de changer de profil pour réclamer
    // une troisième fois la même récompense. On déduplique sur l'email.
    const claimed = await PawRewardRedemption.find({
      ...(me?.email
        ? { userEmail: me.email }
        : { userId: req.user.id }),
      rewardKey: { $regex: '^(sub_|perk_)' },
      status: { $ne: 'cancelled' },
    }).select('rewardKey status').lean();
    // 607 — cadre doré obtenu (récompense perk_gold_frame), sur l'un des 3 profils.
    let goldFrame = false;
    try {
      const ids = me.ids.length ? me.ids : [req.user.id];
      goldFrame = (await Promise.all([Owner, Sitter, Walker].map((M) => M.exists({ _id: { $in: ids }, pawGoldFrame: true }))))
        .some(Boolean);
    } catch (_) { /* best-effort */ }
    // 607 — derniers gains d'activité (journal PawPointsEvent, la personne).
    let history = [];
    try {
      const PawPointsEvent = require('../models/PawPointsEvent');
      const pk = await _rankPersonKey(me.email, req.user.id);
      history = (await PawPointsEvent.find({ personKey: pk })
        .sort({ at: -1 }).limit(20).select('key points credited at').lean())
        .map((h) => ({ key: h.key, points: h.points, credited: h.credited, at: h.at }));
    } catch (_) { /* best-effort */ }
    res.json({
      points: st.lifetime,           // total à vie (= niveau)
      lifetime: st.lifetime,
      spendable: st.spendable,        // solde dépensable
      contributions,                  // nb de signalements créés
      spotsLiked,                     // total de likes sur mes PawSpots
      level: st.level,
      nextLevel: st.nextLevel,
      bonusPct: st.bonusPct,
      isGoldCreator: st.isGoldCreator,
      goldCreatorMin: st.goldCreatorMin,
      levels: levelsList(),
      earnRules: earnRules(req),
      claimedRewardKeys: claimed.map((c) => c.rewardKey),
      history,
      catalogVersion: 607,
      goldFrame,
      // 611 (PAM) — rang sur le total gagné + dernier rang dont la personne a
      // vu le message (l'app le montre une fois, puis POST /rank-seen).
      rank: ranks611.rankFor(st.lifetime),
      rankSeenLevel: await _rankSeenLevel(me.email, req.user.id),
      // 618 (ZOE) — pins de la personne (podium général, 1er Chef de meute).
      pins: await require('../services/pins618').pinsForUser(req.user.id)
        .catch(() => ({ podium: null, firstPackLeader: false })),
    });
  } catch (e) {
    logger.error('[pawpoints/me]', e);
    res.status(500).json({ error: 'Erreur points.' });
  }
});

// ─── 611 (PAM) — « D'où viennent mes points » ────────────────────────────────
// GET /pawpoints/history : les 30 derniers gains de LA PERSONNE CONNECTÉE
// (ses 3 profils), plus récents d'abord. Le passé sans trace n'est jamais
// reconstitué : une ligne « avant le journal » porte le reste du total.
router.get('/history', requireAuth, async (req, res) => {
  try {
    const role = req.user?.role || 'owner';
    const me = await _identity(req.user.id, role);
    const pk = await _rankPersonKey(me.email, req.user.id);
    const PawPointsLog611 = require('../models/PawPointsLog611');
    const PawPointsEvent = require('../models/PawPointsEvent');
    const logs = await PawPointsLog611.find({ personKey: pk }).sort({ at: -1 }).lean();
    // Gains d'activité (607 : Pionnier, profil complet, Balade, séries…) :
    // déjà journalisés dans PawPointsEvent (jamais en double dans le 611).
    const events = await PawPointsEvent.find({ personKey: pk }).sort({ at: -1 }).limit(60).lean();
    const items = [
      ...logs.map((l) => ({ key: l.key, points: l.points, at: l.at, doubled: l.doubled === true })),
      ...events.map((e) => ({ key: e.key, points: Number(e.credited || e.points || 0), at: e.at })),
    ].sort((a, b) => new Date(b.at) - new Date(a.at));
    const st = await pawPoints.getPawState(req.user.id, role);
    const traced = items.reduce((s, x) => s + (Number(x.points) || 0), 0);
    const before = Math.max(0, st.lifetime - traced);
    return res.json({
      items: items.slice(0, 30).map((x) => ({
        key: x.key, points: x.points, at: new Date(x.at).toISOString(),
        // 619 — présent seulement quand le ×2 Premium a joué (forme d'avant intacte).
        ...(x.doubled === true ? { doubled: true } : {}),
      })),
      beforeJournal: before, // points gagnés avant le journal (sans détail)
      journalSince: '2026-10-04',
      lifetime: st.lifetime,
    });
  } catch (e) {
    logger.error('[pawpoints/history]', e);
    return res.status(500).json({ error: 'Erreur historique.' });
  }
});

// ─── 611 (PAM) — message de passage de rang : une fois par personne ────────
async function _rankPersonKey(email, userId) {
  const { personKeyFromEmail } = require('../services/pawPointsActivity607');
  if ((await require('../utils/identityGroup').identityGroup(userId)).apart676) return `id:${userId}`; // 677 — jamais le journal de la vraie personne
  return personKeyFromEmail(email) || `id:${userId}`;
}
async function _rankSeenLevel(email, userId) {
  try {
    const PawRankSeen611 = require('../models/PawRankSeen611');
    const row = await PawRankSeen611.findOne({ personKey: await _rankPersonKey(email, userId) })
      .select('level').lean();
    return Math.max(1, Number(row?.level) || 1);
  } catch (_) {
    return 1;
  }
}

// POST /pawpoints/rank-seen {level} — « j'ai vu le message de ce rang ».
// Jamais au-delà du rang réel, jamais en arrière.
router.post('/rank-seen', requireAuth, async (req, res) => {
  try {
    const level = Number(req.body?.level);
    if (!Number.isInteger(level) || level < 1 || level > ranks611.RANKS.length) {
      return res.status(400).json({ error: 'INVALID_LEVEL' });
    }
    const role = req.user?.role || 'owner';
    const st = await pawPoints.getPawState(req.user.id, role);
    const real = ranks611.rankFor(st.lifetime).level;
    const me = await _identity(req.user.id, role);
    const personKey = await _rankPersonKey(me.email, req.user.id);
    const PawRankSeen611 = require('../models/PawRankSeen611');
    const target = Math.min(level, real);
    await PawRankSeen611.updateOne(
      { personKey, level: { $lt: target } },
      { $set: { level: target } },
    ).then(async (r) => {
      if (!r.matchedCount) {
        await PawRankSeen611.updateOne(
          { personKey },
          { $setOnInsert: { level: target } },
          { upsert: true },
        ).catch(() => {}); // doublon concurrent : déjà écrit
      }
    });
    return res.json({ ok: true, rankSeenLevel: await _rankSeenLevel(me.email, req.user.id) });
  } catch (e) {
    logger.error('[pawpoints/rank-seen]', e);
    return res.status(500).json({ error: 'Erreur rang.' });
  }
});

// ─── POST /checkin (607) ─────────────────────────────────────────────────────
// « Je suis là aujourd'hui » : série de 7 jours, profil complet, Pionnier.
// Le début de session (utils/activity590) le fait déjà pour toutes les apps ;
// l'app 607 l'appelle en ouvrant la page PawPoints pour afficher le gain.
router.post('/checkin', requireAuth, async (req, res) => {
  try {
    const role = String(req.user?.role || 'owner').toLowerCase();
    const awarded = await require('../services/pawPointsActivity607')
      .checkIn({ userId: req.user.id, role });
    res.json({ ok: true, awarded });
  } catch (e) {
    logger.error('[pawpoints/checkin]', e);
    res.status(500).json({ error: 'Erreur.' });
  }
});

// Débit atomique du solde dépensable (anti double-dépense).
async function spendPoints(Model, userId, cost, role) {
  // Backfill paresseux : si pawPointsSpendable absent, = pawPoints (à vie).
  await Model.updateOne(
    { _id: userId, pawPointsSpendable: { $exists: false } },
    [{ $set: { pawPointsSpendable: { $ifNull: ['$pawPoints', 0] } } }],
  ).catch(() => {});
  const debited = await Model.findOneAndUpdate(
    { _id: userId, pawPointsSpendable: { $gte: cost } },
    { $inc: { pawPointsSpendable: -cost } },
    { new: true },
  ).select('pawPointsSpendable');
  if (!debited) return null;
  // v532 — SANS CECI, LES MÊMES POINTS ÉTAIENT DÉPENSABLES TROIS FOIS. Le
  // débit ne touchait que le document du rôle actif ; les profils frères du
  // même compte gardaient leur solde intact, il suffisait de changer de profil
  // pour réclamer à nouveau la récompense. On aligne les trois documents
  // (le nouveau solde étant le plus bas, la synchro par MAX ne peut pas le
  // relever : on écrit donc explicitement la valeur débitée).
  try {
    const { syncPointsAcrossRoles } = require('../services/pawPointsService');
    const newBalance = Number(debited.pawPointsSpendable);
    const me = await Model.findById(userId).select('email pawPoints').lean();
    if (me?.email) {
      const mine677 = await require('../utils/identityGroup').personIds676(userId); // 677 — jamais le solde d'une autre personne de la même adresse
      await Promise.all(
        [Owner, Sitter, Walker].map((M) => M.updateOne(
          { email: me.email, _id: { $in: mine677 } },
          { $set: { pawPointsSpendable: newBalance } },
        ).catch(() => {})),
      );
      // Réaligne aussi le total À VIE (qui, lui, ne baisse jamais).
      await syncPointsAcrossRoles(userId, role);
    }
  } catch (_) { /* best-effort : le débit principal a déjà eu lieu */ }
  return Number(debited.pawPointsSpendable);
}

/**
 * v532 — remboursement des points quand l'octroi de la récompense échoue.
 * Doit toucher les TROIS profils, comme le débit : sinon le solde du rôle
 * actif remontait mais restait plus bas sur les autres, et la synchro par MAX
 * les réalignait ensuite… en rendant les points là où ils n'avaient pas été
 * repris. On recrédite partout la même valeur.
 */
async function _refundPoints(userId, role, cost) {
  try {
    const Model = modelFor(role);
    const back = await Model.findByIdAndUpdate(
      userId,
      { $inc: { pawPointsSpendable: Number(cost) || 0 } },
      { new: true },
    ).select('email pawPointsSpendable');
    if (!back?.email) return;
    const mine677 = await require('../utils/identityGroup').personIds676(userId); // 677
    await Promise.all(
      [Owner, Sitter, Walker].map((M) => M.updateOne(
        { email: back.email, _id: { $in: mine677 } },
        { $set: { pawPointsSpendable: Number(back.pawPointsSpendable) || 0 } },
      ).catch(() => {})),
    );
  } catch (e) {
    logger.error('[pawpoints] remboursement des points échoué', e);
  }
}

const _redeemLocks = new Set();

// ─── POST /redeem/:id ─────────────────────────────────────────────────────────
router.post('/redeem/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const role = String(req.user?.role || 'owner').toLowerCase();
    const userModel = ROLE_TO_MODEL_NAME[role] || 'Owner';
    const Model = modelFor(role);

    // 607 — anciennes réductions en % : plus échangeables (celles déjà
    // échangées restent valables au prochain achat, cf. snapshot).
    if (pawPoints.CATALOG607.isLegacyDiscountId(id)) {
      return res.status(410).json({ error: 'Récompense retirée.', code: 'REWARD_RETIRED' });
    }

    // ── Récompense du CATALOGUE 607 (code-définie) ─────────────────────────
    const catReward = pawPoints.CATALOG607.rewardById(id);
    if (catReward) {
      const ident = await _identity(req.user.id, role);
      // 607 — double clic / deux requêtes en même temps : un seul échange à la
      // fois par personne (le contrôle « déjà obtenu » puis le débit ne sont
      // pas atomiques ensemble).
      const lockKey = `${(ident.email || req.user.id)}`;
      if (_redeemLocks.has(lockKey)) {
        return res.status(409).json({ error: 'Échange déjà en cours.', code: 'IN_PROGRESS' });
      }
      _redeemLocks.add(lockKey);
      try {
      if (catReward.once) {
        // 1×/personne — dédup sur l'EMAIL (v532), pas sur le document de rôle.
        const already = await PawRewardRedemption.findOne({
          ...(ident.email ? { userEmail: ident.email } : { userId: req.user.id }),
          rewardKey: catReward.id,
          status: { $ne: 'cancelled' },
        }).lean();
        if (already) {
          return res.status(409).json({ error: 'Récompense déjà utilisée.', code: 'ALREADY_CLAIMED' });
        }
      }
      const newBalance = await spendPoints(Model, req.user.id, catReward.cost, role);
      if (newBalance === null) {
        return res.status(400).json({ error: 'Pas assez de PawPoints.', code: 'INSUFFICIENT' });
      }
      let grantedUntil = null;
      try {
        if (catReward.kind === 'free_days') {
          // Palier PawFollow : l'app ≤ 606 pouvait choisir PawSpot à la place.
          const asked = typeof req.body?.plan === 'string' ? req.body.plan : '';
          const plan = catReward.plan === 'monthly' && ['monthly', 'pawspot'].includes(asked)
            ? asked : catReward.plan;
          const sub = await grantFreePeriod({ userId: req.user.id, role, plan, days: catReward.days });
          grantedUntil = sub && (sub.premiumExpiry || sub.pawspotExpiry || sub.currentPeriodEnd) || null;
        } else if (catReward.kind === 'pawboost') {
          const now = new Date();
          const u = await Model.findById(req.user.id).select('boostExpiry boostTier');
          if (!u) throw new Error('profil introuvable');
          const base = u.boostExpiry && new Date(u.boostExpiry) > now ? new Date(u.boostExpiry) : now;
          u.boostExpiry = new Date(base.getTime() + catReward.days * 86400000);
          if (!u.boostTier) u.boostTier = catReward.boostTier || 'bronze';
          await u.save();
          grantedUntil = u.boostExpiry;
        } else if (catReward.kind === 'avatar_frame') {
          // Les 3 profils de la personne (même e-mail).
          const ids = ident.ids && ident.ids.length ? ident.ids : [req.user.id];
          await Promise.all([Owner, Sitter, Walker].map((M) => M.updateMany(
            { _id: { $in: ids } }, { $set: { pawGoldFrame: true } },
          ).catch(() => {})));
        } else {
          throw new Error(`type inconnu ${catReward.kind}`);
        }
      } catch (e) {
        logger.error('[pawpoints/redeem] grant failed, refunding', e);
        await _refundPoints(req.user.id, role, catReward.cost);
        return res.status(500).json({ error: 'Échec de l\'application, points remboursés.' });
      }
      const me = await Model.findById(req.user.id).select('name email').lean();
      const redemption = await PawRewardRedemption.create({
        rewardKey: catReward.id,
        title: catReward.t.fr,
        cost: catReward.cost,
        userId: req.user.id, userModel, role,
        userName: me?.name || '', userEmail: me?.email || '',
        status: 'fulfilled',
        snapshot: { id: catReward.id, kind: catReward.kind, days: catReward.days || 0, plan: catReward.plan || '', catalog: 607 },
      });
      logger.info(`🎁 [pawpoints] redeem ${catReward.id} (-${catReward.cost}) → ${role}:${req.user.id}`);
      return res.json({
        ok: true, newBalance, applied: 'fulfilled', grantedUntil,
        redemptionId: String(redemption._id),
        reward: { id: catReward.id, kind: catReward.kind, cost: catReward.cost },
      });
      } finally {
        _redeemLocks.delete(lockKey);
      }
    }

    // ── Récompense ADMIN custom (ObjectId) ──────────────────────────────────
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ error: 'Récompense indisponible.' });
    }
    const reward = await PawReward.findById(id);
    // 607 — plus aucune réduction échangeable (même règle que le catalogue).
    if (!reward || !reward.isRedeemable() || (reward.kind || 'discount') === 'discount') {
      return res.status(404).json({ error: 'Récompense indisponible.' });
    }
    const newBalance = await spendPoints(Model, req.user.id, reward.cost, role);
    if (newBalance === null) {
      return res.status(400).json({ error: 'Pas assez de PawPoints.', code: 'INSUFFICIENT' });
    }

    // v450 — Daniel : « vérifie que les récompenses fonctionnent ». RACINE :
    // une récompense admin custom de type `subscription`/`boost` débitait les
    // points mais ne créait qu'une redemption `pending` JAMAIS honorée
    // automatiquement → l'utilisateur perdait ses points pour rien. On
    // OCTROIE désormais immédiatement (comme les récompenses abo intégrées) :
    //   subscription → grantFreePeriod (jours d'abo offerts)
    //   boost        → prolonge boostExpiry du user
    //   discount/badge/goodie → reste 'pending' (réduction consommée à l'achat
    //   ou remise/goodie traités à la main par l'admin).
    let applied = 'pending';
    try {
      if (reward.kind === 'subscription' && reward.plan) {
        await grantFreePeriod({
          userId: req.user.id,
          role,
          plan: reward.plan,
          days: Number(reward.intervalDays) || 30,
        });
        applied = 'fulfilled';
      } else if (reward.kind === 'boost') {
        const now = new Date();
        const u = await Model.findById(req.user.id).select('boostExpiry boostTier');
        if (u) {
          const base = u.boostExpiry && new Date(u.boostExpiry) > now
            ? new Date(u.boostExpiry) : now;
          u.boostExpiry = new Date(base.getTime() + (Number(reward.intervalDays) || 7) * 86400000);
          if (reward.boostTier) u.boostTier = reward.boostTier;
          await u.save();
          applied = 'fulfilled';
        }
      }
    } catch (e) {
      // Octroi échoué → on rembourse les points dépensés.
      logger.error('[pawpoints/redeem] admin reward grant failed, refunding', e);
      await _refundPoints(req.user.id, role, reward.cost);
      return res.status(500).json({ error: 'Échec de l\'application, points remboursés.' });
    }

    reward.redeemedCount = (reward.redeemedCount || 0) + 1;
    await reward.save();
    const me = await Model.findById(req.user.id).select('name email').lean();
    const redemption = await PawRewardRedemption.create({
      rewardId: reward._id, title: reward.title, cost: reward.cost,
      userId: req.user.id, userModel, role,
      userName: me?.name || '', userEmail: me?.email || '',
      status: applied,
      snapshot: {
        kind: reward.kind, plan: reward.plan, intervalDays: reward.intervalDays,
        boostTier: reward.boostTier, valueLabel: reward.valueLabel,
      },
    });
    logger.info(`🎁 [pawpoints] redeem "${reward.title}" (-${reward.cost}) → ${role}:${req.user.id} (${applied})`);
    return res.json({
      ok: true, newBalance, applied,
      redemptionId: String(redemption._id),
      reward: { id: String(reward._id), title: reward.title, cost: reward.cost },
    });
  } catch (e) {
    logger.error('[pawpoints/redeem]', e);
    res.status(500).json({ error: 'Erreur échange.' });
  }
});

module.exports = router;
