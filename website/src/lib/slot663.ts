// 663 (LEO, 12/12/2026 — cahier de Daniel après l'essai sur deux téléphones, §2) — LE TEXTE DU CRÉNEAU, une seule source
// pour tout le site. Daniel : « La fiche de PawMap, le push et la réservation doivent présenter le même créneau. »
// Exemple attendu : « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h ».
//
// Reprise fidèle de l'app (frontend/lib/utils/slot663.dart + time_phrase656.dart) : mêmes règles, mêmes mots (textes
// recopiés de l'app par scripts/sync-app663.mjs). Fonctions PURES : `now` et `lang` sont toujours passés. Testé :
// scripts/test-slot663.mjs.
//
// HEURE DU LIEU : les heures affichées sont celles « au mur » du navigateur (comme l'app avec le téléphone : la
// demande est placée là où se trouve la personne). Un `Date` JS porte l'instant réel ; ses champs locaux
// (getHours…) donnent l'heure au mur.
//
// RÈGLE DES DATES ENVOYÉES AU SERVEUR (backend/src/utils/slotWindow663.js) :
//   A. demande AVEC heure  → startDate / endDate = vrais instants (heure locale convertie en UTC), dayOnly: false ;
//   B. demande « jour seul » → minuit UTC du jour choisi + startDay / endDay (jours locaux) + dayOnly: true.
import { APP_663 } from "./i18n/app663";

const LANGS_663 = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"] as const;
type SlotLang = (typeof LANGS_663)[number];
const LOCALE_663: Record<SlotLang, string> = {
  fr: "fr-FR", en: "en-US", es: "es-ES", de: "de-DE", it: "it-IT", pt: "pt-PT", ko: "ko-KR", ja: "ja-JP", pl: "pl-PL",
};

function lang663(lang?: string | null): SlotLang {
  const short = String(lang || "").toLowerCase().slice(0, 2);
  return (LANGS_663 as readonly string[]).includes(short) ? (short as SlotLang) : "fr";
}

/** Mot du créneau dans la langue (repli : français, langue par défaut du site). */
export function w663(lang: string | null | undefined, key: string, vars?: Record<string, string | number>): string {
  const l = lang663(lang);
  let s = APP_663[l]?.[key] ?? APP_663.fr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const MIN = 60000;

/** Jour LOCAL « AAAA-MM-JJ » d'un instant (jamais le jour UTC : faux autour de minuit). */
export function localDay663(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** « AAAA-MM-JJ » → minuit LOCAL de ce jour ; null si ce n'est pas un vrai jour du calendrier. */
export function parseDay663(day?: string | null): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || "").trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null;
}

/** Écart en jours du calendrier entre a et b (b − a), insensible à l'heure d'été. */
export function dayDiff663(a: Date, b: Date): number {
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
}

/** Jour local décalé de n jours (« AAAA-MM-JJ »). */
export function dayPlus663(now: Date, n: number): string {
  return localDay663(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
}

/** Arrondi aux 5 minutes SUPÉRIEURES (secondes à 0). 15:23 → 15:25, 15:25:00 → 15:25, 15:25:01 → 15:30. */
export function roundUp5_663(t: Date): Date {
  const base = new Date(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes(), 0, 0);
  const extra = t.getSeconds() > 0 || t.getMilliseconds() > 0 ? 1 : 0;
  const m = t.getMinutes() + extra;
  const up = (5 - (m % 5)) % 5;
  return new Date(base.getTime() + (extra + up) * MIN);
}

/** « Dès que possible » : départ 15 min après la publication, arrondi aux 5 minutes suivantes (même règle que le
 *  serveur : utils/pastStart663.suggestedStart). Recalculé à l'envoi. */
export const ASAP_LEAD_MIN_663 = 15;
export function asapStart663(now: Date): Date {
  return roundUp5_663(new Date(now.getTime() + ASAP_LEAD_MIN_663 * MIN));
}

/** « Dans 30 min » : maintenant + 30 min, arrondi aux 5 minutes suivantes. */
export function in30Start663(now: Date): Date {
  return roundUp5_663(new Date(now.getTime() + 30 * MIN));
}

/** Heure seule dans la forme de la langue : « 10 h 30 », « 10:30 AM », « 10:30 Uhr », « 오전 10시 30분 », « 10時30分 ». */
export function clockText663(h: number, m: number, lang?: string | null): string {
  if (!(h >= 0 && h <= 23 && m >= 0 && m <= 59)) return "";
  switch (lang663(lang)) {
    case "fr": return m === 0 ? `${h} h` : `${h} h ${pad2(m)}`;
    case "en": { const h12 = h % 12 === 0 ? 12 : h % 12; return `${h12}:${pad2(m)} ${h < 12 ? "AM" : "PM"}`; }
    case "de": return `${h}:${pad2(m)} Uhr`;
    case "ko": { const h12 = h % 12 === 0 ? 12 : h % 12; const half = h < 12 ? "오전" : "오후"; return m === 0 ? `${half} ${h12}시` : `${half} ${h12}시 ${m}분`; }
    case "ja": return m === 0 ? `${h}時` : `${h}時${m}分`;
    default: return `${h}:${pad2(m)}`; // es, it, pt, pl
  }
}
export function clockOf663(d: Date, lang?: string | null): string {
  return clockText663(d.getHours(), d.getMinutes(), lang);
}

/** Durée : « 30 min », « 1 h », « 1 h 30 » (fr) ; « 1 h 30 min » (en)… */
export function durationText663(minutes: number, lang?: string | null): string {
  const m = minutes < 0 || !Number.isFinite(minutes) ? 0 : Math.round(minutes);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return w663(lang, "form663_dur_min", { m: r });
  if (r === 0) return w663(lang, "form663_dur_h", { h });
  return w663(lang, "form663_dur_hm", { h, m: pad2(r) });
}

const cap663 = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Date longue avec le jour de la semaine : « dimanche 13 décembre », « Sunday, December 13 ». */
export function longDate663(day: Date, lang?: string | null): string {
  try {
    return new Intl.DateTimeFormat(LOCALE_663[lang663(lang)], { weekday: "long", day: "numeric", month: "long" }).format(day);
  } catch {
    return `${pad2(day.getDate())}/${pad2(day.getMonth() + 1)}/${day.getFullYear()}`;
  }
}
function shortDate663(day: Date, lang?: string | null): string {
  try {
    return new Intl.DateTimeFormat(LOCALE_663[lang663(lang)], { weekday: "short", day: "numeric", month: "short" }).format(day);
  } catch {
    return `${pad2(day.getDate())}/${pad2(day.getMonth() + 1)}`;
  }
}

/** « Aujourd'hui, samedi 12 décembre » / « Demain, dimanche 13 décembre » / « Mardi 15 décembre ». */
export function dayText663(day: Date, now: Date, lang?: string | null): string {
  const diff = dayDiff663(now, day);
  const date = longDate663(new Date(day.getFullYear(), day.getMonth(), day.getDate()), lang);
  if (diff === 0 || diff === 1) {
    return w663(lang, "form663_rel_day", { rel: w663(lang, diff === 0 ? "form663_s_today" : "form663_s_tomorrow"), date });
  }
  return cap663(date);
}

/**
 * Texte complet du créneau :
 *  « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h »
 *  « Aujourd'hui, samedi 12 décembre · 23 h 30–0 h 30 (dim. 13 déc.) · 1 h » (passe minuit : le jour de fin)
 *  « Mardi 15 décembre · dans la journée » (dayOnly).
 * La fin vient de `durationMinutes` (promenade), sinon de `end` ; sans l'un ni l'autre, l'heure de début seule.
 */
export function slotText663(o: { start: Date; durationMinutes?: number | null; end?: Date | null; dayOnly?: boolean; now: Date; lang?: string | null }): string {
  const day = dayText663(o.start, o.now, o.lang);
  if (o.dayOnly) return `${day} · ${w663(o.lang, "form663_s_allday")}`;
  let stop: Date | null = null;
  let minutes: number | null = null;
  if (o.durationMinutes != null && o.durationMinutes > 0) {
    minutes = Math.round(o.durationMinutes);
    stop = new Date(o.start.getTime() + minutes * MIN);
  } else if (o.end && o.end.getTime() > o.start.getTime()) {
    stop = o.end;
    minutes = Math.floor((o.end.getTime() - o.start.getTime()) / MIN);
  }
  const from = clockOf663(o.start, o.lang);
  if (!stop || minutes == null) return `${day} · ${from}`;
  let to = clockOf663(stop, o.lang);
  if (dayDiff663(o.start, stop) !== 0) to = `${to} (${shortDate663(stop, o.lang)})`;
  // Une garde de plusieurs jours n'a pas de « durée » à afficher.
  return minutes < 24 * 60 ? `${day} · ${from}–${to} · ${durationText663(minutes, o.lang)}` : `${day} · ${from}–${to}`;
}

/** Délai avant le départ (distinct de la durée) : « Départ dans 30 min ». '' si le départ est passé ou à plus de 12 h. */
export function leadText663(start: Date, now: Date, lang?: string | null): string {
  const m = Math.ceil((start.getTime() - now.getTime()) / 1000 / 60);
  if (m <= 0 || m > 12 * 60) return "";
  return w663(lang, "form663_lead", { lead: durationText663(m, lang) });
}

// ─────────────────────────── demande reçue du serveur ───────────────────────────
export type SlotPost663 = {
  startDate?: string | null;
  endDate?: string | null;
  walkDurationMinutes?: number | null;
  dayOnly?: boolean | null;
  startDay?: string | null;
  endDay?: string | null;
  dateMode?: string | null;
  serviceTypes?: string[] | null;
  /** 663 (FINITIONS) — heures « HH:MM » du lieu. Une demande « jour seul » qui en porte une (formulaire court du
   *  site : un jour + une heure de départ) affiche CETTE heure, plus « dans la journée ». */
  timeFrom?: string | null;
  timeTo?: string | null;
};

/** Heure « HH:MM » (ou « 9:30 », « 9h30 ») → [heure, minute] ; null si vide ou illisible (même lecture que l'app :
 *  hmOf663). */
export function hmOf663(v?: string | null): [number, number] | null {
  const m = /^\s*(\d{1,2})\s*[:hH]\s*(\d{2})\s*$/.exec(String(v ?? ""));
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h > 23 || mi > 59 ? null : [h, mi];
}

/** Jour d'une demande « jour seul » : le jour dit par la demande (`startDay`), sinon le jour UTC de sa date. */
function bareDay663(p: SlotPost663, s: Date): Date {
  return parseDay663(p.startDay) || new Date(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate());
}

const toDate = (v?: string | null): Date | null => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? d : null;
};
const midnightUtc = (d: Date) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0;

/**
 * La demande porte-t-elle une VRAIE heure ? Même règle que l'app (slotHasRealHour663, lot FINITIONS) :
 *  · une heure de départ `timeFrom` lisible → oui (jour seul + heure du formulaire court) ;
 *  · jour seul (marqueur du serveur) sans `timeFrom` → non ;
 *  · date écrite sans « T » (« 2026-12-25 », jour seul d'une ancienne candidature) → non ;
 *  · `dayOnly: false` → oui ;
 *  · marqueur inconnu (ancien serveur) : non si les dates sont à minuit UTC pile (jamais une heure inventée).
 */
export function hasRealHour663(p: SlotPost663 | null | undefined): boolean {
  const s = toDate(p?.startDate);
  if (!p || !s) return false;
  if (hmOf663(p.timeFrom)) return true;
  if (p.dayOnly === true) return false;
  if (typeof p.startDate === "string" && !p.startDate.includes("T")) return false;
  if (p.dayOnly === false) return true;
  const e = toDate(p.endDate);
  return !(midnightUtc(s) && (!e || midnightUtc(e)));
}

/** Créneau d'une DEMANDE (champs du serveur), même fonction que l'app (slotOfPost663). '' sans date. */
export function slotOfPost663(p: SlotPost663 | null | undefined, o: { now: Date; lang?: string | null }): string {
  const s = toDate(p?.startDate);
  if (!p || !s) return "";
  const walkN = Number(p.walkDurationMinutes);
  const walk = Number.isFinite(walkN) && walkN > 0 ? walkN : null;
  if (p.dayOnly === true) {
    const day = bareDay663(p, s);
    // 663 (FINITIONS) — jour seul + heure de départ (formulaire court du site) : CETTE heure, plus « dans la journée ».
    const from = hmOf663(p.timeFrom);
    if (from) {
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), from[0], from[1]);
      const to = hmOf663(p.timeTo);
      let stop: Date | null = null;
      if (to) {
        const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), to[0], to[1]);
        if (t.getTime() > start.getTime()) stop = t;
      }
      return slotText663({ start, durationMinutes: walk, end: walk == null ? stop : null, now: o.now, lang: o.lang });
    }
    return slotText663({ start: day, dayOnly: true, now: o.now, lang: o.lang });
  }
  return slotText663({ start: s, durationMinutes: walk, end: toDate(p.endDate), now: o.now, lang: o.lang });
}

/**
 * 663 (FINITIONS) — créneau COURT pour une carte ou un en-tête, à la place du seul jour : « Aujourd'hui · 18 h 25–
 * 19 h 25 », « Demain · 10 h 30 », « Sam. 19 déc. · 9 h–10 h ». '' quand la demande n'a pas de vraie heure
 * (hasRealHour663) ou dure 24 h ou plus : l'écran garde alors son libellé de dates. Même fonction que l'app
 * (slotShort663).
 */
export function slotShort663(p: SlotPost663 | null | undefined, o: { now: Date; lang?: string | null }): string {
  if (!p || !hasRealHour663(p)) return "";
  const s = toDate(p.startDate)!;
  const walkN = Number(p.walkDurationMinutes);
  const walk = Number.isFinite(walkN) && walkN > 0 ? walkN : null;
  const from = hmOf663(p.timeFrom);
  const bare = p.dayOnly === true || (p.dayOnly == null && midnightUtc(s));
  let start: Date;
  let stop: Date | null = null;
  if (from && bare) {
    // Jour seul + heure de départ (site) : le jour choisi, à cette heure.
    const day = bareDay663(p, s);
    start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), from[0], from[1]);
    const to = hmOf663(p.timeTo);
    if (walk != null) stop = new Date(start.getTime() + walk * MIN);
    else if (to) {
      const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), to[0], to[1]);
      if (t.getTime() > start.getTime()) stop = t;
    }
  } else {
    start = s;
    const e = toDate(p.endDate);
    if (walk != null) stop = new Date(start.getTime() + walk * MIN);
    else if (e && e.getTime() > start.getTime()) stop = e;
  }
  if (stop && Math.floor((stop.getTime() - start.getTime()) / MIN) >= 24 * 60) return "";
  const diff = dayDiff663(o.now, start);
  const label = diff === 0 ? w663(o.lang, "form663_s_today") : diff === 1 ? w663(o.lang, "form663_s_tomorrow")
    : cap663(shortDate663(new Date(start.getFullYear(), start.getMonth(), start.getDate()), o.lang));
  const f = clockOf663(start, o.lang);
  if (!stop) return `${label} · ${f}`;
  let t = clockOf663(stop, o.lang);
  if (dayDiff663(start, stop) !== 0) t = `${t} (${shortDate663(stop, o.lang)})`;
  return `${label} · ${f}–${t}`;
}

/**
 * Créneau à montrer À LA PLACE des dates, seulement pour une demande D'UN JOUR AVEC UNE HEURE (instant réel, dates
 * précises, moins de 24 h entre début et fin) : « Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h ».
 * '' dans tous les autres cas (jour seul, plusieurs jours, dates à prévoir ou approximatives) : l'écran garde alors
 * son affichage habituel des dates.
 */
export function hourSlot663(p: SlotPost663 | null | undefined, o: { now: Date; lang?: string | null }): string {
  if (!p || !hasRealHour663(p)) return "";
  const mode = String(p.dateMode || "").toLowerCase();
  if (mode === "tbd" || mode === "approx") return "";
  const s = toDate(p.startDate)!;
  const e = toDate(p.endDate);
  const walk = Number(p.walkDurationMinutes);
  const hasWalk = Number.isFinite(walk) && walk > 0;
  // Jour seul + heure de départ (formulaire court) : seulement si la demande tient sur UN jour — une garde de
  // plusieurs jours qui porte des horaires garde ses dates (« 14 déc. → 18 déc. ») et sa ligne d'horaires.
  if (p.dayOnly === true || (p.dayOnly == null && midnightUtc(s))) {
    const first = parseDay663(p.startDay) ? String(p.startDay) : s.toISOString().slice(0, 10);
    const last = parseDay663(p.endDay) ? String(p.endDay) : e ? e.toISOString().slice(0, 10) : first;
    if (last !== first) return "";
    return slotOfPost663({ ...p, dayOnly: true }, o);
  }
  if (!hasWalk && e && e.getTime() - s.getTime() >= 24 * 60 * MIN) return "";
  return slotOfPost663(p, o);
}

/** Même texte, mais chaque morceau après le jour (heures, durée, prix) reste d'un seul tenant : la ligne ne se coupe
 *  qu'entre deux morceaux, jamais au milieu de « 10 h 30 » (espaces insécables). Pour un affichage en texte simple. */
export function slotNoBreak663(text: string): string {
  const parts = String(text || "").split(" · ");
  // U+2060 (liant sans largeur) après le tiret : « 10 h 30–11 h 30 » ne se coupe pas non plus au tiret.
  return parts.map((p, i) => (i === 0 ? p : p.replace(/ /g, "\u00a0").replace(/–/g, "–\u2060"))).join(" · ");
}

// ─────────────────────────── formulaire de promenade ───────────────────────────
export type WalkStartMode663 = "" | "asap" | "in30" | "at";
/** Durées proposées (minutes) : les mêmes que l'app (promenade 30 min → 2 h, sortie longue 3 h → 5 h). */
export const WALK_DURATIONS_663 = [30, 60, 90, 120, 180, 240, 300] as const;

/** Instant de départ choisi (heure locale), ou null tant que le jour ou l'heure manque. « Dès que possible » et
 *  « Dans 30 min » sont recalculés sur `now` (donc à l'envoi). */
export function walkStartAt663(o: { day: string; mode: WalkStartMode663; time: string; now: Date }): Date | null {
  if (o.mode === "asap") return asapStart663(o.now);
  if (o.mode === "in30") return in30Start663(o.now);
  if (o.mode !== "at") return null;
  const d = parseDay663(o.day);
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(o.time || "");
  if (!d || !t) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Number(t[1]), Number(t[2]), 0, 0);
}

/** 'today' | 'tomorrow' | 'other' | '' : le jour choisi par rapport à aujourd'hui (jour LOCAL). */
export function dayKind663(day: string, now: Date): "" | "today" | "tomorrow" | "other" {
  const d = parseDay663(day);
  if (!d) return "";
  const diff = dayDiff663(now, d);
  return diff === 0 ? "today" : diff === 1 ? "tomorrow" : "other";
}

/** Le départ choisi est déjà passé (à la minute près) : rien ne doit partir. */
export function walkStartPast663(start: Date | null, now: Date): boolean {
  return !!start && start.getTime() <= now.getTime();
}

/**
 * Dates d'une PROMENADE à envoyer (forme A : vrais instants). null si le départ ou la durée manque.
 * La fin = départ + durée ; startDay / endDay = jours locaux (un créneau qui passe minuit finit le lendemain).
 */
export function walkDatesToSend663(start: Date | null, minutes: number): { startDate: string; endDate: string; dayOnly: false; startDay: string; endDay: string; walkDurationMinutes: number } | null {
  if (!start || !(minutes >= 15 && minutes <= 300 && minutes % 15 === 0)) return null;
  const end = new Date(start.getTime() + minutes * MIN);
  return { startDate: start.toISOString(), endDate: end.toISOString(), dayOnly: false, startDay: localDay663(start), endDay: localDay663(end), walkDurationMinutes: minutes };
}

/**
 * Dates d'une demande « JOUR SEUL » à envoyer (forme B) : minuit UTC des jours choisis + jours locaux + dayOnly.
 * null si un jour est illisible ou si la fin précède le début.
 */
export function dayOnlyDatesToSend663(startDay: string, endDay: string): { startDate: string; endDate: string; dayOnly: true; startDay: string; endDay: string } | null {
  const a = parseDay663(startDay);
  const b = parseDay663(endDay || startDay);
  if (!a || !b || b.getTime() < a.getTime()) return null;
  const s = localDay663(a);
  const e = localDay663(b);
  return { startDate: `${s}T00:00:00.000Z`, endDate: `${e}T00:00:00.000Z`, dayOnly: true, startDay: s, endDay: e };
}
