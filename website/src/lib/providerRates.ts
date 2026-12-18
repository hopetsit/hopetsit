// 25/09/2026 (PawMap 584, point 8) — TARIFS d'un prestataire dans SA devise,
// forme pure (même règle que l'app, frontend/lib/views/map/pawmap_rates.dart) :
//   · gardien  : heure / jour / semaine / mois / visite (667 : facturée à ce tarif, donc montrée) + animal en plus ;
//   · promeneur : 30 min / 1 h / 2 h.
// Une ligne vide (absente, 0 ou négative) n'existe pas : jamais « 0 € ».
import { money667, pickCurrency667 } from "@/lib/fmt667";

export type ProviderRateSource = {
  currency?: string | null;
  hourlyRate?: number | null;
  dailyRate?: number | null;
  weeklyRate?: number | null;
  monthlyRate?: number | null;
  extraPetRate?: number | null;
  /** 620 — tarif d'UNE visite à domicile et sa durée (30 par défaut, ou 60 min). */
  visitRate?: number | null;
  visitDurationMinutes?: number | null;
  walkRates?: { durationMinutes?: number; basePrice?: number; currency?: string; enabled?: boolean }[] | null;
};

export type RateLine = { key: string; labelKey: string; value: number };

const pos = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function providerCurrency(src: ProviderRateSource): string {
  const w = (src.walkRates || []).find((r) => r?.currency);
  return pickCurrency667(src.currency, w?.currency);
}

export function providerRateLines(role: "sitter" | "walker", src: ProviderRateSource): RateLine[] {
  const out: RateLine[] = [];
  if (role === "walker") {
    const walk = (min: number) => pos((src.walkRates || []).find((r) => r && r.enabled !== false && Number(r.durationMinutes) === min)?.basePrice);
    const w30 = walk(30);
    const w60 = walk(60) ?? pos(src.hourlyRate);
    const w120 = walk(120);
    if (w30) out.push({ key: "30", labelKey: "prov_rate_30", value: w30 });
    if (w60) out.push({ key: "60", labelKey: "prov_rate_60", value: w60 });
    if (w120) out.push({ key: "120", labelKey: "prov_rate_120", value: w120 });
    // 667 — facturé chez le promeneur aussi (une fois par réservation) : montré comme chez le gardien, et comme dans l'app.
    const x = pos(src.extraPetRate);
    if (x && out.length) out.push({ key: "extra", labelKey: "prov_rate_extra_pet", value: x });
    return out;
  }
  const h = pos(src.hourlyRate), d = pos(src.dailyRate), wk = pos(src.weeklyRate), m = pos(src.monthlyRate), x = pos(src.extraPetRate);
  if (h) out.push({ key: "hour", labelKey: "prov_rate_hour", value: h });
  if (d) out.push({ key: "day", labelKey: "prov_rate_day", value: d });
  if (wk) out.push({ key: "week", labelKey: "prov_rate_week", value: wk });
  if (m) out.push({ key: "month", labelKey: "prov_rate_month", value: m });
  const v = pos(src.visitRate);
  if (v) out.push({ key: "visit", labelKey: Number(src.visitDurationMinutes) === 60 ? "prov_rate_visit_60" : "prov_rate_visit_30", value: v });
  if (x) out.push({ key: "extra", labelKey: "prov_rate_extra_pet", value: x });
  return out;
}

/** Prix d'entrée le plus parlant + son unité (clé i18n) : « 20 €/j », « 12 €/1 h ». */
export function providerFrom(role: "sitter" | "walker", src: ProviderRateSource): { value: number; unitKey: string } | null {
  const lines = providerRateLines(role, src);
  const pick = (k: string) => lines.find((l) => l.key === k);
  const order = role === "walker" ? [["30", "unit_30"], ["60", "unit_60"], ["120", "unit_120"]] : [["day", "unit_day"], ["hour", "unit_hour"], ["week", "unit_week"], ["month", "unit_month"], ["visit", "unit_visit"]];
  for (const [k, u] of order) {
    const l = pick(k);
    if (l) return { value: l.value, unitKey: u };
  }
  return null;
}

/** Montant dans la devise du prestataire, format compact (pas de ,00 inutile). */
export function formatMoney(value: number, currency: string, lang: string): string {
  return money667(value, currency, lang, { kind: "rate" });
}

/** 05/12/2026 (LEO, audit premium #12) — le propriétaire voit partout le prix QU'IL PAIE : tarif du prestataire
 *  + commission HoPetSit (20 %, 15 % pour un prestataire « Top »), même règle que le serveur
 *  (backend/src/utils/pricing.js, commissionRateForProvider). Arrondi au centime. */
export function ownerPays0512(value: number, isTop?: boolean | null): number {
  const rate = isTop === true ? 0.15 : 0.2;
  // 06/12 (ZOE) — exactement la formule du paiement (pricing.js calculatePricingBreakdown, via ownerPriceFrom655) :
  // base au centime, puis base + base × taux arrondi UNE fois avec toFixed(2). L'ancien Math.round(v × 1,15 × 100)
  // s'écartait d'un centime 2 191 fois sur 100 000 tarifs Top (0,01 → 1 000 €) : 1,10 € → 1,26 affiché, 1,27 payé.
  const b = Math.round((Number(value) || 0) * 100) / 100;
  if (!(b > 0)) return b;
  return parseFloat((b + b * rate).toFixed(2));
}
