/**
 * 09/12/2026 — Comptes bancaires internationaux (demande de Daniel : « vérifie
 * que l'ajout d'IBAN étranger est compatible : USA, Corée, Japon, Pologne,
 * Suisse, etc. »).
 *
 * Avant : un seul champ IBAN, contrôlé par mod 97 → un gardien américain,
 * coréen ou japonais (pays SANS IBAN) ne pouvait tout simplement pas
 * enregistrer son compte, et le bénéficiaire Airwallex était TOUJOURS créé en
 * EUR, même pour un portefeuille en USD / CHF / KRW / JPY.
 *
 * Ce module (pur, sans réseau ni base) décrit, pour chaque pays de banque :
 *   · les champs à demander (descriptor envoyé à l'app et au site) ;
 *   · la validation de chaque champ (ABA avec clé de contrôle, codes banque /
 *     agence, sort code, IBAN mod 97…) ;
 *   · la traduction vers `bank_details` d'Airwallex.
 *
 * Champs Airwallex vérifiés dans la documentation officielle (payout network,
 * 09/12/2026) :
 *   US  : account_number (≤ 17 chiffres) + account_routing_type1 = aba (9 chiffres)
 *   KR  : account_number (7-16) + account_routing_type1 = bank_code (3 chiffres)
 *   JP  : account_number (7 chiffres) + bank_code (4) + branch_code (3)
 *         + bank_account_category (Checking | Savings) ; nom en anglais ou katakana
 *   GB  : account_number (8) + sort_code (6), OU un iban GB
 *   CA  : account_number (7-21) + institution_number (3) + transit_number (5)
 *   AU  : account_number (4-9) + bsb (6)
 *   IBAN (UE, CH, GB, PL, NO…) : iban (+ swift_code facultatif)
 * Devises locales vérifiées : CHF (CH, SIC), GBP (GB, Faster Payments),
 * PLN (PL, Elixir) ; EUR (SEPA) partout dans l'espace SEPA.
 *
 * La route admin GET /admin/bank-schema-0912 interroge le schéma officiel
 * d'Airwallex en production pour confirmer ces champs (lecture seule).
 */
const { validateIBAN, cleanIban } = require('./ibanValidator');

// ── Pays ───────────────────────────────────────────────────────────────────

const EURO_ZONE = [
  'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT',
  'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK', 'MC', 'SM', 'AD', 'BG',
];
// Pays de l'espace SEPA hors zone euro (IBAN, virement EUR SEPA possible).
const SEPA_NON_EURO = ['CH', 'LI', 'GB', 'PL', 'NO', 'SE', 'DK', 'CZ', 'HU', 'RO', 'IS'];
const IBAN_COUNTRIES = [...EURO_ZONE, ...SEPA_NON_EURO];

// Devises de compte proposées par pays IBAN (la 1re = devise locale).
const IBAN_CURRENCIES = {
  CH: ['CHF', 'EUR'],
  LI: ['CHF', 'EUR'],
  GB: ['GBP', 'EUR'],
  PL: ['PLN', 'EUR'],
};

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID',
  'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO',
  'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
  'PR', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];
const CA_PROVINCES = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT'];

const POSTCODE_RE = {
  US: /^\d{5}(-\d{4})?$/,
  CA: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/,
  KR: /^\d{5}$/,
  JP: /^\d{3}-?\d{4}$/,
  AU: /^\d{4}$/,
  GB: /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s?\d[A-Za-z]{2}$/,
};

/**
 * Schémas locaux (pays sans IBAN, plus GB en option « sort code »).
 * kind : 'digits' (chiffres seuls) | 'alnum' | 'select'.
 * airwallex : où va la valeur dans bank_details.
 */
const LOCAL_SCHEMES = {
  US: {
    scheme: 'us_aba',
    currencies: ['USD'],
    fields: [
      { key: 'routingNumber', kind: 'digits', min: 9, max: 9, check: 'aba', airwallex: ['account_routing_type1', 'aba'] },
      { key: 'accountNumber', kind: 'digits', min: 4, max: 17, airwallex: ['account_number'] },
    ],
    address: { required: true, stateRequired: true, states: US_STATES },
    holderScript: 'latin',
  },
  CA: {
    scheme: 'ca_eft',
    currencies: ['CAD'],
    fields: [
      { key: 'institutionNumber', kind: 'digits', min: 3, max: 3, airwallex: ['account_routing_type1', 'institution_number'] },
      { key: 'transitNumber', kind: 'digits', min: 5, max: 5, airwallex: ['account_routing_type2', 'transit_number'] },
      { key: 'accountNumber', kind: 'digits', min: 7, max: 21, airwallex: ['account_number'] },
    ],
    address: { required: true, stateRequired: true, states: CA_PROVINCES },
    holderScript: 'latin',
  },
  KR: {
    scheme: 'kr_bank',
    currencies: ['KRW'],
    fields: [
      { key: 'bankCode', kind: 'digits', min: 3, max: 3, airwallex: ['account_routing_type1', 'bank_code'] },
      { key: 'accountNumber', kind: 'alnum', min: 7, max: 16, airwallex: ['account_number'] },
    ],
    address: { required: true, stateRequired: false },
    holderScript: 'any',
  },
  JP: {
    scheme: 'jp_zengin',
    currencies: ['JPY'],
    fields: [
      { key: 'bankCode', kind: 'digits', min: 4, max: 4, airwallex: ['account_routing_type1', 'bank_code'] },
      { key: 'branchCode', kind: 'digits', min: 3, max: 3, airwallex: ['account_routing_type2', 'branch_code'] },
      // Les numéros de compte japonais ont 7 chiffres ; un numéro plus court
      // se complète par des zéros à GAUCHE (usage Zengin) — fait à la saisie.
      { key: 'accountNumber', kind: 'digits', min: 1, max: 7, padTo: 7, airwallex: ['account_number'] },
      { key: 'accountCategory', kind: 'select', options: ['Savings', 'Checking'], airwallex: ['bank_account_category'] },
    ],
    address: { required: true, stateRequired: false },
    // Airwallex : nom du titulaire en anglais ou en katakana (片仮名), sinon
    // traduction « au mieux » et risque d'échec du virement.
    holderScript: 'latin_or_katakana',
  },
  AU: {
    scheme: 'au_bsb',
    currencies: ['AUD'],
    fields: [
      { key: 'bsb', kind: 'digits', min: 6, max: 6, airwallex: ['account_routing_type1', 'bsb'] },
      { key: 'accountNumber', kind: 'digits', min: 4, max: 9, airwallex: ['account_number'] },
    ],
    address: { required: true, stateRequired: false },
    holderScript: 'latin',
  },
  GB: {
    scheme: 'gb_local',
    currencies: ['GBP'],
    fields: [
      { key: 'sortCode', kind: 'digits', min: 6, max: 6, airwallex: ['account_routing_type1', 'sort_code'] },
      { key: 'accountNumber', kind: 'digits', min: 8, max: 8, airwallex: ['account_number'] },
    ],
    address: { required: false, stateRequired: false },
    holderScript: 'latin',
    ibanAlternative: true,
  },
};

const SUPPORTED_COUNTRIES = Array.from(new Set([
  ...IBAN_COUNTRIES, ...Object.keys(LOCAL_SCHEMES),
])).sort();

const up = (v) => String(v == null ? '' : v).trim().toUpperCase();
const digitsOnly = (v) => String(v == null ? '' : v).replace(/[\s-]+/g, '');

/** Clé de contrôle ABA (routing number américain, 9 chiffres). */
function isValidAba(value) {
  const s = digitsOnly(value);
  if (!/^\d{9}$/.test(s)) return false;
  const d = s.split('').map(Number);
  const sum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8]);
  return sum % 10 === 0 && s !== '000000000';
}

function usesIban(country) {
  const c = up(country);
  return IBAN_COUNTRIES.includes(c);
}

/** Devises de compte possibles pour un pays de banque. */
function currenciesFor(country) {
  const c = up(country);
  if (LOCAL_SCHEMES[c] && !IBAN_COUNTRIES.includes(c)) return LOCAL_SCHEMES[c].currencies.slice();
  if (IBAN_CURRENCIES[c]) return IBAN_CURRENCIES[c].slice();
  if (IBAN_COUNTRIES.includes(c)) return ['EUR'];
  return ['EUR'];
}

/**
 * Devise de compte PAR DÉFAUT : la devise du portefeuille du prestataire si
 * sa banque la reçoit en local (CHF pour un compte suisse et un portefeuille
 * CHF, GBP pour un Britannique…), sinon la devise locale de la banque.
 */
function defaultAccountCurrency(country, walletCurrency) {
  const list = currenciesFor(country);
  const w = up(walletCurrency);
  if (w && list.includes(w)) return w;
  return list[0];
}

/**
 * Description des champs à demander pour un pays (envoyée au client).
 * Repli : pays inconnu → formulaire IBAN (comme avant le 09/12).
 */
function bankFieldsFor(country, { walletCurrency } = {}) {
  const c = up(country);
  const known = SUPPORTED_COUNTRIES.includes(c);
  const local = LOCAL_SCHEMES[c];
  const iban = usesIban(c) || !known;
  const currencies = currenciesFor(c);
  const base = {
    country: c,
    supported: known,
    usesIban: iban,
    currencies,
    defaultCurrency: defaultAccountCurrency(c, walletCurrency),
  };
  if (local) {
    // GB : la saisie par défaut est le sort code (GBP) ; l'IBAN reste possible
    // (`ibanAlternative`), en GBP ou en EUR.
    const localCurrencies = local.currencies.slice();
    const w = up(walletCurrency);
    return {
      ...base,
      defaultCurrency: localCurrencies.includes(w) ? w : localCurrencies[0],
      scheme: local.scheme,
      usesIban: false,
      ibanAlternative: !!local.ibanAlternative,
      fields: local.fields.map((f) => ({
        key: f.key,
        kind: f.kind,
        min: f.min || 0,
        max: f.max || 0,
        required: true,
        ...(f.options ? { options: f.options.slice() } : {}),
        ...(f.check ? { check: f.check } : {}),
        ...(f.padTo ? { padTo: f.padTo } : {}),
      })),
      address: {
        required: !!local.address.required,
        stateRequired: !!local.address.stateRequired,
        ...(local.address.states ? { states: local.address.states.slice() } : {}),
        ...(POSTCODE_RE[c] ? { postcodePattern: POSTCODE_RE[c].source } : {}),
      },
      holderScript: local.holderScript,
      currencies: localCurrencies,
      ...(local.ibanAlternative ? { ibanCurrencies: currenciesFor(c) } : {}),
    };
  }
  return {
    ...base,
    scheme: 'iban',
    usesIban: true,
    ibanAlternative: false,
    fields: [
      { key: 'iban', kind: 'iban', min: 15, max: 34, required: true },
      { key: 'bic', kind: 'alnum', min: 8, max: 11, required: false },
    ],
    address: { required: false, stateRequired: false },
    holderScript: 'latin',
  };
}

// Nom du titulaire : lettres latines (accents compris), espaces, tirets,
// apostrophes, points ; katakana pleine ou demi-largeur pour le Japon.
const LATIN_NAME_RE = /^[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ .,'’-]*$/;
const KATAKANA_NAME_RE = /^[゠-ヿｦ-ﾟ　 ・ー]+$/;

function checkHolder(name, script) {
  const n = String(name || '').trim().replace(/\s+/g, ' ');
  if (n.length < 2) return 'holder_required';
  if (n.length > 200) return 'holder_too_long';
  if (script === 'latin_or_katakana') {
    if (!(LATIN_NAME_RE.test(n) || KATAKANA_NAME_RE.test(n))) return 'holder_script_jp';
  }
  return null;
}

/**
 * Valide la saisie d'un compte bancaire.
 *
 * Entrée (corps de PUT /iban) :
 *   { bankCountry, accountHolder | ibanHolder, accountCurrency,
 *     iban | ibanNumber, bic | ibanBic,
 *     accountNumber, routingNumber, bankCode, branchCode, sortCode,
 *     institutionNumber, transitNumber, bsb, accountCategory,
 *     address: { street, city, state, postcode } }
 *
 * Sortie : { ok, errors: { champ: code }, account } — `account` contient le
 * numéro EN CLAIR (à chiffrer par l'appelant) et ne doit jamais être journalisé.
 */
function validateBankAccount(input = {}, { walletCurrency } = {}) {
  const errors = {};
  const holder = String(input.accountHolder || input.ibanHolder || '').trim().replace(/\s+/g, ' ');
  const rawIban = input.iban != null && input.iban !== '' ? input.iban : input.ibanNumber;
  let country = up(input.bankCountry);
  // Ancienne app (avant le 09/12) : seulement ibanHolder / ibanNumber / ibanBic.
  if (!country && rawIban) country = cleanIban(rawIban).slice(0, 2);
  if (!country) {
    errors.bankCountry = 'required';
    return { ok: false, errors, account: null };
  }
  if (!/^[A-Z]{2}$/.test(country)) {
    errors.bankCountry = 'country_invalid';
    return { ok: false, errors, account: null };
  }

  const desc = bankFieldsFor(country, { walletCurrency });
  // GB : IBAN accepté à la place du sort code (Airwallex : l'un OU l'autre).
  const wantsIban = desc.scheme === 'iban' || (desc.ibanAlternative && rawIban);
  const scheme = wantsIban ? 'iban' : desc.scheme;

  const holderErr = checkHolder(holder, wantsIban ? 'latin_any' : desc.holderScript);
  if (holderErr) errors.accountHolder = holderErr;

  // Devises acceptées : celles du pays pour un IBAN (GB : GBP ou EUR) ; celles
  // du schéma local sinon (sort code britannique = GBP seulement).
  const allowedCurrencies = wantsIban ? currenciesFor(country) : LOCAL_SCHEMES[country].currencies.slice();
  let currency = up(input.accountCurrency);
  if (!currency) {
    const w = up(walletCurrency);
    currency = allowedCurrencies.includes(w) ? w : allowedCurrencies[0];
  }
  if (!allowedCurrencies.includes(currency)) errors.accountCurrency = 'currency_unsupported';

  const account = {
    country,
    type: scheme,
    currency,
    holder,
    iban: '',
    bic: '',
    accountNumber: '',
    routing1Type: '',
    routing1: '',
    routing2Type: '',
    routing2: '',
    category: '',
    address: null,
  };

  if (scheme === 'iban') {
    const r = validateIBAN(rawIban);
    if (!rawIban) errors.iban = 'required';
    else if (!r.valid) errors.iban = r.reason === 'checksum' ? 'iban_checksum' : 'iban_format';
    else if (r.country !== country) errors.iban = 'iban_country_mismatch';
    account.iban = cleanIban(rawIban);
    const bic = up(input.bic != null && input.bic !== '' ? input.bic : input.ibanBic).replace(/\s+/g, '');
    if (bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) errors.bic = 'bic_format';
    account.bic = bic;
  } else {
    const local = LOCAL_SCHEMES[country];
    for (const f of local.fields) {
      let v = input[f.key];
      if (f.kind === 'select') {
        const opt = (f.options || []).find((o) => o.toLowerCase() === String(v || '').trim().toLowerCase());
        if (!opt) { errors[f.key] = v ? 'option_invalid' : 'required'; continue; }
        v = opt;
      } else {
        v = digitsOnly(v).toUpperCase();
        if (!v) { errors[f.key] = 'required'; continue; }
        const re = f.kind === 'digits' ? /^\d+$/ : /^[A-Z0-9]+$/;
        if (!re.test(v)) { errors[f.key] = f.kind === 'digits' ? 'digits_only' : 'alnum_only'; continue; }
        if (v.length < (f.min || 1) || v.length > (f.max || 64)) {
          errors[f.key] = 'length';
          continue;
        }
        if (f.padTo && v.length < f.padTo) v = v.padStart(f.padTo, '0');
        if (f.check === 'aba' && !isValidAba(v)) { errors[f.key] = 'aba_checksum'; continue; }
      }
      const [path, routingType] = f.airwallex;
      if (path === 'account_number') account.accountNumber = v;
      else if (path === 'account_routing_type1') { account.routing1Type = routingType; account.routing1 = v; }
      else if (path === 'account_routing_type2') { account.routing2Type = routingType; account.routing2 = v; }
      else if (path === 'bank_account_category') account.category = v;
    }
  }

  // Adresse du titulaire (exigée par Airwallex pour un bénéficiaire ; l'État
  // est obligatoire aux USA et au Canada).
  const addrDesc = desc.address || {};
  const a = input.address && typeof input.address === 'object' ? input.address : {};
  const street = String(a.street || '').trim().slice(0, 100);
  const city = String(a.city || '').trim().slice(0, 50);
  const state = up(a.state);
  const postcode = String(a.postcode || '').trim().toUpperCase();
  const needAddress = scheme !== 'iban' && addrDesc.required;
  if (needAddress) {
    if (!street) errors['address.street'] = 'required';
    if (!city) errors['address.city'] = 'required';
    if (!postcode) errors['address.postcode'] = 'required';
  }
  if (postcode && POSTCODE_RE[country] && !POSTCODE_RE[country].test(postcode)) {
    errors['address.postcode'] = 'postcode_format';
  }
  if (scheme !== 'iban' && addrDesc.stateRequired) {
    if (!state) errors['address.state'] = 'required';
    else if (addrDesc.states && !addrDesc.states.includes(state)) errors['address.state'] = 'state_invalid';
  }
  if (street || city || postcode || state) {
    account.address = { street, city, state, postcode, countryCode: country };
  }

  return { ok: Object.keys(errors).length === 0, errors, account };
}

/** Les 4 derniers caractères seulement. */
function last4(v) {
  const s = String(v || '').replace(/\s+/g, '');
  return s ? s.slice(-4) : '';
}

/**
 * `bank_details` Airwallex à partir d'un compte validé (numéro EN CLAIR).
 * Champs vides omis.
 */
function toAirwallexBankDetails(account) {
  const bd = {
    account_currency: up(account.currency) || 'EUR',
    account_name: String(account.holder || '').trim(),
    bank_country_code: up(account.country),
  };
  if (account.type === 'iban') {
    bd.iban = cleanIban(account.iban);
    if (account.bic) bd.swift_code = up(account.bic).replace(/\s+/g, '');
    return bd;
  }
  if (account.accountNumber) bd.account_number = String(account.accountNumber);
  if (account.routing1Type && account.routing1) {
    bd.account_routing_type1 = account.routing1Type;
    bd.account_routing_value1 = String(account.routing1);
  }
  if (account.routing2Type && account.routing2) {
    bd.account_routing_type2 = account.routing2Type;
    bd.account_routing_value2 = String(account.routing2);
  }
  if (account.category) bd.bank_account_category = account.category;
  return bd;
}

/** Libellé court du type de compte (admin). */
const TYPE_LABELS = {
  iban: 'IBAN',
  us_aba: 'ABA + compte (US)',
  ca_eft: 'Institution + transit (CA)',
  kr_bank: 'Code banque + compte (KR)',
  jp_zengin: 'Banque + agence + compte (JP)',
  au_bsb: 'BSB + compte (AU)',
  gb_local: 'Sort code + compte (GB)',
};

/**
 * Résumé SANS donnée sensible d'un prestataire (app, site, admin).
 * Compatible avec les comptes d'avant le 09/12 (IBAN seul, sans `bankAccount`).
 */
function bankSummary(doc, { decryptFn } = {}) {
  if (!doc) return null;
  const ba = doc.bankAccount && typeof doc.bankAccount === 'object' ? doc.bankAccount : null;
  if (ba && ba.type) {
    return {
      bankCountry: ba.country || '',
      bankAccountType: ba.type,
      bankAccountTypeLabel: TYPE_LABELS[ba.type] || ba.type,
      bankAccountCurrency: ba.currency || '',
      bankAccountMasked: ba.last4 ? `•••• ${ba.last4}` : '',
      usesIban: ba.type === 'iban',
    };
  }
  if (doc.ibanNumber) {
    let plain = '';
    try { plain = decryptFn ? decryptFn(doc.ibanNumber) : ''; } catch (_) { plain = ''; }
    const country = plain ? plain.slice(0, 2).toUpperCase() : '';
    return {
      bankCountry: country,
      bankAccountType: 'iban',
      bankAccountTypeLabel: 'IBAN',
      bankAccountCurrency: doc.airwallexBeneficiaryCurrency || '',
      bankAccountMasked: plain ? `•••• ${last4(plain)}` : '',
      usesIban: true,
    };
  }
  return null;
}

/** Le prestataire a-t-il un compte bancaire enregistré (IBAN ou local) ? */
function hasBankAccount(doc) {
  if (!doc) return false;
  if (doc.ibanNumber && String(doc.ibanNumber).trim().length > 0) return true;
  const ba = doc.bankAccount;
  return !!(ba && ba.numberEnc && String(ba.numberEnc).trim().length > 0);
}

module.exports = {
  IBAN_COUNTRIES,
  SUPPORTED_COUNTRIES,
  US_STATES,
  CA_PROVINCES,
  LOCAL_SCHEMES,
  TYPE_LABELS,
  isValidAba,
  usesIban,
  currenciesFor,
  defaultAccountCurrency,
  bankFieldsFor,
  validateBankAccount,
  toAirwallexBankDetails,
  bankSummary,
  hasBankAccount,
  last4,
};
