'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4 — 01-PAGES.md section Finances, 02-FINANCES.md) — VUES de lecture des pages
 * Finances, en fonctions PURES (testées) : elles reçoivent les documents déjà lus et rendent les lignes affichées.
 * Montants : unités mineures entières (`…Minor`) + valeur lisible (unités majeures). Devises jamais additionnées.
 * Jamais 0 à la place d'un inconnu : `null` + un état « inconnu » / « à rapprocher ».
 */

const crypto = require('crypto');
const { storedToMinor, fromMinor, normCurrency } = require('../utils/minorUnits2112');
const { cardFeeMinor } = require('./financeLedgerV4');

const DAY = 86400000;
const up = (c) => normCurrency(c) || 'EUR';
const sid = (v) => (v == null ? '' : String(v._id || v));
const toDate = (v) => { if (!v) return null; const d = new Date(v); return Number.isFinite(d.getTime()) ? d : null; };
const iso = (v) => { const d = toDate(v); return d ? d.toISOString() : null; };
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const money = (minor, cur) => (minor === null || minor === undefined ? null : fromMinor(minor, cur));

const PERIODS = { '30d': 30, '6m': 183, '2y': 731, all: null };
/** Début de la période (Date) ou null pour « tout ». Valeur inconnue → null (tout). */
function periodStart(period, now = new Date()) {
  const d = PERIODS[String(period || 'all')];
  return d ? new Date(toDate(now).getTime() - d * DAY) : null;
}

// ═══ Affectation paiement ↔ écriture de portefeuille ↔ retrait (premier crédit arrivé, premier consommé) ═══════
const REAL_CREDIT = (t) => t.type === 'credit_booking' && !(t.meta && t.meta.withdrawable === false)
  && t.status !== 'failed' && t.status !== 'cancelled';
const LIVE_DEBIT = new Set(['pending', 'processing', 'completed']);
const IS_DEBIT = (t) => ['debit_withdrawal', 'debit_shop', 'debit_purchase'].includes(t.type) && LIVE_DEBIT.has(t.status);

/**
 * Affecte, DANS UN MÊME PORTEFEUILLE et une même devise, chaque débit (retrait, achat) aux crédits de réservation
 * dans l'ordre du journal. Règle du registre, jamais un rapprochement par nom ou par montant : un retrait non couvert
 * par des crédits connus, ou un crédit d'une autre devise, est rendu « à rapprocher ».
 * @param {Array} txs  lignes WalletTransaction d'UN portefeuille (userId + userRole)
 * @returns {{ allocations: object[], unallocatedDebits: object[], creditsLeft: object[] }}
 */
function allocateWallet(txs) {
  const sorted = [...txs].sort((a, b) => (toDate(a.createdAt) || 0) - (toDate(b.createdAt) || 0) || sid(a).localeCompare(sid(b)));
  const credits = []; // { tx, leftMinor, cur }
  const allocations = []; const unallocatedDebits = [];
  for (const t of sorted) {
    const cur = up(t.currency);
    if (REAL_CREDIT(t) || (t.type === 'admin_adjustment' && Number(t.amount) > 0 && t.status === 'completed')) {
      credits.push({ tx: t, cur, leftMinor: storedToMinor(Math.abs(Number(t.amount) || 0), cur) });
      continue;
    }
    if (!IS_DEBIT(t)) continue;
    let need = storedToMinor(Math.abs(Number(t.amount) || 0), cur);
    for (const c of credits) {
      if (need <= 0) break;
      if (c.cur !== cur || c.leftMinor <= 0) continue;
      const take = Math.min(need, c.leftMinor);
      c.leftMinor -= take; need -= take;
      allocations.push({
        creditTxId: sid(c.tx), bookingId: c.tx.bookingId ? sid(c.tx.bookingId) : null, debitTxId: sid(t),
        debitType: t.type, debitStatus: t.status, amountMinor: take, currency: cur, basis: 'wallet_ledger_order',
      });
    }
    if (need > 0) unallocatedDebits.push({ debitTxId: sid(t), debitType: t.type, amountMinor: need, currency: cur, state: 'to_reconcile' });
  }
  return {
    allocations,
    unallocatedDebits,
    creditsLeft: credits.filter((c) => c.leftMinor > 0).map((c) => ({ creditTxId: sid(c.tx), bookingId: c.tx.bookingId ? sid(c.tx.bookingId) : null, amountMinor: c.leftMinor, currency: c.cur })),
  };
}

// ═══ Retrait prestataire : état lisible ═══════════════════════════════════════════════════════════════════════
function withdrawalState(t) {
  if (t.status === 'pending') return t.awaitingSettlement ? 'awaiting_settlement' : 'reserved';
  if (t.status === 'processing') return String(t.referenceId || '').trim() ? 'sent' : 'uncertain';
  if (t.status === 'completed') return /^virement manuel/.test(String(t.lastProof || '')) || (t.meta && t.meta.manualBy) ? 'settled_manual' : 'settled';
  if (t.status === 'failed') return t.meta && t.meta.returnedAfterCompletion ? 'returned' : 'rejected';
  if (t.status === 'cancelled') return 'cancelled';
  return 'unknown';
}
const WITHDRAWAL_LABELS = {
  awaiting_settlement: 'Attend le règlement Airwallex',
  reserved: 'Retrait réservé, pas encore envoyé',
  sent: 'Instruction envoyée à Airwallex',
  uncertain: 'Statut incertain : Airwallex à interroger avant tout envoi',
  settled: 'Règlement confirmé par Airwallex',
  settled_manual: 'Marqué viré à la main (référence fournie)',
  rejected: 'Rejeté',
  returned: 'Retour bancaire après virement',
  cancelled: 'Annulé',
  unknown: 'Inconnu',
};

/** Compte bancaire masqué : « FR · IBAN · ••••1234 · EUR » (jamais le numéro). `plainNumber` déjà déchiffré. */
function maskBank({ country = '', type = '', plainNumber = '', currency = '' } = {}) {
  const n = String(plainNumber || '').replace(/\s+/g, '');
  if (!n) return null;
  return [country, type ? String(type).toUpperCase() : '', `••••${n.slice(-4)}`, currency].filter(Boolean).join(' · ');
}

function withdrawalRow(t, { provider = null, accountMasked = null, sources = [], isTest = false } = {}) {
  const cur = up(t.currency);
  const minor = Number.isSafeInteger(t.amountMinor) ? t.amountMinor : storedToMinor(Math.abs(Number(t.amount) || 0), cur);
  const state = withdrawalState(t);
  const proofAt = t.lastProofAt || (t.status === 'completed' ? t.completedAt : null);
  return {
    id: sid(t),
    ref: `V-${sid(t).slice(-6)}`,
    provider,
    role: t.userRole,
    method: t.withdrawalMethod || '',
    currency: cur,
    amountMinor: minor,
    amount: money(minor, cur),
    state,
    stateLabel: WITHDRAWAL_LABELS[state],
    requestedAt: iso(t.createdAt),
    settledAt: t.status === 'completed' ? iso(t.completedAt) : null,
    expectedSettlementAt: iso(t.expectedSettlementAt),
    reference: String(t.referenceId || '') || null,
    requestId: t.payoutRequestId || null,
    reason: String(t.failureReason || '') || null,
    accountMasked,
    lastProof: t.lastProof || (t.status === 'completed' && t.referenceId ? `Airwallex ${t.referenceId}` : null),
    lastProofAt: iso(proofAt),
    receiptIsNotArrival: state === 'sent', // un accusé de réception ne prouve pas l'arrivée sur l'IBAN
    sources,
    isTest,
  };
}

// ═══ Paiement : une ligne par paiement réel ═══════════════════════════════════════════════════════════════════
const ACT = {
  blocked_before_start: ['provider', 'Prestation pas encore faite ou en cours : fonds bloqués jusqu\'au rendu confirmé'],
  blocked_held: ['provider', 'Compte bancaire du prestataire manquant : fonds bloqués'],
  blocked: ['owner', 'Rendu à confirmer : fonds bloqués 48 h après le rendu'],
  payout_failed: ['admin', 'Versement en échec : à examiner'],
  available: ['provider', 'Crédité au portefeuille : le prestataire peut retirer'],
  reserved: ['airwallex', 'Retrait demandé : virement en attente'],
  awaiting_settlement: ['airwallex', 'Retrait en attente du règlement du paiement'],
  sent: ['airwallex', 'Instruction envoyée : confirmation bancaire attendue'],
  uncertain: ['admin', 'Statut incertain : interroger Airwallex'],
  settled: ['none', 'Viré au prestataire, règlement confirmé'],
  settled_manual: ['none', 'Viré à la main (référence fournie)'],
  rejected: ['admin', 'Virement rejeté : vérifier le compte du prestataire'],
  returned: ['admin', 'Retour bancaire : vérifier le compte du prestataire'],
  sent_paypal: ['none', 'Versé par PayPal'],
  refunded: ['none', 'Remboursé au propriétaire'],
  refund_pending: ['admin', 'Remboursement à faire (échec précédent)'],
  disputed: ['admin', 'Litige : fonds gelés'],
  to_reconcile: ['admin', 'À rapprocher : aucune preuve d\'affectation'],
};

/**
 * @param {object} b  réservation (lean) avec pricing, statuts, dates, ids
 * @param {object} ctx  { names: Map, isTest:boolean, credit: tx|null, allocations: object[] (de ce crédit),
 *                        withdrawalsById: Map, fees: {rate,fixedMinor}|null, delayDays, now, disputed:boolean }
 */
function paymentRow(b, ctx = {}) {
  const p = b.pricing || {};
  const cur = up(p.currency);
  const total = num(p.totalPrice); const com = num(p.commission); const net = num(p.netPayout);
  const totalM = total === null ? null : storedToMinor(total, cur);
  const comM = com === null ? null : storedToMinor(com, cur);
  const netM = net === null ? null : storedToMinor(net, cur);
  const paypal = String(b.paymentProvider || '') === 'paypal';
  const fees = ctx.fees && !paypal && totalM !== null ? cardFeeMinor(totalM, cur, ctx.fees) : null;
  const providerId = b.walkerId || b.sitterId;
  const providerRole = b.walkerId ? 'walker' : 'sitter';
  const names = ctx.names || new Map();

  // État de la part du prestataire, indépendant de celui de la commission.
  let shareState;
  let shareRefs = [];
  if (b.refundedAt || b.paymentStatus === 'refunded') shareState = 'refunded';
  else if (b.paymentStatus === 'refund') shareState = 'refund_pending';
  else if (ctx.disputed || b.confirmationStatus === 'disputed') shareState = 'disputed';
  else if (String(b.payoutStatus || '') !== 'completed') {
    const ps = String(b.payoutStatus || '');
    if (ps === 'failed') shareState = 'payout_failed';
    else if (ps === 'held') shareState = 'blocked_held';
    else if (['awaiting_start', 'in_progress'].includes(b.confirmationStatus)
      || (toDate(b.startDate) && toDate(b.startDate) > (toDate(ctx.now) || new Date()))) shareState = 'blocked_before_start';
    else shareState = 'blocked';
  } else if (paypal || b.payoutMethod === 'paypal') shareState = 'sent_paypal';
  else if (!ctx.credit) shareState = 'to_reconcile';
  else {
    const allocs = ctx.allocations || [];
    const usedMinor = allocs.reduce((s, a) => s + a.amountMinor, 0);
    const creditMinor = storedToMinor(Math.abs(Number(ctx.credit.amount) || 0), cur);
    shareRefs = allocs.map((a) => ({ withdrawalId: a.debitTxId, type: a.debitType, amountMinor: a.amountMinor }));
    if (usedMinor < creditMinor) shareState = 'available';
    else {
      // Le crédit est entièrement consommé : l'état le moins avancé de ses retraits fait foi.
      const order = ['uncertain', 'rejected', 'returned', 'awaiting_settlement', 'reserved', 'sent', 'settled_manual', 'settled'];
      const states = allocs.map((a) => {
        const w = ctx.withdrawalsById && ctx.withdrawalsById.get(a.debitTxId);
        return a.debitType === 'debit_withdrawal' ? (w ? withdrawalState(w) : 'to_reconcile') : 'settled';
      });
      shareState = states.includes('to_reconcile') ? 'to_reconcile' : (order.find((s) => states.includes(s)) || 'settled');
    }
  }
  const [actor, reason] = ACT[shareState] || ['admin', 'Inconnu'];
  const settleAt = toDate(b.paidAt) ? new Date(toDate(b.paidAt).getTime() + (ctx.delayDays || 10) * DAY) : null;
  return {
    id: sid(b),
    ref: `P-${sid(b).slice(-6)}`,
    bookingId: sid(b),
    paymentId: b.airwallexPaymentIntentId || b.paypalCaptureId || b.paypalOrderId || null, // identifiant immuable
    account: paypal ? 'paypal' : 'airwallex',
    channel: paypal ? 'paypal' : ((b.paidClaim661 && b.paidClaim661.method) || 'card'),
    currency: cur,
    type: b.serviceType || null,
    startDate: iso(b.startDate),
    endDate: iso(b.endDate),
    paidAt: iso(b.paidAt),
    settlementEstimatedAt: iso(settleAt),
    client: { id: sid(b.ownerId), name: names.get(sid(b.ownerId)) || null, role: 'owner' },
    provider: { id: sid(providerId), name: names.get(sid(providerId)) || null, role: providerRole },
    pairKey: `${sid(b.ownerId)}>${sid(providerId)}`,
    collectedMinor: totalM,
    refundedMinor: b.refundedAt || b.paymentStatus === 'refunded' ? totalM : 0,
    providerShareMinor: netM,
    commissionMinor: comM,
    commissionRate: num(p.commissionRate),
    feesMinor: fees, // null = inconnu (jamais 0)
    feesSource: fees === null ? 'unknown' : 'configured_rate',
    netHoPetSitMinor: fees === null || comM === null ? null : comM - fees, // inconnu si les frais sont inconnus
    collected: money(totalM, cur),
    providerShare: money(netM, cur),
    commission: money(comM, cur),
    fees: money(fees, cur),
    netHoPetSit: fees === null || comM === null ? null : money(comM - fees, cur),
    providerShareState: shareState,
    providerShareRefs: shareRefs,
    commissionState: b.refundedAt || b.paymentStatus === 'refunded' ? 'reversed'
      : (settleAt && settleAt <= (toDate(ctx.now) || new Date()) ? 'settled' : 'pending_settlement'),
    whoMustAct: { actor, reason },
    isTest: !!ctx.isTest,
  };
}

/** Ajoute à chaque ligne le nombre de paiements du même couple client → prestataire. */
function markPairs(rows) {
  const n = new Map();
  for (const r of rows) n.set(r.pairKey, (n.get(r.pairKey) || 0) + 1);
  return rows.map((r) => ({ ...r, pairCount: n.get(r.pairKey) }));
}

/** Totaux par devise (jamais additionnés entre devises). `null` dans une ligne rend le total de ce champ inconnu. */
function totalsByCurrency(rows, fields) {
  const out = {};
  for (const r of rows) {
    const c = r.currency;
    if (!out[c]) { out[c] = { count: 0 }; for (const f of fields) out[c][f] = 0; }
    out[c].count += 1;
    for (const f of fields) {
      if (out[c][f] === null) continue;
      out[c][f] = r[f] === null || r[f] === undefined ? null : out[c][f] + r[f];
    }
  }
  return out;
}

// ═══ Boutique : cadeaux / essais / payés / remboursés, sans double compte ════════════════════════════════════
function shopCategory(l) {
  if (l.refunded) return 'refunded';
  if (l.excluded) return 'test';
  if (l.isTest) return 'test';
  if (l.channel === 'promo') {
    const pid = String(l.paymentId || '');
    return /^(gift_|admin|adminpremium|staff_free_)/i.test(pid) || /gift/i.test(String(l.source || '')) ? 'gift' : 'trial';
  }
  if (Number(l.amount) > 0) return 'paid';
  return 'untraced';
}

/**
 * Lignes boutique affichées : une par achat. Deux lignes au même identifiant de paiement (abonnement relevé dans
 * `payments` ET dans `history`) = UNE vente : la seconde est marquée `duplicateOf` et ne compte nulle part.
 */
function shopRows(lines, { fees = null } = {}) {
  const seen = new Map();
  const usedIds = new Map();
  const rows = [];
  for (const l of lines) {
    const cur = up(l.currency);
    const pid = String(l.paymentId || '').trim();
    const key = pid && pid !== '-' ? `${l.channel}|${pid}` : null;
    const dupOf = key && seen.has(key) ? seen.get(key) : null;
    // Identifiant STABLE et UNIQUE, dérivé de l'_id du document (profil, abonnement, don…) + produit + date + paiement :
    // avant, « B- » + 8 derniers caractères de « id + date en texte » donnait « B-rd Time) » pour toutes les
    // vérifications d'identité sans paiement (21/12, relevé par ADA). Doublon exact restant → suffixe -2, -3…
    const base = crypto.createHash('sha1')
      .update([sid(l.docId || l._id || l.userId), l.product || '', l.channel || '', iso(l.purchasedAt) || '', pid, String(l.plan || l.tier || '')].join('|'))
      .digest('hex').slice(0, 10);
    const n = (usedIds.get(base) || 0) + 1; usedIds.set(base, n);
    const id = n === 1 ? `B-${base}` : `B-${base}-${n}`;
    const amountMinor = storedToMinor(l.amount, cur);
    const category = dupOf ? 'duplicate' : shopCategory(l);
    const storeFeeMinor = storedToMinor(l.storeFee, cur);
    const cardFee = l.channel === 'airwallex' && category === 'paid' ? (fees ? cardFeeMinor(amountMinor, cur, fees) : null) : 0;
    const row = {
      id,
      paymentId: pid && pid !== '-' ? pid : null,
      product: l.product || null,
      shopProduct: l.shopProduct || null,
      channel: l.channel,
      platform: l.platform || null,
      currency: cur,
      category,
      duplicateOf: dupOf,
      amountMinor: category === 'paid' ? amountMinor : 0,
      amount: category === 'paid' ? money(amountMinor, cur) : 0,
      giftedValue: l.giftedValue || 0,
      estimated: !!l.estimated,
      feeMinor: category !== 'paid' ? 0 : (l.channel === 'apple' || l.channel === 'google_play' ? storeFeeMinor : cardFee),
      purchasedAt: iso(l.purchasedAt),
      userId: sid(l.userId) || null,
      role: l.role || null,
      userName: l.userName || l.name || null,
      invoiceId: l.invoiceId || null,
      isTest: !!l.isTest,
    };
    rows.push(row);
    if (key && !dupOf) seen.set(key, id);
  }
  // Frais par canal et par devise ; null si un frais est inconnu (carte sans taux configuré).
  const feesByChannel = {};
  for (const r of rows) {
    if (r.category !== 'paid') continue;
    const k = `${r.channel}|${r.currency}`;
    if (!feesByChannel[k]) feesByChannel[k] = { channel: r.channel, currency: r.currency, count: 0, grossMinor: 0, feeMinor: 0 };
    const f = feesByChannel[k];
    f.count += 1; f.grossMinor += r.amountMinor;
    f.feeMinor = f.feeMinor === null || r.feeMinor === null ? null : f.feeMinor + r.feeMinor;
  }
  const counts = {};
  for (const r of rows) counts[r.category] = (counts[r.category] || 0) + 1;
  return { rows, feesByChannel: Object.values(feesByChannel), counts };
}

// ═══ Comptabilité : mouvements par devise et par jour ═════════════════════════════════════════════════════════
function booksDaily({ payments = [], withdrawals = [], sweeps = [], shop = [], from = null, to = null } = {}) {
  const days = new Map();
  const inRange = (d) => d && (!from || d >= from) && (!to || d <= to);
  const cell = (d, cur) => {
    const k = `${d.toISOString().slice(0, 10)}|${cur}`;
    if (!days.has(k)) days.set(k, { date: d.toISOString().slice(0, 10), currency: cur, collectedMinor: 0, commissionMinor: 0, providerShareMinor: 0, refundsMinor: 0, providerWithdrawalsMinor: 0, companyWithdrawalsMinor: 0, shopMinor: 0, identityMinor: 0, feesMinor: 0 });
    return days.get(k);
  };
  for (const p of payments) {
    if (p.isTest) continue;
    const d = toDate(p.paidAt); if (!inRange(d) || p.account !== 'airwallex') continue;
    const c = cell(d, p.currency);
    c.collectedMinor += p.collectedMinor || 0; c.commissionMinor += p.commissionMinor || 0; c.providerShareMinor += p.providerShareMinor || 0;
    c.refundsMinor += p.refundedMinor || 0;
    c.feesMinor = c.feesMinor === null || p.feesMinor === null ? null : c.feesMinor + p.feesMinor;
  }
  for (const w of withdrawals) {
    if (w.isTest || !['settled', 'settled_manual', 'sent'].includes(w.state)) continue;
    const d = toDate(w.settledAt || w.requestedAt); if (!inRange(d)) continue;
    cell(d, w.currency).providerWithdrawalsMinor += w.amountMinor;
  }
  for (const s of sweeps) {
    if (!['initiated', 'completed'].includes(s.status)) continue;
    const d = toDate(s.createdAt); if (!inRange(d)) continue;
    const cur = up(s.currency);
    cell(d, cur).companyWithdrawalsMinor += Number.isSafeInteger(s.amountMinor) ? s.amountMinor : storedToMinor(Math.abs(Number(s.amount) || 0), cur);
  }
  for (const r of shop) {
    if (r.category !== 'paid' || r.channel !== 'airwallex' && r.channel !== 'autre') continue;
    const d = toDate(r.purchasedAt); if (!inRange(d)) continue;
    const c = cell(d, r.currency);
    if (r.product === 'kyc') c.identityMinor += r.amountMinor; else c.shopMinor += r.amountMinor;
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date) || a.currency.localeCompare(b.currency));
}

function toCsv(rows, cols) {
  const esc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(';'), ...rows.map((r) => cols.map((c) => esc(r[c])).join(';'))].join('\n');
}

module.exports = {
  periodStart, PERIODS, allocateWallet, withdrawalState, WITHDRAWAL_LABELS, maskBank, withdrawalRow,
  paymentRow, markPairs, totalsByCurrency, shopCategory, shopRows, booksDaily, toCsv,
};
