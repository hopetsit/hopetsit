"use client";

// 17/12/2026 (LEO) — « TON PAIEMENT EST EN COURS DE VÉRIFICATION ». Affiché quand le serveur répond PAYMENT_PROCESSING,
// PAYMENT_IN_PROGRESS ou PAYMENT_STATUS_UNKNOWN : on RELIT l'état (GET payment-status) toutes les 4 s, on ne crée jamais de
// nouveau paiement. « Réessayer » n'apparaît que lorsque la banque a dit non (rien de débité). Hooks en tête.
import { useCallback, useEffect, useRef, useState } from "react";
import { Rex667 } from "@/components/Kit667";
import { confirmBookingPayment, getBookingPaymentStatus667 } from "@/lib/api";
import { pay667 } from "@/lib/i18n/pay667";
import { readPayStatus667, type PayStatus667 } from "@/lib/payState667";

const EVERY = 4000, MAX = 30; // 2 minutes, puis « Vérifier maintenant » reste là

export function PayWait667({ lang, bookingId, start = "processing", onPaid, onRetry, bare = false }: {
  lang: string; bookingId: string; start?: "processing" | "unknown"; onPaid: (intentId: string) => void; onRetry: () => void; bare?: boolean;
}) {
  const [st, setSt] = useState<PayStatus667>(start);
  const [tries, setTries] = useState(0);
  const [tick, setTick] = useState(0); // onglet caché : on repasse plus tard sans compter un essai
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  const flying = useRef(false);
  const paidRef = useRef(false);
  const check = useCallback(async () => {
    if (flying.current || paidRef.current) return;
    flying.current = true;
    setBusy(true);
    try {
      const raw = await getBookingPaymentStatus667(bookingId);
      const s = readPayStatus667(raw);
      const intent = String(raw.paymentIntentId || "");
      if (s === "settling" && intent) { try { await confirmBookingPayment(bookingId, intent); } catch { /* le serveur le fait aussi */ } }
      if (!alive.current) return;
      if ((s === "paid" || s === "settling") && !paidRef.current) { paidRef.current = true; setSt("paid"); onPaid(intent); return; }
      setSt(s);
    } catch { /* réseau : on garde l'attente, le prochain tour relit */ } finally {
      flying.current = false;
      if (alive.current) { setBusy(false); setTries((n) => n + 1); }
    }
  }, [bookingId, onPaid]);
  useEffect(() => { alive.current = true; void check(); return () => { alive.current = false; }; }, [check]);
  const waiting = st === "processing" || st === "unknown" || st === "settling";
  useEffect(() => {
    if (!waiting || tries === 0 || tries >= MAX) return;
    const id = window.setTimeout(() => { if (document.visibilityState === "visible") void check(); else setTick((n) => n + 1); }, EVERY);
    return () => window.clearTimeout(id);
  }, [tries, tick, waiting, check]);

  const title = st === "paid" ? pay667(lang, "done_t") : st === "retry" ? pay667(lang, "failed_t") : st === "gone" ? pay667(lang, "gone_t") : st === "unknown" ? pay667(lang, "unknown_t") : pay667(lang, "wait_t");
  const sub = st === "paid" || st === "gone" ? "" : st === "retry" ? pay667(lang, "failed_s") : st === "unknown" ? pay667(lang, "unknown_s") : tries >= MAX ? pay667(lang, "wait_long") : pay667(lang, "wait_s");
  return (
    <div className={bare ? "text-center" : "rounded-[28px] bg-white p-5 text-center"} role="status" aria-live="polite" data-paiement-attente-667={st}>
      <Rex667 pose={st === "paid" ? "happy" : "heart"} size={bare ? 96 : 120} eager className="mx-auto" />
      <p className="mt-3 font-display text-[20px] font-bold leading-snug text-ink">{title}</p>
      {sub && <p className="mx-auto mt-1.5 max-w-md text-[15px] leading-relaxed text-ink-muted">{sub}</p>}
      {waiting && <div className="mx-auto mt-4 h-2 w-44 overflow-hidden rounded-full bg-tint" aria-hidden="true"><div className="h-full w-1/3 animate-pulse rounded-full" style={{ background: "var(--k-action)" }} /></div>}
      {st === "retry" && <button type="button" className="k667-btn mt-4" onClick={onRetry} data-paiement-reessayer-667="">{pay667(lang, "retry")}</button>}
      {waiting && <button type="button" className="k667-btn k667-btn--soft mt-4 disabled:opacity-60" disabled={busy} onClick={() => void check()} data-paiement-verifier-667="">{pay667(lang, "check")}</button>}
    </div>
  );
}

export default PayWait667;
