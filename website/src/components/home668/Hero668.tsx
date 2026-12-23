"use client";

// 18/12/2026 (HOME, refonte « Web 668 », maquette 01 de Daniel, contrat ~/hopetsit-social/CONTRAT_668_web.md) —
// HAUT DE L'ACCUEIL PUBLIC :
//   1. bandeau orange (dégradé du rôle propriétaire) : UN SEUL H1 « Qui prend soin de ton animal ? » + une phrase ;
//      à droite Rex et le chat (rex-chat), pattes posées sur le bord haut de la fiche blanche, sans masquer un champ ;
//      sur petit écran l'illustration rétrécit AVANT le texte ;
//   2. la fiche de demande blanche, à cheval sur le bas du bandeau : ParisHeroForm (même envoi que partout) dans sa
//      variante `v668` (services → lieu + pays → dates → animal → « Continuer », puis « Publier ma demande ») ;
//   3. sous la fiche, les garanties VRAIES : badge « Identité vérifiée » (individuel), paiement sécurisé, annulation
//      gratuite jusqu'à 72 h avant (règle réelle du serveur : auto-annulation > 72 h, séquestre) ;
//   4. « Envie de proposer tes services ? » : deux cartes entièrement cliquables, gardien (bleu) et promeneur (vert).
// Zéro gris : crème, bruns et teintes des rôles. Aucun chiffre, aucun avis, aucun prénom inventé.
// Règle de l'équipe : tous les hooks en tête, aucun retour conditionnel avant.
import { useMemo } from "react";
import Link from "@/components/SiteLink";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { ParisHeroForm } from "@/components/ParisHeroForm";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { a1011, heroUi1011 } from "@/lib/i18n/accueil1011";
import { w668 } from "@/lib/i18n/web668";
import { h668, texts668 } from "@/lib/i18n/home668";
import type { Lang } from "@/lib/i18n/langs";

// Pays d'envoi par langue affichée (comme avant le 668 : le serveur fixe la devise d'après le pays). Il se change
// maintenant dans la fiche (« Pays »).
const HOME_COUNTRY: Record<string, string> = { fr: "FR", en: "US", es: "ES", de: "DE", it: "IT", pt: "PT", pl: "PL", ko: "KR", ja: "JP" };

// Règle réelle du serveur (bookings : auto-annulation plus de 72 h avant le début, argent en séquestre).
const CANCEL_HOURS = 72;

// Patte décorative (même dessin que les pattes du site), couleur PLEINE (jamais d'opacité : pas de gris).
function Paw({ className, fill }: { className: string; fill: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="3 3 18 18" className={className} fill={fill}>
      <path d="M12 11.2c-2.9 0-6.1 3.3-6.1 6.2 0 1.7 1.2 2.6 2.7 2.6 1.3 0 2.2-.7 3.4-.7 1.2 0 2.1.7 3.4.7 1.5 0 2.7-.9 2.7-2.6C18.1 14.5 14.9 11.2 12 11.2z" />
      <ellipse cx="4.9" cy="10.2" rx="1.8" ry="2.3" />
      <ellipse cx="9.2" cy="5.9" rx="1.9" ry="2.5" />
      <ellipse cx="14.8" cy="5.9" rx="1.9" ry="2.5" />
      <ellipse cx="19.1" cy="10.2" rx="1.8" ry="2.3" />
    </svg>
  );
}

/** Ponctuation française : « animal ? » ne se coupe jamais avant le point d'interrogation. */
function typo(text: string, lang: Lang): string {
  return lang === "fr" ? text.replace(/ ([?!:;»])/g, " $1").replace(/« /g, "« ") : text;
}

function JoinCard({ href, title, text, img, imgW, imgH, bg, ring, accent, label, testid }: {
  href: string; title: string; text: string; img: string; imgW: number; imgH: number; bg: string; ring: string; accent: string; label: string; testid: string;
}) {
  return (
    <Link
      href={href}
      onClick={() => trackSiteEvent("cta_click", { label })}
      data-home668-join={testid}
      className="group relative flex min-h-[172px] items-center overflow-hidden rounded-[22px] py-5 pl-5 pr-[38%] transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:pl-6 md:min-h-[212px] md:py-7 md:pl-8 md:pr-[42%] lg:pl-10"
      style={{ background: bg, boxShadow: `inset 0 0 0 1.5px ${ring}`, outlineColor: accent }}
    >
      <span className="min-w-0">
        <span className="block break-words font-display text-[21px] font-extrabold leading-[1.1] tracking-[-0.02em] text-[#2B1712] [hyphens:auto] sm:text-[24px] md:text-[30px]">{title}</span>
        <span className="mt-2 block text-pretty text-[15px] font-medium leading-snug text-[#704136] md:text-[17px]">{text}</span>
        <span aria-hidden="true" className="mt-3 inline-flex transition group-hover:translate-x-1 motion-reduce:transition-none">
          <AppIcon name="arrow-right" size={28} color={accent} />
        </span>
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt="" width={imgW} height={imgH} loading="lazy" decoding="async"
        className="pointer-events-none absolute bottom-1 right-2 h-auto w-[34%] max-w-[200px] select-none sm:right-4 md:bottom-2 md:right-6 md:w-[38%]" />
    </Link>
  );
}

/** « Envie de proposer tes services ? » : deux cartes, chacune entièrement cliquable (gardien, promeneur).
 *  23/12/2026 — sorti de Hero668 pour que l'accueil le place plus bas (après l'app et les explications). */
export function Join668({ lang, sitterHref }: { lang: Lang; sitterHref: string }) {
  const sitterCard = sitterHref === "/signup" ? "/signup?role=sitter" : sitterHref;
  return (
    <section aria-labelledby="home668-join" className="px-3 pb-2 pt-9 sm:px-4 md:pt-14" data-home668-join-section="">
      <div className="mx-auto max-w-[1240px]">
        <h2 id="home668-join" className="text-balance text-center font-display text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-[#2B1712] md:text-[40px]">
          {typo(w668(lang, "home.join"), lang)}
        </h2>
        <div className="mt-5 grid gap-3 md:mt-8 md:grid-cols-2 md:gap-5">
          <JoinCard href={sitterCard} title={w668(lang, "home.sitter")} text={w668(lang, "home.sitterText")}
            img="/rex668/rex-house.webp" imgW={384} imgH={384} bg="#E7EFFF" ring="#C9D9FF" accent="#194AC1" label="home_gardien" testid="sitter" />
          <JoinCard href="/signup?role=walker" title={w668(lang, "home.walker")} text={w668(lang, "home.walkerText")}
            img="/rex/rex-promeneur.webp" imgW={360} imgH={370} bg="#E1F8EB" ring="#B9EBCF" accent="#056938" label="home_promeneur" testid="walker" />
        </div>
      </div>
    </section>
  );
}

export function Hero668({ lang, prefill, sitterHref, join = true, account = null }: {
  lang: Lang;
  /** Compte connecté : e-mail et prénom proposés dans la fiche (jamais imposés). */
  prefill?: { email?: string; firstName?: string } | null;
  /** Parcours « Devenir gardien » existant de la langue (page de recrutement fr / en, sinon l'inscription). */
  sitterHref: string;
  /** false : l'appelant place lui-même <Join668 /> plus bas dans la page (accueil du 23/12). */
  join?: boolean;
  /** 23/12 (Daniel : « mets en avant la connexion à son compte ») — téléphone seulement : pastille blanche dans le coin
   *  libre du bandeau, à gauche de Rex (le formulaire fait deux écrans : plus bas, personne ne la verrait). À partir de
   *  640 px c'est la bande <Account2312 /> sous la fiche qui prend le relais. */
  account?: { href: string; label: string; track: string } | null;
}) {
  const heroUi = useMemo(() => heroUi1011(lang), [lang]);
  const T = useMemo(() => texts668(lang), [lang]);
  const serverLang: "fr" | "en" = lang === "fr" ? "fr" : "en";
  const trust: { icon: AppIconName; color: string; label: string }[] = [
    { icon: "shield-check", color: "#058547", label: w668(lang, "trust.verified") },
    { icon: "lock", color: "#C33110", label: w668(lang, "trust.payment") },
    { icon: "calendar", color: "#255BE0", label: w668(lang, "trust.cancel", { hours: CANCEL_HOURS }) },
  ];

  return (
    <>
      <section aria-labelledby="home668-title" className="px-2 pt-2 sm:px-4 sm:pt-4" data-home668-hero="">
        <div className="relative mx-auto max-w-[1360px]">
          {/* ── Bandeau ── dégradé propriétaire du paquet (#BF310D → #E53715 → #FD6D1C), plus foncé sous le texte blanc
              (contraste ≥ 4,5:1 sous la phrase) ; sur téléphone le dégradé descend du haut, là où est le texte. */}
          <div className="relative overflow-hidden rounded-[26px] bg-[linear-gradient(165deg,#BF310D_0%,#D5340F_46%,#E53715_76%,#FD6D1C_100%)] px-5 pb-[calc(34px+min(29.4vw,124px))] pt-7 sm:px-8 sm:pb-[58px] md:rounded-[32px] md:bg-[linear-gradient(110deg,#BF310D_0%,#D8350F_46%,#E53715_68%,#FD6D1C_100%)] md:px-12 md:pb-[100px] md:pt-12 lg:px-16 lg:pb-[150px] lg:pt-14">
            <Paw className="pointer-events-none absolute -right-6 -top-8 hidden h-[200px] w-[200px] rotate-[18deg] md:block lg:h-[250px] lg:w-[250px]" fill="#FF884F" />
            <Paw className="pointer-events-none absolute bottom-[36%] right-[34%] hidden h-[64px] w-[64px] -rotate-12 lg:block" fill="#F26A2E" />
            <div className="relative max-w-[640px] sm:max-w-[58%] md:max-w-[56%] lg:max-w-[54%]">
              <h1 id="home668-title" className="text-balance font-display text-[clamp(30px,8.6vw,40px)] font-extrabold leading-[1.05] tracking-[-0.03em] text-white md:text-[46px] lg:text-[54px] xl:text-[66px]">
                {typo(w668(lang, "home.title"), lang)}
              </h1>
              <p className="mt-3 max-w-[46ch] text-pretty text-[17px] font-bold leading-snug text-white md:mt-4 md:text-[19px] lg:text-[21px]">
                {typo(w668(lang, "home.subtitle"), lang)}
              </p>
            </div>
            {account && (
              <Link
                href={account.href}
                onClick={() => trackSiteEvent("cta_click", { label: account.track })}
                data-home668-account=""
                className="absolute bottom-[calc(22px+(min(29.4vw,124px)-34px)/2)] left-5 z-[1] inline-flex min-h-[46px] max-w-[calc(100%-min(44vw,186px)-46px)] items-center gap-2 rounded-full bg-white py-1 pl-1.5 pr-4 text-left text-[14.5px] font-extrabold leading-[1.15] text-[#2B1712] shadow-[0_10px_20px_-12px_rgba(60,12,2,0.95)] transition active:bg-[#FFF1E6] motion-reduce:transition-none sm:hidden"
              >
                <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#FFE4D2]">
                  <AppIcon name="profile" size={17} color="#C73210" />
                </span>
                <span className="min-w-0 text-balance">{typo(account.label, lang)}</span>
              </Link>
            )}
          </div>

          {/* ── Fiche de demande ── à cheval sur le bas du bandeau ; Rex et le chat posent leurs pattes sur son bord. */}
          <div className="relative mx-1.5 -mt-[22px] sm:mx-5 sm:-mt-[34px] md:mx-8 md:-mt-[64px] lg:mx-12 lg:-mt-[118px] xl:mx-16">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/rex668/rex-chat.webp" alt="" width={1152} height={768} decoding="async" fetchPriority="high" data-home668-rex=""
              className="pointer-events-none absolute bottom-full right-[3%] z-[3] h-auto w-[min(44vw,186px)] translate-y-[5.5%] select-none sm:w-[210px] md:right-[4%] md:w-[250px] lg:right-[6%] lg:w-[320px] xl:right-[7%] xl:w-[400px]" />
            <div className="relative z-[2] rounded-[22px] bg-white p-3 shadow-[0_10px_32px_rgba(124,47,12,0.09),0_0_0_1px_#FFE3D1] sm:p-5 md:p-6" data-home668-card="">
              <ParisHeroForm
                city={a1011(lang, "hero_city")}
                cityEditable
                lang={serverLang}
                uiLang={lang}
                ui={heroUi}
                polish
                country={HOME_COUNTRY[lang] || "US"}
                campaign={`home_${lang}`}
                page="/"
                lead=""
                note=""
                v668={T}
                prefill668={prefill}
              />
            </div>
          </div>

          {/* ── Garanties ── seulement ce qui est vrai pour chaque demande. */}
          <ul aria-label={h668(lang, "trust_label")} className="mx-auto mt-4 flex w-fit max-w-full flex-col items-start gap-2 px-3 md:mt-6 md:w-auto md:flex-row md:flex-wrap md:items-center md:justify-center md:gap-y-3" data-home668-trust="">
            {trust.map((x, i) => (
              <li key={x.icon} className={`flex min-w-0 items-center gap-2.5 text-[14.5px] font-bold leading-snug text-[#2B1712] md:px-3.5 md:text-[15.5px] lg:px-5 ${i ? "lg:border-l-2 lg:border-[#FFD5BB]" : ""}`}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white" style={{ boxShadow: `inset 0 0 0 2px ${x.color}` }}>
                  <AppIcon name={x.icon} size={17} color={x.color} />
                </span>
                <span className="min-w-0">{typo(x.label, lang)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {join && <Join668 lang={lang} sitterHref={sitterHref} />}
    </>
  );
}

export default Hero668;
