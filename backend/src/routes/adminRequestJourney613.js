/**
 * 04/10/2026 (ADA, v613, demande de Daniel) — « dans l'admin, on peut voir si
 * l'annonce a été contactée ? une case » puis « chaque demande, je sais s'il
 * y a des contacts, si c'est validé ou pas, etc. ».
 *
 * Le PARCOURS d'une demande, en LECTURE SEULE (aucune écriture, aucune action
 * sur l'argent, aucune relance, aucune adresse e-mail renvoyée) :
 *   1 Publiée            Post.createdAt
 *   2 Prévenus N         Notification { data.postId, type new_request_* }
 *   3 Ont ouvert N       idem, readAt non nul
 *   4 Contacts N         ⚠️ LIEN INDIRECT : une conversation n'est PAS rattachée
 *                        à une demande (Conversation = ownerId + sitterId|walkerId,
 *                        Message sans postId). On compte les conversations de ce
 *                        propriétaire où un prestataire a écrit DEPUIS la
 *                        publication. `contacts.linked = false` le signale.
 *   5 Candidatures N     Application.postId
 *   6 Validée / refusée  Application.status accepted|rejected (+ Booking)
 *   7 Payée              Booking (Application.bookingId ou Post.reservedBy.bookingId) :
 *                        paymentStatus/paidAt, pricing.totalPrice, pricing.commission
 *   8 Fin                Booking completed / cancelled / refunded, ou date de la
 *                        prestation dépassée sans validation → expirée
 *
 * 16/10/2026 (ADA, demande de Daniel) : en plus, pour chaque demande
 *   · serviceEnd / walkDurationMinutes / serviceTimeZone (fuseau de la ville de
 *     la demande, d'après ses coordonnées ; null = afficher en UTC) → l'admin
 *     montre « Prestation du … au … » ;
 *   · visibility : en ligne pour les prestataires, ou retirée (réservée,
 *     prestation finie, fermée, masquée) avec la date de suppression prévue
 *     (postCleanupScheduler : 48 h après la fin) ;
 *   · détail : distance (km) de chaque prestataire prévenu et de chaque
 *     candidat par rapport à la demande (ex. « Busan · 11 000 km »).
 *
 *   GET /admin/requests613/summary?ids=a,b,c   (50 au plus) → { items: { id: résumé } }
 *   GET /admin/requests613/live?limit=10       → demandes des VRAIS comptes, en ligne,
 *        plus récentes d'abord + compteurs (ouvertes / avec candidature / validées / payées)
 *   GET /admin/requests613/:postId/journey     → détail : prévenus, candidatures,
 *        contacts, réservation (chaque personne : prénom, rôle, ville, type de compte)
 */
const express = require('express');
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middleware/auth');
const { auditAdmin } = require('../middleware/auditAdmin');
const logger = require('../utils/logger');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin'), auditAdmin];

const NOTIF_TYPES = ['new_request_nearby', 'new_request_for_you'];
const INTERNAL_EMAIL_RE = /(^hopetsit@|^dadaciao84@|@invalid\.example)/i;
const isId = (s) => /^[a-f0-9]{24}$/i.test(String(s || ''));
const oid = (s) => new mongoose.Types.ObjectId(String(s));
const M = () => ({
  Post: require('../models/Post'),
  Owner: require('../models/Owner'),
  Sitter: require('../models/Sitter'),
  Walker: require('../models/Walker'),
  Notification: require('../models/Notification'),
  Application: require('../models/Application'),
  Booking: require('../models/Booking'),
  Conversation: require('../models/Conversation'),
  Message: require('../models/Message'),
});

function plainEmail(stored) {
  let e = stored;
  try { e = require('../utils/encryption').decrypt(stored); } catch (_) { /* en clair */ }
  return String(e || '').toLowerCase().trim();
}
/** 'test' (+test) | 'staff' (isStaff, hopetsit@, dadaciao84@, sonde) | 'real'. */
function kindOf(doc) {
  if (!doc) return 'real';
  const email = plainEmail(doc.email);
  if (require('../utils/testAccount2809').TEST_EMAIL_RE.test(email)) return 'test';
  if (doc.isStaff === true || INTERNAL_EMAIL_RE.test(email)) return 'staff';
  return 'real';
}
const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const cityOf = (d) => (d && ((d.location && d.location.city) || d.city || d.coverageCity)) || '';
const DIST = require('../utils/applicationDistance1610');
const CUR = require('../utils/applicationCurrency1610');
/** Tarif affiché du prestataire : { amount, unit: 'day'|'hour'|'week'|'month'|'walk', minutes? }. */
/**
 * 2810 (ZOE) — tarif AFFICHÉ d'une candidature : celui que la candidature applique (tarif et unité
 * stockés : 30 €/visite), pas le tarif jour du profil (Agnès apparaissait « 60 €/jour » sur une demande
 * de visites facturée 15 × 30 €). « Tarif à venir » → null ; ancienne candidature sans unité → profil.
 */
function appliedRateOf(pricing, pr) {
  const p = pricing || {};
  if (p.stale === true) return null;
  if (Number(p.appliedRate) > 0 && p.unit) return { amount: Number(p.appliedRate), unit: p.unit };
  return (pr && pr.rate) || null;
}
/** 2810 (ZOE) — ordre de who[] : en attente avec prix d'abord, puis le reste, chacun par date. */
function whoOrder(list) {
  const rank = (x) => {
    const p = x.pricing || {};
    if (x.status === 'pending' && p.stale !== true && p.indicative !== true && Number(p.totalPrice) > 0) return 0;
    if (x.status === 'pending') return 1;
    return 2;
  };
  return list.map((x, i) => ({ x, i })).sort((u, v) => (rank(u.x) - rank(v.x)) || (u.i - v.i)).map((o) => o.x);
}
function rateOf(d) {
  if (!d) return null;
  if (d.dailyRate > 0) return { amount: d.dailyRate, unit: 'day' };
  if (d.hourlyRate > 0) return { amount: d.hourlyRate, unit: 'hour' };
  if (d.weeklyRate > 0) return { amount: d.weeklyRate, unit: 'week' };
  if (d.monthlyRate > 0) return { amount: d.monthlyRate, unit: 'month' };
  const w = (Array.isArray(d.walkRates) ? d.walkRates : []).find((r) => r && r.enabled !== false && r.basePrice > 0);
  return w ? { amount: w.basePrice, unit: 'walk', minutes: w.durationMinutes || null } : null;
}
const PURGE_GRACE_MS = 48 * 60 * 60 * 1000; // postCleanupScheduler.GRACE_MS
let timeZoneFor = () => null;
try { ({ timeZoneFor } = require('../services/plushService607')); } catch (_) { /* sans fuseau */ }

/** Charge prénom / ville / type de compte → Map "role:id". */
async function people(byRole) {
  const out = new Map();
  const models = M();
  const MOD = { owner: models.Owner, sitter: models.Sitter, walker: models.Walker };
  await Promise.all(Object.entries(byRole).map(async ([role, ids]) => {
    const list = [...new Set(ids.filter(isId).map(String))];
    if (!list.length || !MOD[role]) return;
    const docs = await MOD[role].find({ _id: { $in: list } })
      .select('name email isStaff city coverageCity location.city location.coordinates currency country countryCode hourlyRate dailyRate weeklyRate monthlyRate walkRates visitRate visitDurationMinutes').lean();
    for (const d of docs) {
      out.set(`${role}:${d._id}`, { name: firstName(d.name), city: cityOf(d), country: String(d.country || '').toUpperCase(), kind: kindOf(d), coords: DIST.profileCoords(d), currency: CUR.resolveCurrency(d).currency, currencyStored: CUR.currencyOf(d), currencyInferred: CUR.resolveCurrency(d).inferred, rate: rateOf(d) });
    }
  }));
  return out;
}

const serviceDateOf = (p) => p.startDate || null;
const serviceEndOf = (p) => p.endDate || p.startDate || null;

function bookingStage(b) {
  if (!b) return { payment: { state: 'none' }, end: null };
  const refunded = b.status === 'refunded' || ['refunded', 'refund'].includes(b.paymentStatus);
  const paid = !refunded && (b.paymentStatus === 'paid' || ['paid', 'completed'].includes(b.status) || !!b.paidAt);
  const pr = b.pricing || {};
  const payment = {
    state: refunded ? 'refunded' : (paid ? 'paid' : 'unpaid'),
    amount: typeof pr.totalPrice === 'number' ? pr.totalPrice : null,
    commission: typeof pr.commission === 'number' ? pr.commission : null,
    currency: pr.currency || 'EUR',
    at: b.paidAt || null,
  };
  let end = null;
  if (b.status === 'completed') end = { state: 'completed', at: b.ownerConfirmedAt || b.serviceEndedAt || b.updatedAt || null };
  else if (b.status === 'cancelled' || refunded) end = { state: 'cancelled', at: b.cancelledAt || b.refundedAt || b.updatedAt || null };
  return { payment, end, bookingStatus: b.status };
}

/**
 * Calcule le parcours de plusieurs demandes en un minimum de requêtes.
 * @returns Map postId → résumé
 */
async function journeys(posts, { now = new Date(), detail = false } = {}) {
  const { Notification, Application, Booking, Conversation, Message } = M();
  const ids = posts.map((p) => String(p._id));
  const out = new Map();
  if (!ids.length) return out;

  const [notifs, apps] = await Promise.all([
    Notification.find({ 'data.postId': { $in: ids }, type: { $in: NOTIF_TYPES } })
      .select('data.postId type recipientRole recipientId createdAt readAt autoReadAt').sort({ createdAt: 1 }).lean(),
    Application.find({ postId: { $in: ids.map(oid) } })
      .select('postId sitterId walkerId status bookingId createdAt updatedAt pricing.totalPrice pricing.currency pricing.indicative pricing.appliedRate pricing.unit pricing.quantity pricing.stale').sort({ createdAt: 1 }).lean(),
  ]);

  const bookingIds = new Set();
  for (const a of apps) if (a.bookingId) bookingIds.add(String(a.bookingId));
  for (const p of posts) if (p.reservedBy && p.reservedBy.bookingId) bookingIds.add(String(p.reservedBy.bookingId));
  const bookings = bookingIds.size
    ? await Booking.find({ _id: { $in: [...bookingIds].map(oid) } })
      .select('status paymentStatus paidAt pricing.totalPrice pricing.commission pricing.currency agreedAt acceptedAt cancelledAt refundedAt ownerConfirmedAt serviceEndedAt updatedAt sitterId walkerId').lean()
    : [];
  const bookingById = new Map(bookings.map((b) => [String(b._id), b]));

  // Contacts (lien indirect) : conversations des propriétaires concernés,
  // dernier message d'un prestataire par conversation.
  const ownerIds = [...new Set(posts.map((p) => String(p.ownerId && (p.ownerId._id || p.ownerId))).filter(isId))];
  const convs = ownerIds.length
    ? await Conversation.find({ ownerId: { $in: ownerIds.map(oid) } }).select('ownerId sitterId walkerId').lean()
    : [];
  let lastProviderMsg = new Map();
  if (convs.length) {
    const agg = await Message.aggregate([
      { $match: { conversationId: { $in: convs.map((c) => c._id) }, senderRole: { $in: ['sitter', 'walker'] } } },
      { $group: { _id: '$conversationId', last: { $max: '$createdAt' }, first: { $min: '$createdAt' } } },
    ]);
    lastProviderMsg = new Map(agg.map((r) => [String(r._id), r]));
  }

  const peopleWanted = { owner: [], sitter: [], walker: [] };
  for (const p of posts) peopleWanted.owner.push(String(p.ownerId && (p.ownerId._id || p.ownerId)));
  for (const a of apps) {
    if (a.sitterId) peopleWanted.sitter.push(String(a.sitterId));
    if (a.walkerId) peopleWanted.walker.push(String(a.walkerId));
  }
  if (detail) {
    for (const n of notifs) if (peopleWanted[n.recipientRole]) peopleWanted[n.recipientRole].push(String(n.recipientId));
    for (const c of convs) {
      if (c.sitterId) peopleWanted.sitter.push(String(c.sitterId));
      if (c.walkerId) peopleWanted.walker.push(String(c.walkerId));
    }
  }
  const who = await people(peopleWanted);
  const person = (role, id) => ({ role, id: String(id), ...(who.get(`${role}:${id}`) || { name: '', city: '', kind: 'real', coords: null }) });
  // Distance (km) d'un profil à la demande, d'après les coordonnées de l'annonce.
  const kmTo = (p, pr) => (pr && pr.coords ? DIST.distanceKm(p, { location: { coordinates: [pr.coords.lng, pr.coords.lat] } }) : null);

  for (const p of posts) {
    const pid = String(p._id);
    const ownerId = String(p.ownerId && (p.ownerId._id || p.ownerId));
    const n = notifs.filter((x) => String(x.data && x.data.postId) === pid);
    const a = apps.filter((x) => String(x.postId) === pid);
    const published = new Date(p.createdAt);

    const contactConvs = convs.filter((c) => {
      if (String(c.ownerId) !== ownerId) return false;
      const m = lastProviderMsg.get(String(c._id));
      return m && new Date(m.last) >= published;
    });

    const accepted = a.filter((x) => x.status === 'accepted');
    const rejected = a.filter((x) => x.status === 'rejected');
    const acc = accepted.length ? accepted[accepted.length - 1] : null;
    const bookingId = (p.reservedBy && p.reservedBy.bookingId && String(p.reservedBy.bookingId))
      || (acc && acc.bookingId && String(acc.bookingId)) || null;
    const booking = bookingId ? bookingById.get(bookingId) || null : null;
    const bs = bookingStage(booking);

    let decision = { state: 'none' };
    if (acc) {
      const role = acc.walkerId ? 'walker' : 'sitter';
      const pr = person(role, acc.walkerId || acc.sitterId);
      decision = { state: 'accepted', at: (booking && (booking.agreedAt || booking.acceptedAt)) || acc.updatedAt || null, by: { name: pr.name, role, kind: pr.kind } };
    } else if (a.length && rejected.length === a.length) {
      decision = { state: 'refused', at: rejected[rejected.length - 1].updatedAt || null };
    }

    const svcEnd = serviceEndOf(p);
    let end = bs.end || { state: 'none' };
    if (end.state === 'none' && decision.state !== 'accepted') {
      // 05/12 (BOB, signalé par Daniel : la demande de Derek, publiée la veille au soir à New York pour le lendemain,
      // n'apparaissait pas) — les dates sont à minuit UTC : une demande « pour aujourd'hui » était dite expirée dès
      // minuit UTC alors que les prestataires la voient encore (marge du jour de début, utils/openRequest1111).
      if ((svcEnd && new Date(svcEnd) < now && !stillProposed(p, now)) || p.status === 'closed') {
        end = { state: 'expired', at: svcEnd || p.closedAt || null };
      }
    }

    let status;
    if (end.state === 'completed') status = 'completed';
    else if (end.state === 'cancelled') status = 'cancelled';
    else if (bs.payment.state === 'paid') status = 'paid';
    else if (decision.state === 'accepted') status = 'accepted';
    else if (end.state === 'expired') status = 'expired';
    else if (a.length) status = 'applied';
    else status = 'waiting';

    // 04/10 (BOB) — compter des PERSONNES, pas des notifications : après une
    // relance (resend), 13 promeneurs = 23 notifications pour la même demande.
    const notifiedPeople = new Set(n.map((x) => String(x.recipientId)));
    const readPeople = new Set(n.filter((x) => x.readAt && !x.autoReadAt).map((x) => String(x.recipientId)));
    const readCount = readPeople.size;
    let color;
    if (a.length) color = 'green';
    else if (!n.length) color = 'red';
    else if (!readCount) color = 'orange';
    else color = 'yellow';

    const ownerP = person('owner', ownerId);
    const center = DIST.postCenter(p);
    const visibility = visibilityOf(p, { svcEnd, decision, bs, now });
    const item = {
      postId: pid,
      owner: { id: ownerId, name: ownerP.name, kind: ownerP.kind },
      city: (p.location && p.location.city) || '',
      country: (p.location && p.location.country ? String(p.location.country).toUpperCase() : '') || ownerP.country || '',
      applicationsAt: a.map((x) => x.createdAt),
      serviceTypes: p.serviceTypes || [],
      serviceDate: serviceDateOf(p),
      serviceEnd: p.endDate || null,
      walkDurationMinutes: typeof p.walkDurationMinutes === 'number' ? p.walkDurationMinutes : null,
      // 620 (ZOE, relevé ADA) — mode de dates, visites/jour, animaux, code postal, budget.
      dateMode: require('../utils/pricingEngine620').effectiveDateMode(p),
      visitsPerDay: [1, 2].includes(Number(p.visitsPerDay)) ? Number(p.visitsPerDay) : null,
      animalTypes: Array.isArray(p.animalTypes) ? p.animalTypes : [],
      animalCount: typeof p.animalCount === 'number' ? p.animalCount : 0,
      postalCode: (p.location && p.location.postalCode) || '',
      price: Number(p.budget) > 0 ? { amount: Number(p.budget), currency: p.budgetCurrency || '' } : null,
      // 09/11 (ADA) — horaires « HH:MM » et « propriétaire sans voiture » quand la demande les porte (sinon '' / false).
      timeFrom: typeof p.timeFrom === 'string' ? p.timeFrom : '',
      timeTo: typeof p.timeTo === 'string' ? p.timeTo : '',
      ownerNoCar: p.ownerNoCar === true,
      foodProvided: require('../utils/postExtras1011').publicExtras(p).foodProvided, // 639 — true / false / null (non précisé)
      serviceTimeZone: center ? timeZoneFor(center.lat, center.lng) : null,
      hasPosition: !!center,
      applyMaxKm: DIST.maxKm(), // 16/10 (Daniel) : 200 km
      visibility,
      hidden: p.hidden === true,
      // 2712 — propriétaire muet : question posée / demande retirée des listes des gardiens / réponse (null = rien).
      silent2712: (p.silentAsked2712At || p.silentMasked2712At || p.silentAnswer2712) ? { askedAt: p.silentAsked2712At || null, maskedAt: p.silentMasked2712At || null, answer: p.silentAnswer2712 || '' } : null,
      status,
      color,
      stages: {
        published: { at: p.createdAt },
        notified: { count: notifiedPeople.size, notifications: n.length },
        opened: { count: readCount },
        contacts: { count: contactConvs.length, linked: false },
        applications: {
          count: a.length,
          pending: a.filter((x) => x.status === 'pending').length,
          accepted: accepted.length,
          rejected: rejected.length,
          // 2810 (ZOE, ordre de BOB) — candidatures en attente AVEC un prix total (choisissables) /
          // « tarif à venir ». Avant, who[] = 5 premières par date : sur la demande de Marine, la
          // 6e candidate (Agnès, 540 €, la seule avec un prix) était invisible → « aucun prix ».
          pricedPending: a.filter((x) => x.status === 'pending' && x.pricing && x.pricing.stale !== true && x.pricing.indicative !== true && Number(x.pricing.totalPrice) > 0).length,
          ratePending: a.filter((x) => x.status === 'pending' && x.pricing && x.pricing.stale === true).length,
          who: whoOrder(a).slice(0, 5).map((x) => {
            const role = x.walkerId ? 'walker' : 'sitter';
            const pr = person(role, x.walkerId || x.sitterId);
            // 620 (ZOE, relevé ADA) — tarif, total (null = indicatif, en attente des dates) et statut.
            const pricing = x.pricing || {};
            return {
              // 2810 (BOB) — id de la candidature : lien direct « Choisir et payer » (SMS aux contacts pub).
              applicationId: String(x._id),
              name: pr.name, role, kind: pr.kind, km: kmTo(p, pr),
              // 620b (ZOE, 24/10) — `stale` : la demande a changé de service et le prestataire n'a pas de
              // tarif pour le nouveau → « tarif à venir » (pas de tarif à afficher, total null).
              rate: appliedRateOf(pricing, pr),
              total: typeof pricing.totalPrice === 'number' ? pricing.totalPrice : null,
              currency: pricing.currency || pr.currency || 'EUR',
              indicative: pricing.indicative === true,
              stale: pricing.stale === true,
              status: x.status,
            };
          }),
        },
        decision,
        payment: bs.payment,
        end,
      },
    };
    if (detail) {
      item.notified = n.map((x) => {
        const pr = person(x.recipientRole, x.recipientId);
        return { id: String(x.recipientId), name: pr.name, role: x.recipientRole, city: pr.city, kind: pr.kind, km: kmTo(p, pr), at: x.createdAt, read: !!x.readAt && !x.autoReadAt, readAt: (!x.autoReadAt && x.readAt) || null, targeted: x.type === 'new_request_for_you' };
      });
      // 612 (ZOE) — prévenus PAR CANAL, lus dans le registre des alertes (null pour
      // une annonce d'avant le 612 : seule la cloche en garde la trace).
      try {
        const sum = await require('../services/requestAlert612').channelSummary(p._id);
        item.alertChannels = sum.people
          ? { people: sum.people, bell: sum.bell, push: sum.push, email: sum.email, emailUnsubscribed: sum.emailUnsubscribed, pushNoToken: sum.pushNoToken }
          : null;
      } catch (_) { item.alertChannels = null; }
      item.applications = a.map((x) => {
        const role = x.walkerId ? 'walker' : 'sitter';
        const pr = person(role, x.walkerId || x.sitterId);
        // 16/10 — devise de la fiche du candidat vs devise du propriétaire, tarif
        // affiché, et total STOCKÉ sur la candidature (= ce que l'acceptation
        // facturerait : pricing recopié tel quel dans la réservation).
        const ownerCurrency = ownerP.currency || 'EUR';
        const pricing = x.pricing || {};
        return {
          name: pr.name, role, city: pr.city, kind: pr.kind, km: kmTo(p, pr), tooFar: (() => { const k = kmTo(p, pr); const m = DIST.maxKm(); return m > 0 && typeof k === 'number' && k > m; })(),
          status: x.status, at: x.createdAt, updatedAt: x.updatedAt,
          currency: pr.currency || null, currencyStored: pr.currencyStored || null, currencyInferred: !!pr.currencyInferred, ownerCurrency, currencyMismatch: !!pr.currency && pr.currency !== ownerCurrency,
          // 2410 (ZOE, relevé ADA) — même lecture que who[] : tarif indicatif appliqué, « tarif à venir » (stale → rate null).
          rate: appliedRateOf(pricing, pr),
          total: typeof pricing.totalPrice === 'number' ? pricing.totalPrice : null, totalCurrency: pricing.currency || ownerCurrency,
          indicative: pricing.indicative === true, stale: pricing.stale === true,
        };
      });
      item.contacts = await Promise.all(contactConvs.map(async (c) => {
        const role = c.walkerId ? 'walker' : 'sitter';
        const pr = person(role, c.walkerId || c.sitterId);
        const count = await Message.countDocuments({ conversationId: c._id, senderRole: role, createdAt: { $gte: published } });
        return { name: pr.name, role, city: pr.city, kind: pr.kind, messages: count, lastAt: lastProviderMsg.get(String(c._id)).last };
      }));
      item.booking = booking ? { status: booking.status, paymentStatus: booking.paymentStatus || null } : null;
    }
    out.set(pid, item);
  }
  return out;
}

const POST_FIELDS = 'silentAsked2712At silentMasked2712At silentAnswer2712 ownerId postType location serviceTypes startDate endDate walkDurationMinutes createdAt hidden bannedAt status closedAt reservedBy'
  + ' dateMode visitsPerDay animalTypes animalCount budget budgetCurrency' // 620 (ZOE, relevé ADA)
  + ' timeFrom timeTo ownerNoCar foodProvided'; // 09/11 (ADA) — précisions du formulaire (horaires, propriétaire sans voiture), lecture seule

/**
 * 16/10 — ce que voient les prestataires (feed /posts/requests et PawMap), et
 * quand l'annonce sera supprimée (postCleanupScheduler : 48 h après la fin).
 *   state : 'online' | 'reserved' | 'expired' | 'closed' | 'hidden'
 */
/** 05/12 (BOB) — vrai tant que la demande datée est encore proposée aux prestataires (même règle que le feed et la PawMap). */
function stillProposed(p, now) {
  if (!p || p.status === 'closed' || p.hidden === true || !(p.startDate || p.endDate)) return false;
  return require('../utils/openRequest1111').isDateOpen(p, now);
}

function visibilityOf(p, { svcEnd, decision, bs, now }) {
  const endAt = svcEnd ? new Date(svcEnd) : null;
  const deleteAt = (from) => (from ? new Date(new Date(from).getTime() + PURGE_GRACE_MS) : null);
  if (p.hidden === true) return { state: 'hidden', since: p.bannedAt || null, deleteAt: deleteAt(p.closedAt || endAt) };
  if (p.status === 'closed') return { state: 'closed', since: p.closedAt || null, deleteAt: deleteAt(p.closedAt || endAt) };
  const reserved = !!(p.reservedBy && p.reservedBy.bookingId) || decision.state === 'accepted' || (bs && bs.payment && bs.payment.state === 'paid');
  if (reserved) return { state: 'reserved', since: (p.reservedBy && p.reservedBy.reservedAt) || decision.at || null, deleteAt: deleteAt(endAt) };
  if (endAt && endAt < now && !stillProposed(p, now)) return { state: 'expired', since: endAt, deleteAt: deleteAt(endAt) };
  // 27/11 (BOB, ordre de Daniel « seulement les annonces valides en cours ») — même règle que la PawMap et le feed
  // (utils/openRequest1111) : jour de début passé = plus proposée aux prestataires. Avant, l'admin la disait « en ligne »
  // jusqu'à sa date de fin. Une demande sans aucune date reste « online » (règle inchangée côté prestataires).
  if (!require('../utils/openRequest1111').isDateOpen(p, now)) return { state: 'started', since: p.startDate || null, until: endAt, deleteAt: deleteAt(endAt) };
  return { state: 'online', since: p.createdAt || null, until: endAt, deleteAt: deleteAt(endAt) };
}

router.get('/summary', requireAdmin, async (req, res) => {
  try {
    const ids = String(req.query.ids || '').split(',').map((s) => s.trim()).filter(isId).slice(0, 50);
    if (!ids.length) return res.json({ items: {} });
    const { Post } = M();
    const posts = await Post.find({ _id: { $in: ids.map(oid) }, postType: 'request' }).select(POST_FIELDS).lean();
    const map = await journeys(posts);
    res.json({ items: Object.fromEntries(map) });
  } catch (e) {
    logger.error('[admin/requests613/summary]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * 16/12/2026 (BOB, 1er vrai paiement : Craig → Alex, Dallas) — RÉSERVATIONS DIRECTES : le propriétaire réserve depuis
 * le profil d'un gardien, sans publier de demande. Elles n'apparaissaient nulle part dans « Demandes » ni « Ont payé ».
 * Vrais comptes des DEUX côtés, sans candidature liée à une demande, 60 derniers jours, annulées et refusées exclues.
 */
async function directBookings1612({ now = new Date(), tz = 'Europe/Paris' } = {}) {
  const { Booking, Application, Owner, Sitter, Walker } = M();
  const rows = await Booking.find({ createdAt: { $gte: new Date(now.getTime() - 60 * 86400000) }, status: { $nin: ['cancelled', 'rejected'] } })
    .select('ownerId sitterId walkerId petIds serviceType startDate endDate status paymentStatus paidAt createdAt pricing').sort({ createdAt: -1 }).limit(300).lean();
  const out = { total: 0, paid: 0, paidToday: 0, items: [] };
  if (!rows.length) return out;
  const linked = new Set((await Application.find({ bookingId: { $in: rows.map((r) => r._id) }, postId: { $ne: null } }).select('bookingId').lean()).map((a) => String(a.bookingId)));
  const load = async (Model, ids) => new Map((await Model.find({ _id: { $in: ids.filter(Boolean) } }).select('name email isStaff city location').lean()).map((d) => [String(d._id), d]));
  const [owners, sitters, walkers] = await Promise.all([load(Owner, rows.map((r) => r.ownerId)), load(Sitter, rows.map((r) => r.sitterId)), load(Walker, rows.map((r) => r.walkerId))]);
  const t0 = dayStartIn(tz, now).getTime();
  for (const r of rows) {
    const o = owners.get(String(r.ownerId));
    const p = r.walkerId ? walkers.get(String(r.walkerId)) : sitters.get(String(r.sitterId));
    if (linked.has(String(r._id)) || !o || !p || kindOf(o) !== 'real' || kindOf(p) !== 'real') continue;
    const paid = r.paymentStatus === 'paid';
    const pr = r.pricing || {};
    out.total += 1;
    if (paid) { out.paid += 1; if (r.paidAt && new Date(r.paidAt).getTime() >= t0) out.paidToday += 1; }
    out.items.push({
      bookingId: String(r._id), owner: firstName(o.name), provider: firstName(p.name), role: r.walkerId ? 'walker' : 'sitter',
      city: cityOf(p) || cityOf(o), animals: (r.petIds || []).length, serviceType: r.serviceType || '', startDate: r.startDate || null, endDate: r.endDate || null,
      status: r.status, paid, paidAt: r.paidAt || null, createdAt: r.createdAt,
      total: typeof pr.totalPrice === 'number' ? pr.totalPrice : null, commission: typeof pr.commission === 'number' ? pr.commission : null, currency: pr.currency || 'EUR',
    });
  }
  return out;
}
const safeDirect1612 = async (o) => { try { return await directBookings1612(o); } catch (e) { logger.warn(`[admin/requests613] réservations directes : ${e && e.message}`); return null; } };

// 27/12/2026 (SAM, ordres de Daniel) — LECTURE SEULE : demandes qui attendent l'app (« app obligatoire ») et propriétaires
// muets (« Tu cherches toujours ? ») : compteurs + ce que ferait le prochain passage. Aucun nom, aucune adresse.
router.get('/suivi-2712', requireAdmin, async (req, res) => {
  try {
    const { Post } = M();
    const appOnly = require('../utils/appOnly2712');
    const since7 = new Date(Date.now() - 7 * 86400000);
    const [waitingApp, activated7, held7] = await Promise.all([
      Post.countDocuments({ hidden: true, hiddenWhy2712: 'app', status: { $ne: 'closed' } }),
      Post.countDocuments({ appActivated2712At: { $gte: since7 } }),
      Post.countDocuments({ appPending2712At: { $gte: since7 } }),
    ]);
    return res.json({
      appOnly: { enabled: appOnly.enabled(), waitingApp, last7d: { startedOnSite: held7, putOnlineByApp: activated7 } },
      stillLooking: await require('../services/stillLooking2712').stats(),
    });
  } catch (e) {
    return res.status(500).json({ error: 'Unable to read.' });
  }
});

router.get('/live', requireAdmin, async (req, res) => {
  try {
    // 23/10 (BOB, demande de Daniel « je veux voir toutes les annonces en ligne ») : plafond 50 → 500,
    // l'accueil de l'admin demande limit=500 et montre chaque annonce avec son suivi.
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const { Post } = M();
    const posts = await Post.find({ postType: 'request', hidden: { $ne: true } })
      .sort({ createdAt: -1 }).limit(500).select(POST_FIELDS).lean();
    const map = await journeys(posts);
    const real = [...map.values()].filter((x) => x.owner.kind === 'real');
    const excluded = map.size - real.length;
    const counters = {
      total: real.length,
      online: real.filter((x) => x.visibility && x.visibility.state === 'online').length, // 23/10 (BOB) — visibles par les prestataires
      open: real.filter((x) => ['waiting', 'applied'].includes(x.status)).length,
      withApplications: real.filter((x) => x.stages.applications.count > 0).length,
      accepted: real.filter((x) => x.stages.decision.state === 'accepted').length,
      paid: real.filter((x) => x.stages.payment.state === 'paid').length,
      // 08/12 (essai réel de Daniel) : un paiement fait par un compte interne restait invisible
      // (« Ont payé 0 »). On le compte à part pour que l'admin le montre sans fausser les vrais chiffres.
      paidTest: [...map.values()].filter((x) => x.owner.kind !== 'real' && x.stages.payment.state === 'paid').length,
    };
    const direct = await safeDirect1612({ tz: String(req.query.tz || 'Europe/Paris') }); // null = non lu, jamais un faux 0
    res.json({ counters, excludedTestOrStaff: excluded, items: real.slice(0, limit), direct });
  } catch (e) {
    logger.error('[admin/requests613/live]', e);
    res.status(500).json({ error: e.message });
  }
});

/**
 * 16/10/2026 (ADA, demande de Daniel « observer les publications d'un coup d'œil ») —
 * GET /admin/requests613/board?limit=100&tz=Europe/Paris
 *   → compteurs du jour / de la veille / 7 j / 7 j précédents (publiées, prévenus,
 *     candidatures, validées, payées, expirées sans validation), heure du relevé,
 *     et les demandes des VRAIS comptes (masquées comprises : « retirée »), plus
 *     récentes d'abord. Lecture seule.
 */
function dayStartIn(tz, now) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).reduce((o, x) => { o[x.type] = x.value; return o; }, {});
    const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    const offset = asUtc - now.getTime(); // décalage du fuseau à cet instant
    return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day) - offset);
  } catch (_) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
}
function boardCounters(items, now, tz) {
  const DAY = 86400000;
  const t0 = dayStartIn(tz, now);
  const windows = {
    today: [t0, now], yesterday: [new Date(t0 - DAY), t0],
    d7: [new Date(now - 7 * DAY), now], prev7: [new Date(now - 14 * DAY), new Date(now - 7 * DAY)],
  };
  const inW = (d, w) => { if (!d) return false; const t = new Date(d).getTime(); return t >= w[0].getTime() && t < w[1].getTime(); };
  const out = {};
  for (const [k, w] of Object.entries(windows)) {
    const c = { published: 0, notified: 0, applications: 0, accepted: 0, paid: 0, expired: 0 };
    for (const it of items) {
      const st = it.stages;
      if (inW(st.published.at, w)) { c.published += 1; c.notified += st.notified.count; }
      for (const d of it.applicationsAt || []) if (inW(d, w)) c.applications += 1;
      if (st.decision.state === 'accepted' && inW(st.decision.at, w)) c.accepted += 1;
      if (st.payment.state === 'paid' && inW(st.payment.at, w)) c.paid += 1;
      if (st.end.state === 'expired' && st.decision.state !== 'accepted' && inW(st.end.at, w)) c.expired += 1;
    }
    out[k] = c;
  }
  return out;
}

router.get('/board', requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 100));
    const tz = String(req.query.tz || 'Europe/Paris');
    const now = new Date();
    const { Post } = M();
    const posts = await Post.find({ postType: 'request' }).sort({ createdAt: -1 }).limit(500).select(POST_FIELDS).lean();
    const map = await journeys(posts, { now });
    const real = [...map.values()].filter((x) => x.owner.kind === 'real');
    // 26/10 (ADA, décision de Daniel) — par demande : vrai dernier retour du propriétaire (sessions
    // site/app seulement, jamais nos scripts), ouvertures de la page des candidats, app installée.
    // Jamais bloquant : en cas d'échec le tableau sort sans ces colonnes.
    const shown = real.slice(0, limit);
    try {
      const sig = await require('../utils/ownerReturn2610').boardSignals(shown);
      for (const it of shown) it.ownerSignals = sig.get(String(it.postId)) || null;
    } catch (e) {
      logger.warn(`[admin/requests613/board] ownerSignals ${e?.message || e}`);
    }
    // 21/12 (LEO, contrat BOB) — réponse à « Qu'est-ce qui vous retient ? » : { reason, at } ou null. Jamais bloquant.
    try {
      const hz = await require('./hesitation2112').hesitationByPost(shown.map((it) => it.postId));
      for (const it of shown) it.hesitation = hz.get(String(it.postId)) || null;
    } catch (e) {
      logger.warn(`[admin/requests613/board] hesitation ${e?.message || e}`);
    }
    res.json({
      generatedAt: now, timeZone: tz,
      counters: boardCounters(real, now, tz),
      // 08/12 (essai réel de Daniel) : les mêmes compteurs pour les comptes internes / de test,
      // affichés à part (« + N test ») pour qu'un essai ne disparaisse plus de l'admin.
      countersTest: boardCounters([...map.values()].filter((x) => x.owner.kind !== 'real'), now, tz),
      excludedTestOrStaff: map.size - real.length,
      total: real.length,
      items: shown,
      direct: await safeDirect1612({ now, tz }), // 16/12 — réservations faites depuis un profil, sans demande
    });
  } catch (e) {
    logger.error('[admin/requests613/board]', e);
    res.status(500).json({ error: e.message });
  }
});

// 05/11 (BOB, Daniel : « vérifie que les proprios reçoivent bien les candidatures ») — LECTURE SEULE.
// Pour chaque candidature sur une demande (N derniers jours, propriétaires réels seulement) :
// cloche écrite (Notification application_new), lue ou non ; push possible (le propriétaire a un
// jeton = l'app) ; e-mail (registre ApplicationEmail2610 : envoyé / en attente du regroupement /
// absent). Aucune adresse renvoyée : prénom seulement.
router.get('/owner-alerts', requireAdmin, async (req, res) => {
  try {
    const { Application, Owner, Notification } = M();
    const AppEmail = require('../models/ApplicationEmail2610');
    const days = Math.min(60, Math.max(1, Number(req.query.days) || 14));
    const since = new Date(Date.now() - days * 86400000);
    const apps = await Application.find({ createdAt: { $gte: since }, postId: { $ne: null } })
      .select('_id postId ownerId createdAt status').sort({ createdAt: -1 }).limit(1000).lean();
    const ownerIds = [...new Set(apps.map((a) => String(a.ownerId)).filter(isId))];
    const owners = new Map((await Owner.find({ _id: { $in: ownerIds.map(oid) } })
      .select('name email isStaff fcmTokens').lean()).map((o) => [String(o._id), o]));
    const appIds = apps.map((a) => String(a._id));
    const notifs = await Notification.find({ recipientRole: 'owner', type: 'application_new', 'data.applicationId': { $in: appIds } })
      .select('data.applicationId readAt autoReadAt createdAt').lean();
    const bell = new Map(notifs.map((n) => [String(n.data && n.data.applicationId), n]));
    const regs = await AppEmail.find({ postId: { $in: [...new Set(apps.map((a) => String(a.postId)))].filter(isId).map(oid) } }).lean();
    const reg = new Map(regs.map((r) => [String(r.postId), r]));
    const items = [];
    const sum = { applications: 0, bell: 0, bellRead: 0, pushPossible: 0, emailSent: 0, emailQueued: 0, emailMissing: 0, skippedNotReal: 0 };
    for (const a of apps) {
      const o = owners.get(String(a.ownerId));
      if (!o || kindOf(o) !== 'real') { sum.skippedNotReal += 1; continue; }
      const id = String(a._id);
      const n = bell.get(id) || null;
      const r = reg.get(String(a.postId)) || null;
      const has = (arr) => (arr || []).some((x) => String(x) === id);
      const email = r && has(r.sentIds) ? 'sent' : (r && has(r.queuedIds) ? 'queued' : 'missing');
      const push = Array.isArray(o.fcmTokens) && o.fcmTokens.length > 0;
      sum.applications += 1;
      if (n) sum.bell += 1;
      if (n && n.readAt && !n.autoReadAt) sum.bellRead += 1;
      if (push) sum.pushPossible += 1;
      sum[email === 'sent' ? 'emailSent' : email === 'queued' ? 'emailQueued' : 'emailMissing'] += 1;
      items.push({
        applicationId: id,
        postId: String(a.postId),
        at: a.createdAt,
        status: a.status,
        owner: String(o.name || '').split(' ')[0],
        bell: !!n,
        bellRead: !!(n && n.readAt && !n.autoReadAt),
        pushPossible: push,
        email,
        emailLastSentAt: r ? r.lastSentAt : null,
        emailLastResult: r ? r.lastResult || '' : '',
      });
    }
    res.json({ days, summary: sum, items });
  } catch (e) {
    logger.error('[admin/requests613/owner-alerts]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/:postId/journey', requireAdmin, async (req, res) => {
  try {
    const { postId } = req.params;
    if (!isId(postId)) return res.status(400).json({ error: 'postId invalide.' });
    const { Post } = M();
    const post = await Post.findById(postId).select(POST_FIELDS).lean();
    if (!post) return res.status(404).json({ error: 'Annonce introuvable.' });
    if (post.postType && post.postType !== 'request') return res.status(400).json({ error: 'Pas une demande.' });
    const map = await journeys([post], { detail: true });
    const it = map.get(String(post._id));
    // 0111 (ADA, bug signalé par Daniel) — « Voir le détail » affiche le MÊME verdict « revenu ? » que la tuile et la
    // carte (ownerReturn2610.returnVerdict, par personne). Le choix de la ligne principale (primary) a besoin de toutes
    // les demandes de la personne : on le recalcule sur ses demandes. Jamais bloquant.
    try {
      const R = require('../utils/ownerReturn2610');
      const ownerId = String((it.owner && it.owner.id) || '');
      const grp = await require('../utils/person3110').personOf('owner', ownerId);
      const mine = grp.ids.owner.length
        ? await Post.find({ postType: 'request', ownerId: { $in: grp.ids.owner } }).sort({ createdAt: -1 }).limit(50).select(POST_FIELDS).lean()
        : [];
      const others = mine.filter((p) => String(p._id) !== String(post._id));
      const all = others.length ? [it, ...(await journeys(others)).values()] : [it];
      const sig = await R.boardSignals(all);
      it.ownerSignals = sig.get(String(post._id)) || null;
    } catch (e) {
      logger.warn(`[admin/requests613/journey] ownerSignals ${e?.message || e}`);
    }
    res.json(it);
  } catch (e) {
    logger.error('[admin/requests613/journey]', e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
module.exports._journeys = journeys;
module.exports._kindOf = kindOf;
