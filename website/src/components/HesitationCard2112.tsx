"use client";

// 21/12/2026 — LEO (contrat de BOB `CONTRAT_HESITATION_2112.md`, ordre de Daniel « site et app de suite ») :
// « Qu'est-ce qui vous retient ? » — UNE question, un appui, en TÊTE de la liste des candidats du propriétaire.
//   · ~1,5 s après l'ouverture (le repère CandidatesView2610 est posé par la page), GET
//     /owner-signals/hesitation?postId= ; la carte ne s'affiche que si le serveur répond { ask: true }
//     (≥ 3 ouvertures réelles, candidat en attente, rien d'accepté ni payé, pas déjà répondu…).
//     404 (serveur d'avant le 21/12), erreur, pas de jeton → RIEN.
//   · 4 boutons + une croix (= « dismissed ») → POST { postId, reason } puis UNE phrase vraie, et la carte
//     disparaît pour de bon (le serveur ne la redemande jamais pour cette demande). La croix ferme tout de suite.
// Couleurs du rôle propriétaire (orange FD6D1C→E53715), encres brunes de la charte, ZÉRO gris.
// Tous les hooks sont en tête, AVANT tout retour conditionnel (piège du 20/09).

import { useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { hz2112, type Hesitation2112Key } from "@/lib/i18n/hesitation2112";
import { fetchHesitationAsk2112, sendHesitation2112, type Hesitation2112Reason } from "@/lib/hesitation2112";
import type { Lang } from "@/lib/i18n/langs";

const ASK_DELAY_MS = 1500;
const ANSWER_SHOWN_MS = 5000;
const CHOICES: { reason: Exclude<Hesitation2112Reason, "dismissed">; icon: "coins" | "shield-check" | "calendar" | "search" }[] = [
  { reason: "price", icon: "coins" },
  { reason: "trust", icon: "shield-check" },
  { reason: "dates", icon: "calendar" },
  { reason: "searching", icon: "search" },
];

export function HesitationCard2112({ postId, lang, className = "" }: { postId: string; lang: Lang; className?: string }) {
  const [phase, setPhase] = useState<"wait" | "ask" | "answered" | "leaving" | "gone">("wait");
  const [reason, setReason] = useState<Hesitation2112Reason | null>(null);
  const askedFor = useRef("");

  useEffect(() => {
    if (!postId || askedFor.current === postId) return;
    askedFor.current = postId;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchHesitationAsk2112(postId, ctrl.signal).then((ask) => { if (ask) setPhase((p) => (p === "wait" ? "ask" : p)); });
    }, ASK_DELAY_MS);
    return () => { window.clearTimeout(timer); ctrl.abort(); askedFor.current = ""; };
  }, [postId]);

  useEffect(() => {
    if (phase !== "answered") return;
    const a = window.setTimeout(() => setPhase("leaving"), ANSWER_SHOWN_MS);
    return () => window.clearTimeout(a);
  }, [phase]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const b = window.setTimeout(() => setPhase("gone"), 450);
    return () => window.clearTimeout(b);
  }, [phase]);

  if (phase === "wait" || phase === "gone") return null;

  const pick = (r: Hesitation2112Reason) => {
    if (phase !== "ask") return;
    sendHesitation2112(postId, r);
    setReason(r);
    setPhase(r === "dismissed" ? "leaving" : "answered");
  };
  const answerKey = reason && reason !== "dismissed" ? (`a_${reason}` as Hesitation2112Key) : null;

  return (
    <div
      className={`hz2112 relative mt-3 overflow-hidden rounded-2xl bg-white p-3 sm:p-4 ${className}`}
      style={{
        boxShadow: "inset 0 0 0 2px #FD6D1C, 0 10px 24px -16px rgba(124,34,4,.35)",
        opacity: phase === "leaving" ? 0 : 1,
        transform: phase === "leaving" ? "translateY(-4px)" : "none",
        transition: "opacity .4s ease, transform .4s ease",
        colorScheme: "light",
      }}
      role="region"
      aria-live="polite"
      aria-label={hz2112(lang, "title")}
      data-hesitation-2112={phase === "ask" ? "question" : reason || "fermee"}
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: "linear-gradient(90deg,#FD6D1C,#E53715)" }} />
      {phase === "ask" && (
        <>
          <div className="flex items-start gap-2 pr-10">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: "linear-gradient(135deg,#FD6D1C,#E53715)" }} aria-hidden="true">
              <AppIcon name="question" size={18} color="#FFFFFF" />
            </span>
            <p className="pt-1 text-[17px] font-extrabold leading-snug" style={{ color: "#210702" }}>{hz2112(lang, "title")}</p>
          </div>
          <button
            type="button"
            onClick={() => pick("dismissed")}
            aria-label={hz2112(lang, "close")}
            className="absolute right-1.5 top-1.5 grid h-10 w-10 place-items-center rounded-full"
            style={{ color: "#A82E06" }}
            data-hesitation-2112-close=""
          >
            <AppIcon name="close" size={18} color="currentColor" />
          </button>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {CHOICES.map((c) => (
              <button
                key={c.reason}
                type="button"
                onClick={() => pick(c.reason)}
                className="hz2112-btn flex min-h-[48px] items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[14px] sm:px-3 sm:text-[15px] font-bold leading-tight"
                style={{ background: "#FFF1E6", color: "#A82E06", boxShadow: "inset 0 0 0 1.5px #FDB48A" }}
                data-hesitation-2112-reason={c.reason}
              >
                <AppIcon name={c.icon} size={18} color="#E53715" />
                <span className="min-w-0">{hz2112(lang, c.reason)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {answerKey && (phase === "answered" || phase === "leaving") && (
        <p className="flex items-start gap-2 text-[15px] font-bold leading-snug" style={{ color: "#210702" }} data-hesitation-2112-answer={reason || ""}>
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full" style={{ background: "linear-gradient(135deg,#FD6D1C,#E53715)" }} aria-hidden="true">
            <AppIcon name="check" size={16} color="#FFFFFF" />
          </span>
          <span className="pt-0.5">{hz2112(lang, answerKey)}</span>
        </p>
      )}
      <style>{`.hz2112-btn{transition:transform .12s ease,background .15s ease}.hz2112-btn:hover{background:#FFE2CC!important}.hz2112-btn:active{transform:scale(.97)}@media (prefers-reduced-motion:reduce){.hz2112,.hz2112-btn{transition:none!important}}`}</style>
    </div>
  );
}

export default HesitationCard2112;
