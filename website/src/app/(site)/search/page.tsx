"use client";

// v23.1 part 146 — Page recherche providers (sitters + walkers).
// Owner only — sitter/walker n'a pas vocation à chercher des providers.

import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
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
  getMyProfile,
  getStoredUser,
  ProviderProfile,
  searchProviders664,
  videoOf0512,
  type AuthUser,
} from "@/lib/api";
import CityAutocomplete616, { type CityCoords } from "@/components/CityAutocomplete616";
import { SignatureButton } from "@/components/SignatureButton";
import { around664, h664 } from "@/lib/i18n/hub664";
import { useAuth } from "@/lib/useAuth";
import { DEFAULT_RADIUS_664, RADII_664, RequestGuard664, pickZone664, readZones664, savePickedZone664, saveRadius664, zoneOfProfile664, zoomForRadius664, type Zone664 } from "@/lib/zone664";
import { radius667, units667 } from "@/lib/fmt667";

type ProviderKind = "sitter" | "walker";
type Row = ProviderProfile & { distanceKm: number | null };

// 664 (13/12, cahier de Daniel §3) — la recherche part d'une ORIGINE et d'un RAYON visibles, envoyés tels quels au
// serveur (/sitters/nearby, /walkers/nearby). Avant : `/sitters?limit=30` sans position = la liste du monde entier, dont
// la plupart des profils sont à Paris, et la ville tapée était comparée lettre à lettre. Plus aucun repli : sans zone
// connue, la page demande la ville. Toute réponse d'une recherche périmée est ignorée (RequestGuard664).
export default function SearchPage() {
  const { t, lang } = useT();
  const g = (k: string) => g1011(lang, k);
  const router = useRouter();
  const { user: authUser } = useAuth();
  const [me, setMe] = useState<AuthUser | null>(null);
  const [kind, setKind] = useState<ProviderKind>("sitter");
  const [zone, setZone] = useState<Zone664 | null>(null);
  const [km, setKm] = useState<number>(DEFAULT_RADIUS_664);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [cityText, setCityText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const guard = useRef(new RequestGuard664());
  const authKey = authUser ? `${authUser.role}:${authUser.id}` : "";

  // Zone de départ : ville choisie → position (si elle est déjà autorisée) → dernière ville choisie → ville du profil.
  useEffect(() => {
    const u = getStoredUser();
    if (!u) { router.replace("/login?redirect=/search"); return; }
    if (u.role !== "owner") { router.replace("/dashboard"); return; }
    guard.current.invalidate(); // changement de compte ou de profil : ce qui est en route est périmé
    setMe(u); setRows([]); setReady(false); setZone(null); setEditing(false);
    let alive = true;
    (async () => {
      const mem = readZones664(u);
      const [phone, profile] = await Promise.all([
        mem.picked ? Promise.resolve(null) : grantedPosition664(),
        mem.picked ? Promise.resolve(null) : getMyProfile().then(zoneOfProfile664).catch(() => null),
      ]);
      if (!alive) return;
      setKm(mem.km);
      setZone(pickZone664({ picked: mem.picked, phone, lastPicked: mem.lastPicked, profile }));
      setReady(true);
    })();
    return () => { alive = false; };
  }, [router, authKey]);

  const run = useCallback(async () => {
    if (!zone) return;
    const n = guard.current.start();
    setLoading(true);
    setFailed(false);
    try {
      const list = await searchProviders664(kind, { lat: zone.lat, lng: zone.lng, radiusKm: km });
      if (!guard.current.isCurrent(n)) return;
      setRows(list);
    } catch (e) {
      if (!guard.current.isCurrent(n)) return;
      if (e instanceof ApiError && e.status === 401) { router.replace("/login?redirect=/search"); return; }
      setRows([]);
      setFailed(true);
    } finally {
      if (guard.current.isCurrent(n)) setLoading(false);
    }
  }, [zone, kind, km, router]);
  // La liste d'avant disparaît dès que la zone, le rayon ou l'onglet change : jamais Paris sous « Alhama de Murcia ».
  useEffect(() => { setRows([]); void run(); }, [run]);
  useEffect(() => { const g0 = guard.current; return () => g0.invalidate(); }, []);

  const place = !zone ? "" : zone.source === "phone" ? h664(lang, "z_me") : zone.label || h664(lang, "z_me");
  function pickCity(city: string, c: CityCoords | null) {
    setCityText(city);
    if (!c || !me) return;
    const z: Zone664 = { lat: c.lat, lng: c.lng, label: city, source: "picked" };
    savePickedZone664(me, z);
    setZone(z);
    setEditing(false);
    setCityText("");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 md:pt-12">
      <div className="mb-5">
        <BackLink href="/dashboard" label={t("nav_dashboard")} />
      </div>

      <h1 className="font-display text-[28px] font-extrabold leading-tight text-[#210702] md:text-4xl">{g("search_title")}</h1>

      <div className="mt-5 inline-flex max-w-full rounded-[26px] p-1" style={{ background: "#FFEBDE" }} role="tablist">
        {(["sitter", "walker"] as const).map((k) => {
          const on = kind === k;
          const c = k === "walker" ? "#078A3C" : "#215DEB";
          return (
            <button key={k} type="button" role="tab" aria-selected={on} onClick={() => setKind(k)} className="inline-flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-extrabold min-[360px]:px-4" style={on ? { background: c, color: "#fff" } : { color: "#5F2D1B" }}>
              <AppIcon name={k === "walker" ? "walker" : "home"} size={16} color={on ? "#fff" : c} />{g(k === "walker" ? "search_tab_walkers" : "search_tab_sitters")}
            </button>
          );
        })}
      </div>

      {/* LA ZONE, toujours écrite : d'où on cherche, et jusqu'où. */}
      {ready && zone && !editing && (
        <section className="mt-4 rounded-[22px] bg-white p-4 md:p-5" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-zone-664={zone.source} data-zone-km-664={km}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <p className="flex min-w-0 items-start gap-2 text-[17px] font-extrabold leading-snug text-[#210702]">
              <AppIcon name="pin" size={19} color="#CF3A0B" className="mt-[2px] shrink-0" />
              <span className="min-w-0">{zone.source === "phone" ? t("map_around_title") : around664(lang, place)}{zone.source === "profile" && <span className="block text-[14px] font-semibold text-[#5F2D1B]">{h664(lang, "z_from_profile")}</span>}</span>
            </p>
            <button type="button" onClick={() => { setCityText(""); setEditing(true); }} className="inline-flex min-h-[44px] items-center rounded-full px-4 text-[14px] font-bold" style={{ background: "#FFEBDE", color: "#A82E06" }} data-zone-change-664="">{h664(lang, "z_change")}</button>
          </div>
          <p className="mt-3 text-[14px] font-bold text-[#5F2D1B]" id="rayon664">{h664(lang, "z_radius")}</p>
          <div className="mt-1.5 grid max-w-md grid-cols-5 gap-1.5" role="radiogroup" aria-labelledby="rayon664">
            {RADII_664.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={km === r} onClick={() => { setKm(r); saveRadius664(me, r); }} className="min-h-[44px] whitespace-nowrap rounded-full px-1 text-[13.5px] font-extrabold" style={km === r ? { background: "#C73210", color: "#fff" } : { background: "#FFEBDE", color: "#A82E06" }}>{radius667(r, lang)}</button>
            ))}
          </div>
          <Link href={`/map?lat=${zone.lat}&lng=${zone.lng}&z=${zoomForRadius664(km).toFixed(1)}`} className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold underline underline-offset-4" style={{ color: "#A82E06" }}><AppIcon name="map" size={16} color="#A82E06" />PawMap</Link>
        </section>
      )}
      {ready && (editing || !zone) && me && (
        <section className="mt-4 rounded-[22px] bg-white p-4 md:p-5" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-zone-664="ask">
          <p className="text-[18px] font-extrabold text-[#210702]">{h664(lang, "z_need_t")}</p>
          {!zone && <p className="mt-1 text-[15px] font-semibold leading-snug text-[#5F2D1B]">{h664(lang, "z_need_s")}</p>}
          <div className="mt-3"><CityAutocomplete616 lang={lang} label={h664(lang, "z_choose")} placeholder={g("search_city_ph")} value={cityText} coords={null} onChange={pickCity} /></div>
        </section>
      )}

      {failed ? (
        <div className="mt-5 rounded-[22px] p-5" style={{ background: "#FFE2D0" }} role="alert">
          <p className="text-[16px] font-bold" style={{ color: "#902705" }}>{h664(lang, "z_error")}</p>
          <div className="mt-3 max-w-xs"><SignatureButton tone="owner" kind="secondary" label={h664(lang, "z_retry")} onClick={() => run()} /></div>
        </div>
      ) : !ready || (zone && loading && rows.length === 0) ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label={t("common_loading")}>
          {[0, 1, 2].map((k) => <div key={k} className="h-[170px] animate-pulse rounded-[22px]" style={{ background: "#FFEBDE" }} />)}
        </div>
      ) : !zone ? null : rows.length === 0 ? (
        <div className="mt-5 rounded-[22px] bg-white px-5 py-9 text-center" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-zone-empty-664="">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full" style={{ background: "#FFEBDE" }}><AppIcon name="search" size={26} color="#CF3A0B" /></span>
          <p className="mt-3 font-display text-[19px] font-extrabold text-[#210702]">{h664(lang, "z_none_t")}</p>
          <p className="mx-auto mt-1 max-w-sm text-[15px] font-semibold text-[#5F2D1B]">{place} · {radius667(km, lang)}. {h664(lang, "z_none_s")}</p>
          <div className="mx-auto mt-4 max-w-xs"><SignatureButton tone="owner" icon="pin" label={h664(lang, "z_change")} onClick={() => { setCityText(""); setEditing(true); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* */ } }} /></div>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-zone-list-664={rows.length}>
          {rows.map((p) => (
            <ProviderCard key={p.id} provider={p} kind={kind} km={p.distanceKm} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Position de l'appareil, seulement si elle est DÉJÀ autorisée (aucune fenêtre du navigateur à l'ouverture de la page). */
async function grantedPosition664(): Promise<Zone664 | null> {
  try {
    if (!("geolocation" in navigator) || !navigator.permissions?.query) return null;
    if ((await navigator.permissions.query({ name: "geolocation" as PermissionName })).state !== "granted") return null;
    return await new Promise((ok) => navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, label: "", source: "phone" }), () => ok(null), { enableHighAccuracy: false, timeout: 6000, maximumAge: 120000 }));
  } catch { return null; }
}

function ProviderCard({
  provider,
  kind,
  km,
}: {
  provider: ProviderProfile;
  kind: ProviderKind;
  /** Distance publique (~1 km près) entre l'origine de la recherche et ce profil ; null = inconnue. */
  km: number | null;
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
      className="group block rounded-3xl bg-white p-5 shadow-card transition hover:border-line-strong hover:shadow-lg"
    >
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-owner-light text-2xl">
          {provider.avatar?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={provider.avatar.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <AppIcon name="paw" size={26} color="#CF3A0B" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold text-ink">{provider.name}</div>
          {provider.location?.city && (
            <div className="mt-0.5 text-[14px] font-semibold text-ink-muted" data-provider-km-664={km == null ? "" : Math.round(km)}>
              {provider.location.city}{km != null ? ` · ${units667(h664(lang, "z_away", { km: Math.max(1, Math.round(km)) }), lang)}` : ""}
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
