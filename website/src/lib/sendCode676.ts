// 676 (LEO, 01/01/2027) — « Envoyer mon code à Paul » : même garde que l'app (send_code672.dart) et que le serveur
// (handoverCodeSend672.stepOf). Jamais avant le paiement, jamais une fois l'animal rendu. Pur.
type B = { status?: string; paymentStatus?: string; confirmationStatus?: string | null; handoverCode?: string | null; handover?: { pickupProviderAt?: string | null; returnProviderAt?: string | null } | null };
const low = (v: unknown) => String(v || "").toLowerCase();
/** L'étape où le code sert : la remise, le retour, ou rien. */
export function codeStep676(b: B | null | undefined): "" | "pickup" | "return" {
  if (!b || !/^\d{4}$/.test(String(b.handoverCode || "").trim())) return "";
  if (low(b.paymentStatus) !== "paid" || ["cancelled", "refunded", "rejected", "expired"].includes(low(b.status))) return "";
  const cs = low(b.confirmationStatus);
  if (["confirmed", "disputed", "awaiting_confirmation"].includes(cs)) return "";
  const h = b.handover || {};
  if (!h.pickupProviderAt && cs !== "in_progress") return "pickup";
  return h.pickupProviderAt && !h.returnProviderAt && cs === "in_progress" ? "return" : "";
}
/** La carte « code de remise » d'une conversation. null = ce n'en est pas une. */
export function codeCard676(m: { type?: string; metadata?: Record<string, unknown> | null }): { code: string; step: "pickup" | "return"; status: string; pet: string; provider: string; bookingId: string } | null {
  if (m.type !== "handover_code") return null;
  const d = m.metadata || {}, s = (v: unknown) => String(v ?? "").trim();
  return { code: /^\d{4}$/.test(s(d.code)) ? s(d.code) : "", step: d.step === "return" ? "return" : "pickup", status: s(d.status) || "active", pet: s(d.petName), provider: s(d.providerName), bookingId: s(d.bookingId) };
}
/** « Valider » sur la carte : le code suit jusqu'au dossier, dans cet onglet seulement (jamais dans l'adresse), et s'efface une fois lu. */
export const keepCode676 = (bookingId: string, code: string): void => { try { if (/^\d{4}$/.test(code)) window.sessionStorage.setItem(`hps_code_676:${bookingId}`, code); } catch { /* saisie à la main */ } };
export function takeCode676(bookingId: string): string {
  try { const k = `hps_code_676:${bookingId}`, v = window.sessionStorage.getItem(k) || ""; window.sessionStorage.removeItem(k); return /^\d{4}$/.test(v) ? v : ""; } catch { return ""; }
}
