const searchRadius = require('../utils/searchRadius');
const { parseRadiusKm } = searchRadius;
const Owner = require('../models/Owner');
// v584 — floutage des demandes sur la PawMap (~1 km).
const { blurLngLat, WORLD_APPROX_KM } = require('../utils/coarseLocation');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const Post = require('../models/Post');
const Pet = require('../models/Pet');
const { identityGroup, selfIdSet } = require('../utils/identityGroup');
// v575 — audit P1-7 : durée de promenade portée par l'annonce.
const { isValidWalkDuration } = require('../utils/walkDuration');
const { resolveServiceLocation, placeChosen667 } = require('../utils/serviceLocation587');
// v587 (budget, option A de Daniel) — « Mon budget » facultatif.
const { resolveBudget667, publicBudget } = require('../utils/postBudget587');
const { resolveExtras, publicExtras } = require('../utils/postExtras1011');
const { resolveTargetProvider } = require('../utils/targetProvider2809');

/** v573 — retire d'une liste d'annonces celles du spectateur gardien/promeneur. */
async function hideOwnPostsForProviders(req, allPosts) {
  // 19/12 — les demandes des téléphones de test de Google ne sortent pas chez les vraies personnes (utils/robot1912.js).
  const posts = require('../utils/robot1912').hideFromReal(allPosts, req.user && req.user.id, (p) => p.ownerId);
  if (!req.user || (req.user.role !== 'sitter' && req.user.role !== 'walker')) {
    return posts;
  }
  const selfIds = await selfIdSet(req);
  if (selfIds.size === 0) return posts;
  return posts.filter(
    (post) => !selfIds.has(String((post.ownerId && post.ownerId._id) || post.ownerId)),
  );
}
/**
 * 27/12/2026 (contrôle de ZOE) — UNE PUBLICATION MASQUÉE PAR LA MODÉRATION NE SORT PLUS DANS LES LISTES.
 *
 * Constat : `GET /posts` (listPosts) et `GET /posts/media` (getMediaPosts) n'écartaient jamais `hidden: true`. Une
 * publication masquée par la modération (admin : POST /admin/posts/:id/ban → `hidden`, `bannedAt`) restait servie aux
 * gardiens et aux promeneurs. L'app 675 lit ces deux routes : `utils/feed_merge655.dart` affiche la liste brute de
 * `/posts` tant que `/posts/requests` n'est pas arrivé, ou s'il échoue. Les autres listes (getRequestPosts,
 * getNearbyRequestPosts, getPublicRequestPosts) filtraient déjà `hidden: { $ne: true }`.
 *
 * Règle : condition Mongo à ranger sous `$and` (jamais d'écrasement d'un `$or` de l'appelant).
 *   · lecteur gardien, promeneur, sans rôle ou sans compte → jamais une publication `hidden: true` ;
 *   · lecteur PROPRIÉTAIRE → jamais celles des autres ; les SIENNES restent lisibles, masquées ou non. L'app construit
 *     « Mes annonces » avec `GET /posts` et `GET /posts/media` appelés SANS `ownerId`, puis trie sur le téléphone
 *     (my_posts_screen.dart) : un filtre posé seulement sur `?ownerId=` lui aurait retiré ses publications masquées.
 *
 * Rangée DANS ce fichier exprès : publier postController.js suffit, aucun autre fichier à emporter. Test :
 * tests/moderatedLists2712.test.js. Pur.
 */
function moderationReaderFilter2712(req) {
  const visible = { hidden: { $ne: true } };
  const u = req && req.user;
  const me = u && u.role === 'owner' && u.id ? String(u.id) : '';
  // Un identifiant que Mongo refuserait de lire (500 sur toute la liste) ne donne jamais droit à l'exception.
  return /^[a-f0-9]{24}$/i.test(me) ? { $or: [visible, { ownerId: me }] } : visible;
}

/**
 * 27/12/2026 (contrôle ZOE) — une publication masquée (`hidden: true` : modération, ou demande qui attend l'app)
 * n'existe pas pour un tiers. `GET /posts/by-id/:id` répondait déjà 404, mais « j'aime », commentaire et retrait de
 * commentaire passaient : 200 / 201 et la publication ENTIÈRE dans la réponse, pour qui en connaissait l'identifiant.
 * Son propriétaire garde la main sur la sienne (il la voit toujours dans « Mes annonces »). Vrai = répondre 404.
 * Rangée ici exprès, sans autre fichier à emporter. Test : tests/moderationLeaks2712.test.js. Pur.
 */
function hiddenForActor2712(post, req) {
  if (!post || post.hidden !== true) return false;
  const owner = post.ownerId && post.ownerId._id ? post.ownerId._id : post.ownerId;
  const me = req && req.user && req.user.id ? String(req.user.id) : '';
  return !(me && owner && String(owner) === me);
}
const { sanitizePost } = require('../utils/sanitize');
const { isOwnerSitterInteractionBlocked } = require('../services/blockService');
const { uploadMedia } = require('../services/cloudinary');
const { createNotificationSafe } = require('../services/notificationService');
const { translateToAll } = require('../services/translationService');
const logger = require('../utils/logger');

const HOUSE_SITTING_VENUES = ['owners_home', 'sitters_home'];

// v469 — Daniel : « l'âge du chien n'apparaît pas sur la publication ». RACINE :
// on n'envoyait que le champ explicite `pet.age` (nombre d'années) ; quand
// l'owner n'a renseigné QUE la date de naissance (dob), `pet.age` est null →
// aucun âge affiché. On dérive donc l'âge en ANNÉES ENTIÈRES depuis dob en
// fallback (cohérent avec l'affichage « X ans » de l'app et du site).
const resolvePetAgeYears = (pet) => {
  const n = Number(pet?.age);
  if (pet?.age != null && Number.isFinite(n) && n > 0) return Math.round(n);
  const dob = pet?.dob;
  if (dob) {
    const d = new Date(typeof dob === 'string' ? dob.trim() : dob);
    if (!Number.isNaN(d.getTime())) {
      const today = new Date();
      let years = today.getFullYear() - d.getFullYear();
      const m = today.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < d.getDate())) years -= 1;
      if (years > 0) return years;
    }
  }
  return null;
};

// v435 — Daniel : "ça me sort les 3 animaux". Bug : la sérialisation des
// annonces renvoyait TOUS les animaux de l'owner (Pet.find({ ownerId })) pour
// CHAQUE post, au lieu des seuls animaux SÉLECTIONNÉS pour ce post. On résout
// désormais les animaux à partir de post.petIds (multi-pet) avec fallback sur
// petId, puis fallback sur tous les animaux de l'owner UNIQUEMENT pour les
// anciennes annonces sans petIds enregistrés (retrocompat).
const resolvePostPets = async (post, ownerId) => {
  const ids = [];
  if (Array.isArray(post.petIds) && post.petIds.length > 0) {
    ids.push(...post.petIds);
  } else if (post.petId) {
    ids.push(post.petId);
  }
  if (ids.length > 0) {
    return Pet.find({ _id: { $in: ids } }).sort({ createdAt: -1 });
  }
  // Ancienne annonce sans pet sélectionné enregistré → fallback legacy.
  return Pet.find({ ownerId }).sort({ createdAt: -1 });
};

// v441 — Daniel : « Modifier » l'annonce doit ouvrir le formulaire complet et
// rester éditable TANT QUE la réservation n'est PAS payée. Une fois payée /
// confirmée, l'annonce est verrouillée (read-only).
//
// Le seul verrou pertinent est l'état de PAIEMENT du booking lié (référencé par
// post.reservedBy.bookingId). reservedBy est posé dès que l'owner ACCEPTE une
// candidature (booking 'agreed') — donc AVANT paiement — l'édition reste donc
// permise à ce stade. On verrouille uniquement quand le booking est payé /
// terminé. Retourne { locked: bool, reason }.
const PAID_BOOKING_STATUSES = ['paid', 'completed'];
const isPostPaidLocked = async (post) => {
  try {
    const bookingId = post?.reservedBy?.bookingId;
    if (!bookingId) return false;
    const Booking = require('../models/Booking');
    const booking = await Booking.findById(bookingId)
      .select('status paymentStatus')
      .lean();
    if (!booking) return false;
    const status = String(booking.status || '').toLowerCase();
    const paymentStatus = String(booking.paymentStatus || '').toLowerCase();
    return PAID_BOOKING_STATUSES.includes(status) || paymentStatus === 'paid';
  } catch (e) {
    // En cas d'erreur de lookup on NE verrouille pas (édition non bloquante) —
    // le défaut sûr ici est de laisser l'owner modifier son annonce.
    logger.warn('[isPostPaidLocked] lookup failed', e?.message || e);
    return false;
  }
};

const normalizeHouseSittingVenue = (value) => {
  if (value == null) return null;
  const normalized = String(value).trim().toLowerCase();
  if (!normalized) return null;
  return HOUSE_SITTING_VENUES.includes(normalized) ? normalized : null;
};

const includesHouseSittingService = (serviceTypes = []) => {
  const normalizedServices = (Array.isArray(serviceTypes) ? serviceTypes : [serviceTypes])
    .map((s) => String(s || '').trim().toLowerCase())
    .filter(Boolean);
  return normalizedServices.includes('house_sitting') || normalizedServices.includes('house sitting');
};

// 620 (ZOE) — lit dateMode / startDate / endDate / visitsPerDay du corps et les pose sur
// la demande (création ou modification). Renvoie { error, code } à refuser en 400, sinon null.
const applyDates620 = (target, body, current = null) => {
  const r = require('../utils/pricingEngine620').resolveDates(body || {}, current);
  if (!r.ok) return { error: r.error, code: r.code };
  target.dateMode = r.dateMode;
  target.startDate = r.startDate;
  target.endDate = r.endDate;
  target.visitsPerDay = r.visitsPerDay;
  return null;
};

// v23.1 part 122 — Daniel : "Dans lapp publication mail et tel interdit ds
// description". Détecte les emails ET numéros de téléphone dans un texte
// libre (anti-leak vers WhatsApp / SMS / contact direct). Couvre :
//   - emails (john.doe@example.com, john@dot.co.uk, etc.)
//   - téléphones français (06 12 34 56 78, +33 6 12...)
//   - téléphones internationaux (+XX YYY..., XX-XXX-XXXX)
//   - longues séquences de chiffres (≥ 9 digits collés ou séparés par
//     espace/point/tiret) qui ressemblent à un téléphone
//   - leetspeak basique (z3ro -> zero, ou "six douze" en lettres → on
//     ignore intentionnellement, c'est trop permissif sinon).
const _detectContactInfo = (text) => {
  if (!text) return { hasContact: false, types: [] };
  const types = [];

  // 1. Email — regex standard RFC-light (assez tolérante).
  const emailRe = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
  if (emailRe.test(text)) types.push('email');

  // 2. Téléphone — séquence de ≥ 9 chiffres consécutifs ou séparés par
  //    espace/point/tiret/parenthèses. Couvre les formats :
  //    "0612345678", "06 12 34 56 78", "06.12.34.56.78", "+33 6 12 34..."
  const phoneRe = /(?:\+?\d[\d\s().-]{8,}\d)/;
  if (phoneRe.test(text)) {
    // Compte juste les chiffres pour éviter les faux positifs (codes
    // postaux 5 chiffres, "75001 Paris" par exemple).
    const digits = (text.match(/\d/g) || []).length;
    if (digits >= 9) types.push('phone');
  }

  return { hasContact: types.length > 0, types };
};

// v404 — applique nombre d'animaux (0–50) + types (max 10, libres) au payload.
// Accepte animalTypes en array OU string unique OU JSON string (multipart).
function applyAnimalFields(payload, animalCount, animalTypes) {
  const ac = Number(animalCount);
  if (Number.isFinite(ac) && ac > 0) payload.animalCount = Math.min(Math.round(ac), 50);
  let at = animalTypes;
  if (typeof at === 'string') {
    try { const parsed = JSON.parse(at); if (Array.isArray(parsed)) at = parsed; else at = [at]; }
    catch (_) { at = at.split(',').map((s) => s.trim()).filter(Boolean); }
  }
  if (!Array.isArray(at)) at = at != null ? [at] : [];
  const norm = at.map((x) => String(x).trim()).filter(Boolean).slice(0, 10);
  if (norm.length) payload.animalTypes = norm;
}

// Règle de type pour /posts/with-media (cf. le commentaire dans
// createPostWithMedia). Pure et exportée pour être testée seule.
const resolveMediaPostType = ({ rawPostType, startDate, endDate, serviceTypes, houseSittingVenue }) => {
  if (rawPostType === 'request') return 'request';
  if (rawPostType === 'media') return 'media';
  const hasService = Array.isArray(serviceTypes)
    ? serviceTypes.length > 0
    : Boolean(serviceTypes);
  const looksLikeReservationRequest = Boolean(
    (startDate && endDate) || hasService || houseSittingVenue,
  );
  return looksLikeReservationRequest ? 'request' : 'media';
};

// ═══════════════════════════════════════════════════════════════════════════
//  NOTIFIER LES PRESTATAIRES PROCHES qu'une nouvelle demande est publiée.
//  Extrait de createPost le 22/09/2026 pour être partagé avec
//  createPostWithMedia : une demande publiée AVEC une photo passait par
//  /posts/with-media, qui ne notifiait personne. Corps inchangé.
// ═══════════════════════════════════════════════════════════════════════════
// 04/10/2026 (ZOE) — `opts` facultatif, pour la relance depuis l'admin
// (POST /admin/posts/:id/renotify) : { skipIds: Set des destinataires déjà
// prévenus pour CETTE annonce, dryRun: true = calculer sans envoyer,
// onDone: (bilan) => … }. Sans `opts`, comportement strictement inchangé.
// 613 §9 (ZOE) — lance la diffusion et attend seulement le nombre réel de
// personnes prévenues (réservations faites), [ms] au plus ; null sinon.
/**
 * 27/12/2026 (SAM, ordre de Daniel « app obligatoire ») — doublon d'une demande qui ATTEND l'app, renvoyé depuis le
 * site : réponse « enregistrée, ouvre l'app » (même forme qu'une création), sinon null. Ne lève jamais.
 */
const heldTwin2712 = async (req, existingPostId) => {
  try {
    const appOnly2712 = require('../utils/appOnly2712');
    if (!existingPostId || !appOnly2712.mustWait(req)) return null;
    const twin = await Post.findById(existingPostId).populate('ownerId');
    if (!appOnly2712.isWaiting(twin)) return null;
    return { post: sanitizePost(twin, { exact: true, self: true }), appRequired: true, existing: true };
  } catch (_) { return null; }
};

const awaitNotifiedCount613 = (start, ms = 4000) => new Promise((resolve) => {
  let settled = false;
  const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
  const timer = setTimeout(() => finish(null), ms);
  try {
    start((n) => { clearTimeout(timer); finish(Number.isFinite(n) ? n : null); });
  } catch (_) { clearTimeout(timer); finish(null); }
});

// 663 (lot PUSH, 12/12) — coupe-circuits : ALERT_TEXT_663=off (ancien texte), ALERT_EXPIRY_663=off (plus de contrôle
// du créneau avant l'envoi).
/** 663 (FINITIONS) — empreinte du créneau d'une demande (jour, heure, mode) : sert à savoir si une modification le change. */
const slotKey663 = (p) => {
  const t = (v) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.getTime() : ''; };
  return [t(p.startDate), t(p.endDate), String(p.dateMode || ''), String(p.dayOnly), String(p.startDay || ''), String(p.timeFrom || '')].join('|');
};
const alertText663On = () => String(process.env.ALERT_TEXT_663 || '').trim().toLowerCase() !== 'off';
const alertExpiry663On = () => String(process.env.ALERT_EXPIRY_663 || '').trim().toLowerCase() !== 'off';
/** Données du créneau pour le texte de l'alerte : fuseau du lieu, heure « HH:MM », « jour seul ». Ne lève jamais. */
const slotData663 = (post, coords, owner) => {
  const p = post || {};
  let tz = '';
  try {
    tz = require('../services/applicationReminder615').ownerTimeZone(coords ? { location: coords } : p, owner) || '';
  } catch (_) { tz = ''; }
  const tf = String(p.timeFrom || '').trim();
  return {
    tz663: tz,
    timeFrom663: /^([01]?\d|2[0-3]):[0-5]\d$/.test(tf) ? tf : '',
    dayOnly663: p.dayOnly === true ? '1' : (p.dayOnly === false ? '0' : ''),
  };
};
/**
 * 663 — raison de NE PAS (ou plus) envoyer l'alerte d'une demande : 'closed', 'hidden', 'attributed',
 * 'expired' ; '' = envoi permis. Erreur de lecture → '' (dans le doute on prévient, comme avant).
 */
const alertBlockedReason663 = async (postId, tz) => {
  if (!alertExpiry663On() || !postId) return '';
  try {
    const p = await require('../models/Post').findById(postId)
      .select('status hidden bannedAt reservedBy startDate endDate dayOnly startDay endDay').lean();
    if (!p) return ''; // demande pas (encore) lisible : dans le doute on prévient, comme avant
    if (p.status === 'closed') return 'closed';
    if (p.hidden === true || p.bannedAt) return 'hidden';
    if (p.reservedBy && p.reservedBy.bookingId) return 'attributed';
    if (require('../utils/alertSlot663').slotExpired663(p, new Date(), { tz })) return 'expired';
    return '';
  } catch (_) {
    return '';
  }
};

const notifyNearbyProviders = ({ newPost, postPayload, normalizedServices, owner, ownerId, opts = {} }) => {
    const skipIds = opts.skipIds instanceof Set ? opts.skipIds : new Set();
    const dryRun = opts.dryRun === true;
    const resend = opts.resend === true;
    const done = typeof opts.onDone === 'function' ? opts.onDone : () => {};
    const bilan = {
      recipientRole: '', roles: [], cityKey: '', radiusKm: 0, candidates: [], sent: [], skippedAlready: [],
      excluded: {}, channels: { bell: 0, push: 0, email: 0 }, dryRun,
    };
    // 28/09/2026 — compte de test (+test) : aucun VRAI prestataire prévenu.
    // 612 — seuls d'autres comptes de test le sont (essais de bout en bout).
    const ownerIsTest = !!(owner && require('../utils/testAccount2809').isTestAccountEmail(owner.email));
    if (ownerIsTest) {
      bilan.testAccount = true;
      logger.info(`[notifyNearbyProviders] compte de test ${ownerId} : seuls des comptes de test peuvent être prévenus`);
    }
    // 612 (ZOE, 05/10) — ordre de Daniel : tous les prestataires du bon rôle à
    // 100 km, par notification du téléphone + e-mail + cloche, UNE fois par
    // annonce et par personne. Règles et repli : services/requestAlert612.js.
    // Toujours hors du chemin de la réponse (la publication n'attend jamais).
    setImmediate(async () => {
      try {
        const alert612 = require('../services/requestAlert612');
        const { sendNotification } = require('../services/notificationSender');
        const services = Array.isArray(normalizedServices) ? normalizedServices : [];
        const payload = postPayload || {};

        // « Paris 11e » → « Paris », « Parigi » → « Paris » (22/09 et 04/10) : sert
        // au texte, au géocodage et au repli par nom de ville.
        const { baseCityName, geocodeCity } = require('../utils/geocodeCity');
        let postLat = Number(payload.location && payload.location.lat);
        let postLng = Number(payload.location && payload.location.lng);
        let hasPostCoords =
          Number.isFinite(postLat) && Number.isFinite(postLng) &&
          !(postLat === 0 && postLng === 0);
        const cityKey = baseCityName(
          (payload.location && payload.location.city) || '',
          hasPostCoords ? { lat: postLat, lng: postLng } : null,
        ) || (payload.location && payload.location.city) || '';

        // 22/09/2026 — annonce publiée avec un nom de ville seul (le site) : on
        // la géocode ici, et (v591) on enregistre la position dans l'annonce.
        if (!hasPostCoords && cityKey) {
          try {
            const g = await geocodeCity(cityKey);
            if (g) {
              postLat = g.lat;
              postLng = g.lng;
              hasPostCoords = true;
              if (newPost && newPost._id && !dryRun) {
                try {
                  await require('../models/Post').updateOne(
                    { _id: newPost._id },
                    { $set: { 'location.lat': g.lat, 'location.lng': g.lng, 'location.geocoded': true } },
                  );
                } catch (_) { /* non bloquant */ }
              }
            }
          } catch (_) { /* non bloquant : on garde le nom de ville */ }
        }

        // Jamais l'auteur : ses 3 profils (v448, v573).
        const selfIds = new Set(
          [ownerId, owner && owner.oldId, owner && owner._id]
            .filter(Boolean)
            .map((x) => x.toString()),
        );
        try {
          const grp = await identityGroup(ownerId);
          for (const gid of grp.ids) selfIds.add(String(gid));
        } catch (_) { /* non bloquant */ }

        const picked = await alert612.selectRecipients({
          center: hasPostCoords ? { lat: postLat, lng: postLng } : null,
          city: cityKey,
          services,
          selfIds,
          ownerIsTest,
          geocode: geocodeCity,
        });
        bilan.roles = picked.roles;
        bilan.recipientRole = picked.roles[0] || '';
        bilan.cityKey = cityKey || '';
        bilan.radiusKm = picked.radiusKm;
        bilan.excluded = picked.excluded;

        const postId = newPost._id.toString();
        const startDate = (newPost && newPost.startDate) || payload.startDate || null;
        const endDate = (newPost && newPost.endDate) || payload.endDate || null;
        const iso = (v) => {
          if (!v) return '';
          const d = v instanceof Date ? v : new Date(v);
          return Number.isNaN(d.getTime()) ? '' : d.toISOString();
        };
        const alertKey = alert612.alertKeyOf({
          ownerKey: alert612.personKeyOf({ _id: ownerId, email: owner && owner.email }),
          services, city: cityKey, startDate, endDate,
          // 663 (G1) — l'heure de départ entre dans l'empreinte : une 2e promenade le même jour prévient aussi.
          slot: (() => { try { return require('../utils/slotWindow663').slotKey(newPost || payload); } catch (_) { return ''; } })(),
        });
        const baseData = {
          postId,
          ownerName: (owner && owner.name) || '',
          serviceType: services[0] || '',
          city: cityKey || '',
          startDate: iso(startDate),
          endDate: iso(endDate),
          // 30/11/2026 (build 650) — jours locaux de la demande, lus par le texte de l'alerte ('' = inconnu).
          ...(() => { const d650 = require('../utils/serviceDay650').postDays(newPost || payload); return { startDay: d650.startDay, endDay: d650.endDay }; })(),
          // 663 (lot PUSH) — créneau du push « Promenade près de chez toi · Départ dans 30 min » : fuseau du lieu,
          // heure choisie (« HH:MM ») et « jour seul » ; lus par utils/alertSlot663 (texte à l'envoi ET dans la cloche).
          ...slotData663(newPost || payload, hasPostCoords ? { lat: postLat, lng: postLng } : null, owner),
        };
        const alreadyNotified = new Set();
        // 663 — la demande est relue au plus toutes les 20 s pendant la diffusion (500 envois peuvent durer).
        let stopReason663 = '';
        let liveCheckedAt663 = 0;
        const stillLive663 = async () => {
          if (stopReason663) return false;
          if (Date.now() - liveCheckedAt663 < 20000) return true;
          liveCheckedAt663 = Date.now();
          const why = await alertBlockedReason663(newPost && newPost._id, baseData.tz663);
          if (why) {
            stopReason663 = why;
            logger.info(`[alert663] diffusion arrêtée pour la demande ${postId} : ${why}`);
            return false;
          }
          return true;
        };

        // Réservation d'UNE alerte dans le registre (anti-doublon) : null si
        // déjà prévenu (même annonce, ou même demande republiée).
        const claimOne = async (r, type) => {
          let ticket;
          try {
            ticket = await alert612.claim({ postId: newPost._id, alertKey, recipient: r, type, resend });
          } catch (e) {
            logger.warn(`[alert612] registre indisponible pour ${r.role}:${r.id} : ${e && e.message ? e.message : e}`);
            return null; // dans le doute, pas de double envoi
          }
          if (!ticket.ok) { bilan.skippedAlready.push(r.id); return null; }
          bilan.sent.push(r.id);
          return ticket;
        };
        // Envoi d'UNE alerte : réservation dans le registre, puis les 3 canaux.
        const sendOne = async (r, type, claimed = null) => {
          // 663 — jamais d'envoi tardif : créneau expiré, demande fermée / masquée / attribuée (relu à chaque paquet).
          if (!dryRun && !(await stillLive663())) { bilan.stopped663 = stopReason663; return false; }
          const ticket = claimed || await claimOne(r, type);
          if (!ticket) return false;
          let result = null;
          try {
            result = await sendNotification({
              userId: r.id,
              role: r.role,
              type,
              // 663 — titre avec le créneau ; ALERT_TEXT_663=off → ancien gabarit « Nouvelle annonce près de chez toi ».
              ...(type === 'new_request_nearby' && alertText663On() ? { templateType: 'new_request_nearby_663' } : {}),
              data: baseData,
              actor: { role: 'owner', id: ownerId },
              channels: { email: !r.emailOptOut },
              emailExtras: { unsubscribeUrl: alert612.unsubscribeUrlFor(r.role, r.id) },
            });
          } catch (e) {
            logger.warn(`[alert612] envoi ${type} à ${r.role}:${r.id} : ${e && e.message ? e.message : e}`);
          }
          await alert612.recordChannels(ticket.id, result);
          if (result) {
            if (result.bell) bilan.channels.bell += 1;
            if (result.push === 'sent') bilan.channels.push += 1;
            if (result.email === 'sent') bilan.channels.email += 1;
          }
          return true;
        };

        // 28/09 (NEO) — « Demander à <prénom> » : le prestataire ciblé est
        // prévenu EN PREMIER, avec une notification distincte, dans SON rôle,
        // puis retiré de la diffusion : jamais deux fois.
        const target = payload.targetProvider;
        if (target && target.id && (target.role === 'sitter' || target.role === 'walker')) {
          const tid = String(target.id);
          if (!selfIds.has(tid)) {
            alreadyNotified.add(tid);
            if (skipIds.has(tid)) {
              bilan.skippedAlready.push(tid);
            } else {
              bilan.candidates.push(tid);
              if (!dryRun) {
                let tDoc = null;
                try {
                  tDoc = await (target.role === 'walker' ? require('../models/Walker') : require('../models/Sitter'))
                    .findById(tid).select('_id email marketingOptOut').lean();
                } catch (_) { tDoc = null; }
                // Annonce d'un compte de test : le ciblé n'est prévenu que
                // s'il est lui-même un compte de test.
                const tIsTest = !!(tDoc && require('../utils/testAccount2809').isTestAccountEmail(tDoc.email));
                if (ownerIsTest && !tIsTest) {
                  bilan.excluded.notTest = (bilan.excluded.notTest || 0) + 1;
                }
                const tr = (ownerIsTest && !tIsTest) ? null : {
                  id: tid, role: target.role, km: null, via: 'target',
                  personKey: alert612.personKeyOf(tDoc || { _id: tid }),
                  emailOptOut: !!(tDoc && tDoc.marketingOptOut === true),
                };
                if (tr) alreadyNotified.add(tr.personKey);
                if (tr && await sendOne(tr, 'new_request_for_you')) {
                  logger.info(`[createPost] targeted ${target.role} ${tid} notified first (new_request_for_you)`);
                }
              }
            }
          }
        }

        const queue = [];
        for (const r of picked.recipients) {
          if (alreadyNotified.has(r.id) || alreadyNotified.has(r.personKey)) continue; // déjà prévenu en premier
          if (skipIds.has(r.id)) { bilan.skippedAlready.push(r.id); continue; } // 04/10 : jamais deux fois
          bilan.candidates.push(r.id);
          if (!dryRun) queue.push(r);
        }
        // 613 §9 (ZOE) — on RÉSERVE d'abord toutes les alertes (rapide, base
        // seule), on annonce le nombre RÉEL de personnes prévenues
        // (`opts.onClaimed`, lu par createPost pour sa réponse), puis on envoie.
        const claimed = [];
        const PARALLEL = 6;
        for (let i = 0; i < queue.length; i += PARALLEL) {
          // 663 — pas de réservation d'alerte pour un créneau déjà expiré / une demande fermée ou attribuée.
          // eslint-disable-next-line no-await-in-loop
          if (!dryRun && !(await stillLive663())) { bilan.stopped663 = stopReason663; break; }
          const part = queue.slice(i, i + PARALLEL);
          // eslint-disable-next-line no-await-in-loop
          const tickets = await Promise.all(part.map((r) => claimOne(r, 'new_request_nearby')));
          part.forEach((r, k) => { if (tickets[k]) claimed.push([r, tickets[k]]); });
        }
        if (typeof opts.onClaimed === 'function') {
          try { opts.onClaimed(dryRun ? bilan.candidates.length : bilan.sent.length); } catch (_) { /* jamais bloquant */ }
        }
        // Par petits paquets : la base et le serveur d'e-mail ne sont pas noyés.
        for (let i = 0; i < claimed.length; i += PARALLEL) {
          // eslint-disable-next-line no-await-in-loop
          await Promise.all(claimed.slice(i, i + PARALLEL).map(([r, t]) => sendOne(r, 'new_request_nearby', t)));
        }

        // 1617 (LEO, complément BOB) — le PROPRIÉTAIRE est prévenu à son tour
        // (cloche + téléphone, pas d'e-mail) : « N gardiens à moins de 100 km… »
        // ou « Aucun gardien… partage ton annonce ». Jamais en simulation, jamais
        // depuis l'admin (resend/skipIds), jamais pour une republication déjà
        // prévenue (tous les candidats écartés par le registre : same_request).
        const republished1617 = bilan.candidates.length > 0 && bilan.sent.length === 0;
        if (!dryRun && !resend && !(opts.skipIds instanceof Set) && !republished1617) {
          try {
            await require('../utils/postPublished1617').notifyOwnerPublished({
              ownerId, owner, postId, notified: bilan.sent.length, radiusKm: picked.radiusKm,
              role: picked.roles[0] === 'walker' ? 'walker' : 'sitter',
            });
          } catch (e) {
            logger.warn(`[post1617] notification propriétaire : ${e && e.message ? e.message : e}`);
          }
        }

        logger.info(
          `[createPost] alerte 612 : ${bilan.sent.length} personne(s) prévenue(s) sur ${bilan.candidates.length} `
          + `(${picked.roles.join('+') || '—'}, ${picked.radiusKm} km, ${cityKey || 'sans ville'}) ; `
          + `cloche ${bilan.channels.bell}, téléphone ${bilan.channels.push}, e-mail ${bilan.channels.email} ; `
          + `écartés ${JSON.stringify(picked.excluded)}${dryRun ? ' [simulation]' : ''}`,
        );
        done(bilan);
      } catch (err) {
        logger.warn(
          '[postController.createPost] notify nearby failed',
          err && err.message ? err.message : err,
        );
        // 613 — erreur avant le décompte : la publication n'attend pas 4 s.
        if (typeof opts.onClaimed === 'function') { try { opts.onClaimed(null); } catch (_) { /* rien */ } }
        done({ ...bilan, error: err && err.message ? err.message : String(err) });
      }
    });
};

const createPost = async (req, res) => {
  try {
    const { body, startDate, endDate, serviceTypes, petId, petIds, location, notes, houseSittingVenue, serviceLocation, meetingPoint, animalCount, animalTypes, walkDurationMinutes } = req.body || {};
    const ownerId = req.user?.id;

    if (!ownerId) {
      return res.status(403).json({ error: 'Owner context missing.' });
    }

    // v469 — modération NON-DESTRUCTIVE : on stocke le corps BRUT (trimé) ; la
    // censure des gros mots se fait À LA LECTURE (sanitizePost). La détection
    // email/tel ci-dessous reste valide et tourne sur le texte brut.
    const trimmedBody = typeof body === 'string' ? body.trim() : '';

    if (!trimmedBody) {
      return res.status(400).json({ error: 'Post body is required.' });
    }

    // v23.1 part 122 — Daniel : "Dans lapp publication mail et tel
    // interdit ds description". Anti-leak : on bloque la création de
    // posts contenant un email ou un numéro de téléphone dans la
    // description, pour empêcher les owners de contourner la plateforme.
    const contactCheck = _detectContactInfo(trimmedBody);
    if (contactCheck.hasContact) {
      return res.status(400).json({
        error: 'Pour ta sécurité, les emails et numéros de téléphone sont interdits dans les annonces. Utilise le chat HoPetSit pour partager tes coordonnées avec un sitter/walker une fois la réservation acceptée.',
        code: 'CONTACT_INFO_FORBIDDEN',
        detected: contactCheck.types,
      });
    }

    const owner = await Owner.findById(ownerId);
    if (!owner) {
      return res.status(404).json({ error: 'Owner not found.' });
    }

    const postPayload = {
      ownerId,
      body: trimmedBody,
      postType: 'request',
    };

    // 620 (ZOE, 24/10 — ordre de Daniel « dates à prévoir ») — dates + mode de dates +
    // visites/jour en un seul endroit (utils/pricingEngine620.resolveDates). Sans
    // `dateMode` (apps ≤ 619, site actuel) : 'exact' dès qu'une date est posée, 'tbd' sinon.
    {
      const err620 = applyDates620(postPayload, req.body);
      if (err620) return res.status(400).json(err620);
    }

    const rawServices =
      Array.isArray(serviceTypes) ? serviceTypes : serviceTypes != null ? [serviceTypes] : [];
    const normalizedServices = rawServices
      .map((s) => (typeof s === 'string' ? s.trim() : String(s).trim()))
      .filter(Boolean);
    if (normalizedServices.length > 0) {
      postPayload.serviceTypes = normalizedServices;
    }

    // v575 — audit P1-7 : durée de promenade choisie par le propriétaire.
    // Optionnelle et rétro-compatible : absente → l'annonce n'en porte pas et
    // le prestataire retombe sur la déduction fin − début. Multipart envoie
    // des chaînes, d'où le Number().
    if (walkDurationMinutes !== undefined && walkDurationMinutes !== null
        && String(walkDurationMinutes).trim() !== '') {
      const parsedWalkDuration = Number(walkDurationMinutes);
      if (!isValidWalkDuration(parsedWalkDuration)) {
        return res.status(400).json({
          error: 'walkDurationMinutes must be an integer multiple of 15, between 15 and 300.',
          code: 'INVALID_WALK_DURATION',
        });
      }
      postPayload.walkDurationMinutes = parsedWalkDuration;
    }

    const normalizedVenue = normalizeHouseSittingVenue(houseSittingVenue);
    const isHouseSittingPost = includesHouseSittingService(normalizedServices);
    if (isHouseSittingPost) {
      if (!normalizedVenue) {
        return res.status(400).json({
          error: 'houseSittingVenue is required for house_sitting service and must be owners_home or sitters_home.',
        });
      }
      postPayload.houseSittingVenue = normalizedVenue;
    } else if (houseSittingVenue != null && !normalizedVenue) {
      return res.status(400).json({
        error: 'houseSittingVenue must be owners_home or sitters_home when provided.',
      });
    } else if (normalizedVenue) {
      postPayload.houseSittingVenue = normalizedVenue;
    }

    if (Array.isArray(petIds) && petIds.length > 0) {
      postPayload.petIds = petIds;
      // Keep legacy petId set to first selected for retrocompat with old clients.
      postPayload.petId = petIds[0];
    } else if (petId) {
      postPayload.petId = petId;
      postPayload.petIds = [petId];
    }

    // Location can come as object (JSON body) or JSON string (multipart-style clients)
    if (location) {
      let parsedLocation = location;
      if (typeof parsedLocation === 'string') {
        try {
          parsedLocation = JSON.parse(parsedLocation);
        } catch (e) {
          parsedLocation = null;
        }
      }
      if (parsedLocation && typeof parsedLocation === 'object') {
        postPayload.location = parsedLocation;
      }
    }
    // 23/10 (BOB, ordre de Daniel « les demandes sortent toutes du même endroit ») — code postal
    // fourni (site « Publier ma demande ») : la demande est placée au code postal, pas au centre
    // de la ville ; la ville saisie est conservée. Échec du géocodage → position d'avant.
    if (req.body && req.body.postalCode) {
      try {
        const base = postPayload.location && typeof postPayload.location === 'object' ? postPayload.location : {};
        const fromPostal = await require('../utils/geocodePostal2310').locationFromPostal(
          req.body.postalCode, { country: req.body.country || base.country, lang: req.body.language || req.body.lang, city: base.city },
        );
        if (fromPostal) postPayload.location = { ...base, ...fromPostal };
        // 620 (ZOE, relevé ADA) — le code postal reste sur la demande même si le géocodage échoue.
        else {
          const code = require('../utils/geocodePostal2310').cleanCode(req.body.postalCode);
          if (code) postPayload.location = { ...base, postalCode: code };
        }
      } catch (_) { /* jamais bloquant */ }
    }

    if (typeof notes === 'string' && notes.trim()) {
      // v469 — notes stockées BRUTES (censure à la lecture, cf sanitizePost).
      postPayload.notes = notes.trim();
    }

    // v404 — nombre d'animaux + types (annonce).
    applyAnimalFields(postPayload, animalCount, animalTypes);

    // v411 — toggle « Afficher le caractère des animaux » (maquette). Défaut
    // true ; false uniquement si explicitement désactivé (bool ou 'false'
    // string en multipart).
    {
      const sac = req.body?.showAnimalCharacter;
      postPayload.showAnimalCharacter = !(sac === false || sac === 'false');
    }

    // Sprint 5 step 2 — service location preference.
    // v587 (point 8) — lieu selon le type de service (promenade : prise en
    // charge / point de rendez-vous ; visites : chez le propriétaire).
    Object.assign(postPayload, resolveServiceLocation({
      serviceTypes: normalizedServices, serviceLocation, meetingPoint, houseSittingVenue,
    }));
    postPayload.placeChosen667 = placeChosen667({ serviceTypes: normalizedServices, serviceLocation, houseSittingVenue, placeChosen: req.body?.placeChosen });
    // v587 — budget facultatif (devise du propriétaire par défaut).
    // 667 — devise du budget = pays de la garde (règle unique) ; un montant dans une autre devise reste indicatif.
    const budget667 = resolveBudget667(req.body, { owner, place: postPayload.location });
    Object.assign(postPayload, budget667.fields);
    // 661 — « Prix de la prestation » confirmé par le propriétaire : il fera foi pour les candidatures.
    Object.assign(postPayload, require('../utils/ownerPrice661').resolveFlag(req.body, budget667.fixable ? postPayload.budget : 0));
    // 1011 — heures et « sans voiture », facultatifs. 30/11/2026 (build 650) — + startDay / endDay, validés contre
    // les dates déjà posées sur postPayload.
    Object.assign(postPayload, resolveExtras(req.body, postPayload));
    // 28/09 (NEO) — « Demander à <prénom> » : prestataire ciblé, facultatif ;
    // rôle inconnu ou id inexistant → ignoré, la demande part quand même.
    {
      const tp = await resolveTargetProvider(req.body?.targetProvider);
      if (tp) postPayload.targetProvider = tp;
    }

    // 663 (FORMULAIRE, essai de Daniel du 12/12) — départ de promenade déjà passé : app ≥ 663 → refus 400
    // START_IN_PAST + `suggestedStart` ; app < 663 / site, retard ≤ 15 min → recalé sur « dès que possible ».
    // Jour seul / gardes non concernés. utils/pastStart663 (coupe-circuit PAST_START_663=off).
    {
      const past663 = require('../utils/pastStart663').resolvePastStart({ payload: postPayload, services: normalizedServices, owner, req });
      if (past663.action === 'refuse') return res.status(400).json(past663.body);
      if (past663.action === 'shift') logger.info(`[pastStart663] départ recalé (app < 663 / site) ${past663.from.toISOString()} → ${past663.to.toISOString()}`);
    }

    // 1617 (LEO, 16/10) — doublon de publication refusé : même propriétaire,
    // mêmes services, même ville, mêmes jours, demande existante encore ouverte
    // (cas réel : 2 balades identiques à Tallinn le 15/10). utils/duplicateRequest1617.
    {
      const dup1617 = require('../utils/duplicateRequest1617');
      const twin = await dup1617.findOpenDuplicate({
        ownerId, services: normalizedServices, city: postPayload.location && (postPayload.location.city || postPayload.location.label),
        startDate: postPayload.startDate, endDate: postPayload.endDate,
        dayOnly: postPayload.dayOnly, timeFrom: postPayload.timeFrom, // 663 (G1) — deux heures distinctes = deux demandes
      });
      if (twin) {
        // 2712 (« app obligatoire ») — la même demande, déjà enregistrée, attend encore l'app : le site réaffiche
        // « Dernière étape : ouvre l'app » au lieu de « déjà en ligne » (elle ne l'est pas).
        const held2712 = await heldTwin2712(req, twin.existingPostId);
        if (held2712) return res.status(201).json(held2712);
        return res.status(409).json(dup1617.duplicateResponse(owner, twin.existingPostId));
      }
    }

    // Sprint 4 step 6 — auto-translate body to all supported locales.
    try {
      const sourceLang =
        (typeof req.body?.language === 'string' && req.body.language) ||
        owner.language ||
        'en';
      const { translations, sourceLanguage } = await translateToAll(trimmedBody, sourceLang);
      postPayload.translations = translations;
      postPayload.sourceLanguage = sourceLanguage;
    } catch (e) {
      logger.warn('Post translation failed (non-blocking):', e?.message || e);
    }

    // 612 §8 — une demande a toujours un animal : sans cela AUCUN prestataire ne
    // pouvait postuler (mesuré). Fiche minimale créée si le propriétaire n'en a pas.
    await require('../utils/postPet612').attachPetToPayload(postPayload, { owner, animalTypes, breed: req.body && req.body.breed }); // 639 — race facultative (demande rapide)
    // 663 (BOB, contrôle de ZOE — D14) — deux envois partis en même temps : le 1er contrôle de doublon, fait AVANT la
    // traduction (qui peut durer plusieurs secondes), les laissait passer tous les deux. On le refait juste avant
    // l'écriture : la fenêtre passe de plusieurs secondes à quelques millisecondes.
    {
      const dup1617 = require('../utils/duplicateRequest1617');
      const twin = await dup1617.findOpenDuplicate({
        ownerId, services: normalizedServices, city: postPayload.location && (postPayload.location.city || postPayload.location.label),
        startDate: postPayload.startDate, endDate: postPayload.endDate,
        dayOnly: postPayload.dayOnly, timeFrom: postPayload.timeFrom,
      });
      if (twin) {
        // 2712 (« app obligatoire ») — la même demande, déjà enregistrée, attend encore l'app : le site réaffiche
        // « Dernière étape : ouvre l'app » au lieu de « déjà en ligne » (elle ne l'est pas).
        const held2712 = await heldTwin2712(req, twin.existingPostId);
        if (held2712) return res.status(201).json(held2712);
        return res.status(409).json(dup1617.duplicateResponse(owner, twin.existingPostId));
      }
    }
    // 27/12/2026 (SAM, ordre écrit de Daniel « app obligatoire ») — demande créée depuis le SITE : enregistrée mais
    // hors ligne jusqu'à l'ouverture de l'app avec ce compte (utils/appOnly2712). Aucun gardien prévenu ici.
    const appOnly2712 = require('../utils/appOnly2712');
    const waitsApp2712 = appOnly2712.mustWait(req);
    if (waitsApp2712) Object.assign(postPayload, appOnly2712.holdFields());
    const newPost = await Post.create(postPayload);

    await newPost.populate('ownerId');
    if (waitsApp2712) {
      await appOnly2712.register(ownerId);
      // (demande venue d'un contact du site : l'e-mail part de publishLead, avec le lien qui ouvre l'app connectée)
      if (!req.lead2712) { try { void require('../services/appOnlyMail2712').sendOpenApp({ post: newPost, owner }); } catch (_) { /* jamais bloquant */ } }
      return res.status(201).json({
        post: sanitizePost(newPost, { exact: true, self: true }),
        appRequired: true,
        alertRadiusKm: require('../services/requestAlert612').ALERT_RADIUS_KM,
      });
    }

    // v22.1 — Bug 13a : notifier les sitters/walkers locaux qu'une nouvelle
    // demande est disponible (push + in-app + badge). Async fire-and-forget,
    // ne bloque pas la réponse HTTP.
    // 613 §9 (ZOE) — la réponse dit combien de prestataires sont RÉELLEMENT
    // prévenus (`notified`, 0 si la même demande l'a déjà été). L'envoi reste
    // hors du chemin de la réponse ; on n'attend que la réservation des
    // alertes, 4 s au plus (sinon `notified` est absent).
    const notified = await awaitNotifiedCount613((onClaimed) => notifyNearbyProviders({
      newPost, postPayload, normalizedServices, owner, ownerId, opts: { onClaimed },
    }));

    // 1617 — `alertRadiusKm` à côté de `notified` : le site et l'app n'écrivent
    // pas « 100 » en dur (rayon = ALERT_RADIUS_KM de requestAlert612).
    res.status(201).json({
      post: sanitizePost(newPost, { exact: true, self: true }),
      ...(notified === null ? {} : { notified }),
      alertRadiusKm: require('../services/requestAlert612').ALERT_RADIUS_KM,
    });
  } catch (error) {
    logger.error('Create post error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid owner id.' });
    }
    res.status(500).json({ error: 'Unable to create post. Please try again later.' });
  }
};

const listPosts = async (req, res) => {
  try {
    // 655 — fiche de l'animal : le propriétaire lit ses textes intacts, les autres nettoyés (utils/petCard655).
    const isOwn655 = await require('../utils/petCard655').ownerReaderFn655(req);
    const { ownerId } = req.query;
    const filter = ownerId ? { ownerId } : { ownerId: { $ne: null } };
    // 27/12/2026 (SAM, contrôle de ZOE) — cette liste n'avait aucun filtre : pour tout lecteur AUTRE que le propriétaire
    // qui lit les siennes (« Mes annonces », GET /posts/my), jamais une demande qui attend l'app (utils/appOnly2712)
    // ni une demande retirée des listes pour silence (services/stillLooking2712). L'app lit cette route chez les gardiens.
    // Un propriétaire garde TOUJOURS les siennes, avec ou sans `ownerId` : l'app construit « Mes annonces » avec cette
    // route appelée sans paramètre, puis trie sur le téléphone (constat de la session « modération » du 27/12).
    const me2712 = req.user && req.user.role === 'owner' && /^[a-f0-9]{24}$/i.test(String(req.user.id || '')) ? String(req.user.id) : '';
    const others2712 = [{ $nor: [{ hidden: true, hiddenWhy2712: require('../utils/appOnly2712').WHY }] }];
    { const quiet = require('../services/stillLooking2712').feedFilter(); if (Object.keys(quiet).length) others2712.push(quiet); }
    const mine2712 = me2712 ? [{ $or: [{ ownerId: me2712 }, { $and: others2712 }] }] : others2712;
    // 27/12/2026 (contrôle de ZOE) — jamais non plus une demande masquée par la MODÉRATION (`hidden` + `bannedAt`, admin :
    // POST /admin/posts/:id/ban) pour un lecteur autre que son propriétaire : cette liste n'écartait pas `hidden`. Un
    // propriétaire garde les SIENNES, avec ou sans `ownerId` (l'app construit « Mes annonces » avec cette route appelée
    // sans paramètre). Posé À PART des filtres « app obligatoire » et « silence » (utils/appOnly2712,
    // services/stillLooking2712), qui restent tels quels. Règle : moderationReaderFilter2712, en haut de ce fichier.
    filter.$and = [...(filter.$and || []), moderationReaderFilter2712(req)]; // en AJOUT : l'ordre des filtres ne compte pas
    filter.$and = [...(filter.$and || []), ...mine2712]; // 2712 (SAM) — « attend l'app » et « silence », propriétaire exempté pour les siennes
    const posts = await Post.find(filter).sort({ createdAt: -1 }).populate('ownerId');

    // Safety filter: never return posts without a valid ownerId
    let visiblePosts = posts.filter((post) => !!post.ownerId);
    // v573 — un gardien/promeneur ne voit pas (et ne peut donc pas se proposer
    // sur) les annonces de SON PROPRE profil propriétaire (1 personne = jusqu'à
    // 3 documents de rôle). Côté propriétaire on ne filtre rien : « Mes
    // annonces » s'appuie sur cette même liste.
    visiblePosts = await hideOwnPostsForProviders(req, visiblePosts);

    // v23.1 part 116 — Daniel : "que sitter et walker aussi vois que
    // lannonce et booster et en haut de toute les annonce". Pour chaque
    // post on récupère le boost owner (boostExpiry/boostTier) pour
    // surfacer un flag isOwnerBoosted que le front utilise pour :
    //   - badge "🚀 Urgent" sur la card
    //   - tri : posts boostés en haut du feed
    const now = new Date();

    // Enhanced posts with pet information
    // 655 — demandes dont ce lecteur reçoit la position exacte (les siennes, ou réservation payée).
    const exact655 = await require('../utils/postPrivacy655').exactPostIdsForReq(req, visiblePosts);
    // 06/12 (Daniel, ZOE, PAM) — lecteur gardien / promeneur : `distanceKm655` = distance PUBLIQUE entre la demande
    // et SON profil (utils/pairDistance655), la même que le propriétaire lit sur sa carte de candidat.
    const rd655 = await require('../utils/pairDistance655').readerDistanceFn(req);
    // 655e (BOB) — UNE lecture des animaux pour toute la liste (avant : resolvePostPets, une lecture par demande).
    const petsByPost655e = await require('../utils/petCard655').petsForPosts655(visiblePosts);
    const enhancedPosts = await Promise.all(
      visiblePosts.map(async (post) => {
        const sanitizedPost = sanitizePost(post, { exact: exact655.has(String(post._id)), self: exact655.self.has(String(post._id)), staff: exact655.staff === true });
        if (rd655) sanitizedPost.distanceKm655 = rd655(post);

        // Get owner information
        const owner = post.ownerId;
        // 655 (point 5) — e-mail et nom complet pour le propriétaire LUI-MÊME seulement ; tiers : prénom + initiale,
        // e-mail vide (chaîne présente : l'app 654 PostOwner la lit).
        const ownerData = require('../utils/postPrivacy655').ownerCard655(owner, exact655.self.has(String(post._id)));

        // v23.1 part 116 — owner boost annotation. On lit les champs
        // boostExpiry/boostTier directement sur le doc owner populé.
        // v23.1.176 — Daniel : "le cadre boost urgent naparait pas".
        // Le ruban URGENT s'affichait UNIQUEMENT avec boostExpiry (Boost
        // annonce €X). Si Daniel a un PawSpot Gold (mapBoostExpiry) ou
        // un Map Boost, le ruban URGENT n'apparaissait pas sur son post.
        // Fix : on considère isOwnerBoosted TRUE si N'IMPORTE QUEL boost
        // est actif (boost annonce OR map boost).
        const ownerBoostExpiry = owner?.boostExpiry || null;
        const ownerBoostTier = owner?.boostTier || null;
        const ownerMapBoostExpiry = owner?.mapBoostExpiry || null;
        const ownerMapBoostTier = owner?.mapBoostTier || null;
        const isBoostActive =
          ownerBoostExpiry && new Date(ownerBoostExpiry) > now;
        const isMapBoostActive =
          ownerMapBoostExpiry && new Date(ownerMapBoostExpiry) > now;
        // v23.1.179 — Daniel : "toujour le meme bug de boost naparait pa".
        // Cause racine : Daniel pense avoir un boost actif parce qu'il a
        // pris l'abo PawFollow Famille, mais l'abo est sur UserSubscription,
        // pas sur Owner.boostExpiry. On ajoute le check de la sub active
        // pour que TOUT abo PawFollow / PawPass active déclenche aussi le
        // ruban URGENT (= "compte premium, post mis en avant").
        let isSubscriptionActive = false;
        try {
          if (owner?._id) {
            const UserSubscription = require('../models/UserSubscription');
            const sub = await UserSubscription.findOne({
              userId: owner._id,
              userModel: 'Owner',
              status: 'active',
            }).select('currentPeriodEnd').lean();
            isSubscriptionActive = Boolean(
              sub &&
              sub.currentPeriodEnd &&
              new Date(sub.currentPeriodEnd) > now,
            );
          }
        } catch (_) {/* defensive */}
        const isOwnerBoosted = Boolean(
          isBoostActive || isMapBoostActive || isSubscriptionActive,
        );
        // Tier affiché : on priorise le boost annonce (tier explicite) ;
        // sinon le map boost ; sinon 'subscription' si juste l'abo actif.
        const effectiveBoostTier = isBoostActive
          ? ownerBoostTier
          : isMapBoostActive
            ? ownerMapBoostTier
            : isSubscriptionActive
              ? 'subscription'
              : null;

        // v435 — uniquement les animaux SÉLECTIONNÉS pour ce post (fallback
        // legacy = tous les animaux de l'owner si petIds absent). Cf resolvePostPets.
        const pets = petsByPost655e.get(String(post._id)) || [];
        const petsData = pets.map((pet) => ({
          id: pet._id.toString(),
          petName: pet.petName || '',
          avatar: pet.avatar?.url || '',
          photos: Array.isArray(pet.photos)
            ? pet.photos.map((photo) => ({
                url: photo.url || '',
                publicId: photo.publicId || '',
                uploadedAt: photo.uploadedAt || null,
              }))
            : [],
          // v420 — type + caractère de l'animal pour le détail d'annonce (maquette Daniel C).
          category: pet.category || '',
          characterTraits: Array.isArray(pet.characterTraits)
            ? pet.characterTraits
            : [],
          // v429 — race + bio pour la carte "Caractère des animaux" (maquette 221).
          breed: pet.breed || '',
          // 655 — texte libre : intact pour le propriétaire, nettoyé (téléphones, e-mails, adresses…) pour les autres.
          bio: isOwn655(owner) ? (pet.bio || '') : require('../utils/petCard655').cleanPetText655(pet.bio),
          // v449 — Daniel : poids/taille manquaient quand walker/sitter ouvrent
          // la fiche animal depuis l'annonce (affichait N/D + « 0m »). Ajoutés
          // (comme getPetById) → synchro avec le profil/inscription.
          weight: pet.weight || '',
          height: pet.height || '',
          // v442 — âge + sexe pour la bande animaux du détail d'annonce
          // prestataire (« 4 ans », chip « Mâle »). gender enum male/female/null.
          age: resolvePetAgeYears(pet),
          sex: pet.gender || '',
          // v440 — compatibilité + statut vaccins + stérilisé/pucé pour
          // afficher ces infos sur l'annonce / le profil public de l'animal.
          compatibilities: {
            withDogs: pet.compatibilities?.withDogs || '',
            withCats: pet.compatibilities?.withCats || '',
            withChildren: pet.compatibilities?.withChildren || '',
            withNac: pet.compatibilities?.withNac || '',
          },
          vaccinationStatus: pet.vaccinationStatus || '',
          sterilized: pet.sterilized === true,
          microchipped: pet.microchipped === true,
          // 655 (06/12, « l'animal est essentiel dans l'annonce ») — fiche complète, AJOUTS seulement (utils/petCard655).
          ...require('../utils/petCard655').petCardExtras655(pet, { owner: isOwn655(owner) }),
        }));

        // v441 — verrou paiement : l'owner peut éditer son annonce tant que la
        // réservation liée n'est pas payée. On expose isPaidLocked pour que
        // « Mes publications » masque/désactive « Modifier » au bon moment.
        const isPaidLocked = await isPostPaidLocked(post);

        return {
          ...sanitizedPost,
          owner: ownerData,
          pets: petsData,
          likesCount: sanitizedPost.likesCount || 0,
          commentsCount: sanitizedPost.commentsCount || 0,
          // v23.1 part 116 — boost owner annotation.
          // v23.1.176 — isOwnerBoosted OR mapBoost.
          isOwnerBoosted: isOwnerBoosted,
          ownerBoostTier: effectiveBoostTier,
          ownerBoostExpiry: isOwnerBoosted ? ownerBoostExpiry : null,
          isPaidLocked,
        };
      })
    );

    // 0512 (BOB, audit ZOE P1 n°5, Daniel « visibilité premium ») — « Mes demandes » du propriétaire (GET /posts/my
    // seulement) : pour chaque demande, combien de gardiens / promeneurs ont été prévenus et combien de candidatures
    // attendent. Avant, le nombre de prévenus n'existait que dans la réponse de publication. Jamais bloquant.
    // 655 (PAM) — + `reachSummary655` à la racine : résumé des demandes OUVERTES (« sur tes 2 demandes »), prévenus
    // comptés une seule fois sur l'ensemble. Même lecture groupée que reach0512 (aucune requête de plus).
    let reachSummary655 = null;
    if (req.ownerId) {
      try {
        const ownerReach = require('../services/ownerReach0512');
        const detail = await ownerReach.reachDetail655(enhancedPosts.map((p) => String(p.id || p._id || '')));
        const reach = detail.byPost;
        for (const p of enhancedPosts) {
          const r = reach.get(String(p.id || p._id || ''));
          if (r) p.reach0512 = r;
        }
        reachSummary655 = ownerReach.summaryFor655(
          visiblePosts.map((d) => ({
            _id: d._id, postType: d.postType, status: d.status, reservedBy: d.reservedBy, hidden: d.hidden,
            startDate: d.startDate, endDate: d.endDate, createdAt: d.createdAt,
            dateMode: d.dateMode, dayOnly: d.dayOnly, startDay: d.startDay, endDay: d.endDay, location: d.location, // 677 — finishedStay676
          })),
          detail,
        );
      } catch (e) {
        logger.warn(`[listPosts] reach0512 indisponible : ${e && e.message}`);
      }
    }

    // v23.1 part 116 — tri : boosted-first puis createdAt desc.
    // Stable : on garde l'ordre createdAt initial entre posts du même rang.
    const tierRank = { platinum: 4, gold: 3, silver: 2, bronze: 1 };
    enhancedPosts.sort((a, b) => {
      const ra = a.isOwnerBoosted ? (tierRank[a.ownerBoostTier] || 1) : 0;
      const rb = b.isOwnerBoosted ? (tierRank[b.ownerBoostTier] || 1) : 0;
      if (ra !== rb) return rb - ra; // boostés en tête, plus haut tier d'abord
      // Égalité : on garde l'ordre par createdAt desc (déjà set par Mongo).
      const da = new Date(a.createdAt || 0).getTime();
      const db = new Date(b.createdAt || 0).getTime();
      return db - da;
    });

    res.json({
      posts: enhancedPosts,
      ...(reachSummary655 ? { reachSummary655 } : {}),
    });
  } catch (error) {
    logger.error('Fetch posts error', error);
    res.status(500).json({ error: 'Unable to fetch posts. Please try again later.' });
  }
};

const getMediaPosts = async (req, res) => {
  try {
    const { ownerId } = req.query;
    const filter = { postType: 'media' };
    if (ownerId) {
      filter.ownerId = ownerId;
    }
    // 27/12/2026 (contrôle de ZOE) — même trou que listPosts : cette liste n'écartait jamais `hidden`, une photo masquée
    // par la modération restait servie à tout le monde (l'app la charge pour les 3 profils). Jamais pour un autre
    // lecteur ; son propriétaire garde les siennes (« Mes annonces » de l'app lit cette route). Règle :
    // moderationReaderFilter2712, en haut de ce fichier. Les deux cas de SAM ne concernent pas une photo (jamais
    // « en attente de l'app »).
    filter.$and = [...(filter.$and || []), moderationReaderFilter2712(req)]; // en AJOUT : l'ordre des filtres ne compte pas

    const posts = await Post.find(filter).sort({ createdAt: -1 }).populate('ownerId');
    let visiblePosts = posts.filter((post) => !!post.ownerId);
    // v573 — un gardien/promeneur ne voit pas (et ne peut donc pas se proposer
    // sur) les annonces de SON PROPRE profil propriétaire (1 personne = jusqu'à
    // 3 documents de rôle). Côté propriétaire on ne filtre rien : « Mes
    // annonces » s'appuie sur cette même liste.
    visiblePosts = await hideOwnPostsForProviders(req, visiblePosts);
    
    // Enhanced posts with pet information
    // 655 — demandes dont ce lecteur reçoit la position exacte (les siennes, ou réservation payée).
    const exact655 = await require('../utils/postPrivacy655').exactPostIdsForReq(req, visiblePosts);
    // 655e (BOB) — UNE lecture des animaux pour toute la liste (avant : resolvePostPets, une lecture par demande).
    const petsByPost655e = await require('../utils/petCard655').petsForPosts655(visiblePosts);
    const isOwnM655e = await require('../utils/petCard655').ownerReaderFn655(req);
    const enhancedPosts = await Promise.all(
      visiblePosts.map(async (post) => {
        const sanitizedPost = sanitizePost(post, { exact: exact655.has(String(post._id)), self: exact655.self.has(String(post._id)), staff: exact655.staff === true });
        
        // Get owner information
        const owner = post.ownerId;
        // 655 (point 5) — e-mail et nom complet pour le propriétaire LUI-MÊME seulement ; tiers : prénom + initiale,
        // e-mail vide (chaîne présente : l'app 654 PostOwner la lit).
        const ownerData = require('../utils/postPrivacy655').ownerCard655(owner, exact655.self.has(String(post._id)));
        
        // v435 — uniquement les animaux SÉLECTIONNÉS pour ce post (fallback
        // legacy = tous les animaux de l'owner si petIds absent). Cf resolvePostPets.
        const pets = petsByPost655e.get(String(post._id)) || [];
        const petsData = pets.map((pet) => ({
          id: pet._id.toString(),
          petName: pet.petName || '',
          avatar: pet.avatar?.url || '',
          photos: Array.isArray(pet.photos) 
            ? pet.photos.map((photo) => ({
                url: photo.url || '',
                publicId: photo.publicId || '',
                uploadedAt: photo.uploadedAt || null,
              }))
            : [],
          // v420 — type + caractère de l'animal pour le détail d'annonce (maquette Daniel C).
          category: pet.category || '',
          characterTraits: Array.isArray(pet.characterTraits)
            ? pet.characterTraits
            : [],
          // v429 — race + bio pour la carte "Caractère des animaux" (maquette 221).
          breed: pet.breed || '',
          // 655e — texte libre nettoyé pour tout autre lecteur que le propriétaire.
          bio: isOwnM655e(owner) ? (pet.bio || '') : require('../utils/petCard655').cleanPetText655(pet.bio),
          // v449 — Daniel : poids/taille manquaient quand walker/sitter ouvrent
          // la fiche animal depuis l'annonce (affichait N/D + « 0m »). Ajoutés
          // (comme getPetById) → synchro avec le profil/inscription.
          weight: pet.weight || '',
          height: pet.height || '',
          // v442 — âge + sexe pour la bande animaux du détail d'annonce
          // prestataire (« 4 ans », chip « Mâle »). gender enum male/female/null.
          age: resolvePetAgeYears(pet),
          sex: pet.gender || '',
          // v440 — compatibilité + statut vaccins + stérilisé/pucé pour
          // afficher ces infos sur l'annonce / le profil public de l'animal.
          compatibilities: {
            withDogs: pet.compatibilities?.withDogs || '',
            withCats: pet.compatibilities?.withCats || '',
            withChildren: pet.compatibilities?.withChildren || '',
            withNac: pet.compatibilities?.withNac || '',
          },
          vaccinationStatus: pet.vaccinationStatus || '',
          sterilized: pet.sterilized === true,
          microchipped: pet.microchipped === true,
        }));
        
        // v441 — verrou paiement : voir listPosts. Permet à « Mes
        // publications » de masquer « Modifier » une fois la résa payée.
        const isPaidLocked = await isPostPaidLocked(post);

        return {
          ...sanitizedPost,
          owner: ownerData,
          pets: petsData,
          likesCount: sanitizedPost.likesCount || 0,
          commentsCount: sanitizedPost.commentsCount || 0,
          isPaidLocked,
        };
      })
    );

    res.json({
      posts: enhancedPosts,
      count: enhancedPosts.length,
    });
  } catch (error) {
    logger.error('Fetch media posts error', error);
    res.status(500).json({ error: 'Unable to fetch media posts. Please try again later.' });
  }
};

// v538 — MODE INVITÉ : demandes des propriétaires en lecture publique.
// Champs volontairement réduits (pas de notes privées, pas d'ids animaux,
// ville seule côté localisation) — vitrine pour recruter des prestataires.
/**
 * 16/10/2026 (ADA) — « encore ouverte aux candidatures » : prestation pas finie
 * (endDate, sinon startDate, sinon sans date) et pas de réservation en cours.
 * À ajouter au filtre Mongo des feeds prestataires.
 */
// 11/11/2026 (BOB, ordre de Daniel) — la règle de dates vit dans utils/openRequest1111 : une demande
// n'est plus proposée aux prestataires une fois son JOUR de début passé (avant : sa date de fin).
const openRequestFilter = (now = new Date()) => ({
  'reservedBy.bookingId': { $in: [null] },
  $or: require('../utils/openRequest1111').dateOpenOr(now),
});

const getPublicRequestPosts = async (req, res) => {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 30));
    // 16/10/2026 (ADA) — mêmes règles que le feed : ni masquée, ni réservée,
    // ni dont la prestation est passée.
    const posts = await Post.find({ postType: 'request', hidden: { $ne: true }, status: { $ne: 'closed' }, ...openRequestFilter(), ...require('../services/stillLooking2712').feedFilter() }) // 2712 — jamais une demande retirée des listes pour silence du propriétaire (services/stillLooking2712)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('ownerId', 'name avatar')
      .lean();
    // 655 (06/12) — visiteur sans compte : espèce, prénom, race, âge et UNE photo de chaque animal ; rien de médical,
    // aucun texte libre. Une lecture groupée (utils/petCard655).
    const petCard655 = require('../utils/petCard655');
    const pets655 = petCard655.enabled()
      ? await petCard655.petsForPosts655(posts, petCard655.PUBLIC_PET_SELECT).catch(() => null)
      : null;
    res.json({
      requests: posts.map((p) => ({
        ...(pets655 ? { pets: (pets655.get(String(p._id)) || []).map(petCard655.publicPetCard655) } : {}),
        id: p._id,
        // 655e — visiteur sans compte : texte libre nettoyé AVANT la coupe (un numéro coupé en deux passerait).
        body: String(require('../utils/postText655e').cleanText655e(p.body || '') || '').slice(0, 280),
        startDate: p.startDate,
        endDate: p.endDate,
        serviceTypes: p.serviceTypes || [],
        // 620 — mode de dates (exact | approx | tbd) et visites par jour.
        dateMode: require('../utils/pricingEngine620').effectiveDateMode(p),
        visitsPerDay: p.visitsPerDay || null,
        ...publicExtras(p), // 1011 — heures, sans voiture
        // v575 — audit P1-7 : durée de promenade voulue par le propriétaire.
        walkDurationMinutes:
          typeof p.walkDurationMinutes === 'number' ? p.walkDurationMinutes : null,
        animalCount: p.animalCount || 0,
        animalTypes: p.animalTypes || [],
        // ZOE 06/12 (contrôle 655d) — page publique sans compte : `label` seulement s'il ne contient aucun chiffre
        // (même règle que postPrivacy655.publicPostLocation ; « 12 rue … » ne sort plus quand la ville manque).
        city: (p.location && (p.location.city || (typeof p.location.label === 'string' && !/\d/.test(p.location.label) ? p.location.label : ''))) || '',
        createdAt: p.createdAt,
        owner: p.ownerId
          ? {
              // 655 (point 5) — page publique : prénom + initiale, jamais le nom de famille.
              name: require('../utils/publicName2809').publicNameFields(p.ownerId).name,
              avatar:
                (p.ownerId.avatar && p.ownerId.avatar.url) || p.ownerId.avatar || '',
            }
          : null,
      })),
    });
  } catch (error) {
    logger.error('Fetch public request posts error', error);
    res.status(500).json({ error: 'Unable to fetch requests.' });
  }
};

/**
 * 663 (PAM, 12/12/2026 — ordre de Daniel : rayon 250 km) — la limite de candidature en vigueur, jointe aux deux
 * listes de demandes d'un prestataire (accueil et PawMap). Coupe-circuit : APPLY_KM_IN_LISTS_663=off (champ absent,
 * l'app retombe sur son repli de 250 km).
 */
const applyMaxKmField663 = () => {
  try {
    if (String(process.env.APPLY_KM_IN_LISTS_663 || '').trim().toLowerCase() === 'off') return {};
    return { applyMaxKm: require('../utils/applicationDistance1610').maxKm() };
  } catch (_) { return {}; }
};

const getRequestPosts = async (req, res) => {
  try {
    // 655 — fiche de l'animal : le propriétaire lit ses textes intacts, les autres nettoyés (utils/petCard655).
    const isOwn655 = await require('../utils/petCard655').ownerReaderFn655(req);
    const { ownerId } = req.query;
    // hidden=true means an admin has banned/hidden the post — never surface
    // those on normal user feeds (admin has its own endpoint for that).
    // v23.1.288 — exclure les annonces 'closed' (service terminé) des feeds.
    // status est absent sur les anciennes annonces → toujours affichées ; seules
    // celles fermées par completeBooking sont masquées.
    const filter = { postType: 'request', hidden: { $ne: true }, status: { $ne: 'closed' } };
    // 2712 — jamais une demande retirée des listes pour silence du propriétaire (services/stillLooking2712) :
    // filtre posé pour un gardien ou un promeneur ; le propriétaire, lui, voit toujours toutes les siennes.
    if (!req.user || req.user.role === 'sitter' || req.user.role === 'walker') Object.assign(filter, require('../services/stillLooking2712').feedFilter());
    if (ownerId) {
      filter.ownerId = ownerId;
      // 11/11/2026 (BOB, ordre de Daniel) — un gardien ou un promeneur qui regarde les annonces d'UN
      // propriétaire (sa fiche) ne voit plus celles qui sont réservées ou dont le début est passé.
      // Le propriétaire, lui, voit toujours toutes les siennes.
      if (req.user && (req.user.role === 'sitter' || req.user.role === 'walker')
        && require('../utils/openRequest1111').enabled()) {
        Object.assign(filter, openRequestFilter());
      }
    } else {
      // 16/10/2026 (ADA, demande de Daniel : « vérifier qu'elle s'efface bien
      // une fois exécutée, finie ou délai passé ») — mesuré en production : une
      // demande dont la date était passée restait dans le feed des prestataires
      // jusqu'à sa suppression (48 h après la fin, postCleanupScheduler), et une
      // demande déjà réservée (validée/payée) y restait jusqu'au « terminé ».
      // Désormais le feed ne montre que les demandes encore ouvertes : fin de
      // prestation à venir (endDate, sinon startDate, sinon sans date) et aucune
      // réservation en cours. La PawMap (getNearbyRequestPosts) excluait déjà les
      // réservées. L'admin et « mes annonces » (ownerId) voient toujours tout.
      Object.assign(filter, openRequestFilter());
    }

    // Sprint 5 step 2 — filter requests by sitter's service preferences.
    // v530 — on capture aussi la position ENREGISTRÉE du prestataire pour le
    // plafond géographique appliqué plus bas (500 km).
    let viewerCoords = null; // [lng, lat]
    let viewerCity640 = ''; // 640 — ville du prestataire (annonces sans coordonnées)
    let viewerChosenKm2112 = null; // 21/12 — distance choisie dans le profil (utils/ownAlertRadius2012)
    const captureViewerCoords = (doc) => {
      try {
        const vc640 = String(doc?.location?.city || doc?.city || '').trim();
        if (vc640) viewerCity640 = vc640;
      } catch (_) { /* pas de ville → pas de comparaison par ville */ }
      const c = doc?.location?.coordinates;
      if (
        Array.isArray(c) && c.length === 2 &&
        Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1])) &&
        !(Number(c[0]) === 0 && Number(c[1]) === 0)
      ) {
        viewerCoords = [Number(c[0]), Number(c[1])];
      }
    };
    if (req.user?.role === 'sitter') {
      const viewer = await Sitter.findById(req.user.id).select('canServiceAtOwner canServiceAtSitter location city email coverageRadiusKm coverageRadiusSetAt').lean();
      captureViewerCoords(viewer);
      viewerChosenKm2112 = await require('../utils/ownAlertRadius2012').chosenRadiusForPerson(viewer, 'sitter');
      if (viewer) {
        const allowed = [];
        if (viewer.canServiceAtOwner) allowed.push('at_owner');
        if (viewer.canServiceAtSitter) allowed.push('at_sitter');
        // v451 — Daniel : « sur le web, sitter/walker ne voient pas les
        // annonces ». RACINE : quand le sitter n'a PAS configuré
        // canServiceAtOwner/canServiceAtSitter (tous deux faux/undefined), on
        // renvoyait une liste VIDE → aucune annonce. On traite désormais
        // « non configuré » comme « accepte les deux » (on n'applique le filtre
        // de lieu QUE si le sitter a explicitement choisi au moins un côté).
        if (allowed.length > 0) {
          allowed.push('both');
          filter.serviceLocation = { $in: allowed };
        }
      }
      // Session avril 2026 — walking requests are walker-exclusive. Any
      // post whose serviceTypes array contains 'dog_walking' is removed
      // from the sitter's feed so walkers get first dibs on walks. Mongo
      // $nin against an array field excludes docs where the array
      // intersects the provided list.
      filter.serviceTypes = { $nin: ['dog_walking'] };
    }

    // Session avril 2026 — walkers only see posts that request a walk.
    if (req.user?.role === 'walker') {
      filter.serviceTypes = 'dog_walking';
      // v530 — position enregistrée du walker pour le plafond géographique.
      try {
        const Walker = require('../models/Walker');
        const w2112 = await Walker.findById(req.user.id).select('location city email coverageRadiusKm coverageRadiusSetAt').lean();
        captureViewerCoords(w2112);
        viewerChosenKm2112 = await require('../utils/ownAlertRadius2012').chosenRadiusForPerson(w2112, 'walker');
      } catch (_) { /* pas de coords → pas de plafond */ }
    }

    const posts = await Post.find(filter).sort({ createdAt: -1 }).populate('ownerId');
    let visiblePosts = posts.filter((post) => !!post.ownerId);
    // v573 — pas ses propres annonces quand on regarde en gardien/promeneur.
    visiblePosts = await hideOwnPostsForProviders(req, visiblePosts);

    // v530 — Daniel : « des gens des USA voient mon annonce d'Espagne, des
    // gens de France m'écrivent alors que je suis en Espagne ». Ce feed
    // n'avait AUCUN filtre géographique serveur : chaque annonce partait chez
    // tous les prestataires du monde (l'app ne filtrait que localement, et
    // plus du tout au-delà du slider). Plafond dur : 500 km entre l'annonce
    // et la position enregistrée du prestataire. Fail-open : annonce sans
    // coordonnées ou prestataire sans position → on garde (vieux comptes).
    // Ne s'applique pas quand on liste les annonces d'UN owner précis.
    // 21/12 (Daniel) — la liste suit la distance que le gardien / promeneur a CHOISIE dans son profil (comme ses
    // alertes) ; sans choix de sa part : 500 km comme avant.
    const MAX_FEED_DISTANCE_KM = viewerChosenKm2112 != null ? Math.min(500, viewerChosenKm2112) : 500;
    if (viewerCoords && !ownerId) {
      const toRadKm = (x) => (x * Math.PI) / 180;
      const distKm = (lat1, lng1, lat2, lng2) => {
        const dLat = toRadKm(lat2 - lat1);
        const dLng = toRadKm(lng2 - lng1);
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRadKm(lat1)) * Math.cos(toRadKm(lat2)) * Math.sin(dLng / 2) ** 2;
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      };
      // 640 (10/11/2026) — Daniel, en Espagne, voyait une demande de São Paulo :
      // elle n'avait aucune position enregistrée et le « fail-open » ci-dessus
      // la gardait partout dans le monde. Une annonce sans coordonnées est
      // désormais masquée UNIQUEMENT quand sa ville a été trouvée à plus de
      // 500 km du prestataire (utils/feedNoCoords640). Dans le doute (ville
      // non trouvée, géocodeur en panne ou lent, annonce sans ville) : gardée,
      // comme avant. Coupe-circuit : FEED_NO_COORDS_STRICT=off.
      let hideNoCoords640 = new Set();
      try {
        hideNoCoords640 = await require('../utils/feedNoCoords640').noCoordsPostsToHide640(
          visiblePosts,
          { viewerCoords, viewerCity: viewerCity640, maxKm: MAX_FEED_DISTANCE_KM },
        );
      } catch (_) { hideNoCoords640 = new Set(); }
      visiblePosts = visiblePosts.filter((post) => {
        // 655 — plafond jugé sur le point AFFICHÉ de la demande (jamais un oracle du domicile).
        const shown655 = require('../utils/postPrivacy655').shownPointOf(post.location, String(post._id));
        const plat = shown655 ? shown655.lat : Number(post.location?.lat);
        const plng = shown655 ? shown655.lng : Number(post.location?.lng);
        if (!Number.isFinite(plat) || !Number.isFinite(plng) || (plat === 0 && plng === 0)) {
          return !hideNoCoords640.has(post);
        }
        return distKm(viewerCoords[1], viewerCoords[0], plat, plng) <= MAX_FEED_DISTANCE_KM;
      });
    }

    // v23.1 part 120 — Daniel : "jai fais une annonce acheter un boost
    // owner et y saafiche nulpar". Bug : l'enrichissement isOwnerBoosted /
    // tri boosted-first n'avait été ajouté qu'à listPosts (v116), pas à
    // getRequestPosts qui est l'endpoint utilisé par le feed walker/sitter.
    // Maintenant ce endpoint annote et trie aussi.
    const now = new Date();

    // Enhanced posts with pet information
    // 655 — demandes dont ce lecteur reçoit la position exacte (les siennes, ou réservation payée).
    const exact655 = await require('../utils/postPrivacy655').exactPostIdsForReq(req, visiblePosts);
    // 06/12 (Daniel, ZOE, PAM) — lecteur gardien / promeneur : `distanceKm655` = distance PUBLIQUE entre la demande
    // et SON profil (utils/pairDistance655), la même que le propriétaire lit sur sa carte de candidat.
    const rd655 = await require('../utils/pairDistance655').readerDistanceFn(req);
    // 655e (BOB) — UNE lecture des animaux pour toute la liste (avant : resolvePostPets, une lecture par demande).
    const petsByPost655e = await require('../utils/petCard655').petsForPosts655(visiblePosts);
    const enhancedPosts = await Promise.all(
      visiblePosts.map(async (post) => {
        const sanitizedPost = sanitizePost(post, { exact: exact655.has(String(post._id)), self: exact655.self.has(String(post._id)), staff: exact655.staff === true });
        if (rd655) sanitizedPost.distanceKm655 = rd655(post);

        // Get owner information
        const owner = post.ownerId;
        // 655 (point 5) — e-mail et nom complet pour le propriétaire LUI-MÊME seulement ; tiers : prénom + initiale,
        // e-mail vide (chaîne présente : l'app 654 PostOwner la lit).
        const ownerData = require('../utils/postPrivacy655').ownerCard655(owner, exact655.self.has(String(post._id)));

        // v23.1 part 120 — owner Boost annotation (boostExpiry/Tier).
        // v23.1.176 — Daniel : ruban URGENT s'affiche aussi pour le map_boost
        // (PawSpot Gold/Silver/Platinum), pas seulement le boost annonce.
        // v23.1.179 — Daniel : "toujour le meme bug de boost naparait pa".
        // On ajoute aussi le check UserSubscription active (PawFollow/PawPass)
        // pour que les comptes premium voient leurs annonces avec le ruban.
        const ownerBoostExpiry = owner?.boostExpiry || null;
        const ownerBoostTier = owner?.boostTier || null;
        const ownerMapBoostExpiry = owner?.mapBoostExpiry || null;
        const ownerMapBoostTier = owner?.mapBoostTier || null;
        const isBoostActive =
          ownerBoostExpiry && new Date(ownerBoostExpiry) > now;
        const isMapBoostActive =
          ownerMapBoostExpiry && new Date(ownerMapBoostExpiry) > now;
        let isSubscriptionActive = false;
        try {
          if (owner?._id) {
            const UserSubscription = require('../models/UserSubscription');
            // 657 — un propriétaire qui a plusieurs demandes dans la liste : son abonnement n'est lu qu'une fois
            // par requête (mesuré au banc : une lecture par DEMANDE). Même lecture, même réponse.
            const sub = await require('../utils/requestMemo657').memo657(`ownerSubActive:${String(owner._id)}`, () => UserSubscription.findOne({
              userId: owner._id,
              userModel: 'Owner',
              status: 'active',
            }).select('currentPeriodEnd').lean());
            isSubscriptionActive = Boolean(
              sub &&
              sub.currentPeriodEnd &&
              new Date(sub.currentPeriodEnd) > now,
            );
          }
        } catch (_) {/* defensive */}
        const isOwnerBoosted = Boolean(
          isBoostActive || isMapBoostActive || isSubscriptionActive,
        );
        const effectiveBoostTier = isBoostActive
          ? ownerBoostTier
          : isMapBoostActive
            ? ownerMapBoostTier
            : isSubscriptionActive
              ? 'subscription'
              : null;

        // v435 — uniquement les animaux SÉLECTIONNÉS pour ce post (fallback
        // legacy = tous les animaux de l'owner si petIds absent). Cf resolvePostPets.
        const pets = petsByPost655e.get(String(post._id)) || [];
        const petsData = pets.map((pet) => ({
          id: pet._id.toString(),
          petName: pet.petName || '',
          avatar: pet.avatar?.url || '',
          photos: Array.isArray(pet.photos)
            ? pet.photos.map((photo) => ({
                url: photo.url || '',
                publicId: photo.publicId || '',
                uploadedAt: photo.uploadedAt || null,
              }))
            : [],
          // v420 — type + caractère de l'animal pour le détail d'annonce (maquette Daniel C).
          category: pet.category || '',
          characterTraits: Array.isArray(pet.characterTraits)
            ? pet.characterTraits
            : [],
          // v429 — race + bio pour la carte "Caractère des animaux" (maquette 221).
          breed: pet.breed || '',
          // 655 — texte libre : intact pour le propriétaire, nettoyé (téléphones, e-mails, adresses…) pour les autres.
          bio: isOwn655(owner) ? (pet.bio || '') : require('../utils/petCard655').cleanPetText655(pet.bio),
          // v449 — Daniel : poids/taille manquaient quand walker/sitter ouvrent
          // la fiche animal depuis l'annonce (affichait N/D + « 0m »). Ajoutés
          // (comme getPetById) → synchro avec le profil/inscription.
          weight: pet.weight || '',
          height: pet.height || '',
          // v442 — âge + sexe pour la bande animaux du détail d'annonce
          // prestataire (« 4 ans », chip « Mâle »). gender enum male/female/null.
          age: resolvePetAgeYears(pet),
          sex: pet.gender || '',
          // v440 — compatibilité + statut vaccins + stérilisé/pucé pour
          // afficher ces infos sur l'annonce / le profil public de l'animal.
          compatibilities: {
            withDogs: pet.compatibilities?.withDogs || '',
            withCats: pet.compatibilities?.withCats || '',
            withChildren: pet.compatibilities?.withChildren || '',
            withNac: pet.compatibilities?.withNac || '',
          },
          vaccinationStatus: pet.vaccinationStatus || '',
          sterilized: pet.sterilized === true,
          microchipped: pet.microchipped === true,
          // 655 (06/12, « l'animal est essentiel dans l'annonce ») — fiche complète, AJOUTS seulement (utils/petCard655).
          ...require('../utils/petCard655').petCardExtras655(pet, { owner: isOwn655(owner) }),
        }));

        return {
          ...sanitizedPost,
          owner: ownerData,
          pets: petsData,
          // v23.1 part 120 — surface boost flags pour ruban URGENT côté front.
          // v23.1.176 — applique aussi mapBoost.
          isOwnerBoosted: isOwnerBoosted,
          ownerBoostTier: effectiveBoostTier,
          ownerBoostExpiry: isBoostActive
            ? ownerBoostExpiry
            : isMapBoostActive
              ? ownerMapBoostExpiry
              : null,
        };
      })
    );

    // v23.1 part 120 — tri boosted-first puis createdAt desc.
    const tierRank = { platinum: 4, gold: 3, silver: 2, bronze: 1 };
    enhancedPosts.sort((a, b) => {
      const ra = a.isOwnerBoosted ? (tierRank[a.ownerBoostTier] || 1) : 0;
      const rb = b.isOwnerBoosted ? (tierRank[b.ownerBoostTier] || 1) : 0;
      if (ra !== rb) return rb - ra;
      const da = new Date(a.createdAt || 0).getTime();
      const db = new Date(b.createdAt || 0).getTime();
      return db - da;
    });

    res.json({
      posts: enhancedPosts,
      count: enhancedPosts.length,
      ...(viewerChosenKm2112 != null ? { feedRadiusKm: viewerChosenKm2112 } : {}), // 21/12 — distance choisie (affichage)
      // 663 (PAM) — limite de candidature en vigueur (APPLY_MAX_KM, 250 km par défaut ; 0 = pas de limite) : l'app
      // la lit ici au lieu de garder un chiffre en dur. Absente si APPLY_KM_IN_LISTS_663=off.
      ...applyMaxKmField663(),
    });
  } catch (error) {
    logger.error('Fetch request posts error', error);
    res.status(500).json({ error: 'Unable to fetch request posts. Please try again later.' });
  }
};

/**
 * GET /posts/requests/nearby — returns owner reservation requests within a
 * given radius of a geographic point. Used by sitter/walker PawMap layer.
 *
 * Query params:
 *   lat          required  Latitude of the viewer (e.g. the sitter).
 *   lng          required  Longitude of the viewer.
 *   maxDistance  optional  Search radius in kilometers (default 25).
 *
 * Posts are filtered by the same sitter service-preference logic as
 * getRequestPosts so sitters only see requests they can fulfill. Distance is
 * computed with the haversine formula in JS because `Post.location` is a
 * plain { city, lat, lng } object (no 2dsphere index). Good enough for MVP;
 * migrate to a geo index when the dataset grows.
 */
const getNearbyRequestPosts = async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    // v585 (lot D) — règle UNIQUE du rayon (utils/searchRadius) : plafond
    // 500 km comme les curseurs (avant : 200), défaut 25 km.
    const maxDistanceKm = parseRadiusKm(req.query, { defaultKm: 25 });

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res
        .status(400)
        .json({ error: 'Valid lat and lng query params are required.' });
    }

    // v23.1.288 — exclure les annonces 'closed' (service terminé) des feeds.
    // status est absent sur les anciennes annonces → toujours affichées ; seules
    // celles fermées par completeBooking sont masquées.
    const filter = { postType: 'request', hidden: { $ne: true }, status: { $ne: 'closed' }, ...require('../services/stillLooking2712').feedFilter() }; // 2712 — jamais une demande retirée des listes pour silence du propriétaire (services/stillLooking2712)
    // v591 — audit du 26/09 : une annonce déjà réservée restait proposée comme
    // libre sur la PawMap (l'accueil, lui, affiche le badge « réservé »).
    filter['reservedBy.bookingId'] = { $in: [null] };
    // 11/11/2026 (BOB, ordre de Daniel) — la PawMap n'avait AUCUN filtre de date : une demande passée y
    // restait jusqu'à son effacement. Même règle que le feed (jour de début passé = plus proposée).
    if (require('../utils/openRequest1111').enabled()) {
      filter.$or = require('../utils/openRequest1111').dateOpenOr(new Date());
    }

    // Sitter service-preference filter (mirrors getRequestPosts).
    if (req.user?.role === 'sitter') {
      const viewer = await Sitter.findById(req.user.id)
        .select('canServiceAtOwner canServiceAtSitter')
        .lean();
      if (viewer) {
        const allowed = [];
        if (viewer.canServiceAtOwner) allowed.push('at_owner');
        if (viewer.canServiceAtSitter) allowed.push('at_sitter');
        // v451 — non configuré = « accepte les deux » (avant : liste vide).
        if (allowed.length > 0) {
          allowed.push('both');
          filter.serviceLocation = { $in: allowed };
        }
      }
      // Walking requests are walker-exclusive — hide them from sitter map.
      filter.serviceTypes = { $nin: ['dog_walking'] };
    }

    // Walkers on the PawMap only see walking requests.
    if (req.user?.role === 'walker') {
      filter.serviceTypes = 'dog_walking';
    }

    // v23.1 part 220 — Daniel : "sitter ne voit pas publication dans la
    // meme ville". Cause : Owner creait des posts avec juste city='Pego'
    // sans lat/lng → filter location.lat:{$ne:null} les ratait
    // silencieusement.
    // Fix : on ne filtre PLUS sur lat/lng au niveau Mongo. On laisse tout
    // passer et on filtre/match en JS plus bas en utilisant fallback
    // city-match si pas de coordonnees valides. Le viewer reçoit ainsi
    // tous les posts pertinents (haversine OU meme ville).
    const found1912 = await Post.find(filter)
      .sort({ createdAt: -1 })
      .populate('ownerId')
      .lean();
    const raw = require('../utils/robot1912').hideFromReal(found1912, req.user && req.user.id, (p) => p.ownerId);

    // Haversine great-circle distance in kilometers.
    const haversine = searchRadius.haversineKm; // v585 — un seul haversine

    // v23.1 part 220 — fallback city-match si pas de coordonnees valides.
    // Recupere la city du viewer pour le match string.
    let viewerCity = '';
    try {
      const ModelByRole = {
        owner: require('../models/Owner'),
        sitter: require('../models/Sitter'),
        walker: require('../models/Walker'),
      };
      const VM = ModelByRole[req.user?.role];
      if (VM) {
        const me = await VM.findById(req.user?.id)
          .select('city location.city')
          .lean();
        // 04/10 (ZOE) — noms ramenés à la ville locale (« Parigi » = « Paris »).
        viewerCity = String(
          require('../utils/canonicalCity0410').canonicalCityName(String(me?.location?.city || me?.city || '')) || '',
        ).trim().toLowerCase();
      }
    } catch (_) {/* ignore */}

    const withDistance = raw
      .filter((p) => p.ownerId)
      .map((p) => {
        const hasCoords =
          p.location &&
          Number.isFinite(p.location.lat) &&
          Number.isFinite(p.location.lng);
        // 655 — rayon, tri et distance sur le point AFFICHÉ (flouté, graine = id de la demande),
        // jamais sur le domicile : sinon trois sondages suffisent à le retrouver.
        const shown655 = hasCoords
          ? require('../utils/postPrivacy655').shownPointOf(p.location, String(p._id))
          : null;
        const distanceKm = shown655
          ? haversine(lat, lng, shown655.lat, shown655.lng)
          : null;
        const postCity = String(
          require('../utils/canonicalCity0410').canonicalCityName(
            String(p.location?.city || ''),
            hasCoords ? { lat: p.location.lat, lng: p.location.lng } : null,
          ) || '',
        ).trim().toLowerCase();
        // v23.1 part 227 — match city plus tolerant : substring soit
        // dans un sens soit dans l'autre (ex : "Pego" matches "Pego
        // (Alicante)" ou inversement). Daniel : "publication dans la
        // meme ville ne s'affiche pas".
        const sameCity =
          viewerCity && postCity &&
          (viewerCity === postCity ||
            postCity.includes(viewerCity) ||
            viewerCity.includes(postCity));
        const isNearby =
          (distanceKm !== null && searchRadius.withinRadiusKm(distanceKm, maxDistanceKm)) || sameCity;
        return { post: p, distanceKm: distanceKm ?? 0, isNearby };
      })
      .filter((x) => x.isNearby)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    // 655 (PAM au simulateur) — une demande à 12 698 km était listée puis refusée à la candidature (TOO_FAR).
    // Même règle et même calcul que le refus (utils/applicationDistance1610.checkApplicantDistance : position EXACTE
    // de la demande ↔ position de profil du prestataire, limite APPLY_MAX_KM) : on ne propose jamais une demande
    // qu'on refusera. Sans position d'un côté, le refus laisse passer : la liste aussi.
    let applicable655 = withDistance;
    if (req.user && (req.user.role === 'sitter' || req.user.role === 'walker')) {
      try {
        const dist655 = require('../utils/applicationDistance1610');
        if (dist655.maxKm() > 0) {
          const PM = req.user.role === 'sitter' ? Sitter : Walker;
          const meProv = await PM.findById(req.user.id).select('location').lean();
          if (meProv && dist655.profileCoords(meProv)) {
            const checks = await Promise.all(withDistance.map((x) => dist655
              .checkApplicantDistance({ post: x.post, provider: meProv })
              .catch(() => ({ ok: true }))));
            applicable655 = withDistance.filter((_, i) => checks[i].ok);
          }
        }
      } catch (e) {
        logger.warn(`[posts/requests/nearby] limite de candidature non appliquée : ${e?.message || e}`);
      }
    }

    // 06/12 (Daniel, ZOE, PAM) — `distanceKm655` (distance PUBLIQUE demande ↔ mon profil) ; `distanceKm` (centre de
    // la recherche) ne change pas.
    const rd655 = await require('../utils/pairDistance655').readerDistanceFn(req);
    const staff655e = await require('../utils/postText655e').isStaffReader655e(req); // 655e — staff : texte intact
    // 655 (06/12, « l'animal est essentiel dans l'annonce ») — fiche des animaux : UNE lecture groupée pour toute la
    // liste (jamais une par demande). Ses propres demandes ne sont jamais ici → textes libres nettoyés.
    const petCard655 = require('../utils/petCard655');
    const pets655 = petCard655.enabled()
      ? await petCard655.petsForPosts655(applicable655.slice(0, 200).map((x) => x.post)).catch(() => null)
      : null;
    const posts = applicable655.slice(0, 200).map(({ post, distanceKm }) => ({ // hard cap for the map payload
      ...(rd655 ? { distanceKm655: rd655(post) } : {}),
      ...(pets655 ? (() => {
        const list655 = pets655.get(String(post._id)) || [];
        return { pets: list655.map((pet) => petCard655.petEntry655(pet, { owner: false })), ...petCard655.animalSummary655(post, list655) };
      })() : {}),
      id: post._id.toString(),
      ownerId: post.ownerId?._id?.toString() || '',
      // 655 (point 5) — prénom + initiale (ses propres demandes ne sont jamais dans cette liste).
      ownerName: post.ownerId ? require('../utils/publicName2809').publicNameFields(post.ownerId).name : '',
      ownerAvatar: post.ownerId?.avatar?.url || '',
      // v469 — censure NON-DESTRUCTIVE à la lecture (cet endpoint sérialise à la
      // main sans passer par sanitizePost).
      body: staff655e ? require('../services/textModerationService').moderateText(post.body || '').clean
        // 655e — texte libre nettoyé (téléphone, e-mail, lien, pseudo, adresse) : ses propres demandes ne sont
        // jamais dans cette liste, le lecteur n'est donc jamais le propriétaire.
        : require('../utils/postText655e').cleanText655e(require('../services/textModerationService').moderateText(post.body || '').clean),
      serviceTypes: post.serviceTypes || [],
      serviceLocation: post.serviceLocation || '',
      placeChosen667: post.placeChosen667 === true, // 667 — lieu vraiment choisi (sinon l'app écrit « à voir ensemble »)
      // 655 (06/12, BOB) — point de rendez-vous (texte libre, souvent l'adresse) : position toujours floutée ici,
      // donc jamais le texte (champ présent, vide). Le texte n'est rendu qu'aux lecteurs « exact » de la demande
      // (propriétaire, prestataire dont la réservation liée est payée) par GET /posts/by-id/:id, et au prestataire dans
      // sa candidature et sa réservation (copie serviceLocation587), où il reste masqué avant paiement (meetingPoint655).
      ...(require('../utils/meetingPoint655').enabled()
        ? { meetingPoint: '', meetingPointHidden655: !!String(post.meetingPoint || '').trim() }
        : { meetingPoint: post.meetingPoint || '' }),
      startDate: post.startDate,
      endDate: post.endDate,
      // 620 — mode de dates (exact | approx | tbd) et visites par jour.
      dateMode: require('../utils/pricingEngine620').effectiveDateMode(post),
      visitsPerDay: post.visitsPerDay || null,
      ...publicExtras(post), // 1011 — heures, sans voiture
      // v575 — audit P1-7 : durée de promenade voulue par le propriétaire.
      walkDurationMinutes:
        typeof post.walkDurationMinutes === 'number' ? post.walkDurationMinutes : null,
      // v584 (lot C, légende du 23/09) — bulle orange sur la PawMap : la
      // position d'une demande est APPROXIMATIVE (~1 km), jamais l'adresse
      // exacte du propriétaire (même floutage que la couche monde).
      location: (() => {
        const lat = Number(post.location && post.location.lat);
        const lng = Number(post.location && post.location.lng);
        if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
          const [bLng, bLat] = blurLngLat(lat, lng, String(post._id));
          return { city: (post.location && post.location.city) || '', lat: bLat, lng: bLng, approx: true, approxKm: WORLD_APPROX_KM };
        }
        // 655 — sans point valide, jamais la valeur brute (ex. 0 / chaîne) : ville seule.
        return { city: (post.location && post.location.city) || '', lat: null, lng: null };
      })(),
      // v584 — « Proposer mes services » en un appui depuis la carte : une
      // candidature porte un animal ; on renvoie les ids de l'annonce.
      petIds: Array.isArray(post.petIds) && post.petIds.length
        ? post.petIds.map((p) => String(p && p._id ? p._id : p))
        : (post.petId ? [String(post.petId)] : []),
      // v587 — budget saisi par le propriétaire (0 / '' sans budget).
      ...publicBudget(post, post.ownerId && post.ownerId.currency),
      // 655 — distance vers le point affiché (±1 km de la vraie), au dixième de km.
      distanceKm: Number(distanceKm.toFixed(1)),
      createdAt: post.createdAt,
    }));

    // v573 — jamais ses propres annonces dans « demandes près de moi ».
    const selfIdsNearby = await selfIdSet(req);
    const visible = posts.filter((p) => !selfIdsNearby.has(String(p.ownerId)));
    // 663 (PAM) — `applyMaxKm` : limite de candidature en vigueur, lue par l'app (plus de « 100 » en dur).
    res.json({ posts: visible, count: visible.length, radiusKm: maxDistanceKm, ...applyMaxKmField663() });
  } catch (error) {
    logger.error('[posts/requests/nearby] Error', error);
    res.status(500).json({ error: 'Unable to fetch nearby requests.' });
  }
};

const toggleLike = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get user info from authenticated token
    const userId = req.user?.id;
    const role = req.user?.role;

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (!role) {
      return res.status(401).json({ error: 'User role not found in token.' });
    }

    const normalizedRole = String(role).toLowerCase();
    // v18.8 — walker peut désormais liker. Avant v18.8, le endpoint
    // renvoyait 400 "Invalid role" pour role='walker' ce qui faisait
    // sortir "Impossible d'aimer la publication" côté app.
    if (!['owner', 'sitter', 'walker'].includes(normalizedRole)) {
      return res.status(400).json({ error: 'Invalid role. Expected "owner", "sitter" or "walker".' });
    }

    const Model = normalizedRole === 'owner'
      ? Owner
      : normalizedRole === 'walker'
        ? Walker
        : Sitter;
    const userExists = await Model.exists({ _id: userId });
    if (!userExists) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    // 2712 — publication masquée : elle n'existe pas pour un tiers (même réponse que GET /posts/by-id/:id).
    if (hiddenForActor2712(post, req)) {
      return res.status(404).json({ error: 'Post is no longer available.' });
    }

    // Check if sitter/walker is blocked by owner.
    const ownerIdStored = post.ownerId ? post.ownerId.toString() : null;
    if ((normalizedRole === 'sitter' || normalizedRole === 'walker') &&
        ownerIdStored) {
      const isBlocked = await isOwnerSitterInteractionBlocked(ownerIdStored, userId);
      if (isBlocked) {
        return res.status(403).json({ error: 'You cannot interact with this owner.' });
      }
    }

    // Toggle like: if already liked, remove it (dislike); otherwise add it (like)
    const existingIndex = post.likes.findIndex(
      (like) => like.userId.toString() === userId.toString()
    );

    const userRoleLabel = normalizedRole === 'owner'
      ? 'Owner'
      : normalizedRole === 'walker'
        ? 'Walker'
        : 'Sitter';
    let action = 'disliked';
    if (existingIndex >= 0) {
      post.likes.splice(existingIndex, 1);
    } else {
      post.likes.push({
        userId,
        userRole: userRoleLabel,
      });
      action = 'liked';
    }

    await post.save();
    await post.populate('ownerId');
    if (!post.ownerId && ownerIdStored) {
      post.ownerId = ownerIdStored;
    }

    if (action === 'liked') {
      const recipientOwnerId =
        post.ownerId && typeof post.ownerId === 'object' && post.ownerId._id
          ? post.ownerId._id.toString()
          : ownerIdStored;

      // Never notify the actor about their own post interaction
      if (recipientOwnerId && recipientOwnerId !== userId.toString()) {
        await createNotificationSafe({
          recipientRole: 'owner',
          recipientId: recipientOwnerId,
          actorRole: normalizedRole,
          actorId: userId,
          type: 'post_like',
          title: 'New like',
          body: normalizedRole === 'owner' ? 'An owner liked your post.' : 'A sitter liked your post.',
          data: {
            postId: post._id.toString(),
          },
        });
      }
    }

    res.json({ 
      post: sanitizePost(post, await require('../utils/postPrivacy655').privacyOptsForReq(req, post)),
      action: action,
      message: action === 'liked' ? 'Post liked successfully' : 'Post disliked successfully'
    });
  } catch (error) {
    logger.error('Toggle like error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid post id.' });
    }
    res.status(500).json({ error: 'Unable to update like. Please try again later.' });
  }
};

const addComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { body } = req.body || {};
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (!userRole || !['owner', 'sitter', 'walker'].includes(userRole.toLowerCase())) {
      return res.status(400).json({ error: 'Invalid user role. Expected "owner", "sitter" or "walker".' });
    }

    if (!body) {
      return res.status(400).json({ error: 'Comment body is required.' });
    }

    const trimmedBody = String(body).trim();
    if (!trimmedBody) {
      return res.status(400).json({ error: 'Comment body cannot be empty.' });
    }

    const normalizedRole = userRole.toLowerCase();
    const Model = normalizedRole === 'owner'
      ? Owner
      : (normalizedRole === 'walker' ? Walker : Sitter);
    const author = await Model.findById(userId);
    if (!author) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    // 2712 — publication masquée : elle n'existe pas pour un tiers (même réponse que GET /posts/by-id/:id).
    if (hiddenForActor2712(post, req)) {
      return res.status(404).json({ error: 'Post is no longer available.' });
    }

    const ownerIdStored = post.ownerId ? post.ownerId.toString() : null;
    if (normalizedRole === 'sitter' && ownerIdStored) {
      const isBlocked = await isOwnerSitterInteractionBlocked(ownerIdStored, userId);
      if (isBlocked) {
        return res.status(403).json({ error: 'You cannot interact with this owner.' });
      }
    }

    post.comments.push({
      userId,
      userRole: normalizedRole === 'owner'
        ? 'Owner'
        : (normalizedRole === 'walker' ? 'Walker' : 'Sitter'),
      authorName: author.name || '',
      authorAvatar: { url: author.avatar?.url || '' },
      body: trimmedBody,
    });

    await post.save();
    await post.populate('ownerId');
    if (!post.ownerId && ownerIdStored) {
      post.ownerId = ownerIdStored;
    }

    const recipientOwnerId =
      post.ownerId && typeof post.ownerId === 'object' && post.ownerId._id
        ? post.ownerId._id.toString()
        : ownerIdStored;

    // Never notify the actor about their own post interaction
    if (recipientOwnerId && recipientOwnerId !== userId.toString()) {
      await createNotificationSafe({
        recipientRole: 'owner',
        recipientId: recipientOwnerId,
        actorRole: normalizedRole,
        actorId: userId,
        type: 'post_comment',
        title: 'New comment',
        body: trimmedBody,
        data: {
          postId: post._id.toString(),
        },
      });
    }

    res.status(201).json({ 
      message: 'Comment added successfully.',
      post: sanitizePost(post, await require('../utils/postPrivacy655').privacyOptsForReq(req, post)) 
    });
  } catch (error) {
    logger.error('Add comment error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid post id.' });
    }
    res.status(500).json({ error: 'Unable to add comment. Please try again later.' });
  }
};

const deleteComment = async (req, res) => {
  try {
    const { id, commentId } = req.params;
    // v23.1 part 127 — Phase 3 audit P3-28 : auth ajoutée au router. Le
    // userId vient du JWT (req.user.id), plus du body. L'utilisateur ne
    // peut supprimer QUE son propre commentaire OU un commentaire sur
    // un post dont il est owner.
    const callerId = req.user?.id;
    if (!callerId) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (!commentId) {
      return res.status(400).json({ error: 'commentId is required.' });
    }

    const post = await Post.findById(id).populate('ownerId');
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    // 2712 — publication masquée : elle n'existe pas pour un tiers (la réponse de cette route porte la publication).
    if (hiddenForActor2712(post, req)) {
      return res.status(404).json({ error: 'Post is no longer available.' });
    }

    const commentIndex = post.comments.findIndex(
      (comment) => comment._id?.toString() === commentId
    );

    if (commentIndex === -1) {
      return res.status(404).json({ error: 'Comment not found.' });
    }

    const comment = post.comments[commentIndex];
    const isCommentAuthor = comment.userId?.toString() === callerId;
    const postOwnerId = post.ownerId?._id ? post.ownerId._id.toString() : post.ownerId?.toString();
    const isPostOwner = postOwnerId === callerId;
    if (!isCommentAuthor && !isPostOwner) {
      return res.status(403).json({
        error: 'You can only delete your own comments or comments on your own post.',
      });
    }

    post.comments.splice(commentIndex, 1);
    await post.save();
    await post.populate('ownerId');

    res.json({ post: sanitizePost(post, await require('../utils/postPrivacy655').privacyOptsForReq(req, post)) });
  } catch (error) {
    logger.error('Delete comment error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid id provided.' });
    }
    res.status(500).json({ error: 'Unable to delete comment. Please try again later.' });
  }
};

const deletePost = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user?.id;
    const userRole = req.user?.role;

    if (!ownerId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'owner') {
      return res.status(403).json({ error: 'Only owners can delete posts.' });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    if (post.ownerId.toString() !== ownerId.toString()) {
      return res.status(403).json({ error: 'You can only delete your own posts.' });
    }

    // 3110 (ADA, ordre de Daniel 31/10) — les candidatures de la demande sont ARCHIVÉES avant l'effacement
    // (archivedAt, jamais supprimées) : plus de « Nouvelle candidature » fantôme ni de compteur faux.
    let archivedApplications = 0;
    try {
      archivedApplications = await require('../utils/applicationsVisible3110').archiveApplicationsOfPost(post._id, 'post_deleted');
      if (archivedApplications) logger.info(`[deletePost] ${archivedApplications} candidature(s) archivée(s) pour la demande ${id}`);
    } catch (e) {
      logger.warn(`[deletePost] archivage des candidatures impossible (${e && e.message}) — suppression quand même`);
    }
    await Post.findByIdAndDelete(id);

    return res.json({
      message: 'Post deleted successfully.',
      postId: id,
      archivedApplications,
    });
  } catch (error) {
    logger.error('Delete post error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid post id.' });
    }
    return res.status(500).json({ error: 'Unable to delete post. Please try again later.' });
  }
};

const bufferToDataUri = (file) => `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;

const createPostWithMedia = async (req, res) => {
  try {
    const ownerId = req.user?.id;
    const userRole = req.user?.role;
    const { body, folder, startDate, endDate, serviceTypes, petId, petIds, location, notes, houseSittingVenue, serviceLocation, meetingPoint, postType: rawPostType, animalCount, animalTypes, walkDurationMinutes } = req.body || {};

    if (!ownerId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'owner') {
      return res.status(403).json({ error: 'Only owners can create posts.' });
    }

    // v402 — ADDITIF : le site web peut créer une ANNONCE (request) AVEC photos
    // en passant postType='request'. L'app n'envoie pas ce champ → reste 'media'
    // comme avant (zéro impact app). Une annonce request avec photos apparaît
    // dans le feed des demandes (getRequestPosts) ET porte ses images.
    // ⚠️ 22/09/2026 — LE TROU LE PLUS COÛTEUX DE L'ENTONNOIR.
    // L'app appelle /posts/with-media SANS postType quand le propriétaire
    // joint une photo de son animal à sa demande (le geste le plus naturel).
    // La demande était donc enregistrée en 'media' : invisible dans le feed
    // des gardiens (getRequestPosts filtre postType:'request'), absente de
    // « Mes annonces », et aucune notification envoyée. Le propriétaire
    // croyait avoir publié ; personne ne voyait rien.
    // On déduit donc le type : une publication qui porte des DATES de service
    // ou un type de service EST une demande de réservation ; une vraie photo
    // sociale n'a ni date ni service. Corrige toutes les apps déjà installées,
    // sans rebuild. Le site, lui, envoie déjà postType='request'.
    const resolvedPostType = resolveMediaPostType({
      rawPostType, startDate, endDate, serviceTypes, houseSittingVenue,
    });

    // v23.1 part 122 — même protection que createPost : bloque les
    // emails / téléphones dans le body.
    const _body = typeof body === 'string' ? body.trim() : '';
    if (_body) {
      const contactCheck = _detectContactInfo(_body);
      if (contactCheck.hasContact) {
        return res.status(400).json({
          error: 'Pour ta sécurité, les emails et numéros de téléphone sont interdits dans les annonces. Utilise le chat HoPetSit pour partager tes coordonnées.',
          code: 'CONTACT_INFO_FORBIDDEN',
          detected: contactCheck.types,
        });
      }
    }

    const owner = await Owner.findById(ownerId);
    if (!owner) {
      return res.status(404).json({ error: 'Owner not found.' });
    }

    // Check if files are provided
    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ error: 'At least one image or video file is required.' });
    }

    // Validate file types
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/x-msvideo'];
    
    const uploadFolder = folder || `petsinsta/posts/${ownerId}`;
    const uploadedImages = [];
    const uploadedVideos = [];

    // Process uploaded files
    const fieldToMediaType = {
      image: 'image',
      images: 'image',
      photo: 'image',
      photos: 'image',
      video: 'video',
      videos: 'video',
      file: 'image', // default fallback
      media: 'image', // default fallback
    };

    for (const [fieldName, files] of Object.entries(req.files)) {
      const detectedMediaType = fieldToMediaType[fieldName] || 'image';
      const resourceType = detectedMediaType === 'video' ? 'video' : 'image';

      for (const file of files) {
        // Validate file type
        if (!allowedMimeTypes.includes(file.mimetype)) {
          return res.status(400).json({ 
            error: `Invalid file type for ${file.originalname}. Only JPEG, PNG, WebP images and MP4, MOV, AVI videos are allowed.` 
          });
        }

        const dataUri = bufferToDataUri(file);
        const uploadResult = await uploadMedia({
          file: dataUri,
          folder: uploadFolder,
          resourceType,
        });

        // Session v3.3 — Google Vision Safe Search hook. No-op when
        // CONTENT_MODERATION_ENABLED is off; rejects adult/violence images
        // and cleans up the Cloudinary asset before we save the post.
        if (detectedMediaType === 'image') {
          const { rejectIfUnsafe } = require('../services/contentModerationService');
          try {
            await rejectIfUnsafe(uploadResult);
          } catch (modErr) {
            if (modErr.code === 'CONTENT_REJECTED') {
              return res.status(422).json({
                error: modErr.message,
                code: modErr.code,
                details: modErr.details,
              });
            }
            throw modErr;
          }
        }

        const mediaEntry = {
          url: uploadResult.url,
          publicId: uploadResult.publicId,
          uploadedAt: new Date(),
        };

        if (detectedMediaType === 'image') {
          uploadedImages.push(mediaEntry);
        } else if (detectedMediaType === 'video') {
          uploadedVideos.push(mediaEntry);
        }
      }
    }

    // Body is optional - use empty string if not provided
    // v469 — corps BRUT (censure à la lecture, cf sanitizePost).
    const trimmedBody = typeof body === 'string' ? body.trim() : '';

    const postPayload = {
      ownerId,
      body: trimmedBody,
      images: uploadedImages,
      videos: uploadedVideos,
      postType: resolvedPostType,
    };

    // 620 (ZOE, 24/10 — ordre de Daniel « dates à prévoir ») — dates + mode de dates +
    // visites/jour en un seul endroit (utils/pricingEngine620.resolveDates). Sans
    // `dateMode` (apps ≤ 619, site actuel) : 'exact' dès qu'une date est posée, 'tbd' sinon.
    {
      const err620 = applyDates620(postPayload, req.body);
      if (err620) return res.status(400).json(err620);
    }

    const rawServices =
      Array.isArray(serviceTypes) ? serviceTypes : serviceTypes != null ? [serviceTypes] : [];
    const normalizedServices = rawServices
      .map((s) => (typeof s === 'string' ? s.trim() : String(s).trim()))
      .filter(Boolean);
    if (normalizedServices.length > 0) {
      postPayload.serviceTypes = normalizedServices;
    }

    // v575 — audit P1-7 : durée de promenade choisie par le propriétaire.
    // Optionnelle et rétro-compatible : absente → l'annonce n'en porte pas et
    // le prestataire retombe sur la déduction fin − début. Multipart envoie
    // des chaînes, d'où le Number().
    if (walkDurationMinutes !== undefined && walkDurationMinutes !== null
        && String(walkDurationMinutes).trim() !== '') {
      const parsedWalkDuration = Number(walkDurationMinutes);
      if (!isValidWalkDuration(parsedWalkDuration)) {
        return res.status(400).json({
          error: 'walkDurationMinutes must be an integer multiple of 15, between 15 and 300.',
          code: 'INVALID_WALK_DURATION',
        });
      }
      postPayload.walkDurationMinutes = parsedWalkDuration;
    }

    const normalizedVenue = normalizeHouseSittingVenue(houseSittingVenue);
    const isHouseSittingPost = includesHouseSittingService(normalizedServices);
    if (isHouseSittingPost) {
      if (!normalizedVenue) {
        return res.status(400).json({
          error: 'houseSittingVenue is required for house_sitting service and must be owners_home or sitters_home.',
        });
      }
      postPayload.houseSittingVenue = normalizedVenue;
    } else if (houseSittingVenue != null && !normalizedVenue) {
      return res.status(400).json({
        error: 'houseSittingVenue must be owners_home or sitters_home when provided.',
      });
    } else if (normalizedVenue) {
      postPayload.houseSittingVenue = normalizedVenue;
    }

    // v591 — audit du 26/09 : `petIds` peut arriver en texte JSON (multipart).
    const petIdList = require('../utils/petIdList591').parsePetIds(petIds);
    if (petIdList.length > 0) {
      postPayload.petIds = petIdList;
      postPayload.petId = petIdList[0];
    } else if (petId) {
      postPayload.petId = petId;
      postPayload.petIds = [petId];
    }

    // Location can come as object (when backend receives JSON) or JSON string (multipart/form-data)
    if (location) {
      let parsedLocation = location;
      if (typeof parsedLocation === 'string') {
        try {
          parsedLocation = JSON.parse(parsedLocation);
        } catch (e) {
          parsedLocation = null;
        }
      }
      if (parsedLocation && typeof parsedLocation === 'object') {
        postPayload.location = parsedLocation;
      }
    }
    // 23/10 (BOB, ordre de Daniel « les demandes sortent toutes du même endroit ») — code postal
    // fourni (site « Publier ma demande ») : la demande est placée au code postal, pas au centre
    // de la ville ; la ville saisie est conservée. Échec du géocodage → position d'avant.
    if (req.body && req.body.postalCode) {
      try {
        const base = postPayload.location && typeof postPayload.location === 'object' ? postPayload.location : {};
        const fromPostal = await require('../utils/geocodePostal2310').locationFromPostal(
          req.body.postalCode, { country: req.body.country || base.country, lang: req.body.language || req.body.lang, city: base.city },
        );
        if (fromPostal) postPayload.location = { ...base, ...fromPostal };
      } catch (_) { /* jamais bloquant */ }
    }

    if (typeof notes === 'string' && notes.trim()) {
      // v469 — notes BRUTES (censure à la lecture, cf sanitizePost).
      postPayload.notes = notes.trim();
    }

    // v404 — nombre d'animaux + types (annonce avec photos).
    applyAnimalFields(postPayload, animalCount, animalTypes);

    // v411 — toggle « Afficher le caractère des animaux » (défaut true).
    {
      const sac = req.body?.showAnimalCharacter;
      postPayload.showAnimalCharacter = !(sac === false || sac === 'false');
    }

    // v587 (point 8) — le lieu du service n'était PAS lu ici : une demande
    // publiée depuis l'app AVEC photo perdait « Chez moi / Chez le gardien ».
    if (resolvedPostType === 'request') {
      Object.assign(postPayload, resolveServiceLocation({
        serviceTypes: normalizedServices, serviceLocation, meetingPoint, houseSittingVenue,
      }));
      postPayload.placeChosen667 = placeChosen667({ serviceTypes: normalizedServices, serviceLocation, houseSittingVenue, placeChosen: req.body?.placeChosen });
      // v587 — budget facultatif, aussi avec photo.
      const budget667 = resolveBudget667(req.body, { owner, place: postPayload.location }); // 667 — règle de devise unique
      Object.assign(postPayload, budget667.fields);
      Object.assign(postPayload, require('../utils/ownerPrice661').resolveFlag(req.body, budget667.fixable ? postPayload.budget : 0)); // 661
      // 1011 — heures et « sans voiture », aussi avec photo (650 : + startDay / endDay).
      Object.assign(postPayload, resolveExtras(req.body, postPayload));
      // 28/09 (NEO) — prestataire ciblé (chaîne JSON en multipart).
      const tp = await resolveTargetProvider(req.body?.targetProvider);
      if (tp) postPayload.targetProvider = tp;
    }

    // 1617 (LEO, 16/10) — même anti-doublon que createPost (une demande AVEC photo
    // passe par ici). Les médias sont déjà envoyés à Cloudinary à ce stade : le
    // doublon est rare, on préfère un refus net à une 2e annonce en ligne.
    // 663 (FORMULAIRE) — même refus du départ déjà passé que createPost (demande AVEC photo).
    if (resolvedPostType === 'request') {
      const past663 = require('../utils/pastStart663').resolvePastStart({ payload: postPayload, services: normalizedServices, owner, req });
      if (past663.action === 'refuse') return res.status(400).json(past663.body);
      if (past663.action === 'shift') logger.info(`[pastStart663] départ recalé (app < 663 / site) ${past663.from.toISOString()} → ${past663.to.toISOString()}`);
    }

    if (resolvedPostType === 'request') {
      const dup1617 = require('../utils/duplicateRequest1617');
      const twin = await dup1617.findOpenDuplicate({
        ownerId, services: normalizedServices, city: postPayload.location && (postPayload.location.city || postPayload.location.label),
        startDate: postPayload.startDate, endDate: postPayload.endDate,
        dayOnly: postPayload.dayOnly, timeFrom: postPayload.timeFrom, // 663 (G1) — deux heures distinctes = deux demandes
      });
      if (twin) {
        // 2712 (« app obligatoire ») — la même demande, déjà enregistrée, attend encore l'app : le site réaffiche
        // « Dernière étape : ouvre l'app » au lieu de « déjà en ligne » (elle ne l'est pas).
        const held2712 = await heldTwin2712(req, twin.existingPostId);
        if (held2712) return res.status(201).json(held2712);
        return res.status(409).json(dup1617.duplicateResponse(owner, twin.existingPostId));
      }
    }

    // Create the post
    // 612 §8 — une demande a toujours un animal : sans cela AUCUN prestataire ne
    // pouvait postuler (mesuré). Fiche minimale créée si le propriétaire n'en a pas.
    await require('../utils/postPet612').attachPetToPayload(postPayload, { owner, animalTypes, breed: req.body && req.body.breed }); // 639 — race facultative (demande rapide)
    // 27/12/2026 (SAM, ordre de Daniel « app obligatoire ») — même règle que createPost : une DEMANDE créée depuis le
    // site attend l'app, hors ligne (utils/appOnly2712). Une simple photo (postType 'media') n'est pas concernée.
    const appOnly2712 = require('../utils/appOnly2712');
    const waitsApp2712 = resolvedPostType === 'request' && appOnly2712.mustWait(req);
    if (waitsApp2712) Object.assign(postPayload, appOnly2712.holdFields());
    const newPost = await Post.create(postPayload);

    await newPost.populate('ownerId');
    if (waitsApp2712) {
      await appOnly2712.register(ownerId);
      try { void require('../services/appOnlyMail2712').sendOpenApp({ post: newPost, owner }); } catch (_) { /* jamais bloquant */ }
      return res.status(201).json({
        message: 'Post created successfully.',
        post: sanitizePost(newPost, { exact: true, self: true }),
        appRequired: true,
        alertRadiusKm: require('../services/requestAlert612').ALERT_RADIUS_KM,
      });
    }

    // 22/09/2026 — une demande publiée avec photo ne prévenait AUCUN gardien
    // (ce bloc n'existait que dans createPost). Même fonction, mêmes règles :
    // ville insensible aux accents + rayon de couverture, jamais soi-même.
    let notified = null; // 613 §9 — nombre réel de prestataires prévenus
    if (resolvedPostType === 'request') {
      notified = await awaitNotifiedCount613((onClaimed) => notifyNearbyProviders({
        newPost,
        postPayload,
        normalizedServices,
        owner,
        ownerId,
        opts: { onClaimed },
      }));
    }

    res.status(201).json({ 
      message: 'Post created successfully.',
      post: sanitizePost(newPost, { exact: true, self: true }),
      ...(notified === null ? {} : { notified }),
      // 1617 — rayon réel de l'alerte (jamais « 100 » en dur côté client).
      ...(resolvedPostType === 'request' ? { alertRadiusKm: require('../services/requestAlert612').ALERT_RADIUS_KM } : {}),
    });
  } catch (error) {
    logger.error('Create post with media error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid owner id.' });
    }
    if (error.message && error.message.includes('Cloudinary')) {
      return res.status(502).json({ error: 'Media service is unavailable. Please try again later.' });
    }
    res.status(500).json({ error: 'Unable to create post. Please try again later.' });
  }
};

/**
 * updatePost — allows the post owner to edit their own publication.
 * Accepts a subset of editable fields. Protects ownerId and timestamps.
 */
const updatePost = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user?.id;
    const userRole = req.user?.role;

    if (!ownerId) {
      return res.status(401).json({ error: 'Authentication required. Please provide a valid token.' });
    }

    if (userRole !== 'owner') {
      return res.status(403).json({ error: 'Only owners can edit posts.' });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }

    if (post.ownerId.toString() !== ownerId.toString()) {
      return res.status(403).json({ error: 'You can only edit your own posts.' });
    }

    // v441 — verrou paiement : on refuse l'édition quand la réservation liée
    // est déjà payée / confirmée. L'édition reste permise tant que le booking
    // est seulement 'pending'/'accepted'/'agreed' (non payé) ou qu'aucune
    // réservation n'est attachée.
    if (await isPostPaidLocked(post)) {
      return res.status(409).json({
        error: 'This reservation is already paid and can no longer be edited.',
        code: 'POST_PAID_LOCKED',
      });
    }

    // Whitelist of editable fields only. Never allow ownerId, postType, images, videos,
    // likes, comments or timestamps to be overwritten via this endpoint.
    // v441 — added petIds (multi-pet), serviceLocation and showAnimalCharacter so
    // the owner full-edit form persists every field the publish form captures.
    const {
      body,
      startDate,
      endDate,
      serviceTypes,
      petId,
      petIds,
      location,
      notes,
      houseSittingVenue,
      serviceLocation,
      meetingPoint,
      showAnimalCharacter,
      // v575 — audit P1-7 : durée de promenade éditable comme les autres champs.
      walkDurationMinutes,
    } = req.body || {};

    // 29/09/2026 (600) — l'app envoie animalCount / animalTypes aussi en
    // modification (demande sans fiche animal) : mêmes règles qu'à la création.
    // 667 — nombre d'animaux AVANT : s'il change vraiment, chaque candidat est prévenu (comme pour les dates).
    // 18/12 (essai iPhone) — nombre inconnu (0, anciennes demandes) : animaux liés à la demande, sinon 1 : ce que
    // l'app affiche au départ du compteur. Sans cela, passer de « 1 » à 3 ne prévenait personne.
    const linked667 = Array.isArray(post.petIds) && post.petIds.length ? post.petIds.length : (post.petId ? 1 : 0);
    const animalsBefore667 = Number(post.animalCount) > 0 ? Number(post.animalCount) : Math.max(linked667, 1);
    applyAnimalFields(post, req.body?.animalCount, req.body?.animalTypes);

    if (typeof body === 'string') {
      const trimmed = body.trim();
      if (!trimmed) {
        return res.status(400).json({ error: 'Post body cannot be empty.' });
      }
      // v441 — parité createPost : anti-leak email/téléphone sur le corps édité.
      const contactCheck = _detectContactInfo(trimmed);
      if (contactCheck.hasContact) {
        return res.status(400).json({
          error: 'Pour ta sécurité, les emails et numéros de téléphone sont interdits dans les annonces. Utilise le chat HoPetSit pour partager tes coordonnées avec un sitter/walker une fois la réservation acceptée.',
          code: 'CONTACT_INFO_FORBIDDEN',
          detected: contactCheck.types,
        });
      }
      // v469 — corps BRUT (censure à la lecture, cf sanitizePost).
      post.body = trimmed;
    }

    // 620 (ZOE) — dates / mode de dates / visites par jour : mêmes règles qu'à la création ;
    // un champ absent garde sa valeur. On note le mode AVANT pour recalculer les
    // candidatures quand une demande « dates à prévoir » reçoit ses dates.
    const wasTbd620 = require('../utils/pricingEngine620').effectiveDateMode(post) === 'tbd';
    // 663 (FINITIONS) — créneau AVANT la modification : le contrôle « départ déjà passé » ne joue que s'il change.
    const slotBefore663 = slotKey663(post);
    // 620b (ZOE, 24/10 — Svitlana : garde → visites) — empreinte « service » AVANT la
    // modification ; si elle change, les candidatures en attente sont recalculées.
    const serviceBefore620b = require('../services/applicationRepricing620').serviceFingerprint(post);
    const placeOf677 = (p) => [p.serviceLocation || '', p.meetingPoint || '', p.houseSittingVenue || ''].join('|');
    const placeBefore677 = placeOf677(post);
    const realPlaceBefore0101 = require('../services/datesChanged667').realPlace(post);
    const mainBefore0101 = require('../utils/pricingEngine620').mainService(post);
    // 16/12/2026 (BOB, cas Nina) — dates et quantité facturée AVANT : une demande déjà datée dont les dates changent
    // gardait les anciens prix (1 jour → 15 jours : toujours le prix d'un jour).
    const datesKey1612 = (p) => [p.startDate, p.endDate].map((d) => (d ? new Date(d).getTime() : 0)).join('|');
    const qty1612 = (p) => { const e = require('../utils/pricingEngine620'); return e.quantityFor(p, e.mainService(p)).quantity; };
    const datesBefore1612 = datesKey1612(post);
    const qtyBefore1612 = qty1612(post);
    if (startDate !== undefined || endDate !== undefined
        || req.body?.dateMode !== undefined || req.body?.visitsPerDay !== undefined) {
      const err620 = applyDates620(post, req.body, post);
      if (err620) return res.status(400).json(err620);
    }

    if (serviceTypes !== undefined) {
      post.serviceTypes = Array.isArray(serviceTypes)
        ? serviceTypes.map((s) => String(s || '').trim()).filter(Boolean)
        : [];
    }

    // v575 — audit P1-7 : `null` / '' efface la durée, une valeur valide la
    // remplace, une valeur invalide est refusée (jamais silencieusement).
    if (walkDurationMinutes !== undefined) {
      if (walkDurationMinutes === null || String(walkDurationMinutes).trim() === '') {
        post.walkDurationMinutes = null;
      } else {
        const parsedWalkDuration = Number(walkDurationMinutes);
        if (!isValidWalkDuration(parsedWalkDuration)) {
          return res.status(400).json({
            error: 'walkDurationMinutes must be an integer multiple of 15, between 15 and 300.',
            code: 'INVALID_WALK_DURATION',
          });
        }
        post.walkDurationMinutes = parsedWalkDuration;
      }
    }

    if (houseSittingVenue !== undefined) {
      const normalized = normalizeHouseSittingVenue(houseSittingVenue);
      post.houseSittingVenue = normalized;
    }

    // v441 — multi-pet : petIds prend le pas sur petId quand fourni. On garde
    // petId aligné sur le premier animal pour la retrocompat (anciens clients).
    if (petIds !== undefined) {
      const ids = (Array.isArray(petIds) ? petIds : [petIds])
        .map((x) => (x == null ? '' : String(x).trim()))
        .filter(Boolean);
      post.petIds = ids;
      post.petId = ids.length > 0 ? ids[0] : null;
    } else if (petId !== undefined) {
      post.petId = petId || null;
      post.petIds = petId ? [petId] : [];
    }

    if (location !== undefined) {
      let parsedLocation = location;
      if (typeof parsedLocation === 'string') {
        try { parsedLocation = JSON.parse(parsedLocation); }
        catch (_) { parsedLocation = null; }
      }
      let nextLocation640 = parsedLocation && typeof parsedLocation === 'object'
        ? parsedLocation
        : null;
      // 655 — un point FLOUTÉ relu ailleurs et renvoyé tel quel par le formulaire ne
      // remplace jamais la position exacte enregistrée (postPrivacy655).
      if (nextLocation640) {
        nextLocation640 = require('../utils/postPrivacy655')
          .restoreEchoedPoint(post.location, nextLocation640, String(post._id));
      }
      // 640 — une modification ne doit jamais faire perdre la position de
      // l'annonce (l'app renvoie la ville seule quand le GPS est absent) :
      // même ville → on garde les coordonnées ; autre ville → on la géocode.
      if (nextLocation640) {
        try {
          nextLocation640 = await require('../utils/feedNoCoords640')
            .keepOrGeocodeLocation640(post.location, nextLocation640);
        } catch (_) { /* jamais bloquant */ }
      }
      post.location = nextLocation640;
    }

    if (typeof notes === 'string') {
      // v469 — notes BRUTES (censure à la lecture, cf sanitizePost).
      post.notes = notes.trim();
    }

    // v441 — lieu de garde (at_owner / at_sitter / both).
    // v587 (point 8) — même règle que la création, selon le service (celui
    // envoyé, sinon celui déjà enregistré) : promenade pickup / meeting_point.
    if (serviceLocation !== undefined || meetingPoint !== undefined) {
      const resolved = resolveServiceLocation({
        serviceTypes: post.serviceTypes,
        serviceLocation: serviceLocation !== undefined ? serviceLocation : post.serviceLocation,
        meetingPoint: meetingPoint !== undefined ? meetingPoint : post.meetingPoint,
      });
      if (resolved.serviceLocation) {
        const before677 = [post.serviceLocation, String(post.meetingPoint || '')].join('|');
        post.serviceLocation = resolved.serviceLocation;
        post.meetingPoint = resolved.meetingPoint;
        // 667 — lieu choisi en modifiant la demande. 677 (D7b) — l'app renvoie aussi le lieu INCHANGÉ quand on ne corrige que
        // ses notes : il ne compte que s'il change vraiment, si le client dit `placeChosen`, ou pour une visite (toujours chez lui).
        const said677 = req.body?.placeChosen;
        const changed677 = before677 !== [post.serviceLocation, String(post.meetingPoint || '')].join('|');
        if (serviceLocation !== undefined && said677 !== false && said677 !== 'false'
          && (changed677 || said677 === true || said677 === 'true' || require('../utils/serviceLocation587').serviceFamily(post.serviceTypes) === 'visit')) post.placeChosen667 = true;
      }
    }

    // 677 (N1) — les deux champs du lieu d'une garde disent la même chose, quel que soit celui que l'app ou le site envoie.
    {
      const svc677 = require('../utils/serviceLocation587');
      // « Envoyé » = une valeur qui va avec le service ; une valeur ignorée plus haut ne fait pas foi.
      const sentLocation = serviceLocation !== undefined && !!resolveServiceLocation({ serviceTypes: post.serviceTypes, serviceLocation }).serviceLocation;
      const sentVenue = !!normalizeHouseSittingVenue(houseSittingVenue);
      Object.assign(post, svc677.alignPlace677({ serviceTypes: post.serviceTypes, serviceLocation: post.serviceLocation, houseSittingVenue: post.houseSittingVenue, sentLocation, sentVenue }));
      // Lieu choisi par l'ancien champ seul : même règle que plus haut, il ne compte que s'il change vraiment.
      const said677 = req.body?.placeChosen;
      if (sentVenue && !sentLocation && placeOf677(post) !== placeBefore677 && post.serviceLocation !== 'both'
        && svc677.serviceFamily(post.serviceTypes) === 'sitting' && said677 !== false && said677 !== 'false') post.placeChosen667 = true;
    }

    // v587 — budget : envoyé = modifié (vide = effacé), absent = inchangé.
    let fixable667 = true;
    {
      // 667 — même règle qu'à la création ; sans devise envoyée, celle déjà écrite sur la demande est gardée.
      const body667 = { ...(req.body || {}) };
      if (!body667.budgetCurrency && post.budgetCurrency) body667.budgetCurrency = post.budgetCurrency;
      const owner667 = 'budget' in body667 ? await Owner.findById(ownerId).select('currency country countryCode location').lean() : null;
      const r667 = resolveBudget667(body667, { owner: owner667, place: post.location });
      const b = r667.fields;
      fixable667 = r667.fixable;
      if ('budget' in b) {
        post.budget = b.budget;
        post.budgetCurrency = b.budgetCurrency;
        if (!(Number(b.budget) > 0)) post.ownerPriceFixed661 = false; // 661 — plus de prix : plus de prix fixé
      }
    }
    Object.assign(post, require('../utils/ownerPrice661').resolveFlag(req.body, fixable667 ? post.budget : 0)); // 661 — envoyé = modifié
    // 1011 — heures et « sans voiture » : envoyé = modifié, absent = inchangé.
    // 30/11/2026 (build 650) — + startDay / endDay, validés contre les dates (nouvelles ou gardées) de la demande.
    Object.assign(post, resolveExtras(req.body, post));

    // v441 — toggle « Afficher le caractère des animaux ».
    if (showAnimalCharacter !== undefined) {
      post.showAnimalCharacter = !(showAnimalCharacter === false || showAnimalCharacter === 'false');
    }

    // 663 (FINITIONS) — modification : même contrôle « départ déjà passé » qu'à la création (utils/pastStart663),
    // seulement quand le jour ou l'heure change (une demande déjà commencée reste modifiable pour le reste).
    // App ≥ 663 → 400 START_IN_PAST ; site / app < 663, retard ≤ 15 min → recalé sur « dès que possible ».
    // Coupe-circuits : PAST_START_663=off (tout), PAST_START_663_UPDATE=off (la modification seulement).
    if (String(process.env.PAST_START_663_UPDATE || '').trim().toLowerCase() !== 'off' && slotKey663(post) !== slotBefore663) {
      const payload663 = {
        startDate: post.startDate, endDate: post.endDate, dateMode: post.dateMode, dayOnly: post.dayOnly,
        startDay: post.startDay, endDay: post.endDay, timeFrom: post.timeFrom, timeTo: post.timeTo,
        location: post.location && typeof post.location.toObject === 'function' ? post.location.toObject() : post.location,
      };
      let owner663 = null;
      try { owner663 = await Owner.findById(ownerId).select('appLocale language country location').lean(); } catch (_) { owner663 = null; }
      const past663 = require('../utils/pastStart663').resolvePastStart({ payload: payload663, services: post.serviceTypes, owner: owner663, req });
      if (past663.action === 'refuse') return res.status(400).json(past663.body);
      if (past663.action === 'shift') {
        for (const k of ['startDate', 'endDate', 'startDay', 'endDay', 'timeFrom', 'timeTo']) {
          if (payload663[k] !== undefined) post[k] = payload663[k];
        }
        logger.info(`[pastStart663] modification : départ recalé (app < 663 / site) ${past663.from.toISOString()} → ${past663.to.toISOString()}`);
      }
    }

    // 667 — candidat déjà choisi et paiement EN COURS : on ne change ni dates ni service sous ses pieds (409, rien d'écrit).
    const dates667 = require('../services/datesChanged667');
    const moved667 = datesKey1612(post) !== datesBefore1612
      || require('../services/applicationRepricing620').serviceFingerprint(post) !== serviceBefore620b;
    // 667 — « 2 jours partout » : le propriétaire change lui-même ses dates → règle des jours d'aujourd'hui, et on le dit.
    // Une correction faite par l'admin garde le compte de la demande.
    const days667 = require('../utils/dayRule667');
    const ruleBefore667 = days667.ruleOf(post);
    if (datesKey1612(post) !== datesBefore1612 && req.adminFix1612 !== true && days667.active()) post.dayRuleAt667 = new Date();
    const engine667 = require('../utils/pricingEngine620');
    const newRule667 = ruleBefore667 !== days667.ruleOf(post) && !wasTbd620 && engine667.effectiveDateMode(post) !== 'tbd'
      && engine667.isStay(engine667.mainService(post)) ? qty1612(post) : null;
    const placeMoved677 = placeOf677(post) !== placeBefore677;
    // 01/01/2027 (constats de ZOE) — le lieu ou le service change : chaque candidat concerné lit UN avis, après les écritures
    // (services/datesChanged667.audience). Jamais pour une correction de l'admin. Aucune écriture ici : des lectures et des envois.
    const placeChanged0101 = placeMoved677 && dates667.realPlace(post) !== realPlaceBefore0101;
    const sameService0101 = engine667.mainService(post) === mainBefore0101;
    if (moved667 || placeMoved677) { // 677 — le lieu suit la même règle que le prix : paiement en cours = rien ne bouge
      const pre667 = await dates667.preflight(post._id);
      if (!pre667.ok) return res.status(pre667.status).json(pre667.body);
    }
    // 667 — nombre d'animaux changé : dit dans le MÊME message que les dates ou le lieu s'ils changent aussi, sinon seul.
    // Le prix des candidats ne bouge pas ; jamais pour une correction de l'admin.
    const animalsAfter667 = Number(post.animalCount) || 0;
    const animals667 = animalsBefore667 > 0 && animalsAfter667 > 0 && animalsAfter667 !== animalsBefore667
      ? { before: animalsBefore667, after: animalsAfter667 } : null;
    // Lu pendant l'enregistrement, attendu juste avant le premier recalcul : aucune écriture n'est retardée.
    const reading0101 = req.adminFix1612 !== true && (placeChanged0101 || !sameService0101) ? dates667.openBefore(post._id, realPlaceBefore0101) : null;

    await post.save();
    // 677 (D7) — le lieu a changé : les candidatures en attente suivent la demande, avant tout recalcul de prix.
    if (placeMoved677) {
      try {
        await require('../services/applicationRepricing620').copyPlaceToPending677(post);
      } catch (e) {
        logger.error(`[updatePost] lieu non recopié sur les candidatures de ${post._id} (relu au choix) : ${e && e.message ? e.message : e}`);
      }
    }
    // 620 — la demande vient de recevoir ses dates (tbd → exact | approx) : les
    // candidatures en attente passent de « tarif unitaire » à « prix réel » et le
    // propriétaire est prévenu (application_pricing_updated). Jamais bloquant.
    let repriced620 = null;
    let serviceChanged620b = null;
    // 2211 — « Proposer mon prix » : si les dates, le service ou les visites ont changé, toute
    // proposition en attente et tout prix négocié de cette demande sont annulés (le prix redevient
    // celui du moteur). Une modification qui ne touche ni dates ni service ne change rien. Jamais bloquant.
    const before0101 = await reading0101;
    // Ces candidats recalculés lisent l'avis du lieu plutôt que « la demande est passée en … » : balade (le service n'a pas
    // changé), nombre d'animaux changé aussi, ou prix convenu qui tombe.
    const placeSays0101 = !!before0101 && placeChanged0101 && sameService0101 && dates667.notifyOn();
    const walk0101 = require('../utils/serviceLocation587').serviceFamily(post.serviceTypes) === 'walk';
    const quiet0101 = (id) => placeSays0101 && (walk0101 || !!animals667 || !!(before0101.apps.get(id) || {}).deal);
    let dropped667 = []; // 667 — accords de prix tombés avec les anciennes dates : dit au prestataire et au propriétaire
    try {
      dropped667 = (await require('../services/priceOffer2211').onRequestChanged(post)).cancelled || [];
    } catch (e) {
      logger.warn(`[updatePost] proposition de prix 2211 : ${e && e.message ? e.message : e}`);
    }
    try {
      const engine620 = require('../utils/pricingEngine620');
      const svc = require('../services/applicationRepricing620');
      if (svc.serviceFingerprint(post) !== serviceBefore620b) {
        // 620b — le service, les visites/jour ou le lieu de garde ont changé : chaque
        // candidature en attente est recalculée pour le NOUVEAU service (ou marquée
        // « tarif à venir » si le prestataire n'a pas de tarif), les deux côtés prévenus.
        serviceChanged620b = await svc.repriceAfterServiceChange(post, { quiet: quiet0101 });
      } else if (engine620.effectiveDateMode(post) !== 'tbd') {
        const datesChanged1612 = datesKey1612(post) !== datesBefore1612;
        repriced620 = await svc.repriceApplicationsForPost(post, {
          onlyIndicative: !wasTbd620 && !datesChanged1612,
          // Le propriétaire est prévenu quand les prix changent, pas pour une heure décalée ; jamais pour une correction de l'admin.
          notify: req.adminFix1612 !== true && newRule667 === null && (!datesChanged1612 || wasTbd620 || qty1612(post) !== qtyBefore1612),
        });
      }
    } catch (e) {
      logger.warn(`[updatePost] recalcul 620 : ${e && e.message ? e.message : e}`);
    }
    // 667 — le candidat CHOISI mais pas encore payé suit aussi : même prix sur la candidature, la réservation et le
    // paiement. Puis chaque prestataire concerné est prévenu des nouvelles dates (jamais pour une correction de l'admin).
    const chosen667 = moved667 ? await dates667.repriceChosen(post, { placeMoved: placeMoved677 }) : null;
    if (!moved667 && placeMoved677) await dates667.placeChosen(post); // 677 — lieu changé sans effet sur le prix (point de rendez-vous)
    const aud0101 = await dates667.audience(post, {
      before: before0101, placeChanged: placeChanged0101, sameService: sameService0101,
      told: serviceChanged620b ? [...(serviceChanged620b.told || []), ...serviceChanged620b.skipped] : [],
    });
    const serviceIds0101 = aud0101.service.map((x) => String(x.app._id));
    if (aud0101.service.length) dates667.tellChosenService(post.toObject(), aud0101.service).catch(() => {});
    const before667 = placeChanged0101 ? before0101 : null;
    let animalsTold667 = false;
    const droppedIds = [...dropped667, ...(chosen667 && chosen667.negotiationDropped ? [chosen667.applicationId] : [])];
    if (moved667 && req.adminFix1612 !== true && datesKey1612(post) !== datesBefore1612 && !serviceChanged620b && datesBefore1612 !== '0|0') {
      animalsTold667 = !!animals667;
      const ids667 = [...((repriced620 && repriced620.repriced) || []), ...(chosen667 && chosen667.state === 'ok' ? [chosen667.applicationId] : []), ...aud0101.place].filter((x) => !serviceIds0101.includes(x));
      dates667.tellProviders(post.toObject(), { applicationIds: ids667, droppedIds, newDays: newRule667, animals: animals667, before: before667 }).catch(() => {});
      if (newRule667 !== null && ids667.length) dates667.tellOwnerNewRule(post.toObject(), { days: newRule667, applicationId: ids667[0] }).catch(() => {});
    } else if (aud0101.place.length) { // le lieu, et dans le même message les dates et le nombre d'animaux s'ils changent aussi
      dates667.tellProviders(post.toObject(), { applicationIds: aud0101.place, droppedIds, newDays: newRule667, animals: animals667, datesChanged: datesKey1612(post) !== datesBefore1612, before: before667 }).catch(() => {});
    }
    if (animals667 && !animalsTold667 && req.adminFix1612 !== true) {
      dates667.openApplicationIds(post._id)
        .then((ids) => dates667.tellProviders(post.toObject(), { applicationIds: ids.filter((x) => !aud0101.place.includes(x)), animals: animals667, datesChanged: false }))
        .catch((e) => logger.warn(`[updatePost] nombre d'animaux 667 : ${e && e.message ? e.message : e}`));
    }
    await post.populate('ownerId');

    return res.json({
      message: 'Post updated successfully.',
      post: sanitizePost(post, { exact: true, self: true }),
      ...(repriced620 && repriced620.repriced.length ? { repricedApplications: repriced620.repriced.length } : {}),
      // 667 — candidat déjà choisi : ancien et nouveau total, à montrer avant de payer ; accords de prix tombés.
      ...(chosen667 ? { chosenRepriced667: { applicationId: chosen667.applicationId, bookingId: chosen667.bookingId, before: chosen667.before, after: chosen667.after, released: chosen667.released, updated: chosen667.state === 'ok' } } : {}),
      // 667 — demande d'avant la règle des 24 h, dates changées : le nouveau compte, en une phrase prête à afficher.
      ...(newRule667 !== null ? { dayRuleChanged667: { days: newRule667, message: dates667.ruleSentence(dates667.ownerLang(post.ownerId), newRule667) } } : {}),
      ...(dropped667.length || (chosen667 && chosen667.negotiationDropped) ? { negotiationsCancelled667: dropped667.length + (chosen667 && chosen667.negotiationDropped ? 1 : 0) } : {}),
      ...(serviceChanged620b ? { serviceChanged: { repriced: serviceChanged620b.repriced.length, stale: serviceChanged620b.stale.length, aligned: serviceChanged620b.aligned.length } } : {}),
    });
  } catch (error) {
    logger.error('Update post error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid post id.' });
    }
    return res.status(500).json({ error: 'Unable to update post. Please try again later.' });
  }
};

/**
 * v449 — Daniel : « modifier l'annonce MÊME les photos ». Endpoint dédié pour
 * AJOUTER des photos à une annonce existante depuis l'écran d'édition (le PATCH
 * /posts/:id reste JSON pour les champs). Upload Cloudinary + modération, puis
 * append aux images existantes (l'édition n'efface pas les anciennes).
 * POST /posts/:id/media  (multipart, champ "image"), owner only, non payé.
 */
const addPostMedia = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user?.id;
    if (!ownerId) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (req.user?.role !== 'owner') {
      return res.status(403).json({ error: 'Only owners can edit posts.' });
    }
    const post = await Post.findById(id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    if (post.ownerId.toString() !== ownerId.toString()) {
      return res.status(403).json({ error: 'You can only edit your own posts.' });
    }
    if (await isPostPaidLocked(post)) {
      return res.status(409).json({
        error: 'This reservation is already paid and can no longer be edited.',
        code: 'POST_PAID_LOCKED',
      });
    }
    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ error: 'No image provided.' });
    }
    const allowedImg = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const uploadFolder = `petsinsta/posts/${ownerId}`;
    const { rejectIfUnsafe } = require('../services/contentModerationService');
    const newImages = [];
    for (const files of Object.values(req.files)) {
      for (const file of files) {
        if (!allowedImg.includes(file.mimetype)) continue; // images uniquement
        const dataUri = bufferToDataUri(file);
        const uploadResult = await uploadMedia({
          file: dataUri,
          folder: uploadFolder,
          resourceType: 'image',
        });
        try {
          await rejectIfUnsafe(uploadResult);
        } catch (modErr) {
          if (modErr.code === 'CONTENT_REJECTED') {
            return res.status(422).json({
              error: modErr.message,
              code: modErr.code,
              details: modErr.details,
            });
          }
          throw modErr;
        }
        newImages.push({
          url: uploadResult.url,
          publicId: uploadResult.publicId,
          uploadedAt: new Date(),
        });
      }
    }
    if (newImages.length > 0) {
      post.images = [...(post.images || []), ...newImages];
      await post.save();
    }
    await post.populate('ownerId');
    return res.json({ message: 'Media added.', post: sanitizePost(post, { exact: true, self: true }) });
  } catch (error) {
    logger.error('Add post media error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid post id.' });
    }
    return res.status(500).json({ error: 'Unable to add media. Please try again later.' });
  }
};

/**
 * v16.3h — Fetch a single post by ID. Used by the mobile client when a
 * notification payload carries a postId that is not currently in the user's
 * feed cache (e.g. a like notification for a post that belongs to another
 * user). Returns 404 when the post does not exist or has been hidden.
 */
const getPostById = async (req, res) => {
  try {
    // 655 — fiche de l'animal : le propriétaire lit ses textes intacts, les autres nettoyés (utils/petCard655).
    const isOwn655 = await require('../utils/petCard655').ownerReaderFn655(req);
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: 'Post id is required.' });
    }
    const post = await Post.findById(id)
      .populate('ownerId')
      .populate('petId');
    if (!post) {
      return res.status(404).json({ error: 'Post not found.' });
    }
    // 27/12/2026 (SAM, « app obligatoire ») — une demande qui attend l'app reste lisible par SON propriétaire (le site
    // lui montre « Dernière étape : ouvre l'app ») ; pour tout autre lecteur elle n'existe pas, comme une demande masquée.
    const waitsApp2712 = require('../utils/appOnly2712').isWaiting(post);
    const mine2712 = waitsApp2712 && req.user && String((post.ownerId && post.ownerId._id) || post.ownerId) === String(req.user.id);
    if (post.hidden && !mine2712) {
      return res.status(404).json({ error: 'Post is no longer available.' });
    }

    // DEEP WORK — enrichit la fiche d'UNE annonce (deep-link / partage /
    // ouverture directe) avec les MÊMES champs que le feed (getRequestPosts) :
    //   • owner : { id, name, email, avatar, bio } — pour « À propos de moi »
    //     du propriétaire côté prestataire.
    //   • pets : [...] (résolus via resolvePostPets, fallback legacy) — pour la
    //     bande animaux cliquable + la carte « Caractère des animaux ».
    // Additif : sanitizePost ne portait ni owner.bio ni pets ; cet endpoint
    // renvoyait donc une annonce « nue » (cause possible d'animaux/bio absents
    // quand l'annonce est ouverte hors du feed enrichi).
    const sanitizedPost = sanitizePost(post, await require('../utils/postPrivacy655').privacyOptsForReq(req, post));
    const owner = post.ownerId;
    // 655 (point 5) — e-mail et nom complet pour le propriétaire lui-même seulement.
    const ownerData = require('../utils/postPrivacy655').ownerCard655(
      owner, (await require('../utils/postPrivacy655').privacyOptsForReq(req, post)).self, sanitizedPost.ownerId || '');
    const pets = await resolvePostPets(post, owner?._id || owner);
    const petsData = pets.map((pet) => ({
      id: pet._id.toString(),
      petName: pet.petName || '',
      avatar: pet.avatar?.url || '',
      photos: Array.isArray(pet.photos)
        ? pet.photos.map((photo) => ({
            url: photo.url || '',
            publicId: photo.publicId || '',
            uploadedAt: photo.uploadedAt || null,
          }))
        : [],
      category: pet.category || '',
      characterTraits: Array.isArray(pet.characterTraits)
        ? pet.characterTraits
        : [],
      breed: pet.breed || '',
      // 655 — texte libre : intact pour le propriétaire, nettoyé (téléphones, e-mails, adresses…) pour les autres.
      bio: isOwn655(owner) ? (pet.bio || '') : require('../utils/petCard655').cleanPetText655(pet.bio),
      // v449 — poids/taille (cf 3 autres maps) → fiche animal côté prestataire.
      weight: pet.weight || '',
      height: pet.height || '',
      age: typeof pet.age === 'number' ? pet.age : null,
      sex: pet.gender || '',
      compatibilities: {
        withDogs: pet.compatibilities?.withDogs || '',
        withCats: pet.compatibilities?.withCats || '',
        withChildren: pet.compatibilities?.withChildren || '',
        withNac: pet.compatibilities?.withNac || '',
      },
      vaccinationStatus: pet.vaccinationStatus || '',
      sterilized: pet.sterilized === true,
      microchipped: pet.microchipped === true,
      // 655 (06/12, « l'animal est essentiel dans l'annonce ») — fiche complète, AJOUTS seulement (utils/petCard655).
      ...require('../utils/petCard655').petCardExtras655(pet, { owner: isOwn655(owner) }),
    }));

    // 06/12 (Daniel, ZOE, PAM) — lecteur gardien / promeneur : distance PUBLIQUE demande ↔ son profil.
    const rd655 = await require('../utils/pairDistance655').readerDistanceFn(req);
    return res.json({
      post: {
        ...sanitizedPost,
        ...(rd655 ? { distanceKm655: rd655(post) } : {}),
        owner: ownerData,
        pets: petsData,
      },
    });
  } catch (error) {
    logger.error('Get post by id error', error);
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid post id.' });
    }
    return res.status(500).json({ error: 'Unable to load post. Please try again later.' });
  }
};

module.exports = {
  resolveMediaPostType,
  openRequestFilter,
  getPublicRequestPosts,
  // 1617 (LEO) — « N propriétaires cherchent un gardien à Paris cette semaine ».
  getPublicRequestStats: require('../utils/publicRequestStats1617').getPublicRequestStats,
  createPost,
  createPostWithMedia,
  notifyNearbyProviders,
  awaitNotifiedCount613, // 2712 — mise en ligne différée (utils/appOnly2712)
  alertBlockedReason663, // 663 — tests
  slotData663, // 663 — tests
  moderationReaderFilter2712, // 2712 — tests (règle des publications masquées par la modération)
  listPosts,
  getMediaPosts,
  getRequestPosts,
  getNearbyRequestPosts,
  getPostById,
  toggleLike,
  addComment,
  deleteComment,
  deletePost,
  updatePost,
  addPostMedia,
};
