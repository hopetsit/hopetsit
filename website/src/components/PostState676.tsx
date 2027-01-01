"use client";

// 676 (LEO, 01/01/2027, accord écrit de Daniel : « Oui, ajoute-les ») — « Tu cherches toujours ? » (Oui / Non) et « Remettre en
// ligne », sur MES demandes. Même route, mêmes règles et mêmes phrases que l'app (post_state676.dart). « Non » retire la
// demande pour de bon : toujours confirmé. Serveur plus ancien : aucun de ces champs, rien ne s'affiche.
import { useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { Confirm676 } from "@/components/Confirm676";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { ApiError, answerStillLooking676, type RequestPost } from "@/lib/api";
import { q676 } from "@/lib/i18n/demande676";
import { postState676, stillKey676 } from "@/lib/postState676";

export function PostState676({ post, id, lang, onAnswer }: { post: RequestPost; id: string; lang: string; /** `gone` : la demande quitte la liste ; `online` : elle est en ligne, plus rien à demander. */ onAnswer: (r: { text: string; good: boolean; gone: boolean; online: boolean }) => void }) {
  const [busy, setBusy] = useState("");
  const [ask, setAsk] = useState(false);
  const s = postState676(post);
  if (!s) return null;
  const q = (k: string) => q676(lang, k);
  async function answer(v: "yes" | "no") {
    if (busy) return;
    setBusy(v);
    try {
      const r = await answerStillLooking676(id, v);
      trackSiteEvent("cta_click", { label: `cherche_toujours_${v === "yes" ? "oui" : "non"}_676` });
      setAsk(false);
      onAnswer({ text: q(stillKey676(v === "yes", r.ok, r.why)), good: r.ok, gone: v === "no" && r.ok && r.why !== "booked", online: r.ok });
    } catch (e) {
      const gone = e instanceof ApiError && (e.details as { why?: string } | null)?.why === "gone";
      setAsk(false);
      onAnswer({ text: q(gone ? "still676_gone" : "still676_error"), good: false, gone: false, online: false });
    } finally { setBusy(""); }
  }
  const paused = s === "paused";
  return (
    <section className="k-owner mb-4 rounded-[20px] p-4" style={{ background: "var(--k-tint)" }} data-etat-676={s}>
      <h3 className="flex items-start gap-2.5 font-display text-[17px] font-bold leading-snug text-ink"><AppIcon name={paused ? "clock" : "question"} size={21} color="var(--k-deep)" className="mt-[1px] shrink-0" />{q(paused ? "pause676_title" : "still676_title")}</h3>
      <p className="mt-1.5 text-[15px] leading-snug text-ink">{q(paused ? "pause676_body" : "still676_body")}</p>
      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
        <button type="button" disabled={!!busy} className="k667-btn !min-h-[48px] !text-[15px]" onClick={() => void answer("yes")} data-encore-676="oui">{q(paused ? "pause676_cta" : "still676_yes")}</button>
        {!paused && <button type="button" disabled={!!busy} className="k667-btn k667-btn--soft !min-h-[48px] !text-[15px]" onClick={() => setAsk(true)} data-encore-676="non">{q("still676_no")}</button>}
      </div>
      {ask && <Confirm676 role="owner" title={q("misc569_confirm_title")} lines={[q("still676_confirm")]} yes={q("still676_confirm_yes")} no={q("still676_confirm_no")} busy={!!busy} onYes={() => void answer("no")} onNo={() => setAsk(false)} />}
    </section>
  );
}
