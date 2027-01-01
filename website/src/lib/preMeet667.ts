// 667 (LEO, 17/12/2026) — RENCONTRE GRATUITE avant de réserver, côté site. Contrat : backend/src/services/preMeet667.js ; mêmes
// règles que l'app (frontend/lib/services/pre_meet667.dart). Le serveur est seul juge : un geste n'est montré que si `can` est
// vrai. Jamais d'argent ici. L'heure est TOUJOURS celle du lieu (`tz`). Pur, sans React : testé par scripts/test-meet667.mjs.
import { ApiError } from "./api";
import { clockText663 } from "./clock663";
import { date667, daySpan667 } from "./fmt667";
import { m667 } from "./i18n/meetSite667";
import { w663 } from "./slot663";

export const MEET_KIND_667 = "pre_meet_667";
export type MeetSide667 = "owner" | "provider";
export type MeetAction667 = "accept" | "decline" | "cancel" | "reschedule" | "outcome";
export type MeetOutcome667 = "happened" | "postponed" | "not_happened" | "stop";
export type PreMeet667 = {
  id: string; conversationId: string; status: string; side: MeetSide667 | ""; turn: string; proposedBy: string; providerRole: "sitter" | "walker";
  startAt: string; durationMin: number; tz: string; placeLabel: string; lat: number | null; lng: number | null; note: string;
  /** 23/12 — « home » = chez le propriétaire. `homeAddress` : vide pour le prestataire tant que les deux n'ont pas accepté. */
  placeKind: "" | "home"; homeAddress: string;
  /** 676 — la position du domicile, donnée par le serveur aux mêmes conditions que l'adresse. */
  homeLat: number | null; homeLng: number | null;
  history: { startAt: string; placeLabel: string; by: string }[]; outcome: string; after: boolean; can: Record<MeetAction667, boolean>;
  /** GET /pre-meet667/mine : l'autre personne (prénom, photo, compte, rôle). `outcome` ci-dessus = MA réponse, jamais la sienne. */
  otherName: string; otherPhoto: string; otherId: string; otherRole: string; petName: string;
};
export type MeetContext667 = {
  state: string; applicationId: string; bookingId: string; postId: string; serviceType: string; serviceLocation: string; placeChosen667: boolean; petNames: string[]; petPhoto: string;
  startDay: string; endDay: string; tbd: boolean; price: { amount: number; currency: string } | null;
  /** 676 — demande masquée ou close : le choix serait refusé (409 REQUEST_OFFLINE), on ne le propose plus. */
  offline: boolean;
};
export type MeetConv667 = { side: MeetSide667; canPropose: boolean; tz: string; meet: PreMeet667 | null; context: MeetContext667 | null };

const str = (v: unknown) => (v == null ? "" : String(v).trim());
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : null);

export function parseMeet667(raw: unknown): PreMeet667 | null {
  const r = obj(raw); if (!r) return null;
  const id = str(r.id) || str(r.meetId), startAt = str(r.startAt);
  if (!id || !Number.isFinite(Date.parse(startAt))) return null;
  const can = obj(r.can) || {};
  return {
    id, conversationId: str(r.conversationId), status: str(r.status).toUpperCase(), side: r.side === "owner" || r.side === "provider" ? r.side : "", turn: str(r.turn), proposedBy: str(r.proposedBy),
    providerRole: r.providerRole === "walker" ? "walker" : "sitter", startAt, durationMin: num(r.durationMin) || 30, tz: str(r.tz), placeLabel: str(r.placeLabel), lat: num(r.lat), lng: num(r.lng), note: str(r.note), placeKind: r.placeKind === "home" ? "home" : "", homeAddress: str(r.homeAddress), homeLat: num(r.homeLat676), homeLng: num(r.homeLng676),
    history: (Array.isArray(r.history) ? r.history : []).map((h) => obj(h) || {}).filter((h) => Number.isFinite(Date.parse(str(h.startAt)))).map((h) => ({ startAt: str(h.startAt), placeLabel: str(h.placeLabel), by: str(h.by) })),
    outcome: str(r.outcome), after: r.after === true,
    can: { accept: can.accept === true, decline: can.decline === true, cancel: can.cancel === true, reschedule: can.reschedule === true, outcome: can.outcome === true },
    otherName: str(r.otherName), otherPhoto: str(r.otherPhoto), otherId: str(r.otherId), otherRole: str(r.otherRole), petName: str(r.petName),
  };
}
export function parseMeetConv667(raw: unknown): MeetConv667 | null {
  const r = obj(raw); if (!r || r.enabled !== true) return null;
  const c = obj(r.context), slot = obj(c?.slot), p = obj(c?.price);
  return {
    side: r.side === "owner" ? "owner" : "provider", canPropose: r.canPropose === true, tz: str(r.tz), meet: parseMeet667(r.meet),
    context: c ? {
      state: str(c.state), applicationId: str(c.applicationId), bookingId: str(c.bookingId), postId: str(c.postId), serviceType: str(c.serviceType), serviceLocation: str(c.serviceLocation), placeChosen667: c.placeChosen667 === true,
      petNames: (Array.isArray(c.petNames) ? c.petNames : []).map(str).filter(Boolean), petPhoto: str(c.petPhoto), startDay: str(slot?.startDay), endDay: str(slot?.endDay), tbd: slot?.tbd === true,
      price: p && num(p.amount) ? { amount: Number(p.amount), currency: str(p.currency) } : null, offline: c.requestOffline676 === true || (r.side === "owner" && c.state === "application_waiting_owner" && "nextAction" in c && !str(c.nextAction)),
    } : null,
  };
}

// ── heure du lieu ──
type Wall = { y: number; m: number; d: number; h: number; mi: number };
export function wall667(at: Date, tz?: string): Wall {
  const part = (o: Intl.DateTimeFormatOptions) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { ...o, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(at).map((x) => [x.type, x.value]));
    return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour) % 24, mi: Number(p.minute) };
  };
  try { return part(tz ? { timeZone: tz } : {}); } catch { return part({}); }
}
const two = (n: number) => String(n).padStart(2, "0");
const key = (w: Wall) => `${w.y}-${two(w.m)}-${two(w.d)}`;
/** Le lieu est-il à une AUTRE heure que cet appareil, à cet instant ? */
export function otherZone667(at: Date, tz: string): boolean { if (!tz) return false; const a = wall667(at, tz), b = wall667(at); return key(a) !== key(b) || a.h !== b.h || a.mi !== b.mi; }
/** Jour « AAAA-MM-JJ » au lieu, décalé de `plus` jours. */
export function dayAt667(tz: string, now = new Date(), plus = 0): string { const w = wall667(now, tz); const d = new Date(Date.UTC(w.y, w.m - 1, w.d + plus)); return d.toISOString().slice(0, 10); }
export const slotOf667 = (iso: string, tz: string): { day: string; time: string } => { const w = wall667(new Date(iso), tz); return { day: key(w), time: `${two(w.h)}:${two(w.mi)}` }; };
/** Créneau trop proche (15 minutes) ou passé, au lieu de la rencontre. Le serveur refait le contrôle. */
export function tooSoon667(day: string, time: string, tz: string, now = new Date()): boolean {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day), b = /^(\d{2}):(\d{2})$/.exec(time); if (!a || !b) return true;
  const w = wall667(now, tz);
  return Date.UTC(+a[1], +a[2] - 1, +a[3], +b[1], +b[2]) < Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi) + 15 * 60000;
}
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const meetClock667 = (iso: string | Date, tz: string, lang: string): string => { const w = wall667(new Date(iso), tz); return clockText663(w.h, w.mi, lang); };
/** « Demain à 18 h », « Sat, Dec 19 at 6:00 PM » ; « (heure du lieu) » quand cet appareil est dans un autre fuseau. */
export function meetWhen667(iso: string, tz: string, lang: string, o: { now?: Date; full?: boolean } = {}): string {
  const at = new Date(iso), now = o.now || new Date(), d = key(wall667(at, tz));
  const day = d === dayAt667(tz, now) ? w663(lang, "form663_s_today") : d === dayAt667(tz, now, 1) ? w663(lang, "form663_s_tomorrow") : date667(at, lang, { tz, weekday: true, year: false });
  const s = m667(lang, "at", { d: cap(day), h: meetClock667(at, tz, lang) });
  return o.full !== false && otherZone667(at, tz) ? `${s} (${m667(lang, "place_time")})` : s;
}
/** Dates de la demande : jours choisis, jamais décalés par un fuseau. */
export function contextDates667(c: MeetContext667 | null, lang: string, now: Date = new Date()): string {
  if (!c || c.tbd || !c.startDay) return "";
  return daySpan667(c.startDay, c.endDay || c.startDay, lang, { startDay: c.startDay, endDay: c.endDay || c.startDay, now });
}

// ── états ──
const OPEN = new Set(["PENDING", "RESCHEDULE_PROPOSED"]);
export const isOpen667 = (m: PreMeet667) => OPEN.has(m.status);
export const myTurn667 = (m: PreMeet667) => isOpen667(m) && !!m.turn && m.turn === m.side;
/** J'ai répondu « reportée », « pas eu lieu » ou « je ne continue pas » : finie pour moi, même si l'autre n'a encore rien dit. */
export const saidNo667 = (m: PreMeet667) => ["postponed", "not_happened", "stop"].includes(m.outcome);
/** Terminée sans suite : refusée, annulée, expirée, ou ma réponse l'a close. */
export const isClosed667 = (m: PreMeet667) => (!isOpen667(m) && m.status !== "ACCEPTED" && m.status !== "COMPLETED") || saidNo667(m);
/** L'heure est passée et je n'ai pas dit non (ou, propriétaire, j'ai dit « elle a eu lieu » : la carte reste, pour réserver). */
export const isFollowUp667 = (m: PreMeet667) => !saidNo667(m) && (m.status === "ACCEPTED" ? m.after : m.status === "COMPLETED" && m.side === "owner" && m.outcome === "happened");
export function closedText667(m: PreMeet667, lang: string): string {
  // NO_SHOW sans réponse de ma part vient de l'AUTRE : elle n'est jamais annoncée, la rencontre est « terminée ».
  const k = m.outcome === "postponed" ? "st_postponed" : m.outcome === "not_happened" ? "st_not_happened" : ({ DECLINED: "st_declined", CANCELLED: "st_cancelled", EXPIRED: "st_expired" } as Record<string, string>)[m.status] || "st_done";
  return m667(lang, k);
}
export function statusText667(m: PreMeet667, lang: string, name: string): string {
  if (isOpen667(m)) return m667(lang, myTurn667(m) ? (m.status === "RESCHEDULE_PROPOSED" ? "st_new_slot" : "st_invite") : "st_waiting", { name });
  return m.status === "ACCEPTED" && !m.after ? m667(lang, "st_confirmed") : "";
}
/** « Faites connaissance avant de réserver » : avant paiement, aucune rencontre dans ce fil, demande encore à venir. */
export function showInvite667(c: MeetConv667 | null, now = new Date()): boolean {
  if (!c || !c.canPropose || c.meet) return false;
  const x = c.context; if (!x) return true;
  if (["application_not_chosen", "booking_closed", "booking_paid", "booking_done"].includes(x.state)) return false;
  const end = x.endDay || x.startDay;
  return !end || end >= dayAt667(c.tz, now);
}
/** « Réserver directement » : l'écran QUI EXISTE pour ce fil (la rencontre n'est jamais obligatoire). null = rien à réserver. */
export function bookHref667(c: MeetConv667 | null, peer: { id: string; role: string }): string | null {
  if (!c || c.side !== "owner") return null;
  const x = c.context, q = encodeURIComponent;
  const direct = peer.id && (peer.role === "sitter" || peer.role === "walker") ? `/book/${peer.role}/${q(peer.id)}` : null;
  if (!x) return direct;
  if (x.offline && !x.bookingId) return null;
  switch (x.state) {
    case "booking_waiting_payment": return x.bookingId ? `/pay?bookingId=${q(x.bookingId)}` : null;
    case "application_waiting_owner": case "offer_waiting_provider": return x.applicationId ? `/application/${q(x.applicationId)}` : null;
    case "booking_waiting_provider": case "booking_paid": return null; // déjà demandé, ou déjà payé
    default: return direct;
  }
}
/** Mes rencontres pour CE profil : le serveur rend celles des trois profils de la même personne. */
export const forRole667 = (all: PreMeet667[], role: string) => all.filter((m) => (role === "sitter" || role === "walker" ? m.side === "provider" && m.providerRole === role : m.side === "owner"));
/** Une seule carte sur le tableau de bord : 1. on attend MA réponse ; 2. passée, rien dit ; 3. la prochaine ; 4. celle qui attend l'autre. */
export function pickMeet667(all: PreMeet667[]): PreMeet667 | null {
  const l = [...all].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  for (const t of [myTurn667, (m: PreMeet667) => m.after && m.can.outcome, (m: PreMeet667) => m.status === "ACCEPTED" && !m.after, isOpen667]) { const f = l.find(t); if (f) return f; }
  return null;
}

// ── refus du serveur : une phrase claire, jamais son anglais ──
const ERR: Record<string, string> = {
  MEET_DATE_INVALID: "err_date", MEET_DATE_PAST: "err_past", MEET_DATE_FAR: "err_far", MEET_PLACE_REQUIRED: "err_place", MEET_ADDRESS_REQUIRED: "err_address", MEET_BLOCKED: "err_blocked", MEET_ALREADY_BOOKED: "err_booked", MEET_ALREADY_ACTIVE: "err_active",
  MEET_EXPIRED: "err_expired", MEET_NOT_ALLOWED: "err_changed", MEET_CHANGED: "err_changed", MEET_BAD_ACTION: "err_changed", MEET_NOT_AVAILABLE: "err_unavailable", MEET_FORBIDDEN: "err_unavailable", MEET_NOT_FOUND: "err_unavailable", MEET_NO_CONVERSATION: "err_unavailable", PRE_MEET_OFF: "err_unavailable",
};
export function meetErr667(e: unknown, lang: string): string {
  const code = e instanceof ApiError && e.details && typeof e.details === "object" ? str((e.details as Record<string, unknown>).code) : "";
  if (e instanceof ApiError && e.status === 0) return e.message;
  return m667(lang, ERR[code] || "err_generic");
}
/** Lieu sur une carte (point choisi) ou recherche du nom : rien d'autre n'est envoyé. « Chez moi » : le domicile (676 : sa
 *  position exacte quand le serveur la donne, sinon son adresse), jamais le libellé « Chez Max ». */
export const routeHref667 = (m: PreMeet667): string => {
  const [lat, lng] = m.placeKind === "home" && m.homeLat != null && m.homeLng != null ? [m.homeLat, m.homeLng] : [m.lat, m.lng];
  return `https://www.google.com/maps/dir/?api=1&destination=${lat != null && lng != null ? `${lat},${lng}` : encodeURIComponent(m.homeAddress || m.placeLabel)}`;
};
