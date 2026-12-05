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
