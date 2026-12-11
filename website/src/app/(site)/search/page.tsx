"use client";

// v23.1 part 146 — Page recherche providers (sitters + walkers).
// Owner only — sitter/walker n'a pas vocation à chercher des providers.

import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
// 1011 (ZOE, ordre de Daniel « les pages ne sont pas à jour dans les autres langues ») — textes en 9 langues.
import { g1011 } from "@/lib/i18n/langues1011";
import { formatMoney, ownerPays0512, providerCurrency, providerFrom, type ProviderRateSource } from "@/lib/providerRates";
import BackLink from "@/components/BackLink";
import { AppIcon } from "@/components/AppIcon";
// 06/12 (LEO, décision BOB) — signe vidéo unique sur la photo, lecture sans quitter la recherche.
import { VideoDot0512, VideoModal0512 } from "@/components/V655";
import {
  ApiError,
  getStoredUser,
  listSitters,
  listWalkers,
  ProviderProfile,
  videoOf0512,
} from "@/lib/api";

type ProviderKind = "sitter" | "walker";

export default function SearchPage() {
  const { t, lang } = useT();
  const g = (k: string) => g1011(lang, k);
  const router = useRouter();
  const [kind, setKind] = useState<ProviderKind>("sitter");
  const [city, setCity] = useState("");
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const u = getStoredUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    if (u.role !== "owner") {
      router.replace("/dashboard");
      return;
    }
    fetchList(kind, "");
  }, [router]);

  async function fetchList(k: ProviderKind, cityFilter: string) {
    setLoading(true);
    setError(null);
    try {
      const res =
        k === "walker"
          ? await listWalkers({ city: cityFilter || undefined, limit: 30 })
          : await listSitters({ city: cityFilter || undefined, limit: 30 });
      setProviders(res.providers);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.replace("/login");
        return;
      }
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    fetchList(kind, city.trim());
  }

  function switchKind(k: ProviderKind) {
    setKind(k);
    fetchList(k, city.trim());
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 md:py-16">
      <div className="mb-6">
        <BackLink href="/dashboard" label={t("nav_dashboard")} />
      </div>

      <h1 className="font-display text-3xl font-extrabold md:text-4xl">
        {g("search_title")}
      </h1>
      <p className="mt-2 text-ink-muted">
        {g("search_intro")}
      </p>

      {/* Toggle sitter / walker */}
      <div className="mt-8 inline-flex rounded-full bg-tint p-1">
        <button
          type="button"
          onClick={() => switchKind("sitter")}
          className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
            kind === "sitter"
              ? "bg-sitter text-white shadow-sm"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <span className="inline-flex items-center gap-1.5"><AppIcon name="home" size={15} color={kind === "sitter" ? "#fff" : "#2563EB"} />{g("search_tab_sitters")}</span>
        </button>
        <button
          type="button"
          onClick={() => switchKind("walker")}
          className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
            kind === "walker"
              ? "bg-walker text-white shadow-sm"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          <span className="inline-flex items-center gap-1.5"><AppIcon name="walker" size={15} color={kind === "walker" ? "#fff" : "#16A34A"} />{g("search_tab_walkers")}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder={g("search_city_ph")}
          className="flex-1 rounded-full border border-line-strong px-5 py-2.5 text-sm focus:border-walker focus:outline-none focus:ring-2 focus:ring-walker/20"
        />
        <button
          type="submit"
          className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
        >
          {g("search_btn")}
        </button>
      </form>

      {error && (
        <div className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-12 text-center text-ink-muted">{t("common_loading")}</div>
      ) : providers.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-dashed border-line-strong px-6 py-16 text-center">
          <p className="text-2xl">🔍</p>
          <p className="mt-3 font-semibold text-ink">{g("search_none")}</p>
          <p className="mt-1 text-sm text-ink-muted">
            {g("search_none_sub")}
          </p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((p) => (
            <ProviderCard key={p.id} provider={p} kind={kind} />
          ))}
        </div>
      )}
    </div>
  );
}

function ProviderCard({
  provider,
  kind,
}: {
  provider: ProviderProfile;
  kind: ProviderKind;
}) {
  const rating = provider.averageRating ?? provider.rating ?? 0;
  const cheapestWalk = (provider.walkRates || [])
    .filter((r) => r.enabled !== false)
    .map((r) => r.basePrice)
    .sort((a, b) => a - b)[0];
  // 01/10 (607, décision 4.3) — même règle que la fiche et la carte : un
  // gardien qui n'a QU'un tarif semaine / mois affiche « dès 100 €/sem. »,
  // toujours avec son unité (providerFrom : jour, heure, semaine, mois).
  const { t, lang } = useT();
  const g = (k: string) => g1011(lang, k);
  const [vidOpen, setVidOpen] = useState(false);
  const video = videoOf0512(provider);
  const firstName = (provider.name || "").split(" ")[0] || provider.name || "";
  const from = providerFrom(kind === "walker" ? "walker" : "sitter", provider as ProviderRateSource);
  const startingPrice = from
    // 05/12 (audit #12) — prix payé par le propriétaire, frais compris (20 %, 15 % pour un « Top »).
    ? `${formatMoney(ownerPays0512(from.value, provider.isTopSitter === true || provider.isTopWalker === true), providerCurrency(provider as ProviderRateSource), lang)}/${t(from.unitKey)}`
    : cheapestWalk ? formatMoney(ownerPays0512(cheapestWalk, provider.isTopWalker === true), providerCurrency(provider as ProviderRateSource), lang) : null;
  const color = kind === "walker" ? "walker" : "sitter";

  return (
    <div className="relative">
    {video && (
      <span className="pointer-events-none absolute left-5 top-5 z-[1] h-14 w-14">
        <VideoDot0512 className="pointer-events-auto" role={kind} name={firstName} onPlay={() => setVidOpen(true)} attrs={{ "data-search-play-0612": String(provider.id) }} />
      </span>
    )}
    {video && vidOpen && <VideoModal0512 video={video} name={firstName} role={kind} providerId={String(provider.id)} where="search" onClose={() => setVidOpen(false)} />}
    <Link
      href={`/book/${kind}/${provider.id}`}
      className="group block rounded-2xl border border-line bg-white p-5 shadow-card transition hover:border-line-strong hover:shadow-lg"
    >
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-owner-light text-2xl">
          {provider.avatar?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={provider.avatar.url} alt="" className="h-full w-full object-cover" />
          ) : (
            /* v404 — Daniel : emoji chien 🐶 au lieu de l'icône grise quand pas de photo. */
            <span aria-hidden="true">🐶</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold text-ink">{provider.name}</div>
          {provider.location?.city && (
            <div className="mt-0.5 text-xs text-ink-muted">
              📍 {provider.location.city}
            </div>
          )}
          {rating > 0 && (
            <div className="mt-1 text-xs text-amber-600">
              ★ {rating.toFixed(1)}
              {provider.reviewsCount ? (
                <span className="text-ink-muted"> ({provider.reviewsCount})</span>
              ) : null}
            </div>
          )}
        </div>
        {/* v23.1.270 — Daniel : "pourquoi tous les profils ont le badge Top".
            Avant, le badge "Top" s'affichait sur isBoosted/isMapBoosted (= a
            payé un boost), donc sur quasi tous les profils boostés. Le vrai
            statut Top est le mérite loyalty (isTopSitter/isTopWalker). On
            sépare : 🏆 Top = mérite ; 🚀 Boosté = promotion payée. */}
        {(provider.isTopSitter || provider.isTopWalker) && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
            {g("search_top")}
          </span>
        )}
        {(provider.isBoosted || provider.isMapBoosted) && (
          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-800">
            {g("search_boosted")}
          </span>
        )}
      </div>

      {provider.bio && (
        <p className="mt-3 line-clamp-2 text-xs text-ink-muted">{provider.bio}</p>
      )}

      <div className="mt-4 flex items-center justify-between">
        {startingPrice ? (
          <div className="text-sm">
            <span className="text-xs text-ink-muted">{t("map_member_price_from")}</span>{" "}
            <span className="font-bold text-ink">{startingPrice}</span>
          </div>
        ) : (
          <div className="text-xs text-ink-muted">{g("search_rate_on_request")}</div>
        )}
        <span className={`rounded-full bg-${color} px-3 py-1 text-xs font-semibold text-white group-hover:opacity-90`}>
          {g("search_book")}
        </span>
      </div>
    </Link>
    </div>
  );
}
