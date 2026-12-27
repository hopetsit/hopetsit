"use client";

// 27/12/2026 (LEO pour SAM, ordre écrit de Daniel : « Oui, sur le site ») — sur la carte d'un candidat, le DERNIER
// MESSAGE qu'il a écrit au propriétaire : le texte (3 lignes, « Lire la suite » s'il est plus long), quand il a été
// écrit (« il y a 2 jours »), un repère discret « Pas encore lu », et juste dessous « Répondre » — la réponse part
// d'ici, sans quitter la page (l'envoi est celui de « Lui parler » : lib/candMsg2712 › sendToProvider2712).
// Mesure du 27/12 : 47 propriétaires ont reçu un message d'un gardien, 11 ont répondu ; les autres regardent leurs
// candidats sans jamais ouvrir « Messages ».
// Le composant n'est monté QUE si le serveur a donné un message : une carte sans message ne change pas.
// Zéro gris : fond pâle du rôle, encres brunes de la charte, repère orange. Tous les hooks sont en tête.
// Repères : cand_msg_suite, cand_msg_repondre, cand_msg_envoyer, cand_msg_ok, cand_msg_echec, cand_msg_conv.
import { useEffect, useRef, useState } from "react";
import Link from "@/components/SiteLink";
import { useT } from "@/lib/i18n/LanguageProvider";
import { AppIcon } from "@/components/AppIcon";
import { SignatureButton } from "@/components/SignatureButton";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { ApiError, apiErrorCode } from "@/lib/api";
import { quote667 } from "@/lib/fmt667";
import { c3110 } from "@/lib/i18n/cand3110";
import { cm2712 } from "@/lib/i18n/candMsg2712";
import { ago2712, type ProviderMessage2712 } from "@/lib/candMsg2712";

const ROLE = {
  sitter: { dark: "#1B50CC", pale: "#DDE8FF" },
  walker: { dark: "#077A38", pale: "#CFF5DF" },
} as const;

/** Refus du serveur dont la phrase est écrite pour être montrée telle quelle (messages en pause, faux « HoPetSit »). */
const SHOWN_AS_IS = new Set(["CHAT_PAUSED_1912", "CHAT_FAKE_HOPETSIT_2512"]);

export function CandMessage2712({
  message, name, role, onSend, className = "",
}: {
  message: ProviderMessage2712;
  /** Prénom du candidat. */
  name: string;
  role: "sitter" | "walker";
  /** Envoie la réponse et rend l'identifiant de la conversation ; lève si elle n'est pas partie. */
  onSend: (text: string) => Promise<string>;
  className?: string;
}) {
  const { lang } = useT();
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentConv, setSentConv] = useState("");
  // « il y a 2 jours » : écrit après l'affichage (l'heure du visiteur), et tenu à jour chaque minute.
  const [ago, setAgo] = useState("");
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const tick = () => setAgo(ago2712(message.at, lang));
    tick();
    const timer = window.setInterval(tick, 60000);
    return () => window.clearInterval(timer);
  }, [message.at, lang]);

  // « Lire la suite » seulement si le texte dépasse vraiment les 3 lignes (mesuré, à chaque changement de largeur).
  useEffect(() => {
    const el = textRef.current;
    if (!el || expanded) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 2);
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [message.text, expanded, lang]);

  // ── plus aucun hook à partir d'ici ──
  const tone = ROLE[role];
  const unread = message.unread && !sentConv;
  const convHref = `/chat?c=${encodeURIComponent(sentConv || message.conversationId)}`;

  function openReply() {
    setReplying(true);
    setError("");
    trackSiteEvent("cta_click", { label: "cand_msg_repondre" });
    window.setTimeout(() => {
      try { inputRef.current?.focus({ preventScroll: true }); inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { /* sans focus */ }
    }, 60);
  }

  async function submit() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError("");
    trackSiteEvent("cta_click", { label: "cand_msg_envoyer" });
    try {
      const conv = await onSend(body);
      setSentConv(conv || message.conversationId);
      setReplying(false);
      setText("");
      trackSiteEvent("cta_click", { label: "cand_msg_ok" });
    } catch (e) {
      trackSiteEvent("cta_click", { label: "cand_msg_echec" });
      const asIs = e instanceof ApiError && SHOWN_AS_IS.has(apiErrorCode(e)) && e.message ? e.message : "";
      setError(asIs || cm2712(lang, "error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`rounded-2xl p-3 ${className}`} style={{ background: tone.pale }} role="group" aria-label={cm2712(lang, "label", { name })}
      data-cand-msg-2712={unread ? "unread" : "read"}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-extrabold leading-snug" style={{ color: tone.dark }}>
        <span className="inline-flex min-w-0 items-start gap-1.5">
          <span className="mt-[2px] inline-flex shrink-0"><AppIcon name="chat" size={14} color={tone.dark} /></span>
          <span className="min-w-0 break-words">
            <span data-cand-msg-2712-head="">{cm2712(lang, "head", { name })}</span>
            {ago && <span className="font-semibold" style={{ color: "#6A3825" }}>{" "}<span className="whitespace-nowrap">{"· "}<span data-cand-msg-2712-ago="">{ago}</span></span></span>}
          </span>
        </span>
        {unread && (
          <span className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[12px] font-extrabold" style={{ color: "#A82E06" }} data-cand-msg-2712-unread="">
            <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: "#E53715" }} />{cm2712(lang, "unread")}
          </span>
        )}
      </p>
      <p ref={textRef} className={`mt-1.5 whitespace-pre-wrap break-words text-[15px] leading-snug ${expanded ? "" : "line-clamp-3"}`} style={{ color: "#210702" }} data-cand-msg-2712-text="">
        {quote667(message.text, lang)}
      </p>
      {(long || expanded) && (
        <p className="flex flex-wrap items-center gap-x-4">
          <button type="button" className="min-h-[36px] text-[13px] font-bold underline underline-offset-2" style={{ color: tone.dark }} aria-expanded={expanded}
            onClick={() => { if (!expanded) trackSiteEvent("cta_click", { label: "cand_msg_suite" }); setExpanded((v) => !v); }} data-cand-msg-2712-more="">
            {cm2712(lang, expanded ? "less" : "more")}
          </button>
          {expanded && message.more && (
            <Link href={convHref} className="min-h-[36px] text-[13px] font-bold leading-[36px] underline underline-offset-2" style={{ color: tone.dark }} onClick={() => trackSiteEvent("cta_click", { label: "cand_msg_conv" })}>
              {c3110(lang, "ask_see")}
            </Link>
          )}
        </p>
      )}

      {sentConv && !replying && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-xl bg-white px-3 py-2 text-[14px] font-bold leading-snug" style={{ color: "#077A38" }} role="status" data-cand-msg-2712-sent="">
          <span className="inline-flex items-start gap-1.5"><AppIcon name="check" size={14} color="#077A38" /><span>{cm2712(lang, "sent", { name })}</span></span>
          <Link href={convHref} className="min-h-[32px] text-[13px] leading-[32px] underline underline-offset-2" style={{ color: tone.dark }} onClick={() => trackSiteEvent("cta_click", { label: "cand_msg_conv" })}>
            {c3110(lang, "ask_see")}
          </Link>
        </p>
      )}

      {replying ? (
        <div className="mt-2" data-cand-msg-2712-form="">
          <textarea ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000}
            placeholder={cm2712(lang, "placeholder", { name })} aria-label={cm2712(lang, "reply", { name })}
            className="w-full resize-none rounded-xl bg-white px-3 py-2 text-[15px] leading-snug outline-none placeholder:text-[#8B553F]"
            style={{ color: "#210702", boxShadow: `inset 0 0 0 1.5px ${tone.dark}` }} data-cand-msg-2712-input="" />
          <div className="mt-2 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <SignatureButton tone={role} icon="chat" label={busy ? c3110(lang, "ask_sending") : cm2712(lang, "send")} loading={busy} disabled={!text.trim() || busy} onClick={() => void submit()} />
            </div>
            <button type="button" className="min-h-[44px] shrink-0 px-1 text-[13px] font-bold underline-offset-2 hover:underline" style={{ color: "#6A3825" }}
              onClick={() => { setReplying(false); setError(""); }} data-cand-msg-2712-close="">
              {c3110(lang, "ask_close")}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="mt-2 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[24px] bg-white px-4 font-display sm:w-auto sm:min-w-[260px] sm:px-6 text-[15px] font-bold leading-tight transition-transform active:scale-[0.98]"
          style={{ color: tone.dark, boxShadow: `inset 0 0 0 1.5px ${tone.dark}` }} onClick={openReply} data-cand-msg-2712-reply="">
          <AppIcon name="chat" size={17} color={tone.dark} /><span className="min-w-0 break-words text-center">{cm2712(lang, "reply", { name })}</span>
        </button>
      )}
      {error && <p className="mt-2 text-[13px] font-bold leading-snug" style={{ color: "#A82E06" }} role="alert" data-cand-msg-2712-error="">{error}</p>}
    </div>
  );
}
