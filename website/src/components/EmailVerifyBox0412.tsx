"use client";

// 04/12/2026 — analyse des paiements, point A1 : POST /bookings/:id/create-payment-intent répond
// 403 EMAIL_NOT_VERIFIED à un propriétaire dont l'e-mail n'est pas vérifié, et le site affichait la
// phrase anglaise du serveur, sans bouton. Cet encart remplace l'impasse :
//   · à l'affichage, on (re)demande un code à 6 chiffres (POST /auth/resend-code, même route que la
//     page /verify-email et que l'app ; un 429 « déjà envoyé il y a moins de 60 s » n'est pas une erreur) ;
//   · le propriétaire tape le code → POST /auth/verify (même route) → compte vérifié sur ses 3 profils,
//     session rafraîchie → `onVerified()` : l'appelant relance le paiement tout seul.
// Aucune route nouvelle. Repères : pay_email_vu, pay_email_ok, pay_email_echec.
// Tous les hooks sont en tête, avant tout retour conditionnel.

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AppIcon } from "@/components/AppIcon";
import { SignatureButton } from "@/components/SignatureButton";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { ApiError, apiErrorCode, getStoredUser, resendVerificationCode, verifyEmail } from "@/lib/api";
import { p0412 } from "@/lib/i18n/pay0412";
import type { Lang } from "@/lib/i18n/langs";

export function EmailVerifyBox0412({ lang, onVerified, onClose }: {
  lang: Lang;
  /** Appelé une fois le code accepté : relancer le paiement ici. */
  onVerified: () => void;
  /** Si fourni : lien discret « Fermer ». */
  onClose?: () => void;
}) {
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useState(0);
  const [msg, setMsg] = useState("");
  const [info, setInfo] = useState("");
  const sentRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Envoi du code à l'affichage (une seule fois, même en double montage de développement).
  useEffect(() => {
    const u = getStoredUser();
    const e = String(u?.email || "").trim().toLowerCase();
    setEmail(e);
    setReady(true);
    if (!e || sentRef.current) return;
    sentRef.current = true;
    trackSiteEvent("cta_click", { label: "pay_email_vu" });
    (async () => {
      try {
        await resendVerificationCode(e);
        setWait(60);
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          const d = err.details && typeof err.details === "object" ? (err.details as { retryAfter?: unknown }) : {};
          setWait(Math.min(60, Math.max(5, Number(d.retryAfter) || 30)));
        } else {
          setMsg(p0412(lang, "verify_send_fail"));
        }
      }
    })();
    window.setTimeout(() => { try { inputRef.current?.focus({ preventScroll: true }); } catch { /* sans focus */ } }, 80);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Compte à rebours du renvoi (le serveur impose 60 s entre deux envois).
  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  async function submit(ev?: FormEvent) {
    ev?.preventDefault();
    const c = code.replace(/\D/g, "").slice(0, 6);
    if (c.length !== 6 || busy || !email) return;
    setBusy(true);
    setMsg("");
    setInfo("");
    try {
      const u = getStoredUser();
      await verifyEmail(email, c, u?.role);
      trackSiteEvent("cta_click", { label: "pay_email_ok" });
      onVerified();
    } catch (err) {
      trackSiteEvent("cta_click", { label: "pay_email_echec" });
      const st = err instanceof ApiError ? err.status : -1;
      const text = err instanceof Error ? err.message : "";
      if (st === 410 || /no verification code/i.test(text)) setMsg(p0412(lang, "verify_expired"));
      else if (st === 400) setMsg(p0412(lang, "verify_bad"));
      else if (st === 0) setMsg(p0412(lang, "err_network"));
      else setMsg(p0412(lang, "verify_fail"));
      setBusy(false);
    }
  }

  async function resend() {
    if (resending || wait > 0 || !email) return;
    setResending(true);
    setMsg("");
    setInfo("");
    try {
      await resendVerificationCode(email);
      setInfo(p0412(lang, "verify_resent"));
      setWait(60);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 429 || apiErrorCode(err) === "RESEND_TOO_SOON")) {
        const d = err.details && typeof err.details === "object" ? (err.details as { retryAfter?: unknown }) : {};
        setWait(Math.min(60, Math.max(5, Number(d.retryAfter) || 30)));
        setInfo(p0412(lang, "verify_resent"));
      } else {
        setMsg(p0412(lang, err instanceof ApiError && err.status === 0 ? "err_network" : "verify_send_fail"));
      }
    } finally {
      setResending(false);
    }
  }

  const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/posts";

  return (
    <div className="w-full min-w-0 rounded-2xl p-3 text-left" style={{ background: "#FBE9E5", boxShadow: "inset 0 0 0 1.5px #C92A12", colorScheme: "light" }} data-verify-0412="" role="group" aria-label={p0412(lang, "verify_title")}>
      <p className="flex items-start gap-1.5 text-[15px] font-extrabold leading-snug" style={{ color: "#9E1F0B" }}>
        <AppIcon name="shield-check" size={17} color="#9E1F0B" /><span>{p0412(lang, "verify_title")}</span>
      </p>
      {ready && !email ? (
        <>
          <p className="mt-1 text-[13px] leading-snug" style={{ color: "#231715" }}>{p0412(lang, "verify_no_email")}</p>
          <div className="mt-2">
            <SignatureButton tone="owner" icon="check" label={p0412(lang, "verify_login")} href={`/login?redirect=${encodeURIComponent(here)}`} />
          </div>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="mt-1 break-words text-[13px] leading-snug" style={{ color: "#231715" }}>{p0412(lang, "verify_sub", { email })}</p>
          <input
            ref={inputRef}
            value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setMsg(""); }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="••••••"
            aria-label={p0412(lang, "verify_code")}
            className="mt-2 min-h-[52px] w-full min-w-0 rounded-xl bg-white px-3 text-center text-[24px] font-extrabold tracking-[0.35em] outline-none placeholder:text-[#C9B4AE]"
            style={{ color: "#231715", boxShadow: "inset 0 0 0 1.5px #C92A12" }}
            data-verify-0412-input=""
          />
          <div className="mt-2">
            <SignatureButton tone="owner" icon="check" type="submit" label={busy ? p0412(lang, "verify_busy") : p0412(lang, "verify_btn")} loading={busy} disabled={busy || code.length !== 6} />
          </div>
          {msg && <p className="mt-2 rounded-xl bg-white px-3 py-2 text-[12px] font-bold leading-snug" style={{ color: "#9E1F0B" }} role="alert">{msg}</p>}
          {info && !msg && <p className="mt-2 text-[12px] font-bold leading-snug" style={{ color: "#15803D" }} role="status">{info}</p>}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-0 text-[12px] font-bold" style={{ color: "#9E1F0B" }}>
            <button type="button" className="min-h-[40px] text-left underline underline-offset-2 disabled:no-underline disabled:opacity-70" disabled={resending || wait > 0} onClick={() => void resend()} data-verify-0412-resend="">
              {wait > 0 ? p0412(lang, "verify_resend_wait", { s: wait }) : p0412(lang, "verify_resend")}
            </button>
            {onClose && (
              <button type="button" className="min-h-[40px] underline-offset-2 hover:underline" style={{ color: "#6E4F48" }} onClick={onClose}>{p0412(lang, "close")}</button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

export default EmailVerifyBox0412;
