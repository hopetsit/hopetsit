/**
 * Centralized currency utilities.
 *
 * Supported currencies:
 * - EUR
 * - USD
 *
 * NOTE:
 * - DEFAULT_CURRENCY is EUR to preserve existing behavior.
 * - Use normalizeCurrency when accepting user input.
 * - Use assertSupportedCurrency before creating payments or bookings.
 */

const SUPPORTED_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'KRW', 'JPY'];

const DEFAULT_CURRENCY = 'EUR';

/**
 * Normalize a currency value to an uppercased, supported currency.
 *
 * @param {string|undefined|null} value
 * @param {Object} options
 * @param {boolean} [options.required=false] - If true, throws when value is missing/invalid.
 * @returns {string} Uppercased currency code (e.g. 'EUR', 'USD')
 */
const normalizeCurrency = (value, { required = false } = {}) => {
  const upper = String(value || '').trim().toUpperCase();

  if (SUPPORTED_CURRENCIES.includes(upper)) {
    return upper;
  }

  if (required) {
    throw new Error(`currency must be one of: ${SUPPORTED_CURRENCIES.join(', ')}.`);
  }

  // Fallback to default (backwards compatibility) when not required
  return DEFAULT_CURRENCY;
};

/**
 * Ensure a currency is one of the supported values.
 * Returns the uppercased currency or throws an Error.
 *
 * @param {string|undefined|null} currency
 * @param {string} [contextMessage] - Optional context to append to the error message.
 * @returns {string} Uppercased currency code
 */
const assertSupportedCurrency = (currency, contextMessage) => {
  const upper = String(currency || '').trim().toUpperCase();

  if (!SUPPORTED_CURRENCIES.includes(upper)) {
    const baseMsg = `Unsupported currency "${currency}". Supported currencies are: ${SUPPORTED_CURRENCIES.join(', ')}.`;
    if (contextMessage) {
      throw new Error(`${baseMsg} ${contextMessage}`);
    }
    throw new Error(baseMsg);
  }

  return upper;
};

// 09/12 (Daniel : « vérifie que les cartes des owners US, Corée, Japon, UK passent ») —
// le won et le yen n'ont PAS de centimes. Airwallex refuse un montant à virgule dans ces
// devises (ex. 1 798,8 JPY) : la carte du propriétaire japonais ou coréen était refusée
// avant même la page de paiement. Tout montant dans ces devises est arrondi à l'unité.
const ZERO_DECIMAL_CURRENCIES = new Set(['KRW', 'JPY']);
const isZeroDecimal = (currency) => ZERO_DECIMAL_CURRENCIES.has(String(currency || '').trim().toUpperCase());
/** Arrondit un montant (unités majeures) à la précision de la devise : 0 décimale pour KRW/JPY, 2 sinon. */
const roundMajor = (amount, currency) => {
  const n = Number(amount);
  if (!Number.isFinite(n)) return n;
  if (isZeroDecimal(currency)) return Math.round(n);
  return Math.round((n + Number.EPSILON) * 100) / 100;
};

module.exports = {
  ZERO_DECIMAL_CURRENCIES,
  isZeroDecimal,
  roundMajor,
  SUPPORTED_CURRENCIES,
  DEFAULT_CURRENCY,
  normalizeCurrency,
  assertSupportedCurrency,
};

