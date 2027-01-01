/**
 * 08/12 (ZOE, lot C « mise en relation », cahier Opetit §3) — résumé de la DEMANDE liée à une conversation.
 *
 * Règle produit (v599) : UNE conversation par paire de PERSONNES. Une même demande + une même paire ouvre donc
 * toujours le même fil ; ce service dit, pour ce fil, de quelle demande on parle et ce qu'il reste à faire :
 *   - l'animal (prénoms + 1 photo), le créneau (jour(s) et heures), le service ;
 *   - la candidature (statut, prix) et la dernière proposition de prix (montant, qui doit répondre) ;
 *   - la réservation si elle existe (id → « Voir la réservation »), son statut et son paiement ;
 *   - `nextAction` : la prochaine action que LE RÔLE CONNECTÉ peut faire lui-même (null sinon) ;
 *   - `awaiting` : qui doit répondre ('owner' | 'provider' | null).
 *
 * Le fil peut relier plusieurs demandes (deux personnes qui se retrouvent) : on garde la plus utile
 * (action attendue d'abord, puis réservation en cours, puis candidature ouverte, puis la plus récente).
 * Lecture seule : aucune écriture, aucune notification. Jamais d'adresse, de téléphone ni de position.
 */
const mongoose = require('mongoose');
const identity599 = require('../utils/conversationIdentity599');

const DAY = 24 * 60 * 60 * 1000;
const idOf = (v) => (v ? String(v._id || v.id || v) : '');
const oid = (s) => (mongoose.Types.ObjectId.isValid(String(s)) ? new mongoose.Types.ObjectId(String(s)) : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const YMD = /^(\d{4})-(\d{2})-(\d{2})/;

/** 'YYYY-MM-DD' d'une date murale (Date, ISO ou 'YYYY-MM-DD'), '' sinon. */
const dayOf = (v) => {
  if (!v) return '';
  if (typeof v === 'string' && YMD.test(v)) return v.slice(0, 10);
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : '';
};

/** 'HH:MM' d'une date murale qui porte une vraie heure (≠ minuit), '' sinon. */
const wallTimeOf = (v) => {
  if (!v) return '';
  const d = new Date(v);
  if (!Number.isFinite(d.getTime())) return '';
  if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) return '';
  return d.toISOString().slice(11, 16);
};

// 663 (consolidation) — une date de demande AVEC heure est un INSTANT réel (règle utils/slotWindow663) : l'heure
// affichée dans le fil est l'heure DU LIEU, pas l'heure UTC (avant : promenade à 20 h à Paris affichée « 19:00 »).
// Coupe-circuit : WALL_FIX_663=off → lecture d'avant.
const wallFix663On = () => String(process.env.WALL_FIX_663 || '').trim().toLowerCase() !== 'off';
const localHm663 = (instant, tz) => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(instant);
    const g = (t) => (parts.find((x) => x.type === t) || {}).value;
    return `${String(Number(g('hour')) % 24).padStart(2, '0')}:${g('minute')}`;
  } catch (_) {
    return '';
  }
};
/** { day, time } locaux d'une date de demande qui porte une vraie heure ; null sinon (jour seul, illisible). */
const realLocal663 = (post, v) => {
  if (!wallFix663On() || !v) return null;
  const d = new Date(v);
  if (!Number.isFinite(d.getTime())) return null;
  const sw = require('../utils/slotWindow663');
  if (!sw.hasRealHour(post, d)) return null;
  let tz = 'Europe/Paris';
  try { tz = require('./applicationReminder615').ownerTimeZone(post, null) || tz; } catch (_) { /* Paris */ }
  return { day: sw.localDay(d, tz) || d.toISOString().slice(0, 10), time: localHm663(d, tz) };
};

const HHMM = /^([01]?\d|2[0-3]):[0-5]\d$/;
const cleanTime = (s) => (HHMM.test(String(s || '').trim()) ? String(s).trim().padStart(5, '0') : '');

/** 671 (ZOE, X27) — « 10:00 AM », « 10:00 », « 10:00 - 11:00 » → ['10:00', '11:00' ou '']. Créneau nommé (allday, morning…) : ['', '']. */
const slotHours671 = (raw) => {
  const out = [];
  for (const m of String(raw || '').matchAll(/(\d{1,2})[:hH](\d{2})\s*([AaPp])?(?:\.?[Mm])?/g)) {
    let h = Number(m[1]);
    if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
    out.push(cleanTime(`${h}:${m[2]}`));
  }
  return [out[0] || '', out[1] || ''];
};

/** Créneau normalisé, lisible par l'app sans calcul de fuseau. */
function slotOf({ post, booking, app }) {
  if (booking) {
    const startDay = booking.serviceDay || dayOf(booking.startDate) || dayOf(booking.date);
    const endDay = booking.endDay || dayOf(booking.endDate) || startDay;
    // 671 — l'heure reste dans le fil une fois la réservation créée : celle de la demande (même jour), sinon celle du créneau réservé.
    const asked = post ? slotOf({ post }) : null;
    const same = asked && asked.startDay === startDay && asked.timeFrom;
    const [from, to] = same ? [asked.timeFrom, asked.timeTo] : slotHours671(booking.timeSlot);
    return {
      startDay, endDay: endDay || startDay, timeFrom: from, timeTo: to,
      timeSlot: String(booking.timeSlot || '').trim(), tbd: !startDay,
    };
  }
  if (post) {
    const tbd = post.dateMode === 'tbd' || (!post.startDate && !post.startDay);
    const ls = realLocal663(post, post.startDate);
    const le = realLocal663(post, post.endDate);
    const startDay = post.startDay || (ls ? ls.day : dayOf(post.startDate));
    const endDay = post.endDay || (le ? le.day : dayOf(post.endDate)) || startDay;
    const timeFrom = cleanTime(post.timeFrom) || (post.dayOnly === true ? '' : (ls ? ls.time : wallTimeOf(post.startDate)));
    const timeTo = cleanTime(post.timeTo) || (post.dayOnly === true ? '' : (le ? le.time : wallTimeOf(post.endDate)));
    return { startDay: tbd ? '' : startDay, endDay: tbd ? '' : endDay, timeFrom, timeTo, timeSlot: '', tbd };
  }
  const startDay = (app && (app.serviceDay || dayOf(app.startDate) || dayOf(app.serviceDate))) || '';
  const endDay = (app && (app.endDay || dayOf(app.endDate))) || startDay;
  const [from, to] = slotHours671(app && app.timeSlot);
  return { startDay, endDay, timeFrom: from, timeTo: to, timeSlot: String((app && app.timeSlot) || '').trim(), tbd: !startDay };
}

const firstService = (v) => {
  if (Array.isArray(v)) return String(v[0] || '');
  return String(v || '');
};

/** Fin du créneau (instant approximatif, fin de journée UTC) — sert seulement au classement. */
const endMsOf = (slot) => {
  const d = slot && (slot.endDay || slot.startDay);
  if (!d) return null;
  const t = Date.parse(`${d}T23:59:00Z`);
  return Number.isFinite(t) ? t : null;
};

const OPEN_BOOKING = new Set(['pending', 'accepted', 'agreed', 'payment_failed']);
const { finishedStay676 } = require('../utils/hiddenLink2912');
const DEAD_BOOKING = new Set(require('../utils/hiddenLink2912').DEAD_BOOKING_2912); // refusée, annulée, remboursée : une seule liste

/** Dernière proposition de prix (lecture de priceOffer2211.offers), statut effectif à `now`. */
function lastOfferOf(app, now) {
  const list = (app && app.priceOffer2211 && Array.isArray(app.priceOffer2211.offers)) ? app.priceOffer2211.offers : [];
  const last = list[list.length - 1];
  if (!last) return null;
  let status = String(last.status || '');
  if (status === 'pending' && last.expiresAt && new Date(last.expiresAt).getTime() <= now.getTime()) status = 'expired';
  return { last, status, count: list.length };
}

/**
 * Décrit UN élément (candidature et/ou réservation) vu par `viewerSide` ('owner' | 'provider').
 * Pure (aucune requête). Exportée pour les tests.
 */
function describe({ app = null, booking = null, post = null, viewerSide, now = new Date() }) {
  const out = {
    applicationId: app ? idOf(app) : null,
    postId: post ? idOf(post) : (app && app.postId ? idOf(app.postId) : null),
    bookingId: booking ? idOf(booking) : null,
    providerRole: (app && app.walkerId) || (booking && booking.walkerId) ? 'walker' : 'sitter',
    serviceType: firstService((booking && booking.serviceType) || (app && app.serviceType) || (post && post.serviceTypes)),
    slot: slotOf({ post, booking, app }),
    applicationStatus: app ? String(app.status || '') : null,
    bookingStatus: booking ? String(booking.status || '') : null,
    paymentStatus: booking ? String(booking.paymentStatus || '') : null,
    price: null,
    offer: null,
    state: 'none',
    awaiting: null,
    nextAction: null,
  };
  const pricing = (booking && booking.pricing) || (app && app.pricing) || null;
  if (pricing) {
    const total = num(pricing.totalPrice);
    const net = num(pricing.netPayout);
    const shown = viewerSide === 'owner' ? total : (net != null ? net : null);
    const unpriced = !booking && (pricing.indicative === true || pricing.stale === true || pricing.priceToConfirm === true);
    if (shown != null && shown > 0 && !unpriced) {
      out.price = { amount: shown, currency: String(pricing.currency || 'EUR').toUpperCase(), feesIncluded: viewerSide === 'owner' };
    }
  }
  const lo = app ? lastOfferOf(app, now) : null;
  if (lo) {
    const rate = pricing && typeof pricing.commissionRate === 'number' ? pricing.commissionRate : 0.2;
    const amount = num(lo.last.amount);
    out.offer = {
      status: lo.status,
      amount,
      currency: String(lo.last.currency || (pricing && pricing.currency) || 'EUR').toUpperCase(),
      // Ce que le prestataire toucherait si le montant proposé est accepté (même formule que priceOffer2211).
      providerNet: amount != null ? Math.round((amount / (1 + rate)) * 100) / 100 : null,
      by: 'owner',
      expiresAt: lo.last.expiresAt ? new Date(lo.last.expiresAt).toISOString() : null,
      count: lo.count,
    };
  }

  const owner = viewerSide === 'owner';
  // 676 (ZOE, N1) — la MÊME fonction que le refus du serveur (applicationController) : l'écran et le refus disent pareil.
  const shut676 = !!post && (post.status === 'closed' || finishedStay676(post, now));
  if (booking && !DEAD_BOOKING.has(out.bookingStatus)) {
    const paid = out.paymentStatus === 'paid' || out.bookingStatus === 'paid' || out.bookingStatus === 'completed';
    // 676 (PAM, points 5 et 22) — retour confirmé : l'app 676 dit « Terminée ». Champ AJOUTÉ : `state` ne change pas, une
    // app installée ne reçoit jamais un état qu'elle ne connaît pas. Absent dans tous les autres cas.
    if (paid && booking.confirmationStatus === 'confirmed') out.serviceDone676 = true;
    if (out.bookingStatus === 'completed') {
      out.state = 'booking_done';
      out.nextAction = 'view_booking';
    } else if (paid) {
      out.state = 'booking_paid';
      out.nextAction = 'view_booking';
    } else if (out.bookingStatus === 'pending') {
      out.state = 'booking_waiting_provider';
      out.awaiting = 'provider';
      out.nextAction = owner ? 'view_booking' : 'answer_booking';
    } else {
      // accepted / agreed / payment_failed : le propriétaire doit payer.
      out.state = 'booking_waiting_payment';
      out.awaiting = 'owner';
      out.nextAction = owner ? 'pay' : 'view_booking';
    }
    return out;
  }
  if (booking && DEAD_BOOKING.has(out.bookingStatus)) {
    out.state = 'booking_closed';
    out.nextAction = 'view_booking';
    return out;
  }
  if (app) {
    if (out.applicationStatus === 'rejected') {
      out.state = 'application_not_chosen';
      return out;
    }
    if (out.applicationStatus === 'pending') {
      if (out.offer && out.offer.status === 'pending') {
        out.state = 'offer_waiting_provider';
        out.awaiting = 'provider';
        out.nextAction = owner ? null : 'answer_offer';
        // 676 (PAM) — demande masquée, close ou garde finie pendant qu'un prix attend le gardien : l'app 676 retire « Réserver ». Absent sinon.
        if (owner && post && (post.hidden === true || shut676)) out.requestOffline676 = true;
        return out;
      }
      out.state = 'application_waiting_owner';
      out.awaiting = 'owner';
      // 2912 (C5) — demande masquée : le choix est refusé par le serveur (REQUEST_OFFLINE), il n'est donc plus proposé.
      out.nextAction = owner && !(post && post.hidden === true) ? 'choose' : null;
      // 676 — demande close ou garde FINIE : le choix est refusé aussi (409 REQUEST_OFFLINE), mais `nextAction` ne change pas pour les apps en vente.
      if (owner && shut676) out.requestOffline676 = true;
      return out;
    }
  }
  return out;
}

/** Classement : action attendue > réservation en cours > candidature ouverte > le reste ; puis le plus récent. */
function rankOf(d, now) {
  const end = endMsOf(d.slot);
  const past = end != null && end < now.getTime() - DAY;
  switch (d.state) {
    case 'offer_waiting_provider': return past ? 15 : 100;
    case 'booking_waiting_payment': return past ? 15 : 95;
    case 'booking_waiting_provider': return past ? 15 : 92;
    case 'booking_paid': return past ? 40 : 90;
    case 'application_waiting_owner': return past ? 12 : 70;
    case 'request_open': return 60; // 667 — après une candidature ouverte, avant tout ce qui est fini
    case 'booking_done': return 35;
    case 'booking_closed': return 10;
    case 'application_not_chosen': return 20;
    default: return 5;
  }
}

/** Prénoms et première photo des animaux (lecture seule ; jamais d'autre champ de la fiche). */
async function petsOf(ids) {
  const list = (ids || []).map(idOf).filter((s) => mongoose.Types.ObjectId.isValid(s));
  if (!list.length) return { names: [], photo: '' };
  const Pet = require('../models/Pet');
  const pets = await Pet.find({ _id: { $in: list } }).select('petName avatar photos').lean();
  const byId = new Map(pets.map((p) => [String(p._id), p]));
  const ordered = list.map((id) => byId.get(id)).filter(Boolean);
  const names = ordered.map((p) => String(p.petName || '').trim()).filter(Boolean);
  let photo = '';
  for (const p of ordered) {
    photo = (p.avatar && p.avatar.url) || (Array.isArray(p.photos) && p.photos[0] && p.photos[0].url) || '';
    if (photo) break;
  }
  return { names, photo };
}

/**
 * 667 (Daniel, 14/12 : « bouton Postuler dans la conversation quand un gardien écrit sans avoir postulé ») — demandes
 * EN LIGNE de l'autre personne auxquelles je peux postuler avec mon profil actif et auxquelles je n'ai pas répondu.
 * Mesuré : 13/12, trois gardiens écrivent à une propriétaire et aucun ne postule ; 14/12, même chose. Le propriétaire ne
 * peut choisir qu'une candidature : un message seul ne mène à rien. Coupe-circuit : CHAT_APPLY_667=off.
 */
async function openRequests667({ viewerId, viewerRole, myOids, otherOids, now }) {
  if (String(process.env.CHAT_APPLY_667 || '').trim().toLowerCase() === 'off') return [];
  if (viewerRole !== 'sitter' && viewerRole !== 'walker') return [];
  const Post = require('../models/Post');
  const Application = require('../models/Application');
  const posts = await Post.find({
    ownerId: { $in: otherOids }, postType: 'request', hidden: { $ne: true }, status: { $ne: 'closed' },
    'reservedBy.bookingId': { $in: [null] },
    ...require('./stillLooking2712').feedFilter(), // 2712 — jamais une demande retirée des listes pour silence
    $or: require('../utils/openRequest1111').dateOpenOr(now), // même règle que les listes des prestataires
  }).sort({ startDate: 1, createdAt: -1 }).limit(10).lean();
  if (!posts.length) return [];
  const { serviceFamily } = require('../utils/serviceLocation587');
  const fits = posts.filter((p) => (serviceFamily(p.serviceTypes) === 'walk') === (viewerRole === 'walker'));
  if (!fits.length) return [];
  const applied = await Application.find({
    postId: { $in: fits.map((p) => p._id) }, $or: [{ sitterId: { $in: myOids } }, { walkerId: { $in: myOids } }],
  }).select('postId').lean();
  const done = new Set(applied.map((a) => idOf(a.postId)));
  const left = fits.filter((p) => !done.has(idOf(p)));
  if (!left.length) return [];
  // Même règle que l'envoi : trop loin = refus, donc pas de bouton.
  const me = await require(viewerRole === 'walker' ? '../models/Walker' : '../models/Sitter').findById(viewerId).select('location').lean();
  const { checkApplicantDistance } = require('../utils/applicationDistance1610');
  const out = [];
  for (const p of left) {
    // eslint-disable-next-line no-await-in-loop
    const d = await checkApplicantDistance({ post: p, provider: me }).catch(() => ({ ok: true }));
    if (d.ok) out.push(p);
  }
  // Demandes datées d'abord (la plus proche en tête), « dates à prévoir » ensuite.
  return [...out.filter((p) => p.startDate), ...out.filter((p) => !p.startDate)];
}

/**
 * 28/12/2026 (relevé du contrôle ZOE) — une demande masquée (`hidden: true` : modération, ou demande qui attend l'app)
 * n'existe plus pour un candidat : GET /posts/by-id/:id lui répond 404. Le résumé du fil lui rendait pourtant encore le
 * créneau, le prix et les animaux de cette demande, par sa candidature d'avant le masquage. Tant qu'AUCUNE réservation
 * n'existe, cette candidature ne sort donc plus du résumé côté candidat (ni dans le compte « + N autres demandes »).
 * Le propriétaire garde son résumé ; dès qu'une réservation existe, c'est elle qui parle (elle se lit aussi par ses
 * propres routes). Vaut pour les DEUX routes qui renvoient ce résumé : GET /conversations/:id/context0812 et l'écran de la
 * rencontre (GET /pre-meet667/conversation/:id). Vrai = ne pas montrer cet élément au lecteur.
 * Test : tests/chatContextHidden2812.test.js. Les deux fonctions sont pures : `gone` (demande supprimée) leur est
 * donné, c'est `contextFor` qui le lit en base.
 *
 * 29/12/2026 (contrôles de ZOE, C4, C6, C7, C8) — trois précisions, tests/hiddenRequestRest2912.test.js :
 *   · une réservation refusée, annulée ou remboursée ne protège plus : seule une réservation QUI TIENT garde l'accès ;
 *   · une demande SUPPRIMÉE dont la candidature garde l'identifiant (`gone`) n'existe plus pour PERSONNE, son
 *     propriétaire compris (sa liste de candidatures ne la montre déjà plus : utils/applicationsVisible3110) ;
 *   · `offline2912` = la même question sans regarder qui lit : « cette demande n'est-elle plus en ligne pour les deux ? ».
 *     La rencontre s'appuie dessus (`common2912`) pour ne plus rien rattacher à une telle demande, des deux côtés.
 * « Qui est le propriétaire » se lit ici par PERSONNE (ses trois profils, une seule conversation par paire, v599). Les
 * routes des demandes (postController.hiddenForActor2712, pricingController) le lisent par identifiant EXACT, parce
 * qu'un profil gardien ou promeneur n'y voit jamais ses propres demandes. Deux lectures voulues, pas une seule règle.
 */
const offline2912 = ({ post, booking, gone }) => ((!!post && post.hidden === true) || gone === true)
  && (!booking || DEAD_BOOKING.has(String(booking.status || '')));
const hiddenForCandidate2812 = ({ post, booking, viewerSide, gone }) => viewerSide !== 'owner' && offline2912({ post, booking, gone });

/**
 * Contexte du fil `conversation` pour l'utilisateur `viewerId`. `context` = ce que ce lecteur peut lire.
 * `withInternal2812` (usage SERVEUR seulement) : ajoute `internal2812`, le même calcul sans rien retirer (jamais
 * renvoyé tel quel), et `common2912`, le calcul sans AUCUNE demande hors ligne, quel que soit le lecteur — toujours
 * un sous-ensemble de `context`, donc renvoyable (voir hiddenForCandidate2812).
 * 676 — `threadOfPair676` (vue « par personne ») : donne le fil d'une paire { ownerId, providerId, viewerSide } ; ajoute
 * `thread676` (le fil de la demande affichée, null s'il n'existe pas) et `byThread676` (Map fil → résumé de ce fil seul).
 * @returns {Promise<{forbidden?:true, context:null|object, internal2812?:null|object, common2912?:null|object}>}
 */
async function contextFor({ conversation, viewerId, viewerRole = '', now = new Date(), withInternal2812 = false, threadOfPair676 = null }) {
  const Application = require('../models/Application');
  const Booking = require('../models/Booking');
  const myIds = await identity599.identityIds(viewerId);
  const side = identity599.sideOf(conversation, myIds);
  if (!side.side) return { forbidden: true, context: null };
  const none676 = threadOfPair676 ? { context: null, thread676: null, byThread676: new Map() } : { context: null };
  if (!side.otherIds.length) return none676;
  const otherIds = new Set();
  for (const o of side.otherIds) for (const id of await identity599.identityIds(o)) otherIds.add(String(id));
  for (const id of myIds) otherIds.delete(String(id));
  const A = [...myIds].map(oid).filter(Boolean);
  const B = [...otherIds].map(oid).filter(Boolean);
  if (!A.length || !B.length) return none676;
  const pairs = [
    { ownerId: { $in: A }, sitterId: { $in: B } }, { ownerId: { $in: A }, walkerId: { $in: B } },
    { ownerId: { $in: B }, sitterId: { $in: A } }, { ownerId: { $in: B }, walkerId: { $in: A } },
  ];
  const mine = new Set([...myIds].map(String));
  const POST_FIELDS = 'petId petIds animalCount animalTypes serviceTypes startDate endDate dateMode dayOnly startDay endDay timeFrom timeTo status serviceLocation placeChosen667';
  // 667 — nombre d'animaux de la DEMANDE (modifiable tant que rien n'est payé), sinon celui des fiches jointes.
  const animals667 = (post, petIds) => ({
    animalCount: Number(post && post.animalCount) > 0 ? Number(post.animalCount) : (petIds || []).length,
    animalTypes: Array.isArray(post && post.animalTypes) ? post.animalTypes : [],
  });
  const BOOKING_FIELDS = 'ownerId sitterId walkerId petIds serviceType startDate endDate date timeSlot serviceDay endDay dayOnly status paymentStatus confirmationStatus pricing updatedAt createdAt';
  const [apps, bookings] = await Promise.all([
    Application.find({ archivedAt: null, $or: pairs })
      .sort({ updatedAt: -1 }).limit(20)
      .select('ownerId sitterId walkerId postId bookingId petIds serviceType serviceDate startDate endDate serviceDay endDay timeSlot status pricing priceOffer2211 updatedAt')
      .populate({ path: 'postId', select: `${POST_FIELDS} hidden location` }) // 2812 : + masquée ; 676 : + lieu (fuseau de « garde finie »). Lus pour la règle, jamais renvoyés
      .populate({ path: 'bookingId', select: BOOKING_FIELDS })
      .lean(),
    Booking.find({ $or: pairs }).sort({ updatedAt: -1 }).limit(10).select(BOOKING_FIELDS).lean(),
  ]);

  // 2912 (C4) — demande SUPPRIMÉE : la candidature garde l'identifiant, la lecture jointe rend « rien ». Une seconde
  // lecture, seulement pour ces candidatures-là, dit si un identifiant existe encore (sinon : candidature sans demande).
  const gone2912 = new Set();
  const noPost2912 = apps.filter((a) => !(a.postId && typeof a.postId === 'object' && a.postId._id)).map((a) => a._id);
  if (noPost2912.length) {
    const kept = await Application.find({ _id: { $in: noPost2912 }, postId: { $ne: null } }).select('_id').lean();
    for (const k of kept) gone2912.add(String(k._id));
  }

  // 2912 — une entrée par demande / réservation entre ces deux personnes :
  //   full   = ce qu'on en sait ; alt = la réservation close SEULE, par ses propres champs (voir plus bas) ;
  //   masked = ce lecteur ne lit pas `full` ; off = hors ligne pour les deux (la rencontre ne s'appuie pas dessus).
  const entries = [];
  const plain = (full) => ({ full, alt: null, masked: false, off: false });
  const seenBookings = new Set();
  const pairOf676 = (x, viewerSide) => ({ ownerId: idOf(x.ownerId), providerId: idOf(x.sitterId) || idOf(x.walkerId), viewerSide });
  for (const app of apps) {
    const booking = app.bookingId && typeof app.bookingId === 'object' && app.bookingId._id ? app.bookingId : null;
    if (booking) seenBookings.add(idOf(booking));
    const post = app.postId && typeof app.postId === 'object' && app.postId._id ? app.postId : null;
    const viewerSide = mine.has(idOf(app.ownerId)) ? 'owner' : 'provider';
    const d = describe({ app, booking, post, viewerSide, now });
    const petIds = (booking && booking.petIds && booking.petIds.length ? booking.petIds : null) || (post && (post.petIds && post.petIds.length ? post.petIds : (post.petId ? [post.petId] : []))) || app.petIds || [];
    // 671 (ZOE) — le lieu reste dans le titre après la candidature (« Garde chez toi »).
    const place671 = post ? { serviceLocation: post.serviceLocation || '', placeChosen667: post.placeChosen667 === true } : {};
    // 2812 — demande masquée, pas de réservation : l'élément ne sera pas montré à ce lecteur (marque hors de `d`).
    // 2912 — de même une demande supprimée, ou une réservation qui ne tient plus ; `off` = hors ligne pour les deux.
    const gone = gone2912.has(String(app._id));
    const off = offline2912({ post, booking, gone });
    const at = new Date(app.updatedAt || 0).getTime();
    entries.push({
      full: { d: { ...d, ...animals667(post, petIds), ...place671 }, viewerSide, at, petIds, pair: pairOf676(app, viewerSide) },
      // 2912 (C8) — réservation refusée, annulée ou remboursée sur une demande hors ligne : elle reste dans le résumé par
      // ELLE-MÊME (jour, prix, animaux de la réservation, « voir la réservation »), sans plus rien de la demande.
      alt: off && booking ? { d: { ...describe({ booking, viewerSide, now }), ...animals667(null, booking.petIds) }, viewerSide, at, petIds: booking.petIds || [], pair: pairOf676(app, viewerSide) } : null,
      masked: hiddenForCandidate2812({ post, booking, viewerSide, gone }) || (gone && off),
      off,
    });
  }
  for (const booking of bookings) {
    if (seenBookings.has(idOf(booking))) continue;
    const viewerSide = mine.has(idOf(booking.ownerId)) ? 'owner' : 'provider';
    const d = describe({ booking, viewerSide, now });
    entries.push(plain({ d: { ...d, ...animals667(null, booking.petIds) }, viewerSide, at: new Date(booking.updatedAt || booking.createdAt || 0).getTime(), petIds: booking.petIds || [], pair: pairOf676(booking, viewerSide) }));
  }
  // 667 — sa demande en ligne, pas encore de candidature de ma part. Jamais bloquant.
  let open667 = [];
  try {
    open667 = await openRequests667({ viewerId, viewerRole: String(viewerRole || '').toLowerCase(), myOids: A, otherOids: B, now });
  } catch (e) {
    require('../utils/logger').warn(`[chatContext0812] demandes ouvertes illisibles : ${e && e.message}`);
  }
  for (const [i667, post] of open667.entries()) {
    const d = describe({ post, viewerSide: 'provider', now });
    entries.push(plain({
      d: {
        ...d, state: 'request_open', awaiting: 'provider', nextAction: 'apply', providerRole: String(viewerRole).toLowerCase(),
        serviceLocation: post.serviceLocation || '', placeChosen667: post.placeChosen667 === true,
        ...animals667(post, post.petIds && post.petIds.length ? post.petIds : (post.petId ? [post.petId] : [])),
      },
      viewerSide: 'provider',
      at: -i667, // ordre d'openRequests667
      petIds: post.petIds && post.petIds.length ? post.petIds : (post.petId ? [post.petId] : []),
      pair: { ownerId: idOf(post.ownerId), providerId: String(viewerId), viewerSide: 'provider' },
    }));
  }
  const build2812 = async (list) => {
    if (!list.length) return null;
    list.sort((x, y) => (rankOf(y.d, now) - rankOf(x.d, now)) || (y.at - x.at));
    const best = list[0];
    const pets = await petsOf(best.petIds);
    return {
      ...best.d,
      viewerSide: best.viewerSide,
      petNames: pets.names,
      petPhoto: pets.photo,
      // Nombre d'autres demandes entre ces deux personnes (l'app peut dire « + 1 autre demande »).
      others: list.length - 1,
    };
  };
  const pick = (fn) => entries.map(fn).filter(Boolean);
  // 2812 — ce que le lecteur peut lire : sans les candidatures d'une demande masquée (ni dans le compte des autres).
  const context = await build2812(pick((e) => (e.masked ? e.alt : e.full)));
  if (threadOfPair676) {
    const byThread = new Map();
    const shown = pick((e) => (e.masked ? e.alt : e.full)).sort((x, y) => (rankOf(y.d, now) - rankOf(x.d, now)) || (y.at - x.at));
    for (const e of shown) {
      const t = threadOfPair676(e.pair);
      if (t) byThread.set(t, [...(byThread.get(t) || []), e]);
    }
    const byThread676 = new Map();
    // eslint-disable-next-line no-await-in-loop
    for (const [t, list] of byThread) byThread676.set(t, await build2812(list));
    return { context, thread676: shown.length ? threadOfPair676(shown[0].pair) : null, byThread676 };
  }
  if (!withInternal2812) return { context };
  return {
    context,
    internal2812: entries.some((e) => e.masked) ? await build2812(pick((e) => e.full)) : context,
    // 2912 — sans aucune demande hors ligne, pour les deux (jamais plus que ce que `context` dit à ce lecteur).
    common2912: entries.some((e) => e.off && !e.masked) ? await build2812(pick((e) => (e.off ? e.alt : e.full))) : context,
  };
}

module.exports = { contextFor, describe, rankOf, slotOf, dayOf };
