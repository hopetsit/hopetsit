'use strict';

/**
 * 667 (17/12/2026, décision de Daniel : « tu convertis 3 € dans la devise qu'il faut selon le pays ») — TAUX DE CHANGE
 * DEPUIS L'EURO, À UN SEUL ENDROIT.
 *
 * Le serveur n'avait aucune source de taux (les prix de la boutique sont des grilles commerciales, pas des taux).
 * Table FIXE : cours de référence de la Banque centrale européenne du 17/12/2026, pour 1 euro.
 *   source : https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml
 * À rafraîchir de temps en temps (changer TABLE et DATE ensemble). Jamais d'appel réseau au moment de payer.
 *
 * `EUR_RATES_667` (JSON, facultatif, ex. {"USD":1.09}) met un taux à jour sans mise en ligne ; illisible, absent ou à
 * plus de 30 % de la table → la table.
 */
const DATE = '2026-12-17';
const TABLE = Object.freeze({ EUR: 1, USD: 1.0711, GBP: 0.83848, CHF: 0.9302, KRW: 1440.18, JPY: 172.65 });
const MAX_GAP = 0.3;

const overrides = () => {
  try {
    const o = JSON.parse(process.env.EUR_RATES_667 || '{}');
    return o && typeof o === 'object' ? o : {};
  } catch (_) { return {}; }
};

/** Taux pour 1 euro, ou null si la devise n'est pas gérée. */
const rateOf = (currency) => {
  const c = String(currency || '').trim().toUpperCase();
  const base = TABLE[c];
  if (!base) return null;
  if (c === 'EUR') return 1;
  const r = Number(overrides()[c]);
  return Number.isFinite(r) && r > 0 && Math.abs(r / base - 1) <= MAX_GAP ? r : base;
};

/** Montant en euros → { amount, currency } : au centime, à l'unité pour le won et le yen. Devise inconnue → euros. */
const fromEur = (eur, currency) => {
  const r = rateOf(currency);
  const c = r ? String(currency).trim().toUpperCase() : 'EUR';
  return { amount: require('./currency').roundMajor(Number(eur) * (r || 1), c), currency: c };
};

module.exports = { DATE, TABLE, rateOf, fromEur };
