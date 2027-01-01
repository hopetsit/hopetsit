// 676 (LEO, 01/01/2027) — « Tu cherches toujours ? » et « Remettre en ligne », mêmes règles que l'app (post_state676.dart). Pur.
type P = { status?: string; hidden?: boolean; appPending2712?: boolean; reservedBy?: unknown; silentAsked2712At?: string | null; silentMasked2712At?: string | null; startDate?: string; endDate?: string };
const reserved = (r: unknown) => !!r && (typeof r !== "object" || !!(r as { bookingId?: unknown }).bookingId);
const past = (p: P, now: Date) => { const t = Date.parse(String(p.endDate || p.startDate || "")); return Number.isFinite(t) && t < now.getTime() - 86400000; };
/** "asked" = la question ; "paused" = retirée des listes faute de réponse ; "" = rien à montrer (close, masquée, réservée, dates passées). */
export function postState676(p: P, now = new Date()): "" | "asked" | "paused" {
  if (p.status === "closed" || p.hidden === true || reserved(p.reservedBy) || past(p, now)) return "";
  return p.silentMasked2712At ? "paused" : p.silentAsked2712At ? "asked" : "";
}
/** Réponse du serveur → la phrase à montrer. */
export const stillKey676 = (yes: boolean, ok: boolean, why: string): string => (why === "booked" ? "still676_booked" : !ok ? "still676_gone" : yes ? "still676_yes_done" : "still676_no_done");
