// 09/12/2026 — comptes bancaires internationaux (Daniel : « vérifie que l'ajout
// d'IBAN étranger est compatible : USA, Corée, Japon, Pologne, Suisse, etc. »).
//
// Miroir PUR de backend/src/utils/bankAccount0912.js (et de
// frontend/lib/utils/bank_account0912.dart) : pour chaque pays de banque, les
// champs à demander et leur validation immédiate. Le serveur revalide tout et
// renvoie un code d'erreur par champ, affiché avec les mêmes messages.

export type BankFieldKind = "digits" | "alnum" | "select" | "iban";

export type BankField = {
  key: string;
  kind: BankFieldKind;
  min: number;
  max: number;
  options?: string[];
  padTo?: number;
  aba?: boolean;
  required: boolean;
};

export type BankScheme = {
  country: string;
  scheme: "iban" | "us_aba" | "ca_eft" | "kr_bank" | "jp_zengin" | "au_bsb" | "gb_local";
  currencies: string[];
  fields: BankField[];
  addressRequired: boolean;
  stateRequired: boolean;
  states: string[];
  holderScript: "latin" | "any" | "latin_or_katakana";
  ibanAlternative: boolean;
};

export const EURO_ZONE = [
  "AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT",
  "LU", "LV", "MT", "NL", "PT", "SI", "SK", "MC", "SM", "AD", "BG",
];
export const SEPA_NON_EURO = ["CH", "LI", "GB", "PL", "NO", "SE", "DK", "CZ", "HU", "RO", "IS"];
export const LOCAL_ONLY = ["US", "CA", "KR", "JP", "AU"];
export const IBAN_COUNTRIES = [...EURO_ZONE, ...SEPA_NON_EURO];

const TOP = ["FR", "US", "GB", "DE", "ES", "IT", "CH", "BE", "PL", "KR", "JP", "CA", "NL", "PT", "AU"];
export const SUPPORTED_COUNTRIES: string[] = [
  ...TOP,
  ...Array.from(new Set([...IBAN_COUNTRIES, ...LOCAL_ONLY])).filter((c) => !TOP.includes(c)).sort(),
];

const IBAN_CURRENCIES: Record<string, string[]> = {
  CH: ["CHF", "EUR"],
  LI: ["CHF", "EUR"],
  GB: ["GBP", "EUR"],
  PL: ["PLN", "EUR"],
};

export const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID",
  "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO",
  "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA",
  "PR", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
];
export const CA_PROVINCES = ["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"];

const POSTCODE: Record<string, RegExp> = {
  US: /^\d{5}(-\d{4})?$/,
  CA: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/,
  KR: /^\d{5}$/,
  JP: /^\d{3}-?\d{4}$/,
  AU: /^\d{4}$/,
  GB: /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s?\d[A-Za-z]{2}$/,
};

const IBAN_LENGTHS: Record<string, number> = {
  FR: 27, ES: 24, PT: 25, IT: 27, DE: 22, BE: 16, LU: 20, CH: 21, GB: 22,
  NL: 18, IE: 22, AT: 20, FI: 18, DK: 18, SE: 24, NO: 15, PL: 28,
  LI: 21, MC: 27, SM: 27, AD: 24, IS: 26, HR: 21, CZ: 24, SK: 24, SI: 19,
  HU: 28, RO: 24, BG: 22, GR: 27, CY: 28, MT: 31, EE: 20, LV: 21, LT: 20,
};

const f = (key: string, kind: BankFieldKind, min: number, max: number, extra: Partial<BankField> = {}): BankField => ({
  key, kind, min, max, required: true, ...extra,
});

const base = { addressRequired: false, stateRequired: false, states: [] as string[], holderScript: "latin" as const, ibanAlternative: false };

const LOCAL: Record<string, BankScheme> = {
  US: {
    ...base, country: "US", scheme: "us_aba", currencies: ["USD"],
    fields: [f("routingNumber", "digits", 9, 9, { aba: true }), f("accountNumber", "digits", 4, 17)],
    addressRequired: true, stateRequired: true, states: US_STATES,
  },
  CA: {
    ...base, country: "CA", scheme: "ca_eft", currencies: ["CAD"],
    fields: [f("institutionNumber", "digits", 3, 3), f("transitNumber", "digits", 5, 5), f("accountNumber", "digits", 7, 21)],
    addressRequired: true, stateRequired: true, states: CA_PROVINCES,
  },
  KR: {
    ...base, country: "KR", scheme: "kr_bank", currencies: ["KRW"],
    fields: [f("bankCode", "digits", 3, 3), f("accountNumber", "alnum", 7, 16)],
    addressRequired: true, holderScript: "any",
  },
  JP: {
    ...base, country: "JP", scheme: "jp_zengin", currencies: ["JPY"],
    fields: [
      f("bankCode", "digits", 4, 4),
      f("branchCode", "digits", 3, 3),
      f("accountNumber", "digits", 1, 7, { padTo: 7 }),
      f("accountCategory", "select", 0, 0, { options: ["Savings", "Checking"] }),
    ],
    addressRequired: true, holderScript: "latin_or_katakana",
  },
  AU: {
    ...base, country: "AU", scheme: "au_bsb", currencies: ["AUD"],
    fields: [f("bsb", "digits", 6, 6), f("accountNumber", "digits", 4, 9)],
    addressRequired: true,
  },
  GB: {
    ...base, country: "GB", scheme: "gb_local", currencies: ["GBP"],
    fields: [f("sortCode", "digits", 6, 6), f("accountNumber", "digits", 8, 8)],
    ibanAlternative: true,
  },
};

export function schemeFor(country: string, preferIban = false): BankScheme {
  const c = (country || "").trim().toUpperCase();
  const local = LOCAL[c];
  if (local && !(preferIban && local.ibanAlternative)) return local;
  return {
    ...base,
    country: c,
    scheme: "iban",
    currencies: IBAN_CURRENCIES[c] || ["EUR"],
    fields: [f("iban", "iban", 15, 34), f("bic", "alnum", 8, 11, { required: false })],
  };
}

export function defaultCurrency(s: BankScheme, wallet?: string | null): string {
  const w = (wallet || "").trim().toUpperCase();
  return s.currencies.includes(w) ? w : s.currencies[0];
}

export function isValidAba(value: string): boolean {
  const s = value.replace(/[\s-]/g, "");
  if (!/^\d{9}$/.test(s) || s === "000000000") return false;
  const d = s.split("").map(Number);
  const sum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8]);
  return sum % 10 === 0;
}

export function compact(v: string): string {
  return v.replace(/[\s-]/g, "").toUpperCase();
}

function ibanCheck(raw: string): { ok: boolean; country: string; checksum: boolean } {
  const s = raw.replace(/\s+/g, "").toUpperCase();
  const country = s.slice(0, 2);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(s)) return { ok: false, country, checksum: false };
  const len = IBAN_LENGTHS[country];
  if ((len && s.length !== len) || s.length < 15 || s.length > 34) return { ok: false, country, checksum: false };
  const moved = s.slice(4) + s.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const n = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const dg of n) rem = (rem * 10 + Number(dg)) % 97;
  }
  return { ok: rem === 1, country, checksum: rem !== 1 };
}

/** Code d'erreur d'un champ (mêmes codes que le serveur), ou null. */
export function validateField(fd: BankField, raw: string, country = ""): string | null {
  if (fd.kind === "select") {
    if (!raw.trim()) return "required";
    return fd.options?.includes(raw) ? null : "option_invalid";
  }
  if (fd.kind === "iban") {
    if (!raw.trim()) return "required";
    const r = ibanCheck(raw);
    if (!r.ok) return r.checksum ? "iban_checksum" : "iban_format";
    if (country && r.country !== country.toUpperCase()) return "iban_country_mismatch";
    return null;
  }
  const v = compact(raw);
  if (!v) return fd.required ? "required" : null;
  if (fd.key === "bic") return /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v) ? null : "bic_format";
  const re = fd.kind === "digits" ? /^\d+$/ : /^[A-Z0-9]+$/;
  if (!re.test(v)) return fd.kind === "digits" ? "digits_only" : "alnum_only";
  if (v.length < (fd.min || 1) || (fd.max > 0 && v.length > fd.max)) return "length";
  if (fd.aba && !isValidAba(v)) return "aba_checksum";
  return null;
}

const LATIN_NAME = /^[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ .,'’-]*$/;
const KATAKANA_NAME = /^[゠-ヿｦ-ﾟ　 ・ー]+$/;

export function validateHolder(raw: string, s: BankScheme): string | null {
  const n = raw.trim().replace(/\s+/g, " ");
  if (n.length < 2) return "holder_required";
  if (n.length > 200) return "holder_too_long";
  if (s.scheme !== "iban" && s.holderScript === "latin_or_katakana" && !(LATIN_NAME.test(n) || KATAKANA_NAME.test(n))) {
    return "holder_script_jp";
  }
  return null;
}

export function validatePostcode(country: string, raw: string, required: boolean): string | null {
  const v = raw.trim();
  if (!v) return required ? "required" : null;
  const re = POSTCODE[country.toUpperCase()];
  return re && !re.test(v) ? "postcode_format" : null;
}

export function normalized(fd: BankField, raw: string): string {
  if (fd.kind === "select") return raw;
  let v = compact(raw);
  if (fd.padTo && v && v.length < fd.padTo) v = v.padStart(fd.padTo, "0");
  return v;
}

export function flag(iso: string): string {
  const c = (iso || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return "🏦";
  return String.fromCodePoint(...Array.from(c).map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

/** Corps de PUT /iban (format du 09/12 ; anciens noms aussi pour l'IBAN). */
export function buildBody(
  s: BankScheme,
  holder: string,
  currency: string,
  values: Record<string, string>,
  address?: Record<string, string> | null,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    bankCountry: s.country,
    accountHolder: holder.trim().replace(/\s+/g, " "),
    accountCurrency: currency,
  };
  for (const fd of s.fields) {
    const v = normalized(fd, values[fd.key] || "");
    if (v) body[fd.key] = v;
  }
  if (s.scheme === "iban") {
    body.ibanHolder = body.accountHolder;
    if (body.iban) body.ibanNumber = body.iban;
    body.ibanBic = body.bic || "";
  }
  if (address && Object.values(address).some((v) => v.trim())) {
    body.address = Object.fromEntries(Object.entries(address).map(([k, v]) => [k, v.trim()]));
  }
  return body;
}
