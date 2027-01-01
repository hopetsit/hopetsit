/**
 * 10/12/2026 (build 661) — PLUSIEURS comptes bancaires par prestataire.
 *
 * Daniel : « ajouter / supprimer plusieurs comptes, un compte par défaut pour
 * les versements, l'IBAN actuel devient le 1er compte sans perte, interdire la
 * suppression du compte d'un versement en cours, si le compte par défaut est
 * supprimé demander lequel le remplace ».
 *
 * ── Principe (aucune migration destructive) ────────────────────────────────
 * Les anciens champs (`ibanHolder`, `ibanNumber`, `ibanBic`, `bankAccount`,
 * `airwallexBeneficiaryId`) restent LA VÉRITÉ du compte PAR DÉFAUT : c'est ce
 * que lisent l'app 660 (GET/PUT/DELETE /iban) et les versements
 * (services/walletService.processPendingWithdrawals). La nouvelle liste
 * `bankAccounts` (select:false) n'est qu'un complément :
 *   · absente → l'ancien compte unique est présenté comme 1er compte (lecture
 *     paresseuse) ; elle n'est écrite qu'à la première action sur la liste ;
 *   · à chaque lecture, `reconcile()` la remet d'accord avec les anciens
 *     champs : si une app 660 a remplacé l'IBAN (PUT /iban), le nouveau compte
 *     devient le défaut et l'ancien reste dans la liste ; si elle l'a supprimé
 *     (DELETE /iban), le compte par défaut est marqué supprimé ;
 *   · toute action sur la liste RECOPIE le compte par défaut dans les anciens
 *     champs (« miroir »). Si le compte par défaut change, le bénéficiaire
 *     Airwallex est oublié : le prochain retrait le recrée tout seul depuis les
 *     anciens champs (auto-réparation existante de walletService). Ce module
 *     n'appelle donc JAMAIS Airwallex et ne déplace aucun argent.
 *
 * Sécurité : numéros CHIFFRÉS (utils/encryption, même clé), jamais renvoyés ni
 * journalisés ; seuls les 4 derniers chiffres sortent. Un compte supprimé perd
 * son numéro chiffré et ses codes banque (il ne reste que l'historique).
 *
 * Interrupteur : ALLUMÉ par défaut depuis le 11/12 (662) ; MULTI_IBAN_661=off
 * coupe les routes de l'app. Éteint, rien ne change : la liste n'est jamais
 * lue ni écrite.
 */
const mongoose = require('mongoose');
const { encrypt, decrypt } = require('./encryption');
const bank = require('./bankAccount0912');
const { cleanIban } = require('./ibanValidator');

const MAX_ACTIVE_ACCOUNTS = 10;
const LEGACY_ID = 'legacy';

// 662 (Daniel, 11/12 : « IBAN multi n'apparaît pas ») — ALLUMÉ par défaut ;
// coupe-circuit sans redéploiement de code : MULTI_IBAN_661=off sur Render.
function isEnabled() {
  const v = String(process.env.MULTI_IBAN_661 || '').trim().toLowerCase();
  return !(v === 'off' || v === '0' || v === 'false' || v === 'no');
}

const safeDecrypt = (v) => {
  try { return decrypt(v) || ''; } catch (_) { return ''; }
};
const up = (v) => String(v == null ? '' : v).trim().toUpperCase();
const plainObj = (e) => (e && typeof e.toObject === 'function' ? e.toObject() : { ...(e || {}) });

/** Empreinte EN MÉMOIRE d'un compte (jamais stockée ni journalisée). */
function fingerprint({ country, type, number, routing1, routing2 }) {
  const n = type === 'iban' ? cleanIban(number || '') : up(number).replace(/[\s-]+/g, '');
  if (!n) return '';
  return [up(country), type || '', n, up(routing1), up(routing2)].join('|');
}

/**
 * Le compte « unique » d'avant 661, lu dans les anciens champs.
 * → null si aucun compte n'est enregistré.
 */
function legacyAccount(doc) {
  if (!doc) return null;
  const ba = doc.bankAccount && doc.bankAccount.type ? doc.bankAccount : null;
  if (ba && ba.type !== 'iban') {
    const number = safeDecrypt(ba.numberEnc);
    if (!number) return null;
    return {
      country: ba.country || '', type: ba.type, currency: ba.currency || '',
      holder: doc.ibanHolder || '', numberEnc: ba.numberEnc, number, last4: ba.last4 || bank.last4(number),
      bic: '', routing1Type: ba.routing1Type || '', routing1: ba.routing1 || '',
      routing2Type: ba.routing2Type || '', routing2: ba.routing2 || '', category: ba.category || '',
      street: ba.street || '', city: ba.city || '', state: ba.state || '', postcode: ba.postcode || '',
      since: ba.updatedAt || null,
    };
  }
  const number = safeDecrypt(doc.ibanNumber);
  if (!number) return null;
  const iban = cleanIban(number);
  return {
    country: (ba && ba.country) || iban.slice(0, 2),
    type: 'iban',
    currency: (ba && ba.currency) || doc.airwallexBeneficiaryCurrency || 'EUR',
    holder: doc.ibanHolder || '', numberEnc: doc.ibanNumber, number: iban, last4: bank.last4(iban),
    bic: doc.ibanBic || '', routing1Type: '', routing1: '', routing2Type: '', routing2: '', category: '',
    street: (ba && ba.street) || '', city: (ba && ba.city) || '', state: (ba && ba.state) || '',
    postcode: (ba && ba.postcode) || '',
    since: (ba && ba.updatedAt) || null,
  };
}

const entryFp = (e) => fingerprint({ ...e, number: safeDecrypt(e.numberEnc) });

function entryFromLegacy(legacy, { source, stamp }) {
  const { number, since, ...rest } = legacy; // le numéro en clair ne va jamais dans l'entrée
  // encrypt() laisse tel quel un numéro déjà chiffré et chiffre un très ancien
  // IBAN resté en clair (avant le chiffrement des champs sensibles).
  // Dates : celles des anciens champs (jamais « maintenant » pour une simple
  // lecture, sinon l'admin croirait que tous les vieux IBAN viennent de changer).
  // Un IBAN d'avant le 09/12 n'a pas de date connue → null.
  return {
    ...rest, numberEnc: encrypt(rest.numberEnc), isDefault: true, source,
    addedAt: since || stamp || null, updatedAt: since || stamp || null, deletedAt: null,
  };
}

/** Efface ce qui est sensible d'un compte supprimé (garde l'historique). */
function wipe(entry, now) {
  return {
    ...entry,
    numberEnc: '', bic: '', routing1: '', routing2: '', street: '', city: '', state: '', postcode: '',
    isDefault: false, deletedAt: entry.deletedAt || now, updatedAt: now,
  };
}

/**
 * Remet la liste d'accord avec les anciens champs (source de vérité du compte
 * par défaut). Pure : ne touche ni la base ni `doc`.
 * → { accounts, changed, defaultMissing, materialized }
 *   materialized=false : la liste n'existait pas, c'est une vue (compte 'legacy').
 */
function reconcile(doc, now = new Date()) {
  const raw = Array.isArray(doc && doc.bankAccounts) ? doc.bankAccounts.map(plainObj) : [];
  const legacy = legacyAccount(doc);
  // Horodatage d'un changement fait par une ancienne app : date des anciens
  // champs (PUT /iban la pose), sinon dernière modification du profil.
  const stamp = (legacy && legacy.since) || (doc && doc.updatedAt) || now;
  if (raw.length === 0) {
    const accounts = legacy ? [entryFromLegacy(legacy, { source: 'legacy', stamp: null })] : [];
    return { accounts, changed: !!legacy, defaultMissing: false, materialized: false };
  }
  let changed = false;
  const accounts = raw.slice();
  const activeIdx = accounts.map((e, i) => (e.deletedAt ? -1 : i)).filter((i) => i >= 0);
  if (legacy) {
    const lfp = fingerprint(legacy);
    const matchIdx = activeIdx.find((i) => entryFp(accounts[i]) === lfp);
    if (matchIdx === undefined) {
      // Une ancienne app (PUT /iban) a remplacé le compte : il devient le défaut,
      // l'ancien reste dans la liste (sans perte), non défaut.
      for (const i of activeIdx) {
        if (accounts[i].isDefault) { accounts[i] = { ...accounts[i], isDefault: false, updatedAt: stamp }; }
      }
      accounts.push(entryFromLegacy(legacy, { source: 'legacy_put', stamp }));
      changed = true;
    } else {
      for (const i of activeIdx) {
        const shouldBe = i === matchIdx;
        if (!!accounts[i].isDefault !== shouldBe) {
          accounts[i] = { ...accounts[i], isDefault: shouldBe, updatedAt: stamp };
          changed = true;
        }
      }
      // Titulaire / devise / BIC / adresse modifiés par une ancienne app.
      const m = accounts[matchIdx];
      const patch = {};
      for (const k of ['holder', 'currency', 'bic', 'category', 'street', 'city', 'state', 'postcode']) {
        if ((legacy[k] || '') && (legacy[k] || '') !== (m[k] || '')) patch[k] = legacy[k];
      }
      if (Object.keys(patch).length) { accounts[matchIdx] = { ...m, ...patch, updatedAt: stamp }; changed = true; }
    }
  } else {
    // Plus d'ancien compte : une ancienne app l'a supprimé (DELETE /iban) →
    // le compte par défaut est supprimé ; les autres restent, sans défaut.
    for (const i of activeIdx) {
      if (accounts[i].isDefault) { accounts[i] = wipe(accounts[i], stamp); changed = true; }
    }
  }
  const active = accounts.filter((e) => !e.deletedAt);
  const defaultMissing = active.length > 0 && !active.some((e) => e.isDefault);
  return { accounts, changed, defaultMissing, materialized: true };
}

const idOf = (e) => (e && e._id ? String(e._id) : LEGACY_ID);

/** Vue SANS donnée sensible d'un compte (app, site, admin). */
function publicView(e, { withAddress = false } = {}) {
  const v = {
    id: idOf(e),
    country: e.country || '',
    type: e.type || '',
    typeLabel: bank.TYPE_LABELS[e.type] || e.type || '',
    usesIban: e.type === 'iban',
    currency: e.currency || '',
    holder: e.holder || '',
    last4: e.last4 || '',
    masked: e.last4 ? `•••• ${e.last4}` : '',
    accountCategory: e.category || '',
    isDefault: !!e.isDefault && !e.deletedAt,
    source: e.source || '',
    addedAt: e.addedAt || null,
    updatedAt: e.updatedAt || null,
    deletedAt: e.deletedAt || null,
  };
  if (withAddress && !e.deletedAt) {
    v.address = { street: e.street || '', city: e.city || '', state: e.state || '', postcode: e.postcode || '' };
  }
  return v;
}

/**
 * Anciens champs à écrire pour que le compte par défaut reste la vérité
 * (app 660 + versements). `prevLegacy` = ancien compte avant l'action.
 */
function mirrorUpdate(defaultEntry, prevLegacy, { now = new Date(), payoutMethod } = {}) {
  if (!defaultEntry) {
    if (!prevLegacy) return {};
    const cleared = {
      ibanHolder: '', ibanNumber: '', ibanBic: '', ibanVerified: false,
      airwallexBeneficiaryId: '', airwallexBeneficiaryCurrency: '', bankAccount: null,
    };
    // Même règle que DELETE /iban : pas de payoutMethod=iban sans compte.
    if (payoutMethod === 'iban') cleared.payoutMethod = 'paypal';
    return cleared;
  }
  const d = defaultEntry;
  const isIban = d.type === 'iban';
  const set = {
    ibanHolder: d.holder || '',
    ibanNumber: isIban ? d.numberEnc : '',
    ibanBic: isIban ? (d.bic || '') : '',
    ibanVerified: true,
    bankAccount: {
      country: d.country, type: d.type, currency: d.currency,
      numberEnc: isIban ? '' : d.numberEnc, // IBAN : une seule copie, dans ibanNumber
      last4: d.last4,
      routing1Type: d.routing1Type || '', routing1: d.routing1 || '',
      routing2Type: d.routing2Type || '', routing2: d.routing2 || '',
      category: d.category || '',
      street: d.street || '', city: d.city || '', state: d.state || '', postcode: d.postcode || '',
      updatedAt: now,
    },
  };
  const sameAccount = prevLegacy && fingerprint(prevLegacy) === entryFp(d);
  if (!sameAccount) {
    // Nouveau compte de versement : l'ancien bénéficiaire Airwallex pointe vers
    // l'ancien compte → on l'oublie ; walletService le recrée au prochain retrait.
    set.airwallexBeneficiaryId = '';
    set.airwallexBeneficiaryCurrency = '';
  }
  if (!prevLegacy) set.payoutMethod = 'iban';
  return set;
}

/** Entrée chiffrée à partir d'un compte validé par bankAccount0912 (numéro EN CLAIR). */
function entryFromValidated(account, { now = new Date(), isDefault = false } = {}) {
  const isIban = account.type === 'iban';
  const number = isIban ? account.iban : account.accountNumber;
  const addr = account.address || {};
  return {
    _id: new mongoose.Types.ObjectId(),
    country: account.country, type: account.type, currency: account.currency,
    holder: account.holder, numberEnc: encrypt(number), last4: bank.last4(number),
    bic: isIban ? (account.bic || '') : '',
    routing1Type: account.routing1Type || '', routing1: account.routing1 || '',
    routing2Type: account.routing2Type || '', routing2: account.routing2 || '',
    category: account.category || '',
    street: addr.street || '', city: addr.city || '', state: addr.state || '', postcode: addr.postcode || '',
    isDefault, source: 'app', addedAt: now, updatedAt: now, deletedAt: null,
  };
}

// ─── Accès base ────────────────────────────────────────────────────────────

const PROVIDER_SELECT =
  '+bankAccounts email name ibanHolder ibanNumber ibanBic ibanVerified bankAccount '
  + 'airwallexBeneficiaryId airwallexBeneficiaryCurrency payoutMethod walletCurrency walletBalance '
  + 'country countryCode currency location postalCode address city updatedAt';

function models() {
  return { Sitter: require('../models/Sitter'), Walker: require('../models/Walker') };
}
const modelFor = (role) => (role === 'walker' ? models().Walker : models().Sitter);

/** Profil frère (même personne, l'autre rôle prestataire) : même compte. */
async function siblingOf(role, doc) {
  if (!doc || !doc.email) return null;
  const Other = role === 'walker' ? models().Sitter : models().Walker;
  const sibling = await Other.findOne({ email: doc.email }).select('_id payoutMethod');
  if (!sibling) return null;
  // 676 (ZOE, A2) — ARGENT : la même adresse ne suffit plus. Un profil jamais confirmé, créé à part, écrivait son compte
  // bancaire sur la vraie gardienne (et la sienne sur lui). Lecture impossible : l'action échoue, rien n'est écrit à moitié.
  const allowed = await require('./conversationIdentity599').allowedByEmail676(doc);
  return !allowed || allowed.has(String(sibling._id)) ? sibling : null;
}

/**
 * Un retrait IBAN est-il en cours (en attente ou en traitement) pour cette
 * personne (ses deux profils prestataires) ? Le retrait part toujours vers le
 * compte PAR DÉFAUT : tant qu'il est en cours, ce compte ne peut être ni
 * supprimé ni remplacé comme défaut.
 */
async function payoutInProgress(userIds) {
  const WalletTransaction = require('../models/WalletTransaction');
  const ids = userIds.filter(Boolean);
  const hit = await WalletTransaction.exists({
    userId: { $in: ids },
    type: 'debit_withdrawal',
    withdrawalMethod: 'iban',
    status: { $in: ['pending', 'processing'] },
  });
  return !!hit;
}

/** Devise naturelle des virements (même règle que routes/ibanRoutes.js). */
function providerPayoutCurrency(doc) {
  if (!doc) return 'EUR';
  const w = up(doc.walletCurrency);
  if (w && (Number(doc.walletBalance || 0) > 0 || w !== 'EUR')) return w;
  try {
    const { resolveCurrency } = require('./applicationCurrency1610');
    return resolveCurrency(doc).currency || 'EUR';
  } catch (_) {
    return w || 'EUR';
  }
}

async function load(role, userId) {
  const doc = await modelFor(role).findById(userId).select(PROVIDER_SELECT);
  if (!doc) return null;
  const sibling = await siblingOf(role, doc);
  return { doc, sibling };
}

/** Écrit la liste + le miroir du défaut sur le profil et son frère. */
async function persist(role, ctx, accounts, now) {
  const { doc, sibling } = ctx;
  const prevLegacy = legacyAccount(doc);
  const def = accounts.find((e) => e.isDefault && !e.deletedAt) || null;
  const mirror = mirrorUpdate(def, prevLegacy, { now, payoutMethod: doc.payoutMethod });
  const list = accounts.map((e) => ({ ...e, _id: e._id || new mongoose.Types.ObjectId() }));
  const set = { bankAccounts: list, ...mirror };
  await modelFor(role).updateOne({ _id: doc._id }, { $set: set });
  if (sibling) {
    const sibSet = { bankAccounts: list, ...mirror };
    if ('payoutMethod' in mirror && mirror.payoutMethod === 'paypal' && sibling.payoutMethod !== 'iban') {
      delete sibSet.payoutMethod;
    }
    const Other = role === 'walker' ? models().Sitter : models().Walker;
    await Other.updateOne({ _id: sibling._id }, { $set: sibSet });
  }
  return list;
}

class BankAccountsError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function findById(accounts, id) {
  if (id === LEGACY_ID) return accounts.find((e) => !e.deletedAt && (!e._id || e.isDefault)) || null;
  return accounts.find((e) => e._id && String(e._id) === String(id) && !e.deletedAt) || null;
}

/** Liste (vue réconciliée, rien n'est écrit). */
async function listAccounts(role, userId, { includeDeleted = false } = {}) {
  const ctx = await load(role, userId);
  if (!ctx) throw new BankAccountsError(404, 'PROVIDER_NOT_FOUND');
  const { accounts, defaultMissing } = reconcile(ctx.doc);
  const visible = accounts.filter((e) => includeDeleted || !e.deletedAt);
  return {
    accounts: visible.map((e) => publicView(e, { withAddress: true })),
    defaultMissing,
    payoutInProgress: await payoutInProgress([ctx.doc._id, ctx.sibling && ctx.sibling._id]),
    maxAccounts: MAX_ACTIVE_ACCOUNTS,
    walletCurrency: providerPayoutCurrency(ctx.doc),
  };
}

async function addAccount(role, userId, body = {}) {
  const ctx = await load(role, userId);
  if (!ctx) throw new BankAccountsError(404, 'PROVIDER_NOT_FOUND');
  const now = new Date();
  const walletCurrency = providerPayoutCurrency(ctx.doc);
  const { ok, errors, account } = bank.validateBankAccount(body, { walletCurrency });
  if (!ok) throw new BankAccountsError(400, 'BANK_ACCOUNT_INVALID', { errors });

  const { accounts } = reconcile(ctx.doc, now);
  const active = accounts.filter((e) => !e.deletedAt);
  if (active.length >= MAX_ACTIVE_ACCOUNTS) {
    throw new BankAccountsError(409, 'TOO_MANY_ACCOUNTS', { maxAccounts: MAX_ACTIVE_ACCOUNTS });
  }
  const number = account.type === 'iban' ? account.iban : account.accountNumber;
  const fp = fingerprint({ ...account, number });
  const dup = active.find((e) => entryFp(e) === fp);
  if (dup) throw new BankAccountsError(409, 'ACCOUNT_ALREADY_EXISTS', { id: idOf(dup) });

  const hasDefault = active.some((e) => e.isDefault);
  const makeDefault = !hasDefault || body.makeDefault === true || body.makeDefault === 'true';
  if (makeDefault && hasDefault
      && await payoutInProgress([ctx.doc._id, ctx.sibling && ctx.sibling._id])) {
    throw new BankAccountsError(409, 'PAYOUT_IN_PROGRESS');
  }
  const entry = entryFromValidated(account, { now, isDefault: makeDefault });
  const next = accounts.map((e) => (makeDefault && e.isDefault ? { ...e, isDefault: false, updatedAt: now } : e));
  next.push(entry);
  const saved = await persist(role, ctx, next, now);
  return {
    account: publicView(saved.find((e) => String(e._id) === String(entry._id)), { withAddress: true }),
    accounts: saved.filter((e) => !e.deletedAt).map((e) => publicView(e, { withAddress: true })),
  };
}

async function setDefault(role, userId, id) {
  const ctx = await load(role, userId);
  if (!ctx) throw new BankAccountsError(404, 'PROVIDER_NOT_FOUND');
  const now = new Date();
  const { accounts } = reconcile(ctx.doc, now);
  const target = findById(accounts, id);
  if (!target) throw new BankAccountsError(404, 'ACCOUNT_NOT_FOUND');
  if (!target.isDefault && accounts.some((e) => e.isDefault && !e.deletedAt)
      && await payoutInProgress([ctx.doc._id, ctx.sibling && ctx.sibling._id])) {
    throw new BankAccountsError(409, 'PAYOUT_IN_PROGRESS');
  }
  const next = accounts.map((e) => {
    if (e.deletedAt) return e;
    const shouldBe = e === target;
    return !!e.isDefault === shouldBe ? e : { ...e, isDefault: shouldBe, updatedAt: now };
  });
  const saved = await persist(role, ctx, next, now);
  return { accounts: saved.filter((e) => !e.deletedAt).map((e) => publicView(e, { withAddress: true })) };
}

async function deleteAccount(role, userId, id, { replacementId } = {}) {
  const ctx = await load(role, userId);
  if (!ctx) throw new BankAccountsError(404, 'PROVIDER_NOT_FOUND');
  const now = new Date();
  const { accounts } = reconcile(ctx.doc, now);
  const target = findById(accounts, id);
  if (!target) throw new BankAccountsError(404, 'ACCOUNT_NOT_FOUND');
  const others = accounts.filter((e) => !e.deletedAt && e !== target);
  let replacement = null;
  if (target.isDefault) {
    if (await payoutInProgress([ctx.doc._id, ctx.sibling && ctx.sibling._id])) {
      throw new BankAccountsError(409, 'PAYOUT_IN_PROGRESS');
    }
    if (others.length > 0) {
      replacement = replacementId ? findById(others, replacementId) : null;
      if (!replacement || replacement === target) {
        throw new BankAccountsError(409, 'REPLACEMENT_REQUIRED', {
          candidates: others.map((e) => publicView(e)),
        });
      }
    }
  }
  const next = accounts.map((e) => {
    if (e === target) return wipe(e, now);
    if (replacement && e === replacement) return { ...e, isDefault: true, updatedAt: now };
    return e;
  });
  const saved = await persist(role, ctx, next, now);
  return { accounts: saved.filter((e) => !e.deletedAt).map((e) => publicView(e, { withAddress: true })) };
}

/**
 * Admin : TOUS les comptes de TOUS les prestataires, compte par compte (vue
 * réconciliée, lecture seule), triés par dernière modification.
 */
async function adminOverview() {
  const { Sitter, Walker } = models();
  const filter = {
    $or: [
      { ibanNumber: { $nin: ['', null] } },
      { 'bankAccount.numberEnc': { $nin: ['', null] } },
      { 'bankAccounts.0': { $exists: true } },
    ],
  };
  const sel = '+bankAccounts name email ibanHolder ibanNumber ibanBic bankAccount airwallexBeneficiaryCurrency updatedAt createdAt';
  const [sitters, walkers] = await Promise.all([
    Sitter.find(filter).select(sel).lean(),
    Walker.find(filter).select(sel).lean(),
  ]);
  const providers = [];
  const totals = { sitters: 0, walkers: 0, accounts: 0, active: 0, deleted: 0, defaultMissing: 0 };
  for (const [role, docs] of [['sitter', sitters], ['walker', walkers]]) {
    for (const doc of docs) {
      const { accounts, defaultMissing, materialized } = reconcile(doc);
      if (accounts.length === 0) continue;
      const dates = accounts
        .flatMap((e) => [e.updatedAt, e.addedAt, e.deletedAt])
        .concat([doc.bankAccount && doc.bankAccount.updatedAt])
        .filter(Boolean)
        .map((d) => new Date(d).getTime());
      const lastModifiedAt = dates.length ? new Date(Math.max(...dates)) : (doc.updatedAt || null);
      const views = accounts.map((e) => publicView(e));
      totals[role === 'walker' ? 'walkers' : 'sitters'] += 1;
      totals.accounts += views.length;
      totals.active += views.filter((v) => !v.deletedAt).length;
      totals.deleted += views.filter((v) => v.deletedAt).length;
      if (defaultMissing) totals.defaultMissing += 1;
      providers.push({
        role, id: String(doc._id), name: doc.name || '', email: doc.email || '',
        listStored: materialized, defaultMissing, lastModifiedAt, accounts: views,
      });
    }
  }
  providers.sort((a, b) => new Date(b.lastModifiedAt || 0) - new Date(a.lastModifiedAt || 0));
  totals.providers = providers.length;
  return { totals, providers };
}

module.exports = {
  MAX_ACTIVE_ACCOUNTS,
  LEGACY_ID,
  isEnabled,
  fingerprint,
  legacyAccount,
  reconcile,
  publicView,
  mirrorUpdate,
  entryFromValidated,
  payoutInProgress,
  listAccounts,
  addAccount,
  setDefault,
  deleteAccount,
  adminOverview,
  BankAccountsError,
};
