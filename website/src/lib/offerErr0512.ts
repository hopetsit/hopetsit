// 05/12/2026 (LEO, audit premium P1 n°4) — « Proposer mon prix » : un message par code du serveur
// (services/priceOffer2211.createOffer) et l'action qui va avec. « Réessaie dans un instant » n'est
// plus affiché que pour le réseau / une panne du serveur : le seul cas où réessayer a un sens.

/** none : rien d'autre · field : fermer le champ · talk : bouton « Lui parler » · reload : relire la carte ·
 *  dates : ouvrir les dates de la demande. `hideLink` : le lien « Proposer mon prix » disparaît de la carte. */
export type OfferErrAct0512 = "none" | "field" | "talk" | "reload" | "dates";
export type OfferErrPlan0512 = { key: string; act: OfferErrAct0512; hideLink: boolean; retry: boolean };

export function offerErrPlan0512(code: string, status: number | null, details?: Record<string, unknown> | null): OfferErrPlan0512 {
  const reason = details && typeof details.reason === "string" ? details.reason : "";
  const p = (key: string, act: OfferErrAct0512 = "none", hideLink = false): OfferErrPlan0512 => ({ key, act, hideLink, retry: false });
  switch (code) {
    case "OFFER_TOO_LOW": return p("offer_err_low");
    case "OFFER_NOT_LOWER": return p("offer_err_high");
    // 661 — hausse permise (canRaise) : même montant, ou au-dessus du plafond maxAmount.
    case "OFFER_SAME": return p("offer_err_same");
    case "OFFER_TOO_HIGH": return p("offer_err_too_high");
    case "OFFER_INVALID": return p("offer_err_invalid");
    case "OFFER_LIMIT":
      if (reason === "pending") return p("offer_err_wait", "field", true);
      if (reason === "max") return p("offer_err_max", "talk", true);
      if (reason === "negotiated") return p("offer_err_agreed", "reload", true);
      return p("offer_err_limit", "field", true);
    case "DATES_REQUIRED": return p("offer_err_dates", "dates");
    case "OFFER_NO_PRICE": return reason === "price_outdated" ? p("offer_err_outdated", "reload") : p("offer_err_noprice", "talk", true);
    // 663 (lot PRIX) — créneau terminé / demande déjà réservée et payée avec quelqu'un d'autre : dit en clair
    // (clés `prix663_*` = mots de l'app, lib/i18n/app663.ts) ; autre raison : message d'avant.
    case "OFFER_REQUEST_CLOSED":
      if (reason === "slot_over" || reason === "past") return p("prix663_oe_slot_over", "field", true);
      if (reason === "reserved") return p("prix663_oe_reserved", "field", true);
      return p("offer_err_closed", "field", true);
    // 663 — un paiement est en cours de vérification : le prix ne change pas pendant ce temps (réessayer a un sens).
    case "OFFER_PAYMENT_IN_PROGRESS": return { key: "prix663_oe_paying", act: "none", hideLink: false, retry: true };
    // 663 — réservation déjà payée : le prix ne change plus.
    case "OFFER_ALREADY_PAID": return p("prix663_oe_paid", "reload", true);
    case "OFFER_NOT_PENDING": return p("offer_err_gone", "reload", true);
    case "BLOCKED": return p("offer_err_blocked", "field", true);
    case "OFFER_DISABLED": return p("offer_err_off", "field", true);
    case "NOT_FOUND": case "FORBIDDEN": case "INVALID_ID": case "OWNER_REQUIRED": return p("offer_err_missing", "reload", true);
    default: break;
  }
  // 400 / 404 sans code (identifiant illisible) : la candidature n'existe plus, réessayer ne changera rien.
  if (status === 400 || status === 403 || status === 404) return p("offer_err_missing", "reload", true);
  // Réseau (pas de statut), 5xx, code inconnu : le seul cas où « Réessaie dans un instant » est vrai.
  return { key: "offer_err", act: "none", hideLink: false, retry: true };
}

// 661 (10/12/2026, Daniel : « 6 € → 8 € refusé ») — bornes de « Proposer un autre prix », lues dans la vue du serveur
// (services/priceOffer2211.ownerView). `raise` vrai : hausse ET baisse entre min et max (maxAmount) ; sinon (serveur
// pas encore allumé, ou canRaise absent) : règle d'avant, strictement sous le total actuel. Même logique que l'app
// (cand644.dart → offerBounds661 / offerLocalCheck644).
export type OfferBounds661 = { raise: boolean; min: number | null; max: number | null; current: number | null };

export function offerBounds661(
  view: { canRaise?: boolean; maxAmount?: number | null; minAmount?: number | null; currentTotal?: number | null } | null | undefined,
  total: number | null,
): OfferBounds661 {
  const current = view?.currentTotal ?? total ?? null;
  const raise = view?.canRaise === true && typeof view.maxAmount === "number" && view.maxAmount > 0;
  return { raise, min: view?.minAmount ?? null, max: raise ? (view!.maxAmount as number) : current, current };
}

/** Code d'erreur local AVANT l'envoi ('' = le montant peut partir). Le serveur tranche de toute façon. */
export function offerLocalCheck661(amount: number, b: OfferBounds661): string {
  if (b.raise && b.max != null) {
    if (b.current != null && Math.abs(amount - b.current) < 0.005) return "OFFER_SAME";
    if (amount > b.max + 0.0001) return "OFFER_TOO_HIGH";
    if (b.min != null && amount < b.min) return "OFFER_TOO_LOW";
    return "";
  }
  if (b.max != null && amount >= b.max) return "OFFER_NOT_LOWER";
  if (b.min != null && amount < b.min) return "OFFER_TOO_LOW";
  return "";
}

/** Ce que toucherait le prestataire pour un TOTAL proposé : total ÷ (1 + taux), taux inchangé lu sur le prix actuel
 *  (total ÷ base − 1), sinon 20 % — même formule que le serveur (priceOffer2211.negotiatedPricing). Won / yen à l'unité. */
export function offerNet661(
  pricing: { basePrice?: number | null; totalPrice?: number | null } | null | undefined,
  amount: number,
  currency: string,
): number | null {
  if (!Number.isFinite(amount) || !(amount > 0)) return null;
  const t = pricing?.totalPrice, b = pricing?.basePrice;
  const rate = typeof t === "number" && typeof b === "number" && b > 0 && t >= b ? t / b - 1 : 0.2;
  const net = amount / (1 + rate);
  const cur = currency.toUpperCase();
  return cur === "KRW" || cur === "JPY" ? Math.round(net) : Math.round(net * 100 + 1e-9) / 100;
}

// ───────────────────────── 663 (G7 du contrôle de ZOE) — MÊME BASE QU'À LA PUBLICATION ─────────────────────────
// Décision de BOB, d'après le cahier de Daniel (« La base reste le prix publié par le propriétaire… 6 € → 8 € ») :
// à la publication, « Ton prix » = ce que touche le promeneur (6 €) et le propriétaire paie 7,20 €. Dans « Propose
// ton prix », on tape donc aussi le prix POUR LE PRESTATAIRE ; le site ajoute les frais et envoie le TOTAL.
// LE SERVEUR NE CHANGE PAS : POST /applications/:id/price-offer { amount } reçoit et garde le total, ses bornes
// (`minAmount` / `maxAmount`) sont des totaux. Jumeau de l'app (frontend/lib/views/pet_owner/posts/widgets/
// cand644.dart : offerRate663, offerSplit663, offerTotalFromBase663, offerBoundsBase663, offerPriceLabel663) et du
// serveur (services/priceOffer2211 : negotiatedPricing, split663). Fonctions PURES, sans import : testées par
// scripts/test-prix663g7.mjs contre les VRAIES fonctions du serveur.

export type OfferView663 = {
  v663?: boolean; rate?: number | null; canRaise?: boolean;
  minAmount?: number | null; maxAmount?: number | null; currentTotal?: number | null; currentBase?: number | null;
  amount?: number | null; offerBase?: number | null; currency?: string;
} | null | undefined;
export type OfferPricing663 = { basePrice?: number | null; totalPrice?: number | null; platformFeePercentage?: number | null } | null | undefined;
export type OfferSplit663 = { base: number; fee: number; total: number };

const UNIT_CURRENCIES_663 = new Set(["KRW", "JPY"]);
/** Devise sans centimes (won, yen) : tout se compte à l'unité. */
export function isUnitCurrency663(currency: string | null | undefined): boolean {
  return UNIT_CURRENCIES_663.has(String(currency || "").toUpperCase());
}
/** Arrondi d'un montant : au centime, à l'unité pour le won et le yen (comme utils/currency.roundMajor du serveur). */
export function round663(v: number, currency: string | null | undefined): number {
  return isUnitCurrency663(currency) ? Math.round(v) : Math.round(v * 100 + 1e-9) / 100;
}

/** Le champ « Propose ton prix » demande-t-il le prix pour le prestataire ? Oui dès que le serveur parle le contrat
 *  663 (il donne le taux de commission). Serveur plus ancien, ou NEXT_PUBLIC_OFFER_BASE_663=total : le total, comme
 *  avant. */
export function offerInBase663(view: OfferView663, flag: string | null | undefined = process.env.NEXT_PUBLIC_OFFER_BASE_663): boolean {
  return view?.v663 === true && String(flag || "").trim().toLowerCase() !== "total";
}

/** Taux de commission d'une candidature : celui que dit le serveur (`rate`), sinon lu sur le prix actuel
 *  (total ÷ base − 1), sinon `platformFeePercentage`, sinon 20 %. Jamais modifié par une proposition. */
export function offerRate663(view: OfferView663, pricing?: OfferPricing663): number {
  const r = view?.rate;
  if (typeof r === "number" && r >= 0 && r <= 1) return r;
  const t = pricing?.totalPrice, b = pricing?.basePrice;
  if (typeof t === "number" && typeof b === "number" && b > 0 && t >= b) return t / b - 1;
  const pct = pricing?.platformFeePercentage;
  if (typeof pct === "number" && pct >= 0 && pct <= 100) return pct / 100;
  return 0.2;
}

/** Montant saisi → nombre : « 8 », « 9,60 », « 7.77 », « 1 200 » ; null si vide, illisible ou ≤ 0. Won et yen (pas de
 *  centimes) : « 12,000 » et « 12.000 » se lisent 12 000 (un séparateur de milliers, jamais des décimales). */
export function parseOffer663(raw: string | null | undefined, currency?: string | null): number | null {
  // \s couvre aussi les espaces insécables (U+00A0, U+202F) que certains claviers posent dans « 1 200 ».
  let s = String(raw ?? "").trim().replace(/\s/g, "");
  if (isUnitCurrency663(currency) && /^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, "");
  s = s.replace(",", ".").replace(/[^0-9.]/g, "");
  if (!s) return null;
  const v = Number(s);
  if (!Number.isFinite(v) || !(v > 0)) return null;
  const out = round663(v, currency);
  return out > 0 ? out : null;
}

/** Décomposition d'un TOTAL, identique au serveur (negotiatedPricing / split663) : prestation = arrondi(total ÷
 *  (1 + taux)), frais = total − prestation. null si le montant est vide. À 20 % : 9,60 → 8,00 + 1,60. */
export function offerSplit663(total: number | null | undefined, rate: number, currency: string | null | undefined): OfferSplit663 | null {
  if (total == null || !Number.isFinite(total) || !(total > 0)) return null;
  const t = round663(total, currency);
  const base = round663(t / (1 + rate), currency);
  return { base, fee: round663(t - base, currency), total: t };
}

/** TOTAL (frais compris) à envoyer au serveur pour un prix de prestation : arrondi(prestation × (1 + taux)).
 *  « 8 € » à 20 % : 9,60 €. Aller-retour garanti : le serveur redécoupe ce total en arrondi(total ÷ (1 + taux)) =
 *  la prestation tapée, exactement (l'écart avant arrondi ne dépasse jamais 0,5 ÷ (1 + taux) < 0,5 centime). */
export function offerTotalFromBase663(base: number | null | undefined, rate: number, currency: string | null | undefined): number | null {
  if (base == null || !Number.isFinite(base) || !(base > 0)) return null;
  const b = round663(base, currency);
  if (!(b > 0)) return null;
  return round663(b * (1 + rate), currency);
}

/** Ce qui sera affiché AVANT l'envoi quand on tape le prix de la prestation : exactement ce que le serveur
 *  enregistrera pour le total envoyé. « 8 » → 8,00 + 1,60 = 9,60. */
export function offerSplitFromBase663(base: number | null | undefined, rate: number, currency: string | null | undefined): OfferSplit663 | null {
  return offerSplit663(offerTotalFromBase663(base, rate, currency), rate, currency);
}

/** Le plus PETIT prix de prestation dont le total atteint `minTotal` (borne basse du serveur, un total). */
export function baseAtLeast663(minTotal: number | null | undefined, rate: number, currency: string | null | undefined): number | null {
  if (minTotal == null || !(minTotal > 0)) return null;
  const step = isUnitCurrency663(currency) ? 1 : 0.01;
  const total = (b: number) => offerTotalFromBase663(b, rate, currency) ?? 0;
  let b = round663(minTotal / (1 + rate), currency);
  for (let i = 0; i < 4 && total(b) < minTotal - 1e-9; i += 1) b = round663(b + step, currency);
  for (let i = 0; i < 4 && b - step > 0; i += 1) {
    const lower = round663(b - step, currency);
    if (total(lower) < minTotal - 1e-9) break;
    b = lower;
  }
  return b;
}

/** Le plus GRAND prix de prestation dont le total ne dépasse pas `maxTotal` (plafond du serveur, un total). */
export function baseAtMost663(maxTotal: number | null | undefined, rate: number, currency: string | null | undefined): number | null {
  if (maxTotal == null || !(maxTotal > 0)) return null;
  const step = isUnitCurrency663(currency) ? 1 : 0.01;
  const total = (b: number) => offerTotalFromBase663(b, rate, currency);
  let b = round663(maxTotal / (1 + rate), currency);
  for (let i = 0; i < 4 && b > step && (total(b) ?? 0) > maxTotal + 1e-9; i += 1) b = round663(b - step, currency);
  for (let i = 0; i < 4; i += 1) {
    const t1 = total(round663(b + step, currency));
    if (t1 == null || t1 > maxTotal + 1e-9) break;
    b = round663(b + step, currency);
  }
  return b;
}

/** Bornes de la saisie exprimées en PRIX DE PRESTATION (les bornes du serveur sont des totaux) et prestation
 *  actuelle. « Entre 2,88 € et 21,60 € » (totaux) devient « entre 2,40 € et 18,00 € ». Baisse seule : « moins de »
 *  la prestation actuelle. */
export function offerBoundsBase663(view: OfferView663, total: number | null, pricing: OfferPricing663, currency: string | null | undefined): OfferBounds661 {
  const t = offerBounds661(view, total);
  const rate = offerRate663(view, pricing);
  const cb = view?.currentBase;
  const current = typeof cb === "number" && cb > 0 ? cb : offerSplit663(t.current, rate, currency)?.base ?? null;
  return { raise: t.raise, min: baseAtLeast663(t.min, rate, currency), max: t.raise ? baseAtMost663(t.max, rate, currency) : current, current };
}

/** Une proposition dite dans la base où elle a été tapée : la prestation, et le total à côté. `base` : la valeur du
 *  serveur (`offerBase`) quand il la donne, sinon la formule. null sans montant. */
export function offerBaseOf663(view: OfferView663, pricing: OfferPricing663, currency: string | null | undefined): OfferSplit663 | null {
  const amount = view?.amount;
  if (typeof amount !== "number" || !(amount > 0)) return null;
  const s = offerSplit663(amount, offerRate663(view, pricing), currency);
  if (!s) return null;
  const ob = view?.offerBase;
  return typeof ob === "number" && ob > 0 ? { base: ob, fee: round663(s.total - ob, currency), total: s.total } : s;
}
