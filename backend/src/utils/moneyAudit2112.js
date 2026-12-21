/**
 * 21/12/2026 (FLO, Daniel : « il faut tout bien régler, pas à chaque fois à moi de trouver les bugs ») —
 * AUDIT DE L'ARGENT, en LECTURE SEULE. Vérifie chaque jour les règles qui font que l'argent va à la bonne personne :
 *
 *   R1  un seul VRAI crédit par réservation (credit_booking retirable, unique par bookingId)
 *   R2  crédit = net de la réservation, dans la même devise
 *   R3  solde du portefeuille = crédits − débits (recalcul depuis le journal)
 *   R4  aucun retrait au-delà du solde (balanceAfter jamais négatif)
 *   R5  aucun retrait « viré » (completed) sans référence de virement
 *   R6  commission = total − net, et = net × taux de la réservation
 *   R7  devise cohérente : réservation = crédit = portefeuille = retrait ; compte bancaire dans la devise du portefeuille
 *   R8  réservation payée et libérée sans crédit au prestataire (ni virement direct)
 *   R9  crédit sans réservation payée
 *   R10 réservation remboursée dont le crédit n'a pas été repris
 *   R11 (675) la protection « une garde = un seul crédit » est ACTIVE en base : l'index unique
 *       (userId + idempotencyKey) du journal existe. Sans lui, deux libérations simultanées créditeraient deux fois.
 *
 * Rien n'est écrit, rien n'est déplacé. `auditMoney` est PURE (testée) ; `loadMoneyAudit` lit la base.
 */

const EPS = 0.011;
/** Correctif « une réservation se paie dans la devise du prestataire » (commit 72d41e58) : 16/12/2026 22 h 49 Paris. */
const CURRENCY_FIX_AT = new Date('2026-12-16T21:49:25Z');
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const up = (v) => String(v == null ? '' : v).trim().toUpperCase();
const sid = (v) => (v == null ? '' : String(v._id || v));
const short = (v) => sid(v).slice(-6);

const RULES = [
  ['R1', 'Un seul crédit par réservation'],
  ['R2', 'Crédit = net de la réservation (même devise)'],
  ['R3', 'Solde du portefeuille = crédits − débits'],
  ['R4', 'Aucun retrait au-delà du solde'],
  ['R5', 'Aucun retrait viré sans référence de virement'],
  ['R6', 'Commission = total − net = net × taux'],
  ['R7', 'Devise cohérente de bout en bout'],
  ['R8', 'Réservation libérée sans crédit au prestataire'],
  ['R9', 'Crédit sans réservation payée'],
  ['R10', 'Réservation remboursée, crédit non repris'],
];

const isRealCredit = (t) => t.type === 'credit_booking' && !(t.meta && t.meta.withdrawable === false)
  && t.status !== 'failed' && t.status !== 'cancelled';
const LIVE_DEBIT = new Set(['pending', 'processing', 'completed']);
const isReversal = (t) => t.type === 'admin_adjustment' && /reversal/i.test(String((t.meta && t.meta.reason) || ''));

/** Effet d'une ligne sur le solde (+ crédit, − débit, 0 sans effet). */
function balanceEffect(t) {
  const a = Math.abs(Number(t.amount) || 0);
  if (t.type === 'credit_booking') return isRealCredit(t) ? a : 0;
  if (t.type === 'refund') return t.status === 'completed' ? a : 0;
  if (t.type === 'admin_adjustment') {
    if (isReversal(t)) return -a;
    const signed = Number(t.amount) || 0; // ajustement libre : son signe fait foi
    return t.status === 'completed' ? signed : 0;
  }
  if (t.type === 'debit_withdrawal' || t.type === 'debit_shop' || t.type === 'debit_purchase') {
    return LIVE_DEBIT.has(t.status) ? -a : 0;
  }
  return 0;
}

/**
 * @param {object} p
 * @param {object[]} p.bookings — réservations payées / remboursées (pricing, paymentStatus, payoutStatus, sitterId|walkerId,
 *        paidAt, refundedAt, airwallexPayoutId, payoutId, internal)
 * @param {object[]} p.txs — tout le journal WalletTransaction
 * @param {object[]} p.providers — { id, role, walletBalance, walletCurrency, bankCountry, bankCurrency, internal }
 */
function auditMoney({ bookings = [], txs = [], providers = [] } = {}) {
  const out = new Map(RULES.map(([id, label]) => [id, { id, label, count: 0, countTest: 0, examples: [] }]));
  const provById = new Map(providers.map((p) => [`${p.role}:${sid(p.id)}`, p]));
  const provAny = new Map(providers.map((p) => [sid(p.id), p]));
  const bookingById = new Map(bookings.map((b) => [sid(b._id), b]));
  const flag = (rule, test, example) => {
    const o = out.get(rule);
    if (test) o.countTest += 1; else o.count += 1;
    if (o.examples.length < 8) o.examples.push({ ...example, test: !!test });
  };
  const provOfTx = (t) => provById.get(`${t.userRole}:${sid(t.userId)}`) || provAny.get(sid(t.userId)) || null;
  const testOfTx = (t) => {
    const p = provOfTx(t);
    const b = t.bookingId ? bookingById.get(sid(t.bookingId)) : null;
    return !!((p && p.internal) || (b && b.internal));
  };

  // R1 / R2 / R9 / R10 — crédits par réservation.
  const creditsByBooking = new Map();
  const reversalsByBooking = new Map();
  for (const t of txs) {
    if (!t.bookingId) continue;
    const k = sid(t.bookingId);
    if (isRealCredit(t)) creditsByBooking.set(k, [...(creditsByBooking.get(k) || []), t]);
    if (isReversal(t)) reversalsByBooking.set(k, [...(reversalsByBooking.get(k) || []), t]);
  }
  for (const [k, list] of creditsByBooking) {
    const b = bookingById.get(k);
    const test = testOfTx(list[0]);
    if (list.length > 1) {
      flag('R1', test, { booking: k.slice(-6), credits: list.length, amounts: list.map((t) => r2(t.amount)) });
    }
    if (!b) {
      flag('R9', test, { booking: k.slice(-6), amount: r2(list[0].amount), why: 'réservation introuvable' });
      continue;
    }
    const net = b.pricing && b.pricing.netPayout != null ? r2(b.pricing.netPayout) : null;
    const bCur = up(b.pricing && b.pricing.currency) || 'EUR';
    for (const t of list) {
      if ((net !== null && Math.abs(r2(t.amount) - net) > EPS) || up(t.currency || 'EUR') !== bCur) {
        flag('R2', test, { booking: k.slice(-6), credit: `${r2(t.amount)} ${up(t.currency || 'EUR')}`, net: `${net} ${bCur}` });
      }
    }
    const paid = String(b.paymentStatus || '') === 'paid' || String(b.paymentStatus || '') === 'refunded' || !!b.paidAt;
    if (!paid) flag('R9', test, { booking: k.slice(-6), amount: r2(list[0].amount), why: `paiement « ${b.paymentStatus || '—'} »` });
    const refunded = String(b.paymentStatus || '') === 'refunded' || !!b.refundedAt;
    if (refunded && !(reversalsByBooking.get(k) || []).length) {
      flag('R10', test, { booking: k.slice(-6), amount: r2(list[0].amount) });
    }
  }

  // R6 / R8 — réservations.
  for (const b of bookings) {
    const k = sid(b._id);
    const p = b.pricing || {};
    const test = !!b.internal;
    if (p.totalPrice != null && p.netPayout != null && p.commission != null) {
      const total = r2(p.totalPrice); const net = r2(p.netPayout); const com = r2(p.commission);
      const rate = Number(p.commissionRate);
      const badSum = Math.abs(total - (net + com)) > EPS;
      const badRate = Number.isFinite(rate) && rate > 0 && Math.abs(com - r2(net * rate)) > 0.02;
      if (badSum || badRate) {
        flag('R6', test, { booking: k.slice(-6), total, commission: com, net, rate: Number.isFinite(rate) ? rate : null });
      }
    }
    const paidOk = (String(b.paymentStatus || '') === 'paid') && !b.refundedAt;
    const released = String(b.payoutStatus || '') === 'completed';
    const direct = !!(b.airwallexPayoutId || b.payoutId);
    if (paidOk && released && !direct && !(creditsByBooking.get(k) || []).length) {
      flag('R8', test, { booking: k.slice(-6), net: p.netPayout != null ? r2(p.netPayout) : null });
    }
  }

  // R3 / R4 / R5 / R7 — portefeuilles et retraits.
  const txByUser = new Map();
  for (const t of txs) {
    const key = `${t.userRole}:${sid(t.userId)}`;
    txByUser.set(key, [...(txByUser.get(key) || []), t]);
  }
  for (const p of providers) {
    const key = `${p.role}:${sid(p.id)}`;
    const list = (txByUser.get(key) || []).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const test = !!p.internal;
    const computed = r2(list.reduce((s, t) => s + balanceEffect(t), 0));
    const stored = r2(p.walletBalance);
    if (list.length && Math.abs(computed - stored) > EPS) {
      flag('R3', test, { provider: short(p.id), role: p.role, stored, computed });
    }
    const wCur = up(p.walletCurrency) || 'EUR';
    for (const t of list) {
      const isDebit = t.type === 'debit_withdrawal' || t.type === 'debit_shop' || t.type === 'debit_purchase';
      if (isDebit && LIVE_DEBIT.has(t.status) && Number(t.balanceAfter) < -EPS) {
        flag('R4', test, { provider: short(p.id), tx: short(t._id), amount: r2(t.amount), balanceAfter: r2(t.balanceAfter) });
      }
      if (t.type === 'debit_withdrawal' && t.status === 'completed' && !String(t.referenceId || '').trim()) {
        flag('R5', test, { provider: short(p.id), tx: short(t._id), amount: r2(t.amount) });
      }
    }
    // R7a — un retrait est dans une devise que ce prestataire a réellement gagnée.
    const earned = new Set(list.filter(isRealCredit).map((t) => up(t.currency || 'EUR')));
    for (const t of list) {
      if (t.type === 'debit_withdrawal' && LIVE_DEBIT.has(t.status) && earned.size && !earned.has(up(t.currency || 'EUR'))) {
        flag('R7', test, { provider: short(p.id), tx: short(t._id), what: 'retrait dans une devise jamais gagnée', currency: up(t.currency || 'EUR') });
      }
    }
    // R7c — retrait en cours vers un compte bancaire dans une autre devise que le portefeuille (conversion Airwallex).
    const bankCur = up(p.bankCurrency);
    const open = list.filter((t) => t.type === 'debit_withdrawal' && (t.status === 'pending' || t.status === 'processing'));
    for (const t of open) {
      const c = up(t.currency || wCur);
      if (bankCur && bankCur !== c) {
        flag('R7', test, { provider: short(p.id), tx: short(t._id), what: 'retrait converti', wallet: c, bank: `${up(p.bankCountry)} ${bankCur}` });
      }
    }
  }
  // R7b — réservation payée dans une autre devise que celle du pays du prestataire.
  for (const b of bookings) {
    const pid = sid(b.sitterId || b.walkerId);
    const prov = provById.get(`${b.sitterId ? 'sitter' : 'walker'}:${pid}`) || provAny.get(pid);
    const bCur = up(b.pricing && b.pricing.currency) || 'EUR';
    if (prov && prov.profileCurrency && up(prov.profileCurrency) !== bCur && String(b.paymentStatus || '') === 'paid') {
      const ex = { booking: sid(b._id).slice(-6), what: 'réservation ≠ devise du prestataire', booking_currency: bCur, provider_currency: up(prov.profileCurrency) };
      // Avant le correctif 72d41e58 (16/12, 22 h 49 Paris) : connu, compté à part (pas d'alerte chaque jour).
      if (b.paidAt && new Date(b.paidAt) < CURRENCY_FIX_AT) {
        const o = out.get('R7'); o.countLegacy = (o.countLegacy || 0) + 1;
        if ((o.legacy || (o.legacy = [])).length < 5) o.legacy.push(ex);
      } else {
        flag('R7', !!b.internal, ex);
      }
    }
  }

  const rules = [...out.values()].map((o) => ({ ...o, ok: o.count === 0 && o.countTest === 0 }));
  return {
    rules,
    realAnomalies: rules.reduce((s, o) => s + o.count, 0),
    testAnomalies: rules.reduce((s, o) => s + o.countTest, 0),
    counts: { bookings: bookings.length, txs: txs.length, providers: providers.length },
  };
}

/**
 * 675 (21/12/2026) — R11, contrôle de STRUCTURE en lecture seule : l'index unique du journal existe-t-il en base ?
 * `count` = 1 seulement quand la base répond et que l'index manque (alerte) ; base illisible = non vérifié, sans alerte.
 */
async function ledgerKeyIndexRule675(WalletTransaction) {
  let has = null;
  try {
    const idx = await WalletTransaction.collection.indexes();
    has = idx.some((i) => i.unique === true && i.key && i.key.userId === 1 && i.key.idempotencyKey === 1);
  } catch (_) {
    has = null;
  }
  return {
    id: 'R11',
    label: 'Protection contre le double crédit active (index unique du journal)',
    count: has === false ? 1 : 0,
    countTest: 0,
    examples: has === false ? [{ what: 'index unique userId + idempotencyKey absent de la base', test: false }] : [],
    checked: has !== null,
    ok: has === true,
  };
}

/** Lecture de la base (aucune écriture) puis audit. */
async function loadMoneyAudit() {
  const Booking = require('../models/Booking');
  const WalletTransaction = require('../models/WalletTransaction');
  const Sitter = require('../models/Sitter');
  const Walker = require('../models/Walker');
  const { isInternalDoc } = require('./userCounts');
  const { bankSummary } = require('./bankAccount0912');
  let decryptFn = null;
  try { decryptFn = require('./encryption').decrypt; } catch (_) { decryptFn = null; }

  const rawBookings = await Booking.find({
    $or: [{ paidAt: { $ne: null } }, { paymentStatus: { $in: ['paid', 'refunded', 'refund'] } }],
  })
    .select('pricing paymentStatus payoutStatus status sitterId walkerId ownerId paidAt refundedAt airwallexPayoutId payoutId')
    .populate('ownerId', 'email isStaff phone')
    .limit(20000)
    .lean();
  const txs = await WalletTransaction.find({})
    .select('userId userRole type amount currency status bookingId balanceAfter referenceId meta createdAt')
    .limit(100000)
    .lean();

  const ids = { sitter: new Set(), walker: new Set() };
  for (const t of txs) if (ids[t.userRole]) ids[t.userRole].add(sid(t.userId));
  for (const b of rawBookings) {
    if (b.sitterId) ids.sitter.add(sid(b.sitterId));
    if (b.walkerId) ids.walker.add(sid(b.walkerId));
  }
  const sel = 'email isStaff phone walletBalance walletCurrency bankAccount ibanNumber airwallexBeneficiaryCurrency '
    + 'currency country countryCode location walkRates';
  const { currencyOfProfile } = require('./serviceCurrency667');
  const [sitters, walkers, nonZeroS, nonZeroW] = await Promise.all([
    Sitter.find({ _id: { $in: [...ids.sitter] } }).select(sel).lean(),
    Walker.find({ _id: { $in: [...ids.walker] } }).select(sel).lean(),
    Sitter.find({ walletBalance: { $ne: 0, $exists: true } }).select(sel).lean(),
    Walker.find({ walletBalance: { $ne: 0, $exists: true } }).select(sel).lean(),
  ]);
  const provMap = new Map();
  const addProv = (d, role) => {
    const key = `${role}:${sid(d._id)}`;
    if (provMap.has(key)) return;
    const bk = bankSummary(d, { decryptFn }) || {};
    provMap.set(key, {
      id: sid(d._id), role, walletBalance: Number(d.walletBalance) || 0, walletCurrency: d.walletCurrency || 'EUR',
      bankCountry: bk.bankCountry || '', bankCurrency: bk.bankAccountCurrency || '', internal: isInternalDoc(d),
      profileCurrency: (() => { try { return currencyOfProfile(d) || ''; } catch (_) { return ''; } })(),
    });
  };
  for (const d of [...sitters, ...nonZeroS]) addProv(d, 'sitter');
  for (const d of [...walkers, ...nonZeroW]) addProv(d, 'walker');

  const provInternal = new Map([...provMap.values()].map((p) => [p.id, p.internal]));
  const bookings = rawBookings.map((b) => ({
    ...b,
    internal: isInternalDoc(b.ownerId) || !!provInternal.get(sid(b.sitterId || b.walkerId)),
  }));
  const audit = auditMoney({ bookings, txs, providers: [...provMap.values()] });
  const rules = [...audit.rules, await ledgerKeyIndexRule675(WalletTransaction)];
  return {
    generatedAt: new Date().toISOString(),
    ...audit,
    rules,
    realAnomalies: rules.reduce((sum, o) => sum + o.count, 0),
  };
}

module.exports = { auditMoney, loadMoneyAudit, balanceEffect, RULES, ledgerKeyIndexRule675 };
