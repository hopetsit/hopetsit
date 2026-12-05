/**
 * v584 (lot C du chantier du 24/09) — RÈGLES DE VISIBILITÉ DE LA CARTE.
 *
 * Une seule source pour toutes les réponses qui posent des personnes sur une
 * carte ou une liste publique (/friends/members/nearby, /friends/members/world,
 * /sitters/nearby, /walkers/nearby, /posts/requests/nearby) :
 *
 *   1. « visible par mes amis seulement » (`preferences.hideFromMap`, réglage
 *      du profil, synchronisé sur les 3 rôles) : la personne n'apparaît QUE
 *      pour ses amis acceptés (et pour elle-même) — y compris à travers un
 *      cache partagé, qui ne doit donc jamais la contenir ;
 *   2. position : EXACTE pour soi-même et pour un ami EN DIRECT (v587) ; FLOUTÉE à ~1 km (grille
 *      en kilomètres + décalage stable, `coarseLocation.js`) pour tout autre
 *      lecteur, connecté ou non ;
 *   3. comptes de test (`+test` dans l'e-mail), staff et comptes masqués par
 *      la modération (`hiddenFromPublic`) ne sortent jamais dans une réponse
 *      publique.
 *
 * Plus les petits drapeaux que la PawMap affiche sur une épingle :
 * `isBoosted` (PawBoost = lueur turquoise), `kycVerified` (identité vérifiée),
 * `availableToday` (idée 4 : filtre « Disponible aujourd'hui »),
 * `availableDot` (639 : point vert « Disponible aujourd'hui », gardiens et
 * promeneurs seulement, disponibilité déclarée ET présence récente).
 *
 * Fonctions PURES (sauf `friendIdsOf`, qui lit les amitiés) : testées sans base.
 */
const logger = require('./logger');
const { coarsenLocation } = require('./coarseLocation');

/**
 * v586 (25/09/2026) — UNE SEULE VÉRITÉ pour « qui me voit sur la carte ».
 * Daniel : « masquer mes amis / visible par tous n'est pas synchro avec le
 * menu de la PawMap ». Trois états, enregistrés dans
 * `preferences.mapVisibility` et écrits sur les 3 profils de la personne :
 *   · 'all'     — tout le monde me voit (position floutée ~1 km pour les
 *                 non-amis, exacte pour mes amis) ;
 *   · 'friends' — seuls mes amis acceptés me voient ;
 *   · 'hidden'  — personne ne me voit sur la carte, même mes amis (et mon
 *                 partage en direct n'est relayé à personne).
 * Migration douce, sans script : un profil qui n'a pas encore le champ est lu
 * depuis l'ancien `hideFromMap`. Ce réglage voulait déjà dire « mes amis
 * continuent de me voir » (texte du Profil et règle serveur v551) → 'friends'.
 * À chaque écriture, `hideFromMap` est recopié (= état ≠ 'all') pour les
 * anciennes versions de l'app et du site.
 */
const MAP_VISIBILITY = Object.freeze(['all', 'friends', 'hidden']);

function mapVisibilityOf(doc) {
  const p = (doc && doc.preferences) || {};
  if (MAP_VISIBILITY.includes(p.mapVisibility)) return p.mapVisibility;
  return p.hideFromMap === true ? 'friends' : 'all';
}

/** Champs `$set` à écrire pour un état (les deux champs, toujours ensemble). */
function mapVisibilitySet(v) {
  const state = MAP_VISIBILITY.includes(v) ? v : 'all';
  return {
    'preferences.mapVisibility': state,
    'preferences.hideFromMap': state !== 'all',
  };
}

/** L'état le plus restrictif parmi plusieurs documents d'une même personne. */
function strictestVisibility(docs) {
  let best = 'all';
  for (const d of docs || []) {
    const v = mapVisibilityOf(d);
    if (v === 'hidden') return 'hidden';
    if (v === 'friends') best = 'friends';
  }
  return best;
}

/**
 * État de visibilité d'une personne à partir de ses ids (tous rôles). Ne lève
 * jamais : en cas d'échec de lecture, 'all' (comportement d'avant).
 */
async function personMapVisibility(ids) {
  try {
    const list = [...new Set((ids || []).map(String))];
    if (!list.length) return 'all';
    const models = [
      require('../models/Owner'),
      require('../models/Sitter'),
      require('../models/Walker'),
    ];
    const rows = (await Promise.all(models.map((M) => M.find({ _id: { $in: list } })
      .select('preferences.mapVisibility preferences.hideFromMap')
      .lean()
      .catch(() => [])))).flat();
    return strictestVisibility(rows);
  } catch (e) {
    logger.warn(`[mapVisibility] personMapVisibility failed : ${e?.message || e}`);
    return 'all';
  }
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Compte de test, staff ou masqué par la modération → jamais en public. */
function isTestOrStaff(doc) {
  if (!doc) return true;
  // v604 (ZOE) — règle unique des comptes de test (e-mail déchiffré si besoin).
  if (require('./testAccountMap604').isTestAccountDoc(doc)) return true;
  return isStaffOrHidden(doc);
}

/** Staff, sonde ou masqué par la modération (sans la règle des comptes de test). */
function isStaffOrHidden(doc) {
  if (!doc) return true;
  const email = String(doc.email || '').toLowerCase();
  if (email === 'probe-565@invalid.example') return true;
  if (doc.isStaff === true) return true;
  if (doc.hiddenFromPublic === true) return true;
  return false;
}

/**
 * 610 (PAM, 04/10) — exclu de la couche MONDE (cache partagé) ?
 * Daniel (compte staff) s'est mis « visible par tous » à La Isla et restait
 * invisible pour Cam, à 2 m de lui : le staff était exclu d'office. Désormais
 * un compte staff qui CHOISIT « visible par tous » (`preferences.mapVisibility`
 * écrit à 'all') apparaît comme tout le monde. Restent exclus : comptes +test,
 * sonde, modération (`hiddenFromPublic`), et le staff qui n'a rien choisi
 * (valeur absente) ou qui est en « amis » / « masqué ».
 */
function excludedFromWorld(doc) {
  if (!doc) return true;
  if (require('./testAccountMap604').isTestAccountDoc(doc)) return true;
  const email = String(doc.email || '').toLowerCase();
  if (email === 'probe-565@invalid.example') return true;
  if (doc.hiddenFromPublic === true) return true;
  if (doc.isStaff === true) {
    return !(doc.preferences && doc.preferences.mapVisibility === 'all');
  }
  return false;
}

/**
 * Le lecteur peut-il voir cette personne sur la carte ?
 * @param {object} doc         document Owner/Sitter/Walker (lean)
 * @param {object} viewer      { viewerIds: Set<string>, friendIds: Set<string> }
 */
function visibleToViewer(doc, { viewerIds, friendIds } = {}) {
  if (!doc) return false;
  const id = String(doc._id || doc.id || '');
  if (viewerIds && viewerIds.has(id)) return true;
  const v = mapVisibilityOf(doc);
  if (v === 'hidden') return false;
  if (v === 'friends') return !!(friendIds && friendIds.has(id));
  return true;
}

/**
 * Position à renvoyer. v587 (décision de Daniel du 25/09) :
 *   · soi-même → exacte ;
 *   · un ami EN DIRECT → exacte (c'est son GPS partagé) ;
 *   · un ami hors direct → position de profil FLOUTÉE ~1 km (avant : exacte) ;
 *   · tout autre lecteur → floutée ~1 km.
 */
function publicLocationFor(doc, { viewerIds, friendIds } = {}) {
  if (!doc) return null;
  const id = String(doc._id || doc.id || '');
  const { displayLocationOf, isLiveNow } = require('./personMapPosition');
  const self = !!(viewerIds && viewerIds.has(id));
  // 610 — RÈGLE A (Daniel, 04/10, REGLES_610.md) : deux AMIS acceptés se
  // voient à leur VRAIE position de profil, même sans direct (avant : ami
  // flouté ~1 km hors direct, v587). Les non-amis restent floutés.
  const friend = !!(friendIds && friendIds.has(id));
  void isLiveNow;
  // v585 — hors partage en direct actif, la position de PROFIL (inscription /
  // Modifier le profil), jamais la dernière position de partage.
  return coarsenLocation(displayLocationOf(doc) || null, id, self || friend);
}

function isBoosted(doc, now = new Date()) {
  return !!(doc && doc.boostExpiry && new Date(doc.boostExpiry) > now);
}

function isKycVerified(doc) {
  if (!doc) return false;
  return doc.kycStatus === 'verified'
    || !!(doc.identityVerification && doc.identityVerification.status === 'verified');
}

/**
 * Disponible aujourd'hui ? Vrai si :
 *   · le calendrier `availableDates` contient aujourd'hui (jour UTC), ou
 *   · un créneau hebdo `availableTimeSlots` / un jour `availableDays` tombe
 *     sur le jour de la semaine courant,
 * et que `unavailableDates` ne contient pas aujourd'hui. Un profil sans
 * aucune information de disponibilité n'est PAS « disponible aujourd'hui »
 * (on ne promet rien qu'on ne sait pas).
 */
function isAvailableToday(doc, now = new Date()) {
  if (!doc) return false;
  const dayKey = now.toISOString().slice(0, 10);
  const sameDay = (d) => {
    try { return new Date(d).toISOString().slice(0, 10) === dayKey; } catch (_) { return false; }
  };
  if (Array.isArray(doc.unavailableDates) && doc.unavailableDates.some(sameDay)) return false;
  if (Array.isArray(doc.availableDates) && doc.availableDates.some(sameDay)) return true;
  const weekday = WEEKDAYS[now.getUTCDay()];
  if (Array.isArray(doc.availableTimeSlots)
    && doc.availableTimeSlots.some((s) => s && String(s.day).toLowerCase() === weekday)) {
    return true;
  }
  if (Array.isArray(doc.availableDays)
    && doc.availableDays.some((d) => String(d).toLowerCase() === weekday)) {
    return true;
  }
  return false;
}

/**
 * 639 — pastille « Disponible aujourd'hui » (point vert de la PawMap).
 *
 * Vrai seulement si TOUT est vrai :
 *   · le profil de l'épingle est un GARDIEN ou un PROMENEUR (jamais un
 *     propriétaire) ;
 *   · il a DÉCLARÉ être disponible aujourd'hui (`isAvailableToday`, donnée
 *     réelle existante, inchangée) ;
 *   · la personne a été vue il y a moins de N heures (`lastSeenAt`, écrit à
 *     chaque requête authentifiée de l'app ou du site et à la déconnexion du
 *     chat) — N = `PAWMAP_AVAILABLE_DOT_HOURS`, 48 par défaut ; `lastSeenAt`
 *     absent ou illisible = faux (on ne promet rien qu'on ne sait pas) ;
 *   · le coupe-circuit n'est pas tiré : `PAWMAP_AVAILABLE_DOT=off` → toujours
 *     faux.
 *
 * `lastSeenAt` sert au CALCUL seulement : cette fonction ne le renvoie pas.
 */
const AVAILABLE_DOT_DEFAULT_HOURS = 48;
const AVAILABLE_DOT_ROLES = ['sitter', 'walker'];

function availableDotOn() {
  return String(process.env.PAWMAP_AVAILABLE_DOT || '').toLowerCase() !== 'off';
}

function availableDotHours() {
  const n = Number(process.env.PAWMAP_AVAILABLE_DOT_HOURS);
  return Number.isFinite(n) && n > 0 ? n : AVAILABLE_DOT_DEFAULT_HOURS;
}

/** Dernière présence connue (ms) parmi une liste de dates ; 0 = inconnue. */
function latestSeenMs(values) {
  let best = 0;
  for (const v of Array.isArray(values) ? values : [values]) {
    if (!v) continue;
    const t = new Date(v).getTime();
    if (Number.isFinite(t) && t > best) best = t;
  }
  return best;
}

function isAvailableDot(doc, now = new Date(), opts = {}) {
  if (!availableDotOn()) return false;
  const role = String((opts && opts.role) || '').toLowerCase();
  if (!AVAILABLE_DOT_ROLES.includes(role)) return false;
  if (!isAvailableToday(doc, now)) return false;
  // Présence de la PERSONNE : la plus récente de ses profils si l'appelant la
  // fournit, sinon celle du profil de l'épingle.
  const seen = latestSeenMs(
    opts && opts.lastSeenAt !== undefined ? opts.lastSeenAt : (doc && doc.lastSeenAt)
  );
  if (!seen) return false;
  const age = now.getTime() - seen;
  return age < availableDotHours() * 60 * 60 * 1000;
}

/**
 * Drapeaux d'épingle pour la PawMap.
 * `opts.role` : rôle du profil de l'épingle ('owner' | 'sitter' | 'walker') ;
 * `opts.lastSeenAt` : date (ou liste de dates) de dernière présence de la
 * personne. Sans `opts`, `availableDot` vaut faux — les autres drapeaux sont
 * inchangés.
 */
function pinFlags(doc, now = new Date(), opts = {}) {
  return {
    isBoosted: isBoosted(doc, now),
    kycVerified: isKycVerified(doc),
    // 609 (Daniel : « que ça leur donne un plus ») — même règle, nom commun
    // avec les fiches (sitterController, sanitizeUser) : VRAIE vérification
    // d'identité seulement (kycStatus verified / validation admin), jamais
    // un simple e-mail vérifié (`verified`).
    identityVerified: isKycVerified(doc),
    availableToday: isAvailableToday(doc, now),
    // 639 — point vert : dispo déclarée + présence récente + gardien/promeneur.
    availableDot: isAvailableDot(doc, now, opts),
  };
}

/**
 * Applique les trois règles à une liste de documents PUBLICS (nearby des
 * gardiens / promeneurs). Renvoie une nouvelle liste : filtrée (test / staff /
 * amis seulement), avec `location` floutée pour les non-amis. Les autres
 * champs ne sont pas touchés (le contrôleur sérialise ensuite).
 */
function applyPublicPrivacy(docs, { viewerIds, friendIds } = {}) {
  const out = [];
  const { testAccountVisibleTo } = require('./testAccountMap604');
  for (const d of docs || []) {
    if (isStaffOrHidden(d)) continue;
    // v604 (ZOE) — compte de test : visible de lui-même et de ses amis seulement.
    if (!testAccountVisibleTo(d, { viewerIds, friendIds })) continue;
    if (!visibleToViewer(d, { viewerIds, friendIds })) continue;
    // v585 — `homeLocation` (position de profil exacte) ne sort jamais :
    // les agrégations ($geoNear) ignorent le `select: false` du schéma.
    // 655 — idem pour la dernière position GPS (`lastGps`) et le centre-ville de secours.
    const { homeLocation, lastGps, positionFromCity, ...rest } = d;
    out.push({ ...rest, location: publicLocationFor(d, { viewerIds, friendIds }) });
  }
  return out;
}

/**
 * Ids (tous rôles confondus) des amis ACCEPTÉS d'une personne — utilisé par
 * la carte pour « un membre masqué reste visible de ses amis ». Ne lève
 * jamais : en cas d'échec, aucun ami (le masqué reste masqué : sûr).
 */
async function friendIdsOf(userId) {
  try {
    const Friendship = require('../models/Friendship');
    const { personIds, personIndex } = require('./personScope');
    const mine = await personIds(userId);
    const mineSet = new Set(mine.map(String));
    const rows = await Friendship.find({
      status: 'accepted',
      $or: [
        { requesterId: { $in: mine } },
        { addresseeId: { $in: mine } },
      ],
    })
      .select('requesterId addresseeId')
      .lean();
    const others = [];
    for (const r of rows) {
      const a = String(r.requesterId);
      const b = String(r.addresseeId);
      const other = mineSet.has(a) ? b : a;
      if (!mineSet.has(other)) others.push(other);
    }
    if (!others.length) return new Set();
    const idx = await personIndex(others);
    const set = new Set();
    for (const id of others) {
      const e = idx.get(id);
      if (e) e.ids.forEach((x) => set.add(x));
      else set.add(id);
    }
    return set;
  } catch (e) {
    logger.warn(`[mapVisibility] friendIds lookup failed : ${e?.message || e}`);
    return new Set();
  }
}

module.exports = {
  MAP_VISIBILITY,
  mapVisibilityOf,
  excludedFromWorld,
  mapVisibilitySet,
  strictestVisibility,
  personMapVisibility,
  isTestOrStaff,
  isStaffOrHidden,
  visibleToViewer,
  publicLocationFor,
  isBoosted,
  isKycVerified,
  isAvailableToday,
  isAvailableDot,
  availableDotHours,
  pinFlags,
  applyPublicPrivacy,
  friendIdsOf,
  PUBLIC_PRIVACY_SELECT: 'email isStaff hiddenFromPublic preferences.hideFromMap preferences.mapVisibility',
};
