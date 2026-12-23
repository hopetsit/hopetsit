/**
 * walletService — v19.0.
 *
 * API unique pour crediter/debiter le wallet d'un provider (sitter ou walker)
 * de manière atomique et auditée.
 *
 *   creditWallet()  → crédite le wallet + insère une WalletTransaction.
 *   debitWallet()   → débite le wallet + insère une WalletTransaction
 *                     (échoue si solde insuffisant).
 *   getBalance()    → lecture directe du cache.
 *
 * Toutes les écritures passent par `findOneAndUpdate` avec `$inc` pour
 * garantir l'atomicité sous concurrence (ex: 2 webhooks Stripe simultanés).
 */

const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const WalletTransaction = require('../models/WalletTransaction');
const logger = require('../utils/logger');

const _roleModel = (role) =>
  role === 'walker' ? Walker : role === 'sitter' ? Sitter : null;

/**
 * Crédite le wallet du provider et insère une WalletTransaction correspondante.
 * Atomique grâce à `findOneAndUpdate` + $inc.
 *
 * @param {object} opts
 * @param {string} opts.userId
 * @param {'sitter'|'walker'} opts.userRole
 * @param {number} opts.amount - Toujours positif. Ex: 10.00 pour créditer 10 €.
 * @param {string} [opts.currency='EUR']
 * @param {string} opts.type - 'credit_booking' | 'refund' | 'admin_adjustment'
 * @param {string} [opts.bookingId]
 * @param {string} [opts.referenceId]
 * @param {object} [opts.meta]
 * @returns {Promise<{success:boolean, balance:number, transactionId:string}>}
 */
/** 667 — filtre Mongo : le solde est dans cette devise ('' / absent = EUR, valeur par défaut du modèle). */
const sameCurrency667 = (currency) => {
  const c = String(currency || 'EUR').toUpperCase();
  return { walletCurrency: c === 'EUR' ? { $in: ['EUR', '', null] } : c };
};
/** 667 — ce portefeuille peut-il recevoir cette devise ? Vide, ou déjà dans cette devise. */
const walletAccepts667 = (doc, currency) => !(Number(doc && doc.walletBalance) > 0)
  || String((doc && doc.walletCurrency) || 'EUR').toUpperCase() === String(currency || 'EUR').toUpperCase();

/**
 * 675 (21/12) — une garde n'est libérée qu'UNE fois, même si deux exécutions arrivent en même temps. La lecture
 * « déjà crédité ? » ne suffit pas (les deux lisent « non ») : la ligne du journal est posée AVANT le solde, avec une
 * clé unique (index userId + idempotencyKey). Celui qui perd attend la fin du gagnant.
 * Panne entre la ligne et le solde : la ligne reste « pending », l'appel échoue et le versement reste en attente
 * (WALLET_CREDIT_UNCERTAIN, à contrôler) — jamais un 2e crédit, jamais un succès annoncé à tort.
 */
async function settledCredit675(match) {
  for (let i = 0; i < 20; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const row = await WalletTransaction.findOne(match).lean();
    if (row && row.status === 'completed') return row;
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 100); });
  }
  const err = new Error('Wallet credit started but not confirmed: check before retrying.');
  err.code = 'WALLET_CREDIT_UNCERTAIN';
  throw err;
}

async function creditWallet({
  userId,
  userRole,
  amount,
  currency = 'EUR',
  type = 'credit_booking',
  bookingId = null,
  referenceId = '',
  meta = {},
  // v23.1 part 81 — Daniel : "walker et sitter sont independent avec
  // leur iban comment fait til pour retirer leur argent". When auto-
  // payout to IBAN already succeeded (createPayout returned ok), the
  // money is already moving to the walker's bank. We still want to
  // record a WalletTransaction for the in-app earnings history, but
  // we must NOT increment walletBalance — otherwise the walker could
  // withdraw the same amount a second time = double pay.
  //
  // withdrawable=true (default) : balance += amount, walker can later
  //                                request a withdrawal.
  // withdrawable=false           : transaction logged only, balance
  //                                untouched. Used when an IBAN payout
  //                                already shipped the money.
  withdrawable = true,
}) {
  if (!userId || !userRole || !amount || amount <= 0) {
    throw new Error('walletService.creditWallet: invalid args');
  }
  const Model = _roleModel(userRole);
  if (!Model) {
    throw new Error(`walletService: unknown userRole "${userRole}"`);
  }

  // v23.1 part 47 — idempotency on (bookingId, type) so we can call this
  // function from multiple places (webhook payment_intent.succeeded,
  // confirmBookingPayment sync fallback, processProviderPayoutForBooking
  // success path) without double-crediting. Without this, a single paid
  // booking could end up crediting the provider's wallet twice : once
  // when payment was confirmed, once again when the SEPA payout settled.
  // v23.1.270 — Daniel : "j'ai fini un service et 0€ dans mon wallet". La
  // dedup ignorait le flag `withdrawable` : une ligne d'HISTORIQUE
  // (withdrawable=false, n'incrémente PAS le solde) bloquait ensuite le VRAI
  // crédit (withdrawable=true) → solde figé à 0 alors que l'historique montre
  // le paiement. On ne dédup QUE contre un crédit qui a réellement incrémenté
  // le solde (withdrawable=true), et seulement quand on s'apprête à créditer.
  if (bookingId && type === 'credit_booking' && withdrawable) {
    const existing = await WalletTransaction.findOne({
      userId,
      bookingId,
      type,
      status: { $in: ['completed', 'pending'] },
      'meta.withdrawable': true,
    }).lean();
    if (existing) {
      if (existing.status !== 'completed') await settledCredit675({ _id: existing._id });
      logger.info(
        `💰 Wallet credit skipped (already credited) booking=${bookingId} ${userRole}:${userId} tx=${existing._id}`,
      );
      return {
        success: true,
        balance: undefined,
        currency,
        transactionId: existing._id.toString(),
        deduplicated: true,
      };
    }
  }

  const rounded = Math.round(amount * 100) / 100;

  // 667 — un portefeuille n'a qu'UNE devise : 50 € déjà gagnés ne deviennent jamais « 50 $ » parce qu'une réservation en
  // dollars arrive. Solde vide → il prend la devise du crédit. Solde dans une autre devise → crédit retirable refusé
  // (l'appelant garde le versement en attente), et la simple ligne d'historique ne change plus la devise du solde.
  if (withdrawable) {
    const now667 = await Model.findById(userId).select('walletBalance walletCurrency').lean();
    if (now667 && !walletAccepts667(now667, currency)) {
      const err = new Error(`Wallet holds ${now667.walletCurrency || 'EUR'}, cannot credit ${currency}.`);
      err.code = 'WALLET_CURRENCY_MISMATCH';
      throw err;
    }
  }

  // 675 — réserver la libération de cette garde avant de toucher au solde (voir settledCredit675).
  const row675 = {
    userId, userRole, type, amount: rounded, currency, bookingId: bookingId || null, referenceId, meta: { ...meta, withdrawable },
  };
  let claim675 = null;
  if (bookingId && type === 'credit_booking' && withdrawable) {
    const idempotencyKey = `booking:${bookingId}:release`;
    try {
      claim675 = await WalletTransaction.create({ ...row675, idempotencyKey, status: 'pending', balanceAfter: 0 });
    } catch (e) {
      if (e?.code !== 11000) throw e;
      const won = await settledCredit675({ userId, idempotencyKey });
      return { success: true, balance: undefined, currency, transactionId: won._id.toString(), deduplicated: true };
    }
  }

  // Atomique : $inc + returnDocument=after pour lire le nouveau solde.
  // v23.1 part 81 — when withdrawable=false the IBAN payout already moved
  // the money so we don't increment balance. We still want walletCurrency
  // synced to provide UI defaults.
  const updated = withdrawable
    ? await Model.findByIdAndUpdate(
        userId,
        { $inc: { walletBalance: rounded }, $set: { walletCurrency: currency } },
        { new: true },
      ).select('walletBalance walletCurrency email')
    : (await Model.findOneAndUpdate(
        { _id: userId, $or: [{ walletBalance: { $in: [0, null] } }, { walletBalance: { $exists: false } }] },
        { $set: { walletCurrency: currency } },
        { new: true },
      ).select('walletBalance walletCurrency email'))
      || (await Model.findById(userId).select('walletBalance walletCurrency email'));

  if (!updated) {
    // Prestataire introuvable : le solde n'a certainement pas bougé, la réservation de la ligne est rendue.
    if (claim675) await WalletTransaction.deleteOne({ _id: claim675._id, status: 'pending' });
    throw new Error(`walletService.creditWallet: user not found (${userRole}:${userId})`);
  }

  const done675 = { status: 'completed', balanceAfter: updated.walletBalance, completedAt: new Date() };
  const tx = claim675
    ? await WalletTransaction.findByIdAndUpdate(claim675._id, { $set: done675 }, { new: true })
    : await WalletTransaction.create({ ...row675, ...done675 });

  logger.info(
    `💰 Wallet +${rounded} ${currency} → ${userRole}:${userId} (new balance: ${updated.walletBalance}) type=${type}`,
  );

  return {
    success: true,
    balance: updated.walletBalance,
    currency: updated.walletCurrency,
    transactionId: tx._id.toString(),
  };
}

/**
 * Débite le wallet (pour retrait ou paiement shop). Échoue si solde < amount.
 * `status` démarre à 'pending' pour un retrait (admin doit exécuter le SEPA),
 * directement 'completed' pour un paiement shop (instantané).
 *
 * @param {object} opts
 * @param {string} opts.userId
 * @param {'sitter'|'walker'} opts.userRole
 * @param {number} opts.amount - Positif. Ex: 4.99.
 * @param {string} [opts.currency='EUR']
 * @param {string} opts.type - 'debit_withdrawal' | 'debit_shop'
 * @param {'iban'|'paypal'} [opts.withdrawalMethod]
 * @param {string} [opts.productType]
 * @param {string} [opts.bookingId]
 * @param {'pending'|'completed'} [opts.initialStatus='completed']
 * @param {object} [opts.meta]
 * @returns {Promise<{success:boolean, balance:number, transactionId:string}>}
 */
async function debitWallet({
  userId,
  userRole,
  amount,
  currency = 'EUR',
  type,
  withdrawalMethod = '',
  productType = '',
  bookingId = null,
  initialStatus = 'completed',
  meta = {},
  // 21/12/2026 (FLO, V4) — champs du retrait V4 (idempotencyKey, amountMinor), écrits sur la même ligne.
  extra = null,
}) {
  if (!userId || !userRole || !amount || amount <= 0 || !type) {
    throw new Error('walletService.debitWallet: invalid args');
  }
  const Model = _roleModel(userRole);
  if (!Model) {
    throw new Error(`walletService: unknown userRole "${userRole}"`);
  }

  const rounded = Math.round(amount * 100) / 100;

  // Atomique avec garde "solde suffisant" via $expr.
  //   1) Vérifie que walletBalance >= amount.
  //   2) Si OK, décrémente.
  //   Si KO, findOneAndUpdate renvoie null → on lève insufficient_balance.
  const updated = await Model.findOneAndUpdate(
    {
      _id: userId,
      $expr: { $gte: ['$walletBalance', rounded] },
      ...sameCurrency667(currency), // 667 — jamais 3 € pris sur un solde en dollars
    },
    { $inc: { walletBalance: -rounded } },
    { new: true },
  ).select('walletBalance walletCurrency email');

  if (!updated) {
    const err = new Error('Insufficient wallet balance');
    err.code = 'INSUFFICIENT_BALANCE';
    throw err;
  }

  const tx = await WalletTransaction.create({
    userId,
    userRole,
    type,
    amount: rounded,
    currency,
    bookingId: bookingId || null,
    productType,
    withdrawalMethod,
    status: initialStatus,
    balanceAfter: updated.walletBalance,
    completedAt: initialStatus === 'completed' ? new Date() : null,
    meta,
    ...(extra && typeof extra === 'object' ? extra : {}),
  });

  logger.info(
    `💸 Wallet -${rounded} ${currency} ← ${userRole}:${userId} (new balance: ${updated.walletBalance}) type=${type} status=${initialStatus}`,
  );

  // 04/10/2026 (FLO) — achat boutique direct par le portefeuille
  // (/boost/purchase/wallet). Les retraits et reprises admin ne sont PAS des
  // ventes : seul `debit_shop` déclenche l'e-mail interne.
  if (type === 'debit_shop') {
    const m = /^boost_(.+)$/.exec(String(productType || ''));
    _alertWalletSale({
      txId: tx._id.toString(), userId, userRole, amount: rounded, currency,
      kind: m ? 'profile_boost' : String(productType || 'shop'),
      tier: m ? m[1] : (meta && meta.tier),
    });
  }

  return {
    success: true,
    balance: updated.walletBalance,
    currency: updated.walletCurrency,
    transactionId: tx._id.toString(),
  };
}

async function getBalance({ userId, userRole }) {
  const Model = _roleModel(userRole);
  if (!Model) return { balance: 0, currency: 'EUR' };
  const doc = await Model.findById(userId).select('walletBalance walletCurrency currency country countryCode location walkRates').lean();
  if (!doc) return { balance: 0, currency: 'EUR' };
  // 667 — portefeuille vide jamais crédité : devise du prestataire (« 0,00 $ » à Dallas), pas l'EUR par défaut du modèle.
  const w = String(doc.walletCurrency || '').toUpperCase();
  return {
    balance: doc.walletBalance || 0,
    currency: w && (Number(doc.walletBalance) > 0 || w !== 'EUR') ? w : require('../utils/serviceCurrency667').currencyOfProfile(doc),
  };
}

/**
 * v23.1 part 78 — Daniel : "jai fais des payout sur walker cest toujour
 * en attente le statut ne bouge pas argent pas recu".
 *
 * Auto-process pending wallet withdrawals via Airwallex Payout API. Run
 * every tick of the existing payoutScheduler. For each pending
 * `debit_withdrawal` transaction :
 *   1. Re-validate that the user still has IBAN configured + Airwallex
 *      beneficiary id
 *   2. Call airwallex.createPayout to actually move the money to the
 *      walker / sitter's bank
 *   3. Flip the transaction to status='processing' with the Airwallex
 *      payout id stored in referenceId
 *   4. Booking webhook (payout.status update) will later flip it to
 *      'completed'.
 *
 * If beneficiaryId is missing → leave as pending so the admin can
 * resolve manually (or the IBAN-save flow auto-creates it later).
 * Errors are non-fatal — kept pending for retry.
 */
// v23.1.384 — état de débogage du traitement des retraits, exposé via
// POST /admin/withdrawals/process-now : Daniel n'a pas accès aux logs
// Render, donc la trace pas-à-pas doit être lisible depuis l'admin.
let _wdDebug = {
  lastRunAt: null,
  lastSchedulerRunAt: null, // null = le scheduler n'a JAMAIS tourné depuis le boot
  source: null,
  found: 0,
  released: 0,
  trace: [],
};

/**
 * 21/12/2026 (FLO, Daniel : « c'est l'argent du proprio », « que chaque paiement va à la bonne personne ») —
 * RAPPROCHEMENT d'un retrait avec les réservations qui ont crédité CE portefeuille (premier crédit arrivé, premier
 * consommé) : pour chaque réservation source, la part de ce retrait, le propriétaire, le montant payé, la commission,
 * le net, la date de paiement et la date de règlement prévue. Lecture seule.
 * @returns {Promise<{ sources: object[], uncovered: number, settled: boolean, settleAt: Date|null, latestPaidAt: Date|null }>}
 */
async function withdrawalFunding(tx, { now = new Date(), withOwners = false } = {}) {
  const wait = require('./settlementWait2112');
  const delayDays = wait.settlementDelayDays();
  const mine = { userId: tx.userId, userRole: tx.userRole };
  const credits = await WalletTransaction.find({
    ...mine,
    type: 'credit_booking',
    status: 'completed',
    'meta.withdrawable': { $ne: false },
    createdAt: { $lte: tx.createdAt || now },
  }).sort({ createdAt: 1 }).select('amount currency bookingId createdAt').limit(2000).lean();
  const ids = credits.map((c) => c.bookingId).filter(Boolean);
  const byId = new Map();
  if (ids.length) {
    const Booking = require('../models/Booking');
    let q = Booking.find({ _id: { $in: ids } }).select('paidAt pricing ownerId sitterId walkerId');
    if (withOwners) q = q.populate('ownerId', 'name');
    for (const b of await q.lean()) byId.set(String(b._id), b);
  }
  const prior = await WalletTransaction.aggregate([
    {
      $match: {
        ...mine,
        _id: { $ne: tx._id },
        type: { $in: ['debit_withdrawal', 'debit_shop', 'debit_purchase'] },
        status: { $in: ['pending', 'processing', 'completed'] },
        createdAt: { $lt: tx.createdAt || now },
      },
    },
    { $group: { _id: null, total: { $sum: { $abs: '$amount' } } } },
  ]);
  const { slices, uncovered } = wait.fundingSlices({
    credits: credits.map((c) => {
      const b = c.bookingId ? byId.get(String(c.bookingId)) : null;
      return { amount: c.amount, paidAt: b ? b.paidAt : null, at: c.createdAt, ref: { credit: c, booking: b } };
    }),
    consumedBefore: (prior[0] && prior[0].total) || 0,
    amount: Math.abs(Number(tx.amount) || 0),
  });
  const own = wait.ownFundsSettled({ slices, now, delayDays });
  // Profils de la MÊME personne (ses 3 profils, anciens ids) : une réservation passée sur l'un d'eux reste la sienne.
  let selfIds = null;
  const isSelf = async (pid) => {
    if (pid === String(tx.userId)) return true;
    if (!selfIds) {
      try { selfIds = (await require('../utils/identityGroup').identityGroup(tx.userId)).set; } catch (_) { selfIds = new Set(); }
    }
    return selfIds.has(pid);
  };
  let latestPaidAt = null;
  const sources = [];
  for (const sl of slices) {
    const b = sl.ref && sl.ref.booking;
    const p = (b && b.pricing) || {};
    const paidAt = sl.paidAt || null;
    if (paidAt && (!latestPaidAt || paidAt > latestPaidAt)) latestPaidAt = paidAt;
    // La réservation appartient-elle bien à CE prestataire ? (jamais l'argent d'un autre)
    const providerId = b ? String(b.sitterId || b.walkerId || '') : '';
    sources.push({
      bookingId: b ? String(b._id) : null,
      part: sl.part,
      currency: (p.currency || (sl.ref && sl.ref.credit && sl.ref.credit.currency) || 'EUR'),
      ownerName: b && b.ownerId && typeof b.ownerId === 'object' ? (b.ownerId.name || '—') : undefined,
      total: p.totalPrice != null ? p.totalPrice : null,
      commission: p.commission != null ? p.commission : null,
      net: p.netPayout != null ? p.netPayout : null,
      paidAt,
      settleAt: paidAt ? new Date(new Date(paidAt).getTime() + delayDays * 86400000) : null,
      ownBooking: !b || !providerId || await isSelf(providerId),
    });
  }
  return { sources, uncovered, settled: own.settled, settleAt: own.settleAt, latestPaidAt };
}

/** Écrit l'attente du règlement (statut 'pending' conservé : pas un échec, aucun message au prestataire). */
async function _writeSettlementWait(tx, { reason, expectedAt }) {
  await WalletTransaction.updateOne(
    { _id: tx._id, status: 'pending' },
    {
      $set: {
        awaitingSettlement: true,
        expectedSettlementAt: expectedAt,
        settlementWaitSince: tx.settlementWaitSince || new Date(),
        failureReason: reason,
      },
    },
  );
}

/**
 * Le bénéficiaire Airwallex de ce prestataire est-il aussi enregistré sur le profil d'une AUTRE personne ?
 * Même personne = même e-mail (ou même ancien id) : ses 3 profils partagent normalement son compte bancaire.
 * Renvoie la liste des profils d'autres personnes (vide = OK).
 */
async function _beneficiaryHeldByOthers(user, beneficiaryId) {
  if (!beneficiaryId) return [];
  const mail = String(user.email || '').trim().toLowerCase();
  const others = [];
  for (const [role, M] of [['sitter', Sitter], ['walker', Walker]]) {
    const docs = await M.find({ airwallexBeneficiaryId: beneficiaryId, _id: { $ne: user._id } })
      .select('_id email oldId').lean();
    for (const d of docs) {
      const sameMail = mail && String(d.email || '').trim().toLowerCase() === mail;
      const sameOld = user.oldId != null && d.oldId != null && String(user.oldId) === String(d.oldId);
      if (!sameMail && !sameOld) others.push(`${role}:${String(d._id)}`);
    }
  }
  return others;
}

async function processPendingWithdrawals(source = 'scheduler') {
  let released = 0;
  let found = 0;
  const trace = [];
  // v23.1.383 — chaque failureReason est HORODATÉE : impossible jusqu'ici de
  // distinguer une erreur fraîche (le tick vient de réessayer) d'une erreur
  // fossile (écrite avant un correctif) — Daniel voyait "toujours pareil".
  const stamp = () => new Date().toLocaleString('fr-FR', {
    timeZone: 'Europe/Madrid',
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  try {
    const airwallex = require('./airwallexService');
    // 09/12 — comptes bancaires internationaux (US, KR, JP, CH, PL…).
    const bank = require('../utils/bankAccount0912');
    const { planTransfer, isInsufficientFunds, reasonText } = require('./payoutPlan0912');
    // 21/12 — attente du règlement Airwallex (FLO) : montants (unités majeures) des retraits PLUS ANCIENS dont
    // l'argent est réglé mais qui attendent le solde, par devise prélevée → premier arrivé, premier payé ENTRE
    // retraits réglés (un retrait récent ne passe pas devant). Un retrait dont l'argent n'est pas encore réglé ne
    // bloque personne : il n'utilise jamais l'argent d'un autre propriétaire.
    const settlementWait = require('./settlementWait2112');
    const queuedAhead = {};
    const waitForBalance = async (tx, sourceCurrency, cause, funding) => {
      const cur = String(sourceCurrency || tx.currency || 'EUR').toUpperCase();
      const amt = Math.abs(Number(tx.amount) || 0);
      let airwallexDate = null;
      try {
        if (balances && typeof airwallex.listPendingSettlements === 'function') {
          airwallexDate = settlementWait.dateFromPendingSettlements({
            available: balances[cur],
            pending: await airwallex.listPendingSettlements(),
            needed: (queuedAhead[cur] || 0) + amt,
            currency: cur,
          });
        }
      } catch (_) { airwallexDate = null; }
      const expected = settlementWait.expectedSettlement({
        paidDates: funding && funding.latestPaidAt ? [funding.latestPaidAt] : [],
        fallbackDate: new Date(0), // argent déjà réglé : au plus tôt demain, sauf date donnée par Airwallex
        airwallexDate,
      });
      await _writeSettlementWait(tx, {
        reason: settlementWait.waitReasonText({ stamp: stamp(), expected, cause }),
        expectedAt: expected.at,
      });
      queuedAhead[cur] = Math.round(((queuedAhead[cur] || 0) + amt) * 100) / 100;
      return expected;
    };
    // Solde Airwallex disponible par devise : lu UNE fois par passage (lecture
    // seule), seulement s'il y a un retrait à envoyer ; décrémenté localement
    // après chaque virement pour ne pas promettre deux fois les mêmes fonds.
    let balances;
    const getBalances = async () => {
      if (balances === undefined) {
        balances = typeof airwallex.getAvailableBalances === 'function'
          ? await airwallex.getAvailableBalances()
          : null;
      }
      return balances;
    };
    const items = await WalletTransaction.find({
      type: 'debit_withdrawal',
      status: 'pending',
      withdrawalMethod: 'iban', // PayPal payouts go through a separate flow
    })
      .sort({ createdAt: 1 })
      .limit(50)
      .lean();
    found = items.length;

    for (const tx of items) {
      const txRef = `${String(tx._id).slice(-8)} · ${tx.amount}€ · ${tx.userRole || '?'}`;
      try {
        const Model = _roleModel(tx.userRole);
        if (!Model) {
          trace.push(`${txRef} → rôle inconnu "${tx.userRole}" — ignoré`);
          continue;
        }
        const user = await Model.findById(tx.userId).select(
          'airwallexBeneficiaryId airwallexBeneficiaryCurrency ibanVerified ibanHolder ibanNumber ibanBic email oldId '
          + 'bankAccount name email address postalCode location country',
        );
        if (!user) {
          logger.warn(`[wallet.processPendingWithdrawals] user not found ${tx.userId}`);
          trace.push(`${txRef} → utilisateur ${tx.userId} introuvable en base — ignoré`);
          continue;
        }
        if (!user.airwallexBeneficiaryId) {
          // v23.1.378 — Daniel : "tous les retraits sont pending depuis
          // 3 jours". CAUSE : le bénéficiaire Airwallex n'est créé QU'À
          // l'enregistrement de l'IBAN ; si cet appel a échoué ce jour-là,
          // AUCUNE relance n'existait → retraits pending éternels.
          // AUTO-RÉPARATION : si l'IBAN est enregistré, on (re)crée le
          // bénéficiaire ICI, puis le retrait part dans le MÊME tick.
          // v23.1.384 — les cas "IBAN absent / titulaire manquant / IBAN
          // indéchiffrable" étaient SILENCIEUX (aucune écriture) : le retrait
          // restait pending en affichant une erreur périmée. Chaque sortie
          // écrit désormais une failureReason horodatée + une ligne de trace.
          if (!bank.hasBankAccount(user)) {
            await WalletTransaction.updateOne(
              { _id: tx._id },
              { $set: { failureReason: `[${stamp()}] IBAN non configuré par le prestataire — retrait en attente.` } },
            );
            trace.push(`${txRef} → IBAN absent du profil — pending`);
            continue;
          }
          if (!user.ibanHolder) {
            await WalletTransaction.updateOne(
              { _id: tx._id },
              { $set: { failureReason: `[${stamp()}] Titulaire IBAN manquant — le prestataire doit re-sauvegarder son IBAN.` } },
            );
            trace.push(`${txRef} → titulaire IBAN manquant — pending`);
            continue;
          }
          let healed = false;
          try {
            const { decrypt } = require('../utils/encryption');
            // 09/12 — compte local (US, KR, JP, CA, AU, sort code GB) : numéro
            // chiffré dans bankAccount.numberEnc ; sinon IBAN (ibanNumber).
            const ba = user.bankAccount && user.bankAccount.type ? user.bankAccount : null;
            const isLocal = !!(ba && ba.type !== 'iban');
            const plainNumber = isLocal ? decrypt(ba.numberEnc) : decrypt(user.ibanNumber);
            if (!plainNumber) {
              await WalletTransaction.updateOne(
                { _id: tx._id },
                { $set: { failureReason: `[${stamp()}] IBAN illisible (déchiffrement) — le prestataire doit re-sauvegarder son IBAN.` } },
              );
              trace.push(`${txRef} → IBAN indéchiffrable — pending`);
              continue;
            }
            const bankCountry = isLocal ? ba.country : plainNumber.slice(0, 2).toUpperCase();
            // Devise du compte : celle choisie à l'enregistrement ; ancien IBAN
            // sans choix → devise du retrait si la banque la reçoit en local
            // (CHF en Suisse, GBP au Royaume-Uni…), sinon EUR (SEPA).
            const accountCurrency = (ba && ba.currency)
              || bank.defaultAccountCurrency(bankCountry, tx.currency || 'EUR');
            const account = isLocal
              ? {
                country: ba.country, type: ba.type, currency: accountCurrency, holder: user.ibanHolder,
                accountNumber: plainNumber, routing1Type: ba.routing1Type, routing1: ba.routing1,
                routing2Type: ba.routing2Type, routing2: ba.routing2, category: ba.category,
              }
              : {
                country: bankCountry, type: 'iban', currency: accountCurrency, holder: user.ibanHolder,
                iban: plainNumber, bic: user.ibanBic || '',
              };
            const ben = await airwallex.createBeneficiary({
              providerId: String(user._id),
              holderName: user.ibanHolder,
              bankDetails: bank.toAirwallexBankDetails(account),
              currency: accountCurrency,
              // v23.1.380 — adresse (exigée par Airwallex) : celle de l'écran
              // « Mon compte bancaire », sinon celle du profil.
              addressLine: (ba && ba.street) || user.address || '',
              addressCity: (ba && ba.city) || (user.location && user.location.city) || '',
              addressCountryCode: bankCountry,
              postalCode: (ba && ba.postcode) || user.postalCode || '',
              addressState: (ba && ba.state) || '',
              addressCoordinates: user.location && user.location.coordinates,
              residenceCountry: ba && ba.postcode ? '' : user.country,
            });
            if (ben && ben.id) {
              user.airwallexBeneficiaryId = ben.id;
              // v23.1.383 — Airwallex vient d'ACCEPTER l'IBAN (validation
              // la plus forte possible) : on lève aussi ibanVerified pour
              // les comptes enregistrés avant l'auto-vérification v18.1,
              // sinon le gate ci-dessous les laissait pending en silence.
              user.ibanVerified = true;
              user.airwallexBeneficiaryCurrency = accountCurrency;
              await Model.updateOne(
                { _id: user._id },
                { $set: { airwallexBeneficiaryId: ben.id, airwallexBeneficiaryCurrency: accountCurrency, ibanVerified: true } },
              );
              healed = true;
              trace.push(`${txRef} → bénéficiaire ${ben.id} auto-créé ✅`);
              logger.info(
                `✅ [wallet.processPendingWithdrawals] beneficiary ${ben.id} ` +
                `auto-créé pour ${tx.userRole} ${tx.userId} (self-heal).`,
              );
            } else {
              // v23.1.385 — on embarque la RÉPONSE BRUTE d'Airwallex (la
              // création répond 2xx mais sans id : il faut voir sa forme
              // exacte pour comprendre — visible via le bouton admin).
              const benSnippet = JSON.stringify(ben === undefined ? null : ben).slice(0, 250);
              await WalletTransaction.updateOne(
                { _id: tx._id },
                { $set: { failureReason: `[${stamp()}] Création bénéficiaire : réponse Airwallex sans id : ${benSnippet}` } },
              );
              trace.push(`${txRef} → création bénéficiaire : réponse sans id — réponse brute : ${benSnippet}`);
            }
          } catch (healErr) {
            logger.warn(
              `[wallet.processPendingWithdrawals] self-heal beneficiary failed ` +
              `for ${tx.userId}: ${healErr?.message || healErr}`,
            );
            // Trace visible dans l'admin (table Retraits wallet).
            // v23.1.383 — horodaté + tronqué plus large (le message inclut
            // désormais l'adresse envoyée pour diagnostiquer les 400).
            await WalletTransaction.updateOne(
              { _id: tx._id },
              { $set: { failureReason: `[${stamp()}] Création bénéficiaire Airwallex : ${(healErr?.message || String(healErr)).slice(0, 320)}` } },
            );
            trace.push(`${txRef} → création bénéficiaire ÉCHEC : ${(healErr?.message || String(healErr)).slice(0, 220)}`);
          }
          if (!healed) {
            logger.info(
              `[wallet.processPendingWithdrawals] tx ${tx._id} user ${tx.userId} ` +
              `has no Airwallex beneficiary yet — keeping pending for next tick.`,
            );
            continue;
          }
        }
        if (!user.ibanVerified) {
          // v23.1.383 — ce blocage était INVISIBLE dans l'admin : le retrait
          // restait pending en affichant la dernière erreur (périmée).
          await WalletTransaction.updateOne(
            { _id: tx._id },
            { $set: { failureReason: `[${stamp()}] IBAN non vérifié — retrait en attente de vérification.` } },
          );
          logger.info(
            `[wallet.processPendingWithdrawals] tx ${tx._id} user ${tx.userId} ` +
            `IBAN not yet verified — keeping pending.`,
          );
          trace.push(`${txRef} → IBAN non vérifié — pending`);
          continue;
        }

        // 09/12 — devise du bénéficiaire (B) : mémorisée depuis le 09/12 ;
        // pour un bénéficiaire plus ancien, relue chez Airwallex (lecture
        // seule) puis mémorisée. Lecture impossible → B = devise du retrait,
        // exactement le comportement d'avant le 09/12.
        const walletCur = String(tx.currency || 'EUR').toUpperCase();
        let benCur = String(user.airwallexBeneficiaryCurrency || '').toUpperCase();
        if (!benCur && typeof airwallex.getBeneficiary === 'function') {
          try {
            const b = await airwallex.getBeneficiary(user.airwallexBeneficiaryId);
            const bd = (b && b.beneficiary && b.beneficiary.bank_details) || (b && b.bank_details) || {};
            benCur = String(bd.account_currency || '').toUpperCase();
            if (benCur) {
              await Model.updateOne({ _id: user._id }, { $set: { airwallexBeneficiaryCurrency: benCur } });
            }
          } catch (_) { benCur = ''; }
        }
        if (!benCur) benCur = walletCur;
        const amountMajor = Math.abs(Number(tx.amount) || 0);
        const plan = planTransfer({
          walletCurrency: walletCur,
          beneficiaryCurrency: benCur,
          amount: amountMajor,
          balances: await getBalances(),
        });
        if (!plan.ok) {
          const why = reasonText(plan.reason);
          await WalletTransaction.updateOne(
            { _id: tx._id },
            { $set: { failureReason: `[${stamp()}] ${why}` } },
          );
          trace.push(`${txRef} → ${why} — pending`);
          continue;
        }

        // 21/12 (FLO, Daniel : « que chaque paiement va à la bonne personne ») ───────────────────────────────
        // (1) Bon compte : le bénéficiaire est celui du profil de CE prestataire (relu à l'instant, donc le compte
        //     en vigueur au moment du virement) ; s'il est aussi enregistré chez une AUTRE personne → bloqué.
        const heldBy = await _beneficiaryHeldByOthers(user, user.airwallexBeneficiaryId);
        if (heldBy.length) {
          const why = `Bénéficiaire Airwallex ${user.airwallexBeneficiaryId} aussi enregistré sur le profil d'une autre `
            + `personne (${heldBy.join(', ')}) — virement BLOQUÉ, rien n'est envoyé ; à vérifier par l'admin.`;
          await WalletTransaction.updateOne({ _id: tx._id }, { $set: { failureReason: `[${stamp()}] ${why}` } });
          trace.push(`${txRef} → ${why}`);
          logger.warn(`[wallet.processPendingWithdrawals] tx ${tx._id} : ${why}`);
          continue;
        }
        // (2) Bon argent : ce retrait est financé par SES réservations ; il ne part que quand leur paiement est réglé
        //     (date de paiement + délai de règlement), jamais avec l'argent d'un autre propriétaire en attendant.
        const funding = await withdrawalFunding(tx);
        if (funding.sources.some((src) => !src.ownBooking)) {
          const why = 'Une réservation source de ce retrait appartient à un autre prestataire — virement BLOQUÉ, à vérifier par l\'admin.';
          await WalletTransaction.updateOne({ _id: tx._id }, { $set: { failureReason: `[${stamp()}] ${why}` } });
          trace.push(`${txRef} → ${why}`);
          continue;
        }
        if (!funding.settled) {
          const expected = settlementWait.expectedSettlement({ paidDates: funding.latestPaidAt ? [funding.latestPaidAt] : [], fallbackDate: tx.createdAt });
          const cause = `paiement de ses réservations du ${settlementWait.shortDayFr(funding.latestPaidAt)} pas encore réglé `
            + '(on n\'avance jamais l\'argent d\'un autre propriétaire)';
          await _writeSettlementWait(tx, {
            reason: settlementWait.waitReasonText({ stamp: stamp(), expected, cause, causeLabel: 'Raison' }),
            expectedAt: expected.at,
          });
          trace.push(`${txRef} → argent de ses réservations pas encore réglé, virement prévu vers le ${settlementWait.shortDayFr(expected.at)} — pending`);
          continue;
        }
        // (3) Jamais plus que le solde disponible connu, et premier arrivé, premier payé entre retraits réglés.
        const srcCur = String(plan.sourceCurrency || walletCur).toUpperCase();
        const known = await getBalances();
        const ahead = queuedAhead[srcCur] || 0;
        if (ahead > 0 || settlementWait.fundsShort({ plan, balances: known, amount: amountMajor })) {
          const cause = ahead > 0
            ? `un retrait plus ancien de ${ahead} ${srcCur} attend déjà les fonds (premier arrivé, premier payé)`
            : `solde ${srcCur} disponible ${known && known[srcCur] != null ? known[srcCur] : 0} < ${amountMajor} demandés`;
          const exp = await waitForBalance(tx, srcCur, cause, funding);
          trace.push(`${txRef} → attend le solde Airwallex, prévu vers le ${settlementWait.shortDayFr(exp.at)} (${exp.source}) — pending`);
          continue;
        }

        // Mark as processing BEFORE the API call so concurrent ticks
        // can't double-pay.
        // 21/12/2026 (FLO, V4) — FINANCE_V4=on : request_id Airwallex écrit AVANT l'appel (hps-wd-<id>-<essai>).
        // Un redémarrage entre l'appel et la réponse laisse le retrait en 'processing' avec ce request_id : la
        // synchronisation interroge Airwallex avant tout nouvel envoi, et Airwallex refuse un request_id rejoué.
        const v4 = require('../utils/financeV4Switch').isOn();
        const attempt = Number(tx.payoutAttempt) || 0;
        const rid = `hps-wd-${String(tx._id)}-${attempt}`;
        const claimed = await WalletTransaction.findOneAndUpdate(
          { _id: tx._id, status: 'pending' },
          { $set: { status: 'processing', processingStartedAt: new Date(), ...(v4 ? { payoutRequestId: rid, uncertainSince: null } : {}) } },
          { new: true },
        );
        if (!claimed) {
          trace.push(`${txRef} → déjà réclamé par un autre tick — ignoré`);
          continue;
        }

        try {
          // 09/12 — le montant demandé (en devise du portefeuille) n'est
          // JAMAIS modifié : soit il est livré tel quel (transfer_amount, même
          // devise), soit il est débité tel quel (source_amount) et converti.
          const amountInCents = Math.round(amountMajor * 100);
          const payoutArgs = {
            beneficiaryId: user.airwallexBeneficiaryId,
            currency: plan.transferCurrency,
            sourceCurrency: plan.sourceCurrency,
            ...(plan.sourceAmount !== undefined
              ? { sourceAmount: amountInCents }
              : { amount: amountInCents }),
            reference: `Wallet WD ${String(tx._id).slice(-8)}`,
            ...(v4 ? { requestId: rid } : {}),
            metadata: {
              type: 'wallet_withdrawal',
              transactionId: String(tx._id),
              userId: String(tx.userId),
              userRole: tx.userRole,
              fxRule: plan.rule,
            },
          };
          let payout;
          try {
            payout = await airwallex.createPayout(payoutArgs);
          } catch (firstErr) {
            // Solde inconnu au départ et Airwallex répond « solde
            // insuffisant » dans la devise du retrait → 2e essai depuis EUR
            // (Airwallex convertit, le prestataire reçoit le même montant).
            if (plan.retryFromEurOnInsufficient && isInsufficientFunds(firstErr)) {
              trace.push(`${txRef} → solde ${plan.sourceCurrency} insuffisant, 2e essai depuis EUR`);
              payout = await airwallex.createPayout({
                ...payoutArgs,
                ...(v4 ? { requestId: `${rid}-eur` } : {}),
                sourceCurrency: 'EUR',
                metadata: { ...payoutArgs.metadata, fxRule: 'same_currency_converted_from_eur' },
              });
            } else {
              throw firstErr;
            }
          }
          if (balances && plan.sourceCurrency === walletCur && balances[walletCur] !== undefined) {
            balances[walletCur] = Math.round((balances[walletCur] - amountMajor) * 100) / 100;
          }
          claimed.referenceId = payout?.id || claimed.referenceId;
          // v23.1.382 — succès : on EFFACE l'ancienne raison d'échec (sinon
          // l'admin continue d'afficher la vieille erreur à côté d'un
          // statut completed — confusion Daniel).
          claimed.failureReason = '';
          // 21/12 — l'attente du règlement est levée (settlementWaitSince gardé pour l'historique).
          claimed.awaitingSettlement = false;
          claimed.expectedSettlementAt = null;
          // Airwallex returns status PENDING → flip to processing
          // confirmed. Webhook later confirms COMPLETED.
          await claimed.save();
          logger.info(
            `[wallet.processPendingWithdrawals] tx ${tx._id} → Airwallex payout ` +
            `${payout?.id} (${tx.amount} ${tx.currency} to ${tx.userRole} ${tx.userId}).`,
          );
          // v23.1 part 82 — notify the user their withdrawal is being
          // sent to their bank. A 2nd "completed" notif fires from the
          // webhook once the bank confirms.
          try {
            const { sendNotification } = require('./notificationSender');
            await sendNotification({
              userId: String(tx.userId),
              role: tx.userRole,
              type: 'withdrawal_initiated',
              data: {
                transactionId: String(tx._id),
                amount: String(tx.amount),
                currency: (tx.currency || 'EUR').toUpperCase(),
              },
              actor: { role: 'system', id: null },
            });
          } catch (_) { /* non-critical */ }
          released += 1;
          trace.push(`${txRef} → virement Airwallex ${payout?.id || '?'} créé ✅`);
        } catch (apiErr) {
          // 21/12 (FLO, Daniel) — « insufficient Wallet balance » = les paiements du propriétaire ne sont pas encore
          // réglés par Airwallex. Ce n'est PAS un échec : retour en 'pending' + attente du règlement, date prévue,
          // aucun message d'échec au prestataire, aucune erreur au journal. Retenté à chaque passage.
          if (isInsufficientFunds(apiErr)) {
            claimed.status = 'pending';
            if (v4) claimed.payoutAttempt = attempt + 1; // refus certain : le prochain essai prend un nouveau request_id
            await claimed.save();
            const exp = await waitForBalance(tx, plan.sourceCurrency, `${(apiErr?.message || String(apiErr)).slice(0, 240)}`, funding);
            trace.push(`${txRef} → Airwallex : solde insuffisant → attend le règlement, prévu vers le ${settlementWait.shortDayFr(exp.at)} — pending`);
            logger.info(
              `[wallet.processPendingWithdrawals] tx ${tx._id} attend le règlement Airwallex (prévu ${exp.at.toISOString()}).`,
            );
            continue;
          }
          // 21/12/2026 (FLO, V4) — sans réponse claire (réseau, délai, 5xx, doublon) : ON NE RENVOIE PAS. Le retrait
          // reste 'processing' (incertain) ; la synchronisation interroge Airwallex par request_id avant tout envoi.
          if (v4 && !require('./companyWithdrawalV4').isDefinitiveRefusal(apiErr)) {
            claimed.uncertainSince = new Date();
            claimed.failureReason = `[${stamp()}] Pas de réponse claire d'Airwallex : vérification par request_id avant tout nouvel envoi.`;
            await claimed.save();
            await require('./financeJournalV4').journal({ scope: 'provider', actor: source, action: 'uncertain', decision: 'uncertain', currency: tx.currency, ref: String(tx._id), requestId: rid, detail: { error: String(apiErr && apiErr.message).slice(0, 200) } });
            trace.push(`${txRef} → réponse Airwallex incertaine — vérification avant tout nouvel envoi`);
            continue;
          }
          if (v4) claimed.payoutAttempt = attempt + 1; // refus certain (4xx) : nouvel essai, nouveau request_id
          // Roll back to pending so a later tick can retry.
          claimed.status = 'pending';
          claimed.processingStartedAt = null;
          // v23.1.383 — l'échec du VIREMENT (transfers/create) n'était jamais
          // écrit : l'admin continuait d'afficher l'ancienne erreur de
          // création de bénéficiaire alors que celle-ci était résolue.
          claimed.failureReason =
            `[${stamp()}] Virement Airwallex : ${(apiErr?.message || String(apiErr)).slice(0, 320)}`;
          // 24/12 (FLO puis BOB, accord de Daniel) — refus CERTAIN d'Airwallex : ce n'est plus « attend le règlement ».
          // Sans cela l'admin affichait encore « Attend le règlement Airwallex » et le prestataire « Virement prévu
          // vers le … » avec l'ancienne date, et le refus restait presque invisible. Le retrait reste 'pending' (rien
          // n'est perdu, il sera retenté), mais il se lit pour ce qu'il est : refusé, à regarder.
          claimed.awaitingSettlement = false;
          claimed.expectedSettlementAt = null;
          await claimed.save();
          trace.push(`${txRef} → virement ÉCHEC : ${(apiErr?.message || String(apiErr)).slice(0, 220)}`);
          logger.error(
            `[wallet.processPendingWithdrawals] Airwallex payout failed for tx ` +
            `${tx._id} : ${apiErr.message}`,
          );
        }
      } catch (e) {
        trace.push(`${txRef} → ERREUR inattendue : ${(e?.message || String(e)).slice(0, 220)}`);
        logger.error(
          `[wallet.processPendingWithdrawals] error on tx ${tx._id} : ${e.message}`,
        );
      }
    }
  } catch (e) {
    trace.push(`ERREUR GLOBALE : ${(e?.message || String(e)).slice(0, 220)}`);
    logger.error('[wallet.processPendingWithdrawals] outer error', e);
  }

  // ── v23.1.386 — SYNC des retraits 'processing' avec Airwallex ──────────
  // Le commentaire historique promettait qu'un webhook flippait processing →
  // completed… aucun webhook transfers n'existe : les retraits restaient
  // 'processing' à vie même une fois l'argent arrivé (même angle mort que
  // les sweeps société). On interroge GET /transfers/{id} à chaque tick.
  // ── 21/12/2026 (FLO, V4) — retraits INCERTAINS ('processing' sans id de virement) : interroger Airwallex par
  // request_id. Trouvé → id enregistré (suivi normal ensuite). Absent depuis plus de 10 min → jamais parti : retour en
  // 'pending' avec un nouveau numéro d'essai. Lecture impossible → on attend (aucun envoi).
  if (require('../utils/financeV4Switch').isOn()) {
    try {
      const airwallex = require('./airwallexService');
      const nowMs = Date.now();
      const stuck = await WalletTransaction.find({
        type: 'debit_withdrawal', status: 'processing', referenceId: { $in: ['', null] }, payoutRequestId: { $nin: ['', null] },
        processingStartedAt: { $lte: new Date(nowMs - 2 * 60 * 1000) },
      }).sort({ createdAt: 1 }).limit(20);
      for (const tx of stuck) {
        const txRef = `${String(tx._id).slice(-8)} · ${tx.amount}€ · ${tx.userRole || '?'}`;
        let found;
        try { found = await airwallex.findTransferByRequestId(tx.payoutRequestId); } catch (e) {
          trace.push(`${txRef} → incertain, lecture Airwallex impossible (${String(e && e.message).slice(0, 120)}) — rien n'est renvoyé`);
          continue;
        }
        const { journal } = require('./financeJournalV4');
        if (found && found.id) {
          await WalletTransaction.updateOne({ _id: tx._id, status: 'processing' },
            { $set: { referenceId: found.id, uncertainSince: null, failureReason: '', lastProof: `Airwallex ${found.id} ${String(found.status || '').toUpperCase()}`, lastProofAt: new Date() } });
          await journal({ scope: 'provider', actor: 'sync', action: 'reconcile', decision: 'found_at_provider', currency: tx.currency, ref: String(tx._id), requestId: tx.payoutRequestId, proof: found.id });
          trace.push(`${txRef} → retrouvé chez Airwallex (${found.id}) — suivi normal`);
        } else if (nowMs - new Date(tx.processingStartedAt).getTime() >= 10 * 60 * 1000) {
          await WalletTransaction.updateOne({ _id: tx._id, status: 'processing', referenceId: { $in: ['', null] } },
            { $set: { status: 'pending', processingStartedAt: null, uncertainSince: null, lastProof: 'absent chez Airwallex', lastProofAt: new Date() }, $inc: { payoutAttempt: 1 } });
          await journal({ scope: 'provider', actor: 'sync', action: 'reconcile', decision: 'absent_at_provider', currency: tx.currency, ref: String(tx._id), requestId: tx.payoutRequestId });
          trace.push(`${txRef} → absent chez Airwallex : jamais parti, remis en file`);
        } else trace.push(`${txRef} → incertain, absent chez Airwallex pour l'instant — on attend`);
      }
    } catch (e) {
      logger.error('[wallet.sync V4 incertains] outer error', e);
    }
  }
  try {
    const airwallex = require('./airwallexService');
    const DONE_ST = new Set(['PAID', 'SETTLED', 'DISPATCHED', 'CONFIRMED', 'SENT', 'COMPLETED', 'SUCCEEDED']);
    const FAIL_ST = new Set(['FAILED', 'CANCELLED', 'CANCELED', 'REJECTED', 'RETURNED', 'ERROR']);
    const inFlight = await WalletTransaction.find({
      type: 'debit_withdrawal',
      status: 'processing',
      referenceId: { $ne: '' },
    })
      .sort({ createdAt: 1 })
      .limit(20);
    for (const tx of inFlight) {
      const txRef = `${String(tx._id).slice(-8)} · ${tx.amount}€ · ${tx.userRole || '?'}`;
      try {
        const t = await airwallex.retrievePayout(tx.referenceId);
        const st = String(t?.status || '').toUpperCase();
        if (require('../utils/financeV4Switch').isOn() && (DONE_ST.has(st) || FAIL_ST.has(st))) {
          // 21/12/2026 (FLO, V4) — transitions dans l'ordre, une fois ; un rejet recrédite le portefeuille une fois
          // (comme le webhook). Notification seulement sur le vrai changement.
          const T = require('./withdrawalTransitionsV4');
          const proof = `Airwallex ${tx.referenceId} ${st}`;
          const t = DONE_ST.has(st)
            ? await T.markCompleted({ _id: tx._id }, { source: 'sync', proof })
            : await T.markFailed({ _id: tx._id }, { source: 'sync', reason: `[${stamp()}] Virement rejeté par la banque (Airwallex : ${st}).`, proof });
          trace.push(`${txRef} → ${st} → ${t.changed ? t.to : `inchangé (${t.from})`}${t.anomaly ? ' — ANOMALIE ' + t.anomaly : ''}`);
          if (t.changed) {
            try {
              const { sendNotification } = require('./notificationSender');
              await sendNotification({
                userId: String(tx.userId), role: tx.userRole, type: DONE_ST.has(st) ? 'withdrawal_completed' : 'withdrawal_failed',
                data: { transactionId: String(tx._id), amount: String(tx.amount), currency: (tx.currency || 'EUR').toUpperCase() },
                actor: { role: 'system', id: null },
              });
            } catch (_) { /* non-critical */ }
          }
          continue;
        }
        if (DONE_ST.has(st)) {
          tx.status = 'completed';
          tx.completedAt = new Date();
          tx.failureReason = '';
          await tx.save();
          trace.push(`${txRef} → virement confirmé par la banque (${st}) → completed ✅`);
          logger.info(`💸 [wallet.sync] tx ${tx._id} → completed (Airwallex ${st})`);
          try {
            const { sendNotification } = require('./notificationSender');
            await sendNotification({
              userId: String(tx.userId),
              role: tx.userRole,
              type: 'withdrawal_completed',
              data: {
                transactionId: String(tx._id),
                amount: String(tx.amount),
                currency: (tx.currency || 'EUR').toUpperCase(),
              },
              actor: { role: 'system', id: null },
            });
          } catch (_) { /* non-critical */ }
        } else if (FAIL_ST.has(st)) {
          // Pas de re-crédit automatique : le solde a été débité à la
          // demande — l'admin décide (erreur IBAN → le provider corrige).
          tx.status = 'failed';
          tx.failureReason = `[${stamp()}] Virement rejeté par la banque (Airwallex : ${st}).`;
          await tx.save();
          trace.push(`${txRef} → virement REJETÉ par la banque (${st}) → failed`);
          logger.warn(`[wallet.sync] tx ${tx._id} → failed (Airwallex ${st})`);
        } else {
          trace.push(`${txRef} → virement en cours côté banque (${st || 'statut inconnu'})`);
        }
      } catch (syncErr) {
        trace.push(`${txRef} → sync statut impossible : ${(syncErr?.message || String(syncErr)).slice(0, 160)}`);
        logger.warn(`[wallet.sync] tx ${tx._id}: ${syncErr?.message || syncErr}`);
      }
    }
  } catch (e) {
    logger.error('[wallet.sync] outer error', e);
  }

  if (released > 0) {
    logger.info(`💸 [wallet.processPendingWithdrawals] released ${released} withdrawal(s).`);
  }
  // v23.1.384 — instantané du run pour POST /admin/withdrawals/process-now.
  _wdDebug = {
    lastRunAt: new Date(),
    lastSchedulerRunAt:
      source === 'scheduler' ? new Date() : _wdDebug.lastSchedulerRunAt,
    source,
    found,
    released,
    trace,
  };
  return _wdDebug;
}

/**
 * v23.1 part 84 — pay-from-wallet for boutique purchases.
 *
 * Daniel : "soit il l'utilise pour la boutique soit il le retire". When
 * a walker / sitter wants to buy a Boost / PawSpot / Chat-Addon / KYC
 * with their accumulated earnings instead of a credit card, the boutique
 * route flips a `payWithWallet=true` flag and calls this helper :
 *
 *   1. Atomically debit the wallet by `amount`.
 *   2. Create a WalletTransaction tagged with the purchase metadata.
 *   3. Return { transactionId, balance } for the route to record on the
 *      user's purchase entry (so it can be reconciled with the activation
 *      side-effects).
 *
 * Throws { code: 'INSUFFICIENT_BALANCE' } if balance < amount — the
 * route catches this and falls back to "ouvre la HPP carte" UX.
 *
 * Idempotency : the caller is responsible for not double-charging
 * (e.g. by checking they haven't already activated for this purchaseId).
 * This helper itself doesn't dedup.
 */
// 04/10/2026 (FLO) — type d'achat (même vocabulaire que les intentions
// Airwallex) → e-mail interne « Paiement reçu ». Jamais bloquant.
const WALLET_KIND_TO_TYPE = {
  subscription: 'subscription_purchase',
  pawspot: 'pawspot_purchase',
  map_boost: 'map_boost_purchase',
  profile_boost: 'boost_purchase',
  boost: 'boost_purchase',
  chat_addon: 'chat_addon_purchase',
  kyc: 'kyc',
};
function _alertWalletSale({ txId, userId, userRole, amount, currency, kind, plan, tier }) {
  try {
    require('./paymentAlert0410').alertWalletPurchase({
      reference: txId,
      type: WALLET_KIND_TO_TYPE[String(kind || '')] || String(kind || 'shop'),
      metadata: {
        userId: String(userId),
        role: userRole,
        paidAmount: amount,
        currency,
        provider: 'wallet',
        ...(plan ? { plan } : {}),
        ...(tier ? { tier } : {}),
      },
    });
  } catch (_) { /* jamais bloquant */ }
}

async function payFromWallet({
  userId,
  userRole,
  amount,
  currency = 'EUR',
  type = 'debit_purchase',
  reference = '',
  meta = {},
}) {
  if (!userId || !userRole || !Number.isFinite(amount) || amount <= 0) {
    throw new Error('walletService.payFromWallet: invalid args');
  }
  const Model = _roleModel(userRole);
  if (!Model) {
    throw new Error(`walletService: unknown userRole "${userRole}"`);
  }
  const rounded = Math.round(amount * 100) / 100;

  // CAS atomic debit : decrement only if balance >= rounded.
  // 667 — le prix et le solde doivent être dans la MÊME devise. Avant : 3 € de vérification d'identité pris sur un solde
  // de 160 $ retiraient « 3 », puis ré-étiquetaient le reste « 157 € » — et le retrait partait en euros.
  const updated = await Model.findOneAndUpdate(
    { _id: userId, walletBalance: { $gte: rounded }, ...sameCurrency667(currency) },
    { $inc: { walletBalance: -rounded } },
    { new: true },
  ).select('walletBalance walletCurrency email');

  if (!updated) {
    const err = new Error('Insufficient wallet balance.');
    err.code = 'INSUFFICIENT_BALANCE';
    throw err;
  }

  const tx = await WalletTransaction.create({
    userId,
    userRole,
    type,
    amount: rounded,
    currency,
    referenceId: reference || '',
    status: 'completed',
    balanceAfter: updated.walletBalance,
    completedAt: new Date(),
    meta: { ...meta, source: 'wallet_purchase' },
  });

  logger.info(
    `🛒 Wallet purchase : -${rounded} ${currency} from ${userRole}:${userId} ` +
    `(remaining: ${updated.walletBalance}) ref=${reference || '?'}`,
  );

  // 04/10/2026 (FLO) — e-mail interne « 💰 Paiement reçu » : TOUS les achats
  // boutique payés avec le portefeuille passent par ici (abonnements, PawSpot,
  // boosts, option chat, KYC). Arrière-plan, jamais bloquant.
  _alertWalletSale({
    txId: tx._id.toString(), userId, userRole, amount: rounded, currency,
    kind: meta && meta.kind, plan: meta && meta.plan, tier: meta && meta.tier,
  });

  return {
    success: true,
    transactionId: tx._id.toString(),
    balance: updated.walletBalance,
    currency: updated.walletCurrency,
  };
}

module.exports = {
  walletAccepts667,
  creditWallet,
  debitWallet,
  getBalance,
  processPendingWithdrawals,
  withdrawalFunding, // 21/12 — rapprochement retrait ↔ réservations (lecture seule, admin)
  payFromWallet,
};
