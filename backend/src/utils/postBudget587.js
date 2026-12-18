// v587 (25/09/2026) — BUDGET d'une demande (décision de Daniel, option A).
//
// Champ FACULTATIF « Mon budget » dans « Publier une annonce » (app + site) :
// un montant saisi par le propriétaire, dans SA devise. Il s'affiche dans la
// bulle orange de la PawMap (« 35 € »), sur la carte d'annonce et la fiche.
// Sans budget : rien (l'app et le site montrent l'icône du service, jamais
// « 0 € »).
//
// RÉTROCOMPATIBLE : une ancienne app qui n'envoie rien ne touche à rien.
const { SUPPORTED_CURRENCIES } = require('./currency');

const BUDGET_MAX = 100000;

/**
 * Champs à écrire à partir du corps de requête.
 *   · champ absent → {} (rien à écrire) ;
 *   · vide / 0 / invalide → { budget: null, budgetCurrency: '' } (effacé) ;
 *   · montant > 0 → { budget, budgetCurrency } (devise envoyée si connue,
 *     sinon celle du propriétaire, sinon EUR). Arrondi au centime.
 */
function resolveBudget(body, ownerCurrency) {
  const b = body || {};
  if (!Object.prototype.hasOwnProperty.call(b, 'budget')) return {};
  const raw = b.budget;
  const n = typeof raw === 'number'
    ? raw
    : Number(String(raw == null ? '' : raw).replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return { budget: null, budgetCurrency: '' };
  const amount = Math.round(Math.min(n, BUDGET_MAX) * 100) / 100;
  const want = String(b.budgetCurrency || '').trim().toUpperCase();
  const own = String(ownerCurrency || '').trim().toUpperCase();
  const cur = SUPPORTED_CURRENCIES.includes(want)
    ? want
    : (SUPPORTED_CURRENCIES.includes(own) ? own : 'EUR');
  return { budget: amount, budgetCurrency: cur };
}

/**
 * 667 — DEVISE DU BUDGET d'une demande, par la règle unique (utils/serviceCurrency667) : celle du pays de la garde.
 * Un montant tapé n'est jamais converti. Cas d'un compte resté en EUR par défaut (Google / Apple) dont le pays est aux
 * États-Unis : « 100 » est en dollars. Un vrai compte en euros qui fait garder à Dallas garde SON montant en euros, mais
 * il reste indicatif (`fixable: false`) : le prix de la prestation se paie en dollars, un « prix fixé » en euros serait faux.
 * @returns {{ currency:string, fixable:boolean }}
 */
function budgetCurrency667({ sent, owner, place }) {
  const rule = require('./serviceCurrency667');
  const want = String(sent || '').trim().toUpperCase();
  const stored = String((owner && owner.currency) || '').trim().toUpperCase();
  const mine = rule.currencyOfProfile(owner);
  const here = rule.currencyOfPlace(place) || rule.currencyOfHome(owner);
  if (!SUPPORTED_CURRENCIES.includes(want)) return { currency: here || mine, fixable: true };
  const byDefault = want === 'EUR' && stored === 'EUR' && mine !== 'EUR'; // EUR jamais choisi par la personne
  const currency = byDefault ? mine : want;
  return { currency, fixable: !here || currency === here };
}

/** 667 — `resolveBudget` avec la devise de la règle unique. `fixable` : ce montant peut-il être un prix FIXÉ ? */
function resolveBudget667(body, { owner, place } = {}) {
  const b = resolveBudget(body, owner && owner.currency);
  if (!b.budget) return { fields: b, fixable: true };
  const c = budgetCurrency667({ sent: body && body.budgetCurrency, owner, place });
  return { fields: { ...b, budgetCurrency: c.currency }, fixable: c.fixable };
}

/** Budget public d'une annonce : `{ budget, budgetCurrency }` (0 / '' sans budget). */
function publicBudget(post, ownerCurrency) {
  const n = Number(post && post.budget);
  if (!Number.isFinite(n) || n <= 0) return { budget: 0, budgetCurrency: '' };
  const cur = String((post && post.budgetCurrency) || ownerCurrency || 'EUR').toUpperCase();
  // 661 — ce budget est-il le PRIX FIXÉ par le propriétaire (il fait foi) ? Champ ajouté seulement quand c'est vrai.
  const fixed = require('./ownerPrice661').fixedBase(post) != null;
  return { budget: n, budgetCurrency: cur, ...(fixed ? { ownerPriceFixed: true } : {}) };
}

module.exports = { resolveBudget, resolveBudget667, budgetCurrency667, publicBudget, BUDGET_MAX };
