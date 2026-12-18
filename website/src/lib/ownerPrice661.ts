// 661 (prompt de Daniel du 09/12/2026, §5) — LE PROPRIÉTAIRE FIXE LE PRIX DE SA DEMANDE, aussi sur le site.
// Jumeau EXACT de l'app (frontend/lib/utils/owner_price661.dart) et du serveur (utils/ownerPrice661.js →
// calculatePricingBreakdown) : frais = prix × 20 %, total = prix + frais, arrondi au centime (à l'unité pour le won
// et le yen). Un prestataire « Top » est à 15 % : le total réel est alors un peu plus bas, jamais plus haut.
// Module SANS import (testé tel quel par scripts/test-ownerPrice661.mjs).

export const OWNER_FEE_RATE_661 = 0.2;
const ZERO_DECIMAL_661 = new Set(["KRW", "JPY"]);

export type OwnerPrice661 = { price: number; fee: number; total: number; currency: string };

export function round661(v: number, currency: string): number {
  if (ZERO_DECIMAL_661.has(String(currency || "").toUpperCase())) return Math.round(v);
  return Math.round(v * 100 + 1e-9) / 100;
}

/** « 12,5 » / « 12.50 » / « 1 200 » → nombre ; vide ou illisible → null. */
export function parseAmount661(raw: string | number | null | undefined): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const s = String(raw ?? "").replace(/\s/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Prix de la prestation · frais de service · total à payer ; null si le prix est vide ou ≤ 0. */
export function ownerPrice661(price: number | null | undefined, currency: string): OwnerPrice661 | null {
  if (price == null || !Number.isFinite(price) || !(price > 0)) return null;
  const cur = String(currency || "EUR").toUpperCase();
  const p = round661(price, cur);
  if (!(p > 0)) return null;
  const fee = round661(p * OWNER_FEE_RATE_661, cur);
  return { price: p, fee, total: round661(p + fee, cur), currency: cur };
}

/** Champs à ENVOYER à la publication : rien sans montant (tout reste comme avant), sinon le montant
 *  (arrondi comme ci-dessus) + `ownerPriceFixed: true`. Le serveur ne pose le marqueur que si son
 *  interrupteur OWNER_PRICE_661 est allumé : l'affichage d'après lit TOUJOURS sa réponse. */
export function fixedPriceFields661(raw: string | number | null | undefined, currency: string): { budget?: number; ownerPriceFixed?: true } {
  const op = ownerPrice661(parseAmount661(raw), currency);
  return op ? { budget: op.price, ownerPriceFixed: true } : {};
}

/** Montant affiché : « 20 € », « 12,50 € », « $20.00 », « ₩20,000 ». */
export function money661(v: number, currency: string, lang: string): string {
  const cur = String(currency || "EUR").toUpperCase();
  const zero = ZERO_DECIMAL_661.has(cur);
  const whole = Math.abs(v - Math.round(v)) < 0.005;
  try {
    // 667 — anglais américain : « $20.00 », comme partout sur le site (lib/fmt667) et dans l'app.
    const us = String(lang || "").slice(0, 2).toLowerCase() === "en";
    return new Intl.NumberFormat(us ? "en-US" : lang || "fr", { style: "currency", currency: cur, minimumFractionDigits: zero || (whole && !us) ? 0 : 2, maximumFractionDigits: zero ? 0 : 2 }).format(v);
  } catch {
    return `${v} ${cur}`;
  }
}
