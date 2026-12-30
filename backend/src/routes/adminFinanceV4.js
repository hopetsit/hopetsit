'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4 — section Finances) — ROUTES DE LECTURE des pages Finances.
 * Monté sur /admin/finance-v4 (app.js), admin seul (requireAuth + requireRole('admin')). LECTURE SEULE, sauf
 * POST /reconcile-company-withdrawals (n'écrit que le résultat d'une LECTURE chez Airwallex ; n'envoie jamais
 * d'argent). Liste exacte des routes et forme des réponses : refonte_v4/FINANCES_SERVEUR.md.
 * Comptes de test exclus par défaut (?test=include pour les voir). Devises jamais additionnées.
 */

const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const logger = require('../utils/logger');
const V = require('../services/financeViewsV4');
const { storedToMinor, fromMinor } = require('../utils/minorUnits2112');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];

const sid = (v) => (v == null ? '' : String(v._id || v));
const plain = (v) => { try { return require('../utils/encryption').decrypt(v); } catch (_) { return ''; } };
const isId = (v) => /^[a-f0-9]{24}$/i.test(String(v || ''));
const clampLimit = (v, d = 1000) => Math.min(5000, Math.max(1, parseInt(v, 10) || d));
const wantTest = (req) => String(req.query.test || '') === 'include';
const delayDays = () => { try { return require('../services/settlementWait2112').settlementDelayDays(); } catch (_) { return 10; } };

async function context({ withWallets = true } = {}) {
  const Owner = require('../models/Owner');
  const Sitter = require('../models/Sitter');
  const Walker = require('../models/Walker');
  const tests = await require('../services/financeTestAccountsV4').loadTestIds({ Owner, Sitter, Walker });
  let txs = [];
  if (withWallets) {
    txs = await require('../models/WalletTransaction').find({}).sort({ createdAt: 1 }).limit(50000).lean();
  }
  const byWallet = new Map();
  for (const t of txs) {
    const k = `${t.userRole}:${sid(t.userId)}`;
    if (!byWallet.has(k)) byWallet.set(k, []);
    byWallet.get(k).push(t);
  }
  const alloc = new Map(); // wallet → allocateWallet
  for (const [k, list] of byWallet) alloc.set(k, V.allocateWallet(list));
  const withdrawalsById = new Map(txs.filter((t) => t.type === 'debit_withdrawal').map((t) => [sid(t), t]));
  const realCreditByBooking = new Map();
  for (const t of txs) {
    if (t.type === 'credit_booking' && t.bookingId && !(t.meta && t.meta.withdrawable === false) && !['failed', 'cancelled'].includes(t.status)) {
      realCreditByBooking.set(sid(t.bookingId), t);
    }
  }
  return {
    tests, names: tests.names, txs, byWallet, alloc, withdrawalsById, realCreditByBooking,
    fees: require('../services/financeLedgerV4').feeConfig(), delayDays: delayDays(), now: new Date(),
  };
}

function paymentRowsFrom(bookings, ctx) {
  return V.markPairs(bookings.map((b) => {
    const credit = ctx.realCreditByBooking.get(sid(b)) || null;
    const providerKey = `${b.walkerId ? 'walker' : 'sitter'}:${sid(b.walkerId || b.sitterId)}`;
    const a = ctx.alloc.get(providerKey);
    const allocations = credit && a ? a.allocations.filter((x) => x.creditTxId === sid(credit)) : [];
    return V.paymentRow(b, {
      names: ctx.names, isTest: ctx.tests.isTestBooking(b), credit, allocations, withdrawalsById: ctx.withdrawalsById,
      fees: ctx.fees, delayDays: ctx.delayDays, now: ctx.now,
    });
  }));
}

const PAY_FIELDS = 'ownerId sitterId walkerId serviceType startDate endDate status paymentStatus paymentProvider paidAt refundedAt '
  + 'payoutStatus payoutMethod airwallexPaymentIntentId airwallexPayoutId paypalOrderId paypalCaptureId pricing paidClaim661 '
  + 'confirmationStatus createdAt';

// ── Paiements : une ligne par paiement réel ────────────────────────────────────────────────────────────────────
router.get('/payments', requireAdmin, async (req, res) => {
  try {
    const Booking = require('../models/Booking');
    const ctx = await context();
    const since = V.periodStart(req.query.period, ctx.now);
    const q = { paidAt: { $ne: null }, paymentStatus: { $in: ['paid', 'refund', 'refunded', 'cancelled'] } };
    if (since) q.paidAt = { $gte: since };
    if (req.query.provider) {
      if (!isId(req.query.provider)) return res.status(400).json({ error: 'provider invalide' });
      q.$or = [{ sitterId: req.query.provider }, { walkerId: req.query.provider }];
    }
    const bookings = await Booking.find(q).select(PAY_FIELDS).sort({ paidAt: -1 }).limit(clampLimit(req.query.limit)).lean();
    let rows = paymentRowsFrom(bookings, ctx);
    if (!wantTest(req)) rows = rows.filter((r) => !r.isTest);
    if (req.query.state) rows = rows.filter((r) => r.providerShareState === String(req.query.state));
    const today = ctx.now.toISOString().slice(0, 10);
    const settledToday = rows.filter((r) => r.commissionState === 'settled' && String(r.settlementEstimatedAt || '').slice(0, 10) === today);
    res.json({
      generatedAt: ctx.now.toISOString(),
      scope: { period: req.query.period || 'all', test: wantTest(req) ? 'included' : 'excluded', provider: req.query.provider || null, state: req.query.state || null },
      feesKnown: !!ctx.fees,
      delayDays: ctx.delayDays,
      totals: V.totalsByCurrency(rows, ['collectedMinor', 'refundedMinor', 'providerShareMinor', 'commissionMinor', 'feesMinor', 'netHoPetSitMinor']),
      today: { date: today, note: 'revenus dont le règlement estimé tombe aujourd\'hui', totals: V.totalsByCurrency(settledToday, ['commissionMinor', 'netHoPetSitMinor']) },
      items: rows,
    });
  } catch (e) {
    logger.error('[admin/finance-v4/payments]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/payments/:id', requireAdmin, async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ error: 'id invalide' });
    const b = await require('../models/Booking').findById(req.params.id).select(PAY_FIELDS).lean();
    if (!b) return res.status(404).json({ error: 'Paiement introuvable' });
    const ctx = await context();
    const [row] = paymentRowsFrom([b], ctx);
    const providerKey = `${b.walkerId ? 'walker' : 'sitter'}:${sid(b.walkerId || b.sitterId)}`;
    const wallet = ctx.byWallet.get(providerKey) || [];
    const timeline = [
      { at: b.createdAt, what: 'booking_created' },
      { at: b.paidAt, what: 'payment_collected', proof: row.paymentId },
      ...wallet.filter((t) => sid(t.bookingId) === sid(b)).map((t) => ({ at: t.createdAt, what: t.meta && t.meta.withdrawable === false ? 'wallet_history_line' : 'wallet_credit', ref: sid(t) })),
      ...row.providerShareRefs.map((r) => { const w = ctx.withdrawalsById.get(r.withdrawalId); return w ? { at: w.createdAt, what: `withdrawal_${V.withdrawalState(w)}`, ref: r.withdrawalId, amountMinor: r.amountMinor } : null; }).filter(Boolean),
      ...(b.refundedAt ? [{ at: b.refundedAt, what: 'refunded' }] : []),
    ].filter((x) => x.at).sort((x, y) => new Date(x.at) - new Date(y.at));
    res.json({ generatedAt: ctx.now.toISOString(), payment: row, timeline });
  } catch (e) {
    logger.error('[admin/finance-v4/payments/:id]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── Affectations paiement ↔ portefeuille ↔ retrait, dans les deux sens ────────────────────────────────────────
router.get('/allocations', requireAdmin, async (req, res) => {
  try {
    const { providerId, role, bookingId, withdrawalId } = req.query;
    for (const v of [providerId, bookingId, withdrawalId]) if (v && !isId(v)) return res.status(400).json({ error: 'id invalide' });
    if (!providerId && !bookingId && !withdrawalId) return res.status(400).json({ error: 'providerId, bookingId ou withdrawalId requis' });
    const ctx = await context();
    let keys = [...ctx.alloc.keys()];
    if (providerId) keys = keys.filter((k) => k.endsWith(`:${providerId}`) && (!role || k.startsWith(`${role}:`)));
    const out = [];
    const unallocated = [];
    const left = [];
    for (const k of keys) {
      const a = ctx.alloc.get(k);
      for (const x of a.allocations) {
        if (bookingId && x.bookingId !== bookingId) continue;
        if (withdrawalId && x.debitTxId !== withdrawalId) continue;
        out.push({ wallet: k, ...x, amount: fromMinor(x.amountMinor, x.currency) });
      }
      for (const u of a.unallocatedDebits) if (!withdrawalId || u.debitTxId === withdrawalId) unallocated.push({ wallet: k, ...u, label: 'À rapprocher' });
      if (providerId) for (const c of a.creditsLeft) left.push({ wallet: k, ...c });
    }
    res.json({
      generatedAt: ctx.now.toISOString(),
      basis: 'Ordre du journal du portefeuille (premier crédit arrivé, premier consommé), même devise. Jamais par nom ni par montant.',
      allocations: out, toReconcile: unallocated, creditsNotYetWithdrawn: left,
    });
  } catch (e) {
    logger.error('[admin/finance-v4/allocations]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── Retraits des prestataires ──────────────────────────────────────────────────────────────────────────────────
async function bankMasks(userKeys) {
  const out = new Map();
  for (const [role, M] of [['sitter', require('../models/Sitter')], ['walker', require('../models/Walker')]]) {
    const ids = userKeys.filter((k) => k.startsWith(`${role}:`)).map((k) => k.split(':')[1]).filter(isId);
    if (!ids.length) continue;
    // eslint-disable-next-line no-await-in-loop
    const docs = await M.find({ _id: { $in: ids } }).select('name bankAccount ibanNumber airwallexBeneficiaryCurrency').lean();
    for (const d of docs) {
      const ba = d.bankAccount && d.bankAccount.type ? d.bankAccount : null;
      const n = ba && ba.type !== 'iban' ? plain(ba.numberEnc) : plain(d.ibanNumber);
      out.set(`${role}:${sid(d)}`, {
        name: d.name || null,
        masked: V.maskBank({ country: (ba && ba.country) || String(n || '').slice(0, 2).toUpperCase(), type: (ba && ba.type) || (n ? 'iban' : ''), plainNumber: n, currency: (ba && ba.currency) || d.airwallexBeneficiaryCurrency || '' }),
      });
    }
  }
  return out;
}

router.get('/withdrawals', requireAdmin, async (req, res) => {
  try {
    const ctx = await context();
    const since = V.periodStart(req.query.period, ctx.now);
    let list = ctx.txs.filter((t) => t.type === 'debit_withdrawal');
    if (since) list = list.filter((t) => new Date(t.createdAt) >= since);
    if (req.query.provider) list = list.filter((t) => sid(t.userId) === String(req.query.provider));
    const keys = [...new Set(list.map((t) => `${t.userRole}:${sid(t.userId)}`))];
    const masks = await bankMasks(keys);
    let rows = list.map((t) => {
      const k = `${t.userRole}:${sid(t.userId)}`;
      const a = ctx.alloc.get(k);
      const sources = a ? a.allocations.filter((x) => x.debitTxId === sid(t)).map((x) => ({ bookingId: x.bookingId, creditTxId: x.creditTxId, amountMinor: x.amountMinor })) : [];
      const unalloc = a ? a.unallocatedDebits.find((u) => u.debitTxId === sid(t)) : null;
      const m = masks.get(k);
      const row = V.withdrawalRow(t, { provider: { id: sid(t.userId), role: t.userRole, name: (m && m.name) || ctx.names.get(sid(t.userId)) || null }, accountMasked: m ? m.masked : null, sources, isTest: ctx.tests.isTestId(t.userId) });
      return { ...row, toReconcileMinor: unalloc ? unalloc.amountMinor : 0 };
    }).sort((x, y) => String(y.requestedAt).localeCompare(String(x.requestedAt)));
    if (!wantTest(req)) rows = rows.filter((r) => !r.isTest);
    if (req.query.state) rows = rows.filter((r) => r.state === String(req.query.state));
    rows = rows.slice(0, clampLimit(req.query.limit));
    res.json({
      generatedAt: ctx.now.toISOString(),
      scope: { period: req.query.period || 'all', test: wantTest(req) ? 'included' : 'excluded', state: req.query.state || null },
      states: V.WITHDRAWAL_LABELS,
      totals: V.totalsByCurrency(rows, ['amountMinor']),
      items: rows,
    });
  } catch (e) {
    logger.error('[admin/finance-v4/withdrawals]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── Portefeuilles ──────────────────────────────────────────────────────────────────────────────────────────────
router.get('/wallets', requireAdmin, async (req, res) => {
  try {
    const ctx = await context();
    const since = V.periodStart(req.query.period, ctx.now);
    const Sitter = require('../models/Sitter'); const Walker = require('../models/Walker');
    const [sitters, walkers] = await Promise.all([
      Sitter.find({}).select('name walletBalance walletCurrency').lean(),
      Walker.find({}).select('name walletBalance walletCurrency').lean(),
    ]);
    const docs = [...sitters.map((d) => ['sitter', d]), ...walkers.map((d) => ['walker', d])];
    let rows = docs.map(([role, d]) => {
      const k = `${role}:${sid(d)}`;
      const list = ctx.byWallet.get(k) || [];
      const cur = String(d.walletCurrency || 'EUR').toUpperCase();
      const sum = (f) => list.filter(f).reduce((s, t) => s + storedToMinor(Math.abs(Number(t.amount) || 0), String(t.currency || cur).toUpperCase()), 0);
      const availableMinor = storedToMinor(d.walletBalance, cur);
      const lastMove = list.length ? list[list.length - 1].createdAt : null;
      return {
        provider: { id: sid(d), role, name: d.name || null },
        currency: cur,
        availableMinor,
        inProgressMinor: sum((t) => t.type === 'debit_withdrawal' && ['pending', 'processing'].includes(t.status)),
        alreadySentMinor: sum((t) => t.type === 'debit_withdrawal' && t.status === 'completed'),
        creditedCumulativeMinor: sum((t) => t.type === 'credit_booking' && !(t.meta && t.meta.withdrawable === false) && !['failed', 'cancelled'].includes(t.status)),
        creditedCumulativeNote: 'cumul des crédits depuis le début — ce n\'est PAS le solde',
        currenciesInLedger: [...new Set(list.map((t) => String(t.currency || 'EUR').toUpperCase()))],
        lastMoveAt: lastMove ? new Date(lastMove).toISOString() : null,
        movesCount: list.length,
        isTest: ctx.tests.isTestId(d._id),
      };
    }).filter((r) => r.movesCount > 0 || r.availableMinor !== 0);
    for (const r of rows) {
      r.available = fromMinor(r.availableMinor, r.currency); r.inProgress = fromMinor(r.inProgressMinor, r.currency);
      r.alreadySent = fromMinor(r.alreadySentMinor, r.currency); r.creditedCumulative = fromMinor(r.creditedCumulativeMinor, r.currency);
      r.mixedCurrencies = r.currenciesInLedger.length > 1; // à rapprocher : une seule devise par portefeuille
    }
    if (!wantTest(req)) rows = rows.filter((r) => !r.isTest);
    if (since) rows = rows.filter((r) => r.lastMoveAt && new Date(r.lastMoveAt) >= since);
    if (String(req.query.positive || '') === '1') rows = rows.filter((r) => r.availableMinor > 0);
    rows.sort((a, b) => b.availableMinor - a.availableMinor || String(b.lastMoveAt).localeCompare(String(a.lastMoveAt)));
    res.json({
      generatedAt: ctx.now.toISOString(),
      scope: { period: req.query.period || 'all', test: wantTest(req) ? 'included' : 'excluded', positive: String(req.query.positive || '') === '1' },
      totals: V.totalsByCurrency(rows, ['availableMinor', 'inProgressMinor', 'alreadySentMinor']),
      items: rows,
    });
  } catch (e) {
    logger.error('[admin/finance-v4/wallets]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── Boutique ───────────────────────────────────────────────────────────────────────────────────────────────────
async function shopLinesWithTests() {
  const admin = require('./adminRoutes');
  const Owner = require('../models/Owner'); const Sitter = require('../models/Sitter'); const Walker = require('../models/Walker');
  const tests = await require('../services/financeTestAccountsV4').loadTestIds({ Owner, Sitter, Walker });
  const lines = typeof admin.collectShopLinesV4 === 'function' ? await admin.collectShopLinesV4() : [];
  return lines.map((l) => ({ ...l, userEmail: undefined, isTest: tests.isTestLine(l) }));
}

router.get('/shop', requireAdmin, async (req, res) => {
  try {
    const now = new Date();
    const since = V.periodStart(req.query.period, now);
    let lines = await shopLinesWithTests();
    if (since) lines = lines.filter((l) => l.purchasedAt && new Date(l.purchasedAt) >= since);
    const fees = require('../services/financeLedgerV4').feeConfig();
    const built = V.shopRows(lines, { fees });
    let rows = built.rows;
    if (!wantTest(req)) rows = rows.filter((r) => !r.isTest && r.category !== 'test');
    if (req.query.category) rows = rows.filter((r) => r.category === String(req.query.category));
    if (req.query.channel) rows = rows.filter((r) => r.channel === String(req.query.channel));
    rows.sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)));
    const paid = rows.filter((r) => r.category === 'paid');
    res.json({
      generatedAt: now.toISOString(),
      scope: { period: req.query.period || 'all', test: wantTest(req) ? 'included' : 'excluded', category: req.query.category || null, channel: req.query.channel || null },
      counts: rows.reduce((o, r) => { o[r.category] = (o[r.category] || 0) + 1; return o; }, {}),
      paidTotals: V.totalsByCurrency(paid, ['amountMinor', 'feeMinor']),
      feesByChannel: built.feesByChannel,
      cardFeesKnown: !!fees,
      noDoubleCount: 'deux lignes au même identifiant de paiement = une seule vente (category "duplicate")',
      items: rows.slice(0, clampLimit(req.query.limit)),
    });
  } catch (e) {
    logger.error('[admin/finance-v4/shop]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── Comptabilité : rapprochement par devise et par date, écarts, non attribué, export ─────────────────────────
router.get('/books', requireAdmin, async (req, res) => {
  try {
    const from = req.query.from ? new Date(String(req.query.from)) : null;
    const to = req.query.to ? new Date(new Date(String(req.query.to)).getTime() + 86400000 - 1) : null;
    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) return res.status(400).json({ error: 'Dates invalides (YYYY-MM-DD).' });
    const ctx = await context();
    const Booking = require('../models/Booking');
    const bookings = await Booking.find({ paidAt: { $ne: null }, paymentStatus: { $in: ['paid', 'refund', 'refunded', 'cancelled'] } }).select(PAY_FIELDS).lean();
    const payments = paymentRowsFrom(bookings, ctx);
    const withdrawals = ctx.txs.filter((t) => t.type === 'debit_withdrawal').map((t) => V.withdrawalRow(t, { isTest: ctx.tests.isTestId(t.userId) }));
    const sweeps = await require('../models/CompanySweep').find({}).lean();
    const shop = V.shopRows(await shopLinesWithTests(), { fees: ctx.fees }).rows.filter((r) => !r.isTest);
    const days = V.booksDaily({ payments, withdrawals, sweeps, shop, from, to });
    if (String(req.query.format || '') === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="hopetsit-comptabilite-${new Date().toISOString().slice(0, 10)}.csv"`);
      const cols = ['date', 'currency', 'collectedMinor', 'commissionMinor', 'providerShareMinor', 'refundsMinor', 'feesMinor', 'shopMinor', 'identityMinor', 'providerWithdrawalsMinor', 'companyWithdrawalsMinor'];
      return res.send(`\uFEFF${V.toCsv(days, cols)}\n`);
    }
    const ledger = await require('./adminRoutes').loadLedgerV4();
    const snapshot = ledger.currencies.map((c) => {
      const i = c.inputsMinor;
      const gainsLeft = Math.max(0, c.gainsMinor === null ? 0 : c.gainsMinor);
      const explained = i.pros + i.bloque + i.reserves + i.engage + gainsLeft;
      return {
        currency: c.currency,
        account: c.account,
        settledBalanceMinor: ledger.availableKnown ? i.banque : null,
        owedToProvidersMinor: i.pros,
        blockedServicesMinor: i.bloque,
        otherCommitmentsMinor: i.reserves,
        companyEngagedMinor: i.engage,
        companyGainsLeftMinor: c.gainsMinor === null ? null : gainsLeft,
        gapMinor: ledger.availableKnown && c.gainsMinor !== null ? i.banque - explained : null, // > 0 : argent non attribué ; < 0 : le solde ne couvre pas
        covered: ledger.availableKnown ? i.banque >= i.pros + i.bloque + i.reserves + i.engage : null,
        unattributed: c.unattributed,
        uncertain: c.uncertain,
        state: c.state,
      };
    });
    res.json({
      generatedAt: ctx.now.toISOString(),
      scope: { from: from ? from.toISOString().slice(0, 10) : null, to: to ? to.toISOString().slice(0, 10) : null, test: 'excluded' },
      note: 'Vue de contrôle : ne libère jamais de fonds. Le plafond société ne dépend pas de cette période.',
      snapshot,
      days,
    });
  } catch (e) {
    logger.error('[admin/finance-v4/books]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── Plafond du retrait société (V4) ────────────────────────────────────────────────────────────────────────────
router.get('/company-cap', requireAdmin, async (req, res) => {
  try {
    const ledger = await require('./adminRoutes').loadLedgerV4();
    const CompanySweep = require('../models/CompanySweep');
    const open = await CompanySweep.find({ status: { $in: ['reserved', 'sending'] } }).lean();
    res.json({
      active: require('../utils/financeV4Switch').isOn(),
      note: 'Plafond = max(0, min(gains restants, trésorerie libre)), par devise, sur tout l\'historique ; null = « À vérifier », retrait désactivé.',
      openWithdrawals: open.map((s) => ({ id: sid(s), status: s.status, currency: s.currency, amountMinor: s.amountMinor, requestId: s.requestId, createdAt: s.createdAt, sendingAt: s.sendingAt })),
      ...ledger,
    });
  } catch (e) {
    logger.error('[admin/finance-v4/company-cap]', e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/journal', requireAdmin, async (req, res) => {
  try {
    const q = {};
    if (['company', 'provider'].includes(String(req.query.scope))) q.scope = String(req.query.scope);
    if (req.query.ref) q.ref = String(req.query.ref).slice(0, 40);
    const items = await require('../models/FinanceJournal2112').find(q).sort({ at: -1 }).limit(clampLimit(req.query.limit, 200)).lean();
    res.json({ items: items.map((x) => ({ ...x, id: sid(x), _id: undefined })) });
  } catch (e) {
    logger.error('[admin/finance-v4/journal]', e);
    res.status(500).json({ error: e.message });
  }
});

// 30/12/2026 (BOB) — essai à blanc du retrait vers HoPetSit Benefices : contrôlé par Airwallex, aucun virement créé.
router.get('/company-withdrawal-dry-run', requireAdmin, async (req, res) => {
  try {
    res.json(await require('../services/companyWithdrawalV4').dryRunCompanyWithdrawal({ amount: req.query.amount || 1, currency: req.query.currency || 'EUR' }));
  } catch (e) {
    logger.error('[admin/finance-v4/company-withdrawal-dry-run]', e);
    res.status(500).json({ error: e.message });
  }
});
router.post('/reconcile-company-withdrawals', requireAdmin, async (req, res) => {
  try {
    const r = await require('../services/companyWithdrawalV4').reconcileCompanyWithdrawals({ actor: `admin:${(req.user && req.user.id) || '?'}` });
    res.json(r);
  } catch (e) {
    logger.error('[admin/finance-v4/reconcile-company-withdrawals]', e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
