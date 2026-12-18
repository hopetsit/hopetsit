'use strict';

/**
 * 667 (17/12/2026, Daniel : « l'admin doit montrer le montant réellement encaissé, jamais une constante ») — MONTANT D'UNE
 * VÉRIFICATION D'IDENTITÉ PAYÉE.
 *
 * Cas réel : une gardienne de Dallas a payé 3,20 $US (la page de la banque a converti les 3 €) ; l'e-mail interne disait
 * 3,20 $US, l'admin « 3 EUR » en dur à cinq endroits.
 *
 *   · PRIX : 3 EUR, à un seul endroit (`KYC_PRICE_EUR`), CONVERTI dans la devise du compte (`quoteFor`, décision de
 *     Daniel du 17/12 : « tu convertis 3 € dans la devise qu'il faut selon le pays ») : le même montant est affiché, débité
 *     et gardé 24 h pour la personne, donc un changement de taux entre l'écran et le paiement ne crée aucun écart.
 *     Apps ≤ 666 : « 3 € » écrit en dur dans l'app, donc toujours 3 EUR. KYC_LOCAL_PRICE_667=off → 3 EUR pour tous ;
 *   · MONTANT ENCAISSÉ : écrit sur le profil au paiement (`kycPaidAmount`, `kycPaidCurrency`), lu ici ;
 *   · paiement d'avant le 17/12 : relu chez Airwallex (lecture seule, gardé en mémoire, jamais écrit en base) ;
 *     illisible → 3 EUR avec `source: 'price'` (prix demandé), donc marqué « estimé ».
 * Les totaux en euros n'additionnent que des euros, les autres devises sont à part (`byCurrency`).
 */
const KYC_PRICE_EUR = 3;
const KYC_CURRENCY = 'EUR';

const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Montant et devise d'une intention réussie (unités MAJEURES), ou null. */
const amountOfIntent = (pi) => {
  const md = (pi && pi.metadata) || {};
  const amount = num(pi && pi.amount) !== null ? num(pi.amount) : num(md.providerAmount);
  const currency = String((pi && pi.currency) || md.providerCurrency || '').trim().toUpperCase();
  return amount !== null && amount > 0 && /^[A-Z]{3}$/.test(currency) ? { amount: round2(amount), currency } : null;
};

/** Champs à écrire sur le profil quand le paiement est encaissé ({} si Airwallex ne dit pas le montant). */
const paidFields = (pi) => {
  const a = amountOfIntent(pi);
  return a ? { kycPaidAmount: a.amount, kycPaidCurrency: a.currency } : {};
};

// ───────────────────────────── prix dans la devise du compte ─────────────────────────────
const LOCAL_MIN_BUILD = 667;
const SHOW_MS = 6 * 60 * 60 * 1000; // au-delà, un nouvel affichage recalcule
const HONOUR_MS = 24 * 60 * 60 * 1000; // le montant affiché est honoré au paiement pendant ce temps
const eurQuote = () => ({ amount: KYC_PRICE_EUR, currency: KYC_CURRENCY });

/** Ce client affiche-t-il le prix du serveur ? App ≥ 667 (« 23.1.x+667 ») ou site (« web »). Sinon « 3 € » en dur. */
const showsServerPrice = (req) => {
  if (/^(off|0|false|no)$/i.test(String(process.env.KYC_LOCAL_PRICE_667 || '').trim())) return false;
  const v = String((req && req.headers && req.headers['x-app-version']) || '').trim().toLowerCase();
  if (v === 'web') return true;
  const m = v.match(/\+(\d{1,6})$/);
  return !!m && Number(m[1]) >= LOCAL_MIN_BUILD;
};

/**
 * Prix de la vérification pour ce compte : { amount, currency, save } ; `save` = devis à enregistrer, ou null.
 * @param {object} user  profil (devise, pays, position, kycQuote667)
 * @param {{ paying?:boolean, now?:number }} [o]  paying : au paiement, le montant déjà affiché est honoré 24 h
 */
const quoteFor = (user, req, { paying = false, now = Date.now() } = {}) => {
  if (!showsServerPrice(req)) return { ...eurQuote(), save: null };
  const currency = require('./serviceCurrency667').currencyOfProfile(user);
  const fresh = require('./eurRates667').fromEur(KYC_PRICE_EUR, currency);
  const q = (user && user.kycQuote667) || {};
  const age = now - new Date(q.at || 0).getTime();
  const amount = num(q.amount);
  if (amount !== null && amount > 0 && q.currency === fresh.currency && age >= 0 && age <= (paying ? HONOUR_MS : SHOW_MS)) {
    return { amount, currency: q.currency, save: null };
  }
  return { ...fresh, save: fresh.currency === KYC_CURRENCY ? null : { ...fresh, at: new Date(now) } };
};

/** Le même montant, prêt à afficher dans la langue de la personne (« 3,21 $US », « $3.21 », « ¥518 »). */
const priceText = (q, user) => require('./priceOfferText2211').money(q.amount, q.currency, (user && (user.appLocale || user.language)) || 'en');

const memory = new Map(); // id d'intention → { amount, currency } (une intention payée ne change plus)
const MEMORY_MAX = 5000;

/** Montant encaissé pour un profil : { amount, currency, source: 'paid' | 'price' }. `null` si rien n'a été payé. */
const paidOf = (doc) => {
  if (!doc || !doc.kycPaidAt) return null;
  const a = num(doc.kycPaidAmount);
  const c = String(doc.kycPaidCurrency || '').trim().toUpperCase();
  if (a !== null && a > 0 && c) return { amount: round2(a), currency: c, source: 'paid' };
  const ref = String(doc.kycPaymentIntentId || '');
  if (ref.startsWith('wallet_')) return { amount: KYC_PRICE_EUR, currency: KYC_CURRENCY, source: 'paid' }; // portefeuille : débité du prix exact
  const m = memory.get(ref);
  return m ? { ...m, source: 'paid' } : { amount: KYC_PRICE_EUR, currency: KYC_CURRENCY, source: 'price' };
};

const configured = () => !!(process.env.AIRWALLEX_CLIENT_ID && process.env.AIRWALLEX_API_KEY);

/**
 * Relit chez Airwallex les paiements dont le montant n'est pas enregistré (LECTURE SEULE, 5 à la fois, délai total borné).
 * Ne lève jamais ; n'écrit rien en base. À appeler avant `paidOf` / `totals` sur une liste de profils.
 */
async function preload(docs, { retrieve, timeoutMs = 4000, max = 60 } = {}) {
  try {
    const fn = retrieve || (configured() ? require('../services/airwallexService').retrievePaymentIntent : null);
    if (!fn) return 0;
    const ids = [...new Set((docs || [])
      .filter((d) => d && d.kycPaidAt && num(d.kycPaidAmount) === null)
      .map((d) => String(d.kycPaymentIntentId || ''))
      .filter((id) => /^int_/.test(id) && !memory.has(id)))].slice(0, max);
    if (!ids.length) return 0;
    let found = 0;
    const worker = async () => {
      while (ids.length) {
        const id = ids.shift();
        try {
          const pi = await fn(id); // eslint-disable-line no-await-in-loop
          const a = String((pi && pi.status) || '').toUpperCase() === 'SUCCEEDED' ? amountOfIntent(pi) : null;
          if (a) { if (memory.size >= MEMORY_MAX) memory.clear(); memory.set(id, a); found += 1; }
        } catch (_) { /* illisible : prix demandé, marqué estimé */ }
      }
    };
    let timer;
    await Promise.race([
      Promise.all(Array.from({ length: 5 }, worker)),
      new Promise((r) => { timer = setTimeout(r, timeoutMs); if (timer.unref) timer.unref(); }),
    ]);
    clearTimeout(timer);
    return found;
  } catch (_) { return 0; }
}

/** Totaux d'une liste de profils : { count, eur, byCurrency: { EUR: {count,total}, USD: … } }. */
const totals = (docs) => {
  const byCurrency = {};
  let count = 0;
  for (const d of docs || []) {
    const p = paidOf(d);
    if (!p) continue;
    count += 1;
    const b = byCurrency[p.currency] || (byCurrency[p.currency] = { count: 0, total: 0 });
    b.count += 1;
    b.total = round2(b.total + p.amount);
  }
  return { count, eur: byCurrency.EUR ? byCurrency.EUR.total : 0, byCurrency };
};

/** Champs à lire en base pour connaître le montant d'un profil. */
const FIELDS = 'kycPaidAt kycPaymentIntentId kycPaidAmount kycPaidCurrency';

/** Totaux lus en base (Sitter + Walker), avec relecture Airwallex des anciens paiements. */
async function totalsFromDb(cond = { $ne: null }) {
  const q = (M) => M.find({ kycPaidAt: cond }).select(FIELDS).lean();
  const [s, w] = await Promise.all([q(require('../models/Sitter')), q(require('../models/Walker'))]);
  const docs = [...s, ...w];
  await preload(docs);
  return totals(docs);
}

module.exports = { KYC_PRICE_EUR, KYC_CURRENCY, showsServerPrice, quoteFor, priceText, amountOfIntent, paidFields, paidOf, preload, totals, totalsFromDb, FIELDS, _resetForTest: () => memory.clear() };
