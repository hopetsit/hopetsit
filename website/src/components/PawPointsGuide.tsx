"use client";

// 02/10/2026 (607, LEO, demande de Daniel) — PAGE PUBLIQUE PawPoints
// (/pawpoints-guide, indexable) : à quoi ça sert, comment gagner, paliers,
// récompenses et leur coût, collection de peluches (5 + la dorée), honnêteté.
// Tout vient du catalogue UNIQUE de ZOE (catalog607, rendu côté serveur puis
// relu ici) : aucun chiffre en dur. La page membre (/pawpoints) reste privée.

import { PageHero } from "@/components/PageHero";
import Link from "@/components/SiteLink";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useAuth } from "@/lib/useAuth";
import { getPawCatalog607, ppText, type PawCatalog607 } from "@/lib/api";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { PlushVideo } from "@/components/PlushVideo";
import { EarnGrid, RewardsGrid, PlushShowcase, PpTitle } from "@/components/PawPointsSections";
import { RanksLadder611 } from "@/components/Rank611";
import { PawNews1910, PodiumPublic1910 } from "@/components/Pins1910";
import { AppIcon } from "@/components/AppIcon";

const GOLD = "#C57200";
const GOLD_BG = "#FFF1D6";
const INK = "#210702";
const SOFT = "#6A3825";
const PLUSH = ["teddy", "bunny", "kitty", "puppy", "fox"];

export function PawPointsGuide({ initial }: { initial: PawCatalog607 | null }) {
  const { t, lang } = useT();
  const { user, ready } = useAuth();
  const [catalog, setCatalog] = useState<PawCatalog607 | null>(initial);
  useEffect(() => {
    if (initial) return;
    let alive = true;
    void getPawCatalog607().then((c) => { if (alive && c) setCatalog(c); });
    return () => { alive = false; };
  }, [initial]);
  let fmt = (n: number) => String(n);
  try { const nf = new Intl.NumberFormat(lang); fmt = (n: number) => nf.format(n); } catch { /* */ }
  const limit = (l: string) => (["each", "once", "daily", "daily2", "streak"].includes(l) ? t(`pp607_limit_${l}`) : "");
  const rewards = [...(catalog?.rewards ?? [])].sort((a, b) => a.cost - b.cost);

  return (
    <>
    <PageHero title={t("ppg_title")} subtitle={t("ppg_sub")} badge={<>PawPoints</>} />
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-12">
      <header className="text-center">
        {catalog?.notes?.activityOnly && (
          <p className="mx-auto mt-4 inline-flex max-w-2xl items-start gap-2 rounded-2xl bg-[#E4FAED] px-4 py-2.5 text-left text-sm font-semibold text-[#054522]" data-ppg-honest="">
            <AppIcon name="lock" size={16} color="#B06300" className="mt-0.5" /><span className="min-w-0">{ppText(catalog.notes.activityOnly, lang)}</span>
          </p>
        )}
      </header>

      {catalog && (
        <section className="mt-12" data-ppg-earn="">
          <PpTitle>{t("pp607_earn")}</PpTitle>
          <EarnGrid earn={catalog.earn} lang={lang} t={t} fmt={fmt} />
        </section>
      )}

      {rewards.length > 0 && (
        <section className="mt-12" data-ppg-rewards="">
          <PpTitle>{t("pp607_exchange")}</PpTitle>
          <RewardsGrid rewards={rewards} lang={lang} t={t} fmt={fmt} spendable={null} />
        </section>
      )}

      <section className="mt-12 rounded-[28px] p-5 md:p-8" style={{ background: "linear-gradient(160deg,#ECFCF2,#FFFFFF 70%)", boxShadow: "inset 0 0 0 1px #A9ECC6, 0 20px 40px -30px #078A3C" }} data-ppg-plush="">
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em] md:text-[28px]" style={{ color: "#054522" }}>{t("ppg_plush_title")}</h2>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed" style={{ color: "#321006" }}>{t("help607_plush_body")}</p>
          </div>
          {/* 02/10 (609) — vidéo « attraper une peluche » (capture réelle de l'app). */}
          <PlushVideo />
        </div>
        <div className="mt-6" />
        <PlushShowcase t={t}>
          <p className="mt-4 whitespace-pre-line rounded-[18px] bg-white p-4 text-sm font-semibold leading-relaxed" style={{ color: INK }}>{t("help607_plush_bonus")}</p>
        </PlushShowcase>
      </section>

      {/* 19/10 (618) — collection du mois, pins, ×2 Premium (contrat PROCHAIN_BUILD_618.md). */}
      <PawNews1910 className="mt-12" />

      {catalog?.notes && (
        <section className="mt-12 space-y-2 rounded-[24px] bg-[#FFF3E9] p-5 ring-1 ring-line">
          {Object.values(catalog.notes).map((n, i) => (
            <p key={i} className="flex items-start gap-2 text-[13px] leading-snug" style={{ color: INK }}><AppIcon name="paw" size={16} color="#B06300" className="mt-0.5" /><span className="min-w-0">{ppText(n, lang)}</span></p>
          ))}
        </section>
      )}

      {/* 04/10 (611) — les 5 rangs (Découvreur → Légende) remplacent les 7 paliers. */}
      {catalog?.ranks611 && (
        <section className="mt-12" data-ppg-ranks="">
          <PpTitle>{t("rank611_title")}</PpTitle>
          <RanksLadder611 catalog={catalog.ranks611} mine={null} />
        </section>
      )}

      <PodiumPublic1910 className="mt-12" />

      <section className="hps-brand mt-12 rounded-[28px] p-8 text-center md:rounded-[40px] md:p-12">
        <h2 className="font-display text-2xl font-bold text-white md:text-3xl">{t("ppg_cta_title")}</h2>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {ready && user ? (
            <Link href="/pawpoints" className="inline-flex min-h-[48px] items-center rounded-full bg-white px-7 text-sm font-bold text-owner-dark">{t("ppg_member_link")} →</Link>
          ) : (
            <Link href="/signup" onClick={() => trackSiteEvent("cta_click", { label: "ppg_signup" })} className="inline-flex min-h-[48px] items-center rounded-full bg-white px-7 text-sm font-bold text-owner-dark">{t("ppg_cta_signup")} →</Link>
          )}
          <Link href="/download" className="inline-flex min-h-[48px] items-center rounded-full border-2 border-white px-7 text-sm font-bold text-white">{t("s607_app")}</Link>
        </div>
      </section>
    </div>
    </>
  );
}

export default PawPointsGuide;
