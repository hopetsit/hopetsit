"use client";
// 05/12 (LEO, build 655, contrat CONTRAT_RETROUVER_655.md) — tableau de bord du propriétaire : « Tes profils », deux rangées
// horizontales « Mes préférés » et « Vus récemment » (photo, prénom, prix de la candidature en cours s'il y en a une).
// Un appui : la fiche du candidat dans SA demande quand une candidature est en cours, sinon le profil. Bloc absent tant que
// les deux listes sont vides (ou si le serveur ne les donne pas). Tous les hooks avant le moindre retour.
import { useEffect, useState } from "react";
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { useT } from "@/lib/i18n/LanguageProvider";
import { v655 } from "@/lib/i18n/v655";
import { getFavorites0512, getViewedProviders0512, type ProfileEntry655 } from "@/lib/api";
import { TONE_0512 } from "@/components/V655";
import { useFavs0512, loadFavs0512 } from "@/lib/favStore0512";

const INK = "#231715";
const INK2 = "#6E4F48";
const live = (s: string) => s === "pending" || s === "accepted";
export function hrefOf0512(e: ProfileEntry655): string {
  const c = e.candidacies.find((x) => live(x.status));
  if (c) return `/application/${encodeURIComponent(c.applicationId)}?from=profils`;
  return e.provider?.profilePath || `/p/${e.providerRole}/${encodeURIComponent(e.providerId)}`;
}
function money(v: number, cur: string, lang: string) {
  try { return new Intl.NumberFormat(lang, { style: "currency", currency: cur || "EUR", maximumFractionDigits: Number.isInteger(v) ? 0 : 2 }).format(v); } catch { return `${v} ${cur}`; }
}

function Card({ e, lang, fav, row }: { e: ProfileEntry655; lang: string; fav: boolean; row: "fav" | "vu" }) {
  const p = e.provider;
  const tone = TONE_0512[e.providerRole];
  const name = p?.firstName || p?.name?.split(" ")[0] || "—";
  const c = e.candidacies.find((x) => live(x.status));
  return (
    <li className="w-[132px] shrink-0 snap-start">
      <Link href={hrefOf0512(e)} onClick={() => trackSiteEvent("cta_click", { label: `accueil_profils_ouvert_${row}` })} data-profile-card-0512={c ? "cand" : "profil"}
        className="flex h-full flex-col items-center rounded-[20px] bg-white px-2.5 pb-3 pt-3 text-center transition hover:-translate-y-0.5" style={{ boxShadow: "inset 0 0 0 1px #F1E2DC, 0 6px 16px -12px rgba(35,23,21,.4)" }}>
        <span className="relative">
          {p?.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.avatar} alt="" className="h-16 w-16 rounded-full object-cover" style={{ boxShadow: `0 0 0 2.5px ${tone.c}` }} />
          ) : (
            <span className="grid h-16 w-16 place-items-center rounded-full text-xl font-bold text-white" style={{ background: tone.dark }}>{name.slice(0, 1).toUpperCase()}</span>
          )}
          {fav && <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-white" style={{ boxShadow: "0 2px 6px rgba(35,23,21,.25)" }}><AppIcon name="heart-fill" size={13} color="#C92A12" /></span>}
          {p?.video && <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full" style={{ background: tone.c, boxShadow: "0 0 0 2px #fff" }}><AppIcon name="play" size={10} color="#fff" /></span>}
        </span>
        <span className="mt-2 block w-full text-[14px] font-extrabold leading-tight" style={{ color: INK }}>{name}</span>
        <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold" style={{ color: tone.dark }}>
          <AppIcon name={e.providerRole === "walker" ? "walker" : "home"} size={11} color={tone.dark} />
          {p && p.rating > 0 ? `★ ${p.rating.toFixed(1)}` : p?.city || ""}
        </span>
        {c ? (
          <span className="mt-1.5 block rounded-full px-2 py-0.5 text-[12px] font-extrabold" style={{ background: "#FBE9E5", color: "#9E1F0B" }} data-profile-price-0512="">
            {c.total != null ? money(c.total, c.currency, lang) : v655(lang, "price_soon")}
          </span>
        ) : null}
        {c && <span className="mt-1 block text-[10px] font-bold uppercase tracking-wide" style={{ color: INK2 }}>{v655(lang, "applied")}</span>}
      </Link>
    </li>
  );
}

export function MyProfiles0512() {
  const { lang } = useT();
  const favState = useFavs0512();
  const [favs, setFavs] = useState<ProfileEntry655[] | null>(null);
  const [viewed, setViewed] = useState<ProfileEntry655[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadFavs0512();
    getFavorites0512(true).then((l) => { if (alive) setFavs(l); }).catch(() => { if (alive) setFavs([]); });
    getViewedProviders0512().then((l) => { if (alive) setViewed(l); }).catch(() => { if (alive) setViewed([]); });
    return () => { alive = false; };
  }, []);
  if (favs === null || viewed === null) return null;
  if (favs.length === 0 && viewed.length === 0) return null;
  const favIds = favState.status === "ready" ? favState.ids : Object.fromEntries(favs.map((f) => [f.providerId, f.providerRole]));
  const rows: { key: "fav" | "vu"; title: string; list: ProfileEntry655[] }[] = [
    { key: "fav" as const, title: v655(lang, "row_fav"), list: favs },
    { key: "vu" as const, title: v655(lang, "row_viewed"), list: viewed },
  ].filter((r) => r.list.length > 0 || (r.key === "fav" && favState.status !== "off")); // préférés coupés : pas d'invitation à toucher un cœur absent
  return (
    <section className="rounded-[24px] p-4 md:p-5" style={{ background: "#FFF6F2", boxShadow: "inset 0 0 0 1px #F6D9CF" }} data-my-profiles-0512={`${favs.length}/${viewed.length}`} aria-labelledby="myprofiles-title">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white"><AppIcon name="heart-fill" size={18} color="#C92A12" /></span>
        <div className="min-w-0">
          <h2 id="myprofiles-title" className="font-display text-xl font-bold tracking-[-0.02em]" style={{ color: INK }}>{v655(lang, "profiles_title")}</h2>
          <p className="mt-0.5 text-[13px] leading-snug" style={{ color: INK2 }}>{v655(lang, "profiles_sub")}</p>
        </div>
      </div>
      {rows.map((r) => (
        <div key={r.key} className="mt-4" data-my-profiles-row={r.key}>
          <h3 className="flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wide text-[#9E1F0B]">
            <AppIcon name={r.key === "fav" ? "heart" : "clock"} size={14} color="#C92A12" />{r.title}
            {r.list.length > 0 && <span className="rounded-full bg-white px-1.5 text-[11px]">{r.list.length}</span>}
          </h3>
          {r.list.length === 0 ? (
            <p className="mt-2 rounded-2xl bg-white px-3 py-2.5 text-[13px] font-semibold leading-snug" style={{ color: INK2 }}>{v655(lang, "row_fav_empty")}</p>
          ) : (
            <ul className="-mx-1 mt-2 flex snap-x gap-2.5 overflow-x-auto px-1 pb-2 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
              {r.list.map((e) => <Card key={`${r.key}-${e.providerId}`} e={e} lang={lang} fav={!!favIds[e.providerId]} row={r.key} />)}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}
export default MyProfiles0512;
