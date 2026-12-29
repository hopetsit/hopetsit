/**
 * 2211 — « PROPOSER MON PRIX » (mesure du 22/11/2026 : 55 propriétaires voient leurs candidats en
 * 30 jours, 2 cliquent « Choisir et payer », 0 paie ; deux étaient d'accord avec le gardien sur un
 * prix plus bas dans la discussion, mais rien ne permettait de changer le prix de la candidature).
 *
 * A. Le PROPRIÉTAIRE propose un total (commission comprise, devise de la candidature) sur une
 *    candidature en attente d'une demande datée : POST /applications/:id/price-offer { amount }.
 *    Strictement inférieur au total actuel, au moins 40 % de ce total ; une seule proposition en
 *    attente, 2 au plus par candidature ; valable 48 h ou jusqu'au début du service.
 * B. Le GARDIEN / PROMENEUR reçoit un message du propriétaire dans leur conversation, un push et un
 *    e-mail avec un LIEN SIGNÉ (routes/priceOffer2211) : page servie par ce serveur, Accepter / Refuser.
 * C. ACCEPTÉ → `pricing.totalPrice` = montant proposé, `commissionRate` INCHANGÉ, base / commission /
 *    net recalculés par la formule inverse de utils/pricing.calculateTotalWithAddOns, marqueur
 *    `pricing.negotiated2211`, ancien bloc gardé (`priceOffer2211.previousPricing`). Le propriétaire
 *    est prévenu avec le lien signé de sa page candidats. REFUSÉ → rien ne change, il est prévenu.
 * D. Les garde-fous de prix (filet 2610, « prix à confirmer » 3110, recalculs 620) respectent un prix
 *    négocié TANT QUE la demande n'a pas changé (`negotiatedState`) : même service, mêmes dates, même
 *    quantité, et total stocké = montant accepté. Si la demande change, le prix négocié est annulé et
 *    le moteur reprend la main ; si seul le tarif du profil change, il reste.
 *
 * COUPE-CIRCUIT : PRICE_OFFER_2211=off (allumé par défaut) → la route répond 404 OFFER_DISABLED et
 * le site ne montre plus le lien ; une proposition déjà envoyée reste honorée (le gardien peut répondre).
 * Ce service n'écrit rien dans les réservations ni dans les paiements.
 *
 * 663 (FLO, lot PRIX — essai réel de Daniel du 12/12/2026, « Proposer un autre prix » refusé deux fois en 409) :
 *   1. FENÊTRE DE NÉGOCIATION : une demande reste négociable tant que son CRÉNEAU n'est pas terminé (promenade :
 *      début réel + durée ; garde : fin du dernier jour) et que rien n'est payé. Avant, elle était fermée dès
 *      l'heure de début — et cette heure était lue une heure trop tôt (utils/slotWindow663.js, cause racine).
 *   2. APRÈS LE CHOIX, AVANT LE PAIEMENT : la proposition reste possible sur une candidature déjà choisie
 *      (`accepted`) tant que sa réservation est `agreed` et non payée. Acceptée, la RÉSERVATION prend le prix
 *      accepté (seule écriture de ce service dans une réservation : les cinq montants du bloc `pricing`, sous le
 *      verrou d'intention de paiement) ; le montant à payer est donc toujours celui de la version acceptée.
 *   3. PAIEMENT EN COURS : aucune proposition ni acceptation ne change un montant en cours de paiement
 *      (409 OFFER_PAYMENT_IN_PROGRESS) ; réservation payée → 409 OFFER_ALREADY_PAID. Une intention de paiement
 *      ouverte mais non soumise (page de carte quittée) est ANNULÉE avant le changement de prix : l'ancien
 *      montant ne peut plus être débité. Aucun débit, aucun remboursement, aucun virement n'est fait ici.
 *   4. DOUBLE ENVOI : la même proposition envoyée deux fois (double appui, retour réseau incertain) répond 200
 *      `already: true`, sans second message ni second push.
 * COUPE-CIRCUIT : PRICE_OFFER_663=off → comportement du 11/12 à l'identique (allumé par défaut).
 */
const crypto = require('crypto');
const logger = require('../utils/logger');
const engine = require('../utils/pricingEngine620');
const { PLATFORM_COMMISSION_RATE } = require('../utils/pricing');

const HOUR = 60 * 60 * 1000;
const OFFER_TTL = 48 * HOUR;
const LINK_TTL = 14 * 24 * HOUR;
const MIN_RATIO = 0.4;
// 661 (prompt de Daniel du 09/12, §5 — « 6 € → 8 € refusé : doit être inférieure ») — la proposition du
// propriétaire peut aussi être à la HAUSSE, jusqu'à 3 fois le total actuel (et jamais au-delà du plafond des
// budgets). Même interrupteur que le prix fixé par le propriétaire : OWNER_PRICE_661=on.
const MAX_RATIO_UP = 3;
const upEnabled = () => require('../utils/ownerPrice661').enabled();
const MAX_OFFERS = 2;
const TYPE_OFFER = 'price_offer_2211';
const TEMPLATE_EMAIL = 'application_new_2610';
const TEMPLATE_PUSH = 'application_reminder_615';

const enabled = () => String(process.env.PRICE_OFFER_2211 || '').trim().toLowerCase() !== 'off';
const enabled663 = () => String(process.env.PRICE_OFFER_663 || '').trim().toLowerCase() !== 'off';
const { roundMajor } = require('../utils/currency');
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const cents = (n) => Math.round(Number(n) * 100);
const near = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) <= 0.011;
const idOf = (v) => String(v && v._id ? v._id : v || '');
const plain = (v) => (v && typeof v.toObject === 'function' ? v.toObject() : { ...(v || {}) });
const offersOf = (app) => {
  const list = app && app.priceOffer2211 && app.priceOffer2211.offers;
  return Array.isArray(list) ? list : (list && typeof list.length === 'number' ? Array.from(list) : []);
};
const providerOf = (app) => (app.walkerId ? { role: 'walker', id: idOf(app.walkerId) } : { role: 'sitter', id: idOf(app.sitterId) });

// ───────────────────────────── lien signé (page de réponse) ─────────────────────────────
const secret = () => process.env.JWT_SECRET || '';
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
// Préfixe propre à ce service : un jeton d'un autre lien signé (même secret) n'est jamais accepté ici.
const hmac = (payload) => b64u(crypto.createHmac('sha256', secret()).update(`po2211:${payload}`).digest());
const OID = /^[a-f0-9]{24}$/i;

/** Jeton « accepter » ou « refuser » d'UNE proposition ('' si le secret manque). */
const signOfferLink = ({ applicationId, providerId, index, answer, now = Date.now() }) => {
  if (!secret() || !OID.test(String(applicationId)) || !OID.test(String(providerId)) || !Number.isInteger(index) || index < 0) return '';
  const payload = b64u(JSON.stringify({ v: 1, a: String(applicationId), p: String(providerId), i: index, r: answer === 'decline' ? 'd' : 'a', e: Number(now) + LINK_TTL }));
  return `${payload}.${hmac(payload)}`;
};

/** @returns {{ok:boolean, reason?:'format'|'signature'|'expired', applicationId?:string, providerId?:string, index?:number, answer?:'accept'|'decline'}} */
const verifyOfferLink = (token, now = Date.now()) => {
  const t = String(token || '');
  if (!secret() || !t || t.length > 600) return { ok: false, reason: 'format' };
  const parts = t.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: 'format' };
  const given = Buffer.from(parts[1]);
  const wanted = Buffer.from(hmac(parts[0]));
  if (given.length !== wanted.length || !crypto.timingSafeEqual(given, wanted)) return { ok: false, reason: 'signature' };
  let d;
  try { d = JSON.parse(unb64u(parts[0]).toString('utf8')); } catch (_) { return { ok: false, reason: 'format' }; }
  if (!d || d.v !== 1 || !OID.test(String(d.a)) || !OID.test(String(d.p)) || !Number.isInteger(d.i) || d.i < 0 || d.i >= MAX_OFFERS || (d.r !== 'a' && d.r !== 'd')) return { ok: false, reason: 'format' };
  if (!Number.isFinite(Number(d.e)) || Number(d.e) < Number(now)) return { ok: false, reason: 'expired' };
  return { ok: true, applicationId: String(d.a), providerId: String(d.p), index: d.i, answer: d.r === 'd' ? 'decline' : 'accept' };
};

const publicApi = () => String(process.env.PUBLIC_API_URL || 'https://hopetsit-backend.onrender.com/api/v1').replace(/\/+$/, '');
const offerUrl = (token) => (token ? `${publicApi()}/price-offer/${token}` : '');

// ───────────────────────────── prix négocié ─────────────────────────────
/**
 * Empreinte de la DEMANDE : service, visites par jour, lieu, mode de dates, dates, quantité facturée,
 * durée de balade. Si elle change après une proposition, celle-ci (et le prix négocié) tombe.
 */
const requestKey = (post) => {
  const p = post || {};
  const iso = (d) => { const t = d ? new Date(d).getTime() : NaN; return Number.isFinite(t) ? new Date(t).toISOString() : ''; };
  let q = { quantity: '', unit: '' };
  try { q = engine.quantityFor(p, engine.mainService(p)) || q; } catch (_) { /* demande incomplète */ }
  return [
    require('./applicationRepricing620').serviceFingerprint(p), engine.effectiveDateMode(p), iso(p.startDate), iso(p.endDate),
    q.quantity == null ? '' : q.quantity, q.unit || '', Number(p.walkDurationMinutes) || '',
  ].join('|');
};

/** 665 — prix convenu par les DEUX (proposition du propriétaire acceptée) ; le prix du seul prestataire n'en est pas un. */
const agreed665 = (app) => {
  const p = (app && app.pricing) || {};
  if (p.negotiated2211 !== true) return false;
  return !(app.providerPrice665 && Number(app.providerPrice665.total) > 0) || require('./providerPrice665').agreed(app);
};

const commissionRateOf = (pricing) => {
  const r = pricing && pricing.commissionRate;
  return typeof r === 'number' && r >= 0 && r <= 1 ? r : PLATFORM_COMMISSION_RATE;
};

/**
 * Bloc `pricing` pour un total NÉGOCIÉ. Formule inverse de calculateTotalWithAddOns
 * (total = brut prestataire × (1 + taux), commission = brut × taux, net = brut) :
 *   brut = arrondi(total ÷ (1 + taux)) ; commission = total − brut ; net = brut.
 * Le TAUX de commission n'est jamais modifié ; total = net + commission au centime près.
 * Le tarif unitaire affiché est réduit dans la même proportion (sinon « total < tarif » = incohérent).
 */
function negotiatedPricing(pricing, amount) {
  const p = plain(pricing);
  const rate = commissionRateOf(p);
  // 09/12 — KRW / JPY sans centimes : prix négocié arrondi à l'unité (carte refusée sinon).
  const rd = (n) => roundMajor(n, p.currency || 'EUR');
  const total = rd(amount);
  const gross = rd(total / (1 + rate));
  const commission = rd(total - gross);
  const oldTotal = Number(p.totalPrice);
  const ratio = oldTotal > 0 ? total / oldTotal : 1;
  const scaled = (v) => (typeof v === 'number' && v > 0 ? round2(v * ratio) : v);
  return {
    ...p,
    basePrice: gross,
    appliedRate: scaled(p.appliedRate),
    weeklyRate: scaled(p.weeklyRate),
    totalPrice: total,
    commission,
    netPayout: gross,
    commissionRate: rate,
    indicative: false,
    stale: false,
    negotiated2211: true,
  };
}

/** Ce que voit le prestataire : montant proposé, ce qu'il toucherait, son prix actuel et son net actuel. */
const offerView = (pricing, offer) => {
  const p = plain(pricing);
  const n = negotiatedPricing(p, offer.amount);
  const currentTotal = offer.status === 'pending' ? Number(p.totalPrice) || 0 : Number(offer.originalTotal) || 0;
  return {
    amount: n.totalPrice, currency: String(offer.currency || p.currency || 'EUR').toUpperCase(), newNet: n.netPayout, commission: n.commission,
    currentTotal, currentNet: roundMajor(currentTotal / (1 + n.commissionRate), p.currency || offer.currency || 'EUR'), // 667 : won / yen à l'unité
  };
};

/**
 * Le prix de cette candidature est-il un prix négocié ENCORE VALABLE pour cette demande ?
 * Valable = marqueur posé + une proposition acceptée dont le montant est le total stocké + la demande
 * n'a pas changé depuis. Tout autre cas (marqueur seul, total modifié, demande changée) = non valable :
 * les garde-fous de prix s'appliquent alors comme pour n'importe quelle candidature.
 * @returns {{negotiated:boolean, valid:boolean, reason?:string}}
 */
function negotiatedState(app, post) {
  const p = (app && app.pricing) || {};
  if (p.negotiated2211 !== true) return { negotiated: false, valid: false };
  // 665 — le prix peut aussi venir du PRESTATAIRE (providerPrice665) : même protection, même empreinte de demande.
  const own665 = app && app.providerPrice665 && Number(app.providerPrice665.total) > 0 && near(p.totalPrice, app.providerPrice665.total) ? app.providerPrice665 : null;
  const last2211 = offersOf(app).filter((o) => o && o.status === 'accepted').pop();
  const accepted = last2211 && near(p.totalPrice, last2211.amount) ? last2211 : (own665 || last2211);
  if (!accepted) return { negotiated: true, valid: false, reason: 'no_offer' };
  if (!(Number(p.totalPrice) > 0) || (accepted !== own665 && !near(p.totalPrice, accepted.amount))) return { negotiated: true, valid: false, reason: 'amount' };
  if (!post || engine.effectiveDateMode(post) === 'tbd') return { negotiated: true, valid: false, reason: 'no_dates' };
  if (String(accepted.requestKey || '') !== requestKey(post)) return { negotiated: true, valid: false, reason: 'request_changed' };
  return { negotiated: true, valid: true };
}
const isNegotiatedValid = (app, post) => { try { return negotiatedState(app, post).valid === true; } catch (_) { return false; } };

/**
 * Annule le prix négocié d'un DOCUMENT candidature (sans l'enregistrer) : le bloc d'avant revient,
 * le marqueur tombe, les propositions en attente ou acceptées passent à « cancelled ».
 * L'appelant recalcule ensuite par le moteur s'il le peut, puis enregistre.
 * @returns {boolean} vrai si quelque chose a changé
 */
function dropNegotiated(appDoc, reason = 'request_changed', now = new Date()) {
  let changed = false;
  const list = appDoc && appDoc.priceOffer2211 && appDoc.priceOffer2211.offers;
  if (list && list.length) {
    for (const o of list) {
      if (o.status === 'pending' || o.status === 'accepted') { o.status = 'cancelled'; o.reason = String(reason).slice(0, 60); o.respondedAt = o.respondedAt || now; changed = true; }
    }
  }
  if (appDoc && appDoc.pricing && appDoc.pricing.negotiated2211 === true) {
    const prev = (appDoc.providerPrice665 && appDoc.providerPrice665.previousPricing) || (appDoc.priceOffer2211 && appDoc.priceOffer2211.previousPricing);
    appDoc.pricing = { ...(prev && typeof prev === 'object' ? plain(prev) : plain(appDoc.pricing)), negotiated2211: false };
    changed = true;
  }
  if (changed && appDoc.providerPrice665 && Number(appDoc.providerPrice665.total) > 0) {
    appDoc.providerPrice665 = undefined; // 665 — le prix du prestataire valait pour l'ancienne demande
    if (typeof appDoc.markModified === 'function') appDoc.markModified('providerPrice665');
  }
  if (changed && appDoc.priceOffer2211) {
    appDoc.priceOffer2211.previousPricing = undefined;
    if (typeof appDoc.markModified === 'function') appDoc.markModified('priceOffer2211');
  }
  return changed;
}

/**
 * Garde-fou commun aux recalculs (applicationRepricing620, filet de respondToApplication) :
 *   · prix négocié valable → 'keep' : ne pas recalculer ;
 *   · marqueur posé mais plus valable (demande changée) → annulé sur le document, 'dropped' :
 *     l'appelant poursuit son recalcul habituel ;
 *   · pas de prix négocié → 'none'.
 */
function guardNegotiated(appDoc, post) {
  const st = negotiatedState(appDoc, post);
  if (!st.negotiated) return 'none';
  if (st.valid) return 'keep';
  dropNegotiated(appDoc, st.reason || 'request_changed');
  logger.info(`[prix2211] prix négocié annulé (${st.reason}) : candidature ${appDoc && appDoc._id}`);
  return 'dropped';
}

// ───────────────────────────── expiration ─────────────────────────────
const effectiveStatus = (offer, now = Date.now()) => {
  if (!offer) return null;
  if (offer.status === 'pending' && offer.expiresAt && new Date(offer.expiresAt).getTime() <= Number(now)) return 'expired';
  return offer.status;
};
/** Passe à « expired » les propositions en attente échues (document, sans enregistrer). */
const expireDue = (appDoc, now = new Date()) => {
  let changed = false;
  for (const o of offersOf(appDoc)) {
    if (o.status === 'pending' && effectiveStatus(o, now.getTime()) === 'expired') { o.status = 'expired'; o.respondedAt = now; changed = true; }
  }
  if (changed && typeof appDoc.markModified === 'function') appDoc.markModified('priceOffer2211');
  return changed;
};

const minAmountFor = (total) => Math.ceil(Number(total) * MIN_RATIO * 100 - 1e-6) / 100;
/** 661 — plafond d'une proposition : total × 3 si la hausse est ouverte, sinon juste sous le total actuel (null). */
const maxAmountFor = (total) => (upEnabled()
  ? Math.min(Math.floor(Number(total) * MAX_RATIO_UP * 100 + 1e-6) / 100, require('../utils/postBudget587').BUDGET_MAX)
  : null);

/**
 * Ce que le SITE doit savoir pour une candidature (côté propriétaire) : peut-il proposer, et où en est
 * sa dernière proposition. Lecture pure d'un objet déjà chargé (aucune requête).
 *
 * 663 — avec `ctx` ({ post, booking, blocker, endAt }, fourni par ownerViews663 / createOffer) la vue dit aussi :
 *   phase ('candidate' | 'chosen' = choisi et pas encore payé | 'paid' | 'closed'), payment ('none' | 'started' |
 *   'paid'), bookingId, blocked (pourquoi on ne peut pas proposer, sinon null), negotiableUntil (fin du créneau),
 *   whoActs ('provider' : proposition en attente de sa réponse | 'owner' | null), rate, currentBase / currentFee,
 *   offerBase / offerFee. `canOffer` vaut alors AVANT comme APRÈS le choix. Sans `ctx` : vue du 11/12, inchangée.
 */
function ownerView(app, now = Date.now(), ctx = null) {
  const p = (app && app.pricing) || {};
  const list = offersOf(app);
  const last = list[list.length - 1] || null;
  const status = last ? effectiveStatus(last, now) : null;
  const total = Number(p.totalPrice);
  const priced = p.indicative !== true && p.stale !== true && p.priceToConfirm !== true && total > 0;
  const canOffer = enabled() && !!app && app.status === 'pending' && !app.archivedAt && priced && list.length < MAX_OFFERS && status !== 'pending' && !agreed665(app);
  const view = {
    enabled: enabled(),
    canOffer,
    count: list.length,
    max: MAX_OFFERS,
    // 665 — sa proposition a reçu un autre prix en réponse : « il garde son prix » serait faux, rien à dire ici.
    status: last && last.status === 'declined' && last.reason === 'counter' ? null : status,
    amount: last ? last.amount : null,
    currency: String((last && last.currency) || p.currency || 'EUR').toUpperCase(),
    expiresAt: last && last.expiresAt ? new Date(last.expiresAt).toISOString() : null,
    currentTotal: priced ? total : null,
    minAmount: priced ? minAmountFor(total) : null,
    // 661 — hausse autorisée : plafond de la proposition (null = baisse seulement, comme avant).
    maxAmount: priced ? maxAmountFor(total) : null,
    canRaise: upEnabled(),
    // 665 — « convenu » = accepté par les deux ; un prix proposé par le prestataire reste négociable.
    negotiated: agreed665(app),
    ...(require('./providerPrice665').ownerSide(app) ? { providerPrice: require('./providerPrice665').ownerSide(app) } : {}),
  };
  if (!ctx || !enabled663() || !app) return view;

  const booking = ctx.booking || null;
  let phase = 'closed';
  if (app.status === 'pending' && !app.archivedAt) phase = 'candidate';
  else if (app.status === 'accepted' && !app.archivedAt && booking) {
    if (isPaidBooking(booking)) phase = 'paid';
    else if (booking.status === 'agreed') phase = 'chosen';
  }
  const started = phase === 'chosen' && (!!booking.airwallexPaymentIntentId || !!booking.paypalOrderId || lockHeld663(booking, now));
  const payment = phase === 'paid' ? 'paid' : (started ? 'started' : 'none');
  let blocked = null;
  if (!enabled()) blocked = 'off';
  else if (phase === 'paid') blocked = 'paid';
  else if (app.status === 'rejected') blocked = 'rejected';
  else if (phase === 'closed') blocked = 'closed';
  else if (ctx.blocker) blocked = closedReason663(ctx.blocker);
  else if (!priced) blocked = 'no_price';
  else if (status === 'pending') blocked = 'pending';
  else if (agreed665(app)) blocked = 'negotiated';
  else if (list.length >= MAX_OFFERS) blocked = 'limit';
  const rate = commissionRateOf(p);
  // Prix actuel : les montants ENREGISTRÉS s'ils retombent sur le total (ce que le paiement utilisera), sinon la formule.
  const stored = priced && typeof p.basePrice === 'number' && typeof p.commission === 'number' && near(p.basePrice + p.commission, total);
  const cur = stored ? { base: p.basePrice, fee: p.commission } : split663(priced ? total : null, rate, view.currency);
  const off = split663(last ? last.amount : null, rate, view.currency);
  const open = phase === 'candidate' || phase === 'chosen';
  return {
    ...view,
    canOffer: blocked === null,
    v663: true,
    phase,
    payment,
    bookingId: phase === 'chosen' || phase === 'paid' ? String(booking._id) : null,
    blocked,
    negotiableUntil: ctx.endAt && Number.isFinite(new Date(ctx.endAt).getTime()) ? new Date(ctx.endAt).toISOString() : null,
    whoActs: open && status === 'pending' ? 'provider' : (open ? 'owner' : null),
    rate,
    currentBase: cur.base,
    currentFee: cur.fee,
    offerBase: off.base,
    offerFee: off.fee,
  };
}

// ───────────────────────────── 663 : choix fait, paiement, créneau ─────────────────────────────
const LOCK_TTL_663 = 60 * 1000; // même durée que utils/paymentClaim661.LOCK_TTL_MS_661
const isPaidBooking = (b) => !!b && (b.paymentStatus === 'paid' || b.status === 'paid' || b.status === 'completed' || b.status === 'refunded' || !!b.paidAt);
const BOOKING_FIELDS_663 = 'ownerId status paymentStatus paidAt airwallexPaymentIntentId paypalOrderId paymentIntentLock661 pricing';
const bookingIdOf = (app) => {
  const b = app && app.bookingId;
  if (!b) return '';
  return String(b._id || b.id || b);
};
const lockHeld663 = (b, now = Date.now(), ownToken = '') => {
  const l = b && b.paymentIntentLock661;
  if (!l || !l.token || String(l.token) === String(ownToken || '')) return false;
  const at = l.at ? new Date(l.at).getTime() : NaN;
  return Number.isFinite(at) && Number(now) - at < LOCK_TTL_663;
};

/**
 * Où en est le PAIEMENT d'une réservation choisie ? Lecture seule (au plus une lecture de l'intention chez Airwallex).
 *   'paid'        : payée (ou terminée / remboursée) — le prix ne change plus ;
 *   'in_progress' : paiement en préparation (verrou), carte soumise / 3-D Secure / capture en cours, ordre PayPal
 *                   ouvert, ou état illisible (réseau) — on ne touche à rien ;
 *   'open'        : une page de paiement a été ouverte, aucune carte soumise (intention REQUIRES_PAYMENT_METHOD) ;
 *   'none'        : aucun paiement commencé (ou intention annulée / expirée).
 * @returns {Promise<{state:string, reason?:string, intentId?:string}>}
 */
async function paymentState663(booking, { deps = {}, ownToken = '', now = Date.now() } = {}) {
  if (!booking) return { state: 'none' };
  if (isPaidBooking(booking)) return { state: 'paid' };
  if (lockHeld663(booking, now, ownToken)) return { state: 'in_progress', reason: 'preparing' };
  if (booking.paypalOrderId) return { state: 'in_progress', reason: 'paypal' };
  const intentId = booking.airwallexPaymentIntentId ? String(booking.airwallexPaymentIntentId) : '';
  if (!intentId) return { state: 'none' };
  let pi = null;
  try {
    pi = await (deps.retrieveIntent || require('./airwallexService').retrievePaymentIntent)(intentId);
  } catch (e) {
    logger.warn(`[prix663] état de l'intention ${intentId} illisible : ${e && e.message ? e.message : e}`);
    return { state: 'in_progress', reason: 'unknown', intentId };
  }
  const st = String((pi && pi.status) || '').toUpperCase();
  if (st === 'CANCELLED' || st === 'EXPIRED' || st === 'FAILED') return { state: 'none', intentId, dead: true };
  if (st === 'REQUIRES_PAYMENT_METHOD' || st === 'REQUIRES_CONFIRMATION') {
    const created = pi && pi.created_at ? new Date(pi.created_at).getTime() : NaN;
    return { state: 'open', intentId, ageMs: Number.isFinite(created) ? Math.max(0, Number(now) - created) : null };
  }
  if (!st) return { state: 'in_progress', reason: 'unknown', intentId };
  return { state: 'in_progress', reason: 'verifying', intentId };
}

/**
 * Candidature DÉJÀ CHOISIE : peut-on encore proposer / accepter un autre prix ?
 * @returns {Promise<{ok:boolean, code?:string, error?:string, extra?:object, booking?:object, pay?:object}>}
 */
async function chosenState663(app, { deps = {}, ownToken = '', now = Date.now() } = {}) {
  const id = bookingIdOf(app);
  const gone = { ok: false, code: 'OFFER_NOT_PENDING', error: `Application already ${app && app.status}.` };
  if (!id) return gone;
  const booking = await require('../models/Booking').findById(id).select(BOOKING_FIELDS_663).lean();
  if (!booking) return gone;
  const extra = { bookingId: String(booking._id) };
  if (isPaidBooking(booking)) return { ok: false, code: 'OFFER_ALREADY_PAID', error: 'This booking is already paid: its price can no longer change.', extra, booking };
  if (booking.status !== 'agreed') return { ...gone, booking };
  const pay = await paymentState663(booking, { deps, ownToken, now });
  if (pay.state === 'paid') return { ok: false, code: 'OFFER_ALREADY_PAID', error: 'This booking is already paid: its price can no longer change.', extra, booking };
  if (pay.state === 'in_progress') {
    return { ok: false, code: 'OFFER_PAYMENT_IN_PROGRESS', error: 'A payment is being verified for this booking. Please try again in a moment.', extra: { ...extra, reason: pay.reason || 'verifying' }, booking, pay };
  }
  return { ok: true, booking, pay };
}

/** La demande est « réservée » : par NOTRE choix, ou par un autre choix NON PAYÉ → la négociation reste permise. */
async function reservationOpen663(post, app) {
  const bid = post && post.reservedBy && post.reservedBy.bookingId ? String(post.reservedBy.bookingId) : '';
  if (!bid) return true;
  if (bookingIdOf(app) === bid) return true; // notre réservation : son état est jugé par chosenState663
  const other = await require('../models/Booking').findById(bid).select('status paymentStatus paidAt').lean();
  return !isPaidBooking(other);
}

const OPEN_INTENT_FRESH_663 = 15 * 60 * 1000; // page de paiement ouverte depuis moins de 15 min : le propriétaire y est peut-être encore
const LOCK_WAIT_663 = 4000;

/**
 * Ferme la page de paiement OUVERTE d'une réservation (intention créée, aucune carte soumise) : l'intention est
 * annulée chez Airwallex puis détachée de la réservation — ce que fait « Annuler » sur l'écran de paiement
 * (bookingController.cancelBookingPaymentIntent), plus le crédit fidélité rendu. Aucun argent n'a bougé
 * sur une telle intention. À appeler SOUS le verrou d'intention. Faux = l'intention n'a pas pu être fermée
 * (elle a peut-être avancé : carte soumise) → l'appelant ne change RIEN.
 */
async function closeOpenIntent663(bookingId, intentId, deps = {}) {
  const aw = require('./airwallexService');
  const dead = (st) => ['CANCELLED', 'EXPIRED', 'FAILED'].includes(String(st || '').toUpperCase());
  let ok = false;
  try {
    const c = await (deps.cancelIntent || aw.cancelPaymentIntent)(intentId, { reason: 'requested_by_customer' });
    ok = dead(c && c.status);
  } catch (e) {
    logger.warn(`[prix663] annulation de l'intention ${intentId} refusée : ${e && e.message ? e.message : e}`);
  }
  if (!ok) {
    try { ok = dead((await (deps.retrieveIntent || aw.retrievePaymentIntent)(intentId) || {}).status); } catch (_) { ok = false; }
  }
  if (!ok) return false;
  const w = await require('../models/Booking').updateOne(
    { _id: bookingId, airwallexPaymentIntentId: intentId, paymentStatus: { $ne: 'paid' } },
    // `paymentStatus` n'est pas touché : la réservation reste « à payer » (le propriétaire n'a rien annulé).
    { $set: { airwallexPaymentIntentId: null } },
  );
  if (!w || !w.modifiedCount) return false;
  try { await require('./loyaltyService').restoreLoyaltyDiscount(bookingId); } catch (_) { /* crédit rendu au prochain paiement */ }
  logger.info(`[prix663] page de paiement fermée (intention ${intentId} annulée) : réservation ${bookingId}`);
  return true;
}

/**
 * Section SOUS VERROU pour une candidature déjà choisie : prend le verrou d'intention de paiement de la réservation
 * (celui de create-payment-intent : aucun paiement ne peut donc être préparé pendant ce temps), relit l'état,
 * ferme la page de paiement ouverte si la règle `closeOpen` le permet, exécute `fn(booking, token)` puis libère.
 *   closeOpen 'always' : le PROPRIÉTAIRE propose un autre prix → sa page de paiement ouverte est fermée ;
 *   closeOpen 'stale'  : le PRESTATAIRE accepte → fermée seulement si elle est ouverte depuis plus de 15 min
 *                        (plus récente : le propriétaire est peut-être en train de payer → on ne touche à rien).
 * @returns {Promise<{ok:boolean, code?:string, error?:string, extra?:object, value?:any}>}
 */
async function underPaymentLock663(app, { deps = {}, now = new Date(), closeOpen = 'stale', fn }) {
  const { acquireIntentLock661, releaseIntentLock661 } = require('../utils/paymentClaim661');
  const bookingId = bookingIdOf(app);
  const busy = (reason) => ({ ok: false, code: 'OFFER_PAYMENT_IN_PROGRESS', error: 'A payment is being verified for this booking. Please try again in a moment.', extra: { bookingId, reason } });
  if (!bookingId) return { ok: false, code: 'OFFER_NOT_PENDING', error: 'No booking for this application.' };
  const token = await acquireIntentLock661(bookingId, { waitMs: LOCK_WAIT_663 });
  if (!token) return busy(token === null ? 'preparing' : 'unknown');
  try {
    const st = await chosenState663(app, { deps, ownToken: token, now: now.getTime() });
    if (!st.ok) return st;
    if (st.pay && st.pay.state === 'open') {
      const fresh = closeOpen === 'stale' && st.pay.ageMs != null && st.pay.ageMs < OPEN_INTENT_FRESH_663;
      if (closeOpen === 'never' || fresh) return busy('paying');
      if (!(await closeOpenIntent663(bookingId, st.pay.intentId, deps))) return busy('verifying');
      st.booking.airwallexPaymentIntentId = null;
    } else if (st.pay && st.pay.dead && st.booking.airwallexPaymentIntentId) {
      // Intention déjà annulée / expirée chez Airwallex : simplement détachée.
      await require('../models/Booking').updateOne(
        { _id: bookingId, airwallexPaymentIntentId: st.booking.airwallexPaymentIntentId, paymentStatus: { $ne: 'paid' } },
        { $set: { airwallexPaymentIntentId: null } },
      );
      st.booking.airwallexPaymentIntentId = null;
    }
    const value = fn ? await fn(st.booking, token) : null;
    st.booking.paymentIntentLock661 = null; // instantané rendu à l'appelant : le verrou est libéré juste après
    return { ok: true, value, booking: st.booking };
  } finally {
    await releaseIntentLock661(bookingId, token);
  }
}

/** Fuseau du lieu + créneau réel + blocage éventuel de la demande. Jamais d'exception. */
function requestWindow663(post, owner, now, reservedOk) {
  const out = { tz: '', blocker: null, endAt: null, startAt: null };
  try {
    const r615 = require('./applicationReminder615');
    out.tz = r615.ownerTimeZone(post, owner);
    out.blocker = require('./sitterFree1011').postBlocker(post, now, out.tz, { untilEnd663: true, reservedOk663: reservedOk === true });
    const w = require('../utils/slotWindow663').slotWindow(post, out.tz);
    out.endAt = w && w.end ? w.end : null;
    out.startAt = w && w.start ? w.start : null;
  } catch (e) {
    logger.warn(`[prix663] créneau de la demande ${post && post._id} illisible : ${e && e.message ? e.message : e}`);
  }
  return out;
}
const closedReason663 = (blocker) => (blocker === 'past' ? 'slot_over' : blocker);

/** Décomposition d'un total (frais compris) : prestation = arrondi(total ÷ (1 + taux)), frais = total − prestation. */
function split663(total, rate, currency) {
  const t = Number(total);
  if (!(t > 0)) return { base: null, fee: null };
  const rd = (n) => roundMajor(n, currency || 'EUR');
  const base = rd(rd(t) / (1 + rate));
  return { base, fee: rd(rd(t) - base) };
}

/**
 * 663 — vues « proposition de prix » de TOUTE une liste de candidatures du propriétaire (3 lectures groupées :
 * réservations, demandes, propriétaire). PRICE_OFFER_663=off, ou la moindre erreur → vue d'avant (ownerView seul).
 */
async function ownerViews663(list, { ownerId, now = Date.now() } = {}) {
  const apps = Array.isArray(list) ? list : [];
  const plainView = (a) => (a ? { ...a, priceOffer2211View: ownerView(a, now) } : a);
  if (!enabled663() || !apps.some(Boolean)) return apps.map(plainView);
  try {
    const Booking = require('../models/Booking');
    const Post = require('../models/Post');
    const idsOf = (xs) => [...new Set(xs.filter((x) => OID.test(String(x || ''))).map(String))];
    const postIds = idsOf(apps.filter(Boolean).map((a) => (a.postId && (a.postId._id || a.postId.id)) || a.postId));
    const posts = postIds.length ? await Post.find({ _id: { $in: postIds } })
      .select('postType hidden status closedAt reservedBy startDate endDate dateMode dayOnly startDay endDay timeFrom timeTo walkDurationMinutes serviceTypes location ownerId').lean() : [];
    const postOf = new Map(posts.map((x) => [String(x._id), x]));
    const bookingIds = idsOf([
      ...apps.filter((a) => a && a.status === 'accepted').map((a) => bookingIdOf(a)),
      ...posts.map((x) => x.reservedBy && x.reservedBy.bookingId),
    ]);
    const bookings = bookingIds.length ? await Booking.find({ _id: { $in: bookingIds } }).select(BOOKING_FIELDS_663).lean() : [];
    const bookingOf = new Map(bookings.map((b) => [String(b._id), b]));
    const owner = ownerId && OID.test(String(ownerId)) ? await require('../models/Owner').findById(ownerId).select('location country').lean() : null;
    const at = new Date(Number(now));
    return apps.map((a) => {
      if (!a) return a;
      const post = postOf.get(String((a.postId && (a.postId._id || a.postId.id)) || a.postId || '')) || null;
      const booking = a.status === 'accepted' ? (bookingOf.get(bookingIdOf(a)) || null) : null;
      let ctx = { post, booking, blocker: 'closed', endAt: null };
      if (post) {
        const reserver = post.reservedBy && post.reservedBy.bookingId ? String(post.reservedBy.bookingId) : '';
        const reservedOk = !reserver || reserver === bookingIdOf(a) || !isPaidBooking(bookingOf.get(reserver));
        const w = requestWindow663(post, owner, at, reservedOk);
        ctx = { post, booking, blocker: w.blocker, endAt: w.endAt };
      }
      return { ...a, priceOffer2211View: ownerView(a, now, ctx) };
    });
  } catch (e) {
    logger.warn(`[prix663] vues propriétaire : ${e && e.message ? e.message : e}`);
    return apps.map(plainView);
  }
}

// ───────────────────────────── aides d'envoi ─────────────────────────────
const firstName = (doc) => {
  try { return require('../utils/applicationNewText617').firstNameOf(doc) || ''; } catch (_) { return ''; }
};
const langOf = async (role, id) => {
  try { return (await require('./notificationSender').resolveRecipientLocale(role, String(id))) || 'fr'; } catch (_) { return 'fr'; }
};
const loadProvider = (role, id) => (role === 'walker' ? require('../models/Walker') : require('../models/Sitter'))
  .findById(id).select('name firstName status hourlyRate dailyRate weeklyRate monthlyRate visitRate visitDurationMinutes walkRates currency isTopSitter isTopWalker').lean();

/** Message du propriétaire dans la conversation existante (même chemin que la question de la page candidats). */
const sendChatDefault = async ({ ownerId, providerRole, providerId, body }) => {
  const { startConversation } = require('../controllers/conversationController');
  const out = { status: 200, body: null };
  const res = { status(c) { out.status = c; return res; }, json(b) { out.body = b; return res; } };
  await startConversation({
    user: { id: String(ownerId), role: 'owner' }, params: {}, headers: {},
    query: providerRole === 'walker' ? {} : { sitterId: String(providerId) },
    body: providerRole === 'walker' ? { walkerId: String(providerId) } : {},
  }, res);
  const conv = out.body && out.body.conversation;
  const conversationId = conv ? String(conv.id || conv._id || '') : '';
  if (!conversationId) return { sent: false, reason: `conversation_${out.status}` };
  // 661 (ZOE) — UNE notification par proposition : le push « proposition de prix » (notifyProvider) suffit ;
  // le message reste dans le fil, sans la notification « Nouveau message » qui doublait la même information.
  await require('./conversationService').sendMessage({ conversationId, senderRole: 'owner', senderId: String(ownerId), body, notify: false });
  return { sent: true, conversationId };
};

/** Effets d'une proposition : message dans la conversation, e-mail avec lien signé, push. Jamais d'exception. */
async function notifyProvider({ app, post, index, now, deps = {} }) {
  const text = require('../utils/priceOfferText2211');
  const out = { chat: 'skipped', email: 'skipped', push: 'skipped' };
  const offer = offersOf(app)[index];
  const { role, id } = providerOf(app);
  const ownerId = idOf(app.ownerId);
  const view = offerView(app.pricing, offer);
  try {
    const ownerLang = await langOf('owner', ownerId);
    const r = await (deps.sendChat || sendChatDefault)({ ownerId, providerRole: role, providerId: id, body: text.chatMessage({ lang: ownerLang, amount: view.amount, currency: view.currency, net: view.newNet, ...(enabled663() ? { post, serviceType: app.serviceType } : {}) }) });
    out.chat = r && r.sent ? 'sent' : `not_sent:${(r && r.reason) || '?'}`;
  } catch (e) {
    out.chat = 'error';
    logger.warn(`[prix2211] message de la proposition non parti (candidature ${app._id}) : ${e && e.message ? e.message : e}`);
  }
  const ns = require('./notificationSender');
  const lang = await langOf(role, id);
  const ids = { applicationId: String(app._id), postId: post ? String(post._id) : '' };
  try {
    const link = offerUrl(signOfferLink({ applicationId: app._id, providerId: id, index, answer: 'accept', now: now.getTime() }));
    if (!link) out.email = 'not_sent:no_link';
    else {
      const data = { ...ids, ...text.providerEmailData({ lang, post, serviceType: app.serviceType, view, link }) };
      const r = await (deps.send || ns.sendEmailOnly)({ userId: id, role, type: TYPE_OFFER, templateType: TEMPLATE_EMAIL, data });
      out.email = r && r.sent ? 'sent' : `not_sent:${(r && r.reason) || '?'}`;
    }
  } catch (e) {
    out.email = 'error';
    logger.warn(`[prix2211] e-mail de la proposition non parti (candidature ${app._id}) : ${e && e.message ? e.message : e}`);
  }
  try {
    const rp = await (deps.push || ns.sendNotification)({ userId: id, role, type: TYPE_OFFER, templateType: TEMPLATE_PUSH, channels: { email: false }, data: { ...ids, ...text.providerPushData({ lang, view, v663: enabled663() }) } });
    out.push = pushOutcome0412(rp);
  } catch (e) {
    out.push = 'error';
    logger.warn(`[prix2211] push de la proposition non parti (candidature ${app._id}) : ${e && e.message ? e.message : e}`);
  }
  logger.info(`[prix2211] proposition envoyée : candidature ${app._id}, message ${out.chat}, e-mail ${out.email}`);
  return out;
}

/**
 * 0412 (B8) — résultat RÉEL de l'envoi « cloche + téléphone ». Avant : « sent » était écrit même quand
 * sendNotification ne renvoyait rien (utilisateur ou gabarit introuvable → rien n'était parti).
 *   'sent'              → la cloche est écrite et/ou le téléphone a reçu la notification ;
 *   'not_sent:<raison>' → rien n'est parti (nothing = aucun retour, sinon l'état du téléphone : no_token, prefs_off…).
 */
function pushOutcome0412(r) {
  if (!r) return 'not_sent:nothing';
  const detailed = ['bell', 'push', 'email'].some((k) => Object.prototype.hasOwnProperty.call(r, k));
  if (!detailed) return 'sent'; // ancien format de retour, sans détail par canal
  if (r.bell || r.push === 'sent') return 'sent';
  return `not_sent:${r.push || 'unknown'}`;
}

/** Prévient le propriétaire de la réponse (e-mail dont le bouton ouvre sa page candidats par lien signé, + push). */
async function notifyOwner({ app, accepted, amount, currentTotal, currency, deps = {} }) {
  const text = require('../utils/priceOfferText2211');
  const ns = require('./notificationSender');
  const out = { email: 'skipped', push: 'skipped' };
  const ownerId = idOf(app.ownerId);
  const { role, id } = providerOf(app);
  let providerName = '';
  try { providerName = firstName(await loadProvider(role, id)); } catch (_) { providerName = ''; }
  const lang = await langOf('owner', ownerId);
  const ids = { applicationId: String(app._id), postId: app.postId ? idOf(app.postId) : '' };
  try {
    // type « application_new » : le bouton du gabarit vise /application/<id>, signé pour le propriétaire
    // (notificationSender.leadOwnerEmailLink → utils/applicationLink3110.withSignedApplicationLink).
    const data = { ...ids, ...text.ownerEmailData({ lang, accepted, providerName, amount, currentTotal, currency }) };
    const r = await (deps.send || ns.sendEmailOnly)({ userId: ownerId, role: 'owner', type: 'application_new', templateType: TEMPLATE_EMAIL, data });
    out.email = r && r.sent ? 'sent' : `not_sent:${(r && r.reason) || '?'}`;
  } catch (e) {
    out.email = 'error';
    logger.warn(`[prix2211] e-mail au propriétaire non parti (candidature ${app._id}) : ${e && e.message ? e.message : e}`);
  }
  try {
    const rp = await (deps.push || ns.sendNotification)({
      userId: ownerId, role: 'owner', type: 'application_new', templateType: TEMPLATE_PUSH, channels: { email: false },
      // 664 — « accepté » = il reste à PAYER : la notification reste non lue jusque-là (notificationAutoRead664).
      data: { ...ids, offerReply664: accepted ? 'accepted' : 'declined', ...text.ownerPushData({ lang, accepted, providerName, amount, currency, v663: enabled663() }) },
    });
    out.push = pushOutcome0412(rp);
  } catch (e) {
    out.push = 'error';
    logger.warn(`[prix2211] push au propriétaire non parti (candidature ${app._id}) : ${e && e.message ? e.message : e}`);
  }
  return out;
}

// Dernière série d'envois lancée en arrière-plan (les tests l'attendent ; la production ne la lit pas).
let lastEffects = Promise.resolve(null);
const background = (promise, opts) => {
  lastEffects = promise.catch((e) => { logger.warn(`[prix2211] envois : ${e && e.message ? e.message : e}`); return null; });
  return opts && opts.awaitEffects === true ? lastEffects : null;
};

// ───────────────────────────── A. proposition du propriétaire ─────────────────────────────
const fail = (status, code, error, extra = {}) => ({ status, body: { error, code, ...extra } });

/**
 * @param {{applicationId:string, ownerId:string, amount:any, now?:Date, deps?:object, awaitEffects?:boolean}} p
 * @returns {Promise<{status:number, body:object}>}
 */
async function createOffer({ applicationId, ownerId, amount, now = new Date(), deps = {}, awaitEffects = false } = {}) {
  if (!enabled()) return fail(404, 'OFFER_DISABLED', 'Price offers are not available.');
  if (!ownerId) return fail(403, 'OWNER_REQUIRED', 'Owner context missing.');
  if (!OID.test(String(applicationId || ''))) return fail(400, 'INVALID_ID', 'Invalid application id.');
  const Application = require('../models/Application');
  const app = await Application.findById(applicationId);
  if (!app) return fail(404, 'NOT_FOUND', 'Application not found.');
  // Mêmes contrôles d'appartenance et d'état que respondToApplication.
  if (idOf(app.ownerId) !== String(ownerId)) return fail(403, 'FORBIDDEN', 'You do not have permission to update this application.');
  const v663 = enabled663();
  // 663 — candidat DÉJÀ CHOISI : la proposition reste possible tant que sa réservation est « agreed », non payée et
  // sans paiement en cours. PRICE_OFFER_663=off → refus dès que la candidature n'est plus en attente (avant).
  let chosen663 = null;
  if (app.status !== 'pending') {
    if (!v663 || app.status !== 'accepted' || app.archivedAt) return fail(409, 'OFFER_NOT_PENDING', `Application already ${app.status}.`);
    chosen663 = await chosenState663(app, { deps, now: now.getTime() });
    if (!chosen663.ok) return fail(409, chosen663.code, chosen663.error, chosen663.extra || {});
  }
  if (app.archivedAt) return fail(409, 'OFFER_NOT_PENDING', 'Application is archived.');
  const post = app.postId ? await require('../models/Post').findById(app.postId).lean() : null;
  if (!post) return fail(409, 'OFFER_REQUEST_CLOSED', 'The request is no longer open.');
  if (engine.effectiveDateMode(post) === 'tbd') return fail(409, 'DATES_REQUIRED', 'Set the dates of the request first.', { postId: String(post._id) });
  const owner = await require('../models/Owner').findById(ownerId).select('location country').lean();
  let blocker = null;
  let startAt = null;
  let endAt663 = null;
  if (v663) {
    // 663 — négociable jusqu'à la FIN du créneau (début réel + durée ; fin du dernier jour pour une garde), et
    // une demande « réservée » par un choix non payé (le nôtre ou un autre) n'est pas fermée.
    let reservedOk = true;
    try { reservedOk = await reservationOpen663(post, app); } catch (_) { reservedOk = false; }
    const w = requestWindow663(post, owner, now, reservedOk);
    blocker = w.blocker;
    endAt663 = w.endAt;
    if (blocker) {
      const reason = closedReason663(blocker);
      return fail(409, blocker === 'no_dates' ? 'DATES_REQUIRED' : 'OFFER_REQUEST_CLOSED',
        reason === 'slot_over' ? 'The time slot of this request is over.' : 'The request is no longer open.', { reason });
    }
  } else {
    try {
      const r615 = require('./applicationReminder615');
      const tz = r615.ownerTimeZone(post, owner);
      blocker = require('./sitterFree1011').postBlocker(post, now, tz, { legacyWall663: true });
      startAt = r615.wallToInstant(require('./sitterFree1011').effectiveStartWall0812(post), tz); // 08/12 — vraie heure de début
    } catch (_) { blocker = null; }
    if (blocker) return fail(409, blocker === 'no_dates' ? 'DATES_REQUIRED' : 'OFFER_REQUEST_CLOSED', 'The request is no longer open.', { reason: blocker });
  }
  const p = app.pricing || {};
  const total = Number(p.totalPrice);
  if (p.indicative === true || p.stale === true || !(total > 0)) return fail(409, 'OFFER_NO_PRICE', 'This application has no total price yet.');
  // 663 — candidat choisi : la réservation doit porter le MÊME total que la candidature (c'est lui qui sera payé).
  if (chosen663 && !near(chosen663.booking && chosen663.booking.pricing && chosen663.booking.pricing.totalPrice, total)) {
    logger.info(`[prix663] proposition refusée : réservation ${chosen663.booking._id} à ${chosen663.booking.pricing && chosen663.booking.pricing.totalPrice} ≠ candidature ${app._id} à ${total}`);
    return fail(409, 'OFFER_NO_PRICE', 'The price of this booking must be confirmed first.', { reason: 'price_outdated' });
  }
  const value = typeof amount === 'string' ? Number(amount.replace(',', '.')) : Number(amount);
  if (typeof amount === 'boolean' || amount == null || amount === '' || !Number.isFinite(value) || !(value > 0)) return fail(400, 'OFFER_INVALID', 'Invalid amount.');
  const offered = round2(value);
  const currency = String(p.currency || 'EUR').toUpperCase();
  const minAmount = minAmountFor(total);
  const maxAmount = maxAmountFor(total);
  if (maxAmount == null) {
    if (cents(offered) >= cents(total)) return fail(400, 'OFFER_NOT_LOWER', 'The offer must be lower than the current total.', { currentTotal: total, minAmount, currency });
  } else {
    // 661 — hausse ET baisse : seul le même montant et le hors-limite sont refusés, avec les bornes dans la réponse.
    if (cents(offered) === cents(total)) return fail(400, 'OFFER_SAME', 'The offer is the same as the current total.', { currentTotal: total, minAmount, maxAmount, currency });
    if (cents(offered) > cents(maxAmount)) return fail(400, 'OFFER_TOO_HIGH', 'The offer is too high.', { currentTotal: total, minAmount, maxAmount, currency });
  }
  if (cents(offered) < cents(minAmount)) return fail(400, 'OFFER_TOO_LOW', 'The offer is too low.', { currentTotal: total, minAmount, ...(maxAmount != null ? { maxAmount } : {}), currency });
  const { role, id: providerId } = providerOf(app);
  try {
    if (await require('./blockService').isOwnerSitterInteractionBlocked(String(ownerId), providerId)) return fail(403, 'BLOCKED', 'Messaging is disabled because one user has been blocked.');
  } catch (_) { /* non bloquant */ }
  // Contrôle ZOE (22/11) — on ne négocie que sur un prix JUSTE : le total stocké doit être celui du moteur
  // au tarif actuel du prestataire (même comparaison que le filet 2610 de respondToApplication), ou un prix
  // négocié encore valable. Sinon un ancien prix faux (2,70 € pour 15 jours à 18 €) devenait, une fois
  // « négocié », payable tel quel : il échappait au filet 2610 et au garde-fou 3110.
  if (!isNegotiatedValid(app, post)) {
    let engineTotal = null;
    try {
      const provider = await loadProvider(role, providerId);
      const priced = provider ? require('./applicationRepricing620').priceApplication({ application: app, post, provider, providerRole: role }) : null;
      engineTotal = priced ? Number(priced.totalPrice) : null;
    } catch (_) { engineTotal = null; }
    if (engineTotal > 0 && !near(engineTotal, total)) {
      logger.info(`[prix2211] proposition refusée : prix stocké ${total} ≠ prix du moteur ${engineTotal} (candidature ${app._id})`);
      return fail(409, 'OFFER_NO_PRICE', 'The price of this application must be confirmed first.', { reason: 'price_outdated' });
    }
  }

  if (expireDue(app, now)) await app.save();
  const list = offersOf(app);
  // 663 — vue complète (phase, paiement, qui doit agir) renvoyée avec chaque réponse de cette route.
  const viewOf = (doc) => ownerView(doc, now.getTime(), v663 ? { post, booking: chosen663 ? chosen663.booking : null, blocker: null, endAt: endAt663 } : null);
  // 663 — DOUBLE ENVOI (double appui, retour réseau incertain) : la même proposition déjà en attente n'est ni
  // refusée ni recréée ; 200 `already: true`, sans second message ni second push.
  const same663 = (doc) => {
    if (!v663) return null;
    const offs = offersOf(doc);
    const i = offs.findIndex((o) => o.status === 'pending');
    if (i < 0 || cents(offs[i].amount) !== cents(offered)) return null;
    const o = offs[i];
    return { status: 200, body: { offer: { index: i, amount: o.amount, currency: String(o.currency || currency).toUpperCase(), status: 'pending', expiresAt: o.expiresAt ? new Date(o.expiresAt).toISOString() : null, originalTotal: o.originalTotal }, already: true, priceOffer2211View: viewOf(plain(doc)) } };
  };
  const dup663 = same663(app);
  if (dup663) return dup663;
  if (list.some((o) => o.status === 'pending')) return fail(409, 'OFFER_LIMIT', 'An offer is already waiting for an answer.', { reason: 'pending' });
  if (list.length >= MAX_OFFERS) return fail(409, 'OFFER_LIMIT', 'No more offers for this application.', { reason: 'max', max: MAX_OFFERS });
  // 2211 (BOB, relevé de ZOE) — un prix déjà négocié ne se renégocie pas : sinon le plancher de 40 % se
  // cumulerait (40 % de 40 % = 16 % du prix d'origine). Une seule négociation aboutie par candidature.
  // 665 — un prix proposé par le seul PRESTATAIRE n'est pas un accord : le propriétaire peut répondre par le sien.
  if (agreed665(app)) return fail(409, 'OFFER_LIMIT', 'A price has already been agreed for this application.', { reason: 'negotiated', max: MAX_OFFERS });

  // Valable 48 h, et jamais au-delà : 663 → de la FIN du créneau ; avant → du début du service.
  const startMs = v663
    ? (endAt663 && Number.isFinite(endAt663.getTime()) ? endAt663.getTime() : Infinity)
    : (startAt && Number.isFinite(startAt.getTime()) ? startAt.getTime() : new Date(post.startDate).getTime());
  const expiresAt = new Date(Math.min(now.getTime() + OFFER_TTL, Number.isFinite(startMs) ? startMs : Infinity));
  const offer = { amount: offered, currency, status: 'pending', originalTotal: total, requestKey: requestKey(post), createdAt: now, expiresAt, respondedAt: null, reason: '' };
  const index = list.length;
  // Écriture atomique : deux envois simultanés ne créent jamais deux propositions en attente.
  // (663 : le statut est celui lu plus haut — « pending », ou « accepted » pour un candidat déjà choisi.)
  // 663 — candidat choisi, page de paiement ouverte sans carte soumise : le propriétaire demande un autre prix,
  // sa page à l'ANCIEN montant est fermée (comme « Annuler » sur l'écran de paiement). Carte soumise → refus.
  if (chosen663 && chosen663.pay && chosen663.pay.state === 'open') {
    const closed = await underPaymentLock663(app, { deps, now, closeOpen: 'always' });
    if (!closed.ok) return fail(409, closed.code, closed.error, closed.extra || {});
    chosen663.booking = closed.booking || chosen663.booking;
  }
  const w = await Application.updateOne(
    { _id: app._id, status: app.status, [`priceOffer2211.offers.${index}`]: { $exists: false }, 'priceOffer2211.offers': { $not: { $elemMatch: { status: 'pending' } } } },
    { $push: { 'priceOffer2211.offers': offer } },
  );
  if (!w || !w.modifiedCount) {
    // Deux envois dans la même seconde : le perdant relit l'état ; même montant → même réponse que le gagnant.
    const again = v663 ? await Application.findById(app._id).lean() : null;
    const dup = again ? same663(again) : null;
    if (dup) return dup;
    return fail(409, 'OFFER_LIMIT', 'An offer is already waiting for an answer.', { reason: 'pending' });
  }
  const fresh = await Application.findById(app._id).lean();
  logger.info(`[prix2211] proposition : candidature ${app._id} (${app.status}), ${offered} ${currency} pour un total de ${total} (${role})`);
  const waited = await background(notifyProvider({ app: fresh, post, index, now, deps }), { awaitEffects });
  return { status: 201, body: { offer: { index, amount: offered, currency, status: 'pending', expiresAt: expiresAt.toISOString(), originalTotal: total }, priceOffer2211View: viewOf(fresh), ...(waited ? { delivery: waited } : {}) } };
}

// ───────────────────────────── C. réponse du prestataire ─────────────────────────────
/** Lecture seule pour la page : candidature, demande, proposition visée, état réel. */
async function loadForAnswer({ applicationId, providerId, index, now = new Date() }) {
  const Application = require('../models/Application');
  const app = await Application.findById(applicationId).lean();
  if (!app) return { ok: false, reason: 'gone' };
  if (providerOf(app).id !== String(providerId)) return { ok: false, reason: 'invalid' };
  const offer = offersOf(app)[index];
  if (!offer) return { ok: false, reason: 'invalid' };
  const post = app.postId ? await require('../models/Post').findById(app.postId).lean() : null;
  // 29/12/2026 (contrôles de ZOE) — demande introuvable, masquée ou fermée : la PAGE ne doit plus rien en afficher ni
  // proposer de bouton, avec ou sans réservation (utils/hiddenLink2912.closedForLink2912 : la condition sous laquelle
  // « Accepter » échoue plus bas). Simple drapeau de lecture : `respond` n'est pas touché.
  const closed2912 = require('../utils/hiddenLink2912').closedForLink2912(post);
  return { ok: true, app, post, offer, status: effectiveStatus(offer, now.getTime()), view: offerView(app.pricing, offer), closed2912 };
}

/**
 * Accepter ou refuser UNE proposition. Idempotent : répondre deux fois la même chose renvoie le même
 * résultat sans rien réécrire ni renvoyer.
 *
 * 663 — la réponse vaut aussi quand le candidat est DÉJÀ CHOISI et pas encore payé. Accepter fait alors, sous le
 * verrou d'intention de paiement de la réservation : (1) la proposition passe « accepted » et la candidature prend
 * le prix (écriture conditionnelle : un seul gagnant) ; (2) la RÉSERVATION prend le même prix (écriture
 * conditionnelle : toujours « agreed », non payée, aucune intention de paiement vivante). Si (2) échoue, (1) est
 * défait : jamais une candidature à un prix et une réservation à un autre. Raisons de refus en plus :
 * 'payment_in_progress' (un paiement est en cours : rien ne change, la proposition reste en attente) et 'paid'.
 * @returns {Promise<{ok:boolean, reason?:string, answer?:string, already?:boolean, view?:object}>}
 */
async function respond({ applicationId, providerId, index, answer, now = new Date(), deps = {}, awaitEffects = false } = {}) {
  const Application = require('../models/Application');
  const app = await Application.findById(applicationId);
  if (!app) return { ok: false, reason: 'gone' };
  const { role, id } = providerOf(app);
  if (id !== String(providerId)) return { ok: false, reason: 'invalid' };
  const offer = offersOf(app)[index];
  if (!offer) return { ok: false, reason: 'invalid' };
  const wanted = answer === 'decline' ? 'declined' : 'accepted';
  const view = offerView(app.pricing, offer);
  if (offer.status === wanted) return { ok: true, answer: wanted, already: true, view };
  if (expireDue(app, now)) await app.save();
  if (offer.status === 'expired') return { ok: false, reason: 'expired' };
  if (offer.status !== 'pending') return { ok: false, reason: 'answered' };
  const v663 = enabled663();
  const chosen = v663 && app.status === 'accepted' && !app.archivedAt; // 663 — candidat déjà choisi
  if ((app.status !== 'pending' && !chosen) || app.archivedAt) return { ok: false, reason: 'gone' };
  const key = `priceOffer2211.offers.${index}`;
  const guard = { _id: app._id, status: app.status, [`${key}.status`]: 'pending' };
  const cancelOffer = (why) => Application.updateOne(guard, { $set: { [`${key}.status`]: 'cancelled', [`${key}.reason`]: why, [`${key}.respondedAt`]: now } });

  // 663 — candidat choisi : une réservation déjà PAYÉE (ou annulée) rend la proposition caduque, quelle que soit la réponse.
  if (chosen) {
    const b = bookingIdOf(app) ? await require('../models/Booking').findById(bookingIdOf(app)).select('status paymentStatus paidAt').lean() : null;
    if (isPaidBooking(b)) {
      await cancelOffer('paid');
      logger.info(`[prix663] proposition caduque (réservation payée) : candidature ${app._id}`);
      return { ok: false, reason: 'paid' };
    }
    if (!b || b.status !== 'agreed') {
      await cancelOffer('booking_closed');
      return { ok: false, reason: 'gone' };
    }
  }

  if (wanted === 'declined') {
    const w = await Application.updateOne(guard, { $set: { [`${key}.status`]: 'declined', [`${key}.respondedAt`]: now } });
    if (!w || !w.modifiedCount) return { ok: false, reason: 'answered' };
    logger.info(`[prix2211] refusée : candidature ${app._id} (${role})`);
    await background(notifyOwner({ app: app.toObject(), accepted: false, amount: offer.amount, currentTotal: app.pricing && app.pricing.totalPrice, currency: view.currency, deps }), { awaitEffects });
    return { ok: true, answer: 'declined', view };
  }

  // Accepter : la demande et le prix doivent être ceux pour lesquels la proposition a été faite.
  const post = app.postId ? await require('../models/Post').findById(app.postId).lean() : null;
  const p = app.pricing || {};
  let cancel = '';
  let reserved = !!(post && post.reservedBy && post.reservedBy.bookingId);
  if (reserved && v663) {
    // 663 — « réservée » par notre choix ou par un autre choix NON payé : pas une fermeture.
    try { reserved = !(await reservationOpen663(post, app)); } catch (_) { reserved = true; }
  }
  if (!post || post.status === 'closed' || post.closedAt || post.hidden === true || reserved) cancel = 'request_closed';
  else if (engine.effectiveDateMode(post) === 'tbd' || String(offer.requestKey || '') !== requestKey(post)) cancel = 'request_changed';
  else if (p.indicative === true || p.stale === true || !near(p.totalPrice, offer.originalTotal)) cancel = 'price_changed';
  if (cancel) {
    await cancelOffer(cancel);
    logger.info(`[prix2211] proposition annulée à la réponse (${cancel}) : candidature ${app._id}`);
    return { ok: false, reason: 'gone' };
  }
  const next = negotiatedPricing(p, offer.amount);
  const set = { pricing: next, [`${key}.status`]: 'accepted', [`${key}.respondedAt`]: now };
  // L'ancien bloc gardé est celui d'AVANT la 1re négociation (le prix du moteur), jamais un prix déjà négocié.
  const hasPrevious = !!(app.priceOffer2211 && app.priceOffer2211.previousPricing) && p.negotiated2211 === true;
  // 665 — si le prix actuel venait du prestataire, le bloc d'avant est celui d'avant SON prix.
  const before665 = p.negotiated2211 === true && app.providerPrice665 ? app.providerPrice665.previousPricing : null;
  if (!hasPrevious) set['priceOffer2211.previousPricing'] = plain(before665 || p);

  if (!chosen) {
    const w = await Application.updateOne(guard, { $set: set });
    if (!w || !w.modifiedCount) return { ok: false, reason: 'answered' };
  } else {
    // 663 — candidat choisi : candidature ET réservation au même prix, sous le verrou d'intention de paiement.
    const Booking = require('../models/Booking');
    const done = await underPaymentLock663(app, {
      deps, now, closeOpen: 'stale',
      fn: async (booking, token) => {
        if (!near(booking.pricing && booking.pricing.totalPrice, offer.originalTotal)) return { reason: 'price_changed' };
        const w1 = await Application.updateOne(guard, { $set: set });
        if (!w1 || !w1.modifiedCount) return { reason: 'answered' };
        const w2 = await Booking.updateOne(
          { _id: booking._id, status: 'agreed', paymentStatus: { $ne: 'paid' }, airwallexPaymentIntentId: null, paypalOrderId: { $in: [null, ''] }, 'paymentIntentLock661.token': token },
          { $set: { 'pricing.basePrice': next.basePrice, 'pricing.appliedRate': typeof next.appliedRate === 'number' ? next.appliedRate : 0, 'pricing.totalPrice': next.totalPrice, 'pricing.commission': next.commission, 'pricing.netPayout': next.netPayout } },
        );
        if (w2 && w2.modifiedCount) return { reason: '' };
        // La réservation a bougé entre-temps (payée, annulée, paiement commencé) : la candidature retrouve son prix.
        const undo = { pricing: plain(p), [`${key}.status`]: 'pending', [`${key}.respondedAt`]: null };
        const back = { $set: undo };
        if (!hasPrevious) back.$unset = { 'priceOffer2211.previousPricing': '' };
        await Application.updateOne({ _id: app._id, [`${key}.status`]: 'accepted' }, back);
        logger.warn(`[prix663] acceptation défaite : la réservation ${booking._id} n'a pas pu prendre le prix (candidature ${app._id})`);
        return { reason: 'payment_in_progress' };
      },
    });
    if (!done.ok) {
      const reason = done.code === 'OFFER_ALREADY_PAID' ? 'paid' : (done.code === 'OFFER_PAYMENT_IN_PROGRESS' ? 'payment_in_progress' : 'gone');
      if (reason === 'paid') await cancelOffer('paid');
      logger.info(`[prix663] acceptation refusée (${reason}${done.extra && done.extra.reason ? ` : ${done.extra.reason}` : ''}) : candidature ${app._id}`);
      return { ok: false, reason };
    }
    const r = (done.value && done.value.reason) || '';
    if (r === 'price_changed') {
      await cancelOffer('price_changed');
      return { ok: false, reason: 'gone' };
    }
    if (r) return { ok: false, reason: r };
    logger.info(`[prix663] réservation ${bookingIdOf(app)} au prix accepté : total ${p.totalPrice} → ${next.totalPrice} ${view.currency} (commission ${next.commission}, net ${next.netPayout})`);
  }
  logger.info(`[prix2211] acceptée : candidature ${app._id}, total ${p.totalPrice} → ${next.totalPrice} ${view.currency} (commission ${next.commission}, net ${next.netPayout}, taux ${next.commissionRate} inchangé)`);
  await background(notifyOwner({ app: app.toObject(), accepted: true, amount: next.totalPrice, currentTotal: p.totalPrice, currency: view.currency, deps }), { awaitEffects });
  return { ok: true, answer: 'accepted', view };
}

/** 663 — une candidature peut-elle encore porter une réponse à une proposition (page du lien signé) ? */
const answerableStatus663 = (app) => !!app && !app.archivedAt && (app.status === 'pending' || (enabled663() && app.status === 'accepted'));

// ───────────────────────────── D. la demande change ─────────────────────────────
/**
 * Appelé après l'enregistrement d'une demande modifiée (postController.updatePost) : toute proposition
 * en attente ou acceptée faite pour une AUTRE version de la demande (dates, service, visites) est
 * annulée ; un prix négocié redevient celui du moteur. Jamais bloquant.
 * @returns {Promise<{cancelled:string[], repriced:string[]}>}
 */
async function onRequestChanged(post) {
  const out = { cancelled: [], repriced: [] };
  try {
    if (!post || !post._id) return out;
    const Application = require('../models/Application');
    const apps = await Application.find({ postId: post._id, status: 'pending', $or: [{ 'priceOffer2211.offers.0': { $exists: true } }, { 'providerPrice665.total': { $gt: 0 } }] });
    if (!apps.length) return out;
    const key = requestKey(post);
    const tbd = engine.effectiveDateMode(post) === 'tbd';
    for (const app of apps) {
      const live = offersOf(app).filter((o) => o.status === 'pending' || o.status === 'accepted');
      if (app.providerPrice665 && Number(app.providerPrice665.total) > 0) live.push(app.providerPrice665); // 665
      if (!live.length || live.every((o) => String(o.requestKey || '') === key)) continue;
      const wasNegotiated = !!(app.pricing && app.pricing.negotiated2211 === true);
      if (!dropNegotiated(app, 'request_changed')) continue;
      out.cancelled.push(String(app._id));
      if (wasNegotiated && !tbd) {
        try {
          const { role, id } = providerOf(app);
          // eslint-disable-next-line no-await-in-loop
          const provider = await loadProvider(role, id);
          const priced = provider ? require('./applicationRepricing620').priceApplication({ application: app, post, provider, providerRole: role }) : null;
          if (priced) { app.pricing = { ...priced, stale: false, negotiated2211: false }; out.repriced.push(String(app._id)); }
        } catch (e) {
          logger.warn(`[prix2211] recalcul après changement de la demande (candidature ${app._id}) : ${e && e.message ? e.message : e}`);
        }
      }
      // eslint-disable-next-line no-await-in-loop
      await app.save();
      logger.info(`[prix2211] demande ${post._id} modifiée : proposition / prix négocié annulés pour la candidature ${app._id}`);
    }
  } catch (e) {
    logger.warn(`[prix2211] changement de la demande ${post && post._id} : ${e && e.message ? e.message : e}`);
  }
  return out;
}

// ───────────────────────────── admin (lecture seule) ─────────────────────────────
/** Compteurs par statut + 50 dernières propositions. Ni e-mail, ni téléphone, ni nom. */
async function adminSummary({ now = new Date(), limit = 50 } = {}) {
  const Application = require('../models/Application');
  // 665 — les prix proposés par le gardien / promeneur aussi (`by: 'provider'`) ; ceux du propriétaire : `by: 'owner'`.
  const apps = await Application.find({ $or: [{ 'priceOffer2211.offers.0': { $exists: true } }, { 'providerPrice665.history.0': { $exists: true } }] })
    .select('postId sitterId walkerId status pricing.totalPrice pricing.negotiated2211 pricing.commissionRate priceOffer2211.offers providerPrice665 bookingId').lean();
  const counts = { pending: 0, accepted: 0, declined: 0, expired: 0, cancelled: 0 };
  const rows = [];
  for (const a of apps) {
    offersOf(a).forEach((o, index) => {
      const status = effectiveStatus(o, now.getTime());
      counts[status] = (counts[status] || 0) + 1;
      rows.push({
        by: 'owner', applicationId: String(a._id), postId: a.postId ? String(a.postId) : null, providerRole: a.walkerId ? 'walker' : 'sitter', index,
        amount: o.amount, currency: o.currency, originalTotal: o.originalTotal, status, reason: o.reason || '',
        createdAt: o.createdAt || null, expiresAt: o.expiresAt || null, respondedAt: o.respondedAt || null,
        applicationStatus: a.status, negotiated: !!(a.pricing && a.pricing.negotiated2211 === true), currentTotal: a.pricing ? a.pricing.totalPrice : null, hasBooking: !!a.bookingId,
      });
    });
    for (const r of require('./providerPrice665').adminRows(a)) { counts[r.status] = (counts[r.status] || 0) + 1; rows.push(r); }
  }
  rows.sort((x, y) => new Date(y.createdAt || 0) - new Date(x.createdAt || 0));
  return {
    enabled: enabled(), total: rows.length, applications: apps.length, counts,
    settings: { minRatio: MIN_RATIO, maxOffers: MAX_OFFERS, ttlHours: OFFER_TTL / HOUR },
    rows: rows.slice(0, limit),
  };
}

module.exports = {
  enabled, signOfferLink, verifyOfferLink, offerUrl, requestKey, negotiatedPricing, negotiatedState, isNegotiatedValid, dropNegotiated, guardNegotiated,
  effectiveStatus, ownerView, offerView, minAmountFor, maxAmountFor, createOffer, loadForAnswer, respond, onRequestChanged, adminSummary,
  // 663
  enabled663, ownerViews663, paymentState663, chosenState663, underPaymentLock663, answerableStatus663, split663,
  effects: () => lastEffects,
  _sendChatDefault661: sendChatDefault, // 661 — tests : le message de la proposition part SANS « Nouveau message »
  TYPE_OFFER, MIN_RATIO, MAX_RATIO_UP, MAX_OFFERS, OFFER_TTL, LINK_TTL,
};
