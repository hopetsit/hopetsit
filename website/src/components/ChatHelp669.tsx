"use client";
// 669 (19/12/2026, Daniel) — bouton « Aide » du chat : l'équipe HoPetSit répond dans la conversation, les deux personnes le voient.
import { useEffect, useRef, useState } from "react";
import { ApiError, askHelp669 } from "@/lib/api";
import { help669 } from "@/lib/i18n/help669";
import { e667 } from "@/lib/i18n/err667";

export default function ChatHelp669({ conversationId, lang }: { conversationId: string; lang: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [err, setErr] = useState("");
  const h = (k: string) => help669(lang, k);
  // Une autre conversation : rien ne reste de la précédente.
  useEffect(() => { ref.current?.close(); setNote(""); setDone(""); setErr(""); }, [conversationId]);
  const send = async () => {
    if (busy || done) return;
    setBusy(true); setErr("");
    try { const r = await askHelp669(conversationId, note.trim()); setDone(h(r.already ? "help669_already" : "help669_ok")); setNote(""); } catch (e) {
      setErr(e instanceof ApiError && e.status === 429 ? h("help669_limit") : e667(lang, "err_network"));
    } finally { setBusy(false); }
  };
  return (
    <>
      <button type="button" onClick={() => { setDone(""); setErr(""); ref.current?.showModal(); }} aria-label={h("help669_a11y")} title={h("help669_a11y")} data-help-669=""
        className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 text-[13px] font-bold" style={{ background: "var(--k-tint)", color: "var(--k-deep)" }}>
        {h("help669_btn")}
      </button>
      <dialog ref={ref} aria-labelledby="help669-t" className="m-auto w-[min(440px,calc(100vw-32px))] rounded-[28px] bg-white p-5 text-left text-ink backdrop:bg-[#210702]/50">
        <h2 id="help669-t" className="font-display text-[21px] font-bold">{h("help669_t")}</h2>
        {done ? (
          <>
            <p className="mt-2 text-[15px] leading-relaxed" role="status">{done}</p>
            <button type="button" className="k667-btn mt-4 w-full" onClick={() => ref.current?.close()}>OK</button>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <p className="mt-2 text-[15px] leading-relaxed">{h("help669_b")}</p>
            <label htmlFor="help669-note" className="mt-4 block text-[14px] font-bold">{h("help669_hint")}</label>
            <textarea id="help669-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1.5 w-full rounded-[18px] p-3 text-[16px]" style={{ background: "var(--k-tint)" }} />
            <p className="mt-1 text-[13px] text-ink-muted">{h("help669_private")}</p>
            {err && <p className="mt-2 text-[14px] font-bold text-[#A82E06]" role="alert">{err}</p>}
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button type="submit" disabled={busy} className="k667-btn flex-1 disabled:opacity-60">{h("help669_send")}</button>
              <button type="button" className="min-h-[48px] rounded-full px-4 text-[15px] font-bold" onClick={() => ref.current?.close()}>{CLOSE[lang.slice(0, 2)] || CLOSE.en}</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
const CLOSE: Record<string, string> = { fr: "Fermer", en: "Close", es: "Cerrar", de: "Schließen", it: "Chiudi", pt: "Fechar", ko: "닫기", ja: "閉じる", pl: "Zamknij" };
