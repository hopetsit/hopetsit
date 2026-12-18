// 667 (décision de Daniel, 17/12/2026) — SUPPLÉMENT « ANIMAL EN PLUS » d'une réservation DIRECTE : une fois par animal au-delà du
// premier, pour toute la réservation, jamais par jour. Le SERVEUR compte (`extraPets { count, rate, total }`, avant frais de
// service) et donne le total ; le site écrit les lignes, il n'additionne rien. Absent, nul ou incohérent = aucune ligne.
// Pur, testé par scripts/test-animaux667.mjs. Mots de l'app (xpet667_*) : lib/i18n/xpet667.ts.
import { XPET667 } from "./i18n/xpet667";

export function x667(lang: string | null | undefined, key: "xpet_line" | "xpet_service" | "xpet_once" | "xpet_per" | "l_fee" | "l_total", n?: number): string {
  const l = String(lang || "").toLowerCase().slice(0, 2) as keyof typeof XPET667;
  return (XPET667[l] || XPET667.fr)[key].replace("{n}", String(n ?? ""));
}
export type Extra667 = { count: number; rate: number; total: number };
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function extraOf667(v: unknown): Extra667 | null {
  const x = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  const count = num(x?.count) ?? 0, total = num(x?.total) ?? 0;
  return count >= 1 && total > 0 ? { count: Math.round(count), rate: num(x?.rate) ?? 0, total } : null;
}

export type PriceRow667 = { key: "service" | "extra" | "fee"; amount: number };
/** Les lignes du récapitulatif : service, supplément, frais (propriétaire). Elles ne sont détaillées que si elles retombent
 *  EXACTEMENT sur le montant du serveur (`sum` = ce que paie le propriétaire, ou ce que touche le gardien) ; sinon, le supplément seul. */
export function priceRows667(p: { base?: number | null; fee?: number | null; sum?: number | null; extra: Extra667 | null; isOwner: boolean }): PriceRow667[] {
  if (!p.extra) return [];
  const extra: PriceRow667 = { key: "extra", amount: p.extra.total };
  const base = num(p.base), fee = p.isOwner ? num(p.fee) : 0, sum = num(p.sum);
  if (base == null || base <= 0 || fee == null || sum == null || Math.abs(base + extra.amount + fee - sum) > 0.011) return [extra];
  return [{ key: "service", amount: base }, extra, ...(fee > 0 ? [{ key: "fee" as const, amount: fee }] : [])];
}
