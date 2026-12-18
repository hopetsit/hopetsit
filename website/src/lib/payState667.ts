// 667 (LEO, 17/12/2026) — LES NOUVEAUX REFUS DU SERVEUR DE PAIEMENT, à un seul endroit (mêmes règles que l'app,
// frontend/lib/utils/pay_state667.dart). Règle de Daniel : « jamais deux débits, jamais "payée" sans paiement ».
// Pur, sans React : testé par scripts/test-pay667.mjs.
import { ApiError } from "./api";

/** `already` : carte DÉJÀ débitée → on confirme ce paiement · `processing` : la banque répond → on relit l'état ·
 *  `unknown` : ancien paiement illisible → réessayer · `busy` : double appui → attendre · `other` : parcours d'avant. */
export type PayRefusal667 = "already" | "processing" | "unknown" | "busy" | "other";
const detailsOf = (e: unknown): Record<string, unknown> => (e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as Record<string, unknown>) : {});
export const payCode667 = (e: unknown): string => String(detailsOf(e).code || "").trim().toUpperCase();
/** L'intention concernée, rendue par le serveur avec le refus. */
export const payIntentOf667 = (e: unknown): string => String(detailsOf(e).paymentIntentId || "").trim();
export function payRefusal667(e: unknown): PayRefusal667 {
  switch (payCode667(e)) {
    case "PAYMENT_ALREADY_SUCCEEDED": return "already";
    case "PAYMENT_PROCESSING": case "PAYMENT_IN_PROGRESS": return "processing";
    case "PAYMENT_STATUS_UNKNOWN": return "unknown";
    case "ACTION_BUSY": return "busy";
    default: return "other";
  }
}

/** GET /bookings/:id/payment-status, lu en un mot. `settling` = l'argent est pris, la réservation va passer « payée ». */
export type PayStatus667 = "paid" | "settling" | "processing" | "retry" | "gone" | "unknown";
const OPEN = new Set(["REQUIRES_PAYMENT_METHOD", "REQUIRES_CONFIRMATION", "REQUIRES_CUSTOMER_ACTION"]);
const PROCESSING = new Set(["PENDING", "PENDING_REVIEW", "PROCESSING", "REQUIRES_CAPTURE"]);
const DEAD = new Set(["CANCELLED", "CANCELED", "EXPIRED", "FAILED"]);
export function readPayStatus667(raw: unknown): PayStatus667 {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (d.paid === true) return "paid";
  if (d.settling === true) return "settling";
  const st = String(d.paymentIntentStatus || "").trim().toUpperCase();
  if (PROCESSING.has(st)) return "processing";
  // Une réservation annulée, refusée, remboursée ou expirée ne se paie plus.
  if (/^(cancelled|canceled|rejected|refunded|expired)$/i.test(String(d.status || ""))) return "gone";
  if (OPEN.has(st) || DEAD.has(st)) return "retry";
  // Aucune intention = rien n'est en cours ; une intention illisible = on ne sait pas, on ne repaie pas.
  if (!st) return d.paymentIntentId ? "unknown" : "retry";
  return "unknown";
}

/** Double appui : le serveur traite les appels l'un après l'autre et rend au 2e le résultat du 1er. On attend, deux essais de plus. */
export const busyWait667 = { ms: 2500 };
export async function whileBusy667<T>(run: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 2; i += 1) {
    try { return await run(); } catch (e) {
      if (payRefusal667(e) !== "busy") throw e;
      await new Promise((r) => setTimeout(r, busyWait667.ms));
    }
  }
  return run();
}

/** Après PATCH /posts/:id : le candidat DÉJÀ choisi a-t-il suivi, des accords de prix sont-ils tombés ? */
export type DatesResult667 = { chosen: { applicationId: string; bookingId: string; before: number | null; after: number | null; released: boolean; updated: boolean } | null; deals: number; rule: string; pets?: number | null; petsOnly?: boolean };
export function readDatesResult667(raw: unknown): DatesResult667 {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const c = d.chosenRepriced667 && typeof d.chosenRepriced667 === "object" ? (d.chosenRepriced667 as Record<string, unknown>) : null;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
  return {
    chosen: c ? { applicationId: String(c.applicationId || ""), bookingId: String(c.bookingId || ""), before: n(c.before), after: n(c.after), released: c.released === true, updated: c.updated === true } : null,
    deals: Math.max(0, Math.round(Number(d.negotiationsCancelled667) || 0)),
    // Demande d'avant « 2 jours partout » : le nouveau compte de jours, phrase du serveur dans la langue du propriétaire.
    rule: String((d.dayRuleChanged667 as { message?: string } | undefined)?.message || "").trim(),
  };
}
