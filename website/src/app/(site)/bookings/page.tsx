"use client";

// v23.1 part 146 — Page "Mes réservations".
// Owner voit ses bookings créés. Sitter/Walker voit les bookings où il est
// service provider. Actions accept/decline disponibles pour les sitter/walker
// quand le booking est en `pending`. Refresh temps réel via socket events
// `booking:accepted` / `booking:paid`.

import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
// 1011 (ZOE, ordre de Daniel « les pages ne sont pas à jour dans les autres langues ») — textes en 9 langues.
import { g1011 } from "@/lib/i18n/langues1011";
import BackLink from "@/components/BackLink";
import {
  ApiError,
  AuthRole,
  AuthUser,
  Booking,
  BookingStatus,
  createBookingPaymentIntent,
  getMyBookings,
  getStoredUser,
  respondToBooking,
} from "@/lib/api";
import { ServiceConfirmationCard } from "@/components/ServiceConfirmation";
import { useSocketEvent } from "@/lib/useSocket";
import { localizedTimeSlot } from "@/lib/timeSlot";
import { whenText663 } from "@/lib/clock663";
import { l1011 } from "@/lib/i18n/liens1011";
// 04/12/2026 (analyse des paiements) — A1 : encart « Confirme ton e-mail pour payer » ; A3 : refus du serveur en
// phrase locale + bouton ; A6 : pays déduit de la devise transmis à /pay.
import { EmailVerifyBox0412 } from "@/components/EmailVerifyBox0412";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { p0412 } from "@/lib/i18n/pay0412";
import { v655 } from "@/lib/i18n/v655";
import { AppIcon } from "@/components/AppIcon";
import { isBookingReleased0412, isEmailNotVerified0412, payIntentErrorText0412, payPageHref0412 } from "@/lib/pay0412";
import { PetHeadText0612, PetThumbs0612, petHead0612, petsOf0612, useSpeciesLabel0612, type PetTone0612 } from "@/components/Pet0612";

// v569 — la carte affichait la valeur TECHNIQUE du backend (« house_sitting »),
// une date formatée dans la locale du NAVIGATEUR (et non celle du site) et un
// prix brut « 12 EUR ». Les trois sont corrigés ci-dessous.
const SERVICE_TYPE_KEYS: Record<string, string> = {
  house_sitting: "posts_svc_house_sitting",
  day_care: "posts_svc_day_care",
  dog_walking: "posts_svc_dog_walking",
  pet_sitting: "bk569_svc_pet_sitting",
  long_term_care: "bk569_svc_long_term_care",
  long_stay: "bk569_svc_long_stay",
  overnight_stay: "bk569_svc_overnight_stay",
  home_visit: "bk569_svc_home_visit",
};

function serviceTypeLabel(raw: string | undefined, t: (k: string) => string): string {
  const key = (raw || "").trim().toLowerCase();
  if (!key) return t("bookings_pet_care");
  const mapped = SERVICE_TYPE_KEYS[key];
  if (mapped) return t(mapped);
  // Repli lisible : jamais de « long_term_care » brut à l'écran.
  return key
    .split("_")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

/** Montant + devise de la réservation (jamais « € » codé en dur). */
function money(amount: number, currency: string, lang: string): string {
  try {
    return new Intl.NumberFormat(lang, { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** 06/12 — échéance dans la langue du site (vide si la date est illisible). 663 (D12) — en français « lun. 7 déc. à
 *  19 h 39 », comme l'app (lib/clock663.ts) ; les autres langues gardent leur format (« Mon, Dec 7, 07:39 PM »). */
function dueText0612(iso: string, lang: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return whenText663(d, lang, { weekday: true, locale: lang === "en" ? "en-US" : lang }) || d.toISOString().slice(0, 16).replace("T", " ");
}

function localDate(value: string, lang: string, withYear = true): string {
  try {
    return new Date(value).toLocaleDateString(lang, {
      day: "numeric",
      month: "short",
      ...(withYear ? { year: "numeric" } : {}),
    });
  } catch {
    return value;
  }
}

const STATUS_META: Record<BookingStatus, { key: string; color: string }> = {
  pending: { key: "booking_status_pending", color: "bg-amber-100 text-amber-800" },
  accepted: { key: "booking_status_accepted", color: "bg-blue-100 text-blue-800" },
  agreed: { key: "booking_status_agreed", color: "bg-blue-100 text-blue-800" },
  paid: { key: "booking_status_paid", color: "bg-green-100 text-green-800" },
  completed: { key: "booking_status_completed", color: "bg-bg-panel text-ink-muted" },
  cancelled: { key: "booking_status_cancelled", color: "bg-red-100 text-red-700" },
  rejected: { key: "booking_status_rejected", color: "bg-red-100 text-red-700" },
  refunded: { key: "booking_status_refunded", color: "bg-bg-panel text-ink-muted" },
};

export default function BookingsPage() {
  const { t, lang } = useT();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  // 04/12 — réservation dont le paiement attend le code e-mail ; réservation qui ne peut plus être payée.
  const [verifyBooking, setVerifyBooking] = useState<Booking | null>(null);
  const [payGone, setPayGone] = useState(false);
  // 04/12 — chargement en panne : un bouton « Réessayer », pas « Aucune réservation » (faux).
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    const u = getStoredUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    setUser(u);
    refresh();
  }, [router]);

  async function refresh() {
    setLoading(true);
    setError(null);
    setLoadFailed(false);
    try {
      const list = await getMyBookings();
      // Tri : pending d'abord (pour les sitter/walker), puis par date
      list.sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (b.status === "pending" && a.status !== "pending") return 1;
        const da = new Date(a.serviceDate || a.createdAt || 0).getTime();
        const db = new Date(b.serviceDate || b.createdAt || 0).getTime();
        return db - da;
      });
      setBookings(list);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.replace("/login");
        return;
      }
      // 04/12 — phrase locale (plus « Failed to load bookings » ni le texte anglais du serveur) ; « ↻ » relance.
      setError(p0412(lang, "bookings_load_fail"));
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleRespond(id: string, action: "accept" | "reject") {
    if (action === "reject" && !confirm(t("bookings_reject_confirm"))) {
      return;
    }
    setRespondingId(id);
    try {
      const updated = await respondToBooking(id, action);
      setBookings((list) =>
        list.map((b) => (b.id === id ? { ...b, ...updated } : b)),
      );
    } catch (e) {
      // 04/12 — plus de fenêtre du navigateur en anglais : phrase locale dans la page.
      setError(p0412(lang, e instanceof ApiError && e.status === 0 ? "err_network" : "bookings_respond_fail"));
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* sans défilement */ }
    } finally {
      setRespondingId(null);
    }
  }

  // Paiement d'une réservation depuis le site (parité app). On crée le
  // PaymentIntent Airwallex puis on route vers le pont HPP /pay, qui revient
  // sur /pay/done?purpose=booking pour confirmer côté backend.
  async function handlePay(booking: Booking) {
    setPayingId(booking.id);
    setError(null);
    setPayGone(false);
    trackSiteEvent("cta_click", { label: "resa_payer" });
    try {
      const intent = await createBookingPaymentIntent(booking.id);
      if (!intent.clientSecret || !intent.paymentIntentId) {
        throw new Error(g1011(lang, "pay_unavailable"));
      }
      const currency = (
        intent.currency ||
        booking.pricing?.currency ||
        booking.currency ||
        "EUR"
      ).toUpperCase();
      // 16/10 (LEO) — le montant s'affiche sur /pay pendant la redirection.
      // ⚠️ `intent.amount` est en CENTIMES (mesuré 16/10) → prix de la réservation, en euros.
      const amt = booking.pricing?.totalPrice ?? booking.totalAmount ?? booking.basePrice ?? 0;
      // 04/12 (A6) — le pays suit la devise (USD → US…), /pay ne met plus « FR » d'office.
      router.push(payPageHref0412({ intentId: intent.paymentIntentId, secret: intent.clientSecret, currency, bookingId: booking.id, amount: amt }));
    } catch (e) {
      setPayingId(null);
      if (e instanceof ApiError && e.status === 401) { router.replace("/login?redirect=/bookings"); return; }
      // 04/12 (A1) — e-mail non vérifié : l'encart du code, puis le paiement reprend seul.
      if (isEmailNotVerified0412(e)) {
        setVerifyBooking(booking);
        try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* sans défilement */ }
        return;
      }
      trackSiteEvent("cta_click", { label: "resa_payer_echec" });
      if (isBookingReleased0412(e)) { setPayGone(true); void refresh(); }
      // 04/12 (A3) — phrase locale, jamais le texte anglais du serveur ni « Network error ».
      setError(e instanceof ApiError ? payIntentErrorText0412(lang, e, "page") : e instanceof Error && e.message ? e.message : p0412(lang, "err_generic"));
    }
  }

  // v23.1 part 146 — refresh live quand un booking change via socket.
  useSocketEvent<{ bookingId: string; status?: string }>(
    "booking:accepted",
    () => refresh(),
  );
  useSocketEvent<{ bookingId: string; status?: string }>("booking:paid", () =>
    refresh(),
  );
  // Confirmation de service (start/complete/confirm/dispute) → refresh.
  useSocketEvent<{ bookingId: string }>("booking:service-updated", () =>
    refresh(),
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center text-ink-muted">
        {t("common_loading")}
      </div>
    );
  }

  const isOwner = user?.role === "owner";

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <div className="mb-6 flex items-center justify-between">
        <BackLink href="/dashboard" label={t("nav_dashboard")} />
        <button
          type="button"
          onClick={refresh}
          className="text-xs text-ink-muted hover:text-ink"
        >
          ↻ {t("bookings_refresh")}
        </button>
      </div>

      <h1 className="font-display text-3xl font-extrabold md:text-4xl">
        {t("bookings_title")}
      </h1>
      <p className="mt-2 text-ink-muted">
        {isOwner ? t("bookings_sub_owner") : t("bookings_sub_provider")}
      </p>

      {error && (
        <div className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
          {payGone && (
            <Link href="/posts" className="mt-2 flex min-h-[44px] items-center justify-center rounded-full bg-[#C92A12] px-5 py-2 text-sm font-extrabold text-white">
              {p0412(lang, "open_requests")}
            </Link>
          )}
        </div>
      )}

      {verifyBooking && (
        <div className="mt-6 max-w-md">
          <EmailVerifyBox0412
            lang={lang}
            onVerified={() => { const b = verifyBooking; setVerifyBooking(null); void handlePay(b); }}
            onClose={() => setVerifyBooking(null)}
          />
        </div>
      )}

      {loadFailed && bookings.length === 0 ? (
        <button
          type="button"
          onClick={refresh}
          className="mt-4 inline-flex min-h-[48px] w-full max-w-sm items-center justify-center rounded-full bg-[#C92A12] px-6 py-3 text-sm font-extrabold text-white"
        >
          ↻ {p0412(lang, "retry")}
        </button>
      ) : bookings.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-dashed border-line-strong px-6 py-16 text-center">
          <p className="text-2xl">📭</p>
          <p className="mt-3 font-semibold text-ink">{t("bookings_empty_title")}</p>
          <p className="mt-1 text-sm text-ink-muted">
            {isOwner ? t("bookings_empty_owner") : t("bookings_empty_provider")}
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {bookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              role={user?.role || "owner"}
              isOwner={isOwner}
              responding={respondingId === booking.id}
              paying={payingId === booking.id}
              onAccept={() => handleRespond(booking.id, "accept")}
              onReject={() => handleRespond(booking.id, "reject")}
              onPay={() => handlePay(booking)}
              onServiceChanged={refresh}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BookingCard({
  booking,
  role,
  isOwner,
  responding,
  paying,
  onAccept,
  onReject,
  onPay,
  onServiceChanged,
}: {
  booking: Booking;
  role: AuthRole;
  isOwner: boolean;
  responding: boolean;
  paying: boolean;
  onAccept: () => void;
  onReject: () => void;
  onPay: () => void;
  onServiceChanged: () => void;
}) {
  const { t, lang } = useT();
  const meta = STATUS_META[booking.status];
  // 1011 (ZOE point 10) — une réservation convenue mais PAS payée s'affichait « Confirmée » : le
  // propriétaire croyait avoir fini. Elle dit maintenant « À payer » (propriétaire) ou
  // « En attente du paiement » (gardien / promeneur) tant que le paiement n'est pas fait.
  const unpaidAgreed =
    (booking.status === "agreed" || booking.status === "accepted") &&
    (booking.paymentStatus || "").toLowerCase() !== "paid";
  const statusInfo = unpaidAgreed
    ? { label: l1011(lang, isOwner ? "to_pay" : "wait_pay"), color: "bg-amber-100 text-amber-800" }
    : {
        label: meta ? t(meta.key) : booking.status,
        color: meta?.color || "bg-bg-panel text-ink-muted",
      };
  const showActions = !isOwner && booking.status === "pending";
  // Owner peut payer une réservation convenue/acceptée tant qu'elle n'est pas
  // déjà payée (statuts alignés sur createBookingPaymentIntent backend).
  const canPay =
    isOwner &&
    (booking.status === "agreed" || booking.status === "accepted") &&
    (booking.paymentStatus || "").toLowerCase() !== "paid";
  // Le backend renvoie `otherParty` (contrepartie agrégée) sur /bookings/my.
  const counterpart =
    booking.otherParty?.name ||
    (isOwner
      ? booking.sitterName || booking.walkerName || t("bookings_provider")
      : booking.ownerName || t("bookings_owner"));
  const price =
    booking.pricing?.totalPrice ??
    booking.basePrice ??
    booking.totalAmount ??
    0;
  const currency = booking.pricing?.currency || booking.currency || "EUR";
  const serviceDate = booking.serviceDate || booking.startDate || booking.date;
  const paid = (booking.paymentStatus || "").toLowerCase() === "paid";
  const petData = petsOf0612(booking);
  const speciesLabel = useSpeciesLabel0612();
  const petTone: PetTone0612 = isOwner ? "owner" : role === "walker" ? "walker" : "sitter";
  // 06/12 (serveur 655) — « réserver, payer plus tard » : échéance écrite sur la carte, des deux côtés, tant que ce n'est pas payé.
  const later = booking.payLater2211View || null;
  const dueDate = !paid && later?.status === "waiting" && later.deadline ? dueText0612(later.deadline, lang) : "";

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-card" data-booking-card-0612={booking.id}>
      {/* 06/12 (Daniel : « l'animal est essentiel ») — l'animal en tête de chaque réservation : vignette + prénom. */}
      {petData.pets.length > 0 && (
        <div className="mb-3 flex items-center gap-3" data-booking-pet-0612="">
          <PetThumbs0612 pets={petData.pets} count={petData.count} tone={petTone} size={48} />
          <PetHeadText0612 data={petData} className="min-w-0 flex-1 text-[16px] font-extrabold leading-snug text-[#231715]" />
        </div>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink">{counterpart}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusInfo.color}`}>
              {statusInfo.label}
            </span>
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {serviceTypeLabel(booking.serviceType, t)}
            {serviceDate && (
              <>
                {" · "}
                {localDate(serviceDate, lang)}
                {/* 1011 (ZOE point 10) — séjour de plusieurs jours : on montre aussi le dernier jour. */}
                {booking.endDate && String(booking.endDate).slice(0, 10) > String(serviceDate).slice(0, 10) && (
                  <> – {localDate(booking.endDate, lang)}</>
                )}
              </>
            )}
            {booking.timeSlot && (
              <>
                {" · "}
                <span className="inline-flex items-center gap-0.5">🕑 {localizedTimeSlot(booking.timeSlot, lang)}</span>
              </>
            )}
            {price > 0 && (
              <>
                {" · "}
                <span className="font-semibold text-ink">
                  {money(price, currency, lang)}
                </span>
              </>
            )}
          </div>
          {dueDate && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: "#FFF4D6", color: "#7A4B00" }} data-paylater-due-0612={isOwner ? "owner" : "provider"}>
              <AppIcon name="clock" size={13} color="#7A4B00" />
              {v655(lang, isOwner ? "pay_before" : "pay_expected", { date: dueDate })}
            </p>
          )}
        </div>
        <div className="text-xs text-ink-muted">#{booking.id.slice(-6)}</div>
      </div>

      {showActions && (
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onAccept}
            disabled={responding}
            className="flex-1 rounded-full bg-walker px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
          >
            {responding ? "…" : t("bookings_accept")}
          </button>
          <button
            type="button"
            onClick={onReject}
            disabled={responding}
            className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
          >
            {t("bookings_reject")}
          </button>
        </div>
      )}

      {canPay && (
        <div className="mt-4">
          <button
            type="button"
            onClick={onPay}
            disabled={paying}
            className="w-full rounded-full bg-owner px-4 py-2.5 text-sm font-semibold text-white shadow-cta hover:bg-owner-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {paying
              ? "…"
              : `💳 ${t("bookings_pay")}${price > 0 ? ` · ${money(price, currency, lang)}` : ""}`}
          </button>
          <p className="mt-1.5 text-center text-[11px] text-ink-soft">
            {t("bookings_pay_secure")}
          </p>
        </div>
      )}

      {paid && (
        <div className="mt-3 flex items-center justify-between rounded-xl bg-green-50 px-3 py-2 text-xs text-green-800">
          <span>
            ✓ {t("bookings_payment_received")}{" "}
            {booking.paidAt && localDate(booking.paidAt, lang)}
          </span>
          {/* v23.1 part 146 — bouton suivi live (owner + services walking). */}
          {isOwner &&
            (booking.serviceType || "").toLowerCase().includes("walk") && (
              <Link
                href={`/walk/${booking.id}`}
                className="rounded-full bg-walker px-3 py-1 text-xs font-semibold text-white hover:opacity-90"
              >
                🗺️ {t("bookings_track_live")}
              </Link>
            )}
        </div>
      )}

      {/* v23.1.259 — carte de confirmation de service (paiement en séquestre).
          Provider : récupéré / rendu l'animal. Owner : Mission terminée / litige
          + invitation à noter. */}
      {paid && (
        <ServiceConfirmationCard
          booking={booking}
          role={role}
          onChanged={onServiceChanged}
        />
      )}
    </div>
  );
}
