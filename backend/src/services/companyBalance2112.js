/**
 * 21/12/2026 (FLO, ordre de Daniel) — « Retirer mes bénéfices société » : trois montants justes, par devise.
 *
 *   1. CE QUE TU PEUX RETIRER MAINTENANT = ton bénéfice déjà RÉGLÉ chez Airwallex (commissions + boutique payée par
 *      Airwallex + vérifications d'identité + dons/ajustements − déjà retiré), plafonné à
 *      « disponible Airwallex − ce qui est dû aux prestataires et déjà dans ce disponible ». Jamais l'argent d'un
 *      prestataire. C'est le SEUL montant proposé au retrait.
 *   2. CE QUI ATTEND POUR LES PRESTATAIRES = portefeuilles + retraits en attente + versements à venir des réservations
 *      payées, réglé / pas encore réglé, avec dates prévues.
 *   3. CE QUI ATTEND POUR TOI = tes gains pas encore réglés, par source, avec la date prévue
 *      (date de paiement + AIRWALLEX_SETTLEMENT_DAYS, même règle que settlementWait2112).
 *
 * Les achats Apple / Google sont versés par les stores sur le compte bancaire, PAS via Airwallex : affichés à part,
 * jamais dans le retirable. Devises séparées, jamais additionnées. `computeCompanyBalance` est PURE (testée).
 */

const wait = require('./settlementWait2112');

const DAY = 86400000;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const floor2 = (n) => Math.floor((Number(n) || 0) * 100 + 1e-6) / 100;
const up = (v) => String(v == null ? '' : v).trim().toUpperCase() || 'EUR';
const toDate = (v) => { if (!v) return null; const d = new Date(v); return Number.isFinite(d.getTime()) ? d : null; };
const dayKey = (d) => d.toISOString().slice(0, 10);

const SOURCES = ['commissions', 'shop', 'identity', 'other'];

function emptyCur(cur) {
  const src = () => ({ settled: 0, pending: 0, pendingByDate: {} });
  return {
    currency: cur,
    available: 0,
    sources: { commissions: src(), shop: src(), identity: src(), other: src() },
    swept: 0,
    stores: 0, // Apple / Google : hors Airwallex
    providers: { wallets: 0, pendingWithdrawalsSettled: 0, pendingWithdrawalsUnsettled: 0, unreleasedSettled: 0, unreleasedUnsettled: 0, unsettledByDate: {} },
  };
}

/**
 * @param {object} p
 * @param {Object<string,number>|null} p.available — disponible Airwallex par devise (null = illisible → rien retirable)
 * @param {Array<{source:string, amount:number, currency:string, paidAt:Date|string}>} p.earnings — gains HoPetSit
 *        passés par Airwallex (source : commissions | shop | identity | other)
 * @param {Array<{amount:number, currency:string}>} p.stores — achats Apple / Google (hors Airwallex)
 * @param {Array<{amount:number, currency:string}>} p.swept — retraits société déjà faits (initiés ou terminés)
 * @param {Array<{balance:number, currency:string}>} p.wallets — soldes des portefeuilles prestataires
 * @param {Array<{amount:number, currency:string, settled:boolean, settleAt?:Date}>} p.pendingWithdrawals — retraits pas encore envoyés
 * @param {Array<{net:number, currency:string, paidAt:Date|string}>} p.unreleased — réservations payées pas encore versées
 */
function computeCompanyBalance({
  available = null, earnings = [], stores = [], swept = [], wallets = [], pendingWithdrawals = [], unreleased = [],
  now = new Date(), delayDays = wait.settlementDelayDays(),
} = {}) {
  const nowD = toDate(now) || new Date();
  const by = new Map();
  const cur = (c) => { const k = up(c); if (!by.has(k)) by.set(k, emptyCur(k)); return by.get(k); };
  const settleAt = (paidAt) => { const d = toDate(paidAt); return d ? new Date(d.getTime() + delayDays * DAY) : null; };

  if (available && typeof available === 'object') {
    for (const [c, v] of Object.entries(available)) if (Number(v)) cur(c).available = r2(v);
  }
  cur('EUR'); // repère toujours visible

  for (const e of earnings) {
    const amount = Number(e.amount) || 0;
    if (!amount) continue;
    const c = cur(e.currency);
    const src = c.sources[SOURCES.includes(e.source) ? e.source : 'other'];
    const at = settleAt(e.paidAt);
    if (!at || at <= nowD) src.settled = r2(src.settled + amount);
    else {
      src.pending = r2(src.pending + amount);
      const k = dayKey(at);
      src.pendingByDate[k] = r2((src.pendingByDate[k] || 0) + amount);
    }
  }
  for (const s of stores) { const c = cur(s.currency); c.stores = r2(c.stores + (Number(s.amount) || 0)); }
  for (const s of swept) { const c = cur(s.currency); c.swept = r2(c.swept + Math.abs(Number(s.amount) || 0)); }

  for (const w of wallets) {
    const b = Number(w.balance) || 0;
    if (b > 0) { const c = cur(w.currency); c.providers.wallets = r2(c.providers.wallets + b); }
  }
  for (const w of pendingWithdrawals) {
    const a = Math.abs(Number(w.amount) || 0);
    const p = cur(w.currency).providers;
    if (w.settled) p.pendingWithdrawalsSettled = r2(p.pendingWithdrawalsSettled + a);
    else {
      p.pendingWithdrawalsUnsettled = r2(p.pendingWithdrawalsUnsettled + a);
      const at = toDate(w.settleAt);
      if (at) { const k = dayKey(at); p.unsettledByDate[k] = r2((p.unsettledByDate[k] || 0) + a); }
    }
  }
  for (const u of unreleased) {
    const a = Number(u.net) || 0;
    if (!a) continue;
    const p = cur(u.currency).providers;
    const at = settleAt(u.paidAt);
    if (!at || at <= nowD) p.unreleasedSettled = r2(p.unreleasedSettled + a);
    else {
      p.unreleasedUnsettled = r2(p.unreleasedUnsettled + a);
      const k = dayKey(at);
      p.unsettledByDate[k] = r2((p.unsettledByDate[k] || 0) + a);
    }
  }

  const currencies = [...by.values()].map((c) => {
    const earnedSettled = r2(SOURCES.reduce((s, k) => s + c.sources[k].settled, 0));
    const earnedPending = r2(SOURCES.reduce((s, k) => s + c.sources[k].pending, 0));
    const p = c.providers;
    // Dû aux prestataires ET déjà dans le disponible Airwallex (les portefeuilles sont comptés en entier : prudent).
    const owedInAvailable = r2(p.wallets + p.pendingWithdrawalsSettled + p.unreleasedSettled);
    const owedTotal = r2(owedInAvailable + p.pendingWithdrawalsUnsettled + p.unreleasedUnsettled);
    const cap = r2(Math.max(0, c.available - owedInAvailable));
    const mine = r2(Math.max(0, earnedSettled - c.swept));
    // Déjà retiré AU-DELÀ du bénéfice réglé (anciens retraits faits avant le règlement) : sera déduit de ce qui arrive.
    const advance = r2(Math.max(0, c.swept - earnedSettled));
    const withdrawable = available ? floor2(Math.min(mine, cap)) : 0;
    const pendingForYou = {};
    for (const k of SOURCES) for (const [d, v] of Object.entries(c.sources[k].pendingByDate)) pendingForYou[d] = r2((pendingForYou[d] || 0) + v);
    const sortDates = (o) => Object.entries(o).sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => ({ date, amount }));
    return {
      currency: c.currency,
      // 1. retirable maintenant
      withdrawable,
      available: c.available,
      owedInAvailable,
      earnedSettled,
      swept: c.swept,
      // Pourquoi moins que le bénéfice réglé ? (le disponible Airwallex ne le couvre pas)
      limitedByAvailable: available ? mine > cap : false,
      // 3. attend pour toi
      sources: Object.fromEntries(SOURCES.map((k) => [k, {
        settled: c.sources[k].settled,
        pending: c.sources[k].pending,
        pendingByDate: sortDates(c.sources[k].pendingByDate),
      }])),
      pendingForYou: { total: earnedPending, byDate: sortDates(pendingForYou), advance, netToCome: r2(Math.max(0, earnedPending - advance)) },
      // Le disponible Airwallex ne couvre pas tout ce qui est dû aux prestataires (portefeuilles crédités avant règlement).
      providersShortfall: available ? r2(Math.max(0, owedInAvailable - c.available)) : 0,
      // 2. attend pour les prestataires
      providers: {
        total: owedTotal,
        settled: owedInAvailable,
        unsettled: r2(p.pendingWithdrawalsUnsettled + p.unreleasedUnsettled),
        wallets: p.wallets,
        pendingWithdrawals: r2(p.pendingWithdrawalsSettled + p.pendingWithdrawalsUnsettled),
        unreleased: r2(p.unreleasedSettled + p.unreleasedUnsettled),
        unsettledByDate: sortDates(p.unsettledByDate),
      },
      stores: c.stores,
    };
  }).filter((c) => c.currency === 'EUR' || c.available || c.withdrawable || c.earnedSettled || c.pendingForYou.total
    || c.providers.total || c.stores || c.swept)
    .sort((a, b) => (a.currency === 'EUR' ? -1 : b.currency === 'EUR' ? 1 : a.currency.localeCompare(b.currency)));

  return { generatedAt: nowD.toISOString(), delayDays, availableKnown: !!available, currencies };
}

/** Source d'une ligne boutique (shopRevenueService.enrichPurchase) : null = pas via Airwallex. */
function shopSourceOf(line) {
  if (!line || line.excluded || line.refunded) return null;
  if (line.channel === 'apple' || line.channel === 'google_play') return 'stores';
  if (line.channel === 'promo' || line.channel === 'paypal') return null; // offert / PayPal : pas sur Airwallex
  if (line.product === 'kyc') return 'identity';
  if (line.product === 'donation') return 'other';
  return 'shop'; // carte Airwallex ou portefeuille HoPetSit
}

/** Lecture (aucune écriture) : base + solde Airwallex. `collectShopLines` = lignes boutique enrichies. */
async function loadCompanyBalance({ collectShopLines } = {}) {
  const Booking = require('../models/Booking');
  const Sitter = require('../models/Sitter');
  const Walker = require('../models/Walker');
  const WalletTransaction = require('../models/WalletTransaction');
  const CompanySweep = require('../models/CompanySweep');
  const airwallex = require('./airwallexService');
  const { withdrawalFunding } = require('./walletService');

  const [available, paid, sweeps, sitters, walkers, pendingWds] = await Promise.all([
    airwallex.getAvailableBalances().catch(() => null),
    Booking.find({ paymentStatus: 'paid', paymentProvider: { $ne: 'paypal' } })
      .select('pricing paidAt payoutStatus refundedAt').lean(),
    CompanySweep.find({ status: { $in: ['reserved', 'sending', 'initiated', 'completed'] } }).select('amount currency').lean(), // 21/12 V4 : réservés et en cours comptent comme retirés
    Sitter.find({ walletBalance: { $gt: 0 } }).select('walletBalance walletCurrency').lean(),
    Walker.find({ walletBalance: { $gt: 0 } }).select('walletBalance walletCurrency').lean(),
    WalletTransaction.find({ type: 'debit_withdrawal', status: 'pending' }).lean(),
  ]);

  const earnings = [];
  const unreleased = [];
  for (const b of paid) {
    if (b.refundedAt) continue;
    const p = b.pricing || {};
    const c = up(p.currency);
    if (Number(p.commission) > 0) earnings.push({ source: 'commissions', amount: Number(p.commission), currency: c, paidAt: b.paidAt });
    if (String(b.payoutStatus || '') !== 'completed' && Number(p.netPayout) > 0) {
      unreleased.push({ net: Number(p.netPayout), currency: c, paidAt: b.paidAt });
    }
  }
  const stores = [];
  if (typeof collectShopLines === 'function') {
    for (const l of await collectShopLines()) {
      const s = shopSourceOf(l);
      if (!s || !(Number(l.amount) > 0)) continue;
      if (s === 'stores') stores.push({ amount: l.amount, currency: l.currency });
      else earnings.push({ source: s, amount: l.amount, currency: l.currency, paidAt: l.purchasedAt });
    }
  }
  try {
    const AccountingAdjustment = require('../models/AccountingAdjustment');
    for (const a of await AccountingAdjustment.find({}).select('amount createdAt').lean()) {
      earnings.push({ source: 'other', amount: Number(a.amount) || 0, currency: 'EUR', paidAt: null }); // réglé
    }
  } catch (_) { /* pas d'ajustement */ }

  const pendingWithdrawals = [];
  for (const tx of pendingWds) {
    let f = null;
    try { f = await withdrawalFunding(tx); } catch (_) { f = null; }
    pendingWithdrawals.push({ amount: tx.amount, currency: tx.currency, settled: f ? f.settled : false, settleAt: f && f.settleAt });
  }
  return computeCompanyBalance({
    available,
    earnings,
    stores,
    swept: sweeps,
    wallets: [...sitters, ...walkers].map((d) => ({ balance: d.walletBalance, currency: d.walletCurrency })),
    pendingWithdrawals,
    unreleased,
  });
}

module.exports = { computeCompanyBalance, loadCompanyBalance, shopSourceOf, SOURCES };
