// 664 (LEO, 13/12/2026 — cahier de Daniel, §4) — ce que la carte d'un dossier ÉCRIT : la date (« Demain, lundi 14
// décembre · Toute la journée »), l'état, la ligne utile, l'ouverture du code et le montant (total côté propriétaire,
// gain net côté prestataire). Purs : testés par scripts/test-hub664.mjs. Les jours sont ceux du LIEU de la prestation.
import { spanYears676 } from "./fmt667";
import { bookingDays664, codeOpensAt664, dayGap664, endAt664, isDayOnly664, placeDay664, placeOffset664, startAt664, type HubItem664 } from "./hub664";
import { h664 } from "./i18n/hub664";
import { clockOf663, dayText663, hourSlot663, longDate663, slotNoBreak663, slotText663, type SlotPost663 } from "./slot663";
import type { Booking } from "./api";
import { money667, pickCurrency667 } from "./fmt667";

/** Heure « au mur » du lieu, dans un Date lisible par les fonctions de slot663 (champs locaux). */
const wall = (at: Date, offsetMin: number) => {
  const u = new Date(at.getTime() + offsetMin * 60_000);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes());
};
const dayDate = (day: string) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d); };
const LOCALE: Record<string, string> = { fr: "fr-FR", en: "en-US", es: "es-ES", de: "de-DE", it: "it-IT", pt: "pt-PT", ko: "ko-KR", ja: "ja-JP", pl: "pl-PL" };
const short = (d: Date, lang: string, year = false) => {
  try { return new Intl.DateTimeFormat(LOCALE[lang] || lang, { weekday: "short", day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) }).format(d); } catch { return d.toISOString().slice(0, 10); }
};
/** 676 — « ven. 25 déc. – lun. 28 déc. 2026 » : l'année seulement si ce n'est pas l'année en cours, et une seule fois. */
const span676 = (a: Date, b: Date, lang: string, now: Date) => { const [ya, yb] = spanYears676(a.getFullYear(), b.getFullYear(), lang, now); return `${short(a, lang, ya)} – ${short(b, lang, yb)}`; };

/** Quand : « Demain, lundi 14 décembre · Toute la journée », « Aujourd'hui, … · 10 h 30–11 h 30 · 1 h », « lun. 14 déc. – mer. 16 déc. ». */
export function bookingWhen664(b: Booking, o: { now: Date; lang: string; /** historique : la date entière avec l'année */ withYear?: boolean }): string {
  const off = placeOffset664(b, o.now);
  const nowHere = wall(o.now, off);
  const { start, end } = bookingDays664(b);
  if (o.withYear && start) {
    const full = (day: string) => { try { return new Intl.DateTimeFormat(LOCALE[o.lang] || o.lang, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(dayDate(day)); } catch { return day; } };
    if (!end || end === start) return full(start);
    const [a] = spanYears676(dayDate(start).getFullYear(), dayDate(end).getFullYear(), o.lang, o.now);
    return a ? `${full(start)} – ${start.slice(0, 4) === end.slice(0, 4) ? short(dayDate(end), o.lang) : full(end)}` : `${short(dayDate(start), o.lang)} – ${full(end)}`;
  }
  if (isDayOnly664(b) || !startAt664(b, off)) {
    if (!start) return "";
    if (end && end !== start) return span676(dayDate(start), dayDate(end), o.lang, nowHere);
    return `${dayText663(dayDate(start), nowHere, o.lang)} · ${h664(o.lang, "all_day")}`;
  }
  const s = startAt664(b, off) as Date;
  const e = endAt664(b, off);
  if (e && e.getTime() - s.getTime() >= 24 * 3600_000) return span676(wall(s, off), wall(e, off), o.lang, nowHere);
  return slotNoBreak663(slotText663({ start: wall(s, off), end: e ? wall(e, off) : null, now: nowHere, lang: o.lang }));
}

/** Quand, pour n'importe quel dossier (réservation, demande, candidature). '' sans date. */
export function itemWhen664(i: HubItem664, o: { now: Date; lang: string }): string {
  if (i.booking) return bookingWhen664(i.booking, { ...o, withYear: i.view === "history" });
  const src = (i.post || i.app) as (SlotPost663 & { startDate?: string | null; endDate?: string | null; serviceDate?: string | null; startDay?: string; serviceDay?: string; endDay?: string; timeSlot?: string; dayOnly?: boolean | null }) | undefined;
  if (!src) return "";
  try {
    // Une heure choisie = le créneau exact ; sinon « Toute la journée », les mêmes mots que pour un rendez-vous.
    const t = hourSlot663(src, o);
    if (t) return slotNoBreak663(t);
  } catch { /* repli ci-dessous */ }
  const raw = src.startDate || src.serviceDate;
  return raw ? bookingWhen664({ id: "x", status: "pending", startDate: String(raw), endDate: src.endDate ? String(src.endDate) : undefined, serviceDay: src.startDay || src.serviceDay || "", endDay: src.endDay || "", timeSlot: src.timeSlot, dayOnly: src.dayOnly ?? null }, o) : "";
}

/** « Code disponible demain », « Code disponible jeudi dès 16 h »… '' si le code est déjà ouvert ou sans date. */
export function codeOpens664(b: Booking, o: { now: Date; lang: string }): string {
  const off = placeOffset664(b, o.now);
  const at = codeOpensAt664(b, off);
  if (!at || o.now.getTime() >= at.getTime()) return "";
  const here = wall(at, off);
  const gap = dayGap664(placeDay664(o.now, off), placeDay664(at, off));
  const only = isDayOnly664(b);
  const time = clockOf663(here, o.lang);
  if (gap <= 0) return h664(o.lang, "rdv661_code_today", { time });
  if (gap === 1) return only ? h664(o.lang, "rdv661_code_day_tomorrow") : h664(o.lang, "rdv661_code_tomorrow", { time });
  const loc = LOCALE[o.lang] || o.lang;
  if (gap <= 6) {
    const day = new Intl.DateTimeFormat(loc, { weekday: "long" }).format(here);
    return only ? h664(o.lang, "rdv661_code_day_weekday", { day }) : h664(o.lang, "rdv661_code_weekday", { day, time });
  }
  const date = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long" }).format(here);
  return only ? h664(o.lang, "rdv661_code_day_date", { date }) : h664(o.lang, "rdv661_code_date", { date, time });
}

export type Tone664 = "ok" | "live" | "todo" | "wait" | "bad" | "closed";
export type Status664 = { text: string; tone: Tone664; line: string };

/** État + ligne utile. `name` = prénom de l'autre personne, `pet` = prénom de l'animal (repli traduit). */
export function status664(i: HubItem664, o: { isOwner: boolean; lang: string; now: Date; name: string; pet: string; walk: boolean }): Status664 {
  const { isOwner, lang, name } = o;
  const pet = o.pet || h664(lang, "bh0812_pet_fallback");
  const t = (k: string, v: Record<string, string | number> = {}) => h664(lang, k, { name, pet, ...v });
  const n = i.apps.length;
  switch (i.situation) {
    case "confirmed": return { text: t("confirmed"), tone: "ok", line: i.booking ? codeOpens664(i.booking, o) : "" };
    case "handoverDue": return { text: t("confirmed"), tone: "ok", line: t(isOwner ? "bh0812_o_handover" : "bh0812_p_handover") };
    case "pickupToConfirm": return { text: t("bh0812_pinned"), tone: "live", line: t("bh0812_o_pickup_confirm") };
    case "inProgress": return { text: t("bh0812_pinned"), tone: "live", line: t(isOwner ? "bh0812_o_in_progress" : o.walk ? "bh0812_p_in_progress_walk" : "bh0812_p_in_progress_sit") };
    case "returnToConfirm": return { text: t("bh0812_pinned"), tone: "live", line: t(isOwner ? "bh0812_o_return_confirm" : "bh0812_p_return_wait") };
    case "disputed": return { text: t("bh0812_disputed"), tone: "bad", line: "" };
    case "requestPending": return { text: t(isOwner ? "bh0812_o_request" : "bh0812_p_request"), tone: isOwner ? "wait" : "todo", line: isOwner ? t("bh0812_n_o_request") : "" };
    case "toPay": return isOwner ? { text: t("s_to_pay"), tone: "todo", line: "" } : { text: t("resa664_st_price_ok"), tone: "wait", line: t("resa664_wait_pay") };
    case "paymentFailed": return isOwner ? { text: t("bh0812_o_pay_failed"), tone: "bad", line: t("bh0812_n_o_pay_failed") } : { text: t("resa664_st_price_ok"), tone: "wait", line: t("resa664_wait_pay_again") };
    case "chooseCandidate": return { text: n === 1 ? t("s_choose_one") : t("s_choose_many", { n }), tone: "todo", line: "" };
    case "waitCandidates": return { text: t("s_wait_cands"), tone: "wait", line: t("n_wait_cands") };
    case "offerWaiting": return { text: n === 1 ? t("s_offer_wait") : t("s_offer_wait_many", { n }), tone: "wait", line: t("n_offer_wait") };
    case "offerToAnswer": return { text: t("s_offer_answer"), tone: "todo", line: t("n_offer_answer") };
    case "appSent": return { text: t("s_app_sent"), tone: "wait", line: t("n_app_sent") };
    case "appOtherChosen": return { text: t("s_app_other"), tone: "wait", line: t("n_app_other") };
    case "done": return { text: t("bh0812_done"), tone: "ok", line: "" };
    case "paidPast": return { text: t("resa664_st_past"), tone: "closed", line: t("resa664_past_sub") };
    case "cancelled": return { text: t("bh0812_cancelled"), tone: "closed", line: "" };
    case "rejected": return { text: t(isOwner ? "bh0812_o_rejected" : "bh0812_p_rejected"), tone: "closed", line: "" };
    case "refunded": return { text: t("bh0812_refunded"), tone: "closed", line: "" };
    case "refundPending": return { text: t("bh0812_refund_pending"), tone: "closed", line: "" };
    case "expired": return { text: t("bh0812_expired"), tone: "closed", line: "" };
    case "appRejected": return { text: t("s_app_rejected"), tone: "closed", line: "" };
    case "appCancelled": return { text: t("s_app_cancelled"), tone: "closed", line: "" };
    default: return { text: t("s_ask_expired"), tone: "closed", line: "" };
  }
}

/** « Et maintenant ? » — la prochaine étape écrite dans la fiche (phrases de l'app). */
export function nextStep664(i: HubItem664, o: { isOwner: boolean; lang: string; name: string; pet: string }): string {
  const pet = o.pet || h664(o.lang, "bh0812_pet_fallback");
  const t = (k: string) => h664(o.lang, k, { name: o.name, pet });
  const w = o.isOwner ? "o" : "p";
  const map: Partial<Record<HubItem664["situation"], string>> = {
    requestPending: `bh0812_n_${w}_request`, toPay: `bh0812_n_${w}_to_pay`, paymentFailed: o.isOwner ? "bh0812_n_o_pay_failed" : "bh0812_n_p_to_pay",
    confirmed: `bh0812_n_${w}_confirmed`, handoverDue: `bh0812_n_${w}_handover`, pickupToConfirm: "bh0812_n_o_pickup_confirm",
    inProgress: `bh0812_n_${w}_in_progress`, returnToConfirm: `bh0812_n_${w}_return`, disputed: `bh0812_n_${w}_disputed`,
    done: `bh0812_n_${w}_done`, paidPast: "resa664_past_next", cancelled: `bh0812_n_${w}_closed`, rejected: `bh0812_n_${w}_closed`, expired: `bh0812_n_${w}_closed`,
    refunded: o.isOwner ? "bh0812_n_o_refunded" : "bh0812_n_p_closed", refundPending: o.isOwner ? "bh0812_n_o_refund_pending" : "bh0812_n_p_closed",
    offerToAnswer: "n_offer_answer", appSent: "n_app_sent", appOtherChosen: "n_app_other",
  };
  const k = map[i.situation];
  return k ? t(k) : "";
}

/** Montant du dossier pour CE profil : le total payé par le propriétaire, le gain net du prestataire. null = inconnu. */
export function amount664(i: HubItem664, isOwner: boolean): { value: number; currency: string; paid: boolean } | null {
  const p = (i.booking?.pricing || i.app?.pricing) as { totalPrice?: number | null; netPayout?: number | null; currency?: string; priceToConfirm?: boolean } | null | undefined;
  if (!p || p.priceToConfirm) return null;
  if (i.kind === "post" && i.apps.length > 1) return null; // plusieurs candidats = plusieurs prix
  const v = Number(isOwner ? p.totalPrice : p.netPayout);
  if (!Number.isFinite(v) || v <= 0) return null;
  const pay = String(i.booking?.paymentStatus || "").toLowerCase();
  return { value: v, currency: pickCurrency667(p.currency, i.booking?.currency), paid: pay === "paid" || i.booking?.status === "paid" };
}

/** Montant dans la langue et la devise (« 24 € », « 24,50 € », « ₩12,000 »). */
export function money664(v: number, currency: string, lang: string): string {
  return money667(v, currency, lang); // 667 — « $80.00 » en anglais
}
export { longDate663 as longDate664 };
