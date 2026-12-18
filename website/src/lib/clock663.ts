// 663 (LEO, 12/12/2026 — D12 du contrôle de ZOE : « 17:54 » sur le site, « 17 h 54 » dans l'app) — L'HEURE, une seule
// écriture pour tout le site. Reprise de l'app (frontend/lib/utils/time_phrase656.dart, TimePhrase656.clock) :
//   fr « 17 h 54 » · « 17 h » sans minutes · en « 5:54 PM » · de « 17:54 Uhr » · ko « 오후 5시 54분 » · ja « 17時54分 » ·
//   es, it, pt, pl « 17:54 ».
// En français, les espaces de l'heure sont INSÉCABLES (U+00A0) : « 17 h 54 » ne se coupe jamais en deux lignes.
// Module SANS import (léger : pas de textes) ; lib/slot663.ts le réexporte. Testé : scripts/test-slot663.mjs.

const CLOCK_LANGS_663 = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"] as const;
export type ClockLang663 = (typeof CLOCK_LANGS_663)[number];
/** Espace insécable. */
export const NBSP_663 = "\u00a0";
const pad2 = (n: number) => String(n).padStart(2, "0");

/** Langue du site (repli : français, langue par défaut du site). */
export function clockLang663(lang?: string | null): ClockLang663 {
  const short = String(lang || "").toLowerCase().slice(0, 2);
  return (CLOCK_LANGS_663 as readonly string[]).includes(short) ? (short as ClockLang663) : "fr";
}
const isFrench = (lang?: string | null) => String(lang || "").toLowerCase().slice(0, 2) === "fr";

/** Heure seule dans la forme de la langue : « 10 h 30 », « 10:30 AM », « 10:30 Uhr », « 오전 10시 30분 », « 10時30分 ».
 *  '' si l'heure est impossible. */
export function clockText663(h: number, m: number, lang?: string | null): string {
  if (!(h >= 0 && h <= 23 && m >= 0 && m <= 59)) return "";
  switch (clockLang663(lang)) {
    case "fr": return m === 0 ? `${h}${NBSP_663}h` : `${h}${NBSP_663}h${NBSP_663}${pad2(m)}`;
    case "en": { const h12 = h % 12 === 0 ? 12 : h % 12; return `${h12}:${pad2(m)} ${h < 12 ? "AM" : "PM"}`; }
    case "de": return `${h}:${pad2(m)} Uhr`;
    case "ko": { const h12 = h % 12 === 0 ? 12 : h % 12; const half = h < 12 ? "오전" : "오후"; return m === 0 ? `${half} ${h12}시` : `${half} ${h12}시 ${m}분`; }
    case "ja": return m === 0 ? `${h}時` : `${h}時${m}分`;
    default: return `${h}:${pad2(m)}`; // es, it, pt, pl
  }
}

/** Heure « au mur » d'un instant (champs locaux du navigateur), dans la forme de la langue. */
export function clockOf663(d: Date, lang?: string | null): string {
  return clockText663(d.getHours(), d.getMinutes(), lang);
}

/**
 * Heure « HH:MM » saisie par le propriétaire (horaires d'une garde : `timeFrom` / `timeTo`) : en français « 9 h »,
 * « 18 h 30 » ; les autres langues gardent le texte reçu (leur format d'avant). Texte illisible : rendu tel quel.
 */
export function hmText663(hhmm: string | null | undefined, lang?: string | null): string {
  const raw = String(hhmm ?? "");
  if (!isFrench(lang)) return raw;
  const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(raw);
  if (!m) return raw;
  return clockText663(Number(m[1]), Number(m[2]), "fr") || raw;
}

/**
 * Date + heure d'une échéance (réponse à une proposition, réservation à payer…) : en français « 13 déc. à 17 h 54 »
 * (« sam. 13 déc. à 17 h 54 » avec `weekday`), comme l'app ; « à » reste collé à l'heure. Les autres langues gardent
 * leur format local d'avant (`toLocaleString` de la locale donnée). '' si la date est illisible.
 */
export function whenText663(d: Date, lang?: string | null, o: { weekday?: boolean; locale?: string } = {}): string {
  if (!(d instanceof Date) || !Number.isFinite(d.getTime())) return "";
  const dayOpts: Intl.DateTimeFormatOptions = { ...(o.weekday ? { weekday: "short" } : {}), day: "numeric", month: "short" };
  try {
    if (isFrench(lang)) return `${d.toLocaleDateString("fr-FR", dayOpts)} à${NBSP_663}${clockOf663(d, "fr")}`;
    return d.toLocaleString(o.locale || (String(lang || "").toLowerCase().slice(0, 2) === "en" ? "en-US" : String(lang || "fr")), { ...dayOpts, hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}
