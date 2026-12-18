// 667 (LEO, 17/12/2026 — cas réel : Nina, Paris : elle a écrit « du 10 au 24 mars » à quatre gardiens, sa demande disait
// « 27 mars ») — CHANGER SES DATES : ancien et nouveau prix de chaque candidat AVANT d'enregistrer.
//   · le calcul est celui du SERVEUR (POST /pricing/estimate, le même moteur que la candidature) : rien n'est inventé ici ;
//   · règle de Daniel (16/12) : le tarif ANNONCÉ dans la candidature reste, même si le gardien a changé son tarif depuis ;
//   · prix fixé par le propriétaire : il ne dépend pas des dates ; prix négocié : annulé par un changement de dates ;
//   · un prix qu'on ne sait pas calculer au centime est marqué `exact: false` (« environ »), jamais présenté comme sûr.
import { applicationId, applicationProvider, estimateCandidate667, type ApplicationItem, type RequestPost } from "./api";
import { ownerPays0512 } from "./providerRates";
import { pickCurrency667 } from "./fmt667";
import { dayOnlyDatesToSend663, localDay663, walkDatesToSend663 } from "./slot663";

export type DatesPayload667 = { dateMode: "exact" | "approx"; startDate: string; endDate: string; dayOnly: boolean; startDay: string; endDay: string };
const svcOf = (p: RequestPost) => String((p.serviceTypes || [])[0] || "");
export const isWalk667 = (p: RequestPost) => (p.serviceTypes || []).length > 0 && (p.serviceTypes || []).every((s) => s === "dog_walking");

/** Jours de la demande : ceux du serveur, sinon le jour UTC d'une date « jour seul », sinon le jour local. */
export function postDays667(p: RequestPost): { start: string; end: string } {
  const one = (day: unknown, iso?: string | null) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(day || ""))) return String(day);
    if (!iso) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return "";
    return p.dayOnly === false || !/T00:00:00/.test(iso) ? localDay663(d) : iso.slice(0, 10);
  };
  const start = one(p.startDay, p.startDate), end = one(p.endDay, p.endDate);
  return { start, end: end && end >= start ? end : start };
}
const hm = (iso?: string | null) => { const d = iso ? new Date(iso) : null; return d && Number.isFinite(d.getTime()) ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : ""; };
/** Heure de départ d'une promenade, à l'heure du propriétaire ; '' si la demande n'en a pas. */
export function postTime667(p: RequestPost): string {
  if (/^\d{2}:\d{2}$/.test(String(p.timeFrom || ""))) return String(p.timeFrom);
  return p.dayOnly === true || !p.startDate || /T00:00:00/.test(p.startDate) ? "" : hm(p.startDate);
}

/** Ce qui part au serveur, sous la même forme qu'à la publication (jours locaux compris). null = dates impossibles. */
export function datesPayload667(p: RequestPost, o: { mode: "exact" | "approx"; start: string; end: string; time: string }): DatesPayload667 | null {
  if (isWalk667(p)) {
    const at = /^\d{4}-\d{2}-\d{2}$/.test(o.start) && /^\d{2}:\d{2}$/.test(o.time) ? new Date(`${o.start}T${o.time}:00`) : null;
    const w = walkDatesToSend663(at && Number.isFinite(at.getTime()) ? at : null, Math.max(15, Number(p.walkDurationMinutes) || 60));
    return w ? { dateMode: "exact", startDate: w.startDate, endDate: w.endDate, dayOnly: false, startDay: w.startDay, endDay: w.endDay } : null;
  }
  // Garde publiée avec de vraies heures : elle les garde, seuls les jours changent.
  const a = p.dayOnly === false ? hm(p.startDate) : "", b = p.dayOnly === false ? hm(p.endDate) : "";
  if (a && b && o.start && o.end) {
    const s = new Date(`${o.start}T${a}:00`), e = new Date(`${o.end}T${b}:00`);
    if (e.getTime() > s.getTime()) return { dateMode: o.mode, startDate: s.toISOString(), endDate: e.toISOString(), dayOnly: false, startDay: o.start, endDay: o.end };
  }
  const d = dayOnlyDatesToSend663(o.start, o.end);
  return d ? { dateMode: o.mode, ...d } : null;
}
/** Mêmes jours, même heure : rien à enregistrer. */
export function sameDates667(p: RequestPost, d: DatesPayload667): boolean {
  const c = postDays667(p);
  if (c.start !== d.startDay || c.end !== d.endDay) return false;
  return !isWalk667(p) || postTime667(p) === hm(d.startDate);
}

export type PriceMove667 = { id: string; before: number | null; after: number | null; currency: string; exact: boolean };
type Pricing = NonNullable<ApplicationItem["pricing"]> & { addOnsTotal?: number | null; commissionRate?: number | null };
const ok = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
/** Réservation déjà payée : plus rien ne bouge. */
const isPaid = (a: ApplicationItem): boolean => { const b = (a as { booking?: { paymentStatus?: string; status?: string } | null }).booking; return !!b && (b.paymentStatus === "paid" || b.status === "paid" || b.status === "completed"); };
export const totalBefore667 = (a: ApplicationItem): number | null => (a.pricing?.stale || a.pricing?.priceToConfirm || a.pricing?.indicative ? null : ok(a.pricing?.totalPrice));

/** Nouveau prix d'UN candidat avec les dates `d` (moteur du serveur). `after: null` = « prix à confirmer ». */
export async function previewOne667(post: RequestPost, a: ApplicationItem, d: DatesPayload667): Promise<PriceMove667> {
  const p = (a.pricing || {}) as Pricing;
  const before = totalBefore667(a);
  const currency = pickCurrency667(p.currency, post.budgetCurrency, post.currency);
  const id = applicationId(a);
  const out = (after: number | null, exact = true): PriceMove667 => ({ id, before, after, currency, exact });
  // Le propriétaire a fixé le prix de sa demande : il reste le même (un prix négocié, lui, est annulé).
  if (post.ownerPriceFixed === true && Number(post.budget) > 0) return out(ownerPays0512(Number(post.budget), Number(p.commissionRate) === 0.15));
  const { role, who } = applicationProvider(a);
  const providerId = String(who?.id || who?._id || "");
  if (!providerId || (role !== "sitter" && role !== "walker")) return out(null);
  const serviceType = svcOf(post) || String(a.serviceType || "");
  const draft = {
    serviceTypes: [serviceType], dateMode: d.dateMode, startDate: d.startDate, endDate: d.endDate, startDay: d.startDay, endDay: d.endDay, dayOnly: d.dayOnly,
    visitsPerDay: post.visitsPerDay ?? null, houseSittingVenue: post.houseSittingVenue || null, serviceLocation: post.serviceLocation || null, walkDurationMinutes: post.walkDurationMinutes ?? null,
    ...(post.location ? { location: post.location } : {}), // l'heure du LIEU : un changement d'heure ne fait jamais un jour de plus
  };
  const addOns = ok(p.addOnsTotal) || 0;
  const now = await estimateCandidate667(draft, { serviceType, currency, providerRole: role, providerId });
  if (!now || now.ownerTotal == null || !(now.ownerTotal > 0)) return out(null);
  const rate = ok(p.appliedRate);
  const kept = rate == null || p.negotiated2211 === true || p.stale === true || Math.abs(rate - now.unitRate) < 0.011;
  if (kept) return out(addOns ? ownerPays0512((now.unitTotal || 0) + addOns, now.commissionRate === 0.15) : now.ownerTotal);
  // Le gardien a changé son tarif depuis : le tarif ANNONCÉ reste (Daniel, 16/12).
  // Le serveur reçoit aussi le gardien : son tarif semaine et son taux de frais (15 % pour un Top) sont appliqués par lui.
  const held = await estimateCandidate667(draft, { serviceType, currency, rate, unit: p.unit || undefined, providerRole: role, providerId });
  if (!held || held.unitTotal == null || !(held.unitTotal > 0) || held.ownerTotal == null) return out(null);
  return out(addOns ? ownerPays0512(held.unitTotal + addOns, held.commissionRate === 0.15) : held.ownerTotal);
}
export const previewDates667 = (post: RequestPost, apps: ApplicationItem[], d: DatesPayload667) => Promise.all(apps.filter((a) => a.status === "pending" || (a.status === "accepted" && !isPaid(a))).map((a) => previewOne667(post, a, d).catch(() => null))).then((l) => l.filter((x): x is PriceMove667 => !!x));
