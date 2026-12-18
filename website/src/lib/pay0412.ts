// 04/12/2026 — outils communs du lot « paiement » (analyse du 04/12, points A1, A3, A6).
// Un seul endroit pour : reconnaître « e-mail non vérifié », traduire un refus du serveur en phrase
// locale (jamais le texte anglais brut), et construire l'adresse de /pay avec le bon pays.
import { ApiError, apiErrorCode } from "@/lib/api";
import { countryForCurrency3110 } from "@/lib/cand3110";
import { p0412 } from "@/lib/i18n/pay0412";
import type { Lang } from "@/lib/i18n/langs";
import { pickCurrency667 } from "./fmt667";
import { payRefusal667 } from "./payState667";
import { pay667 } from "./i18n/pay667";

/** 403 EMAIL_NOT_VERIFIED de POST /bookings/:id/create-payment-intent (middleware requireVerifiedEmail). */
export function isEmailNotVerified0412(e: unknown): boolean {
  return apiErrorCode(e) === "EMAIL_NOT_VERIFIED";
}

/** 400 « Payment can only be initiated for agreed or accepted bookings » : réservation libérée ou annulée entre-temps. */
export function isBookingReleased0412(e: unknown): boolean {
  return e instanceof ApiError && e.status === 400 && /payment can only be initiated/i.test(e.message || "");
}

/** Panne réseau (lib/api : statut 0). */
export function isNetworkError0412(e: unknown): boolean {
  return e instanceof ApiError && e.status === 0;
}

/**
 * Refus de create-payment-intent → phrase dans la langue du propriétaire.
 * `where` : "list" = la liste des candidats est sous les yeux (elle est rechargée par l'appelant) ;
 * "page" = /pay, /bookings, /posts : la phrase envoie vers « mes demandes ».
 */
export function payIntentErrorText0412(lang: Lang, e: unknown, where: "list" | "page" = "page"): string {
  if (isNetworkError0412(e)) return p0412(lang, "err_network");
  if (isBookingReleased0412(e)) return p0412(lang, where === "list" ? "err_released" : "err_released_go");
  const code = apiErrorCode(e);
  // 667 — avant, TOUT refus 409 se lisait « déjà payée » : un paiement encore en cours à la banque l'affichait aussi.
  const r = payRefusal667(e);
  if (r === "processing") return pay667(lang, "wait_t");
  if (r === "unknown") return `${pay667(lang, "unknown_t")}. ${pay667(lang, "unknown_s")}`;
  if (r === "busy") return pay667(lang, "busy");
  // Devises différentes : le serveur envoie déjà la phrase dans la langue du propriétaire.
  if (code === "CURRENCY_MISMATCH" && e instanceof ApiError && e.message && !/^request failed/i.test(e.message)) return e.message;
  if (r === "already" || code === "ALREADY_PAID" || (e instanceof ApiError && /already (been )?(paid|completed)/i.test(e.message || ""))) return p0412(lang, "err_already_paid");
  return p0412(lang, "err_generic");
}

/** Adresse de la page de paiement sécurisée, avec le pays déduit de la devise (USD → US…) et `src=web` (mesure). */
export function payPageHref0412(o: { intentId: string; secret: string; currency: string; bookingId: string; amount?: number | null }): string {
  const currency = pickCurrency667(o.currency);
  const qs = new URLSearchParams({
    intent: o.intentId,
    secret: o.secret,
    currency,
    country: countryForCurrency3110(currency),
    purpose: "booking",
    booking: o.bookingId,
    src: "web",
  });
  if (typeof o.amount === "number" && o.amount > 0) qs.set("amount", String(o.amount));
  return `/pay?${qs.toString()}`;
}

/** 667 — carte DÉJÀ débitée (PAYMENT_ALREADY_SUCCEEDED) : la page de retour confirme CE paiement, sans en créer un autre. */
export function payDoneHref667(bookingId: string, intentId: string): string {
  return `/pay/done?${new URLSearchParams({ status: "success", purpose: "booking", booking: bookingId, id: intentId, src: "web" }).toString()}`;
}
/** 667 — la banque n'a pas fini : /pay attend et relit l'état, sans créer de nouveau paiement. */
export const payWaitHref667 = (bookingId: string): string => `/pay?bookingId=${encodeURIComponent(bookingId)}&attente=1`;
