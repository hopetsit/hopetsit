"use client";

// v23.1 part 146 — Boutique HoPetSit côté web.
// 3 sections :
//   1. PawFollow Premium (subscriptions) — features Premium : signalements,
//      friends map, chat amplifié, alertes proximité, map-boost credits…
//   2. Profile Boost — mettre son annonce en avant (sitter/walker)
//   3. PawSpot (Map Boost) — apparaître sur la carte avec custom location
//
// Paiement : Airwallex PaymentIntent → flow client_secret + 3DS challenge.
// Pour MVP sur le web, on redirige le user vers l'app mobile (bridge OTT
// pour auto-login) où il peut finaliser le paiement via le SDK Airwallex
// natif. Sur desktop sans app installée, on affiche un message "Téléchargez
// l'app pour finaliser l'achat".

import { PawPointsTeaser } from "@/components/PawPointsTeaser";
import { memberPinHtml, PAWMAP_KEYFRAMES } from "@/lib/pawmapLegend";
import Link from "@/components/SiteLink";
import PawSpotGoldCoin from "@/components/PawSpotGoldCoin";
import { PawMemberBadge } from "@/components/PawMemberBadge";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ApiError,
  subscribeToPawSpot,
  BoostPackage,
  BoostStatus,
  BoostTier,
  getBoostPackages,
  getBoostStatus,
  getMapBoostPackages,
  getMapBoostStatus,
  getMyBenefits,
  type Access1812,
  getPawSpotPlans,
  getStoredUser,
  getSubscriptionPlans,
  getSubscriptionStatus,
  PawSpotPlan,
  PaymentIntentResponse,
  purchaseBoost,
  purchaseMapBoost,
  subscribeToPlan,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";
import { PromoCodeBox } from "@/components/PromoCodeBox";
import BackLink from "@/components/BackLink";
import { date667, money667, pickCurrency667 } from "@/lib/fmt667";
import { ds667 } from "@/lib/i18n/design667";
import { Hero667, Rex667, type RexPose667, Skeleton667 } from "@/components/Kit667";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { sh1812 } from "@/lib/i18n/shop1812";

type Section = "premium" | "boost" | "mapboost" | "pawpremium";

// v566 — montants et dates dans la langue du site (avant : « 6.99 EUR »,
// dates toujours en fr-FR).
function fmtMoney(amount: number, currency: string, lang: string): string {
  return money667(amount, pickCurrency667(currency), lang, { cents: true });
}
function fmtDate(d: string | Date, lang: string): string {
  return date667(d, lang) || String(d);
}
/** Économie (en %) de l'annuel par rapport à 12 mensualités ; 0 si incalculable. */
function yearlySavingsPct(monthly?: number, yearly?: number): number {
  if (!monthly || !yearly || monthly <= 0 || yearly >= monthly * 12) return 0;
  return Math.round((1 - yearly / (monthly * 12)) * 100);
}

/** v566 — mention « paiement unique, pas de renouvellement » + liens légaux. */
function ShopLegalNote({ dark = false }: { dark?: boolean }) {
  const { t } = useT();
  const tone = dark ? "text-white/60" : "text-ink-muted";
  return (
    <div className={`mt-5 text-xs leading-relaxed ${tone}`}>
      <p>{t("shop566_legal")}</p>
      <p className="mt-1">{t("shop566_legal_apple")}</p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        <Link href="/cgu" className="underline">{t("shop566_terms")}</Link>
        <Link href="/privacy" className="underline">{t("shop566_privacy")}</Link>
      </p>
    </div>
  );
}

export default function BoutiquePage() {
  const { t, lang } = useT();
  const router = useRouter();
  // v566 — prix PawSpot lus côté serveur (repli 4,99 / 39,99 € si indisponible).
  const [spotPlans, setSpotPlans] = useState<PawSpotPlan[]>([]);

  // Subscriptions
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);

  // Profile boost (sitter/walker only)
  const [boostPkgs, setBoostPkgs] = useState<BoostPackage[]>([]);
  const [boostStatus, setBoostStatus] = useState<BoostStatus | null>(null);

  // Map boost
  const [mapBoostPkgs, setMapBoostPkgs] = useState<BoostPackage[]>([]);
  const [mapBoostStatus, setMapBoostStatus] = useState<BoostStatus | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [section, setSection] = useState<Section>("premium");
  // 25/09 (585, lot 2) — ouverture directe sur un onglet (?tab=pawfollow |
  // pawspot | premium | boost), depuis « Mes abonnements sur la carte ».
  useEffect(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get("tab");
      const map: Record<string, Section> = { pawfollow: "premium", pawspot: "mapboost", premium: "pawpremium", boost: "boost" };
      if (tab && map[tab]) setSection(map[tab]);
    } catch { /* ignore */ }
  }, []);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  // 18/12 (Daniel) — sans compte : une page courte « Connecte-toi » au lieu d'un renvoi muet vers /login.
  const [guest, setGuest] = useState(false);
  // 18/12 — « Mes accès en cours » d'après GET /users/me/benefits → accesses ; null = serveur ancien (repli sur les dates).
  const [accesses, setAccesses] = useState<Access1812[] | null>(null);


  useEffect(() => {
    const u = getStoredUser();
    if (!u) {
      setGuest(true);
      setLoading(false);
      return;
    }

    (async () => {
      const errors: string[] = [];
      // Plans / status premium — tout le monde.
      const subResults = await Promise.allSettled([
        getSubscriptionPlans(),
        getSubscriptionStatus(),
      ]);
      if (subResults[0].status === "fulfilled") setPlans(subResults[0].value);
      else errors.push("plans");
      if (subResults[1].status === "fulfilled") setSubStatus(subResults[1].value);
      else errors.push("status");
      // getPawSpotPlans ne lève jamais (renvoie [] en cas d'échec).
      setSpotPlans(await getPawSpotPlans());

      // v566 — PawBoost pour les 3 rôles, comme l'app et le serveur
      // (/boost/purchase accepte owner, sitter et walker). Avant : caché aux
      // propriétaires sur le site uniquement.
      {
        const boostResults = await Promise.allSettled([
          getBoostPackages(),
          getBoostStatus(),
          getMapBoostPackages(),
          getMapBoostStatus(),
        ]);
        if (boostResults[0].status === "fulfilled") setBoostPkgs(boostResults[0].value);
        if (boostResults[1].status === "fulfilled") setBoostStatus(boostResults[1].value);
        if (boostResults[2].status === "fulfilled") setMapBoostPkgs(boostResults[2].value);
        if (boostResults[3].status === "fulfilled") setMapBoostStatus(boostResults[3].value);
      }

      // 18/12 — accès en cours (origine + jours restants, calculés par le serveur). Ne lève jamais.
      const benefits = await getMyBenefits();
      setAccesses(benefits?.accesses ?? null);

      if (errors.length === 2) {
        setError("shop566_load_error");
      }
      setLoading(false);
    })();
  }, [router]);

  /**
   * v23.1 part 146 — Lance le checkout Airwallex Hosted pour un paiement.
   * Appelle l'endpoint backend approprié pour obtenir un PaymentIntent,
   * puis redirige vers /pay (qui boot le SDK Airwallex et lance la
   * Hosted Payment Page). À la fin, /pay/done auto-confirmera via
   * /confirm.
   */
  async function startCheckout(
    purpose: "subscription" | "boost" | "mapboost" | "pawspot",
    planOrTier: string,
    createIntent: () => Promise<PaymentIntentResponse | { clientSecret?: string; paymentIntentId?: string; amount?: number; currency?: string; activated?: boolean }>,
    label: string,
  ) {
    setPurchasing(label);
    setError(null);
    try {
      const intent = await createIntent();
      // v23.1.390 — comptes STAFF / wallet : le backend active DIRECTEMENT
      // ({activated:true}, sans clientSecret). Avant : « Réponse backend
      // incomplète (paymentIntent manquant) » à tort (bug Daniel).
      if ((intent as { activated?: boolean }).activated) {
        setPurchasing(null);
        alert(t("shop566_activated"));
        window.location.reload();
        return;
      }
      if (!intent.clientSecret || !intent.paymentIntentId) {
        throw new Error(t("shop566_checkout_error"));
      }
      const country = guessCountryFromCurrency(pickCurrency667(intent.currency));
      const qs = new URLSearchParams({
        intent: intent.paymentIntentId as string,
        secret: intent.clientSecret as string,
        currency: (pickCurrency667(intent.currency)) as string,
        country,
        purpose,
        ...(purpose === "subscription" ? { plan: planOrTier } : { tier: planOrTier }),
      });
      // Full-page redirect — la page /pay enchaîne le SDK Airwallex.
      window.location.href = `/pay?${qs.toString()}`;
    } catch (e) {
      setPurchasing(null);
      if (e instanceof ApiError && e.status === 401) {
        router.replace(`/login?redirect=${encodeURIComponent("/boutique")}`);
        return;
      }
      // 402 PREMIUM_REQUIRED ou autre erreur business.
      setError(e instanceof Error && e.message ? e.message : "shop566_checkout_error");
    }
  }

  // v23.1.387 — type élargi : + family_yearly, premium_monthly, premium_yearly.
  async function handleSubscribePlan(plan: string) {
    return startCheckout(
      "subscription",
      plan,
      () => subscribeToPlan(plan),
      `plan-${plan}`,
    );
  }

  async function handleBuyBoost(tier: BoostTier) {
    return startCheckout(
      "boost",
      tier,
      () => purchaseBoost(tier),
      `boost-${tier}`,
    );
  }

  // v23.1.390 — abo PawSpot acheté directement sur le site (HPP).
  async function handleBuyPawSpot(plan: string) {
    return startCheckout(
      "pawspot",
      plan,
      () => subscribeToPawSpot(plan),
      `pawspot-${plan}`,
    );
  }

  async function handleBuyMapBoost(tier: BoostTier) {
    return startCheckout(
      "mapboost",
      tier,
      () => purchaseMapBoost(tier),
      `mapboost-${tier}`,
    );
  }

  // v450 → v565 — code promo : le champ vit dans `PromoCodeBox` (check puis
  // redeem, messages lisibles). free_subscription est accordé immédiatement →
  // on rafraîchit le statut ; percent_discount s'applique au prochain achat.
  async function handlePromoApplied(reward: { rewardType?: string }) {
    if (reward.rewardType === "free_subscription") {
      try {
        setSubStatus(await getSubscriptionStatus());
      } catch {
        /* l'abo est activé côté backend même si le refresh échoue */
      }
    }
  }

  // 18/12 — « Prolonger » : ouvre l'offre correspondante de la page (achat existant) et la fait venir à l'écran.
  function goToOffer(target: Section) {
    setSection(target);
    requestAnimationFrame(() => {
      try { document.getElementById("shop-offer-1812")?.scrollIntoView({ behavior: "smooth", block: "start" }); } catch { /* rien */ }
    });
  }

  if (guest) {
    // Aucun prix ici : la page publique n'en invente pas (les vrais tarifs sont sur /pricing et, connecté, dans la boutique).
    const back = encodeURIComponent("/boutique");
    return (
      <div className="mx-auto max-w-xl px-4 pb-16 pt-6 md:pt-12" data-boutique-invite-1812="">
        <Hero667 eyebrow="HoPetSit" title={sh1812(lang, "guest_title")} sub={sh1812(lang, "guest_body")} rex="happy" />
        <div className="mt-5 grid gap-3">
          <Link href={`/login?redirect=${back}`} className="k667-btn k-owner" data-boutique-login-1812="">{sh1812(lang, "login")}</Link>
          <Link href={`/signup?next=${back}`} className="k667-btn k667-btn--soft k-owner" data-boutique-signup-1812="">{sh1812(lang, "signup")}</Link>
        </div>
        <p className="mt-5 text-center">
          <Link href="/pricing" className="k667-link k-owner min-h-[44px]" data-boutique-pricing-1812="">{sh1812(lang, "see_plans")} →</Link>
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-28 pt-5 md:pt-12"><Skeleton667 label={t("common_loading")} blocks={[44, 150, 60, 132, 132, 132]} /></div>
    );
  }

  // v566 — prix PawSpot serveur (repli sur la grille par défaut en EUR).
  const spotMonthly = spotPlans.find((p) => p.plan === "monthly") ?? { plan: "monthly", amount: 4.99, currency: pickCurrency667(plans[0]?.currency), intervalDays: 30 };
  const spotYearly = spotPlans.find((p) => p.plan === "yearly") ?? { plan: "yearly", amount: 39.99, currency: pickCurrency667(plans[0]?.currency), intervalDays: 365 };
  const spotPct = yearlySavingsPct(spotMonthly.amount, spotYearly.amount);
  const spotActive = !!subStatus?.pawspotExpiry && new Date(subStatus.pawspotExpiry).getTime() > Date.now();

  // 02/10 (607) — état de chaque produit sur sa carte (mêmes règles que les pastilles).
  const cardStates = (() => {
    const now = Date.now();
    const days = (d?: string | null) => (d ? Math.max(0, Math.ceil((new Date(d).getTime() - now) / 86400000)) : 0);
    const staff = subStatus?.currentPeriodEnd ? new Date(subStatus.currentPeriodEnd).getFullYear() >= 2090 : false;
    const on = (n: number) => (n > 0 ? `${t("shop566_active")} · ${t("shop566_days_short").replace("{n}", String(n))}` : null);
    const bExp = (boostStatus as (BoostStatus & { expiresAt?: string; expiry?: string }) | null)?.expiresAt || (boostStatus as (BoostStatus & { expiry?: string }) | null)?.expiry;
    return {
      boost: boostStatus?.isActive && bExp ? on(days(bExp)) : null,
      follow: staff ? `${t("shop566_active")} · ${t("shop566_unlimited")}` : subStatus?.currentPeriodEnd && subStatus.plan !== "famille" && subStatus.plan !== "family" ? on(days(subStatus.currentPeriodEnd)) : null,
      spot: on(days(subStatus?.pawspotExpiry)),
      premium: on(days(subStatus?.premiumExpiry)),
    };
  })();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 md:py-16">
      <div className="mb-6">
        <BackLink href="/dashboard" label={t("nav_dashboard")} />
      </div>

      {/* 02/10 (607, « plus joli ») — en-tête aéré et hiérarchisé. */}
      <Hero667 className="mt-4" eyebrow="HoPetSit" title={t("shop_title").replace(/^[^\p{L}\p{N}]+/u, "")} sub={t("shop_subtitle")} rex="happy" />
      <AccessList667 status={subStatus} boost={boostStatus} accesses={accesses} onExtend={goToOffer} />

      {error && (
        <div className="k667-alert mt-4" role="alert">
          {error.startsWith("shop566_") ? t(error) : error}
        </div>
      )}

      {/* 667 — vue « shop » du pack : Paw Premium en grand, puis « à la carte » PawFollow, PawSpot, PawBoost, chacun à sa
          couleur, avec son prix réel (serveur) et l'état de mon accès. Mêmes sections, mêmes actions qu'avant. */}
      <div className="mt-5 grid gap-3 md:grid-cols-3" role="group" aria-label={t("shop_title")}>
        <ShopCard667 className="md:col-span-3" tone="premium" rex="heart" label={t("shop_tab_pawpremium").replace(/^[^A-Za-z]+/, "")} desc={t("shop_card_premium_sub")} state={cardStates.premium} active={section === "pawpremium"} onClick={() => setSection("pawpremium")}
          price={(() => { const m = plans.find((p) => p.id === "premium_monthly"); return m ? `${fmtMoney(m.amount, m.currency, lang)}${t("shop566_per_month")}` : ""; })()} />
        <ShopCard667 tone="follow" rex="gps" label={t("shop_tab_premium").replace(/^[^A-Za-z]+/, "")} desc={t("shop_card_follow_sub")} state={cardStates.follow} active={section === "premium"} onClick={() => setSection("premium")}
          price={(() => { const m = plans.find((p) => p.id === "monthly"); return m ? `${fmtMoney(m.amount, m.currency, lang)}${t("shop566_per_month")}` : ""; })()} />
        {/* v23.1.353 — PawSpot communautaire : pour TOUS les rôles. */}
        <ShopCard667 tone="spot" rex="map" label={t("shop_tab_mapboost").replace(/^[^A-Za-z]+/, "")} desc={t("shop_card_spot_sub")} state={cardStates.spot} active={section === "mapboost"} onClick={() => setSection("mapboost")}
          price={`${fmtMoney(spotMonthly.amount, spotMonthly.currency, lang)}${t("shop566_per_month")}`} />
        <ShopCard667 tone="boost" rex="happy" label={t("shop_tab_boost").replace(/^[^A-Za-z]+/, "")} desc={t("shop_card_boost_sub")} state={cardStates.boost} active={section === "boost"} onClick={() => setSection("boost")}
          price={boostPkgs[0] ? `${fmtMoney(boostPkgs[0].amount, boostPkgs[0].currency, lang)} · ${t("shop566_days").replace("{n}", String(boostPkgs[0].days))}` : ""} />
      </div>
      <div id="shop-offer-1812" className="scroll-mt-24" aria-hidden="true" />

      {section === "pawpremium" && (
        <PawPremiumSection
          plans={plans}
          status={subStatus}
          onSubscribe={handleSubscribePlan}
          purchasing={purchasing}
          t={t}
          lang={lang}
          spotMonthly={spotMonthly.currency === (plans.find((p) => p.id === "premium_monthly")?.currency ?? spotMonthly.currency) ? spotMonthly.amount : undefined}
          spotYearly={spotYearly.currency === (plans.find((p) => p.id === "premium_yearly")?.currency ?? spotMonthly.currency) ? spotYearly.amount : undefined}
        />
      )}

      {section === "premium" && (
        <PremiumSection
          plans={plans}
          status={subStatus}
          onSubscribe={handleSubscribePlan}
          purchasing={purchasing}
        />
      )}

      {section === "boost" && (
        <BoostSection
          title={t("shop_boost_title")}
          subtitle={t("shop_boost_subtitle")}
          packages={boostPkgs}
          status={boostStatus}
          purposeKey="boost"
          onBuy={handleBuyBoost}
          purchasing={purchasing}
        />
      )}

      {/* v23.1.353 — refonte PawSpot (Daniel) : fini les paliers de halos sur
          la carte. PawSpot = abonnement communautaire (taguer des spots
          pet-friendly, PawPoints, badges 🥉🥈🥇👑, empreinte dorée 🐾,
          classements, récompenses) — 4,99 €/mois · 39,99 €/an · essai 7 j.
          L'abonnement se prend DANS L'APP (boutique → onglet PawSpot). */}
      {section === "mapboost" && (
        <section className="k-spot mt-6 rounded-[28px] bg-white p-5 md:p-8">
          <h2 className="font-display text-2xl font-bold text-ink">
            <PawSpotGoldCoin size={32} className="mr-2 -mt-1" />
            {t("shop_mapboost_title")}
          </h2>
          <p className="mt-2 max-w-2xl text-ink-muted">{t("shop_mapboost_subtitle")}</p>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col rounded-[24px] p-5" style={{ background: "#FFF1C7" }}>
              <h3 className="text-lg font-bold text-ink">{t("pawspot_monthly_name")}</h3>
              <p className="mt-2 text-3xl font-extrabold text-[#7A4A00]">
                {fmtMoney(spotMonthly.amount, spotMonthly.currency, lang)}
                <span className="ml-1 text-sm font-medium text-ink-muted">{t("shop566_per_month")}</span>
              </p>
              <p className="mt-2 text-sm text-ink-muted">{t("pawspot_monthly_details")}</p>
              <button
                type="button"
                onClick={() => handleBuyPawSpot("monthly")}
                disabled={purchasing === "pawspot-monthly"}
                className="k667-btn mt-4 disabled:opacity-60"
              >
                {purchasing === "pawspot-monthly" ? "…" : spotActive ? t("shop566_extend") : t("shop566_subscribe")}
              </button>
            </div>
            <div className="flex flex-col rounded-[24px] p-5" style={{ background: "#FFF1C7", boxShadow: "inset 0 0 0 3px #B06300" }}>
              <h3 className="text-lg font-bold text-ink">
                {t("pawspot_yearly_name")}{" "}
                {spotPct > 0 && (
                  <span className="ml-1 whitespace-nowrap rounded-full bg-[#7A4A00] px-2 py-0.5 text-xs font-bold text-white">-{spotPct}%</span>
                )}
              </h3>
              <p className="mt-2 text-3xl font-extrabold text-[#7A4A00]">
                {fmtMoney(spotYearly.amount, spotYearly.currency, lang)}
                <span className="ml-1 text-sm font-medium text-ink-muted">{t("shop566_per_year")}</span>
              </p>
              <p className="text-xs font-semibold text-amber-700">
                {t("shop566_equiv_month").replace("{price}", fmtMoney(spotYearly.amount / 12, spotYearly.currency, lang))}
              </p>
              <p className="mt-2 text-sm text-ink-muted">{t("pawspot_yearly_details")}</p>
              <button
                type="button"
                onClick={() => handleBuyPawSpot("yearly")}
                disabled={purchasing === "pawspot-yearly"}
                className="k667-btn mt-4 disabled:opacity-60"
              >
                {purchasing === "pawspot-yearly" ? "…" : spotActive ? t("shop566_extend") : t("shop566_subscribe")}
              </button>
            </div>
          </div>
          {/* v489/v493 — option « voir les membres PawMap proches » avec le
              VRAI badge rose (cercle rose + patte blanche), incluse avec PawSpot. */}
          <p className="mt-4 flex items-center gap-2.5 rounded-[20px] bg-pink-100 px-4 py-3 text-sm font-semibold text-pink-800">
            <PawMemberBadge size={22} />
            <span>{t("pawspot_feat_nearby")}</span>
          </p>
          <p className="mt-4 text-sm text-ink-muted">{t("pawspot_footer_note")}</p>
          <ShopLegalNote />
          <a
            href="/download"
            className="k667-btn k667-btn--soft mt-5 md:!w-auto"
          >
            {t("nav_download")} →
          </a>
        </section>
      )}

      {/* v416 → 607 (02/10) — encart PawPoints alimenté par le catalogue unique
          (plus de réductions en %, remplacées par des jours offerts). */}
      <PawPointsTeaser className="mt-6" />

      {/* v450 → v565 — Code promo : réduction ou abonnement offert (géré côté
          admin). Champ commun PromoCodeBox (check → redeem, messages lisibles). */}
      <PromoCodeBox className="mt-6" onApplied={handlePromoApplied} />
    </div>
  );
}

/**
 * v23.1 part 146 — Mapping minimal devise → pays ISO-2 pour Airwallex.
 * Airwallex exige un `country_code` pour le routing du payment intent.
 * Quand on ne peut pas dériver le pays depuis le profil user (peu courant
 * sur le site web), on fallback sur le pays par défaut de la devise.
 */
function guessCountryFromCurrency(currency: string): string {
  const c = (currency || "EUR").toUpperCase();
  if (c === "USD") return "US";
  if (c === "GBP") return "GB";
  if (c === "CHF") return "CH";
  if (c === "CAD") return "CA";
  if (c === "KRW") return "KR";
  if (c === "JPY") return "JP";
  return "FR";
}

/** Carte d'un produit : teinte du produit, prix réel, état de mon accès, Rex (vue « shop » du pack). */
const SHOP_TONE_667 = {
  premium: { bg: "#4A2012", ink: "#FFEDE1", title: "#FFFAF1", pill: "#FFD98A", pillInk: "#3A1408", ring: "#FFB83F", glow: "#5F2D1B" },
  follow: { bg: "#FFD3E0", ink: "#6E1030", title: "#A01A49", pill: "#FFFAF1", pillInk: "#A01A49", ring: "#C21A55", glow: "#FFE4EC" },
  spot: { bg: "#FFE39A", ink: "#5E3A00", title: "#7A4A00", pill: "#FFFAF1", pillInk: "#7A4A00", ring: "#B06300", glow: "#FFEFC2" },
  boost: { bg: "#FFCBA8", ink: "#6E2407", title: "#A82E06", pill: "#FFFAF1", pillInk: "#A82E06", ring: "#C73210", glow: "#FFDFC9" },
} as const;
function ShopCard667({ tone, rex, label, desc, price, state, active, onClick, className = "" }: {
  tone: keyof typeof SHOP_TONE_667; rex: RexPose667; label: string; desc: string; price: string; state?: string | null; active: boolean; onClick: () => void; className?: string;
}) {
  const c = SHOP_TONE_667[tone];
  return (
    <button type="button" onClick={onClick} aria-pressed={active} data-shop-card-667={tone}
      className={`relative flex min-h-[132px] w-full items-center gap-2 overflow-hidden rounded-[28px] py-4 pl-5 pr-2 text-left transition-transform active:scale-[0.99] ${className}`}
      style={{ background: `radial-gradient(circle at 88% 50%, ${c.glow} 0 92px, rgba(255,250,241,0) 93px), ${c.bg}`, boxShadow: active ? `0 0 0 3px ${c.ring}` : "0 8px 24px -16px rgba(124,34,4,.4)" }}>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[20px] font-bold leading-tight" style={{ color: c.title }}>{label}</span>
        <span className="mt-1 block text-[15px] font-semibold leading-snug" style={{ color: c.ink }}>{desc}</span>
        <span className="mt-2.5 flex flex-wrap gap-1.5">
          {price && <span className="inline-flex min-h-[32px] items-center rounded-[16px] px-3 text-[14px] font-extrabold" style={{ background: c.pill, color: c.pillInk }} data-shop-price-667="">{price}</span>}
          {state && <span className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[16px] bg-[#DDF7E7] px-3 text-[14px] font-extrabold text-[#05652B]" data-card-state=""><span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#078A3C]" />{state}</span>}
        </span>
      </span>
      <Rex667 pose={rex} size={104} className="shrink-0" />
    </button>
  );
}

// v23.1.390 — chips jours restants. 18/12 (Daniel) : « Mes accès en cours » = liste du serveur (`accesses` : origine +
// jours restants) avec « Prolonger » vers l'offre correspondante ; serveur ancien → repli sur les dates, sans origine.
const ACCESS_1812: Record<Access1812["key"], { name: string; icon: AppIconName; tone: "follow" | "spot" | "owner"; section: Section }> = {
  premium: { name: "Paw Premium", icon: "crown", tone: "spot", section: "pawpremium" },
  family: { name: "PawFamily", icon: "family", tone: "follow", section: "premium" },
  pawfollow: { name: "PawFollow", icon: "pin", tone: "follow", section: "premium" },
  pawspot: { name: "PawSpot", icon: "star", tone: "spot", section: "mapboost" },
  boost: { name: "PawBoost", icon: "rocket", tone: "owner", section: "boost" },
  mapboost: { name: "PawSpot Boost", icon: "star", tone: "spot", section: "mapboost" },
};
function AccessList667({
  status,
  boost,
  accesses,
  onExtend,
}: {
  status: SubscriptionStatus | null;
  boost: (BoostStatus & { expiresAt?: string; expiry?: string }) | null;
  accesses: Access1812[] | null;
  onExtend: (s: Section) => void;
}) {
  const { t, lang } = useT();
  let rows: Access1812[];
  if (accesses) {
    rows = accesses;
  } else {
    if (!status) return null;
    const now = Date.now();
    // Jours restants : même règle que l'app (heures restantes ÷ 24, arrondi au-dessus), d'après les dates du serveur.
    const days = (d?: string | null) => (d ? Math.max(0, Math.ceil((new Date(d).getTime() - now) / 86400000)) : 0);
    const staff = status.currentPeriodEnd ? new Date(status.currentPeriodEnd).getFullYear() >= 2090 : false;
    const row = (key: Access1812["key"], d?: string | null): Access1812 => ({ key, origin: null, daysLeft: days(d), endsAt: d || null });
    rows = [];
    if (status.premiumExpiry && days(status.premiumExpiry) > 0) rows.push(row("premium", status.premiumExpiry));
    // v23.1.394 — un compte de l'équipe a tout, sans date de fin.
    if (staff) rows.push({ key: "pawfollow", origin: null, daysLeft: null, endsAt: null });
    else if (status.currentPeriodEnd && days(status.currentPeriodEnd) > 0 && status.plan !== "famille" && status.plan !== "family") rows.push(row("pawfollow", status.currentPeriodEnd));
    if (status.familyExpiry && days(status.familyExpiry) > 0) rows.push(row("family", status.familyExpiry));
    if (status.pawspotExpiry && days(status.pawspotExpiry) > 0) rows.push(row("pawspot", status.pawspotExpiry));
    const boostExp = boost?.expiresAt || boost?.expiry;
    if (boost?.isActive && boostExp && days(boostExp) > 0) rows.push(row("boost", boostExp));
  }
  // Rien en cours : rien d'affiché (les offres sont juste en dessous).
  if (rows.length === 0) return null;
  const left = (n: number | null) => (n == null ? "" : ds667(lang, n === 1 ? "day_left" : "days_left", { n }));
  return (
    <section className="mt-5" data-mes-acces-667={rows.length} data-acces-source-1812={accesses ? "serveur" : "dates"}>
      <h2 className="font-display text-[20px] font-bold text-ink">{sh1812(lang, "access_title")}</h2>
      <ul className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
        {rows.map((a) => {
          const m = ACCESS_1812[a.key];
          const line = [a.origin ? sh1812(lang, a.origin) : "", left(a.daysLeft)].filter(Boolean).join(" · ");
          return (
            <li key={a.key} className={`k667-row k-${m.tone} flex-wrap`} data-acces-1812={a.key} data-acces-origine-1812={a.origin || ""}>
              <span className="k667-tile" aria-hidden="true"><AppIcon name={m.icon} size={21} color="currentColor" /></span>
              <span className="min-w-0 flex-1">
                <b className="block text-[16px] leading-snug">{m.name}</b>
                {line && <span className="block text-[14px] font-semibold leading-snug" style={{ color: "var(--k-deep)" }}>{line}</span>}
                {a.endsAt && a.daysLeft != null && <span className="block text-[13px] leading-snug text-ink-muted">{ds667(lang, "ends_on", { date: fmtDate(a.endsAt, lang) })}</span>}
              </span>
              {a.daysLeft != null && (
                <button type="button" onClick={() => onExtend(m.section)} className="k667-btn !min-h-[44px] !w-auto shrink-0 !px-4 !text-[15px]" data-prolonger-1812={a.key}>
                  {sh1812(lang, "extend")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[14px] text-ink-muted">{ds667(lang, "one_time")}</p>
      {/* Abonnement pris sur iPhone : il se gère chez Apple — visible à côté de « Prolonger ». */}
      <p className="mt-1 text-[13px] text-ink-muted" data-acces-apple-1812="">{t("shop566_legal_apple")}</p>
    </section>
  );
}

function PremiumSection({
  plans,
  status,
  onSubscribe,
  purchasing,
}: {
  plans: SubscriptionPlan[];
  status: SubscriptionStatus | null;
  // v23.1.387 — + family_yearly (les premium_* sont filtrés de cette section).
  onSubscribe: (plan: string) => void;
  purchasing: string | null;
}) {
  const { t, lang } = useT();
  const isPremium = status?.isPremium;
  const monthlyAmount = plans.find((p) => p.id === "monthly")?.amount;
  const familyAmount = plans.find((p) => p.id === "family")?.amount;

  return (
    <div className="mt-8 space-y-6">
      {/* Statut actuel */}
      {status && (
        <div
          className="k-follow rounded-[24px] p-5" style={{ background: isPremium ? "var(--k-tint)" : "#FFFAF1" }}
        >
          {isPremium ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="k667-tile" style={{ background: "#FFFAF1" }} aria-hidden="true"><AppIcon name="pin" size={21} color="currentColor" /></span>
                <h3 className="text-lg font-bold text-ink">PawFollow · {t("shop566_active")}</h3>
              </div>
              {status.currentPeriodEnd && (
                <p className="mt-1 text-sm text-ink-muted">
                  {/* v566 — « Renouvellement le … » était FAUX : un achat par
                      carte est un paiement unique, rien ne se renouvelle. */}
                  {new Date(status.currentPeriodEnd).getFullYear() >= 2090
                    ? t("shop566_staff_unlimited")
                    : t("shop566_onetime_until").replace("{date}", fmtDate(status.currentPeriodEnd, lang))}
                </p>
              )}
              {typeof status.mapBoostCreditsRemaining === "number" && (
                <p className="mt-1 text-xs text-ink-muted">
                  {t("shop566_credits_left").replace("{n}", String(status.mapBoostCreditsRemaining))}
                </p>
              )}
              {/* v566 — boutons « Annuler / Réactiver le renouvellement » retirés :
                  aucun renouvellement par carte n'existe (paiement unique), ils
                  n'avaient aucun effet. La mention ci-dessus les remplace. */}
            </>
          ) : (
            <p className="text-sm text-ink-muted">{t("shop566_no_active")}</p>
          )}
        </div>
      )}

      {/* Plans — v23.1.387 : les plans premium_* ont leur PROPRE section.
          v566 — les offres restent visibles quand un abonnement est actif :
          le serveur PROLONGE la période (et PawFamily est indépendant de
          PawFollow) ; avant, un abonné ne pouvait ni prolonger ni prendre
          PawFamily depuis le site. */}
      <div className="grid items-stretch gap-x-4 gap-y-7 pt-2 sm:grid-cols-2 lg:grid-cols-4">
        {plans
          .filter((plan) => !plan.id.startsWith("premium_"))
          .map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              onPurchase={() => onSubscribe(plan.id)}
              purchasing={purchasing === `plan-${plan.id}`}
              highlighted={plan.id === "yearly"}
              extend={
                plan.id.startsWith("family")
                  ? status?.familyActive === true
                  : !!isPremium
              }
              savingsPct={
                plan.id === "yearly"
                  ? yearlySavingsPct(monthlyAmount, plan.amount)
                  : plan.id === "family_yearly"
                    ? yearlySavingsPct(familyAmount, plan.amount)
                    : 0
              }
            />
          ))}
      </div>
      <ShopLegalNote />
    </div>
  );
}

function PlanCard({
  plan,
  onPurchase,
  purchasing,
  highlighted,
  extend = false,
  savingsPct = 0,
}: {
  plan: SubscriptionPlan;
  onPurchase: () => void;
  purchasing: boolean;
  highlighted: boolean;
  extend?: boolean;
  savingsPct?: number;
}) {
  const { t, lang } = useT();
  const intervalLabel =
    plan.intervalDays >= 365
      ? t("shop566_per_year")
      : plan.intervalDays >= 28
        ? t("shop566_per_month")
        : ` · ${t("shop566_days").replace("{n}", String(plan.intervalDays))}`;
  // v401 — Daniel : rebrand "PawFollow Famille" → "PawFamily" (mensuel/annuel).
  const planLabels: Record<string, string> = {
    monthly: t("shop566_plan_monthly"),
    yearly: t("shop566_plan_yearly"),
    family: t("shop566_plan_family"),
    famille: t("shop566_plan_family"),
    family_yearly: t("shop566_plan_family_yearly"),
  };

  // 02/10 (607, « plus joli ») — cartes à hauteur égale : badge d'économie
  // TOUJOURS au même endroit (au-dessus de la carte), titre sur 2 lignes
  // réservées, bloc prix de hauteur fixe (« soit X/mois » aligné), bouton en bas.
  const badge = (savingsPct ?? 0) > 0
    ? t("shop566_save_pct").replace("{pct}", String(savingsPct))
    : highlighted ? t("shop566_best_price") : null;
  return (
    <div
      className={`relative flex h-full flex-col rounded-[24px] bg-white p-5 pt-7 transition md:p-6 md:pt-8 ${
        highlighted
          ? "shadow-[0_12px_30px_-18px_rgba(194,26,85,0.6)] ring-[3px] ring-[#C21A55]"
          : "shadow-[0_10px_26px_-20px_rgba(194,26,85,0.5)]"
      }`}
      data-plan-card={plan.id}
    >
      {/* v566 — économie CALCULÉE sur les prix serveur (avant : « 40% » figé). */}
      {badge && (
        <span className={`absolute -top-3.5 left-1/2 max-w-[calc(100%-24px)] -translate-x-1/2 truncate whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold ${highlighted ? "bg-[#C21A55] text-white" : "bg-[#FFD3E0] text-[#A01A49]"}`} data-plan-badge="">
          {badge}
        </span>
      )}
      <h3 className="flex min-h-[2.6em] items-start text-balance break-words text-[17px] font-extrabold leading-[1.3] tracking-[-0.01em] text-ink md:text-lg">
        {planLabels[plan.id] || plan.name || plan.id}
      </h3>
      <div className="mt-2 min-h-[72px]" data-plan-price="">
        <p className="flex flex-wrap items-baseline gap-x-1 text-3xl font-extrabold tabular-nums text-[#A01A49]">
          {fmtMoney(plan.amount, plan.currency, lang)}
          <span className="text-sm font-semibold text-[#6A3825]">
            {intervalLabel}
          </span>
        </p>
        {plan.intervalDays >= 365 && (
          <p className="mt-0.5 text-xs font-bold text-[#6A3825]">
            {t("shop566_equiv_month").replace("{price}", fmtMoney(plan.amount / 12, plan.currency, lang))}
          </p>
        )}
      </div>
      <ul className="mt-4 flex-1 space-y-2 text-sm">
        {/* 04/10 (610, règle B) — plus de « signalements premium » : l'abonnement
            débloque les signalements de CONFORT illimités ; signaler un danger
            est gratuit pour tous (dit ici pour ne rien laisser croire de payant). */}
        <FeatureLi>{t("shop566_feat_reports")}</FeatureLi>
        <FeatureLi>{t("shop611_lost_multi")}</FeatureLi>
        <li className="flex items-start gap-2 text-sm font-semibold text-[#C22323]" data-free-danger="">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" className="mt-0.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z" /><path d="m8.8 12.2 2.3 2.3 4.3-4.6" /></svg>
          <span>{t("r610_shop_danger")}</span>
        </li>
        {/* 04/10 (611) — animal perdu / trouvé gratuit pour tous ; l'abonnement
            n'apporte que « plusieurs alertes animal perdu en même temps ». */}
        <li className="flex items-start gap-2 text-sm font-semibold text-[#C22323]" data-free-lost="">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" className="mt-0.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z" /><path d="m8.8 12.2 2.3 2.3 4.3-4.6" /></svg>
          <span>{t("shop611_lost_free")}</span>
        </li>
        <FeatureLi>{t("shop566_feat_friends")}</FeatureLi>
        {/* 04/10 (611) — itinéraire : vers les spots et les lieux = abonnement ;
            vers un ami = gratuit pour tous (dit ici, comme l'app). */}
        <FeatureLi>{t("shop569_follow_b2_title")}</FeatureLi>
        <li className="flex items-start gap-2 text-sm font-semibold text-[#077A38]" data-free-route="">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" className="mt-0.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z" /><path d="m8.8 12.2 2.3 2.3 4.3-4.6" /></svg>
          <span>{t("shop611_route_friends_free")}</span>
        </li>
        <FeatureLi>{t("shop566_feat_chat")}</FeatureLi>
        {(plan.id === "yearly" || plan.id === "family_yearly") && (
          <FeatureLi>{t("shop566_feat_credits")}</FeatureLi>
        )}
        {(plan.id === "family" || plan.id === "family_yearly") && (
          <FeatureLi>{t("shop566_feat_family")}</FeatureLi>
        )}
      </ul>
      <button
        type="button"
        onClick={onPurchase}
        disabled={purchasing}
        className="k667-btn k-follow mt-6 disabled:opacity-60"
      >
        {purchasing ? "…" : extend ? t("shop566_extend") : t("shop566_subscribe")}
      </button>
    </div>
  );
}

// ─── v23.1.387 — PawPremium (bundle PawFollow + PawSpot + exclusifs) ───────
// Vitrine noir/or fidèle au mockup Daniel : ruban « LE PLUS COMPLET 👑 »,
// 6 avantages, prix barrés des deux abos séparés, -33%.
function PawPremiumSection({
  plans,
  status,
  onSubscribe,
  purchasing,
  t,
  lang,
  spotMonthly,
  spotYearly,
}: {
  plans: SubscriptionPlan[];
  status: SubscriptionStatus | null;
  onSubscribe: (plan: string) => void;
  purchasing: string | null;
  t: (k: string) => string;
  lang: string;
  spotMonthly?: number;
  spotYearly?: number;
}) {
  const monthly = plans.find((p) => p.id === "premium_monthly");
  const yearly = plans.find((p) => p.id === "premium_yearly");
  const monthlyPrice = monthly?.amount ?? 7.99;
  const yearlyPrice = yearly?.amount ?? 59.99;
  const cur = pickCurrency667(monthly?.currency);
  const fmt = (n: number) => fmtMoney(n, cur, lang);
  // v566 — prix « 2 abonnements séparés » CALCULÉ (PawFollow + PawSpot, prix
  // serveur) au lieu de 11,98 / 89,98 € figés ; repli sur ces valeurs.
  const followMonthly = plans.find((p) => p.id === "monthly")?.amount;
  const followYearly = plans.find((p) => p.id === "yearly")?.amount;
  const sepMonthly = followMonthly && spotMonthly ? followMonthly + spotMonthly : 11.98;
  const sepYearly = followYearly && spotYearly ? followYearly + spotYearly : 89.98;
  const pctOf = (price: number, sep: number) =>
    sep > price ? `-${Math.round(100 - (price / sep) * 100)}%` : "";
  const bundleActive = status?.premiumBundleActive === true;
  const expiry = status?.premiumExpiry
    ? new Date(status.premiumExpiry)
    : null;

  const features = [
    t("pawpremium_feat_pawfollow"),
    t("pawpremium_feat_pawspot"),
    // v489 — membres PawMap proches (badge rose 🌸) inclus avec PawPremium.
    t("pawpremium_feat_nearby"),
    t("pawpremium_feat_exclusive"),
    t("pawpremium_feat_badge"),
    t("pawpremium_feat_points"),
    t("pawpremium_feat_priority"),
  ];

  return (
    <div className="mt-8">
      {bundleActive && (
        <div className="mb-4 flex items-center gap-3 rounded-[24px] bg-[#FFEBB5] p-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pawpremium_logo.svg" alt="PawPremium" width={34} height={34} />
          <p className="text-sm font-semibold text-ink">
            {t("pawpremium_active")}
            {expiry && (
              <span className="ml-1 text-ink-muted">
                · {t("shop566_active_until").replace("{date}", fmtDate(expiry, lang))}
              </span>
            )}
          </p>
        </div>
      )}

      <section className="relative overflow-hidden rounded-[28px] bg-[#3A1408] p-5 text-center md:p-8">
        <span className="inline-block rounded-full bg-[#FFD98A] px-4 py-1 text-xs font-extrabold tracking-wide text-[#3A1408]">
          {t("pawpremium_ribbon")}
        </span>
        <div className="mt-5 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/rex/rex-heart.webp" alt="" width={120} height={120} />
        </div>
        <h2 className="mt-3 font-display text-3xl font-extrabold text-yellow-400">
          PawPremium
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-white/85">
          {t("pawpremium_subtitle")}
        </p>
        <p className="mx-auto mt-4 inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-white/5 px-4 py-1.5 text-xs font-bold">
          <span className="text-white/90">{t("pawpremium_includes")}</span>
          <span className="text-[#FF8FB0]">PAWFOLLOW</span>
          <span className="text-white/90">+</span>
          <span className="text-yellow-400">PAWSPOT</span>
        </p>

        <ul className="mx-auto mt-6 max-w-md space-y-2 text-left">
          {features.map((f) => (
            <li key={f} className="flex items-start gap-2 text-sm font-medium text-white/90">
              <span className="mt-0.5 text-amber-400">✓</span>
              {f}
            </li>
          ))}
        </ul>

        <div className="mx-auto mt-7 grid max-w-md gap-4 sm:grid-cols-2">
          <PawPremiumPlanCard
            label={t("pawpremium_monthly")}
            price={fmt(monthlyPrice)}
            strike={fmt(sepMonthly)}
            pct={pctOf(monthlyPrice, sepMonthly)}
            purchasing={purchasing === "plan-premium_monthly"}
            onClick={() => onSubscribe("premium_monthly")}
            cta={t("pawpremium_cta")}
          />
          <PawPremiumPlanCard
            label={t("pawpremium_yearly")}
            price={fmt(yearlyPrice)}
            strike={fmt(sepYearly)}
            pct={pctOf(yearlyPrice, sepYearly)}
            highlight
            purchasing={purchasing === "plan-premium_yearly"}
            onClick={() => onSubscribe("premium_yearly")}
            cta={t("pawpremium_cta")}
          />
        </div>
        <p className="mt-5 text-xs font-semibold text-yellow-300">
          {t("pawpremium_savings")}
        </p>
        <div className="mx-auto max-w-md text-left">
          <ShopLegalNote dark />
        </div>
      </section>
    </div>
  );
}

function PawPremiumPlanCard({
  label,
  price,
  strike,
  pct,
  highlight = false,
  purchasing,
  onClick,
  cta,
}: {
  label: string;
  price: string;
  strike: string;
  pct: string;
  highlight?: boolean;
  purchasing: boolean;
  onClick: () => void;
  cta: string;
}) {
  return (
    <div
      className={`relative rounded-2xl border p-5 ${
        highlight
          ? "border-yellow-400 bg-white/10"
          : "border-amber-400/50 bg-white/5"
      }`}
    >
      {pct && (
        <span className="absolute -top-2.5 right-3 rounded-full bg-[#FFD98A] px-2 py-0.5 text-[12px] font-extrabold text-[#3A1408]">
          {pct}
        </span>
      )}
      <p className="text-xs font-bold text-white/85">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-yellow-400">{price}</p>
      <p className="text-xs text-white/50 line-through">{strike}</p>
      <button
        type="button"
        onClick={onClick}
        disabled={purchasing}
        className="mt-3 min-h-[48px] w-full rounded-[24px] bg-[#FFD98A] px-4 font-display text-[15px] font-bold text-[#3A1408] disabled:opacity-60"
      >
        {purchasing ? "…" : cta}
      </button>
    </div>
  );
}

function BoostSection({
  title,
  subtitle,
  packages,
  status,
  purposeKey,
  onBuy,
  purchasing,
}: {
  title: string;
  subtitle: string;
  packages: BoostPackage[];
  status: BoostStatus | null;
  purposeKey: "boost" | "mapboost";
  onBuy: (tier: BoostTier) => void;
  purchasing: string | null;
}) {
  const { t, lang } = useT();
  return (
    <div className="mt-8 space-y-6">
      <div>
        {/* Zéro emoji dans l'interface (norme de design) : on retire celui du titre. */}
        <h2 className="text-2xl font-bold text-ink">{title.replace(/^[^\p{L}\p{N}]+/u, "")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
      </div>

      {/* 25/09 (PawMap 584, point 16) — PawBoost met en avant l'annonce ET le
          profil, y compris sur la PawMap (rond turquoise + fusée, devant les
          autres). Même dessin que la carte, sans promesse chiffrée. */}
      {purposeKey === "boost" && (
        <div className="flex items-center gap-4 rounded-[24px] bg-[#E8F0FF] p-5 ring-1 ring-[#ABC5FF]">
          <style dangerouslySetInnerHTML={{ __html: PAWMAP_KEYFRAMES }} />
          <span className="relative shrink-0 p-2" aria-hidden dangerouslySetInnerHTML={{ __html: memberPinHtml({ role: "walker", boosted: true, size: 46 }) }} />
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[#0D2B76]">{t("shop_boost_map_title")}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#0D2C78]">{t("shop_boost_map_body")}</p>
          </div>
        </div>
      )}

      {/* Statut actuel */}
      {status?.isActive && (
        <div className="rounded-[24px] bg-[#FFE5D6] p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="k667-tile" style={{ background: "#FFFAF1" }} aria-hidden="true"><AppIcon name="rocket" size={21} color="currentColor" /></span>
            <h3 className="font-bold text-ink">
              {t("shop566_boost_active")}
              {status.tier ? ` — ${t(`shop566_tier_${status.tier}`)}` : ""}
            </h3>
          </div>
          {status.expiresAt && (
            <p className="mt-1 text-sm text-ink-muted">
              {t("shop566_expires_on").replace("{date}", fmtDate(status.expiresAt, lang))}
              {typeof status.remainingDays === "number" &&
                ` (${t("shop566_days_left").replace("{n}", String(status.remainingDays))})`}
            </p>
          )}
        </div>
      )}

      {/* Packages */}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {packages.map((pkg) => (
          <PackageCard
            key={pkg.tier}
            pkg={pkg}
            onPurchase={() => onBuy(pkg.tier)}
            purchasing={purchasing === `${purposeKey}-${pkg.tier}`}
          />
        ))}
      </div>
      <ShopLegalNote />
    </div>
  );
}

function PackageCard({
  pkg,
  onPurchase,
  purchasing,
}: {
  pkg: BoostPackage;
  onPurchase: () => void;
  purchasing: boolean;
}) {
  const { t, lang } = useT();
  const tier: Record<string, { bg: string; ink: string }> = {
    bronze: { bg: "#FFD9BF", ink: "#7C3A12" }, silver: { bg: "#DCE6FF", ink: "#22438F" }, gold: { bg: "#FFE39A", ink: "#6B4100" }, platinum: { bg: "#FFD3E0", ink: "#A01A49" },
  };
  const c = tier[pkg.tier] || tier.bronze;
  return (
    <div className="flex flex-col rounded-[24px] p-5" style={{ background: c.bg, color: c.ink }} data-boost-667={pkg.tier}>
      <p className="font-display text-[17px] font-bold">{t(`shop566_tier_${pkg.tier}`)}</p>
      <p className="mt-0.5 text-[15px] font-semibold">{t("shop566_days").replace("{n}", String(pkg.days))}</p>
      <p className="mb-4 mt-2 text-[28px] font-extrabold leading-none text-ink">{fmtMoney(pkg.amount, pkg.currency, lang)}</p>
      <button type="button" onClick={onPurchase} disabled={purchasing} className="k667-btn k-owner mt-auto disabled:opacity-60">{purchasing ? "…" : t("shop566_buy")}</button>
    </div>
  );
}

function FeatureLi({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm text-ink">
      <span className="mt-0.5 text-walker">✓</span>
      <span>{children}</span>
    </li>
  );
}
