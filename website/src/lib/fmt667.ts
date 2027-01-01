// 667 (LEO, 17/12/2026 — Daniel : « on développe les USA, tout doit être américain et en USD ») — LES MONTANTS, LES DATES
// ET LES HEURES DU SITE, une seule écriture pour toutes les pages.
//
//   · Anglais = anglais AMÉRICAIN : « $80.00 », « Dec 18, 2026 », « 4:00 PM ».
//   · Les autres langues gardent leur forme (« 80 € », « 18 déc. 2026 », « 16 h »).
//   · Même règle que l'app (frontend/lib/utils/currency_helper.dart) : un MONTANT (total, gain, prix payé) porte ses
//     centimes en anglais ; un TARIF à l'unité, une épingle ou une estimation reste court (« $20/day »).
//   · La DEVISE vient toujours de la donnée : la réservation, l'offre, la demande, sinon celle du compte. « EUR » ne sert
//     plus que si rien, nulle part, ne dit la devise.
//   · L'HEURE d'une garde est celle du LIEU : on passe son fuseau (`tz`) quand on le connaît.
// Module SANS import (léger, testé tel quel par scripts/test-us667.mjs).

export const LOCALES_667: Record<string, string> = {
  fr: "fr-FR", en: "en-US", es: "es-ES", de: "de-DE", it: "it-IT", pt: "pt-PT", ko: "ko-KR", ja: "ja-JP", pl: "pl-PL",
};
const short667 = (lang?: string | null) => String(lang || "").toLowerCase().slice(0, 2);
/** Langue du site → région d'écriture (« en » = « en-US », jamais « en-GB »). */
export function locale667(lang?: string | null): string {
  return LOCALES_667[short667(lang)] || LOCALES_667.fr;
}

const CUR_RE = /^[A-Z]{3}$/;
const NO_CENTS = new Set(["KRW", "JPY", "HUF", "CLP", "VND"]);

/** Devise lisible (« usd » → « USD »), '' sinon. */
export function cur667(v: unknown): string {
  const c = String(v ?? "").trim().toUpperCase();
  return CUR_RE.test(c) ? c : "";
}

const ACCOUNT_KEY = "hps_account_currency_667";
/** Devise du compte connecté, retenue à chaque lecture du profil (GET /users/me/profile). */
export function rememberAccountCurrency667(v: unknown): void {
  const c = cur667(v);
  if (!c) return;
  try { window.localStorage.setItem(ACCOUNT_KEY, c); } catch { /* stockage refusé */ }
}
export function forgetAccountCurrency667(): void {
  try { window.localStorage.removeItem(ACCOUNT_KEY); } catch { /* stockage refusé */ }
}
export function accountCurrency667(): string {
  try { return cur667(window.localStorage.getItem(ACCOUNT_KEY)); } catch { return ""; }
}
/** Première devise connue parmi celles du serveur, sinon celle du compte, sinon « EUR ». */
export function pickCurrency667(...known: unknown[]): string {
  for (const k of known) { const c = cur667(k); if (c) return c; }
  return accountCurrency667() || "EUR";
}

export type MoneyKind667 = "amount" | "rate";
/**
 * Montant dans la langue et la devise.
 *  « amount » : total, gain, prix payé → « $80.00 » / « 80 € » / « 80,50 € » / « ₩12,000 » ;
 *  « rate »   : tarif à l'unité, estimation → « $20 » / « 20 € » (centimes seulement s'il y en a).
 * `cents: true` force les centimes dans toutes les langues (récapitulatif de paiement).
 */
export function money667(v: number, currency: unknown, lang?: string | null, o: { kind?: MoneyKind667; cents?: boolean } = {}): string {
  const cur = cur667(currency) || pickCurrency667();
  const n = Number(v);
  if (!Number.isFinite(n)) return "";
  const whole = Math.abs(n - Math.round(n)) < 0.005;
  const cents = !NO_CENTS.has(cur) && (o.cents === true || !whole || (short667(lang) === "en" && o.kind !== "rate"));
  try {
    return new Intl.NumberFormat(locale667(lang), { style: "currency", currency: cur, minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }).format(n);
  } catch {
    return `${n.toFixed(cents ? 2 : 0)} ${cur}`;
  }
}

/** Symbole seul, pour un champ de saisie (« $ », « € », « zł »). */
export function symbol667(currency: unknown, lang?: string | null): string {
  const cur = cur667(currency) || pickCurrency667();
  try {
    return new Intl.NumberFormat(locale667(lang), { style: "currency", currency: cur, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value || cur;
  } catch {
    return cur;
  }
}

const toDate667 = (v: unknown): Date | null => {
  if (v == null || v === "") return null;
  const d = v instanceof Date ? v : new Date(v as string | number);
  return Number.isFinite(d.getTime()) ? d : null;
};
/** Fuseau utilisable (« America/Chicago »), undefined sinon (= celui du navigateur). */
export function tz667(v: unknown): string | undefined {
  const s = String(v ?? "").trim();
  if (!s) return undefined;
  try { new Intl.DateTimeFormat("en-US", { timeZone: s }).format(0); return s; } catch { return undefined; }
}

/** Date avec l'année : « Dec 18, 2026 » · « 18 déc. 2026 ». '' si illisible. */
export function date667(v: unknown, lang?: string | null, o: { tz?: unknown; year?: boolean; weekday?: boolean; long?: boolean } = {}): string {
  const d = toDate667(v);
  if (!d) return "";
  try {
    return new Intl.DateTimeFormat(locale667(lang), {
      ...(o.weekday ? { weekday: o.long ? "long" : "short" } : {}), day: "numeric", month: o.long ? "long" : "short", ...(o.year === false ? {} : { year: "numeric" }), timeZone: tz667(o.tz),
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** Jour du calendrier « AAAA-MM-JJ » (jamais décalé par le fuseau) : « Dec 18, 2026 ». */
export function day667(day: string | null | undefined, lang?: string | null, o: { year?: boolean; weekday?: boolean; long?: boolean } = {}): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day || "").trim());
  return m ? date667(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)), lang, { ...o, tz: "UTC" }) : "";
}

/** Heure et minutes d'un instant, au lieu `tz` (navigateur si inconnu). */
export function hourMinute667(v: unknown, tz?: unknown): [number, number] | null {
  const d = toDate667(v);
  if (!d) return null;
  const zone = tz667(tz);
  if (!zone) return [d.getHours(), d.getMinutes()];
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", hour: "numeric", minute: "numeric" }).formatToParts(d).map((x) => [x.type, x.value]));
  return [Number(p.hour) % 24, Number(p.minute)];
}

/**
 * Jour d'une date du SERVEUR. Une demande ou une garde « jour seul » est enregistrée à minuit UTC : lue dans le fuseau de
 * Dallas, « 18 décembre » s'affichait « Dec 17 ». Ordre : le jour écrit par le serveur (`startDay`, `serviceDay`), sinon
 * le jour UTC quand l'heure est minuit UTC pile, sinon l'instant réel (au lieu `tz` s'il est connu).
 */
export function srvDay667(iso: unknown, lang?: string | null, o: { day?: string | null; tz?: unknown; year?: boolean; weekday?: boolean; long?: boolean } = {}): string {
  const { day, ...rest } = o;
  const own = day667(day, lang, rest);
  if (own) return own;
  const d = toDate667(iso);
  if (!d) return "";
  const midnight = d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
  return date667(d, lang, midnight ? { ...rest, tz: "UTC" } : rest);
}
/**
 * 676 (Daniel, 01/01/2027 : « Oui, ajoute-le ») — où écrire l'année dans une plage, même règle que l'app (utils/ux651.dart) :
 * jamais dans l'année en cours ; UNE seule fois quand les deux jours sont dans une même autre année (« 25 déc. – 28 déc. 2026 »,
 * « 2026년 12월 25일 – 12월 28일 » : en coréen et en japonais l'année ouvre la date) ; deux années différentes : les deux.
 */
export function spanYears676(startYear: number, endYear: number, lang?: string | null, now: Date = new Date()): [boolean, boolean] {
  const cur = now.getFullYear();
  if (startYear !== endYear) return [true, true];
  if (startYear === cur) return [false, false];
  return /^(ko|ja)/.test(short667(lang)) ? [true, false] : [false, true];
}
/** Année d'un jour du serveur (le jour écrit, sinon le jour UTC quand l'heure est minuit, sinon l'instant). null si illisible. */
const srvYear676 = (iso: unknown, day?: string | null): number | null => {
  const m = /^(\d{4})-\d{2}-\d{2}/.exec(String(day || "").trim());
  if (m) return Number(m[1]);
  const d = toDate667(iso);
  return !d ? null : d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 ? d.getUTCFullYear() : d.getFullYear();
};
/** « Dec 18 – Dec 20 » cette année · « 18 déc. – 20 déc. 2026 » une autre année ; un seul jour = une seule date. */
export function daySpan667(start: unknown, end: unknown, lang?: string | null, o: { startDay?: string | null; endDay?: string | null; now?: Date; sep?: string } = {}): string {
  const ys = srvYear676(start, o.startDay), ye = srvYear676(end, o.endDay);
  const one = (iso: unknown, day: string | null | undefined, y: number | null) => srvDay667(iso, lang, { day, year: y != null && y !== (o.now || new Date()).getFullYear() });
  if (ys == null) return one(end, o.endDay, ye);
  if (ye == null || srvDay667(start, lang, { day: o.startDay }) === srvDay667(end, lang, { day: o.endDay })) return one(start, o.startDay, ys);
  const [a, b] = spanYears676(ys, ye, lang, o.now);
  return `${srvDay667(start, lang, { day: o.startDay, year: a })}${o.sep || " – "}${srvDay667(end, lang, { day: o.endDay, year: b })}`;
}

// ── Distances et poids : miles et livres aux États-Unis, en anglais (même règle que l'app, utils/units657.dart) ──
const COUNTRY_KEY = "hps_account_country_667";
export function rememberAccountCountry667(v: unknown): void {
  const c = String(v ?? "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(c)) try { window.localStorage.setItem(COUNTRY_KEY, c); } catch { /* stockage refusé */ }
}
export function forgetAccount667(): void {
  forgetAccountCurrency667();
  try { window.localStorage.removeItem(COUNTRY_KEY); } catch { /* stockage refusé */ }
}
const US_ZONES = /^(America\/(New_York|Detroit|Kentucky\/|Indiana\/|Chicago|Menominee|North_Dakota\/|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak)|Pacific\/Honolulu)/;
/** Miles et livres ? Anglais ET États-Unis : pays du compte, sinon fuseau du navigateur. */
export function imperial667(lang?: string | null): boolean {
  if (short667(lang) !== "en" || typeof window === "undefined") return false;
  let c = "";
  try { c = window.localStorage.getItem(COUNTRY_KEY) || ""; } catch { /* stockage refusé */ }
  if (c) return c === "US";
  try { return US_ZONES.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ""); } catch { return false; }
}
const n1 = (v: number) => (v < 10 ? String(Number(v.toFixed(1))) : Math.round(v).toLocaleString("en-US"));
/** Texte d'interface déjà composé : « 12 km away » → « 7.5 mi away », « 300 m » → « 984 ft », « 12 kg » → « 26 lb ».
 *  Affichage seulement ; jamais sur un texte écrit par une personne. */
export function units667(text: string, lang?: string | null, force?: boolean): string {
  if (!text || !(force ?? imperial667(lang))) return text;
  const num = (s: string) => Number(s.replace(/,/g, ""));
  return text
    .replace(/(\d[\d,]*(?:\.\d+)?)(\s?)km\b/g, (_, v, s) => `${n1(num(v) * 0.621371)}${s || " "}mi`)
    .replace(/(\d[\d,]*(?:\.\d+)?)(\s?)m\b(?!\s*i)/g, (_, v, s) => `${Math.round(num(v) * 3.28084).toLocaleString("en-US")}${s || " "}ft`)
    .replace(/(\d[\d,]*(?:\.\d+)?)(\s?)kg\b/gi, (_, v, s) => `${n1(num(v) * 2.20462)}${s || " "}lb`);
}

// ── Poids et taille d'un animal : le serveur garde TOUJOURS des kg et des cm ; un compte américain (en anglais) lit et tape des
//    livres et des pouces. Mêmes règles et mêmes arrondis que l'app (Units657.weight, height, petField, petStore). ──
type Size667 = "weight" | "height";
const SIZE667 = { weight: { m: "kg", us: "lb", long: "lbs|pounds?", per: 2.20462 }, height: { m: "cm", us: "in", long: "inch(?:es)?", per: 0.393701 } } as const;
const bare667 = (raw: string, unit: string) => raw.trim().replace(new RegExp(`\\s*(?:${unit})\\.?$`, "i"), "").trim();
const dec667 = (s: string) => (/^\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : NaN);
/** « 12 » ou « 12 kg » → « 12 kg », « 26 lb » aux États-Unis. Un texte (« petit ») ressort tel quel. */
export function petSize667(raw: string, kind: Size667, lang?: string | null, force?: boolean): string {
  const u = SIZE667[kind], v = dec667(bare667(raw, u.m));
  if (!Number.isFinite(v)) return raw;
  return (force ?? imperial667(lang)) ? `${n1(v * u.per)} ${u.us}` : `${bare667(raw, u.m)} ${u.m}`;
}
/** Valeur du serveur → ce que montre le champ du formulaire (sans unité, elle est dans le libellé). */
export function petField667(stored: string, kind: Size667, lang?: string | null, force?: boolean): string {
  const u = SIZE667[kind];
  if (!(force ?? imperial667(lang)) || !Number.isFinite(dec667(bare667(stored, u.m)))) return stored;
  return bare667(petSize667(stored, kind, lang, true), u.us).replace(/,/g, "");
}
/** Ce qui a été tapé → kg ou cm pour le serveur ; champ non modifié = la valeur d'avant, telle quelle. 26 lb → « 11.79 ». */
export function petStore667(typed: string, stored: string, kind: Size667, lang?: string | null, force?: boolean): string {
  const raw = typed.trim(), u = SIZE667[kind];
  if (!(force ?? imperial667(lang)) || !raw) return raw;
  if (raw === petField667(stored, kind, lang, true)) return stored.trim();
  if (new RegExp(`\\d\\s*${u.m}\\.?$`, "i").test(raw)) return bare667(raw, u.m);
  const v = dec667(bare667(raw, `${u.long}|${u.us}`));
  return Number.isFinite(v) ? String(Number((kind === "weight" ? v / u.per : v * 2.54).toFixed(2))) : raw;
}
/** « Weight (kg) » → « Weight (lb) » ; « e.g. 12 » → « e.g. 26 ». */
export function petLabel667(label: string, kind: Size667, lang?: string | null, force?: boolean): string {
  if (!(force ?? imperial667(lang))) return label;
  const u = SIZE667[kind];
  return label.replace(`(${u.m})`, `(${u.us})`).replace(/\d+/, (n) => petField667(n, kind, lang, true));
}

/** Un texte cité entre les guillemets de la langue (même règle que l'app, nbsp655.dart › quote667). */
export function quote667(text: string, lang?: string | null): string {
  const t = String(text || "").trim();
  switch (short667(lang)) {
    case "fr": return `«\u00a0${t}\u00a0»`;
    case "de": return `„${t}“`;
    case "pl": return `„${t}”`;
    case "ja": return `「${t}」`;
    case "es": case "it": case "pt": return `«${t}»`;
    default: return `“${t}”`;
  }
}

/** Deux-points selon la langue : « Devise : » en français, « Currency: » ailleurs. */
export const colon667 = (lang?: string | null): string => (short667(lang) === "fr" ? "\u00a0: " : ": ");

/** Rayon de recherche en pastille : « 10 km », et aux États-Unis « 6 mi » (jamais « 6.2 mi » sur un bouton). */
export function radius667(km: number, lang?: string | null): string {
  return imperial667(lang) ? `${Math.max(1, Math.round(km * 0.621371))} mi` : `${km} km`;
}
