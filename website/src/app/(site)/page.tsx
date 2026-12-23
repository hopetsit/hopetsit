"use client";

import Link from "@/components/SiteLink";
import { useMemo } from "react";
import StoreBadges from "@/components/StoreBadges";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { PageTitle } from "@/components/PageTitle";
import { Mascotte } from "@/components/Logo";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useAuth } from "@/lib/useAuth";
import { screensPreviewFor } from "@/lib/screens";
import { ROLE_COLOR } from "@/lib/pawmapLegend";
// 18/12/2026 (HOME, refonte « Web 668 », maquette 01) — le HAUT de l'accueil (bandeau, fiche de demande, garanties,
// « Envie de proposer tes services ? ») est dans components/home668/Hero668.tsx. Le formulaire reste ParisHeroForm (même
// envoi, mêmes champs, mêmes repères de mesure), dans sa variante `v668`. Le reste de la page est inchangé.
import { Hero668, Join668 } from "@/components/home668/Hero668";
// 23/12/2026 (demande de Daniel : « mets en avant la connexion à son compte, mais que ce soit joli ») — sur téléphone une
// pastille « Connexion » dans le bandeau du haut (Hero668, prop account), à partir de 640 px la bande « Déjà inscrit ? »
// juste sous le haut de page. Images montrées à Daniel, validée le 23/12 (« Oui, publie-la »).
import { Account2312 } from "@/components/home668/Account2312";
import { n668 } from "@/lib/i18n/nav668";
// 23/12/2026 (Daniel : « je valide les vidéos ») — la vidéo « comment ça marche », dans la langue du visiteur quand elle existe.
import { HowVideo2312 } from "@/components/home668/HowVideo2312";
import type { Lang } from "@/lib/i18n/langs";
// 10/11 (LEO, ordres de Daniel « embellir la page d'accueil » + « les pages ne sont pas à jour dans les autres
// langues ») — l'accueil est la MÊME dans les 9 langues : le formulaire de demande en premier écran partout
// (avant : fr/en seulement, les 7 autres langues gardaient l'ancienne recherche), les services dont « Garde en
// journée », la pastille « Véhiculé », les villes. Textes nouveaux : src/lib/i18n/accueil1011.ts.
import { a1011 } from "@/lib/i18n/accueil1011";
// 17/11 (LEO, ordre de Daniel transmis par BOB : « améliore la page d'accueil et aussi l'arrière-plan ») — l'accueil
// parle d'abord au PROPRIÉTAIRE : à quoi ça sert et pourquoi faire confiance dès le premier écran (faits VRAIS
// seulement), un bouton secondaire pour les gardiens, « comment ça marche » en 3 étapes, les captures de l'app, un
// appel final sans promesse de revenus. Le fond suit la variante du site (src/lib/siteBg1711.ts, classes hps-hero-1711
// de globals.css). Formulaire du premier écran (ParisHeroForm, NEO) : inchangé. Liens des villes : inchangés.
import { a1711 } from "@/lib/i18n/accueil1711";
import { trackSiteEvent } from "@/components/SiteAnalytics";

// 23/12/2026 (BOB, accord de Daniel : « Oui, raccourcis ») — accueil ramené de 13 à 7 sections. Mesure du 22/12 :
// 1 085 mots, 16 écrans de téléphone, l'app seulement au 5e écran, 19 clics vers un store pour 1 190 visiteurs en 7 jours.
// Ordre : 1 haut + formulaire · 2 l'app (captures + stores, remontée) · 3 les 4 garanties (compactes sur téléphone) ·
// 4 comment ça marche · 5 « Envie de proposer tes services ? » · 6 villes + 3 questions · 7 appel final.
// Retirés de l'accueil (les pages existent toujours) : « Quel service te faut-il ? » (déjà les 4 choix du formulaire),
// la carte + le tableau de bord (→ /pawmap), « Trois façons d'utiliser » + les 4 produits (→ /pricing).
// La vidéo de présentation (public/videos/hopetsit_presentation.mp4, juillet 2026) n'est plus affichée NULLE PART sur le
// site : elle montre l'ancien logo, les anciens écrans et « Available now » sur Google Play seul. Le fichier reste en
// place ; à refaire avec l'app actuelle avant de la remettre. Les liens des villes et la FAQ restent : Google s'en sert.

// v562 — Refonte « minimaliste, pro, façon Apple » (Daniel, 13/09).
// 24/09/2026 — LOT B (plan de LEO validé par Daniel « oui, valide tout ») :
//   étape 0 : plus aucun débordement à 375 px (les deux téléphones côte à côte
//             faisaient 404 px dans 375 : la page glissait de côté) ;
//   étape 1 : « Réserve ici en 2 minutes » — recherche ville/service en haut,
//             puis LA CARTE RÉELLE + le tableau de bord en 2e position,
//             sections en double fusionnées (preuves → héro, services +
//             abonnements + bande Premium → une seule grille, galerie de
//             captures → /download), 8 écrans max sur téléphone.
// Mêmes routes ; zéro emoji (icônes maison AppIcon) ; zéro gris.
// Tuile de pattes du fond du héros (même dessin que le papier peint « à mon animal » de globals.css), en couleur
// PLEINE #FFCCAD sur crème : pas d'opacité, donc jamais de gris.
const PAWS_TILE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 220 220' fill='%23F3C7B8'><defs><g id='p'><g transform='scale(1.42) translate(-12 -12)'><path d='M12 11.2c-2.9 0-6.1 3.3-6.1 6.2 0 1.7 1.2 2.6 2.7 2.6 1.3 0 2.2-.7 3.4-.7 1.2 0 2.1.7 3.4.7 1.5 0 2.7-.9 2.7-2.6C18.1 14.5 14.9 11.2 12 11.2z'/><ellipse cx='4.9' cy='10.2' rx='1.8' ry='2.3'/><ellipse cx='9.2' cy='5.9' rx='1.9' ry='2.5'/><ellipse cx='14.8' cy='5.9' rx='1.9' ry='2.5'/><ellipse cx='19.1' cy='10.2' rx='1.8' ry='2.3'/></g></g></defs><use href='%23p' transform='translate(40 40) rotate(-20) scale(1.1)'/><use href='%23p' transform='translate(150 30) rotate(30) scale(.85)'/><use href='%23p' transform='translate(95 125) rotate(10)'/><use href='%23p' transform='translate(185 170) rotate(-35) scale(.9)'/><use href='%23p' transform='translate(30 185) rotate(45) scale(.75)'/><path transform='translate(200 95) scale(.55)' d='M0 12 C-14 2,-8 -12,0 -6 C8 -12,14 2,0 12z'/><path transform='translate(80 200) scale(.5) rotate(-15)' d='M0 12 C-14 2,-8 -12,0 -6 C8 -12,14 2,0 12z'/></svg>") 0 0 / 220px 220px repeat`;

// 10/11 — même tuile de pattes, en orange PLEIN plus clair que la bande (jamais d'opacité), pour l'appel final.
// 11/11/2026 (BOB, ordre de Daniel : « mets un plus beau arrière-plan sur la page d'accueil ») — fond du héros :
// lumières chaudes aux couleurs de la marque (ambre en haut à gauche, orange HoPetSit en haut à droite, rose et
// or en bas) sur un dégradé pêche → blanc, pattes gardées, vague douce en bas. CSS + SVG en ligne seulement :
// 0 image à charger, donc aucun poids en plus sur téléphone. Jamais de gris. Retour arrière : HERO_BG_1111 = false.
const HERO_BG_1111 = true;
const HERO_BG_OLD_3110 = `${PAWS_TILE}, radial-gradient(55% 60% at 80% 25%, rgba(229,55,21,0.16), rgba(229,55,21,0) 70%), linear-gradient(165deg, #FFDAC3 0%, #FFF6E4 40%, #FFFFFF 100%)`;
const HERO_BG_NEW_1111 = [
  PAWS_TILE,
  "radial-gradient(42% 46% at 8% 4%, rgba(255,166,113,0.55), rgba(255,166,113,0) 72%)",
  "radial-gradient(46% 52% at 94% 10%, rgba(229,55,21,0.30), rgba(229,55,21,0) 72%)",
  "radial-gradient(40% 40% at 86% 82%, rgba(253,114,154,0.20), rgba(253,114,154,0) 72%)",
  "radial-gradient(42% 38% at 6% 88%, rgba(255,180,55,0.26), rgba(255,180,55,0) 72%)",
  "linear-gradient(180deg, #FFDCC7 0%, #FFEADC 38%, #FFF6E5 72%, #FFFFFF 100%)",
].join(", ");
const PAWS_TILE_BAND = PAWS_TILE.replace("fill='%23F3C7B8'", "fill='%23B5230F'");

// 23/12/2026 — GRAD est une couleur pleine depuis le 15/12 : elle se pose en `backgroundColor`. Posée en `backgroundImage`
// (invalide), elle laissait les numéros 1-2-3 et le bouton « Publier ma demande » de « Comment ça marche » en blanc sur
// crème, donc invisibles, sur le site en ligne (vu en regardant la page, corrigé).
const GRAD = "#C73210";


// 10/11 — ornement commun des titres de section : une patte entre deux traits en dégradé horizontal.
function Ornament({ tone = "#CF3A0B", soft = "#FFDBC5" }: { tone?: string; soft?: string }) {
  return (
    <span aria-hidden="true" className="mb-3 flex items-center justify-center gap-2.5">
      <span className="h-[3px] w-9 rounded-full" style={{ backgroundImage: `linear-gradient(90deg, ${soft}, ${tone})` }} />
      <AppIcon name="paw" size={18} color={tone} />
      <span className="h-[3px] w-9 rounded-full" style={{ backgroundImage: `linear-gradient(90deg, ${tone}, ${soft})` }} />
    </span>
  );
}

// 10/11 — une carte « service » pré-remplit le formulaire du haut : on appuie sur SON bouton de service (rien
// n'est ajouté au formulaire, qui reste le seul maître de son état), puis on y remonte.
function goToForm(serviceId?: string) {
  if (typeof document === "undefined") return;
  if (serviceId) {
    const btn = document.querySelector<HTMLButtonElement>(`[data-testid="hero-services-1011"] button[data-svc="${serviceId}"]`);
    if (btn && btn.getAttribute("aria-pressed") !== "true") btn.click();
  }
  const target = document.getElementById("publier");
  const calm = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (target) target.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  else window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
}

export default function HomePage() {
  const { t, lang } = useT();
  const { user, ready } = useAuth();
  const logged = ready && !!user;
  // 668 — compte connecté : son e-mail et son prénom sont proposés dans la fiche (jamais imposés).
  const prefill668 = useMemo(
    () => (logged && user ? { email: user.email || "", firstName: (user.name || "").trim().split(/\s+/)[0] || "" } : null),
    [logged, user],
  );

  const trustCards: { icon: AppIconName; color: string; bg: string; title: string; body: string }[] = [
    { icon: "shield-check", color: ROLE_COLOR.walker, bg: "#D9F8E6", title: a1711(lang, "c_id_title"), body: a1711(lang, "c_id_body") },
    { icon: "lock", color: ROLE_COLOR.owner, bg: "#FFEBDE", title: a1711(lang, "c_pay_title"), body: a1711(lang, "c_pay_body") },
    { icon: "clock", color: ROLE_COLOR.sitter, bg: "#E6EEFF", title: a1711(lang, "c_cancel_title"), body: a1711(lang, "c_cancel_body") },
    { icon: "chat", color: ROLE_COLOR.owner, bg: "#FFEBDE", title: a1711(lang, "c_chat_title"), body: a1711(lang, "c_chat_body") },
  ];
  // Bouton secondaire « gardien » : la page de recrutement de la langue quand elle existe, sinon l'inscription.
  const sitterHref = lang === "fr" ? "/devenir-petsitter" : lang === "en" ? "/become-a-pet-sitter" : "/signup";
  const appShots = screensPreviewFor(lang).slice(0, 3);
  // 23/12 — la connexion mise en avant : le lien de l'accueil d'avant (bloc « tableau de bord », retiré le même jour).
  const accountHref = logged ? "/dashboard" : "/login?redirect=%2Fdashboard";

  // 17/11 — 3 étapes, celles du parcours réel : publier (sans compte), recevoir les candidats et leur prix,
  // choisir et payer (argent versé après la garde).
  const steps = [
    { n: "1", icon: "megaphone" as AppIconName, title: a1011(lang, "step1_title"), body: a1011(lang, "step1_body") },
    { n: "2", icon: "people" as AppIconName, title: a1711(lang, "s2_title"), body: a1711(lang, "s2_body") },
    { n: "3", icon: "lock" as AppIconName, title: a1711(lang, "s3_title"), body: a1011(lang, "step3_body") },
  ] as const;

  const faq = Array.from({ length: 10 }, (_, i) => ({ q: t(`faq_q${i + 1}`), a: t(`faq_a${i + 1}`) }))
    .filter((x) => x.q && !x.q.startsWith("faq_"))
    .slice(0, 3);

  // 10/11 — bloc des villes : la colonne États-Unis reste en anglais pour un visiteur français (comme avant,
  // et c'est ce que lit Google) ; dans les 7 autres langues, les deux colonnes sont traduites.
  const usLang = lang === "fr" ? "en" : lang;
  const chip = "inline-flex items-center rounded-[12px] border border-[#FFD5BB] bg-[#FFF5EB] px-3 py-1.5 text-[#210702] transition hover:border-owner hover:bg-owner-light hover:text-owner-dark max-lg:min-h-[44px]";
  const textLink = "font-semibold text-owner hover:underline max-lg:inline-flex max-lg:min-h-[44px] max-lg:items-center";
  const h2 = "text-balance text-center font-display text-3xl font-bold tracking-[-0.02em] text-[#210702] md:text-5xl";

  return (
    // 10/11 — en coréen, une ligne ne se coupe jamais au milieu d'un mot (« 예 / 약하세요 ») : `break-keep`
    // sur une enveloppe sans boîte (`contents`), donc aucune mise en page ne change dans les autres langues.
    <div className={lang === "ko" ? "contents break-keep" : lang === "ja" ? "contents [word-break:auto-phrase]" : "contents"}>
      <PageTitle titleKey="page_title_home" descKey="page_desc_home" />

      {/* ── 1. HAUT DE PAGE 668 ── (maquette 01 de Daniel, 18/12) : bandeau orange + UN SEUL H1, fiche de demande à
           cheval (ParisHeroForm, variante 668), garanties vraies, puis « Envie de proposer tes services ? » (gardien,
           promeneur). Remplace l'ancien héros du 14/12 (accroche, H1 « Réserve… », 3 pastilles de confiance, formulaire
           étroit, bouton gardien, badges des stores — toujours dans la section « L'app et le site » —, scène du chiot). */}
      <Hero668 lang={lang} prefill={prefill668} sitterHref={sitterHref} join={false}
        account={{ href: accountHref, label: n668(lang as Lang, logged ? "nav.account" : "nav.login"), track: logged ? "home_compte_ouvrir_tel" : "home_compte_connexion_tel" }} />

      {/* ── 1 bis. « DÉJÀ INSCRIT ? » ── la connexion au compte, mise en avant (23/12). */}
      <Account2312 t={t} logged={logged} href={accountHref} />

      {/* ── 2. L'APP ET LE SITE ── (23/12 : remontée en 2e position) 17/11 : « dans l'app HoPetSit ou sur hopetsit.com » — trois captures réelles de
           l'app (jeu validé de lib/screens : aucun membre identifiable) + les badges officiels des stores. */}
      <section className="bg-white py-10 md:py-16" data-home-stores-1011="" data-home-app-1711="">
        <div className="mx-auto max-w-5xl px-4 text-center">
          <Ornament />
          <h2 className={h2}>{a1711(lang, "app_title")}</h2>
          <p className="mx-auto mt-3 max-w-xl text-balance text-[15px] leading-relaxed text-[#6A3825] md:text-lg">{a1011(lang, "stores_sub")}</p>
          <div className="mx-auto mt-7 grid max-w-[640px] grid-cols-3 items-end gap-2.5 md:mt-10 md:gap-6">
            {appShots.map((shot, i) => (
              <div key={shot.src} className={`rounded-[18px] bg-[#210702] p-[3px] shadow-[0_24px_44px_-26px_rgba(33,7,2,0.55)] md:rounded-[30px] md:p-[5px] ${i === 1 ? "" : "translate-y-3 md:translate-y-5"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shot.src} alt={shot.alt} width={shot.w || 1080} height={shot.h || 2348} loading="lazy" decoding="async" className="block h-auto w-full rounded-[15px] bg-[#FFF0E5] md:rounded-[25px]" />
              </div>
            ))}
          </div>
          <StoreBadges center className="mt-10 justify-center md:mt-14" />
          <p className="mt-4 text-sm"><Link href="/download" className={textLink}>{t("hero_cta_app")} →</Link></p>
        </div>
      </section>

      {/* ── 3. CONFIANCE ── (23/12 : sur téléphone, 2 colonnes et les titres seuls) 17/11 : quatre faits vrais (badge sur les profils qui l'ont, paiement gardé, annulation
           gratuite jusqu'à 72 h avant, messagerie). Aucun chiffre, aucun avis inventé. */}
      <section className="py-10 md:py-16" data-home-trust-1711="">
        <div className="mx-auto max-w-6xl px-4">
          <Ornament />
          <h2 className={h2}>{a1711(lang, "trust_title")}</h2>
          <p className="mx-auto mt-3 hidden max-w-2xl text-balance text-center text-base text-[#6A3825] sm:block md:text-lg">{a1711(lang, "trust_sub")}</p>
          <ul className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 md:mt-10 lg:grid-cols-4 lg:gap-4">
            {trustCards.map((c) => (
              <li key={c.title} className="rounded-[18px] border border-[#FFD5BB] bg-white p-3.5 shadow-[0_14px_30px_-24px_rgba(229,55,21,0.45)] sm:flex sm:items-start sm:gap-3.5 sm:rounded-[20px] sm:p-4 md:p-5 lg:block">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px]" style={{ background: c.bg }}>
                  <AppIcon name={c.icon} size={22} color={c.color} />
                </span>
                <div className="min-w-0">
                  <h3 className="mt-2.5 text-balance [overflow-wrap:anywhere] font-display text-[15px] font-bold leading-snug tracking-[-0.01em] text-[#210702] sm:mt-0 sm:text-[16px] lg:mt-4 lg:text-[17px]">{c.title}</h3>
                  <p className="mt-1 hidden text-[13.5px] leading-relaxed text-[#6A3825] sm:block lg:mt-1.5 lg:text-sm">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 4. COMMENT ÇA MARCHE ── 17/11 : 3 étapes (avant : 4, dans un carrousel à faire glisser sur téléphone). */}
      <section className="bg-white py-10 md:py-16" data-home-steps-1711="">
        <div className="mx-auto max-w-5xl px-4">
          <Ornament />
          <h2 className={h2}>{t("nav_how")}</h2>
          <HowVideo2312 lang={lang} />
          <ol className="mt-7 grid gap-3 md:mt-10 md:grid-cols-3 md:gap-4">
            {steps.map((s) => (
              <li key={s.n} className="relative flex items-start gap-4 rounded-[20px] border border-[#FFD5BB] bg-[#FFF5EB] p-4 md:block md:rounded-[24px] md:p-6">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] font-display text-lg font-bold text-white" style={{ backgroundColor: GRAD }}>{s.n}</span>
                <div className="min-w-0">
                  <h3 className="font-display text-[16px] font-bold leading-snug tracking-[-0.01em] text-[#210702] md:mt-4 md:text-lg">{s.title}</h3>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[#6A3825] md:mt-1.5 md:text-sm">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mx-auto mt-6 max-w-sm md:mt-8">
            <button type="button" onClick={() => { trackSiteEvent("cta_click", { label: "home_etapes_publier" }); goToForm(); }} className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[18px] px-5 text-[16px] font-bold text-white transition hover:brightness-110" style={{ backgroundColor: GRAD }}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-white"><AppIcon name="megaphone" size={16} color="#CF3A0B" /></span>
              {a1011(lang, "f_cta")}
            </button>
          </div>
        </div>
      </section>

      {/* ── 5. GARDIENS ET PROMENEURS ── le bandeau « Envie de proposer tes services ? » (deux cartes), sorti du haut de
           page le 23/12 pour passer après l'app et les explications. Remplace aussi « Trois façons d'utiliser HoPetSit ». */}
      <Join668 lang={lang} sitterHref={sitterHref} />

      {/* ── 6. VILLES ── v562 (Search Console 17/09) : liens directs vers les
          pages Paris / Île-de-France et USA (exploration Google). Rendu dans les
          deux langues quel que soit le choix de l'utilisateur. Contenu inchangé.
          13/10 (GUS) : + 9 villes US déjà en ligne, celles qui ont le plus
          d'affichages Google sans clic (positions 14-21 sur « dog sitting <ville> ») :
          un lien depuis l'accueil, la page la plus forte du site. Aucune page créée.
          10/11 (LEO) : mêmes liens, mêmes textes en français (et la colonne États-Unis toujours en anglais
          pour un visiteur français) ; les 7 autres langues lisent enfin ces deux colonnes dans la leur. */}
      <section className="py-10 md:py-14">
        <div className="mx-auto grid max-w-5xl gap-4 px-4 md:grid-cols-2 md:gap-5">
          <div className="rounded-[24px] border border-[#FFD5BB] bg-white p-5 md:p-7">
            <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[#210702] md:text-2xl">{a1011(lang, "cities_fr_title")}</h2>
            {/* 30/10 (GUS) — Search Console 7 j : « dog sitter paris » (50 affichages, 14e),
                « pet sitter paris » (48, 17e), « pet sitting paris », « petsitter paris » → 0 clic ;
                la page /garde-animaux/paris n'était reliée depuis l'accueil que par le pied de
                page. Un lien en clair, avec les mots tapés, depuis la page la plus forte du site. */}
            <p className="mt-3 text-sm"><Link href="/garde-animaux/paris" className={textLink}>{a1011(lang, "cities_fr_link")} →</Link></p>
            <ul className="mt-3 flex flex-wrap gap-1.5 text-sm">
              {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                <li key={`p${n}`}><Link href={`/garde-animaux/paris-${n}`} className={chip}>{lang === "fr" ? `Paris ${n}${n === 1 ? "er" : "e"}` : a1011(lang, "paris_n", { n })}</Link></li>
              ))}
              {[["boulogne-billancourt","Boulogne"],["neuilly-sur-seine","Neuilly"],["levallois-perret","Levallois"],["issy-les-moulineaux","Issy"],["vincennes","Vincennes"],["montreuil","Montreuil"],["versailles","Versailles"]].map(([slug, name]) => (
                <li key={slug}><Link href={`/garde-animaux/${slug}`} className={chip}>{name}</Link></li>
              ))}
            </ul>
            <p className="mt-3 text-sm"><Link href="/devenir-petsitter/paris" className={textLink}>{a1011(lang, "cities_fr_become")} →</Link></p>
          </div>
          <div className="rounded-[24px] border border-[#FFD5BB] bg-white p-5 md:p-7">
            <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[#210702] md:text-2xl">{a1011(usLang, "cities_us_title")}</h2>
            <ul className="mt-3 flex flex-wrap gap-1.5 text-sm">
              {[["dallas","Dallas"],["fort-worth","Fort Worth"],["plano","Plano"],["frisco","Frisco"],["houston","Houston"],["austin","Austin"],["new-york","New York"],["los-angeles","Los Angeles"],["chicago","Chicago"],["miami","Miami"],["san-francisco","San Francisco"],["seattle","Seattle"],["boston","Boston"],["atlanta","Atlanta"],["denver","Denver"],["phoenix","Phoenix"],["indianapolis","Indianapolis"],["cincinnati","Cincinnati"],["minneapolis","Minneapolis"],["columbus","Columbus"],["detroit","Detroit"],["arlington-tx","Arlington, TX"],["decatur-ga","Decatur, GA"],["naples-fl","Naples, FL"],["honolulu","Honolulu"]].map(([slug, name]) => (
                <li key={slug}><Link href={`/pet-sitting/${slug}`} className={chip}>{name}</Link></li>
              ))}
            </ul>
            {/* 16/10 (SAM, §B.6 build 617) — Dallas gratuit : le guide des prix
                (article déjà en ligne) relié depuis l'accueil. Aucune page créée. */}
            <p className="mt-3 text-sm"><Link href="/blog/how-much-does-a-pet-sitter-cost-in-dallas" className={textLink}>{a1011(usLang, "cities_us_price")} →</Link></p>
            {/* 25/10 (GUS) — Search Console 28 j USA : « cat sitting » 574 affichages,
                0 clic, 20e place sur /blog/what-is-cat-sitting ; « dog sitter » 20e-30e sur les
                pages villes ; Austin 561 affichages. Les 3 guides propriétaires déjà en ligne,
                reliés depuis l'accueil (page la plus forte). Aucune page créée. */}
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-[#6A3825]">
              <span>{a1011(usLang, "cities_guides_label")}</span>
              <Link href="/blog/what-is-cat-sitting" className={textLink}>{a1011(usLang, "cities_guide_cat")}</Link>
              <span aria-hidden="true">·</span>
              <Link href="/blog/what-is-dog-sitting" className={textLink}>{a1011(usLang, "cities_guide_dog")}</Link>
              <span aria-hidden="true">·</span>
              <Link href="/blog/finding-a-pet-sitter-in-austin" className={textLink}>{a1011(usLang, "cities_guide_austin")}</Link>
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm">
              <Link href="/become-a-pet-sitter/dallas" className={textLink}>{a1011(usLang, "cities_us_become")} →</Link>
              <span aria-hidden="true" className="text-[#6A3825]">·</span>
              <Link href="/villes" className="text-[#6A3825] hover:underline max-lg:inline-flex max-lg:min-h-[44px] max-lg:items-center">{a1011(usLang, "cities_all")}</Link>
            </p>
          </div>
        </div>
      </section>

      {/* ── 6 bis. FAQ ── 3 questions (4 avant le 23/12), le reste sur /faq. */}
      <section className="bg-white py-10 md:py-16"><div className="mx-auto max-w-3xl px-4">
        <Ornament />
        <h2 className="text-balance text-center font-display text-2xl font-bold tracking-[-0.02em] text-[#210702] md:text-4xl">
          {t("faq_title")}
        </h2>
        <div className="mt-8 space-y-2.5">
          {faq.map((f, i) => (
            <details key={f.q} className="group rounded-[18px] border border-[#FFD5BB] bg-[#FFF5EB] px-4 py-2 open:bg-white md:px-5" open={i === 0}>
              <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-[#210702] [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-owner-light text-lg font-bold leading-none text-owner"><span className="block transition group-open:rotate-45">+</span></span>
              </summary>
              <p className="pb-3 pt-1 text-[15px] leading-relaxed text-[#6A3825]">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-4 text-center text-sm"><Link href="/faq" className={textLink}>{t("home_faq_more")} →</Link></p>
      </div></section>

      {/* ── 7. APPEL FINAL ── 17/11 : pour le propriétaire d'abord (« Publier ma demande », qui ramène au
           formulaire), bouton secondaire pour les gardiens. Plus de « gagnent dès le premier jour » (promesse de
           revenus interdite) ; le lien vers l'app est dans le bloc des captures et le pied de page. */}
      <section className="px-4 pb-12 pt-10 md:pb-20 md:pt-16" data-home-final-1011="" data-home-final-1711="">
        <div className="hps-brand mx-auto max-w-5xl rounded-[28px] px-5 pb-10 pt-8 text-center md:rounded-[40px] md:px-10 md:pb-16 md:pt-10">
          <Mascotte size={150} className="mx-auto mb-3 h-[120px] w-[120px] md:h-[150px] md:w-[150px]" />
          <h2 className="text-balance font-display text-3xl font-bold tracking-[-0.02em] text-white md:text-5xl">{a1711(lang, "final_title")}</h2>
          <p className="mx-auto mt-4 max-w-2xl text-balance text-[17px] font-medium text-white md:text-xl">{a1711(lang, "final_sub")}</p>
          <div className="mx-auto mt-7 grid max-w-xl gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => { trackSiteEvent("cta_click", { label: "home_final_publier" }); goToForm(); }} className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-bold leading-tight text-owner-dark transition hover:bg-[#FFF2E8]">
              <AppIcon name="megaphone" size={18} color="#A82E06" className="shrink-0" />{a1011(lang, "f_cta")}
            </button>
            <Link href={sitterHref} onClick={() => trackSiteEvent("cta_click", { label: "home_final_gardien" })} className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full border-2 border-white px-5 py-2 text-center text-[15px] font-bold leading-tight text-white transition hover:bg-[#BF3608]">
              <AppIcon name="home" size={18} color="#fff" className="shrink-0" /><span className="min-w-0 text-balance">{a1711(lang, "sitter_cta")}</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
