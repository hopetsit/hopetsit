/**
 * Friend Routes — Phase 4 (Social).
 *
 * Endpoints:
 *   GET    /              → list my accepted friends
 *   GET    /requests      → list pending requests (incoming + outgoing)
 *   POST   /request       → send a friend request to { targetId, targetRole }
 *   POST   /:id/accept    → accept a pending request addressed to me
 *   POST   /:id/decline   → decline a pending request addressed to me
 *   DELETE /:id           → unfriend (works in either direction)
 *   POST   /:id/share     → toggle my position-sharing flag for this friend
 *
 * All endpoints require auth. Per-side sharing flag lets each user control
 * whether the other can see their live location (Phase 4.3 sockets).
 */
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const Friendship = require('../models/Friendship');
const Owner = require('../models/Owner');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const logger = require('../utils/logger');
// v526 — un humain = jusqu'à 3 docs de rôle (email/oldId). Les amitiés
// référencent UN doc précis → toutes les lectures « par personne » doivent
// matcher le groupe complet, sinon l'ami disparaît dès qu'il change de rôle.
const { identityGroup, sameDocs676, mainDocs676, apartIds676 } = require('../utils/identityGroup');
/** 677 — ces deux profils sont-ils à la même personne ? (identityGroup ne dit « oui » à un profil créé à part que pour les siens) */
const samePersonNow676 = async (a, b) => {
  const g = await identityGroup(String(a));
  return g.set.has(String(b)) || !(g.apart676 || (await identityGroup(String(b))).apart676);
};
// v576 — Daniel : « les amis ne sont pas synchronisés dans les rôles ». Une
// amitié appartient à la PERSONNE, pas au profil : on lit sur le groupe des
// deux côtés et on n'affiche qu'UNE entrée par humain (jamais une par rôle).
// `personIndex` résout N personnes en 6 requêtes (voir utils/personScope.js).
const { personIds, personIndex } = require('../utils/personScope');
// v584 — règles de visibilité de la carte (amis seulement, floutage, test /
// staff, drapeaux d'épingle), partagées avec /sitters/nearby, /walkers/nearby.
const mapVisibility = require('../utils/mapVisibility');
// v584 (25/09) — état vrai du direct d'un ami (live / signal perdu / vu il y a).
const { liveState } = require('../utils/liveState');

const router = express.Router();

// 02/10/2026 (NEO, fuite relevée par LEO) — une « ville » qui est un e-mail,
// une adresse web, un numéro ou plus de 60 caractères n'est JAMAIS renvoyée
// par ces routes (liste d'amis, demandes, recherche, carte) : même filtre que
// les routes publiques (utils/publicCity607). La donnée en base n'est pas touchée.
router.use((req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => {
    try { require('../utils/publicCity607').scrubCities(body); } catch (_) { /* jamais bloquant */ }
    return json(body);
  };
  next();
});

/**
 * v576 — déduplique une liste d'amitiés PAR PERSONNE.
 *
 * Deux amitiés peuvent relier les mêmes humains sous des couples de rôles
 * différents (je l'ai ajouté en propriétaire, il m'a ajouté en gardien avant
 * que la détection cross-rôle n'existe). L'app affichait alors deux fois la
 * même personne. On garde une seule entrée : la plus « avancée » (acceptée
 * avant en attente) puis la plus récente.
 *
 * Écarte aussi les amitiés où les DEUX côtés sont moi (résidus d'avant la
 * détection « impossible d'être ami avec soi-même »).
 *
 * @returns {Promise<{ kept: Array, index: Map }>}
 */
async function dedupeFriendshipsByPerson(friendships, mySet) {
  const others = [];
  for (const f of friendships) {
    const iAmRequester = mySet.has(String(f.requesterId));
    others.push(String(iAmRequester ? f.addresseeId : f.requesterId));
  }
  const index = await personIndex(others);
  const rank = (f) => (f.status === 'accepted' ? 2 : f.status === 'pending' ? 1 : 0);
  const byPerson = new Map();
  for (const f of friendships) {
    const iAmRequester = mySet.has(String(f.requesterId));
    const otherId = String(iAmRequester ? f.addresseeId : f.requesterId);
    // Mes propres profils frères ne sont pas des amis.
    if (mySet.has(otherId)) continue;
    const entry = index.get(otherId);
    if (entry && entry.ids.some((id) => mySet.has(id))) continue;
    const key = entry ? entry.key : `i:${otherId}`;
    const prev = byPerson.get(key);
    if (
      !prev
      || rank(f) > rank(prev)
      || (rank(f) === rank(prev)
        && new Date(f.updatedAt || f.createdAt || 0)
          > new Date(prev.updatedAt || prev.createdAt || 0))
    ) {
      byPerson.set(key, f);
    }
  }
  return { kept: [...byPerson.values()], index };
}

const ROLE_TO_MODEL_NAME = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const MODEL_BY_NAME = { Owner, Sitter, Walker };

function me(req) {
  return {
    id: req.user.id,
    role: req.user.role,
    model: ROLE_TO_MODEL_NAME[req.user.role] || 'Owner',
  };
}

// v416 — Daniel : "le suivi en direct doit rester allumé même quand l'app est
// fermée de force". Le SERVICE DE FOND Android (isolate séparé qui survit au
// swipe-kill) ne peut pas tenir une connexion socket → il POST sa position ici
// toutes les ~15 s avec son Bearer token. On relaie aux amis/famille via la
// MÊME logique que le handler socket (relayLivePosition). { lat, lng, city?,
// offline? }. offline:true = je coupe le partage (équiv. map:go-offline).
// v565 — point 23 (contrat §8) : accepte aussi `duration` ∈ '1h' | '4h' |
// 'until_stop' (défaut until_stop, appliquée à la session en cours) et
// `heartbeat: true` (sans lat/lng = simple battement : prolonge `lastSeenAt`
// et rejoue la dernière position aux amis). Le serveur ne coupe jamais le
// partage de lui-même ; seule `offline:true` (ou la fin de la durée) l'arrête.
// v589 — état du direct de la personne (3 profils, tous appareils). L'app le
// lit à l'ouverture et au retour au premier plan : un direct lancé sur un
// autre téléphone s'affiche allumé, un arrêt fait ailleurs s'affiche éteint.
// v589 — « qui suit mon direct » : le téléphone qui suit le signale et le
// rafraîchit (toutes les ~60 s) ; la personne suivie reçoit le NOMBRE
// (`map:followers`). Voir utils/followers589.js.
router.post('/follow-presence', requireAuth, async (req, res) => {
  try {
    const targetId = String((req.body && req.body.targetId) || '').trim();
    const on = !(req.body && (req.body.on === false || req.body.on === 'false'));
    if (!/^[a-f0-9]{24}$/i.test(targetId)) return res.status(400).json({ error: 'targetId required.' });
    const f = require('../utils/followers589');
    const [targetIds, myIds] = await Promise.all([personIds(targetId), personIds(me(req).id)]);
    const n = f.touch(f.personKey(targetIds), f.personKey(myIds), on, Date.now(), me(req).id);
    try {
      const { emitToUser } = require('../sockets/emitter');
      const g = await identityGroup(targetId);
      // 610 — et QUI me suit (prénom, photo) : `list` (app ≥ 610) et `names`
      // (app 605–609, prénoms seulement). `count` inchangé.
      let list = [];
      try {
        const friendIds = await _friendIdsOf(targetId);
        list = await require('../utils/followersList610').followersOf(targetIds, { friendIds });
      } catch (_) { list = []; }
      for (const d of g.docs) {
        emitToUser(String(d.model || 'Owner').toLowerCase(), d.id, 'map:followers', {
          count: n,
          list,
          names: list.map((x) => x.name),
        });
      }
    } catch (_) {/* prévenir est un plus, pas une condition */}
    return res.json({ ok: true, count: n });
  } catch (e) {
    logger.error('[friends/follow-presence]', e);
    return res.status(500).json({ error: 'Unable to record follow presence.' });
  }
});

// v604 (PAM) — « Arrêter de suivre » depuis la PawMap : termine MON sens de
// suiveur envers [targetId] dans chaque conversation qui nous relie (règle
// de ZOE, scope 'following'). Suivi mutuel : son suivi à lui continue. Les
// deux téléphones reçoivent `message:updated` + `pawfollow:state`.
router.post('/follow-stop', requireAuth, async (req, res) => {
  try {
    const targetId = String((req.body && req.body.targetId) || '').trim();
    if (!/^[a-f0-9]{24}$/i.test(targetId)) return res.status(400).json({ error: 'targetId required.' });
    const ended = await require('../utils/followStop604').stopFollowing({ userId: me(req).id, targetId });
    return res.json({ ok: true, ended });
  } catch (e) {
    logger.error('[friends/follow-stop]', e);
    return res.status(500).json({ error: 'Unable to stop following.' });
  }
});

router.get('/live-state', requireAuth, async (req, res) => {
  try {
    const state = await require('../utils/liveDevices589').getMyLiveState(me(req).id);
    // v589 — nombre de personnes qui suivent mon direct en ce moment.
    try {
      const f = require('../utils/followers589');
      const mine = await personIds(me(req).id);
      state.followers = f.count(f.personKey(mine));
      // 610 — QUI me suit : `followerList` (app ≥ 610), `followerNames`
      // (app 605–609). `followers` reste le NOMBRE (apps ≤ 609).
      const friendIds = await _friendIdsOf(me(req).id);
      state.followerList = await require('../utils/followersList610').followersOf(mine, { friendIds });
      state.followerNames = state.followerList.map((x) => x.name);
    } catch (_) {
      if (typeof state.followers !== 'number') state.followers = 0;
      state.followerList = [];
      state.followerNames = [];
    }
    return res.json(state);
  } catch (e) {
    logger.error('[friends/live-state]', e);
    return res.status(500).json({ error: 'Unable to read live state.' });
  }
});

// 632 (PAM) — travail d'après-réponse de /live-position, par personne : un
// arrêt l'attend (3 s au plus) pour ne jamais être écrasé par lui.
const _liveWork632 = new Map();
function trackLiveWork632(userId, p) {
  const id = String(userId);
  const prev = _liveWork632.get(id) || Promise.resolve();
  const next = Promise.all([prev, p]).then(() => undefined, () => undefined);
  _liveWork632.set(id, next);
  next.then(() => { if (_liveWork632.get(id) === next) _liveWork632.delete(id); });
}
async function waitLiveWork632(userId) {
  // Les 3 profils de la personne (contrôle ZOE) : un arrêt envoyé depuis un
  // autre profil attend aussi le travail en cours.
  let ids = [String(userId)];
  try {
    const g = await identityGroup(userId);
    if (g && Array.isArray(g.ids) && g.ids.length) ids = g.ids.map(String);
  } catch (_) { /* profil seul */ }
  const ps = ids.map((id) => _liveWork632.get(id)).filter(Boolean);
  if (!ps.length) return undefined;
  return Promise.race([Promise.all(ps), new Promise((r) => { const t = setTimeout(r, 3000); if (t.unref) t.unref(); })]);
}

router.post('/live-position', requireAuth, async (req, res) => {
  try {
    const { relayLivePosition, getLiveSession, describeLiveSession } = require('../sockets/mapSocket');
    const u = me(req);
    const { lat, lng, city, offline, duration, heartbeat } = req.body || {};
    const liveDevices = require('../utils/liveDevices589');
    if (offline === true || offline === 'true') {
      // 632 (contrôle ZOE) — arrêt CONDITIONNEL (relance tardive, balade
      // orpheline, renvoi « vestige ») : ignoré si la balade est tenue par
      // un AUTRE téléphone de la personne, pour ne pas couper sa vraie balade.
      const b = req.body || {};
      if (b.onlyIfMine === true || b.onlyIfMine === 'true') {
        const reqDev = require('../utils/liveTakeover611').deviceIdOfReq(req);
        const holder = await liveDevices.liveHolderDevice(u.id);
        if (reqDev && holder && holder !== reqDev) {
          return res.json({ ok: true, offline: false, ignored: true, heldElsewhere: true });
        }
      }
      // 632 — le travail d'après-réponse d'une position encore en cours
      // (« balade commencée » en base, relais) se termine AVANT l'arrêt :
      // sinon il pouvait réécrire « en cours » par-dessus l'arrêt.
      await waitLiveWork632(u.id);
      // v589 — arrêt VOULU : coupe les 3 profils et prévient les autres
      // appareils (avant : seul le profil actif, et Android le relançait).
      await liveDevices.stopEverywhere(u.id);
      return res.json({ ok: true, offline: true });
    }
    // 611 (PAM) — Balade reprise sur un autre téléphone : les positions
    // tardives de l'ancien (app ouverte ou service de fond) sont ignorées ;
    // `stopped` fait taire le service de fond des apps déjà installées.
    const takeover611 = require('../utils/liveTakeover611');
    const deviceId = takeover611.deviceIdOfReq(req);
    if (takeover611.isDisplaced(u.id, deviceId)) {
      return res.json({ ok: true, ignored: true, stopped: true, takenOver: true });
    }
    // v589 — le service de fond Android (aucun en-tête X-App-Version) ne peut
    // plus rallumer un direct que la personne a arrêté sur un autre appareil.
    const foreground = liveDevices.isForegroundRequest(req);
    if (!foreground && await liveDevices.isStoppedByUser(u.id)) {
      return res.json({ ok: true, ignored: true, stopped: true });
    }
    // 632 (PAM, 01/11/2026) — Daniel (Condado de Alhama, vidéos 13 h 59-
    // 14 h 04) : pilule « Connexion… » plus d'une minute, puis retombée en
    // pleine balade. Mesuré en production (+testwalker, 5 amis) : 2,1-2,6 s
    // par position, dont ~1,5 s de base (3 profils, écriture de la position,
    // liste des amis à prévenir, une requête « famille » PAR ami). Le temps
    // grandit avec le nombre d'amis et la qualité du réseau. La session RAM
    // fait foi pour la confirmation : on la touche, on RÉPOND, puis on écrit
    // la base et on prévient les amis sans faire attendre le téléphone.
    const la = Number(lat);
    const ln = Number(lng);
    const hasPos = Number.isFinite(la) && Number.isFinite(ln) && !(la === 0 && ln === 0);
    const isHeartbeat = heartbeat === true || heartbeat === 'true';
    if (!hasPos && !isHeartbeat) {
      return res.status(400).json({ error: 'lat and lng are required.' });
    }
    const hadSession = !!getLiveSession(u.id);
    // Le relais touche la session RAM de façon SYNCHRONE (avant son 1er
    // `await`) : elle existe dès le retour de cet appel.
    const relayP = hasPos
      ? relayLivePosition({ userId: u.id, role: u.role, lat: la, lng: ln, city, duration })
      : relayLivePosition({ userId: u.id, role: u.role, duration, heartbeat: true });
    // Rejet capturé TOUT DE SUITE : une promesse rejetée sans gestionnaire
    // ferait tomber le processus Node pendant l'attente ci-dessous.
    const relayDone = relayP.then(() => null, (e) => e);
    if (hasPos) takeover611.noteDevice(getLiveSession(u.id), deviceId); // 611
    const session = describeLiveSession(getLiveSession(u.id));
    res.json(hasPos ? { ok: true, session } : { ok: true, heartbeat: true, session });
    // Après la réponse : début du direct en base + annonce aux autres
    // appareils (avec l'appareil qui diffuse, 632) + relais aux amis.
    const work = Promise.resolve()
      .then(async () => {
        const started = foreground
          ? await liveDevices.markStartedByUser(u.id, { role: u.role })
          : null;
        const relayErr = await relayDone;
        if (relayErr) logger.error('[friends/live-position] relais', relayErr);
        if (hasPos && started && (started.restarted || !hadSession)) {
          liveDevices.announceStarted(started.docs, { role: u.role, userId: u.id, deviceId });
        }
      })
      .catch((e) => logger.error('[friends/live-position] après réponse', e));
    trackLiveWork632(u.id, work);
    return undefined;
  } catch (e) {
    logger.error('[friends/live-position]', e);
    return res.status(500).json({ error: 'Unable to relay live position.' });
  }
});

// 611 (PAM) — « Passer en direct sur ce téléphone » (Cam, 04/10) : la Balade
// qui tourne sur un AUTRE appareil de la personne passe sur celui-ci, d'un
// seul geste, sans perdre ses suiveurs. Voir utils/liveTakeover611.js.
router.post('/live-takeover', requireAuth, async (req, res) => {
  try {
    const u = me(req);
    const takeover611 = require('../utils/liveTakeover611');
    const deviceId = takeover611.deviceIdOfReq(req);
    if (!deviceId) return res.status(400).json({ error: 'DEVICE_ID_REQUIRED' });
    const r = await takeover611.takeOver({ userId: u.id, role: u.role, deviceId });
    return res.json(r);
  } catch (e) {
    logger.error('[friends/live-takeover]', e);
    return res.status(500).json({ error: 'Unable to take over live.' });
  }
});

// v497 — Daniel : « icône rose = membres PawMap proches, TOUS RÔLES ». Choix
// produit retenu : n'importe quel membre voit les autres membres ABONNÉS
// (PawSpot / Premium / PawFollow / staff) proches — owners INCLUS — gated côté
// app sur l'abo du VIEWER. (Avant, seul un owner voyait les sitters/walkers via
// /sitters|walkers/nearby → ne couvrait pas owner↔owner.) Confidentialité : on
// n'expose QUE les membres ayant eux-mêmes un abo actif (pas tout le monde).
//   GET /friends/members/nearby?lat=&lng=&radiusInMeters=
// Placé AVANT les routes /:id pour ne pas être éclipsé par un param.
// v551 — Daniel : « masquer mon profil sur la carte … sauf ses amis ».
// Renvoie l'ensemble des ids (string) des amis ACCEPTÉS du viewer, pour que
// quelqu'un qui s'est masqué reste visible de ses amis.
// v576 — CROSS-RÔLE. Ce helper ne matchait que l'id du rôle ACTIF : un ami
// ajouté depuis le profil propriétaire n'était pas reconnu comme ami depuis le
// profil gardien, donc un membre qui s'était masqué de la carte disparaissait
// aussi pour ses amis (v551 promettait l'inverse). On matche le groupe complet
// des deux côtés : mes 3 ids, et TOUS les ids de rôle de chaque ami.
async function _friendIdsOf(userId) {
  // v584 — déplacé dans utils/mapVisibility.js (partagé, testé).
  return mapVisibility.friendIdsOf(userId);
}

// 620 (ZOE) — prix PAR SERVICE (« 18 €/jour », « 12 €/visite », « 10 €/balade »).
const prices620 = require('../utils/prices620');

// v604 (PAM) — tarif le plus bas d'un rôle (même règle que la couche monde).
function rolePriceFrom604(d, role) {
  const nums = [];
  if (role === 'walker' && Array.isArray(d.walkRates)) {
    for (const w of d.walkRates) {
      if (w && w.enabled !== false && Number(w.basePrice) > 0) nums.push(Number(w.basePrice));
    }
  }
  if (Number(d.hourlyRate) > 0) nums.push(Number(d.hourlyRate));
  if (Number(d.dailyRate) > 0) nums.push(Number(d.dailyRate));
  return nums.length ? Math.min.apply(null, nums) : 0;
}

// v605 — Daniel (30/09) : un gardien qui n'a mis QUE des tarifs à la semaine
// ou au mois (ex. GIRMA, 100 €/sem) n'avait aucune bulle. `priceFrom` reste
// inchangé (heure / jour / balade) pour que les apps ≤ 604 n'affichent jamais
// « 100 € » sans unité ; le repli part dans un champ SÉPARÉ, lu par le site et
// l'app ≥ 605 : { amount, unit: 'week' | 'month' }.
function rolePriceAlt605(d, role, priceFrom) {
  if (role !== 'sitter' || Number(priceFrom) > 0 || !d) return null;
  if (Number(d.weeklyRate) > 0) return { amount: Number(d.weeklyRate), unit: 'week' };
  if (Number(d.monthlyRate) > 0) return { amount: Number(d.monthlyRate), unit: 'month' };
  return null;
}

// 655 — P3 : badge Top d'un rôle (le prix affiché inclut 15 % au lieu de 20 %).
function topFields655(doc, role) {
  if (role === 'sitter') return { isTopSitter: doc.isTopSitter === true };
  if (role === 'walker') return { isTopWalker: doc.isTopWalker === true };
  return {};
}

// 655 (PAM) — prix « dès » frais compris pour le propriétaire : même base que `priceFrom` de l'épingle,
// + 20 % (15 % pour un Top du rôle). 0 pour un propriétaire ou sans tarif.
function ownerPrice655(doc, role, base) {
  if (role !== 'sitter' && role !== 'walker') return 0;
  const top = role === 'sitter' ? doc.isTopSitter === true : doc.isTopWalker === true;
  return require('../utils/pricing').ownerPriceFrom655(base, top, require('../utils/serviceCurrency667').currencyOfProfile(doc)); // 667 : won / yen à l'unité
}

router.get('/members/nearby', requireAuth, async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radius = Math.min(
      parseInt(req.query.radiusInMeters, 10) || 25000,
      50000,
    );
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'lat and lng are required.' });
    }
    const now = new Date();
    const u = me(req);
    const UserSubscription = require('../models/UserSubscription');

    // Identités du VIEWER (pour s'exclure soi-même sur les 3 rôles).
    const ViewerModel = MODEL_BY_NAME[u.model] || Owner;
    const viewer = await ViewerModel.findById(u.id)
      .select('email oldId')
      .lean();
    const selfEmail = viewer?.email || null;
    const selfOldId = viewer?.oldId != null ? String(viewer.oldId) : null;

    // ZOE 05/12 — oracle du rayon : requête élargie de la marge du floutage ; le rayon
    // demandé est jugé plus bas sur le point AFFICHÉ (non-amis) ou exact (amis).
    const { QUERY_MARGIN_M_655, keepInRadius655 } = require('../utils/coarseLocation');
    const { haversineKm: hav655 } = require('../utils/searchRadius');
    const geo = {
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: radius + QUERY_MARGIN_M_655,
        },
      },
    };
    const sel =
      'name avatar profilePicture location mapBoostExpiry mapBoostTier ' +
      'isStaff isOnline oldId email verified preferences.hideFromMap preferences.mapVisibility lastSeenAt ' +
      // v584 — drapeaux d'épingle (PawBoost, identité vérifiée, dispo du jour).
      'boostExpiry kycStatus identityVerification.status availableDates ' +
      'unavailableDates availableTimeSlots availableDays '
      // v585 — position de profil + fraîcheur (utils/personMapPosition.js).
      + '+homeLocation +positionFromCity city updatedAt createdAt '
      // v604 (PAM) — Daniel : « vérifie que les doubles et triples bulles
      // s'affichent avec les prix ». Cette couche (membres abonnés proches)
      // PRIME sur la couche monde et ne renvoyait AUCUN tarif : un gardien +
      // promeneur abonné n'avait ni bulle duo ni bulle simple.
      + 'hourlyRate dailyRate weeklyRate monthlyRate walkRates currency country countryCode rating reviewsCount '
      + 'visitRate visitDurationMinutes ' // 620 — prix par visite
      // 611 (PAM) — rang : PawPoints gagnés depuis toujours.
      + 'pawPoints '
      // 655 — P3 : badge Top (commission 15 % au lieu de 20 % sur le prix affiché).
      + 'isTopSitter isTopWalker '
      // 655 (PAM) — présentation vidéo (vue publique posée plus bas ; publicId ne sort jamais).
      + 'presentationVideo655';
    // v565 §6 — présence RÉELLE (sockets connectés, identité complète), plus
    // le champ figé `isOnline` du doc. Index construit une fois par requête.
    let presenceIdx = null;
    try {
      const { buildPresenceIndex } = require('../sockets/emitter');
      presenceIdx = await buildPresenceIndex();
    } catch (_) { presenceIdx = null; }
    const { isIdentityOnline } = require('../sockets/emitter');
    // v551 — un membre masqué reste visible de ses amis.
    const friendIds = await _friendIdsOf(u.id);
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find(geo).select(sel).limit(80).lean(),
      Sitter.find(geo).select(sel).limit(80).lean(),
      Walker.find(geo).select(sel).limit(80).lean(),
    ]);
    const tagged = [
      ...owners.map((d) => ({ d, role: 'owner' })),
      ...sitters.map((d) => ({ d, role: 'sitter' })),
      ...walkers.map((d) => ({ d, role: 'walker' })),
    ];

    // Premium via abonnement (Premium / PawFollow individuel / Famille) — batch.
    const ids = tagged.map((t) => t.d._id);
    let subSet = new Set();
    // v556 — halos par abonnement (Daniel : « or+noir Premium, violet
    // PawFollow, jaune PawSpot, sinon couleur du rôle ») : on distingue
    // désormais Premium et PawFollow au lieu d'un seul drapeau fourre-tout.
    const premiumOnlySet = new Set();
    const pawFollowSet = new Set();
    try {
      const subs = await UserSubscription.find({
        userId: { $in: ids },
        $or: [
          { premiumExpiry: { $gt: now } },
          { currentPeriodEnd: { $gt: now } },
          { familyExpiry: { $gt: now } },
        ],
      })
        .select('userId premiumExpiry currentPeriodEnd familyExpiry')
        .lean();
      subSet = new Set(subs.map((s) => String(s.userId)));
      for (const s of subs) {
        const id = String(s.userId);
        if (s.premiumExpiry && new Date(s.premiumExpiry) > now) premiumOnlySet.add(id);
        if ((s.currentPeriodEnd && new Date(s.currentPeriodEnd) > now)
          || (s.familyExpiry && new Date(s.familyExpiry) > now)) pawFollowSet.add(id);
      }
    } catch (subErr) {
      logger.warn(`[friends/members/nearby] sub lookup failed : ${subErr?.message || subErr}`);
    }

    // v500 — Daniel : couronne staff absente sur la carte. `staff` ne lisait que
    // d.isStaff du doc courant ; isStaff peut être sur un AUTRE rôle (même
    // email/oldId). Batch léger (3 requêtes pour tous les candidats) → couronne
    // cohérente avec /me/benefits et fetchUserMini.
    // 677 (A3) — profils jamais confirmés créés à part : jamais mêlés à la vraie personne, jamais sa couronne.
    const apart676 = await apartIds676(tagged.map((t) => t.d)).catch(() => new Set());
    let staffEmails = new Set();
    let staffOldIds = new Set();
    try {
      const emails = [...new Set(tagged.map((t) => t.d.email).filter(Boolean))];
      const oldIds = [...new Set(
        tagged.map((t) => t.d.oldId).filter((v) => v != null).map(String),
      )];
      const orMatch = [];
      if (emails.length) orMatch.push({ email: { $in: emails } });
      if (oldIds.length) orMatch.push({ oldId: { $in: oldIds } });
      if (orMatch.length) {
        const staffDocs = (await Promise.all([
          Owner.find({ $or: orMatch, isStaff: true }).select('email oldId').lean(),
          Sitter.find({ $or: orMatch, isStaff: true }).select('email oldId').lean(),
          Walker.find({ $or: orMatch, isStaff: true }).select('email oldId').lean(),
        ])).flat();
        for (const sd of staffDocs) {
          if (sd.email) staffEmails.add(sd.email);
          if (sd.oldId != null) staffOldIds.add(String(sd.oldId));
        }
      }
    } catch (stErr) {
      logger.warn(`[friends/members/nearby] staff cross-role lookup failed : ${stErr?.message || stErr}`);
    }

    const avatarUrl = (a) =>
      (a && (typeof a === 'object' ? a.url : a)) || '';
    // v585 (25/09) — une PERSONNE = UN point, posé là où elle est (direct
    // actif, sinon position de profil — utils/personMapPosition.js), avec
    // tous ses rôles (`roles`) : plus deux ronds superposés « 2 » pour la
    // même personne propriétaire + gardienne.
    const { groupByPerson, pickPersonPosition } = require('../utils/personMapPosition');
    const eligible = [];
    for (const t of tagged) {
      const { d } = t;
      const idStr = String(d._id);
      // S'exclure soi-même (mêmes _id / email / oldId sur les 3 rôles).
      if (idStr === String(u.id)) continue;
      if (selfEmail && d.email && d.email === selfEmail) continue;
      if (selfOldId && d.oldId != null && String(d.oldId) === selfOldId) continue;
      // v551 / v584 — « masquer mon profil sur la carte » : visible de ses amis.
      if (!mapVisibility.visibleToViewer(d, { friendIds })) continue;
      // v604 (ZOE) — compte de test : jamais sur la carte d'un inconnu.
      if (!require('../utils/testAccountMap604').testAccountVisibleTo(d, { friendIds })) continue;
      const coords = d.location?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      eligible.push(t);
    }
    const flagsOf = (d) => {
      const idStr = String(d._id);
      const pawspot = !!(d.mapBoostExpiry && new Date(d.mapBoostExpiry) > now);
      const premiumSub = subSet.has(idStr);
      const staff = d.isStaff === true
        || (d.email && staffEmails.has(d.email) && !apart676.has(idStr))
        || (d.oldId != null && staffOldIds.has(String(d.oldId)));
      return { idStr, pawspot, premiumSub, staff };
    };
    const members = [];
    for (const entries of groupByPerson(eligible, apart676).values()) {
      const flags = entries.map((e) => flagsOf(e.d));
      // Membre actif = abonné PawSpot / Premium / PawFollow / staff (un rôle suffit).
      if (!flags.some((f) => f.pawspot || f.premiumSub || f.staff)) continue;
      const pos = pickPersonPosition(entries, { now });
      if (!pos) continue;
      const { d, role } = pos.entry;
      const idStr = String(d._id);
      const ids = entries.map((e) => String(e.d._id));
      // 0611 (BOB) — position tirée de la VILLE (centre-ville, 616) : anneau
      // déterministe autour du centre, comme la couche monde, sinon tous les
      // abonnés « Paris » sans adresse s'empilent au même point.
      const fromCity = pos.source === 'city' || entries.some((e) => {
        const c = e.d.positionFromCity && e.d.positionFromCity.coordinates;
        return Array.isArray(c) && c.length >= 2
          && Math.abs(Number(c[0]) - pos.coordinates[0]) < 1e-6 && Math.abs(Number(c[1]) - pos.coordinates[1]) < 1e-6;
      });
      // 655 — P1 : un non-ami ne reçoit plus jamais le point exact (direct ou
      // position de profil) : même floutage ~1 km que les fiches publiques.
      // Mes amis (règle mapVisibility 610) gardent l'exact.
      const isFriend655 = ids.some((x) => friendIds.has(x));
      const blurred655 = !fromCity && !isFriend655;
      const shownCoords = fromCity
        ? require('../utils/coarseLocation').spreadAroundCenter(pos.coordinates[1], pos.coordinates[0], idStr)
        : (blurred655
          ? require('../utils/coarseLocation').coarsenLocation({ coordinates: pos.coordinates }, idStr, false).coordinates
          : pos.coordinates);
      // ZOE 05/12 — dans le rayon ? Non-ami : sur le point AFFICHÉ (flouté ou centre-ville).
      // Ami : comme avant (une de ses positions de profil dans le rayon).
      const shownM655 = Math.round(hav655(lat, lng, Number(shownCoords[1]), Number(shownCoords[0])) * 1000);
      const exactM655 = Math.min(...entries.map((e) => {
        const c = e.d.location && e.d.location.coordinates;
        return Array.isArray(c) && c.length >= 2 ? hav655(lat, lng, Number(c[1]), Number(c[0])) * 1000 : Infinity;
      }));
      if (!keepInRadius655(shownM655, exactM655, !isFriend655, radius)) continue;
      const anyStaff = flags.some((f) => f.staff);
      const ordered = [pos.entry, ...entries.filter((e) => e !== pos.entry)];
      members.push({
        _sortM655: isFriend655 ? exactM655 : shownM655,
        id: idStr,
        role,
        // v604 (PAM) — tarif, note et devise PAR RÔLE (bulles duo / simple).
        roles: ordered.map((e) => ({
          id: String(e.d._id),
          role: e.role,
          rating: Number(e.d.rating) > 0 ? Number(e.d.rating) : 0,
          reviewsCount: Number(e.d.reviewsCount) > 0 ? Number(e.d.reviewsCount) : 0,
          priceFrom: e.role === 'owner' ? 0 : rolePriceFrom604(e.d, e.role),
          ownerPriceFrom655: ownerPrice655(e.d, e.role, rolePriceFrom604(e.d, e.role)),
          priceAlt: rolePriceAlt605(e.d, e.role, rolePriceFrom604(e.d, e.role)),
          ...prices620.priceFields(e.d, e.role), // 620 — prices par service + priceUnit
          currency: require('../utils/serviceCurrency667').currencyOfProfile(e.d), // 667 : devise du pays, jamais l'EUR par défaut
          ...topFields655(e.d, e.role), // 655 — P3
        })),
        // 671 (ZOE) — note au niveau de la personne, comme la couche monde (sinon « Nouveau » à la place de « 4,5 · 2 avis »).
        rating: Number(d.rating) > 0 ? Number(d.rating) : 0,
        reviewsCount: Number(d.reviewsCount) > 0 ? Number(d.reviewsCount) : 0,
        priceFrom: role === 'owner' ? 0 : rolePriceFrom604(d, role),
        ownerPriceFrom655: ownerPrice655(d, role, rolePriceFrom604(d, role)),
        priceAlt: rolePriceAlt605(d, role, rolePriceFrom604(d, role)),
        ...prices620.priceFields(d, role), // 620
        currency: require('../utils/serviceCurrency667').currencyOfProfile(d), // 667 : devise du pays, jamais l'EUR par défaut
        personIds: ids,
        // 28/09/2026 — prénom + initiale sauf pour mes amis (règle de Daniel).
        name: ids.some((x) => friendIds.has(x))
          ? (d.name || '')
          : require('../utils/publicName2809').publicNameFields(d).name,
        avatar: avatarUrl(d.avatar) || avatarUrl(d.profilePicture)
          || entries.map((e) => avatarUrl(e.d.avatar) || avatarUrl(e.d.profilePicture)).find(Boolean) || '',
        location: { coordinates: shownCoords },
        ...(fromCity ? { approx: true, approxKm: WORLD_APPROX_KM } : {}),
        // 655 — point flouté à ~1 km (non-ami). `approx` n'est PAS posé : dans l'app il
        // remplace « en ligne · 2 km » par « position approximative » (couche monde) ;
        // la couche des membres actifs garde son affichage, seul le point est flouté.
        ...(blurred655 ? { positionApproxKm655: WORLD_APPROX_KM } : {}),
        // 655 — P3 : badge Top de la personne (gardien / promeneur), comme sur la fiche.
        isTopSitter: entries.some((e) => e.role === 'sitter' && e.d.isTopSitter === true),
        isTopWalker: entries.some((e) => e.role === 'walker' && e.d.isTopWalker === true),
        positionSource: pos.source,
        // couronne 👑 si Premium/staff ; anneau/halo rose pour tous les membres.
        isPremium: flags.some((f) => f.premiumSub) || anyStaff,
        isPawSpot: flags.some((f) => f.pawspot),
        // v556 — pour la couleur du halo (voir paw_map_screen._haloColorFor).
        isPremiumOnly: ids.some((x) => premiumOnlySet.has(x)) || anyStaff,
        hasPawFollow: ids.some((x) => pawFollowSet.has(x)),
        hasPawSpot: flags.some((f) => f.pawspot),
        isOnline: presenceIdx
          ? entries.some((e) => isIdentityOnline(e.d, presenceIdx)) : false,
        lastSeenAt: (() => {
          const t = entries.map((e) => (e.d.lastSeenAt ? new Date(e.d.lastSeenAt).getTime() : 0))
            .reduce((m, x) => Math.max(m, x), 0);
          return t > 0 ? new Date(t).toISOString() : null;
        })(),
        // v585 — ami si L'UN de ses profils est ami de L'UN des miens
        // (`friendIds` contient déjà tous les rôles des deux côtés).
        isFriend: ids.some((x) => friendIds.has(x)),
        // v584 — épingles de la légende : lueur turquoise PawBoost, coche
        // « identité vérifiée », filtre « disponible aujourd'hui ».
        // 639 — `availableDot` : rôle de l'épingle + dernière présence de la personne.
        ...mapVisibility.pinFlags(d, now, { role, lastSeenAt: entries.map((e) => e.d.lastSeenAt) }),
        // v585 (bug 11) — PawBoost de la personne (n'importe lequel de ses rôles).
        isBoosted: entries.some((e) => mapVisibility.isBoosted(e.d, now)),
        // 609 — identité vérifiée de la PERSONNE (n'importe lequel de ses rôles).
        identityVerified: entries.some((e) => mapVisibility.isKycVerified(e.d)),
        kycVerified: entries.some((e) => mapVisibility.isKycVerified(e.d)),
        // 611 (PAM) — rang de la PERSONNE (le plus haut total de ses profils).
        rank: require('../services/ranks611').rankOfDocs(entries.map((e) => e.d)),
      });
    }
    // ZOE 05/12 — ordre sur la distance publique (avant : ordre du $near = distance exacte).
    members.sort((a, b) => a._sortM655 - b._sortM655);
    for (const m of members) delete m._sortM655;
    // 655 (PAM) — présentation vidéo sur la personne et sur chaque rôle prestataire (déjà lue avec les épingles).
    let withVideo655 = members;
    try {
      const pv655 = require('../services/presentationVideo655');
      withVideo655 = pv655.decoratePins655(members, pv655.publicViewsFromDocs(eligible));
    } catch (_) { /* sans vidéo */ }
    // 618 (ZOE) — pins par membre (podium général, 1er Chef de meute).
    let pinned = withVideo655;
    try { pinned = await require('../services/pins618').withMemberPins(withVideo655); } catch (_) { /* sans pins */ }
    // 657 — une photo de profil connue morte (lecture admin dead-avatars-657) part vide : l'app affiche l'initiale.
    const shown657 = require('../services/deadAvatars657').blankDeadAvatars(pinned);
    return res.json({ members: shown657, count: shown657.length });
  } catch (e) {
    logger.error('[friends/members/nearby]', e);
    return res.status(500).json({ error: 'Unable to fetch nearby members.' });
  }
});

// 616 (PAM, 15/10/2026) — Daniel (10/10) : le point « en ligne / hors ligne »
// des ronds de la PawMap doit refléter le VRAI état et se mettre à jour sans
// relancer l'app. `presence:update` (socket) ne part qu'aux amis et aux
// correspondants ; pour les autres membres affichés, l'app relit ici, toutes
// les 30 s quand la carte est visible, l'état des ids qu'elle montre :
//   GET /friends/members/presence?ids=a,b,c   (≤ 300 ids de rôle)
//   → { online: { id: true | false }, at }
// Même index que /members/nearby (cache 10 s, `buildPresenceIndex`), la
// personne entière compte (un de ses profils en ligne = en ligne). Route
// AJOUTÉE, rien retiré : les apps ≤ 615 ne l'appellent jamais.
const PRESENCE_IDS_MAX_616 = 300;
router.get('/members/presence', requireAuth, async (req, res) => {
  try {
    const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
    const ids = [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))]
      .slice(0, PRESENCE_IDS_MAX_616);
    const online = {};
    if (!ids.length) return res.json({ online, at: new Date().toISOString() });
    const { buildPresenceIndex, isIdentityOnline } = require('../sockets/emitter');
    const presenceIdx = await buildPresenceIndex();
    const docs = (await Promise.all([Owner, Sitter, Walker].map((M) =>
      M.find({ _id: { $in: ids } }).select('_id email oldId').lean(),
    ))).flat();
    const byId = new Map(docs.map((d) => [String(d._id), d]));
    for (const id of ids) {
      const d = byId.get(id);
      online[id] = !!(d && presenceIdx && isIdentityOnline(d, presenceIdx));
    }
    return res.json({ online, at: new Date().toISOString() });
  } catch (e) {
    logger.error('[friends/members/presence]', e);
    return res.status(500).json({ error: 'Unable to fetch presence.' });
  }
});

// v548 — Daniel : « quand on dézoome, faire en sorte qu'on voie TOUS les
// utilisateurs sur la carte mondiale » + « cliquer sur eux et demander en ami ».
// Couche MONDE : tous les membres géolocalisés, tous rôles, abonnés ou non,
// visible par tout membre connecté (pas de gating abo : une carte vide ne
// donne envie à personne). Confidentialité : position ARRONDIE (~1 km, avec
// un petit décalage stable par membre pour ne pas empiler les points) — la
// position exacte + statut en ligne restent réservés à la couche « proches »
// (/members/nearby, abonnés). Cache mémoire 5 min (même liste pour tous).
//   GET /friends/members/world
let _worldCache = { at: 0, payload: null };
const WORLD_TTL_MS = 5 * 60 * 1000;
const WORLD_LIMIT = 3000;
// v550 — Daniel : « le positionnement approximatif n'est pas correct, les km ».
// Avant, on arrondissait à 0.01° sur les DEUX axes + un décalage de ±0.004°.
// Or un degré ne vaut pas la même distance selon l'axe et la latitude :
// 0.01° = 1,11 km en latitude, mais 0,73 km en longitude à Paris, 0,55 km à
// Stockholm, 0,28 km au Svalbard — et le décalage s'ajoutait par-dessus
// (jusqu'à ~1,6 km d'erreur cumulée en latitude). Le « ~1 km » affiché était
// donc faux partout ailleurs qu'à l'équateur. On raisonne maintenant en
// KILOMÈTRES : pas de grille converti en degrés à la latitude du membre.
// 22/09/2026 — cette fonction vit désormais dans utils/coarseLocation.js :
// les fiches publiques /sitters/:id et /walkers/:id renvoyaient les
// coordonnées EXACTES, elles doivent appliquer exactement le même floutage.
// Corps inchangé.
const { WORLD_APPROX_KM, blurLngLat: _blur } = require('../utils/coarseLocation');
/**
 * v551 — « masquer mon profil sur la carte … sauf mes amis ». Le cache de la
 * couche monde est PARTAGÉ par tous les appelants : on ne peut donc pas y
 * mettre les membres masqués. On les rajoute ici, pour ce viewer seulement,
 * en ne prenant que ses amis acceptés.
 */
async function _withHiddenFriends(req, payload) {
  // v589 — Daniel : « mon profil sort en double, je me suis connecté avec deux
  // téléphones et j'apparais à deux endroits ». Le cache de la couche monde
  // est PARTAGÉ : il contient aussi la personne qui regarde. Son rond « Moi »
  // (GPS du téléphone) s'affichait donc à côté de son propre point de profil
  // (autre endroit). On retire ici, pour CE viewer, tous les points de SA
  // personne (ses 3 profils), avant toute autre chose.
  try {
    const { withoutViewer } = require('../utils/friendshipOrder589');
    const members = withoutViewer(payload.members, await personIds(me(req).id));
    if (members.length !== (payload.members || []).length) {
      payload = { ...payload, members, count: members.length };
    }
  } catch (_) {/* lecture impossible : on garde la liste telle quelle */}
  try {
    const u = me(req);
    const friendIds = await _friendIdsOf(u.id);
    if (!friendIds.size) return payload;
    // v584 (25/09) — Daniel : « les amis n'apparaissent pas ». La couche
    // monde dédoublonne UNE personne = UN point (son premier rôle), alors que
    // l'amitié référence un rôle précis : l'app comparait l'id du point à
    // l'id de l'amitié et ratait l'ami dès que les deux différaient (ami en
    // promeneur, point posé avec son id de propriétaire). On marque donc ici,
    // pour CE viewer, chaque point qui appartient à l'une de ses personnes
    // amies (`isFriend`), tous rôles confondus — et l'app lit ce drapeau.
    let friendPersonIds = new Set(friendIds);
    // v587 — les ids de chaque personne amie, pour réinjecter une personne
    // ENTIÈRE (jamais un seul de ses profils à côté de son point du cache).
    let friendGroups = [];
    try {
      const idx = await personIndex([...friendIds]);
      const seenKeys = new Set();
      for (const entry of idx.values()) {
        for (const id of (entry.ids || [])) friendPersonIds.add(String(id));
        const key = entry.key || (entry.ids || []).join(',');
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        friendGroups.push((entry.ids || []).map(String));
      }
    } catch (_) { friendPersonIds = new Set(friendIds); friendGroups = []; }
    const grouped = new Set(friendGroups.flat());
    for (const id of friendIds) if (!grouped.has(String(id))) friendGroups.push([String(id)]);
    payload = {
      ...payload,
      members: (payload.members || []).map((m) => (
        (friendPersonIds.has(String(m.id))
          || (m.personIds || []).some((x) => friendPersonIds.has(String(x))))
          ? { ...m, isFriend: true } : m
      )),
    };
    // 610 — RÈGLE A (Daniel, 04/10) : un ami présent dans le cache partagé
    // (position FLOUTÉE pour tous) reçoit, pour CE viewer seulement, sa VRAIE
    // position de profil (même calcul que la liste d'amis).
    try {
      const { friendPositionsFor } = require('../utils/friendPosition587');
      const groupOf = new Map();
      friendGroups.forEach((ids, i) => ids.forEach((id) => groupOf.set(String(id), i)));
      const exact = await friendPositionsFor(friendGroups);
      payload = {
        ...payload,
        members: (payload.members || []).map((m) => {
          if (!m.isFriend) return m;
          const gi = [m.id, ...(m.personIds || [])]
            .map((x) => groupOf.get(String(x)))
            .find((x) => x !== undefined);
          const fp = gi === undefined ? null : exact[gi];
          if (!fp || !fp.location) return m;
          return {
            ...m,
            location: fp.location,
            approx: false,
            approxKm: 0,
            positionSource: fp.positionSource || m.positionSource,
          };
        }),
      };
    } catch (e) {
      logger.warn(`[friends/members/world] position exacte des amis : ${e?.message || e}`);
    }
    // v585 — un point porte TOUS les ids de la personne (`personIds`).
    const already = new Set();
    for (const m of payload.members || []) {
      already.add(String(m.id));
      for (const x of (m.personIds || [])) already.add(String(x));
    }
    const missing = friendGroups
      .filter((ids) => !ids.some((id) => already.has(id)))
      .flat();
    if (!missing.length) return payload;
    await require('../utils/geocodeCity').ensureAnchorsLoaded();
    // v595 — Daniel (27/09) : « les halos de mon frère encore partis ». Un
    // ami « amis seulement » est ajouté ici, hors du cache partagé : sans
    // boostExpiry / isStaff / abonnement, il perdait son PawBoost et sa
    // couronne. Mêmes drapeaux que la couche monde.
    const sel = 'name avatar profilePicture location preferences.hideFromMap preferences.mapVisibility +homeLocation +lastGps city updatedAt createdAt email verified '
      + 'boostExpiry mapBoostExpiry isStaff oldId kycStatus identityVerification.status '
      + 'availableDates unavailableDates availableTimeSlots availableDays rating reviewsCount lastSeenAt '
      + 'pawPoints'; // 611 — rang
    const docs = (await Promise.all([
      Owner.find({ _id: { $in: missing } }).select(sel).lean()
        .then((r) => r.map((d) => ({ d, role: 'owner' }))),
      Sitter.find({ _id: { $in: missing } }).select(sel).lean()
        .then((r) => r.map((d) => ({ d, role: 'sitter' }))),
      Walker.find({ _id: { $in: missing } }).select(sel).lean()
        .then((r) => r.map((d) => ({ d, role: 'walker' }))),
    ])).flat();
    const extra = [];
    const avatarUrl = (a) => (a && (typeof a === 'object' ? a.url : a)) || '';
    // v595 — abonnés actifs parmi ces amis (couronne).
    let subIds = new Set();
    try {
      const now = new Date();
      const subs = await require('../models/UserSubscription').find({
        userId: { $in: docs.map((x) => x.d._id) },
        $or: [
          { premiumExpiry: { $gt: now } },
          { currentPeriodEnd: { $gt: now } },
          { familyExpiry: { $gt: now } },
        ],
      }).select('userId').lean();
      subIds = new Set(subs.map((x) => String(x.userId)));
    } catch (_) { /* sans abonnements : pas de couronne, jamais d'erreur */ }
    const { groupByPerson, pickPersonPosition } = require('../utils/personMapPosition');
    // v587 (point 11) — TOUT ami absent du cache est réinjecté pour ce viewer :
    // « amis seulement » (jamais dans le cache partagé), mais aussi « visible
    // par tous » au-delà du plafond de la couche monde, et les comptes de test
    // (exclus de la vitrine publique, visibles de leurs propres amis). Seul
    // « Masqué » (état le plus strict de ses profils) ne sort pour personne.
    const { friendPositionOf } = require('../utils/friendPosition587');
    const apart676 = await apartIds676(docs.map((x) => x.d)).catch(() => new Set()); // 677
    for (const entries of groupByPerson(docs, apart676).values()) {
      const fp = friendPositionOf(entries);
      if (!fp.location) continue;
      const first = entries[0];
      const d = first.d;
      extra.push({
        id: String(d._id),
        role: first.role,
        roles: entries.map((e) => ({ id: String(e.d._id), role: e.role })),
        personIds: entries.map((e) => String(e.d._id)),
        positionSource: fp.positionSource,
        name: d.name || '',
        avatar: entries.map((e) => avatarUrl(e.d.avatar) || avatarUrl(e.d.profilePicture)).find(Boolean) || '',
        location: fp.location,
        // v595 — couronne : staff ou abonné (un rôle suffit).
        isPremium: entries.some((e) => e.d.isStaff === true)
          || entries.some((e) => subIds.has(String(e.d._id))),
        isPawSpot: entries.some((e) => e.d.mapBoostExpiry && new Date(e.d.mapBoostExpiry) > new Date()),
        // 610 — règle A : vraie position de profil pour un ami.
        approx: fp.approx !== false,
        approxKm: fp.approx === false ? 0 : WORLD_APPROX_KM,
        hiddenFromMap: fp.mapVisibility === 'friends',
        isFriend: true,
        // 639 — `availableDot` : rôle de l'épingle + dernière présence de la personne.
        ...mapVisibility.pinFlags(d, new Date(), { role: first.role, lastSeenAt: entries.map((e) => e.d.lastSeenAt) }),
        // v595 — PawBoost de la personne (n'importe lequel de ses rôles).
        isBoosted: entries.some((e) => mapVisibility.isBoosted(e.d, new Date())),
        // 609 — identité vérifiée de la PERSONNE (n'importe lequel de ses rôles).
        identityVerified: entries.some((e) => mapVisibility.isKycVerified(e.d)),
        kycVerified: entries.some((e) => mapVisibility.isKycVerified(e.d)),
        // 611 (PAM) — rang de la PERSONNE (le plus haut total de ses profils).
        rank: require('../services/ranks611').rankOfDocs(entries.map((e) => e.d)),
        lastSeenAt: (() => {
          const t = entries.map((e) => (e.d.lastSeenAt ? new Date(e.d.lastSeenAt).getTime() : 0))
            .reduce((m, x) => Math.max(m, x), 0);
          return t > 0 ? new Date(t).toISOString() : null;
        })(),
      });
    }
    if (!extra.length) return payload;
    return {
      ...payload,
      members: [...payload.members, ...extra],
      count: payload.members.length + extra.length,
    };
  } catch (e) {
    logger.warn(`[friends/members/world] hidden-friends merge failed : ${e?.message || e}`);
    return payload;
  }
}

// 655 (PAM) — présentation vidéo posée APRÈS le cache partagé (5 min) : une vidéo masquée ou effacée ne reste pas
// en cache. Une lecture groupée par modèle (services/presentationVideo655.publicViewsFor), jamais une par épingle.
async function _withVideos655(payload) {
  try {
    const pv655 = require('../services/presentationVideo655');
    if (!pv655.enabled()) return payload;
    const views = await pv655.publicViewsFor(pv655.pinRefs(payload.members));
    if (!views.size) return payload;
    return { ...payload, members: pv655.decoratePins655(payload.members || [], views) };
  } catch (e) {
    logger.warn(`[friends/members/world] vidéos 655 : ${e?.message || e}`);
    return payload;
  }
}

// 618 (ZOE, 19/10) — pins posés APRÈS le cache partagé (5 min) : le podium
// suit l'instantané de 60 s, sans jamais modifier l'objet en cache.
async function _withPins618(payload) {
  try {
    const members = await require('../services/pins618').withMemberPins(payload.members || []);
    return { ...payload, members };
  } catch (_) {
    return payload;
  }
}

router.get('/members/world', requireAuth, async (req, res) => {
  try {
    // v594 — centres-villes gardés en base (floutage stable après redémarrage).
    await require('../utils/geocodeCity').ensureAnchorsLoaded();
    const now = Date.now();
    if (_worldCache.payload && now - _worldCache.at < WORLD_TTL_MS) {
      return res.json(require('../services/deadAvatars657').blankDeadInPayload(await _withPins618(await _withVideos655(await _withHiddenFriends(req, _worldCache.payload))))); // 657 — photos mortes vidées
    }
    const nowDate = new Date();
    const UserSubscription = require('../models/UserSubscription');
    const filter = {
      'location.coordinates.1': { $exists: true },
      hiddenFromPublic: { $ne: true },
      // v551 — « masquer mon profil sur la carte » : le membre sort de la
      // couche publique. Ses AMIS le récupèrent plus bas (hors cache, car le
      // cache est partagé par tous les appelants).
      'preferences.hideFromMap': { $ne: true },
    };
    const sel = 'name avatar profilePicture location mapBoostExpiry isStaff '
      // v586 — visibilité à 3 états (relue aussi en JS, voir plus bas).
      + 'preferences.hideFromMap preferences.mapVisibility '
      + 'email oldId verified rating reviewsCount hourlyRate dailyRate weeklyRate monthlyRate walkRates currency country countryCode '
      + 'visitRate visitDurationMinutes ' // 620 — prix par visite
      // v585 — position de profil, ville, fraîcheur (personMapPosition).
      + '+homeLocation city updatedAt createdAt '
      // v584 — drapeaux d'épingle.
      + 'boostExpiry kycStatus identityVerification.status availableDates '
      + 'unavailableDates availableTimeSlots availableDays '
      // 611 (PAM) — rang : PawPoints gagnés depuis toujours.
      + 'pawPoints isTopSitter isTopWalker ' // 655 — P3 : badge Top
      // 639 — dernière présence : sert UNIQUEMENT à calculer `availableDot`
      // (jamais recopiée dans la réponse de la couche monde).
      + 'lastSeenAt';
    const per = Math.floor(WORLD_LIMIT / 3);
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find(filter).select(sel).sort({ createdAt: -1 }).limit(per).lean(),
      Sitter.find(filter).select(sel).sort({ createdAt: -1 }).limit(per).lean(),
      Walker.find(filter).select(sel).sort({ createdAt: -1 }).limit(per).lean(),
    ]);
    const tagged = [
      ...owners.map((d) => ({ d, role: 'owner' })),
      ...sitters.map((d) => ({ d, role: 'sitter' })),
      ...walkers.map((d) => ({ d, role: 'walker' })),
    ];
    let subSet = new Set();
    try {
      const subs = await UserSubscription.find({
        userId: { $in: tagged.map((t) => t.d._id) },
        $or: [
          { premiumExpiry: { $gt: nowDate } },
          { currentPeriodEnd: { $gt: nowDate } },
          { familyExpiry: { $gt: nowDate } },
        ],
      }).select('userId').lean();
      subSet = new Set(subs.map((s) => String(s.userId)));
    } catch (subErr) {
      logger.warn(`[friends/members/world] sub lookup failed : ${subErr?.message || subErr}`);
    }
    const avatarUrl = (a) => (a && (typeof a === 'object' ? a.url : a)) || '';
    // v551 — Daniel : « fiche membre plus vendeuse ». On renvoie la note, le
    // nombre d'avis et le tarif le plus bas pour les gardiens / promeneurs :
    // la fiche ouverte depuis la carte peut afficher « 4,8 (12 avis) · dès 12 € »
    // au lieu du seul nom, ce qui donne une raison de cliquer sur Réserver.
    const priceFrom = (d, role) => {
      const nums = [];
      if (role === 'walker' && Array.isArray(d.walkRates)) {
        for (const w of d.walkRates) {
          if (w && w.enabled !== false && Number(w.basePrice) > 0) {
            nums.push(Number(w.basePrice));
          }
        }
      }
      if (Number(d.hourlyRate) > 0) nums.push(Number(d.hourlyRate));
      if (Number(d.dailyRate) > 0) nums.push(Number(d.dailyRate));
      return nums.length ? Math.min.apply(null, nums) : 0;
    };
    // v585 (25/09) — UNE personne = UN point, mais :
    //   · posé là où la personne EST (règle `pickPersonPosition` : direct
    //     actif, sinon position de PROFIL / d'inscription, sinon centre de sa
    //     ville) — avant : le 1er rôle lu (propriétaire) avec SA position,
    //     d'où « john C vers Valence alors qu'il est vers Murcie » ;
    //   · avec TOUS ses rôles (`roles`) : la PawMap dessine un double liseré
    //     et, au tap, propose le rôle (fiche du bon rôle) — plus de pastille
    //     « 2 » qui zoome dans le vide sur une seule personne ;
    //   · floutage tiré vers le centre-ville (jamais au large, « il est dans
    //     l'eau »).
    const { groupByPerson, pickPersonPosition } = require('../utils/personMapPosition');
    const { peekCity, warmCities } = require('../utils/geocodeCity');
    const { blurTowardAnchor } = require('../utils/coarseLocation');
    const anchorOf = (city) => {
      const v = peekCity(city);
      return v && Number.isFinite(v.lat) ? v : null;
    };
    const citiesToWarm = [];
    const members = [];
    // v586 — le cache est PARTAGÉ : n'y entre que « visible par tous ».
    // 610 — staff « visible par tous » (choix explicite) inclus : excludedFromWorld.
    const visible = tagged.filter(({ d }) => !mapVisibility.excludedFromWorld(d)
      && mapVisibility.mapVisibilityOf(d) === 'all');
    // v587 — état le plus strict de la PERSONNE : un profil « amis seulement »
    // ou « masqué » retire la personne entière du cache partagé (ses amis la
    // récupèrent dans _withHiddenFriends, sauf « masqué »).
    const strictOut = new Set();
    const apart676 = await apartIds676(tagged.map((t) => t.d)).catch(() => new Set()); // 677
    for (const [key, entries] of groupByPerson(tagged, apart676).entries()) {
      if (mapVisibility.strictestVisibility(entries.map((e) => e.d)) !== 'all') strictOut.add(key);
    }
    for (const [key, entries] of groupByPerson(visible, apart676).entries()) {
      if (strictOut.has(key)) continue;
      const pos = pickPersonPosition(entries, { now: nowDate, cityAnchor: anchorOf });
      if (!pos) continue;
      const [lng, lat] = pos.coordinates.map(Number);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) continue;
      const { d, role } = pos.entry;
      const idStr = String(d._id);
      if (pos.city && !anchorOf(pos.city)) citiesToWarm.push(pos.city);
      const pawspot = d.mapBoostExpiry && new Date(d.mapBoostExpiry) > nowDate;
      // Rôles de la personne : le rôle du point d'abord, puis les autres.
      const ordered = [pos.entry, ...entries.filter((e) => e !== pos.entry)];
      const roles = ordered.map(({ d: rd, role: rr }) => ({
        id: String(rd._id),
        role: rr,
        rating: Number(rd.rating) > 0 ? Number(rd.rating) : 0,
        reviewsCount: Number(rd.reviewsCount) > 0 ? Number(rd.reviewsCount) : 0,
        priceFrom: rr === 'owner' ? 0 : priceFrom(rd, rr),
        ownerPriceFrom655: ownerPrice655(rd, rr, priceFrom(rd, rr)),
        priceAlt: rolePriceAlt605(rd, rr, priceFrom(rd, rr)),
        ...prices620.priceFields(rd, rr), // 620 — prices par service + priceUnit
        currency: require('../utils/serviceCurrency667').currencyOfProfile(rd), // 667 : devise du pays, jamais l'EUR par défaut
        isPremium: subSet.has(String(rd._id)) || rd.isStaff === true,
        ...topFields655(rd, rr), // 655 — P3
      }));
      members.push({
        id: idStr,
        role,
        roles,
        personIds: roles.map((r) => r.id),
        // 28/09/2026 — couche monde (tout le monde la voit) : prénom + initiale.
        name: require('../utils/publicName2809').publicNameFields(d).name,
        avatar: avatarUrl(d.avatar) || avatarUrl(d.profilePicture)
          || entries.map((e) => avatarUrl(e.d.avatar) || avatarUrl(e.d.profilePicture)).find(Boolean) || '',
        // jamais la position exacte : grille de 1 km tirée vers le centre-ville
        location: { coordinates: blurTowardAnchor(lat, lng, idStr, pos.city ? anchorOf(pos.city) : null) },
        positionSource: pos.source,
        isPremium: roles.some((r) => r.isPremium),
        isPawSpot: !!pawspot,
        isTopSitter: entries.some((e) => e.role === 'sitter' && e.d.isTopSitter === true), // 655 — P3
        isTopWalker: entries.some((e) => e.role === 'walker' && e.d.isTopWalker === true),
        approx: true,
        approxKm: WORLD_APPROX_KM,
        rating: Number(d.rating) > 0 ? Number(d.rating) : 0,
        reviewsCount: Number(d.reviewsCount) > 0 ? Number(d.reviewsCount) : 0,
        priceFrom: role === 'owner' ? 0 : priceFrom(d, role),
        ownerPriceFrom655: ownerPrice655(d, role, priceFrom(d, role)),
        priceAlt: rolePriceAlt605(d, role, priceFrom(d, role)),
        ...prices620.priceFields(d, role), // 620
        currency: require('../utils/serviceCurrency667').currencyOfProfile(d), // 667 : devise du pays, jamais l'EUR par défaut
        // 639 — `availableDot` : rôle de l'épingle + dernière présence de la
        // personne. `lastSeenAt` sert au calcul et ne sort PAS de la couche monde.
        ...mapVisibility.pinFlags(d, nowDate, { role, lastSeenAt: entries.map((e) => e.d.lastSeenAt) }),
        // v585 (bug 11) — PawBoost acheté sous un autre rôle : vaut pour la personne.
        isBoosted: entries.some((e) => mapVisibility.isBoosted(e.d, nowDate)),
        // 609 — identité vérifiée de la PERSONNE (n'importe lequel de ses rôles).
        identityVerified: entries.some((e) => mapVisibility.isKycVerified(e.d)),
        kycVerified: entries.some((e) => mapVisibility.isKycVerified(e.d)),
        // 611 (PAM) — rang de la PERSONNE (le plus haut total de ses profils).
        rank: require('../services/ranks611').rankOfDocs(entries.map((e) => e.d)),
      });
    }
    // Centres-villes manquants : résolus en tâche de fond pour la prochaine
    // reconstruction (jamais d'attente réseau dans la requête).
    if (citiesToWarm.length && process.env.NODE_ENV !== 'test') warmCities(citiesToWarm);
    const payload = {
      members,
      count: members.length,
      approx: true,
      approxKm: WORLD_APPROX_KM,
    };
    _worldCache = { at: now, payload };
    return res.json(require('../services/deadAvatars657').blankDeadInPayload(await _withPins618(await _withVideos655(await _withHiddenFriends(req, payload))))); // 657 — photos mortes vidées
  } catch (e) {
    logger.error('[friends/members/world]', e);
    return res.status(500).json({ error: 'Unable to fetch world members.' });
  }
});

/**
 * v23.1.266 — Résout l'abonnement PawFollow Famille DONT L'UTILISATEUR EST
 * TITULAIRE, avec SELF-HEAL.
 *
 * Daniel : "FAMILY_PLAN_REQUIRED alors que j'ai le PawFollow Famille". Cause :
 * avant le fix de migration (v23.1.266), switchRole ne déplaçait pas la sub →
 * après un changement de rôle, l'abonnement restait rattaché à l'ANCIEN doc
 * (supprimé) → findOne({ userId: user.id }) ne le trouvait plus.
 *
 * Ce helper :
 *   1. cherche la sub sous l'id COURANT (cas normal) ;
 *   2. sinon, rassemble toutes les identités de l'utilisateur (oldId + tous
 *      les docs de rôle partageant le même email) et retrouve la sub orpheline ;
 *   3. la REPOINTE sur le doc courant (réparation définitive).
 *
 * Accepte plan 'famille' ET 'family' (au cas où une sub aurait été écrite sans
 * passer par le hook pre-save qui normalise en 'famille').
 *
 * @returns {Promise<Object|null>} document sub hydraté (.save()-able) ou null.
 */
async function resolveOwnFamilySub(user) {
  const UserSubscription = require('../models/UserSubscription');
  const {
    familyActiveMatch,
    migrateLegacyFamily,
  } = require('../models/UserSubscription');
  const now = new Date();

  let sub = await UserSubscription.findOne({
    userId: user.id,
    ...familyActiveMatch(now),
  });

  // v426 — Premium Staff : le staff a TOUS les abos gratuits (PawFollow,
  // PawFamily, PawSpot…). S'il n'a aucune sub Famille active, on lui en
  // provisionne une (familyExpiry très lointain) pour qu'il puisse être
  // titulaire et inviter des membres, comme le fait /subscriptions/subscribe
  // pour les abos individuels. Additif, idempotent.
  if (!sub) {
    try {
      const Model = MODEL_BY_NAME[user.model];
      const meDoc = Model
        ? await Model.findById(user.id).select('isStaff').lean()
        : null;
      if (meDoc && meDoc.isStaff === true) {
        let staffSub = await UserSubscription.findOne({
          userId: user.id,
          userModel: user.model,
        });
        if (!staffSub) {
          staffSub = new UserSubscription({
            userId: user.id,
            userModel: user.model,
          });
        }
        staffSub.familyExpiry = new Date('2099-12-31');
        staffSub.status = 'active';
        staffSub.familyMembers = staffSub.familyMembers || [];
        await staffSub.save();
        logger.info(
          `[resolveOwnFamilySub] staff family self-provision → ${user.model}:${user.id}`,
        );
        return staffSub;
      }
    } catch (e) {
      logger.warn('[resolveOwnFamilySub] staff self-provision failed', e);
    }
  }

  if (sub) {
    // v23.1.284 — migration-à-la-lecture : normalise une ancienne sub famille
    // (plan='famille'+currentPeriodEnd) vers familyExpiry pour que /me/benefits
    // (et la boutique) la détectent de façon cohérente.
    if (
      !sub.familyExpiry &&
      (sub.plan === 'famille' || sub.plan === 'family') &&
      sub.currentPeriodEnd &&
      new Date(sub.currentPeriodEnd) > now
    ) {
      migrateLegacyFamily(sub, now);
      try {
        await sub.save();
      } catch (_) {/* best-effort */}
    }
    return sub;
  }

  // Self-heal : rassembler toutes les identités possibles.
  const candidateIds = new Set([String(user.id)]);
  let myEmail = null;
  try {
    const Model = MODEL_BY_NAME[user.model];
    const meDoc = Model
      ? await Model.findById(user.id).select('email oldId').lean()
      : null;
    if (meDoc && meDoc.oldId) candidateIds.add(String(meDoc.oldId));
    myEmail = meDoc && meDoc.email ? String(meDoc.email).toLowerCase() : null;
    if (myEmail) {
      const [owners, sitters, walkers] = await Promise.all([
        Owner.find({ email: meDoc.email }).select('_id oldId verified').lean(),
        Sitter.find({ email: meDoc.email }).select('_id oldId verified').lean(),
        Walker.find({ email: meDoc.email }).select('_id oldId verified').lean(),
      ]);
      for (const d of sameDocs676(user.id, [...owners, ...sitters, ...walkers])) { // 677
        candidateIds.add(String(d._id));
        if (d.oldId) candidateIds.add(String(d.oldId));
      }
    }
  } catch (e) {
    logger.warn('[resolveOwnFamilySub] self-heal lookup failed', e);
  }

  sub = await UserSubscription.findOne({
    userId: { $in: Array.from(candidateIds) },
    ...familyActiveMatch(now),
  });

  // v23.1.281 — Daniel : "je n'arrive TJR pas à ajouter/enlever un membre
  // famille". Dernier recours quand la sub titulaire est rattachée à un doc
  // de rôle introuvable via oldId/email-docs (ex : ancien doc supprimé après
  // un switchRole) : on balaie les subs Famille actives et on retient celle
  // dont le TITULAIRE partage MON email. Couvre le cas "j'ai créé la famille
  // sur un autre de mes rôles" sans dépendre d'une chaîne oldId intacte.
  if (!sub && myEmail) {
    try {
      const famSubs = await UserSubscription.find(
        familyActiveMatch(now),
      ).limit(100);
      for (const cand of famSubs) {
        const HolderModel =
          MODEL_BY_NAME[cand.userModel] ||
          MODEL_BY_NAME[ROLE_TO_MODEL_NAME[String(cand.userModel).toLowerCase()]];
        if (!HolderModel) continue;
        let holderDoc = null;
        try {
          holderDoc = await HolderModel.findById(cand.userId)
            .select('email')
            .lean();
          // 677 (A3) — la famille d'une autre personne qui a la même adresse n'est jamais la mienne.
          if (holderDoc && String(holderDoc.email || '').toLowerCase() === myEmail
            && !(await samePersonNow676(user.id, cand.userId))) holderDoc = null;
        } catch (_) {/* defensive */}
        if (
          holderDoc &&
          holderDoc.email &&
          String(holderDoc.email).toLowerCase() === myEmail
        ) {
          sub = cand;
          break;
        }
      }
    } catch (e) {
      logger.warn('[resolveOwnFamilySub] email-holder recovery failed', e);
    }
  }

  if (!sub) {
    logger.warn(
      `[resolveOwnFamilySub] AUCUNE sub Famille titulaire trouvée pour ${user.model}:${user.id} (email=${myEmail || 'n/a'}, candidats=${candidateIds.size})`,
    );
  }
  if (sub && String(sub.userId) !== String(user.id)) {
    // v23.1.267 — re-point COLLISION-SAFE. Si une sub existe DÉJÀ sous
    // l'identité courante (ex : un doc 'none'/pawpass), un save() direct
    // violerait l'index unique {userId,userModel} (E11000) → la réparation
    // ne persistait jamais. On FUSIONNE alors les données Famille dans le
    // doc existant et on supprime l'orpheline.
    let existing = null;
    try {
      existing = await UserSubscription.findOne({
        userId: user.id,
        userModel: user.model,
      });
    } catch (_) {/* defensive */}
    if (existing && String(existing._id) !== String(sub._id)) {
      // v23.1.283 — découplage : on fusionne la FAMILLE dans familyExpiry
      // (sans écraser l'abo individuel plan/currentPeriodEnd du doc existant).
      const { familyExpiryOf } = require('../models/UserSubscription');
      existing.familyExpiry = familyExpiryOf(sub) || existing.familyExpiry;
      existing.status = 'active';
      existing.familyMembers = sub.familyMembers || [];
      try {
        await existing.save();
        await UserSubscription.deleteOne({ _id: sub._id });
        logger.info(
          `[resolveOwnFamilySub] sub Famille fusionnée → ${user.model}:${user.id}`,
        );
        return existing;
      } catch (e) {
        logger.warn('[resolveOwnFamilySub] merge failed', e);
        return sub; // au pire on opère sur l'orpheline (l'invite marchera).
      }
    }
    sub.userId = user.id;
    sub.userModel = user.model;
    try {
      await sub.save();
      logger.info(
        `[resolveOwnFamilySub] sub Famille réparée → ${user.model}:${user.id}`,
      );
    } catch (e) {
      logger.warn('[resolveOwnFamilySub] re-point save failed', e);
    }
  }
  return sub || null;
}

/** Fetch a minimal user profile regardless of role, for enriching friend lists. */
async function fetchUserMini(id, modelName) {
  const Model = MODEL_BY_NAME[modelName];
  if (!Model) return null;
  const u = await Model.findById(id)
    .select('name firstName lastName profilePicture location city avatar email oldId mapBoostExpiry mapBoostTier isStaff')
    .lean();
  if (!u) return null;
  // v23.1.280 — Daniel : "si l'ami a l'option PawSpot, anneau doré/bleu selon
  // l'option". On expose le tier PawSpot (mapBoost) ACTIF pour que l'UI dessine
  // un anneau coloré sur l'avatar (bronze/silver/gold/platinum), sinon null.
  // v23.1.281 — Daniel : "les utilisateurs PawSpot NORMAL, ça ne fait rien".
  // CAUSE : un PawSpot de base a mapBoostExpiry actif MAIS mapBoostTier=null →
  // pawSpotTier devenait null → aucun anneau. On retombe sur 'bronze' (tier de
  // base) dès que le boost est ACTIF, pour qu'il y ait TOUJOURS un anneau.
  let pawSpotTier = null;
  try {
    if (u.mapBoostExpiry && new Date(u.mapBoostExpiry) > new Date()) {
      pawSpotTier = (u.mapBoostTier || '').toString().toLowerCase() || 'bronze';
    }
  } catch (_) {/* defensive */}
  // v23.1 part 222 — Daniel : "lorsque mes amis sont ajoutes si ils ont
  // un plan PawFollow le chat se debloque et on peux se partager la
  // position, de plus je dois les voir ds les personnes en live qd y
  // sont co et partagent leur position".
  // On enrichit avec hasPawFollow : true si l'autre user a une
  // subscription active. Frontend l'utilise pour 2 choses :
  //   1) Forcer affichage dans "Personnes en live" tab meme si
  //      theirSharePosition n'est pas explicitement set.
  //   2) Indiquer cote UI que ce contact est PawFollow-actif.
  let hasPawFollow = false;
  try {
    // v23.1.317 — Daniel (audit) : AVANT, ce calcul ne regardait que la sub
    // PROPRE du user (status + currentPeriodEnd) et IGNORAIT familyExpiry +
    // l'appartenance à une famille comme MEMBRE. Résultat : un membre/titulaire
    // famille partageait bien sa position (le socket utilise hasActivePawFollow)
    // mais apparaissait "non-PawFollow" dans la liste d'amis / "Personnes en
    // live". On utilise désormais le MÊME helper que le socket → cohérent.
    const { hasActivePawFollow } = require('../models/UserSubscription');
    hasPawFollow = await hasActivePawFollow(u._id);
    // v494 — un ami « premium STAFF » a TOUS les abos gratuits (dont PawFollow)
    // → forcé dans « Personnes en live » + partage position, comme les autres.
    if (!hasPawFollow && u.isStaff === true) hasPawFollow = true;
  } catch (_) {/* defensive — on continue sans le flag */}
  // v469 — Daniel : « quand un profil est Paw Premium, qu'on se voie TOUS avec
  // la couronne ». On expose isPremium pour CHAQUE contact (pas seulement la
  // famille) → le frontend met la couronne 👑 sur la carte pour tout ami premium.
  let isPremium = false;
  try {
    const UserSubscription = require('../models/UserSubscription');
    const sub = await UserSubscription.findOne({
      userId: u._id,
      premiumExpiry: { $gt: new Date() },
    }).select('_id').lean();
    isPremium = !!sub;
    // v494 — Daniel : un ami « premium STAFF » (premium offert via isStaff,
    // SANS abonnement payant → pas de premiumExpiry) n'avait ni couronne ni
    // badge. Le staff = premium gratuit illimité → on le compte comme premium.
    if (!isPremium && u.isStaff === true) isPremium = true;
    // v500 — Daniel : « 2 anciens profils premium ne montrent pas la couronne
    // aux autres ». CAUSE : ici on ne regardait QUE le doc du rôle de l'amitié
    // (isStaff + sub sur ce userId). Mais une personne = 3 docs (Owner/Sitter/
    // Walker, même email/oldId) ; si le staff/abo est sur un AUTRE rôle, la
    // couronne manquait — alors que /me/benefits (cross-rôle) le voyait premium.
    // FIX : même relecture cross-rôle (email/oldId) sur les 3 docs → couronne
    // cohérente quel que soit le rôle de l'amitié. Ne tourne que si pas déjà
    // premium (cas premium classique court-circuité → léger).
    if (!isPremium && (u.email || u.oldId)) {
      const or = [];
      if (u.email) or.push({ email: u.email });
      if (u.oldId) or.push({ oldId: u.oldId });
      const mine676 = { $in: (await identityGroup(String(u._id))).ids }; // 677
      const [o, s2, w] = await Promise.all([
        Owner.findOne({ $or: or, isStaff: true, _id: mine676 }).select('_id').lean(),
        Sitter.findOne({ $or: or, isStaff: true, _id: mine676 }).select('_id').lean(),
        Walker.findOne({ $or: or, isStaff: true, _id: mine676 }).select('_id').lean(),
      ]);
      if (o || s2 || w) {
        isPremium = true;
        hasPawFollow = true; // staff = tous les abos, dont PawFollow
      }
    }
  } catch (_) {/* best-effort : pas de couronne plutôt qu'un 500 */}
  // v23.1 part 220 — Daniel : "juste le nom de l'utilisateur s'affiche
  // pas". Les users n'ont pas leur firstName/lastName populates dans
  // la DB (signup ne forcait pas le remplissage). Resultat : name vide
  // → frontend affichait "Utilisateur" (fallback v218).
  // Fix : fallback intelligent → si firstName/lastName vides, on prend
  // la partie email avant le @ comme handle (Daniel = "dadaciao84",
  // ALLO MOTEUR = "contact"). C'est privacy-safe (l'email complet reste
  // masque) tout en donnant un nom identifiable.
  let name = [u.firstName, u.lastName].filter(Boolean).join(' ').trim();
  // 607 (ZOE) — secours = nom du compte, JAMAIS un morceau de l'e-mail
  // (« dadaciao84 » sortait chez un inconnu qui recevait la demande).
  if (!name) name = String(u.name || '').trim();
  // v23.1 part 244 — Daniel : "mettre les photo du profil" sur la liste
  // d'amis. Root cause : avatar dans les models Owner/Sitter/Walker est
  // un objet { url, publicId } (Cloudinary), pas une string. Avant on
  // renvoyait l'objet entier → frontend tentait de le parser comme String
  // URL → echec silencieux → fallback Icon(Person) gris/bleu/vert. Le
  // search route avait deja le fix avec _avatarUrl mais fetchUserMini
  // l'avait rate. Maintenant on aplatit en URL string ici aussi.
  const _avatarUrl = (a) =>
    (a && (typeof a === 'object' ? a.url : a)) || '';
  return {
    id: u._id,
    model: modelName,
    name,
    avatar: _avatarUrl(u.profilePicture || u.avatar),
    city: u.location?.city || u.city || '',
    // v23.1 part 222 — expose PawFollow status pour que le frontend
    // puisse forcer "Personnes en live" + unlock auto chat + share.
    hasPawFollow,
    // v23.1.280 — tier PawSpot actif (anneau coloré sur l'avatar).
    pawSpotTier,
    // v469 — Paw Premium actif → couronne 👑 visible par tous sur la carte.
    isPremium,
  };
}

// v526 — viewerIds (Set optionnel) = TOUTES les identités du viewer ; sans
// lui, un viewer connecté sous un autre rôle que celui de l'amitié était
// pris pour « l'autre » et voyait les flags inversés.
async function enrichFriendship(friendship, viewerId, viewerHasPawFollow, viewerIds) {
  // v23.1 part 226 — quand viewerHasPawFollow n'est pas explicitement
  // passe (cas des single-call sites apres mutation accept/share/etc),
  // on lookup soi-meme. Pour les bulk-call sites (/friends + /requests),
  // les handlers passent la valeur deja calculee pour eviter N queries.
  if (viewerHasPawFollow === undefined) {
    try {
      const { hasActivePawFollow } = require('../models/UserSubscription');
      viewerHasPawFollow = await hasActivePawFollow(viewerId);
    } catch (_) {
      viewerHasPawFollow = false;
    }
  }
  const isRequester = viewerIds
    ? viewerIds.has(String(friendship.requesterId))
    : String(friendship.requesterId) === String(viewerId);
  let other = isRequester
    ? await fetchUserMini(friendship.addresseeId, friendship.addresseeModel)
    : await fetchUserMini(friendship.requesterId, friendship.requesterModel);
  // v23.1.201 — Daniel : "user voyait 'deja amis' mais liste vide".
  // Cause : amitie pointait vers un compte supprime → other = null →
  // filter le supprimait → friendship existait en DB mais fantome cote
  // UI. Fix : on retourne un placeholder "Utilisateur supprimé" plutot
  // que null pour que le frontend voie l'entree et puisse l'unfriend.
  if (!other) {
    other = {
      id: '',
      model: isRequester ? friendship.addresseeModel : friendship.requesterModel,
      name: 'Utilisateur supprimé',
      email: '',
      avatar: '',
      city: '',
      deleted: true,
    };
  }
  const dbMyShare = isRequester
    ? friendship.requesterSharesPosition
    : friendship.addresseeSharesPosition;
  const dbTheirShare = isRequester
    ? friendship.addresseeSharesPosition
    : friendship.requesterSharesPosition;
  // v23.1 part 243 — Daniel : "ds la liste amis et amis famislle le
  // bouton afficher position on off marche pas y reste bloquer sur auto".
  // Cause : v226 forçait mySharePosition=true cote API quand PawFollow
  // actif → le user toggler OFF la switch, le PATCH stockait
  // dbMyShare=false, mais le NEXT GET /friends ecrasait avec true →
  // la switch rebondissait. Bloque sur Auto.
  //
  // Fix : on retourne TOUJOURS la vraie valeur DB. Le flag
  // myShareAutoByPawFollow reste expose pour que l'UI affiche le badge
  // "Auto · PawFollow" en dessous de la switch, mais la valeur de la
  // switch reflete le choix manuel de l'user.
  const mySharePosition = !!dbMyShare;
  const theirSharePosition = !!dbTheirShare;
  return {
    id: friendship._id,
    status: friendship.status,
    initiatedByMe: isRequester,
    other,
    mySharePosition,
    theirSharePosition,
    // v23.1 part 226 — expose le flag pour que l'UI puisse :
    //  - afficher un badge "Auto (PawFollow)" sur la switch
    //  - desactiver le toggle (read-only) tant que la sub est active
    myShareAutoByPawFollow: !!viewerHasPawFollow,
    createdAt: friendship.createdAt,
    acceptedAt: friendship.acceptedAt,
  };
}

// v23.1 part 214 — Daniel : "je ne recois toujours pas la demande d'amis
// sa me met envoyer mais je ne recois rien". Apres 6 tentatives de fix
// blind, on construit un OUTIL DE DIAGNOSTIC pour surfacer la vraie
// cause une fois pour toutes. Ces 2 endpoints exposent ENTIEREMENT l'etat
// des friendships du user courant, ce qui permet de comparer cote sender
// vs cote receiver et trouver l'incompatibilite.
//
// GET /friends/whoami — retourne l'identite EXACTE du user authentifie
//   (id, model, name, email tronque). Daniel peut comparer cet id avec
//   l'addresseeId stocke dans la friendship cree.
router.get('/whoami', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const Model = MODEL_BY_NAME[user.model];
    const doc = Model
      ? await Model.findById(user.id)
          .select('firstName lastName email')
          .lean()
      : null;
    res.json({
      id: String(user.id),
      role: user.role,
      model: user.model,
      jwtRole: req.user?.role,
      name: doc
        ? [doc.firstName, doc.lastName].filter(Boolean).join(' ').trim()
        : null,
      emailHint: doc?.email
        ? `${String(doc.email).slice(0, 3)}***${String(doc.email).slice(-6)}`
        : null,
      docExists: !!doc,
    });
  } catch (e) {
    logger.error('[friends/whoami]', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /friends/diagnose — retourne TOUTES les friendships ou je suis
// impliqué (requesterId=moi OR addresseeId=moi), peu importe le status.
// Pour chaque doc on enrichit avec l'existence reelle de l'autre user
// dans sa collection. Daniel peut comparer cote sender + cote receiver
// et voir si les ids matchent vraiment.
router.get('/diagnose', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    // v587 — Daniel : « je me suis connecté avec un autre profil et aucun ami
    // n'apparaît ». L'app construit « Mes amis » et la couche amis de la
    // PawMap depuis CETTE route, qui ne lisait que le profil connecté : une
    // amitié nouée en propriétaire disparaissait en gardien / promeneur. On
    // lit désormais sur TOUS mes profils (règle v576 : l'amitié appartient à
    // la personne) et on garde une seule amitié par personne.
    const g = await identityGroup(user.id);
    const rawAll = await Friendship.find({
      $or: [
        { requesterId: { $in: g.ids } },
        { addresseeId: { $in: g.ids } },
      ],
    }).lean();
    let all = rawAll;
    try {
      all = (await dedupeFriendshipsByPerson(rawAll, g.set)).kept;
    } catch (_) { all = rawAll; }
    const iAmReq = (f) => g.set.has(String(f.requesterId));
    const enriched = await Promise.all(
      all.map(async (f) => {
        const otherId = iAmReq(f) ? f.addresseeId : f.requesterId;
        const otherModel = iAmReq(f) ? f.addresseeModel : f.requesterModel;
        const OtherModel =
          MODEL_BY_NAME[otherModel] || MODEL_BY_NAME[
            otherModel
              ? otherModel[0].toUpperCase() + otherModel.slice(1).toLowerCase()
              : ''
          ];
        const otherDoc = OtherModel
          ? await OtherModel.findById(otherId)
              .select('name firstName lastName email avatar mapBoostExpiry mapBoostTier isStaff oldId')
              .lean()
          : null;
        // v23.1 part 220 — name fallback : firstName+lastName, sinon
        // email-handle avant @ (privacy preservee).
        let otherName = null;
        if (otherDoc) {
          otherName = [otherDoc.firstName, otherDoc.lastName]
              .filter(Boolean).join(' ').trim();
          // 607 (ZOE) — jamais un morceau d'e-mail comme nom.
          if (!otherName) otherName = String(otherDoc.name || '').trim() || null;
        }
        // v23.1 part 222 — flag PawFollow actif sur l'ami pour que le
        // frontend l'affiche dans "Personnes en live" + unlock chat auto.
        let otherHasPawFollow = false;
        if (otherDoc && otherModel) {
          try {
            // v23.1.317 — Daniel (audit) : même fix que fetchUserMini. On utilise
            // hasActivePawFollow (date-based, gère familyExpiry + membre famille)
            // au lieu d'un check status/currentPeriodEnd qui ratait les familles.
            const { hasActivePawFollow } = require('../models/UserSubscription');
            otherHasPawFollow = await hasActivePawFollow(otherId);
          } catch (_) {/* defensive */}
        }
        // v23.1.280 — tier PawSpot actif de l'ami (anneau coloré sur l'avatar).
        // v23.1.281 — PawSpot de base (mapBoostTier null mais boost actif) →
        // 'bronze' pour qu'il y ait TOUJOURS un anneau (cf fetchUserMini).
        let otherPawSpotTier = null;
        try {
          if (otherDoc && otherDoc.mapBoostExpiry
              && new Date(otherDoc.mapBoostExpiry) > new Date()) {
            otherPawSpotTier = (otherDoc.mapBoostTier || '')
                .toString().toLowerCase() || 'bronze';
          }
        } catch (_) {/* defensive */}
        // v469 — Daniel : couronne Paw Premium visible par TOUS sur la carte.
        // Flag premium de l'ami (premiumExpiry actif) propagé au frontend.
        let otherIsPremium = false;
        try {
          const UserSubscription = require('../models/UserSubscription');
          const sub = await UserSubscription.findOne({
            userId: otherId,
            premiumExpiry: { $gt: new Date() },
          }).select('_id').lean();
          otherIsPremium = !!sub;
          // v500 — Daniel : couronne absente sur la carte pour les amis « premium
          // STAFF ». Cette route ne comptait QUE l'abo payant (premiumExpiry),
          // jamais isStaff → pas de couronne pour un staff. + relecture cross-rôle
          // (email/oldId) comme fetchUserMini, pour les comptes staff sur un
          // autre rôle (anciens profils).
          if (!otherIsPremium && otherDoc && otherDoc.isStaff === true) {
            otherIsPremium = true;
          }
          if (!otherIsPremium && otherDoc && (otherDoc.email || otherDoc.oldId != null)) {
            const or = [];
            if (otherDoc.email) or.push({ email: otherDoc.email });
            if (otherDoc.oldId != null) or.push({ oldId: otherDoc.oldId });
            const mine676 = { $in: (await identityGroup(String(otherId))).ids }; // 677
            const [o2, s3, w2] = await Promise.all([
              Owner.findOne({ $or: or, isStaff: true, _id: mine676 }).select('_id').lean(),
              Sitter.findOne({ $or: or, isStaff: true, _id: mine676 }).select('_id').lean(),
              Walker.findOne({ $or: or, isStaff: true, _id: mine676 }).select('_id').lean(),
            ]);
            if (o2 || s3 || w2) otherIsPremium = true;
          }
        } catch (_) {/* defensive */}
        return {
          friendshipId: String(f._id),
          status: f.status,
          iAmRequester: iAmReq(f),
          // v587 — la demande m'est adressée (sur N'IMPORTE LEQUEL de mes profils).
          iAmAddressee: !iAmReq(f) && g.set.has(String(f.addresseeId)),
          requesterId: String(f.requesterId),
          requesterModel: f.requesterModel,
          addresseeId: String(f.addresseeId),
          addresseeModel: f.addresseeModel,
          otherId: String(otherId),
          otherModel,
          otherExists: !!otherDoc,
          otherName,
          // v23.1.267 — Daniel : "les photos de profil n'apparaissent pas".
          // /diagnose (source de la liste Mes amis) ne renvoyait pas l'avatar
          // → placeholder gris partout. On aplatit l'objet {url,publicId} en
          // URL string.
          otherAvatar: (otherDoc && otherDoc.avatar && otherDoc.avatar.url) || '',
          otherHasPawFollow,
          otherPawSpotTier,
          otherIsPremium,
          createdAt: f.createdAt,
          acceptedAt: f.acceptedAt,
        };
      }),
    );
    // v23.1 part 226 — Daniel : "debloque le partage si j'ai un abo
    // paw follow". On expose le statut PawFollow du viewer dans la
    // racine du response pour que le frontend (qui utilise /diagnose
    // comme source de verite v218) force mySharePosition=true et
    // myShareAutoByPawFollow=true sur toutes les friendships.
    let viewerHasPawFollow = false;
    try {
      const { hasActivePawFollow } = require('../models/UserSubscription');
      viewerHasPawFollow = await hasActivePawFollow(user.id);
    } catch (_) {/* defensive */}
    res.json({
      me: { id: String(user.id), model: user.model },
      total: enriched.length,
      friendships: enriched,
      viewerHasPawFollow,
    });
  } catch (e) {
    logger.error('[friends/diagnose]', e);
    res.status(500).json({ error: e.message });
  }
});

// v23.1 part 69 — Bug 9 : "Comment sajoute les amis ?". Daniel didn't
// know how to add friends. Added a search-by-email endpoint that the
// frontend's "+ Ajouter un ami" dialog calls.
//
// GET /friends/search?q=<email_or_name>
//   Returns up to 10 users (owner/sitter/walker) whose email contains
//   the query, plus their role and id. Excludes the caller themselves.
router.get('/search', requireAuth, async (req, res) => {
  try {
    const q = (req.query.q || '').toString().trim().toLowerCase();
    if (q.length < 2) {
      return res.json({ users: [] });
    }
    const meId = req.user.id;
    const escape = (s) => s.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const re = new RegExp(escape(q), 'i');
    // v23.1 part 212 — Daniel : "jme co sur allomoteur, je mets ajouter
    // je cherche daniel sa marche pas personne trouver". Cause racine :
    //   - Le SEARCH cherchait sur le champ `name` qui n'EXISTE PAS sur
    //     les docs Owner/Sitter/Walker (ils ont firstName + lastName
    //     SEPARES, et profilePicture pas avatar).
    //   - Donc le regex matchait jamais → 0 resultat.
    // Fix : on cherche sur firstName ET lastName (OR email) et on
    // projete les bons champs. La synthese name = firstName + lastName
    // se fait apres au moment du mapping.
    // 607 (ZOE, 02/10) — FUITE fermée (mesurée en ligne par NEO) : la
    // recherche renvoyait l'e-mail complet de chaque personne trouvée, et un
    // morceau d'e-mail (« gmail.com ») listait n'importe qui. Désormais :
    //   · on cherche sur le prénom / nom / nom du compte ;
    //   · l'e-mail ne sert QUE s'il est tapé en entier (égalité exacte) ;
    //   · la réponse = fiche publique : Prénom I., photo, rôle, ville.
    //     Jamais d'e-mail, de téléphone, d'adresse ni de position.
    // e-mail lu (repérer les comptes de test), jamais renvoyé.
    const projection = 'name firstName lastName email profilePicture avatar city location.city';
    const isFullEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q);
    const tokens = q.split(/\s+/).filter((t) => t.length >= 1);
    const matchQuery = isFullEmail
      ? { email: q }
      : { $and: tokens.map((t) => {
        const tre = new RegExp(escape(t), 'i');
        return { $or: [{ firstName: tre }, { lastName: tre }, { name: tre }] };
      }) };
    void re;

    const [owners0, sitters0, walkers0, searchFriendIds] = await Promise.all([
      Owner.find(matchQuery).select(projection).limit(10).lean(),
      Sitter.find(matchQuery).select(projection).limit(10).lean(),
      Walker.find(matchQuery).select(projection).limit(10).lean(),
      mapVisibility.friendIdsOf(meId),
    ]);
    // v604 (ZOE) — comptes de test : jamais proposés à un inconnu (amis exceptés).
    const { hideTestAccounts } = require('../utils/testAccountMap604');
    const tctx = { viewerIds: new Set([String(meId)]), friendIds: searchFriendIds };
    const owners = hideTestAccounts(owners0, tctx);
    const sitters = hideTestAccounts(sitters0, tctx);
    const walkers = hideTestAccounts(walkers0, tctx);

    const _avatarUrl = (a) => (a && (a.url || a)) || '';
    const { publicNameFields } = require('../utils/publicName2809');
    const card = (u, role) => ({
      id: u._id.toString(),
      role,
      name: publicNameFields(u).name,
      avatar: _avatarUrl(u.profilePicture || u.avatar),
      city: String((u.location && u.location.city) || u.city || '').trim().slice(0, 80),
    });
    const merged = [
      ...owners.map((u) => card(u, 'owner')),
      ...sitters.map((u) => card(u, 'sitter')),
      ...walkers.map((u) => card(u, 'walker')),
    ].filter((u) => u.id !== meId).slice(0, 10);

    logger.info(
      `[friends/search] ${isFullEmail ? 'e-mail exact' : `${tokens.length} mot(s)`} meId=${meId} found=${merged.length}`,
    );
    res.json({ users: merged });
  } catch (e) {
    logger.error('[friends/search]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── GET /friends — my accepted friends ─────────────────────────────────────
router.get('/', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    // v23.1 part 215 — REWRITE en mode fetch-all + filter-in-JS (comme
    // /requests v215). Le diagnostic Daniel a prouve que la query avec
    // filtre sur model rate des docs valides. On supprime ce filtre :
    // si f.addresseeId OR f.requesterId === user.id, c'est ma friendship
    // peu importe le model.
    // v526 — cross-rôle : une amitié créée quand j'étais sitter doit rester
    // visible quand je me connecte en owner/walker (app ET site web) → on
    // matche TOUTES mes identités, pas seulement le doc du rôle courant.
    const g = await identityGroup(user.id);
    const friendships = (await Friendship.find({
      status: 'accepted',
      $or: [
        { requesterId: { $in: g.ids } },
        { addresseeId: { $in: g.ids } },
      ],
    })
      .sort({ acceptedAt: -1 })
      .lean()).filter(
        (f) =>
          g.set.has(String(f.requesterId)) ||
          g.set.has(String(f.addresseeId)),
      );
    // v23.1 part 210 — diagnostic log
    logger.info(
      `[friends/list] user=${user.model}:${user.id} accepted_count=${friendships.length}`,
    );
    if (friendships.length === 0) {
      // Defensive : on vérifie aussi pending pour voir s'il y a une
      // demande zombie en attente que le user n'a jamais accepté de
      // son côté (cas Daniel : friendship en 'pending' ne remonte pas
      // dans /friends mais POST /request retourne 409 "déjà").
      const pendingCount = await Friendship.countDocuments({
        status: 'pending',
        $or: [
          { requesterId: user.id, requesterModel: user.model },
          { addresseeId: user.id, addresseeModel: user.model },
        ],
      });
      const declinedCount = await Friendship.countDocuments({
        status: 'declined',
        $or: [
          { requesterId: user.id, requesterModel: user.model },
          { addresseeId: user.id, addresseeModel: user.model },
        ],
      });
      logger.warn(
        `[friends/list] EMPTY accepted but user has pending=${pendingCount} declined=${declinedCount} — possible zombie state`,
      );
    }

    // v23.1 part 226 — compute viewerHasPawFollow ONCE pour ne pas
    // hammer Mongo dans la boucle map(). Si true, enrichFriendship
    // force mySharePosition=true sur toutes les friendships retournees.
    const { hasActivePawFollow } = require('../models/UserSubscription');
    const viewerHasPawFollow = await hasActivePawFollow(user.id).catch(() => false);
    // v576 — UNE entrée par HUMAIN. Avant, une personne liée deux fois (une
    // amitié sous son profil gardien, une autre sous son profil propriétaire)
    // apparaissait deux fois dans « Mes amis ». La déduplication a lieu AVANT
    // l'enrichissement : elle réduit aussi le nombre de requêtes.
    const { kept, index: personIdx } = await dedupeFriendshipsByPerson(
      friendships, g.set,
    );
    const enriched = await Promise.all(
      kept.map((f) => enrichFriendship(f, user.id, viewerHasPawFollow, g.set)),
    );
    // v576 — rôle sous lequel l'ami se montre aujourd'hui (le plus récemment
    // vu) + la liste de ses profils : l'app peut afficher la bonne pastille de
    // couleur même si l'amitié a été nouée sous un autre rôle.
    for (const e of enriched) {
      const entry = e.other && e.other.id ? personIdx.get(String(e.other.id)) : null;
      if (!entry) continue;
      e.other.activeRole = entry.activeRole
        || String(e.other.model || '').toLowerCase();
      e.other.roles = entry.roles;
      e.other.personIds = entry.ids;
    }
    // v587 (point 11, décision de Daniel du 25/09) — position de PROFIL de
    // chaque ami, floutée ~1 km comme la couche monde ; aucune position s'il
    // est « Masqué ». Calculée sur TOUS ses profils : le même ami, au même
    // endroit, quel que soit le profil (propriétaire / gardien / promeneur)
    // avec lequel JE suis connecté (le groupe `g` couvre mes 3 profils).
    try {
      const { friendPositionsFor } = require('../utils/friendPosition587');
      const list = enriched.filter((e) => e.other && e.other.id && !e.other.deleted);
      const positions = await friendPositionsFor(list.map((e) => (
        (e.other.personIds && e.other.personIds.length)
          ? e.other.personIds : [String(e.other.id)])));
      list.forEach((e, i) => {
        const p = positions[i];
        e.other.mapVisibility = p.mapVisibility;
        e.other.location = p.location;
        e.other.approx = p.approx;
        e.other.approxKm = p.approxKm;
        e.other.positionSource = p.positionSource;
        if (p.city && !e.other.city) e.other.city = p.city;
      });
    } catch (posErr) {
      logger.warn(`[friends/list] positions failed : ${posErr?.message || posErr}`);
    }
    // v451 — Daniel : « les anciens amis au profil supprimé restaient dans ma
    // liste — quand on supprime un compte, tout doit disparaître ». On NE garde
    // donc plus les orphelins (other.deleted) : on PURGE l'amitié vers un compte
    // supprimé et on l'exclut de la liste (auto-nettoyage, plus besoin
    // d'« unfriend » manuel). [Remplace le placeholder « Utilisateur supprimé »
    // de v23.1.201.]
    const alive = enriched.filter((e) => !(e.other && e.other.deleted === true));
    // v565 §6 — `other.isOnline` réel (identité complète) + `other.lastSeenAt`.
    try {
      const { buildPresenceIndex, isIdentityOnline } = require('../sockets/emitter');
      const presenceIdx = await buildPresenceIndex();
      const otherIds = [...new Set(alive.map((e) => e.other && e.other.id).filter(Boolean).map(String))];
      const seenDocs = otherIds.length
        ? (await Promise.all([Owner, Sitter, Walker].map((M) =>
          M.find({ _id: { $in: otherIds } }).select('email oldId lastSeenAt').lean(),
        ))).flat()
        : [];
      const byId = new Map(seenDocs.map((d) => [String(d._id), d]));
      for (const e of alive) {
        if (!e.other || !e.other.id) continue;
        const d = byId.get(String(e.other.id)) || { _id: e.other.id, email: e.other.email };
        e.other.isOnline = isIdentityOnline(d, presenceIdx);
        e.other.lastSeenAt = d.lastSeenAt ? new Date(d.lastSeenAt).toISOString() : null;
        e.isOnline = e.other.isOnline;
        e.lastSeenAt = e.other.lastSeenAt;
      }
    } catch (presErr) {
      logger.warn(`[friends/list] presence enrich failed : ${presErr?.message || presErr}`);
    }
    const orphanIds = enriched
      .filter((e) => e.other && e.other.deleted === true)
      .map((e) => e.id);
    if (orphanIds.length) {
      try {
        await Friendship.deleteMany({ _id: { $in: orphanIds } });
        logger.info(`[friends/list] pruned ${orphanIds.length} orphan friendship(s) (deleted accounts)`);
      } catch (_) {/* best-effort */}
    }
    res.json({ friends: alive });
  } catch (e) {
    logger.error('[friends/list]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── POST /friends/reset-with/:targetId/:targetModel ────────────────────────
// v23.1 part 210 — Daniel : "le bug amis persiste il me dis deja amis
// et jai personne ds la liste, donc corrige ce putain de pb". Escape
// hatch : supprime TOUTES les Friendships entre user courant et target,
// peu importe leur status. Daniel peut ensuite recreer fresh.
// Le frontend appelle cet endpoint quand l'utilisateur recoit "deja
// amis" mais ne voit personne dans sa liste.
router.post('/reset-with/:targetId/:targetModel', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const targetId = req.params.targetId;
    const targetModel = req.params.targetModel; // 'Owner' | 'Sitter' | 'Walker'
    if (!['Owner', 'Sitter', 'Walker'].includes(targetModel)) {
      return res.status(400).json({ error: 'Invalid target model.' });
    }
    const result = await Friendship.deleteMany({
      $or: [
        {
          requesterId: user.id, requesterModel: user.model,
          addresseeId: targetId, addresseeModel: targetModel,
        },
        {
          requesterId: targetId, requesterModel: targetModel,
          addresseeId: user.id, addresseeModel: user.model,
        },
      ],
    });
    logger.info(
      `[friends/reset-with] user=${user.model}:${user.id} target=${targetModel}:${targetId} deleted=${result.deletedCount}`,
    );
    res.json({ deleted: result.deletedCount });
  } catch (e) {
    logger.error('[friends/reset-with]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── GET /friends/requests — pending (incoming + outgoing) ──────────────────
router.get('/requests', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    // v23.1 part 215 — Daniel diagnostic a revele : ALLO MOTEUR.id ===
    // friendship.addresseeId, friendship.addresseeModel === 'Walker',
    // status === 'pending'. /diagnose retournait correctement le doc
    // mais /requests retournait empty. L'unique difference : /diagnose
    // n'a PAS de filtre addresseeModel.
    //
    // Conclusion : la query Mongo $in: ['Walker', 'walker'] ne matche
    // pas pour une raison subtile (peut-etre trim, encodage, ou bug
    // Mongoose). On REWRITE en mode "fetch all + filter in JS" exactement
    // comme /diagnose pour garantir la coherence.
    // v526 — cross-rôle : une demande envoyée à mon doc sitter doit être
    // visible/acceptable même connecté en owner/walker (app ET site web).
    const g = await identityGroup(user.id);
    const all = await Friendship.find({
      status: 'pending',
      $or: [
        { addresseeId: { $in: g.ids } },
        { requesterId: { $in: g.ids } },
      ],
    }).lean();
    const incoming = all.filter(
      (f) => g.set.has(String(f.addresseeId)),
    );
    const outgoing = all.filter(
      (f) => g.set.has(String(f.requesterId)) && !g.set.has(String(f.addresseeId)),
    );
    logger.info(
      `[friends/requests] user=${user.model}:${user.id} ` +
      `total=${all.length} incoming=${incoming.length} outgoing=${outgoing.length}`,
    );
    if (all.length > 0 && incoming.length === 0 && outgoing.length === 0) {
      // Diagnostic : on a trouve des docs avec mon id quelque part mais
      // ni en incoming ni en outgoing → impossible logique → log raw.
      logger.warn(
        `[friends/requests] ZOMBIE STATE user=${user.id} raw=${JSON.stringify(all.map(f => ({
          _id: String(f._id),
          status: f.status,
          requesterId: String(f.requesterId),
          addresseeId: String(f.addresseeId),
        })))}`,
      );
    }
    // Backfill on the fly : normalise model casing (anti-zombie)
    for (const f of [...incoming, ...outgoing]) {
      let needsUpdate = false;
      const update = {};
      if (f.addresseeModel && f.addresseeModel !== f.addresseeModel[0].toUpperCase() + f.addresseeModel.slice(1).toLowerCase()) {
        update.addresseeModel = f.addresseeModel[0].toUpperCase() + f.addresseeModel.slice(1).toLowerCase();
        needsUpdate = true;
      }
      if (f.requesterModel && f.requesterModel !== f.requesterModel[0].toUpperCase() + f.requesterModel.slice(1).toLowerCase()) {
        update.requesterModel = f.requesterModel[0].toUpperCase() + f.requesterModel.slice(1).toLowerCase();
        needsUpdate = true;
      }
      if (needsUpdate) {
        try {
          await Friendship.updateOne({ _id: f._id }, { $set: update });
          logger.info(`[friends/requests] normalized model casing on ${f._id}`);
        } catch (e) {/* defensive */}
      }
    }

    // v23.1 part 226 — viewerHasPawFollow calcule once pour les 2 listes.
    const { hasActivePawFollow } = require('../models/UserSubscription');
    const viewerHasPawFollow = await hasActivePawFollow(user.id).catch(() => false);
    // v576 — une demande appartient à la PERSONNE : une seule ligne par humain
    // (deux demandes envoyées à deux profils du même ami = une seule entrée),
    // et jamais une demande venant/partant d'un de mes propres profils frères.
    const [dedupIn, dedupOut] = await Promise.all([
      dedupeFriendshipsByPerson(incoming, g.set),
      dedupeFriendshipsByPerson(outgoing, g.set),
    ]);
    const [incomingEnriched, outgoingEnriched] = await Promise.all([
      Promise.all(dedupIn.kept.map((f) => enrichFriendship(f, user.id, viewerHasPawFollow, g.set))),
      Promise.all(dedupOut.kept.map((f) => enrichFriendship(f, user.id, viewerHasPawFollow, g.set))),
    ]);
    for (const [list, dd] of [[incomingEnriched, dedupIn], [outgoingEnriched, dedupOut]]) {
      for (const e of list) {
        const entry = e.other && e.other.id ? dd.index.get(String(e.other.id)) : null;
        if (!entry) continue;
        e.other.activeRole = entry.activeRole
          || String(e.other.model || '').toLowerCase();
        e.other.roles = entry.roles;
        // v590 — Daniel : « une fois la demande d'ami envoyée à la personne,
        // ça inclut les 3 rôles ». Sans ces ids, l'app ne reconnaissait la
        // demande que sur le profil visé et reproposait « Ajouter en ami » sur
        // ses autres profils (FriendProfile.matchesId lit `personIds`).
        e.other.personIds = entry.ids;
      }
    }

    res.json({
      // v23.1.201 — on garde les orphelins pour qu'ils soient visibles
      // et actionnables (refuse/annuler) cote frontend.
      incoming: incomingEnriched,
      outgoing: outgoingEnriched,
    });
  } catch (e) {
    logger.error('[friends/requests]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── POST /friends/request — send a new request ─────────────────────────────
router.post('/request', requireAuth, async (req, res) => {
  try {
    const { targetId, targetRole } = req.body;
    const targetModel = ROLE_TO_MODEL_NAME[targetRole];
    if (!targetId || !targetModel) {
      return res
        .status(400)
        .json({ error: 'targetId and targetRole are required.' });
    }

    const user = me(req);
    // v526 — groupes d'identité des DEUX côtés : (1) impossible de s'ajouter
    // soi-même via un autre de ses rôles, (2) une amitié existante entre les
    // deux PERSONNES est détectée quel que soit le couple de rôles utilisé
    // (sinon doublons + « déjà amis » incompréhensibles).
    const [gMe, gOther] = await Promise.all([
      identityGroup(user.id),
      identityGroup(targetId),
    ]);
    if (gMe.set.has(String(targetId))) {
      return res.status(400).json({ error: 'Cannot befriend yourself.' });
    }
    // 671 — bloqué d'un côté ou de l'autre : pas de demande d'ami (débloquer d'abord).
    if (await require('../services/blockService').personsBlocked671(user.id, targetId)) {
      return res.status(403).json({ error: 'Messaging is disabled because one user has been blocked.', code: 'BLOCKED' });
    }

    // Avoid duplicates in either direction.
    // v23.1.177 — Daniel : "demande amis erreur une demande est deja en
    // attente alors que sa marche pas". Cause : une vieille demande
    // pending (>7 jours) bloque toute nouvelle demande. On considère
    // expirée une demande pending de >7 jours et on la supprime avant
    // de créer la nouvelle.
    // v526 — la détection croise les groupes d'identité (remplace le match
    // strict id+model de v212 : plus besoin des variantes de casse, on ne
    // filtre plus sur model du tout).
    const existing = await Friendship.findOne({
      $or: [
        {
          requesterId: { $in: gMe.ids },
          addresseeId: { $in: gOther.ids },
        },
        {
          requesterId: { $in: gOther.ids },
          addresseeId: { $in: gMe.ids },
        },
      ],
    });
    if (existing) {
      const ageDays = existing.createdAt
        ? (Date.now() - new Date(existing.createdAt).getTime()) /
          (1000 * 60 * 60 * 24)
        : 0;
      const iAmRequester = gMe.set.has(String(existing.requesterId));
      // v23.1.178 — Daniel : "demande amis erreur une demande est deja en
      // attente alors que sa marche pas". Cas pratique : Daniel a envoyé
      // une demande à witoulek hier, witoulek n'a jamais reçu de notif
      // (v176 bug), Daniel veut renvoyer aujourd'hui → 409 bloque.
      //
      // Nouvelle logique :
      //   1. Pending >7 jours → cleanup (v177)
      //   2. Pending et JE suis le requester → cleanup (re-send seamless),
      //      ça permet à Daniel de relancer sa demande à witoulek sans
      //      blocage. Le 1er notif a été perdu, on en renvoie un nouveau.
      //   3. Tout autre cas (accepted, blocked, pending de l'autre side) → 409.
      if (
        existing.status === 'pending' &&
        iAmRequester &&
        ageDays <= 7
      ) {
        // v23.1.295 — Daniel : "une demande une fois, pas 15". Une demande
        // pending de MA part existe déjà (< 7j) → réponse idempotente SANS
        // renvoyer une nouvelle notif (anti-spam). Au-delà de 7j (branche
        // suivante) on nettoie + recrée, au cas où la 1re notif aurait été
        // perdue.
        return res.status(200).json({
          ok: true,
          alreadyPending: true,
          friendshipId: String(existing._id),
        });
      } else if (
        existing.status === 'pending' &&
        (ageDays > 7 || iAmRequester)
      ) {
        await Friendship.findByIdAndDelete(existing._id);
        logger.info(
          `[friends/request] cleaned pending ${existing._id} (age=${ageDays.toFixed(1)}d, iAmRequester=${iAmRequester}) — will recreate`,
        );
      } else if (existing.status === 'declined' || existing.status === 'blocked_pending_cleanup') {
        // v23.1 part 207 — Daniel : "je nais tjr aucune demande damis ni
        // damis et losque je demande sa me met erreur deja amis mais
        // regarde les photos" + screen "Pas encore d'amis".
        //   Cause racine : un doc Friendship reste en status='declined'
        //   dans Mongo, le duplicate detector match TOUS les status →
        //   "Déjà amis", mais GET /friends filtre status='accepted' →
        //   liste vide. L'utilisateur est piégé dans un état zombie.
        //   Fix : on supprime le doc declined pour permettre une fresh
        //   re-demande qui passera dans le flux normal (pending →
        //   accept ou auto-accept).
        await Friendship.findByIdAndDelete(existing._id);
        logger.info(
          `[friends/request] cleaned declined ${existing._id} — recreating fresh request`,
        );
      } else if (existing.status === 'accepted') {
        // v23.1 part 209 — Daniel re-rapporte le bug en v208 : "deja amis
        // et ma liste damis et vide". Cas non couvert par v207 : la
        // friendship est en status='accepted' mais l'addressee user a
        // été supprimé (orphan). v201 a un placeholder "Utilisateur
        // supprimé" qui DEVRAIT apparaitre côté UI, mais si le user est
        // référencé par un id dont le doc est sous une autre collection
        // ou simplement disparu sans trace, le placeholder lui-même
        // peut foirer côté rendu (id vide → tile filtrée silencieusement
        // par d'autres branches du widget).
        //   Fix : on vérifie l'EXISTENCE du user en face. S'il existe
        //   réellement → 409 "déjà amis" normal. Sinon → on cleanup le
        //   doc orphan pour débloquer Daniel.
        try {
          const otherId = String(existing.requesterId) === String(user.id)
            ? existing.addresseeId
            : existing.requesterId;
          const otherModel = String(existing.requesterId) === String(user.id)
            ? existing.addresseeModel
            : existing.requesterModel;
          const OtherModel = otherModel === 'Walker' ? Walker
            : otherModel === 'Sitter' ? Sitter
            : Owner;
          const otherUser = await OtherModel.findById(otherId)
            .select('_id').lean();
          if (!otherUser) {
            await Friendship.findByIdAndDelete(existing._id);
            logger.info(
              `[friends/request] cleaned orphan accepted ${existing._id} (other ${otherModel}:${otherId} deleted) — recreating`,
            );
            // Tomber dans le flux normal de création ci-dessous.
          } else {
            return res
              .status(409)
              .json({ error: `Already in state "${existing.status}".`, id: existing._id });
          }
        } catch (orphanCheckErr) {
          logger.warn('[friends/request] orphan check failed', orphanCheckErr);
          // Defensive : on tombe sur le 409 classique si le check plante.
          return res
            .status(409)
            .json({ error: `Already in state "${existing.status}".`, id: existing._id });
        }
      } else if (existing.status === 'pending' && !iAmRequester) {
        // v23.1.191 — Daniel : "je ne peux pas ajouter demande amis sa
        // me dis jai deja une demande en attente ds amis je nai
        // personne". Cas reel : l'autre partie m'a envoye une demande
        // que je n'ai jamais vue (notif perdue, etc.) → je tente de
        // l'ajouter et je suis bloque par 409.
        //
        // Nouvelle logique : si l'autre partie m'a envoye une demande
        // pending, mon tap "Inviter" la valide automatiquement (mutual
        // confirmation = on est tous les deux d'accord pour etre amis).
        existing.status = 'accepted';
        existing.acceptedAt = new Date();
        await existing.save();
        logger.info(
          `[friends/request] auto-accepted incoming pending ${existing._id} (other side wanted us as friends too)`,
        );
        // Notif a l'expediteur original pour le prevenir.
        try {
          const { sendNotification } = require('../services/notificationSender');
          await sendNotification({
            userId: String(existing.requesterId),
            role: String(existing.requesterModel || 'owner').toLowerCase(),
            type: 'friend_request_accepted',
            data: {
              friendshipId: String(existing._id),
              byUserId: String(user.id),
              // v602 (ZOE) — le tap ouvre le profil du nouvel ami.
              byUserRole: String(user.model || '').toLowerCase(),
            },
          });
        } catch (_) {/* non-critical */}
        return res.status(200).json({
          friendship: await enrichFriendship(existing, user.id),
          autoAccepted: true,
        });
      } else {
        return res
          .status(409)
          .json({ error: `Already in state "${existing.status}".`, id: existing._id });
      }
    }

    const friendship = new Friendship({
      requesterId: user.id,
      requesterModel: user.model,
      addresseeId: targetId,
      addresseeModel: targetModel,
      status: 'pending',
    });
    await friendship.save();

    logger.info(
      `[friends] ${user.model} ${user.id} → ${targetModel} ${targetId} (pending)`,
    );

    // v23.1.177 — Daniel : "demande amis erreur une demande est deja en
    // attente alors que sa marche pas". Cause racine : la route N'ENVOIE
    // PAS de notif au destinataire → il ne savait jamais qu'une demande
    // arrivait. Maintenant on envoie un push notif + le destinataire peut
    // refresh sa friends_screen pour voir la demande dans l'onglet
    // "Demandes".
    try {
      const { sendNotification } = require('../services/notificationSender');
      const buildEmailLink = require('../utils/emailLinkBuilder').buildEmailLink;
      await sendNotification({
        userId: targetId,
        role: (targetRole || '').toLowerCase(),
        type: 'friend_request_received',
        title: 'friend_request_received_title',
        body: 'friend_request_received_body',
        data: {
          friendshipId: String(friendship._id),
          fromUserId: String(user.id),
          fromUserRole: req.user?.role || user.model.toLowerCase(),
          emailLink: buildEmailLink('notifications'),
        },
      });
    } catch (notifErr) {
      logger.warn('[friends/request] notif failed', notifErr);
    }

    // v23.1 part 205 — emit socket pour refresh temps réel des 2 cotés.
    // Avant : seule la notif push remontait, donc si l'app était ouverte
    // (pas en background) le destinataire ne voyait rien jusqu'à un kill.
    try {
      // v23.1.256 — BUG MAJEUR : require('../sockets/io') = module INEXISTANT
      // → throw avalé → la demande d'ami n'était JAMAIS poussée en temps réel.
      // De plus la room visée `user_<id>` ne matche pas la vraie room
      // `user:<role>:<id>` que le frontend rejoint. FIX : emitToUser (emitter)
      // qui cible la bonne user-room → demande reçue instantanément.
      const { emitToUser } = require('../sockets/emitter');
      const payload = {
        friendshipId: String(friendship._id),
        from: {
          userId: String(user.id),
          role: (user.model || '').toLowerCase(),
        },
      };
      emitToUser(
        (friendship.addresseeModel || '').toLowerCase(),
        String(friendship.addresseeId),
        'friend_request:received',
        payload,
      );
      emitToUser(
        (friendship.requesterModel || '').toLowerCase(),
        String(friendship.requesterId),
        'friend_request:received',
        payload,
      );
    } catch (socketErr) {
      logger.warn('[friends/request] socket emit failed', socketErr);
    }

    res.status(201).json({ friendship: await enrichFriendship(friendship, user.id) });
  } catch (e) {
    logger.error('[friends/request]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── POST /friends/:id/accept ───────────────────────────────────────────────
router.post('/:id/accept', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const f = await Friendship.findById(req.params.id);
    if (!f) return res.status(404).json({ error: 'Request not found.' });
    // v526 — cross-rôle : la demande peut viser un autre de mes docs de rôle
    // (ex : reçue sur mon doc sitter, j'accepte depuis le site en owner).
    const gAccept = await identityGroup(user.id);
    if (!gAccept.set.has(String(f.addresseeId))) {
      return res.status(403).json({ error: 'Only the addressee can accept.' });
    }
    if (f.status !== 'pending') {
      return res.status(400).json({ error: `Already ${f.status}.` });
    }
    f.status = 'accepted';
    f.acceptedAt = new Date();
    await f.save();
    logger.info(`[friends] ${user.id} accepted ${f._id}`);

    // v23.1 part 205 — Daniel : "amis ajouter ma liste est vide". Root
    // cause partiel : quand l'addressee accepte, le requester n'était
    // JAMAIS notifié ni rafraîchi → il pensait sa demande encore pending
    // et ne voyait pas l'ami dans la liste tant qu'il ne tuait pas l'app.
    // Maintenant :
    //   - sendNotification push au requester (type=friend_request_accepted)
    //   - emit socket `friend_request:accepted` aux 2 user-rooms pour que
    //     les 2 frontends puissent appeler refresh() en temps réel.
    try {
      const { sendNotification } = require('../services/notificationSender');
      const buildEmailLink = require('../utils/emailLinkBuilder').buildEmailLink;
      await sendNotification({
        userId: f.requesterId,
        role: (f.requesterModel || '').toLowerCase(),
        type: 'friend_request_accepted',
        title: 'friend_request_accepted_title',
        body: 'friend_request_accepted_body',
        data: {
          friendshipId: String(f._id),
          byUserId: String(user.id),
          byUserRole: (user.model || '').toLowerCase(),
          emailLink: buildEmailLink('friends'),
        },
      });
    } catch (notifErr) {
      logger.warn('[friends/accept] notif failed', notifErr);
    }
    try {
      // v23.1.256 — même fix que /request : emitToUser (vraie room
      // user:<role>:<id>) au lieu du module inexistant sockets/io + room
      // `user_<id>`. L'acceptation est maintenant poussée en temps réel aux
      // 2 parties → la liste d'amis se rafraîchit sans kill de l'app.
      const { emitToUser } = require('../sockets/emitter');
      const payload = {
        friendshipId: String(f._id),
        by: { userId: String(user.id), role: (user.model || '').toLowerCase() },
      };
      emitToUser(
        (f.requesterModel || '').toLowerCase(),
        String(f.requesterId),
        'friend_request:accepted',
        payload,
      );
      emitToUser(
        (f.addresseeModel || '').toLowerCase(),
        String(f.addresseeId),
        'friend_request:accepted',
        payload,
      );
    } catch (socketErr) {
      logger.warn('[friends/accept] socket emit failed', socketErr);
    }

    res.json({ friendship: await enrichFriendship(f, user.id, undefined, gAccept.set) });
  } catch (e) {
    logger.error('[friends/accept]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── POST /friends/:id/decline ──────────────────────────────────────────────
router.post('/:id/decline', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const f = await Friendship.findById(req.params.id);
    if (!f) return res.status(404).json({ error: 'Request not found.' });
    // v526 — cross-rôle (cf. /accept).
    const gDecline = await identityGroup(user.id);
    if (!gDecline.set.has(String(f.addresseeId))) {
      return res.status(403).json({ error: 'Only the addressee can decline.' });
    }
    f.status = 'declined';
    f.declinedAt = new Date();
    await f.save();
    res.json({ ok: true });
  } catch (e) {
    logger.error('[friends/decline]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── DELETE /friends/:id — unfriend (either side) ───────────────────────────
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const f = await Friendship.findById(req.params.id);
    if (!f) return res.status(404).json({ error: 'Not found.' });
    // v526 — cross-rôle : je peux retirer un ami depuis n'importe lequel de
    // mes profils, pas seulement celui référencé dans l'amitié.
    const gDel = await identityGroup(user.id);
    const isParty =
      gDel.set.has(String(f.requesterId)) || gDel.set.has(String(f.addresseeId));
    if (!isParty) return res.status(403).json({ error: 'Not your friendship.' });
    await f.deleteOne();
    // v534 — MARQUEUR FANTÔME. Supprimer un ami n'informait pas son app : ma
    // dernière position restait affichée sur SA carte jusqu'au redémarrage.
    // On lui envoie l'événement offline avec l'id référencé dans l'amitié
    // (celui que son app utilise pour ses marqueurs, cf. v526).
    try {
      const { emitToUser } = require('../sockets/emitter');
      const iAmRequester = gDel.set.has(String(f.requesterId));
      const otherId = iAmRequester ? f.addresseeId : f.requesterId;
      const otherRole = (iAmRequester ? f.addresseeModel : f.requesterModel).toLowerCase();
      const myRefId = iAmRequester ? f.requesterId : f.addresseeId;
      emitToUser(otherRole, String(otherId), 'map:friend-offline', {
        userId: String(myRefId),
        at: new Date().toISOString(),
      });
    } catch (_) { /* best-effort */ }
    res.json({ ok: true });
  } catch (e) {
    logger.error('[friends/delete]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── POST /friends/:id/share — toggle "I broadcast my position to X" ────────
router.post('/:id/share', requireAuth, async (req, res) => {
  try {
    const { share } = req.body;
    const user = me(req);
    const f = await Friendship.findById(req.params.id);
    if (!f || f.status !== 'accepted') {
      return res.status(404).json({ error: 'Accepted friendship not found.' });
    }
    // v526 — cross-rôle : le toggle marche depuis n'importe lequel de mes
    // profils (le flag modifié reste celui de MON côté de l'amitié).
    const gShare = await identityGroup(user.id);
    const isRequester = gShare.set.has(String(f.requesterId));
    const isAddressee = !isRequester && gShare.set.has(String(f.addresseeId));
    if (!isRequester && !isAddressee) {
      return res.status(403).json({ error: 'Not your friendship.' });
    }
    if (isRequester) f.requesterSharesPosition = !!share;
    if (isAddressee) f.addresseeSharesPosition = !!share;
    await f.save();
    // v534 — couper le partage retire IMMÉDIATEMENT mon marqueur de la carte
    // de cet ami (avant : le halo restait affiché jusqu'au redémarrage de
    // son app — cf. audit GPS, marqueur fantôme).
    if (!share) {
      try {
        const { emitToUser } = require('../sockets/emitter');
        const otherId = isRequester ? f.addresseeId : f.requesterId;
        const otherRole = (isRequester ? f.addresseeModel : f.requesterModel).toLowerCase();
        const myRefId = isRequester ? f.requesterId : f.addresseeId;
        emitToUser(otherRole, String(otherId), 'map:friend-offline', {
          userId: String(myRefId),
          at: new Date().toISOString(),
        });
      } catch (_) { /* best-effort */ }
    }
    res.json({ friendship: await enrichFriendship(f, user.id, undefined, gShare.set) });
  } catch (e) {
    logger.error('[friends/share]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── v23.1.170 — Suivi famille (PawFollow Famille €9.99) ───────────────────
//
// Daniel : "fais le suivi famille en plus, si une famille veux se suivre
// que juste en cliquand sur le nom ds sa liste damis sa le geoloclaise".
//
// Trois routes :
//   GET    /:id/track-access      → l'autre user peut-il être tracké ?
//   POST   /family/invite-member  → ajouter un membre à ma famille (titulaire)
//   DELETE /family/member/:userId → retirer un membre

const UserSubscription = require('../models/UserSubscription');
const { isInSameFamily, familyActiveMatch } = require('../models/UserSubscription');

/**
 * GET /friends/:id/track-access
 * Réponse : { canTrack: bool, reason: 'family' | 'shared' | 'none' | 'no_friendship' }
 *
 * Logique :
 *   - Si pas amis (friendship.accepted) → canTrack=false, reason='no_friendship'
 *   - Si même famille PawFollow Famille → canTrack=true, reason='family'
 *   - Si l'autre a flag share-position=true vers moi → canTrack=true, reason='shared'
 *   - Sinon canTrack=false, reason='none'
 */
router.get('/:id/track-access', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const otherId = req.params.id;
    if (!otherId) return res.status(400).json({ error: 'Friend id required.' });

    // Friendship status check
    // v526 — cross-rôle : l'amitié peut lier n'importe quel couple de nos
    // docs de rôle respectifs.
    const [gMeTrack, gOtherTrack] = await Promise.all([
      identityGroup(user.id),
      identityGroup(otherId),
    ]);
    const friendship = await Friendship.findOne({
      status: 'accepted',
      $or: [
        { requesterId: { $in: gMeTrack.ids }, addresseeId: { $in: gOtherTrack.ids } },
        { requesterId: { $in: gOtherTrack.ids }, addresseeId: { $in: gMeTrack.ids } },
      ],
    }).lean();
    // 671 — bloqué d'un côté ou de l'autre : comme s'il n'y avait plus d'amitié.
    if (!friendship || await require('../services/blockService').personsBlocked671(user.id, otherId)) {
      return res.json({ canTrack: false, reason: 'no_friendship' });
    }

    // Family check
    if (await isInSameFamily(user.id, otherId)) {
      return res.json({ canTrack: true, reason: 'family' });
    }

    // v23.1 part 226 — Daniel : "debloque le partage de position a mes
    // amis et famille si jai un abonnement paw follow". Si l'AMI a un
    // PawFollow actif, il broadcast a tous ses amis (v226 mapSocket) →
    // donc je peux le tracker. Symetriquement, on autorise aussi le tap
    // si MOI j'ai PawFollow (mon abo me debloque la fonctionnalite
    // "tracker mes amis").
    try {
      const { hasActivePawFollow } = require('../models/UserSubscription');
      const [iHavePawFollow, otherHasPawFollow] = await Promise.all([
        hasActivePawFollow(user.id),
        hasActivePawFollow(otherId),
      ]);
      if (iHavePawFollow || otherHasPawFollow) {
        return res.json({ canTrack: true, reason: 'pawfollow' });
      }
    } catch (_) {/* defensive */}

    // Per-friendship share flag (the OTHER must share with me).
    // v23.1.175 — Daniel : "reverifie que tte marche les suivis amis".
    // Bug audit : les noms de champs étaient WRONG (requesterShareWithAddressee
    // n'existe PAS dans le schéma Friendship). Les vrais champs sont
    // requesterSharesPosition / addresseeSharesPosition (cf. mapSocket.js:53-66
    // et Friendship.js:53-54).
    const otherSharesWithMe =
      (gOtherTrack.set.has(String(friendship.requesterId)) &&
        friendship.requesterSharesPosition === true) ||
      (gOtherTrack.set.has(String(friendship.addresseeId)) &&
        friendship.addresseeSharesPosition === true);
    if (otherSharesWithMe) {
      return res.json({ canTrack: true, reason: 'shared' });
    }

    return res.json({ canTrack: false, reason: 'none' });
  } catch (e) {
    logger.error('[friends/track-access]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * GET /friends/:id/last-position
 *
 * v23.1 part 239 — Daniel : "voir position live je clic sur witoulek qui
 * est a murcia et sa me met ma geolocalisation a pego" + "voir la carte
 * sa mouvre la carte google dans la ville au lieu de mouvrir le paw map
 * sur la position excat du sitter".
 *
 * Endpoint qui retourne la DERNIERE position GPS connue d'un ami/famille
 * (lue depuis User.location.coordinates, mise a jour par mapSocket
 * map:position-update toutes les 10s). Permet a Daniel de retrouver
 * la position EXACTE et FRAICHE d'un ami au lieu du fallback metadata
 * stocke dans le message (qui peut etre stale ou la mauvaise position).
 *
 * Reponse :
 *   200 { lat, lng, at } si trackable + position connue
 *   200 { lat: null, lng: null } si trackable mais pas de position
 *   403 { error: ... } si pas autorise (pas amis, pas meme famille, etc.)
 */
router.get('/:id/last-position', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const otherId = req.params.id;
    if (!otherId) return res.status(400).json({ error: 'Friend id required.' });

    // Reuse the track-access logic for security.
    // v526 — cross-rôle des deux côtés (cf. /track-access).
    const [gMeLp, gOtherLp] = await Promise.all([
      identityGroup(user.id),
      identityGroup(otherId),
    ]);
    const friendship = await Friendship.findOne({
      status: 'accepted',
      $or: [
        { requesterId: { $in: gMeLp.ids }, addresseeId: { $in: gOtherLp.ids } },
        { requesterId: { $in: gOtherLp.ids }, addresseeId: { $in: gMeLp.ids } },
      ],
    }).lean();

    // v23.1 part 243 — Daniel : "le bouton afficher position on off
    // marche pas y reste bloquer sur auto". Si l'ami a EXPLICITEMENT
    // toggle off sa switch "partager position", on doit refuser meme
    // si PawFollow / famille — son choix manuel prime sur le bypass abo.
    // On lit son share-flag EN PREMIER : si false → 403 immediat.
    const otherShareFlag = friendship
      ? (gOtherLp.set.has(String(friendship.requesterId))
          ? friendship.requesterSharesPosition
          : friendship.addresseeSharesPosition)
      : null;
    if (otherShareFlag === false) {
      return res.status(403).json({
        error: 'Friend opted out of position sharing.',
        canTrack: false,
      });
    }

    let canTrack = false;
    if (friendship && !(await require('../services/blockService').personsBlocked671(user.id, otherId))) { // 671
      // Family bypass.
      try {
        if (await isInSameFamily(user.id, otherId)) canTrack = true;
      } catch (_) {/* */}
      // PawFollow bypass (mine OR other's).
      if (!canTrack) {
        try {
          const { hasActivePawFollow } = require('../models/UserSubscription');
          const [mine, other] = await Promise.all([
            hasActivePawFollow(user.id),
            hasActivePawFollow(otherId),
          ]);
          if (mine || other) canTrack = true;
        } catch (_) {/* */}
      }
      // Per-friendship share flag.
      if (!canTrack) {
        const shares =
          (gOtherLp.set.has(String(friendship.requesterId)) &&
            friendship.requesterSharesPosition === true) ||
          (gOtherLp.set.has(String(friendship.addresseeId)) &&
            friendship.addresseeSharesPosition === true);
        if (shares) canTrack = true;
      }
    }

    if (!canTrack) {
      return res.status(403).json({
        error: 'Not authorized to track this user.',
        canTrack: false,
      });
    }

    // v526 — la position la plus FRAÎCHE parmi TOUS les docs de rôle de
    // l'ami : s'il diffuse depuis son profil owner/walker, la position à
    // jour est sur CE doc-là, pas sur celui référencé dans l'amitié.
    const MODELS = { Owner: require('../models/Owner'), Sitter: require('../models/Sitter'), Walker: require('../models/Walker') };
    let best = null;
    for (const d of gOtherLp.docs) {
      const Model = MODELS[d.model];
      if (!Model) continue;
      let doc = null;
      try { doc = await Model.findById(d.id).select('location').lean(); } catch (_) {/* */}
      const coords = doc?.location?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const at = doc.location?.updatedAt ? new Date(doc.location.updatedAt).getTime() : 0;
      if (!best || at > best.at) {
        best = { coords, at, model: d.model, city: doc.location?.city || '' };
      }
    }
    if (!best && !gOtherLp.docs.length) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (!best) {
      return res.json({ lat: null, lng: null, otherModel: gOtherLp.docs[0]?.model || null });
    }
    // GeoJSON stores [lng, lat]
    return res.json({
      lat: Number(best.coords[1]),
      lng: Number(best.coords[0]),
      otherModel: best.model,
      city: best.city,
    });
  } catch (e) {
    logger.error('[friends/last-position]', e);
    res.status(500).json({ error: e.message });
  }
});

/** v590 — tracé de la balade d'une session en direct (vide si indisponible). */
function _trail590(sess) {
  try {
    const { trailOf } = require('../sockets/mapSocket');
    return typeof trailOf === 'function' ? trailOf(sess) : [];
  } catch (_) {
    return [];
  }
}

/**
 * GET /friends/live-positions
 *
 * v23.1.351 — Daniel : "vérifie que quand on se connecte sur la PawMap la
 * 1re fois, tous les points, signalements ET amis/famille apparaissent".
 * AVANT : les positions amis n'arrivaient QUE par le live socket
 * (map:friend-position) → à la 1re ouverture la carte était vide d'amis
 * jusqu'au prochain tick GPS de LEUR téléphone, et un ami qui ne diffuse
 * pas n'apparaissait jamais (alors que sa dernière position est en base,
 * persistée toutes les 10s par mapSocket).
 *
 * Ce endpoint renvoie EN UNE FOIS la dernière position connue (< 24h) de
 * tous mes amis/famille TRAÇABLES, avec exactement les mêmes règles que
 * /:id/last-position : opt-out explicite prioritaire → famille → PawFollow
 * (le mien OU le sien) → flag de partage par amitié.
 */
router.get('/live-positions', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    // v526 — cross-rôle : (1) mes amitiés sont matchées sur TOUTES mes
    // identités ; (2) pour chaque ami, on prend sa position la plus FRAÎCHE
    // parmi ses 3 docs de rôle (il diffuse depuis son rôle COURANT, pas
    // forcément celui référencé dans l'amitié).
    const g = await identityGroup(user.id);
    // v589 — même ordre que le direct (la plus récente d'abord) : le
    // dédoublonnage par personne garde la même amitié, donc le même id.
    const friendships = require('../utils/friendshipOrder589').friendshipsPreferredFirst(
      await Friendship.find({
        status: 'accepted',
        $or: [
          { requesterId: { $in: g.ids } },
          { addresseeId: { $in: g.ids } },
        ],
      }).lean(),
    );

    const MODELS = {
      Owner: require('../models/Owner'),
      Sitter: require('../models/Sitter'),
      Walker: require('../models/Walker'),
    };
    const { hasActivePawFollow } = require('../models/UserSubscription');
    let minePawFollow = false;
    try { minePawFollow = await hasActivePawFollow(user.id); } catch (_) {/* */}

    const MAX_AGE_MS = 24 * 60 * 60 * 1000; // fraîcheur : 24h max
    const now = Date.now();
    const positions = [];
    const seenOther = new Set(); // dédoublonne si 2 amitiés couvrent la même personne
    // 671 — amitié d'avant un blocage : plus aucune position, dans les deux sens.
    const blocked671 = await require('../utils/nearbyHidden1812').blockedPeople(g.set);

    // v576 — PERFORMANCE. La boucle appelait `identityGroup(otherId)` pour
    // CHAQUE ami : 6 requêtes par ami, soit 600 requêtes pour 100 amis, à
    // chaque ouverture de la PawMap. On résout tout le monde en 6 requêtes.
    const livePersonIdx = await personIndex(
      friendships.map((f) => (g.set.has(String(f.requesterId))
        ? String(f.addresseeId) : String(f.requesterId))),
    );

    for (const f of friendships) {
      const iAmRequester = g.set.has(String(f.requesterId));
      const otherId = iAmRequester ? String(f.addresseeId) : String(f.requesterId);
      const otherModel = iAmRequester ? f.addresseeModel : f.requesterModel;
      // Mes propres profils ne sont pas des amis à suivre.
      if (g.set.has(otherId) || blocked671.has(otherId)) continue;

      // Opt-out explicite de L'AUTRE → jamais visible (prime sur tout).
      const otherShareFlag = iAmRequester
        ? f.addresseeSharesPosition
        : f.requesterSharesPosition;
      if (otherShareFlag === false) continue;

      let canTrack = false;
      try { if (await isInSameFamily(user.id, otherId)) canTrack = true; } catch (_) {/* */}
      if (!canTrack && minePawFollow) canTrack = true;
      if (!canTrack) {
        try { if (await hasActivePawFollow(otherId)) canTrack = true; } catch (_) {/* */}
      }
      if (!canTrack && otherShareFlag === true) canTrack = true;
      if (!canTrack) continue;

      const gOther = livePersonIdx.get(otherId)
        || { ids: [otherId], set: new Set([otherId]), docs: [] };
      // Repli : si la résolution du groupe a échoué, on garde au moins le
      // document référencé par l'amitié (comportement d'avant la v576).
      const otherDocs = gOther.docs.length
        ? gOther.docs
        : [{ id: otherId, model: otherModel || 'Owner' }];
      if ([...gOther.set].some((oid) => seenOther.has(oid))) continue;
      gOther.set.forEach((oid) => seenOther.add(oid));

      // v565 — point 23 (contrat §8) : la session RAM du diffuseur (dernière
      // position < 24 h, `lastSeenAt`) prime sur la base quand elle est plus
      // fraîche. Elle porte `stale` (> 3 min sans signal = « signal perdu »).
      let live = null;
      try {
        const { getLiveSessionForIds } = require('../sockets/mapSocket');
        live = getLiveSessionForIds([...gOther.set]);
      } catch (_) {/* */}

      // Position la plus fraîche (< 24h) parmi tous ses docs de rôle.
      // v584 (25/09) — on note aussi si un PARTAGE est actif (drapeau posé
      // par le service de fond Android) : sans partage, la position n'est
      // qu'un « vu il y a X », jamais un direct.
      let best = null;
      let docSharing = false;
      // v586 — « Masqué » : personne ne voit la personne sur la carte, même
      // ses amis (ni position, ni direct). Lu sur TOUS ses documents.
      let otherHidden = false;
      // v599 — nom + photo de la personne (premier document qui en porte).
      let otherCard = { name: '', avatar: '' };
      for (const d of otherDocs) {
        const Model = MODELS[d.model];
        if (!Model) continue;
        let doc = null;
        try {
          doc = await Model.findById(d.id)
            .select('location preferences.mapVisibility preferences.hideFromMap name firstName lastName avatar profilePicture').lean();
        } catch (_) {/* */}
        if (doc && mapVisibility.mapVisibilityOf(doc) === 'hidden') otherHidden = true;
        if (doc) {
          const c = require('../utils/personCard599').pickCard(doc);
          if (!otherCard.name && c.name) otherCard.name = c.name;
          if (!otherCard.avatar && c.avatar) otherCard.avatar = c.avatar;
        }
        const coords = doc?.location?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) continue;
        // v532 — le partage éteint n'efface plus les coordonnées (sinon le
        // prestataire disparaissait des résultats de recherche) : c'est ce
        // drapeau qui fait foi pour le direct.
        if (doc.location?.liveShareActive === false) continue;
        const at = doc.location?.updatedAt ? new Date(doc.location.updatedAt) : null;
        // v532 — `location.updatedAt` n'était déclaré dans AUCUN schéma, donc
        // jeté en silence par Mongoose : `at` valait toujours null et ce
        // filtre n'écartait JAMAIS rien. Une position vieille de plusieurs
        // semaines était renvoyée comme « en direct » et l'app affichait
        // « Vu à l'instant ». Le champ est déclaré depuis la v532 ; on écarte
        // en plus les positions SANS horodatage qui ne sont pas de vraies
        // positions live (anciennes adresses de profil).
        if (at && now - at.getTime() > MAX_AGE_MS) continue; // trop vieille
        if (!at && doc.location?.liveShareActive !== true) continue;
        const t = at ? at.getTime() : 0;
        const docLive = doc.location?.liveShareActive === true;
        if (docLive) docSharing = true;
        // v587 (25/09) — Daniel : « mon frère est affiché dans l'eau au lieu
        // de sa position ». Un partage en direct = la position GPS du
        // document QUI PARTAGE, jamais celle d'un autre de ses rôles (point
        // de profil, centre-ville, adresse d'inscription) même si ce dernier
        // a un horodatage plus récent (il bouge à chaque ouverture de l'app).
        if (!best || (docLive && !best.live) || (docLive === best.live && t > best.t)) {
          best = { coords, at, t, city: doc.location?.city || '', live: docLive };
        }
      }
      if (otherHidden) continue;
      // v565 — fusion RAM/base : on garde la plus fraîche des deux.
      if (live && (!best || live.at >= best.t)) {
        best = {
          coords: [live.lng, live.lat],
          at: new Date(live.at),
          t: live.at,
          city: live.city || (best && best.city) || '',
          lastSeenAt: new Date(live.lastSeenAt),
        };
      }
      if (!best) continue;

      const lastSeen = best.lastSeenAt || best.at || null;
      const { LIVE_STALE_MS } = require('../sockets/mapSocket');
      // v584 (25/09) — état VRAI : une session RAM (le diffuseur partage
      // depuis son téléphone, la session disparaît quand il arrête) ou le
      // drapeau `liveShareActive` = partage actif ; sinon « vu il y a X ».
      const sharing = !!live || docSharing;
      const state = liveState({ sharing, lastSeenAt: lastSeen, now });
      // Daniel (25/09) : « si quelqu'un se déplace, on ne peut pas garder la
      // vieille position ». Sans partage actif et récent (< 10 min), la
      // position live n'est PAS renvoyée : il reste la position de profil
      // (floutée, couche monde) et « vu il y a X » sur la fiche.
      if (state === 'seen') continue;
      const lastSeenMs = lastSeen ? new Date(lastSeen).getTime() : null;
      positions.push({
        // userId = l'id référencé dans l'amitié → l'app matche ses markers.
        userId: otherId,
        role: String(otherModel || 'Owner').toLowerCase(),
        lat: Number(best.coords[1]),
        lng: Number(best.coords[0]),
        at: best.at ? best.at.toISOString() : null,
        city: best.city,
        // v565 (contrat §8) : « vu il y a X min » + « signal perdu ».
        lastSeenAt: lastSeen ? new Date(lastSeen).toISOString() : null,
        stale: !lastSeen || (now - new Date(lastSeen).getTime()) > LIVE_STALE_MS,
        // v584 (25/09) — `sharing` : un partage est actif ; `state` :
        // 'live' (partage actif ET < 2 min) · 'lost' (2–10 min) · 'seen'
        // (pas de partage, ou plus de 10 min : rien de « direct »).
        sharing,
        state,
        live: state === 'live',
        // v587 — âge du dernier signe de vie mesuré par le SERVEUR : l'app
        // recalcule « en direct / signal perdu » sans dépendre de l'heure de
        // son téléphone (une horloge en avance de 2 min affichait « signal
        // perdu » à un direct parfaitement vivant).
        ageMs: lastSeenMs == null ? null : Math.max(0, now - lastSeenMs),
        // v590 — tracé de la balade (session en direct seulement).
        trail: live ? _trail590(live) : [],
        // 610 — début réel de la balade : « en balade · 12 min » dans la
        // liste de la patte verte du menu (session en direct seulement).
        startedAt: live && live.startedAt ? new Date(live.startedAt).toISOString() : null,
        // v599 — nom + photo : le rond n'est plus vide avant la liste d'amis.
        name: otherCard.name,
        avatar: otherCard.avatar,
      });
    }

    // v589 — prestataire EN SERVICE pour moi (propriétaire d'une garde ou
    // d'une promenade en cours) : son direct, amis ou non
    // (utils/bookingLive589.js).
    try {
      const { activeServiceProvidersFor } = require('../utils/bookingLive589');
      const provs = await activeServiceProvidersFor(g.ids);
      if (provs.length) {
        const { getLiveSessionForIds, LIVE_STALE_MS } = require('../sockets/mapSocket');
        const pIdx = await personIndex(provs.map((p) => p.id));
        for (const pv of provs) {
          const grp = pIdx.get(pv.id) || { ids: [pv.id] };
          const gIds = (grp.ids || [pv.id]).map(String);
          if (positions.some((x) => gIds.includes(String(x.userId)))) continue;
          const sess = getLiveSessionForIds(gIds);
          if (!sess) continue;
          const lastSeen = new Date(sess.lastSeenAt);
          const state = liveState({ sharing: true, lastSeenAt: lastSeen, now });
          if (state === 'seen') continue;
          positions.push({
            userId: pv.id,
            role: pv.role,
            lat: Number(sess.lat),
            lng: Number(sess.lng),
            at: new Date(sess.at).toISOString(),
            city: sess.city || '',
            lastSeenAt: lastSeen.toISOString(),
            stale: (now - lastSeen.getTime()) > LIVE_STALE_MS,
            sharing: true,
            state,
            live: state === 'live',
            ageMs: Math.max(0, now - lastSeen.getTime()),
            trail: _trail590(sess),
            personIds: gIds,
            bookingId: pv.bookingId,
            booking: true,
            // v599 — le prestataire suivi n'est pas forcément un ami : sa
            // photo et son nom viennent d'ici (capture « Po de la Isla »).
            ...(await require('../utils/personCard599').cardFor(pv.id, pv.role)),
          });
        }
      }
    } catch (e) {
      logger.warn(`[friends/live-positions] prestation en cours : ${e.message}`);
    }

    res.json({ positions });
  } catch (e) {
    logger.error('[friends/live-positions]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * GET /friends/family/members
 * Liste les membres de MA famille PawFollow + retourne mon statut titulaire.
 * Format de réponse :
 *   {
 *     hasActiveFamilyPlan: bool,
 *     members: [{ id, role, name, avatar, addedAt, email }],
 *     remainingSlots: number (4 - members.length quand active, 0 sinon)
 *   }
 */
router.get('/family/members', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const now = new Date();
    // v23.1 part 249 — Daniel : "ps famille nest tjr pas rajouter ds le
    // site web". Cause racine identifiee : la query etait CASE-SENSITIVE
    // sur userModel (cherchait 'Owner' / 'Sitter' / 'Walker') alors que
    // certains docs UserSubscription stockent en lowercase ('owner' etc.).
    // Resultat : si tu es titulaire de la sub Famille mais que ton sub
    // doc a userModel='owner' (lowercase), la query rate, hasActiveFamilyPlan
    // = false, et l'UI cote site web affiche zero famille.
    //
    // En plus, on couvre maintenant le cas "je suis membre d'une autre
    // famille" : un cluster de family-related users est retourne, regroupant :
    //   1. Mes membres (si je suis titulaire)
    //   2. Le titulaire + autres membres de la sub qui m'inclut (si je suis
    //      membre d'une famille d'un autre)
    // Cela donne au frontend une vue globale "ma famille étendue".
    // v23.1.281 — on UNIFIE la détection titulaire avec resolveOwnFamilySub
    // (même résolveur robuste que l'ajout/retrait : oldId + docs même email +
    // balayage email-titulaire + self-heal/re-point). Ainsi isHolder reflète
    // EXACTEMENT la capacité réelle d'ajouter/retirer (plus de désync entre la
    // carte "Inviter" et l'échec FAMILY_PLAN_REQUIRED).
    let ownSub = null;
    try {
      ownSub = await resolveOwnFamilySub(user);
    } catch (_) {
      ownSub = null;
    }

    // Subs qui m'incluent comme membre (someone else's family).
    // v23.1.283 — famille active tolérante (familyExpiry OU ancien plan).
    // v576 — j'ai pu être invité sous un AUTRE de mes profils : sans le groupe
    // d'identité, la famille « disparaissait » en changeant de rôle.
    const gFam = await identityGroup(user.id);
    const subsHostingMe = await UserSubscription.find({
      'familyMembers.userId': { $in: gFam.ids },
      ...familyActiveMatch(now),
    }).lean();

    // Aggregation : map id -> familyMemberEntry pour dedup.
    const byId = new Map();

    if (ownSub && Array.isArray(ownSub.familyMembers)) {
      for (const m of ownSub.familyMembers) {
        const id = String(m.userId);
        byId.set(id, {
          userId: id,
          userModel: m.userModel,
          email: m.email || null,
          addedAt: m.addedAt,
          status: m.status || 'active',
          // v23.1.336 — Daniel : "retirer famille bug 404 tjr". Ces membres
          // appartiennent à MA famille (je suis titulaire) → RETIRABLES. Les
          // autres (familles où je suis juste membre) ne le sont pas → le
          // frontend ne montrera le bouton retirer que si removable=true.
          removable: true,
        });
      }
    }
    for (const sub of subsHostingMe) {
      // Le titulaire de cette sub est un de mes "family circle".
      const holderId = String(sub.userId);
      if (!gFam.set.has(holderId) && !byId.has(holderId)) {
        byId.set(holderId, {
          userId: holderId,
          userModel: sub.userModel,
          email: null,
          addedAt: sub.createdAt,
          status: 'active', // le titulaire est always actif
        });
      }
      // Et les autres membres (sauf moi).
      for (const m of (sub.familyMembers || [])) {
        const id = String(m.userId);
        if (gFam.set.has(id)) continue; // c'est moi, sous l'un de mes profils
        if (byId.has(id)) continue;
        byId.set(id, {
          userId: id,
          userModel: m.userModel,
          // 607 (ZOE) — membre d'une famille dont je ne suis PAS titulaire :
          // je ne reçois pas l'e-mail des autres membres (seul le titulaire,
          // qui les a invités par e-mail, le voit).
          email: null,
          addedAt: m.addedAt,
          status: m.status || 'active',
        });
      }
    }

    // hasActiveFamilyPlan = je suis titulaire d'une sub active OU je suis
    // membre actif d'une sub. C'est plus permissif que l'ancienne version.
    const hasActiveFamilyPlan = !!ownSub || subsHostingMe.length > 0;

    // v23.1.281 — Daniel : "je n'arrive pas à ajouter de membre famille" alors
    // que la carte affiche la famille. CAUSE : il est MEMBRE d'une famille (pas
    // titulaire) → l'app lui montrait l'UI titulaire ("Inviter un membre") qui
    // échoue forcément (seul le titulaire peut ajouter/retirer). On expose donc
    // isHolder + holder pour que l'app affiche le bon état (titulaire vs membre).
    const isHolder = !!ownSub;
    let holder = null;
    if (!isHolder && subsHostingMe.length > 0) {
      const hostSub = subsHostingMe[0];
      try {
        const hMini = await fetchUserMini(hostSub.userId, hostSub.userModel);
        holder = {
          id: String(hostSub.userId),
          role: String(hostSub.userModel || '').toLowerCase(),
          name: hMini?.name || '',
          avatar: hMini?.avatar || '',
        };
      } catch (_) {/* defensive */}
    }

    if (byId.size === 0) {
      return res.json({
        hasActiveFamilyPlan,
        isHolder,
        holder,
        members: [],
        remainingSlots: ownSub
          ? Math.max(0, 5 - (Array.isArray(ownSub.familyMembers) ? ownSub.familyMembers.length : 0))
          : 0,
      });
    }

    const raw = Array.from(byId.values());
    // v23.1.398 — Daniel : « mon frère a Paw Premium mais reste violet
    // famille, pas de couronne ». La couche carte doit savoir QUELS membres
    // sont Premium. On résout premiumExpiry pour chaque membre en UNE requête.
    const memberIds = raw.map((m) => m.userId);
    const premiumSet = new Set();
    try {
      const premSubs = await UserSubscription.find({
        userId: { $in: memberIds },
        premiumExpiry: { $gt: now },
      }).select('userId').lean();
      for (const s of premSubs) premiumSet.add(String(s.userId));
    } catch (_) {/* best-effort : pas de couronne plutôt qu'un 500 */}
    // Enrichit avec nom + avatar + role normalise via fetchUserMini.
    const enriched = await Promise.all(
      raw.map(async (m) => {
        const mini = await fetchUserMini(m.userId, m.userModel);
        return {
          id: String(m.userId),
          role: (m.userModel || '').toLowerCase(),
          name: mini?.name || '',
          avatar: mini?.avatar || '',
          addedAt: m.addedAt,
          email: m.email,
          status: m.status,
          // v23.1.336 — true seulement pour les membres de MA famille (je suis
          // titulaire). Le frontend masque le bouton retirer si false.
          removable: m.removable === true,
          // v23.1.280 — tier PawSpot actif du membre → anneau doré/bleu sur
          // l'avatar dans l'onglet Famille de l'app (parité _FriendTile).
          pawSpotTier: mini?.pawSpotTier || null,
          // v23.1.398 — Paw Premium actif → couronne 👑 + anneau OR sur la carte.
          // v500 — alignement amis/famille : fetchUserMini renvoie déjà isPremium
          // AVEC le fallback staff (isStaff=true ⇒ premium). On l'OR avec
          // premiumSet pour qu'un membre famille STAFF ait aussi la couronne,
          // exactement comme dans la liste d'amis (cf. ligne ~442).
          isPremium: premiumSet.has(String(m.userId)) || mini?.isPremium === true,
          // v451 — email pour la résolution premium CROSS-RÔLE (cf ci-dessous).
          _email: (mini?.email || '').toLowerCase(),
          // v451 — Daniel : « la famille garde le profil supprimé ». mini==null
          // = compte supprimé → on marque pour l'exclure de la liste (auto-clean).
          _deleted: !mini,
        };
      }),
    );

    // v451 — Daniel : « mon frère est Paw Premium, lui se voit Premium mais moi
    // je le vois en promeneur ». RACINE multi-profil (1 compte = 3 docs rôle aux
    // _id différents) : la famille stocke l'id d'UN rôle (ex. promeneur) mais le
    // premiumExpiry du frère peut être sur un AUTRE doc rôle (ex. owner) →
    // premiumSet (par userId) le rate. On résout donc le premium AUSSI par EMAIL
    // sur les 3 collections de rôle (couvre les comptes frères même si la sync
    // inter-rôles n'a pas tourné).
    try {
      const emails = [...new Set(enriched.map((e) => e._email).filter(Boolean))];
      if (emails.length) {
        const idToEmail = new Map();
        for (const RM of [Owner, Sitter, Walker]) {
          // eslint-disable-next-line no-await-in-loop
          const docs = await RM.find({ email: { $in: emails } }).select('_id email verified oldId').lean();
          const apart676 = await apartIds676(docs); // 677 — l'abonnement d'un profil créé à part n'est pas celui de la personne
          for (const d of docs) if (!apart676.has(String(d._id))) idToEmail.set(String(d._id), (d.email || '').toLowerCase());
        }
        const sibIds = [...idToEmail.keys()];
        const premiumEmails = new Set();
        if (sibIds.length) {
          const sibSubs = await UserSubscription.find({
            userId: { $in: sibIds },
            premiumExpiry: { $gt: now },
          }).select('userId').lean();
          for (const s of sibSubs) {
            const em = idToEmail.get(String(s.userId));
            if (em) premiumEmails.add(em);
          }
        }
        for (const e of enriched) {
          if (!e.isPremium && e._email && premiumEmails.has(e._email) && !(await identityGroup(String(e.id))).apart676) e.isPremium = true;
        }
      }
    } catch (_) {/* best-effort */}
    for (const e of enriched) delete e._email;

    // v451 — exclut les membres dont le compte a été supprimé + purge ces
    // entrées des familyMembers (best-effort) pour qu'elles ne réapparaissent
    // jamais (« quand on supprime, tout disparaît »).
    const aliveMembers = enriched.filter((m) => !m._deleted);
    const deletedMemberIds = enriched.filter((m) => m._deleted).map((m) => m.id);
    if (deletedMemberIds.length) {
      try {
        await UserSubscription.updateMany(
          { 'familyMembers.userId': { $in: deletedMemberIds } },
          { $pull: { familyMembers: { userId: { $in: deletedMemberIds } } } },
        );
      } catch (_) {/* best-effort */}
    }
    for (const e of aliveMembers) delete e._deleted;

    // remainingSlots compte les actives de la sub que JE detiens.
    const ownActiveCount = ownSub
      ? (Array.isArray(ownSub.familyMembers) ? ownSub.familyMembers : [])
          .filter((m) => !m.status || m.status === 'active').length
      : 0;
    res.json({
      hasActiveFamilyPlan,
      isHolder,
      holder,
      members: aliveMembers,
      remainingSlots: ownSub ? Math.max(0, 5 - ownActiveCount) : 0,
    });
  } catch (e) {
    logger.error('[friends/family/members]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * POST /friends/family/invite-member  body: { userId, userRole, email? }
 * Le titulaire d'une sub PawFollow Famille active ajoute jusqu'à 4 membres.
 * 403 si pas de sub famille active. 409 si déjà membre. 422 si limite atteinte.
 */
router.post('/family/invite-member', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const { userId, userRole, email } = req.body || {};
    if (!userId || !userRole) {
      return res
        .status(400)
        .json({ error: 'userId and userRole are required.' });
    }
    const targetModel = ROLE_TO_MODEL_NAME[String(userRole).toLowerCase()];
    if (!targetModel) {
      return res.status(400).json({ error: 'Invalid userRole.' });
    }
    const now = new Date();
    // v23.1.266 — résolution robuste + SELF-HEAL de la sub Famille : gère les
    // abonnements orphelins (rattachés à un ancien doc après un switchRole
    // antérieur au fix de migration) et les répare. Voir resolveOwnFamilySub.
    const sub = await resolveOwnFamilySub(user);
    if (!sub) {
      return res.status(403).json({
        error: 'Active PawFollow Famille subscription required.',
        code: 'FAMILY_PLAN_REQUIRED',
      });
    }
    sub.familyMembers = sub.familyMembers || [];
    // v23.1.179 — Daniel : "c 5 membres" (pas 4). Le plan PawFollow Famille
    // permet jusqu'à 5 membres en plus du titulaire (5 emplacements
    // d'invités, total 6 personnes dans la famille avec le titulaire).
    if (sub.familyMembers.length >= 5) {
      return res.status(422).json({
        error: 'Family is full (5 members max in addition to you).',
        code: 'FAMILY_FULL',
      });
    }
    // v576 — un humain ne compte qu'une fois : on refuse l'invitation si un
    // de ses AUTRES profils est déjà membre (sinon la même personne occupait
    // deux ou trois des cinq places).
    const gTarget = await identityGroup(userId);
    if (sub.familyMembers.some((m) => gTarget.set.has(String(m.userId)))) {
      return res.status(409).json({ error: 'Already a family member.' });
    }
    // v23.1.183 — Daniel : "developpe le sous menu amis famislle pour
    // accepter refuse rbloquer les demande damis et famille". Status
    // 'pending' au lieu d'auto-add : le destinataire reçoit une notif
    // family_invitation_received et doit accepter ou refuser depuis la
    // cloche pour rejoindre la famille.
    sub.familyMembers.push({
      userId,
      userModel: targetModel,
      email: email || undefined,
      addedAt: now,
      status: 'pending',
    });
    await sub.save();

    // ID du sous-document qu'on vient d'ajouter (pour l'accept/refuse).
    const invitation = sub.familyMembers[sub.familyMembers.length - 1];
    const invitationId = String(invitation._id);

    // v23.1.183 — Notif au destinataire avec INVITATION (pas family_member_added).
    try {
      const { sendNotification } = require('../services/notificationSender');
      await sendNotification({
        userId,
        role: String(userRole).toLowerCase(),
        type: 'family_invitation_received',
        data: {
          invitationId,
          familyOwnerId: String(user.id),
          familyOwnerRole: String(user.model).toLowerCase(),
        },
      });
    } catch (_) {/* non-critical */}

    res.status(201).json({
      success: true,
      invitationId,
      status: 'pending',
      familyMembersCount: sub.familyMembers.length,
      remainingSlots: 5 - sub.familyMembers.length,
    });
  } catch (e) {
    logger.error('[friends/family/invite-member]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * POST /friends/family/invite-by-email  body: { email }
 * v23.1.174 — Daniel : "Par email : si l'email existe dans Firestore → envoyer
 * demande in-app ; sinon → envoyer email d'invitation HoPetSit".
 *
 * 1. On cherche l'email dans Owner / Sitter / Walker
 * 2. Si trouvé → ajoute à family (même logique que invite-member)
 * 3. Sinon → envoie un email SendGrid avec lien d'inscription parrainage
 *    https://hopetsit.com/invite/family/{token} qui auto-accepte la demande
 *    famille après inscription.
 */
router.post('/family/invite-by-email', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email required.' });
    }
    const now = new Date();
    // v23.1.266 — résolution robuste + SELF-HEAL de la sub Famille : gère les
    // abonnements orphelins (rattachés à un ancien doc après un switchRole
    // antérieur au fix de migration) et les répare. Voir resolveOwnFamilySub.
    const sub = await resolveOwnFamilySub(user);
    if (!sub) {
      return res.status(403).json({
        error: 'Active PawFollow Famille subscription required.',
        code: 'FAMILY_PLAN_REQUIRED',
      });
    }
    sub.familyMembers = sub.familyMembers || [];
    // v23.1.179 — max 5 membres invités (cohérence avec invite-member).
    if (sub.familyMembers.length >= 5) {
      return res.status(422).json({
        error: 'Family is full.',
        code: 'FAMILY_FULL',
      });
    }

    // 1. Cherche l'email dans les 3 collections.
    const [owner, sitter, walker] = await Promise.all([
      Owner.findOne({ email }).select('_id name verified oldId').lean(),
      Sitter.findOne({ email }).select('_id name verified oldId').lean(),
      Walker.findOne({ email }).select('_id name verified oldId').lean(),
    ]).then((found) => { // 677 — la vraie personne, jamais un profil jamais confirmé créé à part avec son adresse
      const main = mainDocs676(found.filter(Boolean));
      return found.map((d) => (d && main.includes(d) ? d : null));
    });
    const existing = owner || sitter || walker;
    if (existing) {
      const targetModel = owner ? 'Owner' : sitter ? 'Sitter' : 'Walker';
      const targetId = String(existing._id);
      if (sub.familyMembers.some((m) => String(m.userId) === targetId)) {
        return res.status(409).json({ error: 'Already a family member.' });
      }
      sub.familyMembers.push({
        userId: targetId,
        userModel: targetModel,
        email,
        addedAt: now,
      });
      await sub.save();
      try {
        const { sendNotification } = require('../services/notificationSender');
        await sendNotification({
          userId: targetId,
          role: targetModel.toLowerCase(),
          type: 'family_member_added',
          title: 'family_member_added_title',
          body: 'family_member_added_body',
          data: { addedBy: String(user.id) },
        });
      } catch (_) {/* non-critical */}
      return res.status(201).json({
        success: true,
        mode: 'existing_user',
        familyMembersCount: sub.familyMembers.length,
        remainingSlots: 5 - sub.familyMembers.length,
      });
    }

    // 2. User pas trouvé → on envoie un email d'invitation parrainage.
    // L'invité reçoit un lien https://hopetsit.com/invite/family/<token>
    // qui après inscription auto-accepte la demande famille.
    try {
      const emailService = require('../services/emailService');
      const inviteUrl =
        `${process.env.WEBSITE_URL || 'https://hopetsit.com'}` +
        `/invite/family/${encodeURIComponent(email)}?from=${user.id}`;
      // emailService.sendFamilyInvite est defensif : si pas dispo, on stocke
      // juste l'email dans family pending pour retry plus tard.
      if (typeof emailService.sendFamilyInvite === 'function') {
        await emailService.sendFamilyInvite({
          to: email,
          inviterName: (await me(req)).id, // sera enrichi côté service
          inviteUrl,
        });
      }
    } catch (e) {
      logger.warn('[friends/family/invite-by-email] email send failed', e);
    }

    // On track quand même l'invite envoyée (sans la réserver dans family
    // tant qu'elle n'est pas créée). Daniel peut suivre depuis un futur
    // écran "Invitations envoyées".
    return res.status(202).json({
      success: true,
      mode: 'email_invite_sent',
      email,
    });
  } catch (e) {
    logger.error('[friends/family/invite-by-email]', e);
    res.status(500).json({ error: e.message });
  }
});

/** DELETE /friends/family/member/:userId — titulaire retire un membre. */
router.delete('/family/member/:userId', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const targetId = req.params.userId;
    // v23.1.279 — Daniel : "je n'arrive pas à enlever un membre de famille".
    // CAUSE RACINE : ce DELETE était CASE-SENSITIVE sur userModel + exigeait
    // userId = user.id EXACT (aucun self-heal) → si la sub titulaire est
    // rattachée à un ancien doc de rôle, retrait raté en 404.
    // v23.1.281 — on UNIFIE avec resolveOwnFamilySub (même résolveur robuste
    // que l'ajout : oldId + docs même email + balayage email-titulaire). Ainsi
    // ajout ET retrait trouvent toujours la même sub titulaire.
    // v23.1.334 — Daniel : "retirer famille bug tjr" (404 Member not in family).
    // CAUSE RACINE : la LISTE affichée (GET /family/members) agrège les membres
    // de PLUSIEURS subs (celle que je détiens via resolveOwnFamilySub + d'autres
    // re-pointées / sur un autre de mes rôles). Mais le DELETE n'agissait que sur
    // resolveOwnFamilySub → si le membre était dans une AUTRE sub que je détiens,
    // 404 "Member not in family". FIX : on rassemble TOUTES mes identités de
    // titulaire (id + oldId + docs même email owner/sitter/walker) et on retire
    // le membre de TOUTE sub Famille que JE détiens qui le contient.
    const UserSubscription = require('../models/UserSubscription');
    const myHolderIds = new Set([String(user.id)]);
    let myEmail = null;
    try {
      const Model = MODEL_BY_NAME[user.model];
      const meDoc = Model
        ? await Model.findById(user.id).select('email oldId').lean()
        : null;
      if (meDoc && meDoc.oldId) myHolderIds.add(String(meDoc.oldId));
      if (meDoc && meDoc.email) {
        myEmail = String(meDoc.email).toLowerCase();
        const [owners, sitters, walkers] = await Promise.all([
          Owner.find({ email: meDoc.email }).select('_id oldId verified').lean(),
          Sitter.find({ email: meDoc.email }).select('_id oldId verified').lean(),
          Walker.find({ email: meDoc.email }).select('_id oldId verified').lean(),
        ]);
        for (const d of sameDocs676(user.id, [...owners, ...sitters, ...walkers])) { // 677
          myHolderIds.add(String(d._id));
          if (d.oldId) myHolderIds.add(String(d.oldId));
        }
      }
    } catch (e) {
      logger.warn('[family/member DELETE] holder-id resolution failed', e.message);
    }

    // v23.1.335 — Daniel : "tjr 404". CAUSE FINE : la sub Famille peut être
    // rattachée à un holder dont l'ID n'est PAS dans mes identités (doc de rôle
    // supprimé après switchRole / chaîne oldId cassée) → le filtre par ID seul
    // la ratait. On garde donc les subs contenant le membre dont le TITULAIRE a
    // mon email (même logique que resolveOwnFamilySub email-recovery).
    // v576 — le membre a pu être ajouté sous un autre de ses profils : on le
    // cherche sur tout son groupe d'identité.
    const gMember = await identityGroup(targetId);
    const subsWithMember = await UserSubscription.find({
      'familyMembers.userId': { $in: gMember.ids },
    });
    const subs = [];
    for (const sub of subsWithMember) {
      if (myHolderIds.has(String(sub.userId))) { subs.push(sub); continue; }
      if (myEmail) {
        try {
          const HolderModel = MODEL_BY_NAME[sub.userModel]
            || MODEL_BY_NAME[ROLE_TO_MODEL_NAME[String(sub.userModel).toLowerCase()]];
          const holderDoc = HolderModel
            ? await HolderModel.findById(sub.userId).select('email').lean()
            : null;
          if (holderDoc && holderDoc.email
              && String(holderDoc.email).toLowerCase() === myEmail
              && await samePersonNow676(user.id, sub.userId)) { // 677
            subs.push(sub);
          }
        } catch (_) {/* defensive */}
      }
    }
    if (!subs.length) {
      return res.status(404).json({ error: 'Member not in family.' });
    }
    let removed = 0;
    let lastSub = null;
    for (const sub of subs) {
      const before = (sub.familyMembers || []).length;
      sub.familyMembers = (sub.familyMembers || []).filter(
        (m) => !gMember.set.has(String(m.userId)),
      );
      if (sub.familyMembers.length !== before) {
        await sub.save();
        removed += before - sub.familyMembers.length;
        lastSub = sub;
      }
    }
    if (removed === 0 || !lastSub) {
      return res.status(404).json({ error: 'Member not in family.' });
    }
    logger.info(
      `[family/member DELETE] ${user.model}:${user.id} retiré ${targetId} `
      + `de ${subs.length} sub(s) détenue(s)`,
    );
    res.json({
      success: true,
      familyMembersCount: (lastSub.familyMembers || []).length,
      remainingSlots: 5 - (lastSub.familyMembers || []).length,
    });
  } catch (e) {
    logger.error('[friends/family/member DELETE]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * POST /friends/family/leave — un MEMBRE quitte la/les famille(s) dont il fait
 * partie (se retire lui-même des familyMembers du/des titulaire(s)).
 *
 * v23.1.282 — Daniel : "j'ai l'abonnement famille et c'est bloqué, impossible
 * d'ajouter/enlever". CAUSE : dadaciao84 est MEMBRE de la famille d'un autre
 * compte → il ne peut pas gérer de famille tant qu'il est membre. On lui donne
 * une sortie : quitter la famille. Ensuite il est libre d'être son propre
 * titulaire (acheter PawFamily) ou d'être réinvité ailleurs.
 */
router.post('/family/leave', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const now = new Date();
    // Toutes les subs Famille actives où je figure comme membre.
    // v576 — sur mes 3 profils : j'ai pu être invité sous un autre rôle.
    const gLeave = await identityGroup(user.id);
    const subs = await UserSubscription.find({
      'familyMembers.userId': { $in: gLeave.ids },
      ...familyActiveMatch(now),
    });
    let removed = 0;
    for (const sub of subs) {
      const before = (sub.familyMembers || []).length;
      sub.familyMembers = (sub.familyMembers || []).filter(
        (m) => !gLeave.set.has(String(m.userId)),
      );
      if (sub.familyMembers.length !== before) {
        removed += before - sub.familyMembers.length;
        await sub.save();
      }
    }
    if (removed === 0) {
      return res
        .status(404)
        .json({ error: 'Not a member of any family.', code: 'NOT_A_MEMBER' });
    }
    res.json({ success: true, leftFamilies: subs.length });
  } catch (e) {
    logger.error('[friends/family/leave]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * v23.1.185 — Daniel mockup : nouvel onglet "Animaux" dans Famille &
 * Amis qui liste les pets de mes amis acceptes + membres famille
 * actifs. Permet de les contacter / suivre en un tap.
 *
 * GET /friends/pets
 * Renvoie { pets: [{ id, petName, breed, avatar, ownerId, ownerRole,
 * ownerName }] }.
 */
router.get('/pets', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    // 1) Collecte les userIds de mes amis acceptes + membres famille active.
    // v576 — cette route filtrait encore sur (id + modèle) du rôle ACTIF : les
    // animaux des amis ajoutés depuis un autre profil n'apparaissaient jamais.
    // On matche mon groupe d'identité, et on retient TOUS les ids de rôle de
    // chaque ami (l'animal est rattaché à son document Owner, qui n'est pas
    // forcément celui référencé dans l'amitié).
    const gPets = await identityGroup(user.id);
    const friends = await Friendship.find({
      status: 'accepted',
      $or: [
        { requesterId: { $in: gPets.ids } },
        { addresseeId: { $in: gPets.ids } },
      ],
    }).lean();
    const rawOthers = [];
    for (const f of friends) {
      const otherId = gPets.set.has(String(f.requesterId))
        ? String(f.addresseeId) : String(f.requesterId);
      if (!gPets.set.has(otherId)) rawOthers.push(otherId);
    }
    const friendIds = new Set();
    if (rawOthers.length) {
      const idx = await personIndex(rawOthers);
      for (const id of rawOthers) {
        const e = idx.get(id);
        if (e) e.ids.forEach((x) => friendIds.add(x));
        else friendIds.add(id);
      }
    }
    // Famille : titulaire ou membre actif.
    const now = new Date();
    const ownSub = await UserSubscription.findOne({
      userId: { $in: gPets.ids },
      ...familyActiveMatch(now),
    }).lean();
    if (ownSub && Array.isArray(ownSub.familyMembers)) {
      for (const m of ownSub.familyMembers) {
        if (!m.status || m.status === 'active') friendIds.add(String(m.userId));
      }
    }
    const subsHostingMe = await UserSubscription.find({
      'familyMembers.userId': { $in: gPets.ids },
      ...familyActiveMatch(now),
    }).lean();
    for (const sub of subsHostingMe) {
      friendIds.add(String(sub.userId));
      for (const m of (sub.familyMembers || [])) {
        if ((!m.status || m.status === 'active')
            && !gPets.set.has(String(m.userId))) {
          friendIds.add(String(m.userId));
        }
      }
    }
    for (const id of gPets.ids) friendIds.delete(String(id));
    if (friendIds.size === 0) {
      return res.json({ pets: [] });
    }
    // 2) Resolve owner mini + fetch pets. Seuls les Owner ont des pets.
    const Owner = require('../models/Owner');
    const Pet = require('../models/Pet');
    const ownerIds = Array.from(friendIds);
    const owners = await Owner.find({ _id: { $in: ownerIds } })
      .select('name avatar')
      .lean();
    const ownerById = {};
    for (const o of owners) ownerById[String(o._id)] = o;
    const pets = await Pet.find({ ownerId: { $in: ownerIds } })
      .select('petName breed avatar ownerId photos')
      .lean();
    const enriched = pets.map((p) => {
      const owner = ownerById[String(p.ownerId)] || {};
      return {
        id: String(p._id),
        petName: p.petName || '',
        breed: p.breed || '',
        avatar: p.avatar?.url || (Array.isArray(p.photos) && p.photos[0]?.url) || '',
        ownerId: String(p.ownerId),
        ownerRole: 'owner',
        ownerName: owner.name || '',
      };
    });
    res.json({ pets: enriched });
  } catch (e) {
    logger.error('[friends/pets]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * v23.1.183 — Daniel : "developpe le sous menu amis famislle pour
 * accepter refuse rbloquer les demande damis et famille".
 *
 * GET /friends/family/invitations
 * Liste les invitations famille EN ATTENTE adressées au user courant.
 * Cherche dans toutes les UserSubscription famille actives où
 * familyMembers contient { userId: moi, status: 'pending' }.
 */
router.get('/family/invitations', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const now = new Date();
    // v576 — une invitation famille s'adresse à la PERSONNE : elle doit être
    // visible (et acceptable) depuis n'importe lequel de ses 3 profils.
    const gInv = await identityGroup(user.id);
    const subs = await UserSubscription.find({
      'familyMembers.userId': { $in: gInv.ids },
      'familyMembers.status': 'pending',
      ...familyActiveMatch(now),
    }).lean();

    const invitations = [];
    for (const sub of subs) {
      const member = (sub.familyMembers || []).find(
        (m) => gInv.set.has(String(m.userId)) && m.status === 'pending',
      );
      if (!member) continue;
      // Récupère le nom du titulaire pour l'afficher dans la cloche.
      const ownerModel = require('../models/' + sub.userModel);
      let ownerDoc = await ownerModel
        .findById(sub.userId)
        .select('name avatar')
        .lean()
        .catch(() => null);
      // v566 — titulaire introuvable dans le modèle enregistré (ancien
      // changement de profil destructif) → on le cherche dans les deux autres
      // collections (même _id ou oldId) pour ne plus afficher un nom vide.
      if (!ownerDoc) {
        for (const M of ['Owner', 'Sitter', 'Walker'].filter((m) => m !== sub.userModel)) {
          ownerDoc = await require('../models/' + M)
            .findOne({ $or: [{ _id: sub.userId }, { oldId: sub.userId }] })
            .select('name avatar')
            .lean()
            .catch(() => null);
          if (ownerDoc) break;
        }
      }
      invitations.push({
        id: String(member._id),
        invitationId: String(member._id),
        familyOwnerId: String(sub.userId),
        familyOwnerRole: String(sub.userModel).toLowerCase(),
        familyOwnerName: ownerDoc?.name || '',
        familyOwnerAvatar: ownerDoc?.avatar?.url || '',
        addedAt: member.addedAt,
      });
    }
    res.json({ invitations });
  } catch (e) {
    logger.error('[friends/family/invitations GET]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * v23.1.183 — POST /friends/family/invitation/:id/accept
 * Le destinataire d'une invitation pending la transforme en active.
 */
router.post('/family/invitation/:id/accept', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const invitationId = req.params.id;
    const sub = await UserSubscription.findOne({
      // v23.1.283 — l'invitation est identifiée par son _id (n'existe que sur
      // une sub famille) ; plus de filtre plan:'famille' (famille découplée).
      'familyMembers._id': invitationId,
      'familyMembers.userId': { $in: (await identityGroup(user.id)).ids },
      status: 'active',
    });
    if (!sub) {
      return res.status(404).json({ error: 'Invitation not found.' });
    }
    const member = (sub.familyMembers || []).id(invitationId);
    if (!member) {
      return res.status(404).json({ error: 'Invitation not found.' });
    }
    // v576 — l'invitation peut viser un autre de mes profils : je l'accepte
    // quand même (c'est bien moi).
    if (!(await identityGroup(user.id)).set.has(String(member.userId))) {
      return res.status(403).json({ error: 'Not your invitation.' });
    }
    if (member.status !== 'pending') {
      return res.status(409).json({
        error: 'Invitation already responded to.',
        currentStatus: member.status,
      });
    }
    member.status = 'active';
    member.respondedAt = new Date();
    await sub.save();

    // Notif au titulaire pour l'informer.
    try {
      const { sendNotification } = require('../services/notificationSender');
      await sendNotification({
        userId: String(sub.userId),
        role: String(sub.userModel).toLowerCase(),
        type: 'family_invitation_accepted',
        data: {
          memberUserId: String(user.id),
          memberRole: String(user.model).toLowerCase(),
        },
      });
    } catch (_) {/* non-critical */}

    res.json({ success: true, status: 'active' });
  } catch (e) {
    logger.error('[friends/family/invitation accept]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * v23.1.183 — POST /friends/family/invitation/:id/refuse
 * Le destinataire refuse l'invitation, on retire le sous-doc.
 */
router.post('/family/invitation/:id/refuse', requireAuth, async (req, res) => {
  try {
    const user = me(req);
    const invitationId = req.params.id;
    const sub = await UserSubscription.findOne({
      // v23.1.283 — famille découplée : plus de filtre plan:'famille'.
      'familyMembers._id': invitationId,
      'familyMembers.userId': { $in: (await identityGroup(user.id)).ids },
    });
    if (!sub) {
      return res.status(404).json({ error: 'Invitation not found.' });
    }
    const member = (sub.familyMembers || []).id(invitationId);
    if (!member) {
      return res.status(404).json({ error: 'Invitation not found.' });
    }
    // v576 — cf. accept : l'invitation appartient à la personne.
    if (!(await identityGroup(user.id)).set.has(String(member.userId))) {
      return res.status(403).json({ error: 'Not your invitation.' });
    }
    if (member.status !== 'pending') {
      return res.status(409).json({
        error: 'Invitation already responded to.',
        currentStatus: member.status,
      });
    }
    // Retire complètement le sous-document.
    sub.familyMembers = (sub.familyMembers || []).filter(
      (m) => String(m._id) !== String(invitationId),
    );
    await sub.save();

    // Notif au titulaire pour l'informer.
    try {
      const { sendNotification } = require('../services/notificationSender');
      await sendNotification({
        userId: String(sub.userId),
        role: String(sub.userModel).toLowerCase(),
        type: 'family_invitation_refused',
        data: {
          memberUserId: String(user.id),
          memberRole: String(user.model).toLowerCase(),
        },
      });
    } catch (_) {/* non-critical */}

    res.json({ success: true, status: 'refused' });
  } catch (e) {
    logger.error('[friends/family/invitation refuse]', e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
module.exports.rolePriceFrom604 = rolePriceFrom604;
module.exports.rolePriceAlt605 = rolePriceAlt605;
