"use client";

import Link from "@/components/SiteLink";
import { useT } from "@/lib/i18n/LanguageProvider";
import { PageHero, SectionTitle } from "@/components/PageHero";
import { SubscriptionsExplainer } from "@/components/SubscriptionsExplainer";
import { PromoCodeBox } from "@/components/PromoCodeBox";
import { PawPointsTeaser } from "@/components/PawPointsTeaser";
import { useShopPriceLines } from "@/lib/useShopPrices";
import { AppIcon } from "@/components/AppIcon";

/**
 * v556 — « Tarifs » en version premium (Daniel). En-tête commun, deux cartes
 * de rôle (propriétaire / prestataire) avec relief, note, puis les
 * abonnements expliqués (gratuit vs abonnement) et la bande PawPremium.
 * Mêmes clés, mêmes routes.
 */
export default function PricingPage() {
  const { t } = useT();
  // v566 — montants injectés depuis l'API des prix (repli sans montant).
  const priceLines = useShopPriceLines();

  const tiers = [
    {
      title: t("pricing_owner_title"),
      price: t("pricing_owner_price"),
      lines: [t("pricing_owner_l1"), t("pricing_owner_l2"), t("pricing_owner_l3")],
      color: "owner",
      emoji: "paw" as const,
      href: "/signup",
    },
    {
      title: t("pricing_provider_title"),
      price: t("pricing_provider_price"),
      lines: [t("pricing_provider_l1"), t("pricing_provider_l2"), t("pricing_provider_l3")],
      color: "sitter",
      emoji: "home" as const,
      href: "/signup",
    },
  ] as const;

  return (
    <>
      <PageHero title={t("pricing_title")} subtitle={t("pricing_sub")} badge={<>{t("nav_pricing")}</>} />

      <section className="bg-white py-20">
        <div className="mx-auto max-w-5xl px-4">
          <div className="grid gap-6 md:grid-cols-2">
            {tiers.map((tier) => (
              <div
                key={tier.title}
                className="group relative overflow-hidden rounded-[28px] bg-[#FFEFE3] p-9"
              >
                                <div className="relative">
                  <div className="flex items-center gap-3">
                    <span className="k667-tile" style={{ background: "#FFFAF1" }}><AppIcon name={tier.emoji} size={22} color="currentColor" /></span>
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-[#6A3825]">{tier.title}</h2>
                  </div>
                  <div className="mt-6 font-display text-4xl font-bold tracking-[-0.02em] text-[#210702] md:text-5xl">
                    {tier.price}
                  </div>
                  <ul className="mt-7 space-y-3">
                    {tier.lines.map((l) => (
                      <li key={l} className="flex gap-3 text-sm text-ink">
                        <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-${tier.color}-light text-xs font-bold text-${tier.color}-dark`}>
                          ✓
                        </span>
                        <span>{l}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={tier.href}
                    className="mt-8 inline-flex w-full items-center justify-center rounded-full bg-owner px-6 py-3 text-sm font-semibold text-white transition hover:bg-owner-dark"
                  >
                    {t("nav_signup")} →
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-relaxed text-[#6A3825]">
            {t("pricing_note")}
          </p>

          {/* v565 (point 27) — entrée discrète « J'ai un code » sur les tarifs. */}
          <div className="mx-auto mt-6 flex max-w-xl flex-col items-center gap-3 text-center">
            <p className="text-sm text-[#6A3825]">{t("promo_pricing_hint")}</p>
            <PromoCodeBox collapsible className="w-full text-left" />
          </div>
        </div>
      </section>

      <div className="bg-[#FFEFE3]">
        <div className="mx-auto max-w-6xl px-4 pt-20">
          <SectionTitle>{t("hiw_subs_title")}</SectionTitle>
        </div>
        <SubscriptionsExplainer compact />
        {/* 02/10 (607) — PawPoints : récompenses réelles du catalogue unique. */}
        <div className="mx-auto max-w-4xl px-4 pb-16">
          <PawPointsTeaser href="/pawpoints-guide" />
        </div>
      </div>

      {/* ── PawPremium ── v562 : bande noire sobre. */}
      <section className="px-4 py-20">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-8 rounded-[28px] bg-[#210702] p-10 text-center md:flex-row md:p-14 md:text-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pawpremium_logo.svg" alt="PawPremium" width={88} height={88} className="shrink-0" />
          <div className="flex-1">
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#FFBB46] md:text-3xl">PawPremium</h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-white/75 md:mx-0">{t("home_pawpremium_blurb")}</p>
            <p className="mt-3 text-sm font-semibold text-[#FFBB46]">{priceLines.premium}</p>
          </div>
          <Link href="/boutique" className="shrink-0 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-[#210702] transition hover:bg-[#FFE1CF]">
            {t("pawpremium_cta")} →
          </Link>
        </div>
      </section>
    </>
  );
}
