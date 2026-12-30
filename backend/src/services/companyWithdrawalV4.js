'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4 — 02-FINANCES.md « Mise en œuvre serveur ») — RETRAIT DE LA SOCIÉTÉ, sûr.
 * Utilisé par POST /admin/sweep-platform-balance quand FINANCE_V4=on.
 *
 *   1. Contrôles : montant > 0 en unités mineures EXACTES, devise ISO, destination = le compte société configuré
 *      (COMPANY_AIRWALLEX_BENEFICIARY_ID ; un autre bénéficiaire envoyé dans la requête est refusé).
 *   2. Commande rejouée (même clé d'idempotence) → la réponse de la première fois, aucun nouvel effet.
 *   3. Sous VERROU (par devise) : rapprochement des envois incertains (interroger Airwallex AVANT toute nouvelle
 *      instruction), RECALCUL du plafond côté serveur sur tout l'historique (financeLedgerV4 + companyCapV4), puis
 *      RÉSERVATION atomique (CompanySweep 'reserved' + request_id persisté). Deux demandes simultanées ne peuvent pas
 *      réserver deux fois le même argent.
 *   4. Hors verrou : 'reserved' → 'sending' (atomique), appel Airwallex avec le request_id persisté.
 *      Réponse OK → 'initiated' + id du virement. Refus certain (4xx) → 'failed' (l'argent redevient disponible).
 *      Pas de réponse / 5xx / doublon → reste 'sending' = INCERTAIN : compté comme engagé, et tout nouveau retrait
 *      de cette devise commence par interroger Airwallex par request_id. Un redémarrage entre l'appel et la réponse
 *      ne peut donc pas produire un second virement (et Airwallex refuse de toute façon un request_id rejoué).
 *   Chaque étape est journalisée (financeJournalV4), compte masqué.
 *
 * 21/12/2026 (FLO, décision de Daniel) — DESTINATION : si COMPANY_PROFIT_ACCOUNT_ID est posée, le retrait devient un
 * virement INTERNE Airwallex Pay vers le 2e compte « HoPetSit Bénéfices » (services/companyProfitAccount.js) ; même
 * verrou, même plafond, même réservation, même request_id persisté. Garde-fou : destination = compte des paiements →
 * refus avant toute réservation.
 *
 * 30/12/2026 (BOB, ordre de Daniel) — SANS la variable : REFUS (PROFIT_ACCOUNT_NOT_CONNECTED). L'ancien bénéficiaire
 * renvoyait l'argent sur le compte des paiements (7 retraits, 55 €, tous revenus). Ancien chemin : COMPANY_SWEEP_ONLY_PROFIT_3012=off.
 */

const { toMinor, fromMinor, isCurrency, normCurrency } = require('../utils/minorUnits2112');
const { withFinanceLock } = require('./financeLock2112');
const { journal, maskAccount } = require('./financeJournalV4');
const profitAccount = require('./companyProfitAccount');

const STALE_RESERVED_MS = 2 * 60 * 1000; // réservé mais jamais passé en 'sending' : processus mort AVANT l'appel
const ASK_PROVIDER_AFTER_MS = 2 * 60 * 1000; // 'sending' sans réponse depuis plus longtemps : interroger Airwallex
const ABSENT_FAIL_AFTER_MS = 10 * 60 * 1000; // absent chez Airwallex depuis plus longtemps : jamais parti

const KEY_RE = /^[A-Za-z0-9_.:-]{8,100}$/;

const refuse = (httpStatus, code, error, extra = {}) => ({ outcome: 'refused', httpStatus, body: { error, code, ...extra } });

/** Erreur Airwallex CERTAINE (le virement n'a pas été créé) : 4xx sauf 408 / 409 / 429. */
function isDefinitiveRefusal(e) {
  const st = Number(e && e.status);
  return st >= 400 && st < 500 && ![408, 409, 429].includes(st);
}

function sweepView(s) {
  if (!s) return null;
  return {
    id: String(s._id),
    status: s.status,
    currency: s.currency,
    amount: s.amount,
    amountMinor: s.amountMinor,
    payoutId: s.payoutId || null,
    requestId: s.requestId || null,
    idempotencyKey: s.idempotencyKey || null,
    createdAt: s.createdAt,
    sendingAt: s.sendingAt || null,
    lastProof: s.lastProof || '',
    lastProofAt: s.lastProofAt || null,
    failureReason: s.failureReason || '',
  };
}

/**
 * Rapproche les retraits société incertains d'une devise (ou de toutes) en interrogeant Airwallex par request_id.
 * Écrit seulement le résultat de la lecture (statut + preuve). Ne crée jamais de virement.
 * @returns {Promise<{ resolved: object[], stillUncertain: object[] }>}
 */
async function reconcileCompanyWithdrawals({ currency = null, airwallex = require('./airwallexService'), now = new Date(), actor = 'system' } = {}) {
  const CompanySweep = require('../models/CompanySweep');
  const q = { status: { $in: ['reserved', 'sending'] } };
  if (currency) q.currency = normCurrency(currency);
  const list = await CompanySweep.find(q).sort({ createdAt: 1 });
  const resolved = []; const stillUncertain = [];
  for (const s of list) {
    if (s.status === 'reserved') {
      if (now.getTime() - new Date(s.updatedAt || s.createdAt).getTime() < STALE_RESERVED_MS) { stillUncertain.push(sweepView(s)); continue; }
      // Jamais passé en 'sending' : l'appel n'a pas eu lieu. On libère la réservation.
      const r = await CompanySweep.findOneAndUpdate({ _id: s._id, status: 'reserved' },
        { $set: { status: 'failed', failureReason: 'Réservation abandonnée avant tout envoi (processus interrompu).', lastProof: 'jamais envoyé', lastProofAt: now } }, { new: true });
      if (r) { resolved.push(sweepView(r)); await journal({ scope: 'company', actor, action: 'reconcile', decision: 'abandoned_before_send', currency: r.currency, amountMinor: r.amountMinor, ref: String(r._id), requestId: r.requestId }); }
      continue;
    }
    // 'sending'
    const since = new Date(s.sendingAt || s.updatedAt || s.createdAt).getTime();
    if (now.getTime() - since < ASK_PROVIDER_AFTER_MS) { stillUncertain.push(sweepView(s)); continue; }
    if (!s.requestId) { stillUncertain.push(sweepView(s)); continue; }
    let found;
    try { found = await airwallex.findTransferByRequestId(s.requestId, { airwallexPay: String(s.beneficiaryId || '').startsWith('awxpay:') }); } catch (e) {
      stillUncertain.push({ ...sweepView(s), lookupError: String(e && e.message).slice(0, 200) });
      continue;
    }
    if (found && found.id) {
      const r = await CompanySweep.findOneAndUpdate({ _id: s._id, status: 'sending' },
        { $set: { status: 'initiated', payoutId: found.id, lastProof: `Airwallex ${found.id} ${String(found.status || '').toUpperCase()}`, lastProofAt: now } }, { new: true });
      if (r) { resolved.push(sweepView(r)); await journal({ scope: 'company', actor, action: 'reconcile', decision: 'found_at_provider', currency: r.currency, amountMinor: r.amountMinor, ref: String(r._id), requestId: r.requestId, proof: found.id }); }
    } else if (now.getTime() - since >= ABSENT_FAIL_AFTER_MS) {
      const r = await CompanySweep.findOneAndUpdate({ _id: s._id, status: 'sending' },
        { $set: { status: 'failed', failureReason: 'Absent chez Airwallex (lecture par request_id) : le virement n\'est jamais parti.', lastProof: 'absent chez Airwallex', lastProofAt: now } }, { new: true });
      if (r) { resolved.push(sweepView(r)); await journal({ scope: 'company', actor, action: 'reconcile', decision: 'absent_at_provider', currency: r.currency, amountMinor: r.amountMinor, ref: String(r._id), requestId: r.requestId }); }
    } else stillUncertain.push(sweepView(s));
  }
  return { resolved, stillUncertain };
}

/**
 * @param {object} p
 * @param {string} p.actor            ex. 'admin:<id>'
 * @param {number|string|undefined} p.amount  unités majeures ; absent = « tout le retirable » de la devise
 * @param {string} p.currency
 * @param {string} [p.idempotencyKey]
 * @param {string} [p.beneficiaryId]  si fourni, doit être le compte société configuré
 * @param {Function} p.loadLedger     () => Promise<ledger> (financeLedgerV4.loadLedger avec les lignes boutique)
 * @returns {Promise<{ outcome: 'sent'|'replay'|'refused'|'uncertain'|'failed', httpStatus: number, body: object }>}
 */
async function requestCompanyWithdrawal({
  actor = 'admin', amount, currency, idempotencyKey, beneficiaryId, loadLedger,
  airwallex = require('./airwallexService'), now = () => new Date(),
} = {}) {
  const CompanySweep = require('../models/CompanySweep');
  const cur = normCurrency(currency || 'EUR');
  const profit = profitAccount.profitAccountConfig();
  const legacyBen = String(process.env.COMPANY_AIRWALLEX_BENEFICIARY_ID || '').trim();
  // Identifiant de destination enregistré sur le retrait (jamais le numéro complet du compte Bénéfices).
  const configured = profit ? profitAccount.sweepDestinationId(profit) : legacyBen;
  const destination = profitAccount.destinationView();
  const fail = async (r) => { await journal({ scope: 'company', actor, action: 'refuse', decision: `refused:${r.body.code}`, currency: cur, idempotencyKey: idempotencyKey || '' }); return r; };

  if (!isCurrency(cur)) return fail(refuse(400, 'INVALID_CURRENCY', 'Devise invalide. Rien n\'a été envoyé.'));
  if (profit) {
    const bad = profitAccount.staticCheck(profit);
    if (bad) return fail(refuse(400, bad.code, bad.error));
    if (beneficiaryId && String(beneficiaryId).replace(/\s+/g, '') !== profit.accountNumber) {
      return fail(refuse(400, 'DESTINATION_NOT_ALLOWED', `Le retrait société ne part que vers le compte ${profit.label}. Rien n'a été envoyé.`));
    }
  } else if (profitAccount.onlyProfitAccount()) { // 30/12 (Daniel) : vers HoPetSit Benefices, et vers aucun autre compte
    return fail(refuse(409, profitAccount.NOT_CONNECTED.code, profitAccount.NOT_CONNECTED.error));
  } else {
    if (!configured || configured.length < 6 || ['undefined', 'null'].includes(configured)) {
      return fail(refuse(400, 'DESTINATION_NOT_CONFIGURED', 'Compte société non configuré sur le serveur (COMPANY_AIRWALLEX_BENEFICIARY_ID). Rien n\'a été envoyé.'));
    }
    if (beneficiaryId && String(beneficiaryId).trim() !== configured) {
      return fail(refuse(400, 'DESTINATION_NOT_ALLOWED', 'Le retrait société ne part que vers le compte société configuré. Rien n\'a été envoyé.'));
    }
  }
  const all = amount === undefined || amount === null || amount === '';
  let amountMinor = null;
  if (!all) {
    amountMinor = toMinor(amount, cur);
    if (amountMinor === null || amountMinor <= 0) {
      return fail(refuse(400, 'INVALID_AMOUNT', `Montant invalide pour ${cur} (positif, ${cur === 'JPY' || cur === 'KRW' ? 'sans décimale' : '2 décimales au plus'}). Rien n'a été envoyé.`));
    }
  }
  let key = idempotencyKey ? String(idempotencyKey).trim() : '';
  if (key && !KEY_RE.test(key)) return fail(refuse(400, 'INVALID_IDEMPOTENCY_KEY', 'Clé de commande invalide. Rien n\'a été envoyé.'));
  if (!key) key = `auto:${actor}:${cur}:${all ? 'all' : amountMinor}:${Math.floor(now().getTime() / 60000)}`; // même minute = même commande
  key = `company:${key}`.slice(0, 120);

  const replay = async () => {
    const s = await CompanySweep.findOne({ idempotencyKey: key }).lean();
    if (!s) return null;
    await journal({ scope: 'company', actor, action: 'replay', decision: 'replay', currency: s.currency, amountMinor: s.amountMinor, ref: String(s._id), idempotencyKey: key });
    return { outcome: 'replay', httpStatus: 200, body: { replay: true, sweep: sweepView(s), swept: s.status === 'failed' ? [] : [{ currency: s.currency, amount: s.amount, payoutId: s.payoutId || null }], skipped: [] } };
  };
  const first = await replay();
  if (first) return first;

  // Garde-fou « jamais vers le compte des paiements » (lecture wallet_info, mise en cache) AVANT toute réservation.
  if (profit) {
    const bad = await profitAccount.checkNotPaymentsAccount(profit, { airwallex });
    if (bad) return fail(refuse(bad.code === 'DESTINATION_NOT_PROFIT' ? 409 : 400, bad.code, bad.error));
  }

  let reserved;
  try {
    reserved = await withFinanceLock(`company:${cur}`, async () => {
      const again = await replay();
      if (again) return { done: again };
      // (a) Interroger le fournisseur avant toute nouvelle instruction.
      const rec = await reconcileCompanyWithdrawals({ currency: cur, airwallex, now: now(), actor });
      const blocking = rec.stillUncertain.filter((s) => s.status === 'sending'
        && now().getTime() - new Date(s.sendingAt || s.createdAt).getTime() >= ASK_PROVIDER_AFTER_MS);
      if (blocking.length) {
        return { done: await fail(refuse(409, 'UNCERTAIN_WITHDRAWAL', 'Un retrait précédent n\'a pas de réponse claire d\'Airwallex : rien n\'est envoyé tant qu\'il n\'est pas éclairci.', { uncertain: blocking })) };
      }
      // (b) Recalcul du plafond, côté serveur, sur tout l'historique.
      const ledger = await loadLedger();
      const row = (ledger.currencies || []).find((c) => c.currency === cur);
      const capMinor = row ? row.capMinor : 0;
      if (capMinor === null || capMinor === undefined) {
        return { done: await fail(refuse(409, 'TO_VERIFY', `Plafond ${cur} « À vérifier » : retrait désactivé. Rien n'a été envoyé.`, { why: row ? row.why : ['inconnu'] })) };
      }
      const want = all ? capMinor : amountMinor;
      if (!(want > 0)) return { done: await fail(refuse(400, 'NOTHING_TO_WITHDRAW', `Rien à retirer en ${cur} maintenant. Rien n'a été envoyé.`, { withdrawable: 0, currency: cur })) };
      if (want > capMinor) {
        return { done: await fail(refuse(400, 'OVER_WITHDRAWABLE', `Tu peux retirer au maximum ${fromMinor(capMinor, cur).toFixed(cur === 'JPY' || cur === 'KRW' ? 0 : 2)} ${cur} maintenant (${fromMinor(want, cur)} demandés). Rien n'a été envoyé.`, { withdrawable: fromMinor(capMinor, cur), withdrawableMinor: capMinor, currency: cur })) };
      }
      // (c) Réservation atomique AVANT l'appel externe.
      let doc;
      try {
        doc = await CompanySweep.create({
          triggeredBy: 'admin', beneficiaryId: configured, currency: cur, amount: fromMinor(want, cur), amountMinor: want,
          requestedAmount: all ? null : fromMinor(want, cur), status: 'reserved', idempotencyKey: key,
          capMinorAtReservation: capMinor, reservedBy: actor,
        });
      } catch (e) {
        if (e && e.code === 11000) return { done: await replay() };
        throw e;
      }
      doc.requestId = `hps-sweep-${String(doc._id)}`;
      await CompanySweep.updateOne({ _id: doc._id }, { $set: { requestId: doc.requestId } });
      await journal({ scope: 'company', actor, action: 'reserve', decision: 'ok', currency: cur, amountMinor: want, capMinor, ref: String(doc._id), idempotencyKey: key, requestId: doc.requestId, account: configured });
      return { doc };
    });
  } catch (e) {
    if (e && e.code === 'FINANCE_LOCK_BUSY') return fail(refuse(409, 'BUSY', e.message));
    throw e;
  }
  if (reserved.done) return reserved.done;

  // (d) Envoi, hors verrou.
  const doc = reserved.doc;
  const claimed = await CompanySweep.findOneAndUpdate({ _id: doc._id, status: 'reserved' }, { $set: { status: 'sending', sendingAt: now() } }, { new: true });
  if (!claimed) return replay();
  await journal({ scope: 'company', actor, action: 'send', decision: 'ok', currency: cur, amountMinor: claimed.amountMinor, ref: String(claimed._id), requestId: claimed.requestId, account: configured });
  try {
    const payout = profit
      ? await airwallex.createAirwallexPayTransfer({
        accountNumber: profit.accountNumber,
        accountName: profit.accountName,
        amount: Math.round(fromMinor(claimed.amountMinor, cur) * 100), // « centimes » (÷100), comme createPayout
        currency: cur,
        reason: 'transfer_to_own_account',
        reference: `HoPetSit benefices ${now().toISOString().slice(0, 10)}`.slice(0, 35),
        metadata: { type: 'company_sweep', sweepId: String(claimed._id), destination: 'profit_account' },
        requestId: claimed.requestId,
      })
      : await airwallex.createPayout({
        beneficiaryId: configured,
        amount: Math.round(fromMinor(claimed.amountMinor, cur) * 100), // createPayout attend des « centimes » (÷100)
        currency: cur,
        reason: 'transfer_to_own_account',
        reference: `HoPetSit sweep ${now().toISOString().slice(0, 10)}`.slice(0, 35),
        metadata: { type: 'company_sweep', sweepId: String(claimed._id) },
        requestId: claimed.requestId,
      });
    const done = await CompanySweep.findOneAndUpdate({ _id: claimed._id, status: 'sending' },
      { $set: { status: 'initiated', payoutId: (payout && payout.id) || '', lastProof: `Airwallex ${(payout && payout.id) || '?'} ${String((payout && payout.status) || '').toUpperCase()}`, lastProofAt: now() } }, { new: true });
    await journal({ scope: 'company', actor, action: 'sent', decision: 'ok', currency: cur, amountMinor: claimed.amountMinor, ref: String(claimed._id), requestId: claimed.requestId, proof: (payout && payout.id) || '', account: configured });
    const v = sweepView(done || claimed);
    return { outcome: 'sent', httpStatus: 200, body: { swept: [{ currency: cur, amount: v.amount, payoutId: v.payoutId }], skipped: [], partial: !all, sweepId: v.id, sweep: v, accountMasked: maskAccount(configured), destination } };
  } catch (e) {
    if (isDefinitiveRefusal(e)) {
      // 30/12 — le nom du champ refusé, pour ne plus chercher à l'aveugle (jamais de numéro de compte).
      const fields = require('./airwallexService').refusedFields(e);
      const champs = fields.length ? ` Champs refusés : ${fields.join(', ')}.` : '';
      await CompanySweep.updateOne({ _id: claimed._id, status: 'sending' },
        { $set: { status: 'failed', failureReason: (String(e.message || e).slice(0, 400) + champs).slice(0, 800), lastProof: `refus Airwallex ${e.status}`, lastProofAt: now() } });
      await journal({ scope: 'company', actor, action: 'failed', decision: `provider_refused:${e.status}`, currency: cur, amountMinor: claimed.amountMinor, ref: String(claimed._id), requestId: claimed.requestId });
      return { outcome: 'failed', httpStatus: 502, body: { error: `Airwallex a refusé le virement : ${String(e.message || e).slice(0, 300).replace(/[.\s]+$/, '')}.${champs} Rien n'est parti.`, code: 'PROVIDER_REFUSED' } };
    }
    await journal({ scope: 'company', actor, action: 'uncertain', decision: 'uncertain', currency: cur, amountMinor: claimed.amountMinor, ref: String(claimed._id), requestId: claimed.requestId, detail: { error: String(e && e.message).slice(0, 200) } });
    return { outcome: 'uncertain', httpStatus: 202, body: { error: 'Pas de réponse claire d\'Airwallex : le retrait est compté comme engagé et sera vérifié auprès d\'Airwallex avant toute nouvelle demande. Ne pas relancer.', code: 'UNCERTAIN', sweep: sweepView(claimed) } };
  }
}

/**
 * 30/12/2026 (BOB) — ESSAI À BLANC du retrait société : les mêmes contrôles de destination, puis la même demande soumise
 * au contrôle d'Airwallex, qui ne crée AUCUN virement. Rien n'est réservé, rien n'est écrit en base.
 * @returns {Promise<{ ok:boolean, step:string, code?:string, why?:string, fields?:string[] }>}
 */
async function dryRunCompanyWithdrawal({ amount = 1, currency = 'EUR', airwallex = require('./airwallexService'), now = () => new Date() } = {}) {
  const cur = normCurrency(currency || 'EUR'); const minor = isCurrency(cur) ? toMinor(amount, cur) : null;
  if (!(minor > 0)) return { ok: false, step: 'montant', code: 'INVALID_AMOUNT', why: 'Montant ou devise invalide.' };
  const profit = profitAccount.profitAccountConfig();
  if (!profit) return { ok: false, step: 'destination', code: profitAccount.NOT_CONNECTED.code, why: profitAccount.NOT_CONNECTED.error };
  const bad = await profitAccount.checkNotPaymentsAccount(profit, { airwallex });
  if (bad) return { ok: false, step: 'destination', code: bad.code, why: bad.error };
  try {
    await airwallex.validateAirwallexPayTransfer({
      accountNumber: profit.accountNumber, accountName: profit.accountName, currency: cur, amount: Math.round(fromMinor(minor, cur) * 100),
      reason: 'transfer_to_own_account', reference: `HoPetSit benefices ${now().toISOString().slice(0, 10)}`.slice(0, 35),
      metadata: { type: 'company_sweep_dry_run' }, requestId: `hps-essai-${now().getTime()}`,
    });
    return { ok: true, step: 'airwallex' };
  } catch (e) {
    return { ok: false, step: 'airwallex', code: String((e && (e.code || e.status)) || 'ERREUR'), why: String((e && e.message) || e).replace(/\d{6,}/g, '…').slice(0, 300), fields: require('./airwallexService').refusedFields(e) };
  }
}

module.exports = { dryRunCompanyWithdrawal, requestCompanyWithdrawal, reconcileCompanyWithdrawals, isDefinitiveRefusal };
