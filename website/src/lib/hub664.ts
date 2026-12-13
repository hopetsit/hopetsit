// 664 (LEO, 13/12/2026 — cahier de Daniel, §4) — LOGIQUE PURE de « Réservations » sur le site : les mêmes 3 vues que
// l'app (Rendez-vous, Demandes, Historique), ce qui exige une action du PROFIL ACTIF, et le jour « Aujourd'hui /
// Demain » dans le fuseau du LIEU de la prestation.
//
// Référence : frontend/lib/views/booking/widgets/booking_hub0812.dart (mêmes statuts lus, mêmes seuils). Aucune règle
// métier inventée ici : on ne fait que lire ce que le serveur renvoie (GET /bookings/my, /applications/my, /posts/my).
// Testé par scripts/test-hub664.mjs.
import type { ApplicationItem, AuthRole, Booking, RequestPost } from "./api";

export type HubView664 = "rdv" | "asks" | "history";

export type HubSituation664 =
  // réservation
  | "requestPending" | "toPay" | "paymentFailed"
  | "confirmed" | "handoverDue" | "pickupToConfirm" | "inProgress" | "returnToConfirm" | "disputed"
  | "done" | "paidPast" | "cancelled" | "rejected" | "refunded" | "refundPending" | "expired"
  // demande / candidature sans réservation
  | "chooseCandidate" | "waitCandidates" | "offerWaiting" | "offerToAnswer" | "appSent" | "appOtherChosen"
  | "appRejected" | "appCancelled" | "askExpired";

/** Le code de remise est accepté 2 h avant l'heure prévue (kHub0812HandoverWindow, EARLY_START_TOLERANCE_MS). */
export const HANDOVER_WINDOW_MS_664 = 2 * 3600_000;
/** Le retour devient l'action du prestataire 30 min avant la fin prévue (kHub0812ReturnWindow). */
export const RETURN_WINDOW_MS_664 = 30 * 60_000;

/** Même délai que l'app (kHub664StaleDays, kHub664UndatedDays). */
const STALE_DAYS_664 = 3;
const UNDATED_DAYS_664 = 30;

const low = (s: unknown) => String(s ?? "").trim().toLowerCase();
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const dayOf = (s: unknown): string => { const d = String(s ?? "").trim().slice(0, 10); return DAY_RE.test(d) ? d : ""; };
const dateOf = (s: unknown): Date | null => {
  if (!s) return null;
  const d = new Date(s as string);
  return Number.isNaN(d.getTime()) ? null : d;
};
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** « 14:00 », « 9h », « 10:00 - 12:00 » → [14, 0]… ; null sans heure (« All Day »). */
export function slotHour664(slot: unknown): [number, number] | null {
  const m = /^(\d{1,2})(?:[:h](\d{2})?)?(?!\d)\s*(am|pm)?/i.exec(String(slot ?? "").trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  const ap = low(m[3]);
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return h <= 23 && min <= 59 ? [h, min] : null;
}

/** Rendez-vous « Toute la journée » : le serveur le dit (`dayOnly661`), sinon `dayOnly` sans heure dans le créneau. */
export function isDayOnly664(b: Booking): boolean {
  if (typeof b.dayOnly661 === "boolean") return b.dayOnly661;
  return b.dayOnly === true && !slotHour664(b.timeSlot);
}

const startRaw = (b: Booking) => b.startDate || b.serviceDate || b.date || null;

/** Jours du calendrier (au lieu du service) : `serviceDay` / `endDay`, sinon le jour UTC des dates (minuit UTC = le jour choisi). */
export function bookingDays664(b: Booking): { start: string; end: string } {
  const s = dateOf(startRaw(b));
  const e = dateOf(b.endDate);
  const start = dayOf(b.serviceDay) || (s ? isoDay(s) : "");
  let end = dayOf(b.endDay) || (e ? isoDay(e) : "") || start;
  if (start && end < start) end = start;
  return { start, end };
}

function tzOffsetMin(tz: string, at: Date): number | null {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    }).formatToParts(at).map((x) => [x.type, x.value])) as Record<string, string>;
    return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
  } catch { return null; }
}

/**
 * Décalage (minutes) entre l'heure UTC et l'heure du LIEU de la prestation.
 *  1. `timeZone661` si le serveur l'envoie ;
 *  2. sinon déduit de `handoverOpensAt661`, l'instant exact calculé par le serveur dans le fuseau du lieu :
 *     · « Toute la journée » : le code ouvre à 0 h au lieu du service ;
 *     · avec une heure : il ouvre 2 h avant l'heure du créneau ;
 *  3. sinon le fuseau de ce navigateur.
 */
export function placeOffset664(b: Booking | null | undefined, now: Date): number {
  const own = -now.getTimezoneOffset();
  if (!b) return own;
  const tz = String(b.timeZone661 || "").trim();
  if (tz) { const o = tzOffsetMin(tz, now); if (o != null) return o; }
  const opens = dateOf(b.handoverOpensAt661);
  if (!opens) return own;
  if (isDayOnly664(b)) {
    const m = DAY_RE.exec(bookingDays664(b).start);
    if (!m) return own;
    const off = Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - opens.getTime()) / 60_000);
    return off >= -12 * 60 && off <= 14 * 60 ? off : own;
  }
  const hm = slotHour664(b.timeSlot);
  if (!hm) return own;
  const real = new Date(opens.getTime() + HANDOVER_WINDOW_MS_664);
  // « 2026-12-20T00:00Z » + « 10:00 » : date nue d'un ancien dossier, pas un vrai instant (même garde que l'app).
  if (real.getUTCHours() === 0 && real.getUTCMinutes() === 0 && isoDay(real) === bookingDays664(b).start) return own;
  let off = hm[0] * 60 + hm[1] - (real.getUTCHours() * 60 + real.getUTCMinutes());
  while (off < -11 * 60) off += 1440;
  while (off > 13 * 60) off -= 1440;
  return Math.round(off / 15) * 15;
}

/** Jour du calendrier (« 2026-12-14 ») d'un instant, au lieu de la prestation. */
export function placeDay664(at: Date, offsetMin: number): string {
  return isoDay(new Date(at.getTime() + offsetMin * 60_000));
}

/** Nombre de jours entre deux jours du calendrier (b − a). */
export function dayGap664(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Moment où le code de remise devient utilisable : celui du serveur, sinon calculé (jour même 0 h / heure − 2 h). */
export function codeOpensAt664(b: Booking, offsetMin: number): Date | null {
  const srv = dateOf(b.handoverOpensAt661);
  if (srv) return srv;
  if (isDayOnly664(b)) {
    const { start } = bookingDays664(b);
    return start ? new Date(Date.parse(`${start}T00:00:00Z`) - offsetMin * 60_000) : null;
  }
  const s = dateOf(startRaw(b));
  return s ? new Date(s.getTime() - HANDOVER_WINDOW_MS_664) : null;
}

/** Début réel (instant) : utile au tri et à l'affichage de l'heure. */
export function startAt664(b: Booking, offsetMin: number): Date | null {
  const opens = dateOf(b.handoverOpensAt661);
  if (opens) return isDayOnly664(b) ? opens : new Date(opens.getTime() + HANDOVER_WINDOW_MS_664);
  if (isDayOnly664(b)) return codeOpensAt664(b, offsetMin);
  return dateOf(startRaw(b));
}

export type HubState664 = {
  view: HubView664;
  situation: HubSituation664;
  /** L'animal est avec le prestataire (ou vient de rentrer) : en tête de « Rendez-vous ». */
  ongoing: boolean;
  /** Le profil actif doit agir : compte dans « Action requise » et dans la pastille du menu. */
  needsAction: boolean;
  due: Date | null;
};

const timelineHas = (b: Booking, step: string) => (b.timeline || []).some((e) => e?.step === step && !!e.at);

/** Classe une réservation pour le profil actif. Mêmes règles que classifyHub0812 (app), rangées en 3 vues. Pure. */
export function classifyBooking664(b: Booking, o: { isOwner: boolean; now: Date }): HubState664 {
  const { isOwner, now } = o;
  const st = low(b.status);
  const pay = low(b.paymentStatus);
  const conf = low(b.confirmationStatus) || "none";
  const off = placeOffset664(b, now);
  const due = startAt664(b, off);
  const make = (view: HubView664, situation: HubSituation664, x: { ongoing?: boolean; needsAction?: boolean; due?: Date | null } = {}): HubState664 =>
    ({ view, situation, ongoing: !!x.ongoing, needsAction: !!x.needsAction, due: x.due !== undefined ? x.due : due });
  const history = (s: HubSituation664) => make("history", s, { due: dateOf(b.cancelledAt) || dateOf(b.serviceEndedAt) || due || dateOf(b.updatedAt) });

  if (st === "refunded" || pay === "refunded") return history("refunded");
  if (st === "cancelled" || st === "canceled") return history(pay === "refund" ? "refundPending" : "cancelled");
  if (st === "rejected" || st === "refused" || st === "declined") return history("rejected");
  if (st === "expired") return history("expired");
  if (st === "completed") return history("done"); // ancien dossier terminé sans état de paiement : reste TERMINÉ

  if (pay === "paid" || st === "paid") {
    if (conf === "confirmed") return history("done");
    // Un problème signalé reste en vue avec les rendez-vous : c'est payé, l'équipe regarde, personne n'a de bouton.
    if (conf === "disputed") return make("rdv", "disputed", { ongoing: true });
    const h = b.handover || null;
    const pickedUp = !!h?.pickupProviderAt || timelineHas(b, "picked_up") || !!b.serviceStartedAt || conf === "in_progress" || conf === "awaiting_confirmation";
    const pickupOk = !!h?.pickupOwnerConfirmedAt || !!h?.pickupAutoConfirmedAt || timelineHas(b, "pickup_confirmed");
    const returned = !!h?.returnProviderAt || timelineHas(b, "returned") || !!b.serviceEndedAt || conf === "awaiting_confirmation";
    const returnOk = !!h?.returnOwnerConfirmedAt || !!h?.returnAutoConfirmedAt || timelineHas(b, "return_confirmed");
    if (returned && returnOk) return history("done");
    if (returned) return make("rdv", "returnToConfirm", { ongoing: true, needsAction: isOwner });
    if (pickedUp) {
      if (isOwner) {
        const mustConfirm = !!h && !pickupOk;
        return make("rdv", mustConfirm ? "pickupToConfirm" : "inProgress", { ongoing: true, needsAction: mustConfirm });
      }
      const end = returnAt664(b, off);
      return make("rdv", "inProgress", { ongoing: true, needsAction: !end || now.getTime() >= end.getTime() - RETURN_WINDOW_MS_664 });
    }
    // Payée mais remise jamais enregistrée, finie depuis plus de 3 jours : rangée, plus « saisis le code » des mois après.
    const { end: lastDay } = bookingDays664(b);
    if (lastDay && dayGap664(lastDay, placeDay664(now, off)) > STALE_DAYS_664) return history("paidPast");
    const opens = codeOpensAt664(b, off);
    const open = !opens || now.getTime() >= opens.getTime();
    // Propriétaire : « montrer le code » n'existe que si le serveur lui a envoyé le code.
    const canAct = open && (!isOwner || !!String(b.handoverCode || "").trim());
    return make("rdv", canAct ? "handoverDue" : "confirmed", { needsAction: canAct });
  }

  // Jamais payée et le jour du début est passé AU LIEU du service : dossier expiré.
  const { start } = bookingDays664(b);
  if (start && start < placeDay664(now, off)) return history("expired");
  const born = dateOf(b.createdAt) || dateOf(b.updatedAt);
  if (!start && born && now.getTime() - born.getTime() > UNDATED_DAYS_664 * 86_400_000) return history("expired");
  if (st === "pending") return make("asks", "requestPending", { needsAction: !isOwner });
  if (pay === "failed" || st === "payment_failed") return make("asks", "paymentFailed", { needsAction: isOwner });
  if (st === "agreed" || st === "accepted" || st === "confirmed") return make("asks", "toPay", { needsAction: isOwner });
  return make("asks", "requestPending"); // statut inconnu : visible, sans action
}

/** Fin prévue (instant). « Toute la journée » = 22 h au lieu du service (CLOSE_HOUR du serveur). */
export function endAt664(b: Booking, offsetMin: number): Date | null {
  if (isDayOnly664(b)) {
    const { end } = bookingDays664(b);
    return end ? new Date(Date.parse(`${end}T22:00:00Z`) - offsetMin * 60_000) : null;
  }
  return dateOf(b.endDate);
}

/** Retour attendu : une promenade « toute la journée » finit sa durée après la remise ; sinon la fin prévue. */
function returnAt664(b: Booking, offsetMin: number): Date | null {
  const minutes = Number(b.duration);
  const picked = dateOf(b.handover?.pickupProviderAt) || dateOf(b.serviceStartedAt);
  if (isDayOnly664(b) && minutes > 0 && minutes < 12 * 60 && picked) return new Date(picked.getTime() + minutes * 60_000);
  return endAt664(b, offsetMin);
}

// ───────────────────────── Demandes et candidatures (sans réservation) ─────────────────────────

const postIdOf = (p: RequestPost) => String(p.id || p._id || "");
const appIdOf = (a: ApplicationItem) => String(a.id || a._id || "");
/** Réservation liée à une candidature : son identifiant, '' s'il n'y en a pas. */
export function linkedId664(a: ApplicationItem): string {
  const b = (a.booking || a.bookingId) as unknown;
  if (!b) return "";
  if (typeof b === "string") return b;
  const o = b as { id?: string; _id?: string };
  return String(o.id || o._id || "");
}
const linkedPaid = (a: ApplicationItem) => {
  const b = (a.booking || a.bookingId) as unknown;
  if (!b || typeof b === "string") return false;
  const o = b as { paymentStatus?: string; status?: string };
  return ["paid", "refunded", "refund"].includes(low(o.paymentStatus)) || ["paid", "completed", "cancelled", "refunded", "rejected"].includes(low(o.status));
};

/** Proposition de prix du propriétaire encore sans réponse (lue sur la vue du serveur ou sur la liste des offres). */
export function offerPending664(a: ApplicationItem, now: Date): boolean {
  const alive = (status: unknown, expiresAt: unknown) => {
    if (low(status) !== "pending") return false;
    const e = dateOf(expiresAt);
    return !e || e.getTime() > now.getTime();
  };
  const v = a.priceOffer2211View;
  if (v && v.status) return alive(v.status, v.expiresAt);
  const offers = (a as { priceOffer2211?: { offers?: { status?: string; expiresAt?: string }[] } }).priceOffer2211?.offers;
  const last = Array.isArray(offers) ? offers[offers.length - 1] : null;
  return !!last && alive(last.status, last.expiresAt);
}

/** Dernier jour où une demande peut encore servir : fin, sinon début ; '' = sans date. */
const lastDayOfPost = (p: RequestPost) => {
  const x = p as RequestPost & { startDay?: string; endDay?: string };
  return dayOf(x.endDay) || dayOf(x.startDay) || dayOf(p.endDate) || dayOf(p.startDate);
};
const lastDayOfApp = (a: ApplicationItem) => {
  const x = a as ApplicationItem & { serviceDay?: string; endDay?: string };
  return dayOf(x.endDay) || dayOf(x.serviceDay) || dayOf(a.endDate) || dayOf(a.startDate) || dayOf(a.serviceDate);
};

export type HubItem664 = HubState664 & {
  /** « b:<id> » réservation · « p:<id> » demande · « a:<id> » candidature. */
  key: string;
  kind: "booking" | "post" | "app";
  booking?: Booking;
  post?: RequestPost;
  app?: ApplicationItem;
  /** Propriétaire : candidatures en attente sur la demande (réservation : la candidature d'où elle vient). */
  apps: ApplicationItem[];
};

export type Hub664 = {
  rdv: HubItem664[];
  asks: HubItem664[];
  history: HubItem664[];
  /** Tout ce qui attend un geste du profil actif (rendez-vous ET demandes) : « Action requise » + pastille du menu. */
  actions: HubItem664[];
};

const at = (d: Date | null) => (d ? d.getTime() : null);
const asc = (a: Date | null, b: Date | null) => { const x = at(a), y = at(b); return x === y ? 0 : x == null ? 1 : y == null ? -1 : x - y; };
const desc = (a: Date | null, b: Date | null) => { const x = at(a), y = at(b); return x === y ? 0 : x == null ? 1 : y == null ? -1 : y - x; };

/** Range tous les dossiers du profil actif. Un dossier n'apparaît qu'une fois. Pure. */
export function buildHub664(o: { role: AuthRole; bookings: Booking[]; apps?: ApplicationItem[]; posts?: RequestPost[]; now: Date }): Hub664 {
  const { role, now } = o;
  const isOwner = role === "owner";
  const apps = o.apps || [];
  const items: HubItem664[] = [];
  const seen = new Set<string>();
  const today = placeDay664(now, placeOffset664(null, now));

  const appByBooking = new Map<string, ApplicationItem>();
  for (const a of apps) { const id = linkedId664(a); if (id) appByBooking.set(id, a); }

  const bookingIds = new Set<string>();
  for (const b of o.bookings) {
    const id = String(b.id || "");
    if (!id || bookingIds.has(id)) continue;
    bookingIds.add(id);
    const s = classifyBooking664(b, { isOwner, now });
    const a = appByBooking.get(id);
    // 663 — déjà choisi, pas encore payé, et le propriétaire propose un autre prix : au prestataire de répondre.
    if (!isOwner && s.situation === "toPay" && a && offerPending664(a, now)) {
      items.push({ ...s, situation: "offerToAnswer", needsAction: true, key: `b:${id}`, kind: "booking", booking: b, app: a, apps: [a] });
      continue;
    }
    items.push({ ...s, key: `b:${id}`, kind: "booking", booking: b, app: a, apps: a ? [a] : [] });
  }

  const push = (x: HubItem664) => { if (!seen.has(x.key)) { seen.add(x.key); items.push(x); } };

  if (isOwner) {
    for (const p of o.posts || []) {
      const id = postIdOf(p);
      if (!id || (p.postType && p.postType !== "request") || low(p.status) === "closed") continue;
      const mine = apps.filter((a) => String(a.postId || "") === id);
      // Une réservation encore ouverte (ou payée) porte déjà ce dossier : on ne le montre pas deux fois.
      const linked = mine.map(linkedId664).filter(Boolean);
      const live = items.some((i) => i.kind === "booking" && i.view !== "history" && linked.includes(String(i.booking?.id)));
      const doneOne = items.some((i) => i.kind === "booking" && i.situation === "done" && linked.includes(String(i.booking?.id)));
      if (live || doneOne) continue;
      const due = dateOf(p.startDate);
      const base = { key: `p:${id}`, kind: "post" as const, post: p, ongoing: false, due };
      const last = lastDayOfPost(p);
      if (last && last < today) { push({ ...base, apps: [], view: "history", situation: "askExpired", needsAction: false }); continue; }
      const pending = mine.filter((a) => low(a.status) === "pending");
      const accepted = mine.find((a) => low(a.status) === "accepted" && !linkedPaid(a) && !bookingIds.has(linkedId664(a)));
      if (accepted) { push({ ...base, apps: [accepted], app: accepted, view: "asks", situation: "toPay", needsAction: true }); continue; }
      if (!pending.length) { push({ ...base, apps: [], view: "asks", situation: "waitCandidates", needsAction: false }); continue; }
      // Toutes les candidatures attendent la réponse du prestataire à MON prix : ce n'est plus à moi d'agir.
      const waiting = pending.every((a) => offerPending664(a, now));
      push({ ...base, apps: pending, app: pending[0], view: "asks", situation: waiting ? "offerWaiting" : "chooseCandidate", needsAction: !waiting });
    }
  } else {
    for (const a of apps) {
      const id = appIdOf(a);
      const st = low(a.status);
      if (!id || bookingIds.has(linkedId664(a))) continue;
      const due = dateOf(a.startDate || a.serviceDate);
      const base = { key: `a:${id}`, kind: "app" as const, app: a, apps: [a], ongoing: false, due };
      if (st === "rejected" || st === "cancelled") { push({ ...base, view: "history", situation: st === "rejected" ? "appRejected" : "appCancelled", needsAction: false }); continue; }
      const last = lastDayOfApp(a);
      if (last && last < today) { push({ ...base, view: "history", situation: "askExpired", needsAction: false }); continue; }
      if (offerPending664(a, now)) { push({ ...base, view: "asks", situation: "offerToAnswer", needsAction: true }); continue; }
      if (st === "accepted") { push({ ...base, view: "asks", situation: "toPay", needsAction: false }); continue; }
      push({ ...base, view: "asks", situation: a.otherChosen655 === true ? "appOtherChosen" : "appSent", needsAction: false });
    }
  }

  const rdv = items.filter((i) => i.view === "rdv").sort((a, b) => Number(b.ongoing) - Number(a.ongoing) || asc(a.due, b.due));
  const asks = items.filter((i) => i.view === "asks").sort((a, b) => Number(b.needsAction) - Number(a.needsAction) || asc(a.due, b.due));
  const history = items.filter((i) => i.view === "history").sort((a, b) => desc(a.due, b.due));
  return { rdv, asks, history, actions: [...rdv, ...asks].filter((i) => i.needsAction) };
}

/** Vue où se trouve un dossier (lien direct `?id=` d'une notification ou d'un e-mail). */
export function findItem664(hub: Hub664, id: string): HubItem664 | null {
  const want = String(id || "").trim();
  if (!want) return null;
  for (const i of [...hub.rdv, ...hub.asks, ...hub.history]) {
    if (i.key === want || i.key.slice(2) === want) return i;
    if (i.apps.some((a) => appIdOf(a) === want)) return i;
  }
  return null;
}
