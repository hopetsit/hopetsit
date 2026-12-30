'use strict';

/**
 * 21/12/2026 (FLO, décision de Daniel) — DESTINATION du retrait société.
 *
 * L'argent des prestataires reste sur le compte Airwallex des paiements ; les BÉNÉFICES de HoPetSit partent sur un
 * DEUXIÈME compte Airwallex de la même organisation (« HoPetSit Benefices »).
 *
 *   COMPANY_PROFIT_ACCOUNT_ID    posée  → retrait société = virement INTERNE Airwallex Pay vers ce compte.
 *                                absente → REFUS depuis le 30/12 (Daniel : « vérifie bien qu'il est branché au compte
 *                                HoPetSit Benefices pour que rien ne soit mélangé aux sous des clients »). L'ancien
 *                                bénéficiaire renvoyait l'argent sur le compte des paiements. Pour revenir à l'ancien
 *                                chemin (non sûr) : COMPANY_SWEEP_ONLY_PROFIT_3012=off.
 *   COMPANY_PROFIT_ACCOUNT_NAME  nom exact du 2e compte tel que renvoyé par GET /api/v1/account/wallet_info (obligatoire
 *                                avec la précédente).
 *   COMPANY_PROFIT_ACCOUNT_LABEL libellé affiché dans l'admin (défaut « HoPetSit Benefices », nom du compte chez Airwallex).
 *
 * La valeur attendue dans COMPANY_PROFIT_ACCOUNT_ID est le NUMÉRO AIRWALLEX PAY du 2e compte (doc Airwallex
 * « Retrieve account wallet information » : « A proxy unique identifier consists of 16 digits »), lu par
 * GET /api/v1/account/wallet_info avec une clé liée à CE compte. Ce n'est PAS l'identifiant de l'URL du tableau de
 * bord (UUID 8-4-4-4-12) : un UUID est refusé ici avec un message qui le dit.
 *
 * GARDE-FOU 1 : jamais de retrait société vers le compte des paiements lui-même (l'aller-retour des 09/12 et 14/12 a
 * coûté 5,63 € pour rien). La destination est comparée au numéro Airwallex Pay du compte de la clé API (lecture
 * wallet_info) et à AIRWALLEX_PAYMENTS_WALLET_NUMBER s'il est posé.
 *
 * GARDE-FOU 2 (30/12, contrôle de FLO) : « pas le compte des paiements » ne suffit pas, un numéro mal recopié enverrait
 * l'argent chez un inconnu. Le numéro posé doit être CELUI de HoPetSit Benefices : son empreinte est comparée à celle
 * du numéro lu dans Airwallex le 30/12 (HoPetSit Benefices › Airwallex Pay). Toute autre valeur, deux numéros inversés
 * compris, est refusée. Changer de compte demande donc une publication : c'est voulu. Le numéro n'est pas dans le code.
 */
const crypto = require('crypto');

const PROFIT_FINGERPRINT = 'd22c779415d614412b25b123484707716b8fd60933c84f4ff6276c7ea7f558e1';
const fingerprint = (number) => crypto.createHash('sha256').update(`hopetsit-benefices-3012:${String(number == null ? '' : number).replace(/\s+/g, '')}`).digest('hex');
/** Ce numéro est-il celui de HoPetSit Benefices ? (les essais automatiques ont leur propre numéro factice) */
function isProfitAccount(number) {
  const expected = process.env.NODE_ENV === 'test' && process.env.COMPANY_PROFIT_TEST_NUMBER
    ? fingerprint(process.env.COMPANY_PROFIT_TEST_NUMBER) : PROFIT_FINGERPRINT;
  return fingerprint(number) === expected;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const norm = (v) => String(v == null ? '' : v).replace(/\s+/g, '').trim();
const isBlank = (v) => !v || ['undefined', 'null'].includes(String(v).toLowerCase());

/** Configuration lue à chaque appel (Render peut changer l'env entre deux redémarrages, les tests aussi). */
function profitAccountConfig(env = process.env) {
  const id = norm(env.COMPANY_PROFIT_ACCOUNT_ID);
  if (isBlank(id)) return null;
  return {
    accountNumber: id,
    accountName: String(env.COMPANY_PROFIT_ACCOUNT_NAME || '').trim(),
    label: String(env.COMPANY_PROFIT_ACCOUNT_LABEL || '').trim() || 'HoPetSit Benefices', // nom du compte chez Airwallex
  };
}

function maskNumber(n) {
  const s = norm(n);
  return s.length <= 4 ? '****' : `****${s.slice(-4)}`;
}

/** Identifiant stocké dans CompanySweep.beneficiaryId pour un retrait interne (jamais le numéro complet). */
function sweepDestinationId(cfg) { return `awxpay:${maskNumber(cfg.accountNumber)}`; }

/** 30/12 — un retrait société part vers le compte HoPetSit Benefices, et vers aucun autre. */
const onlyProfitAccount = (env = process.env) => String(env.COMPANY_SWEEP_ONLY_PROFIT_3012 || '').trim().toLowerCase() !== 'off';
const NOT_CONNECTED = {
  code: 'PROFIT_ACCOUNT_NOT_CONNECTED',
  error: 'Le compte HoPetSit Benefices n\'est pas encore branché sur le serveur : le retrait reste fermé, pour ne jamais mélanger tes bénéfices et l\'argent des clients. Rien n\'a été envoyé.',
};

/** Libellé de l'admin : « Vers : compte HoPetSit Bénéfices (Airwallex) ». */
function destinationView(env = process.env) {
  const cfg = profitAccountConfig(env);
  if (cfg) {
    return { mode: 'internal', label: cfg.label, masked: maskNumber(cfg.accountNumber), text: `Vers : compte ${cfg.label} (Airwallex)` };
  }
  if (onlyProfitAccount(env)) {
    return { mode: 'todo', label: 'HoPetSit Benefices', masked: '', text: 'Vers : compte HoPetSit Benefices (pas encore branché)' };
  }
  const ben = String(env.COMPANY_AIRWALLEX_BENEFICIARY_ID || '').trim();
  return { mode: 'beneficiary', label: 'compte société', masked: ben ? maskNumber(ben) : '', text: 'Vers : compte société (IBAN entreprise)' };
}

/**
 * Contrôles statiques (sans réseau). @returns {null|{code,error}}
 */
function staticCheck(cfg, env = process.env) {
  if (!cfg.accountName) {
    return { code: 'DESTINATION_NOT_CONFIGURED', error: 'COMPANY_PROFIT_ACCOUNT_NAME manque sur le serveur (nom exact du compte Bénéfices). Rien n\'a été envoyé.' };
  }
  if (UUID_RE.test(cfg.accountNumber)) {
    return { code: 'DESTINATION_WRONG_ID', error: 'COMPANY_PROFIT_ACCOUNT_ID contient l\'identifiant du tableau de bord Airwallex, pas le numéro Airwallex Pay du compte (16 chiffres, lu par wallet_info). Rien n\'a été envoyé.' };
  }
  if (cfg.accountNumber.length < 5 || cfg.accountNumber.length > 70) {
    return { code: 'DESTINATION_WRONG_ID', error: 'COMPANY_PROFIT_ACCOUNT_ID invalide (longueur). Rien n\'a été envoyé.' };
  }
  const ben = norm(env.COMPANY_AIRWALLEX_BENEFICIARY_ID);
  if (ben && ben === cfg.accountNumber) {
    return { code: 'DESTINATION_IS_SOURCE', error: 'La destination des bénéfices est l\'ancien bénéficiaire (qui renvoie sur le compte des paiements). Rien n\'a été envoyé.' };
  }
  const payNum = norm(env.AIRWALLEX_PAYMENTS_WALLET_NUMBER);
  if (payNum && payNum === cfg.accountNumber) {
    return { code: 'DESTINATION_IS_SOURCE', error: 'La destination des bénéfices est le compte des paiements lui-même. Rien n\'a été envoyé.' };
  }
  return null;
}

/**
 * Garde-fou complet : destination = HoPetSit Benefices, et ≠ compte des paiements (celui de la clé API).
 * @returns {Promise<null|{code,error}>} null = autorisé
 */
async function checkNotPaymentsAccount(cfg, { airwallex, env = process.env } = {}) {
  const st = staticCheck(cfg, env);
  if (st) return st;
  let own = null;
  try { own = await airwallex.getOwnWalletInfo(); } catch (e) { own = null; }
  const ownNum = own && norm(own.account_number);
  if (ownNum && ownNum === cfg.accountNumber) {
    return { code: 'DESTINATION_IS_SOURCE', error: 'La destination des bénéfices est le compte des paiements lui-même (même numéro Airwallex Pay). Rien n\'a été envoyé.' };
  }
  if (!isProfitAccount(cfg.accountNumber)) {
    return { code: 'DESTINATION_NOT_PROFIT', error: 'Le numéro réglé (COMPANY_PROFIT_ACCOUNT_ID) n\'est pas celui du compte HoPetSit Benefices. Rien n\'a été envoyé.' };
  }
  return null; // c'est bien HoPetSit Benefices : un autre compte que celui des paiements, même si wallet_info est illisible
}

/**
 * L'ancien bénéficiaire société (COMPANY_AIRWALLEX_BENEFICIARY_ID) pointe-t-il sur le compte des paiements lui-même ?
 * (Constaté le 21/12 sur le relevé Airwallex : les retraits des 09/12 et 14/12 sont revenus en dépôt sur le même IBAN.)
 * Lecture seule : IBAN du bénéficiaire (GET /beneficiaries/{id}) comparé aux IBAN des comptes globaux (GET
 * /global_accounts). Forçable par COMPANY_BENEFICIARY_IS_PAYMENTS_ACCOUNT=1|0. Illisible = null (« non vérifié »).
 * Mis en cache 1 h.
 */
let _selfCache = null;
async function legacyBeneficiaryIsPaymentsAccount({ airwallex = require('./airwallexService'), env = process.env } = {}) {
  const forced = String(env.COMPANY_BENEFICIARY_IS_PAYMENTS_ACCOUNT || '').trim();
  if (/^(1|true|on|yes)$/i.test(forced)) return { self: true, ibanMasked: null, source: 'env' };
  if (/^(0|false|off|no)$/i.test(forced)) return { self: false, ibanMasked: null, source: 'env' };
  const ben = String(env.COMPANY_AIRWALLEX_BENEFICIARY_ID || '').trim();
  if (!ben) return { self: null, ibanMasked: null, source: 'none' };
  if (_selfCache && _selfCache.ben === ben && Date.now() - _selfCache.t < 60 * 60 * 1000) return _selfCache.v;
  let v;
  try {
    const b = await airwallex.getBeneficiary(ben);
    const iban = norm(b && b.beneficiary && b.beneficiary.bank_details && (b.beneficiary.bank_details.iban || b.beneficiary.bank_details.account_number)).toUpperCase();
    const ibanMasked = iban ? `****${iban.slice(-4)}` : null;
    try {
      const g = await airwallex.listGlobalAccounts();
      const own = (Array.isArray(g) ? g : (g && g.items) || []).map((x) => norm(x && (x.iban || x.account_number)).toUpperCase()).filter(Boolean);
      v = { self: iban ? own.includes(iban) : null, ibanMasked, source: 'airwallex' };
    } catch (e) { v = { self: null, ibanMasked, source: 'unreadable' }; }
  } catch (e) { v = { self: null, ibanMasked: null, source: 'unreadable' }; }
  _selfCache = { ben, t: Date.now(), v };
  return v;
}
function _resetSelfCache() { _selfCache = null; }

/**
 * 30/12 — la destination est-elle prête ? (écran de l'admin, lecture seule) : compte Bénéfices posé, bien formé, et
 * différent du compte des paiements. C'est le contrôle que le retrait refait lui-même avant tout envoi.
 * @returns {Promise<{ ready:boolean, code:string|null, why:string|null }>}
 */
async function destinationStatus({ airwallex = require('./airwallexService'), env = process.env } = {}) {
  const cfg = profitAccountConfig(env);
  if (!cfg) return onlyProfitAccount(env) ? { ready: false, code: NOT_CONNECTED.code, why: NOT_CONNECTED.error } : { ready: true, code: null, why: null };
  const bad = await checkNotPaymentsAccount(cfg, { airwallex, env });
  return bad ? { ready: false, code: bad.code, why: bad.error } : { ready: true, code: null, why: null };
}

/**
 * Où est parti un retrait société (pour l'historique de l'admin). Le texte est composé par l'admin (traduit) :
 *   kind 'profit'    → « Vers : compte <label> (Airwallex) »
 *   kind 'roundtrip' → « Vers le même compte (aller-retour) »
 *   kind 'company'   → « Vers le compte société (IBAN <masked>) »
 *   kind 'unknown'   → « Vers le compte société (non vérifié) »
 */
function sweepDestination(sweep, { legacy = null, env = process.env } = {}) {
  const id = String((sweep && sweep.beneficiaryId) || '');
  if (id.startsWith('awxpay:')) {
    const cfg = profitAccountConfig(env);
    return { kind: 'profit', label: cfg ? cfg.label : 'HoPetSit Benefices', masked: id.slice(7) };
  }
  if (require('./companySweepReturns3012').returnedSweep(sweep, env)) return { kind: 'roundtrip', label: '', masked: '' }; // 30/12 : vérifié sur le relevé
  const ben = String(env.COMPANY_AIRWALLEX_BENEFICIARY_ID || '').trim();
  if (legacy && id && id === ben) {
    if (legacy.self === true) return { kind: 'roundtrip', label: '', masked: legacy.ibanMasked || '' };
    if (legacy.self === false) return { kind: 'company', label: '', masked: legacy.ibanMasked || '' };
  }
  return { kind: 'unknown', label: '', masked: '' };
}

module.exports = { isProfitAccount, fingerprint, PROFIT_FINGERPRINT, onlyProfitAccount, NOT_CONNECTED, destinationStatus, legacyBeneficiaryIsPaymentsAccount, sweepDestination, _resetSelfCache, profitAccountConfig, destinationView, sweepDestinationId, staticCheck, checkNotPaymentsAccount, maskNumber, UUID_RE };
