// 05/12/2026 (LEO, audit premium #18) — côté gardien / promeneur, la proposition de prix EN ATTENTE d'une de ses
// candidatures (GET /applications/my renvoie le bloc brut `priceOffer2211.offers`). Même lecture que l'app
// (frontend/lib/utils/ux651.dart, PendingOffer651) : dernière proposition `pending` non échue, sinon null.

export type PendingOffer0512 = { amount: number; currency: string; expiresAt: string | null; net: number };

/** Ce que le prestataire toucherait : total proposé ÷ (1 + taux de commission), comme le serveur
 *  (priceOffer2211.negotiatedPricing) et l'app. Taux absent ou hors bornes → 20 %. */
export function netFor0512(amount: number, commissionRate?: number | null): number {
  const r = typeof commissionRate === "number" && commissionRate >= 0 && commissionRate <= 1 ? commissionRate : 0.2;
  return Math.round((amount / (1 + r)) * 100) / 100;
}

export function pendingOffer0512(app: unknown, now: number = Date.now()): PendingOffer0512 | null {
  const a = app && typeof app === "object" ? (app as Record<string, unknown>) : null;
  // 663 (lot PRIX) — la proposition peut aussi arriver APRÈS le choix (candidature « accepted », pas encore payée) :
  // le prestataire doit pouvoir y répondre ici aussi. Le serveur refuse de toute façon si c'est déjà payé.
  const st = String(a?.status || "").toLowerCase();
  if (!a || (st !== "pending" && st !== "accepted")) return null;
  const block = a.priceOffer2211 && typeof a.priceOffer2211 === "object" ? (a.priceOffer2211 as { offers?: unknown }) : null;
  const offers = Array.isArray(block?.offers) ? (block!.offers as unknown[]) : [];
  const pricing = a.pricing && typeof a.pricing === "object" ? (a.pricing as Record<string, unknown>) : {};
  for (let i = offers.length - 1; i >= 0; i -= 1) {
    const o = offers[i] && typeof offers[i] === "object" ? (offers[i] as Record<string, unknown>) : null;
    if (!o || String(o.status || "").toLowerCase() !== "pending") continue;
    const exp = o.expiresAt ? new Date(String(o.expiresAt)) : null;
    if (exp && Number.isFinite(exp.getTime()) && exp.getTime() <= now) return null; // échue
    const amount = Number(o.amount);
    if (!Number.isFinite(amount) || !(amount > 0)) return null;
    const currency = String(o.currency || pricing.currency || "EUR").toUpperCase();
    const rate = Number(pricing.commissionRate);
    return { amount, currency, expiresAt: exp && Number.isFinite(exp.getTime()) ? exp.toISOString() : null, net: netFor0512(amount, Number.isFinite(rate) ? rate : null) };
  }
  return null;
}
