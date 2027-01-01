/**
 * walletController — v19.0.
 *
 * Expose les endpoints du portefeuille sitter/walker :
 *   GET  /wallet              → solde + devise
 *   GET  /wallet/transactions → historique paginé
 *   POST /wallet/withdraw     → demande de retrait IBAN/PayPal (pending admin)
 *   POST /wallet/pay-shop     → paye une option shop avec le solde (instant)
 *
 * Les endpoints shop (boost / premium / map-boost / chat-addon) peuvent
 * appeler `payShop` depuis leur contrôleur respectif pour remplacer le
 * Stripe PaymentIntent par un débit wallet instantané si le solde suffit.
 */

const { creditWallet, debitWallet, getBalance } = require('../services/walletService');
const WalletTransaction = require('../models/WalletTransaction');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const logger = require('../utils/logger');
const { walletTransactionView0812 } = require('../utils/money0812');
const {
  BILLING_MANDATE_VERSION,
  BILLING_MANDATE_MIN_BUILD,
  isBillingMandateAccepted,
  withdrawalBlockedByMandate,
  billingMandateView,
} = require('../utils/billingMandate');

/** 670 — identifiants des lignes d'historique doublées par le vrai crédit de la même réservation. Pure, testée. */
const historyDoubles670 = (rows) => {
  const key = (t) => `${t.bookingId}|${Math.round(Number(t.amount) * 100)}|${String(t.currency || 'EUR').toUpperCase()}`;
  const real = new Set(rows.filter((t) => t.meta && t.meta.withdrawable === true && t.status === 'completed').map(key));
  return rows.filter((t) => t.meta && t.meta.withdrawable === false && real.has(key(t))).map((t) => t._id);
};
exports.historyDoubles670 = historyDoubles670;

// Vinted-style : évite les frais SEPA bas montant. 676 (décision de Daniel, 01/01/2027) — l'équivalent de 5 € dans la
// monnaie du portefeuille (avant : « 5 » partout, donc « ₩5 » ou « ¥5 »). L'app affiche ce nombre tel quel.
const { minWithdrawalFor } = require('../utils/minWithdrawal676');

const _requireProvider = (req, res) => {
  const role = req.user?.role;
  if (role !== 'sitter' && role !== 'walker') {
    res.status(403).json({
      error: 'Wallet is only available for sitters and walkers.',
    });
    return null;
  }
  return role;
};

// ── GET /wallet ────────────────────────────────────────────────────────────
exports.getWallet = async (req, res) => {
  try {
    const role = _requireProvider(req, res);
    if (!role) return;

    const data = await getBalance({ userId: req.user.id, userRole: role });

    // Pending withdrawals count pour afficher "1 retrait en cours" dans l'UI.
    const pendingWithdrawals = await WalletTransaction.countDocuments({
      userId: req.user.id,
      type: 'debit_withdrawal',
      status: 'pending',
    });

    const pendingAmount = await WalletTransaction.aggregate([
      {
        $match: {
          // 23/10 (BOB, relevé FLO) — `$match` ne convertit pas une chaîne en ObjectId : avec
          // req.user.id (chaîne, cas de l'app) la somme était toujours 0.
          userId: require('mongoose').Types.ObjectId.createFromHexString(String(req.user._id || req.user.id)),
          type: 'debit_withdrawal',
          status: 'pending',
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);

    // v23.1.349 — Daniel : "pour l'argent bloqué dans le wallet il faut un
    // message AVEC LE MONTANT : 'sera débloqué une fois le service fini et
    // confirmé'". Montant en séquestre = somme des netPayout des réservations
    // payées de ce prestataire dont le paiement n'a pas encore été libéré
    // (libération = confirmation owner / auto-release 48h → payoutStatus
    // 'completed'). Les annulées/remboursées sont exclues.
    const Booking = require('../models/Booking');
    const providerField = role === 'walker' ? 'walkerId' : 'sitterId';
    const escrowAgg = await Booking.aggregate([
      {
        $match: {
          [providerField]: require('mongoose').Types.ObjectId.createFromHexString(String(req.user.id)),
          paymentStatus: 'paid',
          payoutStatus: { $ne: 'completed' },
          status: { $nin: ['cancelled', 'refunded'] },
        },
      },
      // 667 — par DEVISE : 50 € et 160 $ bloqués ne font pas « 210 ».
      { $group: { _id: '$pricing.currency', total: { $sum: '$pricing.netPayout' } } },
    ]).catch(() => []);
    const escrow667 = {};
    for (const x of escrowAgg) {
      const c = String(x._id || 'EUR').toUpperCase();
      escrow667[c] = Math.round(((escrow667[c] || 0) + (x.total || 0)) * 100) / 100;
    }
    // Portefeuille vide et argent bloqué dans une seule devise : c'est cette devise-là qu'on affiche.
    const only667 = Object.keys(escrow667);
    if (!(Number(data.balance) > 0) && only667.length === 1) [data.currency] = only667;
    const pendingEscrowTotal = escrow667[data.currency] || 0;

    // 616 (FLO) — état du mandat de facturation, pour que l'app sache si la
    // case doit être cochée (jamais acceptée) ou seulement rappelée.
    const MandateModel = role === 'walker' ? Walker : Sitter;
    const mandateDoc = await MandateModel.findById(req.user.id)
      .select('billingMandateAcceptedAt billingMandateVersion').lean().catch(() => null);

    // 21/12 (FLO) — retrait qui attend le règlement Airwallex (paiements du propriétaire pas encore réglés) :
    // date du PROCHAIN virement prévu, pour « Virement prévu vers le 26 déc. » (site et app). null sinon.
    const nextWait = await WalletTransaction.findOne({
      userId: req.user.id,
      type: 'debit_withdrawal',
      status: 'pending',
      awaitingSettlement: true,
      expectedSettlementAt: { $ne: null },
    }).sort({ expectedSettlementAt: 1 }).select('expectedSettlementAt').lean().catch(() => null);

    res.json({
      balance: data.balance,
      currency: data.currency,
      pendingWithdrawals,
      nextTransferAt: nextWait && nextWait.expectedSettlementAt
        ? new Date(nextWait.expectedSettlementAt).toISOString() : null,
      ...billingMandateView(mandateDoc),
      pendingAmount: pendingAmount[0]?.total || 0,
      // v23.1.349 — montant bloqué (séquestre) affiché dans le bandeau cadenas.
      pendingEscrowTotal, // dans `currency`
      ...(only667.some((c) => c !== data.currency) ? { pendingEscrowByCurrency: escrow667 } : {}), // 667 — autres devises
      minWithdrawal: minWithdrawalFor(data.currency), // 676 — dans `currency`
    });
  } catch (e) {
    logger.error('[wallet.getWallet]', e);
    res.status(500).json({ error: e.message });
  }
};

// ── GET /wallet/transactions ───────────────────────────────────────────────
exports.getTransactions = async (req, res) => {
  try {
    const role = _requireProvider(req, res);
    if (!role) return;

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    // 670 (20/12, vu par ZOE) — une réservation payée laisse une ligne d'HISTORIQUE (meta.withdrawable: false, solde inchangé),
    // puis le vrai crédit à la fin : « +18 € » s'affichait deux fois. La ligne d'historique n'est cachée que si le vrai
    // crédit du MÊME montant existe ; seule (virement direct sur l'IBAN), elle reste. Lecture seule, aucun solde touché.
    const mine = { userId: req.user.id, userRole: role };
    const credits = await WalletTransaction.find({ ...mine, type: 'credit_booking', bookingId: { $ne: null } })
      .select('bookingId amount currency status meta').sort({ createdAt: -1 }).limit(2000).lean();
    const filter = { ...mine, _id: { $nin: historyDoubles670(credits) } };

    const [items, total] = await Promise.all([
      WalletTransaction.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('bookingId', 'serviceType startDate')
        .lean(),
      WalletTransaction.countDocuments(filter),
    ]);

    res.json({
      // 08/12 (lot B) — même vue qu'avant + `reference` et `issue` (utils/money0812).
      transactions: items.map(walletTransactionView0812),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (e) {
    logger.error('[wallet.getTransactions]', e);
    res.status(500).json({ error: e.message });
  }
};

// ── POST /wallet/withdraw ──────────────────────────────────────────────────
// Body: { amount: number, method: 'iban'|'paypal' }
// Crée une transaction pending. L'admin exécute le virement et marque payé
// via /admin/iban-payouts/:id/mark-paid (même flow que bookings manuelles).
exports.requestWithdrawal = async (req, res) => {
  try {
    const role = _requireProvider(req, res);
    if (!role) return;

    const amount = Number(req.body?.amount);
    const method = req.body?.method;

    const belowMin = (currency) => {
      const min = minWithdrawalFor(currency);
      if (Number.isFinite(amount) && amount >= min) return false;
      res.status(400).json({
        error: `Minimum withdrawal is ${min} ${currency}.`,
        code: 'MIN_WITHDRAWAL', // 09/12 — l'app affiche un texte traduit au lieu de cette phrase anglaise
        minWithdrawal: min,
        currency,
      });
      return true;
    };
    // 29/12/2026 (BOB, ordre de Daniel : « fais-le de suite ») — retrait par VIREMENT BANCAIRE seulement. L'ancienne
    // option « paypal » dormait ici : l'app ne la propose plus depuis le build 662, aucun envoi PayPal automatique
    // n'existe (il aurait fallu le payer à la main), aucun retrait de ce type en 2 ans (relevé de ZOE, 29/12), et
    // HoPetSit a déclaré à sa banque ne verser que par virement.
    // Rouvrir sans republier : WITHDRAW_PAYPAL_2912=on.
    const methods2912 = String(process.env.WITHDRAW_PAYPAL_2912 || '').trim().toLowerCase() === 'on' ? ['iban', 'paypal'] : ['iban'];
    if (!methods2912.includes(method)) {
      return res.status(400).json({ error: 'method must be iban.', code: 'INVALID_METHOD' });
    }

    // Vérif que le user a bien configuré sa méthode de retrait.
    const Model = role === 'walker' ? Walker : Sitter;
    const user = await Model.findById(req.user.id).select(
      'ibanHolder ibanVerified paypalEmail walletBalance walletCurrency email billingMandateAcceptedAt billingMandateVersion',
    );
    if (!user) return res.status(404).json({ error: 'User not found.' });

    // 676 — le minimum dépend de la monnaie du portefeuille : il se juge donc une fois le compte lu, et avant tout le reste.
    if (belowMin(String(user.walletCurrency || 'EUR').toUpperCase())) return undefined;

    // 616 (FLO, demande Daniel 10/10) — pas de retrait sans mandat de facturation
    // accepté explicitement (case cochée dans l'app → POST /wallet/billing-mandate).
    // Compatibilité (BOB, 15/10) : seules les apps ≥ 616 (X-App-Version) sont
    // refusées — elles affichent la case. Une app ≤ 615, le site ou un client
    // sans en-tête passent, avec une trace, pour ne jamais bloquer un vrai
    // versement aujourd'hui.
    if (withdrawalBlockedByMandate(req, user)) {
      return res.status(400).json({
        error: 'Accept the billing mandate before withdrawing.',
        code: 'BILLING_MANDATE_REQUIRED',
        billingMandateCurrentVersion: BILLING_MANDATE_VERSION,
      });
    }
    if (!isBillingMandateAccepted(user)) {
      logger.info(
        `[wallet.requestWithdrawal] ${role} ${req.user.id} retire sans mandat (client ` +
        `${String(req.headers['x-app-version'] || 'inconnu')} < build ${BILLING_MANDATE_MIN_BUILD}) — toléré`,
      );
    }

    if (method === 'iban' && (!user.ibanHolder || !user.ibanVerified)) {
      return res.status(400).json({
        error: 'Configure and verify your IBAN before withdrawing.',
        code: 'IBAN_NOT_CONFIGURED',
      });
    }
    if (method === 'paypal' && !user.paypalEmail) {
      return res.status(400).json({
        error: 'Add your PayPal email before withdrawing.',
        code: 'PAYPAL_NOT_CONFIGURED',
      });
    }
    // 09/12 — won (KRW) et yen (JPY) n'ont pas de centimes : un retrait à
    // virgule ne serait pas payable tel quel, et on n'arrondit jamais un
    // montant en silence → refus clair AVANT de débiter le portefeuille.
    const wCur = String(user.walletCurrency || 'EUR').toUpperCase();
    if ((wCur === 'KRW' || wCur === 'JPY') && !Number.isInteger(amount)) {
      return res.status(400).json({
        error: `Withdrawals in ${wCur} must be a whole number (no decimals).`,
        code: 'AMOUNT_MUST_BE_WHOLE',
        currency: wCur,
      });
    }

    // 21/12/2026 (FLO, refonte admin V4) — FINANCE_V4=on : montant en unités mineures EXACTES (jamais arrondi en
    // silence), devise demandée = devise du portefeuille, clé d'idempotence (en-tête Idempotency-Key ou
    // body.idempotencyKey : la même demande rejouée ne débite qu'une fois), et réservation sous verrou par
    // prestataire. Le débit lui-même reste atomique (solde ≥ montant vérifié dans la même écriture).
    if (require('../utils/financeV4Switch').isOn()) {
      const { toMinor } = require('../utils/minorUnits2112');
      const amountMinor = toMinor(req.body && req.body.amount, wCur);
      if (amountMinor === null || amountMinor <= 0) {
        return res.status(400).json({ error: `Invalid amount for ${wCur}.`, code: 'INVALID_AMOUNT', currency: wCur });
      }
      const askedCur = req.body && req.body.currency ? String(req.body.currency).trim().toUpperCase() : '';
      if (askedCur && askedCur !== wCur) {
        return res.status(400).json({ error: `Your wallet is in ${wCur}.`, code: 'CURRENCY_MISMATCH', currency: wCur });
      }
      const rawKey = String(req.get('Idempotency-Key') || (req.body && req.body.idempotencyKey) || '').trim();
      if (rawKey && !/^[A-Za-z0-9_.:-]{8,100}$/.test(rawKey)) {
        return res.status(400).json({ error: 'Invalid idempotency key.', code: 'INVALID_IDEMPOTENCY_KEY' });
      }
      const idemKey = rawKey ? `wd:${rawKey}` : undefined;
      const { withFinanceLock } = require('../services/financeLock2112');
      const { journal } = require('../services/financeJournalV4');
      const out = await withFinanceLock(`provider:${role}:${req.user.id}`, async () => {
        if (idemKey) {
          const prev = await WalletTransaction.findOne({ userId: req.user.id, idempotencyKey: idemKey }).lean();
          if (prev) return { replay: true, prev };
        }
        try {
          const r = await debitWallet({
            userId: req.user.id, userRole: role, amount, currency: wCur, type: 'debit_withdrawal',
            withdrawalMethod: method, initialStatus: 'pending',
            meta: {
              ibanHolder: method === 'iban' ? user.ibanHolder : undefined,
              paypalEmail: method === 'paypal' ? user.paypalEmail : undefined,
              userEmail: user.email,
            },
            extra: { amountMinor, ...(idemKey ? { idempotencyKey: idemKey } : {}) },
          });
          await journal({ scope: 'provider', actor: `${role}:${req.user.id}`, action: 'reserve', decision: 'ok', currency: wCur, amountMinor, ref: r.transactionId, idempotencyKey: idemKey || '' });
          return { r };
        } catch (e) {
          await journal({ scope: 'provider', actor: `${role}:${req.user.id}`, action: 'refuse', decision: `refused:${e.code || 'error'}`, currency: wCur, amountMinor, idempotencyKey: idemKey || '' });
          throw e;
        }
      });
      if (out.replay) {
        return res.json({ ok: true, replay: true, transactionId: String(out.prev._id), newBalance: out.prev.balanceAfter, currency: out.prev.currency, method: out.prev.withdrawalMethod || method });
      }
      return res.json({
        ok: true, transactionId: out.r.transactionId, newBalance: out.r.balance, currency: out.r.currency, method,
        message: method === 'iban'
          ? 'Retrait enregistré. Versement automatique sur ton compte bancaire sous 1 à 3 jours ouvrés.'
          : 'Retrait enregistré. Le versement PayPal est traité manuellement par notre équipe sous 1 à 2 jours ouvrés.',
      });
    }

    const result = await debitWallet({
      userId: req.user.id,
      userRole: role,
      amount,
      currency: user.walletCurrency || 'EUR',
      type: 'debit_withdrawal',
      withdrawalMethod: method,
      initialStatus: 'pending',
      meta: {
        ibanHolder: method === 'iban' ? user.ibanHolder : undefined,
        paypalEmail: method === 'paypal' ? user.paypalEmail : undefined,
        userEmail: user.email,
      },
    });

    res.json({
      ok: true,
      transactionId: result.transactionId,
      newBalance: result.balance,
      currency: result.currency,
      method,
      message:
        method === 'iban'
          ? 'Retrait enregistré. Versement automatique sur ton compte bancaire sous 1 à 3 jours ouvrés.'
          : 'Retrait enregistré. Le versement PayPal est traité manuellement par notre équipe sous 1 à 2 jours ouvrés.',
    });
  } catch (e) {
    if (e.code === 'INSUFFICIENT_BALANCE') {
      return res.status(400).json({
        error: 'Insufficient wallet balance.',
        code: 'INSUFFICIENT_BALANCE',
      });
    }
    if (e.code === 'FINANCE_LOCK_BUSY') return res.status(409).json({ error: 'Withdrawal already in progress, try again.', code: 'BUSY' });
    logger.error('[wallet.requestWithdrawal]', e);
    res.status(500).json({ error: e.message });
  }
};

// ── POST /wallet/billing-mandate ───────────────────────────────────────────
// 616 (FLO) — enregistre l'acceptation EXPLICITE du mandat de facturation.
// Body facultatif : { version } (par défaut la version courante des CGU).
// Idempotent : une acceptation déjà enregistrée n'est jamais écrasée (la
// première date fait foi) ; on renvoie simplement l'état.
exports.acceptBillingMandate = async (req, res) => {
  try {
    const role = _requireProvider(req, res);
    if (!role) return;
    const Model = role === 'walker' ? Walker : Sitter;
    const existing = await Model.findById(req.user.id)
      .select('billingMandateAcceptedAt billingMandateVersion').lean();
    if (!existing) return res.status(404).json({ error: 'User not found.' });

    if (isBillingMandateAccepted(existing)) {
      return res.json({ ok: true, alreadyAccepted: true, ...billingMandateView(existing) });
    }

    const requested = String(req.body?.version || '').trim();
    const version = /^\d+\.\d+$/.test(requested) ? requested : BILLING_MANDATE_VERSION;
    const updated = await Model.findOneAndUpdate(
      { _id: req.user.id, billingMandateAcceptedAt: null },
      { $set: { billingMandateAcceptedAt: new Date(), billingMandateVersion: version } },
      { new: true },
    ).select('billingMandateAcceptedAt billingMandateVersion').lean();
    // Course entre deux requêtes : la première a gagné, on relit.
    const doc = updated || (await Model.findById(req.user.id)
      .select('billingMandateAcceptedAt billingMandateVersion').lean());
    logger.info(`[wallet.billingMandate] ${role} ${req.user.id} accepted v${doc.billingMandateVersion}`);
    res.json({ ok: true, alreadyAccepted: !updated, ...billingMandateView(doc) });
  } catch (e) {
    logger.error('[wallet.acceptBillingMandate]', e);
    res.status(500).json({ error: e.message });
  }
};

// ── POST /wallet/pay-shop ──────────────────────────────────────────────────
// Body: { amount, productType: 'boost_bronze'|'premium_monthly'|..., currency }
// Utilisable par les controllers boost/premium/chat-addon si le user veut
// payer avec son solde au lieu de CB. Retourne 400 INSUFFICIENT_BALANCE si
// le solde est trop bas → le frontend bascule sur le flow CB.
exports.payShop = async (req, res) => {
  try {
    const role = _requireProvider(req, res);
    if (!role) return;

    const amount = Number(req.body?.amount);
    const productType = req.body?.productType || 'shop_purchase';
    const currency = (req.body?.currency || 'EUR').toUpperCase();

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Invalid amount.' });
    }

    // v532 — SÉCURITÉ. Cet endpoint débitait le solde du montant envoyé par le
    // CLIENT, sans aucun prix de référence côté serveur et — surtout — sans
    // jamais activer le produit correspondant. Vérification faite, aucun
    // client ne l'appelle (ni l'app Flutter, ni le site) : c'est une ébauche
    // jamais branchée. En l'état, un appel malformé ou rejoué fait
    // simplement disparaître l'argent d'un prestataire sans contrepartie.
    // On le ferme tant que le paiement par solde n'est pas implémenté avec un
    // tarif serveur + activation du produit dans la même transaction.
    return res.status(501).json({
      error: 'Le paiement par solde n\'est pas encore disponible.',
      code: 'WALLET_PAYMENT_NOT_IMPLEMENTED',
    });
    /* eslint-disable no-unreachable */

    const result = await debitWallet({
      userId: req.user.id,
      userRole: role,
      amount,
      currency,
      type: 'debit_shop',
      productType,
      initialStatus: 'completed',
    });

    res.json({
      ok: true,
      transactionId: result.transactionId,
      newBalance: result.balance,
      currency: result.currency,
    });
    /* eslint-enable no-unreachable */
  } catch (e) {
    if (e.code === 'INSUFFICIENT_BALANCE') {
      return res.status(400).json({
        error: 'Insufficient wallet balance.',
        code: 'INSUFFICIENT_BALANCE',
      });
    }
    logger.error('[wallet.payShop]', e);
    res.status(500).json({ error: e.message });
  }
};
