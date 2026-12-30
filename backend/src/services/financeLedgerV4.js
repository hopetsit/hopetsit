'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4 — 02-FINANCES.md) — À QUI APPARTIENT CHAQUE EURO, par devise et par compte de
 * règlement (Airwallex), sur TOUT l'historique, en unités mineures entières. Alimente le plafond du retrait société
 * (companyCapV4.plafond) et la page Comptabilité. Aucun filtre de période n'entre ici : une période affichée ne
 * change jamais le plafond.
 *
 * Catégories DISJOINTES :
 *   gains (admissibles)   commissions des réservations · vérifications d'identité · ventes boutique — payées par le
 *                         compte Airwallex, RÉGLÉES (paiement + délai de règlement), hors comptes de test, hors
 *                         remboursées, hors cadeaux, hors montants estimés (prix catalogue) ou non tracés
 *   corrections           frais connus (taux configuré FINANCE_V4_CARD_FEE_RATE / _FIXED) + ajustements négatifs
 *   retiré                retraits société envoyés (initiated) ou confirmés (completed), SAUF ceux revenus sur le même
 *                         compte (30/12, companySweepReturns3012) : seuls leurs frais comptent, dans les corrections
 *   engagé                retraits société réservés ou en cours d'envoi (reserved, sending) — encore dans le solde
 *   banque                solde DISPONIBLE Airwallex lu à l'instant
 *   pros                  portefeuilles (soldes > 0, tests compris) + retraits pas encore envoyés + retraits incertains
 *                         + retraits rejetés jamais recrédités
 *   bloqué                part prestataire des réservations payées pas encore libérées (tests compris)
 *   autres engagements    remboursements à faire (paymentStatus 'refund') + crédits propriétaires non utilisés
 * Tout le reste du solde (dons, ajustements positifs, montants estimés, argent des tests) reste HORS RETRAIT et est
 * listé dans `unattributed`.
 *
 * `computeLedger` est PURE (testée). `loadLedgerInput` lit la base et Airwallex (lecture seule).
 */

const { storedToMinor, normCurrency, fromMinor } = require('../utils/minorUnits2112');
const { plafondDetail } = require('./companyCapV4');

const DAY = 86400000;
const up = (c) => normCurrency(c) || 'EUR';
const toDate = (v) => { if (!v) return null; const d = new Date(v); return Number.isFinite(d.getTime()) ? d : null; };
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * Frais carte d'un paiement, en unités mineures de SA devise, ou null si inconnus. Barème = taux + fixe ; le fixe est
 * exprimé en unités mineures de `fees.fixedCurrency` (EUR : 28 = 0,28 €) et converti, arrondi au-dessus (prudent),
 * par `fees.fixedMinorByCurrency` (calculé par feeConfig). Devise sans conversion connue → null (frais inconnus).
 */
function cardFeeMinor(grossMinor, currency, fees) {
  if (!fees || !Number.isSafeInteger(grossMinor)) return null;
  const cur = up(currency);
  const fixed = cur === up(fees.fixedCurrency || 'EUR') ? (fees.fixedMinor || 0)
    : (fees.fixedMinorByCurrency && Number.isSafeInteger(fees.fixedMinorByCurrency[cur]) ? fees.fixedMinorByCurrency[cur] : (fees.fixedMinor ? null : 0));
  if (fixed === null) return null;
  return Math.ceil(grossMinor * fees.rate) + fixed;
}

function blank(cur) {
  return {
    currency: cur,
    account: 'airwallex',
    commissions: 0, identites: 0, boutique: 0, corrections: 0, retire: 0, engage: 0,
    banque: 0, pros: 0, bloque: 0, reserves: 0,
    detail: {
      fees: 0, negativeAdjustments: 0,
      wallets: 0, withdrawalsPending: 0, withdrawalsUncertain: 0, withdrawalsFailedNotRecredited: 0,
      refundsToDo: 0, ownerCredits: 0,
      pendingCommissions: 0, pendingIdentity: 0, pendingShop: 0,
      sweepsReserved: 0, sweepsSending: 0, sweepsReturned: 0, sweepReturnFees: 0,
    },
    unattributed: [], // { kind, amountMinor, count }
    uncertain: [], // { kind, ref, amountMinor }
    unattributable: 0, // lignes d'argent sans montant / devise exploitable (→ non rapproché)
  };
}

function addUnattributed(row, kind, minor) {
  if (!minor) return;
  const u = row.unattributed.find((x) => x.kind === kind);
  if (u) { u.amountMinor += minor; u.count += 1; } else row.unattributed.push({ kind, amountMinor: minor, count: 1 });
}

/**
 * @param {object} i
 * @param {Object<string,number>|null} i.available  solde DISPONIBLE Airwallex par devise (unités majeures), null = illisible
 * @param {Date|null} i.availableReadAt
 * @param {Array} i.bookings   { id, paymentStatus, paymentProvider, paidAt, refundedAt, payoutStatus, airwallexPayoutId,
 *                               isTest, pricing:{ totalPrice, commission, netPayout, currency } }
 * @param {Array} i.shopLines  lignes boutique enrichies (shopRevenueService) + isTest
 * @param {Array} i.adjustments { amount, source }
 * @param {Array} i.sweeps     { id, status, currency, amount, amountMinor, payoutId, returned?: { feeMinor } }
 * @param {Array} i.wallets    { balance, currency }
 * @param {Array} i.withdrawals { id, status, amount, currency, referenceId, failureReason, meta }
 * @param {Array} i.ownerCredits { amount, currency }
 * @param {{rate:number, fixedMinor:number}|null} i.fees
 */
function computeLedger({
  available = null, availableReadAt = null, bookings = [], shopLines = [], adjustments = [], sweeps = [],
  wallets = [], withdrawals = [], ownerCredits = [], fees = null,
  now = new Date(), delayDays = 10, freshMs = 15 * 60 * 1000,
} = {}) {
  const nowD = toDate(now) || new Date();
  const rows = new Map();
  const row = (c) => { const k = up(c); if (!rows.has(k)) rows.set(k, blank(k)); return rows.get(k); };
  const settled = (paidAt) => { const d = toDate(paidAt); return !!d && d.getTime() + delayDays * DAY <= nowD.getTime(); };
  const feesUnknownIn = new Set(); // devises dont un frais n'a pas pu être calculé
  const feeOf = (grossMinor, cur) => {
    if (!fees) return 0;
    const f = cardFeeMinor(grossMinor, cur, fees);
    if (f === null) { feesUnknownIn.add(up(cur)); return 0; }
    return f;
  };

  if (available && typeof available === 'object') {
    for (const [c, v] of Object.entries(available)) {
      const m = storedToMinor(v, c);
      row(c).banque = m;
    }
  }
  row('EUR');

  // ── Réservations ─────────────────────────────────────────────────────────────────────────────────────────────
  for (const b of bookings) {
    const p = b.pricing || {};
    const paid = b.paymentStatus === 'paid' || b.paymentStatus === 'refund';
    if (!paid) continue;
    if (String(b.paymentProvider || '') === 'paypal') continue; // autre compte (PayPal), jamais dans Airwallex
    const c = up(p.currency);
    const r = row(c);
    const total = num(p.totalPrice); const com = num(p.commission); const net = num(p.netPayout);
    if (total === null || com === null || net === null) { r.unattributable += 1; r.uncertain.push({ kind: 'booking_without_amounts', ref: String(b.id || '') }); continue; }
    const totalM = storedToMinor(total, c); const comM = storedToMinor(com, c); const netM = storedToMinor(net, c);
    if (b.paymentStatus === 'refund') { // remboursement à faire : l'argent est dû au propriétaire
      r.reserves += totalM; r.detail.refundsToDo += totalM; continue;
    }
    if (b.refundedAt) continue; // remboursée : plus rien à personne
    const released = String(b.payoutStatus || '') === 'completed'
      || (String(b.payoutStatus || '') === 'processing' && b.airwallexPayoutId);
    if (!released) { r.bloque += netM; }
    if (b.isTest) { addUnattributed(r, 'test_commission', comM); continue; }
    if (settled(b.paidAt)) {
      r.commissions += comM;
      const f = feeOf(totalM, c); r.corrections += f; r.detail.fees += f;
    } else r.detail.pendingCommissions += comM;
  }

  // ── Boutique et vérifications d'identité ────────────────────────────────────────────────────────────────────
  for (const l of shopLines) {
    const c = up(l.currency);
    const r = row(c);
    if (l.channel === 'apple' || l.channel === 'google_play' || l.channel === 'paypal') continue; // autres comptes
    if (l.channel === 'promo') continue; // cadeau : 0 encaissé
    if (l.refunded || l.excluded) continue;
    const m = storedToMinor(l.amount, c);
    if (!(m > 0)) { if (l.untraced) addUnattributed(r, 'shop_untraced', 0); continue; }
    if (l.isTest) { addUnattributed(r, 'test_shop', m); continue; }
    if (l.estimated || l.amountBasis !== 'recorded') { addUnattributed(r, 'shop_estimated', m); continue; }
    if (l.product === 'donation') { addUnattributed(r, 'donation', m); continue; }
    const kyc = l.product === 'kyc';
    if (!settled(l.purchasedAt)) { if (kyc) r.detail.pendingIdentity += m; else r.detail.pendingShop += m; continue; }
    if (kyc) r.identites += m; else r.boutique += m;
    if (l.channel === 'airwallex') { const f = feeOf(m, c); r.corrections += f; r.detail.fees += f; }
  }

  // ── Ajustements comptables (EUR) ─────────────────────────────────────────────────────────────────────────────
  for (const a of adjustments) {
    const m = storedToMinor(a.amount, 'EUR');
    const r = row('EUR');
    if (m < 0) { r.corrections += -m; r.detail.negativeAdjustments += -m; continue; }
    if (a.source === 'orphan_payment') addUnattributed(r, 'identity_orphan_payment', m); // vrai paiement, sans compte : non rapproché
    else if (a.source === 'cleanup') addUnattributed(r, 'test_cleanup_adjustment', m);
    else addUnattributed(r, 'manual_adjustment', m);
  }

  // ── Retraits société ─────────────────────────────────────────────────────────────────────────────────────────
  for (const s of sweeps) {
    const c = up(s.currency);
    const r = row(c);
    const m = Number.isSafeInteger(s.amountMinor) ? s.amountMinor : storedToMinor(Math.abs(Number(s.amount) || 0), c);
    if (s.returned && s.status === 'completed') { // revenu sur le même compte : pas un retrait, seuls ses frais sont sortis
      const f = Number.isSafeInteger(s.returned.feeMinor) && s.returned.feeMinor > 0 ? s.returned.feeMinor : 0;
      r.detail.sweepsReturned += m; r.detail.sweepReturnFees += f; r.corrections += f;
    } else if (s.status === 'initiated' || s.status === 'completed') r.retire += m;
    else if (s.status === 'reserved') { r.engage += m; r.detail.sweepsReserved += m; }
    else if (s.status === 'sending') { r.engage += m; r.detail.sweepsSending += m; r.uncertain.push({ kind: 'company_withdrawal_sending', ref: String(s.id || ''), amountMinor: m }); }
  }

  // ── Argent des prestataires ──────────────────────────────────────────────────────────────────────────────────
  for (const w of wallets) {
    const c = up(w.currency);
    const m = storedToMinor(w.balance, c);
    if (m > 0) { row(c).pros += m; row(c).detail.wallets += m; }
  }
  for (const t of withdrawals) {
    const c = up(t.currency);
    const r = row(c);
    const m = storedToMinor(Math.abs(Number(t.amount) || 0), c);
    if (t.status === 'pending') { r.pros += m; r.detail.withdrawalsPending += m; }
    else if (t.status === 'processing' && !String(t.referenceId || '').trim()) {
      r.pros += m; r.detail.withdrawalsUncertain += m;
      r.uncertain.push({ kind: 'provider_withdrawal_without_reference', ref: String(t.id || ''), amountMinor: m });
    } else if (t.status === 'failed' && /rejeté par la banque/i.test(String(t.failureReason || ''))
      && !(t.meta && t.meta.recreditedV4)) {
      // Rejeté et synchronisé SANS recrédit (ancien chemin) : l'argent appartient toujours au prestataire.
      r.pros += m; r.detail.withdrawalsFailedNotRecredited += m;
      r.uncertain.push({ kind: 'provider_withdrawal_failed_not_recredited', ref: String(t.id || ''), amountMinor: m });
    }
  }
  for (const oc of ownerCredits) {
    const c = up(oc.currency);
    const m = storedToMinor(oc.amount, c);
    if (m > 0) { row(c).reserves += m; row(c).detail.ownerCredits += m; }
  }

  const readAt = toDate(availableReadAt);
  const recent = !!(available && readAt && nowD.getTime() - readAt.getTime() <= freshMs);
  const currencies = [...rows.values()].map((r) => {
    const x = {
      commissions: r.commissions, identites: r.identites, boutique: r.boutique, corrections: r.corrections,
      retire: r.retire, engage: r.engage, banque: r.banque, pros: r.pros, bloque: r.bloque, reserves: r.reserves,
      rapproche: r.unattributable === 0,
      fraisConnus: !!fees && !feesUnknownIn.has(r.currency),
      recent,
      devise: r.currency,
      deviseBanque: available ? r.currency : null,
    };
    const d = plafondDetail(x);
    const major = (m) => fromMinor(m, r.currency);
    return {
      currency: r.currency,
      account: r.account,
      inputsMinor: Object.fromEntries(Object.entries(x).filter(([, v]) => typeof v === 'number')),
      flags: { rapproche: x.rapproche, fraisConnus: x.fraisConnus, recent: x.recent, bankCurrencyKnown: !!available },
      capMinor: d.cap,
      cap: d.cap === null ? null : major(d.cap),
      state: d.state, // ok | a_verifier
      why: d.why,
      gainsMinor: d.gainsMinor,
      freeMinor: d.freeMinor,
      limitedBy: d.limitedBy || null,
      excessMinor: d.excessMinor === undefined ? null : d.excessMinor,
      detailMinor: r.detail,
      unattributed: r.unattributed,
      uncertain: r.uncertain,
    };
  }).filter((c) => c.currency === 'EUR' || Object.values(c.inputsMinor).some(Boolean) || c.unattributed.length || c.uncertain.length)
    .sort((a, b) => (a.currency === 'EUR' ? -1 : b.currency === 'EUR' ? 1 : a.currency.localeCompare(b.currency)));
  return {
    generatedAt: nowD.toISOString(), delayDays, scope: 'all_history', availableKnown: !!available,
    availableReadAt: readAt ? readAt.toISOString() : null, fees: fees || null, currencies,
  };
}

/**
 * Barème de frais carte configuré (relevé dans Airwallex, refonte_v4/FRAIS_AIRWALLEX.md) ou null :
 *   FINANCE_V4_CARD_FEE_RATE=0.046 · FINANCE_V4_CARD_FEE_FIXED_MINOR=28 (unités mineures de
 *   FINANCE_V4_CARD_FEE_FIXED_CURRENCY, EUR par défaut : 0,28 €). Le fixe est converti pour les autres devises gérées
 *   (utils/eurRates667), arrondi au-dessus.
 */
function feeConfig(env = process.env) {
  const raw = String(env.FINANCE_V4_CARD_FEE_RATE || '').trim();
  const rate = Number(raw);
  if (raw === '' || !Number.isFinite(rate) || rate < 0 || rate > 0.2) return null;
  const fixed = Number(env.FINANCE_V4_CARD_FEE_FIXED_MINOR || 0);
  const fixedMinor = Number.isSafeInteger(fixed) && fixed >= 0 ? fixed : 0;
  const fixedCurrency = up(env.FINANCE_V4_CARD_FEE_FIXED_CURRENCY || 'EUR');
  const fixedMinorByCurrency = { [fixedCurrency]: fixedMinor };
  try {
    const { TABLE, rateOf } = require('../utils/eurRates667');
    const { factorOf } = require('../utils/minorUnits2112');
    const base = rateOf(fixedCurrency); // unités de fixedCurrency pour 1 €
    if (base) {
      for (const c of Object.keys(TABLE)) {
        const r = rateOf(c);
        if (!r || c === fixedCurrency) continue;
        const major = (fixedMinor / factorOf(fixedCurrency)) * (r / base);
        fixedMinorByCurrency[c] = Math.ceil(major * factorOf(c) - 1e-9);
      }
    }
  } catch (_) { /* seule la devise du fixe est connue */ }
  return { rate, fixedMinor, fixedCurrency, fixedMinorByCurrency, source: 'configured_rate' };
}

/** Lecture seule : base + solde Airwallex. `collectShopLines` = lignes boutique enrichies (adminRoutes). */
async function loadLedgerInput({ collectShopLines } = {}) {
  const Booking = require('../models/Booking');
  const Sitter = require('../models/Sitter');
  const Walker = require('../models/Walker');
  const Owner = require('../models/Owner');
  const WalletTransaction = require('../models/WalletTransaction');
  const CompanySweep = require('../models/CompanySweep');
  const airwallex = require('./airwallexService');
  const testIds = await require('./financeTestAccountsV4').loadTestIds({ Owner, Sitter, Walker });

  const [available, bookings, sweeps, sitters, walkers, wds] = await Promise.all([
    airwallex.getAvailableBalances().catch(() => null),
    Booking.find({ paymentStatus: { $in: ['paid', 'refund'] } })
      .select('paymentStatus paymentProvider paidAt refundedAt payoutStatus airwallexPayoutId pricing ownerId sitterId walkerId').lean(),
    CompanySweep.find({}).select('status currency amount amountMinor payoutId').lean(),
    Sitter.find({ walletBalance: { $gt: 0 } }).select('walletBalance walletCurrency').lean(),
    Walker.find({ walletBalance: { $gt: 0 } }).select('walletBalance walletCurrency').lean(),
    WalletTransaction.find({ type: 'debit_withdrawal', status: { $in: ['pending', 'processing', 'failed'] } })
      .select('status amount currency referenceId failureReason meta').lean(),
  ]);
  const readAt = available ? new Date() : null;
  let adjustments = [];
  try { adjustments = await require('../models/AccountingAdjustment').find({}).select('amount source').lean(); } catch (_) { adjustments = []; }
  let ownerCredits = [];
  try {
    ownerCredits = await require('../models/OwnerCredit').find({ used: false, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] })
      .select('amount currency').lean();
  } catch (_) { ownerCredits = []; }
  let shopLines = [];
  if (typeof collectShopLines === 'function') {
    shopLines = (await collectShopLines()).map((l) => ({ ...l, isTest: testIds.isTestLine(l) }));
  }
  return {
    available,
    availableReadAt: readAt,
    bookings: bookings.map((b) => ({ ...b, id: String(b._id), isTest: testIds.isTestBooking(b) })),
    shopLines,
    adjustments,
    sweeps: sweeps.map((s) => ({ ...s, id: String(s._id), returned: require('./companySweepReturns3012').returnedSweep(s) })),
    wallets: [...sitters, ...walkers].map((d) => ({ balance: d.walletBalance, currency: d.walletCurrency })),
    withdrawals: wds.map((t) => ({ ...t, id: String(t._id) })),
    ownerCredits,
    fees: feeConfig(),
  };
}

async function loadLedger(opts = {}) {
  const input = await loadLedgerInput(opts);
  let delayDays = 10;
  try { delayDays = require('./settlementWait2112').settlementDelayDays(); } catch (_) { /* défaut */ }
  return computeLedger({ ...input, delayDays });
}

module.exports = { computeLedger, loadLedgerInput, loadLedger, feeConfig, cardFeeMinor };
