/**
 * 09/12/2026 — Règle de DEVISE d'un retrait vers le compte bancaire d'un
 * prestataire (comptes internationaux).
 *
 * Trois devises entrent en jeu :
 *   W = devise du PORTEFEUILLE du prestataire = devise du retrait demandé
 *       (c'est le montant qu'il voit dans l'app ; il ne change JAMAIS) ;
 *   B = devise du COMPTE BANCAIRE (devise du bénéficiaire Airwallex) ;
 *   S = devise PRISE sur le solde Airwallex de HoPetSit (source_currency).
 *
 * Règle :
 *   1. B = W (cas normal : un Américain en USD, un Coréen en KRW, un Français
 *      en EUR) → le virement porte EXACTEMENT le montant demandé
 *      (transfer_amount = montant, transfer_currency = W).
 *        · si le solde Airwallex en W suffit → S = W (aucune conversion) ;
 *        · sinon, et si W ≠ EUR → S = EUR : Airwallex convertit des euros pour
 *          livrer le montant exact en W (le prestataire reçoit ce qu'il a
 *          demandé ; c'est HoPetSit qui paie le change) ;
 *        · solde inconnu (lecture impossible) → S = W, et si Airwallex
 *          répond « solde insuffisant », un 2e essai part depuis EUR.
 *   2. B ≠ W (ex. portefeuille EUR, compte polonais en PLN ; ou ancien
 *      bénéficiaire en EUR d'un portefeuille CHF) → on débite EXACTEMENT le
 *      montant demandé en W (source_currency = W, source_amount = montant) et
 *      Airwallex le convertit en B au cours du jour. Si le solde en W manque
 *      (et W ≠ EUR), on ne devine pas un cours : le retrait reste en attente
 *      avec une raison claire pour l'admin (convertir des fonds en W dans
 *      Airwallex), rien n'est envoyé.
 *   3. Devises sans décimales (KRW, JPY) : un montant à virgule n'est jamais
 *      arrondi en silence → retrait bloqué avec une raison claire.
 *
 * Les comptes enregistrés avant le 09/12 (IBAN, bénéficiaire EUR, portefeuille
 * EUR) tombent dans le cas 1 avec S = EUR : corps de requête identique à avant.
 */

const ZERO_DECIMAL = new Set(['KRW', 'JPY']);

const up = (v) => String(v == null ? '' : v).trim().toUpperCase();

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

/**
 * @param {object} p
 * @param {string} p.walletCurrency       — W
 * @param {string} p.beneficiaryCurrency  — B
 * @param {number} p.amount               — montant demandé, unités majeures (ex. 25.5)
 * @param {Object<string,number>|null} p.balances — solde DISPONIBLE par devise
 *        sur Airwallex, ou null si la lecture a échoué.
 * @returns {{
 *   ok: boolean, reason?: string,
 *   sourceCurrency?: string, transferCurrency?: string,
 *   transferAmount?: number, sourceAmount?: number,
 *   retryFromEurOnInsufficient?: boolean, conversion: boolean, rule: string
 * }}
 */
function planTransfer({ walletCurrency, beneficiaryCurrency, amount, balances }) {
  const W = up(walletCurrency) || 'EUR';
  const B = up(beneficiaryCurrency) || W;
  const A = round2(amount);
  if (!Number.isFinite(A) || A <= 0) {
    return { ok: false, reason: 'amount_invalid', conversion: false, rule: 'invalid' };
  }
  if (ZERO_DECIMAL.has(W) && !Number.isInteger(A)) {
    return { ok: false, reason: `amount_decimals_${W}`, conversion: false, rule: 'zero_decimal' };
  }
  const known = balances && typeof balances === 'object';
  const avail = (cur) => (known ? Number(balances[cur] || 0) : NaN);

  if (B === W) {
    if (known) {
      if (avail(W) >= A) {
        return { ok: true, sourceCurrency: W, transferCurrency: W, transferAmount: A, conversion: false, rule: 'same_currency_from_balance' };
      }
      if (W !== 'EUR') {
        return { ok: true, sourceCurrency: 'EUR', transferCurrency: W, transferAmount: A, conversion: true, rule: 'same_currency_converted_from_eur' };
      }
      // W = EUR et solde EUR insuffisant : on tente quand même (comme avant),
      // Airwallex refusera et le retrait restera en attente.
      return { ok: true, sourceCurrency: 'EUR', transferCurrency: 'EUR', transferAmount: A, conversion: false, rule: 'same_currency_from_balance' };
    }
    return {
      ok: true,
      sourceCurrency: W,
      transferCurrency: W,
      transferAmount: A,
      conversion: false,
      retryFromEurOnInsufficient: W !== 'EUR',
      rule: 'same_currency_balance_unknown',
    };
  }

  // B ≠ W : montant exact débité en W, converti par Airwallex en B.
  if (known && avail(W) < A && W !== 'EUR') {
    return { ok: false, reason: `insufficient_${W}_for_${B}`, conversion: true, rule: 'cross_currency_blocked' };
  }
  return {
    ok: true,
    sourceCurrency: W,
    sourceAmount: A,
    transferCurrency: B,
    conversion: true,
    rule: 'cross_currency_source_amount',
  };
}

/** Erreur Airwallex « solde insuffisant » ? (code ou message) */
function isInsufficientFunds(err) {
  const code = String((err && err.code) || '').toLowerCase();
  const msg = String((err && err.message) || '').toLowerCase();
  // 21/12 (FLO) — vrai message Airwallex du 21/12 : « There is insufficient Wallet balance to fund this transfer »
  // (code validation_error) : le mot « Wallet » entre les deux n'était pas reconnu.
  return /insufficient|balance/.test(code)
    || /insufficient\s+(\w+\s+)?(fund|balance)|not enough\s+(\w+\s+)?(fund|balance)/.test(msg);
}

/** Phrase lisible (admin) pour une raison de blocage. */
function reasonText(reason) {
  const r = String(reason || '');
  let m = /^amount_decimals_([A-Z]{3})$/.exec(r);
  if (m) return `Montant à virgule impossible en ${m[1]} (devise sans centimes) — retrait en attente, à corriger par l'admin.`;
  m = /^insufficient_([A-Z]{3})_for_([A-Z]{3})$/.exec(r);
  if (m) return `Solde ${m[1]} insuffisant sur Airwallex pour un virement vers un compte en ${m[2]} — convertir des fonds en ${m[1]} dans Airwallex ; le retrait repartira tout seul.`;
  if (r === 'amount_invalid') return 'Montant de retrait invalide.';
  return r;
}

module.exports = { planTransfer, isInsufficientFunds, reasonText, ZERO_DECIMAL };
