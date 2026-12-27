"use client";

// 27/12/2026 (SAM, ordre écrit de Daniel : « on commence par l'app obligatoire, et s'il commence par hasard par le site
// il faut finir sur l'app sinon ce n'est pas validé »). ÉCRAN « DERNIÈRE ÉTAPE : OUVRE L'APP ».
// Affiché à la place de « Demande publiée » quand le serveur répond `appRequired: true` : la demande est enregistrée
// mais hors ligne (aucun gardien prévenu) jusqu'à l'ouverture de l'app avec ce compte.
//   · « Ouvrir l'app HoPetSit » : bouton existant (jeton à usage unique → l'app s'ouvre DÉJÀ connectée, v146) quand une
//     session est ouverte sur le site ; sinon le lien de la demande (`appLink`, schéma hopetsit://) ;
//   · « Installer l'app (gratuite) » : store de l'appareil (bouton existant) ;
//   · 3 étapes, et le rappel de l'e-mail envoyé par le serveur.
// Zéro gris (encres #210702 / #6A3825, orange propriétaire). Tous les hooks en tête. 9 langues (lib/i18n/app2712).

import { useEffect, useState } from "react";
import { GetAppButton } from "@/components/GetAppButton";
import { OpenInAppButton } from "@/components/OpenInAppButton";
import { Rex667 } from "@/components/Kit667";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import type { Lang } from "@/lib/i18n/langs";
import { a2712 } from "@/lib/i18n/app2712";

/** `https://www.hopetsit.com/app/demande?l=…` → `hopetsit://app/demande?l=…` (l'app 647+ ouvre ce lien déjà connectée). */
export function appScheme2712(appLink?: string | null): string {
  const m = /^https:\/\/(?:www\.)?hopetsit\.com\/(app\/demande\?.+)$/.exec(String(appLink || ""));
  return m ? `hopetsit://${m[1]}` : "";
}

export function AppRequired2712({ lang, appLink, compact = false, where = "fin" }: {
  lang: Lang; appLink?: string | null; compact?: boolean; /** repère de mesure : fin | confirmer | liste */ where?: string;
}) {
  const [logged, setLogged] = useState(false);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    try { setLogged(!!window.localStorage.getItem("hopetsit_token")); } catch { setLogged(false); }
    trackSiteEvent("cta_click", { label: `app2712_vu_${where}` });
  }, [where]);
  const scheme = appScheme2712(appLink);

  function openByLink() {
    trackSiteEvent("cta_click", { label: "app2712_ouvrir" });
    setMissing(false);
    let opened = false;
    const onVis = () => { if (document.visibilityState === "hidden") opened = true; };
    document.addEventListener("visibilitychange", onVis);
    try { window.location.href = scheme || "hopetsit://posts"; } catch { /* schéma inconnu (ordinateur) */ }
    setTimeout(() => { document.removeEventListener("visibilitychange", onVis); if (!opened) setMissing(true); }, 1500);
  }

  const steps = [a2712(lang, "step1"), a2712(lang, "step2"), a2712(lang, "step3")];
  return (
    <section
      data-testid="app-required-2712"
      className={`mx-auto w-full max-w-md rounded-[24px] bg-white text-center ${compact ? "p-4" : "p-5 sm:p-7"}`}
      style={{ boxShadow: "0 0 0 2px #E53715, 0 14px 30px -18px rgba(33,7,2,.5)" }}
    >
      {!compact && <Rex667 pose="happy" size={116} className="mx-auto" />}
      <p className="inline-block rounded-full bg-owner-light px-3 py-1 text-[13px] font-extrabold text-owner-dark" data-testid="app-required-saved-2712">✓ {a2712(lang, "saved")}</p>
      <h1 className="mt-2 font-display text-[26px] font-extrabold leading-tight text-ink">{a2712(lang, "title")}</h1>
      <p className="mt-2 text-[16px] font-semibold leading-snug text-ink">{a2712(lang, "body")}</p>
      <p className="mt-1 text-[14px] font-semibold leading-snug" style={{ color: "#6A3825" }}>{a2712(lang, "not_yet")}</p>

      <div className="mt-5 flex flex-col items-stretch gap-2.5" onClickCapture={() => trackSiteEvent("cta_click", { label: "app2712_bouton" })}>
        {logged ? (
          <OpenInAppButton label={a2712(lang, "open")} className="[&_button]:min-h-[54px] [&_button]:w-full [&_button]:justify-center [&_button]:rounded-full [&_button]:text-[17px] [&_button]:font-extrabold" />
        ) : (
          <button type="button" onClick={openByLink} data-testid="app-required-open-2712"
            className="flex min-h-[54px] w-full items-center justify-center rounded-full bg-owner px-6 text-[17px] font-extrabold text-white transition hover:bg-owner-dark">
            {a2712(lang, "open")}
          </button>
        )}
        <GetAppButton label={a2712(lang, "get")}
          className="flex min-h-[50px] w-full items-center justify-center rounded-full border-2 border-owner bg-white px-6 text-[16px] font-extrabold text-owner-dark" />
      </div>
      {missing && <p role="status" className="mt-2 text-[13.5px] font-semibold leading-snug text-owner-dark" data-testid="app-required-missing-2712">{a2712(lang, "step1")}</p>}

      <ol className="mt-5 space-y-2 text-left" data-testid="app-required-steps-2712">
        {steps.map((s, i) => (
          <li key={s} className="flex items-start gap-3 rounded-[16px] bg-owner-light px-3 py-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-owner text-[14px] font-extrabold text-white">{i + 1}</span>
            <span className="text-[14.5px] font-semibold leading-snug text-ink">{s}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[13.5px] font-semibold leading-snug" style={{ color: "#6A3825" }}>{a2712(lang, "mail")}</p>
      {!compact && <p className="mt-1 text-[13px] leading-snug" style={{ color: "#6A3825" }}>{a2712(lang, "why")}</p>}
    </section>
  );
}

export default AppRequired2712;
