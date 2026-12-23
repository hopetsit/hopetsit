"use client";

// 23/12/2026 (BOB, demande de Daniel : « mets en avant la connexion à son compte, mais que ce soit joli ») —
// « Déjà inscrit ? » : une bande posée juste sous le haut de l'accueil, avant l'app. Rex, une phrase, UN bouton.
//   visiteur        → « Me connecter à mon tableau de bord »  (/login?redirect=%2Fdashboard, le lien de l'accueil d'avant) ;
//   compte connecté → « Ouvrir mon tableau de bord »          (/dashboard).
// Aucune phrase nouvelle : ce sont les clés déjà traduites dans les 9 langues (signup_have, home_dash_title,
// home_dash_sub, home_dash_cta_login, home_dash_cta_open), celles du bloc « tableau de bord » retiré de l'accueil le 23/12.
// À partir de 640 px seulement : sur téléphone le formulaire fait deux écrans et la bande arrivait au 3e (mesuré), donc
// la connexion y est une pastille dans le bandeau du haut (Hero668, prop `account`).
// Zéro gris : crèmes, bruns, orange du propriétaire. Le rendu serveur est celui du visiteur ; il ne change qu'une fois
// le compte lu (même gabarit dans les deux cas : aucun saut de mise en page).
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";

export function Account2312({ t, logged, href }: { t: (key: string) => string; logged: boolean; href: string }) {
  return (
    <section aria-labelledby="home-account-2312" className="hidden px-4 pb-3 pt-7 sm:block md:pb-5 md:pt-9" data-home-account-2312={logged ? "logged" : "visitor"}>
      {/* Une seule rangée à toutes les tailles (≥ 640 px). Sous 1024 px le bouton est borné à 230 px et son libellé passe sur
          deux lignes : sans cela le texte était écrasé en colonne de 7 lignes à 768 px (vu en regardant la page). La phrase
          d'explication n'apparaît qu'à partir de 768 px. */}
      <div className="relative mx-auto flex max-w-5xl items-center gap-4 rounded-[24px] bg-[linear-gradient(115deg,#FFF8EF_0%,#FFEBDD_55%,#FFDCC7_100%)] p-4 shadow-[0_0_0_1.5px_#FFD5BB,0_14px_26px_-20px_rgba(229,55,21,0.5)] md:gap-5 md:p-5 lg:rounded-[28px] lg:px-7">
        <div className="flex min-w-0 flex-1 items-center gap-3.5 md:gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/rex668/rex-happy.webp" alt="" width={384} height={384} loading="lazy" decoding="async"
            className="pointer-events-none h-auto w-[72px] shrink-0 select-none md:w-[88px] lg:w-[104px]" />
          <div className="min-w-0">
            <h2 id="home-account-2312" className="text-balance font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[#2B1712] md:text-[24px] lg:text-[28px]">
              {logged ? t("home_dash_title") : t("signup_have")}
            </h2>
            <p className="mt-1 hidden max-w-[52ch] text-pretty text-[15px] font-medium leading-snug text-[#704136] md:block lg:text-[16.5px]">
              {t("home_dash_sub")}
            </p>
          </div>
        </div>
        <Link
          href={href}
          onClick={() => trackSiteEvent("cta_click", { label: logged ? "home_compte_ouvrir" : "home_compte_connexion" })}
          data-home-account-cta=""
          className="group inline-flex min-h-[54px] shrink-0 items-center justify-center gap-2.5 rounded-[18px] bg-[#C73210] px-4 py-2 text-center text-[15px] font-extrabold leading-tight text-white shadow-[0_12px_22px_-14px_rgba(195,49,16,0.95)] transition hover:bg-[#A82E06] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2B1712] motion-reduce:transition-none max-w-[230px] lg:min-h-[58px] lg:max-w-none lg:px-5 lg:text-[16px]"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-white">
            <AppIcon name="profile" size={17} color="#C73210" />
          </span>
          <span className="min-w-0 text-balance">{logged ? t("home_dash_cta_open") : t("home_dash_cta_login")}</span>
          <span aria-hidden="true" className="hidden transition group-hover:translate-x-0.5 motion-reduce:transition-none lg:inline-flex">
            <AppIcon name="arrow-right" size={20} color="#FFFFFF" />
          </span>
        </Link>
      </div>
    </section>
  );
}

export default Account2312;
