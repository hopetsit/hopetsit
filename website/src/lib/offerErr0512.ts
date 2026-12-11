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
    case "OFFER_REQUEST_CLOSED": return p("offer_err_closed", "field", true);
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
