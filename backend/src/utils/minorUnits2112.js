'use strict';

/**
 * 21/12/2026 (FLO, refonte admin V4, 02-FINANCES.md) — MONTANTS EN UNITÉS MINEURES ENTIÈRES.
 *
 * Toute règle d'argent V4 (plafond société, retraits, rapprochement) calcule en entiers : centimes pour l'euro et le
 * dollar, unités pour le won et le yen. Jamais de flottant dans une comparaison de plafond.
 *
 *   toMinor(12.34, 'EUR')  → 1234
 *   toMinor(12.345, 'EUR') → null   (plus de décimales que la devise n'en a : refusé, jamais arrondi en silence)
 *   toMinor(1500, 'JPY')   → 1500
 *   fromMinor(1234, 'EUR') → 12.34
 *
 * Module PUR.
 */

// Devises sans centimes (Airwallex refuse une décimale) et devises à 3 décimales.
const ZERO = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX', 'XAF', 'XOF', 'PYG', 'RWF']);
const THREE = new Set(['BHD', 'KWD', 'OMR', 'JOD', 'TND']);

const cur = (c) => String(c == null ? '' : c).trim().toUpperCase();
const isCurrency = (c) => /^[A-Z]{3}$/.test(cur(c));
const decimalsOf = (c) => (ZERO.has(cur(c)) ? 0 : THREE.has(cur(c)) ? 3 : 2);
const factorOf = (c) => 10 ** decimalsOf(c);

/**
 * Montant (unités majeures, nombre ou texte) → entier en unités mineures, ou null si invalide
 * (non fini, trop de décimales pour la devise, hors des entiers sûrs). Le signe est conservé.
 */
function toMinor(amount, currency) {
  if (amount === null || amount === undefined || amount === '') return null;
  const n = typeof amount === 'string' ? Number(amount.replace(',', '.')) : Number(amount);
  if (!Number.isFinite(n)) return null;
  const f = factorOf(currency);
  const scaled = n * f;
  const rounded = Math.round(scaled);
  // Tolérance du flottant (0,1 + 0,2) mais refus d'une vraie sous-unité (12,345 €).
  if (Math.abs(scaled - rounded) > 1e-6 * Math.max(1, Math.abs(scaled))) return null;
  if (!Number.isSafeInteger(rounded)) return null;
  return rounded === 0 ? 0 : rounded; // jamais -0
}

/** Montant stocké en base (flottant historique, ex. 34.12) → unités mineures, arrondi au plus proche (lecture). */
function storedToMinor(amount, currency) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  const v = Math.round(n * factorOf(currency));
  return v === 0 ? 0 : v;
}

function fromMinor(minor, currency) {
  const n = Number(minor);
  if (!Number.isFinite(n)) return null;
  const d = decimalsOf(currency);
  return Number((n / 10 ** d).toFixed(d));
}

const isMinorInt = (v) => Number.isSafeInteger(v);

module.exports = { toMinor, storedToMinor, fromMinor, decimalsOf, factorOf, isCurrency, isMinorInt, normCurrency: cur };
