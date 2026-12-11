"use client";
// 05/12 (LEO, build 655, contrat CONTRAT_RETROUVER_655.md) — tableau de bord du propriétaire : « Tes profils », deux rangées
// horizontales « Mes préférés » et « Vus récemment » (photo, prénom, prix de la candidature en cours s'il y en a une).
// Un appui : la fiche du candidat dans SA demande quand une candidature est en cours, sinon le profil. Bloc absent tant que
// les deux listes sont vides (ou si le serveur ne les donne pas). Tous les hooks avant le moindre retour.
import { useEffect, useRef, useState } from "react";
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { useT } from "@/lib/i18n/LanguageProvider";
import { v655 } from "@/lib/i18n/v655";
import { getFavorites0512, getViewedProviders0512, removeViewedProvider661, clearViewedProviders661, restoreViewedProviders661, type ProfileEntry655, type ViewedRemoved661 } from "@/lib/api";
import { TONE_0512, VideoDot0512 } from "@/components/V655";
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

function Card({ e, lang, fav, row, onRemove }: { e: ProfileEntry655; lang: string; fav: boolean; row: "fav" | "vu"; onRemove?: () => void }) {
  const p = e.provider;
  const tone = TONE_0512[e.providerRole];
  const name = p?.firstName || p?.name?.split(" ")[0] || "—";
  const c = e.candidacies.find((x) => live(x.status));
  return (
    <li className="relative w-[132px] shrink-0 snap-start">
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
          {p?.video && <VideoDot0512 role={e.providerRole} name={name} />}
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
      {onRemove && (
        // 661 — « × » : retire ce profil de « Vus récemment » (préférés, candidatures et conversations intacts).
        <button type="button" onClick={onRemove} data-viewed-remove-661={e.providerId}
          aria-label={v655(lang, "viewed_remove_name", { name })} title={v655(lang, "viewed_remove")}
          className="absolute left-0.5 top-0.5 grid h-9 w-9 place-items-center rounded-full">
          <span className="grid h-6 w-6 place-items-center rounded-full text-white" style={{ background: "rgba(23,20,31,.78)", boxShadow: "0 0 0 1.5px #fff, 0 2px 6px rgba(35,23,21,.25)" }}>
            <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </span>
        </button>
      )}
    </li>
  );
}

export function MyProfiles0512() {
  const { lang } = useT();
  const favState = useFavs0512();
  const [favs, setFavs] = useState<ProfileEntry655[] | null>(null);
  const [viewed, setViewed] = useState<ProfileEntry655[] | null>(null);
  // 661 — message court « Profil retiré / Liste effacée » + « Annuler » (5 s).
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (text: string, undo?: () => void) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ text, undo });
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  const undoWith = (before: ProfileEntry655[], entries: ViewedRemoved661[]) => () => {
    setToast(null);
    setViewed((cur) => {
      const ids = new Set(before.map((x) => x.providerId));
      return [...(cur || []).filter((x) => !ids.has(x.providerId)), ...before];
    });
    restoreViewedProviders661(entries).catch(() => { /* la prochaine lecture dira la vérité */ })
      .finally(() => { getViewedProviders0512().then((l) => setViewed(l)).catch(() => { /* garder l'écran */ }); });
  };
  const removeOne = (e: ProfileEntry655) => {
    const before = viewed || [];
    setViewed(before.filter((x) => x.providerId !== e.providerId));
    removeViewedProvider661(e.providerId, e.providerRole)
      .then((entries) => showToast(v655(lang, "viewed_removed"), undoWith(before, entries)))
      .catch(() => { setViewed(before); showToast(v655(lang, "viewed_err")); });
  };
  const clearAll = () => {
    const before = viewed || [];
    setViewed([]);
    clearViewedProviders661()
      .then((entries) => showToast(v655(lang, "viewed_cleared"), undoWith(before, entries)))
      .catch(() => { setViewed(before); showToast(v655(lang, "viewed_err")); });
  };
  useEffect(() => {
    let alive = true;
    loadFavs0512();
    getFavorites0512(true).then((l) => { if (alive) setFavs(l); }).catch(() => { if (alive) setFavs([]); });
    getViewedProviders0512().then((l) => { if (alive) setViewed(l); }).catch(() => { if (alive) setViewed([]); });
    return () => { alive = false; };
  }, []);
  const toastEl = toast ? (
    <div role="status" aria-live="polite" data-viewed-toast-661="" className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-[14px] font-semibold text-white" style={{ background: "#231715", boxShadow: "0 10px 30px -10px rgba(35,23,21,.6)" }}>
      <span className="min-w-0 flex-1">{toast.text}</span>
      {toast.undo && <button type="button" onClick={toast.undo} data-viewed-undo-661="" className="shrink-0 rounded-full px-3 py-1 font-extrabold" style={{ color: "#FFB4A6" }}>{v655(lang, "viewed_undo")}</button>}
    </div>
  ) : null;
  if (favs === null || viewed === null) return toastEl;
  if (favs.length === 0 && viewed.length === 0) return toastEl;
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
              {r.list.map((e) => <Card key={`${r.key}-${e.providerId}`} e={e} lang={lang} fav={!!favIds[e.providerId]} row={r.key} onRemove={r.key === "vu" ? () => removeOne(e) : undefined} />)}
              {r.key === "vu" && (
                <li className="w-[104px] shrink-0 snap-start">
                  <button type="button" onClick={clearAll} data-viewed-clear-661=""
                    className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-[20px] px-2 py-3 text-center text-[12px] font-extrabold" style={{ color: INK2, boxShadow: "inset 0 0 0 1.2px #EBD6CF" }}>
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-white"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={INK2} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" /></svg></span>
                    {v655(lang, "viewed_clear_all")}
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      ))}
      {toastEl}
    </section>
  );
}
export default MyProfiles0512;
