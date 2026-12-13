// /pay/done — landing page hit at the end of the Airwallex Hosted Payment
// Page flow.
//
// v23.1 part 146 — extension web :
//   Quand le paiement vient de la boutique web (/boutique), on relaie
//   `purpose=subscription|boost|mapboost` + `plan` ou `tier` + `id`
//   dans l'URL. Cette page appelle automatiquement le bon endpoint
//   /confirm pour activer la souscription / le boost côté backend, puis
//   redirige vers /boutique (avec confirmation visuelle) ou /dashboard.
//
// Sans `purpose` (cas mobile app classique), comportement legacy : la
// webview détecte cette URL et la ferme.

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import {
  ApiError,
  BoostTier,
  confirmBoost,
  confirmBookingPayment,
  createBookingPaymentIntent,
  confirmMapBoost,
  confirmSubscription,
} from "@/lib/api";
// 1011 (ZOE, ordre de Daniel « les pages ne sont pas à jour dans les autres langues ») — textes en 9 langues.
import { useT } from "@/lib/i18n/LanguageProvider";
import { g1011 } from "@/lib/i18n/langues1011";
// 04/12/2026 (analyse des paiements, « Mesure ») — cette page n'envoyait aucun repère et la mesure retire `?status=` :
// un paiement fait par la page de repli était invisible. Repères pay_ok / pay_echec / pay_annule (suffixe _app quand
// la page est ouverte par l'app, sans `src=web`) ; pay_ok d'une réservation porte montant, devise et id de
// réservation pour le Purchase du pixel Meta (jamais envoyés à notre serveur).
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { p0412 } from "@/lib/i18n/pay0412";
import { payPageHref0412 } from "@/lib/pay0412";

type Status = "success" | "fail" | "cancel" | "unknown";
type Purpose = "" | "subscription" | "boost" | "mapboost" | "pawspot" | "booking";

const PURPOSE_LABEL: Record<Exclude<Purpose, "">, string> = {
  subscription: "abonnement Premium",
  boost: "boost annonce",
  mapboost: "PawSpot (visibilité carte)",
  booking: "réservation",
  pawspot: "abonnement PawSpot",
};

export default function PayDonePage() {
  const { lang } = useT();
  const g = (k: string) => g1011(lang, k);
  const [status, setStatus] = useState<Status>("unknown");
  const [intentId, setIntentId] = useState<string>("");
  const [purpose, setPurpose] = useState<Purpose>("");
  const [planOrTier, setPlanOrTier] = useState<string>("");
  const [bookingId, setBookingId] = useState<string>("");
  const [currency, setCurrency] = useState<string>("EUR");
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const measuredRef = useRef(false);
  const attemptedRef = useRef(false);
  // 05/12 (LEO, audit P2 n°8 / #10) — « Réessayer » sur un paiement annulé ou refusé : une NOUVELLE intention pour la
  // MÊME réservation (même appel que « Payer » de /bookings), puis la page de paiement. Achat boutique : retour à /boutique.
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const [amountParam, setAmountParam] = useState<number | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const s = (url.searchParams.get("status") || "").toLowerCase();
    if (!measuredRef.current && (s === "success" || s === "fail" || s === "cancel")) {
      measuredRef.current = true;
      const web = url.searchParams.get("src") === "web";
      const label = `${s === "success" ? "pay_ok" : s === "fail" ? "pay_echec" : "pay_annule"}${web ? "" : "_app"}`;
      const amount = Number(url.searchParams.get("amount") || "");
      const bk = url.searchParams.get("booking") || "";
      const isBk = (url.searchParams.get("purpose") || "") === "booking";
      trackSiteEvent("cta_click", {
        label,
        ...(s === "success" && web && isBk && bk ? { eventId: bk } : {}),
        ...(s === "success" && web && isBk && Number.isFinite(amount) && amount > 0
          ? { value: amount, currency: (url.searchParams.get("currency") || "EUR").toUpperCase() }
          : {}),
      });
    }
    if (s === "success" || s === "fail" || s === "cancel") {
      setStatus(s as Status);
    } else {
      setStatus("unknown");
    }
    const id =
      url.searchParams.get("id") ||
      url.searchParams.get("paymentIntent") ||
      url.searchParams.get("paymentIntentId") ||
      "";
    setIntentId(id);

    const p = (url.searchParams.get("purpose") || "") as Purpose;
    setPurpose(p);
    setPlanOrTier(
      url.searchParams.get("plan") || url.searchParams.get("tier") || "",
    );
    // Paiement d'une réservation : l'id du booking est relayé sous `booking`.
    setBookingId(url.searchParams.get("booking") || "");
    setCurrency(url.searchParams.get("currency") || "EUR");
    const am = Number(url.searchParams.get("amount") || "");
    setAmountParam(Number.isFinite(am) && am > 0 ? am : null);
  }, []);

  // v23.1 part 146 — auto-confirmation backend.
  // Quand status=success ET on a un purpose/intent → on appelle l'endpoint
  // /confirm pour activer la subscription/boost (ou marquer la réservation
  // payée) côté DB. Les achats abo/boost ont besoin du plan/tier ; le booking
  // n'a besoin que de l'intentId + l'id de la réservation.
  useEffect(() => {
    if (status !== "success" || !purpose || !intentId) return;
    if (purpose === "booking") {
      if (!bookingId) return;
    } else if (!planOrTier) {
      return;
    }
    if (confirming || confirmed) return;
    // 04/12 — UNE seule série d'essais par affichage : avant, un échec remettait `confirming` à false, l'effet
    // repartait et rappelait le serveur sans fin (l'écran clignotait entre « activation » et l'erreur).
    if (attemptedRef.current) return;
    attemptedRef.current = true;

    setConfirming(true);
    setConfirmError(null);

    (async () => {
      // 04/12 — le paiement A RÉUSSI chez Airwallex : si notre confirmation échoue (réseau, serveur qui se réveille),
      // on réessaie deux fois, puis on affiche « Paiement reçu, on finalise » — jamais « échec », jamais le texte
      // anglais du serveur. La confirmation est idempotente et le webhook serveur la fait aussi de son côté.
      const once = async () => {
        if (purpose === "booking") {
          // POST /bookings/:id/confirm-payment/:paymentIntentId — le backend
          // retrieve le PI Airwallex et marque la réservation payée si SUCCEEDED
          // (idempotent avec le webhook).
          await confirmBookingPayment(bookingId, intentId);
        } else if (purpose === "subscription") {
          await confirmSubscription(planOrTier, intentId, currency);
        } else if (purpose === "boost") {
          await confirmBoost(planOrTier as BoostTier, intentId, currency);
        } else if (purpose === "mapboost") {
          await confirmMapBoost(planOrTier as BoostTier, intentId, currency);
        } else if (purpose === "pawspot") {
          // v23.1.390 — abo PawSpot acheté depuis le site.
          const { confirmPawSpot } = await import("@/lib/api");
          await confirmPawSpot(planOrTier, intentId);
        }
      };
      let ok = false;
      // 04/12 (ZOE) — « non payé » CERTAIN : le serveur a relu l'intention chez Airwallex et répond 400 avec son
      // état (elle attend encore une carte, est annulée, a échoué ou a expiré). Si c'est encore vrai au DERNIER
      // essai, rien n'a été débité : on n'écrit pas « Paiement reçu », on affiche l'échec ordinaire.
      let notPaid = false;
      for (let i = 0; i < 3 && !ok; i += 1) {
        try {
          await once();
          ok = true;
        } catch (e) {
          const d = e instanceof ApiError && e.status === 400 && e.details && typeof e.details === "object" ? (e.details as { status?: unknown }) : null;
          notPaid = purpose === "booking" && !!d && ["requires_payment_method", "cancelled", "failed", "expired"].includes(String(d.status || "").toLowerCase());
          if (i < 2) await new Promise((r) => window.setTimeout(r, 2500));
        }
      }
      if (ok) setConfirmed(true);
      else if (notPaid) {
        trackSiteEvent("cta_click", { label: "pay_confirm_non_paye" });
        setStatus("fail");
      } else {
        trackSiteEvent("cta_click", { label: "pay_confirm_ko" });
        setConfirmError("ko");
      }
      setConfirming(false);
    })();
  }, [status, purpose, intentId, planOrTier, bookingId, currency, confirming, confirmed]);

  const isOk = status === "success";
  const purposeLabel = purpose ? PURPOSE_LABEL[purpose] : null;
  const isBooking = purpose === "booking";
  // Où renvoyer l'utilisateur après l'achat (booking → /bookings).
  const primaryHref = isBooking ? (isOk && bookingId ? `/bookings?id=${encodeURIComponent(bookingId)}` : "/bookings?vue=demandes") : "/boutique"; // 664 : payé = le rendez-vous ; sinon il reste dans Demandes
  const primaryLabel = isBooking ? g("paydone_my_bookings") : g("paydone_back_shop");
  const canRetry = (status === "cancel" || status === "fail") && (isBooking ? !!bookingId : !!purposeLabel);
  async function retryPay() {
    if (retrying) return;
    trackSiteEvent("cta_click", { label: `pay_reessayer_${status}` });
    if (!isBooking) { router.push("/boutique"); return; }
    setRetrying(true);
    try {
      const intent = await createBookingPaymentIntent(bookingId);
      if (!intent.clientSecret || !intent.paymentIntentId) throw new Error("no_intent");
      const cur = String(intent.currency || currency || "EUR").toUpperCase();
      router.push(payPageHref0412({ intentId: intent.paymentIntentId, secret: intent.clientSecret, currency: cur, bookingId, amount: amountParam }));
    } catch (e) {
      // Session perdue, e-mail à vérifier, réservation libérée… : /bookings sait expliquer chaque cas et relancer « Payer ».
      if (e instanceof ApiError && e.status === 401) router.push(`/login?redirect=${encodeURIComponent("/bookings?vue=demandes")}`);
      else router.push("/bookings?vue=demandes");
    }
  }

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 text-center">
      <div className="mt-8 mb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="HoPetSit" width={64} height={64} className="rounded-2xl" />
      </div>

      {isOk ? (
        <>
          {confirming ? (
            <>
              <p className="text-lg font-semibold text-ink">{g("paydone_activating")}</p>
              <p className="mt-2 text-sm text-ink-muted">
                {g(purposeLabel ? `paydone_act_${purpose}` : "paydone_act_generic")}
              </p>
              <div className="mt-6 h-2 w-48 overflow-hidden rounded-full bg-bg-soft">
                <div className="h-full w-1/3 animate-pulse bg-walker" />
              </div>
            </>
          ) : confirmError ? (
            <>
              <p className="text-2xl font-display font-extrabold text-walker" data-paydone-finalizing="">{p0412(lang, "done_received")}</p>
              <p className="mt-3 max-w-md text-sm text-ink-muted">
                {p0412(lang, isBooking ? "done_finalizing_booking" : "done_finalizing_shop")}
              </p>
            </>
          ) : (
            <>
              <p className="text-2xl font-display font-extrabold text-walker">
                {purposeLabel ? g(`paydone_ok_${purpose}`) : g("paydone_app_received")}
              </p>
              <p className="mt-2 text-sm text-ink-muted">
                {/* 04/12 — réservation : plus « retourne à la boutique », mais ce qui se passe et où aller. */}
                {isBooking
                  ? p0412(lang, "done_booking_thanks")
                  : purposeLabel
                    ? g("paydone_thanks")
                    : g("paydone_app_thanks")}
              </p>
            </>
          )}
        </>
      ) : status === "cancel" ? (
        <>
          <p className="text-xl font-semibold text-ink">{g("paydone_cancel_title")}</p>
          <p className="mt-2 text-sm text-ink-muted">
            {g("paydone_cancel_sub")}
          </p>
        </>
      ) : status === "fail" ? (
        <>
          <p className="text-xl font-semibold text-owner-dark">{g("paydone_fail_title")}</p>
          <p className="mt-2 text-sm text-ink-muted">
            {g("paydone_fail_sub")}
          </p>
        </>
      ) : (
        <>
          <p className="text-lg font-semibold text-ink">{g("paydone_processing")}</p>
        </>
      )}

      {intentId && (
        <p className="mt-6 text-[11px] text-ink-soft">{g("paydone_reference")} {intentId}</p>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        {canRetry && (
          <button
            type="button"
            onClick={() => void retryPay()}
            disabled={retrying}
            aria-busy={retrying}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-owner px-6 py-2.5 text-sm font-semibold text-white shadow-cta hover:bg-owner-dark disabled:opacity-80"
            data-paydone-retry=""
          >
            {retrying && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />}
            {p0412(lang, "retry")}
          </button>
        )}
        {purposeLabel && (
          <Link
            href={primaryHref}
            className={canRetry
              ? "rounded-full border-[1.5px] border-owner bg-white px-6 py-2.5 text-sm font-semibold text-owner-dark"
              : "rounded-full bg-owner px-6 py-2.5 text-sm font-semibold text-white shadow-cta hover:bg-owner-dark"}
          >
            {primaryLabel}
          </Link>
        )}
        <Link
          href={purposeLabel ? "/dashboard" : "/"}
          className="rounded-full border border-line-strong px-6 py-2.5 text-sm font-semibold text-ink hover:border-line-bold"
        >
          {purposeLabel ? g("paydone_dashboard") : g("paydone_back_app")}
        </Link>
      </div>
    </div>
  );
}
