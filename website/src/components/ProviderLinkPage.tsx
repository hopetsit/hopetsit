"use client";

// 02/10/2026 (607, LEO) — PAGE PUBLIQUE /s/<slug> (décision de Daniel :
// « ramène tes clients »). Le lien qu'un gardien / promeneur envoie à ses
// voisins ou imprime sur son affiche (QR). Contenu = liste blanche de NEO
// (CONTRAT_607_lien_perso.md) : prénom + initiale, photo, ville, tarifs avec
// unité, note et avis, services, animaux, bio, badge « Pionnier ». Bouton
// principal = parcours de réservation existant (/book…) ; sans compte, la
// demande sans compte (askHref) comme sur /p ; l'app en second.
// Page claire comme /p (le site garde ses pages de contenu claires, même en mode sombre).
// Tous les hooks EN HAUT (piège du 22/09 : hook après un retour = page plantée).

import Link from "@/components/SiteLink";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useAuth } from "@/lib/useAuth";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { askHref, askLabel, askNote } from "@/lib/i18n/demander2809";
import { x667 } from "@/lib/extraPets667";
import { ownerPays0512, providerCurrency, providerFrom, providerRateLines, formatMoney } from "@/lib/providerRates";
import { isMyProfile } from "@/lib/bookAsOwner";
import { viewerSeesFees0512, videoOf0512 } from "@/lib/api";
// 06/12 (LEO, décision BOB) — signe vidéo unique sur la photo, lecture sans quitter la page.
import { VideoDot0512, VideoModal0512 } from "@/components/V655";
import { RankPill611 } from "@/components/Rank611";
import { parseRank611 } from "@/lib/ranks611";
import { parsePins1910 } from "@/lib/pins1910";
import { PinChips1910 } from "@/components/Pins1910";
import { type PublicProvider607, PUBLIC_API_BASE, rateSourceOf, serviceKeys, petKeys, fill } from "@/lib/publicProvider607";

const ROLE = {
  sitter: { c: "#215DEB", g1: "#215DEB", g2: "#1B50CC", light: "#EDF3FF", ink: "#133DA1", icon: "home" as const },
  walker: { c: "#078A3C", g1: "#077A38", g2: "#055329", light: "#E4FAED", ink: "#054522", icon: "walker" as const },
};

export function ProviderLinkPage({ p }: { p: PublicProvider607 }) {
  const { t, lang } = useT();
  const { user, ready } = useAuth();
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setCanShare(typeof navigator !== "undefined" && (typeof navigator.share === "function" || !!navigator.clipboard)); }, []);
  // 05/12 (audit #12) — le visiteur voit le prix qu'il PAIE (frais compris) ; le prestataire, sur sa propre page, son tarif.
  const [mine0512, setMine0512] = useState(false);
  const [vidOpen0612, setVidOpen0612] = useState(false);
  const [fees0512, setFees0512] = useState(true); // n°12 : gardien / promeneur connecté → tarifs bruts, comme la carte
  useEffect(() => { setMine0512(isMyProfile(p.id)); setFees0512(viewerSeesFees0512()); }, [p.id, user]);

  const r = ROLE[p.role];
  const src = rateSourceOf(p);
  const devise = providerCurrency(src);
  const lignes = providerRateLines(p.role, src);
  const des = providerFrom(p.role, src);
  const connecte = ready && !!user;
  const prenom = p.firstName || p.name.split(" ")[0] || "";
  const video0612 = videoOf0512(p);
  const roleLabel = t(p.role === "walker" ? "role_walker" : "role_sitter");
  const cible = `/book/${p.role}/${p.id}`;
  const top0512 = (p as { isTopSitter?: unknown; isTopWalker?: unknown }).isTopSitter === true || (p as { isTopWalker?: unknown }).isTopWalker === true;
  const paid = (v: number) => (mine0512 || !fees0512 ? v : ownerPays0512(v, top0512));
  const libelleReserver = des ? t("prov_book_from").replace("{price}", `${formatMoney(paid(des.value), devise, lang)}/${t(des.unitKey)}`) : t("prov_book");
  const services = serviceKeys(p.services);
  const pets = petKeys(p.acceptedPetTypes);
  const posterLang = ["fr", "en", "es", "de", "it", "pt", "pl"].includes(lang) ? lang : "en";

  async function onShare() {
    trackSiteEvent("cta_click", { label: "partager_lien_perso" });
    try {
      if (typeof navigator.share === "function") { await navigator.share({ title: p.name, url: p.url }); return; }
      await navigator.clipboard.writeText(p.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch { /* partage annulé */ }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:py-14">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start md:gap-6">
        {/* ── EN-TÊTE : photo, nom, rôle · ville, badges, bouton principal. */}
        <section className="rounded-[28px] bg-white p-6 text-center shadow-[0_18px_50px_-22px_rgba(33,7,2,0.35)] ring-1 ring-line md:sticky md:top-24">
          <div className="relative mx-auto h-28 w-28">
            {p.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo} alt={p.name} width={112} height={112} className="h-28 w-28 rounded-full object-cover" style={{ boxShadow: `0 0 0 3px #fff, 0 0 0 6px ${r.c}` }} />
            ) : (
              <span className="grid h-28 w-28 place-items-center rounded-full text-4xl font-bold text-white" style={{ background: `linear-gradient(160deg, ${r.g1}, ${r.g2})`, boxShadow: `0 0 0 3px #fff, 0 0 0 6px ${r.c}` }}>
                {prenom.charAt(0).toUpperCase() || <AppIcon name={r.icon} size={40} color="#fff" />}
              </span>
            )}
            {/* 06/12 — avec une vidéo, le rond lecture prend le coin bas droit (même signe partout) et le rôle passe à gauche. */}
            <span className={`absolute -bottom-1 grid h-10 w-10 place-items-center rounded-full border-[2.5px] border-white ${video0612 ? "-left-1" : "-right-1"}`} style={{ background: r.c }}>
              <AppIcon name={r.icon} size={18} color="#fff" />
            </span>
            {video0612 && <VideoDot0512 role={p.role} name={prenom || p.name} onPlay={() => setVidOpen0612(true)} className="!-bottom-1 !-right-1 !h-11 !w-11" attrs={{ "data-lien-play-0612": p.id }} />}
          </div>
          {video0612 && vidOpen0612 && <VideoModal0512 video={video0612} name={prenom || p.name} role={p.role} providerId={p.id} where="lien" onClose={() => setVidOpen0612(false)} />}

          <h1 className="mt-4 text-balance font-display text-[1.85rem] font-bold leading-tight tracking-[-0.02em] text-[#210702]">{p.name}</h1>
          <p className="mt-1 text-sm font-semibold" style={{ color: r.c }}>
            {roleLabel}{p.city ? <span className="font-medium text-[#6A3825]"> · {p.city}</span> : null}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
            {/* 611 — rang (Découvreur → Légende) seulement si le serveur l'envoie. */}
            <RankPill611 rank={parseRank611(p.rank)} />
            <PinChips1910 pins={parsePins1910(p.pins)} />
            {p.isPioneer && (
              <span data-pioneer="" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-white" style={{ background: "#C73210", boxShadow: "0 6px 14px -8px #CF3A0B" }}>
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></svg>
                {p.city ? fill(t("s607_pioneer_at"), { city: p.city }) : t("s607_pioneer")}
              </span>
            )}
            {p.reviewsCount > 0 && p.rating > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1D6] px-3 py-1 text-[#210702]"><AppIcon name="star" size={13} color="#D07A00" />{p.rating.toFixed(1)} · {p.reviewsCount}</span>
            )}
            {p.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E4FAED] px-3 py-1 text-[#054522]"><AppIcon name="shield-check" size={13} color="#078A3C" />{t("trust_id_title")}</span>
            )}
          </div>

          {ready && (
            <Link
              href={connecte ? cible : askHref(p.city, p.role, p.id, lang)}
              onClick={() => trackSiteEvent("cta_click", { label: connecte ? "reserver_lien_perso" : "demander_lien_perso" })}
              className="relative mt-6 flex min-h-[56px] w-full items-center justify-center gap-3 overflow-hidden rounded-[18px] px-5 text-[15px] font-bold text-white shadow-[0_12px_28px_-10px_rgba(106,29,4,0.45)] transition active:scale-[0.97]"
              style={{ background: `linear-gradient(90deg, ${r.g1}, ${r.g2})`, color: "#fff" }}
            >
              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white"><AppIcon name={connecte ? "calendar" : "megaphone"} size={18} color={r.c} /></span>
              <span className="relative text-balance leading-tight">
                {connecte ? libelleReserver : askLabel(lang, prenom)}
                {!connecte && des && <span className="block text-[12px] font-semibold opacity-90">{t("map_member_price_from")} {formatMoney(paid(des.value), devise, lang)}/{t(des.unitKey)}</span>}
              </span>
            </Link>
          )}
          {ready && !connecte && <p className="mt-2 text-[12px] leading-snug text-[#6A3825]">{askNote(lang, p.city, prenom)}</p>}

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/download"
              onClick={() => trackSiteEvent("cta_click", { label: "app_lien_perso" })}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-[16px] border-[1.5px] bg-white px-4 text-sm font-bold transition active:scale-[0.97]"
              style={{ borderColor: r.c, color: r.ink }}
            >
              <AppIcon name="download" size={16} color={r.c} />{t("s607_app")}
            </Link>
            {canShare && (
              <button
                type="button"
                onClick={() => void onShare()}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-[16px] border-[1.5px] bg-white px-4 text-sm font-bold transition active:scale-[0.97]"
                style={{ borderColor: r.c, color: r.ink }}
              >
                <AppIcon name={copied ? "check" : "arrow-right"} size={16} color={r.c} />{copied ? t("s607_copied") : t("s607_share")}
              </button>
            )}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#6A3825]">{t("provider_reassure")}</p>
        </section>

        <div className="space-y-4">
          {/* ── TARIFS (lignes vides jamais affichées, devise du prestataire). */}
          {lignes.length > 0 && (
            <section className="rounded-[24px] p-5" style={{ background: r.light }}>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold" style={{ color: r.ink }}>
                <AppIcon name="coins" size={19} color={r.c} />{t("prov_rates_title")}
              </h2>
              <ul className="mt-3">
                {lignes.map((l) => (
                  <li key={l.key} className="flex items-center justify-between gap-3 border-b py-2.5 last:border-b-0" style={{ borderColor: `${r.c}33` }}>
                    <span className="min-w-0 text-sm font-medium text-[#210702]">{t(l.labelKey)}{l.key === "extra" && <span className="block text-[13px] leading-snug text-[#6A3825]" data-extra-une-fois-667="">{x667(lang, "xpet_once")}</span>}</span>
                    <span className="font-display text-base font-bold tabular-nums" style={{ color: r.ink }}>{formatMoney(paid(l.value), devise, lang)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(services.length > 0 || pets.length > 0) && (
            <section className="rounded-[24px] bg-white p-5 ring-1 ring-line">
              {services.length > 0 && (
                <>
                  <h2 className="font-display text-lg font-bold text-[#210702]">{t("s607_services")}</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {services.map((k) => <li key={k} className="rounded-full px-3 py-1.5 text-[13px] font-semibold" style={{ background: r.light, color: r.ink }}>{t(k)}</li>)}
                  </ul>
                </>
              )}
              {pets.length > 0 && (
                <>
                  <h2 className={`font-display text-lg font-bold text-[#210702] ${services.length ? "mt-4" : ""}`}>{t("s607_pets")}</h2>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {pets.map((k) => <li key={k} className="rounded-full bg-[#FFF0E4] px-3 py-1.5 text-[13px] font-semibold text-[#892605]">{t(k)}</li>)}
                  </ul>
                </>
              )}
            </section>
          )}

          {p.bio && (
            <section className="rounded-[24px] bg-[#FFF5EC] p-5 ring-1 ring-line">
              <p className="whitespace-pre-line break-words text-left text-sm leading-relaxed text-[#381308]">{p.bio}</p>
            </section>
          )}

          <section className="rounded-[24px] bg-white p-5 ring-1 ring-line">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#210702]">
              <AppIcon name="star" size={19} color="#D07A00" />{t("s607_reviews")}
            </h2>
            {p.reviews.length === 0 ? (
              <p className="mt-2 text-sm text-[#6A3825]">{t("s607_no_reviews")}</p>
            ) : (
              <ul className="mt-2 space-y-3">
                {p.reviews.map((rv, i) => (
                  <li key={i} className="rounded-2xl bg-[#FFF5E2] p-3">
                    <div className="flex items-center justify-between gap-2 text-[13px] font-bold text-[#210702]">
                      <span className="min-w-0 truncate">{rv.reviewerName}</span>
                      <span className="inline-flex shrink-0 items-center gap-0.5" aria-label={`${rv.rating}/5`}>
                        {[1, 2, 3, 4, 5].map((n) => <AppIcon key={n} name="star" size={13} color={n <= Math.round(rv.rating) ? "#D07A00" : "#FFD6BD"} />)}
                      </span>
                    </div>
                    {rv.comment && <p className="mt-1 whitespace-pre-line break-words text-[13px] leading-snug text-[#381308]">{rv.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-center text-xs">
            <a href={`${PUBLIC_API_BASE}/public/providers/${p.slug}/poster.pdf?lang=${posterLang}`} target="_blank" rel="noopener" className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[#A82E06] hover:underline">
              <AppIcon name="download" size={14} color="#CF3A0B" />{t("s607_poster")}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

export default ProviderLinkPage;
