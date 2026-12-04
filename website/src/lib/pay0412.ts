// 04/12/2026 — outils communs du lot « paiement » (analyse du 04/12, points A1, A3, A6).
// Un seul endroit pour : reconnaître « e-mail non vérifié », traduire un refus du serveur en phrase
// locale (jamais le texte anglais brut), et construire l'adresse de /pay avec le bon pays.
import { ApiError, apiErrorCode } from "@/lib/api";
import { countryForCurrency3110 } from "@/lib/cand3110";
import { p0412 } from "@/lib/i18n/pay0412";
import type { Lang } from "@/lib/i18n/langs";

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
  if (code === "ALREADY_PAID" || (e instanceof ApiError && e.status === 409)) return p0412(lang, "err_already_paid");
  return p0412(lang, "err_generic");
}

/** Adresse de la page de paiement sécurisée, avec le pays déduit de la devise (USD → US…) et `src=web` (mesure). */
export function payPageHref0412(o: { intentId: string; secret: string; currency: string; bookingId: string; amount?: number | null }): string {
  const currency = String(o.currency || "EUR").toUpperCase();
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
