"use client";

// 18/12/2026 (DASH, refonte « 668 ») — tout ce que l'ancien tableau de bord montrait EN PLUS, gardé (rien perdu) mais rangé
// sous les éléments de la maquette : demandes près de chez moi (gardien / promeneur), « Tout ton espace » : profils
// préférés et vus récemment (propriétaire), vidéo de présentation, grille de tarifs (#tarifs), véhicule (prestataire),
// PawMap sur grand écran, PawPremium (jours restants), rang PawPoints et épingles, code promo (#promo) et « Une idée ? »
// (#feedback, FeedbackBox). ⚠️ Tous les hooks en tête du composant, avant tout retour.
import { useState } from "react";
import Link from "@/components/SiteLink";
import { RadiusLine672 } from "@/components/RadiusLine672";
import { AppIcon } from "@/components/AppIcon";
import { FeedbackBox } from "@/components/FeedbackBox";
import { MyProfiles0512 } from "@/components/MyProfiles0512";
import { MyVideoBlock0512 } from "@/components/MyVideoBlock0512";
import { PawMapLogo } from "@/components/PawMapLogo";
import { PetThumbs0612, petHead0612, petsOf0612, useSpeciesLabel0612 } from "@/components/Pet0612";
import { PinChips1910 } from "@/components/Pins1910";
import { RankProgress611 } from "@/components/Rank611";
import { RatesGrid620 } from "@/components/RatesGrid620";
import { Tenu677 } from "@/components/Tenu677";
import { SignatureButton } from "@/components/SignatureButton";
import { VehicleToggle1011 } from "@/components/VehicleToggle1011";
import { postId as postIdOf, redeemPromo, type AuthRole, type RequestPost } from "@/lib/api";
import { hourSlot663, slotNoBreak663 } from "@/lib/slot663";
import { daySpan667 } from "@/lib/fmt667";
import type { Pins1910 } from "@/lib/pins1910";
import type { Rank611 } from "@/lib/ranks611";
import { service677 } from "@/lib/care677";
import { dz } from "@/lib/i18n/dash3110";
import type { Lang } from "@/lib/i18n/langs";
import { d668 } from "@/lib/i18n/dash668";
import { ROLE668 } from "./model668";

const INK = "#2b1712";
const INK2 = "#704136";
const SHADOW = "0 10px 28px -18px rgba(124,47,12,.32)";

/** Gardien / promeneur : les 3 premières demandes près de chez moi (l'animal d'abord), puis « Voir les demandes ». */
export function Nearby668({ role, lang, count, list, feedKm = null }: { role: AuthRole; lang: Lang; count: number | null; list: RequestPost[]; feedKm?: number | null }) {
  const speciesLabel = useSpeciesLabel0612();
  const R = ROLE668[role];
  return (
    <section className="mt-7 rounded-[26px] p-4 md:p-5" style={{ background: R.tint }} aria-labelledby="dash668-nearby" data-dash668-nearby={count ?? ""}>
      <h2 id="dash668-nearby" className="font-display text-[21px] font-bold leading-tight md:text-[24px]" style={{ color: R.deep }}>{dz(lang, "nearby_title")}</h2>
      <p className="mt-1 text-[15px] font-semibold leading-snug" style={{ color: INK }}>
        {count ? dz(lang, count === 1 ? "nearby_sub_1" : "nearby_sub_n", { n: count }) : dz(lang, "nearby_sub_0")}
      </p>
      {/* 672 — distance choisie dans le profil : « Demandes à 20 km autour de toi · Changer ». */}
      <RadiusLine672 km={feedKm} role={role} lang={lang} className="mt-3" onTint />
      {list.length > 0 && (
        <ul className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-3">
          {list.map((p) => {
            const id = String(postIdOf(p) || "");
            const d = petsOf0612(p);
            const line = petHead0612(lang, speciesLabel, d);
            const svc = service677(lang, p.serviceTypes, { location: p.serviceLocation, venue: p.houseSittingVenue, chosen: p.placeChosen667 }, false);
            const tbd = (p.dateMode || "") === "tbd" || !p.startDate;
            const dates = slotNoBreak663(hourSlot663(p, { now: new Date(), lang })) || (tbd ? dz(lang, "dates_tbd") : daySpan667(p.startDate, p.endDate, lang, { startDay: (p as { startDay?: string }).startDay, endDay: (p as { endDay?: string }).endDay }));
            return (
              <li key={id} className="min-w-0">
                <Link href={`/posts?open=${encodeURIComponent(id)}`} className="flex h-full min-h-[72px] items-center gap-3 rounded-[18px] bg-white p-2.5 transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2" style={{ boxShadow: SHADOW, outlineColor: R.action }} data-dash668-nearby-row={id}>
                  <PetThumbs0612 pets={d.pets} species={d.species} count={d.count} tone={role} size={48} />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-[15.5px] font-bold leading-snug" style={{ color: INK }}>{line || <Tenu677 text={svc} />}</span>
                    <span className="block text-[13.5px] font-semibold leading-snug" style={{ color: R.deep }}><Tenu677 text={[line ? svc : "", dates].filter(Boolean).join(" · ")} /></span>
                  </span>
                  <AppIcon name="arrow-right" size={16} color={R.action} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 sm:max-w-[320px]">
        <SignatureButton tone={role} icon="search" label={dz(lang, "nearby_cta")} href="/posts" className="w-full" />
      </div>
    </section>
  );
}

export function Space668({ role, lang, t, premiumLeft, rank, pins }: {
  role: AuthRole; lang: Lang; t: (k: string) => string; premiumLeft: number | null; rank: Rank611 | null; pins: Pins1910 | null;
}) {
  const [promoCode, setPromoCode] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const R = ROLE668[role];
  const provider = role !== "owner";

  async function applyPromo() {
    const code = promoCode.trim();
    if (!code || promoBusy) return;
    setPromoBusy(true);
    setPromoMsg(null);
    try {
      const res = await redeemPromo(code);
      const type = res.reward?.rewardType;
      setPromoMsg({ ok: true, text: type === "free_subscription" ? t("promo_ok_sub") : t("promo_ok_discount") });
      setPromoCode("");
    } catch (e) {
      setPromoMsg({ ok: false, text: e instanceof Error ? e.message : t("promo_invalid") });
    } finally {
      setPromoBusy(false);
    }
  }

  return (
    <section className="mt-8" aria-labelledby="dash668-space" data-dash668-space={role}>
      <h2 id="dash668-space" className="font-display text-[22px] font-bold leading-tight md:text-[26px]" style={{ color: INK }}>{d668(lang, "more_title")}</h2>

      {/* Propriétaire : « Tes profils » — préférés et vus récemment (absent tant que les deux listes sont vides). */}
      {!provider && <div className="mt-3"><MyProfiles0512 /></div>}

      {/* Prestataire : vidéo de présentation, tarifs (#tarifs), véhicule. */}
      {provider && <div className="mt-3"><MyVideoBlock0512 role={role as "sitter" | "walker"} /></div>}
      {provider && <div id="tarifs" className="scroll-mt-24"><RatesGrid620 role={role as "sitter" | "walker"} lang={lang} /></div>}
      {provider && <VehicleToggle1011 role={role as "sitter" | "walker"} lang={lang} className="mt-3" />}

      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* PawMap : la raison de venir sur grand écran. */}
        <Link href="/map" className="group flex min-h-[84px] items-center gap-4 rounded-[24px] bg-white p-4 transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2" style={{ boxShadow: SHADOW, outlineColor: R.action }} data-dash668-pawmap="">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full" style={{ background: R.tint }}><PawMapLogo size={38} title={null} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[16.5px] font-bold leading-snug" style={{ color: INK }}>{dz(lang, "map_title")}</span>
            <span className="block text-[14px] leading-snug" style={{ color: INK2 }}>{dz(lang, "map_sub")}</span>
          </span>
          <AppIcon name="arrow-right" size={18} color={R.action} className="transition group-hover:translate-x-0.5" />
        </Link>

        {premiumLeft != null && (
          <Link href="/boutique" className="group flex min-h-[84px] items-center gap-4 rounded-[24px] p-4 transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2" style={{ background: "#fff5e2", boxShadow: "inset 0 0 0 1.5px #ffd17f", outlineColor: "#793f00" }} data-dash668-premium="">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/pawpremium_logo.svg" alt="" width={40} height={40} />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[16px] font-bold text-[#623300]">PawPremium</span>
              <span className="block text-[14px] leading-snug text-[#793f00]">{dz(lang, "premium_sub", { left: premiumLeft < 0 ? dz(lang, "unlimited") : dz(lang, "days", { n: premiumLeft }) })}</span>
            </span>
            <span className="whitespace-nowrap text-[14px] font-bold text-[#793f00]">{dz(lang, "premium_cta")} ›</span>
          </Link>
        )}
      </div>

      {rank && (
        <Link href="/pawpoints" className="mt-4 block rounded-[24px] transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2" style={{ outlineColor: R.action }} data-dash668-rank="">
          <RankProgress611 rank={rank} showHow={false} />
          {pins && <PinChips1910 pins={pins} className="mt-2" />}
        </Link>
      )}

      {/* Code promo et « Une idée ? » : repliés, en bas (ancres #promo et #feedback du menu « Plus »). */}
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <details id="promo" className="scroll-mt-24 rounded-[22px] p-4 [&_summary::-webkit-details-marker]:hidden" style={{ background: R.tint }}>
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-[15px] font-bold focus-visible:outline focus-visible:outline-2" style={{ color: INK, outlineColor: R.action }}>
            <AppIcon name="ticket" size={18} color={R.action} />{dz(lang, "promo_q")}<span className="ml-auto" style={{ color: R.action }}>›</span>
          </summary>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void applyPromo(); }}
              placeholder={dz(lang, "promo_ph")} aria-label={dz(lang, "promo_ph")}
              className="min-h-[48px] min-w-0 flex-1 rounded-full border bg-white px-4 text-[15px] tracking-wide outline-none" style={{ borderColor: R.line, color: INK }} />
            <div className="shrink-0 sm:w-44">
              <SignatureButton label={t("promo_apply")} icon="ticket" tone={role} onClick={applyPromo} disabled={!promoCode.trim()} loading={promoBusy} />
            </div>
          </div>
          {promoMsg && <p className="mt-3 text-[14.5px] font-semibold" style={{ color: promoMsg.ok ? "#066230" : "#a31b1b" }} role="status">{promoMsg.text}</p>}
        </details>
        <details id="feedback" className="scroll-mt-24 rounded-[22px] p-4 [&_summary::-webkit-details-marker]:hidden" style={{ background: R.tint }}>
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 text-[15px] font-bold focus-visible:outline focus-visible:outline-2" style={{ color: INK, outlineColor: R.action }}>
            <AppIcon name="megaphone" size={18} color={R.action} />{dz(lang, "feedback_q")}<span className="ml-auto" style={{ color: R.action }}>›</span>
          </summary>
          <div className="-mx-1 [&>section]:mt-2 [&>section]:bg-white">
            <FeedbackBox tone={role} />
          </div>
        </details>
      </div>
    </section>
  );
}
