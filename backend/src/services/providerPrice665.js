/**
 * 665 (Daniel, 14/12/2026 : « vérifie que le sitter et walker ont l'option négocier le prix et que tout marche ») —
 * LE GARDIEN / PROMENEUR PROPOSE SON PRIX. Avant : seul le propriétaire pouvait proposer ; le prestataire ne pouvait
 * que répondre oui ou non.
 *
 *   · EN POSTULANT : POST /applications { …, proposedNet }   (applicationController.createApplication)
 *   · APRÈS, tant que le propriétaire n'a pas choisi : POST /applications/:id/my-price { net }
 *
 * Le prestataire donne ce qu'il veut TOUCHER (net) ; total du propriétaire = net + frais de service, au taux de la
 * candidature (jamais modifié). Son prix devient le prix de SA candidature : le propriétaire compare, le choisit à ce
 * prix ou lui propose autre chose (services/priceOffer2211) — choisir vaut accord, aucune étape en plus.
 * Même protection que le prix négocié 2211 (`pricing.negotiated2211` + empreinte de la demande) : ni le filet 2610, ni
 * le garde-fou 3110, ni un changement de tarif de profil ne le remplace ; si la demande change, il tombe.
 * Répondre par son prix à une proposition en attente du propriétaire = contre-proposition (la sienne est refusée).
 * Rien n'est écrit dans les réservations ni dans les paiements. COUPE-CIRCUIT : PROVIDER_PRICE_665=off.
 */
const logger = require('../utils/logger');
const engine = require('../utils/pricingEngine620');
const { roundMajor } = require('../utils/currency');
const { PLATFORM_COMMISSION_RATE } = require('../utils/pricing');

const MAX_QUOTES = 3;
const MAX_RATIO = 5; // au plus 5 fois le prix de départ (faute de frappe : 100 au lieu de 10)
const TIERS = ['hourly', 'daily', 'weekly', 'monthly', 'visit', 'walk']; // paliers acceptés par une réservation
const MAX_FREE = 5000; // sans prix de départ (« tarif à venir »)
const enabled = () => !/^(off|0|false|no)$/i.test(String(process.env.PROVIDER_PRICE_665 || '').trim());
const offers = () => require('./priceOffer2211');
const idOf = (v) => String(v && v._id ? v._id : v || '');
const plain = (v) => (v && typeof v.toObject === 'function' ? v.toObject() : { ...(v || {}) });
const near = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) <= 0.011;
const SMALL = { KRW: 1000, JPY: 100 };
const rateOf = (p) => (p && typeof p.commissionRate === 'number' && p.commissionRate >= 0 && p.commissionRate <= 1 ? p.commissionRate : PLATFORM_COMMISSION_RATE);
const listOf = (app) => { const l = app && app.priceOffer2211 && app.priceOffer2211.offers; return Array.isArray(l) ? l : (l && l.length ? Array.from(l) : []); };
/** Un prix convenu par les DEUX (proposition du propriétaire acceptée par le prestataire) ne se renégocie plus. */
const agreed = (app) => !!(app && app.pricing && app.pricing.negotiated2211 === true && listOf(app).some((o) => o && o.status === 'accepted' && near(o.amount, app.pricing.totalPrice)));

/** Net actuel (null = pas encore de prix) et bornes du prix proposé, dans la devise de la candidature. */
function bounds(pricing) {
  const p = pricing || {};
  const currency = String(p.currency || 'EUR').toUpperCase();
  const priced = p.indicative !== true && p.stale !== true && Number(p.totalPrice) > 0;
  const currentNet = priced ? roundMajor(Number(p.netPayout) > 0 ? p.netPayout : Number(p.totalPrice) / (1 + rateOf(p)), currency) : null;
  const unit = SMALL[currency] || 1;
  const free = MAX_FREE * (currency === 'KRW' ? 1500 : (currency === 'JPY' ? 160 : 1));
  return { currency, currentNet, minNet: unit, maxNet: currentNet ? Math.max(roundMajor(currentNet * MAX_RATIO, currency), unit * 20) : free };
}

const fail = (status, code, error, extra = {}) => ({ ok: false, status, body: { error, code, ...extra } });

/** Calcul pur : bloc `pricing` et bloc `providerPrice665` pour un net proposé. */
function build({ pricing, net, post, now = new Date(), previous = null, count = 0, history = [] }) {
  const p = plain(pricing);
  const b = bounds(p);
  const value = typeof net === 'string' ? Number(net.replace(',', '.')) : Number(net);
  if (net == null || net === '' || typeof net === 'boolean' || !Number.isFinite(value) || !(value > 0)) return fail(400, 'PRICE_INVALID', 'Invalid price.', b);
  const wanted = roundMajor(value, b.currency);
  if (wanted < b.minNet) return fail(400, 'PRICE_TOO_LOW', 'This price is too low.', b);
  if (wanted > b.maxNet) return fail(400, 'PRICE_TOO_HIGH', 'This price is too high.', b);
  if (!post || engine.effectiveDateMode(post) === 'tbd') return fail(409, 'DATES_REQUIRED', 'The dates of this request are not set yet.');
  if (b.currentNet != null && near(wanted, b.currentNet)) return { ok: true, same: true, pricing: p, bounds: b };
  const total = roundMajor(wanted * (1 + rateOf(p)), b.currency);
  const next = { ...offers().negotiatedPricing({ ...p, currency: b.currency }, total), basePrice: wanted, netPayout: wanted, commission: roundMajor(total - wanted, b.currency), totalPrice: total };
  // Parti de « tarif à venir » : le bloc n'a ni quantité ni palier (« indicative », refusé par la réservation) → ceux de
  // la demande, et le prix ramené à l'unité (60 € pour 3 jours = 20 €/jour) pour les écrans qui l'affichent.
  if (b.currentNet == null || !TIERS.includes(next.pricingTier)) {
    let q = {};
    try { q = engine.quantityFor(post, engine.mainService(post)) || {}; } catch (_) { q = {}; }
    const unit = next.unit || q.unit || '';
    next.unit = unit;
    next.quantity = Number(q.quantity) > 0 ? q.quantity : (next.quantity || null);
    next.pricingTier = unit === 'walk' ? 'walk' : (unit === 'visit' ? 'visit' : 'daily');
    next.appliedRate = next.quantity > 0 ? roundMajor(wanted / next.quantity, b.currency) : wanted;
  }
  return {
    ok: true, same: false, pricing: next, bounds: b,
    block: { net: wanted, total, currency: b.currency, requestKey: offers().requestKey(post), at: now, count: count + 1, previousPricing: previous || p,
      history: [...history, { net: wanted, total, before: b.currentNet != null ? Number(p.totalPrice) : null, at: now }].slice(-MAX_QUOTES) },
  };
}

/** Ce que voit le prestataire sur SA candidature : peut-il proposer son prix, et dans quelles bornes. */
function providerView(app, post = null) {
  const p = (app && app.pricing) || {};
  const q = (app && app.providerPrice665) || null;
  const b = bounds(p);
  const count = Number(q && q.count) || 0;
  const tbd = post ? engine.effectiveDateMode(post) === 'tbd' : (p.indicative === true && p.stale !== true);
  let blocked = null;
  if (!enabled()) blocked = 'off';
  else if (!app || app.status !== 'pending' || app.archivedAt) blocked = 'closed';
  else if (!app.postId) blocked = 'closed';
  else if (tbd) blocked = 'no_dates';
  else if (agreed(app)) blocked = 'agreed';
  else if (count >= MAX_QUOTES) blocked = 'limit';
  return {
    canPropose: blocked === null, blocked, left: Math.max(0, MAX_QUOTES - count), rate: rateOf(p), ...b,
    mine: !!(q && q.net > 0 && p.negotiated2211 === true && near(q.total, p.totalPrice)),
  };
}

/** Ce que voit le propriétaire : ce prix vient-il du prestataire ? (null sinon) */
function ownerSide(app) {
  const p = (app && app.pricing) || {}; const q = app && app.providerPrice665;
  if (!q || !(q.total > 0) || p.negotiated2211 !== true || agreed(app) || !near(q.total, p.totalPrice)) return null;
  return { net: q.net, total: q.total, currency: q.currency || p.currency || 'EUR', at: q.at ? new Date(q.at).toISOString() : null };
}

const T = {
  fr: (n, p, t) => [`${n} propose ${p}`, `${t} au total, frais compris. Choisis, ou propose un autre prix.`],
  en: (n, p, t) => [`${n} offers ${p}`, `${t} in total, fees included. Choose them, or suggest another price.`],
  es: (n, p, t) => [`${n} propone ${p}`, `${t} en total, gastos incluidos. Elige, o propón otro precio.`],
  de: (n, p, t) => [`${n} schlägt ${p} vor`, `${t} insgesamt, inklusive Gebühren. Wähl aus oder schlag einen anderen Preis vor.`],
  it: (n, p, t) => [`${n} propone ${p}`, `${t} in totale, spese incluse. Scegli, o proponi un altro prezzo.`],
  pt: (n, p, t) => [`${n} propõe ${p}`, `${t} no total, taxas incluídas. Escolhe, ou propõe outro preço.`],
  ko: (n, p, t) => [`${n}님이 ${p}을(를) 제안했어요`, `수수료 포함 총 ${t}. 선택하거나 다른 가격을 제안하세요.`],
  ja: (n, p, t) => [`${n}さんが${p}を提案しました`, `手数料込みで合計${t}。選ぶか、別の金額を提案できます。`],
  pl: (n, p, t) => [`${n} proponuje ${p}`, `Razem ${t} z opłatami. Wybierz lub zaproponuj inną cenę.`],
};
/** Texte de l'alerte au propriétaire (9 langues). */
function ownerText({ lang, name, net, total, currency }) {
  const { money } = require('../utils/priceOfferText2211');
  const l = T[String(lang || '').slice(0, 2).toLowerCase()] ? String(lang).slice(0, 2).toLowerCase() : 'en';
  const [title, body] = T[l](name || 'HoPetSit', money(net, currency, l), money(total, currency, l));
  return { title, body };
}

async function tellOwner({ app, block, deps = {} }) {
  try {
    const role = app.walkerId ? 'walker' : 'sitter';
    const providerId = idOf(app.walkerId || app.sitterId);
    const ownerId = idOf(app.ownerId);
    const Provider = require(role === 'walker' ? '../models/Walker' : '../models/Sitter');
    const [prov, owner] = await Promise.all([Provider.findById(providerId).select('name firstName').lean(), require('../models/Owner').findById(ownerId).select('appLocale language').lean()]);
    const name = String((prov && (prov.firstName || prov.name)) || '').trim().split(/\s+/)[0];
    const text = ownerText({ lang: (owner && (owner.appLocale || owner.language)) || 'en', name, ...block });
    const postId = app.postId ? idOf(app.postId) : '';
    await (deps.push || require('./notificationSender').sendNotification)({
      userId: ownerId, role: 'owner', type: 'application_new', templateType: 'application_reminder_615', channels: { email: false },
      data: { applicationId: String(app._id), ...(postId ? { postId } : {}), providerRole: role, providerId, reminderTitle: text.title, reminderBody: text.body },
      actor: { role, id: providerId },
    });
    require('../sockets/emitter').emitToUser('owner', ownerId, 'application:new', { applicationId: String(app._id), postId: postId || null, providerRole: role });
  } catch (e) {
    logger.warn(`[prix665] propriétaire non prévenu (candidature ${app && app._id}) : ${e && e.message ? e.message : e}`);
  }
}

/** Admin : les prix proposés par le prestataire d'UNE candidature, au même format que les propositions du propriétaire. */
function adminRows(a) {
  const q = a && a.providerPrice665; const list = (q && Array.isArray(q.history) && q.history) || [];
  const live = !!(a.pricing && a.pricing.negotiated2211 === true && near(q && q.total, a.pricing.totalPrice));
  return list.map((h, i) => {
    let status = 'cancelled'; // remplacé par un autre prix
    if (i === list.length - 1 && live) status = a.status === 'accepted' ? 'accepted' : (a.status === 'rejected' ? 'declined' : 'pending');
    return {
      by: 'provider', applicationId: String(a._id), postId: a.postId ? String(a.postId) : null, providerRole: a.walkerId ? 'walker' : 'sitter', index: i,
      amount: h.total, net: h.net, currency: q.currency || 'EUR', originalTotal: h.before == null ? null : h.before, status, reason: '',
      createdAt: h.at || null, expiresAt: null, respondedAt: null,
      applicationStatus: a.status, negotiated: live, currentTotal: a.pricing ? a.pricing.totalPrice : null, hasBooking: !!a.bookingId,
    };
  });
}

let last = Promise.resolve();

/** POST /applications/:id/my-price { net } */
async function propose({ applicationId, providerId, net, now = new Date(), deps = {} }) {
  if (!enabled()) return fail(404, 'PRICE_DISABLED', 'Not available.');
  if (!/^[a-f0-9]{24}$/i.test(String(applicationId || ''))) return fail(400, 'INVALID_ID', 'Invalid application id.');
  const Application = require('../models/Application');
  const app = await Application.findById(applicationId).lean();
  if (!app) return fail(404, 'NOT_FOUND', 'Application not found.');
  if (idOf(app.walkerId || app.sitterId) !== String(providerId || '')) return fail(403, 'NOT_YOURS', 'You can only price your own applications.');
  if (app.status !== 'pending' || app.archivedAt) return fail(409, 'PRICE_CLOSED', 'This application can no longer be changed.');
  const post = app.postId ? await require('../models/Post').findById(app.postId).lean() : null;
  if (!post || post.status === 'closed' || post.closedAt || post.hidden === true) return fail(409, 'PRICE_CLOSED', 'The request is no longer open.');
  if (agreed(app)) return fail(409, 'PRICE_AGREED', 'A price has already been agreed.');
  const before = app.providerPrice665 || {};
  const count = Number(before.count) || 0;
  const p = app.pricing || {};
  const out = build({ pricing: p, net, post, now, previous: p.negotiated2211 === true ? before.previousPricing : null, count, history: Array.isArray(before.history) ? before.history : [] });
  if (!out.ok) return out;
  if (out.same) return { ok: true, status: 200, body: { already: true, providerPrice665View: providerView(app, post) } };
  if (count >= MAX_QUOTES) return fail(409, 'PRICE_LIMIT', 'You have already changed your price several times.', { max: MAX_QUOTES });
  const set = { pricing: out.pricing, providerPrice665: out.block };
  // Contre-proposition : celle du propriétaire, en attente, est refusée par la même écriture.
  const wait = listOf(app).findIndex((o) => o && o.status === 'pending');
  if (wait >= 0) { set[`priceOffer2211.offers.${wait}.status`] = 'declined'; set[`priceOffer2211.offers.${wait}.reason`] = 'counter'; set[`priceOffer2211.offers.${wait}.respondedAt`] = now; }
  const w = await Application.updateOne(
    { _id: app._id, status: 'pending', archivedAt: null, 'pricing.totalPrice': p.totalPrice == null ? null : p.totalPrice, ...(wait >= 0 ? { [`priceOffer2211.offers.${wait}.status`]: 'pending' } : { 'priceOffer2211.offers': { $not: { $elemMatch: { status: 'pending' } } } }) },
    { $set: set },
  );
  if (!w || !w.modifiedCount) return fail(409, 'PRICE_CHANGED', 'The application has just changed. Try again.');
  const fresh = await Application.findById(app._id).lean();
  logger.info(`[prix665] prix du prestataire : candidature ${app._id}, ${p.totalPrice == null ? '—' : p.totalPrice} → ${out.block.total} ${out.block.currency} (net ${out.block.net}${wait >= 0 ? ', contre-proposition' : ''})`);
  last = tellOwner({ app: fresh, block: out.block, deps });
  return { ok: true, status: 200, body: { pricing: fresh.pricing, providerPrice665View: providerView(fresh, post) } };
}

module.exports = { enabled, agreed, bounds, build, providerView, ownerSide, ownerText, adminRows, propose, effects: () => last, MAX_QUOTES, MAX_RATIO };
