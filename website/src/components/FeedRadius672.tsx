"use client";

// 672 (LEO, 21/12/2026) — « Distance des demandes » dans le profil d'un gardien ou d'un promeneur : la cible du bouton
// « Changer » de la liste des demandes (« Demandes à 20 km autour de toi · Changer »). Un appui = enregistré tout de
// suite, sur la même route que l'app (le serveur note que c'est un CHOIX : la liste et les alertes suivent ce rayon).
// Teintes du profil, aucun gris. ⚠️ Tous les hooks en tête, avant tout retour.
import { useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { RADIUS_ANCHOR_672 } from "@/components/RadiusLine672";
import { setMyCoverageRadius672 } from "@/lib/api";
import { w672 } from "@/lib/i18n/web672";

const STEPS = [5, 10, 20, 30, 50, 100];
const TONE = {
  sitter: { tint: "#E3EDFF", ink: "#163F9F", action: "#204FC4", fg: "#FFFFFF" },
  walker: { tint: "#DDF7E7", ink: "#04552D", action: "#08753B", fg: "#FFFFFF" },
};
const TXT = { ink: "#2b1712", fg: "#704136" };
const PAPER = { bg: "#FFFFFF" };
const ERR = { fg: "#A82E06" };

export function FeedRadius672({ role, lang, current }: { role: "sitter" | "walker"; lang: string; current: number | null }) {
  const [km, setKm] = useState<number | null>(current);
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const box = useRef<HTMLElement | null>(null);
  useEffect(() => { setKm(current); }, [current]);
  // Arrivée par « Changer » (/profile#distance-672) : la section vient sous les yeux.
  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash !== `#${RADIUS_ANCHOR_672}`) return;
    const id = window.setTimeout(() => box.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 250);
    return () => window.clearTimeout(id);
  }, []);
  const T = TONE[role];
  const steps = km && !STEPS.includes(km) ? [...STEPS, km].sort((a, b) => a - b) : STEPS;
  const pick = async (v: number) => {
    if (busy != null || v === km) return;
    setBusy(v); setMsg(null);
    try {
      await setMyCoverageRadius672(role, v);
      setKm(v);
      setMsg({ ok: true, text: w672(lang, "radius_saved") });
      trackSiteEvent("cta_click", { label: `profil_distance672_${v}` });
    } catch {
      setMsg({ ok: false, text: w672(lang, "radius_err") });
    } finally { setBusy(null); }
  };
  return (
    <section ref={box} id={RADIUS_ANCHOR_672} className="scroll-mt-24 rounded-[24px] p-5" style={{ background: PAPER.bg, boxShadow: `0 0 0 1.5px ${T.tint}` }} data-feed-radius-672={km ?? ""}>
      <h2 className="flex items-center gap-2 font-display text-[19px] font-bold leading-tight" style={{ color: TXT.ink }}>
        <AppIcon name="pin" size={19} color={T.action} />{w672(lang, "radius_title")}
      </h2>
      <p className="mt-1.5 text-[14.5px] leading-snug" style={{ color: TXT.fg }}>{w672(lang, "radius_sub")}</p>
      <div className="mt-3.5 flex flex-wrap gap-2" role="radiogroup" aria-label={w672(lang, "radius_title")}>
        {steps.map((v) => {
          const on = v === km;
          return (
            <button key={v} type="button" role="radio" aria-checked={on} disabled={busy != null} onClick={() => void pick(v)}
              className="inline-flex min-h-[44px] min-w-[72px] items-center justify-center gap-1.5 rounded-full px-4 text-[15px] font-extrabold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait"
              style={on ? { background: T.action, color: T.fg, outlineColor: T.action } : { background: T.tint, color: T.ink, outlineColor: T.action }}
              data-feed-radius-672-step={v}>
              {busy === v && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
              {v.toLocaleString(lang)} km
            </button>
          );
        })}
      </div>
      {msg && <p className="mt-2.5 text-[14px] font-bold" style={{ color: msg.ok ? T.ink : ERR.fg }} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
    </section>
  );
}
